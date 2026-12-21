import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithData } from '../test/renderWithData';
import { Rail } from './Rail';

describe('rail', () => {
  it('puts the theme toggle last, after the five section links', () => {
    renderWithData(<Rail />);
    const rail = screen.getByRole('complementary', { name: 'Main' });
    expect(within(rail).getAllByRole('link')).toHaveLength(5);
    expect(rail.lastElementChild).toBe(within(rail).getByRole('button', { name: 'Dark' }));
  });
});
