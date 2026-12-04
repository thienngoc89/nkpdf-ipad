/**
 * GAS03 — Định luật Charles (Đẳng áp V/T = const) — SGK Vật lí 12 Bài 10 (H.10.3 & H.10.4)
 * Heated water-bath cylinder with free-moving weight piston (constant p) + switchable V–T(K) (comparing p1 > p2)
 * and V–t(°C) graph extrapolating dashed line straight to Absolute Zero (-273 °C)!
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

  const ID = 'gas03_charles_isobar';
  const SHAPE_ID = 'vl12_gas_03_charles_isobar';

  function validateParams(raw) {
    const p = { tempC: 27, pBar: 1.0, nMol: 0.15, axisMode: 'TC', compareIsobars: true, ...(raw || {}) };
    p.tempC = Core.clamp(p.tempC, -120, 220);
    p.pBar = Core.clamp(p.pBar, 0.6, 2.5);
    p.nMol = Core.clamp(p.nMol, 0.08, 0.35);
    p.axisMode = p.axisMode === 'TK' ? 'TK' : 'TC';
    p.compareIsobars = p.compareIsobars !== false;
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
      p.tempC = Math.round(20 + 160 * Math.sin(Core.TWO_PI * obj.time / (obj.tMax || 6)));
    }
    return adv;
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 440;
    const sc = Math.min(w / 720, h / 440);
    const layers = obj.layers || {};
    const cur = Gas.evalCharles(p.tempC, p.pBar, p.nMol);

    Rend.drawFrame(ctx, w, h, '🌡 GAS03 — Định luật Charles (Quá trình đẳng áp V/T = const · Bài 10)', th, sc, `p = ${Core.fmtVi(p.pBar, 2)}·10⁵ Pa`);

    // Left: Water bath + Cylinder with constant mass load M (SGK H.10.3)
    const bathX = 24 * sc, bathY = 148 * sc, bathW = 200 * sc, bathH = 186 * sc;
    ctx.save();
    // Water color shifts blue (cold) -> amber/red (hot)
    const hotFrac = Core.clamp((p.tempC + 100) / 300, 0, 1);
    const waterCol = th.isTv3
      ? 'rgba(255,152,0,0.22)'
      : `rgba(${Math.round(30 + hotFrac * 210)},${Math.round(145 - hotFrac * 55)},${Math.round(240 - hotFrac * 195)},0.30)`;
    ctx.fillStyle = waterCol; ctx.fillRect(bathX + 3 * sc, bathY + 26 * sc, bathW - 6 * sc, bathH - 29 * sc);
    ctx.strokeStyle = th.border; ctx.lineWidth = 2 * sc;
    ctx.beginPath(); ctx.moveTo(bathX, bathY); ctx.lineTo(bathX, bathY + bathH); ctx.lineTo(bathX + bathW, bathY + bathH); ctx.lineTo(bathX + bathW, bathY); ctx.stroke();

    // Heater flame beneath if tempC > 30
    if (p.tempC > 30) {
      for (let i = 0; i < 3; i++) {
        const fx = bathX + (46 + i * 54) * sc, fy = bathY + bathH + 14 * sc;
        ctx.fillStyle = th.danger;
        ctx.beginPath(); ctx.moveTo(fx - 8 * sc, fy); ctx.quadraticCurveTo(fx, fy - 18 * sc, fx + 8 * sc, fy); ctx.closePath(); ctx.fill();
      }
    }

    // Submerged gas cylinder
    const cylW = 76 * sc, cylH = 175 * sc;
    const cylX = bathX + 62 * sc, cylY = bathY - 12 * sc;
    const maxVolVisual = 8.0;
    const gasFrac = Core.clamp(cur.V_L / maxVolVisual, 0.14, 0.92);
    const gasH = gasFrac * cylH;
    const pistY = cylY + cylH - gasH;

    ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.25)' : 'rgba(74,222,128,0.24)';
    ctx.fillRect(cylX, pistY, cylW, gasH);
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.2 * sc;
    ctx.beginPath(); ctx.moveTo(cylX, cylY); ctx.lineTo(cylX, cylY + cylH); ctx.lineTo(cylX + cylW, cylY + cylH); ctx.lineTo(cylX + cylW, cylY); ctx.stroke();

    // Piston + constant pressure weight block
    ctx.fillStyle = th.accent; ctx.fillRect(cylX + 2 * sc, pistY - 9 * sc, cylW - 4 * sc, 9 * sc);
    const wtH = (12 + p.pBar * 8) * sc;
    ctx.fillStyle = th.secondary; ctx.fillRect(cylX + 16 * sc, pistY - 9 * sc - wtH, cylW - 32 * sc, wtH);
    ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('p = const', cylX + cylW * 0.5, pistY - 9 * sc - wtH * 0.5);

    // Thermometer bulb inside water bath
    const tx = bathX + 24 * sc, ty0 = bathY + 12 * sc, ty1 = bathY + bathH - 20 * sc;
    ctx.strokeStyle = th.text; ctx.lineWidth = 4 * sc; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tx, ty0); ctx.lineTo(tx, ty1); ctx.stroke();
    const mercY = ty1 - hotFrac * (ty1 - ty0 - 8 * sc);
    ctx.strokeStyle = th.danger; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(tx, ty1); ctx.lineTo(tx, mercY); ctx.stroke();
    ctx.fillStyle = th.danger; ctx.beginPath(); ctx.arc(tx, ty1 + 4 * sc, 6 * sc, 0, Core.TWO_PI); ctx.fill();

    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(`V = ${Core.fmtVi(cur.V_L, 2)} L`, cylX + cylW * 0.5, cylY - 22 * sc);
    ctx.fillText(`t = ${Core.fmtVi(p.tempC, 0)} °C`, bathX + bathW * 0.5, bathY + bathH - 18 * sc);
    ctx.restore();

    // Right: V-t(°C) or V-T(K) graph
    if (layers.showGraph !== false) {
      const plotBox = { x: 244 * sc, y: 46 * sc, w: w - 260 * sc, h: h - 134 * sc };
      const series = [];
      const dots = [];
      const maxY = Math.max(8, Math.ceil(Gas.evalCharles(240, 0.7, p.nMol).V_L));

      if (p.axisMode === 'TC') {
        // Dashed extrapolation from -273°C to -120°C, solid from -120°C to 240°C
        const pList = p.compareIsobars
          ? [{ pb: p.pBar, col: th.accent, solid: true }, { pb: p.pBar * 1.6, col: th.primary, solid: false }]
          : [{ pb: p.pBar, col: th.accent, solid: true }];
        pList.forEach((it) => {
          const vMin = Gas.evalCharles(-120, it.pb, p.nMol).V_L;
          const vMax = Gas.evalCharles(240, it.pb, p.nMol).V_L;
          series.push({ points: [{ x: -273, y: 0 }, { x: -120, y: vMin }], color: it.col, dashed: true, lineWidth: 1.5 });
          series.push({ points: [{ x: -120, y: vMin }, { x: 240, y: vMax }], color: it.col, dashed: !it.solid, lineWidth: it.solid ? 2.6 : 1.8 });
        });
        dots.push({ x: -273, y: 0, color: th.danger, r: 4.5, label: '−273 °C (0 K)' });
        dots.push({ x: cur.tC, y: cur.V_L, color: th.tertiary, r: 5.5, label: `(${Core.fmtVi(cur.tC, 0)}°C; ${Core.fmtVi(cur.V_L, 2)}L)` });
        Rend.drawPlot(ctx, plotBox, series, {
          sc, theme: th, xMin: -300, xMax: 250, yMin: 0, yMax: maxY,
          title: 'Đồ thị V – t(°C): Kéo dài cắt trục hoành tại −273 °C (Độ không tuyệt đối!)',
          xLabel: 't (°C)', dots, yDigits: 1
        });
      } else {
        const pList = p.compareIsobars
          ? [
              { pb: Math.max(0.5, p.pBar * 0.65), col: th.tertiary, lbl: 'p nhỏ hơn (dốc hơn)', dashed: true },
              { pb: p.pBar, col: th.accent, lbl: 'p hiện tại', dashed: false },
              { pb: p.pBar * 1.6, col: th.primary, lbl: 'p lớn hơn (thoải hơn)', dashed: true }
            ]
          : [{ pb: p.pBar, col: th.accent, lbl: 'p', dashed: false }];
        pList.forEach((it) => {
          const vMid = Gas.evalCharles(-120, it.pb, p.nMol).V_L;
          const vTop = Gas.evalCharles(250, it.pb, p.nMol).V_L;
          series.push({ points: [{ x: 0, y: 0 }, { x: 153, y: vMid }], color: it.col, dashed: true, lineWidth: 1.4 });
          series.push({ points: [{ x: 153, y: vMid }, { x: 523, y: vTop }], color: it.col, dashed: it.dashed, lineWidth: it.dashed ? 1.8 : 2.6 });
        });
        dots.push({ x: cur.T, y: cur.V_L, color: th.danger, r: 5.5, label: `(${Core.fmtVi(cur.T, 0)}K; ${Core.fmtVi(cur.V_L, 2)}L)` });
        Rend.drawPlot(ctx, plotBox, series, {
          sc, theme: th, xMin: 0, xMax: 550, yMin: 0, yMax: maxY,
          title: 'Đồ thị đường đẳng áp V – T(K): Đường thẳng qua gốc O (p càng lớn độ dốc càng NHỎ)',
          xLabel: 'T (K)', dots, yDigits: 1
        });
      }
    }

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, [
        { text: `Định luật Charles (p = ${Core.fmtVi(p.pBar, 2)}·10⁵ Pa):  T = ${Core.fmtVi(cur.T, 0)} K (${Core.fmtVi(cur.tC, 0)} °C)  ⇒  V = ${Core.fmtVi(cur.V_L, 2)} L`, color: th.accent, bold: true },
        { text: `Tỉ số bất biến:  V / T = ${Core.fmtVi(cur.V_L / cur.T, 4)} L/K = const   |   Công thức theo °C:  V = V₀ (1 + t / 273) với V₀ = ${Core.fmtVi(cur.V0_L, 2)} L`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'axisMode', label: 'Trục nhiệt độ (V–t°C / V–T K)', defaultBasic: true },
    { id: 'tempC', label: 'Nhiệt độ bể nước t (°C)', defaultBasic: true },
    { id: 'pBar', label: 'Áp suất không đổi p (10⁵ Pa)', defaultBasic: true },
    { id: 'compareIsobars', label: 'So sánh nhiều đường đẳng áp', defaultBasic: false },
    { id: 'nMol', label: 'Lượng khí n (mol)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('axisMode')) {
      body.appendChild(ui.createSelectChips('Hệ trục đồ thị', [
        { key: 'TC', label: 'V – t (°C) → −273°C' },
        { key: 'TK', label: 'V – T (K) → 0 K' }
      ], p.axisMode, (k) => { commit(); obj.params.axisMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('tempC')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Nhiệt độ t', min: -120, max: 220, step: 5, value: p.tempC, unit: '°C',
        fmt: (v) => `${v} °C (${v + 273} K)`,
        onCommit: commit, onChange: (v) => { obj.params.tempC = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('pBar')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Áp suất p', min: 0.6, max: 2.5, step: 0.1, value: p.pBar, unit: '×10⁵ Pa',
        onCommit: commit, onChange: (v) => { obj.params.pBar = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('compareIsobars')) {
      body.appendChild(ui.createToggleBtn(p.compareIsobars ? '📊 So sánh p₁ < p₂: BẬT' : '📊 Chỉ hiện 1 đường p', p.compareIsobars, () => {
        commit(); obj.params.compareIsobars = !obj.params.compareIsobars; helpers.redraw(); helpers.rerenderPanel();
      }, '#0284C7'));
    }
    if (visibleIds.has('nMol')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Số mol n', min: 0.08, max: 0.35, step: 0.01, value: p.nMol, unit: 'mol',
        onCommit: commit, onChange: (v) => { obj.params.nMol = v; helpers.redraw(); }
      }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🌡 GAS03: Định luật Charles (Đẳng áp)', minW: 520, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
