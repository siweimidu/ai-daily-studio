/**
 * Deterministic Motion Math & Closed-Form Spring Physics (spring.js)
 * Zero internal timers — purely a function of timestamp `tMs`, so 60fps live preview
 * and multi-worker Chromium frame-seeking produce bit-identical motion.
 */
(function (global) {
  "use strict";

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(edge1 - edge0, 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutExpo(t) {
    t = clamp(t, 0, 1);
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  function easeOutCubic(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  /**
   * Closed-form damped harmonic spring: starts at 0, settles smoothly at 1.
   * Default (omega=14, zeta=0.72) yields ~0.48s silky Apple-like spring overshoot (~4%).
   */
  function spring01(tSec, omega = 14.0, zeta = 0.72) {
    if (tSec <= 0) return 0;
    if (tSec > 3.0) return 1;
    if (zeta < 1) {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const env = Math.exp(-zeta * omega * tSec);
      return 1 - env * (Math.cos(wd * tSec) + ((zeta * omega) / wd) * Math.sin(wd * tSec));
    }
    const env = Math.exp(-omega * tSec);
    return 1 - env * (1 + omega * tSec);
  }

  /**
   * Deterministic cubic Hermite spline interpolation through 2D control points.
   */
  function evalPath2D(pts, u) {
    if (!pts || pts.length === 0) return { x: 0, y: 0 };
    if (pts.length === 1) return pts[0];
    const clamped = clamp(u, 0, 1);
    const segs = pts.length - 1;
    const scaled = clamped * segs;
    const idx = Math.min(segs - 1, Math.floor(scaled));
    const t = scaled - idx;
    const p0 = pts[Math.max(0, idx - 1)];
    const p1 = pts[idx];
    const p2 = pts[idx + 1];
    const p3 = pts[Math.min(pts.length - 1, idx + 2)];
    const t2 = t * t;
    const t3 = t2 * t;
    const x =
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
    const y =
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
    return { x, y };
  }

  /**
   * Deterministic Mulberry32 PRNG for reproducible confetti/sparkles per seed.
   */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.MotionSpring = {
    clamp,
    lerp,
    smoothstep,
    easeOutExpo,
    easeOutCubic,
    easeInOutCubic,
    spring01,
    evalPath2D,
    mulberry32,
  };
})(typeof window !== "undefined" ? window : globalThis);
