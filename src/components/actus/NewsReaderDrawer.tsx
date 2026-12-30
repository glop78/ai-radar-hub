import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  EyeOff,
  Languages,
  Loader2,
  Rss,
  Sparkles,
  X,
} from 'lucide-react';
import type { NewsItem } from '../../shared/schemas';
import { getNewsLangBadge, hasDistinctTranslation } from '../../utils/actus';
import {
  formatShortDateFr,
  isSafeHttpUrl,
  VERIFICATION_TIER_LABEL,
} from '../../utils/radar';

interface GeminiSummaryPayload {
  ok: boolean;
  status: number;
  cached?: boolean;
  summary?: {
    summaryFr: string;
    keyTakeaways: string[];
    tags: string[];
    impactLevel: 'high' | 'medium' | 'low';
  };
  eeaNote?: string;
  error?: string;
}

interface NewsReaderDrawerProps {
  item: NewsItem | null;
  isRead: boolean;
  isFavorite: boolean;
  isHidden: boolean;
  geminiAvailable: boolean | null;
  onGeminiUnavailable: () => void;
  onClose: () => void;
  onToggleRead: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleHidden: (id: string) => void;
}

export function NewsReaderDrawer({
  item,
  isRead,
  isFavorite,
  isHidden,
  geminiAvailable,
  onGeminiUnavailable,
  onClose,
  onToggleRead,
  onToggleFavorite,
  onToggleHidden,
}: NewsReaderDrawerProps) {
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiResult, setAiResult] = useState<GeminiSummaryPayload | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    setAiResult(null);
    setAiError(null);
    setLoadingAi(false);
    setShowOriginal(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const handleSummarize = async () => {
    if (loadingAi || geminiAvailable === false) return;
    setLoadingAi(true);
    setAiError(null);
    try {
      const response = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          title: item.title,
          excerpt: item.summaryFr,
          sourceUrl: isSafeHttpUrl(item.source_url) ? item.source_url : undefined,
        }),
      });
      const data = (await response.json()) as GeminiSummaryPayload;
      if (response.status === 503) {
        onGeminiUnavailable();
        setAiError(data.error ?? 'Résumé serveur désactivé (aucune clé configurée).');
        return;
      }
      if (!response.ok || !data.ok) {
        setAiError(data.error ?? `Indisponible (HTTP ${response.status}).`);
        return;
      }
      setAiResult(data);
    } catch {
      onGeminiUnavailable();
      setAiError('Route /api/ai/summarize inaccessible en mode statique.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Lecture rapide : ${item.title}`}
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-line-strong bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span className="inline-flex items-center rounded border border-line bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-secondary">
                {getNewsLangBadge(item).label}
              </span>
              <span>
                {item.sourceName} · {VERIFICATION_TIER_LABEL[item.verification_tier]} ·{' '}
                <span className="tabular-nums">{formatShortDateFr(item.publishedAt)}</span>
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-semibold leading-[1.35] text-ink break-words">
              {showOriginal && item.titleOriginal ? item.titleOriginal : item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line text-ink-muted hover:text-ink"
            aria-label="Fermer le lecteur rapide"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {hasDistinctTranslation(item) && (
              <button
                type="button"
                onClick={() => setShowOriginal((prev) => !prev)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-accent/40 bg-accent-soft px-2.5 text-xs font-medium text-accent hover:opacity-90 transition-opacity"
              >
                <Languages className="h-3.5 w-3.5" aria-hidden />
                <span>{showOriginal ? 'Voir en FR' : "Voir l’original"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleRead(item.id)}
              aria-pressed={isRead}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                isRead
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-surface-raised text-ink-secondary hover:text-ink'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              <span>{isRead ? 'Lu' : 'Marquer lu'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(item.id)}
              aria-pressed={isFavorite}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                isFavorite
                  ? 'border-amber bg-surface-raised text-amber'
                  : 'border-line bg-surface-raised text-ink-secondary hover:text-ink'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden />
              <span>{isFavorite ? 'Favori' : 'Ajouter favori'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleHidden(item.id)}
              aria-pressed={isHidden}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                isHidden
                  ? 'border-coral bg-surface-raised text-coral'
                  : 'border-line bg-surface-raised text-ink-secondary hover:text-ink'
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden />
              <span>{isHidden ? 'Réafficher' : 'Masquer'}</span>
            </button>
          </div>

          <section className="max-w-[65ch] space-y-2.5">
            <h3 className="text-xs font-semibold text-ink-secondary">
              {showOriginal ? 'Texte original collecté' : 'Synthèse en français'}
            </h3>
            <p className="text-[15.5px] leading-[1.65] text-ink">
              {showOriginal && item.summaryOriginal ? item.summaryOriginal : item.summaryFr}
            </p>
            <p className="text-xs text-ink-muted tabular-nums">
              Cluster dédupliqué : {item.clusterSize} source{item.clusterSize > 1 ? 's' : ''}
            </p>
          </section>

          {item.tags.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-ink-secondary">
                Tags &amp; flux RSS filtrés
              </h3>
              <div className="flex flex-wrap gap-2">
                {item.tags.map((tag) => (
                  <a
                    key={tag}
                    href={`/rss.xml?tag=${encodeURIComponent(tag)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs text-ink-secondary hover:text-accent transition-colors"
                  >
                    <Rss className="h-3 w-3" aria-hidden />
                    <span>#{tag}</span>
                  </a>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-lg border border-line bg-surface-raised p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-ink">Résumé structuré optionnel</h3>
              <button
                type="button"
                disabled={loadingAi || geminiAvailable === false}
                onClick={handleSummarize}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-line-strong disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loadingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden />
                )}
                <span>
                  {geminiAvailable === false
                    ? 'Gemini désactivé (serveur)'
                    : 'Résumer via Gemini'}
                </span>
              </button>
            </div>

            {aiResult?.summary ? (
              <div className="space-y-2 text-xs text-ink-secondary">
                <p className="text-sm leading-relaxed text-ink">{aiResult.summary.summaryFr}</p>
                {aiResult.summary.keyTakeaways.length > 0 && (
                  <ul className="list-disc pl-4 space-y-1">
                    {aiResult.summary.keyTakeaways.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
                <p className="text-[11px] text-ink-muted">
                  Impact : {aiResult.summary.impactLevel}
                  {aiResult.cached ? ' · Cache serveur' : ''}
                  {aiResult.eeaNote ? ` · ${aiResult.eeaNote}` : ''}
                </p>
              </div>
            ) : aiError ? (
              <p className="text-xs text-ink-muted">{aiError}</p>
            ) : (
              <p className="text-xs text-ink-muted">
                {geminiAvailable === false
                  ? 'Option désactivée proprement en l’absence de clé serveur. Lecture déterministe intacte.'
                  : 'Traitement côté serveur uniquement (usage dev/perso — résidence US/global).'}
              </p>
            )}
          </section>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line bg-surface-raised px-5 py-3">
          <span className="font-mono text-[11px] text-ink-muted">
            Extrait vérifié : {item.evidence_excerpt.slice(0, 60)}…
          </span>
          {isSafeHttpUrl(item.source_url) && (
            <a
              href={item.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:opacity-90"
            >
              <span>Ouvrir la source</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          )}
        </div>
      </aside>
    </div>
  );
}
