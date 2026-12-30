import { useState } from 'react';
import { ArrowUpRight, Bookmark, Check, Copy } from 'lucide-react';
import type { TipCard } from '../../shared/schemas';
import { TIP_CATEGORY_LABEL } from '../../utils/astuces';
import { isSafeHttpUrl } from '../../utils/radar';

interface TipCardItemProps {
  tip: TipCard;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onNotify: (message: string) => void;
}

export function TipCardItem({
  tip,
  isFavorite,
  onToggleFavorite,
  onNotify,
}: TipCardItemProps) {
  const [copied, setCopied] = useState(false);

  const handleCopySnippet = () => {
    if (!tip.codeSnippet) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(tip.codeSnippet.code).catch(() => {});
    }
    setCopied(true);
    onNotify(`${tip.codeSnippet.label} copié`);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article className="flex flex-col justify-between rounded-lg border border-line bg-surface p-5 space-y-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
              <span className="font-mono text-[11px] font-medium text-accent">
                {TIP_CATEGORY_LABEL[tip.category]}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{tip.updatedAt}</span>
            </div>
            <h2 className="text-[16px] font-semibold leading-[1.35] text-ink">
              {tip.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite(tip.id)}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
              isFavorite
                ? 'border-amber/50 bg-surface-raised text-amber'
                : 'border-line bg-surface-raised text-ink-muted hover:text-ink'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>

        <p className="text-[13.5px] leading-relaxed text-ink-secondary">{tip.summary}</p>

        <ul className="space-y-1.5 text-[13px] leading-relaxed text-ink">
          {tip.checklist.map((step) => (
            <li key={step} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
              <span>{step}</span>
            </li>
          ))}
        </ul>

        {tip.codeSnippet && (
          <div className="overflow-hidden rounded-md border border-line bg-surface-raised">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-1.5">
              <span className="truncate font-mono text-[11px] text-ink-muted">
                {tip.codeSnippet.label}
              </span>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-line bg-surface px-2 text-[11px] font-medium text-ink-secondary hover:border-line-strong hover:text-ink transition-colors"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-accent" aria-hidden />
                ) : (
                  <Copy className="h-3 w-3" aria-hidden />
                )}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
            <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed text-ink">
              <code>{tip.codeSnippet.code}</code>
            </pre>
          </div>
        )}

        {tip.caveat && (
          <p className="border-t border-line pt-2.5 text-xs leading-relaxed text-ink-muted">
            <span className="font-medium text-amber">Attention :</span> {tip.caveat}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
        <span className="truncate font-mono text-[11px] text-ink-muted">
          {tip.tags.slice(0, 4).map((t) => `#${t}`).join(' ')}
        </span>
        {tip.source_url && isSafeHttpUrl(tip.source_url) && (
          <a
            href={tip.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline shrink-0"
          >
            <span>Référence</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
      </div>
    </article>
  );
}
