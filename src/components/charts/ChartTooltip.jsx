import { formatLakh, formatPercent } from '../../utils/format.js';
import { SERIES_STATUS } from '../../processing/financialSeries.js';

/**
 * Tooltip shared by the trend charts. Missing years say so explicitly instead of showing zero.
 * @param {{ active?: boolean, payload?: Array<{ payload: object }>, label?: string, series: Array<{ key: string, label: string, format?: 'lakh' | 'percent' }> }} props
 */
export default function ChartTooltip({ active, payload, series }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;

  if (row.status !== SERIES_STATUS.REPORTED) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
        <p className="font-semibold text-navy-900">FY {row.label}</p>
        <p className="mt-1 text-warning-700">
          {row.status === SERIES_STATUS.MISSING ? 'No accounts filing in the extract' : 'Figures excluded from the trend'}
        </p>
        <p className="mt-1 text-navy-400">Not estimated. No value is shown.</p>
      </div>
    );
  }

  return (
    <div className="min-w-[180px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-lg">
      <p className="font-semibold text-navy-900">
        FY {row.label}
        {row.isRevised ? <span className="ml-2 font-medium text-accent-700">revised</span> : null}
      </p>
      <p className="mt-0.5 text-navy-400">Filing {row.recordId}</p>
      <dl className="mt-2 space-y-1.5">
        {series.map((item) => {
          const value = row[item.key];
          const display = item.format === 'percent' ? formatPercent(value, { signed: false }) : formatLakh(value);
          return (
            <div key={item.key} className="flex items-center justify-between gap-4">
              <dt className="text-navy-600">{item.label}</dt>
              <dd className="font-semibold tabular text-navy-900">{display}</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
