/**
 * THM05 — Đồ thị chuyển thể 5 giai đoạn (t–Q) & Bài toán Cân bằng nhiệt có đá tan (VL12 Bài 4–7)
 * Mode 1: Full 5-stage heating curve with draggable heat Q cursor (Water / Al / Cu / Pb) & live phase ratio bar.
 * Mode 2: Ice + Hot Water Thermal Equilibrium Solver (automatically detects all-melted vs partial-melt at 0°C!).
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

  const ID = 'thm05_phase_curve_balance';
  const SHAPE_ID = 'vl12_thm_05_phase_curve_balance';

  function validateParams(raw) {
    const p = {
      mode: 'heating_curve', // 'heating_curve' | 'ice_balance'
      substance: 'water',
      massKg: 0.2,
      qFrac: 0.42, // 0..1 of total 5-stage Q
      // Ice-water balance params
      mIce: 0.2, tIce: -10, mWater: 0.8, tWater: 40,
      ...(raw || {})
    };
    p.mode = p.mode === 'ice_balance' ? 'ice_balance' : 'heating_curve';
    if (!Solver.SUBSTANCES[p.substance]) p.substance = 'water';
    p.massKg = Core.clamp(p.massKg, 0.05, 2.0);
    p.qFrac = Core.clamp(p.qFrac, 0, 1);
    p.mIce = Core.clamp(p.mIce, 0.05, 2.0);
    p.tIce = Core.clamp(p.tIce, -30, 0);
    p.mWater = Core.clamp(p.mWater, 0.1, 3.0);
    p.tWater = Core.clamp(p.tWater, 5, 95);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 430;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 500, minH: 320,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: false, time: 0, tMax: 10, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { mode: obj.params ? obj.params.mode : 'heating_curve' }, true); }
  function step(obj, dt) {
    if (!obj.isRunning || obj.params.mode !== 'heating_curve') return false;
    obj.params.qFrac = Core.clamp(obj.params.qFrac + Math.min(0.05, dt) * (obj.playSpeed || 0.5) * 0.2, 0, 1);
    if (obj.params.qFrac >= 0.999) obj.isRunning = false;
    return true;
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 430;
    const sc = Math.min(w / 720, h / 430);
    const layers = obj.layers || {};

    if (p.mode === 'heating_curve') {
      const sub = Solver.SUBSTANCES[p.substance];
      const tStart = sub.tMelt - 30;
      const ref = Solver.evalHeatingCurve(p.substance, p.massKg, tStart, 0);
      const curQ = p.qFrac * ref.QTotal;
      const st = Solver.evalHeatingCurve(p.substance, p.massKg, tStart, curQ);

      Rend.drawFrame(ctx, w, h, `📈 THM05 — Đồ thị chuyển thể 5 giai đoạn (${sub.name})`, th, sc, `t = ${Core.fmtVi(st.T, 1)} °C`);

      const plotBox = { x: 18 * sc, y: 46 * sc, w: w - 36 * sc, h: h - 134 * sc };
      const plotPts = st.pts.map((pt) => ({ x: pt.q / 1000, y: pt.t }));
      const pl = Rend.drawPlot(ctx, plotBox, [{ points: plotPts, color: th.danger, lineWidth: 2.6 }], {
        theme: th, sc,
        title: `Đồ thị nhiệt độ t(°C) theo nhiệt lượng Q (kJ) — m = ${Core.fmtVi(p.massKg, 2)} kg`,
        xMin: 0, xMax: st.QTotal / 1000, yMin: tStart - 10, yMax: sub.tBoil + 55, xLabel: 'Q (kJ)',
        cursorX: curQ / 1000,
        dots: [
          { x: st.Q1 / 1000, y: sub.tMelt, color: th.primary, label: 'Nóng chảy' },
          { x: (st.Q1 + st.Q2 + st.Q3) / 1000, y: sub.tBoil, color: th.secondary, label: 'Sôi' },
          { x: curQ / 1000, y: st.T, color: th.accent, r: 5.5 }
        ]
      });
      const curPt = pl.toPx(curQ / 1000, st.T);
      Rend.drawDragHandle(ctx, curPt.x, curPt.y, 'Q', th.accent, th, sc * 0.85);
      obj._qPlot = pl; obj._hQ = { x: curPt.x, y: curPt.y };

      if (layers.showResults !== false) {
        Rend.drawReadout(ctx, 16 * sc, h - 68 * sc, w - 32 * sc, [
          { text: `Q = ${Core.fmtVi(curQ / 1000, 1)} kJ  |  Nhiệt độ t = ${Core.fmtVi(st.T, 1)} °C  |  ${st.phase}`, color: th.accent, bold: true },
          { text: `Q_nóng chảy = λm = ${Core.fmtVi(st.Q2 / 1000, 1)} kJ  |  Q_đun lỏng = mcΔt = ${Core.fmtVi(st.Q3 / 1000, 1)} kJ  |  Q_hóa hơi = Lm = ${Core.fmtVi(st.Q4 / 1000, 1)} kJ`, color: th.text }
        ], th, sc);
      }
    } else {
      // ICE + HOT WATER THERMAL BALANCE SOLVER
      const res = Solver.solveIceWaterBalance(p.mIce, p.tIce, p.mWater, p.tWater);
      Rend.drawFrame(ctx, w, h, '⚖️ THM05 — Giải bài toán Cân bằng nhiệt có Nước đá tan (Bài 4–7)', th, sc, `t_cb = ${Core.fmtVi(res.tEq, 2)} °C`);

      const bx = 24 * sc, by = 56 * sc, bw = w - 48 * sc, bh = h - 148 * sc;
      // 3-step visual equation: [Ice block] + [Hot water] => [Final mixture]
      const cardW = (bw - 64 * sc) / 3;
      const cards = [
        { x: bx, title: '🧊 NƯỚC ĐÁ BAN ĐẦU', col: th.primary, lines: [`m₁ = ${Core.fmtVi(p.mIce, 2)} kg`, `t₁ = ${p.tIce} °C`, `Q_lên 0°C = ${Core.fmtVi(res.QwarmIce / 1000, 1)} kJ`, `Q_tan hết = ${Core.fmtVi(res.QmeltAll / 1000, 1)} kJ`] },
        { x: bx + cardW + 32 * sc, title: '♨️ NƯỚC NÓNG BAN ĐẦU', col: th.danger, lines: [`m₂ = ${Core.fmtVi(p.mWater, 2)} kg`, `t₂ = ${p.tWater} °C`, `Q_tỏa về 0°C:`, `${Core.fmtVi(res.QcoolWater / 1000, 1)} kJ`] },
        { x: bx + (cardW + 32 * sc) * 2, title: '⚖️ TRẠNG THÁI CÂN BẰNG', col: th.tertiary, lines: [`t_cb = ${Core.fmtVi(res.tEq, 2)} °C`, `Đá còn lại: ${Core.fmtVi(res.mIceRemain * 1000, 1)} g`, `Nước lỏng: ${Core.fmtVi(res.mWaterFinal * 1000, 1)} g`, res.caseType === 'all_melted' ? '✅ Đá tan hết!' : '🧊 Tan một phần'] }
      ];
      ctx.save();
      cards.forEach((cd, idx) => {
        Rend.roundRectPath(ctx, cd.x, by + 20 * sc, cardW, bh - 40 * sc, 10 * sc);
        ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = cd.col; ctx.lineWidth = 1.8 * sc; ctx.stroke();
        ctx.fillStyle = cd.col; ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(cd.title, cd.x + cardW * 0.5, by + 32 * sc);
        ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(10.8 * sc)}px "Be Vietnam Pro", sans-serif`;
        cd.lines.forEach((ln, j) => ctx.fillText(ln, cd.x + cardW * 0.5, by + 68 * sc + j * 28 * sc));
        if (idx < 2) {
          ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(22 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.fillText(idx === 0 ? '+' : '⇒', cd.x + cardW + 16 * sc, by + bh * 0.45);
        }
      });
      ctx.restore();

      if (layers.showResults !== false) {
        Rend.drawReadout(ctx, 16 * sc, h - 68 * sc, w - 32 * sc, [
          { text: `Kết luận: ${res.desc}`, color: th.accent, bold: true },
          { text: `So sánh mốc 0°C: Q_tỏa(về 0°C) = ${Core.fmtVi(res.QcoolWater / 1000, 1)} kJ  so với  Q_thu(tan hết đá) = ${Core.fmtVi((res.QwarmIce + res.QmeltAll) / 1000, 1)} kJ`, color: th.text }
        ], th, sc);
      }
      obj._hQ = null;
    }
  }

  function getLocalHandles(obj) { return obj._hQ ? [{ role: 'q_cur', x: obj._hQ.x, y: obj._hQ.y }] : []; }
  function dragLocalHandle(obj, role, lx) {
    if (role !== 'q_cur' || !obj._qPlot) return false;
    const pl = obj._qPlot;
    obj.params.qFrac = Core.clamp((lx - pl.px0) / Math.max(1, pl.pw), 0, 1);
    return true;
  }

  const controlSchema = [
    { id: 'mode', label: 'Chế độ (Đồ thị 5 giai đoạn / Cân bằng đá–nước)', defaultBasic: true },
    { id: 'substance', label: 'Chất khảo sát (Nước / Al / Cu / Pb)', defaultBasic: true },
    { id: 'qFrac', label: 'Tiến độ cấp nhiệt Q', defaultBasic: true },
    { id: 'mIce', label: 'Khối lượng nước đá m₁ (kg)', defaultBasic: true },
    { id: 'tWater', label: 'Nhiệt độ nước nóng t₂ (°C)', defaultBasic: true },
    { id: 'mWater', label: 'Khối lượng nước nóng m₂ (kg)', defaultBasic: false },
    { id: 'tIce', label: 'Nhiệt độ đá ban đầu t₁ (°C)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('mode')) {
      body.appendChild(ui.createSelectChips('Dạng bài tập', [
        { key: 'heating_curve', label: '📈 Đồ thị 5 pha' },
        { key: 'ice_balance', label: '⚖️ Cân bằng đá–nước' }
      ], p.mode, (k) => { commit(); obj.params.mode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (p.mode === 'heating_curve') {
      if (visibleIds.has('substance')) {
        body.appendChild(ui.createSelectChips('Chọn chất', [
          { key: 'water', label: 'Nước' }, { key: 'aluminum', label: 'Nhôm' },
          { key: 'copper', label: 'Đồng' }, { key: 'lead', label: 'Chì' }
        ], p.substance, (k) => { commit(); obj.params.substance = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
      }
      if (visibleIds.has('qFrac')) {
        body.appendChild(ui.createTouchSlider({ label: 'Nhiệt lượng cấp Q', min: 0, max: 100, step: 1, value: Math.round(p.qFrac * 100), unit: '%', onCommit: commit, onChange: (v) => { obj.params.qFrac = v / 100; helpers.redraw(); } }));
      }
    } else {
      if (visibleIds.has('mIce')) body.appendChild(ui.createTouchSlider({ label: 'Khối lượng đá m₁', min: 0.05, max: 1.5, step: 0.05, value: p.mIce, unit: 'kg', onCommit: commit, onChange: (v) => { obj.params.mIce = v; helpers.redraw(); } }));
      if (visibleIds.has('tWater')) body.appendChild(ui.createTouchSlider({ label: 'Nhiệt độ nước nóng t₂', min: 10, max: 95, step: 5, value: p.tWater, unit: '°C', onCommit: commit, onChange: (v) => { obj.params.tWater = v; helpers.redraw(); } }));
      if (visibleIds.has('mWater')) body.appendChild(ui.createTouchSlider({ label: 'Khối lượng nước m₂', min: 0.1, max: 2.5, step: 0.1, value: p.mWater, unit: 'kg', onCommit: commit, onChange: (v) => { obj.params.mWater = v; helpers.redraw(); } }));
      if (visibleIds.has('tIce')) body.appendChild(ui.createTouchSlider({ label: 'Nhiệt độ đá t₁', min: -30, max: 0, step: 2, value: p.tIce, unit: '°C', onCommit: commit, onChange: (v) => { obj.params.tIce = v; helpers.redraw(); } }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '📈 THM05: Đồ thị 5 pha & Cân bằng nhiệt đá tan', minW: 500, minH: 320, allowRotate: false, validateParams, createDefaultState, reset, step, draw, getLocalHandles, dragLocalHandle, controlSchema, renderControls };
});
