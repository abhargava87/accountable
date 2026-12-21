import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderWithData } from '../test/renderWithData';
import { THEME_STORAGE_KEY, themeStore } from '../theme/theme';
import { ThemeToggle } from './ThemeToggle';

beforeEach(() => {
  themeStore.setTheme('light');
});

afterEach(() => {
  window.localStorage.clear();
});

describe('theme toggle', () => {
  it('is labelled Dark in light mode, the mode it switches to', () => {
    renderWithData(<ThemeToggle />);
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument();
  });

  it('switches to dark mode and is then labelled Light', async () => {
    const user = userEvent.setup();
    renderWithData(<ThemeToggle />);

    await user.click(screen.getByRole('button', { name: 'Dark' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getByRole('button', { name: 'Light' })).toBeInTheDocument();
  });

  it('switches back to light mode on the next click', async () => {
    const user = userEvent.setup();
    renderWithData(<ThemeToggle />);

    await user.click(screen.getByRole('button', { name: 'Dark' }));
    await user.click(screen.getByRole('button', { name: 'Light' }));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument();
  });
});
