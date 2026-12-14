import { test, expect } from '@playwright/test';
const current = (page: any) => page.locator('.view-host:not([hidden])');

test('Run keeps stage animation and pause controls working', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const view = current(page);
  await expect(view.getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
  await view.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(view.getByRole('status')).toHaveText('Running');
  const spinner = view.locator('.p-spinner').first();
  await expect(spinner).toBeVisible();
  expect(await spinner.evaluate((element: Element) => getComputedStyle(element).animationName)).not.toBe('none');
  await view.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(view.getByRole('status')).toHaveText('Paused');
  await view.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(view.getByRole('status')).toHaveText('Running');
  await view.getByRole('slider').evaluate((input: HTMLInputElement) => {
    input.value = input.max;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(view.getByRole('status')).toHaveText('Complete');
});
test('ready state has one Run action and accessible program selection', async ({ page }) => {
  await page.goto('./');
  const view = current(page);
  await expect(view.getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
  await expect(view.getByRole('status')).toHaveText('Ready');
  await expect(view.locator('select:visible')).toHaveCount(0);
  await expect(view.getByRole('button', { name: 'Run', exact: true })).toHaveCount(1);
  const program = view.getByRole('button', { name: 'Program', exact: true });
  await program.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('listbox', { name: 'Program' }).getByRole('option')).toHaveCount(10);
  await page.keyboard.press('Escape');
  await expect(program).toBeFocused();
  await expect(view).not.toContainText(/recording|replay|curated|preserved|live inference/i);
});
test('source and tests remain inspectable after completion', async ({ page }) => {
  await page.goto('./');
  const view = current(page);
  await expect(view.getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
  await view.getByRole('slider').evaluate((input: any) => {
    input.value = input.max;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(view.getByRole('status')).toHaveText('Complete');
  await view.getByRole('button', { name: 'Before', exact: true }).click();
  await expect(view.locator('.p-primary-editor')).toHaveAttribute(
    'data-displayed-revision',
    'original',
  );
  await view.getByRole('button', { name: 'After', exact: true }).click();
  await expect(view.locator('.p-primary-editor')).not.toHaveAttribute(
    'data-displayed-revision',
    'original',
  );
  await view.locator('[data-task-id="tests"] .p-agent-head').click();
  await view.getByRole('button', { name: 'View tests', exact: true }).click();
  await expect(view.locator('.p-file-name')).toContainText('tests.json');
});
