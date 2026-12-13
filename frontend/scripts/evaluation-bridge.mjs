import {chromium} from '@playwright/test';
import {createInterface} from 'node:readline';
const browser=await chromium.launch();
const page=await browser.newPage();
await page.goto('http://127.0.0.1:8765');
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
 try {
  const request=JSON.parse(line);
  const result=await page.evaluate(async request=>new Promise(resolve=>{
   const frame=document.createElement('iframe');frame.hidden=true;frame.sandbox='allow-scripts';frame.src='/execution/frame.html';
   const channel=new MessageChannel(); let timer;
   const finish=cases=>{clearTimeout(timer);frame.remove();channel.port1.close();resolve(cases)};
   const fail=(status,detail)=>finish(request.experiment.evaluation_cases.map(c=>({id:c.id,status,detail})));
   timer=setTimeout(()=>fail('unavailable','Runtime initialization timed out'),45000);
   channel.port1.onmessage=({data})=>{
    if(data.type==='ready'){
     clearTimeout(timer);timer=setTimeout(()=>fail('timeout','Execution time limit exceeded'),request.experiment.execution_limits.timeout_ms);
     channel.port1.postMessage({type:'evaluate',source:request.source,language:request.experiment.language,entrypoint:request.experiment.entrypoint,cases:request.experiment.evaluation_cases});
    }else if(data.type==='result')finish(data.cases);
    else if(data.type==='error')fail('unavailable',data.detail);
   };
   frame.onload=()=>frame.contentWindow.postMessage({type:'initialize',base:location.origin,language:request.experiment.language},'*',[channel.port2]);
   document.body.append(frame);
  }),request);
  console.log(JSON.stringify({cases:result}));
 }catch(e){console.log(JSON.stringify({error:String(e.message)}))}
}
await browser.close();
