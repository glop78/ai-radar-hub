import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, ShieldCheck } from 'lucide-react';
import type { FreeModelOffer } from '../../shared/schemas';
import { GenerateurMemoryTab } from './GenerateurMemoryTab';
import {
  DEFAULT_GENERATOR_OPTIONS,
  generateAgentsMd,
  generateLiteLlmYaml,
  generateMemoryBankTemplates,
  generateRouterJson,
  selectEligibleModels,
  type GeneratorOptions,
  type PrivacyFilterMode,
  type RouterFormatMode,
} from '../../utils/generateur';

type GeneratorTab = 'litellm' | 'router' | 'agents' | 'memory';

interface GenerateurViewProps {
  offers: FreeModelOffer[];
  isLive: boolean;
  onNotify: (message: string) => void;
}

const CTX_OPTIONS = [
  { label: 'Tout contexte', value: 0 },
  { label: '≥ 32K', value: 32000 },
  { label: '≥ 64K', value: 64000 },
  { label: '≥ 128K', value: 128000 },
  { label: '≥ 256K', value: 256000 },
];

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function GenerateurView({ offers, isLive, onNotify }: GenerateurViewProps) {
  const [options, setOptions] = useState<GeneratorOptions>(DEFAULT_GENERATOR_OPTIONS);
  const [tab, setTab] = useState<GeneratorTab>('litellm');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedModels = useMemo(
    () => selectEligibleModels(offers, options),
    [offers, options],
  );

  const litellmYaml = useMemo(
    () => generateLiteLlmYaml(offers, options),
    [offers, options],
  );

  const routerJson = useMemo(
    () => generateRouterJson(offers, options),
    [offers, options],
  );

  const agentsMd = useMemo(
    () => generateAgentsMd(offers, options),
    [offers, options],
  );

  const memoryTemplates = useMemo(() => generateMemoryBankTemplates(), []);

  const handleCopy = (key: string, content: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(content).catch(() => {});
    }
    setCopiedKey(key);
    onNotify(`${label} copié`);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const activeDownload = () => {
    if (tab === 'litellm') {
      downloadTextFile('litellm_config.yaml', litellmYaml, 'application/x-yaml;charset=utf-8');
      onNotify('litellm_config.yaml téléchargé');
    } else if (tab === 'router') {
      const name =
        options.routerFormat === 'omniroute'
          ? 'omniroute.config.json'
          : 'free-llm-proxy-router.json';
      downloadTextFile(name, routerJson, 'application/json;charset=utf-8');
      onNotify(`${name} téléchargé`);
    } else if (tab === 'agents') {
      downloadTextFile('AGENTS.md', agentsMd, 'text/markdown;charset=utf-8');
      onNotify('AGENTS.md téléchargé');
    }
  };

  const activePreviewText =
    tab === 'litellm' ? litellmYaml : tab === 'router' ? routerJson : agentsMd;

  const activeFilename =
    tab === 'litellm'
      ? 'litellm_config.yaml'
      : tab === 'router'
        ? options.routerFormat === 'omniroute'
          ? 'omniroute.config.json'
          : 'free-llm-proxy-router.json'
        : 'AGENTS.md';

  const agentsLineCount = agentsMd.split('\n').length;

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6">
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-ink-muted">
            {isLive ? 'Catalogue live vérifié' : 'Snapshot démo'} · {selectedModels.length} modèle(s) éligible(s)
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">
            Générateur de configurations
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Générez des cascades de secours 0 € prêtes à copier pour LiteLLM, routeurs locaux et harnais de code.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-muted font-mono tabular-nums">
          <ShieldCheck className="h-4 w-4 text-accent shrink-0" aria-hidden />
          <span>Aucun secret embarqué (env vars uniquement)</span>
        </div>
      </div>

      {/* Options */}
      <section
        aria-label="Options du générateur"
        className="rounded-lg border border-line bg-surface p-4 sm:p-5 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <label className="flex h-9 items-center justify-between gap-3 rounded-md border border-line bg-surface-raised px-3 text-xs cursor-pointer">
          <span className="font-medium text-ink whitespace-nowrap">Sans CB strict</span>
          <input
            type="checkbox"
            checked={options.onlyNoCard}
            onChange={(e) => setOptions((prev) => ({ ...prev, onlyNoCard: e.target.checked }))}
            className="h-4 w-4 accent-[var(--accent-emerald)]"
          />
        </label>

        <label className="flex h-9 items-center justify-between gap-3 rounded-md border border-line bg-surface-raised px-3 text-xs cursor-pointer">
          <span className="font-medium text-ink whitespace-nowrap">Secours Ollama</span>
          <input
            type="checkbox"
            checked={options.includeOllamaFallback}
            onChange={(e) =>
              setOptions((prev) => ({ ...prev, includeOllamaFallback: e.target.checked }))
            }
            className="h-4 w-4 accent-[var(--accent-emerald)]"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-ink-muted">Confidentialité</span>
          <select
            value={options.privacyMode}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                privacyMode: e.target.value as PrivacyFilterMode,
              }))
            }
            className="h-9 rounded-md border border-line bg-surface-raised px-2.5 text-xs text-ink"
          >
            <option value="any">Toutes politiques</option>
            <option value="no_training_or_zdr">No-training ou ZDR</option>
            <option value="zdr">ZDR uniquement</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-ink-muted">Contexte min</span>
          <select
            value={options.minCtx}
            onChange={(e) =>
              setOptions((prev) => ({ ...prev, minCtx: Number(e.target.value) }))
            }
            className="h-9 rounded-md border border-line bg-surface-raised px-2.5 text-xs text-ink tabular-nums"
          >
            {CTX_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-ink-muted">Modèles max ({options.maxModels})</span>
          <input
            type="range"
            min={3}
            max={12}
            step={1}
            value={options.maxModels}
            onChange={(e) =>
              setOptions((prev) => ({ ...prev, maxModels: Number(e.target.value) }))
            }
            className="h-9 w-full accent-[var(--accent-emerald)]"
          />
        </label>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Formats de configuration"
          className="flex flex-wrap gap-1.5 rounded-lg border border-line bg-surface p-1"
        >
          {(
            [
              { id: 'litellm', label: 'litellm_config.yaml' },
              { id: 'router', label: 'Routeur JSON' },
              { id: 'agents', label: `AGENTS.md (${agentsLineCount} l.)` },
              { id: 'memory', label: 'memory-bank/' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-accent text-accent-ink'
                  : 'text-ink-secondary hover:bg-surface-raised hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'router' && (
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            <span>Format :</span>
            <select
              value={options.routerFormat}
              onChange={(e) =>
                setOptions((prev) => ({
                  ...prev,
                  routerFormat: e.target.value as RouterFormatMode,
                }))
              }
              className="h-8 rounded-md border border-line bg-surface px-2.5 text-xs text-ink"
            >
              <option value="free-llm-proxy-router">free-llm-proxy-router</option>
              <option value="omniroute">OmniRoute</option>
            </select>
          </label>
        )}
      </div>

      {selectedModels.length === 0 && (
        <div className="rounded-lg border border-line bg-surface px-4 py-3 text-xs text-amber">
          Aucun modèle ne correspond à ces filtres stricts. Assouplissez la politique de confidentialité ou le contexte minimal (le secours local Ollama reste inclus s’il est coché).
        </div>
      )}

      {tab === 'litellm' && (
        <div className="rounded-lg border border-line bg-surface px-4 py-3 text-xs text-ink-secondary">
          <span className="font-semibold text-ink">Rappel multi-tours :</span> sur les modèles de raisonnement (DeepSeek-R1, Qwen Thinking), conservez le champ{' '}
          <code className="font-mono text-ink">reasoning_content</code> dans les messages assistant entre appels outils pour éviter les erreurs 400 ou pertes de chaîne de pensée.
        </div>
      )}

      {tab !== 'memory' ? (
        <div className="rounded-lg border border-line bg-surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-raised px-4 py-2.5">
            <div className="flex items-center gap-2 font-mono text-xs text-ink-muted">
              <FileCode2 className="h-3.5 w-3.5" aria-hidden />
              <span>{activeFilename}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(tab, activePreviewText, activeFilename)}
                className="flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:border-line-strong"
              >
                {copiedKey === tab ? (
                  <Check className="h-3.5 w-3.5 text-accent" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                )}
                <span>{copiedKey === tab ? 'Copié' : 'Copier'}</span>
              </button>
              <button
                type="button"
                onClick={activeDownload}
                className="flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-semibold text-accent-ink hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" aria-hidden />
                <span>Télécharger</span>
              </button>
            </div>
          </div>
          <pre className="max-h-[460px] overflow-auto p-4 font-mono text-xs leading-relaxed text-ink">
            <code>{activePreviewText}</code>
          </pre>
        </div>
      ) : (
        <GenerateurMemoryTab
          templates={memoryTemplates}
          copiedKey={copiedKey}
          onCopy={handleCopy}
          onDownload={(name, content, mime) => {
            downloadTextFile(name, content, mime);
            onNotify(`${name} téléchargé`);
          }}
        />
      )}
    </div>
  );
}
