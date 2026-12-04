/**
 * MAG06 — Máy biến áp, Truyền tải điện năng đi xa & Ứng dụng cảm ứng điện từ (VL12 Bài 18)
 * 3 switchable real-world applications:
 *  1. Máy biến áp (Lõi thép lá + cuộn N1/N2, U1/U2 = N1/N2, Tăng áp / Hạ áp & Hiệu suất H)
 *  2. Truyền tải điện năng đi xa (ΔP = P²R / U² — Kéo thanh U từ 22 kV → 500 kV thấy hao phí giảm 500 lần!)
 *  3. Bếp từ (Dòng điện Foucault làm nóng đáy nồi) & Đàn ghita điện (SGK H.18.4)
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

  const ID = 'mag06_transformer_grid_apps';
  const SHAPE_ID = 'vl12_mag_06_transformer_grid_apps';

  function validateParams(raw) {
    const p = {
      subMode: 'transformer',
      U1_V: 220, N1: 400, N2: 100, effPct: 100,
      P_MW: 100, U_kV: 110, R_line: 20,
      appType: 'cooker', ...(raw || {})
    };
    if (!['transformer', 'grid', 'apps'].includes(p.subMode)) p.subMode = 'transformer';
    p.U1_V = Core.clamp(p.U1_V, 20, 500);
    p.N1 = Math.round(Core.clamp(p.N1, 50, 2000));
    p.N2 = Math.round(Core.clamp(p.N2, 50, 2000));
    p.effPct = Core.clamp(p.effPct, 75, 100);
    p.P_MW = Core.clamp(p.P_MW, 10, 300);
    p.U_kV = Core.clamp(p.U_kV, 22, 500);
    p.R_line = Core.clamp(p.R_line, 5, 80);
    p.appType = p.appType === 'guitar' ? 'guitar' : 'cooker';
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 450;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 350,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 6, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'transformer' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawTransformer(ctx, w, h, sc, p, t, th) {
    const res = Mag.evalTransformer(p.U1_V, p.N1, p.N2, 50, p.effPct / 100);
    const cx = w * 0.34, cy = h * 0.44;
    const coreW = 190 * sc, coreH = 148 * sc, thick = 32 * sc;

    ctx.save();
    // Laminated iron core rectangle with hollow window
    ctx.fillStyle = th.isTv3 ? '#334155' : '#64748B';
    ctx.fillRect(cx - coreW * 0.5, cy - coreH * 0.5, coreW, coreH);
    ctx.fillStyle = th.bg;
    ctx.fillRect(cx - coreW * 0.5 + thick, cy - coreH * 0.5 + thick, coreW - thick * 2, coreH - thick * 2);
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.8 * sc;
    ctx.strokeRect(cx - coreW * 0.5, cy - coreH * 0.5, coreW, coreH);
    ctx.strokeRect(cx - coreW * 0.5 + thick, cy - coreH * 0.5 + thick, coreW - thick * 2, coreH - thick * 2);

    // Animated alternating magnetic flux loop inside iron core!
    const fluxDir = Math.sin(t * 4.5);
    ctx.strokeStyle = th.primary; ctx.lineWidth = 2.2 * sc; ctx.setLineDash([7 * sc, 5 * sc]);
    ctx.lineDashOffset = -t * 36 * sc * (fluxDir >= 0 ? 1 : -1);
    ctx.strokeRect(cx - coreW * 0.5 + thick * 0.5, cy - coreH * 0.5 + thick * 0.5, coreW - thick, coreH - thick);
    ctx.setLineDash([]);

    // Primary coil windings (left leg)
    const n1Vis = Math.round(Core.clamp(p.N1 / 120, 4, 12));
    const n2Vis = Math.round(Core.clamp(p.N2 / 120, 4, 12));
    const drawCoilLeg = (lx, nTurns, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = 3 * sc;
      for (let i = 0; i < nTurns; i++) {
        const yy = cy - 44 * sc + (i / Math.max(1, nTurns - 1)) * 88 * sc;
        ctx.beginPath(); ctx.moveTo(lx - 20 * sc, yy - 3 * sc); ctx.lineTo(lx + 20 * sc, yy + 3 * sc); ctx.stroke();
      }
    };
    drawCoilLeg(cx - coreW * 0.5 + thick * 0.5, n1Vis, th.danger);
    drawCoilLeg(cx + coreW * 0.5 - thick * 0.5, n2Vis, th.tertiary);

    ctx.fillStyle = th.danger; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(`Sơ cấp N₁=${p.N1}`, cx - coreW * 0.5 - 24 * sc, cy - 60 * sc);
    ctx.fillText(`U₁=${p.U1_V} V`, cx - coreW * 0.5 - 24 * sc, cy + 68 * sc);
    ctx.fillStyle = th.tertiary;
    ctx.fillText(`Thứ cấp N₂=${p.N2}`, cx + coreW * 0.5 + 26 * sc, cy - 60 * sc);
    ctx.fillText(`U₂=${Core.fmtVi(res.U2, 1)} V`, cx + coreW * 0.5 + 26 * sc, cy + 68 * sc);
    ctx.restore();

    const kindStr = res.N2 > res.N1 ? '🔼 MÁY TĂNG ÁP (N₂ > N₁)' : (res.N2 < res.N1 ? '🔽 MÁY HẠ ÁP (N₂ < N₁)' : '⚖ MÁY CÁCH LI (N₂ = N₁)');
    Rend.drawReadout(ctx, w * 0.61, 52 * sc, w * 0.36, [
      { text: kindStr, color: th.accent, bold: true },
      { text: `Tỉ số biến áp: k = N₂/N₁ = ${Core.fmtVi(res.k, 2)}`, color: th.primary, bold: true },
      { text: `Điện áp thứ cấp: U₂ = U₁·(N₂/N₁) = ${Core.fmtVi(res.U2, 1)} V`, color: th.tertiary, bold: true },
      { text: `Dòng điện (tải 50 Ω): I₂ = ${Core.fmtVi(res.I2, 2)} A`, color: th.text },
      { text: `Dòng sơ cấp (H = ${p.effPct}%): I₁ = ${Core.fmtVi(res.I1, 2)} A`, color: th.danger },
      { text: `Công suất tải: P₂ = ${Core.fmtVi(res.P2, 0)} W`, color: th.text }
    ], th, sc);

    return [
      { text: `Máy biến áp lí tưởng:  U₁/U₂ = N₁/N₂ = I₂/I₁  (Lõi thép ghép từ nhiều lá thép kĩ thuật điện cách điện để giảm dòng Foucault!)`, color: th.accent, bold: true },
      { text: `Lưu ý quan trọng: Máy biến áp CHỈ hoạt động với dòng điện xoay chiều (từ thông Φ biến thiên), KHÔNG dùng cho nguồn DC không đổi!`, color: th.text }
    ];
  }

  function drawGrid(ctx, w, h, sc, p, t, th) {
    const res = Mag.evalPowerGrid(p.P_MW, p.U_kV, p.R_line);
    const yMid = 138 * sc;
    ctx.save();
    // Power Plant -> Step-Up -> HV Line (R_line) -> Step-Down -> City
    const nodes = [
      { x: 54 * sc, lbl: '🏭 Nhà máy', sub: `${p.P_MW} MW`, col: th.accent },
      { x: 185 * sc, lbl: '🔼 Tăng áp', sub: `${p.U_kV} kV`, col: th.primary },
      { x: 470 * sc, lbl: '🔽 Hạ áp', sub: '220 V', col: th.tertiary },
      { x: 605 * sc, lbl: '🏙 Đô thị', sub: `${Core.fmtVi(res.P_MW - res.dP_MW, 1)} MW`, col: th.secondary }
    ];
    // High-voltage transmission lines between x=185 and x=470
    ctx.strokeStyle = res.effPct < 80 ? th.danger : th.tertiary; ctx.lineWidth = 3.2 * sc;
    ctx.beginPath(); ctx.moveTo(nodes[0].x, yMid); ctx.lineTo(nodes[3].x, yMid); ctx.stroke();
    // Animated power pulses moving left->right
    for (let k = 0; k < 4; k++) {
      const f = ((t * 0.45 + k * 0.25) % 1);
      const px = nodes[1].x + f * (nodes[2].x - nodes[1].x);
      ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(px, yMid, 4.5 * sc, 0, Core.TWO_PI); ctx.fill();
    }
    ctx.fillStyle = th.danger; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(`Đường dây R = ${p.R_line} Ω · Hao phí ΔP = ${Core.fmtVi(res.dP_MW, 2)} MW`, (nodes[1].x + nodes[2].x) * 0.5, yMid - 20 * sc);

    nodes.forEach((n) => {
      Rend.roundRectPath(ctx, n.x - 44 * sc, yMid - 26 * sc, 88 * sc, 52 * sc, 8 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = n.col; ctx.lineWidth = 2 * sc; ctx.stroke();
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(n.lbl, n.x, yMid - 8 * sc);
      ctx.fillStyle = n.col; ctx.fillText(n.sub, n.x, yMid + 11 * sc);
    });

    // Plot ΔP vs U curve (22 kV .. 500 kV) below!
    const pts = [];
    for (let u = 22; u <= 500; u += 10) {
      pts.push({ x: u, y: Mag.evalPowerGrid(p.P_MW, u, p.R_line).effPct });
    }
    Rend.drawPlot(ctx, { x: 18 * sc, y: 190 * sc, w: w - 36 * sc, h: h - 278 * sc }, [
      { points: pts, color: th.tertiary, lineWidth: 2.6 }
    ], {
      sc, theme: th, xMin: 0, xMax: 520, yMin: 0, yMax: 105,
      title: 'Hiệu suất truyền tải H(%) theo điện áp truyền tải U (kV) — Tăng U lên n lần ⇒ Hao phí ΔP giảm n² lần!',
      xLabel: 'U (kV)', dots: [{ x: p.U_kV, y: res.effPct, color: th.danger, r: 6, label: `U=${p.U_kV}kV → H=${Core.fmtVi(res.effPct, 1)}%` }], yDigits: 0
    });
    ctx.restore();

    return [
      { text: `Công suất hao phí trên đường dây:  ΔP = (P² / U²)·R = ${Core.fmtVi(res.dP_MW, 2)} MW  (I = ${Core.fmtVi(res.I_A, 0)} A  |  H = ${Core.fmtVi(res.effPct, 2)}%)`, color: th.accent, bold: true },
      { text: `Đường dây Bắc–Nam 500 kV tăng điện áp lên cao trước khi truyền đi nhằm giảm ΔP theo bình phương 1/U² (kinh tế nhất!).`, color: th.text }
    ];
  }

  function drawApps(ctx, w, h, sc, p, t, th) {
    const cx = w * 0.34, cy = h * 0.45;
    ctx.save();
    if (p.appType === 'cooker') {
      // Induction cooker: Spiral AC coil -> alternating B -> Eddy currents (Foucault) in pot bottom!
      ctx.fillStyle = th.panelBg; ctx.fillRect(cx - 115 * sc, cy + 28 * sc, 230 * sc, 36 * sc);
      ctx.strokeStyle = th.border; ctx.strokeRect(cx - 115 * sc, cy + 28 * sc, 230 * sc, 36 * sc);
      // Copper induction coil
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = th.secondary; ctx.beginPath(); ctx.arc(cx + i * 24 * sc, cy + 44 * sc, 7 * sc, 0, Core.TWO_PI); ctx.fill();
      }
      // Glass ceramic top
      ctx.fillStyle = th.primary; ctx.fillRect(cx - 120 * sc, cy + 20 * sc, 240 * sc, 8 * sc);
      // Ferromagnetic metal pot on top
      ctx.fillStyle = 'rgba(239,68,68,0.22)'; ctx.fillRect(cx - 86 * sc, cy - 62 * sc, 172 * sc, 80 * sc);
      ctx.strokeStyle = th.axis; ctx.lineWidth = 2.6 * sc; ctx.strokeRect(cx - 86 * sc, cy - 62 * sc, 172 * sc, 80 * sc);
      // Alternating B arrows + red glowing Foucault eddy ellipses in pot bottom!
      const dir = Math.sin(t * 5) >= 0 ? 1 : -1;
      for (let i = -2; i <= 2; i++) {
        Rend.drawVectorArrow(ctx, cx + i * 30 * sc, cy + 32 * sc, cx + i * 30 * sc, cy + 32 * sc - dir * 56 * sc, { color: th.primary, sc, lineWidth: 1.5 });
      }
      ctx.strokeStyle = th.danger; ctx.lineWidth = 2.4 * sc;
      ctx.beginPath(); ctx.ellipse(cx, cy + 8 * sc, 64 * sc, 10 * sc, 0, 0, Core.TWO_PI); ctx.stroke();
      ctx.fillStyle = th.danger; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText('Dòng Foucault làm NÓNG trực tiếp đáy nồi!', cx, cy - 26 * sc);
    } else {
      // Electric Guitar Pickup (SGK H.18.4): Vibrating steel string magnetizes -> induces AC in pickup coil!
      const vib = Math.sin(t * 14) * 9 * sc;
      ctx.strokeStyle = th.accent; ctx.lineWidth = 3 * sc;
      ctx.beginPath(); ctx.moveTo(cx - 135 * sc, cy - 42 * sc); ctx.quadraticCurveTo(cx, cy - 42 * sc + vib, cx + 135 * sc, cy - 42 * sc); ctx.stroke();
      // Permanent magnet inside pickup coil below string
      Rend.drawBarMagnet(ctx, cx, cy + 20 * sc, 36 * sc, 66 * sc, false, th, sc);
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = th.secondary; ctx.lineWidth = 2.6 * sc;
        ctx.beginPath(); ctx.moveTo(cx - 28 * sc, cy - 4 * sc + i * 11 * sc); ctx.lineTo(cx + 28 * sc, cy - 4 * sc + i * 11 * sc); ctx.stroke();
      }
      ctx.fillStyle = th.primary; ctx.font = `800 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText('Dây đàn thép dao động → biến thiên Φ → Tín hiệu âm thanh (H.18.4)', cx, cy - 68 * sc);
    }
    ctx.restore();

    Rend.drawReadout(ctx, w * 0.60, 56 * sc, w * 0.37, p.appType === 'cooker' ? [
      { text: 'Nguyên lí Bếp từ (Bài 18)', color: th.accent, bold: true },
      { text: '1. Dòng xoay chiều tần số cao chạy qua cuộn dây đồng dưới mặt kính.', color: th.text },
      { text: '2. Sinh ra từ trường biến thiên nhanh xuyên qua đáy nồi kim loại.', color: th.primary },
      { text: '3. Xuất hiện dòng cảm ứng Foucault tỏa nhiệt trực tiếp ở đáy nồi!', color: th.danger, bold: true },
      { text: '4. Mặt kính cách điện nên ít nóng → hiệu suất nấu rất cao (~90%).', color: th.tertiary }
    ] : [
      { text: 'Đàn Ghi-ta điện (SGK H.18.4)', color: th.accent, bold: true },
      { text: '1. Nam châm vĩnh cửu trong bộ thu (pickup) từ hóa đoạn dây đàn thép.', color: th.text },
      { text: '2. Khi gảy đàn, dây dao động với tần số âm f làm từ thông qua cuộn dây biến thiên đúng tần số f.', color: th.primary },
      { text: '3. Cuộn dây phát suất điện động xoay chiều → bộ khuếch đại → loa!', color: th.tertiary, bold: true }
    ], th, sc);

    return [
      { text: p.appType === 'cooker' ? 'Ứng dụng dòng điện Foucault (cảm ứng điện từ): Bếp từ, phanh điện từ tàu cao tốc, lò luyện kim cảm ứng.' : 'Ứng dụng cảm ứng điện từ trong âm thanh: Bộ thu (pickup) đàn ghi-ta điện, micro điện động, máy phát điện.', color: th.accent, bold: true },
      { text: 'Điểm chung: Tất cả đều dựa trên sự biến thiên từ thông Φ tạo ra suất điện động / dòng điện cảm ứng!', color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 450;
    const sc = Math.min(w / 740, h / 450);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const titles = {
      transformer: '🔌 MAG06 — Máy biến áp (U₁/U₂ = N₁/N₂ · Bài 18)',
      grid: '⚡ MAG06 — Truyền tải điện năng đi xa (ΔP = P²R/U² · Bài 18)',
      apps: '🍳 MAG06 — Ứng dụng Cảm ứng điện từ (Bếp từ & Đàn ghi-ta điện)'
    };
    Rend.drawFrame(ctx, w, h, titles[p.subMode], th, sc, p.subMode.toUpperCase());

    let lines;
    if (p.subMode === 'transformer') lines = drawTransformer(ctx, w, h, sc, p, t, th);
    else if (p.subMode === 'grid') lines = drawGrid(ctx, w, h, sc, p, t, th);
    else lines = drawApps(ctx, w, h, sc, p, t, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chọn ứng dụng (Biến áp / Lưới điện / Bếp-Ghita)', defaultBasic: true },
    { id: 'N1', label: 'Số vòng cuộn sơ cấp N₁', defaultBasic: true },
    { id: 'N2', label: 'Số vòng cuộn thứ cấp N₂', defaultBasic: true },
    { id: 'U_kV', label: 'Điện áp truyền tải U (kV)', defaultBasic: true },
    { id: 'appType', label: 'Chọn Bếp từ / Đàn ghi-ta điện', defaultBasic: true },
    { id: 'U1_V', label: 'Điện áp vào U₁ (V)', defaultBasic: false },
    { id: 'effPct', label: 'Hiệu suất máy biến áp H (%)', defaultBasic: false },
    { id: 'R_line', label: 'Điện trở đường dây R (Ω)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 18', [
        { key: 'transformer', label: '🔌 Biến áp' },
        { key: 'grid', label: '🗼 Lưới 500 kV' },
        { key: 'apps', label: '🎸 Bếp / Ghita' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 3));
    }
    if (p.subMode === 'transformer') {
      if (visibleIds.has('N1')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Số vòng N₁', min: 50, max: 2000, step: 50, value: p.N1, unit: 'vòng',
          onCommit: commit, onChange: (v) => { obj.params.N1 = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('N2')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Số vòng N₂', min: 50, max: 2000, step: 50, value: p.N2, unit: 'vòng',
          onCommit: commit, onChange: (v) => { obj.params.N2 = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('U1_V')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Điện áp vào U₁', min: 20, max: 500, step: 10, value: p.U1_V, unit: 'V',
          onCommit: commit, onChange: (v) => { obj.params.U1_V = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('effPct')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Hiệu suất H', min: 75, max: 100, step: 1, value: p.effPct, unit: '%',
          onCommit: commit, onChange: (v) => { obj.params.effPct = v; helpers.redraw(); }
        }));
      }
    } else if (p.subMode === 'grid') {
      if (visibleIds.has('U_kV')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Điện áp truyền tải U', min: 22, max: 500, step: 11, value: p.U_kV, unit: 'kV',
          onCommit: commit, onChange: (v) => { obj.params.U_kV = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('R_line')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Điện trở dây R', min: 5, max: 80, step: 5, value: p.R_line, unit: 'Ω',
          onCommit: commit, onChange: (v) => { obj.params.R_line = v; helpers.redraw(); }
        }));
      }
    } else if (visibleIds.has('appType')) {
      body.appendChild(ui.createSelectChips('Chọn ứng dụng thực tế', [
        { key: 'cooker', label: '🍳 Bếp từ (Foucault)' },
        { key: 'guitar', label: '🎸 Đàn ghi-ta điện' }
      ], p.appType, (k) => { commit(); obj.params.appType = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🔌 MAG06: Máy biến áp, Lưới điện & Ứng dụng', minW: 540, minH: 350, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
