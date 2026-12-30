import { useRef, useState } from 'react';
import { Download, ShieldAlert, Upload } from 'lucide-react';
import { loadNewsPreferences, saveNewsPreferences } from '../../utils/actus';
import {
  buildPreferencesExportPayload,
  CLOUDFLARE_FREE_LIMITS,
  parseAndValidatePreferencesImport,
} from '../../utils/statut';

interface StatutComplianceTabProps {
  theme: 'dark' | 'light';
  onApplyTheme: (theme: 'dark' | 'light') => void;
  onNotify: (message: string) => void;
}

export function StatutComplianceTab({
  theme,
  onApplyTheme,
  onNotify,
}: StatutComplianceTabProps) {
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportPrefs = () => {
    const payload = buildPreferencesExportPayload({
      theme,
      newsPreferences: loadNewsPreferences(),
      gratuitsFiltersQuery: typeof window !== 'undefined' ? window.location.search : '',
    });
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ai-radar-preferences.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Préférences exportées (JSON)');
  };

  const applyImportRaw = (raw: string) => {
    const res = parseAndValidatePreferencesImport(raw);
    if (!res.ok) {
      setImportFeedback({ ok: false, message: res.error });
      return;
    }
    saveNewsPreferences(res.data.newsPreferences);
    if (res.data.theme !== theme) {
      onApplyTheme(res.data.theme);
    }
    setImportFeedback({
      ok: true,
      message: `Import validé : thème ${res.data.theme === 'dark' ? 'Obsidian' : 'Paper'}, ${res.data.newsPreferences.favoriteIds.length} favori(s), ${res.data.newsPreferences.readIds.length} lu(s).`,
    });
    onNotify('Préférences importées');
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 512_000) {
      setImportFeedback({ ok: false, message: 'Fichier trop volumineux (max 500 Ko).' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
      applyImportRaw(content);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-line bg-surface overflow-x-auto">
        <div className="border-b border-line bg-surface-raised px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">
            Budget estimatif Cloudflare (Mode 2 — 0 € permanent)
          </h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">Ressource</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Palier gratuit</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Usage estimé</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Coût</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {CLOUDFLARE_FREE_LIMITS.map((row) => (
              <tr key={row.resource}>
                <td className="px-4 py-2.5 font-medium text-ink">{row.resource}</td>
                <td className="px-4 py-2.5 font-mono tabular-nums text-ink-secondary">{row.freeTier}</td>
                <td className="px-4 py-2.5 font-mono tabular-nums text-ink-muted">{row.estimatedUsage}</td>
                <td className="px-4 py-2.5 font-mono tabular-nums font-semibold text-accent">{row.cost}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-line bg-surface p-5 space-y-2 text-xs leading-relaxed text-ink-secondary">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldAlert className="h-4 w-4 text-amber shrink-0" aria-hidden />
          <span>Transparence résidence des données &amp; EEE (Gemini Free Tier)</span>
        </h2>
        <p>
          Le résumé optionnel <code className="font-mono text-ink">POST /api/ai/summarize</code> appelle l’API Gemini côté serveur uniquement (aucune clé exposée au navigateur). En palier gratuit, l’inférence opère sur des régions US/global et doit être réservée à un usage personnel ou de développement. Pour un déploiement public européen (EEE/CH/UK), appuyez-vous sur le cache déterministe <code className="font-mono text-ink">public/data/*.json</code> ou sur Cloudflare Workers AI en Mode 2.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-surface p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Export / Import des préférences (validé Zod)
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Sauvegardez thème, articles lus, favoris et masqués depuis votre stockage local sans compte.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportPrefs}
              className="flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-semibold text-accent-ink hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              <span>Exporter JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface-raised px-3 text-xs font-medium text-ink hover:border-line-strong"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden />
              <span>Importer un fichier</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="prefs-import-area" className="block text-xs text-ink-muted">
            Ou collez un export JSON conforme au schéma <code className="font-mono">2026.12</code> :
          </label>
          <textarea
            id="prefs-import-area"
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"schemaVersion":"2026.12","exportedAt":"2026-12-30T10:00:00.000Z","theme":"dark","newsPreferences":{"readIds":[],"favoriteIds":[],"hiddenIds":[]}}'
            className="w-full rounded-md border border-line bg-surface-raised p-3 font-mono text-xs text-ink placeholder:text-ink-muted"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => applyImportRaw(importText)}
              className="h-8 rounded-md border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-line-strong"
            >
              Valider et appliquer
            </button>
            {importFeedback && (
              <p className={`text-xs ${importFeedback.ok ? 'text-accent' : 'text-coral'}`}>
                {importFeedback.message}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
