import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { formatIsoDate } from '../../utils/format.js';
import Badge from '../common/Badge.jsx';

function SortHeader({ direction, onToggle }) {
  const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex items-center gap-1.5 rounded-md font-semibold uppercase tracking-wide hover:text-navy-900"
      aria-label={`Sort by filing date, currently ${direction === 'asc' ? 'oldest first' : direction === 'desc' ? 'newest first' : 'unsorted'}`}
    >
      Filed
      <Icon aria-hidden="true" className="size-3.5" />
    </button>
  );
}

/**
 * Register of filings. Preserves the source ID and the original date text, and shows status badges
 * so duplicates, revisions and excluded records stand out.
 */
function FilingCard({ row, onView }) {
  const isHighlighted = HIGHLIGHT_KEYS.includes(row.status?.key);
  return (
    <li className={`rounded-xl border border-slate-200 p-4 ${isHighlighted ? 'bg-accent-50/30' : 'bg-white'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold tabular text-navy-900">{row.id}</p>
          <p className="text-sm text-navy-700">{row.form}</p>
        </div>
        <Badge tone={row.status?.tone ?? 'neutral'}>{row.status?.label ?? 'Recorded'}</Badge>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div>
          <dt className="text-navy-400">Filed</dt>
          <dd className="font-medium tabular text-navy-800">{row.filedIso ? formatIsoDate(row.filedIso) : `Invalid: ${String(row.filedRaw ?? 'missing')}`}</dd>
        </div>
        <div>
          <dt className="text-navy-400">Financial year</dt>
          <dd className="font-medium tabular text-navy-800">{row.financialYear ?? '\u2014'}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-navy-400">Key details</dt>
          <dd className="text-navy-600">{row.detail}</dd>
        </div>
      </dl>
      <button
        type="button"
        onClick={() => onView(row.record)}
        aria-label={`View details for filing ${row.id}, ${row.form}`}
        className="btn-secondary mt-3 h-9 w-full text-xs"
      >
        View filing
      </button>
    </li>
  );
}

const HIGHLIGHT_KEYS = ['duplicate', 'superseded', 'revised', 'conflict'];

/**
 * Register of filings. Mobile shows cards; larger screens show a sortable table.
 * Preserves the source ID and the original date text, and labels duplicates, revisions and exclusions.
 */
export default function FilingsTable({ rows, sortDirection, onToggleSort, onView }) {
  const ariaSort = sortDirection === 'asc' ? 'ascending' : sortDirection === 'desc' ? 'descending' : 'none';
  return (
    <>
      <ul className="space-y-3 md:hidden" aria-label="Filings">
        {rows.map((row) => (
          <FilingCard key={row.key} row={row} onView={onView} />
        ))}
      </ul>
      <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Company filings, searchable and sortable by filing date</caption>
        <thead>
          <tr className="text-left text-xs text-navy-400">
            <th scope="col" className="border-b border-slate-200 px-3 py-3 font-semibold uppercase tracking-wide">Filing ID</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 font-semibold uppercase tracking-wide">Type</th>
            <th scope="col" aria-sort={ariaSort} className="border-b border-slate-200 px-3 py-3">
              <SortHeader direction={sortDirection} onToggle={onToggleSort} />
            </th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 font-semibold uppercase tracking-wide">Financial year</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 font-semibold uppercase tracking-wide">Key details</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-3 font-semibold uppercase tracking-wide">Status</th>
            <th scope="col" className="relative border-b border-slate-200 px-3 py-3"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isHighlighted = HIGHLIGHT_KEYS.includes(row.status?.key);
            return (
              <tr key={row.key} className={isHighlighted ? 'bg-accent-50/30' : ''}>
                <td className="border-b border-slate-100 px-3 py-3 font-semibold tabular text-navy-900">{row.id}</td>
                <td className="border-b border-slate-100 px-3 py-3 text-navy-800">{row.form}</td>
                <td className="border-b border-slate-100 px-3 py-3 tabular text-navy-700">
                  {row.filedIso ? formatIsoDate(row.filedIso) : <span className="text-warning-700">Invalid: {String(row.filedRaw ?? 'missing')}</span>}
                </td>
                <td className="border-b border-slate-100 px-3 py-3 tabular text-navy-700">{row.financialYear ?? '\u2014'}</td>
                <td className="border-b border-slate-100 px-3 py-3 text-navy-600">{row.detail}</td>
                <td className="border-b border-slate-100 px-3 py-3">
                  <Badge tone={row.status?.tone ?? 'neutral'}>{row.status?.label ?? 'Recorded'}</Badge>
                </td>
                <td className="border-b border-slate-100 px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onView(row.record)}
                    aria-label={`View details for filing ${row.id}, ${row.form}`}
                    className="btn-secondary h-8 px-3 text-xs"
                  >
                    View
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </>
  );
}
