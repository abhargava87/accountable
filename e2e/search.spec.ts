// Spec 2.10: the search box in the top bar finds records by their own names, and opens them.
import { expect, test } from './fixtures';

// The top bar's search box, and the results panel it opens. The page's own list search is a different box.
const search = (page: import('@playwright/test').Page) => page.locator('.global-search');

test('a search finds records by part of their name, ignoring case, under their headings', async ({ page }) => {
  await page.goto('/dashboard');
  const box = search(page).getByRole('searchbox', { name: 'Search' });
  await box.fill('acme');

  await expect(search(page).getByRole('heading', { name: 'Organizations' })).toBeVisible();
  await expect(search(page).getByRole('link', { name: 'Acme Corp' })).toBeVisible();
  await expect(search(page).getByRole('heading', { name: 'Deals' })).toBeVisible();
  // Every match is listed: the three deals whose own names start with "Acme".
  await expect(search(page).getByRole('link', { name: /^Acme / })).toHaveCount(4);
});

test("a record's own name is what matches, not the names of the records linked to it", async ({ page }) => {
  await page.goto('/dashboard');
  // Jane Smith and Hannah Brooks have acme addresses, and the Acme deals are linked to Acme Corp. None has "acme" in
  // its own name except the three deals and the organization, so there is no Contacts group.
  await search(page).getByRole('searchbox', { name: 'Search' }).fill('acme');
  await expect(search(page).getByRole('heading', { name: 'Contacts' })).toHaveCount(0);
});

test('a search that matches nothing says so, with the text typed', async ({ page }) => {
  await page.goto('/dashboard');
  await search(page).getByRole('searchbox', { name: 'Search' }).fill('zzz');
  await expect(search(page).getByText('No matches for "zzz".')).toBeVisible();
});

test('nothing shows until something is typed, and a press outside the box closes the results', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(search(page).getByRole('link')).toHaveCount(0);

  await search(page).getByRole('searchbox', { name: 'Search' }).fill('jane');
  await expect(search(page).getByRole('link', { name: 'Jane Smith' })).toBeVisible();

  // The results panel covers the page heading, so the press lands on the rail, outside the box.
  await page.locator('.rail .brand').click();
  await expect(search(page).getByRole('link', { name: 'Jane Smith' })).toHaveCount(0);
});

test('Escape closes the results and keeps the text in the box', async ({ page }) => {
  await page.goto('/dashboard');
  const box = search(page).getByRole('searchbox', { name: 'Search' });
  await box.fill('jane');
  await expect(search(page).getByRole('link', { name: 'Jane Smith' })).toBeVisible();

  await box.press('Escape');
  await expect(search(page).getByRole('link', { name: 'Jane Smith' })).toHaveCount(0);
  await expect(box).toHaveValue('jane');
});

test('choosing a result opens its page and closes the results', async ({ page }) => {
  await page.goto('/dashboard');
  await search(page).getByRole('searchbox', { name: 'Search' }).fill('jane');
  await search(page).getByRole('link', { name: 'Jane Smith' }).click();

  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Jane Smith' })).toBeVisible();
  await expect(search(page).getByRole('link', { name: 'Jane Smith' })).toHaveCount(0);
});

test('a result from the list page opens the record there too', async ({ page }) => {
  await page.goto('/organizations');
  await search(page).getByRole('searchbox', { name: 'Search' }).fill('northwind');
  await search(page).getByRole('link', { name: 'Northwind Traders' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Northwind Traders' })).toBeVisible();
});
