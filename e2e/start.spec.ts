// Criterion 1: one command starts the app, and it opens on the dashboard with sample data.
import { expect, test } from './fixtures';

test('the app opens on the dashboard, and every section shows sample data', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  const hero = page.getByRole('region', { name: 'Open pipeline' });
  await expect(hero).toContainText(/Open pipeline · \d+ deals/);
  await expect(hero.locator('.hero-value').first()).toHaveText(/^\$[1-9][\d,]*$/);
  await expect(hero.getByRole('listitem')).toHaveCount(4);

  await expect(page.getByRole('region', { name: 'Won, last 12 months' }).locator('.tile-value')).toHaveText(
    /^\$[1-9][\d,]*$/,
  );
  await expect(page.getByRole('region', { name: 'Follow-ups due' }).locator('.tile-value')).toHaveText(/^[1-9]\d*$/);

  await expect(page.getByRole('img', { name: 'Line chart of revenue won by month' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Bar chart of deals won by month' })).toBeVisible();

  await expect(page.getByRole('region', { name: 'Sales funnel' }).getByRole('listitem')).toHaveCount(5);
  await expect(
    page.getByRole('region', { name: 'Follow-ups', exact: true }).getByRole('listitem').first(),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10);
});

test('nothing on the dashboard loads from outside localhost', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') || url.protocol.startsWith('ws')) hosts.add(url.hostname);
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('region', { name: 'Sales funnel' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect([...hosts].filter((host) => host !== 'localhost' && host !== '127.0.0.1')).toEqual([]);
});
