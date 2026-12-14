import { chromium, expect } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const base = (process.env.PAGES_URL ?? 'http://127.0.0.1:8766/refract/').replace(/\/?$/, '/');
const manifest = JSON.parse(readFileSync('../archives/manifest.json', 'utf8'));
const records = Object.fromEntries(
  manifest.map((item) => [
    item.id,
    JSON.parse(readFileSync(`../archives/${item.id}/events.json`, 'utf8')),
  ]),
);
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 950 },
  reducedMotion: 'reduce',
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [],
  requests = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('request', (r) => {
  if (r.url().includes('/api/')) requests.push(r.url());
});
mkdirSync('../docs/screenshots/ui-cleanup', { recursive: true });
const view = () => page.locator('.view-host:not([hidden])');
const forbidden =
  /recording|recorded|replay|archived execution|curated source|preserved original|original source|\bLatest\b|live inference|Run live|mock provider|PROTOCOL|LABORATORY NOTES|Execution results/i;
async function audit() {
  const text = await view().innerText();
  if (forbidden.test(text)) throw Error('Unwanted copy: ' + text.match(forbidden));
  expect(await view().getByRole('button', { name: 'Run', exact: true }).count()).toBe(1);
  expect(await view().locator('select:visible').count()).toBe(0);
}
async function choose(item) {
  await view().getByRole('button', { name: 'Program', exact: true }).click();
  await page
    .getByRole('listbox', { name: 'Program', exact: true })
    .getByRole('option')
    .filter({ hasText: item.title })
    .click();
  await expect(page.locator('.presentation-root')).toHaveAttribute(
    'data-run-id',
    records[item.id].events[0].run_id,
  );
  await expect(view().getByRole('status')).toHaveText('Ready');
}
async function seek(sequence) {
  await view()
    .getByRole('slider', { name: 'Execution timeline' })
    .evaluate((input, n) => {
      input.value = String(n);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, sequence);
  await expect(page.locator('.presentation-root')).toHaveAttribute(
    'data-sequence',
    String(sequence),
  );
  await page.evaluate(() => new Promise(requestAnimationFrame));
}
async function copy() {
  await view()
    .getByRole('button', { name: /^(Copy code|Copied)$/ })
    .click();
  await expect(view().getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
  return page.evaluate(() => navigator.clipboard.readText());
}
async function shot(name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    );
  });
  await page.screenshot({ path: `../docs/screenshots/ui-cleanup/${name}.png` });
}
await page.goto(base);
await expect(view().getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
await audit();
await shot('ready');
await view().getByRole('button', { name: 'Program', exact: true }).focus();
await page.keyboard.press('ArrowDown');
await expect(page.getByRole('listbox', { name: 'Program' })).toBeVisible();
await page.keyboard.press('End');
await page.keyboard.press('Escape');
await expect(view().getByRole('button', { name: 'Program', exact: true })).toBeFocused();
await view().getByRole('button', { name: 'Program', exact: true }).click();
await shot('programs');
await page.mouse.click(35, 110);
await expect(page.getByRole('listbox')).toHaveCount(0);
let boundaries = 0;
for (const item of manifest) {
  await choose(item);
  await audit();
  const recording = records[item.id],
    events = recording.events,
    firstDelta = new Set();
  for (const event of events) {
    if (event.type === 'task.output.delta') {
      if (firstDelta.has(event.payload.task_id)) continue;
      firstDelta.add(event.payload.task_id);
    } else if (
      ![
        'task.created',
        'task.started',
        'task.completed',
        'task.failed',
        'task.artifact.created',
        'artifact.transferred',
        'plan.validated',
        'evaluation.requested',
        'evaluation.completed',
        'revision.requested',
        'run.completed',
      ].includes(event.type)
    )
      continue;
    await seek(event.sequence);
    await audit();
    boundaries++;
  }
  await seek(events.length);
  await expect(view().getByRole('status')).toHaveText('Complete');
  await view().getByRole('button', { name: 'Before', exact: true }).click();
  expect((await copy()).replaceAll('\r\n', '\n')).toBe(
    events[0].payload.experiment.source.replaceAll('\r\n', '\n'),
  );
  await view().getByRole('button', { name: 'After', exact: true }).click();
  const artifacts = events
      .filter((e) => e.type === 'task.artifact.created')
      .map((e) => e.payload.artifact),
    final = artifacts.find((a) => a.id === events.at(-1).payload.final_artifact_id);
  expect((await copy()).replaceAll('\r\n', '\n')).toBe(final.content.replaceAll('\r\n', '\n'));
  const revisions = artifacts.filter((a) => a.type === 'code_revision');
  for (let i = 0; i < revisions.length; i++) {
    await view().getByRole('button', { name: 'Revision', exact: true }).click();
    await page
      .getByRole('listbox', { name: 'Revision', exact: true })
      .getByRole('option')
      .nth(i)
      .click();
    await expect(view().locator('.p-primary-editor')).toHaveAttribute(
      'data-displayed-revision',
      revisions[i].id,
    );
  }
  while (await view().locator('.p-agent-head[aria-expanded=false]').count())
    await view().locator('.p-agent-head[aria-expanded=false]').first().click();
  await audit();
  await view().getByRole('button', { name: 'View tests', exact: true }).click();
  expect(JSON.parse(await copy()).cases.length).toBe(
    JSON.parse(artifacts.find((a) => a.type === 'test_suite').content).cases.length,
  );
  await view().getByRole('button', { name: 'After', exact: true }).click();
  await view().getByRole('button', { name: 'Requirements', exact: true }).click();
  await expect(view().locator('.p-requirements li')).toHaveCount(
    events[0].payload.experiment.requirements.length,
  );
  await view().getByRole('button', { name: 'Requirements', exact: true }).click();
  if (['build-order', 'lru-cache', 'command-tokenizer'].includes(item.id))
    await shot(item.id === 'build-order' ? 'complete' : item.id + '-checks');
  console.log(item.id + ': every stage, source revision, tests and checks inspected');
}
await view().getByRole('link', { name: 'Execution Lab', exact: true }).click();
await view().locator('.svelte-flow').waitFor();
for (const item of manifest) {
  await choose(item);
  const events = records[item.id].events;
  for (const event of events.filter((e) =>
    [
      'task.created',
      'task.started',
      'task.artifact.created',
      'task.completed',
      'evaluation.requested',
      'evaluation.completed',
      'revision.requested',
      'run.completed',
    ].includes(e.type),
  )) {
    await seek(event.sequence);
    await audit();
    boundaries++;
  }
  await seek(events.length);
  await expect(view().getByRole('status')).toHaveText('Complete');
  for (const name of ['Before', 'After', 'Compare', 'Tests', 'Requirements']) {
    await view().getByRole('button', { name, exact: true }).click();
    await audit();
  }
  await view().getByRole('button', { name: 'After', exact: true }).click();
  const taskIds = events.filter((e) => e.type === 'task.created').map((e) => e.payload.task_id);
  for (const id of taskIds) {
    await view().locator(`.svelte-flow__node[data-id="${id}"] .node-top`).click();
    await expect(view().locator('.inspector-body h2')).toBeVisible();
    await audit();
    const taskBrief = view().locator('.task-brief summary');
    await taskBrief.click();
    await audit();
    await taskBrief.click();
    const inspect = view().locator('.output-block button').first();
    if (await inspect.count()) {
      await inspect.click();
      await audit();
      await view().getByRole('button', { name: '← Back', exact: true }).click();
    }
  }
  const edges = view().locator('.svelte-flow__edge');
  if (await edges.count()) {
    await view().locator('.svelte-flow__controls button').nth(2).click();
    const point = await edges
      .first()
      .locator('.svelte-flow__edge-interaction')
      .evaluate((path) => {
        const p = path.getPointAtLength(path.getTotalLength() / 2);
        const pos = new DOMPoint(p.x, p.y).matrixTransform(path.getScreenCTM());
        return { x: pos.x, y: pos.y };
      });
    await page.mouse.click(point.x, point.y);
    await expect(view().locator('.inspector-body h2')).toHaveText(/Dependency|Transfer|Check/);
    await audit();
  }
  const separator = view().getByRole('separator', { name: 'Resize source panel' });
  const width = await separator.getAttribute('aria-valuenow');
  await separator.focus();
  await page.keyboard.press('ArrowRight');
  expect(await separator.getAttribute('aria-valuenow')).not.toBe(width);
  await view().getByRole('button', { name: 'Reset layout', exact: true }).click();
  if (item.id === 'build-order') {
    await view().locator('.svelte-flow__node[data-id="verify-1"] .node-top').click();
    await shot('lab-complete');
    await view().getByRole('button', { name: 'Download code', exact: true }).click();
  }
  console.log(item.id + ': Lab stages, graph, inspector, source tabs and layout verified');
}
await page.goto(base);
await expect(view().getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
await view().getByRole('button', { name: 'Speed', exact: true }).click();
await page
  .getByRole('listbox', { name: 'Speed', exact: true })
  .getByRole('option', { name: '4×', exact: true })
  .click();
await view().getByRole('button', { name: 'Run', exact: true }).click();
await expect(view().getByRole('status')).toHaveText('Running');
await expect(view().getByRole('button', { name: 'Run', exact: true })).toBeDisabled();
await view().locator('.p-agent-active').first().waitFor();
await shot('running');
await view().getByRole('button', { name: 'Pause', exact: true }).click();
await expect(view().getByRole('status')).toHaveText('Paused');
const paused = await page.locator('.presentation-root').getAttribute('data-replay-position');
await page.waitForTimeout(120);
expect(await page.locator('.presentation-root').getAttribute('data-replay-position')).toBe(paused);
await view().getByRole('button', { name: 'Next step', exact: true }).click();
expect(
  Number(await page.locator('.presentation-root').getAttribute('data-replay-position')),
).toBeGreaterThan(Number(paused));
await view().getByRole('button', { name: 'Run', exact: true }).click();
await expect(view().getByRole('status')).toHaveText('Complete', { timeout: 45000 });
await audit();
await view().getByRole('button', { name: 'Restart', exact: true }).click();
await expect(view().getByRole('status')).toHaveText('Ready');
await view().getByRole('button', { name: 'Run', exact: true }).click();
await choose(manifest.find((i) => i.id === 'daily-revenue'));
const position = await page.locator('.presentation-root').getAttribute('data-replay-position');
await page.waitForTimeout(150);
expect(await page.locator('.presentation-root').getAttribute('data-replay-position')).toBe(
  position,
);
await page.route('**/data/recordings/invoice-reconciliation.json', async (route) => {
  await new Promise((resolve) => setTimeout(resolve, 250));
  await route.continue();
});
await view().getByRole('button', { name: 'Program', exact: true }).click();
await page.getByRole('option').filter({ hasText: 'Reconcile invoice payments' }).click();
await view().getByRole('button', { name: 'Program', exact: true }).click();
await page.getByRole('option').filter({ hasText: 'Survey an island map' }).click();
await expect(page.locator('.presentation-root')).toHaveAttribute(
  'data-run-id',
  records['island-survey'].events[0].run_id,
);
await page.waitForTimeout(350);
await expect(page.locator('.presentation-root')).toHaveAttribute(
  'data-run-id',
  records['island-survey'].events[0].run_id,
);
await page.goto(base + 'lab/');
await expect(view().getByRole('status')).toHaveText('Ready');
await shot('lab-ready');
await page.reload();
await expect(view().getByRole('status')).toHaveText('Ready');
await page.goto(base);
await expect(view().getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
await seek(records['weighted-routing'].events.length);
for (const size of [
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
]) {
  await page.setViewportSize(size);
  await shot(`complete-${size.width}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
}
expect(errors).toEqual([]);
expect(requests).toEqual([]);
writeFileSync(
  '../docs/ui-cleanup-verification.json',
  JSON.stringify(
    {
      programs: manifest.length,
      stageBoundaries: boundaries,
      views: ['pipeline', 'lab'],
      errors,
      apiRequests: requests,
      screenshots: 'docs/screenshots/ui-cleanup',
      checks: [
        'all specialist passes',
        'source revisions',
        'Before/After',
        'generated tests',
        'failed checks',
        'graph nodes and edges',
        'inspector artifacts',
        'requirements',
        'copy and download',
        'pause/resume/step/restart/speed',
        'program changes while running',
        'rapid selection race',
        'dropdown keyboard/outside dismissal',
        'direct Lab load and refresh',
        '1280/1440/1920 layouts',
      ],
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `PASS ${manifest.length} programs, ${boundaries} stage boundaries, both views and controls; no API calls.`,
);
await browser.close();
