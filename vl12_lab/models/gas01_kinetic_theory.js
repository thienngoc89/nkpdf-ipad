/**
 * GAS01 — Mô hình động học phân tử khí & Áp suất chất khí (VL12 Bài 8 & 12)
 * Side-by-side 2-chamber kinetic comparison (H2, He, N2, O2, CO2): live bouncing molecules scaled by v_rms,
 * pressure gauge, exact p = (2/3) μ E_đ = nRT/V, E_đ = (3/2) k_B T, v_rms = √(3RT/M)!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12GasSolver) || (typeof require === 'function' ? require('../gas_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Gas, Rend, Ser) {
  'use strict';

  const ID = 'gas01_kinetic_theory';
  const SHAPE_ID = 'vl12_gas_01_kinetic_theory';
  const SPECIES_KEYS = ['H2', 'He', 'N2', 'O2', 'CO2'];

  function validateParams(raw) {
    const p = {
      speciesA: 'H2', speciesB: 'O2', tempK: 300, nMol: 0.5, volL: 10,
      compareMode: true, showVectors: true, ...(raw || {})
    };
    if (!Gas.GAS_SPECIES[p.speciesA]) p.speciesA = 'H2';
    if (!Gas.GAS_SPECIES[p.speciesB]) p.speciesB = 'O2';
    p.tempK = Core.clamp(p.tempK, 100, 900);
    p.nMol = Core.clamp(p.nMol, 0.1, 3.0);
    p.volL = Core.clamp(p.volL, 2, 30);
    p.compareMode = p.compareMode !== false;
    p.showVectors = p.showVectors !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 520, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 10, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, {}, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawGasChamber(ctx, box, res, t, showVec, th, sc) {
    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 9 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.4 * sc; ctx.stroke();

    const col = th.isTv3 ? th.primary : res.sp.color;
    ctx.fillStyle = col;
    ctx.font = `800 ${Math.round(10.4 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(`${res.sp.name} · M = ${Core.fmtVi(res.sp.M * 1000, 0)} g/mol`, box.x + 10 * sc, box.y + 7 * sc, box.w - 92 * sc);

    // Mini pressure badge top right
    const badgeW = 78 * sc;
    Rend.roundRectPath(ctx, box.x + box.w - badgeW - 8 * sc, box.y + 5 * sc, badgeW, 18 * sc, 5 * sc);
    ctx.fillStyle = th.bg; ctx.fill();
    ctx.strokeStyle = th.accent; ctx.lineWidth = 1 * sc; ctx.stroke();
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(9.0 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Core.fmtVi(res.pAtm, 2)} atm`, box.x + box.w - badgeW * 0.5 - 8 * sc, box.y + 14 * sc);

    // Inner chamber scaled visually by V
    const pad = 12 * sc;
    const maxW = box.w - pad * 2;
    const maxH = box.h - 86 * sc;
    const volFrac = Core.clamp((res.V_L - 2) / 28, 0.28, 1.0);
    const chW = maxW * (0.45 + 0.55 * volFrac);
    const chX = box.x + pad;
    const chY = box.y + 30 * sc;

    ctx.fillStyle = th.bg; ctx.fillRect(chX, chY, chW, maxH);
    ctx.strokeStyle = th.axis; ctx.lineWidth = 1.6 * sc; ctx.strokeRect(chX, chY, chW, maxH);
    // Movable piston wall on the right
    ctx.fillStyle = th.muted; ctx.fillRect(chX + chW, chY - 2 * sc, 7 * sc, maxH + 4 * sc);

    // Molecules moving deterministically at speed proportional to v_rms!
    const count = Math.round(Core.clamp(10 + res.n * 14, 12, 36));
    const speedScale = Core.clamp(res.vRms / 500, 0.25, 3.8);
    const rMol = Core.clamp((2.6 + Math.cbrt(res.sp.M * 1000) * 1.1), 3.4, 6.2) * sc;
    for (let i = 0; i < count; i++) {
      const a0 = (i * 1.91 + 0.35) % Core.TWO_PI;
      const vx = Math.cos(a0) * speedScale * (0.65 + (i % 4) * 0.16);
      const vy = Math.sin(a0) * speedScale * (0.65 + ((i + 1) % 4) * 0.16);
      const ux = Math.abs((((i * 0.31 + t * vx * 0.42) % 2) + 2) % 2 - 1);
      const uy = Math.abs((((i * 0.57 + t * vy * 0.42) % 2) + 2) % 2 - 1);
      const px = chX + rMol + 2 + ux * Math.max(4, chW - rMol * 2 - 4);
      const py = chY + rMol + 2 + uy * Math.max(4, maxH - rMol * 2 - 4);

      if (showVec && i < 10) {
        const signX = (((i * 0.31 + t * vx * 0.42) % 2) + 2) % 2 < 1 ? 1 : -1;
        const signY = (((i * 0.57 + t * vy * 0.42) % 2) + 2) % 2 < 1 ? 1 : -1;
        const vl = Core.clamp(res.vRms / 95, 7, 22) * sc;
        const dx = Math.cos(a0) * signX * vl, dy = Math.sin(a0) * signY * vl;
        ctx.strokeStyle = th.accent; ctx.lineWidth = 1.1 * sc;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + dx, py + dy); ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(px, py, rMol, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.bg; ctx.lineWidth = 0.8 * sc; ctx.stroke();
    }

    // Bottom numeric summary per chamber
    const fy = chY + maxH + 10 * sc;
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(`v_rms = ${Core.fmtVi(res.vRms, 0)} m/s   |   E_đ = ${Core.fmtSci(res.Ed, 2)} J`, box.x + 10 * sc, fy, box.w - 20 * sc);
    ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`μ = ${Core.fmtSci(res.mu, 2)} m⁻³   |   p = ${Core.fmtVi(res.pPa / 1e5, 2)}·10⁵ Pa`, box.x + 10 * sc, fy + 16 * sc, box.w - 20 * sc);
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 440;
    const sc = Math.min(w / 720, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};
    const showVec = p.showVectors && layers.showVectors !== false;

    const resA = Gas.evalKineticGas(p.speciesA, p.tempK, p.nMol, p.volL);
    const resB = Gas.evalKineticGas(p.speciesB, p.tempK, p.nMol, p.volL);

    Rend.drawFrame(ctx, w, h, '💨 GAS01 — Mô hình động học phân tử khí & Áp suất chất khí (Bài 8 & 12)', th, sc, `T = ${Core.fmtVi(p.tempK, 0)} K (${Core.fmtVi(p.tempK - 273, 0)} °C)`);

    const topY = 44 * sc, chH = h - 134 * sc;
    if (p.compareMode) {
      const gap = 12 * sc;
      const cw = (w - 32 * sc - gap) * 0.5;
      drawGasChamber(ctx, { x: 16 * sc, y: topY, w: cw, h: chH }, resA, t, showVec, th, sc);
      drawGasChamber(ctx, { x: 16 * sc + cw + gap, y: topY, w: cw, h: chH }, resB, t, showVec, th, sc);
    } else {
      drawGasChamber(ctx, { x: 16 * sc, y: topY, w: w - 32 * sc, h: chH }, resA, t, showVec, th, sc);
    }

    if (layers.showResults !== false) {
      const ratioV = resA.vRms / Math.max(1e-6, resB.vRms);
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, [
        { text: `Công thức SGK:  E_đ = (3/2) k_B T = ${Core.fmtSci(resA.Ed, 2)} J   |   p = (2/3) μ E_đ = nRT/V = ${Core.fmtVi(resA.pPa / 1e5, 2)}·10⁵ Pa`, color: th.accent, bold: true },
        { text: p.compareMode
            ? `Nhận xét cùng (T, n, V):  E_đ(${p.speciesA}) = E_đ(${p.speciesB}) và p(${p.speciesA}) = p(${p.speciesB}) — nhưng khí nhẹ bay NHANH hơn: v(${p.speciesA})/v(${p.speciesB}) = √(M_B/M_A) = ${Core.fmtVi(ratioV, 2)} lần!`
            : `Khí ${resA.sp.name}: n = ${Core.fmtVi(p.nMol, 2)} mol, V = ${Core.fmtVi(p.volL, 1)} L, ρ = ${Core.fmtVi(resA.rho, 3)} kg/m³, v_rms = ${Core.fmtVi(resA.vRms, 0)} m/s`,
          color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'compareMode', label: 'So sánh 2 bình khí cùng T', defaultBasic: true },
    { id: 'speciesA', label: 'Chất khí bình A', defaultBasic: true },
    { id: 'speciesB', label: 'Chất khí bình B', defaultBasic: true },
    { id: 'tempK', label: 'Nhiệt độ tuyệt đối T (K)', defaultBasic: true },
    { id: 'volL', label: 'Thể tích bình V (L)', defaultBasic: false },
    { id: 'nMol', label: 'Số mol khí n (mol)', defaultBasic: false },
    { id: 'showVectors', label: 'Hiện vectơ vận tốc phân tử', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    const spItems = SPECIES_KEYS.map((k) => ({ key: k, label: `${k} (${Gas.GAS_SPECIES[k].M * 1000})` }));

    if (visibleIds.has('compareMode')) {
      body.appendChild(ui.createToggleBtn(p.compareMode ? '⚖ So sánh 2 khí: BẬT' : '⚖ Xem 1 khí', p.compareMode, () => {
        commit(); obj.params.compareMode = !obj.params.compareMode; helpers.redraw(); helpers.rerenderPanel();
      }, '#0284C7'));
    }
    if (visibleIds.has('speciesA')) {
      body.appendChild(ui.createDropdown('Chất khí A', spItems, p.speciesA, (k) => { commit(); obj.params.speciesA = k; helpers.redraw(); }));
    }
    if (visibleIds.has('speciesB') && p.compareMode) {
      body.appendChild(ui.createDropdown('Chất khí B', spItems, p.speciesB, (k) => { commit(); obj.params.speciesB = k; helpers.redraw(); }));
    }
    if (visibleIds.has('tempK')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Nhiệt độ T', min: 100, max: 900, step: 10, value: p.tempK, unit: 'K',
        fmt: (v) => `${v} K (${v - 273}°C)`,
        onCommit: commit, onChange: (v) => { obj.params.tempK = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('volL')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Thể tích V', min: 2, max: 30, step: 0.5, value: p.volL, unit: 'L',
        onCommit: commit, onChange: (v) => { obj.params.volL = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('nMol')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Số mol n', min: 0.1, max: 3.0, step: 0.1, value: p.nMol, unit: 'mol',
        onCommit: commit, onChange: (v) => { obj.params.nMol = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('showVectors')) {
      body.appendChild(ui.createToggleBtn(p.showVectors ? '↗ Vectơ vận tốc: BẬT' : '↗ Vectơ vận tốc: TẮT', p.showVectors, () => {
        commit(); obj.params.showVectors = !obj.params.showVectors; helpers.redraw(); helpers.rerenderPanel();
      }, '#16A34A'));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '💨 GAS01: Động học phân tử & Áp suất khí', minW: 520, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
