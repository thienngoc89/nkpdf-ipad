/**
 * MAG03 — PHÒNG THÍ NGHIỆM TRỌNG TÂM: 8 TÌNH HUỐNG "CÓ / KHÔNG BIẾN THIÊN TỪ THÔNG & SUẤT ĐIỆN ĐỘNG CẢM ỨNG"
 * Thiết kế riêng theo yêu cầu trực tiếp của Thầy Ngọc để trị dứt điểm điểm mù học sinh về:
 *  - Đưa nam châm lại gần/ra xa khung dây (CÓ)
 *  - Quay khung dây quanh trục ⊥ B nằm trong mặt phẳng khung (CÓ) vs trục ∥ B (KHÔNG!)
 *  - Tịnh tiến trong từ trường ĐỀU (KHÔNG!) vs Đưa khung VÀO/RA biên từ trường (CÓ khi cắt biên!)
 *  - Bóp méo diện tích S (CÓ), Kéo biến trở / Đóng ngắt K nam châm điện H.16.7 (CÓ), Quay nam châm quanh trục N–S (KHÔNG!)
 * Tích hợp: Điện kế G kim số 0 giữa + Đèn báo cảm ứng + Đồ thị đồng bộ Φ(t) & e_c(t) + Chế độ Dự đoán trước (Ẩn đáp án)!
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

  const ID = 'mag03_flux_cases';
  const SHAPE_ID = 'vl12_mag_03_flux_cases';
  const CASE_KEYS = Object.keys(Mag.FLUX_CASES);

  function validateParams(raw) {
    const p = {
      caseId: 'rotate_perp_B', B0: 0.4, turnsN: 50, quizHideAnswer: false, showNormal: true, ...(raw || {})
    };
    if (!Mag.FLUX_CASES[p.caseId]) p.caseId = 'rotate_perp_B';
    p.B0 = Core.clamp(p.B0, 0.1, 1.5);
    p.turnsN = Math.round(Core.clamp(p.turnsN, 10, 200));
    p.quizHideAnswer = Boolean(p.quizHideAnswer);
    p.showNormal = p.showNormal !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 780, h = 470;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 560, minH: 360,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0.35, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { caseId: obj.params ? obj.params.caseId : 'rotate_perp_B' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawIndicatorLamp(ctx, cx, cy, r, brightness, th, sc) {
    ctx.save();
    if (brightness > 0.05) {
      const grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.1);
      grad.addColorStop(0, `rgba(250,204,21,${Math.min(0.9, brightness).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, Core.TWO_PI); ctx.fill();
    }
    ctx.fillStyle = brightness > 0.05 ? '#FACC15' : '#334155';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.6 * sc; ctx.stroke();
    // Filament cross
    ctx.strokeStyle = brightness > 0.05 ? '#78350F' : '#64748B'; ctx.lineWidth = 1.3 * sc;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.45, cy - r * 0.45); ctx.lineTo(cx + r * 0.45, cy + r * 0.45);
    ctx.moveTo(cx + r * 0.45, cy - r * 0.45); ctx.lineTo(cx - r * 0.45, cy + r * 0.45); ctx.stroke();
    ctx.fillStyle = brightness > 0.05 ? th.accent : th.muted;
    ctx.font = `800 ${Math.round(8.6 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(brightness > 0.05 ? 'SÁNG (e_c ≠ 0)' : 'TẮT (e_c = 0)', cx, cy + r + 5 * sc);
    ctx.restore();
  }

  function drawScenarioStage(ctx, box, res, p, th, sc) {
    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 9 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.4 * sc; ctx.stroke();

    const cx = box.x + box.w * 0.5, cy = box.y + box.h * 0.48;
    const cid = res.caseId;

    if (cid === 'magnet_move' || cid === 'spin_magnet_axis') {
      const coilX = box.x + box.w * 0.72;
      const magX = cid === 'magnet_move'
        ? box.x + box.w * (0.18 + 0.30 * (res.meta.magnetPos || 0.5))
        : box.x + box.w * 0.30;
      // Spreading magnetic field lines from N pole into coil
      for (let k = -2; k <= 2; k++) {
        ctx.strokeStyle = th.primary; ctx.lineWidth = 1.4 * sc;
        ctx.beginPath();
        ctx.moveTo(magX + 44 * sc, cy + k * 7 * sc);
        ctx.quadraticCurveTo((magX + coilX) * 0.5 + 10 * sc, cy + k * 24 * sc, coilX + 36 * sc, cy + k * 34 * sc);
        ctx.stroke();
      }
      // Stationary coil loops
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = th.secondary; ctx.lineWidth = 2.6 * sc;
        ctx.beginPath(); ctx.ellipse(coilX + i * 7 * sc, cy, 12 * sc, 44 * sc, 0, 0, Core.TWO_PI); ctx.stroke();
      }
      // Bar magnet
      Rend.drawBarMagnet(ctx, magX, cy, 88 * sc, 28 * sc, true, th, sc); // N on right facing coil!
      if (cid === 'magnet_move') {
        const dir = Math.cos(Core.PI * res.t) >= 0 ? 1 : -1;
        Rend.drawVectorArrow(ctx, magX, cy - 28 * sc, magX + dir * 38 * sc, cy - 28 * sc, { color: th.accent, sc, label: dir > 0 ? 'Đưa lại gần' : 'Đưa ra xa', halo: th.halo });
      } else {
        // Dashed symmetry axis N-S + spin arrows around axis
        ctx.strokeStyle = th.accent; ctx.setLineDash([4 * sc, 3 * sc]); ctx.lineWidth = 1.5 * sc;
        ctx.beginPath(); ctx.moveTo(magX - 66 * sc, cy); ctx.lineTo(magX + 66 * sc, cy); ctx.stroke();
        ctx.setLineDash([]);
        const sp = res.meta.spinRad || 0;
        ctx.strokeStyle = th.danger; ctx.lineWidth = 2 * sc;
        ctx.beginPath(); ctx.ellipse(magX, cy, 10 * sc, 26 * sc, 0, sp, sp + Math.PI * 1.45); ctx.stroke();
        ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.fillText('Quay quanh trục đối xứng N–S', magX, cy - 34 * sc);
      }
    } else if (cid === 'rotate_perp_B') {
      // Uniform horizontal B left -> right
      for (let k = -2; k <= 2; k++) {
        Rend.drawVectorArrow(ctx, box.x + 24 * sc, cy + k * 24 * sc, box.x + box.w - 24 * sc, cy + k * 24 * sc, { color: th.primary, sc, lineWidth: 1.4 });
      }
      ctx.fillStyle = th.primary; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'right'; ctx.fillText('B đều', box.x + box.w - 26 * sc, cy - 60 * sc);

      // Vertical Rotation Axis Δ ⊥ B
      ctx.strokeStyle = th.accent; ctx.setLineDash([5 * sc, 4 * sc]); ctx.lineWidth = 2 * sc;
      ctx.beginPath(); ctx.moveTo(cx, box.y + 18 * sc); ctx.lineTo(cx, box.y + box.h - 22 * sc); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = th.accent; ctx.textAlign = 'left'; ctx.fillText('Trục quay Δ ⊥ B', cx + 6 * sc, box.y + 24 * sc);

      // Perspective rotating loop (width scales with sin(ang), face openness with cos(ang))
      const ang = res.meta.angleRad || 0;
      const rx = Math.max(4 * sc, Math.abs(Math.sin(ang)) * 56 * sc);
      const ry = 54 * sc;
      ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.20)' : 'rgba(251,146,60,0.22)';
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.secondary; ctx.lineWidth = 3.2 * sc; ctx.stroke();

      // Normal vector n rotating with angle α relative to B!
      if (p.showNormal) {
        const nx = cx + Math.cos(ang) * 56 * sc;
        const ny = cy - Math.sin(ang) * 28 * sc;
        Rend.drawVectorArrow(ctx, cx, cy, nx, ny, { color: th.danger, sc, label: `n (α=${Math.round(Math.abs(((ang * 180 / Math.PI) % 360 + 360) % 360))}°)`, halo: th.halo });
      }
    } else if (cid === 'rotate_para_B') {
      // Uniform B ⊗ going INTO the page!
      Rend.drawBFieldGrid(ctx, box.x + 18 * sc, box.y + 18 * sc, box.w - 36 * sc, box.h - 36 * sc, true, th, sc, 7, 4);
      const ang = res.meta.angleRad || 0;
      const rLoop = 54 * sc;
      // Square/circular loop rotating IN ITS OWN PLANE around axis Δ ∥ B (through center ⊗)!
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(ang);
      ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.16)' : 'rgba(251,146,60,0.20)';
      ctx.fillRect(-rLoop, -rLoop, rLoop * 2, rLoop * 2);
      ctx.strokeStyle = th.secondary; ctx.lineWidth = 3.2 * sc;
      ctx.strokeRect(-rLoop, -rLoop, rLoop * 2, rLoop * 2);
      // Red tracker dot on corner so students clearly see it IS spinning!
      ctx.fillStyle = th.danger; ctx.beginPath(); ctx.arc(rLoop, -rLoop, 6.5 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.restore();
      // Central axis symbol Δ ∥ B
      ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(cx, cy, 5 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.font = `800 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText('Trục quay Δ ∥ B (⊗) · n luôn ∥ B (α = 0°)', cx, box.y + 18 * sc);
    } else if (cid === 'translate_uniform') {
      Rend.drawBFieldGrid(ctx, box.x + 16 * sc, box.y + 22 * sc, box.w - 32 * sc, box.h - 38 * sc, true, th, sc, 8, 4);
      const sf = res.meta.shiftFrac || 0.5;
      const fx = box.x + 34 * sc + sf * (box.w - 156 * sc);
      ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.18)' : 'rgba(251,146,60,0.22)';
      ctx.fillRect(fx, cy - 42 * sc, 88 * sc, 84 * sc);
      ctx.strokeStyle = th.secondary; ctx.lineWidth = 3 * sc; ctx.strokeRect(fx, cy - 42 * sc, 88 * sc, 84 * sc);
      const vDir = Math.cos(Core.PI * res.t) >= 0 ? 1 : -1;
      Rend.drawVectorArrow(ctx, fx + 44 * sc, cy - 52 * sc, fx + 44 * sc + vDir * 40 * sc, cy - 52 * sc, { color: th.accent, sc, label: 'v (Tịnh tiến trong B đều)', halo: th.halo });
    } else if (cid === 'enter_exit_region') {
      // Bounded magnetic region in middle [0.22 .. 0.78]
      const regX = box.x + box.w * 0.22, regW = box.w * 0.56;
      ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.10)' : 'rgba(56,189,248,0.10)';
      ctx.fillRect(regX, box.y + 24 * sc, regW, box.h - 44 * sc);
      ctx.strokeStyle = th.primary; ctx.setLineDash([5 * sc, 4 * sc]); ctx.lineWidth = 1.6 * sc;
      ctx.strokeRect(regX, box.y + 24 * sc, regW, box.h - 44 * sc); ctx.setLineDash([]);
      Rend.drawBFieldGrid(ctx, regX + 6 * sc, box.y + 28 * sc, regW - 12 * sc, box.h - 52 * sc, true, th, sc, 5, 3);

      const xL = box.x + (res.meta.xLeft || 0) * box.w;
      const fw = (res.meta.fw || 0.26) * box.w;
      ctx.fillStyle = res.isActiveEmf ? 'rgba(250,204,21,0.28)' : 'rgba(251,146,60,0.18)';
      ctx.fillRect(xL, cy - 38 * sc, fw, 76 * sc);
      ctx.strokeStyle = res.isActiveEmf ? th.accent : th.secondary; ctx.lineWidth = 3 * sc;
      ctx.strokeRect(xL, cy - 38 * sc, fw, 76 * sc);
      Rend.drawVectorArrow(ctx, xL + fw * 0.5, cy - 48 * sc, xL + fw * 0.5 + 34 * sc, cy - 48 * sc, { color: th.accent, sc, label: 'v', halo: th.halo });
    } else if (cid === 'deform_area') {
      Rend.drawBFieldGrid(ctx, box.x + 18 * sc, box.y + 18 * sc, box.w - 36 * sc, box.h - 36 * sc, true, th, sc, 7, 4);
      const af = res.meta.areaFrac || 0.7;
      const rw = (58 + 78 * af) * sc, rh = (46 + 44 * af) * sc;
      ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.22)' : 'rgba(74,222,128,0.22)';
      ctx.fillRect(cx - rw * 0.5, cy - rh * 0.5, rw, rh);
      ctx.strokeStyle = th.tertiary; ctx.lineWidth = 3.2 * sc;
      ctx.strokeRect(cx - rw * 0.5, cy - rh * 0.5, rw, rh);
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText(`S(t) = ${Math.round(af * 100)}% S₀`, cx, cy);
    } else {
      // electromagnet_rheostat (SGK H.16.7): Primary electromagnet with slider rheostat + Secondary pickup coil!
      const iFrac = res.meta.iFrac || 0.5;
      const pX = box.x + box.w * 0.28, sX = box.x + box.w * 0.70;
      // Primary coil
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = th.danger; ctx.lineWidth = 2.8 * sc;
        ctx.beginPath(); ctx.ellipse(pX + i * 7 * sc, cy - 12 * sc, 10 * sc, 34 * sc, 0, 0, Core.TWO_PI); ctx.stroke();
      }
      // Secondary coil
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = th.secondary; ctx.lineWidth = 2.8 * sc;
        ctx.beginPath(); ctx.ellipse(sX + i * 7 * sc, cy - 12 * sc, 10 * sc, 34 * sc, 0, 0, Core.TWO_PI); ctx.stroke();
      }
      // Number of B arrows proportional to I(t)!
      const nLines = Math.max(1, Math.round(1 + iFrac * 4));
      for (let k = 0; k < nLines; k++) {
        const yy = cy - 12 * sc + (k - (nLines - 1) * 0.5) * 14 * sc;
        Rend.drawVectorArrow(ctx, pX + 36 * sc, yy, sX - 6 * sc, yy, { color: th.primary, sc, lineWidth: 1.5 + iFrac });
      }
      // Rheostat slider below primary coil
      const rx0 = box.x + 30 * sc, rw = box.w * 0.44, ry = box.y + box.h - 32 * sc;
      ctx.strokeStyle = th.muted; ctx.lineWidth = 6 * sc;
      ctx.beginPath(); ctx.moveTo(rx0, ry); ctx.lineTo(rx0 + rw, ry); ctx.stroke();
      const knobX = rx0 + (1 - iFrac) * rw;
      ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(knobX, ry, 8 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.fillText(`Con chạy biến trở → I(t) = ${Math.round(iFrac * 100)}% I_max`, rx0, ry - 14 * sc);
    }
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 780, h = obj.h || 470;
    const sc = Math.min(w / 780, h / 470);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const res = Mag.evalFluxCase(p.caseId, t, p.B0, 0.02, p.turnsN);
    const hide = p.quizHideAnswer;
    const verdictBadge = hide
      ? '🎯 ĐANG ẨN ĐÁP ÁN (HỎI HỌC SINH!)'
      : (res.info.hasEmf ? '✅ CÓ BIẾN THIÊN Φ ⇒ CÓ e_c!' : '❌ Φ = CONST ⇒ KHÔNG CÓ e_c!');

    Rend.drawFrame(ctx, w, h, `⚡ MAG03 — ${res.info.label}`, th, sc, verdictBadge);

    // Top-left: Interactive visual scenario stage
    const stageBox = { x: 16 * sc, y: 44 * sc, w: w * 0.54, h: h - 224 * sc };
    drawScenarioStage(ctx, stageBox, res, p, th, sc);

    // Bottom-left (below stage): Galvanometer G + Indicator Lamp + Verdict Pill
    const instY = stageBox.y + stageBox.h + 10 * sc;
    const instH = 82 * sc;
    ctx.save();
    Rend.roundRectPath(ctx, stageBox.x, instY, stageBox.w, instH, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    const normDefl = hide ? 0 : Core.clamp(res.ec / Math.max(0.2, res.phiMax * Core.PI), -1, 1);
    Rend.drawGalvanometer(ctx, stageBox.x + 50 * sc, instY + instH * 0.5, 32 * sc, normDefl, hide ? 'G (?)' : 'Điện kế G', th, sc);
    drawIndicatorLamp(ctx, stageBox.x + 132 * sc, instY + instH * 0.40, 15 * sc, hide ? 0 : Math.abs(normDefl), th, sc);

    // Live Verdict / Numeric Box next to lamp
    const vx = stageBox.x + 190 * sc, vw = stageBox.w - 202 * sc;
    Rend.roundRectPath(ctx, vx, instY + 10 * sc, vw, instH - 20 * sc, 7 * sc);
    ctx.fillStyle = hide ? th.bg : (res.info.hasEmf ? 'rgba(22,163,74,0.18)' : 'rgba(220,38,38,0.18)'); ctx.fill();
    ctx.strokeStyle = hide ? th.accent : (res.info.hasEmf ? th.tertiary : th.danger); ctx.lineWidth = 1.6 * sc; ctx.stroke();
    ctx.fillStyle = hide ? th.accent : (res.info.hasEmf ? th.tertiary : th.danger);
    ctx.font = `800 ${Math.round(11.2 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (hide) {
      ctx.fillText('❓ DỰ ĐOÁN: ĐÈN SÁNG HAY TẮT?', vx + vw * 0.5, instY + instH * 0.38);
      ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText('Tắt "Ẩn đáp án" để kiểm chứng!', vx + vw * 0.5, instY + instH * 0.66);
    } else {
      ctx.fillText(res.info.hasEmf ? '✅ CÓ SUẤT ĐIỆN ĐỘNG CẢM ỨNG' : '❌ KHÔNG CÓ SUẤT ĐIỆN ĐỘNG', vx + vw * 0.5, instY + instH * 0.34);
      ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(`Φ = ${Core.fmtVi(res.phi_mWb, 0)} mWb   |   e_c = ${Core.fmtVi(res.ec_V, 2)} V`, vx + vw * 0.5, instY + instH * 0.68);
    }
    ctx.restore();

    // Right side: Synchronized Φ(t) and e_c(t) live graphs
    if (layers.showGraph !== false) {
      const gx = stageBox.x + stageBox.w + 12 * sc;
      const gw = w - gx - 16 * sc;
      const gh = (stageBox.h + instH + 10 * sc - 10 * sc) * 0.5;
      const tMax = obj.tMax || 4.0;

      if (hide) {
        ctx.save();
        Rend.roundRectPath(ctx, gx, 44 * sc, gw, stageBox.h + instH + 10 * sc, 8 * sc);
        ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.accent; ctx.setLineDash([6 * sc, 4 * sc]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(13 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🎯 CHẾ ĐỘ HỎI – ĐÁP TRÊN LỚP', gx + gw * 0.5, 44 * sc + (stageBox.h + instH) * 0.42);
        ctx.fillStyle = th.text; ctx.font = `600 ${Math.round(10.2 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillText('Hãy quan sát hình bên trái và dự đoán:', gx + gw * 0.5, 44 * sc + (stageBox.h + instH) * 0.52);
        ctx.fillText('1) Từ thông Φ có biến thiên không?', gx + gw * 0.5, 44 * sc + (stageBox.h + instH) * 0.60);
        ctx.fillText('2) Kim điện kế G có lệch không?', gx + gw * 0.5, 44 * sc + (stageBox.h + instH) * 0.68);
        ctx.restore();
      } else {
        const ptsPhi = [], ptsEc = [];
        for (let i = 0; i <= 120; i++) {
          const ti = (i / 120) * tMax;
          const ev = Mag.evalFluxCase(p.caseId, ti, p.B0, 0.02, p.turnsN);
          ptsPhi.push({ x: ti, y: ev.phi_mWb });
          ptsEc.push({ x: ti, y: ev.ec_V });
        }
        const phiLim = Math.max(100, Math.ceil(res.phiMax * 1150 / 100) * 100);
        const ecLim = Math.max(1.0, Number((res.phiMax * Core.PI * 1.25).toFixed(1)));

        Rend.drawPlot(ctx, { x: gx, y: 44 * sc, w: gw, h: gh }, [{ points: ptsPhi, color: th.primary, lineWidth: 2.4 }], {
          sc, theme: th, xMin: 0, xMax: tMax, yMin: -phiLim, yMax: phiLim,
          cursorX: t % tMax, title: '1. Từ thông Φ(t) = N·B·S·cosα (mWb)', xLabel: 't (s)',
          dots: [{ x: t % tMax, y: res.phi_mWb, color: th.accent, r: 5 }], yDigits: 0
        });
        Rend.drawPlot(ctx, { x: gx, y: 44 * sc + gh + 10 * sc, w: gw, h: gh }, [{ points: ptsEc, color: th.danger, lineWidth: 2.4 }], {
          sc, theme: th, xMin: 0, xMax: tMax, yMin: -ecLim, yMax: ecLim,
          cursorX: t % tMax, title: '2. Suất điện động cảm ứng e_c(t) = −ΔΦ/Δt (V)', xLabel: 't (s)',
          dots: [{ x: t % tMax, y: res.ec_V, color: th.tertiary, r: 5 }], yDigits: 1
        });
      }
    }

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, [
        { text: hide ? 'Gợi ý phân tích cho học sinh: Xét Φ = N·B·S·cosα — xem B, S hay góc α = (n, B) có thay đổi theo thời gian không?' : `KẾT LUẬN: ${res.info.reason}`, color: hide ? th.accent : (res.info.hasEmf ? th.tertiary : th.danger), bold: true },
        { text: `Định luật Faraday: e_c = −ΔΦ/Δt  (chỉ cần Φ biến thiên — bằng cách đổi B, đổi S hoặc đổi góc α — là có dòng điện cảm ứng!).`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'caseId', label: 'Chọn 1 trong 8 tình huống (CÓ / KHÔNG)', defaultBasic: true },
    { id: 'quizHideAnswer', label: '🎯 Chế độ Dự đoán trước (Ẩn đáp án)', defaultBasic: true },
    { id: 'B0', label: 'Cảm ứng từ B (T)', defaultBasic: true },
    { id: 'turnsN', label: 'Số vòng dây khung N', defaultBasic: false },
    { id: 'showNormal', label: 'Hiện vectơ pháp tuyến n', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('caseId')) {
      const items = CASE_KEYS.map((k) => {
        const info = Mag.FLUX_CASES[k];
        const tag = p.quizHideAnswer ? '❓ ' : (info.hasEmf ? '✅ ' : '❌ ');
        return { key: k, label: `${tag}${info.label}` };
      });
      body.appendChild(ui.createDropdown('Chọn tình huống thí nghiệm (8 TH)', items, p.caseId, (k) => {
        commit(); obj.params.caseId = k; Core.resetTime(obj); helpers.redraw(); helpers.rerenderPanel();
      }));
      // Quick pair buttons for the #1 confusing pair: Quay trục ⊥ B vs Quay trục ∥ B!
      const pairRow = document.createElement('div');
      pairRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      pairRow.appendChild(ui.createToggleBtn('Quay trục ⊥ B', p.caseId === 'rotate_perp_B', () => {
        commit(); obj.params.caseId = 'rotate_perp_B'; helpers.redraw(); helpers.rerenderPanel();
      }, '#16A34A'));
      pairRow.appendChild(ui.createToggleBtn('Quay trục ∥ B', p.caseId === 'rotate_para_B', () => {
        commit(); obj.params.caseId = 'rotate_para_B'; helpers.redraw(); helpers.rerenderPanel();
      }, '#DC2626'));
      body.appendChild(pairRow);
    }
    if (visibleIds.has('quizHideAnswer')) {
      body.appendChild(ui.createToggleBtn(
        p.quizHideAnswer ? '👁 Đang ẨN đáp án (Nhấn để HIỆN)' : '🎯 Bật chế độ Dự đoán (Ẩn đáp án)',
        p.quizHideAnswer,
        () => { commit(); obj.params.quizHideAnswer = !obj.params.quizHideAnswer; helpers.redraw(); helpers.rerenderPanel(); },
        '#D97706'
      ));
    }
    if (visibleIds.has('B0')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Cảm ứng từ B', min: 0.1, max: 1.5, step: 0.1, value: p.B0, unit: 'T',
        onCommit: commit, onChange: (v) => { obj.params.B0 = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('turnsN')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Số vòng dây N', min: 10, max: 200, step: 10, value: p.turnsN, unit: 'vòng',
        onCommit: commit, onChange: (v) => { obj.params.turnsN = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('showNormal')) {
      body.appendChild(ui.createToggleBtn(p.showNormal ? '↗ Hiện pháp tuyến n: BẬT' : '↗ Hiện pháp tuyến n: TẮT', p.showNormal, () => {
        commit(); obj.params.showNormal = !obj.params.showNormal; helpers.redraw(); helpers.rerenderPanel();
      }, '#0284C7'));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚡ MAG03: 8 Tình huống Biến thiên Từ thông (CÓ/KHÔNG)', minW: 560, minH: 360, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
