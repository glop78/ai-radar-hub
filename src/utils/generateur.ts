import type { FreeModelOffer } from '../shared/schemas.ts';

export type PrivacyFilterMode = 'any' | 'no_training_or_zdr' | 'zdr';
export type RouterFormatMode = 'free-llm-proxy-router' | 'omniroute';

export interface GeneratorOptions {
  onlyNoCard: boolean;
  privacyMode: PrivacyFilterMode;
  minCtx: number;
  includeOllamaFallback: boolean;
  routerFormat: RouterFormatMode;
  maxModels: number;
}

export const DEFAULT_GENERATOR_OPTIONS: GeneratorOptions = {
  onlyNoCard: true,
  privacyMode: 'any',
  minCtx: 32000,
  includeOllamaFallback: true,
  routerFormat: 'free-llm-proxy-router',
  maxModels: 6,
};

function inferBaseUrl(offer: FreeModelOffer): string {
  const hay = `${offer.provider} ${offer.source_url}`.toLowerCase();
  if (hay.includes('openrouter')) return 'https://openrouter.ai/api/v1';
  if (hay.includes('groq')) return 'https://api.groq.com/openai/v1';
  if (hay.includes('google') || hay.includes('gemini')) {
    return 'https://generativelanguage.googleapis.com/v1beta/openai';
  }
  if (hay.includes('cloudflare')) {
    return 'https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai/v1';
  }
  if (hay.includes('ollama') || hay.includes('local')) {
    return 'http://localhost:11434/v1';
  }
  return 'https://api.example.com/v1';
}

function inferEnvVar(provider: string): string {
  const cleaned = provider
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${cleaned || 'LLM'}_API_KEY`;
}

export function selectEligibleModels(
  offers: FreeModelOffer[],
  options: GeneratorOptions,
): FreeModelOffer[] {
  const filtered = offers.filter((offer) => {
    if (!offer.openaiCompat) return false;
    if (options.onlyNoCard && offer.card_requirement !== 'none') return false;
    if (options.privacyMode === 'zdr' && offer.data_policy !== 'zdr') return false;
    if (
      options.privacyMode === 'no_training_or_zdr' &&
      offer.data_policy !== 'zdr' &&
      offer.data_policy !== 'no_training'
    ) {
      return false;
    }
    if (options.minCtx > 0 && offer.contextTokens < options.minCtx) return false;
    return true;
  });

  return [...filtered]
    .sort((a, b) => b.contextTokens - a.contextTokens)
    .slice(0, Math.max(1, Math.min(options.maxModels, 20)));
}

export function generateLiteLlmYaml(
  offers: FreeModelOffer[],
  options: GeneratorOptions,
): string {
  const selected = selectEligibleModels(offers, options);
  const aliases = selected.map((o) => `free-${o.id.replace(/[^a-z0-9-]/gi, '-').toLowerCase()}`);

  const lines: string[] = [
    '# AI Radar Hub — litellm_config.yaml (généré depuis les offres filtrées)',
    '# Note multi-tours : sur les modèles de raisonnement (DeepSeek-R1, Qwen Thinking),',
    '# préservez `reasoning_content` dans l’historique des messages assistant entre appels outils.',
    'model_list:',
  ];

  for (let i = 0; i < selected.length; i++) {
    const offer = selected[i];
    lines.push(`  - model_name: ${aliases[i]}`);
    lines.push('    litellm_params:');
    lines.push(`      model: openai/${offer.modelId}`);
    lines.push(`      api_base: ${inferBaseUrl(offer)}`);
    lines.push(`      api_key: os.environ/${inferEnvVar(offer.provider)}`);
  }

  if (options.includeOllamaFallback) {
    aliases.push('local-ollama-fallback');
    lines.push('  - model_name: local-ollama-fallback');
    lines.push('    litellm_params:');
    lines.push('      model: openai/qwen2.5-coder:7b');
    lines.push('      api_base: http://localhost:11434/v1');
    lines.push('      api_key: "ollama"');
  }

  lines.push('');
  lines.push('router_settings:');
  lines.push('  routing_strategy: simple-shuffle');
  lines.push('  num_retries: 2');
  if (aliases.length > 1) {
    const primary = aliases[0];
    const fallbacks = aliases.slice(1).map((a) => `"${a}"`).join(', ');
    lines.push('  fallbacks:');
    lines.push(`    - {"${primary}": [${fallbacks}]}`);
  }
  lines.push('');
  lines.push('litellm_settings:');
  lines.push('  drop_params: true');
  lines.push('  telemetry: false');

  return lines.join('\n');
}

export function generateRouterJson(
  offers: FreeModelOffer[],
  options: GeneratorOptions,
): string {
  const selected = selectEligibleModels(offers, options);
  const endpoints = selected.map((offer, idx) => ({
    id: offer.id,
    priority: idx + 1,
    provider: offer.provider,
    model: offer.modelId,
    base_url: inferBaseUrl(offer),
    api_key_env: inferEnvVar(offer.provider),
    context_window: offer.contextTokens,
    card_requirement: offer.card_requirement,
    data_policy: offer.data_policy,
    eea_status: offer.eea_status,
    tools: offer.tools,
    vision: offer.vision,
    preserve_reasoning_content: offer.reasoning,
  }));

  if (options.includeOllamaFallback) {
    endpoints.push({
      id: 'local-ollama-fallback',
      priority: endpoints.length + 1,
      provider: 'Ollama (Local)',
      model: 'qwen2.5-coder:7b',
      base_url: 'http://localhost:11434/v1',
      api_key_env: 'OLLAMA_DUMMY_KEY',
      context_window: 32768,
      card_requirement: 'none',
      data_policy: 'zdr',
      eea_status: 'ok',
      tools: true,
      vision: false,
      preserve_reasoning_content: false,
    });
  }

  if (options.routerFormat === 'omniroute') {
    return JSON.stringify(
      {
        schema: 'omniroute/config/v1',
        strategy: 'fallback-cascade',
        retry_on_http: [429, 502, 503],
        routes: endpoints,
      },
      null,
      2,
    );
  }

  return JSON.stringify(
    {
      schema: 'free-llm-proxy-router/v1',
      zero_cost_strict: options.onlyNoCard,
      fallback_order: endpoints.map((e) => e.id),
      providers: endpoints,
    },
    null,
    2,
  );
}

export function generateAgentsMd(
  offers: FreeModelOffer[],
  options: GeneratorOptions,
): string {
  const selected = selectEligibleModels(offers, options);
  const topLines = selected.slice(0, 5).map(
    (m) => `- ${m.provider} \`${m.modelId}\` (${m.card_requirement}, ${m.data_policy})`,
  );

  return [
    '# AGENTS.md — Workspace IA',
    '',
    '## Stack LLM gratuite configurée',
    ...(topLines.length > 0 ? topLines : ['- Fallback local Ollama `qwen2.5-coder:7b`']),
    ...(options.includeOllamaFallback ? ['- Secours hors-ligne : Ollama `qwen2.5-coder:7b` (0 transfert)'] : []),
    '',
    '## Règles d’ingénierie',
    '- Lire `memory-bank/activeContext.md` avant toute modification.',
    '- Secrets API uniquement en variables d’environnement serveur.',
    '- Préserver `reasoning_content` sur les appels outils multi-tours.',
    '- Vérifier types, tests et build avant de conclure.',
    '- Ne jamais utiliser `innerHTML` ou exposer de clés dans le code client.',
  ].join('\n');
}

export interface MemoryBankTemplate {
  filename: string;
  content: string;
}

export function generateMemoryBankTemplates(): MemoryBankTemplate[] {
  return [
    {
      filename: 'memory-bank/projectbrief.md',
      content: [
        '# projectbrief.md',
        '',
        '- **Objectif** : Décrire en 2 phrases le problème résolu.',
        '- **Budget** : 0 € strict (paliers sans CB uniquement).',
        '- **Public / EEE** : Préciser si usage perso/dev ou utilisateurs finaux UE.',
      ].join('\n'),
    },
    {
      filename: 'memory-bank/activeContext.md',
      content: [
        '# activeContext.md',
        '',
        '- **Focus courant** : Tâche active et fichiers concernés.',
        '- **Décisions récentes** : Choix techniques validés.',
        '- **Point bloquant** : Aucun / à préciser.',
      ].join('\n'),
    },
    {
      filename: 'memory-bank/progress.md',
      content: [
        '# progress.md',
        '',
        '- [x] Socle et schémas validés',
        '- [ ] Tests et vérification finale',
        '- [ ] Déploiement (Mode 1 / Mode 2 Cloudflare / Mode 3 Statique)',
      ].join('\n'),
    },
  ];
}
