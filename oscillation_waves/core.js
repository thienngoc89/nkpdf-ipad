/**
 * NKPdf Oscillation & Wave Lab (VL11 Ch.I & Ch.II) — Core Math, Color & Periodic Time Utilities
 * Pure JS UMD (Browser window.NKOscWaveCore + Node module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKOscWaveCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PI = Math.PI;
  const TWO_PI = 2 * Math.PI;
  const C_LIGHT = 3e8; // m/s (SGK VL11 KNTT)
  const SPEED_PRESETS = [0.25, 0.5, 1, 2, 4];
  const G_PRESETS = [
    { key: 9.8, label: '9,8' },
    { key: 9.81, label: '9,81' },
    { key: 10, label: '10' },
    { key: 1.62, label: '1,62 (M.Trăng)' }
  ];

  function safeNum(v, fallback = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(v, min, max) {
    const n = safeNum(v, min);
    return n < min ? min : (n > max ? max : n);
  }

  function fmt(v, digits = 2) {
    const n = safeNum(v, 0);
    if (Math.abs(n) < 1e-9) return '0';
    let s = n.toFixed(digits);
    if (digits > 0) s = s.replace(/\.?0+$/, '');
    return s === '-0' ? '0' : s;
  }

  function fmtVi(v, digits = 2) {
    return fmt(v, digits).replace('.', ',');
  }

  function degToRad(deg) {
    return safeNum(deg, 0) * PI / 180;
  }

  function radToDeg(rad) {
    return safeNum(rad, 0) * 180 / PI;
  }

  /** Wrap angle to (-PI, PI] */
  function wrapAnglePi(rad) {
    let a = safeNum(rad, 0) % TWO_PI;
    if (a <= -PI) a += TWO_PI;
    if (a > PI) a -= TWO_PI;
    return a;
  }

  /** Wrap angle to [0, 2*PI) */
  function wrapAngle2Pi(rad) {
    let a = safeNum(rad, 0) % TWO_PI;
    if (a < 0) a += TWO_PI;
    return a;
  }

  /** Format common fractions of pi cleanly for Vietnamese Physics teaching */
  function fmtPiAngle(rad) {
    const a = wrapAnglePi(rad);
    const ratio = a / PI;
    const known = [
      [0, '0'], [1, 'π'], [-1, '-π'],
      [0.5, 'π/2'], [-0.5, '-π/2'],
      [1 / 3, 'π/3'], [-1 / 3, '-π/3'],
      [2 / 3, '2π/3'], [-2 / 3, '-2π/3'],
      [0.25, 'π/4'], [-0.25, '-π/4'],
      [0.75, '3π/4'], [-0.75, '-3π/4'],
      [1 / 6, 'π/6'], [-1 / 6, '-π/6'],
      [5 / 6, '5π/6'], [-5 / 6, '-5π/6']
    ];
    for (const [val, txt] of known) {
      if (Math.abs(ratio - val) < 0.018) return txt;
    }
    return `${fmt(ratio, 2)}π`;
  }

  /**
   * Physically faithful visible wavelength (380–760 nm) to RGB CSS color (Dan Bruton piecewise approx).
   * Outside visible range returns clear pedagogical tint (violet UV / deep red IR).
   */
  function wavelengthToRgb(nm) {
    const wl = safeNum(nm, 550);
    let r = 0, g = 0, b = 0;
    if (wl < 380) {
      r = 0.55; g = 0.25; b = 0.95;
    } else if (wl < 440) {
      r = -(wl - 440) / (440 - 380); g = 0; b = 1;
    } else if (wl < 490) {
      r = 0; g = (wl - 440) / (490 - 440); b = 1;
    } else if (wl < 510) {
      r = 0; g = 1; b = -(wl - 510) / (510 - 490);
    } else if (wl < 580) {
      r = (wl - 510) / (580 - 510); g = 1; b = 0;
    } else if (wl < 645) {
      r = 1; g = -(wl - 645) / (645 - 580); b = 0;
    } else if (wl <= 760) {
      r = 1; g = 0; b = 0;
    } else {
      r = 0.85; g = 0.22; b = 0.22;
    }
    let factor = 1;
    if (wl >= 380 && wl < 420) factor = 0.45 + 0.55 * (wl - 380) / (420 - 380);
    else if (wl > 700 && wl <= 760) factor = 0.45 + 0.55 * (760 - wl) / (760 - 700);
    const gamma = 0.8;
    const to255 = (c) => (c <= 0 ? 0 : Math.round(255 * Math.pow(clamp(c * factor, 0, 1), gamma)));
    const R = to255(r), G = to255(g), B = to255(b);
    return { r: R, g: G, b: B, css: `rgb(${R},${G},${B})` };
  }

  /** GCD for exact coincidence ratios in dual-wavelength Young interference */
  function gcd(a, b) {
    let x = Math.abs(Math.round(a)), y = Math.abs(Math.round(b));
    while (y) { const t = x % y; x = y; y = t; }
    return x || 1;
  }

  function syncParamsInPlace(obj, validateFn, patch, replaceAll) {
    if (!obj || typeof obj !== 'object') {
      return typeof validateFn === 'function' ? validateFn(patch || {}) : { ...(patch || {}) };
    }
    const raw = replaceAll
      ? (patch || {})
      : (patch ? { ...(obj.params || {}), ...patch } : (obj.params || {}));
    const validated = typeof validateFn === 'function' ? validateFn(raw) : { ...raw };
    if (!obj.params || typeof obj.params !== 'object') {
      obj.params = validated;
      return obj.params;
    }
    if (replaceAll) {
      for (const k of Object.keys(obj.params)) {
        if (!(k in validated)) delete obj.params[k];
      }
    }
    Object.assign(obj.params, validated);
    return obj.params;
  }

  /**
   * FPS-independent periodic / finite time controller for oscillations & waves.
   * When obj.loopTime !== false, time wraps seamlessly at tMax so periodic motions animate continuously.
   */
  function syncTimeCtrl(obj, fallbackTMax = 8, defaultSpeed = 0.5) {
    const raw = (obj && obj.timeCtrl && typeof obj.timeCtrl === 'object') ? { ...obj.timeCtrl } : {};
    if (obj && typeof obj.tMax === 'number' && Number.isFinite(obj.tMax) && obj.tMax > 0.1) raw.tMax = obj.tMax;
    if (obj && typeof obj.time === 'number' && Number.isFinite(obj.time) && (raw.t == null || Math.abs(obj.time - raw.t) > 1e-9)) raw.t = obj.time;
    if (obj && typeof obj.playSpeed === 'number' && Number.isFinite(obj.playSpeed) && obj.playSpeed > 0) raw.speed = obj.playSpeed;
    if (obj && typeof obj.pauseAtEvents === 'boolean') raw.pauseAtEvents = obj.pauseAtEvents;
    const tMax = Math.max(0.2, safeNum(raw.tMax, fallbackTMax));
    const spdVal = (typeof raw.speed === 'number' && Number.isFinite(raw.speed) && raw.speed > 0)
      ? clamp(raw.speed, 0.05, 3.0)
      : defaultSpeed;
    const tcData = {
      t: clamp(safeNum(raw.t, 0), 0, tMax),
      tMax,
      speed: spdVal,
      pauseAtEvents: raw.pauseAtEvents === true,
      loop: raw.loop !== false
    };
    if (obj) {
      if (obj.timeCtrl && typeof obj.timeCtrl === 'object') {
        Object.assign(obj.timeCtrl, tcData);
      } else {
        obj.timeCtrl = tcData;
      }
      obj.time = obj.timeCtrl.t;
      obj.tMax = obj.timeCtrl.tMax;
      obj.playSpeed = obj.timeCtrl.speed;
      obj.pauseAtEvents = obj.timeCtrl.pauseAtEvents;
      return obj.timeCtrl;
    }
    return tcData;
  }

  function stepOscTime(obj, dtSec, eventTimesOpt) {
    if (!obj || !obj.isRunning) return false;
    const tc = syncTimeCtrl(obj, obj.tMax || 8, obj.playSpeed || 0.5);
    const safeDt = Math.min(0.05, Math.max(0, safeNum(dtSec, 0)));
    const prevT = tc.t;
    let nextT = prevT + safeDt * tc.speed;

    if (tc.pauseAtEvents && Array.isArray(eventTimesOpt) && eventTimesOpt.length > 0) {
      const evs = eventTimesOpt
        .map((e) => (typeof e === 'number' ? e : (e && typeof e.t === 'number' ? e.t : NaN)))
        .filter((v) => Number.isFinite(v))
        .sort((a, b) => a - b);
      for (const et of evs) {
        if (et > prevT + 1e-4 && et <= nextT + 1e-6) {
          tc.t = clamp(et, 0, tc.tMax);
          obj.isRunning = false;
          obj._pausedEventTime = et;
          obj.time = tc.t;
          return true;
        }
      }
    }

    if (nextT >= tc.tMax - 1e-6) {
      if (tc.loop && obj.loopTime !== false) {
        tc.t = nextT % tc.tMax;
      } else {
        tc.t = tc.tMax;
        obj.isRunning = false;
      }
    } else {
      tc.t = nextT;
    }
    obj.time = tc.t;
    return true;
  }

  function scrubTo(obj, targetT) {
    if (!obj) return;
    const tc = syncTimeCtrl(obj, obj.tMax || 8, obj.playSpeed || 0.5);
    tc.t = clamp(safeNum(targetT, 0), 0, tc.tMax);
    obj.isRunning = false;
    obj.time = tc.t;
  }

  function nudgeStep(obj, deltaSec) {
    if (!obj) return;
    const tc = syncTimeCtrl(obj, obj.tMax || 8, obj.playSpeed || 0.5);
    let nt = tc.t + safeNum(deltaSec, 0.1);
    if (tc.loop && obj.loopTime !== false) {
      nt = ((nt % tc.tMax) + tc.tMax) % tc.tMax;
    } else {
      nt = clamp(nt, 0, tc.tMax);
    }
    tc.t = nt;
    obj.isRunning = false;
    obj.time = tc.t;
  }

  function resetTime(obj) {
    if (!obj) return;
    const tc = syncTimeCtrl(obj, obj.tMax || 8, obj.playSpeed || 0.5);
    tc.t = 0;
    obj.isRunning = false;
    obj._pausedEventTime = null;
    obj.time = 0;
  }

  return {
    PI, TWO_PI, C_LIGHT, SPEED_PRESETS, G_PRESETS,
    safeNum, clamp, fmt, fmtVi, degToRad, radToDeg,
    wrapAnglePi, wrapAngle2Pi, fmtPiAngle, wavelengthToRgb, gcd,
    syncParamsInPlace, syncTimeCtrl, stepOscTime, scrubTo, nudgeStep, resetTime
  };
});
