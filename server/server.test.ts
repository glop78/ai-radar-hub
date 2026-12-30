import assert from 'node:assert/strict';
import http from 'node:http';
import { afterEach, describe, it } from 'node:test';
import {
  clearJwksCacheForTests,
  verifyCloudflareAccessJwt,
} from '../cloudflare/src/auth.ts';
import {
  validatePublicHttpUrl,
  verifyBearerTokenWeb,
} from '../cloudflare/src/security.ts';
import { createApp } from '../server.ts';
import { DEMO_SNAPSHOT } from '../src/data/demoSnapshot.ts';
import {
  loadRadarSnapshot,
  SNAPSHOT_STORAGE_KEY,
  type StorageLike,
} from '../src/services/radarClient.ts';
import {
  GeminiSummarizerService,
  buildFreeModelsRouterPayload,
  buildRssXml,
  computeEtag,
  escapeXml,
  matchesIfNoneMatch,
  verifyBearerToken,
} from './radarService.ts';

function toBase64Url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function withServer<T>(fn: (baseUrl: string) => Promise<T>): Promise<T> {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

const originalIngestToken = process.env.RADAR_INGEST_TOKEN;
const originalGeminiKey = process.env.GEMINI_API_KEY;
const originalPersist = process.env.RADAR_PERSIST_INGEST;

afterEach(() => {
  if (originalIngestToken === undefined) delete process.env.RADAR_INGEST_TOKEN;
  else process.env.RADAR_INGEST_TOKEN = originalIngestToken;

  if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalGeminiKey;

  if (originalPersist === undefined) delete process.env.RADAR_PERSIST_INGEST;
  else process.env.RADAR_PERSIST_INGEST = originalPersist;

  clearJwksCacheForTests();
});

describe('ETag & caching helpers', () => {
  it('computes deterministic weak ETags and matches If-None-Match', () => {
    const e1 = computeEtag('{"ok":true}');
    const e2 = computeEtag('{"ok":true}');
    const e3 = computeEtag('{"ok":false}');
    assert.equal(e1, e2);
    assert.notEqual(e1, e3);
    assert.equal(matchesIfNoneMatch(e1, e1), true);
    assert.equal(matchesIfNoneMatch(e1.replace(/^W\//, ''), e1), true);
    assert.equal(matchesIfNoneMatch(`"other", ${e1}`, e1), true);
    assert.equal(matchesIfNoneMatch('"different"', e1), false);
    assert.equal(matchesIfNoneMatch(undefined, e1), false);
  });
});

describe('Bearer token constant-time comparison', () => {
  it('returns missing_config when server token is empty and rejects bad headers', () => {
    assert.equal(verifyBearerToken('Bearer abc', undefined), 'missing_config');
    assert.equal(verifyBearerToken('Bearer abc', '   '), 'missing_config');
    assert.equal(verifyBearerToken(undefined, 'secret'), 'invalid');
    assert.equal(verifyBearerToken('Basic secret', 'secret'), 'invalid');
    assert.equal(verifyBearerToken('Bearer wrong', 'secret'), 'invalid');
    assert.equal(verifyBearerToken('Bearer secret', 'secret'), 'ok');
  });

  it('matches Cloudflare Web Crypto Bearer verifier behavior', async () => {
    assert.equal(await verifyBearerTokenWeb('Bearer abc', ''), 'missing_config');
    assert.equal(await verifyBearerTokenWeb('Bearer wrong', 'secret-token'), 'invalid');
    assert.equal(await verifyBearerTokenWeb('Bearer secret-token', 'secret-token'), 'ok');
  });
});

describe('RSS XML escaping & router JSON export', () => {
  it('escapes XML special characters and strips illegal control characters', () => {
    const escaped = escapeXml('<script>alert("xss" & \'1\')</script>\u0000\u0007');
    assert.equal(
      escaped,
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &apos;1&apos;)&lt;/script&gt;',
    );
  });

  it('builds strictly escaped /rss.xml filtered by tag', () => {
    const sample = [
      {
        ...DEMO_SNAPSHOT.news[0],
        id: 'n-xss',
        title: 'Release <script>alert(1)</script> & Co',
        summaryFr: 'Test "quotes" & \'apostrophe\'',
        tags: ['llm', 'open-source'],
      },
      {
        ...DEMO_SNAPSHOT.news[0],
        id: 'n-other',
        title: 'Autre sujet',
        tags: ['vision'],
      },
    ];
    const xml = buildRssXml(sample, { tag: 'llm', baseUrl: 'https://radar.example.com' });
    assert.ok(xml.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Co'));
    assert.ok(!xml.includes('<script>'));
    assert.ok(xml.includes('n-xss'));
    assert.ok(!xml.includes('n-other'));
  });

  it('exports only no-card OpenAI-compatible models in /api/free-models.json', () => {
    const offers = [
      { ...DEMO_SNAPSHOT.offers[0], id: 'm1', card_requirement: 'none' as const, openaiCompat: true },
      { ...DEMO_SNAPSHOT.offers[0], id: 'm2', card_requirement: 'one_time_deposit' as const, openaiCompat: true },
      { ...DEMO_SNAPSHOT.offers[0], id: 'm3', card_requirement: 'none' as const, openaiCompat: false },
    ];
    const payload = buildFreeModelsRouterPayload(offers, {
      snapshotMode: 'live_cache',
      generatedAt: '2026-12-30T10:00:00.000Z',
      referenceDate: '2026-12-30',
      runtimeModeLabel: 'test',
      verifiedSourcesCount: 2,
      totalSourcesCount: 2,
      modelsCount: 3,
      noCardModelsCount: 2,
      providersCount: 1,
      newsCount: 0,
      changelogCount: 0,
      alertsCount: 0,
      pipelineVersion: '2026.12',
    });
    assert.equal(payload.count, 1);
    assert.equal(payload.models[0].card_requirement, 'none');
    assert.equal(payload.models[0].openai_compat, true);
  });
});

describe('Express server HTTP routes', () => {
  it('serves /api/health with ETag and responds 304 on matching If-None-Match', async () => {
    await withServer(async (baseUrl) => {
      const res1 = await fetch(`${baseUrl}/api/health`);
      assert.equal(res1.status, 200);
      const etag = res1.headers.get('etag');
      assert.ok(etag);
      const body = (await res1.json()) as { status: string; mode: string };
      assert.equal(body.status, 'ok');
      assert.equal(body.mode, 'mode_1_express');

      const res2 = await fetch(`${baseUrl}/api/health`, {
        headers: { 'If-None-Match': etag },
      });
      assert.equal(res2.status, 304);
    });
  });

  it('enforces 503/401/200 on POST /api/ingest', async () => {
    process.env.RADAR_PERSIST_INGEST = '0';
    await withServer(async (baseUrl) => {
      delete process.env.RADAR_INGEST_TOKEN;
      const res503 = await fetch(`${baseUrl}/api/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ models: [DEMO_SNAPSHOT.offers[0]] }),
      });
      assert.equal(res503.status, 503);

      process.env.RADAR_INGEST_TOKEN = 'test-radar-token-2026';
      const res401Missing = await fetch(`${baseUrl}/api/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ models: [DEMO_SNAPSHOT.offers[0]] }),
      });
      assert.equal(res401Missing.status, 401);

      const res401Wrong = await fetch(`${baseUrl}/api/ingest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer wrong-token',
        },
        body: JSON.stringify({ models: [DEMO_SNAPSHOT.offers[0]] }),
      });
      assert.equal(res401Wrong.status, 401);

      const res200 = await fetch(`${baseUrl}/api/ingest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-radar-token-2026',
        },
        body: JSON.stringify({ models: [DEMO_SNAPSHOT.offers[0]] }),
      });
      assert.equal(res200.status, 200);
      const data = (await res200.json()) as { ok: boolean; counts: { models: number } };
      assert.equal(data.ok, true);
      assert.equal(data.counts.models, 1);
    });
  });

  it('serves /api/free-models.json and /rss.xml safely', async () => {
    await withServer(async (baseUrl) => {
      const routerRes = await fetch(`${baseUrl}/api/free-models.json`);
      assert.equal(routerRes.status, 200);
      const routerJson = (await routerRes.json()) as {
        models: Array<{ card_requirement: string; openai_compat: boolean }>;
      };
      assert.ok(Array.isArray(routerJson.models));
      for (const m of routerJson.models) {
        assert.equal(m.card_requirement, 'none');
        assert.equal(m.openai_compat, true);
      }

      const rssRes = await fetch(`${baseUrl}/rss.xml`);
      assert.equal(rssRes.status, 200);
      assert.ok((rssRes.headers.get('content-type') ?? '').includes('application/rss+xml'));
      const xml = await rssRes.text();
      assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    });
  });

  it('cleanly disables POST /api/ai/summarize with EEA note when GEMINI_API_KEY is absent', async () => {
    const service = new GeminiSummarizerService();
    const result = await service.summarize(
      { id: 'a1', title: 'Test Article', excerpt: 'Un résumé court de test technique.' },
      {},
    );
    assert.equal(result.ok, false);
    assert.equal(result.status, 503);
    assert.ok(result.eeaNote.toLowerCase().includes('dev/perso'));
  });
});

describe('Cloudflare Workers Access JWT guard & SSRF validator', () => {
  it('blocks private and IPv4-mapped IPv6 addresses in R2 image proxy validator', () => {
    assert.equal(validatePublicHttpUrl('http://127.0.0.1/a.png').valid, false);
    assert.equal(validatePublicHttpUrl('http://169.254.169.254/latest').valid, false);
    assert.equal(validatePublicHttpUrl('http://[::ffff:127.0.0.1]/a.png').valid, false);
    assert.equal(validatePublicHttpUrl('https://huggingface.co/front/assets/hf.png').valid, true);
  });

  it('fails closed on missing config, missing JWT, and verifies valid RS256 Access JWT', async () => {
    const reqNoAuth = new Request('https://radar.example.com/api/admin/status');
    const missingConfig = await verifyCloudflareAccessJwt(reqNoAuth, {});
    assert.equal(missingConfig.ok, false);
    assert.equal(missingConfig.status, 503);

    const missingToken = await verifyCloudflareAccessJwt(reqNoAuth, {
      CF_ACCESS_TEAM_DOMAIN: 'team.cloudflareaccess.com',
      CF_ACCESS_AUD: 'aud-123',
    });
    assert.equal(missingToken.ok, false);
    assert.equal(missingToken.status, 401);

    // Generate real RSA-2048 keypair and sign valid Access JWT using Web Crypto.
    const keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify'],
    );
    const pubJwk = (await crypto.subtle.exportKey('jwk', keyPair.publicKey)) as Record<string, unknown>;
    const nowSec = Math.floor(Date.now() / 1000);
    const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'k1' }));
    const payload = toBase64Url(
      JSON.stringify({
        iss: 'https://team.cloudflareaccess.com',
        aud: ['aud-123'],
        exp: nowSec + 300,
        sub: 'user-1',
        email: 'admin@example.com',
      }),
    );
    const sigBuf = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      keyPair.privateKey,
      new TextEncoder().encode(`${header}.${payload}`),
    );
    const jwt = `${header}.${payload}.${toBase64Url(new Uint8Array(sigBuf))}`;

    const mockFetcher = async () =>
      new Response(JSON.stringify({ keys: [{ ...pubJwk, kid: 'k1', alg: 'RS256', use: 'sig' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });

    const okRes = await verifyCloudflareAccessJwt(
      new Request('https://radar.example.com/api/admin/status', {
        headers: { 'Cf-Access-Jwt-Assertion': jwt },
      }),
      {
        CF_ACCESS_TEAM_DOMAIN: 'team.cloudflareaccess.com',
        CF_ACCESS_AUD: 'aud-123',
      },
      { fetcher: mockFetcher as typeof fetch, nowSec },
    );
    assert.equal(okRes.ok, true);
    assert.equal(okRes.status, 200);
    assert.equal(okRes.email, 'admin@example.com');

    const badAudRes = await verifyCloudflareAccessJwt(
      new Request('https://radar.example.com/api/admin/status', {
        headers: { 'Cf-Access-Jwt-Assertion': jwt },
      }),
      {
        CF_ACCESS_TEAM_DOMAIN: 'team.cloudflareaccess.com',
        CF_ACCESS_AUD: 'other-aud',
      },
      { fetcher: mockFetcher as typeof fetch, nowSec },
    );
    assert.equal(badAudRes.ok, false);
    assert.equal(badAudRes.status, 401);
  });
});

describe('Adaptive frontend radarClient fallback', () => {
  it('returns api_live when /api/overview succeeds', async () => {
    const store = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
    };
    const mockFetch = async (input: string | URL | Request) => {
      assert.equal(String(input), '/api/overview');
      return new Response(
        JSON.stringify({
          ...DEMO_SNAPSHOT,
          snapshotMode: 'live_cache',
          verifiedSourcesCount: 28,
          cacheOrigin: 'disk_verified',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };
    const res = await loadRadarSnapshot({ fetcher: mockFetch as typeof fetch, storage });
    assert.equal(res.dataSourceMode, 'api_live');
    assert.ok(store.has(SNAPSHOT_STORAGE_KEY));
  });

  it('falls back cleanly to /data/*.json when /api/overview fails', async () => {
    const store = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
    };
    const files: Record<string, unknown> = {
      '/data/models.json': DEMO_SNAPSHOT.offers,
      '/data/providers.json': DEMO_SNAPSHOT.providers ?? [],
      '/data/news.json': DEMO_SNAPSHOT.news,
      '/data/changelog.json': DEMO_SNAPSHOT.changelog,
      '/data/alerts.json': DEMO_SNAPSHOT.alerts ?? [],
      '/data/health.json': DEMO_SNAPSHOT.sources,
      '/data/meta.json': {
        snapshotMode: 'live_cache',
        generatedAt: DEMO_SNAPSHOT.generatedAt,
        referenceDate: DEMO_SNAPSHOT.referenceDate,
        runtimeModeLabel: 'static',
        verifiedSourcesCount: 12,
        totalSourcesCount: 12,
        modelsCount: DEMO_SNAPSHOT.offers.length,
        noCardModelsCount: 1,
        providersCount: 0,
        newsCount: DEMO_SNAPSHOT.news.length,
        changelogCount: DEMO_SNAPSHOT.changelog.length,
        alertsCount: 0,
        pipelineVersion: '2026.12',
      },
    };
    const mockFetch = async (input: string | URL | Request) => {
      const key = String(input);
      if (key === '/api/overview') {
        return new Response('Not found', { status: 404 });
      }
      if (key in files) {
        return new Response(JSON.stringify(files[key]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('Missing', { status: 404 });
    };

    const res = await loadRadarSnapshot({ fetcher: mockFetch as typeof fetch, storage });
    assert.equal(res.dataSourceMode, 'static_verified');
  });
});
