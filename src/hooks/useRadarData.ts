import { useEffect, useState } from 'react';
import { DEMO_SNAPSHOT } from '../data/demoSnapshot';
import {
  loadRadarSnapshot,
  type DataSourceMode,
} from '../services/radarClient';
import type { RadarSnapshot } from '../shared/schemas';

export interface UseRadarDataState {
  snapshot: RadarSnapshot;
  dataSourceMode: DataSourceMode;
  loading: boolean;
  loadError: string | null;
}

export function useRadarData(): UseRadarDataState {
  const [snapshot, setSnapshot] = useState<RadarSnapshot>(DEMO_SNAPSHOT);
  const [dataSourceMode, setDataSourceMode] = useState<DataSourceMode>('offline_demo');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const staticModeOnly = import.meta.env.VITE_STATIC_MODE === 'true';

    loadRadarSnapshot({
      signal: controller.signal,
      staticModeOnly,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setSnapshot(result.snapshot);
          setDataSourceMode(result.dataSourceMode);
          setLoadError(result.error);
        }
      })
      .catch(() => {
        // Ignore aborted requests on unmount.
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  return { snapshot, dataSourceMode, loading, loadError };
}
