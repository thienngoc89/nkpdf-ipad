/**
 * MOM03 — Bài 30: Thực hành Xác định động lượng trước và sau va chạm (VL10 KNTT tr. 148–151)
 * Băng đệm khí phẳng, 2 xe gắn tấm chắn sáng bề rộng d = 0,02 m đi qua 2 cổng quang điện A, B.
 * Tự động ghi thời gian chắn Δt1, Δt2, tính v = d/Δt và so sánh p_trước vs p_sau!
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

  const ID = 'mom03_airtrack_lab';
  const SHAPE_ID = 'vl10_mom_03';
  const FLAG_D = 0.02; // 2 cm light gate flag

  function validateParams(raw) {
    const p = { subMode: 'soft', m1: 0.30, m2: 0.30, v1: 0.50, ...(raw || {}) };
    p.subMode = p.subMode === 'elastic' ? 'elastic' : 'soft';
    p.m1 = Core.clamp(p.m1, 0.2, 0.8);
    p.m2 = Core.clamp(p.m2, 0.2, 0.8);
    p.v1 = Core.clamp(p.v1, 0.2, 1.0);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 5.0, playSpeed: 0.6,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'soft' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    // Air track coordinates (meters: 0..1.4m)
    const gateA = 0.45, gateB = 0.95, xColl = 0.72;
    const x1_0 = 0.15, x2_0 = 0.78;
    const tColl = (xColl - x1_0) / p.v1;

    const isSoft = p.subMode === 'soft';
    const v1p = isSoft ? (p.m1 * p.v1) / (p.m1 + p.m2) : ((p.m1 - p.m2) * p.v1) / (p.m1 + p.m2);
    const v2p = isSoft ? v1p : (2 * p.m1 * p.v1) / (p.m1 + p.m2);

    let x1, x2;
    if (t < tColl) {
      x1 = x1_0 + p.v1 * t;
      x2 = x2_0;
    } else {
      const dtA = t - tColl;
      x1 = xColl + v1p * dtA;
      x2 = x2_0 + v2p * dtA;
    }

    const tGateA = (gateA - x1_0) / p.v1;
    const tGateB = tColl + (gateB - x2_0) / Math.max(0.05, v2p);
    const dt1 = FLAG_D / p.v1;
    const dt2 = FLAG_D / Math.max(0.05, v2p);

    Rend.drawFrame(ctx, w, h, '🔬 MOM03 — Thực hành Đệm khí & Cổng quang điện (Bài 30)', th, sc, isSoft ? 'Va chạm mềm' : 'Va chạm đàn hồi');

    const trackX0 = 36 * sc, trackX1 = 434 * sc, trackY = 262 * sc;
    const mapX = (xm) => trackX0 + (xm / 1.4) * (trackX1 - trackX0);

    ctx.save();
    // Air track bench
    ctx.fillStyle = th.panelBg; ctx.strokeStyle = th.border; ctx.lineWidth = 1.8 * sc;
    ctx.fillRect(trackX0, trackY, trackX1 - trackX0, 14 * sc);
    ctx.strokeRect(trackX0, trackY, trackX1 - trackX0, 14 * sc);

    // Light gates A & B
    const drawGate = (xm, lbl, active) => {
      const gx = mapX(xm);
      ctx.strokeStyle = active ? th.danger : th.muted; ctx.lineWidth = 2.0 * sc;
      ctx.beginPath(); ctx.moveTo(gx, trackY); ctx.lineTo(gx, trackY - 56 * sc); ctx.stroke();
      ctx.fillStyle = active ? th.danger : th.accent;
      ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText(lbl, gx, trackY - 64 * sc);
    };
    drawGate(gateA, 'Cổng A', Math.abs(x1 - gateA) < 0.04);
    drawGate(gateB, 'Cổng B', Math.abs(x2 - gateB) < 0.04);

    // Carts with flags
    const drawCart = (xm, m, col, lbl) => {
      const cx = mapX(xm);
      if (cx < trackX0 + 14 * sc || cx > trackX1 - 14 * sc) return;
      Rend.roundRectPath(ctx, cx - 18 * sc, trackY - 22 * sc, 36 * sc, 20 * sc, 3 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.8 * sc; ctx.stroke();
      // Flag on top
      ctx.fillStyle = th.accent;
      ctx.fillRect(cx - 3 * sc, trackY - 38 * sc, 6 * sc, 16 * sc);
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(lbl, cx, trackY - 12 * sc);
    };
    drawCart(x1, p.m1, th.primary, 'Xe 1');
    drawCart(x2, p.m2, th.tertiary, 'Xe 2');

    // Digital timer box
    Rend.roundRectPath(ctx, 130 * sc, 66 * sc, 210 * sc, 48 * sc, 6 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.accent; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('ĐỒNG HỒ ĐO THỜI GIAN HIỆN SỐ', 235 * sc, 80 * sc);
    ctx.fillStyle = th.tertiary; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    const sA = t >= tGateA ? `${Core.fmtVi(dt1 * 1000, 1)} ms` : '---';
    const sB = t >= tGateB ? `${Core.fmtVi(dt2 * 1000, 1)} ms` : '---';
    ctx.fillText(`Δt_A = ${sA}   |   Δt_B = ${sB}`, 235 * sc, 99 * sc);
    ctx.restore();

    const pBefore = p.m1 * p.v1;
    const pAfter = p.m1 * v1p + p.m2 * v2p;

    Rend.drawReadout(ctx, 452 * sc, 48 * sc, w - 468 * sc, [
      { text: 'Bảng số liệu Thực hành (d = 2 cm)', color: th.accent, bold: true },
      { text: `m₁ = ${Core.fmtVi(p.m1, 2)} kg | m₂ = ${Core.fmtVi(p.m2, 2)} kg`, color: th.text },
      { text: `Trước VC: v₁ = d/Δt_A = ${Core.fmtVi(p.v1, 2)} m/s`, color: th.primary },
      { text: `Sau VC: v₂' = d/Δt_B = ${Core.fmtVi(v2p, 2)} m/s`, color: th.tertiary },
      { text: `p_trước = m₁v₁ = ${Core.fmtVi(pBefore, 3)} kg·m/s`, color: th.primary, bold: true },
      { text: `p_sau = ${Core.fmtVi(pAfter, 3)} kg·m/s`, color: th.tertiary, bold: true },
      { text: '⇒ Sai số = 0% (Bảo toàn động lượng)', color: th.accent, bold: true }
    ], th, sc);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 72 * sc, w - 32 * sc, [
        { text: 'Thí nghiệm Bài 30: Dùng đệm khí để triệt tiêu ma sát; đo tốc độ tức thời qua cổng quang điện v = d / Δt.', color: th.accent, bold: true },
        { text: 'So sánh tổng động lượng trước và sau va chạm trong cả hai trường hợp: va chạm mềm và va chạm đàn hồi.', color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ va chạm', defaultBasic: true },
    { id: 'm1', label: 'Khối lượng xe 1 (kg)', defaultBasic: true },
    { id: 'm2', label: 'Khối lượng xe 2 (kg)', defaultBasic: true },
    { id: 'v1', label: 'Tốc độ ban đầu v1 (m/s)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Kiểu va chạm (Bài 30)', [
        { key: 'soft', label: 'D01 Va chạm mềm (Gai)' },
        { key: 'elastic', label: 'D02 Đàn hồi (Lò xo)' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; Core.resetTime(obj); helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('m1')) body.appendChild(ui.createTouchSlider({ label: 'm₁ (kg)', min: 0.2, max: 0.8, step: 0.1, value: p.m1, onCommit: commit, onChange: (v) => { obj.params.m1 = v; helpers.redraw(); } }));
    if (visibleIds.has('m2')) body.appendChild(ui.createTouchSlider({ label: 'm₂ (kg)', min: 0.2, max: 0.8, step: 0.1, value: p.m2, onCommit: commit, onChange: (v) => { obj.params.m2 = v; helpers.redraw(); } }));
    if (visibleIds.has('v1')) body.appendChild(ui.createTouchSlider({ label: 'v₁ (m/s)', min: 0.2, max: 1.0, step: 0.1, value: p.v1, onCommit: commit, onChange: (v) => { obj.params.v1 = v; helpers.redraw(); } }));
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🔬 MOM03: Thí nghiệm đệm khí (Bài 30)', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
