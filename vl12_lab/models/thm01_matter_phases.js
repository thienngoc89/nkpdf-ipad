/**
 * THM01 — Cấu trúc của chất (Rắn – Lỏng – Khí) & Quá trình chuyển thể (VL12 Bài 1)
 * Live animated 3-state molecular model (Crystal lattice vibration -> Liquid sliding -> Gas chaos)
 * + phase transition diagram (Nóng chảy / Đông đặc / Hóa hơi / Ngưng tụ) controlled by temperature T!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Rend, Ser) {
  'use strict';

  const ID = 'thm01_matter_phases';
  const SHAPE_ID = 'vl12_thm_01_matter_phases';

  function validateParams(raw) {
    const p = { viewMode: 'compare3', tempC: 25, showBonds: true, ...(raw || {}) };
    p.viewMode = p.viewMode === 'single_heat' ? 'single_heat' : 'compare3';
    p.tempC = Core.clamp(p.tempC, -40, 150);
    p.showBonds = p.showBonds !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 700, h = 420;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 500, minH: 320,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: true, time: 0, tMax: 8, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, {}, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function tempToColor(tempC, th) {
    if (tempC < 0) return th.primary || '#38BDF8';
    if (tempC === 0) return '#67E8F9';
    if (tempC < 50) return th.tertiary || '#4ADE80';
    if (tempC < 100) return '#FACC15';
    return th.secondary || '#FB923C';
  }

  function tempToTint(tempC) {
    if (tempC < 0) return 'rgba(56, 189, 248, 0.11)';
    if (tempC === 0) return 'rgba(103, 232, 249, 0.13)';
    if (tempC < 50) return 'rgba(74, 222, 128, 0.08)';
    if (tempC < 100) return 'rgba(250, 204, 21, 0.11)';
    if (tempC === 100) return 'rgba(251, 146, 60, 0.15)';
    return 'rgba(248, 113, 113, 0.16)';
  }

  function drawThermometer(ctx, x, y, w, h, tempC, th, sc) {
    ctx.save();
    const norm = Core.clamp((tempC + 40) / 190, 0, 1);
    const col = tempToColor(tempC, th);
    const tubeW = Math.max(6 * sc, w * 0.42);
    const bulbR = tubeW * 0.92;
    const tx = x + (w - tubeW) * 0.5;
    const topY = y + 4 * sc;
    const botY = y + h - bulbR * 1.4;
    const tubeH = Math.max(20 * sc, botY - topY);

    // Outer glass tube
    Rend.roundRectPath(ctx, tx, topY, tubeW, tubeH, tubeW * 0.5);
    ctx.fillStyle = th.bg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    // Mercury/alcohol column
    const fillH = Math.max(4 * sc, tubeH * norm);
    Rend.roundRectPath(ctx, tx + 1.4 * sc, botY - fillH, tubeW - 2.8 * sc, fillH + bulbR * 0.4, (tubeW - 2.8 * sc) * 0.45);
    ctx.fillStyle = col; ctx.fill();

    // Bulb
    ctx.beginPath(); ctx.arc(x + w * 0.5, botY + bulbR * 0.45, bulbR, 0, Core.TWO_PI);
    ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();

    // Reference ticks: 0°C and 100°C
    [0, 100].forEach((mark) => {
      const mn = (mark + 40) / 190;
      const my = botY - tubeH * mn;
      ctx.strokeStyle = th.muted; ctx.lineWidth = 1 * sc;
      ctx.beginPath(); ctx.moveTo(tx + tubeW + 1 * sc, my); ctx.lineTo(tx + tubeW + 5 * sc, my); ctx.stroke();
      ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(7.4 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(`${mark}°`, tx + tubeW + 6 * sc, my);
    });
    ctx.restore();
  }

  function drawChamber(ctx, box, stateType, t, showBonds, th, sc, tempC) {
    ctx.save();
    const T_C = Core.clamp(Core.safeNum(tempC, 25), -40, 150);
    const T_K = T_C + 273.15;
    const heatNorm = Core.clamp((T_C + 40) / 190, 0, 1);
    // Thermal speed scales physically with sqrt(T_K) amplified for clear visual pedagogy
    const vRel = Math.sqrt(T_K / 298.15);
    const spdMult = 0.45 + 2.15 * heatNorm;
    const ampMult = 0.42 + 1.55 * heatNorm;
    // Deterministic temperature-driven phase shift so scrubbing tempC gives immediate visual motion even at t = 0
    const effT = t * spdMult + (T_C + 40) * 0.045;
    const tCol = tempToColor(T_C, th);

    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    const titleMap = {
      solid: '🧊 THỂ RẮN (Mạng tinh thể)',
      melting: '🧊→💧 ĐANG NÓNG CHẢY (0°C)',
      liquid: '💧 THỂ LỎNG (Trượt quanh nhau)',
      boiling: '💧→💨 ĐANG SÔI (100°C)',
      gas: '💨 THỂ KHÍ (Chuyển động hỗn loạn)'
    };
    const colMap = {
      solid: th.primary,
      melting: '#67E8F9',
      liquid: th.tertiary,
      boiling: '#FACC15',
      gas: th.secondary
    };
    ctx.fillStyle = colMap[stateType] || th.primary;
    ctx.font = `800 ${Math.round(9.6 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(titleMap[stateType] || titleMap.solid, box.x + box.w * 0.5, box.y + 6 * sc, box.w - 12 * sc);

    const inner = { x: box.x + 12 * sc, y: box.y + 24 * sc, w: box.w - 24 * sc, h: box.h - 62 * sc };
    // Subtle temperature-responsive backdrop glow inside chamber
    ctx.fillStyle = tempToTint(T_C);
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    ctx.strokeStyle = th.grid; ctx.strokeRect(inner.x, inner.y, inner.w, inner.h);

    const cols = 4, rows = 4;
    const pts = [];
    const vels = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        let px, py, vx = 0, vy = 0;
        const isSolidRow = stateType === 'solid' || (stateType === 'melting' && r >= 2);
        const isLiquidLike = stateType === 'liquid' || stateType === 'boiling' || (stateType === 'melting' && r < 2);

        if (isSolidRow) {
          // Crystal lattice expands slightly with temperature & vibrates harder as T rises
          const expand = 1 + (heatNorm - 0.35) * 0.08;
          const spanX = inner.w * 0.56 * expand;
          const spanY = inner.h * 0.54 * expand;
          const sx = inner.x + (inner.w - spanX) * 0.5 + (c / (cols - 1)) * spanX;
          const sy = inner.y + inner.h * 0.34 + (r / (rows - 1)) * spanY;
          const vibAmp = (1.1 + 3.6 * heatNorm) * sc;
          const ph1 = effT * 6.8 + idx * 1.73;
          const ph2 = effT * 6.1 + idx * 2.31;
          px = sx + Math.sin(ph1) * vibAmp;
          py = sy + Math.cos(ph2) * vibAmp;
          vx = Math.cos(ph1) * vibAmp * 0.85;
          vy = -Math.sin(ph2) * vibAmp * 0.85;
        } else if (isLiquidLike) {
          const baseX = inner.x + 14 * sc + (c / (cols - 1)) * (inner.w - 28 * sc);
          const liqTop = stateType === 'melting' ? inner.h * 0.24 : inner.h * 0.36;
          const baseY = inner.y + liqTop + (r / (rows - 1)) * (inner.h * (stateType === 'melting' ? 0.36 : 0.54));
          const slideX = (8 + 11 * heatNorm) * sc;
          const slideY = (5 + 7 * heatNorm) * sc;
          const ph1 = effT * 3.0 + idx * 2.13;
          const ph2 = effT * 2.6 + idx * 1.57;
          // At high liquid temps (>= 60°C) or boiling (100°C), top-row molecules escape upward as vapor!
          const isEvap = (r === 0) && ((stateType === 'boiling') || (stateType === 'liquid' && T_C >= 55 && (c % 2 === 0 || T_C >= 80)));
          if (isEvap) {
            const rise = ((effT * (0.45 + heatNorm * 0.35) + c * 0.27) % 1 + 1) % 1;
            px = Core.clamp(baseX + Math.sin(ph1 * 1.3) * 14 * sc, inner.x + 8 * sc, inner.x + inner.w - 8 * sc);
            py = Core.clamp(inner.y + inner.h * 0.40 - rise * (inner.h * 0.34), inner.y + 8 * sc, inner.y + inner.h - 8 * sc);
            vx = Math.cos(ph1) * 5 * sc;
            vy = -6 * sc * ampMult;
          } else {
            px = Core.clamp(baseX + Math.sin(ph1) * slideX, inner.x + 8 * sc, inner.x + inner.w - 8 * sc);
            py = Core.clamp(baseY + Math.cos(ph2) * slideY, inner.y + inner.h * 0.30, inner.y + inner.h - 8 * sc);
            vx = Math.cos(ph1) * slideX * 0.32;
            vy = -Math.sin(ph2) * slideY * 0.32;
          }
        } else {
          // Chaotic bounce inside full box; speed scales visibly with tempC
          const rx = idx * 0.37 + effT * (0.42 + (idx % 5) * 0.13);
          const ry = idx * 0.61 + effT * (0.36 + ((idx + 2) % 4) * 0.15);
          const txMod = ((rx % 2) + 2) % 2;
          const tyMod = ((ry % 2) + 2) % 2;
          const fx = Math.abs(txMod - 1);
          const fy = Math.abs(tyMod - 1);
          px = inner.x + 9 * sc + fx * (inner.w - 18 * sc);
          py = inner.y + 9 * sc + fy * (inner.h - 18 * sc);
          const dirX = txMod >= 1 ? 1 : -1;
          const dirY = tyMod >= 1 ? 1 : -1;
          const trail = (5 + 11 * heatNorm) * sc;
          vx = dirX * trail;
          vy = dirY * trail;
        }
        pts.push({ x: px, y: py, solid: isSolidRow });
        vels.push({ vx, vy });
      }
    }

    // Boiling vapor bubbles inside chamber when boiling (100°C)
    if (stateType === 'boiling') {
      ctx.save();
      for (let b = 0; b < 6; b++) {
        const prog = ((effT * 0.55 + b * 0.19) % 1 + 1) % 1;
        const bx = inner.x + inner.w * (0.14 + (b / 5) * 0.72) + Math.sin(effT * 4 + b) * 4 * sc;
        const by = inner.y + inner.h - 10 * sc - prog * (inner.h * 0.68);
        const br = (2.8 + prog * 3.8) * sc;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 1.2 * sc;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Core.TWO_PI); ctx.stroke();
      }
      ctx.restore();
    }

    // Crystal lattice bonds (solid or lower half of melting)
    if (showBonds && (stateType === 'solid' || stateType === 'melting')) {
      ctx.save();
      ctx.strokeStyle = stateType === 'melting' ? 'rgba(103, 232, 249, 0.55)' : th.guide;
      ctx.lineWidth = (1.15 - heatNorm * 0.25) * sc;
      if (T_C >= 60) ctx.setLineDash([3 * sc, 2 * sc]);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p0 = pts[r * cols + c];
          if (!p0.solid) continue;
          if (c + 1 < cols && pts[r * cols + c + 1].solid) {
            const p1 = pts[r * cols + c + 1];
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          }
          if (r + 1 < rows && pts[(r + 1) * cols + c].solid) {
            const p2 = pts[(r + 1) * cols + c];
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // Velocity motion trails / thermal agitation vectors (makes speed difference obvious even while paused!)
    if (stateType === 'gas' || heatNorm > 0.35) {
      ctx.save();
      ctx.strokeStyle = stateType === 'gas' ? 'rgba(251, 146, 60, 0.55)' : 'rgba(250, 204, 21, 0.38)';
      ctx.lineWidth = 1.2 * sc;
      pts.forEach((pt, i) => {
        const v = vels[i];
        const mag = Math.hypot(v.vx, v.vy);
        if (mag < 2.2 * sc) return;
        const scale = stateType === 'gas' ? 1.0 : 0.72;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + v.vx * scale, pt.y + v.vy * scale);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Draw molecules with subtle heat halo when hot
    const molR = (4.8 + heatNorm * 0.9) * sc;
    pts.forEach((pt) => {
      const mCol = pt.solid ? th.primary : (colMap[stateType] || th.secondary);
      if (T_C >= 80) {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.24)';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, molR * 1.55, 0, Core.TWO_PI); ctx.fill();
      }
      ctx.fillStyle = mCol;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, molR, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.bg; ctx.lineWidth = 1.1 * sc; ctx.stroke();
    });

    // Inline thermal agitation gauge bar directly below inner chamber
    const barX = inner.x, barY = inner.y + inner.h + 5 * sc, barW = inner.w, barH = 5.5 * sc;
    Rend.roundRectPath(ctx, barX, barY, barW, barH, 3 * sc);
    ctx.fillStyle = th.bg; ctx.fill();
    Rend.roundRectPath(ctx, barX, barY, Math.max(5 * sc, barW * heatNorm), barH, 3 * sc);
    ctx.fillStyle = tCol; ctx.fill();
    ctx.fillStyle = tCol; ctx.font = `700 ${Math.round(7.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(`T = ${Core.fmtVi(T_K, 0)} K`, barX, barY + barH + 2 * sc);
    ctx.textAlign = 'right';
    ctx.fillText(`v_nhiệt ≈ ${Core.fmtVi(vRel, 2)}×`, barX + barW, barY + barH + 2 * sc);

    const footMap = {
      solid: 'Lực liên kết RẤT MẠNH · V, hình dạng xác định',
      melting: 'Rắn + Lỏng cùng tồn tại · Nhiệt độ 0°C KHÔNG ĐỔI',
      liquid: 'Lực liên kết TRUNG BÌNH · V xác định, không cố định dạng',
      boiling: 'Hóa hơi trong lòng & mặt thoáng · Nhiệt độ 100°C KHÔNG ĐỔI',
      gas: 'Lực liên kết RẤT YẾU · Chiếm toàn bộ thể tích bình'
    };
    ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(8.1 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(footMap[stateType] || footMap.solid, box.x + box.w * 0.5, box.y + box.h - 4 * sc, box.w - 10 * sc);
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 700, h = obj.h || 420;
    const sc = Math.min(w / 700, h / 420);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};
    const T_K = p.tempC + 273.15;

    Rend.drawFrame(ctx, w, h, '🧊 THM01 — Cấu trúc chất (Rắn – Lỏng – Khí) & Sự chuyển thể (Bài 1)', th, sc, `t = ${Core.fmtVi(p.tempC, 0)} °C (${Core.fmtVi(T_K, 0)} K)`);

    if (p.viewMode === 'compare3') {
      const gap = 10 * sc;
      const cw = (w - 32 * sc - gap * 2) / 3;
      const ch = h - 130 * sc;
      drawChamber(ctx, { x: 16 * sc, y: 46 * sc, w: cw, h: ch }, 'solid', t, p.showBonds, th, sc, p.tempC);
      drawChamber(ctx, { x: 16 * sc + cw + gap, y: 46 * sc, w: cw, h: ch }, 'liquid', t, p.showBonds, th, sc, p.tempC);
      drawChamber(ctx, { x: 16 * sc + (cw + gap) * 2, y: 46 * sc, w: cw, h: ch }, 'gas', t, p.showBonds, th, sc, p.tempC);
    } else {
      const stType = p.tempC < 0 ? 'solid' : (p.tempC === 0 ? 'melting' : (p.tempC < 100 ? 'liquid' : (p.tempC === 100 ? 'boiling' : 'gas')));
      const ch = h - 130 * sc;
      drawChamber(ctx, { x: 16 * sc, y: 46 * sc, w: w * 0.49, h: ch }, stType, t, p.showBonds, th, sc, p.tempC);
      // Center vertical thermometer between chamber and diagram
      drawThermometer(ctx, 16 * sc + w * 0.495, 52 * sc, 26 * sc, ch - 12 * sc, p.tempC, th, sc);

      // Right: Phase transition arrow diagram
      const rx = w * 0.58, ry = 46 * sc, rw = w - rx - 16 * sc, rh = ch;
      ctx.save();
      Rend.roundRectPath(ctx, rx, ry, rw, rh, 8 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill();
      ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();
      const boxes = [
        { k: 'solid', y: ry + 34 * sc, lbl: 'RẮN (< 0°C)', col: th.primary, active: stType === 'solid' || stType === 'melting' },
        { k: 'liquid', y: ry + rh * 0.5, lbl: 'LỎNG (0–100°C)', col: th.tertiary, active: stType === 'liquid' || stType === 'melting' || stType === 'boiling' },
        { k: 'gas', y: ry + rh - 34 * sc, lbl: 'KHÍ / HƠI (> 100°C)', col: th.secondary, active: stType === 'gas' || stType === 'boiling' }
      ];
      boxes.forEach((b) => {
        const act = b.active;
        Rend.roundRectPath(ctx, rx + 20 * sc, b.y - 16 * sc, rw - 40 * sc, 32 * sc, 7 * sc);
        ctx.fillStyle = act ? b.col : th.bg; ctx.fill();
        ctx.strokeStyle = b.col; ctx.lineWidth = (act ? 2.4 : 1.3) * sc; ctx.stroke();
        ctx.fillStyle = act ? th.bg : th.text; ctx.font = `800 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.lbl, rx + rw * 0.5, b.y);
      });
      Rend.drawVectorArrow(ctx, rx + rw * 0.34, boxes[0].y + 18 * sc, rx + rw * 0.34, boxes[1].y - 18 * sc, { color: stType === 'melting' ? '#FACC15' : th.danger, sc, lineWidth: stType === 'melting' ? 2.8 : 1.8, label: 'Nóng chảy (+Q)', labelAtMid: true, labelDx: -40, labelDy: 0, halo: th.halo });
      Rend.drawVectorArrow(ctx, rx + rw * 0.66, boxes[1].y - 18 * sc, rx + rw * 0.66, boxes[0].y + 18 * sc, { color: th.primary, sc, label: 'Đông đặc (-Q)', labelAtMid: true, labelDx: 40, labelDy: 0, halo: th.halo });
      Rend.drawVectorArrow(ctx, rx + rw * 0.34, boxes[1].y + 18 * sc, rx + rw * 0.34, boxes[2].y - 18 * sc, { color: stType === 'boiling' ? '#FACC15' : th.danger, sc, lineWidth: stType === 'boiling' ? 2.8 : 1.8, label: 'Hóa hơi (+Q)', labelAtMid: true, labelDx: -40, labelDy: 0, halo: th.halo });
      Rend.drawVectorArrow(ctx, rx + rw * 0.66, boxes[2].y - 18 * sc, rx + rw * 0.66, boxes[1].y + 18 * sc, { color: th.primary, sc, label: 'Ngưng tụ (-Q)', labelAtMid: true, labelDx: 40, labelDy: 0, halo: th.halo });
      ctx.restore();
    }

    if (layers.showResults !== false) {
      const phStr = p.tempC < 0
        ? 'THỂ RẮN (Nước đá)'
        : (p.tempC === 0
          ? 'ĐANG NÓNG CHẢY / ĐÔNG ĐẶC (0°C — Rắn + Lỏng cùng tồn tại)'
          : (p.tempC < 100
            ? 'THỂ LỎNG (Bay hơi bề mặt tăng khi t tăng)'
            : (p.tempC === 100
              ? 'ĐANG SÔI (100°C — Hóa hơi trong lòng & mặt thoáng)'
              : 'THỂ KHÍ / HƠI (Chuyển động nhiệt rất nhanh)')));
      Rend.drawReadout(ctx, 16 * sc, h - 66 * sc, w - 32 * sc, [
        { text: `Trạng thái nước ở ${Core.fmtVi(p.tempC, 0)} °C (${Core.fmtVi(T_K, 0)} K, p = 1 atm): ${phStr}`, color: tempToColor(p.tempC, th), bold: true },
        { text: `Ghi nhớ SGK: Nhiệt độ càng cao, các phân tử chuyển động nhiệt càng nhanh (v_nhiệt ∝ √T). Khi đang chuyển thể, nhiệt độ chất kết tinh KHÔNG ĐỔI!`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'viewMode', label: 'Chế độ (So sánh 3 thể / Đun chuyển thể)', defaultBasic: true },
    { id: 'tempC', label: 'Nhiệt độ nước (°C)', defaultBasic: true },
    { id: 'tempPresets', label: 'Mốc nhiệt độ nhanh (-20° · 0° · 25° · 100° · 130°)', defaultBasic: true },
    { id: 'showBonds', label: 'Hiện liên kết mạng tinh thể', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('viewMode')) {
      body.appendChild(ui.createSelectChips('Chế độ quan sát', [
        { key: 'compare3', label: 'So sánh 3 thể' },
        { key: 'single_heat', label: 'Đun chuyển thể' }
      ], p.viewMode, (k) => { commit(); obj.params.viewMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('tempC')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Nhiệt độ t', min: -30, max: 140, step: 5, value: p.tempC, unit: '°C',
        onCommit: commit, onChange: (v) => { obj.params.tempC = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('tempPresets')) {
      body.appendChild(ui.createSelectChips('Mốc nhiệt độ nhanh', [
        { key: '-20', label: '-20°C' },
        { key: '0', label: '0°C' },
        { key: '25', label: '25°C' },
        { key: '100', label: '100°C' },
        { key: '130', label: '130°C' }
      ], String(Math.round(p.tempC)), (k) => {
        commit();
        obj.params.tempC = Number(k);
        helpers.redraw();
        helpers.rerenderPanel();
      }, 5));
    }
    if (visibleIds.has('showBonds')) {
      body.appendChild(ui.createToggleBtn(p.showBonds ? '🔗 Liên kết tinh thể: BẬT' : '🔗 Liên kết tinh thể: TẮT', p.showBonds, () => {
        commit(); obj.params.showBonds = !obj.params.showBonds; helpers.redraw(); helpers.rerenderPanel();
      }, '#0284C7'));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🧊 THM01: Cấu trúc chất & Sự chuyển thể', minW: 500, minH: 320, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
