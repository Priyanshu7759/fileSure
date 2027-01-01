import { CalendarDays, Building2 } from 'lucide-react';
import { formatIsoDate } from '../../utils/format.js';
import { SERIES_STATUS } from '../../processing/financialSeries.js';
import Badge from '../common/Badge.jsx';

/**
 * Company title strip with the sample indicator, incorporation and last filing dates, and the financial year selector.
 */
export default function CompanyHeader({ company, isSample, lastFilingIso, fyOptions, selectedFY, onSelectFY }) {
  return (
    <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {isSample ? <Badge tone="accent">Sample data</Badge> : <Badge tone="neutral">Uploaded file</Badge>}
          <Badge tone="neutral">Fictional company</Badge>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold leading-tight sm:text-[28px]">{company.name}</h1>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-navy-600">
          <div className="flex items-center gap-2">
            <Building2 aria-hidden="true" className="size-4 text-navy-400" />
            <dt className="text-navy-400">Incorporated</dt>
            <dd className="font-medium text-navy-800">
              {company.incorporationIso ? formatIsoDate(company.incorporationIso) : 'Not in extract'}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <CalendarDays aria-hidden="true" className="size-4 text-navy-400" />
            <dt className="text-navy-400">Last filing</dt>
            <dd className="font-medium text-navy-800">
              {lastFilingIso ? formatIsoDate(lastFilingIso) : 'No dated filings'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="w-full lg:w-auto">
        <label htmlFor="fy-select" className="eyebrow mb-1.5 block">
          Financial year
        </label>
        <select
          id="fy-select"
          value={selectedFY ?? ''}
          onChange={(event) => onSelectFY(event.target.value)}
          disabled={fyOptions.length === 0}
          className="field w-full lg:w-56"
        >
          {fyOptions.length === 0 ? <option value="">No years available</option> : null}
          {fyOptions.map((option) => (
            <option key={option.label} value={option.label}>
              {option.status === SERIES_STATUS.MISSING ? `FY ${option.label} (no filing)` : `FY ${option.label}`}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
}
