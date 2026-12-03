/**
 * NKPdf Oscillation & Wave Lab (VL11 Ch.I & Ch.II) — Unified Thin Adapter Bridge (window.NKOscWaveLab)
 * Single entry point called by ink_engine.js, app.js, and tv.html.
 * Feature Flag: window.NKPDF_ENABLE_OSC_WAVE_LAB (default true; set false for instant rollback).
 */
(function (root, factory) {
  const api = factory(
    root ? root.NKOscWavePanel : null,
    (root && root.NKOscWaveSerialization) || (typeof require === 'function' ? require('./serialization.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../measurement/transform.js') : null),
    (root && root.NKOscWaveRenderer) || (typeof require === 'function' ? require('./renderer.js') : null),
    root ? root.NKOscWaveModels : {}
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    if (typeof root.NKPDF_ENABLE_OSC_WAVE_LAB === 'undefined') {
      root.NKPDF_ENABLE_OSC_WAVE_LAB = true;
    }
    root.NKPDF_OSC_WAVE_VERSION = {
      phase: 'VL11-C1C2',
      label: 'NKPdf – VL11 Dao động & Sóng',
      modelsCount: 14
    };
    root.NKOscWaveLab = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Panel, Serialization, Transform, Renderer, Models) {
  'use strict';

  function isEnabled() {
    if (typeof globalThis !== 'undefined' && globalThis.NKPDF_ENABLE_OSC_WAVE_LAB === false) return false;
    return true;
  }

  function getModelsMap() {
    if (typeof globalThis !== 'undefined' && globalThis.NKOscWaveModels) return globalThis.NKOscWaveModels;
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
    return m ? m.title : '🌊 Dao động & Sóng (VL11)';
  }

  function drawPlaceholder(ctx, obj, reason) {
    if (!ctx || !obj) return;
    const w = Math.max(180, obj.w || 380), h = Math.max(80, obj.h || 120);
    ctx.save();
    if (Transform) Transform.applyCanvasTransform(ctx, obj);
    else ctx.translate(obj.x || 0, obj.y || 0);
    ctx.fillStyle = 'rgba(30,41,59,0.85)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(0, 0, w, h);
    ctx.strokeRect(0, 0, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(reason || 'Khung Dao động & Sóng đang tắt', w * 0.5, h * 0.5, w - 16);
    ctx.restore();
  }

  function draw(ctx, obj, renderOpts) {
    if (!obj || !obj.isOscWaveLab) return;
    if (!isEnabled()) {
      drawPlaceholder(ctx, obj, '🌊 Dao động & Sóng đang tắt');
      return;
    }
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m || typeof m.draw !== 'function') {
      drawPlaceholder(ctx, obj, `🌊 Thiếu module: ${obj.modelKey || obj.shapeId || '?'}`);
      return;
    }
    const th = Renderer ? Renderer.resolveTheme(obj, renderOpts) : null;
    ctx.save();
    if (Transform) Transform.applyCanvasTransform(ctx, obj);
    else ctx.translate(obj.x || 0, obj.y || 0);
    m.draw(ctx, obj, th, renderOpts || {});
    ctx.restore();
  }

  function step(obj, dt) {
    if (!isEnabled() || !obj || !obj.isOscWaveLab || !obj.isRunning) return false;
    const m = getModel(obj.modelKey || obj.shapeId);
    if (m && typeof m.step === 'function') return Boolean(m.step(obj, dt));
    return false;
  }

  function hitTest(obj, wx, wy) {
    if (!obj || !obj.isOscWaveLab) return 1e9;
    const local = Transform ? Transform.worldToLocal(obj, wx, wy) : { x: wx - (obj.x || 0), y: wy - (obj.y || 0) };
    if (!isEnabled()) {
      return Transform ? Transform.distToRect(local.x, local.y, 0, 0, obj.w || 380, obj.h || 120) : 1e9;
    }
    const m = getModel(obj.modelKey || obj.shapeId);
    if (m && typeof m.hitTestLocal === 'function') return m.hitTestLocal(obj, local.x, local.y);
    return Transform ? Transform.distToRect(local.x, local.y, 0, 0, obj.w || 660, obj.h || 420) : 1e9;
  }

  function getHandles(obj) {
    if (!isEnabled() || !obj || !obj.isOscWaveLab) return [];
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m || typeof m.getLocalHandles !== 'function') return [];
    const localHandles = m.getLocalHandles(obj) || [];
    const out = [];
    for (const h of localHandles) {
      const wp = Transform ? Transform.localToWorld(obj, h.x, h.y) : { x: (obj.x || 0) + h.x, y: (obj.y || 0) + h.y };
      out.push({ ...h, x: wp.x, y: wp.y, invisible: true, isCurveControl: true });
    }
    return out;
  }

  function dragHandle(obj, role, wx, wy) {
    if (!isEnabled() || !obj || !obj.isOscWaveLab) return false;
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m || typeof m.dragLocalHandle !== 'function') return false;
    const local = Transform ? Transform.worldToLocal(obj, wx, wy) : { x: wx - (obj.x || 0), y: wy - (obj.y || 0) };
    return Boolean(m.dragLocalHandle(obj, role, local.x, local.y));
  }

  function getBBox(obj) {
    if (!obj || !obj.isOscWaveLab) return null;
    if (Transform) return Transform.getRotatedBBox(obj);
    return { x0: obj.x || 0, y0: obj.y || 0, x1: (obj.x || 0) + (obj.w || 660), y1: (obj.y || 0) + (obj.h || 420) };
  }

  function serialize(obj) { return Serialization ? Serialization.serialize(obj) : obj; }
  function restore(rawObj) {
    const m = rawObj && getModel(rawObj.modelKey || rawObj.shapeId);
    return Serialization ? Serialization.restore(rawObj, m) : rawObj;
  }
  function cloneForDuplicate(obj, dx = 24, dy = 24) {
    const m = getModel(obj && (obj.shapeId || obj.modelKey));
    if (Serialization && Serialization.cloneForDuplicate) return Serialization.cloneForDuplicate(obj, dx, dy, m);
    const cp = JSON.parse(JSON.stringify(obj));
    cp.x += dx;
    cp.y += dy;
    return cp;
  }

  function renderPanel(body, obj, helpers) {
    if (!isEnabled() || !obj || !obj.isOscWaveLab || !Panel) return;
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m) return;
    Panel.renderPanel(body, obj, m, helpers);
  }

  return {
    isEnabled, getModel, listModels, createObject, getTitle,
    draw, step, hitTest, getHandles, dragHandle, getBBox,
    serialize, restore, cloneForDuplicate, renderPanel
  };
});
