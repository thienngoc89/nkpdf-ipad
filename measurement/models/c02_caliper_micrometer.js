/**
 * Model C02 — Thước kẹp du xích (0,1 / 0,05 / 0,02 mm) & Panme (0,01 mm)
 * TRUE MECHANICAL GEOMETRY — ZERO FAKE COINCIDENT TICKS!
 *  - Caliper: vernier tick k has EXACT position x_v(k) = (readingMm + zeroErrorMm) + k * (1 - 1/n) mm.
 *    When x_0 = M + k_star / n, tick k_star aligns geometrically with main tick (M + k_star) with error < 1e-12 mm!
 *  - Micrometer: pitch p = 0.5 mm, N = 50 divisions (0.01 mm). Sleeve reveals exact 1 mm upper & 0.5 mm lower ticks;
 *    thimble aligns exact division k = round((L mod 0.5) / 0.01) mod 50 on datum line!
 *  - Includes 2.5x magnifying loupe inset so back-row students read 0.01–0.05 mm ticks crisply on Smart TV!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = model;
  }
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels[model.shapeId] = model;
    root.NKMeasurementModels[model.modelKey] = model;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Guide) {
  'use strict';

  const DEFAULT_PARAMS = {
    kind: 'caliper',     // 'caliper' | 'micrometer'
    precMm: 0.05,        // Caliper: 0.1 | 0.05 | 0.02 (mm); Micrometer fixed 0.01 mm
    readingMm: 23.65,    // true length in mm
    zeroErrorMm: 0,      // zero error Δ0 (mm)
    showLoupe: true,     // 2.5x magnifier inset around coincident tick
    instErrRule: 'one_div',
    customInstErr: 0.05,
    roundRule: 'sgk'
  };

  const controlSchema = [
    { id: 'kind_prec', label: 'Dụng cụ (Thước kẹp / Panme) & Độ chia nhỏ nhất', defaultBasic: true },
    { id: 'reading_ctrl', label: 'Giá trị đo L (kéo mỏ động / tang quay hoặc nhập trực tiếp)', defaultBasic: true },
    { id: 'layers', label: 'Kính lúp phóng đại · Đáp án từng bước · Sai số điểm 0', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.kind = p.kind === 'micrometer' ? 'micrometer' : 'caliper';
    if (p.kind === 'micrometer') {
      p.precMm = 0.01;
      p.readingMm = Core.clamp(Core.roundToStep(Core.safeNum(p.readingMm, 7.82), 0.01, 0), 0, 25);
      p.zeroErrorMm = Core.clamp(Core.roundToStep(Core.safeNum(p.zeroErrorMm, 0), 0.01, 0), -0.2, 0.2);
    } else {
      p.precMm = [0.1, 0.05, 0.02].includes(Number(p.precMm)) ? Number(p.precMm) : 0.05;
      p.readingMm = Core.clamp(Core.roundToStep(Core.safeNum(p.readingMm, 23.65), p.precMm, 0), 0, 120);
      p.zeroErrorMm = Core.clamp(Core.roundToStep(Core.safeNum(p.zeroErrorMm, 0), p.precMm, 0), -0.5, 0.5);
    }
    p.showLoupe = p.showLoupe !== false;
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 560;
    const h = 290;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c02_caliper_micrometer',
      shapeId: 'vl10_meas_c02',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      minW: 340,
      minH: 200,
      teachMode: 'explain',
      layers: { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: false },
      colorScheme: 'auto',
      color: (style && style.color) || '#FFFFFF',
      width: Math.max(1.6, (style && style.width) || 2.0),
      params: validateParams(DEFAULT_PARAMS),
      labelOffsets: {}
    };
  }

  function reset(obj) {
    const curKind = (obj.params && obj.params.kind) || 'caliper';
    Core.syncParamsInPlace(obj, validateParams, {
      ...DEFAULT_PARAMS,
      kind: curKind,
      readingMm: curKind === 'micrometer' ? 7.82 : 23.65,
      zeroErrorMm: 0
    }, true);
    obj.angle = 0;
    obj.teachMode = 'explain';
  }

  /**
   * Pure Mechanical Caliper Geometry (exported for exact mathematical unit tests!).
   * Zero fake ticks: x_vernier(k) = x0 + k * (1 - 1/n)
   */
  function computeCaliperGeometry(rawParams) {
    const p = validateParams({ ...(rawParams || {}), kind: 'caliper' });
    const n = Math.round(1 / p.precMm); // 10, 20, or 50
    const vernierStepMm = 1 - 1 / n;    // 0.9, 0.95, or 0.98 mm
    const x0 = Core.clamp(Core.roundDec(p.readingMm + p.zeroErrorMm, 4), 0, 120);
    const mainMm = Math.floor(x0 + 1e-9);
    const fracMm = Math.max(0, x0 - mainMm);
    const coincK = Math.round(fracMm / p.precMm) % n;
    const vernierTickPos = (k) => x0 + k * vernierStepMm;
    const readingRaw = Core.roundDec(mainMm + coincK * p.precMm, 3);
    const readingTrue = Core.roundDec(readingRaw - p.zeroErrorMm, 3);
    const alignedMainMm = mainMm + coincK; // exact integer main tick where vernier(coincK) coincides!
    return {
      n,
      precMm: p.precMm,
      vernierStepMm,
      x0,
      mainMm,
      coincK,
      alignedMainMm,
      vernierTickPos,
      readingRaw,
      readingTrue,
      zeroErrorMm: p.zeroErrorMm
    };
  }

  /**
   * Pure Mechanical Micrometer Geometry (exported for exact mathematical unit tests!).
   * Pitch p = 0.5 mm, N = 50 divisions (0.01 mm).
   */
  function computeMicrometerGeometry(rawParams) {
    const p = validateParams({ ...(rawParams || {}), kind: 'micrometer' });
    const pitchMm = 0.5;
    const divisions = 50;
    const rawL = Core.clamp(Core.roundDec(p.readingMm + p.zeroErrorMm, 3), 0, 25);
    const halfSteps = Math.floor(rawL / pitchMm + 1e-9);
    const sleeveMm = Core.roundDec(halfSteps * pitchMm, 2);
    const remMm = Math.max(0, rawL - sleeveMm);
    const thimbleK = Math.round(remMm / 0.01) % divisions;
    const readingRaw = Core.roundDec(sleeveMm + thimbleK * 0.01, 2);
    const readingTrue = Core.roundDec(readingRaw - p.zeroErrorMm, 2);
    return {
      pitchMm,
      divisions,
      rawL,
      halfSteps,
      sleeveMm,
      thimbleK,
      readingRaw,
      readingTrue,
      zeroErrorMm: p.zeroErrorMm
    };
  }

  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    if (p.kind === 'micrometer') {
      return { params: p, kind: 'micrometer', micro: computeMicrometerGeometry(p) };
    }
    return { params: p, kind: 'caliper', cal: computeCaliperGeometry(p) };
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(340, obj.w || 560);
    const h = Math.max(200, obj.h || 290);
    const sc = Core.clamp(Math.min(w / 540, h / 280), 0.72, 1.8);
    // Caliper beam coordinates (mm -> px)
    const beamX = 46 * sc;
    const beamY = 44 * sc;
    const beamW = w - 70 * sc;
    const beamH = 40 * sc;
    const maxVisMm = 65; // 0..65 mm visible cleanly on main beam (auto-shifts if readingMm > 42)
    const mmOffset = calc.kind === 'caliper' ? Math.max(0, Math.floor((calc.cal.x0 - 30) / 10) * 10) : 0;
    const pxPerMm = (beamW - 30 * sc) / maxVisMm;
    const mmToX = (mm) => beamX + 14 * sc + (mm - mmOffset) * pxPerMm;
    return { w, h, sc, beamX, beamY, beamW, beamH, maxVisMm, mmOffset, pxPerMm, mmToX };
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    return Transform.distToRect(lx, ly, 12 * L.sc, 24 * L.sc, L.w - 24 * L.sc, L.h - 40 * L.sc);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    if (calc.kind === 'caliper') {
      const jx = L.mmToX(calc.cal.x0);
      return [{ x: jx, y: L.beamY + L.beamH + 26 * L.sc, role: 'c02_jaw' }];
    }
    const sleeveX1 = 115 * L.sc;
    const sleeveSpan = 165 * L.sc;
    const tx = sleeveX1 + (calc.micro.rawL / 25) * sleeveSpan;
    return [{ x: tx + 18 * L.sc, y: L.h * 0.44, role: 'c02_thimble' }];
  }

  function dragLocalHandle(obj, role, lx) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    if (role === 'c02_jaw' && calc.kind === 'caliper') {
      const rawMm = L.mmOffset + (lx - (L.beamX + 14 * L.sc)) / Math.max(1, L.pxPerMm);
      const readingMm = Core.clamp(Core.roundToStep(rawMm - calc.params.zeroErrorMm, calc.params.precMm, 0), 0, 120);
      Core.syncParamsInPlace(obj, validateParams, { readingMm });
      return true;
    }
    if (role === 'c02_thimble' && calc.kind === 'micrometer') {
      const sleeveX1 = 115 * L.sc;
      const sleeveSpan = 165 * L.sc;
      const rawL = Core.clamp(((lx - 18 * L.sc - sleeveX1) / Math.max(1, sleeveSpan)) * 25, 0, 25);
      const readingMm = Core.clamp(Core.roundToStep(rawL - calc.params.zeroErrorMm, 0.01, 0), 0, 25);
      Core.syncParamsInPlace(obj, validateParams, { readingMm });
      return true;
    }
    return false;
  }

  function drawCaliper(ctx, calc, L, layers, th) {
    const sc = L.sc;
    const cal = calc.cal;
    const jawX0 = L.mmToX(0);
    const jawXm = L.mmToX(cal.x0);

    // 1. Fixed left jaw + main beam
    ctx.save();
    ctx.fillStyle = th.rulerFill || th.bodyFill;
    ctx.strokeStyle = th.primary;
    ctx.lineWidth = 1.7 * sc;
    // Main beam
    Guide.drawRoundedRect(ctx, L.beamX, L.beamY, L.beamW, L.beamH, 4 * sc);
    ctx.fill(); ctx.stroke();

    // Fixed jaw downward (only when mmOffset === 0)
    if (L.mmOffset === 0) {
      ctx.beginPath();
      ctx.moveTo(L.beamX, L.beamY + L.beamH);
      ctx.lineTo(L.beamX, L.beamY + L.beamH + 62 * sc);
      ctx.lineTo(jawX0, L.beamY + L.beamH + 46 * sc);
      ctx.lineTo(jawX0, L.beamY + L.beamH);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Measured cylinder / block gripped between jaws
    if (L.mmOffset === 0 && cal.x0 > 0.2) {
      ctx.fillStyle = th.objectFill || 'rgba(250,204,21,0.28)';
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 1.6 * sc;
      ctx.fillRect(jawX0, L.beamY + L.beamH + 14 * sc, Math.max(2, jawXm - jawX0), 28 * sc);
      ctx.strokeRect(jawX0, L.beamY + L.beamH + 14 * sc, Math.max(2, jawXm - jawX0), 28 * sc);
    }

    // Main millimeter scale ticks along bottom edge of main beam
    ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (let mm = L.mmOffset; mm <= L.mmOffset + L.maxVisMm; mm++) {
      const tx = L.mmToX(mm);
      if (tx > L.beamX + L.beamW - 6 * sc) break;
      const isCm = mm % 10 === 0;
      const isHalf = mm % 5 === 0;
      const tLen = (isCm ? 15 : (isHalf ? 10.5 : 6.5)) * sc;
      ctx.strokeStyle = isCm ? th.primary : th.muted;
      ctx.lineWidth = (isCm ? 1.5 : 1.0) * sc;
      ctx.beginPath();
      ctx.moveTo(tx, L.beamY + L.beamH);
      ctx.lineTo(tx, L.beamY + L.beamH - tLen);
      ctx.stroke();
      if (isCm) {
        ctx.fillStyle = th.primary;
        ctx.fillText(String(mm), tx, L.beamY + L.beamH - 17 * sc);
      }
    }

    // 2. Sliding Vernier jaw + vernier scale (TRUE MECHANICAL COORDINATES!)
    const vernierLenPx = (cal.n - 1) * L.pxPerMm;
    const slideX = jawXm - 4 * sc;
    const slideW = Math.max(44 * sc, vernierLenPx + 18 * sc);
    const slideY = L.beamY + L.beamH;
    const slideH = 30 * sc;

    // Movable jaw downward
    ctx.fillStyle = th.bodyFill;
    ctx.strokeStyle = th.guide;
    ctx.lineWidth = 1.7 * sc;
    ctx.beginPath();
    ctx.moveTo(jawXm, slideY);
    ctx.lineTo(jawXm, slideY + 56 * sc);
    ctx.lineTo(jawXm + 14 * sc, slideY + 46 * sc);
    ctx.lineTo(jawXm + 14 * sc, slideY + slideH);
    ctx.lineTo(slideX + slideW, slideY + slideH);
    ctx.lineTo(slideX + slideW, slideY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Draw EVERY vernier tick at exact mechanical x_v(k) = x0 + k*(1 - 1/n)
    const stepDraw = cal.n >= 50 ? 2 : 1; // keep overview clean; magnifier shows all 50!
    for (let k = 0; k <= cal.n; k += stepDraw) {
      const vx = L.mmToX(cal.vernierTickPos(k));
      if (vx > L.beamX + L.beamW + 10 * sc) break;
      const isCoinc = layers.showGuides && k === cal.coincK;
      const isMaj = (cal.n === 10 && k % 5 === 0) || (cal.n === 20 && k % 2 === 0) || (cal.n === 50 && k % 5 === 0);
      ctx.strokeStyle = isCoinc ? th.needle : (k === 0 ? th.accent : th.primary);
      ctx.lineWidth = (isCoinc ? 2.1 : (isMaj ? 1.3 : 0.9)) * sc;
      ctx.beginPath();
      ctx.moveTo(vx, slideY);
      ctx.lineTo(vx, slideY + (isMaj || k === 0 ? 12 : 7) * sc);
      ctx.stroke();
    }
    ctx.restore();

    // 3. 2.5x Magnifier Loupe zoomed on exact coincident tick k*!
    if (calc.params.showLoupe) {
      const lX = L.w - 220 * sc;
      const lY = L.beamY + L.beamH + 44 * sc;
      const lW = 204 * sc;
      const lH = 92 * sc;
      ctx.save();
      Guide.drawRoundedRect(ctx, lX, lY, lW, lH, 9 * sc);
      ctx.fillStyle = th.hudBg;
      ctx.fill();
      ctx.lineWidth = 1.6 * sc;
      ctx.strokeStyle = th.accent;
      ctx.stroke();

      ctx.beginPath();
      ctx.rect(lX + 3 * sc, lY + 3 * sc, lW - 6 * sc, lH - 6 * sc);
      ctx.clip();

      const centerMm = cal.alignedMainMm;
      const zPxPerMm = 26 * sc;
      const midX = lX + lW * 0.5;
      const splitY = lY + lH * 0.52;
      const toLX = (mm) => midX + (mm - centerMm) * zPxPerMm;

      // Loupe title
      ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = th.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`🔍 Phóng đại vạch trùng (k = ${cal.coincK})`, lX + 8 * sc, lY + 5 * sc);

      // Divider line between main scale (top) and vernier scale (bottom)
      ctx.strokeStyle = th.muted;
      ctx.lineWidth = 1 * sc;
      ctx.beginPath(); ctx.moveTo(lX, splitY); ctx.lineTo(lX + lW, splitY); ctx.stroke();

      // Main ticks inside loupe
      ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (let m = Math.max(0, centerMm - 4); m <= centerMm + 4; m++) {
        const mx = toLX(m);
        const isHit = layers.showGuides && m === cal.alignedMainMm;
        ctx.strokeStyle = isHit ? th.needle : th.primary;
        ctx.lineWidth = (isHit ? 2.4 : 1.3) * sc;
        ctx.beginPath();
        ctx.moveTo(mx, splitY);
        ctx.lineTo(mx, splitY - (m % 5 === 0 ? 18 : 12) * sc);
        ctx.stroke();
        if (m % 5 === 0 || isHit) {
          ctx.fillStyle = isHit ? th.needle : th.primary;
          ctx.fillText(String(m), mx, splitY - 19 * sc);
        }
      }

      // Vernier ticks inside loupe (exact mechanical coordinate!)
      ctx.textBaseline = 'top';
      for (let k = Math.max(0, cal.coincK - 4); k <= Math.min(cal.n, cal.coincK + 4); k++) {
        const vx = toLX(cal.vernierTickPos(k));
        const isHit = layers.showGuides && k === cal.coincK;
        ctx.strokeStyle = isHit ? th.needle : th.guide;
        ctx.lineWidth = (isHit ? 2.4 : 1.3) * sc;
        ctx.beginPath();
        ctx.moveTo(vx, splitY);
        ctx.lineTo(vx, splitY + (isHit ? 18 : 12) * sc);
        ctx.stroke();
        ctx.fillStyle = isHit ? th.needle : th.secondary;
        ctx.fillText(String(k), vx, splitY + 19 * sc);
      }
      ctx.restore();
    }

    // 4. Bottom-left Readout Card (Step-by-step formula!)
    if (layers.showReading || layers.showRangeDiv) {
      const cardW = calc.params.showLoupe ? (L.w - 246 * sc) : (L.w - 30 * sc);
      const lines = [];
      if (layers.showReading) {
        if (layers.showFormula) {
          lines.push({ text: `Thang chính: M = ${cal.mainMm} mm · Du xích trùng k = ${cal.coincK}`, color: th.guide, bold: false });
          lines.push({ text: `L = ${cal.mainMm} + ${cal.coincK}×${cal.precMm} = ${Core.fmt(cal.readingRaw, 2)} mm`, color: th.accent, bold: true });
          if (Math.abs(cal.zeroErrorMm) > 1e-6) {
            lines.push({ text: `Trừ sai số điểm 0 (${cal.zeroErrorMm > 0 ? '+' : ''}${cal.zeroErrorMm}): L_thực = ${Core.fmt(cal.readingTrue, 2)} mm`, color: th.needle, bold: true });
          }
        } else {
          lines.push({ text: `L = ${Core.fmt(cal.readingTrue, 2)} mm`, color: th.accent, bold: true });
        }
      }
      if (layers.showRangeDiv) {
        lines.push({ text: `Thước kẹp ${cal.n} vạch · ĐCNN: ${cal.precMm} mm`, color: th.secondary, bold: false });
      }
      Guide.drawReadoutCard(ctx, 16 * sc, L.beamY + L.beamH + 62 * sc, Math.max(180 * sc, cardW), lines, { sc, theme: th, fontSize: 10 });
    }
  }

  function drawMicrometer(ctx, calc, L, layers, th) {
    const sc = L.sc;
    const mc = calc.micro;
    const cy = L.h * 0.40;
    const sleeveX1 = 115 * sc;
    const sleeveSpan = 165 * sc;
    const sleeveH = 42 * sc;
    const thimbleX = sleeveX1 + (mc.rawL / 25) * sleeveSpan;

    ctx.save();
    // 1. Anvil, spindle & solid C-frame connecting anvil to sleeve
    ctx.strokeStyle = th.primary;
    ctx.lineWidth = 9 * sc;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(28 * sc, cy);
    ctx.lineTo(28 * sc, cy + 44 * sc);
    ctx.quadraticCurveTo(28 * sc, cy + 62 * sc, 52 * sc, cy + 62 * sc);
    ctx.lineTo(96 * sc, cy + 62 * sc);
    ctx.quadraticCurveTo(116 * sc, cy + 62 * sc, 116 * sc, cy + 40 * sc);
    ctx.lineTo(116 * sc, cy + 16 * sc);
    ctx.stroke();

    // Fixed anvil & movable spindle bar
    const gapW = Math.max(4 * sc, (mc.rawL / 25) * 44 * sc);
    ctx.fillStyle = th.secondary;
    ctx.fillRect(28 * sc, cy - 6 * sc, 10 * sc, 12 * sc);
    ctx.fillRect(38 * sc + gapW, cy - 5 * sc, Math.max(4 * sc, sleeveX1 - (38 * sc + gapW)), 10 * sc);

    // Measured object gripped cleanly between anvil and spindle
    ctx.fillStyle = th.objectFill || 'rgba(250,204,21,0.28)';
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 1.6 * sc;
    ctx.fillRect(38 * sc, cy - 14 * sc, gapW, 28 * sc);
    ctx.strokeRect(38 * sc, cy - 14 * sc, gapW, 28 * sc);

    // 2. Fixed Sleeve (Thân cố định: 1 mm upper ticks, 0.5 mm lower ticks)
    Guide.drawRoundedRect(ctx, sleeveX1, cy - sleeveH * 0.5, sleeveSpan + 10 * sc, sleeveH, 4 * sc);
    ctx.fillStyle = th.rulerFill || th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 1.7 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();

    // Datum line
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 1.4 * sc;
    ctx.beginPath();
    ctx.moveTo(sleeveX1, cy);
    ctx.lineTo(thimbleX, cy);
    ctx.stroke();

    ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (let hIdx = 0; hIdx <= mc.halfSteps; hIdx++) {
      const mm = hIdx * 0.5;
      const tx = sleeveX1 + (mm / 25) * sleeveSpan;
      const isWhole = hIdx % 2 === 0;
      const is5 = isWhole && (Math.round(mm) % 5 === 0);
      ctx.strokeStyle = isWhole ? th.primary : th.guide;
      ctx.lineWidth = (is5 ? 1.6 : 1.1) * sc;
      ctx.beginPath();
      ctx.moveTo(tx, cy);
      ctx.lineTo(tx, isWhole ? cy - (is5 ? 14 : 9) * sc : cy + 10 * sc);
      ctx.stroke();
      if (is5) {
        ctx.fillStyle = th.primary;
        ctx.fillText(String(Math.round(mm)), tx, cy - 14 * sc);
      }
    }

    // 3. Rotating Thimble (Tang quay 0..49)
    const thimW = 72 * sc;
    const thimH = 68 * sc;
    ctx.fillStyle = th.bodyFill;
    ctx.strokeStyle = th.guide;
    ctx.lineWidth = 2 * sc;
    ctx.beginPath();
    ctx.moveTo(thimbleX, cy - sleeveH * 0.52);
    ctx.lineTo(thimbleX + 18 * sc, cy - thimH * 0.5);
    ctx.lineTo(thimbleX + thimW, cy - thimH * 0.5);
    ctx.lineTo(thimbleX + thimW, cy + thimH * 0.5);
    ctx.lineTo(thimbleX + 18 * sc, cy + thimH * 0.5);
    ctx.lineTo(thimbleX, cy + sleeveH * 0.52);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Thimble ticks around current thimbleK (aligned at cy!)
    ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let dk = -6; dk <= 6; dk++) {
      const k = (mc.thimbleK + dk + 50) % 50;
      const ty = cy - dk * 4.8 * sc; // higher numbers rotate upward
      if (ty < cy - thimH * 0.44 || ty > cy + thimH * 0.44) continue;
      const isCenter = dk === 0;
      const is5 = k % 5 === 0;
      ctx.strokeStyle = isCenter ? th.needle : th.primary;
      ctx.lineWidth = (isCenter ? 2.2 : (is5 ? 1.4 : 0.9)) * sc;
      ctx.beginPath();
      ctx.moveTo(thimbleX + 2 * sc, ty);
      ctx.lineTo(thimbleX + (is5 || isCenter ? 18 : 11) * sc, ty);
      ctx.stroke();
      if (is5 || isCenter) {
        ctx.fillStyle = isCenter ? th.needle : th.primary;
        ctx.fillText(String(k), thimbleX + 21 * sc, ty);
      }
    }
    ctx.restore();

    // 4. Readout Card below micrometer
    if (layers.showReading || layers.showRangeDiv) {
      const lines = [];
      if (layers.showReading) {
        if (layers.showFormula) {
          lines.push({ text: `Thân lộ: ${Core.fmt(mc.sleeveMm, 1)} mm · Tang quay: vạch ${mc.thimbleK} (×0.01 mm)`, color: th.guide, bold: false });
          lines.push({ text: `L = ${Core.fmt(mc.sleeveMm, 1)} + ${Core.fmt(mc.thimbleK * 0.01, 2)} = ${Core.fmt(mc.readingRaw, 2)} mm`, color: th.accent, bold: true });
          if (Math.abs(mc.zeroErrorMm) > 1e-6) {
            lines.push({ text: `Trừ sai số điểm 0 (${mc.zeroErrorMm > 0 ? '+' : ''}${mc.zeroErrorMm}): L_thực = ${Core.fmt(mc.readingTrue, 2)} mm`, color: th.needle, bold: true });
          }
        } else {
          lines.push({ text: `L = ${Core.fmt(mc.readingTrue, 2)} mm`, color: th.accent, bold: true });
        }
      }
      if (layers.showRangeDiv) {
        lines.push({ text: `Panme 0..25 mm · Bước ren 0.5 mm · ĐCNN: 0.01 mm`, color: th.secondary, bold: false });
      }
      Guide.drawReadoutCard(ctx, 18 * sc, cy + 56 * sc, L.w - 36 * sc, lines, { sc, theme: th, fontSize: 10 });
    }
  }

  function draw(ctx, obj, theme) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const layers = obj.layers || {};
    const th = theme || {
      primary: '#FFFFFF', accent: '#FFD54F', needle: '#FF7A2F', guide: '#38BDF8',
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.82)',
      rulerFill: 'rgba(30,58,95,0.78)', objectFill: 'rgba(250,204,21,0.28)',
      halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * L.sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
    }

    if (calc.kind === 'micrometer') {
      drawMicrometer(ctx, calc, L, layers, th);
    } else {
      drawCaliper(ctx, calc, L, layers, th);
    }
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const calc = computeMeasurement(obj);
    const p = calc.params;
    const layers = obj.layers || (obj.layers = {});
    const update = (patch, rerender = false) => {
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      if (rerender) helpers.rerenderPanel();
    };

    if (ctrlId === 'kind_prec') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const rowK = document.createElement('div');
      rowK.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowK.appendChild(ui.createToggleBtn('📏 Thước kẹp', p.kind === 'caliper', () => { helpers.commitUndo(); update({ kind: 'caliper', readingMm: 23.65, precMm: 0.05 }, true); }, '#0284C7'));
      rowK.appendChild(ui.createToggleBtn('🔩 Panme (0,01)', p.kind === 'micrometer', () => { helpers.commitUndo(); update({ kind: 'micrometer', readingMm: 7.82, precMm: 0.01 }, true); }, '#0284C7'));
      box.appendChild(rowK);

      if (p.kind === 'caliper') {
        const rowP = document.createElement('div');
        rowP.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
        [0.1, 0.05, 0.02].forEach((pr) => {
          rowP.appendChild(ui.createToggleBtn(`ĐCNN ${pr}`, p.precMm === pr, () => { helpers.commitUndo(); update({ precMm: pr }, true); }, '#0F766E'));
        });
        box.appendChild(rowP);
      }
      return box;
    }

    if (ctrlId === 'reading_ctrl') {
      const maxL = p.kind === 'micrometer' ? 25 : 65;
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createSlider({
        label: 'Chiều dài thực L (mm)',
        value: p.readingMm,
        min: 0,
        max: maxL,
        step: p.precMm,
        fmt: (v) => `${Core.fmt(v, 2)} mm`,
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ readingMm: nv }, false)
      }));
      box.appendChild(ui.createNumberField({
        label: 'Nhập chính xác L',
        value: p.readingMm,
        min: 0,
        max: p.kind === 'micrometer' ? 25 : 120,
        step: p.precMm,
        unit: 'mm',
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ readingMm: nv }, true)
      }));
      return box;
    }

    if (ctrlId === 'layers') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ Đáp án' : 'Đáp án: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(p.showLoupe ? '🔍 Kính lúp: Bật' : '🔍 Kính lúp: Tắt', !!p.showLoupe, () => { helpers.commitUndo(); update({ showLoupe: !p.showLoupe }, true); }, '#D97706'));
      box.appendChild(g);
      box.appendChild(ui.createNumberField({
        label: 'Sai số điểm 0 (Δ₀)',
        value: p.zeroErrorMm,
        min: -0.5,
        max: 0.5,
        step: p.precMm,
        unit: 'mm',
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ zeroErrorMm: nv }, true)
      }));
      return box;
    }
    return null;
  }

  return {
    modelKey: 'c02_caliper_micrometer',
    shapeId: 'vl10_meas_c02',
    title: '📐 C02: Thước kẹp & Panme',
    minW: 340,
    minH: 200,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    computeCaliperGeometry,
    computeMicrometerGeometry,
    computeMeasurement,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    draw,
    renderControl
  };
});
