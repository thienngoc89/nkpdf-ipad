/**
 * Shared Component: Linear Scale (Horizontal & Vertical)
 * Pure Canvas 2D + Pure Math UMD — zero DOM dependencies.
 * Reused by: C01 Ruler, C02 Caliper, C05 Thermometer, C07 Dynamometer, C09 Graduated Cylinder, C14 Interval Axis, C18 Drop.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompLinearScale = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  function valueToPos(spec, val, startPx, endPx) {
    const span = Math.max(1e-9, spec.maxVal - spec.minVal);
    const norm = (val - spec.minVal) / span;
    return startPx + norm * (endPx - startPx);
  }

  function posToValue(spec, px, startPx, endPx) {
    const len = endPx - startPx;
    if (Math.abs(len) < 1e-6) return spec.minVal;
    const norm = (px - startPx) / len;
    return spec.minVal + norm * (spec.maxVal - spec.minVal);
  }

  function pickLabelStride(majorSpacingPx, maxLabelWidthPx) {
    const needed = Math.max(18, maxLabelWidthPx + 7);
    if (majorSpacingPx >= needed) return 1;
    for (const s of [2, 5, 10, 20, 50]) {
      if (majorSpacingPx * s >= needed) return s;
    }
    return 100;
  }

  /**
   * Draw a crisp vector linear scale.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} cfg {
   *   spec, orientation: 'h'|'v', startPx, endPx, basePos, tickDir: 1|-1,
   *   majorLen, midLen, minorLen, fontSize, labelOffset,
   *   color, mutedColor, haloColor, showLabels: true, minVisibleVal, unitLabel
   * }
   */
  function drawLinearScale(ctx, cfg) {
    const spec = cfg.spec || Core.buildTickSpec(cfg);
    const isH = (cfg.orientation || 'h') === 'h';
    const startPx = cfg.startPx;
    const endPx = cfg.endPx;
    const basePos = cfg.basePos;
    const dir = cfg.tickDir === -1 ? -1 : 1;
    const sc = cfg.sc || 1;
    const majorLen = (cfg.majorLen || 16) * sc;
    const midLen = (cfg.midLen || 11) * sc;
    const minorLen = (cfg.minorLen || 7) * sc;
    const fontSize = Math.max(8, Math.round((cfg.fontSize || 11) * sc));
    const labelOff = (cfg.labelOffset || (majorLen / sc + 8)) * sc;
    const minVis = cfg.minVisibleVal !== undefined ? cfg.minVisibleVal : -Infinity;
    const maxVis = cfg.maxVisibleVal !== undefined ? cfg.maxVisibleVal : Infinity;

    const totalLenPx = Math.abs(endPx - startPx);
    const majorCount = Math.max(1, spec.count / Math.max(1, spec.majorEvery));
    const majorSpacingPx = totalLenPx / majorCount;

    ctx.save();
    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
    const sampleLbl = String(spec.maxVal);
    const maxLblW = (typeof ctx.measureText === 'function' && ctx.measureText(sampleLbl))
      ? Math.max(ctx.measureText(sampleLbl).width, fontSize * 0.65 * sampleLbl.length)
      : fontSize * 0.65 * sampleLbl.length;
    const stride = isH ? pickLabelStride(majorSpacingPx, maxLblW) : pickLabelStride(majorSpacingPx, fontSize * 1.15);

    // Baseline edge
    if (cfg.drawBaseline !== false) {
      const bStart = Math.max(minVis, spec.minVal);
      const bEnd = Math.min(maxVis, spec.maxVal);
      const p1 = valueToPos(spec, bStart, startPx, endPx);
      const p2 = valueToPos(spec, bEnd, startPx, endPx);
      ctx.strokeStyle = cfg.color || '#FFFFFF';
      ctx.lineWidth = 1.6 * sc;
      ctx.beginPath();
      if (isH) { ctx.moveTo(p1, basePos); ctx.lineTo(p2, basePos); }
      else { ctx.moveTo(basePos, p1); ctx.lineTo(basePos, p2); }
      ctx.stroke();
    }

    let majorIdx = 0;
    for (const tk of spec.ticks) {
      if (tk.value < minVis - 1e-9 || tk.value > maxVis + 1e-9) {
        if (tk.level === 'major') majorIdx++;
        continue;
      }
      const pos = valueToPos(spec, tk.value, startPx, endPx);
      const len = tk.level === 'major' ? majorLen : (tk.level === 'mid' ? midLen : minorLen);
      const lw = (tk.level === 'major' ? 1.8 : (tk.level === 'mid' ? 1.3 : 1.0)) * sc;

      ctx.strokeStyle = tk.level === 'major' ? (cfg.color || '#FFFFFF') : (cfg.mutedColor || cfg.color || '#CBD5E1');
      ctx.lineWidth = lw;
      ctx.beginPath();
      if (isH) {
        ctx.moveTo(pos, basePos);
        ctx.lineTo(pos, basePos + dir * len);
      } else {
        ctx.moveTo(basePos, pos);
        ctx.lineTo(basePos + dir * len, pos);
      }
      ctx.stroke();

      if (tk.level === 'major') {
        const showThis = cfg.showLabels !== false && (majorIdx % stride === 0 || tk.index === spec.count);
        if (showThis && tk.label !== '') {
          const lx = isH ? pos : basePos + dir * labelOff;
          const ly = isH ? basePos + dir * labelOff : pos;
          ctx.textAlign = isH ? 'center' : (dir > 0 ? 'left' : 'right');
          ctx.textBaseline = 'middle';
          if (cfg.haloColor) {
            ctx.lineWidth = 2.6 * sc;
            ctx.strokeStyle = cfg.haloColor;
            ctx.strokeText(tk.label, lx, ly);
          }
          ctx.fillStyle = cfg.color || '#FFFFFF';
          ctx.fillText(tk.label, lx, ly);
        }
        majorIdx++;
      }
    }

    if (cfg.unitLabel) {
      ctx.font = `700 ${Math.round(fontSize * 0.95)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = cfg.accentColor || cfg.color || '#FFD54F';
      if (isH) {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(cfg.unitLabel, endPx + 13 * sc, basePos + dir * labelOff);
      } else {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(cfg.unitLabel, basePos + dir * (labelOff * 0.8), Math.min(startPx, endPx) - 8 * sc);
      }
    }

    ctx.restore();
    return spec;
  }

  return {
    valueToPos,
    posToValue,
    pickLabelStride,
    drawLinearScale
  };
});
