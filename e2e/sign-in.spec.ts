// Spec 2.9: the sign-in screen. These tests start signed out, so the sign-in screen is the first thing they see.
import { ACCOUNT } from './account';
import { expect, test } from './fixtures';

test.use({ storageState: { cookies: [], origins: [] } });

test('signed out, every page shows the sign-in screen in place of its content, with no rail', async ({ page }) => {
  await page.goto('/contacts');
  await expect(page.getByRole('heading', { name: 'Sign in to Accountable' })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Contacts' })).toHaveCount(0);
});

test('an empty form asks for an email and a password', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Enter your email.')).toBeVisible();
  await expect(page.getByText('Enter your password.')).toBeVisible();
});

test('a wrong password says so, and the person stays on the sign-in screen', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill(ACCOUNT.email);
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText("The email or password isn't right.");
  await expect(page.getByRole('heading', { name: 'Sign in to Accountable' })).toBeVisible();
});

test('signing in shows the page that was asked for, and a reload keeps the person signed in', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByLabel('Email').fill(ACCOUNT.email);
  await page.getByLabel('Password').fill(ACCOUNT.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(page.getByRole('heading', { name: 'Organizations' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Organizations' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sign in to Accountable' })).toHaveCount(0);
});
