import { test, expect } from './fixtures';

test('log a note, a call and an email on a contact and a deal', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('cell', { name: 'Jane Smith', exact: true }).click();
  await page.getByRole('button', { name: 'Log activity' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log activity' });
  await dialog.getByRole('combobox', { name: 'Type' }).click();
  await page.getByRole('option', { name: 'Email' }).click();
  await dialog.getByLabel('Description').fill('Sent the revised quote');
  await dialog.getByLabel('Follow-up date').fill('2027-01-20');
  await dialog.getByRole('button', { name: 'Log activity' }).click();
  await expect(dialog).toBeHidden();

  const newest = page.locator('ol.timeline li').first();
  await expect(newest).toContainText('Sent the revised quote');
  await expect(newest).toContainText('Follow-up Jan 20, 2027');

  await page.goto('/deals');
  await page.getByRole('cell', { name: 'Acme line upgrade', exact: true }).click();
  await page.getByRole('button', { name: 'Log activity' }).click();
  await dialog.getByRole('combobox', { name: 'Type' }).click();
  await page.getByRole('option', { name: 'Call' }).click();
  await dialog.getByLabel('Description').fill('Confirmed the install date');
  await dialog.getByRole('button', { name: 'Log activity' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('ol.timeline li').first()).toContainText('Confirmed the install date');

  await page.getByRole('button', { name: 'Log activity' }).click();
  await expect(dialog.getByRole('combobox', { name: 'Type' })).toHaveText('Note');
  await dialog.getByLabel('Description').fill('Agreed the install window');
  await dialog.getByRole('button', { name: 'Log activity' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('ol.timeline li').first()).toContainText('Agreed the install window');
});

test('ticking the Done checkbox on a follow-up marks it done, and it stays after a reload', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('cell', { name: 'Raj Patel', exact: true }).click();
  const entry = page.locator('ol.timeline li').filter({ hasText: 'Sent Raj the store fit-out drawings' });
  await expect(entry).toContainText('Follow-up');
  await entry.getByRole('checkbox', { name: 'Done' }).click();
  await expect(entry).toContainText('Done');
  await expect(entry).not.toContainText('Follow-up');
  await page.reload();
  await expect(
    page
      .locator('ol.timeline li')
      .filter({ hasText: 'Sent Raj the store fit-out drawings' })
      .getByRole('checkbox', { name: 'Done' }),
  ).toBeChecked();
});

test('edit an activity, mark it done, and the change survives a reload', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('cell', { name: 'Raj Patel', exact: true }).click();
  const entry = page.locator('ol.timeline li').filter({ hasText: 'Sent Raj the store fit-out drawings' });
  await entry.getByRole('button', { name: 'Edit activity' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit activity' });
  await dialog.getByLabel('Description').fill('Sent Raj the drawings and the quote');
  await dialog.getByRole('checkbox', { name: 'Done' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  const edited = page.locator('ol.timeline li').filter({ hasText: 'Sent Raj the drawings and the quote' });
  await expect(edited).toContainText('Done');
  await expect(edited.getByRole('checkbox', { name: 'Done' })).toBeChecked();
});

test('delete an activity asks first', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('cell', { name: 'Raj Patel', exact: true }).click();
  const entry = page.locator('ol.timeline li').filter({ hasText: 'Sent Raj the store fit-out drawings' });
  await entry.getByRole('button', { name: 'Delete activity' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this activity?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(entry).toBeVisible();
  await entry.getByRole('button', { name: 'Delete activity' }).click();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('ol.timeline li').filter({ hasText: 'Sent Raj the store fit-out drawings' })).toHaveCount(
    0,
  );
});

test('stage change entries are read only', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('cell', { name: 'Acme line upgrade', exact: true }).click();
  const stageChange = page.locator('ol.timeline li').filter({ hasText: 'Moved from Negotiation to Won' });
  await expect(stageChange).toBeVisible();
  await expect(stageChange.getByRole('button')).toHaveCount(0);
  await expect(stageChange.getByRole('checkbox')).toHaveCount(0);
});
