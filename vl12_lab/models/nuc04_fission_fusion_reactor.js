/**
 * NUC04 — Phản ứng phân hạch dây chuyền (k), Thanh điều khiển lò phản ứng, Nhiệt hạch & Điện hạt nhân (VL12 Bài 24)
 * Mode 1: U-235 Chain Reaction with adjustable Boron/Cadmium Control Rods tuning neutron multiplication k ∈ [0.5, 2.0]!
 * Mode 2: Nuclear Power Plant Fuel Calculator (P_elec MW, Efficiency H%, days -> kg U-235 vs thousands of tons of coal!)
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

  const ID = 'nuc04_fission_fusion_reactor';
  const SHAPE_ID = 'vl12_nuc_04_fission_fusion_reactor';

  function validateParams(raw) {
    const p = { subMode: 'chain', kFactor: 1.0, powerMW: 1000, effPct: 33, days: 1, ...(raw || {}) };
    p.subMode = p.subMode === 'plant' ? 'plant' : 'chain';
    p.kFactor = Core.clamp(p.kFactor, 0.5, 2.0);
    p.powerMW = Core.clamp(p.powerMW, 200, 2000);
    p.effPct = Core.clamp(p.effPct, 20, 45);
    p.days = Math.round(Core.clamp(p.days, 1, 365));
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 450;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 350,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: true, loopTime: true, time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'chain' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawChainMode(ctx, w, h, sc, p, t, th) {
    const box = { x: 16 * sc, y: 46 * sc, w: w * 0.62, h: h - 134 * sc };
    const cyc = ((t / 3.0) % 1 + 1) % 1; // 0..1 generation wave progress!
    const rodDepth = Core.clamp((2.0 - p.kFactor) / 1.5, 0, 1); // k=0.5 -> rods fully IN; k=2.0 -> rods OUT!

    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.stroke();

    // Draw Boron/Cadmium Control Rods descending from ceiling between fission columns
    const rodXs = [box.x + box.w * 0.34, box.x + box.w * 0.64];
    const rodH = (18 + rodDepth * (box.h - 46 * sc));
    rodXs.forEach((rx) => {
      ctx.fillStyle = '#475569'; ctx.fillRect(rx - 7 * sc, box.y + 4 * sc, 14 * sc, rodH);
      ctx.strokeStyle = th.accent; ctx.lineWidth = 1.3 * sc; ctx.strokeRect(rx - 7 * sc, box.y + 4 * sc, 14 * sc, rodH);
    });
    ctx.fillStyle = th.accent; ctx.font = `700 ${Math.round(8.6 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('Thanh Bo/Cd hấp thụ n', box.x + box.w * 0.49, box.y + 16 * sc);

    // 3 Generations of U-235 nodes across the reactor
    const genX = [box.x + box.w * 0.16, box.x + box.w * 0.50, box.x + box.w * 0.84];
    const g1Y = [box.y + box.h * 0.50];
    const g2Y = p.kFactor < 0.9 ? [box.y + box.h * 0.50] : (p.kFactor <= 1.15 ? [box.y + box.h * 0.50] : [box.y + box.h * 0.28, box.y + box.h * 0.72]);
    const g3Y = p.kFactor < 0.9 ? [] : (p.kFactor <= 1.15 ? [box.y + box.h * 0.50] : [box.y + box.h * 0.18, box.y + box.h * 0.40, box.y + box.h * 0.60, box.y + box.h * 0.82]);

    const drawNode = (nx, ny, active, lbl) => {
      ctx.fillStyle = active ? th.danger : th.primary;
      ctx.beginPath(); ctx.arc(nx, ny, 13 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.text; ctx.lineWidth = 1.4 * sc; ctx.stroke();
      ctx.fillStyle = '#FFF'; ctx.font = `800 ${Math.round(8.2 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, nx, ny);
    };

    // Draw neutron connecting rays + moving neutrons
    const drawBranch = (x0, y0, x1, y1, waveStart, waveEnd) => {
      ctx.strokeStyle = th.accent; ctx.lineWidth = 1.8 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(x0 + 13 * sc, y0); ctx.lineTo(x1 - 13 * sc, y1); ctx.stroke(); ctx.setLineDash([]);
      if (cyc >= waveStart && cyc <= waveEnd) {
        const u = (cyc - waveStart) / (waveEnd - waveStart);
        const px = x0 + 13 * sc + u * (x1 - x0 - 26 * sc);
        const py = y0 + u * (y1 - y0);
        ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(px, py, 4.5 * sc, 0, Core.TWO_PI); ctx.fill();
      }
    };

    drawNode(genX[0], g1Y[0], cyc > 0.15, 'U-235');
    if (p.kFactor < 0.9) {
      // Neutron absorbed by control rod!
      drawBranch(genX[0], g1Y[0], rodXs[0], g1Y[0], 0.15, 0.55);
      ctx.fillStyle = th.primary; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText('Neutron bị thanh Bo/Cd HẤP THỤ → Tắt dần!', box.x + box.w * 0.65, box.y + box.h * 0.50);
    } else {
      g2Y.forEach((y2, i2) => {
        drawBranch(genX[0], g1Y[0], genX[1], y2, 0.15, 0.50);
        drawNode(genX[1], y2, cyc > 0.50, 'U-235');
        if (p.kFactor <= 1.15) {
          drawBranch(genX[1], y2, genX[2], g3Y[0], 0.50, 0.88);
        } else {
          drawBranch(genX[1], y2, genX[2], g3Y[i2 * 2], 0.50, 0.88);
          drawBranch(genX[1], y2, genX[2], g3Y[i2 * 2 + 1], 0.50, 0.88);
        }
      });
      g3Y.forEach((y3) => drawNode(genX[2], y3, cyc > 0.85, 'U-235'));
    }
    ctx.restore();

    const regime = p.kFactor < 0.95
      ? { title: '🔵 DƯỚI TỚI HẠN (k < 1)', desc: 'Số phân hạch giảm dần → Phản ứng TẮT DẦN.', col: th.primary }
      : (p.kFactor <= 1.05
        ? { title: '🟢 TỚI HẠN (k = 1) — LÒ ỔN ĐỊNH!', desc: 'Công suất ổn định → Nhà máy điện hạt nhân!', col: th.tertiary }
        : { title: '🔴 VƯỢT TỚI HẠN (k > 1) — BÙNG NỔ!', desc: 'Số phân hạch tăng theo cấp số nhân → Bom nguyên tử!', col: th.danger });

    Rend.drawReadout(ctx, box.x + box.w + 12 * sc, 46 * sc, w - box.x - box.w - 30 * sc, [
      { text: `Hệ số nhân neutron: k = ${Core.fmtVi(p.kFactor, 2)}`, color: th.accent, bold: true },
      { text: regime.title, color: regime.col, bold: true },
      { text: regime.desc, color: th.text },
      { text: '────────────────────', color: th.muted },
      { text: '¹₀n + ²³⁵₉₂U → ¹⁴¹₅₆Ba + ⁹²₃₆Kr + 3¹₀n', color: th.primary, bold: true },
      { text: 'Mỗi phân hạch tỏa ~200 MeV!', color: th.accent }
    ], th, sc);

    return [
      { text: `Điều khiển lò phản ứng hạt nhân: Cắm sâu thanh Bo/Cadimi để hấp thụ bớt neutron thừa ⇒ giữ hệ số k = 1 ổn định!`, color: th.accent, bold: true },
      { text: `So sánh Nhiệt hạch (D–T): Tỏa 17,6 MeV/pứ nhưng tính theo 1 gam nhiên liệu lại tỏa năng lượng LỚN GẤP ~4 LẦN phân hạch U-235 và rất sạch!`, color: th.text }
    ];
  }

  function drawPlantMode(ctx, w, h, sc, p, th) {
    const res = Nuc.evalNuclearPlant(p.powerMW, p.effPct, p.days, 200);
    // Equivalent coal mass (coal ~ 30 MJ/kg)
    const energyThermJ = res.P_therm_MW * 1e6 * p.days * 86400;
    const coalTons = energyThermJ / (30e6 * 1000);

    const box = { x: 18 * sc, y: 46 * sc, w: w - 36 * sc, h: h - 134 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.stroke();

    // Energy chain flow diagram
    const yC = box.y + 74 * sc;
    const blocks = [
      { x: box.x + 88 * sc, t: '⚛ Lò phản ứng', s: `P_nhiệt = ${Core.fmtVi(res.P_therm_MW, 0)} MW`, col: th.danger },
      { x: box.x + box.w * 0.5, t: `⚙ Tua-bin (H=${p.effPct}%)`, s: 'Nhiệt → Cơ → Điện', col: th.accent },
      { x: box.x + box.w - 88 * sc, t: '⚡ Lưới điện', s: `P_điện = ${Core.fmtVi(res.P_elec_MW, 0)} MW`, col: th.tertiary }
    ];
    Rend.drawVectorArrow(ctx, blocks[0].x + 76 * sc, yC, blocks[1].x - 76 * sc, yC, { color: th.accent, sc, lineWidth: 2.6 });
    Rend.drawVectorArrow(ctx, blocks[1].x + 76 * sc, yC, blocks[2].x - 76 * sc, yC, { color: th.tertiary, sc, lineWidth: 2.6 });
    blocks.forEach((b) => {
      Rend.roundRectPath(ctx, b.x - 74 * sc, yC - 30 * sc, 148 * sc, 60 * sc, 8 * sc);
      ctx.fillStyle = th.bg; ctx.fill(); ctx.strokeStyle = b.col; ctx.lineWidth = 2 * sc; ctx.stroke();
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText(b.t, b.x, yC - 9 * sc);
      ctx.fillStyle = b.col; ctx.fillText(b.s, b.x, yC + 13 * sc);
    });

    // Dramatic Fuel Comparison Box: U-235 kg vs Thousands of Tons of Coal!
    Rend.drawReadout(ctx, box.x + 20 * sc, box.y + 128 * sc, box.w - 40 * sc, [
      { text: `NHIÊN LIỆU TIÊU THỤ TRONG ${p.days} NGÀY (Công suất điện ${p.powerMW} MW, H = ${p.effPct}%):`, color: th.accent, bold: true },
      { text: `• Số phản ứng phân hạch mỗi giây:  ${Core.fmtSci(res.fissionsPerSec, 2)} phân hạch/s`, color: th.primary, bold: true },
      { text: `• Khối lượng ²³⁵U tinh khiết cần dùng:  CHỈ ${Core.fmtVi(res.massU235_kg, 2)} kg  (${Core.fmtVi(res.massU235_g, 0)} g)!`, color: th.tertiary, bold: true },
      { text: `• So sánh tương đương nhiệt điện than đá (30 MJ/kg):  Tốn tới ${Core.fmtVi(coalTons, 0)} TẤN THAN ĐÁ!`, color: th.danger, bold: true }
    ], th, sc);
    ctx.restore();

    return [
      { text: `Công thức tính bài toán nhà máy điện hạt nhân:  m_U = (P_điện · t / H) / (200 MeV) × (235 / N_A) = ${Core.fmtVi(res.massU235_kg, 2)} kg`, color: th.accent, bold: true },
      { text: `Năng lượng hạt nhân có mật độ năng lượng lớn gấp hàng triệu lần nhiên liệu hóa thạch và không phát thải CO₂ gây hiệu ứng nhà kính!`, color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 450;
    const sc = Math.min(w / 740, h / 450);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    const title = p.subMode === 'chain'
      ? '⚛ NUC04 — Phản ứng phân hạch dây chuyền (k) & Thanh điều khiển lò phản ứng (Bài 24)'
      : '🏭 NUC04 — Nhà máy điện hạt nhân & Bài toán tiêu thụ nhiên liệu U-235 (Bài 24)';
    Rend.drawFrame(ctx, w, h, title, th, sc, p.subMode === 'chain' ? `k = ${Core.fmtVi(p.kFactor, 2)}` : `${p.powerMW} MW`);

    const lines = p.subMode === 'chain'
      ? drawChainMode(ctx, w, h, sc, p, t, th)
      : drawPlantMode(ctx, w, h, sc, p, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ (Phân hạch dây chuyền / Nhà máy điện)', defaultBasic: true },
    { id: 'kFactor', label: 'Hệ số nhân neutron k (Thanh điều khiển)', defaultBasic: true },
    { id: 'powerMW', label: 'Công suất phát điện P (MW)', defaultBasic: true },
    { id: 'effPct', label: 'Hiệu suất nhà máy H (%)', defaultBasic: true },
    { id: 'days', label: 'Thời gian hoạt động (ngày)', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 24', [
        { key: 'chain', label: '⚛ Dây chuyền & Hệ số k' },
        { key: 'plant', label: '🏭 Nhà máy điện hạt nhân' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (p.subMode === 'chain' && visibleIds.has('kFactor')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Hệ số nhân neutron k', min: 0.5, max: 2.0, step: 0.05, value: p.kFactor,
        fmt: (v) => `k = ${v.toFixed(2)}`,
        onCommit: commit, onChange: (v) => { obj.params.kFactor = v; helpers.redraw(); }
      }));
      const qRow = document.createElement('div');
      qRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [['k=0,7', 0.7], ['k=1,0', 1.0], ['k=1,8', 1.8]].forEach(([lbl, val]) => {
        qRow.appendChild(ui.createBtn(lbl, Math.abs(p.kFactor - val) < 0.06 ? '#0284C7' : '#334155', () => {
          commit(); obj.params.kFactor = val; helpers.redraw(); helpers.rerenderPanel();
        }, { minHeight: 28, fontSize: 10.2 }));
      });
      body.appendChild(qRow);
    }
    if (p.subMode === 'plant') {
      if (visibleIds.has('powerMW')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Công suất điện P', min: 200, max: 2000, step: 100, value: p.powerMW, unit: 'MW',
          onCommit: commit, onChange: (v) => { obj.params.powerMW = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('effPct')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Hiệu suất H', min: 20, max: 45, step: 1, value: p.effPct, unit: '%',
          onCommit: commit, onChange: (v) => { obj.params.effPct = v; helpers.redraw(); }
        }));
      }
      if (visibleIds.has('days')) {
        body.appendChild(ui.createTouchSlider({
          label: 'Số ngày hoạt động', min: 1, max: 365, step: 1, value: p.days, unit: 'ngày',
          onCommit: commit, onChange: (v) => { obj.params.days = Math.round(v); helpers.redraw(); }
        }));
      }
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚛ NUC04: Phân hạch dây chuyền & Nhà máy điện hạt nhân', minW: 540, minH: 350, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
