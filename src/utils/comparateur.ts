import type { CardRequirement, DataPolicy, FreeModelOffer } from '../shared/schemas.ts';

export type HarnessStatus = 'actif' | 'archive' | 'stagnant';

export interface HarnessEntry {
  id: string;
  name: string;
  status: HarnessStatus;
  statusLabel: string;
  licence: string;
  interfaceType: 'CLI' | 'IDE' | 'Agent' | 'Desktop/CLI';
  protocol: string;
  note: string;
  referenceUrl: string;
}

/** Late-2026 coding harness registry distinguishing active vs archived/stagnant tools. */
export const HARNESS_CATALOG: HarnessEntry[] = [
  { id: 'opencode', name: 'OpenCode', status: 'actif', statusLabel: 'Actif', licence: 'MIT', interfaceType: 'CLI', protocol: 'OpenAI / Anthropic', note: 'Releases GitHub Atom suivies ; support multi-fournisseurs BYOK.', referenceUrl: 'https://github.com/anomalyco/opencode' },
  { id: 'pi', name: 'Pi', status: 'actif', statusLabel: 'Actif', licence: 'MIT', interfaceType: 'CLI', protocol: 'OpenAI compat', note: 'Harnais minimaliste scriptable, config JSON simple.', referenceUrl: 'https://github.com/badlogic/pi-mono' },
  { id: 'deepseek-harness', name: 'DeepSeek Harness', status: 'actif', statusLabel: 'Actif', licence: 'MIT', interfaceType: 'CLI', protocol: 'OpenAI compat', note: 'Support raisonnement multi-tours (reasoning_content).', referenceUrl: 'https://github.com/deepseek-ai' },
  { id: 'cline', name: 'Cline', status: 'actif', statusLabel: 'Actif', licence: 'Apache-2.0', interfaceType: 'IDE', protocol: 'OpenAI / Anthropic / MCP', note: 'Extension VS Code active avec mode Plan/Act.', referenceUrl: 'https://github.com/cline/cline' },
  { id: 'kilo-code', name: 'Kilo Code', status: 'actif', statusLabel: 'Actif', licence: 'Apache-2.0', interfaceType: 'IDE', protocol: 'OpenAI / OpenRouter', note: 'Fork éditeur actif orienté routage économique.', referenceUrl: 'https://github.com/Kilo-Org/kilocode' },
  { id: 'zoo-code', name: 'Zoo Code', status: 'actif', statusLabel: 'Actif', licence: 'Apache-2.0', interfaceType: 'IDE', protocol: 'OpenAI / Anthropic', note: 'Successeur communautaire officiel après l’archivage de Roo Code.', referenceUrl: 'https://github.com/Zoo-Code-Org/Zoo-Code' },
  { id: 'codex-cli', name: 'Codex CLI', status: 'actif', statusLabel: 'Actif', licence: 'Apache-2.0', interfaceType: 'CLI', protocol: 'OpenAI Responses', note: 'Agent terminal OpenAI avec sandbox local.', referenceUrl: 'https://github.com/openai/codex' },
  { id: 'claude-code', name: 'Claude Code', status: 'actif', statusLabel: 'Actif', licence: 'Propriétaire', interfaceType: 'CLI', protocol: 'Anthropic Messages', note: 'Compatible passerelles compatibles Anthropic.', referenceUrl: 'https://www.anthropic.com/claude-code' },
  { id: 'hermes-agent', name: 'Hermes Agent', status: 'actif', statusLabel: 'Actif', licence: 'MIT', interfaceType: 'Agent', protocol: 'OpenAI compat', note: 'Flux canary/release suivi via GitHub Atom.', referenceUrl: 'https://github.com/NousResearch/hermes-agent' },
  { id: 'codewhale', name: 'CodeWhale', status: 'actif', statusLabel: 'Actif', licence: 'MIT', interfaceType: 'CLI', protocol: 'OpenAI compat', note: 'Harnais agent léger orienté modèles ouverts.', referenceUrl: 'https://github.com/' },
  { id: 'goose', name: 'Goose', status: 'actif', statusLabel: 'Actif', licence: 'Apache-2.0', interfaceType: 'Desktop/CLI', protocol: 'OpenAI / MCP', note: 'Agent extensible MCP compatible modèles locaux.', referenceUrl: 'https://github.com/block/goose' },
  { id: 'openhands', name: 'OpenHands', status: 'actif', statusLabel: 'Actif', licence: 'MIT', interfaceType: 'Agent', protocol: 'LiteLLM / OpenAI', note: 'Orchestrateur agent autonome open source.', referenceUrl: 'https://github.com/All-Hands-AI/OpenHands' },
  { id: 'zed', name: 'Zed', status: 'actif', statusLabel: 'Actif', licence: 'GPL-3.0', interfaceType: 'IDE', protocol: 'OpenAI / ACP', note: 'Éditeur natif rapide avec profils BYOK gratuits.', referenceUrl: 'https://zed.dev' },
  { id: 'qwen-code', name: 'Qwen Code', status: 'actif', statusLabel: 'Actif', licence: 'Apache-2.0', interfaceType: 'Desktop/CLI', protocol: 'OpenAI compat', note: 'Releases desktop et CLI suivies via Atom.', referenceUrl: 'https://github.com/QwenLM/qwen-code' },
  { id: 'roo-code', name: 'Roo Code', status: 'archive', statusLabel: 'Archivé (mai 2026)', licence: 'Apache-2.0', interfaceType: 'IDE', protocol: 'OpenAI / Anthropic', note: 'Dépôt archivé le 15 mai 2026 — migrer vers Zoo Code.', referenceUrl: 'https://github.com/RooCodeInc/Roo-Code' },
  { id: 'continue', name: 'Continue', status: 'stagnant', statusLabel: 'Lecture seule', licence: 'Apache-2.0', interfaceType: 'IDE', protocol: 'OpenAI compat', note: 'Maintenance figée depuis juin 2026.', referenceUrl: 'https://github.com/continuedev/continue' },
  { id: 'aider', name: 'Aider', status: 'stagnant', statusLabel: 'Stagnant', licence: 'Apache-2.0', interfaceType: 'CLI', protocol: 'LiteLLM', note: 'Rythme de releases ralenti fin 2026 ; surveiller les alternatives actives.', referenceUrl: 'https://github.com/Aider-AI/aider' },
  { id: 'gemini-cli-free', name: 'Gemini CLI (login gratuit)', status: 'archive', statusLabel: 'Arrêté / Restreint', licence: 'Apache-2.0', interfaceType: 'CLI', protocol: 'Gemini API', note: 'L’accès OAuth personnel gratuit est restreint — utiliser une clé API serveur ou Workers AI.', referenceUrl: 'https://github.com/google-gemini/gemini-cli' },
];

export function filterHarnesses(
  entries: HarnessEntry[],
  options: { status: 'all' | HarnessStatus; q: string },
): HarnessEntry[] {
  const q = options.q.trim().toLowerCase();
  return entries.filter((entry) => {
    if (options.status !== 'all' && entry.status !== options.status) return false;
    if (q) {
      const hay = `${entry.name} ${entry.statusLabel} ${entry.licence} ${entry.protocol} ${entry.note}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface ScatterPoint {
  id: string;
  name: string;
  provider: string;
  contextK: number;
  capabilityScore: number;
  cardRequirement: CardRequirement;
  dataPolicy: DataPolicy;
  group: 'no_card_private' | 'no_card_other' | 'other_access';
}

/**
 * Deterministic capability readiness index (0–100) derived strictly from observed capabilities
 * (tools, vision, reasoning, OpenAI compatibility, privacy policy, verification tier).
 * Clearly NOT presented as an external benchmark score.
 */
export function buildQualityContextScatterData(offers: FreeModelOffer[]): ScatterPoint[] {
  return offers.slice(0, 120).map((offer) => {
    let score = 20;
    if (offer.tools) score += 20;
    if (offer.vision) score += 15;
    if (offer.reasoning) score += 20;
    if (offer.openaiCompat) score += 10;
    if (offer.data_policy === 'zdr') score += 10;
    else if (offer.data_policy === 'no_training') score += 6;
    if (offer.verification_tier === 'verified_api') score += 5;

    const group: ScatterPoint['group'] =
      offer.card_requirement === 'none'
        ? offer.data_policy === 'zdr' || offer.data_policy === 'no_training'
          ? 'no_card_private'
          : 'no_card_other'
        : 'other_access';

    return {
      id: offer.id,
      name: offer.modelName,
      provider: offer.provider,
      contextK: Math.max(4, Math.round(offer.contextTokens / 1000)),
      capabilityScore: Math.min(100, score),
      cardRequirement: offer.card_requirement,
      dataPolicy: offer.data_policy,
      group,
    };
  });
}

export interface ProviderBarDatum {
  provider: string;
  noCard: number;
  other: number;
  total: number;
}

export function buildProviderDistribution(offers: FreeModelOffer[], limit = 8): ProviderBarDatum[] {
  const map = new Map<string, { noCard: number; other: number }>();
  for (const offer of offers) {
    const label = offer.provider.length > 15 ? `${offer.provider.slice(0, 14)}…` : offer.provider;
    const current = map.get(label) ?? { noCard: 0, other: 0 };
    if (offer.card_requirement === 'none') current.noCard += 1;
    else current.other += 1;
    map.set(label, current);
  }
  return Array.from(map.entries())
    .map(([provider, counts]) => ({
      provider,
      noCard: counts.noCard,
      other: counts.other,
      total: counts.noCard + counts.other,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}
