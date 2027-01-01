import { TriangleAlert } from 'lucide-react';

/** Shown in place of a page when data cannot be processed. Never throws; always offers a way out. */
export default function ErrorPanel({ title, message, action }) {
  return (
    <div role="alert" className="card mx-auto mt-10 flex max-w-xl flex-col gap-4 border-critical-100 p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-critical-50 text-critical-600">
          <TriangleAlert aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="mt-1 break-words text-sm leading-relaxed text-navy-600">{message}</p>
        </div>
      </div>
      {action ? (
        <div>
          <button type="button" onClick={action.onClick} className="btn-primary">
            {action.label}
          </button>
        </div>
      ) : null}
    </div>
  );
}
