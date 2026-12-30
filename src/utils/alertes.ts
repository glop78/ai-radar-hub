import type { ChangelogEvent, ChangelogKind, RadarAlert } from '../shared/schemas.ts';

export type WebhookChannel = 'ntfy' | 'telegram' | 'discord' | 'webhook';

export interface CountdownInfo {
  label: string;
  expired: boolean;
  hasDeadline: boolean;
}

export function formatCountdownLabel(
  expiresAt: string | null | undefined,
  nowIso?: string,
): CountdownInfo {
  if (!expiresAt) {
    return { label: 'durée non garantie', expired: false, hasDeadline: false };
  }
  const targetMs = Date.parse(expiresAt);
  const nowMs = nowIso ? Date.parse(nowIso) : Date.now();
  if (Number.isNaN(targetMs) || Number.isNaN(nowMs)) {
    return { label: 'durée non garantie', expired: false, hasDeadline: false };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { label: 'Expiré', expired: true, hasDeadline: true };
  }

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 24) {
    return {
      label: `Expire dans ${Math.max(1, hours)} h`,
      expired: false,
      hasDeadline: true,
    };
  }
  const days = Math.ceil(hours / 24);
  return {
    label: `J-${days}`,
    expired: false,
    hasDeadline: true,
  };
}

export function filterChangelogByKind(
  events: ChangelogEvent[],
  kind: 'all' | ChangelogKind,
): ChangelogEvent[] {
  const list = kind === 'all' ? events : events.filter((e) => e.kind === kind);
  return [...list].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}

export interface DailyDiffSummary {
  total: number;
  new_free: number;
  promo: number;
  quota_cut: number;
  retired: number;
  policy_alert: number;
}

export function summarizeDailyDiff(events: ChangelogEvent[]): DailyDiffSummary {
  const summary: DailyDiffSummary = {
    total: events.length,
    new_free: 0,
    promo: 0,
    quota_cut: 0,
    retired: 0,
    policy_alert: 0,
  };
  for (const event of events) {
    summary[event.kind] += 1;
  }
  return summary;
}

export interface WebhookPreviewResult {
  channel: WebhookChannel;
  endpointHint: string;
  securityNote: string;
  curl: string;
  payloadJson: string;
}

export function buildWebhookPreview(
  channel: WebhookChannel,
  sampleAlert: RadarAlert | null,
): WebhookPreviewResult {
  const title = sampleAlert?.title ?? 'AI Radar Hub · Alerte quota LLM';
  const body = sampleAlert?.message ?? 'Changement détecté sur une offre API LLM gratuite.';
  const severity = sampleAlert?.severity ?? 'medium';

  if (channel === 'ntfy') {
    const payload = {
      topic: 'ai-radar-<SUFFIXE_ALEATOIRE_24_CHARS>',
      title,
      message: body,
      priority: severity === 'high' ? 4 : 3,
      tags: ['robot', severity === 'high' ? 'warning' : 'information_source'],
    };
    const curl = [
      `curl -X POST "https://ntfy.sh" \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -d '${JSON.stringify(payload)}'`,
    ].join('\n');
    return {
      channel,
      endpointHint: 'https://ntfy.sh/<topic-aléatoire>',
      securityNote:
        'Utilisez un nom de topic long et aléatoire (les topics ntfy.sh publics sont lisibles par quiconque devine leur nom).',
      curl,
      payloadJson: JSON.stringify(payload, null, 2),
    };
  }

  if (channel === 'telegram') {
    const payload = {
      chat_id: '<TELEGRAM_CHAT_ID>',
      text: `${title}\n${body}`,
      disable_web_page_preview: true,
    };
    const curl = [
      `curl -X POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/sendMessage" \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -d '${JSON.stringify(payload)}'`,
    ].join('\n');
    return {
      channel,
      endpointHint: 'api.telegram.org/bot$TELEGRAM_BOT_TOKEN/sendMessage',
      securityNote:
        'Stockez TELEGRAM_BOT_TOKEN uniquement dans les secrets CI/serveur, jamais côté client.',
      curl,
      payloadJson: JSON.stringify(payload, null, 2),
    };
  }

  if (channel === 'discord') {
    const payload = {
      username: 'AI Radar Hub',
      embeds: [
        {
          title,
          description: body,
          color: severity === 'high' ? 14835284 : 3462041,
        },
      ],
    };
    const curl = [
      `curl -X POST "$DISCORD_WEBHOOK_URL" \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -d '${JSON.stringify(payload)}'`,
    ].join('\n');
    return {
      channel,
      endpointHint: '$DISCORD_WEBHOOK_URL',
      securityNote:
        'Conservez l’URL webhook Discord hors du dépôt Git (variable secrète serveur uniquement).',
      curl,
      payloadJson: JSON.stringify(payload, null, 2),
    };
  }

  const payload = {
    schema: 'ai-radar-hub/alert/v1',
    severity,
    title,
    message: body,
    provider: sampleAlert?.provider ?? 'System',
    detectedAt: sampleAlert?.detectedAt ?? new Date().toISOString(),
  };
  const curl = [
    `curl -X POST "$RADAR_WEBHOOK_URL" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -H "X-Radar-Signature: sha256=<HMAC_HEX>" \\`,
    `  -d '${JSON.stringify(payload)}'`,
  ].join('\n');
  return {
    channel,
    endpointHint: '$RADAR_WEBHOOK_URL',
    securityNote:
      'Vérifiez la signature HMAC SHA-256 côté récepteur et autorisez uniquement https://.',
    curl,
    payloadJson: JSON.stringify(payload, null, 2),
  };
}
