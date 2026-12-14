"""Package the captured collection and its index without changing execution records."""
from pathlib import Path
import json,hashlib,zipfile
ROOT=Path(__file__).resolve().parents[1]
archive=ROOT/'archives';manifest=json.loads((archive/'manifest.json').read_text())
# Remove stale files left by shorter replacement captures; prior runs live in history.
for summary_path in archive.rglob('summary.json'):
 data=json.loads(summary_path.read_text(encoding='utf-8')); directory=summary_path.parent
 events=json.loads((directory/'events.json').read_text(encoding='utf-8'))['events']
 for file in directory.glob('revision-*.*'):
  if int(file.stem.split('-')[-1]) > data['revisions']:file.unlink()
 if not events[-1]['payload'].get('final_artifact_id'):
  for file in directory.glob('final.*'):file.unlink()
for item in manifest:
 reports=json.loads((archive/item['id']/'evaluations.json').read_text(encoding='utf-8'))
 final=reports[-1]['cases']
 fixed=[c for c in final if not c['id'].startswith('generated-')]
 generated=[c for c in final if c['id'].startswith('generated-')]
 item.update(fixed_checks=len(fixed),fixed_passed=sum(c['status']=='passed' for c in fixed),generated_checks=len(generated),generated_passed=sum(c['status']=='passed' for c in generated))
 (archive/item['id']/'summary.json').write_text(json.dumps(item,indent=2)+'\n',encoding='utf-8')
(archive/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
rows=['# Recorded programs','', '10 programs · 5 languages · Codestral through Lava.','', 'Lead Programmer → Syntax Fixer → Performance Optimizer → Test Generator → Docstring Writer → verification. Each source-producing specialist consumes the previous revision. Generated cases execute alongside the fixed suite.','', '[Previous recordings](history/single-producer-v1/) are preserved in history.','', '| Program | Language | Original | Fixed suite | Generated suite | Calls | Revisions |', '|---|---|---:|---:|---:|---:|---:|']
for item in manifest:
 d=archive/item['id'];rows.append(f"| [{item['title']}]({item['id']}/) | {item['language']} | {item['baseline_passed']}/{item.get('baseline_checks',item['checks'])} | {item['fixed_passed']}/{item['fixed_checks']} | {item['generated_passed']}/{item['generated_checks']} | {item['calls']} | {item['revisions']} |")
 ext={'python':'py','javascript':'js','typescript':'ts','sql':'sql','lua':'lua'}[item['language']]
 lines=[f"# {item['title']}",'',item['description'],'',f"Language: {item['language']} · Model: {item['model']} · Calls: {item['calls']} · Tokens: {item['tokens']:,}",f"Checks: {item['baseline_passed']}/{item.get('baseline_checks',item['checks'])} original → {item['passed']}/{item['checks']} final",f"Run: `{item['run_id']}`",'',f"- [Original source](original.{ext})",f"- [Final source](final.{ext})",'- [Complete event recording](events.json)','- [All artifacts](artifacts.json)','- [Generated test cases](generated-tests.json)','- [Acceptance results for every revision](evaluations.json)','- [Original acceptance results](baseline.json)','- [Input and specification](input.json)','- [Run metadata](summary.json)','', '## Revisions','']
 lines += [f'- [Revision {i}](revision-{i}.{ext})' for i in range(1,item['revisions']+1)]
 (d/'README.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
rows += ['',f"Total: {sum(i['calls'] for i in manifest)} model calls · {sum(i['tokens'] for i in manifest):,} tokens · {sum(i['event_count'] for i in manifest)} events.",'','[Download the complete archive](refract-recordings.zip). Event recordings include every emitted output batch, task, artifact transfer, revision and evaluation result.','', 'Playback is available in the application’s program selector. Source, artifacts, acceptance cases and receipts are also readable directly in each program directory.']
(archive/'README.md').write_text('\n'.join(rows)+'\n',encoding='utf-8')
files=sorted(p for p in archive.rglob('*') if p.is_file() and p.name not in {'refract-recordings.zip','SHA256SUMS'})
(archive/'SHA256SUMS').write_text('\n'.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.relative_to(archive).as_posix() for p in files)+'\n')
with zipfile.ZipFile(archive/'refract-recordings.zip','w',zipfile.ZIP_DEFLATED) as z:
 for p in files+[archive/'SHA256SUMS']:z.write(p,p.relative_to(archive))
print(json.dumps({'programs':len(manifest),'languages':sorted(set(i['language'] for i in manifest)),'calls':sum(i['calls'] for i in manifest),'passed_runs':sum(i['passed']==i['checks'] for i in manifest),'checks_passed':sum(i['passed'] for i in manifest),'checks':sum(i['checks'] for i in manifest),'zip_bytes':(archive/'refract-recordings.zip').stat().st_size}))
