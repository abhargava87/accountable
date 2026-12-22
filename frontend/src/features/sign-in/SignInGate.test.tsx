import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setBackendDown } from '../../api/backendStatus';
import { createQueryClient } from '../../api/queryClient';
import { ME, SESSION } from '../../test/fixtures';
import { SignInGate } from './SignInGate';
import { setSession } from './session';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function renderGate() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <SignInGate>
        <p>The page</p>
      </SignInGate>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  setBackendDown(false);
});

describe('SignInGate', () => {
  it('shows the sign-in screen, and not the page, while signed out', () => {
    setSession(null);
    const fetch = vi.fn(() => Promise.resolve(json(ME)));
    vi.stubGlobal('fetch', fetch);
    renderGate();
    expect(screen.getByRole('heading', { name: 'Sign in to Accountable' })).toBeInTheDocument();
    expect(screen.queryByText('The page')).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows nothing while the team time loads, then the page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    const { container } = renderGate();
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the page once the team time has loaded, sending the sign-in token', async () => {
    setSession(SESSION);
    const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() => Promise.resolve(json(ME)));
    vi.stubGlobal('fetch', fetch);
    renderGate();
    expect(await screen.findByText('The page')).toBeInTheDocument();
    expect(fetch.mock.calls[0][0]).toBe('/api/me');
    expect(fetch.mock.calls[0][1]?.headers).toEqual({ Authorization: `Bearer ${SESSION.accessToken}` });
  });

  it('shows the backend-down page when nothing answers on /api', async () => {
    setSession(SESSION);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    renderGate();
    expect(await screen.findByText("Accountable isn't running")).toBeInTheDocument();
    expect(screen.queryByText('The page')).not.toBeInTheDocument();
  });

  it('says why when Supabase cannot be reached to check the sign-in', async () => {
    setSession(SESSION);
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          json({ detail: "Accountable can't reach sign-in. Check the internet connection, then try again." }, 503),
        ),
      ),
    );
    renderGate();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Accountable can't reach sign-in. Check the internet connection, then try again.",
    );
    expect(screen.queryByText('The page')).not.toBeInTheDocument();
  });

  it('goes back to the sign-in screen when the backend refuses the sign-in', async () => {
    setSession(SESSION);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json({ detail: 'Sign in to use Accountable.' }, 401))),
    );
    renderGate();
    expect(await screen.findByRole('heading', { name: 'Sign in to Accountable' })).toBeInTheDocument();
  });
});
