import { ArrowRight, Clock } from 'lucide-react';
import type { NewsItem, RouteId } from '../shared/schemas';
import { buildDailyBriefing, getNewsLangBadge } from '../utils/actus';
import { formatRelativeDateFr } from '../utils/radar';

interface DailyBriefingSectionProps {
  news: NewsItem[];
  generatedAt: string;
  onNavigate: (route: RouteId) => void;
}

const BADGE_CLASS = {
  accent: 'border-accent/40 bg-accent-soft text-accent',
  cyan: 'border-cyan/40 bg-surface-raised text-cyan',
  muted: 'border-line bg-surface-raised text-ink-muted',
} as const;

export function DailyBriefingSection({
  news,
  generatedAt,
  onNavigate,
}: DailyBriefingSectionProps) {
  const { items, readingMinutes } = buildDailyBriefing(news, 5);
  if (items.length === 0) return null;

  return (
    <section
      aria-label="Briefing du jour"
      className="rounded-lg border border-line bg-surface overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-raised px-5 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <h2 className="text-sm font-semibold text-ink">Briefing du jour</h2>
          <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            <span>
              {items.length} actus majeures · ~{readingMinutes} min de lecture
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('actus')}
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
        >
          <span>Tout lire</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>

      <ol className="divide-y divide-line">
        {items.map((item, idx) => {
          const badge = getNewsLangBadge(item);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onNavigate('actus')}
                className="flex w-full items-start gap-3.5 px-5 py-3 text-left hover:bg-surface-hover/70 transition-colors focus-visible:outline-none focus-visible:bg-surface-hover"
              >
                <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-ink-muted w-4 shrink-0">
                  {idx + 1}.
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span
                      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none ${BADGE_CLASS[badge.tone]}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-xs text-ink-muted truncate">{item.sourceName}</span>
                    <span className="text-xs text-ink-muted" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-ink-muted tabular-nums shrink-0">
                      {formatRelativeDateFr(item.publishedAt, generatedAt)}
                    </span>
                    {item.clusterSize > 1 && (
                      <span className="font-mono text-[11px] tabular-nums text-accent shrink-0">
                        +{item.clusterSize - 1}
                      </span>
                    )}
                  </div>
                  <p className="text-[15px] font-medium leading-[1.35] text-ink">
                    {item.title}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
