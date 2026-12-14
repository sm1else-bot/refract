"""Capture ten bounded, real model runs and browser-executed acceptance results."""
import asyncio,json,sys,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'backend'))
from app.config import Settings
from app.contracts import EvaluationReport
from app.engine import Run
from app.experiments import load_experiments
from app.inference.provider import OpenAICompatible
from app.persistence import Ledger

async def main():
 settings=Settings()
 if settings.llm_provider!='openai_compatible':raise SystemExit('Configured Lava-compatible provider required')
 provider=OpenAICompatible(settings)
 bridge=await asyncio.create_subprocess_exec('node','scripts/evaluation-bridge.mjs',cwd=ROOT/'frontend',stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE)
 catalog=json.loads((ROOT/'archives/catalog.json').read_text())
 ledger=Ledger(settings.database_path); experiments=load_experiments();manifest=[]
 async def evaluate(source,experiment):
  bridge.stdin.write((json.dumps(dict(source=source,experiment=experiment.model_dump()))+'\n').encode());await bridge.stdin.drain()
  line=await asyncio.wait_for(bridge.stdout.readline(),60)
  receipt=json.loads(line)
  if 'error' in receipt:raise RuntimeError(receipt['error'])
  if any(c['status']=='unavailable' for c in receipt['cases']):raise RuntimeError(str(receipt))
  return receipt['cases']
 try:
  await provider.eligible()
  for item in catalog:
   directory=ROOT/'archives'/item['id'];directory.mkdir(exist_ok=True)
   if (directory/'summary.json').exists() and (previous := json.loads((directory/'summary.json').read_text())).get('pipeline_version') == 'specialist-handoffs-v3' and previous.get('checks', 0) > 0:
    summary=json.loads((directory/'summary.json').read_text());manifest.append(summary);print('EXISTS '+item['id'],flush=True);continue
   experiment=experiments[item['id']]
   baseline=await evaluate(experiment.source,experiment)
   print('START '+item['id']+' baseline '+str(sum(c['status']=='passed' for c in baseline))+'/'+str(len(baseline)),flush=True)
   run=Run(experiment,'authorized-archive-capture',ledger,settings,provider,asyncio.Semaphore(settings.max_concurrent_model_calls))
   run.job=asyncio.create_task(run.execute());handled=set()
   while not run.job.done():
    if run.pending_evaluation and run.pending_evaluation[0] not in handled:
     artifact_id=run.pending_evaluation[0];handled.add(artifact_id)
     cases=await evaluate(run.artifacts[artifact_id].content,experiment.model_copy(update={'evaluation_cases':run.pending_cases}))
     run.submit_evaluation(EvaluationReport(artifact_id=artifact_id,environment='isolated_browser',cases=cases))
    await asyncio.sleep(.05)
   await run.job
   events=[e.model_dump() for e in run.events]
   recording=dict(schema_version=1,kind='captured_execution',title=item['title'],description=item['description'],events=events)
   (directory/'events.json').write_text(json.dumps(recording,indent=2),encoding='utf-8')
   (directory/'input.json').write_text(experiment.model_dump_json(indent=2),encoding='utf-8')
   (directory/'baseline.json').write_text(json.dumps(baseline,indent=2),encoding='utf-8')
   ext={'python':'py','javascript':'js','typescript':'ts','sql':'sql','lua':'lua'}[experiment.language]
   (directory/f'original.{ext}').write_text(experiment.source,encoding='utf-8')
   revisions=[a for a in run.artifacts.values() if a.type=='code_revision']
   for i,a in enumerate(revisions,1):(directory/f'revision-{i}.{ext}').write_text(a.content,encoding='utf-8')
   terminal=events[-1]; final_id=terminal['payload'].get('final_artifact_id')
   if final_id:(directory/f'final.{ext}').write_text(run.artifacts[final_id].content,encoding='utf-8')
   reports=[e['payload']['report'] for e in events if e['type']=='evaluation.completed']
   (directory/'evaluations.json').write_text(json.dumps(reports,indent=2),encoding='utf-8')
   artifacts=[a.model_dump() for a in run.artifacts.values()]
   (directory/'artifacts.json').write_text(json.dumps(artifacts,indent=2),encoding='utf-8')
   for artifact in run.artifacts.values():
    if artifact.type == 'test_suite':(directory/'generated-tests.json').write_text(artifact.content,encoding='utf-8')
   final=reports[-1]['cases'] if reports else []
   summary={**item,'run_id':run.id,'outcome':terminal['payload'].get('outcome',terminal['type']),'calls':run.upstream_calls,'tokens':sum((e['payload'].get('usage') or {}).get('total_tokens',0) for e in events if e['type']=='task.completed'),'checks':len(final),'passed':sum(c['status']=='passed' for c in final),'baseline_passed':sum(c['status']=='passed' for c in baseline),'baseline_checks':len(baseline),'pipeline_version':'specialist-handoffs-v3','revisions':len(revisions),'event_count':len(events),'model':provider.model,'started_at':events[0]['timestamp'],'finished_at':events[-1]['timestamp'],'sha256':hashlib.sha256((directory/'events.json').read_bytes()).hexdigest()}
   (directory/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8');manifest.append(summary)
   (ROOT/'archives/manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
   print('DONE '+json.dumps(summary),flush=True)
  (ROOT/'archives/manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
 finally:
  bridge.stdin.close();await bridge.wait();await provider.close()
if __name__=='__main__':asyncio.run(main())
