import type {
  CardRequirement,
  ChangelogKind,
  DataPolicy,
  EeaStatus,
  FreeModelOffer,
  RadarSnapshot,
  RouteId,
  VerificationTier,
} from '../shared/schemas';

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatContextWindow(tokens: number): string {
  if (tokens <= 0) {
    return 'N/C';
  }
  if (tokens >= 1_000_000) {
    const millions = tokens / 1_000_000;
    const formatted = millions.toFixed(1).replace(/\.0$/, '');
    return `${formatted}M`;
  }
  if (tokens >= 1_000) {
    return `${Math.round(tokens / 1_000)}K`;
  }
  return String(tokens);
}

export function formatShortDateFr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Date inconnue';
  }
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeDateFr(iso: string, nowIso?: string): string {
  const date = new Date(iso);
  const now = nowIso ? new Date(nowIso) : new Date();
  if (Number.isNaN(date.getTime()) || Number.isNaN(now.getTime())) {
    return 'Date inconnue';
  }
  const diffHours = Math.round((date.getTime() - now.getTime()) / (1000 * 60 * 60));
  const absHours = Math.abs(diffHours);
  if (absHours < 1) {
    return 'à l’instant';
  }
  if (absHours < 24) {
    return diffHours < 0 ? `il y a ${absHours} h` : `dans ${absHours} h`;
  }
  const diffDays = Math.round(diffHours / 24);
  const absDays = Math.abs(diffDays);
  if (absDays < 30) {
    return diffDays < 0 ? `il y a ${absDays} j` : `dans ${absDays} j`;
  }
  return formatShortDateFr(iso);
}

export const CARD_REQUIREMENT_LABEL: Record<CardRequirement, string> = {
  none: 'Sans CB',
  one_time_deposit: 'Dépôt unique',
  card_trial: 'Essai CB',
  user_pays: 'Payant BYOK',
  in_app_only: 'In-app seul',
  unknown: 'À vérifier',
};

export const DATA_POLICY_LABEL: Record<DataPolicy, string> = {
  zdr: 'ZDR',
  no_training: 'Sans entraînement',
  may_train: 'Entraînement possible',
  unknown: 'Inconnu',
};

export const EEA_STATUS_LABEL: Record<EeaStatus, string> = {
  ok: 'EEE compatible',
  personal_only_no_end_users: 'Perso EEE uniquement',
  restricted: 'Restreint EEE',
  unknown: 'À vérifier',
};

export const VERIFICATION_TIER_LABEL: Record<VerificationTier, string> = {
  verified_api: 'API vérifiée',
  official_rss: 'RSS officiel',
  community_feed: 'Flux communautaire',
  web_lead: 'Piste web',
  local_probe: 'Sonde locale',
};

export const CHANGELOG_KIND_LABEL: Record<ChangelogKind, string> = {
  new_free: 'Nouveau gratuit',
  promo: 'Promo',
  quota_cut: 'Baisse quota',
  retired: 'Fin / Retrait',
  policy_alert: 'Alerte CGU',
};

export interface CommandEntry {
  id: string;
  group: 'Navigation' | 'Modèles gratuits' | 'Actualités' | 'Alertes' | 'Actions';
  title: string;
  subtitle: string;
  targetRoute?: RouteId;
  actionId?: 'toggle_theme' | 'copy_litellm' | 'copy_text' | 'open_shortcuts';
  copyText?: string;
  keywords: string;
}

export function buildCommandEntries(snapshot: RadarSnapshot): CommandEntry[] {
  const nav: CommandEntry[] = [
    {
      id: 'nav-overview',
      group: 'Navigation',
      title: 'Vue d’ensemble',
      subtitle: 'Tableau de bord Bento, KPIs et radar express',
      targetRoute: 'overview',
      keywords: 'accueil home bento overview kpi',
    },
    {
      id: 'nav-gratuits',
      group: 'Navigation',
      title: 'Explorateur Gratuités',
      subtitle: 'Catalogue filtrable des APIs LLM gratuites et quotas',
      targetRoute: 'gratuits',
      keywords: 'api llm free sans cb quota openrouter gemini',
    },
    {
      id: 'nav-actus',
      group: 'Navigation',
      title: 'Fil d’actualité IA',
      subtitle: 'Veille dédupliquée et résumée en français',
      targetRoute: 'actus',
      keywords: 'news rss veille articles',
    },
    {
      id: 'nav-alertes',
      group: 'Navigation',
      title: 'Chronologie & Alertes',
      subtitle: 'Nouveautés, promos et fins de gratuité',
      targetRoute: 'alertes',
      keywords: 'changelog retrait promo expiration',
    },
    {
      id: 'nav-comparateur',
      group: 'Navigation',
      title: 'Comparateur & Harnais',
      subtitle: 'Qualité × contexte et matrice des harnais IA',
      targetRoute: 'comparateur',
      keywords: 'graphique benchmark opencode pi cline',
    },
    {
      id: 'nav-generateur',
      group: 'Navigation',
      title: 'Générateur de configs',
      subtitle: 'litellm_config.yaml, routeur JSON et AGENTS.md',
      targetRoute: 'generateur',
      keywords: 'yaml json litellm omniroute agents export',
    },
    {
      id: 'nav-astuces',
      group: 'Navigation',
      title: 'Astuces & Bonnes pratiques',
      subtitle: 'Fiches actionnables : quotas, tokens, prompts, harnais, sécurité, local',
      targetRoute: 'astuces',
      keywords: 'astuces tips bonnes pratiques quotas tokens prompts harnais securite local mcp skill',
    },
    {
      id: 'nav-statut',
      group: 'Navigation',
      title: 'Santé & Conformité',
      subtitle: 'Sources suivies, liste noire 2026 et cadre EEE',
      targetRoute: 'statut',
      keywords: 'status health rgpd eee cloudflare',
    },
  ];

  const models: CommandEntry[] = snapshot.offers.map((offer) => ({
    id: `model-${offer.id}`,
    group: 'Modèles gratuits',
    title: `${offer.provider} · ${offer.modelName}`,
    subtitle: `${formatContextWindow(offer.contextTokens)} · ${CARD_REQUIREMENT_LABEL[offer.card_requirement]} · ${DATA_POLICY_LABEL[offer.data_policy]}`,
    targetRoute: 'gratuits',
    keywords: `${offer.provider} ${offer.modelName} ${offer.modelId} ${offer.data_policy} ${offer.card_requirement} ${offer.useCases.join(' ')}`,
  }));

  const quickCopyFreeIds: CommandEntry[] = snapshot.offers
    .filter((offer) => offer.card_requirement === 'none' && /:free$/i.test(offer.modelId))
    .slice(0, 8)
    .map((offer) => ({
      id: `copy-${offer.id}`,
      group: 'Actions',
      title: `Copier ID : ${offer.modelId}`,
      subtitle: `${offer.provider} · ${formatContextWindow(offer.contextTokens)} · Sans CB`,
      actionId: 'copy_text',
      copyText: offer.modelId,
      keywords: `copier copy id free ${offer.provider} ${offer.modelId}`,
    }));

  const news: CommandEntry[] = snapshot.news.map((item) => ({
    id: `news-${item.id}`,
    group: 'Actualités',
    title: item.title,
    subtitle: `${item.sourceName} · ${item.tags.join(', ')}`,
    targetRoute: 'actus',
    keywords: `${item.title} ${item.sourceName} ${item.tags.join(' ')} ${item.summaryFr}`,
  }));

  const alerts: CommandEntry[] = snapshot.changelog.map((event) => ({
    id: `alert-${event.id}`,
    group: 'Alertes',
    title: event.title,
    subtitle: `${CHANGELOG_KIND_LABEL[event.kind]} · ${event.provider}`,
    targetRoute: 'alertes',
    keywords: `${event.title} ${event.provider} ${CHANGELOG_KIND_LABEL[event.kind]} ${event.detail}`,
  }));

  const actions: CommandEntry[] = [
    {
      id: 'action-theme',
      group: 'Actions',
      title: 'Basculer le thème Clair / Sombre',
      subtitle: 'Obsidian Technical ↔ Paper Engineering',
      actionId: 'toggle_theme',
      keywords: 'dark light theme obsidian paper mode sombre clair',
    },
    {
      id: 'action-litellm',
      group: 'Actions',
      title: 'Copier la config litellm_config.yaml',
      subtitle: 'Exporte les modèles sans CB actifs vers le presse-papiers',
      actionId: 'copy_litellm',
      keywords: 'yaml litellm copy copier export config',
    },
    {
      id: 'action-shortcuts',
      group: 'Actions',
      title: 'Afficher les raccourcis clavier (?)',
      subtitle: 'Navigation rapide j/k, recherche /, favoris f, lu m, thème t',
      actionId: 'open_shortcuts',
      keywords: 'raccourcis shortcuts aide help clavier ?',
    },
    ...quickCopyFreeIds,
  ];

  return [...nav, ...actions, ...models, ...news, ...alerts];
}

export function filterCommandEntries(
  entries: CommandEntry[],
  query: string,
): CommandEntry[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return entries;
  }
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    const haystack = `${entry.title} ${entry.subtitle} ${entry.group} ${entry.keywords}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export function buildLiteLlmYamlPreview(offers: FreeModelOffer[]): string {
  const noCard = offers.filter(
    (offer) => offer.card_requirement === 'none' && offer.openaiCompat,
  );
  const selected = noCard.slice(0, 5);
  const lines = [
    '# AI Radar Hub — Extrait litellm_config.yaml (modèles sans CB actifs)',
    'model_list:',
  ];
  for (const offer of selected) {
    const slug = offer.id.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
    lines.push(`  - model_name: free-${slug}`);
    lines.push(`    litellm_params:`);
    lines.push(`      model: openai/${offer.modelId}`);
    lines.push(`      api_key: os.environ/${offer.provider.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_API_KEY`);
  }
  lines.push('router_settings:');
  lines.push('  routing_strategy: simple-shuffle');
  lines.push('  num_retries: 2');
  return lines.join('\n');
}
