import { test, expect } from '@playwright/test';
import path from 'node:path';

test('inspects genuine graph tasks, edges, artifacts, revisions and comparison',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/lab');
  await expect(page.getByText('Fixture ready',{exact:true})).toBeVisible();
  await expect(page.locator('.svelte-flow__node')).toHaveCount(8);
  await expect(page.locator('.view-host:not([hidden]) .monaco-editor').first()).toBeVisible();
  await expect(page.locator('.inspector-body h2')).toHaveText('Debugger');
  await page.locator('.svelte-flow__node').filter({hasText:'Reviewer'}).click();
  await expect(page.locator('.inspector-body h2')).toHaveText('Reviewer');
  await page.locator('.inspector-body').getByRole('button',{name:'Inspect artifact'}).click();
  await expect(page.locator('.artifact-preview')).toContainText('In-place sort');
  await page.getByRole('button',{name:'Revisions2',exact:true}).click();
  await page.getByRole('combobox',{name:'Code revision'}).selectOption({index:0});
  await expect(page.locator('.editor-footer')).toContainText('Revision 1');
  await page.getByRole('button',{name:'Compare',exact:true}).click();
  await expect(page.locator('.monaco-diff-editor')).toBeVisible();
  await expect(page.locator('.monaco-diff-editor .line-insert').first()).toBeVisible();
  await page.getByRole('button',{name:'Tests',exact:true}).click();
  await expect(page.locator('.file-bar')).toContainText('acceptance_cases.py');
  await page.getByRole('button',{name:'Brief',exact:true}).click();
  await expect(page.locator('.brief-content')).toContainText('Never mutate');
  await page.getByRole('button',{name:'Source',exact:true}).click();
  await page.locator('.svelte-flow__edge-interaction').first().click({force:true});
  await expect(page.locator('.inspector-body')).toContainText('GRAPH CONNECTION');
  expect(errors).toEqual([]);
});

test('recording supports restart, stepping, scrub, speed and play/pause',async({page})=>{
  await page.goto('/lab');await expect(page.getByText('Fixture ready',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Restart recording'}).click();
  await expect(page.locator('.svelte-flow__node')).toHaveCount(0);
  await page.getByRole('button',{name:'Step to next event'}).click();
  await expect(page.locator('.svelte-flow__node')).toHaveCount(1);
  await page.getByRole('combobox',{name:'Playback speed'}).selectOption('4');
  await page.getByRole('button',{name:'Play recording'}).click();
  await expect(page.getByRole('button',{name:'Pause recording'})).toBeVisible();
  await page.getByRole('button',{name:'Pause recording'}).click();
  await page.getByRole('slider',{name:'Execution timeline'}).fill('0');
  await expect(page.locator('.svelte-flow__node')).toHaveCount(0);
  const slider=page.getByRole('slider',{name:'Execution timeline'});
  await slider.fill((await slider.getAttribute('max'))!);
  await expect(page.locator('.svelte-flow__node')).toHaveCount(8);
});

test('panels resize by pointer and keyboard without overflow',async({page})=>{
  await page.goto('/lab');await expect(page.getByText('Fixture ready',{exact:true})).toBeVisible();
  const separator=page.getByRole('separator',{name:'Resize source panel'});
  const before=await page.locator('.source-panel').boundingBox();
  const box=(await separator.boundingBox())!;
  await page.mouse.move(box.x+2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+65,box.y+box.height/2,{steps:8});await page.mouse.up();
  expect((await page.locator('.source-panel').boundingBox())!.width).toBeGreaterThan(before!.width+40);
  await separator.focus();await page.keyboard.press('Home');
  expect(Math.abs((await page.locator('.source-panel').boundingBox())!.width-before!.width)).toBeLessThan(2);
  await page.keyboard.press('ArrowRight');
  expect((await page.locator('.source-panel').boundingBox())!.width).toBeGreaterThan(before!.width);
  await page.getByRole('button',{name:'Laboratory settings'}).click();
  await expect(page.getByRole('dialog')).toContainText('Isolated browser runtime pending');
  await page.getByRole('button',{name:'Reset panel layout'}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('runs the actual local engine and honestly reports evaluation unavailable',async({page})=>{
  await page.goto('/lab');await expect(page.getByText('Fixture ready',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Run fixture'}).click();
  await expect(page.getByRole('button',{name:'Stop',exact:true})).toBeVisible();
  await expect(page.locator('.toolbar-status')).toContainText('evaluation unavailable',{timeout:15000});
  await expect(page.locator('.svelte-flow__node')).toHaveCount(6);
  await page.locator('.svelte-flow__node').filter({hasText:'Verification'}).click();
  await expect(page.locator('.inspector-body')).toContainText('unavailable');
  await page.getByRole('button',{name:'Return to recording'}).click();
  await expect(page.locator('.svelte-flow__node')).toHaveCount(8);
});

test('cancels an in-flight run',async({page})=>{
  await page.goto('/lab');await expect(page.getByText('Fixture ready',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Run fixture'}).click();
  await page.getByRole('button',{name:'Stop',exact:true}).click();
  await expect(page.locator('.toolbar-status')).toContainText('Cancelled');
});

test('renders model content as text and recovers from run admission failure',async({page})=>{
  await page.route('**/api/recordings/flagship',async route=>{
    const response=await route.fetch();const data=await response.json();
    const a=data.events.find((e:any)=>e.type==='task.artifact.created'&&e.payload.artifact.type==='defect_hypothesis');
    a.payload.artifact.summary='<img src=x onerror="window.injected=true">';
    await route.fulfill({json:data});
  });
  await page.route('**/api/runs',route=>route.fulfill({status:429,json:{detail:'The laboratory is at capacity. Explore a recorded experiment.'}}));
  await page.goto('/lab');await expect(page.getByText('Fixture ready',{exact:true})).toBeVisible();
  await expect(page.locator('.output-summary')).toContainText('<img src=x');
  expect(await page.locator('.output-summary img').count()).toBe(0);
  await page.getByRole('button',{name:'Run fixture'}).click();
  await expect(page.locator('.error-banner')).toContainText('at capacity');
  await page.getByRole('button',{name:'Dismiss error'}).click();
  await expect(page.locator('.error-banner')).toHaveCount(0);
});

for(const viewport of [{width:1440,height:900},{width:1920,height:1080},{width:1280,height:800},{width:2560,height:1440}]) {
  test(`visual inspection ${viewport.width}x${viewport.height}`,async({page})=>{
    await page.setViewportSize(viewport);await page.goto('/lab');
    await expect(page.getByText('Fixture ready',{exact:true})).toBeAttached();
    await expect(page.locator('.svelte-flow__node')).toHaveCount(8);
    await page.waitForTimeout(400);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:path.resolve(`../docs/screenshots/laboratory-${viewport.width}x${viewport.height}.png`),fullPage:true});
    if(viewport.width===1440){
      await page.getByRole('button',{name:'Compare',exact:true}).click();
      await expect(page.locator('.monaco-diff-editor')).toBeVisible();
      await expect(page.locator('.monaco-diff-editor .line-insert').first()).toBeVisible();
      await page.screenshot({path:path.resolve('../docs/screenshots/revision-comparison.png'),fullPage:true});
    }
  });
}
