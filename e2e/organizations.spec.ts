import { expect, resetSampleData, test } from './fixtures';

test('add an organization, and the dialog asks for a name first', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(dialog.getByText('Enter a name.')).toBeVisible();
  await dialog.getByLabel('Name').fill('Fabrikam');
  await dialog.getByLabel('Industry').fill('Design');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Fabrikam/ })).toContainText('Design');
});

test('search matches the name, ignoring case, and says when nothing matches', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('main').getByRole('searchbox').fill('ACME');
  await expect(page.getByRole('row', { name: /Acme Corp/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Northwind/ })).toHaveCount(0);
  await page.getByRole('main').getByRole('searchbox').fill('zzz');
  await expect(page.getByText('No organizations match "zzz".')).toBeVisible();
});

test('a heading sorts ascending, then descending', async ({ page }) => {
  await page.goto('/organizations');
  const name = page.getByRole('columnheader', { name: 'Name' });
  await name.getByRole('button').click();
  await expect(name).toHaveAttribute('aria-sort', 'ascending');
  await expect(page.locator('tbody tr').first()).toContainText('Acme Corp');
  await name.getByRole('button').click();
  await expect(name).toHaveAttribute('aria-sort', 'descending');
  await expect(page.locator('tbody tr').first()).toContainText('Summit Software');
});

test('edit an organization, and the change survives a reload', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Edit Acme Corp' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit organization' });
  await dialog.getByLabel('Industry').fill('Industrial machinery');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('row', { name: /Acme Corp/ })).toContainText('Industrial machinery');
});

test('delete asks first, names what happens to the contacts and deals, and can be cancelled', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Delete Acme Corp' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Acme Corp?' });
  await expect(dialog).toContainText('Its 2 contacts and 3 deals stay, but they lose their organization.');
  await expect(dialog).toContainText("This can't be undone.");
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Acme Corp/ })).toBeVisible();

  await page.getByRole('button', { name: 'Delete Acme Corp' }).click();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Acme Corp/ })).toHaveCount(0);
});

test('the organization page shows its contacts and deals, and survives a reload', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('cell', { name: 'Acme Corp', exact: true }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole('heading', { name: 'Acme Corp' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'https://acme-corp.example' })).toHaveAttribute(
    'href',
    'https://acme-corp.example',
  );
  await expect(page.getByRole('link', { name: 'Jane Smith' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Hannah Brooks' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Acme line upgrade' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Acme spare parts' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Timeline' })).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('link', { name: 'Jane Smith' })).toBeVisible();
});

test('reset brings back the organization that was deleted', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Delete Acme Corp' }).click();
  await page
    .getByRole('dialog', { name: 'Delete Acme Corp?' })
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await expect(page.getByRole('row', { name: /Acme Corp/ })).toHaveCount(0);
  await resetSampleData();
  await page.reload();
  await expect(page.getByRole('row', { name: /Acme Corp/ })).toBeVisible();
});
