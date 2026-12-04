/**
 * WAV06 — Sóng dừng trên dây (2 đầu cố định & 1 đầu cố định – 1 đầu tự do) (VL11 Bài 13 & 14)
 * Features separate toggles for Incident wave, Reflected wave, Standing wave, and Max Envelope ±2A|sin(kx)|,
 * draggable points M & N with live amplitude + same-phase / anti-phase checker,
 * and 1-tap jumps to Bụng cực đại (t=0) & Dây duỗi thẳng (t=T/4)!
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

  const ID = 'wav06_standing_wave';
  const SHAPE_ID = 'vl11_wav_06_standing_wave';

  function validateParams(raw) {
    const p = {
      boundaryMode: 'fixed_fixed', // 'fixed_fixed' | 'fixed_free'
      L: 1.2,      // m
      n: 3,        // harmonic / loops
      A: 2.0,      // cm (single-wave amplitude -> antinode = 2A)
      v: 2.4,      // m/s
      xM: 0.20,    // m
      xN: 0.60,    // m
      showEnvelope: true,
      showComponents: false, // show incident + reflected waves!
      ...(raw || {})
    };
    p.boundaryMode = p.boundaryMode === 'fixed_free' ? 'fixed_free' : 'fixed_fixed';
    p.L = Core.clamp(p.L, 0.4, 3.0);
    p.n = Math.round(Core.clamp(p.n, 1, 7));
    p.A = Core.clamp(p.A, 0.5, 4.0);
    p.v = Core.clamp(p.v, 0.6, 12.0);
    p.xM = Core.clamp(p.xM, 0, p.L);
    p.xN = Core.clamp(p.xN, 0, p.L);
    p.showEnvelope = p.showEnvelope !== false;
    p.showComponents = Boolean(p.showComponents);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 420;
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
    Core.syncParamsInPlace(obj, validateParams, { boundaryMode: obj.params ? obj.params.boundaryMode : 'fixed_fixed' }, true);
    const st = Solver.evalStandingWave(obj.params, 0);
    obj.tMax = st.T * 4;
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    const st = Solver.evalStandingWave(obj.params, 0);
    obj.tMax = Math.max(1.5, st.T * 4);
    return Core.stepOscTime(obj, dt);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 420;
    const sc = Math.min(w / 720, h / 420);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const st = Solver.evalStandingWave(p, t);
    obj.tMax = Math.max(1.5, st.T * 4);

    const title = p.boundaryMode === 'fixed_fixed'
      ? `🌊 WAV06 — Sóng dừng 2 đầu cố định (L = ${p.n}·λ/2)`
      : `🌊 WAV06 — Sóng dừng 1 đầu cố định – 1 đầu tự do (L = ${2 * p.n - 1}·λ/4)`;
    Rend.drawFrame(ctx, w, h, title, th, sc, `${st.nodeCount} nút · ${st.antinodeCount} bụng | t = ${t.toFixed(2)} s`);

    const padL = 52 * sc, padR = 52 * sc;
    const spanW = w - padL - padR;
    const midY = 186 * sc;
    const ampPx = 88 * sc;
    const xToPx = (xM) => padL + (xM / p.L) * spanW;
    const uToPy = (uCm) => midY - (uCm / (2 * 4.0)) * ampPx * (4.0 / Math.max(2, p.A));

    ctx.save();
    // Left fixed clamp (Always fixed)
    Rend.drawHatchedWall(ctx, padL, midY - 62 * sc, padL, midY + 62 * sc, 'left', th, sc);

    // Right end: Fixed clamp OR Free sliding ring on rod!
    if (p.boundaryMode === 'fixed_fixed') {
      ctx.strokeStyle = th.axis; ctx.lineWidth = 2.4 * sc;
      ctx.beginPath(); ctx.moveTo(padL + spanW, midY - 62 * sc); ctx.lineTo(padL + spanW, midY + 62 * sc); ctx.stroke();
    } else {
      // Vertical smooth guide rod + free sliding ring
      ctx.strokeStyle = th.muted; ctx.lineWidth = 2.6 * sc;
      ctx.beginPath(); ctx.moveTo(padL + spanW, midY - ampPx - 14 * sc); ctx.lineTo(padL + spanW, midY + ampPx + 14 * sc); ctx.stroke();
      const ringY = uToPy(st.uAt(p.L));
      ctx.strokeStyle = th.accent; ctx.lineWidth = 2.6 * sc;
      ctx.beginPath(); ctx.arc(padL + spanW, ringY, 6.5 * sc, 0, Core.TWO_PI); ctx.stroke();
    }

    // Equilibrium dashed centerline
    ctx.strokeStyle = th.guide; ctx.lineWidth = 1.1 * sc; ctx.setLineDash([4 * sc, 4 * sc]);
    ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(padL + spanW, midY); ctx.stroke();
    ctx.setLineDash([]);

    const N = 220;

    // 1. Optional Incident & Reflected component traveling waves
    if (p.showComponents) {
      ctx.save();
      ctx.setLineDash([5 * sc, 4 * sc]);
      ctx.lineWidth = 1.6 * sc;
      ctx.strokeStyle = th.tertiary;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const xi = (p.L * i) / N;
        const px = xToPx(xi), py = uToPy(st.uIncAt(xi));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = th.secondary;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const xi = (p.L * i) / N;
        const px = xToPx(xi), py = uToPy(st.uRefAt(xi));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 2. Envelope ±2A|sin(kx)|
    if (p.showEnvelope) {
      ctx.save();
      ctx.strokeStyle = th.isTv3 ? 'rgba(255,213,79,0.45)' : 'rgba(56,189,248,0.45)';
      ctx.lineWidth = 1.5 * sc;
      ctx.setLineDash([4 * sc, 3 * sc]);
      for (const sgn of [1, -1]) {
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const xi = (p.L * i) / N;
          const px = xToPx(xi), py = uToPy(sgn * st.envAt(xi));
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Resultant Standing Wave String
    ctx.strokeStyle = th.primary;
    ctx.lineWidth = 3.0 * sc;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const xi = (p.L * i) / N;
      const px = xToPx(xi), py = uToPy(st.uAt(xi));
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // 4. Mark Nodes (Nút) and Antinodes (Bụng)
    ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    for (const xn of st.nodes) {
      const px = xToPx(xn);
      ctx.fillStyle = th.danger;
      ctx.beginPath(); ctx.arc(px, midY, 4.2 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.textBaseline = 'top';
      ctx.fillText('N', px, midY + 8 * sc);
    }
    for (const xa of st.antinodes) {
      const px = xToPx(xa);
      ctx.fillStyle = th.accent;
      ctx.textBaseline = 'bottom';
      ctx.fillText('B', px, midY - ampPx - 4 * sc);
    }

    // Wavelength half-loop λ/2 dimension brace on first loop
    if (layers.showDimensions !== false && st.nodes.length >= 2) {
      const x0 = xToPx(st.nodes[0]), x1 = xToPx(st.nodes[1]);
      const by = midY + ampPx + 14 * sc;
      ctx.strokeStyle = th.accent; ctx.lineWidth = 1.4 * sc;
      ctx.beginPath();
      ctx.moveTo(x0, by - 4 * sc); ctx.lineTo(x0, by + 4 * sc);
      ctx.moveTo(x1, by - 4 * sc); ctx.lineTo(x1, by + 4 * sc);
      ctx.moveTo(x0, by); ctx.lineTo(x1, by);
      ctx.stroke();
      ctx.fillStyle = th.accent; ctx.textBaseline = 'top';
      ctx.fillText(`λ/2 = ${Core.fmtVi(st.lambda * 0.5 * 100, 1)} cm`, (x0 + x1) * 0.5, by + 4 * sc);
    }

    // 5. Draggable Probe Points M & N
    const drawProbe = (xPos, lbl, col) => {
      const px = xToPx(xPos);
      const py = uToPy(st.uAt(xPos));
      ctx.strokeStyle = col; ctx.lineWidth = 1.1 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(px, midY); ctx.lineTo(px, py); ctx.stroke();
      ctx.setLineDash([]);
      Rend.drawDragHandle(ctx, px, py, lbl, col, th, sc);
      return { x: px, y: py };
    };
    obj._hM = drawProbe(p.xM, 'M', th.accent);
    obj._hN = drawProbe(p.xN, 'N', th.secondary);
    obj._strMap = { padL, spanW, L: p.L };
    ctx.restore();

    // Bottom Readout
    if (layers.showResults !== false) {
      const rel = st.comparePoints(p.xM, p.xN);
      const condStr = p.boundaryMode === 'fixed_fixed'
        ? `L = ${p.n}·(λ/2) ⇒ λ = ${Core.fmtVi(st.lambda * 100, 1)} cm | f = ${Core.fmtVi(st.f, 2)} Hz`
        : `L = ${2 * p.n - 1}·(λ/4) ⇒ λ = ${Core.fmtVi(st.lambda * 100, 1)} cm | f = ${Core.fmtVi(st.f, 2)} Hz`;
      const isFlat = Math.abs(Math.cos(st.omega * t)) < 0.04;
      Rend.drawReadout(ctx, 16 * sc, h - 68 * sc, w - 32 * sc, [
        { text: `${condStr} | Biên độ bụng A_b = 2A = ${Core.fmtVi(st.Ab, 1)} cm${isFlat ? ' — 📏 DÂY ĐANG DUỖI THẲNG!' : ''}`, color: th.accent, bold: true },
        { text: `M (x=${Core.fmtVi(p.xM * 100, 0)} cm): A_M = ${Core.fmtVi(st.envAt(p.xM), 2)} cm  |  N (x=${Core.fmtVi(p.xN * 100, 0)} cm): A_N = ${Core.fmtVi(st.envAt(p.xN), 2)} cm`, color: th.text },
        { text: `Quan hệ pha giữa M và N: ${rel}  (Kéo M, N dọc dây để kiểm chứng!)`, color: th.tertiary, bold: true }
      ], th, sc);
    }
  }

  function getLocalHandles(obj) {
    const out = [];
    if (obj._hM) out.push({ role: 'pt_m', x: obj._hM.x, y: obj._hM.y });
    if (obj._hN) out.push({ role: 'pt_n', x: obj._hN.x, y: obj._hN.y });
    return out;
  }

  function dragLocalHandle(obj, role, lx) {
    if (!obj._strMap) return false;
    const { padL, spanW, L } = obj._strMap;
    const xm = Number(Core.clamp(((lx - padL) / Math.max(1, spanW)) * L, 0, L).toFixed(3));
    if (role === 'pt_m') { obj.params.xM = xm; return true; }
    if (role === 'pt_n') { obj.params.xN = xm; return true; }
    return false;
  }

  const controlSchema = [
    { id: 'boundaryMode', label: 'Điều kiện 2 đầu dây (2 cố định / 1 cố định 1 tự do)', defaultBasic: true },
    { id: 'n', label: 'Số bó / Bậc sóng dừng n', defaultBasic: true },
    { id: 'snapStates', label: 'Tua nhanh mốc (Bụng cực đại / Dây duỗi thẳng)', defaultBasic: true },
    { id: 'layersWav', label: 'Hiện sóng tới + phản xạ & đường bao', defaultBasic: true },
    { id: 'L', label: 'Chiều dài dây L (m)', defaultBasic: false },
    { id: 'v', label: 'Tốc độ truyền sóng v (m/s)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('boundaryMode')) {
      body.appendChild(ui.createSelectChips('Điều kiện 2 đầu dây', [
        { key: 'fixed_fixed', label: '2 đầu cố định' },
        { key: 'fixed_free', label: '1 cố định · 1 tự do' }
      ], p.boundaryMode, (k) => { commit(); obj.params.boundaryMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('n')) {
      body.appendChild(ui.createTouchSlider({
        label: p.boundaryMode === 'fixed_fixed' ? 'Số bó sóng n' : 'Bậc sóng dừng n (số bụng)',
        min: 1, max: 7, step: 1, value: p.n,
        fmt: (v) => `${v}`,
        onCommit: commit, onChange: (v) => { obj.params.n = Math.round(v); helpers.redraw(); }
      }));
    }
    if (visibleIds.has('snapStates')) {
      const st = Solver.evalStandingWave(p, 0);
      body.appendChild(ui.createSelectChips('Tua nhanh trạng thái dây', [
        { key: 'max', label: '⛰️ Bụng cực đại (t=0)' },
        { key: 'flat', label: '➖ Dây duỗi thẳng (T/4)' },
        { key: 'opp', label: '🔄 Đảo cực đại (T/2)' }
      ], '', (k) => {
        commit();
        const tMap = { max: 0, flat: st.T * 0.25, opp: st.T * 0.5 };
        Core.scrubTo(obj, tMap[k] || 0);
        helpers.redraw(); helpers.rerenderPanel();
      }, 3));
    }
    if (visibleIds.has('layersWav')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(ui.createToggleBtn('Sóng tới + phản xạ', p.showComponents, () => { commit(); obj.params.showComponents = !obj.params.showComponents; helpers.redraw(); helpers.rerenderPanel(); }, '#EA580C'));
      row.appendChild(ui.createToggleBtn('Đường bao ±2A', p.showEnvelope, () => { commit(); obj.params.showEnvelope = !obj.params.showEnvelope; helpers.redraw(); helpers.rerenderPanel(); }, '#0284C7'));
      body.appendChild(row);
    }
    if (visibleIds.has('L')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Chiều dài dây L', min: 0.4, max: 2.4, step: 0.1, value: p.L, unit: 'm',
        onCommit: commit, onChange: (v) => { obj.params.L = v; obj.params.xM = Core.clamp(p.xM, 0, v); obj.params.xN = Core.clamp(p.xN, 0, v); helpers.redraw(); }
      }));
    }
    if (visibleIds.has('v')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tốc độ truyền sóng v', min: 0.8, max: 10, step: 0.2, value: p.v, unit: 'm/s',
        onCommit: commit, onChange: (v) => { obj.params.v = v; helpers.redraw(); }
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '🌊 WAV06: Sóng dừng trên dây (2 CĐ & 1 CĐ 1 TD)',
    minW: 500, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
