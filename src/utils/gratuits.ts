import {
  CardRequirementSchema,
  DataPolicySchema,
  EeaStatusSchema,
  VerificationTierSchema,
  type CardRequirement,
  type DataPolicy,
  type EeaStatus,
  type FreeModelOffer,
  type VerificationTier,
} from '../shared/schemas.ts';

export type CompatFilter = 'all' | 'openai' | 'anthropic';
export type GratuitsSortKey = 'context' | 'provider' | 'card' | 'policy' | 'tier';
export type SortDirection = 'asc' | 'desc';
export type GratuitsViewMode = 'table' | 'cards';

export interface GratuitsFilters {
  q: string;
  card: 'all' | CardRequirement;
  policy: 'all' | DataPolicy;
  eea: 'all' | EeaStatus;
  compat: CompatFilter;
  tier: 'all' | VerificationTier;
  tools: boolean;
  vision: boolean;
  reasoning: boolean;
  minCtx: number;
  sortBy: GratuitsSortKey;
  sortDir: SortDirection;
  view: GratuitsViewMode;
}

export const DEFAULT_GRATUITS_FILTERS: GratuitsFilters = {
  q: '',
  card: 'none',
  policy: 'all',
  eea: 'all',
  compat: 'all',
  tier: 'all',
  tools: false,
  vision: false,
  reasoning: false,
  minCtx: 0,
  sortBy: 'context',
  sortDir: 'desc',
  view: 'table',
};

const VALID_SORT_KEYS: GratuitsSortKey[] = ['context', 'provider', 'card', 'policy', 'tier'];
const CARD_RANK: Record<CardRequirement, number> = {
  none: 0,
  in_app_only: 1,
  one_time_deposit: 2,
  card_trial: 3,
  user_pays: 4,
  unknown: 5,
};
const POLICY_RANK: Record<DataPolicy, number> = {
  zdr: 0,
  no_training: 1,
  unknown: 2,
  may_train: 3,
};
const TIER_RANK: Record<VerificationTier, number> = {
  verified_api: 0,
  local_probe: 1,
  official_rss: 2,
  community_feed: 3,
  web_lead: 4,
};

export function parseGratuitsFiltersFromSearch(search: string): GratuitsFilters {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const next: GratuitsFilters = { ...DEFAULT_GRATUITS_FILTERS };

  const q = params.get('q');
  if (q !== null) next.q = q.slice(0, 120);

  const card = params.get('card');
  if (card === 'all') next.card = 'all';
  else if (card) {
    const parsed = CardRequirementSchema.safeParse(card);
    if (parsed.success) next.card = parsed.data;
  }

  const policy = params.get('policy');
  if (policy === 'all') next.policy = 'all';
  else if (policy) {
    const parsed = DataPolicySchema.safeParse(policy);
    if (parsed.success) next.policy = parsed.data;
  }

  const eea = params.get('eea');
  if (eea === 'all') next.eea = 'all';
  else if (eea) {
    const parsed = EeaStatusSchema.safeParse(eea);
    if (parsed.success) next.eea = parsed.data;
  }

  const compat = params.get('compat');
  if (compat === 'openai' || compat === 'anthropic' || compat === 'all') {
    next.compat = compat;
  }

  const tier = params.get('tier');
  if (tier === 'all') next.tier = 'all';
  else if (tier) {
    const parsed = VerificationTierSchema.safeParse(tier);
    if (parsed.success) next.tier = parsed.data;
  }

  if (params.get('tools') === '1') next.tools = true;
  if (params.get('vision') === '1') next.vision = true;
  if (params.get('reasoning') === '1') next.reasoning = true;

  const minCtx = Number(params.get('minCtx'));
  if (Number.isFinite(minCtx) && minCtx >= 0) next.minCtx = Math.floor(minCtx);

  const sortBy = params.get('sortBy') as GratuitsSortKey | null;
  if (sortBy && VALID_SORT_KEYS.includes(sortBy)) next.sortBy = sortBy;

  const sortDir = params.get('sortDir');
  if (sortDir === 'asc' || sortDir === 'desc') next.sortDir = sortDir;

  const view = params.get('view');
  if (view === 'table' || view === 'cards') next.view = view;

  return next;
}

export function serializeGratuitsFiltersToSearch(filters: GratuitsFilters): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.card !== DEFAULT_GRATUITS_FILTERS.card) params.set('card', filters.card);
  if (filters.policy !== 'all') params.set('policy', filters.policy);
  if (filters.eea !== 'all') params.set('eea', filters.eea);
  if (filters.compat !== 'all') params.set('compat', filters.compat);
  if (filters.tier !== 'all') params.set('tier', filters.tier);
  if (filters.tools) params.set('tools', '1');
  if (filters.vision) params.set('vision', '1');
  if (filters.reasoning) params.set('reasoning', '1');
  if (filters.minCtx > 0) params.set('minCtx', String(filters.minCtx));
  if (filters.sortBy !== DEFAULT_GRATUITS_FILTERS.sortBy) params.set('sortBy', filters.sortBy);
  if (filters.sortDir !== DEFAULT_GRATUITS_FILTERS.sortDir) params.set('sortDir', filters.sortDir);
  if (filters.view !== DEFAULT_GRATUITS_FILTERS.view) params.set('view', filters.view);

  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function isAnthropicCompatible(offer: FreeModelOffer): boolean {
  return /anthropic|claude/i.test(`${offer.provider} ${offer.modelId} ${offer.evidence_excerpt}`);
}

export function filterAndSortOffers(
  offers: FreeModelOffer[],
  filters: GratuitsFilters,
): FreeModelOffer[] {
  const tokens = filters.q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = offers.filter((offer) => {
    if (filters.card !== 'all' && offer.card_requirement !== filters.card) return false;
    if (filters.policy !== 'all' && offer.data_policy !== filters.policy) return false;
    if (filters.eea !== 'all' && offer.eea_status !== filters.eea) return false;
    if (filters.tier !== 'all' && offer.verification_tier !== filters.tier) return false;
    if (filters.compat === 'openai' && !offer.openaiCompat) return false;
    if (filters.compat === 'anthropic' && !isAnthropicCompatible(offer)) return false;
    if (filters.tools && !offer.tools) return false;
    if (filters.vision && !offer.vision) return false;
    if (filters.reasoning && !offer.reasoning) return false;
    if (filters.minCtx > 0 && offer.contextTokens < filters.minCtx) return false;

    if (tokens.length > 0) {
      const hay = `${offer.provider} ${offer.modelName} ${offer.modelId} ${offer.quotaSummary} ${offer.evidence_excerpt}`.toLowerCase();
      if (!tokens.every((token) => hay.includes(token))) return false;
    }
    return true;
  });

  const multiplier = filters.sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    let cmp = 0;
    if (filters.sortBy === 'context') {
      cmp = a.contextTokens - b.contextTokens;
    } else if (filters.sortBy === 'provider') {
      cmp = a.provider.localeCompare(b.provider, 'fr') || a.modelName.localeCompare(b.modelName, 'fr');
    } else if (filters.sortBy === 'card') {
      cmp = CARD_RANK[a.card_requirement] - CARD_RANK[b.card_requirement];
    } else if (filters.sortBy === 'policy') {
      cmp = POLICY_RANK[a.data_policy] - POLICY_RANK[b.data_policy];
    } else if (filters.sortBy === 'tier') {
      cmp = TIER_RANK[a.verification_tier] - TIER_RANK[b.verification_tier];
    }
    if (cmp === 0) {
      return a.provider.localeCompare(b.provider, 'fr');
    }
    return cmp * multiplier;
  });
}

export function toggleCompareSelection(
  currentIds: string[],
  targetId: string,
  maxItems = 4,
): string[] {
  if (currentIds.includes(targetId)) {
    return currentIds.filter((id) => id !== targetId);
  }
  if (currentIds.length >= maxItems) {
    return currentIds;
  }
  return [...currentIds, targetId];
}

export interface OfferSnippet {
  id: 'curl' | 'ts' | 'python' | 'opencode' | 'pi' | 'litellm';
  label: string;
  code: string;
}

function inferEnvKeyName(provider: string): string {
  const cleaned = provider
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${cleaned || 'LLM'}_API_KEY`;
}

function inferBaseUrl(offer: FreeModelOffer): string {
  const text = `${offer.provider} ${offer.source_url}`.toLowerCase();
  if (text.includes('openrouter')) return 'https://openrouter.ai/api/v1';
  if (text.includes('groq')) return 'https://api.groq.com/openai/v1';
  if (text.includes('cerebras')) return 'https://api.cerebras.ai/v1';
  if (text.includes('google') || text.includes('gemini')) {
    return 'https://generativelanguage.googleapis.com/v1beta/openai';
  }
  if (text.includes('cloudflare')) {
    return 'https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai/v1';
  }
  if (text.includes('ollama') || text.includes('local')) {
    return 'http://localhost:11434/v1';
  }
  return 'https://api.example.com/v1';
}

export function buildOfferSnippets(offer: FreeModelOffer): OfferSnippet[] {
  const envKey = inferEnvKeyName(offer.provider);
  const baseUrl = inferBaseUrl(offer);
  const slug = offer.id.replace(/[^a-z0-9-]/gi, '-').toLowerCase();

  const curl = [
    `curl ${baseUrl}/chat/completions \\`,
    `  -H "Authorization: Bearer $${envKey}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{`,
    `    "model": "${offer.modelId}",`,
    `    "messages": [{"role": "user", "content": "Bonjour"}]`,
    `  }'`,
  ].join('\n');

  const ts = [
    `import OpenAI from "openai";`,
    ``,
    `const client = new OpenAI({`,
    `  baseURL: "${baseUrl}",`,
    `  apiKey: process.env.${envKey},`,
    `});`,
    ``,
    `const res = await client.chat.completions.create({`,
    `  model: "${offer.modelId}",`,
    `  messages: [{ role: "user", content: "Bonjour" }],`,
    `});`,
  ].join('\n');

  const python = [
    `import os`,
    `from openai import OpenAI`,
    ``,
    `client = OpenAI(`,
    `    base_url="${baseUrl}",`,
    `    api_key=os.environ["${envKey}"],`,
    `)`,
    ``,
    `res = client.chat.completions.create(`,
    `    model="${offer.modelId}",`,
    `    messages=[{"role": "user", "content": "Bonjour"}],`,
    `)`,
  ].join('\n');

  const opencode = JSON.stringify(
    {
      provider: {
        [slug]: {
          npm: '@ai-sdk/openai-compatible',
          name: offer.provider,
          options: {
            baseURL: baseUrl,
            apiKey: `{env:${envKey}}`,
          },
          models: {
            [offer.modelId]: {
              name: offer.modelName,
              limit: { context: offer.contextTokens || 128000 },
            },
          },
        },
      },
    },
    null,
    2,
  );

  const pi = JSON.stringify(
    {
      models: [
        {
          id: offer.modelId,
          provider: offer.provider,
          baseUrl,
          apiKeyEnv: envKey,
          contextWindow: offer.contextTokens || 128000,
          tools: offer.tools,
          vision: offer.vision,
        },
      ],
    },
    null,
    2,
  );

  const litellm = [
    `model_list:`,
    `  - model_name: free-${slug}`,
    `    litellm_params:`,
    `      model: openai/${offer.modelId}`,
    `      api_base: ${baseUrl}`,
    `      api_key: os.environ/${envKey}`,
  ].join('\n');

  return [
    { id: 'curl', label: 'curl', code: curl },
    { id: 'ts', label: 'TS SDK', code: ts },
    { id: 'python', label: 'Python', code: python },
    { id: 'opencode', label: 'OpenCode', code: opencode },
    { id: 'pi', label: 'Pi', code: pi },
    { id: 'litellm', label: 'LiteLLM', code: litellm },
  ];
}

export type GratuitsBucketId =
  | 'permanent_no_card'
  | 'one_time_deposit'
  | 'promo_trial'
  | 'retired_402';

export interface OfferBucketSummary {
  id: GratuitsBucketId;
  label: string;
  subtitle: string;
  count: number;
  tone: 'accent' | 'cyan' | 'amber' | 'coral';
}

export function classifyOfferBucket(offer: FreeModelOffer): GratuitsBucketId {
  const caveatText = `${offer.caveat ?? ''} ${offer.quotaSummary}`.toLowerCase();
  if (/\b402\b|retir[ée]|coup[ée]|supprim[ée]/i.test(caveatText)) {
    return 'retired_402';
  }
  if (offer.card_requirement === 'none') {
    if (/promo|limit[ée]e|temporaire|limited time/i.test(caveatText)) {
      return 'promo_trial';
    }
    return 'permanent_no_card';
  }
  if (offer.card_requirement === 'one_time_deposit') {
    return 'one_time_deposit';
  }
  return 'promo_trial';
}

export function summarizeOfferBuckets(
  offers: FreeModelOffer[],
  retiredEventsCount = 0,
): OfferBucketSummary[] {
  let permanent = 0;
  let deposit = 0;
  let promo = 0;
  let retired = 0;

  for (const offer of offers) {
    const bucket = classifyOfferBucket(offer);
    if (bucket === 'permanent_no_card') permanent += 1;
    else if (bucket === 'one_time_deposit') deposit += 1;
    else if (bucket === 'promo_trial') promo += 1;
    else retired += 1;
  }

  return [
    {
      id: 'permanent_no_card',
      label: 'Permanent sans CB',
      subtitle: 'Accès $0 sans carte requise',
      count: permanent,
      tone: 'accent',
    },
    {
      id: 'one_time_deposit',
      label: 'Dépôt unique',
      subtitle: 'Palier débloqué par crédit initial',
      count: deposit,
      tone: 'cyan',
    },
    {
      id: 'promo_trial',
      label: 'Promo / Essai',
      subtitle: 'Durée limitée, essai CB ou quota à vérifier',
      count: promo,
      tone: 'amber',
    },
    {
      id: 'retired_402',
      label: 'Retiré / 402',
      subtitle: 'Offres retirées ou coupures récentes',
      count: Math.max(retired, retiredEventsCount),
      tone: 'coral',
    },
  ];
}
