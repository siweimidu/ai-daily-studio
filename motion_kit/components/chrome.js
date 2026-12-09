/**
 * Chrome Layer (chrome.js)
 *   - NO top progress bar (removed per clean editorial specification)
 *   - Bottom 56px proportional item strip + 4px terracotta progress rail
 *   - Editorial Black-Banner Serif Subtitle Capsule (exact #141413 bg + left #E0895F bar + Noto Serif SC)
 */
(function (global) {
  "use strict";

  const S = global.MotionSpring;
  const TRAILING_PUNCT_RE = /[。，、；：！？.,;:!?…—～~\-·]+$/;

  function sanitizeCaptionText(raw) {
    let s = String(raw || "").trim();
    while (TRAILING_PUNCT_RE.test(s)) {
      s = s.replace(TRAILING_PUNCT_RE, "").trimEnd();
    }
    return s;
  }

  class DeckChrome {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || { totalMs: 1000, segments: [] };
      this.botSegs = [];
      this._lastCaption = null;
      this._build();
    }

    _build() {
      this.root.innerHTML = "";
      const segs = this.tl.segments || [];

      // 1. Editorial Black-Banner Serif Subtitle Capsule with Hard Safe-Zone & Anti-Overflow Guardrail
      //    Leaves 64px left margin & 226px right clearance for Claude大小姐 (180px + 26px + 20px breathing room).
      this.subWrap = document.createElement("div");
      this.subWrap.style.cssText =
        "position:absolute;left:64px;right:226px;bottom:72px;display:flex;justify-content:center;align-items:flex-end;pointer-events:none;z-index:45;";

      this.subPill = document.createElement("div");
      this.subPill.style.cssText =
        "position:relative;display:inline-flex;align-items:center;justify-content:center;gap:16px;" +
        "min-height:72px;max-width:100%;box-sizing:border-box;padding:12px 30px 12px 22px;" +
        "background:var(--ad-banner-bg, #141413);color:var(--ad-banner-fg, #F0EEE6);" +
        "border-radius:3px;box-shadow:0 8px 24px rgba(20,20,19,0.22);" +
        "overflow:hidden;opacity:0;";

      // Flex child accent bar: mathematically impossible for text to overlap it
      this.subAccent = document.createElement("span");
      this.subAccent.style.cssText =
        "flex:0 0 4px;width:4px;min-height:36px;align-self:stretch;" +
        "background:var(--ad-banner-acc, #E0895F);border-radius:1px;";

      this.subTxt = document.createElement("span");
      this.subTxt.style.cssText =
        "font-family:var(--ad-font-serif, 'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', Georgia, serif);" +
        "font-weight:600;font-size:30px;line-height:1.32;letter-spacing:0.012em;text-align:left;" +
        "white-space:nowrap;overflow:hidden;min-width:0;";

      this.subPill.appendChild(this.subAccent);
      this.subPill.appendChild(this.subTxt);
      this.subWrap.appendChild(this.subPill);
      this.root.appendChild(this.subWrap);

      // 2. Bottom Proportional Item Bar (56px tall) + 4px bottom terracotta progress rail
      this.botBar = document.createElement("div");
      this.botBar.style.cssText =
        "position:absolute;left:0;right:0;bottom:0;height:56px;display:flex;align-items:stretch;" +
        "background:var(--ad-bar-bg);border-top:1px solid var(--ad-bar-border);z-index:40;";

      this.botSegs = segs.map((seg, idx) => {
        const isLast = idx === segs.length - 1;
        const dur = Math.max(100, (seg.endMs || 0) - (seg.startMs || 0));
        let lbl = seg.shortLabel || seg.brand || "";
        if (seg.type === "intro") lbl = "本期看点";
        else if (seg.type === "leaderboard") lbl = "模型榜";

        const cell = document.createElement("div");
        const isSmall = seg.type === "intro" || seg.type === "leaderboard";
        cell.style.cssText =
          `position:relative;flex:${dur} 1 0;min-width:${isSmall ? 64 : 66}px;height:55px;` +
          `display:flex;align-items:center;justify-content:center;padding:0 6px;text-align:center;` +
          `font-size:${isSmall ? 15 : 18}px;font-weight:500;line-height:1.15;color:#48413C;background:var(--ad-bar-bg);` +
          `white-space:nowrap;overflow:hidden;text-overflow:ellipsis;` +
          (isLast ? "" : "border-right:1px solid var(--ad-bar-border);");
        cell.textContent = lbl;
        this.botBar.appendChild(cell);
        return { seg, cell };
      });

      this.botProgress = document.createElement("div");
      this.botProgress.style.cssText =
        "position:absolute;left:0;bottom:0;height:4px;width:0%;background:var(--ad-terracotta);pointer-events:none;z-index:50;";
      this.botBar.appendChild(this.botProgress);

      this.root.appendChild(this.botBar);
    }

    render(tMs, activeSeg, captionText, captionOpacity = 1) {
      for (const b of this.botSegs) {
        const on = activeSeg && b.seg.id === activeSeg.id;
        b.cell.style.background = on ? "#FFFFFF" : "var(--ad-bar-bg)";
        b.cell.style.color = on ? "#141413" : "#48413C";
        b.cell.style.fontWeight = on ? "700" : "500";
      }
      const totalPct = S.clamp((tMs / Math.max(1, this.tl.totalMs || 1)) * 100, 0, 100);
      this.botProgress.style.width = `${totalPct.toFixed(2)}%`;

      if (captionText && captionOpacity > 0.01) {
        const clean = sanitizeCaptionText(captionText);
        if (clean !== this._lastCaption) {
          this._lastCaption = clean;
          this.subTxt.textContent = clean;
          // Auto-fit guardrail: try single-line 30->22px; fallback to clean balanced 2-line wrap
          const maxOuter = this.subWrap.clientWidth || 1630;
          const maxTextW = Math.max(400, maxOuter - 80);
          this.subTxt.style.whiteSpace = "nowrap";
          this.subTxt.style.textWrap = "nowrap";
          this.subPill.style.padding = "12px 30px 12px 22px";
          let fitted = false;
          for (const fs of [30, 28, 26, 24, 22]) {
            this.subTxt.style.fontSize = `${fs}px`;
            if (this.subTxt.scrollWidth <= maxTextW) {
              fitted = true;
              break;
            }
          }
          if (!fitted) {
            this.subTxt.style.fontSize = "23px";
            this.subTxt.style.whiteSpace = "normal";
            this.subTxt.style.textWrap = "balance";
            this.subPill.style.padding = "10px 28px 10px 22px";
          }
        }
        this.subPill.style.opacity = clean ? String(captionOpacity.toFixed(3)) : "0";
      } else {
        this.subPill.style.opacity = "0";
      }
    }
  }

  global.DeckChrome = DeckChrome;
})(typeof window !== "undefined" ? window : globalThis);
