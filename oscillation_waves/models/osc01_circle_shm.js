/**
 * OSC01 — Đường tròn pha & Dao động điều hòa (VL11 Bài 1, 2, 4)
 * Links uniform circular motion (rotating phasor M) with 1D projection P(x) on Ox and live x(t) curve,
 * PLUS interactive shortest-time arc solver (x1 -> x2) with draggable handles M, P1, P2!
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

  const ID = 'osc01_circle_shm';
  const SHAPE_ID = 'vl11_osc_01_circle_shm';

  const PRESETS = {
    basic: { label: 'Cơ bản (φ = 0)', A: 6, T: 2.0, phiDeg: 0, showTimeArc: false, x1: 0, dir1: 1, x2: 3, dir2: 1 },
    phase: { label: 'Pha φ = -π/3', A: 6, T: 2.0, phiDeg: -60, showTimeArc: false, x1: 3, dir1: 1, x2: 6, dir2: -1 },
    arc_time: { label: 'Bài toán Δt (x₁→x₂)', A: 6, T: 2.0, phiDeg: -90, showTimeArc: true, x1: 0, dir1: 1, x2: 3, dir2: 1 },
    quadrature: { label: 'Từ -A/2 → +A√3/2', A: 6, T: 2.0, phiDeg: -120, showTimeArc: true, x1: -3, dir1: 1, x2: 5.2, dir2: 1 }
  };

  function validateParams(raw) {
    const p = {
      preset: 'basic',
      A: 6,        // cm
      T: 2.0,      // s
      phiDeg: 0,   // deg
      showTimeArc: false,
      showSpecialMarks: true,
      x1: 0,
      dir1: 1,
      x2: 3,
      dir2: 1,
      ...(raw || {})
    };
    p.A = Core.clamp(p.A, 1, 20);
    p.T = Core.clamp(p.T, 0.4, 8.0);
    p.phiDeg = Core.clamp(p.phiDeg, -180, 180);
    p.x1 = Core.clamp(p.x1, -p.A, p.A);
    p.x2 = Core.clamp(p.x2, -p.A, p.A);
    p.dir1 = p.dir1 >= 0 ? 1 : -1;
    p.dir2 = p.dir2 >= 0 ? 1 : -1;
    p.showTimeArc = Boolean(p.showTimeArc);
    p.showSpecialMarks = p.showSpecialMarks !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 700, h = 410;
    return {
      type: 'osc_wave_lab',
      isOscWaveLab: true,
      modelKey: ID,
      shapeId: SHAPE_ID,
      schemaVersion: 1,
      x: (cx || 400) - w * 0.5,
      y: (cy || 260) - h * 0.5,
      w, h, minW: 480, minH: 300,
      angle: 0, allowRotate: false,
      teachMode: 'explain',
      colorScheme: 'auto',
      isRunning: false,
      loopTime: true,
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
    obj.tMax = Math.max(2, obj.params.T * 2);
    return Core.stepOscTime(obj, dt);
  }

  function getLayout(obj) {
    const w = obj.w || 700, h = obj.h || 410;
    const sc = Math.min(w / 700, h / 410);
    const R = Math.min(w * 0.165, (h - 140 * sc) * 0.44);
    const circCx = 24 * sc + R + 24 * sc;
    const circCy = 52 * sc + R + 16 * sc;
    const plotBox = {
      x: circCx + R + 34 * sc,
      y: 48 * sc,
      w: Math.max(180 * sc, w - (circCx + R + 50 * sc)),
      h: Math.max(150 * sc, R * 2 + 24 * sc)
    };
    return { w, h, sc, R, circCx, circCy, plotBox };
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const lay = getLayout(obj);
    const { w, h, sc, R, circCx, circCy, plotBox } = lay;
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const omega = Core.TWO_PI / p.T;
    const phiRad = Core.degToRad(p.phiDeg);
    const st = Solver.evalSHM(p.A, omega, phiRad, t);
    obj.tMax = p.T * 2;

    Rend.drawFrame(ctx, w, h, '⭕ OSC01 — Đường tròn pha & Dao động điều hòa', th, sc, `t = ${t.toFixed(2)} s`);

    // 1. Reference circle & axes
    ctx.save();
    ctx.strokeStyle = th.axis;
    ctx.lineWidth = 1.6 * sc;
    ctx.beginPath();
    ctx.arc(circCx, circCy, R, 0, Core.TWO_PI);
    ctx.stroke();

    // Ox (horizontal) and Oy (vertical) axes
    Rend.drawVectorArrow(ctx, circCx - R - 18 * sc, circCy, circCx + R + 22 * sc, circCy, { color: th.axis, lineWidth: 1.5, sc, label: 'x', labelDx: 9, labelDy: 0, halo: th.halo });
    ctx.strokeStyle = th.guide;
    ctx.lineWidth = 1 * sc;
    ctx.setLineDash([4 * sc, 3 * sc]);
    ctx.beginPath();
    ctx.moveTo(circCx, circCy - R - 14 * sc);
    ctx.lineTo(circCx, circCy + R + 14 * sc);
    ctx.stroke();
    ctx.setLineDash([]);

    // Special positions marks (-A, -A/2, 0, +A/2, +A)
    ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = th.muted;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'right';
    ctx.fillText('-A', circCx - R - 5 * sc, circCy + 5 * sc);
    ctx.textAlign = 'left';
    ctx.fillText('+A', circCx + R + 5 * sc, circCy + 5 * sc);
    ctx.fillText('O', circCx + 5 * sc, circCy + 5 * sc);
    if (p.showSpecialMarks && layers.showGuides !== false) {
      [-0.866, -0.5, 0.5, 0.866].forEach((frac) => {
        const px = circCx + frac * R;
        ctx.strokeStyle = th.grid;
        ctx.lineWidth = 1 * sc;
        ctx.beginPath();
        ctx.moveTo(px, circCy - 4 * sc);
        ctx.lineTo(px, circCy + 4 * sc);
        ctx.stroke();
      });
    }

    // 2. Optional shortest-time arc solver (M1 -> M2)
    let arcRes = null;
    if (p.showTimeArc) {
      arcRes = Solver.solveCircleTime(p.A, omega, p.x1, p.dir1, p.x2, p.dir2);
      // Draw shaded sector CCW from phi1 to phi1 + dPhi (note canvas Y is flipped: y = cy - R*sin(phi))
      ctx.save();
      ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.22)' : 'rgba(250,204,21,0.20)';
      ctx.beginPath();
      ctx.moveTo(circCx, circCy);
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const a = arcRes.phi1 + (arcRes.dPhi * i) / steps;
        ctx.lineTo(circCx + R * Math.cos(a), circCy - R * Math.sin(a));
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 2.4 * sc;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = arcRes.phi1 + (arcRes.dPhi * i) / steps;
        const gx = circCx + R * Math.cos(a), gy = circCy - R * Math.sin(a);
        if (i === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
      }
      ctx.stroke();
      ctx.restore();

      const m1x = circCx + R * Math.cos(arcRes.phi1), m1y = circCy - R * Math.sin(arcRes.phi1);
      const m2x = circCx + R * Math.cos(arcRes.phi2), m2y = circCy - R * Math.sin(arcRes.phi2);
      const p1x = circCx + (arcRes.x1 / p.A) * R;
      const p2x = circCx + (arcRes.x2 / p.A) * R;
      // Projections
      ctx.strokeStyle = th.secondary;
      ctx.setLineDash([3 * sc, 3 * sc]);
      ctx.lineWidth = 1.2 * sc;
      ctx.beginPath(); ctx.moveTo(m1x, m1y); ctx.lineTo(p1x, circCy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(m2x, m2y); ctx.lineTo(p2x, circCy); ctx.stroke();
      ctx.setLineDash([]);
      Rend.drawDragHandle(ctx, m1x, m1y, 'M₁', th.tertiary, th, sc);
      Rend.drawDragHandle(ctx, m2x, m2y, 'M₂', th.secondary, th, sc);
      obj._hM1 = { x: m1x, y: m1y };
      obj._hM2 = { x: m2x, y: m2y };
    } else {
      obj._hM1 = null;
      obj._hM2 = null;
    }

    // 3. Rotating phasor OM & projection P(x)
    const mx = circCx + R * Math.cos(st.phase);
    const my = circCy - R * Math.sin(st.phase);
    const px = circCx + (st.x / p.A) * R;

    // Guide line M -> P
    if (layers.showGuides !== false) {
      ctx.strokeStyle = th.primary;
      ctx.lineWidth = 1.4 * sc;
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(px, circCy); ctx.stroke();
      ctx.setLineDash([]);
    }
    // Rotating radius vector OM
    Rend.drawVectorArrow(ctx, circCx, circCy, mx, my, { color: th.primary, lineWidth: 2.3, sc, halo: th.halo });
    // Velocity tangent vector at M or projection velocity on Ox
    if (layers.showVectors !== false) {
      const vLen = (st.v / Math.max(1e-6, st.vMax)) * R * 0.48;
      if (Math.abs(vLen) > 4) {
        Rend.drawVectorArrow(ctx, px, circCy + 16 * sc, px + vLen, circCy + 16 * sc, {
          color: th.accent, lineWidth: 2.2, sc, label: 'v', labelDy: 12, halo: th.halo
        });
      }
    }
    // Oscillating point P on Ox
    ctx.fillStyle = th.accent;
    ctx.beginPath(); ctx.arc(px, circCy, 5.5 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.bg; ctx.lineWidth = 1.5 * sc; ctx.stroke();

    // Draggable M handle (sets initial phase when paused or live)
    Rend.drawDragHandle(ctx, mx, my, 'M', th.primary, th, sc);
    obj._hM = { x: mx, y: my, circCx, circCy, R };

    // 4. Right side: synchronized x(t) graph
    if (layers.showGraph !== false) {
      const tSpan = p.T * 2;
      const pts = [];
      const N = 160;
      for (let i = 0; i <= N; i++) {
        const ti = (tSpan * i) / N;
        pts.push({ x: ti, y: p.A * Math.cos(omega * ti + phiRad) });
      }
      Rend.drawPlot(ctx, plotBox, [{ points: pts, color: th.primary, lineWidth: 2.3 }], {
        theme: th, sc,
        title: `Đồ thị li độ x(t) = ${Core.fmt(p.A, 1)}·cos(${Core.fmt(omega / Core.PI, 2)}πt ${phiRad >= 0 ? '+' : '−'} ${Core.fmtPiAngle(Math.abs(phiRad))}) cm`,
        xMin: 0, xMax: tSpan, yMin: -p.A * 1.15, yMax: p.A * 1.15,
        xLabel: 't (s)',
        cursorX: t % tSpan,
        dots: [{ x: t % tSpan, y: st.x, color: th.accent, r: 4.5 }]
      });
    }

    // 5. Bottom Readout Card
    if (layers.showResults !== false) {
      const lines = [
        { text: `A = ${Core.fmtVi(p.A, 1)} cm | T = ${Core.fmtVi(p.T, 2)} s | f = ${Core.fmtVi(st.f, 2)} Hz | ω = ${Core.fmtVi(omega, 2)} rad/s`, color: th.accent, bold: true },
        { text: `Tại t = ${Core.fmtVi(t, 2)} s:  x = ${Core.fmtVi(st.x, 2)} cm  |  v = ${Core.fmtVi(st.v, 2)} cm/s  |  a = ${Core.fmtVi(st.a, 1)} cm/s²  |  φ(t) = ${Core.fmtPiAngle(st.phase)}`, color: th.text }
      ];
      if (arcRes) {
        lines.push({
          text: `Cung quét M₁(${Core.fmtVi(arcRes.x1, 1)}) → M₂(${Core.fmtVi(arcRes.x2, 1)}): Δφ = ${Core.fmtPiAngle(arcRes.dPhi)} (${Core.fmtVi(Core.radToDeg(arcRes.dPhi), 0)}°) ⇒ Δt = ${Core.fmtVi(arcRes.dt, 3)} s (${Core.fmtVi(arcRes.dtOverT, 3)}T) | S = ${Core.fmtVi(arcRes.pathLen, 2)} cm`,
          color: th.tertiary, bold: true
        });
      } else if (layers.showFormulas !== false) {
        lines.push({ text: `Kéo trực tiếp điểm M trên đường tròn để đổi pha ban đầu φ₀ = ${Core.fmtPiAngle(phiRad)} (${Math.round(p.phiDeg)}°)`, color: th.muted });
      }
      Rend.drawReadout(ctx, 16 * sc, h - (arcRes ? 66 : 56) * sc, w - 32 * sc, lines, th, sc);
    }
    ctx.restore();
  }

  function getLocalHandles(obj) {
    const out = [];
    if (obj._hM) out.push({ role: 'phasor_m', x: obj._hM.x, y: obj._hM.y });
    if (obj._hM1) out.push({ role: 'arc_m1', x: obj._hM1.x, y: obj._hM1.y });
    if (obj._hM2) out.push({ role: 'arc_m2', x: obj._hM2.x, y: obj._hM2.y });
    return out;
  }

  function dragLocalHandle(obj, role, lx, ly) {
    const p = obj.params;
    const lay = getLayout(obj);
    const ang = Math.atan2(-(ly - lay.circCy), lx - lay.circCx);
    if (role === 'phasor_m') {
      const omega = Core.TWO_PI / p.T;
      const newPhi = Core.wrapAnglePi(ang - omega * Core.safeNum(obj.time, 0));
      p.phiDeg = Math.round(Core.radToDeg(newPhi));
      return true;
    }
    if (role === 'arc_m1') {
      p.x1 = Number((p.A * Math.cos(ang)).toFixed(2));
      p.dir1 = Math.sin(ang) <= 0 ? 1 : -1;
      return true;
    }
    if (role === 'arc_m2') {
      p.x2 = Number((p.A * Math.cos(ang)).toFixed(2));
      p.dir2 = Math.sin(ang) <= 0 ? 1 : -1;
      return true;
    }
    return false;
  }

  const controlSchema = [
    { id: 'preset', label: 'Mẫu bài toán nhanh', defaultBasic: true },
    { id: 'A', label: 'Biên độ A (cm)', defaultBasic: true },
    { id: 'T', label: 'Chu kì T (s)', defaultBasic: true },
    { id: 'phiDeg', label: 'Pha ban đầu φ₀ (°)', defaultBasic: true },
    { id: 'showTimeArc', label: 'Bật bài toán cung quét Δt (M₁→M₂)', defaultBasic: true },
    { id: 'x1', label: 'Li độ đầu x₁ (cm)', defaultBasic: false },
    { id: 'x2', label: 'Li độ cuối x₂ (cm)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('preset')) {
      body.appendChild(ui.createSelectChips('Mẫu bài toán', Object.keys(PRESETS).map((k) => ({ key: k, label: PRESETS[k].label })), p.preset, (k) => {
        commit();
        Object.assign(p, PRESETS[k], { preset: k });
        obj.tMax = p.T * 2;
        Core.resetTime(obj);
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }
    if (visibleIds.has('A')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ A', min: 1, max: 16, step: 0.5, value: p.A, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.A = v; obj.params.x1 = Core.clamp(p.x1, -v, v); obj.params.x2 = Core.clamp(p.x2, -v, v); helpers.redraw(); }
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
    if (visibleIds.has('showTimeArc')) {
      body.appendChild(ui.createToggleBtn(
        p.showTimeArc ? '📐 Bài toán cung quét Δt: BẬT' : '📐 Bài toán cung quét Δt: TẮT',
        p.showTimeArc, () => { commit(); obj.params.showTimeArc = !obj.params.showTimeArc; helpers.redraw(); helpers.rerenderPanel(); }, '#0F766E'
      ));
    }
    if (p.showTimeArc && visibleIds.has('x1')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Li độ đầu x₁', min: -p.A, max: p.A, step: 0.5, value: p.x1, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.x1 = v; helpers.redraw(); }
      }));
    }
    if (p.showTimeArc && visibleIds.has('x2')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Li độ cuối x₂', min: -p.A, max: p.A, step: 0.5, value: p.x2, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.x2 = v; helpers.redraw(); }
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '⭕ OSC01: Đường tròn pha & Dao động ĐH',
    minW: 480, minH: 300, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
