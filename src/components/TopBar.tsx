import { Menu, Moon, Search, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { DATA_SOURCE_LABELS, type DataSourceMode } from '../services/radarClient';
import type { RouteId } from '../shared/schemas';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  activeRoute: RouteId;
  theme: ThemeMode;
  dataSourceMode: DataSourceMode;
  onOpenMobileMenu: () => void;
  onOpenCommand: () => void;
  onToggleTheme: () => void;
}

export function TopBar({
  activeRoute,
  theme,
  dataSourceMode,
  onOpenMobileMenu,
  onOpenCommand,
  onToggleTheme,
}: TopBarProps) {
  const currentNav = NAV_ITEMS.find((item) => item.id === activeRoute) ?? NAV_ITEMS[0];

  const sourceColor =
    dataSourceMode === 'api_live'
      ? 'text-accent'
      : dataSourceMode === 'static_verified'
        ? 'text-ink-secondary'
        : 'text-ink-muted';

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-canvas/90 px-4 sm:px-6 backdrop-blur-sm">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex lg:hidden h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Ouvrir le menu de navigation"
        >
          <Menu className="h-4 w-4" aria-hidden />
        </button>

        <nav aria-label="Fil d'Ariane" className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-ink-muted whitespace-nowrap shrink-0">
            AI Radar Hub
          </span>
          <span className="hidden sm:inline text-ink-muted" aria-hidden="true">
            /
          </span>
          <span className="font-display font-semibold text-ink truncate whitespace-nowrap">
            {currentNav.label}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <span
          className={`hidden md:inline-block font-mono text-[11px] font-medium whitespace-nowrap shrink-0 tabular-nums ${sourceColor}`}
          title="Source de données active"
          data-testid="data-source-badge"
        >
          {DATA_SOURCE_LABELS[dataSourceMode]}
        </span>
        <button
          type="button"
          onClick={onOpenCommand}
          className="flex h-9 items-center gap-3 rounded-md border border-line bg-surface px-3 text-sm text-ink-muted hover:border-line-strong hover:text-ink transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Ouvrir la recherche globale (Cmd+K)"
        >
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="hidden sm:inline">Rechercher…</span>
          <kbd className="hidden md:inline-flex items-center rounded border border-line/70 bg-canvas/60 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-ink-muted">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex h-9 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm text-ink-secondary hover:border-line-strong hover:text-ink transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label={
            theme === 'dark'
              ? 'Activer le thème clair Paper Engineering'
              : 'Activer le thème sombre Obsidian Technical'
          }
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 shrink-0" aria-hidden />
          ) : (
            <Moon className="h-4 w-4 shrink-0" aria-hidden />
          )}
          <span className="hidden sm:inline text-xs font-medium">
            {theme === 'dark' ? 'Paper' : 'Obsidian'}
          </span>
        </button>
      </div>
    </header>
  );
}
