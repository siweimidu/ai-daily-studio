"""Parallel RSS/Atom/OPML + Agent JSON/HTML Daily Collector with freshness & image extraction."""
from __future__ import annotations

import email.utils
import json
import re
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from ..config import ROOT, load_config
from ..search.multi_search import jina_read_markdown
from ..util import read_json

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AIDailyAIDaily/1.0"


def _http_get(url: str, timeout: int = 16) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/xml,application/json,text/html,*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def parse_timestamp(val: str) -> float | None:
    if not val:
        return None
    s = val.strip()
    try:
        dt = email.utils.parsedate_to_datetime(s)
        if dt:
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt.timestamp()
    except Exception:
        pass
    s2 = re.sub(r"Z$", "+00:00", s)
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%d %H:%M:%S%z", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(s2[:25], fmt)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt.timestamp()
        except Exception:
            continue
    return None


def load_feed_list(root: Path | None = None) -> list[dict[str, Any]]:
    r = Path(root or ROOT)
    cfg = load_config(r)
    feeds: list[dict[str, Any]] = []
    seen_urls: set[str] = set()

    opml_path = cfg.path_of("collect.rss_opml", "config/rss_sources.opml")
    if opml_path.exists():
        try:
            tree = ET.parse(opml_path)
            for node in tree.getroot().iter("outline"):
                u = str(node.attrib.get("xmlUrl") or "").strip()
                if u and u not in seen_urls:
                    seen_urls.add(u)
                    feeds.append({
                        "id": f"opml:{u}",
                        "name": str(node.attrib.get("text") or node.attrib.get("title") or u),
                        "type": "rss",
                        "url": u,
                    })
        except Exception:
            pass

    extra_path = cfg.path_of("collect.rss_extra", "config/rss_sources.json")
    extra_doc = read_json(extra_path, {}) or {}
    for src in extra_doc.get("manual_and_screenshot_sources") or []:
        if not src.get("enabled", True):
            continue
        u = str(src.get("url") or "").strip()
        if u and u not in seen_urls:
            seen_urls.add(u)
            feeds.append(src)
    return feeds


def _strip_html(raw: str) -> str:
    txt = re.sub(r"<(script|style)[^>]*>[\s\S]*?</\1>", " ", raw or "", flags=re.I)
    txt = re.sub(r"<[^>]+>", " ", txt)
    return re.sub(r"\s+", " ", txt).strip()


def _extract_imgs(html_str: str, base_url: str) -> list[str]:
    imgs = []
    for m in re.findall(r'<img[^>]+(?:src|data-src)=["\']([^"\']+)', html_str or "", flags=re.I):
        low = m.lower()
        if any(bad in low for bad in ("avatar", "icon", "logo", "pixel", "emoji", "sprite", "1x1")):
            continue
        abs_u = urllib.parse.urljoin(base_url, m.replace("&amp;", "&"))
        if abs_u.startswith("http") and abs_u not in imgs:
            imgs.append(abs_u)
    return imgs[:6]


def _parse_xml_feed(raw: bytes, feed_name: str, feed_url: str, window_hours: float) -> list[dict[str, Any]]:
    now = time.time()
    cutoff = now - window_hours * 3600.0
    out: list[dict[str, Any]] = []
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        return out

    # RSS 2.0 <item> or Atom <entry>
    items = root.findall(".//item")
    is_atom = False
    if not items:
        items = root.findall(".//{http://www.w3.org/2005/Atom}entry") or root.findall(".//entry")
        is_atom = True

    for it in items[:25]:
        if not is_atom:
            title = (it.findtext("title") or "").strip()
            link = (it.findtext("link") or "").strip()
            pub = (it.findtext("pubDate") or it.findtext("{http://purl.org/dc/elements/1.1/}date") or "").strip()
            desc = (it.findtext("{http://purl.org/rss/1.0/modules/content/}encoded") or it.findtext("description") or "").strip()
        else:
            ns = "{http://www.w3.org/2005/Atom}"
            title = (it.findtext(f"{ns}title") or it.findtext("title") or "").strip()
            link_el = it.find(f"{ns}link") or it.find("link")
            link = (link_el.attrib.get("href") if link_el is not None else "") or ""
            pub = (it.findtext(f"{ns}published") or it.findtext(f"{ns}updated") or it.findtext("published") or "").strip()
            desc = (it.findtext(f"{ns}content") or it.findtext(f"{ns}summary") or it.findtext("summary") or "").strip()

        if not title or not link:
            continue
        ts = parse_timestamp(pub)
        if ts is not None and ts < cutoff:
            continue
        imgs = _extract_imgs(desc, link)
        # Check <enclosure> or <media:content>
        for enc in it.iter():
            tag = enc.tag.lower()
            if tag.endswith("enclosure") or tag.endswith("content") or tag.endswith("thumbnail"):
                u = enc.attrib.get("url") or ""
                if u.startswith("http") and any(u.lower().endswith(ext) for ext in (".png", ".jpg", ".jpeg", ".webp")):
                    if u not in imgs:
                        imgs.append(u)
        out.append({
            "title": title,
            "url": link,
            "summary": _strip_html(desc)[:800],
            "publishedAt": pub,
            "publishedTs": ts or now,
            "source": feed_name,
            "sourceUrl": feed_url,
            "images": imgs[:5],
        })
    return out


def _fetch_one(src: dict[str, Any], window_hours: float) -> list[dict[str, Any]]:
    url = str(src.get("url") or "")
    name = str(src.get("name") or url)
    kind = str(src.get("type") or "rss")
    try:
        raw = _http_get(url, timeout=14)
    except Exception:
        fb = src.get("fallback_url")
        if fb:
            md = jina_read_markdown(fb)
            if md:
                return _parse_markdown_digest(md, name, fb)
        return []

    if kind == "json_api":
        try:
            doc = json.loads(raw.decode("utf-8", "replace"))
            rows = doc.get("items") or doc.get("data") or (doc if isinstance(doc, list) else [])
            out = []
            for r in rows[:20]:
                if not isinstance(r, dict):
                    continue
                t = str(r.get("title") or r.get("headline") or "").strip()
                u = str(r.get("url") or r.get("link") or "").strip()
                if not t:
                    continue
                imgs = [x for x in (r.get("images") or [r.get("image")]) if isinstance(x, str) and x.startswith("http")]
                out.append({
                    "title": t,
                    "url": u or url,
                    "summary": str(r.get("summary") or r.get("description") or "")[:600],
                    "publishedAt": str(r.get("publishedAt") or r.get("date") or ""),
                    "publishedTs": parse_timestamp(str(r.get("publishedAt") or "")) or time.time(),
                    "source": name,
                    "sourceUrl": url,
                    "images": imgs[:4],
                })
            return out
        except Exception:
            return []

    if kind == "html_daily":
        html = raw.decode("utf-8", "replace")
        # Try RSS autodiscovery first
        m = re.search(r'<link[^>]+type=["\']application/(?:rss|atom)\+xml["\'][^>]+href=["\']([^"\']+)', html, re.I)
        if m:
            alt = urllib.parse.urljoin(url, m.group(1).replace("&amp;", "&"))
            try:
                return _parse_xml_feed(_http_get(alt, timeout=12), name, alt, window_hours)
            except Exception:
                pass
        # Fallback: parse markdown via Jina or regex headlines
        md = jina_read_markdown(url)
        if md:
            return _parse_markdown_digest(md, name, url)
        return []

    # XML RSS / Atom
    items = _parse_xml_feed(raw, name, url, window_hours)
    if items:
        return items
    # Try autodiscovery if URL was HTML
    txt = raw[:4096].decode("utf-8", "replace")
    m = re.search(r'<link[^>]+type=["\']application/(?:rss|atom)\+xml["\'][^>]+href=["\']([^"\']+)', txt, re.I)
    if m:
        alt = urllib.parse.urljoin(url, m.group(1).replace("&amp;", "&"))
        try:
            return _parse_xml_feed(_http_get(alt, timeout=12), name, alt, window_hours)
        except Exception:
            pass
    return []


def _parse_markdown_digest(md: str, name: str, base_url: str) -> list[dict[str, Any]]:
    out = []
    imgs = re.findall(r"!\[[^\]]*\]\((https?://[^)\s]+)\)", md)
    for m in re.finditer(r"^\s*(?:#{1,3}|[-*]|\d+\.)\s+\*{0,2}([^\n]{10,110}?)\*{0,2}(?:\s|$)", md, re.M):
        raw_line = m.group(1).strip()
        if raw_line.startswith(("![", "!Image", "<img", "http://", "https://")):
            continue
        title = re.sub(r"!\[[^\]]*\]\([^)]+\)", "", raw_line)
        title = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", title).strip(" *:-[]#!")
        if len(title) < 12 or re.match(r"^(?:Image\s*\d+|\d+:\d+)$", title, re.I):
            continue
        if any(bad in title.lower() for bad in ("cookie", "privacy", "subscribe", "menu", "login", "image ")):
            continue
        out.append({
            "title": title,
            "url": base_url,
            "summary": title,
            "publishedAt": "",
            "publishedTs": time.time(),
            "source": name,
            "sourceUrl": base_url,
            "images": imgs[:2],
        })
        if len(out) >= 10:
            break
    return out


def collect_rss(window_hours: float = 36.0, max_workers: int = 12,
                root: Path | None = None, max_feeds: int | None = None) -> dict[str, Any]:
    feeds = load_feed_list(root)
    if max_feeds:
        feeds = feeds[:max_feeds]
    items: list[dict[str, Any]] = []
    ok_feeds = 0
    errors: list[dict[str, str]] = []
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futs = {pool.submit(_fetch_one, src, window_hours): src for src in feeds}
        for fut in as_completed(futs):
            src = futs[fut]
            try:
                rows = fut.result()
                if rows:
                    ok_feeds += 1
                    items.extend(rows)
            except Exception as e:
                errors.append({"feed": str(src.get("url")), "error": str(e)[:120]})
    return {
        "feeds_total": len(feeds),
        "feeds_ok": ok_feeds,
        "items_raw": len(items),
        "items": items,
        "errors": errors,
    }
