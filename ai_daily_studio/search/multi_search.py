"""Unified 17-Provider Search Hub (with health probing, proxy auto-fallback & date filtering).

Integrated Providers:
  tavily, exa, you, brave_search, brave_answers, firecrawl, jina, google_cse,
  feedcoop, anysearch, keenable, parallel, serpbase, serply, outcrawl, tinyfish, zhihu
"""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

from ..config import load_search_keys

DEFAULT_ORDER = [
    "exa", "firecrawl", "brave_search", "parallel", "feedcoop",
    "keenable", "serply", "outcrawl", "tinyfish", "jina",
    "tavily", "you", "google_cse", "anysearch", "serpbase", "brave_answers", "zhihu",
]


def _proxy_url() -> str | None:
    return os.environ.get("HTTPS_PROXY") or os.environ.get("HTTP_PROXY") or None


def _http_json(url: str, method: str = "GET", headers: dict[str, str] | None = None,
               body: dict[str, Any] | None = None, timeout: int = 20) -> Any:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    hdrs = {"User-Agent": "AIDailyAIDaily/1.0", "Accept": "application/json"}
    if headers:
        hdrs.update(headers)
    if body is not None:
        hdrs.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)

    def _open(proxy: str | None):
        handlers = [urllib.request.ProxyHandler({"http": proxy, "https": proxy})] if proxy else []
        opener = urllib.request.build_opener(*handlers)
        with opener.open(req, timeout=timeout) as r:
            raw = r.read().decode("utf-8", "replace")
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return {"raw_text": raw}

    try:
        return _open(None)
    except Exception:
        p = _proxy_url() or ("http://127.0.0.1:7897" if os.name == "nt" else None)
        if p:
            return _open(p)
        raise


def _norm(item: Any, provider: str) -> dict[str, Any] | None:
    if isinstance(item, str) and item.startswith("http"):
        return {"title": "", "url": item, "snippet": "", "publishedAt": "", "provider": provider}
    if not isinstance(item, dict):
        return None
    url = str(item.get("url") or item.get("link") or item.get("Url") or "").strip()
    if not re.match(r"^https?://", url):
        return None
    return {
        "title": str(item.get("title") or item.get("name") or item.get("Title") or "").strip(),
        "url": url,
        "snippet": str(
            item.get("content") or item.get("description") or item.get("snippet")
            or item.get("summary") or item.get("text") or item.get("markdown") or ""
        ).strip()[:1000],
        "publishedAt": str(item.get("published_date") or item.get("publishedDate") or item.get("date") or "").strip(),
        "provider": provider,
    }


def _q_tavily(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    payload: dict[str, Any] = {"query": q, "max_results": limit, "include_answer": False}
    if start_date:
        payload["start_date"] = start_date
    res = _http_json("https://api.tavily.com/search", "POST", {"Authorization": f"Bearer {keys['tavily_api_key']}"}, payload)
    return [n for x in (res.get("results") or []) if (n := _norm(x, "tavily"))]


def _q_exa(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    payload: dict[str, Any] = {"query": q, "numResults": min(20, limit)}
    if start_date:
        payload["startPublishedDate"] = f"{start_date}T00:00:00.000Z"
    res = _http_json("https://api.exa.ai/search", "POST", {"x-api-key": keys["exa_api_key"]}, payload)
    return [n for x in (res.get("results") or []) if (n := _norm(x, "exa"))]


def _q_you(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    url = "https://api.ydc-index.io/search?" + urllib.parse.urlencode({"query": q, "num_web_results": limit})
    res = _http_json(url, "GET", {"X-API-Key": keys["you_api_key"]})
    rows = res.get("hits") or (res.get("results") or {}).get("web") or []
    return [n for x in rows if (n := _norm(x, "you"))][:limit]


def _q_brave_search(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    params: dict[str, Any] = {"q": q, "count": min(20, limit)}
    if start_date:
        params["freshness"] = "pd"
    url = "https://api.search.brave.com/res/v1/web/search?" + urllib.parse.urlencode(params)
    res = _http_json(url, "GET", {"X-Subscription-Token": keys["brave_search_api_key"]})
    rows = (res.get("web") or {}).get("results") or []
    return [n for x in rows if (n := _norm(x, "brave_search"))][:limit]


def _q_brave_answers(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    url = "https://api.search.brave.com/res/v1/web/search?" + urllib.parse.urlencode({"q": q, "count": min(10, limit)})
    res = _http_json(url, "GET", {"X-Subscription-Token": keys["brave_answers_api_key"]})
    rows = (res.get("web") or {}).get("results") or []
    return [n for x in rows if (n := _norm(x, "brave_answers"))][:limit]


def _q_firecrawl(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    res = _http_json("https://api.firecrawl.dev/v2/search", "POST", {"Authorization": f"Bearer {keys['firecrawl_api_key']}"}, {"query": q, "limit": limit})
    data = res.get("data")
    rows = data.get("web") if isinstance(data, dict) else (data or res.get("results") or [])
    return [n for x in (rows or []) if (n := _norm(x, "firecrawl"))][:limit]


def _q_jina(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    url = "https://s.jina.ai/?" + urllib.parse.urlencode({"q": q})
    res = _http_json(url, "GET", {"Authorization": f"Bearer {keys['jina_api_key']}", "Accept": "application/json"})
    rows = res.get("data") or []
    return [n for x in rows if (n := _norm(x, "jina"))][:limit]


def _q_google_cse(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    params: dict[str, Any] = {"key": keys["google_cse_api_key"], "cx": keys["google_cse_cx"], "q": q, "num": min(10, limit)}
    if start_date:
        params["dateRestrict"] = "d2"
    url = "https://www.googleapis.com/customsearch/v1?" + urllib.parse.urlencode(params)
    res = _http_json(url)
    return [n for x in (res.get("items") or []) if (n := _norm(x, "google_cse"))][:limit]


def _q_feedcoop(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    res = _http_json("https://open.feedcoopapi.com/search_api/global_search", "POST", {"Authorization": f"Bearer {keys['feedcoop_api_key']}"}, {"query": q, "q": q, "limit": limit})
    docs = ((res.get("Result") or {}).get("Documents") or []) if isinstance(res, dict) else []
    out = []
    for x in docs[:limit]:
        snip = " ".join(str(y.get("Text") or "") for y in (x.get("Snippet") or []) if isinstance(y, dict))
        n = _norm({"title": x.get("Title"), "url": x.get("Url"), "snippet": snip}, "feedcoop")
        if n:
            out.append(n)
    return out


def _q_anysearch(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    res = _http_json("https://api.anysearch.com/v1/search", "POST", {"Authorization": f"Bearer {keys['anysearch_api_key']}"}, {"query": q, "max_results": min(10, limit), "zone": "cn", "language": "zh-CN"})
    rows = res.get("results") or ((res.get("data") or {}).get("results") if isinstance(res.get("data"), dict) else []) or []
    return [n for x in rows if (n := _norm(x, "anysearch"))][:limit]


def _q_keenable(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    res = _http_json("https://api.keenable.ai/v1/search", "POST", {"X-API-Key": keys["keenable_api_key"]}, {"query": q, "max_results": min(20, limit)})
    rows = res.get("results") or res.get("data") or []
    return [n for x in rows if (n := _norm(x, "keenable"))][:limit]


def _q_parallel(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    res = _http_json("https://api.parallel.ai/v1/search", "POST", {"X-API-Key": keys["parallel_api_key"], "Authorization": f"Bearer {keys['parallel_api_key']}"}, {"objective": q, "search_queries": [q], "mode": "fast", "max_chars_total": 6000})
    rows = res.get("results") or res.get("data") or []
    return [n for x in rows if (n := _norm(x, "parallel"))][:limit]


def _q_serpbase(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    res = _http_json("https://api.serpbase.dev/v1/search", "POST", {"X-API-Key": keys["serpbase_api_key"]}, {"q": q, "query": q, "num": min(20, limit)})
    rows = res.get("results") or res.get("organic") or res.get("data") or []
    return [n for x in rows if (n := _norm(x, "serpbase"))][:limit]


def _q_serply(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    params: dict[str, Any] = {"q": q, "num": min(20, limit)}
    if start_date:
        params["date_range"] = "d2"
    url = "https://api.serply.io/v1/search?" + urllib.parse.urlencode(params)
    res = _http_json(url, "GET", {"X-API-KEY": keys["serply_api_key"]})
    rows = res.get("organic") or res.get("results") or []
    return [n for x in rows if (n := _norm(x, "serply"))][:limit]


def _q_outcrawl(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    res = _http_json("https://api.outcrawl.ai/v1/search", "POST", {"Authorization": f"Bearer {keys['outcrawl_api_key']}"}, {"query": q, "limit": min(20, limit)})
    rows = res.get("hits") or res.get("results") or res.get("data") or []
    return [n for x in rows if (n := _norm(x, "outcrawl"))][:limit]


def _q_tinyfish(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    url = "https://api.search.tinyfish.ai?" + urllib.parse.urlencode({"query": q})
    res = _http_json(url, "GET", {"X-API-Key": keys["tinyfish_api_key"]})
    rows = res.get("results") or []
    return [n for x in rows if (n := _norm(x, "tinyfish"))][:limit]


def _q_zhihu(q: str, limit: int, keys: dict, start_date: str | None = None) -> list[dict]:
    url = "https://openapi.zhihu.com/openapi/search/global?" + urllib.parse.urlencode({"q": q, "count": min(10, limit)})
    res = _http_json(url, "GET", {"Authorization": f"Bearer {keys['zhihu_api_key']}"})
    rows = (res.get("data") or {}).get("items") or res.get("items") or []
    return [n for x in rows if (n := _norm(x, "zhihu"))][:limit]


PROVIDERS = {
    "tavily": _q_tavily,
    "exa": _q_exa,
    "you": _q_you,
    "brave_search": _q_brave_search,
    "brave_answers": _q_brave_answers,
    "firecrawl": _q_firecrawl,
    "jina": _q_jina,
    "google_cse": _q_google_cse,
    "feedcoop": _q_feedcoop,
    "anysearch": _q_anysearch,
    "keenable": _q_keenable,
    "parallel": _q_parallel,
    "serpbase": _q_serpbase,
    "serply": _q_serply,
    "outcrawl": _q_outcrawl,
    "tinyfish": _q_tinyfish,
    "zhihu": _q_zhihu,
}

KEY_REQUIRED = {
    "tavily": ["tavily_api_key"],
    "exa": ["exa_api_key"],
    "you": ["you_api_key"],
    "brave_search": ["brave_search_api_key"],
    "brave_answers": ["brave_answers_api_key"],
    "firecrawl": ["firecrawl_api_key"],
    "jina": ["jina_api_key"],
    "google_cse": ["google_cse_api_key", "google_cse_cx"],
    "feedcoop": ["feedcoop_api_key"],
    "anysearch": ["anysearch_api_key"],
    "keenable": ["keenable_api_key"],
    "parallel": ["parallel_api_key"],
    "serpbase": ["serpbase_api_key"],
    "serply": ["serply_api_key"],
    "outcrawl": ["outcrawl_api_key"],
    "tinyfish": ["tinyfish_api_key"],
    "zhihu": ["zhihu_api_key"],
}


def configured_providers(root: Path | None = None) -> dict[str, bool]:
    keys = load_search_keys(root)
    return {p: all(bool(keys.get(k)) for k in req) for p, req in KEY_REQUIRED.items()}


def search(query: str, max_results: int = 8, start_date: str | None = None,
           providers: list[str] | None = None, root: Path | None = None) -> dict[str, Any]:
    keys = load_search_keys(root)
    order = [p for p in (providers or DEFAULT_ORDER) if p in PROVIDERS]
    failures: list[dict[str, str]] = []
    for p in order:
        if not all(keys.get(k) for k in KEY_REQUIRED[p]):
            failures.append({"provider": p, "status": "not_configured"})
            continue
        try:
            rows = PROVIDERS[p](query, max_results, keys, start_date=start_date)
            if rows:
                return {"ok": True, "provider": p, "query": query, "results": rows, "failures": failures}
            failures.append({"provider": p, "status": "empty"})
        except Exception as e:
            failures.append({"provider": p, "status": "error", "detail": str(e)[:180]})
    return {"ok": False, "query": query, "results": [], "failures": failures}


def jina_read_markdown(url: str, root: Path | None = None) -> str:
    keys = load_search_keys(root)
    headers = {"User-Agent": "AIDailyAIDaily/1.0", "X-Return-Format": "markdown"}
    if keys.get("jina_api_key"):
        headers["Authorization"] = f"Bearer {keys['jina_api_key']}"
    req = urllib.request.Request("https://r.jina.ai/" + url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.read().decode("utf-8", "replace")[:12000]
    except Exception:
        return ""


def probe_all(query: str = "OpenAI Codex", root: Path | None = None) -> dict[str, Any]:
    """Concurrently probe all 17 configured search APIs and report live health."""
    keys = load_search_keys(root)
    results: dict[str, Any] = {}

    def _check(p: str) -> tuple[str, dict[str, Any]]:
        if not all(keys.get(k) for k in KEY_REQUIRED[p]):
            return p, {"configured": False, "ok": False, "count": 0}
        try:
            rows = PROVIDERS[p](query, 2, keys, start_date=None)
            return p, {"configured": True, "ok": len(rows) > 0, "count": len(rows), "sample": rows[0]["url"] if rows else ""}
        except Exception as e:
            return p, {"configured": True, "ok": False, "count": 0, "error": str(e)[:120]}

    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = [pool.submit(_check, p) for p in DEFAULT_ORDER]
        for fut in as_completed(futs):
            p, info = fut.result()
            results[p] = info
    return results
