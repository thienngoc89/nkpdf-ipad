/**
 * GAS02 — Định luật Boyle (Đẳng nhiệt pV = const) — SGK Vật lí 12 Bài 9 (H.9.4)
 * Interactive draggable piston syringe + Bourdon pressure gauge + live switchable p–V (multi-isotherms T1 < T2 < T3)
 * and linear p–(1/V) graph proving p ∝ 1/V!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12GasSolver) || (typeof require === 'function' ? require('../gas_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Gas, Rend, Ser) {
  'use strict';

  const ID = 'gas02_boyle_isotherm';
  const SHAPE_ID = 'vl12_gas_02_boyle_isotherm';

  function validateParams(raw) {
    const p = { volL: 4.0, tempK: 300, nMol: 0.2, graphType: 'pV', compareIsotherms: true, ...(raw || {}) };
    p.volL = Core.clamp(p.volL, 1.0, 9.0);
    p.tempK = Core.clamp(p.tempK, 200, 650);
    p.nMol = Core.clamp(p.nMol, 0.08, 0.6);
    p.graphType = p.graphType === 'pInvV' ? 'pInvV' : 'pV';
    p.compareIsotherms = p.compareIsotherms !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 520, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: true, time: 0, tMax: 6, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, {}, true); Core.resetTime(obj); }
  function step(obj, dt) {
    const adv = Core.stepTime(obj, dt);
    if (adv && obj.isRunning) {
      const p = Core.syncParamsInPlace(obj, validateParams);
      p.volL = Number((5.0 - 3.6 * Math.sin(Core.TWO_PI * obj.time / (obj.tMax || 6))).toFixed(2));
    }
    return adv;
  }

  function getPistonGeo(obj) {
    const w = obj.w || 720, h = obj.h || 440;
    const sc = Math.min(w / 720, h / 440);
    const cylX = 36 * sc, cylY = 136 * sc, cylW = 92 * sc, cylH = 200 * sc;
    return { sc, cylX, cylY, cylW, cylH };
  }

  function getInteractiveHandles(obj) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const g = getPistonGeo(obj);
    const frac = (p.volL - 1.0) / 8.0; // 0 (bottom small V) .. 1 (top large V)
    const py = g.cylY + g.cylH - (0.14 + 0.80 * frac) * g.cylH;
    return [{ id: 'piston', x: g.cylX + g.cylW * 0.5, y: py - 18 * g.sc, r: 16 * g.sc }];
  }

  function onHandleDrag(obj, hid, lx, ly) {
    if (hid !== 'piston') return false;
    const g = getPistonGeo(obj);
    const frac = Core.clamp(((g.cylY + g.cylH - (ly + 18 * g.sc)) / g.cylH - 0.14) / 0.80, 0, 1);
    obj.params.volL = Number((1.0 + frac * 8.0).toFixed(2));
    return true;
  }

  function drawGauge(ctx, cx, cy, r, pBar, th, sc) {
    ctx.save();
    ctx.fillStyle = th.panelBg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 2 * sc; ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const ang = Math.PI * 0.75 + (i / 8) * (Math.PI * 1.5);
      ctx.strokeStyle = i >= 6 ? th.danger : th.muted; ctx.lineWidth = (i % 2 === 0 ? 1.8 : 1.0) * sc;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.72 * Math.cos(ang), cy + r * 0.72 * Math.sin(ang));
      ctx.lineTo(cx + r * 0.90 * Math.cos(ang), cy + r * 0.90 * Math.sin(ang));
      ctx.stroke();
    }
    const norm = Core.clamp(pBar / 8.0, 0, 1);
    const nAng = Math.PI * 0.75 + norm * Math.PI * 1.5;
    ctx.strokeStyle = th.danger; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.74 * Math.cos(nAng), cy + r * 0.74 * Math.sin(nAng)); ctx.stroke();
    ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(cx, cy, 3.5 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9.2 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Core.fmtVi(pBar, 2)}`, cx, cy + r * 0.48);
    ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(7.6 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText('×10⁵ Pa', cx, cy + r * 0.73);
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 440;
    const g = getPistonGeo(obj); const sc = g.sc;
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};
    const cur = Gas.evalBoyle(p.volL, p.tempK, p.nMol);

    Rend.drawFrame(ctx, w, h, '📉 GAS02 — Định luật Boyle (Quá trình đẳng nhiệt pV = const · Bài 9)', th, sc, `T = ${Core.fmtVi(p.tempK, 0)} K`);

    // Left: Syringe cylinder + Bourdon gauge (SGK H.9.4)
    const { cylX, cylY, cylW, cylH } = g;
    const frac = (p.volL - 1.0) / 8.0;
    const gasH = (0.14 + 0.80 * frac) * cylH;
    const pistY = cylY + cylH - gasH;

    // Gas shade (darker/warmer when higher pressure)
    const pAlpha = Core.clamp(0.14 + cur.pBar * 0.08, 0.14, 0.65);
    ctx.save();
    ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.22)' : `rgba(56,189,248,${pAlpha.toFixed(2)})`;
    ctx.fillRect(cylX, pistY, cylW, gasH);

    // Gas particles inside cylinder
    for (let i = 0; i < 18; i++) {
      const ux = Math.abs((((i * 0.37 + t * 0.55 * (1 + (i % 3) * 0.25)) % 2) + 2) % 2 - 1);
      const uy = Math.abs((((i * 0.61 + t * 0.62 * (1 + ((i + 1) % 3) * 0.22)) % 2) + 2) % 2 - 1);
      const px = cylX + 6 * sc + ux * (cylW - 12 * sc);
      const py = pistY + 6 * sc + uy * Math.max(4, gasH - 12 * sc);
      ctx.fillStyle = th.primary;
      ctx.beginPath(); ctx.arc(px, py, 2.8 * sc, 0, Core.TWO_PI); ctx.fill();
    }

    // Cylinder glass walls & scale ticks
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.2 * sc;
    ctx.beginPath();
    ctx.moveTo(cylX, cylY); ctx.lineTo(cylX, cylY + cylH); ctx.lineTo(cylX + cylW, cylY + cylH); ctx.lineTo(cylX + cylW, cylY);
    ctx.stroke();
    for (let v = 1; v <= 9; v++) {
      const vf = (v - 1) / 8;
      const ty = cylY + cylH - (0.14 + 0.80 * vf) * cylH;
      ctx.strokeStyle = th.muted; ctx.lineWidth = 1 * sc;
      ctx.beginPath(); ctx.moveTo(cylX - 5 * sc, ty); ctx.lineTo(cylX + 6 * sc, ty); ctx.stroke();
      if (v % 2 === 1) {
        ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(8.2 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText(`${v}L`, cylX - 7 * sc, ty);
      }
    }

    // Piston + rod + drag handle
    ctx.fillStyle = th.secondary; ctx.fillRect(cylX + 2 * sc, pistY - 10 * sc, cylW - 4 * sc, 10 * sc);
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.2 * sc; ctx.strokeRect(cylX + 2 * sc, pistY - 10 * sc, cylW - 4 * sc, 10 * sc);
    ctx.fillStyle = th.muted; ctx.fillRect(cylX + cylW * 0.5 - 4 * sc, pistY - 46 * sc, 8 * sc, 36 * sc);
    ctx.fillRect(cylX + cylW * 0.5 - 24 * sc, pistY - 52 * sc, 48 * sc, 7 * sc);
    Rend.drawDragHandle(ctx, cylX + cylW * 0.5, pistY - 18 * sc, 'Kéo V', th.accent, th, sc);

    // Pipe to Bourdon pressure gauge
    const gx = cylX + cylW + 64 * sc, gy = cylY + 70 * sc, gr = 40 * sc;
    ctx.strokeStyle = th.border; ctx.lineWidth = 5 * sc;
    ctx.beginPath(); ctx.moveTo(cylX + cylW, cylY + cylH - 14 * sc); ctx.lineTo(gx, cylY + cylH - 14 * sc); ctx.lineTo(gx, gy + gr); ctx.stroke();
    drawGauge(ctx, gx, gy, gr, cur.pBar, th, sc);

    // Label below gauge
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('Áp kế (H.9.4)', gx, gy + gr + 8 * sc);
    ctx.restore();

    // Right: Switchable p-V or p-(1/V) graph
    if (layers.showGraph !== false) {
      const plotBox = { x: 266 * sc, y: 46 * sc, w: w - 282 * sc, h: h - 134 * sc };
      const series = [];
      const dots = [];

      if (p.graphType === 'pV') {
        const temps = p.compareIsotherms
          ? [
              { T: Math.max(180, p.tempK * 0.72), col: th.primary, lbl: 'T₁', dashed: true },
              { T: p.tempK, col: th.accent, lbl: 'T₂ (hiện tại)', dashed: false },
              { T: Math.min(750, p.tempK * 1.32), col: th.danger, lbl: 'T₃ > T₂', dashed: true }
            ]
          : [{ T: p.tempK, col: th.accent, lbl: 'T', dashed: false }];
        temps.forEach((tc) => {
          const pts = [];
          for (let i = 0; i <= 60; i++) {
            const vv = 1.0 + (i / 60) * 8.5;
            pts.push({ x: vv, y: Gas.evalBoyle(vv, tc.T, p.nMol).pBar });
          }
          series.push({ points: pts, color: tc.col, dashed: tc.dashed, lineWidth: tc.dashed ? 1.6 : 2.6 });
        });
        dots.push({ x: cur.V, y: cur.pBar, color: th.danger, r: 5.5, label: `(${Core.fmtVi(cur.V, 1)}L; ${Core.fmtVi(cur.pBar, 2)})` });

        const maxY = Math.max(6, Math.ceil(Gas.evalBoyle(1.2, p.tempK * 1.25, p.nMol).pBar));
        Rend.drawPlot(ctx, plotBox, series, {
          sc, theme: th, xMin: 0, xMax: 10, yMin: 0, yMax: maxY,
          title: 'Đồ thị đường đẳng nhiệt p–V (Hypebol: T cao hơn nằm phía trên)',
          xLabel: 'V (L)', dots, yDigits: 1
        });
      } else {
        // Linear p - (1/V)
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const invV = (i / 40) * 1.05;
          const pB = invV * cur.pV_barL;
          pts.push({ x: invV, y: pB });
        }
        series.push({ points: pts, color: th.tertiary, lineWidth: 2.5 });
        dots.push({ x: cur.invV, y: cur.pBar, color: th.danger, r: 5.5, label: `(1/V=${Core.fmtVi(cur.invV, 2)}; p=${Core.fmtVi(cur.pBar, 2)})` });
        const maxY = Math.max(6, Math.ceil(cur.pV_barL * 1.1));
        Rend.drawPlot(ctx, plotBox, series, {
          sc, theme: th, xMin: 0, xMax: 1.1, yMin: 0, yMax: maxY,
          title: 'Đồ thị p – (1/V) (Đường thẳng kéo dài qua gốc tọa độ O ⇒ p ∝ 1/V)',
          xLabel: '1/V (L⁻¹)', dots, yDigits: 1
        });
      }
    }

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, [
        { text: `Định luật Boyle (T = ${Core.fmtVi(p.tempK, 0)} K = const):  V = ${Core.fmtVi(cur.V, 2)} L  ⇒  p = ${Core.fmtVi(cur.pBar, 2)}·10⁵ Pa (${Core.fmtVi(cur.pAtm, 2)} atm)`, color: th.accent, bold: true },
        { text: `Tích bất biến:  p·V = ${Core.fmtVi(cur.pV_barL, 2)} (10⁵ Pa·L) = nRT = const  —  Kéo trực tiếp pit-tông màu cam để nén/dãn khí!`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'volL', label: 'Thể tích khí V (L)', defaultBasic: true },
    { id: 'graphType', label: 'Dạng đồ thị (p–V / p–1/V)', defaultBasic: true },
    { id: 'tempK', label: 'Nhiệt độ đẳng nhiệt T (K)', defaultBasic: true },
    { id: 'compareIsotherms', label: 'Hiện họ đường T₁ < T₂ < T₃', defaultBasic: false },
    { id: 'nMol', label: 'Lượng khí n (mol)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('graphType')) {
      body.appendChild(ui.createSelectChips('Hệ tọa độ đồ thị', [
        { key: 'pV', label: 'p – V (Hypebol)' },
        { key: 'pInvV', label: 'p – 1/V (Thẳng)' }
      ], p.graphType, (k) => { commit(); obj.params.graphType = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('volL')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Thể tích V', min: 1.0, max: 9.0, step: 0.1, value: p.volL, unit: 'L',
        onCommit: commit, onChange: (v) => { obj.params.volL = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('tempK')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Nhiệt độ T', min: 200, max: 650, step: 10, value: p.tempK, unit: 'K',
        onCommit: commit, onChange: (v) => { obj.params.tempK = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('compareIsotherms')) {
      body.appendChild(ui.createToggleBtn(p.compareIsotherms ? '📈 So sánh T₁ < T₂ < T₃: BẬT' : '📈 Chỉ hiện 1 đường T', p.compareIsotherms, () => {
        commit(); obj.params.compareIsotherms = !obj.params.compareIsotherms; helpers.redraw(); helpers.rerenderPanel();
      }, '#0284C7'));
    }
    if (visibleIds.has('nMol')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Số mol khí n', min: 0.08, max: 0.6, step: 0.02, value: p.nMol, unit: 'mol',
        onCommit: commit, onChange: (v) => { obj.params.nMol = v; helpers.redraw(); }
      }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '📉 GAS02: Định luật Boyle (Đẳng nhiệt)', minW: 520, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, getInteractiveHandles, onHandleDrag, draw, controlSchema, renderControls };
});
