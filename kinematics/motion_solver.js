/**
 * NKPdf Kinematics Lab — Analytical Multi-Stage Motion Solver (Single Source of Truth)
 * Pure JS UMD. Computes exact closed-form x(t), v(t), a(t), signed d(t), monotonic s(t)
 * with explicit zeroVelPolicy: 'stop' (braking to dead stop, NEVER reverses) vs 'reverse' (constant a).
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsMotion = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const EPS = 1e-9;

  /**
   * Compile an ActorSchema into exact piecewise quadratic segments over [0, horizon].
   * Every segment has constant acceleration `a` AND constant velocity sign (zero-crossings split!).
   * Guarantees O(log K) exact evaluation at any t with ZERO frame-rate drift and ZERO accumulation error.
   */
  function compileActor(rawActor, horizonOpt = 60) {
    const actor = rawActor || {};
    const tStart = Math.max(0, Core.safeNum(actor.tStart != null ? actor.tStart : actor.t0, 0));
    const x0 = Core.safeNum(actor.x0, 0);
    const v0Init = Core.safeNum(actor.v0, 0);
    const axisSign = actor.axisSign === -1 ? -1 : 1;
    const zeroVelPolicy = actor.zeroVelPolicy === 'stop' ? 'stop' : 'reverse';
    const horizon = Math.max(tStart + 1, Core.safeNum(horizonOpt, 60));

    const segs = [];
    let curT = 0;
    let curX = x0;
    let curV = 0;
    let curS = 0;
    const stopTimes = [];
    const reversalTimes = [];

    // Pre-start segment [0, tStart]
    if (tStart > EPS) {
      segs.push({
        t0: 0, t1: tStart, x0: curX, v0: 0, a: 0, s0: 0,
        mode: 'not_started', stageIndex: -1
      });
      curT = tStart;
    }

    const rawStages = Array.isArray(actor.stages) && actor.stages.length > 0
      ? actor.stages
      : [{ mode: Math.abs(Core.safeNum(actor.a, 0)) > EPS ? 'const_accel' : 'uniform', duration: horizon, a: Core.safeNum(actor.a, 0), v0: v0Init }];

    let initializedVel = false;

    const pushSegment = (dur, a, mode, stageIndex, policy) => {
      if (dur <= EPS) return;
      // Check if velocity crosses 0 inside (0, dur)
      const willCrossZero = Math.abs(a) > EPS && ((curV > EPS && a < -EPS) || (curV < -EPS && a > EPS));
      if (willCrossZero) {
        const dtZero = -curV / a;
        if (dtZero > EPS && dtZero < dur - EPS) {
          // Part 1: decel to v = 0
          const dx1 = curV * dtZero + 0.5 * a * dtZero * dtZero;
          const ds1 = Math.abs(dx1);
          segs.push({
            t0: curT, t1: curT + dtZero, x0: curX, v0: curV, a, s0: curS,
            mode, stageIndex
          });
          curT += dtZero;
          curX += dx1;
          curV = 0;
          curS += ds1;
          if (policy === 'stop') {
            stopTimes.push(curT);
            // Part 2: dead stop for remainder of stage
            const rem = dur - dtZero;
            segs.push({
              t0: curT, t1: curT + rem, x0: curX, v0: 0, a: 0, s0: curS,
              mode: 'stopped', stageIndex
            });
            curT += rem;
            return;
          } else {
            reversalTimes.push(curT);
            // Part 2: accelerate in opposite direction from v = 0
            const rem = dur - dtZero;
            const dx2 = 0.5 * a * rem * rem;
            segs.push({
              t0: curT, t1: curT + rem, x0: curX, v0: 0, a, s0: curS,
              mode: 'reversing', stageIndex
            });
            curT += rem;
            curX += dx2;
            curV = a * rem;
            curS += Math.abs(dx2);
            return;
          }
        } else if (Math.abs(dtZero - dur) <= EPS && policy === 'stop') {
          const dx = curV * dur + 0.5 * a * dur * dur;
          segs.push({ t0: curT, t1: curT + dur, x0: curX, v0: curV, a, s0: curS, mode, stageIndex });
          curT += dur; curX += dx; curV = 0; curS += Math.abs(dx);
          stopTimes.push(curT);
          return;
        }
      }

      // Monotonic velocity sign throughout [curT, curT + dur]
      const dx = curV * dur + 0.5 * a * dur * dur;
      segs.push({
        t0: curT, t1: curT + dur, x0: curX, v0: curV, a, s0: curS,
        mode, stageIndex
      });
      curT += dur;
      curX += dx;
      curV = curV + a * dur;
      curS += Math.abs(dx);
    };

    for (let idx = 0; idx < rawStages.length; idx++) {
      const st = rawStages[idx] || {};
      const mode = st.mode || st.type || 'uniform';
      const policy = st.zeroVelPolicy || zeroVelPolicy;
      let a = 0;

      if (mode === 'rest' || mode === 'stopped') {
        curV = 0;
        a = 0;
        initializedVel = true;
      } else if (mode === 'uniform') {
        if (typeof st.vConst === 'number' && Number.isFinite(st.vConst)) {
          curV = st.vConst;
        } else if (typeof st.v === 'number' && Number.isFinite(st.v)) {
          curV = st.v;
        } else if (!initializedVel) {
          curV = typeof st.v0 === 'number' ? st.v0 : v0Init;
        }
        a = 0;
        initializedVel = true;
      } else {
        // const_accel / free_fall
        if (typeof st.v0 === 'number' && Number.isFinite(st.v0) && (!initializedVel || st.overrideV0)) {
          curV = st.v0;
        } else if (!initializedVel) {
          curV = v0Init;
        }
        a = Core.safeNum(st.a, 0);
        initializedVel = true;
      }

      // Resolve stage duration from endCondition
      let dur = Math.max(0, Core.safeNum(st.duration, 0));
      if (st.endCondition === 'v_zero' && Math.abs(a) > EPS && curV * a < -EPS) {
        dur = -curV / a;
      } else if (st.endCondition === 'distance' && st.endValue > 0) {
        const dist = st.endValue;
        if (Math.abs(a) < EPS) {
          dur = Math.abs(curV) > EPS ? dist / Math.abs(curV) : 0;
        } else {
          const signDir = Math.abs(curV) > EPS ? Math.sign(curV) : Math.sign(a);
          const q = Core.solveQuadratic(0.5 * a * signDir, Math.abs(curV), -dist);
          const pos = q.roots.filter((r) => r >= 0);
          dur = pos.length ? pos[0] : dur;
        }
      } else if (st.endCondition === 'indefinite' || (idx === rawStages.length - 1 && dur <= EPS)) {
        dur = Math.max(0, horizon - curT);
      }

      pushSegment(dur, a, mode, idx, policy);
      if (curT >= horizon - EPS) break;
    }

    // Pad remaining time up to horizon (if stopped, stay stopped; otherwise continue with last velocity/a=0)
    if (curT < horizon - EPS) {
      const last = segs.length ? segs[segs.length - 1] : null;
      const stoppedAlready = last && (last.mode === 'stopped' || last.mode === 'rest' || (zeroVelPolicy === 'stop' && Math.abs(curV) < EPS && last.a !== 0));
      const padV = stoppedAlready ? 0 : curV;
      const padMode = stoppedAlready ? 'stopped' : (Math.abs(padV) < EPS ? 'rest' : 'uniform');
      const rem = horizon - curT;
      segs.push({
        t0: curT, t1: horizon, x0: curX, v0: padV, a: 0, s0: curS,
        mode: padMode, stageIndex: rawStages.length
      });
    }

    return {
      actorId: actor.actorId || 'actor_1',
      name: actor.name || 'Vật',
      kind: actor.kind || 'car',
      colorKey: actor.colorKey || 'actorA',
      tStart,
      x0,
      axisSign,
      zeroVelPolicy,
      horizon,
      segs,
      stopTimes: Core.uniqueSorted(stopTimes),
      reversalTimes: Core.uniqueSorted(reversalTimes)
    };
  }

  /**
   * Evaluate compiled actor at exact time t (O(log K), FPS-independent, zero drift).
   */
  function evaluateActor(compiled, tRaw) {
    const t = Core.clamp(Core.safeNum(tRaw, 0), 0, compiled.horizon);
    const segs = compiled.segs;
    if (!segs || segs.length === 0) {
      return { t, x: compiled.x0, v: 0, a: 0, d: 0, s: 0, speed: 0, mode: 'rest', stageIndex: -1 };
    }
    // Binary search for segment containing t
    let lo = 0, hi = segs.length - 1, seg = segs[segs.length - 1];
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const sg = segs[mid];
      if (t < sg.t0 - 1e-12) {
        hi = mid - 1;
      } else if (t > sg.t1 + 1e-12) {
        lo = mid + 1;
      } else {
        seg = sg;
        break;
      }
    }
    const tau = Math.max(0, Math.min(seg.t1 - seg.t0, t - seg.t0));
    const dx = seg.v0 * tau + 0.5 * seg.a * tau * tau;
    const x = seg.x0 + dx;
    const v = seg.v0 + seg.a * tau;
    const s = seg.s0 + Math.abs(dx);
    const d = compiled.axisSign * (x - compiled.x0);
    return {
      t,
      x,
      v,
      a: seg.a,
      d,
      s,
      speed: Math.abs(v),
      mode: seg.mode,
      stageIndex: seg.stageIndex
    };
  }

  /**
   * Build unified 3-stage Braking ActorSchema (shared by KIN08 & KIN10 — ZERO duplicate braking logic!).
   * Stage 1: reaction time (uniform v0) -> Stage 2: braking (const decel to v=0) -> Stage 3: dead stop.
   */
  function buildBrakingActor({ v0 = 20, tReaction = 0.5, aBrake = -4, x0 = 0, name = 'Xe phanh' }) {
    const vPos = Math.max(0, Core.safeNum(v0, 20));
    const tR = Math.max(0, Core.safeNum(tReaction, 0.5));
    const aNeg = -Math.max(0.1, Math.abs(Core.safeNum(aBrake, 4)));
    const tBrake = vPos / Math.abs(aNeg);
    const stages = [];
    if (tR > EPS) {
      stages.push({ mode: 'uniform', vConst: vPos, duration: tR, a: 0 });
    }
    stages.push({ mode: 'const_accel', v0: vPos, overrideV0: true, a: aNeg, duration: tBrake, endCondition: 'v_zero', zeroVelPolicy: 'stop' });
    stages.push({ mode: 'stopped', duration: 30, a: 0 });
    return {
      actorId: 'brake_car',
      name,
      kind: 'car',
      colorKey: 'actorA',
      tStart: 0,
      x0: Core.safeNum(x0, 0),
      v0: vPos,
      zeroVelPolicy: 'stop',
      stages
    };
  }

  /**
   * Compute distance & displacement over special intervals (KIN08 & KIN11):
   * kind: 'first_n' | 'nth_sec' | 'last_n' | 'last_sec' | 'custom_t'
   */
  function solveSpecialInterval(compiled, spec) {
    const sp = spec || {};
    const kind = sp.kind || 'nth_sec';
    const n = Math.max(0.1, Core.safeNum(sp.n, 1));
    const tLimit = (compiled.zeroVelPolicy === 'stop' && compiled.stopTimes.length > 0)
      ? compiled.stopTimes[0]
      : Core.safeNum(sp.tEnd, compiled.horizon);

    let ta = 0, tb = tLimit;
    if (kind === 'first_n') {
      ta = 0; tb = Math.min(n, tLimit);
    } else if (kind === 'nth_sec') {
      const k = Math.max(1, Math.round(n));
      ta = k - 1; tb = k;
    } else if (kind === 'last_n') {
      tb = tLimit; ta = Math.max(0, tLimit - n);
    } else if (kind === 'last_sec') {
      tb = tLimit; ta = Math.max(0, tLimit - 1);
    } else {
      ta = Math.max(0, Core.safeNum(sp.t1, 0));
      tb = Math.max(ta, Core.safeNum(sp.t2, tLimit));
    }

    const clipped = tb > tLimit + EPS || ta > tLimit + EPS;
    const taC = Math.min(ta, tLimit);
    const tbC = Math.min(tb, tLimit);
    const ea = evaluateActor(compiled, taC);
    const eb = evaluateActor(compiled, tbC);
    return {
      ta: taC,
      tb: tbC,
      deltaS: Math.max(0, eb.s - ea.s),
      deltaD: eb.d - ea.d,
      xA: ea.x,
      xB: eb.x,
      vA: ea.v,
      vB: eb.v,
      tLimit,
      clipped
    };
  }

  /** Sample exact curves x(t), d(t), s(t), v(t), a(t) including all critical breakpoints */
  function sampleSeries(compiled, tMaxOpt, numSteps = 120) {
    const tMax = Math.min(compiled.horizon, Math.max(0.1, Core.safeNum(tMaxOpt, compiled.horizon)));
    const ptsT = [0, tMax];
    for (const sg of compiled.segs) {
      if (sg.t0 >= 0 && sg.t0 <= tMax) ptsT.push(sg.t0);
      if (sg.t1 >= 0 && sg.t1 <= tMax) ptsT.push(sg.t1);
    }
    for (let i = 1; i < numSteps; i++) ptsT.push((tMax * i) / numSteps);
    const ts = Core.uniqueSorted(ptsT, 1e-6);
    const x = [], d = [], s = [], v = [], a = [];
    for (const t of ts) {
      const ev = evaluateActor(compiled, t);
      x.push({ t, val: ev.x });
      d.push({ t, val: ev.d });
      s.push({ t, val: ev.s });
      v.push({ t, val: ev.v });
      a.push({ t, val: ev.a });
    }
    return { ts, x, d, s, v, a };
  }

  return {
    compileActor,
    evaluateActor,
    buildBrakingActor,
    solveSpecialInterval,
    sampleSeries
  };
});
