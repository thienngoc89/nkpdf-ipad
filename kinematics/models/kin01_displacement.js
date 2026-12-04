/**
 * NKPdf Kinematics Model KIN01 — Độ dịch chuyển và Quãng đường (Bài 4 — SGK VL10 KNTT)
 * 5 forms:
 *  1. linear      : Chuyển động thẳng A -> B (đổi gốc O, đổi chiều dương)
 *  2. reverse_1d  : Chuyển động thẳng có đổi chiều A -> B -> C (kéo điểm, nhiều điểm đổi chiều)
 *  3. polyline    : Chuyển động gấp khúc 2D (vuông góc, hợp góc, tam giác, chữ nhật, khép kín)
 *  4. circle      : Chuyển động trên đường tròn (1/4, 1/2, 3/4, 1, nhiều vòng, góc bất kỳ)
 *  5. compass     : Bản đồ 8 hướng la bàn (Bắc, Nam, Đông, Tây, ĐB, TB, ĐN, TN — TK-01: 300m Bắc + 400m Đông)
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
    root.NKKinematicsModels.kin01_displacement = api;
    root.NKKinematicsModels.vl10_kin_01 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, TimeCtrl, Rnd, Vehicle, Transform) {
  'use strict';

  const DIR8_VEC = {
    N:  { dx: 0,  dy: 1,  label: 'Bắc' },
    NE: { dx: Math.SQRT1_2, dy: Math.SQRT1_2, label: 'Đông Bắc' },
    E:  { dx: 1,  dy: 0,  label: 'Đông' },
    SE: { dx: Math.SQRT1_2, dy: -Math.SQRT1_2, label: 'Đông Nam' },
    S:  { dx: 0,  dy: -1, label: 'Nam' },
    SW: { dx: -Math.SQRT1_2, dy: -Math.SQRT1_2, label: 'Tây Nam' },
    W:  { dx: -1, dy: 0,  label: 'Tây' },
    NW: { dx: -Math.SQRT1_2, dy: Math.SQRT1_2, label: 'Tây Bắc' }
  };

  function makePreset(form) {
    if (form === 'linear') {
      return {
        form: 'linear', axisSign: 1, originX: 0,
        waypoints: [{ label: 'A', x: 2, y: 0 }, { label: 'B', x: 10, y: 0 }],
        circle: { R: 50, thetaDeg: 180, startDeg: 0, ccw: true },
        compassSteps: [{ dir: 'N', dist: 300 }, { dir: 'E', dist: 400 }]
      };
    }
    if (form === 'reverse_1d') {
      return {
        form: 'reverse_1d', axisSign: 1, originX: 0,
        waypoints: [{ label: 'A', x: 0, y: 0 }, { label: 'B', x: 10, y: 0 }, { label: 'C', x: 4, y: 0 }],
        circle: { R: 50, thetaDeg: 180, startDeg: 0, ccw: true },
        compassSteps: [{ dir: 'N', dist: 300 }, { dir: 'E', dist: 400 }]
      };
    }
    if (form === 'polyline') {
      return {
        form: 'polyline', axisSign: 1, originX: 0,
        waypoints: [{ label: 'A', x: 0, y: 0 }, { label: 'B', x: 0, y: 300 }, { label: 'C', x: 400, y: 300 }],
        circle: { R: 50, thetaDeg: 180, startDeg: 0, ccw: true },
        compassSteps: [{ dir: 'N', dist: 300 }, { dir: 'E', dist: 400 }]
      };
    }
    if (form === 'circle') {
      return {
        form: 'circle', axisSign: 1, originX: 0,
        waypoints: [{ label: 'A', x: 0, y: 0 }, { label: 'B', x: 10, y: 0 }],
        circle: { R: 50, thetaDeg: 180, startDeg: 0, ccw: true },
        compassSteps: [{ dir: 'N', dist: 300 }, { dir: 'E', dist: 400 }]
      };
    }
    // compass default (TK-01!)
    return {
      form: 'compass', axisSign: 1, originX: 0,
      waypoints: [{ label: 'A', x: 0, y: 0 }, { label: 'B', x: 0, y: 300 }, { label: 'C', x: 400, y: 300 }],
      circle: { R: 50, thetaDeg: 180, startDeg: 0, ccw: true },
      compassSteps: [{ dir: 'N', dist: 300 }, { dir: 'E', dist: 400 }]
    };
  }

  const CONTROL_SCHEMA = [
    { id: 'form_picker', label: 'Chọn 5 dạng (Thẳng · Đổi chiều · Gấp khúc · Đường tròn · Bản đồ)', defaultBasic: true },
    { id: 'params_ctrl', label: 'Chỉnh thông số tọa độ / Bán kính R / Góc quét θ / Chặng la bàn', defaultBasic: true },
    { id: 'axis_ctrl', label: 'Đổi chiều dương & Gốc tọa độ O', defaultBasic: false }
  ];

  function validateParams(raw) {
    const f = raw && ['linear', 'reverse_1d', 'polyline', 'circle', 'compass'].includes(raw.form) ? raw.form : 'compass';
    const base = makePreset(f);
    const p = { ...base, ...(raw || {}), form: f };
    p.axisSign = p.axisSign === -1 ? -1 : 1;
    p.originX = Core.safeNum(p.originX, 0);
    if (!Array.isArray(p.waypoints) || p.waypoints.length < 2) p.waypoints = base.waypoints;
    p.waypoints = p.waypoints.slice(0, 8).map((pt, i) => ({
      label: String(pt.label || String.fromCharCode(65 + i)).slice(0, 4),
      x: Core.safeNum(pt.x, i * 5),
      y: (f === 'linear' || f === 'reverse_1d') ? 0 : Core.safeNum(pt.y, 0)
    }));
    const c = p.circle || base.circle;
    p.circle = {
      R: Core.clamp(Core.safeNum(c.R, 50), 1, 10000),
      thetaDeg: Core.clamp(Core.safeNum(c.thetaDeg, 180), -3600, 3600),
      startDeg: Core.safeNum(c.startDeg, 0),
      ccw: c.ccw !== false
    };
    if (!Array.isArray(p.compassSteps) || p.compassSteps.length < 1) p.compassSteps = base.compassSteps;
    p.compassSteps = p.compassSteps.slice(0, 6).map((st) => ({
      dir: DIR8_VEC[st.dir] ? st.dir : 'N',
      dist: Core.clamp(Core.safeNum(st.dist, 100), 0, 100000)
    }));
    return p;
  }

  /**
   * Pure analytical Kinematics solver for KIN01 (exact SI math for all 5 forms!).
   */
  function solveKin01(rawParams, progressFrac = 1) {
    const p = validateParams(rawParams);
    const u = Core.clamp(Core.safeNum(progressFrac, 1), 0, 1);

    if (p.form === 'circle') {
      const R = p.circle.R;
      const sign = p.circle.ccw ? 1 : -1;
      const thetaTotRad = sign * Core.degToRad(Math.abs(p.circle.thetaDeg));
      const startRad = Core.degToRad(p.circle.startDeg);
      const curTheta = thetaTotRad * u;
      const p0 = { x: R * Math.cos(startRad), y: R * Math.sin(startRad), label: 'A' };
      const pEnd = { x: R * Math.cos(startRad + thetaTotRad), y: R * Math.sin(startRad + thetaTotRad), label: 'B' };
      const pCur = { x: R * Math.cos(startRad + curTheta), y: R * Math.sin(startRad + curTheta) };
      const sTotal = R * Math.abs(thetaTotRad);
      const dVec = { dx: pEnd.x - p0.x, dy: pEnd.y - p0.y };
      const dMagFormula = 2 * R * Math.abs(Math.sin(thetaTotRad * 0.5));
      const dMag = Math.hypot(dVec.dx, dVec.dy);
      return {
        params: p, points: [p0, pEnd], currentPos: pCur,
        segLengths: [sTotal], totalDistance: sTotal,
        dispVec: dVec, dispMag: dMag, dispSigned: dMag,
        dMagFormula, angleDeg: Core.radToDeg(Math.atan2(dVec.dy, dVec.dx)),
        thetaTotRad, startRad, curTheta
      };
    }

    // Build point chain for linear, reverse_1d, polyline, or compass
    let pts = [];
    if (p.form === 'compass') {
      let cx = 0, cy = 0;
      pts.push({ label: 'A', x: 0, y: 0 });
      p.compassSteps.forEach((st, idx) => {
        const v = DIR8_VEC[st.dir] || DIR8_VEC.N;
        cx += v.dx * st.dist;
        cy += v.dy * st.dist;
        pts.push({ label: String.fromCharCode(66 + idx), x: cx, y: cy, dirLabel: v.label, stepDist: st.dist });
      });
    } else {
      pts = p.waypoints.map((w) => ({ ...w }));
    }

    const segLengths = [];
    let totalDistance = 0;
    for (let i = 1; i < pts.length; i++) {
      const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      segLengths.push(len);
      totalDistance += len;
    }

    const p0 = pts[0];
    const pLast = pts[pts.length - 1];
    const dispVec = { dx: pLast.x - p0.x, dy: pLast.y - p0.y };
    const dispMag = Math.hypot(dispVec.dx, dispVec.dy);
    const dispSigned = (p.form === 'linear' || p.form === 'reverse_1d')
      ? p.axisSign * (pLast.x - p0.x)
      : dispMag;

    // Position along path at progress u ∈ [0, 1]
    const targetS = totalDistance * u;
    let acc = 0, currentPos = { x: p0.x, y: p0.y };
    for (let i = 1; i < pts.length; i++) {
      const len = segLengths[i - 1];
      if (acc + len >= targetS - 1e-9 || i === pts.length - 1) {
        const f = len > 1e-9 ? Core.clamp((targetS - acc) / len, 0, 1) : 1;
        currentPos = {
          x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f,
          y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f
        };
        break;
      }
      acc += len;
    }

    return {
      params: p,
      points: pts,
      currentPos,
      segLengths,
      totalDistance,
      dispVec,
      dispMag,
      dispSigned,
      angleDeg: Core.radToDeg(Math.atan2(dispVec.dy, dispVec.dx))
    };
  }

  function createDefaultState(cx, cy, style) {
    const w = 620, h = 410;
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      isRunning: false,
      schemaVersion: 1,
      modelKey: 'kin01_displacement',
      shapeId: 'vl10_kin_01',
      x: cx - w * 0.5, y: cy - h * 0.5, w, h,
      angle: 0, allowRotate: false, minW: 360, minH: 260,
      teachMode: 'explain',
      colorScheme: 'auto',
      unitSystem: Core.defaultUnitSystem('si'),
      timeCtrl: TimeCtrl.createDefaultTimeCtrl(5, 1),
      layers: { showPointNames: true, showGivens: true, showDimensions: true, showVectors: true, showGuides: true, showTrajectory: true, showGraph: false, showFormulas: true, showResults: true },
      params: makePreset('compass'),
      labelOffsets: {},
      color: (style && style.color) || '#38BDF8',
      width: Math.max(1.8, (style && style.width) || 2.0)
    };
  }

  function reset(obj) {
    obj.isRunning = false;
    obj.timeCtrl = TimeCtrl.createDefaultTimeCtrl(5, 1);
    Core.syncParamsInPlace(obj, validateParams, makePreset(obj.params && obj.params.form ? obj.params.form : 'compass'), true);
  }

  function step(obj, dt) {
    return TimeCtrl.stepTime(obj, dt);
  }

  function getSceneTransform(obj, sol) {
    const w = Math.max(360, obj.w || 620);
    const h = Math.max(260, obj.h || 410);
    const sc = Core.clamp(Math.min(w / 620, h / 410), 0.65, 1.8);
    const padX = 48 * sc, topY = 46 * sc, botY = h - 92 * sc;
    const areaW = w - padX * 2, areaH = Math.max(80, botY - topY);

    if (sol.params.form === 'linear' || sol.params.form === 'reverse_1d') {
      const xs = sol.points.map((pt) => pt.x).concat([sol.params.originX]);
      const minX = Math.min(...xs) - 2;
      const maxX = Math.max(...xs) + 2;
      const axisY = topY + areaH * 0.56;
      const span = Math.max(4, maxX - minX);
      const mapX = (xVal) => {
        const u = (xVal - minX) / span;
        return sol.params.axisSign === 1 ? padX + u * areaW : padX + areaW - u * areaW;
      };
      const invX = (px) => {
        const u = sol.params.axisSign === 1 ? (px - padX) / areaW : (padX + areaW - px) / areaW;
        return minX + u * span;
      };
      return { w, h, sc, padX, topY, botY, areaW, areaH, minX, maxX, axisY, toPx: (x, y) => ({ x: mapX(x), y: axisY - y }), fromPx: (px) => ({ x: invX(px), y: 0 }) };
    }

    if (sol.params.form === 'circle') {
      const cx = padX + areaW * 0.5;
      const cy = topY + areaH * 0.52;
      const rPx = Math.min(areaW, areaH) * 0.40;
      const scale = rPx / Math.max(1e-6, sol.params.circle.R);
      return { w, h, sc, padX, topY, botY, areaW, areaH, cx, cy, rPx, scale, toPx: (x, y) => ({ x: cx + x * scale, y: cy - y * scale }), fromPx: (px, py) => ({ x: (px - cx) / scale, y: (cy - py) / scale }) };
    }

    // 2D polyline / compass auto-fit keeping equal aspect ratio!
    const xs = sol.points.map((pt) => pt.x);
    const ys = sol.points.map((pt) => pt.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const spanX = Math.max(10, maxX - minX);
    const spanY = Math.max(10, maxY - minY);
    const scale = Math.min((areaW * 0.78) / spanX, (areaH * 0.76) / spanY);
    const midX = 0.5 * (minX + maxX), midY = 0.5 * (minY + maxY);
    const cx = padX + areaW * 0.46, cy = topY + areaH * 0.52;
    return {
      w, h, sc, padX, topY, botY, areaW, areaH, scale, cx, cy,
      toPx: (x, y) => ({ x: cx + (x - midX) * scale, y: cy - (y - midY) * scale }),
      fromPx: (px, py) => ({ x: midX + (px - cx) / scale, y: midY + (cy - py) / scale })
    };
  }

  function draw(ctx, obj, th) {
    const tc = TimeCtrl.validateTimeCtrl(obj.timeCtrl, 5);
    const progress = obj.isRunning || tc.t > 0.001 ? tc.t / tc.tMax : 1;
    const sol = solveKin01(obj.params, progress);
    const S = getSceneTransform(obj, sol);
    const layers = obj.layers || {};
    const p = sol.params;
    const formTitle = {
      linear: 'CHUYỂN ĐỘNG THẲNG',
      reverse_1d: 'CHUYỂN ĐỘNG THẲNG CÓ ĐỔI CHIỀU',
      polyline: 'CHUYỂN ĐỘNG GẤP KHÚC 2D',
      circle: 'CHUYỂN ĐỘNG TRÊN ĐƯỜNG TRÒN',
      compass: 'BẢN ĐỒ PHƯƠNG HƯỚNG (ĐÔNG–TÂY–NAM–BẮC)'
    }[p.form];

    Rnd.drawFrame(ctx, S.w, S.h, `🧭 KIN01: ĐỘ DỊCH CHUYỂN & QUÃNG ĐƯỜNG — ${formTitle}`, th, S.sc);

    ctx.save();
    if (p.form === 'linear' || p.form === 'reverse_1d') {
      Rnd.drawAxis1D(ctx, S.padX, S.padX + S.areaW, S.axisY, S.minX, S.maxX, {
        sc: S.sc, theme: th, axisSign: p.axisSign, unit: 'm'
      });

      // Draw each leg slightly offset vertically so reversals are 100% visible!
      if (layers.showTrajectory !== false) {
        for (let i = 1; i < sol.points.length; i++) {
          const pA = S.toPx(sol.points[i - 1].x, 0);
          const pB = S.toPx(sol.points[i].x, 0);
          const yOff = S.axisY - (22 + (i - 1) * 18) * S.sc;
          Rnd.drawVectorArrow(ctx, pA.x, yOff, pB.x, yOff, {
            sc: S.sc, color: th.path, lineWidth: 2.3,
            label: layers.showGivens !== false ? `s${i} = ${Core.fmt(sol.segLengths[i - 1], 1)} m` : '',
            labelAtMid: true, labelDy: -10, halo: th.halo
          });
        }
      }

      // Displacement vector d from first to last point
      if (layers.showVectors !== false) {
        const p0 = S.toPx(sol.points[0].x, 0);
        const pL = S.toPx(sol.points[sol.points.length - 1].x, 0);
        const yD = S.axisY + 30 * S.sc;
        Rnd.drawVectorArrow(ctx, p0.x, yD, pL.x, yD, {
          sc: S.sc, color: th.disp, lineWidth: 3.2,
          label: layers.showResults !== false ? `d = ${Core.fmt(sol.dispSigned, 1)} m` : 'd',
          labelAtMid: true, labelDy: 12, halo: th.halo
        });
      }

      // Points A, B, C
      sol.points.forEach((pt) => {
        const pp = S.toPx(pt.x, 0);
        ctx.beginPath(); ctx.arc(pp.x, S.axisY, 5 * S.sc, 0, Math.PI * 2);
        ctx.fillStyle = th.disp; ctx.fill();
        if (layers.showPointNames !== false) {
          ctx.fillStyle = th.primary;
          ctx.font = `800 ${Math.round(11 * S.sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.fillText(`${pt.label}(${Core.fmt(pt.x, 1)})`, pp.x, S.axisY - 7 * S.sc);
        }
      });

      // Moving car/marker
      const curPx = S.toPx(sol.currentPos.x, 0);
      Vehicle.drawCar(ctx, curPx.x, S.axisY - 2 * S.sc, { sc: S.sc * 0.72, fill: th.actorA, distM: sol.totalDistance * progress });
    } else if (p.form === 'circle') {
      // Base circle dashed
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1.6 * S.sc;
      ctx.setLineDash([5 * S.sc, 4 * S.sc]);
      ctx.beginPath(); ctx.arc(S.cx, S.cy, S.rPx, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      // Swept arc (path s)
      if (layers.showTrajectory !== false) {
        const a0 = -sol.startRad;
        const a1 = -(sol.startRad + sol.curTheta);
        ctx.strokeStyle = th.path; ctx.lineWidth = 3.2 * S.sc;
        ctx.beginPath();
        ctx.arc(S.cx, S.cy, S.rPx, a0, a1, p.circle.ccw);
        ctx.stroke();
      }
      // Center O & radius R
      ctx.fillStyle = th.primary;
      ctx.beginPath(); ctx.arc(S.cx, S.cy, 3.5 * S.sc, 0, Math.PI * 2); ctx.fill();
      const p0Px = S.toPx(sol.points[0].x, sol.points[0].y);
      const p1Px = S.toPx(sol.points[1].x, sol.points[1].y);
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1.2 * S.sc;
      ctx.beginPath(); ctx.moveTo(S.cx, S.cy); ctx.lineTo(p0Px.x, p0Px.y); ctx.stroke();
      ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(10 * S.sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(`R = ${Core.fmt(p.circle.R, 1)} m`, (S.cx + p0Px.x) * 0.5, (S.cy + p0Px.y) * 0.5 - 8 * S.sc);

      // Displacement chord vector A -> B
      if (layers.showVectors !== false && sol.dispMag > 1e-4) {
        Rnd.drawVectorArrow(ctx, p0Px.x, p0Px.y, p1Px.x, p1Px.y, {
          sc: S.sc, color: th.disp, lineWidth: 3.0,
          label: layers.showResults !== false ? `|d| = ${Core.fmt(sol.dispMag, 2)} m` : 'd',
          labelAtMid: true, labelDy: -10, halo: th.halo
        });
      }
      // Current object dot
      const curPx = S.toPx(sol.currentPos.x, sol.currentPos.y);
      ctx.beginPath(); ctx.arc(curPx.x, curPx.y, 7 * S.sc, 0, Math.PI * 2);
      ctx.fillStyle = th.actorA; ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * S.sc; ctx.stroke();
    } else {
      // 2D Polyline or Compass Map
      if (p.form === 'compass') {
        Vehicle.drawCompassRose(ctx, S.w - 64 * S.sc, S.topY + 46 * S.sc, 26 * S.sc, th, S.sc);
      }
      // Draw path legs
      if (layers.showTrajectory !== false) {
        for (let i = 1; i < sol.points.length; i++) {
          const pA = S.toPx(sol.points[i - 1].x, sol.points[i - 1].y);
          const pB = S.toPx(sol.points[i].x, sol.points[i].y);
          const lbl = layers.showGivens !== false
            ? `${Core.fmt(sol.segLengths[i - 1], 1)} m${sol.points[i].dirLabel ? ' (' + sol.points[i].dirLabel + ')' : ''}`
            : '';
          Rnd.drawVectorArrow(ctx, pA.x, pA.y, pB.x, pB.y, {
            sc: S.sc, color: th.path, lineWidth: 2.5,
            label: lbl, labelAtMid: true, labelDy: -11, halo: th.halo
          });
        }
      }
      // Displacement vector from first to last
      if (layers.showVectors !== false && sol.dispMag > 1e-4) {
        const p0 = S.toPx(sol.points[0].x, sol.points[0].y);
        const pL = S.toPx(sol.points[sol.points.length - 1].x, sol.points[sol.points.length - 1].y);
        Rnd.drawVectorArrow(ctx, p0.x, p0.y, pL.x, pL.y, {
          sc: S.sc, color: th.disp, lineWidth: 3.2,
          label: layers.showResults !== false ? `d (${Core.fmt(sol.dispMag, 1)} m)` : 'd',
          labelAtMid: true, labelDy: 14, halo: th.halo
        });
      }
      // Vertices A, B, C...
      sol.points.forEach((pt) => {
        const pp = S.toPx(pt.x, pt.y);
        ctx.beginPath(); ctx.arc(pp.x, pp.y, 5.5 * S.sc, 0, Math.PI * 2);
        ctx.fillStyle = th.disp; ctx.fill();
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.2 * S.sc; ctx.stroke();
        if (layers.showPointNames !== false) {
          ctx.fillStyle = th.primary;
          ctx.font = `800 ${Math.round(11 * S.sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
          ctx.fillText(pt.label, pp.x - 8 * S.sc, pp.y - 4 * S.sc);
        }
      });
      // Animated marker
      const curPx = S.toPx(sol.currentPos.x, sol.currentPos.y);
      ctx.beginPath(); ctx.arc(curPx.x, curPx.y, 7 * S.sc, 0, Math.PI * 2);
      ctx.fillStyle = th.actorA; ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * S.sc; ctx.stroke();
    }

    // Bottom readout card (strictly hidden in 'construct' mode!)
    if (layers.showResults !== false && obj.teachMode !== 'construct') {
      const lines = p.form === 'circle'
        ? [
            { text: `Quãng đường: s = R·|θ| = ${Core.fmt(p.circle.R, 1)} × ${Core.fmt(Math.abs(sol.thetaTotRad), 3)} = ${Core.fmt(sol.totalDistance, 2)} m`, color: th.path, bold: true },
            { text: `Độ dịch chuyển: |d| = 2R·|sin(θ/2)| = ${Core.fmt(sol.dispMag, 2)} m  (Góc quét: ${Core.fmt(p.circle.thetaDeg, 1)}°)`, color: th.disp }
          ]
        : [
            { text: `Tổng quãng đường: s = ${sol.segLengths.map((l) => Core.fmt(l, 1)).join(' + ')} = ${Core.fmt(sol.totalDistance, 2)} m`, color: th.path, bold: true },
            { text: (p.form === 'linear' || p.form === 'reverse_1d')
                ? `Độ dịch chuyển có dấu: d = ${Core.fmt(sol.dispSigned, 2)} m  (|d| = ${Core.fmt(sol.dispMag, 2)} m)`
                : `Độ dịch chuyển: |d| = ${Core.fmt(sol.dispMag, 2)} m  ·  Góc phương: ${Core.fmt(sol.angleDeg, 1)}° so với hướng Đông`,
              color: th.disp }
          ];
      Rnd.drawReadout(ctx, 16 * S.sc, S.botY + 12 * S.sc, S.w - 32 * S.sc, lines, th, S.sc);
    }
    ctx.restore();
  }

  function hitTestLocal(obj, lx, ly) {
    return Transform ? Transform.distToRect(lx, ly, 6, 6, (obj.w || 620) - 12, (obj.h || 410) - 12) : 0;
  }

  function getLocalHandles(obj) {
    const sol = solveKin01(obj.params, 1);
    const S = getSceneTransform(obj, sol);
    if (sol.params.form === 'circle' || sol.params.form === 'compass') return [];
    return sol.points.map((pt, i) => {
      const pp = S.toPx(pt.x, pt.y);
      return { role: `wp_${i}`, x: pp.x, y: pp.y, label: `Kéo điểm ${pt.label}` };
    });
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (!role || !role.startsWith('wp_')) return false;
    const idx = parseInt(role.slice(3), 10);
    const sol = solveKin01(obj.params, 1);
    const S = getSceneTransform(obj, sol);
    const pos = S.fromPx(lx, ly);
    const nextWps = sol.params.waypoints.map((w, i) => i === idx
      ? { ...w, x: Core.roundDec(pos.x, 1), y: (sol.params.form === 'linear' || sol.params.form === 'reverse_1d') ? 0 : Core.roundDec(pos.y, 1) }
      : w);
    Core.syncParamsInPlace(obj, validateParams, { waypoints: nextWps });
    return true;
  }

  function renderControls(container, obj, visibleIds, helpers, P) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const setP = (patch) => {
      helpers.commitUndo();
      Core.syncParamsInPlace(obj, validateParams, { ...patch });
      helpers.redraw(); helpers.rerenderPanel();
    };

    if (visibleIds.has('form_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn dạng bài KIN01:', [
        { key: 'compass', label: '5. Bản đồ 8 hướng (300m Bắc + 400m Đông)' },
        { key: 'linear', label: '1. Chuyển động thẳng A → B' },
        { key: 'reverse_1d', label: '2. Thẳng có đổi chiều A → B → C' },
        { key: 'polyline', label: '3. Gấp khúc 2D (kéo trực tiếp đỉnh!)' },
        { key: 'circle', label: '4. Chuyển động trên đường tròn' }
      ], p.form, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        TimeCtrl.resetTime(obj);
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (visibleIds.has('params_ctrl')) {
      if (p.form === 'circle') {
        container.appendChild(P.createNumberField({ label: 'Bán kính R', value: p.circle.R, min: 1, max: 5000, step: 5, unit: 'm', onCommit: helpers.commitUndo, onChange: (v) => setP({ circle: { ...obj.params.circle, R: v } }) }));
        container.appendChild(P.createTouchSlider({
          label: 'Góc quét θ (độ)', min: 0, max: 720, step: 15, value: Math.abs(p.circle.thetaDeg),
          fmt: (v) => `${v}° (${(v / 360).toFixed(2)} vòng)`, onCommit: helpers.commitUndo,
          onChange: (v) => { Core.syncParamsInPlace(obj, validateParams, { circle: { ...obj.params.circle, thetaDeg: v } }); helpers.redraw(); }
        }));
        container.appendChild(P.createSelectChips('Góc quét nhanh:', [
          { key: '90', label: '¼ vòng' }, { key: '180', label: '½ vòng' },
          { key: '270', label: '¾ vòng' }, { key: '360', label: '1 vòng' }
        ], String(Math.abs(p.circle.thetaDeg)), (k) => setP({ circle: { ...obj.params.circle, thetaDeg: Number(k) } }), 4));
      } else if (p.form === 'compass') {
        p.compassSteps.forEach((st, idx) => {
          const row = document.createElement('div');
          row.style.cssText = 'display:grid;grid-template-columns:1fr 1.2fr;gap:4px;align-items:center;';
          row.appendChild(P.createDropdown('', Object.keys(DIR8_VEC).map((k) => ({ key: k, label: `Chặng ${idx + 1}: ${DIR8_VEC[k].label}` })), st.dir, (k) => {
            const next = obj.params.compassSteps.map((s, j) => j === idx ? { ...s, dir: k } : s);
            setP({ compassSteps: next });
          }));
          row.appendChild(P.createNumberField({ label: '', value: st.dist, min: 0, max: 50000, step: 50, unit: 'm', onCommit: helpers.commitUndo, onChange: (v) => {
            const next = obj.params.compassSteps.map((s, j) => j === idx ? { ...s, dist: v } : s);
            setP({ compassSteps: next });
          }}));
          container.appendChild(row);
        });
      } else {
        p.waypoints.forEach((wp, idx) => {
          container.appendChild(P.createNumberField({
            label: `Tọa độ x_${wp.label}`, value: wp.x, min: -1000, max: 1000, step: 1, unit: 'm',
            onCommit: helpers.commitUndo,
            onChange: (v) => {
              const next = obj.params.waypoints.map((w, j) => j === idx ? { ...w, x: v } : w);
              setP({ waypoints: next });
            }
          }));
        });
      }
    }

    if (visibleIds.has('axis_ctrl') && (p.form === 'linear' || p.form === 'reverse_1d')) {
      container.appendChild(P.createSelectChips('Chiều dương trục Ox:', [
        { key: '1', label: '→ Sang phải (+)' }, { key: '-1', label: '← Sang trái (+)' }
      ], String(p.axisSign), (k) => setP({ axisSign: Number(k) }), 2));
    }
  }

  return {
    id: 'kin01_displacement',
    modelKey: 'kin01_displacement',
    shapeId: 'vl10_kin_01',
    title: '🧭 KIN01: Độ dịch chuyển – Quãng đường',
    controlSchema: CONTROL_SCHEMA,
    DIR8_VEC,
    makePreset,
    validateParams,
    solveKin01,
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
