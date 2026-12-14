"""Deterministic graph validation and scoped artifact context."""
from .contracts import Plan, TaskSpec, Artifact

REGISTRY = {
    'syntax_fixer': 'Fix syntax, formatting, naming and style in the current source. Preserve its behavior and algorithms. Return a complete code_revision, not commentary.',
    'architect': 'Interpret requirements and propose bounded designs.',
    'programmer': 'Implement targeted corrections as complete revisions in the experiment language.',
    'debugger': 'Identify root causes and testable defect hypotheses.',
    'optimizer': 'Work on the current source from the Syntax Fixer. Repair logical defects against all requirements and improve algorithms, complexity and data structures. Return a complete code_revision. Preserve prior style improvements.',
    'reviewer': 'Independently assess correctness and concrete failure risks.',
    'adversary': 'Find concrete counterexamples to invalid assumptions.',
    'test_engineer': 'Produce 3 to 5 concrete additional cases based on the specification, not the candidate behavior. Return JSON with summary and a cases array matching the provided schema. Arguments must exactly follow the solve signature. Expected values must be independently derived. Use JSON arrays, never Python tuples. Keep individual cases small and readable.',
    'documentarian': 'Work on the latest complete source and the test engineer artifact. For code_revision add precise idiomatic function/API documentation and useful comments while preserving all existing behavior, formatting and algorithms. Return the complete documented source, never just an explanation. For final_explanation summarize concrete changes.',
}
OUTPUTS = {
    'syntax_fixer': {'code_revision'},
    'architect': {'analysis'}, 'programmer': {'code_revision'},
    'debugger': {'defect_hypothesis', 'analysis'}, 'optimizer': {'code_revision', 'analysis'},
    'reviewer': {'review_finding'}, 'adversary': {'counterexample', 'review_finding'},
    'test_engineer': {'test_suite'}, 'documentarian': {'final_explanation', 'code_revision'},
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


def validate_plan(plan: Plan, allowed: list[str], remaining: int, workflow: str = 'adaptive'):
    tasks = {t.id: t for t in plan.tasks}
    if len(tasks) != len(plan.tasks):
        raise ValueError('Duplicate task ID')
    if len(tasks) > remaining:
        raise ValueError('Plan exceeds remaining call budget')
    producers = [t for t in plan.tasks if t.expected_artifact == 'code_revision']
    if not producers:
        raise ValueError('Plan requires an explicit candidate producer')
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
    def ancestors(key):
        found = set()
        for parent in tasks[key].dependencies:
            found.add(parent)
            found.update(ancestors(parent))
        return found
    for i, left in enumerate(producers):
        for right in producers[i+1:]:
            if left.id not in ancestors(right.id) and right.id not in ancestors(left.id):
                raise ValueError('Code revisions must form one ordered handoff chain')
    if workflow == 'refactor':
        roles = ['syntax_fixer', 'optimizer', 'test_engineer', 'documentarian']
        if [t.role for t in plan.tasks] != roles:
            raise ValueError('Refactoring requires syntax, optimization, tests and documentation in order')
        for index, task in enumerate(plan.tasks):
            expected = [plan.tasks[index-1].id] if index else []
            if task.dependencies != expected or task.expected_artifact != ('test_suite' if index == 2 else 'code_revision'):
                raise ValueError('Each refactoring specialist must consume the previous specialist output')
    if max((sum(t.id in x.dependencies for x in plan.tasks) for t in plan.tasks), default=0) > 3:
        raise ValueError('Excessive fan-out')
    return plan


def runnable(tasks: list[TaskSpec], completed: set[str], started: set[str]):
    return [t for t in tasks if t.id not in started and set(t.dependencies) <= completed]


def context(task: TaskSpec, originals: list[Artifact], outputs: dict[str, Artifact]):
    return originals + [outputs[d] for d in task.dependencies]
