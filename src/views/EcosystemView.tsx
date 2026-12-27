import { ArrowRight, ExternalLink, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorState, LoadingRows, SectionIntro } from '../components/States';
import { formatDateES, formatNumber } from '../lib/format';
import type { EcosystemRepo, NavSection } from '../types/data';

export function EcosystemView({
  onNavigate,
  refreshToken,
}: {
  onNavigate: (section: NavSection, subTab?: string) => void;
  refreshToken: number;
}) {
  const [repos, setRepos] = useState<EcosystemRepo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ecosystem');
        if (!res.ok) throw new Error('Error');
        const json = (await res.json()) as { repos: EcosystemRepo[] };
        setRepos(json.repos);
      } catch {
        setError('No se pudo cargar el listado de repositorios.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [refreshToken]);

  if (error && repos.length === 0) {
    return <ErrorState message={error} />;
  }

  return (
    <div className="space-y-6">
      <SectionIntro
        title="Repositorios integrados"
        subtitle="Ecosistema completo de proyectos de código abierto de enzonotario conectados a esta aplicación."
      />

      {loading && repos.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <LoadingRows rows={5} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {repos.map((repo) => (
            <article
              key={repo.slug}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {repo.roleLabel}
                      {repo.language ? ` · ${repo.language}` : ''}
                      {repo.updatedAt ? ` · Actualizado ${formatDateES(repo.updatedAt)}` : ''}
                    </p>
                    <h2 className="mt-1 truncate text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {repo.name}
                    </h2>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                    <Star className="h-3.5 w-3.5" />
                    {formatNumber(repo.stars, 0)}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {repo.description}
                </p>

                <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {repo.integrationNote}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs font-medium dark:border-slate-800">
                <div className="flex items-center gap-4">
                  <a
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 hover:underline dark:text-slate-300 dark:hover:text-slate-100"
                  >
                    GitHub
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  {repo.homepage && (
                    <a
                      href={repo.homepage}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-slate-100"
                    >
                      Sitio web
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                {repo.kind !== 'desktop' && repo.targetSection && (
                  <button
                    type="button"
                    onClick={() => onNavigate(repo.targetSection!, repo.targetSubTab)}
                    className="inline-flex items-center gap-1 text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Explorar aquí
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
