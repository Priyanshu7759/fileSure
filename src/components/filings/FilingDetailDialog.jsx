import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { describeFiling } from '../../processing/normalize.js';
import { formatIsoDate, formatLakh } from '../../utils/format.js';
import Badge, { SEVERITY_TONE } from '../common/Badge.jsx';
import { SEVERITY_LABEL } from '../../processing/validation.js';

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-navy-400">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-navy-900">{children}</dd>
    </div>
  );
}

/**
 * Detail view for one filing. The original record is shown verbatim so the source is never hidden
 * behind the normalised values.
 */
export default function FilingDetailDialog({ record, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (record && !dialog.open) dialog.showModal();
    if (!record && dialog.open) dialog.close();
    return undefined;
  }, [record]);

  if (!record) return null;

  const raw = record.raw;
  const hasRaw = raw !== null && raw !== undefined;
  const statusTone = record.status?.tone ?? 'neutral';

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="filing-dialog-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-navy-950/40"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="eyebrow">Filing {record.id ?? `at position ${record.index + 1}`}</p>
            <h2 id="filing-dialog-title" className="mt-1 text-lg font-bold">
              {record.form ?? 'Unrecognised filing'}
            </h2>
            <div className="mt-2">
              <Badge tone={statusTone}>{record.status?.label ?? 'Recorded'}</Badge>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close filing details"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-navy-600 hover:bg-slate-100"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Filed date">
              {record.filedIso ? formatIsoDate(record.filedIso) : 'Missing or invalid'}
              {record.filedRaw ? (
                <span className="block text-xs font-normal text-navy-400">
                  Recorded as "{String(record.filedRaw)}"{record.dateFormat ? ` (${record.dateFormat})` : ''}
                </span>
              ) : null}
            </Field>
            <Field label="Financial year">{record.financialYear ?? (record.isAccounts ? 'Missing' : 'Not applicable')}</Field>
            <Field label="Summary">{describeFiling(record)}</Field>
            {record.isAccounts ? (
              <Field label="Reported unit">{record.unit ?? 'Missing'}</Field>
            ) : null}
            {record.isAccounts && record.valuesUsable ? (
              <>
                <Field label="Revenue (normalised)">{formatLakh(record.revenueLakh)}</Field>
                <Field label="Profit / (loss) (normalised)">{formatLakh(record.profitLakh)}</Field>
              </>
            ) : null}
            {record.note ? <Field label="Note on filing">{record.note}</Field> : null}
            <Field label="Counted in calculations">{record.usedInTrend ? 'Yes' : 'No'}</Field>
          </dl>

          {record.excluded && record.exclusionReason ? (
            <p className="rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-700">
              Excluded: {record.exclusionReason}.
            </p>
          ) : null}

          {record.findings.length > 0 ? (
            <div>
              <h3 className="text-sm font-bold">Checks on this filing</h3>
              <ul className="mt-2 space-y-2.5">
                {record.findings.map((finding) => (
                  <li key={`${finding.code}-${finding.title}`} className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={SEVERITY_TONE[finding.severity]}>{SEVERITY_LABEL[finding.severity]}</Badge>
                      <span className="text-sm font-semibold">{finding.title}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-navy-600">Rule: {finding.detectionRule}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-navy-600">No validation issues were raised for this filing.</p>
          )}

          <div>
            <h3 className="text-sm font-bold">Original record (unchanged)</h3>
            <p className="mt-1 text-xs text-navy-400">This is exactly the object from the source file.</p>
            <pre className="mt-2 max-h-64 overflow-auto rounded-xl bg-navy-950 p-4 text-xs leading-relaxed text-slate-100">
              {hasRaw ? JSON.stringify(raw, null, 2) : 'The entry is not a valid filing object. Original value could not be shown.'}
            </pre>
          </div>
        </div>
      </div>
    </dialog>
  );
}
