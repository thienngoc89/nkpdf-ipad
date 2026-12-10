/**
 * MOM02 — Bài 29: Định luật bảo toàn động lượng (VL10 KNTT tr. 143–147)
 * D01: Va chạm mềm (2 vật dính vào nhau, bảo toàn động lượng, cơ năng giảm)
 * D02: Va chạm đàn hồi 1D (bảo toàn cả động lượng và động năng)
 * D03: Chuyển động bằng phản lực / Súng giật khi bắn (0 = m·v + M·V)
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

  const ID = 'mom02_conservation';
  const SHAPE_ID = 'vl10_mom_02';

  function validateParams(raw) {
    const p = {
      subMode: 'inelastic', m1: 2.0, v1: 5.0, m2: 3.0, v2: -1.0,
      mGun: 4.0, mBullet: 0.2, vBullet: 20.0,
      ...(raw || {})
    };
    if (!['inelastic', 'elastic', 'recoil'].includes(p.subMode)) p.subMode = 'inelastic';
    p.m1 = Core.clamp(p.m1, 1, 8);
    p.v1 = Core.clamp(p.v1, 1, 8);
    p.m2 = Core.clamp(p.m2, 1, 8);
    p.v2 = Core.clamp(p.v2, -6, 4);
    p.mGun = Core.clamp(p.mGun, 2, 10);
    p.mBullet = Core.clamp(p.mBullet, 0.1, 1.0);
    p.vBullet = Core.clamp(p.vBullet, 10, 40);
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

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'inelastic' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawCollision(ctx, w, h, sc, p, t, th) {
    const isEl = p.subMode === 'elastic';
    const x1_0 = -3.6, x2_0 = 1.6;
    const vRel = Math.max(0.5, p.v1 - p.v2);
    const tColl = (x2_0 - x1_0 - 1.0) / vRel; // gap of 1.0m for box widths

    let v1p, v2p;
    if (!isEl) {
      const vc = (p.m1 * p.v1 + p.m2 * p.v2) / (p.m1 + p.m2);
      v1p = vc; v2p = vc;
    } else {
      v1p = ((p.m1 - p.m2) * p.v1 + 2 * p.m2 * p.v2) / (p.m1 + p.m2);
      v2p = ((p.m2 - p.m1) * p.v2 + 2 * p.m1 * p.v1) / (p.m1 + p.m2);
    }

    let x1, x2, curV1, curV2;
    const collided = t >= tColl;
    if (!collided) {
      x1 = x1_0 + p.v1 * t;
      x2 = x2_0 + p.v2 * t;
      curV1 = p.v1; curV2 = p.v2;
    } else {
      const dtA = t - tColl;
      const x1c = x1_0 + p.v1 * tColl;
      const x2c = x2_0 + p.v2 * tColl;
      x1 = x1c + v1p * dtA;
      x2 = x2c + v2p * dtA;
      curV1 = v1p; curV2 = v2p;
    }

    const groundY = 262 * sc, centerX = 240 * sc, pxPerM = 34 * sc;
    const mapX = (xm) => centerX + xm * pxPerM;

    ctx.save();
    ctx.beginPath(); ctx.rect(20 * sc, 50 * sc, 420 * sc, 250 * sc); ctx.clip();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.0 * sc;
    ctx.beginPath(); ctx.moveTo(24 * sc, groundY); ctx.lineTo(436 * sc, groundY); ctx.stroke();

    const drawBox = (xm, m, v, col, lbl) => {
      const px = mapX(xm), bw = 34 * sc, bh = 26 * sc;
      Rend.roundRectPath(ctx, px - bw * 0.5, groundY - bh, bw, bh, 4 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.8 * sc; ctx.stroke();
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${m}kg`, px, groundY - bh * 0.5);
      if (Math.abs(v) > 0.05) {
        const vLen = Core.clamp(Math.abs(v) * 6, 14, 52) * sc * Math.sign(v);
        Rend.drawVectorArrow(ctx, px, groundY - bh - 12 * sc, px + vLen, groundY - bh - 12 * sc, { color: col, lineWidth: 2.2, sc });
      }
      ctx.fillStyle = col; ctx.fillText(`${lbl}: ${Core.fmtVi(v, 1)}m/s`, px, groundY - bh - 24 * sc);
    };

    drawBox(x1, p.m1, curV1, th.primary, 'v₁');
    drawBox(x2, p.m2, curV2, th.accent, 'v₂');
    ctx.restore();

    const pSys = p.m1 * p.v1 + p.m2 * p.v2;
    const W0 = 0.5 * p.m1 * p.v1 * p.v1 + 0.5 * p.m2 * p.v2 * p.v2;
    const W1 = 0.5 * p.m1 * v1p * v1p + 0.5 * p.m2 * v2p * v2p;

    Rend.drawReadout(ctx, 452 * sc, 48 * sc, w - 468 * sc, [
      { text: isEl ? 'Va chạm đàn hồi 1D' : 'Va chạm mềm (Dính nhau)', color: th.accent, bold: true },
      { text: `Trạng thái: ${collided ? 'SAU VA CHẠM' : 'TRƯỚC VA CHẠM'}`, color: collided ? th.tertiary : th.primary, bold: true },
      { text: `p_trước = ${Core.fmtVi(pSys, 2)} kg·m/s`, color: th.text },
      { text: `p_sau = ${Core.fmtVi(p.m1 * v1p + p.m2 * v2p, 2)} kg·m/s`, color: th.tertiary, bold: true },
      { text: `Sau VC: v₁'=${Core.fmtVi(v1p, 2)} | v₂'=${Core.fmtVi(v2p, 2)} m/s`, color: th.accent },
      { text: `Động năng: ${Core.fmtVi(W0, 1)} J → ${Core.fmtVi(W1, 1)} J`, color: isEl ? th.tertiary : th.danger }
    ], th, sc);

    return [
      { text: 'Định luật bảo toàn động lượng (hệ kín): m₁v⃗₁ + m₂v⃗₂ = m₁v⃗₁\' + m₂v⃗₂\'', color: th.accent, bold: true },
      { text: isEl ? 'Va chạm đàn hồi: Bảo toàn cả ĐỘNG LƯỢNG và ĐỘNG NĂNG (ΔWđ = 0).' : 'Va chạm mềm: 2 vật dính vào nhau (v₁\' = v₂\' = v), động lượng bảo toàn nhưng động năng giảm (tỏa nhiệt)!', color: th.text }
    ];
  }

  function drawRecoil(ctx, w, h, sc, p, t, th) {
    const vRecoil = -(p.mBullet * p.vBullet) / p.mGun; // m·v + M·V = 0
    const tFire = 0.7;
    const fired = t >= tFire;
    const dtA = Math.max(0, t - tFire);
    const centerX = 220 * sc, groundY = 260 * sc;
    const xGun = centerX + (fired ? vRecoil * dtA * 22 * sc : 0);
    const xBul = centerX + 28 * sc + (fired ? p.vBullet * dtA * 9 * sc : 0);

    ctx.save();
    ctx.beginPath(); ctx.rect(20 * sc, 50 * sc, 420 * sc, 250 * sc); ctx.clip();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.0 * sc;
    ctx.beginPath(); ctx.moveTo(24 * sc, groundY); ctx.lineTo(436 * sc, groundY); ctx.stroke();

    // Cannon / launcher
    Rend.roundRectPath(ctx, xGun - 34 * sc, groundY - 28 * sc, 62 * sc, 24 * sc, 5 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.primary; ctx.lineWidth = 2.0 * sc; ctx.stroke();
    ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`M=${p.mGun}kg`, xGun - 3 * sc, groundY - 16 * sc);

    // Bullet
    ctx.fillStyle = th.danger;
    ctx.beginPath(); ctx.arc(xBul, groundY - 16 * sc, 6.5 * sc, 0, Core.TWO_PI); ctx.fill();

    if (fired) {
      Rend.drawVectorArrow(ctx, xGun - 34 * sc, groundY - 40 * sc, xGun - 74 * sc, groundY - 40 * sc, { color: th.primary, lineWidth: 2.2, sc });
      Rend.drawVectorArrow(ctx, xBul + 8 * sc, groundY - 30 * sc, xBul + 56 * sc, groundY - 30 * sc, { color: th.danger, lineWidth: 2.2, sc });
      ctx.fillStyle = th.primary; ctx.fillText(`V=${Core.fmtVi(vRecoil, 2)} m/s`, xGun - 54 * sc, groundY - 52 * sc);
      ctx.fillStyle = th.danger; ctx.fillText(`v=${p.vBullet} m/s`, xBul + 32 * sc, groundY - 42 * sc);
    }
    ctx.restore();

    Rend.drawReadout(ctx, 452 * sc, 48 * sc, w - 468 * sc, [
      { text: 'Chuyển động phản lực (Súng giật)', color: th.accent, bold: true },
      { text: `Ban đầu đứng yên: p_trước = 0`, color: th.text },
      { text: `Đạn: m=${p.mBullet} kg, v=+${p.vBullet} m/s`, color: th.danger },
      { text: `⇒ p_đạn = +${Core.fmtVi(p.mBullet * p.vBullet, 2)} kg·m/s`, color: th.danger },
      { text: `Súng (M=${p.mGun} kg): V = −mv/M`, color: th.primary },
      { text: `⇒ V = ${Core.fmtVi(vRecoil, 2)} m/s (giật lùi)`, color: th.primary, bold: true }
    ], th, sc);

    return [
      { text: 'Nguyên tắc chuyển động bằng phản lực: 0 = m·v⃗ + M·V⃗ ⇒ V⃗ = −(m/M)·v⃗ (giật ngược chiều).', color: th.accent, bold: true },
      { text: 'Ứng dụng trong súng đại bác, tên lửa vũ trụ, mực và sứa bơi trong nước!', color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    Rend.drawFrame(ctx, w, h, '🎯 MOM02 — Định luật bảo toàn động lượng (Bài 29)', th, sc, p.subMode === 'recoil' ? 'Phản lực' : (p.subMode === 'elastic' ? 'Đàn hồi' : 'Va chạm mềm'));
    const lines = p.subMode === 'recoil' ? drawRecoil(ctx, w, h, sc, p, t, th) : drawCollision(ctx, w, h, sc, p, t, th);
    if (layers.showResults !== false) Rend.drawReadout(ctx, 16 * sc, h - 72 * sc, w - 32 * sc, lines, th, sc);
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ mô phỏng', defaultBasic: true },
    { id: 'm1', label: 'm1 (kg)', defaultBasic: true },
    { id: 'v1', label: 'v1 (m/s)', defaultBasic: true },
    { id: 'm2', label: 'm2 (kg)', defaultBasic: true },
    { id: 'v2', label: 'v2 (m/s)', defaultBasic: true },
    { id: 'mGun', label: 'M súng (kg)', defaultBasic: true },
    { id: 'vBullet', label: 'v đạn (m/s)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 29', [
        { key: 'inelastic', label: 'D01 Va chạm mềm' },
        { key: 'elastic', label: 'D02 Va chạm đàn hồi' },
        { key: 'recoil', label: 'D03 Súng giật / Phản lực' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; Core.resetTime(obj); helpers.redraw(); helpers.rerenderPanel(); }, 3));
    }
    if (p.subMode === 'recoil') {
      if (visibleIds.has('mGun')) body.appendChild(ui.createTouchSlider({ label: 'M súng (kg)', min: 2, max: 10, step: 1, value: p.mGun, onCommit: commit, onChange: (v) => { obj.params.mGun = v; helpers.redraw(); } }));
      if (visibleIds.has('vBullet')) body.appendChild(ui.createTouchSlider({ label: 'v đạn (m/s)', min: 10, max: 40, step: 5, value: p.vBullet, onCommit: commit, onChange: (v) => { obj.params.vBullet = v; helpers.redraw(); } }));
    } else {
      if (visibleIds.has('m1')) body.appendChild(ui.createTouchSlider({ label: 'm₁ (kg)', min: 1, max: 8, step: 1, value: p.m1, onCommit: commit, onChange: (v) => { obj.params.m1 = v; helpers.redraw(); } }));
      if (visibleIds.has('v1')) body.appendChild(ui.createTouchSlider({ label: 'v₁ (m/s)', min: 1, max: 8, step: 1, value: p.v1, onCommit: commit, onChange: (v) => { obj.params.v1 = v; helpers.redraw(); } }));
      if (visibleIds.has('m2')) body.appendChild(ui.createTouchSlider({ label: 'm₂ (kg)', min: 1, max: 8, step: 1, value: p.m2, onCommit: commit, onChange: (v) => { obj.params.m2 = v; helpers.redraw(); } }));
      if (visibleIds.has('v2')) body.appendChild(ui.createTouchSlider({ label: 'v₂ (m/s)', min: -6, max: 4, step: 1, value: p.v2, onCommit: commit, onChange: (v) => { obj.params.v2 = v; helpers.redraw(); } }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🎯 MOM02: Bảo toàn động lượng (Bài 29)', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
