import { Scale } from 'lucide-react';
import type { FreeModelOffer } from '../../shared/schemas';
import {
  CARD_REQUIREMENT_LABEL,
  DATA_POLICY_LABEL,
  EEA_STATUS_LABEL,
  formatContextWindow,
  formatRelativeDateFr,
} from '../../utils/radar';

interface GratuitsCardsGridProps {
  offers: FreeModelOffer[];
  compareIds: string[];
  focusedIndex: number;
  checkIso: string;
  onSelect: (id: string) => void;
  onToggleCompare: (id: string) => void;
}

export function GratuitsCardsGrid({
  offers,
  compareIds,
  focusedIndex,
  checkIso,
  onSelect,
  onToggleCompare,
}: GratuitsCardsGridProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {offers.map((offer, idx) => {
        const inCompare = compareIds.includes(offer.id);
        return (
          <article
            key={offer.id}
            onClick={() => onSelect(offer.id)}
            className={`flex cursor-pointer flex-col justify-between rounded-lg border p-4 transition-colors ${
              idx === focusedIndex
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
              <p className="font-mono text-[11px] text-ink-muted break-all">
                {offer.modelId}
              </p>
              <p className="text-xs text-ink-secondary">
                {CARD_REQUIREMENT_LABEL[offer.card_requirement]} ·{' '}
                {DATA_POLICY_LABEL[offer.data_policy]} ·{' '}
                {EEA_STATUS_LABEL[offer.eea_status]}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
              <span className="text-ink-muted tabular-nums">
                Vérifié {formatRelativeDateFr(offer.checked_at, checkIso)}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCompare(offer.id);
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
  );
}
