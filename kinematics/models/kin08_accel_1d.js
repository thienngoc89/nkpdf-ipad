/**
 * NKPdf Kinematics Model KIN08 — Chuyển động thẳng biến đổi đều (1 vật) (Bài 8 & 9 — SGK VL10 KNTT)
 * Full 19 textbook forms (Basic 1–8 + Advanced 9–19):
 *   Basic:    ndd_rest, ndd_v0, cdd_stop (TK-06), cdd_reverse (TK-07), neg_dir, pass_origin, multi_stage, zero_acc (TB-02)
 *   Advanced: first_n, nth_sec, last_n, last_sec_stop, consec_diff (Δs=|a|), ratio_135, equal_dist_t,
 *             contains_rev, find_v_at_x, find_t_at_x, pass_x_twice
 * Key Pedagogical Safeguards:
 *   - Explicit 2-button switch at top of Basic tab: 🛑 Phanh dừng (zeroVelPolicy='stop') vs ↩ Đổi chiều ('reverse').
 *   - Highlights investigated interval on BOTH road axis Ox AND corresponding shaded area under v-t graph!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsMotion) || (typeof require === 'function' ? require('../motion_solver.js') : null),
    (root && root.NKKinematicsEvents) || (typeof require === 'function' ? require('../event_solver.js') : null),
    (root && root.NKKinematicsGraph) || (typeof require === 'function' ? require('../graph_engine.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinCompVehicle) || (typeof require === 'function' ? require('../components/vehicle.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin08_accel_1d = api;
    root.NKKinematicsModels.vl10_kin_08 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Motion, Events, Graph, TimeCtrl, Rnd, Vehicle) {
  'use strict';

  function makePreset(presetId) {
    const def = { x0: 0, v0: 0, a: 2, tMax: 10, zeroVelPolicy: 'stop', graphType: 'vt', specialKind: 'none', nVal: 4, targetX: 16, segDist: 20, stages: null };
    const map = {
      ndd_rest: { ...def, preset: 'ndd_rest', v0: 0, a: 2, tMax: 8, graphType: 'vt' },
      ndd_v0: { ...def, preset: 'ndd_v0', x0: 10, v0: 4, a: 2, tMax: 8, graphType: 'xt' },
      cdd_stop: { ...def, preset: 'cdd_stop', x0: 0, v0: 20, a: -2, tMax: 12, zeroVelPolicy: 'stop', graphType: 'vt' },
      cdd_reverse: { ...def, preset: 'cdd_reverse', x0: 0, v0: 10, a: -2, tMax: 8, zeroVelPolicy: 'reverse', graphType: 'vt' },
      neg_dir: { ...def, preset: 'neg_dir', x0: 60, v0: -4, a: -2, tMax: 8, zeroVelPolicy: 'reverse', graphType: 'xt' },
      pass_origin: { ...def, preset: 'pass_origin', x0: -25, v0: 10, a: 2, tMax: 8, graphType: 'xt', targetX: 0 },
      multi_stage: {
        ...def, preset: 'multi_stage', x0: 0, v0: 0, a: 2, tMax: 12, zeroVelPolicy: 'stop', graphType: 'vt',
        stages: [
          { mode: 'const_accel', duration: 4, v0: 0, a: 3 },
          { mode: 'uniform', duration: 4, a: 0 },
          { mode: 'const_accel', duration: 4, a: -3, zeroVelPolicy: 'stop' }
        ]
      },
      zero_acc: { ...def, preset: 'zero_acc', x0: 10, v0: 8, a: 0, tMax: 10, graphType: 'vt' },
      first_n: { ...def, preset: 'first_n', x0: 0, v0: 2, a: 2, tMax: 8, specialKind: 'first_n', nVal: 4, graphType: 'vt' },
      nth_sec: { ...def, preset: 'nth_sec', x0: 0, v0: 2, a: 2, tMax: 8, specialKind: 'nth_sec', nVal: 5, graphType: 'vt' },
      last_n: { ...def, preset: 'last_n', x0: 0, v0: 0, a: 2, tMax: 8, specialKind: 'last_n', nVal: 2, graphType: 'vt' },
      last_sec_stop: { ...def, preset: 'last_sec_stop', x0: 0, v0: 20, a: -2, tMax: 10, zeroVelPolicy: 'stop', specialKind: 'last_sec', nVal: 1, graphType: 'vt' },
      consec_diff: { ...def, preset: 'consec_diff', x0: 0, v0: 3, a: 2, tMax: 8, specialKind: 'nth_sec', nVal: 4, graphType: 'vt' },
      ratio_135: { ...def, preset: 'ratio_135', x0: 0, v0: 0, a: 2, tMax: 5, specialKind: 'none', graphType: 'vt' },
      equal_dist_t: { ...def, preset: 'equal_dist_t', x0: 0, v0: 0, a: 2, tMax: 10, segDist: 16, graphType: 'xt' },
      contains_rev: { ...def, preset: 'contains_rev', x0: 0, v0: 10, a: -2, tMax: 8, zeroVelPolicy: 'reverse', specialKind: 'custom_t', nVal: 8, graphType: 'vt' },
      find_v_at_x: { ...def, preset: 'find_v_at_x', x0: 0, v0: 4, a: 2, tMax: 10, targetX: 45, graphType: 'xt' },
      find_t_at_x: { ...def, preset: 'find_t_at_x', x0: 0, v0: 2, a: 2, tMax: 10, targetX: 48, graphType: 'xt' },
      pass_x_twice: { ...def, preset: 'pass_x_twice', x0: 0, v0: 10, a: -2, tMax: 10, zeroVelPolicy: 'reverse', targetX: 16, graphType: 'xt' }
    };
    return map[presetId] || map.cdd_stop;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '19 dạng Chuyển động thẳng biến đổi đều', defaultBasic: true },
    { id: 'zero_policy', label: 'Chế độ tại v = 0 (🛑 Phanh dừng ↔ ↩ Đổi chiều)', defaultBasic: true },
    { id: 'graph_type', label: 'Loại đồ thị (v-t / x-t / a-t / s-t)', defaultBasic: true },
    { id: 'kin_params', label: 'Tọa độ x₀, Vận tốc v₀, Gia tốc a, Thời gian T', defaultBasic: true },
    { id: 'special_params', label: 'Tham số nâng cao (giây n / vị trí x_M / đoạn S)', defaultBasic: false }
  ];

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'cdd_stop');
    const p = { ...base, ...(raw || {}) };
    p.x0 = Core.clamp(Core.safeNum(p.x0, base.x0), -200, 200);
    p.v0 = Core.clamp(Core.safeNum(p.v0, base.v0), -60, 60);
    p.a = Core.clamp(Core.safeNum(p.a, base.a), -20, 20);
    p.tMax = Core.clamp(Core.safeNum(p.tMax, base.tMax), 2, 40);
    p.zeroVelPolicy = p.zeroVelPolicy === 'reverse' ? 'reverse' : 'stop';
    if (!['vt', 'xt', 'at', 'st'].includes(p.graphType)) p.graphType = 'vt';
    p.nVal = Core.clamp(Core.safeNum(p.nVal, base.nVal), 1, Math.max(1, p.tMax));
    p.targetX = Core.clamp(Core.safeNum(p.targetX, base.targetX), -200, 300);
    p.segDist = Core.clamp(Core.safeNum(p.segDist, base.segDist), 2, 100);
    if (p.preset !== 'multi_stage') p.stages = null;
    return p;
  }

  function solveAccel1D(objOrParams, tEval) {
    const p = validateParams(objOrParams && objOrParams.params ? objOrParams.params : objOrParams);
    const stages = p.preset === 'multi_stage' && Array.isArray(p.stages)
      ? p.stages
      : [{ mode: Math.abs(p.a) > 1e-9 ? 'const_accel' : 'uniform', duration: p.tMax, v0: p.v0, a: p.a, zeroVelPolicy: p.zeroVelPolicy }];
    const compiled = Motion.compileActor({
      id: 'carA', x0: p.x0, v0: p.v0, tStart: 0, zeroVelPolicy: p.zeroVelPolicy, stages
    }, p.tMax);
    const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, p.tMax);
    const state = Motion.evaluateActor(compiled, t);
    const series = Motion.sampleSeries(compiled, p.tMax, 120);

    // Special interval analysis (nth sec, last sec, first n, last n, custom)
    let special = null;
    if (p.specialKind && p.specialKind !== 'none') {
      special = Motion.solveSpecialInterval(compiled, {
        kind: p.specialKind, n: p.nVal, t1: 0, t2: p.tMax, tEnd: p.tMax
      });
    }

    // Consecutive seconds difference Δs = s_n - s_{n-1}
    let consecDiff = null;
    if (p.preset === 'consec_diff') {
      const k = Math.max(2, Math.round(p.nVal));
      const sk = Motion.solveSpecialInterval(compiled, { kind: 'nth_sec', n: k, tEnd: p.tMax });
      const skm1 = Motion.solveSpecialInterval(compiled, { kind: 'nth_sec', n: k - 1, tEnd: p.tMax });
      consecDiff = { k, sk: sk.deltaS, skm1: skm1.deltaS, diff: sk.deltaS - skm1.deltaS };
    }

    // Ratio 1:3:5:7:9 (from v0=0)
    let ratios = null;
    if (p.preset === 'ratio_135') {
      ratios = [1, 2, 3, 4].map((k) => Motion.solveSpecialInterval(compiled, { kind: 'nth_sec', n: k, tEnd: p.tMax }).deltaS);
    }

    // Equal-distance segment times (v0=0, a>0): t_k = sqrt(2*k*S/a)
    let equalDistTimes = null;
    if (p.preset === 'equal_dist_t' && p.a > 1e-6) {
      const s1 = p.segDist;
      const t1 = Math.sqrt(2 * s1 / p.a);
      const t2 = Math.sqrt(4 * s1 / p.a);
      const t3 = Math.sqrt(6 * s1 / p.a);
      equalDistTimes = { s1, dt1: t1, dt2: t2 - t1, dt3: t3 - t2, t1, t2, t3 };
    }

    // Exact crossings of targetX (pass_origin, find_v_at_x, find_t_at_x, pass_x_twice)
    const crossings = Events.findPositionCrossings(compiled, p.targetX, p.tMax);

    return {
      p, compiled, state, series, t, special, consecDiff, ratios, equalDistTimes, crossings,
      tStop: compiled.stopTimes.length > 0 ? compiled.stopTimes[0] : null,
      tReverse: compiled.reversalTimes.length > 0 ? compiled.reversalTimes[0] : null
    };
  }

  function getEvents(obj) {
    const sol = solveAccel1D(obj, 0);
    const out = [];
    if (sol.tStop != null) out.push({ t: sol.tStop, label: `Xe dừng hẳn (v=0 tại ${Core.fmt(sol.tStop, 2)} s)` });
    if (sol.tReverse != null) out.push({ t: sol.tReverse, label: `Đổi chiều (v=0 tại ${Core.fmt(sol.tReverse, 2)} s)` });
    if (['pass_x_twice', 'find_t_at_x', 'find_v_at_x', 'pass_origin'].includes(sol.p.preset)) {
      sol.crossings.forEach((c, idx) => out.push({ t: c.t, label: `Qua x=${Core.fmt(sol.p.targetX, 0)} lần ${idx + 1} (${Core.fmt(c.t, 2)} s)` }));
    }
    return out;
  }

  function createDefaultState(cx, cy, style) {
    const w = 660, h = 430;
    const p = validateParams({ preset: 'cdd_stop' });
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin08_accel_1d',
      shapeId: 'vl10_kin_08',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 460, minH: 320, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: p.tMax, isRunning: false, playSpeed: 1, pauseAtEvents: true,
      colorScheme: (style && style.colorScheme) || 'auto',
      layers: { showAxis: true, showPath: true, showVectors: true, showGraph: false, showStrobe: true, showTable: false, showFormula: true, showEvents: true, showResults: true },
      params: p
    };
  }

  function step(obj, dt) {
    const p = validateParams(obj.params);
    obj.tMax = p.tMax;
    return TimeCtrl.stepObject(obj, dt, getEvents(obj)).stillRunning;
  }

  function draw(ctx, obj, th) {
    const sol = solveAccel1D(obj, obj.time || 0);
    const { p, state, series, t, special } = sol;
    obj.tMax = p.tMax;
    const w = obj.w || 660, h = obj.h || 430;
    const sc = Core.clamp(Math.min(w / 660, h / 430), 0.72, 1.55);
    const layers = obj.layers || {};
    const hideAns = obj.teachMode === 'construct' || layers.showResults === false;
    const showGraph = layers.showGraph !== false;

    const modeBadge = p.zeroVelPolicy === 'stop' ? '🛑 Phanh dừng' : '↩ Đổi chiều';
    Rnd.drawFrame(ctx, w, h, 'KIN08 · CHUYỂN ĐỘNG THẲNG BIẾN ĐỔI ĐỀU (19 DẠNG)', th, sc, `${modeBadge} · t=${Core.fmt(t, 2)}s`);

    const pad = 18 * sc;
    const axisY = showGraph ? 112 * sc : h * 0.44;
    const xs = series.x.map((q) => q.val);
    const minX = Math.min(0, p.targetX, ...xs) - 10;
    const maxX = Math.max(25, p.targetX, ...xs) + 10;

    const axMap = Rnd.drawAxis1D(ctx, pad + 18 * sc, w - pad - 44 * sc, axisY, minX, maxX, { sc, theme: th, axisLabel: 'x (m)' });

    // Highlight special interval segment directly on the road!
    if (special && !hideAns) {
      const pxA = axMap.valToPx(special.xA), pxB = axMap.valToPx(special.xB);
      ctx.save();
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 6 * sc; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pxA, axisY); ctx.lineTo(pxB, axisY); ctx.stroke();
      ctx.fillStyle = '#FACC15'; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(`Δs = ${Core.fmt(special.deltaS, 2)} m`, (pxA + pxB) * 0.5, axisY - 38 * sc);
      ctx.restore();
    }

    // Target X marker for position-crossing presets
    if (['pass_x_twice', 'find_t_at_x', 'find_v_at_x', 'pass_origin'].includes(p.preset)) {
      const txPx = axMap.valToPx(p.targetX);
      ctx.save();
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(txPx, axisY - 40 * sc); ctx.lineTo(txPx, axisY + 8 * sc); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#EF4444'; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(`M(x=${Core.fmt(p.targetX, 0)})`, txPx, axisY - 43 * sc);
      ctx.restore();
    }

    // Strobe snapshots every 1s showing increasing/decreasing spacing!
    if (layers.showStrobe) {
      ctx.save();
      const dtStrobe = p.tMax <= 12 ? 1 : 2;
      for (let ts = 0; ts <= Math.min(p.tMax, t + 1e-6); ts += dtStrobe) {
        const st = Motion.evaluateActor(sol.compiled, ts);
        ctx.fillStyle = th.actorA;
        ctx.beginPath(); ctx.arc(axMap.valToPx(st.x), axisY, 3.2 * sc, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Car + Velocity (yellow) & Acceleration (orange-red) vectors
    const xCurPx = axMap.valToPx(state.x);
    Vehicle.drawCar(ctx, xCurPx, axisY - 2 * sc, {
      sc: sc * 0.92, fill: th.actorA, facing: state.v < -1e-6 ? -1 : 1, distM: state.s
    });
    if (layers.showVectors !== false) {
      if (Math.abs(state.v) > 0.08) {
        const vl = Core.clamp(Math.abs(state.v) * 2.6, 20, 66) * sc * Math.sign(state.v);
        Rnd.drawVectorArrow(ctx, xCurPx, axisY - 27 * sc, xCurPx + vl, axisY - 27 * sc, {
          color: th.vel, sc, lineWidth: 2.3, label: hideAns ? 'v' : `v=${Core.fmt(state.v, 1)}`, halo: th.halo
        });
      }
      if (Math.abs(state.a) > 0.05) {
        const al = Core.clamp(Math.abs(state.a) * 10, 20, 56) * sc * Math.sign(state.a);
        Rnd.drawVectorArrow(ctx, xCurPx, axisY - 40 * sc, xCurPx + al, axisY - 40 * sc, {
          color: th.acc, sc, lineWidth: 2.1, label: hideAns ? 'a' : `a=${Core.fmt(state.a, 1)}`, halo: th.halo
        });
      }
    }

    // Synchronized Graph (v-t with signed area shading / x-t / a-t / s-t)
    if (showGraph) {
      const gBox = { x: pad, y: axisY + 28 * sc, w: w - pad * 2, h: h - axisY - 102 * sc };
      let seriesList = [], yLabel = 'v (m/s)', posPolys = null, negPolys = null, highlightInterval = null;
      const markers = [];

      if (p.graphType === 'vt') {
        seriesList = [{ points: series.v, color: th.actorA, label: 'v(t)' }];
        yLabel = 'v (m/s)';
        if (special) {
          highlightInterval = { ta: special.ta, tb: special.tb };
        } else {
          // Shade signed area under v-t from 0 to current t (or full tMax if t=0)
          const tEndShade = t > 0.05 ? t : p.tMax;
          const knots = series.v.filter((q) => q.t <= tEndShade + 1e-6).map((q) => ({ t: q.t, v: q.val }));
          const lastV = Motion.evaluateActor(sol.compiled, tEndShade).v;
          if (!knots.length || Math.abs(knots[knots.length - 1].t - tEndShade) > 1e-4) knots.push({ t: tEndShade, v: lastV });
          const area = Graph.analyzeVTPolyline(knots);
          posPolys = area.posPolys;
          negPolys = area.negPolys;
        }
        if (sol.tStop != null && !hideAns) markers.push({ t: sol.tStop, val: 0, color: '#EF4444', label: `Dừng (${Core.fmt(sol.tStop, 1)}s)` });
        if (sol.tReverse != null && !hideAns) markers.push({ t: sol.tReverse, val: 0, color: '#FACC15', label: `Đổi chiều (${Core.fmt(sol.tReverse, 1)}s)` });
      } else if (p.graphType === 'xt') {
        seriesList = [{ points: series.x, color: th.actorA, label: 'x(t) — Parabol' }];
        yLabel = 'x (m)';
        if (!hideAns && ['pass_x_twice', 'find_t_at_x', 'find_v_at_x', 'pass_origin'].includes(p.preset)) {
          sol.crossings.forEach((c, idx) => markers.push({ t: c.t, val: c.x, color: '#FACC15', label: `t${idx + 1}=${Core.fmt(c.t, 2)}s` }));
        }
      } else if (p.graphType === 'at') {
        seriesList = [{ points: series.a, color: th.acc, label: 'a(t)' }];
        yLabel = 'a (m/s²)';
      } else {
        seriesList = [
          { points: series.s, color: '#22C55E', label: 's(t) — Quãng đường' },
          { points: series.d, color: th.disp, label: 'd(t) — Độ dịch chuyển', dashed: true }
        ];
        yLabel = 's, d (m)';
      }

      Graph.drawKinematicGraph(ctx, gBox, seriesList, {
        sc, theme: th, xMin: 0, xMax: p.tMax, xLabel: 't (s)', yLabel, cursorT: t,
        posPolys, negPolys, highlightInterval, markers
      });
    }

    // Bottom readout
    const lines = [];
    if (hideAns) {
      lines.push(`x₀=${Core.fmt(p.x0, 0)} m | v₀=${Core.fmt(p.v0, 1)} m/s | a=${Core.fmt(p.a, 1)} m/s² (Đáp số đang ẩn — Chế độ Dựng hình)`);
    } else {
      lines.push(`t = ${Core.fmt(t, 2)} s | x = ${Core.fmt(state.x, 2)} m | v = ${Core.fmt(state.v, 2)} m/s | d = ${Core.fmt(state.d, 2)} m | s = ${Core.fmt(state.s, 2)} m`);
      if (sol.consecDiff) {
        lines.push(`Giây thứ ${sol.consecDiff.k}: s_${sol.consecDiff.k}=${Core.fmt(sol.consecDiff.sk, 2)} m | s_${sol.consecDiff.k - 1}=${Core.fmt(sol.consecDiff.skm1, 2)} m ⇒ Δs = ${Core.fmt(sol.consecDiff.diff, 2)} m = |a|·1²`);
      } else if (sol.ratios) {
        lines.push(`Quãng đường các giây 1, 2, 3, 4 (v₀=0): ${sol.ratios.map((v) => Core.fmt(v, 1)).join(' : ')} m  (Tỉ lệ chuẩn 1 : 3 : 5 : 7)`);
      } else if (sol.equalDistTimes) {
        const e = sol.equalDistTimes;
        lines.push(`Thời gian đi các đoạn S=${Core.fmt(e.s1, 0)} m liên tiếp: Δt₁=${Core.fmt(e.dt1, 2)}s, Δt₂=${Core.fmt(e.dt2, 2)}s, Δt₃=${Core.fmt(e.dt3, 2)}s`);
      } else if (special) {
        lines.push(`Khoảng [${Core.fmt(special.ta, 2)}; ${Core.fmt(special.tb, 2)}] s: Δs = ${Core.fmt(special.deltaS, 2)} m | Δd = ${Core.fmt(special.deltaD, 2)} m${special.clipped ? ' (đã chặn tại t_dừng)' : ''}`);
      } else if (['pass_x_twice', 'find_t_at_x', 'find_v_at_x', 'pass_origin'].includes(p.preset)) {
        const cTxt = sol.crossings.length
          ? sol.crossings.map((c, i) => `Lần ${i + 1}: t=${Core.fmt(c.t, 2)}s (v=${Core.fmt(c.v, 2)} m/s)`).join(' | ')
          : `Không đi qua x = ${Core.fmt(p.targetX, 0)} m trong [0; ${p.tMax}s]`;
        lines.push(`Qua vị trí x = ${Core.fmt(p.targetX, 0)} m: ${cTxt}`);
      } else if (sol.tStop != null) {
        const eStop = Motion.evaluateActor(sol.compiled, sol.tStop);
        lines.push(`Dừng hẳn tại t_dừng = ${Core.fmt(sol.tStop, 2)} s | Quãng đường phanh s_dừng = ${Core.fmt(eStop.s, 2)} m`);
      } else if (sol.tReverse != null) {
        lines.push(`Đổi chiều tại t_đổi = ${Core.fmt(sol.tReverse, 2)} s ⇒ sau đó đi ngược lại (s > |d|)!`);
      }
    }
    Rnd.drawReadout(ctx, pad, h - 66 * sc, w - pad * 2, lines, th, sc);
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn dạng bài (19 dạng):', [
        { key: 'cdd_stop', label: '1. Chậm dần đều đến dừng (TK-06)' },
        { key: 'cdd_reverse', label: '2. Chậm dần đều rồi đổi chiều (TK-07)' },
        { key: 'ndd_rest', label: '3. Nhanh dần đều từ trạng thái nghỉ' },
        { key: 'ndd_v0', label: '4. Nhanh dần đều có vận tốc đầu v₀' },
        { key: 'neg_dir', label: '5. Chuyển động theo chiều âm Ox' },
        { key: 'pass_origin', label: '6. Chuyển động đi qua gốc tọa độ O' },
        { key: 'multi_stage', label: '7. Nhiều giai đoạn (NDD → Đều → CDD)' },
        { key: 'zero_acc', label: '8. Suy biến a = 0 (thẳng đều)' },
        { key: 'first_n', label: '9. Quãng đường trong n giây đầu' },
        { key: 'nth_sec', label: '10. Quãng đường trong giây thứ n' },
        { key: 'last_n', label: '11. Quãng đường trong n giây cuối' },
        { key: 'last_sec_stop', label: '12. Quãng đường giây cuối trước khi dừng' },
        { key: 'consec_diff', label: '13. Hiệu quãng đường 2 giây liên tiếp (Δs=|a|)' },
        { key: 'ratio_135', label: '14. Tỉ số quãng đường các giây 1 : 3 : 5 : 7' },
        { key: 'equal_dist_t', label: '15. Thời gian đi các đoạn đường bằng nhau' },
        { key: 'contains_rev', label: '16. Tính quãng đường chứa mốc đổi chiều' },
        { key: 'find_v_at_x', label: '17. Tìm vận tốc v tại tọa độ x (v²−v₀²=2aΔx)' },
        { key: 'find_t_at_x', label: '18. Tìm thời điểm t đi qua vị trí x' },
        { key: 'pass_x_twice', label: '19. Vật đi qua cùng một vị trí x hai lần' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (isVisible('zero_policy')) {
      container.appendChild(P.createSelectChips('⚡ Xử lí khi v = 0:', [
        { key: 'stop', label: '🛑 Phanh dừng' },
        { key: 'reverse', label: '↩ Đổi chiều' }
      ], p.zeroVelPolicy, (zp) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { zeroVelPolicy: zp });
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }

    if (isVisible('graph_type')) {
      container.appendChild(P.createSelectChips('📈 Đồ thị đồng bộ:', [
        { key: 'vt', label: 'v – t (diện tích)' },
        { key: 'xt', label: 'x – t' },
        { key: 'at', label: 'a – t' },
        { key: 'st', label: 's, d – t' }
      ], p.graphType, (gt) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { graphType: gt });
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }

    if (isVisible('kin_params')) {
      container.appendChild(P.createTouchSlider({
        label: 'Tọa độ đầu x₀', value: p.x0, min: -100, max: 120, step: 5, unit: 'm',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { x0: v }); helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: 'Vận tốc đầu v₀', value: p.v0, min: -30, max: 40, step: 1, unit: 'm/s',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { v0: v }); helpers.redraw(); }
      }));
      if (p.preset !== 'multi_stage') {
        container.appendChild(P.createTouchSlider({
          label: 'Gia tốc a', value: p.a, min: -10, max: 10, step: 0.5, unit: 'm/s²',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { a: v }); helpers.redraw(); }
        }));
      }
      container.appendChild(P.createTouchSlider({
        label: 'Thời gian khảo sát T', value: p.tMax, min: 4, max: 25, step: 1, unit: 's',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { tMax: v }); helpers.redraw(); }
      }));
    }

    if (isVisible('special_params')) {
      container.appendChild(P.createTouchSlider({
        label: 'Tham số giây n', value: p.nVal, min: 1, max: Math.max(1, p.tMax), step: 1, unit: 's',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { nVal: v }); helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: 'Vị trí khảo sát x_M', value: p.targetX, min: -60, max: 150, step: 2, unit: 'm',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { targetX: v }); helpers.redraw(); }
      }));
    }
  }

  return {
    id: 'kin08_accel_1d',
    shapeId: 'vl10_kin_08',
    title: '🚀 Chuyển động biến đổi đều (KIN08)',
    minW: 460, minH: 320, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, solveAccel1D, getEvents,
    createDefaultState, step, draw, renderControls
  };
});
