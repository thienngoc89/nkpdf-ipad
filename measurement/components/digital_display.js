/**
 * Shared Component: Digital Display (LCD / LED Numeric Readout)
 * Pure Canvas 2D UMD — zero DOM dependencies.
 * Reused by: C04 Multimeter, C05 Digital Thermometer, C06 Digital Scale, C08 Digital Stopwatch, C10 Power Supply.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('./guide_lines.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompDigitalDisplay = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Guide) {
  'use strict';

  function drawRounded(ctx, x, y, w, h, r) {
    if (Guide && Guide.drawRoundedRect) {
      Guide.drawRoundedRect(ctx, x, y, w, h, r);
      return;
    }
    const rr = Math.min(r || 6, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  /**
   * Draw a crisp LCD or LED numeric display screen.
   * cfg: { x, y, w, h, sc, valueText, unitText, mode: 'lcd'|'led', isOverload, badges: string[], subText, hiddenAnswer, theme }
   */
  function drawDigitalDisplay(ctx, cfg) {
    const x = cfg.x || 0;
    const y = cfg.y || 0;
    const w = Math.max(60, cfg.w || 160);
    const h = Math.max(30, cfg.h || 54);
    const sc = cfg.sc || 1;
    const isLed = cfg.mode === 'led';
    const th = cfg.theme || {};
    const isOverload = Boolean(cfg.isOverload);

    ctx.save();
    // Outer recessed bezel
    drawRounded(ctx, x, y, w, h, 7 * sc);
    if (isLed) {
      ctx.fillStyle = '#0B1120';
      ctx.strokeStyle = th.primary || '#94A3B8';
    } else {
      ctx.fillStyle = th.id === 'tv3' ? '#181818' : (th.isDark === false ? '#E2ECE3' : '#C8DBC8');
      ctx.strokeStyle = th.id === 'tv3' ? '#FFFFFF' : (th.isDark === false ? '#334155' : '#94A3B8');
    }
    ctx.fill();
    ctx.lineWidth = 1.6 * sc;
    ctx.stroke();

    // Top status badges (e.g. DC, AC, HOLD, TARE, AUTO)
    const badges = Array.isArray(cfg.badges) ? cfg.badges.filter(Boolean) : [];
    if (badges.length) {
      const bFont = Math.max(7.5, Math.round(9 * sc));
      ctx.font = `800 ${bFont}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let bx = x + 7 * sc;
      const by = y + 4 * sc;
      for (const b of badges) {
        const bw = ctx.measureText(b).width + 8 * sc;
        drawRounded(ctx, bx, by, bw, bFont + 4 * sc, 3 * sc);
        ctx.fillStyle = isLed || th.id === 'tv3' ? 'rgba(255,213,79,0.22)' : 'rgba(15,23,42,0.12)';
        ctx.fill();
        ctx.fillStyle = isLed || th.id === 'tv3' ? '#FFD54F' : '#0F172A';
        ctx.fillText(b, bx + 4 * sc, by + 2 * sc);
        bx += bw + 4 * sc;
      }
    }

    // Main numeric readout
    const mainTxt = cfg.hiddenAnswer ? '?.??' : (isOverload ? 'OL' : String(cfg.valueText != null ? cfg.valueText : '0.00'));
    const unitTxt = cfg.unitText ? String(cfg.unitText) : '';
    const hasTop = badges.length > 0;
    const hasSub = Boolean(cfg.subText);
    const centerY = y + h * (hasTop ? (hasSub ? 0.52 : 0.60) : (hasSub ? 0.44 : 0.52));

    let digitSize = Math.max(12, Math.round(Math.min(h * 0.54, w * 0.22)));
    ctx.font = `800 ${digitSize}px "JetBrains Mono", "Consolas", "Courier New", monospace`;
    const unitSize = Math.max(9, Math.round(digitSize * 0.52));
    const maxTextW = w - 16 * sc;
    const unitW = unitTxt ? unitSize * (unitTxt.length * 0.68 + 0.5) : 0;
    while (digitSize > 11 && ctx.measureText(mainTxt).width + unitW > maxTextW) {
      digitSize -= 1;
      ctx.font = `800 ${digitSize}px "JetBrains Mono", "Consolas", "Courier New", monospace`;
    }

    const digitColor = isOverload
      ? (isLed || th.id === 'tv3' ? '#FF6B6B' : '#DC2626')
      : (isLed ? (cfg.ledColor || '#4ADE80') : (th.id === 'tv3' ? '#FFD54F' : '#0F172A'));

    ctx.fillStyle = digitColor;
    ctx.textBaseline = 'middle';
    if (unitTxt && !isOverload) {
      ctx.textAlign = 'right';
      ctx.fillText(mainTxt, x + w - 10 * sc - unitW, centerY);
      ctx.font = `800 ${unitSize}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillStyle = isLed || th.id === 'tv3' ? '#F8FAFC' : '#1E293B';
      ctx.fillText(unitTxt, x + w - 8 * sc, centerY + digitSize * 0.12);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(mainTxt, x + w * 0.5, centerY);
    }

    if (hasSub) {
      ctx.font = `700 ${Math.max(8, Math.round(9.5 * sc))}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = isLed || th.id === 'tv3' ? '#CBD5E1' : '#334155';
      ctx.fillText(String(cfg.subText), x + w - 8 * sc, y + h - 3 * sc);
    }

    ctx.restore();
  }

  return {
    drawDigitalDisplay
  };
});
