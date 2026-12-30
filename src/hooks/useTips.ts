import { useEffect, useState } from 'react';
import { TipsFileSchema, type TipCard } from '../shared/schemas';

export function useTips(): { tips: TipCard[]; loading: boolean } {
  const [tips, setTips] = useState<TipCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const base = import.meta.env.BASE_URL || '/';
    const prefix = base.endsWith('/') ? base : `${base}/`;

    fetch(`${prefix}data/tips.json`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (controller.signal.aborted) return;
        const parsed = TipsFileSchema.safeParse(payload);
        if (parsed.success) {
          setTips(parsed.data);
        }
      })
      .catch(() => {
        // Keep graceful empty state offline
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  return { tips, loading };
}
