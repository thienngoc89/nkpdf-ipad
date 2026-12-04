/**
 * NUC03 — Hiện tượng phóng xạ: Tia α, β⁺, β⁻, γ trong điện trường + Đâm xuyên + Định luật N(t) = N₀·2^(−t/T) (VL12 Bài 23)
 * Mode 1: Ray deflection in E-field (α bends gently to −, β⁻ bends strongly to +, γ straight) & Paper/Al/Pb shields (H.23.3)!
 * Mode 2: 100-atom live decay grid + synchronized N(t) & ΔN(t) plots + C-14 archaeological dating & medical isotopes!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12NuclearSolver) || (typeof require === 'function' ? require('../nuclear_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Nuc, Rend, Ser) {
  'use strict';

  const ID = 'nuc03_radioactivity_rays';
  const SHAPE_ID = 'vl12_nuc_03_radioactivity_rays';
  const ISO_KEYS = Object.keys(Nuc.ISOTOPES_DECAY);

  function validateParams(raw) {
    const p = { subMode: 'decay', isotope: 'C14', tOverT: 1.5, showShields: true, ...(raw || {}) };
    p.subMode = p.subMode === 'rays' ? 'rays' : 'decay';
    if (!Nuc.ISOTOPES_DECAY[p.isotope]) p.isotope = 'C14';
    p.tOverT = Core.clamp(p.tOverT, 0, 5.0);
    p.showShields = p.showShields !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 750, h = 450;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 350,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: true, time: 0, tMax: 5.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'decay' }, true); Core.resetTime(obj); }
  function step(obj, dt) {
    const adv = Core.stepTime(obj, dt);
    if (adv && obj.isRunning && obj.params && obj.params.subMode === 'decay') {
      obj.params.tOverT = Number(Core.clamp(obj.time, 0, 5.0).toFixed(2));
    }
    return adv;
  }

  function drawRaysMode(ctx, w, h, sc, p, th) {
    const gap = 12 * sc;
    const bw = (w - 32 * sc - gap) * 0.5, bh = h - 134 * sc, by = 46 * sc;

    // Left: Deflection in Electric Field (+ top plate, − bottom plate)
    ctx.save();
    const lx = 16 * sc;
    Rend.roundRectPath(ctx, lx, by, bw, bh, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.stroke();
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('1. Độ lệch tia phóng xạ trong Điện trường E', lx + bw * 0.5, by + 16 * sc);

    // Lead source box on left
    const sx = lx + 28 * sc, sy = by + bh * 0.54;
    ctx.fillStyle = '#475569'; ctx.fillRect(sx - 16 * sc, sy - 20 * sc, 28 * sc, 40 * sc);
    ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(sx - 2 * sc, sy, 5 * sc, 0, Core.TWO_PI); ctx.fill();

    // Capacitor plates (+ top, - bottom)
    const plX = lx + 96 * sc, plW = bw - 140 * sc;
    ctx.fillStyle = th.danger; ctx.fillRect(plX, by + 36 * sc, plW, 8 * sc);
    ctx.fillStyle = th.primary; ctx.fillRect(plX, by + bh - 26 * sc, plW, 8 * sc);
    ctx.fillStyle = th.danger; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText('+ + + + + Bản dương (+)', plX + plW * 0.5, by + 54 * sc);
    ctx.fillStyle = th.primary;
    ctx.fillText('− − − − − Bản âm (−)', plX + plW * 0.5, by + bh - 34 * sc);

    // 3 beams: γ (straight), α (+2e heavy -> slight bend DOWN toward −), β⁻ (−e light -> sharp bend UP toward +)!
    const xEnd = lx + bw - 22 * sc;
    // γ straight
    ctx.strokeStyle = th.tertiary; ctx.lineWidth = 2.4 * sc; ctx.setLineDash([5 * sc, 3 * sc]);
    ctx.beginPath(); ctx.moveTo(sx + 12 * sc, sy); ctx.lineTo(xEnd, sy); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = th.tertiary; ctx.textAlign = 'right'; ctx.fillText('γ (0e) đi thẳng', xEnd, sy - 7 * sc);
    // β⁻ sharp bend UP
    ctx.strokeStyle = th.primary; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(sx + 12 * sc, sy); ctx.quadraticCurveTo(plX + plW * 0.55, sy, plX + plW * 0.85, by + 46 * sc); ctx.stroke();
    ctx.fillStyle = th.primary; ctx.textAlign = 'right'; ctx.fillText('β⁻ (e⁻) lệch MẠNH về (+)', xEnd, by + 72 * sc);
    // α gentle bend DOWN
    ctx.strokeStyle = th.danger; ctx.lineWidth = 2.8 * sc;
    ctx.beginPath(); ctx.moveTo(sx + 12 * sc, sy); ctx.quadraticCurveTo(plX + plW * 0.6, sy, xEnd, sy + 52 * sc); ctx.stroke();
    ctx.fillStyle = th.danger; ctx.textAlign = 'right'; ctx.fillText('α (⁴₂He) lệch nhẹ về (−)', xEnd, sy + 64 * sc);
    ctx.restore();

    // Right: Penetrating Power (SGK H.23.3: Paper stops α, Al stops β, Thick Pb attenuates γ!)
    ctx.save();
    const rx = lx + bw + gap;
    Rend.roundRectPath(ctx, rx, by, bw, bh, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.stroke();
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('2. Khả năng đâm xuyên (SGK H.23.3)', rx + bw * 0.5, by + 16 * sc);

    const shields = [
      { x: rx + bw * 0.34, w: 8 * sc, col: '#F8FAFC', lbl: 'Giấy' },
      { x: rx + bw * 0.58, w: 14 * sc, col: '#94A3B8', lbl: 'Nhôm (Al)' },
      { x: rx + bw * 0.82, w: 22 * sc, col: '#475569', lbl: 'Chì dày (Pb)' }
    ];
    shields.forEach((sh) => {
      ctx.fillStyle = sh.col; ctx.fillRect(sh.x, by + 46 * sc, sh.w, bh - 76 * sc);
      ctx.strokeStyle = th.border; ctx.strokeRect(sh.x, by + 46 * sc, sh.w, bh - 76 * sc);
      ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(8.6 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText(sh.lbl, sh.x + sh.w * 0.5, by + bh - 16 * sc);
    });

    const raysY = [by + 84 * sc, by + 138 * sc, by + 192 * sc];
    const rStart = rx + 24 * sc;
    Rend.drawVectorArrow(ctx, rStart, raysY[0], shields[0].x, raysY[0], { color: th.danger, sc, label: 'Tia α (bị giấy chặn)', labelAtMid: true, labelDy: -12, halo: th.halo });
    Rend.drawVectorArrow(ctx, rStart, raysY[1], shields[1].x, raysY[1], { color: th.primary, sc, label: 'Tia β (bị nhôm chặn)', labelAtMid: true, labelDy: -12, halo: th.halo });
    Rend.drawVectorArrow(ctx, rStart, raysY[2], shields[2].x + 14 * sc, raysY[2], { color: th.tertiary, sc, dashed: true, label: 'Tia γ (đâm xuyên mạnh nhất!)', labelAtMid: true, labelDy: -12, halo: th.halo });
    ctx.restore();

    return [
      { text: `Bản chất:  α = hạt nhân ⁴₂He (ion hóa mạnh, đâm xuyên yếu)  |  β⁻ = e⁻, β⁺ = e⁺  |  γ = sóng điện từ λ cực ngắn (không lệch trong E, B)!`, color: th.accent, bold: true },
      { text: `Quy tắc an toàn phóng xạ (Bài 25): Tăng khoảng cách, Giảm thời gian tiếp xúc, Dùng tấm che chắn (chì/bê tông dày)!`, color: th.text }
    ];
  }

  function drawDecayMode(ctx, w, h, sc, p, th) {
    const iso = Nuc.ISOTOPES_DECAY[p.isotope] || Nuc.ISOTOPES_DECAY.C14;
    const tActual = p.tOverT * iso.T;
    const dec = Nuc.evalRadioactiveDecay(100, iso.T, tActual);
    const remainCount = Math.round(dec.N_remain);

    // Left: 10x10 Radioactive Sample Grid (100 parent nuclei decaying into daughter nuclei!)
    const gridBox = { x: 16 * sc, y: 46 * sc, w: 244 * sc, h: h - 134 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, gridBox.x, gridBox.y, gridBox.w, gridBox.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.stroke();

    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(`Mẫu 100 hạt nhân mẹ (${iso.sym.split('→')[0].trim()})`, gridBox.x + gridBox.w * 0.5, gridBox.y + 16 * sc);

    // Deterministic pseudo-random permutation so decay looks authentic & stable!
    const cols = 10, rows = 10;
    const cellW = (gridBox.w - 28 * sc) / cols;
    const cellH = (gridBox.h - 68 * sc) / rows;
    for (let i = 0; i < 100; i++) {
      const rank = (i * 37 + 13) % 100; // uniform permutation of 0..99
      const alive = rank < remainCount;
      const gx = gridBox.x + 14 * sc + ((i % cols) + 0.5) * cellW;
      const gy = gridBox.y + 32 * sc + (Math.floor(i / cols) + 0.5) * cellH;
      ctx.fillStyle = alive ? th.primary : th.secondary;
      ctx.globalAlpha = alive ? 1.0 : 0.45;
      ctx.beginPath(); ctx.arc(gx, gy, Math.min(cellW, cellH) * 0.36, 0, Core.TWO_PI); ctx.fill();
    }
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9.0 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`Còn lại: ${Core.fmtVi(dec.N_remain, 1)}%   |   Đã phân rã: ${Core.fmtVi(dec.dN_decayed, 1)}%`, gridBox.x + gridBox.w * 0.5, gridBox.y + gridBox.h - 14 * sc);
    ctx.restore();

    // Right: Synchronized N(t) & ΔN(t) exponential curves!
    const plotBox = { x: 272 * sc, y: 46 * sc, w: w - 288 * sc, h: h - 134 * sc };
    const ptsN = [], ptsDN = [];
    for (let i = 0; i <= 100; i++) {
      const xT = (i / 100) * 5.0;
      const rem = 100 * Math.pow(2, -xT);
      ptsN.push({ x: xT, y: rem });
      ptsDN.push({ x: xT, y: 100 - rem });
    }
    Rend.drawPlot(ctx, plotBox, [
      { points: ptsN, color: th.primary, lineWidth: 2.6 },
      { points: ptsDN, color: th.secondary, dashed: true, lineWidth: 2.0 }
    ], {
      sc, theme: th, xMin: 0, xMax: 5.0, yMin: 0, yMax: 105,
      cursorX: p.tOverT,
      title: `Đồ thị N(t) = N₀·2^(−t/T) (xanh) & Đã phân rã ΔN(t) (cam nét đứt) — T = ${Core.fmtVi(iso.T, 1)} ${iso.unit}`,
      xLabel: 't / T',
      dots: [
        { x: p.tOverT, y: dec.N_remain, color: th.accent, r: 5.5, label: `N = ${Core.fmtVi(dec.N_remain, 1)}%` },
        { x: p.tOverT, y: dec.dN_decayed, color: th.danger, r: 4.5, label: `ΔN = ${Core.fmtVi(dec.dN_decayed, 1)}%` }
      ],
      yDigits: 0
    });

    const ratioStr = Number.isFinite(dec.ratioDaughterParent) ? Core.fmtVi(dec.ratioDaughterParent, 2) : '∞';
    return [
      { text: `${iso.name}:  ${iso.sym}  |  Tại t = ${Core.fmtVi(p.tOverT, 2)}·T = ${Core.fmtVi(tActual, 1)} ${iso.unit}  ⇒  N = ${Core.fmtVi(dec.N_remain, 1)}% N₀`, color: th.accent, bold: true },
      { text: `Tỉ số hạt nhân con / hạt nhân mẹ:  ΔN / N = 2^(t/T) − 1 = ${ratioStr}  —  Cứ sau 1 chu kì bán rã T, lượng chất phóng xạ giảm đúng một nửa!`, color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 750, h = obj.h || 450;
    const sc = Math.min(w / 750, h / 450);
    const layers = obj.layers || {};

    const title = p.subMode === 'rays'
      ? '☢ NUC03 — Tia phóng xạ α, β, γ: Độ lệch điện trường & Khả năng đâm xuyên (Bài 23)'
      : '⏳ NUC03 — Định luật phóng xạ N(t) = N₀·2^(−t/T) & Ứng dụng đồng vị (Bài 23)';
    Rend.drawFrame(ctx, w, h, title, th, sc, p.subMode === 'decay' ? `t = ${Core.fmtVi(p.tOverT, 2)} T` : 'α · β · γ');

    const lines = p.subMode === 'rays'
      ? drawRaysMode(ctx, w, h, sc, p, th)
      : drawDecayMode(ctx, w, h, sc, p, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ (Định luật phóng xạ / 3 Tia phóng xạ)', defaultBasic: true },
    { id: 'isotope', label: 'Chọn đồng vị thực tiễn (C-14, Po-210, I-131, Tc-99m)', defaultBasic: true },
    { id: 'tOverT', label: 'Thời gian phân rã (t / T)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 23', [
        { key: 'decay', label: '⏳ Quy luật N(t) & C-14' },
        { key: 'rays', label: '☢ Tia α, β, γ & Đâm xuyên' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (p.subMode === 'decay') {
      if (visibleIds.has('isotope')) {
        const items = ISO_KEYS.map((k) => ({ key: k, label: `${Nuc.ISOTOPES_DECAY[k].name}` }));
        body.appendChild(ui.createDropdown('Chọn đồng vị phóng xạ', items, p.isotope, (k) => {
          commit(); obj.params.isotope = k; helpers.redraw();
        }));
      }
      if (visibleIds.has('tOverT')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Thời gian t / T', min: 0, max: 5.0, step: 0.1, value: p.tOverT, unit: 'T',
          onCommit: commit, onChange: (v) => { obj.params.tOverT = v; obj.time = v; helpers.redraw(); }
        }));
      }
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '☢ NUC03: Phóng xạ α, β, γ & Định luật bán rã', minW: 540, minH: 350, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
