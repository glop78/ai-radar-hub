import { validatePublicHttpUrl } from './security';

export interface ModelRow {
  id: string;
  provider: string;
  model_name: string;
  model_id: string;
  context_tokens: number;
  quota_summary: string;
  rpm: number | null;
  rpd: number | null;
  tpm: number | null;
  tools: number;
  vision: number;
  reasoning: number;
  openai_compat: number;
  use_cases_json: string;
  caveat: string | null;
  verification_tier: string;
  source_url: string;
  checked_at: string;
  evidence_excerpt: string;
  data_policy: string;
  card_requirement: string;
  eea_status: string;
  expires_at: string | null;
}

export interface ProviderRow {
  id: string;
  name: string;
  models_count: number;
  free_models_count: number;
  max_context_tokens: number;
  openai_compat: number;
  supports_tools: number;
  supports_vision: number;
  verification_tier: string;
  source_url: string;
  checked_at: string;
  evidence_excerpt: string;
  data_policy: string;
  card_requirement: string;
  eea_status: string;
  expires_at: string | null;
}

export interface NewsRow {
  id: string;
  title: string;
  summary_fr: string;
  source_name: string;
  tags_json: string;
  cluster_size: number;
  published_at: string;
  canonical_hash: string | null;
  verification_tier: string;
  source_url: string;
  checked_at: string;
  evidence_excerpt: string;
  data_policy: string;
  card_requirement: string;
  eea_status: string;
  expires_at: string | null;
}

export interface ChangelogRow {
  id: string;
  kind: string;
  title: string;
  provider: string;
  detail: string;
  occurred_at: string;
  verification_tier: string;
  source_url: string;
  checked_at: string;
  evidence_excerpt: string;
  data_policy: string;
  card_requirement: string;
  eea_status: string;
  expires_at: string | null;
}

export interface AlertRow {
  id: string;
  severity: string;
  kind: string;
  title: string;
  provider: string;
  message: string;
  detected_at: string;
  verification_tier: string;
  source_url: string;
  checked_at: string;
  evidence_excerpt: string;
  data_policy: string;
  card_requirement: string;
  eea_status: string;
  expires_at: string | null;
}

export interface SourceHealthRow {
  id: string;
  name: string;
  tier: string;
  status: string;
  last_http_status: number | null;
  avg_latency_ms: number | null;
  items_count: number | null;
  checked_at: string | null;
  note: string;
  url: string;
}

function safeJsonParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function mapModelRow(row: ModelRow) {
  return {
    id: row.id,
    provider: row.provider,
    modelName: row.model_name,
    modelId: row.model_id,
    contextTokens: row.context_tokens,
    quotaSummary: row.quota_summary,
    rpm: row.rpm,
    rpd: row.rpd,
    tpm: row.tpm,
    tools: Boolean(row.tools),
    vision: Boolean(row.vision),
    reasoning: Boolean(row.reasoning),
    openaiCompat: Boolean(row.openai_compat),
    useCases: safeJsonParseArray(row.use_cases_json),
    ...(row.caveat ? { caveat: row.caveat } : {}),
    verification_tier: row.verification_tier,
    source_url: row.source_url,
    checked_at: row.checked_at,
    evidence_excerpt: row.evidence_excerpt,
    data_policy: row.data_policy,
    card_requirement: row.card_requirement,
    eea_status: row.eea_status,
    expires_at: row.expires_at,
  };
}

export function mapProviderRow(row: ProviderRow) {
  return {
    id: row.id,
    name: row.name,
    modelsCount: row.models_count,
    freeModelsCount: row.free_models_count,
    maxContextTokens: row.max_context_tokens,
    openaiCompat: Boolean(row.openai_compat),
    supportsTools: Boolean(row.supports_tools),
    supportsVision: Boolean(row.supports_vision),
    verification_tier: row.verification_tier,
    source_url: row.source_url,
    checked_at: row.checked_at,
    evidence_excerpt: row.evidence_excerpt,
    data_policy: row.data_policy,
    card_requirement: row.card_requirement,
    eea_status: row.eea_status,
    expires_at: row.expires_at,
  };
}

export function mapNewsRow(row: NewsRow) {
  return {
    id: row.id,
    title: row.title,
    summaryFr: row.summary_fr,
    sourceName: row.source_name,
    tags: safeJsonParseArray(row.tags_json),
    clusterSize: row.cluster_size,
    publishedAt: row.published_at,
    ...(row.canonical_hash ? { canonicalHash: row.canonical_hash } : {}),
    verification_tier: row.verification_tier,
    source_url: row.source_url,
    checked_at: row.checked_at,
    evidence_excerpt: row.evidence_excerpt,
    data_policy: row.data_policy,
    card_requirement: row.card_requirement,
    eea_status: row.eea_status,
    expires_at: row.expires_at,
  };
}

export function mapChangelogRow(row: ChangelogRow) {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    provider: row.provider,
    detail: row.detail,
    occurredAt: row.occurred_at,
    verification_tier: row.verification_tier,
    source_url: row.source_url,
    checked_at: row.checked_at,
    evidence_excerpt: row.evidence_excerpt,
    data_policy: row.data_policy,
    card_requirement: row.card_requirement,
    eea_status: row.eea_status,
    expires_at: row.expires_at,
  };
}

export function mapAlertRow(row: AlertRow) {
  return {
    id: row.id,
    severity: row.severity,
    kind: row.kind,
    title: row.title,
    provider: row.provider,
    message: row.message,
    detectedAt: row.detected_at,
    verification_tier: row.verification_tier,
    source_url: row.source_url,
    checked_at: row.checked_at,
    evidence_excerpt: row.evidence_excerpt,
    data_policy: row.data_policy,
    card_requirement: row.card_requirement,
    eea_status: row.eea_status,
    expires_at: row.expires_at,
  };
}

export function mapSourceHealthRow(row: SourceHealthRow) {
  return {
    id: row.id,
    name: row.name,
    tier: row.tier,
    status: row.status,
    lastHttpStatus: row.last_http_status,
    avgLatencyMs: row.avg_latency_ms,
    itemsCount: row.items_count,
    ...(row.checked_at !== undefined ? { checkedAt: row.checked_at } : {}),
    note: row.note,
    url: row.url,
  };
}

const VERIFICATION_TIERS = new Set(['verified_api', 'official_rss', 'community_feed', 'web_lead', 'local_probe']);
const DATA_POLICIES = new Set(['zdr', 'no_training', 'may_train', 'unknown']);
const CARD_REQS = new Set(['none', 'one_time_deposit', 'card_trial', 'user_pays', 'in_app_only', 'unknown']);
const EEA_STATUSES = new Set(['ok', 'personal_only_no_end_users', 'restricted', 'unknown']);
const CHANGELOG_KINDS = new Set(['new_free', 'promo', 'quota_cut', 'retired', 'policy_alert']);
const ALERT_SEVERITIES = new Set(['high', 'medium', 'low']);
const SOURCE_TIERS = new Set(['tier_1_json', 'tier_2_rss', 'tier_3_opt', 'blacklist']);
const SOURCE_STATUSES = new Set(['ok', 'snapshot', 'degraded', 'skipped_no_key', 'blacklisted']);

function isNonEmptyStr(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isIsoDate(v: unknown): v is string {
  return typeof v === 'string' && !Number.isNaN(Date.parse(v));
}

function hasValidProvenance(r: Record<string, unknown>): boolean {
  if (!VERIFICATION_TIERS.has(String(r.verification_tier ?? ''))) return false;
  if (!DATA_POLICIES.has(String(r.data_policy ?? ''))) return false;
  if (!CARD_REQS.has(String(r.card_requirement ?? ''))) return false;
  if (!EEA_STATUSES.has(String(r.eea_status ?? ''))) return false;
  if (!isIsoDate(r.checked_at)) return false;
  if (!isNonEmptyStr(r.evidence_excerpt)) return false;
  if (r.expires_at !== null && r.expires_at !== undefined && !isIsoDate(r.expires_at)) return false;
  if (typeof r.source_url !== 'string') return false;
  return validatePublicHttpUrl(r.source_url).valid;
}

export function isValidIngestModel(r: Record<string, unknown>): boolean {
  return (
    isNonEmptyStr(r.id) &&
    isNonEmptyStr(r.provider) &&
    isNonEmptyStr(r.modelName) &&
    isNonEmptyStr(r.modelId) &&
    typeof r.contextTokens === 'number' &&
    isNonEmptyStr(r.quotaSummary) &&
    hasValidProvenance(r)
  );
}

export function isValidIngestProvider(r: Record<string, unknown>): boolean {
  return isNonEmptyStr(r.id) && isNonEmptyStr(r.name) && hasValidProvenance(r);
}

export function isValidIngestNews(r: Record<string, unknown>): boolean {
  return (
    isNonEmptyStr(r.id) &&
    isNonEmptyStr(r.title) &&
    isNonEmptyStr(r.summaryFr) &&
    isNonEmptyStr(r.sourceName) &&
    isIsoDate(r.publishedAt) &&
    hasValidProvenance(r)
  );
}

export function isValidIngestChangelog(r: Record<string, unknown>): boolean {
  return (
    isNonEmptyStr(r.id) &&
    CHANGELOG_KINDS.has(String(r.kind ?? '')) &&
    isNonEmptyStr(r.title) &&
    isNonEmptyStr(r.provider) &&
    isNonEmptyStr(r.detail) &&
    isIsoDate(r.occurredAt) &&
    hasValidProvenance(r)
  );
}

export function isValidIngestAlert(r: Record<string, unknown>): boolean {
  return (
    isNonEmptyStr(r.id) &&
    ALERT_SEVERITIES.has(String(r.severity ?? '')) &&
    CHANGELOG_KINDS.has(String(r.kind ?? '')) &&
    isNonEmptyStr(r.title) &&
    isNonEmptyStr(r.provider) &&
    isNonEmptyStr(r.message) &&
    isIsoDate(r.detectedAt) &&
    hasValidProvenance(r)
  );
}

export function isValidIngestHealth(r: Record<string, unknown>): boolean {
  return (
    isNonEmptyStr(r.id) &&
    isNonEmptyStr(r.name) &&
    SOURCE_TIERS.has(String(r.tier ?? '')) &&
    SOURCE_STATUSES.has(String(r.status ?? '')) &&
    typeof r.note === 'string' &&
    typeof r.url === 'string'
  );
}
