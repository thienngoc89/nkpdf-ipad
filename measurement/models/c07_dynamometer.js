/**
 * NKPdf Measurement Lab — Model C07: Lực kế lò xo (Spring Dynamometer)
 * Pure vector Canvas 2D + Pure Math UMD — zero DOM dependencies inside draw/solve.
 * Supports:
 *  - Exercise reading mode & Hooke's Law static-equilibrium illustration mode (F = k·Δl, a = 0, F <= GHĐ)
 *  - Helical spring coil (NKMeasCompSpringCoil) + Linear vertical scale (NKMeasCompLinearScale) + Pointer
 *  - Optional hanging mass, optional force vectors (P downward, Fđh upward), zero offset, arbitrary rotation
 *  - Strictly clamps spring deformation at GHĐ (no absurd distortion beyond casing) with clear warning!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasurementSerialization) || (typeof require === 'function' ? require('../serialization.js') : null),
    (root && root.NKMeasCompLinearScale) || (typeof require === 'function' ? require('../components/linear_scale.js') : null),
    (root && root.NKMeasCompNeedle) || (typeof require === 'function' ? require('../components/needle.js') : null),
    (root && root.NKMeasCompSpringCoil) || (typeof require === 'function' ? require('../components/spring_coil.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels.c07_dynamometer = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Serialization, LinearScale, Needle, SpringCoil, Guide) {
  'use strict';

  const DEFAULT_PARAMS = {
    mode: 'exercise',       // 'exercise' | 'hooke_sim'
    maxN: 5,
    stepDiv: 0.1,
    majorEvery: 10,
    forceN: 2.4,
    zeroOffset: 0,
    kSpring: 50,            // N/m (for Hooke static-equilibrium illustration: Δl = F / k)
    hangingMassKg: 0.24,
    g: 10,
    showMass: true,
    showVectors: true,
    instErrRule: 'half_div',
    customInstErr: 0.05,
    roundRule: 'sgk'
  };

  const controlSchema = [
    { id: 'mode_sel', label: 'Chế độ (Bài tập đọc lực / Minh họa Hooke tĩnh)', defaultBasic: true },
    { id: 'force_ctrl', label: 'Giá trị lực F (hoặc khối lượng treo m)', defaultBasic: true },
    { id: 'scale_cfg', label: 'GHĐ & ĐCNN lực kế (N)', defaultBasic: true },
    { id: 'layers', label: 'Bật/Tắt kết quả, vectơ lực, vật treo, GHĐ–ĐCNN', defaultBasic: true },
    { id: 'hooke_opts', label: 'Độ cứng k (N/m), g, sai số điểm 0 & làm tròn', defaultBasic: false }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.mode = p.mode === 'hooke_sim' ? 'hooke_sim' : 'exercise';
    p.maxN = Core.clamp(Core.safeNum(p.maxN, 5), 0.5, 100);
    p.stepDiv = Core.clamp(Core.safeNum(p.stepDiv, 0.1), 0.01, p.maxN * 0.5);
    p.majorEvery = Core.clamp(Math.round(Core.safeNum(p.majorEvery, 10)), 1, 20);
    const spec = Core.buildTickSpec({ minVal: 0, maxVal: p.maxN, stepDiv: p.stepDiv, majorEvery: p.majorEvery });
    p.maxN = spec.maxVal;
    p.stepDiv = spec.stepDiv;

    p.kSpring = Core.clamp(Core.safeNum(p.kSpring, 50), 5, 500);
    p.g = Core.clamp(Core.safeNum(p.g, 10), 1.6, 25);
    p.hangingMassKg = Core.clamp(Core.safeNum(p.hangingMassKg, 0.24), 0, 20);
    p.forceN = Core.clamp(Core.safeNum(p.forceN, 2.4), 0, p.maxN * 1.5);
    p.zeroOffset = Core.clamp(Core.safeNum(p.zeroOffset, 0), -p.maxN * 0.1, p.maxN * 0.1);
    p.showMass = p.showMass !== false;
    p.showVectors = p.showVectors !== false;
    if (p.instErrRule !== 'one_div' && p.instErrRule !== 'custom') p.instErrRule = 'half_div';
    p.customInstErr = Math.max(0, Core.safeNum(p.customInstErr, p.stepDiv * 0.5));
    if (p.roundRule !== 'sigfig1' && p.roundRule !== 'sigfig2') p.roundRule = 'sgk';
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 230;
    const h = 390;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c07_dynamometer',
      shapeId: 'vl10_meas_c07',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      minW: 165,
      minH: 260,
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
   * Pure static-equilibrium physics & measurement solver.
   * Explicitly separates static equilibrium (a = 0, F_dh = P = m*g) and clamps spring deformation at GHĐ.
   */
  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    const spec = Core.buildTickSpec({
      minVal: 0, maxVal: p.maxN, stepDiv: p.stepDiv, majorEvery: p.majorEvery
    });
    const appliedForceN = p.mode === 'hooke_sim' ? (p.hangingMassKg * p.g) : p.forceN;
    const isOverrange = appliedForceN > spec.maxVal + 1e-9;
    // Physically clamp indicator & spring inside casing [0, GHĐ] so spring NEVER deforms absurdly
    const effectiveForceN = Core.clamp(appliedForceN, 0, spec.maxVal);
    const displayedReadingN = Core.clamp(effectiveForceN + p.zeroOffset, 0, spec.maxVal);
    const deltaLM = effectiveForceN / p.kSpring; // Exact SI meters: Δl = F / k (static equilibrium, Hooke limit)
    const deltaLCm = deltaLM * 100;
    const instErrExact = Core.computeInstrumentError(spec.stepDiv, p.instErrRule, p.customInstErr);
    const formatted = Core.formatMeasurementResult(effectiveForceN, instErrExact, {
      roundRule: p.roundRule, stepDiv: spec.stepDiv, unit: 'N'
    });

    return {
      params: p,
      spec,
      appliedForceN,
      effectiveForceN,
      displayedReadingN,
      isOverrange,
      deltaLM,
      deltaLCm,
      instErrExact,
      formatted
    };
  }

  function getLocalLayout(obj, calcOpt) {
    const calc = calcOpt || computeMeasurement(obj);
    const w = Math.max(165, obj.w || 230);
    const h = Math.max(260, obj.h || 390);
    const sc = Core.clamp(Math.min(w / 220, h / 370), 0.72, 1.8);

    const cx = w * 0.44;
    const ringCy = 16 * sc;
    const ringR = 8.5 * sc;
    const bodyW = Math.min(82 * sc, w * 0.42);
    const bodyX = cx - bodyW * 0.5;
    const bodyY = ringCy + ringR + 4 * sc;
    const bodyH = h * 0.58;
    const scaleTop = bodyY + 24 * sc;
    const scaleBot = bodyY + bodyH - 22 * sc;
    const springX = bodyX + bodyW * 0.30;
    const scaleX = bodyX + bodyW * 0.56;

    const pointerY = LinearScale.valueToPos(calc.spec, calc.displayedReadingN, scaleTop, scaleBot);
    const rodBotY = bodyY + bodyH + 14 * sc + (pointerY - scaleTop) * 0.25;
    const hookY = rodBotY + 12 * sc;
    const massW = 34 * sc;
    const massH = 30 * sc;
    const massY = hookY + 8 * sc;

    return { w, h, sc, cx, ringCy, ringR, bodyX, bodyY, bodyW, bodyH, scaleTop, scaleBot, springX, scaleX, pointerY, rodBotY, hookY, massW, massH, massY };
  }

  function hitTestLocal(obj, lx, ly) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const dBody = Transform.distToRect(lx, ly, L.bodyX - 4, L.ringCy - L.ringR, L.bodyW + 8, (L.bodyY + L.bodyH) - (L.ringCy - L.ringR) + 12);
    const dHook = Transform.distToRect(lx, ly, L.cx - L.massW * 0.6, L.bodyY + L.bodyH, L.massW * 1.2, (L.massY + L.massH) - (L.bodyY + L.bodyH) + 8);
    return Math.min(dBody, dHook);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const dragY = calc.params.showMass ? (L.massY + L.massH * 0.5) : L.hookY;
    return [
      { x: L.cx, y: dragY, role: 'c07_hook' },
      { x: L.scaleX - 6 * L.sc, y: L.pointerY, role: 'c07_pointer' }
    ];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj, calc);
    const p = calc.params;

    let nextF;
    if (role === 'c07_pointer') {
      const raw = LinearScale.posToValue(calc.spec, ly, L.scaleTop, L.scaleBot) - p.zeroOffset;
      nextF = Core.clamp(Core.roundToStep(raw, calc.spec.stepDiv * 0.5, 0), 0, calc.spec.maxVal);
    } else if (role === 'c07_hook') {
      // Smooth mapping from hook vertical drag to force [0..maxN]
      const baseHook = L.bodyY + L.bodyH + 26 * L.sc + (p.showMass ? L.massH * 0.5 : 0);
      const maxStretchPx = Math.max(36 * L.sc, (L.scaleBot - L.scaleTop) * 0.42);
      const frac = Core.clamp((ly - baseHook) / maxStretchPx, 0, 1);
      nextF = Core.roundToStep(frac * calc.spec.maxVal, calc.spec.stepDiv, 0);
    } else {
      return false;
    }

    if (p.mode === 'hooke_sim') {
      const nextM = Core.roundDec(nextF / p.g, 3);
      Core.syncParamsInPlace(obj, validateParams, { forceN: nextF, hangingMassKg: nextM });
    } else {
      Core.syncParamsInPlace(obj, validateParams, { forceN: nextF });
    }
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
      forceDown: '#FF6B6B', forceUp: '#4ADE80', secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)',
      bodyFill: 'rgba(15,23,42,0.72)', bodyStroke: '#E2E8F0', faceFill: 'rgba(11,24,38,0.88)',
      objectFill: 'rgba(250,204,21,0.28)', objectStroke: '#FFD54F', danger: '#F87171',
      halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = th.hudBorder;
      ctx.stroke();
    }

    // 1. Top suspension ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(L.cx, L.ringCy, L.ringR, 0, Math.PI * 2);
    ctx.lineWidth = 2.4 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(L.cx, L.ringCy + L.ringR);
    ctx.lineTo(L.cx, L.bodyY);
    ctx.stroke();

    // 2. Tubular Dynamometer Casing
    Guide.drawRoundedRect(ctx, L.bodyX, L.bodyY, L.bodyW, L.bodyH, 10 * sc);
    ctx.fillStyle = th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 2.0 * sc;
    ctx.strokeStyle = th.bodyStroke;
    ctx.stroke();

    // Inner clear spring slot window on left
    const slotW = L.bodyW * 0.34;
    const slotX = L.springX - slotW * 0.5;
    Guide.drawRoundedRect(ctx, slotX, L.scaleTop - 10 * sc, slotW, (L.scaleBot - L.scaleTop) + 20 * sc, 5 * sc);
    ctx.fillStyle = th.faceFill;
    ctx.fill();
    ctx.lineWidth = 1.0 * sc;
    ctx.strokeStyle = th.muted;
    ctx.stroke();
    ctx.restore();

    // 3. Helical Spring Coil (shared SpringCoil component) — stretches from top anchor to pointerY!
    const springAnchorY = L.scaleTop - 8 * sc;
    const springEndY = Math.max(springAnchorY + 14 * sc, L.pointerY);
    SpringCoil.drawSpringCoil(ctx, {
      x1: L.springX,
      y1: springAnchorY,
      x2: L.springX,
      y2: springEndY,
      coils: 10,
      amplitude: Math.min(7.5, slotW * 0.32 / sc),
      stemLen: 5,
      sc,
      color: calc.isOverrange ? th.danger : th.secondary,
      lineWidth: 1.9
    });

    // 4. Vertical Linear Scale (shared LinearScale component)
    LinearScale.drawLinearScale(ctx, {
      spec: calc.spec,
      orientation: 'v',
      startPx: L.scaleTop,
      endPx: L.scaleBot,
      basePos: L.scaleX,
      tickDir: 1,
      sc,
      majorLen: 12,
      midLen: 8,
      minorLen: 5,
      fontSize: 9.5,
      labelOffset: 16,
      color: th.primary,
      mutedColor: th.muted,
      accentColor: th.accent,
      haloColor: th.halo,
      unitLabel: 'N'
    });

    // 5. Linear Indicator Pointer (shared Needle component) + optional horizontal guide line
    if (layers.showGuides) {
      Guide.drawDashedGuide(ctx, L.springX, L.pointerY, L.bodyX + L.bodyW + 10 * sc, L.pointerY, th.guide, sc, 1.2);
    }
    Needle.drawLinearPointer(ctx, {
      x: L.springX + 3 * sc,
      y: L.pointerY,
      dirX: 1,
      width: Math.max(10, (L.scaleX - L.springX - 3 * sc) / sc),
      height: 7.5,
      sc,
      color: calc.isOverrange ? th.danger : th.needle,
      haloColor: th.halo
    });

    // 6. Lower Pull Rod & Metal Hook
    ctx.save();
    ctx.strokeStyle = th.primary;
    ctx.lineWidth = 2.2 * sc;
    ctx.beginPath();
    ctx.moveTo(L.springX, springEndY);
    ctx.lineTo(L.springX, L.bodyY + L.bodyH - 4 * sc);
    ctx.lineTo(L.cx, L.bodyY + L.bodyH);
    ctx.lineTo(L.cx, L.rodBotY);
    ctx.stroke();

    // Curved hook
    ctx.beginPath();
    ctx.arc(L.cx, L.hookY - 4 * sc, 7 * sc, -Math.PI * 0.5, Math.PI * 0.95);
    ctx.stroke();
    ctx.restore();

    // 7. Optional Hanging Mass (clean block, no cramped mass text inside)
    if (p.showMass) {
      ctx.save();
      Guide.drawRoundedRect(ctx, L.cx - L.massW * 0.5, L.massY, L.massW, L.massH, 5 * sc);
      ctx.fillStyle = th.objectFill;
      ctx.fill();
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = th.objectStroke;
      ctx.stroke();
      ctx.restore();
    }

    // 8. Optional Force Vectors (Static Equilibrium: P down, Fđh up)
    if (p.showVectors && calc.effectiveForceN > 1e-4) {
      const vecLen = Core.clamp((calc.effectiveForceN / calc.spec.maxVal) * 58 * sc, 20 * sc, 62 * sc);
      const originY = p.showMass ? (L.massY + L.massH * 0.5) : L.hookY;
      const vecX = L.cx + (p.showMass ? L.massW * 0.5 + 16 * sc : 18 * sc);

      Guide.drawVectorArrow(ctx, vecX, originY, vecX, originY + vecLen, {
        sc, color: th.forceDown, lineWidth: 2.5, label: 'P', fontSize: 13, halo: th.halo, lxOff: 12 * sc, lyOff: 0
      });
      Guide.drawVectorArrow(ctx, vecX, originY, vecX, originY - vecLen, {
        sc, color: th.forceUp, lineWidth: 2.5, label: 'Fđh', fontSize: 12.5, halo: th.halo, lxOff: 16 * sc, lyOff: 0
      });
    }

    // 9. Readout HUD Card on right side (clean, never covers scale!)
    const lines = [];
    if (calc.isOverrange) {
      lines.push({ text: `⚠ Vượt GHĐ (${Core.fmtClean(calc.spec.maxVal, 2)} N)!`, color: th.danger, bold: true });
      lines.push({ text: 'Ngoài giới hạn đàn hồi', color: th.danger });
    }
    if (layers.showReading) {
      const fTxt = layers.showError
        ? `F = ${calc.formatted.formatted}`
        : `Số chỉ: F = ${Core.fmt(calc.effectiveForceN, calc.spec.decimals)} N`;
      lines.push({ text: fTxt, color: th.accent, bold: true });
    } else {
      lines.push({ text: '📝 Đọc lực F = ? N', color: th.accent, bold: true });
    }
    if (layers.showRangeDiv) {
      lines.push({ text: `GHĐ: ${Core.fmtClean(calc.spec.maxVal, 2)} N · ĐCNN: ${Core.fmtClean(calc.spec.stepDiv, 3)} N`, color: th.hudText });
    }
    if (p.mode === 'hooke_sim') {
      lines.push({ text: 'Cân bằng tĩnh (a=0): Fđh = P', color: th.guide });
      if (layers.showReading) {
        lines.push({ text: `k=${p.kSpring} N/m ⇒ Δl=${Core.fmt(calc.deltaLCm, 1)} cm`, color: th.hudText });
      }
    }

    if (lines.length > 0) {
      const cardX = L.bodyX + L.bodyW + 10 * sc;
      const cardW = Math.max(125 * sc, L.w - cardX - 8 * sc);
      Guide.drawReadoutCard(ctx, { x: cardX, y: L.bodyY, w: cardW }, lines, th, sc, '🧲 Lực kế lò xo');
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

    if (ctrlId === 'mode_sel') {
      return ui.createSelectChips('Chế độ lực kế:', [
        { key: 'exercise', label: '📏 Bài tập đọc lực' },
        { key: 'hooke_sim', label: '🌀 Hooke tĩnh (F=kΔl)' }
      ], p.mode, (m) => {
        ui.commitUndo();
        if (m === 'hooke_sim') {
          update({ mode: m, hangingMassKg: Core.roundDec(p.forceN / p.g, 3), showMass: true }, true);
        } else {
          update({ mode: m, forceN: Core.clamp(p.hangingMassKg * p.g, 0, p.maxN) }, true);
        }
      }, 2);
    }

    if (ctrlId === 'force_ctrl') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      if (p.mode === 'hooke_sim') {
        box.appendChild(ui.createTouchSlider({
          label: 'Khối lượng vật treo tĩnh m',
          min: 0,
          max: Core.roundDec((p.maxN * 1.2) / p.g, 2),
          step: 0.02,
          value: p.hangingMassKg,
          fmt: (v) => `${v.toFixed(2)} kg (P=${(v * p.g).toFixed(2)} N)`,
          onCommit: ui.commitUndo,
          onChange: (v) => update({ hangingMassKg: v, forceN: v * p.g })
        }));
      } else {
        box.appendChild(ui.createTouchSlider({
          label: 'Lực tác dụng F (kéo móc hoặc trượt)',
          min: 0,
          max: calc.spec.maxVal,
          step: calc.spec.stepDiv * 0.5,
          value: Core.clamp(p.forceN, 0, calc.spec.maxVal),
          fmt: (v) => `${Core.fmt(v, calc.spec.decimals)} N`,
          onCommit: ui.commitUndo,
          onChange: (v) => update({ forceN: v })
        }));
        box.appendChild(ui.createNumberField({
          label: 'Nhập chính xác lực F',
          value: Core.roundDec(p.forceN, calc.spec.decimals + 1),
          min: 0, max: calc.spec.maxVal, step: calc.spec.stepDiv, unit: 'N',
          onCommit: ui.commitUndo,
          onChange: (v) => update({ forceN: v }, true)
        }));
      }
      return box;
    }

    if (ctrlId === 'scale_cfg') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createSelectChips('Chọn nhanh GHĐ lực kế:', [
        { key: '1', label: '1 N' },
        { key: '2', label: '2 N' },
        { key: '5', label: '5 N' },
        { key: '10', label: '10 N' }
      ], String(p.maxN), (v) => {
        const mv = parseFloat(v);
        const st = mv <= 2 ? 0.05 : (mv <= 5 ? 0.1 : 0.2);
        ui.commitUndo();
        update({ maxN: mv, stepDiv: st, forceN: Math.min(p.forceN, mv) }, true);
      }, 4));
      box.appendChild(ui.createNumberField({
        label: 'ĐCNN lực kế',
        value: p.stepDiv, min: 0.01, max: p.maxN * 0.5, step: 0.05, unit: 'N',
        onCommit: ui.commitUndo,
        onChange: (v) => update({ stepDiv: v }, true)
      }));
      return box;
    }

    if (ctrlId === 'layers') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      const mkTog = (on, onLbl, offLbl, fn) => ui.createBtn(
        on ? onLbl : offLbl,
        on ? '#0F766E' : '#334155',
        () => { ui.commitUndo(); fn(); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 10.8 }
      );
      grid.appendChild(mkTog(layers.showReading, '✓ Kết quả F', '🙈 Ẩn kết quả', () => { layers.showReading = !layers.showReading; }));
      grid.appendChild(mkTog(p.showVectors, '✓ Vectơ lực P,Fđh', 'Ẩn vectơ lực', () => { Core.syncParamsInPlace(obj, validateParams, { showVectors: !obj.params.showVectors }); }));
      grid.appendChild(mkTog(p.showMass, '✓ Vật treo', 'Ẩn vật treo', () => { Core.syncParamsInPlace(obj, validateParams, { showMass: !obj.params.showMass }); }));
      grid.appendChild(mkTog(layers.showRangeDiv, '✓ GHĐ & ĐCNN', 'Ẩn GHĐ–ĐCNN', () => { layers.showRangeDiv = !layers.showRangeDiv; }));
      return grid;
    }

    if (ctrlId === 'hooke_opts') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      box.appendChild(ui.createTouchSlider({
        label: 'Độ cứng lò xo k',
        min: 10, max: 200, step: 5, value: p.kSpring,
        fmt: (v) => `${Math.round(v)} N/m`,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ kSpring: v })
      }));
      box.appendChild(ui.createTouchSlider({
        label: 'Độ lệch điểm 0 ban đầu',
        min: -calc.spec.stepDiv * 3,
        max: calc.spec.stepDiv * 3,
        step: calc.spec.stepDiv * 0.5,
        value: p.zeroOffset,
        fmt: (v) => `${v > 0 ? '+' : ''}${Core.fmt(v, calc.spec.decimals + 1)} N`,
        onCommit: ui.commitUndo,
        onChange: (v) => update({ zeroOffset: v })
      }));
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
    id: 'c07_dynamometer',
    shapeId: 'vl10_meas_c07',
    title: '🧲 C07: Lực kế lò xo',
    allowRotate: true,
    minW: 165,
    minH: 260,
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
