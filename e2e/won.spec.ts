import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiGet, dateLabel, money, plural, shortMoney, type DashboardApi, type DealApi } from './figures';

// All six columns on screen, so a drop can reach Won without scrolling the board.
test.use({ viewport: { width: 1800, height: 1000 } });

function column(page: Page, stage: string): Locator {
  return page.getByRole('region', { name: stage, exact: true });
}

function cardNamed(page: Page, name: string): Locator {
  return page.getByRole('button', { name: new RegExp(`^${name},`) });
}

// Moves a card to the middle of a column with the mouse, and waits for the server to save it.
async function dragToColumn(page: Page, card: Locator, stage: string) {
  // The Won column is taller than the screen, so bring the card into view before measuring it.
  await card.scrollIntoViewIfNeeded();
  const from = await card.boundingBox();
  const to = await column(page, stage).boundingBox();
  if (!from || !to) throw new Error('Nothing to drag.');
  const saved = page.waitForResponse((response) => response.url().endsWith('/move') && response.ok());
  // The board reloads the deals after a save. Wait for that too, so the next drag starts from the saved state.
  const refreshed = page.waitForResponse((response) => response.url().endsWith('/api/deals') && response.ok());
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 4 });
  // Once the page has scrolled to the card, the column can be partly off the screen, and its middle may be too. The drop
  // lands on the part of the column that is on the screen, as a person would drop it.
  const screen = page.viewportSize();
  if (!screen) throw new Error('The page has no viewport.');
  const top = Math.max(to.y, 0) + 10;
  const bottom = Math.min(to.y + to.height, screen.height) - 10;
  if (bottom <= top) throw new Error(`The ${stage} column is off the screen.`);
  await page.mouse.move(to.x + to.width / 2, (top + bottom) / 2, { steps: 20 });
  await page.mouse.up();
  await Promise.all([saved, refreshed]);
}

test('moving a deal to Won closes it today and makes its contact a customer', async ({ page }) => {
  await page.goto('/contacts');
  await expect(page.getByRole('row', { name: /Omar Haddad/ })).toContainText('Lead');

  await page.goto('/pipeline');
  await dragToColumn(page, cardNamed(page, 'Northwind winter range'), 'Won');
  await expect(column(page, 'Won').locator('[data-deal-id]', { hasText: 'Northwind winter range' })).toBeVisible();

  await page.goto('/deals');
  const row = page.getByRole('row', { name: /Northwind winter range/ });
  await expect(row).toContainText('Won');
  await expect(row).toContainText(dateLabel(0));
  await expect(row).not.toContainText('Late');

  await page.goto('/contacts');
  await expect(page.getByRole('row', { name: /Omar Haddad/ })).toContainText('Customer');
});

test('moving a won deal back to an open stage sets the close date 30 days out, and the contact stays a customer', async ({
  page,
}) => {
  await page.goto('/pipeline');
  await dragToColumn(page, cardNamed(page, 'Northwind winter range'), 'Won');
  await dragToColumn(page, cardNamed(page, 'Northwind winter range'), 'Negotiation');

  await page.goto('/deals');
  const row = page.getByRole('row', { name: /Northwind winter range/ });
  await expect(row).toContainText('Negotiation');
  await expect(row).toContainText(dateLabel(30));

  await page.goto('/contacts');
  await expect(page.getByRole('row', { name: /Omar Haddad/ })).toContainText('Customer');
});

test('marking a deal won changes the dashboard tiles and the funnel', async ({ page }) => {
  const before = await apiGet<DashboardApi>(page, '/dashboard');
  const deal = (await apiGet<DealApi[]>(page, '/deals')).find((item) => item.name === 'Northwind winter range');
  if (!deal) throw new Error('The sample data has no Northwind winter range deal.');

  await page.goto('/pipeline');
  await dragToColumn(page, cardNamed(page, 'Northwind winter range'), 'Won');
  await expect
    .poll(async () => (await apiGet<DashboardApi>(page, '/dashboard')).won_last_12_months.count)
    .toBe(before.won_last_12_months.count + 1);

  await page.goto('/dashboard');
  const won = page.getByRole('region', { name: 'Won, last 12 months' });
  await expect(won.locator('.tile-value')).toHaveText(money(before.won_last_12_months.value + deal.value));
  await expect(won).toContainText(`${plural(before.won_last_12_months.count + 1, 'deal')} won`);
  const wonStep = page.getByRole('region', { name: 'Sales funnel' }).getByRole('listitem').nth(4);
  await expect(wonStep.locator('.funnel-value')).toHaveText(shortMoney(before.funnel[4].value + deal.value));
});
