/**
 * MAG02 — Lực từ F = BIl·sinα, Cân dòng điện (H.15.2), Thanh trượt trên ray, Dây treo & Lực Lorentz (VL12 Bài 15)
 * 4 switchable high-yield setups:
 *  1. Cân dòng điện SGK (H.15.2) — đo cảm ứng từ B bằng cân điện tử (Δm = ±BIl sinα / g)
 *  2. Thanh dẫn MN trượt trên ray (nghiêng góc β) với đủ vectơ P, N, F_từ, F_ms!
 *  3. Đoạn dây treo nghiêng góc θ trong từ trường thẳng đứng (tanθ = BIl / mg)!
 *  4. Hạt mang điện chuyển động tròn đều dưới lực Lorentz (R = mv / |q|B)!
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

  const ID = 'mag02_lorentz_balance_rails';
  const SHAPE_ID = 'vl12_mag_02_lorentz_balance_rails';

  function validateParams(raw) {
    const p = {
      subMode: 'balance', B_T: 0.4, currentA: 3.0, lenM: 0.15, alphaDeg: 90,
      massGram: 25, inclineDeg: 25, qSign: 1, v1e6: 2.0, ...(raw || {})
    };
    if (!['balance', 'rails', 'hanging', 'lorentz'].includes(p.subMode)) p.subMode = 'balance';
    p.B_T = Core.clamp(p.B_T, 0.05, 2.0);
    p.currentA = Core.clamp(p.currentA, -12, 12);
    p.lenM = Core.clamp(p.lenM, 0.05, 0.6);
    p.alphaDeg = Core.clamp(p.alphaDeg, 0, 180);
    p.massGram = Core.clamp(p.massGram, 5, 100);
    p.inclineDeg = Core.clamp(p.inclineDeg, 0, 45);
    p.qSign = p.qSign < 0 ? -1 : 1;
    p.v1e6 = Core.clamp(p.v1e6, 0.5, 6.0);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 520, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 6, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'balance' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawBalance(ctx, w, h, sc, p, th) {
    const res = Mag.evalCurrentBalance(p.B_T, p.currentA, p.lenM, p.alphaDeg, 150, 9.8);
    const cx = w * 0.36, baseY = h - 122 * sc;
    ctx.save();
    // Electronic digital scale
    Rend.roundRectPath(ctx, cx - 92 * sc, baseY, 184 * sc, 42 * sc, 7 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.6 * sc; ctx.stroke();
    // LCD screen
    ctx.fillStyle = '#0F172A'; ctx.fillRect(cx - 56 * sc, baseY + 8 * sc, 112 * sc, 24 * sc);
    ctx.fillStyle = '#4ADE80'; ctx.font = `800 ${Math.round(13 * sc)}px monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${res.scaleReadGram.toFixed(2)} g`, cx, baseY + 20 * sc);

    // U-magnet sitting on scale pan
    const magY = baseY - 94 * sc;
    ctx.fillStyle = th.isTv3 ? '#FF9800' : '#EF4444'; ctx.fillRect(cx - 66 * sc, magY, 26 * sc, 80 * sc);
    ctx.fillStyle = th.isTv3 ? '#475569' : '#2563EB'; ctx.fillRect(cx + 40 * sc, magY, 26 * sc, 80 * sc);
    ctx.fillStyle = th.muted; ctx.fillRect(cx - 66 * sc, magY + 72 * sc, 132 * sc, 18 * sc);
    ctx.fillStyle = '#FFF'; ctx.font = `800 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText('N', cx - 53 * sc, magY + 22 * sc);
    ctx.fillText('S', cx + 53 * sc, magY + 22 * sc);

    // Horizontal B arrows N -> S
    for (let y = magY + 14 * sc; y <= magY + 56 * sc; y += 18 * sc) {
      Rend.drawVectorArrow(ctx, cx - 36 * sc, y, cx + 36 * sc, y, { color: th.primary, sc, lineWidth: 1.5 });
    }
    // Current-carrying wire bar suspended across gap
    const wy = magY + 34 * sc;
    ctx.strokeStyle = th.accent; ctx.lineWidth = 5 * sc;
    ctx.beginPath(); ctx.moveTo(cx - 10 * sc, wy - 44 * sc); ctx.lineTo(cx - 10 * sc, wy);
    ctx.lineTo(cx + 10 * sc, wy); ctx.lineTo(cx + 10 * sc, wy - 44 * sc); ctx.stroke();
    ctx.fillStyle = th.danger; ctx.beginPath(); ctx.arc(cx, wy, 7 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = '#FFF'; ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(p.currentA >= 0 ? '⊗' : '⊙', cx, wy + 0.5);

    // Force vectors on wire and reaction on magnet
    const fLen = Core.clamp(res.F * 95, 18, 65) * sc;
    if (Math.abs(p.currentA) > 0.05 && res.F > 1e-4) {
      const wireDir = res.sign > 0 ? -1 : 1; // Wire feels UP when magnet pushed DOWN
      Rend.drawVectorArrow(ctx, cx, wy, cx, wy + wireDir * fLen, { color: th.tertiary, sc, label: 'F_từ (lên dây)', labelDx: 52, halo: th.halo });
      Rend.drawVectorArrow(ctx, cx, baseY - 12 * sc, cx, baseY - 12 * sc - wireDir * fLen * 0.75, { color: th.danger, sc, label: 'F\' (đè cân)', labelDx: -50, halo: th.halo });
    }
    ctx.restore();

    Rend.drawReadout(ctx, w * 0.62, 54 * sc, w * 0.35, [
      { text: 'Cân dòng điện (SGK H.15.2)', color: th.accent, bold: true },
      { text: `B = ${Core.fmtVi(p.B_T, 2)} T,  I = ${Core.fmtVi(p.currentA, 1)} A`, color: th.primary },
      { text: `ℓ = ${Core.fmtVi(p.lenM * 100, 0)} cm,  α = ${p.alphaDeg}°`, color: th.text },
      { text: `F = B·|I|·ℓ·sinα = ${Core.fmtVi(res.F, 3)} N`, color: th.tertiary, bold: true },
      { text: `Δm = ±F/g = ${res.dMassGram >= 0 ? '+' : ''}${Core.fmtVi(res.dMassGram, 2)} g`, color: th.danger, bold: true },
      { text: `Cân chỉ: ${Core.fmtVi(res.scaleReadGram, 2)} g (m₀ = 150 g)`, color: th.accent }
    ], th, sc);

    return [
      { text: `Đo cảm ứng từ B bằng cân dòng điện:  B = F / (I·ℓ·sinα) = (|Δm|·g) / (I·ℓ·sinα) = ${Core.fmtVi(p.B_T, 2)} T`, color: th.accent, bold: true },
      { text: `Quy tắc bàn tay trái: Đảo chiều dòng I (từ + sang −) làm lực từ F đổi chiều ⇒ số chỉ cân đổi từ tăng (+Δm) sang giảm (−Δm)!`, color: th.text }
    ];
  }

  function drawRails(ctx, w, h, sc, p, th) {
    const rad = Core.degToRad(p.inclineDeg);
    const mKg = p.massGram * 1e-3, g = 9.8;
    const P = mKg * g;
    const F = Math.abs(p.B_T * p.currentA * p.lenM);
    const Psin = P * Math.sin(rad);
    const Fup = F * Math.cos(rad) * (p.currentA >= 0 ? 1 : -1); // Horizontal B? Let's use vertical B so F is horizontal!
    const netSlope = Fup - Psin;

    const x0 = 64 * sc, y0 = h - 115 * sc, Lr = 250 * sc;
    const x1 = x0 + Lr * Math.cos(rad), y1 = y0 - Lr * Math.sin(rad);
    const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5;

    ctx.save();
    // Vertical uniform B field arrows pointing UP
    for (let i = 0; i < 6; i++) {
      const bx = x0 + (i / 5) * Lr * Math.cos(rad);
      Rend.drawVectorArrow(ctx, bx, y0 - 15 * sc, bx, 64 * sc, { color: th.primary, sc, lineWidth: 1.2, dashed: true });
    }
    // Inclined rail triangle
    ctx.strokeStyle = th.axis; ctx.lineWidth = 3 * sc;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, y0); ctx.closePath(); ctx.stroke();
    // Conducting rod cross-section at midpoint
    ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(mx, my - 9 * sc, 9 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.text; ctx.lineWidth = 1.6 * sc; ctx.stroke();
    ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.currentA >= 0 ? '⊙' : '⊗', mx, my - 9 * sc);

    // Force vectors P, N, F_từ
    const fSc = 180 * sc;
    const rx = mx, ry = my - 9 * sc;
    Rend.drawVectorArrow(ctx, rx, ry, rx, ry + Core.clamp(P * fSc, 28, 72), { color: th.danger, sc, label: 'P', labelDx: -14, halo: th.halo });
    const nx = -Math.sin(rad), ny = -Math.cos(rad);
    Rend.drawVectorArrow(ctx, rx, ry, rx + nx * 48 * sc, ry + ny * 48 * sc, { color: th.primary, sc, label: 'N', labelDx: -12, halo: th.halo });
    const fDir = p.currentA >= 0 ? 1 : -1;
    Rend.drawVectorArrow(ctx, rx, ry, rx + fDir * Core.clamp(F * fSc, 22, 82), ry, { color: th.tertiary, sc, label: 'F_từ', labelDy: -12, halo: th.halo });
    ctx.restore();

    Rend.drawReadout(ctx, w * 0.56, 56 * sc, w * 0.40, [
      { text: `Thanh MN trên ray nghiêng β = ${p.inclineDeg}° (B thẳng đứng)`, color: th.accent, bold: true },
      { text: `Trọng lượng: P = mg = ${Core.fmtVi(P, 3)} N`, color: th.danger },
      { text: `Thành phần trượt xuống: P·sinβ = ${Core.fmtVi(Psin, 3)} N`, color: th.text },
      { text: `Lực từ ngang: F = BIl = ${Core.fmtVi(F, 3)} N`, color: th.tertiary, bold: true },
      { text: `Chiếu lên ray: F_từ·cosβ − P·sinβ = ${Core.fmtVi(netSlope, 3)} N`, color: th.primary, bold: true },
      { text: Math.abs(netSlope) < 0.01 ? '⇒ Thanh ĐỨNG YÊN CÂN BẰNG!' : (netSlope > 0 ? '⇒ Thanh trượt LÊN dốc!' : '⇒ Thanh trượt XUỐNG dốc!'), color: th.accent, bold: true }
    ], th, sc);

    return [
      { text: `Điều kiện thanh cân bằng trên ray nghiêng không ma sát (B thẳng đứng):  B·I·ℓ·cosβ = m·g·sinβ  ⇒  I_cb = mg·tanβ / (Bℓ)`, color: th.accent, bold: true },
      { text: `Giá trị I cân bằng hiện tại: I_cb = ${Core.fmtVi((P * Math.tan(rad)) / Math.max(1e-5, p.B_T * p.lenM), 2)} A (thử kéo thanh I về đúng mức này!).`, color: th.text }
    ];
  }

  function drawHanging(ctx, w, h, sc, p, th) {
    const res = Mag.evalHangingWire(p.B_T, p.currentA, p.lenM, p.massGram, 9.8);
    const pivotX = w * 0.30, pivotY = 66 * sc, ropeL = 165 * sc;
    const sgn = p.currentA >= 0 ? 1 : -1;
    const bx = pivotX + sgn * ropeL * Math.sin(res.thetaRad);
    const by = pivotY + ropeL * Math.cos(res.thetaRad);

    ctx.save();
    // Vertical B arrows pointing UP
    for (let i = -2; i <= 2; i++) {
      Rend.drawVectorArrow(ctx, pivotX + i * 44 * sc, h - 102 * sc, pivotX + i * 44 * sc, 72 * sc, { color: th.primary, sc, lineWidth: 1.2, dashed: true });
    }
    // Ceiling & vertical reference
    ctx.strokeStyle = th.axis; ctx.lineWidth = 3 * sc;
    ctx.beginPath(); ctx.moveTo(pivotX - 60 * sc, pivotY); ctx.lineTo(pivotX + 60 * sc, pivotY); ctx.stroke();
    ctx.strokeStyle = th.guide; ctx.setLineDash([4 * sc, 4 * sc]); ctx.lineWidth = 1.2 * sc;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(pivotX, pivotY + ropeL + 20 * sc); ctx.stroke();
    ctx.setLineDash([]);

    // String & wire cross-section
    ctx.strokeStyle = th.text; ctx.lineWidth = 2.2 * sc;
    ctx.beginPath(); ctx.moveTo(pivotX, pivotY); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(bx, by, 10 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = th.bg; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sgn > 0 ? '⊙' : '⊗', bx, by);

    // P, F_từ, T vectors
    Rend.drawVectorArrow(ctx, bx, by, bx, by + 56 * sc, { color: th.danger, sc, label: 'P', labelDx: -14, halo: th.halo });
    Rend.drawVectorArrow(ctx, bx, by, bx + sgn * Core.clamp(56 * Math.tan(res.thetaRad), 14, 85) * sc, by, { color: th.tertiary, sc, label: 'F_từ', labelDy: -12, halo: th.halo });
    Rend.drawVectorArrow(ctx, bx, by, bx - sgn * 45 * Math.sin(res.thetaRad) * sc, by - 45 * Math.cos(res.thetaRad) * sc, { color: th.secondary, sc, label: '2T', labelDx: -16, halo: th.halo });
    ctx.restore();

    Rend.drawReadout(ctx, w * 0.56, 56 * sc, w * 0.40, [
      { text: 'Đoạn dây treo lệch góc θ trong từ trường B', color: th.accent, bold: true },
      { text: `Trọng lượng: P = mg = ${Core.fmtVi(res.P, 3)} N`, color: th.danger },
      { text: `Lực từ ngang: F = BIl = ${Core.fmtVi(res.F, 3)} N`, color: th.tertiary, bold: true },
      { text: `Góc lệch dây treo: tanθ = F / P = ${Core.fmtVi(res.F / res.P, 3)}`, color: th.primary, bold: true },
      { text: `⇒ θ = ${Core.fmtVi(res.thetaDeg, 1)}°`, color: th.accent, bold: true },
      { text: `Lực căng mỗi dây treo: T = √(P² + F²)/2 = ${Core.fmtVi(res.tensionEach, 3)} N`, color: th.text }
    ], th, sc);

    return [
      { text: `Cân bằng dây treo:  tanθ = F_từ / P = B·|I|·ℓ / (m·g)  ⇒  θ = ${Core.fmtVi(res.thetaDeg, 1)}°`, color: th.accent, bold: true },
      { text: `Tăng cường độ dòng I hoặc cảm ứng từ B thì dây bị đẩy lệch ra xa phương thẳng đứng hơn.`, color: th.text }
    ];
  }

  function drawLorentz(ctx, w, h, sc, p, t, th) {
    const res = Mag.evalLorentzCircle(p.qSign, p.v1e6, p.B_T, 1.0);
    const box = { x: 20 * sc, y: 48 * sc, w: w * 0.56, h: h - 138 * sc };
    const cx = box.x + box.w * 0.5, cy = box.y + box.h * 0.5;
    const Rpx = Core.clamp(res.R_cm * 12, 26, Math.min(box.w, box.h) * 0.40);
    const omegaVis = (p.qSign > 0 ? -1 : 1) * (1.2 + p.B_T * 1.4); // +q in B⊗ bends CCW!
    const ang = omegaVis * t;
    const px = cx + Rpx * Math.cos(ang), py = cy + Rpx * Math.sin(ang);

    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.stroke();
    Rend.drawBFieldGrid(ctx, box.x + 8 * sc, box.y + 8 * sc, box.w - 16 * sc, box.h - 16 * sc, true, th, sc, 6, 4);

    // Circular orbit
    ctx.strokeStyle = th.accent; ctx.lineWidth = 2.2 * sc; ctx.setLineDash([5 * sc, 4 * sc]);
    ctx.beginPath(); ctx.arc(cx, cy, Rpx, 0, Core.TWO_PI); ctx.stroke(); ctx.setLineDash([]);

    // Particle + velocity tangent v + centripetal Lorentz force f_L
    const vAng = ang + (p.qSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    Rend.drawVectorArrow(ctx, px, py, px + 36 * Math.cos(vAng) * sc, py + 36 * Math.sin(vAng) * sc, { color: th.tertiary, sc, label: 'v', halo: th.halo });
    Rend.drawVectorArrow(ctx, px, py, px + (cx - px) * 0.48, py + (cy - py) * 0.48, { color: th.danger, sc, label: 'f_L', halo: th.halo });
    ctx.fillStyle = p.qSign > 0 ? th.danger : th.primary;
    ctx.beginPath(); ctx.arc(px, py, 8 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = '#FFF'; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.qSign > 0 ? '+' : '−', px, py);
    ctx.restore();

    Rend.drawReadout(ctx, box.x + box.w + 14 * sc, 56 * sc, w - box.x - box.w - 30 * sc, [
      { text: `Lực Lorentz (B ⊗ đi vào mặt phẳng)`, color: th.accent, bold: true },
      { text: `Hạt: ${p.qSign > 0 ? 'Proton (q > 0) → quay ngược chiều KĐH' : 'Hạt âm (q < 0) → quay cùng chiều KĐH'}`, color: p.qSign > 0 ? th.danger : th.primary, bold: true },
      { text: `v = ${Core.fmtVi(p.v1e6, 1)}·10⁶ m/s,  B = ${Core.fmtVi(p.B_T, 2)} T`, color: th.text },
      { text: `Bán kính quỹ đạo: R = mv / (|q|B)`, color: th.tertiary, bold: true },
      { text: `⇒ R = ${Core.fmtVi(res.R_cm, 2)} cm`, color: th.accent, bold: true },
      { text: `Tần số Cyclotron: f = ${Core.fmtVi(res.f_MHz, 2)} MHz`, color: th.text }
    ], th, sc);

    return [
      { text: `Lực Lorentz luôn vuông góc với v đóng vai trò lực hướng tâm:  f_L = |q|vB = mv²/R  ⇒  R = mv / (|q|B) = ${Core.fmtVi(res.R_cm, 2)} cm`, color: th.accent, bold: true },
      { text: `Chú ý: Chu kì quay T = 2πm / (|q|B) KHÔNG phụ thuộc vào vận tốc v của hạt (nguyên lí máy gia tốc Cyclotron!).`, color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 440;
    const sc = Math.min(w / 720, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const titles = {
      balance: '⚖ MAG02 — Cân dòng điện đo cảm ứng từ B (SGK H.15.2 · Bài 15)',
      rails: '📐 MAG02 — Thanh dẫn MN trên mặt phẳng nghiêng trong từ trường B',
      hanging: '🪢 MAG02 — Đoạn dây treo nghiêng góc θ trong từ trường B',
      lorentz: '🌀 MAG02 — Hạt mang điện quay tròn dưới lực Lorentz (R = mv/|q|B)'
    };
    Rend.drawFrame(ctx, w, h, titles[p.subMode], th, sc, `B = ${Core.fmtVi(p.B_T, 2)} T`);

    let lines;
    if (p.subMode === 'balance') lines = drawBalance(ctx, w, h, sc, p, th);
    else if (p.subMode === 'rails') lines = drawRails(ctx, w, h, sc, p, th);
    else if (p.subMode === 'hanging') lines = drawHanging(ctx, w, h, sc, p, th);
    else lines = drawLorentz(ctx, w, h, sc, p, t, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chọn bài toán lực từ (4 mô hình)', defaultBasic: true },
    { id: 'B_T', label: 'Cảm ứng từ B (T)', defaultBasic: true },
    { id: 'currentA', label: 'Cường độ dòng điện I (A, có dấu)', defaultBasic: true },
    { id: 'qSign', label: 'Dấu điện tích hạt q (+ / −)', defaultBasic: true },
    { id: 'inclineDeg', label: 'Góc nghiêng mặt phẳng ray β (°)', defaultBasic: false },
    { id: 'alphaDeg', label: 'Góc hợp giữa I và B (α°)', defaultBasic: false },
    { id: 'massGram', label: 'Khối lượng thanh / dây m (g)', defaultBasic: false },
    { id: 'v1e6', label: 'Vận tốc hạt v (×10⁶ m/s)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Lực từ', [
        { key: 'balance', label: '⚖ Cân dòng điện' },
        { key: 'rails', label: '📐 Thanh ray nghiêng' },
        { key: 'hanging', label: '🪢 Dây treo lệch θ' },
        { key: 'lorentz', label: '🌀 Lực Lorentz' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('B_T')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Cảm ứng từ B', min: 0.05, max: 2.0, step: 0.05, value: p.B_T, unit: 'T',
        onCommit: commit, onChange: (v) => { obj.params.B_T = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('currentA') && p.subMode !== 'lorentz') {
      body.appendChild(ui.createTouchSlider({
        label: 'Dòng điện I (âm = đảo chiều)', min: -12, max: 12, step: 0.5, value: p.currentA, unit: 'A',
        onCommit: commit, onChange: (v) => { obj.params.currentA = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('qSign') && p.subMode === 'lorentz') {
      body.appendChild(ui.createSelectChips('Dấu điện tích q', [
        { key: '1', label: '➕ Dương (+q)' },
        { key: '-1', label: '➖ Âm (−q)' }
      ], String(p.qSign), (k) => { commit(); obj.params.qSign = parseInt(k, 10); helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('inclineDeg') && p.subMode === 'rails') {
      body.appendChild(ui.createTouchSlider({
        label: 'Góc nghiêng ray β', min: 0, max: 45, step: 5, value: p.inclineDeg, unit: '°',
        onCommit: commit, onChange: (v) => { obj.params.inclineDeg = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('alphaDeg') && p.subMode === 'balance') {
      body.appendChild(ui.createTouchSlider({
        label: 'Góc α = (I, B)', min: 0, max: 180, step: 5, value: p.alphaDeg, unit: '°',
        onCommit: commit, onChange: (v) => { obj.params.alphaDeg = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('massGram') && (p.subMode === 'rails' || p.subMode === 'hanging')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khối lượng thanh m', min: 5, max: 100, step: 5, value: p.massGram, unit: 'g',
        onCommit: commit, onChange: (v) => { obj.params.massGram = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('v1e6') && p.subMode === 'lorentz') {
      body.appendChild(ui.createTouchSlider({
        label: 'Vận tốc hạt v', min: 0.5, max: 6.0, step: 0.5, value: p.v1e6, unit: '×10⁶ m/s',
        onCommit: commit, onChange: (v) => { obj.params.v1e6 = v; helpers.redraw(); }
      }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚖ MAG02: Lực từ, Cân dòng điện, Ray & Lorentz', minW: 520, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
