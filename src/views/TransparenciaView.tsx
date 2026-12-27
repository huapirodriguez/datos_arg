import { Download, ExternalLink, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState, ErrorState, LoadingRows, SectionIntro } from '../components/States';
import {
  downloadCSV,
  formatARS,
  formatDateES,
  formatNumber,
  formatPercent,
  safeTitleFromAllCaps,
} from '../lib/format';
import type { TransparenciaProducto, TransparenciaResponse } from '../types/data';

const PRODUCTOS: Array<{ id: TransparenciaProducto; label: string }> = [
  { id: 'personales', label: 'Préstamos personales' },
  { id: 'hipotecarios', label: 'Hipotecarios' },
  { id: 'prendarios', label: 'Prendarios' },
  { id: 'tarjetas', label: 'Tarjetas de crédito' },
  { id: 'paquetes', label: 'Paquetes' },
  { id: 'plazosFijos', label: 'Plazos fijos' },
  { id: 'cajasAhorro', label: 'Cajas de ahorro' },
];

const DEFAULT_SORT: Record<TransparenciaProducto, { sort: string; dir: 'asc' | 'desc' }> = {
  personales: { sort: 'cft', dir: 'asc' },
  hipotecarios: { sort: 'cft', dir: 'asc' },
  prendarios: { sort: 'cft', dir: 'asc' },
  tarjetas: { sort: 'mantenimiento', dir: 'asc' },
  paquetes: { sort: 'mantenimiento', dir: 'asc' },
  plazosFijos: { sort: 'tea', dir: 'desc' },
  cajasAhorro: { sort: 'entidad', dir: 'asc' },
};

const FIELD_LABELS: Record<string, string> = {
  descripcionEntidad: 'Entidad bancaria',
  codigoEntidad: 'Código BCRA',
  fechaInformacion: 'Fecha de información',
  nombreCompleto: 'Nombre del producto',
  nombreCorto: 'Nombre corto',
  denominacion: 'Moneda / Denominación',
  segmento: 'Segmento',
  beneficiario: 'Beneficiarios',
  beneficiarios: 'Beneficiarios',
  destinoFondos: 'Destino de fondos',
  productosIntegrantes: 'Productos integrantes',
  canalConstitucion: 'Canal de constitución',
  territorioValidez: 'Territorio de validez',
  montoMinimoOtorgable: 'Monto mínimo',
  montoMaximoOtorgable: 'Monto máximo',
  montoMinimoInvertir: 'Monto mínimo a invertir',
  plazoMaximoOtorgable: 'Plazo máximo (meses)',
  plazoMinimoInvertirDias: 'Plazo mínimo (días)',
  ingresoMinimoMensual: 'Ingreso mínimo mensual',
  antiguedadLaboralMinimaMeses: 'Antigüedad laboral mín. (meses)',
  edadMaximaSolicitada: 'Edad máxima solicitada',
  relacionCuotaIngreso: 'Relación cuota / ingreso (%)',
  relacionMontoTasacion: 'Relación monto / tasación (%)',
  cargoMaximoCancelacionAnticipada: 'Cargo cancelación anticipada (%)',
  tipoTasa: 'Tipo de tasa',
  tasaEfectivaAnualMaxima: 'TEA máxima (%)',
  tasaEfectivaAnualMinima: 'TEA mínima (%)',
  tasaEfectivaAnualMaximaFinanciacion: 'TEA máx. financiación (%)',
  tasaEfectivaAnualMaximaAdelantoEfectivo: 'TEA máx. adelanto efectivo (%)',
  costoFinancieroEfectivoTotalMaximo: 'CFT máximo (%)',
  cuotaInicial: 'Cuota inicial',
  comisionMaximaMantenimiento: 'Comisión máx. mantenimiento',
  comisionMaximaAdministracionMantenimiento: 'Comisión máx. administración',
  comisionMaximaRenovacion: 'Comisión máx. renovación',
  procesoSimplificadoDebidaDiligencia: 'Proceso simplificado',
};

function isLoan(p: TransparenciaProducto): boolean {
  return p === 'personales' || p === 'hipotecarios' || p === 'prendarios';
}

function asNum(v: unknown): number | null {
  return typeof v === 'number' && !Number.isNaN(v) ? v : null;
}

function asStr(v: unknown): string {
  return typeof v === 'string' && v.trim() ? v.trim() : '—';
}

function formatDetailValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (key === 'descripcionEntidad' && typeof value === 'string') return safeTitleFromAllCaps(value);
  if (key === 'fechaInformacion' && typeof value === 'string') return formatDateES(value);
  if (
    key.includes('monto') ||
    key.includes('Monto') ||
    key.includes('comision') ||
    key.includes('ingreso') ||
    key === 'cuotaInicial'
  ) {
    const n = asNum(value);
    return n !== null ? formatARS(n, 0) : String(value);
  }
  if (key.includes('tasa') || key.includes('costoFinanciero') || key.includes('relacion') || key.includes('cargo')) {
    const n = asNum(value);
    return n !== null ? formatPercent(n, 2) : String(value);
  }
  return String(value);
}

export function TransparenciaView({
  refreshToken,
}: {
  refreshToken: number;
}) {
  const [producto, setProducto] = useState<TransparenciaProducto>('personales');
  const [query, setQuery] = useState('');
  const [entidad, setEntidad] = useState('');
  const [denominacion, setDenominacion] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT.personales.sort);
  const [dir, setDir] = useState<'asc' | 'desc'>(DEFAULT_SORT.personales.dir);

  const [data, setData] = useState<TransparenciaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<Record<string, unknown> | null>(null);

  const handleProductoChange = (next: TransparenciaProducto) => {
    setProducto(next);
    setEntidad('');
    setDenominacion('');
    setSort(DEFAULT_SORT[next].sort);
    setDir(DEFAULT_SORT[next].dir);
    setSelectedItem(null);
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          q: query,
          entidad,
          denominacion,
          sort,
          dir,
          limit: '150',
        });
        const res = await fetch(`/api/bcra/transparencia/${producto}?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Error');
        setData((await res.json()) as TransparenciaResponse);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('No se pudo cargar el Régimen de Transparencia del BCRA.');
        }
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [producto, query, entidad, denominacion, sort, dir, refreshToken]);

  const handleExportCsv = () => {
    if (!data || data.items.length === 0) return;
    const keys = Object.keys(FIELD_LABELS).filter((k) => data.items.some((item) => k in item));
    downloadCSV(
      `bcra-transparencia-${producto}.csv`,
      keys.map((k) => FIELD_LABELS[k] ?? k),
      data.items.map((item) => keys.map((k) => (item[k] === null || item[k] === undefined ? '' : String(item[k])))),
    );
  };

  const sortOptions: Array<{ value: string; label: string }> = isLoan(producto)
    ? [
        { value: 'cft:asc', label: 'Menor CFT máximo' },
        { value: 'tea:asc', label: 'Menor TEA máxima' },
        { value: 'montoMax:desc', label: 'Mayor monto otorgable' },
        { value: 'ingresoMin:asc', label: 'Menor ingreso mínimo' },
        { value: 'entidad:asc', label: 'Entidad (A–Z)' },
      ]
    : producto === 'tarjetas'
      ? [
          { value: 'mantenimiento:asc', label: 'Menor mantenimiento' },
          { value: 'tea:asc', label: 'Menor TEA financiación' },
          { value: 'ingresoMin:asc', label: 'Menor ingreso mínimo' },
          { value: 'entidad:asc', label: 'Entidad (A–Z)' },
        ]
      : producto === 'paquetes'
        ? [
            { value: 'mantenimiento:asc', label: 'Menor mantenimiento' },
            { value: 'ingresoMin:asc', label: 'Menor ingreso mínimo' },
            { value: 'entidad:asc', label: 'Entidad (A–Z)' },
          ]
        : producto === 'plazosFijos'
          ? [
              { value: 'tea:desc', label: 'Mayor TEA mínima' },
              { value: 'entidad:asc', label: 'Entidad (A–Z)' },
            ]
          : [{ value: 'entidad:asc', label: 'Entidad (A–Z)' }];

  const safeMasInfo = (v: unknown): string | null => {
    if (typeof v !== 'string') return null;
    const trimmed = v.trim();
    if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
    return null;
  };

  return (
    <div className="space-y-6">
      <SectionIntro
        title="Régimen de Transparencia (BCRA)"
        subtitle="Comparador oficial de préstamos, tarjetas de crédito, paquetes, plazos fijos y cajas de ahorro informados por las entidades financieras."
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data || data.items.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
        }
      />

      {/* Product tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
        {PRODUCTOS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => handleProductoChange(p.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              producto === p.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Filters + Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 px-5 py-4 md:grid-cols-4 dark:border-slate-800">
          <div className="relative md:col-span-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar producto o banco…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <select
            value={entidad}
            onChange={(e) => setEntidad(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">Todas las entidades</option>
            {data?.entidades.map((ent) => (
              <option key={ent} value={ent}>
                {safeTitleFromAllCaps(ent)}
              </option>
            ))}
          </select>

          {data && data.denominaciones.length > 0 ? (
            <select
              value={denominacion}
              onChange={(e) => setDenominacion(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Todas las monedas</option>
              {data.denominaciones.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          ) : (
            <div className="hidden md:block" />
          )}

          <select
            value={`${sort}:${dir}`}
            onChange={(e) => {
              const [s, d] = e.target.value.split(':');
              setSort(s);
              setDir(d === 'desc' ? 'desc' : 'asc');
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Orden: {opt.label}
              </option>
            ))}
          </select>
        </div>

        {data && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-2 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
            <span>
              <strong className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                {formatNumber(data.filteredCount, 0)}
              </strong>{' '}
              de {formatNumber(data.total, 0)} productos · Hacé clic en una fila para ver todos los requisitos
            </span>
            {(query || entidad || denominacion) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setEntidad('');
                  setDenominacion('');
                }}
                className="font-medium text-sky-700 hover:underline dark:text-sky-400"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        )}

        {error ? (
          <ErrorState message={error} />
        ) : loading ? (
          <LoadingRows rows={8} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title="Sin productos para ese filtro"
            description="Ajustá la entidad, moneda o búsqueda."
            actionLabel="Restablecer filtros"
            onAction={() => {
              setQuery('');
              setEntidad('');
              setDenominacion('');
            }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-2.5">Entidad</th>
                  {isLoan(producto) && (
                    <>
                      <th className="px-4 py-2.5">Moneda / Destino</th>
                      <th className="px-4 py-2.5 text-right">Monto máx.</th>
                      <th className="px-4 py-2.5 text-right">Plazo</th>
                      <th className="px-4 py-2.5 text-right">TEA máx.</th>
                      <th className="px-5 py-2.5 text-right">CFT máx.</th>
                    </>
                  )}
                  {producto === 'tarjetas' && (
                    <>
                      <th className="px-4 py-2.5">Segmento</th>
                      <th className="px-4 py-2.5 text-right">Mant. máx.</th>
                      <th className="px-4 py-2.5 text-right">Renovación máx.</th>
                      <th className="px-4 py-2.5 text-right">TEA fin.</th>
                      <th className="px-5 py-2.5 text-right">Ingreso mín.</th>
                    </>
                  )}
                  {producto === 'paquetes' && (
                    <>
                      <th className="px-4 py-2.5">Segmento</th>
                      <th className="px-4 py-2.5">Productos</th>
                      <th className="px-4 py-2.5 text-right">Mant. máx.</th>
                      <th className="px-5 py-2.5 text-right">Ingreso mín.</th>
                    </>
                  )}
                  {producto === 'plazosFijos' && (
                    <>
                      <th className="px-4 py-2.5">Producto</th>
                      <th className="px-4 py-2.5">Canal</th>
                      <th className="px-4 py-2.5 text-right">Plazo mín.</th>
                      <th className="px-4 py-2.5 text-right">Monto mín.</th>
                      <th className="px-5 py-2.5 text-right">TEA mín.</th>
                    </>
                  )}
                  {producto === 'cajasAhorro' && (
                    <>
                      <th className="px-4 py-2.5">Proceso simplificado</th>
                      <th className="px-5 py-2.5 text-right">Fecha información</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {data.items.map((item, idx) => (
                  <tr
                    key={`${String(item.codigoEntidad)}-${idx}`}
                    onClick={() => setSelectedItem(item)}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {safeTitleFromAllCaps(asStr(item.descripcionEntidad))}
                    </td>

                    {isLoan(producto) && (
                      <>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {asStr(item.denominacion)}
                          {item.destinoFondos ? ` · ${asStr(item.destinoFondos)}` : item.nombreCorto ? ` · ${asStr(item.nombreCorto)}` : ''}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-800 tabular-nums dark:text-slate-200">
                          {asNum(item.montoMaximoOtorgable) !== null ? formatARS(asNum(item.montoMaximoOtorgable), 0) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {asNum(item.plazoMaximoOtorgable) !== null ? `${asNum(item.plazoMaximoOtorgable)} m` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                          {asNum(item.tasaEfectivaAnualMaxima) !== null ? formatPercent(asNum(item.tasaEfectivaAnualMaxima), 2) : '—'}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                          {asNum(item.costoFinancieroEfectivoTotalMaximo) !== null ? formatPercent(asNum(item.costoFinancieroEfectivoTotalMaximo), 2) : '—'}
                        </td>
                      </>
                    )}

                    {producto === 'tarjetas' && (
                      <>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {asStr(item.segmento)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums dark:text-slate-100">
                          {asNum(item.comisionMaximaAdministracionMantenimiento) !== null ? formatARS(asNum(item.comisionMaximaAdministracionMantenimiento), 0) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                          {asNum(item.comisionMaximaRenovacion) !== null ? formatARS(asNum(item.comisionMaximaRenovacion), 0) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                          {asNum(item.tasaEfectivaAnualMaximaFinanciacion) !== null ? formatPercent(asNum(item.tasaEfectivaAnualMaximaFinanciacion), 2) : '—'}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {asNum(item.ingresoMinimoMensual) !== null ? formatARS(asNum(item.ingresoMinimoMensual), 0) : '—'}
                        </td>
                      </>
                    )}

                    {producto === 'paquetes' && (
                      <>
                        <td className="max-w-[180px] truncate px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                          {asStr(item.segmento)}
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {asStr(item.productosIntegrantes)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {asNum(item.comisionMaximaMantenimiento) !== null ? formatARS(asNum(item.comisionMaximaMantenimiento), 0) : '—'}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {asNum(item.ingresoMinimoMensual) !== null ? formatARS(asNum(item.ingresoMinimoMensual), 0) : '—'}
                        </td>
                      </>
                    )}

                    {producto === 'plazosFijos' && (
                      <>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {asStr(item.nombreCompleto)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {asStr(item.canalConstitucion)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {asNum(item.plazoMinimoInvertirDias) !== null ? `${asNum(item.plazoMinimoInvertirDias)} d` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                          {asNum(item.montoMinimoInvertir) !== null ? formatARS(asNum(item.montoMinimoInvertir), 0) : '—'}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {asNum(item.tasaEfectivaAnualMinima) !== null ? formatPercent(asNum(item.tasaEfectivaAnualMinima), 2) : '—'}
                        </td>
                      </>
                    )}

                    {producto === 'cajasAhorro' && (
                      <>
                        <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                          {asStr(item.procesoSimplificadoDebidaDiligencia)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {formatDateES(typeof item.fechaInformacion === 'string' ? item.fechaInformacion : null)}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Detail Drawer */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
          onClick={() => setSelectedItem(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {PRODUCTOS.find((p) => p.id === producto)?.label}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-50">
                  {safeTitleFromAllCaps(asStr(selectedItem.descripcionEntidad))}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                aria-label="Cerrar detalle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-5 space-y-3 text-sm">
              {Object.entries(selectedItem)
                .filter(([k, v]) => k !== 'masInformacion' && v !== null && v !== undefined && v !== '')
                .map(([key, value]) => (
                  <div key={key} className="border-b border-slate-100 pb-2.5 last:border-b-0 dark:border-slate-800/80">
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {FIELD_LABELS[key] ?? key}
                    </dt>
                    <dd className="mt-0.5 font-mono text-xs text-slate-900 tabular-nums dark:text-slate-100">
                      {formatDetailValue(key, value)}
                    </dd>
                  </div>
                ))}
            </dl>

            {safeMasInfo(selectedItem.masInformacion) && (
              <a
                href={safeMasInfo(selectedItem.masInformacion)!}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-sky-700 hover:bg-slate-50 dark:border-slate-700 dark:text-sky-400 dark:hover:bg-slate-800"
              >
                Ver sitio de la entidad
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
