/**
 * NKPdf Kinematics Model KIN04 — Bài toán Thuyền – Nước – Bờ (Bài 5 — SGK VL10 KNTT)
 * Full 12 textbook forms:
 *   1D River (7 forms): downstream, upstream, round_trip, raft_drift, two_boats_1d, boat_meets_raft, find_water_speed
 *   2D Crossing (5 forms): perp_bank (TK-09), direct_across (TK-10), custom_angle, fastest_time, min_distance (incl. v_t < v_n!)
 * Strict physics invariants:
 *   - Boat hull ALWAYS points strictly along v_{t/n} (heading), NEVER falsely aligned with v_{t/b} when v_n > 0!
 *   - Dashed trajectory line from A to C follows v_{t/b} (shore velocity).
 *   - Interactive bow handle lets teacher drag heading angle α directly on canvas!
 *   - Safe Vietnamese alerts (0 NaN/Infinity) when v_t <= v_n or v_y <= 0.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsRelVel) || (typeof require === 'function' ? require('../relative_velocity.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinCompVehicle) || (typeof require === 'function' ? require('../components/vehicle.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../../measurement/transform.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin04_river_boat = api;
    root.NKKinematicsModels.vl10_kin_04 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, RelVel, TimeCtrl, Rnd, Vehicle, Transform) {
  'use strict';

  const FORMS_1D = new Set(['downstream', 'upstream', 'round_trip', 'raft_drift', 'two_boats_1d', 'boat_meets_raft', 'find_water_speed']);

  function makePreset(presetId) {
    const map = {
      perp_bank: { preset: 'perp_bank', L: 120, S: 120, vBoat: 4, vWater: 2, vBoat2: 5, headingDeg: 0, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      direct_across: { preset: 'direct_across', L: 120, S: 120, vBoat: 5, vWater: 3, vBoat2: 5, headingDeg: 36.87, autoMode: 'direct_across', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      custom_angle: { preset: 'custom_angle', L: 120, S: 120, vBoat: 5, vWater: 2.5, vBoat2: 5, headingDeg: 25, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      fastest_time: { preset: 'fastest_time', L: 120, S: 120, vBoat: 4, vWater: 3, vBoat2: 5, headingDeg: 0, autoMode: 'fastest', vectorRule: 'triangle', tTurn: 10, tDown: 15, tUp: 30 },
      min_distance: { preset: 'min_distance', L: 120, S: 120, vBoat: 3, vWater: 5, vBoat2: 5, headingDeg: 36.87, autoMode: 'min_distance', vectorRule: 'triangle', tTurn: 10, tDown: 15, tUp: 30 },
      downstream: { preset: 'downstream', L: 120, S: 160, vBoat: 6, vWater: 2, vBoat2: 5, headingDeg: 0, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      upstream: { preset: 'upstream', L: 120, S: 120, vBoat: 6, vWater: 2, vBoat2: 5, headingDeg: 0, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      round_trip: { preset: 'round_trip', L: 120, S: 120, vBoat: 6, vWater: 2, vBoat2: 5, headingDeg: 0, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      raft_drift: { preset: 'raft_drift', L: 120, S: 100, vBoat: 0, vWater: 2.5, vBoat2: 5, headingDeg: 0, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      two_boats_1d: { preset: 'two_boats_1d', L: 120, S: 220, vBoat: 6, vWater: 2, vBoat2: 5, headingDeg: 0, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      boat_meets_raft: { preset: 'boat_meets_raft', L: 120, S: 180, vBoat: 6, vWater: 2, vBoat2: 5, headingDeg: 0, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 },
      find_water_speed: { preset: 'find_water_speed', L: 120, S: 120, vBoat: 6, vWater: 2, vBoat2: 5, headingDeg: 0, autoMode: 'manual', vectorRule: 'parallelogram', tTurn: 10, tDown: 15, tUp: 30 }
    };
    return map[presetId] || map.perp_bank;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '12 dạng bài Thuyền – Nước – Bờ', defaultBasic: true },
    { id: 'auto_solve', label: '3 chế độ giải tự động (Nhanh nhất / Đối diện / s_min)', defaultBasic: true },
    { id: 'kin_params', label: 'Chiều rộng L / Quãng đường S, v_thuyền, v_nước, góc α', defaultBasic: true },
    { id: 'vector_rule', label: 'Quy tắc vectơ (Hình bình hành / Tam giác)', defaultBasic: false }
  ];

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'perp_bank');
    const p = { ...base, ...(raw || {}) };
    p.L = Core.clamp(Core.safeNum(p.L, 120), 20, 1000);
    p.S = Core.clamp(Core.safeNum(p.S, 120), 20, 2000);
    p.vBoat = Core.clamp(Core.safeNum(p.vBoat, 4), 0, 40);
    p.vWater = Core.clamp(Core.safeNum(p.vWater, 2), 0, 30);
    p.vBoat2 = Core.clamp(Core.safeNum(p.vBoat2, 5), 0.5, 40);
    p.headingDeg = Core.clamp(Core.safeNum(p.headingDeg, 0), -85, 85);
    if (!['manual', 'fastest', 'direct_across', 'min_distance'].includes(p.autoMode)) p.autoMode = 'manual';
    p.vectorRule = p.vectorRule === 'triangle' ? 'triangle' : 'parallelogram';
    p.tTurn = Core.clamp(Core.safeNum(p.tTurn, 10), 2, 60);
    p.tDown = Core.clamp(Core.safeNum(p.tDown, 15), 2, 120);
    p.tUp = Core.clamp(Core.safeNum(p.tUp, 30), p.tDown + 0.5, 240);
    return p;
  }

  function is1D(p) {
    return FORMS_1D.has(p.preset);
  }

  function computeSolution(p) {
    if (is1D(p)) {
      const s1 = RelVel.solveRiver1D({
        mode: p.preset, S: p.S, vBoat: p.vBoat, vWater: p.vWater, vBoat2: p.vBoat2,
        tTurn: p.tTurn, tDown: p.tDown, tUp: p.tUp
      });
      const tMax = s1.tTotal || s1.tMeet || s1.t || (s1.tUp ? s1.tDown + s1.tUp : 20);
      return { kind: '1d', ...s1, tMax: Math.max(2, tMax || 20) };
    }
    const s2 = RelVel.solveRiverCrossing({
      L: p.L, vBoat: p.vBoat, vWater: p.vWater, headingDeg: p.headingDeg, autoMode: p.autoMode
    });
    return { kind: '2d', ...s2, tMax: Math.max(2, s2.t || 20) };
  }

  function getEvents(obj) {
    const p = validateParams(obj.params);
    const sol = computeSolution(p);
    if (!sol.feasible) return [];
    if (sol.kind === '2d' && sol.t) {
      return [{ t: sol.t, label: `Cập bờ C (t = ${Core.fmt(sol.t, 2)} s)` }];
    }
    if (p.preset === 'round_trip' && sol.tDown) {
      return [
        { t: sol.tDown, label: `Tới B quay đầu (${Core.fmt(sol.tDown, 1)} s)` },
        { t: sol.tTotal, label: `Về tới A (${Core.fmt(sol.tTotal, 1)} s)` }
      ];
    }
    if (p.preset === 'boat_meets_raft' && sol.tTurn) {
      return [
        { t: sol.tTurn, label: `Thuyền quay đầu (${Core.fmt(sol.tTurn, 1)} s)` },
        { t: sol.tMeet, label: `Gặp lại bè (${Core.fmt(sol.tMeet, 1)} s)` }
      ];
    }
    if (p.preset === 'two_boats_1d' && sol.tMeet) {
      return [{ t: sol.tMeet, label: `2 thuyền gặp nhau (${Core.fmt(sol.tMeet, 2)} s)` }];
    }
    return [{ t: sol.tMax, label: `Kết thúc (${Core.fmt(sol.tMax, 2)} s)` }];
  }

  function createDefaultState(cx, cy, style) {
    const w = 620, h = 390;
    const p = validateParams({ preset: 'perp_bank' });
    const sol = computeSolution(p);
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin04_river_boat',
      shapeId: 'vl10_kin_04',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 440, minH: 290, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: sol.tMax, isRunning: false, playSpeed: 1, pauseAtEvents: true,
      colorScheme: (style && style.colorScheme) || 'auto',
      layers: { showAxis: true, showPath: true, showVectors: true, showGraph: false, showStrobe: false, showTable: false, showFormula: true, showEvents: true, showResults: true },
      params: p
    };
  }

  function step(obj, dt) {
    const p = validateParams(obj.params);
    const sol = computeSolution(p);
    obj.tMax = sol.tMax;
    const res = TimeCtrl.stepObject(obj, dt, getEvents(obj));
    return res.stillRunning;
  }

  function getLayout2D(obj) {
    const w = obj.w || 620, h = obj.h || 390;
    const sc = Core.clamp(Math.min(w / 620, h / 390), 0.72, 1.55);
    const rx = 20 * sc, rw = w - 40 * sc;
    const topBankY = 58 * sc;
    const botBankY = h - 102 * sc;
    return { w, h, sc, rx, rw, topBankY, botBankY, riverH: Math.max(80 * sc, botBankY - topBankY) };
  }

  function drawRiverBackdrop(ctx, L2, vWater, t, th, sc) {
    // River water fill
    const grad = ctx.createLinearGradient(0, L2.topBankY, 0, L2.botBankY);
    grad.addColorStop(0, th.isLight ? 'rgba(56,189,248,0.18)' : 'rgba(14,116,144,0.34)');
    grad.addColorStop(0.5, th.isLight ? 'rgba(14,165,233,0.12)' : 'rgba(8,145,178,0.22)');
    grad.addColorStop(1, th.isLight ? 'rgba(56,189,248,0.18)' : 'rgba(14,116,144,0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(L2.rx, L2.topBankY, L2.rw, L2.riverH);

    // Grass banks top & bottom
    const bankH = 14 * sc;
    ctx.fillStyle = th.isLight ? 'rgba(22,163,74,0.22)' : 'rgba(34,197,94,0.25)';
    ctx.fillRect(L2.rx, L2.topBankY - bankH, L2.rw, bankH);
    ctx.fillRect(L2.rx, L2.botBankY, L2.rw, bankH);
    ctx.strokeStyle = th.isLight ? '#15803D' : '#4ADE80';
    ctx.lineWidth = 2 * sc;
    ctx.beginPath();
    ctx.moveTo(L2.rx, L2.topBankY); ctx.lineTo(L2.rx + L2.rw, L2.topBankY);
    ctx.moveTo(L2.rx, L2.botBankY); ctx.lineTo(L2.rx + L2.rw, L2.botBankY);
    ctx.stroke();

    // Animated water stream flow arrows proportional to vWater
    if (vWater > 0.05) {
      const flowShift = ((t * vWater * 22 * sc) % (84 * sc));
      ctx.save();
      ctx.strokeStyle = th.isLight ? 'rgba(3,105,161,0.38)' : 'rgba(125,211,252,0.38)';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = 1.4 * sc;
      for (let row = 0; row < 3; row++) {
        const y = L2.topBankY + L2.riverH * (0.24 + row * 0.26);
        for (let x = L2.rx + 18 * sc + flowShift; x < L2.rx + L2.rw - 24 * sc; x += 84 * sc) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 * sc, y); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + 28 * sc, y); ctx.lineTo(x + 22 * sc, y - 3 * sc); ctx.lineTo(x + 22 * sc, y + 3 * sc); ctx.closePath(); ctx.fill();
        }
      }
      ctx.fillStyle = th.actorA;
      ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillText(`Dòng nước chảy → v_n = ${Core.fmt(vWater, 1)} m/s`, L2.rx + L2.rw - 8 * sc, L2.topBankY + 5 * sc);
      ctx.restore();
    }
  }

  function draw2D(ctx, obj, p, sol, th, L2) {
    const sc = L2.sc;
    const layers = obj.layers || {};
    const t = Core.clamp(obj.time || 0, 0, sol.tMax);
    const hideAns = obj.teachMode === 'construct' || layers.showResults === false;

    drawRiverBackdrop(ctx, L2, p.vWater, t, th, sc);

    // Map physical (x, y) to canvas pixels:
    // y=0 -> botBankY, y=L -> topBankY; scale = riverH / L (uniform aspect!)
    const pxPerM = L2.riverH / Math.max(10, p.L);
    const dxFinal = sol.feasible ? sol.dx : 0;
    // Choose xOrigin so both A(0,0) and C(dxFinal, L) stay comfortably inside river width
    const minPhysX = Math.min(0, dxFinal) - p.L * 0.15;
    const maxPhysX = Math.max(0, dxFinal) + p.L * 0.15;
    const needW = (maxPhysX - minPhysX) * pxPerM;
    const scaleX = needW > L2.rw * 0.86 ? (L2.rw * 0.86) / Math.max(1, maxPhysX - minPhysX) : pxPerM;
    const axPx = dxFinal >= 0
      ? L2.rx + Math.max(L2.rw * 0.24, (L2.rw - Math.abs(dxFinal) * scaleX) * 0.42)
      : L2.rx + Math.min(L2.rw * 0.76, (L2.rw + Math.abs(dxFinal) * scaleX) * 0.58);
    const toX = (xm) => axPx + xm * scaleX;
    const toY = (ym) => L2.botBankY - (ym / Math.max(1, p.L)) * L2.riverH;

    // Perpendicular reference line AB
    if (layers.showAxis !== false) {
      ctx.save();
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1.4 * sc; ctx.setLineDash([4 * sc, 4 * sc]);
      ctx.beginPath(); ctx.moveTo(axPx, L2.botBankY); ctx.lineTo(axPx, L2.topBankY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = th.primary;
      ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('A', axPx, L2.botBankY + 12 * sc);
      ctx.fillText('B', axPx, L2.topBankY - 9 * sc);
      ctx.fillStyle = th.muted;
      ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(`L = ${Core.fmt(p.L, 0)} m`, axPx + 5 * sc, L2.topBankY + L2.riverH * 0.5);
      ctx.restore();
    }

    // Actual path line A -> C (dashed along v_{t/b})
    const cPx = toX(dxFinal);
    if (sol.feasible && layers.showPath !== false) {
      ctx.save();
      ctx.strokeStyle = th.disp; ctx.lineWidth = 2.2 * sc; ctx.setLineDash([6 * sc, 4 * sc]);
      ctx.beginPath(); ctx.moveTo(axPx, L2.botBankY); ctx.lineTo(cPx, L2.topBankY); ctx.stroke();
      ctx.setLineDash([]);
      // Landing point C & drift Δx bracket
      ctx.fillStyle = th.disp;
      ctx.beginPath(); ctx.arc(cPx, L2.topBankY, 4.5 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      if (Math.abs(dxFinal) > 0.5) {
        ctx.fillText('C', cPx, L2.topBankY - 9 * sc);
        ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 2.4 * sc;
        ctx.beginPath(); ctx.moveTo(axPx, L2.topBankY - 2 * sc); ctx.lineTo(cPx, L2.topBankY - 2 * sc); ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillText(hideAns ? 'Δx = ?' : `Δx = ${Core.fmt(dxFinal, 1)} m`, (axPx + cPx) * 0.5, L2.topBankY - 12 * sc);
      } else {
        ctx.fillText('C ≡ B (Δx = 0)', cPx, L2.topBankY - 10 * sc);
      }
      ctx.restore();
    }

    // Current boat position along real trajectory
    const curX = sol.feasible ? sol.vx * Math.min(t, sol.t) : 0;
    const curY = sol.feasible ? sol.vy * Math.min(t, sol.t) : p.L * 0.28;
    const bx = toX(curX);
    const by = toY(curY);

    // Draw boat hull STRICTLY along headingCanvasRad (v_{t/n}) — NEVER along shore track!
    Vehicle.drawBoat(ctx, bx, by, sol.headingCanvasRad, {
      sc: sc * 1.05, fill: '#F59E0B', stroke: th.isLight ? '#0F172A' : '#FFFFFF'
    });

    // Velocity vector composition diagram rooted at boat!
    const vMax = Math.max(1, p.vBoat, p.vWater, sol.speedShore);
    const vScale = Math.min(L2.riverH * 0.42, 76 * sc) / vMax;
    const hdx = sol.headingVec.vx * vScale, hdy = -sol.headingVec.vy * vScale;
    const wdx = sol.waterVec.vx * vScale, wdy = -sol.waterVec.vy * vScale;
    const sdx = sol.shoreVec.vx * vScale, sdy = -sol.shoreVec.vy * vScale;

    // Cache bow handle tip for interactive dragging of heading α!
    obj._bowHandle = { x: bx + hdx, y: by + hdy, ox: bx, oy: by };

    if (layers.showVectors !== false) {
      // v_{t/n} (boat relative to water — cyan/blue)
      Rnd.drawVectorArrow(ctx, bx, by, bx + hdx, by + hdy, {
        color: th.actorA, sc, lineWidth: 2.6, label: 'v_t/n', halo: th.halo
      });
      if (p.vectorRule === 'triangle') {
        // Tip-to-tail: v_{n/b} starts at tip of v_{t/n}
        Rnd.drawVectorArrow(ctx, bx + hdx, by + hdy, bx + sdx, by + sdy, {
          color: '#22C55E', sc, lineWidth: 2.3, label: 'v_n/b', halo: th.halo
        });
      } else {
        // Parallelogram: v_{n/b} from boat + dashed completion lines
        Rnd.drawVectorArrow(ctx, bx, by, bx + wdx, by + wdy, {
          color: '#22C55E', sc, lineWidth: 2.3, label: 'v_n/b', halo: th.halo
        });
        ctx.save();
        ctx.strokeStyle = th.guide; ctx.lineWidth = 1.2 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
        ctx.beginPath();
        ctx.moveTo(bx + hdx, by + hdy); ctx.lineTo(bx + sdx, by + sdy);
        ctx.moveTo(bx + wdx, by + wdy); ctx.lineTo(bx + sdx, by + sdy);
        ctx.stroke();
        ctx.restore();
      }
      // Resultant v_{t/b} (boat relative to shore — gold/red)
      Rnd.drawVectorArrow(ctx, bx, by, bx + sdx, by + sdy, {
        color: '#EF4444', sc, lineWidth: 2.9, label: 'v_t/b', halo: th.halo
      });

      // Right-angle symbol when min_distance & v_t < v_n (v_tn ⊥ v_tb!)
      if (sol.feasible && p.autoMode === 'min_distance' && p.vBoat < p.vWater) {
        const u1x = sol.headingVec.vx / p.vBoat, u1y = -sol.headingVec.vy / p.vBoat;
        const u2x = sol.shoreVec.vx / sol.speedShore, u2y = -sol.shoreVec.vy / sol.speedShore;
        const r = 10 * sc;
        ctx.save();
        ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.6 * sc;
        ctx.beginPath();
        ctx.moveTo(bx + u1x * r, by + u1y * r);
        ctx.lineTo(bx + (u1x + u2x) * r, by + (u1y + u2y) * r);
        ctx.lineTo(bx + u2x * r, by + u2y * r);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Bottom readout card
    const lines = [];
    if (!sol.feasible) {
      lines.push(`⚠️ ${sol.reason}`);
    } else if (hideAns) {
      lines.push(`L = ${Core.fmt(p.L, 0)} m | v_t/n = ${Core.fmt(p.vBoat, 1)} m/s | v_n/b = ${Core.fmt(p.vWater, 1)} m/s | α = ${Core.fmt(sol.alphaDeg, 1)}°`);
      lines.push(`Đáp số đang ẩn (Chế độ Dựng hình) — Chuyển ▶ Mô phỏng hoặc 🎓 Giảng giải để xem t, Δx, s.`);
    } else {
      lines.push(`Cộng vectơ: v_t/b = v_t/n + v_n/b | α = ${Core.fmt(sol.alphaDeg, 1)}° | v_x = ${Core.fmt(sol.vx, 2)} m/s, v_y = ${Core.fmt(sol.vy, 2)} m/s, |v_t/b| = ${Core.fmt(sol.speedShore, 2)} m/s`);
      lines.push(`t = L/v_y = ${Core.fmt(sol.t, 2)} s | Độ trôi Δx = ${Core.fmt(sol.dx, 2)} m | Quãng đường s = ${Core.fmt(sol.s, 2)} m`);
      if (sol.note) lines.push(`💡 ${sol.note}`);
    }
    Rnd.drawReadout(ctx, L2.rx, L2.botBankY + 22 * sc, L2.rw, lines, th, sc);
  }

  function draw1D(ctx, obj, p, sol, th, L2) {
    const sc = L2.sc;
    const t = Core.clamp(obj.time || 0, 0, sol.tMax);
    const hideAns = obj.teachMode === 'construct' || (obj.layers && obj.layers.showResults === false);
    const vWaterDisp = p.preset === 'find_water_speed' ? (sol.vWaterSolved || 2) : p.vWater;

    drawRiverBackdrop(ctx, L2, vWaterDisp, t, th, sc);
    obj._bowHandle = null;

    const x0Px = L2.rx + 42 * sc, x1Px = L2.rx + L2.rw - 42 * sc;
    const spanM = p.preset === 'boat_meets_raft' ? Math.max(40, (sol.xTurn || 80) * 1.12) : Math.max(20, p.S);
    const toX = (xm) => x0Px + (Core.clamp(xm, 0, spanM) / spanM) * (x1Px - x0Px);
    const midY = L2.topBankY + L2.riverH * 0.52;

    // Wharf markers A & B
    ctx.save();
    ctx.strokeStyle = th.disp; ctx.lineWidth = 2 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
    ctx.beginPath();
    ctx.moveTo(x0Px, L2.topBankY); ctx.lineTo(x0Px, L2.botBankY);
    if (p.preset !== 'boat_meets_raft') {
      ctx.moveTo(x1Px, L2.topBankY); ctx.lineTo(x1Px, L2.botBankY);
    }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = th.disp;
    ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Bến A (0 m)', x0Px, L2.topBankY - 9 * sc);
    if (p.preset !== 'boat_meets_raft') ctx.fillText(`Bến B (${Core.fmt(p.S, 0)} m)`, x1Px, L2.topBankY - 9 * sc);
    ctx.restore();

    // Compute actor positions at t
    if (p.preset === 'downstream' || p.preset === 'find_water_speed') {
      const vD = sol.vDown || (p.vBoat + p.vWater);
      const x = Math.min(p.S, vD * t);
      Vehicle.drawBoat(ctx, toX(x), midY, 0, { sc, fill: '#F59E0B' });
      Rnd.drawVectorArrow(ctx, toX(x), midY - 22 * sc, toX(x) + 52 * sc, midY - 22 * sc, { color: th.actorA, sc, label: `v_xuôi`, halo: th.halo });
    } else if (p.preset === 'upstream') {
      const vU = sol.feasible ? sol.vUp : 0;
      const x = Math.max(0, p.S - vU * t);
      Vehicle.drawBoat(ctx, toX(x), midY, Math.PI, { sc, fill: '#F59E0B' });
      if (sol.feasible) Rnd.drawVectorArrow(ctx, toX(x), midY - 22 * sc, toX(x) - 48 * sc, midY - 22 * sc, { color: '#EF4444', sc, label: 'v_ngược', halo: th.halo });
    } else if (p.preset === 'round_trip') {
      const goingDown = !sol.tDown || t <= sol.tDown;
      const x = goingDown ? Math.min(p.S, (sol.vDown || 1) * t) : Math.max(0, p.S - (sol.vUp || 0) * (t - sol.tDown));
      Vehicle.drawBoat(ctx, toX(x), midY, goingDown ? 0 : Math.PI, { sc, fill: '#F59E0B' });
      Rnd.drawVectorArrow(ctx, toX(x), midY - 22 * sc, toX(x) + (goingDown ? 50 : -46) * sc, midY - 22 * sc, { color: goingDown ? th.actorA : '#EF4444', sc, label: goingDown ? 'Xuôi dòng' : 'Ngược dòng', halo: th.halo });
    } else if (p.preset === 'raft_drift') {
      const x = Math.min(p.S, p.vWater * t);
      ctx.save();
      ctx.fillStyle = '#92400E'; ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 1.6 * sc;
      ctx.fillRect(toX(x) - 18 * sc, midY - 10 * sc, 36 * sc, 20 * sc);
      ctx.strokeRect(toX(x) - 18 * sc, midY - 10 * sc, 36 * sc, 20 * sc);
      ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('BÈ', toX(x), midY);
      ctx.restore();
    } else if (p.preset === 'two_boats_1d') {
      const x1 = Math.min(p.S, (sol.v1 || 0) * t);
      const x2 = Math.max(0, p.S + (sol.v2 || 0) * t);
      Vehicle.drawBoat(ctx, toX(x1), midY - 18 * sc, 0, { sc, fill: '#38BDF8' });
      Vehicle.drawBoat(ctx, toX(x2), midY + 18 * sc, Math.PI, { sc, fill: '#FB923C' });
      if (sol.feasible && sol.xMeet != null) {
        const mx = toX(sol.xMeet);
        ctx.save();
        ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.8 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
        ctx.beginPath(); ctx.moveTo(mx, L2.topBankY); ctx.lineTo(mx, L2.botBankY); ctx.stroke();
        ctx.restore();
      }
    } else if (p.preset === 'boat_meets_raft') {
      const xRaft = p.vWater * t;
      const goingDown = t <= p.tTurn;
      const xBoat = goingDown ? sol.vDown * t : Math.max(0, sol.xTurn + sol.vUp * (t - p.tTurn));
      // Raft
      ctx.save();
      ctx.fillStyle = '#92400E'; ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 1.5 * sc;
      ctx.fillRect(toX(xRaft) - 15 * sc, midY + 14 * sc, 30 * sc, 16 * sc);
      ctx.strokeRect(toX(xRaft) - 15 * sc, midY + 14 * sc, 30 * sc, 16 * sc);
      ctx.fillStyle = '#FFF'; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Bè', toX(xRaft), midY + 22 * sc);
      ctx.restore();
      // Boat
      Vehicle.drawBoat(ctx, toX(xBoat), midY - 16 * sc, goingDown ? 0 : Math.PI, { sc, fill: '#F59E0B' });
    }

    const lines = [];
    if (!sol.feasible) {
      lines.push(`⚠️ ${sol.reason}`);
    } else if (hideAns) {
      lines.push(`S = ${Core.fmt(p.S, 0)} m | v_t = ${Core.fmt(p.vBoat, 1)} m/s | v_n = ${Core.fmt(p.vWater, 1)} m/s (Đáp số đang ẩn)`);
    } else {
      lines.push(sol.formula || '');
      if (p.preset === 'round_trip') {
        lines.push(`t_xuôi = ${Core.fmt(sol.tDown, 2)} s | t_ngược = ${Core.fmt(sol.tUp, 2)} s | Tổng T = ${Core.fmt(sol.tTotal, 2)} s`);
      } else if (p.preset === 'two_boats_1d') {
        lines.push(`Thời gian gặp nhau: t_gặp = ${Core.fmt(sol.tMeet, 2)} s | Vị trí gặp cách A: x = ${Core.fmt(sol.xMeet, 1)} m`);
      } else if (p.preset === 'boat_meets_raft') {
        lines.push(`Gặp lại bè tại t = 2·t_quay = ${Core.fmt(sol.tMeet, 1)} s | Bè trôi được Δx = ${Core.fmt(sol.xMeet, 1)} m`);
      } else if (p.preset === 'find_water_speed') {
        lines.push(`S = ${Core.fmt(p.S, 0)} m, t_xuôi = ${Core.fmt(p.tDown, 1)} s, t_ngược = ${Core.fmt(p.tUp, 1)} s ⇒ v_t = ${Core.fmt(sol.vBoatSolved, 2)} m/s, v_n = ${Core.fmt(sol.vWaterSolved, 2)} m/s`);
      } else {
        lines.push(`Thời gian đi hết S = ${Core.fmt(p.S, 0)} m: t = ${Core.fmt(sol.t, 2)} s (t_hiện tại = ${Core.fmt(t, 2)} s)`);
      }
    }
    Rnd.drawReadout(ctx, L2.rx, L2.botBankY + 22 * sc, L2.rw, lines, th, sc);
  }

  function draw(ctx, obj, th) {
    const p = validateParams(obj.params);
    const sol = computeSolution(p);
    obj.tMax = sol.tMax;
    const L2 = getLayout2D(obj);
    Rnd.drawFrame(ctx, L2.w, L2.h, 'KIN04 · THUYỀN – NƯỚC – BỜ (12 DẠNG)', th, L2.sc, `t = ${Core.fmt(obj.time || 0, 2)} s`);
    if (is1D(p)) draw1D(ctx, obj, p, sol, th, L2);
    else draw2D(ctx, obj, p, sol, th, L2);
  }

  function hitTestControl(obj, wx, wy) {
    if (!obj || !obj._bowHandle || !Transform) return null;
    const local = Transform.worldToLocal(obj, wx, wy);
    const h = obj._bowHandle;
    if (Math.hypot(local.x - h.x, local.y - h.y) <= 18) {
      return { kind: 'kin_handle', id: 'heading_bow' };
    }
    return null;
  }

  function dragControl(obj, handle, wx, wy) {
    if (!obj || !handle || handle.id !== 'heading_bow' || !obj._bowHandle || !Transform) return false;
    const local = Transform.worldToLocal(obj, wx, wy);
    const dx = local.x - obj._bowHandle.ox;
    const dy = obj._bowHandle.oy - local.y; // physical +y is UP
    if (dy <= 4) return false;
    // alpha is angle tilted UPSTREAM (-x) from +y axis: tan(alpha) = -dx / dy
    const alphaDeg = Core.clamp(Math.atan2(-dx, dy) * 180 / Math.PI, -80, 80);
    Core.syncParamsInPlace(obj, validateParams, { autoMode: 'manual', headingDeg: Math.round(alphaDeg * 2) / 2 });
    return true;
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      const items = [
        { key: 'perp_bank', label: '1. Qua sông — Mũi vuông góc bờ (TK-09)' },
        { key: 'direct_across', label: '2. Qua sông — Cập bến đối diện B (TK-10)' },
        { key: 'custom_angle', label: '3. Qua sông — Góc mũi α bất kỳ' },
        { key: 'fastest_time', label: '4. Qua sông — Thời gian ngắn nhất' },
        { key: 'min_distance', label: '5. Qua sông — Quãng đường ngắn nhất (v_t < v_n)' },
        { key: 'downstream', label: '6. Thuyền đi xuôi dòng (1D)' },
        { key: 'upstream', label: '7. Thuyền đi ngược dòng (1D)' },
        { key: 'round_trip', label: '8. Thuyền đi xuôi rồi quay về ngược dòng' },
        { key: 'raft_drift', label: '9. Bè trôi tự do theo dòng nước' },
        { key: 'two_boats_1d', label: '10. Hai thuyền ngược chiều trên sông' },
        { key: 'boat_meets_raft', label: '11. Thuyền gặp bè trôi (quay đầu)' },
        { key: 'find_water_speed', label: '12. Tìm vận tốc dòng nước v_n từ t_xuôi, t_ngược' }
      ];
      container.appendChild(P.createDropdown('📋 Chọn dạng bài (12 dạng):', items, p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (!is1D(p) && isVisible('auto_solve')) {
      container.appendChild(P.createSelectChips('🧭 Chế độ giải qua sông:', [
        { key: 'manual', label: 'Tự chọn α' },
        { key: 'fastest', label: 'Nhanh nhất' },
        { key: 'direct_across', label: 'Đối diện B' },
        { key: 'min_distance', label: 'Ngắn nhất' }
      ], p.autoMode, (m) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { autoMode: m });
        obj.time = 0;
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }

    if (isVisible('kin_params')) {
      if (!is1D(p)) {
        container.appendChild(P.createTouchSlider({
          label: 'Chiều rộng sông L', value: p.L, min: 30, max: 500, step: 10, unit: 'm',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { L: v }); helpers.redraw(); }
        }));
      } else {
        container.appendChild(P.createTouchSlider({
          label: 'Quãng đường sông S', value: p.S, min: 40, max: 600, step: 10, unit: 'm',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { S: v }); helpers.redraw(); }
        }));
      }
      if (p.preset !== 'find_water_speed') {
        container.appendChild(P.createTouchSlider({
          label: 'Vận tốc thuyền / nước v_t', value: p.vBoat, min: 0, max: 20, step: 0.5, unit: 'm/s',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { vBoat: v }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Vận tốc dòng nước v_n', value: p.vWater, min: 0, max: 15, step: 0.5, unit: 'm/s',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { vWater: v }); helpers.redraw(); }
        }));
      } else {
        container.appendChild(P.createTouchSlider({
          label: 'Thời gian xuôi dòng t_xuôi', value: p.tDown, min: 4, max: 60, step: 1, unit: 's',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { tDown: v }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Thời gian ngược dòng t_ngược', value: p.tUp, min: p.tDown + 1, max: 120, step: 1, unit: 's',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { tUp: v }); helpers.redraw(); }
        }));
      }
      if (!is1D(p)) {
        container.appendChild(P.createTouchSlider({
          label: 'Góc hướng mũi ngược dòng α', value: p.headingDeg, min: -75, max: 75, step: 1, unit: '°',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { autoMode: 'manual', headingDeg: v }); helpers.redraw(); }
        }));
      }
      if (p.preset === 'two_boats_1d') {
        container.appendChild(P.createTouchSlider({
          label: 'Vận tốc thuyền 2 / nước v_2', value: p.vBoat2, min: 1, max: 20, step: 0.5, unit: 'm/s',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { vBoat2: v }); helpers.redraw(); }
        }));
      }
      if (p.preset === 'boat_meets_raft') {
        container.appendChild(P.createTouchSlider({
          label: 'Thời gian đi xuôi trước khi quay đầu', value: p.tTurn, min: 2, max: 30, step: 1, unit: 's',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { tTurn: v }); helpers.redraw(); }
        }));
      }
    }

    if (!is1D(p) && isVisible('vector_rule')) {
      container.appendChild(P.createSelectChips('📐 Quy tắc cộng vectơ:', [
        { key: 'parallelogram', label: 'Hình bình hành' },
        { key: 'triangle', label: 'Tam giác' }
      ], p.vectorRule, (r) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { vectorRule: r });
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }
  }

  return {
    id: 'kin04_river_boat',
    shapeId: 'vl10_kin_04',
    title: '🚤 Thuyền – Nước – Bờ (KIN04)',
    minW: 440, minH: 290, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, computeSolution, getEvents,
    createDefaultState, step, draw, hitTestControl, dragControl, renderControls
  };
});
