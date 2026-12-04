/**
 * WAV05 — Giao thoa ánh sáng khe Y-âng (Đơn sắc · 2 màu trùng nhau · Ánh sáng trắng) (VL11 Bài 12 & 14)
 * True physical optical fringes (380-760 nm CIE RGB), intensity profile I(x), Young double-slit ray diagram,
 * draggable screen coordinate x_M, exact dual-wavelength coincidence calculator, and full rainbow white-light orders!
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

  const ID = 'wav05_young_light';
  const SHAPE_ID = 'vl11_wav_05_young_light';

  function validateParams(raw) {
    const p = {
      lightMode: 'mono', // 'mono' | 'dual' | 'white'
      aMm: 1.0,          // mm (slit separation)
      DM: 2.0,           // m  (slit-to-screen distance)
      lambda1Nm: 600,    // nm
      lambda2Nm: 450,    // nm (for dual mode)
      xMm: 2.4,          // mm (probe coordinate on screen)
      fieldLMm: 12.0,    // mm (observation screen width)
      ...(raw || {})
    };
    if (!['mono', 'dual', 'white'].includes(p.lightMode)) p.lightMode = 'mono';
    p.aMm = Core.clamp(p.aMm, 0.3, 3.0);
    p.DM = Core.clamp(p.DM, 0.5, 4.0);
    p.lambda1Nm = Math.round(Core.clamp(p.lambda1Nm, 380, 760));
    p.lambda2Nm = Math.round(Core.clamp(p.lambda2Nm, 380, 760));
    p.fieldLMm = Core.clamp(p.fieldLMm, 6, 24);
    p.xMm = Core.clamp(p.xMm, -p.fieldLMm * 0.5, p.fieldLMm * 0.5);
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
    Core.syncParamsInPlace(obj, validateParams, { lightMode: obj.params ? obj.params.lightMode : 'mono' }, true);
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

    const titleMap = {
      mono: '💡 WAV05 — Giao thoa ánh sáng khe Y-âng (Đơn sắc: i = λD/a)',
      dual: '💡 WAV05 — Giao thoa 2 ánh sáng đơn sắc (Vân sáng trùng nhau)',
      white: '🌈 WAV05 — Giao thoa ánh sáng trắng (Quang phổ 380–760 nm)'
    };
    Rend.drawFrame(ctx, w, h, titleMap[p.lightMode], th, sc, `a = ${Core.fmtVi(p.aMm, 2)} mm · D = ${Core.fmtVi(p.DM, 1)} m`);

    // 1. Top-left compact Young double-slit ray schematic
    const sch = { x: 18 * sc, y: 44 * sc, w: 196 * sc, h: h - 124 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, sch.x, sch.y, sch.w, sch.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();

    const midY = sch.y + sch.h * 0.5;
    const srcX = sch.x + 22 * sc, slitX = sch.x + 68 * sc, scrLineX = sch.x + sch.w - 22 * sc;
    const slitGap = 24 * sc;

    // Source S
    ctx.fillStyle = p.lightMode === 'white' ? '#FFFFFF' : Core.wavelengthToRgb(p.lambda1Nm).css;
    ctx.beginPath(); ctx.arc(srcX, midY, 5.5 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('S', srcX, midY + 14 * sc);

    // Double-slit barrier S1, S2
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    ctx.moveTo(slitX, sch.y + 18 * sc); ctx.lineTo(slitX, midY - slitGap - 4 * sc);
    ctx.moveTo(slitX, midY - slitGap + 4 * sc); ctx.lineTo(slitX, midY + slitGap - 4 * sc);
    ctx.moveTo(slitX, midY + slitGap + 4 * sc); ctx.lineTo(slitX, sch.y + sch.h - 18 * sc);
    ctx.stroke();

    // Screen E line
    ctx.strokeStyle = th.accent; ctx.lineWidth = 2.2 * sc;
    ctx.beginPath(); ctx.moveTo(scrLineX, sch.y + 18 * sc); ctx.lineTo(scrLineX, sch.y + sch.h - 18 * sc); ctx.stroke();

    // Rays S -> S1, S2 -> M on screen
    const mFrac = Core.clamp(p.xMm / (p.fieldLMm * 0.5), -0.85, 0.85);
    const mY = midY - mFrac * (sch.h * 0.36);
    const rayCol = p.lightMode === 'white' ? th.accent : Core.wavelengthToRgb(p.lambda1Nm).css;
    ctx.strokeStyle = rayCol; ctx.lineWidth = 1.3 * sc;
    ctx.beginPath();
    ctx.moveTo(srcX, midY); ctx.lineTo(slitX, midY - slitGap); ctx.lineTo(scrLineX, mY);
    ctx.moveTo(srcX, midY); ctx.lineTo(slitX, midY + slitGap); ctx.lineTo(scrLineX, mY);
    ctx.stroke();

    // Labels S1, S2, a, D, O, M
    ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText('S₁', slitX - 10 * sc, midY - slitGap);
    ctx.fillText('S₂', slitX - 10 * sc, midY + slitGap);
    ctx.fillText(`a=${Core.fmtVi(p.aMm, 1)}mm`, slitX, sch.y + sch.h - 6 * sc);
    ctx.fillText(`D = ${Core.fmtVi(p.DM, 1)} m`, (slitX + scrLineX) * 0.5, sch.y + sch.h - 16 * sc);
    ctx.fillStyle = th.accent; ctx.fillText('M', scrLineX + 10 * sc, mY + 3 * sc);
    ctx.restore();

    // 2. Right side: Realistic Optical Fringe Pattern Strip + Intensity Plot I(x)
    const rx = sch.x + sch.w + 14 * sc;
    const rw = w - rx - 18 * sc;
    const stripY = 46 * sc;
    const stripH = p.lightMode === 'white' ? 132 * sc : 108 * sc;
    const halfL = p.fieldLMm * 0.5;
    const xToPx = (xMm) => rx + ((xMm + halfL) / p.fieldLMm) * rw;

    ctx.save();
    Rend.roundRectPath(ctx, rx, stripY, rw, stripH, 8 * sc);
    ctx.fillStyle = '#05070B';
    ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.save();
    Rend.roundRectPath(ctx, rx + 1, stripY + 1, rw - 2, stripH - 2, 7 * sc);
    ctx.clip();

    const cols = Math.min(280, Math.max(120, Math.round(rw)));
    const colW = rw / cols;
    if (p.lightMode === 'mono') {
      const st = Solver.evalYoungMono(p.lambda1Nm, p.aMm, p.DM, p.xMm, p.fieldLMm);
      const rgb = Core.wavelengthToRgb(p.lambda1Nm);
      for (let i = 0; i < cols; i++) {
        const xm = -halfL + ((i + 0.5) / cols) * p.fieldLMm;
        const I = Math.pow(Math.cos(Math.PI * xm / st.iMm), 2);
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${I.toFixed(3)})`;
        ctx.fillRect(rx + i * colW, stripY, colW + 0.8, stripH);
      }
      // Mark bright fringe orders k = 0, ±1, ±2...
      ctx.fillStyle = '#FFFFFF'; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      const kMax = Math.floor(halfL / st.iMm);
      for (let k = -kMax; k <= kMax; k++) {
        if (Math.abs(k) <= 6) ctx.fillText(`${k}`, xToPx(k * st.iMm), stripY + stripH - 3 * sc);
      }
    } else if (p.lightMode === 'dual') {
      const st = Solver.evalYoungDual(p.lambda1Nm, p.lambda2Nm, p.aMm, p.DM);
      const rgb1 = Core.wavelengthToRgb(p.lambda1Nm);
      const rgb2 = Core.wavelengthToRgb(p.lambda2Nm);
      for (let i = 0; i < cols; i++) {
        const xm = -halfL + ((i + 0.5) / cols) * p.fieldLMm;
        const I1 = Math.pow(Math.cos(Math.PI * xm / st.i1), 2);
        const I2 = Math.pow(Math.cos(Math.PI * xm / st.i2), 2);
        const R = Math.min(255, Math.round(rgb1.r * I1 + rgb2.r * I2));
        const G = Math.min(255, Math.round(rgb1.g * I1 + rgb2.g * I2));
        const B = Math.min(255, Math.round(rgb1.b * I1 + rgb2.b * I2));
        ctx.fillStyle = `rgb(${R},${G},${B})`;
        ctx.fillRect(rx + i * colW, stripY, colW + 0.8, stripH);
      }
      // Highlight coincidence fringes (vân trùng!)
      const nCoin = Math.floor(halfL / st.iCoincide);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
      for (let m = -nCoin; m <= nCoin; m++) {
        const px = xToPx(m * st.iCoincide);
        ctx.beginPath(); ctx.moveTo(px, stripY); ctx.lineTo(px, stripY + stripH); ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(m === 0 ? 'O (Trùng)' : `Trùng ${m}`, px, stripY + 3 * sc);
      }
      ctx.setLineDash([]);
    } else {
      // WHITE LIGHT SPECTRUM (integrate 19 wavelengths 380..760 nm!)
      const wls = [];
      for (let wl = 380; wl <= 760; wl += 20) {
        wls.push({ wl, iMm: (wl * 1e-3 * p.DM) / p.aMm, rgb: Core.wavelengthToRgb(wl) });
      }
      for (let i = 0; i < cols; i++) {
        const xm = -halfL + ((i + 0.5) / cols) * p.fieldLMm;
        let R = 0, G = 0, B = 0;
        for (const wItem of wls) {
          const I = Math.pow(Math.cos(Math.PI * xm / wItem.iMm), 2);
          R += wItem.rgb.r * I;
          G += wItem.rgb.g * I;
          B += wItem.rgb.b * I;
        }
        const norm = wls.length * 0.34;
        ctx.fillStyle = `rgb(${Math.min(255, Math.round(R / norm))},${Math.min(255, Math.round(G / norm))},${Math.min(255, Math.round(B / norm))})`;
        ctx.fillRect(rx + i * colW, stripY, colW + 0.8, stripH);
      }
      ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.strokeStyle = 'rgba(0,0,0,0.88)'; ctx.lineWidth = 3.2 * sc;
      ctx.strokeText('Vân trung tâm TRẮNG (k=0)', xToPx(0), stripY + 5 * sc);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('Vân trung tâm TRẮNG (k=0)', xToPx(0), stripY + 5 * sc);
    }

    // Draggable vertical probe cursor x_M on screen
    const mxPx = xToPx(p.xMm);
    ctx.strokeStyle = th.accent; ctx.lineWidth = 1.8 * sc;
    ctx.beginPath(); ctx.moveTo(mxPx, stripY); ctx.lineTo(mxPx, stripY + stripH); ctx.stroke();
    ctx.restore();
    Rend.drawDragHandle(ctx, mxPx, stripY + stripH * 0.5, 'x_M', th.accent, th, sc * 0.9);
    obj._scrMap = { rx, rw, halfL, fieldLMm: p.fieldLMm };
    obj._hXM = { x: mxPx, y: stripY + stripH * 0.5 };
    ctx.restore();

    // 3. Intensity distribution graph I(x) below fringe strip
    const plotY = stripY + stripH + 10 * sc;
    const plotH = h - plotY - 76 * sc;
    if (layers.showGraph !== false && plotH > 55 * sc) {
      const series = [];
      const N = 180;
      if (p.lightMode === 'mono') {
        const st = Solver.evalYoungMono(p.lambda1Nm, p.aMm, p.DM, p.xMm, p.fieldLMm);
        const pts = [];
        for (let i = 0; i <= N; i++) {
          const xm = -halfL + (p.fieldLMm * i) / N;
          pts.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.iMm), 2) });
        }
        series.push({ points: pts, color: th.isTv3 ? th.accent : st.color, lineWidth: 2.2 });
      } else if (p.lightMode === 'dual') {
        const st = Solver.evalYoungDual(p.lambda1Nm, p.lambda2Nm, p.aMm, p.DM);
        const pts1 = [], pts2 = [];
        for (let i = 0; i <= N; i++) {
          const xm = -halfL + (p.fieldLMm * i) / N;
          pts1.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.i1), 2) });
          pts2.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.i2), 2) });
        }
        series.push({ points: pts1, color: th.isTv3 ? th.accent : st.color1, lineWidth: 2.0 });
        series.push({ points: pts2, color: th.isTv3 ? th.secondary : st.color2, lineWidth: 2.0, dashed: true });
      } else {
        // Show violet (380nm) and red (760nm) envelopes for white light
        const stW = Solver.evalYoungWhite(p.aMm, p.DM, p.xMm);
        const ptsV = [], ptsR = [];
        for (let i = 0; i <= N; i++) {
          const xm = -halfL + (p.fieldLMm * i) / N;
          ptsV.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / stW.iViolet), 2) });
          ptsR.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / stW.iRed), 2) });
        }
        series.push({ points: ptsV, color: '#A855F7', lineWidth: 1.7 });
        series.push({ points: ptsR, color: '#EF4444', lineWidth: 1.7 });
      }
      Rend.drawPlot(ctx, { x: rx, y: plotY, w: rw, h: plotH }, series, {
        theme: th, sc, title: 'Phân bố cường độ sáng I(x) trên màn quan sát',
        xMin: -halfL, xMax: halfL, yMin: 0, yMax: 1.15, xLabel: 'x (mm)', cursorX: p.xMm
      });
    }

    // 4. Bottom Readout
    if (layers.showResults !== false) {
      let lines = [];
      if (p.lightMode === 'mono') {
        const st = Solver.evalYoungMono(p.lambda1Nm, p.aMm, p.DM, p.xMm, p.fieldLMm);
        const posDesc = st.isBright ? `Vân SÁNG bậc k = ${st.kBright}` : (st.isDark ? `Vân TỐI thứ ${st.kDark}` : `Vị trí trung gian (x/i = ${Core.fmtVi(st.ratio, 2)})`);
        lines = [
          { text: `λ = ${p.lambda1Nm} nm (${Core.fmtVi(p.lambda1Nm / 1000, 3)} μm) | Khoảng vân i = λD/a = ${Core.fmtVi(st.iMm, 2)} mm | Trường L = ${Core.fmtVi(p.fieldLMm, 0)} mm: ${st.numBright} vân sáng, ${st.numDark} vân tối`, color: th.accent, bold: true },
          { text: `Tại tọa độ kéo x_M = ${Core.fmtVi(p.xMm, 2)} mm: x/i = ${Core.fmtVi(st.ratio, 2)} ⇒ ${posDesc}`, color: th.tertiary }
        ];
      } else if (p.lightMode === 'dual') {
        const st = Solver.evalYoungDual(p.lambda1Nm, p.lambda2Nm, p.aMm, p.DM);
        lines = [
          { text: `λ₁ = ${st.l1Nm} nm (i₁ = ${Core.fmtVi(st.i1, 2)} mm)  |  λ₂ = ${st.l2Nm} nm (i₂ = ${Core.fmtVi(st.i2, 2)} mm)  ⇒  k₁/k₂ = ${st.k1}/${st.k2}`, color: th.accent, bold: true },
          { text: `Khoảng vân trùng i_trùng = ${st.k1}·i₁ = ${st.k2}·i₂ = ${Core.fmtVi(st.iCoincide, 2)} mm | Giữa 2 vân trùng có ${st.betweenCount1} vân λ₁ và ${st.betweenCount2} vân λ₂`, color: th.tertiary }
        ];
      } else {
        const st = Solver.evalYoungWhite(p.aMm, p.DM, p.xMm);
        const bList = st.brightWavelengths.length
          ? st.brightWavelengths.map((b) => `${Math.round(b.nm)}nm(k=${b.k})`).join(', ')
          : 'Không có bức xạ cho vân sáng tại vị trí này';
        lines = [
          { text: `Bề rộng quang phổ bậc 1: Δx₁ = i_đỏ − i_tím = ${Core.fmtVi(st.widthOrder1, 2)} mm  |  Bậc 2: Δx₂ = ${Core.fmtVi(st.widthOrder2, 2)} mm`, color: th.accent, bold: true },
          { text: `Tại x_M = ${Core.fmtVi(p.xMm, 2)} mm: Các bức xạ cho vân sáng: ${bList}`, color: th.tertiary }
        ];
      }
      Rend.drawReadout(ctx, 16 * sc, h - 58 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  function getLocalHandles(obj) {
    return obj._hXM ? [{ role: 'screen_x', x: obj._hXM.x, y: obj._hXM.y }] : [];
  }

  function dragLocalHandle(obj, role, lx) {
    if (role !== 'screen_x' || !obj._scrMap) return false;
    const { rx, rw, halfL, fieldLMm } = obj._scrMap;
    const u = Core.clamp((lx - rx) / Math.max(1, rw), 0, 1);
    obj.params.xMm = Number((-halfL + u * fieldLMm).toFixed(2));
    return true;
  }

  const controlSchema = [
    { id: 'lightMode', label: 'Loại ánh sáng (Đơn sắc / 2 màu / Trắng)', defaultBasic: true },
    { id: 'lambda1Nm', label: 'Bước sóng λ₁ (nm)', defaultBasic: true },
    { id: 'lambda2Nm', label: 'Bước sóng λ₂ (nm — chế độ 2 màu)', defaultBasic: true },
    { id: 'aMm', label: 'Khoảng cách 2 khe a (mm)', defaultBasic: true },
    { id: 'DM', label: 'Khoảng cách màn D (m)', defaultBasic: true },
    { id: 'xMm', label: 'Tọa độ khảo sát x_M (mm)', defaultBasic: false },
    { id: 'fieldLMm', label: 'Bề rộng trường giao thoa L (mm)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('lightMode')) {
      body.appendChild(ui.createSelectChips('Chế độ ánh sáng', [
        { key: 'mono', label: '💡 1 màu' },
        { key: 'dual', label: '✨ 2 màu' },
        { key: 'white', label: '🌈 AS trắng' }
      ], p.lightMode, (k) => { commit(); obj.params.lightMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 3));
    }
    if (p.lightMode !== 'white' && visibleIds.has('lambda1Nm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bước sóng λ₁', min: 380, max: 760, step: 10, value: p.lambda1Nm, unit: 'nm',
        onCommit: commit, onChange: (v) => { obj.params.lambda1Nm = v; helpers.redraw(); }
      }));
    }
    if (p.lightMode === 'dual' && visibleIds.has('lambda2Nm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bước sóng λ₂', min: 380, max: 760, step: 10, value: p.lambda2Nm, unit: 'nm',
        onCommit: commit, onChange: (v) => { obj.params.lambda2Nm = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('aMm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khoảng cách 2 khe a', min: 0.4, max: 2.5, step: 0.1, value: p.aMm, unit: 'mm',
        onCommit: commit, onChange: (v) => { obj.params.aMm = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('DM')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khoảng cách màn D', min: 0.5, max: 3.5, step: 0.1, value: p.DM, unit: 'm',
        onCommit: commit, onChange: (v) => { obj.params.DM = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('xMm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tọa độ điểm M (x_M)', min: -p.fieldLMm * 0.5, max: p.fieldLMm * 0.5, step: 0.2, value: p.xMm, unit: 'mm',
        onCommit: commit, onChange: (v) => { obj.params.xMm = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('fieldLMm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bề rộng trường giao thoa L', min: 6, max: 20, step: 2, value: p.fieldLMm, unit: 'mm',
        onCommit: commit, onChange: (v) => { obj.params.fieldLMm = v; obj.params.xMm = Core.clamp(p.xMm, -v * 0.5, v * 0.5); helpers.redraw(); }
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '🌈 WAV05: Giao thoa ánh sáng Y-âng',
    minW: 500, minH: 340, allowRotate: false, hidePlayback: true,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
