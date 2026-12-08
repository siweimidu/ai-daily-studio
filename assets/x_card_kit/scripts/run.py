#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
run.py — 搜索 X 贴文并截图渲染（端到端）
输入：items.json（新闻清单，见 examples/items.example.json）
输出：<out>/cards169/*.png（1920×1080）、cards_raw/*.png、index.md、manifest.json、contact_sheet.png、<out>.zip

用法：
  python run.py --input items.json --out output/2026-12-04
  python run.py --input items.md --out output/run1 --providers firecrawl,tavily,brave,serply,jina --workers 4
"""
import argparse
import concurrent.futures
import json
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import xpost_search as S
import xpost_read as R
import xpost_translate as T
import xpost_render as RD

ROOT = os.path.dirname(HERE)
CFG = json.load(open(os.path.join(ROOT, "config", "keys.json"), encoding="utf-8-sig"))
TRANS = {}  # 原文->中文（由 AI 模型提供，见 --translations）
GLOBAL_OFFICIAL = set()
for arr in CFG.get("official_handles", {}).values():
    GLOBAL_OFFICIAL.update(arr)


def fmt_num(n):
    try:
        n = int(n)
    except Exception:
        return "—"
    if n >= 1_000_000:
        return f"{n/1_000_000:.1f}M"
    if n >= 1_000:
        return f"{n/1_000:.1f}K"
    return str(n)


def slugify(s, maxlen=40):
    s = re.sub(r"[^\w\u4e00-\u9fff]+", "_", s).strip("_")
    return s[:maxlen] or "item"


def load_items(path):
    if path.lower().endswith(".json"):
        data = json.load(open(path, encoding="utf-8-sig"))
        if isinstance(data, dict):
            data = data.get("items", [])
        return data
    # markdown / txt: one item per non-empty line, strip bullets/numbers
    items = []
    for line in open(path, encoding="utf-8-sig"):
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        s = re.sub(r"^[-*•]\s*", "", s)
        s = re.sub(r"^\d+[\.、)]\s*", "", s)
        items.append({"title": s})
    return items


def auto_keywords(title):
    toks = re.findall(r"[A-Za-z][A-Za-z0-9\.\-]{1,}", title)
    zh = re.findall(r"[\u4e00-\u9fff]{2,}", title)
    out, seen = [], set()
    for t in toks + zh:
        if t.lower() in seen:
            continue
        seen.add(t.lower()); out.append(t)
    return out[:8]


def build_queries(item):
    if item.get("queries"):
        return item["queries"][:CFG["defaults"].get("max_queries", 2)]
    t = item["title"]
    engs = re.findall(r"[A-Za-z][A-Za-z0-9\.\-]{2,}", t)
    if engs:
        qs = [t, " ".join(engs[:4]) + " site:x.com"]
    else:
        qs = [t, t + " site:x.com"]
    return qs[:CFG["defaults"].get("max_queries", 2)]


def candidates_for_item(item):
    title = item["title"]
    kws = item.get("keywords") or auto_keywords(title)
    off_handles = item.get("official_handles") or []
    cands = []
    # 1) official timeline fast path（多账号并发）
    timeline_cands = []
    if off_handles:
        def _scan(h):
            try:
                return S.official_timeline(h, count=40)
            except Exception:
                return []
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(4, len(off_handles))) as ex:
            all_posts = list(ex.map(_scan, off_handles))
        for posts in all_posts:
            for p in posts:
                txt = (p.get("text") or "").lower()
                hits = sum(1 for k in R.kw_tokens(kws) if k.lower() in txt)
                if hits >= 1:
                    p["_hits"] = hits
                    timeline_cands.append(p)
    timeline_cands.sort(key=lambda p: p.get("_hits", 0), reverse=True)
    cands += timeline_cands[:4]
    # 2) multi-engine search
    try:
        cands += S.search_multi(build_queries(item), providers=item.get("_providers"))
    except Exception:
        pass
    # dedupe
    seen, uniq = set(), []
    for c in cands:
        if not c.get("id") or c["id"] in seen:
            continue
        seen.add(c["id"]); uniq.append(c)
    return uniq, kws, off_handles


def process_item(idx, item, providers, outdir):
    title = item["title"]
    slug = slugify(title)
    cards_dir = os.path.join(outdir, "cards169"); os.makedirs(cards_dir, exist_ok=True)
    raw_dir = os.path.join(outdir, "cards_raw"); os.makedirs(raw_dir, exist_ok=True)
    # 榜单/基准类：直接用榜单截图做卡片，不走推文卡片
    if item.get("benchmark_image"):
        out169 = os.path.join(cards_dir, f"{idx:02d}_{slug}.png")
        raw_png = os.path.join(raw_dir, f"{idx:02d}_{slug}.png")
        try:
            RD.image_card(item["benchmark_image"], out169, caption=title)
            import shutil as _sh
            _sh.copyfile(out169, raw_png)
            return {"idx": f"{idx:02d}", "title": title, "handle": item.get("handle", ""),
                    "official": item.get("official", False), "views": item.get("views", "—"),
                    "likes": item.get("likes", "—"), "date": item.get("date", ""),
                    "conf": item.get("conf", "中高"), "heat": item.get("heat", "—"),
                    "card_w": 1920, "card_h": 1080, "file": os.path.basename(out169),
                    "note": item.get("note", "榜单/基准截图")}
        except Exception as e:
            return {"idx": f"{idx:02d}", "title": title, "gap": True, "reason": f"榜单图片失败: {e}"}
    cands, kws, off_handles = candidates_for_item({**item, "_providers": providers})
    official_set = GLOBAL_OFFICIAL | set(off_handles)
    chosen, meta = None, None
    excluded = set()
    for attempt in range(3):
        cands2 = [c for c in cands if c.get("id") not in excluded]
        chosen, meta = R.pick_best(cands2, kws, official_set)
        if not chosen:
            break
        tid = chosen.get("_id")
        try:
            tw = RD.video_to_poster(chosen)
            from xpost_translate import localize_tweet
            tw, info = localize_tweet(tw, TRANS)
            data_dir = os.path.join(outdir, "data"); os.makedirs(data_dir, exist_ok=True)
            data_path = os.path.join(data_dir, f"{tid}.json")
            json.dump({"code": 200, "message": "OK", "tweet": tw}, open(data_path, "w", encoding="utf-8"), ensure_ascii=False)
            raw_dir = os.path.join(outdir, "cards_raw"); os.makedirs(raw_dir, exist_ok=True)
            cards_dir = os.path.join(outdir, "cards169"); os.makedirs(cards_dir, exist_ok=True)
            raw_png = os.path.join(raw_dir, f"{idx:02d}_{slugify(title)}.png")
            out169 = os.path.join(cards_dir, f"{idx:02d}_{slugify(title)}.png")
            from PIL import Image
            # 断点复用：已有合格成品则跳过渲染
            if os.path.exists(raw_png) and os.path.exists(out169):
                h = Image.open(raw_png).size[1]
            else:
                ok, log = RD.render_card(data_path, raw_png, no_media=False)
                if not ok:
                    raise RuntimeError("render failed: " + log[:200])
                h = Image.open(raw_png).size[1]
                if h > CFG["defaults"]["max_card_height"]:
                    ok2, log2 = RD.render_card(data_path, raw_png, no_media=True)
                    if ok2:
                        h = Image.open(raw_png).size[1]
                if h > CFG["defaults"]["hard_max_card_height"]:
                    excluded.add(tid)
                    if os.path.exists(raw_png): os.remove(raw_png)
                    continue
                RD.composite(raw_png, out169)
            # success
            au = tw.get("author") or {}
            handle = "@" + (au.get("screen_name") or "")
            official = (au.get("screen_name") in official_set) or bool(au.get("verified") and off_handles)
            views = tw.get("views"); likes = tw.get("likes")
            heat = "高" if (views or 0) >= 100000 else ("中高" if (views or 0) >= 10000 else ("中" if (views or 0) >= 1000 else "低"))
            conf = "高" if official else ("中高" if au.get("verified") else "中")
            row = {"idx": f"{idx:02d}", "title": title, "handle": handle,
                   "official": official, "views": fmt_num(views), "likes": fmt_num(likes),
                   "date": (tw.get("created_at") or "")[:16], "conf": conf, "heat": heat,
                   "card_w": Image.open(raw_png).size[0], "card_h": h,
                   "file": os.path.basename(out169), "note": item.get("note", "")}
            return row
        except Exception as e:
            excluded.add(tid)
            continue
    return {"idx": f"{idx:02d}", "title": title, "gap": True,
            "reason": (meta or {}).get("reason", "未找到合格短帖"), "note": item.get("note", "")}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--providers", default="")
    ap.add_argument("--workers", type=int, default=CFG["defaults"]["render_workers"])
    ap.add_argument("--item-workers", type=int, default=CFG["defaults"].get("item_workers", 4))
    ap.add_argument("--translations", default="", help="AI 模型提供的原译映射 JSON：{原文: 中文}")
    a = ap.parse_args()
    global TRANS
    TRANS = T.load_translations(a.translations)
    os.makedirs(a.out, exist_ok=True)
    items = load_items(a.input)
    providers = [x.strip() for x in a.providers.split(",") if x.strip()] or None
    print(f"[run] {len(items)} items -> {a.out}")
    results = [None] * len(items)

    def work(i):
        try:
            results[i] = process_item(i + 1, items[i], providers, a.out)
        except Exception as e:
            results[i] = {"idx": f"{i+1:02d}", "title": items[i].get("title", ""), "gap": True, "reason": str(e)}
        print(f"[run] {i+1}/{len(items)} {'GAP' if results[i].get('gap') else 'OK'} {items[i].get('title','')[:40]}")

    with concurrent.futures.ThreadPoolExecutor(max_workers=a.item_workers) as ex:
        list(ex.map(work, range(len(items))))

    ok_rows = [r for r in results if r and not r.get("gap")]
    gaps = [r for r in results if r and r.get("gap")]
    pend = T.flush_pending(os.path.join(a.out, "needs_translation.json"))
    if pend:
        print(f"[run] 有 {len(pend)} 段原文待翻译：请把中文写入 translations.json 后加 --translations 重跑。见 {a.out}\\needs_translation.json")
    RD.build_index(ok_rows, os.path.join(a.out, "index.md"))
    if gaps:
        with open(os.path.join(a.out, "index.md"), "a", encoding="utf-8") as f:
            f.write("\n\n## 缺口（未找到合格短帖）\n\n| # | 新闻 | 原因 |\n|---|---|---|\n")
            for g in gaps:
                f.write(f'| {g["idx"]} | {g["title"]} | {g.get("reason","")} |\n')
    manifest = {"generated_at": time.strftime("%Y-%m-%d %H:%M:%S"), "items": ok_rows, "gaps": gaps}
    json.dump(manifest, open(os.path.join(a.out, "manifest.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if ok_rows:
        RD.contact_sheet([os.path.join(a.out, "cards169", r["file"]) for r in ok_rows], os.path.join(a.out, "contact_sheet.png"))
    zip_path = os.path.join(os.path.dirname(os.path.abspath(a.out)), os.path.basename(os.path.abspath(a.out)) + ".zip")
    RD.zip_folder(a.out, zip_path)
    print(f"[run] done: {len(ok_rows)} cards, {len(gaps)} gaps -> {zip_path}")
    for g in gaps:
        print("  GAP:", g["idx"], g["title"], "|", g.get("reason"))


if __name__ == "__main__":
    main()
