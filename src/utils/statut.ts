import { z } from 'zod';
import type { NewsPreferences } from './actus.ts';

export interface BudgetQuotaItem {
  resource: string;
  freeTier: string;
  estimatedUsage: string;
  cost: string;
}

export const CLOUDFLARE_FREE_LIMITS: BudgetQuotaItem[] = [
  { resource: 'Workers (requêtes)', freeTier: '100 000 req / jour', estimatedUsage: '< 5 000 req / jour', cost: '0 €' },
  { resource: 'Workers Static Assets', freeTier: 'Illimité (static)', estimatedUsage: '~1,2 Mo bundle', cost: '0 €' },
  { resource: 'D1 SQLite (lectures)', freeTier: '5 M lignes / jour', estimatedUsage: '< 100 K lignes / jour', cost: '0 €' },
  { resource: 'D1 SQLite (écritures)', freeTier: '100 000 lignes / jour', estimatedUsage: '< 2 000 (batch)', cost: '0 €' },
  { resource: 'R2 Object Storage', freeTier: '10 Go / mois', estimatedUsage: '< 150 Mo snapshots', cost: '0 €' },
  { resource: 'Workers AI (optionnel)', freeTier: '10 000 Neurons / jour', estimatedUsage: 'Cache-first (< 2 K)', cost: '0 €' },
];

export const UserPreferencesExportSchema = z
  .object({
    schemaVersion: z.literal('2026.12'),
    exportedAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Date ISO invalide'),
    theme: z.enum(['dark', 'light']),
    newsPreferences: z
      .object({
        readIds: z.array(z.string().max(200)).max(2000),
        favoriteIds: z.array(z.string().max(200)).max(2000),
        hiddenIds: z.array(z.string().max(200)).max(2000),
      })
      .strict(),
    gratuitsFiltersQuery: z.string().max(500).optional(),
  })
  .strict();

export type UserPreferencesExport = z.infer<typeof UserPreferencesExportSchema>;

export function buildPreferencesExportPayload(params: {
  theme: 'dark' | 'light';
  newsPreferences: NewsPreferences;
  gratuitsFiltersQuery?: string;
}): UserPreferencesExport {
  return UserPreferencesExportSchema.parse({
    schemaVersion: '2026.12',
    exportedAt: new Date().toISOString(),
    theme: params.theme,
    newsPreferences: params.newsPreferences,
    ...(params.gratuitsFiltersQuery ? { gratuitsFiltersQuery: params.gratuitsFiltersQuery } : {}),
  });
}

export function parseAndValidatePreferencesImport(
  rawJson: string,
): { ok: true; data: UserPreferencesExport } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'JSON invalide ou mal formé.' };
  }
  const result = UserPreferencesExportSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      error: `Schéma invalide : ${result.error.issues[0]?.message ?? 'champs non reconnus'}`,
    };
  }
  return { ok: true, data: result.data };
}
