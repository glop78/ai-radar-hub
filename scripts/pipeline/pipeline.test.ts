import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ModelsFileSchema,
  NewsFileSchema,
} from '../../src/shared/schemas';
import {
  buildAlertsFromChangelog,
  buildProviderSummaries,
  deduplicateModels,
  deduplicateNews,
  diffModelsAndBuildChangelog,
} from './dedupe';
import {
  parseClawLabsModels,
  parseFeedXml,
  parseFreeLlmCatalog,
  parseFreeLlmProviders,
  parseHnAlgolia,
  parseModelsDevApi,
  parseOpenRouterModels,
} from './parsers';
import {
  canonicalizeUrl,
  stripHtmlToText,
  validateExternalUrl,
} from './security';

const NOW = '2026-12-30T03:30:00.000Z';

test('validateExternalUrl allows public http/https and blocks SSRF targets', () => {
  assert.equal(validateExternalUrl('https://openrouter.ai/api/v1/models').valid, true);
  assert.equal(validateExternalUrl('http://example.com/feed.xml').valid, true);

  assert.equal(validateExternalUrl('http://localhost:3000/api').valid, false);
  assert.equal(validateExternalUrl('http://127.0.0.1/admin').valid, false);
  assert.equal(validateExternalUrl('http://10.0.0.5/secret').valid, false);
  assert.equal(validateExternalUrl('http://172.16.0.1/internal').valid, false);
  assert.equal(validateExternalUrl('http://192.168.1.10/router').valid, false);
  assert.equal(validateExternalUrl('http://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateExternalUrl('http://[::1]:8080/').valid, false);
  assert.equal(validateExternalUrl('http://[fe80::1]/').valid, false);
  assert.equal(validateExternalUrl('http://[::ffff:127.0.0.1]/').valid, false);
  assert.equal(validateExternalUrl('http://service.internal/').valid, false);
  assert.equal(validateExternalUrl('javascript:alert(1)').valid, false);
  assert.equal(validateExternalUrl('file:///etc/passwd').valid, false);
});

test('stripHtmlToText removes scripts, styles, tags, and decodes entities safely', () => {
  const dirty = '<script>alert(1)</script><p>Hello &amp; <b>world</b></p><style>.x{}</style>';
  assert.equal(stripHtmlToText(dirty, 80), 'Hello & world');
  const entityEncoded = '&lt;h2&gt;What&#39;s Changed&lt;/h2&gt; &lt;p&gt;Release notes&lt;/p&gt;';
  assert.equal(stripHtmlToText(entityEncoded, 80), "What's Changed Release notes");
});

test('canonicalizeUrl strips UTM params, hashes, and trailing slashes', () => {
  assert.equal(
    canonicalizeUrl('https://Example.com/blog/post/?utm_source=hn&id=1#top'),
    'https://example.com/blog/post?id=1',
  );
});

test('parseOpenRouterModels extracts only free models and passes strict Zod schema', () => {
  const sample = {
    data: [
      {
        id: 'meta/llama-free:free',
        name: 'Llama Free',
        context_length: 131072,
        pricing: { prompt: '0', completion: '0' },
        architecture: { input_modalities: ['text', 'image'] },
        supported_parameters: ['tools', 'reasoning'],
      },
      {
        id: 'paid/model',
        name: 'Paid Model',
        context_length: 64000,
        pricing: { prompt: '0.001', completion: '0.002' },
      },
    ],
  };
  const models = parseOpenRouterModels(sample, 'https://openrouter.ai/api/v1/models', NOW);
  assert.equal(models.length, 1);
  assert.equal(models[0].vision, true);
  assert.equal(models[0].tools, true);
  assert.equal(models[0].reasoning, true);
  assert.equal(ModelsFileSchema.safeParse(models).success, true);
});

test('Free-LLM, ClawLabsAI, and models.dev parsers normalize provenance cleanly', () => {
  const flp = parseFreeLlmProviders(
    { providers: [{ name: 'Groq', credit_card_required: false, free_tier_limits: '30 RPM', max_context: 128000 }] },
    'https://cdn.jsdelivr.net/gh/nejib1/Free-LLM@main/data/providers.json',
    NOW,
  );
  assert.equal(flp.length, 1);
  assert.equal(flp[0].card_requirement, 'none');

  const flc = parseFreeLlmCatalog(
    { models: [{ provider: 'OpenRouter', id: 'qwen/test:free', context_length: 64000, credit_card_required: false }] },
    'https://free-llm.com/catalog.json',
    NOW,
  );
  assert.equal(flc.length, 1);

  const cl = parseClawLabsModels(
    { models: [{ id: 'gemma-3-27b', provider: 'Google', data_use: 'no_training', context_window: 128000 }] },
    'https://raw.githubusercontent.com/ClawLabsAI/free-ai-models/main/data/models.json',
    NOW,
  );
  assert.equal(cl.length, 1);
  assert.equal(cl[0].data_policy, 'no_training');

  const md = parseModelsDevApi(
    {
      demo: {
        name: 'DemoProvider',
        doc: 'https://example.com/docs',
        models: {
          'free-m': { name: 'Free M', cost: { input: 0, output: 0 }, limit: { context: 32000 }, tool_call: true },
          'paid-m': { name: 'Paid M', cost: { input: 1, output: 2 }, limit: { context: 32000 } },
        },
      },
    },
    'https://models.dev/api.json',
    NOW,
  );
  assert.equal(md.length, 1);
  assert.equal(md[0].tools, true);
  assert.equal(ModelsFileSchema.safeParse([...flp, ...flc, ...cl, ...md]).success, true);
});

test('parseHnAlgolia and parseFeedXml handle RSS 2.0, Atom, and YouTube metadata feeds', () => {
  const hn = parseHnAlgolia(
    { hits: [{ objectID: '42', title: 'New free LLM API', url: 'https://example.com/a', points: 12, num_comments: 3, created_at: NOW }] },
    'https://hn.algolia.com/api/v1/search_by_date',
    NOW,
  );
  assert.equal(hn.length, 1);

  const rssXml = `<?xml version="1.0"?><rss version="2.0"><channel><item><title>OpenAI Update</title><link>https://openai.com/news/test</link><description><![CDATA[<p>Fast summary</p>]]></description><pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
  const rssItems = parseFeedXml(
    rssXml,
    { id: 'rss-openai', name: 'OpenAI', tier: 'tier_2_rss', url: 'https://openai.com/news/rss.xml', tags: ['Labo'], kind: 'lab_rss' },
    NOW,
  );
  assert.equal(rssItems.length, 1);
  assert.equal(rssItems[0].summaryFr, 'Fast summary');

  const ytXml = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><entry><title>HF Video</title><link rel="alternate" href="https://www.youtube.com/watch?v=abc"/><updated>${NOW}</updated><media:group><media:description>Video desc</media:description></media:group></entry></feed>`;
  const ytItems = parseFeedXml(
    ytXml,
    { id: 'yt-hf', name: 'YouTube HF', tier: 'tier_2_rss', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC123', tags: ['Vidéo'], kind: 'youtube_rss' },
    NOW,
  );
  assert.equal(ytItems.length, 1);
  assert.match(ytItems[0].summaryFr, /Métadonnées vidéo YouTube/);
  assert.equal(NewsFileSchema.safeParse([...hn, ...rssItems, ...ytItems]).success, true);
});

test('deduplicateNews clusters duplicate URLs and similar titles', () => {
  const base = {
    sourceName: 'Source',
    tags: ['IA'],
    clusterSize: 1,
    publishedAt: NOW,
    verification_tier: 'official_rss' as const,
    checked_at: NOW,
    evidence_excerpt: 'excerpt',
    data_policy: 'unknown' as const,
    card_requirement: 'unknown' as const,
    eea_status: 'unknown' as const,
    expires_at: null,
  };
  const deduped = deduplicateNews([
    { ...base, id: '1', title: 'OpenRouter launches free coding model tier', summaryFr: 'a', source_url: 'https://example.com/1?utm_source=x' },
    { ...base, id: '2', title: 'OpenRouter launches free coding model tier', summaryFr: 'b', source_url: 'https://example.com/1' },
    { ...base, id: '3', title: 'OpenRouter launches free coding model tier update', summaryFr: 'c', source_url: 'https://other.org/post' },
    { ...base, id: '4', title: 'Unrelated hardware benchmark released', summaryFr: 'd', source_url: 'https://hw.example.com/bench' },
  ]);
  assert.equal(deduped.length, 2);
  const clustered = deduped.find((n) => n.title.includes('OpenRouter'));
  assert.equal(clustered?.clusterSize, 3);
});

test('diffModelsAndBuildChangelog detects additions and removals and builds alerts', () => {
  const modelBase = {
    quotaSummary: 'free',
    rpm: null,
    rpd: null,
    tpm: null,
    tools: true,
    vision: false,
    reasoning: false,
    openaiCompat: true,
    useCases: [],
    verification_tier: 'verified_api' as const,
    source_url: 'https://openrouter.ai/api/v1/models',
    checked_at: NOW,
    evidence_excerpt: 'ok',
    data_policy: 'unknown' as const,
    card_requirement: 'none' as const,
    eea_status: 'ok' as const,
    expires_at: null,
  };
  const prev = [{ ...modelBase, id: 'a', provider: 'P', modelName: 'Old', modelId: 'old:free', contextTokens: 8192 }];
  const next = [{ ...modelBase, id: 'b', provider: 'P', modelName: 'New', modelId: 'new:free', contextTokens: 65536 }];
  const changelog = diffModelsAndBuildChangelog(prev, next, [], NOW);
  assert.equal(changelog.length, 2);
  assert.ok(changelog.some((e) => e.kind === 'new_free'));
  assert.ok(changelog.some((e) => e.kind === 'retired'));

  const alerts = buildAlertsFromChangelog(changelog);
  assert.equal(alerts.length, 2);
  assert.ok(alerts.some((a) => a.severity === 'high'));

  const providers = buildProviderSummaries(deduplicateModels([...prev, ...next]), NOW);
  assert.equal(providers.length, 1);
  assert.equal(providers[0].freeModelsCount, 2);
});
