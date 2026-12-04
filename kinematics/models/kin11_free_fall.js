/**
 * NKPdf Kinematics Model KIN11 — Rơi tự do & 10 Dạng toán Cơ bản – Nâng cao (Bài 10 — SGK VL10 KNTT)
 * All 10 classic forms:
 *   1. single         (TK-11: Một vật rơi tự do từ h0; g ∈ {9.8, 9.81, 10})
 *   2. strobe_135     (Ảnh hoạt nghiệm cách đều Δt — tỉ lệ 1 : 3 : 5 : 7)
 *   3. special_sec    (Quãng đường giây thứ n / n giây đầu / n giây cuối / giây cuối, chặn chặt tại t_chạm)
 *   4. split_time     (TK-12: Chia thời gian rơi — nửa đầu / nửa cuối 1:3, hoặc tỉ lệ p)
 *   5. split_height   (Chia độ cao rơi — nửa độ cao đầu / nửa độ cao cuối)
 *   6. two_drops      (Hai vật rơi tự do cùng/khác độ cao × đồng thời/lệch giờ Δt)
 *   7. water_drops    (Nhiều giọt nước rơi liên tiếp — THUẬN & BÀI TOÁN NGƯỢC TK-14!)
 *   8. window_drop    (Vật rơi qua cửa sổ nhiều tầng — thuận & ngược H, Δt -> v_trên, h_trên!)
 *   9. vacuum_vs_air  (So sánh chân không a1=a2=g độc lập m vs có lực cản F_c = k·v² dán nhãn giả thiết!)
 *  10. two_vertical   (Hai vật chuyển động thẳng đứng gặp nhau + nút 1 chạm mở KIN13 cho 1 vật ném!)
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinCompApparatus) || (typeof require === 'function' ? require('../components/lab_apparatus.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin11_free_fall = api;
    root.NKKinematicsModels.vl10_kin_11 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, TimeCtrl, Rnd, App) {
  'use strict';

  const EPS = 1e-9;

  function makePreset(presetId) {
    const base = {
      preset: 'single', h0: 80, g: 10,
      strobeDt: 1,
      secKind: 'last_sec', secN: 1,
      timeRatio: 0.5, heightRatio: 0.5,
      two: { h1: 80, h2: 45, dt2: 1 },
      drops: { reverseMode: true, count: 5, i: 1, j: 3, distD: 6, dt: 0.4 },
      win: { reverseMode: true, heightM: 2, dtPass: 0.2, yBottom: 12 },
      air: { enabled: false, m1: 1.0, k1: 0.002, m2: 0.05, k2: 0.02 },
      vert2: { h1: 45, v01: 0, h2: 0, v02: 20, dt2: 0 }
    };
    const overrides = {
      single: { preset: 'single', h0: 80, g: 10 },
      strobe_135: { preset: 'strobe_135', h0: 80, g: 10, strobeDt: 1 },
      special_sec: { preset: 'special_sec', h0: 80, g: 10, secKind: 'last_sec', secN: 1 },
      split_time: { preset: 'split_time', h0: 80, g: 10, timeRatio: 0.5 },
      split_height: { preset: 'split_height', h0: 80, g: 10, heightRatio: 0.5 },
      two_drops: { preset: 'two_drops', h0: 80, g: 10, two: { h1: 80, h2: 45, dt2: 1 } },
      water_drops: { preset: 'water_drops', h0: 8, g: 10, drops: { reverseMode: true, count: 5, i: 1, j: 3, distD: 6, dt: 0.316227766 } },
      window_drop: { preset: 'window_drop', h0: 20, g: 10, win: { reverseMode: true, heightM: 2, dtPass: 0.2, yBottom: 6 } },
      vacuum_vs_air: { preset: 'vacuum_vs_air', h0: 60, g: 9.8, air: { enabled: false, m1: 1.0, k1: 0.001, m2: 0.05, k2: 0.02 } },
      two_vertical: { preset: 'two_vertical', h0: 45, g: 10, vert2: { h1: 45, v01: 0, h2: 0, v02: 20, dt2: 0 } }
    };
    return { ...base, ...(overrides[presetId] || overrides.single) };
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '10 dạng bài Rơi tự do (Cơ bản & Nâng cao)', defaultBasic: true },
    { id: 'g_picker', label: 'Gia tốc rơi tự do g (9,8 / 9,81 / 10 m/s²)', defaultBasic: true },
    { id: 'form_params', label: 'Thông số độ cao h₀ / giọt nước / cửa sổ / 2 vật', defaultBasic: true }
  ];

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'single');
    const p = {
      ...base, ...(raw || {}),
      two: { ...base.two, ...(raw && raw.two ? raw.two : {}) },
      drops: { ...base.drops, ...(raw && raw.drops ? raw.drops : {}) },
      win: { ...base.win, ...(raw && raw.win ? raw.win : {}) },
      air: { ...base.air, ...(raw && raw.air ? raw.air : {}) },
      vert2: { ...base.vert2, ...(raw && raw.vert2 ? raw.vert2 : {}) }
    };
    p.h0 = Core.clamp(Core.safeNum(p.h0, base.h0), 2, 500);
    p.g = Core.clamp(Core.safeNum(p.g, 10), 1, 25);
    p.strobeDt = Core.clamp(Core.safeNum(p.strobeDt, 1), 0.1, 2);
    if (!['last_sec', 'nth_sec', 'first_n', 'last_n'].includes(p.secKind)) p.secKind = 'last_sec';
    p.secN = Core.clamp(Core.safeNum(p.secN, 1), 0.2, 15);
    p.timeRatio = Core.clamp(Core.safeNum(p.timeRatio, 0.5), 0.1, 0.9);
    p.heightRatio = Core.clamp(Core.safeNum(p.heightRatio, 0.5), 0.1, 0.9);
    p.two.h1 = Core.clamp(Core.safeNum(p.two.h1, 80), 5, 300);
    p.two.h2 = Core.clamp(Core.safeNum(p.two.h2, 45), 5, 300);
    p.two.dt2 = Core.clamp(Core.safeNum(p.two.dt2, 1), 0, 10);
    p.drops.reverseMode = Boolean(p.drops.reverseMode);
    p.drops.count = Math.round(Core.clamp(Core.safeNum(p.drops.count, 5), 2, 10));
    p.drops.i = Math.round(Core.clamp(Core.safeNum(p.drops.i, 1), 1, p.drops.count - 1));
    p.drops.j = Math.round(Core.clamp(Core.safeNum(p.drops.j, 3), p.drops.i + 1, p.drops.count));
    p.drops.distD = Core.clamp(Core.safeNum(p.drops.distD, 6), 0.1, 200);
    p.drops.dt = Core.clamp(Core.safeNum(p.drops.dt, 0.4), 0.05, 3);
    p.win.reverseMode = Boolean(p.win.reverseMode);
    p.win.heightM = Core.clamp(Core.safeNum(p.win.heightM, 2), 0.5, 20);
    p.win.dtPass = Core.clamp(Core.safeNum(p.win.dtPass, 0.2), 0.05, 5);
    p.win.yBottom = Core.clamp(Core.safeNum(p.win.yBottom, 6), 0, 200);
    p.air.enabled = Boolean(p.air.enabled);
    p.air.m1 = Core.clamp(Core.safeNum(p.air.m1, 1.0), 0.01, 20);
    p.air.k1 = Core.clamp(Core.safeNum(p.air.k1, 0.001), 0, 1);
    p.air.m2 = Core.clamp(Core.safeNum(p.air.m2, 0.05), 0.005, 20);
    p.air.k2 = Core.clamp(Core.safeNum(p.air.k2, 0.02), 0, 1);
    p.vert2.h1 = Core.clamp(Core.safeNum(p.vert2.h1, 45), 5, 200);
    p.vert2.v01 = Core.clamp(Core.safeNum(p.vert2.v01, 0), -40, 40);
    p.vert2.h2 = Core.clamp(Core.safeNum(p.vert2.h2, 0), 0, 100);
    p.vert2.v02 = Core.clamp(Core.safeNum(p.vert2.v02, 20), 0, 60);
    p.vert2.dt2 = Core.clamp(Core.safeNum(p.vert2.dt2, 0), 0, 5);
    return p;
  }

  /** Exact single-body free fall solver strictly clamped at ground y >= 0 (TB-10) */
  function solveFreeFallSingle({ h0, g, t }) {
    const H = Math.max(0.1, Core.safeNum(h0, 80));
    const G = Math.max(0.1, Core.safeNum(g, 10));
    const tLand = Math.sqrt((2 * H) / G);
    const vLand = G * tLand;
    const tClamped = Core.clamp(Core.safeNum(t, 0), 0, tLand);
    const s = 0.5 * G * tClamped * tClamped;
    const y = Math.max(0, H - s);
    const v = G * tClamped;
    const landed = Core.safeNum(t, 0) >= tLand - 1e-9;
    return { h0: H, g: G, t: tClamped, tLand, vLand, s, y, v, landed };
  }

  /** Special interval on free fall strictly clamped to [0, tLand] */
  function solveFreeFallInterval(h0, g, secKind, n) {
    const base = solveFreeFallSingle({ h0, g, t: 0 });
    const tLand = base.tLand;
    let ta = 0, tb = tLand;
    if (secKind === 'last_sec') { ta = Math.max(0, tLand - 1); tb = tLand; }
    else if (secKind === 'last_n') { ta = Math.max(0, tLand - n); tb = tLand; }
    else if (secKind === 'first_n') { ta = 0; tb = Math.min(n, tLand); }
    else { ta = Math.max(0, Math.round(n) - 1); tb = Math.round(n); }
    const outOfRange = ta >= tLand - EPS;
    const taC = Math.min(ta, tLand), tbC = Math.min(tb, tLand);
    const sa = 0.5 * g * taC * taC;
    const sb = 0.5 * g * tbC * tbC;
    return { ta: taC, tb: tbC, deltaS: Math.max(0, sb - sa), sa, sb, tLand, outOfRange, clipped: tb > tLand + EPS };
  }

  /**
   * Classic Water Drops solver (Forward AND Exact Reverse TK-14!).
   * Reverse TK-14: When drop 1 hits ground, drop n starts falling; given distD between drop i and drop j (1<=i<j<=n):
   *   s_i - s_j = 0.5*g*[(n-i)^2 - (n-j)^2]*dt^2 = D => dt = sqrt(2D / (g * ((n-i)^2 - (n-j)^2)))
   *   T = (n-1)*dt, h = 0.5*g*T^2!
   */
  function solveWaterDrops(spec) {
    const g = Math.max(0.1, Core.safeNum(spec.g, 10));
    const n = Math.round(Core.clamp(Core.safeNum(spec.count, 5), 2, 10));
    let dt = Math.max(0.05, Core.safeNum(spec.dt, 0.4));
    let h0 = Math.max(0.5, Core.safeNum(spec.h0, 8));
    let T = Math.sqrt((2 * h0) / g);
    let valid = true, reason = '';
    const iIdx = Math.round(Core.clamp(Core.safeNum(spec.i, 1), 1, n - 1));
    const jIdx = Math.round(Core.clamp(Core.safeNum(spec.j, 3), iIdx + 1, n));
    const distD = Math.max(0.01, Core.safeNum(spec.distD, 6));

    if (spec.reverseMode) {
      const kI = n - iIdx;
      const kJ = n - jIdx;
      const diffSq = kI * kI - kJ * kJ;
      if (diffSq <= 0 || distD <= 0) {
        valid = false; reason = 'Chỉ số giọt phải thỏa 1 ≤ i < j ≤ n và khoảng cách D > 0!';
      } else {
        dt = Math.sqrt((2 * distD) / (g * diffSq));
        T = (n - 1) * dt;
        h0 = 0.5 * g * T * T;
      }
    }

    // Snapshot time defaults to exact T (when drop 1 hits ground!) if not animated
    const tEval = Core.safeNum(spec.t, T);
    const drops = [];
    for (let k = 1; k <= n; k++) {
      const tRelease = (k - 1) * dt;
      const tFall = Math.max(0, tEval - tRelease);
      const tEff = Math.min(tFall, T);
      const s = 0.5 * g * tEff * tEff;
      const y = Math.max(0, h0 - s);
      const v = g * tEff;
      const inAir = tEval >= tRelease - EPS && tFall < T - EPS;
      const landed = tFall >= T - EPS;
      drops.push({ k, tRelease, tFall: tEff, s, y, v, inAir, landed });
    }
    const dI = drops[iIdx - 1], dJ = drops[jIdx - 1];
    const distPair = dI && dJ ? Math.abs(dI.s - dJ.s) : 0;
    return { valid, reason, h0, g, n, dt, T, iIdx, jIdx, distD, distPair, drops, tEval };
  }

  /**
   * Window Drop Reverse & Forward Solver:
   * Given window height H and passage time dtPass:
   *   H = v_top * dt + 0.5 * g * dt^2 => v_top = H/dt - 0.5*g*dt.
   *   Valid iff v_top >= 0 <=> dt <= sqrt(2H/g)!
   *   h_above = v_top^2 / (2g).
   */
  function solveWindowDrop(spec) {
    const g = Math.max(0.1, Core.safeNum(spec.g, 10));
    const H = Math.max(0.2, Core.safeNum(spec.heightM, 2));
    const yBottom = Math.max(0, Core.safeNum(spec.yBottom, 6));
    const dtMaxFree = Math.sqrt((2 * H) / g);

    if (spec.reverseMode) {
      const dtPass = Math.max(0.01, Core.safeNum(spec.dtPass, 0.2));
      const vTop = H / dtPass - 0.5 * g * dtPass;
      if (vTop < -1e-7) {
        return {
          valid: false,
          reason: `Thời gian Δt = ${Core.fmt(dtPass, 2)} s lớn hơn thời gian rơi tự do suốt chiều cao cửa sổ (√(2H/g) = ${Core.fmt(dtMaxFree, 3)} s)!`,
          g, H, dtPass, dtMaxFree, h0: yBottom + H + 2, tLand: Math.sqrt(2 * (yBottom + H + 2) / g)
        };
      }
      const vTopClean = Math.max(0, vTop);
      const hAbove = (vTopClean * vTopClean) / (2 * g);
      const vBot = vTopClean + g * dtPass;
      const h0 = yBottom + H + hAbove;
      const tTop = vTopClean / g;
      const tBot = tTop + dtPass;
      const tLand = Math.sqrt((2 * h0) / g);
      return { valid: true, g, H, dtPass, vTop: vTopClean, vBot, hAbove, yBottom, yTop: yBottom + H, h0, tTop, tBot, tLand };
    }

    // Forward mode: given h0, window [yBottom, yBottom + H]
    const h0 = Math.max(yBottom + H + 0.1, Core.safeNum(spec.h0, 20));
    const hAbove = h0 - (yBottom + H);
    const tTop = Math.sqrt((2 * hAbove) / g);
    const tBot = Math.sqrt((2 * (h0 - yBottom)) / g);
    const dtPass = tBot - tTop;
    const vTop = g * tTop;
    const vBot = g * tBot;
    const tLand = Math.sqrt((2 * h0) / g);
    return { valid: true, g, H, dtPass, vTop, vBot, hAbove, yBottom, yTop: yBottom + H, h0, tTop, tBot, tLand };
  }

  /** Vacuum vs Air-Drag F_c = k*v^2 sub-stepped solver (dt = 0.002s, FPS independent!) */
  function solveAirDragAt(h0, g, m, k, tTarget) {
    if (k <= 1e-9) {
      const f = solveFreeFallSingle({ h0, g, t: tTarget });
      return { y: f.y, v: f.v, landed: f.landed, tLand: f.tLand };
    }
    const dt = 0.002;
    let y = h0, v = 0, t = 0, tLand = null;
    const limit = Math.max(tTarget, 25);
    let yAtTarget = h0, vAtTarget = 0, captured = false;
    while (t < limit) {
      if (!captured && t >= tTarget - 1e-9) {
        yAtTarget = y; vAtTarget = v; captured = true;
        if (tLand !== null) break;
      }
      const a = g - (k / m) * v * v;
      const vNext = v + a * dt;
      const yNext = y - 0.5 * (v + vNext) * dt;
      t += dt;
      if (yNext <= 0) {
        if (tLand === null) tLand = t;
        y = 0; v = vNext;
        if (!captured && t >= tTarget - 1e-9) { yAtTarget = 0; vAtTarget = v; captured = true; }
        if (captured) break;
      } else {
        y = yNext; v = vNext;
      }
    }
    return { y: captured ? yAtTarget : y, v: captured ? vAtTarget : v, landed: tLand !== null && tTarget >= tLand, tLand: tLand || limit };
  }

  /** Two vertical bodies meeting (Body 1 dropped/thrown from h1, Body 2 thrown upward from h2 at t=dt2) */
  function solveTwoVertical(vert2, g, tEval) {
    const h1 = vert2.h1, v01 = vert2.v01;
    const h2 = vert2.h2, v02 = vert2.v02, dt2 = vert2.dt2;
    // y1(t) = h1 + v01*t - 0.5*g*t^2; y2(t) = h2 + v02*(t-dt2) - 0.5*g*(t-dt2)^2 (for t >= dt2)
    // Difference y1 - y2 is LINEAR in t when both in air (gravity cancels out!)
    // y1 - y2 = (h1 - h2 + v02*dt2 + 0.5*g*dt2^2) + (v01 - v02 - g*dt2)*t = 0
    const q1 = Core.solveQuadratic(-0.5 * g, v01, h1);
    const tLand1 = Math.max(...q1.roots.filter((r) => r >= 0), 0.1);
    const q2 = Core.solveQuadratic(-0.5 * g, v02, h2);
    const tLand2 = dt2 + Math.max(...q2.roots.filter((r) => r >= 0), 0.1);
    const tMax = Math.max(tLand1, tLand2, 1);

    const B = v01 - v02 - g * dt2;
    const C = h1 - h2 + v02 * dt2 + 0.5 * g * dt2 * dt2;
    let meet = null;
    if (Math.abs(B) > EPS) {
      const tm = -C / B;
      if (tm >= dt2 - EPS && tm <= Math.min(tLand1, tLand2) + EPS) {
        const ym = h1 + v01 * tm - 0.5 * g * tm * tm;
        if (ym >= -1e-6) {
          meet = {
            t: tm, y: Math.max(0, ym),
            v1: v01 - g * tm,
            v2: v02 - g * (tm - dt2)
          };
        }
      }
    }
    const eval1 = (tt) => {
      const tc = Core.clamp(tt, 0, tLand1);
      return { y: Math.max(0, h1 + v01 * tc - 0.5 * g * tc * tc), v: v01 - g * tc };
    };
    const eval2 = (tt) => {
      if (tt < dt2) return { y: h2, v: 0 };
      const tc = Core.clamp(tt - dt2, 0, tLand2 - dt2);
      return { y: Math.max(0, h2 + v02 * tc - 0.5 * g * tc * tc), v: v02 - g * tc };
    };
    return { tMax, tLand1, tLand2, meet, st1: eval1(tEval), st2: eval2(tEval) };
  }

  function solveKin11(objOrParams, tEval) {
    const p = validateParams(objOrParams && objOrParams.params ? objOrParams.params : objOrParams);
    const rawT = tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0);
    if (p.preset === 'water_drops') {
      const d0 = solveWaterDrops({ ...p.drops, h0: p.h0, g: p.g, t: rawT > 1e-6 ? rawT : undefined });
      const tMax = Math.max(0.5, d0.T);
      const t = rawT > 1e-6 ? Core.clamp(rawT, 0, tMax) : tMax;
      const wd = solveWaterDrops({ ...p.drops, h0: p.h0, g: p.g, t });
      return { kind: 'water_drops', p, t, tMax, wd };
    }
    if (p.preset === 'window_drop') {
      const wd = solveWindowDrop({ ...p.win, h0: p.h0, g: p.g });
      const tMax = Math.max(0.5, wd.tLand || 2);
      const t = Core.clamp(rawT, 0, tMax);
      const st = solveFreeFallSingle({ h0: wd.h0, g: p.g, t });
      return { kind: 'window_drop', p, t, tMax, wd, st };
    }
    if (p.preset === 'two_drops') {
      const tL1 = Math.sqrt((2 * p.two.h1) / p.g);
      const tL2 = p.two.dt2 + Math.sqrt((2 * p.two.h2) / p.g);
      const tMax = Math.max(tL1, tL2);
      const t = Core.clamp(rawT, 0, tMax);
      const st1 = solveFreeFallSingle({ h0: p.two.h1, g: p.g, t });
      const st2 = t < p.two.dt2
        ? { h0: p.two.h2, g: p.g, t: 0, tLand: tL2 - p.two.dt2, y: p.two.h2, s: 0, v: 0, landed: false }
        : solveFreeFallSingle({ h0: p.two.h2, g: p.g, t: t - p.two.dt2 });
      return { kind: 'two_drops', p, t, tMax, st1, st2 };
    }
    if (p.preset === 'vacuum_vs_air') {
      const fVac = solveFreeFallSingle({ h0: p.h0, g: p.g, t: rawT });
      const b1 = solveAirDragAt(p.h0, p.g, p.air.m1, p.air.enabled ? p.air.k1 : 0, rawT);
      const b2 = solveAirDragAt(p.h0, p.g, p.air.m2, p.air.enabled ? p.air.k2 : 0, rawT);
      const tMax = Math.max(fVac.tLand, b1.tLand, b2.tLand);
      return { kind: 'vacuum_vs_air', p, t: Core.clamp(rawT, 0, tMax), tMax, b1, b2 };
    }
    if (p.preset === 'two_vertical') {
      const tv = solveTwoVertical(p.vert2, p.g, rawT);
      return { kind: 'two_vertical', p, t: Core.clamp(rawT, 0, tv.tMax), tMax: tv.tMax, tv };
    }
    // Single / strobe / special_sec / split_time / split_height
    const st = solveFreeFallSingle({ h0: p.h0, g: p.g, t: rawT });
    const interval = solveFreeFallInterval(p.h0, p.g, p.secKind, p.secN);
    const tSplit = p.timeRatio * st.tLand;
    const sFirstTime = 0.5 * p.g * tSplit * tSplit;
    const sRestTime = p.h0 - sFirstTime;
    const hSplit = p.heightRatio * p.h0;
    const tFirstH = Math.sqrt((2 * hSplit) / p.g);
    const tRestH = st.tLand - tFirstH;
    return {
      kind: 'single_family', p, t: st.t, tMax: st.tLand, st, interval,
      splitTime: { tSplit, sFirst: sFirstTime, sRest: sRestTime },
      splitHeight: { hSplit, tFirst: tFirstH, tRest: tRestH }
    };
  }

  function getEvents(obj) {
    const sol = solveKin11(obj, 0);
    if (sol.kind === 'window_drop' && sol.wd.valid) {
      return [
        { t: sol.wd.tTop, label: `Chạm mép trên cửa sổ (${Core.fmt(sol.wd.tTop, 3)} s)` },
        { t: sol.wd.tBot, label: `Qua mép dưới cửa sổ (${Core.fmt(sol.wd.tBot, 3)} s)` }
      ];
    }
    if (sol.kind === 'two_vertical' && sol.tv.meet) {
      return [{ t: sol.tv.meet.t, label: `2 vật gặp nhau (y=${Core.fmt(sol.tv.meet.y, 2)} m)` }];
    }
    return [{ t: sol.tMax, label: `Chạm đất (${Core.fmt(sol.tMax, 2)} s)` }];
  }

  function createDefaultState(cx, cy, style) {
    const w = 640, h = 440;
    const p = validateParams({ preset: 'single' });
    const sol = solveKin11({ params: p }, 0);
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin11_free_fall',
      shapeId: 'vl10_kin_11',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 450, minH: 320, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: sol.tMax, isRunning: false, playSpeed: 0.8, pauseAtEvents: true,
      colorScheme: (style && style.colorScheme) || 'auto',
      layers: { showAxis: true, showPath: true, showVectors: true, showGraph: false, showStrobe: true, showTable: false, showFormula: true, showEvents: true, showResults: true },
      params: p
    };
  }

  function step(obj, dt) {
    const sol = solveKin11(obj, obj.time || 0);
    obj.tMax = sol.tMax;
    return TimeCtrl.stepObject(obj, dt, getEvents(obj)).stillRunning;
  }

  function drawVerticalScale(ctx, x, yTop, yBot, maxH, th, sc) {
    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2 * sc;
    ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x, yBot); ctx.stroke();
    const steps = 5;
    ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = th.muted;
    for (let i = 0; i <= steps; i++) {
      const hVal = (maxH * i) / steps;
      const py = yBot - (hVal / maxH) * (yBot - yTop);
      ctx.beginPath(); ctx.moveTo(x - 5 * sc, py); ctx.lineTo(x + 3 * sc, py); ctx.stroke();
      ctx.fillText(`${Core.fmt(hVal, maxH < 15 ? 1 : 0)} m`, x - 7 * sc, py);
    }
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const sol = solveKin11(obj, obj.time || 0);
    const { p, t } = sol;
    obj.tMax = sol.tMax;
    const w = obj.w || 640, h = obj.h || 440;
    const sc = Core.clamp(Math.min(w / 640, h / 440), 0.72, 1.55);
    const hideAns = obj.teachMode === 'construct' || (obj.layers && obj.layers.showResults === false);
    const pad = 18 * sc;

    Rnd.drawFrame(ctx, w, h, 'KIN11 · RƠI TỰ DO & 10 DẠNG TOÁN (BÀI 10)', th, sc, `g=${p.g} · t=${Core.fmt(t, 2)}s`);

    const yTop = 58 * sc, yBot = h - 94 * sc;
    const scaleX = pad + 48 * sc;
    const stageLeft = scaleX + 12 * sc, stageRight = w - pad;
    const stageCx = (stageLeft + stageRight) * 0.5;

    // Ground line
    ctx.save();
    ctx.strokeStyle = th.isLight ? '#15803D' : '#4ADE80'; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(scaleX - 6 * sc, yBot); ctx.lineTo(stageRight, yBot); ctx.stroke();
    ctx.restore();

    let maxH = p.h0;
    if (sol.kind === 'water_drops') maxH = Math.max(1, sol.wd.h0);
    else if (sol.kind === 'window_drop') maxH = Math.max(2, sol.wd.h0);
    else if (sol.kind === 'two_drops') maxH = Math.max(p.two.h1, p.two.h2);
    else if (sol.kind === 'two_vertical') maxH = Math.max(p.vert2.h1, p.vert2.h2 + (p.vert2.v02 * p.vert2.v02) / (2 * p.g)) * 1.08;

    drawVerticalScale(ctx, scaleX, yTop, yBot, maxH, th, sc);
    const toY = (ym) => yBot - (Core.clamp(ym, 0, maxH) / maxH) * (yBot - yTop);
    const lines = [];

    if (sol.kind === 'water_drops') {
      const wd = sol.wd;
      App.drawFaucet(ctx, stageCx, yTop, sc * 1.1, th);
      // Draw each droplet with alternating left/right non-overlapping labels!
      wd.drops.forEach((dr, idx) => {
        const py = toY(dr.y);
        const side = idx % 2 === 0 ? 1 : -1;
        const lbl = hideAns ? `G${dr.k}` : `Giọt ${dr.k} (s=${Core.fmt(dr.s, 2)}m)`;
        App.drawDroplet(ctx, stageCx, py, 6.5 * sc, lbl, sc, side, th);
      });
      // Distance bracket between drop i and drop j
      if (wd.valid && !hideAns) {
        const dI = wd.drops[wd.iIdx - 1], dJ = wd.drops[wd.jIdx - 1];
        if (dI && dJ) {
          const yI = toY(dI.y), yJ = toY(dJ.y);
          const bx = stageCx + 122 * sc;
          ctx.save();
          ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 2 * sc;
          ctx.beginPath(); ctx.moveTo(bx, yI); ctx.lineTo(bx, yJ); ctx.stroke();
          ctx.fillStyle = '#FACC15'; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText(`d(${wd.iIdx},${wd.jIdx}) = ${Core.fmt(wd.distPair, 2)} m`, bx + 6 * sc, (yI + yJ) * 0.5);
          ctx.restore();
        }
      }
      if (!wd.valid) lines.push(`⚠️ ${wd.reason}`);
      else if (hideAns) lines.push(`Nhiều giọt nước rơi cách đều nhau (n = ${wd.n} giọt) — Đáp số h, Δt, T đang ẩn.`);
      else {
        lines.push(`n = ${wd.n} giọt | Giữa giọt ${wd.iIdx} & ${wd.jIdx}: d = ${Core.fmt(wd.distD, 2)} m ⇒ Δt = ${Core.fmt(wd.dt, 4)} s`);
        lines.push(`Thời gian rơi toàn bộ T = (n−1)Δt = ${Core.fmt(wd.T, 4)} s | Độ cao vòi nước h = ½gT² = ${Core.fmt(wd.h0, 3)} m`);
      }
    } else if (sol.kind === 'window_drop') {
      const wd = sol.wd;
      if (wd.valid) {
        const yWinTop = toY(wd.yTop), yWinBot = toY(wd.yBottom);
        App.drawWindowFrame(ctx, stageCx - 28 * sc, yWinTop, 56 * sc, Math.max(12 * sc, yWinBot - yWinTop), `Cửa sổ H=${Core.fmt(wd.H, 1)}m`, sc, th);
        const py = toY(sol.st.y);
        ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(stageCx, py, 7.5 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFF'; ctx.lineWidth = 1.5 * sc; ctx.stroke();
      }
      if (!wd.valid) lines.push(`⚠️ ${wd.reason}`);
      else if (hideAns) lines.push(`Vật rơi qua cửa sổ cao H = ${Core.fmt(wd.H, 1)} m trong Δt = ${Core.fmt(wd.dtPass, 2)} s (Đáp số đang ẩn).`);
      else {
        lines.push(`Qua cửa sổ H=${Core.fmt(wd.H, 2)}m trong Δt=${Core.fmt(wd.dtPass, 3)}s ⇒ v_trên = ${Core.fmt(wd.vTop, 2)} m/s, v_dưới = ${Core.fmt(wd.vBot, 2)} m/s`);
        lines.push(`Độ cao thả phía trên mép cửa sổ: h_trên = v_trên²/(2g) = ${Core.fmt(wd.hAbove, 3)} m | Tổng h₀ = ${Core.fmt(wd.h0, 2)} m`);
      }
    } else if (sol.kind === 'two_drops') {
      const x1 = stageCx - 55 * sc, x2 = stageCx + 55 * sc;
      const py1 = toY(sol.st1.y), py2 = toY(sol.st2.y);
      ctx.fillStyle = th.actorA; ctx.beginPath(); ctx.arc(x1, py1, 8.5 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.actorB; ctx.beginPath(); ctx.arc(x2, py2, 8.5 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.primary; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('Vật 1', x1, py1 - 14 * sc);
      ctx.fillText('Vật 2', x2, py2 - 14 * sc);
      lines.push(hideAns
        ? `Vật 1 thả từ ${p.two.h1} m; Vật 2 thả từ ${p.two.h2} m sau Δt = ${p.two.dt2} s (Đáp số đang ẩn).`
        : `t=${Core.fmt(t, 2)}s | y₁=${Core.fmt(sol.st1.y, 2)} m (v₁=${Core.fmt(sol.st1.v, 1)}) | y₂=${Core.fmt(sol.st2.y, 2)} m (v₂=${Core.fmt(sol.st2.v, 1)}) | |y₁−y₂|=${Core.fmt(Math.abs(sol.st1.y - sol.st2.y), 2)} m`);
    } else if (sol.kind === 'vacuum_vs_air') {
      const x1 = stageCx - 64 * sc, x2 = stageCx + 64 * sc;
      // Assumption banner!
      ctx.save();
      ctx.fillStyle = p.air.enabled ? 'rgba(234,88,12,0.88)' : 'rgba(22,163,74,0.86)';
      ctx.fillRect(stageLeft + 10 * sc, yTop - 8 * sc, stageRight - stageLeft - 20 * sc, 20 * sc);
      ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.air.enabled ? '🌬 MÔ HÌNH CÓ LỰC CẢN KHÔNG KHÍ: F_c = k·v² (phụ thuộc m và tiết diện)' : '🌌 CHÂN KHÔNG LÍ TƯỞNG: a₁ = a₂ = g (100% độc lập khối lượng m)', stageCx, yTop + 2 * sc);
      ctx.restore();
      const py1 = toY(sol.b1.y), py2 = toY(sol.b2.y);
      ctx.fillStyle = th.actorA; ctx.beginPath(); ctx.arc(x1, py1, 10 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.actorB; ctx.beginPath(); ctx.arc(x2, py2, 6.5 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.primary; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(`Viên bi (m₁=${p.air.m1}kg)`, x1, py1 - 15 * sc);
      ctx.fillText(`Vật nhẹ (m₂=${p.air.m2}kg)`, x2, py2 - 13 * sc);
      lines.push(hideAns
        ? `So sánh rơi hai vật khác khối lượng trong ${p.air.enabled ? 'không khí (F_c=kv²)' : 'chân không'} (Đáp số đang ẩn).`
        : `t_chạm(bi) = ${Core.fmt(sol.b1.tLand, 3)} s | t_chạm(nhẹ) = ${Core.fmt(sol.b2.tLand, 3)} s | Chênh lệch = ${Core.fmt(Math.abs(sol.b2.tLand - sol.b1.tLand), 3)} s`);
    } else if (sol.kind === 'two_vertical') {
      const tv = sol.tv;
      const x1 = stageCx - 32 * sc, x2 = stageCx + 32 * sc;
      const py1 = toY(tv.st1.y), py2 = toY(tv.st2.y);
      if (tv.meet && !hideAns) {
        const my = toY(tv.meet.y);
        ctx.save();
        ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
        ctx.beginPath(); ctx.moveTo(scaleX, my); ctx.lineTo(stageRight - 10 * sc, my); ctx.stroke();
        ctx.fillStyle = '#FACC15'; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'right';
        ctx.fillText(`Gặp nhau y=${Core.fmt(tv.meet.y, 2)}m (t=${Core.fmt(tv.meet.t, 2)}s)`, stageRight - 14 * sc, my - 6 * sc);
        ctx.restore();
      }
      ctx.fillStyle = th.actorA; ctx.beginPath(); ctx.arc(x1, py1, 8.5 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.actorB; ctx.beginPath(); ctx.arc(x2, py2, 8.5 * sc, 0, Math.PI * 2); ctx.fill();
      lines.push(hideAns
        ? `Vật 1 thả từ ${p.vert2.h1}m; Vật 2 ném lên v₀₂=${p.vert2.v02} m/s (Đáp số đang ẩn).`
        : (tv.meet
          ? `Gặp nhau tại t = ${Core.fmt(tv.meet.t, 3)} s, độ cao y = ${Core.fmt(tv.meet.y, 2)} m (v₁=${Core.fmt(tv.meet.v1, 1)}, v₂=${Core.fmt(tv.meet.v2, 1)} m/s)`
          : `Hai vật không gặp nhau trên không trung trong suốt thời gian chuyển động.`));
    } else {
      // Single family: single, strobe_135, special_sec, split_time, split_height
      const st = sol.st;
      // Highlight zone for special_sec / split_time / split_height
      if (!hideAns && p.preset === 'special_sec') {
        const ya = toY(p.h0 - sol.interval.sa), yb = toY(p.h0 - sol.interval.sb);
        ctx.fillStyle = 'rgba(245,158,11,0.28)';
        ctx.fillRect(stageCx - 38 * sc, ya, 76 * sc, Math.max(2, yb - ya));
      } else if (!hideAns && p.preset === 'split_time') {
        const yMid = toY(p.h0 - sol.splitTime.sFirst);
        ctx.fillStyle = 'rgba(56,189,248,0.22)'; ctx.fillRect(stageCx - 38 * sc, yTop, 76 * sc, yMid - yTop);
        ctx.fillStyle = 'rgba(249,115,22,0.22)'; ctx.fillRect(stageCx - 38 * sc, yMid, 76 * sc, yBot - yMid);
      } else if (!hideAns && p.preset === 'split_height') {
        const yMid = toY(p.h0 - sol.splitHeight.hSplit);
        ctx.fillStyle = 'rgba(34,197,94,0.22)'; ctx.fillRect(stageCx - 38 * sc, yTop, 76 * sc, yMid - yTop);
        ctx.fillStyle = 'rgba(250,204,21,0.22)'; ctx.fillRect(stageCx - 38 * sc, yMid, 76 * sc, yBot - yMid);
      }

      // Strobe snapshots
      if (obj.layers && obj.layers.showStrobe !== false) {
        const dtS = p.preset === 'strobe_135' ? p.strobeDt : 1;
        for (let ts = 0; ts <= st.tLand + 1e-6; ts += dtS) {
          const sSnap = 0.5 * p.g * ts * ts;
          const py = toY(Math.max(0, p.h0 - sSnap));
          ctx.fillStyle = ts <= t + 1e-6 ? th.actorA : th.muted;
          ctx.beginPath(); ctx.arc(stageCx, py, 4.2 * sc, 0, Math.PI * 2); ctx.fill();
          if (!hideAns && ts > 0) {
            ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(`t=${Core.fmt(ts, 1)}s (s=${Core.fmt(sSnap, 1)}m)`, stageCx + 14 * sc, py);
          }
        }
      }

      // Falling ball + downward velocity vector
      const py = toY(st.y);
      ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(stageCx, py, 9 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * sc; ctx.stroke();
      if (st.v > 0.2 && (!obj.layers || obj.layers.showVectors !== false)) {
        const vl = Core.clamp(st.v * 1.4, 16, 56) * sc;
        Rnd.drawVectorArrow(ctx, stageCx, py, stageCx, py + vl, { color: th.vel, sc, label: hideAns ? 'v' : `v=${Core.fmt(st.v, 1)}`, labelDx: -26, labelDy: 0, halo: th.halo });
      }

      if (hideAns) {
        lines.push(`h₀ = ${Core.fmt(p.h0, 1)} m | g = ${p.g} m/s² (Đáp số đang ẩn — Chế độ Dựng hình).`);
      } else {
        lines.push(`t_chạm = √(2h/g) = ${Core.fmt(st.tLand, 3)} s | v_chạm = ${Core.fmt(st.vLand, 2)} m/s | Hiện tại: s=${Core.fmt(st.s, 2)} m, y=${Core.fmt(st.y, 2)} m`);
        if (p.preset === 'special_sec') {
          lines.push(sol.interval.outOfRange
            ? `⚠️ Vật đã chạm đất tại t = ${Core.fmt(st.tLand, 2)} s trước khoảng thời gian yêu cầu!`
            : `Khoảng [${Core.fmt(sol.interval.ta, 2)}; ${Core.fmt(sol.interval.tb, 2)}] s: Δs = ${Core.fmt(sol.interval.deltaS, 2)} m`);
        } else if (p.preset === 'split_time') {
          lines.push(`Chia thời gian (${Math.round(p.timeRatio * 100)}% đầu = ${Core.fmt(sol.splitTime.tSplit, 2)} s): s_đầu = ${Core.fmt(sol.splitTime.sFirst, 2)} m | s_cuối = ${Core.fmt(sol.splitTime.sRest, 2)} m`);
        } else if (p.preset === 'split_height') {
          lines.push(`Chia độ cao (${Math.round(p.heightRatio * 100)}% đầu = ${Core.fmt(sol.splitHeight.hSplit, 1)} m): t_đầu = ${Core.fmt(sol.splitHeight.tFirst, 3)} s | t_cuối = ${Core.fmt(sol.splitHeight.tRest, 3)} s`);
        } else {
          const last1 = solveFreeFallInterval(p.h0, p.g, 'last_sec', 1);
          lines.push(`Quãng đường giây cuối [${Core.fmt(last1.ta, 2)}; ${Core.fmt(last1.tb, 2)}] s: Δs_cuối = ${Core.fmt(last1.deltaS, 2)} m`);
        }
      }
    }

    Rnd.drawReadout(ctx, pad, h - 76 * sc, w - pad * 2, lines, th, sc);
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn dạng bài Rơi tự do (10 dạng):', [
        { key: 'single', label: '1. Một vật rơi tự do (TK-11)' },
        { key: 'strobe_135', label: '2. Ảnh hoạt nghiệm cách đều (1:3:5:7)' },
        { key: 'special_sec', label: '3. Quãng đường giây thứ n / giây cuối' },
        { key: 'split_time', label: '4. Chia thời gian rơi (TK-12: 1:3)' },
        { key: 'split_height', label: '5. Chia độ cao rơi (nửa đầu / cuối)' },
        { key: 'two_drops', label: '6. Hai vật rơi tự do lệch giờ / lệch độ cao' },
        { key: 'water_drops', label: '7. Nhiều giọt nước rơi liên tiếp (TK-14)' },
        { key: 'window_drop', label: '8. Vật rơi qua cửa sổ nhiều tầng' },
        { key: 'vacuum_vs_air', label: '9. Chân không vs Lực cản không khí' },
        { key: 'two_vertical', label: '10. Hai vật chuyển động thẳng đứng gặp nhau' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (isVisible('g_picker')) {
      container.appendChild(P.createSelectChips('🌍 Chọn g (m/s²):', [
        { key: '9.8', label: '9,8' },
        { key: '9.81', label: '9,81' },
        { key: '10', label: '10' }
      ], String(p.g), (gv) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { g: parseFloat(gv) });
        obj.time = 0;
        helpers.redraw(); helpers.rerenderPanel();
      }, 3));
    }

    if (isVisible('form_params')) {
      if (p.preset === 'water_drops') {
        container.appendChild(P.createTouchSlider({
          label: 'Số giọt nước n', value: p.drops.count, min: 3, max: 8, step: 1, unit: 'giọt',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { drops: { ...obj.params.drops, count: v } }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: `Khoảng cách giọt ${p.drops.i} & ${p.drops.j} (D)`, value: p.drops.distD, min: 1, max: 30, step: 0.5, unit: 'm',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { drops: { ...obj.params.drops, reverseMode: true, distD: v } }); helpers.redraw(); }
        }));
      } else if (p.preset === 'window_drop') {
        container.appendChild(P.createTouchSlider({
          label: 'Chiều cao cửa sổ H', value: p.win.heightM, min: 1, max: 6, step: 0.2, unit: 'm',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { win: { ...obj.params.win, heightM: v } }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Thời gian qua cửa sổ Δt', value: p.win.dtPass, min: 0.1, max: 1.5, step: 0.05, unit: 's',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { win: { ...obj.params.win, reverseMode: true, dtPass: v } }); helpers.redraw(); }
        }));
      } else if (p.preset === 'vacuum_vs_air') {
        container.appendChild(P.createSelectChips('🧪 Môi trường rơi:', [
          { key: 'vac', label: '🌌 Chân không' },
          { key: 'air', label: '🌬 Có lực cản F_c=kv²' }
        ], p.air.enabled ? 'air' : 'vac', (m) => {
          helpers.commitUndo();
          Core.syncParamsInPlace(obj, validateParams, { air: { ...obj.params.air, enabled: m === 'air' } });
          obj.time = 0;
          helpers.redraw(); helpers.rerenderPanel();
        }, 2));
      } else if (p.preset === 'two_vertical') {
        container.appendChild(P.createTouchSlider({
          label: 'Độ cao thả Vật 1 (h₁)', value: p.vert2.h1, min: 10, max: 120, step: 5, unit: 'm',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { vert2: { ...obj.params.vert2, h1: v } }); helpers.redraw(); }
        }));
        container.appendChild(P.createTouchSlider({
          label: 'Vận tốc ném lên Vật 2 (v₀₂)', value: p.vert2.v02, min: 5, max: 45, step: 1, unit: 'm/s',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { vert2: { ...obj.params.vert2, v02: v } }); helpers.redraw(); }
        }));
        // 1-tap shortcut to KIN13 (vl10_dyn_projectile) for 1-body vertical throw — ZERO duplication!
        if (helpers && typeof helpers.insertShape === 'function') {
          container.appendChild(P.createBtn('🚀 Mở KIN13 (Ném thẳng đứng 1 vật / Ném xiên)', '#0284C7', () => {
            helpers.insertShape('vl10_dyn_projectile', 'Chuyển động ném (KIN13)');
          }));
        }
      } else {
        container.appendChild(P.createTouchSlider({
          label: 'Độ cao thả rơi h₀', value: p.h0, min: 5, max: 200, step: 5, unit: 'm',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { h0: v }); obj.time = 0; helpers.redraw(); }
        }));
      }
    }
  }

  return {
    id: 'kin11_free_fall',
    shapeId: 'vl10_kin_11',
    title: '🍎 Rơi tự do & 10 Dạng toán (KIN11)',
    minW: 450, minH: 320, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, solveFreeFallSingle, solveFreeFallInterval, solveWaterDrops, solveWindowDrop, solveTwoVertical, solveKin11, getEvents,
    createDefaultState, step, draw, renderControls
  };
});
