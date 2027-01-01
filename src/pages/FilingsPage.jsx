import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { describeFiling } from '../processing/normalize.js';
import Card, { CardHeader } from '../components/common/Card.jsx';
import { EmptyState } from '../components/common/StatesPanel.jsx';
import FilingsTable from '../components/filings/FilingsTable.jsx';
import FilingDetailDialog from '../components/filings/FilingDetailDialog.jsx';
import Timeline, { TimelineLegend } from '../components/timeline/Timeline.jsx';

const TABS = [
  { id: 'register', label: 'Filing register' },
  { id: 'timeline', label: 'Timeline' },
];

function buildRows(records) {
  return records.map((record) => {
    const id = record.id ?? `Position ${record.index + 1}`;
    const form = record.form ?? 'Unrecognised';
    const detail = describeFiling(record);
    return {
      key: `${record.index}`,
      record,
      id,
      form,
      filedIso: record.filedIso,
      filedRaw: record.filedRaw,
      financialYear: record.financialYear,
      detail,
      status: record.status,
      searchText: [id, form, detail, record.filedRaw, record.financialYear, record.status?.label]
        .filter((part) => part !== null && part !== undefined)
        .join(' ')
        .toLowerCase(),
    };
  });
}

/** Sorts by filing date. Filings without a valid date always go last, whichever direction is chosen. */
function sortByDate(rows, direction) {
  if (direction === 'none') return rows;
  const sign = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (a.filedIso === b.filedIso) return a.record.index - b.record.index;
    if (!a.filedIso) return 1;
    if (!b.filedIso) return -1;
    return a.filedIso < b.filedIso ? -sign : sign;
  });
}

export default function FilingsPage({ model }) {
  const [tab, setTab] = useState('register');
  const [query, setQuery] = useState('');
  const [formFilter, setFormFilter] = useState('all');
  const [sortDirection, setSortDirection] = useState('desc');
  const [selectedRecord, setSelectedRecord] = useState(null);

  const allRows = useMemo(() => buildRows(model.records), [model.records]);
  const formOptions = useMemo(
    () => [...new Set(allRows.map((row) => row.form))].sort((a, b) => a.localeCompare(b)),
    [allRows],
  );

  const visibleRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = allRows.filter((row) => {
      if (formFilter !== 'all' && row.form !== formFilter) return false;
      return needle === '' || row.searchText.includes(needle);
    });
    return sortByDate(filtered, sortDirection);
  }, [allRows, query, formFilter, sortDirection]);

  const isFiltered = query.trim() !== '' || formFilter !== 'all';

  function clearFilters() {
    setQuery('');
    setFormFilter('all');
  }

  function toggleSort() {
    setSortDirection((current) => (current === 'desc' ? 'asc' : 'desc'));
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Filings and events</p>
        <h2 className="mt-1 text-xl font-bold">Every filing in the extract</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-navy-600">
          Filings are shown as recorded. Duplicates and superseded accounts are kept and labelled, and they are not counted
          twice in the financial figures. Open any filing to see its original record.
        </p>
      </div>

      <div role="tablist" aria-label="Filings views" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            id={`tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === item.id ? 'bg-navy-900 text-white' : 'text-navy-600 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'register' ? (
        <Card role="tabpanel" id="panel-register" aria-labelledby="tab-register">
          <CardHeader
            eyebrow="Filing register"
            title={`${visibleRows.length} of ${allRows.length} filings shown`}
            description="Search by ID, form, date or detail. Sort by filing date with the column header."
          />
          <div className="space-y-4 px-5 py-4 sm:px-6">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_240px_auto]">
              <div className="relative">
                <label htmlFor="filing-search" className="sr-only">Search filings</label>
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-navy-400" />
                <input
                  id="filing-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search ID, form, date or detail"
                  className="field w-full pl-9"
                />
              </div>
              <div className="relative">
                <label htmlFor="form-filter" className="sr-only">Filter by form</label>
                <SlidersHorizontal aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-navy-400" />
                <select
                  id="form-filter"
                  value={formFilter}
                  onChange={(event) => setFormFilter(event.target.value)}
                  className="field w-full appearance-none pl-9"
                >
                  <option value="all">All forms</option>
                  {formOptions.map((form) => (
                    <option key={form} value={form}>{form}</option>
                  ))}
                </select>
              </div>
              <button type="button" onClick={clearFilters} disabled={!isFiltered} className="btn-secondary">
                <X aria-hidden="true" className="size-4" />
                Clear
              </button>
            </div>

            {visibleRows.length === 0 ? (
              <EmptyState
                title="No filings match"
                message="Try a different search term or choose All forms."
              />
            ) : (
              <FilingsTable
                rows={visibleRows}
                sortDirection={sortDirection}
                onToggleSort={toggleSort}
                onView={setSelectedRecord}
              />
            )}
          </div>
        </Card>
      ) : (
        <Card role="tabpanel" id="panel-timeline" aria-labelledby="tab-timeline">
          <CardHeader
            eyebrow="Company timeline"
            title="Events in date order"
            description="Warnings are events that need verification. They are not conclusions about wrongdoing."
          />
          <div className="space-y-6 px-5 py-5 sm:px-6">
            <TimelineLegend />
            <Timeline events={model.timeline} />
          </div>
        </Card>
      )}

      <FilingDetailDialog record={selectedRecord} onClose={() => setSelectedRecord(null)} />
    </div>
  );
}
