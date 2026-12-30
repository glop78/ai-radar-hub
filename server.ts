import 'dotenv/config';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { runRadarPipeline } from './scripts/pipeline/orchestrator.ts';
import {
  GeminiSummarizerService,
  IngestPayloadSchema,
  RadarStore,
  buildFreeModelsRouterPayload,
  buildOverviewPayload,
  buildRssXml,
  computeEtag,
  filterModels,
  filterNews,
  matchesIfNoneMatch,
  verifyBearerToken,
} from './server/radarService.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const REFRESH_COOLDOWN_MS = 60_000;

const store = new RadarStore({ ttlMs: 5 * 60 * 1000 });
const summarizer = new GeminiSummarizerService();

let lastRefreshAttemptMs = 0;
let refreshInFlight = false;

function sendWithEtag(
  req: Request,
  res: Response,
  payload: unknown,
  options: { cacheControl?: string; contentType?: string } = {},
): void {
  const isString = typeof payload === 'string';
  const body = isString ? payload : JSON.stringify(payload);
  const etag = computeEtag(body);

  res.setHeader('ETag', etag);
  res.setHeader(
    'Cache-Control',
    options.cacheControl ?? 'public, max-age=60, stale-while-revalidate=300',
  );
  res.setHeader(
    'Content-Type',
    options.contentType ?? (isString ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8'),
  );

  if (matchesIfNoneMatch(req.headers['if-none-match'], etag)) {
    res.status(304).end();
    return;
  }

  res.status(200).send(body);
}

function getQueryString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  return undefined;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline HTTP security headers (no unsafe-eval).
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        IS_PROD
          ? "script-src 'self'"
          : "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: https:",
        IS_PROD ? "connect-src 'self' https:" : "connect-src 'self' https: ws: wss:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; '),
    );
    next();
  });

  app.get('/api/health', async (req: Request, res: Response) => {
    const state = await store.getState();
    const summarizerStatus = summarizer.getStatus();
    sendWithEtag(
      req,
      res,
      {
        status: 'ok',
        mode: 'mode_1_express',
        snapshotMode: state.bundle.meta.snapshotMode,
        cacheOrigin: state.origin,
        generatedAt: state.bundle.meta.generatedAt,
        referenceDate: state.bundle.meta.referenceDate,
        verifiedSourcesCount: state.bundle.meta.verifiedSourcesCount,
        totalSourcesCount: state.bundle.meta.totalSourcesCount,
        modelsCount: state.bundle.models.length,
        newsCount: state.bundle.news.length,
        alertsCount: state.bundle.alerts.length,
        aiSummarize: summarizerStatus,
        ingestConfigured: Boolean(process.env.RADAR_INGEST_TOKEN?.trim()),
      },
      { cacheControl: 'no-cache' },
    );
  });

  app.get('/api/overview', async (req: Request, res: Response) => {
    const state = await store.getState();
    sendWithEtag(req, res, buildOverviewPayload(state.bundle, state.origin));
  });

  app.get('/api/providers', async (req: Request, res: Response) => {
    const state = await store.getState();
    const q = getQueryString(req.query.q)?.trim().toLowerCase();
    const items = q
      ? state.bundle.providers.filter((p) => p.name.toLowerCase().includes(q))
      : state.bundle.providers;
    sendWithEtag(req, res, items);
  });

  app.get('/api/models', async (req: Request, res: Response) => {
    const state = await store.getState();
    const items = filterModels(state.bundle.models, {
      q: getQueryString(req.query.q),
      provider: getQueryString(req.query.provider),
      card: getQueryString(req.query.card),
      policy: getQueryString(req.query.policy),
      tools: getQueryString(req.query.tools),
      vision: getQueryString(req.query.vision),
    });
    sendWithEtag(req, res, items);
  });

  app.get('/api/news', async (req: Request, res: Response) => {
    const state = await store.getState();
    const items = filterNews(state.bundle.news, {
      q: getQueryString(req.query.q),
      tag: getQueryString(req.query.tag),
      source: getQueryString(req.query.source),
    });
    sendWithEtag(req, res, items);
  });

  app.get('/api/changelog', async (req: Request, res: Response) => {
    const state = await store.getState();
    const kind = getQueryString(req.query.kind)?.trim().toLowerCase();
    const items = kind
      ? state.bundle.changelog.filter((ev) => ev.kind === kind)
      : state.bundle.changelog;
    sendWithEtag(req, res, items);
  });

  app.get('/api/alerts', async (req: Request, res: Response) => {
    const state = await store.getState();
    const severity = getQueryString(req.query.severity)?.trim().toLowerCase();
    const items = severity
      ? state.bundle.alerts.filter((a) => a.severity === severity)
      : state.bundle.alerts;
    sendWithEtag(req, res, items);
  });

  app.get('/api/free-models.json', async (req: Request, res: Response) => {
    const state = await store.getState();
    const payload = buildFreeModelsRouterPayload(state.bundle.models, state.bundle.meta);
    sendWithEtag(req, res, payload, {
      cacheControl: 'public, max-age=120, stale-while-revalidate=600',
    });
  });

  app.get('/rss.xml', async (req: Request, res: Response) => {
    const state = await store.getState();
    const tag = getQueryString(req.query.tag);
    const proto = req.protocol === 'https' ? 'https' : 'http';
    const host = req.get('host') || `localhost:${PORT}`;
    const baseUrl = process.env.APP_URL?.trim() || `${proto}://${host}`;
    const xml = buildRssXml(state.bundle.news, {
      tag,
      baseUrl,
      generatedAt: state.bundle.meta.generatedAt,
    });
    sendWithEtag(req, res, xml, {
      contentType: 'application/rss+xml; charset=utf-8',
      cacheControl: 'public, max-age=180, stale-while-revalidate=600',
    });
  });

  app.post('/api/ingest', express.json({ limit: '4mb' }), async (req: Request, res: Response) => {
    const authStatus = verifyBearerToken(
      req.headers.authorization,
      process.env.RADAR_INGEST_TOKEN,
    );

    if (authStatus === 'missing_config') {
      res.status(503).json({
        ok: false,
        error: 'Ingestion désactivée : RADAR_INGEST_TOKEN non configuré côté serveur.',
      });
      return;
    }

    if (authStatus === 'invalid') {
      res.status(401).json({
        ok: false,
        error: 'Jeton Bearer invalide ou absent.',
      });
      return;
    }

    const parsed = IngestPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: 'Schéma de données invalide.',
        issues: parsed.error.issues.slice(0, 10),
      });
      return;
    }

    const persistToDisk = process.env.RADAR_PERSIST_INGEST === '1';
    const nextState = await store.applyIngest(parsed.data, persistToDisk);
    res.status(200).json({
      ok: true,
      origin: nextState.origin,
      generatedAt: nextState.bundle.meta.generatedAt,
      counts: {
        models: nextState.bundle.models.length,
        providers: nextState.bundle.providers.length,
        news: nextState.bundle.news.length,
        changelog: nextState.bundle.changelog.length,
        alerts: nextState.bundle.alerts.length,
      },
    });
  });

  app.post('/api/refresh', express.json({ limit: '16kb' }), async (req: Request, res: Response) => {
    const configuredToken = process.env.RADAR_INGEST_TOKEN?.trim();
    if (configuredToken) {
      const authStatus = verifyBearerToken(req.headers.authorization, configuredToken);
      if (authStatus !== 'ok') {
        res.status(401).json({ ok: false, error: 'Jeton Bearer requis pour forcer la collecte.' });
        return;
      }
    } else {
      const elapsed = Date.now() - lastRefreshAttemptMs;
      if (elapsed < REFRESH_COOLDOWN_MS) {
        const retryAfterSec = Math.ceil((REFRESH_COOLDOWN_MS - elapsed) / 1000);
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          ok: false,
          error: `Collecte limitée : réessayez dans ${retryAfterSec}s.`,
        });
        return;
      }
    }

    if (refreshInFlight) {
      res.status(409).json({ ok: false, error: 'Une collecte est déjà en cours.' });
      return;
    }

    refreshInFlight = true;
    lastRefreshAttemptMs = Date.now();
    try {
      const previous = (await store.getState()).bundle;
      const freshBundle = await runRadarPipeline({
        env: process.env,
        previousModels: previous.models,
        previousChangelog: previous.changelog,
      });

      const persistToDisk = process.env.RADAR_PERSIST_INGEST !== '0';
      if (persistToDisk) {
        await store.writeBundleToDisk(freshBundle);
      }
      store.setBundle(freshBundle, freshBundle.meta.snapshotMode === 'live_cache' ? 'disk_verified' : 'disk_demo');

      res.status(200).json({
        ok: true,
        meta: freshBundle.meta,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Échec temporaire de la collecte live.' });
    } finally {
      refreshInFlight = false;
    }
  });

  app.post('/api/ai/summarize', express.json({ limit: '32kb' }), async (req: Request, res: Response) => {
    const result = await summarizer.summarize(req.body, process.env);
    res.status(result.status).json(result);
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'Route API introuvable.' });
  });

  // Safe JSON body parse error handler
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err.type === 'entity.too.large') {
      res.status(413).json({ ok: false, error: 'Corps de requête trop volumineux.' });
      return;
    }
    if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
      res.status(400).json({ ok: false, error: 'JSON mal formé.' });
      return;
    }
    next(err);
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '1h', index: false }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Radar Hub Mode 1 listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

// Only bind port when executed directly (never when imported by tests).
const isMain =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isMain) {
  startServer().catch((err) => {
    console.error('Failed to start AI Radar Hub server:', err);
    process.exit(1);
  });
}
