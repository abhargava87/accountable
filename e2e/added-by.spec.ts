// Spec 2.1 and 3.3: each record and timeline entry says who added it. Sample records have no one to name.
import { ACCOUNT } from './account';
import { expect, test } from './fixtures';

test('a new organization shows who added it, in its details', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await dialog.getByLabel('Name').fill('Fabrikam');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('cell', { name: 'Fabrikam', exact: true }).click();
  await expect(page.getByText(`Added by ${ACCOUNT.name}`)).toBeVisible();
});

test('an activity shows who logged it, after its time', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('cell', { name: 'Jane Smith', exact: true }).click();
  await page.getByRole('button', { name: 'Log activity' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log activity' });
  await dialog.getByLabel('Description').fill('Left a voicemail');
  await dialog.getByRole('button', { name: 'Log activity' }).click();
  await expect(dialog).toBeHidden();
  const entry = page.getByRole('listitem').filter({ hasText: 'Left a voicemail' });
  await expect(entry.getByText(`Added by ${ACCOUNT.name}`)).toBeVisible();
});

test('sample records show no Added by line', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('cell', { name: 'Jane Smith', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Jane Smith' })).toBeVisible();
  await expect(page.getByText(/Added by/)).toHaveCount(0);
});
