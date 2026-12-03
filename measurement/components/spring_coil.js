/**
 * Shared Component: Helical Spring Coil
 * Pure Canvas 2D UMD — zero DOM dependencies.
 * Reused by: C07 Dynamometer, VL10 Ch.VII Hooke's Law, VL11 Spring Oscillator.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompSpringCoil = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Draw a crisp vector helical/zigzag spring between (x1, y1) and (x2, y2).
   */
  function drawSpringCoil(ctx, cfg) {
    const x1 = cfg.x1, y1 = cfg.y1;
    const x2 = cfg.x2, y2 = cfg.y2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const totalLen = Math.hypot(dx, dy);
    if (totalLen < 4) return;

    const sc = cfg.sc || 1;
    const coils = Math.max(4, Math.round(cfg.coils || 10));
    const amp = (cfg.amplitude || 9) * sc;
    const stem = Math.min(totalLen * 0.16, (cfg.stemLen || 8) * sc);
    const ux = dx / totalLen;
    const uy = dy / totalLen;
    const nx = -uy;
    const ny = ux;

    const bodyLen = Math.max(2, totalLen - stem * 2);
    const sx = x1 + ux * stem;
    const sy = y1 + uy * stem;

    ctx.save();
    ctx.strokeStyle = cfg.color || '#E2E8F0';
    ctx.lineWidth = (cfg.lineWidth || 2.0) * sc;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(sx, sy);

    const halfTurns = coils * 2;
    for (let i = 0; i < halfTurns; i++) {
      const tMid = (i + 0.5) / halfTurns;
      const tEnd = (i + 1) / halfTurns;
      const sign = i % 2 === 0 ? 1 : -1;
      const px = sx + ux * (bodyLen * tMid) + nx * (amp * sign);
      const py = sy + uy * (bodyLen * tMid) + ny * (amp * sign);
      const ex = sx + ux * (bodyLen * tEnd);
      const ey = sy + uy * (bodyLen * tEnd);
      ctx.lineTo(px, py);
      if (i === halfTurns - 1) ctx.lineTo(ex, ey);
    }

    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  return {
    drawSpringCoil
  };
});
