/**
 * GAS05 — Các bài toán thực tiễn kinh điển Khí lí tưởng (VL12 Bài 9–13)
 * 3 switchable high-yield exam setups:
 *  1. Ống thủy tinh giam cột thủy ngân Hg (Xoay góc α từ −90° dốc ngược đến +90° thẳng đứng!)
 *  2. Bọt khí nổi từ đáy hồ lên mặt thoáng (Kéo độ sâu H -> V & bán kính R nở to!)
 *  3. Khinh khí cầu (Đun nóng khí bên trong -> ρ_in < ρ_out -> Lực nâng Archimedes!)
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12GasSolver) || (typeof require === 'function' ? require('../gas_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Gas, Rend, Ser) {
  'use strict';

  const ID = 'gas05_mercury_tube_bubble';
  const SHAPE_ID = 'vl12_gas_05_mercury_tube_bubble';

  function validateParams(raw) {
    const p = {
      subMode: 'mercury',
      // Mercury tube
      p0CmHg: 76, hHgCm: 16, lHorizCm: 20, tiltDeg: 90,
      // Air bubble
      depthM: 20, rBottomMm: 2.0,
      // Hot air balloon
      volM3: 400, tOutC: 20, tInC: 100,
      ...(raw || {})
    };
    if (!['mercury', 'bubble', 'balloon'].includes(p.subMode)) p.subMode = 'mercury';
    p.p0CmHg = Core.clamp(p.p0CmHg, 72, 78);
    p.hHgCm = Core.clamp(p.hHgCm, 4, 28);
    p.lHorizCm = Core.clamp(p.lHorizCm, 10, 30);
    p.tiltDeg = Core.clamp(p.tiltDeg, -90, 90);
    p.depthM = Core.clamp(p.depthM, 0, 50);
    p.rBottomMm = Core.clamp(p.rBottomMm, 1.0, 5.0);
    p.volM3 = Core.clamp(p.volM3, 100, 1500);
    p.tOutC = Core.clamp(p.tOutC, 0, 40);
    p.tInC = Core.clamp(p.tInC, p.tOutC + 10, 180);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 520, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: true, time: 0, tMax: 6, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'mercury' }, true); Core.resetTime(obj); }
  function step(obj, dt) {
    const adv = Core.stepTime(obj, dt);
    if (adv && obj.isRunning) {
      const p = Core.syncParamsInPlace(obj, validateParams);
      const frac = ((obj.time / (obj.tMax || 6)) % 1 + 1) % 1;
      if (p.subMode === 'mercury') p.tiltDeg = Math.round(90 * Math.cos(Core.TWO_PI * frac));
      else if (p.subMode === 'balloon') p.tInC = Math.round(40 + 120 * (0.5 - 0.5 * Math.cos(Core.TWO_PI * frac)));
      // For 'bubble' mode, keep lake depth p.depthM fixed while obj.time animates the bubble rising from bottom to surface!
    }
    return adv;
  }

  function drawMercuryMode(ctx, w, h, sc, p, th) {
    const res = Gas.evalMercuryTube(p.p0CmHg, p.hHgCm, p.lHorizCm, p.tiltDeg);
    const cx = w * 0.36, cy = h * 0.45;
    const rad = Core.degToRad(p.tiltDeg); // +90 -> open UP, 0 -> open RIGHT, -90 -> open DOWN
    const tubeLen = 195 * sc, tubeW = 26 * sc;
    const pxPerCm = tubeLen / 52;
    const gasPx = Math.min(tubeLen * 0.65, res.lGas * pxPerCm);
    const hgPx = Math.min(tubeLen * 0.30, res.h * pxPerCm);

    ctx.save();
    // Horizon dashed reference
    ctx.strokeStyle = th.guide; ctx.setLineDash([4 * sc, 4 * sc]); ctx.lineWidth = 1.2 * sc;
    ctx.beginPath(); ctx.moveTo(cx - 120 * sc, cy); ctx.lineTo(cx + 120 * sc, cy); ctx.stroke();
    ctx.setLineDash([]);

    ctx.translate(cx, cy);
    // Rotate so angle=+90 points UP (-PI/2 in canvas), 0 points RIGHT (0), -90 points DOWN (+PI/2)
    ctx.rotate(-rad);
    const xStart = -tubeLen * 0.5;
    // Air column trapped at closed bottom end (xStart .. xStart + gasPx)
    ctx.fillStyle = th.isTv3 ? 'rgba(255,213,79,0.28)' : 'rgba(56,189,248,0.28)';
    ctx.fillRect(xStart, -tubeW * 0.5, gasPx, tubeW);
    // Mercury plug
    ctx.fillStyle = th.isTv3 ? '#FF9800' : '#94A3B8';
    ctx.fillRect(xStart + gasPx, -tubeW * 0.5, hgPx, tubeW);
    ctx.strokeStyle = th.text; ctx.lineWidth = 1 * sc;
    ctx.strokeRect(xStart + gasPx, -tubeW * 0.5, hgPx, tubeW);
    // Glass tube outline (closed left, open right)
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    ctx.moveTo(xStart + tubeLen, -tubeW * 0.5);
    ctx.lineTo(xStart, -tubeW * 0.5);
    ctx.lineTo(xStart, tubeW * 0.5);
    ctx.lineTo(xStart + tubeLen, tubeW * 0.5);
    ctx.stroke();

    ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Hg', xStart + gasPx + hgPx * 0.5, 0);
    ctx.fillStyle = th.primary;
    ctx.fillText(`ℓ=${Core.fmtVi(res.lGas, 1)}`, xStart + gasPx * 0.5, 0);
    ctx.restore();

    // Right comparison card of the 3 classic orientations
    const rUp = Gas.evalMercuryTube(p.p0CmHg, p.hHgCm, p.lHorizCm, 90);
    const rHz = Gas.evalMercuryTube(p.p0CmHg, p.hHgCm, p.lHorizCm, 0);
    const rDn = Gas.evalMercuryTube(p.p0CmHg, p.hHgCm, p.lHorizCm, -90);
    Rend.drawReadout(ctx, w * 0.60, 56 * sc, w * 0.37, [
      { text: `Ống nghiêng góc α = ${Core.fmtVi(p.tiltDeg, 0)}°`, color: th.accent, bold: true },
      { text: `p = p₀ + h·sinα = ${Core.fmtVi(res.pGas, 1)} cmHg`, color: th.primary, bold: true },
      { text: `ℓ = p₀·ℓ₀ / p = ${Core.fmtVi(res.lGas, 2)} cm`, color: th.tertiary, bold: true },
      { text: `────────────────────`, color: th.muted },
      { text: `• Đứng (miệng lên, +90°): p = ${Core.fmtVi(rUp.pGas, 0)} cmHg, ℓ = ${Core.fmtVi(rUp.lGas, 1)} cm`, color: th.text },
      { text: `• Nằm ngang (0°): p = ${Core.fmtVi(rHz.pGas, 0)} cmHg, ℓ = ${Core.fmtVi(rHz.lGas, 1)} cm`, color: th.text },
      { text: `• Dốc ngược (−90°): p = ${Core.fmtVi(rDn.pGas, 0)} cmHg, ℓ = ${Core.fmtVi(rDn.lGas, 1)} cm`, color: th.text }
    ], th, sc);

    return [
      { text: `Bài toán ống thủy ngân đẳng nhiệt:  p_khí = p₀ + h·sinα = ${Core.fmtVi(p.p0CmHg, 0)} + ${Core.fmtVi(p.hHgCm, 0)}·sin(${p.tiltDeg}°) = ${Core.fmtVi(res.pGas, 1)} cmHg`, color: th.accent, bold: true },
      { text: `Áp dụng Boyle: p·ℓ = p₀·ℓ₀ ⇒ Chiều dài cột khí ℓ = ${Core.fmtVi(res.lGas, 2)} cm (dốc ngược áp suất giảm nên cột khí DÀI RA!).`, color: th.text }
    ];
  }

  function drawBubbleMode(ctx, w, h, sc, p, th, t, tMax) {
    const p0 = 1e5, rhoW = 1000, g = 10;
    const H = p.depthM;
    const res = Gas.evalAirBubble(H, p0, rhoW, g, p.rBottomMm);
    const lakeX = 24 * sc, lakeY = 58 * sc, lakeW = w * 0.52, lakeH = h - 148 * sc;
    ctx.save();
    const grad = ctx.createLinearGradient(0, lakeY, 0, lakeY + lakeH);
    grad.addColorStop(0, th.isTv3 ? 'rgba(255,213,79,0.12)' : 'rgba(56,189,248,0.22)');
    grad.addColorStop(1, th.isTv3 ? 'rgba(255,152,0,0.28)' : 'rgba(3,105,161,0.52)');
    ctx.fillStyle = grad; ctx.fillRect(lakeX, lakeY, lakeW, lakeH);
    ctx.strokeStyle = th.primary; ctx.lineWidth = 2 * sc; ctx.strokeRect(lakeX, lakeY, lakeW, lakeH);

    // Depth ticks 0..50m
    for (let d = 0; d <= 50; d += 10) {
      const yy = lakeY + (d / 50) * lakeH;
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1 * sc;
      ctx.beginPath(); ctx.moveTo(lakeX, yy); ctx.lineTo(lakeX + lakeW, yy); ctx.stroke();
      ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(8.6 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(`${d} m`, lakeX + 6 * sc, yy + (d === 0 ? 8 : -7) * sc);
    }

    // Lakebed dashed marker at current depth H
    const bottomY = lakeY + (H / 50) * lakeH;
    ctx.strokeStyle = th.accent; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([5 * sc, 3 * sc]);
    ctx.beginPath(); ctx.moveTo(lakeX, bottomY); ctx.lineTo(lakeX + lakeW, bottomY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(8.2 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(`Đáy hồ h = ${Core.fmtVi(H, 1)} m`, lakeX + lakeW - 6 * sc, bottomY - 2 * sc);

    // Helper: exact Boyle radius at depth z (0 <= z <= H): R(z) = R_đáy * cbrt((p0 + rho*g*H) / (p0 + rho*g*z))
    const pBottom = p0 + rhoW * g * H;
    const baseRPx = Core.clamp(p.rBottomMm * 4.5, 7, 13) * sc;
    const bubbleAtDepth = (z) => {
      const pZ = p0 + rhoW * g * Math.max(0, z);
      const volScale = pBottom / pZ;
      const radScale = Math.cbrt(volScale);
      const rr = Core.clamp(baseRPx * radScale, 6 * sc, 28 * sc);
      const rawY = lakeY + (z / 50) * lakeH;
      const yy = Core.clamp(rawY, lakeY + rr + 2 * sc, lakeY + lakeH - rr - 2 * sc);
      return { z, pZ, volScale, radScale, rMm: p.rBottomMm * radScale, rr, yy };
    };

    const drawSingleBubble = (cx, b, isActive) => {
      ctx.save();
      const bGrad = ctx.createRadialGradient(cx - b.rr * 0.3, b.yy - b.rr * 0.3, b.rr * 0.1, cx, b.yy, b.rr);
      if (isActive) {
        bGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
        bGrad.addColorStop(0.55, th.isTv3 ? 'rgba(255,213,79,0.52)' : 'rgba(251,146,60,0.42)');
        bGrad.addColorStop(1, th.isTv3 ? 'rgba(255,152,0,0.72)' : 'rgba(234,88,12,0.55)');
      } else {
        bGrad.addColorStop(0, 'rgba(255,255,255,0.65)');
        bGrad.addColorStop(1, 'rgba(186,230,253,0.22)');
      }
      ctx.fillStyle = bGrad;
      ctx.beginPath(); ctx.arc(cx, b.yy, b.rr, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = isActive ? th.accent : th.primary;
      ctx.lineWidth = (isActive ? 2.4 : 1.4) * sc;
      ctx.stroke();
      // Subtle specular highlight dot inside bubble
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(cx - b.rr * 0.32, b.yy - b.rr * 0.32, Math.max(1.5 * sc, b.rr * 0.18), 0, Core.TWO_PI); ctx.fill();
      ctx.restore();
    };

    // Rising bubble strobe snapshots from bottom (z = H, SMALL) up to surface (z = 0, LARGE!)
    const bx = lakeX + lakeW * 0.46;
    if (H > 0.5) {
      // Clean upward direction arrow to the left of bubbles with zero label overlap
      const bBot = bubbleAtDepth(H);
      const bTop = bubbleAtDepth(0);
      if (bBot.yy - bTop.yy > 24 * sc) {
        const arrX = bx - 24 * sc;
        Rend.drawVectorArrow(ctx, arrX, bBot.yy, arrX, bTop.yy + 4 * sc, {
          color: th.tertiary, sc, lineWidth: 1.8, label: 'Nổi lên (p ↓, V ↑)', labelAtMid: true, labelDx: -52, labelDy: 0, halo: th.halo
        });
      }
      for (let k = 0; k <= 4; k++) {
        const zCur = H * (1 - k / 4); // k=0 -> z=H (đáy, nhỏ nhất), k=4 -> z=0 (mặt thoáng, lớn nhất!)
        const b = bubbleAtDepth(zCur);
        drawSingleBubble(bx, b, false);
        if (k === 0 || k === 4) {
          ctx.fillStyle = k === 4 ? th.secondary : th.primary;
          ctx.font = `700 ${Math.round(8.2 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          const lbl = k === 0
            ? `Đáy: R₀ = ${Core.fmtVi(b.rMm, 1)} mm`
            : `Mặt thoáng: R = ${Core.fmtVi(b.rMm, 2)} mm`;
          const ly = k === 0 ? Math.min(lakeY + lakeH - 10 * sc, b.yy + 11 * sc) : b.yy;
          ctx.fillText(lbl, bx + b.rr + 8 * sc, ly);
        }
      }
    }

    // Active animated bubble rising smoothly from z = H -> z = 0 as t goes 0 -> tMax
    const prog = Core.clamp(Core.safeNum(t, 0) / Math.max(0.2, Core.safeNum(tMax, 6)), 0, 1);
    const zLive = H * (1 - prog);
    const bLive = bubbleAtDepth(zLive);
    drawSingleBubble(bx, bLive, true);
    if (prog > 0.02 && prog < 0.98) {
      ctx.fillStyle = th.accent;
      ctx.font = `800 ${Math.round(8.4 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(`z=${Core.fmtVi(zLive, 1)}m · R=${Core.fmtVi(bLive.rMm, 2)}mm (${Core.fmtVi(bLive.volScale, 2)}V₀)`, bx + bLive.rr + 7 * sc, bLive.yy);
    }
    ctx.restore();

    Rend.drawReadout(ctx, lakeX + lakeW + 14 * sc, 58 * sc, w - lakeX - lakeW - 30 * sc, [
      { text: `Bọt khí nổi từ độ sâu h = ${Core.fmtVi(H, 1)} m`, color: th.accent, bold: true },
      { text: `Áp suất mặt thoáng: p₀ = 10⁵ Pa`, color: th.text },
      { text: `Áp suất ở đáy: p = p₀ + ρgh = ${Core.fmtVi(res.pBottom / 1e5, 2)}·10⁵ Pa`, color: th.primary, bold: true },
      { text: `Thể tích nở ra: V_mặt / V_đáy = ${Core.fmtVi(res.volRatio, 2)} lần`, color: th.tertiary, bold: true },
      { text: `Bán kính tăng: R_mặt / R_đáy = ∛(${Core.fmtVi(res.volRatio, 2)}) = ${Core.fmtVi(res.radRatio, 2)}`, color: th.secondary, bold: true },
      { text: `R_đáy = ${Core.fmtVi(p.rBottomMm, 1)} mm → R_mặt = ${Core.fmtVi(res.rSurfaceMm, 2)} mm`, color: th.text }
    ], th, sc);

    return [
      { text: `Bọt khí đẳng nhiệt (T = const):  p₀·V_mặt = (p₀ + ρgh)·V_đáy  ⇒  V tăng ${Core.fmtVi(res.volRatio, 2)} lần, bán kính R tăng ${Core.fmtVi(res.radRatio, 2)} lần!`, color: th.accent, bold: true },
      { text: `Càng nổi lên gần mặt thoáng, áp suất nước p(z) = p₀ + ρgz càng giảm ⇒ bọt khí NỞ TO DẦN theo R(z) = R_đáy·∛(p_đáy / p(z)).`, color: th.text }
    ];
  }

  function drawBalloonMode(ctx, w, h, sc, p, th) {
    const res = Gas.evalHotAirBalloon(p.volM3, p.tOutC, p.tInC);
    const cx = w * 0.28;
    const liftFrac = Core.clamp(res.liftKg / 350, 0, 1);
    const cy = (195 - liftFrac * 70) * sc;
    const r = 56 * sc;

    ctx.save();
    // Balloon envelope
    const grad = ctx.createRadialGradient(cx, cy - 10 * sc, 6 * sc, cx, cy, r);
    grad.addColorStop(0, th.accent);
    grad.addColorStop(1, th.danger);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.85, Math.PI * 0.15, false);
    ctx.lineTo(cx + 16 * sc, cy + r + 14 * sc); ctx.lineTo(cx - 16 * sc, cy + r + 14 * sc); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.6 * sc; ctx.stroke();

    // Flame burner & basket
    ctx.fillStyle = '#FACC15';
    ctx.beginPath(); ctx.moveTo(cx - 7 * sc, cy + r + 26 * sc); ctx.lineTo(cx, cy + r + 10 * sc); ctx.lineTo(cx + 7 * sc, cy + r + 26 * sc); ctx.closePath(); ctx.fill();
    ctx.fillStyle = th.secondary;
    ctx.fillRect(cx - 18 * sc, cy + r + 28 * sc, 36 * sc, 20 * sc);
    ctx.strokeStyle = th.text; ctx.strokeRect(cx - 18 * sc, cy + r + 28 * sc, 36 * sc, 20 * sc);

    // Buoyancy arrow up
    Rend.drawVectorArrow(ctx, cx, cy - r - 4 * sc, cx, cy - r - 38 * sc, { color: th.tertiary, sc, label: `F_A = ${Core.fmtVi(res.liftN, 0)} N`, labelDx: 54, labelDy: 6, halo: th.halo });
    ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`t_trong = ${p.tInC}°C`, cx, cy);
    ctx.restore();

    Rend.drawReadout(ctx, w * 0.52, 58 * sc, w * 0.44, [
      { text: `Khinh khí cầu vỏ hở (p_trong = p_ngoài = 1 atm)`, color: th.accent, bold: true },
      { text: `Thể tích vỏ cầu: V = ${Core.fmtVi(res.V, 0)} m³`, color: th.text },
      { text: `Ngoài (${p.tOutC}°C = ${res.Tout} K): ρ_ngoài = ${Core.fmtVi(res.rhoOut, 3)} kg/m³`, color: th.primary },
      { text: `Trong (${p.tInC}°C = ${res.Tin} K): ρ_trong = ${Core.fmtVi(res.rhoIn, 3)} kg/m³`, color: th.danger },
      { text: `Tải trọng tối đa nâng được: m_max = V(ρ_ng − ρ_tr)`, color: th.tertiary, bold: true },
      { text: `⇒ m_max = ${Core.fmtVi(res.liftKg, 1)} kg  (Lực nâng ${Core.fmtVi(res.liftN, 0)} N)`, color: th.accent, bold: true }
    ], th, sc);

    return [
      { text: `Nguyên lí khinh khí cầu: Khi đốt nóng khí bên trong, khí dãn nở tràn bớt ra ngoài ⇒ ρ_trong = pM/(RT_trong) giảm!`, color: th.accent, bold: true },
      { text: `Lực đẩy Ác-si-mét thắng trọng lượng khí trong cầu một lượng F_nâng = V·(ρ_ngoài − ρ_trong)·g = ${Core.fmtVi(res.liftN, 0)} N.`, color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 440;
    const sc = Math.min(w / 720, h / 440);
    const layers = obj.layers || {};

    const subTitles = {
      mercury: '🧪 GAS05 — Ống thủy ngân giam khí (Xoay góc α · Bài 9)',
      bubble: '🫧 GAS05 — Bọt khí nổi từ đáy hồ lên mặt thoáng (Bài 9)',
      balloon: '🎈 GAS05 — Khinh khí cầu & Khối lượng riêng chất khí (Bài 11)'
    };
    Rend.drawFrame(ctx, w, h, subTitles[p.subMode], th, sc, p.subMode.toUpperCase());

    let lines;
    if (p.subMode === 'mercury') lines = drawMercuryMode(ctx, w, h, sc, p, th);
    else if (p.subMode === 'bubble') lines = drawBubbleMode(ctx, w, h, sc, p, th, obj.time, obj.tMax);
    else lines = drawBalloonMode(ctx, w, h, sc, p, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chọn bài toán thực tiễn (3 dạng)', defaultBasic: true },
    { id: 'tiltDeg', label: 'Góc nghiêng ống thủy ngân α (°)', defaultBasic: true },
    { id: 'hHgCm', label: 'Chiều dài cột thủy ngân h (cm)', defaultBasic: true },
    { id: 'depthM', label: 'Độ sâu đáy hồ h (m)', defaultBasic: true },
    { id: 'tInC', label: 'Nhiệt độ trong khinh khí cầu (°C)', defaultBasic: true },
    { id: 'lHorizCm', label: 'Chiều dài khí nằm ngang ℓ₀ (cm)', defaultBasic: false },
    { id: 'volM3', label: 'Thể tích khinh khí cầu V (m³)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình thực tiễn', [
        { key: 'mercury', label: '🧪 Ống Hg' },
        { key: 'bubble', label: '🫧 Bọt khí' },
        { key: 'balloon', label: '🎈 Khinh khí cầu' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 3));
    }
    if (p.subMode === 'mercury') {
      if (visibleIds.has('tiltDeg')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Góc nghiêng α', min: -90, max: 90, step: 5, value: p.tiltDeg, unit: '°',
          onCommit: commit, onChange: (v) => { obj.params.tiltDeg = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('hHgCm')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Cột Hg (h)', min: 4, max: 28, step: 1, value: p.hHgCm, unit: 'cm',
          onCommit: commit, onChange: (v) => { obj.params.hHgCm = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('lHorizCm')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Cột khí ngang ℓ₀', min: 10, max: 30, step: 1, value: p.lHorizCm, unit: 'cm',
          onCommit: commit, onChange: (v) => { obj.params.lHorizCm = v; helpers.redraw(); }
        }));
      }
    } else if (p.subMode === 'bubble') {
      if (visibleIds.has('depthM')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Độ sâu hồ h', min: 0, max: 50, step: 1, value: p.depthM, unit: 'm',
          onCommit: commit, onChange: (v) => { obj.params.depthM = v; helpers.redraw(); }
        }));
      }
    } else {
      if (visibleIds.has('tInC')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Nhiệt độ khí trong', min: 35, max: 180, step: 5, value: p.tInC, unit: '°C',
          onCommit: commit, onChange: (v) => { obj.params.tInC = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('volM3')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Thể tích cầu V', min: 100, max: 1500, step: 50, value: p.volM3, unit: 'm³',
          onCommit: commit, onChange: (v) => { obj.params.volM3 = v; helpers.redraw(); }
        }));
      }
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🧪 GAS05: Ống thủy ngân, Bọt khí & Khinh khí cầu', minW: 520, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
