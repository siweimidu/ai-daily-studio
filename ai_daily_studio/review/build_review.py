"""Generate Deliverables (`简介-时间轴.txt`, `时间轴清单+标题.md`) & Interactive `review.html` + `listen.html`."""
from __future__ import annotations

import html
from pathlib import Path
from typing import Any

from ..util import read_json


def _fmt_mmss(ms: int) -> str:
    sec = max(0, int(round(ms / 1000.0)))
    return f"{sec // 60:02d}:{sec % 60:02d}"


def write_deliverables_and_review(ep_dir: Path) -> dict[str, Any]:
    out_dir = ep_dir / "out"
    deliv_dir = out_dir / "交付"
    deliv_dir.mkdir(parents=True, exist_ok=True)

    tl = read_json(out_dir / "timeline.json") or {}
    ep = read_json(out_dir / "episode.built.json") or {}
    qa = read_json(out_dir / "qa.json") or {}
    man = read_json(out_dir / "voice-manifest.json") or {}

    # 1. Timeline description lines (must start with 00:00)
    tl_lines: list[str] = []
    for seg in tl.get("segments") or []:
        ts = _fmt_mmss(seg["startMs"])
        if seg["type"] == "intro":
            tl_lines.append(f"{ts} 开场 · 要点速览")
        elif seg["type"] in ("outro", "leaderboard"):
            tl_lines.append(f"{ts} 模型榜智能指数 · 明天见")
        else:
            n = (ep.get("news") or [])[seg["newsIndex"]]
            tl_lines.append(f"{ts} {n.get('brand', '')} · {n.get('headline', '')[:42]}")

    intro_txt = deliv_dir / "简介-时间轴.txt"
    intro_txt.write_text("\n".join(tl_lines) + "\n", encoding="utf-8")

    # 2. Markdown titles + timeline + attribution
    titles = ep.get("titles") or []
    md_parts = [f"# {ep.get('dateBadge', 'AI 日报')} 交付清单\n", "## 1. 时间轴清单\n```text\n" + "\n".join(tl_lines) + "\n```\n"]
    md_parts.append("## 2. 六版备选标题\n")
    for idx_t, t in enumerate(titles, 1):
        if isinstance(t, dict):
            label = t.get("label", t.get("kind", f"标题 {idx_t}"))
            text = t.get("text", "")
        else:
            label = f"标题 {idx_t}"
            text = str(t)
        md_parts.append(f"### {label}\n```text\n{text}\n```\n")
    md_parts.append(
        "## 3. 合规与素材署名\n"
        "- 本期资讯整理、双轨口播及部分合成语音由 AI 工作流辅助生成，具体数据以各原始链接为准。\n"
        "- 伴播形象参考 `kelaode-persona-stickers`（动作素材源 CC BY-NC-SA 4.0）。\n"
        "- 背景音乐与节点音效由本地免版权声学引擎程序化合成。\n"
    )
    md_path = deliv_dir / "时间轴清单+标题.md"
    md_path.write_text("\n".join(md_parts), encoding="utf-8")

    # 3. Interactive review.html
    nav_btns = "".join(
        f'<button class="nav-btn" onclick="jumpTo({seg["startMs"] / 1000:.2f})">{html.escape(ln)}</button>'
        for seg, ln in zip(tl.get("segments") or [], tl_lines)
    )
    qa_badge = "✅ 9 项自动化质检通过" if qa.get("ok") else f"⚠️ 质检阻断: {qa.get('hard_failures')}"
    review_html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"/><title>审片工作台 · {html.escape(ep.get('dateBadge', ''))}</title>
<style>
body {{ font-family: system-ui, sans-serif; background:#F5F0E6; color:#2B2623; margin:0; padding:24px; }}
.grid {{ display:grid; grid-template-columns:1.6fr 1fr; gap:20px; max-width:1440px; margin:0 auto; }}
.card {{ background:#FDFBF7; border-radius:18px; padding:18px; border:1px solid rgba(43,38,35,0.1); box-shadow:0 8px 24px rgba(43,38,35,0.06); }}
video {{ width:100%; border-radius:12px; background:#000; }}
.nav-btn {{ display:block; width:100%; text-align:left; padding:8px 12px; margin:6px 0; border-radius:10px; border:1px solid rgba(43,38,35,0.1); background:#fff; cursor:pointer; font-size:13px; }}
.nav-btn:hover {{ background:#FFF3EC; border-color:#B83B28; }}
textarea {{ width:100%; height:140px; border-radius:10px; padding:10px; border:1px solid #ddd; font-family:monospace; }}
.covers {{ display:grid; grid-template-columns:1.33fr 1fr; gap:12px; margin-top:12px; }}
.covers img {{ width:100%; border-radius:10px; border:1px solid #ddd; }}
</style></head>
<body>
<div class="grid">
  <div class="card">
    <h2>{html.escape(ep.get('dateBadge', 'AI 日报'))} · {qa_badge}</h2>
    <video id="vid" controls src="../renders/成片.mp4"></video>
    <h3>双规格封面预览（16:9 & 4:3 安全区）</h3>
    <div class="covers">
      <img src="../covers/cover-16x9.png" alt="16:9"/>
      <img src="../covers/cover_43_sim.png" alt="4:3 模拟"/>
    </div>
    <h3>成片抽帧质检总览</h3>
    <img src="../qc/qa_contact_sheet.jpg" style="width:100%;border-radius:10px;"/>
  </div>
  <div class="card">
    <h3>章节时间轴跳转</h3>
    {nav_btns}
    <h3>简介 / 置顶评论一键复制</h3>
    <textarea id="descBox" readonly>{html.escape(chr(10).join(tl_lines))}</textarea>
    <button class="nav-btn" onclick="navigator.clipboard.writeText(document.getElementById('descBox').value)">📋 复制时间轴</button>
    <h3>审听页入口</h3>
    <a href="listen.html">打开逐镜配音试听页 (listen.html) →</a>
  </div>
</div>
<script>function jumpTo(s){{ const v=document.getElementById('vid'); v.currentTime=s; v.play(); }}</script>
</body></html>"""
    (deliv_dir / "review.html").write_text(review_html, encoding="utf-8")

    # 4. Per-cue audio audition listen.html
    cue_rows = "".join(
        f'<div style="padding:10px;border-bottom:1px solid #eee;display:flex;justify-content:space-between;align-items:center;gap:12px;">'
        f'<div><b>{html.escape(c.get("key",""))}</b> ({c.get("provider","")})<br/><span>{html.escape(c.get("text",""))}</span><br/><small style="color:#777">读音稿: {html.escape(c.get("spokenText",""))}</small></div>'
        f'<audio controls src="../{html.escape(c.get("file",""))}"></audio></div>'
        for c in (man.get("cues") or [])
    )
    listen_html = f"""<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"/><title>逐句配音试听</title></head>
<body style="font-family:system-ui;background:#F5F0E6;padding:24px;"><div style="max-width:980px;margin:0 auto;background:#FDFBF7;padding:20px;border-radius:16px;">
<h2>逐镜配音试听与读音核对</h2>{cue_rows}</div></body></html>"""
    (deliv_dir / "listen.html").write_text(listen_html, encoding="utf-8")

    return {
        "ok": True,
        "video": str(out_dir / "renders" / "成片.mp4"),
        "cover16": str(out_dir / "covers" / "cover-16x9.png"),
        "cover43": str(out_dir / "covers" / "cover-4x3.png"),
        "intro_txt": str(intro_txt),
        "markdown": str(md_path),
        "review_html": str(deliv_dir / "review.html"),
        "listen_html": str(deliv_dir / "listen.html"),
    }
