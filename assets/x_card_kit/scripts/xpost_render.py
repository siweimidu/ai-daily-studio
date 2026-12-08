#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
xpost_render.py — 调用内置 x-post2image 渲染卡片，并合成 16:9
"""
import json
import os
import shutil
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RENDERER = os.path.join(ROOT, "scripts", "x-post2image", "x-post2image.mjs")


def node_exe():
    p = os.environ.get("DSH_NODE") or os.environ.get("NODE_EXE")
    if p and os.path.exists(p):
        return p
    cand = r"C:\Users\35238\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
    if os.path.exists(cand):
        return cand
    return "node"


def render_card(data_json, out_png, no_media=False, theme="light", timeout=180):
    args = [node_exe(), RENDERER, "--data", data_json, "--out", out_png,
            "--theme", theme, "--layout", "single", "--lang", "zh-CN"]
    if no_media:
        args.append("--no-media")
    r = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    ok = r.returncode == 0 and os.path.exists(out_png)
    return ok, (r.stdout or "") + (r.stderr or "")


def composite(card_path, out_path, W=1920, H=1080, maxw=1800, maxh=1000):
    im = Image.open(card_path).convert("RGB")
    cw, ch = im.size
    s = min(maxw / cw, maxh / ch, 1.5)
    nw, nh = int(cw * s), int(ch * s)
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(sh)
    x, y = (W - nw) // 2, (H - nh) // 2
    d.rounded_rectangle([x + 8, y + 12, x + nw + 8, y + nh + 12], radius=20, fill=(0, 0, 0, 45))
    sh = sh.filter(ImageFilter.GaussianBlur(16))
    canvas.alpha_composite(sh)
    mask = Image.new("L", (nw, nh), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, nw, nh], radius=16, fill=255)
    im = im.convert("RGBA"); im.putalpha(mask)
    canvas.alpha_composite(im, (x, y))
    canvas.convert("RGB").save(out_path)
    return (nw, nh)


def contact_sheet(files, out_path, cols=3, tw=560, th=315, pad=14, lab=26):
    n = len(files)
    rows = (n + cols - 1) // cols
    W = cols * tw + (cols + 1) * pad
    H = rows * (th + lab) + (rows + 1) * pad
    sheet = Image.new("RGB", (W, H), (235, 236, 240))
    font = None
    for fp in ("C:/Windows/Fonts/arialbd.ttf", "/System/Library/Fonts/Helvetica.ttc"):
        if os.path.exists(fp):
            from PIL import ImageFont
            font = ImageFont.truetype(fp, 18); break
    for i, f in enumerate(files):
        im = Image.open(f).convert("RGB"); im.thumbnail((tw, th))
        r, c = divmod(i, cols)
        x, y = pad + c * (tw + pad), pad + r * (th + lab + pad)
        cb = Image.new("RGB", (tw, th), (255, 255, 255))
        cb.paste(im, ((tw - im.width) // 2, (th - im.height) // 2))
        sheet.paste(cb, (x, y + lab))
        if font:
            ImageDraw.Draw(sheet).text((x + 2, y + 2), os.path.basename(f)[:-4], fill=(20, 20, 20), font=font)
    sheet.save(out_path)
    return sheet.size


def build_index(rows, out_md, title="AI 日报 · X(Twitter) 推文截图交付（16:9）"):
    lines = [f"# {title}\n",
             "> 逐条在 X 搜索对应帖文并截图为**纯中文**推文卡片（原文整段翻译为中文，人名/账号/链接保留原文）；优先官号，其次高热度；均为单条短帖，已合成到 1920×1080。\n",
             "> 数据为发帖时点的公开快照（浏览量/点赞数为当时值）。\n",
             "\n## 已交付\n",
             "| # | 新闻 | 账号 | 官号 | 浏览/点赞 | 日期 | 置信/热度 | 卡片(px) | 文件 |",
             "|---|---|---|---|---|---|---|---|---|"]
    for e in rows:
        off = "✅" if e.get("official") else "—"
        lines.append(f'| {e["idx"]} | {e["title"]} | {e.get("handle","")} | {off} | {e.get("views","—")} / {e.get("likes","—")} | {e.get("date","")} | {e.get("conf","")} / {e.get("heat","")} | {e.get("card_w")}×{e.get("card_h")} | `{e["file"]}` |')
    if any(e.get("note") for e in rows):
        lines.append("\n## 备注\n")
        for e in rows:
            if e.get("note"):
                lines.append(f'- {e["idx"]} {e["title"]}：{e["note"]}')
    open(out_md, "w", encoding="utf-8").write("\n".join(lines))
    return out_md


def zip_folder(src_dir, zip_path):
    import zipfile
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(src_dir):
            for f in files:
                fp = os.path.join(base, f)
                z.write(fp, os.path.relpath(fp, src_dir))
    return zip_path


def video_to_poster(tw):
    """把视频媒体替换为其封面图（poster），保证卡片里视频有预览图、不是空白。"""
    m = tw.get("media") or {}
    if not isinstance(m, dict):
        return tw
    vids = (m.get("videos") or []) + (m.get("animated") or []) + (m.get("gifs") or [])
    if vids:
        v = vids[0]
        thumb = v.get("thumbnail_url") or v.get("thumbnail") or v.get("poster")
        if thumb:
            tw["media"] = {"photos": [{"url": thumb, "width": v.get("width"), "height": v.get("height")}]}
    return tw


def image_card(src, out_path, W=1920, H=1080, caption=None):
    """把一张图片（榜单/基准截图，URL 或本地路径）做成 1920×1080 卡片。"""
    import io
    import urllib.request
    if str(src).startswith("http"):
        req = urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0"})
        raw = urllib.request.urlopen(req, timeout=45).read()
        img = Image.open(io.BytesIO(raw)).convert("RGB")
    else:
        img = Image.open(src).convert("RGB")
    canvas = Image.new("RGB", (W, H), (255, 255, 255))
    top = 110 if caption else 30
    maxw, maxh = W - 120, H - top - 50
    s = min(maxw / img.width, maxh / img.height)
    nw, nh = int(img.width * s), int(img.height * s)
    img = img.resize((nw, nh), Image.LANCZOS)
    canvas.paste(img, ((W - nw) // 2, top + (maxh - nh) // 2))
    if caption:
        from PIL import ImageFont
        font = None
        for fp in ("C:/Windows/Fonts/msyhbd.ttc", "C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/arialbd.ttf"):
            if os.path.exists(fp):
                try:
                    font = ImageFont.truetype(fp, 40); break
                except Exception:
                    pass
        if font:
            d = ImageDraw.Draw(canvas)
            # 简单按宽度换行
            words = caption
            line, lines = "", []
            for ch in words:
                if d.textlength(line + ch, font=font) > W - 120 and line:
                    lines.append(line); line = ch
                else:
                    line += ch
            if line:
                lines.append(line)
            y = 20
            for ln in lines[:2]:
                wln = d.textlength(ln, font=font)
                d.text(((W - wln) / 2, y), ln, fill=(20, 20, 20), font=font)
                y += 46
    canvas.save(out_path)
    return (W, H)

