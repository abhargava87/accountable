// The two monthly charts (spec 3.5, "Charts"). Recharts draws them; the figures also sit in a table (ChartPanel).
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';
import type { Dashboard } from '../../api/types';
import { money, plural, shortMoney } from '../../lib/format';
import { CHART } from './shared';

type Month = Dashboard['monthly'][number];

const CHART_HEIGHT = 280;

// Values lead, the month follows (dataviz: tooltips). A white panel, per spec 3.5.
function RevenueTooltip({ active, payload }: TooltipContentProps<TooltipValueType, number | string>) {
  const month = payload?.[0]?.payload as Month | undefined;
  if (!active || !month) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-value">{money(month.revenue_won)}</div>
      <div className="chart-tooltip-label">{month.label}</div>
    </div>
  );
}

function DealsTooltip({ active, payload }: TooltipContentProps<TooltipValueType, number | string>) {
  const month = payload?.[0]?.payload as Month | undefined;
  if (!active || !month) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-value">{plural(month.deals_won, 'deal')} won</div>
      <div className="chart-tooltip-label">{month.label}</div>
    </div>
  );
}

// Revenue won by month: a Sea Green line, 3px, with a dot per month and a flat 14% fill (spec 3.5).
export function RevenueChart({ months }: { months: Month[] }) {
  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <AreaChart data={months} margin={{ top: 16, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={CHART.axisTick} dy={8} interval={0} />
        <YAxis
          tickFormatter={shortMoney}
          tickLine={false}
          axisLine={false}
          tick={CHART.axisTick}
          width={64}
          domain={[0, 'auto']}
        />
        <Tooltip cursor={{ stroke: CHART.ink, strokeOpacity: 0.25, strokeWidth: 1 }} content={RevenueTooltip} />
        <Area
          type="linear"
          dataKey="revenue_won"
          stroke={CHART.sea}
          strokeWidth={3}
          fill={CHART.sea}
          fillOpacity={0.14}
          dot={{ r: 4, fill: CHART.white, stroke: CHART.sea, strokeWidth: 2.5 }}
          activeDot={{ r: 6, fill: CHART.white, stroke: CHART.sea, strokeWidth: 2.5 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// Deals won by month: Cerulean bars with rounded tops, the count above each one (spec 3.5).
// Months with no wins have no bar and no count; the table twin shows their zero.
export function DealsChart({ months }: { months: Month[] }) {
  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={months} margin={{ top: 24, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={CHART.axisTick} dy={8} interval={0} />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          tick={CHART.axisTick}
          width={32}
          domain={[0, 'auto']}
        />
        <Tooltip cursor={{ fill: 'rgba(7, 59, 76, 0.05)' }} content={DealsTooltip} />
        <Bar dataKey="deals_won" fill={CHART.cerulean} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
          <LabelList
            dataKey="deals_won"
            position="top"
            formatter={(value: unknown) => (Number(value) > 0 ? String(value) : '')}
            style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 600, fill: CHART.ink }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
