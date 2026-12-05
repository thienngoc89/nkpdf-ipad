/**
 * NKPdf VL12 Physics Lab — Schema Versioning, Serialization & Transient Stripping
 * Pure JSON (schemaVersion: 1), strips _* caches, forces isRunning: false on save/restore.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKVL12Serialization = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CURRENT_SCHEMA_VERSION = 1;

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

  function makeId(prefix = 'v12') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function defaultLayersForMode(teachMode) {
    if (teachMode === 'construct') {
      return { showVectors: false, showGuides: true, showDimensions: true, showGraph: false, showFormulas: false, showResults: false };
    }
    if (teachMode === 'simulate') {
      return { showVectors: true, showGuides: true, showDimensions: true, showGraph: false, showFormulas: false, showResults: true };
    }
    return { showVectors: true, showGuides: true, showDimensions: true, showGraph: false, showFormulas: true, showResults: true };
  }

  function serialize(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const clean = stripTransient(obj);
    clean.type = 'vl12_lab';
    clean.isVL12Lab = true;
    clean.isRunning = false;
    clean.schemaVersion = clean.schemaVersion || CURRENT_SCHEMA_VERSION;
    if (!clean.id) clean.id = makeId('v12');
    return clean;
  }

  function restore(rawObj, model) {
    if (!rawObj || typeof rawObj !== 'object') return null;
    const mObj = stripTransient(rawObj);
    mObj.type = 'vl12_lab';
    mObj.isVL12Lab = true;
    mObj.isRunning = false;
    mObj.schemaVersion = CURRENT_SCHEMA_VERSION;
    if (!mObj.id) mObj.id = makeId('v12');
    if (typeof mObj.x !== 'number' || !Number.isFinite(mObj.x)) mObj.x = 120;
    if (typeof mObj.y !== 'number' || !Number.isFinite(mObj.y)) mObj.y = 90;
    const minW = (model && model.minW) || mObj.minW || 420;
    const minH = (model && model.minH) || mObj.minH || 280;
    mObj.w = Math.max(minW, (typeof mObj.w === 'number' && Number.isFinite(mObj.w)) ? mObj.w : 700);
    mObj.h = Math.max(minH, (typeof mObj.h === 'number' && Number.isFinite(mObj.h)) ? mObj.h : 430);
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
    snap.id = makeId('v12');
    snap.x += dx;
    snap.y += dy;
    return restore(snap, model);
  }

  return { CURRENT_SCHEMA_VERSION, stripTransient, makeId, defaultLayersForMode, serialize, restore, cloneForDuplicate };
});
