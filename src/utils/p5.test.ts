import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ChangelogEvent, FreeModelOffer, RadarAlert } from '../shared/schemas.ts';
import {
  buildWebhookPreview,
  filterChangelogByKind,
  formatCountdownLabel,
  summarizeDailyDiff,
} from './alertes.ts';
import {
  buildProviderDistribution,
  buildQualityContextScatterData,
  filterHarnesses,
  HARNESS_CATALOG,
} from './comparateur.ts';
import {
  DEFAULT_GENERATOR_OPTIONS,
  generateAgentsMd,
  generateLiteLlmYaml,
  generateMemoryBankTemplates,
  generateRouterJson,
  selectEligibleModels,
} from './generateur.ts';
import {
  buildPreferencesExportPayload,
  parseAndValidatePreferencesImport,
} from './statut.ts';

const SAMPLE_OFFERS: FreeModelOffer[] = [
  {
    id: 'or-r1-free',
    provider: 'OpenRouter',
    modelName: 'DeepSeek R1 Free',
    modelId: 'deepseek/deepseek-r1:free',
    contextTokens: 163840,
    quotaSummary: '20 RPM · 50 RPD',
    rpm: 20,
    rpd: 50,
    tpm: null,
    tools: true,
    vision: false,
    reasoning: true,
    openaiCompat: true,
    useCases: ['coding_tools'],
    caveat: 'Rate limit partagé',
    verification_tier: 'verified_api',
    source_url: 'https://openrouter.ai/api/v1/models',
    checked_at: '2026-12-30T10:00:00Z',
    evidence_excerpt: 'pricing prompt=0',
    data_policy: 'no_training',
    card_requirement: 'none',
    eea_status: 'ok',
    expires_at: null,
  },
  {
    id: 'groq-llama-free',
    provider: 'Groq',
    modelName: 'Llama 3.3 70B',
    modelId: 'llama-3.3-70b-versatile',
    contextTokens: 131072,
    quotaSummary: '30 RPM · 1000 RPD',
    rpm: 30,
    rpd: 1000,
    tpm: 12000,
    tools: true,
    vision: false,
    reasoning: false,
    openaiCompat: true,
    useCases: ['coding_tools', 'zdr'],
    caveat: 'Quota TPM strict',
    verification_tier: 'official_rss',
    source_url: 'https://console.groq.com/docs/models',
    checked_at: '2026-12-30T10:00:00Z',
    evidence_excerpt: 'Free tier active',
    data_policy: 'zdr',
    card_requirement: 'none',
    eea_status: 'ok',
    expires_at: '2027-01-15T00:00:00Z',
  },
  {
    id: 'paid-card-only',
    provider: 'ExampleCloud',
    modelName: 'Example Pro (CB)',
    modelId: 'example-pro',
    contextTokens: 200000,
    quotaSummary: 'Trial CB',
    rpm: 60,
    rpd: 5000,
    tpm: null,
    tools: true,
    vision: true,
    reasoning: true,
    openaiCompat: true,
    useCases: ['vision'],
    caveat: 'CB requise',
    verification_tier: 'community_feed',
    source_url: 'https://example.com',
    checked_at: '2026-12-30T10:00:00Z',
    evidence_excerpt: 'Trial credit',
    data_policy: 'may_train',
    card_requirement: 'card_trial',
    eea_status: 'restricted',
    expires_at: null,
  },
];

const SAMPLE_CHANGELOG: ChangelogEvent[] = [
  {
    id: 'evt-1',
    kind: 'new_free',
    provider: 'OpenRouter',
    title: 'Nouveau modèle gratuit',
    detail: 'Ajout :free',
    occurredAt: '2026-12-30T08:00:00Z',
    source_url: 'https://openrouter.ai/models',
    checked_at: '2026-12-30T08:00:00Z',
    verification_tier: 'verified_api',
    evidence_excerpt: 'ok',
    data_policy: 'no_training',
    card_requirement: 'none',
    eea_status: 'ok',
    expires_at: null,
  },
  {
    id: 'evt-2',
    kind: 'promo',
    provider: 'Groq',
    title: 'Promo quota doublé',
    detail: 'Temporaire',
    occurredAt: '2026-12-30T07:00:00Z',
    source_url: 'https://groq.com',
    checked_at: '2026-12-30T07:00:00Z',
    verification_tier: 'official_rss',
    evidence_excerpt: 'ok',
    data_policy: 'zdr',
    card_requirement: 'none',
    eea_status: 'ok',
    expires_at: '2027-01-05T07:00:00Z',
  },
  {
    id: 'evt-3',
    kind: 'retired',
    provider: 'LegacyAPI',
    title: 'Retrait palier gratuit',
    detail: 'Fermé',
    occurredAt: '2026-12-29T10:00:00Z',
    source_url: 'https://example.com',
    checked_at: '2026-12-29T10:00:00Z',
    verification_tier: 'official_rss',
    evidence_excerpt: 'retired',
    data_policy: 'unknown',
    card_requirement: 'unknown',
    eea_status: 'unknown',
    expires_at: null,
  },
];

const SAMPLE_ALERT: RadarAlert = {
  id: 'alt-1',
  severity: 'high',
  kind: 'quota_cut',
  title: 'Baisse quota OpenRouter',
  provider: 'OpenRouter',
  message: 'Passage de 200 RPD à 50 RPD sur certains endpoints gratuits.',
  detectedAt: '2026-12-30T08:00:00Z',
  source_url: 'https://openrouter.ai/models',
  checked_at: '2026-12-30T08:00:00Z',
  verification_tier: 'verified_api',
  evidence_excerpt: 'rpd=50',
  data_policy: 'no_training',
  card_requirement: 'none',
  eea_status: 'ok',
  expires_at: null,
};

describe('Tour 5 — M4 Alertes helpers', () => {
  it('formats countdowns accurately and labels null as durée non garantie', () => {
    const now = '2026-12-30T10:00:00Z';
    assert.deepEqual(formatCountdownLabel(null, now), {
      label: 'durée non garantie',
      expired: false,
      hasDeadline: false,
    });
    assert.equal(formatCountdownLabel('2026-12-29T10:00:00Z', now).expired, true);
    assert.equal(formatCountdownLabel('2026-12-29T10:00:00Z', now).label, 'Expiré');
    assert.match(formatCountdownLabel('2026-12-30T18:00:00Z', now).label, /Expire dans 8 h/);
    assert.match(formatCountdownLabel('2027-01-04T10:00:00Z', now).label, /J-5/);
  });

  it('filters changelog events and summarizes daily diff counts', () => {
    assert.equal(filterChangelogByKind(SAMPLE_CHANGELOG, 'all').length, 3);
    assert.equal(filterChangelogByKind(SAMPLE_CHANGELOG, 'promo').length, 1);
    const diff = summarizeDailyDiff(SAMPLE_CHANGELOG);
    assert.equal(diff.total, 3);
    assert.equal(diff.new_free, 1);
    assert.equal(diff.promo, 1);
    assert.equal(diff.retired, 1);
    assert.equal(diff.quota_cut, 0);
    assert.equal(diff.policy_alert, 0);
  });

  it('builds copy-only webhook previews without real secrets for all 4 channels', () => {
    const ntfy = buildWebhookPreview('ntfy', SAMPLE_ALERT);
    assert.match(ntfy.curl, /ntfy\.sh/);
    assert.match(ntfy.securityNote.toLowerCase(), /aléatoire/);

    const telegram = buildWebhookPreview('telegram', SAMPLE_ALERT);
    assert.match(telegram.curl, /\$TELEGRAM_BOT_TOKEN/);

    const discord = buildWebhookPreview('discord', SAMPLE_ALERT);
    assert.match(discord.payloadJson, /embeds/);

    const webhook = buildWebhookPreview('webhook', SAMPLE_ALERT);
    assert.match(webhook.curl, /X-Radar-Signature/);
  });
});

describe('Tour 5 — M5 Comparateur helpers', () => {
  it('contains 14 active and 4 archived/stagnant late-2026 coding harnesses', () => {
    const active = filterHarnesses(HARNESS_CATALOG, { status: 'actif', q: '' });
    const nonActive = HARNESS_CATALOG.filter((h) => h.status !== 'actif');
    assert.equal(active.length, 14);
    assert.equal(nonActive.length, 4);
    assert.ok(nonActive.some((h) => h.name === 'Roo Code'));
    assert.ok(nonActive.some((h) => h.name === 'Continue'));
    assert.ok(nonActive.some((h) => h.name === 'Aider'));
    assert.ok(nonActive.some((h) => h.name.includes('Gemini CLI')));
  });

  it('builds honest scatter and provider distribution datasets', () => {
    const scatter = buildQualityContextScatterData(SAMPLE_OFFERS);
    assert.equal(scatter.length, 3);
    assert.ok(scatter.every((p) => p.capabilityScore >= 0 && p.capabilityScore <= 100));

    const dist = buildProviderDistribution(SAMPLE_OFFERS);
    assert.equal(dist.length, 3);
    assert.equal(dist.reduce((acc, d) => acc + d.total, 0), 3);
  });
});

describe('Tour 5 — M6 Generateur helpers', () => {
  it('selects eligible models respecting no-card and ZDR privacy filters', () => {
    const noCard = selectEligibleModels(SAMPLE_OFFERS, DEFAULT_GENERATOR_OPTIONS);
    assert.equal(noCard.length, 2);
    assert.ok(noCard.every((m) => m.card_requirement === 'none'));

    const zdrOnly = selectEligibleModels(SAMPLE_OFFERS, {
      ...DEFAULT_GENERATOR_OPTIONS,
      privacyMode: 'zdr',
    });
    assert.equal(zdrOnly.length, 1);
    assert.equal(zdrOnly[0].id, 'groq-llama-free');
  });

  it('generates LiteLLM YAML, both router JSON schemas, minimal AGENTS.md and memory-bank templates', () => {
    const yaml = generateLiteLlmYaml(SAMPLE_OFFERS, DEFAULT_GENERATOR_OPTIONS);
    assert.match(yaml, /reasoning_content/);
    assert.match(yaml, /local-ollama-fallback/);
    assert.match(yaml, /fallbacks:/);

    const omni = JSON.parse(
      generateRouterJson(SAMPLE_OFFERS, { ...DEFAULT_GENERATOR_OPTIONS, routerFormat: 'omniroute' }),
    );
    assert.equal(omni.schema, 'omniroute/config/v1');

    const proxy = JSON.parse(
      generateRouterJson(SAMPLE_OFFERS, {
        ...DEFAULT_GENERATOR_OPTIONS,
        routerFormat: 'free-llm-proxy-router',
      }),
    );
    assert.equal(proxy.schema, 'free-llm-proxy-router/v1');

    const agents = generateAgentsMd(SAMPLE_OFFERS, DEFAULT_GENERATOR_OPTIONS);
    assert.ok(agents.split('\n').length < 100);

    const memory = generateMemoryBankTemplates();
    assert.equal(memory.length, 3);
  });
});

describe('Tour 5 — M7 Statut preferences export/import', () => {
  it('round-trips valid preferences export and rejects malformed or invalid payloads', () => {
    const exported = buildPreferencesExportPayload({
      theme: 'light',
      newsPreferences: {
        readIds: ['n-1'],
        favoriteIds: ['n-2'],
        hiddenIds: [],
      },
      gratuitsFiltersQuery: '?card=none',
    });

    const ok = parseAndValidatePreferencesImport(JSON.stringify(exported));
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.data.theme, 'light');
      assert.deepEqual(ok.data.newsPreferences.favoriteIds, ['n-2']);
    }

    const badJson = parseAndValidatePreferencesImport('{not json');
    assert.equal(badJson.ok, false);

    const badSchema = parseAndValidatePreferencesImport(
      JSON.stringify({ schemaVersion: '1999.0', theme: 'purple' }),
    );
    assert.equal(badSchema.ok, false);
  });
});
