/**
 * ENG01 — Bài 23: Năng lượng. Công cơ học (VL10 KNTT tr. 115–119)
 * A = F · s · cos(α) — Khảo sát công phát động (0 ≤ α < 90°), công bằng 0 (α = 90°), công cản (90° < α ≤ 180°).
 * Kèm phân tích thành phần F·cos(α), lực ma sát F_ms (công âm), đồ thị A(s).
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

  const ID = 'eng01_work';
  const SHAPE_ID = 'vl10_eng_01';
  const TRACK_M = 12.0;

  function validateParams(raw) {
    const p = {
      F: 40, alphaDeg: 30, mu: 0.15, m: 4.0,
      showForces: true, showDecomp: true, showGraph: false,
      ...(raw || {})
    };
    p.F = Core.clamp(p.F, 5, 100);
    p.alphaDeg = Core.clamp(p.alphaDeg, 0, 180);
    p.mu = Core.clamp(p.mu, 0, 0.5);
    p.m = Core.clamp(p.m, 1, 20);
    p.showForces = Boolean(p.showForces);
    p.showDecomp = Boolean(p.showDecomp);
    p.showGraph = Boolean(p.showGraph);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, {}, true);
    Core.resetTime(obj);
  }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function evalState(p, t) {
    const g = 10.0;
    const rad = p.alphaDeg * Math.PI / 180;
    const Fx = p.F * Math.cos(rad);
    const Fy = p.F * Math.sin(rad);
    const N = Math.max(0, p.m * g - Fy);
    const Fms = p.mu * N;
    // Nếu góc tù (công cản), giả sử vật có vận tốc đầu v0 = 8 m/s đang trượt sang phải
    const isBrake = p.alphaDeg > 90;
    const v0 = isBrake ? 8.0 : 2.0;
    const a = (Fx - Fms) / p.m;
    let s = v0 * t + 0.5 * a * t * t;
    let v = v0 + a * t;
    if (isBrake && v <= 0) {
      const tStop = Math.abs(a) > 1e-4 ? (-v0 / a) : t;
      v = 0;
      s = v0 * tStop + 0.5 * a * tStop * tStop;
    }
    s = Core.clamp(s, 0, TRACK_M);
    const A_F = p.F * s * Math.cos(rad);
    const A_ms = -Fms * s;
    const workType = Math.abs(Math.cos(rad)) < 0.02
      ? 'Không sinh công (A = 0)'
      : (Math.cos(rad) > 0 ? 'Công phát động (A > 0)' : 'Công cản (A < 0)');
    return { rad, Fx, Fy, N, Fms, v0, a, s, v, A_F, A_ms, workType };
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const st = evalState(p, t);
    const layers = obj.layers || {};

    Rend.drawFrame(ctx, w, h, '⚡ ENG01 — Công cơ học A = F·s·cos(α) (Bài 23)', th, sc, `A_F = ${Core.fmtVi(st.A_F, 1)} J`);

    const trackX0 = 60 * sc;
    const trackX1 = (p.showGraph ? 430 : 500) * sc;
    const trackW = trackX1 - trackX0;
    const groundY = 278 * sc;
    const pxPerM = (trackW - 70 * sc) / TRACK_M;
    const boxW = 46 * sc, boxH = 30 * sc;
    const xStart = trackX0 + 24 * sc;
    const boxCx = xStart + st.s * pxPerM;
    const boxCy = groundY - boxH * 0.5;

    // Ground & hatch
    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.0 * sc;
    ctx.beginPath(); ctx.moveTo(trackX0 - 15 * sc, groundY); ctx.lineTo(trackX1 + 10 * sc, groundY); ctx.stroke();
    ctx.strokeStyle = th.grid; ctx.lineWidth = 1.0 * sc;
    for (let x = trackX0 - 10 * sc; x <= trackX1 + 5 * sc; x += 14 * sc) {
      ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x - 7 * sc, groundY + 8 * sc); ctx.stroke();
    }

    // Distance displacement vector s from start to current position
    if (st.s > 0.15) {
      Rend.drawVectorArrow(ctx, xStart, groundY + 20 * sc, boxCx, groundY + 20 * sc, {
        color: th.tertiary, lineWidth: 2.2, sc
      });
      ctx.fillStyle = th.tertiary;
      ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`s = ${Core.fmtVi(st.s, 2)} m`, (xStart + boxCx) * 0.5, groundY + 34 * sc);
    }

    // Moving block
    Rend.roundRectPath(ctx, boxCx - boxW * 0.5, groundY - boxH, boxW, boxH, 5 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.primary; ctx.lineWidth = 1.8 * sc; ctx.stroke();
    ctx.fillStyle = th.text;
    ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Core.fmtVi(p.m, 1)} kg`, boxCx, boxCy);

    // Force vectors
    if (p.showForces) {
      const fScale = 0.72 * sc;
      const fLen = Core.clamp(p.F * fScale, 28 * sc, 78 * sc);
      const fxTip = boxCx + fLen * Math.cos(st.rad);
      const fyTip = boxCy - fLen * Math.sin(st.rad);

      // Weight P & Normal N
      const pLen = Core.clamp(p.m * 10 * 0.45 * sc, 24 * sc, 54 * sc);
      Rend.drawVectorArrow(ctx, boxCx, boxCy, boxCx, boxCy + pLen, { color: th.danger, lineWidth: 2.0, sc });
      ctx.fillStyle = th.danger; ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText('P', boxCx - 10 * sc, boxCy + pLen - 4 * sc);

      if (st.N > 0.5) {
        const nLen = Core.clamp(st.N * 0.45 * sc, 20 * sc, 54 * sc);
        Rend.drawVectorArrow(ctx, boxCx, boxCy, boxCx, boxCy - nLen, { color: th.primary, lineWidth: 2.0, sc });
        ctx.fillStyle = th.primary;
        ctx.fillText('N', boxCx - 11 * sc, boxCy - nLen + 4 * sc);
      }

      // Friction F_ms
      if (st.Fms > 0.5) {
        const msLen = Core.clamp(st.Fms * fScale, 18 * sc, 55 * sc);
        Rend.drawVectorArrow(ctx, boxCx, groundY - 4 * sc, boxCx - msLen, groundY - 4 * sc, { color: th.secondary, lineWidth: 2.1, sc });
        ctx.fillStyle = th.secondary;
        ctx.fillText('Fms', boxCx - msLen * 0.5, groundY - 14 * sc);
      }

      // Applied force F
      const fCol = Math.abs(Math.cos(st.rad)) < 0.02 ? th.muted : (Math.cos(st.rad) > 0 ? th.accent : th.danger);
      Rend.drawVectorArrow(ctx, boxCx, boxCy, fxTip, fyTip, { color: fCol, lineWidth: 2.6, sc });
      ctx.fillStyle = fCol;
      ctx.fillText('F', fxTip + 10 * Math.cos(st.rad) * sc, fyTip - 10 * Math.sin(st.rad) * sc);

      // Reference horizontal line & angle alpha arc
      ctx.strokeStyle = th.guide; ctx.setLineDash([4 * sc, 3 * sc]); ctx.lineWidth = 1.1 * sc;
      ctx.beginPath(); ctx.moveTo(boxCx, boxCy); ctx.lineTo(boxCx + 52 * sc, boxCy); ctx.stroke();
      ctx.setLineDash([]);
      if (p.alphaDeg > 2) {
        ctx.strokeStyle = th.accent; ctx.lineWidth = 1.3 * sc;
        ctx.beginPath(); ctx.arc(boxCx, boxCy, 22 * sc, -st.rad, 0); ctx.stroke();
        ctx.fillStyle = th.accent; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillText(`α=${p.alphaDeg}°`, boxCx + 28 * sc * Math.cos(st.rad * 0.5), boxCy - 28 * sc * Math.sin(st.rad * 0.5));
      }

      // Decomposition F·cos(α)
      if (p.showDecomp && p.alphaDeg > 2 && p.alphaDeg < 178) {
        const fxProj = boxCx + fLen * Math.cos(st.rad);
        ctx.strokeStyle = th.guide; ctx.setLineDash([3 * sc, 3 * sc]); ctx.lineWidth = 1.0 * sc;
        ctx.beginPath(); ctx.moveTo(fxTip, fyTip); ctx.lineTo(fxProj, boxCy); ctx.stroke();
        ctx.setLineDash([]);
        if (Math.abs(Math.cos(st.rad)) >= 0.05) {
          Rend.drawVectorArrow(ctx, boxCx, boxCy, fxProj, boxCy, { color: th.tertiary, lineWidth: 2.0, dashed: true, sc });
          ctx.fillStyle = th.tertiary;
          ctx.fillText('F·cosα', (boxCx + fxProj) * 0.5, boxCy + 14 * sc);
        }
      }
    }
    ctx.restore();

    // Optional A(s) graph or Readout on right
    const panelX = (p.showGraph ? 444 : 514) * sc;
    const panelW = w - panelX - 16 * sc;
    if (p.showGraph) {
      const gx = panelX, gy = 48 * sc, gw = panelW, gh = 165 * sc;
      ctx.save();
      Rend.roundRectPath(ctx, gx, gy, gw, gh, 8 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();
      ctx.fillStyle = th.accent; ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.fillText('Đồ thị Công A(s)', gx + 10 * sc, gy + 15 * sc);
      const ax0 = gx + 34 * sc, ay0 = gy + gh * 0.56, axW = gw - 46 * sc, ayH = gh * 0.34;
      ctx.strokeStyle = th.axis; ctx.lineWidth = 1.2 * sc;
      ctx.beginPath(); ctx.moveTo(ax0, gy + 26 * sc); ctx.lineTo(ax0, gy + gh - 16 * sc); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(ax0 + axW, ay0); ctx.stroke();
      const maxA = Math.max(200, p.F * TRACK_M);
      const pxS = ax0 + (st.s / TRACK_M) * axW;
      const pyA = ay0 - (st.A_F / maxA) * ayH;
      ctx.strokeStyle = st.A_F >= 0 ? th.tertiary : th.danger; ctx.lineWidth = 2.2 * sc;
      ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(pxS, pyA); ctx.stroke();
      ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(pxS, pyA, 4 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.restore();
    }

    Rend.drawReadout(ctx, panelX, (p.showGraph ? 220 : 48) * sc, panelW, [
      { text: st.workType, color: Math.abs(Math.cos(st.rad)) < 0.02 ? th.muted : (st.A_F > 0 ? th.tertiary : th.danger), bold: true },
      { text: `F = ${Core.fmtVi(p.F, 0)} N | α = ${p.alphaDeg}°`, color: th.accent, bold: true },
      { text: `F_cosα = ${Core.fmtVi(st.Fx, 1)} N`, color: th.primary },
      { text: `Quãng đường s = ${Core.fmtVi(st.s, 2)} m`, color: th.text },
      { text: `Công A_F = F·s·cosα = ${Core.fmtVi(st.A_F, 1)} J`, color: th.accent, bold: true },
      { text: `Công ma sát A_ms = ${Core.fmtVi(st.A_ms, 1)} J`, color: th.secondary },
      { text: `Công P & N: A_P = A_N = 0 J`, color: th.muted }
    ], th, sc);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 72 * sc, w - 32 * sc, [
        { text: 'Công cơ học: A = F·s·cos(α) (Đơn vị: Jun, 1 J = 1 N·m)', color: th.accent, bold: true },
        { text: '• α < 90°: Công phát động (A > 0) | α = 90°: Không sinh công (A = 0) | α > 90°: Công cản (A < 0).', color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'F', label: 'Lực kéo F (N)', defaultBasic: true },
    { id: 'alphaDeg', label: 'Góc α (độ)', defaultBasic: true },
    { id: 'mu', label: 'Ma sát μ', defaultBasic: true },
    { id: 'm', label: 'Khối lượng m (kg)', defaultBasic: true },
    { id: 'showForces', label: 'Vectơ lực', defaultBasic: true },
    { id: 'showDecomp', label: 'Chiếu F·cosα', defaultBasic: true },
    { id: 'showGraph', label: 'Đồ thị A(s)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('F')) {
      body.appendChild(ui.createTouchSlider({ label: 'Lực kéo F (N)', min: 5, max: 100, step: 5, value: p.F, onCommit: commit, onChange: (v) => { obj.params.F = v; helpers.redraw(); } }));
    }
    if (visibleIds.has('alphaDeg')) {
      body.appendChild(ui.createTouchSlider({ label: 'Góc α (°)', min: 0, max: 180, step: 5, value: p.alphaDeg, onCommit: commit, onChange: (v) => { obj.params.alphaDeg = v; helpers.redraw(); } }));
    }
    if (visibleIds.has('mu')) {
      body.appendChild(ui.createTouchSlider({ label: 'Hệ số ma sát μ', min: 0, max: 0.5, step: 0.05, value: p.mu, onCommit: commit, onChange: (v) => { obj.params.mu = v; helpers.redraw(); } }));
    }
    if (visibleIds.has('m')) {
      body.appendChild(ui.createTouchSlider({ label: 'Khối lượng m (kg)', min: 1, max: 20, step: 1, value: p.m, onCommit: commit, onChange: (v) => { obj.params.m = v; helpers.redraw(); } }));
    }
    if (visibleIds.has('showForces')) {
      body.appendChild(ui.createToggleBtn(p.showForces ? '📐 Lực: Bật' : '📐 Lực: Tắt', p.showForces, () => { commit(); obj.params.showForces = !p.showForces; helpers.redraw(); helpers.rerenderPanel(); }));
    }
    if (visibleIds.has('showDecomp')) {
      body.appendChild(ui.createToggleBtn(p.showDecomp ? '✂ Chiếu: Bật' : '✂ Chiếu: Tắt', p.showDecomp, () => { commit(); obj.params.showDecomp = !p.showDecomp; helpers.redraw(); helpers.rerenderPanel(); }));
    }
    if (visibleIds.has('showGraph')) {
      body.appendChild(ui.createToggleBtn(p.showGraph ? '📈 Đồ thị: Bật' : '📈 Đồ thị: Tắt', p.showGraph, () => { commit(); obj.params.showGraph = !p.showGraph; helpers.redraw(); helpers.rerenderPanel(); }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚡ ENG01: Công cơ học (Bài 23)', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
