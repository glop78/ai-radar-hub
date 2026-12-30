# AI Radar Hub

Tableau de bord web français (**0 € strict**, aucune clé obligatoire pour démarrer) qui centralise :

1. **M1 — Vue d'ensemble** : synthèse KPIs, picks par cas d'usage, alertes récentes et état des sources.
2. **M2 — Gratuités LLM (`/gratuits`)** : tableau interactif + vue cartes, filtres multi-facettes persistés dans l'URL (CB, politique de confidentialité, EEE, tools, vision, reasoning, contexte min, compat OpenAI), drawer de détail avec 6 snippets 1-clic (`curl`, TS, Python, OpenCode, Pi, LiteLLM) et comparateur côte-à-côte (max 4 modèles).
3. **M3 — Actualités IA (`/actus`)** : flux dédupliqué (`+N doublons`), période (`24h`/`7j`/`30j`/`Tout`), états lu/favori/masqué en `localStorage`, lien `/rss.xml?tag=...`, export OPML 2.0 et résumé optionnel via Gemini côté serveur.
4. **M4 — Alertes & Promos (`/alertes`)** : chronologie filtrable (`new_free`, `promo`, `quota_cut`, `retired`, `policy_alert`), diff synthétique, comptes à rebours (`durée non garantie` si absent) et modèles copy-only `curl`/JSON (`ntfy.sh`, Telegram, Discord, Webhook HMAC).
5. **M5 — Comparateur (`/comparateur`)** : graphiques Recharts dual-mode (indice capacités composite × contexte + répartition par fournisseur) et matrice des harnais de code fin 2026 (14 actifs vs 4 archivés/stagnants).
6. **M6 — Générateur (`/generateur`)** : exports dynamiques copiables et téléchargeables (`litellm_config.yaml` avec rappel `reasoning_content`, routeur JSON `free-llm-proxy-router` / `OmniRoute`, `AGENTS.md` minimal et `memory-bank/`).
7. **M7 — Santé & Conformité (`/statut`)** : santé HTTP du pipeline, sources exclues, budget Cloudflare 0 €, transparence EEE, import/export JSON des préférences validé Zod et onglet `Admin` verrouillé (fail-closed).

---

## Démarrage rapide — Mode 1 (AI Studio Build / Local)

```bash
npm ci --ignore-scripts
npm run dev          # Lance Express + Vite sur http://localhost:3000
```

Commandes utiles :

```bash
npm run pipeline:sync   # Collecte live vers public/data/*.json
npm run pipeline:check  # Validation Zod stricte des 7 fichiers JSON
npm run lint            # Vérification TypeScript (tsc --noEmit)
npm run build           # Build production Vite (dist/)
```

---

## Déploiement gratuit — Mode 2 (Cloudflare Workers + D1 + R2 + GitHub Actions)

### 1. Préparer les ressources Cloudflare (palier 0 €)
```bash
npx wrangler d1 create ai-radar-hub
npx wrangler r2 bucket create ai-radar-hub-media
```
Reportez le `database_id` D1 retourné dans `cloudflare/wrangler.jsonc`.

### 2. Appliquer la migration D1 (SQLite + FTS5)
```bash
npm --prefix cloudflare ci --ignore-scripts
npx --prefix cloudflare wrangler d1 migrations apply ai-radar-hub --remote
```

### 3. Configurer les secrets Worker (jamais dans le code)
```bash
npx --prefix cloudflare wrangler secret put RADAR_INGEST_TOKEN
# Optionnel : déclenchement anti-pause du cron GitHub Actions
npx --prefix cloudflare wrangler secret put GITHUB_DISPATCH_TOKEN
```
Dans `cloudflare/wrangler.jsonc`, renseignez `GITHUB_REPO` (`owner/repo`) et, pour protéger `/api/admin/*`, `CF_ACCESS_TEAM_DOMAIN` + `CF_ACCESS_AUD` (Cloudflare Access Zero Trust, plan gratuit).

### 4. Configurer les secrets GitHub Actions
Dans **Settings → Secrets and variables → Actions** du dépôt :
- `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` (déploiement automatique via `.github/workflows/deploy-cloudflare.yml`)
- `RADAR_INGEST_URL` (`https://<worker>.workers.dev/api/ingest`) et `RADAR_INGEST_TOKEN`
- Optionnel (notifications) : `NTFY_TOPIC_URL` (utilisez un **nom de topic long et aléatoire** sur `ntfy.sh`), `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`, ou `DISCORD_WEBHOOK_URL`.
- Variables de dépôt optionnelles : `RADAR_HEALTH_URL` (sonde `keepalive.yml`) et `ENABLE_SNAPSHOT_AUTO_COMMIT=true` (commit auto fallback `public/data/`).

### 5. Premier déploiement
```bash
npm run build
npm --prefix cloudflare exec -- wrangler deploy
```

---

## Déploiement secours — Mode 3 (GitHub Pages 100 % statique)

1. Dans **Settings → Pages**, choisissez **Source: GitHub Actions**.
2. Optionnel : ajoutez la variable de dépôt `ENABLE_SNAPSHOT_AUTO_COMMIT=true` pour autoriser le job `commit_snapshots` de `radar-sync.yml` à rafraîchir `public/data/`.
3. Déclenchez `.github/workflows/deploy-gh-pages.yml` (compile avec `VITE_STATIC_MODE=true` et `base: './'`, compatible sous-dossier `/<repo>/`, et publie `dist/`).

---

## Documentation complémentaire

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — architecture 3 modes, flux de données et sécurité
- [`docs/SOURCES_AND_LIMITS.md`](docs/SOURCES_AND_LIMITS.md) — sources suivies, exclusions fin 2026 et conformité EEE Gemini
- [`docs/CUSTOMIZATION.md`](docs/CUSTOMIZATION.md) — thèmes OKLCH, ajout de sources et options du pipeline
- [`local-collector/README.md`](local-collector/README.md) — collecteur Python optionnel pour IP résidentielle

Licence : [MIT](LICENSE).
