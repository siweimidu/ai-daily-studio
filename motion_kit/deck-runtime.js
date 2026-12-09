/**
 * Master Deterministic Video Deck Runtime (deck-runtime.js)
 * Exposes `window.FeimaoDeck` for both 60fps interactive `showcase.html`
 * and headless Chromium parallel frame capture (`feimao_daily/render/fast_render.py`).
 */
(function (global) {
  "use strict";

  const S = global.FeimaoSpring;
  const SLIDE_TRANSITION_MS = 460;

  const BG_ARCS_SVG =
    `<svg class="fm-bg-arcs" viewBox="0 0 1920 1080" fill="none" stroke="rgba(165, 148, 128, 0.25)" stroke-width="1.5" stroke-dasharray="9 9">` +
      `<circle cx="420" cy="480" r="340"/>` +
      `<circle cx="420" cy="480" r="220"/>` +
      `<circle cx="1510" cy="590" r="390"/>` +
      `<path d="M960 52 L960 1024" stroke-opacity="0.14"/>` +
    `</svg>`;

  class FeimaoDeckController {
    constructor() {
      this.ep = null;
      this.tl = null;
      this.stage = null;
      this.bentoCache = new Map();
      this.activeNewsIdx = -1;
      this.activePrevIdx = -1;
    }

    init(episodeData, options) {
      this.ep = episodeData || {};
      this.opts = options || {};
      this.tl = this._buildTimeline(this.ep);

      const stage = document.getElementById("fm-stage") || document.body;
      this.stage = stage;
      stage.innerHTML = "";
      stage.classList.add("fm-stage");

      // Faint dashed geometric arcs background matching 1:1 猫Feimao ref_bento_4x2.png
      stage.insertAdjacentHTML("beforeend", BG_ARCS_SVG);

      // Subtle corner mark right below top bar
      const corner = document.createElement("div");
      corner.className = "fm-corner-mark";
      corner.textContent = this.ep.watermark || "Claude Daily";
      stage.appendChild(corner);

      // Scene containers
      this.introLayer = document.createElement("div");
      this.bentoLayer = document.createElement("div");
      this.bentoPrevLayer = document.createElement("div");
      this.popupLayer = document.createElement("div");
      this.outroLayer = document.createElement("div");
      this.chromeLayer = document.createElement("div");
      this.mascotLayer = document.createElement("div");

      [
        this.introLayer,
        this.bentoPrevLayer,
        this.bentoLayer,
        this.popupLayer,
        this.outroLayer,
        this.chromeLayer,
        this.mascotLayer,
      ].forEach((el) => {
        el.style.cssText = "position:absolute;inset:0;pointer-events:none;";
        stage.appendChild(el);
      });

      this.introCtrl = new global.LiquidGlassIntro(this.introLayer, this.ep);
      this.popupCtrl = new global.EvidencePopup(this.popupLayer);
      this.leaderboardCtrl = global.LeaderboardScene
        ? new global.LeaderboardScene(this.outroLayer, this.ep)
        : new global.OutroScene(this.outroLayer, this.ep);
      this.chromeCtrl = new global.DeckChrome(this.chromeLayer, this.ep, this.tl);
      this.mascotCtrl = new global.KelaodeMascotRig(this.mascotLayer, {
        basePath: this.opts.mascotBasePath || "../mascot_kit",
        presets: this.ep.mascotPresets || global.MASCOT_PRESETS || null,
        festival: this.ep.festival || "auto",
        dateStr: this.ep.date || "",
        size: 204,
        inlineAssets: this.ep.inlineMascotAssets || null,
      });

      this.bentoCache.clear();
      this.activeNewsIdx = -1;
      this.activePrevIdx = -1;
      this.seek(0);
      return this.tl;
    }

    _buildTimeline(ep) {
      if (ep.timeline && ep.timeline.segments && ep.timeline.totalMs) {
        return ep.timeline;
      }
      const segments = [];
      let cursor = 0;
      const introDur = ep.introDurationMs || 7200;
      segments.push({
        id: "intro",
        type: "intro",
        startMs: cursor,
        endMs: cursor + introDur,
        category: "预告",
        shortLabel: "预告",
        cues: ep.introCues || [
          { startMs: 250, endMs: 2800, text: `各位观众早上好，今天是${ep.todayLabel || "12月9日"}` },
          { startMs: 3000, endMs: introDur - 250, text: "欢迎收看本期 AI 资讯，接下来请看详细报道" },
        ],
      });
      cursor += introDur;

      (ep.news || []).forEach((n, idx) => {
        const dur = n.durationMs || 8500;
        const cues = n.cues || [{ startMs: 150, endMs: dur - 150, text: n.headline || "", cardIndex: 0 }];
        const inferredPopups = cues
          .filter((c) => c && c.popup && typeof c.popup === "object")
          .map((c) => ({
            startMs: (c.startMs || 0) + 120,
            endMs: Math.max((c.startMs || 0) + 700, (c.endMs || dur - 150) - 120),
            evidence: c.popup,
          }));
        segments.push({
          id: n.id || `news_${idx + 1}`,
          type: "news",
          newsIndex: idx,
          brand: n.brand || "",
          shortLabel: n.shortLabel || n.brand || `#${idx + 1}`,
          category: n.category || "要闻",
          mood: n.mood || "talk_nod",
          startMs: cursor,
          endMs: cursor + dur,
          cues,
          popups: (n.popups && n.popups.length)
            ? n.popups
            : (inferredPopups.length ? inferredPopups : (n.evidence ? [{ startMs: Math.round(dur * 0.38), endMs: dur - 450, evidence: n.evidence }] : [])),
        });
        cursor += dur;
      });

      const lbDur = ep.outroDurationMs || 6800;
      segments.push({
        id: "leaderboard",
        type: "leaderboard",
        startMs: cursor,
        endMs: cursor + lbDur,
        category: "模型榜",
        shortLabel: "模型榜",
        mood: "outro_bye",
        cues: ep.outroCues || [
          { startMs: 300, endMs: 3400, text: "最后看 Artificial Analysis 当日模型智能指数榜" },
          { startMs: 3600, endMs: lbDur - 300, text: "今天的资讯播送完了，喜欢的话点个赞关注一下，我们明天见" },
        ],
      });
      cursor += lbDur;
      return { totalMs: cursor, segments };
    }

    getDurationMs() {
      return this.tl ? this.tl.totalMs : 0;
    }

    _findSegment(tMs) {
      const segs = this.tl.segments;
      for (let i = 0; i < segs.length; i++) {
        if (tMs >= segs[i].startMs && tMs < segs[i].endMs) {
          return { seg: segs[i], idx: i };
        }
      }
      const last = segs[segs.length - 1];
      return { seg: last, idx: segs.length - 1 };
    }

    _getOrMountBento(container, newsIndex, cacheKey) {
      const item = (this.ep.news || [])[newsIndex];
      if (!item) return null;
      const key = `${cacheKey}:${newsIndex}`;
      let ctrl = this.bentoCache.get(key);
      if (!ctrl || (cacheKey === "main" && this.activeNewsIdx !== newsIndex) || (cacheKey === "prev" && this.activePrevIdx !== newsIndex)) {
        ctrl = new global.BentoScene(container, item);
        this.bentoCache.set(key, ctrl);
        if (cacheKey === "main") this.activeNewsIdx = newsIndex;
        if (cacheKey === "prev") this.activePrevIdx = newsIndex;
      }
      return ctrl;
    }

    seek(ms) {
      if (!this.tl) return;
      const tMs = S.clamp(ms, 0, this.tl.totalMs);
      const { seg, idx } = this._findSegment(tMs);
      const localMs = tMs - seg.startMs;

      this.introLayer.style.display = "none";
      this.bentoLayer.style.display = "none";
      this.bentoPrevLayer.style.display = "none";
      this.outroLayer.style.display = "none";

      let dimProgress = 0;
      let popupActive = false;

      if (seg.type === "intro") {
        this.introLayer.style.display = "block";
        const exitFade = localMs > (seg.endMs - seg.startMs - 340)
          ? 1 - S.smoothstep(seg.endMs - seg.startMs - 340, seg.endMs - seg.startMs, localMs)
          : 1;
        this.introLayer.style.opacity = exitFade.toFixed(3);
        this.introCtrl.render(localMs, seg.endMs - seg.startMs);
        this.popupCtrl.render(null, -1, 0);
      } else if (seg.type === "news") {
        this.bentoLayer.style.display = "block";
        const mainCtrl = this._getOrMountBento(this.bentoLayer, seg.newsIndex, "main");

        // Exact 1:1 猫Feimao transition: previous news dissolves out right-to-left with blur
        // while new headline + cards bloom in (NO horizontal 1920px slide!)
        const EXIT_TRANS_MS = 340;
        const prevSeg = idx > 0 ? this.tl.segments[idx - 1] : null;
        if (prevSeg && prevSeg.type === "news" && localMs < EXIT_TRANS_MS) {
          this.bentoPrevLayer.style.display = "block";
          const prevCtrl = this._getOrMountBento(this.bentoPrevLayer, prevSeg.newsIndex, "prev");
          if (prevCtrl && prevCtrl.renderExit) {
            prevCtrl.renderExit(localMs / EXIT_TRANS_MS);
          }
        }

        let activePop = null;
        for (const p of (seg.popups || [])) {
          if (localMs >= p.startMs && localMs <= p.endMs) {
            activePop = p;
            break;
          }
        }
        if (activePop) {
          popupActive = true;
          dimProgress = this.popupCtrl.render(activePop.evidence, localMs - activePop.startMs, activePop.endMs - activePop.startMs);
        } else {
          this.popupCtrl.render(null, -1, 0);
        }

        let activeCardIdx = -1;
        for (const c of (seg.cues || [])) {
          if (localMs >= c.startMs && localMs <= c.endMs && c.cardIndex != null) {
            activeCardIdx = c.cardIndex;
            break;
          }
        }
        if (mainCtrl) mainCtrl.render(localMs, activeCardIdx, dimProgress);
      } else if (seg.type === "leaderboard" || seg.type === "outro") {
        this.outroLayer.style.display = "block";
        this.leaderboardCtrl.render(localMs);
        this.popupCtrl.render(null, -1, 0);
      }

      let captionText = "";
      let captionOpacity = 0;
      let speaking = false;
      let cueMood = null;
      for (const c of (seg.cues || [])) {
        if (localMs >= c.startMs && localMs <= c.endMs) {
          captionText = c.text || "";
          speaking = true;
          if (c.mood) cueMood = c.mood;
          const fadeIn = S.smoothstep(c.startMs, c.startMs + 130, localMs);
          const fadeOut = 1 - S.smoothstep(c.endMs - 130, c.endMs, localMs);
          captionOpacity = Math.min(fadeIn, fadeOut);
          break;
        }
      }

      // Smart default per-phase mood fallback if cue didn't override
      const defaultMood = seg.type === "intro"
        ? (localMs < 2400 ? "wave_hi" : "idle_tea")
        : (seg.type === "leaderboard" || seg.type === "outro")
          ? (localMs < 3200 ? "proud_smug" : "outro_bye")
          : (seg.mood || "talk_nod");

      this.chromeCtrl.render(tMs, seg, captionText, captionOpacity);
      this.mascotCtrl.render(tMs, {
        mood: cueMood || defaultMood,
        speaking,
        popupActive,
        sceneType: seg.type,
        sceneElapsedMs: localMs,
        dateStr: this.ep.date || "",
        festival: this.ep.festival || "auto",
      });
    }
  }

  global.FeimaoDeck = new FeimaoDeckController();
})(typeof window !== "undefined" ? window : globalThis);
