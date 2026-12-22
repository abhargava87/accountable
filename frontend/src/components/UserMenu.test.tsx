import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../api/queries';
import { STORAGE_KEY } from '../features/sign-in/session';
import { ME } from '../test/fixtures';
import { renderWithData } from '../test/renderWithData';
import { THEME_STORAGE_KEY, themeStore } from '../theme/theme';
import { initialsOf, UserMenu } from './UserMenu';

beforeEach(() => {
  themeStore.setTheme('light');
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

const menuButton = () => screen.getByRole('button', { name: ME.name });
const choice = (label: string) => screen.getByRole('button', { name: label });

describe('the initials', () => {
  it('are the first letters of the first two words of the name', () => {
    expect(initialsOf('Jane Smith')).toBe('JS');
    expect(initialsOf('Mary Ann Lee')).toBe('MA');
  });

  it('are one letter for a single word', () => {
    expect(initialsOf('Sam')).toBe('S');
  });

  it('ignore spacing at the ends and between words', () => {
    expect(initialsOf('  jane    smith ')).toBe('JS');
  });

  it('keep an accented first letter whole', () => {
    expect(initialsOf('Élodie Ng')).toBe('ÉN');
  });

  it('are empty for an empty name', () => {
    expect(initialsOf('')).toBe('');
  });
});

describe('the user menu', () => {
  it("is a button with the person's initials, named by the person", () => {
    renderWithData(<UserMenu />);
    expect(menuButton()).toHaveTextContent('TU');
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows the initials of the name the server gives', () => {
    renderWithData(<UserMenu />, [[keys.me, { ...ME, name: 'Jane Smith' }]]);
    expect(screen.getByRole('button', { name: 'Jane Smith' })).toHaveTextContent('JS');
  });

  it('opens a panel with the name, the three theme choices and Sign out, and marks the current choice', async () => {
    const user = userEvent.setup();
    renderWithData(<UserMenu />);
    await user.click(menuButton());

    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(ME.name, { selector: 'p' })).toBeInTheDocument();
    const group = screen.getByRole('group', { name: 'Theme' });
    expect(group).toHaveTextContent(/^LightDarkSystem$/);
    expect(choice('Light')).toHaveAttribute('aria-pressed', 'true');
    expect(choice('Dark')).toHaveAttribute('aria-pressed', 'false');
    expect(choice('System')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('switches to dark when Dark is chosen, and keeps the panel open', async () => {
    const user = userEvent.setup();
    renderWithData(<UserMenu />);
    await user.click(menuButton());
    await user.click(choice('Dark'));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(choice('Dark')).toHaveAttribute('aria-pressed', 'true');
    expect(choice('Light')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument();
  });

  it('keeps the System choice, to follow the device', async () => {
    const user = userEvent.setup();
    renderWithData(<UserMenu />);
    await user.click(menuButton());
    await user.click(choice('System'));

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
    expect(choice('System')).toHaveAttribute('aria-pressed', 'true');
  });

  it('closes on a press outside it', async () => {
    const user = userEvent.setup();
    renderWithData(<UserMenu />);
    await user.click(menuButton());
    await user.click(document.body);
    expect(screen.queryByRole('group', { name: 'Theme' })).not.toBeInTheDocument();
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    renderWithData(<UserMenu />);
    await user.click(menuButton());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'Theme' })).not.toBeInTheDocument();
  });

  it('closes when its button is pressed again', async () => {
    const user = userEvent.setup();
    renderWithData(<UserMenu />);
    await user.click(menuButton());
    await user.click(menuButton());
    expect(screen.queryByRole('group', { name: 'Theme' })).not.toBeInTheDocument();
  });

  it('signs out: the sign-in ends in this browser, and Supabase is asked to end it', async () => {
    const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () => new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetch);
    window.localStorage.setItem(STORAGE_KEY, 'stored-session');
    const user = userEvent.setup();
    renderWithData(<UserMenu />);

    await user.click(menuButton());
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0][0])).toContain('/auth/v1/logout?scope=local');
  });
});
