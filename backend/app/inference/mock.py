"""Explicit test doubles, never presented as captured LLM inference."""
import asyncio
import json
from .provider import Completion, ProviderError

FIRST_REVISION = '''def merge_intervals(intervals):
    """Merge overlapping and touching reservations."""
    if not intervals:
        return []
    intervals.sort(key=lambda pair: pair[0])
    merged = [intervals[0]]
    for start, end in intervals[1:]:
        if start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged
'''

FINAL_REVISION = '''def merge_intervals(intervals):
    """Return an independent union without mutating the input."""
    merged = []
    for start, end in sorted(intervals, key=lambda pair: pair[0]):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged
'''


class MockProvider:
    is_mock = True

    def __init__(self, scenario: str = 'revision', delay: float = .025):
        self.scenario, self.delay = scenario, delay
        self.calls = 0
        self.active = 0
        self.peak = 0

    async def complete(self, role, payload, delta):
        self.calls += 1
        self.active += 1
        self.peak = max(self.peak, self.active)
        try:
            await asyncio.sleep(self.delay)
            if self.scenario == 'rate_limit':
                raise ProviderError('upstream_rate_limit', True)
            if self.scenario == 'malformed':
                return Completion('{invalid', 'deterministic/mock-v1')
            if role == 'planner':
                tasks = [
                    {'id':'diagnose','role':'debugger','objective':'Trace lost coverage through nested intervals.','dependencies':[],'expected_artifact':'defect_hypothesis','validation':'Identify a concrete failing input.'},
                    {'id':'review','role':'reviewer','objective':'Independently audit boundaries and input ownership.','dependencies':[],'expected_artifact':'review_finding','validation':'Check all functional requirements.'},
                    {'id':'implement','role':'programmer','objective':'Reconcile the findings into a targeted correction.','dependencies':['diagnose','review'],'expected_artifact':'code_revision','validation':'Run the predefined browser evaluation suite.'},
                ]
                if self.scenario == 'invalid_plan':
                    tasks[0]['dependencies'] = ['implement']
                data = {'tasks':tasks, 'completion_criteria':'Evaluate the final candidate against all predefined acceptance cases.'}
            else:
                revision = payload.get('revision', False)
                answers = {
                    'debugger': ('defect_hypothesis','The current interval is compared with its neighbor, not the accumulated union.','With [[1,10],[2,3],[4,8]], assigning end=3 shrinks the union. Track the accumulated right boundary and use max(end).'),
                    'reviewer': ('review_finding','Boundary and ownership requirements need independent checks.','The strict < comparison separates touching intervals. In-place sort and sharing intervals[0] violate input immutability and independent ownership. Every returned pair must be newly allocated.'),
                    'programmer': ('code_revision','Allocate independent intervals and preserve the full union.' if revision else 'Repair nested coverage and touching boundaries; submit for verification.', FINAL_REVISION if revision or self.scenario == 'success' else FIRST_REVISION),
                }
                kind, summary, content = answers.get(role, ('analysis','Test-only result','No production inference performed.'))
                data = {'artifact_type':kind, 'summary':summary, 'content':content}
            text = json.dumps(data)
            for offset in range(0, len(text), 120):
                await delta(text[offset:offset+120])
            return Completion(text, 'deterministic/mock-v1', None)
        finally:
            self.active -= 1
