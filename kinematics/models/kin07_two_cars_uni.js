/**
 * NKPdf Kinematics Model KIN07 — Hai / Ba xe chuyển động thẳng đều (Bài 7 — SGK VL10 KNTT)
 * Full 14 textbook forms:
 *   1. opp_approach  (TK-04: Ngược chiều tiến lại gần)
 *   2. opp_apart     (Ngược chiều đi xa nhau)
 *   3. same_catch    (TK-05: Cùng chiều đuổi kịp)
 *   4. same_no_catch (TB-05: Cùng chiều không đuổi kịp / cùng v)
 *   5. same_start    (Cùng vị trí xuất phát)
 *   6. staggered     (TB-08: Xuất phát lệch giờ t0A != t0B)
 *   7. head_start    (Xe sau đuổi khi xe trước đã đi trước 1 đoạn)
 *   8. pass_continue (Gặp nhau rồi tiếp tục đi)
 *   9. turnaround    (TB-07: 1 xe đi rồi quay lại -> gặp 2 lần!)
 *  10. with_rest     (TB-11: Có thời gian nghỉ giữa chặng)
 *  11. target_dist   (Tìm các thời điểm 2 xe cách nhau khoảng D)
 *  12. three_cars    (3 xe A, B, C cùng chuyển động)
 *  13. perp_2d       (2 xe trên 2 đường vuông góc 2D — giải chính xác t* & D_min)
 *  14. circular      (2 xe trên đường tròn chu vi C — các lần gặp tuần hoàn)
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
    root.NKKinematicsModels.kin07_two_cars_uni = api;
    root.NKKinematicsModels.vl10_kin_07 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Motion, Events, Graph, TimeCtrl, Rnd, Vehicle) {
  'use strict';

  function makePreset(presetId) {
    const map = {
      opp_approach: {
        preset: 'opp_approach', unitMode: 'kmh', tMax: 4, targetD: 30, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 40, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 40, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 120, v0: -20, t0: 0, stages: [{ type: 'uniform', duration: 4, v: -20, a: 0 }] }
        ]
      },
      opp_apart: {
        preset: 'opp_apart', unitMode: 'kmh', tMax: 4, targetD: 120, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 20, v0: -30, t0: 0, stages: [{ type: 'uniform', duration: 4, v: -30, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 40, v0: 45, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 45, a: 0 }] }
        ]
      },
      same_catch: {
        preset: 'same_catch', unitMode: 'kmh', tMax: 4.5, targetD: 20, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 60, t0: 0, stages: [{ type: 'uniform', duration: 4.5, v: 60, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 60, v0: 40, t0: 0, stages: [{ type: 'uniform', duration: 4.5, v: 40, a: 0 }] }
        ]
      },
      same_no_catch: {
        preset: 'same_no_catch', unitMode: 'kmh', tMax: 4, targetD: 50, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 40, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 40, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 50, v0: 40, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 40, a: 0 }] }
        ]
      },
      same_start: {
        preset: 'same_start', unitMode: 'si', tMax: 10, targetD: 40, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 15, t0: 0, stages: [{ type: 'uniform', duration: 10, v: 15, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 0, v0: 10, t0: 0, stages: [{ type: 'uniform', duration: 10, v: 10, a: 0 }] }
        ]
      },
      staggered: {
        preset: 'staggered', unitMode: 'kmh', tMax: 5, targetD: 20, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 40, t0: 0, stages: [{ type: 'uniform', duration: 5, v: 40, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 0, v0: 60, t0: 1, stages: [{ type: 'uniform', duration: 4, v: 60, a: 0 }] }
        ]
      },
      head_start: {
        preset: 'head_start', unitMode: 'kmh', tMax: 4, targetD: 25, circC: 400,
        actors: [
          { id: 'A', label: 'Xe đi trước', x0: 30, v0: 35, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 35, a: 0 }] },
          { id: 'B', label: 'Xe đuổi theo', x0: 0, v0: 50, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 50, a: 0 }] }
        ]
      },
      pass_continue: {
        preset: 'pass_continue', unitMode: 'kmh', tMax: 5, targetD: 40, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 50, t0: 0, stages: [{ type: 'uniform', duration: 5, v: 50, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 90, v0: -40, t0: 0, stages: [{ type: 'uniform', duration: 5, v: -40, a: 0 }] }
        ]
      },
      turnaround: {
        preset: 'turnaround', unitMode: 'si', tMax: 12, targetD: 20, circC: 400,
        actors: [
          {
            id: 'A', label: 'Xe A (quay đầu)', x0: 0, v0: 15, t0: 0,
            stages: [
              { type: 'uniform', duration: 5, v: 15, a: 0 },
              { type: 'uniform', duration: 7, v: -12, a: 0 }
            ]
          },
          { id: 'B', label: 'Xe B', x0: 40, v0: 5, t0: 0, stages: [{ type: 'uniform', duration: 12, v: 5, a: 0 }] }
        ]
      },
      with_rest: {
        preset: 'with_rest', unitMode: 'kmh', tMax: 5, targetD: 20, circC: 400,
        actors: [
          {
            id: 'A', label: 'Xe A (có nghỉ)', x0: 0, v0: 60, t0: 0,
            stages: [
              { type: 'uniform', duration: 1, v: 60, a: 0 },
              { type: 'rest', duration: 1, v: 0, a: 0 },
              { type: 'uniform', duration: 3, v: 60, a: 0 }
            ]
          },
          { id: 'B', label: 'Xe B', x0: 0, v0: 40, t0: 0, stages: [{ type: 'uniform', duration: 5, v: 40, a: 0 }] }
        ]
      },
      target_dist: {
        preset: 'target_dist', unitMode: 'kmh', tMax: 4, targetD: 30, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 40, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 40, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 120, v0: -20, t0: 0, stages: [{ type: 'uniform', duration: 4, v: -20, a: 0 }] }
        ]
      },
      three_cars: {
        preset: 'three_cars', unitMode: 'kmh', tMax: 4, targetD: 20, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 50, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 50, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 40, v0: 30, t0: 0, stages: [{ type: 'uniform', duration: 4, v: 30, a: 0 }] },
          { id: 'C', label: 'Xe C', x0: 140, v0: -20, t0: 0, stages: [{ type: 'uniform', duration: 4, v: -20, a: 0 }] }
        ]
      },
      perp_2d: {
        preset: 'perp_2d', unitMode: 'si', tMax: 15, targetD: 50, circC: 400,
        // Car A on Ox: xA(t) = x0A + vA*t; Car B on Oy: yB(t) = y0B + vB*t
        actors: [
          { id: 'A', label: 'Xe A (trục Ox)', x0: -80, v0: 10, t0: 0, stages: [{ type: 'uniform', duration: 15, v: 10, a: 0 }] },
          { id: 'B', label: 'Xe B (trục Oy)', x0: -60, v0: 10, t0: 0, stages: [{ type: 'uniform', duration: 15, v: 10, a: 0 }] }
        ]
      },
      circular: {
        preset: 'circular', unitMode: 'si', tMax: 60, targetD: 50, circC: 400,
        actors: [
          { id: 'A', label: 'Xe A', x0: 0, v0: 25, t0: 0, stages: [{ type: 'uniform', duration: 60, v: 25, a: 0 }] },
          { id: 'B', label: 'Xe B', x0: 100, v0: 15, t0: 0, stages: [{ type: 'uniform', duration: 60, v: 15, a: 0 }] }
        ]
      }
    };
    return map[presetId] || map.opp_approach;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '14 dạng bài Hai / Ba xe thẳng đều', defaultBasic: true },
    { id: 'unit_mode', label: 'Hệ đơn vị (km, h, km/h ↔ m, s, m/s)', defaultBasic: true },
    { id: 'cars_params', label: 'Chỉnh x₀, v, t₀ của Xe A & Xe B, khoảng cách D', defaultBasic: true }
  ];

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'opp_approach');
    const p = { ...base, ...(raw || {}) };
    p.unitMode = p.unitMode === 'si' ? 'si' : 'kmh';
    p.tMax = Core.clamp(Core.safeNum(p.tMax, base.tMax), 1, 120);
    p.targetD = Core.clamp(Core.safeNum(p.targetD, base.targetD), 0, 500);
    p.circC = Core.clamp(Core.safeNum(p.circC, 400), 50, 2000);
    const srcActors = Array.isArray(p.actors) && p.actors.length >= 2 ? p.actors : base.actors;
    p.actors = srcActors.slice(0, 3).map((a, i) => {
      const stages = Array.isArray(a.stages) && a.stages.length > 0
        ? a.stages.map((s) => ({ type: s.type || 'uniform', duration: Math.max(0.1, Core.safeNum(s.duration, p.tMax)), v: Core.safeNum(s.v, a.v0 || 0), a: 0 }))
        : [{ type: 'uniform', duration: p.tMax, v: Core.safeNum(a.v0, 0), a: 0 }];
      return {
        id: a.id || ['A', 'B', 'C'][i],
        label: a.label || `Xe ${['A', 'B', 'C'][i]}`,
        x0: Core.clamp(Core.safeNum(a.x0, 0), -500, 500),
        v0: Core.clamp(Core.safeNum(a.v0, stages[0].v), -150, 150),
        t0: Core.clamp(Core.safeNum(a.t0, 0), 0, Math.max(0, p.tMax - 0.5)),
        stages
      };
    });
    return p;
  }

  function solveMultiCarsUniform(objOrParams, tEval) {
    const p = validateParams(objOrParams && objOrParams.params ? objOrParams.params : objOrParams);
    const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, p.tMax);

    // Special 2D perpendicular roads solver
    if (p.preset === 'perp_2d') {
      const x0 = p.actors[0].x0, vA = p.actors[0].v0;
      const y0 = p.actors[1].x0, vB = p.actors[1].v0;
      const denom = vA * vA + vB * vB;
      const tStarRaw = denom > 1e-12 ? -(x0 * vA + y0 * vB) / denom : 0;
      const tMin = Core.clamp(tStarRaw, 0, p.tMax);
      const xMinA = x0 + vA * tMin, yMinB = y0 + vB * tMin;
      const dMin = Math.hypot(xMinA, yMinB);
      const xA = x0 + vA * t, yB = y0 + vB * t;
      const dNow = Math.hypot(xA, yB);
      return {
        kind: 'perp_2d', p, t, xA, yB, dNow,
        minDist: { t: tMin, d: dMin, xA: xMinA, yB: yMinB },
        meetings: dMin < 1e-6 ? [{ t: tMin, x: 0, pair: 'A–B' }] : [],
        targetDistEvents: []
      };
    }

    // Special circular track periodic meetings solver
    if (p.preset === 'circular') {
      const C = p.circC;
      const x0A = p.actors[0].x0, vA = p.actors[0].v0;
      const x0B = p.actors[1].x0, vB = p.actors[1].v0;
      const dv = vA - vB;
      const meetings = [];
      if (Math.abs(dv) > 1e-9) {
        // (x0A - x0B) + dv * t = k * C
        const dx0 = x0A - x0B;
        const kMin = Math.floor((dx0 + Math.min(0, dv * p.tMax)) / C) - 1;
        const kMax = Math.ceil((dx0 + Math.max(0, dv * p.tMax)) / C) + 1;
        for (let k = kMin; k <= kMax; k++) {
          const tm = (k * C - dx0) / dv;
          if (tm >= 1e-6 && tm <= p.tMax + 1e-6) {
            const sMod = (((x0A + vA * tm) % C) + C) % C;
            meetings.push({ t: tm, x: sMod, pair: 'A–B', lapIndex: meetings.length + 1 });
          }
        }
        meetings.sort((a, b) => a.t - b.t);
      }
      const sA = (((x0A + vA * t) % C) + C) % C;
      const sB = (((x0B + vB * t) % C) + C) % C;
      const arcDiff = Math.abs(sA - sB);
      const dNow = Math.min(arcDiff, C - arcDiff);
      return {
        kind: 'circular', p, t, C, sA, sB, dNow,
        meetings,
        minDist: meetings.length > 0 ? { t: meetings[0].t, d: 0 } : { t: 0, d: dNow },
        targetDistEvents: []
      };
    }

    // Standard 1D multi-car (2 or 3 cars) compiled with exact analytical pair solver!
    const compiled = p.actors.map((a) => Motion.compileActor({ ...a, zeroVelPolicy: 'reverse' }, p.tMax));
    const states = compiled.map((c) => Motion.evaluateActor(c, t));
    const series = compiled.map((c) => Motion.sampleSeries(c, p.tMax, 100));

    const pairResults = [];
    const meetings = [];
    const targetDistEvents = [];
    let globalMinDist = { t: 0, d: Infinity, pair: 'A–B' };

    for (let i = 0; i < compiled.length; i++) {
      for (let j = i + 1; j < compiled.length; j++) {
        const pairName = `${p.actors[i].id}–${p.actors[j].id}`;
        const ev = Events.solvePairEvents(compiled[i], compiled[j], p.tMax, { targetDist: p.targetD });
        pairResults.push({ i, j, pair: pairName, ...ev });
        for (const m of (ev.meetings || [])) meetings.push({ ...m, pair: pairName });
        for (const td of (ev.targetDistTimes || [])) targetDistEvents.push({ ...td, pair: pairName });
        if (ev.minDist && ev.minDist.dist < globalMinDist.d) {
          globalMinDist = { t: ev.minDist.t, d: ev.minDist.dist, xA: ev.minDist.xA, xB: ev.minDist.xB, pair: pairName };
        }
      }
    }
    meetings.sort((a, b) => a.t - b.t);
    targetDistEvents.sort((a, b) => a.t - b.t);

    return {
      kind: '1d', p, t, compiled, states, series, pairResults, meetings, targetDistEvents,
      minDist: globalMinDist,
      coincidentIntervals: pairResults.flatMap((r) => r.coincidentIntervals || [])
    };
  }

  function getEvents(obj) {
    const sol = solveMultiCarsUniform(obj, 0);
    const out = [];
    for (const m of sol.meetings) {
      out.push({ t: m.t, label: `Gặp nhau ${m.pair} (t=${Core.fmt(m.t, 2)})` });
    }
    if (sol.kind === 'perp_2d' && sol.minDist) {
      out.push({ t: sol.minDist.t, label: `Khoảng cách nhỏ nhất D_min=${Core.fmt(sol.minDist.d, 1)} m` });
    }
    return out;
  }

  function createDefaultState(cx, cy, style) {
    const w = 660, h = 430;
    const p = validateParams({ preset: 'opp_approach' });
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin07_two_cars_uni',
      shapeId: 'vl10_kin_07',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 460, minH: 320, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: p.tMax, isRunning: false, playSpeed: 0.6, pauseAtEvents: true,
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

  function drawPerp2D(ctx, sol, w, h, sc, th, hideAns) {
    const { p, t, xA, yB, dNow, minDist } = sol;
    const pad = 18 * sc;
    const stage = { x: pad, y: 46 * sc, w: w - pad * 2, h: h - 122 * sc };
    const cx = stage.x + stage.w * 0.52;
    const cy = stage.y + stage.h * 0.56;
    const maxCoord = Math.max(60, Math.abs(p.actors[0].x0), Math.abs(p.actors[0].x0 + p.actors[0].v0 * p.tMax), Math.abs(p.actors[1].x0), Math.abs(p.actors[1].x0 + p.actors[1].v0 * p.tMax)) * 1.15;
    const scale = Math.min(stage.w * 0.42, stage.h * 0.42) / maxCoord;

    ctx.save();
    ctx.fillStyle = th.isLight ? 'rgba(248,250,252,0.92)' : 'rgba(15,23,42,0.55)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    ctx.strokeStyle = th.cardBorder; ctx.lineWidth = 1.2 * sc;
    ctx.strokeRect(stage.x, stage.y, stage.w, stage.h);

    // Perpendicular roads Ox & Oy
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2 * sc;
    ctx.beginPath();
    ctx.moveTo(stage.x + 16 * sc, cy); ctx.lineTo(stage.x + stage.w - 16 * sc, cy);
    ctx.moveTo(cx, stage.y + stage.h - 14 * sc); ctx.lineTo(cx, stage.y + 16 * sc);
    ctx.stroke();

    const ax = cx + xA * scale, ay = cy;
    const bx = cx, by = cy - yB * scale;

    // Distance line AB
    ctx.strokeStyle = th.disp; ctx.lineWidth = 2 * sc; ctx.setLineDash([5 * sc, 3 * sc]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = th.disp; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(hideAns ? 'D(t)' : `D = ${Core.fmt(dNow, 1)} m`, (ax + bx) * 0.5 + 18 * sc, (ay + by) * 0.5 - 8 * sc);

    // Cars A & B
    ctx.fillStyle = th.actorA; ctx.beginPath(); ctx.arc(ax, ay, 7.5 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = th.actorB; ctx.beginPath(); ctx.arc(bx, by, 7.5 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = th.primary; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText('Xe A', ax, ay - 12 * sc);
    ctx.fillText('Xe B', bx + 20 * sc, by);
    ctx.fillText('O (Ngã tư)', cx + 28 * sc, cy + 12 * sc);
    ctx.restore();

    const lines = hideAns
      ? [`Hai xe chạy trên hai đường thẳng vuông góc Ox, Oy (Đáp số đang ẩn).`]
      : [
        `D(t) = √(x_A² + y_B²) | Tại t = ${Core.fmt(t, 2)} s: x_A = ${Core.fmt(xA, 1)} m, y_B = ${Core.fmt(yB, 1)} m ⇒ D = ${Core.fmt(dNow, 2)} m`,
        `Khoảng cách ngắn nhất: D_min = ${Core.fmt(minDist.d, 2)} m tại t* = ${Core.fmt(minDist.t, 2)} s`
      ];
    Rnd.drawReadout(ctx, pad, h - 66 * sc, w - pad * 2, lines, th, sc);
  }

  function drawCircular(ctx, sol, w, h, sc, th, hideAns) {
    const { C, sA, sB, dNow, meetings, t } = sol;
    const pad = 18 * sc;
    const stage = { x: pad, y: 46 * sc, w: w - pad * 2, h: h - 122 * sc };
    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.5;
    const R = Math.min(stage.w, stage.h) * 0.38;

    ctx.save();
    ctx.fillStyle = th.isLight ? 'rgba(248,250,252,0.92)' : 'rgba(15,23,42,0.55)';
    ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    ctx.strokeStyle = th.cardBorder; ctx.lineWidth = 1.2 * sc;
    ctx.strokeRect(stage.x, stage.y, stage.w, stage.h);

    ctx.strokeStyle = th.axis; ctx.lineWidth = 3 * sc;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    const ptOn = (s) => {
      const ang = -Math.PI / 2 + (s / C) * Math.PI * 2;
      return { x: cx + R * Math.cos(ang), y: cy + R * Math.sin(ang) };
    };
    const pA = ptOn(sA), pB = ptOn(sB);
    ctx.fillStyle = th.actorA; ctx.beginPath(); ctx.arc(pA.x, pA.y, 8 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = th.actorB; ctx.beginPath(); ctx.arc(pB.x, pB.y, 8 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = th.primary; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('A', pA.x, pA.y - 13 * sc);
    ctx.fillText('B', pB.x, pB.y + 15 * sc);
    ctx.fillStyle = th.muted;
    ctx.fillText(`Đường tròn chu vi C = ${Core.fmt(C, 0)} m`, cx, cy);
    ctx.restore();

    const meetTxt = meetings.length > 0
      ? meetings.slice(0, 4).map((m) => `t=${Core.fmt(m.t, 1)}s`).join(', ') + (meetings.length > 4 ? '…' : '')
      : 'Không gặp nhau trong T';
    const lines = hideAns
      ? [`Đường tròn chu vi C = ${Core.fmt(C, 0)} m (Đáp số số lần gặp đang ẩn).`]
      : [
        `t = ${Core.fmt(t, 2)} s | Cung ngắn nhất giữa A & B: Δs = ${Core.fmt(dNow, 1)} m`,
        `Tìm thấy ${meetings.length} lần gặp trên [0; ${Core.fmt(sol.p.tMax, 0)} s]: ${meetTxt}`
      ];
    Rnd.drawReadout(ctx, pad, h - 66 * sc, w - pad * 2, lines, th, sc);
  }

  function draw(ctx, obj, th) {
    const sol = solveMultiCarsUniform(obj, obj.time || 0);
    const { p, t } = sol;
    obj.tMax = p.tMax;
    const w = obj.w || 660, h = obj.h || 430;
    const sc = Core.clamp(Math.min(w / 660, h / 430), 0.72, 1.55);
    const layers = obj.layers || {};
    const hideAns = obj.teachMode === 'construct' || layers.showResults === false;
    const uDist = p.unitMode === 'kmh' ? 'km' : 'm';
    const uTime = p.unitMode === 'kmh' ? 'h' : 's';
    const uVel = p.unitMode === 'kmh' ? 'km/h' : 'm/s';

    Rnd.drawFrame(ctx, w, h, 'KIN07 · HAI / BA XE CHUYỂN ĐỘNG THẲNG ĐỀU (14 DẠNG)', th, sc, `t = ${Core.fmt(t, 2)} ${uTime}`);

    if (sol.kind === 'perp_2d') { drawPerp2D(ctx, sol, w, h, sc, th, hideAns); return; }
    if (sol.kind === 'circular') { drawCircular(ctx, sol, w, h, sc, th, hideAns); return; }

    const pad = 18 * sc;
    const showGraph = layers.showGraph !== false;
    const axisY = showGraph ? 112 * sc : h * 0.45;
    const allX = sol.series.flatMap((sr) => sr.x.map((q) => q.val));
    const minX = Math.min(0, ...allX) - 10;
    const maxX = Math.max(40, ...allX) + 10;

    const axMap = Rnd.drawAxis1D(ctx, pad + 18 * sc, w - pad - 48 * sc, axisY, minX, maxX, { sc, theme: th, axisLabel: `x (${uDist})`, unit: uDist });
    const cols = [th.actorA, th.actorB, th.actorC];

    // Draw meeting flags on road
    if (!hideAns && layers.showEvents !== false) {
      for (const m of sol.meetings) {
        const mx = axMap.valToPx(m.x);
        ctx.save();
        ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
        ctx.beginPath(); ctx.moveTo(mx, axisY - 46 * sc); ctx.lineTo(mx, axisY + 6 * sc); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(mx, axisY, 4.5 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // Draw each car stacked slightly if close so none obscures another
    sol.states.forEach((st, idx) => {
      const cx = axMap.valToPx(st.x);
      const laneY = axisY - 2 * sc - (idx === 1 ? 18 * sc : (idx === 2 ? 36 * sc : 0));
      Vehicle.drawCar(ctx, cx, laneY, {
        sc: sc * 0.86, fill: cols[idx], badge: p.actors[idx].id,
        facing: st.v < -1e-6 ? -1 : 1, distM: st.s
      });
    });

    // Instantaneous separation bracket between A & B
    const xAPx = axMap.valToPx(sol.states[0].x);
    const xBPx = axMap.valToPx(sol.states[1].x);
    const distAB = Math.abs(sol.states[0].x - sol.states[1].x);
    if (Math.abs(xAPx - xBPx) > 10 * sc) {
      ctx.save();
      ctx.strokeStyle = th.disp; ctx.lineWidth = 1.5 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(xAPx, axisY + 20 * sc); ctx.lineTo(xBPx, axisY + 20 * sc); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = th.disp; ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(hideAns ? 'd_AB' : `d_AB = ${Core.fmt(distAB, 1)} ${uDist}`, (xAPx + xBPx) * 0.5, axisY + 30 * sc);
      ctx.restore();
    }

    // Synchronized x-t graph
    if (showGraph) {
      const gBox = { x: pad, y: axisY + 36 * sc, w: w - pad * 2, h: h - axisY - 108 * sc };
      const seriesList = sol.series.map((sr, idx) => ({
        points: sr.x, color: cols[idx], label: p.actors[idx].label
      }));
      const markers = (!hideAns && layers.showEvents !== false)
        ? sol.meetings.slice(0, 6).map((m) => ({
          t: m.t, val: m.x, color: '#FACC15',
          label: `G(${Core.fmt(m.t, 2)}; ${Core.fmt(m.x, 1)})`, dashedDrop: true
        }))
        : [];
      Graph.drawKinematicGraph(ctx, gBox, seriesList, {
        sc, theme: th, xMin: 0, xMax: p.tMax, xLabel: `t (${uTime})`, yLabel: `x (${uDist})`, cursorT: t, markers
      });
    }

    // Readout card
    const lines = [];
    if (hideAns) {
      lines.push(`A: x₀=${Core.fmt(p.actors[0].x0, 0)}, v=${Core.fmt(p.actors[0].v0, 0)} ${uVel} | B: x₀=${Core.fmt(p.actors[1].x0, 0)}, v=${Core.fmt(p.actors[1].v0, 0)} ${uVel} (Đáp số đang ẩn)`);
    } else {
      const meetSummary = sol.coincidentIntervals.length > 0
        ? `Hai xe đi trùng vị trí nhau suốt khoảng [${Core.fmt(sol.coincidentIntervals[0].t0, 1)}; ${Core.fmt(sol.coincidentIntervals[0].t1, 1)}] ${uTime}`
        : (sol.meetings.length > 0
          ? sol.meetings.slice(0, 3).map((m) => `${m.pair}: t=${Core.fmt(m.t, 2)} ${uTime}, x=${Core.fmt(m.x, 1)} ${uDist}`).join(' | ')
          : `Không gặp nhau trên [0; ${Core.fmt(p.tMax, 1)} ${uTime}] (D_min = ${Core.fmt(sol.minDist.d, 1)} ${uDist})`);
      lines.push(`Gặp nhau: ${meetSummary}`);
      if (p.preset === 'target_dist' && sol.targetDistEvents.length > 0) {
        const tdTxt = sol.targetDistEvents.slice(0, 4).map((e) => `t=${Core.fmt(e.t, 2)} ${uTime}`).join(', ');
        lines.push(`Cách nhau D = ${Core.fmt(p.targetD, 0)} ${uDist} tại: ${tdTxt}`);
      } else {
        lines.push(`Tại t=${Core.fmt(t, 2)} ${uTime}: x_A=${Core.fmt(sol.states[0].x, 1)}, x_B=${Core.fmt(sol.states[1].x, 1)} ${uDist} | |x_A−x_B|=${Core.fmt(distAB, 1)} ${uDist}`);
      }
    }
    Rnd.drawReadout(ctx, pad, h - 64 * sc, w - pad * 2, lines, th, sc);
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const uDist = p.unitMode === 'kmh' ? 'km' : 'm';
    const uTime = p.unitMode === 'kmh' ? 'h' : 's';
    const uVel = p.unitMode === 'kmh' ? 'km/h' : 'm/s';

    if (isVisible('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn dạng bài (14 dạng):', [
        { key: 'opp_approach', label: '1. Ngược chiều tiến lại gần (TK-04)' },
        { key: 'same_catch', label: '2. Cùng chiều đuổi kịp (TK-05)' },
        { key: 'opp_apart', label: '3. Ngược chiều đi xa nhau' },
        { key: 'same_no_catch', label: '4. Cùng chiều không đuổi kịp (vA = vB)' },
        { key: 'same_start', label: '5. Cùng vị trí xuất phát' },
        { key: 'staggered', label: '6. Xuất phát lệch thời điểm (t₀A ≠ t₀B)' },
        { key: 'head_start', label: '7. Xe sau đuổi xe đi trước 1 đoạn' },
        { key: 'pass_continue', label: '8. Gặp nhau rồi tiếp tục chuyển động' },
        { key: 'turnaround', label: '9. Một xe quay đầu (gặp 2 lần)' },
        { key: 'with_rest', label: '10. Một xe có thời gian dừng nghỉ' },
        { key: 'target_dist', label: '11. Tìm thời điểm cách nhau khoảng D' },
        { key: 'three_cars', label: '12. Ba xe chuyển động đồng thời' },
        { key: 'perp_2d', label: '13. Hai xe trên 2 đường vuông góc 2D' },
        { key: 'circular', label: '14. Hai xe trên đường tròn (gặp tuần hoàn)' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (isVisible('unit_mode')) {
      container.appendChild(P.createSelectChips('📐 Hệ đơn vị:', [
        { key: 'kmh', label: 'km · h · km/h' },
        { key: 'si', label: 'm · s · m/s' }
      ], p.unitMode, (u) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { unitMode: u });
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }

    if (isVisible('cars_params')) {
      const updateActor = (idx, patch, commit) => {
        if (commit) helpers.commitUndo();
        const next = obj.params.actors.map((a, i) => {
          if (i !== idx) return a;
          const na = { ...a, ...patch };
          if (patch.v0 != null && na.stages.length === 1) {
            na.stages = [{ ...na.stages[0], v: patch.v0 }];
          }
          return na;
        });
        Core.syncParamsInPlace(obj, validateParams, { actors: next });
        helpers.redraw();
      };
      container.appendChild(P.createTouchSlider({
        label: `Xe A — Tọa độ đầu x₀A`, value: p.actors[0].x0, min: -120, max: 200, step: 5, unit: uDist,
        onChange: (v, c) => updateActor(0, { x0: v }, c)
      }));
      container.appendChild(P.createTouchSlider({
        label: `Xe A — Vận tốc v_A`, value: p.actors[0].v0, min: -80, max: 100, step: 5, unit: uVel,
        onChange: (v, c) => updateActor(0, { v0: v }, c)
      }));
      container.appendChild(P.createTouchSlider({
        label: `Xe B — Tọa độ đầu x₀B`, value: p.actors[1].x0, min: -120, max: 200, step: 5, unit: uDist,
        onChange: (v, c) => updateActor(1, { x0: v }, c)
      }));
      container.appendChild(P.createTouchSlider({
        label: `Xe B — Vận tốc v_B`, value: p.actors[1].v0, min: -80, max: 100, step: 5, unit: uVel,
        onChange: (v, c) => updateActor(1, { v0: v }, c)
      }));
      if (p.preset === 'staggered') {
        container.appendChild(P.createTouchSlider({
          label: `Xe B — Xuất phát muộn t₀B`, value: p.actors[1].t0, min: 0, max: Math.max(0.5, p.tMax - 1), step: 0.25, unit: uTime,
          onChange: (v, c) => updateActor(1, { t0: v }, c)
        }));
      }
      if (p.preset === 'target_dist') {
        container.appendChild(P.createTouchSlider({
          label: `Khoảng cách mục tiêu D`, value: p.targetD, min: 5, max: 150, step: 5, unit: uDist,
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { targetD: v }); helpers.redraw(); }
        }));
      }
      if (p.preset === 'circular') {
        container.appendChild(P.createTouchSlider({
          label: `Chu vi đường tròn C`, value: p.circC, min: 100, max: 1000, step: 50, unit: 'm',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { circC: v }); helpers.redraw(); }
        }));
      }
    }
  }

  return {
    id: 'kin07_two_cars_uni',
    shapeId: 'vl10_kin_07',
    title: '🚗🚗 Hai / Ba xe thẳng đều (KIN07)',
    minW: 460, minH: 320, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, solveMultiCarsUniform, getEvents,
    createDefaultState, step, draw, renderControls
  };
});
