"""Artificial Analysis Intelligence Index Live Fetcher.

Priority order:
  1. Official Artificial Analysis v2 API (`https://artificialanalysis.ai/api/v2/data/llms/models`
     or `/api/v2/language/models`) when `ARTIFICIAL_ANALYSIS_API_KEY` or `secrets/artificial-analysis.json` is set.
  2. Direct official leaderboard page (`https://artificialanalysis.ai/leaderboards/models`)
     parsing the embedded `initialModels` Next.js RSC JSON payload.
  3. Verified mirror fallback (`https://siweimidu.github.io/ai-ribao/leaderboard.html`).
"""
from __future__ import annotations

import json
import os
import re
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from ..config import ROOT
from ..util import read_json

TZ_SH = timezone(timedelta(hours=8))

AA_API_ENDPOINTS = [
    "https://artificialanalysis.ai/api/v2/data/llms/models",
    "https://artificialanalysis.ai/api/v2/language/models",
]
AA_WEB_URL = "https://artificialanalysis.ai/leaderboards/models"
AA_MIRROR_URL = "https://siweimidu.github.io/ai-ribao/leaderboard.html"


def _today_sh() -> str:
    return datetime.now(TZ_SH).strftime("%Y-%m-%d")


def _http_get(url: str, headers: dict[str, str] | None = None, timeout: int = 20) -> str:
    hdrs = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
        "Accept": "application/json, text/html;q=0.9,*/*;q=0.8",
    }
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def _extract_balanced_json_array(text: str, start_bracket_idx: int) -> list[Any] | None:
    if start_bracket_idx < 0 or start_bracket_idx >= len(text) or text[start_bracket_idx] != "[":
        return None
    depth = 0
    in_str = False
    esc = False
    for i in range(start_bracket_idx, len(text)):
        ch = text[i]
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                raw_arr = text[start_bracket_idx : i + 1]
                try:
                    data = json.loads(raw_arr)
                    return data if isinstance(data, list) else None
                except Exception:
                    return None
    return None


def _normalize_models(raw_items: list[dict[str, Any]], top_n: int) -> list[dict[str, Any]]:
    best_by_name: dict[str, dict[str, Any]] = {}
    for m in raw_items:
        if not isinstance(m, dict) or m.get("deprecated"):
            continue
        evals = m.get("evaluations") or {}
        score = (
            m.get("intelligenceIndex")
            if m.get("intelligenceIndex") is not None
            else evals.get("artificial_analysis_intelligence_index")
        )
        if not isinstance(score, (int, float)):
            continue
        score_f = round(float(score), 1)
        if score_f <= 0:
            continue
        name = str(m.get("shortName") or m.get("name") or "").strip()
        if not name:
            continue
        creator_obj = m.get("model_creator") or m.get("modelCreator") or {}
        creator = str(
            m.get("modelCreatorName")
            or (creator_obj.get("name") if isinstance(creator_obj, dict) else "")
            or m.get("creator")
            or ""
        ).strip()
        color = str(m.get("modelCreatorColor") or "#3A506B")
        prev = best_by_name.get(name)
        if prev and prev["intelligenceIndex"] >= score_f:
            continue
        best_by_name[name] = {
            "name": name,
            "fullName": str(m.get("name") or name),
            "creator": creator or "Unknown",
            "creatorColor": color,
            "intelligenceIndex": score_f,
            "isOpenWeights": bool(m.get("isOpenWeights") or m.get("is_open_weights")),
            "isReasoning": bool(m.get("isReasoning") or m.get("is_reasoning")),
            "contextWindowTokens": m.get("contextWindowTokens") or m.get("context_window_tokens"),
            "slug": m.get("slug") or "",
        }
    ranked = sorted(best_by_name.values(), key=lambda x: (-x["intelligenceIndex"], x["name"]))[:top_n]
    for idx, row in enumerate(ranked, 1):
        row["rank"] = idx
    return ranked


def _try_official_api(api_key: str, top_n: int) -> list[dict[str, Any]] | None:
    if not api_key or "YOUR_" in api_key:
        return None
    for ep in AA_API_ENDPOINTS:
        try:
            body = _http_get(ep, headers={"x-api-key": api_key}, timeout=15)
            doc = json.loads(body)
            items = doc.get("data") if isinstance(doc, dict) else doc
            if isinstance(items, list):
                ranked = _normalize_models(items, top_n=top_n)
                if len(ranked) >= 3:
                    return ranked
        except Exception:
            continue
    return None


def _try_official_web(top_n: int) -> list[dict[str, Any]] | None:
    try:
        html = _http_get(AA_WEB_URL, timeout=22)
        unescaped = html.replace('\\"', '"')
        marker = '"initialModels":['
        pos = unescaped.find(marker)
        if pos != -1:
            arr = _extract_balanced_json_array(unescaped, pos + len('"initialModels":'))
            if arr:
                ranked = _normalize_models(arr, top_n=top_n)
                if len(ranked) >= 3:
                    return ranked
        # Fallback regex per object if array wrapper shifted
        objs: list[dict[str, Any]] = []
        for m in re.finditer(r'"intelligenceIndex":([\d.]+)', unescaped):
            st = unescaped.rfind('{"id":', max(0, m.start() - 2500), m.start())
            if st == -1:
                continue
            chunk = unescaped[st : m.end() + 260]
            nm = re.search(r'"name":"([^"]+)"', chunk)
            cr = re.search(r'"modelCreatorName":"([^"]*)"', chunk)
            col = re.search(r'"modelCreatorColor":"([^"]*)"', chunk)
            if nm:
                objs.append({
                    "name": nm.group(1),
                    "modelCreatorName": cr.group(1) if cr else "",
                    "modelCreatorColor": col.group(1) if col else "#3A506B",
                    "intelligenceIndex": float(m.group(1)),
                    "isOpenWeights": '"isOpenWeights":true' in chunk,
                    "isReasoning": '"isReasoning":true' in chunk,
                })
        ranked = _normalize_models(objs, top_n=top_n)
        return ranked if len(ranked) >= 3 else None
    except Exception:
        return None


def _try_mirror(top_n: int) -> list[dict[str, Any]] | None:
    try:
        html = _http_get(AA_MIRROR_URL, timeout=18)
        rows: list[dict[str, Any]] = []
        for tr in re.findall(r"<tr[^>]*>([\s\S]*?)</tr>", html, flags=re.I):
            tds = [re.sub(r"<[^>]+>", " ", td).strip() for td in re.findall(r"<td[^>]*>([\s\S]*?)</td>", tr, flags=re.I)]
            tds = [" ".join(x.split()) for x in tds if x]
            if len(tds) < 3:
                continue
            nums = [float(x) for cell in tds for x in re.findall(r"\b(\d{2}(?:\.\d)?)\b", cell) if 20 <= float(x) <= 99]
            if not nums:
                continue
            name = next((c for c in tds if re.search(r"[A-Za-z]{2,}", c) and not c.startswith("#")), "")
            if name:
                rows.append({"name": name, "creator": tds[2] if len(tds) > 2 else "", "intelligenceIndex": nums[0]})
        ranked = _normalize_models(rows, top_n=top_n)
        return ranked if len(ranked) >= 3 else None
    except Exception:
        return None


def fetch_intelligence_index(top_n: int = 10, root: Path | None = None) -> dict[str, Any]:
    """Fetch live Artificial Analysis Intelligence Index Top-N leaderboard."""
    r = Path(root or ROOT)
    secret = read_json(r / "secrets" / "artificial-analysis.json", {}) or {}
    api_key = os.environ.get("ARTIFICIAL_ANALYSIS_API_KEY") or secret.get("api_key") or ""

    models = _try_official_api(api_key, top_n=top_n)
    method = "official_api"
    if not models:
        models = _try_official_web(top_n=top_n)
        method = "official_live_scrape"
    if not models:
        models = _try_mirror(top_n=top_n)
        method = "mirror"
    if not models:
        raise RuntimeError("Failed to fetch Artificial Analysis Intelligence Index from API, official page, and mirror.")

    return {
        "title": "模型榜 · 智能指数",
        "subtitle": "Artificial Analysis Intelligence Index",
        "source": "artificialanalysis.ai/leaderboards/models",
        "sourceMethod": method,
        "fetchedAt": _today_sh(),
        "models": models,
    }
