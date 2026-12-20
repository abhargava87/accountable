// The sales funnel (spec 2.4, 3.5): five stepped columns, New to Won. Built from plain elements rather than
// Recharts, because the value, the count and the name sit at three different places on each column.
import type { Dashboard } from '../../api/types';
import { shortMoney } from '../../lib/format';
import { PanelHead, stageFill, stageInk } from './shared';

export function FunnelPanel({ steps }: { steps: Dashboard['funnel'] }) {
  // Heights are relative to New, the widest column. The 30px base keeps even a small column visible.
  const top = steps[0]?.value || 1;
  return (
    <section className="panel" aria-label="Sales funnel">
      <PanelHead title="Sales funnel" meta="Value at each stage or beyond" />
      <ol className="funnel">
        {steps.map((step) => {
          const height = 30 + (step.value / top) * 140;
          return (
            <li key={step.stage} className="funnel-step">
              <span className="funnel-value">{shortMoney(step.value)}</span>
              <span
                className="funnel-block"
                style={{ height, background: stageFill(step.stage), color: stageInk(step.stage) }}
              >
                {step.count}
              </span>
              <span className="funnel-name">{step.label}</span>
              <span className="funnel-share">{step.share}%</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
