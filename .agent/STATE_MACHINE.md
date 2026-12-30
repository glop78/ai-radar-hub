# STATE_MACHINE.md — Machine à états AI Radar Hub

## États & transitions
- `S0_INIT` → Inspection workspace, création `AGENTS.md` et `.agent/*`
- `S2_ARCH_DESIGN` → Schémas Zod `src/shared/schemas.ts`, design system OKLCH
- `S6A_DESIGN_SYSTEM_AND_OVERVIEW_SHELL` → Shell responsive, `Cmd+K`, vue M1 Overview Bento
- `P2_SHARED_PIPELINE_AND_LIVE_SOURCES` → Pipeline Tier 1/2/3, anti-SSRF, `public/data/*.json`
- `P3_SERVER_TS_AND_CLOUDFLARE_HYBRID` → `server.ts` + `cloudflare/` D1/FTS5/Hono
- `P4_EXPLORER_NEWS_FULL_MODULES` → M2 Explorateur + M3 Fil d'actu complet
- `P5_ALERTS_COMPARATOR_GENERATOR_STATUS_PWA_WORKFLOWS` → M4–M7 + CI + PWA + QA finale → `S11_DONE`

## Gates de vérification obligatoires
1. `npx --yes tsx --test src/utils/radar.test.ts` (logique pure verte)
2. `npm run lint` (`tsc --noEmit`, 0 erreur)
3. `npm run build` (exit 0, preview AI Studio valide)
4. Vérification visuelle headless (`playwright-cli` : desktop 1440×900 dark + light, `Cmd+K`, mobile 390×844)
5. Poids projet hors `node_modules` < 40 Mo (plafond Publish 250 Mo)

## Procédure de reprise après coupure / refresh
1. Lire `.agent/state.json` et `.agent/HANDOFF.md`.
2. Ne jamais écraser les fichiers déjà validés sans les relire.
3. Exécuter la `next_action` indiquée, mettre à jour les 3 fichiers (`state.json`, `WORKLOG.md`, `HANDOFF.md`) et terminer par `continuer`.
