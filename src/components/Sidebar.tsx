import {
  CalendarDays,
  Code2,
  DollarSign,
  FolderGit2,
  Landmark,
  LayoutDashboard,
  Moon,
  PiggyBank,
  Scale,
  Sun,
  TrendingUp,
  UserSearch,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/data';

export const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Resumen', icon: LayoutDashboard },
  { id: 'cotizaciones', label: 'Dólares y Monedas', icon: DollarSign },
  { id: 'economia', label: 'Inflación e Índices', icon: TrendingUp },
  { id: 'finanzas', label: 'Tasas y FCI', icon: PiggyBank },
  { id: 'transparencia', label: 'Transparencia (BCRA)', icon: Scale },
  { id: 'congreso', label: 'Congreso', icon: Landmark },
  { id: 'calendario', label: 'Feriados y Eventos', icon: CalendarDays },
  { id: 'personas', label: 'Consulta CUIT (BCRA)', icon: UserSearch },
  { id: 'api', label: 'APIs (apidocs.ar)', icon: Code2 },
  { id: 'ecosistema', label: 'Repositorios', icon: FolderGit2 },
];

export function Sidebar({
  active,
  onSelect,
  mobileOpen,
  onCloseMobile,
  darkMode,
  onToggleTheme,
}: {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
}) {
  const handleSelect = (id: NavSection) => {
    onSelect(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 17l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
            ArgentinaDatos
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Cerrar menú"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Secciones principales">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                isActive
                  ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom utilities */}
      <div className="shrink-0 space-y-3 border-t border-slate-200 px-4 py-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span>{darkMode ? 'Modo claro' : 'Modo oscuro'}</span>
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <p className="px-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Basado en{' '}
          <a
            href="https://github.com/enzonotario/dashboard.argentinadatos.com"
            target="_blank"
            rel="noreferrer"
            className="underline decoration-slate-300 underline-offset-2 hover:text-slate-800 dark:decoration-slate-600 dark:hover:text-slate-200"
          >
            dashboard.argentinadatos.com
          </a>
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 lg:block dark:border-slate-800">
        {navContent}
      </aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de navegación">
          <div className="fixed inset-0 bg-slate-950/45" onClick={onCloseMobile} />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-200 shadow-xl dark:border-slate-800">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
