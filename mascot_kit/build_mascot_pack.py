"""Build transparent, zero-halo sprite sheets & festival presets for Claude大小姐.

Reads `mascot_kit/raw/kelaode-motion.zip` and `kelaode-stickers-001.zip` (plus fallback
crops from `mascot_kit/source/claude_ojousama_ref.jpg`), removes exterior white backgrounds
via flood-fill + boundary alpha matting (preserving interior white clothing/eye highlights!),
and packs 24-frame 240x240 RGBA sprite sheets + `presets.json` + a visual verification sheet.
"""
from __future__ import annotations

import io
import json
import subprocess
import tempfile
import zipfile
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def _get_font(size: int = 16):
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

def build_preview_sheet(mood_thumbs: list[tuple[str, Image.Image]], out_path: Path) -> None:
    cols = 4
    rows = (len(mood_thumbs) + cols - 1) // cols
    cell_w, cell_h = 280, 290
    canvas = Image.new("RGB", (cols * cell_w, rows * cell_h), (245, 240, 230))
    draw = ImageDraw.Draw(canvas)
    font = _get_font(15)
    for i, (label, thumb) in enumerate(mood_thumbs):
        r, c = divmod(i, cols)
        x0, y0 = c * cell_w, r * cell_h
        draw.rounded_rectangle([x0 + 10, y0 + 10, x0 + cell_w - 10, y0 + cell_h - 10], radius=18, fill=(253, 251, 247), outline=(222, 212, 198), width=2)
        canvas.paste(thumb, (x0 + 20, y0 + 14), thumb)
        draw.text((x0 + 22, y0 + cell_h - 38), label, fill=(43, 38, 35), font=font)
    canvas.save(out_path, quality=92)

ROOT = Path(__file__).resolve().parent
RAW_DIR = ROOT / "raw"
SPRITES_DIR = ROOT / "sprites"
FEST_DIR = ROOT / "festivals"
SOURCE_REF = ROOT / "source" / "claude_ojousama_ref.jpg"

CORE_MOODS: dict[str, dict[str, Any]] = {
    "idle_tea":      {"clip": "344-pet.mp4", "label": "待机呼吸", "sticker": "194-my-tea.png", "frames": 24, "fps": 12, "emote": "☕"},
    "talk_nod":      {"clip": "426-pet.mp4", "label": "轻快记录", "sticker": "134-hi.png",     "frames": 24, "fps": 12, "emote": "✨"},
    "happy_thumbs":  {"clip": "450-pet.mp4", "label": "开心跃动", "sticker": "112-happy.png",  "frames": 24, "fps": 12, "emote": "🌟"},
    "study_book":    {"clip": "337-pet.mp4", "label": "清点归档", "sticker": "173-understood.png", "frames": 24, "fps": 12, "emote": "📖"},
    "proud_smug":    {"clip": "432-pet.mp4", "label": "优雅致意", "sticker": "01-hmph-of-course.png", "frames": 24, "fps": 12, "emote": "💫"},
    "pout_angry":    {"clip": "448-pet.mp4", "label": "傲娇叉腰", "sticker": "82-im-angry.png", "frames": 24, "fps": 12, "emote": "💢"},
    "shock_gasp":    {"clip": "453-pet.mp4", "label": "震惊吃惊", "sticker": "71-huh.png",     "frames": 24, "fps": 12, "emote": "❗"},
    "think_point":   {"clip": "336-pet.mp4", "label": "思考冒泡", "sticker": "166-let-me-think.png", "frames": 24, "fps": 12, "emote": "💭"},
    "outro_bye":     {"clip": "446-pet.mp4", "label": "谢幕拜拜", "sticker": "89-bye.png",     "frames": 24, "fps": 12, "emote": "👋"},
}

FESTIVAL_PRESETS: dict[str, dict[str, Any]] = {
    "spring_festival": {"clip": "315-pet.mp4", "label": "春节快乐", "dates": ["01-28", "02-17"], "accent": "#D9381E", "badge": "🏮", "frames": 24, "fps": 12},
    "new_year":        {"clip": "362-pet.mp4", "label": "元旦新年", "dates": ["01-01", "01-03"], "accent": "#E09F3E", "badge": "🎉", "frames": 24, "fps": 12},
    "valentine":       {"clip": "304-pet.mp4", "label": "情人节",   "dates": ["02-14", "02-14"], "accent": "#E85D75", "badge": "💝", "frames": 24, "fps": 12},
    "mid_autumn":      {"clip": "292-pet.mp4", "label": "中秋赏月", "dates": ["09-15", "09-25"], "accent": "#E6A832", "badge": "🥮", "frames": 24, "fps": 12},
    "coder_1024":      {"clip": "301-pet.mp4", "label": "1024程序员节", "dates": ["10-24", "10-24"], "accent": "#2E7D6B", "badge": "💻", "frames": 24, "fps": 12},
    "halloween":       {"clip": "419-pet.mp4", "label": "万圣夜",   "dates": ["10-31", "11-01"], "accent": "#E87A24", "badge": "🎃", "frames": 24, "fps": 12},
    "christmas":       {"clip": "416-pet.mp4", "label": "圣诞快乐", "dates": ["12-24", "12-26"], "accent": "#C0392B", "badge": "🎄", "frames": 24, "fps": 12},
}

FRAME_SIZE = 240


def alpha_key_white_bg(bgr: np.ndarray) -> np.ndarray:
    """Remove exterior white background via edge flood-fill + anti-aliased boundary feather."""
    h, w = bgr.shape[:2]
    # Pad 2px pure white border so floodFill covers all edges continuously
    padded = cv2.copyMakeBorder(bgr, 2, 2, 2, 2, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    ph, pw = padded.shape[:2]
    hsv = cv2.cvtColor(padded, cv2.COLOR_BGR2HSV)
    # Candidate exterior background: near-white & low saturation
    is_white = ((padded[:, :, 0] >= 232) & (padded[:, :, 1] >= 232) & (padded[:, :, 2] >= 232) & (hsv[:, :, 1] <= 24)).astype(np.uint8) * 255

    # Connected components of white regions; keep only components touching the outer 2px border!
    num_labels, labels = cv2.connectedComponents(is_white, connectivity=4)
    bg_label = labels[0, 0]
    ext_bg = (labels == bg_label)[2:-2, 2:-2]

    # Distance from foreground for soft 1.5px anti-aliased edge
    fg_mask = (~ext_bg).astype(np.uint8)
    dist_bg = cv2.distanceTransform(ext_bg.astype(np.uint8), cv2.DIST_L2, 3)

    rgba = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGBA)
    alpha = np.where(fg_mask > 0, 255, 0).astype(np.float32)

    # Anti-alias & decontaminate 1.5px perimeter inside foreground touching exterior bg
    dilated_bg = cv2.dilate(ext_bg.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    edge_band = dilated_bg & (fg_mask > 0)
    luma = bgr.mean(axis=2).astype(np.float32)
    # Pixels on the outer rim that are very bright (>215) get smooth alpha falloff
    rim_alpha = np.clip((252.0 - luma) / 38.0, 0.0, 1.0) * 255.0
    alpha = np.where(edge_band & (luma > 212.0), np.minimum(alpha, rim_alpha), alpha)

    # Mild Gaussian smoothing on alpha only along edge band
    alpha_blur = cv2.GaussianBlur(alpha, (3, 3), 0.65)
    alpha = np.where(edge_band | (dist_bg < 1.2), alpha_blur, alpha)
    rgba[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)
    return rgba


def fit_rgba_square(rgba: np.ndarray, size: int = FRAME_SIZE) -> Image.Image:
    im = Image.fromarray(rgba, mode="RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    w, h = im.size
    pad = int(size * 0.06)
    avail = size - 2 * pad
    scale = min(avail / max(w, 1), avail / max(h, 1))
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(im, ((size - nw) // 2, size - pad - nh), im)
    return canvas


def extract_mp4_to_sheet(zf: zipfile.ZipFile, clip_name: str, out_png: Path, target_frames: int = 24) -> int:
    entry = f"kelaode-motion/assets/{clip_name}"
    data = zf.read(entry)
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tf:
        tf.write(data)
        tmp_mp4 = Path(tf.name)
    try:
        cap = cv2.VideoCapture(str(tmp_mp4))
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 120
        # Sample across the active middle of the 10s clip (frames 24..96) so each mood/festival shows its signature action!
        start_f = min(24, max(0, total // 5))
        end_f = min(total - 1, max(start_f + target_frames, int(total * 0.85)))
        indices = np.linspace(start_f, end_f, target_frames, dtype=int)
        frames: list[Image.Image] = []
        cur_idx = 0
        wanted = set(int(x) for x in indices)
        captured: dict[int, np.ndarray] = {}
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
        for idx in indices:
            bgr = captured.get(int(idx))
            if bgr is None and captured:
                bgr = next(iter(captured.values()))
            if bgr is not None:
                rgba = alpha_key_white_bg(bgr)
                frames.append(fit_rgba_square(rgba, FRAME_SIZE))
        if not frames:
            return 0
        sheet = Image.new("RGBA", (FRAME_SIZE * len(frames), FRAME_SIZE), (0, 0, 0, 0))
        for i, fr in enumerate(frames):
            sheet.paste(fr, (i * FRAME_SIZE, 0))
        out_png.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(out_png, optimize=True)
        return len(frames)
    finally:
        tmp_mp4.unlink(missing_ok=True)


def main() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    FEST_DIR.mkdir(parents=True, exist_ok=True)

    motion_zip = RAW_DIR / "kelaode-motion.zip"
    stickers_zip = RAW_DIR / "kelaode-stickers-001.zip"
    if not motion_zip.exists():
        raise FileNotFoundError(f"Missing {motion_zip}")

    presets_out: dict[str, Any] = {"frame_size": FRAME_SIZE, "moods": {}, "festivals": {}, "keyword_rules": []}
    preview_items: list[tuple[str, Image.Image]] = []

    with zipfile.ZipFile(motion_zip) as zf_m, zipfile.ZipFile(stickers_zip) as zf_s:
        for mood_id, spec in CORE_MOODS.items():
            sheet_path = SPRITES_DIR / f"{mood_id}.png"
            n_frames = extract_mp4_to_sheet(zf_m, spec["clip"], sheet_path, target_frames=spec["frames"])
            # Also save crisp static transparent sticker
            st_entry = f"kelaode-stickers-001/assets/{spec['sticker']}"
            if st_entry in zf_s.namelist():
                im_s = Image.open(io.BytesIO(zf_s.read(st_entry))).convert("RGBA")
                im_s.thumbnail((FRAME_SIZE, FRAME_SIZE), Image.Resampling.LANCZOS)
                im_s.save(SPRITES_DIR / f"{mood_id}_sticker.png", optimize=True)

            presets_out["moods"][mood_id] = {
                "sprite": f"sprites/{mood_id}.png",
                "sticker": f"sprites/{mood_id}_sticker.png",
                "frames": n_frames,
                "fps": spec["fps"],
                "label": spec["label"],
                "emote": spec["emote"],
            }
            if sheet_path.exists():
                sh = Image.open(sheet_path)
                mid = min(8, max(0, n_frames - 1)) * FRAME_SIZE
                preview_items.append((f"{mood_id} · {spec['label']}", sh.crop((mid, 0, mid + FRAME_SIZE, FRAME_SIZE))))
            print(f"[mascot] Built mood {mood_id}: {n_frames} frames")

        for fest_id, spec in FESTIVAL_PRESETS.items():
            sheet_path = FEST_DIR / f"{fest_id}.png"
            n_frames = extract_mp4_to_sheet(zf_m, spec["clip"], sheet_path, target_frames=spec["frames"])
            presets_out["festivals"][fest_id] = {
                "sprite": f"festivals/{fest_id}.png",
                "frames": n_frames,
                "fps": spec["fps"],
                "label": spec["label"],
                "dates": spec["dates"],
                "accent": spec["accent"],
                "badge": spec["badge"],
            }
            if sheet_path.exists():
                sh = Image.open(sheet_path)
                mid = min(10, max(0, n_frames - 1)) * FRAME_SIZE
                preview_items.append((f"{fest_id} · {spec['label']}", sh.crop((mid, 0, mid + FRAME_SIZE, FRAME_SIZE))))
            print(f"[mascot] Built festival {fest_id}: {n_frames} frames")

    presets_out["keyword_rules"] = [
        {"mood": "shock_gasp", "keywords": ["地震", "天塌", "收紧", "暴跌", "突发", "删库", "泄漏", "禁止", "蓄意", "封号"]},
        {"mood": "pout_angry", "keywords": ["涨价", "4倍", "四倍", "限额", "砍半", "翻倍计费", "Bug", "吐槽", "排队"]},
        {"mood": "happy_thumbs", "keywords": ["开源", "免费", "第一", "突破", "回归", "重置额度", "回退", "福利", "上线"]},
        {"mood": "study_book", "keywords": ["论文", "证明", "基准", "测试", "报告", "数据", "源码", "架构"]},
        {"mood": "think_point", "keywords": ["传闻", "灰度", "检测", "痕迹", "预测", "或将", "疑似", "前瞻"]},
        {"mood": "proud_smug", "keywords": ["Claude", "Anthropic", "Opus", "Sonnet", "大小姐"]},
    ]
    (ROOT / "presets.json").write_text(json.dumps(presets_out, ensure_ascii=False, indent=2), encoding="utf-8")
    build_preview_sheet(preview_items, ROOT / "mascot_preview_sheet.png")
    print("[mascot] Wrote presets.json and mascot_preview_sheet.png")


if __name__ == "__main__":
    main()
