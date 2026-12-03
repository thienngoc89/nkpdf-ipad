/**
 * NKPdf Dynamics Lab — Phase 0 Shared Physics Core (SI Units, FPS-Independent)
 * Pure JS (works in browser via window.NKDynamicsCore and Node via module.exports).
 * Zero DOM dependencies so 100% of physics math can be verified with node --test.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKDynamicsCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EPS = 1e-7;
  const VEL_EPS = 1e-4;
  const SUB_DT = 0.002;
  const MAX_TIMELINE_POINTS = 2400;

  function safeNum(v, fallback = 0) {
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  }

  function clamp(v, lo, hi) {
    const n = safeNum(v, lo);
    return Math.max(lo, Math.min(hi, n));
  }

  function degToRad(deg) {
    return (safeNum(deg, 0) * Math.PI) / 180;
  }

  function radToDeg(rad) {
    return (safeNum(rad, 0) * 180) / Math.PI;
  }

  function fmt(v, digits = 2) {
    const n = safeNum(v, 0);
    const cleaned = Math.abs(n) < 1e-9 ? 0 : n;
    return cleaned.toFixed(digits);
  }

  /**
   * Core Friction + Normal Force + Newton II Solver for a block on a planar surface.
   * Axis convention:
   *  - +x: along the surface in the positive direction (horizontal right, or along slope).
   *  - +y: outward normal perpendicular to the surface.
   *  - slopeDownRad: angle of surface tilting DOWNWARD along +x (0 = flat horizontal;
   *    > 0 means gravity pulls in +x with +mg*sin(slopeDownRad);
   *    < 0 means uphill along +x so gravity pulls in -x with mg*sin(slopeDownRad) < 0).
   *  - Each applied force has { F >= 0, betaDeg, label }, where betaDeg is measured
   *    from +x toward +y:
   *      betaDeg = 0°   -> parallel along +x
   *      betaDeg = +30° -> pulling up-right (Fx > 0, Fy > 0 -> reduces N)
   *      betaDeg = -30° -> pushing down-right (Fx > 0, Fy < 0 -> increases N)
   *      betaDeg = 180° -> pulling along -x
   */
  function solvePlanarBlockForces(params) {
    const m = Math.max(0.1, safeNum(params.m, 2));
    const g = Math.max(0.1, safeNum(params.g, 10));
    const slopeDownRad = degToRad(safeNum(params.slopeDownDeg, 0));
    const muStatic = Math.max(0, safeNum(params.muStatic, 0));
    const muKinetic = params.separateMu
      ? Math.max(0, safeNum(params.muKinetic, muStatic))
      : muStatic;
    const vel = safeNum(params.vel, 0);

    const P = m * g;
    const Px = P * Math.sin(slopeDownRad);
    const Py = -P * Math.cos(slopeDownRad);

    const rawForces = Array.isArray(params.forces) ? params.forces : [];
    const forces = [];
    let FextX = 0;
    let FextY = 0;
    for (let i = 0; i < rawForces.length; i++) {
      const fObj = rawForces[i];
      if (!fObj) continue;
      const F = Math.max(0, safeNum(fObj.F, 0));
      const betaDeg = safeNum(fObj.betaDeg, 0);
      const betaRad = degToRad(betaDeg);
      const fx = F * Math.cos(betaRad);
      const fy = F * Math.sin(betaRad);
      FextX += fx;
      FextY += fy;
      forces.push({
        F,
        betaDeg,
        betaRad,
        fx,
        fy,
        label: fObj.label || (rawForces.length > 1 ? `F${i + 1}` : 'F'),
        active: F > 1e-6
      });
    }

    // Normal reaction required to prevent penetrating the surface: N + Py + FextY = 0 => N = -Py - FextY
    const Nraw = -Py - FextY;
    const liftedOff = Nraw <= 1e-7;
    const N = liftedOff ? 0 : Nraw;

    const fDrive = Px + FextX;
    const fFricMax = muStatic * N;
    const fFricSlide = muKinetic * N;

    let motionState = 'rest'; // 'rest' | 'static' | 'sliding' | 'lifted'
    let isStatic = false;
    let fFric = 0;
    let ax = 0;
    let ay = 0;

    if (liftedOff) {
      motionState = 'lifted';
      isStatic = false;
      fFric = 0;
      ax = fDrive / m;
      ay = Math.max(0, (Py + FextY) / m);
    } else if (Math.abs(vel) < VEL_EPS) {
      if (Math.abs(fDrive) <= EPS) {
        motionState = 'rest';
        isStatic = true;
        fFric = 0;
        ax = 0;
      } else if (muStatic > 0 && Math.abs(fDrive) <= fFricMax + EPS) {
        // Static friction NEVER exceeds |fDrive| — exact balance, NOT blindly mu_n * N!
        motionState = 'static';
        isStatic = true;
        fFric = -fDrive;
        ax = 0;
      } else {
        motionState = 'sliding';
        isStatic = false;
        const dir = fDrive > 0 ? 1 : -1;
        fFric = -dir * fFricSlide;
        ax = (fDrive + fFric) / m;
      }
    } else {
      motionState = 'sliding';
      isStatic = false;
      const dir = vel > 0 ? 1 : -1;
      fFric = -dir * fFricSlide;
      ax = (fDrive + fFric) / m;
    }

    const FnetX = fDrive + fFric;
    const FnetY = liftedOff ? (Py + FextY) : 0;
    const Fnet = Math.hypot(FnetX, FnetY);

    return {
      m,
      g,
      slopeDownDeg: safeNum(params.slopeDownDeg, 0),
      slopeDownRad,
      muStatic,
      muKinetic,
      P,
      Px,
      Py,
      forces,
      FextX,
      FextY,
      Nraw,
      N,
      liftedOff,
      fDrive,
      fFricMax,
      fFricSlide,
      fFric,
      isStatic,
      motionState,
      FnetX,
      FnetY,
      Fnet,
      ax,
      ay,
      vel
    };
  }

  /**
   * FPS-independent sub-stepped integrator with exact zero-velocity crossing
   * and optional timed force cut-off event.
   * Returns { t, x, s, v, hitBound, stoppedByFriction, events[] }.
   */
  function integratePlanarStep(state, evalPhysAt, dtRaw, opts) {
    const dt = clamp(dtRaw, 0, 0.05);
    if (dt <= 0) return { ...state, hitBound: false, stoppedByFriction: false, events: [] };

    const sMin = safeNum(opts && opts.sMin, -1000);
    const sMax = safeNum(opts && opts.sMax, 1000);
    const cutTime = opts && typeof opts.cutTime === 'number' && opts.cutTime > 0 ? opts.cutTime : null;
    const onCutForce = opts && typeof opts.onCutForce === 'function' ? opts.onCutForce : null;

    let t = safeNum(state.t, 0);
    let x = safeNum(state.x, 0);
    let s = safeNum(state.s, 0);
    let v = safeNum(state.v, 0);
    let remaining = dt;
    let hitBound = false;
    let stoppedByFriction = false;
    const events = [];

    let guard = 0;
    while (remaining > 1e-9 && guard < 128) {
      guard++;
      let h = Math.min(SUB_DT, remaining);

      // Exact scheduled force cut-off event
      if (cutTime !== null && t < cutTime - 1e-9 && t + h >= cutTime - 1e-9) {
        h = Math.max(1e-9, cutTime - t);
      }

      const phys = evalPhysAt(t, x, v);
      const a = safeNum(phys.ax, 0);

      // Exact zero-crossing / near-zero stopping event (v -> 0) to prevent jitter around rest
      if (Math.abs(v) >= VEL_EPS && Math.abs(a) > EPS) {
        const nextV = v + a * h;
        const deceleratingTowardZero = v * a < 0;
        if (v * nextV <= 0 || (deceleratingTowardZero && Math.abs(nextV) < VEL_EPS)) {
          const hStop = clamp(-v / a, 0, h);
          const dx = v * hStop + 0.5 * a * hStop * hStop;
          x += dx;
          s += Math.abs(dx);
          t += hStop;
          v = 0;
          remaining -= hStop;

          const postPhys = evalPhysAt(t, x, 0);
          events.push({ t, x, s, v: 0, a: postPhys.ax, type: 'zero_v', label: 'v = 0' });
          if (postPhys.isStatic) {
            stoppedByFriction = true;
            if (remaining > 1e-9) {
              t += remaining;
              remaining = 0;
            }
            break;
          }
          continue;
        }
      }

      // If static at rest, advance clock cleanly without motion
      if (phys.isStatic && Math.abs(v) < VEL_EPS) {
        t += h;
        remaining -= h;
      } else {
        const dx = v * h + 0.5 * a * h * h;
        const nextX = x + dx;
        if (nextX > sMax) {
          const frac = Math.abs(dx) > EPS ? clamp((sMax - x) / dx, 0, 1) : 1;
          s += Math.abs(sMax - x);
          x = sMax;
          t += h * frac;
          v = 0;
          hitBound = true;
          events.push({ t, x, s, v: 0, a: 0, type: 'bound_max', label: 'Cuối đường' });
          break;
        } else if (nextX < sMin) {
          const frac = Math.abs(dx) > EPS ? clamp((sMin - x) / dx, 0, 1) : 1;
          s += Math.abs(sMin - x);
          x = sMin;
          t += h * frac;
          v = 0;
          hitBound = true;
          events.push({ t, x, s, v: 0, a: 0, type: 'bound_min', label: 'Đầu đường' });
          break;
        } else {
          x = nextX;
          s += Math.abs(dx);
          v += a * h;
          t += h;
          remaining -= h;
        }
      }

      // Trigger cut-force callback precisely at cutTime
      if (cutTime !== null && onCutForce && Math.abs(t - cutTime) <= 1e-6) {
        const didCut = onCutForce(t, x, v);
        if (didCut) {
          events.push({ t, x, s, v, a, type: 'cut_force', label: 'Ngừng lực' });
        }
      }
    }

    return { t, x, s, v, hitBound, stoppedByFriction, events };
  }

  /**
   * Compact timeline sample recorder & scrubber lookup.
   */
  function createTimeline() {
    return { samples: [], events: [] };
  }

  function pushTimelineSample(tl, sample, minDt = 0.02, force = false) {
    if (!tl || !Array.isArray(tl.samples)) return;
    const arr = tl.samples;
    if (!force && arr.length > 0 && sample.t - arr[arr.length - 1].t < minDt) return;
    if (arr.length >= MAX_TIMELINE_POINTS) {
      // Decimate older half by 2x to keep bounded memory without losing start/end
      const next = [];
      for (let i = 0; i < arr.length; i++) {
        if (i === 0 || i >= arr.length - 400 || i % 2 === 0) next.push(arr[i]);
      }
      tl.samples = next;
    }
    tl.samples.push(sample);
  }

  function findTimelineAt(tl, targetT) {
    if (!tl || !Array.isArray(tl.samples) || tl.samples.length === 0) return null;
    const arr = tl.samples;
    if (targetT <= arr[0].t) return arr[0];
    if (targetT >= arr[arr.length - 1].t) return arr[arr.length - 1];
    let lo = 0;
    let hi = arr.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (arr[mid].t <= targetT) lo = mid;
      else hi = mid;
    }
    const a = arr[lo];
    const b = arr[hi];
    return Math.abs(targetT - a.t) <= Math.abs(b.t - targetT) ? a : b;
  }

  return {
    EPS,
    VEL_EPS,
    SUB_DT,
    safeNum,
    clamp,
    degToRad,
    radToDeg,
    fmt,
    solvePlanarBlockForces,
    integratePlanarStep,
    createTimeline,
    pushTimelineSample,
    findTimelineAt
  };
});
