import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPercent } from '../../utils/format.js';
import { SERIES_STATUS } from '../../processing/financialSeries.js';
import { AXIS_TICK, CHART_COLORS } from './chartTheme.js';
import ChartTooltip from './ChartTooltip.jsx';
import { EmptyState } from '../common/StatesPanel.jsx';

/** Profit margin line. Missing years break the line instead of dropping to zero. */
export default function MarginLineChart({ rows, ariaLabel, height = 240 }) {
  const hasReported = rows.some((row) => row.status === SERIES_STATUS.REPORTED && row.margin !== null);
  if (!hasReported) {
    return <EmptyState title="No margin to chart" message="Margin needs a reported year with non-zero revenue." />;
  }

  const values = rows.map((row) => row.margin).filter((value) => value !== null);
  // Round the axis to multiples of 5 so the ticks are readable and always include zero.
  const lowest = Math.floor(Math.min(0, ...values) / 5) * 5 - 5;
  const highest = Math.ceil(Math.max(0, ...values) / 5) * 5 + 5;

  return (
    <div role="img" aria-label={ariaLabel} className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeDasharray="3 3" />
          <XAxis dataKey="shortLabel" tick={AXIS_TICK} axisLine={false} tickLine={false} interval={0} />
          <YAxis
            domain={[lowest, highest]}
            tickCount={5}
            allowDecimals={false}
            tickFormatter={(value) => `${Math.round(value)}%`}
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <ReferenceLine y={0} stroke={CHART_COLORS.zero} />
          <Tooltip
            content={<ChartTooltip series={[{ key: 'margin', label: 'Profit margin', format: 'percent' }]} />}
            cursor={{ stroke: CHART_COLORS.grid }}
          />
          <Line
            type="linear"
            dataKey="margin"
            name="Profit margin"
            stroke={CHART_COLORS.margin}
            strokeWidth={2.5}
            connectNulls={false}
            isAnimationActive={false}
            dot={{ r: 4, strokeWidth: 2, fill: '#fff', stroke: CHART_COLORS.margin }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
      <span className="sr-only">Margin values: {values.map((value) => formatPercent(value)).join(', ')}</span>
    </div>
  );
}
