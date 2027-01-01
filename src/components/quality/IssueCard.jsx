import { useId, useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import Badge, { SEVERITY_TONE } from '../common/Badge.jsx';
import { SEVERITY_LABEL } from '../../processing/validation.js';

const ACCENT = {
  critical: 'bg-critical-600',
  high: 'bg-critical-600',
  medium: 'bg-warning-600',
  informational: 'bg-navy-400',
};

/**
 * One issue with a collapsible body. The collapsed row still shows severity, title and source filings,
 * so the list can be scanned without opening every item.
 */
export default function IssueCard({ issue, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex">
        <span aria-hidden="true" className={`w-1 shrink-0 ${ACCENT[issue.severity] ?? ACCENT.informational}`} />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls={panelId}
            className="flex w-full items-start gap-3 px-4 py-4 text-left hover:bg-slate-50/70 sm:px-5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={SEVERITY_TONE[issue.severity]}>{SEVERITY_LABEL[issue.severity]}</Badge>
                <span className="text-xs font-semibold tabular text-navy-400">{issue.id}</span>
              </div>
              <p className="mt-1.5 font-semibold leading-snug text-navy-900">{issue.title}</p>
              {issue.sourceIds.length > 0 ? (
                <p className="mt-1 text-xs text-navy-400">
                  Filings: <span className="font-medium tabular text-navy-600">{issue.sourceIds.join(', ')}</span>
                </p>
              ) : null}
            </div>
            <ChevronDown
              aria-hidden="true"
              className={`mt-1 size-5 shrink-0 text-navy-400 transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>

          {open ? (
            <div id={panelId} className="space-y-4 border-t border-slate-100 px-4 py-4 text-sm sm:px-5">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-navy-400">What we found</h3>
                <p className="mt-1.5 leading-relaxed text-navy-800">{issue.explanation}</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-navy-400">Detection rule</h3>
                  <p className="mt-1.5 leading-relaxed text-navy-700">{issue.detectionRule}</p>
                </div>
                <div className="rounded-xl bg-accent-50/60 p-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-accent-700">Recommended verification</h3>
                  <p className="mt-1.5 leading-relaxed text-navy-700">{issue.verificationAction}</p>
                </div>
              </div>
              {issue.sourceIds.length > 0 ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-navy-400">Source filing IDs</h3>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {issue.sourceIds.map((id) => (
                      <li key={id} className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold tabular text-navy-700">
                        {id}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <p className="flex items-start gap-2 text-xs leading-relaxed text-navy-400">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                This is a potential anomaly that needs checking against source documents. It is not a finding of misconduct.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
