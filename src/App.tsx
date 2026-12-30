import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';
import { CommandPalette } from './components/CommandPalette';
import { ModuleView } from './components/ModuleScaffold';
import { OverviewView } from './components/OverviewView';
import { ShortcutsModal } from './components/ShortcutsModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { useRadarData } from './hooks/useRadarData';
import { useTheme } from './hooks/useTheme';
import { DATA_SOURCE_LABELS } from './services/radarClient';
import { RouteIdSchema, type RouteId } from './shared/schemas';
import { buildLiteLlmYamlPreview } from './utils/radar';

function getInitialRoute(): RouteId {
  if (typeof window === 'undefined') {
    return 'overview';
  }
  const hash = window.location.hash.replace(/^#\/?/, '');
  const parsed = RouteIdSchema.safeParse(hash);
  return parsed.success ? parsed.data : 'overview';
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas px-4 text-ink">
          <div className="max-w-md rounded-lg border border-line bg-surface p-6 text-center space-y-3">
            <h1 className="text-lg font-semibold">Erreur d’affichage inattendue</h1>
            <p className="text-sm text-ink-secondary">
              Rechargez la page pour réinitialiser l’interface AI Radar Hub.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-9 rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink"
            >
              Recharger
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const { theme, setTheme, toggleTheme } = useTheme();
  const { snapshot, dataSourceMode } = useRadarData();
  const [activeRoute, setActiveRoute] = useState<RouteId>(getInitialRoute);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2200);
  }, []);

  const navigate = useCallback((route: RouteId) => {
    setActiveRoute(route);
    if (typeof window !== 'undefined') {
      const nextHash = route === 'overview' ? '' : `#/${route}`;
      const nextSearch = route === 'gratuits' ? window.location.search : '';
      const targetUrl = `${window.location.pathname}${nextSearch}${nextHash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (targetUrl !== currentUrl) {
        window.history.replaceState(null, '', targetUrl);
      }
    }
  }, []);

  const copyText = useCallback(
    (text: string, label: string) => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      notify(`${label} copié`);
    },
    [notify],
  );

  const handleCopyLiteLlm = useCallback(() => {
    const yaml = buildLiteLlmYamlPreview(snapshot.offers);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(yaml).catch(() => {});
    }
    setCopiedYaml(true);
    notify('litellm_config.yaml copié');
    window.setTimeout(() => setCopiedYaml(false), 2000);
  }, [snapshot.offers, notify]);

  useEffect(() => {
    const onHashChange = () => setActiveRoute(getInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShortcutsOpen(false);
        setCommandOpen((prev) => !prev);
        return;
      }

      if (isTyping || commandOpen) {
        return;
      }

      if (event.key === '/') {
        event.preventDefault();
        setShortcutsOpen(false);
        setCommandOpen(true);
      } else if (event.key === '?') {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (event.key.toLowerCase() === 't' && !event.metaKey && !event.ctrlKey) {
        toggleTheme();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandOpen, toggleTheme]);

  return (
    <AppErrorBoundary>
      <div className="flex min-h-screen bg-canvas text-ink">
        <Sidebar
          activeRoute={activeRoute}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          onSelectRoute={navigate}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            activeRoute={activeRoute}
            theme={theme}
            dataSourceMode={dataSourceMode}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenCommand={() => setCommandOpen(true)}
            onToggleTheme={toggleTheme}
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {activeRoute === 'overview' ? (
              <OverviewView
                snapshot={snapshot}
                copiedYaml={copiedYaml}
                onNavigate={navigate}
                onCopyLiteLlm={handleCopyLiteLlm}
              />
            ) : (
              <ModuleView
                route={activeRoute}
                snapshot={snapshot}
                theme={theme}
                onApplyTheme={setTheme}
                onNotify={notify}
              />
            )}
          </main>

          <footer className="border-t border-line px-4 py-3 text-xs text-ink-muted sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2">
              <span>
                AI Radar Hub · 0 € strict · {DATA_SOURCE_LABELS[dataSourceMode]}
                {snapshot.snapshotMode === 'live_cache' && (snapshot.verifiedSourcesCount ?? 0) > 0
                  ? ` (${snapshot.verifiedSourcesCount} sources)`
                  : ' · Snapshot démo'}
              </span>
              <span className="tabular-nums">
                Raccourcis : ⌘K / / recherche · T thème · ? aide
              </span>
            </div>
          </footer>
        </div>

        <CommandPalette
          open={commandOpen}
          snapshot={snapshot}
          onClose={() => setCommandOpen(false)}
          onNavigate={navigate}
          onToggleTheme={toggleTheme}
          onCopyLiteLlm={handleCopyLiteLlm}
          onCopyText={copyText}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 right-4 z-50 rounded-md border border-line-strong bg-surface-raised px-3.5 py-2 text-xs font-medium text-ink shadow-lg"
          >
            {toast}
          </div>
        )}
      </div>
    </AppErrorBoundary>
  );
}
