/**
 * THM02 — Nội năng, Định luật I Nhiệt động lực học (ΔU = A + Q) & Thí nghiệm Joule (VL12 Bài 2)
 * Mode 1: Interactive Sign Convention Box (Hình 2.4 SGK) with live A, Q arrows & ΔU energy meter.
 * Mode 2: Joule Paddle-Wheel Experiment (Hình 2.5 SGK) converting falling weight work A = n·m·g·h to water Δt!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12ThermalSolver) || (typeof require === 'function' ? require('../thermal_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Solver, Rend, Ser) {
  'use strict';

  const ID = 'thm02_first_law_joule';
  const SHAPE_ID = 'vl12_thm_02_first_law_joule';

  function validateParams(raw) {
    const p = { mode: 'first_law', Q: 300, A: -120, mWeight: 10, dropH: 2.0, drops: 20, mWater: 0.5, ...(raw || {}) };
    p.mode = p.mode === 'joule' ? 'joule' : 'first_law';
    p.Q = Core.clamp(p.Q, -500, 500);
    p.A = Core.clamp(p.A, -500, 500);
    p.mWeight = Core.clamp(p.mWeight, 2, 30);
    p.dropH = Core.clamp(p.dropH, 0.5, 4.0);
    p.drops = Math.round(Core.clamp(p.drops, 1, 50));
    p.mWater = Core.clamp(p.mWater, 0.1, 2.0);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 700, h = 420;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 500, minH: 320,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: true, time: 0, tMax: 4, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { mode: obj.params ? obj.params.mode : 'first_law' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 700, h = obj.h || 420;
    const sc = Math.min(w / 700, h / 420);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const title = p.mode === 'joule'
      ? '⚙️ THM02 — Thí nghiệm Joule: Thực hiện công làm tăng nội năng (H.2.5)'
      : '🔥 THM02 — Định luật I Nhiệt động lực học: ΔU = A + Q (H.2.4)';
    Rend.drawFrame(ctx, w, h, title, th, sc, p.mode === 'joule' ? 'Công → Nội năng' : 'Quy ước dấu SGK');

    if (p.mode === 'first_law') {
      const fl = Solver.evalFirstLaw(p.A, p.Q);
      const sysCx = w * 0.36, sysCy = 186 * sc, rx = 86 * sc, ry = 54 * sc;

      ctx.save();
      // System oval (Vật / Khối khí)
      ctx.fillStyle = th.panelBg;
      ctx.beginPath(); ctx.ellipse(sysCx, sysCy, rx, ry, 0, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = fl.dU >= 0 ? th.danger : th.primary;
      ctx.lineWidth = 2.6 * sc; ctx.stroke();
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(13 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('HỆ (VẬT / KHÍ)', sysCx, sysCy - 10 * sc);
      ctx.fillStyle = fl.dU >= 0 ? th.accent : th.primary;
      ctx.font = `800 ${Math.round(12.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(`ΔU = ${fl.dU >= 0 ? '+' : ''}${Math.round(fl.dU)} J`, sysCx, sysCy + 14 * sc);

      // Q arrow (top-left into/out of system)
      if (Math.abs(p.Q) > 1) {
        const qIn = p.Q > 0;
        const xOut = sysCx - rx - 76 * sc, yOut = sysCy - 56 * sc;
        const xIn = sysCx - rx * 0.72, yIn = sysCy - ry * 0.62;
        Rend.drawVectorArrow(ctx, qIn ? xOut : xIn, qIn ? yOut : yIn, qIn ? xIn : xOut, qIn ? yIn : yOut, {
          color: qIn ? th.danger : th.primary, lineWidth: 3.0, sc,
          label: `Q = ${p.Q > 0 ? '+' : ''}${Math.round(p.Q)} J`, labelAtMid: true, labelDy: -16, halo: th.halo
        });
      }
      // A arrow (bottom-left into/out of system)
      if (Math.abs(p.A) > 1) {
        const aIn = p.A > 0;
        const xOut = sysCx - rx - 76 * sc, yOut = sysCy + 56 * sc;
        const xIn = sysCx - rx * 0.72, yIn = sysCy + ry * 0.62;
        Rend.drawVectorArrow(ctx, aIn ? xOut : xIn, aIn ? yOut : yIn, aIn ? xIn : xOut, aIn ? yIn : yOut, {
          color: aIn ? th.tertiary : th.secondary, lineWidth: 3.0, sc,
          label: `A = ${p.A > 0 ? '+' : ''}${Math.round(p.A)} J`, labelAtMid: true, labelDy: 16, halo: th.halo
        });
      }

      // Right bar chart comparing Q, A, ΔU
      const barBox = { x: w * 0.62, y: 54 * sc, w: w * 0.34, h: h - 144 * sc };
      Rend.roundRectPath(ctx, barBox.x, barBox.y, barBox.w, barBox.h, 8 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();
      const midY = barBox.y + barBox.h * 0.54;
      ctx.strokeStyle = th.axis; ctx.lineWidth = 1.2 * sc;
      ctx.beginPath(); ctx.moveTo(barBox.x + 12 * sc, midY); ctx.lineTo(barBox.x + barBox.w - 12 * sc, midY); ctx.stroke();
      const maxVal = 650, maxH = barBox.h * 0.38;
      [
        { lbl: 'Q', val: p.Q, col: p.Q >= 0 ? th.danger : th.primary },
        { lbl: 'A', val: p.A, col: p.A >= 0 ? th.tertiary : th.secondary },
        { lbl: 'ΔU = A+Q', val: fl.dU, col: th.accent }
      ].forEach((b, i) => {
        const cx = barBox.x + (i + 0.5) * (barBox.w / 3);
        const bh = (Core.clamp(b.val, -maxVal, maxVal) / maxVal) * maxH;
        ctx.fillStyle = b.col;
        ctx.fillRect(cx - 18 * sc, bh >= 0 ? midY - bh : midY, 36 * sc, Math.abs(bh));
        ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = bh >= 0 ? 'bottom' : 'top';
        ctx.fillText(`${b.val > 0 ? '+' : ''}${Math.round(b.val)}`, cx, midY - bh + (bh >= 0 ? -3 : 3) * sc);
        ctx.fillStyle = th.muted; ctx.textBaseline = 'bottom';
        ctx.fillText(b.lbl, cx, barBox.y + barBox.h - 6 * sc);
      });
      ctx.restore();

      if (layers.showResults !== false) {
        Rend.drawReadout(ctx, 16 * sc, h - 68 * sc, w - 32 * sc, [
          { text: `ΔU = A + Q = (${p.A}) + (${p.Q}) = ${fl.dU > 0 ? '+' : ''}${Math.round(fl.dU)} J  ⇒  ${fl.uLabel}`, color: th.accent, bold: true },
          { text: `Nhiệt lượng: ${fl.qLabel}  |  Công cơ học: ${fl.aLabel}`, color: th.text },
          { text: `Quy ước SGK VL12 KNTT: Q > 0 nhận nhiệt, Q < 0 tỏa nhiệt; A > 0 nhận công, A < 0 thực hiện công.`, color: th.tertiary }
        ], th, sc);
      }
    } else {
      // JOULE PADDLE-WHEEL EXPERIMENT (Hình 2.5 SGK)
      const jr = Solver.evalJouleExp(p.mWeight, p.dropH, p.mWater, p.drops);
      const frac = obj.isRunning ? ((t % 4) / 4) : 0.65;
      const vatX = 110 * sc, vatY = 128 * sc, vatW = 160 * sc, vatH = 152 * sc;

      ctx.save();
      // Insulated vessel + water
      ctx.fillStyle = th.isLight ? 'rgba(56,189,248,0.28)' : 'rgba(56,189,248,0.22)';
      ctx.fillRect(vatX + 4 * sc, vatY + 34 * sc, vatW - 8 * sc, vatH - 38 * sc);
      ctx.strokeStyle = th.axis; ctx.lineWidth = 2.4 * sc;
      ctx.strokeRect(vatX, vatY, vatW, vatH);

      // Rotating central shaft & paddles
      const shX = vatX + vatW * 0.5;
      ctx.strokeStyle = th.muted; ctx.lineWidth = 4 * sc;
      ctx.beginPath(); ctx.moveTo(shX, vatY - 36 * sc); ctx.lineTo(shX, vatY + vatH - 18 * sc); ctx.stroke();
      const ang = frac * Core.TWO_PI * 4;
      const bladeW = 48 * sc * Math.abs(Math.cos(ang));
      ctx.fillStyle = th.secondary;
      [vatY + 70 * sc, vatY + 114 * sc].forEach((py) => {
        ctx.fillRect(shX - bladeW, py - 7 * sc, bladeW * 2, 14 * sc);
      });

      // Thermometer dipped into vessel
      const thX = vatX + vatW - 24 * sc;
      ctx.strokeStyle = th.danger; ctx.lineWidth = 3 * sc;
      ctx.beginPath(); ctx.moveTo(thX, vatY - 26 * sc); ctx.lineTo(thX, vatY + 86 * sc); ctx.stroke();
      ctx.fillStyle = th.danger; ctx.beginPath(); ctx.arc(thX, vatY + 88 * sc, 5 * sc, 0, Core.TWO_PI); ctx.fill();

      // Pulley & falling weight m
      const pulX = vatX + vatW + 140 * sc, pulY = vatY - 26 * sc;
      ctx.strokeStyle = th.accent; ctx.lineWidth = 2 * sc;
      ctx.beginPath(); ctx.moveTo(shX, pulY); ctx.lineTo(pulX, pulY); ctx.stroke();
      ctx.beginPath(); ctx.arc(pulX, pulY, 14 * sc, 0, Core.TWO_PI); ctx.stroke();
      const wy = pulY + 28 * sc + frac * 140 * sc;
      ctx.beginPath(); ctx.moveTo(pulX + 14 * sc, pulY); ctx.lineTo(pulX + 14 * sc, wy); ctx.stroke();
      Rend.roundRectPath(ctx, pulX - 6 * sc, wy, 40 * sc, 34 * sc, 5 * sc);
      ctx.fillStyle = th.accent; ctx.fill(); ctx.strokeStyle = th.text; ctx.stroke();
      ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${p.mWeight}kg`, pulX + 14 * sc, wy + 17 * sc);

      // Right live gauge readout
      const tWater = 25.0 + jr.deltaT * frac;
      Rend.drawReadout(ctx, pulX + 64 * sc, 66 * sc, w - (pulX + 82 * sc), [
        { text: 'NHIỆT KẾ NƯỚC', color: th.danger, bold: true },
        { text: `t = ${Core.fmtVi(tWater, 2)} °C`, color: th.accent, bold: true },
        { text: `Δt tổng = +${Core.fmtVi(jr.deltaT, 2)} °C`, color: th.tertiary },
        { text: `Công A = n·mgh`, color: th.muted },
        { text: `= ${Core.fmtVi(jr.workJ, 0)} J`, color: th.text }
      ], th, sc);
      ctx.restore();

      if (layers.showResults !== false) {
        Rend.drawReadout(ctx, 16 * sc, h - 66 * sc, w - 32 * sc, [
          { text: `Thí nghiệm Joule (1845): Quả nặng m = ${p.mWeight} kg rơi h = ${Core.fmtVi(p.dropH, 1)} m (${p.drops} lần) ⇒ A = ${Core.fmtVi(jr.workJ, 0)} J`, color: th.accent, bold: true },
          { text: `Không truyền nhiệt (Q = 0) nhưng nội năng nước tăng ΔU = A ⇒ Nước (${Core.fmtVi(p.mWater, 2)} kg) nóng thêm Δt = A/(m_n·c) = +${Core.fmtVi(jr.deltaT, 2)} °C`, color: th.text }
        ], th, sc);
      }
    }
  }

  const controlSchema = [
    { id: 'mode', label: 'Chế độ (Quy ước ΔU=A+Q / Thí nghiệm Joule)', defaultBasic: true },
    { id: 'Q', label: 'Nhiệt lượng Q (J)', defaultBasic: true },
    { id: 'A', label: 'Công cơ học A (J)', defaultBasic: true },
    { id: 'presets', label: '4 Trường hợp SGK (H.2.4)', defaultBasic: true },
    { id: 'mWeight', label: 'Khối lượng quả nặng Joule (kg)', defaultBasic: false },
    { id: 'drops', label: 'Số lần thả rơi Joule', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('mode')) {
      body.appendChild(ui.createSelectChips('Mô hình Bài 2', [
        { key: 'first_law', label: '🔥 Quy ước ΔU=A+Q' },
        { key: 'joule', label: '⚙️ TN Joule (H.2.5)' }
      ], p.mode, (k) => { commit(); obj.params.mode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (p.mode === 'first_law') {
      if (visibleIds.has('Q')) {
        body.appendChild(ui.createTouchSlider({ label: 'Nhiệt lượng Q', min: -500, max: 500, step: 20, value: p.Q, unit: 'J', onCommit: commit, onChange: (v) => { obj.params.Q = v; helpers.redraw(); } }));
      }
      if (visibleIds.has('A')) {
        body.appendChild(ui.createTouchSlider({ label: 'Công A', min: -500, max: 500, step: 20, value: p.A, unit: 'J', onCommit: commit, onChange: (v) => { obj.params.A = v; helpers.redraw(); } }));
      }
      if (visibleIds.has('presets')) {
        body.appendChild(ui.createSelectChips('4 tình huống SGK', [
          { key: '1', label: 'Nhận Q, sinh A' },
          { key: '2', label: 'Nhận Q, nhận A' },
          { key: '3', label: 'Đoạn nhiệt nén' },
          { key: '4', label: 'Tỏa Q, sinh A' }
        ], '', (k) => {
          commit();
          const m = { '1': [300, -120], '2': [200, 150], '3': [0, 260], '4': [-220, -100] }[k];
          if (m) { obj.params.Q = m[0]; obj.params.A = m[1]; helpers.redraw(); helpers.rerenderPanel(); }
        }, 2));
      }
    } else {
      if (visibleIds.has('mWeight') || visibleIds.has('Q')) {
        body.appendChild(ui.createTouchSlider({ label: 'Quả nặng m', min: 2, max: 25, step: 1, value: p.mWeight, unit: 'kg', onCommit: commit, onChange: (v) => { obj.params.mWeight = v; helpers.redraw(); } }));
      }
      if (visibleIds.has('drops') || visibleIds.has('A')) {
        body.appendChild(ui.createTouchSlider({ label: 'Số lần thả n', min: 5, max: 40, step: 5, value: p.drops, onCommit: commit, onChange: (v) => { obj.params.drops = v; helpers.redraw(); } }));
      }
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🔥 THM02: Định luật I NĐLH & TN Joule', minW: 500, minH: 320, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
