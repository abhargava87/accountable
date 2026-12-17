// The pipeline (spec 2.4): the board, and Add deal in a column, which starts the deal in that stage.
import { useState } from 'react';
import { useDeals, useMoveDeal, useStages } from '../../api/queries';
import type { StageKey } from '../../api/types';
import { PageHeader } from '../../components/PageHeader';
import { todayIso } from '../../lib/format';
import { DealForm } from '../deals/DealForm';
import { Board } from './Board';

export function PipelinePage() {
  const stages = useStages().data;
  const deals = useDeals().data ?? [];
  const move = useMoveDeal();
  const [adding, setAdding] = useState<StageKey | null>(null);
  const today = todayIso();

  return (
    <>
      <PageHeader title="Pipeline" eyebrow="Drag a card to change its stage." />
      {stages ? <Board deals={deals} stages={stages} today={today} onMove={(move_) => move.mutateAsync(move_)} onAddDeal={setAdding} /> : null}
      {adding ? <DealForm deal={null} initialStage={adding} onClose={() => setAdding(null)} today={today} /> : null}
    </>
  );
}
