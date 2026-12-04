/**
 * WAV07 — Thực hành: Đo tốc độ truyền âm trong không khí bằng Ống cộng hưởng (VL11 Bài 15)
 * Interactive glass resonance tube with draggable piston (air column length l), sound source f,
 * standing acoustic wave visualization (piston = Node, open mouth = Antinode), live dB intensity plot I(l),
 * 1-tap peak recorder (l1, l2 -> lambda = 2(l2 - l1), v = lambda * f), and optional end-correction Δl!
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

  const ID = 'wav07_resonance_tube';
  const SHAPE_ID = 'vl11_wav_07_resonance_tube';

  function validateParams(raw) {
    const p = {
      f: 680,          // Hz (sound frequency, lambda ~ 0.51 m => l1 ~ 12.7 cm, l2 ~ 38.2 cm, l3 ~ 63.7 cm)
      tempC: 25,       // °C => v = 331.5 + 0.6*25 = 346.5 m/s
      tubeLenM: 0.382, // m (current piston position)
      useEndCorrection: false,
      endCorrM: 0.012, // m (1.2 cm end correction)
      recordedL1: null,
      recordedL2: null,
      ...(raw || {})
    };
    p.f = Core.clamp(p.f, 340, 1200);
    p.tempC = Core.clamp(p.tempC, 0, 45);
    p.tubeLenM = Core.clamp(p.tubeLenM, 0.05, 0.95);
    p.useEndCorrection = Boolean(p.useEndCorrection);
    p.endCorrM = Core.clamp(p.endCorrM, 0, 0.025);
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

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 440;
    const sc = Math.min(w / 720, h / 440);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const st = Solver.evalResonanceTube(p);

    const resBadge = st.isResonant ? '🔊 CỘNG HƯỞNG ÂM TO NHẤT!' : `${Math.round(st.intensityDb)} dB`;
    Rend.drawFrame(ctx, w, h, '🎺 WAV07 — Thực hành: Đo tốc độ truyền âm bằng ống cộng hưởng (Bài 15)', th, sc, resBadge);

    // 1. Horizontal Glass Resonance Tube Apparatus (top half)
    const tubeX = 76 * sc, tubeY = 66 * sc, tubeW = w - 130 * sc, tubeH = 68 * sc;
    const maxTubeM = 0.95;
    const mToPx = (lm) => tubeX + (lm / maxTubeM) * tubeW;
    const pistonX = mToPx(p.tubeLenM);

    ctx.save();
    // Speaker / Tuning fork at open mouth (left end x = tubeX)
    const spkX = 38 * sc, spkY = tubeY + tubeH * 0.5;
    ctx.fillStyle = th.primary;
    ctx.beginPath(); ctx.arc(spkX, spkY, 14 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Loa', spkX, spkY);
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`${Math.round(p.f)} Hz`, spkX, spkY + 24 * sc);

    // Glass tube body
    ctx.fillStyle = th.isLight ? 'rgba(224,242,254,0.55)' : 'rgba(15,23,42,0.72)';
    ctx.fillRect(tubeX, tubeY, tubeW, tubeH);
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2 * sc;
    ctx.beginPath();
    ctx.moveTo(tubeX, tubeY); ctx.lineTo(tubeX + tubeW, tubeY);
    ctx.moveTo(tubeX, tubeY + tubeH); ctx.lineTo(tubeX + tubeW, tubeY + tubeH);
    ctx.stroke();

    // Air column standing-wave envelope inside [tubeX .. pistonX] (piston = Node, mouth = Antinode!)
    const colMidY = tubeY + tubeH * 0.5;
    const maxAmp = (tubeH * 0.40) * (0.28 + 0.72 * st.normRes);
    const oscFactor = obj.isRunning ? Math.cos(Core.TWO_PI * 2.5 * t) : 1;

    ctx.save();
    ctx.beginPath(); ctx.rect(tubeX, tubeY + 2, Math.max(2, pistonX - tubeX), tubeH - 4); ctx.clip();
    // Envelope fill
    ctx.fillStyle = st.isResonant
      ? (th.isTv3 ? 'rgba(255,213,79,0.28)' : 'rgba(250,204,21,0.25)')
      : (th.isTv3 ? 'rgba(255,255,255,0.12)' : 'rgba(56,189,248,0.14)');
    ctx.beginPath();
    const samples = 140;
    for (let i = 0; i <= samples; i++) {
      const xm = (p.tubeLenM * i) / samples; // distance from open mouth
      const distFromPiston = p.tubeLenM - xm;
      const env = Math.abs(Math.sin(st.k * distFromPiston));
      const px = mToPx(xm), py = colMidY - env * maxAmp;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    for (let i = samples; i >= 0; i--) {
      const xm = (p.tubeLenM * i) / samples;
      const distFromPiston = p.tubeLenM - xm;
      const env = Math.abs(Math.sin(st.k * distFromPiston));
      ctx.lineTo(mToPx(xm), colMidY + env * maxAmp);
    }
    ctx.closePath(); ctx.fill();

    // Instantaneous wave curve
    ctx.strokeStyle = st.isResonant ? th.accent : th.primary;
    ctx.lineWidth = 2.2 * sc;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const xm = (p.tubeLenM * i) / samples;
      const distFromPiston = p.tubeLenM - xm;
      const val = Math.sin(st.k * distFromPiston) * oscFactor;
      const px = mToPx(xm), py = colMidY - val * maxAmp;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Movable Piston + Rod handle
    ctx.fillStyle = th.secondary;
    ctx.fillRect(pistonX - 5 * sc, tubeY + 2 * sc, 10 * sc, tubeH - 4 * sc);
    ctx.strokeStyle = th.muted; ctx.lineWidth = 4 * sc;
    ctx.beginPath(); ctx.moveTo(pistonX + 5 * sc, colMidY); ctx.lineTo(tubeX + tubeW + 20 * sc, colMidY); ctx.stroke();
    Rend.drawDragHandle(ctx, pistonX, colMidY, `ℓ=${Core.fmtVi(p.tubeLenM * 100, 1)}cm`, th.secondary, th, sc);
    obj._tubeMap = { tubeX, tubeW, maxTubeM };
    obj._hPiston = { x: pistonX, y: colMidY };

    // Millimeter ruler below glass tube
    const rulY = tubeY + tubeH + 6 * sc;
    ctx.strokeStyle = th.muted; ctx.lineWidth = 1 * sc;
    ctx.beginPath(); ctx.moveTo(tubeX, rulY); ctx.lineTo(tubeX + tubeW, rulY); ctx.stroke();
    ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let cm = 0; cm <= 90; cm += 10) {
      const rx = mToPx(cm / 100);
      ctx.beginPath(); ctx.moveTo(rx, rulY - 3 * sc); ctx.lineTo(rx, rulY + 4 * sc); ctx.stroke();
      ctx.fillText(`${cm}`, rx, rulY + 5 * sc);
    }
    // Recorded pins l1, l2 on ruler
    [[p.recordedL1, 'ℓ₁', th.tertiary], [p.recordedL2, 'ℓ₂', th.accent]].forEach(([lv, lbl, col]) => {
      if (typeof lv === 'number') {
        const px = mToPx(lv);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(px, rulY, 4 * sc, 0, Core.TWO_PI); ctx.fill();
        ctx.fillText(lbl, px, rulY + 15 * sc);
      }
    });
    ctx.restore();

    // 2. Resonance Intensity Graph I(l) below the tube
    const plotBox = { x: 18 * sc, y: 170 * sc, w: w - 36 * sc, h: h - 246 * sc };
    if (layers.showGraph !== false && plotBox.h > 60 * sc) {
      const pts = [];
      const N = 220;
      for (let i = 0; i <= N; i++) {
        const lm = 0.05 + ((maxTubeM - 0.05) * i) / N;
        const s = Solver.evalResonanceTube({ ...p, tubeLenM: lm });
        pts.push({ x: lm * 100, y: s.intensityDb });
      }
      const peakDots = st.resonanceLengths.map((r) => ({ x: r.l * 100, y: 86, color: th.accent, r: 3.5 }));
      peakDots.push({ x: p.tubeLenM * 100, y: st.intensityDb, color: th.secondary, r: 5.2 });
      Rend.drawPlot(ctx, plotBox, [{ points: pts, color: th.primary, lineWidth: 2.2 }], {
        theme: th, sc,
        title: 'Đồ thị cường độ âm I(ℓ) (dB) — Đỉnh nhọn tại các vị trí cộng hưởng ℓ₁, ℓ₂, ℓ₃ (cách nhau λ/2)',
        xMin: 5, xMax: 95, yMin: 44, yMax: 92, xLabel: 'Chiều dài cột khí ℓ (cm)',
        cursorX: p.tubeLenM * 100, dots: peakDots
      });
    }

    // 3. Bottom Readout with live experimental calculation from recorded l1, l2
    if (layers.showResults !== false) {
      const resList = st.resonanceLengths.slice(0, 3).map((r) => `ℓ${r.n}=${Core.fmtVi(r.l * 100, 1)}cm`).join(', ');
      let expLine = `Gợi ý TN: Kéo pít-tông đến 2 đỉnh âm to liên tiếp rồi bấm "📌 Ghi mốc cộng hưởng" để đo λ = 2(ℓ₂−ℓ₁)!`;
      if (typeof p.recordedL1 === 'number' && typeof p.recordedL2 === 'number' && Math.abs(p.recordedL2 - p.recordedL1) > 0.02) {
        const dL = Math.abs(p.recordedL2 - p.recordedL1);
        const lamExp = 2 * dL;
        const vExp = lamExp * p.f;
        const errPct = (Math.abs(vExp - st.vTheory) / st.vTheory) * 100;
        expLine = `Đo TN: ℓ₁=${Core.fmtVi(p.recordedL1 * 100, 1)} cm, ℓ₂=${Core.fmtVi(p.recordedL2 * 100, 1)} cm ⇒ λ = 2(ℓ₂−ℓ₁) = ${Core.fmtVi(lamExp * 100, 1)} cm ⇒ v_đo = λf = ${Core.fmtVi(vExp, 1)} m/s (Sai số ${Core.fmtVi(errPct, 2)}%)`;
      }
      Rend.drawReadout(ctx, 16 * sc, h - 68 * sc, w - 32 * sc, [
        { text: `ℓ = ${Core.fmtVi(p.tubeLenM * 100, 1)} cm | Cường độ âm: ${Core.fmtVi(st.intensityDb, 1)} dB | Các mốc cộng hưởng: ${resList}`, color: th.accent, bold: true },
        { text: `Lí thuyết (t° = ${p.tempC}°C): v = 331,5 + 0,6t = ${Core.fmtVi(st.vTheory, 1)} m/s | λ = v/f = ${Core.fmtVi(st.lambda * 100, 1)} cm${p.useEndCorrection ? ` (Δℓ = ${Core.fmtVi(p.endCorrM * 100, 1)} cm)` : ''}`, color: th.text },
        { text: expLine, color: th.tertiary, bold: true }
      ], th, sc);
    }
  }

  function getLocalHandles(obj) {
    return obj._hPiston ? [{ role: 'piston', x: obj._hPiston.x, y: obj._hPiston.y }] : [];
  }

  function dragLocalHandle(obj, role, lx) {
    if (role !== 'piston' || !obj._tubeMap) return false;
    const { tubeX, tubeW, maxTubeM } = obj._tubeMap;
    const lm = Core.clamp(((lx - tubeX) / Math.max(1, tubeW)) * maxTubeM, 0.05, maxTubeM);
    obj.params.tubeLenM = Number(lm.toFixed(3));
    return true;
  }

  const controlSchema = [
    { id: 'tubeLenM', label: 'Vị trí pít-tông ℓ (cm)', defaultBasic: true },
    { id: 'recordPeak', label: 'Ghi mốc cộng hưởng (ℓ₁, ℓ₂) & Nhảy đỉnh', defaultBasic: true },
    { id: 'f', label: 'Tần số âm thoa / loa f (Hz)', defaultBasic: true },
    { id: 'tempC', label: 'Nhiệt độ phòng (°C)', defaultBasic: false },
    { id: 'useEndCorrection', label: 'Hiệu chỉnh đầu hở Δℓ (Mở rộng)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('tubeLenM')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Chiều dài cột khí ℓ', min: 5, max: 95, step: 0.5, value: Number((p.tubeLenM * 100).toFixed(1)), unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.tubeLenM = v / 100; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('recordPeak')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(ui.createBtn('📌 Ghi mốc ℓ₁', '#0F766E', () => {
        commit(); obj.params.recordedL1 = p.tubeLenM; helpers.redraw(); helpers.rerenderPanel();
      }));
      row.appendChild(ui.createBtn('📌 Ghi mốc ℓ₂', '#0284C7', () => {
        commit(); obj.params.recordedL2 = p.tubeLenM; helpers.redraw(); helpers.rerenderPanel();
      }));
      body.appendChild(row);

      const st = Solver.evalResonanceTube(p);
      if (st.resonanceLengths.length >= 2) {
        body.appendChild(ui.createSelectChips('Nhảy tới đỉnh cộng hưởng', st.resonanceLengths.slice(0, 3).map((r) => ({
          key: String(r.n), label: `Đỉnh ℓ${r.n} (${Core.fmtVi(r.l * 100, 1)}cm)`
        })), '', (k) => {
          const hit = st.resonanceLengths.find((r) => String(r.n) === k);
          if (hit) { commit(); obj.params.tubeLenM = Number(hit.l.toFixed(3)); helpers.redraw(); helpers.rerenderPanel(); }
        }, 3));
      }
    }
    if (visibleIds.has('f')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tần số nguồn âm f', min: 340, max: 1100, step: 20, value: p.f, unit: 'Hz',
        onCommit: commit, onChange: (v) => { obj.params.f = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('tempC')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Nhiệt độ không khí', min: 10, max: 40, step: 1, value: p.tempC, unit: '°C',
        onCommit: commit, onChange: (v) => { obj.params.tempC = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('useEndCorrection')) {
      body.appendChild(ui.createToggleBtn(
        p.useEndCorrection ? '📏 Hiệu chỉnh đầu hở Δℓ: BẬT' : '📏 Hiệu chỉnh đầu hở Δℓ: TẮT',
        p.useEndCorrection, () => { commit(); obj.params.useEndCorrection = !obj.params.useEndCorrection; helpers.redraw(); helpers.rerenderPanel(); }, '#7C3AED'
      ));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '🎺 WAV07: Ống cộng hưởng đo tốc độ âm',
    minW: 500, minH: 340, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
