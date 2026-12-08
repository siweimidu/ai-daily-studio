#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
xpost_translate.py — 翻译由 AI 大模型完成（不调用任何翻译接口）

工作方式：
1. 流水线选中帖文后，收集所有需要翻译的原文（正文 + 引用）到 needs_translation.json；
2. AI 模型（运行本 skill 的 agent / 你自己）把中文译文写进 translations.json，格式：
      { "<英文原文>": "<中文译文>", ... }
3. 用 run.py ... --translations translations.json 重跑，即用你的译文渲染。

本模块不发起任何网络请求。英文/日文等非中文一律走"模型翻译"。
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HIRA = re.compile(r"[\u3040-\u309f\u30a0-\u30ff]")
CJK = re.compile(r"[\u4e00-\u9fff]")
LAT = re.compile(r"[A-Za-z]")

_PENDING = []  # 收集待翻译原文


def lang_of(text):
    if not text:
        return "empty"
    if HIRA.search(text):
        return "ja"
    cjk = len(CJK.findall(text))
    lat = len(LAT.findall(text))
    if cjk + lat == 0:
        return "other"
    return "zh" if cjk / (cjk + lat) >= 0.45 else "en"


def is_chinese(text):
    return lang_of(text) in ("zh", "empty")


def _norm(s):
    return (s or "").strip()


def localize_tweet(tw, trans=None):
    """原地把正文与引用替换为中文译文（trans: 原文->中文）。缺失译文则记录到 PENDING。"""
    trans = trans or {}
    info = {"main_translated": False, "quote_translated": False, "pending": []}
    main = _norm(tw.get("text"))
    if main and not is_chinese(main):
        zh = trans.get(main)
        if zh:
            tw["text"] = zh
            if isinstance(tw.get("raw_text"), dict):
                tw["raw_text"]["text"] = zh
            info["main_translated"] = True
        else:
            _PENDING.append(main); info["pending"].append(main)
    q = tw.get("quote")
    if isinstance(q, dict):
        qt = _norm(q.get("text"))
        if qt and not is_chinese(qt):
            qzh = trans.get(qt)
            if qzh:
                q["text"] = qzh
                if isinstance(q.get("raw_text"), dict):
                    q["raw_text"]["text"] = qzh
                info["quote_translated"] = True
            else:
                _PENDING.append(qt); info["pending"].append(qt)
        q["lang"] = "zh"
        q["media"] = None  # 去掉引用里的英文视频/图片，保证纯中文
    tw["lang"] = "zh"
    return tw, info


def pending_texts():
    seen, out = set(), []
    for t in _PENDING:
        if t not in seen:
            seen.add(t); out.append(t)
    return out


def flush_pending(path):
    data = pending_texts()
    if data:
        json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return data


def load_translations(path):
    if path and os.path.exists(path):
        return json.load(open(path, encoding="utf-8-sig"))
    return {}


if __name__ == "__main__":
    print("本模块不再调用翻译接口；由 agent 提供 translations.json。")
