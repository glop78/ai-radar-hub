# WORKLOG.md — Journal d'exécution

## Tour 1 — 2026-12-30 (P1 : Socle, Design System OKLCH & Overview Bento)
- Workspace inspecté, `AGENTS.md` + `.agent/*` créés, `zod` installé, design system OKLCH dual-mode, navigation latérale responsive, `Cmd+K`, vue `Overview` Bento.
- Preuves Tour 1 : `6/6` tests unitaires verts, `tsc --noEmit` OK, `npm run build` OK, `playwright-cli` R1/R2 OK, taille `2 Mo`.

## Tour 2 — 2026-12-30 (P2 : Pipeline modulaire & Snapshots live vérifiés)
- Dépendance ajoutée : `fast-xml-parser` (`^5.12.2`).
- `src/shared/schemas.ts` renforcé avec `ProvenanceSchema`, `SafeHttpUrlSchema`, `IsoDateTimeSchema`, `ProviderSummarySchema`, `RadarAlertSchema`, `PipelineMetaSchema`, et schémas stricts pour `public/data/*.json`.
- Pipeline modulaire zero-React créé dans `scripts/pipeline/` : `security.ts`, `sources.ts`, `parsers.ts`, `dedupe.ts`, `orchestrator.ts`, `run.ts`, `check.ts`, `pipeline.test.ts`.
- Scripts npm ajoutés : `pipeline:sync`, `pipeline:check`.
- **Problèmes détectés et corrigés pendant le même tour** :
  1. Normalisation hex IPv4-mapped IPv6 par WHATWG `URL` (`[::ffff:7f00:1]`) → bloqué proprement dans `isBlockedIpv6`.
  2. Schéma réel `free-llm.com/catalog.json` (`{ providers: [...] }`) → parseur mis à jour (120 entrées extraites).
  3. ID de chaîne YouTube Hugging Face corrigé vers `UCHlNU7kIZhRgSbhHvFoy72w` (HTTP 200).
  4. Plafonds de réponse ajustés pour `models.dev/api.json` (`12 Mo`) et `OmniRoute Releases .atom` (`4,5 Mo`).
  5. Balises HTML encodées en entités dans les résumés Atom GitHub (`&lt;h2&gt;`) → décodage avant suppression dans `stripHtmlToText`.
  6. Formatage `1.0M` → `1M`, contexte `0` → `N/C`, accord `1 source` / `N sources`, sous-titres dynamiques dans `OverviewView`.
- **Preuves exécutables (après dernier edit)** :
  - `npm run pipeline:sync` → `snapshotMode: "live_cache"`, **28/28 sources actives HTTP 200**, `250` modèles (`35` sans CB), `72` fournisseurs, `120` clusters d’actu, `21` événements changelog, `21` alertes, `36` entrées santé (`28 ok`, `5 skipped_no_key`, `3 blacklisted`).
  - `npm run pipeline:check` → **7/7 fichiers Zod OK** (`394 Ko` total dans `public/data/`).
  - `npx --yes tsx --test src/utils/radar.test.ts scripts/pipeline/pipeline.test.ts` → **14/14 pass**.
  - `tsc --noEmit` → **exit 0**.
  - `npm run build` (`compile_applet`) → **Build succeeded**.
  - `playwright-cli` (`p2-r2-desktop-live.png`) → rendu live propre, zéro balise HTML brute, **0 erreur console, 0 warning**.
  - Taille projet hors `node_modules`/`.git`/`.playwright-cli` : **3 Mo** / 40 Mo cible (cap 250 Mo).

## Tour 3 — 2026-12-30 (P3 : Backend Mode 1 Express + Mode 2 Cloudflare + Frontend adaptatif)
- `server/radarService.ts` créé : store mémoire TTL, ETag SHA-256 + `If-None-Match` (`304`), comparaison Bearer en temps constant (`SHA-256` + `timingSafeEqual`), export routeurs `/api/free-models.json`, générateur `/rss.xml` (échappement XML strict + filtrage `?tag=`), et service optionnel `GeminiSummarizerService` (`@google/genai` `ai.interactions.create` avec `gemini-helium`, `store: false`, `thinking_level: "minimal"`, sortie JSON structurée, sans paramètres obsolètes ni outils, cache SHA-256 + quota journalier, note EEE).
- `server.ts` créé (Express + Vite dev middleware / `dist/` prod, en-têtes CSP sans `unsafe-eval`, `/api/*`, `/rss.xml`, `/api/refresh`, `POST /api/ingest` `503`/`401`/`200`, `POST /api/ai/summarize`). `package.json` mis à jour (`"dev": "tsx server.ts"`, `"start": "node server.ts"`). `.env.example` documenté avec placeholders vides.
- `cloudflare/` créé (autonome, exclu du `tsconfig.json` racine) : `wrangler.jsonc`, `package.json`, `tsconfig.json`, `migrations/0001_init.sql` (tables normalisées + index + FTS5 + triggers), `src/security.ts`, `src/auth.ts` (garde JWT Cloudflare Access RS256 fail-closed), `src/worker.ts` (Hono, `env.DB.batch()`, R2 `/img/*` anti-SSRF, `/api/admin/*`, Cron `17 */6 * * *` -> GitHub `workflow_dispatch`).
- Frontend adaptatif : `src/services/radarClient.ts` + `src/hooks/useRadarData.ts` + `src/components/TopBar.tsx` + `src/App.tsx` (bascule `/api/overview` → `/data/*.json` → `localStorage`, libellé discret `API live` / `Snapshot vérifié` / `Hors-ligne`).
- **Problèmes détectés et corrigés pendant le même tour** :
  1. Type `Uint8Array<ArrayBufferLike>` signalé par TS 7 sur `crypto.subtle.verify` dans `cloudflare/src/auth.ts` → allocation explicite `new ArrayBuffer(...)`.
  2. Token CSS `text-status-live` inexistant dans `TopBar.tsx` → remplacé par `text-accent`.
  3. CSP `connect-src 'self' https:` bloquant le WebSocket Vite en dev → `ws: wss:` autorisé uniquement hors production (`!IS_PROD`).
- **Preuves exécutables (après dernier edit)** :
  - `npx --yes tsx --test src/utils/radar.test.ts scripts/pipeline/pipeline.test.ts server/server.test.ts` → **28/28 pass**.
  - `npm run pipeline:check` → **7/7 Zod OK**.
  - `tsc --noEmit` (`lint_applet`) → **exit 0**.
  - `npm run build` (`compile_applet`) → **Build succeeded**.
  - Smoke check live port 3000 : `/api/health` `200` + ETag, `/api/free-models.json` `200` (`35` modèles sans CB OpenAI-compatibles), `/rss.xml` `200` XML valide, `POST /api/ingest` `503` (fail-closed sans jeton).
  - `playwright-cli` (`p3-desktop-api-live.png` + re-check console) → badge **`API live`**, rendu Bento propre, **0 erreur console, 0 warning**.
  - Taille projet hors `node_modules`/`.git`/`.playwright-cli` : **4 Mo** / 40 Mo cible (cap 250 Mo).

## Tour 4 — 2026-12-30 (P4 : Vues complètes M2/M3, UX power-user & PWA)
- **Logique pure** : `src/utils/gratuits.ts` (filtres URL, tri multi-colonnes, comparateur max 4, 6 snippets 1-clic), `src/utils/actus.ts` (préférences `localStorage` lu/favori/masqué, filtres période/scope/source/tag, export OPML 2.0 échappé XML), enrichissement `src/utils/radar.ts` (copie ID `:free`, aide raccourcis).
- **M2 `/gratuits`** : `GratuitsFiltersBar.tsx`, `OfferDetailDrawer.tsx`, `CompareDrawer.tsx`, `GratuitsView.tsx` (tous `< 350` lignes, zéro palette générique codée en dur).
- **M3 `/actus`** : `NewsReaderDrawer.tsx`, `ActusView.tsx` (regroupement visuel `+N doublons`, `Flux RSS` filtré, `Exporter OPML`, bouton `Résumer via Gemini` désactivé proprement en `503` sans clé serveur).
- **UX & PWA** : `ShortcutsModal.tsx`, `CommandPalette.tsx` enrichi, synchro `hashchange` dans `App.tsx`, `public/manifest.webmanifest`, `public/icon.svg`, icônes PNG `192x192` / `512x512` / `maskable-512x512` / `apple-touch-icon.png`, `public/sw.js` (bypass strict `/api/*`, `/rss.xml`, `/img/*`), enregistrement prod dans `src/main.tsx`.
- **Problèmes détectés et corrigés pendant le même tour** :
  1. `accent-emerald-600` codé en dur sur la case à cocher M2 → remplacé par `accent-[var(--accent-emerald)]`.
  2. Changement de hash direct (`#/actus` depuis `#/gratuits`) non écouté dans `App.tsx` → ajout du listener `hashchange` pour la navigation arrière/avant.
- **Preuves exécutables (après dernier edit)** :
  - `npx --yes tsx --test src/utils/radar.test.ts src/utils/p4.test.ts scripts/pipeline/pipeline.test.ts server/server.test.ts` → **36/36 pass**.
  - `npm run pipeline:check` → **7/7 Zod OK**.
  - `tsc --noEmit` (`lint_applet`) → **exit 0**.
  - `npm run build` (`compile_applet`) & `VITE_STATIC_MODE=true npm run build` → **Build succeeded**.
  - `playwright-cli` : M2 dark `1440×900` (`35 / 250`, drawer + 6 snippets), M3 dark & light `1440×900` (`103` articles, drawer + `Gemini désactivé (serveur)`), mobile `390×844` light (`0` débordement), **0 erreur console, 0 warning**.
  - Taille projet hors `node_modules`/`.git`/`.playwright-cli` : **4 Mo** / 40 Mo cible (cap 250 Mo).



## Tour 5 — 2026-12-30 (P5 : Vues complètes M4 à M7 & visuel OG)
- **Dépendance ajoutée** : `recharts`.
- **Visuel ajouté** : `public/og-radar-cover.jpg` (597 Ko, lié dans `index.html` `og:image`/`twitter:image`).
- **Logique pure** : `src/utils/alertes.ts`, `src/utils/comparateur.ts`, `src/utils/generateur.ts`, `src/utils/statut.ts` + tests `src/utils/p5.test.ts`.
- **Vues modulaires (< 350 lignes)** : `AlertesView.tsx` (267 l.), `ComparateurView.tsx` (307 l.), `GenerateurView.tsx` (324 l.), `GenerateurMemoryTab.tsx` (62 l.), `StatutView.tsx` (248 l.), `StatutComplianceTab.tsx` (184 l.), déléguées depuis `ModuleScaffold.tsx` avec passage `theme`/`setTheme` depuis `App.tsx`.
- **Corrections effectuées pendant le tour** :
  1. Chemins d'import relatifs corrigés (`../` -> `../../`) dans `AlertesView.tsx` et `ComparateurView.tsx`.
  2. `snapshot.alerts ?? []` dans `ModuleScaffold.tsx` et `source.checkedAt` dans `StatutView.tsx`.
  3. Extraction `GenerateurMemoryTab.tsx` et `StatutComplianceTab.tsx` pour respecter `< 350` lignes/fichier.
  4. Onglets `StatutView` sur une seule ligne desktop, alignement des toggles `GenerateurView`, troncature propre des libellés Y `BarChart`.
- **Preuves exécutables** :
  - `npx --yes tsx --test src/utils/radar.test.ts src/utils/p4.test.ts src/utils/p5.test.ts scripts/pipeline/pipeline.test.ts server/server.test.ts` → **44/44 pass**.
  - `npm run pipeline:check` → **7/7 Zod OK**.
  - `tsc --noEmit` (`lint_applet`) → **exit 0**.
  - `npm run build` (`compile_applet`) & `VITE_STATIC_MODE=true npm run build` → **Build succeeded**.
  - `playwright-cli` `1440×900` (dark & light) & `390×844` (mobile) : M4/M5/M6/M7 vérifiés, **0 erreur console, 0 warning, 0 débordement**, badge `API live`.
  - Taille projet hors `node_modules`/`.git`/`.playwright-cli` : **7 Mo** / 40 Mo cible.

## Tour 6 — 2026-12-30 (P6_FINAL : Automations, docs, sécurité & QA final → S11_DONE)
- **Workflows GitHub Actions** (`permissions: contents: read`, actions épinglées par commit SHA vérifiés, `npm ci --ignore-scripts`, zéro secret interpolé en `run:`) : `.github/workflows/radar-sync.yml`, `deploy-cloudflare.yml`, `deploy-gh-pages.yml`, `keepalive.yml`.
- **Collecteur local optionnel** : `local-collector/collector.py` (stdlib Python, `--dry-run` par défaut, garde SSRF, sondes 200/402/429, YouTube optionnel via `youtube-transcript-api`/`yt-dlp`, push env-gated) + `local-collector/README.md`.
- **Sécurité & config** : `public/_headers` (CSP sans `unsafe-eval`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`), `.env.example` complet (placeholders uniquement), actifs `index.html` vérifiés (`public/og-radar-cover.jpg`, `icon.svg`, `apple-touch-icon.png`, `manifest.webmanifest`).
- **Documentation & licence** : `README.md`, `docs/ARCHITECTURE.md`, `docs/SOURCES_AND_LIMITS.md`, `docs/CUSTOMIZATION.md`, `LICENSE` (MIT), `MANIFEST.json`.
- **Nettoyage** : suppression de la copie dupliquée non référencée `src/assets/images/`, `local-collector/__pycache__/` et `.playwright-cli/`.
- **Preuves finales** : `44/44` tests unitaires pass, `pipeline:check` `7/7` OK, `tsc --noEmit` OK, `npm run build` & `VITE_STATIC_MODE=true npm run build` OK, `py_compile` OK, workflows épinglés/valides, `secrets=0`, `innerHTML=0`.

## Tour 7 — 2026-12-30 (Enrichissement données FR, traduction en cascade & fiches pratiques)
- **Schémas (`src/shared/schemas.ts`)** : ajout rétrocompatible des champs optionnels `titleOriginal`, `summaryOriginal`, `lang` (`fr|en`) et `translationStatus` (`native_fr|auto_fr|untranslated`) sur `NewsItemSchema` (`.strict()`), plus `TranslationCacheEntrySchema`, `TranslationsCacheSchema`, `TipCardSchema` et `TipsFileSchema`.
- **Traduction frugale (`scripts/pipeline/translate.ts`)** : cache persistant `public/data/translations-cache.json` (clé SHA-256 `URL canonique + titre`), cascade gratuite (OpenRouter `:free` batch JSON → Cloudflare Workers AI `@cf/meta/m2m100-1.2b` → MyMemory API publique découpée `< 450` octets UTF-8, `de=MYMEMORY_EMAIL` optionnel, plafond `40` articles/run, coupe-circuit quota `429`), repli propre `untranslated`.
- **Sources vérifiées HTTP 200 (`scripts/pipeline/sources.ts` & `parsers.ts`)** : ajout FR natives (`ActuIA`, `Next.ink`, `Numerama`, `Siècle Digital`, `Korben` avec filtre mots-clés IA/LLM/open-source/gratuit strict sur les flux généralistes), EN expertes (`Simon Willison`, `MIT News CSAIL`, `Machine Learning Mastery`, `Import AI`) et catalogue GitHub `surendranb/free-inference` (`83` offres extraites dont Requesty `200 RPD` et OpenCode Zen `1M`). Décodage sûr des entités numériques (`&#8217;` → `’`) dans `scripts/pipeline/security.ts`.
- **Fiches pratiques (`public/data/tips.json`)** : 14 fiches actionnables FR validées Zod couvrant économie de tokens, prompt caching, `AGENTS.md`/`memory-bank`, HTTP `429`, endpoints gratuits, sécurité sandbox/SSRF, MCP vs `SKILL.md` (SEP-2640) et DeepSeek V4.1 Flash 1214.
- **Preuves exécutables** :
  - `npx --yes tsx --test src/utils/radar.test.ts src/utils/p4.test.ts src/utils/p5.test.ts scripts/pipeline/pipeline.test.ts scripts/pipeline/translate.test.ts server/server.test.ts` → **50/50 pass**.
  - Double `npm run pipeline:sync` → **38 sources HTTP 200**, `models=250` (`noCardModels=83`), `providers=79`, `news=120` (`nativeFr=23`), `translations-cache=56` (`cacheHits=39` au 2e run, coupe-circuit MyMemory vérifié en réel), `0` entité numérique résiduelle.
  - `npm run pipeline:check` → **9/9 Zod OK**.
  - `tsc --noEmit` / `compile_applet` / `lint_applet` → **OK**.
  - `.github/workflows/` non modifié.

## Tour 8 — 2026-12-30 (Lisibilité `/actus` & `/`, page `/astuces`, bandeaux `/gratuits` & propreté dépôt)
- **Vue d'ensemble `/` & `/actus`** : bloc `Briefing du jour` (5 actus éditoriales FR + temps de lecture estimé), extraction `OverviewBottomGrid.tsx` et `NewsCard.tsx` (tous `< 350` lignes), filtre de langue (`Toutes langues` / `Français natif` / `Traduites FR` / `Original EN`), bascule « Voir l’original / Voir en FR » dans les cartes et dans `NewsReaderDrawer.tsx` (`max-w-[65ch]`, `15.5px`, `leading-[1.65]`).
- **Page `/astuces`** : ajoutée à la sidebar (`M8`) et à `Cmd+K`, chargeur subpath-safe `useTips.ts` validant `public/data/tips.json` (`14` fiches dont `7` avec `codeSnippet` copiable en 1 clic), filtrage sur 6 catégories + favoris `localStorage`.
- **Page `/gratuits`** : bandeaux visuels cliquables (`GratuitsBucketsBar.tsx`) séparant `Permanent sans CB`, `Dépôt unique`, `Promo / Essai` et `Retiré / 402` + horodatage relatif de dernière vérification ; extraction `GratuitsCardsGrid.tsx` (`GratuitsView.tsx` à `347` lignes).
- **Propreté & déploiement** : cron décalé `55 */6 * * *` ajouté à `.github/workflows/deploy-gh-pages.yml` (SHAs préservés), `og:url` / `og:image` / `twitter:image` / `canonical` mis sur `https://actu-ia.duckdns.org/` dans `index.html` (manifest & icônes PWA relatifs préservés), `.aistudio/` ajouté à `.gitignore`, `bun.lock` conservé car `package-lock.json` est absent.
- **Corrections trouvées en QA navigateur réel (`playwright-cli`)** :
  1. `buildDailyBriefing` plaçait 5 tags bruts de releases GitHub (`0.181.0-alpha.34`, etc.) en tête du Briefing du jour → corrigé dans `src/utils/actus.ts` (priorité éditoriale FR + test de non-régression dans `src/utils/ux.test.ts`).
  2. Espacement `Rechercher… ⌘K` légèrement serré dans `TopBar.tsx` → `gap-3` et badge `<kbd>` cadré.
- **Preuves exécutables (après dernier edit)** :
  - `npx --yes tsx --test ...` (7 fichiers) → **54/54 pass**.
  - `npm run pipeline:check` → **9/9 Zod OK**.
  - `tsc --noEmit` (`lint_applet`), `compile_applet`, `VITE_STATIC_MODE=true npm run build` → **OK**.
  - `playwright-cli` (`1440×900` dark & light + `390×844` mobile) : Briefing du jour vérifié (5 articles FR éditoriaux), `/actus` (`120` articles), `/astuces` (`14` fiches, `7` blocs code), `/gratuits` (`83` lignes, 4 bandeaux), **0 erreur console, 0 warning, 0 débordement horizontal**.

