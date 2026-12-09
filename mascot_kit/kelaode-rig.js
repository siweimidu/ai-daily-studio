/**
 * Claude大小姐 Deterministic Zero-Wobble Mascot Rig (kelaode-rig.js)
 *
 * Designed strictly for rock-solid broadcast stability + rich per-cue expression reactions:
 *   - Fixed floor-anchored sprite-sheet playback (NO artificial sinusoidal swaying/bouncing/tilting!)
 *   - Seamless ping-pong frame indexing (zero end-of-loop snap!)
 *   - 25 core expressions & actions + 7 holiday presets + automatic per-cue mood reaction badges
 */
(function (global) {
  "use strict";

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(edge1 - edge0, 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Critically-damped smooth curve (NO overshoot wobble!)
  function criticallyDamped01(tSec, tau = 0.18) {
    if (tSec <= 0) return 0;
    const x = tSec / Math.max(tau, 0.02);
    return 1 - Math.exp(-x) * (1 + x);
  }

  const FESTIVAL_SVG = {
    spring_festival: `<g transform="translate(156,12)"><line x1="18" y1="0" x2="18" y2="9" stroke="#A66B20" stroke-width="2"/><ellipse cx="18" cy="24" rx="12" ry="14" fill="#E03B24"/><path d="M11 13 Q18 24 11 35 M25 13 Q18 24 25 35" stroke="#F8C652" stroke-width="1.4" fill="none"/><rect x="12" y="9" width="12" height="4" rx="2" fill="#F8C652"/><rect x="13" y="37" width="10" height="4" rx="2" fill="#F8C652"/></g>`,
    new_year: `<g transform="translate(154,12)"><polygon points="20,2 24,13 35,13 26,20 29,31 20,24 11,31 14,20 5,13 16,13" fill="#F4B942" stroke="#D97757" stroke-width="1.5"/></g>`,
    qingming: `<g transform="translate(154,14)"><path d="M20 6 C11 12 10 24 20 34 C30 24 29 12 20 6 Z" fill="#4E8A6E" stroke="#2D5744" stroke-width="1.4"/><path d="M20 11 V33" stroke="#E8F5EC" stroke-width="1.5"/></g>`,
    labor_day: `<g transform="translate(148,14)"><rect x="0" y="2" width="44" height="22" rx="7" fill="#CD5632" stroke="#FFF" stroke-width="1.4"/><text x="22" y="17" text-anchor="middle" font-size="11" font-weight="800" fill="#FFF">5·1</text></g>`,
    dragon_boat: `<g transform="translate(152,14)"><polygon points="20,4 6,30 34,30" fill="#3E825E" stroke="#235239" stroke-width="1.5"/><path d="M11 22 L29 14" stroke="#F4D37A" stroke-width="2"/></g>`,
    mid_autumn: `<g transform="translate(152,12)"><circle cx="20" cy="20" r="14" fill="#F9D56E" opacity="0.95"/><circle cx="26" cy="16" r="10" fill="#ECE3D1"/></g>`,
    national_day: `<g transform="translate(152,12)"><rect x="4" y="6" width="32" height="22" rx="4" fill="#D92B1E" stroke="#F8C652" stroke-width="1.5"/><polygon points="15,12 16.5,16 20.5,16 17.3,18.5 18.5,22.5 15,20 11.5,22.5 12.7,18.5 9.5,16 13.5,16" fill="#F8C652"/></g>`,
    lantern_festival: `<g transform="translate(154,12)"><circle cx="20" cy="20" r="13" fill="#FFF5DF" stroke="#CD5632" stroke-width="2"/></g>`,
    valentine: `<g transform="translate(154,14)"><path d="M20 32 C9 24 4 17 4 11 C4 6 8 3 13 3 C16 3 19 6 20 8 C21 6 24 3 27 3 C32 3 36 6 36 11 C36 17 31 24 20 32 Z" fill="#E85D75" stroke="#FFF" stroke-width="1.6"/></g>`,
    qixi: `<g transform="translate(152,12)"><path d="M12 22 C8 14 14 8 20 14 C26 8 32 14 28 22 L20 31 Z" fill="#E8759C" stroke="#FFF" stroke-width="1.4"/></g>`,
    chongyang: `<g transform="translate(154,12)"><circle cx="20" cy="20" r="12" fill="#F2AE38" stroke="#FFF" stroke-width="1.5"/><circle cx="20" cy="20" r="4" fill="#CD5632"/></g>`,
    coder_1024: `<g transform="translate(138,14)"><rect x="0" y="4" width="52" height="22" rx="7" fill="#2B2623" stroke="#D97757" stroke-width="1.5"/><text x="26" y="19" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#F9D56E">1024</text></g>`,
    halloween: `<g transform="translate(152,14)"><ellipse cx="20" cy="22" rx="14" ry="11" fill="#E87A24" stroke="#8A3E0A" stroke-width="1.5"/><rect x="17" y="6" width="6" height="6" rx="2" fill="#4A7C59"/></g>`,
    christmas: `<g transform="translate(150,12)"><polygon points="22,4 9,21 35,21" fill="#2E7D5B"/><polygon points="22,12 6,31 38,31" fill="#24684B"/><rect x="18" y="31" width="8" height="6" rx="1" fill="#8D5524"/><circle cx="22" cy="4" r="3" fill="#F8C652"/></g>`,
    laba: `<g transform="translate(152,14)"><ellipse cx="20" cy="24" rx="14" ry="8" fill="#8D5524" stroke="#F8C652" stroke-width="1.5"/></g>`,
    winter_solstice: `<g transform="translate(150,14)"><path d="M6 26 Q20 6 34 26 Q20 33 6 26 Z" fill="#FFF7E6" stroke="#C85535" stroke-width="1.6"/></g>`,
    little_new_year: `<g transform="translate(154,10)"><line x1="20" y1="6" x2="20" y2="38" stroke="#A66B20" stroke-width="2"/><circle cx="20" cy="12" r="5" fill="#D9381E"/><circle cx="20" cy="22" r="5" fill="#D9381E"/><circle cx="20" cy="31" r="4.5" fill="#E85D75"/></g>`,
    spring_outing: `<g transform="translate(152,12)"><polygon points="20,4 33,18 20,32 7,18" fill="#5A9E6F" stroke="#FFF" stroke-width="1.4"/></g>`,
    summer_solstice: `<g transform="translate(150,14)"><path d="M6 22 A14 14 0 0 0 34 22 Z" fill="#E05A47" stroke="#2E7D5B" stroke-width="3"/></g>`,
    autumn_feast: `<g transform="translate(150,14)"><ellipse cx="20" cy="22" rx="12" ry="8" fill="#C96A2B" stroke="#7B3E16" stroke-width="1.4"/></g>`,
  };

  const EXPRESSIVE_REACTIONS = new Set([
    "ecstatic_open_source", "excited_hype", "happy_dance", "happy_swing", "happy_giggle",
    "magic_wow", "blessing_lantern", "wish_river_lamp", "bloom_blessing", "rich_money",
    "money_jingling", "celebrate_violin", "celebrate_juggle", "music_box", "hum_song",
    "magic_dove", "card_magic", "share_choco", "gift_unbox", "stretch_joy",
    "play_bubbles", "play_rubik", "pet_cat", "zen_muyu", "abacus_calc", "angry_furious",
    "pout_angry", "cheek_puff", "desk_tap", "flick_forehead", "wind_messy",
    "sad_sigh", "sad_broke", "money_empty", "sad_frown", "sad_rub_eyes", "sad_bite_nail",
    "sad_rain", "sad_leaves", "sad_cold", "shock_gasp", "shy_surprised", "snacking_caught",
    "book_spirit", "eat_token", "coding_work", "eat_mooncake", "eat_dumpling", "hotpot_feast",
    "sip_coffee", "read_book", "stomp_angry", "thumbs_up", "thumbs_approved",
    "smug_proud", "spill_tea_shock", "panic_doomed", "sob_cry", "chin_think",
  ]);

  class KelaodeMascotRig {
    constructor(containerEl, options) {
      this.el = containerEl;
      this.opts = Object.assign({
        basePath: "../mascot_kit",
        presets: null,
        festival: null,
        dateStr: "",
        size: 204,
        inlineAssets: null,
      }, options || {});

      this.frameSize = (this.opts.presets && this.opts.presets.frame_size) || 200;
      this.currentMood = "idle_tea";
      this.moodChangedAtMs = 0;
      this._buildDOM();
    }

    _resolveAsset(relPath) {
      if (this.opts.inlineAssets && this.opts.inlineAssets[relPath]) {
        return this.opts.inlineAssets[relPath];
      }
      return this.opts.basePath.replace(/\/$/, "") + "/" + relPath;
    }

    _resolveFestival(dateStr) {
      const f = this.opts.festival;
      if (f && f !== "auto") return f;
      if (!f || !dateStr || !this.opts.presets || !this.opts.presets.festivals) return null;
      const mmdd = String(dateStr).slice(5, 10);
      for (const [fid, spec] of Object.entries(this.opts.presets.festivals)) {
        if (spec.dates && spec.dates.length === 2) {
          if (mmdd >= spec.dates[0] && mmdd <= spec.dates[1]) return fid;
        }
      }
      return null;
    }

    _buildDOM() {
      const fs = this.frameSize;
      this.el.innerHTML = "";
      this.el.style.position = "absolute";
      this.el.style.inset = "auto";
      this.el.style.top = "auto";
      this.el.style.left = "auto";
      this.el.style.width = `${fs}px`;
      this.el.style.height = `${fs}px`;
      this.el.style.pointerEvents = "none";
      this.el.style.zIndex = "42";
      this.el.style.transformOrigin = "100% 100%";

      // Subtle grounded contact shadow (static anchor)
      this.shadowEl = document.createElement("div");
      this.shadowEl.style.cssText =
        "position:absolute;left:50%;bottom:4px;width:118px;height:16px;transform:translateX(-50%);" +
        "border-radius:999px;background:radial-gradient(ellipse, rgba(48,38,28,0.16) 0%, rgba(48,38,28,0.05) 55%, transparent 80%);";
      this.el.appendChild(this.shadowEl);

      this.stageEl = document.createElement("div");
      this.stageEl.style.cssText = `position:relative;width:${fs}px;height:${fs}px;overflow:visible;`;
      this.el.appendChild(this.stageEl);

      this.spriteBox = document.createElement("div");
      this.spriteBox.style.cssText = "position:absolute;inset:0;overflow:hidden;";
      this.stageEl.appendChild(this.spriteBox);

      this.spriteImg = document.createElement("img");
      this.spriteImg.alt = "Claude大小姐";
      this.spriteImg.style.cssText =
        `position:absolute;left:0;top:0;height:${fs}px;width:auto;max-width:none;` +
        "image-rendering:auto;filter:drop-shadow(0 6px 12px rgba(48,36,24,0.12));";
      this.spriteBox.appendChild(this.spriteImg);

      // Holiday prop overlay
      this.overlaySvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      this.overlaySvg.setAttribute("viewBox", `0 0 ${fs} ${fs}`);
      this.overlaySvg.style.cssText =
        `position:absolute;inset:0;width:${fs}px;height:${fs}px;overflow:visible;pointer-events:none;`;
      this.stageEl.appendChild(this.overlaySvg);

      // Compact liquid-glass reaction tag when shifting strong emotions (zero clutter)
      this.emotePill = document.createElement("div");
      this.emotePill.style.cssText =
        "position:absolute;top:-6px;left:12px;padding:4px 11px;border-radius:999px;" +
        "background:rgba(255,253,249,0.92);border:1px solid rgba(255,255,255,0.98);" +
        "box-shadow:0 4px 14px rgba(40,30,20,0.12);" +
        "font-family:'MiSans','PingFang SC','Microsoft YaHei',sans-serif;font-size:13px;font-weight:700;color:#C85032;" +
        "white-space:nowrap;opacity:0;";
      this.stageEl.appendChild(this.emotePill);

      this.byeBubble = document.createElement("div");
      this.byeBubble.style.cssText =
        "position:absolute;top:-12px;left:-38px;padding:6px 14px;border-radius:14px;" +
        "background:rgba(255,253,249,0.92);border:1px solid rgba(255,255,255,0.98);" +
        "box-shadow:0 6px 18px rgba(48,38,28,0.14);" +
        "font-family:'MiSans','PingFang SC','Microsoft YaHei',sans-serif;font-size:14px;font-weight:700;color:#C85032;" +
        "white-space:nowrap;opacity:0;";
      this.byeBubble.textContent = "明天见呀~";
      this.stageEl.appendChild(this.byeBubble);
    }

    render(tMs, state) {
      const s = state || {};
      const presets = this.opts.presets || { moods: {}, festivals: {}, frame_size: 220 };
      const fs = presets.frame_size || this.frameSize || 220;
      const sceneType = s.sceneType || "news";
      if (s.festival !== undefined) this.opts.festival = s.festival;
      const festId = this._resolveFestival(s.dateStr || this.opts.dateStr);

      const isFinalScene = sceneType === "outro" || sceneType === "leaderboard";
      const useFest = festId && (sceneType === "intro" || isFinalScene || s.useFestivalSprite);
      const moodId = s.mood || (isFinalScene ? "outro_bye" : "idle_tea");

      if (moodId !== this.currentMood) {
        this.currentMood = moodId;
        this.moodChangedAtMs = tMs;
      }

      const spec = (useFest && presets.festivals[festId])
        ? presets.festivals[festId]
        : (presets.moods[moodId] || presets.moods.talk_nod || presets.moods.idle_tea || { sprite: "sprites/idle_tea.png", frames: 20, fps: 10, label: "待机", emote: "✨" });

      const srcUrl = this._resolveAsset(spec.sprite);
      if (this.spriteImg.getAttribute("data-src") !== srcUrl) {
        this.spriteImg.setAttribute("data-src", srcUrl);
        this.spriteImg.src = srcUrl;
      }

      // Ping-pong seamless sprite frame indexing (eliminates end-of-loop snap/jerk!)
      const fps = spec.fps || 10;
      const totalFrames = Math.max(1, spec.frames || 20);
      let frameIdx = 0;
      if (totalFrames > 1) {
        const period = totalFrames * 2 - 2;
        const step = Math.floor((tMs / 1000) * fps) % period;
        frameIdx = step < totalFrames ? step : period - step;
      }
      this.spriteImg.style.transform = `translate3d(${-frameIdx * fs}px, 0, 0)`;

      // Critically-damped settle ONLY on mood switch (ZERO artificial rocking/bouncing/tilting!)
      const switchAge = (tMs - this.moodChangedAtMs) / 1000;
      const settle = switchAge < 0.45 ? (0.985 + 0.015 * criticallyDamped01(switchAge, 0.07)) : 1.0;

      // Anchor rigidly in 1:1 bottom-right safe corner above 56px bottom bar
      let targetRight = 16;
      let targetBottom = 58;
      let targetScale = (this.opts.size / fs) * 0.96;
      let targetOpacity = 1.0;

      if (sceneType === "intro") {
        targetOpacity = smoothstep(380, 950, tMs) * 0.98;
        targetScale = (this.opts.size / fs) * 0.88;
        this.byeBubble.style.opacity = "0";
      } else if (isFinalScene) {
        const elapsed = (s.sceneElapsedMs != null ? s.sceneElapsedMs : 0) / 1000;
        const move = criticallyDamped01(elapsed, 0.22);
        targetRight = 16 + move * 42;
        targetBottom = 60 + move * 42;
        targetScale = (this.opts.size / fs) * (0.96 + move * 0.16);
        const showBye = moodId === "outro_bye" ? smoothstep(0.25, 0.65, elapsed) : 0;
        this.byeBubble.style.opacity = String(showBye.toFixed(3));
      } else {
        this.byeBubble.style.opacity = "0";
        if (s.popupActive) {
          targetRight = 10;
          targetBottom = 56;
          targetScale = (this.opts.size / fs) * 0.86;
        }
      }

      this.el.style.right = `${targetRight.toFixed(1)}px`;
      this.el.style.bottom = `${targetBottom.toFixed(1)}px`;
      this.el.style.opacity = String(targetOpacity.toFixed(3));
      const finalScale = targetScale * settle;
      // Static grounded transform (rotate=0deg, translateY=0px!)
      this.el.style.transform = `translate3d(0, 0, 0) scale(${finalScale.toFixed(4)})`;

      // Show clean reaction pill briefly when entering an expressive mood
      if (!isFinalScene && EXPRESSIVE_REACTIONS.has(moodId) && switchAge >= 0 && switchAge < 1.8) {
        const pOp = smoothstep(0, 0.18, switchAge) * (1 - smoothstep(1.35, 1.8, switchAge));
        this.emotePill.textContent = `${spec.emote || ""} ${spec.label || ""}`.trim();
        this.emotePill.style.opacity = pOp.toFixed(3);
      } else {
        this.emotePill.style.opacity = "0";
      }

      let svgContent = "";
      if (festId && FESTIVAL_SVG[festId]) {
        svgContent = FESTIVAL_SVG[festId];
      }
      if (this.overlaySvg.getAttribute("data-key") !== svgContent) {
        this.overlaySvg.setAttribute("data-key", svgContent);
        this.overlaySvg.innerHTML = svgContent;
      }
    }
  }

  global.KelaodeMascotRig = KelaodeMascotRig;
})(typeof window !== "undefined" ? window : globalThis);
