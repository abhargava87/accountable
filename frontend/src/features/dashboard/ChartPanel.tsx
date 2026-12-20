import { useState, type ReactNode } from 'react';
import type { Dashboard } from '../../api/types';
import { money } from '../../lib/format';
import { PanelHead } from './shared';

type Month = Dashboard['monthly'][number];

// A chart card with its table-view twin (dataviz: every chart has one). The toggle sits beside the meta text.
export function ChartPanel({
  title,
  meta,
  label,
  chart,
  table,
}: {
  title: string;
  meta: string;
  label: string;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className="panel" aria-label={title}>
      <PanelHead title={title} meta={meta}>
        <button type="button" className="chart-toggle" onClick={() => setShowTable((shown) => !shown)}>
          {showTable ? 'Show as chart' : 'Show as table'}
        </button>
      </PanelHead>
      {showTable ? (
        table
      ) : (
        <div role="img" aria-label={label}>
          {chart}
        </div>
      )}
    </section>
  );
}

// The twelve months for both charts, as a table: every value the charts show, in text.
export function MonthTable({ months }: { months: Month[] }) {
  return (
    <table className="compact-table month-table">
      <caption className="visually-hidden">Revenue won and deals won by month, January to December</caption>
      <thead>
        <tr>
          <th scope="col">Month</th>
          <th scope="col" className="num">
            Revenue won
          </th>
          <th scope="col" className="num">
            Deals won
          </th>
        </tr>
      </thead>
      <tbody>
        {months.map((month) => (
          <tr key={month.month}>
            <th scope="row">{month.label}</th>
            <td className="num">{money(month.revenue_won)}</td>
            <td className="num">{month.deals_won}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
