import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const manifest=JSON.parse(readFileSync('../archives/manifest.json','utf8'));
if(manifest.length!==10)throw Error('Ten complete recordings required');
const env={...process.env,VITE_STATIC_ARCHIVE:'true',VITE_SITE_BASE:process.env.VITE_SITE_BASE || '/refract/'};
const result=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir','pages-dist'],{stdio:'inherit',env});
if(result.status!==0)process.exit(result.status ?? 1);
mkdirSync('pages-dist/data/recordings',{recursive:true});
const experiments=[];
for(const item of manifest){
 const text=readFileSync(`../archives/${item.id}/events.json`,'utf8');
 // Git may check out the same JSON with LF or CRLF; accept either exact byte form.
 const forms=[text.replace(/\r\n/g,'\n'),text.replace(/\r?\n/g,'\r\n')];
 if(!forms.some(value=>createHash('sha256').update(value).digest('hex')===item.sha256))throw Error('Recording integrity check failed: '+item.id);
 writeFileSync(`pages-dist/data/recordings/${item.id}.json`,text);
 experiments.push(JSON.parse(readFileSync(`../archives/${item.id}/input.json`,'utf8')));
}
writeFileSync('pages-dist/data/experiments.json',JSON.stringify(experiments));
writeFileSync('pages-dist/data/recordings.json',JSON.stringify(manifest));
writeFileSync('pages-dist/data/config.json',JSON.stringify({mode:'archive',evaluation_enabled:false,turnstile_site_key:'',provider:'lava',model:manifest[0].model}));
const html=readFileSync('pages-dist/index.html','utf8');
mkdirSync('pages-dist/lab',{recursive:true});
writeFileSync('pages-dist/lab/index.html',html);
writeFileSync('pages-dist/404.html',html);
writeFileSync('pages-dist/.nojekyll','');
console.log(`Exported ${manifest.length} recordings, primary view and /lab at ${env.VITE_SITE_BASE}`);
