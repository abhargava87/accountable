// Spec 2.9: the user menu at the top right of every page. It shows the person's initials and name, the theme choice,
// and Sign out.
import { ACCOUNT } from './account';
import { expect, test } from './fixtures';

const menuButton = (page: import('@playwright/test').Page) => page.getByRole('button', { name: ACCOUNT.name });

test("the menu is the person's initials, and opens a panel with their name", async ({ page }) => {
  await page.goto('/dashboard');
  await expect(menuButton(page)).toHaveText('SR');
  await menuButton(page).click();
  await expect(page.locator('.user-menu-name')).toHaveText(ACCOUNT.name);
  await expect(page.getByRole('group', { name: 'Theme' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
});

test('a press outside the menu closes it', async ({ page }) => {
  await page.goto('/dashboard');
  await menuButton(page).click();
  await expect(page.locator('.user-menu-panel')).toBeVisible();
  await page.locator('.rail .brand').click();
  await expect(page.locator('.user-menu-panel')).toHaveCount(0);
});

// Signing out ends the sign-in this browser has. This test signs in itself, so the sign-in the other specs share (saved
// by the global setup) is not the one that ends.
test.describe('signing out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('Sign out returns to the sign-in screen, and a reload stays there', async ({ page }) => {
    await page.goto('/organizations');
    await page.getByLabel('Email').fill(ACCOUNT.email);
    await page.getByLabel('Password').fill(ACCOUNT.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Organizations' })).toBeVisible();

    await menuButton(page).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in to Accountable' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Organizations' })).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Sign in to Accountable' })).toBeVisible();
  });
});
