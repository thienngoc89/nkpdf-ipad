/**
 * NKPdf Kinematics Model KIN12 — Thực hành Đo gia tốc rơi tự do g (Bài 11 — SGK VL10 KNTT)
 *  - Electromagnet drop stand + draggable photogate height s + LED Digital Timer (Chapter I DigitalDisplay)
 *  - Multi-trial recorder with optional seeded noise (noisePct = 0 ideal by default, or 1% realistic trials!)
 *  - ZERO duplicated math: calls Chapter I C15.computeLinearRegression on (t², s) => g = 2*slope & R²,
 *    and Chapter I C16.computeDirectError / C16.computeIndirectError (δg = δs + 2δt)!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinematicsGraph) || (typeof require === 'function' ? require('../graph_engine.js') : null),
    (root && root.NKKinCompApparatus) || (typeof require === 'function' ? require('../components/lab_apparatus.js') : null),
    (root && root.NKMeasCompDigitalDisplay) || (typeof require === 'function' ? require('../../measurement/components/digital_display.js') : null),
    (root && root.NKMeasurementModels && root.NKMeasurementModels.c15_experimental_graph) || (typeof require === 'function' ? require('../../measurement/models/c15_experimental_graph.js') : null),
    (root && root.NKMeasurementModels && root.NKMeasurementModels.c16_error_calculator) || (typeof require === 'function' ? require('../../measurement/models/c16_error_calculator.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../../measurement/transform.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin12_gravity_lab = api;
    root.NKKinematicsModels.vl10_kin_12 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, TimeCtrl, Rnd, Graph, App, Digital, C15, C16, Transform) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildDefaultTrials(mode, gTrue, dropS, noisePct, seed = 2026) {
    const rng = mulberry32(seed);
    const jitter = () => noisePct > 0 ? 1 + (rng() * 2 - 1) * (noisePct / 100) : 1;
    if (mode === 'multi_height') {
      const heights = [0.2, 0.4, 0.6, 0.8, 1.0];
      return heights.map((s) => {
        const t = Math.sqrt((2 * s) / gTrue) * jitter();
        return { s, t, t2: t * t };
      });
    }
    const out = [];
    for (let i = 0; i < 5; i++) {
      const t = Math.sqrt((2 * dropS) / gTrue) * jitter();
      out.push({ s: dropS, t, t2: t * t });
    }
    return out;
  }

  function makePreset(presetId) {
    const map = {
      multi_height: {
        preset: 'multi_height', gTrue: 9.8, dropS: 0.8, noisePct: 0, instErrS: 0.001, instErrT: 0.001, seed: 2026,
        trials: buildDefaultTrials('multi_height', 9.8, 0.8, 0, 2026)
      },
      fixed_height: {
        preset: 'fixed_height', gTrue: 9.8, dropS: 0.8, noisePct: 0.6, instErrS: 0.001, instErrT: 0.001, seed: 2026,
        trials: buildDefaultTrials('fixed_height', 9.8, 0.8, 0.6, 2026)
      }
    };
    return map[presetId] || map.multi_height;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: 'Chế độ thí nghiệm (5 độ cao s–t² / 5 lần đo tại 1 độ cao)', defaultBasic: true },
    { id: 'lab_params', label: 'Độ cao cổng quang s, g chuẩn & nhiễu đo thực tế', defaultBasic: true },
    { id: 'record_actions', label: 'Ghi lần thả hiện tại / Làm mới bảng đo', defaultBasic: true }
  ];

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'multi_height');
    const p = { ...base, ...(raw || {}) };
    p.gTrue = Core.clamp(Core.safeNum(p.gTrue, 9.8), 1, 25);
    p.dropS = Core.clamp(Core.safeNum(p.dropS, 0.8), 0.15, 1.2);
    p.noisePct = Core.clamp(Core.safeNum(p.noisePct, base.noisePct), 0, 3);
    p.instErrS = Core.clamp(Core.safeNum(p.instErrS, 0.001), 0.0001, 0.01);
    p.instErrT = Core.clamp(Core.safeNum(p.instErrT, 0.001), 0.0001, 0.01);
    p.seed = Math.round(Core.safeNum(p.seed, 2026));
    if (!Array.isArray(p.trials) || p.trials.length < 2) {
      p.trials = buildDefaultTrials(p.preset, p.gTrue, p.dropS, p.noisePct, p.seed);
    } else {
      p.trials = p.trials.slice(0, 10).map((tr) => {
        const s = Core.clamp(Core.safeNum(tr.s, p.dropS), 0.05, 2.0);
        const t = Math.max(0.01, Core.safeNum(tr.t, Math.sqrt(2 * s / p.gTrue)));
        return { s, t, t2: t * t };
      });
    }
    return p;
  }

  /**
   * Pure Gravity Lab Analyzer — delegates 100% OLS regression to C15 and error rules to C16!
   */
  function computeGravityExperiment(trials, opts) {
    const o = opts || {};
    const instErrS = Core.safeNum(o.instErrS, 0.001);
    const instErrT = Core.safeNum(o.instErrT, 0.001);
    const list = Array.isArray(trials) && trials.length >= 2 ? trials : buildDefaultTrials('multi_height', 9.8, 0.8, 0);

    // 1. Linear regression on (x = t², y = s) via Chapter I C15!
    const pts = list.map((tr) => ({ x: tr.t * tr.t, y: tr.s }));
    const reg = C15 && C15.computeLinearRegression
      ? C15.computeLinearRegression(pts)
      : { valid: false, a: 0, b: 0, r2: 0 };
    const gFromSlope = reg.valid ? 2 * reg.a : null;

    // 2. Direct error on t (at fixed height) & Indirect error on g = 2*s*t^(-2) via Chapter I C16!
    const sMean = list.reduce((acc, tr) => acc + tr.s, 0) / list.length;
    const tVals = list.map((tr) => tr.t);
    const directT = C16 && C16.computeDirectError
      ? C16.computeDirectError({ trials: tVals, stepDiv: instErrT * 2, instErrRule: 'custom', customInstErr: instErrT, unit: 's' })
      : null;

    const gDirectList = list.map((tr) => (2 * tr.s) / (tr.t * tr.t));
    const gAvg = gDirectList.reduce((acc, v) => acc + v, 0) / gDirectList.length;

    const indirectG = C16 && C16.computeIndirectError && directT
      ? C16.computeIndirectError({
        mode: 'indirect', indirectFormula: 'power', kConst: 2,
        bSym: 's', bMean: sMean, bErr: instErrS, bPow: 1,
        cSym: 't', cMean: directT.mean, cErr: directT.absErr, cPow: -2,
        outSym: 'g', outUnit: 'm/s²'
      })
      : null;

    return {
      trials: list,
      reg,
      slopeK: reg.valid ? reg.a : null,
      gFromSlope,
      r2: reg.valid ? reg.r2 : null,
      sMean,
      directT,
      gAvg,
      indirectG
    };
  }

  function createDefaultState(cx, cy, style) {
    const w = 680, h = 440;
    const p = validateParams({ preset: 'multi_height' });
    const tDrop = Math.sqrt((2 * p.dropS) / p.gTrue);
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin12_gravity_lab',
      shapeId: 'vl10_kin_12',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 480, minH: 330, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: Math.max(0.3, tDrop), isRunning: false, playSpeed: 0.5, pauseAtEvents: true,
      colorScheme: (style && style.colorScheme) || 'auto',
      layers: { showAxis: true, showPath: true, showVectors: false, showGraph: false, showStrobe: false, showTable: true, showFormula: true, showEvents: true, showResults: true },
      params: p
    };
  }

  function step(obj, dt) {
    const p = validateParams(obj.params);
    const tDrop = Math.sqrt((2 * p.dropS) / p.gTrue);
    obj.tMax = Math.max(0.25, tDrop);
    return TimeCtrl.stepObject(obj, dt, [{ t: tDrop, label: `Bi qua cổng quang (${tDrop.toFixed(3)} s)` }]).stillRunning;
  }

  function draw(ctx, obj, th) {
    const p = validateParams(obj.params);
    const tDrop = Math.sqrt((2 * p.dropS) / p.gTrue);
    obj.tMax = Math.max(0.25, tDrop);
    const t = Core.clamp(obj.time || 0, 0, tDrop);
    const exp = computeGravityExperiment(p.trials, { instErrS: p.instErrS, instErrT: p.instErrT });

    const w = obj.w || 680, h = obj.h || 440;
    const sc = Core.clamp(Math.min(w / 680, h / 440), 0.72, 1.55);
    const hideAns = obj.teachMode === 'construct' || (obj.layers && obj.layers.showResults === false);
    const pad = 16 * sc;

    Rnd.drawFrame(ctx, w, h, 'KIN12 · THỰC HÀNH ĐO GIA TỐC RƠI TỰ DO g (BÀI 11)', th, sc, `s = ${Core.fmt(p.dropS, 2)} m`);

    // Left Column (38%): Drop Stand + Electromagnet + Steel Ball + Draggable Photogate + LED Timer
    const leftW = (w - pad * 3) * 0.37;
    const standTop = 62 * sc, standBot = h - 134 * sc;
    const maxStandM = 1.2;
    const standX = pad + 42 * sc;
    const ballX = standX + 36 * sc;
    const toStandY = (sDownM) => standTop + (Core.clamp(sDownM, 0, maxStandM) / maxStandM) * (standBot - standTop);
    obj._standMap = { standTop, standBot, maxStandM, ballX };

    // Vertical graduated post
    ctx.save();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(standX, standTop - 8 * sc); ctx.lineTo(standX, standBot + 6 * sc); ctx.stroke();
    ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let s = 0; s <= 1.201; s += 0.2) {
      const py = toStandY(s);
      ctx.beginPath(); ctx.moveTo(standX - 5 * sc, py); ctx.lineTo(standX + 3 * sc, py); ctx.stroke();
      ctx.fillText(`${s.toFixed(1)}m`, standX - 7 * sc, py);
    }
    // Base plate
    ctx.fillStyle = '#475569';
    ctx.fillRect(standX - 16 * sc, standBot + 4 * sc, 94 * sc, 9 * sc);
    ctx.restore();

    // Electromagnet at s = 0
    App.drawElectromagnet(ctx, ballX, standTop, t <= 1e-6, sc * 0.9);

    // Photogate at s = p.dropS (draggable vertically!)
    const gateY = toStandY(p.dropS);
    const gateTriggered = t >= tDrop - 1e-4;
    ctx.save();
    ctx.fillStyle = '#1E293B'; ctx.strokeStyle = gateTriggered ? '#22C55E' : '#FACC15'; ctx.lineWidth = 1.8 * sc;
    ctx.fillRect(standX, gateY - 7 * sc, 56 * sc, 14 * sc);
    ctx.strokeRect(standX, gateY - 7 * sc, 56 * sc, 14 * sc);
    ctx.fillStyle = gateTriggered ? '#22C55E' : '#EF4444';
    ctx.beginPath(); ctx.arc(ballX + 14 * sc, gateY, 3 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FACC15'; ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'left';
    ctx.fillText(`Cổng (${Core.fmt(p.dropS, 2)}m)`, standX + 60 * sc, gateY);
    ctx.restore();

    // Falling steel ball
    const sCur = 0.5 * p.gTrue * t * t;
    const ballY = toStandY(Math.min(sCur, p.dropS));
    ctx.save();
    ctx.fillStyle = '#E2E8F0'; ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.4 * sc;
    ctx.beginPath(); ctx.arc(ballX, ballY, 6.5 * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Digital timer below stand
    if (Digital && Digital.drawDigitalDisplay) {
      Digital.drawDigitalDisplay(ctx, {
        x: pad, y: standBot + 18 * sc, w: leftW, h: 46 * sc, sc: sc * 0.9,
        mode: 'led', valueText: hideAns ? '?.???' : t.toFixed(3), unitText: 's',
        badges: ['ĐỒNG HỒ HIỆN SỐ'], theme: th
      });
    }

    // Right Column (62%): s vs t² OLS Graph (using C15 regression!)
    const rightX = pad * 2 + leftW;
    const rightW = w - rightX - pad;
    const gBox = { x: rightX, y: 46 * sc, w: rightW, h: h - 122 * sc };

    const maxT2 = Math.max(0.25, ...exp.trials.map((tr) => tr.t2)) * 1.12;
    const maxS = Math.max(1.0, ...exp.trials.map((tr) => tr.s)) * 1.12;
    const seriesList = [];
    if (exp.reg.valid && p.preset === 'multi_height') {
      seriesList.push({
        label: `OLS: s = ${Core.fmt(exp.reg.a, 2)}·t²`,
        color: '#22C55E',
        points: [{ t: 0, val: Math.max(0, exp.reg.b) }, { t: maxT2, val: exp.reg.a * maxT2 + exp.reg.b }]
      });
    }
    const markers = exp.trials.map((tr, i) => ({
      t: tr.t2, val: tr.s, color: th.actorA,
      label: p.preset === 'multi_height' ? `(${Core.fmt(tr.t2, 2)}; ${Core.fmt(tr.s, 1)})` : `#${i + 1}`
    }));

    Graph.drawKinematicGraph(ctx, gBox, seriesList, {
      sc: sc * 0.94, theme: th, xMin: 0, xMax: maxT2, yMin: 0, yMax: maxS,
      xLabel: 't² (s²)', yLabel: 's (m)', markers
    });

    // Bottom readout card with C15 & C16 results
    const lines = [];
    if (hideAns) {
      lines.push(`Thực hành đo g: s = ${Core.fmt(p.dropS, 2)} m | Kéo cổng quang hoặc bấm ▶ Chạy để đo thời gian t (Đáp số đang ẩn).`);
    } else if (p.preset === 'multi_height' && exp.reg.valid) {
      lines.push(`Đồ thị s–t² (OLS Chương I C15): Hệ số góc k = ${Core.fmt(exp.slopeK, 3)} m/s² | R² = ${Core.fmt(exp.r2, 4)} ⇒ g = 2k = ${Core.fmt(exp.gFromSlope, 3)} m/s²`);
      lines.push(`Số liệu (${exp.trials.length} độ cao): s ∈ [${exp.trials.map((tr) => tr.s.toFixed(1)).join(', ')}] m | g trung bình các điểm = ${Core.fmt(exp.gAvg, 3)} m/s²`);
    } else if (exp.directT && exp.indirectG) {
      lines.push(`Tại s = ${Core.fmt(exp.sMean, 2)} m (${exp.trials.length} lần đo): t̄ = ${Core.fmt(exp.directT.mean, 4)} ± ${Core.fmt(exp.directT.absErr, 4)} s (δt = ${Core.fmt(exp.directT.relErrPct, 2)}%)`);
      lines.push(`Sai số gián tiếp (C16, δg = δs + 2δt): g = ${Core.fmt(exp.indirectG.mean, 2)} ± ${Core.fmt(exp.indirectG.absErr, 2)} m/s² (δg = ${Core.fmt(exp.indirectG.relErrPct, 2)}%)`);
    }
    Rnd.drawReadout(ctx, pad, h - 66 * sc, w - pad * 2, lines, th, sc);
  }

  function hitTestControl(obj, wx, wy) {
    if (!obj._standMap || !Transform) return null;
    const p = validateParams(obj.params);
    const local = Transform.worldToLocal(obj, wx, wy);
    const { standTop, standBot, maxStandM, ballX } = obj._standMap;
    const gateY = standTop + (p.dropS / maxStandM) * (standBot - standTop);
    if (Math.abs(local.x - ballX) <= 44 && Math.abs(local.y - gateY) <= 18) {
      return { kind: 'kin_handle', id: 'gate_s' };
    }
    return null;
  }

  function dragControl(obj, handle, wx, wy) {
    if (!handle || handle.id !== 'gate_s' || !obj._standMap || !Transform) return false;
    const p = validateParams(obj.params);
    const local = Transform.worldToLocal(obj, wx, wy);
    const { standTop, standBot, maxStandM } = obj._standMap;
    const u = Core.clamp((local.y - standTop) / Math.max(1, standBot - standTop), 0.12, 1);
    const newS = Math.round(u * maxStandM * 20) / 20;
    Core.syncParamsInPlace(obj, validateParams, { dropS: newS });
    obj.time = 0;
    return true;
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      container.appendChild(P.createSelectChips('📋 Phương án thí nghiệm:', [
        { key: 'multi_height', label: '📈 5 độ cao (s–t² OLS)' },
        { key: 'fixed_height', label: '📊 1 độ cao (5 lần đo C16)' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }

    if (isVisible('lab_params')) {
      container.appendChild(P.createTouchSlider({
        label: 'Độ cao cổng quang s', value: p.dropS, min: 0.2, max: 1.2, step: 0.05, unit: 'm',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { dropS: v }); obj.time = 0; helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: 'Nhiễu đo ngẫu nhiên thực tế', value: p.noisePct, min: 0, max: 2, step: 0.2, unit: '%',
        onChange: (v, c) => {
          if (c) helpers.commitUndo();
          const trials = buildDefaultTrials(obj.params.preset, obj.params.gTrue, obj.params.dropS, v, obj.params.seed);
          Core.syncParamsInPlace(obj, validateParams, { noisePct: v, trials });
          helpers.redraw();
        }
      }));
    }

    if (isVisible('record_actions')) {
      container.appendChild(P.createBtn('➕ Ghi lần thả ở độ cao s hiện tại', '#16A34A', () => {
        helpers.commitUndo();
        const rng = mulberry32(obj.params.seed + obj.params.trials.length * 17);
        const jit = obj.params.noisePct > 0 ? 1 + (rng() * 2 - 1) * (obj.params.noisePct / 100) : 1;
        const tMeas = Math.sqrt((2 * obj.params.dropS) / obj.params.gTrue) * jit;
        const next = [...obj.params.trials.slice(-9), { s: obj.params.dropS, t: tMeas, t2: tMeas * tMeas }];
        Core.syncParamsInPlace(obj, validateParams, { trials: next });
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }
  }

  return {
    id: 'kin12_gravity_lab',
    shapeId: 'vl10_kin_12',
    title: '🔬 Thực hành Đo g rơi tự do (KIN12)',
    minW: 480, minH: 330, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, computeGravityExperiment, buildDefaultTrials,
    createDefaultState, step, draw, hitTestControl, dragControl, renderControls
  };
});
