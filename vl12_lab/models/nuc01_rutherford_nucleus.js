/**
 * NUC01 — Thí nghiệm tán xạ hạt α Rutherford & Cấu tạo hạt nhân nguyên tử (VL12 Bài 21)
 * Mode 1: Rutherford alpha-particle Coulomb hyperbolic scattering off Gold nucleus (⁷⁹Au) with adjustable impact parameter b!
 * Mode 2: Interactive Nucleus Builder (Z protons + N neutrons -> ᴬ_Z X, isotopes & radius R = 1.2·10⁻¹⁵·A^(1/3) m)!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12NuclearSolver) || (typeof require === 'function' ? require('../nuclear_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Nuc, Rend, Ser) {
  'use strict';

  const ID = 'nuc01_rutherford_nucleus';
  const SHAPE_ID = 'vl12_nuc_01_rutherford_nucleus';
  const ELEM_SYMBOLS = ['', 'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca'];

  function validateParams(raw) {
    const p = { subMode: 'rutherford', impactB: 0.45, Z: 6, N: 6, ...(raw || {}) };
    p.subMode = p.subMode === 'builder' ? 'builder' : 'rutherford';
    p.impactB = Core.clamp(p.impactB, 0.0, 2.5);
    p.Z = Math.round(Core.clamp(p.Z, 1, 20));
    p.N = Math.round(Core.clamp(p.N, 0, 24));
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'rutherford' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function integrateCoulombRay(xStart, yIn, nx, ny, dMinPx, xMin, xMax, yMin, yMax) {
    // Exact 2D Coulomb central-force (1/r^2) integration -> smooth hyperbolic trajectory, zero kinks!
    const v0 = 4.0;
    const K = 0.5 * v0 * v0 * dMinPx;
    let x = xStart, y = yIn;
    let vx = v0, vy = 0;
    const pts = [{ x, y }];

    // Head-on (b ~ 0): slow down smoothly to turning point and bounce straight back 180 deg
    if (Math.abs(yIn - ny) < 1.2) {
      const xTurn = nx - dMinPx;
      for (let i = 1; i <= 26; i++) {
        const u = i / 26;
        pts.push({ x: xStart + (xTurn - xStart) * Math.sin(u * Math.PI * 0.5), y: yIn });
      }
      for (let i = 1; i <= 26; i++) {
        const u = i / 26;
        pts.push({ x: xTurn + (xStart - xTurn) * (1 - Math.cos(u * Math.PI * 0.5)), y: yIn + 2.2 });
      }
      return pts;
    }

    for (let iter = 0; iter < 520; iter++) {
      const dx = x - nx, dy = y - ny;
      const r2 = dx * dx + dy * dy;
      const r = Math.sqrt(r2);
      const dt = Core.clamp(r / (v0 * 14), 0.12, 1.4);

      const f1 = K / (r2 * Math.max(r, 4));
      const ax1 = f1 * dx, ay1 = f1 * dy;
      const vxHalf = vx + 0.5 * ax1 * dt;
      const vyHalf = vy + 0.5 * ay1 * dt;
      const xNext = x + vxHalf * dt;
      const yNext = y + vyHalf * dt;

      const dx2 = xNext - nx, dy2 = yNext - ny;
      const r2_2 = dx2 * dx2 + dy2 * dy2;
      const r_2 = Math.sqrt(r2_2);
      const f2 = K / (r2_2 * Math.max(r_2, 4));
      vx = vxHalf + 0.5 * f2 * dx2 * dt;
      vy = vyHalf + 0.5 * f2 * dy2 * dt;
      x = xNext; y = yNext;

      pts.push({ x, y });
      if (x > xMax || x < xMin || y < yMin || y > yMax) break;
    }
    return pts;
  }

  function drawArrowHead(ctx, pPrev, pTip, size, color, alpha) {
    const ang = Math.atan2(pTip.y - pPrev.y, pTip.x - pPrev.x);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pTip.x, pTip.y);
    ctx.lineTo(pTip.x - size * Math.cos(ang - 0.42), pTip.y - size * Math.sin(ang - 0.42));
    ctx.lineTo(pTip.x - size * Math.cos(ang + 0.42), pTip.y - size * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRutherford(ctx, w, h, sc, p, t, th) {
    const box = { x: 18 * sc, y: 46 * sc, w: w * 0.62, h: h - 134 * sc };
    const cx = box.x + box.w * 0.56, cy = box.y + box.h * 0.50;
    const dMin = 0.55;
    const scaleB = 28 * sc;
    const dMinPx = dMin * scaleB;

    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    // Clip rays inside stage box
    ctx.save();
    ctx.beginPath(); ctx.rect(box.x + 2, box.y + 2, box.w - 4, box.h - 4); ctx.clip();

    // 3 Gold atoms in a clean vertical lattice so rays NEVER cross chaotically,
    // clearly contrasting vast empty atomic space (dashed R = 50px) vs tiny dense nucleus (r = 4px)!
    const atomR = 49 * sc;
    const nuclei = [
      { x: cx, y: cy - 98 * sc, main: false },
      { x: cx, y: cy,           main: true  },
      { x: cx, y: cy + 98 * sc, main: false }
    ];

    // Subtle gold foil band
    ctx.fillStyle = 'rgba(250, 204, 21, 0.04)';
    ctx.fillRect(cx - 56 * sc, box.y + 4 * sc, 112 * sc, box.h - 8 * sc);

    // Faint dashed atomic boundaries (empty space inside Gold atoms)
    ctx.strokeStyle = th.grid; ctx.setLineDash([3 * sc, 4 * sc]); ctx.lineWidth = 1.0 * sc;
    nuclei.forEach((n) => {
      ctx.beginPath(); ctx.arc(n.x, n.y, atomR, 0, Core.TWO_PI); ctx.stroke();
    });
    ctx.setLineDash([]);

    const xStart = box.x + 12 * sc;
    const xEnd = box.x + box.w - 12 * sc;

    const drawTrajectory = (pts, color, width, alpha, showParticle, phaseOffset) => {
      if (pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      pts.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
      ctx.stroke();
      ctx.restore();

      // Arrowhead near exit showing direction of motion
      const tipIdx = pts.length - 1;
      const prevIdx = Math.max(0, tipIdx - 3);
      drawArrowHead(ctx, pts[prevIdx], pts[tipIdx], (showParticle ? 7.5 : 5.5) * sc, color, Math.min(1, alpha + 0.15));

      // Animated alpha particle dot travelling along smooth trajectory
      if (showParticle) {
        const frac = (((t * 0.45 + phaseOffset) % 1) + 1) % 1;
        const ptA = pts[Math.min(pts.length - 1, Math.floor(frac * (pts.length - 1)))];
        ctx.save();
        ctx.fillStyle = color === th.accent ? th.danger : th.accent;
        ctx.beginPath(); ctx.arc(ptA.x, ptA.y, (color === th.accent ? 4.8 : 2.8) * sc, 0, Core.TWO_PI); ctx.fill();
        ctx.restore();
      }
    };

    // Non-crossing background beam around the 3 Gold nuclei:
    // Group 1 (Majority): Straight rays through empty space
    // Group 2 (Few): Smooth gentle/moderate Coulomb deflection (above top nuc, below bottom nuc, or near center)
    const straightYs = [-132, -118, -72, -56, -40, 40, 56, 72, 118, 132];
    straightYs.forEach((dy, idx) => {
      const y = cy + dy * sc;
      const pts = [];
      for (let i = 0; i <= 30; i++) pts.push({ x: xStart + (xEnd - xStart) * (i / 30), y });
      drawTrajectory(pts, th.primary, 1.2 * sc, 0.55, true, (idx * 0.19) % 1);
    });

    // Gentle/moderate Coulomb deflections on outer nuclei (curving outward so they NEVER cross!)
    const outerDeflects = [
      { dy: -106, nuc: nuclei[0] }, // curves gently upward above top nucleus
      { dy: -88,  nuc: nuclei[0] }, // curves gently downward into empty gap
      { dy: 88,   nuc: nuclei[2] }, // curves gently upward into empty gap
      { dy: 106,  nuc: nuclei[2] }  // curves gently downward below bottom nucleus
    ];
    outerDeflects.forEach((cfg, idx) => {
      const pts = integrateCoulombRay(xStart, cy + cfg.dy * sc, cfg.nuc.x, cfg.nuc.y, 11 * sc, box.x + 4, xEnd, box.y + 4, box.y + box.h - 4);
      drawTrajectory(pts, th.primary, 1.35 * sc, 0.78, true, (idx * 0.27 + 0.1) % 1);
    });

    // Rare large-angle / backward ray on bottom side of center nucleus (if user's ray is above)
    const rarePts = integrateCoulombRay(xStart, cy + 5.5 * sc, nuclei[1].x, nuclei[1].y, dMinPx, box.x + 4, xEnd, box.y + 4, box.y + box.h - 4);
    drawTrajectory(rarePts, th.tertiary, 1.45 * sc, 0.8, true, 0.42);

    // Interactive highlighted alpha ray controlled by impact parameter b around main center nucleus
    const mainPts = integrateCoulombRay(xStart, cy - p.impactB * scaleB, nuclei[1].x, nuclei[1].y, dMinPx, box.x + 4, xEnd, box.y + 4, box.y + box.h - 4);
    drawTrajectory(mainPts, th.accent, 2.4 * sc, 1.0, true, 0);

    // Tiny dense Gold Nuclei ⁷⁹Au (+79e) — small relative to atomic radius so scale contrast is clear!
    nuclei.forEach((n) => {
      const rN = (n.main ? 4.5 : 3.4) * sc;
      const grad = ctx.createRadialGradient(n.x, n.y, 0.5 * sc, n.x, n.y, rN * 1.8);
      grad.addColorStop(0, '#FACC15'); grad.addColorStop(1, '#EA580C');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(n.x, n.y, rN, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.text; ctx.lineWidth = 0.9 * sc; ctx.stroke();
    });

    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(9.0 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('Hạt nhân Vàng (+79e)', cx + 48 * sc, cy + 16 * sc);
    ctx.restore();
    ctx.restore();

    const angRes = Nuc.evalRutherfordAngle(p.impactB, dMin);
    Rend.drawReadout(ctx, box.x + box.w + 12 * sc, 46 * sc, w - box.x - box.w - 30 * sc, [
      { text: 'Thí nghiệm tán xạ hạt α (1911)', color: th.accent, bold: true },
      { text: `Tham số va chạm: b = ${Core.fmtVi(p.impactB, 2)} (đ.v.t.đ)`, color: th.primary, bold: true },
      { text: `Góc lệch tán xạ: θ = ${Core.fmtVi(angRes.thetaDeg, 1)}°`, color: th.danger, bold: true },
      { text: '• Đa số hạt α (b lớn) đi THẲNG:', color: th.text },
      { text: '  ⇒ Nguyên tử có cấu trúc RỖNG!', color: th.text },
      { text: '• Rất ít hạt α (b ≈ 0) bật ngược 180°:', color: th.tertiary, bold: true },
      { text: '  ⇒ Điện tích (+) & khối lượng tập trung', color: th.tertiary },
      { text: '  tại HẠT NHÂN siêu nhỏ ở tâm!', color: th.tertiary }
    ], th, sc);

    return [
      { text: `Kết luận mô hình hành tinh nguyên tử Rutherford: Đường kính hạt nhân (~10⁻¹⁴ m) nhỏ hơn nguyên tử (~10⁻¹⁰ m) khoảng 10⁴ lần!`, color: th.accent, bold: true },
      { text: `Thử kéo tham số va chạm b về 0 để quan sát hạt α (+2e) bị lực đẩy Coulomb đẩy BẬT NGƯỢC 180°!`, color: th.text }
    ];
  }

  function drawBuilder(ctx, w, h, sc, p, th) {
    const A = p.Z + p.N;
    const sym = ELEM_SYMBOLS[p.Z] || 'X';
    const radRes = Nuc.evalNucleusRadius(A);
    const box = { x: 18 * sc, y: 46 * sc, w: w * 0.56, h: h - 134 * sc };
    const cx = box.x + box.w * 0.5, cy = box.y + box.h * 0.5;

    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    // Nucleus boundary sphere proportional to A^(1/3)
    const Rpx = Core.clamp(radRes.R_fm * 18, 22, 92) * sc;
    ctx.strokeStyle = th.accent; ctx.setLineDash([4 * sc, 4 * sc]); ctx.lineWidth = 1.4 * sc;
    ctx.beginPath(); ctx.arc(cx, cy, Rpx + 8 * sc, 0, Core.TWO_PI); ctx.stroke(); ctx.setLineDash([]);

    // Pack Z protons (red) & N neutrons (slate/blue) in phyllotaxis golden-angle spiral!
    const nucleons = [];
    for (let i = 0; i < A; i++) {
      // Interleave protons & neutrons evenly
      const isProton = (i * p.Z) % A < p.Z;
      nucleons.push(isProton);
    }
    const rNuc = Core.clamp(12 - A * 0.12, 6.5, 11.5) * sc;
    const golden = 2.399963;
    nucleons.forEach((isP, i) => {
      const dist = i === 0 ? 0 : Math.sqrt(i / Math.max(1, A)) * (Rpx - rNuc * 0.35);
      const ang = i * golden;
      const nx = cx + dist * Math.cos(ang), ny = cy + dist * Math.sin(ang);
      ctx.fillStyle = isP ? (th.isTv3 ? '#FF9800' : '#EF4444') : (th.isTv3 ? '#94A3B8' : '#38BDF8');
      ctx.beginPath(); ctx.arc(nx, ny, rNuc, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.bg; ctx.lineWidth = 1.1 * sc; ctx.stroke();
      ctx.fillStyle = '#FFF'; ctx.font = `800 ${Math.round(rNuc * 1.1)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(isP ? '+' : 'n', nx, ny);
    });

    // Big Nuclear Symbol ᴬ_Z X in corner of box
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(28 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(sym, box.x + 52 * sc, box.y + 42 * sc);
    ctx.font = `800 ${Math.round(13 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(String(A), box.x + 48 * sc, box.y + 30 * sc);
    ctx.fillStyle = th.danger;
    ctx.fillText(String(p.Z), box.x + 48 * sc, box.y + 52 * sc);
    ctx.restore();

    Rend.drawReadout(ctx, box.x + box.w + 12 * sc, 46 * sc, w - box.x - box.w - 30 * sc, [
      { text: `Cấu tạo hạt nhân  ${A}/${p.Z} ${sym}`, color: th.accent, bold: true },
      { text: `Số proton (điện tích +Ze): Z = ${p.Z} hạt`, color: th.danger, bold: true },
      { text: `Số neutron (không mang điện): N = ${p.N} hạt`, color: th.primary, bold: true },
      { text: `Số khối (tổng số nucleon): A = Z + N = ${A}`, color: th.tertiary, bold: true },
      { text: `Bán kính hạt nhân: R = 1,2·10⁻¹⁵·A^(1/3)`, color: th.text },
      { text: `⇒ R = ${Core.fmtVi(radRes.R_fm, 2)} fm  (${Core.fmtSci(radRes.R_m, 2)} m)`, color: th.accent, bold: true }
    ], th, sc);

    return [
      { text: `Khái niệm Đồng vị: Các hạt nhân có CÙNG số proton Z (cùng tên nguyên tố ${sym}) nhưng KHÁC số neutron N (khác số khối A)!`, color: th.accent, bold: true },
      { text: `Mật độ vật chất hạt nhân hầu như không đổi ở mọi nguyên tố vì thể tích V ∝ R³ ∝ A!`, color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const title = p.subMode === 'rutherford'
      ? '⚛ NUC01 — Thí nghiệm tán xạ hạt α Rutherford (Bài 21)'
      : '🧬 NUC01 — Xây dựng Hạt nhân nguyên tử ᴬ_Z X & Bán kính hạt nhân (Bài 21)';
    Rend.drawFrame(ctx, w, h, title, th, sc, p.subMode === 'rutherford' ? `b = ${Core.fmtVi(p.impactB, 2)}` : `A = ${p.Z + p.N}, Z = ${p.Z}`);

    const lines = p.subMode === 'rutherford'
      ? drawRutherford(ctx, w, h, sc, p, t, th)
      : drawBuilder(ctx, w, h, sc, p, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ (Tán xạ Rutherford / Xây dựng hạt nhân)', defaultBasic: true },
    { id: 'impactB', label: 'Tham số va chạm b (Tán xạ α)', defaultBasic: true },
    { id: 'Z', label: 'Số proton Z (1 – 20)', defaultBasic: true },
    { id: 'N', label: 'Số neutron N (0 – 24)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 21', [
        { key: 'rutherford', label: '🎯 Tán xạ hạt α' },
        { key: 'builder', label: '⚛ Cấu tạo ᴬ_Z X' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (p.subMode === 'rutherford') {
      if (visibleIds.has('impactB')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Khoảng cách va chạm b', min: 0, max: 2.5, step: 0.05, value: p.impactB,
          onCommit: commit, onChange: (v) => { obj.params.impactB = v; helpers.redraw(); }
        }));
      }
    } else {
      if (visibleIds.has('Z')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Số proton Z', min: 1, max: 20, step: 1, value: p.Z,
          fmt: (v) => `Z = ${v} (${ELEM_SYMBOLS[v] || 'X'})`,
          onCommit: commit, onChange: (v) => { obj.params.Z = Math.round(v); helpers.redraw(); }
        }));
      }
      if (visibleIds.has('N')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Số neutron N', min: 0, max: 24, step: 1, value: p.N,
          onCommit: commit, onChange: (v) => { obj.params.N = Math.round(v); helpers.redraw(); }
        }));
      }
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚛ NUC01: Tán xạ Rutherford & Cấu tạo hạt nhân', minW: 540, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
