/**
 * OSC07 — Tổng hợp 2 dao động điều hòa cùng phương, cùng tần số (Giản đồ vectơ Fresnel động)
 * Live rotating Fresnel parallelogram (A1 + A2 = A) + synchronized 3 waveforms x1(t), x2(t), x(t),
 * plus 4 presets (Cùng pha, Ngược pha, Vuông pha, Bất kì) & draggable vector tips!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKOscWaveCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKOscHarmonicSolver) || (typeof require === 'function' ? require('../harmonic_solver.js') : null),
    (root && root.NKOscWaveRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKOscWaveSerialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) {
    root.NKOscWaveModels = root.NKOscWaveModels || {};
    root.NKOscWaveModels[model.id] = model;
    root.NKOscWaveModels[model.shapeId] = model;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Solver, Rend, Ser) {
  'use strict';

  const ID = 'osc07_superposition';
  const SHAPE_ID = 'vl11_osc_07_superposition';

  const PRESETS = {
    in_phase: { label: 'Cùng pha (Δφ=0)', A1: 4, phi1Deg: 0, A2: 3, phi2Deg: 0 },
    anti_phase: { label: 'Ngược pha (Δφ=π)', A1: 5, phi1Deg: 0, A2: 2, phi2Deg: 180 },
    quad: { label: 'Vuông pha (Δφ=π/2)', A1: 4, phi1Deg: 0, A2: 3, phi2Deg: 90 },
    general: { label: 'Lệch pha π/3', A1: 4, phi1Deg: -30, A2: 4, phi2Deg: 30 }
  };

  function validateParams(raw) {
    const p = {
      preset: 'quad',
      A1: 4,
      phi1Deg: 0,
      A2: 3,
      phi2Deg: 90,
      T: 2.0,
      ...(raw || {})
    };
    p.A1 = Core.clamp(p.A1, 0.5, 10);
    p.A2 = Core.clamp(p.A2, 0.5, 10);
    p.phi1Deg = Core.clamp(p.phi1Deg, -180, 180);
    p.phi2Deg = Core.clamp(p.phi2Deg, -180, 180);
    p.T = Core.clamp(p.T, 0.5, 6.0);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 700, h = 420;
    return {
      type: 'osc_wave_lab', isOscWaveLab: true,
      modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5,
      w, h, minW: 500, minH: 320, angle: 0, allowRotate: false,
      teachMode: 'explain', colorScheme: 'auto', isRunning: false, loopTime: true,
      time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, {}, true);
    obj.tMax = obj.params.T * 2;
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    obj.tMax = obj.params.T * 2;
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 700, h = obj.h || 420;
    const sc = Math.min(w / 700, h / 420);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const omega = Core.TWO_PI / p.T;
    const p1 = Core.degToRad(p.phi1Deg), p2 = Core.degToRad(p.phi2Deg);
    const st = Solver.evalSuperposition(p.A1, p1, p.A2, p2, omega, t);
    obj.tMax = p.T * 2;

    Rend.drawFrame(ctx, w, h, '🔀 OSC07 — Tổng hợp 2 dao động điều hòa (Vectơ quay Fresnel)', th, sc, `A = ${Core.fmtVi(st.A, 2)} cm`);

    // Left: Rotating Fresnel Vector Parallelogram
    const maxR = Math.max(p.A1 + p.A2, 6);
    const Rpx = Math.min(w * 0.165, (h - 145 * sc) * 0.45);
    const cx = 32 * sc + Rpx + 14 * sc;
    const cy = 54 * sc + Rpx + 14 * sc;
    const unitPx = Rpx / maxR;

    ctx.save();
    ctx.strokeStyle = th.grid; ctx.lineWidth = 1.2 * sc;
    ctx.beginPath(); ctx.arc(cx, cy, st.A * unitPx, 0, Core.TWO_PI); ctx.stroke();
    Rend.drawVectorArrow(ctx, cx - Rpx - 12 * sc, cy, cx + Rpx + 16 * sc, cy, { color: th.axis, lineWidth: 1.4, sc, label: 'x', labelDx: 8, labelDy: 0, halo: th.halo });

    const v1x = cx + p.A1 * unitPx * Math.cos(st.ang1);
    const v1y = cy - p.A1 * unitPx * Math.sin(st.ang1);
    const v2x = cx + p.A2 * unitPx * Math.cos(st.ang2);
    const v2y = cy - p.A2 * unitPx * Math.sin(st.ang2);
    const rx = cx + st.A * unitPx * Math.cos(st.angRes);
    const ry = cy - st.A * unitPx * Math.sin(st.angRes);

    // Parallelogram dashed completion
    if (layers.showGuides !== false) {
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1.1 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath();
      ctx.moveTo(v1x, v1y); ctx.lineTo(rx, ry);
      ctx.moveTo(v2x, v2y); ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    Rend.drawVectorArrow(ctx, cx, cy, v1x, v1y, { color: th.primary, lineWidth: 2.3, sc, label: 'A₁', halo: th.halo });
    Rend.drawVectorArrow(ctx, cx, cy, v2x, v2y, { color: th.secondary, lineWidth: 2.3, sc, label: 'A₂', halo: th.halo });
    if (st.A > 0.05) {
      Rend.drawVectorArrow(ctx, cx, cy, rx, ry, { color: th.accent, lineWidth: 2.9, sc, label: 'A', halo: th.halo });
    }
    Rend.drawDragHandle(ctx, v1x, v1y, '', th.primary, th, sc * 0.85);
    Rend.drawDragHandle(ctx, v2x, v2y, '', th.secondary, th, sc * 0.85);
    obj._h1 = { x: v1x, y: v1y, cx, cy, unitPx };
    obj._h2 = { x: v2x, y: v2y, cx, cy, unitPx };
    ctx.restore();

    // Right: x1(t), x2(t), and resultant x(t) = x1 + x2
    if (layers.showGraph !== false) {
      const plotBox = { x: cx + Rpx + 34 * sc, y: 48 * sc, w: w - (cx + Rpx + 50 * sc), h: Rpx * 2 + 28 * sc };
      const tSpan = p.T * 2;
      const pts1 = [], pts2 = [], ptsR = [];
      const N = 150;
      for (let i = 0; i <= N; i++) {
        const ti = (tSpan * i) / N;
        const s = Solver.evalSuperposition(p.A1, p1, p.A2, p2, omega, ti);
        pts1.push({ x: ti, y: s.x1 });
        pts2.push({ x: ti, y: s.x2 });
        ptsR.push({ x: ti, y: s.x });
      }
      const bound = Math.max(st.A, p.A1, p.A2, 1) * 1.18;
      Rend.drawPlot(ctx, plotBox, [
        { points: pts1, color: th.primary, lineWidth: 1.6, dashed: true },
        { points: pts2, color: th.secondary, lineWidth: 1.6, dashed: true },
        { points: ptsR, color: th.accent, lineWidth: 2.6 }
      ], {
        theme: th, sc,
        title: 'x₁(t) (xanh đứt), x₂(t) (cam đứt) & Tổng hợp x = x₁ + x₂ (vàng liền)',
        xMin: 0, xMax: tSpan, yMin: -bound, yMax: bound, xLabel: 't (s)',
        cursorX: t % tSpan, dots: [{ x: t % tSpan, y: st.x, color: th.accent, r: 4.8 }]
      });
    }

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 60 * sc, w - 32 * sc, [
        { text: `${st.phaseLabel}  |  A = √(A₁² + A₂² + 2A₁A₂cosΔφ) = ${Core.fmtVi(st.A, 2)} cm  |  φ = ${Core.fmtPiAngle(st.phi)}`, color: th.accent, bold: true },
        { text: `A₁ = ${Core.fmtVi(p.A1, 1)} cm (φ₁=${Core.fmtPiAngle(p1)})  |  A₂ = ${Core.fmtVi(p.A2, 1)} cm (φ₂=${Core.fmtPiAngle(p2)})  |  x = x₁ + x₂ = ${Core.fmtVi(st.x, 2)} cm`, color: th.text }
      ], th, sc);
    }
  }

  function getLocalHandles(obj) {
    const out = [];
    if (obj._h1) out.push({ role: 'vec1', x: obj._h1.x, y: obj._h1.y });
    if (obj._h2) out.push({ role: 'vec2', x: obj._h2.x, y: obj._h2.y });
    return out;
  }

  function dragLocalHandle(obj, role, lx, ly) {
    const h = role === 'vec1' ? obj._h1 : (role === 'vec2' ? obj._h2 : null);
    if (!h) return false;
    const dx = lx - h.cx, dy = -(ly - h.cy);
    const omega = Core.TWO_PI / obj.params.T;
    const newAng = Math.atan2(dy, dx) - omega * Core.safeNum(obj.time, 0);
    const newA = Core.clamp(Math.hypot(dx, dy) / Math.max(1e-4, h.unitPx), 0.5, 10);
    if (role === 'vec1') {
      obj.params.A1 = Number(newA.toFixed(1));
      obj.params.phi1Deg = Math.round(Core.radToDeg(Core.wrapAnglePi(newAng)));
    } else {
      obj.params.A2 = Number(newA.toFixed(1));
      obj.params.phi2Deg = Math.round(Core.radToDeg(Core.wrapAnglePi(newAng)));
    }
    return true;
  }

  const controlSchema = [
    { id: 'preset', label: 'Trường hợp đặc biệt (Cùng/Ngược/Vuông pha)', defaultBasic: true },
    { id: 'A1', label: 'Biên độ A₁ (cm)', defaultBasic: true },
    { id: 'A2', label: 'Biên độ A₂ (cm)', defaultBasic: true },
    { id: 'phi1Deg', label: 'Pha ban đầu φ₁ (°)', defaultBasic: true },
    { id: 'phi2Deg', label: 'Pha ban đầu φ₂ (°)', defaultBasic: true },
    { id: 'T', label: 'Chu kì chung T (s)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('preset')) {
      body.appendChild(ui.createSelectChips('Trường hợp pha', Object.keys(PRESETS).map((k) => ({ key: k, label: PRESETS[k].label })), p.preset, (k) => {
        commit(); Object.assign(p, PRESETS[k], { preset: k }); helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }
    if (visibleIds.has('A1')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ A₁', min: 0.5, max: 10, step: 0.5, value: p.A1, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.A1 = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('A2')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ A₂', min: 0.5, max: 10, step: 0.5, value: p.A2, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.A2 = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('phi1Deg')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Pha φ₁', min: -180, max: 180, step: 15, value: p.phi1Deg,
        fmt: (v) => `${v}° (${Core.fmtPiAngle(Core.degToRad(v))})`,
        onCommit: commit, onChange: (v) => { obj.params.phi1Deg = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('phi2Deg')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Pha φ₂', min: -180, max: 180, step: 15, value: p.phi2Deg,
        fmt: (v) => `${v}° (${Core.fmtPiAngle(Core.degToRad(v))})`,
        onCommit: commit, onChange: (v) => { obj.params.phi2Deg = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('T')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Chu kì T', min: 0.5, max: 6, step: 0.1, value: p.T, unit: 's',
        onCommit: commit, onChange: (v) => { obj.params.T = v; obj.tMax = v * 2; helpers.redraw(); }
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '🔀 OSC07: Tổng hợp 2 dao động điều hòa',
    minW: 500, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
