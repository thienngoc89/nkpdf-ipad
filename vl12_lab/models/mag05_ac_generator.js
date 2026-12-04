/**
 * MAG05 — Máy phát điện xoay chiều, Từ thông Φ(t), Suất điện động e(t) & Giá trị hiệu dụng (VL12 Bài 17)
 * Rotating rectangular coil between N–S magnetic poles with slip rings + pulsing load lamp
 * + synchronized Φ(t) = Φ0 cos(ωt) and e(t) = E0 sin(ωt) showing exact π/2 quadrature & E = E0/√2!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12MagSolver) || (typeof require === 'function' ? require('../magnetism_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Mag, Rend, Ser) {
  'use strict';

  const ID = 'mag05_ac_generator';
  const SHAPE_ID = 'vl12_mag_05_ac_generator';

  function validateParams(raw) {
    const p = { turnsN: 100, B_T: 0.25, S_cm2: 120, freqHz: 1.0, resLoad: 25, showRMS: true, ...(raw || {}) };
    p.turnsN = Math.round(Core.clamp(p.turnsN, 20, 500));
    p.B_T = Core.clamp(p.B_T, 0.05, 1.2);
    p.S_cm2 = Core.clamp(p.S_cm2, 40, 400);
    p.freqHz = Core.clamp(p.freqHz, 0.5, 4.0);
    p.resLoad = Core.clamp(p.resLoad, 5, 100);
    p.showRMS = p.showRMS !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 750, h = 450;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 350,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0.15, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, {}, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 750, h = obj.h || 450;
    const sc = Math.min(w / 750, h / 450);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};
    const cur = Mag.evalACGenerator(p.turnsN, p.B_T, p.S_cm2, p.freqHz, t, p.resLoad);

    Rend.drawFrame(ctx, w, h, '⚡ MAG05 — Máy phát điện xoay chiều & Giá trị hiệu dụng (Bài 17)', th, sc, `f = ${Core.fmtVi(p.freqHz, 1)} Hz`);

    // Left: 3D-feel AC Generator between N and S poles + slip rings + AC load lamp
    const stage = { x: 16 * sc, y: 46 * sc, w: 295 * sc, h: h - 134 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, stage.x, stage.y, stage.w, stage.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    const cx = stage.x + stage.w * 0.5, cy = stage.y + stage.h * 0.36;
    // Left N pole & Right S pole
    ctx.fillStyle = th.isTv3 ? '#FF9800' : '#EF4444'; ctx.fillRect(stage.x + 14 * sc, cy - 48 * sc, 36 * sc, 96 * sc);
    ctx.fillStyle = th.isTv3 ? '#475569' : '#2563EB'; ctx.fillRect(stage.x + stage.w - 50 * sc, cy - 48 * sc, 36 * sc, 96 * sc);
    ctx.fillStyle = '#FFF'; ctx.font = `800 ${Math.round(13 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', stage.x + 32 * sc, cy); ctx.fillText('S', stage.x + stage.w - 32 * sc, cy);

    // Uniform B lines N -> S
    for (let dy = -30; dy <= 30; dy += 20) {
      Rend.drawVectorArrow(ctx, stage.x + 54 * sc, cy + dy * sc, stage.x + stage.w - 54 * sc, cy + dy * sc, { color: th.primary, sc, lineWidth: 1.2 });
    }

    // Rotating frame perspective around horizontal/vertical axis (phase = ωt)
    const ang = cur.phase;
    const hw = 48 * sc, hh = 56 * sc;
    const dx = Math.sin(ang) * hw;
    const dyTilt = Math.cos(ang) * 14 * sc;
    ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.22)' : 'rgba(250,204,21,0.20)';
    ctx.beginPath();
    ctx.moveTo(cx - dx, cy - hh + dyTilt);
    ctx.lineTo(cx + dx, cy - hh - dyTilt);
    ctx.lineTo(cx + dx, cy + hh - dyTilt);
    ctx.lineTo(cx - dx, cy + hh + dyTilt);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = th.secondary; ctx.lineWidth = 3.2 * sc; ctx.stroke();

    // Normal vector n
    Rend.drawVectorArrow(ctx, cx, cy, cx + Math.cos(ang) * 44 * sc, cy - Math.sin(ang) * 32 * sc, { color: th.danger, sc, label: 'n', halo: th.halo });

    // Slip rings + brushes + pulsing AC bulb at bottom of stage
    const ringY = cy + hh + 24 * sc;
    ctx.strokeStyle = th.accent; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.ellipse(cx - 10 * sc, ringY, 12 * sc, 5 * sc, 0, 0, Core.TWO_PI); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + 10 * sc, ringY + 12 * sc, 12 * sc, 5 * sc, 0, 0, Core.TWO_PI); ctx.stroke();

    const lampY = stage.y + stage.h - 42 * sc;
    const bright = Math.abs(Math.sin(ang));
    ctx.strokeStyle = th.axis; ctx.lineWidth = 1.6 * sc;
    ctx.beginPath();
    ctx.moveTo(cx - 22 * sc, ringY); ctx.lineTo(stage.x + 56 * sc, ringY); ctx.lineTo(stage.x + 56 * sc, lampY); ctx.lineTo(cx - 16 * sc, lampY);
    ctx.moveTo(cx + 22 * sc, ringY + 12 * sc); ctx.lineTo(stage.x + stage.w - 56 * sc, ringY + 12 * sc); ctx.lineTo(stage.x + stage.w - 56 * sc, lampY); ctx.lineTo(cx + 16 * sc, lampY);
    ctx.stroke();

    // AC Lamp glowing with |e(t)|
    if (bright > 0.08) {
      const gr = ctx.createRadialGradient(cx, lampY, 3 * sc, cx, lampY, 26 * sc);
      gr.addColorStop(0, `rgba(250,204,21,${(0.85 * bright).toFixed(2)})`);
      gr.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, lampY, 26 * sc, 0, Core.TWO_PI); ctx.fill();
    }
    ctx.fillStyle = bright > 0.1 ? '#FACC15' : '#475569';
    ctx.beginPath(); ctx.arc(cx, lampY, 13 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`Tải R = ${p.resLoad} Ω  (i = ${Core.fmtVi(cur.i, 2)} A)`, cx, lampY + 22 * sc);
    ctx.restore();

    // Right: Synchronized Φ(t) and e(t) graphs with dashed ±E_rms lines!
    if (layers.showGraph !== false) {
      const gx = stage.x + stage.w + 12 * sc;
      const gw = w - gx - 16 * sc;
      const gh = (stage.h - 10 * sc) * 0.5;
      const tSpan = Math.max(2.0, 2.0 / p.freqHz);
      const tCur = t % tSpan;

      const ptsPhi = [], ptsE = [];
      for (let i = 0; i <= 120; i++) {
        const ti = (i / 120) * tSpan;
        const ev = Mag.evalACGenerator(p.turnsN, p.B_T, p.S_cm2, p.freqHz, ti, p.resLoad);
        ptsPhi.push({ x: ti, y: ev.phi * 1000 });
        ptsE.push({ x: ti, y: ev.e });
      }
      const phiLim = Math.max(50, Math.ceil(cur.phi0 * 1200 / 50) * 50);
      const eLim = Math.max(2, Math.ceil(cur.E0 * 1.25));
      const eSeries = [{ points: ptsE, color: th.danger, lineWidth: 2.4 }];
      if (p.showRMS) {
        eSeries.push({ points: [{ x: 0, y: cur.E_rms }, { x: tSpan, y: cur.E_rms }], color: th.tertiary, dashed: true, lineWidth: 1.5 });
        eSeries.push({ points: [{ x: 0, y: -cur.E_rms }, { x: tSpan, y: -cur.E_rms }], color: th.tertiary, dashed: true, lineWidth: 1.5 });
      }

      Rend.drawPlot(ctx, { x: gx, y: 46 * sc, w: gw, h: gh }, [{ points: ptsPhi, color: th.primary, lineWidth: 2.4 }], {
        sc, theme: th, xMin: 0, xMax: tSpan, yMin: -phiLim, yMax: phiLim,
        cursorX: tCur, title: `1. Từ thông Φ(t) = Φ₀ cos(ωt) [Φ₀ = ${Core.fmtVi(cur.phi0 * 1000, 0)} mWb]`,
        xLabel: 't (s)', dots: [{ x: tCur, y: cur.phi * 1000, color: th.accent, r: 5 }], yDigits: 0
      });
      Rend.drawPlot(ctx, { x: gx, y: 46 * sc + gh + 10 * sc, w: gw, h: gh }, eSeries, {
        sc, theme: th, xMin: 0, xMax: tSpan, yMin: -eLim, yMax: eLim,
        cursorX: tCur, title: `2. Suất điện động e(t) = E₀ sin(ωt) [Trễ pha π/2 so với Φ — Nét đứt: ±E_hd]`,
        xLabel: 't (s)', dots: [{ x: tCur, y: cur.e, color: th.tertiary, r: 5 }], yDigits: 1
      });
    }

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, [
        { text: `Cực đại: E₀ = ωNBS = ${Core.fmtVi(cur.E0, 2)} V  |  Hiệu dụng: E = E₀/√2 = ${Core.fmtVi(cur.E_rms, 2)} V   |   I = E/R = ${Core.fmtVi(cur.I_rms, 2)} A`, color: th.accent, bold: true },
        { text: `Vuông pha: (Φ/Φ₀)² + (e/E₀)² = 1 — Khi khung vuông góc B (Φ = ±Φ₀) thì e = 0; khi khung song song B (Φ = 0) thì |e| = E₀!`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'freqHz', label: 'Tần số quay f (Hz)', defaultBasic: true },
    { id: 'turnsN', label: 'Số vòng dây N', defaultBasic: true },
    { id: 'B_T', label: 'Cảm ứng từ B (T)', defaultBasic: true },
    { id: 'showRMS', label: 'Hiện đường giá trị hiệu dụng ±E', defaultBasic: false },
    { id: 'S_cm2', label: 'Diện tích khung S (cm²)', defaultBasic: false },
    { id: 'resLoad', label: 'Điện trở tải R (Ω)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('freqHz')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tần số f', min: 0.5, max: 4.0, step: 0.5, value: p.freqHz, unit: 'Hz',
        onCommit: commit, onChange: (v) => { obj.params.freqHz = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('turnsN')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Số vòng dây N', min: 20, max: 500, step: 20, value: p.turnsN, unit: 'vòng',
        onCommit: commit, onChange: (v) => { obj.params.turnsN = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('B_T')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Cảm ứng từ B', min: 0.05, max: 1.2, step: 0.05, value: p.B_T, unit: 'T',
        onCommit: commit, onChange: (v) => { obj.params.B_T = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('showRMS')) {
      body.appendChild(ui.createToggleBtn(p.showRMS ? '📏 Đường hiệu dụng ±E: BẬT' : '📏 Đường hiệu dụng ±E: TẮT', p.showRMS, () => {
        commit(); obj.params.showRMS = !obj.params.showRMS; helpers.redraw(); helpers.rerenderPanel();
      }, '#16A34A'));
    }
    if (visibleIds.has('S_cm2')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Diện tích khung S', min: 40, max: 400, step: 20, value: p.S_cm2, unit: 'cm²',
        onCommit: commit, onChange: (v) => { obj.params.S_cm2 = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('resLoad')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Điện trở tải R', min: 5, max: 100, step: 5, value: p.resLoad, unit: 'Ω',
        onCommit: commit, onChange: (v) => { obj.params.resLoad = v; helpers.redraw(); }
      }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚡ MAG05: Máy phát điện xoay chiều & Giá trị hiệu dụng', minW: 540, minH: 350, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
