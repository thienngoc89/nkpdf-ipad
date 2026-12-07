/**
 * NKPdf Dynamics Lab — Registry & Unified Bridge (window.NKDynamicsLab)
 * Single entry point called by ink_engine.js and app.js via thin bridge hooks.
 * Feature Flag: window.NKPDF_ENABLE_DYNAMICS_LAB (default true; set false for instant rollback).
 */
(function (root, factory) {
  const api = factory(
    root ? root.NKDynamicsPanel : null,
    root ? root.NKDynamicsModels : {}
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    if (typeof root.NKPDF_ENABLE_DYNAMICS_LAB === 'undefined') {
      root.NKPDF_ENABLE_DYNAMICS_LAB = true;
    }
    root.NKDynamicsLab = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Panel, Models) {
  'use strict';

  function isEnabled() {
    if (typeof globalThis !== 'undefined' && globalThis.NKPDF_ENABLE_DYNAMICS_LAB === false) return false;
    return true;
  }

  function getModel(simId) {
    if (!Models) return null;
    if (Models[simId]) return Models[simId];
    for (const k of Object.keys(Models)) {
      if (Models[k] && Models[k].shapeId === simId) return Models[k];
    }
    return null;
  }

  function listModels() {
    if (!isEnabled() || !Models) return [];
    return Object.keys(Models).map((k) => Models[k]).filter(Boolean);
  }

  function createObject(shapeOrSimId, cx, cy, style) {
    if (!isEnabled()) return null;
    const m = getModel(shapeOrSimId);
    if (!m) return null;
    return m.createDefaultState(cx, cy, style);
  }

  function getTitle(obj) {
    const m = obj && getModel(obj.simId);
    return m ? m.title : '⚡ Động lực học (ĐL II)';
  }

  function draw(ctx, obj) {
    if (!isEnabled() || !obj || !obj.isDynamicsLab) return;
    const m = getModel(obj.simId);
    obj._labelAnchors = {};
    if (m && typeof m.draw === 'function') m.draw(ctx, obj);
  }

  function step(obj, dt) {
    if (!isEnabled() || !obj || !obj.isDynamicsLab || !obj.isRunning) return false;
    const m = getModel(obj.simId);
    if (m && typeof m.step === 'function') return m.step(obj, dt);
    return false;
  }

  function hitTest(obj, px, py) {
    if (!isEnabled() || !obj || !obj.isDynamicsLab) return 1e9;
    const m = getModel(obj.simId);
    if (m && typeof m.hitTest === 'function') return m.hitTest(obj, px, py);
    return 1e9;
  }

  function hitTestLabel(obj, px, py, hitScale) {
    if (!isEnabled() || !obj || !obj.isDynamicsLab || !obj._labelAnchors) return null;
    const scale = Math.max(0.5, Number(hitScale) || 1);
    const pad = 8 * scale;
    const radFallback = 18 * scale;
    let best = null;
    for (const key of Object.keys(obj._labelAnchors)) {
      const a = obj._labelAnchors[key];
      if (!a || !Number.isFinite(a.lx) || !Number.isFinite(a.ly)) continue;
      const dx = Math.abs(px - a.lx);
      const dy = Math.abs(py - a.ly);
      const dist = Math.hypot(dx, dy);
      const hw = (Number.isFinite(a.halfW) ? a.halfW : 10) + pad;
      const hh = (Number.isFinite(a.halfH) ? a.halfH : 9) + pad;
      const inside = (dx <= hw && dy <= hh) || dist <= radFallback;
      if (inside && (!best || dist < best.dist)) {
        best = { key, label: a.label || key, anchor: a, dist };
      }
    }
    return best;
  }

  function resetLabelOffsets(obj) {
    if (!obj || !obj.isDynamicsLab) return;
    obj.labelOffsets = {};
  }

  function getHandles(obj) {
    if (!isEnabled() || !obj || !obj.isDynamicsLab) return [];
    const out = [];
    // Các tay nắm tương tác của mô hình (ẩn vòng tròn để không che đầu mũi tên lực)
    const m = getModel(obj.simId);
    if (m && typeof m.getHandles === 'function') {
      const mHandles = m.getHandles(obj) || [];
      for (const h of mHandles) {
        out.push({ ...h, invisible: true });
      }
    }
    return out;
  }

  function dragHandle(obj, role, newX, newY) {
    if (!isEnabled() || !obj || !obj.isDynamicsLab) return false;
    if (typeof role === 'string' && role.startsWith('dyn_lbl:')) {
      const key = role.slice(8);
      const info = obj._labelAnchors && obj._labelAnchors[key];
      if (!info) return false;
      const sc = Math.max(0.4, info.sc || 1);
      const rend = (typeof globalThis !== 'undefined' && globalThis.NKDynamicsRenderer) || null;
      const isUnlimited = Boolean(info.unlimitedMove || key === 'axes_origin');
      const isFree = Boolean(isUnlimited || info.freeMove || key.startsWith('seg_'));
      const minR = isFree ? 0 : ((rend && rend.MIN_LABEL_RADIUS) || 8);
      const maxR = isUnlimited ? 5000 : (isFree ? 180 : ((rend && rend.MAX_LABEL_RADIUS) || 40));
      let dx = (newX - info.ax) / sc;
      let dy = (newY - info.ay) / sc;
      const dist = Math.hypot(dx, dy);
      if (!isFree && dist < 1e-4) {
        dx = minR;
        dy = -minR;
      } else if (dist >= 1e-4) {
        const clampedR = Math.max(minR, Math.min(dist, maxR));
        dx = (dx / dist) * clampedR;
        dy = (dy / dist) * clampedR;
      }
      if (!obj.labelOffsets || typeof obj.labelOffsets !== 'object') obj.labelOffsets = {};
      obj.labelOffsets[key] = { dx: +dx.toFixed(1), dy: +dy.toFixed(1) };
      info.lx = info.ax + dx * sc;
      info.ly = info.ay + dy * sc;
      return true;
    }
    const m = getModel(obj.simId);
    if (m && typeof m.dragHandle === 'function') return m.dragHandle(obj, role, newX, newY);
    return false;
  }

  function renderPanel(body, obj, helpers) {
    if (!isEnabled() || !obj || !obj.isDynamicsLab || !Panel) return;
    const m = getModel(obj.simId);
    if (!m) return;
    Panel.renderPanel(body, obj, m, helpers);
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
    hitTestLabel,
    resetLabelOffsets,
    getHandles,
    dragHandle,
    renderPanel
  };
});
