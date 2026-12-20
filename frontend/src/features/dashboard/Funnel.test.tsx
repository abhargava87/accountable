import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Dashboard } from '../../api/types';
import { DASHBOARD } from '../../test/fixtures';
import { FunnelPanel } from './Funnel';

type Step = Dashboard['funnel'][number];

describe('sales funnel', () => {
  it('shows the five stages from New to Won, each with its value, count, name and share', () => {
    render(<FunnelPanel steps={DASHBOARD.funnel} />);
    const panel = screen.getByRole('region', { name: 'Sales funnel' });
    expect(within(panel).getByText('Value at each stage or beyond')).toBeInTheDocument();

    const steps = within(panel).getAllByRole('listitem');
    expect(steps.map((step) => step.querySelector('.funnel-name')?.textContent)).toEqual([
      'New',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Won',
    ]);
    expect(steps[1]).toHaveTextContent('$753.5k');
    expect(steps[1]).toHaveTextContent('20');
    expect(steps[1]).toHaveTextContent('94%');
  });

  it('shows a zero column as $0 with no deals, and does not fail when New is zero', () => {
    const empty: Step[] = [
      { stage: 'new', label: 'New', count: 0, value: 0, share: 0 },
      { stage: 'won', label: 'Won', count: 0, value: 0, share: 0 },
    ];
    render(<FunnelPanel steps={empty} />);
    const steps = within(screen.getByRole('region', { name: 'Sales funnel' })).getAllByRole('listitem');
    expect(steps).toHaveLength(2);
    expect(steps[0]).toHaveTextContent('$0');
    expect(steps[0]).toHaveTextContent('0%');
  });

  it('shows the heading and no columns when there are no stages to show', () => {
    render(<FunnelPanel steps={[]} />);
    const panel = screen.getByRole('region', { name: 'Sales funnel' });
    expect(within(panel).getByRole('heading', { name: 'Sales funnel' })).toBeInTheDocument();
    expect(within(panel).queryAllByRole('listitem')).toHaveLength(0);
  });
});
