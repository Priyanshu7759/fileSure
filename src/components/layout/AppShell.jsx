import { useEffect } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar.jsx';
import FileSureMark from '../common/FileSureMark.jsx';
import { findRoute } from './navigation.js';

/**
 * Responsive frame: fixed sidebar on large screens, a drawer on small screens.
 * The drawer closes on Escape, on backdrop click and after navigation.
 */
export default function AppShell({
  routes,
  activeRoute,
  onNavigate,
  datasets,
  activeDatasetId,
  onSelectDataset,
  drawerOpen,
  onDrawerChange,
  header,
  children,
}) {
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') onDrawerChange(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [drawerOpen, onDrawerChange]);

  const current = findRoute(activeRoute);
  const sidebarProps = {
    routes,
    activeRoute,
    onNavigate,
    datasets,
    activeDatasetId,
    onSelectDataset,
  };

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-slate-200 bg-white lg:block">
        <Sidebar {...sidebarProps} />
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => onDrawerChange(false)}
            className="absolute inset-0 bg-navy-950/40 backdrop-blur-[1px]"
          />
          <aside className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] overflow-y-auto border-r border-slate-200 bg-white shadow-xl">
            <Sidebar {...sidebarProps} onClose={() => onDrawerChange(false)} onNavigate={(id) => {
              onNavigate(id);
              onDrawerChange(false);
            }} />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-72">
        <div className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => onDrawerChange(true)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            className="flex size-9 items-center justify-center rounded-lg text-navy-800 hover:bg-slate-100"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <FileSureMark />
          <span className="ml-auto truncate text-xs font-medium text-navy-600">{current.label}</span>
        </div>

        <main id="main" className="mx-auto w-full max-w-[1280px] min-w-0 px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-8">
          {header}
          <div className="mt-6 min-w-0">{children}</div>
        </main>
      </div>
    </div>
  );
}
