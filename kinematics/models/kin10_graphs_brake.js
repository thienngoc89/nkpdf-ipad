/**
 * NKPdf Kinematics Model KIN10 — Hệ thống Đồ thị Động học & Bài toán Phanh xe (Bài 7, 8, 9 — SGK VL10 KNTT)
 * 5 Interactive Modes:
 *   1. vt_editor      (Đồ thị v-t tương tác + tự tách diện tích xanh/đỏ tại v=0 — TK-13 + Hình thang 3 giai đoạn)
 *   2. braking        (Bài toán Phanh xe: thời gian phản ứng + giảm tốc dừng hẳn + kiểm tra vật cản + đồ thị v-t)
 *   3. xt_dt          (Đồ thị x-t / d-t đa đoạn kéo đỉnh suy vận tốc từng giai đoạn)
 *   4. at_editor      (Đồ thị a-t bậc thang tích phân trực tiếp sang v-t & x-t)
 *   5. tangent_secant (Cát tuyến → Tiếp tuyến minh họa vận tốc tức thời v(t₁) = lim Δx/Δt)
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsMotion) || (typeof require === 'function' ? require('../motion_solver.js') : null),
    (root && root.NKKinematicsGraph) || (typeof require === 'function' ? require('../graph_engine.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinCompVehicle) || (typeof require === 'function' ? require('../components/vehicle.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../../measurement/transform.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin10_graphs_brake = api;
    root.NKKinematicsModels.vl10_kin_10 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Motion, Graph, TimeCtrl, Rnd, Vehicle, Transform) {
  'use strict';

  function makePreset(presetId) {
    const defBrake = { v0: 20, tReaction: 0.5, aBrake: 4, obstacleDistM: 70 };
    const map = {
      vt_zero_cross: {
        preset: 'vt_zero_cross', mode: 'vt_editor', x0: 0, v0: 6,
        vtKnots: [{ t: 0, v: 6 }, { t: 6, v: -6 }],
        xtKnots: [{ t: 0, x: 0 }, { t: 4, x: 40 }, { t: 7, x: 40 }, { t: 10, x: 10 }],
        atSegs: [{ t0: 0, t1: 4, a: 2 }, { t0: 4, t1: 7, a: 0 }, { t0: 7, t1: 10, a: -2 }],
        tangent: { x0: 0, v0: 2, a: 2, t1: 2, t2: 6, tMax: 8 },
        brake: defBrake
      },
      vt_trapezoid: {
        preset: 'vt_trapezoid', mode: 'vt_editor', x0: 0, v0: 0,
        vtKnots: [{ t: 0, v: 0 }, { t: 4, v: 12 }, { t: 8, v: 12 }, { t: 12, v: 0 }],
        xtKnots: [{ t: 0, x: 0 }, { t: 4, x: 40 }, { t: 7, x: 40 }, { t: 10, x: 10 }],
        atSegs: [{ t0: 0, t1: 4, a: 3 }, { t0: 4, t1: 8, a: 0 }, { t0: 8, t1: 12, a: -3 }],
        tangent: { x0: 0, v0: 2, a: 2, t1: 2, t2: 6, tMax: 8 },
        brake: defBrake
      },
      braking_safe: {
        preset: 'braking_safe', mode: 'braking', x0: 0, v0: 20,
        vtKnots: [{ t: 0, v: 6 }, { t: 6, v: -6 }],
        xtKnots: [{ t: 0, x: 0 }, { t: 4, x: 40 }, { t: 7, x: 40 }, { t: 10, x: 10 }],
        atSegs: [{ t0: 0, t1: 4, a: 2 }, { t0: 4, t1: 7, a: 0 }, { t0: 7, t1: 10, a: -2 }],
        tangent: { x0: 0, v0: 2, a: 2, t1: 2, t2: 6, tMax: 8 },
        brake: { v0: 20, tReaction: 0.5, aBrake: 4, obstacleDistM: 70 }
      },
      braking_crash: {
        preset: 'braking_crash', mode: 'braking', x0: 0, v0: 24,
        vtKnots: [{ t: 0, v: 6 }, { t: 6, v: -6 }],
        xtKnots: [{ t: 0, x: 0 }, { t: 4, x: 40 }, { t: 7, x: 40 }, { t: 10, x: 10 }],
        atSegs: [{ t0: 0, t1: 4, a: 2 }, { t0: 4, t1: 7, a: 0 }, { t0: 7, t1: 10, a: -2 }],
        tangent: { x0: 0, v0: 2, a: 2, t1: 2, t2: 6, tMax: 8 },
        brake: { v0: 24, tReaction: 0.8, aBrake: 4, obstacleDistM: 60 }
      },
      xt_multistage: {
        preset: 'xt_multistage', mode: 'xt_dt', x0: 0, v0: 10,
        vtKnots: [{ t: 0, v: 6 }, { t: 6, v: -6 }],
        xtKnots: [{ t: 0, x: 0 }, { t: 4, x: 40 }, { t: 7, x: 40 }, { t: 10, x: 10 }],
        atSegs: [{ t0: 0, t1: 4, a: 2 }, { t0: 4, t1: 7, a: 0 }, { t0: 7, t1: 10, a: -2 }],
        tangent: { x0: 0, v0: 2, a: 2, t1: 2, t2: 6, tMax: 8 },
        brake: defBrake
      },
      at_integrate: {
        preset: 'at_integrate', mode: 'at_editor', x0: 0, v0: 2,
        vtKnots: [{ t: 0, v: 6 }, { t: 6, v: -6 }],
        xtKnots: [{ t: 0, x: 0 }, { t: 4, x: 40 }, { t: 7, x: 40 }, { t: 10, x: 10 }],
        atSegs: [{ t0: 0, t1: 4, a: 2 }, { t0: 4, t1: 7, a: 0 }, { t0: 7, t1: 10, a: -3 }],
        tangent: { x0: 0, v0: 2, a: 2, t1: 2, t2: 6, tMax: 8 },
        brake: defBrake
      },
      tangent_secant: {
        preset: 'tangent_secant', mode: 'tangent_secant', x0: 0, v0: 2,
        vtKnots: [{ t: 0, v: 6 }, { t: 6, v: -6 }],
        xtKnots: [{ t: 0, x: 0 }, { t: 4, x: 40 }, { t: 7, x: 40 }, { t: 10, x: 10 }],
        atSegs: [{ t0: 0, t1: 4, a: 2 }, { t0: 4, t1: 7, a: 0 }, { t0: 7, t1: 10, a: -2 }],
        tangent: { x0: 0, v0: 2, a: 2, t1: 2, t2: 6, tMax: 8 },
        brake: defBrake
      }
    };
    return map[presetId] || map.vt_zero_cross;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '7 mẫu Đồ thị & Bài toán Phanh xe', defaultBasic: true },
    { id: 'mode_params', label: 'Thông số theo chế độ (Phanh / Cát-Tiếp tuyến / a-t / Đỉnh)', defaultBasic: true }
  ];

  function sanitizeMonotonic(arr, valKey, minV, maxV) {
    const out = (Array.isArray(arr) ? arr : []).map((k, i) => ({
      t: Math.max(0, Core.safeNum(k.t, i * 2)),
      [valKey]: Core.clamp(Core.safeNum(k[valKey], 0), minV, maxV)
    }));
    if (out.length < 2) return [{ t: 0, [valKey]: 0 }, { t: 6, [valKey]: 6 }];
    out[0].t = 0;
    for (let i = 1; i < out.length; i++) {
      if (out[i].t <= out[i - 1].t + 0.1) out[i].t = Math.round((out[i - 1].t + 0.5) * 10) / 10;
    }
    return out;
  }

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'vt_zero_cross');
    const p = { ...base, ...(raw || {}) };
    if (!['vt_editor', 'braking', 'xt_dt', 'at_editor', 'tangent_secant'].includes(p.mode)) p.mode = base.mode;
    p.x0 = Core.clamp(Core.safeNum(p.x0, 0), -100, 100);
    p.v0 = Core.clamp(Core.safeNum(p.v0, base.v0), -40, 40);
    p.vtKnots = sanitizeMonotonic(p.vtKnots || base.vtKnots, 'v', -30, 30);
    p.xtKnots = sanitizeMonotonic(p.xtKnots || base.xtKnots, 'x', -120, 200);
    const rawAt = Array.isArray(p.atSegs) && p.atSegs.length > 0 ? p.atSegs : base.atSegs;
    let curT = 0;
    p.atSegs = rawAt.slice(0, 4).map((sg) => {
      const dur = Core.clamp(Core.safeNum((sg.t1 - sg.t0), 3), 0.5, 15);
      const out = { t0: curT, t1: curT + dur, a: Core.clamp(Core.safeNum(sg.a, 0), -10, 10) };
      curT += dur;
      return out;
    });
    const tg = p.tangent || base.tangent;
    const tgMax = Core.clamp(Core.safeNum(tg.tMax, 8), 4, 20);
    const t1 = Core.clamp(Core.safeNum(tg.t1, 2), 0.5, tgMax - 0.5);
    const t2 = Core.clamp(Core.safeNum(tg.t2, 6), t1 + 0.01, tgMax);
    p.tangent = {
      x0: Core.clamp(Core.safeNum(tg.x0, 0), -50, 50),
      v0: Core.clamp(Core.safeNum(tg.v0, 2), -20, 20),
      a: Core.clamp(Core.safeNum(tg.a, 2), -10, 10),
      t1, t2, tMax: tgMax
    };
    const br = p.brake || base.brake;
    p.brake = {
      v0: Core.clamp(Core.safeNum(br.v0, 20), 2, 45),
      tReaction: Core.clamp(Core.safeNum(br.tReaction, 0.5), 0, 3),
      aBrake: Core.clamp(Math.abs(Core.safeNum(br.aBrake, 4)), 0.5, 12),
      obstacleDistM: Core.clamp(Core.safeNum(br.obstacleDistM, 70), 5, 250)
    };
    return p;
  }

  function evalVTAt(knots, t) {
    let x = 0, s = 0, v = knots[0].v;
    for (let i = 0; i < knots.length - 1; i++) {
      const k0 = knots[i], k1 = knots[i + 1];
      if (t <= k0.t) break;
      const dtSeg = k1.t - k0.t;
      if (dtSeg < 1e-9) continue;
      const tau = Math.min(t, k1.t) - k0.t;
      const a = (k1.v - k0.v) / dtSeg;
      const vEnd = k0.v + a * tau;
      const sub = Graph.analyzeVTPolyline([{ t: k0.t, v: k0.v }, { t: k0.t + tau, v: vEnd }]);
      x += sub.totalDisplacement;
      s += sub.totalDistance;
      v = vEnd;
      if (t <= k1.t) break;
    }
    return { x, s, v };
  }

  function evalXTAt(knots, t) {
    let s = 0;
    for (let i = 0; i < knots.length - 1; i++) {
      const k0 = knots[i], k1 = knots[i + 1];
      const dtSeg = Math.max(1e-9, k1.t - k0.t);
      const v = (k1.x - k0.x) / dtSeg;
      if (t <= k1.t) {
        const tau = Math.max(0, t - k0.t);
        const x = k0.x + v * tau;
        s += Math.abs(v * tau);
        return { x, d: x - knots[0].x, s, v };
      }
      s += Math.abs(k1.x - k0.x);
    }
    const last = knots[knots.length - 1];
    return { x: last.x, d: last.x - knots[0].x, s, v: 0 };
  }

  function solveKin10(objOrParams, tEval) {
    const p = validateParams(objOrParams && objOrParams.params ? objOrParams.params : objOrParams);
    if (p.mode === 'vt_editor') {
      const analysis = Graph.analyzeVTPolyline(p.vtKnots);
      const tMax = Math.max(1, p.vtKnots[p.vtKnots.length - 1].t);
      const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, tMax);
      const st = evalVTAt(p.vtKnots, t);
      return { mode: 'vt_editor', p, t, tMax, analysis, state: { ...st, x: p.x0 + st.x } };
    }
    if (p.mode === 'braking') {
      const br = Graph.solveBrakingScenario(p.brake);
      const actor = Motion.buildBrakingActor({ v0: p.brake.v0, tReaction: p.brake.tReaction, aBrake: -p.brake.aBrake });
      const tMax = Math.max(2, br.tStop + 1.2);
      const compiled = Motion.compileActor(actor, tMax);
      const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, tMax);
      const tEff = (!br.safe && br.impactTime != null) ? Math.min(t, br.impactTime) : t;
      const state = Motion.evaluateActor(compiled, tEff);
      const series = Motion.sampleSeries(compiled, tMax, 100);
      return { mode: 'braking', p, t, tEff, tMax, br, compiled, state, series };
    }
    if (p.mode === 'xt_dt') {
      const tMax = Math.max(1, p.xtKnots[p.xtKnots.length - 1].t);
      const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, tMax);
      const st = evalXTAt(p.xtKnots, t);
      const segVels = [];
      for (let i = 0; i < p.xtKnots.length - 1; i++) {
        const dt = Math.max(1e-9, p.xtKnots[i + 1].t - p.xtKnots[i].t);
        segVels.push({ t0: p.xtKnots[i].t, t1: p.xtKnots[i + 1].t, v: (p.xtKnots[i + 1].x - p.xtKnots[i].x) / dt });
      }
      return { mode: 'xt_dt', p, t, tMax, state: st, segVels };
    }
    if (p.mode === 'at_editor') {
      const integ = Graph.integrateATtoVTX(p.atSegs, p.v0, p.x0);
      const tMax = Math.max(1, p.atSegs[p.atSegs.length - 1].t1);
      const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, tMax);
      return { mode: 'at_editor', p, t, tMax, integ };
    }
    // tangent_secant
    const tg = p.tangent;
    const xOf = (tt) => tg.x0 + tg.v0 * tt + 0.5 * tg.a * tt * tt;
    const vOf = (tt) => tg.v0 + tg.a * tt;
    const x1 = xOf(tg.t1), x2 = xOf(tg.t2);
    const vInst = vOf(tg.t1);
    const vSec = (x2 - x1) / Math.max(1e-6, tg.t2 - tg.t1);
    return { mode: 'tangent_secant', p, t: tg.t1, tMax: tg.tMax, xOf, vOf, x1, x2, vInst, vSec, dtSec: tg.t2 - tg.t1 };
  }

  function getEvents(obj) {
    const sol = solveKin10(obj, 0);
    if (sol.mode === 'braking') {
      const out = [{ t: sol.br.tReaction, label: `Bắt đầu đạp phanh (${Core.fmt(sol.br.tReaction, 2)} s)` }];
      if (sol.br.safe) out.push({ t: sol.br.tStop, label: `Dừng an toàn (${Core.fmt(sol.br.tStop, 2)} s)` });
      else if (sol.br.impactTime != null) out.push({ t: sol.br.impactTime, label: `Va chạm vật cản (${Core.fmt(sol.br.impactTime, 2)} s)` });
      return out;
    }
    if (sol.mode === 'vt_editor' && sol.analysis.zeroCrossings.length) {
      return sol.analysis.zeroCrossings.map((tc) => ({ t: tc, label: `Đổi chiều v=0 (${Core.fmt(tc, 2)} s)` }));
    }
    return [];
  }

  function createDefaultState(cx, cy, style) {
    const w = 680, h = 440;
    const p = validateParams({ preset: 'vt_zero_cross' });
    const sol = solveKin10({ params: p }, 0);
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin10_graphs_brake',
      shapeId: 'vl10_kin_10',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 480, minH: 330, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: sol.tMax, isRunning: false, playSpeed: 1, pauseAtEvents: true,
      colorScheme: (style && style.colorScheme) || 'auto',
      layers: { showAxis: true, showPath: true, showVectors: true, showGraph: false, showStrobe: false, showTable: false, showFormula: true, showEvents: true, showResults: true },
      params: p
    };
  }

  function step(obj, dt) {
    const sol = solveKin10(obj, obj.time || 0);
    obj.tMax = sol.tMax;
    return TimeCtrl.stepObject(obj, dt, getEvents(obj)).stillRunning;
  }

  function drawBraking(ctx, obj, sol, w, h, sc, th, hideAns) {
    const { br, state, series, tEff, tMax } = sol;
    const pad = 16 * sc;
    const roadY = 122 * sc;
    const maxDist = Math.max(br.sStop, br.obstacleDistM, 30) * 1.15;
    const axMap = Rnd.drawAxis1D(ctx, pad + 18 * sc, w - pad - 44 * sc, roadY, 0, maxDist, { sc, theme: th, axisLabel: 's (m)' });

    const x0Px = axMap.valToPx(0);
    const xReactPx = axMap.valToPx(Math.min(br.sReact, maxDist));
    const xStopPx = axMap.valToPx(Math.min(br.sStop, maxDist));
    const xObsPx = axMap.valToPx(br.obstacleDistM);

    // Colored reaction zone (blue) + braking zone (orange)
    ctx.save();
    ctx.fillStyle = 'rgba(56,189,248,0.28)';
    ctx.fillRect(x0Px, roadY - 6 * sc, Math.max(0, xReactPx - x0Px), 12 * sc);
    ctx.fillStyle = 'rgba(249,115,22,0.28)';
    ctx.fillRect(xReactPx, roadY - 6 * sc, Math.max(0, xStopPx - xReactPx), 12 * sc);
    ctx.fillStyle = th.actorA; ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
    if (xReactPx - x0Px > 26 * sc) ctx.fillText(`Phản ứng`, (x0Px + xReactPx) * 0.5, roadY - 36 * sc);
    ctx.fillStyle = '#FB923C';
    if (xStopPx - xReactPx > 26 * sc) ctx.fillText(`Phanh`, (xReactPx + xStopPx) * 0.5, roadY - 36 * sc);
    ctx.restore();

    // Obstacle wall
    Vehicle.drawObstacleWall(ctx, xObsPx, roadY, 14 * sc, 34 * sc, sc);

    // Car
    const carX = axMap.valToPx(state.x);
    Vehicle.drawCar(ctx, carX - 18 * sc, roadY - 2 * sc, { sc: sc * 0.9, fill: br.safe ? th.actorA : '#EF4444', distM: state.s });

    // Status pill top-right of road
    if (!hideAns) {
      ctx.save();
      ctx.fillStyle = br.safe ? 'rgba(22,163,74,0.88)' : 'rgba(220,38,38,0.92)';
      ctx.fillRect(w - 196 * sc, 42 * sc, 178 * sc, 24 * sc);
      ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(br.safe ? `✅ DỪNG AN TOÀN (dư ${Core.fmt(br.marginM, 1)} m)` : `💥 VA CHẠM (v = ${Core.fmt(br.impactSpeed, 1)} m/s)`, w - 107 * sc, 54 * sc);
      ctx.restore();
    }

    // Synchronized trapezoid v-t graph below!
    const gBox = { x: pad, y: roadY + 26 * sc, w: w - pad * 2, h: h - roadY - 98 * sc };
    const knots = [{ t: 0, v: br.v0 }, { t: br.tReaction, v: br.v0 }, { t: br.tStop, v: 0 }];
    const area = Graph.analyzeVTPolyline(knots);
    const markers = !hideAns
      ? [
        { t: br.tReaction, val: br.v0, color: th.actorA, label: `Đạp phanh (${Core.fmt(br.tReaction, 2)}s)` },
        { t: br.tStop, val: 0, color: '#22C55E', label: `Dừng (${Core.fmt(br.tStop, 2)}s)` }
      ] : [];
    Graph.drawKinematicGraph(ctx, gBox, [{ points: series.v, color: th.actorA, label: 'v(t) Phanh xe' }], {
      sc, theme: th, xMin: 0, xMax: tMax, xLabel: 't (s)', yLabel: 'v (m/s)', cursorT: tEff, posPolys: area.posPolys, markers
    });

    const lines = hideAns
      ? [`v₀ = ${Core.fmt(br.v0, 1)} m/s | t_pư = ${Core.fmt(br.tReaction, 2)} s | a_ph = ${Core.fmt(br.aBrake, 1)} m/s² | Vật cản D = ${Core.fmt(br.obstacleDistM, 0)} m (Đáp số đang ẩn)`]
      : [
        `s_phản ứng = v₀·t_pư = ${Core.fmt(br.sReact, 2)} m | s_phanh = v₀²/(2|a|) = ${Core.fmt(br.sBrake, 2)} m ⇒ s_dừng = ${Core.fmt(br.sStop, 2)} m`,
        br.safe
          ? `✅ s_dừng (${Core.fmt(br.sStop, 1)} m) ≤ D (${Core.fmt(br.obstacleDistM, 1)} m): An toàn, còn cách vật cản ${Core.fmt(br.marginM, 2)} m!`
          : `💥 ${br.status === 'impact_reaction' ? 'Va chạm ngay trong lúc chưa kịp đạp phanh!' : 'Va chạm khi đang phanh!'} t_va = ${Core.fmt(br.impactTime, 2)} s, v_va = ${Core.fmt(br.impactSpeed, 2)} m/s`
      ];
    Rnd.drawReadout(ctx, pad, h - 64 * sc, w - pad * 2, lines, th, sc);
  }

  function draw(ctx, obj, th) {
    const sol = solveKin10(obj, obj.time || 0);
    const { p } = sol;
    obj.tMax = sol.tMax;
    const w = obj.w || 680, h = obj.h || 440;
    const sc = Core.clamp(Math.min(w / 680, h / 440), 0.72, 1.55);
    const hideAns = obj.teachMode === 'construct' || (obj.layers && obj.layers.showResults === false);
    const pad = 16 * sc;
    obj._knotVp = null;

    const titleMap = {
      vt_editor: 'KIN10 · ĐỒ THỊ v–t TƯƠNG TÁC & TÔ DIỆN TÍCH CÓ DẤU',
      braking: 'KIN10 · BÀI TOÁN PHANH XE, PHẢN ỨNG & VẬT CẢN',
      xt_dt: 'KIN10 · ĐỒ THỊ x–t / d–t ĐA GIAI ĐOẠN (KÉO ĐỈNH)',
      at_editor: 'KIN10 · TÍCH PHÂN ĐỒ THỊ a–t → v–t → x–t',
      tangent_secant: 'KIN10 · CÁT TUYẾN → TIẾP TUYẾN (VẬN TỐC TỨC THỜI)'
    };
    Rnd.drawFrame(ctx, w, h, titleMap[p.mode] || 'KIN10 · ĐỒ THỊ & PHANH XE', th, sc, `t = ${Core.fmt(sol.t, 2)} s`);

    if (p.mode === 'braking') { drawBraking(ctx, obj, sol, w, h, sc, th, hideAns); return; }

    if (p.mode === 'vt_editor') {
      const an = sol.analysis;
      // Mini synchronized car track at top
      const trackY = 80 * sc;
      const xs = [p.x0];
      for (let i = 0; i <= 20; i++) xs.push(p.x0 + evalVTAt(p.vtKnots, (sol.tMax * i) / 20).x);
      const axMap = Rnd.drawAxis1D(ctx, pad + 18 * sc, w - pad - 44 * sc, trackY, Math.min(0, ...xs) - 5, Math.max(15, ...xs) + 5, { sc: sc * 0.9, theme: th, axisLabel: 'x (m)' });
      Vehicle.drawCar(ctx, axMap.valToPx(sol.state.x), trackY - 2 * sc, { sc: sc * 0.8, fill: th.actorA, facing: sol.state.v < -1e-6 ? -1 : 1, distM: sol.state.s });

      const gBox = { x: pad, y: trackY + 24 * sc, w: w - pad * 2, h: h - trackY - 96 * sc };
      const markers = [];
      if (!hideAns) {
        an.zeroCrossings.forEach((tc) => markers.push({ t: tc, val: 0, color: '#FACC15', label: `v=0 (${Core.fmt(tc, 2)}s)` }));
      }
      const vp = Graph.drawKinematicGraph(ctx, gBox, [{
        points: p.vtKnots.map((k) => ({ t: k.t, val: k.v })), color: th.actorA, label: 'v(t) — Kéo đỉnh'
      }], { sc, theme: th, xMin: 0, xMax: sol.tMax, xLabel: 't (s)', yLabel: 'v (m/s)', cursorT: sol.t, posPolys: an.posPolys, negPolys: an.negPolys, markers });
      obj._knotVp = vp;
      // Draw draggable knot handles
      p.vtKnots.forEach((k, idx) => {
        const pt = vp.dataToPx(k.t, k.v);
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5.5 * sc, 0, Math.PI * 2);
        ctx.fillStyle = '#FACC15'; ctx.fill();
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.5 * sc; ctx.stroke();
        ctx.fillStyle = th.primary; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(`P${idx + 1}`, pt.x, pt.y - 10 * sc);
      });

      const lines = hideAns
        ? [`Đồ thị v–t gồm ${an.segments.length} đoạn (Kéo trực tiếp các đỉnh vàng P₁, P₂… — Đáp số đang ẩn).`]
        : [
          `Diện tích có dấu (Độ dịch chuyển) d = ∫v dt = ${Core.fmt(an.totalDisplacement, 2)} m | Quãng đường s = ∫|v| dt = ${Core.fmt(an.totalDistance, 2)} m`,
          `Đoạn 1: a = ${Core.fmt(an.segments[0] ? an.segments[0].a : 0, 2)} m/s² | Tốc độ TB = ${Core.fmt(an.avgSpeed, 2)} m/s | Vận tốc TB = ${Core.fmt(an.avgVel, 2)} m/s`
        ];
      Rnd.drawReadout(ctx, pad, h - 64 * sc, w - pad * 2, lines, th, sc);
      return;
    }

    if (p.mode === 'xt_dt') {
      const trackY = 80 * sc;
      const xs = p.xtKnots.map((k) => k.x);
      const axMap = Rnd.drawAxis1D(ctx, pad + 18 * sc, w - pad - 44 * sc, trackY, Math.min(0, ...xs) - 5, Math.max(20, ...xs) + 5, { sc: sc * 0.9, theme: th, axisLabel: 'x (m)' });
      Vehicle.drawCar(ctx, axMap.valToPx(sol.state.x), trackY - 2 * sc, { sc: sc * 0.8, fill: th.actorA, facing: sol.state.v < -1e-6 ? -1 : 1, distM: sol.state.s });

      const gBox = { x: pad, y: trackY + 24 * sc, w: w - pad * 2, h: h - trackY - 96 * sc };
      const vp = Graph.drawKinematicGraph(ctx, gBox, [{
        points: p.xtKnots.map((k) => ({ t: k.t, val: k.x })), color: th.actorA, label: 'x(t) — Kéo đỉnh'
      }], { sc, theme: th, xMin: 0, xMax: sol.tMax, xLabel: 't (s)', yLabel: 'x (m)', cursorT: sol.t });
      obj._knotVp = vp;
      p.xtKnots.forEach((k) => {
        const pt = vp.dataToPx(k.t, k.x);
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5.5 * sc, 0, Math.PI * 2);
        ctx.fillStyle = '#FACC15'; ctx.fill(); ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.5 * sc; ctx.stroke();
      });
      const vTxt = sol.segVels.map((sv, i) => `v${i + 1}=${Core.fmt(sv.v, 1)}`).join(' · ');
      const lines = hideAns
        ? [`Đồ thị x–t đa đoạn (Kéo trực tiếp các đỉnh vàng — Đáp số đang ẩn).`]
        : [
          `Hệ số góc các đoạn (m/s): ${vTxt}`,
          `Tại t=${Core.fmt(sol.t, 2)} s: x=${Core.fmt(sol.state.x, 1)} m | d=${Core.fmt(sol.state.d, 1)} m | s=${Core.fmt(sol.state.s, 1)} m`
        ];
      Rnd.drawReadout(ctx, pad, h - 64 * sc, w - pad * 2, lines, th, sc);
      return;
    }

    if (p.mode === 'at_editor') {
      const integ = sol.integ;
      const atPts = [];
      p.atSegs.forEach((sg) => { atPts.push({ t: sg.t0, val: sg.a }); atPts.push({ t: sg.t1, val: sg.a }); });
      const vtPts = integ.vtKnots.map((k) => ({ t: k.t, val: k.v }));
      const gH = (h - 134 * sc) * 0.5;
      const halfW = (w - pad * 3) * 0.5;
      Graph.drawKinematicGraph(ctx, { x: pad, y: 46 * sc, w: w - pad * 2, h: gH - 6 * sc }, [
        { points: atPts, color: th.acc, label: 'a(t) — Bậc thang' }
      ], { sc: sc * 0.92, theme: th, xMin: 0, xMax: sol.tMax, xLabel: 't (s)', yLabel: 'a (m/s²)', cursorT: sol.t });

      Graph.drawKinematicGraph(ctx, { x: pad, y: 46 * sc + gH, w: halfW, h: gH }, [
        { points: vtPts, color: th.actorA, label: 'v(t) = v₀ + ∫a dt' }
      ], { sc: sc * 0.88, theme: th, xMin: 0, xMax: sol.tMax, xLabel: 't (s)', yLabel: 'v (m/s)', cursorT: sol.t });

      Graph.drawKinematicGraph(ctx, { x: pad * 2 + halfW, y: 46 * sc + gH, w: halfW, h: gH }, [
        { points: integ.xtSamples, color: '#22C55E', label: 'x(t) = x₀ + ∫v dt' }
      ], { sc: sc * 0.88, theme: th, xMin: 0, xMax: sol.tMax, xLabel: 't (s)', yLabel: 'x (m)', cursorT: sol.t });

      const lines = hideAns
        ? [`Tích phân a–t → v–t → x–t với x₀=${p.x0}, v₀=${p.v0} (Đáp số đang ẩn).`]
        : [
          `Tích phân liên hoàn: v(${Core.fmt(sol.tMax, 0)}s) = ${Core.fmt(integ.finalV, 2)} m/s | x(${Core.fmt(sol.tMax, 0)}s) = ${Core.fmt(integ.finalX, 2)} m`,
          `Các mức gia tốc: ${p.atSegs.map((s, i) => `a${i + 1}=${s.a} m/s² [${s.t0}–${s.t1}s]`).join(' | ')}`
        ];
      Rnd.drawReadout(ctx, pad, h - 64 * sc, w - pad * 2, lines, th, sc);
      return;
    }

    // tangent_secant mode
    const tg = p.tangent;
    const curvePts = [];
    for (let i = 0; i <= 80; i++) {
      const tt = (tg.tMax * i) / 80;
      curvePts.push({ t: tt, val: sol.xOf(tt) });
    }
    const gBox = { x: pad, y: 46 * sc, w: w - pad * 2, h: h - 122 * sc };
    const vp = Graph.drawKinematicGraph(ctx, gBox, [
      { points: curvePts, color: th.actorA, label: 'Parabol x(t)' }
    ], {
      sc, theme: th, xMin: 0, xMax: tg.tMax, xLabel: 't (s)', yLabel: 'x (m)',
      markers: [
        { t: tg.t1, val: sol.x1, color: '#22C55E', label: `P₁(${Core.fmt(tg.t1, 2)}; ${Core.fmt(sol.x1, 1)})` },
        { t: tg.t2, val: sol.x2, color: '#FB923C', label: `P₂(${Core.fmt(tg.t2, 2)}; ${Core.fmt(sol.x2, 1)})` }
      ]
    });
    obj._knotVp = vp;
    // Draw tangent line at t1 (green) and secant line P1-P2 (orange dashed)
    const drawLine = (tA, xA, slope, col, dashed) => {
      const pL = vp.dataToPx(0, xA + slope * (0 - tA));
      const pR = vp.dataToPx(tg.tMax, xA + slope * (tg.tMax - tA));
      ctx.save();
      ctx.beginPath(); ctx.rect(vp.x, vp.y, vp.w, vp.h); ctx.clip();
      ctx.strokeStyle = col; ctx.lineWidth = 2.1 * sc;
      if (dashed) ctx.setLineDash([5 * sc, 4 * sc]);
      ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y); ctx.stroke();
      ctx.restore();
    };
    drawLine(tg.t1, sol.x1, sol.vInst, '#22C55E', false);
    drawLine(tg.t1, sol.x1, sol.vSec, '#FB923C', true);

    const lines = hideAns
      ? [`Kéo điểm P₂ tiến gần về P₁ (Δt → 0) để quan sát cát tuyến hội tụ về tiếp tuyến!`]
      : [
        `Hệ số góc cát tuyến (v_TB trên Δt = ${Core.fmt(sol.dtSec, 2)} s): Δx/Δt = ${Core.fmt(sol.vSec, 3)} m/s`,
        `Hệ số góc tiếp tuyến tại t₁ = ${Core.fmt(tg.t1, 2)} s (v_tức thời): v(t₁) = ${Core.fmt(sol.vInst, 3)} m/s | Sai lệch = ${Core.fmt(Math.abs(sol.vSec - sol.vInst), 3)} m/s`
      ];
    Rnd.drawReadout(ctx, pad, h - 64 * sc, w - pad * 2, lines, th, sc);
  }

  function hitTestControl(obj, wx, wy) {
    const p = validateParams(obj.params);
    if (!obj._knotVp || !Transform) return null;
    const local = Transform.worldToLocal(obj, wx, wy);
    if (p.mode === 'vt_editor') {
      for (let i = 0; i < p.vtKnots.length; i++) {
        const pt = obj._knotVp.dataToPx(p.vtKnots[i].t, p.vtKnots[i].v);
        if (Math.hypot(local.x - pt.x, local.y - pt.y) <= 18) return { kind: 'kin_handle', id: `vt_${i}` };
      }
    } else if (p.mode === 'xt_dt') {
      for (let i = 0; i < p.xtKnots.length; i++) {
        const pt = obj._knotVp.dataToPx(p.xtKnots[i].t, p.xtKnots[i].x);
        if (Math.hypot(local.x - pt.x, local.y - pt.y) <= 18) return { kind: 'kin_handle', id: `xt_${i}` };
      }
    } else if (p.mode === 'tangent_secant') {
      const sol = solveKin10(obj, 0);
      const p2 = obj._knotVp.dataToPx(p.tangent.t2, sol.x2);
      if (Math.hypot(local.x - p2.x, local.y - p2.y) <= 20) return { kind: 'kin_handle', id: 'tg_t2' };
      const p1 = obj._knotVp.dataToPx(p.tangent.t1, sol.x1);
      if (Math.hypot(local.x - p1.x, local.y - p1.y) <= 20) return { kind: 'kin_handle', id: 'tg_t1' };
    }
    return null;
  }

  function dragControl(obj, handle, wx, wy) {
    if (!handle || !obj._knotVp || !Transform) return false;
    const p = validateParams(obj.params);
    const local = Transform.worldToLocal(obj, wx, wy);
    const d = obj._knotVp.pxToData(local.x, local.y);
    if (handle.id.startsWith('vt_')) {
      const i = parseInt(handle.id.slice(3), 10);
      const ks = p.vtKnots.map((k) => ({ ...k }));
      const loT = i === 0 ? 0 : ks[i - 1].t + 0.2;
      const hiT = i === ks.length - 1 ? Math.max(ks[i].t + 2, 20) : ks[i + 1].t - 0.2;
      ks[i].t = i === 0 ? 0 : Math.round(Core.clamp(d.x, loT, hiT) * 5) / 5;
      ks[i].v = Math.round(Core.clamp(d.y, -25, 25) * 2) / 2;
      Core.syncParamsInPlace(obj, validateParams, { vtKnots: ks });
      return true;
    }
    if (handle.id.startsWith('xt_')) {
      const i = parseInt(handle.id.slice(3), 10);
      const ks = p.xtKnots.map((k) => ({ ...k }));
      const loT = i === 0 ? 0 : ks[i - 1].t + 0.2;
      const hiT = i === ks.length - 1 ? Math.max(ks[i].t + 2, 20) : ks[i + 1].t - 0.2;
      ks[i].t = i === 0 ? 0 : Math.round(Core.clamp(d.x, loT, hiT) * 5) / 5;
      ks[i].x = Math.round(Core.clamp(d.y, -100, 180));
      Core.syncParamsInPlace(obj, validateParams, { xtKnots: ks });
      return true;
    }
    if (handle.id === 'tg_t2') {
      const nt2 = Math.round(Core.clamp(d.x, p.tangent.t1 + 0.01, p.tangent.tMax) * 100) / 100;
      Core.syncParamsInPlace(obj, validateParams, { tangent: { ...p.tangent, t2: nt2 } });
      return true;
    }
    if (handle.id === 'tg_t1') {
      const nt1 = Math.round(Core.clamp(d.x, 0.5, p.tangent.t2 - 0.05) * 20) / 20;
      Core.syncParamsInPlace(obj, validateParams, { tangent: { ...p.tangent, t1: nt1 } });
      return true;
    }
    return false;
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn chế độ Đồ thị / Phanh xe:', [
        { key: 'vt_zero_cross', label: '1. Đồ thị v–t đổi dấu cắt trục t (TK-13)' },
        { key: 'vt_trapezoid', label: '2. Đồ thị v–t hình thang 3 giai đoạn' },
        { key: 'braking_safe', label: '3. Phanh xe có phản ứng — Dừng an toàn' },
        { key: 'braking_crash', label: '4. Phanh xe có phản ứng — Va chạm vật cản' },
        { key: 'xt_multistage', label: '5. Đồ thị x–t / d–t nhiều giai đoạn' },
        { key: 'at_integrate', label: '6. Đồ thị a–t tích phân sang v–t & x–t' },
        { key: 'tangent_secant', label: '7. Cát tuyến → Tiếp tuyến (v tức thời)' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (isVisible('mode_params')) {
      if (p.mode === 'braking') {
        container.appendChild(P.createTouchSlider({
          label: 'Vận tốc đầu xe v₀', value: p.brake.v0, min: 4, max: 40, step: 1, unit: 'm/s',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { brake: { ...obj.params.brake, v0: v } }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Thời gian phản ứng t_pư', value: p.brake.tReaction, min: 0, max: 2, step: 0.1, unit: 's',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { brake: { ...obj.params.brake, tReaction: v } }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Độ lớn gia tốc phanh |a|', value: p.brake.aBrake, min: 1, max: 10, step: 0.5, unit: 'm/s²',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { brake: { ...obj.params.brake, aBrake: v } }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Khoảng cách tới vật cản D', value: p.brake.obstacleDistM, min: 10, max: 180, step: 5, unit: 'm',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { brake: { ...obj.params.brake, obstacleDistM: v } }); helpers.redraw(); }
        }));
      } else if (p.mode === 'tangent_secant') {
        container.appendChild(P.createTouchSlider({
          label: 'Mốc tiếp điểm t₁', value: p.tangent.t1, min: 0.5, max: p.tangent.tMax - 0.5, step: 0.25, unit: 's',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { tangent: { ...obj.params.tangent, t1: v, t2: Math.max(v + 0.05, obj.params.tangent.t2) } }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Mốc cát tuyến t₂ (kéo gần t₁!)', value: obj.params.tangent.t2, min: p.tangent.t1 + 0.01, max: p.tangent.tMax, step: 0.05, unit: 's',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { tangent: { ...obj.params.tangent, t2: v } }); helpers.redraw(); }
        }));
      } else if (p.mode === 'at_editor') {
        container.appendChild(P.createTouchSlider({
          label: 'Vận tốc đầu v₀', value: p.v0, min: -15, max: 20, step: 1, unit: 'm/s',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { v0: v }); helpers.redraw(); }
        }));
        p.atSegs.forEach((sg, idx) => {
          container.appendChild(P.createTouchSlider({
            label: `Gia tốc đoạn ${idx + 1} (a_${idx + 1})`, value: sg.a, min: -8, max: 8, step: 0.5, unit: 'm/s²',
            onChange: (v, c) => {
              if (c) helpers.commitUndo();
              const ns = obj.params.atSegs.map((s, j) => (j === idx ? { ...s, a: v } : s));
              Core.syncParamsInPlace(obj, validateParams, { atSegs: ns });
              helpers.redraw();
            }
          }));
        });
      }
    }
  }

  return {
    id: 'kin10_graphs_brake',
    shapeId: 'vl10_kin_10',
    title: '📈 Đồ thị Động học & Phanh xe (KIN10)',
    minW: 480, minH: 330, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, solveKin10, getEvents,
    createDefaultState, step, draw, hitTestControl, dragControl, renderControls
  };
});
