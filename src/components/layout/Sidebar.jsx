import { ChevronDown } from 'lucide-react';
import FileSureMark from '../common/FileSureMark.jsx';

/**
 * Navigation and company selector. Used both as the fixed desktop sidebar and inside the mobile drawer.
 */
export default function Sidebar({ routes, activeRoute, onNavigate, datasets, activeDatasetId, onSelectDataset, onClose }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <FileSureMark />
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-navy-600 hover:bg-slate-100"
          >
            Close
          </button>
        ) : null}
      </div>

      <div className="px-4 pb-4">
        <label htmlFor="company-select" className="eyebrow mb-1.5 block px-1">
          Company
        </label>
        <div className="relative">
          <select
            id="company-select"
            value={activeDatasetId}
            onChange={(event) => onSelectDataset(event.target.value)}
            className="field w-full appearance-none pr-9"
          >
            {datasets.map((dataset) => (
              <option key={dataset.id} value={dataset.id}>
                {dataset.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-navy-400"
          />
        </div>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-1 px-3">
        {routes.map((route) => {
          const Icon = route.icon;
          const isActive = route.id === activeRoute;
          return (
            <button
              key={route.id}
              type="button"
              onClick={() => onNavigate(route.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                isActive
                  ? 'bg-accent-50 text-accent-700 shadow-[inset_0_0_0_1px_rgba(124,58,237,0.12)]'
                  : 'text-navy-600 hover:bg-slate-100 hover:text-navy-900'
              }`}
            >
              <Icon aria-hidden="true" className="size-[18px] shrink-0" />
              <span className="truncate">{route.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="m-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-navy-600">
        <p className="font-semibold text-navy-800">Fictional sample data</p>
        <p className="mt-1">
          The company and every figure in this app are invented for the FileSure take-home assignment.
        </p>
      </div>
    </div>
  );
}
