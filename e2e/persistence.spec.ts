// Criterion 2: data persists across a restart, and the reset brings the sample data back.
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { expect, resetSampleData, test } from './fixtures';

const repo = path.resolve(__dirname, '..');
const port = 8002;
const base = `http://127.0.0.1:${port}`;

// Starts a backend from the project's virtual environment, on the test database, and waits until it answers.
// The venv's uvicorn is run directly so that stopping the process stops the server itself.
async function startBackend(): Promise<ChildProcess> {
  const uvicorn = path.join(repo, '.venv', process.platform === 'win32' ? 'Scripts/uvicorn.exe' : 'bin/uvicorn');
  const child = spawn(uvicorn, ['backend.main:app', '--port', String(port)], {
    cwd: repo,
    env: { ...process.env, ACCOUNTABLE_DB_PATH: 'data/test.db' },
    stdio: 'ignore',
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return child;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  child.kill();
  throw new Error('The backend did not start.');
}

async function stopBackend(child: ChildProcess): Promise<void> {
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill('SIGTERM');
  await exited;
}

test('a new contact survives a reload', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add contact' });
  await dialog.getByLabel('Name').fill('Owen Hale');
  await dialog.getByRole('button', { name: 'Add contact' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('row', { name: /Owen Hale/ })).toBeVisible();
});

test('a change survives a restart of the backend', async () => {
  const first = await startBackend();
  try {
    const response = await fetch(`${base}/api/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Restart Check' }),
    });
    expect(response.ok).toBe(true);
  } finally {
    await stopBackend(first);
  }

  const second = await startBackend();
  try {
    const contacts = (await (await fetch(`${base}/api/contacts`)).json()) as { name: string }[];
    expect(contacts.map((contact) => contact.name)).toContain('Restart Check');
  } finally {
    await stopBackend(second);
  }
});

test('running the reset brings the sample data back', async ({ page }) => {
  const added = await page.request.post('/api/contacts', { data: { name: 'Reset Check' } });
  expect(added.ok()).toBe(true);
  await page.goto('/contacts');
  await expect(page.getByRole('row', { name: /Reset Check/ })).toBeVisible();

  // The same command as `npm run seed`, on the test database.
  await resetSampleData();
  await page.reload();
  await expect(page.getByRole('row', { name: /Jane Smith/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Reset Check/ })).toHaveCount(0);
});
