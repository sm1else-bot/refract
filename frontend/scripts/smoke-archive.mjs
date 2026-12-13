import { chromium } from '@playwright/test';
import {readFileSync,mkdirSync} from 'node:fs';
const manifest=JSON.parse(readFileSync('../archives/manifest.json','utf8'));
const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1440,height:950},reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));let admissions=0;
page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/api/runs'))admissions++});
await page.goto('http://127.0.0.1:8765');
await page.getByRole('button',{name:'Play Recording',exact:true}).waitFor();
mkdirSync('../docs/screenshots/archive',{recursive:true});
for(const item of manifest){
 await page.locator('#primary-experiment').selectOption(item.id);
 await page.waitForFunction(title=>document.querySelector('h1')?.textContent===title,item.title);
 await page.locator('.p-playback input[type=range]').evaluate(input=>{input.value=input.max;input.dispatchEvent(new Event('input',{bubbles:true}))});
 await page.waitForFunction(()=>document.querySelector('.p-run-outcome')!==null);
 const checks=await page.locator('.p-evaluation-heading strong').last().textContent();
 if(!checks.includes(`${item.passed} / ${item.checks}`))throw Error(item.id+' incorrect result: '+checks);
 const body=await page.locator('body').innerText();
 if(/not independently trusted|private model reasoning|No LLM inference|No Python was executed|browser-reported/i.test(body))throw Error('Boilerplate found in '+item.id);
 await page.evaluate(async()=>{await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))});
 await page.screenshot({path:`../docs/screenshots/archive/${item.id}.png`});
 console.log(item.id+': '+checks.trim());
}
await page.getByRole('link',{name:'Execution Lab',exact:true}).click();
await page.locator('.view-host:not([hidden]) .canvas-body .svelte-flow').waitFor();
const body=await page.locator('body').innerText();
if(/not independently trusted|private model reasoning|No LLM inference|No Python was executed|browser-reported/i.test(body))throw Error('Boilerplate found in lab');
if(admissions||errors.length)throw Error(JSON.stringify({admissions,errors}));
console.log('10 recordings played; graph rendered; zero inference requests.');await browser.close();
