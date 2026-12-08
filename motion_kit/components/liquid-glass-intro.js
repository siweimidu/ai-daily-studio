/**
 * Page 1: 要点速览卡片 (liquid-glass-intro.js)
 *
 * Strict 1:1 猫Feimao Swarm-Cursors Layout + Unified Physical Transparent Liquid Glass Material:
 *   - Exact 1:1 top coordinate ruler (100..1800) + centered MM-DD AI资讯 headline with 320x50 pill
 *   - Exact 1:1 vertical center alignment snap guide + 2-column #FAF8F3 category overview cards
 *   - Progressive character-by-character typing of bullets framed by Liquid Glass selection boxes
 *   - 6 fluidly choreographed unified crystal-glass cursors (arrows + I-beams) with realistic
 *     diagonal glass specular light reflection, dual optical bevel rims, and smooth spring trails
 *     (ZERO rainbow multi-colored engineering boxes!).
 */
(function (global) {
  "use strict";

  const S = global.FeimaoSpring;

  const CAT_COLORS = ["#C85032", "#3A506B", "#7B5E3B", "#3E6B5C"];

  const CAT_ICON_PATHS = [
    // Robot / Agent outline icon (matching 1:1 ref_intro_cursors 智能体)
    `<path d="M12 2v3M7 8h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zm3 4v2m4-2v2M4 12h1m14 0h1"/>`,
    // Eye / Preview icon (前瞻与传闻 / 模型发布)
    `<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.8"/>`,
    // Layers / Dev Ecosystem icon
    `<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3zm-9 9l9 4.5 9-4.5m-18 4.5L12 21l9-4.5"/>`,
    // Sparkle / Industry icon
    `<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>`,
  ];

  class LiquidGlassIntro {
    constructor(containerEl, episode) {
      this.root = containerEl;
      this.ep = episode || {};
      this.cards = [];
      this.rows = [];
      this._build();
    }

    _esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _groupCategories() {
      const order = [];
      const map = new Map();
      for (const n of (this.ep.news || [])) {
        const cat = n.category || "要闻";
        if (!map.has(cat)) {
          map.set(cat, []);
          order.push(cat);
        }
        map.get(cat).push(n);
      }
      return order.map((name) => ({ name, items: map.get(name) }));
    }

    _balanceColumns(categories) {
      const left = [];
      const right = [];
      let wL = 0, wR = 0;
      for (const c of categories) {
        const w = 2 + (c.items ? c.items.length : 1);
        if (wL <= wR) {
          left.push(c);
          wL += w;
        } else {
          right.push(c);
          wR += w;
        }
      }
      return { left, right };
    }

    _buildRulerSvg() {
      let ticks = "";
      for (let x = 20; x <= 1756; x += 20) {
        const major = x % 100 === 0;
        const h = major ? 9 : 4;
        ticks += `<line x1="${x}" y1="22" x2="${x}" y2="${22 - h}" stroke="rgba(255,255,255,0.48)" stroke-width="1"/>`;
        if (major) {
          ticks += `<text x="${x}" y="11" text-anchor="middle" fill="rgba(255,255,255,0.85)" font-size="10" font-family="IBM Plex Mono, monospace">${x}</text>`;
        }
      }
      return `<svg class="lg-ruler-svg" viewBox="0 0 1776 22">${ticks}</svg>`;
    }

    _build() {
      this.root.innerHTML = "";
      this.layer = document.createElement("div");
      this.layer.className = "lg-intro-layer";
      this.root.appendChild(this.layer);

      // 1. Top Ruler Bar (1:1)
      this.rulerEl = document.createElement("div");
      this.rulerEl.className = "lg-ruler-bar";
      this.rulerEl.innerHTML = this._buildRulerSvg();
      this.layer.appendChild(this.rulerEl);

      // 2. Center Snap Alignment Guide
      this.alignGuide = document.createElement("div");
      this.alignGuide.className = "lg-align-guide";
      this.layer.appendChild(this.alignGuide);

      // 3. Headline + Physical Liquid Glass Selection Box + Dimension Pill (320 x 50)
      this.headWrap = document.createElement("div");
      this.headWrap.className = "lg-headline-wrap";
      const dateBadge = this.ep.dateBadge || "12-09 AI资讯";
      this.headWrap.innerHTML =
        `<div class="lg-glass-box" id="lgHeadBox">` +
          `<div class="lg-glass-sheen-clip"><div class="lg-glass-sheen" id="lgHeadSheen"></div></div>` +
          `<span class="lg-handle tl"></span><span class="lg-handle tr"></span>` +
          `<span class="lg-handle bl"></span><span class="lg-handle br"></span>` +
          `<div class="lg-headline-text">${this._esc(dateBadge)}</div>` +
        `</div>` +
        `<div class="lg-dim-pill" id="lgDimPill">320 × 50</div>`;
      this.layer.appendChild(this.headWrap);
      this.headBox = this.headWrap.querySelector("#lgHeadBox");
      this.headSheen = this.headWrap.querySelector("#lgHeadSheen");
      this.dimPill = this.headWrap.querySelector("#lgDimPill");

      // 4. Two-Column Category Cards Grid
      const cats = this._groupCategories();
      const { left, right } = this._balanceColumns(cats);

      this.gridEl = document.createElement("div");
      this.gridEl.className = "lg-cards-grid";
      const colL = document.createElement("div");
      colL.className = "lg-cat-col";
      const colR = document.createElement("div");
      colR.className = "lg-cat-col";

      this.cards = [];
      this.rows = [];
      let catSeq = 0;

      const mountCol = (list, colEl, colIdx) => {
        list.forEach((cat, rIdx) => {
          const idx = catSeq++;
          const color = CAT_COLORS[idx % CAT_COLORS.length];
          const iconPath = CAT_ICON_PATHS[idx % CAT_ICON_PATHS.length];
          const cardStart = 520 + colIdx * 320 + rIdx * 520;

          const card = document.createElement("div");
          card.className = "lg-cat-card";
          card.innerHTML =
            `<div class="lg-cat-head" style="color:${color};">` +
              `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath}</svg>` +
              `<span>${this._esc(cat.name)}</span>` +
            `</div>` +
            `<ul class="lg-cat-list"></ul>`;

          const ul = card.querySelector(".lg-cat-list");
          (cat.items || []).forEach((it, j) => {
            const fullText = (it.brand ? `${it.brand}: ` : "") + (it.tocSummary || it.headline || "");
            const rowStart = cardStart + 220 + j * 420;
            const rowTypeDur = Math.min(1350, Math.max(680, fullText.length * 36));
            const li = document.createElement("li");
            li.className = "lg-row-wrap";
            li.innerHTML =
              `<div class="lg-row-glass">` +
                `<div class="lg-glass-sheen-clip"><div class="lg-glass-sheen"></div></div>` +
                `<span class="lg-handle tl"></span><span class="lg-handle tr"></span>` +
                `<span class="lg-handle bl"></span><span class="lg-handle br"></span>` +
              `</div>` +
              `<div class="lg-row-text"><span class="lg-row-bullet">•</span><span class="lg-row-typed"></span><span class="lg-inline-caret" style="display:inline-flex;vertical-align:middle;margin-left:2px;opacity:0;"><svg width="14" height="26" viewBox="0 0 14 26" style="filter:drop-shadow(0 3px 5px rgba(34,28,22,0.22));"><rect x="1" y="1" width="12" height="24" rx="4" fill="rgba(255,255,255,0.68)" stroke="rgba(255,255,255,0.96)" stroke-width="1"/><path d="M4 4 H10 M7 4 V22 M4 22 H10" stroke="rgba(48,58,72,0.88)" stroke-width="1.8" stroke-linecap="round"/><path d="M4 4 H10 M7 4 V22 M4 22 H10" stroke="#FFFFFF" stroke-width="0.8" stroke-linecap="round" opacity="0.85"/></svg></span></div>`;
            ul.appendChild(li);

            this.rows.push({
              li,
              colIdx,
              rowIdx: rIdx,
              itemIdx: j,
              glassBox: li.querySelector(".lg-row-glass"),
              sheen: li.querySelector(".lg-glass-sheen"),
              typedEl: li.querySelector(".lg-row-typed"),
              caretEl: li.querySelector(".lg-inline-caret"),
              fullText,
              startMs: rowStart,
              typeDur: rowTypeDur,
            });
          });

          colEl.appendChild(card);
          this.cards.push({ el: card, colIdx, rowIdx: rIdx, startMs: cardStart });
        });
      };

      mountCol(left, colL, 0);
      mountCol(right, colR, 1);
      this.gridEl.appendChild(colL);
      this.gridEl.appendChild(colR);
      this.layer.appendChild(this.gridEl);

      // 5. Unified Crystal-Glass Swarm Cursors SVG (0 rainbow! All optical glass w/ specular reflection)
      this.cursorSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      this.cursorSvg.setAttribute("viewBox", "0 0 1920 972");
      this.cursorSvg.classList.add("lg-cursor-overlay");
      this.cursorSvg.innerHTML =
        `<defs>` +
          `<linearGradient id="glassBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">` +
            `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.88"/>` +
            `<stop offset="45%" stop-color="#EEF4FA" stop-opacity="0.46"/>` +
            `<stop offset="78%" stop-color="#DCE6F2" stop-opacity="0.34"/>` +
            `<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.72"/>` +
          `</linearGradient>` +
          `<linearGradient id="glassSpecular" x1="0%" y1="0%" x2="100%" y2="85%">` +
            `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.98"/>` +
            `<stop offset="48%" stop-color="#FFFFFF" stop-opacity="0.32"/>` +
            `<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.02"/>` +
          `</linearGradient>` +
          `<filter id="glassCursorShadow" x="-40%" y="-40%" width="190%" height="190%">` +
            `<feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#221C16" flood-opacity="0.22"/>` +
          `</filter>` +
        `</defs>` +
        `<g id="lgCursorsGroup"></g>`;
      this.layer.appendChild(this.cursorSvg);
      this.cursorsG = this.cursorSvg.querySelector("#lgCursorsGroup");

      // 4 coordinated crystal-glass arrow cursors gliding across headline & category cards
      this.cursorRoutes = [
        {
          kind: "arrow", delay: 100,
          pts: [{ x: 750, y: 175 }, { x: 842, y: 118 }, { x: 826, y: 136 }, { x: 912, y: 112 }, { x: 1038, y: 88 }],
        },
        {
          kind: "arrow", delay: 220,
          pts: [{ x: 1190, y: 205 }, { x: 1048, y: 118 }, { x: 1018, y: 110 }, { x: 1160, y: 230 }, { x: 1460, y: 218 }],
        },
        {
          kind: "arrow", delay: 780,
          pts: [{ x: 240, y: 310 }, { x: 520, y: 215 }, { x: 780, y: 220 }, { x: 640, y: 350 }, { x: 420, y: 410 }],
        },
        {
          kind: "arrow", delay: 1350,
          pts: [{ x: 1520, y: 650 }, { x: 1320, y: 480 }, { x: 1090, y: 390 }, { x: 860, y: 310 }, { x: 960, y: 142 }],
        },
      ];
    }

    _arrowSvg(x, y, angleDeg, scale, opacity, sheenShift) {
      return (
        `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(${scale.toFixed(3)})" opacity="${opacity.toFixed(3)}" filter="url(#glassCursorShadow)">` +
          `<path d="M2 2 L2 29 L9.5 22 L15 33 L19.5 31 L14 20 L23.5 20 Z" fill="url(#glassBodyGrad)" stroke="rgba(68,82,98,0.52)" stroke-width="1.35" stroke-linejoin="round"/>` +
          `<path d="M3.4 4.2 L3.4 25.8 L9.2 20.2 L15.4 30.8 L17.6 29.8 L12.2 18.6 L20.6 18.6 Z" fill="none" stroke="rgba(255,255,255,0.95)" stroke-width="1" stroke-linejoin="round"/>` +
          `<path d="M3.5 4.5 L12.5 17.5 L7.2 19.5 L3.5 14 Z" fill="url(#glassSpecular)" opacity="${(0.65 + 0.35 * sheenShift).toFixed(2)}"/>` +
        `</g>`
      );
    }

    _ibeamSvg(x, y, scale, opacity) {
      return (
        `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${scale.toFixed(3)})" opacity="${opacity.toFixed(3)}" filter="url(#glassCursorShadow)">` +
          `<rect x="-6" y="-14" width="12" height="28" rx="4" fill="url(#glassBodyGrad)" stroke="rgba(255,255,255,0.92)" stroke-width="1"/>` +
          `<path d="M-4 -11 H4 M0 -11 V11 M-4 11 H4" stroke="rgba(48,58,72,0.82)" stroke-width="2" stroke-linecap="round"/>` +
          `<path d="M-4 -11 H4 M0 -11 V11 M-4 11 H4" stroke="#FFFFFF" stroke-width="0.9" stroke-linecap="round" opacity="0.85"/>` +
        `</g>`
      );
    }

    render(tMs, totalIntroMs) {
      // 1. Top ruler & center align guide
      const uiIn = S.smoothstep(0, 320, tMs);
      this.rulerEl.style.opacity = uiIn.toFixed(3);
      const guidePulse = (1 - S.smoothstep(totalIntroMs - 900, totalIntroMs - 200, tMs)) * S.smoothstep(80, 420, tMs);
      this.alignGuide.style.opacity = guidePulse.toFixed(3);

      // 2. Headline spring + glass sheen sweep + dimension pill
      const hSp = S.spring01((tMs - 80) / 1000, 14.0, 0.72);
      const hAl = S.smoothstep(60, 420, tMs);
      this.headWrap.style.opacity = hAl.toFixed(3);
      this.headWrap.style.transform = `translate3d(-50%, ${((1 - hSp) * 20).toFixed(2)}px, 0) scale(${(0.92 + 0.08 * hSp).toFixed(4)})`;

      const headSheenU = S.clamp((tMs % 3400) / 1400, 0, 1);
      this.headSheen.style.transform = `translateX(${(-160 + headSheenU * 360).toFixed(1)}%)`;

      const settleOut = 1 - S.smoothstep(totalIntroMs - 1100, totalIntroMs - 300, tMs);
      this.dimPill.style.opacity = (hAl * settleOut).toFixed(3);
      for (const h of this.headBox.querySelectorAll(".lg-handle")) {
        h.style.opacity = (hAl * settleOut).toFixed(3);
      }

      // 3. Category cards reveal with crisp spring
      for (const c of this.cards) {
        const dt = (tMs - c.startMs) / 1000;
        const sp = S.spring01(dt, 14.5, 0.74);
        const al = S.smoothstep(c.startMs - 30, c.startMs + 280, tMs);
        c.el.style.opacity = al.toFixed(3);
        c.el.style.transform = `translate3d(0, ${((1 - sp) * 24).toFixed(2)}px, 0) scale(${(0.95 + 0.05 * sp).toFixed(4)})`;
      }

      // 4. Progressive character typing + active Physical Liquid Glass row selection frame
      for (const row of this.rows) {
        const rel = tMs - row.startMs;
        if (rel < 0) {
          row.li.style.opacity = "0";
          row.typedEl.textContent = "";
          row.glassBox.style.opacity = "0";
          continue;
        }
        const al = S.smoothstep(0, 180, rel);
        row.li.style.opacity = al.toFixed(3);
        const typeProg = S.easeOutCubic(S.clamp(rel / row.typeDur, 0, 1));
        const charCount = Math.max(1, Math.round(row.fullText.length * typeProg));
        row.typedEl.textContent = row.fullText.slice(0, charCount);

        // Show physical liquid-glass selection frame + inline crystal caret while typing, then settle softly
        const isTyping = rel < row.typeDur + 650;
        const boxOp = isTyping
          ? S.smoothstep(0, 140, rel) * (1 - S.smoothstep(row.typeDur + 260, row.typeDur + 650, rel))
          : 0;
        row.glassBox.style.opacity = (boxOp * settleOut).toFixed(3);
        if (row.caretEl) {
          row.caretEl.style.opacity = (boxOp * settleOut).toFixed(3);
        }
        if (boxOp > 0.02) {
          const su = S.clamp(rel / (row.typeDur + 300), 0, 1);
          row.sheen.style.transform = `translateX(${(-150 + su * 340).toFixed(1)}%)`;
        }
      }

      // 5. Unified Crystal-Glass Swarm Cursors
      const cursorFadeOut = 1 - S.smoothstep(totalIntroMs - 1100, totalIntroMs - 320, tMs);
      if (cursorFadeOut <= 0.01) {
        this.cursorsG.innerHTML = "";
        return;
      }

      let html = "";
      const sheenWave = 0.5 + 0.5 * Math.sin(tMs * 0.0042);
      for (const rt of this.cursorRoutes) {
        const local = tMs - rt.delay;
        if (local < 0) continue;
        const cIn = S.smoothstep(0, 260, local);
        const u = S.easeInOutCubic(S.clamp(local / Math.max(2600, totalIntroMs - rt.delay - 600), 0, 1));
        const p = S.evalPath2D(rt.pts, u);
        const pNext = S.evalPath2D(rt.pts, Math.min(1, u + 0.025));
        const vx = pNext.x - p.x;
        const tilt = S.clamp(vx * 0.35, -14, 14);
        const op = cIn * cursorFadeOut;

        if (rt.kind === "ibeam") {
          html += this._ibeamSvg(p.x, p.y, 1.0, op);
        } else {
          html += this._arrowSvg(p.x, p.y, tilt, 1.22, op, sheenWave);
        }
      }
      this.cursorsG.innerHTML = html;
    }
  }

  global.LiquidGlassIntro = LiquidGlassIntro;
})(typeof window !== "undefined" ? window : globalThis);
