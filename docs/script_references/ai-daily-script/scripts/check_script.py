#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AI 日报口播稿机检：字数/句数/口径/禁词。

用法:
    python check_script.py <稿件.txt|.md> [--flow ledger|opinion|friendly]

约定:
    - 空行分隔 = 一条资讯；
    - 一条内部不必一词一行，正常句子即可；
    - 输出每条的 字数/句数/问题，最后给汇总与退出码（0 通过, 1 有硬伤）。
"""
import re
import sys

# 各流派的目标区间（字数, 句数）
TARGET = {
    # 台账流：橘鸦 / 灵感港 / 白鸦
    "ledger": {"chars": (55, 180), "sents": (3, 8), "items": (8, 30)},
    # 观点流：JJZY
    "opinion": {"chars": (60, 260), "sents": (3, 10), "items": (10, 30)},
    # 亲和流：阿梨
    "friendly": {"chars": (55, 200), "sents": (3, 9), "items": (6, 25)},
}

BANNED = ["炸裂", "遥遥领先", "杀疯", "封神", "吊打", "史诗级", "重磅", "震惊体",
          "首先", "其次", "综上所述", "总的来说", "值得一提", "家人们", "宝子"]
HYPE = ["颠覆", "革命性", "史上最强", "无敌", "碾压"]
BOUNDARY = ["目前", "现已", "仅面向", "需", "截至", "暂不", "默认", "限量", "灰度", "地区", "免费", "付费"]
CALIBER = ["每百万", "每千", "单任务", "每分钟", "每次", "每张", "每项", "倍", "个百分点"]
PUNCT = "。，、；：！？…—～·「」『』（）()《》\"'“”‘’,.!?;: \n\t"


def strip_punct(s):
    return "".join(ch for ch in s if ch not in PUNCT)


def speak_len(s):
    """口播长度近似：中文按字，英文串按 2 个音节/词计。"""
    t = strip_punct(s)
    ascii_words = len(re.findall(r"[A-Za-z0-9][A-Za-z0-9._\-]*", t))
    cjk = len(re.findall(r"[\u4e00-\u9fff]", t))
    return cjk + ascii_words * 2


def split_sents(block):
    parts = re.split(r"(?<=[。！？!?])", block)
    return [p.strip() for p in parts if len(p.strip()) > 1]


def check(path, flow="ledger"):
    raw = open(path, encoding="utf-8").read()
    blocks = [b.strip() for b in re.split(r"\n\s*\n", raw) if b.strip()]
    # markdown 标题不算条目
    blocks = [b for b in blocks if not re.fullmatch(r"#+.*", b)]
    if len(blocks) < 2:  # 没有空行分隔，退化为按句
        blocks = split_sents(raw)
    tgt = TARGET[flow]
    problems = []
    rows = []
    for i, b in enumerate(blocks, 1):
        sents = split_sents(b)
        chars = len(strip_punct(b))
        flags = []
        if chars < tgt["chars"][0]:
            flags.append(f"过短<{tgt['chars'][0]}")
        if chars > tgt["chars"][1]:
            flags.append(f"过长>{tgt['chars'][1]}")
        if len(sents) < tgt["sents"][0]:
            flags.append(f"句数少<{tgt['sents'][0]}")
        if len(sents) > tgt["sents"][1]:
            flags.append(f"句数多>{tgt['sents'][1]}")
        if not re.search(r"\d", b):
            flags.append("无数字")
        if not any(w in b for w in BOUNDARY):
            flags.append("缺边界句(范围/门槛)")
        has_money = re.search(r"\d+\s*(元|美元|美分)", b)
        if has_money and not any(w in b for w in CALIBER):
            flags.append("价格无口径")
        for w in BANNED + HYPE:
            if w in b:
                problems.append(f"条{i}: 禁词「{w}」")
        if "!" in b or "！" in b:
            problems.append(f"条{i}: 感叹号（台账/资讯流应为 0）")
        for s in sents:
            if speak_len(s) > 35:
                problems.append(f"条{i}: 长句 {speak_len(s)} 音节（口播宜 ≤35）")
        rows.append((i, chars, len(sents), flags))
        problems.extend(f"条{i}: {f}" for f in flags)

    total_chars = sum(r[1] for r in rows)
    print(f"文件: {path}   流派: {flow}")
    print(f"条目数: {len(rows)}  (目标 {tgt['items'][0]}–{tgt['items'][1]})")
    if rows:
        print(f"平均每条: {total_chars/len(rows):.0f} 字, {sum(r[2] for r in rows)/len(rows):.1f} 句")
    print("-" * 56)
    for i, c, s, f in rows:
        mark = "!" if f else " "
        print(f"{mark} 条{i:<2} {c:>4}字 {s:>2}句  {'; '.join(f)}")
    print("-" * 56)
    if not (tgt["items"][0] <= len(rows) <= tgt["items"][1]):
        problems.append(f"总条数 {len(rows)} 不在 {tgt['items']} 区间")
    if problems:
        print(f"问题 {len(problems)} 项:")
        for p in problems[:40]:
            print("  - " + p)
        return 1
    print("全部检查通过。")
    return 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    flow = "ledger"
    if "--flow" in sys.argv:
        flow = sys.argv[sys.argv.index("--flow") + 1]
    sys.exit(check(sys.argv[1], flow))
