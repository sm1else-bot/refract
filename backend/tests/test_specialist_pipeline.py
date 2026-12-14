import pytest
from app.contracts import Plan
from app.orchestration import validate_plan

def specialist_plan():
    roles=['syntax_fixer','optimizer','test_engineer','documentarian']
    return Plan(tasks=[dict(id=f'step-{i}',role=role,objective='Specialist pass',dependencies=[f'step-{i-1}'] if i else [],expected_artifact='test_suite' if i==2 else 'code_revision',validation='Check output') for i,role in enumerate(roles)],completion_criteria='Verify documented source')

def test_sequential_code_producers_are_accepted_and_forks_rejected():
    plan=specialist_plan()
    validate_plan(plan,[t.role for t in plan.tasks],7,'refactor')
    plan.tasks[1].dependencies=[]
    with pytest.raises(ValueError,match='ordered handoff chain'):
        validate_plan(plan,[t.role for t in plan.tasks],7,'refactor')

def test_comment_only_documentarian_is_not_a_refactoring_pass():
    plan=specialist_plan();plan.tasks[-1].expected_artifact='final_explanation'
    with pytest.raises(ValueError,match='consume the previous'):
        validate_plan(plan,[t.role for t in plan.tasks],7,'refactor')
