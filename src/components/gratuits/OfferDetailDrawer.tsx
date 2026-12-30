import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Check, Copy, Scale, X } from 'lucide-react';
import type { FreeModelOffer } from '../../shared/schemas';
import { buildOfferSnippets, type OfferSnippet } from '../../utils/gratuits';
import {
  CARD_REQUIREMENT_LABEL,
  DATA_POLICY_LABEL,
  EEA_STATUS_LABEL,
  formatContextWindow,
  formatShortDateFr,
  isSafeHttpUrl,
  VERIFICATION_TIER_LABEL,
} from '../../utils/radar';

interface OfferDetailDrawerProps {
  offer: FreeModelOffer | null;
  selectedForCompare: boolean;
  compareFull: boolean;
  onClose: () => void;
  onToggleCompare: (id: string) => void;
  onNotify: (message: string) => void;
}

export function OfferDetailDrawer({
  offer,
  selectedForCompare,
  compareFull,
  onClose,
  onToggleCompare,
  onNotify,
}: OfferDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<OfferSnippet['id']>('curl');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const snippets = useMemo(() => (offer ? buildOfferSnippets(offer) : []), [offer]);
  const currentSnippet = snippets.find((s) => s.id === activeTab) ?? snippets[0];

  useEffect(() => {
    if (!offer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [offer, onClose]);

  if (!offer) return null;

  const copyText = (text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(label);
    onNotify(`${label} copié`);
    window.setTimeout(() => setCopiedId((prev) => (prev === label ? null : prev)), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Détails ${offer.provider} ${offer.modelName}`}
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-line-strong bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs text-ink-muted">
              {offer.provider} · {VERIFICATION_TIER_LABEL[offer.verification_tier]}
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-ink break-words">
              {offer.modelName}
            </h2>
            <button
              type="button"
              onClick={() => copyText(offer.modelId, 'ID modèle')}
              className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs text-accent hover:underline break-all text-left"
            >
              <span>{offer.modelId}</span>
              <Copy className="h-3 w-3 shrink-0" aria-hidden />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line text-ink-muted hover:text-ink"
            aria-label="Fermer le tiroir de détail"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-line bg-surface-raised p-3">
              <p className="text-[11px] text-ink-muted">Contexte</p>
              <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-ink">
                {formatContextWindow(offer.contextTokens)}
              </p>
            </div>
            <div className="rounded-md border border-line bg-surface-raised p-3">
              <p className="text-[11px] text-ink-muted">Accès</p>
              <p className="mt-0.5 text-sm font-medium text-ink">
                {CARD_REQUIREMENT_LABEL[offer.card_requirement]}
              </p>
            </div>
            <div className="rounded-md border border-line bg-surface-raised p-3 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-ink-muted">Confidentialité</p>
              <p className="mt-0.5 text-sm font-medium text-ink">
                {DATA_POLICY_LABEL[offer.data_policy]}
              </p>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-ink-secondary">Quotas &amp; limites connues</h3>
            <div className="rounded-md border border-line divide-y divide-line text-xs">
              <div className="flex justify-between gap-4 px-3.5 py-2">
                <span className="text-ink-muted">Résumé quota</span>
                <span className="font-medium text-ink text-right">{offer.quotaSummary}</span>
              </div>
              <div className="grid grid-cols-3 divide-x divide-line text-center">
                <div className="p-2.5">
                  <p className="text-[11px] text-ink-muted">RPM</p>
                  <p className="mt-0.5 font-mono tabular-nums text-ink">
                    {offer.rpm !== null ? offer.rpm : 'N/C'}
                  </p>
                </div>
                <div className="p-2.5">
                  <p className="text-[11px] text-ink-muted">RPD</p>
                  <p className="mt-0.5 font-mono tabular-nums text-ink">
                    {offer.rpd !== null ? offer.rpd : 'N/C'}
                  </p>
                </div>
                <div className="p-2.5">
                  <p className="text-[11px] text-ink-muted">TPM</p>
                  <p className="mt-0.5 font-mono tabular-nums text-ink">
                    {offer.tpm !== null ? offer.tpm : 'N/C'}
                  </p>
                </div>
              </div>
              <div className="flex justify-between gap-4 px-3.5 py-2">
                <span className="text-ink-muted">TPD / Reset</span>
                <span className="font-mono tabular-nums text-ink-secondary">
                  N/C (selon fournisseur)
                </span>
              </div>
              <div className="flex justify-between gap-4 px-3.5 py-2">
                <span className="text-ink-muted">Statut EEE</span>
                <span className="text-ink">{EEA_STATUS_LABEL[offer.eea_status]}</span>
              </div>
              <div className="flex justify-between gap-4 px-3.5 py-2">
                <span className="text-ink-muted">Capacités</span>
                <span className="text-ink">
                  {[
                    offer.tools ? 'Tools' : null,
                    offer.vision ? 'Vision' : null,
                    offer.reasoning ? 'Reasoning' : null,
                    offer.openaiCompat ? 'OpenAI compat' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Texte standard'}
                </span>
              </div>
            </div>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold text-ink-secondary">
              Provenance &amp; points de vigilance
            </h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              {offer.evidence_excerpt}
            </p>
            {offer.caveat && (
              <p className="text-xs text-amber">{offer.caveat}</p>
            )}
            <p className="font-mono text-[11px] tabular-nums text-ink-muted">
              Vérifié le {formatShortDateFr(offer.checked_at)}
              {offer.expires_at ? ` · Expire le ${formatShortDateFr(offer.expires_at)}` : ''}
            </p>
          </section>

          {currentSnippet && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-ink-secondary">Intégration rapide</h3>
                <button
                  type="button"
                  onClick={() => copyText(currentSnippet.code, currentSnippet.label)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface-raised px-2.5 text-xs font-medium text-ink hover:border-line-strong"
                >
                  {copiedId === currentSnippet.label ? (
                    <Check className="h-3 w-3 text-accent" aria-hidden />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden />
                  )}
                  <span>{copiedId === currentSnippet.label ? 'Copié' : 'Copier'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1 border-b border-line pb-2">
                {snippets.map((snippet) => (
                  <button
                    key={snippet.id}
                    type="button"
                    onClick={() => setActiveTab(snippet.id)}
                    className={`rounded px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      currentSnippet.id === snippet.id
                        ? 'bg-accent-soft text-accent font-medium'
                        : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                    }`}
                  >
                    {snippet.label}
                  </button>
                ))}
              </div>

              <pre className="overflow-x-auto rounded-md border border-line bg-canvas p-3 font-mono text-[11px] leading-relaxed text-ink">
                <code>{currentSnippet.code}</code>
              </pre>
            </section>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-raised px-5 py-3">
          <button
            type="button"
            disabled={!selectedForCompare && compareFull}
            onClick={() => onToggleCompare(offer.id)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-line-strong disabled:opacity-50"
          >
            <Scale className="h-3.5 w-3.5" aria-hidden />
            <span>
              {selectedForCompare ? 'Retirer du comparateur' : 'Ajouter au comparateur'}
            </span>
          </button>

          {isSafeHttpUrl(offer.source_url) && (
            <a
              href={offer.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:opacity-90"
            >
              <span>Lien officiel</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          )}
        </div>
      </aside>
    </div>
  );
}
