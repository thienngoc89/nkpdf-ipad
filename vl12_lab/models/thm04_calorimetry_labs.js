/**
 * THM04 — Phòng Thực hành Nhiệt học 3-trong-1 SGK KNTT (Bài 4: Đo c | Bài 5: Đo λ | Bài 6: Đo L)
 * Matches official SGK Hình 4.1, 5.1, 6.1 apparatus (calorimeter + wattmeter + thermometer + electronic scale),
 * live experimental graphs t(τ) & Δm(τ), and thermal efficiency H (hao phí nhiệt)!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12ThermalSolver) || (typeof require === 'function' ? require('../thermal_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Solver, Rend, Ser) {
  'use strict';

  const ID = 'thm04_calorimetry_labs';
  const SHAPE_ID = 'vl12_thm_04_calorimetry_labs';

  const LAB_DEFAULTS = {
    measure_c: { powerW: 15, massKg: 0.15, efficiency: 0.94, tMax: 420 },
    measure_lambda: { powerW: 140, massKg: 0.25, efficiency: 0.95, tMax: 900 },
    measure_L: { powerW: 250, massKg: 0.20, efficiency: 0.93, tMax: 600 }
  };

  function validateParams(raw) {
    const p = { labType: 'measure_c', powerW: 15, massKg: 0.15, efficiency: 0.94, ...(raw || {}) };
    if (!['measure_c', 'measure_lambda', 'measure_L'].includes(p.labType)) p.labType = 'measure_c';
    p.powerW = Core.clamp(p.powerW, 10, 600);
    p.massKg = Core.clamp(p.massKg, 0.05, 0.8);
    p.efficiency = Core.clamp(p.efficiency, 0.7, 1.0);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 430;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 500, minH: 320,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: false, time: 300, tMax: 420, playSpeed: 1,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    const lt = obj.params ? obj.params.labType : 'measure_c';
    Core.syncParamsInPlace(obj, validateParams, { labType: lt, ...LAB_DEFAULTS[lt] }, true);
    obj.tMax = LAB_DEFAULTS[lt].tMax;
    Core.scrubTo(obj, obj.tMax * 0.7);
  }

  function step(obj, dt) {
    // Accelerate simulated lab clock (60x real seconds) so a 420s calorimetry run plays smoothly in ~7s!
    return Core.stepTime(obj, dt * 60);
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 430;
    const sc = Math.min(w / 720, h / 430);
    const tau = Core.safeNum(obj.time, 300);
    const tMax = obj.tMax || LAB_DEFAULTS[p.labType].tMax;
    const st = Solver.evalCalorimetryLab(p.labType, p, tau);
    const layers = obj.layers || {};

    const titleMap = {
      measure_c: '🔬 THM04 — Thực hành Đo nhiệt dung riêng c của nước (Bài 4 — H.4.2)',
      measure_lambda: '🧊 THM04 — Thực hành Đo nhiệt nóng chảy riêng λ nước đá (Bài 5 — H.5.1)',
      measure_L: '💨 THM04 — Thực hành Đo nhiệt hóa hơi riêng L của nước (Bài 6 — H.6.1)'
    };
    Rend.drawFrame(ctx, w, h, titleMap[p.labType], th, sc, `τ = ${Math.round(tau)} s | P = ${Math.round(p.powerW)} W`);

    // Left: Calorimeter + Wattmeter + Thermometer (+ Electronic Scale for Bài 6!)
    const app = { x: 18 * sc, y: 46 * sc, w: 230 * sc, h: h - 126 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, app.x, app.y, app.w, app.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();

    // Wattmeter box on top
    Rend.roundRectPath(ctx, app.x + 14 * sc, app.y + 12 * sc, 94 * sc, 42 * sc, 6 * sc);
    ctx.fillStyle = th.bg; ctx.fill(); ctx.strokeStyle = th.accent; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(8.2 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('OÁT KẾ', app.x + 61 * sc, app.y + 22 * sc);
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(12 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`${Core.fmtVi(p.powerW, 1)} W`, app.x + 61 * sc, app.y + 40 * sc);

    // Digital Thermometer readout
    Rend.roundRectPath(ctx, app.x + 120 * sc, app.y + 12 * sc, 96 * sc, 42 * sc, 6 * sc);
    ctx.fillStyle = th.bg; ctx.fill(); ctx.strokeStyle = th.danger; ctx.lineWidth = 1.4 * sc; ctx.stroke();
    ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(8.2 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText('NHIỆT KẾ', app.x + 168 * sc, app.y + 22 * sc);
    ctx.fillStyle = th.danger; ctx.font = `800 ${Math.round(12 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`${Core.fmtVi(st.tCur, 1)} °C`, app.x + 168 * sc, app.y + 40 * sc);

    // Calorimeter cup
    const cupX = app.x + 54 * sc, cupY = app.y + 92 * sc, cupW = 122 * sc, cupH = 114 * sc;
    const fillFrac = p.labType === 'measure_L' ? Core.clamp(0.75 * (st.mRemain / p.massKg), 0.15, 0.8) : 0.72;
    const liqH = cupH * fillFrac;
    ctx.fillStyle = th.isLight ? 'rgba(56,189,248,0.34)' : 'rgba(56,189,248,0.24)';
    ctx.fillRect(cupX + 3 * sc, cupY + cupH - liqH, cupW - 6 * sc, liqH - 3 * sc);
    // Ice cubes for measure_lambda
    if (p.labType === 'measure_lambda' && st.meltedFrac < 0.99) {
      const sz = 18 * sc * (1 - st.meltedFrac * 0.7);
      ctx.fillStyle = '#E0F2FE';
      [0, 1, 2].forEach((k) => ctx.fillRect(cupX + 18 * sc + k * 32 * sc, cupY + cupH - liqH + 4 * sc, sz, sz * 0.8));
    }
    // Steam bubbles for measure_L
    if (p.labType === 'measure_L') {
      ctx.strokeStyle = th.muted; ctx.lineWidth = 1.4 * sc;
      for (let k = 0; k < 3; k++) {
        const bx = cupX + 32 * sc + k * 28 * sc;
        const by = cupY - 6 * sc - ((tau * 0.2 + k * 7) % 16) * sc;
        ctx.beginPath(); ctx.arc(bx, by, 4 * sc, 0, Core.TWO_PI); ctx.stroke();
      }
    }
    // Immersion heater coil
    ctx.strokeStyle = th.secondary; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath();
    ctx.moveTo(cupX + 26 * sc, cupY - 12 * sc); ctx.lineTo(cupX + 26 * sc, cupY + cupH - 22 * sc);
    ctx.lineTo(cupX + 70 * sc, cupY + cupH - 22 * sc); ctx.lineTo(cupX + 70 * sc, cupY - 12 * sc);
    ctx.stroke();
    // Cup outline
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.2 * sc;
    ctx.strokeRect(cupX, cupY, cupW, cupH);

    // Electronic Scale base (highlighted for Bài 6!)
    const baseY = cupY + cupH + 6 * sc;
    Rend.roundRectPath(ctx, app.x + 28 * sc, baseY, app.w - 56 * sc, 36 * sc, 6 * sc);
    ctx.fillStyle = th.bg; ctx.fill(); ctx.strokeStyle = p.labType === 'measure_L' ? th.tertiary : th.border; ctx.lineWidth = 1.6 * sc; ctx.stroke();
    ctx.fillStyle = p.labType === 'measure_L' ? th.tertiary : th.muted;
    ctx.font = `800 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const scaleTxt = p.labType === 'measure_L' ? `Cân: ${Core.fmtVi(st.mRemain * 1000, 1)} g` : `m = ${Core.fmtVi(p.massKg * 1000, 0)} g`;
    ctx.fillText(scaleTxt, app.x + app.w * 0.5, baseY + 18 * sc);
    ctx.restore();

    // Right: Real-time Experimental Graph (t vs τ for Bài 4 & 5; Δm vs τ for Bài 6)
    if (layers.showGraph !== false) {
      const plotBox = { x: app.x + app.w + 14 * sc, y: 46 * sc, w: w - (app.x + app.w + 32 * sc), h: app.h };
      const pts = [];
      const N = 120;
      let yMax = 45, yMin = 0, plotTitle = '';
      if (p.labType === 'measure_c') {
        const sEnd = Solver.evalCalorimetryLab('measure_c', p, tMax);
        yMin = 20; yMax = Math.max(36, sEnd.tCur + 4);
        plotTitle = 'Đồ thị t(τ) đo nhiệt dung riêng c — Hệ số góc = P/(m·c)';
        for (let i = 0; i <= N; i++) {
          const ti = (tMax * i) / N;
          pts.push({ x: ti, y: Solver.evalCalorimetryLab('measure_c', p, ti).tCur });
        }
      } else if (p.labType === 'measure_lambda') {
        const sEnd = Solver.evalCalorimetryLab('measure_lambda', p, tMax);
        yMin = 0; yMax = Math.max(10, sEnd.tCur + 3);
        plotTitle = `Đồ thị t(τ) đo λ — Đoạn ngang 0°C kết thúc tại τ_M = ${Math.round(st.tauMelt)} s`;
        for (let i = 0; i <= N; i++) {
          const ti = (tMax * i) / N;
          pts.push({ x: ti, y: Solver.evalCalorimetryLab('measure_lambda', p, ti).tCur });
        }
      } else {
        const sEnd = Solver.evalCalorimetryLab('measure_L', p, tMax);
        yMin = 0; yMax = Math.max(20, sEnd.dmEvap * 1000 * 1.15);
        plotTitle = 'Khối lượng nước bay hơi Δm (g) theo thời gian τ (s)';
        for (let i = 0; i <= N; i++) {
          const ti = (tMax * i) / N;
          pts.push({ x: ti, y: Solver.evalCalorimetryLab('measure_L', p, ti).dmEvap * 1000 });
        }
      }
      const curYVal = p.labType === 'measure_L' ? st.dmEvap * 1000 : st.tCur;
      Rend.drawPlot(ctx, plotBox, [{ points: pts, color: th.primary, lineWidth: 2.4 }], {
        theme: th, sc, title: plotTitle, xMin: 0, xMax: tMax, yMin, yMax, xLabel: 'τ (s)',
        cursorX: tau, dots: [{ x: tau, y: curYVal, color: th.accent, r: 5 }]
      });
    }

    if (layers.showResults !== false) {
      const trueVal = p.labType === 'measure_c' ? st.cTrue : (p.labType === 'measure_lambda' ? st.lamTrue : st.LTrue);
      const errPct = (Math.abs(st.measuredVal - trueVal) / trueVal) * 100;
      Rend.drawReadout(ctx, 16 * sc, h - 66 * sc, w - 32 * sc, [
        { text: `Công thức: ${st.formula}  ⇒  Kết quả đo = ${Core.fmtSci(st.measuredVal, 3)} ${st.unit}  (Lí thuyết: ${Core.fmtSci(trueVal, 3)} ${st.unit} · Sai lệch ${Core.fmtVi(errPct, 1)}%)`, color: th.accent, bold: true },
        { text: `Hiệu suất nhiệt lượng kế H = ${Math.round(p.efficiency * 100)}% — Hao phí nhiệt ra môi trường làm kết quả đo thực nghiệm lớn hơn giá trị lí thuyết!`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'labType', label: 'Chọn bài thực hành (Đo c / Đo λ / Đo L)', defaultBasic: true },
    { id: 'powerW', label: 'Công suất oát kế P (W)', defaultBasic: true },
    { id: 'massKg', label: 'Khối lượng mẫu m (kg)', defaultBasic: true },
    { id: 'efficiency', label: 'Hiệu suất nhiệt lượng kế H (%)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('labType')) {
      body.appendChild(ui.createSelectChips('Bài thực hành SGK', [
        { key: 'measure_c', label: 'Bài 4: Đo c' },
        { key: 'measure_lambda', label: 'Bài 5: Đo λ' },
        { key: 'measure_L', label: 'Bài 6: Đo L' }
      ], p.labType, (k) => {
        commit();
        Object.assign(p, LAB_DEFAULTS[k], { labType: k });
        obj.tMax = LAB_DEFAULTS[k].tMax;
        Core.scrubTo(obj, obj.tMax * 0.72);
        helpers.redraw(); helpers.rerenderPanel();
      }, 3));
    }
    if (visibleIds.has('powerW')) {
      body.appendChild(ui.createTouchSlider({ label: 'Công suất điện trở P', min: 15, max: 500, step: 5, value: p.powerW, unit: 'W', onCommit: commit, onChange: (v) => { obj.params.powerW = v; helpers.redraw(); } }));
    }
    if (visibleIds.has('massKg')) {
      body.appendChild(ui.createTouchSlider({ label: 'Khối lượng mẫu m', min: 0.05, max: 0.6, step: 0.05, value: p.massKg, unit: 'kg', onCommit: commit, onChange: (v) => { obj.params.massKg = v; helpers.redraw(); } }));
    }
    if (visibleIds.has('efficiency')) {
      body.appendChild(ui.createTouchSlider({ label: 'Hiệu suất H', min: 75, max: 100, step: 1, value: Math.round(p.efficiency * 100), unit: '%', onCommit: commit, onChange: (v) => { obj.params.efficiency = v / 100; helpers.redraw(); } }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🔬 THM04: Thực hành Đo c, λ, L (SGK Bài 4–6)', minW: 500, minH: 320, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
