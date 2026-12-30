# Sources, limites et conformité EEE

## Sources actives sans clé (Tier 1 & Tier 2)

- **Catalogues JSON** : OpenRouter (`/api/v1/models`), Free-LLM via jsDelivr (`providers.json` et `catalog.json`), ClawLabsAI (`free-ai-models`), `models.dev/api.json`, Hacker News Algolia.
- **Flux Atom/RSS** : blogs officiels (OpenAI, DeepMind, Google AI, Hugging Face, NVIDIA, AWS ML), arXiv `cs.AI`, GitHub Releases `.atom` des harnais/routeurs suivis et métadonnées YouTube RSS uniquement.
- **Dernière vérification live** : **28/28 sources actives HTTP 200** (`394 Ko` dans `public/data/`, `250` modèles dont `35` sans CB, `72` fournisseurs, `120` clusters d'actualités, `21` événements changelog, `21` alertes).

## Connecteurs optionnels (désactivés sans variable d'env)

- `GOOGLE_NEWS_RSS_ENABLED`
- `KEENABLE_API_KEY`, `TAVILY_API_KEY`, `EXA_API_KEY`, `FIRECRAWL_API_KEY`

## Sources volontairement exclues (fin 2026)

| Source | Raison d'exclusion | Alternative |
| --- | --- | --- |
| Reddit (`.json` / RSS / scraping) | Blocages 403/429 serveur et API payante sans OAuth approuvé | HN Algolia, flux officiels |
| X / Twitter & instances Nitter / XCancel | API payante, instances publiques en `410 Gone` ou instables | Blogs officiels & Releases GitHub |
| Transcriptions YouTube depuis IP cloud | Rate-limit / blocage systématique des IP de datacenters | Métadonnées RSS + `local-collector/` optionnel |

## Indice capacités composite (M5)

Le score affiché sur le nuage de points `/comparateur` est un **indice composite déterministe (0–100)** calculé uniquement à partir des attributs observés (`tools`, `vision`, `reasoning`, `openaiCompat`, `data_policy`, `verification_tier`). Il ne s'agit **pas** d'un benchmark externe.

## Transparence EEE & palier gratuit Gemini

La route optionnelle `POST /api/ai/summarize` appelle l'API Gemini exclusivement côté serveur (`server.ts`) avec cache SHA-256 et quota journalier. En palier gratuit, l'API Gemini opère sur des régions US/global : **réservez cette fonction à un usage personnel ou de développement**. Pour un site public ouvert à des utilisateurs finaux dans l'EEE/CH/UK, désactivez `GEMINI_API_KEY` et servez uniquement le cache déterministe (`public/data/*.json`) ou Cloudflare Workers AI (Mode 2).

## Limites gratuites Cloudflare (Mode 2)

Les estimations affichées dans `/statut` (Workers 100 K req/j, D1 5 M lectures/j & 100 K écritures/j, R2 10 Go/mois, Workers AI 10 K Neurons/j) permettent un fonctionnement à **0 €** tant que le trafic reste personnel/communautaire modéré. Le cron Worker (`17 */6 * * *`) déclenche `workflow_dispatch` GitHub pour prévenir la pause automatique des workflows planifiés après 60 jours d'inactivité.
