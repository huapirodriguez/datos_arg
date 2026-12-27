import { useCallback, useEffect, useState } from 'react';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import type {
  ApiTab,
  CongresoTab,
  CotizacionesTab,
  FinanzasTab,
  NavSection,
  OverviewResponse,
  SearchResultItem,
} from './types/data';
import { ApiCatalogView } from './views/ApiCatalogView';
import { CalendarioView } from './views/CalendarioView';
import { CongresoView } from './views/CongresoView';
import { CotizacionesView } from './views/CotizacionesView';
import { EconomiaView } from './views/EconomiaView';
import { EcosystemView } from './views/EcosystemView';
import { FinanzasView } from './views/FinanzasView';
import { OverviewView } from './views/OverviewView';
import { PersonasView } from './views/PersonasView';
import { TransparenciaView } from './views/TransparenciaView';

const THEME_STORAGE_KEY = 'argentinadatos_theme';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [section, setSection] = useState<NavSection>('overview');
  const [cotizacionesTab, setCotizacionesTab] = useState<CotizacionesTab>('argentina');
  const [finanzasTab, setFinanzasTab] = useState<FinanzasTab>('plazoFijo');
  const [congresoTab, setCongresoTab] = useState<CongresoTab>('diputados');
  const [apiTab, setApiTab] = useState<ApiTab>('apidocs');
  const [queryHint, setQueryHint] = useState<string>('');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInitialQuery, setSearchInitialQuery] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await fetch('/api/overview');
      if (!res.ok) throw new Error('Error al cargar el resumen.');
      setOverview((await res.json()) as OverviewResponse);
    } catch {
      setOverviewError('No pudimos conectarnos con los datos públicos de ArgentinaDatos.');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview, refreshToken]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchInitialQuery('');
        setSearchOpen((prev) => !prev);
      } else if (
        e.key === '/' &&
        !searchOpen &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        setSearchInitialQuery('');
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const handleNavigate = (target: NavSection, subTab?: string, hint = '') => {
    setSection(target);
    setQueryHint(hint);
    if (target === 'cotizaciones' && (subTab === 'argentina' || subTab === 'regional')) {
      setCotizacionesTab(subTab);
    } else if (target === 'cotizaciones' && !subTab) {
      setCotizacionesTab('argentina');
    }
    if (target === 'finanzas' && subTab) {
      setFinanzasTab(subTab as FinanzasTab);
    }
    if (target === 'congreso' && subTab) {
      setCongresoTab(subTab as CongresoTab);
    }
    if (target === 'api' && (subTab === 'apidocs' || subTab === 'argentinadatos')) {
      setApiTab(subTab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchSelect = (item: SearchResultItem) => {
    handleNavigate(item.section, item.subTab, item.queryHint ?? '');
  };

  const handleRefresh = () => {
    setRefreshToken((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        active={section}
        onSelect={(next) => handleNavigate(next)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
      />

      <div className="lg:pl-64">
        <TopBar
          activeSection={section}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSearch={() => {
            setSearchInitialQuery('');
            setSearchOpen(true);
          }}
          onRefresh={handleRefresh}
          refreshing={overviewLoading}
        />

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {section === 'overview' && (
            <OverviewView
              data={overview}
              loading={overviewLoading}
              error={overviewError}
              onRetry={loadOverview}
              onNavigate={handleNavigate}
              onOpenSearch={(q = '') => {
                setSearchInitialQuery(q);
                setSearchOpen(true);
              }}
              darkMode={darkMode}
            />
          )}

          {section === 'cotizaciones' && (
            <CotizacionesView
              initialTab={cotizacionesTab}
              initialQuery={queryHint}
              refreshToken={refreshToken}
              darkMode={darkMode}
            />
          )}

          {section === 'economia' && (
            <EconomiaView refreshToken={refreshToken} darkMode={darkMode} />
          )}

          {section === 'finanzas' && (
            <FinanzasView
              initialTab={finanzasTab}
              initialQuery={queryHint}
              refreshToken={refreshToken}
              darkMode={darkMode}
            />
          )}

          {section === 'congreso' && (
            <CongresoView
              initialTab={congresoTab}
              initialQuery={queryHint}
              refreshToken={refreshToken}
              darkMode={darkMode}
            />
          )}

          {section === 'calendario' && (
            <CalendarioView initialQuery={queryHint} refreshToken={refreshToken} />
          )}

          {section === 'personas' && (
            <PersonasView initialCuit={queryHint} darkMode={darkMode} />
          )}

          {section === 'transparencia' && (
            <TransparenciaView refreshToken={refreshToken} />
          )}

          {section === 'api' && (
            <ApiCatalogView initialTab={apiTab} initialQuery={queryHint} />
          )}

          {section === 'ecosistema' && (
            <EcosystemView onNavigate={handleNavigate} refreshToken={refreshToken} />
          )}
        </main>
      </div>

      <GlobalSearchModal
        open={searchOpen}
        initialQuery={searchInitialQuery}
        onClose={() => setSearchOpen(false)}
        onSelectResult={handleSearchSelect}
      />
    </div>
  );
}
