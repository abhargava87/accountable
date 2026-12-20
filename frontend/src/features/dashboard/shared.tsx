// Pieces the dashboard panels share: stage colors, the panel heading, record links and chart colors.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { StageKey } from '../../api/types';

// Stage fills come from the CSS tokens, so HTML elements and pills use one source (spec 3.5).
export function stageFill(key: StageKey): string {
  return `var(--stage-${key})`;
}

// Midnight text on the light stages, white on Negotiation and Won (spec 3.5, stage colors).
export function stageInk(key: StageKey): string {
  return key === 'negotiation' || key === 'won' ? '#FFFFFF' : '#073B4C';
}

// SVG attributes can't read CSS variables, so charts use the brand hex values.
export const CHART = {
  sea: '#06D6A0',
  cerulean: '#118AB2',
  ink: '#073B4C',
  white: '#FFFFFF',
  grid: 'rgba(7, 59, 76, 0.08)',
  axisText: 'rgba(7, 59, 76, 0.7)',
  axisTick: { fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fill: 'rgba(7, 59, 76, 0.7)' },
} as const;

export function PanelHead({ title, meta, children }: { title: string; meta?: string; children?: ReactNode }) {
  return (
    <div className="panel-head">
      <h2>{title}</h2>
      {meta || children ? (
        <div className="panel-head-actions">
          {meta ? <span className="panel-meta">{meta}</span> : null}
          {children}
        </div>
      ) : null}
    </div>
  );
}

// A record's name, linked to its page. Activities always belong to a contact or a deal.
export function RecordLink({
  recordType,
  recordId,
  name,
}: {
  recordType: 'contact' | 'deal';
  recordId: number | null;
  name: string | null;
}) {
  if (recordId === null) return <span>{name}</span>;
  const base = recordType === 'contact' ? '/contacts' : '/deals';
  return (
    <Link className="record-link" to={`${base}/${recordId}`}>
      {name}
    </Link>
  );
}
