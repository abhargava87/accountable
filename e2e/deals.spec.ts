import { test, expect } from './fixtures';

test('add a deal: the stage sets the probability, and the form asks for what is missing', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog.getByText('Enter a name.')).toBeVisible();
  await expect(dialog.getByText('Choose an organization.')).toBeVisible();
  await expect(dialog.getByText('Choose a main contact.')).toBeVisible();

  await dialog.getByLabel('Name').fill('Fabrikam pilot');
  await dialog.getByRole('combobox', { name: 'Organization' }).click();
  await page.getByRole('option', { name: 'Juniper Foods' }).click();
  await dialog.getByRole('combobox', { name: 'Main contact' }).click();
  await page.getByRole('option', { name: 'Tom Okafor' }).click();
  await dialog.getByRole('combobox', { name: 'Stage' }).click();
  await page.getByRole('option', { name: 'Proposal' }).click();
  await expect(dialog.getByLabel('Probability')).toHaveValue('50');
  await dialog.getByLabel('Value').fill('9000');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();
  const row = page.getByRole('row', { name: /Fabrikam pilot/ });
  await expect(row).toContainText('Proposal');
  await expect(row).toContainText('$9,000');
});

test('search finds the deals of an organization', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('main').getByRole('searchbox').fill('acme');
  await expect(page.getByRole('row', { name: /Acme line upgrade/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Acme second plant/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Juniper catering/ })).toHaveCount(0);
});

test('deals sort by close date, earliest first, and show Late on the late ones', async ({ page }) => {
  await page.goto('/deals');
  await expect(page.getByRole('columnheader', { name: 'Close date' })).toHaveAttribute('aria-sort', 'ascending');
  await expect(page.locator('tbody tr').first()).toContainText('Ruiz shop refresh');
  await expect(page.getByRole('row', { name: /Summit onboarding pilot/ })).toContainText('Late');
  await expect(page.getByRole('row', { name: /Summit team licences/ })).toContainText('Late');
  await expect(page.getByRole('row', { name: /Acme spare parts/ })).not.toContainText('Late');
});

test('edit a deal, and the change survives a reload', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Edit Acme spare parts' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit deal' });
  await dialog.getByLabel('Value').fill('41000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('row', { name: /Acme spare parts/ })).toContainText('$41,000');
});

test('delete a deal asks first', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Delete Summit onboarding pilot' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Summit onboarding pilot?' });
  await expect(dialog).toContainText("This can't be undone.");
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('row', { name: /Summit onboarding pilot/ })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Summit onboarding pilot' }).click();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('row', { name: /Summit onboarding pilot/ })).toHaveCount(0);
});

test('the deal page shows its links, Late, and the stage changes on its timeline', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('cell', { name: 'Acme line upgrade', exact: true }).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole('heading', { name: 'Acme line upgrade' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Acme Corp' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Jane Smith' })).toBeVisible();
  await expect(page.locator('ol.timeline')).toContainText('Moved from Negotiation to Won');
  await expect(page.getByText('Late')).toHaveCount(0);
});

test('after its main contact is deleted, a deal shows "No contact" and its form asks for one', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Delete Maya Singh' }).click();
  await page
    .getByRole('dialog', { name: 'Delete Maya Singh?' })
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await expect(page.getByRole('row', { name: /Maya Singh/ })).toHaveCount(0);

  await page.goto('/deals');
  const row = page.getByRole('row', { name: /Summit team licences/ });
  await expect(row).toContainText('No contact');
  await row.getByRole('button', { name: 'Edit Summit team licences' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit deal' });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Choose a main contact.')).toBeVisible();
  await expect(dialog).toBeVisible();
});
