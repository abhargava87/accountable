import { test, expect } from './fixtures';

test('add a contact: the email must look like an address, and new contacts are leads', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add contact' });
  await dialog.getByLabel('Name').fill('Nina Patel');
  await dialog.getByLabel('Email').fill('nina at fabrikam');
  await dialog.getByRole('button', { name: 'Add contact' }).click();
  await expect(dialog.getByText('Enter a valid email address.')).toBeVisible();
  await dialog.getByLabel('Email').fill('nina@fabrikam.example');
  await dialog.getByRole('button', { name: 'Add contact' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Nina Patel/ })).toContainText('Lead');
});

test('the status filter and the search work together', async ({ page }) => {
  await page.goto('/contacts');
  await expect(page.getByRole('button', { name: /Customer/ })).toContainText('11');
  await page.getByRole('button', { name: /Customer/ }).click();
  await expect(page.getByRole('row', { name: /Tom Okafor/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Priya Nair/ })).toHaveCount(0);
  await page.getByRole('main').getByRole('searchbox').fill('summit');
  await expect(page.getByRole('row', { name: /Maya Singh/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Tom Okafor/ })).toHaveCount(0);
  await page.getByRole('main').getByRole('searchbox').fill('summit');
  await page.getByRole('button', { name: /Lead/ }).click();
  await expect(page.getByRole('row', { name: /Priya Nair/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Maya Singh/ })).toHaveCount(0);
});

test('a heading sorts, and the search matches the organization name', async ({ page }) => {
  await page.goto('/contacts');
  const name = page.getByRole('columnheader', { name: 'Name' });
  await name.getByRole('button').click();
  await expect(name).toHaveAttribute('aria-sort', 'ascending');
  await expect(page.locator('tbody tr').first()).toContainText('Amara Johnson');
  await page.getByRole('main').getByRole('searchbox').fill('bluebird');
  await expect(page.getByRole('row', { name: /Lena Fischer/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Jane Smith/ })).toHaveCount(0);
});

test('edit a contact, and the change survives a reload', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Edit Jane Smith' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit contact' });
  await dialog.getByLabel('Job title').fill('Head of Operations');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('row', { name: /Jane Smith/ })).toContainText('Head of Operations');
});

test('delete asks first and says what happens to the deals and activities', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Delete Jane Smith' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Jane Smith?' });
  await expect(dialog).toContainText('The 2 deals stay, but they lose their main contact.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('row', { name: /Jane Smith/ })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Jane Smith' }).click();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('row', { name: /Jane Smith/ })).toHaveCount(0);
});

test('the contact page shows the organization, its deals and a timeline with deal names', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('cell', { name: 'Jane Smith', exact: true }).click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(page.getByRole('heading', { name: 'Jane Smith' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Acme Corp' })).toHaveAttribute('href', /\/organizations\/\d+$/);
  const deals = page.locator('table.compact-table');
  await expect(deals.getByRole('link', { name: 'Acme line upgrade' })).toBeVisible();
  await expect(deals.getByRole('link', { name: 'Acme spare parts' })).toBeVisible();
  const timeline = page.locator('ol.timeline');
  await expect(timeline.getByRole('link', { name: 'Acme line upgrade' }).first()).toBeVisible();
  await expect(timeline).toContainText('Walked the Acme plant with Jane.');
});
