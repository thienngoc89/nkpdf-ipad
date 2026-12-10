/**
 * ENG03 — Bài 25: Động năng, Thế năng (VL10 KNTT tr. 124–128)
 * D01: Định lí động năng (ΔW_đ = W_đ2 - W_đ1 = A_ngoại_lực) với cột W_đ thời gian thực
 * D02: Thế năng trọng trường W_t = m·g·z và thay đổi Mốc thế năng z = 0 (Dương / 0 / Âm)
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

  const ID = 'eng03_ke_pe';
  const SHAPE_ID = 'vl10_eng_03';

  function validateParams(raw) {
    const p = {
      subMode: 'ke', m: 2.0, F: 12.0, v0: 2.0,
      hObj: 3.0, zRef: 0.0,
      ...(raw || {})
    };
    p.subMode = p.subMode === 'pe' ? 'pe' : 'ke';
    p.m = Core.clamp(p.m, 1, 10);
    p.F = Core.clamp(p.F, 0, 30);
    p.v0 = Core.clamp(p.v0, 0, 8);
    p.hObj = Core.clamp(p.hObj, -2, 6);
    p.zRef = Core.clamp(p.zRef, -2, 6);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 3.5, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'ke' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawKE(ctx, w, h, sc, p, t, th) {
    const a = p.F / p.m;
    const s = Math.min(10.0, p.v0 * t + 0.5 * a * t * t);
    const tReal = Math.sqrt(Math.max(0, p.v0 * p.v0 + 2 * a * s)) - p.v0;
    const v = a > 1e-4 ? (p.v0 + tReal) : p.v0;
    const Wd0 = 0.5 * p.m * p.v0 * p.v0;
    const Wd = 0.5 * p.m * v * v;
    const A_F = p.F * s;

    const x0 = 46 * sc, x1 = 380 * sc, groundY = 278 * sc;
    const pxPerM = (x1 - x0 - 60 * sc) / 10.0;
    const bx = x0 + 24 * sc + s * pxPerM;

    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.0 * sc;
    ctx.beginPath(); ctx.moveTo(x0, groundY); ctx.lineTo(x1, groundY); ctx.stroke();
    Rend.roundRectPath(ctx, bx - 22 * sc, groundY - 28 * sc, 44 * sc, 28 * sc, 5 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.primary; ctx.lineWidth = 1.8 * sc; ctx.stroke();
    ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${p.m} kg`, bx, groundY - 14 * sc);

    if (p.F > 0) {
      Rend.drawVectorArrow(ctx, bx + 22 * sc, groundY - 14 * sc, bx + (22 + Core.clamp(p.F * 1.8, 18, 52)) * sc, groundY - 14 * sc, { color: th.accent, lineWidth: 2.3, sc });
    }
    Rend.drawVectorArrow(ctx, bx, groundY - 38 * sc, bx + Core.clamp(v * 3.8, 12, 65) * sc, groundY - 38 * sc, { color: th.tertiary, lineWidth: 2.0, sc });
    ctx.fillStyle = th.tertiary; ctx.fillText(`v = ${Core.fmtVi(v, 1)} m/s`, bx + 18 * sc, groundY - 50 * sc);

    // Real-time KE bar meter
    const barX = 405 * sc, barY = 74 * sc, barW = 36 * sc, barH = 195 * sc;
    const maxW = Math.max(100, 0.5 * p.m * p.v0 * p.v0 + p.F * 10);
    const fillH = Core.clamp((Wd / maxW) * barH, 2 * sc, barH);
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc;
    ctx.strokeRect(barX, barY, barW, barH);
    ctx.fillStyle = th.tertiary;
    ctx.fillRect(barX + 2, barY + barH - fillH, barW - 4, fillH - 2);
    ctx.fillStyle = th.accent; ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText('Wđ', barX + barW * 0.5, barY - 12 * sc);
    ctx.fillText(`${Core.fmtVi(Wd, 0)} J`, barX + barW * 0.5, barY + barH + 14 * sc);
    ctx.restore();

    Rend.drawReadout(ctx, 464 * sc, 48 * sc, w - 480 * sc, [
      { text: 'Động năng & Định lí động năng', color: th.accent, bold: true },
      { text: `Wđ₀ = ½mv₀² = ${Core.fmtVi(Wd0, 1)} J`, color: th.primary },
      { text: `Wđ = ½mv² = ${Core.fmtVi(Wd, 1)} J`, color: th.tertiary, bold: true },
      { text: `ΔWđ = Wđ − Wđ₀ = ${Core.fmtVi(Wd - Wd0, 1)} J`, color: th.accent, bold: true },
      { text: `Công lực F: A = F·s = ${Core.fmtVi(A_F, 1)} J`, color: th.secondary, bold: true },
      { text: '⇒ ΔWđ = A (Định lí động năng)', color: th.text, bold: true }
    ], th, sc);

    return [
      { text: 'Động năng: Wđ = ½·m·v² (J) — luôn không âm, phụ thuộc vào hệ quy chiếu.', color: th.accent, bold: true },
      { text: 'Định lí động năng: Độ biến thiên động năng bằng công của ngoại lực tác dụng lên vật: Wđ₂ − Wđ₁ = A.', color: th.text }
    ];
  }

  function drawPE(ctx, w, h, sc, p, th) {
    const g = 10.0;
    const z = p.hObj - p.zRef;
    const Wt = p.m * g * z;

    const x0 = 40 * sc, x1 = 440 * sc;
    // Map height -2m..+6m to y = 300..70
    const mapY = (hm) => 255 * sc - hm * 27 * sc;
    const yGround = mapY(0);
    const yRef = mapY(p.zRef);
    const yObj = mapY(p.hObj);

    ctx.save();
    // Ground (z=0 physical floor)
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.0 * sc;
    ctx.beginPath(); ctx.moveTo(x0, yGround); ctx.lineTo(x1, yGround); ctx.stroke();
    ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.fillText('Mặt đất (0 m)', x0 + 4 * sc, yGround + 12 * sc);

    // Reference level z = 0 (Mốc thế năng)
    ctx.strokeStyle = th.accent; ctx.setLineDash([6 * sc, 4 * sc]); ctx.lineWidth = 1.8 * sc;
    ctx.beginPath(); ctx.moveTo(x0, yRef); ctx.lineTo(x1, yRef); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = th.accent; ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'right'; ctx.fillText(`Mốc thế năng (z = 0) tại h = ${Core.fmtVi(p.zRef, 1)} m`, x1 - 4 * sc, yRef - 8 * sc);

    // Object
    const cx = 200 * sc;
    Rend.roundRectPath(ctx, cx - 22 * sc, yObj - 24 * sc, 44 * sc, 24 * sc, 5 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.primary; ctx.lineWidth = 1.8 * sc; ctx.stroke();
    ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${p.m} kg`, cx, yObj - 12 * sc);

    // Vertical z arrow from reference level to object
    if (Math.abs(z) > 0.08) {
      Rend.drawVectorArrow(ctx, cx + 42 * sc, yRef, cx + 42 * sc, yObj, { color: z > 0 ? th.tertiary : th.danger, lineWidth: 2.0, sc });
      ctx.fillStyle = z > 0 ? th.tertiary : th.danger;
      ctx.textAlign = 'left';
      ctx.fillText(`z = ${Core.fmtVi(z, 1)} m`, cx + 50 * sc, (yRef + yObj) * 0.5);
    }
    ctx.restore();

    Rend.drawReadout(ctx, 460 * sc, 48 * sc, w - 476 * sc, [
      { text: 'Thế năng trọng trường: Wt = m·g·z', color: th.accent, bold: true },
      { text: `Độ cao vật (so với đất): ${Core.fmtVi(p.hObj, 1)} m`, color: th.primary },
      { text: `Mốc thế năng: ${Core.fmtVi(p.zRef, 1)} m`, color: th.accent },
      { text: `Tọa độ z = ${Core.fmtVi(z, 1)} m`, color: th.text, bold: true },
      { text: `Thế năng Wt = ${Core.fmtVi(Wt, 1)} J`, color: Wt > 0 ? th.tertiary : (Wt < 0 ? th.danger : th.muted), bold: true },
      { text: Wt > 0 ? 'Vật ở TRÊN mốc ⇒ Wt > 0' : (Wt < 0 ? 'Vật ở DƯỚI mốc ⇒ Wt < 0' : 'Vật NGAY TẠI mốc ⇒ Wt = 0'), color: th.text }
    ], th, sc);

    return [
      { text: 'Thế năng trọng trường: Wt = m·g·z (phụ thuộc vào việc chọn MỐC thế năng z = 0).', color: th.accent, bold: true },
      { text: 'Khi thay đổi mốc thế năng thì giá trị Wt thay đổi (dương, 0 hoặc âm), nhưng hiệu thế năng ΔWt không đổi!', color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    Rend.drawFrame(ctx, w, h, '⚡ ENG03 — Động năng & Thế năng trọng trường (Bài 25)', th, sc, p.subMode === 'ke' ? 'Động năng' : 'Thế năng');
    const lines = p.subMode === 'ke' ? drawKE(ctx, w, h, sc, p, t, th) : drawPE(ctx, w, h, sc, p, th);
    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 72 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ mô phỏng', defaultBasic: true },
    { id: 'm', label: 'Khối lượng m (kg)', defaultBasic: true },
    { id: 'F', label: 'Lực kéo F (N)', defaultBasic: true },
    { id: 'v0', label: 'Vận tốc đầu v0 (m/s)', defaultBasic: true },
    { id: 'hObj', label: 'Độ cao vật (m)', defaultBasic: true },
    { id: 'zRef', label: 'Mốc thế năng (m)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 25', [
        { key: 'ke', label: 'D01 Động năng (Wđ)' },
        { key: 'pe', label: 'D02 Thế năng & Mốc' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; Core.resetTime(obj); helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('m')) body.appendChild(ui.createTouchSlider({ label: 'Khối lượng m (kg)', min: 1, max: 10, step: 1, value: p.m, onCommit: commit, onChange: (v) => { obj.params.m = v; helpers.redraw(); } }));
    if (p.subMode === 'ke') {
      if (visibleIds.has('F')) body.appendChild(ui.createTouchSlider({ label: 'Lực kéo F (N)', min: 0, max: 30, step: 2, value: p.F, onCommit: commit, onChange: (v) => { obj.params.F = v; helpers.redraw(); } }));
      if (visibleIds.has('v0')) body.appendChild(ui.createTouchSlider({ label: 'Vận tốc v0 (m/s)', min: 0, max: 8, step: 1, value: p.v0, onCommit: commit, onChange: (v) => { obj.params.v0 = v; helpers.redraw(); } }));
    } else {
      if (visibleIds.has('hObj')) body.appendChild(ui.createTouchSlider({ label: 'Độ cao vật (m)', min: -2, max: 6, step: 0.5, value: p.hObj, onCommit: commit, onChange: (v) => { obj.params.hObj = v; helpers.redraw(); } }));
      if (visibleIds.has('zRef')) body.appendChild(ui.createTouchSlider({ label: 'Mốc thế năng (m)', min: -2, max: 6, step: 0.5, value: p.zRef, onCommit: commit, onChange: (v) => { obj.params.zRef = v; helpers.redraw(); } }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚡ ENG03: Động năng & Thế năng (Bài 25)', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
