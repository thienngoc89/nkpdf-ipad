/**
 * NKPdf Measurement Lab — Schema Serialization, Validation & Versioning (Q2)
 * Pure JS UMD (Browser window.NKMeasurementSerialization + Node module.exports).
 * Strips all runtime transient fields (_*) so Undo/Redo, Copy, and Save/Restore are 100% deterministic JSON.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementSerialization = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CURRENT_SCHEMA_VERSION = 1;

  // Ordered migrators from schemaVersion v -> v+1 for future forward compatibility
  const MIGRATORS = {
    // Example future migrator: 1: (o) => { ...; o.schemaVersion = 2; return o; }
  };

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

  function makeId(prefix = 'meas') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function defaultLayersForMode(teachMode) {
    if (teachMode === 'exercise' || teachMode === 'exercise_read' || teachMode === 'exercise_range_div') {
      return {
        showReading: false,
        showRangeDiv: teachMode === 'exercise_read',
        showGuides: false,
        showFormula: false,
        showError: false
      };
    }
    return {
      showReading: true,
      showRangeDiv: true,
      showGuides: true,
      showFormula: true,
      showError: false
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
    clean.type = 'measurement_lab';
    clean.isMeasurementLab = true;
    clean.schemaVersion = clean.schemaVersion || CURRENT_SCHEMA_VERSION;
    if (!clean.id) clean.id = makeId('meas');
    return clean;
  }

  function restore(rawObj, model) {
    const migrated = migrate(rawObj);
    if (!migrated) return null;
    migrated.type = 'measurement_lab';
    migrated.isMeasurementLab = true;
    if (!migrated.id) migrated.id = makeId('meas');
    if (typeof migrated.x !== 'number' || !Number.isFinite(migrated.x)) migrated.x = 120;
    if (typeof migrated.y !== 'number' || !Number.isFinite(migrated.y)) migrated.y = 120;
    const minW = (model && model.minW) || migrated.minW || 160;
    const minH = (model && model.minH) || migrated.minH || 100;
    migrated.w = Math.max(minW, (typeof migrated.w === 'number' && Number.isFinite(migrated.w)) ? migrated.w : 360);
    migrated.h = Math.max(minH, (typeof migrated.h === 'number' && Number.isFinite(migrated.h)) ? migrated.h : 220);
    migrated.angle = (typeof migrated.angle === 'number' && Number.isFinite(migrated.angle)) ? migrated.angle : 0;
    migrated.allowRotate = model && typeof model.allowRotate === 'boolean' ? model.allowRotate : (migrated.allowRotate !== false);
    if (!migrated.teachMode) migrated.teachMode = 'explain';
    if (!migrated.layers || typeof migrated.layers !== 'object') {
      migrated.layers = defaultLayersForMode(migrated.teachMode);
    }
    if (!migrated.colorScheme) migrated.colorScheme = 'auto';
    if (!migrated.labelOffsets || typeof migrated.labelOffsets !== 'object') migrated.labelOffsets = {};
    if (model && typeof model.validateParams === 'function') {
      migrated.params = model.validateParams(migrated.params || {});
    } else if (!migrated.params || typeof migrated.params !== 'object') {
      migrated.params = {};
    }
    return migrated;
  }

  function cloneForDuplicate(obj, dx = 24, dy = 24, model) {
    const snap = serialize(obj);
    if (!snap) return null;
    snap.id = makeId('meas');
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
