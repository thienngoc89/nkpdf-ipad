/**
 * Shared Component: Liquid Column & Meniscus (Thermometer Capillary & Graduated Cylinder)
 * Pure Canvas 2D UMD — zero DOM dependencies.
 * Reused by: C05 Thermometer, C09 Graduated Cylinder, C11 Water Heating Setup, C12 Parallax Demo.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompLiquidColumn = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Draw vertical glass tube / vessel with liquid column and concave or convex meniscus.
   * cfg: {
   *   x, y, w, h, sc,
   *   liquidTopY,          // Y coordinate of liquid meniscus bottom (concave) or top (convex)
   *   meniscusType: 'concave' | 'convex' | 'flat',
   *   meniscusDepth: number (unscaled px, default 5),
   *   liquidColor, liquidStroke, glassFill, glassStroke,
   *   bulb: { cx, cy, r } | null,
   *   openTop: boolean     // true for graduated cylinder (with pouring spout), false for sealed capillary
   * }
   */
  function drawLiquidColumn(ctx, cfg) {
    const x = cfg.x || 0;
    const y = cfg.y || 0;
    const w = Math.max(6, cfg.w || 16);
    const h = Math.max(20, cfg.h || 160);
    const sc = cfg.sc || 1;
    const botY = y + h;
    const topClamp = y + 3 * sc;
    const liqY = Math.max(topClamp, Math.min(botY, cfg.liquidTopY != null ? cfg.liquidTopY : botY - h * 0.5));
    const menType = cfg.meniscusType || 'concave';
    const menDepth = Math.min(w * 0.35, (cfg.meniscusDepth != null ? cfg.meniscusDepth : 5) * sc);
    const liqColor = cfg.liquidColor || 'rgba(56, 189, 248, 0.55)';
    const liqStroke = cfg.liquidStroke || '#0284C7';
    const glassFill = cfg.glassFill || 'rgba(255, 255, 255, 0.10)';
    const glassStroke = cfg.glassStroke || '#E2E8F0';

    ctx.save();

    // 1. Glass body background
    ctx.beginPath();
    if (cfg.openTop) {
      ctx.moveTo(x - 3 * sc, y);
      ctx.lineTo(x, y + 4 * sc);
      ctx.lineTo(x, botY - 4 * sc);
      ctx.quadraticCurveTo(x, botY, x + 4 * sc, botY);
      ctx.lineTo(x + w - 4 * sc, botY);
      ctx.quadraticCurveTo(x + w, botY, x + w, botY - 4 * sc);
      ctx.lineTo(x + w, y + 4 * sc);
      ctx.lineTo(x + w + 3 * sc, y);
    } else {
      const rTop = w * 0.5;
      ctx.moveTo(x, botY);
      ctx.lineTo(x, y + rTop);
      ctx.arc(x + rTop, y + rTop, rTop, Math.PI, 0, false);
      ctx.lineTo(x + w, botY);
      ctx.closePath();
    }
    ctx.fillStyle = glassFill;
    ctx.fill();

    // 2. Liquid fill with realistic meniscus
    if (botY - liqY > 0.5) {
      ctx.save();
      ctx.beginPath();
      const inset = 1.4 * sc;
      const lx = x + inset;
      const rw = Math.max(2, w - inset * 2);
      ctx.moveTo(lx, botY - inset);
      if (menType === 'concave') {
        // Water in glass: edges climb up, center dips down to exact reading line `liqY`
        const edgeY = Math.max(topClamp, liqY - menDepth);
        ctx.lineTo(lx, edgeY);
        ctx.quadraticCurveTo(lx + rw * 0.5, liqY + menDepth * 0.85, lx + rw, edgeY);
      } else if (menType === 'convex') {
        // Mercury in glass: center domes up to exact reading line `liqY`
        const edgeY = Math.min(botY - inset, liqY + menDepth);
        ctx.lineTo(lx, edgeY);
        ctx.quadraticCurveTo(lx + rw * 0.5, liqY - menDepth * 0.85, lx + rw, edgeY);
      } else {
        ctx.lineTo(lx, liqY);
        ctx.lineTo(lx + rw, liqY);
      }
      ctx.lineTo(lx + rw, botY - inset);
      ctx.closePath();
      ctx.fillStyle = liqColor;
      ctx.fill();

      // Highlight crisp meniscus surface curve
      ctx.beginPath();
      if (menType === 'concave') {
        const edgeY = Math.max(topClamp, liqY - menDepth);
        ctx.moveTo(lx, edgeY);
        ctx.quadraticCurveTo(lx + rw * 0.5, liqY + menDepth * 0.85, lx + rw, edgeY);
      } else if (menType === 'convex') {
        const edgeY = Math.min(botY - inset, liqY + menDepth);
        ctx.moveTo(lx, edgeY);
        ctx.quadraticCurveTo(lx + rw * 0.5, liqY - menDepth * 0.85, lx + rw, edgeY);
      } else {
        ctx.moveTo(lx, liqY);
        ctx.lineTo(lx + rw, liqY);
      }
      ctx.strokeStyle = liqStroke;
      ctx.lineWidth = Math.max(1.4, 1.8 * sc);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Glass outline on top of liquid
    ctx.beginPath();
    if (cfg.openTop) {
      ctx.moveTo(x - 3 * sc, y);
      ctx.lineTo(x, y + 4 * sc);
      ctx.lineTo(x, botY - 4 * sc);
      ctx.quadraticCurveTo(x, botY, x + 4 * sc, botY);
      ctx.lineTo(x + w - 4 * sc, botY);
      ctx.quadraticCurveTo(x + w, botY, x + w, botY - 4 * sc);
      ctx.lineTo(x + w, y + 4 * sc);
      ctx.lineTo(x + w + 3 * sc, y);
    } else {
      const rTop = w * 0.5;
      ctx.moveTo(x, botY);
      ctx.lineTo(x, y + rTop);
      ctx.arc(x + rTop, y + rTop, rTop, Math.PI, 0, false);
      ctx.lineTo(x + w, botY);
    }
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 1.6 * sc;
    ctx.stroke();

    // Subtle glass specular vertical highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, 1.5 * sc);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.2, y + 8 * sc);
    ctx.lineTo(x + w * 0.2, botY - 8 * sc);
    ctx.stroke();

    // 4. Optional thermometer bulb at bottom
    if (cfg.bulb) {
      const b = cfg.bulb;
      ctx.beginPath();
      ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
      ctx.fillStyle = liqStroke;
      ctx.fill();
      ctx.lineWidth = 1.6 * sc;
      ctx.strokeStyle = glassStroke;
      ctx.stroke();
      // Gloss dot on bulb
      ctx.beginPath();
      ctx.arc(b.cx - b.r * 0.28, b.cy - b.r * 0.28, b.r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fill();
    }

    ctx.restore();
  }

  return {
    drawLiquidColumn
  };
});
