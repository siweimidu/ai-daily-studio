/**
 * Page 1: 1:1 Real-DOM-Measured Heavy Prism Liquid Glass Collaborative Rebuild
 *
 * Every single Heavy Liquid Glass drafting box (D1 Prism Caustic material) is measured LIVE
 * from the actual HTML DOM elements via getBoundingClientRect() relative to `.lg-intro-layer`:
 *   - Stage 0 (0.00–0.54s): 100% blank canvas + 36 pure crystal arrows converge in a swirl
 *   - Stage 1 (0.50–1.55s): Macro DOM containers (.lg-masthead, .lg-eyebrow-row, .lg-main-title,
 *                           .lg-date-right, .lg-section-hd, .lg-toc-col[]) drafted 1:1 from 0×0 → exact W×H!
 *   - Stage 2 (1.20–2.25s): Live multi-cursor typing of Masthead + divider snap inside their exact DOM boxes
 *   - Stage 3 (1.70–3.20s): Every real .lg-toc-row AND its nested real child elements (.lg-toc-num,
 *                           .lg-toc-title, .lg-toc-time) drafted 1:1 with Heavy Prism Liquid Glass boxes!
 *   - Stage 4 (2.35–5.10s): Parallel multi-cursor typing across all rows; each DOM box dissolves cleanly
 *                           at the exact pixel coordinates of its underlying element (0px drift!)
 *   - Stage 5 (5.30–6.40s): All 36 pure crystal arrows swoop in synchronized formation behind Claude大小姐 & vanish!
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
    const raw = String(ep.date || "2026-12-10");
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

  function buildRulerH() {
    let ticks = "";
    for (let x = 0; x <= 1896; x += 20) {
      const maj = x % 100 === 0;
      const h = maj ? 10 : 4;
      ticks += `<line x1="${x}" y1="24" x2="${x}" y2="${24 - h}" stroke="rgba(40,36,32,0.42)" stroke-width="1"/>`;
      if (maj && x > 0) {
        ticks += `<text x="${x + 3}" y="11" fill="rgba(40,36,32,0.68)" font-size="9" font-family="IBM Plex Mono, monospace">${x}</text>`;
      }
    }
    return `<svg width="100%" height="24" viewBox="0 0 1896 24" preserveAspectRatio="none">${ticks}</svg>`;
  }

  function buildRulerV() {
    let ticks = "";
    for (let y = 0; y <= 1000; y += 20) {
      const maj = y % 100 === 0;
      const w = maj ? 10 : 4;
      ticks += `<line x1="24" y1="${y}" x2="${24 - w}" y2="${y}" stroke="rgba(40,36,32,0.42)" stroke-width="1"/>`;
      if (maj && y > 0) {
        ticks += `<text x="11" y="${y + 10}" fill="rgba(40,36,32,0.68)" font-size="9" font-family="IBM Plex Mono, monospace" transform="rotate(-90 11 ${y + 10})">${y}</text>`;
      }
    }
    return `<svg width="24" height="100%" viewBox="0 0 24 1000" preserveAspectRatio="none">${ticks}</svg>`;
  }

  function easeOutCubic(p) {
    const t = S.clamp(p, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutCubic(p) {
    const t = S.clamp(p, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function createWfBox(parent, extraClass = "") {
    const el = document.createElement("div");
    el.className = `lg-wf-box ${extraClass}`.trim();
    el.innerHTML =
      `<div class="lg-wf-sheen"></div>` +
      `<div class="lg-dim-badge">0 × 0</div>`;
    parent.appendChild(el);
    return { el, dim: el.querySelector(".lg-dim-badge") };
  }

  class LiquidGlassIntro {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || null;
      this.rowEls = [];
      this.domWfs = [];
      this.colEls = [];
      this.atlas = null;
      this.colsCount = 2;
      this.allDoneMs = 5200;
      this._measured = false;
      this._ensureOpticsDefs();
      this._build();
      this._initFlock();
    }

    _ensureOpticsDefs() {
      const lg = global.__swarmLiquidGlass;
      if (!lg) return;
      if (!document.getElementById("swarm-lg-defs-host")) {
        const cfg = lg.sanitizeConfig({
          preset: "frosted",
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
      this.atlas = lg.createCursorAtlas(1.55);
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

      // 1. Sleek Top & Left Liquid Glass Rulers + 4 Snap Guides
      this.rulerTop = document.createElement("div");
      this.rulerTop.className = "lg-ruler-top";
      this.rulerTop.innerHTML = buildRulerH();
      this.layer.appendChild(this.rulerTop);

      this.rulerLeft = document.createElement("div");
      this.rulerLeft.className = "lg-ruler-left";
      this.rulerLeft.innerHTML = buildRulerV();
      this.layer.appendChild(this.rulerLeft);

      this.guides = [];
      for (const cls of ["lg-guide-v", "lg-guide-v", "lg-guide-h", "lg-guide-h"]) {
        const g = document.createElement("div");
        g.className = cls;
        this.layer.appendChild(g);
        this.guides.push(g);
      }

      // 2. Real-DOM-Matched Heavy Prism Liquid Glass Overlay Layer
      this.wfLayer = document.createElement("div");
      this.wfLayer.className = "lg-wf-layer";
      this.layer.appendChild(this.wfLayer);

      const inner = document.createElement("div");
      inner.className = "lg-cover-inner";
      this.layer.appendChild(inner);

      // 3. Real HTML Masthead Elements (populated temporarily for exact getBoundingClientRect measurement!)
      const { dotted, cnFull } = formatMastheadDates(this.ep);
      this.brandTitle = String(this.ep.channelTitle || "AI 日报");
      this.eyebrowLeftStr = "AI 日报 · AI DAILY";
      this.eyebrowRightStr = dotted;
      this.dateRightStr = cnFull;
      this.secHdStr = "本期看点";

      const masthead = document.createElement("div");
      masthead.className = "lg-masthead";
      masthead.innerHTML =
        `<div class="lg-eyebrow-row">` +
          `<span class="lg-eyebrow-l">${this.eyebrowLeftStr}</span>` +
          `<span class="lg-eyebrow-rule"></span>` +
          `<span class="lg-eyebrow-r">${this.eyebrowRightStr}</span>` +
        `</div>` +
        `<div class="lg-title-row">` +
          `<div class="lg-main-title">${this.brandTitle}</div>` +
          `<div class="lg-date-right">${this.dateRightStr}</div>` +
        `</div>`;
      inner.appendChild(masthead);
      this.mastheadEl = masthead;
      this.eyebrowRow = masthead.querySelector(".lg-eyebrow-row");
      this.eyebrowL = masthead.querySelector(".lg-eyebrow-l");
      this.eyebrowRule = masthead.querySelector(".lg-eyebrow-rule");
      this.eyebrowR = masthead.querySelector(".lg-eyebrow-r");
      this.titleRow = masthead.querySelector(".lg-title-row");
      this.mainTitleEl = masthead.querySelector(".lg-main-title");
      this.dateRightEl = masthead.querySelector(".lg-date-right");

      // 4. Section Heading
      this.secHdEl = document.createElement("div");
      this.secHdEl.className = "lg-section-hd";
      this.secHdEl.textContent = this.secHdStr;
      inner.appendChild(this.secHdEl);

      // 5. Adaptive 1/2/3-Column Directory
      const items = this._collectItems();
      const n = items.length;
      this.colsCount = n <= 6 ? 1 : (n <= 14 ? 2 : 3);

      this.viewport = document.createElement("div");
      this.viewport.className = "lg-toc-viewport";
      this.track = document.createElement("div");
      this.track.className = `lg-toc-track cols-${this.colsCount}`;

      this.colEls = [];
      for (let c = 0; c < this.colsCount; c++) {
        const col = document.createElement("div");
        col.className = "lg-toc-col";
        this.track.appendChild(col);
        this.colEls.push(col);
      }

      const perCol = Math.ceil(Math.max(1, n) / this.colsCount);
      let maxTypeEnd = 4800;

      items.forEach((it, idx) => {
        const colIdx = Math.min(this.colsCount - 1, Math.floor(idx / perCol));
        const rowInCol = idx - colIdx * perCol;

        const row = document.createElement("div");
        row.className = "lg-toc-row";
        row.innerHTML =
          `<span class="lg-toc-num">${it.num}</span>` +
          `<span class="lg-toc-title">${it.title}</span>` +
          `<span class="lg-toc-time">${it.timeStr}</span>`;
        this.colEls[colIdx].appendChild(row);

        // Parallel across columns!
        const dragStartMs = 1760 + rowInCol * 155 + colIdx * 75;
        const dragDur = 480;
        const typeStartMs = dragStartMs + 320;
        const typeDur = Math.min(920, Math.max(540, it.title.length * 26));
        maxTypeEnd = Math.max(maxTypeEnd, typeStartMs + typeDur + 120);

        this.rowEls.push({
          el: row,
          numEl: row.querySelector(".lg-toc-num"),
          titleEl: row.querySelector(".lg-toc-title"),
          timeEl: row.querySelector(".lg-toc-time"),
          numStr: it.num,
          fullTitle: it.title,
          timeStr: it.timeStr,
          idx, colIdx, rowInCol,
          dragStartMs, dragDur, typeStartMs, typeDur,
          rect: null, // populated via live getBoundingClientRect()!
        });
      });

      this.allDoneMs = Math.max(5050, Math.min(5450, maxTypeEnd));
      this.viewport.appendChild(this.track);
      inner.appendChild(this.viewport);

      // 6. Pure Liquid Glass Crystal Arrow Canvas
      this.canvas = document.createElement("canvas");
      this.canvas.className = "lg-cursor-canvas";
      this.canvas.width = 1920;
      this.canvas.height = 1024;
      this.layer.appendChild(this.canvas);
      this.ctx = this.canvas.getContext("2d");
    }

    /**
     * Measure EVERY real HTML element's exact pixel geometry on first render()
     * (after fonts & layout are live!) so every Heavy Liquid Glass box matches
     * its real HTML element 1:1 with 0px shift!
     */
    _measureExactDOMBoxes() {
      if (this._measured) return;
      const base = this.layer.getBoundingClientRect();
      if (!base || base.width < 100) return;
      this._measured = true;

      // Temporarily restore full strings & neutral transform to get true final rects
      this.track.style.transform = "translate3d(0, 0, 0)";
      this.eyebrowL.textContent = this.eyebrowLeftStr;
      this.eyebrowR.textContent = this.eyebrowRightStr;
      this.mainTitleEl.textContent = this.brandTitle;
      this.dateRightEl.textContent = this.dateRightStr;
      this.secHdEl.textContent = this.secHdStr;
      for (const r of this.rowEls) {
        r.el.style.transform = "none";
        r.numEl.textContent = r.numStr;
        r.titleEl.textContent = r.fullTitle;
        r.timeEl.textContent = r.timeStr;
      }

      const relRect = (el, pad = 0) => {
        const b = el.getBoundingClientRect();
        return {
          x: Math.round(b.left - base.left - pad),
          y: Math.round(b.top - base.top - pad),
          w: Math.max(16, Math.round(b.width + pad * 2)),
          h: Math.max(14, Math.round(b.height + pad * 2)),
        };
      };

      this.wfLayer.innerHTML = "";
      this.domWfs = [];
      const registerBox = (el, cls, startMs, dragDur, fadeOutMs, fadeDur, pad = 0, scrolls = false) => {
        const rect = relRect(el, pad);
        const box = createWfBox(this.wfLayer, cls);
        this.domWfs.push({ ...rect, box, startMs, dragDur, fadeOutMs, fadeDur, scrolls });
        return rect;
      };

      // Stage 1: Exact Macro DOM Containers (1:1 matched to real HTML elements — more nested Liquid Glass layers, ZERO dots!)
      registerBox(this.viewport, "", 450, 620, 2650, 360, 8, false);
      registerBox(this.mastheadEl, "", 480, 560, 2150, 300, 4, false);
      registerBox(this.titleRow, "is-row-wf", 520, 540, 2120, 280, 2, false);
      registerBox(this.eyebrowRow, "is-leaf-wf", 550, 440, 1750, 240, 3, false);
      registerBox(this.eyebrowL, "is-leaf-wf", 570, 380, 1700, 220, 2, false);
      registerBox(this.eyebrowR, "is-leaf-wf", 600, 360, 1740, 220, 2, false);
      registerBox(this.mainTitleEl, "", 600, 520, 2150, 260, 4, false);
      registerBox(this.dateRightEl, "", 640, 500, 2180, 260, 4, false);
      registerBox(this.secHdEl, "is-row-wf", 700, 440, 2240, 240, 4, false);

      this.colRects = [];
      this.colEls.forEach((col, ci) => {
        const cr = registerBox(col, "", 640 + ci * 95, 660, 2850 + ci * 90, 340, 6, true);
        this.colRects.push(cr);
      });

      // Stage 3: Exact Card Row + Nested Child DOM Elements (1:1 matched to EVERY row, num, title, time!)
      for (const r of this.rowEls) {
        const rowR = registerBox(r.el, "is-row-wf", r.dragStartMs, r.dragDur, r.typeStartMs + r.typeDur + 40, 240, 0, true);
        r.rect = rowR;
        // Nested real DOM child boxes inside the card!
        registerBox(r.numEl, "is-leaf-wf", r.dragStartMs + 140, 280, r.typeStartMs + 220, 200, 3, true);
        registerBox(r.titleEl, "is-leaf-wf", r.dragStartMs + 190, 340, r.typeStartMs + r.typeDur - 40, 220, 3, true);
        registerBox(r.timeEl, "is-leaf-wf", r.dragStartMs + 240, 280, r.typeStartMs + r.typeDur + 10, 200, 3, true);
      }
    }

    _initFlock() {
      this.flock = [];
      const count = 36;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + 0.2;
        const dist = 780 + (i % 4) * 150;
        this.flock.push({
          id: i,
          spawnX: 960 + Math.cos(ang) * dist,
          spawnY: 480 + Math.sin(ang) * (dist * 0.56),
          swirlAng: ang,
          swirlR: 42 + (i % 6) * 24,
          macroIdx: i % 7,
          rowIdx: this.rowEls.length > 0 ? (i % this.rowEls.length) : 0,
          gatherDelay: (i % 8) * 34,
          arcLift: -90 - (i % 5) * 44,
        });
      }
    }

    _drawCrystalArrow(ctx, x, y, scale, alpha, rippleProg) {
      if (alpha <= 0.01 || scale <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = S.clamp(alpha, 0, 1);

      if (rippleProg > 0 && rippleProg < 1) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rippleProg) * 0.90})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(x, y, 6 + rippleProg * 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(130, 215, 255, ${(1 - rippleProg) * 0.45})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, 14 + rippleProg * 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (this.atlas && this.atlas.arrow) {
        const a = this.atlas.arrow;
        ctx.drawImage(a.canvas, x - a.hx * scale, y - a.hy * scale, a.w * scale, a.h * scale);
      } else {
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, 21); ctx.lineTo(5.6, 16.5);
        ctx.lineTo(9.4, 24); ctx.lineTo(12.2, 22.6); ctx.lineTo(8.5, 15.2); ctx.lineTo(15.2, 15.2);
        ctx.closePath();
        ctx.fillStyle = "rgba(255,255,255,0.78)"; ctx.fill();
        ctx.strokeStyle = "rgba(48,58,72,0.74)"; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.restore();
    }

    render(tMs) {
      this._measureExactDOMBoxes();

      const gatherStart = this.allDoneMs + 150;
      const gatherDur = 920;
      const allVanishedMs = gatherStart + gatherDur + 280;

      // 1. Sleek Top & Left Liquid Glass Rulers
      const rOp = S.clamp((tMs - 120) / 320, 0, 1) * (tMs > gatherStart ? S.clamp(1 - (tMs - gatherStart) / 600, 0, 1) : 1);
      this.rulerTop.style.opacity = rOp.toFixed(3);
      this.rulerLeft.style.opacity = rOp.toFixed(3);

      // 2. Auto-scroll if directory overflows viewport
      let scrollOffset = 0;
      const trackH = this.track.scrollHeight || 0;
      const vpH = this.viewport.clientHeight || 620;
      const maxScroll = Math.max(0, trackH - vpH + 16);
      if (maxScroll > 8) {
        const sp = easeInOutCubic((tMs - (this.allDoneMs + 320)) / Math.max(1800, Math.min(4800, maxScroll * 5.2)));
        scrollOffset = maxScroll * sp;
        this.track.style.transform = `translate3d(0, ${(-scrollOffset).toFixed(1)}px, 0)`;
      } else {
        this.track.style.transform = "translate3d(0, 0, 0)";
      }

      // 3. Render ALL Real-DOM-Matched Heavy Prism Liquid Glass Boxes!
      for (const wf of this.domWfs) {
        if (tMs < wf.startMs || tMs > wf.fadeOutMs + wf.fadeDur) {
          wf.box.el.style.opacity = "0";
          continue;
        }
        const dp = easeOutCubic((tMs - wf.startMs) / wf.dragDur);
        const fo = tMs > wf.fadeOutMs ? 1 - S.clamp((tMs - wf.fadeOutMs) / wf.fadeDur, 0, 1) : 1;
        const cw = Math.max(12, Math.round(wf.w * dp));
        const ch = Math.max(10, Math.round(wf.h * dp));
        const dy = wf.scrolls ? wf.y - scrollOffset : wf.y;
        wf.box.el.style.left = `${wf.x}px`;
        wf.box.el.style.top = `${dy}px`;
        wf.box.el.style.width = `${cw}px`;
        wf.box.el.style.height = `${ch}px`;
        wf.box.el.style.opacity = (S.clamp(dp * 1.45, 0, 1) * fo).toFixed(3);
        wf.box.el.style.setProperty("--sweep", `${Math.round(((tMs - wf.startMs) / 1350) * 230 - 30)}%`);
        wf.box.dim.textContent = `${cw} × ${ch}`;
      }

      // 4. Live Masthead Typing (revealed strictly inside their exact DOM boxes!)
      const ebP = S.clamp((tMs - 1100) / 450, 0, 1);
      this.eyebrowRow.style.opacity = ebP > 0 ? "1" : "0";
      this.eyebrowL.textContent = this.eyebrowLeftStr.slice(0, Math.round(this.eyebrowLeftStr.length * S.clamp(ebP * 1.4, 0, 1)));
      this.eyebrowRule.style.transform = `scaleX(${S.clamp((ebP - 0.3) / 0.4, 0, 1).toFixed(3)})`;
      this.eyebrowR.textContent = this.eyebrowRightStr.slice(0, Math.round(this.eyebrowRightStr.length * S.clamp((ebP - 0.5) / 0.5, 0, 1)));

      const mtP = S.clamp((tMs - 1220) / 540, 0, 1);
      this.mainTitleEl.style.opacity = mtP > 0 ? "1" : "0";
      this.mainTitleEl.textContent = this.brandTitle.slice(0, Math.ceil(this.brandTitle.length * mtP));

      const dtP = S.clamp((tMs - 1280) / 600, 0, 1);
      this.dateRightEl.style.opacity = dtP > 0 ? "1" : "0";
      this.dateRightEl.textContent = this.dateRightStr.slice(0, Math.ceil(this.dateRightStr.length * dtP));

      const divAlpha = S.clamp((tMs - 1820) / 280, 0, 1) * 0.14;
      this.titleRow.style.borderBottomColor = `rgba(20, 20, 19, ${divAlpha.toFixed(3)})`;

      const shP = S.clamp((tMs - 1520) / 420, 0, 1);
      this.secHdEl.style.opacity = shP > 0 ? "1" : "0";
      this.secHdEl.textContent = this.secHdStr.slice(0, Math.ceil(this.secHdStr.length * shP));

      // 5. Real Card Rows (revealed strictly as their exact 1:1 DOM Liquid Glass box completes!)
      for (const r of this.rowEls) {
        if (tMs < r.dragStartMs + r.dragDur * 0.45) {
          r.el.style.opacity = "0";
          r.numEl.textContent = "";
          r.titleEl.textContent = "";
          r.timeEl.textContent = "";
          continue;
        }
        const visP = S.clamp((tMs - (r.dragStartMs + r.dragDur * 0.45)) / 240, 0, 1);
        const tp = S.clamp((tMs - r.typeStartMs) / r.typeDur, 0, 1);
        r.el.style.opacity = visP.toFixed(3);
        r.numEl.textContent = visP > 0.35 ? r.numStr : "";
        r.titleEl.textContent = tp > 0 ? r.fullTitle.slice(0, Math.max(1, Math.round(r.fullTitle.length * tp))) : "";
        r.timeEl.textContent = tp > 0.72 ? r.timeStr : "";
      }

      // 6. Snap Alignment Guides locked to real measured column & header coordinates!
      const gActive = tMs >= 480 && tMs < this.allDoneMs;
      const gOp = gActive ? Math.min(0.72, Math.sin(S.clamp((tMs - 480) / (this.allDoneMs - 480), 0, 1) * Math.PI) * 1.45) : 0;
      const col0X = this.colRects && this.colRects[0] ? this.colRects[0].x + 6 : 68;
      const col1X = this.colRects && this.colRects[1] ? this.colRects[1].x + 6 : 975;
      const col0Y = this.colRects && this.colRects[0] ? this.colRects[0].y + 6 : 212;
      this.guides[0].style.left = `${col0X}px`; this.guides[0].style.opacity = gOp.toFixed(3);
      this.guides[1].style.left = `${col1X}px`; this.guides[1].style.opacity = gOp.toFixed(3);
      this.guides[2].style.top = "144px"; this.guides[2].style.opacity = gOp.toFixed(3);
      this.guides[3].style.top = `${col0Y}px`; this.guides[3].style.opacity = gOp.toFixed(3);

      // 7. Render 36 Pure Crystal Arrows locked strictly to real measured DOM coordinates!
      const ctx = this.ctx;
      ctx.clearRect(0, 0, 1920, 1024);
      if (tMs > allVanishedMs) return;

      const claudeX = 1805, claudeY = 935;
      const macroCount = Math.min(7, this.domWfs.length);

      for (const cur of this.flock) {
        let x = cur.spawnX, y = cur.spawnY, scale = 1.0, alpha = 1.0, ripple = 0;

        if (tMs < 520) {
          const p = easeOutCubic(tMs / 480);
          const ang = cur.swirlAng + p * 1.6;
          x = cur.spawnX + (960 + Math.cos(ang) * cur.swirlR - cur.spawnX) * p;
          y = cur.spawnY + (470 + Math.sin(ang) * (cur.swirlR * 0.65) - cur.spawnY) * p;
          alpha = S.clamp(tMs / 140, 0, 1);
          scale = 0.85 + 0.18 * p;
        } else if (tMs < 1760 && macroCount > 0) {
          const wf = this.domWfs[cur.macroIdx % macroCount];
          const dp = easeOutCubic((tMs - wf.startMs) / wf.dragDur);
          const fp = easeOutCubic((tMs - 500) / 220);
          const sx2 = 960 + Math.cos(cur.swirlAng + 1.6) * cur.swirlR;
          const sy2 = 470 + Math.sin(cur.swirlAng + 1.6) * (cur.swirlR * 0.65);
          x = sx2 + (wf.x + wf.w * dp - sx2) * fp;
          y = sy2 + (wf.y + wf.h * dp - sy2) * fp;
          if (dp > 0.86) ripple = (dp - 0.86) / 0.14;
        } else if (tMs < gatherStart) {
          const r = this.rowEls[cur.rowIdx];
          if (r && r.rect) {
            const rect = r.rect;
            const approxW = Math.min(rect.w - 130, r.fullTitle.length * (this.colsCount === 1 ? 26 : 20));
            if (tMs < r.dragStartMs) {
              x = rect.x + 12;
              y = rect.y - scrollOffset + 8;
            } else if (tMs < r.dragStartMs + r.dragDur) {
              const dp = easeOutCubic((tMs - r.dragStartMs) / r.dragDur);
              x = rect.x + rect.w * dp;
              y = rect.y - scrollOffset + rect.h * (0.2 + 0.8 * dp);
              if (dp > 0.85) ripple = (dp - 0.85) / 0.15;
            } else if (tMs < r.typeStartMs + r.typeDur) {
              const tp = S.clamp((tMs - r.typeStartMs) / r.typeDur, 0, 1);
              x = rect.x + 56 + approxW * tp;
              y = rect.y - scrollOffset + rect.h * 0.55 + Math.sin(tMs * 0.055 + cur.id) * 2.5;
            } else {
              x = rect.x + 56 + approxW + 6;
              y = rect.y - scrollOffset + rect.h * 0.55;
              const aft = tMs - (r.typeStartMs + r.typeDur);
              if (aft < 300) ripple = aft / 300;
            }
          }
        } else {
          const r = this.rowEls[cur.rowIdx];
          let sx3 = 960, sy3 = 480;
          if (r && r.rect) {
            const approxW = Math.min(r.rect.w - 130, r.fullTitle.length * (this.colsCount === 1 ? 26 : 20));
            sx3 = r.rect.x + 56 + approxW + 6;
            sy3 = r.rect.y - scrollOffset + r.rect.h * 0.55;
          }
          const gp = easeInOutCubic((tMs - gatherStart - cur.gatherDelay) / gatherDur);
          const inv = 1 - gp;
          const mx = (sx3 + claudeX) * 0.52 + 80;
          const my = Math.min(sy3, claudeY) + cur.arcLift;
          x = inv * inv * sx3 + 2 * inv * gp * mx + gp * gp * claudeX;
          y = inv * inv * sy3 + 2 * inv * gp * my + gp * gp * claudeY;
          scale = Math.max(0.05, 1.0 - gp * 0.85);
          alpha = gp < 0.72 ? 1.0 : Math.max(0, 1 - (gp - 0.72) / 0.28);
        }

        this._drawCrystalArrow(ctx, x, y, scale, alpha, ripple);
      }
    }
  }

  global.LiquidGlassIntro = LiquidGlassIntro;
})(typeof window !== "undefined" ? window : globalThis);
