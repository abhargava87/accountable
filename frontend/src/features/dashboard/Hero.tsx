// The top row (spec 3.6): the Midnight hero panel, then the Won tile and the Follow-ups tile.
import { Pill } from '../../components/Pill';
import type { Dashboard } from '../../api/types';
import { monthName, money, plural } from '../../lib/format';
import { stageFill } from './shared';

export function HeroPanel({ data }: { data: Dashboard }) {
  const parts = data.stage_strip.filter((part) => part.value > 0);
  return (
    <section className="panel hero" aria-label="Open pipeline">
      <div className="hero-figs">
        <div>
          <div className="hero-label">Open pipeline · {plural(data.open_pipeline.count, 'deal')}</div>
          <div className="hero-value">{money(data.open_pipeline.value)}</div>
        </div>
        <div>
          <div className="hero-label">Expected revenue</div>
          <div className="hero-value is-sea">{money(data.expected_revenue)}</div>
        </div>
      </div>
      <div>
        {/* The legend below gives every figure, so the bar itself is decoration for screen readers. */}
        <div className="strip" aria-hidden="true">
          {parts.map((part) => (
            <span
              key={part.stage}
              className="strip-part"
              style={{ flexGrow: part.value, background: stageFill(part.stage) }}
              title={`${part.label}: ${money(part.value)}`}
            />
          ))}
        </div>
        <ul className="legend">
          {data.stage_strip.map((part) => (
            <li key={part.stage}>
              <span className="swatch" style={{ background: stageFill(part.stage) }} aria-hidden="true" />
              {part.label} <b>{money(part.value)}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function WonTile({ data }: { data: Dashboard }) {
  const won = data.won_last_12_months;
  return (
    <section className="panel tile tile-won" aria-label="Won, last 12 months">
      <div className="tile-label">Won, last 12 months</div>
      <div>
        <div className="tile-value">{money(won.value)}</div>
        <div className="tile-note">
          {plural(won.count, 'deal')} won · {monthName(data.today)} so far {money(data.won_this_month.value)}
        </div>
      </div>
    </section>
  );
}

export function FollowUpsTile({ data }: { data: Dashboard }) {
  const { count, overdue_count: overdue } = data.follow_ups;
  return (
    <section className="panel tile" aria-label="Follow-ups due">
      <div className="tile-label">Follow-ups due</div>
      <div>
        <div className="tile-value">{count}</div>
        <div className="tile-note">
          {overdue > 0 ? <Pill tone="late">{overdue} overdue</Pill> : null}
          <span className="muted">{count - overdue} in the next 7 days</span>
        </div>
      </div>
    </section>
  );
}
