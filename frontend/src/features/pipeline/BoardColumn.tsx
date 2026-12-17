// One stage on the board (spec 2.4, 3.6): a header in the stage colour, its cards, and Add deal at the bottom.
import { useDroppable } from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import type { StageKey } from '../../api/types';
import type { Totals } from '../../lib/deals';
import { money } from '../../lib/format';

interface BoardColumnProps {
  stage: StageKey;
  label: string;
  open: boolean;
  totals: Totals;
  children: ReactNode;
  onAdd: (stage: StageKey) => void;
}

export function BoardColumn({ stage, label, open, totals, children, onAdd }: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const note = open ? `Expected ${money(totals.expected)}` : stage === 'won' ? 'Closed and won' : 'Closed and lost';
  return (
    <section ref={setNodeRef} className={isOver ? 'column is-over' : 'column'} aria-label={label} data-stage={stage}>
      <header className={`column-head stage-${stage}`}>
        <div className="column-title">
          <span>{label}</span>
          <span className="num">{totals.count}</span>
        </div>
        <div className="column-value num">{money(totals.value)}</div>
        <div className="column-note">{note}</div>
      </header>
      <div className="column-cards">{children}</div>
      <button type="button" className="add-deal" onClick={() => onAdd(stage)}>
        <Plus size={15} aria-hidden="true" /> Add deal
      </button>
    </section>
  );
}
