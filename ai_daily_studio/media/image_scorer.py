"""Automated Image Scoring, Official X Post Search & Evidence Card Renderer.

Scores candidate images on resolution, OpenCV Laplacian sharpness, contrast, and aspect ratio;
searches X/Twitter via multi_search + fxtwitter/vxtwitter when an item lacks high-quality media;
and invokes assets/x_card_kit to render crisp pure-Chinese X cards when applicable.
"""
from __future__ import annotations

import email.utils
import json
import re
import subprocess
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

TZ_CN = timezone(timedelta(hours=8))

import cv2
import numpy as np

from ..config import ROOT
from ..search.multi_search import search as multi_search
from ..util import sha256_file, write_json

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AIDailyAIDaily/1.0"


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


def _extract_og_image_and_desc(page_url: str) -> tuple[str | None, str]:
    try:
        req = urllib.request.Request(page_url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=10) as r:
            ctype = (r.headers.get("Content-Type") or "").lower()
            if "html" not in ctype:
                return None, ""
            raw = r.read(160_000).decode("utf-8", errors="replace")
        og = None
        for pat in (
            r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
            r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
            r'<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']+)["\']',
        ):
            m = re.search(pat, raw, re.I)
            if m:
                cand = m.group(1).strip()
                if cand.startswith("http"):
                    og = cand
                    break
        desc_m = re.search(r'<meta[^>]+(?:name=["\']description["\']|property=["\']og:description["\'])[^>]+content=["\']([^"\']+)["\']', raw, re.I)
        desc = desc_m.group(1).strip() if desc_m else ""
        return og, desc
    except Exception:
        return None, ""


def _parse_tweet_dt(created_at: str) -> datetime | None:
    s = str(created_at or "").strip()
    if not s:
        return None
    try:
        dt = email.utils.parsedate_to_datetime(s)
        return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        pass
    for fmt in ("%a %b %d %H:%M:%S %z %Y", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(s, fmt)
            return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except Exception:
            continue
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def is_tweet_fresh(
    tweet: dict[str, Any],
    target_date: str | None = None,
    max_age_days: int = 3,
) -> tuple[bool, str]:
    """Hard freshness gate for X posts: reject tweets older than max_age_days from target_date."""
    tw_dt = _parse_tweet_dt(str(tweet.get("created_at") or ""))
    if tw_dt is None:
        return False, "missing_or_unparseable_date"
    if target_date:
        try:
            ref_dt = datetime.strptime(target_date[:10], "%Y-%m-%d").replace(
                hour=23, minute=59, second=59, tzinfo=TZ_CN
            ).astimezone(timezone.utc)
        except Exception:
            ref_dt = datetime.now(timezone.utc)
    else:
        ref_dt = datetime.now(timezone.utc)
    age_days = (ref_dt - tw_dt).total_seconds() / 86400.0
    if age_days > float(max_age_days):
        return False, f"stale_{age_days:.1f}d_old({tw_dt.strftime('%Y-%m-%d')})"
    if age_days < -1.5:
        return False, f"future_date({tw_dt.strftime('%Y-%m-%d')})"
    return True, tw_dt.astimezone(TZ_CN).strftime("%Y-%m-%d")


def is_tweet_relevant(item: dict[str, Any], tweet: dict[str, Any]) -> bool:
    """Verify entity/keyword overlap between the news item and candidate tweet."""
    stop = {"the", "and", "for", "with", "new", "from", "that", "this", "api", "model", "ai", "llm"}
    title = str(item.get("title") or "")
    brand = str(item.get("brand") or "")
    hay = f"{tweet.get('author') or ''} {tweet.get('handle') or ''} {tweet.get('text') or ''}".lower()
    en_tokens = [w.lower() for w in re.findall(r"[A-Za-z][A-Za-z0-9\-\.]{2,}", f"{brand} {title}") if w.lower() not in stop]
    zh_tokens = re.findall(r"[\u4e00-\u9fff]{2,4}", f"{brand} {title}")
    en_hits = sum(1 for tok in dict.fromkeys(en_tokens) if tok in hay)
    zh_hits = sum(1 for tok in dict.fromkeys(zh_tokens) if tok in hay)
    if en_hits >= 1 or zh_hits >= 2:
        return True
    if brand and len(brand) >= 2 and brand.lower() in hay:
        return True
    return False


def enrich_item_media(
    item: dict[str, Any],
    media_dir: Path,
    idx: int,
    enable_search: bool = True,
    root: Path | None = None,
    target_date: str | None = None,
    max_tweet_age_days: int = 3,
) -> dict[str, Any]:
    """Select best local image or find FRESH, RELEVANT official X post / OG article media."""
    r = Path(root or ROOT)
    media_dir.mkdir(parents=True, exist_ok=True)
    candidates: list[dict[str, Any]] = []
    rejected_tweets: list[str] = []

    def _try_url(img_url: str, tag: str) -> None:
        ext = ".png" if ".png" in img_url.lower() else ".jpg"
        dst = media_dir / f"item_{idx:02d}_{tag}{ext}"
        if download_image(img_url, dst):
            sc = score_image_file(dst)
            if sc.get("ok"):
                candidates.append({"path": str(dst), "url": img_url, **sc})

    def _accept_tweet(tw: dict[str, Any] | None) -> dict[str, Any] | None:
        if not tw:
            return None
        fresh, info = is_tweet_fresh(tw, target_date=target_date, max_age_days=max_tweet_age_days)
        if not fresh:
            rejected_tweets.append(f"{tw.get('url')}: {info}")
            return None
        if not is_tweet_relevant(item, tw):
            rejected_tweets.append(f"{tw.get('url')}: entity_mismatch")
            return None
        tw["verified_date"] = info
        return tw

    for j, img_url in enumerate((item.get("images") or [])[:4]):
        _try_url(img_url, f"cand_{j}")

    tweet_data = None
    web_hit = None
    if enable_search:
        all_u = [item.get("url") or ""] + list(item.get("all_urls") or [])
        for u in all_u:
            if "x.com/" in u or "twitter.com/" in u:
                tw = _accept_tweet(fetch_tweet_fxtwitter(u))
                if tw:
                    tweet_data = tw
                    break
        if not tweet_data:
            after_clause = ""
            if target_date:
                try:
                    d_after = datetime.strptime(target_date[:10], "%Y-%m-%d") - timedelta(days=max_tweet_age_days)
                    after_clause = f" after:{d_after.strftime('%Y-%m-%d')}"
                except Exception:
                    pass
            q_x = f"site:x.com {item.get('brand', '')} {item.get('title', '')[:45]}{after_clause}"
            sr_x = multi_search(q_x, max_results=5, root=r)
            for row in sr_x.get("results") or []:
                tw = _accept_tweet(fetch_tweet_fxtwitter(row.get("url") or ""))
                if tw:
                    tweet_data = tw
                    break
        # Also query Search APIs broadly for official announcement / GitHub / media images
        if not candidates:
            q_web = f"{item.get('brand', '')} {item.get('title', '')[:50]}"
            sr_w = multi_search(q_web, max_results=5, root=r)
            for k, row in enumerate(sr_w.get("results") or []):
                u = str(row.get("url") or "")
                if not u:
                    continue
                if not web_hit:
                    web_hit = {"title": row.get("title") or "", "url": u, "snippet": row.get("snippet") or "", "provider": row.get("provider") or ""}
                og_img, og_desc = _extract_og_image_and_desc(u)
                if og_img:
                    _try_url(og_img, f"og_{k}")
                    if candidates:
                        if og_desc and web_hit:
                            web_hit["snippet"] = web_hit["snippet"] or og_desc
                        break

    candidates.sort(key=lambda x: x["score"], reverse=True)
    best_img = candidates[0] if candidates else None

    return {
        "best_image": best_img,
        "tweet": tweet_data,
        "web_hit": web_hit,
        "rejected_tweets": rejected_tweets,
        "verdict": "match" if (best_img or tweet_data or web_hit) else "text_card_fallback",
    }
