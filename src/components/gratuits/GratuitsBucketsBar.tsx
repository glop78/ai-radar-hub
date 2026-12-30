import { Clock } from 'lucide-react';
import type { ChangelogEvent, FreeModelOffer } from '../../shared/schemas';
import {
  summarizeOfferBuckets,
  type GratuitsBucketId,
} from '../../utils/gratuits';
import { formatRelativeDateFr } from '../../utils/radar';

interface GratuitsBucketsBarProps {
  offers: FreeModelOffer[];
  changelog: ChangelogEvent[];
  generatedAt: string;
  activeBucket: GratuitsBucketId | null;
  onSelectBucket: (bucket: GratuitsBucketId | null) => void;
}

const TONE_CLASS = {
  accent: {
    border: 'border-accent/40 bg-accent-soft',
    text: 'text-accent',
    count: 'text-accent',
  },
  cyan: {
    border: 'border-cyan/40 bg-surface-raised',
    text: 'text-cyan',
    count: 'text-ink',
  },
  amber: {
    border: 'border-amber/40 bg-surface-raised',
    text: 'text-amber',
    count: 'text-ink',
  },
  coral: {
    border: 'border-coral/40 bg-surface-raised',
    text: 'text-coral',
    count: 'text-coral',
  },
} as const;

export function GratuitsBucketsBar({
  offers,
  changelog,
  generatedAt,
  activeBucket,
  onSelectBucket,
}: GratuitsBucketsBarProps) {
  const retiredCount = changelog.filter(
    (event) => event.kind === 'retired' || event.kind === 'quota_cut',
  ).length;
  const buckets = summarizeOfferBuckets(offers, retiredCount);

  return (
    <section aria-label="Catégories d'offres gratuites" className="space-y-2">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {buckets.map((bucket) => {
          const active = activeBucket === bucket.id;
          const style = TONE_CLASS[bucket.tone];
          return (
            <button
              key={bucket.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectBucket(active ? null : bucket.id)}
              className={`flex flex-col items-start gap-1 rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                active
                  ? style.border
                  : 'border-line bg-surface hover:border-line-strong'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${style.text}`}>
                  {bucket.label}
                </span>
                <span className={`font-mono text-base font-semibold tabular-nums ${style.count}`}>
                  {bucket.count}
                </span>
              </div>
              <span className="text-[11px] leading-snug text-ink-muted">
                {bucket.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          <span>
            Dernière vérification : {formatRelativeDateFr(generatedAt)}
          </span>
        </span>
        {activeBucket && (
          <button
            type="button"
            onClick={() => onSelectBucket(null)}
            className="text-xs font-medium text-accent hover:underline"
          >
            Afficher toutes les catégories
          </button>
        )}
      </div>
    </section>
  );
}
