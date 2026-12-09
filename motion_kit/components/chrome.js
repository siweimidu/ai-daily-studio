/**
 * Chrome Layer (chrome.js) — Strict 1:1 Pixel-Accurate Top/Bottom Bars + Subtitle Capsule + Bottom Progress Rail
 *
 * Verified directly against 猫Feimao source frames:
 *   - Top bar (52px): active category sweeps 0->100% during first 380ms, then stays 100% SOLID #CD5632 with crisp white 20px text
 *   - Bottom bar (56px): active item turns #FFFFFF with dark bold ink; 4px terracotta progress rail tracks overall video time
 *   - Subtitle bar: centered at bottom: 82px (y ~ 941..998), muted neutral gray rgba(116,112,108,0.86), 31px crisp white text
 */
(function (global) {
  "use strict";

  const S = global.FeimaoSpring;

  class DeckChrome {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || { totalMs: 1000, segments: [] };
      this.topSegs = [];
      this.botSegs = [];
      this._build();
    }

    _build() {
      this.root.innerHTML = "";
      const segs = this.tl.segments || [];

      const topGroups = [];
      for (const s of segs) {
        let label = s.category || "要闻";
        if (s.type === "intro") label = "预告";
        else if (s.type === "leaderboard" || s.type === "outro") label = "模型榜";
        const dur = Math.max(100, (s.endMs || 0) - (s.startMs || 0));
        const prev = topGroups[topGroups.length - 1];
        if (prev && prev.label === label) {
          prev.endMs = s.endMs;
          prev.dur += dur;
        } else {
          topGroups.push({ label, startMs: s.startMs, endMs: s.endMs, dur });
        }
      }

      // 1. Top Proportional Segmented Bar (52px tall)
      this.topBar = document.createElement("div");
      this.topBar.style.cssText =
        "position:absolute;top:0;left:0;right:0;height:52px;display:flex;align-items:stretch;" +
        "background:var(--fm-bar-bg);border-bottom:1px solid var(--fm-bar-border);z-index:40;";

      this.topSegs = topGroups.map((g, idx) => {
        const cell = document.createElement("div");
        const isLast = idx === topGroups.length - 1;
        cell.style.cssText =
          `position:relative;flex:${g.dur} 1 0;min-width:70px;height:51px;` +
          `display:flex;align-items:center;justify-content:center;padding:0 12px;` +
          `font-size:20px;font-weight:600;color:#3A3430;background:var(--fm-bar-bg);overflow:hidden;` +
          (isLast ? "" : "border-right:1px solid var(--fm-bar-border);");

        const fill = document.createElement("div");
        fill.style.cssText =
          "position:absolute;left:0;top:0;bottom:0;width:0%;background:var(--fm-terracotta);pointer-events:none;";
        const txt = document.createElement("span");
        txt.style.cssText = "position:relative;z-index:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
        txt.textContent = g.label;

        cell.appendChild(fill);
        cell.appendChild(txt);
        this.topBar.appendChild(cell);
        return { g, cell, fill, txt };
      });
      this.root.appendChild(this.topBar);

      // 2. Subtitle Capsule (exact y = 941..998 -> bottom: 82px)
      this.subWrap = document.createElement("div");
      this.subWrap.style.cssText =
        "position:absolute;left:0;right:0;bottom:82px;display:flex;justify-content:center;pointer-events:none;z-index:45;";
      this.subPill = document.createElement("div");
      this.subPill.style.cssText =
        "max-width:1460px;padding:10px 28px;border-radius:10px;" +
        "background:rgba(116,112,108,0.86);box-shadow:0 4px 16px rgba(24,18,14,0.14);" +
        "color:#FFFFFF;font-size:31px;font-weight:500;letter-spacing:0.012em;line-height:1.28;text-align:center;opacity:0;";
      this.subWrap.appendChild(this.subPill);
      this.root.appendChild(this.subWrap);

      // 3. Bottom Proportional Item Bar (56px tall) + 4px bottom terracotta progress rail
      this.botBar = document.createElement("div");
      this.botBar.style.cssText =
        "position:absolute;left:0;right:0;bottom:0;height:56px;display:flex;align-items:stretch;" +
        "background:var(--fm-bar-bg);border-top:1px solid var(--fm-bar-border);z-index:40;";

      this.botSegs = segs.map((seg, idx) => {
        const isLast = idx === segs.length - 1;
        const dur = Math.max(100, (seg.endMs || 0) - (seg.startMs || 0));
        let lbl = seg.shortLabel || seg.brand || "";
        if (seg.type === "intro") lbl = "预告";
        else if (seg.type === "leaderboard" || seg.type === "outro") lbl = "模型榜";

        const cell = document.createElement("div");
        const isSmall = seg.type === "intro" || seg.type === "leaderboard" || seg.type === "outro";
        cell.style.cssText =
          `position:relative;flex:${dur} 1 0;min-width:${isSmall ? 54 : 66}px;height:55px;` +
          `display:flex;align-items:center;justify-content:center;padding:0 6px;text-align:center;` +
          `font-size:${isSmall ? 15 : 19}px;font-weight:500;line-height:1.15;color:#48413C;background:var(--fm-bar-bg);` +
          (isLast ? "" : "border-right:1px solid var(--fm-bar-border);");
        cell.textContent = lbl;
        this.botBar.appendChild(cell);
        return { seg, cell };
      });

      this.botProgress = document.createElement("div");
      this.botProgress.style.cssText =
        "position:absolute;left:0;bottom:0;height:4px;width:0%;background:var(--fm-terracotta);pointer-events:none;z-index:50;";
      this.botBar.appendChild(this.botProgress);

      this.root.appendChild(this.botBar);
    }

    render(tMs, activeSeg, captionText, captionOpacity = 1) {
      // Top bar: solid #CD5632 with clean 380ms sweep on entry (NEVER stuck half-filled!)
      for (const item of this.topSegs) {
        const { g, fill, txt } = item;
        if (tMs >= g.endMs) {
          fill.style.width = "100%";
          fill.style.opacity = "0.14";
          txt.style.color = "#5E4F46";
        } else if (tMs >= g.startMs && tMs < g.endMs) {
          const sweep = S.easeOutCubic(S.clamp((tMs - g.startMs) / 380, 0, 1));
          fill.style.width = `${(sweep * 100).toFixed(1)}%`;
          fill.style.opacity = "1";
          txt.style.color = "#FFFFFF";
        } else {
          fill.style.width = "0%";
          fill.style.opacity = "0";
          txt.style.color = "#3A3430";
        }
      }

      // Bottom item block active highlight + 4px bottom progress bar
      for (const b of this.botSegs) {
        const on = activeSeg && b.seg.id === activeSeg.id;
        b.cell.style.background = on ? "#FFFFFF" : "var(--fm-bar-bg)";
        b.cell.style.color = on ? "#2B2623" : "#48413C";
        b.cell.style.fontWeight = on ? "700" : "500";
      }
      const totalPct = S.clamp((tMs / Math.max(1, this.tl.totalMs || 1)) * 100, 0, 100);
      this.botProgress.style.width = `${totalPct.toFixed(2)}%`;

      if (captionText) {
        this.subPill.textContent = captionText;
        this.subPill.style.opacity = String(captionOpacity.toFixed(3));
      } else {
        this.subPill.style.opacity = "0";
      }
    }
  }

  global.DeckChrome = DeckChrome;
})(typeof window !== "undefined" ? window : globalThis);
