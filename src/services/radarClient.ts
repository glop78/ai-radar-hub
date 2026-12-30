import { DEMO_SNAPSHOT } from '../data/demoSnapshot.ts';
import {
  AlertsFileSchema,
  ChangelogFileSchema,
  HealthFileSchema,
  ModelsFileSchema,
  NewsFileSchema,
  PipelineMetaSchema,
  ProvidersFileSchema,
  RadarSnapshotSchema,
  type FreeModelOffer,
  type RadarSnapshot,
  type UseCasePick,
} from '../shared/schemas.ts';

export type DataSourceMode = 'api_live' | 'static_verified' | 'offline_demo';

export const DATA_SOURCE_LABELS: Record<DataSourceMode, string> = {
  api_live: 'API live',
  static_verified: 'Snapshot vérifié',
  offline_demo: 'Hors-ligne',
};

export const SNAPSHOT_STORAGE_KEY = 'ai-radar-hub:snapshot:v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LoadRadarOptions {
  fetcher?: typeof fetch;
  signal?: AbortSignal;
  staticModeOnly?: boolean;
  storage?: StorageLike | null;
}

export interface LoadRadarResult {
  snapshot: RadarSnapshot;
  dataSourceMode: DataSourceMode;
  error: string | null;
}

export function buildDynamicUseCasePicks(offers: FreeModelOffer[]): UseCasePick[] {
  const noCard = offers.filter((m) => m.card_requirement === 'none');
  const pool = noCard.length > 0 ? noCard : offers;

  const pickFirst = (
    predicate: (offer: FreeModelOffer) => boolean,
    fallback?: FreeModelOffer,
  ): FreeModelOffer | undefined => pool.find(predicate) ?? offers.find(predicate) ?? fallback;

  const candidates: Array<{
    key: UseCasePick['key'];
    label: string;
    subtitle: string;
    offer: FreeModelOffer | undefined;
  }> = [
    {
      key: 'planning_1m',
      label: 'Planification 1M',
      subtitle: 'Plus grande fenêtre de contexte sans CB',
      offer: pickFirst((m) => m.contextTokens >= 500_000, pool[0]),
    },
    {
      key: 'coding_tools',
      label: 'Édition & Tools',
      subtitle: 'Appels de fonctions & harnais code',
      offer: pickFirst((m) => m.tools && m.openaiCompat, pool[0]),
    },
    {
      key: 'vision',
      label: 'Vision',
      subtitle: 'Entrée image multimodale',
      offer: pickFirst((m) => m.vision, pool[0]),
    },
    {
      key: 'embeddings',
      label: 'Embeddings',
      subtitle: 'Indexation sémantique vectorielle',
      offer: pickFirst((m) => /embed|bge|nomic|e5/i.test(m.modelId), pool[0]),
    },
    {
      key: 'zdr',
      label: 'ZDR',
      subtitle: 'Politique rétention nulle déclarée',
      offer: pickFirst(
        (m) => m.data_policy === 'zdr',
        pool.find((m) => m.data_policy === 'no_training'),
      ),
    },
    {
      key: 'local',
      label: 'Local',
      subtitle: 'Exécution hors-ligne zéro transfert',
      offer: pickFirst((m) => /ollama|local/i.test(`${m.provider} ${m.modelId}`)),
    },
  ];

  const picks: UseCasePick[] = [];
  for (const item of candidates) {
    if (item.offer) {
      picks.push({
        key: item.key,
        label: item.label,
        subtitle: item.subtitle,
        offerId: item.offer.id,
      });
    }
  }
  return picks.length > 0 ? picks : DEMO_SNAPSHOT.useCasePicks;
}

function readCachedSnapshot(storage: StorageLike | null | undefined): RadarSnapshot | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = RadarSnapshotSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeCachedSnapshot(
  storage: StorageLike | null | undefined,
  snapshot: RadarSnapshot,
): void {
  if (!storage) return;
  try {
    storage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

function normalizeApiOverview(raw: unknown): RadarSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const candidate = {
    snapshotMode: record.snapshotMode,
    generatedAt: record.generatedAt,
    referenceDate: record.referenceDate,
    runtimeModeLabel: record.runtimeModeLabel,
    verifiedSourcesCount: record.verifiedSourcesCount,
    kpis: record.kpis ?? DEMO_SNAPSHOT.kpis,
    offers: record.offers,
    providers: record.providers,
    useCasePicks:
      Array.isArray(record.useCasePicks) && record.useCasePicks.length > 0
        ? record.useCasePicks
        : Array.isArray(record.offers)
          ? buildDynamicUseCasePicks(record.offers as FreeModelOffer[])
          : DEMO_SNAPSHOT.useCasePicks,
    news: record.news,
    changelog: record.changelog,
    alerts: record.alerts,
    sources: record.sources,
  };
  const parsed = RadarSnapshotSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

async function fetchJsonSafe(
  fetcher: typeof fetch,
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetcher(path, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`${path}: HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Adaptive loader:
 * 1) Mode 1/2: Try /api/overview first (unless staticModeOnly=true).
 * 2) Mode 3: Fallback to static public/data/*.json + localStorage cache.
 * 3) Offline: Fallback to validated localStorage snapshot, then DEMO_SNAPSHOT.
 */
export async function loadRadarSnapshot(
  options: LoadRadarOptions = {},
): Promise<LoadRadarResult> {
  const fetcher = options.fetcher ?? fetch;
  const storage =
    options.storage === undefined
      ? typeof window !== 'undefined'
        ? window.localStorage
        : null
      : options.storage;

  if (!options.staticModeOnly) {
    try {
      const apiRaw = await fetchJsonSafe(fetcher, '/api/overview', options.signal);
      const parsed = normalizeApiOverview(apiRaw);
      if (parsed) {
        writeCachedSnapshot(storage, parsed);
        return {
          snapshot: parsed,
          dataSourceMode: 'api_live',
          error: null,
        };
      }
    } catch (error) {
      if (options.signal?.aborted) {
        throw error;
      }
      // Fall through cleanly to static JSON mode (GitHub Pages / offline fallback).
    }
  }

  const staticBase =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL
      : '/';
  const dataPrefix = `${staticBase.endsWith('/') ? staticBase : `${staticBase}/`}data/`;

  try {
    const [
      rawModels,
      rawProviders,
      rawNews,
      rawChangelog,
      rawAlerts,
      rawHealth,
      rawMeta,
    ] = await Promise.all([
      fetchJsonSafe(fetcher, `${dataPrefix}models.json`, options.signal),
      fetchJsonSafe(fetcher, `${dataPrefix}providers.json`, options.signal),
      fetchJsonSafe(fetcher, `${dataPrefix}news.json`, options.signal),
      fetchJsonSafe(fetcher, `${dataPrefix}changelog.json`, options.signal),
      fetchJsonSafe(fetcher, `${dataPrefix}alerts.json`, options.signal),
      fetchJsonSafe(fetcher, `${dataPrefix}health.json`, options.signal),
      fetchJsonSafe(fetcher, `${dataPrefix}meta.json`, options.signal),
    ]);

    const models = ModelsFileSchema.parse(rawModels);
    const providers = ProvidersFileSchema.parse(rawProviders);
    const news = NewsFileSchema.parse(rawNews);
    const changelog = ChangelogFileSchema.parse(rawChangelog);
    const alerts = AlertsFileSchema.parse(rawAlerts);
    const sources = HealthFileSchema.parse(rawHealth);
    const meta = PipelineMetaSchema.parse(rawMeta);

    const isVerified = meta.snapshotMode === 'live_cache' && meta.verifiedSourcesCount > 0;
    const nextSnapshot: RadarSnapshot = {
      snapshotMode: isVerified ? 'live_cache' : 'demo_offline',
      generatedAt: meta.generatedAt,
      referenceDate: meta.referenceDate,
      runtimeModeLabel: meta.runtimeModeLabel,
      verifiedSourcesCount: meta.verifiedSourcesCount,
      kpis: DEMO_SNAPSHOT.kpis,
      offers: models,
      providers,
      useCasePicks: buildDynamicUseCasePicks(models),
      news,
      changelog,
      alerts,
      sources,
    };

    writeCachedSnapshot(storage, nextSnapshot);
    return {
      snapshot: nextSnapshot,
      dataSourceMode: isVerified ? 'static_verified' : 'offline_demo',
      error: null,
    };
  } catch (error) {
    if (options.signal?.aborted) {
      throw error;
    }

    const cached = readCachedSnapshot(storage);
    if (cached) {
      const isVerified =
        cached.snapshotMode === 'live_cache' && (cached.verifiedSourcesCount ?? 0) > 0;
      return {
        snapshot: cached,
        dataSourceMode: isVerified ? 'static_verified' : 'offline_demo',
        error: null,
      };
    }

    return {
      snapshot: DEMO_SNAPSHOT,
      dataSourceMode: 'offline_demo',
      error: error instanceof Error ? error.message : 'Chargement snapshot local indisponible',
    };
  }
}
