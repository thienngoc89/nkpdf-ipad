/**
 * Model C12 — Sai số thị sai (Parallax) & Sai số điểm 0 (Zero-Point Error)
 * Reuses shared NKMeasCompLinearScale + NKMeasCompGuideLines to illustrate eye angle θ (Δx = d·tan θ) & zero offset!
 * Direct draggable eye handle (c12_eye) lets students visually see why eye MUST be perpendicular to the scale!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompLinearScale) || (typeof require === 'function' ? require('../components/linear_scale.js') : null),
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, LinearScale, Guide) {
  'use strict';

  const DEFAULT_PARAMS = {
    instrument: 'ruler',  // 'ruler' (C01 style horizontal) | 'cylinder' (C09 style vertical meniscus)
    trueVal: 5.0,         // true value (cm or mL)
    eyeAngleDeg: 25,      // -35° .. +35° (0° = perpendicular => zero parallax!)
    gapDist: 0.6,         // gap d between pointer/object & scale (scale units)
    zeroOffset: 0.0       // systematic zero-point shift
  };

  const controlSchema = [
    { id: 'inst_eye', label: 'Dụng cụ mẫu & Góc nhìn mắt θ (kéo biểu tượng mắt!)', defaultBasic: true },
    { id: 'vals_ctrl', label: 'Giá trị thực · Sai số điểm 0 (Δ₀)', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn tia nhìn, giá trị đọc sai & kết luận', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.instrument = p.instrument === 'cylinder' ? 'cylinder' : 'ruler';
    p.trueVal = p.instrument === 'cylinder'
      ? Core.clamp(Core.safeNum(p.trueVal, 50), 15, 85)
      : Core.clamp(Core.safeNum(p.trueVal, 5.0), 1.5, 8.5);
    p.eyeAngleDeg = Core.clamp(Core.safeNum(p.eyeAngleDeg, 25), -35, 35);
    p.gapDist = Core.clamp(Core.safeNum(p.gapDist, p.instrument === 'cylinder' ? 6 : 0.6), 0.1, 20);
    p.zeroOffset = Core.clamp(Core.safeNum(p.zeroOffset, 0), -5, 5);
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 470;
    const h = 290;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c12_parallax_zero',
      shapeId: 'vl10_meas_c12',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 310,
      minH: 210,
      teachMode: 'explain',
      layers: { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: true },
      colorScheme: 'auto',
      color: (style && style.color) || '#FFFFFF',
      width: Math.max(1.6, (style && style.width) || 2.0),
      params: validateParams(DEFAULT_PARAMS),
      labelOffsets: {}
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, DEFAULT_PARAMS, true);
    obj.angle = 0;
    obj.teachMode = 'explain';
  }

  /**
   * Pure Parallax + Zero-Point Error physics solver.
   * For eye offset angle θ from perpendicular: Δx_parallax = -d * tan(θ) (looking from right/above shifts projected mark left/down!).
   */
  function computeParallax(rawParams) {
    const p = validateParams(rawParams);
    const rad = Core.degToRad(p.eyeAngleDeg);
    const parallaxShift = -p.gapDist * Math.tan(rad);
    const apparentVal = Core.roundDec(p.trueVal + p.zeroOffset + parallaxShift, 2);
    const isCorrectEye = Math.abs(p.eyeAngleDeg) < 1.5;
    const unit = p.instrument === 'cylinder' ? 'mL' : 'cm';
    return {
      params: p,
      unit,
      trueVal: p.trueVal,
      zeroOffset: p.zeroOffset,
      parallaxShift: Core.roundDec(parallaxShift, 3),
      apparentVal,
      isCorrectEye
    };
  }

  function computeMeasurement(obj) {
    return computeParallax(obj.params);
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(310, obj.w || 470);
    const h = Math.max(210, obj.h || 290);
    const sc = Core.clamp(Math.min(w / 460, h / 280), 0.72, 1.8);
    const scaleX1 = 38 * sc;
    const scaleX2 = w - 38 * sc;
    const scaleY = h * 0.56;
    const spec = Core.buildTickSpec({
      minVal: 0,
      maxVal: calc.params.instrument === 'cylinder' ? 100 : 10,
      stepDiv: calc.params.instrument === 'cylinder' ? 2 : 0.2,
      majorEvery: 5
    });
    const truePx = LinearScale.valueToPos(spec, calc.trueVal + calc.zeroOffset, scaleX1, scaleX2);
    const appPx = LinearScale.valueToPos(spec, Core.clamp(calc.apparentVal, spec.minVal, spec.maxVal), scaleX1, scaleX2);
    const tipY = scaleY - 22 * sc;
    const eyeY = 38 * sc;
    const eyeDistY = tipY - eyeY;
    const eyeX = Core.clamp(truePx + eyeDistY * Math.tan(Core.degToRad(calc.params.eyeAngleDeg)), 30 * sc, w - 30 * sc);
    return { w, h, sc, scaleX1, scaleX2, scaleY, spec, truePx, appPx, tipY, eyeX, eyeY, eyeDistY };
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    return Transform.distToRect(lx, ly, 8 * L.sc, 8 * L.sc, L.w - 16 * L.sc, L.h - 16 * L.sc);
  }

  function getLocalHandles(obj) {
    const L = getLocalLayout(obj);
    return [{ x: L.eyeX, y: L.eyeY, role: 'c12_eye' }];
  }

  function dragLocalHandle(obj, role, lx) {
    if (role !== 'c12_eye') return false;
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const deg = Core.clamp(Core.radToDeg(Math.atan2(lx - L.truePx, Math.max(20, L.eyeDistY))), -35, 35);
    const snapped = Math.abs(deg) < 2.5 ? 0 : Math.round(deg);
    Core.syncParamsInPlace(obj, validateParams, { eyeAngleDeg: snapped });
    return true;
  }

  function draw(ctx, obj, theme) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const sc = L.sc;
    const p = calc.params;
    const layers = obj.layers || {};
    const th = theme || {
      primary: '#FFFFFF', accent: '#FFD54F', needle: '#FF7A2F', guide: '#38BDF8',
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.82)',
      danger: '#F87171', ok: '#4ADE80', halo: 'rgba(8,36,30,0.92)',
      hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    ctx.save();
    Guide.drawRoundedRect(ctx, 4 * sc, 4 * sc, L.w - 8 * sc, L.h - 8 * sc, 10 * sc);
    ctx.fillStyle = th.cardBg || th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 1.6 * sc;
    ctx.strokeStyle = th.muted;
    ctx.stroke();

    // 1. Scale bar
    Guide.drawRoundedRect(ctx, L.scaleX1 - 12 * sc, L.scaleY, (L.scaleX2 - L.scaleX1) + 24 * sc, 36 * sc, 5 * sc);
    ctx.fillStyle = th.rulerFill || 'rgba(30,58,95,0.72)';
    ctx.fill();
    ctx.strokeStyle = th.primary;
    ctx.lineWidth = 1.6 * sc;
    ctx.stroke();

    LinearScale.drawLinearScale(ctx, {
      spec: L.spec, orientation: 'h', startPx: L.scaleX1, endPx: L.scaleX2,
      basePos: L.scaleY, tickDir: 1, sc, majorLen: 14, midLen: 9, minorLen: 5,
      fontSize: 9.5, labelOffset: 24, color: th.primary, mutedColor: th.muted,
      accentColor: th.accent, haloColor: th.halo, drawBaseline: false, unitLabel: calc.unit
    });

    // 2. Pointer / object edge floating at gap d above the scale
    ctx.fillStyle = th.accent;
    ctx.beginPath();
    ctx.moveTo(L.truePx, L.tipY);
    ctx.lineTo(L.truePx - 6 * sc, L.tipY - 12 * sc);
    ctx.lineTo(L.truePx + 6 * sc, L.tipY - 12 * sc);
    ctx.closePath();
    ctx.fill();

    // 3. Perpendicular true normal line (green) & Eye line-of-sight ray (orange/red)
    if (layers.showGuides) {
      Guide.drawDashedGuide(ctx, L.truePx, L.eyeY, L.truePx, L.scaleY, { sc, color: th.ok, dash: [4, 4], width: 1.5 });
      const rayCol = calc.isCorrectEye ? th.ok : th.danger;
      ctx.strokeStyle = rayCol;
      ctx.lineWidth = 2 * sc;
      ctx.setLineDash([6 * sc, 3 * sc]);
      ctx.beginPath();
      ctx.moveTo(L.eyeX, L.eyeY);
      ctx.lineTo(L.truePx, L.tipY);
      ctx.lineTo(L.appPx, L.scaleY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Apparent reading highlight marker on scale
      ctx.beginPath();
      ctx.arc(L.appPx, L.scaleY, 4.5 * sc, 0, Math.PI * 2);
      ctx.fillStyle = rayCol;
      ctx.fill();
    }

    // 4. Draggable Eye Icon at (eyeX, eyeY)
    const eyeCol = calc.isCorrectEye ? th.ok : th.danger;
    ctx.strokeStyle = eyeCol;
    ctx.fillStyle = eyeCol;
    ctx.lineWidth = 2 * sc;
    ctx.beginPath();
    ctx.moveTo(L.eyeX - 16 * sc, L.eyeY);
    ctx.quadraticCurveTo(L.eyeX, L.eyeY - 11 * sc, L.eyeX + 16 * sc, L.eyeY);
    ctx.quadraticCurveTo(L.eyeX, L.eyeY + 11 * sc, L.eyeX - 16 * sc, L.eyeY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(L.eyeX, L.eyeY, 4.5 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(calc.isCorrectEye ? '👁 Vuông góc (0° — Đúng!)' : `👁 Lệch θ = ${p.eyeAngleDeg > 0 ? '+' : ''}${p.eyeAngleDeg}°`, L.eyeX, L.eyeY - 12 * sc);

    // 5. Bottom Readout Card
    const lines = [];
    if (layers.showReading) {
      lines.push({
        text: `Giá trị thực: ${Core.fmt(calc.trueVal, 2)} ${calc.unit}   |   Đọc được: ${Core.fmt(calc.apparentVal, 2)} ${calc.unit}`,
        color: calc.isCorrectEye ? th.ok : th.accent, bold: true
      });
      lines.push({
        text: calc.isCorrectEye
          ? `✓ Đặt mắt vuông góc thang chia: Sai số thị sai = 0${Math.abs(calc.zeroOffset) > 1e-6 ? ` (lệch điểm 0: ${calc.zeroOffset})` : ''}`
          : `⚠ Sai số thị sai Δx = ${calc.parallaxShift > 0 ? '+' : ''}${Core.fmt(calc.parallaxShift, 2)} ${calc.unit} (Kéo mắt về 0° để đọc đúng!)`,
        color: calc.isCorrectEye ? th.guide : th.danger, bold: false
      });
    }
    Guide.drawReadoutCard(ctx, 16 * sc, L.scaleY + 42 * sc, L.w - 32 * sc, lines, { sc, theme: th, fontSize: 10 });
    ctx.restore();
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const p = validateParams(obj.params);
    const layers = obj.layers || (obj.layers = {});
    const update = (patch, rerender = false) => {
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      if (rerender) helpers.rerenderPanel();
    };

    if (ctrlId === 'inst_eye') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      const rowI = document.createElement('div');
      rowI.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowI.appendChild(ui.createToggleBtn('📏 Thước (cm)', p.instrument === 'ruler', () => { helpers.commitUndo(); update({ instrument: 'ruler', trueVal: 5.0, gapDist: 0.6 }, true); }, '#0284C7'));
      rowI.appendChild(ui.createToggleBtn('🧪 Bình chia (mL)', p.instrument === 'cylinder', () => { helpers.commitUndo(); update({ instrument: 'cylinder', trueVal: 50, gapDist: 6 }, true); }, '#0284C7'));
      box.appendChild(rowI);

      box.appendChild(ui.createSlider({
        label: 'Góc lệch mắt θ (0° = vuông góc)', value: p.eyeAngleDeg, min: -35, max: 35, step: 1,
        fmt: (v) => `${v > 0 ? '+' : ''}${v}°`,
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ eyeAngleDeg: nv }, false)
      }));
      const qRow = document.createElement('div');
      qRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [[-25, 'Lệch trái −25°'], [0, '✓ Chuẩn 0°'], [25, 'Lệch phải +25°']].forEach(([deg, lbl]) => {
        qRow.appendChild(ui.createToggleBtn(lbl, p.eyeAngleDeg === deg, () => { helpers.commitUndo(); update({ eyeAngleDeg: deg }, true); }, deg === 0 ? '#16A34A' : '#DC2626'));
      });
      box.appendChild(qRow);
      return box;
    }

    if (ctrlId === 'vals_ctrl') {
      return ui.createNumberField({
        label: 'Sai số điểm 0 (Δ₀)', value: p.zeroOffset, min: -2, max: 2, step: 0.1,
        unit: p.instrument === 'cylinder' ? 'mL' : 'cm',
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ zeroOffset: nv }, true)
      });
    }

    if (ctrlId === 'layers') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(layers.showGuides ? '✓ Tia nhìn' : 'Tia nhìn: Ẩn', !!layers.showGuides, () => { helpers.commitUndo(); layers.showGuides = !layers.showGuides; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ Giá trị đọc' : 'Giá trị: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      return g;
    }
    return null;
  }

  return {
    modelKey: 'c12_parallax_zero',
    shapeId: 'vl10_meas_c12',
    title: '👁 C12: Sai số thị sai & Điểm 0',
    minW: 310,
    minH: 210,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    computeParallax,
    computeMeasurement,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    draw,
    renderControl
  };
});
