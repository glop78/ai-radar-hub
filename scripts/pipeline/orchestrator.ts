import { DEMO_SNAPSHOT } from '../../src/data/demoSnapshot';
import {
  AlertsFileSchema,
  ChangelogFileSchema,
  HealthFileSchema,
  ModelsFileSchema,
  NewsFileSchema,
  PipelineMetaSchema,
  ProvidersFileSchema,
  type ChangelogEvent,
  type FreeModelOffer,
  type NewsItem,
  type PipelineMeta,
  type ProviderSummary,
  type RadarAlert,
  type SourceHealth,
  type TranslationsCache,
} from '../../src/shared/schemas';
import {
  buildAlertsFromChangelog,
  buildProviderSummaries,
  deduplicateModels,
  deduplicateNews,
  diffModelsAndBuildChangelog,
} from './dedupe';
import {
  parseClawLabsModels,
  parseFeedXml,
  parseFreeInferenceProviders,
  parseFreeLlmCatalog,
  parseFreeLlmProviders,
  parseHnAlgolia,
  parseModelsDevApi,
  parseOpenRouterModels,
} from './parsers';
import { safeFetchText } from './security';
import {
  BLACKLISTED_SOURCES,
  FEED_SOURCES,
  OPTIONAL_SEARCH_SOURCES,
  TIER_1_JSON_SOURCES,
} from './sources';
import {
  DEFAULT_MAX_TRANSLATIONS_PER_RUN,
  translateNewsItems,
  type TranslateStats,
} from './translate';

export interface PipelineBundle {
  models: FreeModelOffer[];
  providers: ProviderSummary[];
  news: NewsItem[];
  changelog: ChangelogEvent[];
  alerts: RadarAlert[];
  health: SourceHealth[];
  meta: PipelineMeta;
  translationsCache: TranslationsCache;
  translationStats: TranslateStats;
}

export interface RunPipelineOptions {
  env?: Record<string, string | undefined>;
  previousModels?: FreeModelOffer[];
  previousChangelog?: ChangelogEvent[];
  translationsCache?: TranslationsCache;
  maxTranslationsPerRun?: number;
  disableTranslationNetwork?: boolean;
  concurrency?: number;
  nowIso?: string;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }

  const pool = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => next(),
  );
  await Promise.all(pool);
  return results;
}

export async function runRadarPipeline(
  options: RunPipelineOptions = {},
): Promise<PipelineBundle> {
  const env = options.env ?? {};
  const checkedAt = options.nowIso ?? new Date().toISOString();
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 6, 10));

  const health: SourceHealth[] = [];
  const collectedModels: FreeModelOffer[] = [];
  const collectedNews: NewsItem[] = [];

  // 1. Tier 1 JSON sources (no API key)
  await mapWithConcurrency(TIER_1_JSON_SOURCES, concurrency, async (src) => {
    const res = await safeFetchText(src.url, {
      timeoutMs: src.timeoutMs,
      maxBytes: src.maxBytes,
      accept: 'application/json',
    });

    if (!res.ok) {
      health.push({
        id: src.id,
        name: src.name,
        tier: src.tier,
        status: 'degraded',
        lastHttpStatus: res.status,
        avgLatencyMs: res.latencyMs,
        itemsCount: 0,
        checkedAt,
        note: `Échec collecte : ${res.error ?? 'erreur réseau'}`,
        url: src.url,
      });
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(res.body);
    } catch {
      health.push({
        id: src.id,
        name: src.name,
        tier: src.tier,
        status: 'degraded',
        lastHttpStatus: res.status,
        avgLatencyMs: res.latencyMs,
        itemsCount: 0,
        checkedAt,
        note: 'Réponse JSON invalide',
        url: src.url,
      });
      return;
    }

    let count = 0;
    if (src.parser === 'openrouter') {
      const items = parseOpenRouterModels(parsedJson, src.url, checkedAt);
      collectedModels.push(...items);
      count = items.length;
    } else if (src.parser === 'free_llm_providers') {
      const items = parseFreeLlmProviders(parsedJson, src.url, checkedAt);
      collectedModels.push(...items);
      count = items.length;
    } else if (src.parser === 'free_llm_catalog') {
      const items = parseFreeLlmCatalog(parsedJson, src.url, checkedAt);
      collectedModels.push(...items);
      count = items.length;
    } else if (src.parser === 'free_inference') {
      const items = parseFreeInferenceProviders(parsedJson, src.url, checkedAt);
      collectedModels.push(...items);
      count = items.length;
    } else if (src.parser === 'clawlabs') {
      const items = parseClawLabsModels(parsedJson, src.url, checkedAt);
      collectedModels.push(...items);
      count = items.length;
    } else if (src.parser === 'models_dev') {
      const items = parseModelsDevApi(parsedJson, src.url, checkedAt);
      collectedModels.push(...items);
      count = items.length;
    } else if (src.parser === 'hn_algolia') {
      const items = parseHnAlgolia(parsedJson, src.url, checkedAt);
      collectedNews.push(...items);
      count = items.length;
    }

    health.push({
      id: src.id,
      name: src.name,
      tier: src.tier,
      status: 'ok',
      lastHttpStatus: res.status,
      avgLatencyMs: res.latencyMs,
      itemsCount: count,
      checkedAt,
      note: `${count} entrée(s) extraite(s)`,
      url: src.url,
    });
  });

  // 2. Tier 2 RSS / Atom / YouTube RSS (metadata only) + env-gated Google News
  await mapWithConcurrency(FEED_SOURCES, concurrency, async (src) => {
    if (src.envGate && env[src.envGate] !== '1') {
      health.push({
        id: src.id,
        name: src.name,
        tier: src.tier,
        status: 'skipped_no_key',
        lastHttpStatus: null,
        avgLatencyMs: null,
        itemsCount: 0,
        checkedAt,
        note: `Optionnel — définir ${src.envGate}=1 pour activer`,
        url: src.url,
      });
      return;
    }

    const res = await safeFetchText(src.url, {
      timeoutMs: 9000,
      maxBytes: 4.5 * 1024 * 1024,
      accept: 'application/atom+xml, application/rss+xml, text/xml;q=0.9, */*;q=0.5',
    });

    if (!res.ok) {
      health.push({
        id: src.id,
        name: src.name,
        tier: src.tier,
        status: 'degraded',
        lastHttpStatus: res.status,
        avgLatencyMs: res.latencyMs,
        itemsCount: 0,
        checkedAt,
        note: `Échec flux : ${res.error ?? 'erreur réseau'}`,
        url: src.url,
      });
      return;
    }

    const items = parseFeedXml(res.body, src, checkedAt, 6);
    collectedNews.push(...items);
    health.push({
      id: src.id,
      name: src.name,
      tier: src.tier,
      status: 'ok',
      lastHttpStatus: res.status,
      avgLatencyMs: res.latencyMs,
      itemsCount: items.length,
      checkedAt,
      note: `${items.length} entrée(s) XML extraite(s)`,
      url: src.url,
    });
  });

  // 3. Optional keyed search providers (never enabled without env keys)
  for (const opt of OPTIONAL_SEARCH_SOURCES) {
    const hasKey = Boolean(env[opt.envKey]?.trim());
    health.push({
      id: opt.id,
      name: opt.name,
      tier: opt.tier,
      status: hasKey ? 'snapshot' : 'skipped_no_key',
      lastHttpStatus: null,
      avgLatencyMs: null,
      itemsCount: 0,
      checkedAt,
      note: hasKey
        ? `Clé ${opt.envKey} détectée — connecteur actif sur exécution dédiée`
        : opt.note,
      url: opt.url,
    });
  }

  // 4. Explicit late-2026 blacklist entries (never fetched)
  for (const blk of BLACKLISTED_SOURCES) {
    health.push({
      id: blk.id,
      name: blk.name,
      tier: 'blacklist',
      status: 'blacklisted',
      lastHttpStatus: blk.lastHttpStatus,
      avgLatencyMs: null,
      itemsCount: 0,
      checkedAt,
      note: blk.note,
      url: blk.url,
    });
  }

  const verifiedSourcesCount = health.filter((s) => s.status === 'ok').length;
  const hasLiveModels = collectedModels.length > 0;
  const hasLiveNews = collectedNews.length > 0;

  // Never disguise demo fallback as live: only switch snapshotMode when real verified sources succeeded.
  const finalModels = hasLiveModels
    ? deduplicateModels(collectedModels).slice(0, 250)
    : DEMO_SNAPSHOT.offers;
  const dedupedNews = hasLiveNews
    ? deduplicateNews(collectedNews, 0.65).slice(0, 120)
    : DEMO_SNAPSHOT.news;

  const translationResult = hasLiveNews
    ? await translateNewsItems(dedupedNews, options.translationsCache ?? {}, {
        env,
        maxArticles: options.maxTranslationsPerRun ?? DEFAULT_MAX_TRANSLATIONS_PER_RUN,
        nowIso: checkedAt,
        disableNetwork: options.disableTranslationNetwork,
      })
    : {
        items: dedupedNews,
        cache: { ...(options.translationsCache ?? {}) },
        stats: {
          nativeFr: dedupedNews.length,
          cacheHits: 0,
          translated: 0,
          untranslated: 0,
          skippedCap: 0,
          byProvider: { openrouter: 0, cloudflare_ai: 0, mymemory: 0 },
        },
      };
  const finalNews = translationResult.items;

  const finalProviders = buildProviderSummaries(finalModels, checkedAt);
  const previousModels = options.previousModels ?? [];
  const baseChangelog = options.previousChangelog ?? DEMO_SNAPSHOT.changelog;
  const finalChangelog = hasLiveModels
    ? diffModelsAndBuildChangelog(previousModels, finalModels, baseChangelog, checkedAt)
    : baseChangelog;
  const finalAlerts = buildAlertsFromChangelog(finalChangelog);

  const snapshotMode =
    verifiedSourcesCount > 0 && (hasLiveModels || hasLiveNews)
      ? 'live_cache'
      : 'demo_offline';

  const runtimeModeLabel =
    snapshotMode === 'live_cache'
      ? `Collecte vérifiée (${verifiedSourcesCount} source${verifiedSourcesCount > 1 ? 's' : ''} HTTP 200)`
      : 'Mode 1 · AI Studio Build (Snapshot démo hors-ligne)';

  const meta: PipelineMeta = {
    snapshotMode,
    generatedAt: checkedAt,
    referenceDate: checkedAt.slice(0, 10),
    runtimeModeLabel,
    verifiedSourcesCount,
    totalSourcesCount: health.filter((s) => s.tier !== 'blacklist').length,
    modelsCount: finalModels.length,
    noCardModelsCount: finalModels.filter((m) => m.card_requirement === 'none').length,
    providersCount: finalProviders.length,
    newsCount: finalNews.length,
    changelogCount: finalChangelog.length,
    alertsCount: finalAlerts.length,
    pipelineVersion: '2026.12',
  };

  // Strict Zod validation before returning any artifact
  return {
    models: ModelsFileSchema.parse(finalModels),
    providers: ProvidersFileSchema.parse(finalProviders),
    news: NewsFileSchema.parse(finalNews),
    changelog: ChangelogFileSchema.parse(finalChangelog),
    alerts: AlertsFileSchema.parse(finalAlerts),
    health: HealthFileSchema.parse(health),
    meta: PipelineMetaSchema.parse(meta),
    translationsCache: translationResult.cache,
    translationStats: translationResult.stats,
  };
}
