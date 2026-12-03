/**
 * Shared Component: Scientific Coordinate Axes & Experimental Error Plotter
 * Pure Canvas 2D + Pure Math UMD — zero DOM dependencies.
 * Reused by: C15 Experimental Graph (SGK Hình 3.2), future Kinematics d-t/v-t, Oscillation, Thermodynamics p-V.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompCoordAxes = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  function niceStep(span, targetTicks = 6) {
    const s = Math.max(1e-9, Math.abs(span));
    const raw = s / Math.max(2, targetTicks);
    const pow10 = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / pow10;
    const nice = norm <= 1.2 ? 1 : (norm <= 2.4 ? 2 : (norm <= 5.5 ? 5 : 10));
    return Core.roundDec(nice * pow10, 8);
  }

  /**
   * Build 2D linear coordinate projection between data space (x, y) and canvas pixels (px, py).
   */
  function createPlotTransform(box, bounds) {
    const xMin = Core.safeNum(bounds.xMin, 0);
    const xMax = Math.max(xMin + 1e-6, Core.safeNum(bounds.xMax, 10));
    const yMin = Core.safeNum(bounds.yMin, 0);
    const yMax = Math.max(yMin + 1e-6, Core.safeNum(bounds.yMax, 10));
    const xSpan = xMax - xMin;
    const ySpan = yMax - yMin;

    return {
      box,
      xMin, xMax, yMin, yMax,
      toPxX: (x) => box.x + ((x - xMin) / xSpan) * box.w,
      toPxY: (y) => box.y + box.h - ((y - yMin) / ySpan) * box.h,
      toDataX: (px) => xMin + ((px - box.x) / Math.max(1, box.w)) * xSpan,
      toDataY: (py) => yMin + ((box.y + box.h - py) / Math.max(1, box.h)) * ySpan,
      dxToPx: (dx) => (Math.abs(dx) / xSpan) * box.w,
      dyToPx: (dy) => (Math.abs(dy) / ySpan) * box.h
    };
  }

  /**
   * Draw axes, nice grid, tick labels, axis arrows, and labels (with units).
   */
  function drawAxes(ctx, proj, cfg) {
    const o = cfg || {};
    const sc = o.sc || 1;
    const th = o.theme || { primary: '#FFFFFF', secondary: '#CBD5E1', muted: 'rgba(255,255,255,0.28)', accent: '#FFD54F' };
    const b = proj.box;

    const xStep = o.xStep || niceStep(proj.xMax - proj.xMin, 6);
    const yStep = o.yStep || niceStep(proj.yMax - proj.yMin, 5);
    const xStart = Math.ceil(proj.xMin / xStep - 1e-9) * xStep;
    const yStart = Math.ceil(proj.yMin / yStep - 1e-9) * yStep;

    ctx.save();
    // Subtle plot area background
    ctx.fillStyle = th.isDark ? 'rgba(11, 24, 38, 0.55)' : 'rgba(248, 250, 252, 0.88)';
    ctx.fillRect(b.x, b.y, b.w, b.h);

    // Grid lines
    if (o.showGrid !== false) {
      ctx.strokeStyle = th.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(148,163,184,0.30)';
      ctx.lineWidth = 1 * sc;
      for (let x = xStart; x <= proj.xMax + xStep * 1e-4; x += xStep) {
        const px = proj.toPxX(x);
        if (px < b.x - 1 || px > b.x + b.w + 1) continue;
        ctx.beginPath(); ctx.moveTo(px, b.y); ctx.lineTo(px, b.y + b.h); ctx.stroke();
      }
      for (let y = yStart; y <= proj.yMax + yStep * 1e-4; y += yStep) {
        const py = proj.toPxY(y);
        if (py < b.y - 1 || py > b.y + b.h + 1) continue;
        ctx.beginPath(); ctx.moveTo(b.x, py); ctx.lineTo(b.x + b.w, py); ctx.stroke();
      }
    }

    // X and Y axes with arrows
    const axisY = Core.clamp(proj.toPxY(0), b.y, b.y + b.h);
    const axisX = Core.clamp(proj.toPxX(0), b.x, b.x + b.w);
    ctx.strokeStyle = th.primary;
    ctx.fillStyle = th.primary;
    ctx.lineWidth = 1.8 * sc;

    // Horizontal axis
    ctx.beginPath();
    ctx.moveTo(b.x, axisY);
    ctx.lineTo(b.x + b.w + 10 * sc, axisY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x + b.w + 12 * sc, axisY);
    ctx.lineTo(b.x + b.w + 4 * sc, axisY - 4 * sc);
    ctx.lineTo(b.x + b.w + 4 * sc, axisY + 4 * sc);
    ctx.closePath();
    ctx.fill();

    // Vertical axis
    ctx.beginPath();
    ctx.moveTo(axisX, b.y + b.h);
    ctx.lineTo(axisX, b.y - 10 * sc);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(axisX, b.y - 12 * sc);
    ctx.lineTo(axisX - 4 * sc, b.y - 4 * sc);
    ctx.lineTo(axisX + 4 * sc, b.y - 4 * sc);
    ctx.closePath();
    ctx.fill();

    // Ticks & numbers
    const fSize = Math.max(8, Math.round(9.5 * sc));
    ctx.font = `700 ${fSize}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = th.secondary;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xDec = Core.decimalsOf(xStep);
    for (let x = xStart; x <= proj.xMax + xStep * 1e-4; x += xStep) {
      const px = proj.toPxX(x);
      if (px < b.x - 1 || px > b.x + b.w + 1) continue;
      ctx.beginPath(); ctx.moveTo(px, axisY - 3 * sc); ctx.lineTo(px, axisY + 4 * sc); ctx.stroke();
      if (Math.abs(x) > 1e-9 || Math.abs(axisX - px) > 14 * sc) {
        ctx.fillText(Core.fmtClean(x, xDec), px, axisY + 6 * sc);
      }
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yDec = Core.decimalsOf(yStep);
    for (let y = yStart; y <= proj.yMax + yStep * 1e-4; y += yStep) {
      const py = proj.toPxY(y);
      if (py < b.y - 1 || py > b.y + b.h + 1) continue;
      ctx.beginPath(); ctx.moveTo(axisX - 4 * sc, py); ctx.lineTo(axisX + 3 * sc, py); ctx.stroke();
      ctx.fillText(Core.fmtClean(y, yDec), axisX - 7 * sc, py);
    }

    // Axis titles + units
    ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = th.accent;
    if (o.xLabel) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(o.xLabel, b.x + b.w + 8 * sc, axisY + 18 * sc);
    }
    if (o.yLabel) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(o.yLabel, axisX + 7 * sc, b.y - 6 * sc);
    }
    ctx.restore();
  }

  /**
   * Draw experimental data points with SGK Hình 3.2 error rectangles (2Δx × 2Δy) and/or error bars.
   */
  function drawDataPointsWithErrors(ctx, proj, points, opts) {
    const o = opts || {};
    const sc = o.sc || 1;
    const style = o.errorStyle || 'box'; // 'box' | 'bars' | 'both' | 'none'
    const pointColor = o.pointColor || '#FF7A2F';
    const errColor = o.errColor || '#38BDF8';

    ctx.save();
    for (const pt of points || []) {
      const px = proj.toPxX(pt.x);
      const py = proj.toPxY(pt.y);
      const rx = proj.dxToPx(pt.dx || 0);
      const ry = proj.dyToPx(pt.dy || 0);

      // SGK Hình 3.2 Error Box (2Δx × 2Δy centered on point)
      if ((style === 'box' || style === 'both') && (rx > 0.5 || ry > 0.5)) {
        const bw = Math.max(2 * sc, rx * 2);
        const bh = Math.max(2 * sc, ry * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.strokeStyle = errColor;
        ctx.lineWidth = 1.2 * sc;
        ctx.fillRect(px - bw * 0.5, py - bh * 0.5, bw, bh);
        ctx.strokeRect(px - bw * 0.5, py - bh * 0.5, bw, bh);
      }

      // Error Bars (±Δx, ±Δy)
      if ((style === 'bars' || style === 'both') && (rx > 0.5 || ry > 0.5)) {
        const cap = 3.5 * sc;
        ctx.strokeStyle = errColor;
        ctx.lineWidth = 1.4 * sc;
        ctx.beginPath();
        if (rx > 0.5) {
          ctx.moveTo(px - rx, py); ctx.lineTo(px + rx, py);
          ctx.moveTo(px - rx, py - cap); ctx.lineTo(px - rx, py + cap);
          ctx.moveTo(px + rx, py - cap); ctx.lineTo(px + rx, py + cap);
        }
        if (ry > 0.5) {
          ctx.moveTo(px, py - ry); ctx.lineTo(px, py + ry);
          ctx.moveTo(px - cap, py - ry); ctx.lineTo(px + cap, py - ry);
          ctx.moveTo(px - cap, py + ry); ctx.lineTo(px + cap, py + ry);
        }
        ctx.stroke();
      }

      // Data point marker
      ctx.beginPath();
      ctx.arc(px, py, 4.2 * sc, 0, Math.PI * 2);
      ctx.fillStyle = pointColor;
      ctx.fill();
      ctx.lineWidth = 1.3 * sc;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    niceStep,
    createPlotTransform,
    drawAxes,
    drawDataPointsWithErrors
  };
});
