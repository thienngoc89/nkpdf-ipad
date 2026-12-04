/**
 * Model C06 — Cân đồng hồ kim & Cân điện tử (có Trừ bì TARE & Quả cân mẫu)
 * Mở rộng Chương I & Tái sử dụng Chương III / VII.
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

  const DEFAULT_PARAMS = {
    kind: 'digital',      // 'digital' | 'analog'
    maxG: 2000,           // GHĐ in grams (1000 / 2000 / 5000)
    stepDivG: 1,          // ĐCNN in grams (digital: 0.1 / 1; analog: 10 / 20 / 50)
    objectMassG: 250,     // Σm_vật (g)
    tareG: 0,             // m_bì đã trừ bì (g)
    zeroOffsetG: 0,       // sai số điểm 0 (g)
    unit: 'g',            // 'g' | 'kg'
    holdMode: false,
    weightsList: [200, 50], // visual sample weights on pan
    instErrRule: 'half_div',
    customInstErr: 0.5,
    roundRule: 'sgk'
  };

  const controlSchema = [
    { id: 'kind_range', label: 'Loại cân (Điện tử / Đồng hồ kim) & GHĐ', defaultBasic: true },
    { id: 'mass_tare', label: 'Đặt vật / Thêm quả cân mẫu & Nút Trừ bì (TARE)', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn số chỉ, GHĐ–ĐCNN, đơn vị g/kg', defaultBasic: true },
    { id: 'advanced_opts', label: 'Sai số điểm 0 · Chế độ HOLD', defaultBasic: false }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.kind = p.kind === 'analog' ? 'analog' : 'digital';
    p.maxG = Core.clamp(Core.safeNum(p.maxG, 2000), 100, 20000);
    const defStep = p.kind === 'analog' ? Math.max(10, p.maxG / 100) : 1;
    p.stepDivG = Core.clamp(Core.safeNum(p.stepDivG, defStep), 0.1, p.maxG * 0.1);
    p.objectMassG = Core.clamp(Core.safeNum(p.objectMassG, 250), 0, p.maxG * 1.4);
    p.tareG = Core.clamp(Core.safeNum(p.tareG, 0), 0, p.maxG);
    p.zeroOffsetG = Core.clamp(Core.safeNum(p.zeroOffsetG, 0), -p.maxG * 0.05, p.maxG * 0.05);
    p.unit = p.unit === 'kg' ? 'kg' : 'g';
    p.holdMode = Boolean(p.holdMode);
    if (!Array.isArray(p.weightsList)) p.weightsList = [];
    if (p.instErrRule !== 'one_div' && p.instErrRule !== 'custom') p.instErrRule = 'half_div';
    p.customInstErr = Math.max(0, Core.safeNum(p.customInstErr, p.stepDivG * 0.5));
    if (p.roundRule !== 'sigfig1' && p.roundRule !== 'sigfig2') p.roundRule = 'sgk';
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 310;
    const h = 320;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c06_scale_balance',
      shapeId: 'vl10_meas_c06',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      minW: 210,
      minH: 220,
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
    obj.layers = { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: false };
  }

  /**
   * Exact formula per 06_PHASE_C1B.md: m_hienthi = Σm_vat - m_bi + m_lech0
   */
  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    const totalLoadG = p.objectMassG;
    const netMassG = totalLoadG - p.tareG + p.zeroOffsetG;
    const isOverload = totalLoadG > p.maxG + 1e-9;
    const displayedG = Core.roundToStep(Math.min(p.maxG, netMassG), p.stepDivG, 0);
    const displayVal = p.unit === 'kg' ? displayedG / 1000 : displayedG;
    const maxDisplay = p.unit === 'kg' ? p.maxG / 1000 : p.maxG;
    const stepDisplay = p.unit === 'kg' ? p.stepDivG / 1000 : p.stepDivG;
    const specAnalog = Core.buildTickSpec({
      minVal: 0,
      maxVal: maxDisplay,
      stepDiv: Math.max(maxDisplay / 50, stepDisplay),
      majorEvery: 5
    });
    const instErrExact = Core.computeInstrumentError(stepDisplay, p.instErrRule, p.customInstErr);
    const formatted = Core.formatMeasurementResult(displayVal, instErrExact, {
      roundRule: p.roundRule, stepDiv: stepDisplay, unit: p.unit
    });
    return {
      params: p,
      totalLoadG,
      netMassG,
      displayedG,
      displayVal,
      maxDisplay,
      stepDisplay,
      isOverload,
      specAnalog,
      instErrExact,
      formatted
    };
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(210, obj.w || 310);
    const h = Math.max(220, obj.h || 320);
    const sc = Core.clamp(Math.min(w / 300, h / 310), 0.7, 1.8);
    const panW = w * 0.64;
    const panX = (w - panW) * 0.5;
    const panY = 58 * sc;
    const bodyX = 18 * sc;
    const bodyY = panY + 18 * sc;
    const bodyW = w - 36 * sc;
    const bodyH = h - bodyY - 56 * sc;
    const dialCx = w * 0.5;
    const dialCy = bodyY + bodyH * 0.52;
    const dialR = Math.min(bodyW * 0.40, bodyH * 0.42);
    return { w, h, sc, panX, panY, panW, bodyX, bodyY, bodyW, bodyH, dialCx, dialCy, dialR };
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    const dPan = Transform.distToRect(lx, ly, L.panX, L.panY - 36 * L.sc, L.panW, 44 * L.sc);
    const dBody = Transform.distToRect(lx, ly, L.bodyX, L.bodyY, L.bodyW, L.bodyH);
    return Math.min(dPan, dBody);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    if (calc.params.kind === 'analog') {
      const ang = ArcDial.valueToAngleRad(calc.specAnalog, Core.clamp(calc.displayVal, 0, calc.maxDisplay), -90, 269.9);
      return [{ x: L.dialCx + Math.cos(ang) * L.dialR * 0.78, y: L.dialCy + Math.sin(ang) * L.dialR * 0.78, role: 'c06_needle' }];
    }
    return [];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'c06_needle') return false;
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    let deg = Core.radToDeg(Math.atan2(ly - L.dialCy, lx - L.dialCx));
    while (deg < -90) deg += 360;
    const frac = Core.clamp((deg + 90) / 360, 0, 1);
    const nextMassG = Core.roundToStep(frac * calc.params.maxG + calc.params.tareG, calc.params.stepDivG, 0);
    Core.syncParamsInPlace(obj, validateParams, { objectMassG: nextMassG });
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
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.78)',
      faceFill: 'rgba(11,24,38,0.88)', danger: '#F87171', halo: 'rgba(8,36,30,0.92)',
      hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
    }

    // 1. Weighing pan + stem
    const stemW = 14 * sc;
    ctx.fillStyle = th.secondary;
    ctx.fillRect(L.w * 0.5 - stemW * 0.5, L.panY + 5 * sc, stemW, L.bodyY - L.panY - 4 * sc);
    Guide.drawRoundedRect(ctx, L.panX, L.panY, L.panW, 9 * sc, 4 * sc);
    ctx.fillStyle = th.secondary;
    ctx.fill();
    ctx.lineWidth = 1.5 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();

    // Sample mass block(s) on pan
    if (p.objectMassG > 0) {
      const shownMass = Math.min(p.objectMassG, p.maxG);
      const blkW = Math.min(L.panW * 0.65, (36 + Math.sqrt(shownMass) * 1.4) * sc);
      const blkH = Math.min(36 * sc, (16 + Math.sqrt(shownMass) * 0.5) * sc);
      const bx = L.w * 0.5 - blkW * 0.5;
      const by = L.panY - blkH;
      Guide.drawRoundedRect(ctx, bx, by, blkW, blkH, 5 * sc);
      ctx.fillStyle = th.objectFill || 'rgba(250,204,21,0.28)';
      ctx.fill();
      ctx.lineWidth = 1.8 * sc;
      ctx.strokeStyle = th.accent;
      ctx.stroke();
      ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = th.primary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layers.showReading ? `${Core.fmtClean(p.objectMassG, 1)} g` : 'm = ?', L.w * 0.5, by + blkH * 0.5);
    }

    // 2. Scale body
    Guide.drawRoundedRect(ctx, L.bodyX, L.bodyY, L.bodyW, L.bodyH, 12 * sc);
    ctx.fillStyle = th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 2 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();

    if (p.kind === 'digital') {
      const dec = p.unit === 'kg' ? 3 : (p.stepDivG < 1 ? 1 : 0);
      const badges = [];
      if (p.tareG > 0) badges.push(`TARE -${Core.fmtClean(p.tareG, 0)}g`);
      if (p.holdMode) badges.push('HOLD');
      DigitalDisp.drawDigitalDisplay(ctx, {
        x: L.bodyX + 14 * sc,
        y: L.bodyY + 18 * sc,
        w: L.bodyW - 28 * sc,
        h: Math.min(72 * sc, L.bodyH * 0.52),
        sc,
        mode: 'lcd',
        valueText: Core.fmt(calc.displayVal, dec),
        unitText: p.unit,
        badges,
        isOverload: calc.isOverload,
        hiddenAnswer: !layers.showReading,
        theme: th
      });

      // Physical-style button strip (TARE / UNIT / HOLD)
      const btnY = L.bodyY + L.bodyH - 28 * sc;
      const btnW = (L.bodyW - 44 * sc) / 3;
      [['TARE', p.tareG > 0], ['UNIT', false], ['HOLD', p.holdMode]].forEach(([lbl, active], i) => {
        const bx = L.bodyX + 14 * sc + i * (btnW + 8 * sc);
        Guide.drawRoundedRect(ctx, bx, btnY, btnW, 18 * sc, 5 * sc);
        ctx.fillStyle = active ? '#0284C7' : 'rgba(100,116,139,0.28)';
        ctx.fill();
        ctx.strokeStyle = th.muted;
        ctx.lineWidth = 1 * sc;
        ctx.stroke();
        ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = active ? '#FFFFFF' : th.primary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, bx + btnW * 0.5, btnY + 9 * sc);
      });
    } else {
      // Analog clock-face scale (360° dial)
      ctx.beginPath();
      ctx.arc(L.dialCx, L.dialCy, L.dialR, 0, Math.PI * 2);
      ctx.fillStyle = th.faceFill;
      ctx.fill();
      ctx.lineWidth = 1.8 * sc;
      ctx.strokeStyle = th.primary;
      ctx.stroke();

      ArcDial.drawArcScale(ctx, {
        spec: calc.specAnalog,
        cx: L.dialCx,
        cy: L.dialCy,
        radius: L.dialR * 0.88,
        startDeg: -90,
        endDeg: 264,
        sc,
        tickDir: 'in',
        majorLen: 10,
        midLen: 7,
        minorLen: 4,
        fontSize: 8.5,
        labelOffset: 17,
        color: th.primary,
        mutedColor: th.muted,
        accentColor: th.accent,
        haloColor: th.halo
      });

      const clampedDisp = Core.clamp(calc.displayVal, 0, calc.maxDisplay);
      const ang = ArcDial.valueToAngleRad(calc.specAnalog, clampedDisp, -90, 264);
      Needle.drawRotaryNeedle(ctx, {
        cx: L.dialCx,
        cy: L.dialCy,
        angleRad: ang,
        length: L.dialR * 0.78,
        tailLength: L.dialR * 0.16,
        sc,
        color: calc.isOverload ? th.danger : th.needle,
        pivotFill: th.primary,
        width: 2.6
      });
    }

    // Bottom readout card
    if (layers.showReading || layers.showRangeDiv || calc.isOverload) {
      const lines = [];
      if (calc.isOverload) {
        lines.push({ text: `⚠ Quá tải (OL)! Vượt GHĐ ${Core.fmtClean(calc.maxDisplay, 2)} ${p.unit}`, color: th.danger, bold: true });
      }
      if (layers.showReading) {
        const dec = p.unit === 'kg' ? 3 : (p.stepDivG < 1 ? 1 : 0);
        const tareNote = p.tareG > 0 ? ` (đã trừ bì ${Core.fmtClean(p.tareG, 0)} g)` : '';
        lines.push({ text: `m = ${Core.fmt(calc.displayVal, dec)} ${p.unit}${tareNote}`, color: th.accent, bold: true });
      }
      if (layers.showRangeDiv) {
        lines.push({ text: `GHĐ: ${Core.fmtClean(calc.maxDisplay, 2)} ${p.unit}  ·  ĐCNN: ${Core.fmtClean(calc.stepDisplay, 4)} ${p.unit}`, color: th.secondary, bold: false });
      }
      Guide.drawReadoutCard(ctx, L.bodyX, L.bodyY + L.bodyH + 6 * sc, L.bodyW, lines, { sc, theme: th, fontSize: 10 });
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

    if (ctrlId === 'kind_range') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const rowK = document.createElement('div');
      rowK.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowK.appendChild(ui.createToggleBtn('📟 Cân điện tử', p.kind === 'digital', () => { helpers.commitUndo(); update({ kind: 'digital', stepDivG: 1 }, true); }, '#0284C7'));
      rowK.appendChild(ui.createToggleBtn('⏱️ Cân kim', p.kind === 'analog', () => { helpers.commitUndo(); update({ kind: 'analog', stepDivG: 20 }, true); }, '#0284C7'));
      box.appendChild(rowK);

      const rowR = document.createElement('div');
      rowR.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [[1000, '1 kg'], [2000, '2 kg'], [5000, '5 kg']].forEach(([gVal, lbl]) => {
        rowR.appendChild(ui.createToggleBtn(lbl, p.maxG === gVal, () => {
          helpers.commitUndo();
          update({ maxG: gVal, stepDivG: p.kind === 'analog' ? gVal / 100 : 1 }, true);
        }, '#0F766E'));
      });
      box.appendChild(rowR);
      return box;
    }

    if (ctrlId === 'mass_tare') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createSlider({
        label: 'Tổng khối lượng đặt trên đĩa',
        value: p.objectMassG,
        min: 0,
        max: p.maxG * 1.2,
        step: Math.max(1, p.stepDivG),
        fmt: (v) => `${Core.fmtClean(v, 1)} g`,
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ objectMassG: nv }, false)
      }));
      // Quick standard weights buttons (+50g, +100g, +200g, +500g)
      const wRow = document.createElement('div');
      wRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;';
      [50, 100, 200, 500].forEach((wt) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = `+${wt}g`;
        b.style.cssText = 'padding:5px 2px;border-radius:6px;border:1px solid rgba(148,163,184,0.3);background:#1E293B;color:#E2E8F0;font-size:10.5px;font-weight:700;cursor:pointer;';
        b.addEventListener('click', () => {
          helpers.commitUndo();
          update({ objectMassG: p.objectMassG + wt }, true);
        });
        wRow.appendChild(b);
      });
      box.appendChild(wRow);

      // TARE & Clear pan row
      const tRow = document.createElement('div');
      tRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      tRow.appendChild(ui.createToggleBtn(p.tareG > 0 ? `Bỏ trừ bì (${Core.fmtClean(p.tareG, 0)}g)` : '⚖️ Trừ bì (TARE)', p.tareG > 0, () => {
        helpers.commitUndo();
        update({ tareG: p.tareG > 0 ? 0 : p.objectMassG }, true);
      }, '#D97706'));
      const btnClr = document.createElement('button');
      btnClr.type = 'button';
      btnClr.textContent = '🧹 Bỏ vật (0 g)';
      btnClr.style.cssText = 'padding:6px;border-radius:7px;border:1px solid rgba(148,163,184,0.3);background:#334155;color:#F8FAFC;font-size:11px;font-weight:700;cursor:pointer;';
      btnClr.addEventListener('click', () => { helpers.commitUndo(); update({ objectMassG: 0, tareG: 0 }, true); });
      tRow.appendChild(btnClr);
      box.appendChild(tRow);
      return box;
    }

    if (ctrlId === 'layers') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ Số chỉ m' : 'Số chỉ: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(`Đơn vị: ${p.unit}`, true, () => { helpers.commitUndo(); update({ unit: p.unit === 'g' ? 'kg' : 'g' }, true); }, '#0284C7'));
      return g;
    }

    if (ctrlId === 'advanced_opts') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createNumberField({
        label: 'Sai số điểm 0 (g)',
        value: p.zeroOffsetG,
        min: -100,
        max: 100,
        step: 1,
        unit: 'g',
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ zeroOffsetG: nv }, true)
      }));
      box.appendChild(ui.createToggleBtn(p.holdMode ? 'HOLD: Đang bật' : 'HOLD: Tắt', p.holdMode, () => { helpers.commitUndo(); update({ holdMode: !p.holdMode }, true); }, '#7C3AED'));
      return box;
    }
    return null;
  }

  return {
    modelKey: 'c06_scale_balance',
    shapeId: 'vl10_meas_c06',
    title: '⚖️ C06: Cân kim & Cân điện tử',
    minW: 210,
    minH: 220,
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
