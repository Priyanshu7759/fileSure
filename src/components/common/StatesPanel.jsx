import { Inbox, Loader2 } from 'lucide-react';

export function EmptyState({ title, message }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
      <Inbox aria-hidden="true" className="size-6 text-navy-400" />
      <p className="font-semibold text-navy-800">{title}</p>
      {message ? <p className="max-w-md text-sm text-navy-600">{message}</p> : null}
    </div>
  );
}

export function LoadingState({ message = 'Loading...' }) {
  return (
    <div role="status" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-navy-600">
      <Loader2 aria-hidden="true" className="size-4 animate-spin text-accent-600" />
      {message}
    </div>
  );
}
