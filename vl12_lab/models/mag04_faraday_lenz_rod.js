/**
 * MAG04 — Định luật Lenz, Thanh dẫn MN trượt trên ray (e_c = Bℓv) & Đồ thị xung B(t) → e_c(t) (VL12 Bài 16)
 * 3 switchable high-yield exam labs:
 *  1. Nam châm xuyên cuộn dây — phân tích từng bước chiều B₀, ΔΦ, B_c (ngược hay cùng B₀) và dòng i_c!
 *  2. Thanh dẫn MN trượt trên 2 ray có điện trở R (e_c = Bℓv, I_c = e_c/R, lực từ cản Lenz F_cản = B²ℓ²v/R)!
 *  3. Bài toán đồ thị B(t) gấp khúc 3 giai đoạn (Tăng đều → Không đổi → Giảm đều) ⇒ Đồ thị xung vuông e_c(t)!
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

  const ID = 'mag04_faraday_lenz_rod';
  const SHAPE_ID = 'vl12_mag_04_faraday_lenz_rod';

  function validateParams(raw) {
    const p = {
      subMode: 'lenz', flipNS: false, magDir: 1,
      B_T: 0.5, rodLenM: 0.4, rodVel: 5.0, resOhm: 4.0,
      bPeakT: 0.6, S_cm2: 200, turnsN: 100, ...(raw || {})
    };
    if (!['lenz', 'rod', 'graph_Bt'].includes(p.subMode)) p.subMode = 'lenz';
    p.flipNS = Boolean(p.flipNS);
    p.magDir = p.magDir < 0 ? -1 : 1;
    p.B_T = Core.clamp(p.B_T, 0.1, 2.0);
    p.rodLenM = Core.clamp(p.rodLenM, 0.1, 1.5);
    p.rodVel = Core.clamp(p.rodVel, -12, 12);
    p.resOhm = Core.clamp(p.resOhm, 1, 25);
    p.bPeakT = Core.clamp(p.bPeakT, 0.2, 2.0);
    p.S_cm2 = Core.clamp(p.S_cm2, 50, 500);
    p.turnsN = Math.round(Core.clamp(p.turnsN, 10, 500));
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 450;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 350,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0.4, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'lenz' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawLenzMode(ctx, w, h, sc, p, t, th) {
    const cy = h * 0.43;
    const cyc = ((t / 2.0) % 1 + 1) % 1;
    const approach = p.magDir > 0;
    const magX = (approach ? (115 + cyc * 105) : (220 - cyc * 105)) * sc;
    const coilX = 365 * sc;
    // Right face of magnet facing coil: N if !flipNS (so B0 points RIGHT +1), S if flipNS (so B0 points LEFT -1)
    const b0Sign = p.flipNS ? -1 : 1;
    // If approaching: ΔΦ > 0 => B_c opposes B_0 (-b0Sign); if retreating: ΔΦ < 0 => B_c aids B_0 (+b0Sign)!
    const bcSign = approach ? -b0Sign : b0Sign;

    ctx.save();
    // Draw coil + galvanometer
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = th.secondary; ctx.lineWidth = 3 * sc;
      ctx.beginPath(); ctx.ellipse(coilX + i * 11 * sc, cy, 14 * sc, 52 * sc, 0, 0, Core.TWO_PI); ctx.stroke();
    }
    Rend.drawGalvanometer(ctx, coilX + 30 * sc, cy + 92 * sc, 28 * sc, bcSign * 0.78, 'G', th, sc);
    // Connecting wires coil -> G
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.8 * sc;
    ctx.beginPath(); ctx.moveTo(coilX, cy + 52 * sc); ctx.lineTo(coilX, cy + 92 * sc); ctx.lineTo(coilX + 2 * sc, cy + 92 * sc);
    ctx.moveTo(coilX + 55 * sc, cy + 52 * sc); ctx.lineTo(coilX + 58 * sc, cy + 92 * sc); ctx.stroke();

    // Magnet (N on right when !flipNS => drawBarMagnet flipNS = !p.flipNS)
    Rend.drawBarMagnet(ctx, magX, cy, 112 * sc, 34 * sc, !p.flipNS, th, sc);

    // Motion arrow v
    Rend.drawVectorArrow(ctx, magX, cy - 34 * sc, magX + (approach ? 48 : -48) * sc, cy - 34 * sc, { color: th.accent, sc, label: approach ? 'v (Lại gần)' : 'v (Ra xa)', halo: th.halo });
    // B₀ (external) and B_c (induced) vectors at coil
    Rend.drawVectorArrow(ctx, coilX + 28 * sc, cy - 12 * sc, coilX + 28 * sc + b0Sign * 56 * sc, cy - 12 * sc, { color: th.primary, sc, label: 'B₀', labelDy: -10, halo: th.halo });
    Rend.drawVectorArrow(ctx, coilX + 28 * sc, cy + 16 * sc, coilX + 28 * sc + bcSign * 56 * sc, cy + 16 * sc, { color: th.danger, sc, label: 'B_c (Lenz)', labelDy: 14, halo: th.halo });
    ctx.restore();

    const facePole = bcSign < 0 ? 'Cực BẮC (N) — ĐẨY lại!' : 'Cực NAM (S) — HÚT lại!';
    const poleActual = approach ? `Mặt đối diện sinh CÙNG CỰC (${p.flipNS ? 'S' : 'N'}) để ĐẨY chống lại!` : `Mặt đối diện sinh KHÁC CỰC (${p.flipNS ? 'N' : 'S'}) để HÚT giữ lại!`;
    Rend.drawReadout(ctx, w * 0.62, 50 * sc, w * 0.35, [
      { text: '4 Bước xác định chiều i_c (Lenz):', color: th.accent, bold: true },
      { text: `B1. Cực đối diện: ${p.flipNS ? 'Nam (S)' : 'Bắc (N)'} ⇒ B₀ hướng ${b0Sign > 0 ? 'SANG PHẢI →' : 'SANG TRÁI ←'}`, color: th.primary },
      { text: `B2. Nam châm ${approach ? 'LẠI GẦN ⇒ Φ TĂNG' : 'RA XA ⇒ Φ GIẢM'}`, color: th.text },
      { text: `B3. Do đó B_c ${approach ? 'NGƯỢC CHIỀU' : 'CÙNG CHIỀU'} B₀ (${bcSign > 0 ? '→' : '←'})`, color: th.danger, bold: true },
      { text: `B4. Nắm tay phải ⇒ ${poleActual}`, color: th.tertiary, bold: true },
      { text: `Mặt trái cuộn dây là: ${facePole.split('—')[0]}`, color: th.accent }
    ], th, sc);

    return [
      { text: `Định luật Lenz: Dòng điện cảm ứng có chiều sao cho từ trường cảm ứng B_c CHỐNG LẠI sự biến thiên từ thông ban đầu!`, color: th.accent, bold: true },
      { text: `Mẹo nhớ nhanh: "Lại gần thì ĐẨY (sinh cùng cực), Ra xa thì HÚT (sinh khác cực)!"`, color: th.text }
    ];
  }

  function drawRodMode(ctx, w, h, sc, p, t, th) {
    const res = Mag.evalSlidingRod(p.B_T, p.rodLenM, p.rodVel, p.resOhm);
    const box = { x: 24 * sc, y: 54 * sc, w: w * 0.56, h: h - 146 * sc };
    const railTop = box.y + 42 * sc, railBot = box.y + box.h - 42 * sc;
    const xL = box.x + 36 * sc, xR = box.x + box.w - 20 * sc;
    const frac = (((0.45 + (p.rodVel * 0.04) * t) % 0.72) + 0.72) % 0.72;
    const rodX = xL + 46 * sc + frac * (xR - xL - 70 * sc);

    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.stroke();
    Rend.drawBFieldGrid(ctx, xL + 10 * sc, railTop + 8 * sc, xR - xL - 16 * sc, railBot - railTop - 16 * sc, true, th, sc, 6, 3);

    // U-rails + left resistor R
    ctx.strokeStyle = th.axis; ctx.lineWidth = 3 * sc;
    ctx.beginPath(); ctx.moveTo(xR, railTop); ctx.lineTo(xL, railTop); ctx.lineTo(xL, railBot); ctx.lineTo(xR, railBot); ctx.stroke();
    // Resistor box on left wire
    ctx.fillStyle = th.secondary; ctx.fillRect(xL - 8 * sc, (railTop + railBot) * 0.5 - 24 * sc, 16 * sc, 48 * sc);
    ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('R', xL, (railTop + railBot) * 0.5);

    // Sliding rod MN
    ctx.strokeStyle = th.accent; ctx.lineWidth = 6 * sc;
    ctx.beginPath(); ctx.moveTo(rodX, railTop - 8 * sc); ctx.lineTo(rodX, railBot + 8 * sc); ctx.stroke();
    ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText('M', rodX, railTop - 18 * sc); ctx.fillText('N', rodX, railBot + 18 * sc);

    if (Math.abs(p.rodVel) > 0.1) {
      const sgn = p.rodVel > 0 ? 1 : -1;
      const midY = (railTop + railBot) * 0.5;
      Rend.drawVectorArrow(ctx, rodX, midY - 14 * sc, rodX + sgn * 48 * sc, midY - 14 * sc, { color: th.tertiary, sc, label: 'v', halo: th.halo });
      Rend.drawVectorArrow(ctx, rodX, midY + 14 * sc, rodX - sgn * 42 * sc, midY + 14 * sc, { color: th.danger, sc, label: 'F_cản', halo: th.halo });
      // Induced current arrow along rod (B⊗, v right -> current N->M UP!)
      Rend.drawVectorArrow(ctx, rodX - 14 * sc, midY + sgn * 28 * sc, rodX - 14 * sc, midY - sgn * 28 * sc, { color: th.accent, sc, label: 'i_c', labelDx: -12, halo: th.halo });
    }
    ctx.restore();

    Rend.drawReadout(ctx, box.x + box.w + 14 * sc, 54 * sc, w - box.x - box.w - 30 * sc, [
      { text: 'Thanh dẫn MN trượt trên ray (B ⊗)', color: th.accent, bold: true },
      { text: `B = ${Core.fmtVi(res.B, 2)} T,  ℓ = ${Core.fmtVi(res.L, 2)} m,  v = ${Core.fmtVi(res.v, 1)} m/s`, color: th.text },
      { text: `Suất điện động: |e_c| = B·ℓ·|v| = ${Core.fmtVi(res.ec, 2)} V`, color: th.primary, bold: true },
      { text: `Dòng cảm ứng (R = ${Core.fmtVi(res.R, 1)} Ω): I_c = ${Core.fmtVi(res.Ic, 2)} A`, color: th.tertiary, bold: true },
      { text: `Lực từ cản (Lenz): F_từ = B·I_c·ℓ = ${Core.fmtVi(res.F_lenz, 3)} N`, color: th.danger, bold: true },
      { text: `Công suất tỏa nhiệt trên R: P = ${Core.fmtVi(res.P_joule, 2)} W`, color: th.accent }
    ], th, sc);

    return [
      { text: `Thanh MN chuyển động cắt đường sức:  |e_c| = B·ℓ·v = ${Core.fmtVi(res.ec, 2)} V  |  I_c = e_c/R = ${Core.fmtVi(res.Ic, 2)} A`, color: th.accent, bold: true },
      { text: `Bảo toàn năng lượng: Công suất cơ cần kéo đều thanh P_kéo = F_cản·v = ${Core.fmtVi(res.F_lenz * Math.abs(res.v), 2)} W = Công suất tỏa nhiệt I_c²R!`, color: th.text }
    ];
  }

  function drawGraphBtMode(ctx, w, h, sc, p, t, th) {
    // 3-stage piecewise B(t) over [0..4s]: [0..1s] 0 -> Bpeak; [1..2.5s] const Bpeak; [2.5..4s] Bpeak -> 0
    const S = p.S_cm2 * 1e-4, N = p.turnsN, Bpk = p.bPeakT;
    const e1 = -N * S * (Bpk / 1.0); // [0..1s]
    const e2 = 0;                     // [1..2.5s]
    const e3 = -N * S * (-Bpk / 1.5); // [2.5..4s]
    const tCur = t % 4.0;
    const bCur = tCur < 1.0 ? Bpk * tCur : (tCur < 2.5 ? Bpk : Bpk * (4.0 - tCur) / 1.5);
    const eCur = tCur < 1.0 ? e1 : (tCur < 2.5 ? e2 : e3);

    const gw = (w - 44 * sc) * 0.5, gh = h - 144 * sc;
    const bPts = [{ x: 0, y: 0 }, { x: 1.0, y: Bpk }, { x: 2.5, y: Bpk }, { x: 4.0, y: 0 }];
    const ePts = [
      { x: 0, y: e1 }, { x: 0.99, y: e1 }, { x: 1.01, y: 0 }, { x: 2.49, y: 0 }, { x: 2.51, y: e3 }, { x: 4.0, y: e3 }
    ];
    const eLim = Math.max(1, Math.ceil(Math.abs(e1) * 1.35));

    Rend.drawPlot(ctx, { x: 16 * sc, y: 48 * sc, w: gw, h: gh }, [{ points: bPts, color: th.primary, lineWidth: 2.6 }], {
      sc, theme: th, xMin: 0, xMax: 4.0, yMin: 0, yMax: Math.ceil(Bpk * 1.25 * 10) / 10,
      cursorX: tCur, title: '1. Đồ thị B(t) (T) — 3 giai đoạn: Tăng → Đều → Giảm', xLabel: 't (s)',
      dots: [{ x: tCur, y: bCur, color: th.accent, r: 5 }]
    });
    Rend.drawPlot(ctx, { x: 28 * sc + gw, y: 48 * sc, w: gw, h: gh }, [{ points: ePts, color: th.danger, lineWidth: 2.6 }], {
      sc, theme: th, xMin: 0, xMax: 4.0, yMin: -eLim, yMax: eLim,
      cursorX: tCur, title: '2. Đồ thị e_c(t) = −N·S·ΔB/Δt (V) — Xung vuông!', xLabel: 't (s)',
      dots: [{ x: tCur, y: eCur, color: th.tertiary, r: 5 }]
    });

    return [
      { text: `Đoạn [0–1s]: B tăng đều ⇒ e_c = ${Core.fmtVi(e1, 2)} V  |  Đoạn [1–2,5s]: B không đổi ⇒ e_c = 0 V  |  Đoạn [2,5–4s]: B giảm ⇒ e_c = +${Core.fmtVi(e3, 2)} V`, color: th.accent, bold: true },
      { text: `Bí kíp thi THPT: Hệ số góc ΔB/Δt càng lớn (đoạn dốc hơn) thì độ lớn |e_c| càng lớn; đoạn nằm ngang thì e_c = 0!`, color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 450;
    const sc = Math.min(w / 740, h / 450);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const titles = {
      lenz: '🧲 MAG04 — Định luật Lenz xác định chiều dòng điện cảm ứng (Bài 16)',
      rod: '⚡ MAG04 — Thanh dẫn MN trượt trên 2 ray trong từ trường (e_c = Bℓv)',
      graph_Bt: '📈 MAG04 — Đồ thị B(t) gấp khúc ⇒ Đồ thị xung vuông e_c(t)'
    };
    Rend.drawFrame(ctx, w, h, titles[p.subMode], th, sc, p.subMode.toUpperCase());

    let lines;
    if (p.subMode === 'lenz') lines = drawLenzMode(ctx, w, h, sc, p, t, th);
    else if (p.subMode === 'rod') lines = drawRodMode(ctx, w, h, sc, p, t, th);
    else lines = drawGraphBtMode(ctx, w, h, sc, p, t, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chọn dạng bài Cảm ứng điện từ (3 dạng)', defaultBasic: true },
    { id: 'magDir', label: 'Chiều chuyển động nam châm (Lại gần / Ra xa)', defaultBasic: true },
    { id: 'flipNS', label: 'Đảo cực nam châm (N / S hướng về cuộn dây)', defaultBasic: true },
    { id: 'rodVel', label: 'Vận tốc thanh MN trượt v (m/s)', defaultBasic: true },
    { id: 'B_T', label: 'Cảm ứng từ B (T)', defaultBasic: false },
    { id: 'resOhm', label: 'Điện trở mạch R (Ω)', defaultBasic: false },
    { id: 'bPeakT', label: 'Cảm ứng từ đỉnh B_max (T)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 16', [
        { key: 'lenz', label: '🧲 Lenz (4 bước)' },
        { key: 'rod', label: '⚡ Thanh trượt' },
        { key: 'graph_Bt', label: '📈 Đồ thị B(t)' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 3));
    }
    if (p.subMode === 'lenz') {
      if (visibleIds.has('magDir')) {
        body.appendChild(ui.createSelectChips('Chuyển động nam châm', [
          { key: '1', label: '➡ Đưa LẠI GẦN' },
          { key: '-1', label: '⬅ Đưa RA XA' }
        ], String(p.magDir), (k) => { commit(); obj.params.magDir = parseInt(k, 10); helpers.redraw(); helpers.rerenderPanel(); }, 2));
      }
      if (visibleIds.has('flipNS')) {
        body.appendChild(ui.createToggleBtn(p.flipNS ? '🧭 Đang đưa cực NAM (S)' : '🧭 Đang đưa cực BẮC (N)', p.flipNS, () => {
          commit(); obj.params.flipNS = !obj.params.flipNS; helpers.redraw(); helpers.rerenderPanel();
        }, '#D97706'));
      }
    } else if (p.subMode === 'rod') {
      if (visibleIds.has('rodVel')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Vận tốc thanh v', min: -12, max: 12, step: 0.5, value: p.rodVel, unit: 'm/s',
          onCommit: commit, onChange: (v) => { obj.params.rodVel = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('B_T')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Cảm ứng từ B', min: 0.1, max: 2.0, step: 0.1, value: p.B_T, unit: 'T',
          onCommit: commit, onChange: (v) => { obj.params.B_T = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('resOhm')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Điện trở R', min: 1, max: 25, step: 1, value: p.resOhm, unit: 'Ω',
          onCommit: commit, onChange: (v) => { obj.params.resOhm = v; helpers.redraw(); }
        }));
      }
    } else {
      if (visibleIds.has('bPeakT')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Đỉnh B_max', min: 0.2, max: 2.0, step: 0.1, value: p.bPeakT, unit: 'T',
          onCommit: commit, onChange: (v) => { obj.params.bPeakT = v; helpers.redraw(); }
        }));
      }
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🧲 MAG04: Định luật Lenz, Thanh trượt & Đồ thị B(t)', minW: 540, minH: 350, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
