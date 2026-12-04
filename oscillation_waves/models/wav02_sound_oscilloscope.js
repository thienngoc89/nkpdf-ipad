/**
 * WAV02 — Thực hành: Đo tần số của sóng âm bằng Dao động kí điện tử (VL11 Bài 10)
 * Realistic 10x8 CRT Oscilloscope grid, selectable Timebase (ms/div) & Gain (V/div),
 * 2 draggable vertical time cursors (C1, C2) for measuring period T = n_div * Timebase -> f = 1/T,
 * 4 waveforms (Sin, Vuông, Tam giác, Hòa âm), and Practice Quiz mode (hide source f)!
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

  const ID = 'wav02_sound_oscilloscope';
  const SHAPE_ID = 'vl11_wav_02_sound_oscilloscope';

  const TIMEBASES = [0.2, 0.5, 1, 2, 5, 10];
  const SOURCE_PRESETS = [
    { key: 'la4', label: 'Âm thoa La4 (440 Hz)', f: 440, tb: 0.5, wf: 'sine' },
    { key: 'do5', label: 'Đô5 (523 Hz)', f: 523, tb: 0.5, wf: 'harmonic' },
    { key: 'low', label: 'Âm trầm (125 Hz)', f: 125, tb: 2.0, wf: 'sine' },
    { key: 'high', label: 'Âm cao (1000 Hz)', f: 1000, tb: 0.2, wf: 'triangle' }
  ];

  function validateParams(raw) {
    const p = {
      f: 440,           // Hz
      ampV: 2.5,        // V
      waveform: 'sine', // 'sine' | 'square' | 'triangle' | 'harmonic'
      timebaseMs: 0.5,  // ms/div
      gainV: 1.0,       // V/div
      cursor1Div: 2.0,  // 0..10 div
      cursor2Div: 6.55, // 0..10 div
      quizHideF: false,
      ...(raw || {})
    };
    p.f = Core.clamp(p.f, 10, 5000);
    p.ampV = Core.clamp(p.ampV, 0.4, 4.0);
    if (!['sine', 'square', 'triangle', 'harmonic'].includes(p.waveform)) p.waveform = 'sine';
    p.timebaseMs = Core.clamp(p.timebaseMs, 0.1, 20);
    p.gainV = Core.clamp(p.gainV, 0.2, 5.0);
    p.cursor1Div = Core.clamp(p.cursor1Div, 0, 10);
    p.cursor2Div = Core.clamp(p.cursor2Div, 0, 10);
    p.quizHideF = Boolean(p.quizHideF);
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
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 700, h = obj.h || 420;
    const sc = Math.min(w / 700, h / 420);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const st = Solver.evalOscilloscope(p.f, p.ampV, p.waveform, p.timebaseMs, p.gainV);

    const badge = p.quizHideF ? '🧪 CHẾ ĐỘ BÀI TẬP' : `${Core.fmtVi(p.timebaseMs, 1)} ms/ô · ${Core.fmtVi(p.gainV, 1)} V/ô`;
    Rend.drawFrame(ctx, w, h, '🔊 WAV02 — Dao động kí điện tử đo tần số sóng âm (Bài 10)', th, sc, badge);

    // Left compact apparatus schematic: Signal Generator + Speaker -> Sound waves -> Micro -> Oscilloscope
    const appX = 18 * sc, appY = 48 * sc, appW = 148 * sc, appH = h - 130 * sc;
    ctx.save();
    Rend.roundRectPath(ctx, appX, appY, appW, appH, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();

    // Signal generator box
    Rend.roundRectPath(ctx, appX + 12 * sc, appY + 14 * sc, appW - 24 * sc, 54 * sc, 6 * sc);
    ctx.fillStyle = th.isLight ? '#E2E8F0' : '#0F172A'; ctx.fill();
    ctx.strokeStyle = th.primary; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('MÁY PHÁT ÂM TẦN', appX + appW * 0.5, appY + 20 * sc);
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(13.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(p.quizHideF ? '??? Hz' : `${Math.round(p.f)} Hz`, appX + appW * 0.5, appY + 38 * sc);

    // Animated sound arcs from speaker to micro
    const midX = appX + appW * 0.5;
    const spkY = appY + 94 * sc, micY = appY + 178 * sc;
    ctx.fillStyle = th.primary;
    ctx.beginPath(); ctx.arc(midX, spkY, 10 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = th.bg; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Loa', midX, spkY);

    for (let k = 0; k < 4; k++) {
      const prog = ((t * 1.4 + k * 0.25) % 1);
      const r = 14 * sc + prog * 56 * sc;
      ctx.strokeStyle = th.primary;
      ctx.globalAlpha = Math.max(0.15, 1 - prog);
      ctx.lineWidth = 1.6 * sc;
      ctx.beginPath();
      ctx.arc(midX, spkY + 6 * sc, r, Math.PI * 0.28, Math.PI * 0.72);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Microphone
    ctx.fillStyle = th.secondary;
    ctx.beginPath(); ctx.arc(midX, micY, 10 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = th.bg; ctx.fillText('Mic', midX, micY);

    // Cable to oscilloscope + knob indicators
    ctx.strokeStyle = th.accent; ctx.lineWidth = 1.6 * sc;
    ctx.beginPath(); ctx.moveTo(midX + 10 * sc, micY); ctx.lineTo(appX + appW + 14 * sc, micY); ctx.stroke();

    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`Timebase: ${Core.fmtVi(p.timebaseMs, 1)} ms/ô`, midX, appY + appH - 36 * sc);
    ctx.fillStyle = th.muted;
    ctx.fillText(`Gain: ${Core.fmtVi(p.gainV, 1)} V/ô`, midX, appY + appH - 18 * sc);
    ctx.restore();

    // Right: Crisp 10x8 CRT Oscilloscope Screen
    const scrX = appX + appW + 14 * sc, scrY = 48 * sc;
    const scrW = w - scrX - 18 * sc, scrH = appH;
    const divW = scrW / 10, divH = scrH / 8;

    ctx.save();
    Rend.roundRectPath(ctx, scrX, scrY, scrW, scrH, 10 * sc);
    ctx.fillStyle = th.isLight ? '#0B2419' : (th.isTv3 ? '#121212' : '#051B14');
    ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 2 * sc; ctx.stroke();

    // 10x8 Graticule grid
    ctx.strokeStyle = th.isTv3 ? 'rgba(255,255,255,0.18)' : 'rgba(74,222,128,0.20)';
    ctx.lineWidth = 0.9 * sc;
    for (let i = 1; i < 10; i++) {
      const gx = scrX + i * divW;
      ctx.beginPath(); ctx.moveTo(gx, scrY); ctx.lineTo(gx, scrY + scrH); ctx.stroke();
    }
    for (let j = 1; j < 8; j++) {
      const gy = scrY + j * divH;
      ctx.beginPath(); ctx.moveTo(scrX, gy); ctx.lineTo(scrX + scrW, gy); ctx.stroke();
    }
    // Center crosshairs with minor ticks
    ctx.strokeStyle = th.isTv3 ? 'rgba(255,255,255,0.42)' : 'rgba(74,222,128,0.45)';
    ctx.lineWidth = 1.2 * sc;
    ctx.beginPath();
    ctx.moveTo(scrX, scrY + scrH * 0.5); ctx.lineTo(scrX + scrW, scrY + scrH * 0.5);
    ctx.moveTo(scrX + scrW * 0.5, scrY); ctx.lineTo(scrX + scrW * 0.5, scrY + scrH);
    ctx.stroke();

    // Waveform phosphor trace clipped inside screen
    ctx.save();
    Rend.roundRectPath(ctx, scrX + 2, scrY + 2, scrW - 4, scrH - 4, 8 * sc);
    ctx.clip();
    const totalMs = 10 * p.timebaseMs;
    const traceCol = th.isTv3 ? '#FFD54F' : '#4ADE80';
    ctx.strokeStyle = traceCol;
    ctx.lineWidth = 2.5 * sc;
    ctx.beginPath();
    const samples = 360;
    for (let i = 0; i <= samples; i++) {
      const frac = i / samples;
      const tMs = frac * totalMs;
      const volts = st.sample(tMs, obj.isRunning ? t : 0);
      const px = scrX + frac * scrW;
      const py = scrY + scrH * 0.5 - (volts / p.gainV) * divH;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Two Draggable Measurement Cursors C1, C2
    const c1x = scrX + p.cursor1Div * divW;
    const c2x = scrX + p.cursor2Div * divW;
    const drawCur = (cxPos, lbl, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([5 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(cxPos, scrY); ctx.lineTo(cxPos, scrY + scrH); ctx.stroke();
      ctx.setLineDash([]);
      Rend.drawDragHandle(ctx, cxPos, scrY + 28 * sc, lbl, col, th, sc * 0.9);
    };
    drawCur(c1x, 'C₁', th.accent);
    drawCur(c2x, 'C₂', th.secondary);
    obj._curMap = { scrX, scrW, divW };
    obj._hC1 = { x: c1x, y: scrY + 28 * sc };
    obj._hC2 = { x: c2x, y: scrY + 28 * sc };
    ctx.restore();
    ctx.restore();

    // Bottom Readout
    if (layers.showResults !== false) {
      const dDiv = Math.abs(p.cursor2Div - p.cursor1Div);
      const dtMs = dDiv * p.timebaseMs;
      const fMeas = dtMs > 1e-4 ? (1000 / dtMs) : 0;
      const lines = [
        { text: `Đo bằng 2 con trỏ C₁, C₂:  Δn = ${Core.fmtVi(dDiv, 2)} ô × ${Core.fmtVi(p.timebaseMs, 1)} ms/ô = ${Core.fmtVi(dtMs, 2)} ms  ⇒  1/Δt = ${Core.fmtVi(fMeas, 1)} Hz`, color: th.accent, bold: true },
        { text: p.quizHideF
          ? `Gợi ý: Kéo C₁ và C₂ khớp đúng 1 chu kì (2 đỉnh liên tiếp) rồi tính f = 1/T — Bấm "Hiện tần số" để kiểm tra!`
          : `Giá trị chuẩn nguồn âm:  T = ${Core.fmtVi(st.T_ms, 2)} ms (${Core.fmtVi(st.divsPerPeriod, 2)} ô) | f = ${Core.fmtVi(st.f, 1)} Hz | ${st.category}`, color: th.text }
      ];
      Rend.drawReadout(ctx, 16 * sc, h - 58 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  function getLocalHandles(obj) {
    const out = [];
    if (obj._hC1) out.push({ role: 'cur1', x: obj._hC1.x, y: obj._hC1.y });
    if (obj._hC2) out.push({ role: 'cur2', x: obj._hC2.x, y: obj._hC2.y });
    return out;
  }

  function dragLocalHandle(obj, role, lx) {
    if (!obj._curMap) return false;
    const { scrX, scrW } = obj._curMap;
    const div = Number(Core.clamp(((lx - scrX) / Math.max(1, scrW)) * 10, 0, 10).toFixed(2));
    if (role === 'cur1') { obj.params.cursor1Div = div; return true; }
    if (role === 'cur2') { obj.params.cursor2Div = div; return true; }
    return false;
  }

  const controlSchema = [
    { id: 'presets', label: 'Nguồn âm mẫu (Âm thoa, Đô5, Trầm, Cao)', defaultBasic: true },
    { id: 'f', label: 'Tần số sóng âm f (Hz)', defaultBasic: true },
    { id: 'timebaseMs', label: 'Núm chỉnh Timebase (ms/ô)', defaultBasic: true },
    { id: 'quizHideF', label: 'Chế độ Bài tập thực hành (Ẩn tần số f)', defaultBasic: true },
    { id: 'waveform', label: 'Dạng sóng (Sin, Vuông, Tam giác, Hòa âm)', defaultBasic: false },
    { id: 'ampV', label: 'Biên độ tín hiệu (V)', defaultBasic: false },
    { id: 'snap1T', label: 'Khớp tự động C₁–C₂ đúng 1 chu kì T', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('presets')) {
      body.appendChild(ui.createSelectChips('Nguồn âm thí nghiệm', SOURCE_PRESETS, '', (k) => {
        const hit = SOURCE_PRESETS.find((s) => s.key === k);
        if (hit) {
          commit();
          obj.params.f = hit.f; obj.params.timebaseMs = hit.tb; obj.params.waveform = hit.wf;
          obj.params.cursor1Div = 1.5; obj.params.cursor2Div = Core.clamp(1.5 + (1000 / hit.f) / hit.tb, 0, 10);
          helpers.redraw(); helpers.rerenderPanel();
        }
      }, 2));
    }
    if (visibleIds.has('f')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tần số sóng âm f', min: 50, max: 2000, step: 10, value: p.f, unit: 'Hz',
        onCommit: commit, onChange: (v) => { obj.params.f = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('timebaseMs')) {
      body.appendChild(ui.createSelectChips('Timebase (ms/ô)', TIMEBASES.map((tb) => ({ key: tb, label: `${tb} ms` })), p.timebaseMs, (v) => {
        commit(); obj.params.timebaseMs = Number(v); helpers.redraw(); helpers.rerenderPanel();
      }, 3));
    }
    if (visibleIds.has('quizHideF')) {
      body.appendChild(ui.createToggleBtn(
        p.quizHideF ? '🙈 Ẩn tần số f (Bài tập): BẬT' : '👁 Hiện tần số f chuẩn',
        p.quizHideF, () => { commit(); obj.params.quizHideF = !obj.params.quizHideF; helpers.redraw(); helpers.rerenderPanel(); }, '#D97706'
      ));
    }
    if (visibleIds.has('waveform')) {
      body.appendChild(ui.createSelectChips('Dạng sóng âm', [
        { key: 'sine', label: 'Sin thuần' },
        { key: 'harmonic', label: 'Nhạc âm' },
        { key: 'square', label: 'Vuông' },
        { key: 'triangle', label: 'Tam giác' }
      ], p.waveform, (k) => { commit(); obj.params.waveform = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('ampV')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ tín hiệu', min: 0.5, max: 3.6, step: 0.1, value: p.ampV, unit: 'V',
        onCommit: commit, onChange: (v) => { obj.params.ampV = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('snap1T')) {
      body.appendChild(ui.createBtn('📏 Đặt C₁–C₂ khớp đúng 1 chu kì T', '#0F766E', () => {
        commit();
        const divs = (1000 / p.f) / p.timebaseMs;
        obj.params.cursor1Div = 1.0;
        obj.params.cursor2Div = Number(Core.clamp(1.0 + divs, 0.5, 9.8).toFixed(2));
        helpers.redraw();
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '🔊 WAV02: Dao động kí đo tần số âm',
    minW: 500, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
