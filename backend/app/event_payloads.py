"""Explicit payload contracts, independently exported by the protocol exporter."""
from typing import Any
from pydantic import Field
from .contracts import Strict, Experiment, Artifact, Plan, EvaluationReport


class Empty(Strict):
    pass


class Created(Strict):
    experiment: Experiment
    mock: bool
    policy_version: str
    prompt_version: str
    inference_budget: int


class TaskCreated(Strict):
    task_id: str
    role: str
    objective: str
    dependencies: list[str]
    retry_of: str | None = None
    revision_of: str | None = None


class TaskIdentity(Strict):
    task_id: str


class TaskCompleted(TaskIdentity):
    elapsed_ms: int | None = None
    model: str | None = None
    usage: dict[str, Any] | None = None
    mock: bool | None = None


class TaskFailed(TaskIdentity):
    error: str
    detail: str | None = None


class Delta(TaskIdentity):
    text: str = Field(max_length=48000)


class PlanPayload(Strict):
    plan: Plan


class ArtifactPayload(Strict):
    artifact: Artifact


class Transfer(Strict):
    source_task: str
    destination_task: str
    artifact_id: str


class RevisionCreated(TaskIdentity):
    artifact_id: str
    parents: list[str]


class RevisionRequested(Strict):
    parent_artifact_id: str
    evaluation_artifact_id: str


class EvaluationRequested(TaskIdentity):
    artifact_id: str
    source: str
    experiment_id: str
    cases: list[dict[str, Any]]


class EvaluationCompleted(TaskIdentity):
    artifact_id: str
    report: EvaluationReport
    passed: bool
    trust: str


class Budget(Strict):
    calls: int
    attempts: int
    limit: int
    mock: bool


class Completed(Strict):
    outcome: str
    final_artifact_id: str
    calls: int
    attempts: int


class Failed(Strict):
    error: str
    outcome: str


class Cancelled(Strict):
    outcome: str


PAYLOADS = {
    'run.created':Created, 'run.started':Empty,
    'plan.proposed':PlanPayload, 'plan.validated':PlanPayload,
    'task.created':TaskCreated, 'task.queued':TaskIdentity, 'task.started':TaskIdentity,
    'task.output.delta':Delta, 'task.completed':TaskCompleted, 'task.failed':TaskFailed,
    'task.cancelled':TaskIdentity, 'task.artifact.created':ArtifactPayload,
    'artifact.transferred':Transfer, 'revision.created':RevisionCreated,
    'revision.requested':RevisionRequested,
    'evaluation.requested':EvaluationRequested, 'evaluation.completed':EvaluationCompleted,
    'budget.updated':Budget, 'run.completed':Completed, 'run.failed':Failed, 'run.cancelled':Cancelled,
}
