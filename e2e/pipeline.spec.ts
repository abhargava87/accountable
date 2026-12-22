import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { authorization } from './account';
import { apiGet, money as formatMoney, type DashboardApi, type DealApi } from './figures';

// All six columns on screen, so a drop can reach the last one without scrolling the board.
test.use({ viewport: { width: 1800, height: 1000 } });

function column(page: Page, stage: string): Locator {
  return page.getByRole('region', { name: stage, exact: true });
}

function cards(page: Page, stage: string): Locator {
  return column(page, stage).locator('[data-deal-id]');
}

// The names of the cards in a column, top to bottom.
function cardNames(page: Page, stage: string): Promise<string[]> {
  return column(page, stage).locator('[data-deal-id] .deal-card-name').allTextContents();
}

// A figure in the summary bar, found by its label.
function summaryValue(page: Page, label: string): Locator {
  return page.locator('.summary-bar > div', { hasText: label }).locator('.summary-value');
}

function cardNamed(page: Page, name: string): Locator {
  return page.getByRole('button', { name: new RegExp(`^${name},`) });
}

function money(text: string): number {
  return Number(text.replace(/[$,]/g, ''));
}

// Drags a card with the mouse, to a point on the board, and waits for the server to save the move.
async function dragTo(page: Page, card: Locator, target: { x: number; y: number }) {
  const box = await card.boundingBox();
  if (!box) throw new Error('The card is not on screen.');
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const saved = page.waitForResponse((response) => response.url().endsWith('/move') && response.ok());
  // The board reloads the deals after a save. Wait for that too, so the next drag starts from the saved state.
  const refreshed = page.waitForResponse((response) => response.url().endsWith('/api/deals') && response.ok());
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 12, start.y + 12, { steps: 4 });
  await page.mouse.move(target.x, target.y, { steps: 20 });
  await page.mouse.up();
  await Promise.all([saved, refreshed]);
}

async function centreOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Nothing to aim at.');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('drag a card to another column: the stage and the probability change, and the deals table shows both', async ({
  page,
}) => {
  await page.goto('/pipeline');
  await dragTo(page, cardNamed(page, 'Kestrel grid sensors'), await centreOf(column(page, 'Negotiation')));
  await expect(
    column(page, 'Negotiation').locator('[data-deal-id]', { hasText: 'Kestrel grid sensors' }),
  ).toBeVisible();

  await page.goto('/deals');
  const row = page.getByRole('row', { name: /Kestrel grid sensors/ });
  await expect(row).toContainText('Negotiation');
  await expect(row).toContainText('75%');
});

test('drag within a column to the top, the middle and the bottom, and the order is kept after a reload', async ({
  page,
}) => {
  await page.goto('/pipeline');
  await expect(cards(page, 'Proposal')).toHaveCount(3);
  const initial = await cardNames(page, 'Proposal');

  // Last card to the top.
  const first = await cards(page, 'Proposal').first().boundingBox();
  if (!first) throw new Error('No card in Proposal.');
  await dragTo(page, cards(page, 'Proposal').last(), { x: first.x + first.width / 2, y: first.y + 10 });
  const top = await cardNames(page, 'Proposal');
  expect(top).toEqual([initial[2], initial[0], initial[1]]);

  // First card to the middle: just below the middle card's centre, so it lands after that card.
  const middleCard = await centreOf(cards(page, 'Proposal').nth(1));
  await dragTo(page, cards(page, 'Proposal').first(), { x: middleCard.x, y: middleCard.y + 12 });
  const middle = await cardNames(page, 'Proposal');
  expect(middle).toEqual([initial[0], initial[2], initial[1]]);

  // Middle card to the bottom, below the last card.
  const last = await cards(page, 'Proposal').last().boundingBox();
  if (!last) throw new Error('No last card in Proposal.');
  await dragTo(page, cards(page, 'Proposal').nth(1), { x: last.x + last.width / 2, y: last.y + last.height + 20 });
  const bottom = await cardNames(page, 'Proposal');
  expect(bottom).toEqual([initial[0], initial[1], initial[2]]);

  await page.reload();
  await expect(cards(page, 'Proposal')).toHaveCount(3);
  expect(await cardNames(page, 'Proposal')).toEqual(bottom);
});

test('drop a card into an empty column', async ({ page, request }) => {
  // Empty the Lost column through the API, so there is a real empty column to drop into.
  const deals = (await (await request.get('/api/deals', { headers: authorization() })).json()) as {
    id: number;
    stage: string;
  }[];
  for (const deal of deals.filter((deal) => deal.stage === 'lost')) {
    await request.post(`/api/deals/${deal.id}/move`, {
      data: { stage: 'new', position: null },
      headers: authorization(),
    });
  }
  await page.goto('/pipeline');
  await expect(cards(page, 'Lost')).toHaveCount(0);

  await dragTo(page, cardNamed(page, 'Lumen studio redesign'), await centreOf(column(page, 'Lost')));
  await expect(cards(page, 'Lost')).toHaveCount(1);
  await page.goto('/deals');
  const row = page.getByRole('row', { name: /Lumen studio redesign/ });
  await expect(row).toContainText('Lost');
  await expect(row).toContainText('0%');
});

test('the board and column totals change on the drop, at once', async ({ page }) => {
  await page.goto('/pipeline');
  const expected = summaryValue(page, 'Expected revenue');
  await expect(expected).toHaveText(/^\$/);
  const before = money((await expected.textContent()) ?? '0');
  // Kestrel grid sensors: $36,000 at 25% (Qualified) becomes $36,000 at 75% (Negotiation): up $18,000.
  await dragTo(page, cardNamed(page, 'Kestrel grid sensors'), await centreOf(column(page, 'Negotiation')));
  await expect(expected).toHaveText(`$${(before + 18000).toLocaleString('en-US')}`);
  await expect(column(page, 'Negotiation')).toContainText('Expected');
});

test('a card can be moved with the keyboard: Space picks it up, arrows move it, Space drops it', async ({ page }) => {
  await page.goto('/pipeline');
  const card = cardNamed(page, 'Kestrel grid sensors');
  await card.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(column(page, 'Proposal').getByText('Drop here')).toBeVisible();
  const saved = page.waitForResponse((response) => response.url().endsWith('/move') && response.ok());
  await page.keyboard.press('Space');
  await saved;
  await expect(cards(page, 'Proposal').filter({ hasText: 'Kestrel grid sensors' })).toHaveCount(1);
  await expect(cardNamed(page, 'Kestrel grid sensors')).toBeFocused();
});

test('Escape cancels a keyboard move', async ({ page }) => {
  await page.goto('/pipeline');
  await cardNamed(page, 'Kestrel grid sensors').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(column(page, 'Proposal').getByText('Drop here')).toHaveCount(0);
  await expect(cards(page, 'Qualified').filter({ hasText: 'Kestrel grid sensors' })).toHaveCount(1);
});

test('Add deal in a column starts the deal in that stage, at the bottom', async ({ page }) => {
  await page.goto('/pipeline');
  await column(page, 'Negotiation').getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await expect(dialog.getByRole('combobox', { name: 'Stage' })).toHaveText('Negotiation');
  await dialog.getByLabel('Name').fill('Fabrikam renewal');
  await dialog.getByRole('combobox', { name: 'Organization' }).click();
  await page.getByRole('option', { name: 'Juniper Foods' }).click();
  await dialog.getByRole('combobox', { name: 'Main contact' }).click();
  await page.getByRole('option', { name: 'Tom Okafor' }).click();
  await dialog.getByLabel('Value').fill('5000');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();
  await expect(cards(page, 'Negotiation').last()).toContainText('Fabrikam renewal');
});

test('the Add deal button in the header starts a deal in New', async ({ page }) => {
  await page.goto('/pipeline');
  // Scoped to the header: each column has its own Add deal button.
  await page.locator('.page-actions').getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await expect(dialog.getByRole('combobox', { name: 'Stage' })).toHaveText('New');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
});

test('late cards show the Late pill, and a stage change appears on the deal timeline', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(cardNamed(page, 'Summit onboarding pilot')).toContainText('Late');
  await dragTo(page, cardNamed(page, 'Kestrel grid sensors'), await centreOf(column(page, 'Negotiation')));
  await page.goto('/deals');
  await page.getByRole('cell', { name: 'Kestrel grid sensors', exact: true }).click();
  await expect(page.locator('ol.timeline')).toContainText('Moved from Qualified to Negotiation');
});

// Spec 3.7: the browser's board totals and the server's figures agree on the sample data.
test('the board totals match GET /api/dashboard and the deal list on the sample data', async ({ page }) => {
  await page.goto('/pipeline');
  const dashboard = await apiGet<DashboardApi>(page, '/dashboard');
  const deals = await apiGet<DealApi[]>(page, '/deals');

  await expect(summaryValue(page, 'Open deals')).toHaveText(String(dashboard.open_pipeline.count));
  await expect(summaryValue(page, 'Total value')).toHaveText(formatMoney(dashboard.open_pipeline.value));
  await expect(summaryValue(page, 'Expected revenue')).toHaveText(formatMoney(dashboard.expected_revenue));

  for (const part of dashboard.stage_strip) {
    const stageDeals = deals.filter((deal) => deal.stage === part.stage);
    // R8 for one column: value times probability, rounded to whole dollars, halves up.
    const expected = Math.floor((stageDeals.reduce((sum, deal) => sum + deal.value * deal.probability, 0) + 50) / 100);
    await expect(column(page, part.label).locator('.column-title .num')).toHaveText(String(part.count));
    await expect(column(page, part.label).locator('.column-value')).toHaveText(formatMoney(part.value));
    await expect(column(page, part.label).locator('.column-note')).toHaveText(`Expected ${formatMoney(expected)}`);
  }
});
