import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import type { RadarSnapshot } from '../../shared/schemas';
import { formatShortDateFr } from '../../utils/radar';
import { StatutComplianceTab } from './StatutComplianceTab';

type StatutTab = 'health' | 'compliance' | 'admin';

interface StatutViewProps {
  snapshot: RadarSnapshot;
  theme: 'dark' | 'light';
  onApplyTheme: (theme: 'dark' | 'light') => void;
  onNotify: (message: string) => void;
}

const EXCLUDED_SOURCES = [
  { name: 'Reddit API (scraping / RSS)', reason: 'Blocage 403/429 serveur et politique API payante sans OAuth approuvé.' },
  { name: 'X / Twitter & instances Nitter', reason: 'API officielle payante et instances Nitter instables/bloquées.' },
  { name: 'Transcriptions YouTube cloud', reason: 'IP cloud régulièrement limitées (métadonnées RSS uniquement suivies).' },
];

export function StatutView({ snapshot, theme, onApplyTheme, onNotify }: StatutViewProps) {
  const [tab, setTab] = useState<StatutTab>('health');
  const [adminCheckState, setAdminCheckState] = useState<'idle' | 'checking' | 'locked' | 'open'>('idle');
  const [adminDetail, setAdminDetail] = useState<string>('');

  const counts = useMemo(() => {
    let ok = 0;
    let degraded = 0;
    let skipped = 0;
    let blacklisted = 0;
    for (const s of snapshot.sources) {
      if (s.status === 'ok') ok += 1;
      else if (s.status === 'degraded') degraded += 1;
      else if (s.status === 'blacklisted') blacklisted += 1;
      else skipped += 1;
    }
    return { ok, degraded, skipped, blacklisted };
  }, [snapshot.sources]);

  const handleCheckAdminSession = async () => {
    setAdminCheckState('checking');
    setAdminDetail('');
    try {
      const res = await fetch('/api/admin/status', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        setAdminCheckState('open');
        setAdminDetail('Session Cloudflare Access vérifiée côté serveur.');
      } else {
        setAdminCheckState('locked');
        setAdminDetail(
          res.status === 404
            ? 'Mode 1 local/Express actif : la route /api/admin/status est réservée au Mode 2 Cloudflare Workers protégé par Access.'
            : `Accès refusé (HTTP ${res.status}) : JWT Cloudflare Access absent ou invalide.`,
        );
      }
    } catch {
      setAdminCheckState('locked');
      setAdminDetail('Mode hors-ligne ou statique : aucune session administrateur active.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6">
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-ink-muted">Mode actuel : {snapshot.runtimeModeLabel}</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">
            Statut des sources &amp; conformité
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Santé HTTP du pipeline, sources exclues, budget Cloudflare 0 € et import/export de préférences locales.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Sections statut"
          className="flex flex-wrap sm:flex-nowrap shrink-0 gap-1 rounded-lg border border-line bg-surface p-1 self-start sm:self-end"
        >
          {(
            [
              { id: 'health', label: 'Santé & Sources' },
              { id: 'compliance', label: 'Conformité' },
              { id: 'admin', label: 'Admin' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-accent text-accent-ink'
                  : 'text-ink-secondary hover:bg-surface-raised hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'health' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-xs text-ink-muted">Actives (HTTP 200)</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-accent">{counts.ok}</p>
            </div>
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-xs text-ink-muted">Dégradées</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber">{counts.degraded}</p>
            </div>
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-xs text-ink-muted">Désactivées (clé/env)</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink-secondary">{counts.skipped}</p>
            </div>
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-xs text-ink-muted">Liste noire</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-coral">{counts.blacklisted}</p>
            </div>
          </div>

          <div className="rounded-lg border border-line bg-surface overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface-raised text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Source</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Statut</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Latence</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Items</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Vérifiée</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {snapshot.sources.map((source) => (
                  <tr key={source.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{source.name}</p>
                      <p className="mt-0.5 text-ink-muted">{source.note}</p>
                    </td>
                    <td
                      className={`px-4 py-3 font-mono tabular-nums whitespace-nowrap ${
                        source.status === 'ok'
                          ? 'text-accent'
                          : source.status === 'blacklisted'
                            ? 'text-coral'
                            : source.status === 'degraded'
                              ? 'text-amber'
                              : 'text-ink-muted'
                      }`}
                    >
                      {source.status === 'ok'
                        ? `HTTP ${source.lastHttpStatus ?? 200}`
                        : source.status === 'blacklisted'
                          ? `Bloqué (${source.lastHttpStatus ?? 'ERR'})`
                          : source.status === 'degraded'
                            ? `Dégradé (${source.lastHttpStatus ?? '?'})`
                            : 'Désactivé'}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-ink-secondary whitespace-nowrap">
                      {source.avgLatencyMs != null ? `${source.avgLatencyMs} ms` : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-ink-secondary whitespace-nowrap">
                      {source.itemsCount ?? 0}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-ink-muted whitespace-nowrap">
                      {source.checkedAt ? formatShortDateFr(source.checkedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-lg border border-line bg-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold text-ink">
              Sources volontairement exclues (fin 2026)
            </h2>
            <div className="grid gap-3 md:grid-cols-3">
              {EXCLUDED_SOURCES.map((ex) => (
                <div key={ex.name} className="rounded-md border border-line bg-surface-raised p-3.5">
                  <p className="text-xs font-semibold text-ink">{ex.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{ex.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'compliance' && (
        <StatutComplianceTab
          theme={theme}
          onApplyTheme={onApplyTheme}
          onNotify={onNotify}
        />
      )}

      {tab === 'admin' && (
        <div className="rounded-lg border border-line bg-surface p-6 max-w-2xl space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface-raised text-amber shrink-0">
              <Lock className="h-5 w-5" aria-hidden />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink">
                Panneau administrateur verrouillé (fail-closed)
              </h2>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Les routes <code className="font-mono text-ink">/api/admin/*</code> sont exclusivement disponibles en Mode 2 Cloudflare Workers et exigent un jeton JWT <code className="font-mono text-ink">Cf-Access-Jwt-Assertion</code> vérifié côté serveur via JWKS. En son absence, l’accès reste bloqué.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={adminCheckState === 'checking'}
              onClick={handleCheckAdminSession}
              className="h-9 rounded-md border border-line bg-surface-raised px-3.5 text-xs font-medium text-ink hover:border-line-strong disabled:opacity-60"
            >
              {adminCheckState === 'checking' ? 'Vérification…' : 'Vérifier la session Admin'}
            </button>
            <span className="font-mono text-xs text-ink-muted">
              GET /api/admin/status
            </span>
          </div>

          {adminDetail && (
            <div
              className={`rounded-md border px-3.5 py-2.5 text-xs ${
                adminCheckState === 'open'
                  ? 'border-accent/40 bg-accent/10 text-accent'
                  : 'border-line bg-surface-raised text-ink-secondary'
              }`}
            >
              {adminDetail}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
