/**
 * NKPdf Kinematics Model KIN03 — Thực hành Đo tốc độ chuyển động (Bài 6 — SGK VL10 KNTT)
 * 4 Practical Lab Modes:
 *   1. two_gates   (2 cổng quang điện kéo được trực tiếp trên máng — giải tích 100% độc lập FPS!)
 *   2. flag_gate   (1 cổng quang + tấm chắn sáng dài ℓ: phân biệt v_approx = ℓ/Δt vs v_instant tại tâm cổng!)
 *   3. ticker_tape (Băng giấy ghi dấu tần số f Hz: τ = 1/f, Δs_k, v_k, a = (Δs_{k+1} - Δs_k)/τ²)
 *   4. strobe_lab  (Ảnh hoạt nghiệm cách đều Δt + bảng đo (t, x, Δs, v))
 * Reuses Chapter I's NKMeasCompDigitalDisplay & C16 indirect error (δv = δs + δt)!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsMotion) || (typeof require === 'function' ? require('../motion_solver.js') : null),
    (root && root.NKKinematicsEvents) || (typeof require === 'function' ? require('../event_solver.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinCompVehicle) || (typeof require === 'function' ? require('../components/vehicle.js') : null),
    (root && root.NKKinCompApparatus) || (typeof require === 'function' ? require('../components/lab_apparatus.js') : null),
    (root && root.NKMeasCompDigitalDisplay) || (typeof require === 'function' ? require('../../measurement/components/digital_display.js') : null),
    (root && root.NKMeasurementModels && root.NKMeasurementModels.c16_error_calculator) || (typeof require === 'function' ? require('../../measurement/models/c16_error_calculator.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../../measurement/transform.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin03_speed_lab = api;
    root.NKKinematicsModels.vl10_kin_03 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Motion, Events, TimeCtrl, Rnd, Vehicle, App, Digital, C16, Transform) {
  'use strict';

  function makePreset(presetId) {
    const def = {
      preset: 'two_gates', trackLenM: 1.0,
      v0: 1.5, a: 0,
      gate1X: 0.2, gate2X: 0.8,
      flagGateX: 0.5, flagLenM: 0.04,
      freqHz: 50, numDots: 8,
      strobeDt: 0.1,
      instErrS: 0.001, instErrT: 0.001
    };
    const ov = {
      two_gates: { preset: 'two_gates', v0: 1.5, a: 0, gate1X: 0.2, gate2X: 0.8 },
      flag_gate: { preset: 'flag_gate', v0: 0.6, a: 1.2, flagGateX: 0.5, flagLenM: 0.05 },
      ticker_tape: { preset: 'ticker_tape', v0: 0.2, a: 2.0, freqHz: 50, numDots: 8 },
      strobe_lab: { preset: 'strobe_lab', v0: 0.4, a: 1.5, strobeDt: 0.1 }
    };
    return { ...def, ...(ov[presetId] || ov.two_gates) };
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '4 phương pháp Thực hành đo tốc độ (SGK Bài 6)', defaultBasic: true },
    { id: 'lab_params', label: 'Thông số thí nghiệm (v₀, a, cổng quang, tấm chắn, f)', defaultBasic: true }
  ];

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'two_gates');
    const p = { ...base, ...(raw || {}) };
    p.trackLenM = Core.clamp(Core.safeNum(p.trackLenM, 1.0), 0.5, 2.0);
    p.v0 = Core.clamp(Core.safeNum(p.v0, base.v0), 0.1, 4.0);
    p.a = Core.clamp(Core.safeNum(p.a, base.a), -1.5, 4.0);
    p.gate1X = Core.clamp(Core.safeNum(p.gate1X, 0.2), 0.05, p.trackLenM - 0.15);
    p.gate2X = Core.clamp(Core.safeNum(p.gate2X, 0.8), p.gate1X + 0.08, p.trackLenM - 0.05);
    p.flagGateX = Core.clamp(Core.safeNum(p.flagGateX, 0.5), 0.12, p.trackLenM - 0.12);
    p.flagLenM = Core.clamp(Core.safeNum(p.flagLenM, 0.04), 0.01, 0.15);
    p.freqHz = Core.clamp(Core.safeNum(p.freqHz, 50), 10, 100);
    p.numDots = Math.round(Core.clamp(Core.safeNum(p.numDots, 8), 4, 12));
    p.strobeDt = Core.clamp(Core.safeNum(p.strobeDt, 0.1), 0.05, 0.3);
    p.instErrS = Core.clamp(Core.safeNum(p.instErrS, 0.001), 0.0001, 0.01);
    p.instErrT = Core.clamp(Core.safeNum(p.instErrT, 0.001), 0.0001, 0.01);
    return p;
  }

  /** Analytical 2-photogate crossing solver (100% FPS independent!) */
  function solveTwoGates({ gate1X, gate2X, x0 = 0, v0 = 1.5, a = 0, instErrS = 0.001, instErrT = 0.001 }) {
    const comp = Motion.compileActor({
      id: 'cart', x0, v0, tStart: 0, zeroVelPolicy: 'stop',
      stages: [{ mode: Math.abs(a) > 1e-9 ? 'const_accel' : 'uniform', duration: 20, v0, a, zeroVelPolicy: 'stop' }]
    }, 20);
    const c1 = Events.findPositionCrossings(comp, gate1X, 20);
    const c2 = Events.findPositionCrossings(comp, gate2X, 20);
    const t1 = c1.length ? c1[0].t : null;
    const t2 = c2.length ? c2[0].t : null;
    const ds = Math.abs(gate2X - gate1X);
    const dt = (t1 !== null && t2 !== null && t2 > t1) ? (t2 - t1) : null;
    const vAvg = dt ? ds / dt : null;
    const tMid = dt ? 0.5 * (t1 + t2) : null;
    const vInstantMid = tMid !== null ? Motion.evaluateActor(comp, tMid).v : null;
    let err = null;
    if (C16 && vAvg !== null && dt > 0) {
      err = C16.computeIndirectError({
        mode: 'indirect', indirectFormula: 'quotient',
        bSym: 's', bMean: ds, bErr: instErrS,
        cSym: 't', cMean: dt, cErr: instErrT,
        outSym: 'v', outUnit: 'm/s'
      });
    }
    return { comp, t1, t2, ds, dt, vAvg, vInstantMid, err };
  }

  /** Analytical 1-photogate + light-flag crossing solver */
  function solveFlagGate({ gateX, flagLenM, x0 = 0, v0 = 0.6, a = 1.2 }) {
    const comp = Motion.compileActor({
      id: 'cart', x0, v0, tStart: 0, zeroVelPolicy: 'stop',
      stages: [{ mode: Math.abs(a) > 1e-9 ? 'const_accel' : 'uniform', duration: 20, v0, a, zeroVelPolicy: 'stop' }]
    }, 20);
    const cEnter = Events.findPositionCrossings(comp, gateX - flagLenM * 0.5, 20);
    const cCenter = Events.findPositionCrossings(comp, gateX, 20);
    const cExit = Events.findPositionCrossings(comp, gateX + flagLenM * 0.5, 20);
    const tEnter = cEnter.length ? cEnter[0].t : null;
    const tCenter = cCenter.length ? cCenter[0].t : null;
    const tExit = cExit.length ? cExit[0].t : null;
    const dtBlock = (tEnter !== null && tExit !== null && tExit > tEnter) ? (tExit - tEnter) : null;
    const vApprox = dtBlock ? flagLenM / dtBlock : null;
    const vInstantAtCenter = tCenter !== null ? Motion.evaluateActor(comp, tCenter).v : null;
    const biasPct = (vApprox !== null && vInstantAtCenter && Math.abs(vInstantAtCenter) > 1e-9)
      ? Math.abs(vApprox - vInstantAtCenter) / Math.abs(vInstantAtCenter) * 100
      : 0;
    return { comp, tEnter, tCenter, tExit, dtBlock, vApprox, vInstantAtCenter, biasPct };
  }

  /** Analytical Ticker Tape solver: τ = 1/f, Δs_k, v_k, a_k = (Δs_{k+1} - Δs_k)/τ² */
  function solveTickerTape({ freqHz = 50, v0 = 0.2, a = 2.0, numDots = 8 }) {
    const tau = 1 / Math.max(1, freqHz);
    const dotsX = [];
    for (let k = 0; k < numDots; k++) {
      const tk = k * tau;
      dotsX.push(v0 * tk + 0.5 * a * tk * tk);
    }
    const ds = [], vk = [], ak = [];
    for (let k = 0; k < dotsX.length - 1; k++) {
      const d = dotsX[k + 1] - dotsX[k];
      ds.push(d);
      vk.push(d / tau);
    }
    for (let k = 0; k < ds.length - 1; k++) {
      ak.push((ds[k + 1] - ds[k]) / (tau * tau));
    }
    return { tau, freqHz, dotsX, ds, vk, ak, aMeasured: ak.length ? ak.reduce((s, v) => s + v, 0) / ak.length : 0 };
  }

  function solveKin03(objOrParams, tEval) {
    const p = validateParams(objOrParams && objOrParams.params ? objOrParams.params : objOrParams);
    const two = solveTwoGates({ gate1X: p.gate1X, gate2X: p.gate2X, v0: p.v0, a: p.a, instErrS: p.instErrS, instErrT: p.instErrT });
    const flag = solveFlagGate({ gateX: p.flagGateX, flagLenM: p.flagLenM, v0: p.v0, a: p.a });
    const tape = solveTickerTape({ freqHz: p.freqHz, v0: p.v0, a: p.a, numDots: p.numDots });
    const cEnd = Events.findPositionCrossings(two.comp, p.trackLenM, 20);
    const tMax = Math.max(0.4, cEnd.length ? cEnd[0].t : 1.5);
    const t = Core.clamp(tEval != null ? tEval : ((objOrParams && objOrParams.time) || 0), 0, tMax);
    const state = Motion.evaluateActor(two.comp, t);
    return { p, t, tMax, state, two, flag, tape };
  }

  function getEvents(obj) {
    const sol = solveKin03(obj, 0);
    const out = [];
    if (sol.p.preset === 'two_gates') {
      if (sol.two.t1 != null) out.push({ t: sol.two.t1, label: `Qua Cổng 1 (${Core.fmt(sol.two.t1, 3)} s)` });
      if (sol.two.t2 != null) out.push({ t: sol.two.t2, label: `Qua Cổng 2 (${Core.fmt(sol.two.t2, 3)} s)` });
    } else if (sol.p.preset === 'flag_gate' && sol.flag.tExit != null) {
      out.push({ t: sol.flag.tExit, label: `Chắn xong cổng (${Core.fmt(sol.flag.dtBlock, 4)} s)` });
    }
    return out;
  }

  function createDefaultState(cx, cy, style) {
    const w = 660, h = 400;
    const p = validateParams({ preset: 'two_gates' });
    const sol = solveKin03({ params: p }, 0);
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin03_speed_lab',
      shapeId: 'vl10_kin_03',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 460, minH: 300, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: sol.tMax, isRunning: false, playSpeed: 0.5, pauseAtEvents: true,
      colorScheme: (style && style.colorScheme) || 'auto',
      layers: { showAxis: true, showPath: true, showVectors: true, showGraph: false, showStrobe: true, showTable: true, showFormula: true, showEvents: true, showResults: true },
      params: p
    };
  }

  function step(obj, dt) {
    const sol = solveKin03(obj, obj.time || 0);
    obj.tMax = sol.tMax;
    return TimeCtrl.stepObject(obj, dt, getEvents(obj)).stillRunning;
  }

  function draw(ctx, obj, th) {
    const sol = solveKin03(obj, obj.time || 0);
    const { p, t, state, two, flag, tape } = sol;
    obj.tMax = sol.tMax;
    const w = obj.w || 660, h = obj.h || 400;
    const sc = Core.clamp(Math.min(w / 660, h / 400), 0.72, 1.55);
    const hideAns = obj.teachMode === 'construct' || (obj.layers && obj.layers.showResults === false);
    const pad = 18 * sc;

    Rnd.drawFrame(ctx, w, h, 'KIN03 · THỰC HÀNH ĐO TỐC ĐỘ (BÀI 6 — SGK VL10)', th, sc, `t = ${Core.fmt(t, 3)} s`);

    const trackY = 178 * sc;
    const x0Px = pad + 24 * sc, x1Px = w - pad - 44 * sc;
    const axMap = Rnd.drawAxis1D(ctx, x0Px, x1Px, trackY, 0, p.trackLenM, { sc, theme: th, axisLabel: 'x (m)', unit: 'm' });
    obj._gateMap = { x0Px, x1Px, trackY, trackLenM: p.trackLenM };

    // Digital timer screen top-right (reuses Chapter I NKMeasCompDigitalDisplay!)
    let timerText = '0.000';
    let timerBadge = ['MODE A↔B'];
    if (p.preset === 'two_gates') {
      if (two.t1 != null && t >= two.t1) {
        const dtLive = two.t2 != null && t >= two.t2 ? two.dt : (t - two.t1);
        timerText = hideAns ? '?.???' : dtLive.toFixed(3);
      }
    } else if (p.preset === 'flag_gate') {
      timerBadge = ['MODE A (TẤM CHẮN)'];
      if (flag.tEnter != null && t >= flag.tEnter) {
        const dtLive = flag.tExit != null && t >= flag.tExit ? flag.dtBlock : (t - flag.tEnter);
        timerText = hideAns ? '?.????' : dtLive.toFixed(4);
      }
    } else if (p.preset === 'ticker_tape') {
      timerBadge = [`f = ${p.freqHz} Hz`, `τ = ${(tape.tau * 1000).toFixed(0)} ms`];
      timerText = tape.aMeasured.toFixed(2);
    } else {
      timerBadge = [`Δt = ${p.strobeDt} s`];
      timerText = t.toFixed(2);
    }

    if (Digital && Digital.drawDigitalDisplay) {
      Digital.drawDigitalDisplay(ctx, {
        x: w - 210 * sc, y: 46 * sc, w: 192 * sc, h: 58 * sc, sc,
        mode: 'led', valueText: timerText,
        unitText: p.preset === 'ticker_tape' ? 'm/s²' : 's',
        badges: timerBadge, theme: th
      });
    }

    const lines = [];
    if (p.preset === 'two_gates') {
      const g1Px = axMap.valToPx(p.gate1X), g2Px = axMap.valToPx(p.gate2X);
      const act1 = two.t1 != null && t >= two.t1;
      const act2 = two.t2 != null && t >= two.t2;
      App.drawPhotogate(ctx, g1Px, trackY, sc, act1, `Cổng 1 (${Core.fmt(p.gate1X, 2)}m)`);
      App.drawPhotogate(ctx, g2Px, trackY, sc, act2, `Cổng 2 (${Core.fmt(p.gate2X, 2)}m)`);
      // Distance bar between gates
      ctx.save();
      ctx.strokeStyle = th.disp; ctx.lineWidth = 2 * sc;
      ctx.beginPath(); ctx.moveTo(g1Px, trackY + 26 * sc); ctx.lineTo(g2Px, trackY + 26 * sc); ctx.stroke();
      ctx.fillStyle = th.disp; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(`Δs = ${Core.fmt(two.ds, 3)} m (kéo Cổng 1 / 2 trực tiếp)`, (g1Px + g2Px) * 0.5, trackY + 38 * sc);
      ctx.restore();
      Vehicle.drawCar(ctx, axMap.valToPx(state.x), trackY - 2 * sc, { sc: sc * 0.85, fill: th.actorA, distM: state.s });

      if (hideAns) {
        lines.push(`Δs = ${Core.fmt(two.ds, 3)} m | Chạy mô phỏng để chốt Δt trên đồng hồ hiện số (Đáp số đang ẩn).`);
      } else if (two.vAvg != null) {
        const errTxt = two.err && two.err.valid ? ` ± ${Core.fmt(two.err.absErr, 3)} m/s (δv=${Core.fmt(two.err.relErrPct, 2)}%)` : '';
        lines.push(`Cắt Cổng 1: t₁=${Core.fmt(two.t1, 4)} s | Cắt Cổng 2: t₂=${Core.fmt(two.t2, 4)} s ⇒ Δt = ${Core.fmt(two.dt, 4)} s`);
        lines.push(`Tốc độ trung bình: v_tb = Δs / Δt = ${Core.fmt(two.vAvg, 3)}${errTxt}`);
      }
    } else if (p.preset === 'flag_gate') {
      const gx = axMap.valToPx(p.flagGateX);
      const act = flag.tEnter != null && t >= flag.tEnter && (flag.tExit == null || t <= flag.tExit);
      App.drawPhotogate(ctx, gx, trackY, sc, act, `Cổng A (${Core.fmt(p.flagGateX, 2)}m)`);
      const carPx = axMap.valToPx(state.x);
      Vehicle.drawCar(ctx, carPx, trackY - 2 * sc, { sc: sc * 0.85, fill: th.actorA, distM: state.s });
      // Light flag mounted on top of car roof
      const flagPxW = Math.max(8 * sc, (p.flagLenM / p.trackLenM) * (x1Px - x0Px));
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(carPx - flagPxW * 0.5, trackY - 34 * sc, flagPxW, 14 * sc);
      if (hideAns) {
        lines.push(`Tấm chắn sáng ℓ = ${Core.fmt(p.flagLenM * 100, 1)} cm | Cổng A tại x = ${Core.fmt(p.flagGateX, 2)} m (Đáp số đang ẩn).`);
      } else if (flag.vApprox != null) {
        lines.push(`Thời gian chắn cổng: Δt = ${Core.fmt(flag.dtBlock, 4)} s ⇒ v_đo = ℓ/Δt = ${Core.fmt(flag.vApprox, 4)} m/s`);
        lines.push(`v_tức thời tại tâm cổng = ${Core.fmt(flag.vInstantAtCenter, 4)} m/s | Sai lệch phương pháp = ${Core.fmt(flag.biasPct, 3)}% (ℓ càng nhỏ càng sát!)`);
      }
    } else if (p.preset === 'ticker_tape') {
      // Draw crisp paper ticker tape with black dots!
      const tapeY = trackY - 24 * sc, tapeH = 26 * sc;
      ctx.save();
      ctx.fillStyle = '#FEF3C7'; ctx.strokeStyle = '#92400E'; ctx.lineWidth = 1.4 * sc;
      ctx.fillRect(x0Px, tapeY, x1Px - x0Px, tapeH);
      ctx.strokeRect(x0Px, tapeY, x1Px - x0Px, tapeH);
      const maxDotX = Math.max(0.05, tape.dotsX[tape.dotsX.length - 1]);
      tape.dotsX.forEach((dx, k) => {
        const px = x0Px + 14 * sc + (dx / maxDotX) * (x1Px - x0Px - 28 * sc);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath(); ctx.arc(px, tapeY + tapeH * 0.5, 3.2 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = th.primary; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(`M${k}`, px, tapeY - 6 * sc);
      });
      ctx.restore();
      if (hideAns) {
        lines.push(`Băng giấy cần rung f = ${p.freqHz} Hz (τ = ${Core.fmt(tape.tau, 3)} s) — Đáp số đang ẩn.`);
      } else {
        const dsMm = tape.ds.slice(0, 5).map((d) => (d * 1000).toFixed(1)).join(' · ');
        lines.push(`τ = 1/f = ${Core.fmt(tape.tau, 3)} s | Các đoạn liên tiếp Δs (mm): ${dsMm}…`);
        lines.push(`Hiệu Δs_{k+1} − Δs_k = a·τ² = ${Core.fmt((tape.ds[1] - tape.ds[0]) * 1000, 3)} mm ⇒ Gia tốc đo a = ${Core.fmt(tape.aMeasured, 3)} m/s²`);
      }
    } else {
      // Strobe lab
      for (let k = 0; k * p.strobeDt <= sol.tMax + 1e-6; k++) {
        const tk = k * p.strobeDt;
        const st = Motion.evaluateActor(two.comp, tk);
        const px = axMap.valToPx(st.x);
        ctx.fillStyle = tk <= t + 1e-6 ? th.actorA : th.muted;
        ctx.beginPath(); ctx.arc(px, trackY - 10 * sc, 5 * sc, 0, Math.PI * 2); ctx.fill();
      }
      Vehicle.drawCar(ctx, axMap.valToPx(state.x), trackY - 2 * sc, { sc: sc * 0.82, fill: th.actorB, distM: state.s });
      lines.push(hideAns
        ? `Ảnh hoạt nghiệm chu kỳ chớp Δt = ${p.strobeDt} s (Đáp số đang ẩn).`
        : `Tại t = ${Core.fmt(t, 2)} s: x = ${Core.fmt(state.x, 3)} m | v = ${Core.fmt(state.v, 2)} m/s | a = ${Core.fmt(p.a, 2)} m/s²`);
    }

    Rnd.drawReadout(ctx, pad, h - 78 * sc, w - pad * 2, lines, th, sc);
  }

  function hitTestControl(obj, wx, wy) {
    const p = validateParams(obj.params);
    if (!obj._gateMap || !Transform) return null;
    const local = Transform.worldToLocal(obj, wx, wy);
    const { x0Px, x1Px, trackY, trackLenM } = obj._gateMap;
    const toPx = (xm) => x0Px + (xm / trackLenM) * (x1Px - x0Px);
    if (p.preset === 'two_gates') {
      if (Math.hypot(local.x - toPx(p.gate1X), local.y - (trackY - 18)) <= 20) return { kind: 'kin_handle', id: 'g1' };
      if (Math.hypot(local.x - toPx(p.gate2X), local.y - (trackY - 18)) <= 20) return { kind: 'kin_handle', id: 'g2' };
    } else if (p.preset === 'flag_gate') {
      if (Math.hypot(local.x - toPx(p.flagGateX), local.y - (trackY - 18)) <= 20) return { kind: 'kin_handle', id: 'fg' };
    }
    return null;
  }

  function dragControl(obj, handle, wx, wy) {
    if (!handle || !obj._gateMap || !Transform) return false;
    const p = validateParams(obj.params);
    const local = Transform.worldToLocal(obj, wx, wy);
    const { x0Px, x1Px, trackLenM } = obj._gateMap;
    const val = Math.round(Core.clamp(((local.x - x0Px) / Math.max(1, x1Px - x0Px)) * trackLenM, 0.05, trackLenM - 0.05) * 100) / 100;
    if (handle.id === 'g1') {
      Core.syncParamsInPlace(obj, validateParams, { gate1X: Math.min(val, p.gate2X - 0.1) });
      return true;
    }
    if (handle.id === 'g2') {
      Core.syncParamsInPlace(obj, validateParams, { gate2X: Math.max(val, p.gate1X + 0.1) });
      return true;
    }
    if (handle.id === 'fg') {
      Core.syncParamsInPlace(obj, validateParams, { flagGateX: val });
      return true;
    }
    return false;
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Phương pháp thí nghiệm (4 dạng):', [
        { key: 'two_gates', label: '1. Hai cổng quang điện (đo v_tb = Δs/Δt)' },
        { key: 'flag_gate', label: '2. Một cổng quang + tấm chắn sáng ℓ' },
        { key: 'ticker_tape', label: '3. Băng giấy cần rung ghi dấu (f Hz)' },
        { key: 'strobe_lab', label: '4. Ảnh hoạt nghiệm & bảng tọa độ' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0; obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (isVisible('lab_params')) {
      container.appendChild(P.createTouchSlider({
        label: 'Vận tốc đầu xe v₀', value: p.v0, min: 0.2, max: 3.0, step: 0.1, unit: 'm/s',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { v0: v }); obj.time = 0; helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: 'Gia tốc xe a', value: p.a, min: 0, max: 3.0, step: 0.2, unit: 'm/s²',
        onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { a: v }); obj.time = 0; helpers.redraw(); }
      }));
      if (p.preset === 'flag_gate') {
        container.appendChild(P.createTouchSlider({
          label: 'Chiều dài tấm chắn sáng ℓ', value: Math.round(p.flagLenM * 100), min: 1, max: 12, step: 1, unit: 'cm',
          onChange: (v, c) => { if (c) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { flagLenM: v / 100 }); helpers.redraw(); }
        }));
      }
      if (p.preset === 'ticker_tape') {
        container.appendChild(P.createSelectChips('⚡ Tần số cần rung f:', [
          { key: '25', label: '25 Hz' }, { key: '50', label: '50 Hz' }, { key: '100', label: '100 Hz' }
        ], String(p.freqHz), (fv) => {
          helpers.commitUndo();
          Core.syncParamsInPlace(obj, validateParams, { freqHz: parseFloat(fv) });
          helpers.redraw(); helpers.rerenderPanel();
        }, 3));
      }
    }
  }

  return {
    id: 'kin03_speed_lab',
    shapeId: 'vl10_kin_03',
    title: '⏱️ Thực hành Đo tốc độ (KIN03)',
    minW: 460, minH: 300, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, solveTwoGates, solveFlagGate, solveTickerTape, solveKin03, getEvents,
    createDefaultState, step, draw, hitTestControl, dragControl, renderControls
  };
});
