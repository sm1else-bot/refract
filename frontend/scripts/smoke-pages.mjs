import { chromium, expect } from '@playwright/test';
const base = (process.env.PAGES_URL ?? 'http://127.0.0.1:8766/refract/').replace(/\/?$/, '/');
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 950 },
  reducedMotion: 'reduce',
});
const errors = [],
  apiRequests = [],
  failed = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (r) => {
  if (new URL(r.url()).pathname.includes('/api/')) apiRequests.push(r.url());
});
page.on('response', (r) => {
  if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
});
const view = () => page.locator('.view-host:not([hidden])');
async function finish() {
  await view()
    .getByRole('slider', { name: 'Execution timeline' })
    .evaluate((input) => {
      input.value = input.max;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  await expect(view().getByRole('status')).toHaveText('Complete');
}
await page.goto(base);
await expect(view().getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
const programs = await (await page.request.get(base + 'data/recordings.json')).json();
expect(programs).toHaveLength(10);
for (const item of programs) {
  await view().getByRole('button', { name: 'Program', exact: true }).click();
  await page
    .getByRole('listbox', { name: 'Program', exact: true })
    .getByRole('option')
    .filter({ hasText: item.title })
    .click();
  await expect(page.locator('.presentation-root')).toHaveAttribute('data-run-id', item.run_id);
  await finish();
  await view().getByRole('button', { name: 'Revision', exact: true }).click();
  expect(
    await page.getByRole('listbox', { name: 'Revision', exact: true }).getByRole('option').count(),
  ).toBe(item.revisions);
  await page.keyboard.press('Escape');
}
const runId = await page.locator('.presentation-root').getAttribute('data-run-id');
await view().getByRole('link', { name: 'Execution Lab', exact: true }).click();
await view().locator('.svelte-flow').waitFor();
expect(await page.locator('.presentation-root').getAttribute('data-run-id')).toBe(runId);
await page.goto(base + 'lab');
await expect(view().getByRole('status')).toHaveText('Ready');
await finish();
await view().locator('.svelte-flow').waitFor();
await page.reload();
await expect(view().getByRole('status')).toHaveText('Ready');
await finish();
await view().locator('.svelte-flow').waitFor();
expect(errors).toEqual([]);
expect(failed).toEqual([]);
expect(apiRequests).toEqual([]);
console.log(
  'Verified ten programs, shared-session navigation, direct Lab loads, refreshes and workers: ' +
    base,
);
await browser.close();
