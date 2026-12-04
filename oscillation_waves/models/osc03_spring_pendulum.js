/**
 * OSC03 — Con lắc lò xo (Nằm ngang & Thẳng đứng) (VL11 Bài 1, 5, 7)
 * Features realistic helical spring, distinction between natural length I and equilibrium O (Δl0 = mg/k),
 * stretch/compression zones when A > Δl0, toggleable forces (Fkv, Fdh, P), and direct draggable mass block!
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

  const ID = 'osc03_spring_pendulum';
  const SHAPE_ID = 'vl11_osc_03_spring_pendulum';

  function validateParams(raw) {
    const p = {
      orientation: 'horizontal', // 'horizontal' | 'vertical'
      m: 0.2,    // kg
      k: 20,     // N/m
      A: 0.08,   // m (8 cm)
      phiDeg: 0,
      g: 10,
      showFkv: true,
      showFdh: true,
      showP: true,
      ...(raw || {})
    };
    p.orientation = p.orientation === 'vertical' ? 'vertical' : 'horizontal';
    p.m = Core.clamp(p.m, 0.05, 5.0);
    p.k = Core.clamp(p.k, 5, 200);
    p.A = Core.clamp(p.A, 0.01, 0.25);
    p.phiDeg = Core.clamp(p.phiDeg, -180, 180);
    p.g = Core.clamp(p.g, 1, 20);
    p.showFkv = p.showFkv !== false;
    p.showFdh = p.showFdh !== false;
    p.showP = p.showP !== false;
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
      time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, { orientation: obj.params ? obj.params.orientation : 'horizontal' }, true);
    const st = Solver.evalSpring({ ...obj.params, phiRad: Core.degToRad(obj.params.phiDeg) }, 0);
    obj.tMax = st.T * 3;
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    const st = Solver.evalSpring({ ...obj.params, phiRad: Core.degToRad(obj.params.phiDeg) }, 0);
    obj.tMax = st.T * 3;
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 680, h = obj.h || 420;
    const sc = Math.min(w / 680, h / 420);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const phiRad = Core.degToRad(p.phiDeg);
    const st = Solver.evalSpring({ ...p, phiRad }, t);
    obj.tMax = st.T * 3;

    const title = p.orientation === 'vertical'
      ? '🌀 OSC03 — Con lắc lò xo thẳng đứng (Δℓ₀ = mg/k)'
      : '🌀 OSC03 — Con lắc lò xo nằm ngang (T = 2π√(m/k))';
    Rend.drawFrame(ctx, w, h, title, th, sc, `T = ${Core.fmtVi(st.T, 2)} s | t = ${t.toFixed(2)} s`);

    const plotBox = { x: w * 0.50, y: 50 * sc, w: w * 0.47, h: h - 134 * sc };

    ctx.save();
    if (p.orientation === 'horizontal') {
      const wallX = 36 * sc, trackY = 195 * sc;
      const eqX = wallX + 145 * sc;
      const pxPerM = (100 * sc) / Math.max(0.12, p.A * 1.15);
      const bx = eqX + st.x * pxPerM;
      const bw = 38 * sc, bh = 32 * sc;

      // Wall & floor
      Rend.drawHatchedWall(ctx, wallX, trackY - 58 * sc, wallX, trackY + 26 * sc, 'left', th, sc);
      Rend.drawHatchedWall(ctx, wallX, trackY + bh * 0.5 + 2 * sc, w * 0.47, trackY + bh * 0.5 + 2 * sc, 'bottom', th, sc);

      // Axis Ox & marks (-A, O, +A)
      const aPx = p.A * pxPerM;
      Rend.drawVectorArrow(ctx, eqX - aPx - 16 * sc, trackY + 46 * sc, eqX + aPx + 24 * sc, trackY + 46 * sc, { color: th.axis, lineWidth: 1.5, sc, label: 'x', labelDx: 8, labelDy: 0, halo: th.halo });
      ctx.strokeStyle = th.guide; ctx.setLineDash([3 * sc, 3 * sc]); ctx.lineWidth = 1.1 * sc;
      [[-aPx, '-A'], [0, 'O'], [aPx, '+A']].forEach(([dx, lbl]) => {
        ctx.beginPath(); ctx.moveTo(eqX + dx, trackY - 34 * sc); ctx.lineTo(eqX + dx, trackY + 46 * sc); ctx.stroke();
        ctx.fillStyle = dx === 0 ? th.accent : th.muted;
        ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(lbl, eqX + dx, trackY + 51 * sc);
      });
      ctx.setLineDash([]);

      // Helical spring
      Rend.drawSpringCoil(ctx, wallX, trackY, bx - bw * 0.5, trackY, 11, 10 * sc, st.isCompressed ? th.secondary : th.primary, 2.2 * sc);

      // Mass block
      Rend.roundRectPath(ctx, bx - bw * 0.5, trackY - bh * 0.5, bw, bh, 6 * sc);
      ctx.fillStyle = th.primary; ctx.fill();
      ctx.strokeStyle = th.text; ctx.lineWidth = 1.6 * sc; ctx.stroke();
      ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('m', bx, trackY);

      // Forces
      if (layers.showVectors !== false) {
        const fScale = (66 * sc) / Math.max(0.5, st.FdhMax);
        if (p.showFkv && Math.abs(st.Fkv) > 1e-3) {
          Rend.drawVectorArrow(ctx, bx, trackY - bh * 0.5 - 10 * sc, bx + st.Fkv * fScale, trackY - bh * 0.5 - 10 * sc, {
            color: th.secondary, lineWidth: 2.4, sc, label: 'Fₖᵥ = Fđₕ', labelDy: -11, halo: th.halo
          });
        }
        const vLen = (st.v / Math.max(1e-6, st.vMax)) * 54 * sc;
        if (Math.abs(vLen) > 4) {
          Rend.drawVectorArrow(ctx, bx, trackY - bh * 0.5 - 28 * sc, bx + vLen, trackY - bh * 0.5 - 28 * sc, {
            color: th.accent, lineWidth: 2.1, sc, label: 'v', labelDy: -10, halo: th.halo
          });
        }
      }
      obj._blockHandle = { x: bx, y: trackY, eqX, pxPerM, vertical: false };
    } else {
      // VERTICAL SPRING PENDULUM
      const ceilY = 54 * sc, springX = 160 * sc;
      const maxSpanM = Math.max(0.18, st.dl0 + p.A * 1.25);
      const pxPerM = (135 * sc) / maxSpanM;
      const natY = ceilY + 82 * sc;          // Point I: natural length l0
      const eqY = natY + st.dl0 * pxPerM;    // Point O: equilibrium (l0 + dl0)
      const by = eqY + st.x * pxPerM;        // Current mass position (Ox downward!)
      const bw = 34 * sc, bh = 30 * sc;

      Rend.drawHatchedWall(ctx, springX - 54 * sc, ceilY, springX + 54 * sc, ceilY, 'top', th, sc);

      // Vertical downward axis Ox on left
      const axX = 76 * sc;
      Rend.drawVectorArrow(ctx, axX, natY - 22 * sc, axX, Math.min(h - 90 * sc, eqY + p.A * pxPerM + 26 * sc), {
        color: th.axis, lineWidth: 1.5, sc, label: 'x', labelDx: 0, labelDy: 12, halo: th.halo
      });

      // Highlight compression zone (above I) if A > dl0
      const topY = eqY - p.A * pxPerM;
      if (p.A > st.dl0 + 1e-4) {
        ctx.fillStyle = th.isTv3 ? 'rgba(255,152,0,0.22)' : 'rgba(251,146,60,0.18)';
        ctx.fillRect(springX - 38 * sc, topY, 76 * sc, natY - topY);
        ctx.fillStyle = th.secondary;
        ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('Vùng nén', springX + 42 * sc, (topY + natY) * 0.5);
      }

      // Guide marks I (l0), O (VTCB), -A, +A
      ctx.strokeStyle = th.guide; ctx.setLineDash([3 * sc, 3 * sc]); ctx.lineWidth = 1.1 * sc;
      [
        [natY, 'I (ℓ₀)', th.tertiary],
        [eqY, 'O (VTCB)', th.accent],
        [eqY - p.A * pxPerM, '-A', th.muted],
        [eqY + p.A * pxPerM, '+A', th.muted]
      ].forEach(([yy, lbl, col]) => {
        ctx.beginPath(); ctx.moveTo(axX, yy); ctx.lineTo(springX + 38 * sc, yy); ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText(lbl, axX - 5 * sc, yy);
      });
      ctx.setLineDash([]);

      // Spring coil
      Rend.drawSpringCoil(ctx, springX, ceilY, springX, by - bh * 0.5, 11, 10 * sc, st.isCompressed ? th.secondary : th.primary, 2.2 * sc);

      // Mass block
      Rend.roundRectPath(ctx, springX - bw * 0.5, by - bh * 0.5, bw, bh, 6 * sc);
      ctx.fillStyle = th.primary; ctx.fill();
      ctx.strokeStyle = th.text; ctx.lineWidth = 1.6 * sc; ctx.stroke();
      ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('m', springX, by);

      // Force vectors: P (down), F_dh = -k(dl0 + x) (up when stretched, down when compressed), F_kv = -kx
      if (layers.showVectors !== false) {
        const fScale = (48 * sc) / Math.max(0.5, st.FdhMax);
        if (p.showP) {
          Rend.drawVectorArrow(ctx, springX - 10 * sc, by, springX - 10 * sc, by + p.m * p.g * fScale, {
            color: th.accent, lineWidth: 2.2, sc, label: 'P', labelDx: -12, labelDy: 0, halo: th.halo
          });
        }
        if (p.showFdh && Math.abs(st.Fdh) > 1e-3) {
          Rend.drawVectorArrow(ctx, springX + 10 * sc, by, springX + 10 * sc, by + st.Fdh * fScale, {
            color: th.secondary, lineWidth: 2.3, sc, label: 'Fđₕ', labelDx: 16, labelDy: 0, halo: th.halo
          });
        }
        if (p.showFkv && Math.abs(st.Fkv) > 1e-3) {
          Rend.drawVectorArrow(ctx, springX + 34 * sc, by, springX + 34 * sc, by + st.Fkv * fScale, {
            color: th.tertiary, lineWidth: 2.0, dashed: true, sc, label: 'Fₖᵥ', labelDx: 15, labelDy: 0, halo: th.halo
          });
        }
      }
      obj._blockHandle = { x: springX, y: by, eqY, pxPerM, vertical: true };
    }
    ctx.restore();

    // Right side: x(t) and F_dh(t) live plot
    if (layers.showGraph !== false) {
      const tSpan = st.T * 2;
      const ptsX = [], ptsF = [];
      const N = 140;
      for (let i = 0; i <= N; i++) {
        const ti = (tSpan * i) / N;
        const s = Solver.evalSpring({ ...p, phiRad }, ti);
        ptsX.push({ x: ti, y: s.x * 100 }); // cm
        ptsF.push({ x: ti, y: s.Fdh });     // N
      }
      const topH = (plotBox.h - 8 * sc) * 0.5;
      Rend.drawPlot(ctx, { x: plotBox.x, y: plotBox.y, w: plotBox.w, h: topH }, [{ points: ptsX, color: th.primary }], {
        theme: th, sc, title: 'Li độ x(t) (cm)', xMin: 0, xMax: tSpan, yMin: -p.A * 120, yMax: p.A * 120,
        cursorX: t % tSpan, dots: [{ x: t % tSpan, y: st.x * 100, color: th.accent }], showXBounds: false, padB: 6
      });
      const fBound = Math.max(1, st.FdhMax * 1.2);
      Rend.drawPlot(ctx, { x: plotBox.x, y: plotBox.y + topH + 8 * sc, w: plotBox.w, h: topH }, [{ points: ptsF, color: th.secondary }], {
        theme: th, sc, title: 'Lực đàn hồi Fđₕ(t) (N)', xMin: 0, xMax: tSpan, yMin: -fBound, yMax: fBound,
        xLabel: 't (s)', cursorX: t % tSpan, dots: [{ x: t % tSpan, y: st.Fdh, color: th.secondary }]
      });
    }

    // Bottom readout
    if (layers.showResults !== false) {
      const lines = [
        { text: `m = ${Core.fmtVi(p.m, 2)} kg | k = ${Core.fmtVi(p.k, 0)} N/m | ω = ${Core.fmtVi(st.omega, 2)} rad/s | T = ${Core.fmtVi(st.T, 2)} s | Δℓ₀ = ${Core.fmtVi(st.dl0 * 100, 1)} cm`, color: th.accent, bold: true },
        { text: `x = ${Core.fmtVi(st.x * 100, 2)} cm | Fₖᵥ = ${Core.fmtVi(st.Fkv, 2)} N | Fđₕ = ${Core.fmtVi(st.Fdh, 2)} N (Max: ${Core.fmtVi(st.FdhMax, 2)} N, Min: ${Core.fmtVi(st.FdhMin, 2)} N)`, color: th.text },
        { text: p.orientation === 'vertical'
          ? `Trạng thái lò xo: ${st.isCompressed ? 'ĐANG NÉN' : 'ĐANG DÃN'} | tₙₑₙ/T = ${Core.fmtVi(st.tCompressed / st.T, 3)} (${Core.fmtVi(st.tCompressed, 2)} s) — Kéo vật m để đổi A!`
          : `Năng lượng W = ${Core.fmtVi(st.W * 1000, 1)} mJ (Wđ = ${Core.fmtVi(st.Wd * 1000, 1)} mJ, Wt = ${Core.fmtVi(st.Wt * 1000, 1)} mJ) — Kéo vật m để đổi A!`, color: th.tertiary }
      ];
      Rend.drawReadout(ctx, 16 * sc, h - 64 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  function getLocalHandles(obj) {
    return obj._blockHandle ? [{ role: 'mass_block', x: obj._blockHandle.x, y: obj._blockHandle.y }] : [];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'mass_block' || !obj._blockHandle) return false;
    const h = obj._blockHandle;
    const dispM = h.vertical ? (ly - h.eqY) / h.pxPerM : (lx - h.eqX) / h.pxPerM;
    obj.params.A = Core.clamp(Math.abs(dispM), 0.01, 0.25);
    obj.params.phiDeg = dispM >= 0 ? 0 : 180;
    Core.resetTime(obj);
    return true;
  }

  const controlSchema = [
    { id: 'orientation', label: 'Phương con lắc (Ngang / Đứng)', defaultBasic: true },
    { id: 'm', label: 'Khối lượng m (kg)', defaultBasic: true },
    { id: 'k', label: 'Độ cứng lò xo k (N/m)', defaultBasic: true },
    { id: 'A', label: 'Biên độ A (cm)', defaultBasic: true },
    { id: 'forces', label: 'Bật/tắt từng vectơ lực (Fkv, Fđh, P)', defaultBasic: true },
    { id: 'phiDeg', label: 'Pha ban đầu φ₀ (°)', defaultBasic: false },
    { id: 'g', label: 'Gia tốc trọng trường g (m/s²)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('orientation')) {
      body.appendChild(ui.createSelectChips('Cấu hình con lắc', [
        { key: 'horizontal', label: '↔ Nằm ngang' },
        { key: 'vertical', label: '↕ Thẳng đứng' }
      ], p.orientation, (k) => { commit(); obj.params.orientation = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('m')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khối lượng m', min: 0.05, max: 2.0, step: 0.05, value: p.m, unit: 'kg',
        onCommit: commit, onChange: (v) => { obj.params.m = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('k')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Độ cứng lò xo k', min: 5, max: 150, step: 5, value: p.k, unit: 'N/m',
        onCommit: commit, onChange: (v) => { obj.params.k = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('A')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ A', min: 1, max: 20, step: 0.5, value: Number((p.A * 100).toFixed(1)), unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.A = v / 100; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('forces')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      row.appendChild(ui.createToggleBtn('Fₖᵥ', p.showFkv, () => { commit(); obj.params.showFkv = !obj.params.showFkv; helpers.redraw(); helpers.rerenderPanel(); }, '#0F766E'));
      row.appendChild(ui.createToggleBtn('Fđₕ', p.showFdh, () => { commit(); obj.params.showFdh = !obj.params.showFdh; helpers.redraw(); helpers.rerenderPanel(); }, '#EA580C'));
      row.appendChild(ui.createToggleBtn('P', p.showP, () => { commit(); obj.params.showP = !obj.params.showP; helpers.redraw(); helpers.rerenderPanel(); }, '#D97706'));
      body.appendChild(row);
    }
    if (visibleIds.has('phiDeg')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Pha ban đầu φ₀', min: -180, max: 180, step: 15, value: p.phiDeg, unit: '°',
        onCommit: commit, onChange: (v) => { obj.params.phiDeg = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('g')) {
      body.appendChild(ui.createSelectChips('Gia tốc g (m/s²)', Core.G_PRESETS, p.g, (v) => {
        commit(); obj.params.g = Number(v); helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '🌀 OSC03: Con lắc lò xo (Ngang & Đứng)',
    minW: 480, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
