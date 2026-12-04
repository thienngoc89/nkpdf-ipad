/**
 * NKPdf VL12 Physics Lab — Core Constants, Formatting & FPS-Independent Time Controller
 * Pure JS UMD (Browser window.NKVL12Core + Node module.exports).
 * Constants follow SGK Vật lí 12 Kết nối tri thức (GDPT 2018).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKVL12Core = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PI = Math.PI;
  const TWO_PI = 2 * Math.PI;
  const R_GAS = 8.31;               // J/(mol.K)
  const K_BOLTZ = 1.38e-23;         // J/K
  const N_AVOGADRO = 6.02e23;       // mol^-1
  const MU_0 = 4 * Math.PI * 1e-7;  // T.m/A
  const C_LIGHT = 3e8;              // m/s
  const AMU_MEV = 931.5;            // MeV / amu
  const M_PROTON = 1.00728;         // amu (SGK VL12 tr. 99)
  const M_NEUTRON = 1.00866;        // amu (SGK VL12 tr. 99)
  const E_CHARGE = 1.6e-19;         // C
  const SPEED_PRESETS = [0.25, 0.5, 1, 2, 4];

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
    if (Math.abs(n) < 1e-11) return '0';
    let s = n.toFixed(digits);
    if (digits > 0) s = s.replace(/\.?0+$/, '');
    return s === '-0' ? '0' : s;
  }

  function fmtVi(v, digits = 2) {
    return fmt(v, digits).replace('.', ',');
  }

  function fmtSci(val, digits = 2) {
    const n = safeNum(val, 0);
    if (Math.abs(n) < 1e-30) return '0';
    if (Math.abs(n) >= 0.01 && Math.abs(n) < 10000) return fmtVi(n, digits);
    const exp = Math.floor(Math.log10(Math.abs(n)));
    const mant = n / Math.pow(10, exp);
    return `${fmtVi(mant, digits)}·10^(${exp})`;
  }

  function degToRad(deg) { return safeNum(deg, 0) * PI / 180; }
  function radToDeg(rad) { return safeNum(rad, 0) * 180 / PI; }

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

  function syncTimeCtrl(obj, fallbackTMax = 10, defaultSpeed = 0.5) {
    const raw = (obj && obj.timeCtrl && typeof obj.timeCtrl === 'object') ? { ...obj.timeCtrl } : {};
    if (obj && typeof obj.tMax === 'number' && Number.isFinite(obj.tMax) && obj.tMax > 0.1) raw.tMax = obj.tMax;
    if (obj && typeof obj.time === 'number' && Number.isFinite(obj.time) && (raw.t == null || Math.abs(obj.time - raw.t) > 1e-9)) raw.t = obj.time;
    if (obj && typeof obj.playSpeed === 'number' && SPEED_PRESETS.includes(obj.playSpeed)) raw.speed = obj.playSpeed;
    const tMax = Math.max(0.2, safeNum(raw.tMax, fallbackTMax));
    const tcData = {
      t: clamp(safeNum(raw.t, 0), 0, tMax),
      tMax,
      speed: SPEED_PRESETS.includes(raw.speed) ? raw.speed : defaultSpeed,
      loop: obj && typeof obj.loopTime === 'boolean' ? obj.loopTime : (raw.loop !== false)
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
      return obj.timeCtrl;
    }
    return tcData;
  }

  function stepTime(obj, dtSec) {
    if (!obj || !obj.isRunning) return false;
    const tc = syncTimeCtrl(obj, obj.tMax || 10, obj.playSpeed || 0.5);
    const safeDt = Math.min(0.05, Math.max(0, safeNum(dtSec, 0)));
    const nextT = tc.t + safeDt * tc.speed;
    if (nextT >= tc.tMax - 1e-6) {
      if (tc.loop) tc.t = nextT % tc.tMax;
      else { tc.t = tc.tMax; obj.isRunning = false; }
    } else {
      tc.t = nextT;
    }
    obj.time = tc.t;
    return true;
  }

  function scrubTo(obj, targetT) {
    if (!obj) return;
    const tc = syncTimeCtrl(obj, obj.tMax || 10, obj.playSpeed || 0.5);
    tc.t = clamp(safeNum(targetT, 0), 0, tc.tMax);
    obj.isRunning = false;
    obj.time = tc.t;
  }

  function nudgeStep(obj, deltaSec) {
    if (!obj) return;
    const tc = syncTimeCtrl(obj, obj.tMax || 10, obj.playSpeed || 0.5);
    let nt = tc.t + safeNum(deltaSec, 0.2);
    if (tc.loop) nt = ((nt % tc.tMax) + tc.tMax) % tc.tMax;
    else nt = clamp(nt, 0, tc.tMax);
    tc.t = nt;
    obj.isRunning = false;
    obj.time = tc.t;
  }

  function resetTime(obj) {
    if (!obj) return;
    const tc = syncTimeCtrl(obj, obj.tMax || 10, obj.playSpeed || 0.5);
    tc.t = 0;
    obj.isRunning = false;
    obj.time = 0;
  }

  return {
    PI, TWO_PI, R_GAS, K_BOLTZ, N_AVOGADRO, MU_0, C_LIGHT, AMU_MEV, M_PROTON, M_NEUTRON, E_CHARGE,
    SPEED_PRESETS,
    safeNum, clamp, fmt, fmtVi, fmtSci, degToRad, radToDeg,
    syncParamsInPlace, syncTimeCtrl, stepTime, scrubTo, nudgeStep, resetTime
  };
});
