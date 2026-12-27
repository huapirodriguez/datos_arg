import { ChevronDown, ChevronUp, Download, Loader2, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltipBox, EmptyState, ErrorState, SectionIntro } from '../components/States';
import {
  downloadCSV,
  formatARS,
  formatDateES,
  safeTitleFromAllCaps,
} from '../lib/format';
import type { ArcaPadronResponse, ArcaStatusResponse, BcraDeudoresResponse } from '../types/data';

const SITUACION_INFO: Record<number, { label: string; desc: string; textClass: string }> = {
  0: { label: 'Sin deuda / Cancelada', desc: 'Saldo informado en $0', textClass: 'text-slate-500 dark:text-slate-400' },
  1: { label: 'Situación 1 · Normal', desc: 'Atraso menor a 31 días', textClass: 'text-emerald-700 dark:text-emerald-400' },
  2: { label: 'Situación 2 · Riesgo bajo', desc: 'Atraso de 31 a 90 días', textClass: 'text-amber-700 dark:text-amber-400' },
  3: { label: 'Situación 3 · Riesgo medio', desc: 'Atraso de 90 a 180 días', textClass: 'text-amber-700 dark:text-amber-400' },
  4: { label: 'Situación 4 · Riesgo alto', desc: 'Atraso de 180 días a 1 año', textClass: 'text-red-700 dark:text-red-400' },
  5: { label: 'Situación 5 · Irrecuperable', desc: 'Atraso superior a 1 año', textClass: 'text-red-700 dark:text-red-400' },
  6: { label: 'Situación 6 · Irrec. técnica', desc: 'Disposición técnica', textClass: 'text-red-700 dark:text-red-400' },
};

function formatCuit(cuit: string): string {
  const digits = cuit.replace(/\D/g, '');
  if (digits.length !== 11) return cuit;
  return `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`;
}

function formatPeriodo(periodo: string): string {
  if (periodo.length !== 6) return periodo;
  const year = periodo.slice(0, 4);
  const month = Number(periodo.slice(4, 6)) - 1;
  const date = new Date(Date.UTC(Number(year), month, 1));
  if (Number.isNaN(date.getTime())) return periodo;
  return new Intl.DateTimeFormat('es-AR', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function PersonasView({
  initialCuit = '',
  darkMode,
}: {
  initialCuit?: string;
  darkMode: boolean;
}) {
  const [input, setInput] = useState(initialCuit ? formatCuit(initialCuit) : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BcraDeudoresResponse | null>(null);
  const [expandedPeriodo, setExpandedPeriodo] = useState<string | null>(null);

  const [arcaStatus, setArcaStatus] = useState<ArcaStatusResponse | null>(null);
  const [arcaResult, setArcaResult] = useState<ArcaPadronResponse | null>(null);
  const [arcaLoading, setArcaLoading] = useState(false);
  const [arcaError, setArcaError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/arca/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setArcaStatus(data as ArcaStatusResponse);
      })
      .catch(() => {});
  }, []);

  const runLookup = useCallback(async (rawValue: string) => {
    const digits = rawValue.replace(/\D/g, '');
    if (!/^\d{11}$/.test(digits)) {
      setError('Ingresá un CUIT, CUIL o CDI válido de 11 dígitos (con o sin guiones).');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setExpandedPeriodo(null);
    setArcaResult(null);
    setArcaError(null);

    try {
      const bcraPromise = fetch(`/api/bcra/deudores/${digits}`).then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || 'No se pudo consultar la API del BCRA.');
        return json as BcraDeudoresResponse;
      });

      const shouldFetchArca = arcaStatus?.configured ?? false;
      if (shouldFetchArca) {
        setArcaLoading(true);
        fetch(`/api/arca/padron/${digits}`)
          .then(async (res) => {
            const json = await res.json();
            if (!res.ok) throw new Error(json?.error || 'No se pudo consultar el padrón de ARCA.');
            setArcaResult(json as ArcaPadronResponse);
          })
          .catch((err) => {
            setArcaError((err as Error).message || 'Error al consultar ARCA.');
          })
          .finally(() => setArcaLoading(false));
      }

      setResult(await bcraPromise);
    } catch (err) {
      setError((err as Error).message || 'Error al consultar la Central de Deudores del BCRA.');
    } finally {
      setLoading(false);
    }
  }, [arcaStatus]);

  useEffect(() => {
    if (initialCuit && /^\d{11}$/.test(initialCuit.replace(/\D/g, ''))) {
      setInput(formatCuit(initialCuit));
      runLookup(initialCuit);
    }
  }, [initialCuit, runLookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(input);
  };

  const chartSeries = useMemo(() => {
    if (!result) return [];
    return [...result.historicas]
      .sort((a, b) => a.periodo.localeCompare(b.periodo))
      .map((p) => ({
        periodo: p.periodo,
        label: formatPeriodo(p.periodo),
        totalARS: p.totalMiles * 1000,
      }));
  }, [result]);

  const handleExportCsv = () => {
    if (!result) return;
    const rows: Array<Array<string | number>> = [];
    for (const p of result.historicas) {
      for (const ent of p.entidades) {
        rows.push([
          formatCuit(result.identificacion),
          result.denominacion ?? '',
          p.periodo,
          ent.entidad,
          ent.situacion,
          ent.montoMiles,
          ent.montoMiles * 1000,
          ent.enRevision ? 'Sí' : 'No',
          ent.procesoJud ? 'Sí' : 'No',
        ]);
      }
    }
    downloadCSV(
      `bcra-deudores-${result.identificacion}.csv`,
      ['CUIT', 'Denominación', 'Período', 'Entidad', 'Situación', 'Monto (miles ARS)', 'Monto (ARS)', 'En revisión', 'Proceso judicial'],
      rows,
    );
  };

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';

  const peorInfo = result?.actual ? (SITUACION_INFO[result.actual.peorSituacion] ?? SITUACION_INFO[0]) : null;

  return (
    <div className="space-y-6">
      <SectionIntro
        title="Consulta por CUIT / CUIL (BCRA)"
        subtitle="Consultá en tiempo real la Central de Deudores, el historial de 24 meses y cheques rechazados desde la API pública del Banco Central (api.bcra.gob.ar)."
        actions={
          result && result.historicas.length > 0 ? (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          ) : undefined
        }
      />

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <label htmlFor="cuit-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
          CUIT, CUIL o CDI (11 dígitos)
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="cuit-input"
              type="text"
              inputMode="numeric"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ej.: 20-12345678-9 o 20123456789"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Consultando…
              </>
            ) : (
              'Consultar BCRA'
            )}
          </button>
        </div>
        <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
          Los montos informados por la API oficial del BCRA se expresan en miles de pesos; aquí se muestran convertidos a ARS. Las búsquedas no se guardan en el navegador.
        </p>
      </form>

      {error && <ErrorState message={error} onRetry={() => runLookup(input)} />}

      {/* Padrón Fiscal ARCA (ex AFIP) */}
      {(result || arcaLoading || arcaResult || arcaError) && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Padrón Fiscal — ARCA (Constancia de Inscripción)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Web Service oficial <span className="font-mono">ws_sr_constancia_inscripcion</span> vía servidor
              </p>
            </div>
            {arcaStatus && (
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {arcaStatus.configured ? `Entorno: ${arcaStatus.environment}` : 'Pendiente de configurar'}
              </span>
            )}
          </div>

          {!arcaStatus?.configured ? (
            <div className="px-5 py-5 text-sm text-slate-600 dark:text-slate-400">
              <p>
                Para mostrar domicilio fiscal, estado de clave, categoría de monotributo, impuestos y actividades de cualquier CUIT, agregá estas variables de entorno en los secretos del servidor y reiniciá la app:
              </p>
              <ul className="mt-3 space-y-1 font-mono text-xs text-slate-800 dark:text-slate-200">
                <li>AFIP_SDK_ACCESS_TOKEN (token de app.afipsdk.com)</li>
                <li>AFIP_CUIT (tu CUIT de 11 dígitos; en entorno dev puede omitirse)</li>
                <li>AFIP_ENV (dev para pruebas o prod para producción)</li>
              </ul>
            </div>
          ) : arcaLoading ? (
            <div className="flex items-center gap-2 px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
              Consultando constancia en ARCA…
            </div>
          ) : arcaError ? (
            <p className="px-5 py-5 text-sm text-red-700 dark:text-red-400">{arcaError}</p>
          ) : arcaResult ? (
            <div className="space-y-5 p-5">
              {arcaResult.errorMensajes.length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Observaciones de ARCA: {arcaResult.errorMensajes.join(' · ')}
                </p>
              )}

              {!arcaResult.encontrado ? (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  ARCA no devolvió datos generales de constancia para este CUIT.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Denominación fiscal</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {arcaResult.denominacion ? safeTitleFromAllCaps(arcaResult.denominacion) : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Estado de clave</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {arcaResult.estadoClave || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Tipo de persona / clave</p>
                      <p className="mt-1 text-sm text-slate-900 dark:text-slate-100">
                        {[arcaResult.tipoPersona, arcaResult.tipoClave].filter(Boolean).join(' · ') || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Monotributo</p>
                      <p className="mt-1 text-sm text-slate-900 dark:text-slate-100">
                        {arcaResult.monotributo
                          ? `Cat. ${arcaResult.monotributo.categoria ?? '—'}${arcaResult.monotributo.descripcionCategoria ? ` · ${arcaResult.monotributo.descripcionCategoria}` : ''}`
                          : 'No inscripto / Rég. gral.'}
                      </p>
                    </div>
                  </div>

                  {arcaResult.domicilioFiscal && (
                    <div className="border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Domicilio fiscal</p>
                      <p className="mt-1 text-slate-900 dark:text-slate-100">
                        {[
                          arcaResult.domicilioFiscal.direccion,
                          arcaResult.domicilioFiscal.localidad,
                          arcaResult.domicilioFiscal.provincia,
                          arcaResult.domicilioFiscal.codPostal ? `CP ${arcaResult.domicilioFiscal.codPostal}` : null,
                        ]
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </p>
                    </div>
                  )}

                  {arcaResult.impuestos.length > 0 && (
                    <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Impuestos registrados ({arcaResult.impuestos.length})
                      </p>
                      <ul className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                        {arcaResult.impuestos.map((imp) => (
                          <li key={String(imp.id)} className="flex items-center justify-between gap-4 py-2">
                            <span className="text-slate-800 dark:text-slate-200">{imp.descripcion}</span>
                            <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                              ID {imp.id}
                              {imp.periodo ? ` · ${imp.periodo}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {arcaResult.actividades.length > 0 && (
                    <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Actividades económicas ({arcaResult.actividades.length})
                      </p>
                      <ul className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                        {arcaResult.actividades.map((act) => (
                          <li key={String(act.id)} className="flex items-center justify-between gap-4 py-2">
                            <span className="text-slate-800 dark:text-slate-200">{act.descripcion}</span>
                            <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                              Cód. {act.id}
                              {act.periodo ? ` · ${act.periodo}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : null}
        </section>
      )}

      {!loading && !error && !result && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            title="Ingresá un CUIT / CUIL para comenzar"
            description="Vas a poder ver la situación crediticia actual, las entidades informantes, la evolución histórica de los últimos 24 meses y si existen cheques rechazados."
          />
        </div>
      )}

      {result && !result.encontrado && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            title={`Sin registros para ${formatCuit(result.identificacion)}`}
            description="La Central de Deudores del BCRA no informó deudas activas, historial reciente ni cheques rechazados para esta identificación."
          />
        </div>
      )}

      {result && result.encontrado && (
        <div className="space-y-6">
          {/* Identity & KPI Strip */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Identificación <span className="font-mono">{formatCuit(result.identificacion)}</span>
              {result.actual ? ` · Último período informado: ${formatPeriodo(result.actual.periodo)}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {result.denominacion ? safeTitleFromAllCaps(result.denominacion) : 'Sin denominación informada'}
            </h2>

            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Deuda total actual</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                  {result.actual ? formatARS(result.actual.totalMiles * 1000, 0) : formatARS(0, 0)}
                </p>
                {result.actual && (
                  <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {result.actual.totalMiles.toLocaleString('es-AR')} miles ARS
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Peor situación actual</p>
                <p className={`mt-1 text-base font-semibold ${peorInfo?.textClass ?? 'text-slate-900 dark:text-slate-100'}`}>
                  {peorInfo ? peorInfo.label : 'Sin deuda informada'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {peorInfo ? peorInfo.desc : 'No registra deudas vigentes'}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Entidades actuales</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                  {result.actual?.entidades.length ?? 0}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {result.historicas.length} períodos en el historial
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cheques rechazados</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                  {result.chequesRechazados.length}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {result.chequesRechazados.length === 0 ? 'Sin registros' : 'Ver detalle abajo'}
                </p>
              </div>
            </div>
          </section>

          {/* Current Debts Table */}
          {result.actual && result.actual.entidades.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Situación actual por entidad ({formatPeriodo(result.actual.periodo)})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="px-5 py-2.5">Entidad</th>
                      <th className="px-4 py-2.5">Situación</th>
                      <th className="px-4 py-2.5 text-right">Monto (ARS)</th>
                      <th className="px-4 py-2.5 text-right">Días atraso</th>
                      <th className="px-5 py-2.5">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {result.actual.entidades.map((e, idx) => {
                      const info = SITUACION_INFO[e.situacion] ?? SITUACION_INFO[0];
                      const flags: string[] = [];
                      if (e.refinanciaciones) flags.push('Refinanciación');
                      if (e.recategorizacionOblig) flags.push('Recategorización oblig.');
                      if (e.situacionJuridica) flags.push('Situación jurídica');
                      if (e.irrecDisposicionTecnica) flags.push('Irrec. disp. técnica');
                      if (e.enRevision) flags.push('En revisión');
                      if (e.procesoJud) flags.push('Proceso judicial');
                      return (
                        <tr key={`${e.entidad}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                            {safeTitleFromAllCaps(e.entidad)}
                          </td>
                          <td className={`px-4 py-3 text-xs font-medium ${info.textClass}`}>
                            {info.label}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                            {formatARS(e.montoMiles * 1000, 0)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                            {e.diasAtrasoPago}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                            {flags.length > 0 ? flags.join(' · ') : 'Sin observaciones'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Historical Chart */}
          {chartSeries.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Evolución histórica de deuda informada (últimos {chartSeries.length} períodos)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Suma mensual total en pesos argentinos (ARS) reportada por todas las entidades
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartSeries} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={22}
                    />
                    <YAxis
                      tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                      tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <Tooltip
                      content={
                        <ChartTooltipBox formatValue={(v) => formatARS(v, 0)} />
                      }
                    />
                    <Bar
                      dataKey="totalARS"
                      name="Deuda total"
                      fill={darkMode ? '#38bdf8' : '#0284c7'}
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Historical Periods Accordion */}
          {result.historicas.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Detalle por período
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hacé clic en un mes para ver las entidades informantes de ese período
                </p>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {result.historicas.map((p) => {
                  const isOpen = expandedPeriodo === p.periodo;
                  return (
                    <li key={p.periodo}>
                      <button
                        type="button"
                        onClick={() => setExpandedPeriodo(isOpen ? null : p.periodo)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {p.periodo}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {formatPeriodo(p.periodo)}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            · {p.entidades.length} {p.entidades.length === 1 ? 'entidad' : 'entidades'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-medium text-slate-900 tabular-nums dark:text-slate-100">
                            {formatARS(p.totalMiles * 1000, 0)}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-slate-400" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                      </button>
                      {isOpen && (
                        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/40">
                          <div className="space-y-2">
                            {p.entidades.map((e, idx) => {
                              const info = SITUACION_INFO[e.situacion] ?? SITUACION_INFO[0];
                              return (
                                <div key={`${e.entidad}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span className="font-medium text-slate-800 dark:text-slate-200">
                                    {safeTitleFromAllCaps(e.entidad)}
                                  </span>
                                  <div className="flex items-center gap-4">
                                    <span className={info.textClass}>{info.label}</span>
                                    <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                                      {formatARS(e.montoMiles * 1000, 0)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Rejected checks */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cheques rechazados
              </h3>
            </div>
            {result.chequesRechazados.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-600 dark:text-slate-400">
                No se registran cheques rechazados para esta identificación en el BCRA.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="px-5 py-2.5">Fecha rechazo</th>
                      <th className="px-4 py-2.5">Causal</th>
                      <th className="px-4 py-2.5 text-right">N° cheque</th>
                      <th className="px-4 py-2.5 text-right">Monto</th>
                      <th className="px-5 py-2.5">Estado multa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {result.chequesRechazados.map((ch, idx) => (
                      <tr key={`${ch.nroCheque}-${idx}`}>
                        <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                          {formatDateES(ch.fechaRechazo)}
                        </td>
                        <td className="px-4 py-3 text-slate-800 dark:text-slate-200">{ch.causal}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {ch.nroCheque}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                          {formatARS(ch.monto, 2)}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {ch.estadoMulta || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
