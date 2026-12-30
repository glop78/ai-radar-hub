import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import type { ChangelogEvent, ChangelogKind, RadarAlert } from '../../shared/schemas';
import {
  buildWebhookPreview,
  filterChangelogByKind,
  formatCountdownLabel,
  summarizeDailyDiff,
  type WebhookChannel,
} from '../../utils/alertes';
import {
  CHANGELOG_KIND_LABEL,
  formatShortDateFr,
  isSafeHttpUrl,
} from '../../utils/radar';

interface AlertesViewProps {
  changelog: ChangelogEvent[];
  alerts: RadarAlert[];
  isLive: boolean;
  referenceDate: string;
  onNotify: (message: string) => void;
}

const KIND_FILTERS: Array<{ id: 'all' | ChangelogKind; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'new_free', label: 'Nouveaux gratuits' },
  { id: 'promo', label: 'Promos' },
  { id: 'quota_cut', label: 'Baisses quota' },
  { id: 'retired', label: 'Retraits' },
  { id: 'policy_alert', label: 'Alertes CGU' },
];

const CHANNELS: Array<{ id: WebhookChannel; label: string }> = [
  { id: 'ntfy', label: 'ntfy.sh' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'discord', label: 'Discord' },
  { id: 'webhook', label: 'Webhook HMAC' },
];

export function AlertesView({
  changelog,
  alerts,
  isLive,
  referenceDate,
  onNotify,
}: AlertesViewProps) {
  const [kindFilter, setKindFilter] = useState<'all' | ChangelogKind>('all');
  const [channel, setChannel] = useState<WebhookChannel>('ntfy');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const nowIso = `${referenceDate}T12:00:00.000Z`;
  const diff = useMemo(() => summarizeDailyDiff(changelog), [changelog]);
  const filtered = useMemo(
    () => filterChangelogByKind(changelog, kindFilter),
    [changelog, kindFilter],
  );
  const webhook = useMemo(
    () => buildWebhookPreview(channel, alerts[0] ?? null),
    [channel, alerts],
  );

  const copyValue = (value: string, key: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(key);
    onNotify(`${label} copié`);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-5">
      <div className="border-b border-line pb-4">
        <p className={`text-xs ${isLive ? 'text-accent' : 'text-amber'}`}>
          {isLive
            ? `Diff catalogue vérifié · ${alerts.length} alerte(s) active(s)`
            : 'Snapshot démo (hors-ligne) · alertes illustratives'}
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-ink">
          Chronologie promos, baisses de quota &amp; alertes
        </h1>
      </div>

      {/* Synthetic daily diff summary */}
      <section
        aria-label="Synthèse du diff catalogue"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
      >
        {[
          { label: 'Total événements', value: diff.total, tone: 'text-ink' },
          { label: 'Nouveaux gratuits', value: diff.new_free, tone: 'text-accent' },
          { label: 'Promos', value: diff.promo, tone: 'text-cyan' },
          { label: 'Baisses quota', value: diff.quota_cut, tone: 'text-amber' },
          { label: 'Retraits', value: diff.retired, tone: 'text-coral' },
          { label: 'Alertes CGU', value: diff.policy_alert, tone: 'text-amber' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-lg border border-line bg-surface p-3.5">
            <p className="text-[11px] text-ink-muted">{stat.label}</p>
            <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${stat.tone}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Timeline */}
        <section className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par type d'événement">
            {KIND_FILTERS.map((f) => {
              const active = kindFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setKindFilter(f.id)}
                  className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:text-ink'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-line bg-surface divide-y divide-line">
            {filtered.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-ink-muted">
                Aucun événement pour cette catégorie.
              </p>
            ) : (
              filtered.map((event) => {
                const countdown = formatCountdownLabel(event.expires_at, nowIso);
                const kindTone =
                  event.kind === 'new_free'
                    ? 'text-accent'
                    : event.kind === 'retired'
                      ? 'text-coral'
                      : event.kind === 'promo'
                        ? 'text-cyan'
                        : 'text-amber';

                return (
                  <article key={event.id} className="p-4 sm:p-5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-2">
                        <span className={`font-medium ${kindTone}`}>
                          {CHANGELOG_KIND_LABEL[event.kind]}
                        </span>
                        <span className="text-ink-muted" aria-hidden="true">·</span>
                        <span className="text-ink-secondary">{event.provider}</span>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                        {formatShortDateFr(event.occurredAt)}
                      </span>
                    </div>

                    <h2 className="text-sm font-semibold text-ink">{event.title}</h2>
                    <p className="text-xs leading-relaxed text-ink-secondary">{event.detail}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                      <span
                        className={`font-mono tabular-nums ${
                          countdown.expired
                            ? 'text-coral'
                            : countdown.hasDeadline
                              ? 'text-amber'
                              : 'text-ink-muted'
                        }`}
                      >
                        Échéance : {countdown.label}
                      </span>
                      {isSafeHttpUrl(event.source_url) && (
                        <a
                          href={event.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                        >
                          <span>Source</span>
                          <ArrowUpRight className="h-3 w-3" aria-hidden />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* Copy-only notification payload preview */}
        <section className="lg:col-span-5 rounded-lg border border-line bg-surface p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Modèles de notification (aperçu copie uniquement)
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Aucun envoi automatique depuis le navigateur : copiez le curl ou le payload JSON
              pour vos workflows CI/serveur.
            </p>
          </div>

          <div className="flex flex-wrap gap-1 border-b border-line pb-2.5">
            {CHANNELS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChannel(ch.id)}
                className={`h-8 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  channel === ch.id
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>

          <p className="rounded-md border border-line bg-surface-raised p-3 text-xs leading-relaxed text-ink-secondary">
            {webhook.securityNote}
          </p>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-ink-muted">Commande curl</span>
              <button
                type="button"
                onClick={() => copyValue(webhook.curl, 'curl', 'Commande curl')}
                className="inline-flex h-7 items-center gap-1 rounded border border-line bg-surface-raised px-2 text-[11px] text-ink hover:border-line-strong"
              >
                {copiedKey === 'curl' ? <Check className="h-3 w-3 text-accent" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />}
                <span>{copiedKey === 'curl' ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
            <pre className="overflow-x-auto rounded-md border border-line bg-canvas p-3 font-mono text-[11px] leading-relaxed text-ink">
              <code>{webhook.curl}</code>
            </pre>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-ink-muted">Payload JSON</span>
              <button
                type="button"
                onClick={() => copyValue(webhook.payloadJson, 'json', 'Payload JSON')}
                className="inline-flex h-7 items-center gap-1 rounded border border-line bg-surface-raised px-2 text-[11px] text-ink hover:border-line-strong"
              >
                {copiedKey === 'json' ? <Check className="h-3 w-3 text-accent" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />}
                <span>{copiedKey === 'json' ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
            <pre className="overflow-x-auto rounded-md border border-line bg-canvas p-3 font-mono text-[11px] leading-relaxed text-ink">
              <code>{webhook.payloadJson}</code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
