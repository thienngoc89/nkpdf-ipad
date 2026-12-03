/**
 * NKPdf Kinematics Engine — Relative Velocity & River Crossing Solver (Phase C2B)
 * Pure JS UMD (Browser window.NKKinematicsRelVel + Node module.exports).
 *
 * Physics Conventions (SI: m, s, m/s, rad/deg):
 *  - Vector addition: v_13 = v_12 + v_23
 *  - Frame transform: v_{A/R} = v_{A/ground} - v_{R/ground}
 *  - River 2D crossing:
 *      +x = downstream along river banks (right)
 *      +y = straight across river from South bank A(0,0) to North bank B(0,L)
 *      headingDeg (alpha) = angle tilted UPSTREAM from perpendicular AB:
 *        alpha = 0°   => bow points straight across (+y)
 *        alpha > 0°   => bow tilts upstream (-x, +y): v_tn = (-v_t sin α, v_t cos α)
 *        alpha < 0°   => bow tilts downstream (+x, +y)
 *      Water velocity: v_nb = (v_n, 0)
 *      Shore velocity: v_tb = (v_n - v_t sin α, v_t cos α)
 *    Special exact optimum when 0 < v_t < v_n (min distance):
 *      v_tn ⊥ v_tb  <=>  sin α = v_t / v_n  =>  s_min = L * v_n / v_t!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsRelVel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const EPS = 1e-9;
  const safeNum = (v, fb = 0) => (Core ? Core.safeNum(v, fb) : (Number.isFinite(Number(v)) ? Number(v) : fb));
  const clamp = (v, lo, hi) => (Core ? Core.clamp(v, lo, hi) : Math.max(lo, Math.min(hi, v)));

  function vecFromPolar(speed, angleDeg) {
    const s = Math.max(0, safeNum(speed, 0));
    const rad = safeNum(angleDeg, 0) * Math.PI / 180;
    return { vx: s * Math.cos(rad), vy: s * Math.sin(rad) };
  }

  function composeVelocity(v12, v23) {
    const a = v12 || { vx: 0, vy: 0 };
    const b = v23 || { vx: 0, vy: 0 };
    const vx = safeNum(a.vx, 0) + safeNum(b.vx, 0);
    const vy = safeNum(a.vy, 0) + safeNum(b.vy, 0);
    const speed = Math.hypot(vx, vy);
    const angleRad = Math.atan2(vy, vx);
    return { vx, vy, speed, angleRad, angleDeg: angleRad * 180 / Math.PI };
  }

  function subtractVelocity(vA, vRef) {
    const a = vA || { vx: 0, vy: 0 };
    const r = vRef || { vx: 0, vy: 0 };
    const vx = safeNum(a.vx, 0) - safeNum(r.vx, 0);
    const vy = safeNum(a.vy, 0) - safeNum(r.vy, 0);
    const speed = Math.hypot(vx, vy);
    const angleRad = Math.atan2(vy, vx);
    return { vx, vy, speed, angleRad, angleDeg: angleRad * 180 / Math.PI };
  }

  /**
   * Transform a list of ground-frame actors { id, x0, y0, vx, vy } into a reference frame moving at refVel = { vx, vy }
   * at time t (seconds). Returns positions, relative velocities, and ground shift.
   */
  function transformToFrame(actorsGround, refVel, t = 0) {
    const rvx = safeNum(refVel && refVel.vx, 0);
    const rvy = safeNum(refVel && refVel.vy, 0);
    const tt = Math.max(0, safeNum(t, 0));
    const list = Array.isArray(actorsGround) ? actorsGround : [];
    const actors = list.map((a) => {
      const vxG = safeNum(a.vx, 0), vyG = safeNum(a.vy, 0);
      const x0 = safeNum(a.x0, 0), y0 = safeNum(a.y0, 0);
      const vxRel = vxG - rvx;
      const vyRel = vyG - rvy;
      return {
        ...a,
        vxGround: vxG,
        vyGround: vyG,
        vx: vxRel,
        vy: vyRel,
        speed: Math.hypot(vxRel, vyRel),
        angleDeg: Math.atan2(vyRel, vxRel) * 180 / Math.PI,
        x: x0 + vxRel * tt,
        y: y0 + vyRel * tt,
        xGround: x0 + vxG * tt,
        yGround: y0 + vyG * tt
      };
    });
    return {
      t: tt,
      refVel: { vx: rvx, vy: rvy },
      groundVelInFrame: { vx: -rvx, vy: -rvy },
      groundShift: { dx: -rvx * tt, dy: -rvy * tt },
      actors
    };
  }

  /**
   * Exact 2D River Crossing Solver.
   * Supports autoMode: 'manual' | 'fastest' | 'direct_across' | 'min_distance'
   * Never returns NaN or Infinity even when v_t <= v_n or v_y <= 0!
   */
  function solveRiverCrossing(input) {
    const inp = input || {};
    const L = Math.max(1, safeNum(inp.L, 120));
    const vBoat = Math.max(0, safeNum(inp.vBoat, 4));
    const vWater = Math.max(0, safeNum(inp.vWater, 2));
    const autoMode = inp.autoMode || 'manual';
    let alphaDeg = clamp(safeNum(inp.headingDeg, 0), -89, 89);
    let feasible = true;
    let reason = '';
    let note = '';

    if (vBoat <= EPS) {
      return {
        feasible: false,
        reason: 'Vận tốc thuyền đối với nước bằng 0 (bè trôi xuôi dòng, không tự qua sông).',
        note: '',
        L, vBoat, vWater, autoMode,
        alphaDeg: 0,
        vx: vWater, vy: 0, speedShore: vWater,
        t: null, dx: null, s: null,
        headingVec: { vx: 0, vy: 0 },
        waterVec: { vx: vWater, vy: 0 },
        shoreVec: { vx: vWater, vy: 0 },
        headingCanvasRad: -Math.PI / 2,
        shoreCanvasRad: 0
      };
    }

    if (autoMode === 'fastest') {
      alphaDeg = 0;
      note = 'Mũi vuông góc bờ (α = 0°) ⇒ thời gian qua sông ngắn nhất t_min = L / v_t.';
    } else if (autoMode === 'direct_across') {
      if (vBoat <= vWater + EPS) {
        feasible = false;
        reason = vBoat < vWater - EPS
          ? `Không thể cập bến đối diện trực tiếp (Δx = 0) vì v_thuyền (${vBoat.toFixed(1)}) < v_nước (${vWater.toFixed(1)}). Hãy chọn "Quãng đường ngắn nhất"!`
          : `Không thể cập bến đối diện trực tiếp vì v_thuyền = v_nước (${vBoat.toFixed(1)} m/s) ⇒ v_y = 0!`;
        alphaDeg = 85;
      } else {
        alphaDeg = Math.asin(clamp(vWater / vBoat, -1, 1)) * 180 / Math.PI;
        note = `Hướng mũi ngược dòng α = arcsin(v_n/v_t) = ${alphaDeg.toFixed(1)}° ⇒ cập đúng điểm B đối diện (Δx = 0).`;
      }
    } else if (autoMode === 'min_distance') {
      if (vBoat > vWater + EPS) {
        alphaDeg = Math.asin(clamp(vWater / vBoat, -1, 1)) * 180 / Math.PI;
        note = `Vì v_t > v_n: cập đúng bờ đối diện B ⇒ s_min = L = ${L.toFixed(1)} m.`;
      } else if (vBoat < vWater - EPS) {
        // Exact perpendicular condition: v_tn ⊥ v_tb <=> sin α = v_t / v_n
        alphaDeg = Math.asin(clamp(vBoat / vWater, -1, 1)) * 180 / Math.PI;
        note = `Vì v_t < v_n: v_t/n ⊥ v_t/b ⇔ sin α = v_t/v_n ⇒ α = ${alphaDeg.toFixed(1)}°, s_min = L·(v_n/v_t).`;
      } else {
        feasible = false;
        reason = 'Khi v_thuyền = v_nước, góc tối ưu tiến tới 90° (v_y → 0) nên không đạt cực tiểu hữu hạn.';
        alphaDeg = 85;
      }
    }

    const alphaRad = alphaDeg * Math.PI / 180;
    const headingVec = { vx: -vBoat * Math.sin(alphaRad), vy: vBoat * Math.cos(alphaRad) };
    const waterVec = { vx: vWater, vy: 0 };
    const shoreVec = { vx: waterVec.vx + headingVec.vx, vy: waterVec.vy + headingVec.vy };
    const speedShore = Math.hypot(shoreVec.vx, shoreVec.vy);

    // Canvas orientation (Canvas +y is DOWN, physical +y across river is UP => negate vy!)
    const headingCanvasRad = Math.atan2(-headingVec.vy, headingVec.vx);
    const shoreCanvasRad = Math.atan2(-shoreVec.vy, shoreVec.vx);

    if (feasible && shoreVec.vy <= EPS) {
      feasible = false;
      reason = 'Thành phần vận tốc sang bờ v_y ≤ 0, thuyền không thể sang bờ bên kia!';
    }

    let t = null, dx = null, s = null;
    if (feasible) {
      t = L / shoreVec.vy;
      dx = shoreVec.vx * t;
      if (Math.abs(dx) < 1e-7) dx = 0;
      s = Math.hypot(L, dx);
    }

    return {
      feasible,
      reason,
      note,
      L,
      vBoat,
      vWater,
      autoMode,
      alphaDeg,
      vx: shoreVec.vx,
      vy: shoreVec.vy,
      speedShore,
      t,
      dx,
      s,
      headingVec,
      waterVec,
      shoreVec,
      headingCanvasRad,
      shoreCanvasRad
    };
  }

  /**
   * Exact 1D River Problems Solver (downstream, upstream, round_trip, raft_drift,
   * two_boats_1d, boat_meets_raft, find_water_speed).
   */
  function solveRiver1D(input) {
    const inp = input || {};
    const S = Math.max(1, safeNum(inp.S, 120));
    const vBoat = Math.max(0, safeNum(inp.vBoat, 6));
    const vWater = Math.max(0, safeNum(inp.vWater, 2));
    const vBoat2 = Math.max(0, safeNum(inp.vBoat2, 5));
    const mode = inp.mode || 'downstream';

    if (mode === 'downstream') {
      const v = vBoat + vWater;
      const t = v > EPS ? S / v : null;
      return { mode, feasible: t !== null, vDown: v, t, S, formula: `v_xuôi = v_t + v_n = ${v.toFixed(2)} m/s` };
    }
    if (mode === 'upstream') {
      const v = vBoat - vWater;
      if (v <= EPS) {
        return { mode, feasible: false, vUp: v, t: null, S, reason: 'Thuyền không thể đi ngược dòng vì v_t ≤ v_n!' };
      }
      return { mode, feasible: true, vUp: v, t: S / v, S, formula: `v_ngược = v_t - v_n = ${v.toFixed(2)} m/s` };
    }
    if (mode === 'round_trip') {
      const vDown = vBoat + vWater;
      const vUp = vBoat - vWater;
      if (vUp <= EPS) {
        return { mode, feasible: false, vDown, vUp, tDown: S / vDown, tUp: null, tTotal: null, S, reason: 'Lượt về ngược dòng bất khả thi vì v_t ≤ v_n!' };
      }
      const tDown = S / vDown;
      const tUp = S / vUp;
      return { mode, feasible: true, vDown, vUp, tDown, tUp, tTotal: tDown + tUp, S, formula: `T = S/(v_t+v_n) + S/(v_t-v_n)` };
    }
    if (mode === 'raft_drift') {
      if (vWater <= EPS) {
        return { mode, feasible: false, vRaft: 0, t: null, S, reason: 'Nước đứng yên (v_n = 0), bè không trôi.' };
      }
      return { mode, feasible: true, vRaft: vWater, t: S / vWater, S, formula: `v_bè = v_n = ${vWater.toFixed(2)} m/s` };
    }
    if (mode === 'two_boats_1d') {
      // Boat 1 goes downstream from x=0, Boat 2 goes upstream from x=S!
      // Notice relative closing speed = (v1 + vn) + (v2 - vn) = v1 + v2 (INDEPENDENT of vWater!)
      const v1 = vBoat + vWater;
      const v2 = -(vBoat2 - vWater); // negative means moving left (upstream)
      const vClose = v1 - v2; // = vBoat + vBoat2!
      if (vClose <= EPS) return { mode, feasible: false, reason: 'Hai thuyền không thể gặp nhau (v₁ + v₂ ≤ 0).' };
      const tMeet = S / vClose;
      const xMeet = v1 * tMeet;
      return {
        mode, feasible: true, v1, v2, vClose, tMeet, xMeet, S,
        formula: `v_tiến lại = (v₁+v_n)+(v₂-v_n) = v₁+v₂ = ${vClose.toFixed(2)} m/s (độc lập v_n!)`
      };
    }
    if (mode === 'boat_meets_raft') {
      // Classic textbook problem: Boat passes raft at A going downstream for tTurn seconds, turns around, meets raft again!
      // In water frame: raft is stationary => return time = outward time = tTurn => total time = 2 * tTurn!
      const tTurn = Math.max(1, safeNum(inp.tTurn, 10));
      const tMeet = 2 * tTurn;
      const xMeet = vWater * tMeet;
      const xTurn = (vBoat + vWater) * tTurn;
      return {
        mode, feasible: vBoat > EPS, tTurn, tMeet, xTurn, xMeet,
        vDown: vBoat + vWater, vUp: -(vBoat - vWater), vRaft: vWater,
        formula: `Trong HQC nước: bè đứng yên ⇒ t_gặp = 2·t_quay = ${tMeet.toFixed(1)} s, Δx_bè = v_n·t_gặp`
      };
    }
    if (mode === 'find_water_speed') {
      // Given S, tDown, tUp => vDown = S/tDown, vUp = S/tUp => vBoat = (vDown+vUp)/2, vWater = (vDown-vUp)/2
      const tDown = Math.max(1, safeNum(inp.tDown, 15));
      const tUp = Math.max(tDown + 0.5, safeNum(inp.tUp, 30));
      const vDown = S / tDown;
      const vUp = S / tUp;
      const vt = 0.5 * (vDown + vUp);
      const vn = 0.5 * (vDown - vUp);
      return {
        mode, feasible: true, S, tDown, tUp, vDown, vUp, vBoatSolved: vt, vWaterSolved: vn,
        formula: `v_t = (v_xuôi+v_ngược)/2 = ${vt.toFixed(2)}; v_n = (v_xuôi-v_ngược)/2 = ${vn.toFixed(2)} m/s`
      };
    }
    return { mode, feasible: false, reason: 'Chế độ sông 1D không hợp lệ.' };
  }

  return {
    EPS,
    vecFromPolar,
    composeVelocity,
    subtractVelocity,
    transformToFrame,
    solveRiverCrossing,
    solveRiver1D
  };
});
