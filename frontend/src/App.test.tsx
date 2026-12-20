import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setBackendDown } from './api/backendStatus';
import { renderAt } from './test/renderAt';
import { DASHBOARD, STAGES } from './test/fixtures';

beforeEach(() => {
  setBackendDown(false);
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      // The dashboard asks for its own figures; everything else gets the stages.
      const body = url.endsWith('/dashboard') ? DASHBOARD : STAGES;
      return Promise.resolve(
        new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      );
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  setBackendDown(false);
});

it('opens on the dashboard inside the shell, with the five sections in the rail', async () => {
  renderAt('/');
  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  const rail = screen.getByRole('navigation');
  expect(rail.querySelectorAll('a')).toHaveLength(5);
  expect(screen.getByRole('link', { name: /Pipeline/ })).toHaveAttribute('href', '/pipeline');
});

it('shows the backend-down page when nothing answers on /api', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
  );
  renderAt('/organizations');
  expect(await screen.findByText("Accountable isn't running", undefined, { timeout: 3000 })).toBeInTheDocument();
  expect(screen.getByText('Start it with npm run dev, then reload this page.')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Organizations' })).not.toBeInTheDocument());
});
