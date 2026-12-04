/**
 * NKPdf Measurement Lab — Model C01: Thước đo chiều dài (Ruler)
 * Pure vector Canvas 2D + Pure Math UMD — zero DOM dependencies inside draw/solve.
 * Separate from screen-space ink straightedge overlay (ThuocKeTuongTac).
 * Supports: GHĐ, ĐCNN, units (mm/cm/m), measured object dragging (move + resize ends),
 * non-zero start, broken-end ruler (mất đầu), misaligned placement demo, Exercise/Explain modes, arbitrary rotation.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasurementSerialization) || (typeof require === 'function' ? require('../serialization.js') : null),
    (root && root.NKMeasCompLinearScale) || (typeof require === 'function' ? require('../components/linear_scale.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels.c01_ruler = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Serialization, LinearScale, Guide) {
  'use strict';

  const DEFAULT_PARAMS = {
    unit: 'cm',
    rangeMax: 10,
    stepDiv: 0.1,
    majorEvery: 10,
    brokenStart: 0,
    showObject: true,
    objStart: 2.3,
    objEnd: 7.8,
    misalignMode: 'none', // 'none' | 'tilted' | 'gap'
    instErrRule: 'half_div',
    customInstErr: 0.05,
    roundRule: 'sgk'
  };

  const PRESETS = [
    { key: 'zero', label: 'Từ vạch 0', patch: { unit: 'cm', rangeMax: 10, stepDiv: 0.1, majorEvery: 10, brokenStart: 0, objStart: 0, objEnd: 6.4, misalignMode: 'none', showObject: true } },
    { key: 'nonzero', label: 'Khác vạch 0', patch: { unit: 'cm', rangeMax: 10, stepDiv: 0.1, majorEvery: 10, brokenStart: 0, objStart: 2.3, objEnd: 7.8, misalignMode: 'none', showObject: true } },
    { key: 'broken', label: 'Thước mất đầu', patch: { unit: 'cm', rangeMax: 10, stepDiv: 0.1, majorEvery: 10, brokenStart: 2.0, objStart: 2.5, objEnd: 8.2, misalignMode: 'none', showObject: true } },
    { key: 'misalign', label: 'Đặt sai cách', patch: { unit: 'cm', rangeMax: 10, stepDiv: 0.1, majorEvery: 10, brokenStart: 0, objStart: 1.5, objEnd: 6.5, misalignMode: 'tilted', showObject: true } }
  ];

  const controlSchema = [
    { id: 'presets', label: 'Dạng bài tập nhanh (0 / Khác 0 / Mất đầu / Sai cách)', defaultBasic: true },
    { id: 'object_dims', label: 'Điểm đầu x₁, điểm cuối x₂ & chiều dài L', defaultBasic: true },
    { id: 'scale_cfg', label: 'GHĐ, ĐCNN & đơn vị (mm / cm / m)', defaultBasic: true },
    { id: 'layers', label: 'Bật/Tắt kết quả, đường dóng, GHĐ–ĐCNN, sai số', defaultBasic: true },
    { id: 'broken_misalign', label: 'Thước bị mất đầu & minh họa đặt thước sai', defaultBasic: false },
    { id: 'error_rule', label: 'Quy tắc sai số dụng cụ & làm tròn (SGK)', defaultBasic: false }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.unit = (p.unit === 'mm' || p.unit === 'm') ? p.unit : 'cm';
    p.rangeMax = Core.clamp(Core.safeNum(p.rangeMax, 10), 0.1, 1000);
    p.stepDiv = Core.clamp(Core.safeNum(p.stepDiv, 0.1), 0.001, p.rangeMax * 0.5);
    p.majorEvery = Core.clamp(Math.round(Core.safeNum(p.majorEvery, 10)), 1, 20);
    // Validate via tick spec so division count never exceeds safe cap
    const spec = Core.buildTickSpec({ minVal: 0, maxVal: p.rangeMax, stepDiv: p.stepDiv, majorEvery: p.majorEvery });
    p.stepDiv = spec.stepDiv;
    p.rangeMax = spec.maxVal;

    p.brokenStart = Core.clamp(Core.safeNum(p.brokenStart, 0), 0, p.rangeMax * 0.6);
    if (p.brokenStart > 0) {
      p.brokenStart = Core.roundToStep(p.brokenStart, p.stepDiv, 0);
    }
    p.showObject = p.showObject !== false;
    const minObjX = p.brokenStart;
    p.objStart = Core.clamp(Core.safeNum(p.objStart, minObjX), minObjX, p.rangeMax - p.stepDiv);
    p.objEnd = Core.clamp(Core.safeNum(p.objEnd, Math.min(p.rangeMax, p.objStart + p.rangeMax * 0.4)), p.objStart + p.stepDiv, p.rangeMax);
    if (p.misalignMode !== 'tilted' && p.misalignMode !== 'gap') p.misalignMode = 'none';
    if (p.instErrRule !== 'one_div' && p.instErrRule !== 'custom') p.instErrRule = 'half_div';
    p.customInstErr = Math.max(0, Core.safeNum(p.customInstErr, p.stepDiv * 0.5));
    if (p.roundRule !== 'sigfig1' && p.roundRule !== 'sigfig2') p.roundRule = 'sgk';
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 520;
    const h = 195;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c01_ruler',
      shapeId: 'vl10_meas_c01',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      minW: 260,
      minH: 130,
      teachMode: 'explain',
      layers: Serialization ? Serialization.defaultLayersForMode('explain') : { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: false },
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
    obj.layers = Serialization ? Serialization.defaultLayersForMode('explain') : { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: false };
  }

  /**
   * Pure physics/measurement calculation (exact internal math separated from rounded display).
   */
  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    const spec = Core.buildTickSpec({
      minVal: 0,
      maxVal: p.rangeMax,
      stepDiv: p.stepDiv,
      majorEvery: p.majorEvery
    });
    const x1 = p.objStart;
    const x2 = p.objEnd;
    const lengthExact = Math.max(0, x2 - x1);
    const instErrExact = Core.computeInstrumentError(spec.stepDiv, p.instErrRule, p.customInstErr);
    const formatted = Core.formatMeasurementResult(lengthExact, instErrExact, {
      roundRule: p.roundRule,
      stepDiv: spec.stepDiv,
      unit: p.unit
    });
    return {
      params: p,
      spec,
      x1,
      x2,
      lengthExact,
      instErrExact,
      formatted,
      effectiveRange: Core.roundDec(spec.maxVal - p.brokenStart, spec.decimals)
    };
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(260, obj.w || 520);
    const h = Math.max(130, obj.h || 195);
    const sc = Core.clamp(Math.min(w / 480, h / 185), 0.72, 1.8);
    const padL = 24 * sc;
    const padR = 46 * sc;
    const rulerTop = h * 0.48;
    const rulerH = Math.min(62 * sc, h * 0.34);
    const scaleX1 = padL + 10 * sc;
    const scaleX2 = w - padR - 8 * sc;
    const objH = Math.min(28 * sc, h * 0.16);
    const objGap = calc.params.misalignMode === 'gap' ? 14 * sc : 3 * sc;
    const objTop = rulerTop - objH - objGap;
    const x1Px = LinearScale.valueToPos(calc.spec, calc.x1, scaleX1, scaleX2);
    const x2Px = LinearScale.valueToPos(calc.spec, calc.x2, scaleX1, scaleX2);
    const brokenPx = LinearScale.valueToPos(calc.spec, calc.params.brokenStart, scaleX1, scaleX2);
    return { w, h, sc, padL, padR, rulerTop, rulerH, scaleX1, scaleX2, objH, objTop, x1Px, x2Px, brokenPx };
  }

  function hitTestLocal(obj, lx, ly) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    // Only capture clicks directly on the ruler body or the measured object — do not steal surrounding whitespace!
    const leftEdge = calc.params.brokenStart > 0 ? Math.max(L.padL, L.brokenPx - 8 * L.sc) : L.padL;
    const dRuler = Transform.distToRect(lx, ly, leftEdge, L.rulerTop, (L.w - L.padR * 0.5) - leftEdge, L.rulerH);
    let dObj = 1e9;
    if (calc.params.showObject) {
      dObj = Transform.distToRect(lx, ly, L.x1Px - 4, L.objTop - 6, Math.max(12, L.x2Px - L.x1Px) + 8, L.objH + 12);
    }
    return Math.min(dRuler, dObj);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    if (!calc.params.showObject) return [];
    const L = getLocalLayout(obj, calc);
    const midY = L.objTop + L.objH * 0.5;
    const handles = [
      { x: L.x1Px, y: midY, role: 'c01_x1' },
      { x: L.x2Px, y: midY, role: 'c01_x2' }
    ];
    if (Math.abs(L.x2Px - L.x1Px) >= 34 * L.sc) {
      handles.push({ x: (L.x1Px + L.x2Px) * 0.5, y: midY, role: 'c01_body' });
    }
    return handles;
  }

  function dragLocalHandle(obj, role, lx, ly) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const p = calc.params;
    const rawVal = LinearScale.posToValue(calc.spec, lx, L.scaleX1, L.scaleX2);
    const snapped = Core.roundToStep(rawVal, calc.spec.stepDiv, 0);

    if (role === 'c01_x1') {
      const nextX1 = Core.clamp(snapped, p.brokenStart, p.objEnd - calc.spec.stepDiv);
      Core.syncParamsInPlace(obj, validateParams, { objStart: nextX1 });
      return true;
    }
    if (role === 'c01_x2') {
      const nextX2 = Core.clamp(snapped, p.objStart + calc.spec.stepDiv, calc.spec.maxVal);
      Core.syncParamsInPlace(obj, validateParams, { objEnd: nextX2 });
      return true;
    }
    if (role === 'c01_body') {
      const len = p.objEnd - p.objStart;
      let nextStart = Core.roundToStep(rawVal - len * 0.5, calc.spec.stepDiv, 0);
      nextStart = Core.clamp(nextStart, p.brokenStart, calc.spec.maxVal - len);
      const nextEnd = Core.roundDec(nextStart + len, calc.spec.decimals + 1);
      Core.syncParamsInPlace(obj, validateParams, { objStart: nextStart, objEnd: nextEnd });
      return true;
    }
    return false;
  }

  function draw(ctx, obj, theme) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const sc = L.sc;
    const p = calc.params;
    const layers = obj.layers || {};
    const th = theme || {
      primary: '#FFFFFF', accent: '#FFD54F', needle: '#FF7A2F', guide: '#38BDF8',
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', rulerFill: 'rgba(30,58,95,0.76)',
      objectFill: 'rgba(250,204,21,0.28)', objectStroke: '#FFD54F', danger: '#F87171',
      halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    // Optional TV High-Contrast dark card backdrop
    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = th.hudBorder;
      ctx.stroke();
    }

    // 1. Ruler body (with realistic jagged broken left edge when brokenStart > 0!)
    const rightEdge = L.scaleX2 + 34 * sc;
    const leftEdge = p.brokenStart > 0 ? Math.max(L.padL, L.brokenPx - 5 * sc) : Math.max(4 * sc, L.scaleX1 - 14 * sc);

    ctx.save();
    if (p.brokenStart > 0) {
      // Jagged broken ruler polygon
      ctx.beginPath();
      ctx.moveTo(leftEdge, L.rulerTop);
      ctx.lineTo(rightEdge - 6 * sc, L.rulerTop);
      ctx.quadraticCurveTo(rightEdge, L.rulerTop, rightEdge, L.rulerTop + 6 * sc);
      ctx.lineTo(rightEdge, L.rulerTop + L.rulerH - 6 * sc);
      ctx.quadraticCurveTo(rightEdge, L.rulerTop + L.rulerH, rightEdge - 6 * sc, L.rulerTop + L.rulerH);
      ctx.lineTo(leftEdge + 2 * sc, L.rulerTop + L.rulerH);
      const zig = 5;
      for (let i = zig - 1; i >= 1; i--) {
        const zy = L.rulerTop + (L.rulerH * i) / zig;
        const zx = leftEdge + (i % 2 === 0 ? -5 * sc : 4 * sc);
        ctx.lineTo(zx, zy);
      }
      ctx.closePath();
    } else {
      Guide.drawRoundedRect(ctx, leftEdge, L.rulerTop, rightEdge - leftEdge, L.rulerH, 6 * sc);
    }
    ctx.fillStyle = th.rulerFill;
    ctx.fill();
    ctx.lineWidth = 1.8 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();
    ctx.restore();

    // 2. Linear Scale Ticks (shared component)
    LinearScale.drawLinearScale(ctx, {
      spec: calc.spec,
      orientation: 'h',
      startPx: L.scaleX1,
      endPx: L.scaleX2,
      basePos: L.rulerTop,
      tickDir: 1,
      sc,
      majorLen: 16,
      midLen: 11,
      minorLen: 7,
      fontSize: 10.5,
      labelOffset: 27,
      color: th.primary,
      mutedColor: th.muted,
      accentColor: th.accent,
      haloColor: th.halo,
      drawBaseline: false,
      minVisibleVal: p.brokenStart,
      unitLabel: p.unit
    });

    // Broken-ruler badge
    if (p.brokenStart > 0) {
      ctx.save();
      ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = th.danger;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`⚠ Mất đầu (từ ${Core.fmtClean(p.brokenStart, 2)} ${p.unit})`, leftEdge, L.rulerTop + L.rulerH + 6 * sc);
      ctx.restore();
    }

    // 3. Measured Object (block/rod above ruler)
    if (p.showObject) {
      const objW = Math.max(8 * sc, L.x2Px - L.x1Px);
      ctx.save();
      if (p.misalignMode === 'tilted') {
        // Deliberately tilt object by -8° around left corner to illustrate wrong placement
        ctx.translate(L.x1Px, L.objTop + L.objH);
        ctx.rotate(Core.degToRad(-8));
        ctx.translate(-L.x1Px, -(L.objTop + L.objH));
      }
      Guide.drawRoundedRect(ctx, L.x1Px, L.objTop, objW, L.objH, 4 * sc);
      ctx.fillStyle = th.objectFill;
      ctx.fill();
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = p.misalignMode !== 'none' ? th.danger : th.objectStroke;
      ctx.stroke();

      // Subtle grip ticks near ends (not white circles!) to hint draggability
      ctx.strokeStyle = th.primary;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.2 * sc;
      ctx.beginPath();
      ctx.moveTo(L.x1Px + 4 * sc, L.objTop + 6 * sc); ctx.lineTo(L.x1Px + 4 * sc, L.objTop + L.objH - 6 * sc);
      ctx.moveTo(L.x2Px - 4 * sc, L.objTop + 6 * sc); ctx.lineTo(L.x2Px - 4 * sc, L.objTop + L.objH - 6 * sc);
      ctx.stroke();
      ctx.restore();

      // Misalignment pedagogy warning
      if (p.misalignMode !== 'none') {
        ctx.save();
        ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = th.danger;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const warnTxt = p.misalignMode === 'tilted'
          ? '⚠ Đặt vật nghiêng so với mép thước — Sai cách!'
          : '⚠ Đặt vật không sát mép chia độ — Dễ đọc sai!';
        ctx.fillText(warnTxt, (L.x1Px + L.x2Px) * 0.5, L.objTop - 6 * sc);
        ctx.restore();
      }

      // 4. Vertical Guide Lines from object endpoints down to ruler scale
      if (layers.showGuides) {
        Guide.drawDashedGuide(ctx, L.x1Px, L.objTop + L.objH, L.x1Px, L.rulerTop + 18 * sc, th.guide, sc);
        Guide.drawDashedGuide(ctx, L.x2Px, L.objTop + L.objH, L.x2Px, L.rulerTop + 18 * sc, th.guide, sc);

        // Endpoint numeric callouts (x1, x2) when reading is visible
        if (layers.showReading) {
          const dec = calc.spec.decimals;
          ctx.save();
          ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          const lbl1 = `x₁=${Core.fmt(calc.x1, dec)}`;
          const lbl2 = `x₂=${Core.fmt(calc.x2, dec)}`;
          ctx.lineWidth = 2.6 * sc;
          ctx.strokeStyle = th.halo;
          ctx.strokeText(lbl1, L.x1Px, L.objTop - 3 * sc);
          ctx.strokeText(lbl2, L.x2Px, L.objTop - 3 * sc);
          ctx.fillStyle = th.guide;
          ctx.fillText(lbl1, L.x1Px, L.objTop - 3 * sc);
          ctx.fillText(lbl2, L.x2Px, L.objTop - 3 * sc);
          ctx.restore();
        }
      }

      // 5. Dimension bracket & Result L = x2 - x1
      if (layers.showReading && p.misalignMode === 'none') {
        const bracketY = Math.max(18 * sc, L.objTop - (layers.showGuides ? 20 * sc : 10 * sc));
        const resLabel = layers.showError
          ? `L = ${calc.formatted.formatted}`
          : (layers.showFormula && calc.x1 > 0
            ? `L = ${Core.fmt(calc.x2, calc.spec.decimals)} − ${Core.fmt(calc.x1, calc.spec.decimals)} = ${Core.fmt(calc.lengthExact, calc.spec.decimals)} ${p.unit}`
            : `L = ${Core.fmt(calc.lengthExact, calc.spec.decimals)} ${p.unit}`);
        Guide.drawDimensionBracket(ctx, L.x1Px, bracketY, L.x2Px, bracketY, resLabel, {
          sc, color: th.accent, halo: th.halo, fontSize: 11.5, labelDy: -10 * sc
        });
      }
    }

    // 6. Bottom compact info line (GHĐ & ĐCNN when enabled)
    if (layers.showRangeDiv) {
      const infoY = L.rulerTop + L.rulerH + (p.brokenStart > 0 ? 21 * sc : 7 * sc);
      const errTxt = layers.showError ? `  |  ΔL_dc = ${Core.fmtClean(calc.instErrExact, 4)} ${p.unit}` : '';
      const infoStr = `GHĐ: ${Core.fmtClean(calc.spec.maxVal, 3)} ${p.unit}  ·  ĐCNN: ${Core.fmtClean(calc.spec.stepDiv, 4)} ${p.unit}${errTxt}`;
      ctx.save();
      ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 2.6 * sc;
      ctx.strokeStyle = th.halo;
      ctx.strokeText(infoStr, leftEdge, infoY);
      ctx.fillStyle = th.secondary;
      ctx.fillText(infoStr, leftEdge, infoY);
      ctx.restore();
    }
  }

  // ===== Property Panel Controls =====
  function renderControl(ctrlId, obj, helpers, ui) {
    const calc = computeMeasurement(obj);
    const p = calc.params;
    const layers = obj.layers || (obj.layers = {});
    const update = (patch, rerender = false) => {
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      if (rerender) helpers.rerenderPanel();
    };

    if (ctrlId === 'presets') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      PRESETS.forEach((pr) => {
        wrap.appendChild(ui.createBtn(pr.label, '#1E293B', () => {
          ui.commitUndo();
          update(pr.patch, true);
        }, { minHeight: 30, fontSize: 10.8 }));
      });
      return wrap;
    }

    if (ctrlId === 'object_dims') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createNumberField({
        label: 'Chiều dài vật L (nhập chính xác)',
        value: Core.roundDec(calc.lengthExact, calc.spec.decimals + 1),
        min: calc.spec.stepDiv,
        max: calc.spec.maxVal - p.brokenStart,
        step: calc.spec.stepDiv,
        unit: p.unit,
        onCommit: ui.commitUndo,
        onChange: (newL) => {
          const clampedL = Core.clamp(newL, calc.spec.stepDiv, calc.spec.maxVal - p.brokenStart);
          let x1 = p.objStart;
          let x2 = x1 + clampedL;
          if (x2 > calc.spec.maxVal) {
            x2 = calc.spec.maxVal;
            x1 = Math.max(p.brokenStart, x2 - clampedL);
          }
          update({ objStart: Core.roundDec(x1, calc.spec.decimals + 1), objEnd: Core.roundDec(x2, calc.spec.decimals + 1) }, true);
        }
      }));
      box.appendChild(ui.createTouchSlider({
        label: 'Điểm đầu vật x₁',
        min: p.brokenStart,
        max: Math.max(p.brokenStart, p.objEnd - calc.spec.stepDiv),
        step: calc.spec.stepDiv,
        value: p.objStart,
        fmt: (v) => `${Core.fmt(v, calc.spec.decimals)} ${p.unit}`,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ objStart: v })
      }));
      box.appendChild(ui.createTouchSlider({
        label: 'Điểm cuối vật x₂',
        min: Math.min(calc.spec.maxVal, p.objStart + calc.spec.stepDiv),
        max: calc.spec.maxVal,
        step: calc.spec.stepDiv,
        value: p.objEnd,
        fmt: (v) => `${Core.fmt(v, calc.spec.decimals)} ${p.unit}`,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ objEnd: v })
      }));
      return box;
    }

    if (ctrlId === 'scale_cfg') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createSelectChips('Đơn vị đo:', [
        { key: 'mm', label: 'mm' },
        { key: 'cm', label: 'cm' },
        { key: 'm', label: 'm' }
      ], p.unit, (u) => {
        ui.commitUndo();
        if (u === 'mm') update({ unit: 'mm', rangeMax: 100, stepDiv: 1, majorEvery: 10, brokenStart: 0, objStart: 15, objEnd: 68 }, true);
        else if (u === 'm') update({ unit: 'm', rangeMax: 1, stepDiv: 0.01, majorEvery: 10, brokenStart: 0, objStart: 0.15, objEnd: 0.68 }, true);
        else update({ unit: 'cm', rangeMax: 10, stepDiv: 0.1, majorEvery: 10, brokenStart: 0, objStart: 2.3, objEnd: 7.8 }, true);
      }, 3));
      box.appendChild(ui.createNumberField({
        label: 'Giới hạn đo (GHĐ)',
        value: p.rangeMax,
        min: 0.5, max: 500, step: p.unit === 'm' ? 0.5 : 5, unit: p.unit,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ rangeMax: v }, true)
      }));
      box.appendChild(ui.createNumberField({
        label: 'Độ chia nhỏ nhất (ĐCNN)',
        value: p.stepDiv,
        min: 0.005, max: p.rangeMax * 0.5, step: p.unit === 'mm' ? 0.5 : 0.05, unit: p.unit,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ stepDiv: v }, true)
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
      grid.appendChild(mkTog('showReading', '✓ Kết quả L', '🙈 Ẩn kết quả'));
      grid.appendChild(mkTog('showGuides', '✓ Đường dóng', 'Đường dóng: Tắt'));
      grid.appendChild(mkTog('showRangeDiv', '✓ GHĐ & ĐCNN', 'Ẩn GHĐ–ĐCNN'));
      grid.appendChild(mkTog('showError', '✓ Sai số ±ΔL', 'Sai số: Ẩn'));
      return grid;
    }

    if (ctrlId === 'broken_misalign') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createTouchSlider({
        label: 'Mất đầu thước từ 0 đến',
        min: 0,
        max: Core.roundDec(calc.spec.maxVal * 0.5, 2),
        step: calc.spec.stepDiv * Math.max(1, Math.round(calc.spec.majorEvery / 2)),
        value: p.brokenStart,
        fmt: (v) => v <= 0 ? 'Thước nguyên (0)' : `Mất tới ${Core.fmtClean(v, 2)} ${p.unit}`,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ brokenStart: v })
      }));
      box.appendChild(ui.createSelectChips('Cách đặt vật đo:', [
        { key: 'none', label: 'Đặt đúng' },
        { key: 'tilted', label: 'Đặt nghiêng' },
        { key: 'gap', label: 'Không sát mép' }
      ], p.misalignMode, (m) => { ui.commitUndo(); update({ misalignMode: m }, true); }, 3));
      box.appendChild(ui.createBtn(
        p.showObject ? '📦 Hiện vật cần đo: Bật' : '📦 Chỉ hiện thước trống',
        p.showObject ? '#0284C7' : '#334155',
        () => { ui.commitUndo(); update({ showObject: !p.showObject }, true); },
        { minHeight: 30, fontSize: 11 }
      ));
      return box;
    }

    if (ctrlId === 'error_rule') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createSelectChips('Sai số dụng cụ ΔL_dc:', [
        { key: 'half_div', label: '½ ĐCNN (SGK)' },
        { key: 'one_div', label: '1 ĐCNN' },
        { key: 'custom', label: 'Nhập tay' }
      ], p.instErrRule, (r) => { ui.commitUndo(); update({ instErrRule: r }, true); }, 3));
      if (p.instErrRule === 'custom') {
        box.appendChild(ui.createNumberField({
          label: 'Giá trị ΔL_dc',
          value: p.customInstErr, min: 0, max: p.rangeMax, step: p.stepDiv * 0.5, unit: p.unit,
          onCommit: ui.commitUndo,
          onChange: (v) => update({ customInstErr: v }, true)
        }));
      }
      box.appendChild(ui.createSelectChips('Quy tắc làm tròn:', [
        { key: 'sgk', label: 'Chuẩn SGK' },
        { key: 'sigfig1', label: '1 CSCN' },
        { key: 'sigfig2', label: '2 CSCN' }
      ], p.roundRule, (r) => { ui.commitUndo(); update({ roundRule: r }, true); }, 3));
      return box;
    }

    return null;
  }

  return {
    id: 'c01_ruler',
    shapeId: 'vl10_meas_c01',
    title: '📏 C01: Thước đo chiều dài',
    allowRotate: true,
    minW: 260,
    minH: 130,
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
