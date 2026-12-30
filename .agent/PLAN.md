# PLAN.md — Architecture & Feuille de route AI Radar Hub (P1 → P5)

## Vue d'ensemble des 3 modes
- **Mode 1 — AI Studio Build / Starter Tier (actif)** : SPA React 19 + Vite + Express `server.ts` (proxy anti-CORS, cache mémoire TTL + ETag, API `/api/*`, résumé Gemini optionnel server-side).
- **Mode 2 — Production gratuite hybride (`cloudflare/`)** : Cloudflare Workers Static Assets + Hono + D1 SQLite (FTS5 + `db.batch()`) + R2 + Workers AI + Cron Trigger (bypass inactivité GitHub Actions 60 j) + workflows `.github/workflows/`.
- **Mode 3 — Secours statique (GitHub Pages)** : Build `VITE_STATIC_MODE=true` s'appuyant sur `public/data/*.json`, MiniSearch client et `localStorage`.

## Arborescence cible
```
/
├── AGENTS.md
├── .agent/ (state.json, STATE_MACHINE.md, PLAN.md, WORKLOG.md, HANDOFF.md, SOURCES_VERIFIED.json)
├── server.ts                      # (P3) Proxy anti-CORS, cache TTL, API REST, Gemini optionnel
├── public/
│   ├── data/                      # (P2) Snapshots JSON vérifiés pour mode statique / fallback
│   └── manifest.webmanifest       # (P5) PWA légère
├── src/
│   ├── shared/schemas.ts          # Schémas Zod & DTOs communs (anti-hallucination)
│   ├── data/demoSnapshot.ts       # Snapshot démo horodaté (clairement étiqueté hors-ligne)
│   ├── utils/radar.ts             # Helpers purs (validation URL, formatage, recherche, export)
│   ├── utils/radar.test.ts        # Tests unitaires node:test
│   ├── hooks/                     # (Tour 1+) Thème dual-mode, navigation, Cmd+K, raccourcis
│   └── components/
│       ├── Sidebar.tsx            # Navigation latérale collapsible desktop + drawer mobile
│       ├── TopBar.tsx             # Header sobre (fil d'Ariane + trigger Cmd+K + switch thème)
│       ├── CommandPalette.tsx     # Recherche globale Cmd+K / Ctrl+K accessible
│       ├── OverviewView.tsx       # M1 Vue d'ensemble Bento (KPIs, sparklines, top choix, radar)
│       ├── ModuleScaffold.tsx     # Écrans d'attente structurés & interactifs pour M2–M7 (Tour 1)
│       └── ...                    # (P4/P5) M2 Explorer, M3 News, M4 Alerts, M5 Charts, M6 Gen, M7 Status
├── scripts/pipeline/              # (P2) Connecteurs Tier 1/2/3 réutilisables (server + CI + Worker)
├── cloudflare/                    # (P3) wrangler.jsonc, migrations D1+FTS5, worker Hono
├── local-collector/               # (P5) Script IP résidentielle optionnel (transcriptions YT, sondes)
└── .github/workflows/             # (P5) radar-sync.yml, deploy-cloudflare.yml, deploy-gh-pages.yml
```

## Phases (P1 à P5)
### P1 — Socle, Design System OKLCH & Overview Bento (Tour 1 — en cours)
- Inspection workspace + `AGENTS.md` + `.agent/*`.
- Contrats Zod `src/shared/schemas.ts` avec champs `verification_tier`, `source_url`, `checked_at`, `evidence_excerpt`, `data_policy`, `card_requirement`, `eea_status`, `expires_at`.
- Design system dual-mode OKLCH (`Obsidian Technical` défaut / `Paper Engineering`), `tabular-nums`, typographie `Plus Jakarta Sans` + `DM Sans` + `JetBrains Mono`.
- Navigation latérale responsive, `Cmd+K` / `Ctrl+K`, vue `Overview` Bento complète avec sparklines SVG légères, top choix par usage, radar express et santé des sources.
- Vérification `tsc --noEmit`, tests unitaires, `npm run build`, inspection navigateur headless.

### P2 — Pipeline de données modulaire & Snapshots vérifiés
- Connecteurs Tier 1 (OpenRouter `:free`, nejib1/Free-LLM, ClawLabsAI, models.dev, HN Algolia, GitHub Releases `.atom`).
- Connecteurs Tier 2 (flux RSS labos IA, Bluesky/Mastodon/YouTube RSS) & Tier 3 (optionnels sans CB).
- Gardes anti-SSRF/XSS, déduplication canonique, clustering titre, écriture `public/data/*.json`.

### P3 — Serveur `server.ts` & Export Cloudflare (`cloudflare/`)
- Endpoints Express `/api/health`, `/api/overview`, `/api/models`, `/api/free-models.json`, `/api/news`, `/api/changelog`, `/api/state`, `/api/refresh`, `/api/ingest` (Bearer constant-time), `/api/ai/summarize` (Gemini optionnel server-side avec cache + cap journalier).
- Dossier `cloudflare/` prêt à déployer : `wrangler.jsonc`, SQL D1 + FTS5 + index + `db.batch()`, `src/worker.ts` (Hono + vérification JWT Cloudflare Access).

### P4 — Modules cœur M2 & M3
- M2 `/gratuits` : explorateur filtrable (URL sync), tri multi-colonnes, drawer complet (quotas RPM/RPD/TPM/TPD, curl, snippets OpenCode/Pi/LiteLLM), comparateur côte-à-côte (4 modèles max).
- M3 `/actus` : fil clusterisé, résumés FR, non-lus/favoris/masqués (`localStorage` / D1), drawer lecture, export OPML & RSS.

### P5 — Modules avancés M4–M7, PWA, Workflows & QA finale
- M4 `/alertes` : chronologie promos/retraits, comptes à rebours `expires_at`, testeur webhook ntfy.sh/Telegram/Discord.
- M5 `/comparateur` : graphiques interactifs Qualité × Contexte, historique gratuités, matrice harnais IA actifs vs archivés.
- M6 `/generateur` : export 1-clic `litellm_config.yaml`, routeur JSON OmniRoute, `AGENTS.md` + `memory-bank/`.
- M7 `/statut` : observabilité sources, quotas Cloudflare/Gemini, import/export préférences.
- Workflows GitHub Actions, `local-collector/`, PWA, audit sécurité (secrets/XSS/SSRF/CSP) et doc `README.md`.
