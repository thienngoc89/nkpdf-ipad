/**
 * ENG05 — Bài 27: Hiệu suất (VL10 KNTT tr. 135–138)
 * Kéo vật lên mặt phẳng nghiêng có ma sát: phân tích Năng lượng toàn phần (A_tp), Có ích (A_ich = P·h), Hao phí (A_hp = F_ms·s)
 * Kèm thanh dòng năng lượng (Sankey-style) trực quan H = A_ich / A_tp · 100%
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../../vl12_lab/core.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../../vl12_lab/renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../../vl12_lab/serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) {
    root.NKVL12Models = root.NKVL12Models || {};
    root.NKVL12Models[model.id] = model;
    root.NKVL12Models[model.shapeId] = model;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Rend, Ser) {
  'use strict';

  const ID = 'eng05_efficiency';
  const SHAPE_ID = 'vl10_eng_05';

  function validateParams(raw) {
    const p = { m: 5.0, alphaDeg: 30, mu: 0.20, showForces: true, ...(raw || {}) };
    p.m = Core.clamp(p.m, 1, 20);
    p.alphaDeg = Core.clamp(p.alphaDeg, 15, 60);
    p.mu = Core.clamp(p.mu, 0, 0.5);
    p.showForces = Boolean(p.showForces);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, {}, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const g = 10.0, sMax = 6.0;
    const rad = p.alphaDeg * Math.PI / 180;
    const hTop = sMax * Math.sin(rad);
    const P = p.m * g;
    const N = P * Math.cos(rad);
    const Fms = p.mu * N;
    const Fk = P * Math.sin(rad) + Fms; // kéo đều lên dốc

    const u = Core.clamp(t / 3.6, 0, 1);
    const sCur = sMax * u;
    const hCur = sCur * Math.sin(rad);

    const A_ich = P * hCur;
    const A_hp = Fms * sCur;
    const A_tp = Fk * sCur;
    const H_pct = A_tp > 1e-4 ? (A_ich / A_tp) * 100 : (Math.sin(rad) / (Math.sin(rad) + p.mu * Math.cos(rad))) * 100;

    Rend.drawFrame(ctx, w, h, '⚡ ENG05 — Hiệu suất & Dòng năng lượng H = A_ích / A_tp (Bài 27)', th, sc, `H = ${Core.fmtVi(H_pct, 1)}%`);

    // Incline geometry
    const baseX = 68 * sc, baseY = 295 * sc;
    const slopeLenPx = 290 * sc;
    const topX = baseX + slopeLenPx * Math.cos(rad);
    const topY = baseY - slopeLenPx * Math.sin(rad);

    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.2 * sc;
    ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(topX, baseY); ctx.lineTo(topX, topY); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = th.panelBg; ctx.globalAlpha = 0.45; ctx.fill(); ctx.globalAlpha = 1;

    // Height h label
    ctx.fillStyle = th.primary; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.fillText(`h = ${Core.fmtVi(hTop, 2)} m`, topX + 6 * sc, (baseY + topY) * 0.5);
    ctx.fillStyle = th.accent; ctx.fillText(`α = ${p.alphaDeg}°`, baseX + 28 * sc, baseY - 10 * sc);

    // Block sliding up incline
    const bx = baseX + u * slopeLenPx * Math.cos(rad);
    const by = baseY - u * slopeLenPx * Math.sin(rad);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-rad);
    Rend.roundRectPath(ctx, -18 * sc, -24 * sc, 36 * sc, 24 * sc, 4 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.primary; ctx.lineWidth = 1.8 * sc; ctx.stroke();
    ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${p.m}kg`, 0, -12 * sc);

    if (p.showForces) {
      Rend.drawVectorArrow(ctx, 18 * sc, -12 * sc, 58 * sc, -12 * sc, { color: th.accent, lineWidth: 2.3, sc });
      ctx.fillStyle = th.accent; ctx.fillText('F', 64 * sc, -12 * sc);
      if (Fms > 0.2) {
        Rend.drawVectorArrow(ctx, -18 * sc, -6 * sc, -48 * sc, -6 * sc, { color: th.danger, lineWidth: 2.0, sc });
        ctx.fillStyle = th.danger; ctx.fillText('Fms', -34 * sc, -18 * sc);
      }
    }
    ctx.restore();

    // Energy Flow Split Bar (A_tp = A_ich + A_hp)
    const flowX = 438 * sc, flowY = 50 * sc, flowW = w - flowX - 18 * sc;
    const barH = 22 * sc;
    const ichFrac = H_pct / 100;
    ctx.fillStyle = th.accent; ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.fillText(`Phân tách Năng lượng (100% = ${Core.fmtVi(A_tp, 0)} J)`, flowX, flowY + 8 * sc);

    const by1 = flowY + 18 * sc;
    ctx.fillStyle = th.tertiary;
    ctx.fillRect(flowX, by1, flowW * ichFrac, barH);
    ctx.fillStyle = th.danger;
    ctx.fillRect(flowX + flowW * ichFrac, by1, flowW * (1 - ichFrac), barH);
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc;
    ctx.strokeRect(flowX, by1, flowW, barH);

    ctx.fillStyle = '#0F172A'; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (ichFrac > 0.2) ctx.fillText(`Có ích ${Core.fmtVi(H_pct, 1)}%`, flowX + flowW * ichFrac * 0.5, by1 + barH * 0.5);
    if (1 - ichFrac > 0.18) ctx.fillText(`Hao phí ${Core.fmtVi(100 - H_pct, 1)}%`, flowX + flowW * (ichFrac + (1 - ichFrac) * 0.5), by1 + barH * 0.5);
    ctx.restore();

    Rend.drawReadout(ctx, flowX, flowY + 50 * sc, flowW, [
      { text: 'Bảng tính Hiệu suất (Bài 27)', color: th.accent, bold: true },
      { text: `Lực kéo đều: F = ${Core.fmtVi(Fk, 1)} N | Fms = ${Core.fmtVi(Fms, 1)} N`, color: th.primary },
      { text: `Công toàn phần: A_tp = F·s = ${Core.fmtVi(A_tp, 1)} J`, color: th.text, bold: true },
      { text: `Công có ích: A_ích = P·h = ${Core.fmtVi(A_ich, 1)} J`, color: th.tertiary, bold: true },
      { text: `Công hao phí: A_hp = Fms·s = ${Core.fmtVi(A_hp, 1)} J`, color: th.danger, bold: true },
      { text: `Hiệu suất: H = A_ích / A_tp = ${Core.fmtVi(H_pct, 1)}%`, color: th.accent, bold: true }
    ], th, sc);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 72 * sc, w - 32 * sc, [
        { text: 'Hiệu suất: H = (W_ích / W_tp) · 100% = (P_ích / P_tp) · 100% (luôn nhỏ hơn 100% do có hao phí)', color: th.accent, bold: true },
        { text: 'Giảm hệ số ma sát μ → giảm công hao phí A_hp → tăng hiệu suất H!', color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'm', label: 'Khối lượng m (kg)', defaultBasic: true },
    { id: 'alphaDeg', label: 'Góc nghiêng α (°)', defaultBasic: true },
    { id: 'mu', label: 'Ma sát μ', defaultBasic: true },
    { id: 'showForces', label: 'Vectơ lực', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('m')) body.appendChild(ui.createTouchSlider({ label: 'Khối lượng m (kg)', min: 1, max: 20, step: 1, value: p.m, onCommit: commit, onChange: (v) => { obj.params.m = v; helpers.redraw(); } }));
    if (visibleIds.has('alphaDeg')) body.appendChild(ui.createTouchSlider({ label: 'Góc nghiêng α (°)', min: 15, max: 60, step: 5, value: p.alphaDeg, onCommit: commit, onChange: (v) => { obj.params.alphaDeg = v; helpers.redraw(); } }));
    if (visibleIds.has('mu')) body.appendChild(ui.createTouchSlider({ label: 'Ma sát μ', min: 0, max: 0.5, step: 0.05, value: p.mu, onCommit: commit, onChange: (v) => { obj.params.mu = v; helpers.redraw(); } }));
    if (visibleIds.has('showForces')) {
      body.appendChild(ui.createToggleBtn(p.showForces ? '📐 Lực: Bật' : '📐 Lực: Tắt', p.showForces, () => { commit(); obj.params.showForces = !p.showForces; helpers.redraw(); helpers.rerenderPanel(); }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚡ ENG05: Hiệu suất H = A_ích/A_tp (Bài 27)', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
