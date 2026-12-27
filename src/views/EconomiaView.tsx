import { Download, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltipBox, EmptyState, ErrorState, LoadingKpiGrid, SectionIntro } from '../components/States';
import {
  downloadCSV,
  formatARS,
  formatDateES,
  formatMonthYearES,
  formatNumber,
  formatPercent,
  formatShortDate,
} from '../lib/format';
import type { EconomiaResponse, TimeRange } from '../types/data';

type SerieKey = 'inflacion' | 'inflacionInteranual' | 'riesgoPais' | 'uva' | 'cer';

const SERIE_META: Array<{
  key: SerieKey;
  label: string;
  description: string;
  unit: 'pct' | 'pb' | 'ars' | 'num';
  color: string;
  chart: 'bar' | 'area';
}> = [
  {
    key: 'inflacion',
    label: 'Inflación mensual',
    description: 'Variación porcentual mensual del IPC nacional (serie histórica desde 1943)',
    unit: 'pct',
    color: '#0284c7',
    chart: 'bar',
  },
  {
    key: 'inflacionInteranual',
    label: 'Inflación interanual',
    description: 'Variación acumulada en los últimos 12 meses',
    unit: 'pct',
    color: '#d97706',
    chart: 'area',
  },
  {
    key: 'riesgoPais',
    label: 'Riesgo país',
    description: 'Índice soberano EMBI+ medido en puntos básicos',
    unit: 'pb',
    color: '#dc2626',
    chart: 'area',
  },
  {
    key: 'uva',
    label: 'Índice UVA',
    description: 'Unidad de Valor Adquisitivo actualizada por CER',
    unit: 'ars',
    color: '#16a34a',
    chart: 'area',
  },
  {
    key: 'cer',
    label: 'Coeficiente CER',
    description: 'Coeficiente de Estabilización de Referencia (BCRA)',
    unit: 'num',
    color: '#7c3aed',
    chart: 'area',
  },
];

const RANGE_OPTIONS: Array<{ id: TimeRange; label: string }> = [
  { id: '1y', label: '1A' },
  { id: '2y', label: '2A' },
  { id: '5y', label: '5A' },
  { id: '10y', label: '10A' },
  { id: 'all', label: 'Todo' },
];

export function EconomiaView({
  refreshToken,
  darkMode,
}: {
  refreshToken: number;
  darkMode: boolean;
}) {
  const [range, setRange] = useState<TimeRange>('2y');
  const [activeSerie, setActiveSerie] = useState<SerieKey>('inflacion');
  const [data, setData] = useState<EconomiaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tableFilter, setTableFilter] = useState('');

  const fetchEconomia = async (targetRange: TimeRange) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/economia?range=${targetRange}`);
      if (!res.ok) throw new Error('Error');
      setData((await res.json()) as EconomiaResponse);
    } catch {
      setError('No pudimos cargar los índices económicos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEconomia(range);
  }, [range, refreshToken]);

  const meta = SERIE_META.find((s) => s.key === activeSerie) ?? SERIE_META[0];
  const seriesData = useMemo(() => {
    if (!data) return [];
    return data[activeSerie] ?? [];
  }, [data, activeSerie]);

  const tableRows = useMemo(() => {
    const reversed = [...seriesData].reverse();
    const q = tableFilter.trim().toLowerCase();
    if (!q) return reversed.slice(0, 60);
    return reversed
      .filter((r) => r.fecha.toLowerCase().includes(q) || formatDateES(r.fecha).toLowerCase().includes(q))
      .slice(0, 60);
  }, [seriesData, tableFilter]);

  const formatVal = (val: number) => {
    if (meta.unit === 'pct') return formatPercent(val, 1);
    if (meta.unit === 'pb') return `${formatNumber(val, 0)} pb`;
    if (meta.unit === 'ars') return formatARS(val, 2);
    return formatNumber(val, 2);
  };

  const formatTickX = (v: string) =>
    activeSerie === 'inflacion' || activeSerie === 'inflacionInteranual'
      ? formatMonthYearES(v).replace('.', '')
      : formatShortDate(v);

  const handleExport = () => {
    if (seriesData.length === 0) return;
    downloadCSV(
      `argentinadatos-${activeSerie}-${range}.csv`,
      ['Fecha', meta.label],
      seriesData.map((p) => [p.fecha, p.valor]),
    );
  };

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';

  if (error && !data) {
    return <ErrorState message={error} onRetry={() => fetchEconomia(range)} />;
  }

  return (
    <div className="space-y-6">
      <SectionIntro
        title="Inflación e índices"
        subtitle="IPC mensual e interanual, Riesgo País, UVA y CER con series históricas descargables."
        actions={
          <button
            type="button"
            onClick={handleExport}
            disabled={seriesData.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
        }
      />

      {/* KPI Strip */}
      {loading && !data ? (
        <LoadingKpiGrid count={5} />
      ) : data ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            {
              key: 'inflacion' as SerieKey,
              title: 'IPC mensual',
              value: formatPercent(data.latest.inflacionMensual?.valor, 1),
              sub: formatMonthYearES(data.latest.inflacionMensual?.fecha),
            },
            {
              key: 'inflacionInteranual' as SerieKey,
              title: 'IPC interanual',
              value: formatPercent(data.latest.inflacionInteranual?.valor, 1),
              sub: formatMonthYearES(data.latest.inflacionInteranual?.fecha),
            },
            {
              key: 'riesgoPais' as SerieKey,
              title: 'Riesgo país',
              value: data.latest.riesgoPais ? `${formatNumber(data.latest.riesgoPais.valor, 0)} pb` : '—',
              sub: formatShortDate(data.latest.riesgoPais?.fecha),
            },
            {
              key: 'uva' as SerieKey,
              title: 'Índice UVA',
              value: formatARS(data.latest.uva?.valor, 2),
              sub: formatShortDate(data.latest.uva?.fecha),
            },
            {
              key: 'cer' as SerieKey,
              title: 'Índice CER',
              value: formatNumber(data.latest.cer?.valor, 2),
              sub: formatShortDate(data.latest.cer?.fecha),
            },
          ].map((card) => {
            const isSelected = activeSerie === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setActiveSerie(card.key)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-sky-500 bg-sky-50/40 dark:border-sky-500 dark:bg-sky-950/30'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.title}</p>
                <p className="mt-1.5 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{card.sub}</p>
              </button>
            );
          })}
        </section>
      ) : null}

      {/* Main Chart Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{meta.label}</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{meta.description}</p>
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

        <div className="mt-5 h-80 w-full">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Cargando serie histórica…
            </div>
          ) : seriesData.length === 0 ? (
            <EmptyState
              title="Sin datos para este período"
              description="Probá ampliando el rango temporal seleccionado."
            />
          ) : meta.chart === 'bar' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seriesData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="fecha"
                  tickFormatter={(v) => formatTickX(String(v))}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={32}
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
                      formatLabel={(l) => formatMonthYearES(l)}
                      formatValue={(v) => formatVal(v)}
                    />
                  }
                />
                <Bar dataKey="valor" name={meta.label} fill={meta.color} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={seriesData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={`grad-${meta.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={meta.color} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={meta.color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="fecha"
                  tickFormatter={(v) => formatTickX(String(v))}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={36}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  content={
                    <ChartTooltipBox
                      formatLabel={(l) =>
                        activeSerie === 'inflacionInteranual' ? formatMonthYearES(l) : formatDateES(l)
                      }
                      formatValue={(v) => formatVal(v)}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="valor"
                  name={meta.label}
                  stroke={meta.color}
                  strokeWidth={2}
                  fill={`url(#grad-${meta.key})`}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Searchable Historical Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Registros recientes — {meta.label}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mostrando hasta 60 registros más recientes dentro del rango seleccionado
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              placeholder="Filtrar por año o mes…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>
        {tableRows.length === 0 ? (
          <EmptyState
            title="No hay registros que coincidan"
            description="Limpiá el filtro de fecha para ver toda la serie."
            actionLabel="Limpiar filtro"
            onAction={() => setTableFilter('')}
          />
        ) : (
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900">
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-2.5">Fecha</th>
                  <th className="px-5 py-2.5 text-right">{meta.label}</th>
                  <th className="px-5 py-2.5 text-right">Var. vs anterior</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {tableRows.map((row, idx) => {
                  const prev = tableRows[idx + 1];
                  const delta = prev ? row.valor - prev.valor : null;
                  return (
                    <tr key={row.fecha} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                        {activeSerie === 'inflacion' || activeSerie === 'inflacionInteranual'
                          ? `${formatMonthYearES(row.fecha)} (${row.fecha})`
                          : formatDateES(row.fecha)}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                        {formatVal(row.valor)}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs tabular-nums">
                        {delta === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <span
                            className={
                              delta > 0
                                ? 'text-slate-700 dark:text-slate-300'
                                : delta < 0
                                  ? 'text-slate-500 dark:text-slate-400'
                                  : 'text-slate-400'
                            }
                          >
                            {delta > 0 ? '+' : ''}
                            {formatNumber(delta, meta.unit === 'pb' ? 0 : 2)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
