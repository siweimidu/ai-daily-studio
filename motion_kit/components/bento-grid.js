/**
 * Bento Grid Renderer (bento-grid.js) — 100% Pixel-Accurate 1:1 AI Daily Studio Fidelity
 *
 * Replicates exact card sizing (content-hugging height, NOT stretched empty boxes!),
 * exact typography (54px headline, 35-38px 4-col headers, 26-30px dense body text),
 * exact 4x2 (4x422px, 28px/30px gaps) and 2x1 (centered 2x572px) geometry,
 * and exact 1:1 page-to-page transition:
 *   - Exit: right-to-left column-staggered blur-dissolve (blur 0->12px, scale 1->0.94)
 *   - Enter: headline de-blur + brand icon left glide + staggered card blur-bloom
 */
(function (global) {
  "use strict";

  const S = global.MotionSpring;

  const LAYOUT_SPECS = {
    "4x2":        { cols: 4, width: 1774, gap: "30px 28px", pad: "26px 28px", radius: 26, headSz: 34, bodySz: 25.5 },
    "4+3":        { cols: 12, spans: [3, 3, 3, 3, 4, 4, 4], width: 1774, gap: "28px 26px", pad: "24px 26px", radius: 26, headSz: 33, bodySz: 25 },
    "3x2":        { cols: 3, width: 1620, gap: "28px 28px", pad: "28px 30px", radius: 26, headSz: 35, bodySz: 26.5 },
    "3+2+1":      { cols: 6, spans: [2, 2, 2, 3, 3, 6], width: 1620, gap: "24px 26px", pad: "22px 26px", radius: 24, headSz: 33, bodySz: 25 },
    "3+2":        { cols: 6, spans: [2, 2, 2, 3, 3], width: 1620, gap: "28px 28px", pad: "28px 30px", radius: 26, headSz: 35, bodySz: 27 },
    "2x2":        { cols: 2, width: 1260, gap: "30px 30px", pad: "30px 34px", radius: 26, headSz: 36, bodySz: 28 },
    "2+1":        { cols: 2, spans: [1, 1, 2], width: 1260, gap: "28px 30px", pad: "28px 32px", radius: 26, headSz: 36, bodySz: 28 },
    "3x1":        { cols: 3, width: 1560, gap: "28px", pad: "30px 30px", radius: 26, headSz: 36, bodySz: 28 },
    "2x1":        { cols: 2, width: 1172, gap: "28px", pad: "32px 34px", radius: 26, headSz: 38, bodySz: 29.5 },
    "wide_table": { cols: 1, width: 1580, gap: "0px", pad: "30px 38px", radius: 26, headSz: 32, bodySz: 24 },
    "checklist":  { cols: 1, width: 1460, gap: "0px", pad: "32px 42px", radius: 26, headSz: 34, bodySz: 26 },
  };

  const COL_COLORS = ["#CD5632", "#3A506B", "#7B5E3B", "#3E6B5C"];

  const CARD_SVG_PATHS = {
    "核心": `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>`,
    "数据": `<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6"/>`,
    "要点": `<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 4v3m-1.5-1.5h3"/>`,
    "可用范围": `<circle cx="7.5" cy="15.5" r="3.5"/><path d="M10.2 13L19 4.5m-2.5 2.5l2.5 2.5"/>`,
    "性能": `<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>`,
    "连接耗时": `<path d="M9 3v4m6-4v4M7 7h10v4a5 5 0 0 1-10 0V7zm5 9v5"/>`,
    "接入": `<path d="M12 22v-5m-4-4V7a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0z"/><path d="M9 3v4m6-4v4"/>`,
    "试用方式": `<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 9h18M8 21h8M12 18v3"/>`,
    "委托假设": `<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>`,
    "背景": `<path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/>`,
    "对比": `<path d="M4 18h16M7 14v-4m5 4V6m5 8v-6"/>`,
    "定价": `<path d="M6 4h12l3 5-9 11L3 9l3-5z"/><path d="M3 9h18"/>`,
    "特性": `<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>`,
    "原理": `<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3m-2.9-7.1l-2.1 2.1M7 17l-2.1 2.1M4.9 4.9L7 7m10 10l2.1 2.1"/>`,
    "安全": `<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9.5 12l2 2 3.5-3.5"/>`,
    "来源": `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
  };

  const BRAND_SVGS = {
    OpenAI: `<svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#2B2623" stroke-width="1.65"><path d="M12 2.5a4.5 4.5 0 0 1 3.9 2.25l3.5 2a4.5 4.5 0 0 1 1.65 6.15l-2 3.5A4.5 4.5 0 0 1 12 21.5a4.5 4.5 0 0 1-3.9-2.25l-3.5-2A4.5 4.5 0 0 1 2.95 11.1l2-3.5A4.5 4.5 0 0 1 12 2.5z"/><circle cx="12" cy="12" r="3.2"/></svg>`,
    Google: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none"><path d="M12 2.5C13.8 7.6 16.4 10.2 21.5 12c-5.1 1.8-7.7 4.4-9.5 9.5C10.2 16.4 7.6 13.8 2.5 12c5.1-1.8 7.7-4.4 9.5-9.5z" fill="#CD5632" stroke="#2B2623" stroke-width="1.2"/></svg>`,
    Gemini: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none"><path d="M12 2.5C13.8 7.6 16.4 10.2 21.5 12c-5.1 1.8-7.7 4.4-9.5 9.5C10.2 16.4 7.6 13.8 2.5 12c5.1-1.8 7.7-4.4 9.5-9.5z" fill="#3A506B"/></svg>`,
    Anthropic: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#CD5632" stroke-width="2.2" stroke-linecap="round"><path d="M14.5 5l4.5 14M9.5 5L5 19M7 14h6.2"/></svg>`,
    Claude: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#CD5632" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/></svg>`,
    DeepSeek: `<svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="#3A506B" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13c1.5-4.5 5.5-7 10.5-6.5 2.5.3 4.5 1.8 5.5 3.8-2.2.2-3.5 1.7-3.5 3.7 0 2.5-2.5 4.5-6.5 4.5C6.5 18.5 3.5 16 4 13z"/><circle cx="15" cy="10.5" r="1" fill="#3A506B"/></svg>`,
    Grok: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#2B2623" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M6 18L18 6"/></svg>`,
  };

  function pickLayout(item) {
    if (item.layout && LAYOUT_SPECS[item.layout]) return item.layout;
    if (item.table && item.table.rows && item.table.rows.length) return "wide_table";
    if (item.checklist && item.checklist.length) return "checklist";
    const n = (item.cards || []).length;
    if (n >= 8) return "4x2";
    if (n === 7) return "4+3";
    if (n === 6) return "3x2";
    if (n === 5) return "3+2";
    if (n === 4) return "2x2";
    if (n === 3) return "2+1";
    return "2x1";
  }

  class BentoScene {
    constructor(containerEl, item, options) {
      this.root = containerEl;
      this.item = item;
      this.opts = options || {};
      this.layoutName = pickLayout(item);
      this.spec = LAYOUT_SPECS[this.layoutName];
      this.cardEls = [];
      this.cardCols = [];
      this._build();
    }

    _esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _colIndexForCard(idx) {
      if (this.layoutName === "4x2") return idx % 4;
      if (this.layoutName === "3x2" || this.layoutName === "3x1") return idx % 3;
      if (this.layoutName === "2x2" || this.layoutName === "2x1") return idx % 2;
      if (this.layoutName === "4+3") return idx < 4 ? idx : (idx - 4);
      return idx % 4;
    }

    _cardSvg(label, color, sz) {
      const p = CARD_SVG_PATHS[label] || CARD_SVG_PATHS["要点"];
      return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">${p}</svg>`;
    }

    _formatBody(text) {
      const esc = this._esc(text);
      return esc.replace(
        /\b(OpenAI|Codex Cloud|Codex|Gemini 4 Neon|Gemini|Claude|DeepSeek|Grok Bot|Grok|OIDC|Tailscale|Apache-2\.0|GitHub|GitLab|TTFT|KV|Agent|Slack|bug|API|Pro|Ultra|Oct \d+|Nov \d+)\b/g,
        `<span class="ad-hl">$1</span>`
      );
    }

    _build() {
      this.root.innerHTML = "";
      this.wrap = document.createElement("div");
      // Strictly centered inside open canvas above black serif subtitle bar (no top progress bar)
      this.wrap.style.cssText =
        "position:absolute;top:24px;bottom:56px;left:0;right:0;padding:12px 72px 116px 72px;" +
        "display:flex;flex-direction:column;align-items:center;justify-content:center;will-change:transform,opacity;";

      // Headline Row (exact 54px terracotta + gliding brand logo)
      const head = document.createElement("div");
      head.style.cssText =
        "display:flex;align-items:center;justify-content:center;gap:16px;margin-bottom:28px;flex-shrink:0;";
      const brandSvg = this.item.brandLogoSvg || BRAND_SVGS[this.item.brand] || BRAND_SVGS[this.item.shortLabel] || "";
      this.brandLogoEl = document.createElement("div");
      this.brandLogoEl.style.cssText = "display:flex;align-items:center;justify-content:center;flex-shrink:0;";
      this.brandLogoEl.innerHTML = brandSvg;

      this.headTitleEl = document.createElement("h1");
      this.headTitleEl.style.cssText =
        "font-family:var(--ad-font-serif);font-size:52px;font-weight:700;color:var(--ad-terracotta);letter-spacing:-0.01em;line-height:1.15;text-align:center;max-width:1620px;";
      this.headTitleEl.textContent = this.item.headline || "";

      if (brandSvg) head.appendChild(this.brandLogoEl);
      head.appendChild(this.headTitleEl);
      this.wrap.appendChild(head);
      this.headEl = head;

      // Grid / Table / Checklist with natural content-hugging auto height (ZERO giant empty stretched cards!)
      const grid = document.createElement("div");
      const sp = this.spec;
      grid.style.cssText =
        `width:${sp.width}px;max-width:100%;display:grid;grid-template-columns:repeat(${sp.cols}, minmax(0, 1fr));` +
        `grid-auto-rows:auto;gap:${sp.gap};align-items:stretch;`;

      this.cardEls = [];
      this.cardCols = [];
      if (this.layoutName === "wide_table" && this.item.table) {
        const card = this._makeWideTableCard(this.item.table, sp);
        grid.appendChild(card);
        this.cardEls.push(card);
        this.cardCols.push(0);
      } else if (this.layoutName === "checklist" && this.item.checklist) {
        const card = this._makeChecklistCard(this.item.checklistTitle || "核心特性一览", this.item.checklist, sp);
        grid.appendChild(card);
        this.cardEls.push(card);
        this.cardCols.push(0);
      } else {
        const cards = this.item.cards || [];
        cards.forEach((c, idx) => {
          const card = document.createElement("div");
          const span = sp.spans && sp.spans[idx] ? sp.spans[idx] : 1;
          const colIdx = this._colIndexForCard(idx);
          const colColor = COL_COLORS[colIdx % COL_COLORS.length];
          card.style.cssText =
            `grid-column:span ${span};position:relative;border-radius:${sp.radius}px;padding:${sp.pad};` +
            `background:var(--ad-card-bg);border:1px solid rgba(255,255,255,0.92);` +
            `box-shadow:0 8px 28px rgba(48,38,28,0.08);` +
            `display:flex;flex-direction:column;justify-content:flex-start;will-change:transform,opacity,filter;`;

          const labelText = c.label || "要点";
          card.innerHTML =
            `<div style="display:flex;align-items:center;gap:11px;margin-bottom:12px;">` +
              this._cardSvg(labelText, colColor, Math.round(sp.headSz * 0.96)) +
              `<span style="font-size:${sp.headSz}px;font-weight:800;color:${colColor};line-height:1.15;">${this._esc(labelText)}</span>` +
            `</div>` +
            `<div style="font-size:${sp.bodySz}px;line-height:1.48;color:var(--ad-ink-primary);font-weight:500;">${this._formatBody(c.body || "")}</div>`;
          grid.appendChild(card);
          this.cardEls.push(card);
          this.cardCols.push(colIdx);
        });
      }
      this.wrap.appendChild(grid);
      this.root.appendChild(this.wrap);
    }

    _makeWideTableCard(table, sp) {
      const card = document.createElement("div");
      card.style.cssText =
        `border-radius:${sp.radius}px;padding:${sp.pad};background:var(--ad-card-bg);border:1px solid rgba(255,255,255,0.92);` +
        `box-shadow:0 8px 28px rgba(48,38,28,0.08);display:flex;flex-direction:column;`;
      const headers = (table.headers || []).map((h) => `<th style="text-align:left;padding:16px 20px;font-size:23px;font-weight:800;color:var(--ad-terracotta);border-bottom:2px solid rgba(205,86,50,0.24);">${this._esc(h)}</th>`).join("");
      const rows = (table.rows || []).map((r, rIdx) => {
        const bg = rIdx % 2 === 1 ? "background:rgba(205,86,50,0.04);" : "";
        const cells = r.map((v, cIdx) => `<td style="padding:18px 20px;font-size:24px;font-weight:${cIdx === 0 ? 700 : 500};color:var(--ad-ink-primary);border-bottom:1px solid rgba(43,38,35,0.08);">${this._formatBody(v)}</td>`).join("");
        return `<tr style="${bg}">${cells}</tr>`;
      }).join("");
      card.innerHTML =
        (table.caption ? `<div style="font-size:22px;font-weight:700;color:#5C534C;margin-bottom:14px;">${this._esc(table.caption)}</div>` : "") +
        `<table style="width:100%;border-collapse:collapse;"><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
      return card;
    }

    _makeChecklistCard(title, items, sp) {
      const card = document.createElement("div");
      card.style.cssText =
        `border-radius:${sp.radius}px;padding:${sp.pad};background:var(--ad-card-bg);border:1px solid rgba(255,255,255,0.92);` +
        `box-shadow:0 8px 28px rgba(48,38,28,0.08);display:flex;flex-direction:column;gap:16px;`;
      const rows = items.map((line) =>
        `<div style="display:flex;align-items:center;gap:16px;padding:14px 20px;border-radius:14px;background:#FFFFFF;border:1px solid rgba(43,38,35,0.06);">` +
          `<span style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;background:#3E6B5C;color:#fff;font-weight:800;font-size:17px;flex-shrink:0;">✓</span>` +
          `<span style="font-size:25px;font-weight:600;color:var(--ad-ink-primary);">${this._formatBody(line)}</span>` +
        `</div>`
      ).join("");
      card.innerHTML = `<div style="font-size:28px;font-weight:800;color:var(--ad-ink-primary);margin-bottom:4px;">${this._esc(title)}</div>${rows}`;
      return card;
    }

    render(elapsedMs, activeCardIdx = -1, dimProgress = 0) {
      this.wrap.style.opacity = (1 - dimProgress * 0.14).toFixed(3);
      this.wrap.style.transform = "none";

      // Headline de-blur + brand SVG glide in from left (exact 1:1 page_trans_intro_to_news1)
      const hAlpha = S.smoothstep(40, 320, elapsedMs);
      const hBlur = (1 - S.smoothstep(40, 380, elapsedMs)) * 10;
      const logoGlide = S.easeOutCubic(S.clamp((elapsedMs - 80) / 380, 0, 1));
      this.headEl.style.opacity = hAlpha.toFixed(3);
      this.headEl.style.filter = hBlur > 0.1 ? `blur(${hBlur.toFixed(2)}px)` : "none";
      this.brandLogoEl.style.transform = `translate3d(${((1 - logoGlide) * -44).toFixed(2)}px, 0, 0)`;

      // Staggered card blur-bloom entrance (exact 1:1 true_news1_to_news2)
      this.cardEls.forEach((card, idx) => {
        const delay = 140 + idx * 80;
        const u = S.easeOutCubic(S.clamp((elapsedMs - delay) / 340, 0, 1));
        const alpha = S.smoothstep(delay, delay + 260, elapsedMs);
        const blurPx = (1 - u) * 10;
        const sc = 0.92 + 0.08 * u;
        const ty = (1 - u) * 14;
        card.style.opacity = alpha.toFixed(3);
        card.style.filter = blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "none";
        card.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
      });
    }

    /**
     * Exact 1:1 AI Daily Studio exit choreography: right-to-left column-staggered blur dissolve!
     * @param {number} exitU - 0..1 across ~340ms exit window
     */
    renderExit(exitU) {
      const u = S.clamp(exitU, 0, 1);
      const maxCol = Math.max(0, ...this.cardCols);
      const hOut = 1 - S.smoothstep(0.15, 0.85, u);
      this.headEl.style.opacity = hOut.toFixed(3);
      this.headEl.style.filter = `blur(${(u * 10).toFixed(2)}px)`;

      this.cardEls.forEach((card, idx) => {
        const colFromRight = maxCol - (this.cardCols[idx] || 0);
        const st = colFromRight * 0.12;
        const cu = S.easeOutCubic(S.clamp((u - st) / 0.58, 0, 1));
        card.style.opacity = (1 - cu).toFixed(3);
        card.style.filter = cu > 0.01 ? `blur(${(cu * 12).toFixed(2)}px)` : "none";
        card.style.transform = `scale(${(1 - cu * 0.06).toFixed(4)})`;
      });
    }
  }

  global.BentoScene = BentoScene;
})(typeof window !== "undefined" ? window : globalThis);
