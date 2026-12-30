# HANDOFF.md — État final

- **État courant** : `S11_DONE` (Tour 6 final validé)
- **Preuves finales** : `44/44` tests unitaires verts, `pipeline:check` `7/7` OK, `tsc --noEmit` OK, builds Mode 1 (`npm run build`) et Mode 3 (`VITE_STATIC_MODE=true npm run build`) OK, workflows `.github/workflows/*.yml` épinglés par SHA vérifiés, `local-collector/collector.py` syntaxe OK, **0 fuite de secret**, **0 `innerHTML`/`dangerouslySetInnerHTML`**, `public/_headers` + `MANIFEST.json` + docs françaises + `LICENSE` (MIT) en place.
- **Livrables Tour 6** : `.github/workflows/{radar-sync,deploy-cloudflare,deploy-gh-pages,keepalive}.yml`, `local-collector/{collector.py,README.md}`, `public/_headers`, `.env.example` complet, `README.md`, `docs/{ARCHITECTURE,SOURCES_AND_LIMITS,CUSTOMIZATION}.md`, `LICENSE` (MIT), `MANIFEST.json`.
- **Actions manuelles utilisateur restantes** :
  1. Synchroniser le dépôt vers GitHub.
  2. (Mode 2) Créer la base D1 et le bucket R2, renseigner `database_id` dans `cloudflare/wrangler.jsonc`, appliquer `migrations/0001_init.sql`.
  3. Configurer les secrets (`RADAR_INGEST_TOKEN`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `RADAR_INGEST_URL`, et optionnellement `NTFY_TOPIC_URL` / Telegram / Discord / Access).
  4. Lancer le premier déploiement (Mode 2 Cloudflare ou Mode 3 GitHub Pages).
