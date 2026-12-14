import { test, expect } from '@playwright/test';

test('program load errors dismiss and recover', async ({ page }) => {
  await page.goto('./');
  const view = page.locator('.view-host:not([hidden])');
  await expect(view.getByRole('button', { name: 'Run', exact: true })).toBeEnabled();
  const path = /(?:api\/recordings\/archive|data\/recordings)\/invoice-reconciliation(?:\.json)?$/;
  await page.route(path, (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  );
  await view.getByRole('button', { name: 'Program', exact: true }).click();
  await page.getByRole('option').filter({ hasText: 'Reconcile invoice payments' }).click();
  await expect(view.locator('.p-error')).toContainText('Could not load program.');
  await view.getByRole('button', { name: 'Dismiss error', exact: true }).click();
  await expect(view.locator('.p-error')).toHaveCount(0);
  await page.unroute(path);
  await view.getByRole('button', { name: 'Program', exact: true }).click();
  await page.getByRole('option').filter({ hasText: 'Reconcile invoice payments' }).click();
  await expect(view.locator('.p-file-name')).toContainText('invoice_reconciliation.py');
  await expect(view.getByRole('status')).toHaveText('Ready');
});
