import { ArrowLeftRight, Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltipBox, ErrorState, LoadingRows, SectionIntro } from '../components/States';
import {
  downloadCSV,
  formatARS,
  formatDateES,
  formatNumber,
  formatPercent,
  formatShortDate,
  normalizeText,
} from '../lib/format';
import type {
  CotizacionesTab,
  DolarApiCountry,
  DolaresLatestResponse,
  DolarHistoryPoint,
  TimeRange,
} from '../types/data';

const RANGE_OPTIONS: Array<{ id: TimeRange; label: string }> = [
  { id: '1m', label: '1M' },
  { id: '3m', label: '3M' },
  { id: '6m', label: '6M' },
  { id: '1y', label: '1A' },
  { id: '2y', label: '2A' },
  { id: '5y', label: '5A' },
  { id: 'all', label: 'Todo' },
];

const SERIES_CONFIG: Array<{ key: keyof Omit<DolarHistoryPoint, 'fecha'>; label: string; color: string; defaultOn: boolean }> = [
  { key: 'blue', label: 'Blue', color: '#0284c7', defaultOn: true },
  { key: 'oficial', label: 'Oficial', color: '#16a34a', defaultOn: true },
  { key: 'bolsa', label: 'MEP (Bolsa)', color: '#7c3aed', defaultOn: false },
  { key: 'contadoconliqui', label: 'CCL', color: '#d97706', defaultOn: true },
  { key: 'cripto', label: 'Cripto', color: '#0d9488', defaultOn: false },
  { key: 'mayorista', label: 'Mayorista', color: '#64748b', defaultOn: false },
  { key: 'tarjeta', label: 'Tarjeta', color: '#dc2626', defaultOn: false },
];

export function CotizacionesView({
  initialTab = 'argentina',
  initialQuery = '',
  refreshToken,
  darkMode,
}: {
  initialTab?: CotizacionesTab;
  initialQuery?: string;
  refreshToken: number;
  darkMode: boolean;
}) {
  const [tab, setTab] = useState<CotizacionesTab>(initialTab);
  const [latest, setLatest] = useState<DolaresLatestResponse | null>(null);
  const [latestLoading, setLatestLoading] = useState(true);
  const [latestError, setLatestError] = useState<string | null>(null);

  const [regional, setRegional] = useState<DolarApiCountry[]>([]);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regFilter, setRegFilter] = useState(initialTab === 'regional' ? initialQuery : '');

  const [range, setRange] = useState<TimeRange>('1y');
  const [history, setHistory] = useState<DolarHistoryPoint[]>([]);
  const [histLoading, setHistLoading] = useState(true);
  const [activeSeries, setActiveSeries] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SERIES_CONFIG.map((s) => [s.key, s.defaultOn])),
  );

  useEffect(() => {
    setTab(initialTab);
    if (initialTab === 'regional' && initialQuery) {
      setRegFilter(initialQuery);
    }
  }, [initialTab, initialQuery]);

  // Converter state
  const [amount, setAmount] = useState<string>('1000');
  const [direction, setDirection] = useState<'toArs' | 'fromArs'>('toArs');
  const [selectedUnit, setSelectedUnit] = useState<string>('dolar:blue');

  const fetchLatest = async () => {
    setLatestLoading(true);
    setLatestError(null);
    try {
      const res = await fetch('/api/dolares/latest');
      if (!res.ok) throw new Error('Error');
      setLatest((await res.json()) as DolaresLatestResponse);
    } catch {
      setLatestError('No se pudieron cargar las cotizaciones actuales.');
    } finally {
      setLatestLoading(false);
    }
  };

  const fetchHistory = async (targetRange: TimeRange) => {
    setHistLoading(true);
    try {
      const res = await fetch(`/api/dolares/history?range=${targetRange}`);
      if (!res.ok) throw new Error('Error');
      const json = (await res.json()) as { series: DolarHistoryPoint[] };
      setHistory(json.series);
    } catch {
      setHistory([]);
    } finally {
      setHistLoading(false);
    }
  };

  useEffect(() => {
    fetchLatest();
  }, [refreshToken]);

  useEffect(() => {
    fetchHistory(range);
  }, [range, refreshToken]);

  useEffect(() => {
    if (tab !== 'regional') return;
    const loadRegional = async () => {
      setRegLoading(true);
      setRegError(null);
      try {
        const res = await fetch('/api/dolarapi/regional');
        if (!res.ok) throw new Error('Error');
        const json = (await res.json()) as { countries: DolarApiCountry[] };
        setRegional(json.countries);
      } catch {
        setRegError('No se pudieron cargar las cotizaciones regionales.');
      } finally {
        setRegLoading(false);
      }
    };
    loadRegional();
  }, [tab, refreshToken]);

  const filteredRegional = useMemo(() => {
    const q = normalizeText(regFilter);
    if (!q) return regional;
    return regional.filter(
      (c) =>
        normalizeText(`${c.country} ${c.code} ${c.currency}`).includes(q) ||
        c.quotes.some((qt) => normalizeText(`${qt.nombre} ${qt.moneda} ${qt.casa ?? ''}`).includes(q)),
    );
  }, [regional, regFilter]);

  const converterOptions = useMemo(() => {
    if (!latest) return [];
    const dolarOpts = latest.dolares
      .filter((d) => d.venta && d.venta > 0)
      .map((d) => ({
        id: `dolar:${d.casa}`,
        label: `Dólar ${d.nombre}`,
        rate: d.venta as number,
        code: 'USD',
      }));
    const monedaOpts = latest.monedas
      .filter((m) => m.moneda !== 'USD' && m.venta && m.venta > 0)
      .map((m) => ({
        id: `moneda:${m.moneda}`,
        label: `${m.moneda} — ${m.nombre}`,
        rate: m.venta as number,
        code: m.moneda,
      }));
    return [...dolarOpts, ...monedaOpts];
  }, [latest]);

  const activeConverterOption =
    converterOptions.find((o) => o.id === selectedUnit) ?? converterOptions[0] ?? null;

  const parsedAmount = Number(amount.replace(',', '.')) || 0;
  const convertedResult = activeConverterOption
    ? direction === 'toArs'
      ? parsedAmount * activeConverterOption.rate
      : parsedAmount / activeConverterOption.rate
    : 0;

  const toggleSeries = (key: string) => {
    setActiveSeries((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && activeCount <= 1) return prev;
      return { ...prev, [key]: !prev[key] };
    });
  };

  const handleExportCsv = () => {
    if (history.length === 0) return;
    downloadCSV(
      `dolares-historico-${range}.csv`,
      ['Fecha', 'Oficial', 'Blue', 'MEP (Bolsa)', 'CCL', 'Cripto', 'Mayorista', 'Tarjeta'],
      history.map((p) => [
        p.fecha,
        p.oficial,
        p.blue,
        p.bolsa,
        p.contadoconliqui,
        p.cripto,
        p.mayorista,
        p.tarjeta,
      ]),
    );
  };

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';

  if (latestError && !latest) {
    return <ErrorState message={latestError} onRetry={fetchLatest} />;
  }

  return (
    <div className="space-y-6">
      <SectionIntro
        title="Dólares y monedas"
        subtitle="Cotizaciones de referencia en Argentina, serie histórica desde 2011 y dólar regional en Latinoamérica vía dolarapi.com."
        actions={
          tab === 'argentina' ? (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={history.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          ) : undefined
        }
      />

      {/* Argentina vs Regional segmented control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('argentina')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === 'argentina'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Argentina
          </button>
          <button
            type="button"
            onClick={() => setTab('regional')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === 'regional'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Latinoamérica (dolarapi.com)
          </button>
        </div>

        {tab === 'regional' && (
          <input
            type="text"
            value={regFilter}
            onChange={(e) => setRegFilter(e.target.value)}
            placeholder="Filtrar país o moneda…"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none sm:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        )}
      </div>

      {tab === 'regional' ? (
        regError && regional.length === 0 ? (
          <ErrorState message={regError} />
        ) : regLoading && regional.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <LoadingRows rows={6} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredRegional.map((country) => (
              <section
                key={country.code}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {country.country}
                    </h2>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {country.code} · {country.currency}
                    </p>
                  </div>
                  <a
                    href={country.endpoint}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-sky-700 hover:underline dark:text-sky-400"
                  >
                    JSON
                  </a>
                </div>
                {country.error || country.quotes.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-slate-500 dark:text-slate-400">
                    Sin cotizaciones disponibles en este momento.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <th className="px-5 py-2 font-medium">Moneda / Casa</th>
                          <th className="px-3 py-2 text-right font-medium">Compra</th>
                          <th className="px-5 py-2 text-right font-medium">Venta / Prom.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {country.quotes.slice(0, 8).map((q) => (
                          <tr key={q.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-2.5 text-slate-900 dark:text-slate-100">
                              <span className="font-medium">{q.nombre}</span>
                              <span className="ml-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                {q.moneda}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums dark:text-slate-400">
                              {q.compra !== null ? formatNumber(q.compra, q.compra < 1 ? 4 : 2) : '—'}
                            </td>
                            <td className="px-5 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                              {q.venta !== null
                                ? formatNumber(q.venta, q.venta < 1 ? 4 : 2)
                                : q.promedio !== null && q.promedio !== undefined
                                  ? formatNumber(q.promedio, 2)
                                  : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}
          </div>
        )
      ) : (
        <>

      {/* Historical Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Serie histórica (venta en ARS)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Activá o desactivá tipos de cambio para comparar su evolución
            </p>
          </div>
          <div className="flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  range === opt.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Series toggles */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {SERIES_CONFIG.map((s) => {
            const on = Boolean(activeSeries[s.key]);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleSeries(s.key)}
                className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  on
                    ? 'border-slate-300 bg-slate-50 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
                    : 'border-slate-200 bg-transparent text-slate-400 hover:text-slate-700 dark:border-slate-800 dark:text-slate-500 dark:hover:text-slate-300'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: on ? s.color : '#94a3b8' }}
                />
                {s.label}
              </button>
            );
          })}
        </div>

        <div className="mt-5 h-80 w-full">
          {histLoading ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Cargando serie histórica…
            </div>
          ) : history.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Sin datos históricos para este período.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="fecha"
                  tickFormatter={(v) => formatShortDate(String(v))}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={42}
                />
                <YAxis
                  tickFormatter={(v) => `$${v}`}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  content={
                    <ChartTooltipBox
                      formatLabel={(l) => formatDateES(l)}
                      formatValue={(v) => formatARS(v, 2)}
                    />
                  }
                />
                {SERIES_CONFIG.filter((s) => activeSeries[s.key]).map((s) => (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Split: Dolares table + Converter */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cotizaciones del dólar
            </h2>
          </div>
          {latestLoading && !latest ? (
            <LoadingRows rows={7} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-5 py-2.5">Casa</th>
                    <th className="px-4 py-2.5 text-right">Compra</th>
                    <th className="px-4 py-2.5 text-right">Venta</th>
                    <th className="px-4 py-2.5 text-right">Spread</th>
                    <th className="px-4 py-2.5 text-right">Brecha</th>
                    <th className="px-5 py-2.5 text-right">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {latest?.dolares.map((d) => (
                    <tr key={d.casa} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {d.nombre}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                        {formatARS(d.compra, 2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                        {formatARS(d.venta, 2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {d.spread !== null ? formatARS(d.spread, 2) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                        {d.brechaOficial === null ? 'Base' : formatPercent(d.brechaOficial, 1, true)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {formatShortDate(d.fecha)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Conversor */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Conversor rápido
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Calculado según valor de venta actual
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="conv-unit" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Referencia cambiaria
              </label>
              <select
                id="conv-unit"
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {converterOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} ({formatARS(opt.rate, 2)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="conv-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Monto en {direction === 'toArs' ? activeConverterOption?.code ?? 'USD' : 'ARS'}
                </label>
                <button
                  type="button"
                  onClick={() => setDirection((prev) => (prev === 'toArs' ? 'fromArs' : 'toArs'))}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Invertir
                </button>
              </div>
              <input
                id="conv-amount"
                type="number"
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Equivale aproximadamente a
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                {direction === 'toArs'
                  ? formatARS(convertedResult, 2)
                  : `${formatNumber(convertedResult, 2)} ${activeConverterOption?.code ?? 'USD'}`}
              </p>
              {activeConverterOption && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  1 {activeConverterOption.code} = {formatARS(activeConverterOption.rate, 2)}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Otras monedas */}
      {latest && latest.monedas.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Otras monedas oficiales
            </h2>
          </div>
          <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 dark:divide-slate-800/80">
            {latest.monedas.map((m) => (
              <div key={m.moneda} className="p-5 sm:border-r sm:border-slate-100 sm:last:border-r-0 dark:sm:border-slate-800/80">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {m.moneda} · {m.nombre}
                </p>
                <p className="mt-2 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                  {formatARS(m.venta, 2)}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Compra {formatARS(m.compra, 2)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
}
