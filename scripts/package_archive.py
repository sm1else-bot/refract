"""Package the captured collection and its index without changing execution records."""
from pathlib import Path
import json,hashlib,zipfile
ROOT=Path(__file__).resolve().parents[1]
archive=ROOT/'archives';manifest=json.loads((archive/'manifest.json').read_text())
rows=['# Recorded programs','', '10 programs · 5 languages · Codestral through Lava.','', '| Program | Language | Original checks | Final checks | Calls | Revisions |', '|---|---|---:|---:|---:|---:|']
for item in manifest:
 d=archive/item['id'];rows.append(f"| [{item['title']}]({item['id']}/) | {item['language']} | {item['baseline_passed']}/{item['checks']} | {item['passed']}/{item['checks']} | {item['calls']} | {item['revisions']} |")
 ext={'python':'py','javascript':'js','typescript':'ts','sql':'sql','lua':'lua'}[item['language']]
 lines=[f"# {item['title']}",'',item['description'],'',f"Language: {item['language']} · Model: {item['model']} · Calls: {item['calls']} · Tokens: {item['tokens']:,}",f"Checks: {item['baseline_passed']}/{item['checks']} original → {item['passed']}/{item['checks']} final",f"Run: `{item['run_id']}`",'',f"- [Original source](original.{ext})",f"- [Final source](final.{ext})",'- [Complete event recording](events.json)','- [All artifacts](artifacts.json)','- [Acceptance results for every revision](evaluations.json)','- [Original acceptance results](baseline.json)','- [Input and specification](input.json)','- [Run metadata](summary.json)','', '## Revisions','']
 lines += [f'- [Revision {i}](revision-{i}.{ext})' for i in range(1,item['revisions']+1)]
 (d/'README.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
rows += ['',f"Total: {sum(i['calls'] for i in manifest)} model calls · {sum(i['tokens'] for i in manifest):,} tokens · {sum(i['event_count'] for i in manifest)} events.",'','[Download the complete archive](refract-recordings.zip). Event recordings include every emitted output batch, task, artifact transfer, revision and evaluation result.','', 'Playback is available in the application’s program selector. Source, artifacts, acceptance cases and receipts are also readable directly in each program directory.']
(archive/'README.md').write_text('\n'.join(rows)+'\n',encoding='utf-8')
files=sorted(p for p in archive.rglob('*') if p.is_file() and p.name not in {'refract-recordings.zip','SHA256SUMS'})
(archive/'SHA256SUMS').write_text('\n'.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.relative_to(archive).as_posix() for p in files)+'\n')
with zipfile.ZipFile(archive/'refract-recordings.zip','w',zipfile.ZIP_DEFLATED) as z:
 for p in files+[archive/'SHA256SUMS']:z.write(p,p.relative_to(archive))
print(json.dumps({'programs':len(manifest),'languages':sorted(set(i['language'] for i in manifest)),'calls':sum(i['calls'] for i in manifest),'passed_runs':sum(i['passed']==i['checks'] for i in manifest),'checks_passed':sum(i['passed'] for i in manifest),'checks':sum(i['checks'] for i in manifest),'zip_bytes':(archive/'refract-recordings.zip').stat().st_size}))
