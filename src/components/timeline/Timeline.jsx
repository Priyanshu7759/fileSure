import { Banknote, Flag, TriangleAlert, Users } from 'lucide-react';
import { TIMELINE_TYPES } from '../../processing/timeline.js';
import { formatIsoDate } from '../../utils/format.js';
import Badge from '../common/Badge.jsx';
import { EmptyState } from '../common/StatesPanel.jsx';

const MARKERS = {
  [TIMELINE_TYPES.MILESTONE]: { icon: Flag, label: 'Milestone', classes: 'bg-navy-900 text-white', tone: 'neutral' },
  [TIMELINE_TYPES.FINANCIAL]: { icon: Banknote, label: 'Financial', classes: 'bg-accent-600 text-white', tone: 'accent' },
  [TIMELINE_TYPES.MANAGEMENT]: { icon: Users, label: 'Management', classes: 'bg-sky-600 text-white', tone: 'neutral' },
  [TIMELINE_TYPES.WARNING]: { icon: TriangleAlert, label: 'Warning', classes: 'bg-warning-600 text-white', tone: 'warning' },
};

export function TimelineLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-navy-600" aria-label="Timeline marker key">
      {Object.values(MARKERS).map((marker) => (
        <li key={marker.label} className="flex items-center gap-1.5">
          <span className={`flex size-4 items-center justify-center rounded-full ${marker.classes}`}>
            <marker.icon aria-hidden="true" className="size-2.5" />
          </span>
          {marker.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Vertical chronological timeline. Each event cites its filing IDs and uses a marker for its type.
 * @param {{ events: object[], compact?: boolean }} props
 */
export default function Timeline({ events, compact = false }) {
  if (events.length === 0) {
    return <EmptyState title="No dated events" message="Filings with valid dates appear here in order." />;
  }

  return (
    <ol className="relative">
      {events.map((event, index) => {
        const marker = MARKERS[event.type] ?? MARKERS[TIMELINE_TYPES.MILESTONE];
        const Icon = marker.icon;
        const isLast = index === events.length - 1;
        return (
          <li key={event.key} className="relative flex gap-4 pb-5 last:pb-0">
            {!isLast ? (
              <span aria-hidden="true" className="absolute left-[15px] top-8 bottom-0 w-px bg-slate-200" />
            ) : null}
            <span className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${marker.classes}`}>
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <time dateTime={event.iso} className="text-xs font-semibold tabular text-navy-400">
                  {formatIsoDate(event.iso)}
                </time>
                <Badge tone={marker.tone}>{marker.label}</Badge>
                {event.flagged ? <Badge tone="warning">Needs verification</Badge> : null}
              </div>
              <p className="mt-1 font-semibold text-navy-900">{event.title}</p>
              {!compact ? <p className="mt-0.5 text-sm leading-relaxed text-navy-600">{event.detail}</p> : null}
              {event.sourceIds.length > 0 ? (
                <p className="mt-1.5 text-xs text-navy-400">
                  Source: <span className="font-medium tabular text-navy-600">{event.sourceIds.join(', ')}</span>
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
