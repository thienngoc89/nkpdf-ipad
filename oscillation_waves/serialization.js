/**
 * NKPdf Oscillation & Wave Lab — Schema Versioning, Serialization & Transient Stripping
 * Pure JSON (schemaVersion: 1), strips all _* runtime caches, forces isRunning: false on save/restore.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKOscWaveSerialization = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CURRENT_SCHEMA_VERSION = 1;
  const MIGRATORS = {};

  function stripTransient(value) {
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(stripTransient);
    const out = {};
    for (const k of Object.keys(value)) {
      if (k.startsWith('_')) continue;
      const v = value[k];
      if (typeof v === 'function' || typeof v === 'undefined') continue;
      out[k] = stripTransient(v);
    }
    return out;
  }

  function makeId(prefix = 'ow') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function defaultLayersForMode(teachMode) {
    if (teachMode === 'construct') {
      return {
        showPointNames: true,
        showGivens: true,
        showDimensions: true,
        showVectors: false,
        showGuides: true,
        showGraph: false,
        showFormulas: false,
        showResults: false
      };
    }
    if (teachMode === 'simulate') {
      return {
        showPointNames: true,
        showGivens: true,
        showDimensions: true,
        showVectors: true,
        showGuides: true,
        showGraph: false,
        showFormulas: false,
        showResults: true
      };
    }
    return {
      showPointNames: true,
      showGivens: true,
      showDimensions: true,
      showVectors: true,
      showGuides: true,
      showGraph: false,
      showFormulas: true,
      showResults: true
    };
  }

  function migrate(rawObj) {
    if (!rawObj || typeof rawObj !== 'object') return null;
    const clean = stripTransient(rawObj);
    let v = (typeof clean.schemaVersion === 'number' && Number.isFinite(clean.schemaVersion))
      ? Math.max(1, Math.floor(clean.schemaVersion))
      : 1;
    clean.schemaVersion = v;
    while (v < CURRENT_SCHEMA_VERSION && typeof MIGRATORS[v] === 'function') {
      MIGRATORS[v](clean);
      v = clean.schemaVersion;
    }
    return clean;
  }

  function serialize(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const clean = stripTransient(obj);
    clean.type = 'osc_wave_lab';
    clean.isOscWaveLab = true;
    clean.isRunning = false;
    clean.schemaVersion = clean.schemaVersion || CURRENT_SCHEMA_VERSION;
    if (!clean.id) clean.id = makeId('ow');
    return clean;
  }

  function restore(rawObj, model) {
    const mObj = migrate(rawObj);
    if (!mObj) return null;
    mObj.type = 'osc_wave_lab';
    mObj.isOscWaveLab = true;
    mObj.isRunning = false;
    if (!mObj.id) mObj.id = makeId('ow');
    if (typeof mObj.x !== 'number' || !Number.isFinite(mObj.x)) mObj.x = 120;
    if (typeof mObj.y !== 'number' || !Number.isFinite(mObj.y)) mObj.y = 90;
    const minW = (model && model.minW) || mObj.minW || 380;
    const minH = (model && model.minH) || mObj.minH || 260;
    mObj.w = Math.max(minW, (typeof mObj.w === 'number' && Number.isFinite(mObj.w)) ? mObj.w : 660);
    mObj.h = Math.max(minH, (typeof mObj.h === 'number' && Number.isFinite(mObj.h)) ? mObj.h : 420);
    mObj.angle = (typeof mObj.angle === 'number' && Number.isFinite(mObj.angle)) ? mObj.angle : 0;
    mObj.allowRotate = model && typeof model.allowRotate === 'boolean' ? model.allowRotate : false;
    if (!['construct', 'simulate', 'explain'].includes(mObj.teachMode)) mObj.teachMode = 'explain';
    if (!mObj.layers || typeof mObj.layers !== 'object') mObj.layers = defaultLayersForMode(mObj.teachMode);
    if (!mObj.colorScheme) mObj.colorScheme = 'auto';
    if (model && typeof model.validateParams === 'function') {
      mObj.params = model.validateParams(mObj.params || {});
    } else if (!mObj.params || typeof mObj.params !== 'object') {
      mObj.params = {};
    }
    return mObj;
  }

  function cloneForDuplicate(obj, dx = 24, dy = 24, model) {
    const snap = serialize(obj);
    if (!snap) return null;
    snap.id = makeId('ow');
    snap.x += dx;
    snap.y += dy;
    return restore(snap, model);
  }

  return {
    CURRENT_SCHEMA_VERSION,
    stripTransient,
    makeId,
    defaultLayersForMode,
    migrate,
    serialize,
    restore,
    cloneForDuplicate
  };
});
