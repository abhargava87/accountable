// A deal as a card on the pipeline board (spec 2.4, 3.6): name, organization, value, probability, date, Late.
import { useDraggable } from '@dnd-kit/core';
import type { ComponentProps, KeyboardEvent } from 'react';
import type { Deal } from '../../api/types';
import { MissingLink } from '../../components/MissingLink';
import { Pill } from '../../components/Pill';
import { isLate } from '../../lib/deals';
import { formatDate, money, percent } from '../../lib/format';

// "Closes Jan 8, 2027" for an open deal, "Won Dec 2, 2026" or "Lost Nov 4, 2026" for a closed one.
export function closingLabel(deal: Deal): string {
  if (deal.stage === 'won') return `Won ${formatDate(deal.close_date)}`;
  if (deal.stage === 'lost') return `Lost ${formatDate(deal.close_date)}`;
  return `Closes ${formatDate(deal.close_date)}`;
}

interface DealCardViewProps extends ComponentProps<'article'> {
  deal: Deal;
  today: string;
  // 'ghost' keeps the card in its column while it is moved (the overlay shows it moving). 'dragging' is the copy that follows the pointer.
  state?: 'idle' | 'ghost' | 'dragging';
}

export function DealCardView({ deal, today, state = 'idle', className = '', ...rest }: DealCardViewProps) {
  const classes = [
    'deal-card',
    state === 'ghost' ? 'is-ghost' : '',
    state === 'dragging' ? 'is-dragging' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <article className={classes} {...rest}>
      <div className="deal-card-name">{deal.name}</div>
      <div className="deal-card-org">
        {deal.organization ? deal.organization.name : <MissingLink text="No organization" />}
      </div>
      <div className="deal-card-meta">
        <span className="deal-card-value num">{money(deal.value)}</span>
        <span className="deal-card-chip num">{percent(deal.probability)}</span>
      </div>
      <div className="deal-card-date">
        <span className="num">{closingLabel(deal)}</span>
        {isLate(deal, today) ? <Pill tone="late">Late</Pill> : null}
      </div>
    </article>
  );
}

interface DraggableCardProps {
  deal: Deal;
  today: string;
  stageName: string;
  ghost: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLElement>, deal: Deal) => void;
  onOpen: (deal: Deal) => void;
}

// The card in its column. Pointer drags come from dnd-kit; the keyboard is handled by the board (Space, arrows, Escape).
export function DraggableCard({ deal, today, stageName, ghost, onKeyDown, onOpen }: DraggableCardProps) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: `deal-${deal.id}`, data: { dealId: deal.id } });
  return (
    <DealCardView
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      deal={deal}
      today={today}
      state={ghost ? 'ghost' : 'idle'}
      data-deal-id={deal.id}
      aria-label={`${deal.name}, ${money(deal.value)}, ${stageName}`}
      onKeyDown={(event) => onKeyDown(event, deal)}
      onClick={() => onOpen(deal)}
    />
  );
}
