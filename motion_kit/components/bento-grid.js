/**
 * Bento Grid Renderer (bento-grid.js) — Strict 1:1 猫Feimao Visual Fidelity
 *
 * Matches ref_bento_4x2.png pixel-for-pixel in proportions, typography, 4-column palette,
 * crisp line-art SVG header icons (no emojis!), off-white #FAF8F3 cards, and soft terracotta inline pills.
 */
(function (global) {
  "use strict";

  const S = global.FeimaoSpring;

  const LAYOUT_AREAS = {
    "4x2":   { cols: 4, rows: 2 },
    "4+3":   { cols: 12, rows: 2, spans: [3, 3, 3, 3, 4, 4, 4] },
    "3x2":   { cols: 3, rows: 2 },
    "3+2+1": { cols: 6, rows: 3, spans: [2, 2, 2, 3, 3, 6] },
    "3+2":   { cols: 6, rows: 2, spans: [2, 2, 2, 3, 3] },
    "2x2":   { cols: 2, rows: 2 },
    "2+1":   { cols: 2, rows: 2, spans: [1, 1, 2] },
    "3x1":   { cols: 3, rows: 1 },
    "2x1":   { cols: 2, rows: 1 },
    "wide_table": { cols: 1, rows: 1 },
    "checklist":  { cols: 1, rows: 1 },
  };

  // Exact 4-column colors from ref_bento_4x2.png
  const COL_COLORS = ["#C85032", "#3A506B", "#7B5E3B", "#3E6B5C"];

  // Crisp 24x24 outline SVG icons mapped by Chinese card label
  const CARD_SVG_PATHS = {
    "核心": `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>`,
    "数据": `<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6"/>`,
    "要点": `<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 4v3m-1.5-1.5h3"/>`,
    "可用范围": `<circle cx="7.5" cy="15.5" r="3.5"/><path d="M10.2 13L19 4.5m-2.5 2.5l2.5 2.5"/>`,
    "性能": `<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>`,
    "连接耗时": `<path d="M9 3v4m6-4v4M7 7h10v4a5 5 0 0 1-10 0V7zm5 9v5"/>`,
    "接入": `<path d="M12 22v-5m-4-4V7a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0z"/><path d="M9 3v4m6-4v4"/>`,
    "试用方式": `<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 9h18M8 21h8M12 18v3"/>`,
    "委托假设": `<path d="M4 12h12m-4-4l4 4-4 4"/><rect x="17" y="6" width="4" height="12" rx="1"/>`,
    "背景": `<path d="M6 3h9l4 4v14H6V3zm8 0v5h5M9 12h6M9 16h4"/>`,
    "对比": `<path d="M4 18h16M7 14v-4m5 4V6m5 8v-6"/>`,
    "定价": `<path d="M6 4h12l3 5-9 11L3 9l3-5z"/><path d="M3 9h18"/>`,
    "特性": `<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>`,
    "原理": `<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3m-2.9-7.1l-2.1 2.1M7 17l-2.1 2.1M4.9 4.9L7 7m10 10l2.1 2.1"/>`,
    "安全": `<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9.5 12l2 2 3.5-3.5"/>`,
  };

  // Vector brand emblems so headline matches 1:1 ref_bento_4x2.png
  const BRAND_SVGS = {
    OpenAI: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#2B2623" stroke-width="1.6"><path d="M12 2.5a4.5 4.5 0 0 1 3.9 2.25l3.5 2a4.5 4.5 0 0 1 1.65 6.15l-2 3.5A4.5 4.5 0 0 1 12 21.5a4.5 4.5 0 0 1-3.9-2.25l-3.5-2A4.5 4.5 0 0 1 2.95 11.1l2-3.5A4.5 4.5 0 0 1 12 2.5z"/><circle cx="12" cy="12" r="3.2"/></svg>`,
    Google: `<svg width="42" height="42" viewBox="0 0 24 24" fill="none"><path d="M12 2.5C13.8 7.6 16.4 10.2 21.5 12c-5.1 1.8-7.7 4.4-9.5 9.5C10.2 16.4 7.6 13.8 2.5 12c5.1-1.8 7.7-4.4 9.5-9.5z" fill="#C85032" stroke="#2B2623" stroke-width="1.2"/></svg>`,
    Gemini: `<svg width="42" height="42" viewBox="0 0 24 24" fill="none"><path d="M12 2.5C13.8 7.6 16.4 10.2 21.5 12c-5.1 1.8-7.7 4.4-9.5 9.5C10.2 16.4 7.6 13.8 2.5 12c5.1-1.8 7.7-4.4 9.5-9.5z" fill="#3A506B"/></svg>`,
    Anthropic: `<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#C85032" stroke-width="2.2" stroke-linecap="round"><path d="M14.5 5l4.5 14M9.5 5L5 19M7 14h6.2"/></svg>`,
    Claude: `<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#C85032" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/></svg>`,
    DeepSeek: `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#3A506B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13c1.5-4.5 5.5-7 10.5-6.5 2.5.3 4.5 1.8 5.5 3.8-2.2.2-3.5 1.7-3.5 3.7 0 2.5-2.5 4.5-6.5 4.5C6.5 18.5 3.5 16 4 13z"/><circle cx="15" cy="10.5" r="1" fill="#3A506B"/></svg>`,
  };

  function pickLayout(item) {
    if (item.layout && LAYOUT_AREAS[item.layout]) return item.layout;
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
      this.cardEls = [];
      this._build();
    }

    _esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _colIndexForCard(idx, spec) {
      if (this.layoutName === "4x2") return idx % 4;
      if (this.layoutName === "3x2" || this.layoutName === "3x1") return idx % 3;
      if (this.layoutName === "2x2" || this.layoutName === "2x1") return idx % 2;
      if (this.layoutName === "4+3") return idx < 4 ? idx : (idx - 4);
      return idx % 4;
    }

    _cardSvg(label, color) {
      const p = CARD_SVG_PATHS[label] || CARD_SVG_PATHS["要点"];
      return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">${p}</svg>`;
    }

    _formatBody(text) {
      // Exact 1:1 soft-terracotta inline highlight pills on English brand / tech / model tokens
      const esc = this._esc(text);
      return esc.replace(
        /\b(OpenAI|Codex Cloud|Codex|Gemini 4 Neon|Gemini|Claude|DeepSeek|OIDC|Tailscale|Apache-2\.0|GitHub|GitLab|TTFT|KV|Agent|bug|API|Pro|Ultra)\b/g,
        `<span class="fm-hl">$1</span>`
      );
    }

    _build() {
      this.root.innerHTML = "";
      this.wrap = document.createElement("div");
      this.wrap.style.cssText =
        "position:absolute;inset:52px 72px 86px 72px;display:flex;flex-direction:column;will-change:transform,opacity;";

      // Headline row matching 1:1 ref_bento_4x2.png
      const head = document.createElement("div");
      head.style.cssText =
        "display:flex;align-items:center;justify-content:center;gap:14px;padding:24px 24px 22px 24px;flex-shrink:0;";
      const brandSvg = this.item.brandLogoSvg || BRAND_SVGS[this.item.brand] || BRAND_SVGS[this.item.shortLabel] || "";
      const logoHtml = brandSvg
        ? `<div style="display:flex;align-items:center;justify-content:center;flex-shrink:0;">${brandSvg}</div>`
        : "";
      head.innerHTML =
        logoHtml +
        `<h1 style="font-size:43px;font-weight:800;color:var(--fm-terracotta);letter-spacing:0.01em;line-height:1.2;text-align:center;max-width:1540px;">${this._esc(this.item.headline || "")}</h1>`;
      this.wrap.appendChild(head);
      this.headEl = head;

      // Grid / Table / Checklist
      const grid = document.createElement("div");
      const spec = LAYOUT_AREAS[this.layoutName];
      grid.style.cssText =
        `flex:1;display:grid;grid-template-columns:repeat(${spec.cols}, minmax(0, 1fr));` +
        `grid-template-rows:repeat(${spec.rows}, minmax(0, 1fr));gap:22px;min-height:0;padding-bottom:26px;`;

      this.cardEls = [];
      if (this.layoutName === "wide_table" && this.item.table) {
        const card = this._makeWideTableCard(this.item.table);
        grid.appendChild(card);
        this.cardEls.push(card);
      } else if (this.layoutName === "checklist" && this.item.checklist) {
        const card = this._makeChecklistCard(this.item.checklistTitle || "核心特性一览", this.item.checklist);
        grid.appendChild(card);
        this.cardEls.push(card);
      } else {
        const cards = this.item.cards || [];
        cards.forEach((c, idx) => {
          const card = document.createElement("div");
          const span = spec.spans && spec.spans[idx] ? spec.spans[idx] : 1;
          const colColor = COL_COLORS[this._colIndexForCard(idx, spec) % COL_COLORS.length];
          card.style.cssText =
            `grid-column:span ${span};position:relative;border-radius:22px;padding:24px 26px;` +
            `background:var(--fm-card-bg);border:1px solid rgba(255,255,255,0.85);` +
            `box-shadow:0 6px 22px rgba(48,38,28,0.06);` +
            `display:flex;flex-direction:column;justify-content:flex-start;overflow:hidden;will-change:transform,opacity;`;

          const bigText = cards.length <= 4;
          const labelText = c.label || "要点";
          card.innerHTML =
            `<div class="fm-card-active-bar" style="position:absolute;top:0;left:24px;right:24px;height:3px;border-radius:0 0 3px 3px;background:${colColor};opacity:0;"></div>` +
            `<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">` +
              this._cardSvg(labelText, colColor) +
              `<span style="font-size:${bigText ? 31 : 28}px;font-weight:800;color:${colColor};line-height:1.15;">${this._esc(labelText)}</span>` +
            `</div>` +
            `<div style="font-size:${bigText ? 25 : 22}px;line-height:1.54;color:var(--fm-ink-primary);font-weight:500;">${this._formatBody(c.body || "")}</div>`;
          grid.appendChild(card);
          this.cardEls.push(card);
        });
      }
      this.wrap.appendChild(grid);
      this.root.appendChild(this.wrap);
    }

    _makeWideTableCard(table) {
      const card = document.createElement("div");
      card.style.cssText =
        "border-radius:22px;padding:28px 34px;background:var(--fm-card-bg);border:1px solid rgba(255,255,255,0.85);" +
        "box-shadow:0 6px 22px rgba(48,38,28,0.06);display:flex;flex-direction:column;justify-content:center;";
      const headers = (table.headers || []).map((h) => `<th style="text-align:left;padding:15px 18px;font-size:21px;font-weight:800;color:var(--fm-terracotta);border-bottom:2px solid rgba(200,80,50,0.22);">${this._esc(h)}</th>`).join("");
      const rows = (table.rows || []).map((r, rIdx) => {
        const bg = rIdx % 2 === 1 ? "background:rgba(200,80,50,0.04);" : "";
        const cells = r.map((v, cIdx) => `<td style="padding:18px 18px;font-size:22px;font-weight:${cIdx === 0 ? 700 : 500};color:var(--fm-ink-primary);border-bottom:1px solid rgba(43,38,35,0.07);">${this._formatBody(v)}</td>`).join("");
        return `<tr style="${bg}">${cells}</tr>`;
      }).join("");
      card.innerHTML =
        (table.caption ? `<div style="font-size:20px;font-weight:700;color:#5C534C;margin-bottom:14px;">${this._esc(table.caption)}</div>` : "") +
        `<table style="width:100%;border-collapse:collapse;"><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
      return card;
    }

    _makeChecklistCard(title, items) {
      const card = document.createElement("div");
      card.style.cssText =
        "border-radius:22px;padding:30px 44px;background:var(--fm-card-bg);border:1px solid rgba(255,255,255,0.85);" +
        "box-shadow:0 6px 22px rgba(48,38,28,0.06);display:flex;flex-direction:column;justify-content:center;gap:16px;";
      const rows = items.map((line) =>
        `<div style="display:flex;align-items:center;gap:16px;padding:14px 20px;border-radius:14px;background:#FFFFFF;border:1px solid rgba(43,38,35,0.06);">` +
          `<span style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:#3E6B5C;color:#fff;font-weight:800;font-size:16px;flex-shrink:0;">✓</span>` +
          `<span style="font-size:23px;font-weight:600;color:var(--fm-ink-primary);">${this._formatBody(line)}</span>` +
        `</div>`
      ).join("");
      card.innerHTML = `<div style="font-size:26px;font-weight:800;color:var(--fm-ink-primary);margin-bottom:4px;">${this._esc(title)}</div>${rows}`;
      return card;
    }

    render(elapsedMs, activeCardIdx = -1, slideX = 0, dimProgress = 0) {
      const headSp = S.spring01(elapsedMs / 1000, 15.5, 0.80);
      // 1:1 ref_popup_xtweet: background stays crisp with only subtle dim (zero ugly muddy blur)
      this.wrap.style.opacity = (1 - dimProgress * 0.14).toFixed(3);
      this.wrap.style.transform = `translate3d(${slideX.toFixed(2)}px, 0, 0)`;

      this.headEl.style.opacity = S.smoothstep(0, 220, elapsedMs).toFixed(3);
      this.headEl.style.transform = `translate3d(0, ${((1 - headSp) * 14).toFixed(2)}px, 0)`;

      this.cardEls.forEach((card, idx) => {
        const delay = 60 + idx * 45;
        const dt = (elapsedMs - delay) / 1000;
        const sp = S.spring01(dt, 15.0, 0.76);
        const alpha = S.smoothstep(delay - 20, delay + 220, elapsedMs);
        const isActive = idx === activeCardIdx && dimProgress < 0.25;
        const lift = isActive ? -3 : 0;
        const sc = 0.94 + 0.06 * sp;
        card.style.opacity = alpha.toFixed(3);
        card.style.transform = `translate3d(0, ${((1 - sp) * 20 + lift).toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
        const bar = card.querySelector(".fm-card-active-bar");
        if (bar) bar.style.opacity = isActive ? "1" : "0";
      });
    }
  }

  global.BentoScene = BentoScene;
})(typeof window !== "undefined" ? window : globalThis);
