import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatInteger } from '../../utils/format.js';
import { SERIES_STATUS } from '../../processing/financialSeries.js';
import { AXIS_TICK, CHART_COLORS } from './chartTheme.js';
import ChartTooltip from './ChartTooltip.jsx';
import { EmptyState } from '../common/StatesPanel.jsx';

/** X-axis tick. Missing years are labelled "no filing" so the gap is visible, not read as zero. */
function YearTick({ x, y, payload, rows }) {
  const row = rows.find((item) => item.shortLabel === payload.value);
  const isGap = row && row.status !== SERIES_STATUS.REPORTED;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={14} textAnchor="middle" style={AXIS_TICK}>
        {payload.value}
      </text>
      {isGap ? (
        <text x={0} y={0} dy={30} textAnchor="middle" style={{ fontSize: 10, fill: CHART_COLORS.gap, fontWeight: 600 }}>
          no filing
        </text>
      ) : null}
    </g>
  );
}

/**
 * Grouped bars for one or more lakh-valued series. Null values render as gaps.
 * @param {{ rows: object[], series: Array<{ key: string, label: string, color: string, signedColors?: boolean }>, ariaLabel: string, height?: number }} props
 */
export default function GroupedBarChart({ rows, series, ariaLabel, height = 280 }) {
  const hasReported = rows.some((row) => row.status === SERIES_STATUS.REPORTED);
  if (!hasReported) {
    return <EmptyState title="No reported accounts to chart" message="Accounts filings with usable figures will appear here." />;
  }

  const tooltipSeries = series.map(({ key, label }) => ({ key, label }));

  return (
    <div role="img" aria-label={ariaLabel} className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 12, right: 8, left: 0, bottom: 28 }} barGap={4} barCategoryGap="24%">
          <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeDasharray="3 3" />
          <XAxis dataKey="shortLabel" axisLine={false} tickLine={false} interval={0} tick={<YearTick rows={rows} />} height={48} />
          <YAxis
            tickFormatter={formatInteger}
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            width={64}
            label={{ value: 'INR lakh', angle: -90, position: 'insideLeft', offset: 12, style: { fontSize: 11, fill: CHART_COLORS.axis } }}
          />
          <ReferenceLine y={0} stroke={CHART_COLORS.zero} />
          <Tooltip content={<ChartTooltip series={tooltipSeries} />} cursor={{ fill: 'rgba(124,58,237,0.06)' }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 4 }} />
          {series.map((item) => (
            <Bar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              fill={item.color}
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            >
              {item.signedColors
                ? rows.map((row) => (
                    <Cell
                      key={row.label}
                      fill={row[item.key] !== null && row[item.key] < 0 ? CHART_COLORS.profitNegative : item.color}
                    />
                  ))
                : null}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
