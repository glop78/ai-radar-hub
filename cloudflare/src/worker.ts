import { Hono } from 'hono';
import { verifyCloudflareAccessJwt } from './auth';
import {
  isValidIngestAlert,
  isValidIngestChangelog,
  isValidIngestHealth,
  isValidIngestModel,
  isValidIngestNews,
  isValidIngestProvider,
  mapAlertRow,
  mapChangelogRow,
  mapModelRow,
  mapNewsRow,
  mapProviderRow,
  mapSourceHealthRow,
  type AlertRow,
  type ChangelogRow,
  type ModelRow,
  type NewsRow,
  type ProviderRow,
  type SourceHealthRow,
} from './mappers';
import { escapeXml, sha256Hex, validatePublicHttpUrl, verifyBearerTokenWeb } from './security';

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  MEDIA: R2Bucket;
  AI?: Ai;
  RADAR_INGEST_TOKEN?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  GITHUB_REPO?: string;
  GITHUB_WORKFLOW_FILE?: string;
  GITHUB_REF?: string;
  GITHUB_DISPATCH_TOKEN?: string;
}

const app = new Hono<{ Bindings: Env }>();

app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

app.get('/api/health', async (c) => {
  const [modelsCount, newsCount, metaRow] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) as cnt FROM models').first<{ cnt: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) as cnt FROM news').first<{ cnt: number }>(),
    c.env.DB.prepare('SELECT value_json FROM meta WHERE key = ?').bind('pipeline_meta').first<{ value_json: string }>(),
  ]);
  const meta = metaRow ? (JSON.parse(metaRow.value_json) as Record<string, unknown>) : null;
  return c.json({
    status: 'ok',
    mode: 'mode_2_cloudflare_workers',
    modelsCount: modelsCount?.cnt ?? 0,
    newsCount: newsCount?.cnt ?? 0,
    meta,
  });
});

app.get('/api/models', async (c) => {
  const q = c.req.query('q')?.trim();
  const card = c.req.query('card')?.trim();
  const policy = c.req.query('policy')?.trim();

  if (q) {
    const ftsQuery = q.replace(/[^\p{L}\p{N}_-]+/gu, ' ').trim();
    if (ftsQuery) {
      const { results } = await c.env.DB.prepare(
        `SELECT m.* FROM models m
         JOIN models_fts fts ON m.rowid = fts.rowid
         WHERE models_fts MATCH ?
         ORDER BY m.context_tokens DESC
         LIMIT 250`,
      )
        .bind(`${ftsQuery}*`)
        .all<ModelRow>();
      return c.json(results.map(mapModelRow));
    }
  }

  const clauses: string[] = [];
  const binds: string[] = [];
  if (card) {
    clauses.push('card_requirement = ?');
    binds.push(card);
  }
  if (policy) {
    clauses.push('data_policy = ?');
    binds.push(policy);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM models ${where} ORDER BY context_tokens DESC LIMIT 250`,
  )
    .bind(...binds)
    .all<ModelRow>();

  return c.json(results.map(mapModelRow));
});

app.get('/api/providers', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM providers ORDER BY free_models_count DESC, name ASC LIMIT 200',
  ).all<ProviderRow>();
  return c.json(results.map(mapProviderRow));
});

app.get('/api/news', async (c) => {
  const q = c.req.query('q')?.trim();
  const tag = c.req.query('tag')?.trim().toLowerCase();

  let rows: NewsRow[] = [];
  if (q) {
    const ftsQuery = q.replace(/[^\p{L}\p{N}_-]+/gu, ' ').trim();
    if (ftsQuery) {
      const res = await c.env.DB.prepare(
        `SELECT n.* FROM news n
         JOIN news_fts fts ON n.rowid = fts.rowid
         WHERE news_fts MATCH ?
         ORDER BY n.published_at DESC
         LIMIT 120`,
      )
        .bind(`${ftsQuery}*`)
        .all<NewsRow>();
      rows = res.results;
    }
  } else {
    const res = await c.env.DB.prepare(
      'SELECT * FROM news ORDER BY published_at DESC LIMIT 120',
    ).all<NewsRow>();
    rows = res.results;
  }

  const mapped = rows.map(mapNewsRow);
  const filtered = tag
    ? mapped.filter((item) => item.tags.some((t) => t.toLowerCase() === tag))
    : mapped;
  return c.json(filtered);
});

app.get('/api/changelog', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM changelog ORDER BY occurred_at DESC LIMIT 100',
  ).all<ChangelogRow>();
  return c.json(results.map(mapChangelogRow));
});

app.get('/api/alerts', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM alerts ORDER BY detected_at DESC LIMIT 100',
  ).all<AlertRow>();
  return c.json(results.map(mapAlertRow));
});

app.get('/api/overview', async (c) => {
  const [modelsRes, providersRes, newsRes, changelogRes, alertsRes, healthRes, metaRow] =
    await Promise.all([
      c.env.DB.prepare('SELECT * FROM models ORDER BY context_tokens DESC LIMIT 250').all<ModelRow>(),
      c.env.DB.prepare('SELECT * FROM providers ORDER BY free_models_count DESC LIMIT 200').all<ProviderRow>(),
      c.env.DB.prepare('SELECT * FROM news ORDER BY published_at DESC LIMIT 120').all<NewsRow>(),
      c.env.DB.prepare('SELECT * FROM changelog ORDER BY occurred_at DESC LIMIT 100').all<ChangelogRow>(),
      c.env.DB.prepare('SELECT * FROM alerts ORDER BY detected_at DESC LIMIT 100').all<AlertRow>(),
      c.env.DB.prepare('SELECT * FROM source_health ORDER BY id ASC').all<SourceHealthRow>(),
      c.env.DB.prepare('SELECT value_json FROM meta WHERE key = ?').bind('pipeline_meta').first<{ value_json: string }>(),
    ]);

  const meta = metaRow ? (JSON.parse(metaRow.value_json) as Record<string, unknown>) : null;
  const verifiedCount = Number(meta?.verifiedSourcesCount ?? 0);
  return c.json({
    snapshotMode:
      meta?.snapshotMode === 'live_cache' && verifiedCount > 0 ? 'live_cache' : 'demo_offline',
    generatedAt: typeof meta?.generatedAt === 'string' ? meta.generatedAt : new Date().toISOString(),
    referenceDate:
      typeof meta?.referenceDate === 'string' ? meta.referenceDate : new Date().toISOString().slice(0, 10),
    runtimeModeLabel:
      typeof meta?.runtimeModeLabel === 'string'
        ? meta.runtimeModeLabel
        : 'Mode 2 · Cloudflare Workers (D1)',
    verifiedSourcesCount: verifiedCount,
    offers: modelsRes.results.map(mapModelRow),
    providers: providersRes.results.map(mapProviderRow),
    news: newsRes.results.map(mapNewsRow),
    changelog: changelogRes.results.map(mapChangelogRow),
    alerts: alertsRes.results.map(mapAlertRow),
    sources: healthRes.results.map(mapSourceHealthRow),
  });
});

app.get('/api/free-models.json', async (c) => {
  const [modelsRes, metaRow] = await Promise.all([
    c.env.DB.prepare(
      `SELECT * FROM models
       WHERE card_requirement = 'none' AND openai_compat = 1
       ORDER BY context_tokens DESC`,
    ).all<ModelRow>(),
    c.env.DB.prepare('SELECT value_json FROM meta WHERE key = ?').bind('pipeline_meta').first<{ value_json: string }>(),
  ]);
  const meta = metaRow ? (JSON.parse(metaRow.value_json) as Record<string, unknown>) : null;

  return c.json({
    schema_version: '2026.12',
    generated_at: typeof meta?.generatedAt === 'string' ? meta.generatedAt : new Date().toISOString(),
    snapshot_mode: typeof meta?.snapshotMode === 'string' ? meta.snapshotMode : 'live_cache',
    count: modelsRes.results.length,
    models: modelsRes.results.map((m) => ({
      id: `${m.provider.toLowerCase().replace(/[^a-z0-9]+/g, '-')}/${m.model_id}`,
      model_id: m.model_id,
      provider: m.provider,
      display_name: m.model_name,
      context_window: m.context_tokens,
      supports_tools: Boolean(m.tools),
      supports_vision: Boolean(m.vision),
      supports_reasoning: Boolean(m.reasoning),
      openai_compat: Boolean(m.openai_compat),
      quota_summary: m.quota_summary,
      rpm: m.rpm,
      rpd: m.rpd,
      tpm: m.tpm,
      card_requirement: m.card_requirement,
      data_policy: m.data_policy,
      eea_status: m.eea_status,
      verification_tier: m.verification_tier,
      source_url: m.source_url,
      checked_at: m.checked_at,
    })),
  });
});

app.get('/rss.xml', async (c) => {
  const tag = c.req.query('tag')?.trim().toLowerCase();
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM news ORDER BY published_at DESC LIMIT 100',
  ).all<NewsRow>();

  const items = results.map(mapNewsRow).filter((item) => {
    if (!tag) return true;
    return item.tags.some((t) => t.toLowerCase() === tag);
  });

  const origin = new URL(c.req.url).origin;
  const feedTitle = tag ? `AI Radar Hub · #${tag}` : 'AI Radar Hub · Veille IA';
  const body = items
    .map((item) => {
      const linkCheck = validatePublicHttpUrl(item.source_url);
      const link = linkCheck.valid && linkCheck.normalized ? linkCheck.normalized : origin;
      const cats = item.tags.map((t) => `      <category>${escapeXml(t)}</category>`).join('\n');
      return [
        '    <item>',
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(item.id)}</guid>`,
        `      <pubDate>${escapeXml(new Date(item.publishedAt).toUTCString())}</pubDate>`,
        `      <description>${escapeXml(item.summaryFr)}</description>`,
        cats,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    `    <title>${escapeXml(feedTitle)}</title>`,
    `    <link>${escapeXml(origin)}</link>`,
    `    <description>${escapeXml('Flux dédupliqué AI Radar Hub.')}</description>`,
    '    <language>fr</language>',
    body,
    '  </channel>',
    '</rss>',
  ].join('\n');

  return c.body(xml, 200, {
    'Content-Type': 'application/rss+xml; charset=utf-8',
    'Cache-Control': 'public, max-age=180',
  });
});

// Atomic env.DB.batch() ingest across all 7 datasets, protected by constant-time Bearer token.
app.post('/api/ingest', async (c) => {
  const authStatus = await verifyBearerTokenWeb(
    c.req.header('Authorization'),
    c.env.RADAR_INGEST_TOKEN,
  );
  if (authStatus === 'missing_config') {
    return c.json({ ok: false, error: 'RADAR_INGEST_TOKEN not configured' }, 503);
  }
  if (authStatus === 'invalid') {
    return c.json({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: {
    models?: Array<Record<string, unknown>>;
    providers?: Array<Record<string, unknown>>;
    news?: Array<Record<string, unknown>>;
    changelog?: Array<Record<string, unknown>>;
    alerts?: Array<Record<string, unknown>>;
    health?: Array<Record<string, unknown>>;
    meta?: Record<string, unknown>;
  };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ ok: false, error: 'Invalid JSON body' }, 400);
  }

  const statements: D1PreparedStatement[] = [];
  const counts = { models: 0, providers: 0, news: 0, changelog: 0, alerts: 0, health: 0 };

  if (Array.isArray(body.models)) {
    const stmt = c.env.DB.prepare(
      `INSERT OR REPLACE INTO models (
        id, provider, model_name, model_id, context_tokens, quota_summary,
        rpm, rpd, tpm, tools, vision, reasoning, openai_compat, use_cases_json, caveat,
        verification_tier, source_url, checked_at, evidence_excerpt,
        data_policy, card_requirement, eea_status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const m of body.models.slice(0, 250)) {
      if (!isValidIngestModel(m)) {
        return c.json({ ok: false, error: 'Invalid model entry in ingest payload' }, 400);
      }
      statements.push(
        stmt.bind(
          String(m.id),
          String(m.provider),
          String(m.modelName),
          String(m.modelId),
          Number(m.contextTokens),
          String(m.quotaSummary),
          typeof m.rpm === 'number' ? m.rpm : null,
          typeof m.rpd === 'number' ? m.rpd : null,
          typeof m.tpm === 'number' ? m.tpm : null,
          m.tools ? 1 : 0,
          m.vision ? 1 : 0,
          m.reasoning ? 1 : 0,
          m.openaiCompat ? 1 : 0,
          JSON.stringify(Array.isArray(m.useCases) ? m.useCases : []),
          typeof m.caveat === 'string' ? m.caveat : null,
          String(m.verification_tier),
          String(m.source_url),
          String(m.checked_at),
          String(m.evidence_excerpt),
          String(m.data_policy),
          String(m.card_requirement),
          String(m.eea_status),
          typeof m.expires_at === 'string' ? m.expires_at : null,
        ),
      );
      counts.models += 1;
    }
  }

  if (Array.isArray(body.providers)) {
    const stmt = c.env.DB.prepare(
      `INSERT OR REPLACE INTO providers (
        id, name, models_count, free_models_count, max_context_tokens,
        openai_compat, supports_tools, supports_vision,
        verification_tier, source_url, checked_at, evidence_excerpt,
        data_policy, card_requirement, eea_status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const p of body.providers.slice(0, 200)) {
      if (!isValidIngestProvider(p)) {
        return c.json({ ok: false, error: 'Invalid provider entry in ingest payload' }, 400);
      }
      statements.push(
        stmt.bind(
          String(p.id),
          String(p.name),
          Number(p.modelsCount ?? 0),
          Number(p.freeModelsCount ?? 0),
          Number(p.maxContextTokens ?? 0),
          p.openaiCompat ? 1 : 0,
          p.supportsTools ? 1 : 0,
          p.supportsVision ? 1 : 0,
          String(p.verification_tier),
          String(p.source_url),
          String(p.checked_at),
          String(p.evidence_excerpt),
          String(p.data_policy),
          String(p.card_requirement),
          String(p.eea_status),
          typeof p.expires_at === 'string' ? p.expires_at : null,
        ),
      );
      counts.providers += 1;
    }
  }

  if (Array.isArray(body.news)) {
    const stmt = c.env.DB.prepare(
      `INSERT OR REPLACE INTO news (
        id, title, summary_fr, source_name, tags_json, cluster_size, published_at,
        canonical_hash, verification_tier, source_url, checked_at, evidence_excerpt,
        data_policy, card_requirement, eea_status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const n of body.news.slice(0, 120)) {
      if (!isValidIngestNews(n)) {
        return c.json({ ok: false, error: 'Invalid news entry in ingest payload' }, 400);
      }
      statements.push(
        stmt.bind(
          String(n.id),
          String(n.title),
          String(n.summaryFr),
          String(n.sourceName),
          JSON.stringify(Array.isArray(n.tags) ? n.tags : []),
          Number(n.clusterSize ?? 1),
          String(n.publishedAt),
          typeof n.canonicalHash === 'string' ? n.canonicalHash : null,
          String(n.verification_tier),
          String(n.source_url),
          String(n.checked_at),
          String(n.evidence_excerpt),
          String(n.data_policy),
          String(n.card_requirement),
          String(n.eea_status),
          typeof n.expires_at === 'string' ? n.expires_at : null,
        ),
      );
      counts.news += 1;
    }
  }

  if (Array.isArray(body.changelog)) {
    const stmt = c.env.DB.prepare(
      `INSERT OR REPLACE INTO changelog (
        id, kind, title, provider, detail, occurred_at,
        verification_tier, source_url, checked_at, evidence_excerpt,
        data_policy, card_requirement, eea_status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const ev of body.changelog.slice(0, 100)) {
      if (!isValidIngestChangelog(ev)) {
        return c.json({ ok: false, error: 'Invalid changelog entry in ingest payload' }, 400);
      }
      statements.push(
        stmt.bind(
          String(ev.id),
          String(ev.kind),
          String(ev.title),
          String(ev.provider),
          String(ev.detail),
          String(ev.occurredAt),
          String(ev.verification_tier),
          String(ev.source_url),
          String(ev.checked_at),
          String(ev.evidence_excerpt),
          String(ev.data_policy),
          String(ev.card_requirement),
          String(ev.eea_status),
          typeof ev.expires_at === 'string' ? ev.expires_at : null,
        ),
      );
      counts.changelog += 1;
    }
  }

  if (Array.isArray(body.alerts)) {
    const stmt = c.env.DB.prepare(
      `INSERT OR REPLACE INTO alerts (
        id, severity, kind, title, provider, message, detected_at,
        verification_tier, source_url, checked_at, evidence_excerpt,
        data_policy, card_requirement, eea_status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const a of body.alerts.slice(0, 100)) {
      if (!isValidIngestAlert(a)) {
        return c.json({ ok: false, error: 'Invalid alert entry in ingest payload' }, 400);
      }
      statements.push(
        stmt.bind(
          String(a.id),
          String(a.severity),
          String(a.kind),
          String(a.title),
          String(a.provider),
          String(a.message),
          String(a.detectedAt),
          String(a.verification_tier),
          String(a.source_url),
          String(a.checked_at),
          String(a.evidence_excerpt),
          String(a.data_policy),
          String(a.card_requirement),
          String(a.eea_status),
          typeof a.expires_at === 'string' ? a.expires_at : null,
        ),
      );
      counts.alerts += 1;
    }
  }

  if (Array.isArray(body.health)) {
    const stmt = c.env.DB.prepare(
      `INSERT OR REPLACE INTO source_health (
        id, name, tier, status, last_http_status, avg_latency_ms,
        items_count, checked_at, note, url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const h of body.health.slice(0, 100)) {
      if (!isValidIngestHealth(h)) {
        return c.json({ ok: false, error: 'Invalid health entry in ingest payload' }, 400);
      }
      statements.push(
        stmt.bind(
          String(h.id),
          String(h.name),
          String(h.tier),
          String(h.status),
          typeof h.lastHttpStatus === 'number' ? h.lastHttpStatus : null,
          typeof h.avgLatencyMs === 'number' ? h.avgLatencyMs : null,
          typeof h.itemsCount === 'number' ? h.itemsCount : null,
          typeof h.checkedAt === 'string' ? h.checkedAt : null,
          String(h.note),
          String(h.url),
        ),
      );
      counts.health += 1;
    }
  }

  if (body.meta) {
    statements.push(
      c.env.DB.prepare(
        'INSERT OR REPLACE INTO meta (key, value_json, updated_at) VALUES (?, ?, ?)',
      ).bind('pipeline_meta', JSON.stringify(body.meta), new Date().toISOString()),
    );
  }

  if (statements.length === 0) {
    return c.json({ ok: false, error: 'No statements to ingest' }, 400);
  }

  await c.env.DB.batch(statements);
  return c.json({ ok: true, statementsExecuted: statements.length, counts });
});

app.get('/img/:key', async (c) => {
  const key = c.req.param('key');
  const sourceParam = c.req.query('url');

  const existing = await c.env.MEDIA.get(`img/${key}`);
  if (existing) {
    return new Response(existing.body, {
      headers: {
        'Content-Type': existing.httpMetadata?.contentType ?? 'image/webp',
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (!sourceParam) {
    return c.json({ ok: false, error: 'Image not cached and no url provided' }, 404);
  }

  const check = validatePublicHttpUrl(sourceParam);
  if (!check.valid || !check.normalized) {
    return c.json({ ok: false, error: check.reason ?? 'Blocked image URL' }, 400);
  }

  const upstream = await fetch(check.normalized, {
    redirect: 'manual',
    headers: { 'User-Agent': 'AI-Radar-Hub-Worker/2026.12' },
  });
  if (!upstream.ok) {
    return c.json({ ok: false, error: `Upstream HTTP ${upstream.status}` }, 502);
  }

  const contentType = upstream.headers.get('content-type') ?? '';
  if (!contentType.startsWith('image/')) {
    return c.json({ ok: false, error: 'Upstream response is not an image' }, 415);
  }

  const bytes = await upstream.arrayBuffer();
  if (bytes.byteLength > 5 * 1024 * 1024) {
    return c.json({ ok: false, error: 'Image exceeds 5MB limit' }, 413);
  }

  const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '') || (await sha256Hex(check.normalized)).slice(0, 16);
  await c.env.MEDIA.put(`img/${safeKey}`, bytes, { httpMetadata: { contentType } });

  return new Response(bytes, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

app.use('/api/admin/*', async (c, next) => {
  const verdict = await verifyCloudflareAccessJwt(c.req.raw, c.env);
  if (!verdict.ok) {
    return c.json({ ok: false, error: verdict.reason ?? 'Forbidden' }, verdict.status as 401 | 503);
  }
  await next();
});

app.get('/api/admin/status', async (c) => {
  const [modelsCount, healthRes] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) as cnt FROM models').first<{ cnt: number }>(),
    c.env.DB.prepare('SELECT status, COUNT(*) as cnt FROM source_health GROUP BY status').all(),
  ]);
  return c.json({
    ok: true,
    modelsCount: modelsCount?.cnt ?? 0,
    sourcesByStatus: healthRes.results,
  });
});

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

async function triggerGitHubDispatch(env: Env): Promise<void> {
  const repo = env.GITHUB_REPO?.trim();
  const token = env.GITHUB_DISPATCH_TOKEN?.trim();
  const workflow = env.GITHUB_WORKFLOW_FILE?.trim() || 'radar-sync.yml';
  const ref = env.GITHUB_REF?.trim() || 'main';
  if (!repo || !token) return;

  await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'AI-Radar-Hub-Cron/2026.12',
    },
    body: JSON.stringify({ ref }),
  });
}

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(triggerGitHubDispatch(env));
  },
};
