"""Today-Only Bilibili AI Daily Pinned Comment & Description Collector."""
from __future__ import annotations

import json
import os
import re
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from ..config import ROOT, load_config
from ..util import read_json

TZ_SH = timezone(timedelta(hours=8))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"


def _cookie_header(root: Path) -> str:
    raw_env = os.environ.get("BILI_COOKIES_JSON")
    raw = json.loads(raw_env) if raw_env else (
        read_json(root / "secrets" / "bilibili.json")
        or read_json(root / "secrets" / "biliup-upload-cookies.json")
        or {}
    )
    lst = (raw.get("cookie_info") or {}).get("cookies") or (raw if isinstance(raw, list) else raw.get("cookies")) or []
    if lst:
        return "; ".join(f"{c.get('name')}={c.get('value')}" for c in lst if c.get("name"))
    if isinstance(raw, dict):
        return "; ".join(f"{k}={v}" for k, v in raw.items() if k in ("SESSDATA", "bili_jct", "DedeUserID", "DedeUserID__ckMd5", "sid"))
    return ""


def _bili_get(url: str, cookie: str, referer: str = "https://www.bilibili.com/") -> dict[str, Any]:
    hdrs = {"User-Agent": UA, "Referer": referer}
    if cookie:
        hdrs["Cookie"] = cookie
    req = urllib.request.Request(url, headers=hdrs)
    with urllib.request.urlopen(req, timeout=14) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def parse_timeline_bullets(text: str) -> list[str]:
    bullets = []
    for ln in (text or "").splitlines():
        s = ln.strip()
        m = re.match(r"^(?:\d{1,2}:\d{2}(?::\d{2})?|\d+[.、)])\s*(.+)$", s)
        if m:
            item = m.group(1).strip()
            if len(item) >= 6 and not any(x in item for x in ("开场", "片头", "结尾", "播送完毕", "点赞", "关注")):
                bullets.append(item)
    return bullets


def collect_bili_pinned(window_hours: float = 24.0, root: Path | None = None, max_ups: int | None = None) -> dict[str, Any]:
    r = Path(root or ROOT)
    cfg = load_config(r)
    ups_path = cfg.path_of("collect.bili_ups", "config/bili_ups.json")
    ups = read_json(ups_path, []) or []
    if max_ups:
        ups = ups[:max_ups]
    cookie = _cookie_header(r)
    cutoff = time.time() - window_hours * 3600.0
    today_items: list[dict[str, Any]] = []
    errors: list[dict[str, str]] = []

    for up in ups:
        mid = str(up.get("mid") or "").strip()
        name = str(up.get("name") or mid)
        if not mid:
            continue
        try:
            arc = _bili_get(f"https://api.bilibili.com/x/space/wbi/arc/search?mid={mid}&ps=5&pn=1", cookie, f"https://space.bilibili.com/{mid}")
            if arc.get("code") != 0:
                # Fallback non-wbi public dynamic/archive endpoint
                arc = _bili_get(f"https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/space?host_mid={mid}", cookie, f"https://space.bilibili.com/{mid}")
                vlist = []
                for card in ((arc.get("data") or {}).get("items") or [])[:5]:
                    major = ((card.get("modules") or {}).get("module_dynamic") or {}).get("major") or {}
                    arch = major.get("archive") or {}
                    pub_ts = ((card.get("modules") or {}).get("module_author") or {}).get("pub_ts") or 0
                    if arch.get("bvid"):
                        vlist.append({"bvid": arch["bvid"], "aid": arch.get("aid"), "title": arch.get("title"), "created": pub_ts})
            else:
                vlist = ((arc.get("data") or {}).get("list") or {}).get("vlist") or []
        except Exception as e:
            errors.append({"up": name, "error": str(e)[:120]})
            continue

        for v in vlist:
            created = float(v.get("created") or 0)
            if created < cutoff:
                continue
            bvid = str(v.get("bvid") or "")
            aid = v.get("aid")
            desc = ""
            pin_txt = ""
            try:
                view = _bili_get(f"https://api.bilibili.com/x/web-interface/view?bvid={bvid}", cookie)
                if view.get("code") == 0:
                    aid = view["data"].get("aid") or aid
                    desc = view["data"].get("desc") or ""
                if aid:
                    rep = _bili_get(f"https://api.bilibili.com/x/v2/reply/main?oid={aid}&type=1&next=0&mode=3", cookie)
                    top_up = ((rep.get("data") or {}).get("top") or {}).get("upper")
                    if top_up:
                        pin_txt = ((top_up.get("content") or {}).get("message")) or ""
            except Exception:
                pass

            bullets = parse_timeline_bullets(pin_txt) or parse_timeline_bullets(desc)
            for b in bullets:
                today_items.append({
                    "title": b,
                    "url": f"https://www.bilibili.com/video/{bvid}",
                    "summary": b,
                    "publishedAt": datetime.fromtimestamp(created, TZ_SH).isoformat(),
                    "publishedTs": created,
                    "source": f"B站置顶:{name}",
                    "sourceUrl": f"https://www.bilibili.com/video/{bvid}",
                    "images": [],
                })
        time.sleep(0.35)

    return {"ups_checked": len(ups), "items": today_items, "errors": errors}
