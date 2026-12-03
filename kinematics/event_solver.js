/**
 * NKPdf Kinematics Lab — Analytical Event Solver (Zero Missed Meetings!)
 * Pure JS UMD. Partitions time by all stage breakpoints of both actors and solves
 * closed-form linear/quadratic equations on every sub-interval.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('./core.js') : null),
    (root && root.NKKinematicsMotion) || (typeof require === 'function' ? require('./motion_solver.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Motion) {
  'use strict';

  const EPS = 1e-7;

  function findSegmentAt(segs, tMid) {
    for (let i = 0; i < segs.length; i++) {
      if (tMid >= segs[i].t0 - 1e-9 && tMid <= segs[i].t1 + 1e-9) return segs[i];
    }
    return segs[segs.length - 1];
  }

  /**
   * Solve ALL analytical pair events between two compiled actors on [0, tMax]:
   *  - meetings: every exact t where xA(t) === xB(t) (with boundary deduplication!)
   *  - coincidentIntervals: ranges where xA(t) === xB(t) identically
   *  - sameVelTimes: times where vA(t) === vB(t)
   *  - targetDistTimes: times where |xA(t) - xB(t)| === targetDist
   *  - minDist: exact global minimum distance on [tEvalStart, tMax] checking roots, interior extremum, and endpoints!
   */
  function solvePairEvents(compA, compB, tMaxOpt, opts) {
    const o = opts || {};
    const tMax = Math.max(0.1, Core.safeNum(tMaxOpt, Math.min(compA.horizon, compB.horizon)));
    const requireBothStarted = o.requireBothStarted !== false;
    const tMinValid = requireBothStarted ? Math.max(compA.tStart || 0, compB.tStart || 0) : 0;
    const targetDist = typeof o.targetDist === 'number' && o.targetDist >= 0 ? o.targetDist : null;

    // Collect merged breakpoints across both actors
    const rawBreaks = [0, tMax, tMinValid];
    for (const sg of compA.segs) {
      if (sg.t0 <= tMax) rawBreaks.push(Math.max(0, sg.t0));
      if (sg.t1 <= tMax) rawBreaks.push(Math.max(0, sg.t1));
    }
    for (const sg of compB.segs) {
      if (sg.t0 <= tMax) rawBreaks.push(Math.max(0, sg.t0));
      if (sg.t1 <= tMax) rawBreaks.push(Math.max(0, sg.t1));
    }
    const breaks = Core.uniqueSorted(rawBreaks, 1e-7).filter((t) => t >= 0 && t <= tMax + 1e-7);

    const meetingTs = [];
    const coincidentIntervals = [];
    const sameVelTs = [];
    const targetDistTs = [];
    let minDist = { dist: Infinity, t: tMinValid, xA: 0, xB: 0 };

    const checkMinCandidate = (tCand) => {
      if (tCand < tMinValid - EPS || tCand > tMax + EPS) return;
      const tc = Core.clamp(tCand, tMinValid, tMax);
      const eA = Motion.evaluateActor(compA, tc);
      const eB = Motion.evaluateActor(compB, tc);
      const d = Math.abs(eA.x - eB.x);
      if (d < minDist.dist - 1e-9) {
        minDist = { dist: d, t: tc, xA: eA.x, xB: eB.x };
      }
    };

    for (let i = 0; i < breaks.length - 1; i++) {
      const t0 = breaks[i];
      const t1 = breaks[i + 1];
      const dt = t1 - t0;
      if (dt < 1e-9) continue;
      if (t1 < tMinValid - EPS) continue;

      const tMid = 0.5 * (t0 + t1);
      const sA = findSegmentAt(compA.segs, tMid);
      const sB = findSegmentAt(compB.segs, tMid);

      // Local Taylor coeffs of xA(t0 + tau) and xB(t0 + tau)
      const tauA0 = t0 - sA.t0;
      const xA0 = sA.x0 + sA.v0 * tauA0 + 0.5 * sA.a * tauA0 * tauA0;
      const vA0 = sA.v0 + sA.a * tauA0;
      const aA = sA.a;

      const tauB0 = t0 - sB.t0;
      const xB0 = sB.x0 + sB.v0 * tauB0 + 0.5 * sB.a * tauB0 * tauB0;
      const vB0 = sB.v0 + sB.a * tauB0;
      const aB = sB.a;

      // Delta x(tau) = A*tau^2 + B*tau + C
      const A = 0.5 * (aA - aB);
      const B = vA0 - vB0;
      const C = xA0 - xB0;

      // 1. Meetings: Delta x(tau) = 0
      const qMeet = Core.solveQuadratic(A, B, C);
      if (qMeet.kind === 'all') {
        coincidentIntervals.push({ t0: Math.max(t0, tMinValid), t1 });
        checkMinCandidate(Math.max(t0, tMinValid));
      } else {
        for (const r of qMeet.roots) {
          if (r >= -EPS && r <= dt + EPS) {
            const tr = Core.clamp(t0 + r, t0, t1);
            if (tr >= tMinValid - EPS) {
              meetingTs.push(tr);
              checkMinCandidate(tr);
            }
          }
        }
      }

      // 2. Same velocity: (aA - aB)*tau + (vA0 - vB0) = 0
      const qVel = Core.solveLinear(aA - aB, B);
      if (qVel.kind === 'unique') {
        const r = qVel.roots[0];
        if (r >= -EPS && r <= dt + EPS) {
          const tr = Core.clamp(t0 + r, t0, t1);
          if (tr >= tMinValid - EPS) {
            sameVelTs.push(tr);
            checkMinCandidate(tr);
          }
        }
      }

      // 3. Target distance D: Delta x(tau) = +D or -D
      if (targetDist !== null && targetDist > 1e-9) {
        for (const sign of [1, -1]) {
          const qD = Core.solveQuadratic(A, B, C - sign * targetDist);
          for (const r of qD.roots) {
            if (r >= -EPS && r <= dt + EPS) {
              const tr = Core.clamp(t0 + r, t0, t1);
              if (tr >= tMinValid - EPS) targetDistTs.push(tr);
            }
          }
        }
      }

      // 4. Endpoints for minimum distance check
      checkMinCandidate(Math.max(t0, tMinValid));
      checkMinCandidate(t1);
    }

    const uniqMeetings = Core.uniqueSorted(meetingTs, 1e-5).map((t) => {
      const eA = Motion.evaluateActor(compA, t);
      const eB = Motion.evaluateActor(compB, t);
      return { t, x: eA.x, vA: eA.v, vB: eB.v, sA: eA.s, sB: eB.s };
    });

    const uniqSameVel = Core.uniqueSorted(sameVelTs, 1e-5).map((t) => {
      const eA = Motion.evaluateActor(compA, t);
      const eB = Motion.evaluateActor(compB, t);
      return { t, v: eA.v, dist: Math.abs(eA.x - eB.x) };
    });

    const uniqDist = Core.uniqueSorted(targetDistTs, 1e-5).map((t) => {
      const eA = Motion.evaluateActor(compA, t);
      const eB = Motion.evaluateActor(compB, t);
      return { t, xA: eA.x, xB: eB.x, dist: Math.abs(eA.x - eB.x) };
    });

    if (!Number.isFinite(minDist.dist)) {
      const eA = Motion.evaluateActor(compA, tMinValid);
      const eB = Motion.evaluateActor(compB, tMinValid);
      minDist = { dist: Math.abs(eA.x - eB.x), t: tMinValid, xA: eA.x, xB: eB.x };
    }

    return {
      meetings: uniqMeetings,
      coincidentIntervals,
      sameVelTimes: uniqSameVel,
      targetDistTimes: uniqDist,
      minDist
    };
  }

  /**
   * Solve ALL exact times when a single compiled actor passes position targetX on [0, tMax].
   * Used for photogates (KIN03), passing position twice (KIN08), and window edges (KIN11).
   */
  function findPositionCrossings(compiled, targetX, tMaxOpt) {
    const tMax = Math.min(compiled.horizon, Math.max(0.01, Core.safeNum(tMaxOpt, compiled.horizon)));
    const roots = [];
    for (const sg of compiled.segs) {
      if (sg.t0 > tMax + EPS) break;
      const dt = Math.min(sg.t1, tMax) - sg.t0;
      if (dt < 1e-12) continue;
      if (sg.mode === 'not_started') continue;
      const q = Core.solveQuadratic(0.5 * sg.a, sg.v0, sg.x0 - targetX);
      for (const r of q.roots) {
        if (r >= -EPS && r <= dt + EPS) {
          roots.push(Core.clamp(sg.t0 + r, sg.t0, Math.min(sg.t1, tMax)));
        }
      }
    }
    return Core.uniqueSorted(roots, 1e-5).map((t) => {
      const ev = Motion.evaluateActor(compiled, t);
      return { t, x: ev.x, v: ev.v, s: ev.s };
    });
  }

  return {
    solvePairEvents,
    findPositionCrossings
  };
});
