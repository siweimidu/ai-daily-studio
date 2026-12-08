#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
xpost_read.py — 读取并校验 X 帖文（fxtwitter 免登录）
- fetch_tweet: 抓单帖完整 JSON（带本地缓存）
- is_short: 长帖/多图/长文过滤（16:9 卡片的硬约束）
- score / pick_best: 置信度+官号+热度排序
"""
import hashlib
import json
import math
import os
import re
import ssl
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = json.load(open(os.path.join(ROOT, "config", "keys.json"), encoding="utf-8-sig"))
PROXY = (CFG.get("proxy") or "").strip()
if PROXY:
    for k in ("HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"):
        os.environ[k] = PROXY
CTX = ssl.create_default_context()
UA = "Mozilla/5.0"
CACHE = os.path.join(ROOT, ".cache", "tweets")
os.makedirs(CACHE, exist_ok=True)
TTL = CFG["defaults"].get("cache_ttl_seconds", 1800)

STATUS_RE = re.compile(r"(?:x|twitter)\.com/([A-Za-z0-9_]{1,30})/status(?:es)?/(\d{8,25})")


def _get(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
        return json.loads(r.read().decode("utf-8", "ignore"))


def extract_id(s):
    m = STATUS_RE.search(s or "")
    if m:
        return m.group(2)
    if re.fullmatch(r"\d{8,25}", str(s or "")):
        return str(s)
    return None


def fetch_tweet(id_or_url, force=False):
    """抓单帖：fxtwitter → vxtwitter → syndication（与内置 x-post-reader 同款多源兜底）。"""
    tid = extract_id(id_or_url)
    if not tid:
        raise ValueError(f"无法解析 tweet id: {id_or_url}")
    p = os.path.join(CACHE, f"{tid}.json")
    if not force and os.path.exists(p) and time.time() - os.path.getmtime(p) < TTL:
        return json.load(open(p, encoding="utf-8-sig"))
    errors = []
    d = None
    # 1) fxtwitter v1（信息最全）
    try:
        d = _get(f"https://api.fxtwitter.com/i/status/{tid}")
        if not (d.get("tweet")):
            d = None
    except Exception as e:
        errors.append(f"fxtwitter: {e}")
    # 2) vxtwitter
    if d is None:
        try:
            vx = _get(f"https://api.vxtwitter.com/i/status/{tid}")
            tw = _normalise_vxtwitter(vx, tid)
            d = {"code": 200, "message": "OK", "tweet": tw, "provider": "vxtwitter"}
        except Exception as e:
            errors.append(f"vxtwitter: {e}")
    # 3) Twitter syndication（官方公开嵌推接口）
    if d is None:
        try:
            sy = _get(f"https://cdn.syndication.twimg.com/tweet-result?id={tid}&lang=en&token=a")
            if sy.get("__typename") == "Tweet" or sy.get("text") or sy.get("full_text"):
                d = {"code": 200, "message": "OK", "tweet": _normalise_syndication(sy), "provider": "syndication"}
        except Exception as e:
            errors.append(f"syndication: {e}")
    if d is None:
        raise ValueError(f"读取失败（所有源均不可用）: {tid} | " + " ; ".join(errors))
    tw = d.get("tweet") or {}
    if not tw:
        raise ValueError(f"帖子不存在或已删除: {tid}")
    json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    return d


def _normalise_vxtwitter(d, tid):
    u = d.get("user") or {}
    return {
        "url": d.get("tweetURL") or f"https://x.com/{u.get('screen_name') or d.get('user_screen_name')}/status/{tid}",
        "id": str(d.get("tweetID") or tid),
        "text": d.get("text") or "",
        "created_at": d.get("date"),
        "likes": d.get("likes"), "retweets": d.get("retweets"), "replies": d.get("replies"), "views": d.get("views"),
        "author": {"name": u.get("name") or d.get("user_name"),
                   "screen_name": u.get("screen_name") or d.get("user_screen_name"),
                   "followers": u.get("followers")},
        "media": d.get("media_extended"),
    }


def _normalise_syndication(d):
    u = d.get("user") or {}
    return {
        "url": f"https://x.com/{u.get('screen_name')}/status/{d.get('id_str')}",
        "id": d.get("id_str"),
        "text": d.get("full_text") or d.get("text") or "",
        "created_at": d.get("created_at"),
        "likes": d.get("favorite_count"), "retweets": d.get("retweet_count"),
        "replies": d.get("conversation_count"),
        "author": {"name": u.get("name"), "screen_name": u.get("screen_name"), "followers": u.get("followers_count")},
        "media": d.get("media"),
    }


def media_count(tw):
    m = tw.get("media") or {}
    n = 0
    if isinstance(m, dict):
        for k in ("photos", "videos", "animated", "graphics", "gifs"):
            v = m.get(k)
            if isinstance(v, list):
                n += len(v)
    return n


def quote_info(tw):
    q = tw.get("quote")
    if not q:
        return None
    return {"id": q.get("id"), "text": q.get("text", ""), "handle": (q.get("author") or {}).get("screen_name"),
            "lang": q.get("lang"), "has_media": media_count(q) > 0}


def is_short(tw, max_len=None, max_media=None):
    max_len = max_len or CFG["defaults"]["max_text_len"]
    max_media = max_media or CFG["defaults"]["max_media_items"]
    text = tw.get("text") or ""
    # 注意：fxtwitter 的 is_note_tweet 标记不可靠（正常短推也会被标 True），
    # 长帖判定只按正文长度 / 媒体数量 / 文章卡片，最终再由渲染高度把关。
    if len(text) > max_len:
        return False, f"正文过长 len={len(text)} > {max_len}"
    # 日期护栏：必须是当天/最近 N 天（默认 3），严禁旧帖（往月/上周）
    max_age = CFG["defaults"].get("max_age_days", 3)
    age = _age_days(tw.get("created_at"))
    if age > max_age + 0.5:
        return False, f"过期旧帖 age={age:.1f}天 > {max_age}天"
    mc = media_count(tw)
    if mc > max_media:
        return False, f"图片/视频过多 {mc} > {max_media}"
    if "article" in str(tw.get("twitter_card") or "").lower():
        return False, "article 卡片"
    return True, "ok"


def _num(x):
    try:
        return int(x or 0)
    except Exception:
        return 0


def _age_days(created_at):
    if not created_at:
        return 999
    try:
        t = time.mktime(time.strptime(created_at, "%a %b %d %H:%M:%S %z %Y"))
        return max(0, (time.time() - t) / 86400)
    except Exception:
        return 999


def kw_tokens(keywords):
    """把多词关键词拆成可匹配的 token（如 'MiniMax M4' -> ['MiniMax','M4']）。"""
    out, seen = [], set()
    for k in (keywords or []):
        for x in re.split(r"[\s\-_/·]+", str(k)):
            if len(x) >= 2 and x.lower() not in seen:
                seen.add(x.lower()); out.append(x)
    return out or list(keywords or [])


def score(tw, keywords, official_handles=None):
    official_handles = set(official_handles or [])
    au = tw.get("author") or {}
    handle = au.get("screen_name") or ""
    text = (tw.get("text") or "") + " " + (tw.get("quote") or {}).get("text", "") if tw.get("quote") else (tw.get("text") or "")
    low = text.lower()
    kws = kw_tokens(keywords)
    hits = sum(1 for k in kws if k and k.lower() in low)
    s = 0.0
    if handle in official_handles:
        s += 100
    if au.get("verified"):
        s += 20
    s += min(30, math.log10(_num(tw.get("views")) + 1) * 7)
    s += min(20, math.log10(_num(tw.get("likes")) + 1) * 5)
    s += min(42, hits * 14)
    age = _age_days(tw.get("created_at"))
    if age <= 2:
        s += 15
    elif age <= 7:
        s += 8
    l = len(tw.get("text") or "")
    if l > CFG["defaults"]["max_text_len"]:
        s -= 35
    if media_count(tw) > 2:
        s -= 25
    return s, hits


def pick_best(candidates, keywords, official_handles=None, top_fetch=12, max_len=None):
    """输入候选（含 id），抓取后按分数选最优短帖。返回 (tweet_dict, meta) 或 (None, reason)。"""
    official_handles = set(official_handles or [])
    seen, ordered = set(), []
    for c in candidates:
        if c.get("id") in seen:
            continue
        seen.add(c["id"]); ordered.append(c)
    # 官号候选、时间线候选优先抓取，避免高分官号帖排在 top_fetch 之外
    ordered.sort(key=lambda c: (0 if c.get("handle") in official_handles else 1,
                                0 if c.get("source") == "timeline" else 1))
    scored = []
    import concurrent.futures

    def _one(c):
        try:
            d = fetch_tweet(c["id"])
            return c, d.get("tweet") or None
        except Exception:
            return c, None

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        for c, tw in ex.map(_one, ordered[:top_fetch]):
            if not tw:
                continue
            ok, why = is_short(tw, max_len=max_len)
            sc, hits = score(tw, keywords, official_handles)
            scored.append({"c": c, "tw": tw, "score": sc, "hits": hits, "short": ok, "why": why})
    if not scored:
        return None, {"reason": "no_fetchable_candidates"}
    # prefer short + topic hit, then score
    kws = kw_tokens(keywords)
    good = [x for x in scored if x["short"] and (x["hits"] >= max(1, min(2, len(kws))))]
    pool = good or [x for x in scored if x["short"]] or scored
    pool.sort(key=lambda x: x["score"], reverse=True)
    best = pool[0]
    best["tw"]["_id"] = best["c"]["id"]
    best["tw"]["_url"] = best["c"]["url"]
    return best["tw"], {"score": round(best["score"], 1), "hits": best["hits"], "short": best["short"],
                        "why": best["why"], "candidates_fetched": len(scored), "official_handle": (best["tw"].get("author") or {}).get("screen_name")}


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    a = ap.parse_args()
    d = fetch_tweet(a.url)
    tw = d["tweet"]
    ok, why = is_short(tw)
    print(json.dumps({"id": tw.get("id"), "author": (tw.get("author") or {}).get("screen_name"),
                      "text": tw.get("text"), "views": tw.get("views"), "likes": tw.get("likes"),
                      "media": media_count(tw), "quote": quote_info(tw), "is_short": ok, "why": why},
                     ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
