# Architecture — AI Radar Hub

L'application repose sur un frontend React 19 + TypeScript strict + Tailwind CSS v4 (design system dual-mode OKLCH `Obsidian Technical` / `Paper Engineering`) capable de fonctionner sans modification dans **3 modes d'hébergement**.

## Vue d'ensemble des 3 modes

| Mode | Exécution | Stockage | Endpoints | Usage |
| --- | --- | --- | --- | --- |
| **Mode 1** | Express (`server.ts`) + Vite dev / `dist/` | Cache mémoire TTL + fallback `public/data/*.json` | `/api/*`, `/rss.xml`, `POST /api/ingest`, `POST /api/ai/summarize` | AI Studio Build / local |
| **Mode 2** | Cloudflare Workers Static Assets + Hono (`cloudflare/`) | D1 SQLite (FTS5 + triggers) + R2 (`/img/*`) | Mêmes routes `/api/*`, `/rss.xml`, `/api/admin/*` (Access JWT) | Production 0 € permanent |
| **Mode 3** | Statique pur (`VITE_STATIC_MODE=true`) | JSON locaux `public/data/*.json` + `localStorage` | Aucun serveur requis | Secours GitHub Pages |

## Flux de données et contrats

1. **Contrats partagés (`src/shared/schemas.ts`)** : schémas Zod stricts imposant la provenance (`verification_tier`, `source_url`, `checked_at`, `evidence_excerpt`, `data_policy`, `card_requirement`, `eea_status`, `expires_at`) sur chaque entrée.
2. **Pipeline autonome (`scripts/pipeline/`)** : zéro dépendance React. Utilisé localement, en CI GitHub Actions (`radar-sync.yml`), et validé par `npm run pipeline:check`.
3. **Client adaptatif (`src/services/radarClient.ts`)** : interroge `/api/overview` (`API live`), bascule proprement vers `/data/*.json` (`Snapshot vérifié`), puis vers le cache/démo (`Hors-ligne`).
4. **PWA légère (`public/sw.js` + `public/manifest.webmanifest`)** : cache uniquement le shell applicatif ; contourne strictement `/api/*`, `/rss.xml` et `/img/*`.

## Invariants de sécurité

- **Zéro secret côté client** : toutes les clés (`GEMINI_API_KEY`, `RADAR_INGEST_TOKEN`, tokens de notification) restent dans l'environnement serveur ou CI.
- **Ingestion protégée** : `POST /api/ingest` compare le jeton Bearer en temps constant (`timingSafeEqual` sur SHA-256) et renvoie `503` si le jeton n'est pas configuré.
- **Admin fail-closed (Mode 2)** : `/api/admin/*` exige un JWT `Cf-Access-Jwt-Assertion` RS256 valide vérifié via JWKS.
- **Anti-XSS** : rendu texte JSX échappé uniquement, aucun `innerHTML`, URLs limitées à `http://` et `https://`.
- **Anti-SSRF** : les fetchers pipeline et le proxy R2 `/img/*` bloquent `localhost`, RFC1918, link-local (`169.254.0.0/16`) et IPv6 IPv4-mapped (`::ffff:...`), avec timeouts courts et plafonds de taille.
- **En-têtes HTTP (`public/_headers` & `server.ts`)** : CSP sans `unsafe-eval`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
