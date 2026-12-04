/**
 * OSC02 — Vận tốc, Gia tốc & Đồng bộ 3 Đồ thị (x–t, v–t, a–t) + Elip độc lập thời gian (VL11 Bài 2, 3, 4)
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

  const ID = 'osc02_xva_graphs';
  const SHAPE_ID = 'vl11_osc_02_xva_graphs';

  const VIEW_MODES = [
    { key: 'xva_3', label: '3 Đồ thị x–v–a' },
    { key: 'phase_space', label: 'Elip (v–x) & Đoạn (a–x)' },
    { key: 'compare_2', label: 'So sánh 2 dao động Δφ' }
  ];

  function validateParams(raw) {
    const p = {
      viewMode: 'xva_3',
      A: 5,
      T: 2.0,
      phiDeg: 0,
      A2: 4,
      deltaPhiDeg: 90,
      hideEquation: false,
      ...(raw || {})
    };
    if (!['xva_3', 'phase_space', 'compare_2'].includes(p.viewMode)) p.viewMode = 'xva_3';
    p.A = Core.clamp(p.A, 1, 15);
    p.T = Core.clamp(p.T, 0.5, 6);
    p.phiDeg = Core.clamp(p.phiDeg, -180, 180);
    p.A2 = Core.clamp(p.A2, 1, 15);
    p.deltaPhiDeg = Core.clamp(p.deltaPhiDeg, -180, 180);
    p.hideEquation = Boolean(p.hideEquation);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 700, h = 440;
    return {
      type: 'osc_wave_lab', isOscWaveLab: true,
      modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5,
      w, h, minW: 500, minH: 340, angle: 0, allowRotate: false,
      teachMode: 'explain', colorScheme: 'auto', isRunning: false, loopTime: true,
      time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, {}, true);
    obj.tMax = obj.params.T * 2;
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    obj.tMax = obj.params.T * 2;
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 700, h = obj.h || 440;
    const sc = Math.min(w / 700, h / 440);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const omega = Core.TWO_PI / p.T;
    const phiRad = Core.degToRad(p.phiDeg);
    const st = Solver.evalSHM(p.A, omega, phiRad, t);
    obj.tMax = p.T * 2;

    Rend.drawFrame(ctx, w, h, '📈 OSC02 — Vận tốc, Gia tốc & Hệ thức độc lập (x, v, a)', th, sc, `t = ${t.toFixed(2)} s`);

    // Top live 1D particle strip with x, v, a vectors
    const stripY = 58 * sc;
    const stripX0 = 90 * sc, stripX1 = w - 90 * sc;
    const stripMid = (stripX0 + stripX1) * 0.5;
    const halfSpan = (stripX1 - stripX0) * 0.44;
    const px = stripMid + (st.x / p.A) * halfSpan;

    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 1.6 * sc;
    ctx.beginPath(); ctx.moveTo(stripX0, stripY); ctx.lineTo(stripX1, stripY); ctx.stroke();
    ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(`-${Core.fmt(p.A, 0)}`, stripMid - halfSpan, stripY + 6 * sc);
    ctx.fillText('O', stripMid, stripY + 6 * sc);
    ctx.fillText(`+${Core.fmt(p.A, 0)}`, stripMid + halfSpan, stripY + 6 * sc);

    if (layers.showVectors !== false) {
      const vLen = (st.v / Math.max(1e-6, st.vMax)) * 68 * sc;
      const aLen = (st.a / Math.max(1e-6, st.aMax)) * 68 * sc;
      if (Math.abs(vLen) > 4) Rend.drawVectorArrow(ctx, px, stripY - 12 * sc, px + vLen, stripY - 12 * sc, { color: th.accent, lineWidth: 2.2, sc, label: 'v', labelDy: -10, halo: th.halo });
      if (Math.abs(aLen) > 4) Rend.drawVectorArrow(ctx, px, stripY + 12 * sc, px + aLen, stripY + 12 * sc, { color: th.secondary, lineWidth: 2.2, sc, label: 'a', labelDy: 12, halo: th.halo });
    }
    ctx.fillStyle = th.primary;
    ctx.beginPath(); ctx.arc(px, stripY, 6 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.bg; ctx.lineWidth = 1.6 * sc; ctx.stroke();
    ctx.restore();

    const bodyTop = 86 * sc;
    const bodyH = h - bodyTop - 64 * sc;
    const tSpan = p.T * 2;
    const N = 150;

    if (p.viewMode === 'xva_3') {
      const gap = 6 * sc;
      const eachH = (bodyH - gap * 2) / 3;
      const ptsX = [], ptsV = [], ptsA = [];
      for (let i = 0; i <= N; i++) {
        const ti = (tSpan * i) / N;
        const s = Solver.evalSHM(p.A, omega, phiRad, ti);
        ptsX.push({ x: ti, y: s.x });
        ptsV.push({ x: ti, y: s.v });
        ptsA.push({ x: ti, y: s.a });
      }
      Rend.drawPlot(ctx, { x: 16 * sc, y: bodyTop, w: w - 32 * sc, h: eachH }, [{ points: ptsX, color: th.primary }], {
        theme: th, sc, title: 'x(t) (cm) — Li độ', xMin: 0, xMax: tSpan, yMin: -st.A * 1.2, yMax: st.A * 1.2,
        cursorX: t % tSpan, dots: [{ x: t % tSpan, y: st.x, color: th.primary }], showXBounds: false, padB: 6
      });
      Rend.drawPlot(ctx, { x: 16 * sc, y: bodyTop + eachH + gap, w: w - 32 * sc, h: eachH }, [{ points: ptsV, color: th.accent }], {
        theme: th, sc, title: 'v(t) (cm/s) — Sớm pha π/2 so với x', xMin: 0, xMax: tSpan, yMin: -st.vMax * 1.2, yMax: st.vMax * 1.2,
        cursorX: t % tSpan, dots: [{ x: t % tSpan, y: st.v, color: th.accent }], showXBounds: false, padB: 6
      });
      Rend.drawPlot(ctx, { x: 16 * sc, y: bodyTop + (eachH + gap) * 2, w: w - 32 * sc, h: eachH }, [{ points: ptsA, color: th.secondary }], {
        theme: th, sc, title: 'a(t) = -ω²x (cm/s²) — Ngược pha π so với x', xMin: 0, xMax: tSpan, yMin: -st.aMax * 1.2, yMax: st.aMax * 1.2,
        xLabel: 't (s)', cursorX: t % tSpan, dots: [{ x: t % tSpan, y: st.a, color: th.secondary }]
      });
    } else if (p.viewMode === 'phase_space') {
      const halfW = (w - 42 * sc) * 0.5;
      const ellPts = [], linePts = [];
      for (let i = 0; i <= 120; i++) {
        const ang = (Core.TWO_PI * i) / 120;
        ellPts.push({ x: p.A * Math.cos(ang), y: -st.vMax * Math.sin(ang) });
      }
      linePts.push({ x: -p.A, y: st.aMax }, { x: p.A, y: -st.aMax });
      Rend.drawPlot(ctx, { x: 16 * sc, y: bodyTop, w: halfW, h: bodyH }, [{ points: ellPts, color: th.accent, lineWidth: 2.3 }], {
        theme: th, sc, title: 'Đồ thị (v–x): Elip  (x/A)² + (v/vₘₐₓ)² = 1',
        xMin: -p.A * 1.2, xMax: p.A * 1.2, yMin: -st.vMax * 1.2, yMax: st.vMax * 1.2,
        xLabel: 'x (cm)', dots: [{ x: st.x, y: st.v, color: th.primary, r: 5 }]
      });
      Rend.drawPlot(ctx, { x: 26 * sc + halfW, y: bodyTop, w: halfW, h: bodyH }, [{ points: linePts, color: th.secondary, lineWidth: 2.5 }], {
        theme: th, sc, title: 'Đồ thị (a–x): Đoạn thẳng  a = -ω²x',
        xMin: -p.A * 1.2, xMax: p.A * 1.2, yMin: -st.aMax * 1.2, yMax: st.aMax * 1.2,
        xLabel: 'x (cm)', dots: [{ x: st.x, y: st.a, color: th.accent, r: 5 }]
      });
    } else {
      // Compare 2 oscillations separated by deltaPhiDeg
      const dPhiRad = Core.degToRad(p.deltaPhiDeg);
      const pts1 = [], pts2 = [];
      for (let i = 0; i <= N; i++) {
        const ti = (tSpan * i) / N;
        pts1.push({ x: ti, y: p.A * Math.cos(omega * ti + phiRad) });
        pts2.push({ x: ti, y: p.A2 * Math.cos(omega * ti + phiRad + dPhiRad) });
      }
      const maxA = Math.max(p.A, p.A2) * 1.2;
      const st2 = Solver.evalSHM(p.A2, omega, phiRad + dPhiRad, t);
      Rend.drawPlot(ctx, { x: 16 * sc, y: bodyTop, w: w - 32 * sc, h: bodyH }, [
        { points: pts1, color: th.primary, lineWidth: 2.3 },
        { points: pts2, color: th.secondary, lineWidth: 2.3, dashed: false }
      ], {
        theme: th, sc,
        title: `So sánh 2 dao động: x₁ (xanh) & x₂ (cam) — Độ lệch pha Δφ = ${Core.fmtPiAngle(dPhiRad)} (${Math.round(p.deltaPhiDeg)}°)`,
        xMin: 0, xMax: tSpan, yMin: -maxA, yMax: maxA, xLabel: 't (s)',
        cursorX: t % tSpan,
        dots: [{ x: t % tSpan, y: st.x, color: th.primary }, { x: t % tSpan, y: st2.x, color: th.secondary }]
      });
    }

    if (layers.showResults !== false) {
      const indep = (st.x / st.A) ** 2 + (st.v / st.vMax) ** 2;
      const lines = p.hideEquation
        ? [{ text: '🧪 Chế độ Đọc đồ thị (Bài 4): Học sinh tự đọc A, T, φ₀ từ đồ thị rồi tắt ẩn phương trình để đối chiếu!', color: th.accent, bold: true }]
        : [
            { text: `x = ${Core.fmtVi(st.x, 2)} cm | v = ${Core.fmtVi(st.v, 2)} cm/s (vₘₐₓ = ${Core.fmtVi(st.vMax, 1)}) | a = ${Core.fmtVi(st.a, 1)} cm/s² (aₘₐₓ = ${Core.fmtVi(st.aMax, 1)})`, color: th.accent, bold: true },
            { text: `Hệ thức độc lập: (x/A)² + (v/vₘₐₓ)² = ${Core.fmtVi(indep, 3)} = 1  |  a/x = -ω² = -${Core.fmtVi(omega * omega, 2)} s⁻²`, color: th.text }
          ];
      Rend.drawReadout(ctx, 16 * sc, h - 54 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'viewMode', label: 'Chế độ đồ thị', defaultBasic: true },
    { id: 'A', label: 'Biên độ A (cm)', defaultBasic: true },
    { id: 'T', label: 'Chu kì T (s)', defaultBasic: true },
    { id: 'phiDeg', label: 'Pha ban đầu φ₀ (°)', defaultBasic: true },
    { id: 'deltaPhiDeg', label: 'Độ lệch pha Δφ (2 dao động)', defaultBasic: false },
    { id: 'A2', label: 'Biên độ A₂ (cm)', defaultBasic: false },
    { id: 'hideEquation', label: 'Chế độ Bài tập đọc đồ thị (Ẩn số liệu)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('viewMode')) {
      body.appendChild(ui.createSelectChips('Chế độ hiển thị', VIEW_MODES, p.viewMode, (k) => {
        commit(); obj.params.viewMode = k; helpers.redraw(); helpers.rerenderPanel();
      }, 1));
    }
    if (visibleIds.has('A')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ A', min: 1, max: 15, step: 0.5, value: p.A, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.A = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('T')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Chu kì T', min: 0.5, max: 6, step: 0.1, value: p.T, unit: 's',
        onCommit: commit, onChange: (v) => { obj.params.T = v; obj.tMax = v * 2; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('phiDeg')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Pha ban đầu φ₀', min: -180, max: 180, step: 15, value: p.phiDeg,
        fmt: (v) => `${v}° (${Core.fmtPiAngle(Core.degToRad(v))})`,
        onCommit: commit, onChange: (v) => { obj.params.phiDeg = v; helpers.redraw(); }
      }));
    }
    if (p.viewMode === 'compare_2' && visibleIds.has('deltaPhiDeg')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Độ lệch pha Δφ = φ₂ − φ₁', min: -180, max: 180, step: 15, value: p.deltaPhiDeg,
        fmt: (v) => `${v}° (${Core.fmtPiAngle(Core.degToRad(v))})`,
        onCommit: commit, onChange: (v) => { obj.params.deltaPhiDeg = v; helpers.redraw(); }
      }));
    }
    if (p.viewMode === 'compare_2' && visibleIds.has('A2')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ A₂', min: 1, max: 15, step: 0.5, value: p.A2, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.A2 = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('hideEquation')) {
      body.appendChild(ui.createToggleBtn(
        p.hideEquation ? '🙈 Ẩn đáp số (Bài tập): BẬT' : '👁 Hiện đầy đủ đáp số',
        p.hideEquation, () => { commit(); obj.params.hideEquation = !obj.params.hideEquation; helpers.redraw(); helpers.rerenderPanel(); }, '#D97706'
      ));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '📈 OSC02: Đồ thị (x, v, a) & Hệ thức độc lập',
    minW: 500, minH: 340, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    controlSchema, renderControls
  };
});
