// The ten newest entries across all records, stage changes included (spec 2.4). Each links to its record.
import { ArrowRight, Mail, NotebookPen, Phone } from 'lucide-react';
import type { ActivityKind, RecentEntry } from '../../api/types';
import { formatDateTime } from '../../lib/format';
import { PanelHead, RecordLink } from './shared';

const ICONS: Record<ActivityKind, typeof NotebookPen> = {
  note: NotebookPen,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
};

export function RecentActivityPanel({ entries }: { entries: RecentEntry[] }) {
  return (
    <section className="panel" aria-label="Recent activity">
      <PanelHead title="Recent activity" />
      {entries.length === 0 ? (
        <p className="empty-timeline">Nothing logged yet.</p>
      ) : (
        <ul className="act-list">
          {entries.map((entry) => {
            const Icon = ICONS[entry.kind];
            const isStage = entry.kind === 'stage_change';
            return (
              <li key={entry.id} className="act">
                <span className={isStage ? 'act-icon is-stage' : 'act-icon'} aria-hidden="true">
                  <Icon size={15} />
                </span>
                <div>
                  <div className="act-text">{entry.description}</div>
                  <div className="act-meta">
                    <RecordLink recordType={entry.record_type} recordId={entry.record_id} name={entry.record_name} />
                    {' · '}
                    <span className="mono">{formatDateTime(entry.occurred_at)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
