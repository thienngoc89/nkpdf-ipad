/**
 * NKPdf Measurement Lab — Model C03: Ampe kế, Vôn kế, Điện kế kim (Analog Electrical Meter)
 * Pure vector Canvas 2D + Pure Math UMD — zero DOM dependencies inside draw/solve.
 * Separate from schematic circuit symbols md_ampe_ke / md_von_ke / md_dien_ke.
 * Supports: Ammeter (A), Milliammeter (mA), Voltmeter (V), Millivoltmeter (mV), Center-zero Galvanometer (G),
 * SGK Hình 2.5 dual scale + terminals, direct needle drag, exact value input, 3 teaching modes, arbitrary rotation.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasurementSerialization) || (typeof require === 'function' ? require('../serialization.js') : null),
    (root && root.NKMeasCompArcDial) || (typeof require === 'function' ? require('../components/arc_dial.js') : null),
    (root && root.NKMeasCompNeedle) || (typeof require === 'function' ? require('../components/needle.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels.c03_analog_meter = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Serialization, ArcDial, Needle, Guide) {
  'use strict';

  const METER_PRESETS = {
    ammeter: {
      key: 'ammeter', label: 'Ampe kế (A)', symbol: 'A', unit: 'A',
      minVal: 0, maxVal: 3, stepDiv: 0.1, majorEvery: 10, value: 1.7,
      dualScale: true, lowMax: 0.6, lowStep: 0.02, lowMajor: 10, activeTerminal: 'high'
    },
    milli_ammeter: {
      key: 'milli_ammeter', label: 'mA kế', symbol: 'mA', unit: 'mA',
      minVal: 0, maxVal: 100, stepDiv: 2, majorEvery: 10, value: 46,
      dualScale: false, activeTerminal: 'high'
    },
    voltmeter: {
      key: 'voltmeter', label: 'Vôn kế (V)', symbol: 'V', unit: 'V',
      minVal: 0, maxVal: 15, stepDiv: 0.5, majorEvery: 10, value: 7.5,
      dualScale: true, lowMax: 3, lowStep: 0.1, lowMajor: 10, activeTerminal: 'high'
    },
    milli_voltmeter: {
      key: 'milli_voltmeter', label: 'mV kế', symbol: 'mV', unit: 'mV',
      minVal: 0, maxVal: 500, stepDiv: 10, majorEvery: 10, value: 240,
      dualScale: false, activeTerminal: 'high'
    },
    galvanometer: {
      key: 'galvanometer', label: 'Điện kế (G)', symbol: 'G', unit: 'mA',
      minVal: -5, maxVal: 5, stepDiv: 0.5, majorEvery: 2, value: -2,
      dualScale: false, activeTerminal: 'high'
    }
  };

  const DEFAULT_PARAMS = {
    meterType: 'ammeter',
    minVal: 0,
    maxVal: 3,
    stepDiv: 0.1,
    majorEvery: 10,
    value: 1.7,
    unit: 'A',
    dualScale: true,
    lowMax: 0.6,
    lowStep: 0.02,
    lowMajor: 10,
    activeTerminal: 'high', // 'high' | 'low'
    zeroOffset: 0,
    allowOverrange: false,
    arcStartDeg: -142,
    arcEndDeg: -38,
    instErrRule: 'half_div',
    customInstErr: 0.05,
    roundRule: 'sgk'
  };

  const teachModes = [
    { key: 'exercise_read', label: '🎯 Đọc số chỉ', bg: '#D97706' },
    { key: 'exercise_range_div', label: '📏 Tìm GHĐ–ĐCNN', bg: '#9333EA' },
    { key: 'explain', label: '🎓 Giảng giải', bg: '#16A34A' }
  ];

  const controlSchema = [
    { id: 'meter_type', label: 'Loại dụng cụ (A · mA · V · mV · Điện kế G)', defaultBasic: true },
    { id: 'reading_ctrl', label: 'Giá trị kim chỉ thị (kéo hoặc nhập trực tiếp)', defaultBasic: true },
    { id: 'terminal_scale', label: 'Chọn chốt cắm thang đo & GHĐ / ĐCNN', defaultBasic: true },
    { id: 'layers', label: 'Bật/Tắt đáp án, GHĐ–ĐCNN, đường dóng, sai số', defaultBasic: true },
    { id: 'advanced_opts', label: 'Sai số điểm 0 · Quá thang · Quy tắc làm tròn', defaultBasic: false }
  ];

  function applyTeachMode(obj, mode) {
    obj.teachMode = mode;
    if (mode === 'exercise_read') {
      obj.layers = { showReading: false, showRangeDiv: true, showGuides: false, showFormula: false, showError: false };
    } else if (mode === 'exercise_range_div') {
      obj.layers = { showReading: false, showRangeDiv: false, showGuides: false, showFormula: false, showError: false };
    } else {
      obj.layers = { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: false };
    }
  }

  function validateParams(raw) {
    const baseType = (raw && METER_PRESETS[raw.meterType]) ? raw.meterType : 'ammeter';
    const p = { ...DEFAULT_PARAMS, ...METER_PRESETS[baseType], ...(raw || {}) };
    p.meterType = baseType;
    p.minVal = Core.safeNum(p.minVal, 0);
    p.maxVal = Core.safeNum(p.maxVal, 3);
    if (p.maxVal <= p.minVal) p.maxVal = p.minVal + 1;
    p.stepDiv = Core.clamp(Core.safeNum(p.stepDiv, (p.maxVal - p.minVal) / 30), 1e-4, (p.maxVal - p.minVal) * 0.5);
    p.majorEvery = Core.clamp(Math.round(Core.safeNum(p.majorEvery, 10)), 1, 20);

    // Build active scale spec to verify bounds & clean step
    const activeLow = Boolean(p.dualScale && p.activeTerminal === 'low' && p.minVal === 0 && Core.safeNum(p.lowMax, 0) > 0);
    const activeMax = activeLow ? p.lowMax : p.maxVal;
    const activeStep = activeLow ? Core.safeNum(p.lowStep, p.lowMax / 30) : p.stepDiv;
    const spec = Core.buildTickSpec({ minVal: p.minVal, maxVal: activeMax, stepDiv: activeStep, majorEvery: activeLow ? (p.lowMajor || 10) : p.majorEvery });
    if (activeLow) {
      p.lowMax = spec.maxVal;
      p.lowStep = spec.stepDiv;
    } else {
      p.maxVal = spec.maxVal;
      p.stepDiv = spec.stepDiv;
    }

    p.allowOverrange = Boolean(p.allowOverrange);
    const overMargin = p.allowOverrange ? (spec.maxVal - spec.minVal) * 0.08 : 0;
    const underMargin = p.allowOverrange ? (spec.maxVal - spec.minVal) * 0.05 : 0;
    p.value = Core.clamp(Core.safeNum(p.value, spec.minVal), spec.minVal - underMargin, spec.maxVal + overMargin);
    p.zeroOffset = Core.clamp(Core.safeNum(p.zeroOffset, 0), -(spec.maxVal - spec.minVal) * 0.1, (spec.maxVal - spec.minVal) * 0.1);
    p.arcStartDeg = Core.clamp(Core.safeNum(p.arcStartDeg, -142), -170, -100);
    p.arcEndDeg = Core.clamp(Core.safeNum(p.arcEndDeg, -38), -80, -10);
    p.unit = String(p.unit || METER_PRESETS[baseType].unit);
    if (p.instErrRule !== 'one_div' && p.instErrRule !== 'custom') p.instErrRule = 'half_div';
    p.customInstErr = Math.max(0, Core.safeNum(p.customInstErr, spec.stepDiv * 0.5));
    if (p.roundRule !== 'sigfig1' && p.roundRule !== 'sigfig2') p.roundRule = 'sgk';
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 340;
    const h = 280;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c03_analog_meter',
      shapeId: 'vl10_meas_c03',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      minW: 220,
      minH: 190,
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
    const curType = (obj.params && obj.params.meterType) || 'ammeter';
    Core.syncParamsInPlace(obj, validateParams, { ...DEFAULT_PARAMS, ...(METER_PRESETS[curType] || METER_PRESETS.ammeter), meterType: curType }, true);
    obj.angle = 0;
    applyTeachMode(obj, 'explain');
  }

  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    const activeLow = Boolean(p.dualScale && p.activeTerminal === 'low' && p.minVal === 0 && p.lowMax > 0);
    const outerSpec = Core.buildTickSpec({
      minVal: p.minVal, maxVal: p.maxVal, stepDiv: p.stepDiv, majorEvery: p.majorEvery
    });
    const innerSpec = (p.dualScale && p.minVal === 0 && p.lowMax > 0)
      ? Core.buildTickSpec({ minVal: 0, maxVal: p.lowMax, stepDiv: p.lowStep || (p.lowMax / 30), majorEvery: p.lowMajor || 10 })
      : null;
    const activeSpec = activeLow && innerSpec ? innerSpec : outerSpec;
    const displayedReading = p.value + p.zeroOffset;
    const needleAngleRad = ArcDial.valueToAngleRad(activeSpec, displayedReading, p.arcStartDeg, p.arcEndDeg);
    const isOverrange = displayedReading > activeSpec.maxVal + 1e-9 || displayedReading < activeSpec.minVal - 1e-9;
    const instErrExact = Core.computeInstrumentError(activeSpec.stepDiv, p.instErrRule, p.customInstErr);
    const formatted = Core.formatMeasurementResult(p.value, instErrExact, {
      roundRule: p.roundRule, stepDiv: activeSpec.stepDiv, unit: p.unit
    });

    return {
      params: p,
      preset: METER_PRESETS[p.meterType] || METER_PRESETS.ammeter,
      outerSpec,
      innerSpec,
      activeSpec,
      activeLow,
      displayedReading,
      needleAngleRad,
      isOverrange,
      instErrExact,
      formatted
    };
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(220, obj.w || 340);
    const h = Math.max(190, obj.h || 280);
    const sc = Core.clamp(Math.min(w / 320, h / 260), 0.68, 1.85);
    const pad = 10 * sc;
    const bodyX = pad;
    const bodyY = pad;
    const bodyW = w - pad * 2;
    const bodyH = h - pad * 2;
    const faceX = bodyX + 12 * sc;
    const faceY = bodyY + 12 * sc;
    const faceW = bodyW - 24 * sc;
    const termStripH = 44 * sc;
    const faceH = Math.max(96 * sc, bodyH - termStripH - 22 * sc);

    const cx = faceX + faceW * 0.5;
    const cy = faceY + faceH * 0.86;
    const dialRadius = Math.min(faceW * 0.43, faceH * 0.68);
    const needleLen = dialRadius * 0.98;
    const tipX = cx + Math.cos(calc.needleAngleRad) * needleLen;
    const tipY = cy + Math.sin(calc.needleAngleRad) * needleLen;
    return { w, h, sc, bodyX, bodyY, bodyW, bodyH, faceX, faceY, faceW, faceH, termStripH, cx, cy, dialRadius, needleLen, tipX, tipY };
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    return Transform.distToRect(lx, ly, L.bodyX, L.bodyY, L.bodyW, L.bodyH);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    // Provide grab point at needle tip AND 65% along needle shaft so dragging feels effortless on iPad!
    const midX = L.cx + Math.cos(calc.needleAngleRad) * (L.needleLen * 0.65);
    const midY = L.cy + Math.sin(calc.needleAngleRad) * (L.needleLen * 0.65);
    return [
      { x: L.tipX, y: L.tipY, role: 'c03_needle' },
      { x: midX, y: midY, role: 'c03_needle' }
    ];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'c03_needle') return false;
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const p = calc.params;
    const ang = Math.atan2(ly - L.cy, lx - L.cx);
    const rawDisp = ArcDial.angleRadToValue(calc.activeSpec, ang, p.arcStartDeg, p.arcEndDeg, p.allowOverrange);
    const rawVal = rawDisp - p.zeroOffset;
    const halfStep = calc.activeSpec.stepDiv * 0.5;
    const snapped = Core.roundToStep(rawVal, halfStep, calc.activeSpec.minVal);
    Core.syncParamsInPlace(obj, validateParams, { value: snapped });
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
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.72)',
      bodyStroke: '#E2E8F0', faceFill: 'rgba(11,24,38,0.88)', danger: '#F87171',
      halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    // 1. Meter outer casing
    ctx.save();
    Guide.drawRoundedRect(ctx, L.bodyX, L.bodyY, L.bodyW, L.bodyH, 12 * sc);
    ctx.fillStyle = th.cardBg || th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 2.0 * sc;
    ctx.strokeStyle = th.bodyStroke;
    ctx.stroke();

    // 2. Inner glass dial window
    Guide.drawRoundedRect(ctx, L.faceX, L.faceY, L.faceW, L.faceH, 8 * sc);
    ctx.fillStyle = th.faceFill;
    ctx.fill();
    ctx.lineWidth = 1.4 * sc;
    ctx.strokeStyle = th.muted;
    ctx.stroke();
    ctx.restore();

    // 3. Outer Arc Scale (shared ArcDial component)
    ArcDial.drawArcScale(ctx, {
      spec: calc.outerSpec,
      cx: L.cx,
      cy: L.cy,
      radius: L.dialRadius,
      startDeg: p.arcStartDeg,
      endDeg: p.arcEndDeg,
      tickDir: 'out',
      sc,
      majorLen: 12,
      midLen: 8.5,
      minorLen: 5,
      fontSize: 10,
      labelOffset: 22,
      color: calc.activeLow ? th.muted : th.primary,
      mutedColor: th.muted,
      accentColor: th.accent,
      labelColor: calc.activeLow ? th.muted : th.primary,
      haloColor: th.halo,
      showOverrangeZone: p.allowOverrange,
      dangerColor: th.danger
    });

    // Optional inner secondary scale (like SGK Hình 2.5 Ampe kế 0.6 A / 3 A)
    if (calc.innerSpec) {
      ArcDial.drawArcScale(ctx, {
        spec: calc.innerSpec,
        cx: L.cx,
        cy: L.cy,
        radius: L.dialRadius * 0.78,
        startDeg: p.arcStartDeg,
        endDeg: p.arcEndDeg,
        tickDir: 'in',
        sc,
        majorLen: 8,
        midLen: 5.5,
        minorLen: 3.5,
        fontSize: 9,
        labelOffset: 16,
        color: calc.activeLow ? th.accent : th.muted,
        mutedColor: th.muted,
        labelColor: calc.activeLow ? th.accent : th.muted,
        haloColor: th.halo
      });
    }

    // 4. Center meter symbol (A / mA / V / mV / G) + DC line under symbol
    ctx.save();
    ctx.font = `800 ${Math.round(20 * sc)}px "Times New Roman", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const symY = L.cy - L.dialRadius * 0.36;
    ctx.fillStyle = th.primary;
    ctx.fillText(calc.preset.symbol, L.cx, symY);
    // Underline bar (DC symbol)
    ctx.strokeStyle = th.primary;
    ctx.lineWidth = 1.6 * sc;
    ctx.beginPath();
    ctx.moveTo(L.cx - 10 * sc, symY + 12 * sc);
    ctx.lineTo(L.cx + 10 * sc, symY + 12 * sc);
    ctx.stroke();
    ctx.restore();

    // 5. Optional ray guide line from pivot past needle tip
    if (layers.showGuides) {
      const extLen = L.dialRadius + 16 * sc;
      Guide.drawDashedGuide(
        ctx,
        L.cx, L.cy,
        L.cx + Math.cos(calc.needleAngleRad) * extLen,
        L.cy + Math.sin(calc.needleAngleRad) * extLen,
        th.guide, sc, 1.3
      );
    }

    // 6. Rotary Needle (shared Needle component)
    Needle.drawRotaryNeedle(ctx, {
      cx: L.cx,
      cy: L.cy,
      length: L.needleLen,
      angleRad: calc.needleAngleRad,
      sc,
      color: calc.isOverrange ? th.danger : th.needle,
      haloColor: th.halo,
      pivotFill: th.faceFill,
      pivotStroke: th.primary
    });

    // 7. Bottom Binding Terminals (matching SGK Hình 2.5: black '−' left, red range terminals right)
    const termY = L.faceY + L.faceH + L.termStripH * 0.52;
    const termR = 9.5 * sc;
    const terminals = calc.innerSpec
      ? [
          { x: L.bodyX + L.bodyW * 0.22, col: '#1E293B', ring: th.primary, lbl: '−', active: true },
          { x: L.bodyX + L.bodyW * 0.54, col: '#DC2626', ring: calc.activeLow ? th.accent : th.muted, lbl: `${Core.fmtClean(calc.innerSpec.maxVal, 2)} ${p.unit}`, active: calc.activeLow },
          { x: L.bodyX + L.bodyW * 0.80, col: '#DC2626', ring: !calc.activeLow ? th.accent : th.muted, lbl: `${Core.fmtClean(calc.outerSpec.maxVal, 2)} ${p.unit}`, active: !calc.activeLow }
        ]
      : [
          { x: L.bodyX + L.bodyW * 0.30, col: '#1E293B', ring: th.primary, lbl: '−', active: true },
          { x: L.bodyX + L.bodyW * 0.70, col: '#DC2626', ring: th.accent, lbl: `+ (${Core.fmtClean(calc.outerSpec.maxVal, 2)} ${p.unit})`, active: true }
        ];

    ctx.save();
    terminals.forEach((tm) => {
      ctx.beginPath();
      ctx.arc(tm.x, termY - 5 * sc, termR, 0, Math.PI * 2);
      ctx.fillStyle = tm.col;
      ctx.fill();
      ctx.lineWidth = (tm.active ? 2.6 : 1.3) * sc;
      ctx.strokeStyle = tm.ring;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tm.x, termY - 5 * sc, termR * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();

      ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = tm.active ? th.primary : th.muted;
      ctx.fillText(tm.lbl, tm.x, termY + termR - 2 * sc);
    });
    ctx.restore();

    // 8. Live Readout / Teaching Mode Badge (inside top corners of face, never blocking ticks!)
    const lines = [];
    if (calc.isOverrange) {
      lines.push({ text: '⚠ QUÁ GIỚI HẠN ĐO!', color: th.danger, bold: true });
    }
    if (layers.showReading) {
      const txt = layers.showError
        ? `${calc.preset.symbol} = ${calc.formatted.formatted}`
        : `Số chỉ: ${Core.fmt(p.value, calc.activeSpec.decimals)} ${p.unit}`;
      lines.push({ text: txt, color: th.accent, bold: true });
    } else if (obj.teachMode === 'exercise_read') {
      lines.push({ text: '🎯 Đọc số chỉ kim = ?', color: th.accent, bold: true });
    }
    if (layers.showRangeDiv) {
      const ghdStr = calc.activeSpec.minVal < 0
        ? `Thang: ${Core.fmtClean(calc.activeSpec.minVal, 2)}..+${Core.fmtClean(calc.activeSpec.maxVal, 2)} ${p.unit}`
        : `GHĐ: ${Core.fmtClean(calc.activeSpec.maxVal, 3)} ${p.unit}`;
      lines.push({ text: `${ghdStr} · ĐCNN: ${Core.fmtClean(calc.activeSpec.stepDiv, 4)} ${p.unit}`, color: th.hudText });
    } else if (obj.teachMode === 'exercise_range_div') {
      lines.push({ text: '📏 Xác định GHĐ = ? · ĐCNN = ?', color: th.accent, bold: true });
    }
    if (Math.abs(p.zeroOffset) > 1e-6 && layers.showReading) {
      lines.push({ text: `Lệch 0: ${p.zeroOffset > 0 ? '+' : ''}${Core.fmt(p.zeroOffset, calc.activeSpec.decimals)} ${p.unit}`, color: th.danger });
    }

    if (lines.length > 0) {
      const cardW = Math.min(L.faceW - 12 * sc, 215 * sc);
      Guide.drawReadoutCard(ctx, { x: L.faceX + (L.faceW - cardW) * 0.5, y: L.bodyY + L.bodyH + 6 * sc, w: cardW }, lines, th, sc);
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

    if (ctrlId === 'meter_type') {
      const items = Object.keys(METER_PRESETS).map((k) => ({ key: k, label: METER_PRESETS[k].label }));
      return ui.createSelectChips('Loại dụng cụ đo điện:', items, p.meterType, (k) => {
        ui.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { ...DEFAULT_PARAMS, ...METER_PRESETS[k], meterType: k }, true);
        helpers.redraw();
        helpers.rerenderPanel();
      }, 2);
    }

    if (ctrlId === 'reading_ctrl') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      const spec = calc.activeSpec;
      box.appendChild(ui.createTouchSlider({
        label: 'Số chỉ kim (kéo trực tiếp trên mặt đồng hồ)',
        min: spec.minVal,
        max: spec.maxVal,
        step: spec.stepDiv * 0.5,
        value: Core.clamp(p.value, spec.minVal, spec.maxVal),
        fmt: (v) => `${Core.fmt(v, spec.decimals)} ${p.unit}`,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ value: v })
      }));
      box.appendChild(ui.createNumberField({
        label: 'Nhập chính xác giá trị',
        value: Core.roundDec(p.value, spec.decimals + 1),
        min: spec.minVal,
        max: spec.maxVal,
        step: spec.stepDiv * 0.5,
        unit: p.unit,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ value: v }, true)
      }));
      return box;
    }

    if (ctrlId === 'terminal_scale') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      if (calc.innerSpec) {
        box.appendChild(ui.createSelectChips('Chốt cắm thang đo (kiểu Hình 2.5 SGK):', [
          { key: 'low', label: `Chốt ${Core.fmtClean(calc.innerSpec.maxVal, 2)} ${p.unit}` },
          { key: 'high', label: `Chốt ${Core.fmtClean(calc.outerSpec.maxVal, 2)} ${p.unit}` }
        ], p.activeTerminal, (term) => {
          ui.commitUndo();
          const newMax = term === 'low' ? calc.innerSpec.maxVal : calc.outerSpec.maxVal;
          update({ activeTerminal: term, value: Core.clamp(p.value, 0, newMax) }, true);
        }, 2));
      }
      box.appendChild(ui.createNumberField({
        label: 'GHĐ thang chính',
        value: p.maxVal, min: 0.1, max: 1000, step: p.maxVal >= 10 ? 5 : 0.5, unit: p.unit,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ maxVal: v, activeTerminal: 'high' }, true)
      }));
      box.appendChild(ui.createNumberField({
        label: 'ĐCNN thang chính',
        value: p.stepDiv, min: 0.001, max: p.maxVal * 0.5, step: p.stepDiv >= 1 ? 0.5 : 0.05, unit: p.unit,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ stepDiv: v, activeTerminal: 'high' }, true)
      }));
      return box;
    }

    if (ctrlId === 'layers') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      const mkTog = (key, onLbl, offLbl) => ui.createBtn(
        layers[key] ? onLbl : offLbl,
        layers[key] ? '#0F766E' : '#334155',
        () => {
          ui.commitUndo();
          layers[key] = !layers[key];
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 30, fontSize: 10.8 }
      );
      grid.appendChild(mkTog('showReading', '✓ Đáp án số chỉ', '🙈 Ẩn đáp án'));
      grid.appendChild(mkTog('showRangeDiv', '✓ GHĐ & ĐCNN', 'Ẩn GHĐ–ĐCNN'));
      grid.appendChild(mkTog('showGuides', '✓ Tia dóng kim', 'Tia dóng: Tắt'));
      grid.appendChild(mkTog('showError', '✓ Sai số dụng cụ', 'Sai số: Ẩn'));
      return grid;
    }

    if (ctrlId === 'advanced_opts') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createTouchSlider({
        label: 'Sai số điểm 0 (lệch kim ban đầu)',
        min: -calc.activeSpec.stepDiv * 3,
        max: calc.activeSpec.stepDiv * 3,
        step: calc.activeSpec.stepDiv * 0.5,
        value: p.zeroOffset,
        fmt: (v) => `${v > 0 ? '+' : ''}${Core.fmt(v, calc.activeSpec.decimals + 1)} ${p.unit}`,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ zeroOffset: v })
      }));
      box.appendChild(ui.createBtn(
        p.allowOverrange ? '⚠ Cho phép minh họa quá thang: Bật' : '🔒 Khóa kim trong GHĐ',
        p.allowOverrange ? '#DC2626' : '#334155',
        () => { ui.commitUndo(); update({ allowOverrange: !p.allowOverrange }, true); },
        { minHeight: 30, fontSize: 10.8 }
      ));
      box.appendChild(ui.createSelectChips('Sai số dụng cụ:', [
        { key: 'half_div', label: '½ ĐCNN (SGK)' },
        { key: 'one_div', label: '1 ĐCNN' },
        { key: 'custom', label: 'Nhập tay' }
      ], p.instErrRule, (r) => { ui.commitUndo(); update({ instErrRule: r }, true); }, 3));
      return box;
    }

    return null;
  }

  return {
    id: 'c03_analog_meter',
    shapeId: 'vl10_meas_c03',
    title: '📟 C03: Ampe kế · Vôn kế · Điện kế kim',
    allowRotate: true,
    minW: 220,
    minH: 190,
    teachModes,
    applyTeachMode,
    METER_PRESETS,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    computeMeasurement,
    getLocalLayout,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    draw,
    renderControl
  };
});
