/**
 * NKPdf Measurement Lab — Core Math, Integer Tick Generation, Units & SGK Rounding
 * Pure JS (UMD: Browser window.NKMeasurementCore + Node module.exports), zero DOM dependencies.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EPS = 1e-9;
  const MAX_TICKS = 500;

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

  /**
   * Determine exact decimal places of a positive step value (e.g. 0.05 -> 2, 0.1 -> 1, 1 -> 0).
   */
  function decimalsOf(step) {
    const s = Math.abs(safeNum(step, 1));
    if (s <= 0 || !Number.isFinite(s)) return 0;
    const str = s.toExponential(8);
    const parts = str.split('e');
    const exp = parseInt(parts[1], 10);
    const mant = parts[0].replace(/\.?0+$/, '');
    const dot = mant.indexOf('.');
    const mantDec = dot >= 0 ? mant.length - dot - 1 : 0;
    return Math.max(0, Math.min(6, mantDec - exp));
  }

  /**
   * Standard half-up rounding to fixed decimals without -0 artifacts.
   */
  function roundDec(val, dec = 2) {
    const n = safeNum(val, 0);
    const d = clamp(Math.round(dec), 0, 8);
    const factor = Math.pow(10, d);
    const sign = n < 0 ? -1 : 1;
    const rounded = sign * (Math.floor(Math.abs(n) * factor + 0.5 + 1e-12) / factor);
    return Math.abs(rounded) < 1e-12 ? 0 : rounded;
  }

  function fmt(val, dec = 2) {
    const r = roundDec(val, dec);
    return r.toFixed(clamp(Math.round(dec), 0, 8));
  }

  function fmtClean(val, maxDec = 3) {
    const dec = clamp(Math.round(maxDec), 0, 8);
    const r = roundDec(val, dec);
    if (Math.abs(r) < 1e-12) return '0';
    const s = r.toFixed(dec);
    return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  }

  /**
   * Snap value to integer multiple of step relative to origin without floating-point accumulation drift.
   */
  function roundToStep(val, step, origin = 0) {
    const st = Math.abs(safeNum(step, 1));
    if (st <= EPS) return safeNum(val, origin);
    const idx = Math.round((safeNum(val, origin) - origin) / st);
    return roundDec(origin + idx * st, decimalsOf(st) + 1);
  }

  /**
   * Integer-indexed tick specification generator (prevents 0.1 + 0.2 drift and runaway tick counts).
   */
  function buildTickSpec(opts) {
    let minVal = safeNum(opts && opts.minVal, 0);
    let maxVal = safeNum(opts && opts.maxVal, 10);
    if (maxVal <= minVal) maxVal = minVal + 1;
    const span = maxVal - minVal;

    let stepDiv = Math.abs(safeNum(opts && opts.stepDiv, span / 10));
    if (stepDiv <= EPS) stepDiv = span / 10;

    const maxTicks = clamp(Math.round(safeNum(opts && opts.maxTicks, MAX_TICKS)), 10, 1000);
    let count = Math.round(span / stepDiv);
    if (count < 2) {
      count = 2;
      stepDiv = span / count;
    } else if (count > maxTicks) {
      // Auto-widen step cleanly so crazy user inputs never freeze rendering
      const rawStep = span / maxTicks;
      const pow10 = Math.pow(10, Math.floor(Math.log10(rawStep)));
      const norm = rawStep / pow10;
      const nice = norm <= 1 ? 1 : (norm <= 2 ? 2 : (norm <= 5 ? 5 : 10));
      stepDiv = nice * pow10;
      count = Math.max(2, Math.min(maxTicks, Math.round(span / stepDiv)));
    }

    const majorEvery = Math.max(1, Math.round(safeNum(opts && opts.majorEvery, 5)));
    const hasMid = majorEvery >= 4 && majorEvery % 2 === 0;
    const midEvery = hasMid ? majorEvery / 2 : 0;
    const dec = decimalsOf(stepDiv);

    const ticks = [];
    for (let k = 0; k <= count; k++) {
      const value = k === count ? roundDec(maxVal, dec) : roundDec(minVal + k * stepDiv, dec);
      const norm = clamp((value - minVal) / span, 0, 1);
      const isMajor = (k % majorEvery === 0) || k === 0 || k === count;
      const isMid = !isMajor && hasMid && (k % midEvery === 0);
      ticks.push({
        index: k,
        value,
        norm,
        level: isMajor ? 'major' : (isMid ? 'mid' : 'minor'),
        label: isMajor ? fmtClean(value, Math.min(4, dec)) : ''
      });
    }

    return {
      minVal: roundDec(minVal, dec),
      maxVal: roundDec(maxVal, dec),
      span,
      stepDiv: roundDec(stepDiv, dec + 1),
      majorEvery,
      count,
      decimals: dec,
      ticks
    };
  }

  /**
   * Q3: Instrument error calculation per SGK VL10 KNTT (tr. 17-18).
   */
  function computeInstrumentError(stepDiv, rule = 'half_div', customErr = 0) {
    const d = Math.abs(safeNum(stepDiv, 0.1));
    if (rule === 'one_div') return d;
    if (rule === 'custom') return Math.max(0, safeNum(customErr, 0));
    return d * 0.5;
  }

  /**
   * Round a positive number to N significant figures using standard half-up rule (<5 keep, >=5 round up).
   */
  function roundToSigFigs(val, sigFigs = 1) {
    const n = Math.abs(safeNum(val, 0));
    if (n <= 1e-15) return { value: 0, decimals: 0 };
    const sf = clamp(Math.round(sigFigs), 1, 4);
    const exp = Math.floor(Math.log10(n));
    const decimals = Math.max(0, sf - 1 - exp);
    const factor = Math.pow(10, sf - 1 - exp);
    const rounded = Math.floor(n * factor + 0.5 + 1e-12) / factor;
    return { value: rounded, decimals };
  }

  /**
   * Format final measurement result separating exact internal math from rounded display output (Q3).
   */
  function formatMeasurementResult(exactVal, exactErr, opts) {
    const vExact = safeNum(exactVal, 0);
    const eExact = Math.max(0, safeNum(exactErr, 0));
    const o = opts || {};
    const rule = o.roundRule || 'sgk'; // 'sgk' | 'sigfig1' | 'sigfig2'
    const stepDiv = Math.abs(safeNum(o.stepDiv, 0.1));
    const unit = o.unit ? String(o.unit) : '';

    let dec = decimalsOf(stepDiv);
    let errRounded;
    if (rule === 'sigfig1' || rule === 'sigfig2') {
      const sf = rule === 'sigfig1' ? 1 : 2;
      const r = roundToSigFigs(eExact, sf);
      errRounded = r.value;
      dec = r.decimals;
    } else {
      // SGK VL10 KNTT tr. 18: ΔA viết đến chữ số có nghĩa tới đơn vị ĐCNN (hoặc thêm 1 bậc nếu nửa ĐCNN kết thúc bằng 5)
      const errDec = eExact > 0 ? Math.max(dec, Math.min(dec + 1, decimalsOf(eExact))) : dec;
      dec = clamp(errDec, 0, 5);
      errRounded = roundDec(eExact, dec);
    }

    const valRounded = roundDec(vExact, dec);
    const displayVal = valRounded.toFixed(dec);
    const displayErr = errRounded.toFixed(dec);
    const relErrPct = Math.abs(vExact) > EPS ? (eExact / Math.abs(vExact)) * 100 : null;
    const unitSuffix = unit ? ` ${unit}` : '';

    return {
      exactVal: vExact,
      exactErr: eExact,
      valRounded,
      errRounded,
      decimals: dec,
      displayVal,
      displayErr,
      relErrPct,
      formatted: `${displayVal} ± ${displayErr}${unitSuffix}`
    };
  }

  // ===== Unit Conversions (Explicit, Internal SI-safe) =====
  const LINEAR_UNIT_TO_SI = {
    // Length -> m
    mm: { dim: 'length', k: 1e-3 },
    cm: { dim: 'length', k: 1e-2 },
    m:  { dim: 'length', k: 1 },
    // Current -> A
    mA: { dim: 'current', k: 1e-3 },
    A:  { dim: 'current', k: 1 },
    // Voltage -> V
    mV: { dim: 'voltage', k: 1e-3 },
    V:  { dim: 'voltage', k: 1 },
    // Force -> N
    N:  { dim: 'force', k: 1 },
    // Mass -> kg
    g:  { dim: 'mass', k: 1e-3 },
    kg: { dim: 'mass', k: 1 },
    // Volume -> m^3
    mL:  { dim: 'volume', k: 1e-6 },
    cm3: { dim: 'volume', k: 1e-6 },
    L:   { dim: 'volume', k: 1e-3 }
  };

  function convertUnit(val, fromUnit, toUnit) {
    const n = safeNum(val, 0);
    if (fromUnit === toUnit) return n;
    // Temperature
    if (fromUnit === 'C' && toUnit === 'K') return n + 273.15;
    if (fromUnit === 'K' && toUnit === 'C') return n - 273.15;
    if (fromUnit === 'C' && toUnit === 'F') return n * 1.8 + 32;
    if (fromUnit === 'F' && toUnit === 'C') return (n - 32) / 1.8;
    const f = LINEAR_UNIT_TO_SI[fromUnit];
    const t = LINEAR_UNIT_TO_SI[toUnit];
    if (f && t && f.dim === t.dim) {
      return (n * f.k) / t.k;
    }
    return n;
  }

  /**
   * Vietnamese accent/diacritic stripper for fast accented & unaccented search.
   */
  function stripDiacritics(str) {
    if (!str) return '';
    return String(str)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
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
    MAX_TICKS,
    safeNum,
    clamp,
    degToRad,
    radToDeg,
    decimalsOf,
    roundDec,
    fmt,
    fmtClean,
    roundToStep,
    buildTickSpec,
    computeInstrumentError,
    roundToSigFigs,
    formatMeasurementResult,
    convertUnit,
    stripDiacritics,
    syncParamsInPlace
  };
});
