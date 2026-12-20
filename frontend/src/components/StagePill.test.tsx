import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { StageKey } from '../api/types';
import { StagePill, stageLabel } from './StagePill';

describe('StagePill', () => {
  it.each<[StageKey, string]>([
    ['new', 'New'],
    ['qualified', 'Qualified'],
    ['proposal', 'Proposal'],
    ['negotiation', 'Negotiation'],
    ['won', 'Won'],
    ['lost', 'Lost'],
  ])('names a %s deal as %s', (stage, name) => {
    render(<StagePill stage={stage} />);
    expect(screen.getByText(name)).toBeInTheDocument();
  });

  it('shows the given label in place of the stage name', () => {
    render(<StagePill stage="won" label="Closed won" />);
    expect(screen.getByText('Closed won')).toBeInTheDocument();
    expect(screen.queryByText('Won')).not.toBeInTheDocument();
  });

  it('gives the stage name as plain text for other screens', () => {
    expect(stageLabel('negotiation')).toBe('Negotiation');
  });
});
