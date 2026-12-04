/**
 * WAV01 — Mô tả sóng cơ: Sóng ngang, Sóng dọc & Độ lệch pha M, N (VL11 Bài 8 & 9)
 * 1-tap switch Transverse (sóng ngang trên dây) / Longitudinal (sóng dọc nén-dãn) / Both,
 * wavelength λ caliper, 2 draggable points M & N showing Δφ = 2πd/λ + instantaneous velocity arrows (đi lên / đi xuống)
 * and synchronized time graph u_M(t)!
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

  const ID = 'wav01_wave_motion';
  const SHAPE_ID = 'vl11_wav_01_wave_motion';

  function validateParams(raw) {
    const p = {
      waveType: 'both', // 'transverse' | 'longitudinal' | 'both'
      A: 2.5,    // cm
      f: 1.0,    // Hz
      v: 6.0,    // cm/s => lambda = 6 cm
      xM: 3.0,   // cm
      xN: 6.0,   // cm
      showLambdaRuler: true,
      showParticleVel: true,
      ...(raw || {})
    };
    if (!['transverse', 'longitudinal', 'both'].includes(p.waveType)) p.waveType = 'both';
    p.A = Core.clamp(p.A, 0.5, 5.0);
    p.f = Core.clamp(p.f, 0.25, 4.0);
    p.v = Core.clamp(p.v, 2.0, 20.0);
    p.xM = Core.clamp(p.xM, 0, 18);
    p.xN = Core.clamp(p.xN, 0, 18);
    p.showLambdaRuler = p.showLambdaRuler !== false;
    p.showParticleVel = p.showParticleVel !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 430;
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
    obj.tMax = 4.0;
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    obj.tMax = Math.max(2, (1 / obj.params.f) * 4);
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 430;
    const sc = Math.min(w / 720, h / 430);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const stM = Solver.evalProgressiveWave(p.A, p.f, p.v, p.xM, t, 0);
    const stN = Solver.evalProgressiveWave(p.A, p.f, p.v, p.xN, t, 0);
    const lambda = stM.lambda;
    const phaseInfo = Solver.classifyWavePhaseDiff(p.xN - p.xM, lambda);
    const xMax = 18; // cm

    Rend.drawFrame(ctx, w, h, '〰️ WAV01 — Sóng cơ (Sóng ngang, Sóng dọc & Độ lệch pha M, N)', th, sc, `λ = ${Core.fmtVi(lambda, 2)} cm | v = ${Core.fmtVi(p.v, 1)} cm/s`);

    const padL = 42 * sc, padR = 24 * sc;
    const spanW = w - padL - padR;
    const xToPx = (xCm) => padL + (xCm / xMax) * spanW;

    const showTrans = p.waveType === 'transverse' || p.waveType === 'both';
    const showLong = p.waveType === 'longitudinal' || p.waveType === 'both';

    const transY = showLong ? 124 * sc : 158 * sc;
    const ampPx = (showLong ? 38 : 54) * sc;
    const longY = showTrans ? 248 * sc : 170 * sc;

    // 1. TRANSVERSE WAVE
    if (showTrans) {
      ctx.save();
      // Propagation direction arrow
      Rend.drawVectorArrow(ctx, padL, transY - ampPx - 14 * sc, padL + 78 * sc, transY - ampPx - 14 * sc, {
        color: th.accent, lineWidth: 2, sc, label: 'Chiều truyền v', labelAtMid: true, labelDy: -10, halo: th.halo
      });
      // Equilibrium line x
      ctx.strokeStyle = th.axis; ctx.lineWidth = 1.2 * sc;
      ctx.beginPath(); ctx.moveTo(padL, transY); ctx.lineTo(padL + spanW, transY); ctx.stroke();

      // Continuous wave profile u(x, t)
      ctx.strokeStyle = th.primary; ctx.lineWidth = 2.4 * sc;
      ctx.beginPath();
      const N = 220;
      for (let i = 0; i <= N; i++) {
        const xi = (xMax * i) / N;
        const u = Solver.evalProgressiveWave(p.A, p.f, p.v, xi, t, 0).u;
        const px = xToPx(xi), py = transY - (u / 5.0) * ampPx;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Bead particles along string (showing pure vertical oscillation!)
      const beads = 28;
      for (let i = 0; i <= beads; i++) {
        const xi = (xMax * i) / beads;
        const u = Solver.evalProgressiveWave(p.A, p.f, p.v, xi, t, 0).u;
        ctx.fillStyle = th.primary;
        ctx.beginPath(); ctx.arc(xToPx(xi), transY - (u / 5.0) * ampPx, 2.7 * sc, 0, Core.TWO_PI); ctx.fill();
      }

      // Wavelength λ caliper between first two visible crests
      if (p.showLambdaRuler && layers.showDimensions !== false) {
        const crestPhase = ((stM.omega * t) % Core.TWO_PI + Core.TWO_PI) % Core.TWO_PI;
        let xC1 = (crestPhase / stM.k);
        while (xC1 < 0.5) xC1 += lambda;
        const xC2 = xC1 + lambda;
        if (xC2 <= xMax - 0.3) {
          const px1 = xToPx(xC1), px2 = xToPx(xC2);
          const cy = transY - (p.A / 5.0) * ampPx - 14 * sc;
          ctx.strokeStyle = th.accent; ctx.lineWidth = 1.6 * sc;
          ctx.beginPath();
          ctx.moveTo(px1, cy - 4 * sc); ctx.lineTo(px1, cy + 8 * sc);
          ctx.moveTo(px2, cy - 4 * sc); ctx.lineTo(px2, cy + 8 * sc);
          ctx.moveTo(px1, cy); ctx.lineTo(px2, cy);
          ctx.stroke();
          ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.fillText(`λ = ${Core.fmtVi(lambda, 2)} cm`, (px1 + px2) * 0.5, cy - 3 * sc);
        }
      }

      // Draggable points M and N with velocity arrows (đi lên / đi xuống!)
      const drawPt = (xVal, stPt, lbl, col) => {
        const px = xToPx(xVal);
        const py = transY - (stPt.u / 5.0) * ampPx;
        if (p.showParticleVel && layers.showVectors !== false && stPt.dir !== 'rest') {
          const vLen = Core.clamp((stPt.vPart / Math.max(1e-4, stPt.A * stPt.omega)) * 30 * sc, -30 * sc, 30 * sc);
          Rend.drawVectorArrow(ctx, px, py, px, py - vLen, {
            color: col, lineWidth: 2.2, sc, label: stPt.dir === 'up' ? '↑' : '↓', labelDx: 10, labelDy: 0, halo: th.halo
          });
        }
        Rend.drawDragHandle(ctx, px, py, lbl, col, th, sc);
        return { x: px, y: py };
      };
      obj._hM = drawPt(p.xM, stM, 'M', th.accent);
      obj._hN = drawPt(p.xN, stN, 'N', th.secondary);
      obj._xMap = { padL, spanW, xMax };
      ctx.restore();
    } else {
      obj._xMap = { padL, spanW, xMax };
    }

    // 2. LONGITUDINAL WAVE (Compression & Rarefaction columns)
    if (showLong) {
      ctx.save();
      const boxH = 58 * sc;
      Rend.roundRectPath(ctx, padL - 6 * sc, longY - boxH * 0.5, spanW + 12 * sc, boxH, 8 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill();
      ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();

      ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(9.2 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText('Sóng dọc (Nén – Dãn dọc phương truyền sóng)', padL + 2 * sc, longY - boxH * 0.5 + 3 * sc);

      const cols = 42;
      const dxBase = spanW / cols;
      const dispScale = dxBase * 0.65 * (p.A / 3.0);
      for (let i = 1; i < cols; i++) {
        const xi = (xMax * i) / cols;
        const stI = Solver.evalProgressiveWave(p.A, p.f, p.v, xi, t, 0);
        const px = xToPx(xi) + (stI.u / p.A) * dispScale;
        // Highlight density: compression where du/dx < 0 (sin phase > 0)
        const comp = Math.sin(stI.phase); // +1 = max compression, -1 = max rarefaction
        const isHigh = comp > 0.45;
        ctx.strokeStyle = isHigh ? th.secondary : th.primary;
        ctx.lineWidth = (isHigh ? 2.2 : 1.3) * sc;
        ctx.beginPath();
        ctx.moveTo(px, longY - 12 * sc);
        ctx.lineTo(px, longY + 20 * sc);
        ctx.stroke();
        // Highlight one tracked particle at xM
        if (Math.abs(xi - p.xM) < xMax / (cols * 1.6)) {
          ctx.fillStyle = th.accent;
          ctx.beginPath(); ctx.arc(px, longY + 4 * sc, 4.5 * sc, 0, Core.TWO_PI); ctx.fill();
        }
      }
      if (!showTrans) {
        const xmPx = xToPx(p.xM), xnPx = xToPx(p.xN);
        Rend.drawDragHandle(ctx, xmPx, longY + 4 * sc, 'M', th.accent, th, sc);
        Rend.drawDragHandle(ctx, xnPx, longY + 4 * sc, 'N', th.secondary, th, sc);
        obj._hM = { x: xmPx, y: longY + 4 * sc };
        obj._hN = { x: xnPx, y: longY + 4 * sc };
      }
      ctx.restore();
    }

    // 3. Synchronized u_M(t) & u_N(t) mini graph (when space available)
    if (layers.showGraph !== false && (!showTrans || !showLong)) {
      const plotY = showTrans ? 234 * sc : 226 * sc;
      const tSpan = stM.T * 2;
      const ptsM = [], ptsN = [];
      for (let i = 0; i <= 120; i++) {
        const ti = (tSpan * i) / 120;
        ptsM.push({ x: ti, y: Solver.evalProgressiveWave(p.A, p.f, p.v, p.xM, ti, 0).u });
        ptsN.push({ x: ti, y: Solver.evalProgressiveWave(p.A, p.f, p.v, p.xN, ti, 0).u });
      }
      Rend.drawPlot(ctx, { x: 18 * sc, y: plotY, w: w - 36 * sc, h: h - plotY - 72 * sc }, [
        { points: ptsM, color: th.accent, lineWidth: 2.2 },
        { points: ptsN, color: th.secondary, lineWidth: 2.0, dashed: true }
      ], {
        theme: th, sc, title: 'Đồ thị dao động theo thời gian: u_M(t) (vàng) & u_N(t) (cam đứt)',
        xMin: 0, xMax: tSpan, yMin: -p.A * 1.2, yMax: p.A * 1.2, xLabel: 't (s)',
        cursorX: t % tSpan
      });
    }

    // Bottom Readout
    if (layers.showResults !== false) {
      const dirTxt = (d) => (d === 'up' ? 'Đang đi LÊN ↑' : (d === 'down' ? 'Đang đi XUỐNG ↓' : 'Tại biên (v=0)'));
      const lines = [
        { text: `λ = v/f = ${Core.fmtVi(lambda, 2)} cm | T = ${Core.fmtVi(stM.T, 2)} s | f = ${Core.fmtVi(p.f, 2)} Hz | v = ${Core.fmtVi(p.v, 1)} cm/s`, color: th.accent, bold: true },
        { text: `Khoảng cách MN: d = ${Core.fmtVi(phaseInfo.d, 2)} cm = ${Core.fmtVi(phaseInfo.dOverLambda, 2)}λ ⇒ Δφ = ${Core.fmtVi(phaseInfo.dPhi / Core.PI, 2)}π — ${phaseInfo.relation}`, color: th.tertiary, bold: true },
        { text: `Điểm M (x=${Core.fmtVi(p.xM, 1)}): u=${Core.fmtVi(stM.u, 2)} cm (${dirTxt(stM.dir)})  |  Điểm N (x=${Core.fmtVi(p.xN, 1)}): u=${Core.fmtVi(stN.u, 2)} cm (${dirTxt(stN.dir)})`, color: th.text }
      ];
      Rend.drawReadout(ctx, 16 * sc, h - 66 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  function getLocalHandles(obj) {
    const out = [];
    if (obj._hM) out.push({ role: 'pt_m', x: obj._hM.x, y: obj._hM.y });
    if (obj._hN) out.push({ role: 'pt_n', x: obj._hN.x, y: obj._hN.y });
    return out;
  }

  function dragLocalHandle(obj, role, lx) {
    if (!obj._xMap) return false;
    const { padL, spanW, xMax } = obj._xMap;
    const xCm = Number(Core.clamp(((lx - padL) / Math.max(1, spanW)) * xMax, 0, xMax).toFixed(2));
    if (role === 'pt_m') { obj.params.xM = xCm; return true; }
    if (role === 'pt_n') { obj.params.xN = xCm; return true; }
    return false;
  }

  const controlSchema = [
    { id: 'waveType', label: 'Dạng sóng (Ngang / Dọc / Cả 2)', defaultBasic: true },
    { id: 'f', label: 'Tần số sóng f (Hz)', defaultBasic: true },
    { id: 'v', label: 'Tốc độ truyền sóng v (cm/s)', defaultBasic: true },
    { id: 'A', label: 'Biên độ sóng A (cm)', defaultBasic: true },
    { id: 'xM', label: 'Vị trí điểm M (cm)', defaultBasic: false },
    { id: 'xN', label: 'Vị trí điểm N (cm)', defaultBasic: false },
    { id: 'toggles', label: 'Hiện thước λ & mũi tên chiều đi lên/xuống', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('waveType')) {
      body.appendChild(ui.createSelectChips('Loại sóng cơ', [
        { key: 'transverse', label: '〰️ Sóng ngang' },
        { key: 'longitudinal', label: '▥ Sóng dọc' },
        { key: 'both', label: '✨ Cả 2 loại' }
      ], p.waveType, (k) => { commit(); obj.params.waveType = k; helpers.redraw(); helpers.rerenderPanel(); }, 3));
    }
    if (visibleIds.has('f')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tần số f', min: 0.25, max: 3.0, step: 0.25, value: p.f, unit: 'Hz',
        onCommit: commit, onChange: (v) => { obj.params.f = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('v')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tốc độ truyền sóng v', min: 2, max: 16, step: 0.5, value: p.v, unit: 'cm/s',
        onCommit: commit, onChange: (v) => { obj.params.v = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('A')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Biên độ A', min: 0.5, max: 4.5, step: 0.5, value: p.A, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.A = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('xM')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tọa độ điểm M', min: 0, max: 18, step: 0.5, value: p.xM, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.xM = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('xN')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tọa độ điểm N', min: 0, max: 18, step: 0.5, value: p.xN, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.xN = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('toggles')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(ui.createToggleBtn('Thước λ', p.showLambdaRuler, () => { commit(); obj.params.showLambdaRuler = !obj.params.showLambdaRuler; helpers.redraw(); helpers.rerenderPanel(); }, '#0284C7'));
      row.appendChild(ui.createToggleBtn('Chiều ↑↓', p.showParticleVel, () => { commit(); obj.params.showParticleVel = !obj.params.showParticleVel; helpers.redraw(); helpers.rerenderPanel(); }, '#0F766E'));
      body.appendChild(row);
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '〰️ WAV01: Sóng ngang, Sóng dọc & Độ lệch pha',
    minW: 500, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
