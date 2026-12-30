# local-collector — Collecteur optionnel IP résidentielle

Script Python autonome (standard library par défaut) permettant d'exécuter depuis une machine personnelle des vérifications bloquées ou limitées depuis des IP cloud :

- **Sondes HTTP réelles** (`200`, `402` paiement requis, `429` rate-limit) sur les APIs publiques.
- **Transcriptions / métadonnées YouTube** optionnelles si `youtube-transcript-api` ou `yt-dlp` sont installés localement.
- **Mode `--dry-run` par défaut** : aucun envoi réseau vers un serveur tant que `--push` n'est pas explicitement demandé.

## Utilisation

```bash
# Mode aperçu sécurisé (par défaut)
python3 local-collector/collector.py

# Avec sauvegarde locale + vidéos YouTube optionnelles
pip install youtube-transcript-api yt-dlp   # optionnel
python3 local-collector/collector.py --youtube dQw4w9WgXcQ --out local-report.json

# Envoi authentifié optionnel vers votre endpoint d'ingestion
export RADAR_INGEST_URL="https://votre-instance.example/api/ingest"
export RADAR_INGEST_TOKEN="votre-jeton-aleatoire"
python3 local-collector/collector.py --push
```

> Sécurité : le script vérifie le schéma `http/https`, refuse les IP privées/loopback sur les sondes, n'utilise jamais `shell=True`, et lit les jetons uniquement depuis les variables d'environnement. Note : pour mettre à jour le snapshot principal complet (catalogue/news), utilisez `npm run pipeline:sync`.
