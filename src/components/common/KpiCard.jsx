import Card from './Card.jsx';

const VALUE_TONES = {
  default: 'text-navy-900',
  positive: 'text-positive-700',
  warning: 'text-warning-700',
  critical: 'text-critical-700',
};

/**
 * KPI tile. `value` should already be formatted; `missing` renders the label as a gap instead of a zero.
 */
export default function KpiCard({ label, value, hint, icon: Icon, tone = 'default', missing = false }) {
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-navy-600">{label}</p>
        {Icon ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-navy-600">
            <Icon aria-hidden="true" className="size-4" />
          </span>
        ) : null}
      </div>
      <p
        className={`font-heading text-2xl font-extrabold tabular leading-tight sm:text-[26px] ${
          missing ? 'text-navy-400' : VALUE_TONES[tone] ?? VALUE_TONES.default
        }`}
      >
        {value}
      </p>
      {hint ? <p className="text-xs leading-relaxed text-navy-400">{hint}</p> : null}
    </Card>
  );
}
