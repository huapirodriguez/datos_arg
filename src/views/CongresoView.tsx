import { Download, Mail, Phone, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltipBox, EmptyState, ErrorState, LoadingRows, SectionIntro } from '../components/States';
import {
  downloadCSV,
  formatCompactARS,
  formatDateES,
  formatNumber,
  getInitials,
} from '../lib/format';
import type {
  CongresoListResponse,
  CongresoTab,
  DiputadoRecord,
  SenadoBloque,
  SenadorRecord,
} from '../types/data';

function LegislatorAvatar({ name, src }: { name: string; src: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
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
      className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
    />
  );
}

export function CongresoView({
  initialTab = 'diputados',
  initialQuery = '',
  refreshToken,
  darkMode,
}: {
  initialTab?: CongresoTab;
  initialQuery?: string;
  refreshToken: number;
  darkMode: boolean;
}) {
  const [tab, setTab] = useState<CongresoTab>(initialTab);
  const [scope, setScope] = useState<'vigentes' | 'todos'>('vigentes');
  const [query, setQuery] = useState(initialQuery);
  const [provincia, setProvincia] = useState('');
  const [bloque, setBloque] = useState('');

  const [dipData, setDipData] = useState<CongresoListResponse<DiputadoRecord> | null>(null);
  const [senData, setSenData] = useState<CongresoListResponse<SenadorRecord> | null>(null);
  const [bloques, setBloques] = useState<SenadoBloque[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDip, setSelectedDip] = useState<DiputadoRecord | null>(null);
  const [selectedSen, setSelectedSen] = useState<SenadorRecord | null>(null);

  useEffect(() => {
    setTab(initialTab);
    if (initialQuery) {
      setQuery(initialQuery);
    }
  }, [initialTab, initialQuery]);

  useEffect(() => {
    if (tab === 'bloques') {
      const loadBloques = async () => {
        setLoading(true);
        setError(null);
        try {
          const res = await fetch('/api/congreso/bloques');
          if (!res.ok) throw new Error('Error');
          const json = (await res.json()) as { bloques: SenadoBloque[] };
          setBloques(json.bloques);
        } catch {
          setError('No se pudieron cargar los bloques del Senado.');
        } finally {
          setLoading(false);
        }
      };
      loadBloques();
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ scope, q: query, provincia, bloque });
        const endpoint = tab === 'diputados' ? '/api/congreso/diputados' : '/api/congreso/senadores';
        const res = await fetch(`${endpoint}?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Error');
        if (tab === 'diputados') {
          setDipData((await res.json()) as CongresoListResponse<DiputadoRecord>);
        } else {
          setSenData((await res.json()) as CongresoListResponse<SenadorRecord>);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('No se pudo cargar la nómina legislativa.');
        }
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tab, scope, query, provincia, bloque, refreshToken]);

  const activeData = tab === 'diputados' ? dipData : tab === 'senadores' ? senData : null;

  const handleTabChange = (next: CongresoTab) => {
    setTab(next);
    setProvincia('');
    setBloque('');
    setSelectedDip(null);
    setSelectedSen(null);
  };

  const handleExportCsv = () => {
    if (tab === 'diputados' && dipData) {
      downloadCSV(
        `diputados-${scope}.csv`,
        ['Nombre', 'Provincia', 'Bloque', 'Banca', 'Estado', 'Inicio Mandato', 'Cese'],
        dipData.items.map((d) => [
          d.nombreCompleto,
          d.provincia,
          d.bloque,
          d.banca,
          d.vigente ? 'Vigente' : 'Histórico',
          d.periodoInicio?.slice(0, 10) ?? '',
          d.ceseFecha?.slice(0, 10) ?? '',
        ]),
      );
    } else if (tab === 'senadores' && senData) {
      downloadCSV(
        `senadores-${scope}.csv`,
        ['Nombre', 'Provincia', 'Bloque', 'Partido', 'Estado', 'Inicio', 'Fin Legal'],
        senData.items.map((s) => [
          s.nombre,
          s.provincia,
          s.bloque,
          s.partido,
          s.vigente ? 'Vigente' : 'Histórico',
          s.periodoInicio ?? '',
          s.periodoFin ?? '',
        ]),
      );
    }
  };

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';

  return (
    <div className="space-y-6">
      <SectionIntro
        title="Congreso de la Nación"
        subtitle="Buscador de diputados nacionales, senadores y composición de bloques con nómina vigente e histórica."
        actions={
          tab !== 'bloques' ? (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!activeData || activeData.items.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          ) : undefined
        }
      />

      {/* Tabs + Scope toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {[
            { id: 'diputados' as CongresoTab, label: 'Diputados' },
            { id: 'senadores' as CongresoTab, label: 'Senadores' },
            { id: 'bloques' as CongresoTab, label: 'Bloques del Senado' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabChange(item.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab !== 'bloques' && (
          <div className="inline-flex items-center gap-1 self-start rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setScope('vigentes')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                scope === 'vigentes'
                  ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Vigentes {activeData ? `(${activeData.vigentesCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setScope('todos')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                scope === 'todos'
                  ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Histórico {activeData ? `(${formatNumber(activeData.total, 0)})` : ''}
            </button>
          </div>
        )}
      </div>

      {tab === 'bloques' ? (
        error && bloques.length === 0 ? (
          <ErrorState message={error} />
        ) : (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Bloques parlamentarios del Senado ({bloques.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Integrantes, presidencia, agentes asignados y estimación mensual bruta (escala oficial)
              </p>
            </div>
            {loading ? (
              <LoadingRows rows={8} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="px-5 py-2.5">Bloque</th>
                      <th className="px-4 py-2.5">Presidencia</th>
                      <th className="px-4 py-2.5 text-right">Bancas</th>
                      <th className="px-4 py-2.5 text-right">Agentes</th>
                      <th className="px-5 py-2.5 text-right">Gasto bruto est.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {bloques.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {b.nombre}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {b.presidente || '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {b.integrantes}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {b.agentes || '—'}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                          {b.brutoMensualEstimado > 0 ? formatCompactARS(b.brutoMensualEstimado) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )
      ) : (
        <>
          {/* Block Breakdown Chart */}
          {activeData && activeData.bloqueBreakdown.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Principales bloques — {tab === 'diputados' ? 'Diputados' : 'Senadores'} ({scope})
              </h2>
              <div className="mt-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeData.bloqueBreakdown.slice(0, 8)}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="bloque"
                      width={175}
                      tick={{ fontSize: 11, fill: axisColor }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => {
                        const s = String(v);
                        return s.length > 26 ? `${s.slice(0, 24)}…` : s;
                      }}
                    />
                    <Tooltip
                      content={
                        <ChartTooltipBox formatValue={(v) => `${v} bancas`} />
                      }
                    />
                    <Bar dataKey="count" name="Bancas" fill={darkMode ? '#38bdf8' : '#0284c7'} radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Filters & Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-1 gap-3 border-b border-slate-200 px-5 py-4 md:grid-cols-4 dark:border-slate-800">
              <div className="relative md:col-span-2">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Buscar ${tab === 'diputados' ? 'diputado' : 'senador'}, provincia o bloque…`}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <select
                value={provincia}
                onChange={(e) => setProvincia(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">Todas las provincias</option>
                {activeData?.provincias.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={bloque}
                onChange={(e) => setBloque(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">Todos los bloques</option>
                {activeData?.bloques.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {activeData && (
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-2 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                <span>
                  Mostrando <strong className="font-mono tabular-nums">{activeData.filteredCount}</strong> resultados
                </span>
                {(query || provincia || bloque) && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setProvincia('');
                      setBloque('');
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
            ) : tab === 'diputados' && dipData ? (
              dipData.items.length === 0 ? (
                <EmptyState
                  title="Sin diputados para ese filtro"
                  description="Probá ajustando la provincia, el bloque o el texto de búsqueda."
                  actionLabel="Restablecer filtros"
                  onAction={() => {
                    setQuery('');
                    setProvincia('');
                    setBloque('');
                  }}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="px-5 py-2.5">Diputado/a</th>
                        <th className="px-4 py-2.5">Provincia</th>
                        <th className="px-4 py-2.5">Bloque</th>
                        <th className="px-5 py-2.5 text-right">Mandato</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {dipData.items.map((d) => (
                        <tr
                          key={d.id}
                          onClick={() => setSelectedDip(d)}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <LegislatorAvatar name={d.nombreCompleto} src={d.foto} />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                                  {d.nombreCompleto}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {d.vigente ? 'Vigente' : 'Histórico'}
                                  {d.banca ? ` · Banca ${d.banca}` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{d.provincia}</td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{d.bloque}</td>
                          <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {d.periodoInicio?.slice(0, 4) ?? '—'}–{d.ceseFecha?.slice(0, 4) ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : tab === 'senadores' && senData ? (
              senData.items.length === 0 ? (
                <EmptyState
                  title="Sin senadores para ese filtro"
                  description="Probá ajustando la provincia, el bloque o el texto de búsqueda."
                  actionLabel="Restablecer filtros"
                  onAction={() => {
                    setQuery('');
                    setProvincia('');
                    setBloque('');
                  }}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="px-5 py-2.5">Senador/a</th>
                        <th className="px-4 py-2.5">Provincia</th>
                        <th className="px-4 py-2.5">Bloque</th>
                        <th className="px-5 py-2.5 text-right">Período</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {senData.items.map((s) => (
                        <tr
                          key={s.id}
                          onClick={() => setSelectedSen(s)}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <LegislatorAvatar name={s.nombre} src={s.foto} />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                                  {s.nombre}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {s.vigente ? 'Vigente' : 'Histórico'} · {s.partido}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{s.provincia}</td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{s.bloque}</td>
                          <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {s.periodoInicio?.slice(0, 4) ?? '—'}–{s.periodoFin?.slice(0, 4) ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : null}
          </section>
        </>
      )}

      {/* Detail Drawer */}
      {(selectedDip || selectedSen) && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
          onClick={() => {
            setSelectedDip(null);
            setSelectedSen(null);
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <LegislatorAvatar
                  name={selectedDip ? selectedDip.nombreCompleto : selectedSen!.nombre}
                  src={selectedDip ? selectedDip.foto : selectedSen!.foto}
                />
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    {selectedDip ? selectedDip.nombreCompleto : selectedSen!.nombre}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedDip ? 'Cámara de Diputados' : 'Senado de la Nación'} ·{' '}
                    {(selectedDip ? selectedDip.vigente : selectedSen!.vigente) ? 'Vigente' : 'Histórico'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDip(null);
                  setSelectedSen(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                aria-label="Cerrar detalle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-5 space-y-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Provincia</dt>
                <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
                  {selectedDip ? selectedDip.provincia : selectedSen!.provincia}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Bloque político</dt>
                <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
                  {selectedDip ? selectedDip.bloque : selectedSen!.bloque}
                </dd>
              </div>
              {selectedSen && (
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Partido</dt>
                  <dd className="mt-0.5 text-slate-900 dark:text-slate-100">{selectedSen.partido}</dd>
                </div>
              )}
              {selectedDip?.banca && (
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Banca</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 tabular-nums dark:text-slate-100">
                    #{selectedDip.banca}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Período de mandato</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-800 tabular-nums dark:text-slate-200">
                  {formatDateES(selectedDip ? selectedDip.periodoInicio : selectedSen!.periodoInicio)} —{' '}
                  {formatDateES(selectedDip ? selectedDip.ceseFecha : selectedSen!.periodoFin)}
                </dd>
              </div>
              {selectedSen?.email && (
                <div className="flex items-center gap-2 text-xs text-sky-700 dark:text-sky-400">
                  <Mail className="h-4 w-4 shrink-0" />
                  <a href={`mailto:${selectedSen.email}`} className="hover:underline">
                    {selectedSen.email}
                  </a>
                </div>
              )}
              {selectedSen?.telefono && (
                <div className="flex items-center gap-2 font-mono text-xs text-slate-700 dark:text-slate-300">
                  <Phone className="h-4 w-4 shrink-0" />
                  <span>{selectedSen.telefono}</span>
                </div>
              )}
              {selectedSen?.observaciones && (
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Observaciones</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {selectedSen.observaciones}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
