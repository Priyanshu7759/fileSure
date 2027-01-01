import { Fragment } from 'react';
import { SERIES_STATUS } from '../../processing/financialSeries.js';
import { formatLakhNumber, formatPercent, formatSignedLakh } from '../../utils/format.js';
import Badge from '../common/Badge.jsx';

function signedClass(value) {
  if (value === null || value === undefined) return 'text-navy-400';
  return value < 0 ? 'font-semibold text-critical-700' : 'text-navy-900';
}

function StatusBadge({ entry }) {
  if (entry.status === SERIES_STATUS.MISSING) return <Badge tone="warning">Missing</Badge>;
  if (entry.status === SERIES_STATUS.CONFLICT) return <Badge tone="critical">Conflict</Badge>;
  if (entry.status === SERIES_STATUS.EXCLUDED) return <Badge tone="critical">Excluded</Badge>;
  if (entry.isRevised) return <Badge tone="accent">Revised</Badge>;
  return <Badge tone="positive">Reported</Badge>;
}

/**
 * Year-by-year records in INR lakh. Missing years are kept as rows with dashes, never zeros.
 * The original filing of a revised year is shown beneath the row so it stays visible.
 */
export default function FinancialRecordsTable({ entries, selectedFY, onSelectFY }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Financial records by year, in INR lakh</caption>
        <thead>
          <tr className="text-left text-xs font-semibold uppercase tracking-wide text-navy-400">
            <th scope="col" className="border-b border-slate-200 px-3 py-3">Financial year</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3">Status</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3">Filing</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">Revenue (lakh)</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">Profit / (loss) (lakh)</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">Margin</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">Revenue growth</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">Profit change (lakh)</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const isReported = entry.status === SERIES_STATUS.REPORTED;
            const isSelected = entry.label === selectedFY;
            const rowClass = isSelected ? 'bg-accent-50/70' : entry.status === SERIES_STATUS.MISSING ? 'bg-warning-50/40' : '';
            return (
              <Fragment key={entry.label}>
                <tr className={`${rowClass} align-top`}>
                  <td className="border-b border-slate-100 px-3 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectFY(entry.label)}
                      aria-pressed={isSelected}
                      className="rounded-md font-semibold tabular text-navy-900 underline-offset-4 hover:underline"
                    >
                      {entry.label}
                    </button>
                  </td>
                  <td className="border-b border-slate-100 px-3 py-3"><StatusBadge entry={entry} /></td>
                  <td className="border-b border-slate-100 px-3 py-3 tabular text-navy-700">
                    {entry.recordId ?? <span className="text-navy-400">None in extract</span>}
                  </td>
                  <td className={`border-b border-slate-100 px-3 py-3 text-right tabular ${isReported ? 'text-navy-900' : 'text-navy-400'}`}>
                    {isReported ? formatLakhNumber(entry.revenueLakh) : '\u2014'}
                  </td>
                  <td className={`border-b border-slate-100 px-3 py-3 text-right tabular ${isReported ? signedClass(entry.profitLakh) : 'text-navy-400'}`}>
                    {isReported ? formatLakhNumber(entry.profitLakh) : '\u2014'}
                  </td>
                  <td className={`border-b border-slate-100 px-3 py-3 text-right tabular ${signedClass(entry.marginPercent)}`}>
                    {isReported && entry.marginPercent !== null ? formatPercent(entry.marginPercent, { signed: false }) : '\u2014'}
                  </td>
                  <td className={`border-b border-slate-100 px-3 py-3 text-right tabular ${signedClass(entry.revenueGrowthPercent)}`}>
                    {entry.revenueGrowthPercent !== null ? formatPercent(entry.revenueGrowthPercent) : '\u2014'}
                  </td>
                  <td className={`border-b border-slate-100 px-3 py-3 text-right tabular ${signedClass(entry.profitChangeLakh)}`}>
                    {entry.profitChangeLakh !== null ? formatSignedLakh(entry.profitChangeLakh) : '\u2014'}
                  </td>
                </tr>
                {entry.status === SERIES_STATUS.MISSING ? (
                  <tr className="bg-warning-50/40">
                    <td colSpan={8} className="border-b border-slate-100 px-3 pb-3 text-xs text-warning-700">
                      No accounts filing for FY {entry.label} in the extract. No figures are estimated, so the next year has no growth comparison.
                    </td>
                  </tr>
                ) : null}
                {entry.originalRecord ? (
                  <tr className={rowClass}>
                    <td colSpan={8} className="border-b border-slate-100 px-3 pb-3 text-xs text-navy-600">
                      Original filing <span className="font-semibold tabular">{entry.originalRecord.id}</span> (superseded): revenue{' '}
                      {formatLakhNumber(entry.originalRecord.revenueLakh)}, profit {formatLakhNumber(entry.originalRecord.profitLakh)} lakh.
                      Revised figures are used in the trend.
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
