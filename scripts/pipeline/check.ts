import fs from 'node:fs/promises';
import path from 'node:path';
import {
  AlertsFileSchema,
  ChangelogFileSchema,
  HealthFileSchema,
  ModelsFileSchema,
  NewsFileSchema,
  PipelineMetaSchema,
  ProvidersFileSchema,
} from '../../src/shared/schemas';

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');

const FILE_CHECKS = [
  { name: 'models.json', schema: ModelsFileSchema },
  { name: 'providers.json', schema: ProvidersFileSchema },
  { name: 'news.json', schema: NewsFileSchema },
  { name: 'changelog.json', schema: ChangelogFileSchema },
  { name: 'alerts.json', schema: AlertsFileSchema },
  { name: 'health.json', schema: HealthFileSchema },
  { name: 'meta.json', schema: PipelineMetaSchema },
] as const;

async function main() {
  let ok = true;
  for (const check of FILE_CHECKS) {
    const filePath = path.join(DATA_DIR, check.name);
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const json = JSON.parse(raw);
      const parsed = check.schema.safeParse(json);
      if (!parsed.success) {
        ok = false;
        console.error(`FAIL ${check.name}:`, parsed.error.issues.slice(0, 3));
      } else {
        const count = Array.isArray(parsed.data) ? parsed.data.length : 1;
        console.log(`OK   ${check.name} (${count})`);
      }
    } catch (error) {
      ok = false;
      console.error(`FAIL ${check.name}:`, error instanceof Error ? error.message : error);
    }
  }
  if (!ok) {
    process.exit(1);
  }
}

main();
