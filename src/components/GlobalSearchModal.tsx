import { ArrowRight, Clock, Loader2, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_LABELS } from '../lib/format';
import type { SearchResponse, SearchResultItem } from '../types/data';

const SUGGESTED_QUERIES = ['blue', 'La Libertad Avanza', 'Córdoba', 'Nación', 'Fiwind', 'Carnaval', 'EUR', 'Milei'];
const RECENT_KEY = 'argentinadatos_recent_searches';

function readRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(q: string) {
  const trimmed = q.trim();
  if (trimmed.length < 2) return;
  if (trimmed.replace(/\D/g, '').length === 11) return;
  try {
    const prev = readRecentSearches().filter((x) => x.toLowerCase() !== trimmed.toLowerCase());
    localStorage.setItem(RECENT_KEY, JSON.stringify([trimmed, ...prev].slice(0, 5)));
  } catch {
    // ignore storage errors
  }
}

export function GlobalSearchModal({
  open,
  initialQuery = '',
  onClose,
  onSelectResult,
}: {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
  onSelectResult: (item: SearchResultItem) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setActiveCategory('all');
      setSelectedIndex(0);
      setRecent(readRecentSearches());
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResponse(null);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Error al buscar en los datasets.');
        const data = (await res.json()) as SearchResponse;
        setResponse(data);
        setSelectedIndex(0);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('No pudimos completar la búsqueda. Intentá nuevamente.');
        }
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const categories = useMemo(() => {
    if (!response) return [];
    return Object.entries(response.groupedCounts).sort((a, b) => b[1] - a[1]);
  }, [response]);

  const visibleResults = useMemo(() => {
    if (!response) return [];
    if (activeCategory === 'all') return response.results;
    return response.results.filter((r) => r.category === activeCategory);
  }, [response, activeCategory]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown' && visibleResults.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % visibleResults.length);
      } else if (e.key === 'ArrowUp' && visibleResults.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + visibleResults.length) % visibleResults.length);
      } else if (e.key === 'Enter' && visibleResults[selectedIndex]) {
        e.preventDefault();
        saveRecentSearch(query);
        onSelectResult(visibleResults[selectedIndex]);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, visibleResults, selectedIndex, query, onClose, onSelectResult]);

  if (!open) return null;

  const handleChoose = (item: SearchResultItem) => {
    saveRecentSearch(query);
    onSelectResult(item);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 px-4 pt-14 pb-6 backdrop-blur-[2px] sm:pt-20"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Buscar datos de Argentina"
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Search className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveCategory('all');
            }}
            placeholder="Buscar diputados, senadores, dólares, bancos, FCI, feriados…"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base dark:text-slate-100"
          />
          {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-600 dark:text-sky-400" />}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md border border-slate-200 px-2 py-1 font-mono text-xs text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Esc
          </button>
        </div>

        {/* Category Filter Bar */}
        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 px-4 py-2 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setSelectedIndex(0);
              }}
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                activeCategory === 'all'
                  ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              Todos ({response?.total ?? 0})
            </button>
            {categories.map(([cat, count]) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setSelectedIndex(0);
                }}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeCategory === cat
                    ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {CATEGORY_LABELS[cat] ?? cat} ({count})
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {error && (
            <div className="px-5 py-8 text-center text-sm text-red-600 dark:text-red-400">{error}</div>
          )}

          {!query.trim() || query.trim().length < 2 ? (
            <div className="space-y-6 p-5">
              {recent.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Búsquedas recientes</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {recent.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setQuery(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Consultas sugeridas</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {SUGGESTED_QUERIES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setQuery(s)}
                      className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Buscá en simultáneo entre cotizaciones de dólares, monedas, 1.458 diputados, 1.378 senadores, bloques parlamentarios, bancos, billeteras cripto, FCI, feriados y eventos presidenciales.
              </div>
            </div>
          ) : loading && !response ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Buscando en datasets públicos…
            </div>
          ) : visibleResults.length === 0 && !loading ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Sin resultados para «{query.trim()}»
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Probá con el apellido de un legislador, una provincia, un banco o una moneda.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {visibleResults.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => handleChoose(item)}
                      className={`flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-sky-50/80 dark:bg-sky-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {item.title}
                          </span>
                          <span className="shrink-0 text-xs text-sky-700 dark:text-sky-400">
                            {CATEGORY_LABELS[item.category] ?? item.category}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        {item.valueText && (
                          <span className="font-mono text-xs font-medium text-slate-800 tabular-nums dark:text-slate-200">
                            {item.valueText}
                          </span>
                        )}
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer hints */}
        <div className="hidden items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-xs text-slate-500 sm:flex dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">
          <span>↑ ↓ navegar · Enter abrir · Esc cerrar</span>
          <span className="font-mono">api.argentinadatos.com</span>
        </div>
      </div>
    </div>
  );
}
