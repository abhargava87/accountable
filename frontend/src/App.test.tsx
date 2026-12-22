import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setBackendDown } from './api/backendStatus';
import { setSession } from './features/sign-in/session';
import { renderAt } from './test/renderAt';
import { DASHBOARD, ME, STAGES } from './test/fixtures';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

// The person's name and the team's day come from /me; the dashboard asks for its own figures; the rest get the stages.
function answer(url: string): Response {
  if (url.endsWith('/me')) return json(ME);
  if (url.endsWith('/dashboard')) return json(DASHBOARD);
  return json(STAGES);
}

beforeEach(() => {
  setBackendDown(false);
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve(answer(url))),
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

describe('signing in', () => {
  it.each(['/dashboard', '/organizations', '/contacts', '/deals', '/pipeline'])(
    'shows the sign-in screen in place of %s while signed out',
    async (path) => {
      setSession(null);
      renderAt(path);
      expect(await screen.findByRole('heading', { name: 'Sign in to Accountable' })).toBeInTheDocument();
      expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    },
  );

  it('goes back to the sign-in screen when the backend refuses the sign-in mid-session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.endsWith('/organizations') ? json({ detail: 'Sign in to use Accountable.' }, 401) : answer(url),
        ),
      ),
    );
    renderAt('/organizations');
    expect(await screen.findByRole('heading', { name: 'Sign in to Accountable' })).toBeInTheDocument();
  });
});
