import asyncio
from concurrent.futures import ThreadPoolExecutor
import json
import pytest
from pydantic import ValidationError
from app.config import Settings
from app.contracts import Plan, TaskSpec, EvaluationReport, EvaluationCase, Artifact
from app.engine import Run
from app.experiments import load_experiments
from app.inference.mock import MockProvider
from app.orchestration import REGISTRY, validate_plan, context, runnable
from app.persistence import Ledger, LimitExceeded


@pytest.fixture
def settings(tmp_path):
    return Settings(_env_file=None, database_path=str(tmp_path/'ledger.sqlite'), max_runs_per_hour=100)


@pytest.fixture
def experiment():
    return load_experiments()['interval-union']


def make_run(settings, experiment, scenario='revision', provider=None):
    return Run(experiment, 'test-owner', Ledger(settings.database_path), settings, provider or MockProvider(scenario), asyncio.Semaphore(settings.max_concurrent_model_calls))


async def drive(run, final_fail=False, unavailable=False):
    run.job = asyncio.create_task(run.execute())
    handled = set()
    while not run.job.done():
        if run.pending_evaluation and run.pending_evaluation[0] not in handled:
            artifact_id = run.pending_evaluation[0]
            handled.add(artifact_id)
            first = len(handled) == 1 and run.provider.scenario == 'revision'
            statuses = [EvaluationCase(id=c.id, status='unavailable' if unavailable else 'failed' if (first or final_fail) and c.id == 'single' else 'passed', detail='Deterministic contract-test receipt; no Python executed.') for c in run.experiment.evaluation_cases]
            run.submit_evaluation(EvaluationReport(artifact_id=artifact_id, cases=statuses, environment='deterministic_test'))
        await asyncio.sleep(.001)
    await run.job
    return run


@pytest.mark.asyncio
async def test_revision_parallel_lineage_and_order(settings, experiment):
    run = await drive(make_run(settings, experiment))
    assert run.events[-1].payload['outcome'] == 'fixture_completed'
    assert run.provider.peak == 2
    assert run.attempts == 5
    assert run.upstream_calls == 0
    revisions = [a for a in run.artifacts.values() if a.type == 'code_revision']
    assert len(revisions) == 2
    assert revisions[0].id in revisions[1].parents
    assert next(a for a in run.artifacts.values() if a.type == 'original_source').content == experiment.source
    assert [e.sequence for e in run.events] == list(range(1,len(run.events)+1))
    assert len(run.ledger.events(run.id)) == len(run.events)
    kinds = [e.type for e in run.events]
    assert kinds.index('plan.validated') < kinds.index('revision.created')
    assert all(p in run.artifacts for a in run.artifacts.values() for p in a.parents)


@pytest.mark.parametrize('scenario,terminal', [('success','run.completed'),('invalid_plan','run.failed'),('rate_limit','run.failed'),('malformed','run.failed')])
async def test_scenarios(settings, experiment, scenario, terminal):
    run = await drive(make_run(settings, experiment, scenario))
    assert run.events[-1].type == terminal
    if scenario in ('malformed','rate_limit'):
        assert run.attempts == 2
        assert any(e.type == 'task.created' and e.payload.get('retry_of') for e in run.events)
    if scenario == 'invalid_plan':
        assert not any(e.type == 'revision.created' for e in run.events)


async def test_final_failed_verification(settings, experiment):
    run = await drive(make_run(settings, experiment), final_fail=True)
    assert run.events[-1].payload['outcome'] == 'fixture_failed'
    assert sum(e.type == 'evaluation.completed' for e in run.events) == 3


async def test_unavailable_no_revision(settings, experiment):
    run = await drive(make_run(settings, experiment), unavailable=True)
    assert not any(e.type == 'revision.requested' for e in run.events)


async def test_budget_exhausted(settings, experiment):
    settings.max_model_calls_per_run = 3
    run = await drive(make_run(settings, experiment))
    assert run.events[-1].type == 'run.failed'
    assert run.attempts <= 3


async def test_cancellation_releases_tasks(settings, experiment):
    provider = MockProvider(delay=10)
    run = make_run(settings, experiment, provider=provider)
    run.job = asyncio.create_task(run.execute())
    await asyncio.sleep(.01)
    await run.cancel()
    assert run.events[-1].type == 'run.cancelled'
    assert provider.active == 0


async def test_deadline(settings, experiment):
    settings.max_run_duration_seconds = .02
    run = make_run(settings, experiment, provider=MockProvider(delay=10))
    await run.execute()
    assert run.events[-1].payload['error'] == 'deadline_exceeded'
    assert run.provider.active == 0


def plan():
    return Plan(tasks=[TaskSpec(id='analyze', role='debugger', objective='Find bug', expected_artifact='defect_hypothesis', validation='Counterexample'), TaskSpec(id='fix', role='programmer', objective='Fix', dependencies=['analyze'], expected_artifact='code_revision', validation='Fixed suite')], completion_criteria='Final code evaluated')


@pytest.mark.parametrize('mutation', ['cycle','missing','duplicate','capability','budget','artifact','multiwriter'])
def test_plan_rejections(mutation):
    p = plan()
    remaining, allowed = 8, list(REGISTRY)
    if mutation == 'cycle': p.tasks[0].dependencies = ['fix']
    if mutation == 'missing': p.tasks[0].dependencies = ['unknown']
    if mutation == 'duplicate': p.tasks[1].id = 'analyze'
    if mutation == 'capability': allowed = ['programmer']
    if mutation == 'budget': remaining = 1
    if mutation == 'artifact': p.tasks[0].expected_artifact = 'code_revision'
    if mutation == 'multiwriter': p.tasks.append(TaskSpec(id='fix2',role='programmer',objective='Fix',expected_artifact='code_revision',validation='Suite'))
    with pytest.raises(ValueError): validate_plan(p, allowed, remaining)


def test_registry_context_dependency_resolution():
    assert 'syntax_fixer' in REGISTRY
    p = validate_plan(plan(), list(REGISTRY), 8)
    assert [t.id for t in runnable(p.tasks,set(),set())] == ['analyze']
    assert [t.id for t in runnable(p.tasks,{'analyze'},{'analyze'})] == ['fix']
    original = Artifact(run_id='r', producing_task_id='input', type='original_source',content='source')
    analysis = Artifact(run_id='r', producing_task_id='analyze',type='analysis',content='analysis')
    unrelated = Artifact(run_id='r', producing_task_id='other',type='analysis',content='secret')
    assert context(p.tasks[1],[original],{'analyze':analysis,'other':unrelated}) == [original,analysis]


def test_atomic_budget_and_restart(settings):
    ledger = Ledger(settings.database_path)
    def reserve(index):
        try:
            ledger.reserve(str(index),7,8)
            return True
        except LimitExceeded:
            return False
    with ThreadPoolExecutor(max_workers=12) as pool:
        assert sum(pool.map(reserve,range(30))) == 7
    with pytest.raises(LimitExceeded):
        Ledger(settings.database_path).reserve('restart',7,8)


def test_per_run_budget_and_admission(settings):
    ledger = Ledger(settings.database_path)
    ledger.reserve('r',600,1)
    with pytest.raises(LimitExceeded): ledger.reserve('r',600,1)
    ledger.admit('r','ip','visitor',3,1,180)
    with pytest.raises(LimitExceeded): ledger.admit('r2','ip2','visitor2',3,1,180)
    ledger.release('r')
    ledger.admit('r2','ip','visitor',3,1,180)
    ledger.release('r2')
    ledger.admit('r3','ip','visitor',3,1,180)
    ledger.release('r3')
    with pytest.raises(LimitExceeded): ledger.admit('r4','ip','new-cookie',3,1,180)


def test_strict_schema():
    with pytest.raises(ValidationError): Plan.model_validate({'tasks':[], 'completion_criteria':'x', 'execute':'shell'})
    with pytest.raises(ValidationError): TaskSpec(id='a',role='shell',objective='x',expected_artifact='analysis',validation='x')


def test_event_payload_and_artifact_immutability():
    from app.contracts import Event
    with pytest.raises(ValidationError): Event(run_id='r',sequence=1,type='task.started',payload={})
    with pytest.raises(ValidationError): Event(run_id='r',sequence=1,type='invented',payload={})
    artifact=Artifact(run_id='r',producing_task_id='input',type='original_source',content='original')
    with pytest.raises(ValidationError): artifact.content='changed'


async def test_evaluation_rejects_missing_cases(settings, experiment):
    run = make_run(settings, experiment)
    future = asyncio.get_running_loop().create_future()
    run.pending_evaluation = ('a',future)
    with pytest.raises(ValueError): run.submit_evaluation(EvaluationReport(artifact_id='a',cases=[],environment='deterministic_test'))
    with pytest.raises(ValueError): run.submit_evaluation(EvaluationReport(artifact_id='wrong',cases=[],environment='deterministic_test'))


def test_production_guard():
    with pytest.raises(ValidationError): Settings(_env_file=None, environment='production')
    with pytest.raises(ValidationError): Settings(_env_file=None, environment='production', development_verification=False, public_origin='https://refract.jessenth.com')
