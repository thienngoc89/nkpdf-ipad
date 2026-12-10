/**
 * MOM01 — Bài 28: Động lượng & Xung lượng của lực (VL10 KNTT tr. 139–142)
 * D01: So sánh vectơ động lượng p = m·v của 2 vật (phụ thuộc khối lượng m và vận tốc v)
 * D02: Xung lượng của lực F·Δt = Δp = m·v2 - m·v1 (kèm đồ thị F(t) và giải thích tăng Δt để giảm F)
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

  const ID = 'mom01_momentum_impulse';
  const SHAPE_ID = 'vl10_mom_01';

  function validateParams(raw) {
    const p = {
      subMode: 'momentum', m1: 2.0, v1: 6.0, m2: 4.0, v2: 3.0,
      mBall: 0.5, v0: 4.0, F: 15.0, dtPulse: 0.4,
      ...(raw || {})
    };
    p.subMode = p.subMode === 'impulse' ? 'impulse' : 'momentum';
    p.m1 = Core.clamp(p.m1, 1, 10);
    p.v1 = Core.clamp(p.v1, 1, 10);
    p.m2 = Core.clamp(p.m2, 1, 10);
    p.v2 = Core.clamp(p.v2, 1, 10);
    p.mBall = Core.clamp(p.mBall, 0.2, 5.0);
    p.v0 = Core.clamp(p.v0, 0, 10);
    p.F = Core.clamp(p.F, 5, 40);
    p.dtPulse = Core.clamp(p.dtPulse, 0.1, 1.0);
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

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'momentum' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawMomentum(ctx, w, h, sc, p, t, th) {
    const p1 = p.m1 * p.v1;
    const p2 = p.m2 * p.v2;
    const x0 = 46 * sc, x1 = 435 * sc, span = x1 - x0 - 70 * sc;
    const drawLane = (yLane, m, v, pVal, label, col) => {
      const bx = x0 + 26 * sc + ((v * t * 24) % span);
      ctx.save();
      ctx.strokeStyle = th.axis; ctx.lineWidth = 1.8 * sc;
      ctx.beginPath(); ctx.moveTo(x0, yLane); ctx.lineTo(x1, yLane); ctx.stroke();

      const sz = Core.clamp(22 + m * 2.4, 24, 44) * sc;
      Rend.roundRectPath(ctx, bx - sz * 0.5, yLane - sz * 0.75, sz, sz * 0.75, 5 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.8 * sc; ctx.stroke();
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${m}kg`, bx, yLane - sz * 0.37);

      const vLen = Core.clamp(v * 5.5, 18, 60) * sc;
      const pLen = Core.clamp(pVal * 1.8, 22, 85) * sc;
      Rend.drawVectorArrow(ctx, bx, yLane - sz * 0.75 - 14 * sc, bx + vLen, yLane - sz * 0.75 - 14 * sc, { color: th.tertiary, lineWidth: 2.0, sc });
      Rend.drawVectorArrow(ctx, bx + sz * 0.5, yLane - sz * 0.37, bx + sz * 0.5 + pLen, yLane - sz * 0.37, { color: col, lineWidth: 2.6, sc });
      ctx.fillStyle = th.tertiary; ctx.fillText(`v=${v}m/s`, bx + vLen * 0.5, yLane - sz * 0.75 - 25 * sc);
      ctx.fillStyle = col; ctx.fillText(`${label}: p=${Core.fmtVi(pVal, 1)}`, bx + sz * 0.5 + pLen * 0.5, yLane - sz * 0.37 - 11 * sc);
      ctx.restore();
    };

    drawLane(155 * sc, p.m1, p.v1, p1, 'Vật 1', th.primary);
    drawLane(282 * sc, p.m2, p.v2, p2, 'Vật 2', th.accent);

    Rend.drawReadout(ctx, 452 * sc, 48 * sc, w - 468 * sc, [
      { text: 'So sánh Động lượng p = m·v', color: th.accent, bold: true },
      { text: `Vật 1: m₁=${p.m1} kg, v₁=${p.v1} m/s`, color: th.primary },
      { text: `⇒ p₁ = ${Core.fmtVi(p1, 1)} kg·m/s`, color: th.primary, bold: true },
      { text: `Vật 2: m₂=${p.m2} kg, v₂=${p.v2} m/s`, color: th.accent },
      { text: `⇒ p₂ = ${Core.fmtVi(p2, 1)} kg·m/s`, color: th.accent, bold: true },
      { text: Math.abs(p1 - p2) < 0.1 ? '⇒ p₁ = p₂ (động lượng bằng nhau!)' : (p1 > p2 ? '⇒ p₁ > p₂ (vật 1 động lượng lớn hơn)' : '⇒ p₂ > p₁ (vật 2 động lượng lớn hơn)'), color: th.tertiary, bold: true }
    ], th, sc);

    return [
      { text: 'Động lượng: p⃗ = m·v⃗ (kg·m/s hoặc N·s) — là đại lượng vectơ cùng hướng với vận tốc v⃗.', color: th.accent, bold: true },
      { text: 'Vật khối lượng nhỏ nhưng tốc độ lớn vẫn có thể có động lượng lớn bằng vật nặng chuyển động chậm.', color: th.text }
    ];
  }

  function drawImpulse(ctx, w, h, sc, p, t, th) {
    const tPulseStart = 0.8;
    const tPulseEnd = tPulseStart + p.dtPulse;
    const aPulse = p.F / p.mBall;
    const vFinal = p.v0 + aPulse * p.dtPulse;
    let vCur = p.v0, xM = 0;
    if (t <= tPulseStart) {
      vCur = p.v0;
      xM = p.v0 * t;
    } else if (t <= tPulseEnd) {
      const dtIn = t - tPulseStart;
      vCur = p.v0 + aPulse * dtIn;
      xM = p.v0 * tPulseStart + p.v0 * dtIn + 0.5 * aPulse * dtIn * dtIn;
    } else {
      const dtAfter = t - tPulseEnd;
      vCur = vFinal;
      xM = p.v0 * tPulseStart + p.v0 * p.dtPulse + 0.5 * aPulse * p.dtPulse * p.dtPulse + vFinal * dtAfter;
    }

    const impulse = p.F * p.dtPulse;
    const pBefore = p.mBall * p.v0;
    const pAfter = p.mBall * vFinal;

    const x0 = 40 * sc, x1 = 420 * sc, groundY = 278 * sc;
    const bx = x0 + 28 * sc + ((xM * 14) % (x1 - x0 - 60 * sc));

    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.0 * sc;
    ctx.beginPath(); ctx.moveTo(x0, groundY); ctx.lineTo(x1, groundY); ctx.stroke();
    ctx.fillStyle = th.primary;
    ctx.beginPath(); ctx.arc(bx, groundY - 14 * sc, 14 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.4 * sc; ctx.stroke();

    const inPulse = t >= tPulseStart && t <= tPulseEnd;
    if (inPulse) {
      Rend.drawVectorArrow(ctx, bx - 46 * sc, groundY - 14 * sc, bx - 16 * sc, groundY - 14 * sc, { color: th.danger, lineWidth: 2.8, sc });
      ctx.fillStyle = th.danger; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText(`F=${p.F}N`, bx - 34 * sc, groundY - 30 * sc);
    }
    Rend.drawVectorArrow(ctx, bx, groundY - 36 * sc, bx + Core.clamp(vCur * 4.5, 12, 70) * sc, groundY - 36 * sc, { color: th.tertiary, lineWidth: 2.2, sc });
    ctx.fillStyle = th.tertiary; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(`v=${Core.fmtVi(vCur, 1)} m/s`, bx + 20 * sc, groundY - 48 * sc);

    // F(t) pulse graph
    const gx = 438 * sc, gy = 48 * sc, gw = w - gx - 16 * sc, gh = 112 * sc;
    Rend.roundRectPath(ctx, gx, gy, gw, gh, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();
    ctx.fillStyle = th.accent; ctx.textAlign = 'left'; ctx.fillText('Đồ thị lực F(t) (Diện tích = Xung lượng)', gx + 8 * sc, gy + 14 * sc);
    const ax0 = gx + 28 * sc, ay0 = gy + gh - 18 * sc, axW = gw - 40 * sc, ayH = gh - 42 * sc;
    ctx.strokeStyle = th.axis; ctx.lineWidth = 1.2 * sc;
    ctx.beginPath(); ctx.moveTo(ax0, gy + 24 * sc); ctx.lineTo(ax0, ay0); ctx.lineTo(ax0 + axW, ay0); ctx.stroke();
    const pxS = ax0 + (tPulseStart / 3.0) * axW;
    const pxE = ax0 + (tPulseEnd / 3.0) * axW;
    const pyF = ay0 - (p.F / 40) * ayH;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.fillRect(pxS, pyF, Math.max(4, pxE - pxS), ay0 - pyF);
    ctx.strokeStyle = th.accent; ctx.lineWidth = 2.0 * sc;
    ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(pxS, ay0); ctx.lineTo(pxS, pyF); ctx.lineTo(pxE, pyF); ctx.lineTo(pxE, ay0); ctx.lineTo(ax0 + axW, ay0); ctx.stroke();
    ctx.restore();

    Rend.drawReadout(ctx, gx, gy + gh + 8 * sc, gw, [
      { text: 'Xung lượng: F·Δt = Δp = p₂ − p₁', color: th.accent, bold: true },
      { text: `Xung lượng: F·Δt = ${Core.fmtVi(impulse, 2)} N·s`, color: th.danger, bold: true },
      { text: `p₁ = ${Core.fmtVi(pBefore, 2)} → p₂ = ${Core.fmtVi(pAfter, 2)}`, color: th.primary },
      { text: `Δp = ${Core.fmtVi(pAfter - pBefore, 2)} kg·m/s`, color: th.tertiary, bold: true }
    ], th, sc);

    return [
      { text: 'Xung lượng của lực: F⃗·Δt = Δp⃗ = m·v⃗₂ − m·v⃗₁ (Dạng tổng quát của Định luật II Newton: F⃗ = Δp⃗/Δt).', color: th.accent, bold: true },
      { text: 'Ứng dụng: Túi khí ô tô hay đệm nhảy cao làm tăng thời gian va chạm Δt để giảm mạnh lực tác dụng F!', color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    Rend.drawFrame(ctx, w, h, '🎯 MOM01 — Động lượng & Xung lượng của lực (Bài 28)', th, sc, p.subMode === 'momentum' ? 'p = m·v' : 'F·Δt = Δp');
    const lines = p.subMode === 'momentum' ? drawMomentum(ctx, w, h, sc, p, t, th) : drawImpulse(ctx, w, h, sc, p, t, th);
    if (layers.showResults !== false) Rend.drawReadout(ctx, 16 * sc, h - 72 * sc, w - 32 * sc, lines, th, sc);
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ mô phỏng', defaultBasic: true },
    { id: 'm1', label: 'Khối lượng m1 (kg)', defaultBasic: true },
    { id: 'v1', label: 'Tốc độ v1 (m/s)', defaultBasic: true },
    { id: 'm2', label: 'Khối lượng m2 (kg)', defaultBasic: true },
    { id: 'v2', label: 'Tốc độ v2 (m/s)', defaultBasic: true },
    { id: 'F', label: 'Lực F (N)', defaultBasic: true },
    { id: 'dtPulse', label: 'Thời gian Δt (s)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 28', [
        { key: 'momentum', label: 'D01 Động lượng p=m·v' },
        { key: 'impulse', label: 'D02 Xung lượng F·Δt' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; Core.resetTime(obj); helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (p.subMode === 'momentum') {
      if (visibleIds.has('m1')) body.appendChild(ui.createTouchSlider({ label: 'm₁ (kg)', min: 1, max: 10, step: 1, value: p.m1, onCommit: commit, onChange: (v) => { obj.params.m1 = v; helpers.redraw(); } }));
      if (visibleIds.has('v1')) body.appendChild(ui.createTouchSlider({ label: 'v₁ (m/s)', min: 1, max: 10, step: 1, value: p.v1, onCommit: commit, onChange: (v) => { obj.params.v1 = v; helpers.redraw(); } }));
      if (visibleIds.has('m2')) body.appendChild(ui.createTouchSlider({ label: 'm₂ (kg)', min: 1, max: 10, step: 1, value: p.m2, onCommit: commit, onChange: (v) => { obj.params.m2 = v; helpers.redraw(); } }));
      if (visibleIds.has('v2')) body.appendChild(ui.createTouchSlider({ label: 'v₂ (m/s)', min: 1, max: 10, step: 1, value: p.v2, onCommit: commit, onChange: (v) => { obj.params.v2 = v; helpers.redraw(); } }));
    } else {
      if (visibleIds.has('F')) body.appendChild(ui.createTouchSlider({ label: 'Lực F (N)', min: 5, max: 40, step: 5, value: p.F, onCommit: commit, onChange: (v) => { obj.params.F = v; helpers.redraw(); } }));
      if (visibleIds.has('dtPulse')) body.appendChild(ui.createTouchSlider({ label: 'Thời gian Δt (s)', min: 0.1, max: 1.0, step: 0.1, value: p.dtPulse, onCommit: commit, onChange: (v) => { obj.params.dtPulse = v; helpers.redraw(); } }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🎯 MOM01: Động lượng & Xung lượng (Bài 28)', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
