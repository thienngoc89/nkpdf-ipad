/**
 * OSC05 — Động năng, Thế năng & Sự chuyển hóa năng lượng trong dao động điều hòa (VL11 Bài 5 & 7)
 * Real-time live energy bar meters (Wđ, Wt, W=const), dual plot modes (W vs t with period T/2,
 * AND symmetric parabolas W vs x with exact crossing points Wđ = Wt at x = ±A/√2!),
 * plus 1-tap pedagogical jump buttons (VTCB, Biên, Wđ = Wt, Wđ = 3Wt)!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKOscWaveCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKOscHarmonicSolver) || (typeof require === 'function' ? require('../harmonic_solver.js') : null),
    (root && root.NKOscWaveRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKOscWaveSerialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) {
    root.NKOscWaveModels = root.NKOscWaveModels || {};
    root.NKOscWaveModels[model.id] = model;
    root.NKOscWaveModels[model.shapeId] = model;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Solver, Rend, Ser) {
  'use strict';

  const ID = 'osc05_energy_shm';
  const SHAPE_ID = 'vl11_osc_05_energy_shm';

  function validateParams(raw) {
    const p = {
      graphMode: 'vs_x', // 'vs_x' | 'vs_t'
      m: 0.25, // kg
      k: 25,   // N/m
      A: 0.08, // m
      phiDeg: 0,
      ...(raw || {})
    };
    p.graphMode = p.graphMode === 'vs_t' ? 'vs_t' : 'vs_x';
    p.m = Core.clamp(p.m, 0.05, 5.0);
    p.k = Core.clamp(p.k, 5, 200);
    p.A = Core.clamp(p.A, 0.02, 0.25);
    p.phiDeg = Core.clamp(p.phiDeg, -180, 180);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 700, h = 420;
    return {
      type: 'osc_wave_lab', isOscWaveLab: true,
      modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5,
      w, h, minW: 500, minH: 320, angle: 0, allowRotate: false,
      teachMode: 'explain', colorScheme: 'auto', isRunning: false, loopTime: true,
      time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, {}, true);
    const st = Solver.evalEnergy({ ...obj.params, phiRad: 0 }, 0);
    obj.tMax = st.T * 2;
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    const st = Solver.evalEnergy({ ...obj.params, phiRad: Core.degToRad(obj.params.phiDeg) }, 0);
    obj.tMax = st.T * 2;
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 700, h = obj.h || 420;
    const sc = Math.min(w / 700, h / 420);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const phiRad = Core.degToRad(p.phiDeg);
    const st = Solver.evalEnergy({ ...p, phiRad }, t);
    obj.tMax = st.T * 2;

    Rend.drawFrame(ctx, w, h, '⚡ OSC05 — Động năng, Thế năng & Bảo toàn Cơ năng', th, sc, `W = ${Core.fmtVi(st.W * 1000, 1)} mJ`);

    // Left-top: mini live horizontal spring oscillator
    const wallX = 24 * sc, springY = 82 * sc;
    const eqX = 148 * sc, halfSpan = 74 * sc;
    const bx = eqX + (st.x / p.A) * halfSpan;
    Rend.drawHatchedWall(ctx, wallX, springY - 24 * sc, wallX, springY + 24 * sc, 'left', th, sc);
    Rend.drawSpringCoil(ctx, wallX, springY, bx - 14 * sc, springY, 9, 7 * sc, th.primary, 2 * sc);
    ctx.save();
    Rend.roundRectPath(ctx, bx - 14 * sc, springY - 12 * sc, 28 * sc, 24 * sc, 5 * sc);
    ctx.fillStyle = th.primary; ctx.fill();
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('m', bx, springY);
    ctx.restore();

    // Left-bottom: Real-time 3-bar Energy Meter (Wđ, Wt, W)
    const barBox = { x: 20 * sc, y: 122 * sc, w: 230 * sc, h: h - 196 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, barBox.x, barBox.y, barBox.w, barBox.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();

    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('Cột năng lượng thời gian thực', barBox.x + barBox.w * 0.5, barBox.y + 6 * sc);

    const bars = [
      { lbl: 'Wđ', frac: st.fracWd, val: st.Wd * 1000, col: th.primary },
      { lbl: 'Wt', frac: st.fracWt, val: st.Wt * 1000, col: th.secondary },
      { lbl: 'W = Wđ+Wt', frac: 1.0, val: st.W * 1000, col: th.accent }
    ];
    const maxBarH = barBox.h - 58 * sc;
    const baseY = barBox.y + barBox.h - 24 * sc;
    const bw = 42 * sc;
    bars.forEach((b, i) => {
      const cx = barBox.x + (i + 0.5) * (barBox.w / 3);
      const bh = Math.max(2 * sc, b.frac * maxBarH);
      // Track background
      ctx.fillStyle = th.grid;
      ctx.fillRect(cx - bw * 0.5, baseY - maxBarH, bw, maxBarH);
      // Filled bar
      ctx.fillStyle = b.col;
      ctx.fillRect(cx - bw * 0.5, baseY - bh, bw, bh);
      // Value on top
      ctx.fillStyle = b.col;
      ctx.font = `700 ${Math.round(9.2 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(`${Core.fmtVi(b.val, 1)}`, cx, baseY - bh - 3 * sc);
      // Label below
      ctx.fillStyle = th.text;
      ctx.textBaseline = 'top';
      ctx.fillText(b.lbl, cx, baseY + 5 * sc);
    });
    ctx.restore();

    // Right: Parabolic W(x) OR Periodic W(t) Graph
    if (layers.showGraph !== false) {
      const plotBox = { x: 266 * sc, y: 48 * sc, w: w - 282 * sc, h: h - 122 * sc };
      const WmJ = st.W * 1000;
      if (p.graphMode === 'vs_x') {
        const Acm = p.A * 100;
        const ptsWt = [], ptsWd = [], ptsW = [];
        const N = 100;
        for (let i = 0; i <= N; i++) {
          const xi = -Acm + (2 * Acm * i) / N;
          const wt = 0.5 * p.k * (xi / 100) ** 2 * 1000;
          ptsWt.push({ x: xi, y: wt });
          ptsWd.push({ x: xi, y: WmJ - wt });
          ptsW.push({ x: xi, y: WmJ });
        }
        Rend.drawPlot(ctx, plotBox, [
          { points: ptsW, color: th.accent, lineWidth: 1.8, dashed: true },
          { points: ptsWt, color: th.secondary, lineWidth: 2.3 },
          { points: ptsWd, color: th.primary, lineWidth: 2.3 }
        ], {
          theme: th, sc,
          title: 'Đồ thị Wđ(x) (xanh) & Wt(x) (cam) theo li độ x — Cắt nhau tại x = ±A/√2',
          xMin: -Acm * 1.15, xMax: Acm * 1.15, yMin: 0, yMax: WmJ * 1.18,
          xLabel: 'x (cm)',
          cursorX: st.x * 100,
          dots: [
            { x: st.x * 100, y: st.Wd * 1000, color: th.primary, r: 4.8 },
            { x: st.x * 100, y: st.Wt * 1000, color: th.secondary, r: 4.8 },
            { x: st.xEqualEnergy * 100, y: WmJ * 0.5, color: th.accent, r: 3.5 },
            { x: -st.xEqualEnergy * 100, y: WmJ * 0.5, color: th.accent, r: 3.5 }
          ]
        });
      } else {
        const tSpan = st.T * 2;
        const ptsWt = [], ptsWd = [], ptsW = [];
        const N = 150;
        for (let i = 0; i <= N; i++) {
          const ti = (tSpan * i) / N;
          const s = Solver.evalEnergy({ ...p, phiRad }, ti);
          ptsWt.push({ x: ti, y: s.Wt * 1000 });
          ptsWd.push({ x: ti, y: s.Wd * 1000 });
          ptsW.push({ x: ti, y: WmJ });
        }
        Rend.drawPlot(ctx, plotBox, [
          { points: ptsW, color: th.accent, lineWidth: 1.8, dashed: true },
          { points: ptsWt, color: th.secondary, lineWidth: 2.3 },
          { points: ptsWd, color: th.primary, lineWidth: 2.3 }
        ], {
          theme: th, sc,
          title: `Đồ thị Wđ(t) & Wt(t) theo thời gian — Chu kì năng lượng T' = T/2 = ${Core.fmtVi(st.T_energy, 2)} s`,
          xMin: 0, xMax: tSpan, yMin: 0, yMax: WmJ * 1.18,
          xLabel: 't (s)',
          cursorX: t % tSpan,
          dots: [
            { x: t % tSpan, y: st.Wd * 1000, color: th.primary, r: 4.5 },
            { x: t % tSpan, y: st.Wt * 1000, color: th.secondary, r: 4.5 }
          ]
        });
      }
    }

    // Bottom readout
    if (layers.showResults !== false) {
      const ratioStr = st.Wt > 1e-9 ? `Wđ / Wt = ${Core.fmtVi(st.Wd / st.Wt, 2)}` : 'Tại VTCB (Wt = 0, Wđ = W)';
      const lines = [
        { text: `x = ${Core.fmtVi(st.x * 100, 2)} cm | Wđ = ${Core.fmtVi(st.Wd * 1000, 2)} mJ (${Math.round(st.fracWd * 100)}%) | Wt = ${Core.fmtVi(st.Wt * 1000, 2)} mJ (${Math.round(st.fracWt * 100)}%) | ${ratioStr}`, color: th.accent, bold: true },
        { text: `Cơ năng bảo toàn W = ½kA² = ½mω²A² = ${Core.fmtVi(st.W * 1000, 2)} mJ  |  Wđ = Wt tại x = ±A/√2 = ±${Core.fmtVi(st.xEqualEnergy * 100, 2)} cm`, color: th.text }
      ];
      Rend.drawReadout(ctx, 16 * sc, h - 54 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'graphMode', label: 'Loại đồ thị (Theo li độ x / Theo thời gian t)', defaultBasic: true },
    { id: 'jumpPos', label: 'Tua nhanh mốc đặc biệt (Wđ=Wt, VTCB, Biên)', defaultBasic: true },
    { id: 'A', label: 'Biên độ A (cm)', defaultBasic: true },
    { id: 'k', label: 'Độ cứng k (N/m)', defaultBasic: true },
    { id: 'm', label: 'Khối lượng m (kg)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('graphMode')) {
      body.appendChild(ui.createSelectChips('Đồ thị năng lượng', [
        { key: 'vs_x', label: 'Parabol theo x' },
        { key: 'vs_t', label: 'Tuần hoàn theo t' }
      ], p.graphMode, (k) => { commit(); obj.params.graphMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('jumpPos')) {
      const st0 = Solver.evalEnergy({ ...obj.params, phiRad: 0 }, 0);
      const T = st0.T;
      body.appendChild(ui.createSelectChips('Tua nhanh mốc năng lượng', [
        { key: '0', label: 'Biên (Wt max)' },
        { key: 'eq', label: 'Wđ = Wt (±A/√2)' },
        { key: '3x', label: 'Wđ = 3Wt (±A/2)' },
        { key: 'vtcb', label: 'VTCB (Wđ max)' }
      ], '', (k) => {
        commit();
        obj.params.phiDeg = 0;
        const tMap = { '0': 0, 'eq': T / 8, '3x': T / 6, 'vtcb': T / 4 };
        Core.scrubTo(obj, tMap[k] || 0);
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }
    if (visibleIds.has('A')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ A', min: 2, max: 20, step: 0.5, value: Number((p.A * 100).toFixed(1)), unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.A = v / 100; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('k')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Độ cứng k', min: 5, max: 150, step: 5, value: p.k, unit: 'N/m',
        onCommit: commit, onChange: (v) => { obj.params.k = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('m')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khối lượng m', min: 0.05, max: 2.0, step: 0.05, value: p.m, unit: 'kg',
        onCommit: commit, onChange: (v) => { obj.params.m = v; helpers.redraw(); }
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '⚡ OSC05: Động năng, Thế năng & Cơ năng',
    minW: 500, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    controlSchema, renderControls
  };
});
