/**
 * NKPdf Measurement Lab — 2D Local/World Coordinate Transform (Rotation & Scale Safe)
 * Pure JS UMD (Browser window.NKMeasurementTransform + Node module.exports).
 * Ensures move, resize, and arbitrary-angle rotation NEVER corrupt internal measurements or needle angles.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementTransform = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function getBox(obj) {
    const x = (obj && typeof obj.x === 'number' && Number.isFinite(obj.x)) ? obj.x : 0;
    const y = (obj && typeof obj.y === 'number' && Number.isFinite(obj.y)) ? obj.y : 0;
    const w = Math.max(40, (obj && typeof obj.w === 'number' && Number.isFinite(obj.w)) ? Math.abs(obj.w) : 320);
    const h = Math.max(40, (obj && typeof obj.h === 'number' && Number.isFinite(obj.h)) ? Math.abs(obj.h) : 200);
    const angle = (obj && typeof obj.angle === 'number' && Number.isFinite(obj.angle)) ? obj.angle : 0;
    return {
      x, y, w, h, angle,
      cx: x + w * 0.5,
      cy: y + h * 0.5
    };
  }

  /**
   * Convert a World coordinate (wx, wy) to Object Local coordinate (lx, ly) inside [0..w, 0..h].
   */
  function worldToLocal(obj, wx, wy) {
    const b = getBox(obj);
    const dx = wx - b.cx;
    const dy = wy - b.cy;
    if (Math.abs(b.angle) < 1e-10) {
      return { x: dx + b.w * 0.5, y: dy + b.h * 0.5 };
    }
    const c = Math.cos(-b.angle);
    const s = Math.sin(-b.angle);
    return {
      x: dx * c - dy * s + b.w * 0.5,
      y: dx * s + dy * c + b.h * 0.5
    };
  }

  /**
   * Convert an Object Local coordinate (lx, ly) inside [0..w, 0..h] back to World coordinate (wx, wy).
   */
  function localToWorld(obj, lx, ly) {
    const b = getBox(obj);
    const dx = lx - b.w * 0.5;
    const dy = ly - b.h * 0.5;
    if (Math.abs(b.angle) < 1e-10) {
      return { x: b.cx + dx, y: b.cy + dy };
    }
    const c = Math.cos(b.angle);
    const s = Math.sin(b.angle);
    return {
      x: b.cx + (dx * c - dy * s),
      y: b.cy + (dx * s + dy * c)
    };
  }

  /**
   * Axis-aligned World bounding box enclosing all 4 rotated corners of the measurement object.
   */
  function getRotatedBBox(obj) {
    const b = getBox(obj);
    if (Math.abs(b.angle) < 1e-10) {
      return { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
    }
    const corners = [
      localToWorld(obj, 0, 0),
      localToWorld(obj, b.w, 0),
      localToWorld(obj, b.w, b.h),
      localToWorld(obj, 0, b.h)
    ];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of corners) {
      if (p.x < x0) x0 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.x > x1) x1 = p.x;
      if (p.y > y1) y1 = p.y;
    }
    return { x0, y0, x1, y1 };
  }

  /**
   * Apply canvas transform so model draws cleanly in [0..w, 0..h] local coordinates.
   * Caller must wrap with ctx.save() / ctx.restore().
   */
  function applyCanvasTransform(ctx, obj) {
    const b = getBox(obj);
    ctx.translate(b.cx, b.cy);
    if (Math.abs(b.angle) >= 1e-10) {
      ctx.rotate(b.angle);
    }
    ctx.translate(-b.w * 0.5, -b.h * 0.5);
    return b;
  }

  /**
   * Distance from a point (px, py) to a rectangle [rx, ry, rw, rh] (0 if inside).
   */
  function distToRect(px, py, rx, ry, rw, rh) {
    const dx = Math.max(rx - px, 0, px - (rx + rw));
    const dy = Math.max(ry - py, 0, py - (ry + rh));
    return Math.hypot(dx, dy);
  }

  return {
    getBox,
    worldToLocal,
    localToWorld,
    getRotatedBBox,
    applyCanvasTransform,
    distToRect
  };
});
