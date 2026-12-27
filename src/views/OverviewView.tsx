import { ArrowRight, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltipBox, ErrorState, LoadingKpiGrid } from '../components/States';
import {
  daysUntilDate,
  FERIADO_TIPO_LABELS,
  formatARS,
  formatDateES,
  formatMonthYearES,
  formatNumber,
  formatPercent,
  formatShortDate,
  safeTitleFromAllCaps,
} from '../lib/format';
import type { NavSection, OverviewResponse } from '../types/data';

const QUICK_TOPICS: Array<{ label: string; section: NavSection; subTab?: string }> = [
  { label: 'Dólar Blue y MEP', section: 'cotizaciones' },
  { label: 'Inflación e Índices', section: 'economia' },
  { label: 'Plazo Fijo y Billeteras', section: 'finanzas', subTab: 'plazoFijo' },
  { label: 'Diputados y Senadores', section: 'congreso', subTab: 'diputados' },
  { label: 'Consulta CUIT (BCRA)', section: 'personas' },
  { label: 'Feriados nacionales', section: 'calendario' },
];

export function OverviewView({
  data,
  loading,
  error,
  onRetry,
  onNavigate,
  onOpenSearch,
  darkMode,
}: {
  data: OverviewResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (section: NavSection, subTab?: string, queryHint?: string) => void;
  onOpenSearch: (initialQuery?: string) => void;
  darkMode: boolean;
}) {
  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';

  if (error && !data) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  const blue = data?.dolares.find((d) => d.casa === 'blue');
  const oficial = data?.dolares.find((d) => d.casa === 'oficial');
  const rpDiff =
    data?.riesgoPaisUltimo && data?.riesgoPaisAnterior
      ? data.riesgoPaisUltimo.valor - data.riesgoPaisAnterior.valor
      : null;
  const infDiff =
    data?.inflacionMensualUltimo && data?.inflacionMensualAnterior
      ? data.inflacionMensualUltimo.valor - data.inflacionMensualAnterior.valor
      : null;

  return (
    <div className="space-y-6">
      {/* Hero Search Section */}
      <section className="rounded-xl border border-slate-200 bg-white px-5 py-6 sm:px-7 sm:py-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
            Explorá los datos públicos de Argentina
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Buscá cotizaciones, inflación, riesgo país, plazos fijos, FCI, legisladores nacionales y feriados en un solo lugar.
          </p>

          <button
            type="button"
            onClick={() => onOpenSearch('')}
            className="mt-5 flex w-full items-center gap-3 rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 text-left text-sm text-slate-500 transition-colors hover:border-sky-500 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-400 dark:hover:border-sky-500"
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="flex-1 truncate">
              Buscar por nombre, provincia, banco, moneda o feriado…
            </span>
            <kbd className="hidden rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs text-slate-500 sm:inline dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
              ⌘K
            </kbd>
          </button>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium text-slate-500 dark:text-slate-500">Accesos rápidos:</span>
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic.label}
                type="button"
                onClick={() => onNavigate(topic.section, topic.subTab)}
                className="font-medium text-sky-700 underline-offset-4 hover:underline dark:text-sky-400"
              >
                {topic.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Primary KPI Strip */}
      {loading && !data ? (
        <LoadingKpiGrid count={4} />
      ) : data ? (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('cotizaciones')}
              className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Dólar Blue (venta)</p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                {formatARS(blue?.venta, 0)}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Compra {formatARS(blue?.compra, 0)}
                {blue?.brechaOficial !== null && blue?.brechaOficial !== undefined && (
                  <> · Brecha {formatPercent(blue.brechaOficial, 1, true)}</>
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('cotizaciones')}
              className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Dólar Oficial (venta)</p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                {formatARS(oficial?.venta, 2)}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Compra {formatARS(oficial?.compra, 2)} · {formatShortDate(oficial?.fecha)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('economia')}
              className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Inflación Mensual (IPC)</p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                {formatPercent(data.inflacionMensualUltimo?.valor, 1)}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {formatMonthYearES(data.inflacionMensualUltimo?.fecha)}
                {data.inflacionInteranualUltimo && (
                  <> · IA {formatPercent(data.inflacionInteranualUltimo.valor, 1)}</>
                )}
                {infDiff !== null && (
                  <span
                    className={
                      infDiff <= 0
                        ? ' text-emerald-700 dark:text-emerald-400'
                        : ' text-red-700 dark:text-red-400'
                    }
                  >
                    {' '}
                    ({infDiff > 0 ? '+' : ''}
                    {formatNumber(infDiff, 1)} pp)
                  </span>
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('economia')}
              className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Riesgo País (EMBI)</p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                {data.riesgoPaisUltimo ? `${formatNumber(data.riesgoPaisUltimo.valor, 0)} pb` : '—'}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {formatShortDate(data.riesgoPaisUltimo?.fecha)}
                {rpDiff !== null && (
                  <span
                    className={
                      rpDiff <= 0
                        ? ' text-emerald-700 dark:text-emerald-400'
                        : ' text-red-700 dark:text-red-400'
                    }
                  >
                    {' '}
                    · {rpDiff > 0 ? '+' : ''}
                    {formatNumber(rpDiff, 0)} pb vs día ant.
                  </span>
                )}
              </p>
            </button>
          </section>

          {/* Compact Secondary Indicator Row */}
          <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="text-slate-500 dark:text-slate-400">
                UVA:{' '}
                <strong className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {formatARS(data.uvaUltimo?.valor, 2)}
                </strong>
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                CER:{' '}
                <strong className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {formatNumber(data.cerUltimo?.valor, 2)}
                </strong>
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Depósitos 30 días:{' '}
                <strong className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {data.depositos30DiasUltimo ? formatPercent(data.depositos30DiasUltimo.valor * 100, 2) : '—'}
                </strong>
              </span>
              {data.mejorPlazoFijo && (
                <button
                  type="button"
                  onClick={() => onNavigate('finanzas', 'plazoFijo')}
                  className="text-slate-500 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-400"
                >
                  Mejor PF:{' '}
                  <strong className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                    {formatPercent(data.mejorPlazoFijo.tnaClientes * 100, 2)}
                  </strong>{' '}
                  ({safeTitleFromAllCaps(data.mejorPlazoFijo.entidad).replace(/ S\.A\..*/i, '')})
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('congreso', 'diputados')}
              className="font-medium text-slate-700 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-400"
            >
              Congreso: <span className="font-mono tabular-nums">{data.congresoResumen.diputadosVigentes}</span> dip. ·{' '}
              <span className="font-mono tabular-nums">{data.congresoResumen.senadoresVigentes}</span> sen.
            </button>
          </section>

          {/* Charts Grid */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Dolares 6M */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Evolución del dólar (6 meses)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Blue, Oficial y CCL en pesos argentinos (venta)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('cotizaciones')}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                >
                  Ver histórico
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.dolaresHistory} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="fecha"
                      tickFormatter={(v) => formatShortDate(String(v)).slice(0, 5)}
                      tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={32}
                    />
                    <YAxis
                      tickFormatter={(v) => `$${v}`}
                      tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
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
                    <Line
                      type="monotone"
                      dataKey="blue"
                      name="Blue"
                      stroke="#0284c7"
                      strokeWidth={2}
                      dot={false}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="contadoconliqui"
                      name="CCL"
                      stroke="#d97706"
                      strokeWidth={1.75}
                      dot={false}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="oficial"
                      name="Oficial"
                      stroke="#16a34a"
                      strokeWidth={1.75}
                      dot={false}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Inflacion 24M */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Inflación mensual (últimos 24 meses)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Variación porcentual del IPC nacional
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('economia')}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                >
                  Ver índices
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.inflacionReciente} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="fecha"
                      tickFormatter={(v) => formatMonthYearES(String(v)).replace('.', '')}
                      tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false}
                      tickLine={false}
                      width={42}
                    />
                    <Tooltip
                      content={
                        <ChartTooltipBox
                          formatLabel={(l) => formatMonthYearES(l)}
                          formatValue={(v) => formatPercent(v, 1)}
                        />
                      }
                    />
                    <Bar dataKey="valor" name="IPC mensual" fill={darkMode ? '#38bdf8' : '#0284c7'} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Bottom Split: Dolares table + Proximos feriados */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Tipos de cambio de referencia
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cotizaciones en pesos argentinos por unidad de USD
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('cotizaciones')}
                  className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                >
                  Conversor
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="px-5 py-2.5">Tipo</th>
                      <th className="px-4 py-2.5 text-right">Compra</th>
                      <th className="px-4 py-2.5 text-right">Venta</th>
                      <th className="px-4 py-2.5 text-right">Brecha</th>
                      <th className="px-5 py-2.5 text-right">Fecha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {data.dolares.map((d) => (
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
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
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
            </div>

            <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Próximos feriados
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Calendario nacional vigente</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('calendario')}
                  className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                >
                  Ver año
                </button>
              </div>
              <ul className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
                {data.proximosFeriados.length === 0 ? (
                  <li className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No hay próximos feriados cargados para este período.
                  </li>
                ) : (
                  data.proximosFeriados.map((f) => {
                    const days = daysUntilDate(f.fecha);
                    return (
                      <li key={`${f.fecha}-${f.nombre}`} className="flex items-start justify-between gap-3 px-5 py-3.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {f.nombre}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {formatDateES(f.fecha)} · {FERIADO_TIPO_LABELS[f.tipo] ?? f.tipo}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-medium text-sky-700 tabular-nums dark:text-sky-400">
                          {days <= 0 ? 'Hoy' : days === 1 ? '1 día' : `${days} días`}
                        </span>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
