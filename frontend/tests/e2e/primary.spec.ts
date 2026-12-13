import { test, expect } from '@playwright/test';
import path from 'node:path';

const primary = (page: any) => page.locator('.view-host:not([hidden]) .primary-app');
const currentView = (page: any) => page.locator('.view-host:not([hidden])');

test('default source and pipeline are clear and page load consumes no execution', async ({
  page,
}) => {
  let admissions = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/runs')) admissions++;
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Run Pipeline', exact: true })).toBeEnabled();
  await expect(page.getByRole('region', { name: 'Source code', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Agent pipeline', exact: true })).toBeVisible();
  await expect(page.locator('.p-idle')).toContainText('No execution started');
  await expect(page.locator('.p-primary-editor .monaco-editor').first()).toBeVisible();
  expect(admissions).toBe(0);
  expect(await page.locator('.svelte-flow').count()).toBe(0);
  await page.getByRole('button', { name: 'View requirements' }).click();
  await expect(page.locator('.p-requirements')).toContainText('Never mutate');
});

test('replay, code attribution and navigation share one state without restarting', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let subscriptions = 0;
  let admissions = 0;
  page.on('request', (r) => {
    if (/^\/api\/runs\/[^/]+\/events$/.test(new URL(r.url()).pathname)) subscriptions++;
    if (r.method() === 'POST' && r.url().endsWith('/api/runs')) admissions++;
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Replay example', exact: true }).click();
  await page.getByRole('button', { name: 'Pause recording', exact: true }).click();
  const slider = page.getByRole('slider', { name: 'Execution timeline' });
  await slider.fill((await slider.getAttribute('max'))!);
  await expect(page.locator('.p-source-state')).toContainText('REVISION 2');
  await expect(page.locator('.p-primary-editor .refract-change-programmer').first()).toBeAttached();
  await expect(page.locator('.p-change-strip')).toContainText('Programmer');
  await expect(page.locator('.p-stage-parallel [data-task-id]')).toHaveCount(2);
  const state = page.locator('.presentation-root');
  const cursor = await state.getAttribute('data-replay-position');
  const run = await state.getAttribute('data-run-id');
  await page.locator('.p-toolbar').getByRole('link', { name: 'Execution Lab' }).click();
  await expect(page).toHaveURL(/\/lab$/);
  await expect(currentView(page).locator('.svelte-flow__node')).toHaveCount(8);
  expect(await state.getAttribute('data-replay-position')).toBe(cursor);
  expect(await state.getAttribute('data-run-id')).toBe(run);
  await page.getByRole('link', { name: 'REFRACT', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(primary(page)).toBeVisible();
  expect(await state.getAttribute('data-replay-position')).toBe(cursor);
  await page.getByRole('button', { name: 'Original', exact: true }).click();
  await expect(page.locator('.p-primary-editor')).toHaveAttribute(
    'data-displayed-revision',
    'original',
  );
  await page.getByRole('combobox', { name: 'Revision history' }).selectOption({ index: 1 });
  await expect(page.locator('.p-source-state')).toContainText('REVISION 1');
  await page.getByRole('button', { name: 'Latest', exact: true }).click();
  await expect(page.locator('.p-source-state')).toContainText('REVISION 2');
  expect(subscriptions).toBe(0);
  expect(admissions).toBe(0);
  expect(errors).toEqual([]);
});

test('an active run crosses views with exactly one admission and SSE connection', async ({
  page,
}) => {
  let admissions = 0,
    subscriptions = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/runs')) admissions++;
    if (/^\/api\/runs\/[^/]+\/events$/.test(new URL(r.url()).pathname)) subscriptions++;
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Run Pipeline', exact: true }).click();
  await expect(page.locator('.presentation-root')).not.toHaveAttribute('data-run-id', '');
  const run = await page.locator('.presentation-root').getAttribute('data-run-id');
  await page.locator('.p-toolbar').getByRole('link', { name: 'Execution Lab' }).click();
  await expect(page).toHaveURL(/\/lab$/);
  expect(await page.locator('.presentation-root').getAttribute('data-run-id')).toBe(run);
  await page.getByRole('link', { name: 'REFRACT', exact: true }).click();
  await expect(page.locator('.p-pipeline-status')).toContainText('Evaluation unavailable', {
    timeout: 15000,
  });
  expect(admissions).toBe(1);
  expect(subscriptions).toBe(1);
  await expect(page.locator('[data-task-id="verify-1"]')).toContainText('Evaluation unavailable');
  await expect(page.locator('.p-source-state')).toContainText('REVISION 1');
});

test('cancellation in the primary view uses the shared engine lifecycle', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Run Pipeline', exact: true }).click();
  await page.getByRole('button', { name: 'Stop Pipeline', exact: true }).click();
  await expect(page.locator('.p-pipeline-status')).toContainText('Execution cancelled');
  await page.locator('.p-toolbar').getByRole('link', { name: 'Execution Lab' }).click();
  await expect(page.locator('.toolbar-status')).toContainText('Cancelled');
});

test('streamed structured output is decoded as text, without applying draft code', async ({
  page,
}) => {
  await page.route('**/api/runs', (route) =>
    route.fulfill({ status: 201, json: { run_id: 'stream-test' } }),
  );
  await page.route('**/api/runs/stream-test/events', async (route) => {
    const capture = await (await page.request.get('/api/recordings/flagship')).json();
    const events = capture.events.slice(
      0,
      capture.events.findIndex(
        (e: any) => e.type === 'task.output.delta' && e.payload.task_id === 'diagnose',
      ),
    );
    const next = events.length + 1;
    events.push({
      schema_version: 1,
      run_id: 'stream-test',
      sequence: next,
      timestamp: new Date().toISOString(),
      type: 'task.output.delta',
      payload: {
        task_id: 'diagnose',
        text: '{"artifact_type":"defect_hypothesis","summary":"A concrete finding","content":"<img src=x onerror=alert(1)>\\nNested intervals shrink the accumulated range',
      },
    });
    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: events
        .map((e: any) => `data: ${JSON.stringify({ ...e, run_id: 'stream-test' })}\n\n`)
        .join(''),
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Run Pipeline', exact: true }).click();
  await expect(page.locator('[data-task-id="diagnose"] .p-stream')).toContainText(
    'A concrete finding',
  );
  await expect(page.locator('[data-task-id="diagnose"] .p-stream')).toContainText('<img src=x');
  expect(await page.locator('.p-stream img').count()).toBe(0);
  await expect(page.locator('.p-primary-editor')).toHaveAttribute(
    'data-displayed-revision',
    'original',
  );
});

test('recorded concurrent tasks, failed receipts and revision transitions use actual events', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Run Pipeline', exact: true })).toBeEnabled();
  const capture = await (await page.request.get('/api/recordings/flagship')).json();
  const slider = page.getByRole('slider', { name: 'Execution timeline' });
  const position = (type: string, task: string) =>
    capture.events.findIndex((e: any) => e.type === type && e.payload.task_id === task) + 1;
  await slider.fill(String(position('task.started', 'review')));
  await expect(page.locator('.p-stage-parallel [data-task-status="running"]')).toHaveCount(2);
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.resolve('../docs/screenshots/primary-concurrent.png') });
  await slider.fill(String(position('revision.created', 'implement')));
  await expect(page.locator('.p-source-state')).toContainText('REVISION 1');
  await slider.fill(String(position('task.completed', 'verify-1')));
  await expect(page.locator('[data-task-id="verify-1"] .p-evaluation')).toContainText(
    '6 / 8 checks passed',
  );
  await expect(page.locator('[data-task-id="verify-1"]')).toContainText('Fixture receipts');
  await page.locator('.p-feed').evaluate((el: any) => (el.scrollTop = el.scrollHeight));
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.resolve('../docs/screenshots/primary-failed-receipt.png') });
});

test('manual expansion and browser navigation preserve presentation and replay position', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Run Pipeline', exact: true })).toBeEnabled();
  const slider = page.getByRole('slider', { name: 'Execution timeline' });
  await slider.fill((await slider.getAttribute('max'))!);
  const task = page.locator('[data-task-id="diagnose"] .p-agent-head');
  await task.click();
  await expect(task).toHaveAttribute('aria-expanded', 'false');
  const cursor = await page.locator('.presentation-root').getAttribute('data-replay-position');
  await page.locator('.p-toolbar').getByRole('link', { name: 'Execution Lab' }).click();
  await page.goBack();
  await expect(primary(page)).toBeVisible();
  await expect(task).toHaveAttribute('aria-expanded', 'false');
  expect(await page.locator('.presentation-root').getAttribute('data-replay-position')).toBe(
    cursor,
  );
  await page.goForward();
  await expect(currentView(page).locator('.svelte-flow')).toBeVisible();
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
]) {
  test(`primary rendered states ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Run Pipeline', exact: true })).toBeEnabled();
    await expect(page.locator('.p-primary-editor .monaco-editor').first()).toBeVisible();
    await page.waitForTimeout(350);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: path.resolve(
        `../docs/screenshots/primary-idle-${viewport.width}x${viewport.height}.png`,
      ),
    });
    const slider = page.getByRole('slider', { name: 'Execution timeline' });
    await slider.fill((await slider.getAttribute('max'))!);
    await expect(page.locator('.p-source-state')).toContainText('REVISION 2');
    await page.locator('.p-feed').evaluate((el: any) => (el.scrollTop = el.scrollHeight));
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.resolve(
        `../docs/screenshots/primary-complete-${viewport.width}x${viewport.height}.png`,
      ),
    });
  });
}
