/**
 * Evidence Popup Engine (evidence-popup.js) — 1:1 猫Feimao Modal Fidelity
 *
 * Matches ref_popup_xtweet.png:
 *   - Light neutral scrim (rgba(28,22,16,0.16), no muddy blur)
 *   - Crisp pure-white #FFFFFF card (border-radius: 18px) with rounded-square brand avatar + verified check + 𝕏 SVG
 *   - Unified focus zoom + yellow highlighter sweep inside the same transform box
 */
(function (global) {
  "use strict";

  const S = global.FeimaoSpring;

  const X_LOGO_SVG =
    `<svg width="28" height="28" viewBox="0 0 24 24" fill="#0F1419"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;

  const VERIFIED_BADGE_SVG =
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="#E8B931"><path d="M12 2l2.4 2.1 3.1-.3.8 3 2.7 1.6-.9 3 1.4 2.8-2.2 2.2.2 3.1-3.1.3L12 22l-2.4-2.1-3.1.3-.8-3-2.7-1.6.9-3-1.4-2.8 2.2-2.2-.2-3.1 3.1-.3L12 2z"/><path d="M9.5 12.2l1.8 1.8 3.6-3.8" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  class EvidencePopup {
    constructor(containerEl) {
      this.root = containerEl;
      this.currentKey = "";
      this._buildShell();
    }

    _esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _buildShell() {
      this.root.innerHTML = "";
      this.scrim = document.createElement("div");
      this.scrim.style.cssText =
        "position:absolute;inset:52px 0 56px 0;background:rgba(28,22,16,0.16);opacity:0;pointer-events:none;z-index:25;";
      this.root.appendChild(this.scrim);

      this.stage = document.createElement("div");
      this.stage.style.cssText =
        "position:absolute;inset:64px 150px 104px 130px;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:30;";
      this.root.appendChild(this.stage);

      this.modal = document.createElement("div");
      this.modal.style.cssText =
        "position:relative;max-width:1320px;max-height:740px;min-width:680px;border-radius:18px;overflow:hidden;" +
        "background:#FFFFFF;box-shadow:0 24px 64px rgba(24,18,12,0.22), 0 0 0 1px rgba(0,0,0,0.06);" +
        "opacity:0;transform:scale(0.92);will-change:transform,opacity;";
      this.stage.appendChild(this.modal);
    }

    _renderContent(ev) {
      const kind = ev.kind || (ev.imageUrl ? "device_promo" : "web_article");
      const key = JSON.stringify(ev);
      if (key === this.currentKey) return;
      this.currentKey = key;

      if (ev.imageUrl && (kind === "image" || kind === "device_promo" || kind === "x_image" || (kind === "github_pr" && !ev.title))) {
        this.modal.style.background = "#FFFFFF";
        this.modal.innerHTML =
          `<div class="ev-zoom-box" style="position:relative;transform-origin:center center;display:flex;flex-direction:column;align-items:center;">` +
            `<img src="${this._esc(ev.imageUrl)}" style="display:block;max-width:1320px;max-height:700px;width:auto;height:auto;object-fit:contain;"/>` +
            (ev.highlightRect ? `<div class="ev-hl-bar" style="position:absolute;left:${ev.highlightRect.x}%;top:${ev.highlightRect.y}%;width:${ev.highlightRect.w}%;height:${ev.highlightRect.h}%;background:rgba(255,224,92,0.44);border-radius:6px;mix-blend-mode:multiply;transform-origin:left center;transform:scaleX(0);"></div>` : "") +
            (ev.sourceLabel ? `<div style="width:100%;padding:8px 18px;background:#FAF8F4;border-top:1px solid rgba(43,38,35,0.08);font-size:13px;color:#6E655E;display:flex;justify-content:space-between;"><span>来源：${this._esc(ev.sourceLabel)}</span><span>${this._esc(ev.date || "")}</span></div>` : "") +
          `</div>`;
        return;
      }

      if (kind === "x_tweet") {
        const initials = (ev.author || "X").slice(0, 2).toUpperCase();
        this.modal.style.background = "#FFFFFF";
        this.modal.innerHTML =
          `<div class="ev-zoom-box" style="width:940px;max-width:100%;padding:34px 44px;font-family:var(--fm-font-sans);color:#0F1419;box-sizing:border-box;">` +
            `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;">` +
              `<div style="display:flex;align-items:center;gap:14px;">` +
                (ev.avatarUrl
                  ? `<img src="${this._esc(ev.avatarUrl)}" style="width:54px;height:54px;border-radius:12px;object-fit:cover;"/>`
                  : `<div style="width:54px;height:54px;border-radius:12px;background:#0F1419;color:#fff;font-weight:800;font-size:19px;display:flex;align-items:center;justify-content:center;">${this._esc(initials)}</div>`) +
                `<div>` +
                  `<div style="font-size:21px;font-weight:800;display:flex;align-items:center;gap:7px;">${this._esc(ev.author || "Official")}${VERIFIED_BADGE_SVG}</div>` +
                  `<div style="font-size:17px;color:#536471;">@${this._esc((ev.handle || "ai").replace(/^@/, ""))} · <span style="color:#1D9BF0;font-weight:600;">关注</span></div>` +
                `</div>` +
              `</div>` +
              X_LOGO_SVG +
            `</div>` +
            `<div style="font-size:26px;line-height:1.62;color:#0F1419;white-space:pre-line;">${this._highlightHtml(ev.body || "", ev.highlightText)}</div>` +
            (ev.imageUrl ? `<div style="margin-top:18px;border-radius:14px;overflow:hidden;border:1px solid #EFF3F4;"><img src="${this._esc(ev.imageUrl)}" style="display:block;width:100%;max-height:340px;object-fit:cover;"/></div>` : "") +
            (ev.quote ? `<div style="margin-top:16px;padding:16px 18px;border-radius:14px;border:1px solid #CFD9DE;background:#F7F9F9;"><div style="font-size:16px;font-weight:700;color:#0F1419;margin-bottom:6px;">${this._esc(ev.quote.author || "")} <span style="color:#536471;font-weight:400;">@${this._esc(ev.quote.handle || "")}</span></div><div style="font-size:18px;line-height:1.5;color:#0F1419;">${this._esc(ev.quote.body || "")}</div></div>` : "") +
            `<div style="margin-top:20px;padding-top:14px;border-top:1px solid #EFF3F4;display:flex;justify-content:space-between;font-size:16px;color:#536471;">` +
              `<span>${this._esc(ev.timestamp || "")}</span>` +
              `<span>${this._esc(ev.metrics || "")}</span>` +
            `</div>` +
          `</div>`;
        return;
      }

      if (kind === "benchmark_chart") {
        const bars = ev.bars || [];
        const rowsHtml = bars.map((b) => {
          const col = b.highlight ? "#C85032" : "#5D707F";
          const pct = Math.min(100, Math.max(0, Number(b.value || 0)));
          return (
            `<div style="margin-bottom:18px;">` +
              `<div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:18px;font-weight:${b.highlight ? 800 : 600};color:#2B2623;">` +
                `<span>${this._esc(b.label)}</span>` +
                `<span style="color:${col};">${this._esc(b.displayValue || (pct + "%"))}</span>` +
              `</div>` +
              `<div style="height:26px;border-radius:13px;background:#EFEAE0;overflow:hidden;">` +
                `<div class="ev-bar-fill" data-target="${pct}" style="height:100%;width:0%;border-radius:13px;background:${b.highlight ? "linear-gradient(90deg,#DF6D4A,#C85032)" : "#8C9AA6"};"></div>` +
              `</div>` +
            `</div>`
          );
        }).join("");
        this.modal.style.background = "#FAF8F3";
        this.modal.innerHTML =
          `<div class="ev-zoom-box" style="width:980px;padding:34px 40px;">` +
            `<div style="font-size:14px;font-weight:700;color:#C85032;margin-bottom:6px;">${this._esc(ev.domain || "BENCHMARK")}</div>` +
            `<div style="font-size:27px;font-weight:800;color:#2B2623;margin-bottom:26px;">${this._esc(ev.title || "性能对比")}</div>` +
            rowsHtml +
            (ev.deltaNote ? `<div style="margin-top:16px;padding:10px 16px;border-radius:12px;background:rgba(200,80,50,0.09);color:#C85032;font-size:16px;font-weight:700;display:inline-block;">${this._esc(ev.deltaNote)}</div>` : "") +
          `</div>`;
        return;
      }

      if (kind === "dark_cli_log") {
        this.modal.style.background = "#141619";
        this.modal.innerHTML =
          `<div class="ev-zoom-box" style="width:1020px;padding:28px 34px;color:#E6EDF3;font-family:var(--fm-font-mono);">` +
            `<div style="display:flex;align-items:center;gap:8px;margin-bottom:18px;">` +
              `<span style="width:12px;height:12px;border-radius:50%;background:#FF5F56;"></span>` +
              `<span style="width:12px;height:12px;border-radius:50%;background:#FFBD2E;"></span>` +
              `<span style="width:12px;height:12px;border-radius:50%;background:#27C93F;"></span>` +
              `<span style="margin-left:12px;font-size:14px;color:#8B949E;">${this._esc(ev.domain || "Terminal / Release Log")}</span>` +
            `</div>` +
            `<div style="font-size:22px;font-weight:700;color:#FFFFFF;font-family:var(--fm-font-sans);margin-bottom:14px;">${this._esc(ev.title || "")}</div>` +
            `<pre style="font-size:16px;line-height:1.68;white-space:pre-wrap;color:#C9D1D9;">${this._highlightHtml(ev.body || "", ev.highlightText)}</pre>` +
          `</div>`;
        return;
      }

      if (kind === "official_docs" || kind === "web_article" || kind === "markdown_table") {
        this.modal.style.background = "#FFFFFF";
        this.modal.innerHTML =
          `<div class="ev-zoom-box" style="width:1040px;padding:32px 40px;color:#222;">` +
            `<div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;margin-bottom:18px;border-bottom:1px solid #EEE9E0;font-size:15px;color:#6E655E;">` +
              `<span>${this._esc(ev.domain || "official")} · ${this._esc(ev.date || "")}</span>` +
              (kind === "official_docs" ? `<span style="padding:4px 10px;border-radius:8px;border:1px solid #DDD;font-size:12px;color:#444;">Copy page</span>` : "") +
            `</div>` +
            `<h2 style="font-size:28px;font-weight:800;color:#1D1A18;line-height:1.35;margin-bottom:16px;">${this._esc(ev.title || "")}</h2>` +
            `<div style="font-size:20px;line-height:1.72;color:#3A3531;white-space:pre-line;">${this._highlightHtml(ev.body || "", ev.highlightText)}</div>` +
            (ev.imageUrl ? `<div style="margin-top:18px;border-radius:14px;overflow:hidden;border:1px solid #EEE;"><img src="${this._esc(ev.imageUrl)}" style="display:block;width:100%;max-height:360px;object-fit:contain;background:#FAF8F4;"/></div>` : "") +
          `</div>`;
        return;
      }

      this.modal.style.background = "#FFFFFF";
      this.modal.innerHTML =
        `<div class="ev-zoom-box" style="width:1040px;padding:28px 34px;">` +
          `<div style="font-size:23px;font-weight:800;color:#2B2623;margin-bottom:16px;">${this._esc(ev.title || "")}</div>` +
          (ev.imageUrl ? `<img src="${this._esc(ev.imageUrl)}" style="display:block;width:100%;max-height:580px;object-fit:contain;border-radius:14px;"/>` : `<div style="font-size:19px;line-height:1.65;color:#3A3531;">${this._highlightHtml(ev.body || "", ev.highlightText)}</div>`) +
        `</div>`;
    }

    _highlightHtml(body, targetPhrase) {
      const esc = this._esc(body);
      if (!targetPhrase) return esc;
      const escTarget = this._esc(targetPhrase);
      const idx = esc.indexOf(escTarget);
      if (idx < 0) return esc;
      return (
        esc.slice(0, idx) +
        `<span class="ev-inline-hl" style="position:relative;display:inline;padding:1px 4px;border-radius:5px;background:linear-gradient(90deg, rgba(255,224,92,0.68) 0%, rgba(255,224,92,0.52) 100%);background-repeat:no-repeat;background-size:0% 100%;">${escTarget}</span>` +
        esc.slice(idx + escTarget.length)
      );
    }

    render(ev, localMs, windowDurMs) {
      if (!ev || localMs < 0 || localMs > windowDurMs) {
        this.scrim.style.opacity = "0";
        this.modal.style.opacity = "0";
        return 0;
      }
      this._renderContent(ev);

      const exitDur = 240;
      const inProg = S.spring01(localMs / 1000, 16.5, 0.78);
      const inAlpha = S.smoothstep(0, 220, localMs);
      const outRemain = windowDurMs - localMs;
      const outAlpha = outRemain < exitDur ? S.smoothstep(0, exitDur, outRemain) : 1;
      const alpha = Math.min(inAlpha, outAlpha);

      const sc = outRemain < exitDur
        ? (0.95 + 0.05 * outAlpha)
        : (0.92 + 0.08 * inProg);
      const ty = (1 - inProg) * 18;

      this.scrim.style.opacity = alpha.toFixed(3);
      this.modal.style.opacity = alpha.toFixed(3);
      this.modal.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;

      const zoomBox = this.modal.querySelector(".ev-zoom-box");
      if (zoomBox && ev.focus) {
        const fStart = ev.focus.startMs != null ? ev.focus.startMs : 450;
        const fEnd = ev.focus.endMs != null ? ev.focus.endMs : windowDurMs - 300;
        const zIn = S.smoothstep(fStart, fStart + 850, localMs);
        const zOut = localMs > fEnd ? 1 - S.smoothstep(fEnd, fEnd + 600, localMs) : 1;
        const zAmt = zIn * zOut;
        const tz = 1 + (Math.min(1.04, ev.focus.scale || 1.04) - 1) * zAmt;
        const px = (ev.focus.panX || 0) * zAmt;
        const py = (ev.focus.panY || 0) * zAmt;
        zoomBox.style.transformOrigin = "center center";
        zoomBox.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) scale(${tz.toFixed(4)})`;
      } else if (zoomBox) {
        zoomBox.style.transform = "none";
      }

      const hlProg = S.smoothstep(500, 1250, localMs);
      const hlBar = this.modal.querySelector(".ev-hl-bar");
      if (hlBar) hlBar.style.transform = `scaleX(${hlProg.toFixed(3)})`;
      const inlineHl = this.modal.querySelector(".ev-inline-hl");
      if (inlineHl) inlineHl.style.backgroundSize = `${(hlProg * 100).toFixed(1)}% 100%`;

      const bars = this.modal.querySelectorAll(".ev-bar-fill");
      if (bars.length) {
        const bSp = S.spring01(Math.max(0, (localMs - 200) / 1000), 10.5, 0.80);
        bars.forEach((b) => {
          const tgt = Number(b.getAttribute("data-target") || 0);
          b.style.width = `${(tgt * bSp).toFixed(2)}%`;
        });
      }

      return alpha;
    }
  }

  global.EvidencePopup = EvidencePopup;
})(typeof window !== "undefined" ? window : globalThis);
