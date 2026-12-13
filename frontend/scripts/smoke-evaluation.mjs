import { chromium } from '@playwright/test';
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1440,height:950}});
page.on('console',m=>{if(m.type()==='error') console.log('browser:',m.text().slice(0,350))});
await page.goto('http://127.0.0.1:8765');
await page.getByRole('button',{name:'Run Pipeline',exact:true}).waitFor();
console.log('title:',await page.locator('h1').textContent());
async function check(fix=false) { return page.evaluate(async(fix)=>{
 const experiments=await(await fetch('/api/experiments')).json();
 const experiment=experiments.find(e=>e.id==='code-refactoring');
 return new Promise(resolve=>{
 const frame=document.createElement('iframe');frame.sandbox='allow-scripts';frame.src='/execution/frame.html';frame.hidden=true;
 const channel=new MessageChannel();const timeout=setTimeout(()=>{frame.remove();resolve({error:'timeout'})},40000);
 channel.port1.onmessage=({data})=>{
 if(data.type==='ready') channel.port1.postMessage({type:'evaluate',source:experiment.source + (fix ? '\n_original_stats = calculate_stats\ndef calculate_stats(numbers):\n    return _original_stats(numbers) if numbers else {"sum":0,"avg":None,"min":None,"max":None}\n' : ''),entrypoint:experiment.entrypoint,cases:experiment.evaluation_cases});
 else {clearTimeout(timeout);frame.remove();resolve(data)};
 };
 frame.onload=()=>frame.contentWindow.postMessage({type:'initialize',base:location.origin},'*',[channel.port2]);document.body.append(frame);
 });
},fix); }
const result = await check();
const repaired = await check(true);
console.log(JSON.stringify({baseline:result,repaired}));
await page.screenshot({path:'../docs/screenshots/refactoring.png'});
await browser.close();
if(result.type!=='result'||result.cases.length!==8||!result.cases.some(c=>c.status==='runtime_error')||repaired.type!=='result'||repaired.cases.some(c=>c.status!=='passed'))process.exit(1);
