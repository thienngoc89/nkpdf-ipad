/**
 * Model C09 — Bình chia độ & Đo thể tích vật rắn không thấm nước
 * Mở rộng Chương I & Tái sử dụng Chương VII (Bài 34: Khối lượng riêng).
 * Reuses: NKMeasurementCore, NKMeasurementTransform, NKMeasCompLinearScale, NKMeasCompLiquidColumn, NKMeasCompGuideLines.
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompLinearScale) || (typeof require === 'function' ? require('../components/linear_scale.js') : null),
    (root && root.NKMeasCompLiquidColumn) || (typeof require === 'function' ? require('../components/liquid_column.js') : null),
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, LinearScale, LiquidCol, Guide) {
  'use strict';

  const DEFAULT_PARAMS = {
    mode: 'before_after', // 'single' | 'before_after'
    maxMl: 100,           // 50 | 100 | 250 | 500
    stepDiv: 1,
    majorEvery: 10,
    v1Ml: 45,
    solidVolMl: 27,       // cm^3 (= mL)
    unit: 'mL',           // 'mL' | 'cm3'
    showEyeLevel: true,
    instErrRule: 'half_div',
    customInstErr: 0.5,
    roundRule: 'sgk'
  };

  const controlSchema = [
    { id: 'mode_ctrl', label: 'Chế độ (1 bình đọc V₁ / 2 bình Trước–Sau thả vật)', defaultBasic: true },
    { id: 'vol_ctrl', label: 'Thể tích nước ban đầu V₁ & Thể tích vật V_vật', defaultBasic: true },
    { id: 'range_ctrl', label: 'GHĐ bình (50 / 100 / 250 / 500 mL) & ĐCNN', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn kết quả V, GHĐ–ĐCNN, mắt ngang mặt khum', defaultBasic: true },
    { id: 'advanced_opts', label: 'Đơn vị (mL / cm³) · Quy tắc sai số', defaultBasic: false }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.mode = p.mode === 'single' ? 'single' : 'before_after';
    p.maxMl = Core.clamp(Core.safeNum(p.maxMl, 100), 10, 1000);
    p.stepDiv = Core.clamp(Core.safeNum(p.stepDiv, p.maxMl <= 100 ? 1 : (p.maxMl <= 250 ? 2 : 5)), 0.5, p.maxMl * 0.2);
    p.majorEvery = Core.clamp(Math.round(Core.safeNum(p.majorEvery, 10)), 2, 20);
    p.v1Ml = Core.clamp(Core.safeNum(p.v1Ml, 45), 0, p.maxMl);
    p.solidVolMl = Core.clamp(Core.safeNum(p.solidVolMl, 27), 0, p.maxMl);
    p.unit = p.unit === 'cm3' ? 'cm3' : 'mL';
    p.showEyeLevel = p.showEyeLevel !== false;
    if (p.instErrRule !== 'one_div' && p.instErrRule !== 'custom') p.instErrRule = 'half_div';
    p.customInstErr = Math.max(0, Core.safeNum(p.customInstErr, p.stepDiv * 0.5));
    if (p.roundRule !== 'sigfig1' && p.roundRule !== 'sigfig2') p.roundRule = 'sgk';
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 360;
    const h = 340;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c09_graduated_cylinder',
      shapeId: 'vl10_meas_c09',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      minW: 200,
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

  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    const spec = Core.buildTickSpec({ minVal: 0, maxVal: p.maxMl, stepDiv: p.stepDiv, majorEvery: p.majorEvery });
    const v1 = Core.clamp(p.v1Ml, 0, spec.maxVal);
    const v2Raw = v1 + p.solidVolMl;
    const isOverflow = p.mode === 'before_after' && v2Raw > spec.maxVal + 1e-9;
    const v2Displayed = Core.clamp(v2Raw, 0, spec.maxVal);
    const solidMeasured = p.mode === 'before_after' ? Math.max(0, v2Displayed - v1) : v1;
    const unitSym = p.unit === 'cm3' ? 'cm³' : 'mL';
    const instErrExact = Core.computeInstrumentError(spec.stepDiv, p.instErrRule, p.customInstErr);
    const formatted = Core.formatMeasurementResult(solidMeasured, instErrExact, {
      roundRule: p.roundRule, stepDiv: spec.stepDiv, unit: unitSym
    });
    return {
      params: p,
      spec,
      v1,
      v2Raw,
      v2Displayed,
      isOverflow,
      solidMeasured,
      unitSym,
      instErrExact,
      formatted
    };
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(200, obj.w || 360);
    const h = Math.max(220, obj.h || 340);
    const sc = Core.clamp(Math.min(w / 340, h / 320), 0.7, 1.8);
    const isDual = calc.params.mode === 'before_after';
    const cylW = Math.min(72 * sc, isDual ? w * 0.24 : w * 0.34);
    const cylTop = 36 * sc;
    const cylBot = h - 76 * sc;
    const cylH = Math.max(100 * sc, cylBot - cylTop);
    const scaleTop = cylTop + 18 * sc;
    const scaleBot = cylBot - 10 * sc;
    const c1X = isDual ? 34 * sc : w * 0.20;
    const c2X = isDual ? c1X + cylW + 74 * sc : c1X;
    const yV1 = LinearScale.valueToPos(calc.spec, calc.v1, scaleBot, scaleTop);
    const yV2 = LinearScale.valueToPos(calc.spec, calc.v2Displayed, scaleBot, scaleTop);
    return { w, h, sc, isDual, cylW, cylTop, cylBot, cylH, scaleTop, scaleBot, c1X, c2X, yV1, yV2 };
  }

  function hitTestLocal(obj, lx, ly) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const d1 = Transform.distToRect(lx, ly, L.c1X - 10, L.cylTop - 6, L.cylW + 24, L.cylH + 18);
    if (!L.isDual) return d1;
    const d2 = Transform.distToRect(lx, ly, L.c2X - 10, L.cylTop - 6, L.cylW + 24, L.cylH + 18);
    return Math.min(d1, d2);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const out = [{ x: L.c1X + L.cylW * 0.5, y: L.yV1, role: 'c09_v1' }];
    if (L.isDual) {
      out.push({ x: L.c2X + L.cylW * 0.5, y: L.yV2, role: 'c09_v2' });
    }
    return out;
  }

  function dragLocalHandle(obj, role, lx, ly) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const rawV = LinearScale.posToValue(calc.spec, ly, L.scaleBot, L.scaleTop);
    const snapped = Core.roundToStep(rawV, calc.spec.stepDiv, 0);
    if (role === 'c09_v1') {
      Core.syncParamsInPlace(obj, validateParams, { v1Ml: Core.clamp(snapped, 0, calc.spec.maxVal) });
      return true;
    }
    if (role === 'c09_v2') {
      const solidV = Core.clamp(snapped - calc.v1, 0, calc.spec.maxVal);
      Core.syncParamsInPlace(obj, validateParams, { solidVolMl: solidV });
      return true;
    }
    return false;
  }

  function drawEyeIcon(ctx, ex, ey, sc, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5 * sc;
    ctx.beginPath();
    ctx.moveTo(ex - 9 * sc, ey);
    ctx.quadraticCurveTo(ex, ey - 6 * sc, ex + 9 * sc, ey);
    ctx.quadraticCurveTo(ex, ey + 6 * sc, ex - 9 * sc, ey);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex - 2 * sc, ey, 2.6 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOneCylinder(ctx, x, y, w, h, levelY, calc, sc, th, opts) {
    const o = opts || {};
    // Base pedestal
    Guide.drawRoundedRect(ctx, x - 10 * sc, y + h, w + 20 * sc, 8 * sc, 3 * sc);
    ctx.fillStyle = th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 1.5 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();

    // Liquid column with concave water meniscus
    LiquidCol.drawLiquidColumn(ctx, {
      x, y, w, h, sc,
      liquidTopY: levelY,
      meniscusType: 'concave',
      meniscusDepth: 5.5,
      liquidColor: o.isOverflow ? 'rgba(248,113,113,0.42)' : 'rgba(56,189,248,0.44)',
      liquidStroke: o.isOverflow ? th.danger : '#0284C7',
      glassFill: th.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(226,232,240,0.45)',
      glassStroke: th.primary,
      openTop: true
    });

    // Submerged irregular solid stone at bottom of cylinder #2
    if (o.withSolid && calc.params.solidVolMl > 0) {
      ctx.save();
      const sx = x + w * 0.5;
      const sy = y + h - 14 * sc;
      const rx = Math.min(w * 0.34, (8 + Math.sqrt(calc.params.solidVolMl) * 1.9) * sc);
      const ry = Math.min(h * 0.24, (6 + Math.sqrt(calc.params.solidVolMl) * 1.4) * sc);
      ctx.beginPath();
      ctx.moveTo(sx - rx, sy + ry * 0.3);
      ctx.quadraticCurveTo(sx - rx * 0.7, sy - ry, sx + rx * 0.1, sy - ry * 0.85);
      ctx.quadraticCurveTo(sx + rx, sy - ry * 0.6, sx + rx * 0.85, sy + ry * 0.45);
      ctx.quadraticCurveTo(sx, sy + ry * 0.85, sx - rx, sy + ry * 0.3);
      ctx.closePath();
      ctx.fillStyle = th.isDark ? 'rgba(148,163,184,0.75)' : 'rgba(71,85,105,0.72)';
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = th.accent;
      ctx.stroke();
      ctx.restore();
    }

    // Graduated ticks on right wall
    LinearScale.drawLinearScale(ctx, {
      spec: calc.spec,
      orientation: 'v',
      startPx: o.scaleBot,
      endPx: o.scaleTop,
      basePos: x + w,
      tickDir: -1,
      sc,
      majorLen: 14,
      midLen: 9,
      minorLen: 5,
      fontSize: 8.8,
      labelOffset: -10,
      color: th.primary,
      mutedColor: th.muted,
      accentColor: th.accent,
      haloColor: th.halo,
      drawBaseline: false
    });

    // Title above cylinder
    ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = th.secondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(o.caption || '', x + w * 0.5, y - 5 * sc);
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
      danger: '#F87171', halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
    }

    // Cylinder 1 (Before / Single)
    drawOneCylinder(ctx, L.c1X, L.cylTop, L.cylW, L.cylH, L.yV1, calc, sc, th, {
      scaleTop: L.scaleTop, scaleBot: L.scaleBot,
      caption: L.isDual ? `Trước (V₁)` : `Bình chia độ (${calc.unitSym})`
    });

    if (layers.showGuides) {
      Guide.drawDashedGuide(ctx, L.c1X - 8 * sc, L.yV1, L.c1X + L.cylW + 26 * sc, L.yV1, { sc, color: th.guide });
      if (p.showEyeLevel && !L.isDual) {
        drawEyeIcon(ctx, L.c1X + L.cylW + 38 * sc, L.yV1, sc, th.accent);
      }
    }

    // Cylinder 2 (After dropping solid)
    if (L.isDual) {
      // Arrow connecting Before -> After
      const midX1 = L.c1X + L.cylW + 18 * sc;
      const midX2 = L.c2X - 18 * sc;
      const midY = L.cylTop + L.cylH * 0.48;
      Guide.drawVectorArrow(ctx, midX1, midY, midX2, midY, { sc, color: th.accent, width: 2.2, headLen: 9 });

      drawOneCylinder(ctx, L.c2X, L.cylTop, L.cylW, L.cylH, L.yV2, calc, sc, th, {
        scaleTop: L.scaleTop, scaleBot: L.scaleBot,
        withSolid: true,
        isOverflow: calc.isOverflow,
        caption: `Sau thả vật (V₂)`
      });
      if (layers.showGuides) {
        Guide.drawDashedGuide(ctx, L.c2X - 8 * sc, L.yV2, L.c2X + L.cylW + 24 * sc, L.yV2, { sc, color: calc.isOverflow ? th.danger : th.needle });
        if (p.showEyeLevel) {
          drawEyeIcon(ctx, L.c2X + L.cylW + 36 * sc, L.yV2, sc, th.accent);
        }
      }
    }

    // Bottom readout card
    if (layers.showReading || layers.showRangeDiv || calc.isOverflow) {
      const lines = [];
      if (calc.isOverflow) {
        lines.push({ text: `⚠ Tràn bình! V₁ + V_vật = ${Core.fmtClean(calc.v2Raw, 1)} > ${p.maxMl} ${calc.unitSym}`, color: th.danger, bold: true });
      }
      if (layers.showReading) {
        if (L.isDual) {
          const resTxt = layers.showFormula
            ? `V = V₂ − V₁ = ${Core.fmtClean(calc.v2Displayed, 1)} − ${Core.fmtClean(calc.v1, 1)} = ${Core.fmtClean(calc.solidMeasured, 1)} ${calc.unitSym}`
            : `V_vật = ${Core.fmtClean(calc.solidMeasured, 1)} ${calc.unitSym} (1 mL = 1 cm³)`;
          lines.push({ text: resTxt, color: th.accent, bold: true });
        } else {
          lines.push({
            text: layers.showError ? `V₁ = ${calc.formatted.formatted}` : `V₁ = ${Core.fmtClean(calc.v1, 1)} ${calc.unitSym}`,
            color: th.accent, bold: true
          });
        }
      }
      if (layers.showRangeDiv) {
        lines.push({ text: `GHĐ: ${p.maxMl} ${calc.unitSym}  ·  ĐCNN: ${calc.spec.stepDiv} ${calc.unitSym}`, color: th.secondary, bold: false });
      }
      Guide.drawReadoutCard(ctx, 14 * sc, L.cylBot + 14 * sc, L.w - 28 * sc, lines, { sc, theme: th, fontSize: 10 });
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

    if (ctrlId === 'mode_ctrl') {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(ui.createToggleBtn('🧪 1 bình (đọc V₁)', p.mode === 'single', () => { helpers.commitUndo(); update({ mode: 'single' }, true); }, '#0284C7'));
      row.appendChild(ui.createToggleBtn('🪨 Trước & Sau thả vật', p.mode === 'before_after', () => { helpers.commitUndo(); update({ mode: 'before_after' }, true); }, '#0284C7'));
      return row;
    }

    if (ctrlId === 'vol_ctrl') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createSlider({
        label: 'Mực nước ban đầu V₁',
        value: p.v1Ml,
        min: 0,
        max: p.maxMl,
        step: p.stepDiv,
        fmt: (v) => `${Core.fmtClean(v, 1)} ${calc.unitSym}`,
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ v1Ml: nv }, false)
      }));
      if (p.mode === 'before_after') {
        box.appendChild(ui.createSlider({
          label: 'Thể tích vật rắn V_vật',
          value: p.solidVolMl,
          min: 0,
          max: p.maxMl,
          step: p.stepDiv,
          fmt: (v) => `${Core.fmtClean(v, 1)} cm³`,
          onCommit: helpers.commitUndo,
          onChange: (nv) => update({ solidVolMl: nv }, false)
        }));
      }
      return box;
    }

    if (ctrlId === 'range_ctrl') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;';
      [[50, 1], [100, 1], [250, 2], [500, 5]].forEach(([m, st]) => {
        row.appendChild(ui.createToggleBtn(`${m}`, p.maxMl === m, () => {
          helpers.commitUndo();
          update({ maxMl: m, stepDiv: st, v1Ml: Math.min(p.v1Ml, Math.round(m * 0.45)), solidVolMl: Math.min(p.solidVolMl, Math.round(m * 0.25)) }, true);
        }, '#0284C7'));
      });
      box.appendChild(row);
      return box;
    }

    if (ctrlId === 'layers') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ Kết quả V' : 'Kết quả: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(p.showEyeLevel ? '✓ Mắt ngang khum' : 'Mắt nhìn: Ẩn', !!p.showEyeLevel, () => { helpers.commitUndo(); update({ showEyeLevel: !p.showEyeLevel }, true); }));
      g.appendChild(ui.createToggleBtn(layers.showRangeDiv ? '✓ GHĐ & ĐCNN' : 'GHĐ–ĐCNN: Ẩn', !!layers.showRangeDiv, () => { helpers.commitUndo(); layers.showRangeDiv = !layers.showRangeDiv; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(layers.showError ? '✓ Sai số ΔV' : 'Sai số: Ẩn', !!layers.showError, () => { helpers.commitUndo(); layers.showError = !layers.showError; helpers.redraw(); helpers.rerenderPanel(); }));
      return g;
    }

    if (ctrlId === 'advanced_opts') {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(ui.createToggleBtn('Đơn vị: mL', p.unit === 'mL', () => { helpers.commitUndo(); update({ unit: 'mL' }, true); }, '#0F766E'));
      row.appendChild(ui.createToggleBtn('Đơn vị: cm³', p.unit === 'cm3', () => { helpers.commitUndo(); update({ unit: 'cm3' }, true); }, '#0F766E'));
      return row;
    }
    return null;
  }

  return {
    modelKey: 'c09_graduated_cylinder',
    shapeId: 'vl10_meas_c09',
    title: '🧪 C09: Bình chia độ & Đo thể tích',
    minW: 200,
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
