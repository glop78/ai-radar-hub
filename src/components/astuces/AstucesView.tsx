import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Search } from 'lucide-react';
import { useTips } from '../../hooks/useTips';
import {
  filterTips,
  loadTipFavorites,
  saveTipFavorites,
  TIP_FILTER_TABS,
  toggleTipFavorite,
  type TipFilterCategory,
} from '../../utils/astuces';
import { TipCardItem } from './TipCardItem';

interface AstucesViewProps {
  onNotify: (message: string) => void;
}

export function AstucesView({ onNotify }: AstucesViewProps) {
  const { tips, loading } = useTips();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TipFilterCategory>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadTipFavorites());

  useEffect(() => {
    saveTipFavorites(favoriteIds);
  }, [favoriteIds]);

  const filtered = useMemo(
    () => filterTips(tips, { q: query, category, favoritesOnly }, favoriteIds),
    [tips, query, category, favoritesOnly, favoriteIds],
  );

  const handleToggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = toggleTipFavorite(prev, id);
      onNotify(next.includes(id) ? 'Fiche ajoutée aux favoris' : 'Fiche retirée des favoris');
      return next;
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-5">
      <div className="border-b border-line pb-4">
        <p className="text-xs text-accent">
          Fiches pratiques · public/data/tips.json · favoris stockés en local
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-ink">
          Astuces &amp; bonnes pratiques IA (fin 2026)
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-secondary">
          Guides actionnables pour économiser vos quotas gratuits, stabiliser vos prompts,
          sécuriser vos agents et copier rapidement des extraits prêts à l’emploi.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-surface p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une astuce (429, caching, MCP, SSRF, Zod…)"
              aria-label="Rechercher dans les astuces pratiques"
              className="h-9 w-full rounded-md border border-line bg-surface-raised pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>

          <button
            type="button"
            onClick={() => setFavoritesOnly((prev) => !prev)}
            aria-pressed={favoritesOnly}
            className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              favoritesOnly
                ? 'border-amber/60 bg-surface-raised text-amber'
                : 'border-line bg-surface-raised text-ink-secondary hover:text-ink'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden />
            <span className="tabular-nums">Favoris ({favoriteIds.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Catégories d'astuces"
          >
            {TIP_FILTER_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`h-8 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface-raised text-ink-secondary hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {filtered.length} fiche{filtered.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="rounded-lg border border-line bg-surface px-4 py-12 text-center text-sm text-ink-muted">
          Chargement des fiches pratiques…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface px-4 py-12 text-center space-y-2">
          <p className="text-sm font-medium text-ink">Aucune fiche ne correspond à ce filtre</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
              setFavoritesOnly(false);
            }}
            className="text-xs font-medium text-accent hover:underline"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((tip) => (
            <TipCardItem
              key={tip.id}
              tip={tip}
              isFavorite={favoriteIds.includes(tip.id)}
              onToggleFavorite={handleToggleFavorite}
              onNotify={onNotify}
            />
          ))}
        </div>
      )}
    </div>
  );
}
