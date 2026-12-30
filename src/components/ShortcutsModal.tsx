import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: '⌘K / Ctrl+K', label: 'Ouvrir la recherche globale & actions rapides' },
  { keys: '/', label: 'Ouvrir la palette de commande' },
  { keys: 'j / k', label: 'Naviguer dans la liste (Gratuités / Actualités)' },
  { keys: 'Enter', label: 'Ouvrir le tiroir de détail ou de lecture' },
  { keys: 'f', label: 'Comparer (M2) ou ajouter aux favoris (M3)' },
  { keys: 'm', label: 'Basculer le statut lu / non lu (M3)' },
  { keys: 't', label: 'Basculer le thème Obsidian / Paper' },
  { keys: '?', label: 'Afficher ou masquer cette aide' },
  { keys: 'Esc', label: 'Fermer la modale ou le tiroir actif' },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Raccourcis clavier AI Radar Hub"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-lg border border-line-strong bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Raccourcis clavier</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted hover:text-ink"
            aria-label="Fermer l'aide raccourcis"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <ul className="divide-y divide-line text-xs">
          {SHORTCUTS.map((item) => (
            <li key={item.keys} className="flex items-center justify-between gap-4 px-5 py-2.5">
              <span className="text-ink-secondary">{item.label}</span>
              <kbd className="rounded border border-line bg-surface-raised px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink shrink-0">
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
