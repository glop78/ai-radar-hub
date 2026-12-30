# Personnalisation — AI Radar Hub

## Thèmes OKLCH (Obsidian & Paper)

Les couleurs sémantiques sont définies dans `src/index.css` via des variables CSS custom properties (`--bg-canvas`, `--bg-surface`, `--border-line`, `--text-ink`, `--accent-emerald`, `--signal-amber`, `--signal-coral`, `--signal-cyan`) compatibles Tailwind CSS v4 (`@theme`) et `@custom-variant dark (&:where(.dark, .dark *));`.

Modifiez ces jetons pour adapter la palette sans toucher aux composants React. Conservez un contraste **WCAG 2.1 AA >= 4,5:1** dans les deux thèmes.

## Ajouter ou désactiver une source du pipeline

1. Éditez `scripts/pipeline/sources.ts` (respectez le schéma strict `SourceConfig`, uniquement `https://`).
2. Testez avec :
   ```bash
   npm run pipeline:sync
   npm run pipeline:check
   npx --yes tsx --test scripts/pipeline/pipeline.test.ts
   ```
3. Si la source nécessite une clé privée, ajoutez le nom de la variable (vide) dans `.env.example` et dans la section `env:` de `.github/workflows/radar-sync.yml`.

## Modifier la matrice des harnais IA (M5)

La liste documentée fin 2026 (14 actifs + 4 archivés/stagnants) se trouve dans `HARNESS_CATALOG` (`src/utils/comparateur.ts`). Chaque entrée possède un statut (`actif`, `archive`, `stagnant`), une licence et une URL `https://` vérifiée.

## Ajuster les templates du générateur (M6)

Les générateurs purs (`litellm_config.yaml`, JSON routeur `free-llm-proxy-router` / `OmniRoute`, `AGENTS.md`, `memory-bank/`) vivent dans `src/utils/generateur.ts` et sont couverts par `src/utils/p5.test.ts`.
