import type { TipCard, TipCategory } from '../shared/schemas.ts';

export type TipFilterCategory =
  | 'all'
  | 'quotas'
  | 'tokens'
  | 'prompts'
  | 'harnais'
  | 'securite'
  | 'local';

export const TIP_FILTER_TABS: Array<{ id: TipFilterCategory; label: string }> = [
  { id: 'all', label: 'Toutes' },
  { id: 'quotas', label: 'Quotas' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'prompts', label: 'Prompts' },
  { id: 'harnais', label: 'Harnais' },
  { id: 'securite', label: 'Sécurité' },
  { id: 'local', label: 'Local' },
];

export const TIP_CATEGORY_LABEL: Record<TipCategory, string> = {
  couts_tokens: 'Tokens',
  prompt_caching: 'Prompts',
  memoire_agent: 'Harnais',
  fiabilite_api: 'Quotas',
  endpoints_gratuits: 'Quotas',
  securite: 'Sécurité',
  ecosysteme_agents: 'Harnais',
  modeles_2026: 'Local',
};

export function tipMatchesCategory(tip: TipCard, category: TipFilterCategory): boolean {
  if (category === 'all') return true;
  const tagText = `${tip.tags.join(' ')} ${tip.title} ${tip.summary}`.toLowerCase();
  if (category === 'quotas') {
    return (
      tip.category === 'fiabilite_api' ||
      tip.category === 'endpoints_gratuits' ||
      /quota|429|rpm|rpd|sans cb/.test(tagText)
    );
  }
  if (category === 'tokens') {
    return tip.category === 'couts_tokens' || /token|cache/.test(tagText);
  }
  if (category === 'prompts') {
    return tip.category === 'prompt_caching' || /prompt|préfixe|injection/.test(tagText);
  }
  if (category === 'harnais') {
    return (
      tip.category === 'memoire_agent' ||
      tip.category === 'ecosysteme_agents' ||
      /agents\.md|memory-bank|mcp|skill\.md|tool calling/.test(tagText)
    );
  }
  if (category === 'securite') {
    return tip.category === 'securite' || /ssrf|rgpd|eee|zdr|secret|sandbox/.test(tagText);
  }
  if (category === 'local') {
    return (
      tip.category === 'modeles_2026' ||
      /local|ollama|llama\.cpp|poids ouverts|mit|cache/.test(tagText)
    );
  }
  return false;
}

export interface TipFilters {
  q: string;
  category: TipFilterCategory;
  favoritesOnly: boolean;
}

export function filterTips(
  tips: TipCard[],
  filters: TipFilters,
  favoriteIds: string[],
): TipCard[] {
  const tokens = filters.q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return tips.filter((tip) => {
    if (filters.favoritesOnly && !favoriteIds.includes(tip.id)) return false;
    if (!tipMatchesCategory(tip, filters.category)) return false;
    if (tokens.length > 0) {
      const hay = `${tip.title} ${tip.summary} ${tip.tags.join(' ')} ${tip.checklist.join(' ')}`.toLowerCase();
      if (!tokens.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
}

export const TIP_FAVS_STORAGE_KEY = 'ai-radar-hub:tip-favs:v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadTipFavorites(storage?: StorageLike | null): string[] {
  const target =
    storage === undefined
      ? typeof window !== 'undefined'
        ? window.localStorage
        : null
      : storage;
  if (!target) return [];
  try {
    const raw = target.getItem(TIP_FAVS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveTipFavorites(ids: string[], storage?: StorageLike | null): void {
  const target =
    storage === undefined
      ? typeof window !== 'undefined'
        ? window.localStorage
        : null
      : storage;
  if (!target) return;
  try {
    target.setItem(TIP_FAVS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors.
  }
}

export function toggleTipFavorite(ids: string[], tipId: string): string[] {
  return ids.includes(tipId) ? ids.filter((id) => id !== tipId) : [...ids, tipId];
}
