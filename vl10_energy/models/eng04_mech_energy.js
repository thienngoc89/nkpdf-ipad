/**
 * ENG04 — Bài 26: Cơ năng và Định luật bảo toàn cơ năng (VL10 KNTT tr. 129–134)
 * D01: Máng trượt cong (chuyển hóa Wđ <-> Wt, bảo toàn W khi μ = 0 hoặc tiêu hao thành nhiệt Q khi μ > 0)
 * D02: Con lắc đơn dao động (kèm tùy chọn đóng đinh giữa dây vẫn lên đúng độ cao ban đầu h0!)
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

  const ID = 'eng04_mech_energy';
  const SHAPE_ID = 'vl10_eng_04';

  function validateParams(raw) {
    const p = {
      subMode: 'track', m: 2.0, h0: 4.0, mu: 0.0,
      alpha0Deg: 45, hasPeg: false,
      ...(raw || {})
    };
    p.subMode = p.subMode === 'pendulum' ? 'pendulum' : 'track';
    p.m = Core.clamp(p.m, 1, 10);
    p.h0 = Core.clamp(p.h0, 1.0, 5.0);
    p.mu = Core.clamp(p.mu, 0, 0.25);
    p.alpha0Deg = Core.clamp(p.alpha0Deg, 15, 65);
    p.hasPeg = Boolean(p.hasPeg);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 6.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'track' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawEnergyBars(ctx, x, y, w, h, Wd, Wt, W0, Q, th, sc) {
    const items = [
      { label: 'Wđ', val: Wd, col: th.tertiary },
      { label: 'Wt', val: Wt, col: th.primary },
      { label: 'W',  val: Wd + Wt, col: th.accent }
    ];
    if (Q > 0.1) items.push({ label: 'Q', val: Q, col: th.danger });
    const barW = Math.min(26 * sc, (w - 20 * sc) / items.length - 8 * sc);
    const maxH = h - 34 * sc;
    ctx.save();
    items.forEach((it, idx) => {
      const bx = x + idx * (barW + 10 * sc);
      const bh = Core.clamp((it.val / Math.max(1, W0)) * maxH, 1 * sc, maxH);
      ctx.strokeStyle = th.grid; ctx.lineWidth = 1.0 * sc;
      ctx.strokeRect(bx, y + 14 * sc, barW, maxH);
      ctx.fillStyle = it.col;
      ctx.fillRect(bx + 1, y + 14 * sc + maxH - bh, barW - 2, bh - 1);
      ctx.fillStyle = it.col; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(it.label, bx + barW * 0.5, y + 6 * sc);
      ctx.fillText(`${Core.fmtVi(it.val, 0)}`, bx + barW * 0.5, y + 14 * sc + maxH + 12 * sc);
    });
    ctx.restore();
  }

  function drawTrack(ctx, w, h, sc, p, t, th) {
    const g = 10.0;
    const W0 = p.m * g * p.h0;
    const damp = p.mu > 0 ? Math.exp(-p.mu * 1.3 * t) : 1.0;
    const omega = 1.8;
    const xNorm = -Math.cos(omega * t) * damp; // -1..+1
    const hCur = p.h0 * xNorm * xNorm;
    const W_cur = W0 * damp * damp;
    const Wt = p.m * g * hCur;
    const Wd = Math.max(0, W_cur - Wt);
    const Q = Math.max(0, W0 - W_cur);
    const v = Math.sqrt((2 * Wd) / p.m);

    const cx = 205 * sc, baseY = 292 * sc, halfW = 155 * sc;
    const mapY = (hm) => baseY - hm * 36 * sc;

    ctx.save();
    // Parabolic track
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    for (let i = -40; i <= 40; i++) {
      const u = i / 40;
      const px = cx + u * halfW;
      const py = mapY(5.0 * u * u);
      if (i === -40) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Initial height dashed line h0
    const yH0 = mapY(p.h0);
    ctx.strokeStyle = th.guide; ctx.setLineDash([4 * sc, 4 * sc]); ctx.lineWidth = 1.1 * sc;
    ctx.beginPath(); ctx.moveTo(cx - halfW, yH0); ctx.lineTo(cx + halfW, yH0); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.fillText(`h₀ = ${Core.fmtVi(p.h0, 1)} m`, cx - halfW, yH0 - 8 * sc);

    // Ball on track
    const scaleNorm = Math.sqrt(p.h0 / 5.0);
    const bx = cx + xNorm * scaleNorm * halfW;
    const by = mapY(hCur) - 10 * sc;
    ctx.fillStyle = th.accent;
    ctx.beginPath(); ctx.arc(bx, by, 10 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.restore();

    drawEnergyBars(ctx, 382 * sc, 64 * sc, 125 * sc, 225 * sc, Wd, Wt, W0, Q, th, sc);

    Rend.drawReadout(ctx, 514 * sc, 48 * sc, w - 530 * sc, [
      { text: p.mu === 0 ? 'Bảo toàn cơ năng (μ = 0)' : 'Có ma sát (Cơ năng giảm)', color: p.mu === 0 ? th.tertiary : th.danger, bold: true },
      { text: `Độ cao h = ${Core.fmtVi(hCur, 2)} m`, color: th.primary },
      { text: `Tốc độ v = ${Core.fmtVi(v, 2)} m/s`, color: th.tertiary },
      { text: `Wđ = ${Core.fmtVi(Wd, 1)} J | Wt = ${Core.fmtVi(Wt, 1)} J`, color: th.text },
      { text: `Cơ năng W = ${Core.fmtVi(W_cur, 1)} J`, color: th.accent, bold: true },
      { text: p.mu === 0 ? '⇒ W = Wđ + Wt = hằng số!' : `Nhiệt hao phí Q = ${Core.fmtVi(Q, 1)} J`, color: p.mu === 0 ? th.tertiary : th.danger }
    ], th, sc);

    return [
      { text: 'Định luật bảo toàn cơ năng: Khi vật chỉ chịu tác dụng của trọng lực (bỏ qua ma sát), cơ năng W = Wđ + Wt được bảo toàn.', color: th.accent, bold: true },
      { text: 'Động năng giảm bao nhiêu thì thế năng tăng bấy nhiêu (và ngược lại). Khi có ma sát, cơ năng chuyển hóa một phần thành nhiệt năng Q.', color: th.text }
    ];
  }

  function drawPendulum(ctx, w, h, sc, p, t, th) {
    const g = 10.0, L = 2.0; // m
    const a0 = p.alpha0Deg * Math.PI / 180;
    const h0 = L * (1 - Math.cos(a0));
    const W0 = p.m * g * h0;

    // Simple pendulum oscillation
    const omega = Math.sqrt(g / L);
    let ang = a0 * Math.cos(omega * t);
    const pivotX = 205 * sc, pivotY = 66 * sc, Lpx = 185 * sc;
    const pegY = pivotY + Lpx * 0.45;

    let bobX, bobY;
    if (p.hasPeg && ang > 0) {
      // Peg catches string at 0.45 L => remaining length 0.55 L, reaches same height h0!
      const L2 = L * 0.55;
      const cosMax = Core.clamp(1 - h0 / L2, -0.95, 1);
      const maxAng2 = Math.acos(cosMax);
      const ang2 = Core.clamp(ang * (maxAng2 / a0), 0, maxAng2);
      bobX = pivotX + Lpx * 0.55 * Math.sin(ang2);
      bobY = pegY + Lpx * 0.55 * Math.cos(ang2);
    } else {
      bobX = pivotX + Lpx * Math.sin(ang);
      bobY = pivotY + Lpx * Math.cos(ang);
    }

    const yLow = pivotY + Lpx;
    const hCur = Core.clamp((yLow - bobY) / (Lpx / L), 0, h0);
    const Wt = p.m * g * hCur;
    const Wd = Math.max(0, W0 - Wt);
    const v = Math.sqrt((2 * Wd) / p.m);

    ctx.save();
    // Horizontal reference line at initial height h0
    const yH0 = pivotY + Lpx * Math.cos(a0);
    ctx.strokeStyle = th.guide; ctx.setLineDash([4 * sc, 4 * sc]); ctx.lineWidth = 1.1 * sc;
    ctx.beginPath(); ctx.moveTo(pivotX - 140 * sc, yH0); ctx.lineTo(pivotX + 140 * sc, yH0); ctx.stroke();
    ctx.setLineDash([]);

    // Support & string
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(pivotX - 40 * sc, pivotY); ctx.lineTo(pivotX + 40 * sc, pivotY); ctx.stroke();

    ctx.strokeStyle = th.primary; ctx.lineWidth = 1.8 * sc;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    if (p.hasPeg && ang > 0) ctx.lineTo(pivotX, pegY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    if (p.hasPeg) {
      ctx.fillStyle = th.danger;
      ctx.beginPath(); ctx.arc(pivotX, pegY, 4.5 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.fillStyle = th.danger; ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'right'; ctx.fillText('Đinh giữ dây', pivotX - 8 * sc, pegY);
    }

    ctx.fillStyle = th.accent;
    ctx.beginPath(); ctx.arc(bobX, bobY, 11 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.restore();

    drawEnergyBars(ctx, 382 * sc, 64 * sc, 125 * sc, 225 * sc, Wd, Wt, W0, 0, th, sc);

    Rend.drawReadout(ctx, 514 * sc, 48 * sc, w - 530 * sc, [
      { text: 'Con lắc đơn (Bảo toàn cơ năng)', color: th.accent, bold: true },
      { text: `Độ cao ban đầu h₀ = ${Core.fmtVi(h0, 2)} m`, color: th.primary },
      { text: `Độ cao hiện tại h = ${Core.fmtVi(hCur, 2)} m`, color: th.text },
      { text: `Tốc độ v = ${Core.fmtVi(v, 2)} m/s`, color: th.tertiary },
      { text: `Wđ = ${Core.fmtVi(Wd, 1)} J | Wt = ${Core.fmtVi(Wt, 1)} J`, color: th.text },
      { text: `Cơ năng W = ${Core.fmtVi(W0, 1)} J (không đổi)`, color: th.accent, bold: true },
      { text: p.hasPeg ? 'Vướng đinh vẫn lên đúng độ cao h₀!' : 'Cơ năng bảo toàn tại mọi vị trí.', color: th.tertiary }
    ], th, sc);

    return [
      { text: 'Con lắc đơn: Tại vị trí biên v = 0 (Wđ = 0, Wt max); tại vị trí cân bằng v max (Wđ max, Wt = 0).', color: th.accent, bold: true },
      { text: 'Thử bật "Vướng đinh" để chứng minh vật vẫn vươn tới đúng độ cao ban đầu h₀ theo bảo toàn cơ năng!', color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    Rend.drawFrame(ctx, w, h, '⚡ ENG04 — Cơ năng & Định luật bảo toàn cơ năng (Bài 26)', th, sc, p.subMode === 'track' ? 'Máng trượt' : 'Con lắc đơn');
    const lines = p.subMode === 'track' ? drawTrack(ctx, w, h, sc, p, t, th) : drawPendulum(ctx, w, h, sc, p, t, th);
    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 72 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ mô phỏng', defaultBasic: true },
    { id: 'm', label: 'Khối lượng m (kg)', defaultBasic: true },
    { id: 'h0', label: 'Độ cao thả h0 (m)', defaultBasic: true },
    { id: 'mu', label: 'Ma sát μ', defaultBasic: true },
    { id: 'alpha0Deg', label: 'Góc lệch α0 (°)', defaultBasic: true },
    { id: 'hasPeg', label: 'Đinh vướng dây', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 26', [
        { key: 'track', label: 'D01 Máng trượt' },
        { key: 'pendulum', label: 'D02 Con lắc đơn' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; Core.resetTime(obj); helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('m')) body.appendChild(ui.createTouchSlider({ label: 'Khối lượng m (kg)', min: 1, max: 10, step: 1, value: p.m, onCommit: commit, onChange: (v) => { obj.params.m = v; helpers.redraw(); } }));
    if (p.subMode === 'track') {
      if (visibleIds.has('h0')) body.appendChild(ui.createTouchSlider({ label: 'Độ cao h0 (m)', min: 1.0, max: 5.0, step: 0.5, value: p.h0, onCommit: commit, onChange: (v) => { obj.params.h0 = v; helpers.redraw(); } }));
      if (visibleIds.has('mu')) body.appendChild(ui.createTouchSlider({ label: 'Ma sát μ', min: 0, max: 0.25, step: 0.05, value: p.mu, onCommit: commit, onChange: (v) => { obj.params.mu = v; helpers.redraw(); } }));
    } else {
      if (visibleIds.has('alpha0Deg')) body.appendChild(ui.createTouchSlider({ label: 'Góc lệch α0 (°)', min: 15, max: 65, step: 5, value: p.alpha0Deg, onCommit: commit, onChange: (v) => { obj.params.alpha0Deg = v; helpers.redraw(); } }));
      if (visibleIds.has('hasPeg')) {
        body.appendChild(ui.createToggleBtn(p.hasPeg ? '📌 Vướng đinh: Bật' : '📌 Vướng đinh: Tắt', p.hasPeg, () => { commit(); obj.params.hasPeg = !p.hasPeg; helpers.redraw(); helpers.rerenderPanel(); }));
      }
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚡ ENG04: Bảo toàn cơ năng (Bài 26)', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
