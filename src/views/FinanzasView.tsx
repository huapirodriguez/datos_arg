import { Download, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltipBox, EmptyState, ErrorState, LoadingRows, SectionIntro } from '../components/States';
import {
  capitalize,
  downloadCSV,
  formatARS,
  formatCompactARS,
  formatDateES,
  formatNumber,
  formatPercent,
  formatShortDate,
  getInitials,
  normalizeText,
  safeTitleFromAllCaps,
} from '../lib/format';
import type {
  FciCategoria,
  FciFondo,
  FinanzasTab,
  IndexPoint,
  PlazoFijoBanco,
  RendimientoEntidad,
} from '../types/data';

const FCI_CATEGORIES: Array<{ id: FciCategoria; label: string }> = [
  { id: 'mercadoDinero', label: 'Mercado de dinero' },
  { id: 'rentaFija', label: 'Renta fija' },
  { id: 'rentaVariable', label: 'Renta variable' },
  { id: 'rentaMixta', label: 'Renta mixta' },
];

function BankLogo({ name, src }: { name: string; src: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {getInitials(name)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-8 w-8 shrink-0 rounded-lg border border-slate-100 bg-white object-contain p-0.5 dark:border-slate-700"
    />
  );
}

export function FinanzasView({
  initialTab = 'plazoFijo',
  initialQuery = '',
  refreshToken,
  darkMode,
}: {
  initialTab?: FinanzasTab;
  initialQuery?: string;
  refreshToken: number;
  darkMode: boolean;
}) {
  const [tab, setTab] = useState<FinanzasTab>(initialTab);

  // Plazo Fijo state
  const [bancos, setBancos] = useState<PlazoFijoBanco[]>([]);
  const [depositos, setDepositos] = useState<IndexPoint[]>([]);
  const [pfLoading, setPfLoading] = useState(true);
  const [pfError, setPfError] = useState<string | null>(null);
  const [pfSearch, setPfSearch] = useState(initialTab === 'plazoFijo' ? initialQuery : '');
  const [pfSort, setPfSort] = useState<'clientes' | 'noClientes' | 'nombre'>('clientes');
  const [simAmount, setSimAmount] = useState('1000000');
  const [simDays, setSimDays] = useState('30');

  // Rendimientos state
  const [rendimientos, setRendimientos] = useState<RendimientoEntidad[]>([]);
  const [rendLoading, setRendLoading] = useState(false);
  const [rendError, setRendError] = useState<string | null>(null);
  const [rendSearch, setRendSearch] = useState(initialTab === 'rendimientos' ? initialQuery : '');
  const [rendCurrency, setRendCurrency] = useState('ARS');

  // FCI state
  const [fciCat, setFciCat] = useState<FciCategoria>('mercadoDinero');
  const [fciItems, setFciItems] = useState<FciFondo[]>([]);
  const [fciTotal, setFciTotal] = useState(0);
  const [fciTotalPatrimonio, setFciTotalPatrimonio] = useState(0);
  const [fciLoading, setFciLoading] = useState(false);
  const [fciError, setFciError] = useState<string | null>(null);
  const [fciSearch, setFciSearch] = useState(initialTab === 'fci' ? initialQuery : '');
  const [fciSort, setFciSort] = useState<'patrimonio' | 'nombre' | 'vcp'>('patrimonio');

  useEffect(() => {
    setTab(initialTab);
    if (initialQuery) {
      if (initialTab === 'plazoFijo') setPfSearch(initialQuery);
      if (initialTab === 'rendimientos') setRendSearch(initialQuery);
      if (initialTab === 'fci') setFciSearch(initialQuery);
    }
  }, [initialTab, initialQuery]);

  // Fetch Plazo Fijo & Depositos
  useEffect(() => {
    const loadPf = async () => {
      setPfLoading(true);
      setPfError(null);
      try {
        const res = await fetch('/api/finanzas/plazo-fijo');
        if (!res.ok) throw new Error('Error');
        const json = (await res.json()) as { bancos: PlazoFijoBanco[]; depositos30Dias: IndexPoint[] };
        setBancos(json.bancos);
        setDepositos(json.depositos30Dias);
      } catch {
        setPfError('No se pudieron obtener las tasas de plazo fijo.');
      } finally {
        setPfLoading(false);
      }
    };
    loadPf();
  }, [refreshToken]);

  // Fetch Rendimientos when tab opened
  useEffect(() => {
    if (tab !== 'rendimientos' && rendimientos.length > 0) return;
    if (tab !== 'rendimientos') return;
    const loadRend = async () => {
      setRendLoading(true);
      setRendError(null);
      try {
        const res = await fetch('/api/finanzas/rendimientos');
        if (!res.ok) throw new Error('Error');
        const json = (await res.json()) as { entidades: RendimientoEntidad[] };
        setRendimientos(json.entidades);
      } catch {
        setRendError('No se pudieron obtener los rendimientos de billeteras.');
      } finally {
        setRendLoading(false);
      }
    };
    loadRend();
  }, [tab, refreshToken]);

  // Fetch FCI
  useEffect(() => {
    if (tab !== 'fci') return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setFciLoading(true);
      setFciError(null);
      try {
        const params = new URLSearchParams({
          categoria: fciCat,
          q: fciSearch,
          sort: fciSort,
          dir: fciSort === 'nombre' ? 'asc' : 'desc',
          limit: '150',
        });
        const res = await fetch(`/api/finanzas/fci?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Error');
        const json = (await res.json()) as {
          items: FciFondo[];
          filteredCount: number;
          totalPatrimonio: number;
        };
        setFciItems(json.items);
        setFciTotal(json.filteredCount);
        setFciTotalPatrimonio(json.totalPatrimonio);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setFciError('No se pudieron cargar los Fondos Comunes de Inversión.');
        }
      } finally {
        setFciLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tab, fciCat, fciSearch, fciSort, refreshToken]);

  const filteredBancos = useMemo(() => {
    const q = normalizeText(pfSearch);
    const list = q ? bancos.filter((b) => normalizeText(b.entidad).includes(q)) : bancos;
    return [...list].sort((a, b) => {
      if (pfSort === 'nombre') return a.entidad.localeCompare(b.entidad, 'es');
      if (pfSort === 'noClientes') return (b.tnaNoClientes || 0) - (a.tnaNoClientes || 0);
      return (b.tnaClientes || 0) - (a.tnaClientes || 0);
    });
  }, [bancos, pfSearch, pfSort]);

  const parsedSimAmount = Math.max(Number(simAmount) || 0, 0);
  const parsedSimDays = Math.min(Math.max(Number(simDays) || 30, 1), 3650);

  const availableCurrencies = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of rendimientos) {
      for (const r of e.rendimientos) {
        counts.set(r.moneda, (counts.get(r.moneda) ?? 0) + 1);
      }
    }
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([c]) => c);
    return sorted;
  }, [rendimientos]);

  const flattenedRendimientos = useMemo(() => {
    const q = normalizeText(rendSearch);
    const rows: Array<{
      entidad: string;
      moneda: string;
      apy: number;
      fecha: string;
      bonusValue?: number;
      bonusThreshold?: number | null;
      retiroUsdBancario: boolean;
    }> = [];
    for (const e of rendimientos) {
      for (const r of e.rendimientos) {
        if (rendCurrency !== 'ALL' && r.moneda !== rendCurrency) continue;
        if (q && !normalizeText(`${e.entidad} ${r.moneda}`).includes(q)) continue;
        rows.push({
          entidad: e.entidad,
          moneda: r.moneda,
          apy: r.apy,
          fecha: r.fecha,
          bonusValue: r.bonusValue,
          bonusThreshold: r.bonusThreshold,
          retiroUsdBancario: e.retiroUsdBancario,
        });
      }
    }
    return rows.sort((a, b) => b.apy - a.apy);
  }, [rendimientos, rendCurrency, rendSearch]);

  const handleExportPf = () => {
    downloadCSV(
      'plazo-fijo-bancos.csv',
      ['Entidad', 'TNA Clientes (%)', 'TNA No Clientes (%)', `Ganancia estimada (${parsedSimDays} días)`],
      filteredBancos.map((b) => [
        b.entidad,
        ((b.tnaClientes || 0) * 100).toFixed(2),
        ((b.tnaNoClientes || 0) * 100).toFixed(2),
        Math.round(parsedSimAmount * (b.tnaClientes || 0) * (parsedSimDays / 365)),
      ]),
    );
  };

  const handleExportFci = () => {
    downloadCSV(
      `fci-${fciCat}.csv`,
      ['Fondo', 'Horizonte', 'VCP', 'CCP', 'Patrimonio', 'Fecha'],
      fciItems.map((f) => [f.fondo, f.horizonte, f.vcp, f.ccp, f.patrimonio, f.fecha]),
    );
  };

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';

  return (
    <div className="space-y-6">
      <SectionIntro
        title="Tasas, plazo fijo y FCI"
        subtitle="Comparador de tasas bancarias, simulador, rendimientos de billeteras cripto y Fondos Comunes de Inversión."
      />

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 sm:inline-flex dark:bg-slate-800">
        {[
          { id: 'plazoFijo' as FinanzasTab, label: 'Plazo Fijo' },
          { id: 'rendimientos' as FinanzasTab, label: 'Billeteras y Cripto' },
          { id: 'fci' as FinanzasTab, label: 'FCI' },
          { id: 'depositos' as FinanzasTab, label: 'Depósitos 30 días' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PLAZO FIJO */}
      {tab === 'plazoFijo' && (
        <div className="space-y-5">
          {/* Simulator */}
          <section className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <label htmlFor="pf-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Capital a invertir (ARS)
              </label>
              <input
                id="pf-amount"
                type="number"
                min="0"
                step="10000"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="pf-days" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Plazo en días
              </label>
              <input
                id="pf-days"
                type="number"
                min="1"
                max="3650"
                value={simDays}
                onChange={(e) => setSimDays(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="pf-sort" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Ordenar por
              </label>
              <select
                id="pf-sort"
                value={pfSort}
                onChange={(e) => setPfSort(e.target.value as typeof pfSort)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="clientes">Mayor TNA clientes</option>
                <option value="noClientes">Mayor TNA no clientes</option>
                <option value="nombre">Nombre de banco</option>
              </select>
            </div>
            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={handleExportPf}
                disabled={filteredBancos.length === 0}
                className="inline-flex h-[38px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar CSV
              </button>
            </div>
          </section>

          {pfError && bancos.length === 0 ? (
            <ErrorState message={pfError} />
          ) : (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Entidades bancarias ({filteredBancos.length})
                </p>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={pfSearch}
                    onChange={(e) => setPfSearch(e.target.value)}
                    placeholder="Buscar banco…"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              {pfLoading ? (
                <LoadingRows rows={8} />
              ) : filteredBancos.length === 0 ? (
                <EmptyState
                  title="Sin bancos que coincidan"
                  description="Probá con otro término de búsqueda."
                  actionLabel="Limpiar filtro"
                  onAction={() => setPfSearch('')}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="px-5 py-2.5">Entidad</th>
                        <th className="px-4 py-2.5 text-right">TNA clientes</th>
                        <th className="px-4 py-2.5 text-right">No clientes</th>
                        <th className="px-4 py-2.5 text-right">Ganancia ({parsedSimDays} d)</th>
                        <th className="px-5 py-2.5 text-right">Total al vencer</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredBancos.map((b) => {
                        const gain = parsedSimAmount * (b.tnaClientes || 0) * (parsedSimDays / 365);
                        return (
                          <tr key={b.entidad} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <BankLogo name={b.entidad} src={b.logo} />
                                <span className="font-medium text-slate-900 dark:text-slate-100">
                                  {safeTitleFromAllCaps(b.entidad)}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                              {b.tnaClientes > 0 ? formatPercent(b.tnaClientes * 100, 2) : '—'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                              {b.tnaNoClientes > 0 ? formatPercent(b.tnaNoClientes * 100, 2) : '—'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                              {b.tnaClientes > 0 ? formatARS(gain, 0) : '—'}
                            </td>
                            <td className="px-5 py-3 text-right font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                              {b.tnaClientes > 0 ? formatARS(parsedSimAmount + gain, 0) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 2: RENDIMIENTOS */}
      {tab === 'rendimientos' && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRendCurrency('ALL')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  rendCurrency === 'ALL'
                    ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Todos
              </button>
              {availableCurrencies.slice(0, 10).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setRendCurrency(cur)}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    rendCurrency === cur
                      ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={rendSearch}
                onChange={(e) => setRendSearch(e.target.value)}
                placeholder="Buscar plataforma o activo…"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {rendError ? (
            <ErrorState message={rendError} />
          ) : rendLoading ? (
            <LoadingRows rows={8} />
          ) : flattenedRendimientos.length === 0 ? (
            <EmptyState
              title="Sin rendimientos para ese filtro"
              description="Cambiá el activo seleccionado o limpiá el buscador."
              actionLabel="Ver todos"
              onAction={() => {
                setRendCurrency('ALL');
                setRendSearch('');
              }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-5 py-2.5">Plataforma</th>
                    <th className="px-4 py-2.5">Activo</th>
                    <th className="px-4 py-2.5 text-right">APY / TNA</th>
                    <th className="px-4 py-2.5 text-right">Tope / Bonus</th>
                    <th className="px-5 py-2.5 text-right">Actualizado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {flattenedRendimientos.map((item, idx) => (
                    <tr key={`${item.entidad}-${item.moneda}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {capitalize(item.entidad)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                        {item.moneda}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {formatPercent(item.apy, 2)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500 dark:text-slate-400">
                        {item.bonusValue
                          ? `${formatPercent(item.bonusValue, 1)}${
                              item.bonusThreshold ? ` hasta ${formatARS(item.bonusThreshold, 0)}` : ''
                            }`
                          : '—'}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {formatShortDate(item.fecha)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: FCI */}
      {tab === 'fci' && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {FCI_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFciCat(cat.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      fciCat === cat.id
                        ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={fciSort}
                  onChange={(e) => setFciSort(e.target.value as typeof fciSort)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="patrimonio">Orden: Patrimonio</option>
                  <option value="vcp">Orden: VCP</option>
                  <option value="nombre">Orden: Nombre</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportFci}
                  disabled={fciItems.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <strong className="font-mono text-slate-800 tabular-nums dark:text-slate-200">{fciTotal}</strong> clases ·
                Patrimonio agregado:{' '}
                <strong className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {formatCompactARS(fciTotalPatrimonio)}
                </strong>
              </p>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={fciSearch}
                  onChange={(e) => setFciSearch(e.target.value)}
                  placeholder="Buscar fondo…"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {fciError ? (
            <ErrorState message={fciError} />
          ) : fciLoading ? (
            <LoadingRows rows={8} />
          ) : fciItems.length === 0 ? (
            <EmptyState
              title="No se encontraron fondos"
              description="Probá con otra categoría o limpiá la búsqueda."
              actionLabel="Limpiar búsqueda"
              onAction={() => setFciSearch('')}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-5 py-2.5">Fondo</th>
                    <th className="px-4 py-2.5">Horizonte</th>
                    <th className="px-4 py-2.5 text-right">VCP</th>
                    <th className="px-4 py-2.5 text-right">Patrimonio</th>
                    <th className="px-5 py-2.5 text-right">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {fciItems.map((f, idx) => (
                    <tr key={`${f.fondo}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {f.fondo}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {f.horizonte ? capitalize(f.horizonte) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                        {f.vcp !== null ? formatNumber(f.vcp, 2) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                        {formatCompactARS(f.patrimonio)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {formatShortDate(f.fecha)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: DEPOSITOS 30 DIAS BCRA */}
      {tab === 'depositos' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Tasa promedio depósitos a 30 días (BCRA)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Evolución del último año (TNA en %)
              </p>
            </div>
            {depositos.at(-1) && (
              <p className="font-mono text-xl font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                {formatPercent(depositos.at(-1)!.valor * 100, 2)}
              </p>
            )}
          </div>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={depositos.map((d) => ({ ...d, pct: d.valor * 100 }))}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="grad-dep" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="fecha"
                  tickFormatter={(v) => formatShortDate(String(v))}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={36}
                />
                <YAxis
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  content={
                    <ChartTooltipBox
                      formatLabel={(l) => formatDateES(l)}
                      formatValue={(v) => formatPercent(v, 2)}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="pct"
                  name="TNA depósitos 30 días"
                  stroke="#0284c7"
                  strokeWidth={2}
                  fill="url(#grad-dep)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
}
