/**
 * WAV04 — Giao thoa sóng cơ mặt nước 2 nguồn kết hợp S1, S2 (VL11 Bài 12 & 14)
 * Animated concentric circular wavefronts + exact analytical hyperbolic maxima (solid) & minima (dashed),
 * in-phase / anti-phase / arbitrary Δφ, draggable probe point M (d1, d2, d2-d1, amplitude A_M),
 * and automatic extrema counter along segment S1S2!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKOscWaveCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKWaveFieldSolver) || (typeof require === 'function' ? require('../wave_solver.js') : null),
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

  const ID = 'wav04_water_interference';
  const SHAPE_ID = 'vl11_wav_04_water_interference';

  function validateParams(raw) {
    const p = {
      S1S2: 14,          // cm
      lambda: 3.0,       // cm
      deltaPhiDeg: 0,    // 0 = cùng pha, 180 = ngược pha
      mx: 2.5,           // cm (probe M x)
      my: 5.0,           // cm (probe M y)
      showRipples: true,
      showMaxima: true,
      showMinima: true,
      ...(raw || {})
    };
    p.S1S2 = Core.clamp(p.S1S2, 4, 28);
    p.lambda = Core.clamp(p.lambda, 1.0, 8.0);
    p.deltaPhiDeg = Core.clamp(p.deltaPhiDeg, -180, 180);
    p.mx = Core.clamp(p.mx, -18, 18);
    p.my = Core.clamp(p.my, -11, 11);
    p.showRipples = p.showRipples !== false;
    p.showMaxima = p.showMaxima !== false;
    p.showMinima = p.showMinima !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 440;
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
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    return Core.stepOscTime(obj, dt);
  }

  function drawHyperbolaBranch(ctx, cHalf, aSigned, toPx, maxX, maxY) {
    // Hyperbola d2 - d1 = 2a => x = -a * cosh(u), y = b * sinh(u) where a = dd/2, c = S1S2/2
    // Check sign: S1=(-c,0), S2=(+c,0). If x < 0, d2 > d1 => dd > 0. So x = -aSigned * cosh(u)!
    const a = Math.abs(aSigned);
    if (a < 1e-4) {
      // Straight perpendicular bisector x = 0
      const p0 = toPx(0, -maxY), p1 = toPx(0, maxY);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      return;
    }
    if (a >= cHalf - 1e-4) return;
    const b = Math.sqrt(Math.max(1e-6, cHalf * cHalf - a * a));
    const signX = aSigned >= 0 ? -1 : 1;
    const uMax = Math.asinh(maxY / b) * 1.05;
    ctx.beginPath();
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const u = -uMax + (2 * uMax * i) / steps;
      const xv = signX * a * Math.cosh(u);
      const yv = b * Math.sinh(u);
      const pt = toPx(xv, yv);
      if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 440;
    const sc = Math.min(w / 720, h / 440);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const dPhiRad = Core.degToRad(p.deltaPhiDeg);
    const st = Solver.evalWaterInterference(p.S1S2, p.lambda, dPhiRad, p.mx, p.my, 1);

    Rend.drawFrame(ctx, w, h, '💧 WAV04 — Giao thoa sóng cơ mặt nước 2 nguồn S₁, S₂ (Bài 12 & 14)', th, sc, `CĐ: ${st.maxCount} | CT: ${st.minCount}`);

    const tank = { x: 18 * sc, y: 44 * sc, w: w - 36 * sc, h: h - 122 * sc };
    const cx = tank.x + tank.w * 0.5, cy = tank.y + tank.h * 0.5;
    const worldHalfW = Math.max(12, p.S1S2 * 0.85);
    const pxPerCm = Math.min((tank.w * 0.46) / worldHalfW, (tank.h * 0.44) / 9);
    const worldMaxX = (tank.w * 0.5) / pxPerCm;
    const worldMaxY = (tank.h * 0.5) / pxPerCm;
    const toPx = (wx, wy) => ({ x: cx + wx * pxPerCm, y: cy - wy * pxPerCm });

    ctx.save();
    Rend.roundRectPath(ctx, tank.x, tank.y, tank.w, tank.h, 8 * sc);
    ctx.fillStyle = th.isLight ? '#F0F9FF' : (th.isTv3 ? '#121212' : '#082032');
    ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();
    ctx.clip();

    const pS1 = toPx(st.s1.x, 0), pS2 = toPx(st.s2.x, 0);

    // 1. Concentric animated circular wavefronts from S1 & S2
    if (p.showRipples) {
      const phaseFrac = (t * 0.8) % 1;
      const rMaxCm = worldMaxX + p.S1S2;
      const rings = Math.ceil(rMaxCm / p.lambda) + 1;
      ctx.lineWidth = 1.1 * sc;
      for (let i = 0; i < rings; i++) {
        const r1 = (i + phaseFrac) * p.lambda * pxPerCm;
        const r2 = ((i + phaseFrac + dPhiRad / Core.TWO_PI + 1) % rings) * p.lambda * pxPerCm;
        ctx.strokeStyle = th.isTv3 ? 'rgba(255,255,255,0.18)' : (th.isLight ? 'rgba(2,132,199,0.22)' : 'rgba(56,189,248,0.22)');
        if (r1 > 2) { ctx.beginPath(); ctx.arc(pS1.x, pS1.y, r1, 0, Core.TWO_PI); ctx.stroke(); }
        if (r2 > 2) { ctx.beginPath(); ctx.arc(pS2.x, pS2.y, r2, 0, Core.TWO_PI); ctx.stroke(); }
      }
    }

    // 2. Hyperbolic Maxima (solid) & Minima (dashed)
    const cHalf = p.S1S2 * 0.5;
    const shift = dPhiRad / Core.TWO_PI;
    if (p.showMinima) {
      ctx.strokeStyle = th.secondary;
      ctx.lineWidth = 1.4 * sc;
      ctx.setLineDash([5 * sc, 4 * sc]);
      for (const k of st.minOrders) {
        drawHyperbolaBranch(ctx, cHalf, ((k + 0.5 + shift) * p.lambda) * 0.5, toPx, worldMaxX, worldMaxY);
      }
      ctx.setLineDash([]);
    }
    if (p.showMaxima) {
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 2.0 * sc;
      for (const k of st.maxOrders) {
        drawHyperbolaBranch(ctx, cHalf, ((k + shift) * p.lambda) * 0.5, toPx, worldMaxX, worldMaxY);
      }
    }

    // 3. Segment S1S2 with extrema dots
    ctx.strokeStyle = th.axis; ctx.lineWidth = 1.4 * sc;
    ctx.beginPath(); ctx.moveTo(pS1.x, pS1.y); ctx.lineTo(pS2.x, pS2.y); ctx.stroke();
    for (const k of st.maxOrders) {
      const xm = -((k + shift) * p.lambda) * 0.5;
      const q = toPx(xm, 0);
      ctx.fillStyle = th.accent;
      ctx.beginPath(); ctx.arc(q.x, q.y, 3.2 * sc, 0, Core.TWO_PI); ctx.fill();
    }

    // Sources S1, S2
    [[pS1, 'S₁'], [pS2, 'S₂']].forEach(([pt, lbl]) => {
      ctx.fillStyle = th.primary;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 6.5 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.bg; ctx.lineWidth = 1.6 * sc; ctx.stroke();
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(lbl, pt.x, pt.y + 9 * sc);
    });

    // 4. Draggable Probe Point M & Rays d1, d2
    const pM = toPx(p.mx, p.my);
    ctx.strokeStyle = th.tertiary; ctx.lineWidth = 1.5 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
    ctx.beginPath();
    ctx.moveTo(pS1.x, pS1.y); ctx.lineTo(pM.x, pM.y);
    ctx.moveTo(pS2.x, pS2.y); ctx.lineTo(pM.x, pM.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = th.tertiary; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`d₁=${Core.fmtVi(st.d1, 1)}`, (pS1.x + pM.x) * 0.5 - 14 * sc, (pS1.y + pM.y) * 0.5);
    ctx.fillText(`d₂=${Core.fmtVi(st.d2, 1)}`, (pS2.x + pM.x) * 0.5 + 14 * sc, (pS2.y + pM.y) * 0.5);

    Rend.drawDragHandle(ctx, pM.x, pM.y, 'M', st.isMax ? th.accent : (st.isMin ? th.secondary : th.tertiary), th, sc);
    obj._tankMap = { cx, cy, pxPerCm };
    obj._hM = { x: pM.x, y: pM.y };
    ctx.restore();

    // Bottom Readout
    if (layers.showResults !== false) {
      const mClass = st.isMax
        ? `CỰC ĐẠI bậc k = ${st.kRound} (A_M = 2A)`
        : (st.isMin ? `CỰC TIỂU (A_M = 0)` : `Trung gian (A_M = ${Core.fmtVi(st.ampM, 2)}A)`);
      const phLbl = Math.abs(p.deltaPhiDeg) < 1 ? 'Cùng pha (Δφ = 0)' : (Math.abs(Math.abs(p.deltaPhiDeg) - 180) < 1 ? 'Ngược pha (Δφ = π)' : `Lệch pha Δφ = ${Math.round(p.deltaPhiDeg)}°`);
      Rend.drawReadout(ctx, 16 * sc, h - 68 * sc, w - 32 * sc, [
        { text: `S₁S₂ = ${Core.fmtVi(p.S1S2, 1)} cm | λ = ${Core.fmtVi(p.lambda, 1)} cm | ${phLbl} ⇒ Trên S₁S₂ có ${st.maxCount} cực đại & ${st.minCount} cực tiểu`, color: th.accent, bold: true },
        { text: `Điểm M (kéo tự do): d₁ = ${Core.fmtVi(st.d1, 2)} cm, d₂ = ${Core.fmtVi(st.d2, 2)} cm ⇒ d₂ − d₁ = ${Core.fmtVi(st.dd, 2)} cm = ${Core.fmtVi(st.dd / p.lambda, 2)}λ`, color: th.text },
        { text: `Kết luận tại M: ${mClass}  |  (Vân cực đại: nét liền vàng · Vân cực tiểu: nét đứt cam)`, color: th.tertiary, bold: true }
      ], th, sc);
    }
  }

  function getLocalHandles(obj) {
    return obj._hM ? [{ role: 'probe_m', x: obj._hM.x, y: obj._hM.y }] : [];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'probe_m' || !obj._tankMap) return false;
    const { cx, cy, pxPerCm } = obj._tankMap;
    obj.params.mx = Number(Core.clamp((lx - cx) / pxPerCm, -18, 18).toFixed(2));
    obj.params.my = Number(Core.clamp(-(ly - cy) / pxPerCm, -11, 11).toFixed(2));
    return true;
  }

  const controlSchema = [
    { id: 'phaseMode', label: 'Pha 2 nguồn (Cùng pha / Ngược pha / Lệch pha)', defaultBasic: true },
    { id: 'S1S2', label: 'Khoảng cách 2 nguồn S₁S₂ (cm)', defaultBasic: true },
    { id: 'lambda', label: 'Bước sóng λ (cm)', defaultBasic: true },
    { id: 'toggles', label: 'Bật/tắt Gợn sóng, Vân cực đại, Vân cực tiểu', defaultBasic: true },
    { id: 'deltaPhiDeg', label: 'Độ lệch pha bất kì Δφ (°)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('phaseMode')) {
      body.appendChild(ui.createSelectChips('Pha 2 nguồn S₁, S₂', [
        { key: 0, label: 'Cùng pha (0)' },
        { key: 180, label: 'Ngược pha (π)' },
        { key: 90, label: 'Vuông pha (π/2)' }
      ], p.deltaPhiDeg, (v) => { commit(); obj.params.deltaPhiDeg = Number(v); helpers.redraw(); helpers.rerenderPanel(); }, 3));
    }
    if (visibleIds.has('S1S2')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khoảng cách S₁S₂', min: 4, max: 24, step: 0.5, value: p.S1S2, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.S1S2 = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('lambda')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bước sóng λ', min: 1.0, max: 7.0, step: 0.25, value: p.lambda, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.lambda = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('toggles')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      row.appendChild(ui.createToggleBtn('Gợn tròn', p.showRipples, () => { commit(); obj.params.showRipples = !obj.params.showRipples; helpers.redraw(); helpers.rerenderPanel(); }, '#0284C7'));
      row.appendChild(ui.createToggleBtn('Cực đại', p.showMaxima, () => { commit(); obj.params.showMaxima = !obj.params.showMaxima; helpers.redraw(); helpers.rerenderPanel(); }, '#D97706'));
      row.appendChild(ui.createToggleBtn('Cực tiểu', p.showMinima, () => { commit(); obj.params.showMinima = !obj.params.showMinima; helpers.redraw(); helpers.rerenderPanel(); }, '#EA580C'));
      body.appendChild(row);
    }
    if (visibleIds.has('deltaPhiDeg')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Độ lệch pha Δφ', min: -180, max: 180, step: 15, value: p.deltaPhiDeg, unit: '°',
        onCommit: commit, onChange: (v) => { obj.params.deltaPhiDeg = v; helpers.redraw(); }
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '💧 WAV04: Giao thoa sóng mặt nước (2 nguồn)',
    minW: 500, minH: 340, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
