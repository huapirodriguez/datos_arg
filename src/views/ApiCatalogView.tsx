import { Check, Copy, ExternalLink, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState, ErrorState, LoadingRows, SectionIntro } from '../components/States';
import { normalizeText } from '../lib/format';
import type { ApiDocSite, ApiTab } from '../types/data';

const ARGENTINADATOS_ENDPOINTS = [
  { key: 'dolares_blue', label: 'Dólar Blue (histórico)', path: '/v1/cotizaciones/dolares/blue' },
  { key: 'dolarapi', label: 'Dólares en vivo (dolarapi.com)', path: 'dolarapi.com/v1/dolares' },
  { key: 'monedas', label: 'Otras monedas oficiales', path: '/v1/cotizaciones' },
  { key: 'inflacion', label: 'Inflación mensual (IPC)', path: '/v1/finanzas/indices/inflacion' },
  { key: 'inflacion_interanual', label: 'Inflación interanual', path: '/v1/finanzas/indices/inflacionInteranual' },
  { key: 'riesgo_pais', label: 'Riesgo país (último)', path: '/v1/finanzas/indices/riesgo-pais/ultimo' },
  { key: 'uva', label: 'Índice UVA', path: '/v1/finanzas/indices/uva' },
  { key: 'cer', label: 'Coeficiente CER', path: '/v1/finanzas/indices/cer' },
  { key: 'plazo_fijo', label: 'Tasas Plazo Fijo', path: '/v1/finanzas/tasas/plazoFijo' },
  { key: 'depositos_30', label: 'Depósitos 30 días (BCRA)', path: '/v1/finanzas/tasas/depositos30Dias' },
  { key: 'rendimientos', label: 'Rendimientos billeteras/cripto', path: '/v1/finanzas/rendimientos' },
  { key: 'fci_mercado_dinero', label: 'FCI Mercado de Dinero', path: '/v1/finanzas/fci/mercadoDinero/ultimo' },
  { key: 'fci_renta_fija', label: 'FCI Renta Fija', path: '/v1/finanzas/fci/rentaFija/ultimo' },
  { key: 'senadores', label: 'Senadores', path: '/v1/senado/senadores' },
  { key: 'senado_bloques', label: 'Bloques del Senado', path: '/v1/senado/bloques' },
  { key: 'diputados', label: 'Diputados', path: '/v1/diputados/diputados' },
  { key: 'feriados_2026', label: 'Feriados 2026', path: '/v1/feriados/2026' },
  { key: 'eventos_presidenciales', label: 'Eventos presidenciales', path: '/v1/eventos/presidenciales' },
];

export function ApiCatalogView({
  initialTab = 'apidocs',
  initialQuery = '',
}: {
  initialTab?: ApiTab;
  initialQuery?: string;
}) {
  const [tab, setTab] = useState<ApiTab>(initialTab);
  const [sites, setSites] = useState<ApiDocSite[]>([]);
  const [loadingSites, setLoadingSites] = useState(true);
  const [sitesError, setSitesError] = useState<string | null>(null);
  const [tag, setTag] = useState('Todas');
  const [query, setQuery] = useState(initialTab === 'apidocs' ? initialQuery : '');

  const [selectedEndpoint, setSelectedEndpoint] = useState('riesgo_pais');
  const [previewData, setPreviewData] = useState<{
    sourceUrl: string;
    totalRecords: number;
    preview: unknown;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
    if (initialTab === 'apidocs' && initialQuery) setQuery(initialQuery);
  }, [initialTab, initialQuery]);

  useEffect(() => {
    const loadSites = async () => {
      setLoadingSites(true);
      setSitesError(null);
      try {
        const res = await fetch('/api/apidocs');
        if (!res.ok) throw new Error('Error');
        const json = (await res.json()) as { sites: ApiDocSite[] };
        setSites(json.sites);
      } catch {
        setSitesError('No se pudo cargar el directorio de apidocs.ar.');
      } finally {
        setLoadingSites(false);
      }
    };
    loadSites();
  }, []);

  useEffect(() => {
    if (tab !== 'argentinadatos') return;
    const loadPreview = async () => {
      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const res = await fetch(`/api/raw-preview?endpoint=${encodeURIComponent(selectedEndpoint)}`);
        if (!res.ok) throw new Error('Error');
        setPreviewData(await res.json());
      } catch {
        setPreviewError('No se pudo consultar este endpoint en este momento.');
        setPreviewData(null);
      } finally {
        setPreviewLoading(false);
      }
    };
    loadPreview();
  }, [tab, selectedEndpoint]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const s of sites) {
      for (const t of s.tags) set.add(t);
    }
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [sites]);

  const filteredSites = useMemo(() => {
    const q = normalizeText(query);
    return sites.filter((s) => {
      if (tag !== 'Todas' && !s.tags.includes(tag)) return false;
      if (q && !normalizeText(`${s.name} ${s.description} ${s.tags.join(' ')} ${s.subdomain}`).includes(q)) {
        return false;
      }
      return true;
    });
  }, [sites, tag, query]);

  const copyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <div className="space-y-6">
      <SectionIntro
        title="APIs y documentación abierta"
        subtitle="Catálogo OpenAPI de apidocs.ar (20 APIs argentinas) e inspector JSON en vivo de argentinadatos.com y dolarapi.com."
      />

      <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab('apidocs')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
            tab === 'apidocs'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
          }`}
        >
          apidocs.ar ({sites.length || 20})
        </button>
        <button
          type="button"
          onClick={() => setTab('argentinadatos')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
            tab === 'argentinadatos'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
          }`}
        >
          Inspector JSON en vivo
        </button>
      </div>

      {tab === 'apidocs' ? (
        sitesError && sites.length === 0 ? (
          <ErrorState message={sitesError} />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-1.5">
                {allTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTag(t)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      tag === t
                        ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="relative w-full lg:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar API…"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            {loadingSites ? (
              <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <LoadingRows rows={8} />
              </div>
            ) : filteredSites.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <EmptyState
                  title="Sin APIs que coincidan"
                  description="Probá seleccionando otra categoría o limpiando el filtro."
                  actionLabel="Ver todas"
                  onAction={() => {
                    setTag('Todas');
                    setQuery('');
                  }}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredSites.map((s) => (
                  <article
                    key={s.subdomain}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{s.tags.join(' · ')}</p>
                      <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                        {s.name}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{s.description}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3.5 text-xs font-medium dark:border-slate-800">
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-700 hover:underline dark:text-sky-400"
                      >
                        Documentación
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <a
                        href={s.openapiUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-slate-600 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-slate-100"
                      >
                        openapi.json
                      </a>
                      {s.mode !== 'external' && (
                        <a
                          href={s.llmsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-slate-600 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-slate-100"
                        >
                          llms.txt
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Endpoints activos</h2>
            </div>
            <ul className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80">
              {ARGENTINADATOS_ENDPOINTS.map((ep) => {
                const isSelected = selectedEndpoint === ep.key;
                return (
                  <li key={ep.key}>
                    <button
                      type="button"
                      onClick={() => setSelectedEndpoint(ep.key)}
                      className={`w-full px-5 py-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-sky-50 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200'
                          : 'text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <p className="text-sm font-medium">{ep.label}</p>
                      <p className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                        {ep.path}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs text-slate-600 dark:text-slate-300">
                  {previewData?.sourceUrl ?? 'Consultando…'}
                </p>
                {previewData && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {previewData.totalRecords.toLocaleString('es-AR')} registros totales · mostrando muestra
                  </p>
                )}
              </div>
              {previewData && (
                <button
                  type="button"
                  onClick={() => copyText(previewData.sourceUrl, selectedEndpoint)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copiedKey === selectedEndpoint ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar URL
                    </>
                  )}
                </button>
              )}
            </div>
            <div className="max-h-[540px] flex-1 overflow-auto bg-slate-950 p-5 text-slate-100">
              {previewLoading ? (
                <p className="font-mono text-xs text-slate-400">Obteniendo respuesta JSON…</p>
              ) : previewError ? (
                <p className="font-mono text-xs text-red-400">{previewError}</p>
              ) : (
                <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                  {JSON.stringify(previewData?.preview ?? {}, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
