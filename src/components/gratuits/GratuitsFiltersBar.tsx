import { LayoutGrid, RotateCcw, Search, Table2, Scale } from 'lucide-react';
import {
  DEFAULT_GRATUITS_FILTERS,
  type GratuitsFilters,
} from '../../utils/gratuits';

interface GratuitsFiltersBarProps {
  filters: GratuitsFilters;
  totalCount: number;
  filteredCount: number;
  compareCount: number;
  onChange: (patch: Partial<GratuitsFilters>) => void;
  onReset: () => void;
  onOpenCompare: () => void;
}

export function GratuitsFiltersBar({
  filters,
  totalCount,
  filteredCount,
  compareCount,
  onChange,
  onReset,
  onOpenCompare,
}: GratuitsFiltersBarProps) {
  const isDirty =
    filters.q !== DEFAULT_GRATUITS_FILTERS.q ||
    filters.card !== DEFAULT_GRATUITS_FILTERS.card ||
    filters.policy !== DEFAULT_GRATUITS_FILTERS.policy ||
    filters.eea !== DEFAULT_GRATUITS_FILTERS.eea ||
    filters.compat !== DEFAULT_GRATUITS_FILTERS.compat ||
    filters.tier !== DEFAULT_GRATUITS_FILTERS.tier ||
    filters.tools !== DEFAULT_GRATUITS_FILTERS.tools ||
    filters.vision !== DEFAULT_GRATUITS_FILTERS.vision ||
    filters.reasoning !== DEFAULT_GRATUITS_FILTERS.reasoning ||
    filters.minCtx !== DEFAULT_GRATUITS_FILTERS.minCtx;

  const selectClass =
    'h-9 rounded-md border border-line bg-surface px-2.5 text-xs text-ink focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

  return (
    <div className="rounded-lg border border-line bg-surface p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 min-w-0">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <input
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ q: e.target.value })}
            placeholder="Filtrer fournisseur, modèle, quota…"
            aria-label="Filtrer les APIs LLM gratuites"
            className="h-9 w-full rounded-md border border-line bg-surface-raised pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {compareCount > 0 && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="flex h-9 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-semibold text-accent-ink hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Scale className="h-3.5 w-3.5" aria-hidden />
              <span className="tabular-nums">Comparer ({compareCount}/4)</span>
            </button>
          )}

          <div
            className="inline-flex h-9 rounded-md border border-line bg-surface-raised p-0.5"
            role="group"
            aria-label="Mode d'affichage"
          >
            <button
              type="button"
              onClick={() => onChange({ view: 'table' })}
              aria-pressed={filters.view === 'table'}
              aria-label="Vue tableau"
              className={`flex items-center gap-1 rounded px-2.5 text-xs font-medium transition-colors ${
                filters.view === 'table'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Tableau</span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ view: 'cards' })}
              aria-pressed={filters.view === 'cards'}
              aria-label="Vue cartes"
              className={`flex items-center gap-1 rounded px-2.5 text-xs font-medium transition-colors ${
                filters.view === 'cards'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Cartes</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <select
          value={filters.card}
          onChange={(e) => onChange({ card: e.target.value as GratuitsFilters['card'] })}
          aria-label="Exigence carte bancaire"
          className={selectClass}
        >
          <option value="none">Sans CB uniquement</option>
          <option value="all">Tous accès</option>
          <option value="one_time_deposit">Dépôt unique</option>
          <option value="card_trial">Essai CB</option>
          <option value="in_app_only">In-app seul</option>
          <option value="user_pays">BYOK payant</option>
          <option value="unknown">À vérifier</option>
        </select>

        <select
          value={filters.policy}
          onChange={(e) => onChange({ policy: e.target.value as GratuitsFilters['policy'] })}
          aria-label="Politique de données"
          className={selectClass}
        >
          <option value="all">Toutes politiques</option>
          <option value="zdr">ZDR strict</option>
          <option value="no_training">Sans entraînement</option>
          <option value="may_train">Entraînement possible</option>
          <option value="unknown">Inconnu</option>
        </select>

        <select
          value={filters.eea}
          onChange={(e) => onChange({ eea: e.target.value as GratuitsFilters['eea'] })}
          aria-label="Compatibilité EEE"
          className={selectClass}
        >
          <option value="all">Tout statut EEE</option>
          <option value="ok">EEE compatible</option>
          <option value="personal_only_no_end_users">Perso EEE uniquement</option>
          <option value="restricted">Restreint EEE</option>
          <option value="unknown">À vérifier</option>
        </select>

        <select
          value={filters.compat}
          onChange={(e) => onChange({ compat: e.target.value as GratuitsFilters['compat'] })}
          aria-label="Compatibilité protocole"
          className={selectClass}
        >
          <option value="all">Tous protocoles</option>
          <option value="openai">OpenAI compat</option>
          <option value="anthropic">Anthropic compat</option>
        </select>

        <select
          value={filters.tier}
          onChange={(e) => onChange({ tier: e.target.value as GratuitsFilters['tier'] })}
          aria-label="Niveau de vérification"
          className={selectClass}
        >
          <option value="all">Toute vérification</option>
          <option value="verified_api">API vérifiée</option>
          <option value="local_probe">Sonde locale</option>
          <option value="official_rss">RSS officiel</option>
          <option value="community_feed">Flux communautaire</option>
          <option value="web_lead">Piste web</option>
        </select>

        <select
          value={String(filters.minCtx)}
          onChange={(e) => onChange({ minCtx: Number(e.target.value) })}
          aria-label="Contexte minimum"
          className={selectClass}
        >
          <option value="0">Contexte min : tous</option>
          <option value="32000">≥ 32K tokens</option>
          <option value="128000">≥ 128K tokens</option>
          <option value="200000">≥ 200K tokens</option>
          <option value="500000">≥ 500K tokens</option>
          <option value="1000000">≥ 1M tokens</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'tools', label: 'Tools' },
              { key: 'vision', label: 'Vision' },
              { key: 'reasoning', label: 'Reasoning' },
            ] as const
          ).map(({ key, label }) => {
            const active = filters[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ [key]: !active })}
                className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface-raised text-ink-secondary hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}

          {isDirty && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-ink-muted hover:text-ink transition-colors"
            >
              <RotateCcw className="h-3 w-3" aria-hidden />
              <span>Réinitialiser</span>
            </button>
          )}
        </div>

        <p className="font-mono text-xs tabular-nums text-ink-muted">
          {filteredCount} / {totalCount} offre{totalCount > 1 ? 's' : ''}
        </p>
      </div>
    </div>
  );
}
