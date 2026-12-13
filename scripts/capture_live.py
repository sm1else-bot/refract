"""Explicitly authorized real inference capture, through the actual bounded engine.

No source is executed here. Verification is truthfully reported unavailable.
"""
import asyncio
import json
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'backend'))
from app.config import Settings
from app.contracts import EvaluationReport, EvaluationCase
from app.engine import Run
from app.experiments import load_experiments
from app.inference.provider import OpenAICompatible, OpenRouter
from app.persistence import Ledger


async def main():
    settings=Settings()
    if settings.llm_provider=='mock':
        raise SystemExit('Real inference must be explicitly configured before capture.')
    provider=OpenAICompatible(settings) if settings.llm_provider=='openai_compatible' else OpenRouter(settings)
    try:
        await provider.eligible()
        run=Run(load_experiments()['interval-union'],'local-authorized-capture',Ledger(settings.database_path),settings,provider,asyncio.Semaphore(settings.max_concurrent_model_calls))
        run.job=asyncio.create_task(run.execute())
        handled=set()
        while not run.job.done():
            if run.pending_evaluation and run.pending_evaluation[0] not in handled:
                artifact_id=run.pending_evaluation[0];handled.add(artifact_id)
                run.submit_evaluation(EvaluationReport(artifact_id=artifact_id,environment='isolated_browser',cases=[EvaluationCase(id=c.id,status='unavailable',detail='An isolated browser execution origin is not configured.') for c in run.experiment.evaluation_cases]))
            await asyncio.sleep(.05)
        await run.job
        terminal=run.events[-1]
        print(json.dumps({'run_id':run.id,'event':terminal.type,'outcome':terminal.payload.get('outcome'),'error':terminal.payload.get('error'),'calls':run.upstream_calls,'models':sorted({e.payload['model'] for e in run.events if e.type=='task.completed' and e.payload.get('model')}),'tasks':[{'role':e.payload.get('role'),'id':e.payload.get('task_id')} for e in run.events if e.type=='task.created']}))
        capture={'schema_version':1,'kind':'captured_execution','title':'Interval union · live inference capture','description':'Captured from the real orchestration engine and configured hosted model. Python evaluation was unavailable; no correctness claim is made.','events':[e.model_dump() for e in run.events]}
        # Keep a failed capture inspectable without displacing a usable recording.
        filename='flagship.live.events.json' if terminal.type=='run.completed' else 'live-failed.events.json'
        (ROOT/'fixtures'/filename).write_text(json.dumps(capture,indent=2),encoding='utf-8')
    finally:
        await provider.close()


if __name__=='__main__':asyncio.run(main())
