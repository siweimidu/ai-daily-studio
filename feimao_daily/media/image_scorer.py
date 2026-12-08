"""Automated Image Scoring, Official X Post Search & Evidence Card Renderer.

Scores candidate images on resolution, OpenCV Laplacian sharpness, contrast, and aspect ratio;
searches X/Twitter via multi_search + fxtwitter/vxtwitter when an item lacks high-quality media;
and invokes assets/x_card_kit to render crisp pure-Chinese X cards when applicable.
"""
from __future__ import annotations

import json
import re
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

import cv2
import numpy as np

from ..config import ROOT
from ..search.multi_search import search as multi_search
from ..util import sha256_file, write_json

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) FeimaoAIDaily/1.0"


def score_image_file(img_path: Path) -> dict[str, Any]:
    if not img_path.exists() or img_path.stat().st_size < 4096:
        return {"ok": False, "score": 0.0, "reason": "too_small_or_missing"}
    img = cv2.imread(str(img_path))
    if img is None:
        return {"ok": False, "score": 0.0, "reason": "unreadable"}
    h, w = img.shape[:2]
    if w < 320 or h < 200:
        return {"ok": False, "score": 0.0, "reason": f"low_res_{w}x{h}"}
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    contrast = float(gray.std())
    aspect = w / max(h, 1)
    aspect_score = 25.0 if 0.7 <= aspect <= 2.3 else 8.0
    res_score = min(40.0, (w * h) / 25000.0)
    sharp_score = min(20.0, sharpness / 25.0)
    contrast_score = min(15.0, contrast / 4.0)
    total = round(aspect_score + res_score + sharp_score + contrast_score, 2)
    return {
        "ok": True,
        "width": w,
        "height": h,
        "sharpness": round(sharpness, 1),
        "contrast": round(contrast, 1),
        "score": total,
        "sha256": sha256_file(img_path),
    }


def download_image(url: str, dst: Path) -> bool:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=14) as r:
            ctype = (r.headers.get("Content-Type") or "").lower()
            if "svg" in ctype or "html" in ctype:
                return False
            data = r.read()
        if len(data) < 4096:
            return False
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_bytes(data)
        return True
    except Exception:
        return False


def fetch_tweet_fxtwitter(status_url: str) -> dict[str, Any] | None:
    m = re.search(r"(?:x\.com|twitter\.com)/([^/]+)/status/(\d+)", status_url)
    if not m:
        return None
    user, tid = m.group(1), m.group(2)
    for api_base in (f"https://api.fxtwitter.com/{user}/status/{tid}", f"https://api.vxtwitter.com/{user}/status/{tid}"):
        try:
            req = urllib.request.Request(api_base, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=12) as r:
                doc = json.loads(r.read().decode("utf-8", "replace"))
            tw = doc.get("tweet") or doc
            if tw and tw.get("text"):
                media_urls = []
                for ph in ((tw.get("media") or {}).get("photos") or []):
                    if ph.get("url"):
                        media_urls.append(ph["url"])
                return {
                    "url": f"https://x.com/{user}/status/{tid}",
                    "author": (tw.get("author") or {}).get("name") or tw.get("user_name") or user,
                    "handle": (tw.get("author") or {}).get("screen_name") or tw.get("user_screen_name") or user,
                    "text": str(tw.get("text") or ""),
                    "created_at": str(tw.get("created_at") or tw.get("date") or ""),
                    "likes": tw.get("likes") or 0,
                    "replies": tw.get("replies") or 0,
                    "media_urls": media_urls,
                }
        except Exception:
            continue
    return None


def enrich_item_media(item: dict[str, Any], media_dir: Path, idx: int,
                      enable_search: bool = True, root: Path | None = None) -> dict[str, Any]:
    """Select best local image or find official X post for an item."""
    r = Path(root or ROOT)
    media_dir.mkdir(parents=True, exist_ok=True)
    candidates: list[dict[str, Any]] = []

    for j, img_url in enumerate((item.get("images") or [])[:4]):
        ext = ".png" if ".png" in img_url.lower() else ".jpg"
        dst = media_dir / f"item_{idx:02d}_cand_{j}{ext}"
        if download_image(img_url, dst):
            sc = score_image_file(dst)
            if sc.get("ok"):
                candidates.append({"path": str(dst), "url": img_url, **sc})

    candidates.sort(key=lambda x: x["score"], reverse=True)
    best_img = candidates[0] if candidates else None

    tweet_data = None
    if enable_search:
        # Check if item URL itself is X/Twitter, else search X
        all_u = [item.get("url") or ""] + list(item.get("all_urls") or [])
        for u in all_u:
            if "x.com/" in u or "twitter.com/" in u:
                tweet_data = fetch_tweet_fxtwitter(u)
                if tweet_data:
                    break
        if not tweet_data:
            q = f"site:x.com {item.get('brand', '')} {item.get('title', '')[:45]}"
            sr = multi_search(q, max_results=3, root=r)
            for row in sr.get("results") or []:
                tw = fetch_tweet_fxtwitter(row["url"])
                if tw:
                    tweet_data = tw
                    break

    return {
        "best_image": best_img,
        "tweet": tweet_data,
        "verdict": "match" if (best_img or tweet_data) else "text_card_fallback",
    }
