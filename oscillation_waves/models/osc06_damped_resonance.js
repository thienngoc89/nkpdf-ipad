/**
 * OSC06 — Dao động tắt dần, Dao động cưỡng bức & Hiện tượng cộng hưởng (VL11 Bài 6)
 * 3 Modes: (1) Damped Oscillation with exponential envelope & 4 media presets,
 * (2) Forced Oscillation with live driver frequency f_cb,
 * (3) Resonance Curve A(f_cb) with 3 damping curves & live moving dot + resonance alert!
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

  const ID = 'osc06_damped_resonance';
  const SHAPE_ID = 'vl11_osc_06_damped_resonance';

  const MEDIA_PRESETS = [
    { key: 'air', label: 'Không khí (nhẹ)', beta: 0.18 },
    { key: 'water', label: 'Nước (vừa)', beta: 0.55 },
    { key: 'oil', label: 'Dầu nhớt (mạnh)', beta: 1.5 },
    { key: 'critical', label: 'Tắt tới hạn', beta: 6.28 }
  ];

  function validateParams(raw) {
    const p = {
      mode: 'resonance', // 'damped' | 'forced' | 'resonance'
      A0: 6,
      f0: 1.2,      // Hz (natural frequency)
      beta: 0.35,   // damping coefficient (1/s)
      fDrive: 1.2,  // Hz (forcing frequency)
      showEnvelope: true,
      ...(raw || {})
    };
    if (!['damped', 'forced', 'resonance'].includes(p.mode)) p.mode = 'resonance';
    p.A0 = Core.clamp(p.A0, 1, 12);
    p.f0 = Core.clamp(p.f0, 0.4, 3.0);
    p.beta = Core.clamp(p.beta, 0.08, 12.0);
    p.fDrive = Core.clamp(p.fDrive, 0.2, 3.6);
    p.showEnvelope = p.showEnvelope !== false;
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
      time: 0, tMax: 8.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, { mode: obj.params ? obj.params.mode : 'resonance' }, true);
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    obj.tMax = 8.0;
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 700, h = obj.h || 420;
    const sc = Math.min(w / 700, h / 420);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);

    const modeTitle = p.mode === 'damped'
      ? '📉 OSC06 — Dao động tắt dần (Biên độ & Cơ năng giảm dần)'
      : '🔥 OSC06 — Dao động cưỡng bức & Đường cong Cộng hưởng';
    Rend.drawFrame(ctx, w, h, modeTitle, th, sc, `f₀ = ${Core.fmtVi(p.f0, 2)} Hz | t = ${t.toFixed(2)} s`);

    if (p.mode === 'damped') {
      const st = Solver.evalDamped(p.A0, p.f0, p.beta, t);
      // Top mini oscillating damped spring
      const wallX = 30 * sc, sy = 76 * sc, eqX = w * 0.50, span = 140 * sc;
      const bx = eqX + (st.x / p.A0) * span;
      Rend.drawHatchedWall(ctx, wallX, sy - 20 * sc, wallX, sy + 20 * sc, 'left', th, sc);
      Rend.drawSpringCoil(ctx, wallX, sy, bx - 16 * sc, sy, 12, 8 * sc, th.primary, 2 * sc);
      ctx.save();
      Rend.roundRectPath(ctx, bx - 16 * sc, sy - 12 * sc, 32 * sc, 24 * sc, 5 * sc);
      ctx.fillStyle = th.primary; ctx.fill();
      ctx.strokeStyle = th.text; ctx.lineWidth = 1.4 * sc; ctx.stroke();
      ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('m', bx, sy);
      ctx.restore();

      // Main damped x(t) plot with ±A0 e^(-beta*t) envelope
      const tSpan = 8.0, N = 220;
      const pts = [], envP = [], envN = [];
      for (let i = 0; i <= N; i++) {
        const ti = (tSpan * i) / N;
        const s = Solver.evalDamped(p.A0, p.f0, p.beta, ti);
        pts.push({ x: ti, y: s.x });
        envP.push({ x: ti, y: s.env });
        envN.push({ x: ti, y: -s.env });
      }
      const series = [{ points: pts, color: th.primary, lineWidth: 2.3 }];
      if (p.showEnvelope) {
        series.push({ points: envP, color: th.secondary, lineWidth: 1.5, dashed: true });
        series.push({ points: envN, color: th.secondary, lineWidth: 1.5, dashed: true });
      }
      Rend.drawPlot(ctx, { x: 18 * sc, y: 110 * sc, w: w - 36 * sc, h: h - 182 * sc }, series, {
        theme: th, sc,
        title: `Dao động tắt dần x(t) — Hệ số cản β = ${Core.fmtVi(p.beta, 2)} s⁻¹ (Đường bao ±A₀e⁻ᵝᵗ nét đứt)`,
        xMin: 0, xMax: tSpan, yMin: -p.A0 * 1.18, yMax: p.A0 * 1.18, xLabel: 't (s)',
        cursorX: t % tSpan, dots: [{ x: t % tSpan, y: st.x, color: th.accent, r: 4.8 }]
      });

      if (layers.showResults !== false) {
        const regName = st.regime === 'underdamped' ? 'Tắt dần dao động' : (st.regime === 'critical' ? 'Tắt dần tới hạn' : 'Tắt dần không dao động');
        Rend.drawReadout(ctx, 16 * sc, h - 58 * sc, w - 32 * sc, [
          { text: `Chế độ: ${regName} | x(t) = ${Core.fmtVi(st.x, 2)} cm | Đường bao A(t) = ${Core.fmtVi(st.env, 2)} cm`, color: th.accent, bold: true },
          { text: `Cơ năng còn lại: ${Math.round(st.energyFrac * 100)}% W₀ — Lực cản môi trường càng lớn (β lớn), dao động tắt dần càng nhanh!`, color: th.text }
        ], th, sc);
      }
    } else {
      // FORCED OSCILLATION + RESONANCE CURVE A(f_cb)
      const res = Solver.evalForcedResonance(p.f0, p.fDrive, p.beta, 22);
      const maxPeak = Solver.evalForcedResonance(p.f0, p.f0, 0.22, 22).amp;
      const fMaxPlot = Math.max(3.2, p.f0 * 2.4);

      // Left: Resonance curve A(f_cb) comparing 3 damping levels (small / current / large)
      const leftW = p.mode === 'resonance' ? w * 0.54 : w * 0.44;
      const curveCur = [], curveLow = [], curveHigh = [];
      const N = 140;
      for (let i = 0; i <= N; i++) {
        const fi = 0.1 + ((fMaxPlot - 0.1) * i) / N;
        curveCur.push({ x: fi, y: Solver.evalForcedResonance(p.f0, fi, p.beta, 22).amp });
        curveLow.push({ x: fi, y: Solver.evalForcedResonance(p.f0, fi, 0.22, 22).amp });
        curveHigh.push({ x: fi, y: Solver.evalForcedResonance(p.f0, fi, 1.1, 22).amp });
      }
      const plotH = h - 134 * sc;
      const yTop = Math.max(res.ampAtF0, maxPeak) * 1.15;
      const resPlot = Rend.drawPlot(ctx, { x: 16 * sc, y: 48 * sc, w: leftW - 22 * sc, h: plotH }, [
        { points: curveLow, color: th.tertiary, lineWidth: 1.3, dashed: true },
        { points: curveHigh, color: th.muted, lineWidth: 1.3, dashed: true },
        { points: curveCur, color: th.primary, lineWidth: 2.5 }
      ], {
        theme: th, sc,
        title: 'Đường cong cộng hưởng A(f_cb) — Lực cản nhỏ hơn → đỉnh nhọn & cao hơn',
        xMin: 0, xMax: fMaxPlot, yMin: 0, yMax: yTop, xLabel: 'f_cb (Hz)',
        cursorX: p.f0,
        dots: [{ x: p.fDrive, y: res.amp, color: res.isResonant ? th.danger : th.accent, r: 5.5 }]
      });
      const ptDot = resPlot.toPx(p.fDrive, res.amp);
      obj._resHandle = { x: ptDot.x, y: ptDot.y, plot: resPlot };

      // Right: Live driven oscillator & steady-state waveform x(t)
      const rightX = leftW + 4 * sc;
      const rightW = w - rightX - 16 * sc;
      const oscY = 86 * sc;
      const eqX = rightX + rightW * 0.5;
      const xNow = res.xAt(t);
      const normX = Core.clamp(xNow / Math.max(0.5, maxPeak), -1, 1);
      const bx = eqX + normX * (rightW * 0.34);

      Rend.drawHatchedWall(ctx, rightX + 10 * sc, oscY - 22 * sc, rightX + 10 * sc, oscY + 22 * sc, 'left', th, sc);
      Rend.drawSpringCoil(ctx, rightX + 10 * sc, oscY, bx - 14 * sc, oscY, 9, 7 * sc, res.isResonant ? th.danger : th.primary, 2 * sc);
      ctx.save();
      Rend.roundRectPath(ctx, bx - 14 * sc, oscY - 12 * sc, 28 * sc, 24 * sc, 5 * sc);
      ctx.fillStyle = res.isResonant ? th.danger : th.accent; ctx.fill();
      ctx.strokeStyle = th.text; ctx.lineWidth = 1.4 * sc; ctx.stroke();
      ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('m', bx, oscY);
      ctx.restore();

      const tSpan = 4.0;
      const ptsWave = [];
      for (let i = 0; i <= 140; i++) {
        const ti = (tSpan * i) / 140;
        ptsWave.push({ x: ti, y: res.xAt(ti) });
      }
      Rend.drawPlot(ctx, { x: rightX, y: 122 * sc, w: rightW, h: plotH - 74 * sc }, [
        { points: ptsWave, color: res.isResonant ? th.danger : th.accent, lineWidth: 2.2 }
      ], {
        theme: th, sc,
        title: `Dao động cưỡng bức ổn định (f_cb = ${Core.fmtVi(p.fDrive, 2)} Hz)`,
        xMin: 0, xMax: tSpan, yMin: -yTop * 0.85, yMax: yTop * 0.85, xLabel: 't (s)',
        cursorX: t % tSpan, dots: [{ x: t % tSpan, y: xNow, color: th.primary, r: 4.2 }]
      });

      if (layers.showResults !== false) {
        const alertTxt = res.isResonant
          ? '🔥 ĐANG CỘNG HƯỞNG (f_cb ≈ f₀)! Biên độ cưỡng bức đạt cực đại A_max!'
          : (p.fDrive < p.f0 ? 'f_cb < f₀: Tăng f_cb tiến gần f₀ để biên độ tăng mạnh' : 'f_cb > f₀: Giảm f_cb tiến gần f₀ để đạt cộng hưởng');
        Rend.drawReadout(ctx, 16 * sc, h - 62 * sc, w - 32 * sc, [
          { text: alertTxt, color: res.isResonant ? th.danger : th.accent, bold: true },
          { text: `f_cb = ${Core.fmtVi(p.fDrive, 2)} Hz | f₀ = ${Core.fmtVi(p.f0, 2)} Hz | Hệ số cản β = ${Core.fmtVi(p.beta, 2)} s⁻¹ | Biên độ A = ${Core.fmtVi(res.amp, 2)} cm (Kéo chấm sáng để đổi f_cb!)`, color: th.text }
        ], th, sc);
      }
    }
  }

  function getLocalHandles(obj) {
    if (obj.params.mode !== 'damped' && obj._resHandle) {
      return [{ role: 'f_drive_dot', x: obj._resHandle.x, y: obj._resHandle.y }];
    }
    return [];
  }

  function dragLocalHandle(obj, role, lx) {
    if (role !== 'f_drive_dot' || !obj._resHandle || !obj._resHandle.plot) return false;
    const pl = obj._resHandle.plot;
    const u = Core.clamp((lx - pl.px0) / Math.max(1, pl.pw), 0.05, 0.98);
    obj.params.fDrive = Number(Core.clamp(pl.xMin + u * (pl.xMax - pl.xMin), 0.2, 3.6).toFixed(2));
    return true;
  }

  const controlSchema = [
    { id: 'mode', label: 'Chế độ (Tắt dần / Cưỡng bức / Cộng hưởng)', defaultBasic: true },
    { id: 'fDrive', label: 'Tần số lực cưỡng bức f_cb (Hz)', defaultBasic: true },
    { id: 'beta', label: 'Hệ số lực cản môi trường β', defaultBasic: true },
    { id: 'media', label: 'Chọn nhanh môi trường cản', defaultBasic: true },
    { id: 'f0', label: 'Tần số riêng f₀ (Hz)', defaultBasic: false },
    { id: 'showEnvelope', label: 'Hiện đường bao tắt dần ±A₀e⁻ᵝᵗ', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('mode')) {
      body.appendChild(ui.createSelectChips('Hiện tượng khảo sát', [
        { key: 'damped', label: '📉 Tắt dần' },
        { key: 'resonance', label: '🔥 Cộng hưởng' },
        { key: 'forced', label: '⚙️ Cưỡng bức' }
      ], p.mode, (k) => { commit(); obj.params.mode = k; helpers.redraw(); helpers.rerenderPanel(); }, 3));
    }
    if (p.mode !== 'damped' && visibleIds.has('fDrive')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tần số ngoại lực f_cb', min: 0.2, max: 3.2, step: 0.05, value: p.fDrive, unit: 'Hz',
        onCommit: commit, onChange: (v) => { obj.params.fDrive = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('beta')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Hệ số lực cản β', min: 0.1, max: 3.0, step: 0.05, value: Math.min(3, p.beta), unit: 's⁻¹',
        onCommit: commit, onChange: (v) => { obj.params.beta = v; helpers.redraw(); }
      }));
    }
    if (p.mode === 'damped' && visibleIds.has('media')) {
      body.appendChild(ui.createSelectChips('Môi trường cản', MEDIA_PRESETS, '', (k) => {
        const hit = MEDIA_PRESETS.find((m) => m.key === k);
        if (hit) { commit(); obj.params.beta = hit.beta; Core.resetTime(obj); helpers.redraw(); helpers.rerenderPanel(); }
      }, 2));
    }
    if (visibleIds.has('f0')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tần số riêng f₀', min: 0.5, max: 2.5, step: 0.1, value: p.f0, unit: 'Hz',
        onCommit: commit, onChange: (v) => { obj.params.f0 = v; helpers.redraw(); }
      }));
    }
    if (p.mode === 'damped' && visibleIds.has('showEnvelope')) {
      body.appendChild(ui.createToggleBtn(
        p.showEnvelope ? '📈 Đường bao ±A₀e⁻ᵝᵗ: BẬT' : '📈 Đường bao ±A₀e⁻ᵝᵗ: TẮT',
        p.showEnvelope, () => { commit(); obj.params.showEnvelope = !obj.params.showEnvelope; helpers.redraw(); helpers.rerenderPanel(); }, '#0284C7'
      ));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '🔥 OSC06: Tắt dần, Cưỡng bức & Cộng hưởng',
    minW: 500, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
