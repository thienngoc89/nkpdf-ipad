/**
 * NKPdf Kinematics Lab — Schema Versioning, Serialization & Transient Stripping
 * Follows PHYSICS_SHARED_ARCHITECTURE.md Contract #9 (100% pure JSON, schemaVersion: 1,
 * strips all _* runtime caches, forces isRunning: false on save/restore so zero idle rAF leaks!).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsSerialization = api;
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

  function makeId(prefix = 'kin') {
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
        showTrajectory: true,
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
        showTrajectory: true,
        showGraph: false,
        showFormulas: false,
        showResults: true
      };
    }
    // 'explain'
    return {
      showPointNames: true,
      showGivens: true,
      showDimensions: true,
      showVectors: true,
      showGuides: true,
      showTrajectory: true,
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
    clean.type = 'kinematics_lab';
    clean.isKinematicsLab = true;
    clean.isRunning = false; // NEVER persist active animation loops!
    clean.schemaVersion = clean.schemaVersion || CURRENT_SCHEMA_VERSION;
    if (!clean.id) clean.id = makeId('kin');
    return clean;
  }

  function restore(rawObj, model) {
    const mObj = migrate(rawObj);
    if (!mObj) return null;
    mObj.type = 'kinematics_lab';
    mObj.isKinematicsLab = true;
    mObj.isRunning = false;
    if (!mObj.id) mObj.id = makeId('kin');
    if (typeof mObj.x !== 'number' || !Number.isFinite(mObj.x)) mObj.x = 120;
    if (typeof mObj.y !== 'number' || !Number.isFinite(mObj.y)) mObj.y = 100;
    const minW = (model && model.minW) || mObj.minW || 340;
    const minH = (model && model.minH) || mObj.minH || 240;
    mObj.w = Math.max(minW, (typeof mObj.w === 'number' && Number.isFinite(mObj.w)) ? mObj.w : 640);
    mObj.h = Math.max(minH, (typeof mObj.h === 'number' && Number.isFinite(mObj.h)) ? mObj.h : 400);
    mObj.angle = (typeof mObj.angle === 'number' && Number.isFinite(mObj.angle)) ? mObj.angle : 0;
    mObj.allowRotate = model && typeof model.allowRotate === 'boolean' ? model.allowRotate : false;
    if (!['construct', 'simulate', 'explain'].includes(mObj.teachMode)) mObj.teachMode = 'explain';
    if (!mObj.layers || typeof mObj.layers !== 'object') mObj.layers = defaultLayersForMode(mObj.teachMode);
    if (!mObj.colorScheme) mObj.colorScheme = 'auto';
    if (!mObj.unitSystem || typeof mObj.unitSystem !== 'object') {
      mObj.unitSystem = { length: 'm', time: 's', speed: 'm/s', accel: 'm/s2' };
    }
    if (!mObj.labelOffsets || typeof mObj.labelOffsets !== 'object') mObj.labelOffsets = {};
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
    snap.id = makeId('kin');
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
