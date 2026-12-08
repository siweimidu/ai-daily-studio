"""Build zero-wobble, transparent sprite sheets (25 rich emotions + 7 festivals) for Claude大小姐.

Reads `mascot_kit/raw/kelaode-motion.zip` (166 official animated clips), removes exterior
white backgrounds via edge flood-fill + anti-aliased boundary feathering, computes a single
FIXED union bounding box + floor anchor across ALL frames of a clip (eliminating frame-to-frame
scale/position wobble completely), and packs 20-frame 220x220 RGBA sprite sheets + `presets.json`
+ `mascot_preview_sheet.png`.
"""
from __future__ import annotations

import json
import tempfile
import zipfile
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
RAW_DIR = ROOT / "raw"
SPRITES_DIR = ROOT / "sprites"
FEST_DIR = ROOT / "festivals"

FRAME_SIZE = 220
FRAMES_PER_CLIP = 20
DEFAULT_FPS = 10

# 25 rich broadcast moods (all 9 legacy IDs preserved for backward compatibility!)
CORE_MOODS: dict[str, dict[str, Any]] = {
    "wave_hi":               {"clip": "393-pet.mp4", "label": "元气挥手", "emote": "👋"},
    "idle_tea":              {"clip": "344-pet.mp4", "label": "待机呼吸", "emote": "☕"},
    "talk_nod":              {"clip": "426-pet.mp4", "label": "轻快记录", "emote": "✨"},
    "ecstatic_open_source":  {"clip": "338-pet.mp4", "label": "欣喜若狂", "emote": "🎉"},
    "excited_hype":          {"clip": "340-pet.mp4", "label": "亢奋嗨翻", "emote": "🔥"},
    "happy_thumbs":          {"clip": "450-pet.mp4", "label": "开心跃动", "emote": "🌟"},
    "happy_dance":           {"clip": "438-pet.mp4", "label": "激动热舞", "emote": "🎶"},
    "happy_giggle":          {"clip": "394-pet.mp4", "label": "乐开花笑", "emote": "😆"},
    "magic_wow":             {"clip": "303-pet.mp4", "label": "惊艳生花", "emote": "🌸"},
    "proud_smug":            {"clip": "432-pet.mp4", "label": "优雅得意", "emote": "💫"},
    "rich_money":            {"clip": "300-pet.mp4", "label": "福利满溢", "emote": "🪙"},
    "angry_furious":         {"clip": "452-pet.mp4", "label": "气急败坏", "emote": "💢"},
    "pout_angry":            {"clip": "448-pet.mp4", "label": "傲娇生气", "emote": "😤"},
    "sad_sigh":              {"clip": "334-pet.mp4", "label": "难过叹气", "emote": "💧"},
    "sad_broke":             {"clip": "296-pet.mp4", "label": "伤心破防", "emote": "💸"},
    "sad_frown":             {"clip": "297-pet.mp4", "label": "发愁皱眉", "emote": "😟"},
    "shock_gasp":            {"clip": "453-pet.mp4", "label": "震惊吃惊", "emote": "❗"},
    "shy_surprised":         {"clip": "449-pet.mp4", "label": "害羞惊讶", "emote": "😳"},
    "study_book":            {"clip": "337-pet.mp4", "label": "认真研读", "emote": "📖"},
    "coding_work":           {"clip": "301-pet.mp4", "label": "专注编程", "emote": "💻"},
    "eat_token":             {"clip": "312-pet.mp4", "label": "狂吃Token", "emote": "🍪"},
    "think_point":           {"clip": "336-pet.mp4", "label": "思考冒泡", "emote": "💭"},
    "chat_ramble":           {"clip": "397-pet.mp4", "label": "碎碎念吐槽", "emote": "💬"},
    "sleepy_tired":          {"clip": "441-pet.mp4", "label": "困倦哈欠", "emote": "🥱"},
    "outro_bye":             {"clip": "446-pet.mp4", "label": "谢幕行礼", "emote": "👋"},
}

FESTIVAL_PRESETS: dict[str, dict[str, Any]] = {
    "spring_festival": {"clip": "315-pet.mp4", "label": "春节快乐",   "dates": ["01-28", "02-17"], "accent": "#D9381E", "badge": "🏮"},
    "new_year":        {"clip": "362-pet.mp4", "label": "元旦新年",   "dates": ["01-01", "01-03"], "accent": "#E09F3E", "badge": "🎉"},
    "valentine":       {"clip": "304-pet.mp4", "label": "情人节",     "dates": ["02-14", "02-14"], "accent": "#E85D75", "badge": "💝"},
    "mid_autumn":      {"clip": "292-pet.mp4", "label": "中秋赏月",   "dates": ["09-15", "09-25"], "accent": "#E6A832", "badge": "🥮"},
    "coder_1024":      {"clip": "301-pet.mp4", "label": "1024程序员节", "dates": ["10-24", "10-24"], "accent": "#2E7D6B", "badge": "💻"},
    "halloween":       {"clip": "419-pet.mp4", "label": "万圣夜",     "dates": ["10-31", "11-01"], "accent": "#E87A24", "badge": "🎃"},
    "christmas":       {"clip": "416-pet.mp4", "label": "圣诞快乐",   "dates": ["12-24", "12-26"], "accent": "#C0392B", "badge": "🎄"},
}

# Ordered by priority: strongest / most specific emotional reactions first!
KEYWORD_RULES: list[dict[str, Any]] = [
    {"mood": "ecstatic_open_source", "keywords": ["开源", "Apache", "MIT 协议", "开放权重", "open weights", "彻底免费", "全量开放"]},
    {"mood": "angry_furious",        "keywords": ["气急败坏", "暴怒", "封号", "删库", "蓄意", "恶意", "宕机", "4倍", "四倍", "4.0x", "翻倍扣费"]},
    {"mood": "sad_broke",            "keywords": ["涨价", "加价", "收费", "太贵", "烧钱", "分文不剩", "砍半", "缩水"]},
    {"mood": "sad_sigh",             "keywords": ["停服", "下线", "关闭", "终止", "延期", "遗憾", "失望", "难过", "伤心", "翻车"]},
    {"mood": "sad_frown",            "keywords": ["限额", "排队", "降速", "收紧", "门槛"]},
    {"mood": "shock_gasp",           "keywords": ["突发", "震惊", "天塌", "地震", "暴跌", "泄漏", "紧急", "首字", "277ms", "不可思议"]},
    {"mood": "excited_hype",         "keywords": ["榜首", "第一", "登顶", "遥遥领先", "刷新纪录", "提速", "大幅提升", "暴涨", "炸裂", "3.7倍", "71.8%"]},
    {"mood": "rich_money",           "keywords": ["免费", "降价", "白嫖", "融资", "百亿", "补贴", "优惠", "福利", "成本骤降"]},
    {"mood": "magic_wow",            "keywords": ["惊艳", "神奇", "多模态", "视频生成", "黑科技", "领先", "+24.9"]},
    {"mood": "eat_token",            "keywords": ["token", "Token", "缓存", "上下文", "吞吐", "tps", "KV", "算力"]},
    {"mood": "coding_work",          "keywords": ["代码", "编程", "GitHub", "GitLab", "CLI", "SDK", "API", "Codex", "Agent", "智能体", "复现", "bug"]},
    {"mood": "study_book",           "keywords": ["论文", "基准", "评测", "报告", "数据", "研究", "对比", "架构", "原理"]},
    {"mood": "think_point",          "keywords": ["传闻", "猜测", "预测", "或将", "疑似", "前瞻", "灰度", "计划"]},
    {"mood": "chat_ramble",          "keywords": ["热议", "讨论", "吐槽", "网友", "社区"]},
    {"mood": "happy_dance",          "keywords": ["发布", "上线", "正式版", "里程碑", "回归"]},
    {"mood": "proud_smug",           "keywords": ["Claude", "Anthropic", "Opus", "Sonnet", "Fable", "大小姐"]},
    {"mood": "shy_surprised",        "keywords": ["彩蛋", "惊喜", "感谢"]},
    {"mood": "happy_thumbs",         "keywords": ["赞", "推荐", "好用", "改进", "优化"]},
]


def _get_font(size: int = 15):
    for p in [
        ROOT.parent / "assets" / "fonts" / "MiSans-Bold.ttf",
        Path(r"C:\Windows\Fonts\msyh.ttc"),
        Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
    ]:
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size)
            except Exception:
                pass
    return ImageFont.load_default()


def alpha_key_white_bg(bgr: np.ndarray) -> np.ndarray:
    """Remove exterior white background via edge flood-fill + clean anti-aliased rim."""
    padded = cv2.copyMakeBorder(bgr, 2, 2, 2, 2, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    hsv = cv2.cvtColor(padded, cv2.COLOR_BGR2HSV)
    is_white = ((padded[:, :, 0] >= 232) & (padded[:, :, 1] >= 232) & (padded[:, :, 2] >= 232) & (hsv[:, :, 1] <= 24)).astype(np.uint8) * 255
    _, labels = cv2.connectedComponents(is_white, connectivity=4)
    ext_bg = (labels == labels[0, 0])[2:-2, 2:-2]

    fg_mask = (~ext_bg).astype(np.uint8)
    dist_bg = cv2.distanceTransform(ext_bg.astype(np.uint8), cv2.DIST_L2, 3)

    rgba = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGBA)
    alpha = np.where(fg_mask > 0, 255, 0).astype(np.float32)

    dilated_bg = cv2.dilate(ext_bg.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    edge_band = dilated_bg & (fg_mask > 0)
    luma = bgr.mean(axis=2).astype(np.float32)
    rim_alpha = np.clip((252.0 - luma) / 38.0, 0.0, 1.0) * 255.0
    alpha = np.where(edge_band & (luma > 212.0), np.minimum(alpha, rim_alpha), alpha)

    alpha_blur = cv2.GaussianBlur(alpha, (3, 3), 0.6)
    alpha = np.where(edge_band | (dist_bg < 1.2), alpha_blur, alpha)
    rgba[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)
    return rgba


def _fixed_union_crop_scale(rgba_frames: list[np.ndarray], size: int = FRAME_SIZE) -> list[Image.Image]:
    """Compute ONE fixed union bounding box of Claude's main body across all frames -> zero wobble & uniform height!"""
    boxes: list[tuple[int, int, int, int]] = []
    h0, w0 = rgba_frames[0].shape[:2]
    for arr in rgba_frames:
        mask = (arr[:, :, 3] > 64).astype(np.uint8)
        n_lbl, lbls, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
        if n_lbl > 1:
            # Largest non-background component is Claude's body (ignores stray floating particles/sparkles)
            areas = stats[1:, cv2.CC_STAT_AREA]
            main_id = int(np.argmax(areas)) + 1
            # Include any large companion props >= 12% of body area (e.g. guitar/laptop/tree)
            keep = lbls == main_id
            for cid in range(1, n_lbl):
                if stats[cid, cv2.CC_STAT_AREA] >= areas[main_id - 1] * 0.12:
                    keep |= (lbls == cid)
            ys, xs = np.where(keep)
            if len(xs) > 0:
                boxes.append((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))

    if boxes:
        ux0 = max(0, int(np.percentile([b[0] for b in boxes], 5)) - 4)
        uy0 = max(0, int(np.percentile([b[1] for b in boxes], 5)) - 4)
        ux1 = min(w0, int(np.percentile([b[2] for b in boxes], 95)) + 4)
        uy1 = min(h0, int(np.percentile([b[3] for b in boxes], 98)) + 4)
    else:
        ux0, uy0, ux1, uy1 = 0, 0, w0, h0

    cw = max(1, ux1 - ux0)
    ch = max(1, uy1 - uy0)
    pad = int(size * 0.05)
    avail = size - 2 * pad
    scale = min(avail / cw, avail / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    dx = (size - nw) // 2
    dy = size - pad - nh  # grounded cleanly to consistent bottom baseline

    out: list[Image.Image] = []
    for arr in rgba_frames:
        cropped = Image.fromarray(arr[uy0:uy1, ux0:ux1], mode="RGBA")
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        canvas.paste(resized, (dx, dy), resized)
        out.append(canvas)
    return out


def extract_mp4_to_sheet(zf: zipfile.ZipFile, clip_name: str, out_png: Path, target_frames: int = FRAMES_PER_CLIP) -> int:
    entry = f"kelaode-motion/assets/{clip_name}"
    data = zf.read(entry)
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tf:
        tf.write(data)
        tmp_mp4 = Path(tf.name)
    try:
        cap = cv2.VideoCapture(str(tmp_mp4))
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 120
        start_f = min(20, max(0, int(total * 0.14)))
        end_f = min(total - 1, max(start_f + target_frames, int(total * 0.85)))
        indices = np.linspace(start_f, end_f, target_frames, dtype=int)
        wanted = set(int(x) for x in indices)
        captured: dict[int, np.ndarray] = {}
        cur_idx = 0
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            if cur_idx in wanted:
                captured[cur_idx] = frame
            if cur_idx > max(indices):
                break
            cur_idx += 1
        cap.release()

        rgba_raw: list[np.ndarray] = []
        for idx in indices:
            bgr = captured.get(int(idx))
            if bgr is None and captured:
                bgr = next(iter(captured.values()))
            if bgr is not None:
                rgba_raw.append(alpha_key_white_bg(bgr))
        if not rgba_raw:
            return 0

        frames = _fixed_union_crop_scale(rgba_raw, size=FRAME_SIZE)
        sheet = Image.new("RGBA", (FRAME_SIZE * len(frames), FRAME_SIZE), (0, 0, 0, 0))
        for i, fr in enumerate(frames):
            sheet.paste(fr, (i * FRAME_SIZE, 0))
        # Quantize colors via FastOctree then restore RGBA so mode stays RGBA while size drops ~3.5x!
        sheet_q = sheet.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert("RGBA")
        out_png.parent.mkdir(parents=True, exist_ok=True)
        sheet_q.save(out_png, optimize=True)
        return len(frames)
    finally:
        tmp_mp4.unlink(missing_ok=True)


def build_preview_sheet(mood_thumbs: list[tuple[str, Image.Image]], out_path: Path) -> None:
    cols = 4
    rows = (len(mood_thumbs) + cols - 1) // cols
    cell_w, cell_h = 260, 270
    canvas = Image.new("RGB", (cols * cell_w, rows * cell_h), (245, 240, 230))
    draw = ImageDraw.Draw(canvas)
    font = _get_font(14)
    for i, (label, thumb) in enumerate(mood_thumbs):
        r, c = divmod(i, cols)
        x0, y0 = c * cell_w, r * cell_h
        draw.rounded_rectangle(
            [x0 + 8, y0 + 8, x0 + cell_w - 8, y0 + cell_h - 8],
            radius=16, fill=(253, 251, 247), outline=(222, 212, 198), width=2,
        )
        canvas.paste(thumb, (x0 + 20, y0 + 10), thumb)
        draw.text((x0 + 16, y0 + cell_h - 32), label, fill=(43, 38, 35), font=font)
    canvas.save(out_path, quality=92)


def main() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    FEST_DIR.mkdir(parents=True, exist_ok=True)
    # Remove legacy bloated files before regenerating clean 25-mood pack
    for old in SPRITES_DIR.glob("*.png"):
        old.unlink()
    for old in FEST_DIR.glob("*.png"):
        old.unlink()

    motion_zip = RAW_DIR / "kelaode-motion.zip"
    if not motion_zip.exists():
        raise FileNotFoundError(f"Missing {motion_zip}")

    presets_out: dict[str, Any] = {
        "frame_size": FRAME_SIZE,
        "moods": {},
        "festivals": {},
        "keyword_rules": KEYWORD_RULES,
    }
    preview_items: list[tuple[str, Image.Image]] = []

    with zipfile.ZipFile(motion_zip) as zf_m:
        for mood_id, spec in CORE_MOODS.items():
            sheet_path = SPRITES_DIR / f"{mood_id}.png"
            n_frames = extract_mp4_to_sheet(zf_m, spec["clip"], sheet_path, target_frames=FRAMES_PER_CLIP)
            presets_out["moods"][mood_id] = {
                "sprite": f"sprites/{mood_id}.png",
                "frames": n_frames,
                "fps": DEFAULT_FPS,
                "label": spec["label"],
                "emote": spec["emote"],
                "clip": spec["clip"],
            }
            if sheet_path.exists():
                sh = Image.open(sheet_path)
                mid = min(8, max(0, n_frames - 1)) * FRAME_SIZE
                preview_items.append((f"{mood_id} · {spec['label']}", sh.crop((mid, 0, mid + FRAME_SIZE, FRAME_SIZE))))
            print(f"[mascot] Built mood {mood_id}: {n_frames} frames ({sheet_path.stat().st_size // 1024} KB)")

        for fest_id, spec in FESTIVAL_PRESETS.items():
            sheet_path = FEST_DIR / f"{fest_id}.png"
            n_frames = extract_mp4_to_sheet(zf_m, spec["clip"], sheet_path, target_frames=FRAMES_PER_CLIP)
            presets_out["festivals"][fest_id] = {
                "sprite": f"festivals/{fest_id}.png",
                "frames": n_frames,
                "fps": DEFAULT_FPS,
                "label": spec["label"],
                "dates": spec["dates"],
                "accent": spec["accent"],
                "badge": spec["badge"],
                "clip": spec["clip"],
            }
            if sheet_path.exists():
                sh = Image.open(sheet_path)
                mid = min(10, max(0, n_frames - 1)) * FRAME_SIZE
                preview_items.append((f"{fest_id} · {spec['label']}", sh.crop((mid, 0, mid + FRAME_SIZE, FRAME_SIZE))))
            print(f"[mascot] Built festival {fest_id}: {n_frames} frames ({sheet_path.stat().st_size // 1024} KB)")

    (ROOT / "presets.json").write_text(json.dumps(presets_out, ensure_ascii=False, indent=2), encoding="utf-8")
    build_preview_sheet(preview_items, ROOT / "mascot_preview_sheet.png")
    print("[mascot] Wrote presets.json and mascot_preview_sheet.png cleanly!")


if __name__ == "__main__":
    main()
