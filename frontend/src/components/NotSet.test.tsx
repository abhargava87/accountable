import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NotSet } from './NotSet';

describe('NotSet', () => {
  it('says Not set where an optional detail is empty', () => {
    render(<NotSet />);
    expect(screen.getByText('Not set')).toBeInTheDocument();
  });
});
