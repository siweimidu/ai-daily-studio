"""Deduplication, 4-Day Seen History Filter, Cross-Source Resonance Ranking & Auto-Mood Tagging."""
from __future__ import annotations

import difflib
import re
import time
from pathlib import Path
from typing import Any

from ..config import ROOT
from ..util import read_json, write_json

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


def dedup_and_rank(raw_items: list[dict[str, Any]], top_n: int = 16, seen_days: int = 4,
                   root: Path | None = None) -> list[dict[str, Any]]:
    r = Path(root or ROOT)
    seen_path = r / "episodes" / "seen_history.json"
    seen_doc = read_json(seen_path, {"items": []}) or {"items": []}
    now = time.time()
    recent_seen = [x for x in (seen_doc.get("items") or []) if now - float(x.get("ts") or 0) < seen_days * 86400]
    seen_norms = [x.get("norm") for x in recent_seen if x.get("norm")]

    clusters: list[dict[str, Any]] = []
    for item in raw_items:
        title = str(item.get("title") or "").strip()
        if len(title) < 8:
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
        else:
            clusters.append({
                "title": title,
                "norm": norm,
                "url": item.get("url") or "",
                "urls": [item.get("url") or ""],
                "summary": item.get("summary") or "",
                "publishedAt": item.get("publishedAt") or "",
                "publishedTs": float(item.get("publishedTs") or now),
                "sources": {item.get("source") or "RSS"},
                "images": list(item.get("images") or []),
            })

    ranked: list[dict[str, Any]] = []
    for cl in clusters:
        age_h = max(0.0, (now - cl["publishedTs"]) / 3600.0)
        freshness = max(0.0, 48.0 - age_h) * 0.6
        resonance = min(len(cl["sources"]) * 12.0, 36.0)
        media_bonus = 10.0 if cl["images"] else 0.0
        score = round(freshness + resonance + media_bonus, 2)
        cat = classify_category(cl["title"], cl["summary"])
        mood = pick_mood(cl["title"], cl["summary"], root=r)
        brand = extract_brand(cl["title"])
        ranked.append({
            "title": cl["title"],
            "brand": brand,
            "category": cat,
            "mood": mood,
            "url": cl["url"],
            "all_urls": list(dict.fromkeys(u for u in cl["urls"] if u)),
            "summary": cl["summary"],
            "publishedAt": cl["publishedAt"],
            "sources": sorted(s for s in cl["sources"] if s),
            "images": cl["images"],
            "score": score,
        })

    ranked.sort(key=lambda x: x["score"], reverse=True)
    chosen = ranked[:top_n]

    # Persist selected norms into seen_history
    for ch in chosen:
        recent_seen.append({"norm": _norm_title(ch["title"]), "title": ch["title"], "ts": now})
    write_json(seen_path, {"items": recent_seen[-400:]})
    return chosen
