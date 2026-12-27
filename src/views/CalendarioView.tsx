import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState, ErrorState, LoadingRows, SectionIntro } from '../components/States';
import {
  capitalize,
  daysUntilDate,
  FERIADO_TIPO_LABELS,
  formatDateES,
  normalizeText,
} from '../lib/format';
import type { EventoPresidencial, FeriadoRecord } from '../types/data';

const YEARS = [2024, 2025, 2026, 2027];

export function CalendarioView({
  initialQuery = '',
  refreshToken,
}: {
  initialQuery?: string;
  refreshToken: number;
}) {
  const [year, setYear] = useState(2026);
  const [tipo, setTipo] = useState('todos');
  const [query, setQuery] = useState(initialQuery);

  const [feriados, setFeriados] = useState<FeriadoRecord[]>([]);
  const [eventos, setEventos] = useState<EventoPresidencial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [fRes, eRes] = await Promise.all([
          fetch(`/api/calendario/feriados?year=${year}`),
          fetch('/api/calendario/eventos'),
        ]);
        if (!fRes.ok || !eRes.ok) throw new Error('Error');
        const fJson = (await fRes.json()) as { feriados: FeriadoRecord[] };
        const eJson = (await eRes.json()) as { eventos: EventoPresidencial[] };
        setFeriados(fJson.feriados);
        setEventos(eJson.eventos);
      } catch {
        setError('No se pudo cargar el calendario de feriados y eventos.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [year, refreshToken]);

  const filteredFeriados = useMemo(() => {
    const q = normalizeText(query);
    return feriados.filter((f) => {
      if (tipo !== 'todos' && f.tipo !== tipo) return false;
      if (q && !normalizeText(`${f.nombre} ${f.tipo} ${f.fecha}`).includes(q)) return false;
      return true;
    });
  }, [feriados, tipo, query]);

  const filteredEventos = useMemo(() => {
    const q = normalizeText(query);
    if (!q) return eventos;
    return eventos.filter((e) => normalizeText(`${e.evento} ${e.tipo} ${e.fecha}`).includes(q));
  }, [eventos, query]);

  if (error && feriados.length === 0) {
    return <ErrorState message={error} />;
  }

  return (
    <div className="space-y-6">
      <SectionIntro
        title="Feriados y eventos presidenciales"
        subtitle="Calendario oficial de feriados nacionales por año e hitos presidenciales desde 1983."
      />

      {/* Year & filter toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {YEARS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                className={`rounded-md px-3 py-1 font-mono text-xs font-medium tabular-nums transition-colors ${
                  year === y
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="todos">Todos los tipos</option>
            <option value="inamovible">Inamovibles</option>
            <option value="trasladable">Trasladables</option>
            <option value="puente">Puente turístico</option>
            <option value="nolaborable">No laborables</option>
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar feriado o evento…"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Feriados */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Feriados nacionales {year} ({filteredFeriados.length})
            </h2>
          </div>
          {loading ? (
            <LoadingRows rows={8} />
          ) : filteredFeriados.length === 0 ? (
            <EmptyState
              title="Sin feriados para ese filtro"
              description="Cambiá el tipo o limpiá la búsqueda."
              actionLabel="Ver todos"
              onAction={() => {
                setTipo('todos');
                setQuery('');
              }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-5 py-2.5">Fecha</th>
                    <th className="px-4 py-2.5">Feriado</th>
                    <th className="px-4 py-2.5">Tipo</th>
                    <th className="px-5 py-2.5 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredFeriados.map((f, idx) => {
                    const days = daysUntilDate(f.fecha);
                    return (
                      <tr key={`${f.fecha}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums dark:text-slate-300">
                          {formatDateES(f.fecha)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {f.nombre}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {FERIADO_TIPO_LABELS[f.tipo] ?? capitalize(f.tipo)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                          {days < 0 ? (
                            <span className="text-slate-400">Pasado</span>
                          ) : days === 0 ? (
                            <span className="font-semibold text-sky-700 dark:text-sky-400">Hoy</span>
                          ) : (
                            <span className="text-sky-700 dark:text-sky-400">En {days} d</span>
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

        {/* Eventos presidenciales */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Eventos presidenciales
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Elecciones y asunciones desde 1983</p>
          </div>
          {loading ? (
            <LoadingRows rows={6} />
          ) : filteredEventos.length === 0 ? (
            <EmptyState
              title="Sin eventos que coincidan"
              description="Limpiá el filtro para ver la línea de tiempo completa."
            />
          ) : (
            <ul className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80">
              {filteredEventos.map((e, idx) => (
                <li key={`${e.fecha}-${idx}`} className="px-5 py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {e.evento}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                      {capitalize(e.tipo)}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {formatDateES(e.fecha)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
