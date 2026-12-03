/**
 * NKPdf Kinematics Lab — Unified Thin Adapter Bridge (window.NKKinematicsLab)
 * Single entry point called by ink_engine.js, app.js, and tv.html.
 * Feature Flag: window.NKPDF_ENABLE_KINEMATICS_LAB (default true; set false for instant rollback).
 */
(function (root, factory) {
  const api = factory(
    root ? root.NKKinematicsPanel : null,
    (root && root.NKKinematicsSerialization) || (typeof require === 'function' ? require('./serialization.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../measurement/transform.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('./renderer.js') : null),
    root ? root.NKKinematicsModels : {}
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    if (typeof root.NKPDF_ENABLE_KINEMATICS_LAB === 'undefined') {
      root.NKPDF_ENABLE_KINEMATICS_LAB = true;
    }
    root.NKPDF_KINEMATICS_VERSION = {
      phase: 'C2H',
      label: 'NKPdf – Kinematics C2H',
      modelsCount: 12
    };
    root.NKKinematicsLab = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Panel, Serialization, Transform, Renderer, Models) {
  'use strict';

  function isEnabled() {
    if (typeof globalThis !== 'undefined' && globalThis.NKPDF_ENABLE_KINEMATICS_LAB === false) return false;
    return true;
  }

  function getModelsMap() {
    if (typeof globalThis !== 'undefined' && globalThis.NKKinematicsModels) return globalThis.NKKinematicsModels;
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
    return m ? m.title : '🚗 Động học (Chương II)';
  }

  function drawPlaceholder(ctx, obj, reason) {
    if (!ctx || !obj) return;
    const w = Math.max(180, obj.w || 360), h = Math.max(80, obj.h || 120);
    ctx.save();
    if (Transform) Transform.applyCanvasTransform(ctx, obj);
    else ctx.translate(obj.x || 0, obj.y || 0);
    ctx.fillStyle = 'rgba(30,41,59,0.82)';
    ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(0, 0, w, h); ctx.strokeRect(0, 0, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(reason || 'Khung Động học đang tắt', w * 0.5, h * 0.5, w - 16);
    ctx.restore();
  }

  function draw(ctx, obj, renderOpts) {
    if (!obj || !obj.isKinematicsLab) return;
    if (!isEnabled()) {
      drawPlaceholder(ctx, obj, '🚗 Kinematics Lab đang tắt');
      return;
    }
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m || typeof m.draw !== 'function') {
      drawPlaceholder(ctx, obj, `🚗 Thiếu module: ${obj.modelKey || obj.shapeId || '?'}`);
      return;
    }
    const th = Renderer ? Renderer.resolveKinTheme(obj, renderOpts) : null;
    ctx.save();
    if (Transform) Transform.applyCanvasTransform(ctx, obj);
    else ctx.translate(obj.x || 0, obj.y || 0);
    m.draw(ctx, obj, th, renderOpts || {});
    ctx.restore();
  }

  function step(obj, dt) {
    if (!isEnabled() || !obj || !obj.isKinematicsLab || !obj.isRunning) return false;
    const m = getModel(obj.modelKey || obj.shapeId);
    if (m && typeof m.step === 'function') return Boolean(m.step(obj, dt));
    return false;
  }

  function hitTest(obj, wx, wy) {
    if (!obj || !obj.isKinematicsLab) return 1e9;
    const local = Transform ? Transform.worldToLocal(obj, wx, wy) : { x: wx - (obj.x || 0), y: wy - (obj.y || 0) };
    if (!isEnabled()) {
      return Transform ? Transform.distToRect(local.x, local.y, 0, 0, obj.w || 360, obj.h || 120) : 1e9;
    }
    const m = getModel(obj.modelKey || obj.shapeId);
    if (m && typeof m.hitTestLocal === 'function') return m.hitTestLocal(obj, local.x, local.y);
    return Transform ? Transform.distToRect(local.x, local.y, 0, 0, obj.w || 640, obj.h || 400) : 1e9;
  }

  function getHandles(obj) {
    if (!isEnabled() || !obj || !obj.isKinematicsLab) return [];
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m) return [];
    let localHandles = typeof m.getLocalHandles === 'function' ? (m.getLocalHandles(obj) || []) : [];
    // Bridge direct interactive handles for models using hitTestControl/dragControl
    if (localHandles.length === 0) {
      if (obj._bowHandle) localHandles.push({ role: 'heading_bow', x: obj._bowHandle.x, y: obj._bowHandle.y });
      if (obj._graphVp && obj.params && obj.params.preset === 'graph_drag') {
        const p1 = obj._graphVp.dataToPx(obj.params.dragPt1.t, obj.params.dragPt1.x);
        const p2 = obj._graphVp.dataToPx(obj.params.dragPt2.t, obj.params.dragPt2.x);
        localHandles.push({ role: 'pt1', x: p1.x, y: p1.y }, { role: 'pt2', x: p2.x, y: p2.y });
      }
      if (obj._knotVp && obj.params) {
        if (obj.params.mode === 'vt_editor' && Array.isArray(obj.params.vtKnots)) {
          obj.params.vtKnots.forEach((k, i) => {
            const p = obj._knotVp.dataToPx(k.t, k.v);
            localHandles.push({ role: `vt_${i}`, x: p.x, y: p.y });
          });
        } else if (obj.params.mode === 'xt_dt' && Array.isArray(obj.params.xtKnots)) {
          obj.params.xtKnots.forEach((k, i) => {
            const p = obj._knotVp.dataToPx(k.t, k.x);
            localHandles.push({ role: `xt_${i}`, x: p.x, y: p.y });
          });
        }
      }
      if (obj._gateMap && obj.params) {
        const { x0Px, x1Px, trackY, trackLenM } = obj._gateMap;
        const toPx = (xm) => x0Px + (xm / Math.max(0.1, trackLenM)) * (x1Px - x0Px);
        if (obj.params.preset === 'two_gates') {
          localHandles.push({ role: 'g1', x: toPx(obj.params.gate1X), y: trackY - 18 }, { role: 'g2', x: toPx(obj.params.gate2X), y: trackY - 18 });
        } else if (obj.params.preset === 'flag_gate') {
          localHandles.push({ role: 'fg', x: toPx(obj.params.flagGateX), y: trackY - 18 });
        }
      }
      if (obj._standMap && obj.params) {
        const { standTop, standBot, maxStandM, ballX } = obj._standMap;
        localHandles.push({ role: 'gate_s', x: ballX, y: standTop + (obj.params.dropS / maxStandM) * (standBot - standTop) });
      }
    }
    const out = [];
    for (const h of localHandles) {
      const wp = Transform ? Transform.localToWorld(obj, h.x, h.y) : { x: (obj.x || 0) + h.x, y: (obj.y || 0) + h.y };
      out.push({ ...h, x: wp.x, y: wp.y, invisible: true, isCurveControl: true });
    }
    return out;
  }

  function dragHandle(obj, role, wx, wy) {
    if (!isEnabled() || !obj || !obj.isKinematicsLab) return false;
    const m = getModel(obj.modelKey || obj.shapeId);
    if (!m) return false;
    if (typeof m.dragLocalHandle === 'function') {
      const local = Transform ? Transform.worldToLocal(obj, wx, wy) : { x: wx - (obj.x || 0), y: wy - (obj.y || 0) };
      return Boolean(m.dragLocalHandle(obj, role, local.x, local.y));
    }
    if (typeof m.dragControl === 'function') {
      return Boolean(m.dragControl(obj, { id: role }, wx, wy));
    }
    return false;
  }

  function getBBox(obj) {
    if (!obj || !obj.isKinematicsLab) return null;
    if (Transform) return Transform.getRotatedBBox(obj);
    return { x0: obj.x || 0, y0: obj.y || 0, x1: (obj.x || 0) + (obj.w || 640), y1: (obj.y || 0) + (obj.h || 400) };
  }

  function serialize(obj) { return Serialization ? Serialization.serialize(obj) : obj; }
  function restore(rawObj) {
    const m = rawObj && getModel(rawObj.modelKey || rawObj.shapeId);
    return Serialization ? Serialization.restore(rawObj, m) : rawObj;
  }
  function cloneForDuplicate(obj, dx = 24, dy = 24) {
    const m = getModel(obj && (obj.shapeId || obj.modelKey));
    if (Serialization && Serialization.cloneForDuplicate) return Serialization.cloneForDuplicate(obj, dx, dy, m);
    const cp = JSON.parse(JSON.stringify(obj)); cp.x += dx; cp.y += dy; return cp;
  }
  function renderPanel(body, obj, helpers) {
    if (!isEnabled() || !obj || !obj.isKinematicsLab || !Panel) return;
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
