import { test, expect } from '@playwright/test';
const current = (page: any) => page.locator('.view-host:not([hidden])');
test('Lab shares the active run and uses the same concise controls', async ({ page }) => {
  await page.goto('./');
  const view = current(page);
  await expect(view.getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
  await view.getByRole('slider').evaluate((input: any) => {
    input.value = input.max;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const id = await page.locator('.presentation-root').getAttribute('data-run-id');
  await view.getByRole('link', { name: 'Execution Lab', exact: true }).click();
  await expect(view.locator('.svelte-flow')).toBeVisible();
  await expect(page.locator('.presentation-root')).toHaveAttribute('data-run-id', id!);
  await expect(view.getByRole('button', { name: 'Run', exact: true })).toHaveCount(1);
  await expect(view.locator('select:visible')).toHaveCount(0);
  await view.locator('.svelte-flow__node[data-id="document"] .node-top').click();
  await expect(view.locator('.inspector-body h2')).toHaveText('Docstring Writer');
  await view.getByRole('button', { name: 'Inspect', exact: true }).click();
  await expect(view.locator('.inspector-body h2')).toHaveText('Code');
  await view.getByRole('button', { name: 'Compare', exact: true }).click();
  await expect(view.locator('.monaco-diff-editor')).toBeVisible();
  await view.getByRole('navigation', { name: 'Source view' }).getByRole('button', { name: 'Tests', exact: true }).click();
  await expect(view.locator('.file-bar')).toContainText('tests.json');
  await view.getByRole('button', { name: 'Reset layout', exact: true }).click();
  await page.reload();
  await expect(current(page).getByRole('status')).toHaveText('Ready');
  await expect(current(page).getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
});
