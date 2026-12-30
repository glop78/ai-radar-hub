import type { NewsItem } from '../shared/schemas.ts';

export type NewsPeriod = '24h' | '7d' | '30d' | 'all';
export type NewsScope = 'all' | 'unread' | 'favorites' | 'hidden';
export type NewsSort = 'recent' | 'sources' | 'title';

export interface ActusFilters {
  q: string;
  period: NewsPeriod;
  scope: NewsScope;
  source: string;
  tag: string;
  sort: NewsSort;
}

export const DEFAULT_ACTUS_FILTERS: ActusFilters = {
  q: '',
  period: '30d',
  scope: 'all',
  source: 'all',
  tag: 'all',
  sort: 'recent',
};

export interface NewsPreferences {
  readIds: string[];
  favoriteIds: string[];
  hiddenIds: string[];
}

export const EMPTY_NEWS_PREFERENCES: NewsPreferences = {
  readIds: [],
  favoriteIds: [],
  hiddenIds: [],
};

export const NEWS_PREFS_STORAGE_KEY = 'ai-radar-hub:news-prefs:v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadNewsPreferences(storage?: StorageLike | null): NewsPreferences {
  const target =
    storage === undefined
      ? typeof window !== 'undefined'
        ? window.localStorage
        : null
      : storage;
  if (!target) return EMPTY_NEWS_PREFERENCES;
  try {
    const raw = target.getItem(NEWS_PREFS_STORAGE_KEY);
    if (!raw) return EMPTY_NEWS_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<NewsPreferences>;
    const toSafeList = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    return {
      readIds: toSafeList(parsed.readIds),
      favoriteIds: toSafeList(parsed.favoriteIds),
      hiddenIds: toSafeList(parsed.hiddenIds),
    };
  } catch {
    return EMPTY_NEWS_PREFERENCES;
  }
}

export function saveNewsPreferences(
  prefs: NewsPreferences,
  storage?: StorageLike | null,
): void {
  const target =
    storage === undefined
      ? typeof window !== 'undefined'
        ? window.localStorage
        : null
      : storage;
  if (!target) return;
  try {
    target.setItem(NEWS_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore restricted storage quota errors.
  }
}

export function toggleNewsFlag(
  prefs: NewsPreferences,
  field: keyof NewsPreferences,
  itemId: string,
): NewsPreferences {
  const current = prefs[field];
  const exists = current.includes(itemId);
  const updated = exists ? current.filter((id) => id !== itemId) : [...current, itemId];
  return {
    ...prefs,
    [field]: updated,
  };
}

export function setNewsRead(
  prefs: NewsPreferences,
  itemId: string,
  read: boolean,
): NewsPreferences {
  const has = prefs.readIds.includes(itemId);
  if (read && has) return prefs;
  if (!read && !has) return prefs;
  return toggleNewsFlag(prefs, 'readIds', itemId);
}

export function filterAndSortNews(
  items: NewsItem[],
  filters: ActusFilters,
  prefs: NewsPreferences,
  nowIso?: string,
): NewsItem[] {
  const nowMs = nowIso ? Date.parse(nowIso) : Date.now();
  const tokens = filters.q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const periodMs =
    filters.period === '24h'
      ? 24 * 60 * 60 * 1000
      : filters.period === '7d'
        ? 7 * 24 * 60 * 60 * 1000
        : filters.period === '30d'
          ? 30 * 24 * 60 * 60 * 1000
          : null;

  const filtered = items.filter((item) => {
    const isRead = prefs.readIds.includes(item.id);
    const isFav = prefs.favoriteIds.includes(item.id);
    const isHidden = prefs.hiddenIds.includes(item.id);

    if (filters.scope === 'hidden') {
      if (!isHidden) return false;
    } else {
      if (isHidden) return false;
      if (filters.scope === 'unread' && isRead) return false;
      if (filters.scope === 'favorites' && !isFav) return false;
    }

    if (filters.source !== 'all' && item.sourceName !== filters.source) return false;
    if (
      filters.tag !== 'all' &&
      !item.tags.some((t) => t.toLowerCase() === filters.tag.toLowerCase())
    ) {
      return false;
    }

    if (periodMs !== null) {
      const itemMs = Date.parse(item.publishedAt);
      if (!Number.isNaN(itemMs) && nowMs - itemMs > periodMs) {
        return false;
      }
    }

    if (tokens.length > 0) {
      const hay = `${item.title} ${item.summaryFr} ${item.sourceName} ${item.tags.join(' ')}`.toLowerCase();
      if (!tokens.every((t) => hay.includes(t))) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sort === 'sources') {
      return b.clusterSize - a.clusterSize || Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    }
    if (filters.sort === 'title') {
      return a.title.localeCompare(b.title, 'fr');
    }
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  });
}

export function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildOpmlXml(
  news: NewsItem[],
  options: { title?: string; origin?: string } = {},
): string {
  const title = options.title ?? 'AI Radar Hub — Flux suivis';
  const origin = options.origin ?? 'https://ai-radar-hub.local';
  const uniqueSources = new Map<string, { name: string; htmlUrl: string; tags: Set<string> }>();

  for (const item of news) {
    let domainUrl = origin;
    try {
      const parsed = new URL(item.source_url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        domainUrl = parsed.origin;
      }
    } catch {
      // keep fallback origin
    }
    const existing = uniqueSources.get(item.sourceName);
    if (existing) {
      item.tags.forEach((t) => existing.tags.add(t));
    } else {
      uniqueSources.set(item.sourceName, {
        name: item.sourceName,
        htmlUrl: domainUrl,
        tags: new Set(item.tags),
      });
    }
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head>',
    `    <title>${escapeXmlAttr(title)}</title>`,
    '  </head>',
    '  <body>',
    `    <outline text="${escapeXmlAttr('AI Radar Hub — Flux agrégé')}" title="${escapeXmlAttr('AI Radar Hub — Flux agrégé')}" type="rss" xmlUrl="${escapeXmlAttr(`${origin}/rss.xml`)}" htmlUrl="${escapeXmlAttr(origin)}" />`,
  ];

  const sortedTags = Array.from(
    new Set(news.flatMap((n) => n.tags.map((t) => t.trim().toLowerCase())).filter(Boolean)),
  )
    .sort()
    .slice(0, 12);

  for (const tag of sortedTags) {
    lines.push(
      `    <outline text="${escapeXmlAttr(`AI Radar · #${tag}`)}" title="${escapeXmlAttr(`AI Radar · #${tag}`)}" type="rss" xmlUrl="${escapeXmlAttr(`${origin}/rss.xml?tag=${encodeURIComponent(tag)}`)}" htmlUrl="${escapeXmlAttr(origin)}" />`,
    );
  }

  for (const source of uniqueSources.values()) {
    lines.push(
      `    <outline text="${escapeXmlAttr(source.name)}" title="${escapeXmlAttr(source.name)}" type="link" htmlUrl="${escapeXmlAttr(source.htmlUrl)}" />`,
    );
  }

  lines.push('  </body>', '</opml>');
  return lines.join('\n');
}
