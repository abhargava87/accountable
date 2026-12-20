import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Deal } from '../../api/types';
import { ORDER } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { DealCardView, DraggableCard } from './DealCard';

const TODAY = '2026-12-16';

const WON: Deal = { ...ORDER, id: 9, name: 'Store fit-out', stage: 'won', probability: 100, close_date: '2026-12-02' };
const LOST: Deal = { ...ORDER, id: 10, name: 'Old quote', stage: 'lost', probability: 0, close_date: '2026-11-04' };

function renderCard(deal: Deal, today = TODAY) {
  return renderWithData(<DealCardView deal={deal} today={today} />);
}

describe('DealCardView', () => {
  it('shows the name, organization, value, probability and close date of an open deal', () => {
    renderCard(ORDER);
    expect(screen.getByText('Renewal')).toBeInTheDocument();
    expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    expect(screen.getByText('$12,500')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Closes Dec 30, 2026')).toBeInTheDocument();
  });

  it('says No organization where the organization was deleted', () => {
    renderCard({ ...ORDER, organization: null });
    expect(screen.getByText('No organization')).toBeInTheDocument();
  });

  it('shows a Late pill on an open deal whose close date has passed', () => {
    renderCard(ORDER, '2027-01-05');
    expect(screen.getByText('Late')).toBeInTheDocument();
  });

  it('dates a won deal by when it was won, and never marks it late', () => {
    renderCard(WON, '2027-01-05');
    expect(screen.getByText('Won Dec 2, 2026')).toBeInTheDocument();
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
  });

  it('keeps its details while it is lifted for a drag', () => {
    renderWithData(<DealCardView deal={ORDER} today={TODAY} state="dragging" />);
    expect(screen.getByText('Renewal')).toBeInTheDocument();
    expect(screen.getByText('$12,500')).toBeInTheDocument();
  });

  it('dates a lost deal by when it was lost, and never marks it late', () => {
    renderCard(LOST, '2027-01-05');
    expect(screen.getByText('Lost Nov 4, 2026')).toBeInTheDocument();
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
  });
});

describe('DraggableCard', () => {
  function renderDraggable() {
    const onOpen = vi.fn();
    const onKeyDown = vi.fn();
    renderWithData(
      <DraggableCard
        deal={ORDER}
        today={TODAY}
        stageName="Proposal"
        ghost={false}
        onKeyDown={onKeyDown}
        onOpen={onOpen}
      />,
    );
    return { onOpen, onKeyDown };
  }

  it('is named for screen readers by its name, value and stage', () => {
    renderDraggable();
    expect(screen.getByRole('button', { name: 'Renewal, $12,500, Proposal' })).toBeInTheDocument();
  });

  it('opens the deal when the card is clicked', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderDraggable();
    await user.click(screen.getByRole('button', { name: 'Renewal, $12,500, Proposal' }));
    expect(onOpen).toHaveBeenCalledWith(ORDER);
  });

  it('passes key presses on the card to the board, which picks it up or moves it', async () => {
    const user = userEvent.setup();
    const { onKeyDown } = renderDraggable();
    screen.getByRole('button', { name: 'Renewal, $12,500, Proposal' }).focus();
    await user.keyboard(' ');
    expect(onKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: ' ' }), ORDER);
  });

  it('stays in its column while it is being moved', () => {
    renderWithData(
      <section aria-label="Proposal">
        <DraggableCard deal={ORDER} today={TODAY} stageName="Proposal" ghost onKeyDown={vi.fn()} onOpen={vi.fn()} />
      </section>,
    );
    expect(within(screen.getByRole('region', { name: 'Proposal' })).getByText('Renewal')).toBeInTheDocument();
  });
});
