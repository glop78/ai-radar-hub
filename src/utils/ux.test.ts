import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { TipsFileSchema, type FreeModelOffer, type NewsItem } from '../shared/schemas.ts';
import {
  buildDailyBriefing,
  DEFAULT_ACTUS_FILTERS,
  EMPTY_NEWS_PREFERENCES,
  filterAndSortNews,
  getNewsLangBadge,
  hasDistinctTranslation,
} from './actus.ts';
import { filterTips, toggleTipFavorite } from './astuces.ts';
import { classifyOfferBucket, summarizeOfferBuckets } from './gratuits.ts';

const NOW = '2026-12-30T05:00:00.000Z';

function makeNews(overrides: Partial<NewsItem> & { id: string; title: string }): NewsItem {
  return {
    summaryFr: 'Résumé en français pour vérifier le calcul du temps de lecture.',
    sourceName: 'Source Test',
    tags: ['IA'],
    clusterSize: 1,
    publishedAt: NOW,
    verification_tier: 'official_rss',
    source_url: 'https://example.com/news',
    checked_at: NOW,
    evidence_excerpt: 'excerpt',
    data_policy: 'unknown',
    card_requirement: 'unknown',
    eea_status: 'unknown',
    expires_at: null,
    ...overrides,
  };
}

function makeOffer(overrides: Partial<FreeModelOffer> & { id: string }): FreeModelOffer {
  return {
    provider: 'Test',
    modelName: 'Model',
    modelId: 'test/model:free',
    contextTokens: 128000,
    quotaSummary: 'Free tier',
    rpm: null,
    rpd: null,
    tpm: null,
    tools: true,
    vision: false,
    reasoning: false,
    openaiCompat: true,
    useCases: [],
    verification_tier: 'verified_api',
    source_url: 'https://example.com/api',
    checked_at: NOW,
    evidence_excerpt: 'ok',
    data_policy: 'no_training',
    card_requirement: 'none',
    eea_status: 'ok',
    expires_at: null,
    ...overrides,
  };
}

test('buildDailyBriefing selects 5 FR-prioritized editorial items over release tags and estimates reading time', () => {
  const news = [
    makeNews({ id: 'rel-1', title: '0.181.0-alpha.34', sourceName: 'OpenAI Codex CLI Releases', lang: 'en', translationStatus: 'auto_fr', clusterSize: 6 }),
    makeNews({ id: 'en-1', title: 'EN 1', lang: 'en', translationStatus: 'untranslated' }),
    makeNews({ id: 'fr-1', title: 'FR 1', lang: 'fr', translationStatus: 'native_fr' }),
    makeNews({ id: 'auto-1', title: 'Traduit 1', titleOriginal: 'Orig 1', lang: 'en', translationStatus: 'auto_fr', clusterSize: 3 }),
    makeNews({ id: 'fr-2', title: 'FR 2', lang: 'fr', translationStatus: 'native_fr' }),
    makeNews({ id: 'fr-3', title: 'FR 3', lang: 'fr', translationStatus: 'native_fr' }),
    makeNews({ id: 'auto-2', title: 'Traduit 2', titleOriginal: 'Orig 2', lang: 'en', translationStatus: 'auto_fr' }),
  ];

  const briefing = buildDailyBriefing(news, 5);
  assert.equal(briefing.items.length, 5);
  assert.equal(briefing.items[0].id, 'auto-1'); // editorial clusterSize 3 promoted
  assert.ok(!briefing.items.some((item) => item.id === 'rel-1'));
  assert.ok(briefing.readingMinutes >= 1);
});

test('news language badges, original toggle, and lang filter work accurately', () => {
  const fr = makeNews({ id: '1', title: 'Titre FR', lang: 'fr', translationStatus: 'native_fr' });
  const auto = makeNews({
    id: '2',
    title: 'Titre traduit',
    titleOriginal: 'Translated title',
    summaryOriginal: 'Original summary',
    lang: 'en',
    translationStatus: 'auto_fr',
  });
  const en = makeNews({
    id: '3',
    title: 'English only',
    titleOriginal: 'English only',
    lang: 'en',
    translationStatus: 'untranslated',
  });

  assert.equal(getNewsLangBadge(fr).label, 'FR');
  assert.equal(getNewsLangBadge(auto).label, 'Traduit FR');
  assert.equal(getNewsLangBadge(en).label, 'EN');
  assert.equal(hasDistinctTranslation(auto), true);
  assert.equal(hasDistinctTranslation(en), false);

  assert.equal(
    filterAndSortNews([fr, auto, en], { ...DEFAULT_ACTUS_FILTERS, lang: 'native_fr' }, EMPTY_NEWS_PREFERENCES, NOW).length,
    1,
  );
  assert.equal(
    filterAndSortNews([fr, auto, en], { ...DEFAULT_ACTUS_FILTERS, lang: 'auto_fr' }, EMPTY_NEWS_PREFERENCES, NOW).length,
    1,
  );
  assert.equal(
    filterAndSortNews([fr, auto, en], { ...DEFAULT_ACTUS_FILTERS, lang: 'en' }, EMPTY_NEWS_PREFERENCES, NOW).length,
    1,
  );
});

test('tips.json validates with codeSnippet blocks and filters across all 6 categories', async () => {
  const raw = await fs.readFile(path.resolve(process.cwd(), 'public', 'data', 'tips.json'), 'utf-8');
  const parsed = TipsFileSchema.safeParse(JSON.parse(raw));
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.ok(parsed.data.some((t) => Boolean(t.codeSnippet?.code)));
  for (const cat of ['quotas', 'tokens', 'prompts', 'harnais', 'securite', 'local'] as const) {
    const matched = filterTips(parsed.data, { q: '', category: cat, favoritesOnly: false }, []);
    assert.ok(matched.length >= 1, `Expected at least 1 tip in category ${cat}`);
  }

  let favs: string[] = [];
  favs = toggleTipFavorite(favs, parsed.data[0].id);
  assert.equal(
    filterTips(parsed.data, { q: '', category: 'all', favoritesOnly: true }, favs).length,
    1,
  );
});

test('gratuits bucket classification separates Permanent sans CB, Dépôt unique, Promo/Essai, and Retiré/402', () => {
  const offers = [
    makeOffer({ id: 'a', card_requirement: 'none' }),
    makeOffer({ id: 'b', card_requirement: 'one_time_deposit' }),
    makeOffer({ id: 'c', card_requirement: 'card_trial' }),
    makeOffer({ id: 'd', card_requirement: 'none', quotaSummary: 'Promo free (limited time)' }),
    makeOffer({ id: 'e', card_requirement: 'none', caveat: 'HTTP 402 depuis déc. 2026' }),
  ];

  assert.equal(classifyOfferBucket(offers[0]), 'permanent_no_card');
  assert.equal(classifyOfferBucket(offers[1]), 'one_time_deposit');
  assert.equal(classifyOfferBucket(offers[2]), 'promo_trial');
  assert.equal(classifyOfferBucket(offers[3]), 'promo_trial');
  assert.equal(classifyOfferBucket(offers[4]), 'retired_402');

  const summary = summarizeOfferBuckets(offers, 4);
  assert.equal(summary.find((b) => b.id === 'permanent_no_card')?.count, 1);
  assert.equal(summary.find((b) => b.id === 'one_time_deposit')?.count, 1);
  assert.equal(summary.find((b) => b.id === 'promo_trial')?.count, 2);
  assert.equal(summary.find((b) => b.id === 'retired_402')?.count, 4);
});
