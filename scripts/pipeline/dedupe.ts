import type {
  ChangelogEvent,
  FreeModelOffer,
  NewsItem,
  ProviderSummary,
  RadarAlert,
} from '../../src/shared/schemas';
import { canonicalizeUrl, hashString } from './security';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'into', 'about',
  'les', 'des', 'une', 'pour', 'avec', 'dans', 'sur', 'par', 'plus', 'api', 'new',
]);

export function tokenizeTitle(title: string): Set<string> {
  const cleaned = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
  const tokens = cleaned
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
  return new Set(tokens);
}

export function titleSimilarity(a: string, b: string): number {
  const setA = tokenizeTitle(a);
  const setB = tokenizeTitle(b);
  if (setA.size === 0 || setB.size === 0) {
    return a.trim().toLowerCase() === b.trim().toLowerCase() ? 1 : 0;
  }
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function deduplicateNews(
  items: NewsItem[],
  similarityThreshold = 0.65,
): NewsItem[] {
  const sorted = [...items].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
  const seenUrlHashes = new Set<string>();
  const clusters: NewsItem[] = [];

  for (const item of sorted) {
    const urlHash = item.canonicalHash ?? hashString(canonicalizeUrl(item.source_url));
    if (seenUrlHashes.has(urlHash)) {
      const existing = clusters.find(
        (c) => (c.canonicalHash ?? hashString(canonicalizeUrl(c.source_url))) === urlHash,
      );
      if (existing) {
        existing.clusterSize += 1;
      }
      continue;
    }

    const similar = clusters.find(
      (candidate) => titleSimilarity(candidate.title, item.title) >= similarityThreshold,
    );
    if (similar) {
      similar.clusterSize += 1;
      for (const tag of item.tags) {
        if (!similar.tags.includes(tag) && similar.tags.length < 4) {
          similar.tags.push(tag);
        }
      }
      continue;
    }

    seenUrlHashes.add(urlHash);
    clusters.push({
      ...item,
      canonicalHash: urlHash,
    });
  }

  return clusters;
}

export function deduplicateModels(offers: FreeModelOffer[]): FreeModelOffer[] {
  const byKey = new Map<string, FreeModelOffer>();
  const tierRank: Record<FreeModelOffer['verification_tier'], number> = {
    verified_api: 4,
    official_rss: 3,
    local_probe: 3,
    community_feed: 2,
    web_lead: 1,
  };

  for (const offer of offers) {
    const key = `${offer.provider.toLowerCase()}::${offer.modelId.toLowerCase()}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, offer);
      continue;
    }
    const preferNew =
      tierRank[offer.verification_tier] > tierRank[existing.verification_tier] ||
      (offer.contextTokens > existing.contextTokens && existing.contextTokens === 0) ||
      (offer.data_policy !== 'unknown' && existing.data_policy === 'unknown');
    if (preferNew) {
      byKey.set(key, {
        ...existing,
        ...offer,
        tools: existing.tools || offer.tools,
        vision: existing.vision || offer.vision,
        reasoning: existing.reasoning || offer.reasoning,
      });
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => b.contextTokens - a.contextTokens || a.provider.localeCompare(b.provider),
  );
}

export function buildProviderSummaries(
  models: FreeModelOffer[],
  checkedAt: string,
): ProviderSummary[] {
  const grouped = new Map<string, FreeModelOffer[]>();
  for (const model of models) {
    const existing = grouped.get(model.provider) ?? [];
    existing.push(model);
    grouped.set(model.provider, existing);
  }

  const summaries: ProviderSummary[] = [];
  for (const [providerName, list] of grouped.entries()) {
    const lead = list[0];
    const freeCount = list.filter((m) => m.card_requirement === 'none').length;
    const maxContextTokens = list.reduce((max, m) => Math.max(max, m.contextTokens), 0);
    summaries.push({
      id: `prov-${hashString(providerName.toLowerCase())}`,
      name: providerName,
      modelsCount: list.length,
      freeModelsCount: freeCount,
      maxContextTokens,
      openaiCompat: list.some((m) => m.openaiCompat),
      supportsTools: list.some((m) => m.tools),
      supportsVision: list.some((m) => m.vision),
      verification_tier: lead.verification_tier,
      source_url: lead.source_url,
      checked_at: checkedAt,
      evidence_excerpt: `${list.length} modèle(s) référencé(s), dont ${freeCount} sans CB.`,
      data_policy: lead.data_policy,
      card_requirement: freeCount > 0 ? 'none' : lead.card_requirement,
      eea_status: lead.eea_status,
      expires_at: null,
    });
  }

  return summaries.sort(
    (a, b) => b.freeModelsCount - a.freeModelsCount || b.modelsCount - a.modelsCount,
  );
}

export function diffModelsAndBuildChangelog(
  previousModels: FreeModelOffer[],
  nextModels: FreeModelOffer[],
  baselineChangelog: ChangelogEvent[],
  checkedAt: string,
): ChangelogEvent[] {
  const prevKeys = new Map(
    previousModels.map((m) => [`${m.provider}::${m.modelId}`, m]),
  );
  const nextKeys = new Map(
    nextModels.map((m) => [`${m.provider}::${m.modelId}`, m]),
  );

  const generated: ChangelogEvent[] = [];

  for (const [key, model] of nextKeys.entries()) {
    if (!prevKeys.has(key) && model.card_requirement === 'none') {
      generated.push({
        id: `diff-new-${hashString(key + checkedAt.slice(0, 10))}`,
        kind: 'new_free',
        title: `Nouveau modèle gratuit : ${model.provider} · ${model.modelName}`,
        provider: model.provider,
        detail: `${model.modelId} ajouté au snapshot (${model.quotaSummary}).`,
        occurredAt: checkedAt,
        verification_tier: model.verification_tier,
        source_url: model.source_url,
        checked_at: checkedAt,
        evidence_excerpt: model.evidence_excerpt,
        data_policy: model.data_policy,
        card_requirement: model.card_requirement,
        eea_status: model.eea_status,
        expires_at: model.expires_at,
      });
    }
  }

  for (const [key, prev] of prevKeys.entries()) {
    if (!nextKeys.has(key) && prev.card_requirement === 'none') {
      generated.push({
        id: `diff-ret-${hashString(key + checkedAt.slice(0, 10))}`,
        kind: 'retired',
        title: `Retiré du snapshot gratuit : ${prev.provider} · ${prev.modelName}`,
        provider: prev.provider,
        detail: `${prev.modelId} n’apparaît plus dans la collecte du jour.`,
        occurredAt: checkedAt,
        verification_tier: prev.verification_tier,
        source_url: prev.source_url,
        checked_at: checkedAt,
        evidence_excerpt: `Absent du diff généré le ${checkedAt.slice(0, 10)}.`,
        data_policy: prev.data_policy,
        card_requirement: prev.card_requirement,
        eea_status: prev.eea_status,
        expires_at: null,
      });
    }
  }

  const byId = new Map<string, ChangelogEvent>();
  for (const event of [...generated.slice(0, 15), ...baselineChangelog]) {
    if (!byId.has(event.id)) {
      byId.set(event.id, event);
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
    .slice(0, 40);
}

export function buildAlertsFromChangelog(changelog: ChangelogEvent[]): RadarAlert[] {
  const alerts: RadarAlert[] = [];
  for (const event of changelog) {
    if (
      event.kind === 'retired' ||
      event.kind === 'quota_cut' ||
      event.kind === 'policy_alert' ||
      event.kind === 'new_free'
    ) {
      const severity =
        event.kind === 'retired' || event.kind === 'policy_alert'
          ? 'high'
          : event.kind === 'quota_cut'
            ? 'medium'
            : 'low';

      alerts.push({
        id: `alert-${event.id}`,
        severity,
        kind: event.kind,
        title: event.title,
        provider: event.provider,
        message: event.detail,
        detectedAt: event.occurredAt,
        verification_tier: event.verification_tier,
        source_url: event.source_url,
        checked_at: event.checked_at,
        evidence_excerpt: event.evidence_excerpt,
        data_policy: event.data_policy,
        card_requirement: event.card_requirement,
        eea_status: event.eea_status,
        expires_at: event.expires_at,
      });
    }
  }
  return alerts;
}
