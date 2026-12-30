import {
  Activity,
  Bell,
  FileCode2,
  GitCompareArrows,
  LayoutDashboard,
  Layers,
  Lightbulb,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  X,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { RouteId } from '../shared/schemas';

export interface NavItem {
  id: RouteId;
  label: string;
  shortLabel: string;
  path: string;
  phaseNote: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Vue d’ensemble',
    shortLabel: 'Accueil',
    path: '/',
    phaseNote: 'M1',
    icon: LayoutDashboard,
  },
  {
    id: 'gratuits',
    label: 'Gratuités LLM',
    shortLabel: 'Gratuités',
    path: '/gratuits',
    phaseNote: 'M2',
    icon: Layers,
  },
  {
    id: 'actus',
    label: 'Actualités IA',
    shortLabel: 'Actus',
    path: '/actus',
    phaseNote: 'M3',
    icon: Newspaper,
  },
  {
    id: 'alertes',
    label: 'Alertes & Promos',
    shortLabel: 'Alertes',
    path: '/alertes',
    phaseNote: 'M4',
    icon: Bell,
  },
  {
    id: 'comparateur',
    label: 'Comparateur',
    shortLabel: 'Comparer',
    path: '/comparateur',
    phaseNote: 'M5',
    icon: GitCompareArrows,
  },
  {
    id: 'generateur',
    label: 'Générateur',
    shortLabel: 'Configs',
    path: '/generateur',
    phaseNote: 'M6',
    icon: FileCode2,
  },
  {
    id: 'astuces',
    label: 'Astuces pratiques',
    shortLabel: 'Astuces',
    path: '/astuces',
    phaseNote: 'M8',
    icon: Lightbulb,
  },
  {
    id: 'statut',
    label: 'Santé & Sources',
    shortLabel: 'Statut',
    path: '/statut',
    phaseNote: 'M7',
    icon: Activity,
  },
];

interface SidebarProps {
  activeRoute: RouteId;
  collapsed: boolean;
  mobileOpen: boolean;
  onSelectRoute: (route: RouteId) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeRoute,
  collapsed,
  mobileOpen,
  onSelectRoute,
  onToggleCollapse,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (route: RouteId) => {
    onSelectRoute(route);
    onCloseMobile();
  };

  const renderContent = (isMobile: boolean) => {
    const isNarrow = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-surface border-r border-line">
        <div
          className={`flex h-14 shrink-0 items-center border-b border-line ${
            isNarrow ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
            aria-label="AI Radar Hub — Aller à la vue d'ensemble"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface-raised text-accent">
              <Radar className="h-4 w-4" aria-hidden />
            </span>
            {!isNarrow && (
              <span className="font-display text-sm font-semibold tracking-tight text-ink whitespace-nowrap">
                AI Radar Hub
              </span>
            )}
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="flex h-9 w-9 items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              aria-label="Fermer le menu de navigation"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        <nav
          aria-label="Navigation principale"
          className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                title={isNarrow ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`group flex w-full items-center rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isNarrow
                    ? 'justify-center h-10 px-0'
                    : 'justify-between h-10 px-3'
                } ${
                  active
                    ? 'bg-accent-soft text-accent font-medium'
                    : 'text-ink-secondary hover:bg-surface-hover hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-accent' : 'text-ink-muted group-hover:text-ink'
                    }`}
                    aria-hidden
                  />
                  {!isNarrow && (
                    <span className="text-sm whitespace-nowrap truncate">
                      {item.label}
                    </span>
                  )}
                </span>
                {!isNarrow && (
                  <span className="font-mono text-[11px] tabular-nums text-ink-muted shrink-0">
                    {item.phaseNote}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-line p-3 space-y-2.5">
          {!isNarrow && (
            <div className="px-1 text-xs leading-relaxed text-ink-muted">
              <p className="font-medium text-ink-secondary">Architecture 3 modes</p>
              <p className="tabular-nums mt-0.5">0 € strict · EEE transparent</p>
            </div>
          )}

          {!isMobile && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={`flex h-9 w-full items-center rounded-md text-xs text-ink-muted hover:bg-surface-hover hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                isNarrow ? 'justify-center' : 'justify-between px-2.5'
              }`}
              aria-label={collapsed ? 'Déplier la barre latérale' : 'Réduire la barre latérale'}
            >
              {!isNarrow && <span className="whitespace-nowrap">Réduire le menu</span>}
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden />
              ) : (
                <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden />
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-150 ${
          collapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu principal">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
