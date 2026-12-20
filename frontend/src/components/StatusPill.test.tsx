import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ContactStatus } from '../api/types';
import { StatusPill } from './StatusPill';

describe('StatusPill', () => {
  it.each<[ContactStatus, string]>([
    ['lead', 'Lead'],
    ['qualified', 'Qualified'],
    ['customer', 'Customer'],
  ])('shows a %s contact as %s', (status, label) => {
    render(<StatusPill status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
