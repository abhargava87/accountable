import type { StageKey } from '../api/types';

const LABELS: Record<StageKey, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

export function stageLabel(stage: StageKey): string {
  return LABELS[stage];
}

export function StagePill({ stage, label }: { stage: StageKey; label?: string }) {
  return <span className={`pill stage-pill stage-${stage}`}>{label ?? LABELS[stage]}</span>;
}
