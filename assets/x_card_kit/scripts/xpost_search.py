#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
xpost_search.py — 多引擎搜索 X/Twitter 帖文（宿主 web_search 的脚本侧补充）

搜索优先级（混合）：
  1. 宿主 web_search 插件（agent 层，最强；见 SKILL.md）
  2. 多引擎 API 主力：Firecrawl / Tavily / Brave（快、命中高）
  3. 辅助源：Serply / Jina / Exa / x-post-reader search（免费索引浅，仅在前两波不足时兜底）

速度优化：
  - 主/辅两波搜索：主波候选足够就不再打辅助源
  - 搜索/时间线结果 30 分钟磁盘缓存
  - 多 query × 多引擎并发
"""
import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import ssl
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = json.load(open(os.path.join(ROOT, "config", "keys.json"), encoding="utf-8-sig"))
PROXY = (CFG.get("proxy") or "").strip()
if PROXY:
    for k in ("HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"):
        os.environ[k] = PROXY
CTX = ssl.create_default_context()
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"

CACHE_SEARCH = os.path.join(ROOT, ".cache", "search")
CACHE_TIMELINE = os.path.join(ROOT, ".cache", "timeline")
os.makedirs(CACHE_SEARCH, exist_ok=True)
os.makedirs(CACHE_TIMELINE, exist_ok=True)
TTL = CFG["defaults"].get("cache_ttl_seconds", 1800)
TIMELINE_TTL = CFG["defaults"].get("timeline_ttl_seconds", 900)

STATUS_RE = re.compile(r"(?:https?://)?(?:www\.|mobile\.)?(?:x|twitter)\.com/([A-Za-z0-9_]{1,30})/status(?:es)?/(\d{8,25})")


def _cache_get(path):
    if os.path.exists(path) and time.time() - os.path.getmtime(path) < TTL:
        try:
            return json.load(open(path, encoding="utf-8-sig"))
        except Exception:
            return None
    return None


def _cache_set(path, obj):
    json.dump(obj, open(path, "w", encoding="utf-8"), ensure_ascii=False)


def _request(url, method="GET", headers=None, body=None, timeout=None, retries=0):
    timeout = timeout or CFG["defaults"].get("provider_timeout", 12)
    h = {"User-Agent": UA, "Accept": "application/json, text/plain, */*"}
    if headers:
        h.update(headers)
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        h["Content-Type"] = "application/json"
    last = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, data=data, headers=h, method=method)
            with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
                return r.status, r.read().decode("utf-8", "ignore")
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (429, 500, 502, 503, 504) and attempt < retries:
                time.sleep(0.8 * (attempt + 1)); continue
            try:
                return e.code, e.read().decode("utf-8", "ignore")
            except Exception:
                return e.code, str(e)
        except Exception as e:
            last = e
            if attempt < retries:
                time.sleep(0.6 * (attempt + 1)); continue
            return "ERR", str(e)
    return "ERR", str(last)


def _p(name):
    return CFG["providers"][name]


def firecrawl_search(q, n):
    p = _p("firecrawl")
    st, body = _request(p["endpoint"], "POST", {"Authorization": "Bearer " + p["api_key"]},
                        {"query": q, "limit": n})
    out = []
    if st == 200:
        for it in (json.loads(body).get("data") or []):
            out.append({"url": it.get("url"), "title": it.get("title"), "desc": it.get("description")})
    return out


def tavily_search(q, n):
    p = _p("tavily")
    st, body = _request(p["endpoint"], "POST", {}, {"api_key": p["api_key"], "query": q,
                                                   "max_results": n, "search_depth": "basic"})
    out = []
    if st == 200:
        for it in (json.loads(body).get("results") or []):
            out.append({"url": it.get("url"), "title": it.get("title"), "desc": it.get("content")})
    return out


def brave_search(q, n):
    p = _p("brave")
    u = p["endpoint"] + "?" + urllib.parse.urlencode({"q": q, "count": n, "text_decorations": 0})
    st, body = _request(u, headers={"X-Subscription-Token": p["api_key"], "Accept": "application/json"})
    out = []
    if st == 200:
        for it in ((json.loads(body).get("web") or {}).get("results") or []):
            out.append({"url": it.get("url"), "title": it.get("title"), "desc": it.get("description")})
    return out


def serply_search(q, n):
    p = _p("serply")
    u = p["endpoint"] + "?" + urllib.parse.urlencode({"q": q, "num": n})
    st, body = _request(u, headers={"X-Api-Key": p["api_key"]}, timeout=8)
    out = []
    if st == 200:
        for it in (json.loads(body).get("results") or []):
            url = it.get("url") or it.get("link") or (it.get("metadata") or {}).get("display_url")
            out.append({"url": url, "title": it.get("title"), "desc": it.get("description")})
    return out


def jina_search(q, n):
    p = _p("jina")
    u = p["endpoint"].rstrip("/") + "/?" + urllib.parse.urlencode({"q": q})
    st, body = _request(u, headers={"Authorization": "Bearer " + p["api_key"], "Accept": "text/plain"}, timeout=8)
    out = []
    if st == 200:
        cur = {}
        for line in body.splitlines():
            m = re.match(r"\[\d+\]\s*Title:\s*(.+)", line)
            if m:
                cur = {"title": m.group(1).strip()}
                continue
            m = re.match(r"\[\d+\]\s*URL Source:\s*(\S+)", line)
            if m:
                cur["url"] = m.group(1).strip()
                out.append(dict(cur)); cur = {}
    return out


def exa_search(q, n):
    p = _p("exa")
    st, body = _request(p["endpoint"], "POST", {"x-api-key": p["api_key"]},
                        {"query": q, "numResults": n, "type": "auto"}, timeout=8)
    out = []
    if st == 200:
        for it in (json.loads(body).get("results") or []):
            out.append({"url": it.get("url"), "title": it.get("title"), "desc": it.get("text")})
    return out


def xpost_reader_search(q, n):
    """x-post-reader 的 search（/2/search，免费索引浅）——仅作辅助源。"""
    u = "https://api.fxtwitter.com/2/search?" + urllib.parse.urlencode({"q": q, "count": n, "feed": "top"})
    st, body = _request(u, timeout=5)
    out = []
    if st == 200:
        try:
            d = json.loads(body)
        except Exception:
            return out
        for it in (d.get("results") or []):
            s = it.get("status") or it
            au = s.get("author") or {}
            handle, tid = au.get("screen_name"), s.get("id")
            if not tid:
                continue
            url = s.get("url") or (f"https://x.com/{handle}/status/{tid}" if handle else "")
            out.append({"url": url, "title": s.get("text", "")[:120], "desc": s.get("text", "")})
    return out


PROVIDER_FNS = {
    "firecrawl": firecrawl_search,
    "tavily": tavily_search,
    "brave": brave_search,
    "serply": serply_search,
    "jina": jina_search,
    "exa": exa_search,
    "xpost_reader": xpost_reader_search,
}


def _extract(cands, source):
    if not cands:
        return []
    res = []
    for c in cands:
        url = c.get("url") or ""
        m = STATUS_RE.search(url)
        if not m:
            continue
        res.append({"id": m.group(2), "handle": m.group(1), "url": f"https://x.com/{m.group(1)}/status/{m.group(2)}",
                    "source": source, "title": c.get("title"), "desc": (c.get("desc") or "")[:300]})
    return res


def _cached_provider(name, q, n):
    fn = PROVIDER_FNS.get(name)
    if not fn:
        return []
    key = hashlib.md5(f"{name}|{q}|{n}".encode("utf-8")).hexdigest()
    cp = os.path.join(CACHE_SEARCH, key + ".json")
    hit = _cache_get(cp)
    if hit is not None:
        return hit
    try:
        val = _extract(fn(q, n), name)
    except Exception:
        val = []
    _cache_set(cp, val)
    return val


def _run_wave(queries, providers, limit, workers, deadline=15):
    """跑一波搜索，带截止时间：慢供应商超时即丢弃，不拖住整批。"""
    ex = concurrent.futures.ThreadPoolExecutor(max_workers=workers)
    futures = []
    for q in queries:
        for name in providers:
            if name in PROVIDER_FNS:
                futures.append(ex.submit(_cached_provider, name, q, limit))
    out = []
    try:
        for fut in concurrent.futures.as_completed(futures, timeout=deadline):
            try:
                out += fut.result()
            except Exception:
                pass
    except concurrent.futures.TimeoutError:
        pass
    finally:
        ex.shutdown(wait=False, cancel_futures=True)
    seen, uniq = set(), []
    for c in out:
        if c["id"] in seen:
            continue
        seen.add(c["id"]); uniq.append(c)
    return uniq


def search_multi(queries, providers=None, limit=None, workers=12, min_candidates=None):
    """主/辅两波搜索：主波候选足够则跳过辅助源。"""
    limit = limit or CFG["defaults"]["max_results_per_provider"]
    min_candidates = min_candidates or CFG["defaults"].get("search_min_candidates", 4)
    if providers:
        provs = providers
    else:
        provs = [k for k, v in CFG["providers"].items() if v.get("enabled") and v.get("kind") in PROVIDER_FNS]
    primary_names = set(CFG["defaults"].get("primary_providers", ["firecrawl", "tavily", "brave"]))
    prim = [p for p in provs if p in primary_names] or provs
    sec = [p for p in provs if p not in prim]
    out = _run_wave(queries, prim, limit, workers, deadline=15)
    if len(out) < min_candidates and sec:
        out += _run_wave(queries, sec, limit, workers, deadline=10)
    # final dedupe
    seen, uniq = set(), []
    for c in out:
        if c["id"] in seen:
            continue
        seen.add(c["id"]); uniq.append(c)
    return uniq


def official_timeline(handle, count=40):
    """fxtwitter 官方账号时间线（免登录），带 15 分钟缓存。"""
    key = hashlib.md5(f"{handle}|{count}".encode()).hexdigest()
    cp = os.path.join(CACHE_TIMELINE, key + ".json")
    if os.path.exists(cp) and time.time() - os.path.getmtime(cp) < TIMELINE_TTL:
        try:
            return json.load(open(cp, encoding="utf-8-sig"))
        except Exception:
            pass
    u = f"https://api.fxtwitter.com/2/profile/{handle}/statuses?count={count}"
    st, body = _request(u, timeout=10)
    out = []
    if st == 200:
        try:
            rs = json.loads(body).get("results") or []
        except Exception:
            rs = []
        for it in rs:
            out.append({"id": str(it.get("id")), "handle": handle, "url": f"https://x.com/{handle}/status/{it.get('id')}",
                        "source": "timeline", "title": (it.get("text") or "")[:120], "desc": (it.get("text") or "")[:300],
                        "text": it.get("text"), "created_at": it.get("created_at"), "views": it.get("views"),
                        "likes": it.get("likes"), "media": it.get("media")})
        _cache_set(cp, out)
    return out


def timeline_match(handle, keywords, count=40):
    kw = [k.lower() for k in keywords if k]
    res = []
    for p in official_timeline(handle, count):
        t = (p.get("text") or "").lower()
        if all(k in t for k in kw) if kw else True:
            res.append(p)
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--query", action="append", default=[])
    ap.add_argument("--handle", help="官方账号 handle（不含@）")
    ap.add_argument("--keywords", nargs="*", default=[])
    ap.add_argument("--providers", default="")
    ap.add_argument("--limit", type=int, default=8)
    a = ap.parse_args()
    if a.handle:
        print(json.dumps(timeline_match(a.handle, a.keywords), ensure_ascii=False, indent=1))
        return
    provs = [x.strip() for x in a.providers.split(",") if x.strip()] or None
    print(json.dumps(search_multi(a.query, provs, a.limit), ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
