import { XMLParser } from 'fast-xml-parser';
import type {
  CardRequirement,
  DataPolicy,
  EeaStatus,
  FreeModelOffer,
  NewsItem,
  UseCaseKey,
} from '../../src/shared/schemas';
import {
  canonicalizeUrl,
  hashString,
  sanitizeLinkUrl,
  stripHtmlToText,
} from './security';
import type { FeedSourceDef } from './sources';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  processEntities: false,
  trimValues: true,
  parseTagValue: false,
});

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  const rec = asRecord(value);
  if (rec && typeof rec['#text'] === 'string') return rec['#text'].trim();
  return '';
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null) return [];
  return [value];
}

function toSafeIso(raw: string, fallbackIso: string): string {
  if (!raw) return fallbackIso;
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return fallbackIso;
  return new Date(parsed).toISOString();
}

function inferUseCases(params: {
  contextTokens: number;
  tools: boolean;
  vision: boolean;
  modelId: string;
  dataPolicy: DataPolicy;
}): UseCaseKey[] {
  const cases: UseCaseKey[] = [];
  if (params.contextTokens >= 500_000) cases.push('planning_1m');
  if (params.tools) cases.push('coding_tools');
  if (params.vision) cases.push('vision');
  if (/embed|bge|nomic|e5/i.test(params.modelId)) cases.push('embeddings');
  if (params.dataPolicy === 'zdr') cases.push('zdr');
  if (/ollama/i.test(params.modelId)) cases.push('local');
  return cases;
}

function normalizePolicy(raw: unknown): DataPolicy {
  const str = asString(raw).toLowerCase();
  if (str.includes('zdr') || str.includes('zero')) return 'zdr';
  if (str.includes('no_train') || str.includes('no-train') || str.includes('never')) {
    return 'no_training';
  }
  if (str.includes('may_train') || str.includes('trains') || str === 'train') {
    return 'may_train';
  }
  return 'unknown';
}

function normalizeCard(raw: unknown): CardRequirement {
  if (raw === false) return 'none';
  if (raw === true) return 'card_trial';
  const str = asString(raw).toLowerCase();
  if (!str) return 'unknown';
  if (str.includes('no') || str.includes('none') || str.includes('free')) return 'none';
  if (str.includes('deposit')) return 'one_time_deposit';
  if (str.includes('trial') || str.includes('card')) return 'card_trial';
  if (str.includes('in_app') || str.includes('in-app')) return 'in_app_only';
  if (str.includes('paid') || str.includes('pay')) return 'user_pays';
  return 'unknown';
}

function inferEeaStatus(provider: string): EeaStatus {
  const lower = provider.toLowerCase();
  if (lower.includes('google') || lower.includes('gemini')) {
    return 'personal_only_no_end_users';
  }
  return 'unknown';
}

export function parseOpenRouterModels(
  payload: unknown,
  sourceUrl: string,
  checkedAt: string,
): FreeModelOffer[] {
  const root = asRecord(payload);
  const rows = asArray(root?.data);
  const offers: FreeModelOffer[] = [];

  for (const row of rows) {
    const rec = asRecord(row);
    if (!rec) continue;
    const id = asString(rec.id);
    if (!id) continue;

    const pricing = asRecord(rec.pricing);
    const promptPrice = asNumber(pricing?.prompt);
    const completionPrice = asNumber(pricing?.completion);
    const isFree =
      id.endsWith(':free') ||
      (promptPrice === 0 && completionPrice === 0);
    if (!isFree) continue;

    const arch = asRecord(rec.architecture);
    const inputModalities = asArray(arch?.input_modalities).map((v) =>
      asString(v).toLowerCase(),
    );
    const supportedParams = asArray(rec.supported_parameters).map((v) =>
      asString(v).toLowerCase(),
    );

    const contextTokens = Math.max(0, Math.round(asNumber(rec.context_length) ?? 0));
    const vision =
      inputModalities.includes('image') ||
      asString(arch?.modality).toLowerCase().includes('image');
    const tools = supportedParams.includes('tools');
    const reasoning =
      supportedParams.includes('reasoning') ||
      supportedParams.includes('include_reasoning') ||
      /r1|think|reason/i.test(id);
    const name = asString(rec.name) || id;
    const providerLabel = id.includes('/') ? `OpenRouter (${id.split('/')[0]})` : 'OpenRouter';

    offers.push({
      id: `or-${hashString(id)}`,
      provider: providerLabel,
      modelName: name.slice(0, 120),
      modelId: id,
      contextTokens,
      quotaSummary: 'Modèle :free OpenRouter (plafond variable)',
      rpm: null,
      rpd: null,
      tpm: null,
      tools,
      vision,
      reasoning,
      openaiCompat: true,
      useCases: inferUseCases({
        contextTokens,
        tools,
        vision,
        modelId: id,
        dataPolicy: 'unknown',
      }),
      verification_tier: 'verified_api',
      source_url: sanitizeLinkUrl(sourceUrl, 'https://openrouter.ai/api/v1/models'),
      checked_at: checkedAt,
      evidence_excerpt: stripHtmlToText(
        `OpenRouter pricing prompt=${pricing?.prompt ?? '0'} completion=${pricing?.completion ?? '0'} ctx=${contextTokens}`,
        380,
      ),
      data_policy: 'unknown',
      card_requirement: 'none',
      eea_status: 'ok',
      expires_at: null,
    });
  }

  return offers;
}

export function parseFreeLlmProviders(
  payload: unknown,
  sourceUrl: string,
  checkedAt: string,
): FreeModelOffer[] {
  const root = asRecord(payload);
  const list = Array.isArray(payload)
    ? payload
    : asArray(root?.providers ?? root?.data ?? []);
  const offers: FreeModelOffer[] = [];

  for (const entry of list) {
    const rec = asRecord(entry);
    if (!rec) continue;
    const providerName = asString(rec.name || rec.provider || rec.id);
    if (!providerName) continue;

    const cardReq = normalizeCard(
      rec.credit_card_required ?? rec.card_required ?? rec.billing ?? rec.tier,
    );
    const dataPolicy = normalizePolicy(rec.data_policy ?? rec.privacy ?? rec.data_use);
    const models = asArray(rec.models);
    const firstModel = asRecord(models[0]);
    const modelId =
      asString(firstModel?.id ?? rec.default_model ?? rec.id) ||
      providerName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const contextTokens = Math.max(
      0,
      Math.round(asNumber(firstModel?.context_length ?? rec.max_context ?? rec.context_window) ?? 0),
    );
    const quotaText =
      asString(rec.free_tier_limits ?? rec.limits ?? rec.quota) ||
      'Palier gratuit documenté dans nejib1/Free-LLM';
    const rawUrl = asString(rec.url ?? rec.docs_url ?? rec.api_url);

    offers.push({
      id: `flp-${hashString(providerName + modelId)}`,
      provider: providerName.slice(0, 80),
      modelName: asString(firstModel?.name) || `${providerName} (free tier)`,
      modelId: modelId.slice(0, 140),
      contextTokens,
      quotaSummary: stripHtmlToText(quotaText, 140),
      rpm: asNumber(rec.rpm),
      rpd: asNumber(rec.rpd),
      tpm: asNumber(rec.tpm),
      tools: Boolean(rec.tools ?? firstModel?.tools),
      vision: Boolean(rec.vision ?? firstModel?.vision),
      reasoning: Boolean(rec.reasoning ?? firstModel?.reasoning),
      openaiCompat: rec.openai_compatible !== false,
      useCases: inferUseCases({
        contextTokens,
        tools: Boolean(rec.tools ?? firstModel?.tools),
        vision: Boolean(rec.vision ?? firstModel?.vision),
        modelId,
        dataPolicy,
      }),
      verification_tier: 'community_feed',
      source_url: sanitizeLinkUrl(rawUrl || sourceUrl, sourceUrl),
      checked_at: checkedAt,
      evidence_excerpt: stripHtmlToText(
        `${providerName}: ${quotaText}`,
        380,
      ),
      data_policy: dataPolicy,
      card_requirement: cardReq,
      eea_status: inferEeaStatus(providerName),
      expires_at: null,
    });
  }

  return offers;
}

export function parseFreeLlmCatalog(
  payload: unknown,
  sourceUrl: string,
  checkedAt: string,
): FreeModelOffer[] {
  const root = asRecord(payload);
  const directRows = Array.isArray(payload)
    ? payload
    : asArray(root?.models ?? root?.data ?? root?.entries ?? []);
  const offers: FreeModelOffer[] = [];

  if (directRows.length > 0) {
    for (const row of directRows.slice(0, 120)) {
      const rec = asRecord(row);
      if (!rec) continue;
      const provider = asString(rec.provider || rec.vendor || 'Free-LLM');
      const modelId = asString(rec.id || rec.model_id || rec.model);
      if (!modelId) continue;

      const contextTokens = Math.max(
        0,
        Math.round(asNumber(rec.context_length ?? rec.context_window ?? rec.context) ?? 0),
      );
      const dataPolicy = normalizePolicy(rec.data_policy ?? rec.data_use);
      const cardReq = normalizeCard(rec.card_requirement ?? rec.credit_card_required);
      const tools = Boolean(rec.tools ?? rec.function_calling);
      const vision = Boolean(rec.vision ?? rec.multimodal);

      offers.push({
        id: `flc-${hashString(provider + modelId)}`,
        provider: provider.slice(0, 80),
        modelName: asString(rec.name || modelId).slice(0, 120),
        modelId: modelId.slice(0, 140),
        contextTokens,
        quotaSummary: stripHtmlToText(
          asString(rec.quota ?? rec.limits ?? 'Référencé free-llm.com/catalog.json'),
          140,
        ),
        rpm: asNumber(rec.rpm),
        rpd: asNumber(rec.rpd),
        tpm: asNumber(rec.tpm),
        tools,
        vision,
        reasoning: Boolean(rec.reasoning),
        openaiCompat: rec.openai_compatible !== false,
        useCases: inferUseCases({ contextTokens, tools, vision, modelId, dataPolicy }),
        verification_tier: 'community_feed',
        source_url: sanitizeLinkUrl(asString(rec.url) || sourceUrl, sourceUrl),
        checked_at: checkedAt,
        evidence_excerpt: stripHtmlToText(
          `${provider} ${modelId} ctx=${contextTokens}`,
          380,
        ),
        data_policy: dataPolicy,
        card_requirement: cardReq,
        eea_status: inferEeaStatus(provider),
        expires_at: null,
      });
    }
    return offers;
  }

  // Real free-llm.com/catalog.json shape: { providers: [{ name, models: [...] }] }
  const providerRows = asArray(root?.providers);
  for (const prov of providerRows) {
    const pRec = asRecord(prov);
    if (!pRec) continue;
    const provider = asString(pRec.name || pRec.provider || pRec.id || 'Free-LLM');
    const provCard = normalizeCard(
      pRec.credit_card_required ?? pRec.card_requirement ?? pRec.card_required,
    );
    const provPolicy = normalizePolicy(pRec.data_policy ?? pRec.data_use ?? pRec.privacy);
    const nestedModels = asArray(pRec.models);

    if (nestedModels.length === 0) {
      const modelId = asString(pRec.default_model || pRec.id || provider);
      offers.push({
        id: `flc-${hashString(provider + modelId)}`,
        provider: provider.slice(0, 80),
        modelName: `${provider} (free tier)`,
        modelId: modelId.slice(0, 140),
        contextTokens: Math.max(0, Math.round(asNumber(pRec.max_context ?? pRec.context_window) ?? 0)),
        quotaSummary: stripHtmlToText(asString(pRec.free_tier_limits ?? pRec.limits ?? 'Free-LLM catalog'), 140),
        rpm: asNumber(pRec.rpm),
        rpd: asNumber(pRec.rpd),
        tpm: asNumber(pRec.tpm),
        tools: Boolean(pRec.tools),
        vision: Boolean(pRec.vision),
        reasoning: Boolean(pRec.reasoning),
        openaiCompat: pRec.openai_compatible !== false,
        useCases: inferUseCases({
          contextTokens: Math.max(0, Math.round(asNumber(pRec.max_context) ?? 0)),
          tools: Boolean(pRec.tools),
          vision: Boolean(pRec.vision),
          modelId,
          dataPolicy: provPolicy,
        }),
        verification_tier: 'community_feed',
        source_url: sanitizeLinkUrl(asString(pRec.url || pRec.docs_url) || sourceUrl, sourceUrl),
        checked_at: checkedAt,
        evidence_excerpt: stripHtmlToText(`free-llm.com ${provider}`, 380),
        data_policy: provPolicy,
        card_requirement: provCard,
        eea_status: inferEeaStatus(provider),
        expires_at: null,
      });
    } else {
      for (const m of nestedModels.slice(0, 3)) {
        const mRec = asRecord(m);
        if (!mRec) continue;
        const modelId = asString(mRec.id || mRec.model_id || mRec.name);
        if (!modelId) continue;
        const contextTokens = Math.max(
          0,
          Math.round(asNumber(mRec.context_length ?? mRec.context_window ?? pRec.max_context) ?? 0),
        );
        const tools = Boolean(mRec.tools ?? pRec.tools);
        const vision = Boolean(mRec.vision ?? pRec.vision);
        offers.push({
          id: `flc-${hashString(provider + modelId)}`,
          provider: provider.slice(0, 80),
          modelName: asString(mRec.name || modelId).slice(0, 120),
          modelId: modelId.slice(0, 140),
          contextTokens,
          quotaSummary: stripHtmlToText(
            asString(mRec.quota ?? pRec.free_tier_limits ?? 'Free-LLM catalog'),
            140,
          ),
          rpm: asNumber(mRec.rpm ?? pRec.rpm),
          rpd: asNumber(mRec.rpd ?? pRec.rpd),
          tpm: asNumber(mRec.tpm ?? pRec.tpm),
          tools,
          vision,
          reasoning: Boolean(mRec.reasoning ?? pRec.reasoning),
          openaiCompat: pRec.openai_compatible !== false,
          useCases: inferUseCases({ contextTokens, tools, vision, modelId, dataPolicy: provPolicy }),
          verification_tier: 'community_feed',
          source_url: sanitizeLinkUrl(asString(pRec.url || pRec.docs_url) || sourceUrl, sourceUrl),
          checked_at: checkedAt,
          evidence_excerpt: stripHtmlToText(`free-llm.com ${provider} / ${modelId}`, 380),
          data_policy: provPolicy,
          card_requirement: provCard,
          eea_status: inferEeaStatus(provider),
          expires_at: null,
        });
      }
    }

    if (offers.length >= 120) {
      break;
    }
  }

  return offers;
}

export function parseClawLabsModels(
  payload: unknown,
  sourceUrl: string,
  checkedAt: string,
): FreeModelOffer[] {
  const root = asRecord(payload);
  const rows = Array.isArray(payload)
    ? payload
    : asArray(root?.models ?? root?.data ?? []);
  const offers: FreeModelOffer[] = [];

  for (const row of rows.slice(0, 120)) {
    const rec = asRecord(row);
    if (!rec) continue;
    const modelId = asString(rec.id || rec.model_id || rec.slug || rec.name);
    if (!modelId) continue;
    const provider = asString(rec.provider || rec.host || 'ClawLabsAI');
    const dataPolicy = normalizePolicy(rec.data_use ?? rec.data_policy ?? rec.privacy);
    const cardReq = normalizeCard(rec.card_required ?? rec.credit_card ?? 'none');
    const contextTokens = Math.max(
      0,
      Math.round(asNumber(rec.context_window ?? rec.context_length ?? rec.context) ?? 0),
    );
    const tools = Boolean(rec.tools ?? rec.tool_calling);
    const vision = Boolean(rec.vision);

    offers.push({
      id: `cl-${hashString(provider + modelId)}`,
      provider: provider.slice(0, 80),
      modelName: asString(rec.name || modelId).slice(0, 120),
      modelId: modelId.slice(0, 140),
      contextTokens,
      quotaSummary: stripHtmlToText(
        asString(rec.limits ?? rec.quota ?? 'Suivi ClawLabsAI free-ai-models'),
        140,
      ),
      rpm: asNumber(rec.rpm),
      rpd: asNumber(rec.rpd),
      tpm: asNumber(rec.tpm),
      tools,
      vision,
      reasoning: Boolean(rec.reasoning),
      openaiCompat: rec.openai_compatible !== false,
      useCases: inferUseCases({ contextTokens, tools, vision, modelId, dataPolicy }),
      verification_tier: 'community_feed',
      source_url: sanitizeLinkUrl(asString(rec.url) || sourceUrl, sourceUrl),
      checked_at: checkedAt,
      evidence_excerpt: stripHtmlToText(
        `ClawLabsAI data_use=${asString(rec.data_use) || 'unknown'} ctx=${contextTokens}`,
        380,
      ),
      data_policy: dataPolicy,
      card_requirement: cardReq,
      eea_status: inferEeaStatus(provider),
      expires_at: null,
    });
  }

  return offers;
}

function parseRateLimitNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const str = asString(raw).toLowerCase();
  if (!str || str.includes('not published') || str.includes('variable') || str.includes('unknown')) {
    return null;
  }
  const match = str.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const value = Number(match[1].replace(',', '.'));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * Parses surendranb/free-inference/data/providers.json (verified 2026-12-30 format:
 * `{ providers: [{ name, url, free_type, notes, verified, models: [{ name, cost, context_tokens, modality, rpm, rpd, tpm }] }] }`).
 */
export function parseFreeInferenceProviders(
  payload: unknown,
  sourceUrl: string,
  checkedAt: string,
): FreeModelOffer[] {
  const root = asRecord(payload);
  const providers = asArray(root?.providers ?? (Array.isArray(payload) ? payload : []));
  const offers: FreeModelOffer[] = [];

  for (const prov of providers) {
    const pRec = asRecord(prov);
    if (!pRec) continue;
    const providerName = asString(pRec.name);
    if (!providerName) continue;

    const freeType = asString(pRec.free_type).toLowerCase();
    const notes = asString(pRec.notes);
    const notesLower = notes.toLowerCase();
    const verifiedDate = asString(pRec.verified);
    const itemCheckedAt = toSafeIso(verifiedDate, checkedAt);

    let cardReq: CardRequirement = 'unknown';
    if (notesLower.includes('no credit card')) {
      cardReq = 'none';
    } else if (freeType.includes('trial credits')) {
      cardReq = 'card_trial';
    } else if (freeType.includes('promo free')) {
      cardReq = 'none';
    } else if (freeType.includes('rate-limited free')) {
      cardReq = notesLower.includes('credit card required') ? 'card_trial' : 'none';
    }

    const provUrl = sanitizeLinkUrl(asString(pRec.url) || sourceUrl, sourceUrl);
    const models = asArray(pRec.models);

    const quotaFallback =
      stripHtmlToText(
        `${asString(pRec.free_type) || 'Palier gratuit'} — ${notes || 'free-inference'}`,
        140,
      ) || 'Palier gratuit (surendranb/free-inference)';

    if (models.length === 0) {
      offers.push({
        id: `fi-${hashString(providerName)}`,
        provider: providerName.slice(0, 80),
        modelName: `${providerName} (free tier)`,
        modelId: providerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 140),
        contextTokens: 0,
        quotaSummary: quotaFallback,
        rpm: null,
        rpd: null,
        tpm: null,
        tools: false,
        vision: false,
        reasoning: false,
        openaiCompat: true,
        useCases: [],
        verification_tier: 'community_feed',
        source_url: provUrl,
        checked_at: itemCheckedAt,
        evidence_excerpt: stripHtmlToText(`free-inference ${providerName}: ${notes || freeType}`, 380),
        data_policy: 'unknown',
        card_requirement: cardReq,
        eea_status: inferEeaStatus(providerName),
        expires_at: null,
      });
      continue;
    }

    // Keep up to 3 representative $0 models per provider to avoid flooding the catalog
    let addedForProvider = 0;
    for (const m of models) {
      if (addedForProvider >= 3) break;
      const mRec = asRecord(m);
      if (!mRec) continue;
      const cost = asString(mRec.cost).toLowerCase();
      if (cost && cost !== '$0' && cost !== '0' && !cost.includes('free')) continue;

      const modelName = asString(mRec.name);
      if (!modelName) continue;
      const contextTokens = Math.max(0, Math.round(asNumber(mRec.context_tokens) ?? 0));
      const modality = asString(mRec.modality).toLowerCase();
      const vision = modality.includes('vision') || modality.includes('image') || modality.includes('multimodal');
      const reasoning = /reason|r1|think/i.test(modelName);
      const tools = modality === 'code' || modality === 'chat';
      const rpm = parseRateLimitNumber(mRec.rpm);
      const rpd = parseRateLimitNumber(mRec.rpd);
      const tpm = parseRateLimitNumber(mRec.tpm);
      const quotaBits = [
        asString(pRec.free_type),
        rpd !== null ? `${rpd} RPD` : '',
        rpm !== null ? `${rpm} RPM` : '',
      ].filter(Boolean);

      offers.push({
        id: `fi-${hashString(providerName + modelName)}`,
        provider: providerName.slice(0, 80),
        modelName: modelName.slice(0, 120),
        modelId: modelName.slice(0, 140),
        contextTokens,
        quotaSummary: stripHtmlToText(quotaBits.join(' · ') || quotaFallback, 140),
        rpm,
        rpd,
        tpm,
        tools,
        vision,
        reasoning,
        openaiCompat: true,
        useCases: inferUseCases({
          contextTokens,
          tools,
          vision,
          modelId: modelName,
          dataPolicy: 'unknown',
        }),
        verification_tier: 'community_feed',
        source_url: provUrl,
        checked_at: toSafeIso(asString(mRec.verified) || verifiedDate, checkedAt),
        evidence_excerpt: stripHtmlToText(
          `free-inference ${providerName} · ${modelName} (${asString(mRec.cost) || '$0'}) : ${notes || asString(pRec.free_type)}`,
          380,
        ),
        data_policy: 'unknown',
        card_requirement: cardReq,
        eea_status: inferEeaStatus(providerName),
        expires_at: null,
      });
      addedForProvider += 1;
    }
  }

  return offers;
}

const AI_KEYWORD_FILTER_RE =
  /(?:^|[\s'’"«»(\[,:;./-])(?:ia|ai|llm|llms|gpt|gpt-\d+|claude|gemini|mistral|deepseek|llama|qwen|openai|anthropic|deepmind|hugging\s?face|open[\s-]?source|gratuit\w*|free\s+(?:tier|api|model|models)|quota\w*|api|rag|mcp|agent\w*|inf[ée]rence|inference|mod[èe]le\w*|model\w*|token\w*|benchmark\w*|copilot|codex|cursor|cline|opencode|ollama|transformer\w*|neural|machine\s+learning|apprentissage\s+automatique|cyberattaque\w*\s+ia|skill\.md)(?:$|[\s'’"«»)\],:;./-])/i;

/** Strict AI/LLM/open-source/gratuit keyword filter for generalist FR/EN feeds. */
export function matchesAiKeywordFilter(title: string, summary = ''): boolean {
  const haystack = `${title} ${summary}`;
  return AI_KEYWORD_FILTER_RE.test(haystack);
}

export function parseModelsDevApi(
  payload: unknown,
  sourceUrl: string,
  checkedAt: string,
): FreeModelOffer[] {
  const root = asRecord(payload);
  if (!root) return [];
  const offers: FreeModelOffer[] = [];

  for (const [providerKey, providerVal] of Object.entries(root)) {
    const pRec = asRecord(providerVal);
    if (!pRec) continue;
    const providerName = asString(pRec.name) || providerKey;
    const modelsMap = asRecord(pRec.models);
    if (!modelsMap) continue;

    for (const [modelKey, modelVal] of Object.entries(modelsMap)) {
      const mRec = asRecord(modelVal);
      if (!mRec) continue;
      const cost = asRecord(mRec.cost);
      const inputCost = asNumber(cost?.input);
      const outputCost = asNumber(cost?.output);
      if (!(inputCost === 0 && outputCost === 0)) continue;

      const limit = asRecord(mRec.limit);
      const contextTokens = Math.max(0, Math.round(asNumber(limit?.context) ?? 0));
      const modalities = asRecord(mRec.modalities);
      const inputMods = asArray(modalities?.input).map((v) =>
        asString(v).toLowerCase(),
      );
      const vision = inputMods.includes('image');
      const tools = Boolean(mRec.tool_call);
      const reasoning = Boolean(mRec.reasoning);

      offers.push({
        id: `md-${hashString(providerKey + modelKey)}`,
        provider: providerName.slice(0, 80),
        modelName: asString(mRec.name || modelKey).slice(0, 120),
        modelId: modelKey.slice(0, 140),
        contextTokens,
        quotaSummary: 'Coût 0 $/1M tokens selon models.dev',
        rpm: null,
        rpd: null,
        tpm: null,
        tools,
        vision,
        reasoning,
        openaiCompat: true,
        useCases: inferUseCases({
          contextTokens,
          tools,
          vision,
          modelId: modelKey,
          dataPolicy: 'unknown',
        }),
        verification_tier: 'verified_api',
        source_url: sanitizeLinkUrl(asString(pRec.doc) || sourceUrl, sourceUrl),
        checked_at: checkedAt,
        evidence_excerpt: stripHtmlToText(
          `models.dev cost.input=0 cost.output=0 ctx=${contextTokens}`,
          380,
        ),
        data_policy: 'unknown',
        card_requirement: 'unknown',
        eea_status: inferEeaStatus(providerName),
        expires_at: null,
      });

      if (offers.length >= 120) {
        return offers;
      }
    }
  }

  return offers;
}

export function parseHnAlgolia(
  payload: unknown,
  sourceUrl: string,
  checkedAt: string,
): NewsItem[] {
  const root = asRecord(payload);
  const hits = asArray(root?.hits);
  const items: NewsItem[] = [];

  for (const hit of hits) {
    const rec = asRecord(hit);
    if (!rec) continue;
    const title = stripHtmlToText(asString(rec.title), 180);
    if (!title) continue;
    const objectId = asString(rec.objectID) || hashString(title);
    const rawUrl = asString(rec.url) || `https://news.ycombinator.com/item?id=${objectId}`;
    const safeUrl = sanitizeLinkUrl(rawUrl, 'https://news.ycombinator.com');
    const publishedAt = toSafeIso(asString(rec.created_at), checkedAt);
    const points = asNumber(rec.points) ?? 0;
    const comments = asNumber(rec.num_comments) ?? 0;

    const summaryText = `Signal Hacker News (${points} pts, ${comments} comm.) : consulter la source originale pour vérification.`;
    items.push({
      id: `hn-${hashString(objectId)}`,
      title,
      summaryFr: summaryText,
      titleOriginal: title,
      summaryOriginal: summaryText,
      lang: 'en',
      sourceName: 'Hacker News (Algolia)',
      tags: ['Communauté', 'HN'],
      clusterSize: 1,
      publishedAt,
      canonicalHash: hashString(canonicalizeUrl(safeUrl)),
      verification_tier: 'community_feed',
      source_url: safeUrl,
      checked_at: checkedAt,
      evidence_excerpt: stripHtmlToText(`HN item ${objectId}: ${title}`, 380),
      data_policy: 'unknown',
      card_requirement: 'unknown',
      eea_status: 'unknown',
      expires_at: null,
    });
  }

  return items;
}

function extractAtomLink(entry: Record<string, unknown>, fallback: string): string {
  const links = asArray(entry.link);
  for (const link of links) {
    if (typeof link === 'string' && link.trim()) {
      return sanitizeLinkUrl(link, fallback);
    }
    const rec = asRecord(link);
    const href = asString(rec?.['@_href']);
    const rel = asString(rec?.['@_rel']);
    if (href && (!rel || rel === 'alternate')) {
      return sanitizeLinkUrl(href, fallback);
    }
  }
  return fallback;
}

export function parseFeedXml(
  xml: string,
  source: FeedSourceDef,
  checkedAt: string,
  maxItems = 8,
): NewsItem[] {
  if (!xml.trim()) return [];
  let parsed: unknown;
  try {
    parsed = xmlParser.parse(xml);
  } catch {
    return [];
  }
  const root = asRecord(parsed);
  if (!root) return [];

  const tier =
    source.kind === 'lab_rss' || source.kind === 'github_atom'
      ? 'official_rss'
      : 'community_feed';

  const items: NewsItem[] = [];

  // RSS 2.0 (<rss><channel><item>...)
  const rss = asRecord(root.rss);
  const channel = asRecord(rss?.channel);
  const rssItems = asArray(channel?.item);

  // RDF / RSS 1.0 (arXiv)
  const rdf = asRecord(root['rdf:RDF']);
  const rdfItems = asArray(rdf?.item);

  const lang = source.lang ?? 'en';
  const combinedRss = rssItems.length > 0 ? rssItems : rdfItems;
  for (const rawItem of combinedRss) {
    if (items.length >= maxItems) break;
    const rec = asRecord(rawItem);
    if (!rec) continue;
    const title = stripHtmlToText(asString(rec.title), 180);
    if (!title) continue;
    const rawLink = asString(rec.link) || asString(rec.guid);
    const safeUrl = sanitizeLinkUrl(rawLink, source.url);
    const desc = stripHtmlToText(
      asString(rec.description || rec['content:encoded'] || rec.summary),
      260,
    );
    if (source.keywordFilter && !matchesAiKeywordFilter(title, desc)) {
      continue;
    }
    const publishedAt = toSafeIso(
      asString(rec.pubDate || rec['dc:date'] || rec.published),
      checkedAt,
    );
    const summaryText = desc || `Entrée issue de ${source.name}.`;

    items.push({
      id: `${source.id}-${hashString(canonicalizeUrl(safeUrl) + title)}`,
      title,
      summaryFr: summaryText,
      titleOriginal: title,
      summaryOriginal: summaryText,
      lang,
      ...(lang === 'fr' ? { translationStatus: 'native_fr' as const } : {}),
      sourceName: source.name,
      tags: source.tags,
      clusterSize: 1,
      publishedAt,
      canonicalHash: hashString(canonicalizeUrl(safeUrl)),
      verification_tier: tier,
      source_url: safeUrl,
      checked_at: checkedAt,
      evidence_excerpt: stripHtmlToText(desc || title, 380),
      data_policy: 'unknown',
      card_requirement: 'unknown',
      eea_status: 'unknown',
      expires_at: null,
    });
  }

  if (items.length > 0) {
    return items;
  }

  // Atom (<feed><entry>...) — GitHub Releases, Simon Willison & YouTube RSS (metadata only)
  const feed = asRecord(root.feed);
  const entries = asArray(feed?.entry);
  for (const rawEntry of entries) {
    if (items.length >= maxItems) break;
    const rec = asRecord(rawEntry);
    if (!rec) continue;
    const title = stripHtmlToText(asString(rec.title), 180);
    if (!title) continue;
    const safeUrl = extractAtomLink(rec, source.url);
    const mediaGroup = asRecord(rec['media:group']);
    const rawSummary =
      asString(rec.summary) ||
      asString(rec.content) ||
      asString(mediaGroup?.['media:description']);
    const desc = stripHtmlToText(rawSummary, 240);
    if (source.keywordFilter && !matchesAiKeywordFilter(title, desc)) {
      continue;
    }
    const publishedAt = toSafeIso(
      asString(rec.updated || rec.published),
      checkedAt,
    );
    const summaryPrefix =
      source.kind === 'youtube_rss'
        ? 'Métadonnées vidéo YouTube (sans transcription cloud) : '
        : '';
    const summaryText = `${summaryPrefix}${desc || `Publication détectée sur ${source.name}.`}`;

    items.push({
      id: `${source.id}-${hashString(canonicalizeUrl(safeUrl) + title)}`,
      title,
      summaryFr: summaryText,
      titleOriginal: title,
      summaryOriginal: summaryText,
      lang,
      ...(lang === 'fr' ? { translationStatus: 'native_fr' as const } : {}),
      sourceName: source.name,
      tags: source.tags,
      clusterSize: 1,
      publishedAt,
      canonicalHash: hashString(canonicalizeUrl(safeUrl)),
      verification_tier: tier,
      source_url: safeUrl,
      checked_at: checkedAt,
      evidence_excerpt: stripHtmlToText(desc || title, 380),
      data_policy: 'unknown',
      card_requirement: 'unknown',
      eea_status: 'unknown',
      expires_at: null,
    });
  }

  return items;
}
