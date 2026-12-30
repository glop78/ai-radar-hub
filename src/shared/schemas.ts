import { z } from 'zod';

export const RouteIdSchema = z.enum([
  'overview',
  'gratuits',
  'actus',
  'alertes',
  'comparateur',
  'generateur',
  'astuces',
  'statut',
]);
export type RouteId = z.infer<typeof RouteIdSchema>;

export const VerificationTierSchema = z.enum([
  'verified_api',
  'official_rss',
  'community_feed',
  'web_lead',
  'local_probe',
]);
export type VerificationTier = z.infer<typeof VerificationTierSchema>;

export const DataPolicySchema = z.enum([
  'zdr',
  'no_training',
  'may_train',
  'unknown',
]);
export type DataPolicy = z.infer<typeof DataPolicySchema>;

export const CardRequirementSchema = z.enum([
  'none',
  'one_time_deposit',
  'card_trial',
  'user_pays',
  'in_app_only',
  'unknown',
]);
export type CardRequirement = z.infer<typeof CardRequirementSchema>;

export const EeaStatusSchema = z.enum([
  'ok',
  'personal_only_no_end_users',
  'restricted',
  'unknown',
]);
export type EeaStatus = z.infer<typeof EeaStatusSchema>;

export const UseCaseKeySchema = z.enum([
  'planning_1m',
  'coding_tools',
  'vision',
  'embeddings',
  'zdr',
  'local',
]);
export type UseCaseKey = z.infer<typeof UseCaseKeySchema>;

export const SafeHttpUrlSchema = z
  .string()
  .url()
  .refine(
    (value) => value.startsWith('https://') || value.startsWith('http://'),
    'URL must use http:// or https://',
  );

export const IsoDateTimeSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid ISO datetime');

/** Shared provenance contract required on every model, provider, news item, changelog event, and alert. */
export const ProvenanceSchema = z
  .object({
    verification_tier: VerificationTierSchema,
    source_url: SafeHttpUrlSchema,
    checked_at: IsoDateTimeSchema,
    evidence_excerpt: z.string().min(1).max(400),
    data_policy: DataPolicySchema,
    card_requirement: CardRequirementSchema,
    eea_status: EeaStatusSchema,
    expires_at: IsoDateTimeSchema.nullable(),
  })
  .strict();
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const FreeModelOfferSchema = ProvenanceSchema.extend({
  id: z.string().min(1),
  provider: z.string().min(1),
  modelName: z.string().min(1),
  modelId: z.string().min(1),
  contextTokens: z.number().int().nonnegative(),
  quotaSummary: z.string().min(1),
  rpm: z.number().nonnegative().nullable(),
  rpd: z.number().nonnegative().nullable(),
  tpm: z.number().nonnegative().nullable(),
  tools: z.boolean(),
  vision: z.boolean(),
  reasoning: z.boolean(),
  openaiCompat: z.boolean(),
  useCases: z.array(UseCaseKeySchema),
  caveat: z.string().optional(),
}).strict();
export type FreeModelOffer = z.infer<typeof FreeModelOfferSchema>;

export const ProviderSummarySchema = ProvenanceSchema.extend({
  id: z.string().min(1),
  name: z.string().min(1),
  modelsCount: z.number().int().nonnegative(),
  freeModelsCount: z.number().int().nonnegative(),
  maxContextTokens: z.number().int().nonnegative(),
  openaiCompat: z.boolean(),
  supportsTools: z.boolean(),
  supportsVision: z.boolean(),
}).strict();
export type ProviderSummary = z.infer<typeof ProviderSummarySchema>;

export const NewsLangSchema = z.enum(['fr', 'en']);
export type NewsLang = z.infer<typeof NewsLangSchema>;

export const TranslationStatusSchema = z.enum([
  'native_fr',
  'auto_fr',
  'untranslated',
]);
export type TranslationStatus = z.infer<typeof TranslationStatusSchema>;

export const NewsItemSchema = ProvenanceSchema.extend({
  id: z.string().min(1),
  title: z.string().min(1),
  summaryFr: z.string().min(1),
  sourceName: z.string().min(1),
  tags: z.array(z.string()),
  clusterSize: z.number().int().positive(),
  publishedAt: IsoDateTimeSchema,
  canonicalHash: z.string().min(8).optional(),
  titleOriginal: z.string().min(1).optional(),
  summaryOriginal: z.string().min(1).optional(),
  lang: NewsLangSchema.optional(),
  translationStatus: TranslationStatusSchema.optional(),
}).strict();
export type NewsItem = z.infer<typeof NewsItemSchema>;

export const ChangelogKindSchema = z.enum([
  'new_free',
  'promo',
  'quota_cut',
  'retired',
  'policy_alert',
]);
export type ChangelogKind = z.infer<typeof ChangelogKindSchema>;

export const ChangelogEventSchema = ProvenanceSchema.extend({
  id: z.string().min(1),
  kind: ChangelogKindSchema,
  title: z.string().min(1),
  provider: z.string().min(1),
  detail: z.string().min(1),
  occurredAt: IsoDateTimeSchema,
}).strict();
export type ChangelogEvent = z.infer<typeof ChangelogEventSchema>;

export const AlertSeveritySchema = z.enum(['high', 'medium', 'low']);
export type AlertSeverity = z.infer<typeof AlertSeveritySchema>;

export const RadarAlertSchema = ProvenanceSchema.extend({
  id: z.string().min(1),
  severity: AlertSeveritySchema,
  kind: ChangelogKindSchema,
  title: z.string().min(1),
  provider: z.string().min(1),
  message: z.string().min(1),
  detectedAt: IsoDateTimeSchema,
}).strict();
export type RadarAlert = z.infer<typeof RadarAlertSchema>;

export const SourceStatusSchema = z.enum([
  'ok',
  'snapshot',
  'degraded',
  'skipped_no_key',
  'blacklisted',
]);
export type SourceStatus = z.infer<typeof SourceStatusSchema>;

export const SourceHealthSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    tier: z.enum(['tier_1_json', 'tier_2_rss', 'tier_3_opt', 'blacklist']),
    status: SourceStatusSchema,
    lastHttpStatus: z.number().int().nullable(),
    avgLatencyMs: z.number().int().nonnegative().nullable(),
    itemsCount: z.number().int().nonnegative().nullable(),
    checkedAt: IsoDateTimeSchema.nullable().optional(),
    note: z.string(),
    url: z.string(),
  })
  .strict();
export type SourceHealth = z.infer<typeof SourceHealthSchema>;

export const PipelineMetaSchema = z
  .object({
    snapshotMode: z.enum(['demo_offline', 'live_cache', 'static_json']),
    generatedAt: IsoDateTimeSchema,
    referenceDate: z.string().min(1),
    runtimeModeLabel: z.string().min(1),
    verifiedSourcesCount: z.number().int().nonnegative(),
    totalSourcesCount: z.number().int().nonnegative(),
    modelsCount: z.number().int().nonnegative(),
    noCardModelsCount: z.number().int().nonnegative(),
    providersCount: z.number().int().nonnegative(),
    newsCount: z.number().int().nonnegative(),
    changelogCount: z.number().int().nonnegative(),
    alertsCount: z.number().int().nonnegative(),
    pipelineVersion: z.string().min(1),
  })
  .strict();
export type PipelineMeta = z.infer<typeof PipelineMetaSchema>;

export const UseCasePickSchema = z
  .object({
    key: UseCaseKeySchema,
    label: z.string().min(1),
    subtitle: z.string().min(1),
    offerId: z.string().min(1),
  })
  .strict();
export type UseCasePick = z.infer<typeof UseCasePickSchema>;

export const RadarSnapshotSchema = z
  .object({
    snapshotMode: z.enum(['demo_offline', 'live_cache', 'static_json']),
    generatedAt: IsoDateTimeSchema,
    referenceDate: z.string().min(1),
    runtimeModeLabel: z.string().min(1),
    verifiedSourcesCount: z.number().int().nonnegative().optional(),
    kpis: z
      .object({
        freeModelsSparkline: z.array(z.number()),
        providersSparkline: z.array(z.number()),
        newsSparkline: z.array(z.number()),
        alertsSparkline: z.array(z.number()),
      })
      .strict(),
    offers: z.array(FreeModelOfferSchema),
    providers: z.array(ProviderSummarySchema).optional(),
    useCasePicks: z.array(UseCasePickSchema),
    news: z.array(NewsItemSchema),
    changelog: z.array(ChangelogEventSchema),
    alerts: z.array(RadarAlertSchema).optional(),
    sources: z.array(SourceHealthSchema),
  })
  .strict();
export type RadarSnapshot = z.infer<typeof RadarSnapshotSchema>;

export const TranslationProviderSchema = z.enum([
  'openrouter',
  'cloudflare_ai',
  'mymemory',
]);
export type TranslationProvider = z.infer<typeof TranslationProviderSchema>;

export const TranslationCacheEntrySchema = z
  .object({
    titleFr: z.string().min(1),
    summaryFr: z.string().min(1),
    provider: TranslationProviderSchema,
    translatedAt: IsoDateTimeSchema,
  })
  .strict();
export type TranslationCacheEntry = z.infer<typeof TranslationCacheEntrySchema>;

export const TranslationsCacheSchema = z.record(
  z.string().min(1),
  TranslationCacheEntrySchema,
);
export type TranslationsCache = z.infer<typeof TranslationsCacheSchema>;

export const TipCategorySchema = z.enum([
  'couts_tokens',
  'prompt_caching',
  'memoire_agent',
  'fiabilite_api',
  'endpoints_gratuits',
  'securite',
  'ecosysteme_agents',
  'modeles_2026',
]);
export type TipCategory = z.infer<typeof TipCategorySchema>;

export const TipCodeSnippetSchema = z
  .object({
    label: z.string().min(1),
    language: z.string().min(1),
    code: z.string().min(1),
  })
  .strict();
export type TipCodeSnippet = z.infer<typeof TipCodeSnippetSchema>;

export const TipCardSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    category: TipCategorySchema,
    summary: z.string().min(1),
    checklist: z.array(z.string().min(1)).min(2).max(6),
    codeSnippet: TipCodeSnippetSchema.optional(),
    caveat: z.string().optional(),
    tags: z.array(z.string().min(1)).min(1).max(6),
    updatedAt: z.string().min(1),
    verification_tier: VerificationTierSchema,
    source_url: SafeHttpUrlSchema.optional(),
  })
  .strict();
export type TipCard = z.infer<typeof TipCardSchema>;

export const TipsFileSchema = z.array(TipCardSchema);

export const ModelsFileSchema = z.array(FreeModelOfferSchema);
export const ProvidersFileSchema = z.array(ProviderSummarySchema);
export const NewsFileSchema = z.array(NewsItemSchema);
export const ChangelogFileSchema = z.array(ChangelogEventSchema);
export const AlertsFileSchema = z.array(RadarAlertSchema);
export const HealthFileSchema = z.array(SourceHealthSchema);
