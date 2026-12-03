/**
 * NKPdf Measurement Lab — Unified Thin Adapter Bridge (window.NKMeasurementLab)
 * Single entry point called by ink_engine.js, app.js, and tv.html.
 * Feature Flag: window.NKPDF_ENABLE_MEASUREMENT_LAB (default true; set false for instant rollback).
 */
(function (root, factory) {
  const api = factory(
    root ? root.NKMeasurementPanel : null,
    root ? root.NKMeasurementSerialization : null,
    root ? root.NKMeasurementTransform : null,
    root ? root.NKMeasurementTheme : null,
    root ? root.NKMeasurementModels : {}
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    if (typeof root.NKPDF_ENABLE_MEASUREMENT_LAB === 'undefined') {
      root.NKPDF_ENABLE_MEASUREMENT_LAB = true;
    }
    root.NKPDF_MEASUREMENT_VERSION = {
      phase: 'C1D',
      label: 'NKPdf – Measurement C1D',
      modelsCount: 19
    };
    root.NKMeasurementLab = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Panel, Serialization, Transform, Theme, Models) {
  'use strict';

  function isEnabled() {
    if (typeof globalThis !== 'undefined' && globalThis.NKPDF_ENABLE_MEASUREMENT_LAB === false) return false;
    return true;
  }

  function getModelsMap() {
    if (typeof globalThis !== 'undefined' && globalThis.NKMeasurementModels) return globalThis.NKMeasurementModels;
    return Models || {};
  }

  function getModel(shapeOrKey) {
    if (!shapeOrKey) return null;
    const map = getModelsMap();
    if (map[shapeOrKey]) return map[shapeOrKey];
    for (const k of Object.keys(map)) {
      if (map[k] && map[k].shapeId === shapeOrKey) return map[k];
    }
    return null;
  }

  function listModels() {
    if (!isEnabled()) return [];
    const map = getModelsMap();
    const seen = new Set();
    const out = [];
    for (const k of Object.keys(map)) {
      const m = map[k];
      if (!m || !m.shapeId || seen.has(m.shapeId)) continue;
      seen.add(m.shapeId);
      out.push(m);
    }
    return out;
  }

  function createObject(shapeOrKey, cx, cy, style) {
    if (!isEnabled()) return null;
    const m = getModel(shapeOrKey);
    if (!m || typeof m.createDefaultState !== 'function') return null;
    const obj = m.createDefaultState(cx, cy, style);
    return Serialization ? Serialization.restore(obj, m) : obj;
  }

  function getTitle(obj) {
    const m = obj && getModel(obj.modelKey || obj.shapeId);
    return m ? m.title : '📏 Dụng cụ đo lường';
  }

  function drawPlaceholder(ctx, obj, reason) {
    if (!ctx || !obj) return;
    const x = obj.x || 0, y = obj.y || 0, w = Math.max(120, obj.w || 220), h = Math.max(60, obj.h || 80);
    ctx.save();
    if (Transform) Transform.applyCanvasTransform(ctx, obj);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(0, 0, w, h);
    ctx.strokeRect(0, 0, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(reason || 'Dụng cụ đo chưa kích hoạt', w * 0.5, h * 0.5, w - 16);
    ctx.restore();
  }

  function draw(ctx, obj, renderOpts) {
    if (!obj || !obj.isMeasurementLab) return;
    if (!isEnabled()) {
      drawPlaceholder(ctx, obj, '📏 Measurement Lab đang tắt');
      return;
    }
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m || typeof m.draw !== 'function') {
      drawPlaceholder(ctx, obj, `📏 Thiếu module: ${obj.modelKey || obj.shapeId || '?'}`);
      return;
    }
    const theme = Theme ? Theme.resolveTheme(obj, renderOpts) : null;
    ctx.save();
    if (Transform) Transform.applyCanvasTransform(ctx, obj);
    m.draw(ctx, obj, theme, renderOpts || {});
    ctx.restore();
  }

  function step(obj, dt) {
    if (!isEnabled() || !obj || !obj.isMeasurementLab || !obj.isRunning) return false;
    const m = getModel(obj.modelKey || obj.shapeId);
    if (m && typeof m.step === 'function') return m.step(obj, dt);
    return false;
  }

  function hitTest(obj, wx, wy) {
    if (!obj || !obj.isMeasurementLab) return 1e9;
    const local = Transform ? Transform.worldToLocal(obj, wx, wy) : { x: wx - (obj.x || 0), y: wy - (obj.y || 0) };
    if (!isEnabled()) {
      return Transform ? Transform.distToRect(local.x, local.y, 0, 0, obj.w || 220, obj.h || 80) : 1e9;
    }
    const m = getModel(obj.modelKey || obj.shapeId);
    if (m && typeof m.hitTestLocal === 'function') {
      return m.hitTestLocal(obj, local.x, local.y);
    }
    return Transform ? Transform.distToRect(local.x, local.y, 0, 0, obj.w || 320, obj.h || 200) : 1e9;
  }

  function getHandles(obj) {
    if (!isEnabled() || !obj || !obj.isMeasurementLab) return [];
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m || typeof m.getLocalHandles !== 'function') return [];
    const localHandles = m.getLocalHandles(obj) || [];
    const out = [];
    for (const h of localHandles) {
      const wp = Transform ? Transform.localToWorld(obj, h.x, h.y) : { x: (obj.x || 0) + h.x, y: (obj.y || 0) + h.y };
      out.push({
        ...h,
        x: wp.x,
        y: wp.y,
        invisible: true,
        isCurveControl: true
      });
    }
    return out;
  }

  function dragHandle(obj, role, wx, wy) {
    if (!isEnabled() || !obj || !obj.isMeasurementLab) return false;
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m || typeof m.dragLocalHandle !== 'function') return false;
    const local = Transform ? Transform.worldToLocal(obj, wx, wy) : { x: wx - (obj.x || 0), y: wy - (obj.y || 0) };
    return Boolean(m.dragLocalHandle(obj, role, local.x, local.y));
  }

  function getBBox(obj) {
    if (!obj || !obj.isMeasurementLab) return null;
    if (Transform) return Transform.getRotatedBBox(obj);
    return { x0: obj.x || 0, y0: obj.y || 0, x1: (obj.x || 0) + (obj.w || 320), y1: (obj.y || 0) + (obj.h || 200) };
  }

  function serialize(obj) {
    return Serialization ? Serialization.serialize(obj) : obj;
  }

  function restore(rawObj) {
    const m = rawObj && getModel(rawObj.modelKey || rawObj.shapeId);
    return Serialization ? Serialization.restore(rawObj, m) : rawObj;
  }

  function renderPanel(body, obj, helpers) {
    if (!isEnabled() || !obj || !obj.isMeasurementLab || !Panel) return;
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m) return;
    Panel.renderPanel(body, obj, m, helpers);
  }

  function cloneForDuplicate(obj, dx = 24, dy = 24) {
    const model = getModel(obj && (obj.shapeId || obj.modelKey));
    if (Serialization && Serialization.cloneForDuplicate) {
      return Serialization.cloneForDuplicate(obj, dx, dy, model);
    }
    const cp = JSON.parse(JSON.stringify(obj));
    cp.x = (cp.x || 0) + dx;
    cp.y = (cp.y || 0) + dy;
    return cp;
  }

  return {
    isEnabled,
    getModel,
    listModels,
    createObject,
    getTitle,
    draw,
    step,
    hitTest,
    getHandles,
    dragHandle,
    getBBox,
    serialize,
    restore,
    cloneForDuplicate,
    renderPanel
  };
});
