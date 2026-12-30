import { ArrowUpRight } from 'lucide-react';
import type { ChangelogKind, RadarSnapshot, RouteId } from '../shared/schemas';
import {
  CHANGELOG_KIND_LABEL,
  formatShortDateFr,
  isSafeHttpUrl,
} from '../utils/radar';

interface OverviewBottomGridProps {
  snapshot: RadarSnapshot;
  isLiveVerified: boolean;
  onNavigate: (route: RouteId) => void;
}

const KIND_TONE: Record<ChangelogKind, string> = {
  new_free: 'text-accent',
  promo: 'text-cyan',
  quota_cut: 'text-amber',
  retired: 'text-coral',
  policy_alert: 'text-amber',
};

export function OverviewBottomGrid({
  snapshot,
  isLiveVerified,
  onNavigate,
}: OverviewBottomGridProps) {
  const liveReadySources = snapshot.sources.filter(
    (source) => source.status !== 'blacklisted',
  ).length;
  const blockedSources = snapshot.sources.filter(
    (source) => source.status === 'blacklisted',
  ).length;
  const previewChangelog = snapshot.changelog.slice(0, 5);
  const previewSources = [
    ...snapshot.sources.filter((s) => s.status === 'ok').slice(0, 5),
    ...snapshot.sources.filter((s) => s.status === 'blacklisted').slice(0, 2),
  ];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
      <section className="xl:col-span-7 rounded-lg border border-line bg-surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Chronologie &amp; fins de gratuité
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {isLiveVerified
                ? 'Diff automatique des catalogues et événements récents'
                : 'Mouvements documentés fin 2026 avant audit HTTP live'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('alertes')}
            className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
          >
            Chronologie
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-surface-raised text-xs text-ink-muted">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">
                  Type
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Événement
                </th>
                <th scope="col" className="px-5 py-2.5 font-medium text-right">
                  Date
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {previewChangelog.map((event) => (
                <tr
                  key={event.id}
                  className="hover:bg-surface-hover/60 transition-colors"
                >
                  <td className="px-5 py-3 align-top whitespace-nowrap">
                    <span className={`text-xs font-medium ${KIND_TONE[event.kind]}`}>
                      {CHANGELOG_KIND_LABEL[event.kind]}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-ink leading-snug">{event.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {event.provider} · {event.detail}
                    </p>
                  </td>
                  <td className="px-5 py-3 align-top text-right font-mono text-xs tabular-nums text-ink-muted whitespace-nowrap">
                    {formatShortDateFr(event.occurredAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="xl:col-span-5 rounded-lg border border-line bg-surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Santé des sources &amp; liste noire
            </h2>
            <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
              {liveReadySources} sources suivies · {blockedSources} exclues
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('statut')}
            className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
          >
            Détails
          </button>
        </div>

        <div className="divide-y divide-line">
          {previewSources.map((source) => (
            <div
              key={source.id}
              className="flex items-center justify-between gap-3 px-5 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-ink">
                    {source.name}
                  </span>
                  {isSafeHttpUrl(source.url) && source.status !== 'blacklisted' && (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ink-muted hover:text-accent shrink-0"
                      aria-label={`Ouvrir la source ${source.name}`}
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  )}
                </div>
                <p className="truncate text-xs text-ink-muted mt-0.5">{source.note}</p>
              </div>

              <span
                className={`font-mono text-xs tabular-nums shrink-0 ${
                  source.status === 'ok'
                    ? 'text-accent'
                    : source.status === 'blacklisted'
                      ? 'text-coral'
                      : 'text-ink-secondary'
                }`}
              >
                {source.status === 'ok'
                  ? `${source.lastHttpStatus ?? 200} · ${source.avgLatencyMs ?? 0} ms`
                  : source.status === 'blacklisted'
                    ? `Bloqué ${source.lastHttpStatus ?? ''}`.trim()
                    : 'En attente'}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-line bg-surface-raised px-5 py-3 text-xs leading-relaxed text-ink-muted">
          <span className="font-medium text-ink-secondary">Transparence EEE :</span>{' '}
          l’API Gemini opère hors résidence strictement UE. En déploiement public
          européen, privilégier le cache déterministe ou Cloudflare Workers AI.
        </div>
      </section>
    </div>
  );
}
