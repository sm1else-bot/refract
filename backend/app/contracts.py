"""Versioned public contracts. Model-generated objects reject unknown fields."""
from datetime import datetime, timezone
from typing import Any, Literal
from uuid import uuid4
from pydantic import BaseModel, ConfigDict, Field, model_validator


def uid() -> str:
    return uuid4().hex


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Strict(BaseModel):
    model_config = ConfigDict(extra='forbid')


Role = Literal['syntax_fixer', 'architect', 'programmer', 'debugger', 'optimizer', 'reviewer', 'adversary', 'test_engineer', 'documentarian']
ArtifactType = Literal['original_source', 'specification', 'execution_plan', 'analysis', 'defect_hypothesis', 'patch', 'code_revision', 'test_suite', 'counterexample', 'review_finding', 'evaluation_result', 'benchmark_result', 'final_explanation']


class TaskSpec(Strict):
    id: str = Field(pattern=r'^[a-z][a-z0-9_-]{0,47}$')
    role: Role
    objective: str = Field(min_length=1, max_length=1600)
    dependencies: list[str] = Field(default_factory=list, max_length=8)
    expected_artifact: ArtifactType
    validation: str = Field(min_length=1, max_length=600)


class Plan(Strict):
    tasks: list[TaskSpec] = Field(min_length=1, max_length=6)
    completion_criteria: str = Field(min_length=1, max_length=1000)


class TaskOutput(Strict):
    artifact_type: ArtifactType
    summary: str = Field(min_length=1, max_length=4000)
    content: str = Field(min_length=1, max_length=20000)


class Artifact(Strict):
    model_config = ConfigDict(extra='forbid', frozen=True)
    id: str = Field(default_factory=uid)
    run_id: str
    producing_task_id: str
    type: ArtifactType
    schema_version: int = 1
    parents: tuple[str, ...] = ()
    created_at: str = Field(default_factory=now)
    content: str
    summary: str = ''
    validation_status: Literal['schema_valid', 'browser_reported_pass', 'browser_reported_fail', 'unverified'] = 'schema_valid'


class Event(Strict):
    schema_version: int = 1
    run_id: str
    sequence: int
    timestamp: str = Field(default_factory=now)
    type: str
    payload: dict[str, Any]

    @model_validator(mode='after')
    def validate_payload(self):
        from .event_payloads import PAYLOADS
        contract = PAYLOADS.get(self.type)
        if not contract:
            raise ValueError('Unknown event type')
        contract.model_validate(self.payload)
        return self


class Case(Strict):
    id: str
    label: str
    args: list[Any]
    expected: Any


class GeneratedSuite(Strict):
    cases: list[Case] = Field(min_length=1, max_length=12)


class GeneratedTestsCompletion(Strict):
    summary: str = Field(min_length=1, max_length=4000)
    cases: list[Case] = Field(min_length=1, max_length=12)


class Experiment(Strict):
    id: str
    version: str
    workflow: Literal['adaptive', 'refactor'] = 'adaptive'
    category: Literal['debugging', 'optimization', 'synthesis', 'adversarial_review']
    title: str
    description: str
    difficulty: str
    language: Literal['python', 'javascript', 'typescript', 'sql', 'lua'] = 'python'
    source: str
    specification: str
    requirements: list[str]
    expected_behavior: str
    public_examples: list[Case]
    evaluation_cases: list[Case]
    entrypoint: str
    execution_limits: dict[str, int]
    allowed_capabilities: list[Role]
    max_inference_budget: int
    expected_artifact_types: list[ArtifactType]


class EvaluationCase(Strict):
    id: str
    status: Literal['passed', 'failed', 'runtime_error', 'syntax_error', 'timeout', 'unsupported_dependency', 'unavailable']
    detail: str = Field(default='', max_length=2000)


class EvaluationReport(Strict):
    artifact_id: str
    cases: list[EvaluationCase] = Field(max_length=100)
    environment: Literal['isolated_browser', 'deterministic_test']


class RunRequest(Strict):
    experiment_id: str
    turnstile_token: str = Field(default='', max_length=2048)
