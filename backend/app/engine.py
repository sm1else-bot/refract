"""Bounded adaptive execution; scheduling and verification are deterministic."""
import asyncio
import json
import logging
import time
from pydantic import ValidationError
from .contracts import Artifact, Event, Plan, TaskOutput, TaskSpec, EvaluationReport, GeneratedSuite, GeneratedTestsCompletion, Case, uid
from .orchestration import validate_plan, resolve_dependencies, runnable, context
from .inference.provider import ProviderError
from .persistence import LimitExceeded

log = logging.getLogger('refract.engine')
TERMINAL = {'run.completed', 'run.failed', 'run.cancelled'}


class Run:
    def __init__(self, experiment, owner: str, ledger, settings, provider, model_slots):
        self.id, self.owner = uid(), owner
        self.experiment, self.ledger, self.settings, self.provider = experiment, ledger, settings, provider
        self.model_slots = model_slots
        self.events: list[Event] = []
        self.artifacts: dict[str, Artifact] = {}
        self.outputs: dict[str, Artifact] = {}
        self.changed = asyncio.Condition()
        self.pending_evaluation: tuple[str, asyncio.Future] | None = None
        self.job: asyncio.Task | None = None
        self.terminal = False
        self.pending_cases = []
        self.attempts = 0
        self.upstream_calls = 0
        self.max_calls = min(settings.max_model_calls_per_run, experiment.max_inference_budget)

    async def emit(self, kind: str, **payload):
        event = Event(run_id=self.id, sequence=len(self.events)+1, type=kind, payload=payload)
        self.ledger.record(event)
        self.events.append(event)
        if kind in TERMINAL:
            self.terminal = True
        async with self.changed:
            self.changed.notify_all()
        return event

    async def artifact(self, task_id, kind, content, parents=(), summary=''):
        if any(p not in self.artifacts for p in parents):
            raise ValueError('Unknown parent artifact')
        artifact = Artifact(run_id=self.id, producing_task_id=task_id, type=kind, content=content, parents=list(parents), summary=summary)
        self.artifacts[artifact.id] = artifact
        await self.emit('task.artifact.created', artifact=artifact.model_dump())
        if kind == 'code_revision':
            await self.emit('revision.created', artifact_id=artifact.id, task_id=task_id, parents=list(parents))
        return artifact

    async def task_created(self, task_id, role, objective, dependencies, **extra):
        await self.emit('task.created', task_id=task_id, role=role, objective=objective, dependencies=dependencies, **extra)

    async def invoke(self, task_id, role, objective, dependencies, payload, schema, precreated=False):
        current = task_id
        if not precreated:
            await self.task_created(current, role, objective, dependencies)
        for attempt in range(self.settings.max_retries+1):
            if attempt:
                previous, current = current, f'{task_id}-attempt-{attempt+1}'
                await self.task_created(current, role, objective, [previous], retry_of=previous)
            await self.emit('task.queued', task_id=current)
            start = time.monotonic()
            try:
                async with self.model_slots:
                    if self.attempts >= self.max_calls:
                        raise LimitExceeded('Per-run call budget exhausted')
                    if not self.provider.is_mock:
                        self.upstream_calls = self.ledger.reserve(self.id, self.settings.max_daily_model_calls, self.max_calls)
                    self.attempts += 1
                    await self.emit('budget.updated', calls=self.upstream_calls, attempts=self.attempts, limit=self.max_calls, mock=self.provider.is_mock)
                    await self.emit('task.started', task_id=current)
                    # Flush bounded batches: preserve public output without per-token rendering.
                    buffer, last = [], time.monotonic()

                    async def delta(value):
                        nonlocal last
                        buffer.append(value)
                        if sum(map(len, buffer)) >= 512 or time.monotonic()-last >= .1:
                            await self.emit('task.output.delta', task_id=current, text=''.join(buffer))
                            buffer.clear()
                            last = time.monotonic()
                    completion = await self.provider.complete(role, payload, delta)
                    if buffer:
                        await self.emit('task.output.delta', task_id=current, text=''.join(buffer))
                    result = schema.model_validate_json(completion.text)
                    await self.emit('task.completed', task_id=current, elapsed_ms=round((time.monotonic()-start)*1000), model=completion.model, usage=completion.usage, mock=self.provider.is_mock)
                    return result, current
            except asyncio.CancelledError:
                await self.emit('task.cancelled', task_id=current)
                raise
            except (ProviderError, ValidationError) as exc:
                code = exc.code if isinstance(exc, ProviderError) else 'malformed_output'
                await self.emit('task.failed', task_id=current, error=code)
                if attempt == self.settings.max_retries or (isinstance(exc, ProviderError) and not exc.retryable):
                    raise
                await asyncio.sleep(.1)
            except LimitExceeded:
                await self.emit('task.failed', task_id=current, error='budget_exhausted')
                raise

    async def execute_task(self, task: TaskSpec, originals):
        inputs = context(task, originals, self.outputs)
        # Resolve the most recent code in this task's artifact ancestry, including
        # handoffs through non-code artifacts such as a test suite.
        ancestors, stack = set(), [a.id for a in inputs if a.id not in {o.id for o in originals}]
        while stack:
            artifact_id = stack.pop()
            if artifact_id in ancestors:
                continue
            ancestors.add(artifact_id)
            stack.extend(self.artifacts[artifact_id].parents)
        current = next((a for a in reversed(list(self.artifacts.values())) if a.id in ancestors and a.type == 'code_revision'), originals[0])
        if current.id not in {a.id for a in inputs}:
            inputs.append(current)
        for artifact in inputs:
            await self.emit('artifact.transferred', source_task=artifact.producing_task_id, destination_task=task.id, artifact_id=artifact.id)
        result, producer = await self.invoke(task.id, task.role, task.objective, task.dependencies, {'workflow':self.experiment.workflow, 'language':self.experiment.language, 'entrypoint':self.experiment.entrypoint, 'acceptance_cases':[c.model_dump() for c in self.experiment.evaluation_cases] if task.role in ('optimizer','programmer') else [], 'current_source':current.content, 'current_revision_id':current.id, 'requirements':self.experiment.requirements, 'objective':task.objective, 'artifacts':[a.model_dump() for a in inputs], 'expected_artifact':task.expected_artifact}, GeneratedTestsCompletion if task.role == 'test_engineer' and self.experiment.workflow == 'refactor' else TaskOutput, precreated=True)
        if isinstance(result, GeneratedTestsCompletion):
            result = TaskOutput(artifact_type='test_suite', summary=result.summary, content=GeneratedSuite(cases=result.cases).model_dump_json())
        if result.artifact_type != task.expected_artifact:
            await self.emit('task.failed', task_id=producer, error='artifact_contract_mismatch')
            raise ValueError('Artifact contract mismatch')
        artifact = await self.artifact(producer, result.artifact_type, result.content, [a.id for a in inputs], result.summary)
        self.outputs[task.id] = artifact
        return artifact

    async def evaluate(self, candidate: Artifact):
        task_id = 'verify-' + str(sum(e.type == 'evaluation.requested' for e in self.events)+1)
        await self.task_created(task_id, 'verification', 'Evaluate the candidate against fixed acceptance criteria.', [candidate.producing_task_id])
        self.pending_cases = list(self.experiment.evaluation_cases)
        if self.experiment.workflow == 'refactor':
            suite = next((a for a in reversed(list(self.outputs.values())) if a.type == 'test_suite'), None)
            if suite:
                generated = GeneratedSuite.model_validate_json(suite.content)
                for index, case in enumerate(generated.cases, 1):
                    self.pending_cases.append(case.model_copy(update={'id':f'generated-{index}'}))
        future = asyncio.get_running_loop().create_future()
        self.pending_evaluation = (candidate.id, future)
        await self.emit('task.started', task_id=task_id)
        await self.emit('evaluation.requested', task_id=task_id, artifact_id=candidate.id, source=candidate.content, experiment_id=self.experiment.id, cases=[c.model_dump() for c in self.pending_cases])
        try:
            report: EvaluationReport = await future
        finally:
            self.pending_evaluation = None
        result = await self.artifact(task_id, 'evaluation_result', report.model_dump_json(), [candidate.id], 'Acceptance check results' if report.environment == 'isolated_browser' else 'Deterministic test receipt')
        passed = all(c.status == 'passed' for c in report.cases)
        available = all(c.status not in ('unavailable', 'unsupported_dependency', 'timeout') for c in report.cases)
        await self.emit('evaluation.completed', task_id=task_id, artifact_id=candidate.id, report=report.model_dump(), passed=passed, trust='browser_reported' if report.environment == 'isolated_browser' else 'test_fixture')
        await self.emit('task.completed', task_id=task_id, model=None, usage=None)
        return passed, available, result, task_id, report.environment

    def submit_evaluation(self, report: EvaluationReport):
        if not self.pending_evaluation or report.artifact_id != self.pending_evaluation[0]:
            raise ValueError('No matching evaluation request')
        expected = {c.id for c in self.pending_cases}
        ids = [c.id for c in report.cases]
        if set(ids) != expected or len(ids) != len(expected):
            raise ValueError('Evaluation cases must exactly match the predefined suite')
        if report.environment == 'deterministic_test' and not self.provider.is_mock:
            raise ValueError('Test receipts forbidden for real inference')
        future = self.pending_evaluation[1]
        if future.done():
            raise ValueError('Evaluation already submitted')
        future.set_result(report)

    async def execute(self):
        try:
            async with asyncio.timeout(self.settings.max_run_duration_seconds):
                await self.emit('run.created', experiment=self.experiment.model_dump(), mock=self.provider.is_mock, policy_version='adaptive-v1', prompt_version='contracts-v1', inference_budget=self.max_calls)
                await self.emit('run.started')
                await self.task_created('input', 'experiment', 'Original source and acceptance criteria', [])
                source = await self.artifact('input', 'original_source', self.experiment.source, summary='Immutable original source')
                specification = await self.artifact('input', 'specification', self.experiment.specification)
                await self.emit('task.completed', task_id='input')
                await self.task_created('planner', 'planner', 'Select specialists and construct a bounded execution graph.', ['input'])
                for artifact in (source, specification):
                    await self.emit('artifact.transferred', source_task='input', destination_task='planner', artifact_id=artifact.id)
                plan, planner_id = await self.invoke('planner', 'planner', 'Select specialists and construct a bounded execution graph.', ['input'], {'experiment':self.experiment.model_dump(), 'remaining_calls':self.max_calls-1}, Plan, precreated=True)
                await self.emit('plan.proposed', plan=plan.model_dump())
                try:
                    plan = resolve_dependencies(plan)
                    validate_plan(plan, self.experiment.allowed_capabilities, self.max_calls-self.attempts, self.experiment.workflow)
                except ValueError as exc:
                    await self.emit('task.failed', task_id=planner_id, error='plan_policy_rejected', detail=str(exc))
                    raise
                plan_artifact = await self.artifact(planner_id, 'execution_plan', plan.model_dump_json(), [source.id, specification.id])
                await self.emit('plan.validated', plan=plan.model_dump())
                for task in plan.tasks:
                    await self.task_created(task.id, task.role, task.objective, task.dependencies or [planner_id])
                completed, started = set(), set()
                while len(completed) < len(plan.tasks):
                    batch = runnable(plan.tasks, completed, started)
                    if not batch:
                        raise ValueError('No runnable tasks')
                    async with asyncio.TaskGroup() as group:
                        for task in batch:
                            started.add(task.id)
                            group.create_task(self.execute_task(task, [source, specification, plan_artifact]))
                    completed.update(t.id for t in batch)
                candidate = next(a for a in reversed(list(self.outputs.values())) if a.type == 'code_revision')
                # Each revision is a new task instance. Never overwrite prior artifacts.
                for revision in range(3):
                    passed, available, evaluation, verify_task, environment = await self.evaluate(candidate)
                    receipt = json.loads(evaluation.content)
                    fixed_ids = {c.id for c in self.experiment.evaluation_cases}
                    fixed_passed = all(c['status'] == 'passed' for c in receipt['cases'] if c['id'] in fixed_ids)
                    if passed or fixed_passed or not available:
                        break
                    if revision == 2 or self.attempts >= self.max_calls:
                        break
                    task_id = f'revision-{revision+1}'
                    await self.emit('revision.requested', parent_artifact_id=candidate.id, evaluation_artifact_id=evaluation.id)
                    await self.task_created(task_id, 'programmer', 'Repair only the defects identified by the fixed evaluation suite.', [verify_task], revision_of=candidate.producing_task_id)
                    for artifact in (source, specification, candidate, evaluation):
                        await self.emit('artifact.transferred', source_task=artifact.producing_task_id, destination_task=task_id, artifact_id=artifact.id)
                    result, producer = await self.invoke(task_id, 'programmer', 'Repair only the defects identified by the fixed evaluation suite.', [verify_task], {'language':self.experiment.language, 'entrypoint':self.experiment.entrypoint, 'current_source':candidate.content, 'requirements':self.experiment.requirements, 'failed_cases':[c for c in json.loads(evaluation.content)['cases'] if c['status'] != 'passed'], 'acceptance_cases':[c.model_dump() for c in self.experiment.evaluation_cases], 'revision':True, 'artifacts':[source.model_dump(), specification.model_dump(), candidate.model_dump(), evaluation.model_dump()]}, TaskOutput, precreated=True)
                    if result.artifact_type != 'code_revision':
                        raise ValueError('Revision did not produce code')
                    candidate = await self.artifact(producer, 'code_revision', result.content, [candidate.id, evaluation.id], result.summary)
                outcome = 'browser_reported_pass' if passed else 'failed_verification' if available else 'evaluation_unavailable'
                if environment == 'deterministic_test':
                    outcome = 'fixture_completed' if passed else 'fixture_failed'
                await self.emit('run.completed', outcome=outcome, final_artifact_id=candidate.id, calls=self.upstream_calls, attempts=self.attempts)
        except asyncio.CancelledError:
            await self.emit('run.cancelled', outcome='cancelled')
        except TimeoutError:
            await self.emit('run.failed', error='deadline_exceeded', outcome='incomplete')
        except Exception as exc:
            # No provider response, source, full prompt or credentials in logs.
            def budget_error(error):
                return isinstance(error, LimitExceeded) or isinstance(error, BaseExceptionGroup) and any(budget_error(e) for e in error.exceptions)
            code = 'budget_exhausted' if budget_error(exc) else exc.code if isinstance(exc, ProviderError) else 'invalid_plan_or_output' if isinstance(exc, (ValueError, ValidationError)) else 'task_failure'
            log.warning('run_failed', extra={'run_id':self.id, 'error_code':code})
            await self.emit('run.failed', error=code, outcome='budget_exhausted' if code == 'budget_exhausted' else 'incomplete')
        finally:
            self.ledger.release(self.id)

    async def cancel(self):
        if self.job and not self.job.done():
            self.job.cancel()
            try:
                await self.job
            except asyncio.CancelledError:
                # A Task cancelled before its first timeslice never enters execute().
                if not self.terminal:
                    await self.emit('run.cancelled', outcome='cancelled')
                self.ledger.release(self.id)
