import { ArrowRight, Check, Copy } from 'lucide-react';
import type { RadarSnapshot, RouteId } from '../shared/schemas';
import { getNewsLangBadge } from '../utils/actus';
import {
  CARD_REQUIREMENT_LABEL,
  DATA_POLICY_LABEL,
  EEA_STATUS_LABEL,
  formatContextWindow,
  formatRelativeDateFr,
  formatShortDateFr,
} from '../utils/radar';
import { DailyBriefingSection } from './DailyBriefingSection';
import { OverviewBottomGrid } from './OverviewBottomGrid';
import { Sparkline } from './Sparkline';

interface OverviewViewProps {
  snapshot: RadarSnapshot;
  copiedYaml: boolean;
  onNavigate: (route: RouteId) => void;
  onCopyLiteLlm: () => void;
}

const BADGE_CLASS = {
  accent: 'border-accent/40 bg-accent-soft text-accent',
  cyan: 'border-cyan/40 bg-surface-raised text-cyan',
  muted: 'border-line bg-surface-raised text-ink-muted',
} as const;

export function OverviewView({
  snapshot,
  copiedYaml,
  onNavigate,
  onCopyLiteLlm,
}: OverviewViewProps) {
  const noCardOffers = snapshot.offers.filter(
    (offer) => offer.card_requirement === 'none',
  );
  const uniqueProviders = new Set(snapshot.offers.map((offer) => offer.provider)).size;
  const activeAlerts = snapshot.changelog.filter(
    (event) =>
      event.kind === 'retired' ||
      event.kind === 'quota_cut' ||
      event.kind === 'policy_alert',
  ).length;
  const offersById = new Map(snapshot.offers.map((offer) => [offer.id, offer]));
  const isLiveVerified =
    snapshot.snapshotMode === 'live_cache' && (snapshot.verifiedSourcesCount ?? 0) > 0;
  const previewNews = snapshot.news.slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-6">
      <section className="flex flex-col gap-4 border-b border-line pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
            <span className={isLiveVerified ? 'font-medium text-accent' : 'font-medium text-amber'}>
              {isLiveVerified
                ? `Collecte vérifiée (${snapshot.verifiedSourcesCount} sources HTTP 200)`
                : 'Snapshot démo (hors-ligne)'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Référence {formatShortDateFr(snapshot.referenceDate)}
            </span>
            <span aria-hidden="true">·</span>
            <span>0 € strict</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Radar des APIs LLM gratuites et de la veille IA
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary">
            Vue consolidée sans carte bancaire requise, politique de confidentialité
            explicite et compatibilité EEE.{' '}
            {isLiveVerified
              ? 'Données issues du pipeline public/data/*.json validé par Zod.'
              : 'Mode de secours local actif — lancez npm run pipeline:sync pour actualiser.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCopyLiteLlm}
            className="flex h-10 items-center gap-2 rounded-md border border-line bg-surface px-3.5 text-sm font-medium text-ink hover:border-line-strong hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {copiedYaml ? (
              <Check className="h-4 w-4 text-accent" aria-hidden />
            ) : (
              <Copy className="h-4 w-4 text-ink-muted" aria-hidden />
            )}
            <span>{copiedYaml ? 'YAML copié' : 'Copier LiteLLM'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('gratuits')}
            className="flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <span>Explorer les gratuités</span>
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </section>

      <DailyBriefingSection
        news={snapshot.news}
        generatedAt={snapshot.generatedAt}
        onNavigate={onNavigate}
      />

      <section
        aria-label="Indicateurs du snapshot"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted whitespace-nowrap truncate">
            {isLiveVerified ? 'Modèles sans CB vérifiés' : 'Entrées sans CB (snapshot)'}
          </p>
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink leading-none">
                {noCardOffers.length}
                <span className="ml-1.5 text-xs font-normal text-ink-muted">
                  / {snapshot.offers.length}
                </span>
              </p>
              <p className="text-xs text-accent whitespace-nowrap truncate">
                Filtre strict prêt
              </p>
            </div>
            <Sparkline
              values={snapshot.kpis.freeModelsSparkline}
              tone="accent"
              label="Tendance des entrées gratuites du snapshot"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted whitespace-nowrap truncate">
            Fournisseurs suivis
          </p>
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink leading-none">
                {snapshot.providers?.length ?? uniqueProviders}
              </p>
              <p className="text-xs text-ink-secondary whitespace-nowrap truncate">
                APIs, Edge &amp; local
              </p>
            </div>
            <Sparkline
              values={snapshot.kpis.providersSparkline}
              tone="cyan"
              label="Tendance des fournisseurs suivis"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted whitespace-nowrap truncate">
            Clusters d’actualité
          </p>
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink leading-none">
                {snapshot.news.length}
              </p>
              <p className="text-xs text-ink-secondary tabular-nums whitespace-nowrap truncate">
                {snapshot.news.reduce((sum, n) => sum + n.clusterSize, 0)} sources regroupées
              </p>
            </div>
            <Sparkline
              values={snapshot.kpis.newsSparkline}
              tone="cyan"
              label="Volume des clusters d'actualité"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted whitespace-nowrap truncate">
            Alertes &amp; retraits 2026
          </p>
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="font-mono text-2xl font-semibold tabular-nums text-ink leading-none">
                {activeAlerts}
              </p>
              <p className="text-xs text-coral whitespace-nowrap truncate">
                Quotas &amp; HTTP 402
              </p>
            </div>
            <Sparkline
              values={snapshot.kpis.alertsSparkline}
              tone="coral"
              label="Évolution des alertes et retraits 2026"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-stretch">
        <section className="xl:col-span-7 flex flex-col rounded-lg border border-line bg-surface overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div>
              <h2 className="text-base font-semibold text-ink">Top choix par usage</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                {isLiveVerified
                  ? 'Sélection automatique depuis les catalogues vérifiés'
                  : 'Repères initiaux avant synchronisation live des catalogues Tier 1'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('gratuits')}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            >
              Tout voir
            </button>
          </div>

          <div className="flex-1 flex flex-col divide-y divide-line">
            {snapshot.useCasePicks.map((pick) => {
              const offer = offersById.get(pick.offerId);
              if (!offer) return null;
              return (
                <button
                  key={pick.key}
                  type="button"
                  onClick={() => onNavigate('gratuits')}
                  className="flex flex-1 w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-surface-hover transition-colors focus-visible:outline-none focus-visible:bg-surface-hover"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-medium text-ink">{pick.label}</span>
                      <span className="text-xs text-ink-muted" aria-hidden="true">·</span>
                      <span className="text-sm text-ink-secondary truncate">{offer.provider}</span>
                    </div>
                    <p className="text-xs text-ink-muted truncate">
                      {pick.subtitle} · {DATA_POLICY_LABEL[offer.data_policy]} ·{' '}
                      {EEA_STATUS_LABEL[offer.eea_status]}
                    </p>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <p className="font-mono text-sm font-medium tabular-nums text-ink">
                      {formatContextWindow(offer.contextTokens)}
                    </p>
                    <p className="text-xs text-accent">
                      {CARD_REQUIREMENT_LABEL[offer.card_requirement]}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-5 flex flex-col rounded-lg border border-line bg-surface overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div>
              <h2 className="text-base font-semibold text-ink">Radar Express</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Synthèse dédupliquée des décisions et flux suivis
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('actus')}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            >
              Ouvrir le fil
            </button>
          </div>

          <div className="divide-y divide-line">
            {previewNews.map((item) => {
              const badge = getNewsLangBadge(item);
              return (
                <article
                  key={item.id}
                  onClick={() => onNavigate('actus')}
                  className="cursor-pointer px-5 py-3.5 hover:bg-surface-hover/60 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    <span
                      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none ${BADGE_CLASS[badge.tone]}`}
                    >
                      {badge.label}
                    </span>
                    <span className="truncate">{item.sourceName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">
                      {formatRelativeDateFr(item.publishedAt, snapshot.generatedAt)}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-[16px] font-semibold leading-[1.35] text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary line-clamp-2">
                    {item.summaryFr}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <OverviewBottomGrid
        snapshot={snapshot}
        isLiveVerified={isLiveVerified}
        onNavigate={onNavigate}
      />
    </div>
  );
}
