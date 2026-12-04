/**
 * MAG07 — Điện từ trường Maxwell & Sự lan truyền Sóng điện từ (E ⊥ B ⊥ v) (VL12 Bài 19)
 * Two switchable modes:
 *  1. Mô hình Sóng điện từ lan truyền 3D góc nghiêng: E dao động thẳng đứng, B nằm ngang vuông góc,
 *     đồng pha nhau, tạo tam diện thuận (E, B, v), truyền trong chân không với tốc độ c = 3·10⁸ m/s!
 *  2. Hai luận điểm điện từ trường Maxwell: B biến thiên → E xoáy khép kín; E biến thiên trong tụ → B xoáy khép kín!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Rend, Ser) {
  'use strict';

  const ID = 'mag07_em_field_maxwell';
  const SHAPE_ID = 'vl12_mag_07_em_field_maxwell';

  function validateParams(raw) {
    const p = { viewMode: 'wave', freqMHz: 100, showVectors: true, ...(raw || {}) };
    p.viewMode = p.viewMode === 'maxwell' ? 'maxwell' : 'wave';
    p.freqMHz = Core.clamp(p.freqMHz, 10, 300);
    p.showVectors = p.showVectors !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 6, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { viewMode: obj.params ? obj.params.viewMode : 'wave' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawWaveMode(ctx, w, h, sc, p, t, th) {
    const x0 = 64 * sc, x1 = w - 42 * sc, cy = h * 0.44;
    const len = x1 - x0;
    const lambdaPx = len / (1.4 + (p.freqMHz - 10) / 160);
    const ampE = 78 * sc, ampB = 56 * sc;
    const slantX = -0.52, slantY = 0.46; // Isometric tilt for horizontal B plane!

    ctx.save();
    // 3D triad axes at origin (E up, B slanted-out, v right)
    Rend.drawVectorArrow(ctx, x0, cy, x1 + 14 * sc, cy, { color: th.accent, sc, label: 'v (c = 3·10⁸ m/s)', labelDx: -42, labelDy: -14, halo: th.halo });
    Rend.drawVectorArrow(ctx, x0, cy + 40 * sc, x0, cy - ampE - 24 * sc, { color: th.danger, sc, label: 'E', labelDx: -14, halo: th.halo });
    Rend.drawVectorArrow(ctx, x0 - slantX * 30 * sc, cy - slantY * 30 * sc, x0 + slantX * (ampB + 26 * sc), cy + slantY * (ampB + 26 * sc), { color: th.primary, sc, label: 'B', labelDx: -14, labelDy: 12, halo: th.halo });

    const phaseOff = t * 4.5;
    // Draw vertical E vector ribs & envelope
    const N = 48;
    ctx.strokeStyle = th.danger; ctx.lineWidth = 1.2 * sc;
    if (p.showVectors) {
      for (let i = 0; i <= N; i += 2) {
        const px = x0 + (i / N) * len;
        const val = Math.sin(Core.TWO_PI * (px - x0) / lambdaPx - phaseOff);
        ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px, cy - val * ampE); ctx.stroke();
      }
    }
    ctx.strokeStyle = th.danger; ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const px = x0 + (i / 140) * len;
      const val = Math.sin(Core.TWO_PI * (px - x0) / lambdaPx - phaseOff);
      if (i === 0) ctx.moveTo(px, cy - val * ampE); else ctx.lineTo(px, cy - val * ampE);
    }
    ctx.stroke();

    // Draw slanted horizontal B vector ribs & envelope (IN PHASE with E!)
    ctx.strokeStyle = th.primary; ctx.lineWidth = 1.2 * sc;
    if (p.showVectors) {
      for (let i = 0; i <= N; i += 2) {
        const px = x0 + (i / N) * len;
        const val = Math.sin(Core.TWO_PI * (px - x0) / lambdaPx - phaseOff);
        ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px + slantX * val * ampB, cy + slantY * val * ampB); ctx.stroke();
      }
    }
    ctx.strokeStyle = th.primary; ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const px = x0 + (i / 140) * len;
      const val = Math.sin(Core.TWO_PI * (px - x0) / lambdaPx - phaseOff);
      const bx = px + slantX * val * ampB, by = cy + slantY * val * ampB;
      if (i === 0) ctx.moveTo(bx, by); else ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawMaxwellMode(ctx, w, h, sc, t, th) {
    const gap = 14 * sc;
    const bw = (w - 32 * sc - gap) * 0.5, bh = h - 134 * sc, by = 46 * sc;
    const pulse = Math.sin(t * 4);

    // Panel 1: Changing B creates closed vortex E
    const drawCard = (bx, title, sub, isBtoE) => {
      ctx.save();
      Rend.roundRectPath(ctx, bx, by, bw, bh, 9 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.3 * sc; ctx.stroke();
      ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText(title, bx + bw * 0.5, by + 18 * sc);

      const cx = bx + bw * 0.5, cy = by + bh * 0.50;
      // Central changing field arrow (vertical)
      const arrowLen = (26 + 34 * Math.abs(pulse)) * sc;
      const dir = pulse >= 0 ? -1 : 1;
      Rend.drawVectorArrow(ctx, cx, cy - dir * arrowLen * 0.6, cx, cy + dir * arrowLen * 0.6, {
        color: isBtoE ? th.primary : th.danger, sc, lineWidth: 3.0,
        label: isBtoE ? 'B biến thiên' : 'E biến thiên (trong tụ)', labelDx: 56, halo: th.halo
      });
      // Closed vortex loops around central changing field!
      [48, 82].forEach((rx) => {
        ctx.strokeStyle = isBtoE ? th.danger : th.primary; ctx.lineWidth = 2.2 * sc;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx * sc, rx * 0.34 * sc, 0, 0, Core.TWO_PI); ctx.stroke();
      });
      ctx.fillStyle = isBtoE ? th.danger : th.primary;
      ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(isBtoE ? 'E_xoáy (Đường sức KHÉP KÍN)' : 'B_xoáy (Đường sức KHÉP KÍN)', cx, cy + 48 * sc);

      ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(sub, cx, by + bh - 12 * sc, bw - 16 * sc);
      ctx.restore();
    };

    drawCard(16 * sc, 'Luận điểm 1: Từ trường biến thiên → Điện trường xoáy', 'ΔB/Δt ≠ 0 sinh ra E có đường sức khép kín', true);
    drawCard(16 * sc + bw + gap, 'Luận điểm 2: Điện trường biến thiên → Từ trường xoáy', 'ΔE/Δt ≠ 0 (giữa hai bản tụ) sinh ra B khép kín', false);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};
    const lambdaM = 300 / p.freqMHz; // c / f with c = 3e8 m/s and f in MHz -> λ = 300 / f_MHz (m)!

    Rend.drawFrame(ctx, w, h, p.viewMode === 'wave' ? '📡 MAG07 — Sóng điện từ (E ⊥ B ⊥ v · Bài 19)' : '🌀 MAG07 — Hai luận điểm Điện từ trường Maxwell (Bài 19)', th, sc, `λ = ${Core.fmtVi(lambdaM, 2)} m`);

    if (p.viewMode === 'wave') drawWaveMode(ctx, w, h, sc, p, t, th);
    else drawMaxwellMode(ctx, w, h, sc, t, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, [
        { text: `Sóng điện từ là SÓNG NGANG:  E ⊥ B ⊥ v  (tạo tam diện thuận) — Dao động của E và B luôn CÙNG PHA nhau!`, color: th.accent, bold: true },
        { text: `Bước sóng chân không:  λ = c / f = 3·10⁸ / (${Core.fmtVi(p.freqMHz, 0)}·10⁶) = ${Core.fmtVi(lambdaM, 2)} m  —  Truyền được trong cả CHÂN KHÔNG!`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'viewMode', label: 'Chế độ (Sóng điện từ 3D / Thuyết Maxwell)', defaultBasic: true },
    { id: 'freqMHz', label: 'Tần số sóng điện từ f (MHz)', defaultBasic: true },
    { id: 'showVectors', label: 'Hiện lược vectơ E, B dọc trục truyền', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('viewMode')) {
      body.appendChild(ui.createSelectChips('Chế độ mô phỏng', [
        { key: 'wave', label: '📡 Sóng E ⊥ B ⊥ v' },
        { key: 'maxwell', label: '🌀 2 Luận điểm Maxwell' }
      ], p.viewMode, (k) => { commit(); obj.params.viewMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('freqMHz')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tần số f', min: 10, max: 300, step: 10, value: p.freqMHz, unit: 'MHz',
        onCommit: commit, onChange: (v) => { obj.params.freqMHz = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('showVectors') && p.viewMode === 'wave') {
      body.appendChild(ui.createToggleBtn(p.showVectors ? '↗ Lược vectơ E, B: BẬT' : '↗ Lược vectơ E, B: TẮT', p.showVectors, () => {
        commit(); obj.params.showVectors = !obj.params.showVectors; helpers.redraw(); helpers.rerenderPanel();
      }, '#0284C7'));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '📡 MAG07: Điện từ trường Maxwell & Sóng điện từ', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
