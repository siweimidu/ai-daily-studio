"""Deduplication, Same-Day Freshness Gate, Multi-Factor Confidence Scoring & Auto-Mood Tagging."""
from __future__ import annotations

import difflib
import email.utils
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from ..config import ROOT
from ..util import read_json, write_json

TZ_CN = timezone(timedelta(hours=8))

OFFICIAL_DOMAINS = (
    "openai.com", "anthropic.com", "deepmind.google", "blog.google", "ai.meta.com",
    "deepseek.com", "qwenlm.github.io", "github.com", "arxiv.org", "huggingface.co",
    "nvidia.com", "x.ai", "mistral.ai", "volcengine.com", "alibabacloud.com",
    "microsoft.com", "apple.com", "moonshot.cn", "minimax.io", "zhipuai.cn",
)

TIER1_SOURCES = (
    "ainewslog", "aibase", "juya", "aihot", "ai225", "deepseek", "xmon", "hex2077",
    "bilibili", "unclejoeyao", "official", "arxiv", "github", "x.com",
)

CATEGORY_RULES = [
    ("智能体", ["agent", "智能体", "codex", "claude code", "antigravity", "openclaw", "hermes", "mcp", "harness", "workbuddy", "cua"]),
    ("模型发布", ["发布", "开源", "weights", "模型", "gemini", "gpt-", "claude ", "deepseek", "qwen", "glm", "llama", "grok", "minimax", "kimi"]),
    ("开发生态", ["sdk", "api", "cli", "github", "pr", "框架", "推理", "vllm", "tensor", "plugin", "cursor", "vscode", "ide", "qoder", "opencode"]),
    ("产品应用", ["app", "桌面", "插件", "功能", "上线", "学生", "会员", "黑五", "折扣", "剪映", "搜索", "浏览器"]),
    ("行业动态", ["融资", "ipo", "收购", "合作", "财报", "微软", "谷歌", "openai", "anthropic", "nvidia", "腾讯", "阿里", "字节"]),
    ("前瞻与传闻", ["传闻", "疑似", "痕迹", "检测", "灰度", "或将", "曝光", "泄露", "预计", "预告"]),
]


def classify_category(title: str, summary: str = "") -> str:
    txt = f"{title} {summary}".lower()
    for cat, kws in CATEGORY_RULES:
        if any(k in txt for k in kws):
            return cat
    return "要闻"


def pick_mood(title: str, summary: str = "", root: Path | None = None, default: str = "talk_nod") -> str:
    r = Path(root or ROOT)
    presets = read_json(r / "mascot_kit" / "presets.json", {}) or {}
    txt = f"{title} {summary}".lower()
    for rule in presets.get("keyword_rules") or []:
        if any(k.lower() in txt for k in (rule.get("keywords") or [])):
            return str(rule.get("mood") or default)
    return default


def pick_cue_mood(cue_text: str, item_mood: str = "talk_nod", root: Path | None = None) -> str:
    return pick_mood(cue_text, "", root=root, default=item_mood or "talk_nod")


def extract_brand(title: str) -> str:
    brands = [
        "OpenAI", "Anthropic", "Claude", "Google", "Gemini", "DeepSeek", "Qwen", "Alibaba",
        "Meta", "NVIDIA", "Microsoft", "Apple", "Grok", "xAI", "MiniMax", "Kimi", "GLM",
        "ByteDance", "豆包", "腾讯", "阿里", "百度", "字节", "GitHub", "Cursor", "Antigravity",
        "Qoder", "OpenCode", "PixVerse", "Perplexity", "Mistral",
    ]
    low = title.lower()
    for b in brands:
        if b.lower() in low:
            return b.strip()
    m = re.match(r"^([A-Za-z0-9\-]+)", title.strip())
    return m.group(1) if m else "AI"


def _norm_title(t: str) -> str:
    return re.sub(r"[^a-z0-9\u4e00-\u9fff]+", "", t.lower())


def _reference_ts(target_date: str | None) -> float:
    if not target_date:
        return time.time()
    try:
        dt = datetime.strptime(target_date[:10], "%Y-%m-%d").replace(hour=23, minute=59, second=59, tzinfo=TZ_CN)
        return min(time.time(), dt.timestamp()) if dt.date() == datetime.now(TZ_CN).date() else dt.timestamp()
    except Exception:
        return time.time()


def _parse_pub_ts(item: dict[str, Any]) -> float | None:
    raw_ts = item.get("publishedTs")
    if raw_ts is not None:
        try:
            v = float(raw_ts)
            if v > 1_000_000_000:
                return v
        except Exception:
            pass
    pub_s = str(item.get("publishedAt") or "").strip()
    if not pub_s:
        return None
    try:
        return email.utils.parsedate_to_datetime(pub_s).timestamp()
    except Exception:
        pass
    try:
        dt = datetime.fromisoformat(pub_s.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=TZ_CN)
        return dt.timestamp()
    except Exception:
        return None


def compute_confidence(
    title: str,
    summary: str,
    urls: list[str],
    sources: set[str],
    has_images: bool,
    age_h: float | None,
    max_age_hours: float = 48.0,
) -> float:
    """Multi-factor confidence score (0..100): freshness + authority + corroboration + fact density."""
    if age_h is None:
        freshness_pts = 12.0
    else:
        freshness_pts = 30.0 * max(0.0, 1.0 - max(0.0, age_h) / max(max_age_hours, 1.0))

    urls_low = " ".join(u.lower() for u in urls if u)
    src_low = " ".join(s.lower() for s in sources if s)
    if any(dom in urls_low for dom in OFFICIAL_DOMAINS):
        authority_pts = 30.0
    elif any(t1 in src_low or t1 in urls_low for t1 in TIER1_SOURCES):
        authority_pts = 22.0
    else:
        authority_pts = 14.0

    corroboration_pts = min(25.0, 10.0 + max(0, len(sources) - 1) * 7.5)

    txt = f"{title} {summary}"
    has_metrics = bool(re.search(r"(?:\d+(?:\.\d+)?%|\bv?\d+\.\d+\b|\d+\s*(?:ms|GB|TB|B|M|K|倍|亿|万|分))", txt, re.I))
    fact_pts = (8.0 if has_metrics else 2.0) + (7.0 if (len(summary) >= 35 or has_images) else 2.0)

    return round(min(100.0, freshness_pts + authority_pts + corroboration_pts + fact_pts), 1)


def dedup_and_rank(
    raw_items: list[dict[str, Any]],
    top_n: int = 16,
    seen_days: int = 4,
    root: Path | None = None,
    target_date: str | None = None,
    max_age_hours: float = 48.0,
    min_confidence: float = 55.0,
) -> list[dict[str, Any]]:
    r = Path(root or ROOT)
    seen_path = r / "episodes" / "seen_history.json"
    seen_doc = read_json(seen_path, {"items": []}) or {"items": []}
    ref_ts = _reference_ts(target_date)
    now = time.time()
    recent_seen = [x for x in (seen_doc.get("items") or []) if now - float(x.get("ts") or 0) < seen_days * 86400]
    seen_norms = [x.get("norm") for x in recent_seen if x.get("norm")]

    clusters: list[dict[str, Any]] = []
    for item in raw_items:
        title = str(item.get("title") or "").strip()
        if len(title) < 8:
            continue
        pub_ts = _parse_pub_ts(item)
        if pub_ts is not None:
            age_h = (ref_ts - pub_ts) / 3600.0
            # Hard same-day / freshness gate: reject stale news > max_age_hours old
            if age_h > max_age_hours or age_h < -24.0:
                continue

        norm = _norm_title(title)
        if not norm:
            continue
        if any(difflib.SequenceMatcher(None, norm, sn).ratio() >= 0.80 for sn in seen_norms):
            continue

        matched = None
        for cl in clusters:
            if difflib.SequenceMatcher(None, norm, cl["norm"]).ratio() >= 0.72:
                matched = cl
                break
        if matched:
            matched["sources"].add(item.get("source") or "")
            matched["urls"].append(item.get("url") or "")
            for im in (item.get("images") or []):
                if im not in matched["images"]:
                    matched["images"].append(im)
            if len(item.get("summary") or "") > len(matched["summary"]):
                matched["summary"] = item.get("summary") or ""
            if pub_ts is not None and (matched["publishedTs"] is None or pub_ts > matched["publishedTs"]):
                matched["publishedTs"] = pub_ts
                matched["publishedAt"] = item.get("publishedAt") or matched["publishedAt"]
        else:
            clusters.append({
                "title": title,
                "norm": norm,
                "url": item.get("url") or "",
                "urls": [item.get("url") or ""],
                "summary": item.get("summary") or "",
                "publishedAt": item.get("publishedAt") or "",
                "publishedTs": pub_ts,
                "sources": {item.get("source") or "RSS"},
                "images": list(item.get("images") or []),
            })

    ranked: list[dict[str, Any]] = []
    for cl in clusters:
        pub_ts = cl["publishedTs"]
        age_h = max(0.0, (ref_ts - pub_ts) / 3600.0) if pub_ts is not None else None
        if age_h is not None and age_h > max_age_hours:
            continue
        confidence = compute_confidence(
            cl["title"], cl["summary"], cl["urls"], cl["sources"],
            bool(cl["images"]), age_h, max_age_hours=max_age_hours,
        )
        if confidence < min_confidence:
            continue

        freshness = max(0.0, max_age_hours - (age_h if age_h is not None else max_age_hours * 0.5)) * 0.6
        resonance = min(len(cl["sources"]) * 12.0, 36.0)
        media_bonus = 10.0 if cl["images"] else 0.0
        raw_score = freshness + resonance + media_bonus
        score = round(confidence * 0.65 + raw_score * 0.35, 2)
        cat = classify_category(cl["title"], cl["summary"])
        mood = pick_mood(cl["title"], cl["summary"], root=r)
        brand = extract_brand(cl["title"])
        verified_date = (
            datetime.fromtimestamp(pub_ts, tz=TZ_CN).strftime("%Y-%m-%d")
            if pub_ts is not None else (target_date or datetime.now(TZ_CN).strftime("%Y-%m-%d"))
        )
        ranked.append({
            "title": cl["title"],
            "brand": brand,
            "category": cat,
            "mood": mood,
            "url": cl["url"],
            "all_urls": list(dict.fromkeys(u for u in cl["urls"] if u)),
            "summary": cl["summary"],
            "publishedAt": cl["publishedAt"],
            "verifiedDate": verified_date,
            "ageHours": round(age_h, 1) if age_h is not None else None,
            "confidence": confidence,
            "sources": sorted(s for s in cl["sources"] if s),
            "images": cl["images"],
            "score": score,
        })

    ranked.sort(key=lambda x: (x["score"], x["confidence"]), reverse=True)
    chosen = ranked[:top_n]

    # Persist selected norms into seen_history
    for ch in chosen:
        recent_seen.append({"norm": _norm_title(ch["title"]), "title": ch["title"], "ts": now})
    write_json(seen_path, {"items": recent_seen[-400:]})
    return chosen
