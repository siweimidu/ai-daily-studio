/**
 * Claude大小姐 Deterministic Animated Mascot Rig (kelaode-rig.js)
 *
 * Works identically in 60fps live preview AND deterministic frame-by-frame Chromium seek(ms).
 * Supports:
 *   - 9 core broadcast moods (sprite-sheet playback + spring transition + breathing + talk bounce)
 *   - 7 prefabricated festival presets (auto-matched by MM-DD date or explicit festival override)
 *   - Automatic popup collision avoidance (slides & scales gently into bottom-right safe corner)
 *   - Center-stage Outro Goodbye Choreography (glides to center-right, 1.38x scale, sparkles & hearts)
 *   - Floating vector SVG micro-emotes & holiday overlays (lantern, snow, moon, heart, 1024, confetti)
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

  // Analytical damped spring (zeta < 1 underdamped silky bounce)
  function spring01(tSec, omega = 13.5, zeta = 0.68) {
    if (tSec <= 0) return 0;
    const wd = omega * Math.sqrt(Math.max(1e-4, 1 - zeta * zeta));
    const decay = Math.exp(-zeta * omega * tSec);
    return 1 - decay * (Math.cos(wd * tSec) + (zeta * omega / wd) * Math.sin(wd * tSec));
  }

  const FESTIVAL_SVG = {
    spring_festival: `<g transform="translate(185,18)"><line x1="20" y1="0" x2="20" y2="10" stroke="#A66B20" stroke-width="2"/><ellipse cx="20" cy="26" rx="14" ry="16" fill="#E03B24"/><path d="M12 14 Q20 26 12 38 M28 14 Q20 26 28 38" stroke="#F8C652" stroke-width="1.4" fill="none"/><rect x="13" y="10" width="14" height="4" rx="2" fill="#F8C652"/><rect x="14" y="40" width="12" height="4" rx="2" fill="#F8C652"/><line x1="20" y1="44" x2="20" y2="54" stroke="#F8C652" stroke-width="2"/></g>`,
    new_year: `<g transform="translate(182,16)"><polygon points="22,2 26,14 38,14 28,22 32,34 22,27 12,34 16,22 6,14 18,14" fill="#F4B942" stroke="#D97757" stroke-width="1.5"/><circle cx="8" cy="36" r="3" fill="#B83B28"/><circle cx="38" cy="32" r="2.5" fill="#D97757"/></g>`,
    valentine: `<g transform="translate(182,18)"><path d="M22 38 C10 28 4 20 4 13 C4 7 9 3 14 3 C18 3 21 6 22 9 C23 6 26 3 30 3 C35 3 40 7 40 13 C40 20 34 28 22 38 Z" fill="#E85D75" stroke="#FFF" stroke-width="1.8"/></g>`,
    mid_autumn: `<g transform="translate(180,14)"><circle cx="24" cy="24" r="16" fill="#F9D56E" opacity="0.92"/><circle cx="31" cy="19" r="13" fill="#F5F0E6"/><circle cx="14" cy="34" r="3" fill="#E6A832"/></g>`,
    coder_1024: `<g transform="translate(164,16)"><rect x="0" y="4" width="58" height="24" rx="8" fill="#2B2623" stroke="#D97757" stroke-width="1.5"/><text x="29" y="20" text-anchor="middle" font-family="monospace" font-size="12" font-weight="700" fill="#F9D56E">1024</text></g>`,
    halloween: `<g transform="translate(182,18)"><ellipse cx="22" cy="26" rx="16" ry="13" fill="#E87A24" stroke="#8A3E0A" stroke-width="1.5"/><rect x="19" y="8" width="6" height="7" rx="2" fill="#4A7C59"/><polygon points="14,22 18,22 16,26" fill="#FFF2B2"/><polygon points="26,22 30,22 28,26" fill="#FFF2B2"/><path d="M15 31 Q22 35 29 31" stroke="#FFF2B2" stroke-width="2" fill="none"/></g>`,
    christmas: `<g transform="translate(178,14)"><polygon points="24,4 10,24 38,24" fill="#2E7D5B"/><polygon points="24,14 6,36 42,36" fill="#24684B"/><rect x="20" y="36" width="8" height="7" rx="1" fill="#8D5524"/><circle cx="24" cy="4" r="3.5" fill="#F8C652"/><circle cx="18" cy="28" r="2.2" fill="#E04F3E"/><circle cx="30" cy="31" r="2.2" fill="#F8C652"/></g>`,
  };

  class KelaodeMascotRig {
    constructor(containerEl, options) {
      this.el = containerEl;
      this.opts = Object.assign({
        basePath: "../mascot_kit",
        presets: null,
        festival: null, // null | 'auto' | festivalId
        dateStr: "",
        size: 210,
        inlineAssets: null, // Optional map { "sprites/idle_tea.png": "data:image/png;base64,..." }
      }, options || {});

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
      this.el.innerHTML = "";
      this.el.style.position = "absolute";
      this.el.style.inset = "auto";
      this.el.style.top = "auto";
      this.el.style.left = "auto";
      this.el.style.width = "240px";
      this.el.style.height = "240px";
      this.el.style.pointerEvents = "none";
      this.el.style.zIndex = "42";
      this.el.style.transformOrigin = "50% 90%";

      // Liquid glass halo pill underneath character feet
      this.shadowEl = document.createElement("div");
      this.shadowEl.style.cssText =
        "position:absolute;left:50%;bottom:8px;width:130px;height:22px;transform:translateX(-50%);" +
        "border-radius:999px;background:radial-gradient(ellipse, rgba(217,119,87,0.22) 0%, rgba(43,38,35,0.08) 55%, transparent 78%);" +
        "filter:blur(3px);";
      this.el.appendChild(this.shadowEl);

      // Sprite frame viewport (240x240 scaled cleanly)
      this.stageEl = document.createElement("div");
      this.stageEl.style.cssText =
        "position:relative;width:240px;height:240px;overflow:visible;";
      this.el.appendChild(this.stageEl);

      this.spriteBox = document.createElement("div");
      this.spriteBox.style.cssText =
        "position:absolute;inset:0;overflow:hidden;border-radius:20px;";
      this.stageEl.appendChild(this.spriteBox);

      this.spriteImg = document.createElement("img");
      this.spriteImg.alt = "Claude大小姐";
      this.spriteImg.style.cssText =
        "position:absolute;left:0;top:0;height:240px;width:auto;max-width:none;" +
        "image-rendering:auto;filter:drop-shadow(0 8px 16px rgba(80,45,30,0.14));";
      this.spriteBox.appendChild(this.spriteImg);

      // Floating SVG overlay (mood emote + festival prop + goodbye speech bubble)
      this.overlaySvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      this.overlaySvg.setAttribute("viewBox", "0 0 240 240");
      this.overlaySvg.style.cssText =
        "position:absolute;inset:0;width:240px;height:240px;overflow:visible;pointer-events:none;";
      this.stageEl.appendChild(this.overlaySvg);

      this.byeBubble = document.createElement("div");
      this.byeBubble.style.cssText =
        "position:absolute;top:-14px;left:-42px;padding:7px 14px;border-radius:16px;" +
        "background:rgba(255,253,249,0.88);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);" +
        "border:1px solid rgba(255,255,255,0.92);box-shadow:0 8px 24px rgba(184,59,40,0.14);" +
        "font-family:'PingFang SC','Microsoft YaHei',sans-serif;font-size:14px;font-weight:700;color:#B83B28;" +
        "white-space:nowrap;opacity:0;transform:scale(0.8);";
      this.byeBubble.textContent = "明天见呀~ ✨";
      this.stageEl.appendChild(this.byeBubble);
    }

    /**
     * Deterministic per-millisecond update.
     * @param {number} tMs - absolute timeline ms
     * @param {object} state - { mood, speaking, popupActive, sceneType, sceneElapsedMs, dateStr, festival }
     */
    render(tMs, state) {
      const s = state || {};
      const sceneType = s.sceneType || "news";
      if (s.festival !== undefined) this.opts.festival = s.festival;
      const festId = this._resolveFestival(s.dateStr || this.opts.dateStr);

      // Determine active sprite spec (festival override on intro/outro or explicit, else mood)
      const presets = this.opts.presets || { moods: {}, festivals: {} };
      const isFinalScene = sceneType === "outro" || sceneType === "leaderboard";
      let useFest = festId && (sceneType === "intro" || isFinalScene || s.useFestivalSprite);
      let moodId = s.mood || "idle_tea";
      if (isFinalScene) moodId = "outro_bye";

      if (moodId !== this.currentMood) {
        this.currentMood = moodId;
        this.moodChangedAtMs = tMs;
      }

      const spec = (useFest && presets.festivals[festId])
        ? presets.festivals[festId]
        : (presets.moods[moodId] || presets.moods.idle_tea || { sprite: "sprites/idle_tea.png", frames: 24, fps: 12, emote: "✨" });

      const srcUrl = this._resolveAsset(spec.sprite);
      if (this.spriteImg.getAttribute("data-src") !== srcUrl) {
        this.spriteImg.setAttribute("data-src", srcUrl);
        this.spriteImg.src = srcUrl;
      }

      // Deterministic sprite frame index
      const fps = spec.fps || 12;
      const totalFrames = Math.max(1, spec.frames || 24);
      const frameIdx = Math.floor((tMs / 1000) * fps) % totalFrames;
      this.spriteImg.style.transform = `translate3d(${-frameIdx * 240}px, 0, 0)`;

      // Secondary spring + breathing physics (silky!)
      const tSec = tMs / 1000;
      const switchAge = (tMs - this.moodChangedAtMs) / 1000;
      const popSpring = switchAge < 0.8 ? (0.86 + 0.14 * spring01(switchAge, 16.0, 0.58)) : 1.0;

      const breathY = Math.sin(tSec * 2.4) * 2.8;
      const breathScaleY = 1.0 + Math.sin(tSec * 2.4) * 0.014;
      const talkBounce = s.speaking ? Math.abs(Math.sin(tSec * 11.5)) * -4.0 : 0;
      const talkTilt = s.speaking ? Math.sin(tSec * 5.75) * 1.6 : Math.sin(tSec * 1.3) * 1.1;

      // Strict 1:1 猫Feimao corner anchor (sits cleanly just above the 56px bottom bar):
      let targetRight = 14;
      let targetBottom = 58;
      let targetScale = (this.opts.size / 240) * 0.94;
      let targetOpacity = 1.0;

      if (sceneType === "intro") {
        const introFade = smoothstep(500, 1300, tMs);
        targetRight = 14;
        targetBottom = 58;
        targetScale = (this.opts.size / 240) * 0.84;
        targetOpacity = introFade * 0.96;
        this.byeBubble.style.opacity = "0";
      } else if (isFinalScene) {
        // Sits gracefully beside the 1460px leaderboard card (x:92..1552), leaving 368px clean corner room!
        const elapsed = (s.sceneElapsedMs != null ? s.sceneElapsedMs : 0) / 1000;
        const glide = spring01(elapsed, 9.0, 0.78);
        targetRight = 14 + glide * 46;
        targetBottom = 60 + glide * 48;
        targetScale = (this.opts.size / 240) * (0.94 + glide * 0.22);
        targetOpacity = 1.0;
        const bub = smoothstep(1.2, 1.8, elapsed);
        this.byeBubble.style.opacity = String(bub.toFixed(3));
        this.byeBubble.style.transform = `translateY(${((1 - bub) * 8 + Math.sin(tSec * 3.5) * 3).toFixed(1)}px) scale(${(0.85 + 0.15 * spring01(Math.max(0, elapsed - 1.2), 14, 0.6)).toFixed(3)})`;
      } else {
        this.byeBubble.style.opacity = "0";
        if (s.popupActive) {
          targetRight = 8;
          targetBottom = 56;
          targetScale = (this.opts.size / 240) * 0.84;
        }
      }

      this.el.style.right = `${targetRight.toFixed(1)}px`;
      this.el.style.bottom = `${targetBottom.toFixed(1)}px`;
      this.el.style.opacity = String(targetOpacity.toFixed(3));
      const finalScale = targetScale * popSpring;
      this.el.style.transform =
        `translate3d(0, ${(breathY + talkBounce).toFixed(2)}px, 0) ` +
        `rotate(${talkTilt.toFixed(2)}deg) ` +
        `scale(${finalScale.toFixed(4)}, ${(finalScale * breathScaleY).toFixed(4)})`;

      // Update SVG holiday / sparkle overlay
      let svgContent = "";
      if (festId && FESTIVAL_SVG[festId]) {
        const bob = Math.sin(tSec * 3.0) * 3.0;
        svgContent += `<g transform="translate(0, ${bob.toFixed(2)})">${FESTIVAL_SVG[festId]}</g>`;
      }
      // Subtle ambient sparkles when happy / outro / intro
      if (moodId === "happy_thumbs" || moodId === "proud_smug" || sceneType === "outro") {
        const p1 = (Math.sin(tSec * 4.2) + 1) * 0.5;
        const p2 = (Math.cos(tSec * 3.6) + 1) * 0.5;
        svgContent +=
          `<path d="M24,48 L27,56 L35,59 L27,62 L24,70 L21,62 L13,59 L21,56 Z" fill="#F4B942" opacity="${(0.35 + 0.65 * p1).toFixed(2)}"/>` +
          `<path d="M206,82 L208,88 L214,90 L208,92 L206,98 L204,92 L198,90 L204,88 Z" fill="#D97757" opacity="${(0.35 + 0.65 * p2).toFixed(2)}"/>`;
      }
      if (this.overlaySvg.getAttribute("data-key") !== svgContent) {
        this.overlaySvg.setAttribute("data-key", svgContent);
        this.overlaySvg.innerHTML = svgContent;
      }
    }
  }

  global.KelaodeMascotRig = KelaodeMascotRig;
})(typeof window !== "undefined" ? window : globalThis);
