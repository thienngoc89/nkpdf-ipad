/**
 * Model C05 — Nhiệt kế (Chất lỏng & Điện tử)
 * SGK Vật lí 10 KNTT, Bài 2 (Hình 2.2) & Tái sử dụng VL12 Chương I (Vật lí nhiệt) + C11 (Bộ đun nước).
 * Reuses: NKMeasurementCore, NKMeasurementTransform, NKMeasCompLinearScale, NKMeasCompLiquidColumn, NKMeasCompDigitalDisplay, NKMeasCompGuideLines.
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompLinearScale) || (typeof require === 'function' ? require('../components/linear_scale.js') : null),
    (root && root.NKMeasCompLiquidColumn) || (typeof require === 'function' ? require('../components/liquid_column.js') : null),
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, LinearScale, LiquidCol, DigitalDisp, Guide) {
  'use strict';

  const PRESETS = {
    lab100: { label: 'PTN 0..100 °C', minC: 0, maxC: 100, stepDiv: 1, majorEvery: 10, tempC: 37 },
    lab110: { label: 'Rộng −10..110 °C', minC: -10, maxC: 110, stepDiv: 1, majorEvery: 10, tempC: 25 },
    medical: { label: 'Y tế 35..42 °C', minC: 35, maxC: 42, stepDiv: 0.1, majorEvery: 10, tempC: 37.2 }
  };

  const DEFAULT_PARAMS = {
    kind: 'liquid',      // 'liquid' | 'digital'
    liquidType: 'alcohol', // 'alcohol' (red concave) | 'mercury' (silver convex)
    minC: 0,
    maxC: 100,
    stepDiv: 1,
    majorEvery: 10,
    tempC: 37,
    unit: 'C',           // 'C' | 'K' | 'F'
    approxKelvin: false, // false => +273.15, true => +273 (SGK approx)
    instErrRule: 'half_div',
    customInstErr: 0.5,
    roundRule: 'sgk'
  };

  const controlSchema = [
    { id: 'kind_preset', label: 'Loại nhiệt kế (Lỏng / Điện tử) & Thang đo', defaultBasic: true },
    { id: 'temp_ctrl', label: 'Nhiệt độ đo (kéo cột lỏng hoặc nhập trực tiếp)', defaultBasic: true },
    { id: 'unit_ctrl', label: 'Đơn vị nhiệt độ (°C / K / °F)', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn kết quả, GHĐ–ĐCNN, đường dóng, sai số', defaultBasic: true },
    { id: 'advanced_opts', label: 'Chất lỏng (Rượu/Thủy ngân) · Kelvin 273/273.15', defaultBasic: false }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.kind = p.kind === 'digital' ? 'digital' : 'liquid';
    p.liquidType = p.liquidType === 'mercury' ? 'mercury' : 'alcohol';
    p.minC = Core.clamp(Core.safeNum(p.minC, 0), -50, 90);
    p.maxC = Core.clamp(Core.safeNum(p.maxC, 100), p.minC + 5, 200);
    p.stepDiv = Core.clamp(Core.safeNum(p.stepDiv, 1), 0.1, (p.maxC - p.minC) * 0.25);
    p.majorEvery = Core.clamp(Math.round(Core.safeNum(p.majorEvery, 10)), 2, 20);
    p.tempC = Core.clamp(Core.safeNum(p.tempC, 37), p.minC, p.maxC);
    if (p.unit !== 'K' && p.unit !== 'F') p.unit = 'C';
    p.approxKelvin = Boolean(p.approxKelvin);
    if (p.instErrRule !== 'one_div' && p.instErrRule !== 'custom') p.instErrRule = 'half_div';
    p.customInstErr = Math.max(0, Core.safeNum(p.customInstErr, p.stepDiv * 0.5));
    if (p.roundRule !== 'sigfig1' && p.roundRule !== 'sigfig2') p.roundRule = 'sgk';
    return p;
  }

  function convertTempC(tempC, unit, approxKelvin) {
    if (unit === 'K') return tempC + (approxKelvin ? 273 : 273.15);
    if (unit === 'F') return tempC * 1.8 + 32;
    return tempC;
  }

  function unitSymbol(unit) {
    return unit === 'K' ? 'K' : (unit === 'F' ? '°F' : '°C');
  }

  function createDefaultState(cx, cy, style) {
    const w = 230;
    const h = 380;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c05_thermometer',
      shapeId: 'vl10_meas_c05',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      minW: 155,
      minH: 230,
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

  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    const minDisp = convertTempC(p.minC, p.unit, p.approxKelvin);
    const maxDisp = convertTempC(p.maxC, p.unit, p.approxKelvin);
    const scaleFactor = p.unit === 'F' ? 1.8 : 1;
    const stepDisp = Core.roundDec(p.stepDiv * scaleFactor, 3);
    const spec = Core.buildTickSpec({
      minVal: Core.roundDec(minDisp, 2),
      maxVal: Core.roundDec(maxDisp, 2),
      stepDiv: stepDisp,
      majorEvery: p.majorEvery
    });
    const specC = Core.buildTickSpec({
      minVal: p.minC,
      maxVal: p.maxC,
      stepDiv: p.stepDiv,
      majorEvery: p.majorEvery
    });
    const valueInUnit = convertTempC(p.tempC, p.unit, p.approxKelvin);
    const tempK = convertTempC(p.tempC, 'K', p.approxKelvin);
    const tempF = convertTempC(p.tempC, 'F', p.approxKelvin);
    const instErrExact = Core.computeInstrumentError(stepDisp, p.instErrRule, p.customInstErr);
    const formatted = Core.formatMeasurementResult(valueInUnit, instErrExact, {
      roundRule: p.roundRule,
      stepDiv: stepDisp,
      unit: unitSymbol(p.unit)
    });
    return {
      params: p,
      spec,
      specC,
      valueInUnit,
      tempK,
      tempF,
      unitSym: unitSymbol(p.unit),
      instErrExact,
      formatted
    };
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(155, obj.w || 230);
    const h = Math.max(230, obj.h || 380);
    const sc = Core.clamp(Math.min(w / 220, h / 370), 0.7, 1.8);
    const bodyW = Math.min(70 * sc, w * 0.36);
    const bodyX = 14 * sc;
    const bodyY = 12 * sc;
    const bodyH = h - 24 * sc;
    const bulbR = Math.min(14 * sc, bodyW * 0.24);
    const bulbCx = bodyX + bodyW * 0.30;
    const bulbCy = bodyY + bodyH - bulbR - 8 * sc;
    const tubeW = Math.max(8 * sc, bodyW * 0.16);
    const tubeX = bulbCx - tubeW * 0.5;
    const scaleTop = bodyY + 26 * sc;
    const scaleBot = bulbCy - bulbR - 14 * sc;
    const scaleX = bodyX + bodyW * 0.46;
    // Scale goes upward: minVal at scaleBot, maxVal at scaleTop
    const levelY = LinearScale.valueToPos(calc.specC, calc.params.tempC, scaleBot, scaleTop);
    return { w, h, sc, bodyX, bodyY, bodyW, bodyH, bulbCx, bulbCy, bulbR, tubeX, tubeW, scaleTop, scaleBot, scaleX, levelY };
  }

  /**
   * Reusable embedded thermometer renderer (used directly by C11 Water Heating Setup!).
   */
  function drawThermometerEmbedded(ctx, x, y, w, h, tempC, opts) {
    const o = opts || {};
    const minC = o.minC != null ? o.minC : 0;
    const maxC = o.maxC != null ? o.maxC : 100;
    const sc = o.sc || 1;
    const th = o.theme || { primary: '#FFFFFF', muted: '#94A3B8', bodyFill: 'rgba(15,23,42,0.8)', accent: '#FFD54F', halo: 'rgba(0,0,0,0.8)' };
    const specC = Core.buildTickSpec({ minVal: minC, maxVal: maxC, stepDiv: o.stepDiv || 5, majorEvery: o.majorEvery || 4 });
    const bulbR = Math.min(w * 0.32, 9 * sc);
    const bulbCx = x + w * 0.38;
    const bulbCy = y + h - bulbR - 2 * sc;
    const tubeW = Math.max(4 * sc, w * 0.24);
    const tubeX = bulbCx - tubeW * 0.5;
    const scaleTop = y + 8 * sc;
    const scaleBot = bulbCy - bulbR - 4 * sc;
    const liqY = LinearScale.valueToPos(specC, Core.clamp(tempC, minC, maxC), scaleBot, scaleTop);

    ctx.save();
    Guide.drawRoundedRect(ctx, x, y, w, h, w * 0.42);
    ctx.fillStyle = th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 1.3 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();

    LiquidCol.drawLiquidColumn(ctx, {
      x: tubeX,
      y: scaleTop - 4 * sc,
      w: tubeW,
      h: bulbCy - (scaleTop - 4 * sc),
      sc,
      liquidTopY: liqY,
      meniscusType: 'convex',
      meniscusDepth: 2,
      liquidColor: '#EF4444',
      liquidStroke: '#DC2626',
      glassFill: 'rgba(255,255,255,0.14)',
      glassStroke: th.muted,
      bulb: { cx: bulbCx, cy: bulbCy, r: bulbR }
    });

    LinearScale.drawLinearScale(ctx, {
      spec: specC,
      orientation: 'v',
      startPx: scaleBot,
      endPx: scaleTop,
      basePos: tubeX + tubeW + 2 * sc,
      tickDir: 1,
      sc: sc * 0.72,
      majorLen: 7,
      midLen: 5,
      minorLen: 3,
      fontSize: 8.5,
      labelOffset: 10,
      showLabels: o.showLabels !== false,
      color: th.primary,
      mutedColor: th.muted,
      haloColor: th.halo
    });
    ctx.restore();
  }

  function hitTestLocal(obj, lx, ly) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    if (calc.params.kind === 'digital') {
      return Transform.distToRect(lx, ly, 10 * L.sc, 20 * L.sc, L.w - 20 * L.sc, L.h - 40 * L.sc);
    }
    return Transform.distToRect(lx, ly, L.bodyX - 4, L.bodyY - 4, L.bodyW + 10, L.bodyH + 8);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    if (calc.params.kind === 'digital') return [];
    const L = getLocalLayout(obj, calc);
    return [{ x: L.bulbCx, y: L.levelY, role: 'c05_level' }];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'c05_level') return false;
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const rawC = LinearScale.posToValue(calc.specC, ly, L.scaleBot, L.scaleTop);
    const snapped = Core.roundToStep(rawC, calc.specC.stepDiv, calc.params.minC);
    Core.syncParamsInPlace(obj, validateParams, { tempC: snapped });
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
      halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
    }

    if (p.kind === 'digital') {
      // Digital thermometer body + LCD + metallic probe
      const bx = 14 * sc;
      const by = 22 * sc;
      const bw = L.w - 28 * sc;
      const bh = L.h * 0.56;
      Guide.drawRoundedRect(ctx, bx, by, bw, bh, 14 * sc);
      ctx.fillStyle = th.bodyFill;
      ctx.fill();
      ctx.lineWidth = 2 * sc;
      ctx.strokeStyle = th.primary;
      ctx.stroke();

      // Header label
      ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = th.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('NHIỆT KẾ ĐIỆN TỬ', bx + bw * 0.5, by + 10 * sc);

      const dec = p.stepDiv < 1 ? 1 : (p.unit === 'K' && !p.approxKelvin ? 2 : 1);
      DigitalDisp.drawDigitalDisplay(ctx, {
        x: bx + 12 * sc,
        y: by + 32 * sc,
        w: bw - 24 * sc,
        h: Math.min(78 * sc, bh * 0.42),
        sc,
        mode: 'lcd',
        valueText: Core.fmt(calc.valueInUnit, dec),
        unitText: calc.unitSym,
        badges: [p.unit === 'K' ? (p.approxKelvin ? 'K≈+273' : 'SI KELVIN') : (p.unit === 'F' ? 'FAHRENHEIT' : 'CELSIUS')],
        hiddenAnswer: !layers.showReading,
        theme: th
      });

      // Metallic sensor probe below body
      const px = bx + bw * 0.5;
      const pTop = by + bh;
      const pBot = L.h - 22 * sc;
      ctx.strokeStyle = th.secondary;
      ctx.lineWidth = 6 * sc;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, pTop);
      ctx.lineTo(px, pBot - 8 * sc);
      ctx.stroke();
      ctx.strokeStyle = th.needle;
      ctx.lineWidth = 3.5 * sc;
      ctx.beginPath();
      ctx.moveTo(px, pBot - 14 * sc);
      ctx.lineTo(px, pBot);
      ctx.stroke();

      // Secondary conversions readout card
      if (layers.showReading || layers.showRangeDiv) {
        const lines = [];
        if (layers.showReading) {
          lines.push({ text: `${Core.fmt(p.tempC, 1)} °C = ${Core.fmt(calc.tempK, p.approxKelvin ? 1 : 2)} K`, color: th.accent, bold: true });
          lines.push({ text: `= ${Core.fmt(calc.tempF, 1)} °F`, color: th.guide, bold: false });
        }
        if (layers.showRangeDiv) {
          lines.push({ text: `GHĐ: ${p.minC}..${p.maxC} °C · ĐCNN: ${p.stepDiv} °C`, color: th.secondary, bold: false });
        }
        Guide.drawReadoutCard(ctx, bx + 6 * sc, by + bh - 56 * sc, bw - 12 * sc, lines, { sc, theme: th, fontSize: 10 });
      }
      return;
    }

    // Liquid-in-glass thermometer
    ctx.save();
    Guide.drawRoundedRect(ctx, L.bodyX, L.bodyY, L.bodyW, L.bodyH, L.bodyW * 0.24);
    ctx.fillStyle = th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 1.9 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();
    ctx.restore();

    const isMerc = p.liquidType === 'mercury';
    LiquidCol.drawLiquidColumn(ctx, {
      x: L.tubeX,
      y: L.scaleTop - 10 * sc,
      w: L.tubeW,
      h: L.bulbCy - (L.scaleTop - 10 * sc),
      sc,
      liquidTopY: L.levelY,
      meniscusType: isMerc ? 'convex' : 'concave',
      meniscusDepth: 3,
      liquidColor: isMerc ? '#CBD5E1' : '#EF4444',
      liquidStroke: isMerc ? '#94A3B8' : '#DC2626',
      glassFill: 'rgba(255,255,255,0.12)',
      glassStroke: th.secondary,
      bulb: { cx: L.bulbCx, cy: L.bulbCy, r: L.bulbR }
    });

    LinearScale.drawLinearScale(ctx, {
      spec: calc.spec,
      orientation: 'v',
      startPx: L.scaleBot,
      endPx: L.scaleTop,
      basePos: L.scaleX,
      tickDir: 1,
      sc,
      majorLen: 12,
      midLen: 8,
      minorLen: 4.5,
      fontSize: 9.5,
      labelOffset: 16,
      color: th.primary,
      mutedColor: th.muted,
      accentColor: th.accent,
      haloColor: th.halo,
      unitLabel: calc.unitSym
    });

    // Horizontal reading guide
    if (layers.showGuides) {
      Guide.drawDashedGuide(ctx, L.tubeX - 6 * sc, L.levelY, L.bodyX + L.bodyW + 14 * sc, L.levelY, {
        sc, color: th.guide, dash: [4, 3], width: 1.4
      });
    }

    // Readout card on right
    if (layers.showReading || layers.showRangeDiv) {
      const cardX = L.bodyX + L.bodyW + 10 * sc;
      const cardW = Math.max(108 * sc, L.w - cardX - 6 * sc);
      const lines = [{ text: '🌡️ Nhiệt kế', color: th.needle, bold: true }];
      if (layers.showReading) {
        const dec = p.stepDiv < 1 ? 1 : (p.unit === 'K' && !p.approxKelvin ? 2 : 1);
        lines.push({
          text: layers.showError ? `t = ${calc.formatted.formatted}` : `t = ${Core.fmt(calc.valueInUnit, dec)} ${calc.unitSym}`,
          color: th.accent,
          bold: true
        });
        if (layers.showFormula) {
          if (p.unit !== 'K') lines.push({ text: `T = ${Core.fmt(calc.tempK, p.approxKelvin ? 1 : 2)} K`, color: th.guide, bold: false });
          if (p.unit !== 'C') lines.push({ text: `t = ${Core.fmt(p.tempC, 1)} °C`, color: th.guide, bold: false });
          lines.push({ text: `${Core.fmt(calc.tempF, 1)} °F`, color: th.secondary, bold: false });
        }
      }
      if (layers.showRangeDiv) {
        lines.push({ text: `GHĐ: ${p.minC}..${p.maxC}°C`, color: th.secondary, bold: false });
        lines.push({ text: `ĐCNN: ${p.stepDiv} °C`, color: th.secondary, bold: false });
      }
      Guide.drawReadoutCard(ctx, cardX, L.bodyY + 12 * sc, cardW, lines, { sc, theme: th, fontSize: 10 });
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

    if (ctrlId === 'kind_preset') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const rowK = document.createElement('div');
      rowK.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowK.appendChild(ui.createToggleBtn('🌡️ Chất lỏng', p.kind === 'liquid', () => { helpers.commitUndo(); update({ kind: 'liquid' }, true); }, '#0284C7'));
      rowK.appendChild(ui.createToggleBtn('📟 Điện tử', p.kind === 'digital', () => { helpers.commitUndo(); update({ kind: 'digital' }, true); }, '#0284C7'));
      box.appendChild(rowK);

      const rowP = document.createElement('div');
      rowP.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;';
      Object.values(PRESETS).forEach((pr) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = pr.label;
        b.style.cssText = 'padding:5px 3px;border-radius:6px;border:1px solid rgba(148,163,184,0.3);background:#1E293B;color:#E2E8F0;font-size:10px;font-weight:700;cursor:pointer;';
        b.addEventListener('click', () => {
          helpers.commitUndo();
          update({ minC: pr.minC, maxC: pr.maxC, stepDiv: pr.stepDiv, majorEvery: pr.majorEvery, tempC: pr.tempC }, true);
        });
        rowP.appendChild(b);
      });
      box.appendChild(rowP);
      return box;
    }

    if (ctrlId === 'temp_ctrl') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createSlider({
        label: 'Nhiệt độ đo t (°C)',
        value: p.tempC,
        min: p.minC,
        max: p.maxC,
        step: p.stepDiv,
        fmt: (v) => `${Core.fmt(v, p.stepDiv < 1 ? 1 : 0)} °C`,
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ tempC: nv }, false)
      }));
      box.appendChild(ui.createNumberField({
        label: 'Nhập chính xác (°C)',
        value: p.tempC,
        min: p.minC,
        max: p.maxC,
        step: p.stepDiv,
        unit: '°C',
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ tempC: nv }, true)
      }));
      return box;
    }

    if (ctrlId === 'unit_ctrl') {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [['C', '°C (Celsius)'], ['K', 'K (Kelvin)'], ['F', '°F']].forEach(([u, lbl]) => {
        row.appendChild(ui.createToggleBtn(lbl, p.unit === u, () => { helpers.commitUndo(); update({ unit: u }, true); }, '#0284C7'));
      });
      return row;
    }

    if (ctrlId === 'layers') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ Kết quả' : 'Kết quả: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(layers.showGuides ? '✓ Đường dóng' : 'Đường dóng: Ẩn', !!layers.showGuides, () => { helpers.commitUndo(); layers.showGuides = !layers.showGuides; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(layers.showRangeDiv ? '✓ GHĐ & ĐCNN' : 'GHĐ–ĐCNN: Ẩn', !!layers.showRangeDiv, () => { helpers.commitUndo(); layers.showRangeDiv = !layers.showRangeDiv; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(layers.showError ? '✓ Sai số Δt' : 'Sai số: Ẩn', !!layers.showError, () => { helpers.commitUndo(); layers.showError = !layers.showError; helpers.redraw(); helpers.rerenderPanel(); }));
      return g;
    }

    if (ctrlId === 'advanced_opts') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      const rowL = document.createElement('div');
      rowL.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowL.appendChild(ui.createToggleBtn('Rượu (đỏ)', p.liquidType === 'alcohol', () => { helpers.commitUndo(); update({ liquidType: 'alcohol' }, true); }, '#DC2626'));
      rowL.appendChild(ui.createToggleBtn('Thủy ngân', p.liquidType === 'mercury', () => { helpers.commitUndo(); update({ liquidType: 'mercury' }, true); }, '#64748B'));
      box.appendChild(rowL);
      box.appendChild(ui.createToggleBtn(p.approxKelvin ? 'Kelvin: T = t + 273 (SGK)' : 'Kelvin: T = t + 273,15 (Chuẩn)', p.approxKelvin, () => {
        helpers.commitUndo();
        update({ approxKelvin: !p.approxKelvin }, true);
      }, '#7C3AED'));
      return box;
    }
    return null;
  }

  return {
    modelKey: 'c05_thermometer',
    shapeId: 'vl10_meas_c05',
    title: '🌡️ C05: Nhiệt kế (Lỏng & Điện tử)',
    minW: 155,
    minH: 230,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    computeMeasurement,
    drawThermometerEmbedded,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    draw,
    renderControl
  };
});
