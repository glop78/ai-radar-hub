import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react';
import type { RadarSnapshot, RouteId } from '../shared/schemas';
import {
  buildCommandEntries,
  filterCommandEntries,
  type CommandEntry,
} from '../utils/radar';

interface CommandPaletteProps {
  open: boolean;
  snapshot: RadarSnapshot;
  onClose: () => void;
  onNavigate: (route: RouteId) => void;
  onToggleTheme: () => void;
  onCopyLiteLlm: () => void;
  onCopyText: (text: string, label: string) => void;
  onOpenShortcuts: () => void;
}

const GROUP_ORDER: CommandEntry['group'][] = [
  'Navigation',
  'Actions',
  'Modèles gratuits',
  'Actualités',
  'Alertes',
];

export function CommandPalette({
  open,
  snapshot,
  onClose,
  onNavigate,
  onToggleTheme,
  onCopyLiteLlm,
  onCopyText,
  onOpenShortcuts,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const allEntries = useMemo(() => buildCommandEntries(snapshot), [snapshot]);
  const filtered = useMemo(
    () => filterCommandEntries(allEntries, query),
    [allEntries, query],
  );

  const grouped = useMemo(() => {
    const map = new Map<CommandEntry['group'], CommandEntry[]>();
    for (const group of GROUP_ORDER) {
      map.set(group, []);
    }
    for (const entry of filtered) {
      map.get(entry.group)?.push(entry);
    }
    return GROUP_ORDER.map((group) => ({
      group,
      items: map.get(group) ?? [],
    })).filter((section) => section.items.length > 0);
  }, [filtered]);

  const flatOrdered = useMemo(
    () => grouped.flatMap((section) => section.items),
    [grouped],
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) {
    return null;
  }

  const executeEntry = (entry: CommandEntry) => {
    if (entry.targetRoute) {
      onNavigate(entry.targetRoute);
    } else if (entry.actionId === 'toggle_theme') {
      onToggleTheme();
    } else if (entry.actionId === 'copy_litellm') {
      onCopyLiteLlm();
    } else if (entry.actionId === 'copy_text' && entry.copyText) {
      onCopyText(entry.copyText, 'ID modèle');
    } else if (entry.actionId === 'open_shortcuts') {
      onOpenShortcuts();
    }
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) =>
        flatOrdered.length === 0 ? 0 : (prev + 1) % flatOrdered.length,
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        flatOrdered.length === 0
          ? 0
          : (prev - 1 + flatOrdered.length) % flatOrdered.length,
      );
    } else if (event.key === 'Enter' && flatOrdered[activeIndex]) {
      event.preventDefault();
      executeEntry(flatOrdered[activeIndex]);
    }
  };

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Palette de commande AI Radar Hub"
      onKeyDown={handleKeyDown}
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-lg border border-line-strong bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un modèle, une actualité, une alerte ou une action…"
            aria-label="Rechercher dans AI Radar Hub"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-ink-muted hover:bg-surface-hover hover:text-ink"
              aria-label="Effacer la recherche"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex items-center rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-ink-muted hover:text-ink"
            aria-label="Fermer la recherche"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto py-2">
          {flatOrdered.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-ink">Aucun résultat pour « {query} »</p>
              <p className="mt-1 text-xs text-ink-muted">
                Essayez « openrouter », « gemini », « zdr », « mistral » ou « yaml ».
              </p>
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="mb-2 last:mb-0">
                <div className="px-4 py-1.5 text-[11px] font-medium text-ink-muted">
                  {section.group}
                </div>
                <ul role="listbox" aria-label={section.group}>
                  {section.items.map((entry) => {
                    runningIndex += 1;
                    const idx = runningIndex;
                    const isActive = idx === activeIndex;
                    return (
                      <li key={entry.id} role="option" aria-selected={isActive}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => executeEntry(entry)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                            isActive
                              ? 'bg-accent-soft text-ink'
                              : 'text-ink-secondary hover:bg-surface-hover'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">
                              {entry.title}
                            </p>
                            <p className="truncate text-xs text-ink-muted mt-0.5">
                              {entry.subtitle}
                            </p>
                          </div>
                          {isActive ? (
                            <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                          ) : (
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted opacity-40" aria-hidden />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-surface-raised px-4 py-2 text-[11px] text-ink-muted">
          <div className="flex items-center gap-3 tabular-nums">
            <span>↑↓ Naviguer</span>
            <span>↵ Ouvrir</span>
            <span>Esc Fermer</span>
          </div>
          <span className="font-mono tabular-nums">
            {flatOrdered.length} résultat{flatOrdered.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
