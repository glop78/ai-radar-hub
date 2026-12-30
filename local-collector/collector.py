#!/usr/bin/env python3
"""Optional residential-IP collector for AI Radar Hub.

Default mode is --dry-run (prints JSON report without pushing anywhere).
Designed to run locally where cloud IPs face HTTP 403/429 rate limits:
  - HTTP status probes (200 / 402 / 429) on public LLM endpoints
  - Optional YouTube transcripts via youtube-transcript-api or yt-dlp (if installed)
  - Optional authenticated push to /api/ingest using env vars only
"""

from __future__ import annotations

import argparse
import ipaddress
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any

DEFAULT_PROBES = [
    {"id": "openrouter", "name": "OpenRouter Models API", "url": "https://openrouter.ai/api/v1/models"},
    {"id": "free-llm", "name": "Free-LLM (jsDelivr)", "url": "https://cdn.jsdelivr.net/gh/nejib1/Free-LLM@main/data/providers.json"},
    {"id": "models-dev", "name": "models.dev API", "url": "https://models.dev/api.json"},
    {"id": "mistral-docs", "name": "Mistral Docs", "url": "https://docs.mistral.ai/"},
]

YOUTUBE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
MAX_BODY_BYTES = 1_000_000


def is_safe_public_url(url: str) -> bool:
    """Allow only http/https URLs resolving to non-private, non-loopback IPs."""
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return False
    host = parsed.hostname.lower()
    if host in ("localhost", "localhost.localdomain"):
        return False
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            return False
    return True


def probe_url(entry: dict[str, str], timeout: int = 10) -> dict[str, Any]:
    url = entry["url"]
    checked_at = datetime.now(timezone.utc).isoformat()
    if not is_safe_public_url(url):
        return {
            "id": entry["id"],
            "name": entry["name"],
            "url": url,
            "http_status": None,
            "verdict": "blocked_ssrf_guard",
            "checked_at": checked_at,
        }

    req = urllib.request.Request(
        url,
        method="GET",
        headers={"User-Agent": "ai-radar-hub-local-collector/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            _ = resp.read(1024)
            code = resp.getcode()
            verdict = "ok" if 200 <= code < 300 else f"http_{code}"
            return {
                "id": entry["id"],
                "name": entry["name"],
                "url": url,
                "http_status": code,
                "verdict": verdict,
                "checked_at": checked_at,
            }
    except urllib.error.HTTPError as err:
        verdict = (
            "payment_required_402"
            if err.code == 402
            else "rate_limited_429"
            if err.code == 429
            else f"http_{err.code}"
        )
        return {
            "id": entry["id"],
            "name": entry["name"],
            "url": url,
            "http_status": err.code,
            "verdict": verdict,
            "checked_at": checked_at,
        }
    except Exception as err:
        return {
            "id": entry["id"],
            "name": entry["name"],
            "url": url,
            "http_status": None,
            "verdict": f"error:{type(err).__name__}",
            "checked_at": checked_at,
        }


def fetch_youtube_transcript(video_id: str) -> dict[str, Any]:
    if not YOUTUBE_ID_RE.match(video_id):
        return {"video_id": video_id, "status": "invalid_id", "text_excerpt": ""}

    # 1) Optional python package: youtube-transcript-api
    try:
        from youtube_transcript_api import YouTubeTranscriptApi  # type: ignore

        chunks = YouTubeTranscriptApi.get_transcript(video_id, languages=["fr", "en"])
        text = " ".join(str(c.get("text", "")) for c in chunks).strip()
        return {
            "video_id": video_id,
            "status": "ok_youtube_transcript_api",
            "text_excerpt": text[:2000],
        }
    except Exception:
        pass

    # 2) Optional CLI: yt-dlp (safe argv list, no shell)
    yt_dlp = shutil.which("yt-dlp")
    if yt_dlp:
        url = f"https://www.youtube.com/watch?v={video_id}"
        try:
            proc = subprocess.run(
                [yt_dlp, "--skip-download", "--write-auto-sub", "--sub-lang", "fr,en", "--dump-json", url],
                capture_output=True,
                text=True,
                timeout=30,
                shell=False,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout:
                data = json.loads(proc.stdout[:MAX_BODY_BYTES])
                return {
                    "video_id": video_id,
                    "status": "ok_yt_dlp_metadata",
                    "title": str(data.get("title", "")),
                    "text_excerpt": str(data.get("description", ""))[:1000],
                }
        except Exception:
            pass

    return {
        "video_id": video_id,
        "status": "unavailable_install_optional_deps",
        "text_excerpt": "",
    }


def push_to_ingest(report: dict[str, Any], ingest_url: str, token: str) -> int:
    parsed = urllib.parse.urlparse(ingest_url)
    if parsed.scheme not in ("https", "http"):
        raise ValueError("RADAR_INGEST_URL must use http:// or https://")
    payload = json.dumps(report).encode("utf-8")
    req = urllib.request.Request(
        ingest_url,
        data=payload,
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": "ai-radar-hub-local-collector/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return int(resp.getcode())


def main() -> int:
    parser = argparse.ArgumentParser(description="AI Radar Hub local residential-IP collector")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        default=True,
        help="Mode par défaut : affiche le rapport JSON sans pousser vers un serveur.",
    )
    parser.add_argument(
        "--push",
        action="store_true",
        help="Envoie le rapport vers RADAR_INGEST_URL avec RADAR_INGEST_TOKEN.",
    )
    parser.add_argument(
        "--youtube",
        nargs="*",
        default=[],
        help="IDs vidéo YouTube (11 caractères) pour récupération optionnelle des sous-titres/métadonnées.",
    )
    parser.add_argument(
        "--out",
        default="",
        help="Chemin optionnel de sauvegarde du rapport JSON local.",
    )
    args = parser.parse_args()

    probes = [probe_url(entry) for entry in DEFAULT_PROBES]
    transcripts = [fetch_youtube_transcript(vid) for vid in args.youtube]

    report = {
        "collector": "local-collector/1.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "mode": "push" if args.push else "dry_run",
        "probes": probes,
        "youtube": transcripts,
    }

    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(report, fh, ensure_ascii=False, indent=2)

    print(json.dumps(report, ensure_ascii=False, indent=2))

    if args.push:
        ingest_url = os.environ.get("RADAR_INGEST_URL", "").strip()
        token = os.environ.get("RADAR_INGEST_TOKEN", "").strip()
        if not ingest_url or not token:
            print("Erreur: RADAR_INGEST_URL et RADAR_INGEST_TOKEN requis pour --push.", file=sys.stderr)
            return 2
        status = push_to_ingest(report, ingest_url, token)
        print(f"Push /api/ingest HTTP {status}", file=sys.stderr)
        return 0 if 200 <= status < 300 else 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
