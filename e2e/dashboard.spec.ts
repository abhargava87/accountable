// Criterion 6: the dashboard figures match the data, and change with a new follow-up.
import { expect, test } from './fixtures';
import { apiGet, isoDay, money, plural, shortMoney, type DashboardApi, type DealApi } from './figures';

const OPEN_STAGES = ['new', 'qualified', 'proposal', 'negotiation'];

test('the figures on screen match GET /api/dashboard, and the API matches the deal list', async ({ page }) => {
  await page.goto('/dashboard');
  const dashboard = await apiGet<DashboardApi>(page, '/dashboard');
  const deals = await apiGet<DealApi[]>(page, '/deals');

  // Worked out from the deal list the way the rules do it: open deals only, and R8 (value times probability, rounded to whole dollars, halves up).
  const open = deals.filter((deal) => OPEN_STAGES.includes(deal.stage));
  const openValue = open.reduce((sum, deal) => sum + deal.value, 0);
  const weighted = open.reduce((sum, deal) => sum + deal.value * deal.probability, 0);
  expect(dashboard.open_pipeline).toEqual({ count: open.length, value: openValue });
  expect(dashboard.expected_revenue).toBe(Math.floor((weighted + 50) / 100));

  const hero = page.getByRole('region', { name: 'Open pipeline' });
  await expect(hero).toContainText(`Open pipeline · ${plural(open.length, 'deal')}`);
  await expect(hero.locator('.hero-value').nth(0)).toHaveText(money(openValue));
  await expect(hero.locator('.hero-value').nth(1)).toHaveText(money(dashboard.expected_revenue));
  const legend = hero.getByRole('listitem');
  for (const [index, part] of dashboard.stage_strip.entries()) {
    await expect(legend.nth(index)).toContainText(`${part.label} ${money(part.value)}`);
  }

  const won = page.getByRole('region', { name: 'Won, last 12 months' });
  await expect(won.locator('.tile-value')).toHaveText(money(dashboard.won_last_12_months.value));
  await expect(won).toContainText(`${plural(dashboard.won_last_12_months.count, 'deal')} won · `);
  await expect(won).toContainText(money(dashboard.won_this_month.value));

  const steps = page.getByRole('region', { name: 'Sales funnel' }).getByRole('listitem');
  for (const [index, step] of dashboard.funnel.entries()) {
    await expect(steps.nth(index)).toContainText(step.label);
    await expect(steps.nth(index).locator('.funnel-value')).toHaveText(shortMoney(step.value));
    await expect(steps.nth(index).locator('.funnel-block')).toHaveText(String(step.count));
    await expect(steps.nth(index).locator('.funnel-share')).toHaveText(`${step.share}%`);
  }

  await expect(page.getByRole('region', { name: 'Follow-ups due' }).locator('.tile-value')).toHaveText(
    String(dashboard.follow_ups.count),
  );
  const list = page.getByRole('region', { name: 'Follow-ups', exact: true }).getByRole('listitem');
  await expect(list).toHaveCount(dashboard.follow_ups.items.length);
  for (const [index, item] of dashboard.follow_ups.items.entries()) {
    await expect(list.nth(index)).toContainText(item.description);
  }
});

test('a follow-up logged on a contact shows on the dashboard until it is marked done', async ({ page }) => {
  await page.goto('/dashboard');
  const tile = page.getByRole('region', { name: 'Follow-ups due' }).locator('.tile-value');
  const before = Number((await tile.textContent())?.trim());

  await page.goto('/contacts');
  await page.getByRole('cell', { name: 'Jane Smith', exact: true }).click();
  await page.getByRole('button', { name: 'Log activity' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log activity' });
  await dialog.getByRole('combobox', { name: 'Type' }).click();
  await page.getByRole('option', { name: 'Call' }).click();
  await dialog.getByLabel('Description').fill('Call back about the trial');
  await dialog.getByLabel('Follow-up date').fill(isoDay(3));
  await dialog.getByRole('button', { name: 'Log activity' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/dashboard');
  await expect(tile).toHaveText(String(before + 1));
  const list = page.getByRole('region', { name: 'Follow-ups', exact: true });
  const row = list.getByRole('listitem').filter({ hasText: 'Call back about the trial' });
  await expect(row).toContainText('Jane Smith');

  await row.getByRole('checkbox', { name: 'Done: Call back about the trial' }).click();
  await expect(tile).toHaveText(String(before));
  await page.reload();
  await expect(tile).toHaveText(String(before));
  await expect(list.getByText('Call back about the trial')).toHaveCount(0);
});
