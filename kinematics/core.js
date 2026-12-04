/**
 * NKPdf Kinematics Lab — Pure Math, Units & Polynomial Solvers (SI Internal)
 * Pure JS UMD (Browser window.NKKinematicsCore + Node module.exports). Zero DOM dependencies.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EPS = 1e-9;

  function safeNum(v, fallback = 0) {
    const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
    return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
  }

  function clamp(v, lo, hi) {
    const n = safeNum(v, lo);
    return Math.max(lo, Math.min(hi, n));
  }

  function degToRad(deg) { return (safeNum(deg, 0) * Math.PI) / 180; }
  function radToDeg(rad) { return (safeNum(rad, 0) * 180) / Math.PI; }

  function roundDec(v, dec = 2) {
    const n = safeNum(v, 0);
    const p = Math.pow(10, clamp(Math.round(dec), 0, 8));
    const r = Math.round((n + Number.EPSILON) * p) / p;
    return Math.abs(r) < 1e-12 ? 0 : r;
  }

  function fmt(v, maxDec = 2) {
    const n = safeNum(v, 0);
    const clean = Math.abs(n) < 1e-10 ? 0 : n;
    const dec = clamp(Math.round(maxDec), 0, 6);
    const s = clean.toFixed(dec);
    return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  }

  // Exact SI unit conversion factors
  const UNIT_FACTORS = {
    // Length -> m
    mm: 0.001, cm: 0.01, m: 1, km: 1000,
    // Time -> s
    ms: 0.001, s: 1, min: 60, h: 3600,
    // Speed -> m/s
    'm/s': 1, 'km/h': 1 / 3.6, 'cm/s': 0.01,
    // Accel -> m/s²
    'm/s2': 1, 'm/s²': 1, 'cm/s2': 0.01, 'km/h2': 1000 / (3600 * 3600)
  };

  function toSI(val, unit) {
    const f = UNIT_FACTORS[unit];
    return f ? safeNum(val, 0) * f : safeNum(val, 0);
  }

  function fromSI(valSI, unit) {
    const f = UNIT_FACTORS[unit];
    return f ? safeNum(valSI, 0) / f : safeNum(valSI, 0);
  }

  function convertUnit(val, fromU, toU) {
    if (fromU === toU) return safeNum(val, 0);
    return fromSI(toSI(val, fromU), toU);
  }

  /** Solve a*x + b = 0 safely */
  function solveLinear(a, b) {
    if (Math.abs(a) < 1e-12) {
      return Math.abs(b) < 1e-12 ? { kind: 'all', roots: [] } : { kind: 'none', roots: [] };
    }
    return { kind: 'unique', roots: [-b / a] };
  }

  /** Solve a*x^2 + b*x + c = 0 analytically with full degeneracy handling */
  function solveQuadratic(a, b, c) {
    if (Math.abs(a) < 1e-12) return solveLinear(b, c);
    const disc = b * b - 4 * a * c;
    if (disc < -1e-11) return { kind: 'none', roots: [] };
    if (Math.abs(disc) <= 1e-11) {
      return { kind: 'double', roots: [-b / (2 * a)] };
    }
    const sq = Math.sqrt(Math.max(0, disc));
    const r1 = (-b - sq) / (2 * a);
    const r2 = (-b + sq) / (2 * a);
    return { kind: 'two', roots: r1 <= r2 ? [r1, r2] : [r2, r1] };
  }

  /** Deduplicate sorted numeric values within eps */
  function uniqueSorted(arr, eps = 1e-6) {
    const sorted = arr.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
    const out = [];
    for (const v of sorted) {
      if (out.length === 0 || Math.abs(v - out[out.length - 1]) > eps) out.push(v);
    }
    return out;
  }

  function defaultUnitSystem(preset) {
    if (preset === 'kmh') return { length: 'km', time: 'h', speed: 'km/h', accel: 'm/s2' };
    return { length: 'm', time: 's', speed: 'm/s', accel: 'm/s2' };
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

  return {
    EPS,
    UNIT_FACTORS,
    safeNum,
    clamp,
    degToRad,
    radToDeg,
    roundDec,
    fmt,
    toSI,
    fromSI,
    convertUnit,
    solveLinear,
    solveQuadratic,
    uniqueSorted,
    defaultUnitSystem,
    syncParamsInPlace
  };
});
