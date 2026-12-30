import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEMO_SNAPSHOT } from '../data/demoSnapshot.ts';
import {
  buildOpmlXml,
  DEFAULT_ACTUS_FILTERS,
  EMPTY_NEWS_PREFERENCES,
  filterAndSortNews,
  loadNewsPreferences,
  saveNewsPreferences,
  setNewsRead,
  toggleNewsFlag,
} from './actus.ts';
import {
  buildOfferSnippets,
  DEFAULT_GRATUITS_FILTERS,
  filterAndSortOffers,
  parseGratuitsFiltersFromSearch,
  serializeGratuitsFiltersToSearch,
  toggleCompareSelection,
} from './gratuits.ts';
import { buildCommandEntries } from './radar.ts';

describe('M2 URL filters, sorting, comparator & snippets', () => {
  it('round-trips multi-facet filters through URL query strings and ignores invalid values', () => {
    const custom = {
      ...DEFAULT_GRATUITS_FILTERS,
      q: 'openrouter gemini',
      card: 'all' as const,
      policy: 'zdr' as const,
      eea: 'ok' as const,
      compat: 'openai' as const,
      tier: 'verified_api' as const,
      tools: true,
      vision: true,
      reasoning: false,
      minCtx: 128000,
      sortBy: 'provider' as const,
      sortDir: 'asc' as const,
      view: 'cards' as const,
    };

    const qs = serializeGratuitsFiltersToSearch(custom);
    const parsed = parseGratuitsFiltersFromSearch(qs);
    assert.deepEqual(parsed, custom);

    const safe = parseGratuitsFiltersFromSearch('?card=bogus&policy=evil&minCtx=-10&view=invalid');
    assert.equal(safe.card, 'none');
    assert.equal(safe.policy, 'all');
    assert.equal(safe.minCtx, 0);
    assert.equal(safe.view, 'table');
  });

  it('filters and sorts offers cleanly across facets', () => {
    const result = filterAndSortOffers(DEMO_SNAPSHOT.offers, {
      ...DEFAULT_GRATUITS_FILTERS,
      card: 'none',
      tools: true,
      minCtx: 100_000,
      sortBy: 'context',
      sortDir: 'desc',
    });
    assert.ok(result.length > 0);
    for (let i = 0; i < result.length; i++) {
      assert.equal(result[i].card_requirement, 'none');
      assert.equal(result[i].tools, true);
      assert.ok(result[i].contextTokens >= 100_000);
      if (i > 0) {
        assert.ok(result[i - 1].contextTokens >= result[i].contextTokens);
      }
    }
  });

  it('caps side-by-side comparator selection at 4 models and allows removal', () => {
    let ids: string[] = [];
    for (const key of ['m1', 'm2', 'm3', 'm4', 'm5']) {
      ids = toggleCompareSelection(ids, key, 4);
    }
    assert.deepEqual(ids, ['m1', 'm2', 'm3', 'm4']);
    ids = toggleCompareSelection(ids, 'm2', 4);
    assert.deepEqual(ids, ['m1', 'm3', 'm4']);
  });

  it('builds all 6 1-click integration snippets (curl, TS, Python, OpenCode, Pi, LiteLLM)', () => {
    const snippets = buildOfferSnippets(DEMO_SNAPSHOT.offers[0]);
    assert.equal(snippets.length, 6);
    assert.deepEqual(
      snippets.map((s) => s.id),
      ['curl', 'ts', 'python', 'opencode', 'pi', 'litellm'],
    );
    for (const snippet of snippets) {
      assert.ok(snippet.code.includes(DEMO_SNAPSHOT.offers[0].modelId));
    }
  });
});

describe('M3 news reader state, filtering & OPML export', () => {
  it('persists read/favorite/hidden state cleanly in storage', () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };
    let prefs = toggleNewsFlag(EMPTY_NEWS_PREFERENCES, 'favoriteIds', 'n1');
    prefs = setNewsRead(prefs, 'n1', true);
    prefs = toggleNewsFlag(prefs, 'hiddenIds', 'n2');
    saveNewsPreferences(prefs, storage);

    const loaded = loadNewsPreferences(storage);
    assert.deepEqual(loaded.favoriteIds, ['n1']);
    assert.deepEqual(loaded.readIds, ['n1']);
    assert.deepEqual(loaded.hiddenIds, ['n2']);
  });

  it('filters unread, favorites, hidden, source, tag, period and sorts clusters', () => {
    const sample = DEMO_SNAPSHOT.news;
    const basePrefs = {
      readIds: [sample[0].id],
      favoriteIds: [sample[1].id],
      hiddenIds: [sample[2].id],
    };

    const visible = filterAndSortNews(
      sample,
      { ...DEFAULT_ACTUS_FILTERS, period: 'all', scope: 'all' },
      basePrefs,
    );
    assert.ok(!visible.some((i) => i.id === sample[2].id));

    const unread = filterAndSortNews(
      sample,
      { ...DEFAULT_ACTUS_FILTERS, period: 'all', scope: 'unread' },
      basePrefs,
    );
    assert.ok(!unread.some((i) => i.id === sample[0].id));

    const favs = filterAndSortNews(
      sample,
      { ...DEFAULT_ACTUS_FILTERS, period: 'all', scope: 'favorites' },
      basePrefs,
    );
    assert.deepEqual(
      favs.map((i) => i.id),
      [sample[1].id],
    );

    const hidden = filterAndSortNews(
      sample,
      { ...DEFAULT_ACTUS_FILTERS, period: 'all', scope: 'hidden' },
      basePrefs,
    );
    assert.deepEqual(
      hidden.map((i) => i.id),
      [sample[2].id],
    );

    const bySources = filterAndSortNews(
      sample,
      { ...DEFAULT_ACTUS_FILTERS, period: 'all', scope: 'all', sort: 'sources' },
      EMPTY_NEWS_PREFERENCES,
    );
    for (let i = 1; i < bySources.length; i++) {
      assert.ok(bySources[i - 1].clusterSize >= bySources[i].clusterSize);
    }
  });

  it('generates strictly XML-escaped OPML 2.0 feeds export', () => {
    const xml = buildOpmlXml(
      [
        {
          ...DEMO_SNAPSHOT.news[0],
          sourceName: 'Lab <AI> & "Friends"',
          tags: ['llm', 'open-source'],
        },
      ],
      { origin: 'https://radar.example.com' },
    );
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<opml version="2.0">'));
    assert.ok(xml.includes('Lab &lt;AI&gt; &amp; &quot;Friends&quot;'));
    assert.ok(xml.includes('https://radar.example.com/rss.xml?tag=llm'));
    assert.ok(!xml.includes('<AI>'));
  });
});

describe('Enriched CommandPalette actions', () => {
  it('includes shortcuts help entry and quick-copy entries for :free models', () => {
    const entries = buildCommandEntries({
      ...DEMO_SNAPSHOT,
      offers: [
        {
          ...DEMO_SNAPSHOT.offers[0],
          id: 'or-free-test',
          card_requirement: 'none',
          modelId: 'vendor/model:free',
        },
      ],
    });
    assert.ok(entries.some((e) => e.actionId === 'open_shortcuts'));
    assert.ok(entries.some((e) => e.actionId === 'copy_text' && e.copyText === 'vendor/model:free'));
  });
});
