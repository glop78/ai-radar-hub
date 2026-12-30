import { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import type { FreeModelOffer } from '../../shared/schemas';
import {
  CARD_REQUIREMENT_LABEL,
  DATA_POLICY_LABEL,
  EEA_STATUS_LABEL,
  formatContextWindow,
  VERIFICATION_TIER_LABEL,
} from '../../utils/radar';

interface CompareDrawerProps {
  open: boolean;
  offers: FreeModelOffer[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export function CompareDrawer({
  open,
  offers,
  onClose,
  onRemove,
  onClear,
}: CompareDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rows: Array<{ label: string; render: (o: FreeModelOffer) => string }> = [
    { label: 'ID modèle', render: (o) => o.modelId },
    { label: 'Contexte', render: (o) => formatContextWindow(o.contextTokens) },
    { label: 'Accès / CB', render: (o) => CARD_REQUIREMENT_LABEL[o.card_requirement] },
    { label: 'Politique données', render: (o) => DATA_POLICY_LABEL[o.data_policy] },
    { label: 'Statut EEE', render: (o) => EEA_STATUS_LABEL[o.eea_status] },
    { label: 'Vérification', render: (o) => VERIFICATION_TIER_LABEL[o.verification_tier] },
    { label: 'Quota', render: (o) => o.quotaSummary },
    { label: 'RPM / RPD / TPM', render: (o) => `${o.rpm ?? 'N/C'} / ${o.rpd ?? 'N/C'} / ${o.tpm ?? 'N/C'}` },
    { label: 'Tools', render: (o) => (o.tools ? 'Oui' : 'Non') },
    { label: 'Vision', render: (o) => (o.vision ? 'Oui' : 'Non') },
    { label: 'Reasoning', render: (o) => (o.reasoning ? 'Oui' : 'Non') },
    { label: 'OpenAI compat', render: (o) => (o.openaiCompat ? 'Oui' : 'Non') },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Comparateur côte-à-côte des modèles"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-line-strong bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Comparateur côte-à-côte ({offers.length}/4)
            </h2>
            <p className="text-xs text-ink-muted">
              Sélectionnez jusqu’à 4 offres pour comparer quotas, confidentialité et capacités.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {offers.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 text-xs text-ink-muted hover:text-ink"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                <span>Vider</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted hover:text-ink"
              aria-label="Fermer le comparateur"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="overflow-auto">
          {offers.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-ink-muted">
              Aucun modèle sélectionné pour la comparaison.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-line bg-surface-raised">
                <tr>
                  <th className="w-36 px-4 py-3 font-medium text-ink-muted">Critère</th>
                  {offers.map((offer) => (
                    <th key={offer.id} className="min-w-[180px] px-4 py-3 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-normal text-ink-muted">{offer.provider}</p>
                          <p className="text-sm font-semibold text-ink">{offer.modelName}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemove(offer.id)}
                          className="text-ink-muted hover:text-coral"
                          aria-label={`Retirer ${offer.modelName}`}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row.label}>
                    <td className="px-4 py-2.5 font-medium text-ink-muted whitespace-nowrap">
                      {row.label}
                    </td>
                    {offers.map((offer) => (
                      <td
                        key={`${row.label}-${offer.id}`}
                        className={`px-4 py-2.5 text-ink ${
                          row.label === 'ID modèle' ||
                          row.label === 'Contexte' ||
                          row.label === 'RPM / RPD / TPM'
                            ? 'font-mono tabular-nums break-all'
                            : ''
                        }`}
                      >
                        {row.render(offer)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
