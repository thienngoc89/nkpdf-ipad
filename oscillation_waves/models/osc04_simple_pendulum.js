/**
 * OSC04 — Con lắc đơn (Góc nhỏ điều hòa & Góc lớn RK4 phi tuyến) (VL11 Bài 1, 5, 7)
 * Features exact small-angle vs large-angle ghost comparison, force decomposition (P, Pt, Pn, T),
 * draggable pendulum bob (sets alpha0 & L), and live tension & energy readouts!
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

  const ID = 'osc04_simple_pendulum';
  const SHAPE_ID = 'vl11_osc_04_simple_pendulum';

  function validateParams(raw) {
    const p = {
      L: 1.0,          // m
      g: 9.8,          // m/s^2
      m: 0.2,          // kg
      alpha0Deg: 10,   // deg
      compareGhost: false,
      showTension: true,
      showWeightParts: true,
      ...(raw || {})
    };
    p.L = Core.clamp(p.L, 0.2, 4.0);
    p.g = Core.clamp(p.g, 1.0, 20.0);
    p.m = Core.clamp(p.m, 0.05, 5.0);
    p.alpha0Deg = Core.clamp(p.alpha0Deg, 2, 65);
    p.compareGhost = Boolean(p.compareGhost);
    p.showTension = p.showTension !== false;
    p.showWeightParts = p.showWeightParts !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 680, h = 420;
    return {
      type: 'osc_wave_lab', isOscWaveLab: true,
      modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5,
      w, h, minW: 480, minH: 320, angle: 0, allowRotate: false,
      teachMode: 'explain', colorScheme: 'auto', isRunning: false, loopTime: true,
      time: 0, tMax: 6.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, {}, true);
    const st = Solver.evalPendulum(obj.params, 0);
    obj.tMax = st.T * 3;
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    const st = Solver.evalPendulum(obj.params, 0);
    obj.tMax = st.T * 3;
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 680, h = obj.h || 420;
    const sc = Math.min(w / 680, h / 420);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const st = Solver.evalPendulum(p, t);
    obj.tMax = st.T * 3;

    Rend.drawFrame(ctx, w, h, '⏱️ OSC04 — Con lắc đơn (T = 2π√(ℓ/g) & Phân tích lực)', th, sc, `α₀ = ${Math.round(p.alpha0Deg)}° | t = ${t.toFixed(2)} s`);

    const pivX = w * 0.26, pivY = 56 * sc;
    const rodPx = Core.clamp((110 + p.L * 45) * sc, 95 * sc, h - 180 * sc);

    ctx.save();
    // Ceiling support
    Rend.drawHatchedWall(ctx, pivX - 55 * sc, pivY, pivX + 55 * sc, pivY, 'top', th, sc);

    // Equilibrium dashed vertical line
    ctx.strokeStyle = th.guide; ctx.lineWidth = 1.2 * sc; ctx.setLineDash([4 * sc, 4 * sc]);
    ctx.beginPath(); ctx.moveTo(pivX, pivY); ctx.lineTo(pivX, pivY + rodPx + 36 * sc); ctx.stroke();
    ctx.setLineDash([]);

    // Circular sweep arc from -alpha0 to +alpha0
    ctx.strokeStyle = th.grid; ctx.lineWidth = 1.6 * sc;
    ctx.beginPath();
    ctx.arc(pivX, pivY, rodPx, Math.PI * 0.5 - st.alpha0, Math.PI * 0.5 + st.alpha0);
    ctx.stroke();

    // Optional small-angle harmonic ghost comparison
    if (p.compareGhost && p.alpha0Deg > 11) {
      const gx = pivX + rodPx * Math.sin(st.alphaSmall);
      const gy = pivY + rodPx * Math.cos(st.alphaSmall);
      ctx.strokeStyle = th.muted; ctx.lineWidth = 1.4 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(pivX, pivY); ctx.lineTo(gx, gy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = th.muted;
      ctx.beginPath(); ctx.arc(gx, gy, 8 * sc, 0, Core.TWO_PI); ctx.fill();
    }

    // Actual pendulum rod & bob
    const bx = pivX + rodPx * Math.sin(st.alpha);
    const by = pivY + rodPx * Math.cos(st.alpha);

    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.2 * sc;
    ctx.beginPath(); ctx.moveTo(pivX, pivY); ctx.lineTo(bx, by); ctx.stroke();

    // Angle arc indicator
    if (Math.abs(st.alpha) > 0.03) {
      const rArc = 42 * sc;
      ctx.strokeStyle = th.accent; ctx.lineWidth = 1.6 * sc;
      ctx.beginPath();
      const a0 = Math.PI * 0.5;
      const a1 = Math.PI * 0.5 - st.alpha;
      ctx.arc(pivX, pivY, rArc, Math.min(a0, a1), Math.max(a0, a1));
      ctx.stroke();
      ctx.fillStyle = th.accent;
      ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`α`, pivX + Math.sin(st.alpha * 0.5) * (rArc + 12 * sc), pivY + Math.cos(st.alpha * 0.5) * (rArc + 12 * sc));
    }

    // Forces at bob
    if (layers.showVectors !== false) {
      const fScale = (58 * sc) / Math.max(0.5, st.tensionMax);
      // Gravity P (straight down)
      Rend.drawVectorArrow(ctx, bx, by, bx, by + st.P * fScale, {
        color: th.accent, lineWidth: 2.3, sc, label: 'P', labelDx: -12, labelDy: 6, halo: th.halo
      });
      // Tension T (toward pivot)
      if (p.showTension) {
        const tx = -Math.sin(st.alpha), ty = -Math.cos(st.alpha);
        Rend.drawVectorArrow(ctx, bx, by, bx + tx * st.tension * fScale, by + ty * st.tension * fScale, {
          color: th.primary, lineWidth: 2.4, sc, label: 'T', labelDx: -14, labelDy: 0, halo: th.halo
        });
      }
      // Weight decomposition Pt (tangent restoring) & Pn (radial)
      if (p.showWeightParts) {
        const ux = Math.cos(st.alpha), uy = -Math.sin(st.alpha); // tangent unit (+alpha dir)
        const rx = Math.sin(st.alpha), ry = Math.cos(st.alpha);  // radial outward
        const ptLen = st.Pt * fScale;
        if (Math.abs(ptLen) > 4) {
          Rend.drawVectorArrow(ctx, bx, by, bx + ux * ptLen, by + uy * ptLen, {
            color: th.secondary, lineWidth: 2.1, dashed: true, sc, label: 'Pₜ', labelDy: -10, halo: th.halo
          });
        }
        Rend.drawVectorArrow(ctx, bx, by, bx + rx * st.Pn * fScale, by + ry * st.Pn * fScale, {
          color: th.tertiary, lineWidth: 1.8, dashed: true, sc, label: 'Pₙ', labelDx: 12, labelDy: 6, halo: th.halo
        });
      }
    }

    // Bob circle
    ctx.fillStyle = th.primary;
    ctx.beginPath(); ctx.arc(bx, by, 11 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.8 * sc; ctx.stroke();
    obj._bobHandle = { x: bx, y: by, pivX, pivY };
    ctx.restore();

    // Right side: alpha(t) graph + energy bar
    if (layers.showGraph !== false) {
      const tSpan = st.T * 2;
      const pts = [], ptsSmall = [];
      const N = 120;
      for (let i = 0; i <= N; i++) {
        const ti = (tSpan * i) / N;
        const s = Solver.evalPendulum(p, ti);
        pts.push({ x: ti, y: s.alphaDeg });
        if (p.compareGhost && p.alpha0Deg > 11) ptsSmall.push({ x: ti, y: s.alphaSmallDeg });
      }
      const series = [{ points: pts, color: th.primary, lineWidth: 2.3 }];
      if (ptsSmall.length) series.push({ points: ptsSmall, color: th.muted, lineWidth: 1.6, dashed: true });
      Rend.drawPlot(ctx, { x: w * 0.50, y: 50 * sc, w: w * 0.47, h: h - 134 * sc }, series, {
        theme: th, sc, title: 'Li độ góc α(t) (độ)',
        xMin: 0, xMax: tSpan, yMin: -p.alpha0Deg * 1.25, yMax: p.alpha0Deg * 1.25,
        xLabel: 't (s)', cursorX: t % tSpan, dots: [{ x: t % tSpan, y: st.alphaDeg, color: th.accent }]
      });
    }

    // Bottom readout
    if (layers.showResults !== false) {
      const nlNote = p.alpha0Deg > 10.5
        ? ` | T_chính xác = ${Core.fmtVi(st.T_exact, 3)} s (sai lệch +${Core.fmtVi(st.periodErrorPct, 2)}% so với góc nhỏ)`
        : ' (Dao động điều hòa góc nhỏ α₀ ≤ 10°)';
      const lines = [
        { text: `ℓ = ${Core.fmtVi(p.L, 2)} m | g = ${Core.fmtVi(p.g, 2)} m/s² | T₀ = 2π√(ℓ/g) = ${Core.fmtVi(st.T_small, 3)} s${nlNote}`, color: th.accent, bold: true },
        { text: `α = ${Core.fmtVi(st.alphaDeg, 1)}° | s = ${Core.fmtVi(st.s * 100, 1)} cm | v = ${Core.fmtVi(st.v, 2)} m/s | Lực căng T = ${Core.fmtVi(st.tension, 2)} N (Tₘₐₓ = ${Core.fmtVi(st.tensionMax, 2)} N)`, color: th.text },
        { text: `Wđ = ${Core.fmtVi(st.Wd * 1000, 1)} mJ | Wt = ${Core.fmtVi(st.Wt * 1000, 1)} mJ | W = ${Core.fmtVi(st.W * 1000, 1)} mJ — Kéo trực tiếp quả nặng để đổi góc α₀!`, color: th.tertiary }
      ];
      Rend.drawReadout(ctx, 16 * sc, h - 64 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  function getLocalHandles(obj) {
    return obj._bobHandle ? [{ role: 'bob', x: obj._bobHandle.x, y: obj._bobHandle.y }] : [];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'bob' || !obj._bobHandle) return false;
    const dx = lx - obj._bobHandle.pivX;
    const dy = Math.max(20, ly - obj._bobHandle.pivY);
    const deg = Core.clamp(Math.abs(Core.radToDeg(Math.atan2(dx, dy))), 2, 65);
    obj.params.alpha0Deg = Math.round(deg);
    Core.resetTime(obj);
    return true;
  }

  const controlSchema = [
    { id: 'L', label: 'Chiều dài dây ℓ (m)', defaultBasic: true },
    { id: 'alpha0Deg', label: 'Biên độ góc α₀ (°)', defaultBasic: true },
    { id: 'g', label: 'Gia tốc trọng trường g (m/s²)', defaultBasic: true },
    { id: 'forces', label: 'Bật/tắt lực căng T & phân tích P', defaultBasic: true },
    { id: 'm', label: 'Khối lượng quả nặng m (kg)', defaultBasic: false },
    { id: 'compareGhost', label: 'So sánh bóng ma góc nhỏ vs góc lớn', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('L')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Chiều dài dây ℓ', min: 0.2, max: 3.0, step: 0.1, value: p.L, unit: 'm',
        onCommit: commit, onChange: (v) => { obj.params.L = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('alpha0Deg')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ góc α₀', min: 2, max: 60, step: 1, value: p.alpha0Deg, unit: '°',
        onCommit: commit, onChange: (v) => { obj.params.alpha0Deg = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('g')) {
      body.appendChild(ui.createSelectChips('Gia tốc g (m/s²)', Core.G_PRESETS, p.g, (v) => {
        commit(); obj.params.g = Number(v); helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }
    if (visibleIds.has('forces')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(ui.createToggleBtn('Lực căng T', p.showTension, () => { commit(); obj.params.showTension = !obj.params.showTension; helpers.redraw(); helpers.rerenderPanel(); }, '#0284C7'));
      row.appendChild(ui.createToggleBtn('Pₜ & Pₙ', p.showWeightParts, () => { commit(); obj.params.showWeightParts = !obj.params.showWeightParts; helpers.redraw(); helpers.rerenderPanel(); }, '#EA580C'));
      body.appendChild(row);
    }
    if (visibleIds.has('m')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khối lượng m', min: 0.05, max: 2.0, step: 0.05, value: p.m, unit: 'kg',
        onCommit: commit, onChange: (v) => { obj.params.m = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('compareGhost')) {
      body.appendChild(ui.createToggleBtn(
        p.compareGhost ? '👻 So sánh góc nhỏ/lớn: BẬT' : '👻 So sánh góc nhỏ/lớn: TẮT',
        p.compareGhost, () => { commit(); obj.params.compareGhost = !obj.params.compareGhost; helpers.redraw(); helpers.rerenderPanel(); }, '#7C3AED'
      ));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '⏱️ OSC04: Con lắc đơn (Góc nhỏ & Góc lớn)',
    minW: 480, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
