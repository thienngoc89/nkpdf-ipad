/**
 * NKPdf Kinematics Model KIN05 — Vận tốc tương đối & Hệ quy chiếu (Bài 5 — SGK VL10 KNTT)
 * Full 10 classic forms:
 *   1. person_train   (Người đi trên toa tàu)
 *   2. person_bus     (Người đi trên xe khách)
 *   3. conveyor       (Băng chuyền sân bay / nhà máy)
 *   4. two_cars_same  (Hai xe cùng chiều)
 *   5. two_cars_opp   (Hai xe ngược chiều)
 *   6. two_cars_perp  (Hai xe vuông góc tại ngã tư)
 *   7. two_cars_angle (Hai xe hợp góc bất kỳ θ)
 *   8. plane_wind     (Máy bay & gió ngang/xiên)
 *   9. rain_still     (Mưa rơi thẳng đứng — người đứng yên)
 *  10. rain_moving    (Mưa rơi — người chạy / xe chạy, vệt mưa nghiêng góc tan β = v_ng / v_m)
 * Instant Reference Frame Switch: 'ground' (Mặt đất) | 'obj1' (Vật 1) | 'obj2' (Vật 2)
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKKinematicsRelVel) || (typeof require === 'function' ? require('../relative_velocity.js') : null),
    (root && root.NKKinematicsTime) || (typeof require === 'function' ? require('../time_controller.js') : null),
    (root && root.NKKinematicsRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKKinCompVehicle) || (typeof require === 'function' ? require('../components/vehicle.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKKinematicsModels = root.NKKinematicsModels || {};
    root.NKKinematicsModels.kin05_relative_vel = api;
    root.NKKinematicsModels.vl10_kin_05 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, RelVel, TimeCtrl, Rnd, Vehicle) {
  'use strict';

  function makePreset(presetId) {
    const map = {
      person_train: { preset: 'person_train', mode: 'compose', v12: 2, a12: 0, v23: 10, a23: 0, refFrame: 'ground', vectorRule: 'parallelogram', labels: ['Người', 'Tàu', 'Mặt đất'] },
      person_bus: { preset: 'person_bus', mode: 'compose', v12: 1.5, a12: 180, v23: 12, a23: 0, refFrame: 'ground', vectorRule: 'parallelogram', labels: ['Người', 'Xe buýt', 'Đường'] },
      conveyor: { preset: 'conveyor', mode: 'compose', v12: 1.2, a12: 0, v23: 1.8, a23: 0, refFrame: 'ground', vectorRule: 'parallelogram', labels: ['Người', 'Băng chuyền', 'Sàn'] },
      two_cars_same: { preset: 'two_cars_same', mode: 'compare', v12: 15, a12: 0, v23: 10, a23: 0, refFrame: 'obj2', vectorRule: 'triangle', labels: ['Xe 1', 'Xe 2', 'Mặt đất'] },
      two_cars_opp: { preset: 'two_cars_opp', mode: 'compare', v12: 12, a12: 0, v23: 8, a23: 180, refFrame: 'obj2', vectorRule: 'triangle', labels: ['Xe 1', 'Xe 2', 'Mặt đất'] },
      two_cars_perp: { preset: 'two_cars_perp', mode: 'compare', v12: 12, a12: 0, v23: 9, a23: 90, refFrame: 'obj2', vectorRule: 'parallelogram', labels: ['Xe 1 (Đông)', 'Xe 2 (Bắc)', 'Mặt đất'] },
      two_cars_angle: { preset: 'two_cars_angle', mode: 'compare', v12: 12, a12: 0, v23: 10, a23: 60, refFrame: 'obj2', vectorRule: 'parallelogram', labels: ['Xe 1', 'Xe 2', 'Mặt đất'] },
      plane_wind: { preset: 'plane_wind', mode: 'compose', v12: 120, a12: 0, v23: 30, a23: 90, refFrame: 'ground', vectorRule: 'parallelogram', labels: ['Máy bay', 'Gió', 'Mặt đất'] },
      rain_still: { preset: 'rain_still', mode: 'rain', v12: 8, a12: -90, v23: 0, a23: 0, refFrame: 'obj2', vectorRule: 'triangle', labels: ['Hạt mưa', 'Người đứng yên', 'Mặt đất'] },
      rain_moving: { preset: 'rain_moving', mode: 'rain', v12: 8, a12: -90, v23: 6, a23: 0, refFrame: 'obj2', vectorRule: 'triangle', labels: ['Hạt mưa', 'Người chạy', 'Mặt đất'] }
    };
    return map[presetId] || map.rain_moving;
  }

  const CONTROL_SCHEMA = [
    { id: 'preset_picker', label: '10 dạng Chuyển động tương đối', defaultBasic: true },
    { id: 'ref_frame', label: 'Đổi Hệ quy chiếu (Mặt đất / Vật 1 / Vật 2)', defaultBasic: true },
    { id: 'vel_params', label: 'Độ lớn & hướng hai vận tốc', defaultBasic: true },
    { id: 'vector_rule', label: 'Quy tắc cộng/trừ vectơ (HBH / Tam giác)', defaultBasic: false }
  ];

  function validateParams(raw) {
    const base = makePreset(raw && raw.preset ? raw.preset : 'rain_moving');
    const p = { ...base, ...(raw || {}) };
    p.v12 = Core.clamp(Core.safeNum(p.v12, base.v12), 0, 300);
    p.v23 = Core.clamp(Core.safeNum(p.v23, base.v23), 0, 300);
    p.a12 = Core.clamp(Core.safeNum(p.a12, base.a12), -180, 180);
    p.a23 = Core.clamp(Core.safeNum(p.a23, base.a23), -180, 180);
    if (!['ground', 'obj1', 'obj2'].includes(p.refFrame)) p.refFrame = 'ground';
    p.vectorRule = p.vectorRule === 'triangle' ? 'triangle' : 'parallelogram';
    if (!Array.isArray(p.labels) || p.labels.length < 3) p.labels = base.labels;
    return p;
  }

  function computeSolution(p) {
    // Compute ground-frame velocities of Object 1 and Object 2
    let v1Ground, v2Ground, v12Rel, v21Rel;
    if (p.mode === 'compose') {
      // p.v12 is v_{1/2}, p.v23 is v_{2/3} (medium/carrier relative to ground)
      const vec12 = RelVel.vecFromPolar(p.v12, p.a12);
      const vec23 = RelVel.vecFromPolar(p.v23, p.a23);
      const vec13 = RelVel.composeVelocity(vec12, vec23);
      v1Ground = { vx: vec13.vx, vy: vec13.vy, speed: vec13.speed, angleDeg: vec13.angleDeg };
      v2Ground = { vx: vec23.vx, vy: vec23.vy, speed: Math.hypot(vec23.vx, vec23.vy), angleDeg: p.a23 };
      v12Rel = { vx: vec12.vx, vy: vec12.vy, speed: p.v12, angleDeg: p.a12 };
      v21Rel = RelVel.subtractVelocity(v2Ground, v1Ground);
    } else if (p.mode === 'rain') {
      // Rain drops straight down in ground frame: v_rain/ground = (0, -v12); Person/Car moves horizontally: (v23, 0)
      v1Ground = { vx: 0, vy: -p.v12, speed: p.v12, angleDeg: -90 };
      v2Ground = { vx: p.v23, vy: 0, speed: p.v23, angleDeg: 0 };
      v12Rel = RelVel.subtractVelocity(v1Ground, v2Ground); // v_{rain/person} = (-v23, -v12)
      v21Rel = RelVel.subtractVelocity(v2Ground, v1Ground);
    } else {
      // compare: two independent bodies relative to ground: v_{1/3} = (v12, a12), v_{2/3} = (v23, a23)
      const vec1 = RelVel.vecFromPolar(p.v12, p.a12);
      const vec2 = RelVel.vecFromPolar(p.v23, p.a23);
      v1Ground = { vx: vec1.vx, vy: vec1.vy, speed: p.v12, angleDeg: p.a12 };
      v2Ground = { vx: vec2.vx, vy: vec2.vy, speed: p.v23, angleDeg: p.a23 };
      v12Rel = RelVel.subtractVelocity(v1Ground, v2Ground);
      v21Rel = RelVel.subtractVelocity(v2Ground, v1Ground);
    }

    const refVel = p.refFrame === 'obj1' ? v1Ground : (p.refFrame === 'obj2' ? v2Ground : { vx: 0, vy: 0 });
    const transformed = RelVel.transformToFrame([
      { id: 'obj1', name: p.labels[0], x0: 0, y0: 0, vx: v1Ground.vx, vy: v1Ground.vy },
      { id: 'obj2', name: p.labels[1], x0: 0, y0: 0, vx: v2Ground.vx, vy: v2Ground.vy }
    ], refVel, 0);

    // Rain slant angle from vertical
    const rainSlantDeg = p.mode === 'rain' && p.v12 > 1e-6
      ? Math.atan2(p.v23, p.v12) * 180 / Math.PI
      : 0;

    return {
      v1Ground, v2Ground, v12Rel, v21Rel,
      refVel,
      v1InFrame: transformed.actors[0],
      v2InFrame: transformed.actors[1],
      groundInFrame: transformed.groundVelInFrame,
      rainSlantDeg
    };
  }

  function createDefaultState(cx, cy, style) {
    const w = 640, h = 390;
    const p = validateParams({ preset: 'rain_moving' });
    return {
      type: 'kinematics_lab',
      isKinematicsLab: true,
      modelKey: 'kin05_relative_vel',
      shapeId: 'vl10_kin_05',
      schemaVersion: 1,
      x: Math.round((cx || 400) - w * 0.5),
      y: Math.round((cy || 300) - h * 0.5),
      w, h, minW: 450, minH: 290, angle: 0, allowRotate: false,
      teachMode: 'explain',
      time: 0, tMax: 12, isRunning: false, playSpeed: 1, pauseAtEvents: false,
      colorScheme: (style && style.colorScheme) || 'auto',
      layers: { showAxis: true, showPath: true, showVectors: true, showGraph: false, showStrobe: false, showTable: false, showFormula: true, showEvents: false, showResults: true },
      params: p
    };
  }

  function step(obj, dt) {
    obj.tMax = 12;
    const res = TimeCtrl.stepObject(obj, dt, []);
    if (!res.stillRunning && obj.time >= obj.tMax) {
      obj.time = 0; // loop smoothly for continuous frame inspection
      obj.isRunning = true;
      return true;
    }
    return res.stillRunning;
  }

  function drawStage(ctx, box, p, sol, t, th, sc) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();

    // Background sky/road
    ctx.fillStyle = th.isLight ? 'rgba(241,245,249,0.92)' : 'rgba(15,23,42,0.55)';
    ctx.fillRect(box.x, box.y, box.w, box.h);

    const groundY = box.y + box.h - 26 * sc;
    const cx = box.x + box.w * 0.5;
    const cy = box.y + box.h * 0.52;

    // Ground motion stripes (moves in opposite direction of refVel!)
    const gShiftX = ((-sol.refVel.vx * t * 14 * sc) % (40 * sc));
    const gShiftY = ((sol.refVel.vy * t * 14 * sc) % (40 * sc));

    if (p.mode === 'rain') {
      // Road line
      ctx.strokeStyle = th.muted; ctx.lineWidth = 2 * sc;
      ctx.beginPath(); ctx.moveTo(box.x, groundY); ctx.lineTo(box.x + box.w, groundY); ctx.stroke();
      // Moving ground ticks
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1.6 * sc;
      for (let x = box.x - 40 * sc + gShiftX; x < box.x + box.w + 40 * sc; x += 40 * sc) {
        ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x - 6 * sc, groundY + 10 * sc); ctx.stroke();
      }
      // Person position in current frame
      const pvx = sol.v2InFrame.vx;
      const px = box.x + ((box.w * 0.35 + pvx * t * 16 * sc) % (box.w * 0.8) + box.w * 0.8) % (box.w * 0.8) + box.w * 0.1;
      Vehicle.drawPerson(ctx, px, groundY, { sc: sc * 1.1, color: th.disp });

      // Rain streaks oriented along v_{rain / refFrame}!
      const rvx = sol.v1InFrame.vx, rvy = sol.v1InFrame.vy; // canvas dy = -rvy (positive downward!)
      const rSpeed = Math.max(0.1, Math.hypot(rvx, rvy));
      const ux = rvx / rSpeed, uy = -rvy / rSpeed;
      const streakLen = 15 * sc;
      ctx.strokeStyle = th.actorA; ctx.lineWidth = 1.6 * sc; ctx.lineCap = 'round';
      for (let i = 0; i < 42; i++) {
        const seedX = (i * 53.7) % box.w;
        const seedY = (i * 31.3) % (groundY - box.y);
        const rx = box.x + (((seedX + rvx * t * 24 * sc) % box.w) + box.w) % box.w;
        const ry = box.y + (((seedY - rvy * t * 24 * sc) % (groundY - box.y)) + (groundY - box.y)) % (groundY - box.y);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + ux * streakLen, ry + uy * streakLen);
        ctx.stroke();
      }
      // Umbrella tilted into relative rain!
      const umbAng = Math.atan2(rvx, -rvy); // radians tilted forward
      ctx.save();
      ctx.translate(px, groundY - 22 * sc);
      ctx.rotate(-umbAng);
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 2.4 * sc;
      ctx.beginPath(); ctx.moveTo(0, 8 * sc); ctx.lineTo(0, -14 * sc); ctx.stroke();
      ctx.fillStyle = 'rgba(239,68,68,0.85)';
      ctx.beginPath(); ctx.arc(0, -14 * sc, 16 * sc, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (p.mode === 'compose' && p.preset !== 'plane_wind') {
      // Train / Bus / Conveyor horizontal motion
      ctx.strokeStyle = th.muted; ctx.lineWidth = 2 * sc;
      ctx.beginPath(); ctx.moveTo(box.x, groundY); ctx.lineTo(box.x + box.w, groundY); ctx.stroke();
      for (let x = box.x - 40 * sc + gShiftX; x < box.x + box.w + 40 * sc; x += 40 * sc) {
        ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x, groundY + 7 * sc); ctx.stroke();
      }
      const carW = 138 * sc, carH = 50 * sc;
      const c2x = box.x + (((box.w * 0.45 + sol.v2InFrame.vx * t * 14 * sc) % box.w) + box.w) % box.w;
      const carTop = groundY - carH - 8 * sc;
      ctx.fillStyle = th.isLight ? 'rgba(14,165,233,0.22)' : 'rgba(56,189,248,0.24)';
      ctx.strokeStyle = th.actorA; ctx.lineWidth = 2 * sc;
      ctx.fillRect(c2x - carW * 0.5, carTop, carW, carH);
      ctx.strokeRect(c2x - carW * 0.5, carTop, carW, carH);
      ctx.fillStyle = th.actorA; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(p.labels[1], c2x, carTop - 6 * sc);
      // Person inside/on carrier
      const relShift = ((sol.v12Rel.vx * t * 16 * sc) % (carW * 0.72));
      const p1x = c2x - carW * 0.32 + ((relShift + carW * 0.72) % (carW * 0.72));
      Vehicle.drawPerson(ctx, p1x, groundY - 12 * sc, { sc: sc * 0.95, color: th.disp });
    } else {
      // 2D intersection / plane + wind
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1 * sc;
      for (let x = box.x + ((gShiftX % (36 * sc)) + 36 * sc) % (36 * sc); x < box.x + box.w; x += 36 * sc) {
        ctx.beginPath(); ctx.moveTo(x, box.y); ctx.lineTo(x, box.y + box.h); ctx.stroke();
      }
      for (let y = box.y + ((gShiftY % (36 * sc)) + 36 * sc) % (36 * sc); y < box.y + box.h; y += 36 * sc) {
        ctx.beginPath(); ctx.moveTo(box.x, y); ctx.lineTo(box.x + box.w, y); ctx.stroke();
      }
      // Trajectory lines in current frame from center
      const maxV = Math.max(1, sol.v1InFrame.speed, sol.v2InFrame.speed);
      const dispScale = (Math.min(box.w, box.h) * 0.36) / (maxV * 4);
      const drawActor2D = (act, col, badge) => {
        const ax = cx + act.vx * (t % 4) * dispScale;
        const ay = cy - act.vy * (t % 4) * dispScale;
        ctx.strokeStyle = col; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + act.vx * 4 * dispScale, cy - act.vy * 4 * dispScale); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ax, ay, 8 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4 * sc; ctx.stroke();
        ctx.fillStyle = th.primary; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(badge, ax, ay - 13 * sc);
      };
      drawActor2D(sol.v1InFrame, th.actorA, p.labels[0]);
      drawActor2D(sol.v2InFrame, th.actorB, p.labels[1]);
    }

    // Active Reference Frame Badge
    const frameName = p.refFrame === 'ground' ? `HQC: ${p.labels[2]} (Đứng yên)`
      : (p.refFrame === 'obj1' ? `HQC: Gắn với ${p.labels[0]}` : `HQC: Gắn với ${p.labels[1]}`);
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(box.x + 6 * sc, box.y + 6 * sc, 178 * sc, 20 * sc);
    ctx.fillStyle = '#FACC15';
    ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`👁 ${frameName}`, box.x + 12 * sc, box.y + 16 * sc);

    ctx.restore();
    ctx.strokeStyle = th.cardBorder; ctx.lineWidth = 1.2 * sc;
    ctx.strokeRect(box.x, box.y, box.w, box.h);
  }

  function drawVectorPanel(ctx, box, p, sol, th, sc) {
    ctx.save();
    ctx.fillStyle = th.isLight ? 'rgba(248,250,252,0.94)' : 'rgba(15,23,42,0.72)';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = th.cardBorder; ctx.lineWidth = 1.2 * sc;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    ctx.fillStyle = th.primary;
    ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(p.mode === 'compose' ? 'Cộng vectơ: v₁₃ = v₁₂ + v₂₃' : 'Trừ vectơ: v₁₂ = v₁₃ − v₂₃', box.x + box.w * 0.5, box.y + 7 * sc);

    const vA = p.mode === 'compose' ? sol.v12Rel : sol.v1Ground;
    const vB = p.mode === 'compose' ? sol.v2Ground : { vx: -sol.v2Ground.vx, vy: -sol.v2Ground.vy };
    const vR = p.mode === 'compose' ? sol.v1Ground : sol.v12Rel;

    const maxComp = Math.max(1, Math.hypot(vA.vx, vA.vy), Math.hypot(vB.vx, vB.vy), Math.hypot(vR.vx, vR.vy));
    const scale = (Math.min(box.w, box.h) * 0.34) / maxComp;
    // Center origin cleanly based on bounding box of {0, vA, vB, vR}
    const pts = [{ x: 0, y: 0 }, { x: vA.vx * scale, y: -vA.vy * scale }, { x: vB.vx * scale, y: -vB.vy * scale }, { x: vR.vx * scale, y: -vR.vy * scale }];
    const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
    const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
    const ox = box.x + box.w * 0.5 - (minX + maxX) * 0.5;
    const oy = box.y + box.h * 0.54 - (minY + maxY) * 0.5;

    const lblA = p.mode === 'compose' ? 'v₁₂' : 'v₁₃';
    const lblB = p.mode === 'compose' ? 'v₂₃' : '-v₂₃';
    const lblR = p.mode === 'compose' ? 'v₁₃' : 'v₁₂';

    Rnd.drawVectorArrow(ctx, ox, oy, ox + vA.vx * scale, oy - vA.vy * scale, { color: th.actorA, sc, lineWidth: 2.4, label: lblA, halo: th.halo });
    if (p.vectorRule === 'triangle') {
      Rnd.drawVectorArrow(ctx, ox + vA.vx * scale, oy - vA.vy * scale, ox + vR.vx * scale, oy - vR.vy * scale, { color: '#22C55E', sc, lineWidth: 2.3, label: lblB, halo: th.halo });
    } else {
      Rnd.drawVectorArrow(ctx, ox, oy, ox + vB.vx * scale, oy - vB.vy * scale, { color: '#22C55E', sc, lineWidth: 2.3, label: lblB, halo: th.halo });
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1.1 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
      ctx.beginPath();
      ctx.moveTo(ox + vA.vx * scale, oy - vA.vy * scale); ctx.lineTo(ox + vR.vx * scale, oy - vR.vy * scale);
      ctx.moveTo(ox + vB.vx * scale, oy - vB.vy * scale); ctx.lineTo(ox + vR.vx * scale, oy - vR.vy * scale);
      ctx.stroke(); ctx.setLineDash([]);
    }
    Rnd.drawVectorArrow(ctx, ox, oy, ox + vR.vx * scale, oy - vR.vy * scale, { color: '#EF4444', sc, lineWidth: 2.8, label: lblR, halo: th.halo });
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const p = validateParams(obj.params);
    const sol = computeSolution(p);
    const w = obj.w || 640, h = obj.h || 390;
    const sc = Core.clamp(Math.min(w / 640, h / 390), 0.72, 1.55);
    const hideAns = obj.teachMode === 'construct' || (obj.layers && obj.layers.showResults === false);
    const t = obj.time || 0;

    Rnd.drawFrame(ctx, w, h, 'KIN05 · VẬN TỐC TƯƠNG ĐỐI & HỆ QUY CHIẾU (10 DẠNG)', th, sc, p.vectorRule === 'triangle' ? 'Tam giác' : 'Hình bình hành');

    const pad = 16 * sc, topY = 44 * sc, contentH = h - 134 * sc;
    const stageW = (w - pad * 3) * 0.58;
    const vecW = (w - pad * 3) * 0.42;

    drawStage(ctx, { x: pad, y: topY, w: stageW, h: contentH }, p, sol, t, th, sc);
    if (!obj.layers || obj.layers.showVectors !== false) {
      drawVectorPanel(ctx, { x: pad * 2 + stageW, y: topY, w: vecW, h: contentH }, p, sol, th, sc);
    }

    const lines = [];
    if (hideAns) {
      lines.push(`v₁ = ${Core.fmt(p.v12, 1)} m/s | v₂ = ${Core.fmt(p.v23, 1)} m/s (Đáp số đang ẩn — bật ▶ Mô phỏng hoặc 🎓 Giảng giải)`);
    } else if (p.mode === 'rain') {
      lines.push(`v_mưa/đất = ${Core.fmt(p.v12, 1)} m/s (thẳng đứng) | v_người/đất = ${Core.fmt(p.v23, 1)} m/s`);
      lines.push(`v_mưa/người = √(v_m² + v_ng²) = ${Core.fmt(sol.v12Rel.speed, 2)} m/s | Góc nghiêng mưa β = arctan(v_ng/v_m) = ${Core.fmt(sol.rainSlantDeg, 1)}°`);
    } else if (p.mode === 'compose') {
      lines.push(`Cộng vectơ v₁₃ = v₁₂ + v₂₃ | |v₁₂| = ${Core.fmt(p.v12, 1)} m/s, |v₂₃| = ${Core.fmt(p.v23, 1)} m/s ⇒ |v₁₃| = ${Core.fmt(sol.v1Ground.speed, 2)} m/s (góc ${Core.fmt(sol.v1Ground.angleDeg, 1)}°)`);
      lines.push(`Trong HQC hiện tại: v(${p.labels[0]}) = ${Core.fmt(sol.v1InFrame.speed, 2)} m/s | v(${p.labels[1]}) = ${Core.fmt(sol.v2InFrame.speed, 2)} m/s`);
    } else {
      lines.push(`Trừ vectơ v₁₂ = v₁₃ − v₂₃ ⇒ |v₁₂| = ${Core.fmt(sol.v12Rel.speed, 2)} m/s (góc ${Core.fmt(sol.v12Rel.angleDeg, 1)}°) | v₂₁ = −v₁₂`);
      lines.push(`Trong HQC hiện tại: v(${p.labels[0]}) = ${Core.fmt(sol.v1InFrame.speed, 2)} m/s | v(${p.labels[1]}) = ${Core.fmt(sol.v2InFrame.speed, 2)} m/s`);
    }
    Rnd.drawReadout(ctx, pad, topY + contentH + 10 * sc, w - pad * 2, lines, th, sc);
  }

  function renderControls(container, obj, helpers, P, isVisible) {
    const p = Core.syncParamsInPlace(obj, validateParams);

    if (isVisible('preset_picker')) {
      container.appendChild(P.createDropdown('📋 Chọn tình huống (10 dạng):', [
        { key: 'rain_moving', label: '1. Mưa rơi — Người chạy (vệt mưa nghiêng)' },
        { key: 'rain_still', label: '2. Mưa rơi — Người đứng yên' },
        { key: 'person_train', label: '3. Người đi trên toa tàu' },
        { key: 'person_bus', label: '4. Người đi ngược trên xe khách' },
        { key: 'conveyor', label: '5. Người đi trên băng chuyền' },
        { key: 'two_cars_same', label: '6. Hai xe chuyển động cùng chiều' },
        { key: 'two_cars_opp', label: '7. Hai xe chuyển động ngược chiều' },
        { key: 'two_cars_perp', label: '8. Hai xe vuông góc tại ngã tư' },
        { key: 'two_cars_angle', label: '9. Hai xe hợp góc bất kỳ θ' },
        { key: 'plane_wind', label: '10. Máy bay bay trong gió' }
      ], p.preset, (k) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, makePreset(k), true);
        obj.time = 0;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }

    if (isVisible('ref_frame')) {
      container.appendChild(P.createSelectChips('👁 Chọn Hệ quy chiếu (vật mốc):', [
        { key: 'ground', label: p.labels[2] },
        { key: 'obj1', label: p.labels[0] },
        { key: 'obj2', label: p.labels[1] }
      ], p.refFrame, (rf) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { refFrame: rf });
        helpers.redraw(); helpers.rerenderPanel();
      }, 3));
    }

    if (isVisible('vel_params')) {
      const maxV = p.preset === 'plane_wind' ? 250 : 30;
      const stepV = p.preset === 'plane_wind' ? 5 : 0.5;
      container.appendChild(P.createTouchSlider({
        label: p.mode === 'rain' ? 'Tốc độ hạt mưa v_m' : `Vận tốc ${p.labels[0]}`,
        value: p.v12, min: 0, max: maxV, step: stepV, unit: 'm/s',
        onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { v12: v }); helpers.redraw(); }
      }));
      container.appendChild(P.createTouchSlider({
        label: p.mode === 'rain' ? 'Tốc độ người/xe v_ng' : `Vận tốc ${p.labels[1]}`,
        value: p.v23, min: 0, max: maxV, step: stepV, unit: 'm/s',
        onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { v23: v }); helpers.redraw(); }
      }));
      if (p.mode !== 'rain') {
        container.appendChild(P.createTouchSlider({
          label: `Góc hướng ${p.labels[1]}`, value: p.a23, min: -180, max: 180, step: 5, unit: '°',
          onChange: (v, commit) => { if (commit) helpers.commitUndo(); Core.syncParamsInPlace(obj, validateParams, { a23: v }); helpers.redraw(); }
        }));
      }
    }

    if (isVisible('vector_rule')) {
      container.appendChild(P.createSelectChips('📐 Quy tắc vectơ:', [
        { key: 'parallelogram', label: 'Hình bình hành' },
        { key: 'triangle', label: 'Tam giác' }
      ], p.vectorRule, (r) => {
        helpers.commitUndo();
        Core.syncParamsInPlace(obj, validateParams, { vectorRule: r });
        helpers.redraw(); helpers.rerenderPanel();
      }, 2));
    }
  }

  return {
    id: 'kin05_relative_vel',
    shapeId: 'vl10_kin_05',
    title: '🧭 Vận tốc tương đối & HQC (KIN05)',
    minW: 450, minH: 290, allowRotate: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams, computeSolution,
    createDefaultState, step, draw, renderControls
  };
});
