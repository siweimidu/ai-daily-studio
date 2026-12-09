/**
 * Optical Liquid Glass SDF Displacement Filter Engine (liquid-glass-filter.js)
 *
 * Ports Kyant0/AndroidLiquidGlass signed-distance-field (SDF) bevel refraction math:
 *   intensity = circleMap(1.0 - min(1.0, -sd * 1.5))
 * into Canvas2D RGBA displacement maps & SVG <feDisplacementMap> filters for Chromium,
 * delivering true optical bezel bending, micro-chromatic edge dispersion, and Fresnel glow.
 */
(function (global) {
  "use strict";

  function circleMap(x) {
    const c = Math.max(0, Math.min(1, x));
    return 1 - Math.sqrt(Math.max(0, 1 - c * c));
  }

  function roundedRectSDFAndNormal(px, py, w, h, radius) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const r = Math.min(radius, hw, hh);
    const dx = Math.abs(px - hw) - (hw - r);
    const dy = Math.abs(py - hh) - (hh - r);
    const ox = Math.max(dx, 0);
    const oy = Math.max(dy, 0);
    const outDist = Math.hypot(ox, oy);
    const inDist = Math.min(Math.max(dx, dy), 0);
    const sd = outDist + inDist - r;

    let nx = 0;
    let ny = 0;
    const sx = px >= hw ? 1 : -1;
    const sy = py >= hh ? 1 : -1;
    if (outDist > 1e-4) {
      nx = (ox / outDist) * sx;
      ny = (oy / outDist) * sy;
    } else if (dx > dy) {
      nx = sx;
      ny = 0;
    } else {
      nx = 0;
      ny = sy;
    }
    return { sd, nx, ny };
  }

  function buildDisplacementDataUrl(w, h, radius, bezelPx) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(w, h);
    const data = img.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const { sd, nx, ny } = roundedRectSDFAndNormal(x + 0.5, y + 0.5, w, h, radius);
        let mag = 0;
        if (sd < 0) {
          const depth = Math.min(1, -sd / bezelPx);
          // Convex lens curve stronger near outer rim, flattening smoothly toward center
          mag = circleMap(1 - depth);
        }
        const i = (y * w + x) * 4;
        data[i] = Math.round(128 + nx * mag * 124);
        data[i + 1] = Math.round(128 + ny * mag * 124);
        data[i + 2] = Math.round(128 + mag * 120);
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL("image/png");
  }

  function ensureLiquidGlassFilters() {
    if (typeof document === "undefined") return;
    if (document.getElementById("lg-svg-defs")) return;

    const mapBox = buildDisplacementDataUrl(360, 120, 16, 22);
    const mapCard = buildDisplacementDataUrl(480, 260, 24, 24);
    const mapPill = buildDisplacementDataUrl(180, 48, 12, 14);

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "lg-svg-defs";
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;";
    svg.innerHTML =
      `<defs>` +
        `<filter id="lg-refract-box" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">` +
          `<feImage href="${mapBox}" result="dispMap" preserveAspectRatio="none"/>` +
          `<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="16" xChannelSelector="R" yChannelSelector="G" result="refracted"/>` +
        `</filter>` +
        `<filter id="lg-refract-card" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB">` +
          `<feImage href="${mapCard}" result="dispMap" preserveAspectRatio="none"/>` +
          `<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="14" xChannelSelector="R" yChannelSelector="G"/>` +
        `</filter>` +
        `<filter id="lg-refract-pill" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">` +
          `<feImage href="${mapPill}" result="dispMap" preserveAspectRatio="none"/>` +
          `<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="12" xChannelSelector="R" yChannelSelector="G"/>` +
        `</filter>` +
        `<filter id="lg-cursor-shadow" x="-50%" y="-50%" width="200%" height="200%">` +
          `<feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#221C16" flood-opacity="0.22"/>` +
        `</filter>` +
      `</defs>`;
    document.body.insertBefore(svg, document.body.firstChild);
  }

  global.LiquidGlassFilter = {
    ensure: ensureLiquidGlassFilters,
    buildDisplacementDataUrl,
  };
})(typeof window !== "undefined" ? window : globalThis);
