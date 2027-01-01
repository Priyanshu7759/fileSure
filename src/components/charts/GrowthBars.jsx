import { formatPercent } from '../../utils/format.js';
import { SERIES_STATUS } from '../../processing/financialSeries.js';

// Bars are drawn to this magnitude at most, so one extreme year does not flatten the rest.
// The printed value is always the true figure.
const VISUAL_CAP_PERCENT = 100;

/**
 * Horizontal bars for year-over-year changes. Gaps (missing or excluded years) show a note, not a bar.
 * @param {{ entries: object[], field: 'revenueGrowthPercent' | 'profitChangePercent', title: string }} props
 */
export default function GrowthBars({ entries, field, title }) {
  return (
    <div>
      <p className="text-sm font-semibold text-navy-800">{title}</p>
      <ul className="mt-3 space-y-3">
        {entries.map((entry) => {
          const value = entry[field];
          const isReported = entry.status === SERIES_STATUS.REPORTED;
          if (!isReported) {
            return (
              <li key={entry.label} className="grid grid-cols-[64px_1fr] items-center gap-3 text-sm">
                <span className="tabular text-navy-600">FY {entry.label}</span>
                <span className="text-xs text-navy-400">{entry.status === SERIES_STATUS.MISSING ? 'No accounts filing, so no comparison' : 'Excluded, so no comparison'}</span>
              </li>
            );
          }
          if (value === null || value === undefined) {
            return (
              <li key={entry.label} className="grid grid-cols-[64px_1fr] items-center gap-3 text-sm">
                <span className="tabular text-navy-600">FY {entry.label}</span>
                <span className="text-xs text-navy-400">{entry.comparisonNote ?? 'Not meaningful: the prior-year base is zero or a loss'}</span>
              </li>
            );
          }

          const isNegative = value < 0;
          const width = Math.min(Math.abs(value), VISUAL_CAP_PERCENT) / VISUAL_CAP_PERCENT * 100;
          const isExtreme = Math.abs(value) > VISUAL_CAP_PERCENT;
          return (
            <li key={entry.label} className="grid grid-cols-[64px_1fr_76px] items-center gap-3 text-sm">
              <span className="tabular text-navy-600">FY {entry.label}</span>
              <div className="relative h-2.5 rounded-full bg-slate-100" aria-hidden="true">
                <div
                  className={`absolute top-0 h-full rounded-full ${isNegative ? 'right-1/2 bg-critical-600' : 'left-1/2 bg-positive-600'}`}
                  style={{ width: `${width / 2}%` }}
                />
                <div className="absolute left-1/2 top-[-3px] h-4 w-px bg-navy-400/50" />
              </div>
              <span
                className={`text-right font-semibold tabular ${isNegative ? 'text-critical-700' : 'text-positive-700'}`}
                title={isExtreme ? 'Bar capped for display; value is the true change' : undefined}
              >
                {formatPercent(value)}
                {isExtreme ? '*' : ''}
              </span>
            </li>
          );
        })}
      </ul>
      {entries.some((entry) => entry[field] !== null && Math.abs(entry[field]) > VISUAL_CAP_PERCENT) ? (
        <p className="mt-3 text-xs text-navy-400">* Bar capped at ±{VISUAL_CAP_PERCENT}% for display. The printed figure is the exact change.</p>
      ) : null}
    </div>
  );
}
