import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { FreeModelOffer } from '../../shared/schemas';
import {
  buildProviderDistribution,
  buildQualityContextScatterData,
  filterHarnesses,
  HARNESS_CATALOG,
  type HarnessStatus,
  type ScatterPoint,
} from '../../utils/comparateur';
import { isSafeHttpUrl } from '../../utils/radar';

interface ComparateurViewProps {
  offers: FreeModelOffer[];
  isLive: boolean;
}

export function ComparateurView({ offers, isLive }: ComparateurViewProps) {
  const [harnessStatus, setHarnessStatus] = useState<'all' | HarnessStatus>('all');
  const [harnessQuery, setHarnessQuery] = useState('');

  const scatter = useMemo(() => buildQualityContextScatterData(offers), [offers]);
  const distribution = useMemo(() => buildProviderDistribution(offers, 8), [offers]);
  const harnesses = useMemo(
    () => filterHarnesses(HARNESS_CATALOG, { status: harnessStatus, q: harnessQuery }),
    [harnessStatus, harnessQuery],
  );

  const noCardPrivate = useMemo(
    () => scatter.filter((p) => p.group === 'no_card_private'),
    [scatter],
  );
  const noCardOther = useMemo(
    () => scatter.filter((p) => p.group === 'no_card_other'),
    [scatter],
  );
  const otherAccess = useMemo(
    () => scatter.filter((p) => p.group === 'other_access'),
    [scatter],
  );

  const activeCount = HARNESS_CATALOG.filter((h) => h.status === 'actif').length;
  const archivedCount = HARNESS_CATALOG.length - activeCount;

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-5">
      <div className="border-b border-line pb-4">
        <p className={`text-xs ${isLive ? 'text-accent' : 'text-amber'}`}>
          {isLive
            ? 'Indice capacités composite calculé depuis les catalogues vérifiés'
            : 'Snapshot démo · indice capacités composite (non-benchmark)'}
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-ink">
          Comparateur visuel &amp; matrice des harnais IA (fin 2026)
        </h1>
      </div>

      {/* Dual interactive Recharts panels */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-lg border border-line bg-surface p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Capacités × Contexte (K tokens)
              </h2>
              <p className="text-xs text-ink-muted">
                Score composite (tools, vision, reasoning, compat, confidentialité, vérification).
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
                Sans CB privé
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-cyan" aria-hidden />
                Sans CB autre
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber" aria-hidden />
                Dépôt / essai
              </span>
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid stroke="var(--border-line)" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="contextK"
                  name="Contexte"
                  unit="K"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  stroke="var(--border-line)"
                />
                <YAxis
                  type="number"
                  dataKey="capabilityScore"
                  name="Indice"
                  domain={[0, 100]}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  stroke="var(--border-line)"
                />
                <ZAxis range={[48, 48]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: 'var(--border-line-strong)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const point = payload[0].payload as ScatterPoint;
                    return (
                      <div className="rounded-md border border-line-strong bg-surface-raised px-3 py-2 text-xs shadow-lg">
                        <p className="font-semibold text-ink">{point.name}</p>
                        <p className="text-ink-muted">{point.provider}</p>
                        <p className="mt-1 font-mono tabular-nums text-ink-secondary">
                          {point.contextK}K ctx · indice {point.capabilityScore}/100
                        </p>
                      </div>
                    );
                  }}
                />
                <Scatter name="Sans CB privé" data={noCardPrivate} fill="var(--accent-emerald)" />
                <Scatter name="Sans CB autre" data={noCardOther} fill="var(--signal-cyan)" />
                <Scatter name="Autre accès" data={otherAccess} fill="var(--signal-amber)" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-lg border border-line bg-surface p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Répartition par fournisseur</h2>
            <p className="text-xs text-ink-muted">
              Top 8 catalogues : offres sans CB vs autres conditions.
            </p>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={distribution}
                layout="vertical"
                margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
              >
                <CartesianGrid stroke="var(--border-line)" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  stroke="var(--border-line)"
                />
                <YAxis
                  type="category"
                  dataKey="provider"
                  width={108}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  stroke="var(--border-line)"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface-raised)',
                    borderColor: 'var(--border-line-strong)',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: 'var(--text-ink)',
                  }}
                />
                <Bar dataKey="noCard" name="Sans CB" stackId="a" fill="var(--accent-emerald)" />
                <Bar dataKey="other" name="Autres accès" stackId="a" fill="var(--signal-amber)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Harness Matrix */}
      <section className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Matrice des harnais IA ({activeCount} actifs · {archivedCount} archivés/stagnants)
            </h2>
            <p className="text-xs text-ink-muted">
              État documenté fin 2026 : OpenCode, Pi, Zoo Code vs Roo Code archivé, Continue figé, Gemini CLI restreint.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" aria-hidden />
              <input
                type="search"
                value={harnessQuery}
                onChange={(e) => setHarnessQuery(e.target.value)}
                placeholder="Filtrer harnais…"
                aria-label="Filtrer les harnais IA"
                className="h-9 rounded-md border border-line bg-surface pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div className="flex gap-1" role="group" aria-label="Filtrer par statut harnais">
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'actif', label: 'Actifs' },
                  { id: 'archive', label: 'Archivés' },
                  { id: 'stagnant', label: 'Stagnants' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={harnessStatus === tab.id}
                  onClick={() => setHarnessStatus(tab.id)}
                  className={`h-9 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    harnessStatus === tab.id
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-surface-raised text-xs text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Harnais</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Statut</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
                <th scope="col" className="px-4 py-2.5 font-medium hidden md:table-cell">Protocole</th>
                <th scope="col" className="px-4 py-2.5 font-medium hidden lg:table-cell">Licence</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Observation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {harnesses.map((row) => (
                <tr key={row.id} className="hover:bg-surface-hover/50">
                  <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">
                    {isSafeHttpUrl(row.referenceUrl) ? (
                      <a
                        href={row.referenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-accent"
                      >
                        <span>{row.name}</span>
                        <ArrowUpRight className="h-3 w-3 opacity-50" aria-hidden />
                      </a>
                    ) : (
                      row.name
                    )}
                  </td>
                  <td
                    className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${
                      row.status === 'actif'
                        ? 'text-accent'
                        : row.status === 'archive'
                          ? 'text-coral'
                          : 'text-amber'
                    }`}
                  >
                    {row.statusLabel}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary whitespace-nowrap">
                    {row.interfaceType}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-secondary hidden md:table-cell whitespace-nowrap">
                    {row.protocol}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-muted hidden lg:table-cell whitespace-nowrap">
                    {row.licence}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary min-w-[220px]">
                    {row.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {harnesses.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-ink-muted">
              Aucun harnais ne correspond à ce filtre.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
