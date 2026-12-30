import type { RadarSnapshot, RouteId } from '../shared/schemas';
import { ActusView } from './actus/ActusView';
import { AlertesView } from './alertes/AlertesView';
import { AstucesView } from './astuces/AstucesView';
import { ComparateurView } from './comparateur/ComparateurView';
import { GenerateurView } from './generateur/GenerateurView';
import { GratuitsView } from './gratuits/GratuitsView';
import { StatutView } from './statut/StatutView';

interface ModuleViewProps {
  route: Exclude<RouteId, 'overview'>;
  snapshot: RadarSnapshot;
  theme: 'dark' | 'light';
  onApplyTheme: (theme: 'dark' | 'light') => void;
  onNotify: (message: string) => void;
}

export function ModuleView({
  route,
  snapshot,
  theme,
  onApplyTheme,
  onNotify,
}: ModuleViewProps) {
  const isLive = snapshot.snapshotMode === 'live_cache' && (snapshot.verifiedSourcesCount ?? 0) > 0;

  if (route === 'gratuits') {
    return (
      <GratuitsView
        offers={snapshot.offers}
        changelog={snapshot.changelog}
        generatedAt={snapshot.generatedAt}
        isLive={isLive}
        onNotify={onNotify}
      />
    );
  }

  if (route === 'actus') {
    return (
      <ActusView
        news={snapshot.news}
        isLive={isLive}
        referenceDate={snapshot.referenceDate}
        onNotify={onNotify}
      />
    );
  }

  if (route === 'alertes') {
    return (
      <AlertesView
        changelog={snapshot.changelog}
        alerts={snapshot.alerts ?? []}
        isLive={isLive}
        referenceDate={snapshot.referenceDate}
        onNotify={onNotify}
      />
    );
  }

  if (route === 'comparateur') {
    return (
      <ComparateurView
        offers={snapshot.offers}
        isLive={isLive}
      />
    );
  }

  if (route === 'generateur') {
    return (
      <GenerateurView
        offers={snapshot.offers}
        isLive={isLive}
        onNotify={onNotify}
      />
    );
  }

  if (route === 'astuces') {
    return <AstucesView onNotify={onNotify} />;
  }

  return (
    <StatutView
      snapshot={snapshot}
      theme={theme}
      onApplyTheme={onApplyTheme}
      onNotify={onNotify}
    />
  );
}
