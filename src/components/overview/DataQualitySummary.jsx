import { ChevronRight, ShieldCheck } from 'lucide-react';
import Badge, { SEVERITY_TONE } from '../common/Badge.jsx';
import Card, { CardHeader } from '../common/Card.jsx';
import { SEVERITY, SEVERITY_LABEL } from '../../processing/validation.js';

const SEVERITY_STYLES = {
  [SEVERITY.CRITICAL]: 'border-critical-100 bg-critical-50/50',
  [SEVERITY.HIGH]: 'border-critical-100 bg-critical-50/40',
  [SEVERITY.MEDIUM]: 'border-warning-100 bg-warning-50/50',
  [SEVERITY.INFO]: 'border-slate-200 bg-slate-50',
};

/** Prominent summary of detected issues on the overview. Links through to the full issue list. */
export default function DataQualitySummary({ issues, counts, onOpen }) {
  const attention = issues.filter((issue) => issue.severity !== SEVERITY.INFO).slice(0, 4);

  return (
    <Card>
      <CardHeader
        eyebrow="Data quality"
        title={`${counts.total} items detected`}
        description="Potential anomalies to verify against source documents. These are not findings of misconduct."
        action={
          <button type="button" onClick={onOpen} className="btn-secondary">
            Open issue list
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        }
      />
      <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-4">
        {[SEVERITY.CRITICAL, SEVERITY.HIGH, SEVERITY.MEDIUM, SEVERITY.INFO].map((severity) => (
          <div key={severity} className="bg-white px-5 py-4">
            <p className="text-xs font-medium text-navy-600">{SEVERITY_LABEL[severity]}</p>
            <p className="mt-1 font-heading text-2xl font-extrabold tabular">{counts[severity]}</p>
          </div>
        ))}
      </div>

      {attention.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-5 text-sm text-navy-600 sm:px-6">
          <ShieldCheck aria-hidden="true" className="size-5 text-positive-600" />
          No critical, high or medium items were detected.
        </div>
      ) : (
        <ul className="space-y-2.5 p-5 sm:p-6">
          {attention.map((issue) => (
            <li
              key={issue.id}
              className={`flex flex-col gap-2 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${SEVERITY_STYLES[issue.severity]}`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={SEVERITY_TONE[issue.severity]}>{SEVERITY_LABEL[issue.severity]}</Badge>
                  <span className="text-xs tabular text-navy-400">{issue.id}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-navy-900">{issue.title}</p>
              </div>
              <p className="shrink-0 text-xs tabular text-navy-600">{issue.sourceIds.join(', ')}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
