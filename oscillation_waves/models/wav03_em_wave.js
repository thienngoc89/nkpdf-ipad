/**
 * WAV03 — Sóng điện từ (3D E ⊥ B ⊥ v) & Thang sóng điện từ tương tác 7 miền (VL11 Bài 11)
 * Oblique 3D vector wave rendering E (vertical plane) & B (horizontal plane) in phase and orthogonal
 * to propagation direction v, PLUS interactive 7-band EM spectrum bar (Radio -> Gamma, 380-760nm visible)!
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

  const ID = 'wav03_em_wave';
  const SHAPE_ID = 'vl11_wav_03_em_wave';

  function validateParams(raw) {
    const p = {
      log10Lambda: -6.26, // ~550 nm green visible light
      showE: true,
      showB: true,
      showVectors: true,
      waveCycles: 2.2,
      ...(raw || {})
    };
    p.log10Lambda = Core.clamp(p.log10Lambda, -13, 3);
    p.showE = p.showE !== false;
    p.showB = p.showB !== false;
    p.showVectors = p.showVectors !== false;
    p.waveCycles = Core.clamp(p.waveCycles, 1.0, 4.0);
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
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    return Core.stepOscTime(obj, dt);
  }

  function fmtSci(val, unit) {
    if (val >= 0.01 && val < 10000) return `${Core.fmtVi(val, 2)} ${unit}`;
    const exp = Math.floor(Math.log10(Math.abs(val)));
    const mant = val / Math.pow(10, exp);
    return `${Core.fmtVi(mant, 2)}·10^(${exp}) ${unit}`;
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 430;
    const sc = Math.min(w / 720, h / 430);
    const layers = obj.layers || {};
    const t = Core.safeNum(obj.time, 0);
    const em = Solver.evalEMWave(p.log10Lambda);

    Rend.drawFrame(ctx, w, h, '📡 WAV03 — Sóng điện từ (E ⊥ B ⊥ v) & Thang sóng điện từ', th, sc, `c = 3·10⁸ m/s | ${em.band.name}`);

    // 1. Oblique 3D Electromagnetic Wave Renderer
    const ox = 72 * sc, oy = 148 * sc;
    const axisLen = w - 120 * sc;
    const ampE = 64 * sc;
    const ampB = 54 * sc;
    // Oblique projection for Z axis (B horizontal plane): (-0.62, +0.46)
    const zx = -0.62, zy = 0.46;

    ctx.save();
    // 3D triad axes (v along +x, E along +y up, B along +z oblique)
    Rend.drawVectorArrow(ctx, ox, oy, ox + axisLen + 14 * sc, oy, { color: th.axis, lineWidth: 1.8, sc, label: 'v (c)', labelDx: 10, labelDy: -8, halo: th.halo });
    Rend.drawVectorArrow(ctx, ox, oy + 46 * sc, ox, oy - ampE - 18 * sc, { color: th.secondary, lineWidth: 1.6, sc, label: 'E', labelDx: -10, labelDy: 0, halo: th.halo });
    Rend.drawVectorArrow(ctx, ox - zx * 34 * sc, oy - zy * 34 * sc, ox + zx * (ampB + 22 * sc), oy + zy * (ampB + 22 * sc), {
      color: th.primary, lineWidth: 1.6, sc, label: 'B', labelDx: -12, labelDy: 8, halo: th.halo
    });

    const N = 160;
    const phaseSpeed = Core.TWO_PI * 1.0; // visual animation angular speed
    const colE = th.isTv3 ? '#FF9800' : (em.isVisible ? em.color : th.secondary);
    const colB = th.isTv3 ? '#FFD54F' : th.primary;

    // Draw B-field (horizontal oblique plane)
    if (p.showB) {
      if (p.showVectors && layers.showVectors !== false) {
        const combCount = 26;
        for (let i = 1; i <= combCount; i++) {
          const frac = i / combCount;
          const val = Math.sin(Core.TWO_PI * p.waveCycles * frac - phaseSpeed * t);
          const bx0 = ox + frac * axisLen;
          const bx1 = bx0 + zx * val * ampB;
          const by1 = oy + zy * val * ampB;
          ctx.strokeStyle = colB; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2 * sc;
          ctx.beginPath(); ctx.moveTo(bx0, oy); ctx.lineTo(bx1, by1); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = colB; ctx.lineWidth = 2.4 * sc;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const frac = i / N;
        const val = Math.sin(Core.TWO_PI * p.waveCycles * frac - phaseSpeed * t);
        const px = ox + frac * axisLen + zx * val * ampB;
        const py = oy + zy * val * ampB;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Draw E-field (vertical plane)
    if (p.showE) {
      if (p.showVectors && layers.showVectors !== false) {
        const combCount = 26;
        for (let i = 1; i <= combCount; i++) {
          const frac = i / combCount;
          const val = Math.sin(Core.TWO_PI * p.waveCycles * frac - phaseSpeed * t);
          const ex0 = ox + frac * axisLen;
          const ey1 = oy - val * ampE;
          ctx.strokeStyle = colE; ctx.globalAlpha = 0.65; ctx.lineWidth = 1.3 * sc;
          ctx.beginPath(); ctx.moveTo(ex0, oy); ctx.lineTo(ex0, ey1); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = colE; ctx.lineWidth = 2.6 * sc;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const frac = i / N;
        const val = Math.sin(Core.TWO_PI * p.waveCycles * frac - phaseSpeed * t);
        const px = ox + frac * axisLen;
        const py = oy - val * ampE;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 2. Interactive 7-Band Electromagnetic Spectrum Bar (log10Lambda from +3 Radio -> -13 Gamma)
    const barX = 24 * sc, barY = 264 * sc, barW = w - 48 * sc, barH = 38 * sc;
    const logToX = (lg) => barX + ((3 - lg) / 16) * barW; // Left: long lambda (Radio), Right: short lambda (Gamma)

    ctx.save();
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText('Thang sóng điện từ (Kéo con trỏ dọc thang để đổi bước sóng λ từ Vô tuyến → Tia Gamma):', barX, barY - 5 * sc);

    // Band segments
    const bandLabels = [
      { l0: 3, l1: -1, txt: 'Vô tuyến', col: '#0284C7' },
      { l0: -1, l1: -3, txt: 'Vi sóng', col: '#4F46E5' },
      { l0: -3, l1: -6.12, txt: 'Hồng ngoại', col: '#E11D48' },
      { l0: -6.12, l1: -6.42, txt: 'AS', col: '#FACC15' },
      { l0: -6.42, l1: -8, txt: 'Tử ngoại', col: '#9333EA' },
      { l0: -8, l1: -11, txt: 'Tia X', col: '#0891B2' },
      { l0: -11, l1: -13, txt: 'Gamma γ', col: '#15803D' }
    ];
    bandLabels.forEach((b) => {
      const x0 = logToX(b.l0), x1 = logToX(b.l1);
      ctx.fillStyle = b.col;
      ctx.fillRect(x0, barY, Math.max(3, x1 - x0), barH);
      ctx.strokeStyle = th.bg; ctx.lineWidth = 1 * sc;
      ctx.strokeRect(x0, barY, Math.max(3, x1 - x0), barH);
      if (x1 - x0 > 24 * sc) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(b.txt, (x0 + x1) * 0.5, barY + barH * 0.5);
      }
    });

    // Spectrum marker handle
    const curX = logToX(p.log10Lambda);
    ctx.strokeStyle = th.accent; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(curX, barY - 4 * sc); ctx.lineTo(curX, barY + barH + 10 * sc); ctx.stroke();
    Rend.drawDragHandle(ctx, curX, barY + barH + 12 * sc, 'λ', em.color, th, sc * 0.9);
    obj._specMap = { barX, barW };
    obj._hSpec = { x: curX, y: barY + barH + 12 * sc };
    ctx.restore();

    // Bottom Readout
    if (layers.showResults !== false) {
      const wlStr = em.isVisible ? `${Core.fmtVi(em.lambdaNm, 0)} nm (Ánh sáng nhìn thấy)` : fmtSci(em.lambda, 'm');
      Rend.drawReadout(ctx, 16 * sc, h - 66 * sc, w - 32 * sc, [
        { text: `Miền sóng: ${em.band.name}  |  λ = ${wlStr}  |  f = c/λ = ${fmtSci(em.freq, 'Hz')}`, color: th.accent, bold: true },
        { text: `Đặc trưng: Sóng ngang (E ⊥ B ⊥ v), E và B luôn DAO ĐỘNG CÙNG PHA, truyền được trong chân không (c = 3·10⁸ m/s)`, color: th.text },
        { text: `Ứng dụng thực tế (SGK): ${em.band.app}`, color: th.tertiary }
      ], th, sc);
    }
  }

  function getLocalHandles(obj) {
    return obj._hSpec ? [{ role: 'spec_lambda', x: obj._hSpec.x, y: obj._hSpec.y }] : [];
  }

  function dragLocalHandle(obj, role, lx) {
    if (role !== 'spec_lambda' || !obj._specMap) return false;
    const { barX, barW } = obj._specMap;
    const u = Core.clamp((lx - barX) / Math.max(1, barW), 0, 1);
    obj.params.log10Lambda = Number((3 - u * 16).toFixed(2));
    return true;
  }

  const controlSchema = [
    { id: 'band', label: 'Chọn nhanh 7 miền sóng điện từ', defaultBasic: true },
    { id: 'log10Lambda', label: 'Bước sóng log₁₀(λ) (m)', defaultBasic: true },
    { id: 'fields', label: 'Bật/tắt vectơ E, B & đường sức', defaultBasic: true },
    { id: 'waveCycles', label: 'Số bước sóng hiển thị', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('band')) {
      const picks = [
        { key: '1', label: '📻 Vô tuyến', lg: 1.0 },
        { key: '2', label: '📡 Vi sóng', lg: -2.0 },
        { key: '3', label: '🔥 Hồng ngoại', lg: -5.0 },
        { key: '4', label: '🌈 Ánh sáng', lg: -6.26 },
        { key: '5', label: '☀️ Tử ngoại', lg: -7.2 },
        { key: '6', label: '🦴 Tia X', lg: -9.5 },
        { key: '7', label: '☢️ Gamma', lg: -12.0 }
      ];
      body.appendChild(ui.createSelectChips('Chọn nhanh miền sóng', picks, '', (k) => {
        const hit = picks.find((x) => x.key === k);
        if (hit) { commit(); obj.params.log10Lambda = hit.lg; helpers.redraw(); helpers.rerenderPanel(); }
      }, 2));
    }
    if (visibleIds.has('log10Lambda')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bước sóng log₁₀(λ)', min: -13, max: 3, step: 0.1, value: p.log10Lambda,
        fmt: (v) => `10^(${Core.fmt(v, 1)}) m`,
        onCommit: commit, onChange: (v) => { obj.params.log10Lambda = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('fields')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      row.appendChild(ui.createToggleBtn('Điện trường E', p.showE, () => { commit(); obj.params.showE = !obj.params.showE; helpers.redraw(); helpers.rerenderPanel(); }, '#EA580C'));
      row.appendChild(ui.createToggleBtn('Từ trường B', p.showB, () => { commit(); obj.params.showB = !obj.params.showB; helpers.redraw(); helpers.rerenderPanel(); }, '#0284C7'));
      row.appendChild(ui.createToggleBtn('Lược vectơ', p.showVectors, () => { commit(); obj.params.showVectors = !obj.params.showVectors; helpers.redraw(); helpers.rerenderPanel(); }, '#0F766E'));
      body.appendChild(row);
    }
    if (visibleIds.has('waveCycles')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Số chu kì hiển thị', min: 1.0, max: 4.0, step: 0.2, value: p.waveCycles,
        onCommit: commit, onChange: (v) => { obj.params.waveCycles = v; helpers.redraw(); }
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '📡 WAV03: Sóng điện từ & Thang sóng',
    minW: 500, minH: 320, allowRotate: false,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
