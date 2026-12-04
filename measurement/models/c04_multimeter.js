/**
 * Model C04 — Đồng hồ đo điện đa năng (Hiện số & Kim khung quay — Hình 2.6 SGK)
 * SGK Vật lí 10 KNTT, Bài 2 (Hình 2.6, tr. 14) & Tái sử dụng VL11 Chương IV.
 * Features: 5-zone selector (OFF, V=, V~, A=, Ω), 4 jacks (10A, mA, VΩ, COM), OL overload, wrong-port safety alert!
 * Reuses: NKMeasurementCore, NKMeasurementTransform, NKMeasCompArcDial, NKMeasCompNeedle, NKMeasCompDigitalDisplay, NKMeasCompGuideLines.
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompArcDial) || (typeof require === 'function' ? require('../components/arc_dial.js') : null),
    (root && root.NKMeasCompNeedle) || (typeof require === 'function' ? require('../components/needle.js') : null),
    (root && root.NKMeasCompDigitalDisplay) || (typeof require === 'function' ? require('../components/digital_display.js') : null),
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, ArcDial, Needle, DigitalDisp, Guide) {
  'use strict';

  const SELECTOR_RANGES = {
    OFF:    { label: 'OFF',      mode: 'OFF', unit: '',   max: 0,    dec: 0, reqPort: null,   knobDeg: -90 },
    DCV_2:  { label: 'V= 2V',    mode: 'DCV', unit: 'V',  max: 2,    dec: 3, reqPort: 'VOhm', knobDeg: -58 },
    DCV_20: { label: 'V= 20V',   mode: 'DCV', unit: 'V',  max: 20,   dec: 2, reqPort: 'VOhm', knobDeg: -30 },
    ACV_200:{ label: 'V~ 200V',  mode: 'ACV', unit: 'V',  max: 200,  dec: 1, reqPort: 'VOhm', knobDeg: 10 },
    DCA_200m:{ label: 'A= 200mA',mode: 'DCA', unit: 'mA', max: 200,  dec: 1, reqPort: 'mA',   knobDeg: 55 },
    DCA_10A:{ label: 'A= 10A',   mode: 'DCA', unit: 'A',  max: 10,   dec: 2, reqPort: '10A',  knobDeg: 85 },
    OHM_2k: { label: 'Ω 2kΩ',    mode: 'OHM', unit: 'kΩ', max: 2,    dec: 3, reqPort: 'VOhm', knobDeg: 135 }
  };

  const DEFAULT_PARAMS = {
    kind: 'digital',         // 'digital' | 'analog'
    selector: 'DCV_20',      // key in SELECTOR_RANGES
    redPort: 'VOhm',         // 'VOhm' | 'mA' | '10A'
    measuredVal: 12.50,      // true quantity being measured in active unit
    holdMode: false,
    showProbes: true
  };

  const controlSchema = [
    { id: 'kind_sel', label: 'Kiểu đồng hồ (Hiện số / Kim) & Núm xoay thang đo', defaultBasic: true },
    { id: 'port_val', label: 'Cổng cắm que đỏ (10A / mA / VΩ) & Giá trị cần đo', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn đáp án, cảnh báo an toàn & dây đo', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.kind = p.kind === 'analog' ? 'analog' : 'digital';
    if (!SELECTOR_RANGES[p.selector]) p.selector = 'DCV_20';
    if (p.redPort !== '10A' && p.redPort !== 'mA') p.redPort = 'VOhm';
    p.measuredVal = Core.clamp(Core.safeNum(p.measuredVal, 12.5), -1000, 1000);
    p.holdMode = Boolean(p.holdMode);
    p.showProbes = p.showProbes !== false;
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 270;
    const h = 390;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c04_multimeter',
      shapeId: 'vl10_meas_c04',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      minW: 195,
      minH: 270,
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
    Core.syncParamsInPlace(obj, validateParams, DEFAULT_PARAMS, true);
    obj.angle = 0;
    obj.teachMode = 'explain';
  }

  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    const range = SELECTOR_RANGES[p.selector];
    const isOff = range.mode === 'OFF';
    const wrongPort = !isOff && range.reqPort !== p.redPort;
    const isOverload = !isOff && Math.abs(p.measuredVal) > range.max + 1e-9;
    const displayText = isOff ? 'OFF' : (isOverload ? 'OL' : Core.fmt(p.measuredVal, range.dec));
    const analogSpec = Core.buildTickSpec({
      minVal: 0,
      maxVal: Math.max(1, range.max || 10),
      stepDiv: Math.max(0.05, (range.max || 10) / 20),
      majorEvery: 4
    });
    return {
      params: p,
      range,
      isOff,
      wrongPort,
      isOverload,
      displayText,
      analogSpec
    };
  }

  function getLocalLayout(obj) {
    const w = Math.max(195, obj.w || 270);
    const h = Math.max(270, obj.h || 390);
    const sc = Core.clamp(Math.min(w / 260, h / 380), 0.7, 1.8);
    const bodyX = 16 * sc;
    const bodyY = 12 * sc;
    const bodyW = w - 32 * sc;
    const bodyH = h - 76 * sc;
    const dialCx = w * 0.5;
    const dialCy = bodyY + bodyH * 0.61;
    const dialR = Math.min(bodyW * 0.25, bodyH * 0.185);
    return { w, h, sc, bodyX, bodyY, bodyW, bodyH, dialCx, dialCy, dialR };
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    return Transform.distToRect(lx, ly, L.bodyX, L.bodyY, L.bodyW, L.bodyH);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    if (calc.params.kind !== 'analog' || calc.isOff) return [];
    const L = getLocalLayout(obj);
    const faceCy = L.bodyY + 94 * L.sc;
    const faceR = Math.min(L.bodyW * 0.36, 72 * L.sc);
    const clamped = Core.clamp(Math.abs(calc.params.measuredVal), 0, calc.range.max || 10);
    const ang = ArcDial.valueToAngleRad(calc.analogSpec, clamped, -142, -38);
    return [{ x: L.dialCx + Math.cos(ang) * faceR * 0.85, y: faceCy + Math.sin(ang) * faceR * 0.85, role: 'c04_needle' }];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'c04_needle') return false;
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj);
    const faceCy = L.bodyY + 94 * L.sc;
    const ang = Math.atan2(ly - faceCy, lx - L.dialCx);
    const val = ArcDial.angleRadToValue(calc.analogSpec, ang, -142, -38, false);
    const step = Math.pow(10, -Math.min(2, calc.range.dec));
    Core.syncParamsInPlace(obj, validateParams, { measuredVal: Core.roundToStep(val, step, 0) });
    return true;
  }

  function draw(ctx, obj, theme) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj);
    const sc = L.sc;
    const p = calc.params;
    const layers = obj.layers || {};
    const th = theme || {
      primary: '#FFFFFF', accent: '#FFD54F', needle: '#FF7A2F', guide: '#38BDF8',
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.82)',
      faceFill: 'rgba(11,24,38,0.9)', danger: '#F87171', halo: 'rgba(8,36,30,0.92)',
      hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
    }

    // 1. Multimeter yellow/slate protective holster body
    Guide.drawRoundedRect(ctx, L.bodyX, L.bodyY, L.bodyW, L.bodyH, 14 * sc);
    ctx.fillStyle = th.id === 'tv3' ? '#1E1E1E' : (th.isDark ? 'rgba(234, 179, 8, 0.22)' : 'rgba(250, 204, 21, 0.28)');
    ctx.fill();
    ctx.lineWidth = 2.2 * sc;
    ctx.strokeStyle = calc.wrongPort ? th.danger : th.primary;
    ctx.stroke();

    // Inner dark faceplate
    Guide.drawRoundedRect(ctx, L.bodyX + 8 * sc, L.bodyY + 8 * sc, L.bodyW - 16 * sc, L.bodyH - 16 * sc, 10 * sc);
    ctx.fillStyle = th.bodyFill;
    ctx.fill();

    // 2. Top Display (LCD for digital / Dual-arc meter for analog)
    const dispX = L.bodyX + 16 * sc;
    const dispY = L.bodyY + 15 * sc;
    const dispW = L.bodyW - 32 * sc;
    const dispH = L.bodyH * 0.26;

    if (p.kind === 'digital') {
      const badges = [calc.range.mode !== 'OFF' ? calc.range.label : 'OFF'];
      if (p.holdMode) badges.push('HOLD');
      DigitalDisp.drawDigitalDisplay(ctx, {
        x: dispX, y: dispY, w: dispW, h: dispH, sc,
        mode: 'lcd',
        valueText: calc.displayText,
        unitText: calc.isOff ? '' : calc.range.unit,
        badges,
        isOverload: calc.isOverload,
        hiddenAnswer: !layers.showReading && !calc.isOff,
        theme: th
      });
    } else {
      Guide.drawRoundedRect(ctx, dispX, dispY, dispW, dispH, 8 * sc);
      ctx.fillStyle = th.faceFill;
      ctx.fill();
      ctx.strokeStyle = th.muted;
      ctx.lineWidth = 1.4 * sc;
      ctx.stroke();
      const pivY = dispY + dispH * 0.88;
      const rad = Math.min(dispW * 0.40, dispH * 0.72);
      ArcDial.drawArcScale(ctx, {
        spec: calc.analogSpec,
        cx: L.dialCx, cy: pivY, radius: rad,
        startDeg: -142, endDeg: -38, sc,
        tickDir: 'out', majorLen: 8, midLen: 5.5, minorLen: 3.5,
        fontSize: 7.5, labelOffset: 13,
        color: th.primary, mutedColor: th.muted, accentColor: th.accent, haloColor: th.halo
      });
      const clamped = Core.clamp(Math.abs(p.measuredVal), 0, calc.range.max || 10);
      const ang = calc.isOff ? Core.degToRad(-142) : ArcDial.valueToAngleRad(calc.analogSpec, clamped, -142, -38);
      Needle.drawRotaryNeedle(ctx, {
        cx: L.dialCx, cy: pivY, angleRad: ang, length: rad * 0.94, tailLength: 6 * sc,
        sc, color: calc.isOverload ? th.danger : th.needle, pivotFill: th.primary, width: 2.2
      });
    }

    // 3. Rotary Range Selector Knob
    ctx.save();
    ctx.beginPath();
    ctx.arc(L.dialCx, L.dialCy, L.dialR, 0, Math.PI * 2);
    ctx.fillStyle = th.isDark ? '#1E293B' : '#E2E8F0';
    ctx.fill();
    ctx.lineWidth = 1.8 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();

    // Selector labels around ring
    const ringR = L.dialR + 15 * sc;
    ctx.font = `700 ${Math.round(7.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    Object.entries(SELECTOR_RANGES).forEach(([k, cfg]) => {
      const r = Core.degToRad(cfg.knobDeg);
      const lx = L.dialCx + Math.cos(r) * ringR;
      const ly = L.dialCy + Math.sin(r) * ringR;
      ctx.fillStyle = k === p.selector ? th.accent : th.muted;
      ctx.fillText(cfg.label.split(' ')[0], lx, ly);
    });

    // Pointer bar inside knob
    const kRad = Core.degToRad(calc.range.knobDeg);
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 4 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(L.dialCx - Math.cos(kRad) * L.dialR * 0.45, L.dialCy - Math.sin(kRad) * L.dialR * 0.45);
    ctx.lineTo(L.dialCx + Math.cos(kRad) * L.dialR * 0.80, L.dialCy + Math.sin(kRad) * L.dialR * 0.80);
    ctx.stroke();
    ctx.restore();

    // 4. Bottom 4 Banana Jacks (10A · mA · COM · VΩ)
    const jacks = [
      { id: '10A', label: '10A', col: '#EF4444' },
      { id: 'mA',  label: 'mA',  col: '#F97316' },
      { id: 'COM', label: 'COM', col: '#0F172A' },
      { id: 'VOhm',label: 'VΩ',  col: '#DC2626' }
    ];
    const jackY = L.bodyY + L.bodyH - 30 * sc;
    const jackSpan = L.bodyW - 44 * sc;
    jacks.forEach((jk, idx) => {
      const jx = L.bodyX + 22 * sc + (jackSpan * idx) / 3;
      const isPluggedRed = jk.id === p.redPort;
      const isPluggedBlk = jk.id === 'COM';
      ctx.beginPath();
      ctx.arc(jx, jackY, 9.5 * sc, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.lineWidth = (isPluggedRed || isPluggedBlk ? 3.2 : 1.6) * sc;
      ctx.strokeStyle = (isPluggedRed && calc.wrongPort) ? '#EF4444' : (isPluggedRed ? '#FFD54F' : jk.col);
      ctx.stroke();

      if (p.showProbes && (isPluggedRed || isPluggedBlk)) {
        ctx.beginPath();
        ctx.arc(jx, jackY, 4.5 * sc, 0, Math.PI * 2);
        ctx.fillStyle = isPluggedRed ? '#EF4444' : '#64748B';
        ctx.fill();
      }
      ctx.font = `800 ${Math.round(8.2 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = isPluggedRed ? th.accent : th.secondary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(jk.label, jx, jackY + 11 * sc);
    });

    // 5. Readout & Safety Warning Card below multimeter
    const lines = [];
    if (calc.wrongPort) {
      lines.push({ text: `⚠ Cắm nhầm cổng! Thang ${calc.range.label} phải cắm cổng ${calc.range.reqPort}`, color: th.danger, bold: true });
    }
    if (calc.isOverload) {
      lines.push({ text: `⚠ Quá thang đo (OL)! Vượt ${calc.range.max} ${calc.range.unit}`, color: th.danger, bold: true });
    }
    if (layers.showReading && !calc.isOff) {
      lines.push({
        text: calc.isOverload ? `Hiển thị: OL (giá trị thực: ${p.measuredVal} ${calc.range.unit})` : `Kết quả: ${calc.displayText} ${calc.range.unit} (${calc.range.label})`,
        color: th.accent, bold: true
      });
    } else if (layers.showRangeDiv) {
      lines.push({ text: `Thang chọn: ${calc.range.label} · Cổng đỏ: ${p.redPort}`, color: th.secondary, bold: false });
    }
    if (lines.length) {
      Guide.drawReadoutCard(ctx, L.bodyX, L.bodyY + L.bodyH + 6 * sc, L.bodyW, lines, { sc, theme: th, fontSize: 9.8 });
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

    if (ctrlId === 'kind_sel') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const rowK = document.createElement('div');
      rowK.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowK.appendChild(ui.createToggleBtn('📟 Vạn năng số', p.kind === 'digital', () => { helpers.commitUndo(); update({ kind: 'digital' }, true); }, '#0284C7'));
      rowK.appendChild(ui.createToggleBtn('🧭 Vạn năng kim', p.kind === 'analog', () => { helpers.commitUndo(); update({ kind: 'analog' }, true); }, '#0284C7'));
      box.appendChild(rowK);

      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      Object.entries(SELECTOR_RANGES).forEach(([k, cfg]) => {
        grid.appendChild(ui.createToggleBtn(cfg.label, p.selector === k, () => {
          helpers.commitUndo();
          update({ selector: k }, true);
        }, '#0F766E'));
      });
      box.appendChild(grid);
      return box;
    }

    if (ctrlId === 'port_val') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      const pRow = document.createElement('div');
      pRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [['VOhm', 'Cổng VΩ'], ['mA', 'Cổng mA'], ['10A', 'Cổng 10A']].forEach(([pid, lbl]) => {
        pRow.appendChild(ui.createToggleBtn(lbl, p.redPort === pid, () => {
          helpers.commitUndo();
          update({ redPort: pid }, true);
        }, '#DC2626'));
      });
      box.appendChild(pRow);

      box.appendChild(ui.createNumberField({
        label: `Giá trị đo (${calc.range.unit || '—'})`,
        value: p.measuredVal,
        min: -500,
        max: 500,
        step: calc.range.max <= 2 ? 0.01 : 0.1,
        unit: calc.range.unit || '',
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ measuredVal: nv }, true)
      }));
      return box;
    }

    if (ctrlId === 'layers') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ Đáp án' : 'Đáp án: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(p.holdMode ? 'HOLD: Bật' : 'HOLD: Tắt', p.holdMode, () => { helpers.commitUndo(); update({ holdMode: !p.holdMode }, true); }, '#7C3AED'));
      return g;
    }
    return null;
  }

  return {
    modelKey: 'c04_multimeter',
    shapeId: 'vl10_meas_c04',
    title: '🔌 C04: Đồng hồ vạn năng (Kim & Số)',
    minW: 195,
    minH: 270,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    computeMeasurement,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    draw,
    renderControl
  };
});
