/**
 * Shared Component: Instrument Needle & Linear Pointer
 * Pure Canvas 2D UMD — zero DOM dependencies.
 * Reused by: C03 Meters, C04 Multimeter, C06 Analog Scale, C07 Dynamometer, C08 Analog Stopwatch, C12 Zero Error.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompNeedle = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Draw a crisp tapered rotary needle centered at (cx, cy) pointing along angleRad.
   * Returns exact tip coordinate { x, y } for hit-testing & drag handles.
   */
  function drawRotaryNeedle(ctx, cfg) {
    const cx = cfg.cx;
    const cy = cfg.cy;
    const len = cfg.length || 80;
    const tailLen = cfg.tailLength !== undefined ? cfg.tailLength : len * 0.16;
    const ang = cfg.angleRad || (-Math.PI * 0.5);
    const sc = cfg.sc || 1;
    const color = cfg.color || '#FF7A2F';
    const baseHalfW = (cfg.baseHalfWidth || 3.2) * sc;
    const pivotR = (cfg.pivotRadius || 6.2) * sc;

    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const nx = -sa;
    const ny = ca;

    const tipX = cx + ca * len;
    const tipY = cy + sa * len;
    const tailX = cx - ca * tailLen;
    const tailY = cy - sa * tailLen;

    ctx.save();

    // Subtle shadow/halo for contrast on any board or PDF
    if (cfg.haloColor) {
      ctx.strokeStyle = cfg.haloColor;
      ctx.lineWidth = (baseHalfW * 2) + 2.4 * sc;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }

    // Tapered needle polygon
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(cx + nx * baseHalfW, cy + ny * baseHalfW);
    ctx.lineTo(tailX + nx * (baseHalfW * 0.65), tailY + ny * (baseHalfW * 0.65));
    ctx.lineTo(tailX - nx * (baseHalfW * 0.65), tailY - ny * (baseHalfW * 0.65));
    ctx.lineTo(cx - nx * baseHalfW, cy - ny * baseHalfW);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Center pivot cap (metallic ring + screw slot)
    ctx.beginPath();
    ctx.arc(cx, cy, pivotR, 0, Math.PI * 2);
    ctx.fillStyle = cfg.pivotFill || '#1E293B';
    ctx.fill();
    ctx.lineWidth = 1.8 * sc;
    ctx.strokeStyle = cfg.pivotStroke || '#E2E8F0';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, pivotR * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    ctx.restore();
    return { x: tipX, y: tipY };
  }

  /**
   * Draw a crisp linear pointer indicator (horizontal or vertical, e.g., C07 Dynamometer).
   */
  function drawLinearPointer(ctx, cfg) {
    const x = cfg.x;
    const y = cfg.y;
    const sc = cfg.sc || 1;
    const dirX = cfg.dirX !== undefined ? cfg.dirX : 1; // +1 points right toward scale
    const w = (cfg.width || 16) * sc;
    const h = (cfg.height || 8) * sc;
    const color = cfg.color || '#FF7A2F';

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + dirX * w, y);
    ctx.lineTo(x, y - h * 0.5);
    ctx.lineTo(x, y + h * 0.5);
    ctx.closePath();
    if (cfg.haloColor) {
      ctx.lineWidth = 2.6 * sc;
      ctx.strokeStyle = cfg.haloColor;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
    return { x: x + dirX * w, y };
  }

  return {
    drawRotaryNeedle,
    drawLinearPointer
  };
});
