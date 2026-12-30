import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  EyeOff,
  Rss,
  Search,
} from 'lucide-react';
import type { NewsItem } from '../../shared/schemas';
import {
  buildOpmlXml,
  DEFAULT_ACTUS_FILTERS,
  filterAndSortNews,
  loadNewsPreferences,
  saveNewsPreferences,
  setNewsRead,
  toggleNewsFlag,
  type ActusFilters,
  type NewsPreferences,
} from '../../utils/actus';
import { formatRelativeDateFr } from '../../utils/radar';
import { NewsReaderDrawer } from './NewsReaderDrawer';

interface ActusViewProps {
  news: NewsItem[];
  isLive: boolean;
  referenceDate: string;
  onNotify: (message: string) => void;
}

export function ActusView({ news, isLive, referenceDate, onNotify }: ActusViewProps) {
  const [filters, setFilters] = useState<ActusFilters>(DEFAULT_ACTUS_FILTERS);
  const [prefs, setPrefs] = useState<NewsPreferences>(() => loadNewsPreferences());
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [geminiAvailable, setGeminiAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    saveNewsPreferences(prefs);
  }, [prefs]);

  // Probe /api/health once to know cleanly whether server-side Gemini summary is enabled.
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && data && typeof data === 'object') {
          const enabled = Boolean((data as { aiSummarize?: { enabled?: boolean } }).aiSummarize?.enabled);
          setGeminiAvailable(enabled);
        } else if (!controller.signal.aborted) {
          setGeminiAvailable(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setGeminiAvailable(false);
        }
      });
    return () => controller.abort();
  }, []);

  const sources = useMemo(
    () => Array.from(new Set(news.map((item) => item.sourceName))).sort((a, b) => a.localeCompare(b, 'fr')),
    [news],
  );
  const tags = useMemo(
    () =>
      Array.from(
        new Set(news.flatMap((item) => item.tags.map((t) => t.toLowerCase())).filter(Boolean)),
      )
        .sort()
        .slice(0, 30),
    [news],
  );

  const filtered = useMemo(
    () => filterAndSortNews(news, filters, prefs, `${referenceDate}T23:59:59.000Z`),
    [news, filters, prefs, referenceDate],
  );

  const activeItem = useMemo(
    () => news.find((item) => item.id === activeItemId) ?? null,
    [news, activeItemId],
  );

  const openArticle = (item: NewsItem) => {
    setActiveItemId(item.id);
    setPrefs((prev) => setNewsRead(prev, item.id, true));
  };

  // Keyboard shortcuts: j/k navigate, Enter open reader, f favorite, m mark read.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;
      if (typing || activeItemId || event.metaKey || event.ctrlKey || event.altKey) {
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
        openArticle(filtered[focusedIndex]);
      } else if (event.key === 'f' && focusedIndex >= 0 && filtered[focusedIndex]) {
        event.preventDefault();
        setPrefs((prev) => toggleNewsFlag(prev, 'favoriteIds', filtered[focusedIndex].id));
        onNotify('Favori mis à jour');
      } else if (event.key === 'm' && focusedIndex >= 0 && filtered[focusedIndex]) {
        event.preventDefault();
        setPrefs((prev) => toggleNewsFlag(prev, 'readIds', filtered[focusedIndex].id));
        onNotify('Statut lu mis à jour');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleDownloadOpml = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ai-radar-hub.local';
    const xml = buildOpmlXml(news, { origin });
    const blob = new Blob([xml], { type: 'text/x-opml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ai-radar-hub-feeds.opml';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('Export OPML téléchargé');
  };

  const rssHref =
    filters.tag !== 'all'
      ? `/rss.xml?tag=${encodeURIComponent(filters.tag)}`
      : '/rss.xml';

  const selectClass =
    'h-9 rounded-md border border-line bg-surface px-2.5 text-xs text-ink focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

  return (
    <div className="mx-auto w-full max-w-[1120px] space-y-4">
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={`text-xs ${isLive ? 'text-accent' : 'text-amber'}`}>
            {isLive
              ? 'Flux vérifiés et dédupliqués · état lu/favori local'
              : 'Snapshot démo (hors-ligne) · état lu/favori local'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">
            Fil d’actualité IA dédupliqué
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={rssHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-line-strong whitespace-nowrap"
          >
            <Rss className="h-3.5 w-3.5 text-accent" aria-hidden />
            <span>{filters.tag !== 'all' ? `RSS #${filters.tag}` : 'Flux RSS'}</span>
          </a>
          <button
            type="button"
            onClick={handleDownloadOpml}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-line-strong whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            <span>Exporter OPML</span>
          </button>
        </div>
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
              value={filters.q}
              onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
              placeholder="Rechercher un article, un modèle, une source…"
              aria-label="Rechercher dans le fil d'actualité IA"
              className="h-9 w-full rounded-md border border-line bg-surface-raised pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <select
              value={filters.period}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, period: e.target.value as ActusFilters['period'] }))
              }
              aria-label="Période"
              className={selectClass}
            >
              <option value="24h">Dernières 24 h</option>
              <option value="7d">7 derniers jours</option>
              <option value="30d">30 derniers jours</option>
              <option value="all">Tout</option>
            </select>

            <select
              value={filters.scope}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, scope: e.target.value as ActusFilters['scope'] }))
              }
              aria-label="État de lecture"
              className={selectClass}
            >
              <option value="all">Visibles</option>
              <option value="unread">Non lus</option>
              <option value="favorites">Favoris ({prefs.favoriteIds.length})</option>
              <option value="hidden">Masqués ({prefs.hiddenIds.length})</option>
            </select>

            <select
              value={filters.source}
              onChange={(e) => setFilters((prev) => ({ ...prev, source: e.target.value }))}
              aria-label="Filtrer par source"
              className={selectClass}
            >
              <option value="all">Toutes sources</option>
              {sources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>

            <select
              value={filters.sort}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, sort: e.target.value as ActusFilters['sort'] }))
              }
              aria-label="Trier les actualités"
              className={selectClass}
            >
              <option value="recent">Plus récents</option>
              <option value="sources">Plus regroupés</option>
              <option value="title">Titre (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.tag}
              onChange={(e) => setFilters((prev) => ({ ...prev, tag: e.target.value }))}
              aria-label="Filtrer par tag"
              className={selectClass}
            >
              <option value="all">Tous les tags</option>
              {tags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
            <span className="hidden sm:inline text-xs text-ink-muted tabular-nums">
              j/k naviguer · Enter lire · f favori · m lu
            </span>
          </div>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {filtered.length} article{filtered.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface px-4 py-12 text-center text-sm text-ink-muted">
          Aucun article ne correspond aux filtres sélectionnés.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item, idx) => {
            const isRead = prefs.readIds.includes(item.id);
            const isFav = prefs.favoriteIds.includes(item.id);
            const isHidden = prefs.hiddenIds.includes(item.id);
            const focused = idx === focusedIndex;

            return (
              <article
                key={item.id}
                onClick={() => openArticle(item)}
                className={`flex cursor-pointer flex-col justify-between rounded-lg border p-4 transition-colors ${
                  focused
                    ? 'border-accent bg-accent-soft'
                    : 'border-line bg-surface hover:border-line-strong'
                } ${isRead ? 'opacity-80' : ''}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span className="truncate">
                      {item.sourceName} ·{' '}
                      <span className="tabular-nums">
                        {formatRelativeDateFr(item.publishedAt, `${referenceDate}T12:00:00.000Z`)}
                      </span>
                    </span>
                    {item.clusterSize > 1 && (
                      <span className="font-mono text-[11px] tabular-nums text-accent shrink-0">
                        +{item.clusterSize - 1} doublon{item.clusterSize > 2 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  <h2 className="text-sm font-semibold leading-snug text-ink">
                    {item.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-ink-secondary line-clamp-3">
                    {item.summaryFr}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
                  <span className="truncate font-mono text-[11px] text-ink-muted">
                    {item.tags.slice(0, 3).map((t) => `#${t}`).join(' ')}
                  </span>
                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setPrefs((prev) => toggleNewsFlag(prev, 'readIds', item.id))}
                      aria-label={isRead ? 'Marquer non lu' : 'Marquer lu'}
                      className={`p-1 rounded hover:bg-surface-hover ${isRead ? 'text-accent' : 'text-ink-muted'}`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrefs((prev) => toggleNewsFlag(prev, 'favoriteIds', item.id))}
                      aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      className={`p-1 rounded hover:bg-surface-hover ${isFav ? 'text-amber' : 'text-ink-muted'}`}
                    >
                      <Bookmark className="h-3.5 w-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrefs((prev) => toggleNewsFlag(prev, 'hiddenIds', item.id))}
                      aria-label={isHidden ? 'Réafficher' : 'Masquer'}
                      className={`p-1 rounded hover:bg-surface-hover ${isHidden ? 'text-coral' : 'text-ink-muted'}`}
                    >
                      <EyeOff className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <NewsReaderDrawer
        item={activeItem}
        isRead={activeItem ? prefs.readIds.includes(activeItem.id) : false}
        isFavorite={activeItem ? prefs.favoriteIds.includes(activeItem.id) : false}
        isHidden={activeItem ? prefs.hiddenIds.includes(activeItem.id) : false}
        geminiAvailable={geminiAvailable}
        onGeminiUnavailable={() => setGeminiAvailable(false)}
        onClose={() => setActiveItemId(null)}
        onToggleRead={(id) => setPrefs((prev) => toggleNewsFlag(prev, 'readIds', id))}
        onToggleFavorite={(id) => setPrefs((prev) => toggleNewsFlag(prev, 'favoriteIds', id))}
        onToggleHidden={(id) => setPrefs((prev) => toggleNewsFlag(prev, 'hiddenIds', id))}
      />
    </div>
  );
}
