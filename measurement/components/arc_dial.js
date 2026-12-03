/**
 * Shared Component: Arc Dial (Curved Instrument Scale)
 * Pure Canvas 2D + Pure Math UMD — zero DOM dependencies.
 * Reused by: C03 Ammeter/Voltmeter/Galvanometer, C04 Analog Multimeter, C06 Analog Scale, C08 Analog Stopwatch, C10 Power Dial.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompArcDial = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  /**
   * Map a reading value to canvas angle in radians (standard canvas angles: -PI/2 is straight UP).
   */
  function valueToAngleRad(spec, val, startDeg, endDeg) {
    const span = Math.max(1e-9, spec.maxVal - spec.minVal);
    const norm = (val - spec.minVal) / span;
    const deg = startDeg + norm * (endDeg - startDeg);
    return Core.degToRad(deg);
  }

  /**
   * Inverse map a canvas pointer angle (radians from pivot) back to measurement value.
   */
  function angleRadToValue(spec, angRad, startDeg, endDeg, allowOverrange) {
    let deg = Core.radToDeg(angRad);
    // Unwrap relative to arc midpoint so dragging near -180/+180 never flips
    const midDeg = (startDeg + endDeg) * 0.5;
    while (deg - midDeg > 180) deg -= 360;
    while (deg - midDeg < -180) deg += 360;
    const arcSpan = endDeg - startDeg;
    if (Math.abs(arcSpan) < 1e-6) return spec.minVal;
    let norm = (deg - startDeg) / arcSpan;
    if (allowOverrange) {
      norm = Core.clamp(norm, -0.06, 1.08);
    } else {
      norm = Core.clamp(norm, 0, 1);
    }
    return spec.minVal + norm * (spec.maxVal - spec.minVal);
  }

  /**
   * Draw curved tick scale along an arc centered at (cx, cy).
   */
  function drawArcScale(ctx, cfg) {
    const spec = cfg.spec || Core.buildTickSpec(cfg);
    const cx = cfg.cx;
    const cy = cfg.cy;
    const r = cfg.radius;
    const startDeg = cfg.startDeg !== undefined ? cfg.startDeg : -140;
    const endDeg = cfg.endDeg !== undefined ? cfg.endDeg : -40;
    const sc = cfg.sc || 1;
    const inward = cfg.tickDir === 'in';
    const dir = inward ? -1 : 1;
    const majorLen = (cfg.majorLen || 13) * sc;
    const midLen = (cfg.midLen || 9) * sc;
    const minorLen = (cfg.minorLen || 5.5) * sc;
    const fontSize = Math.max(8, Math.round((cfg.fontSize || 10.5) * sc));
    const labelRadius = r + dir * ((cfg.labelOffset || (majorLen / sc + 10)) * sc);

    const startRad = Core.degToRad(startDeg);
    const endRad = Core.degToRad(endDeg);
    const arcLenPx = Math.abs(endRad - startRad) * r;
    const majorCount = Math.max(1, spec.count / Math.max(1, spec.majorEvery));
    const majorSpacingPx = arcLenPx / majorCount;
    const minNeeded = fontSize * 2.1;
    let stride = 1;
    if (majorSpacingPx < minNeeded) {
      stride = majorSpacingPx * 2 >= minNeeded ? 2 : (majorSpacingPx * 5 >= minNeeded ? 5 : 10);
    }

    ctx.save();

    // Optional overrange warning red arc at upper end
    if (cfg.showOverrangeZone) {
      const overEnd = Core.degToRad(endDeg + (endDeg - startDeg) * 0.08);
      ctx.strokeStyle = cfg.dangerColor || '#EF4444';
      ctx.lineWidth = 4 * sc;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(cx, cy, r, endRad, overEnd, endDeg < startDeg);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Main baseline arc
    ctx.strokeStyle = cfg.color || '#FFFFFF';
    ctx.lineWidth = (cfg.arcLineWidth || 1.7) * sc;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startRad, endRad, endDeg < startDeg);
    ctx.stroke();

    // Ticks & labels
    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let majorIdx = 0;
    for (const tk of spec.ticks) {
      const ang = valueToAngleRad(spec, tk.value, startDeg, endDeg);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const len = tk.level === 'major' ? majorLen : (tk.level === 'mid' ? midLen : minorLen);
      const lw = (tk.level === 'major' ? 1.85 : (tk.level === 'mid' ? 1.3 : 0.95)) * sc;

      const isZeroCenter = spec.minVal < 0 && spec.maxVal > 0 && Math.abs(tk.value) < 1e-9;
      ctx.strokeStyle = isZeroCenter
        ? (cfg.accentColor || '#FFD54F')
        : (tk.level === 'major' ? (cfg.color || '#FFFFFF') : (cfg.mutedColor || cfg.color || '#CBD5E1'));
      ctx.lineWidth = isZeroCenter ? lw * 1.35 : lw;

      ctx.beginPath();
      ctx.moveTo(cx + ca * r, cy + sa * r);
      ctx.lineTo(cx + ca * (r + dir * len), cy + sa * (r + dir * len));
      ctx.stroke();

      if (tk.level === 'major') {
        const isFullCircleOverlap = Math.abs(endDeg - startDeg) >= 350 && tk.index === 0;
        const showThis = !isFullCircleOverlap && cfg.showLabels !== false && (majorIdx % stride === 0 || tk.index === spec.count || isZeroCenter);
        if (showThis && tk.label !== '') {
          const lx = cx + ca * labelRadius;
          const ly = cy + sa * labelRadius;
          if (cfg.haloColor) {
            ctx.lineWidth = 2.6 * sc;
            ctx.strokeStyle = cfg.haloColor;
            ctx.strokeText(tk.label, lx, ly);
          }
          ctx.fillStyle = isZeroCenter ? (cfg.accentColor || '#FFD54F') : (cfg.labelColor || cfg.color || '#FFFFFF');
          ctx.fillText(tk.label, lx, ly);
        }
        majorIdx++;
      }
    }

    ctx.restore();
    return spec;
  }

  return {
    valueToAngleRad,
    angleRadToValue,
    drawArcScale
  };
});
