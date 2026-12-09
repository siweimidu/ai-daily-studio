"""Dual-Track Anti-AI-Flavor Scriptwriter (Gemini 4 Neon / LLM + Structured Fallback)."""
from __future__ import annotations

import json
import os
import re
import urllib.request
from pathlib import Path
from typing import Any

from ..collect.dedup_rank import pick_cue_mood
from ..config import ROOT, load_config
from ..util import date_labels
from .lint import lint_episode, normalize_spoken_text


def _llm_generate(prompt: str, root: Path) -> str | None:
    cfg = load_config(root)
    base = (os.environ.get("LLM_BASE_URL") or cfg.get("llm.base_url") or "").rstrip("/")
    key = os.environ.get("LLM_API_KEY") or cfg.get("llm.api_key") or "local"
    model = os.environ.get("LLM_MODEL") or cfg.get("llm.model") or "bareweight/google/gemini-4-neon"
    if not base:
        return None
    for m in [model] + list(cfg.get("llm.fallback_models") or []):
        try:
            req = urllib.request.Request(
                f"{base}/chat/completions",
                data=json.dumps({
                    "model": m,
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.45,
                    "max_tokens": 3500,
                }).encode("utf-8"),
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=int(cfg.get("llm.timeout") or 60)) as r:
                doc = json.loads(r.read().decode("utf-8", "replace"))
            txt = doc["choices"][0]["message"]["content"].strip()
            if txt:
                return txt
        except Exception:
            continue
    return None


def _split_cards_fallback(item: dict[str, Any]) -> list[dict[str, str]]:
    summary = str(item.get("summary") or item.get("title") or "").strip()
    title = str(item.get("title") or "").strip()
    source = ", ".join(item.get("sources") or ["官方发布"])
    cards = [
        {"label": "核心", "body": title[:90]},
        {"label": "要点", "body": (summary[:110] if summary else title[:90])},
        {"label": "来源", "body": f"信源来自 {source}，发布日期为 {(item.get('publishedAt') or '今日')[:10]}。"},
        {"label": "可用范围", "body": "具体开放节奏与定价口径以原帖及官方公告为准。"},
    ]
    return cards


def _build_cues_fallback(item: dict[str, Any], cards: list[dict[str, str]]) -> list[dict[str, Any]]:
    brand = item.get("brand") or "AI"
    title = re.sub(r"[!！]+", "", str(item.get("title") or "")).strip()
    c1 = f"{title}" if brand.lower() in title.lower() else f"{brand} 最新动态，{title}"
    c1 = c1[:42]
    c2 = re.sub(r"[!！]+", "", cards[1]["body"])[:44] if len(cards) > 1 else c1
    c3 = "目前详细参数与适用范围已经同步在原始页面公开。"
    return [
        {"text": c1, "spokenText": normalize_spoken_text(c1), "cardIndex": 0},
        {"text": c2, "spokenText": normalize_spoken_text(c2), "cardIndex": 1},
        {"text": c3, "spokenText": normalize_spoken_text(c3), "cardIndex": min(3, len(cards) - 1)},
    ]


def build_episode_from_items(date_str: str, items: list[dict[str, Any]],
                             media_results: list[dict[str, Any]] | None = None,
                             use_llm: bool = True, root: Path | None = None) -> dict[str, Any]:
    r = Path(root or ROOT)
    labels = date_labels(date_str)
    news_out: list[dict[str, Any]] = []

    llm_enriched: dict[int, dict[str, Any]] = {}
    if use_llm and items:
        compact_in = [
            {
                "idx": i,
                "brand": it.get("brand"),
                "category": it.get("category"),
                "title": it.get("title"),
                "summary": (it.get("summary") or "")[:240],
            }
            for i, it in enumerate(items[:16])
        ]
        prompt = (
            "你是《AI Daily Studio》AI 日报主编，写口播稿极其克制、有真人感、零 AI 味。\n"
            "硬规则（严格遵守，违者直接判不合格）：\n"
            "1) 句数与节奏：每条严格写 4~6 句短口播（总字数 80~130 字，单句 12~26 字、绝不超过 35 音节），标准四段骨架：①主体+动作+一句话定位 → ②核心参数/价格（必须带至少 1 个具体数字与口径）→ ③对比锚点（比上代/竞品快或省多少）→ ④可用范围/门槛/边界（谁能用、要不要钱、哪个入口）；\n"
            "2) 客观公正、真人口吻说人话：把判断外包给「官方称 / 社区实测 / 公开基准」，禁用「首先、其次、此外、值得一提的是、毫无疑问、总而言之、综上所述、杀疯、重磅来袭、史诗级、王炸、吊打、震惊」，严禁出现任何中英文感叹号；\n"
            "3) 爆料/传闻强分级：只要涉及未官宣、爆料、泄露、内测、传闻，必须在首句或正文明确强调「据爆料」「网传」「据知情人士透露」「尚未官宣，目前仍属传闻」，绝不能把传闻当官宣播报；\n"
            "4) 卡片排版：每条生成 2~8 张高信息密度 Bento 卡片（label 为 核心/数据/要点/可用范围/性能/对比/接入/安全/背景 等），每张 body 45~72 字（3~4 行满格信息，拒绝半空短句）；\n"
            "5) 每句配 spokenText（把 %/x/版本号 转为自然中文读法），单期默认 12 条左右（无上限）。\n"
            "请返回纯 JSON 数组，每项格式：{\"idx\":0,\"headline\":\"...\",\"tocSummary\":\"...\",\"cards\":[{\"label\":\"核心\",\"body\":\"...\"}],\"cues\":[{\"text\":\"...\",\"spokenText\":\"...\",\"cardIndex\":0}]}\n"
            "素材：\n" + json.dumps(compact_in, ensure_ascii=False)
        )
        raw_llm = _llm_generate(prompt, r)
        if raw_llm:
            m = re.search(r"\[[\s\S]*\]", raw_llm)
            if m:
                try:
                    arr = json.loads(m.group(0))
                    for entry in arr:
                        if isinstance(entry, dict) and "idx" in entry:
                            llm_enriched[int(entry["idx"])] = entry
                except Exception:
                    pass

    for i, it in enumerate(items):
        ov = llm_enriched.get(i) or {}
        cards = ov.get("cards") if isinstance(ov.get("cards"), list) and len(ov["cards"]) >= 2 else _split_cards_fallback(it)
        cues = ov.get("cues") if isinstance(ov.get("cues"), list) and len(ov["cues"]) >= 1 else _build_cues_fallback(it, cards)
        for c in cues:
            c["text"] = re.sub(r"[!！]", "", str(c.get("text") or "")).strip()
            c["spokenText"] = normalize_spoken_text(c.get("spokenText") or c["text"])
            if not c.get("mood"):
                c["mood"] = pick_cue_mood(c["text"], it.get("mood") or "talk_nod", root=r)

        layout = "4x2" if len(cards) >= 8 else ("3x2" if len(cards) >= 6 else ("2x2" if len(cards) >= 4 else "2+1"))
        popups = []
        if media_results and i < len(media_results):
            mr = media_results[i]
            if mr.get("best_image"):
                popups.append({
                    "evidence": {
                        "kind": "image",
                        "imageUrl": mr["best_image"]["path"],
                        "sourceLabel": (it.get("sources") or [(mr.get("web_hit") or {}).get("provider") or "官方信源"])[0],
                        "date": str(it.get("publishedAt") or date_str)[:10],
                    }
                })
            elif mr.get("tweet"):
                tw = mr["tweet"]
                popups.append({
                    "evidence": {
                        "kind": "x_tweet",
                        "author": tw.get("author"),
                        "handle": tw.get("handle"),
                        "body": tw.get("text"),
                        "timestamp": tw.get("created_at"),
                        "metrics": f"{tw.get('replies', 0)} 回复 · {tw.get('likes', 0)} 喜欢",
                        "imageUrl": (tw.get("media_urls") or [None])[0],
                    }
                })
            elif mr.get("web_hit") and (mr["web_hit"].get("snippet") or mr["web_hit"].get("title")):
                wh = mr["web_hit"]
                popups.append({
                    "evidence": {
                        "kind": "web_article",
                        "domain": wh.get("url", "").split("/")[2] if "://" in wh.get("url", "") else "official",
                        "date": str(it.get("publishedAt") or date_str)[:10],
                        "title": wh.get("title") or it.get("title") or "",
                        "body": wh.get("snippet") or it.get("summary") or "",
                    }
                })

        news_out.append({
            "id": f"news_{i + 1:02d}",
            "brand": it.get("brand") or "AI",
            "shortLabel": it.get("brand") or f"#{i + 1}",
            "category": it.get("category") or "要闻",
            "mood": it.get("mood") or "talk_nod",
            "headline": re.sub(r"[!！]", "", str(ov.get("headline") or it.get("title") or "")),
            "tocSummary": re.sub(r"[!！]", "", str(ov.get("tocSummary") or it.get("title") or ""))[:42],
            "url": it.get("url") or "",
            "layout": layout,
            "cards": cards,
            "cues": cues,
            "popups": popups,
        })

    head_titles = [n["headline"][:26] for n in news_out[:3]]
    daily_title = f"{'；'.join(head_titles[:2])} | AI日报{labels['mmdd'].replace('-', '')}"[:78]
    titles = [
        {"kind": "daily", "label": "日报式", "text": daily_title},
        {"kind": "headline", "label": "头条式", "text": f"{news_out[0]['headline'][:55]} | AI资讯{labels['mmdd']}"},
        {"kind": "concise", "label": "极简式", "text": f"{labels['mmdd']} AI早报：{news_out[0]['brand']} 等 {len(news_out)} 条速览"},
        {"kind": "question", "label": "提问式", "text": f"{news_out[0]['brand']} 新动作意味什么，今日 {len(news_out)} 条 AI 关键进展"},
        {"kind": "builder", "label": "开发者式", "text": f"一线工具与模型更新：{', '.join(n['brand'] for n in news_out[:4])}"},
        {"kind": "digest", "label": "合集式", "text": f"{labels['todayLabel']} AI 行业早报（共 {len(news_out)} 条）"},
    ]

    ep = {
        "date": date_str,
        "dateBadge": labels["dateBadge"],
        "todayLabel": labels["todayLabel"],
        "tomorrowLabel": labels["tomorrowLabel"],
        "channelTitle": "AI 日报",
        "watermark": "CLAUDE DAILY",
        "festival": "auto",
        "liquidGlassIntensity": 0.85,
        "introCues": [
            {"text": f"各位观众早上好，今天是{labels['todayLabel']}，欢迎收看 AI 资讯", "spokenText": f"各位观众早上好，今天是{labels['todayLabel']}，欢迎收看 AI 资讯"},
            {"text": f"本期一共整理了 {len(news_out)} 条重点动态，接下来请看详细报道", "spokenText": f"本期一共整理了{len(news_out)}条重点动态，接下来请看详细报道"},
        ],
        "outroCues": [
            {"text": "今天的 AI 资讯就播送完了，喜欢的话记得点个赞关注一下", "spokenText": "今天的 AI 资讯就播送完了，喜欢的话记得点个赞关注一下"},
            {"text": "感谢收看，我们明天不见不散", "spokenText": "感谢收看，我们明天不见不散"},
        ],
        "news": news_out,
        "titles": titles,
    }
    ep["lint"] = lint_episode(ep)
    return ep
