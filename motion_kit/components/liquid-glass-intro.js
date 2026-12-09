/**
 * Page 1: Adaptive Editorial Overview Directory + Liquid Glass Arrow Swarm (liquid-glass-intro.js)
 *
 * Strictly scoped to Page 1 (intro):
 *   1. Masthead Header + "本期看点" Adaptive 1/2/3-Column Directory:
 *        - 1..6 items  -> 1 centered wide column (large 29px font, 84px tall cards)
 *        - 7..14 items -> 2 balanced columns (22.5px font, 68px tall cards)
 *        - 15+ items   -> 3 balanced columns (18px font, 56px tall cards) + auto smooth scroll-to-bottom
 *   2. Integrates siweimidu/liquid-glass-swarm-cursors (`window.__swarmLiquidGlass`):
 *        - PURE liquid glass arrow cursors ONLY (zero pen/cross/ibeam symbols!)
 *        - Every arrow stays anchored on actual text/cards while typing (never drifting in blank space)
 *        - Once all text finishes typing, all arrows glide smoothly behind Claude大小姐 (bottom-right) and vanish!
 */
(function (global) {
  "use strict";

  const S = global.MotionSpring;
  const WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

  function fmtMmSs(ms) {
    const totalSec = Math.max(0, Math.round((ms || 0) / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function formatMastheadDates(ep) {
    const raw = String(ep.date || "2026-12-09");
    const dotted = raw.replace(/-/g, ".");
    const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      const dt = new Date(Date.UTC(y, mo - 1, d));
      const wd = WEEKDAYS[dt.getUTCDay()] || "";
      return { dotted, cnFull: `${y} 年 ${mo} 月 ${d} 日 · ${wd}` };
    }
    return { dotted, cnFull: ep.dateBadge || raw };
  }

  class LiquidGlassIntro {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || null;
      this.rowEls = [];
      this.atlas = null;
      this.colsCount = 1;
      this.allDoneMs = 3400;
      this._ensureOpticsDefs();
      this._build();
    }

    _esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _ensureOpticsDefs() {
      const lg = global.__swarmLiquidGlass;
      if (!lg) return;
      if (!document.getElementById("swarm-lg-defs-host")) {
        const cfg = lg.sanitizeConfig({
          preset: "clear",
          theme: "light",
          refraction: true,
          dispersion: true,
          ripples: true,
          musicOn: false,
          typingOn: true,
        });
        const host = document.createElement("div");
        host.id = "swarm-lg-defs-host";
        host.style.cssText = "position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;";
        host.innerHTML = lg.createDefsMarkup(cfg);
        document.body.appendChild(host);
      }
      this.atlas = lg.createCursorAtlas(1.5);
    }

    _collectItems() {
      const news = this.ep.news || [];
      const segMap = new Map();
      if (this.tl && Array.isArray(this.tl.segments)) {
        for (const seg of this.tl.segments) {
          if (seg.type === "news") segMap.set(seg.id, seg.startMs);
        }
      }
      return news.map((n, i) => {
        const startMs = segMap.has(n.id) ? segMap.get(n.id) : (7200 + i * 12000);
        const title = String(n.tocSummary || n.headline || "").trim();
        return {
          idx: i + 1,
          num: String(i + 1).padStart(2, "0"),
          title,
          timeStr: fmtMmSs(startMs),
        };
      });
    }

    _build() {
      this.root.innerHTML = "";
      this.layer = document.createElement("div");
      this.layer.className = "lg-intro-layer";
      this.root.appendChild(this.layer);

      const inner = document.createElement("div");
      inner.className = "lg-cover-inner";
      this.layer.appendChild(inner);

      // 1. Editorial Masthead
      const { dotted, cnFull } = formatMastheadDates(this.ep);
      const brandTitle = this.ep.channelTitle || "AI 日报";
      const masthead = document.createElement("div");
      masthead.className = "lg-masthead";
      masthead.innerHTML =
        `<div class="lg-eyebrow-row">` +
          `<span>AI 日报 · AI DAILY</span>` +
          `<span class="lg-eyebrow-rule"></span>` +
          `<span>${this._esc(dotted)}</span>` +
        `</div>` +
        `<div class="lg-title-row">` +
          `<div class="lg-main-title">${this._esc(brandTitle)}</div>` +
          `<div class="lg-date-right">${this._esc(cnFull)}</div>` +
        `</div>`;
      inner.appendChild(masthead);
      this.mastheadEl = masthead;

      // 2. Section Heading ("本期看点")
      const secHd = document.createElement("div");
      secHd.className = "lg-section-hd";
      secHd.textContent = "本期看点";
      inner.appendChild(secHd);
      this.secHdEl = secHd;

      // 3. Adaptive 1/2/3-Column Directory
      const items = this._collectItems();
      const n = items.length;
      this.colsCount = n <= 6 ? 1 : (n <= 14 ? 2 : 3);

      this.viewport = document.createElement("div");
      this.viewport.className = "lg-toc-viewport";
      this.track = document.createElement("div");
      this.track.className = `lg-toc-track cols-${this.colsCount}`;

      const colEls = [];
      for (let c = 0; c < this.colsCount; c++) {
        const col = document.createElement("div");
        col.className = "lg-toc-col";
        this.track.appendChild(col);
        colEls.push(col);
      }

      const perCol = Math.ceil(Math.max(1, n) / this.colsCount);
      this.rowEls = [];
      let maxEnd = 1600;

      items.forEach((it, idx) => {
        const colIdx = Math.min(this.colsCount - 1, Math.floor(idx / perCol));
        const rowInCol = idx - colIdx * perCol;
        const row = document.createElement("div");
        row.className = "lg-toc-row";
        row.innerHTML =
          `<span class="lg-toc-num">${this._esc(it.num)}</span>` +
          `<span class="lg-toc-title"></span>` +
          `<span class="lg-toc-time">${this._esc(it.timeStr)}</span>`;

        const titleEl = row.querySelector(".lg-toc-title");
        colEls[colIdx].appendChild(row);

        const stepMs = Math.min(340, Math.round(2800 / Math.max(n, 1)));
        const appearMs = 240 + idx * stepMs;
        const typeDur = Math.min(900, Math.max(460, it.title.length * 24));
        maxEnd = Math.max(maxEnd, appearMs + typeDur + 120);

        this.rowEls.push({
          el: row,
          titleEl,
          fullTitle: it.title,
          idx,
          colIdx,
          rowInCol,
          appearMs,
          typeDur,
        });
      });

      this.allDoneMs = maxEnd;
      this.viewport.appendChild(this.track);
      inner.appendChild(this.viewport);

      // 4. Liquid Glass Arrow Swarm Canvas (strictly Page 1 only)
      this.canvas = document.createElement("canvas");
      this.canvas.className = "lg-swarm-canvas";
      this.canvas.width = 1920;
      this.canvas.height = 1024;
      this.ctx = this.canvas.getContext("2d");
      this.layer.appendChild(this.canvas);
    }

    _measureRowBox(r) {
      // Exact live DOM rect relative to stage (0..1920, 0..1024)
      const layerRect = this.layer.getBoundingClientRect();
      const rowRect = r.el.getBoundingClientRect();
      const titleRect = r.titleEl.getBoundingClientRect();
      if (rowRect.width > 10 && layerRect.width > 10) {
        const sx = 1920 / layerRect.width;
        const sy = 1024 / layerRect.height;
        return {
          x: (titleRect.left - layerRect.left) * sx,
          y: (titleRect.top - layerRect.top + titleRect.height * 0.52) * sy,
          w: Math.max(120, titleRect.width * sx),
          rowLeft: (rowRect.left - layerRect.left) * sx,
          rowTop: (rowRect.top - layerRect.top) * sy,
          rowW: rowRect.width * sx,
          rowH: rowRect.height * sy,
        };
      }
      // Fallback analytical coordinates
      const colW = this.colsCount === 1 ? 1380 : (this.colsCount === 2 ? 872 : 577);
      const baseLeft = this.colsCount === 1 ? 270 : (72 + r.colIdx * (colW + (this.colsCount === 2 ? 32 : 22)));
      const rowH = this.colsCount === 1 ? 84 : (this.colsCount === 2 ? 68 : 56);
      const gap = this.colsCount === 1 ? 16 : (this.colsCount === 2 ? 11 : 9);
      return {
        x: baseLeft + 74,
        y: 230 + r.rowInCol * (rowH + gap) + rowH * 0.5,
        w: colW - 180,
        rowLeft: baseLeft,
        rowTop: 230 + r.rowInCol * (rowH + gap),
        rowW: colW,
        rowH,
      };
    }

    render(localMs, totalIntroMs) {
      const dur = Math.max(4200, totalIntroMs || 9000);

      // 1. Masthead & Section heading entrance
      const mSp = S.spring01(localMs / 1000, 14, 0.78);
      this.mastheadEl.style.opacity = S.smoothstep(0, 240, localMs).toFixed(3);
      this.mastheadEl.style.transform = `translate3d(0, ${((1 - mSp) * 12).toFixed(2)}px, 0)`;
      this.secHdEl.style.opacity = S.smoothstep(120, 360, localMs).toFixed(3);

      // 2. Automatic smooth scroll-to-bottom whenever directory overflows viewport
      const vpH = this.viewport.clientHeight || 660;
      const trH = this.track.scrollHeight || vpH;
      const maxScroll = Math.max(0, trH - vpH + 14);
      let scrollY = 0;
      if (maxScroll > 4) {
        const scrollStart = Math.min(dur * 0.40, 3200);
        const scrollEnd = Math.max(scrollStart + 1200, dur - 900);
        const u = S.easeInOutCubic(S.clamp((localMs - scrollStart) / (scrollEnd - scrollStart), 0, 1));
        scrollY = maxScroll * u;
      }
      this.track.style.transform = `translate3d(0, ${(-scrollY).toFixed(2)}px, 0)`;

      // 3. Row strip entrance + character typing reveal + glass highlight
      const rowStates = [];
      for (const r of this.rowEls) {
        const dt = localMs - r.appearMs;
        const op = S.smoothstep(0, 200, dt);
        const sp = S.spring01(Math.max(0, dt) / 1000, 15, 0.80);
        r.el.style.opacity = op.toFixed(3);
        r.el.style.transform = `translate3d(0, ${((1 - sp) * 10).toFixed(2)}px, 0)`;

        const frac = S.clamp((dt - 30) / r.typeDur, 0, 1);
        const chars = Math.round(r.fullTitle.length * S.easeOutCubic(frac));
        r.titleEl.textContent = r.fullTitle.slice(0, chars);

        const isTyping = dt >= 0 && frac < 0.99;
        r.el.classList.toggle("is-glass-active", isTyping);
        rowStates.push({ r, dt, frac, isTyping });
      }

      // 4. Render PURE liquid glass arrow cursors strictly on text rows -> gather behind Claude大小姐 & vanish!
      this._renderArrowSwarm(localMs, rowStates);
    }

    _renderArrowSwarm(localMs, rowStates) {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.clearRect(0, 0, 1920, 1024);

      const gatherStart = this.allDoneMs;
      const gatherDur = 920; // arrows glide smoothly behind Claude大小姐 (1805, 935) and vanish!
      const gatherEnd = gatherStart + gatherDur;

      if (localMs > gatherEnd + 40) return;

      const atlas = this.atlas;
      const mascotX = 1805;
      const mascotY = 935;

      // Subtle crystal click ripple ONLY on newly appearing text cards
      for (const st of rowStates) {
        const age = st.dt / 1000;
        if (age > 0 && age < 0.55) {
          const box = this._measureRowBox(st.r);
          if (box.y < 140 || box.y > 880) continue;
          const u = age / 0.55;
          const rad = 8 + S.easeOutCubic(u) * 34;
          ctx.save();
          ctx.globalAlpha = (1 - u) * 0.45;
          ctx.beginPath();
          ctx.arc(box.x, box.y, rad, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }
      }

      // One pure liquid-glass arrow cursor per visible row (capped to 8 crisp arrows so it looks lively yet clean)
      const activeSwarm = rowStates.filter((st) => st.dt >= -60).slice(-8);
      for (let i = 0; i < activeSwarm.length; i++) {
        const st = activeSwarm[i];
        const box = this._measureRowBox(st.r);
        // Estimate exact x position right at the current typed text edge on that card!
        const charPx = this.colsCount === 1 ? 27 : (this.colsCount === 2 ? 21 : 17);
        const textSpan = Math.min(box.w - 16, Math.max(40, st.r.fullTitle.length * charPx * 0.88));
        const anchorX = box.x + textSpan * S.easeOutCubic(st.frac);
        const anchorY = box.y + Math.sin(localMs * 0.012 + i * 1.4) * 2.5;

        let drawX = anchorX;
        let drawY = anchorY;
        let scale = 1.16;
        let alpha = S.smoothstep(-60, 140, st.dt);

        if (localMs > gatherStart) {
          // Smooth curved flight behind Claude大小姐 & vanish!
          const gu = S.clamp((localMs - gatherStart - i * 35) / (gatherDur - 180), 0, 1);
          const ge = S.easeInOutCubic(gu);
          // Quadratic Bezier arc sweeping toward bottom-right behind Claude
          const ctrlX = S.lerp(anchorX, mascotX, 0.55) + 80;
          const ctrlY = S.lerp(anchorY, mascotY, 0.35) - 45;
          const inv = 1 - ge;
          drawX = inv * inv * anchorX + 2 * inv * ge * ctrlX + ge * ge * mascotX;
          drawY = inv * inv * anchorY + 2 * inv * ge * ctrlY + ge * ge * mascotY;
          scale = S.lerp(1.16, 0.38, ge);
          alpha *= 1 - S.smoothstep(0.68, 1.0, gu);
        }

        if (alpha <= 0.01 || drawY < 100 || drawY > 1010) continue;

        const pressed = st.isTyping && (Math.sin(localMs * 0.055 + i) > 0.3);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (atlas) {
          // Strictly PURE liquid-glass arrow ONLY (zero pen/cross/ibeam!)
          const sprite = atlas.get("arrow", "light", pressed);
          const drawSz = (atlas.size + atlas.pad * 2) * scale;
          const off = atlas.pad * scale;
          ctx.drawImage(sprite, drawX - off, drawY - off, drawSz, drawSz);
        }
        ctx.restore();
      }
    }
  }

  global.LiquidGlassIntro = LiquidGlassIntro;
})(typeof window !== "undefined" ? window : globalThis);
