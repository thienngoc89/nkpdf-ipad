/**
 * Shared Component: Guide Lines, Dimension Brackets, Vector Arrows & HUD Readout Cards
 * Pure Canvas 2D UMD — zero DOM dependencies.
 * Reused across C01–C19 and future Kinematics / Energy / Optics labs.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompGuideLines = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(Math.max(0, r || 0), Math.abs(w) * 0.5, Math.abs(h) * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawDashedGuide(ctx, x1, y1, x2, y2, color, sc, lw) {
    const s = sc || 1;
    ctx.save();
    ctx.strokeStyle = color || '#38BDF8';
    ctx.lineWidth = (lw || 1.45) * s;
    ctx.setLineDash([4.5 * s, 3.5 * s]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawArrowHead(ctx, x, y, ang, headLen, color) {
    const ha = 0.42;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - headLen * Math.cos(ang - ha), y - headLen * Math.sin(ang - ha));
    ctx.lineTo(x - headLen * Math.cos(ang + ha), y - headLen * Math.sin(ang + ha));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawVectorArrow(ctx, x1, y1, x2, y2, opts) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 3) return null;
    const sc = (opts && opts.sc) || 1;
    const color = (opts && opts.color) || '#FF7A2F';
    const lw = ((opts && opts.lineWidth) || 2.6) * sc;
    const headLen = Math.min(12 * sc, Math.max(6.5 * sc, len * 0.34));
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    if (opts && opts.dashed) ctx.setLineDash([4.5 * sc, 3 * sc]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * headLen * 0.72, y2 - Math.sin(ang) * headLen * 0.72);
    ctx.stroke();
    ctx.setLineDash([]);
    drawArrowHead(ctx, x2, y2, ang, headLen, color);

    if (opts && opts.label) {
      const lx = x2 + (opts.lxOff !== undefined ? opts.lxOff : Math.cos(ang) * 11 * sc);
      const ly = y2 + (opts.lyOff !== undefined ? opts.lyOff : Math.sin(ang) * 11 * sc);
      const fs = Math.round(((opts && opts.fontSize) || 12.5) * sc);
      ctx.font = `700 ${fs}px "Times New Roman", "Be Vietnam Pro", serif`;
      ctx.textAlign = (opts && opts.align) || 'center';
      ctx.textBaseline = 'middle';
      if (opts.halo) {
        ctx.lineWidth = 3.0 * sc;
        ctx.strokeStyle = opts.halo;
        ctx.strokeText(opts.label, lx, ly);
      }
      ctx.fillStyle = color;
      ctx.fillText(opts.label, lx, ly);
    }
    ctx.restore();
    return { x2, y2 };
  }

  function drawDimensionBracket(ctx, x1, y1, x2, y2, label, opts) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 6) return;
    const sc = (opts && opts.sc) || 1;
    const color = (opts && opts.color) || '#FFD54F';
    const ang = Math.atan2(dy, dx);
    const headLen = Math.min(8.5 * sc, len * 0.25);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7 * sc;
    ctx.beginPath();
    ctx.moveTo(x1 + Math.cos(ang) * headLen * 0.65, y1 + Math.sin(ang) * headLen * 0.65);
    ctx.lineTo(x2 - Math.cos(ang) * headLen * 0.65, y2 - Math.sin(ang) * headLen * 0.65);
    ctx.stroke();
    drawArrowHead(ctx, x2, y2, ang, headLen, color);
    drawArrowHead(ctx, x1, y1, ang + Math.PI, headLen, color);

    if (label) {
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5 + ((opts && opts.labelDy) !== undefined ? opts.labelDy : -11 * sc);
      const fs = Math.round(((opts && opts.fontSize) || 11.5) * sc);
      ctx.font = `700 ${fs}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (opts && opts.halo) {
        ctx.lineWidth = 3 * sc;
        ctx.strokeStyle = opts.halo;
        ctx.strokeText(label, mx, my);
      }
      ctx.fillStyle = color;
      ctx.fillText(label, mx, my);
    }
    ctx.restore();
  }

  function drawReadoutCard(ctx, box, lines, theme, sc, title) {
    if (typeof box === 'number') {
      const x = box, y = lines, w = theme, lnArr = sc, opts = title || {};
      box = { x, y, w };
      lines = Array.isArray(lnArr) ? lnArr : [];
      theme = opts.theme || null;
      sc = opts.sc || 1;
      title = opts.title || '';
    }
    const safeLines = Array.isArray(lines) ? lines : [];
    const s = sc || 1;
    const padX = 9 * s;
    const padY = 6 * s;
    const lineH = 14.5 * s;
    const titleH = title ? 16 * s : 0;
    const h = padY * 2 + titleH + safeLines.length * lineH;

    ctx.save();
    drawRoundedRect(ctx, box.x, box.y, box.w, h, 8 * s);
    ctx.fillStyle = (theme && theme.hudBg) || 'rgba(15,23,42,0.92)';
    ctx.fill();
    ctx.lineWidth = 1.2 * s;
    ctx.strokeStyle = (theme && theme.hudBorder) || 'rgba(148,163,184,0.45)';
    ctx.stroke();

    let cy = box.y + padY;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (title) {
      ctx.font = `700 ${Math.round(11 * s)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = (theme && theme.accent) || '#FFD54F';
      ctx.fillText(title, box.x + padX, cy, box.w - padX * 2);
      cy += titleH;
    }
    for (const ln of safeLines) {
      const txt = typeof ln === 'string' ? ln : ln.text;
      const col = (typeof ln === 'object' && ln.color) ? ln.color : ((theme && theme.hudText) || '#F8FAFC');
      const bold = typeof ln === 'object' && ln.bold;
      ctx.font = `${bold ? '700' : '600'} ${Math.round(10.5 * s)}px "Be Vietnam Pro", "Consolas", monospace`;
      ctx.fillStyle = col;
      ctx.fillText(txt, box.x + padX, cy, box.w - padX * 2);
      cy += lineH;
    }
    ctx.restore();
    return h;
  }

  return {
    drawRoundedRect,
    drawDashedGuide,
    drawVectorArrow,
    drawDimensionBracket,
    drawReadoutCard
  };
});
