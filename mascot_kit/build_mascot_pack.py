"""Build zero-wobble transparent sprite sheets (40 rich emotions + 15 statutory/traditional holidays) for Claude大小姐.

Reads `mascot_kit/raw/kelaode-motion.zip` (166 official animated clips), keys exterior white background,
computes ONE fixed union bounding box of Claude's main body across all frames per clip (zero wobble & uniform size!),
and packs 16-frame 200x200 RGBA sprite sheets + `presets.json` + `mascot_preview_sheet.png`.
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

FRAME_SIZE = 180
FRAMES_PER_CLIP = 12
DEFAULT_FPS = 9

# 64 Distinct Core Broadcast Emotions & Actions (喜/怒/哀/乐/惊/思/祝福/吃喝/日常全覆盖)
CORE_MOODS: dict[str, dict[str, Any]] = {
    # 1. 开场 / 待机 / 礼仪
    "wave_hi":               {"clip": "393-pet.mp4", "label": "元气挥手", "emote": "👋"},
    "idle_tea":              {"clip": "344-pet.mp4", "label": "待机呼吸", "emote": "☕"},
    "talk_nod":              {"clip": "426-pet.mp4", "label": "轻快记录", "emote": "✨"},
    "outro_bye":             {"clip": "446-pet.mp4", "label": "谢幕行礼", "emote": "👋"},
    # 2. 喜悦 / 祝福 / 庆祝 / 得意
    "ecstatic_open_source":  {"clip": "338-pet.mp4", "label": "欣喜若狂", "emote": "🎉"},
    "excited_hype":          {"clip": "340-pet.mp4", "label": "亢奋嗨翻", "emote": "🔥"},
    "happy_thumbs":          {"clip": "450-pet.mp4", "label": "开心跃动", "emote": "🌟"},
    "happy_dance":           {"clip": "438-pet.mp4", "label": "激动热舞", "emote": "🎶"},
    "happy_swing":           {"clip": "455-pet.mp4", "label": "轻快摇摆", "emote": "💃"},
    "happy_giggle":          {"clip": "394-pet.mp4", "label": "乐开花笑", "emote": "😆"},
    "magic_wow":             {"clip": "303-pet.mp4", "label": "惊艳生花", "emote": "🌸"},
    "blessing_lantern":      {"clip": "386-pet.mp4", "label": "放灯祝福", "emote": "🏮"},
    "wish_river_lamp":       {"clip": "387-pet.mp4", "label": "河灯祈愿", "emote": "🕯️"},
    "bloom_blessing":        {"clip": "408-pet.mp4", "label": "花开祝福", "emote": "💐"},
    "proud_smug":            {"clip": "432-pet.mp4", "label": "优雅得意", "emote": "💫"},
    "rich_money":            {"clip": "300-pet.mp4", "label": "福利满溢", "emote": "🪙"},
    "money_jingling":        {"clip": "299-pet.mp4", "label": "金袋叮当", "emote": "💰"},
    "celebrate_violin":      {"clip": "442-pet.mp4", "label": "小提琴奏", "emote": "🎻"},
    "celebrate_juggle":      {"clip": "290-pet.mp4", "label": "三球抛接", "emote": "🤹"},
    "music_box":             {"clip": "347-pet.mp4", "label": "手摇八音", "emote": "🎵"},
    "hum_song":              {"clip": "443-pet.mp4", "label": "悠闲哼歌", "emote": "🎤"},
    "magic_dove":            {"clip": "310-pet.mp4", "label": "魔法变鸽", "emote": "🕊️"},
    "card_magic":            {"clip": "349-pet.mp4", "label": "扑克魔术", "emote": "🃏"},
    "share_choco":           {"clip": "304-pet.mp4", "label": "分享甜蜜", "emote": "🍫"},
    "gift_unbox":            {"clip": "362-pet.mp4", "label": "拆礼惊喜", "emote": "🎁"},
    "stretch_joy":           {"clip": "454-pet.mp4", "label": "舒展开心", "emote": "🌈"},
    # 3. 愤怒 / 吐槽 / 抗议
    "angry_furious":         {"clip": "452-pet.mp4", "label": "气急败坏", "emote": "💢"},
    "pout_angry":            {"clip": "448-pet.mp4", "label": "傲娇生气", "emote": "😤"},
    "cheek_puff":            {"clip": "345-pet.mp4", "label": "憋气鼓腮", "emote": "😠"},
    "desk_tap":              {"clip": "436-pet.mp4", "label": "敲桌抗议", "emote": "✊"},
    "flick_forehead":        {"clip": "343-pet.mp4", "label": "无奈弹额", "emote": "🤦"},
    "wind_messy":            {"clip": "413-pet.mp4", "label": "凌乱炸毛", "emote": "🌪️"},
    # 4. 悲伤 / 难过 / 委屈 / 破防
    "sad_sigh":              {"clip": "334-pet.mp4", "label": "难过叹气", "emote": "💧"},
    "sad_broke":             {"clip": "296-pet.mp4", "label": "伤心破防", "emote": "💸"},
    "money_empty":           {"clip": "298-pet.mp4", "label": "钱包空空", "emote": "🥺"},
    "sad_frown":             {"clip": "297-pet.mp4", "label": "发愁皱眉", "emote": "😟"},
    "sad_rub_eyes":          {"clip": "373-pet.mp4", "label": "委屈揉眼", "emote": "😢"},
    "sad_bite_nail":         {"clip": "329-pet.mp4", "label": "焦虑担忧", "emote": "😰"},
    "sad_rain":              {"clip": "371-pet.mp4", "label": "雨中伤感", "emote": "🌧️"},
    "sad_leaves":            {"clip": "411-pet.mp4", "label": "落叶萧瑟", "emote": "🍂"},
    "sad_cold":              {"clip": "377-pet.mp4", "label": "孤单取暖", "emote": "❄️"},
    # 5. 惊讶 / 害羞 / 互动
    "shock_gasp":            {"clip": "453-pet.mp4", "label": "震惊吃惊", "emote": "❗"},
    "shy_surprised":         {"clip": "449-pet.mp4", "label": "害羞惊讶", "emote": "😳"},
    "snacking_caught":       {"clip": "433-pet.mp4", "label": "摸鱼被抓", "emote": "🍪"},
    "book_spirit":           {"clip": "430-pet.mp4", "label": "书灵现世", "emote": "✨"},
    # 6. 研读 / 工作 / 思考 / 吃喝日常
    "study_book":            {"clip": "337-pet.mp4", "label": "认真研读", "emote": "📖"},
    "coding_work":           {"clip": "301-pet.mp4", "label": "专注编程", "emote": "💻"},
    "eat_token":             {"clip": "312-pet.mp4", "label": "狂吃Token", "emote": "🍽️"},
    "think_point":           {"clip": "336-pet.mp4", "label": "思考冒泡", "emote": "💭"},
    "deep_think":            {"clip": "447-pet.mp4", "label": "深度思考", "emote": "🧠"},
    "chat_ramble":           {"clip": "397-pet.mp4", "label": "碎碎念说", "emote": "💬"},
    "look_around":           {"clip": "429-pet.mp4", "label": "东张西望", "emote": "👀"},
    "play_bubbles":          {"clip": "440-pet.mp4", "label": "吹泡泡秀", "emote": "🫧"},
    "play_rubik":            {"clip": "434-pet.mp4", "label": "专心魔方", "emote": "🧩"},
    "pet_cat":               {"clip": "385-pet.mp4", "label": "摸猫解压", "emote": "🐱"},
    "zen_muyu":              {"clip": "390-pet.mp4", "label": "敲木鱼禅", "emote": "🪵"},
    "abacus_calc":           {"clip": "364-pet.mp4", "label": "打算盘账", "emote": "🧮"},
    "spin_pen":              {"clip": "425-pet.mp4", "label": "转笔思索", "emote": "🖊️"},
    "drink_cocoa":           {"clip": "302-pet.mp4", "label": "手冲可可", "emote": "☕"},
    "eat_mooncake":          {"clip": "292-pet.mp4", "label": "赏月吃饼", "emote": "🥮"},
    "eat_dumpling":          {"clip": "369-pet.mp4", "label": "包吃饺子", "emote": "🥟"},
    "hotpot_feast":          {"clip": "392-pet.mp4", "label": "开心涮锅", "emote": "🍲"},
    "sleepy_tired":          {"clip": "441-pet.mp4", "label": "困倦哈欠", "emote": "🥱"},
    "doze_wake":             {"clip": "444-pet.mp4", "label": "惊醒抬头", "emote": "⚡"},
    "nap_sleep":             {"clip": "435-pet.mp4", "label": "小憩沉眠", "emote": "💤"},
}

# 20 Complete Holidays & Seasonal Festivals (All 7 Statutory Holidays + 13 Traditional/Seasonal)
FESTIVAL_PRESETS: dict[str, dict[str, Any]] = {
    # 7 Statutory Holidays (国家法定节假日)
    "new_year":         {"clip": "362-pet.mp4", "label": "元旦",        "statutory": True,  "dates": ["01-01", "01-03"], "accent": "#E09F3E", "badge": "🎉"},
    "spring_festival":  {"clip": "315-pet.mp4", "label": "春节",        "statutory": True,  "dates": ["01-28", "02-17"], "accent": "#D9381E", "badge": "🏮"},
    "qingming":         {"clip": "323-pet.mp4", "label": "清明节",      "statutory": True,  "dates": ["04-04", "04-06"], "accent": "#3E6B5C", "badge": "🌿"},
    "labor_day":        {"clip": "335-pet.mp4", "label": "劳动节",      "statutory": True,  "dates": ["05-01", "05-05"], "accent": "#CD5632", "badge": "🛠️"},
    "dragon_boat":      {"clip": "318-pet.mp4", "label": "端午节",      "statutory": True,  "dates": ["05-28", "06-18"], "accent": "#2E7D5B", "badge": "🎋"},
    "mid_autumn":       {"clip": "292-pet.mp4", "label": "中秋吃月饼",  "statutory": True,  "dates": ["09-12", "09-28"], "accent": "#E6A832", "badge": "🥮"},
    "national_day":     {"clip": "406-pet.mp4", "label": "国庆舞狮",    "statutory": True,  "dates": ["10-01", "10-07"], "accent": "#C8281D", "badge": "🎆"},
    # 13 Traditional / Cultural / Seasonal Holidays (含冬至吃饺子、元宵吃汤圆、小年糖葫芦等)
    "winter_solstice":  {"clip": "369-pet.mp4", "label": "冬至吃饺子",  "statutory": False, "dates": ["12-20", "12-23"], "accent": "#C85535", "badge": "🥟"},
    "lantern_festival": {"clip": "317-pet.mp4", "label": "元宵吃汤圆",  "statutory": False, "dates": ["02-11", "02-24"], "accent": "#E06D38", "badge": "🏮"},
    "little_new_year":  {"clip": "319-pet.mp4", "label": "小年糖葫芦",  "statutory": False, "dates": ["01-20", "01-27"], "accent": "#D94426", "badge": "🍡"},
    "laba":             {"clip": "320-pet.mp4", "label": "腊八喝粥",    "statutory": False, "dates": ["01-07", "01-18"], "accent": "#9C5B33", "badge": "🥣"},
    "valentine":        {"clip": "304-pet.mp4", "label": "情人节",      "statutory": False, "dates": ["02-14", "02-14"], "accent": "#E85D75", "badge": "💝"},
    "qixi":             {"clip": "399-pet.mp4", "label": "七夕乞巧",    "statutory": False, "dates": ["08-10", "08-29"], "accent": "#D9668A", "badge": "✨"},
    "chongyang":        {"clip": "322-pet.mp4", "label": "重阳登高",    "statutory": False, "dates": ["10-11", "10-29"], "accent": "#D98A2B", "badge": "🌼"},
    "coder_1024":       {"clip": "301-pet.mp4", "label": "1024程序员节","statutory": False, "dates": ["10-24", "10-24"], "accent": "#2E7D6B", "badge": "💻"},
    "halloween":        {"clip": "419-pet.mp4", "label": "万圣南瓜灯",  "statutory": False, "dates": ["10-31", "11-01"], "accent": "#E87A24", "badge": "🎃"},
    "christmas":        {"clip": "416-pet.mp4", "label": "圣诞节",      "statutory": False, "dates": ["12-24", "12-26"], "accent": "#C0392B", "badge": "🎄"},
    "spring_outing":    {"clip": "388-pet.mp4", "label": "春分放风筝",  "statutory": False, "dates": ["03-19", "03-23"], "accent": "#5A9E6F", "badge": "🪁"},
    "summer_solstice":  {"clip": "321-pet.mp4", "label": "夏至吃西瓜",  "statutory": False, "dates": ["06-20", "06-23"], "accent": "#E05A47", "badge": "🍉"},
    "autumn_feast":     {"clip": "314-pet.mp4", "label": "金秋大闸蟹",  "statutory": False, "dates": ["09-29", "09-30"], "accent": "#C96A2B", "badge": "🦀"},
}

KEYWORD_RULES: list[dict[str, Any]] = [
    {"mood": "ecstatic_open_source", "keywords": ["开源", "Apache", "MIT 协议", "开放权重", "open weights", "彻底免费", "全量开放"]},
    {"mood": "angry_furious",        "keywords": ["气急败坏", "暴怒", "封号", "删库", "蓄意", "恶意", "宕机", "4倍", "四倍", "4.0x", "翻倍扣费"]},
    {"mood": "sad_broke",            "keywords": ["涨价", "加价", "收费", "太贵", "烧钱", "分文不剩", "砍半", "缩水"]},
    {"mood": "sad_sigh",             "keywords": ["停服", "下线", "关闭", "终止", "延期", "遗憾", "失望", "难过", "伤心", "翻车"]},
    {"mood": "sad_frown",            "keywords": ["限额", "排队", "降速", "收紧", "门槛"]},
    {"mood": "shock_gasp",           "keywords": ["突发", "震惊", "天塌", "地震", "暴跌", "泄漏", "紧急", "首字", "277ms", "不可思议"]},
    {"mood": "excited_hype",         "keywords": ["榜首", "第一", "登顶", "遥遥领先", "刷新纪录", "提速", "大幅提升", "暴涨", "炸裂", "3.7倍", "71.8%"]},
    {"mood": "abacus_calc",          "keywords": ["成本", "定价", "计费", "倍率", "预算", "财报", "营收"]},
    {"mood": "rich_money",           "keywords": ["免费", "降价", "白嫖", "融资", "百亿", "补贴", "优惠", "福利"]},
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


def _get_font(size: int = 13):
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
    boxes: list[tuple[int, int, int, int]] = []
    h0, w0 = rgba_frames[0].shape[:2]
    for arr in rgba_frames:
        mask = (arr[:, :, 3] > 64).astype(np.uint8)
        n_lbl, lbls, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
        if n_lbl > 1:
            areas = stats[1:, cv2.CC_STAT_AREA]
            main_id = int(np.argmax(areas)) + 1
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
    dy = size - pad - nh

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
        # Strictly center window (24%..78%) so expressive peak pose stays active across all frames!
        start_f = min(30, max(0, int(total * 0.24)))
        end_f = min(total - 1, max(start_f + target_frames, int(total * 0.78)))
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
        sheet_q = sheet.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert("RGBA")
        out_png.parent.mkdir(parents=True, exist_ok=True)
        sheet_q.save(out_png, optimize=True)
        return len(frames)
    finally:
        tmp_mp4.unlink(missing_ok=True)


def build_preview_sheet(mood_thumbs: list[tuple[str, Image.Image]], out_path: Path) -> None:
    cols = 5
    rows = (len(mood_thumbs) + cols - 1) // cols
    cell_w, cell_h = 232, 244
    canvas = Image.new("RGB", (cols * cell_w, rows * cell_h), (236, 227, 209))
    draw = ImageDraw.Draw(canvas)
    font = _get_font(13)
    for i, (label, thumb) in enumerate(mood_thumbs):
        r, c = divmod(i, cols)
        x0, y0 = c * cell_w, r * cell_h
        draw.rounded_rectangle(
            [x0 + 6, y0 + 6, x0 + cell_w - 6, y0 + cell_h - 6],
            radius=16, fill=(250, 248, 243), outline=(218, 208, 192), width=2,
        )
        canvas.paste(thumb, (x0 + 16, y0 + 8), thumb)
        draw.text((x0 + 12, y0 + cell_h - 30), label, fill=(43, 38, 35), font=font)
    canvas.save(out_path, quality=92)


def main() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    FEST_DIR.mkdir(parents=True, exist_ok=True)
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
                mid = min(6, max(0, n_frames - 1)) * FRAME_SIZE
                preview_items.append((f"{mood_id} · {spec['label']}", sh.crop((mid, 0, mid + FRAME_SIZE, FRAME_SIZE))))
            print(f"[mascot] Built mood {mood_id}: {n_frames}f ({sheet_path.stat().st_size // 1024} KB)")

        for fest_id, spec in FESTIVAL_PRESETS.items():
            sheet_path = FEST_DIR / f"{fest_id}.png"
            n_frames = extract_mp4_to_sheet(zf_m, spec["clip"], sheet_path, target_frames=FRAMES_PER_CLIP)
            presets_out["festivals"][fest_id] = {
                "sprite": f"festivals/{fest_id}.png",
                "frames": n_frames,
                "fps": DEFAULT_FPS,
                "label": spec["label"],
                "statutory": bool(spec.get("statutory")),
                "dates": spec["dates"],
                "accent": spec["accent"],
                "badge": spec["badge"],
                "clip": spec["clip"],
            }
            if sheet_path.exists():
                sh = Image.open(sheet_path)
                mid = min(7, max(0, n_frames - 1)) * FRAME_SIZE
                preview_items.append((f"{fest_id} · {spec['label']}", sh.crop((mid, 0, mid + FRAME_SIZE, FRAME_SIZE))))
            print(f"[mascot] Built festival {fest_id}: {n_frames}f ({sheet_path.stat().st_size // 1024} KB)")

    (ROOT / "presets.json").write_text(json.dumps(presets_out, ensure_ascii=False, indent=2), encoding="utf-8")
    build_preview_sheet(preview_items, ROOT / "mascot_preview_sheet.png")
    print(f"[mascot] Built {len(CORE_MOODS)} moods + {len(FESTIVAL_PRESETS)} holidays cleanly!")


if __name__ == "__main__":
    main()
