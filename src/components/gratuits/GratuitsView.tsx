import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ChangelogEvent, FreeModelOffer } from '../../shared/schemas';
import {
  classifyOfferBucket,
  DEFAULT_GRATUITS_FILTERS,
  filterAndSortOffers,
  parseGratuitsFiltersFromSearch,
  serializeGratuitsFiltersToSearch,
  toggleCompareSelection,
  type GratuitsBucketId,
  type GratuitsFilters,
  type GratuitsSortKey,
} from '../../utils/gratuits';
import {
  CARD_REQUIREMENT_LABEL,
  DATA_POLICY_LABEL,
  EEA_STATUS_LABEL,
  formatContextWindow,
  formatRelativeDateFr,
  VERIFICATION_TIER_LABEL,
} from '../../utils/radar';
import { CompareDrawer } from './CompareDrawer';
import { GratuitsBucketsBar } from './GratuitsBucketsBar';
import { GratuitsCardsGrid } from './GratuitsCardsGrid';
import { GratuitsFiltersBar } from './GratuitsFiltersBar';
import { OfferDetailDrawer } from './OfferDetailDrawer';

interface GratuitsViewProps {
  offers: FreeModelOffer[];
  changelog?: ChangelogEvent[];
  generatedAt?: string;
  isLive: boolean;
  onNotify: (message: string) => void;
}

export function GratuitsView({
  offers,
  changelog = [],
  generatedAt,
  isLive,
  onNotify,
}: GratuitsViewProps) {
  const [filters, setFilters] = useState<GratuitsFilters>(() =>
    typeof window !== 'undefined'
      ? parseGratuitsFiltersFromSearch(window.location.search)
      : DEFAULT_GRATUITS_FILTERS,
  );
  const [activeBucket, setActiveBucket] = useState<GratuitsBucketId | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const checkIso = generatedAt ?? offers[0]?.checked_at ?? new Date().toISOString();

  const retiredEvents = useMemo(
    () => changelog.filter((e) => e.kind === 'retired' || e.kind === 'quota_cut'),
    [changelog],
  );

  const filtered = useMemo(() => {
    const base = filterAndSortOffers(offers, filters);
    if (!activeBucket || activeBucket === 'retired_402') return base;
    return base.filter((o) => classifyOfferBucket(o) === activeBucket);
  }, [offers, filters, activeBucket]);

  const selectedOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) ?? null,
    [offers, selectedOfferId],
  );
  const compareOffers = useMemo(
    () => compareIds.map((id) => offers.find((o) => o.id === id)).filter((o): o is FreeModelOffer => Boolean(o)),
    [compareIds, offers],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = serializeGratuitsFiltersToSearch(filters);
    const nextUrl = `${window.location.pathname}${qs}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) window.history.replaceState(null, '', nextUrl);
  }, [filters]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;
      if (typing || selectedOfferId || compareOpen || event.metaKey || event.ctrlKey || event.altKey) return;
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

  const handleSelectBucket = (bucket: GratuitsBucketId | null) => {
    setActiveBucket(bucket);
    setFocusedIndex(-1);
    if (!bucket) {
      setFilters((prev) => ({ ...prev, card: 'none' }));
    } else if (bucket === 'permanent_no_card') {
      setFilters((prev) => ({ ...prev, card: 'none' }));
    } else if (bucket === 'one_time_deposit') {
      setFilters((prev) => ({ ...prev, card: 'one_time_deposit' }));
    } else if (bucket === 'promo_trial') {
      setFilters((prev) => ({ ...prev, card: 'all' }));
    }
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

  const sortIcon = (key: GratuitsSortKey) =>
    filters.sortBy !== key ? (
      <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden />
    ) : filters.sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-accent" aria-hidden />
    ) : (
      <ArrowDown className="h-3 w-3 text-accent" aria-hidden />
    );

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-4">
      <div className="flex flex-col gap-2 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={`text-xs ${isLive ? 'text-accent' : 'text-amber'}`}>
            {isLive
              ? 'Collecte vérifiée · filtres synchronisés dans l’URL'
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

      <GratuitsBucketsBar
        offers={offers}
        changelog={changelog}
        generatedAt={checkIso}
        activeBucket={activeBucket}
        onSelectBucket={handleSelectBucket}
      />

      {activeBucket === 'retired_402' ? (
        <section className="rounded-lg border border-coral/40 bg-surface overflow-hidden">
          <div className="border-b border-line bg-surface-raised px-5 py-3">
            <h2 className="text-sm font-semibold text-coral">
              Offres retirées &amp; coupures récentes (HTTP 402 / quotas)
            </h2>
          </div>
          {retiredEvents.length === 0 ? (
            <p className="px-5 py-8 text-sm text-ink-muted">
              Aucun retrait ou HTTP 402 enregistré dans le snapshot courant.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {retiredEvents.map((event) => (
                <div key={event.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink">{event.title}</span>
                    <span className="font-mono text-ink-muted tabular-nums">
                      {formatRelativeDateFr(event.occurredAt, checkIso)}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary">{event.detail}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <GratuitsFiltersBar
            filters={filters}
            totalCount={offers.length}
            filteredCount={filtered.length}
            compareCount={compareIds.length}
            onChange={(patch) => {
              setFilters((prev) => ({ ...prev, ...patch }));
              setFocusedIndex(-1);
            }}
            onReset={() => {
              setActiveBucket(null);
              setFilters(DEFAULT_GRATUITS_FILTERS);
            }}
            onOpenCompare={() => setCompareOpen(true)}
          />

          {filtered.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface px-4 py-12 text-center space-y-2">
              <p className="text-sm font-medium text-ink">Aucune offre ne correspond à ces critères</p>
              <button
                type="button"
                onClick={() => {
                  setActiveBucket(null);
                  setFilters(DEFAULT_GRATUITS_FILTERS);
                }}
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
                    <th scope="col" className="w-10 px-3 py-2.5"><span className="sr-only">Comparer</span></th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      <button type="button" onClick={() => handleSort('provider')} className="inline-flex items-center gap-1 hover:text-ink">
                        <span>Fournisseur &amp; Modèle</span>{sortIcon('provider')}
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium text-right">
                      <button type="button" onClick={() => handleSort('context')} className="inline-flex items-center gap-1 hover:text-ink">
                        <span>Contexte</span>{sortIcon('context')}
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      <button type="button" onClick={() => handleSort('card')} className="inline-flex items-center gap-1 hover:text-ink">
                        <span>Accès</span>{sortIcon('card')}
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      <button type="button" onClick={() => handleSort('policy')} className="inline-flex items-center gap-1 hover:text-ink">
                        <span>Données</span>{sortIcon('policy')}
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium hidden md:table-cell">EEE</th>
                    <th scope="col" className="px-3 py-2.5 font-medium hidden lg:table-cell">
                      <button type="button" onClick={() => handleSort('tier')} className="inline-flex items-center gap-1 hover:text-ink">
                        <span>Vérifié</span>{sortIcon('tier')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((offer, idx) => (
                    <tr
                      key={offer.id}
                      onClick={() => setSelectedOfferId(offer.id)}
                      className={`cursor-pointer transition-colors ${idx === focusedIndex ? 'bg-accent-soft' : 'hover:bg-surface-hover/70'}`}
                    >
                      <td className="px-3 py-3" onClick={(e) => { e.stopPropagation(); handleToggleCompare(offer.id); }}>
                        <input
                          type="checkbox"
                          checked={compareIds.includes(offer.id)}
                          onChange={() => {}}
                          aria-label={`Comparer ${offer.modelName}`}
                          className="h-4 w-4 rounded border-line accent-[var(--accent-emerald)] cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-3 min-w-[200px]">
                        <div className="font-medium text-ink">{offer.provider}</div>
                        <div className="font-mono text-xs text-ink-muted mt-0.5 break-all">{offer.modelId}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-ink whitespace-nowrap">
                        {formatContextWindow(offer.contextTokens)}
                      </td>
                      <td className={`px-3 py-3 text-xs whitespace-nowrap ${offer.card_requirement === 'none' ? 'text-accent font-medium' : 'text-ink-secondary'}`}>
                        {CARD_REQUIREMENT_LABEL[offer.card_requirement]}
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-secondary whitespace-nowrap">
                        {DATA_POLICY_LABEL[offer.data_policy]}
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-secondary whitespace-nowrap hidden md:table-cell">
                        {EEA_STATUS_LABEL[offer.eea_status]}
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-muted whitespace-nowrap hidden lg:table-cell">
                        <div>{VERIFICATION_TIER_LABEL[offer.verification_tier]}</div>
                        <div className="font-mono text-[11px] tabular-nums">{formatRelativeDateFr(offer.checked_at, checkIso)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <GratuitsCardsGrid
              offers={filtered}
              compareIds={compareIds}
              focusedIndex={focusedIndex}
              checkIso={checkIso}
              onSelect={setSelectedOfferId}
              onToggleCompare={handleToggleCompare}
            />
          )}
        </>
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
