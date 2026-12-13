"""Capture the real engine with explicit deterministic test doubles."""
import asyncio
import json
import sys
import tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'backend'))
from app.config import Settings
from app.contracts import EvaluationReport, EvaluationCase
from app.engine import Run
from app.experiments import load_experiments
from app.inference.mock import MockProvider
from app.persistence import Ledger


async def main():
    with tempfile.TemporaryDirectory() as temp:
        settings = Settings(database_path=str(Path(temp)/'db.sqlite'))
        run = Run(load_experiments()['interval-union'],'fixture',Ledger(settings.database_path),settings,MockProvider(delay=.3),asyncio.Semaphore(3))
        run.job = asyncio.create_task(run.execute())
        handled = set()
        while not run.job.done():
            if run.pending_evaluation and run.pending_evaluation[0] not in handled:
                artifact_id = run.pending_evaluation[0]
                handled.add(artifact_id)
                await asyncio.sleep(.4)
                first = len(handled) == 1
                run.submit_evaluation(EvaluationReport(artifact_id=artifact_id,environment='deterministic_test',cases=[EvaluationCase(id=c.id,status='failed' if first and c.id in ('single','unsorted') else 'passed',detail='Test-double receipt. No Python was executed.') for c in run.experiment.evaluation_cases]))
            await asyncio.sleep(.01)
        await run.job
        result = {'schema_version':1,'kind':'deterministic_fixture','title':'Adaptive revision · engine fixture','description':'Captured from the real orchestration engine using mock inference and test-double evaluation receipts. Not a recorded LLM execution or computational verification.','events':[e.model_dump() for e in run.events]}
        (ROOT/'fixtures'/'flagship.events.json').write_text(json.dumps(result,indent=2),encoding='utf-8')


asyncio.run(main())
