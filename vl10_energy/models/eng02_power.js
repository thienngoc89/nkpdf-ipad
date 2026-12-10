/**
 * ENG02 — Bài 24: Công suất (VL10 KNTT tr. 120–123)
 * D01: So sánh 2 cần cẩu nâng cùng vật (cùng công A, khác thời gian t -> P = A/t)
 * D02: Động cơ ô tô / tàu kéo (công suất tức thời P = F · v, giữ P không đổi khi lên dốc)
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../../vl12_lab/core.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../../vl12_lab/renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../../vl12_lab/serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) {
    root.NKVL12Models = root.NKVL12Models || {};
    root.NKVL12Models[model.id] = model;
    root.NKVL12Models[model.shapeId] = model;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Rend, Ser) {
  'use strict';

  const ID = 'eng02_power';
  const SHAPE_ID = 'vl10_eng_02';

  function validateParams(raw) {
    const p = {
      subMode: 'cranes', m: 200, hLift: 10, tA: 4.0, tB: 8.0,
      P_kW: 30, F_kN: 2.0, showGraph: false,
      ...(raw || {})
    };
    p.subMode = p.subMode === 'vehicle' ? 'vehicle' : 'cranes';
    p.m = Core.clamp(p.m, 50, 500);
    p.hLift = Core.clamp(p.hLift, 4, 20);
    p.tA = Core.clamp(p.tA, 2, 12);
    p.tB = Core.clamp(p.tB, 2, 12);
    p.P_kW = Core.clamp(p.P_kW, 10, 100);
    p.F_kN = Core.clamp(p.F_kN, 1.0, 10.0);
    p.showGraph = Boolean(p.showGraph);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 12.0, playSpeed: 0.6,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'cranes' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawCranes(ctx, w, h, sc, p, t, th) {
    const g = 10.0;
    const A = p.m * g * p.hLift; // J
    const PA = A / p.tA;
    const PB = A / p.tB;
    const uA = Core.clamp(t / p.tA, 0, 1);
    const uB = Core.clamp(t / p.tB, 0, 1);

    const groundY = 305 * sc;
    const topY = 92 * sc;
    const spanY = groundY - topY - 40 * sc;
    const drawCrane = (cx, u, label, color, tDone, Pval) => {
      // Tower
      ctx.save();
      ctx.strokeStyle = th.axis; ctx.lineWidth = 2.4 * sc;
      ctx.beginPath(); ctx.moveTo(cx - 48 * sc, groundY); ctx.lineTo(cx - 48 * sc, topY - 12 * sc); ctx.lineTo(cx + 22 * sc, topY - 12 * sc); ctx.stroke();
      // Cable & load
      const yBox = groundY - 26 * sc - u * spanY;
      ctx.strokeStyle = th.muted; ctx.lineWidth = 1.4 * sc;
      ctx.beginPath(); ctx.moveTo(cx, topY - 12 * sc); ctx.lineTo(cx, yBox); ctx.stroke();
      Rend.roundRectPath(ctx, cx - 20 * sc, yBox, 40 * sc, 26 * sc, 4 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 1.8 * sc; ctx.stroke();
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${p.m} kg`, cx, yBox + 13 * sc);
      ctx.fillStyle = color; ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(label, cx, topY - 26 * sc);
      ctx.fillText(`t = ${Core.fmtVi(Math.min(t, tDone), 1)}/${Core.fmtVi(tDone, 1)} s`, cx, groundY + 18 * sc);
      ctx.fillText(`P = ${Core.fmtVi(Pval / 1000, 2)} kW`, cx, groundY + 34 * sc);
      ctx.restore();
    };

    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 1.8 * sc;
    ctx.beginPath(); ctx.moveTo(30 * sc, groundY); ctx.lineTo(445 * sc, groundY); ctx.stroke();
    ctx.strokeStyle = th.grid; ctx.setLineDash([4 * sc, 4 * sc]);
    ctx.beginPath(); ctx.moveTo(30 * sc, groundY - 26 * sc - spanY); ctx.lineTo(445 * sc, groundY - 26 * sc - spanY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawCrane(155 * sc, uA, 'Cần cẩu A', th.tertiary, p.tA, PA);
    drawCrane(345 * sc, uB, 'Cần cẩu B', th.accent, p.tB, PB);

    Rend.drawReadout(ctx, 462 * sc, 48 * sc, w - 478 * sc, [
      { text: 'So sánh 2 cần cẩu (SGK Bài 24)', color: th.accent, bold: true },
      { text: `Công nâng như nhau: A = P·h = ${Core.fmtVi(A / 1000, 1)} kJ`, color: th.primary, bold: true },
      { text: `Công suất A: P_A = ${Core.fmtVi(PA / 1000, 2)} kW`, color: th.tertiary, bold: true },
      { text: `Công suất B: P_B = ${Core.fmtVi(PB / 1000, 2)} kW`, color: th.accent, bold: true },
      { text: PA >= PB ? '⇒ Cần cẩu A khỏe hơn (sinh công nhanh hơn)!' : '⇒ Cần cẩu B khỏe hơn (sinh công nhanh hơn)!', color: th.text, bold: true }
    ], th, sc);

    return [
      { text: 'Công suất: P = A / t (Đơn vị: Oát, 1 W = 1 J/s; 1 kW = 1000 W)', color: th.accent, bold: true },
      { text: 'Cùng thực hiện một công A, máy nào mất thời gian t nhỏ hơn thì công suất P lớn hơn.', color: th.text }
    ];
  }

  function drawVehicle(ctx, w, h, sc, p, t, th) {
    const P_W = p.P_kW * 1000;
    const F_N = p.F_kN * 1000;
    const v = P_W / F_N; // P = F·v => v = P/F
    const trackX0 = 40 * sc, trackX1 = 445 * sc, groundY = 278 * sc;
    const xCar = trackX0 + 30 * sc + ((v * t * 18) % (trackX1 - trackX0 - 90 * sc));

    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.0 * sc;
    ctx.beginPath(); ctx.moveTo(trackX0, groundY); ctx.lineTo(trackX1, groundY); ctx.stroke();
    // Car body
    Rend.roundRectPath(ctx, xCar - 30 * sc, groundY - 34 * sc, 60 * sc, 24 * sc, 6 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.primary; ctx.lineWidth = 1.8 * sc; ctx.stroke();
    ctx.fillStyle = th.accent;
    ctx.beginPath(); ctx.arc(xCar - 16 * sc, groundY - 8 * sc, 7 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.arc(xCar + 16 * sc, groundY - 8 * sc, 7 * sc, 0, Core.TWO_PI); ctx.fill();

    // Force F & Velocity v vectors
    const fLen = Core.clamp(p.F_kN * 7 * sc, 22 * sc, 68 * sc);
    const vLen = Core.clamp(v * 2.2 * sc, 22 * sc, 72 * sc);
    Rend.drawVectorArrow(ctx, xCar + 30 * sc, groundY - 22 * sc, xCar + 30 * sc + fLen, groundY - 22 * sc, { color: th.accent, lineWidth: 2.4, sc });
    Rend.drawVectorArrow(ctx, xCar, groundY - 46 * sc, xCar + vLen, groundY - 46 * sc, { color: th.tertiary, lineWidth: 2.2, sc });
    ctx.fillStyle = th.accent; ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`F=${Core.fmtVi(p.F_kN, 1)} kN`, xCar + 32 * sc + fLen * 0.5, groundY - 32 * sc);
    ctx.fillStyle = th.tertiary;
    ctx.fillText(`v=${Core.fmtVi(v, 1)} m/s`, xCar + vLen * 0.5, groundY - 56 * sc);
    ctx.restore();

    Rend.drawReadout(ctx, 462 * sc, 48 * sc, w - 478 * sc, [
      { text: 'Công suất tức thời: P = F·v', color: th.accent, bold: true },
      { text: `Công suất động cơ: P = ${p.P_kW} kW`, color: th.primary, bold: true },
      { text: `Lực kéo cần thiết: F = ${Core.fmtVi(p.F_kN, 1)} kN`, color: th.accent },
      { text: `Tốc độ xe: v = P/F = ${Core.fmtVi(v, 2)} m/s`, color: th.tertiary, bold: true },
      { text: `≈ ${Core.fmtVi(v * 3.6, 1)} km/h`, color: th.tertiary },
      { text: 'Khi leo dốc cần F lớn ⇒ phải giảm v!', color: th.text }
    ], th, sc);

    return [
      { text: 'Liên hệ công suất, lực kéo và tốc độ: P = F·v (khi F cùng hướng v)', color: th.accent, bold: true },
      { text: 'Khi công suất P không đổi: muốn tăng lực kéo F (lên dốc/chở nặng) thì phải đi số thấp để giảm tốc độ v.', color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    Rend.drawFrame(ctx, w, h, '⚡ ENG02 — Công suất P = A/t = F·v (Bài 24)', th, sc, p.subMode === 'cranes' ? 'So sánh cần cẩu' : `P = ${p.P_kW} kW`);
    const lines = p.subMode === 'cranes' ? drawCranes(ctx, w, h, sc, p, t, th) : drawVehicle(ctx, w, h, sc, p, t, th);
    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 72 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ mô phỏng', defaultBasic: true },
    { id: 'm', label: 'Khối lượng m (kg)', defaultBasic: true },
    { id: 'tA', label: 'Thời gian t_A (s)', defaultBasic: true },
    { id: 'tB', label: 'Thời gian t_B (s)', defaultBasic: true },
    { id: 'P_kW', label: 'Công suất P (kW)', defaultBasic: true },
    { id: 'F_kN', label: 'Lực kéo F (kN)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 24', [
        { key: 'cranes', label: 'D01 2 Cần cẩu (P=A/t)' },
        { key: 'vehicle', label: 'D02 Động cơ xe (P=F·v)' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; Core.resetTime(obj); helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (p.subMode === 'cranes') {
      if (visibleIds.has('m')) body.appendChild(ui.createTouchSlider({ label: 'Khối lượng m (kg)', min: 50, max: 500, step: 50, value: p.m, onCommit: commit, onChange: (v) => { obj.params.m = v; helpers.redraw(); } }));
      if (visibleIds.has('tA')) body.appendChild(ui.createTouchSlider({ label: 'Thời gian tA (s)', min: 2, max: 12, step: 1, value: p.tA, onCommit: commit, onChange: (v) => { obj.params.tA = v; helpers.redraw(); } }));
      if (visibleIds.has('tB')) body.appendChild(ui.createTouchSlider({ label: 'Thời gian tB (s)', min: 2, max: 12, step: 1, value: p.tB, onCommit: commit, onChange: (v) => { obj.params.tB = v; helpers.redraw(); } }));
    } else {
      if (visibleIds.has('P_kW')) body.appendChild(ui.createTouchSlider({ label: 'Công suất P (kW)', min: 10, max: 100, step: 5, value: p.P_kW, onCommit: commit, onChange: (v) => { obj.params.P_kW = v; helpers.redraw(); } }));
      if (visibleIds.has('F_kN')) body.appendChild(ui.createTouchSlider({ label: 'Lực kéo F (kN)', min: 1.0, max: 10.0, step: 0.5, value: p.F_kN, onCommit: commit, onChange: (v) => { obj.params.F_kN = v; helpers.redraw(); } }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚡ ENG02: Công suất P = A/t = F·v (Bài 24)', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
