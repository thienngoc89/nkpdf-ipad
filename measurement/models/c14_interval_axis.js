/**
 * Model C14 — Trục biểu diễn khoảng giá trị đo (A = Ā ± ΔA)
 * SGK Vật lí 10 KNTT, Bài 3, trang 18.
 * Clearly shows Ā, lower bound (Ā - ΔA), upper bound (Ā + ΔA), shaded interval, and relative error δA (zero-safe!).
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
    symbol: 'A',
    unit: 'cm',
    meanVal: 2.50,
    absErr: 0.05,
    decimals: 2
  };

  const controlSchema = [
    { id: 'values_ctrl', label: 'Giá trị trung bình Ā & Sai số tuyệt đối ΔA', defaultBasic: true },
    { id: 'meta_ctrl', label: 'Kí hiệu đại lượng, đơn vị & chữ số thập phân', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn cận trên/dưới, sai số tỉ đối δA & kết luận', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.symbol = String(p.symbol || 'A').slice(0, 6);
    p.unit = String(p.unit != null ? p.unit : 'cm').slice(0, 8);
    p.meanVal = Core.clamp(Core.safeNum(p.meanVal, 2.5), -1e5, 1e5);
    p.absErr = Core.clamp(Math.abs(Core.safeNum(p.absErr, 0.05)), 0, 1e4);
    p.decimals = Core.clamp(Math.round(Core.safeNum(p.decimals, 2)), 0, 4);
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 500;
    const h = 215;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c14_interval_axis',
      shapeId: 'vl10_meas_c14',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 300,
      minH: 155,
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

  function computeInterval(rawParams) {
    const p = validateParams(rawParams);
    const low = Core.roundDec(p.meanVal - p.absErr, p.decimals + 2);
    const high = Core.roundDec(p.meanVal + p.absErr, p.decimals + 2);
    const relErrPct = Math.abs(p.meanVal) > 1e-12 ? (p.absErr / Math.abs(p.meanVal)) * 100 : null;
    return { params: p, meanVal: p.meanVal, absErr: p.absErr, low, high, relErrPct };
  }

  function computeMeasurement(obj) {
    return computeInterval(obj.params);
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(300, obj.w || 500);
    const h = Math.max(155, obj.h || 215);
    const sc = Core.clamp(Math.min(w / 480, h / 205), 0.72, 1.8);
    const axisX1 = 36 * sc;
    const axisX2 = w - 42 * sc;
    const axisY = h * 0.44;
    const halfSpan = Math.max(calc.absErr * 2.2, 0.1);
    const vMin = calc.meanVal - halfSpan;
    const vMax = calc.meanVal + halfSpan;
    const valToX = (v) => axisX1 + ((v - vMin) / Math.max(1e-9, vMax - vMin)) * (axisX2 - axisX1);
    return {
      w, h, sc, axisX1, axisX2, axisY, vMin, vMax, valToX,
      meanX: valToX(calc.meanVal),
      lowX: valToX(calc.low),
      highX: valToX(calc.high)
    };
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    return Transform.distToRect(lx, ly, 10 * L.sc, 14 * L.sc, L.w - 20 * L.sc, L.h - 28 * L.sc);
  }

  function getLocalHandles(obj) {
    const L = getLocalLayout(obj);
    return [{ x: L.highX, y: L.axisY, role: 'c14_delta' }];
  }

  function dragLocalHandle(obj, role, lx) {
    if (role !== 'c14_delta') return false;
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const valAtX = L.vMin + ((lx - L.axisX1) / Math.max(1, L.axisX2 - L.axisX1)) * (L.vMax - L.vMin);
    const nextErr = Math.max(0, Core.roundDec(Math.abs(valAtX - calc.meanVal), calc.params.decimals));
    Core.syncParamsInPlace(obj, validateParams, { absErr: nextErr });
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
      halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
    }

    ctx.save();
    // Main number line arrow
    Guide.drawVectorArrow(ctx, L.axisX1 - 8 * sc, L.axisY, L.axisX2 + 12 * sc, L.axisY, {
      sc, color: th.primary, width: 2.0, headLen: 10
    });
    ctx.font = `800 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = th.primary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.symbol, L.axisX2 + 16 * sc, L.axisY);

    // Highlighted interval band [Ā - ΔA ; Ā + ΔA]
    const bandH = 18 * sc;
    ctx.fillStyle = th.isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(37, 99, 235, 0.18)';
    ctx.fillRect(L.lowX, L.axisY - bandH * 0.5, Math.max(2, L.highX - L.lowX), bandH);
    ctx.strokeStyle = th.guide;
    ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    ctx.moveTo(L.lowX, L.axisY);
    ctx.lineTo(L.highX, L.axisY);
    ctx.stroke();

    // End brackets & mean tick
    const drawMark = (x, labelTop, labelBot, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2 * sc;
      ctx.beginPath();
      ctx.moveTo(x, L.axisY - 12 * sc);
      ctx.lineTo(x, L.axisY + 12 * sc);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, L.axisY, 4 * sc, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();

      ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(labelTop, x, L.axisY - 15 * sc);
      ctx.textBaseline = 'top';
      ctx.fillStyle = th.primary;
      ctx.fillText(labelBot, x, L.axisY + 15 * sc);
    };

    const dec = p.decimals;
    drawMark(L.lowX, `${p.symbol}̄ − Δ${p.symbol}`, layers.showReading ? Core.fmt(calc.low, dec) : '?', th.guide);
    drawMark(L.meanX, `${p.symbol}̄`, Core.fmt(calc.meanVal, dec), th.accent);
    drawMark(L.highX, `${p.symbol}̄ + Δ${p.symbol}`, layers.showReading ? Core.fmt(calc.high, dec) : '?', th.needle);

    // ±ΔA span arrows above
    if (layers.showGuides && L.highX - L.meanX > 24 * sc) {
      Guide.drawDimensionBracket(ctx, L.lowX, L.axisY - 40 * sc, L.meanX, L.axisY - 40 * sc, `−Δ${p.symbol}`, {
        sc, color: th.guide, halo: th.halo, fontSize: 10, labelDy: -9 * sc
      });
      Guide.drawDimensionBracket(ctx, L.meanX, L.axisY - 40 * sc, L.highX, L.axisY - 40 * sc, `+Δ${p.symbol}`, {
        sc, color: th.needle, halo: th.halo, fontSize: 10, labelDy: -9 * sc
      });
    }
    ctx.restore();

    // Bottom Summary Card
    if (layers.showReading || layers.showFormula) {
      const unitTxt = p.unit ? ` ${p.unit}` : '';
      const relStr = calc.relErrPct === null
        ? `δ${p.symbol}: Không xác định (vì ${p.symbol}̄ = 0)`
        : `Sai số tỉ đối: δ${p.symbol} = (Δ${p.symbol} / |${p.symbol}̄|)·100% = ${Core.fmt(calc.relErrPct, 2)}%`;
      const lines = [];
      if (layers.showReading) {
        lines.push({
          text: `${p.symbol} = ${Core.fmt(calc.meanVal, dec)} ± ${Core.fmt(calc.absErr, dec)}${unitTxt}   ⇔   ${Core.fmt(calc.low, dec)} ≤ ${p.symbol} ≤ ${Core.fmt(calc.high, dec)}${unitTxt}`,
          color: th.accent, bold: true
        });
      }
      if (layers.showFormula) {
        lines.push({ text: relStr, color: th.guide, bold: false });
      }
      Guide.drawReadoutCard(ctx, 20 * sc, L.axisY + 42 * sc, L.w - 40 * sc, lines, { sc, theme: th, fontSize: 10.5 });
    }
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const p = validateParams(obj.params);
    const layers = obj.layers || (obj.layers = {});
    const update = (patch, rerender = false) => {
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      if (rerender) helpers.rerenderPanel();
    };

    if (ctrlId === 'values_ctrl') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createNumberField({
        label: `Giá trị trung bình ${p.symbol}̄`,
        value: p.meanVal, min: -10000, max: 10000, step: Math.pow(10, -p.decimals), unit: p.unit,
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ meanVal: nv }, true)
      }));
      box.appendChild(ui.createNumberField({
        label: `Sai số tuyệt đối Δ${p.symbol}`,
        value: p.absErr, min: 0, max: 1000, step: Math.pow(10, -p.decimals), unit: p.unit,
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ absErr: nv }, true)
      }));
      return box;
    }

    if (ctrlId === 'meta_ctrl') {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [['A', 'cm', 2.50, 0.05, 2], ['t', 's', 2.01, 0.02, 2], ['v', 'm/s', 0.50, 0.02, 2]].forEach(([sym, u, m, e, d]) => {
        row.appendChild(ui.createToggleBtn(`${sym} (${u})`, p.symbol === sym && p.unit === u, () => {
          helpers.commitUndo();
          update({ symbol: sym, unit: u, meanVal: m, absErr: e, decimals: d }, true);
        }, '#0284C7'));
      });
      return row;
    }

    if (ctrlId === 'layers') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ Cận & Kết quả' : 'Cận: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(layers.showFormula ? '✓ Sai số tỉ đối δ' : 'δ: Ẩn', !!layers.showFormula, () => { helpers.commitUndo(); layers.showFormula = !layers.showFormula; helpers.redraw(); helpers.rerenderPanel(); }));
      return g;
    }
    return null;
  }

  return {
    modelKey: 'c14_interval_axis',
    shapeId: 'vl10_meas_c14',
    title: '📏 C14: Trục khoảng giá trị đo (Ā ± ΔA)',
    minW: 300,
    minH: 155,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    computeInterval,
    computeMeasurement,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    draw,
    renderControl
  };
});
