import { Menu, RefreshCw, Search } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';
import type { NavSection } from '../types/data';

export function TopBar({
  activeSection,
  onOpenMobileMenu,
  onOpenSearch,
  onRefresh,
  refreshing,
}: {
  activeSection: NavSection;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const current = NAV_ITEMS.find((i) => i.id === activeSection);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-950/95">
      {/* Left: mobile menu + breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Abrir menú"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 items-center gap-2 text-sm whitespace-nowrap">
          <span className="hidden text-slate-400 sm:inline dark:text-slate-500">ArgentinaDatos</span>
          <span className="hidden text-slate-300 sm:inline dark:text-slate-700">/</span>
          <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
            {current?.label ?? 'Resumen'}
          </span>
        </div>
      </div>

      {/* Right: global search trigger + refresh */}
      <div className="flex shrink-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-700 sm:w-64 md:w-72 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200"
          aria-label="Abrir buscador global"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden flex-1 truncate text-left sm:inline">Buscar datos…</span>
          <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-400 sm:inline dark:border-slate-700 dark:bg-slate-800">
            ⌘K
          </kbd>
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          title="Actualizar datos"
          aria-label="Actualizar datos"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </header>
  );
}
