import fs from 'node:fs/promises';
import path from 'node:path';
import type { ChangelogEvent, FreeModelOffer } from '../../src/shared/schemas';
import { runRadarPipeline } from './orchestrator';
import { loadTranslationsCache, saveTranslationsCache } from './translate';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'data');
const TRANSLATIONS_CACHE_PATH = path.join(OUT_DIR, 'translations-cache.json');
const SOURCES_LOG_PATH = path.resolve(process.cwd(), '.agent', 'SOURCES_VERIFIED.json');

async function readJsonIfExists<T>(filePath: string): Promise<T | undefined> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

async function main() {
  const previousModels = await readJsonIfExists<FreeModelOffer[]>(
    path.join(OUT_DIR, 'models.json'),
  );
  const previousChangelog = await readJsonIfExists<ChangelogEvent[]>(
    path.join(OUT_DIR, 'changelog.json'),
  );
  const translationsCache = await loadTranslationsCache(TRANSLATIONS_CACHE_PATH);

  const bundle = await runRadarPipeline({
    env: process.env,
    previousModels,
    previousChangelog,
    translationsCache,
    concurrency: 6,
  });

  await fs.mkdir(OUT_DIR, { recursive: true });
  await Promise.all([
    fs.writeFile(
      path.join(OUT_DIR, 'models.json'),
      `${JSON.stringify(bundle.models, null, 2)}\n`,
      'utf-8',
    ),
    fs.writeFile(
      path.join(OUT_DIR, 'providers.json'),
      `${JSON.stringify(bundle.providers, null, 2)}\n`,
      'utf-8',
    ),
    fs.writeFile(
      path.join(OUT_DIR, 'news.json'),
      `${JSON.stringify(bundle.news, null, 2)}\n`,
      'utf-8',
    ),
    fs.writeFile(
      path.join(OUT_DIR, 'changelog.json'),
      `${JSON.stringify(bundle.changelog, null, 2)}\n`,
      'utf-8',
    ),
    fs.writeFile(
      path.join(OUT_DIR, 'alerts.json'),
      `${JSON.stringify(bundle.alerts, null, 2)}\n`,
      'utf-8',
    ),
    fs.writeFile(
      path.join(OUT_DIR, 'health.json'),
      `${JSON.stringify(bundle.health, null, 2)}\n`,
      'utf-8',
    ),
    fs.writeFile(
      path.join(OUT_DIR, 'meta.json'),
      `${JSON.stringify(bundle.meta, null, 2)}\n`,
      'utf-8',
    ),
    saveTranslationsCache(TRANSLATIONS_CACHE_PATH, bundle.translationsCache),
  ]);

  const sourcesReport = {
    checked_at: bundle.meta.generatedAt,
    snapshot_mode: bundle.meta.snapshotMode,
    verified_sources_count: bundle.meta.verifiedSourcesCount,
    total_sources_count: bundle.meta.totalSourcesCount,
    sources: bundle.health
      .filter((s) => s.tier !== 'blacklist')
      .map((s) => ({
        id: s.id,
        name: s.name,
        tier: s.tier,
        url: s.url,
        status: s.status,
        http_status: s.lastHttpStatus,
        latency_ms: s.avgLatencyMs,
        items_count: s.itemsCount,
        note: s.note,
      })),
    blacklisted_late_2026: bundle.health
      .filter((s) => s.tier === 'blacklist')
      .map((s) => ({ target: s.name, reason: s.note })),
  };

  await fs.mkdir(path.dirname(SOURCES_LOG_PATH), { recursive: true });
  await fs.writeFile(
    SOURCES_LOG_PATH,
    `${JSON.stringify(sourcesReport, null, 2)}\n`,
    'utf-8',
  );

  console.log(
    JSON.stringify({
      snapshotMode: bundle.meta.snapshotMode,
      verifiedSourcesCount: bundle.meta.verifiedSourcesCount,
      models: bundle.meta.modelsCount,
      noCardModels: bundle.meta.noCardModelsCount,
      providers: bundle.meta.providersCount,
      news: bundle.meta.newsCount,
      changelog: bundle.meta.changelogCount,
      alerts: bundle.meta.alertsCount,
      translations: bundle.translationStats,
    }, null, 2),
  );
}

main().catch((err) => {
  console.error('pipeline:sync failed:', err);
  process.exit(1);
});
