const TONES = {
  neutral: 'bg-slate-100 text-navy-700 ring-slate-200',
  accent: 'bg-accent-50 text-accent-700 ring-accent-100',
  positive: 'bg-positive-50 text-positive-700 ring-positive-100',
  warning: 'bg-warning-50 text-warning-700 ring-warning-100',
  critical: 'bg-critical-50 text-critical-700 ring-critical-100',
  muted: 'bg-white text-navy-400 ring-slate-200',
};

export default function Badge({ tone = 'neutral', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONES[tone] ?? TONES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

/** Maps a tone name from the processing layer ("positive", "warning", ...) onto a badge tone. */
export const SEVERITY_TONE = {
  critical: 'critical',
  high: 'critical',
  medium: 'warning',
  informational: 'neutral',
};
