import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithData } from '../../test/renderWithData';
import { SignInPage } from './SignInPage';
import { setSession, STORAGE_KEY } from './session';

const UNREACHABLE = "Accountable can't reach sign-in. Check the internet connection, then try again.";

function tokens(): Response {
  return new Response(JSON.stringify({ access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600 }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubFetch(reply: () => Response | Promise<Response>) {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => reply());
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function renderSignIn() {
  renderWithData(<SignInPage />);
  return userEvent.setup();
}

describe('SignInPage', () => {
  beforeEach(() => {
    setSession(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the heading, the Email and Password fields, and the Sign in button', () => {
    renderSignIn();
    expect(screen.getByRole('heading', { name: 'Sign in to Accountable' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('asks for an email and a password when they are left empty, and sends nothing', async () => {
    const fetch = stubFetch(tokens);
    const user = renderSignIn();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your email.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('treats an email of spaces alone as empty', async () => {
    const user = renderSignIn();
    await user.type(screen.getByLabelText('Email'), '   ');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your email.')).toBeInTheDocument();
  });

  it("says the email or password isn't right when Supabase refuses them", async () => {
    stubFetch(() => new Response('{}', { status: 400 }));
    const user = renderSignIn();
    await user.type(screen.getByLabelText('Email'), 'jane@team.example');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("The email or password isn't right.");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('says Accountable cannot reach sign-in when Supabase does not answer', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    const user = renderSignIn();
    await user.type(screen.getByLabelText('Email'), 'jane@team.example');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE);
  });

  it('signs in with the trimmed email and keeps the session when the details are right', async () => {
    const fetch = stubFetch(tokens);
    const user = renderSignIn();
    await user.type(screen.getByLabelText('Email'), '  jane@team.example ');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await vi.waitFor(() => expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull());
    const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
    expect(body).toEqual({ email: 'jane@team.example', password: 'secret' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
