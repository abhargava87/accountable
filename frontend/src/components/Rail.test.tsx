import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithData } from '../test/renderWithData';
import { Rail } from './Rail';

describe('rail', () => {
  it('has the five section links and no controls, since the theme and sign-out are in the user menu', () => {
    renderWithData(<Rail />);
    const rail = screen.getByRole('complementary', { name: 'Main' });
    expect(within(rail).getAllByRole('link')).toHaveLength(5);
    expect(within(rail).queryByRole('button')).not.toBeInTheDocument();
  });
});
