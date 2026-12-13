import pytest
from app.contracts import Plan
from app.orchestration import resolve_dependencies, validate_plan


def proposal(dependency='analysis'):
    return Plan.model_validate({'tasks':[
        {'id':'architect-1','role':'architect','objective':'Analyze','dependencies':[], 'expected_artifact':'analysis','validation':'Find defect'},
        {'id':'programmer-1','role':'programmer','objective':'Repair','dependencies':[dependency], 'expected_artifact':'code_revision','validation':'Evaluate candidate'},
    ],'completion_criteria':'Evaluate the repaired code'})


def test_reported_artifact_reference_is_resolved_without_mutating_proposal():
    original=proposal()
    fixed=resolve_dependencies(original)
    assert original.tasks[1].dependencies==['analysis']
    assert fixed.tasks[1].dependencies==['architect-1']
    validate_plan(fixed,['architect','programmer'],7)


def test_resolution_preserves_rejection_of_unknown_ambiguous_and_cyclic_plans():
    with pytest.raises(ValueError,match='Unknown dependency'):
        resolve_dependencies(proposal('missing'))
    ambiguous=proposal()
    second=ambiguous.tasks[0].model_copy(update={'id':'architect-2'})
    ambiguous.tasks.append(second)
    with pytest.raises(ValueError,match='Ambiguous dependency'):
        resolve_dependencies(ambiguous)
    cyclic=proposal()
    cyclic.tasks[0].dependencies=['code_revision']
    with pytest.raises(ValueError,match='cycle'):
        validate_plan(resolve_dependencies(cyclic),['architect','programmer'],7)
