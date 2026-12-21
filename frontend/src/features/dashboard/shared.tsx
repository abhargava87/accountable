// Pieces the dashboard panels share: stage colors, the panel heading and record links.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { StageKey } from '../../api/types';

// Stage fills and the text on them come from the CSS tokens, so HTML elements and pills use one source (spec 3.5).
export function stageFill(key: StageKey): string {
  return `var(--stage-${key})`;
}

export function stageInk(key: StageKey): string {
  return `var(--stage-${key}-ink)`;
}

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
