# Audit pré-déploiement — AI Radar Hub (`P7_PREDEPLOY_AUDIT`)

**Date de l'audit** : 2026-12-30  
**Verdict global** : **GO (avec réserves documentées ci-dessous)** pour les Modes 1, 2 (Cloudflare Workers) et 3 (GitHub Pages).

## 1. Métriques exactes vérifiées

| Indicateur | Valeur mesurée |
| --- | --- |
| Sources HTTP 200 actives | **28 / 28** (`5` désactivées sans clé, `3` liste noire) |
| Modèles totaux / sans CB | **250** modèles / **35** offres sans CB |
| Fournisseurs catalogués | **72** |
| Clusters d'actualités | **120** |
| Événements changelog / alertes | **21** / **21** |
| Tests unitaires (`node:test`) | **44 / 44 pass** |
| Validation Zod (`pipeline:check`) | **7 / 7 OK** (`397 Ko` dans `public/data/`) |
| Typecheck (`tsc --noEmit`) | **exit 0** |
| Build Mode 1 & Mode 3 (`VITE_STATIC_MODE=true`) | **pass** |
| Bundle Worker (`esbuild cloudflare/src/worker.ts`) | **25,1 Ko** (exit 0) |
| Smoke test SQLite D1 + triggers FTS5 | **250** models (`models_fts=250`, `free*=130`), **72** providers, **120** news (`AI*=30`), **21** changelog, **21** alerts, **36** health |
| Smoke test Express `POST /api/ingest` → lecture | **HTTP 200** (`/api/ingest`, `/api/models`, `/api/news`, `/api/free-models.json`, `/rss.xml`) |
| `local-collector/collector.py --dry-run` | **4 / 4 sondes HTTP 200** (OpenRouter, Free-LLM, models.dev, Mistral Docs) |
| Taille projet (hors `node_modules`, `.git`, `dist`) | **6 Mo** (cible `< 40 Mo`) |
| Fuites de secrets / `innerHTML` | **0 / 0** |

## 2. Bugs réels trouvés et corrigés pendant l'audit

1. **Mode 2 — Ingest D1 incomplet & DTO snake_case incompatibles (`cloudflare/src/worker.ts`)** :
   - *Bug* : `POST /api/ingest` n'enregistrait que `models`, `news` et `meta` (ignorait `providers`, `changelog`, `alerts`, `health`), sans validation de schéma. De plus, `/api/overview`, `/api/providers`, `/api/changelog` et `/api/alerts` renvoyaient des colonnes SQLite `snake_case`, provoquant un échec silencieux de `RadarSnapshotSchema` côté client. `/api/free-models.json` omettait `rpm`, `rpd`, `tpm` et `snapshot_mode`.
   - *Correction* : ajout de `cloudflare/src/mappers.ts` (validateurs stricts provenance/enums/URLs + mappeurs `camelCase` pour les 6 tables) et mise à jour de `cloudflare/src/worker.ts` (batch atomique complet sur les 7 datasets). Vérifié bout-en-bout contre `RadarSnapshotSchema`.
2. **Mode 3 — Chemins absolus cassant sous `/<repo>/` (GitHub Pages)** :
   - *Bug* : `vite.config.ts` sans `base`, `radarClient.ts` hardcodant `/data/*.json`, `main.tsx` hardcodant `/sw.js`, `public/manifest.webmanifest` / `public/sw.js` / `index.html` utilisant des chemins `/` absolus.
   - *Correction* : `base: process.env.VITE_BASE_PATH || (process.env.VITE_STATIC_MODE === 'true' ? './' : '/')`, résolution `import.meta.env.BASE_URL` dans `radarClient.ts` et `main.tsx`, chemins `./` dans `index.html` et `manifest.webmanifest`, `sw.js` relatif à `self.registration.scope`. Vérifié sur `dist/index.html` (`VITE_STATIC_MODE=true`).
3. **Workflows GitHub Actions — Lockfile `package-lock.json` absent** :
   - *Bug* : le dépôt contient `bun.lock` mais ni `package-lock.json` racine ni `cloudflare/package-lock.json`. Les commandes `npm ci --ignore-scripts` et `cache: 'npm'` dans `radar-sync.yml`, `deploy-cloudflare.yml` et `deploy-gh-pages.yml` auraient échoué dès la première exécution CI.
   - *Correction* : garde `[ -f package-lock.json ]` avec fallback `npm install --no-audit --no-fund --ignore-scripts` et `cache: ${{ hashFiles('package-lock.json') != '' && 'npm' || '' }}`.
4. **Cohérence `.env.example` / `README.md` / `keepalive.yml`** :
   - *Bug* : `RADAR_HEALTH_URL`, `ENABLE_SNAPSHOT_AUTO_COMMIT`, `RADAR_PERSIST_INGEST`, `GITHUB_WORKFLOW_FILE`, `GITHUB_REF` et `VITE_BASE_PATH` n'étaient pas documentés dans `.env.example` (`RADAR_HEALTH_URL` absent du `README.md`).
   - *Correction* : alignement complet entre workflows, `wrangler.jsonc`, `.env.example` et `README.md`.

## 3. Statut par mode & vérifications CI

- **Mode 1 (AI Studio / Express)** : **GO** — `POST /api/ingest` + `GET` `/api/models`, `/api/news`, `/api/free-models.json`, `/rss.xml` testés en conditions réelles.
- **Mode 2 (Cloudflare Workers + D1 + R2)** : **GO avec configuration manuelle** — schéma D1 + triggers FTS5 validés sur SQLite réel, Worker bundlé via `esbuild`, mappers alignés sur `RadarSnapshotSchema`. *Réserve* : `wrangler` n'est pas installé dans ce conteneur (`wrangler deploy --dry-run` non exécutable localement).
- **Mode 3 (GitHub Pages `/mon-repo/`)** : **GO** — build `VITE_STATIC_MODE=true` 100 % relatif vérifié. *Réserve* : les robots sociaux (`og:image`) préfèrent une URL absolue `https://...` (à renseigner après publication si le partage social enrichi est souhaité).

## 4. Audit des commits SHA GitHub Actions & permissions

- `radar-sync.yml` : `permissions: contents: read` global (`contents: write` limité uniquement au job optionnel `commit_snapshots`).
- `deploy-gh-pages.yml` : `permissions: contents: read` global (`pages: write`, `id-token: write` limité au job `deploy`).
- `deploy-cloudflare.yml` & `keepalive.yml` : `permissions: contents: read`.
- **Commits SHA vérifiés via recherche web (2026-12-30)** :
  - `actions/checkout` v4.2.2 → `11bd71901bbe5b1630ceea73d27597364c9af683`
  - `actions/setup-node` v4.2.0 → `1d0ff469b7ec7b3cb9d8673fde0c71c1a5b7ba8b`
  - `actions/configure-pages` v5.0.0 → `983d7736d9b0ae728b81ab479565c72886d7745b`
  - `actions/upload-pages-artifact` v3.0.1 → `56afc609e74202658d3ffba0e8f6dda462b719fa`
  - `actions/deploy-pages` v4.0.5 → `d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e`
  *(Recommandation : re-vérifier ces digests via Dependabot/GitHub UI lors de la première exécution Actions, car ce conteneur n'a pas d'accès direct à l'API `git ls-remote` sur les dépôts `actions/*`.)*

## 5. Points faibles / réserves non bloquants

1. **Absence de `package-lock.json` et `cloudflare/package-lock.json`** : générer et commiter les deux fichiers localement (`npm install --package-lock-only`) activera `npm ci` strict et le cache npm en CI.
2. **Validation YAML stricte** : PyYAML et Ruby étant absents du conteneur, les 4 workflows ont été validés structurellement en Node (indentation, clés requises, SHA épinglés, zéro secret inline).
3. **Mode 2 `POST /api/ingest`** : upsert uniquement (`INSERT OR REPLACE`) ; une suppression périodique des lignes obsolètes (> 30 j) pourra être ajoutée ultérieurement si nécessaire.
4. **Bundle JS client** : `dist/assets/index-*.js` atteint `1,19 Mo` brut (`333 Ko` gzip) en raison de `recharts` ; acceptable en Workers Static Assets / Pages, optimisable plus tard par code-splitting dynamique.
5. **Typecheck Worker autonome** : `cloudflare/node_modules` n'est pas installé dans ce conteneur ; `tsc --noEmit` dans `cloudflare/` s'exécutera automatiquement au déploiement CI ou après `npm --prefix cloudflare install`.
