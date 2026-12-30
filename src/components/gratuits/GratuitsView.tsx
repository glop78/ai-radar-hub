import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Scale } from 'lucide-react';
import type { FreeModelOffer } from '../../shared/schemas';
import {
  DEFAULT_GRATUITS_FILTERS,
  filterAndSortOffers,
  parseGratuitsFiltersFromSearch,
  serializeGratuitsFiltersToSearch,
  toggleCompareSelection,
  type GratuitsFilters,
  type GratuitsSortKey,
} from '../../utils/gratuits';
import {
  CARD_REQUIREMENT_LABEL,
  DATA_POLICY_LABEL,
  EEA_STATUS_LABEL,
  formatContextWindow,
  VERIFICATION_TIER_LABEL,
} from '../../utils/radar';
import { CompareDrawer } from './CompareDrawer';
import { GratuitsFiltersBar } from './GratuitsFiltersBar';
import { OfferDetailDrawer } from './OfferDetailDrawer';

interface GratuitsViewProps {
  offers: FreeModelOffer[];
  isLive: boolean;
  onNotify: (message: string) => void;
}

export function GratuitsView({ offers, isLive, onNotify }: GratuitsViewProps) {
  const [filters, setFilters] = useState<GratuitsFilters>(() =>
    typeof window !== 'undefined'
      ? parseGratuitsFiltersFromSearch(window.location.search)
      : DEFAULT_GRATUITS_FILTERS,
  );
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const filtered = useMemo(() => filterAndSortOffers(offers, filters), [offers, filters]);
  const selectedOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) ?? null,
    [offers, selectedOfferId],
  );
  const compareOffers = useMemo(
    () => compareIds.map((id) => offers.find((o) => o.id === id)).filter((o): o is FreeModelOffer => Boolean(o)),
    [compareIds, offers],
  );

  // Persist active multi-facet filters in URL query string (preserving hash route).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = serializeGratuitsFiltersToSearch(filters);
    const nextUrl = `${window.location.pathname}${qs}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [filters]);

  // Keyboard navigation inside M2 list: j/k to move, Enter to open detail drawer.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;
      if (typing || selectedOfferId || compareOpen || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === 'j') {
        event.preventDefault();
        setFocusedIndex((prev) => (filtered.length === 0 ? -1 : Math.min(prev + 1, filtered.length - 1)));
      } else if (event.key === 'k') {
        event.preventDefault();
        setFocusedIndex((prev) => (filtered.length === 0 ? -1 : Math.max(prev - 1, 0)));
      } else if (event.key === 'Enter' && focusedIndex >= 0 && filtered[focusedIndex]) {
        event.preventDefault();
        setSelectedOfferId(filtered[focusedIndex].id);
      } else if (event.key === 'f' && focusedIndex >= 0 && filtered[focusedIndex]) {
        event.preventDefault();
        handleToggleCompare(filtered[focusedIndex].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const patchFilters = (patch: Partial<GratuitsFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setFocusedIndex(-1);
  };

  const handleSort = (key: GratuitsSortKey) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: key,
      sortDir: prev.sortBy === key && prev.sortDir === 'desc' ? 'asc' : 'desc',
    }));
  };

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => {
      const next = toggleCompareSelection(prev, id, 4);
      if (next.length === prev.length && !prev.includes(id)) {
        onNotify('Comparateur limité à 4 modèles');
      }
      return next;
    });
  };

  const renderSortIcon = (key: GratuitsSortKey) => {
    if (filters.sortBy !== key) {
      return <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden />;
    }
    return filters.sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-accent" aria-hidden />
    ) : (
      <ArrowDown className="h-3 w-3 text-accent" aria-hidden />
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-4">
      <div className="flex flex-col gap-2 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={`text-xs ${isLive ? 'text-accent' : 'text-amber'}`}>
            {isLive
              ? `Collecte vérifiée · filtres synchronisés dans l’URL`
              : 'Snapshot démo (hors-ligne) · filtres synchronisés dans l’URL'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">
            Explorateur des APIs LLM gratuites
          </h1>
        </div>
        <p className="text-xs text-ink-muted tabular-nums">
          Raccourcis : j/k naviguer · Enter détails · f comparer
        </p>
      </div>

      <GratuitsFiltersBar
        filters={filters}
        totalCount={offers.length}
        filteredCount={filtered.length}
        compareCount={compareIds.length}
        onChange={patchFilters}
        onReset={() => setFilters(DEFAULT_GRATUITS_FILTERS)}
        onOpenCompare={() => setCompareOpen(true)}
      />

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface px-4 py-12 text-center space-y-2">
          <p className="text-sm font-medium text-ink">Aucune offre ne correspond à ces critères</p>
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_GRATUITS_FILTERS)}
            className="text-xs font-medium text-accent hover:underline"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : filters.view === 'table' ? (
        <div className="rounded-lg border border-line bg-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-surface-raised text-xs text-ink-muted">
              <tr>
                <th scope="col" className="w-10 px-3 py-2.5">
                  <span className="sr-only">Comparer</span>
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('provider')}
                    className="inline-flex items-center gap-1 hover:text-ink"
                  >
                    <span>Fournisseur &amp; Modèle</span>
                    {renderSortIcon('provider')}
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('context')}
                    className="inline-flex items-center gap-1 hover:text-ink"
                  >
                    <span>Contexte</span>
                    {renderSortIcon('context')}
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('card')}
                    className="inline-flex items-center gap-1 hover:text-ink"
                  >
                    <span>Accès</span>
                    {renderSortIcon('card')}
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('policy')}
                    className="inline-flex items-center gap-1 hover:text-ink"
                  >
                    <span>Données</span>
                    {renderSortIcon('policy')}
                  </button>
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium hidden md:table-cell">EEE</th>
                <th scope="col" className="px-3 py-2.5 font-medium hidden lg:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('tier')}
                    className="inline-flex items-center gap-1 hover:text-ink"
                  >
                    <span>Source</span>
                    {renderSortIcon('tier')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((offer, idx) => {
                const inCompare = compareIds.includes(offer.id);
                const focused = idx === focusedIndex;
                return (
                  <tr
                    key={offer.id}
                    onClick={() => setSelectedOfferId(offer.id)}
                    className={`cursor-pointer transition-colors ${
                      focused ? 'bg-accent-soft' : 'hover:bg-surface-hover/70'
                    }`}
                  >
                    <td
                      className="px-3 py-3"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleCompare(offer.id);
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={inCompare}
                        onChange={() => {}}
                        aria-label={`Comparer ${offer.modelName}`}
                        className="h-4 w-4 rounded border-line accent-[var(--accent-emerald)] cursor-pointer"
                      />
                    </td>
                    <td className="px-3 py-3 min-w-[200px]">
                      <div className="font-medium text-ink">{offer.provider}</div>
                      <div className="font-mono text-xs text-ink-muted mt-0.5 break-all">
                        {offer.modelId}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-ink whitespace-nowrap">
                      {formatContextWindow(offer.contextTokens)}
                    </td>
                    <td
                      className={`px-3 py-3 text-xs whitespace-nowrap ${
                        offer.card_requirement === 'none' ? 'text-accent font-medium' : 'text-ink-secondary'
                      }`}
                    >
                      {CARD_REQUIREMENT_LABEL[offer.card_requirement]}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-secondary whitespace-nowrap">
                      {DATA_POLICY_LABEL[offer.data_policy]}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-secondary whitespace-nowrap hidden md:table-cell">
                      {EEA_STATUS_LABEL[offer.eea_status]}
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-muted whitespace-nowrap hidden lg:table-cell">
                      {VERIFICATION_TIER_LABEL[offer.verification_tier]}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((offer, idx) => {
            const inCompare = compareIds.includes(offer.id);
            const focused = idx === focusedIndex;
            return (
              <article
                key={offer.id}
                onClick={() => setSelectedOfferId(offer.id)}
                className={`flex cursor-pointer flex-col justify-between rounded-lg border p-4 transition-colors ${
                  focused
                    ? 'border-accent bg-accent-soft'
                    : 'border-line bg-surface hover:border-line-strong'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-ink-muted">{offer.provider}</p>
                      <h2 className="text-sm font-semibold text-ink break-words">
                        {offer.modelName}
                      </h2>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-ink shrink-0">
                      {formatContextWindow(offer.contextTokens)}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-ink-muted break-all">{offer.modelId}</p>
                  <p className="text-xs text-ink-secondary">
                    {CARD_REQUIREMENT_LABEL[offer.card_requirement]} · {DATA_POLICY_LABEL[offer.data_policy]} · {EEA_STATUS_LABEL[offer.eea_status]}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
                  <span className="text-ink-muted">
                    {[
                      offer.tools ? 'Tools' : null,
                      offer.vision ? 'Vision' : null,
                      offer.reasoning ? 'Reasoning' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Texte'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleCompare(offer.id);
                    }}
                    className={`inline-flex items-center gap-1 font-medium ${
                      inCompare ? 'text-accent' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Scale className="h-3.5 w-3.5" aria-hidden />
                    <span>{inCompare ? 'Ajouté' : 'Comparer'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <OfferDetailDrawer
        offer={selectedOffer}
        selectedForCompare={selectedOffer ? compareIds.includes(selectedOffer.id) : false}
        compareFull={compareIds.length >= 4}
        onClose={() => setSelectedOfferId(null)}
        onToggleCompare={handleToggleCompare}
        onNotify={onNotify}
      />

      <CompareDrawer
        open={compareOpen}
        offers={compareOffers}
        onClose={() => setCompareOpen(false)}
        onRemove={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
        onClear={() => {
          setCompareIds([]);
          setCompareOpen(false);
        }}
      />
    </div>
  );
}
