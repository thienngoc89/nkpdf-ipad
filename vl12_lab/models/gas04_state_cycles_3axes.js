/**
 * GAS04 — Chu trình biến đổi trạng thái trên ĐỒNG THỜI 3 hệ tọa độ (p–V, V–T, p–T) (VL12 Bài 11 & 13)
 * Killer THPT exam visual: Synchronized animated state dot moving along Rectangular (4 states) or
 * Isothermal-Triangle (3 states) cycle across p–V, V–T, and p–T simultaneously, with shaded Work area A and efficiency H!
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

  const ID = 'gas04_state_cycles_3axes';
  const SHAPE_ID = 'vl12_gas_04_state_cycles_3axes';

  function validateParams(raw) {
    const p = { preset: 'rect', p1Bar: 3.0, pLowBar: 1.2, V1L: 2.0, V2L: 6.0, nMol: 0.2, ...(raw || {}) };
    p.preset = p.preset === 'tri_iso' ? 'tri_iso' : 'rect';
    p.p1Bar = Core.clamp(p.p1Bar, 1.8, 5.0);
    p.pLowBar = Core.clamp(p.pLowBar, 0.6, p.p1Bar - 0.5);
    p.V1L = Core.clamp(p.V1L, 1.0, 4.0);
    p.V2L = Core.clamp(p.V2L, p.V1L + 1.5, 9.0);
    p.nMol = Core.clamp(p.nMol, 0.1, 0.5);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 750, h = 450;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 350,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 8, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, {}, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function sampleLeg(s0, s1, type, steps = 20) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      if (type === 'isotherm') {
        const V = s0.V + (s1.V - s0.V) * u;
        const p = (s0.p * s0.V) / V;
        pts.push({ p, V, T: s0.T });
      } else {
        pts.push({
          p: s0.p + (s1.p - s0.p) * u,
          V: s0.V + (s1.V - s0.V) * u,
          T: s0.T + (s1.T - s0.T) * u
        });
      }
    }
    return pts;
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 750, h = obj.h || 450;
    const sc = Math.min(w / 750, h / 450);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const cyc = Gas.evalGasCycle(p.preset, p.p1Bar, p.V1L, p.V2L, p.pLowBar, p.nMol);
    const legCols = [th.danger, th.primary, th.tertiary, th.purple];

    // Active animated point along cycle
    const nLegs = cyc.legs.length;
    const cycFrac = ((t / (obj.tMax || 8)) % 1 + 1) % 1;
    const legFloat = cycFrac * nLegs;
    const activeLegIdx = Math.min(nLegs - 1, Math.floor(legFloat));
    const uLeg = legFloat - activeLegIdx;
    const activeLeg = cyc.legs[activeLegIdx];
    const sa = cyc.states[activeLeg.from], sb = cyc.states[activeLeg.to];
    let curPt;
    if (activeLeg.type === 'isotherm') {
      const V = sa.V + (sb.V - sa.V) * uLeg;
      curPt = { V, p: (sa.p * sa.V) / V, T: sa.T };
    } else {
      curPt = { p: sa.p + (sb.p - sa.p) * uLeg, V: sa.V + (sb.V - sa.V) * uLeg, T: sa.T + (sb.T - sa.T) * uLeg };
    }

    Rend.drawFrame(ctx, w, h, '🔄 GAS04 — Chu trình khí trên ĐỒNG THỜI 3 hệ tọa độ (p–V | V–T | p–T)', th, sc, activeLeg.label);

    const maxP = Math.ceil(Math.max(...cyc.states.map((s) => s.p)) * 1.18);
    const maxV = Math.ceil(Math.max(...cyc.states.map((s) => s.V)) * 1.15);
    const maxT = Math.ceil(Math.max(...cyc.states.map((s) => s.T)) * 1.15 / 50) * 50;

    // Collect full polygon for p-V work shading
    const fullPV = [];
    const seriesPV = [], seriesVT = [], seriesPT = [];
    cyc.legs.forEach((lg, idx) => {
      const pts = sampleLeg(cyc.states[lg.from], cyc.states[lg.to], lg.type, 24);
      const col = legCols[idx % legCols.length];
      pts.forEach((q) => fullPV.push({ x: q.V, y: q.p }));
      seriesPV.push({ points: pts.map((q) => ({ x: q.V, y: q.p })), color: col, lineWidth: idx === activeLegIdx ? 3.2 : 2.1 });
      seriesVT.push({ points: pts.map((q) => ({ x: q.T, y: q.V })), color: col, lineWidth: idx === activeLegIdx ? 3.2 : 2.1 });
      seriesPT.push({ points: pts.map((q) => ({ x: q.T, y: q.p })), color: col, lineWidth: idx === activeLegIdx ? 3.2 : 2.1 });
    });
    // Add shaded work area under cycle on p-V
    seriesPV.unshift({ points: fullPV, color: 'rgba(0,0,0,0)', fill: th.isTv3 ? 'rgba(255,213,79,0.18)' : 'rgba(250,204,21,0.18)', lineWidth: 0 });

    const gap = 10 * sc;
    const pw = (w - 32 * sc - gap * 2) / 3;
    const ph = h - 168 * sc;
    const py = 46 * sc;

    const mkDots = (fn) => [
      ...cyc.states.map((s) => ({ ...fn(s), color: th.text, r: 3.8, label: `(${s.id})` })),
      { ...fn(curPt), color: th.danger, r: 5.8 }
    ];

    Rend.drawPlot(ctx, { x: 16 * sc, y: py, w: pw, h: ph }, seriesPV, {
      sc, theme: th, xMin: 0, xMax: maxV, yMin: 0, yMax: maxP,
      title: '1. Hệ tọa độ p – V (Diện tích = Công A\')', xLabel: 'V (L)',
      dots: mkDots((s) => ({ x: s.V, y: s.p })), padL: 30, yDigits: 1
    });
    Rend.drawPlot(ctx, { x: 16 * sc + pw + gap, y: py, w: pw, h: ph }, seriesVT, {
      sc, theme: th, xMin: 0, xMax: maxT, yMin: 0, yMax: maxV,
      title: '2. Hệ tọa độ V – T (Đẳng áp qua O)', xLabel: 'T (K)',
      dots: mkDots((s) => ({ x: s.T, y: s.V })), padL: 30, yDigits: 1
    });
    Rend.drawPlot(ctx, { x: 16 * sc + (pw + gap) * 2, y: py, w: pw, h: ph }, seriesPT, {
      sc, theme: th, xMin: 0, xMax: maxT, yMin: 0, yMax: maxP,
      title: '3. Hệ tọa độ p – T (Đẳng tích qua O)', xLabel: 'T (K)',
      dots: mkDots((s) => ({ x: s.T, y: s.p })), padL: 30, yDigits: 1
    });

    if (layers.showResults !== false) {
      const stStr = cyc.states.map((s) => `(${s.id}): ${Core.fmtVi(s.p, 1)}bar, ${Core.fmtVi(s.V, 1)}L, ${Core.fmtVi(s.T, 0)}K`).join('  |  ');
      Rend.drawReadout(ctx, 16 * sc, h - 108 * sc, w - 32 * sc, [
        { text: `Trạng thái:  ${stStr}`, color: th.primary, bold: true },
        { text: `Đoạn hiện tại [${activeLeg.label}]:  Công nhận A = ${Core.fmtVi(activeLeg.A, 0)} J   |   ΔU = ${Core.fmtVi(activeLeg.dU, 0)} J   |   Nhiệt Q = ${Core.fmtVi(activeLeg.Q, 0)} J`, color: th.accent, bold: true },
        { text: `Cả chu trình kín (ΔU = 0):  Công khí thực hiện A' = ${Core.fmtVi(cyc.netWorkByGas, 0)} J   |   Q_thu = ${Core.fmtVi(cyc.Qabsorbed, 0)} J   |   Hiệu suất H = ${Core.fmtVi(cyc.efficiency * 100, 1)}%`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'preset', label: 'Dạng chu trình (Chữ nhật / Đẳng nhiệt)', defaultBasic: true },
    { id: 'p1Bar', label: 'Áp suất cực đại p₁ (10⁵ Pa)', defaultBasic: true },
    { id: 'V2L', label: 'Thể tích cực đại V₂ (L)', defaultBasic: true },
    { id: 'pLowBar', label: 'Áp suất thấp p_min (10⁵ Pa)', defaultBasic: false },
    { id: 'V1L', label: 'Thể tích nhỏ V₁ (L)', defaultBasic: false },
    { id: 'nMol', label: 'Số mol khí đơn nguyên tử n', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('preset')) {
      body.appendChild(ui.createSelectChips('Chọn dạng chu trình', [
        { key: 'rect', label: '▭ 4 trạng thái (Chữ nhật)' },
        { key: 'tri_iso', label: '◺ 3 trạng thái (Đẳng nhiệt)' }
      ], p.preset, (k) => { commit(); obj.params.preset = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('p1Bar')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Áp suất p₁', min: 1.8, max: 5.0, step: 0.2, value: p.p1Bar, unit: '×10⁵ Pa',
        onCommit: commit, onChange: (v) => { obj.params.p1Bar = v; if (p.pLowBar > v - 0.5) obj.params.pLowBar = Number((v - 0.5).toFixed(1)); helpers.redraw(); }
      }));
    }
    if (visibleIds.has('V2L')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Thể tích V₂', min: 3.5, max: 9.0, step: 0.5, value: p.V2L, unit: 'L',
        onCommit: commit, onChange: (v) => { obj.params.V2L = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('pLowBar') && p.preset === 'rect') {
      body.appendChild(ui.createTouchSlider({
        label: 'Áp suất thấp p_min', min: 0.6, max: Math.max(1.0, p.p1Bar - 0.5), step: 0.1, value: p.pLowBar, unit: '×10⁵ Pa',
        onCommit: commit, onChange: (v) => { obj.params.pLowBar = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('V1L')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Thể tích nhỏ V₁', min: 1.0, max: Math.max(2.0, p.V2L - 1.5), step: 0.2, value: p.V1L, unit: 'L',
        onCommit: commit, onChange: (v) => { obj.params.V1L = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('nMol')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Số mol khí n', min: 0.1, max: 0.5, step: 0.05, value: p.nMol, unit: 'mol',
        onCommit: commit, onChange: (v) => { obj.params.nMol = v; helpers.redraw(); }
      }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🔄 GAS04: Chu trình 3 hệ tọa độ (p-V, V-T, p-T)', minW: 540, minH: 350, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
