/**
 * NKPdf Kinematics Model KIN02 — Tốc độ trung bình nhiều chặng (Bài 5 — SGK VL10 KNTT)
 * General multi-segment journey builder (10 textbook presets + custom N segments):
 *  - Enter any 2 of (s, v, t) per segment -> solves 3rd automatically in SI!
 *  - Strictly includes rest durations in total time T (NEVER naively averages speeds!).
 *  - Displays both Average Speed (S / T) and Average Velocity (D / T) with unit switch (km/h ↔ m/s).
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinCompVehicle) || (typeof require === 'function' ? require('../components/vehicle.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../../measurement/transform.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin02_avg_speed = api;
    root.NKKinematicsModels.vl10_kin_02 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, TimeCtrl, Rnd, Vehicle, Transform) {
  'use strict';

  // All internal segment quantities stored in SI (m, m/s, s)
  function makePreset(presetId) {
    const km = 1000, kmh = 1 / 3.6, hr = 3600, min = 60;
    const map = {
      two_half_s: {
        preset: 'two_half_s', dispUnits: 'kmh',
        segments: [
          { label: 'Nửa đầu (AB)', isRest: false, dirSign: 1, inputPair: 'sv', s: 60 * km, v: 30 * kmh, t: 2 * hr },
          { label: 'Nửa sau (BC)', isRest: false, dirSign: 1, inputPair: 'sv', s: 60 * km, v: 60 * kmh, t: 1 * hr }
        ]
      },
      with_rest: {
        preset: 'with_rest', dispUnits: 'kmh',
        segments: [
          { label: 'Chặng 1 (AB)', isRest: false, dirSign: 1, inputPair: 'sv', s: 60 * km, v: 30 * kmh, t: 2 * hr },
          { label: 'Nghỉ (20 phút)', isRest: true, dirSign: 1, inputPair: 'st', s: 0, v: 0, t: 20 * min },
          { label: 'Chặng 2 (BC)', isRest: false, dirSign: 1, inputPair: 'sv', s: 40 * km, v: 60 * kmh, t: (2 / 3) * hr }
        ]
      },
      two_diff: {
        preset: 'two_diff', dispUnits: 'kmh',
        segments: [
          { label: 'Chặng 1', isRest: false, dirSign: 1, inputPair: 'sv', s: 80 * km, v: 40 * kmh, t: 2 * hr },
          { label: 'Chặng 2', isRest: false, dirSign: 1, inputPair: 'sv', s: 60 * km, v: 60 * kmh, t: 1 * hr }
        ]
      },
      three_parts_s: {
        preset: 'three_parts_s', dispUnits: 'kmh',
        segments: [
          { label: '⅓ đầu', isRest: false, dirSign: 1, inputPair: 'sv', s: 30 * km, v: 30 * kmh, t: 1 * hr },
          { label: '⅓ giữa', isRest: false, dirSign: 1, inputPair: 'sv', s: 30 * km, v: 60 * kmh, t: 0.5 * hr },
          { label: '⅓ cuối', isRest: false, dirSign: 1, inputPair: 'sv', s: 30 * km, v: 20 * kmh, t: 1.5 * hr }
        ]
      },
      ratio_s: {
        preset: 'ratio_s', dispUnits: 'kmh',
        segments: [
          { label: '¼ đầu', isRest: false, dirSign: 1, inputPair: 'sv', s: 30 * km, v: 30 * kmh, t: 1 * hr },
          { label: '¾ sau', isRest: false, dirSign: 1, inputPair: 'sv', s: 90 * km, v: 45 * kmh, t: 2 * hr }
        ]
      },
      two_half_t: {
        preset: 'two_half_t', dispUnits: 'kmh',
        segments: [
          { label: '½ t đầu', isRest: false, dirSign: 1, inputPair: 'vt', s: 40 * km, v: 40 * kmh, t: 1 * hr },
          { label: '½ t sau', isRest: false, dirSign: 1, inputPair: 'vt', s: 60 * km, v: 60 * kmh, t: 1 * hr }
        ]
      },
      three_parts_t: {
        preset: 'three_parts_t', dispUnits: 'kmh',
        segments: [
          { label: '⅓ t đầu', isRest: false, dirSign: 1, inputPair: 'vt', s: 30 * km, v: 30 * kmh, t: 1 * hr },
          { label: '⅓ t giữa', isRest: false, dirSign: 1, inputPair: 'vt', s: 60 * km, v: 60 * kmh, t: 1 * hr },
          { label: '⅓ t cuối', isRest: false, dirSign: 1, inputPair: 'vt', s: 90 * km, v: 90 * kmh, t: 1 * hr }
        ]
      },
      round_trip: {
        preset: 'round_trip', dispUnits: 'kmh',
        segments: [
          { label: 'Lượt đi (A→B)', isRest: false, dirSign: 1, inputPair: 'sv', s: 60 * km, v: 30 * kmh, t: 2 * hr },
          { label: 'Lượt về (B→A)', isRest: false, dirSign: -1, inputPair: 'sv', s: 60 * km, v: 60 * kmh, t: 1 * hr }
        ]
      },
      partial_return: {
        preset: 'partial_return', dispUnits: 'si',
        segments: [
          { label: 'Đi tới (A→B)', isRest: false, dirSign: 1, inputPair: 'sv', s: 100, v: 10, t: 10 },
          { label: 'Quay lại (B→C)', isRest: false, dirSign: -1, inputPair: 'sv', s: 40, v: 8, t: 5 }
        ]
      }
    };
    return map[presetId] || map.with_rest;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '10 dạng bài mẫu Tốc độ trung bình', defaultBasic: true },
    { id: 'unit_switch', label: 'Đơn vị hiển thị (km, h, km/h ↔ m, s, m/s)', defaultBasic: true },
    { id: 'segments_edit', label: 'Chỉnh tốc độ v / quãng đường s / nghỉ từng chặng', defaultBasic: true }
  ];

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'with_rest');
    const p = { ...base, ...(raw || {}) };
    p.dispUnits = p.dispUnits === 'si' ? 'si' : 'kmh';
    if (!Array.isArray(p.segments) || p.segments.length < 1) p.segments = base.segments;
    p.segments = p.segments.slice(0, 6).map((sg, i) => ({
      label: String(sg.label || `Chặng ${i + 1}`).slice(0, 20),
      isRest: Boolean(sg.isRest),
      dirSign: sg.dirSign === -1 ? -1 : 1,
      inputPair: ['sv', 'st', 'vt'].includes(sg.inputPair) ? sg.inputPair : 'sv',
      s: Math.max(0, Core.safeNum(sg.s, 0)),
      v: Math.max(0, Core.safeNum(sg.v, 0)),
      t: Math.max(0, Core.safeNum(sg.t, 0))
    }));
    return p;
  }

  /**
   * Exact analytical multi-segment average speed & average velocity solver (SI internal!).
   */
  function solveJourney(rawParams, fracT = 1) {
    const p = validateParams(rawParams);
    const resolved = [];
    let totalS = 0, totalT = 0, totalD = 0;
    let valid = true, errorMsg = '';

    for (const sg of p.segments) {
      let s = sg.s, v = sg.v, t = sg.t;
      if (sg.isRest) {
        s = 0; v = 0; t = Math.max(0, t);
      } else if (sg.inputPair === 'sv') {
        if (v <= 1e-9) { valid = false; errorMsg = `Chặng "${sg.label}": tốc độ v = 0 không hợp lệ!`; t = 0; }
        else t = s / v;
      } else if (sg.inputPair === 'vt') {
        s = v * t;
      } else {
        if (t <= 1e-9) { valid = false; errorMsg = `Chặng "${sg.label}": thời gian t = 0 không hợp lệ!`; v = 0; }
        else v = s / t;
      }
      const xStart = totalD;
      totalS += s;
      totalT += t;
      totalD += sg.dirSign * s;
      resolved.push({ ...sg, s, v, t, tStart: totalT - t, tEnd: totalT, xStart, xEnd: totalD });
    }

    if (totalT <= 1e-9) {
      valid = false;
      errorMsg = 'Tổng thời gian hành trình phải lớn hơn 0!';
    }
    const avgSpeedSI = totalT > 1e-9 ? totalS / totalT : 0;
    const avgVelSI = totalT > 1e-9 ? totalD / totalT : 0;

    // Evaluate instantaneous car position at normalized time fracT ∈ [0, 1]
    const tCur = Core.clamp(fracT, 0, 1) * totalT;
    let curX = 0, curSegIdx = 0;
    for (let i = 0; i < resolved.length; i++) {
      const r = resolved[i];
      if (tCur <= r.tEnd + 1e-9 || i === resolved.length - 1) {
        const f = r.t > 1e-9 ? Core.clamp((tCur - r.tStart) / r.t, 0, 1) : 1;
        curX = r.xStart + (r.xEnd - r.xStart) * f;
        curSegIdx = i;
        break;
      }
    }

    return {
      params: p, valid, errorMsg, segments: resolved,
      totalS, totalT, totalD, avgSpeedSI, avgVelSI, curX, tCur, curSegIdx
    };
  }

  function createDefaultState(cx, cy, style) {
    const w = 640, h = 390;
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      isRunning: false,
      schemaVersion: 1,
      modelKey: 'kin02_avg_speed',
      shapeId: 'vl10_kin_02',
      x: cx - w * 0.5, y: cy - h * 0.5, w, h,
      angle: 0, allowRotate: false, minW: 380, minH: 250,
      teachMode: 'explain',
      colorScheme: 'auto',
      unitSystem: Core.defaultUnitSystem('kmh'),
      timeCtrl: TimeCtrl.createDefaultTimeCtrl(6, 1),
      layers: { showPointNames: true, showGivens: true, showDimensions: true, showVectors: true, showGuides: true, showTrajectory: true, showGraph: false, showFormulas: true, showResults: true },
      params: makePreset('with_rest'),
      labelOffsets: {},
      color: (style && style.color) || '#38BDF8',
      width: Math.max(1.8, (style && style.width) || 2.0)
    };
  }

  function reset(obj) {
    obj.isRunning = false;
    obj.timeCtrl = TimeCtrl.createDefaultTimeCtrl(6, 1);
    Core.syncParamsInPlace(obj, validateParams, makePreset(obj.params && obj.params.preset ? obj.params.preset : 'with_rest'), true);
  }

  function step(obj, dt) { return TimeCtrl.stepTime(obj, dt); }

  function draw(ctx, obj, th) {
    const tc = TimeCtrl.validateTimeCtrl(obj.timeCtrl, 6);
    const frac = (obj.isRunning || tc.t > 0.001) ? tc.t / tc.tMax : 1;
    const sol = solveJourney(obj.params, frac);
    const w = Math.max(380, obj.w || 640), h = Math.max(250, obj.h || 390);
    const sc = Core.clamp(Math.min(w / 640, h / 390), 0.65, 1.8);
    const isKmh = sol.params.dispUnits === 'kmh';
    const uLen = isKmh ? 'km' : 'm';
    const uTime = isKmh ? 'h' : 's';
    const uSpd = isKmh ? 'km/h' : 'm/s';
    const fL = (v) => Core.fmt(Core.fromSI(v, uLen), 2);
    const fT = (v) => Core.fmt(Core.fromSI(v, uTime), 2);
    const fV = (v) => Core.fmt(Core.fromSI(v, uSpd), 2);

    Rnd.drawFrame(ctx, w, h, '🛣️ KIN02: TỐC ĐỘ TRUNG BÌNH NHIỀU CHẶNG', th, sc, isKmh ? 'Đơn vị: km, h, km/h' : 'Đơn vị: m, s, m/s');

    ctx.save();
    // 1. Visual journey diagram A - B - C - D along horizontal route
    const padX = 36 * sc, trackY = 128 * sc, trackW = w - padX * 2;
    const segColors = [th.actorA, '#F59E0B', th.actorC, '#A855F7', '#EC4899', '#14B8A6'];
    const totalVis = Math.max(1, sol.segments.reduce((acc, s) => acc + (s.isRest ? Math.max(sol.totalS * 0.16, 1) : Math.max(s.s, 1)), 0));
    let curPx = padX;
    let carPx = padX;

    sol.segments.forEach((sg, idx) => {
      const weight = sg.isRest ? Math.max(sol.totalS * 0.16, 1) : Math.max(sg.s, 1);
      const sw = (weight / totalVis) * trackW;
      const col = sg.isRest ? '#EF4444' : segColors[idx % segColors.length];

      // Segment bar
      ctx.strokeStyle = col;
      ctx.lineWidth = (sg.isRest ? 3.5 : 4.5) * sc;
      if (sg.isRest) ctx.setLineDash([5 * sc, 4 * sc]);
      ctx.beginPath(); ctx.moveTo(curPx, trackY); ctx.lineTo(curPx + sw, trackY); ctx.stroke();
      ctx.setLineDash([]);

      // Node dot
      ctx.beginPath(); ctx.arc(curPx, trackY, 5 * sc, 0, Math.PI * 2);
      ctx.fillStyle = th.disp; ctx.fill();
      ctx.fillStyle = th.primary;
      ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(String.fromCharCode(65 + idx), curPx, trackY + 9 * sc);

      // Segment info label above
      if (obj.layers && obj.layers.showGivens !== false) {
        const midX = curPx + sw * 0.5;
        ctx.fillStyle = col;
        ctx.font = `700 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(sg.label, midX, trackY - 38 * sc, sw - 4 * sc);
        ctx.fillStyle = th.muted;
        ctx.font = `600 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
        const info = sg.isRest
          ? `Nghỉ: ${fT(sg.t)} ${uTime}`
          : `${sg.dirSign < 0 ? '← ' : '→ '}s=${fL(sg.s)}${uLen}, v=${fV(sg.v)}${uSpd}`;
        ctx.fillText(info, midX, trackY - 24 * sc, sw + 10 * sc);
      }

      if (idx === sol.curSegIdx) {
        const segFrac = sg.t > 1e-9 ? Core.clamp((sol.tCur - sg.tStart) / sg.t, 0, 1) : 1;
        carPx = curPx + sw * segFrac;
      }
      curPx += sw;
    });
    // Final node dot
    ctx.beginPath(); ctx.arc(curPx, trackY, 5 * sc, 0, Math.PI * 2);
    ctx.fillStyle = th.disp; ctx.fill();
    ctx.fillStyle = th.primary;
    ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(String.fromCharCode(65 + sol.segments.length), curPx, trackY + 9 * sc);

    // Moving car
    const activeSeg = sol.segments[sol.curSegIdx] || {};
    Vehicle.drawCar(ctx, carPx, trackY - 3 * sc, { sc: sc * 0.68, fill: th.actorA, facing: activeSeg.dirSign || 1, distM: sol.totalS * frac });

    // 2. Compact table of segments
    const tblX = 18 * sc, tblY = 162 * sc, tblW = w - 36 * sc;
    const rowH = 22 * sc;
    ctx.fillStyle = th.isLight ? 'rgba(30,64,175,0.10)' : 'rgba(56,189,248,0.16)';
    ctx.fillRect(tblX, tblY, tblW, rowH);
    const cols = [0, 0.28, 0.50, 0.72, 0.90];
    const hdrs = ['Chặng', `s (${uLen})`, `v (${uSpd})`, `t (${uTime})`, 'Chiều'];
    ctx.fillStyle = th.primary; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    hdrs.forEach((hd, i) => ctx.fillText(hd, tblX + cols[i] * tblW + 6 * sc, tblY + rowH * 0.5));

    sol.segments.forEach((sg, idx) => {
      const ry = tblY + (idx + 1) * rowH;
      ctx.strokeStyle = th.guide; ctx.lineWidth = 0.8 * sc;
      ctx.strokeRect(tblX, ry, tblW, rowH);
      ctx.fillStyle = sg.isRest ? '#F87171' : th.primary;
      ctx.font = `600 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
      const cells = [sg.label, fL(sg.s), sg.isRest ? '0 (Nghỉ)' : fV(sg.v), fT(sg.t), sg.isRest ? '⏸' : (sg.dirSign > 0 ? '+' : '−')];
      cells.forEach((c, i) => ctx.fillText(c, tblX + cols[i] * tblW + 6 * sc, ry + rowH * 0.5));
    });

    // 3. Result Readout Card (hidden in 'construct' mode!)
    if (obj.layers && obj.layers.showResults !== false && obj.teachMode !== 'construct') {
      const cardY = Math.max(tblY + (sol.segments.length + 1) * rowH + 10 * sc, h - 82 * sc);
      const lines = !sol.valid
        ? [{ text: `⚠️ ${sol.errorMsg}`, color: '#EF4444', bold: true }]
        : [
            { text: `Tổng quãng đường S = ${fL(sol.totalS)} ${uLen}  ·  Tổng thời gian T = ${fT(sol.totalT)} ${uTime}  ·  Độ dịch chuyển d = ${fL(sol.totalD)} ${uLen}`, color: th.primary },
            { text: `Tốc độ TB: v_tb = S/T = ${fV(sol.avgSpeedSI)} ${uSpd}   |   Vận tốc TB: v = d/T = ${fV(sol.avgVelSI)} ${uSpd}`, color: th.disp, bold: true }
          ];
      Rnd.drawReadout(ctx, 18 * sc, Math.min(cardY, h - 76 * sc), w - 36 * sc, lines, th, sc);
    }

    ctx.restore();
  }

  function hitTestLocal(obj, lx, ly) {
    return Transform ? Transform.distToRect(lx, ly, 6, 6, (obj.w || 640) - 12, (obj.h || 390) - 12) : 0;
  }
  function getLocalHandles() { return []; }
  function dragLocalHandle() { return false; }

  function renderControls(container, obj, visibleIds, helpers, P) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const setP = (patch) => {
      helpers.commitUndo();
      Core.syncParamsInPlace(obj, validateParams, { ...patch });
      helpers.redraw(); helpers.rerenderPanel();
    };
    if (visibleIds.has('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn dạng bài mẫu (KIN02):', [
        { key: 'with_rest', label: '7. Có nghỉ 20 phút (60km/30 + 40km/60)' },
        { key: 'two_half_s', label: '2. Hai nửa quãng đường (30 & 60 km/h)' },
        { key: 'two_diff', label: '1. Hai đoạn đường khác nhau' },
        { key: 'three_parts_s', label: '3. Ba phần quãng đường bằng nhau' },
        { key: 'ratio_s', label: '4. Chia quãng đường theo tỉ lệ ¼ : ¾' },
        { key: 'two_half_t', label: '5. Hai nửa thời gian bằng nhau' },
        { key: 'three_parts_t', label: '6. Ba khoảng thời gian bằng nhau' },
        { key: 'round_trip', label: '8. Đi và về trên cùng đoạn đường' },
        { key: 'partial_return', label: '9. Đi rồi quay lại một phần' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        TimeCtrl.resetTime(obj);
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }
    if (visibleIds.has('unit_switch')) {
      container.appendChild(P.createSelectChips('Hệ đơn vị hiển thị:', [
        { key: 'kmh', label: 'km · h · km/h' }, { key: 'si', label: 'm · s · m/s' }
      ], p.dispUnits, (k) => setP({ dispUnits: k }), 2));
    }
    if (visibleIds.has('segments_edit')) {
      const uSpd = p.dispUnits === 'kmh' ? 'km/h' : 'm/s';
      const uLen = p.dispUnits === 'kmh' ? 'km' : 'm';
      p.segments.forEach((sg, idx) => {
        if (sg.isRest) {
          container.appendChild(P.createNumberField({
            label: `${sg.label} (phút)`, value: Core.roundDec(sg.t / 60, 1), min: 0, max: 300, step: 5, unit: 'ph',
            onCommit: helpers.commitUndo,
            onChange: (v) => {
              const next = obj.params.segments.map((s, j) => j === idx ? { ...s, t: v * 60 } : s);
              setP({ segments: next });
            }
          }));
        } else {
          container.appendChild(P.createNumberField({
            label: `v (${sg.label})`, value: Core.roundDec(Core.fromSI(sg.v, uSpd), 1), min: 1, max: 300, step: 5, unit: uSpd,
            onCommit: helpers.commitUndo,
            onChange: (v) => {
              const next = obj.params.segments.map((s, j) => j === idx ? { ...s, v: Core.toSI(v, uSpd) } : s);
              setP({ segments: next });
            }
          }));
        }
      });
    }
  }

  return {
    id: 'kin02_avg_speed',
    modelKey: 'kin02_avg_speed',
    shapeId: 'vl10_kin_02',
    title: '🛣️ KIN02: Tốc độ trung bình nhiều chặng',
    controlSchema: CONTROL_SCHEMA,
    makePreset,
    validateParams,
    solveJourney,
    createDefaultState,
    reset,
    step,
    draw,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    renderControls
  };
});
