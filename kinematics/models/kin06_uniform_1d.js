/**
 * NKPdf Kinematics Model KIN06 — Chuyển động thẳng đều (1 xe) (Bài 7 — SGK VL10 KNTT)
 * 9 textbook forms + strictly separated x(t), d(t), s(t), v(t) curves + direct drag of 2 points
 * on the x-t graph to reverse-solve v = (x2 - x1)/(t2 - t1) and x0 = x1 - v*t1!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsMotion) || (typeof require === 'function' ? require('../motion_solver.js') : null),
    (root && root.NKKinematicsGraph) || (typeof require === 'function' ? require('../graph_engine.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinCompVehicle) || (typeof require === 'function' ? require('../components/vehicle.js') : null),
    (root && root.NKMeasCompCoordAxes) || (typeof require === 'function' ? require('../../measurement/components/coord_axes.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../../measurement/transform.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin06_uniform_1d = api;
    root.NKKinematicsModels.vl10_kin_06 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Motion, Graph, TimeCtrl, Rnd, Vehicle, CoordAxes, Transform) {
  'use strict';

  function makePreset(presetId) {
    const map = {
      from_origin: {
        preset: 'from_origin', graphType: 'xt', tMax: 10, x0: 0, v: 10, t0: 0,
        stages: [{ type: 'uniform', duration: 10, v: 10, a: 0 }],
        dragPt1: { t: 2, x: 20 }, dragPt2: { t: 8, x: 80 }
      },
      nonzero_origin: {
        preset: 'nonzero_origin', graphType: 'xt', tMax: 10, x0: 25, v: 8, t0: 0,
        stages: [{ type: 'uniform', duration: 10, v: 8, a: 0 }],
        dragPt1: { t: 2, x: 41 }, dragPt2: { t: 8, x: 89 }
      },
      positive_dir: {
        preset: 'positive_dir', graphType: 'xt', tMax: 10, x0: -20, v: 12, t0: 0,
        stages: [{ type: 'uniform', duration: 10, v: 12, a: 0 }],
        dragPt1: { t: 2, x: 4 }, dragPt2: { t: 8, x: 76 }
      },
      negative_dir: {
        preset: 'negative_dir', graphType: 'xds', tMax: 10, x0: 80, v: -10, t0: 0,
        stages: [{ type: 'uniform', duration: 10, v: -10, a: 0 }],
        dragPt1: { t: 2, x: 60 }, dragPt2: { t: 8, x: 0 }
      },
      delayed_start: {
        preset: 'delayed_start', graphType: 'xt', tMax: 10, x0: 15, v: 10, t0: 3,
        stages: [{ type: 'uniform', duration: 7, v: 10, a: 0 }],
        dragPt1: { t: 4, x: 25 }, dragPt2: { t: 9, x: 75 }
      },
      with_rest: {
        preset: 'with_rest', graphType: 'xt', tMax: 10, x0: 0, v: 12, t0: 0,
        stages: [
          { type: 'uniform', duration: 4, v: 12, a: 0 },
          { type: 'rest', duration: 3, v: 0, a: 0 },
          { type: 'uniform', duration: 3, v: 16, a: 0 }
        ],
        dragPt1: { t: 2, x: 24 }, dragPt2: { t: 8, x: 64 }
      },
      multi_stage: {
        preset: 'multi_stage', graphType: 'vt', tMax: 12, x0: 10, v: 8, t0: 0,
        stages: [
          { type: 'uniform', duration: 4, v: 8, a: 0 },
          { type: 'uniform', duration: 4, v: 15, a: 0 },
          { type: 'uniform', duration: 4, v: 5, a: 0 }
        ],
        dragPt1: { t: 2, x: 26 }, dragPt2: { t: 6, x: 72 }
      },
      go_and_return: {
        preset: 'go_and_return', graphType: 'xds', tMax: 10, x0: 10, v: 12, t0: 0,
        stages: [
          { type: 'uniform', duration: 5, v: 12, a: 0 },
          { type: 'uniform', duration: 5, v: -10, a: 0 }
        ],
        dragPt1: { t: 2, x: 34 }, dragPt2: { t: 8, x: 40 }
      },
      graph_drag: {
        preset: 'graph_drag', graphType: 'xt', tMax: 10, x0: 10, v: 10, t0: 0,
        stages: [{ type: 'uniform', duration: 10, v: 10, a: 0 }],
        dragPt1: { t: 2, x: 30 }, dragPt2: { t: 8, x: 90 }
      }
    };
    return map[presetId] || map.go_and_return;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '9 dạng Chuyển động thẳng đều', defaultBasic: true },
    { id: 'graph_type', label: 'Chọn đồ thị (x-t / d-t / s-t / v-t / So sánh x-d-s)', defaultBasic: true },
    { id: 'kin_params', label: 'Tọa độ đầu x₀, Vận tốc v, Thời điểm t₀, Thời gian T', defaultBasic: true }
  ];

  function isMultiStagePreset(preset) {
    return preset === 'with_rest' || preset === 'multi_stage' || preset === 'go_and_return';
  }

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'go_and_return');
    const p = { ...base, ...(raw || {}) };
    p.tMax = Core.clamp(Core.safeNum(p.tMax, 10), 2, 60);
    p.x0 = Core.clamp(Core.safeNum(p.x0, base.x0), -200, 200);
    p.v = Core.clamp(Core.safeNum(p.v, base.v), -50, 50);
    p.t0 = Core.clamp(Core.safeNum(p.t0, base.t0), 0, p.tMax - 1);
    if (!['xt', 'dt', 'st', 'vt', 'xds'].includes(p.graphType)) p.graphType = 'xt';
    if (!isMultiStagePreset(p.preset)) {
      if (p.preset === 'graph_drag' && p.dragPt1 && p.dragPt2) {
        const t1 = Core.clamp(Core.safeNum(p.dragPt1.t, 2), 0, p.tMax - 0.5);
        const t2 = Core.clamp(Core.safeNum(p.dragPt2.t, 8), t1 + 0.5, p.tMax);
        const x1 = Core.clamp(Core.safeNum(p.dragPt1.x, 30), -200, 200);
        const x2 = Core.clamp(Core.safeNum(p.dragPt2.x, 90), -200, 200);
        p.dragPt1 = { t: t1, x: x1 };
        p.dragPt2 = { t: t2, x: x2 };
        p.v = (x2 - x1) / (t2 - t1);
        p.x0 = x1 - p.v * t1;
        p.t0 = 0;
      }
      p.stages = [{ type: 'uniform', duration: Math.max(1, p.tMax - p.t0), v: p.v, a: 0 }];
    } else if (!Array.isArray(p.stages) || p.stages.length === 0) {
      p.stages = base.stages;
    }
    return p;
  }

  function solveUniform1D(objOrParams, tEval) {
    const p = validateParams(objOrParams && objOrParams.params ? objOrParams.params : objOrParams);
    const compiled = Motion.compileActor({
      id: 'carA', label: 'Xe', x0: p.x0, v0: p.v, t0: p.t0,
      zeroVelPolicy: 'reverse',
      stages: p.stages
    }, p.tMax);
    const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, p.tMax);
    const state = Motion.evaluateActor(compiled, t);
    const series = Motion.sampleSeries(compiled, p.tMax, 120);
    return { p, compiled, state, series, t };
  }

  function getEvents(obj) {
    const { compiled } = solveUniform1D(obj, 0);
    const out = [];
    for (let i = 1; i < compiled.segs.length; i++) {
      const sg = compiled.segs[i];
      if (sg.t0 > 1e-6 && sg.t0 < compiled.horizon - 1e-6) {
        out.push({ t: sg.t0, label: `Đổi giai đoạn (${Core.fmt(sg.t0, 1)} s)` });
      }
    }
    return out;
  }

  function createDefaultState(cx, cy, style) {
    const w = 640, h = 420;
    const p = validateParams({ preset: 'go_and_return' });
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin06_uniform_1d',
      shapeId: 'vl10_kin_06',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 450, minH: 310, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: p.tMax, isRunning: false, playSpeed: 1, pauseAtEvents: true,
      colorScheme: (style && style.colorScheme) || 'auto',
      layers: { showAxis: true, showPath: true, showVectors: true, showGraph: false, showStrobe: false, showTable: false, showFormula: true, showEvents: true, showResults: true },
      params: p
    };
  }

  function step(obj, dt) {
    const p = validateParams(obj.params);
    obj.tMax = p.tMax;
    return TimeCtrl.stepObject(obj, dt, getEvents(obj)).stillRunning;
  }

  function draw(ctx, obj, th) {
    const { p, state, series, t } = solveUniform1D(obj, obj.time || 0);
    obj.tMax = p.tMax;
    const w = obj.w || 640, h = obj.h || 420;
    const sc = Core.clamp(Math.min(w / 640, h / 420), 0.72, 1.55);
    const layers = obj.layers || {};
    const hideAns = obj.teachMode === 'construct' || layers.showResults === false;
    const showGraph = layers.showGraph !== false;

    Rnd.drawFrame(ctx, w, h, 'KIN06 · CHUYỂN ĐỘNG THẲNG ĐỀU (1 XE — 9 DẠNG)', th, sc, `t = ${Core.fmt(t, 2)} s`);

    const pad = 18 * sc;
    const axisY = showGraph ? 108 * sc : h * 0.44;
    const xs = series.x.map((q) => q.val);
    const minX = Math.min(0, ...xs) - 10;
    const maxX = Math.max(20, ...xs) + 10;

    // 1D Coordinate Axis Ox + Vehicle
    const axMap = Rnd.drawAxis1D(ctx, pad + 18 * sc, w - pad - 44 * sc, axisY, minX, maxX, { sc, theme: th, axisLabel: 'x (m)' });
    const xStartPx = axMap.valToPx(p.x0);
    const xCurPx = axMap.valToPx(state.x);

    // Start marker x0
    ctx.save();
    ctx.fillStyle = th.muted;
    ctx.beginPath(); ctx.arc(xStartPx, axisY, 3.8 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(`x₀=${Core.fmt(p.x0, 0)}`, xStartPx, axisY - 36 * sc);
    ctx.restore();

    // Displacement arrow from x0 to x(t)
    if (layers.showPath !== false && Math.abs(xCurPx - xStartPx) > 4 * sc) {
      Rnd.drawVectorArrow(ctx, xStartPx, axisY - 12 * sc, xCurPx, axisY - 12 * sc, {
        color: th.disp, sc, lineWidth: 2.2, label: hideAns ? 'd' : `d=${Core.fmt(state.d, 1)}m`, labelAtMid: true, labelDy: -10, halo: th.halo
      });
    }

    // Strobe dots
    if (layers.showStrobe) {
      ctx.save();
      ctx.fillStyle = th.actorA;
      for (let ts = 0; ts <= t + 1e-6; ts += Math.max(0.5, p.tMax / 10)) {
        const st = solveUniform1D(p, ts).state;
        ctx.beginPath(); ctx.arc(axMap.valToPx(st.x), axisY, 3 * sc, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Car
    Vehicle.drawCar(ctx, xCurPx, axisY - 2 * sc, {
      sc: sc * 0.95, fill: th.actorA, facing: state.v < -1e-6 ? -1 : 1, distM: state.s
    });
    if (layers.showVectors !== false && Math.abs(state.v) > 0.05) {
      const vLen = Core.clamp(Math.abs(state.v) * 3.2, 22, 68) * sc * Math.sign(state.v);
      Rnd.drawVectorArrow(ctx, xCurPx, axisY - 28 * sc, xCurPx + vLen, axisY - 28 * sc, {
        color: th.vel, sc, lineWidth: 2.3, label: hideAns ? 'v' : `v=${Core.fmt(state.v, 1)}`, halo: th.halo
      });
    }

    // Graph area (strictly separated x, d, s, v!)
    obj._graphVp = null;
    if (showGraph) {
      const gBox = { x: pad, y: axisY + 26 * sc, w: w - pad * 2, h: h - axisY - 98 * sc };
      let seriesList = [];
      let yLabel = 'x (m)';
      const markers = [];
      if (p.graphType === 'xt') {
        seriesList = [{ points: series.x, color: th.actorA, label: 'x(t) — Tọa độ' }];
        yLabel = 'x (m)';
        if (p.preset === 'graph_drag') {
          markers.push({ t: p.dragPt1.t, val: p.dragPt1.x, color: '#FACC15', label: `P₁(${Core.fmt(p.dragPt1.t, 1)}; ${Core.fmt(p.dragPt1.x, 0)})`, dashedDrop: true });
          markers.push({ t: p.dragPt2.t, val: p.dragPt2.x, color: '#FB923C', label: `P₂(${Core.fmt(p.dragPt2.t, 1)}; ${Core.fmt(p.dragPt2.x, 0)})`, dashedDrop: true });
        }
      } else if (p.graphType === 'dt') {
        seriesList = [{ points: series.d, color: th.disp, label: 'd(t) — Độ dịch chuyển' }];
        yLabel = 'd (m)';
      } else if (p.graphType === 'st') {
        seriesList = [{ points: series.s, color: '#22C55E', label: 's(t) — Quãng đường (không giảm)' }];
        yLabel = 's (m)';
      } else if (p.graphType === 'vt') {
        seriesList = [{ points: series.v, color: '#FB923C', label: 'v(t) — Vận tốc' }];
        yLabel = 'v (m/s)';
      } else {
        seriesList = [
          { points: series.x, color: th.actorA, label: 'x(t)' },
          { points: series.d, color: th.disp, label: 'd(t)', dashed: true },
          { points: series.s, color: '#22C55E', label: 's(t)' }
        ];
        yLabel = 'x, d, s (m)';
      }
      const vp = Graph.drawKinematicGraph(ctx, gBox, seriesList, {
        sc, theme: th, xMin: 0, xMax: p.tMax, xLabel: 't (s)', yLabel, cursorT: t, markers
      });
      obj._graphVp = vp;
    }

    // Bottom readout
    const lines = [];
    if (hideAns) {
      lines.push(`Chế độ Dựng hình — Đáp số tọa độ x, d, s đang ẩn. Bật ▶ Mô phỏng hoặc 🎓 Giảng giải để đối chiếu.`);
    } else {
      const eq = !isMultiStagePreset(p.preset)
        ? `PT: x(t) = ${Core.fmt(p.x0, 1)} ${p.v >= 0 ? '+' : '−'} ${Core.fmt(Math.abs(p.v), 2)}·${p.t0 > 0 ? `(t − ${Core.fmt(p.t0, 1)})` : 't'} (m)`
        : `Chuyển động nhiều chặng (${p.stages.length} giai đoạn) | x₀ = ${Core.fmt(p.x0, 1)} m`;
      lines.push(`${eq} | Tại t = ${Core.fmt(t, 2)} s: v = ${Core.fmt(state.v, 2)} m/s`);
      lines.push(`x(t) = ${Core.fmt(state.x, 2)} m | Độ dịch chuyển d(t) = ${Core.fmt(state.d, 2)} m | Quãng đường s(t) = ${Core.fmt(state.s, 2)} m`);
    }
    Rnd.drawReadout(ctx, pad, h - 64 * sc, w - pad * 2, lines, th, sc);
  }

  function hitTestControl(obj, wx, wy) {
    const p = validateParams(obj.params);
    if (p.preset !== 'graph_drag' || !obj._graphVp || !Transform) return null;
    const local = Transform.worldToLocal(obj, wx, wy);
    const p1 = obj._graphVp.dataToPx(p.dragPt1.t, p.dragPt1.x);
    if (Math.hypot(local.x - p1.x, local.y - p1.y) <= 18) return { kind: 'kin_handle', id: 'pt1' };
    const p2 = obj._graphVp.dataToPx(p.dragPt2.t, p.dragPt2.x);
    if (Math.hypot(local.x - p2.x, local.y - p2.y) <= 18) return { kind: 'kin_handle', id: 'pt2' };
    return null;
  }

  function dragControl(obj, handle, wx, wy) {
    if (!handle || !obj._graphVp || !Transform) return false;
    const p = validateParams(obj.params);
    const local = Transform.worldToLocal(obj, wx, wy);
    const d = obj._graphVp.pxToData(local.x, local.y);
    const nt = Math.round(d.x * 2) / 2;
    const nx = Math.round(d.y);
    if (handle.id === 'pt1') {
      p.dragPt1 = { t: Core.clamp(nt, 0, p.dragPt2.t - 0.5), x: Core.clamp(nx, -180, 180) };
    } else if (handle.id === 'pt2') {
      p.dragPt2 = { t: Core.clamp(nt, p.dragPt1.t + 0.5, p.tMax), x: Core.clamp(nx, -180, 180) };
    } else return false;
    Core.syncParamsInPlace(obj, validateParams, p);
    return true;
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn dạng bài (9 dạng):', [
        { key: 'go_and_return', label: '1. Đi rồi quay về (phân biệt x, d, s)' },
        { key: 'from_origin', label: '2. Xuất phát từ gốc O (x₀ = 0)' },
        { key: 'nonzero_origin', label: '3. Xuất phát ngoài gốc O (x₀ ≠ 0)' },
        { key: 'positive_dir', label: '4. Chuyển động theo chiều dương (v > 0)' },
        { key: 'negative_dir', label: '5. Chuyển động theo chiều âm (v < 0)' },
        { key: 'delayed_start', label: '6. Xuất phát muộn sau gốc thời gian (t₀ > 0)' },
        { key: 'with_rest', label: '7. Có thời gian dừng nghỉ giữa chặng' },
        { key: 'multi_stage', label: '8. Nhiều giai đoạn thẳng đều khác v' },
        { key: 'graph_drag', label: '9. Kéo 2 điểm trên đồ thị x–t suy ra PT' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (isVisible('graph_type')) {
      container.appendChild(P.createSelectChips('📈 Đồ thị hiển thị:', [
        { key: 'xt', label: 'x – t' },
        { key: 'dt', label: 'd – t' },
        { key: 'st', label: 's – t' },
        { key: 'vt', label: 'v – t' },
        { key: 'xds', label: 'So sánh x,d,s' }
      ], p.graphType, (gt) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { graphType: gt });
        helpers.redraw(); helpers.rerenderPanel();
      }, 3));
    }

    if (isVisible('kin_params')) {
      container.appendChild(P.createTouchSlider({
        label: 'Tọa độ ban đầu x₀', value: p.x0, min: -100, max: 120, step: 5, unit: 'm',
        onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { x0: v }); helpers.redraw(); }
      }));
      if (!isMultiStagePreset(p.preset) && p.preset !== 'graph_drag') {
        container.appendChild(P.createTouchSlider({
          label: 'Vận tốc v', value: p.v, min: -30, max: 30, step: 1, unit: 'm/s',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { v }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Thời điểm xuất phát t₀', value: p.t0, min: 0, max: Math.max(1, p.tMax - 1), step: 0.5, unit: 's',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { t0: v }); helpers.redraw(); }
        }));
      }
      container.appendChild(P.createTouchSlider({
        label: 'Tổng thời gian T', value: p.tMax, min: 4, max: 30, step: 1, unit: 's',
        onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { tMax: v }); helpers.redraw(); }
      }));
    }
  }

  return {
    id: 'kin06_uniform_1d',
    shapeId: 'vl10_kin_06',
    title: '🚗 Chuyển động thẳng đều (KIN06)',
    minW: 450, minH: 310, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, solveUniform1D, getEvents,
    createDefaultState, step, draw, hitTestControl, dragControl, renderControls
  };
});
