import { useState } from 'react';
import { Bookmark, CheckCircle2, EyeOff, Languages } from 'lucide-react';
import type { NewsItem } from '../../shared/schemas';
import { getNewsLangBadge, hasDistinctTranslation } from '../../utils/actus';
import { formatRelativeDateFr } from '../../utils/radar';

interface NewsCardProps {
  item: NewsItem;
  referenceIso: string;
  isRead: boolean;
  isFavorite: boolean;
  isHidden: boolean;
  focused: boolean;
  onOpen: (item: NewsItem) => void;
  onToggleRead: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleHidden: (id: string) => void;
}

const BADGE_CLASS = {
  accent: 'border-accent/40 bg-accent-soft text-accent',
  cyan: 'border-cyan/40 bg-surface-raised text-cyan',
  muted: 'border-line bg-surface-raised text-ink-muted',
} as const;

export function NewsCard({
  item,
  referenceIso,
  isRead,
  isFavorite,
  isHidden,
  focused,
  onOpen,
  onToggleRead,
  onToggleFavorite,
  onToggleHidden,
}: NewsCardProps) {
  const [showOriginal, setShowOriginal] = useState(false);
  const badge = getNewsLangBadge(item);
  const canToggleLang = hasDistinctTranslation(item);
  const displayedTitle = showOriginal && item.titleOriginal ? item.titleOriginal : item.title;
  const displayedSummary =
    showOriginal && item.summaryOriginal ? item.summaryOriginal : item.summaryFr;

  return (
    <article
      onClick={() => onOpen(item)}
      className={`flex cursor-pointer flex-col justify-between rounded-lg border p-5 transition-colors ${
        focused
          ? 'border-accent bg-accent-soft'
          : 'border-line bg-surface hover:border-line-strong'
      } ${isRead ? 'opacity-80' : ''}`}
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <span
              className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none shrink-0 ${BADGE_CLASS[badge.tone]}`}
            >
              {badge.label}
            </span>
            <span className="truncate font-medium text-ink-secondary">{item.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">
              {formatRelativeDateFr(item.publishedAt, referenceIso)}
            </span>
          </div>
          {item.clusterSize > 1 && (
            <span className="font-mono text-[11px] tabular-nums text-accent shrink-0">
              +{item.clusterSize - 1} doublon{item.clusterSize > 2 ? 's' : ''}
            </span>
          )}
        </div>

        <h2 className="text-[16px] font-semibold leading-[1.35] text-ink">
          {displayedTitle}
        </h2>
        <p className="text-[13.5px] leading-relaxed text-ink-secondary line-clamp-3">
          {displayedSummary}
        </p>

        {canToggleLang && (
          <div onClick={(e) => e.stopPropagation()} className="pt-0.5">
            <button
              type="button"
              onClick={() => setShowOriginal((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-raised px-2 py-1 text-[11px] font-medium text-ink-secondary hover:border-line-strong hover:text-ink transition-colors"
            >
              <Languages className="h-3 w-3 text-accent" aria-hidden />
              <span>{showOriginal ? 'Voir en FR' : "Voir l’original"}</span>
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-xs">
        <span className="truncate font-mono text-[11px] text-ink-muted">
          {item.tags.slice(0, 3).map((t) => `#${t}`).join(' ')}
        </span>
        <div
          className="flex items-center gap-1.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onToggleRead(item.id)}
            aria-label={isRead ? 'Marquer non lu' : 'Marquer lu'}
            className={`p-1.5 rounded hover:bg-surface-hover ${isRead ? 'text-accent' : 'text-ink-muted'}`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(item.id)}
            aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className={`p-1.5 rounded hover:bg-surface-hover ${isFavorite ? 'text-amber' : 'text-ink-muted'}`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onToggleHidden(item.id)}
            aria-label={isHidden ? 'Réafficher' : 'Masquer'}
            className={`p-1.5 rounded hover:bg-surface-hover ${isHidden ? 'text-coral' : 'text-ink-muted'}`}
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>
    </article>
  );
}
