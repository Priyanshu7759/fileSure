import { useMemo, useRef, useState } from 'react';
import { FileJson, RotateCcw, Upload, CircleAlert, CircleCheck, Loader2 } from 'lucide-react';
import { SEVERITY, SEVERITY_LABEL, SEVERITY_ORDER } from '../processing/validation.js';
import Card, { CardHeader } from '../components/common/Card.jsx';
import { EmptyState, LoadingState } from '../components/common/StatesPanel.jsx';
import IssueCard from '../components/quality/IssueCard.jsx';

const FILTERS = [{ id: 'all', label: 'All' }, ...SEVERITY_ORDER.map((severity) => ({ id: severity, label: SEVERITY_LABEL[severity] }))];

const CHECK_NAMES = Object.freeze({
  MALFORMED_RECORD: 'Malformed record',
  MISSING_FILING_ID: 'Missing filing ID',
  UNKNOWN_FORM: 'Unrecognised form',
  MISSING_REQUIRED_FIELD: 'Missing required field',
  UNSUPPORTED_UNIT: 'Unsupported unit',
  NON_NUMERIC_VALUE: 'Non-numeric value',
  NEGATIVE_REVENUE: 'Negative revenue',
  INVALID_FISCAL_YEAR: 'Invalid financial year',
  INVALID_DATE: 'Invalid filing date',
  LARGE_VALUE: 'Unusually large value',
  DUPLICATE_RECORD: 'Duplicate filing ID with identical content',
  CONFLICTING_DUPLICATE_ID: 'Duplicate filing ID with conflicting content',
  CONFLICTING_ACCOUNTS: 'Conflicting accounts for one year',
  MISSING_FINANCIAL_YEAR: 'Missing financial year',
  REVISED_ACCOUNTS: 'Revised accounts',
  REVENUE_DECLINE: 'Unusual revenue decline',
  REVENUE_REBOUND: 'Unusual revenue rebound',
  RAPID_REVENUE_GROWTH: 'Rapid revenue growth',
  NET_LOSS_YEARS: 'Net loss years',
  NON_LAKH_UNITS: 'Accounts not reported in lakhs',
  LOAN_CHRONOLOGY: 'Loan chronology',
});

function UploadPanel({ dataset, loadState, onLoadFile, onRemoveUpload, onClearMessage }) {
  const inputRef = useRef(null);
  const isLoading = loadState.status === 'loading';

  function handleChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onLoadFile(file);
  }

  return (
    <Card>
      <CardHeader
        eyebrow="Load filings"
        title="Check your own filings JSON"
        description="The file is read in your browser and never uploaded. It must be a JSON object with a company name and a filings array, in the same shape as the sample."
      />
      <div className="flex flex-col gap-4 px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button type="button" onClick={() => inputRef.current?.click()} disabled={isLoading} className="btn-primary">
            {isLoading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Upload aria-hidden="true" className="size-4" />}
            {isLoading ? 'Reading file...' : 'Choose JSON file'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleChange}
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
          />
          {!dataset.isSample ? (
            <button type="button" onClick={onRemoveUpload} className="btn-secondary">
              <RotateCcw aria-hidden="true" className="size-4" />
              Return to sample data
            </button>
          ) : null}
        </div>

        {loadState.status === 'error' ? (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-critical-100 bg-critical-50 px-4 py-3 text-sm text-critical-700">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p className="min-w-0 flex-1 break-words">{loadState.message}</p>
            <button type="button" onClick={onClearMessage} className="shrink-0 text-xs font-semibold underline underline-offset-2">
              Dismiss
            </button>
          </div>
        ) : null}
        {loadState.status === 'loaded' ? (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-positive-100 bg-positive-50 px-4 py-3 text-sm text-positive-700">
            <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p className="min-w-0 flex-1 break-words">{loadState.message}</p>
          </div>
        ) : null}
        {loadState.status === 'loading' ? <LoadingState message={loadState.message} /> : null}

        <p className="flex items-center gap-2 text-xs text-navy-400">
          <FileJson aria-hidden="true" className="size-3.5" />
          Active dataset: {dataset.label}
        </p>
      </div>
    </Card>
  );
}

export default function DataQualityPage({ model, dataset, loadState, clearLoadState, onLoadFile, onRemoveUpload }) {
  const [severityFilter, setSeverityFilter] = useState('all');
  const counts = model.issueCounts;

  const visibleIssues = useMemo(
    () => model.issues.filter((issue) => severityFilter === 'all' || issue.severity === severityFilter),
    [model.issues, severityFilter],
  );

  // One entry per check type, using the rule text that ran on this extract (so the list cannot drift from the code).
  const rulesUsed = useMemo(() => {
    const seen = new Map();
    for (const issue of model.issues) {
      if (!seen.has(issue.code)) {
        seen.set(issue.code, { title: CHECK_NAMES[issue.code] ?? issue.code, rule: issue.detectionRule });
      }
    }
    return [...seen.values()];
  }, [model.issues]);

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Data quality</p>
        <h2 className="mt-1 text-xl font-bold">Issues to verify</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-navy-600">
          Each item is a potential anomaly with the rule that raised it and the check to run. None of them is treated as
          proven misconduct, and the filings alone cannot show which explanation is right.
        </p>
      </div>

      <UploadPanel
        dataset={dataset}
        loadState={loadState}
        onLoadFile={onLoadFile}
        onRemoveUpload={onRemoveUpload}
        onClearMessage={clearLoadState}
      />

      <Card>
        <CardHeader
          eyebrow="Issue list"
          title={`${counts.total} item${counts.total === 1 ? '' : 's'} detected`}
          description="Filter by severity. Expand an issue to see its explanation, rule and verification step."
        />
        <div className="space-y-5 px-5 py-5 sm:px-6">
          <div role="group" aria-label="Filter issues by severity" className="flex flex-wrap gap-2">
            {FILTERS.map((filter) => {
              const count = filter.id === 'all' ? counts.total : counts[filter.id];
              const active = severityFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSeverityFilter(filter.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                    active ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-200 bg-white text-navy-700 hover:bg-slate-50'
                  }`}
                >
                  {filter.label}
                  <span className={`rounded-full px-1.5 text-xs tabular ${active ? 'bg-white/20' : 'bg-slate-100 text-navy-600'}`}>{count}</span>
                </button>
              );
            })}
          </div>

          {visibleIssues.length === 0 ? (
            <EmptyState
              title={counts.total === 0 ? 'No issues detected' : 'No issues at this severity'}
              message={counts.total === 0 ? 'The validation checks found nothing to verify in this extract.' : 'Choose All to see every item.'}
            />
          ) : (
            <div className="space-y-3">
              {visibleIssues.map((issue, position) => (
                <IssueCard key={issue.id} issue={issue} defaultOpen={issue.severity === SEVERITY.CRITICAL && position === 0} />
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          eyebrow="Checks"
          title="Detection rules applied"
          description="Each rule is listed once, from the checks that ran on this extract."
        />
        <ul className="divide-y divide-slate-100 px-5 sm:px-6">
          {rulesUsed.map((item) => (
            <li key={item.title} className="py-3.5">
              <p className="text-sm font-semibold text-navy-900">{item.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-navy-600">{item.rule}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
