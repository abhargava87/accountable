// Light and dark mode (spec 2.4, 3.5): the toggle on every page, the choice kept after a reload, and the dark colors.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';

function rail(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Main' });
}

function modeToggle(page: Page): Locator {
  return rail(page).getByRole('button', { name: /^(Dark|Light)$/ });
}

test('opens in light mode, and the toggle offers dark', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(240, 244, 245)');
  await expect(modeToggle(page)).toHaveText('Dark');
});

test('the toggle sits at the foot of the rail on every page', async ({ page }) => {
  const sections = ['/dashboard', '/organizations', '/contacts', '/deals', '/pipeline'];
  for (const section of sections) {
    await page.goto(section);
    await expect(modeToggle(page)).toBeVisible();
    const railBox = await rail(page).boundingBox();
    const toggleBox = await modeToggle(page).boundingBox();
    if (!railBox || !toggleBox) throw new Error('The rail or its toggle has no position on the page');
    expect(toggleBox.y + toggleBox.height).toBeGreaterThan(railBox.y + railBox.height - 40);
  }

  await page.goto('/organizations');
  await page.locator('tbody tr.is-clickable', { hasText: 'Acme Corp' }).locator('td').first().click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(modeToggle(page)).toBeVisible();
});

test('the choice is kept after a reload, and the toggle reads the other mode', async ({ page }) => {
  await page.goto('/dashboard');
  await modeToggle(page).click();
  await expect(modeToggle(page)).toHaveText('Light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(modeToggle(page)).toHaveText('Light');

  await modeToggle(page).click();
  await expect(modeToggle(page)).toHaveText('Dark');
});

// Dark mode (spec 3.5). The choice is kept in the browser, so each test turns it on from the dashboard.
const DARK = {
  page: 'rgb(4, 35, 46)',
  panel: 'rgb(0, 0, 0)',
  text: 'rgb(205, 216, 219)',
  midnight: 'rgb(7, 59, 76)',
  seaMist: 'rgb(205, 216, 219)',
  seaGreen: '#06d6a0',
  cerulean: 'rgb(17, 138, 178)',
};

async function switchToDark(page: Page) {
  await page.goto('/dashboard');
  await modeToggle(page).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
}

test('dark mode gives the page, the rail and the panels their dark colors', async ({ page }) => {
  await switchToDark(page);
  await expect(modeToggle(page)).toHaveText('Light');

  await expect(page.locator('body')).toHaveCSS('background-color', DARK.page);
  await expect(page.locator('body')).toHaveCSS('color', DARK.text);
  await expect(rail(page)).toHaveCSS('background-color', DARK.panel);
  // The Won tile is Sea Green by design, and the hero stays Midnight, so neither is a plain panel.
  await expect(page.locator('.panel:not(.hero):not(.tile-won)').first()).toHaveCSS('background-color', DARK.panel);
});

test('dark mode colors every section and a record page', async ({ page }) => {
  await switchToDark(page);
  for (const section of ['/organizations', '/contacts', '/deals', '/pipeline']) {
    await page.goto(section);
    await expect(modeToggle(page)).toHaveText('Light');
    await expect(page.locator('body')).toHaveCSS('background-color', DARK.page);
  }

  await page.goto('/organizations');
  await page.locator('tbody tr.is-clickable', { hasText: 'Acme Corp' }).locator('td').first().click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.locator('body')).toHaveCSS('background-color', DARK.page);
  await expect(page.locator('.panel').first()).toHaveCSS('background-color', DARK.panel);
});

test('dark mode gives the add dialog a black panel', async ({ page }) => {
  await switchToDark(page);
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await expect(page.getByRole('dialog', { name: 'Add organization' })).toBeVisible();
  await expect(page.locator('.dialog')).toHaveCSS('background-color', DARK.panel);
});

test('dark mode keeps the revenue line Sea Green, and the gridlines Sea Mist at 8%', async ({ page }) => {
  await switchToDark(page);
  await expect(page.locator('.recharts-area-curve')).toHaveAttribute('stroke', DARK.seaGreen);
  await expect(page.locator('.recharts-cartesian-grid line').first()).toHaveAttribute(
    'stroke',
    'rgba(205, 216, 219, 0.08)',
  );
});

test('dark mode keeps the pipeline summary Midnight and the Won head Sea Mist', async ({ page }) => {
  await switchToDark(page);
  await page.goto('/pipeline');
  await expect(page.locator('.summary-bar')).toHaveCSS('background-color', DARK.midnight);
  await expect(page.locator('.column-head.stage-won')).toHaveCSS('background-color', DARK.seaMist);
  await expect(page.locator('.column-head.stage-won')).toHaveCSS('color', DARK.midnight);
  // Negotiation is Cerulean with black text in dark mode (spec 3.5, decision 13).
  await expect(page.locator('.column-head.stage-negotiation')).toHaveCSS('color', DARK.panel);
});

test('dark mode gives the search placeholder the muted text colour', async ({ page }) => {
  await switchToDark(page);
  await page.goto('/organizations');
  const placeholder = page.getByPlaceholder('Search organizations');
  const color = await placeholder.evaluate((input) => getComputedStyle(input, '::placeholder').color);
  expect(color).toBe('rgba(205, 216, 219, 0.7)');
});

test('a keyboard-focused control shows a Cerulean ring in dark mode', async ({ page }) => {
  await switchToDark(page);
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveCSS('outline-color', DARK.cerulean);
});
