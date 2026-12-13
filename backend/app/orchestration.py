"""Deterministic graph validation and scoped artifact context."""
from .contracts import Plan, TaskSpec, Artifact

REGISTRY = {
    'architect': 'Interpret requirements and propose bounded designs.',
    'programmer': 'Implement targeted corrections as complete revisions in the experiment language.',
    'debugger': 'Identify root causes and testable defect hypotheses.',
    'optimizer': 'Propose algorithmic improvements preserving behavior.',
    'reviewer': 'Independently assess correctness and concrete failure risks.',
    'adversary': 'Find concrete counterexamples to invalid assumptions.',
    'test_engineer': 'Produce supplemental tests without changing acceptance criteria.',
    'documentarian': 'Explain observable results and limitations.',
}
OUTPUTS = {
    'architect': {'analysis'}, 'programmer': {'code_revision'},
    'debugger': {'defect_hypothesis', 'analysis'}, 'optimizer': {'code_revision', 'analysis'},
    'reviewer': {'review_finding'}, 'adversary': {'counterexample', 'review_finding'},
    'test_engineer': {'test_suite'}, 'documentarian': {'final_explanation'},
}


def resolve_dependencies(plan: Plan):
    """Resolve an artifact-type reference only when it has exactly one producer.

    Keep the original proposal intact; the repaired plan still passes all DAG policies.
    """
    resolved = plan.model_copy(deep=True)
    ids = {task.id for task in resolved.tasks}
    for task in resolved.tasks:
        dependencies = []
        for reference in task.dependencies:
            if reference in ids:
                dependencies.append(reference)
                continue
            producers = [other.id for other in resolved.tasks if other.id != task.id and other.expected_artifact == reference]
            if len(producers) != 1:
                reason = 'Ambiguous' if producers else 'Unknown'
                raise ValueError(f'{reason} dependency "{reference}" in task "{task.id}"; dependencies must identify a task.')
            dependencies.append(producers[0])
        task.dependencies = dependencies
    return resolved


def validate_plan(plan: Plan, allowed: list[str], remaining: int):
    tasks = {t.id: t for t in plan.tasks}
    if len(tasks) != len(plan.tasks):
        raise ValueError('Duplicate task ID')
    if len(tasks) > remaining:
        raise ValueError('Plan exceeds remaining call budget')
    if sum(t.expected_artifact == 'code_revision' for t in plan.tasks) != 1:
        raise ValueError('Initial plan requires one explicit candidate producer')
    for task in plan.tasks:
        if task.role not in allowed or task.role not in REGISTRY:
            raise ValueError('Capability not allowed')
        if task.expected_artifact not in OUTPUTS[task.role]:
            raise ValueError('Artifact incompatible with capability')
        if len(set(task.dependencies)) != len(task.dependencies) or any(d not in tasks for d in task.dependencies):
            raise ValueError('Invalid dependency')
    visited, visiting = set(), set()

    def visit(key):
        if key in visiting:
            raise ValueError('Execution graph contains a cycle')
        if key in visited:
            return
        visiting.add(key)
        for dependency in tasks[key].dependencies:
            visit(dependency)
        visiting.remove(key)
        visited.add(key)
    for key in tasks:
        visit(key)
    if max((sum(t.id in x.dependencies for x in plan.tasks) for t in plan.tasks), default=0) > 3:
        raise ValueError('Excessive fan-out')
    return plan


def runnable(tasks: list[TaskSpec], completed: set[str], started: set[str]):
    return [t for t in tasks if t.id not in started and set(t.dependencies) <= completed]


def context(task: TaskSpec, originals: list[Artifact], outputs: dict[str, Artifact]):
    return originals + [outputs[d] for d in task.dependencies]
