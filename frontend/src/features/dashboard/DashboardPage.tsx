// The dashboard (spec 2.4, 3.6): headline figures, two monthly charts, the funnel, follow-ups and recent activity.
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useDashboard } from '../../api/queries';
import { PageHeader } from '../../components/PageHeader';
import { errorText } from '../../lib/forms';
import { formatLongDate } from '../../lib/format';
import { DealForm } from '../deals/DealForm';
import { ChartPanel, MonthTable } from './ChartPanel';
import { DealsChart, RevenueChart } from './charts';
import { FollowUpsPanel } from './FollowUps';
import { FunnelPanel } from './Funnel';
import { FollowUpsTile, HeroPanel, WonTile } from './Hero';
import { RecentActivityPanel } from './RecentActivity';

export function DashboardPage() {
  const { data, error } = useDashboard();
  const [adding, setAdding] = useState(false);
  // A failed load says what went wrong, in place of the page (spec 2.7). Loading shows nothing yet.
  if (error) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <section className="panel" role="alert">
          {errorText(error)}
        </section>
      </>
    );
  }
  if (!data) return null;

  return (
    <>
      <PageHeader
        tagline
        eyebrow="Your sales, in one place."
        title="Dashboard"
        actions={
          <>
            <span className="header-date">{formatLongDate(data.today)}</span>
            <button type="button" className="btn" onClick={() => setAdding(true)}>
              <Plus size={16} aria-hidden="true" />
              Add deal
            </button>
          </>
        }
      />

      <div className="dash-top">
        <HeroPanel data={data} />
        <WonTile data={data} />
        <FollowUpsTile data={data} />
      </div>

      <div className="dash-row dash-row-2">
        <ChartPanel
          title="Revenue won"
          meta="By month, last 12 months"
          label="Line chart of revenue won by month"
          chart={<RevenueChart months={data.monthly} />}
          table={<MonthTable months={data.monthly} />}
        />
        <ChartPanel
          title="Deals won"
          meta="By month"
          label="Bar chart of deals won by month"
          chart={<DealsChart months={data.monthly} />}
          table={<MonthTable months={data.monthly} />}
        />
      </div>

      <div className="dash-row dash-row-3">
        <FunnelPanel steps={data.funnel} />
        <FollowUpsPanel items={data.follow_ups.items} />
        <RecentActivityPanel entries={data.recent_activity} />
      </div>

      {adding ? <DealForm deal={null} initialStage="new" onClose={() => setAdding(false)} today={data.today} /> : null}
    </>
  );
}
