/**
 * NKPdf Oscillation & Wave Lab — Shared Harmonic Oscillator Engine (VL11 Chương I: Bài 1–7)
 * Exact analytical SHM, unit-circle shortest time solver, horizontal & vertical spring pendulum,
 * small-angle & exact RK4 large-angle simple pendulum, energy transfer, damped/forced resonance,
 * and Fresnel superposition of two oscillations.
 * Pure JS UMD (Browser window.NKOscHarmonicSolver + Node module.exports).
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKOscWaveCore) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKOscHarmonicSolver = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const PI = Math.PI;
  const TWO_PI = 2 * Math.PI;

  /** Evaluate x(t) = A cos(omega*t + phi), v(t), a(t) in consistent units (e.g., cm or m) */
  function evalSHM(A, omega, phiRad, t) {
    const amp = Math.max(0, Core.safeNum(A, 5));
    const w = Math.max(0.05, Core.safeNum(omega, PI));
    const phi = Core.safeNum(phiRad, 0);
    const time = Math.max(0, Core.safeNum(t, 0));
    const phase = w * time + phi;
    const c = Math.cos(phase);
    const s = Math.sin(phase);
    const x = amp * c;
    const v = -amp * w * s;
    const a = -amp * w * w * c;
    return {
      A: amp, omega: w, phi, t: time,
      T: TWO_PI / w,
      f: w / TWO_PI,
      phase,
      phaseWrapped: Core.wrapAnglePi(phase),
      x, v, a,
      vMax: amp * w,
      aMax: amp * w * w
    };
  }

  /**
   * Solve exact shortest time on reference circle from (x1, dir1) to (x2, dir2).
   * dir: +1 means moving in +Ox (lower half of unit circle, sin(phi) < 0),
   *      -1 means moving in -Ox (upper half of unit circle, sin(phi) > 0).
   */
  function solveCircleTime(A, omega, x1, dir1, x2, dir2) {
    const amp = Math.max(1e-4, Core.safeNum(A, 6));
    const w = Math.max(0.05, Core.safeNum(omega, PI));
    const c1 = Core.clamp(Core.safeNum(x1, 0) / amp, -1, 1);
    const c2 = Core.clamp(Core.safeNum(x2, amp) / amp, -1, 1);
    const a1 = Math.acos(c1); // [0, pi]
    const a2 = Math.acos(c2);
    const phi1 = dir1 >= 0 ? -a1 : a1; // sin(-a1) <= 0 => v >= 0
    const phi2 = dir2 >= 0 ? -a2 : a2;
    let dPhi = Core.wrapAngle2Pi(phi2 - phi1);
    if (dPhi < 1e-6) dPhi = TWO_PI; // full cycle if identical state
    const dt = dPhi / w;
    const T = TWO_PI / w;

    // Exact path length traversed along Ox during counter-clockwise sweep phi1 -> phi1 + dPhi
    const samples = 180;
    let pathLen = 0;
    let prevX = amp * Math.cos(phi1);
    for (let i = 1; i <= samples; i++) {
      const ph = phi1 + (dPhi * i) / samples;
      const curX = amp * Math.cos(ph);
      pathLen += Math.abs(curX - prevX);
      prevX = curX;
    }
    return {
      phi1, phi2, dPhi, dt,
      dtOverT: dt / T,
      pathLen,
      x1: amp * c1,
      x2: amp * c2
    };
  }

  /**
   * Exact Spring Pendulum solver (Horizontal OR Vertical).
   * Inputs in SI: m (kg), k (N/m), A (m), phiRad (rad), g (m/s^2), orientation ('horizontal'|'vertical').
   * Positive Ox axis: rightward for horizontal; DOWNWARD for vertical (SGK convention: F_dh = -k*(dl0 + x)).
   */
  function evalSpring(params, t) {
    const p = params || {};
    const m = Core.clamp(Core.safeNum(p.m, 0.2), 0.02, 50);
    const k = Core.clamp(Core.safeNum(p.k, 20), 1, 5000);
    const A = Core.clamp(Core.safeNum(p.A, 0.06), 0.005, 1.0);
    const phi = Core.safeNum(p.phiRad, 0);
    const g = Core.clamp(Core.safeNum(p.g, 10), 1, 25);
    const isVertical = p.orientation === 'vertical';

    const omega = Math.sqrt(k / m);
    const T = TWO_PI / omega;
    const f = 1 / T;
    const dl0 = isVertical ? (m * g) / k : 0; // equilibrium static elongation (m)
    const shm = evalSHM(A, omega, phi, t);

    const Fkv = -k * shm.x; // restoring force (N)
    const extension = dl0 + shm.x; // >0 stretched, <0 compressed
    const Fdh = -k * extension; // elastic force along Ox (N)
    const FdhMax = k * (dl0 + A);
    const FdhMin = isVertical ? (A >= dl0 ? 0 : k * (dl0 - A)) : 0;
    const isCompressed = isVertical ? (extension < -1e-9) : (shm.x < -1e-9);
    let tCompressed = 0;
    if (isVertical) {
      if (A > dl0 + 1e-9) {
        tCompressed = (2 / omega) * Math.acos(Core.clamp(dl0 / A, -1, 1));
      }
    } else {
      tCompressed = T * 0.5;
    }

    const W = 0.5 * k * A * A;
    const Wt = 0.5 * k * shm.x * shm.x;
    const Wd = Math.max(0, W - Wt);

    return {
      m, k, A, g, isVertical, omega, T, f, dl0,
      x: shm.x, v: shm.v, a: shm.a, phase: shm.phase,
      vMax: shm.vMax, aMax: shm.aMax,
      Fkv, Fdh, extension, FdhMax, FdhMin,
      isCompressed, tCompressed, tStretched: T - tCompressed,
      W, Wt, Wd
    };
  }

  /**
   * Exact complete elliptic integral K(k) via Arithmetic-Geometric Mean (AGM)
   * for exact large-angle simple pendulum period T_exact = T_small * (2/pi) * K(sin(alpha0/2)).
   */
  function ellipticK(kSinHalf) {
    let a = 1;
    let b = Math.sqrt(Math.max(1e-12, 1 - kSinHalf * kSinHalf));
    for (let i = 0; i < 12; i++) {
      const an = 0.5 * (a + b);
      const bn = Math.sqrt(a * b);
      if (Math.abs(an - bn) < 1e-12) { a = an; break; }
      a = an; b = bn;
    }
    return PI / (2 * a);
  }

  /**
   * Simple Pendulum solver: both small-angle analytical AND exact RK4 nonlinear integration.
   * Inputs: L (m), g (m/s^2), m (kg), alpha0Deg (deg), useNonlinear (bool).
   */
  function evalPendulum(params, t) {
    const p = params || {};
    const L = Core.clamp(Core.safeNum(p.L, 1.0), 0.1, 10);
    const g = Core.clamp(Core.safeNum(p.g, 9.8), 1, 25);
    const m = Core.clamp(Core.safeNum(p.m, 0.2), 0.02, 20);
    const alpha0Deg = Core.clamp(Core.safeNum(p.alpha0Deg, 10), 1, 75);
    const alpha0 = Core.degToRad(alpha0Deg);
    const time = Math.max(0, Core.safeNum(t, 0));

    const omega0 = Math.sqrt(g / L);
    const T_small = TWO_PI / omega0;
    const T_exact = T_small * (2 / PI) * ellipticK(Math.sin(alpha0 * 0.5));

    // Small-angle analytical state (starting from release at +alpha0)
    const alphaSmall = alpha0 * Math.cos(omega0 * time);
    const omegaSmall = -alpha0 * omega0 * Math.sin(omega0 * time);

    // Exact nonlinear state via fixed-step RK4 modulo T_exact (zero drift, FPS-independent!)
    const tMod = time % T_exact;
    let th = alpha0, om = 0;
    const hMax = 0.005;
    const steps = Math.max(1, Math.ceil(tMod / hMax));
    const h = tMod / steps;
    const accFn = (ang) => -(g / L) * Math.sin(ang);
    for (let i = 0; i < steps; i++) {
      const k1t = om, k1o = accFn(th);
      const k2t = om + 0.5 * h * k1o, k2o = accFn(th + 0.5 * h * k1t);
      const k3t = om + 0.5 * h * k2o, k3o = accFn(th + 0.5 * h * k2t);
      const k4t = om + h * k3o, k4o = accFn(th + h * k3t);
      th += (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
      om += (h / 6) * (k1o + 2 * k2o + 2 * k3o + k4o);
    }

    const useNL = Boolean(p.useNonlinear || alpha0Deg > 10.5);
    const alpha = useNL ? th : alphaSmall;
    const omegaInst = useNL ? om : omegaSmall;
    const s = L * alpha;
    const s0 = L * alpha0;
    const v = L * omegaInst;
    const aTan = -g * Math.sin(alpha);
    const aNorm = (v * v) / L;
    const tension = m * g * Math.cos(alpha) + m * aNorm; // exact = mg(3cos(alpha) - 2cos(alpha0))
    const P = m * g;
    const Pt = -m * g * Math.sin(alpha);
    const Pn = m * g * Math.cos(alpha);
    const Wt = m * g * L * (1 - Math.cos(alpha));
    const W = m * g * L * (1 - Math.cos(alpha0));
    const Wd = Math.max(0, W - Wt);

    return {
      L, g, m, alpha0Deg, alpha0, omega0,
      T_small, T_exact, T: useNL ? T_exact : T_small,
      periodErrorPct: ((T_exact - T_small) / T_small) * 100,
      useNonlinear: useNL,
      alpha, alphaDeg: Core.radToDeg(alpha),
      alphaSmall, alphaSmallDeg: Core.radToDeg(alphaSmall),
      omegaInst, s, s0, v, vMax: Math.sqrt(Math.max(0, 2 * g * L * (1 - Math.cos(alpha0)))),
      aTan, aNorm, tension, tensionMax: m * g * (3 - 2 * Math.cos(alpha0)),
      P, Pt, Pn, W, Wd, Wt
    };
  }

  /**
   * Energy in SHM (VL11 Bài 5 & 7): exact W_d, W_t, W with frequency 2f (period T/2).
   */
  function evalEnergy(params, t) {
    const p = params || {};
    const m = Core.clamp(Core.safeNum(p.m, 0.25), 0.02, 20);
    const k = Core.clamp(Core.safeNum(p.k, 25), 1, 2000);
    const A = Core.clamp(Core.safeNum(p.A, 0.08), 0.01, 0.5);
    const phi = Core.safeNum(p.phiRad, 0);
    const omega = Math.sqrt(k / m);
    const shm = evalSHM(A, omega, phi, t);
    const W = 0.5 * k * A * A;
    const Wt = 0.5 * k * shm.x * shm.x;
    const Wd = Math.max(0, W - Wt);
    return {
      ...shm,
      m, k, W, Wt, Wd,
      T_energy: shm.T * 0.5,
      fracWd: W > 1e-12 ? Wd / W : 0,
      fracWt: W > 1e-12 ? Wt / W : 0,
      xEqualEnergy: A / Math.SQRT2 // |x| where Wd = Wt
    };
  }

  /**
   * Damped Oscillation & Forced Resonance Solver (VL11 Bài 6).
   * Supports underdamped (beta < omega0), critically damped (beta == omega0), overdamped (beta > omega0),
   * AND steady-state forced amplitude A(f_drive) = (F0/m) / sqrt((w0^2 - w^2)^2 + (2*beta*w)^2).
   */
  function evalDamped(A0, f0, beta, t) {
    const amp0 = Math.max(0.1, Core.safeNum(A0, 6));
    const freq0 = Core.clamp(Core.safeNum(f0, 1.0), 0.2, 5.0);
    const w0 = TWO_PI * freq0;
    const b = Core.clamp(Core.safeNum(beta, 0.25), 0, 20);
    const time = Math.max(0, Core.safeNum(t, 0));
    const env = amp0 * Math.exp(-b * time);

    let x = 0, v = 0, regime = 'underdamped';
    if (b < w0 - 1e-4) {
      const wd = Math.sqrt(w0 * w0 - b * b);
      // Starts at x(0) = A0, v(0) = 0: x(t) = A0 * e^(-bt) * (cos(wd*t) + (b/wd)*sin(wd*t))
      const c = Math.cos(wd * time);
      const s = Math.sin(wd * time);
      x = env * (c + (b / wd) * s);
      v = -env * ((w0 * w0) / wd) * s;
    } else if (Math.abs(b - w0) <= 1e-4) {
      regime = 'critical';
      x = env * (1 + b * time);
      v = -env * b * b * time;
    } else {
      regime = 'overdamped';
      const g = Math.sqrt(b * b - w0 * w0);
      const r1 = -b + g, r2 = -b - g;
      const c1 = amp0 * (-r2) / (r1 - r2);
      const c2 = amp0 * (r1) / (r1 - r2);
      x = c1 * Math.exp(r1 * time) + c2 * Math.exp(r2 * time);
      v = c1 * r1 * Math.exp(r1 * time) + c2 * r2 * Math.exp(r2 * time);
    }
    const energyFrac = Core.clamp((x * x + (v / w0) * (v / w0)) / (amp0 * amp0), 0, 1);
    return { x, v, env, w0, T0: 1 / freq0, beta: b, regime, energyFrac };
  }

  function evalForcedResonance(f0, fDrive, beta, F0OverM = 18) {
    const freq0 = Core.clamp(Core.safeNum(f0, 1.5), 0.3, 5.0);
    const fd = Core.clamp(Core.safeNum(fDrive, 1.5), 0.1, 6.0);
    const b = Core.clamp(Core.safeNum(beta, 0.35), 0.08, 6.0);
    const w0 = TWO_PI * freq0;
    const wd = TWO_PI * fd;
    const denom = Math.hypot(w0 * w0 - wd * wd, 2 * b * wd);
    const amp = (Core.safeNum(F0OverM, 18)) / Math.max(1e-6, denom);
    const phaseLag = Math.atan2(2 * b * wd, w0 * w0 - wd * wd); // [0, pi]
    const ampAtF0 = (Core.safeNum(F0OverM, 18)) / Math.max(1e-6, 2 * b * w0);
    const isResonant = Math.abs(fd - freq0) <= Math.max(0.06, freq0 * 0.05);
    return {
      f0: freq0, fDrive: fd, beta: b, w0, wd,
      amp, ampAtF0, phaseLag, isResonant,
      xAt: (t) => amp * Math.cos(wd * t - phaseLag),
      fExtAt: (t) => Math.cos(wd * t)
    };
  }

  /**
   * Fresnel Superposition of 2 same-frequency SHMs:
   * x1 = A1 cos(wt + phi1), x2 = A2 cos(wt + phi2) => x = A cos(wt + phi).
   */
  function evalSuperposition(A1, phi1Rad, A2, phi2Rad, omega, t) {
    const a1 = Math.max(0, Core.safeNum(A1, 4));
    const a2 = Math.max(0, Core.safeNum(A2, 3));
    const p1 = Core.safeNum(phi1Rad, 0);
    const p2 = Core.safeNum(phi2Rad, PI / 2);
    const w = Math.max(0.05, Core.safeNum(omega, PI));
    const time = Math.max(0, Core.safeNum(t, 0));

    const rx = a1 * Math.cos(p1) + a2 * Math.cos(p2);
    const ry = a1 * Math.sin(p1) + a2 * Math.sin(p2);
    const A = Math.hypot(rx, ry);
    const phi = A > 1e-9 ? Math.atan2(ry, rx) : 0;

    const dPhi = Core.wrapAnglePi(p2 - p1);
    const absD = Math.abs(dPhi);
    let phaseLabel = 'Lệch pha bất kì';
    if (absD < 0.04) phaseLabel = 'Cùng pha (A = A₁ + A₂)';
    else if (Math.abs(absD - PI) < 0.04) phaseLabel = 'Ngược pha (A = |A₁ − A₂|)';
    else if (Math.abs(absD - PI * 0.5) < 0.04) phaseLabel = 'Vuông pha (A = √(A₁² + A₂²))';

    const x1 = a1 * Math.cos(w * time + p1);
    const x2 = a2 * Math.cos(w * time + p2);
    const x = x1 + x2;

    return {
      A1: a1, phi1: p1, A2: a2, phi2: p2, omega: w, T: TWO_PI / w,
      A, phi, dPhi, phaseLabel,
      x1, x2, x,
      ang1: w * time + p1,
      ang2: w * time + p2,
      angRes: w * time + phi
    };
  }

  return {
    evalSHM,
    solveCircleTime,
    evalSpring,
    ellipticK,
    evalPendulum,
    evalEnergy,
    evalDamped,
    evalForcedResonance,
    evalSuperposition
  };
});
