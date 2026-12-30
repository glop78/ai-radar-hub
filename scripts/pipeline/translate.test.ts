import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  ModelsFileSchema,
  NewsFileSchema,
  TipsFileSchema,
  type NewsItem,
} from '../../src/shared/schemas';
import {
  matchesAiKeywordFilter,
  parseFeedXml,
  parseFreeInferenceProviders,
} from './parsers';
import {
  buildTranslationKey,
  chunkTextByUtf8Bytes,
  translateNewsItems,
} from './translate';

const NOW = '2026-12-30T04:50:00.000Z';

function makeNewsItem(overrides: Partial<NewsItem> & { id: string; title: string; source_url: string }): NewsItem {
  return {
    summaryFr: 'Summary in English about a new open source model release.',
    sourceName: 'Test Feed',
    tags: ['IA'],
    clusterSize: 1,
    publishedAt: NOW,
    verification_tier: 'official_rss',
    checked_at: NOW,
    evidence_excerpt: 'excerpt',
    data_policy: 'unknown',
    card_requirement: 'unknown',
    eea_status: 'unknown',
    expires_at: null,
    ...overrides,
  };
}

test('chunkTextByUtf8Bytes splits ASCII, French accents, and emojis strictly below 450 UTF-8 bytes', () => {
  const longFrench =
    'L’intelligence artificielle générative évolue rapidement avec des modèles ouverts, gratuits et performants. '.repeat(12);
  const chunksFr = chunkTextByUtf8Bytes(longFrench);
  assert.ok(chunksFr.length >= 3);
  for (const chunk of chunksFr) {
    assert.ok(Buffer.byteLength(chunk, 'utf8') < 450, `Chunk exceeded 450 bytes: ${Buffer.byteLength(chunk, 'utf8')}`);
  }
  assert.equal(chunksFr.join(' ').replace(/\s+/g, ' ').trim(), longFrench.replace(/\s+/g, ' ').trim());

  const emojis = '🚀🔥🧠✨'.repeat(100);
  const chunksEmoji = chunkTextByUtf8Bytes(emojis);
  assert.ok(chunksEmoji.length >= 3);
  for (const chunk of chunksEmoji) {
    assert.ok(Buffer.byteLength(chunk, 'utf8') < 450);
  }
  assert.equal(chunksEmoji.join(''), emojis);
});

test('translateNewsItems preserves native FR, reuses cache, respects 40-article cap, and falls back cleanly', async () => {
  let networkCalls = 0;
  const mockFetcher: typeof fetch = async (input) => {
    networkCalls += 1;
    const url = String(input);
    if (url.includes('api.mymemory.translated.net/get')) {
      assert.ok(url.includes('de=ops%40example.org'));
      const q = new URL(url).searchParams.get('q') ?? '';
      return new Response(
        JSON.stringify({
          responseStatus: 200,
          responseData: { translatedText: `FR: ${q}` },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('unexpected', { status: 500 });
  };

  const cachedUrl = 'https://example.com/cached-article';
  const cachedTitle = 'Cached English AI release';
  const cachedKey = buildTranslationKey(cachedUrl, cachedTitle);

  const items: NewsItem[] = [
    makeNewsItem({
      id: 'fr-1',
      title: 'Un nouveau modèle ouvert français gratuit',
      summaryFr: 'Publication d’un modèle ouvert pour la recherche en intelligence artificielle.',
      source_url: 'https://www.actuia.com/article-1',
      lang: 'fr',
    }),
    makeNewsItem({
      id: 'en-cached',
      title: cachedTitle,
      summaryFr: 'Original cached summary.',
      source_url: cachedUrl,
      lang: 'en',
    }),
    ...Array.from({ length: 42 }, (_, idx) =>
      makeNewsItem({
        id: `en-${idx}`,
        title: `English AI update ${idx}`,
        summaryFr: `Details about model benchmark number ${idx}.`,
        source_url: `https://example.com/en-${idx}`,
        lang: 'en',
      }),
    ),
  ];

  const result = await translateNewsItems(
    items,
    {
      [cachedKey]: {
        titleFr: 'Sortie IA en cache',
        summaryFr: 'Résumé déjà traduit en cache.',
        provider: 'mymemory',
        translatedAt: NOW,
      },
    },
    {
      env: { MYMEMORY_EMAIL: 'ops@example.org' },
      fetcher: mockFetcher,
      nowIso: NOW,
    },
  );

  assert.equal(NewsFileSchema.safeParse(result.items).success, true);
  assert.equal(result.stats.nativeFr, 1);
  assert.equal(result.stats.cacheHits, 1);
  assert.equal(result.stats.translated, 40);
  assert.equal(result.stats.skippedCap, 2);
  assert.equal(result.stats.untranslated, 2);
  assert.equal(networkCalls, 80); // 40 titles + 40 summaries, cached & native FR untouched

  const frItem = result.items.find((x) => x.id === 'fr-1');
  assert.equal(frItem?.translationStatus, 'native_fr');
  assert.equal(frItem?.lang, 'fr');

  const cachedItem = result.items.find((x) => x.id === 'en-cached');
  assert.equal(cachedItem?.title, 'Sortie IA en cache');
  assert.equal(cachedItem?.titleOriginal, cachedTitle);
  assert.equal(cachedItem?.translationStatus, 'auto_fr');

  const cappedItem = result.items.find((x) => x.id === 'en-41');
  assert.equal(cappedItem?.translationStatus, 'untranslated');
  assert.equal(cappedItem?.title, 'English AI update 41');
  assert.equal(cappedItem?.titleOriginal, 'English AI update 41');
});

test('translateNewsItems cascades OpenRouter -> Cloudflare Workers AI -> fallback untranslated', async () => {
  const called: string[] = [];
  const mockFetcher: typeof fetch = async (input) => {
    const url = String(input);
    called.push(url);
    if (url.includes('openrouter.ai')) {
      return new Response('rate limit', { status: 429 });
    }
    if (url.includes('api.cloudflare.com')) {
      return new Response(
        JSON.stringify({
          success: true,
          result: { translated_text: 'Traduction Cloudflare' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('down', { status: 503 });
  };

  const res = await translateNewsItems(
    [
      makeNewsItem({
        id: 'en-cf',
        title: 'Open model announcement',
        summaryFr: 'Fast inference update.',
        source_url: 'https://example.com/cf',
        lang: 'en',
      }),
    ],
    {},
    {
      env: {
        OPENROUTER_API_KEY: 'sk-test-placeholder',
        CF_ACCOUNT_ID: 'acc-123',
        CF_API_TOKEN: 'tok-123',
      },
      fetcher: mockFetcher,
      nowIso: NOW,
    },
  );

  assert.equal(called.some((u) => u.includes('openrouter.ai')), true);
  assert.equal(called.some((u) => u.includes('api.cloudflare.com')), true);
  assert.equal(res.items[0].title, 'Traduction Cloudflare');
  assert.equal(res.items[0].translationStatus, 'auto_fr');
  assert.equal(res.stats.byProvider.cloudflare_ai, 1);

  const fallbackRes = await translateNewsItems(
    [
      makeNewsItem({
        id: 'en-fail',
        title: 'Unreachable item',
        summaryFr: 'Should remain untranslated.',
        source_url: 'https://example.com/fail',
        lang: 'en',
      }),
    ],
    {},
    {
      env: {},
      fetcher: async () => new Response('down', { status: 503 }),
      nowIso: NOW,
    },
  );
  assert.equal(fallbackRes.items[0].translationStatus, 'untranslated');
  assert.equal(fallbackRes.items[0].titleOriginal, 'Unreachable item');
});

test('matchesAiKeywordFilter keeps AI/LLM/open-source/gratuit items and filters noise', () => {
  assert.equal(matchesAiKeywordFilter("Avec l'IA générative, une littérature scientifique envahie par les citations hallucinées"), true);
  assert.equal(matchesAiKeywordFilter('Face aux cyberattaques IA, Cloudflare alerte'), true);
  assert.equal(matchesAiKeywordFilter('Nouvelle API LLM open-source avec palier gratuit'), true);
  assert.equal(matchesAiKeywordFilter('Guide MCP et SKILL.md pour agents de code'), true);

  assert.equal(matchesAiKeywordFilter('Vous pouvez lire le script de Spider-Man: Brand New Day'), false);
  assert.equal(matchesAiKeywordFilter('Ce bâtiment belge referme ses fissures tout seul'), false);
  assert.equal(matchesAiKeywordFilter('Neo98 - Windows 98 débarque enfin sur Mac'), false);
  assert.equal(matchesAiKeywordFilter('WinDroid - Remettez Windows 10 Mobile au fond de votre poche'), false);

  const xml = `<?xml version="1.0"?><rss version="2.0"><channel>
    <item><title>Neo98 - Windows 98 sur Mac</title><link>https://korben.info/neo98</link><description>Rétro</description></item>
    <item><title>Un nouveau serveur MCP open-source</title><link>https://korben.info/mcp</link><description>Pour vos LLM</description></item>
  </channel></rss>`;
  const filtered = parseFeedXml(
    xml,
    {
      id: 'rss-korben-fr',
      name: 'Korben',
      tier: 'tier_2_rss',
      url: 'https://korben.info/feed',
      tags: ['FR', 'Open Source'],
      kind: 'lab_rss',
      lang: 'fr',
      keywordFilter: true,
    },
    NOW,
    5,
  );
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].lang, 'fr');
  assert.equal(filtered[0].translationStatus, 'native_fr');
  assert.match(filtered[0].title, /MCP/);
});

test('parseFreeInferenceProviders parses Requesty, OVHcloud, and OpenCode Zen strictly', () => {
  const sample = {
    providers: [
      {
        name: 'Requesty',
        url: 'https://www.requesty.ai/pricing',
        free_type: 'Rate-limited free',
        notes: '200 requests/day per account. No credit card required.',
        verified: '2026-12-30',
        models: [
          { name: 'nvidia/nemotron-3.5-lightning-30b-a3b', cost: '$0', context_tokens: 1048576, modality: 'chat', rpd: '200/day shared', verified: '2026-12-30' },
        ],
      },
      {
        name: 'OVHcloud AI Endpoints',
        url: 'https://www.ovhcloud.com/en/public-cloud/ai-endpoints/',
        free_type: 'Rate-limited free',
        notes: 'Free playground rate-limited to 2 RPM per IP.',
        verified: '2026-12-30',
        models: [
          { name: 'qwen-3-5-397b', cost: '$0', context_tokens: null, modality: 'vision', rpm: '400/min per project', verified: '2026-12-30' },
        ],
      },
      {
        name: 'OpenCode Zen',
        url: 'https://opencode.ai/v2/docs/console/models/',
        free_type: 'Promo free (limited time)',
        notes: 'Zero-cost promotional tier.',
        verified: '2026-12-30',
        models: [
          { name: 'Tidepool Alpha Free', cost: '$0', context_tokens: 1048576, modality: 'chat', verified: '2026-12-30' },
        ],
      },
    ],
  };

  const offers = parseFreeInferenceProviders(
    sample,
    'https://raw.githubusercontent.com/surendranb/free-inference/main/data/providers.json',
    NOW,
  );
  assert.equal(offers.length, 3);
  assert.equal(ModelsFileSchema.safeParse(offers).success, true);

  const req = offers.find((o) => o.provider === 'Requesty');
  assert.equal(req?.card_requirement, 'none');
  assert.equal(req?.rpd, 200);

  const ovh = offers.find((o) => o.provider === 'OVHcloud AI Endpoints');
  assert.equal(ovh?.rpm, 400);
  assert.equal(ovh?.vision, true);

  const zen = offers.find((o) => o.provider === 'OpenCode Zen');
  assert.equal(zen?.contextTokens, 1048576);
});

test('public/data/tips.json validates against TipsFileSchema with 12-16 cards', async () => {
  const raw = await fs.readFile(path.resolve(process.cwd(), 'public', 'data', 'tips.json'), 'utf-8');
  const parsed = TipsFileSchema.safeParse(JSON.parse(raw));
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.ok(parsed.data.length >= 12 && parsed.data.length <= 16);
  }
});
