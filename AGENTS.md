# AGENTS.md — AI Radar Hub

Tableau de bord français 0 € strict centralisant les APIs LLM gratuites, quotas, actualités IA dédupliquées, chronologie des promos/coupures et générateur de configurations.

## Commandes essentielles
- `npm run dev` : serveur de développement (port 3000)
- `npm run build` : build production Vite (`dist/`)
- `npm run lint` : vérification TypeScript (`tsc --noEmit`)
- `npx --yes tsx --test src/utils/radar.test.ts` : tests unitaires logique pure

## Architecture 3 modes
1. **Mode 1 — AI Studio Build / Starter Tier (actif)** : React 19 + Vite + TypeScript strict + Express `server.ts` (proxy anti-CORS, cache mémoire TTL, résumé Gemini optionnel server-side).
2. **Mode 2 — Export gratuit hybride (`cloudflare/`)** : Workers Static Assets + Hono + D1 SQLite (FTS5 + `db.batch()`) + R2 + Cron Trigger + workflows GitHub Actions.
3. **Mode 3 — Secours 100 % statique (GitHub Pages)** : `VITE_STATIC_MODE=true`, JSON locaux `public/data/*.json`, recherche client MiniSearch, préférences `localStorage`.

## Invariants sécurité & données
- **Zéro secret côté client** : `GEMINI_API_KEY` et clés tierces uniquement via `process.env` dans `server.ts`. Jamais dans `VITE_*`.
- **Aucune donnée fictive présentée comme réelle** : tout snapshot hors-ligne doit être explicitement étiqueté `Snapshot démo (hors-ligne)` avec `verification_tier`.
- **Anti-XSS** : jamais de `innerHTML` / `dangerouslySetInnerHTML` sur contenus externes. Autoriser uniquement `http://` et `https://`.
- **Anti-SSRF** : bloquer localhost, RFC1918 et `169.254.0.0/16` dans les fetchers serveur (timeouts 8–12 s, limite taille).
- **Conformité EEE / RGPD** : mentionner la résidence US/global de l'API Gemini et garder un mode 100 % déterministe/cache pour les utilisateurs finaux EEE/CH/UK.

## Design system & ergonomie
- Tailwind CSS v4 + tokens OKLCH dual-mode : Dark `Obsidian Technical` (défaut) + Light `Paper Engineering`.
- `@custom-variant dark (&:where(.dark, .dark *));` obligatoire.
- Typographie : `Plus Jakarta Sans` (display), `DM Sans` (corps), `JetBrains Mono` (`tabular-nums` sur chiffres/quotas/dates).
- Zéro dégradé indigo-violet cliché, zéro pill statique, zéro bordure épaisse gauche, zéro point décoratif pulsant.

## Protocole `.agent/`
- Lire `.agent/state.json` et `.agent/HANDOFF.md` en début de tour.
- Mettre à jour `.agent/state.json`, `.agent/WORKLOG.md` et `.agent/HANDOFF.md` avant de conclure.
- Préserver `metadata.json`, `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` et `server.ts` toujours valides.
