/**
 * NKPdf Kinematics Model KIN09 — Hai xe chuyển động biến đổi đều tổ hợp bất kỳ (Bài 8 & 9 — SGK VL10 KNTT)
 * Single unified ActorSchema engine covering ALL 6 combinations (Đều/NDD/CDD × same/opp × staggered × braking stop!):
 *   1. uni_ndd         (TK-15: Xe A NDD x=t² đuổi Xe B Đều x=20+5t -> t = (5+√105)/2 ≈ 7.623s)
 *   2. ndd_ndd_opp     (Hai xe NDD ngược chiều)
 *   3. uni_cdd_stop    (Xe A Đều đuổi Xe B phanh dừng trước khi gặp!)
 *   4. cdd_cdd_opp     (Hai xe CDD ngược chiều — kiểm tra có kịp dừng tránh va chạm không!)
 *   5. min_dist_chase  (TB-06: Không gặp nhau nhưng giải chính xác khoảng cách nhỏ nhất tại vA = vB!)
 *   6. two_meetings    (TB-07: Gặp nhau 2 lần — xe vượt lên rồi bị xe kia đuổi lại!)
 *   7. staggered_acc   (TB-08: Xuất phát lệch giờ t0A != t0B)
 *   8. target_dist_acc (Tìm các thời điểm cách nhau khoảng D)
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
    root.NKKinematicsModels.kin09_two_cars_acc = api;
    root.NKKinematicsModels.vl10_kin_09 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Motion, Events, Graph, TimeCtrl, Rnd, Vehicle) {
  'use strict';

  function makePreset(presetId) {
    const map = {
      uni_ndd: {
        preset: 'uni_ndd', tMax: 12, targetD: 15, graphView: 'both',
        carA: { x0: 0, v0: 0, a: 2, tStart: 0, zeroVelPolicy: 'stop' },
        carB: { x0: 20, v0: 5, a: 0, tStart: 0, zeroVelPolicy: 'stop' }
      },
      ndd_ndd_opp: {
        preset: 'ndd_ndd_opp', tMax: 12, targetD: 20, graphView: 'both',
        carA: { x0: 0, v0: 2, a: 1.5, tStart: 0, zeroVelPolicy: 'stop' },
        carB: { x0: 120, v0: -4, a: -1, tStart: 0, zeroVelPolicy: 'stop' }
      },
      uni_cdd_stop: {
        preset: 'uni_cdd_stop', tMax: 14, targetD: 15, graphView: 'both',
        carA: { x0: 0, v0: 6, a: 0, tStart: 0, zeroVelPolicy: 'stop' },
        carB: { x0: 30, v0: 12, a: -3, tStart: 0, zeroVelPolicy: 'stop' } // B stops at t=4s, x=30+24=54m; A reaches 54m at t=9s!
      },
      cdd_cdd_opp: {
        preset: 'cdd_cdd_opp', tMax: 12, targetD: 10, graphView: 'both',
        carA: { x0: 0, v0: 16, a: -2, tStart: 0, zeroVelPolicy: 'stop' },
        carB: { x0: 100, v0: -12, a: 2, tStart: 0, zeroVelPolicy: 'stop' } // A stops at 64m, B stops at 100-36=64m -> graze/safe!
      },
      min_dist_chase: {
        preset: 'min_dist_chase', tMax: 12, targetD: 20, graphView: 'both',
        carA: { x0: 0, v0: 16, a: -2, tStart: 0, zeroVelPolicy: 'stop' },
        carB: { x0: 40, v0: 6, a: 0, tStart: 0, zeroVelPolicy: 'stop' } // vA=vB at t=5s => xA=55, xB=70 => D_min=15m!
      },
      two_meetings: {
        preset: 'two_meetings', tMax: 12, targetD: 10, graphView: 'both',
        carA: { x0: 0, v0: 12, a: 0, tStart: 0, zeroVelPolicy: 'stop' },
        carB: { x0: 16, v0: 0, a: 2, tStart: 0, zeroVelPolicy: 'stop' } // 12t = 16 + t^2 => t^2 - 12t + 16 = 0 => t=6±2√5 (1.53s & 10.47s)!
      },
      staggered_acc: {
        preset: 'staggered_acc', tMax: 12, targetD: 10, graphView: 'both',
        carA: { x0: 0, v0: 0, a: 2, tStart: 0, zeroVelPolicy: 'stop' },
        carB: { x0: 0, v0: 0, a: 4, tStart: 2, zeroVelPolicy: 'stop' } // t^2 = 2(t-2)^2 => t = 4+2√2 ≈ 6.828s!
      },
      target_dist_acc: {
        preset: 'target_dist_acc', tMax: 10, targetD: 12, graphView: 'both',
        carA: { x0: 0, v0: 0, a: 2, tStart: 0, zeroVelPolicy: 'stop' },
        carB: { x0: 20, v0: 5, a: 0, tStart: 0, zeroVelPolicy: 'stop' }
      }
    };
    return map[presetId] || map.uni_ndd;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '8 tổ hợp Hai xe biến đổi đều (Đều/NDD/CDD)', defaultBasic: true },
    { id: 'car_a_params', label: 'Thông số Xe A (x₀, v₀, a, t₀, Dừng/Đổi chiều)', defaultBasic: true },
    { id: 'car_b_params', label: 'Thông số Xe B (x₀, v₀, a, t₀, Dừng/Đổi chiều)', defaultBasic: true },
    { id: 'graph_view', label: 'Kiểu đồ thị (Song song x-t & v-t / Chỉ x-t / Chỉ v-t)', defaultBasic: false }
  ];

  function validateCar(c, fb, tMax) {
    const src = c || fb || {};
    return {
      x0: Core.clamp(Core.safeNum(src.x0, fb.x0), -200, 300),
      v0: Core.clamp(Core.safeNum(src.v0, fb.v0), -50, 50),
      a: Core.clamp(Core.safeNum(src.a, fb.a), -15, 15),
      tStart: Core.clamp(Core.safeNum(src.tStart, fb.tStart || 0), 0, Math.max(0, tMax - 1)),
      zeroVelPolicy: src.zeroVelPolicy === 'reverse' ? 'reverse' : 'stop'
    };
  }

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'uni_ndd');
    const p = { ...base, ...(raw || {}) };
    p.tMax = Core.clamp(Core.safeNum(p.tMax, base.tMax), 3, 40);
    p.targetD = Core.clamp(Core.safeNum(p.targetD, base.targetD), 0, 200);
    if (!['both', 'xt', 'vt'].includes(p.graphView)) p.graphView = 'both';
    p.carA = validateCar(p.carA, base.carA, p.tMax);
    p.carB = validateCar(p.carB, base.carB, p.tMax);
    return p;
  }

  function solveTwoCarsAccel(objOrParams, tEval) {
    const p = validateParams(objOrParams && objOrParams.params ? objOrParams.params : objOrParams);
    const compA = Motion.compileActor({
      id: 'A', x0: p.carA.x0, v0: p.carA.v0, tStart: p.carA.tStart, zeroVelPolicy: p.carA.zeroVelPolicy,
      stages: [{ mode: Math.abs(p.carA.a) > 1e-9 ? 'const_accel' : 'uniform', duration: p.tMax, v0: p.carA.v0, a: p.carA.a, zeroVelPolicy: p.carA.zeroVelPolicy }]
    }, p.tMax);
    const compB = Motion.compileActor({
      id: 'B', x0: p.carB.x0, v0: p.carB.v0, tStart: p.carB.tStart, zeroVelPolicy: p.carB.zeroVelPolicy,
      stages: [{ mode: Math.abs(p.carB.a) > 1e-9 ? 'const_accel' : 'uniform', duration: p.tMax, v0: p.carB.v0, a: p.carB.a, zeroVelPolicy: p.carB.zeroVelPolicy }]
    }, p.tMax);

    const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, p.tMax);
    const stateA = Motion.evaluateActor(compA, t);
    const stateB = Motion.evaluateActor(compB, t);
    const seriesA = Motion.sampleSeries(compA, p.tMax, 110);
    const seriesB = Motion.sampleSeries(compB, p.tMax, 110);
    const ev = Events.solvePairEvents(compA, compB, p.tMax, { targetDist: p.targetD });

    return {
      p, t, compA, compB, stateA, stateB, seriesA, seriesB,
      meetings: ev.meetings,
      coincidentIntervals: ev.coincidentIntervals,
      sameVelTimes: ev.sameVelTimes,
      targetDistTimes: ev.targetDistTimes,
      minDist: ev.minDist
    };
  }

  function getEvents(obj) {
    const sol = solveTwoCarsAccel(obj, 0);
    const out = [];
    sol.meetings.forEach((m, i) => out.push({ t: m.t, label: `Gặp lần ${i + 1} (${Core.fmt(m.t, 2)} s)` }));
    if (sol.meetings.length === 0 && sol.minDist && sol.minDist.t > 0.05 && sol.minDist.t < sol.p.tMax - 0.05) {
      out.push({ t: sol.minDist.t, label: `Khoảng cách nhỏ nhất (${Core.fmt(sol.minDist.t, 2)} s)` });
    }
    return out;
  }

  function createDefaultState(cx, cy, style) {
    const w = 680, h = 440;
    const p = validateParams({ preset: 'uni_ndd' });
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin09_two_cars_acc',
      shapeId: 'vl10_kin_09',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 480, minH: 330, angle: 0, allowRotate: false,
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
    const sol = solveTwoCarsAccel(obj, obj.time || 0);
    const { p, t, stateA, stateB, seriesA, seriesB } = sol;
    obj.tMax = p.tMax;
    const w = obj.w || 680, h = obj.h || 440;
    const sc = Core.clamp(Math.min(w / 680, h / 440), 0.72, 1.55);
    const layers = obj.layers || {};
    const hideAns = obj.teachMode === 'construct' || layers.showResults === false;
    const showGraph = layers.showGraph !== false;

    Rnd.drawFrame(ctx, w, h, 'KIN09 · HAI XE BIẾN ĐỔI ĐỀU (TỔ HỢP BẤT KỲ)', th, sc, `t = ${Core.fmt(t, 2)} s`);

    const pad = 16 * sc;
    const axisY = showGraph ? 108 * sc : h * 0.45;
    const allX = [...seriesA.x.map((q) => q.val), ...seriesB.x.map((q) => q.val)];
    const minX = Math.min(0, ...allX) - 10;
    const maxX = Math.max(40, ...allX) + 10;

    const axMap = Rnd.drawAxis1D(ctx, pad + 18 * sc, w - pad - 44 * sc, axisY, minX, maxX, { sc, theme: th, axisLabel: 'x (m)' });

    // Meeting flags on road
    if (!hideAns && layers.showEvents !== false) {
      sol.meetings.forEach((m) => {
        const mx = axMap.valToPx(m.x);
        ctx.save();
        ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
        ctx.beginPath(); ctx.moveTo(mx, axisY - 46 * sc); ctx.lineTo(mx, axisY + 6 * sc); ctx.stroke();
        ctx.restore();
      });
    }

    // Two cars (two clean lanes so never colliding visually)
    const xAPx = axMap.valToPx(stateA.x);
    const xBPx = axMap.valToPx(stateB.x);
    Vehicle.drawCar(ctx, xAPx, axisY - 2 * sc, { sc: sc * 0.86, fill: th.actorA, badge: 'A', facing: stateA.v < -1e-6 ? -1 : 1, distM: stateA.s });
    Vehicle.drawCar(ctx, xBPx, axisY - 22 * sc, { sc: sc * 0.86, fill: th.actorB, badge: 'B', facing: stateB.v < -1e-6 ? -1 : 1, distM: stateB.s });

    const distNow = Math.abs(stateA.x - stateB.x);
    if (Math.abs(xAPx - xBPx) > 10 * sc) {
      ctx.save();
      ctx.strokeStyle = th.disp; ctx.lineWidth = 1.4 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(xAPx, axisY + 20 * sc); ctx.lineTo(xBPx, axisY + 20 * sc); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = th.disp; ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(hideAns ? '|x_A−x_B|' : `d = ${Core.fmt(distNow, 1)} m`, (xAPx + xBPx) * 0.5, axisY + 30 * sc);
      ctx.restore();
    }

    // Synchronized x-t and v-t graphs
    if (showGraph) {
      const gY = axisY + 36 * sc, gH = h - axisY - 108 * sc;
      const xtMarkers = [];
      const vtMarkers = [];
      if (!hideAns && layers.showEvents !== false) {
        sol.meetings.forEach((m, i) => xtMarkers.push({ t: m.t, val: m.x, color: '#FACC15', label: `G${i + 1}(${Core.fmt(m.t, 2)}s)` }));
        if (sol.meetings.length === 0 && sol.minDist) {
          xtMarkers.push({ t: sol.minDist.t, val: sol.minDist.xA, color: '#EF4444', label: `D_min=${Core.fmt(sol.minDist.dist, 1)}m` });
        }
        sol.sameVelTimes.slice(0, 3).forEach((sv) => vtMarkers.push({ t: sv.t, val: sv.v, color: '#22C55E', label: `vA=vB (${Core.fmt(sv.t, 1)}s)` }));
      }

      if (p.graphView === 'both') {
        const halfW = (w - pad * 3) * 0.5;
        Graph.drawKinematicGraph(ctx, { x: pad, y: gY, w: halfW, h: gH }, [
          { points: seriesA.x, color: th.actorA, label: 'x_A(t)' },
          { points: seriesB.x, color: th.actorB, label: 'x_B(t)' }
        ], { sc: sc * 0.94, theme: th, xMin: 0, xMax: p.tMax, xLabel: 't (s)', yLabel: 'x (m)', cursorT: t, markers: xtMarkers });

        Graph.drawKinematicGraph(ctx, { x: pad * 2 + halfW, y: gY, w: halfW, h: gH }, [
          { points: seriesA.v, color: th.actorA, label: 'v_A(t)' },
          { points: seriesB.v, color: th.actorB, label: 'v_B(t)' }
        ], { sc: sc * 0.94, theme: th, xMin: 0, xMax: p.tMax, xLabel: 't (s)', yLabel: 'v (m/s)', cursorT: t, markers: vtMarkers });
      } else if (p.graphView === 'xt') {
        Graph.drawKinematicGraph(ctx, { x: pad, y: gY, w: w - pad * 2, h: gH }, [
          { points: seriesA.x, color: th.actorA, label: 'Xe A' },
          { points: seriesB.x, color: th.actorB, label: 'Xe B' }
        ], { sc, theme: th, xMin: 0, xMax: p.tMax, xLabel: 't (s)', yLabel: 'x (m)', cursorT: t, markers: xtMarkers });
      } else {
        Graph.drawKinematicGraph(ctx, { x: pad, y: gY, w: w - pad * 2, h: gH }, [
          { points: seriesA.v, color: th.actorA, label: 'v_A(t)' },
          { points: seriesB.v, color: th.actorB, label: 'v_B(t)' }
        ], { sc, theme: th, xMin: 0, xMax: p.tMax, xLabel: 't (s)', yLabel: 'v (m/s)', cursorT: t, markers: vtMarkers });
      }
    }

    // Readout
    const lines = [];
    if (hideAns) {
      lines.push(`A(x₀=${p.carA.x0}, v₀=${p.carA.v0}, a=${p.carA.a}) | B(x₀=${p.carB.x0}, v₀=${p.carB.v0}, a=${p.carB.a}) — Đáp số đang ẩn`);
    } else {
      const mTxt = sol.meetings.length > 0
        ? sol.meetings.map((m, i) => `G${i + 1}: t=${Core.fmt(m.t, 3)}s, x=${Core.fmt(m.x, 2)}m`).join(' | ')
        : `Không gặp nhau trên [0; ${p.tMax}s] ⇒ D_min = ${Core.fmt(sol.minDist.dist, 2)} m tại t = ${Core.fmt(sol.minDist.t, 2)} s`;
      lines.push(`Gặp nhau: ${mTxt}`);
      const svTxt = sol.sameVelTimes.length > 0 ? ` | Cùng v tại t=${Core.fmt(sol.sameVelTimes[0].t, 2)}s (v=${Core.fmt(sol.sameVelTimes[0].v, 1)} m/s)` : '';
      lines.push(`Tại t=${Core.fmt(t, 2)}s: x_A=${Core.fmt(stateA.x, 1)}m (v=${Core.fmt(stateA.v, 1)}), x_B=${Core.fmt(stateB.x, 1)}m (v=${Core.fmt(stateB.v, 1)})${svTxt}`);
    }
    Rnd.drawReadout(ctx, pad, h - 66 * sc, w - pad * 2, lines, th, sc);
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn tổ hợp bài toán (8 mẫu):', [
        { key: 'uni_ndd', label: '1. Xe A NDD đuổi Xe B thẳng đều (TK-15)' },
        { key: 'two_meetings', label: '2. Hai xe gặp nhau 2 lần (Đều vs NDD)' },
        { key: 'min_dist_chase', label: '3. Không gặp — Tìm D_min tại vA = vB' },
        { key: 'uni_cdd_stop', label: '4. Xe B phanh dừng trước khi Xe A tới' },
        { key: 'cdd_cdd_opp', label: '5. Hai xe CDD ngược chiều (tránh va chạm)' },
        { key: 'ndd_ndd_opp', label: '6. Hai xe NDD chạy ngược chiều gặp nhau' },
        { key: 'staggered_acc', label: '7. Hai xe BĐĐ xuất phát lệch thời điểm' },
        { key: 'target_dist_acc', label: '8. Tìm các thời điểm 2 xe cách nhau D' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (isVisible('car_a_params')) {
      container.appendChild(P.createTouchSlider({
        label: 'Xe A — x₀A', value: p.carA.x0, min: -100, max: 200, step: 5, unit: 'm',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { carA: { ...obj.params.carA, x0: v } }); helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: 'Xe A — v₀A', value: p.carA.v0, min: -30, max: 30, step: 1, unit: 'm/s',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { carA: { ...obj.params.carA, v0: v } }); helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: 'Xe A — Gia tốc a_A', value: p.carA.a, min: -8, max: 8, step: 0.5, unit: 'm/s²',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { carA: { ...obj.params.carA, a: v } }); helpers.redraw(); }
      }));
    }

    if (isVisible('car_b_params')) {
      container.appendChild(P.createTouchSlider({
        label: 'Xe B — x₀B', value: p.carB.x0, min: -100, max: 200, step: 5, unit: 'm',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { carB: { ...obj.params.carB, x0: v } }); helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: 'Xe B — v₀B', value: p.carB.v0, min: -30, max: 30, step: 1, unit: 'm/s',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { carB: { ...obj.params.carB, v0: v } }); helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: 'Xe B — Gia tốc a_B', value: p.carB.a, min: -8, max: 8, step: 0.5, unit: 'm/s²',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { carB: { ...obj.params.carB, a: v } }); helpers.redraw(); }
      }));
    }

    if (isVisible('graph_view')) {
      container.appendChild(P.createSelectChips('📈 Đồ thị:', [
        { key: 'both', label: 'Song song x-t & v-t' },
        { key: 'xt', label: 'Chỉ x – t' },
        { key: 'vt', label: 'Chỉ v – t' }
      ], p.graphView, (gv) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { graphView: gv });
        helpers.redraw(); helpers.rerenderPanel();
      }, 3));
    }
  }

  return {
    id: 'kin09_two_cars_acc',
    shapeId: 'vl10_kin_09',
    title: '🏎️ Hai xe biến đổi đều (KIN09)',
    minW: 480, minH: 330, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, solveTwoCarsAccel, getEvents,
    createDefaultState, step, draw, renderControls
  };
});
