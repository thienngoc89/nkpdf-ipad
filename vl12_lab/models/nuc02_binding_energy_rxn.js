/**
 * NUC02 — Độ hụt khối Δm, Đường cong Năng lượng liên kết riêng E_lkr(A) & Phản ứng hạt nhân (VL12 Bài 22)
 * Mode 1: Mass-defect visual balance (Z·m_p + N·m_n > m_X) + Official E_lkr(A) curve peaking at ⁵⁶Fe!
 * Mode 2: Nuclear Reaction Calculator (D–T Fusion, U-235 Fission, α+¹⁴N Endo, Po-210 Decay) verifying A, Z & Q-value!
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

  const ID = 'nuc02_binding_energy_rxn';
  const SHAPE_ID = 'vl12_nuc_02_binding_energy_rxn';

  function validateParams(raw) {
    const p = { subMode: 'binding', nuclideIdx: 7, rxnId: 'dt_fusion', ...(raw || {}) };
    p.subMode = p.subMode === 'reaction' ? 'reaction' : 'binding';
    p.nuclideIdx = Math.round(Core.clamp(p.nuclideIdx, 0, Nuc.NUCLIDES.length - 1));
    if (!Nuc.REACTIONS.find((r) => r.id === p.rxnId)) p.rxnId = 'dt_fusion';
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 450;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 540, minH: 350,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: true, time: 0, tMax: 4, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { subMode: obj.params ? obj.params.subMode : 'binding' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawBindingMode(ctx, w, h, sc, p, th) {
    const nuc = Nuc.NUCLIDES[p.nuclideIdx] || Nuc.NUCLIDES[7];
    const res = Nuc.evalBindingEnergy(nuc);

    // Left: Mass-defect visual balance (Separately weighed nucleons HEAVIER than bound nucleus!)
    const leftBox = { x: 16 * sc, y: 46 * sc, w: 256 * sc, h: h - 134 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, leftBox.x, leftBox.y, leftBox.w, leftBox.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('⚖ Cân hụt khối Δm = m₀ − m_X > 0', leftBox.x + leftBox.w * 0.5, leftBox.y + 18 * sc);

    // Tilted balance beam (Left pan = Zp + Nn is HEAVIER so tilted DOWN!)
    const bx = leftBox.x + leftBox.w * 0.5, by = leftBox.y + 132 * sc;
    ctx.fillStyle = th.muted;
    ctx.beginPath(); ctx.moveTo(bx - 16 * sc, by + 56 * sc); ctx.lineTo(bx + 16 * sc, by + 56 * sc); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = th.axis; ctx.lineWidth = 3 * sc;
    ctx.beginPath(); ctx.moveTo(bx - 88 * sc, by + 16 * sc); ctx.lineTo(bx + 88 * sc, by - 16 * sc); ctx.stroke();

    // Left pan (separated nucleons)
    ctx.fillStyle = th.danger; ctx.fillRect(bx - 114 * sc, by + 16 * sc, 64 * sc, 10 * sc);
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(8.4 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`${res.Z}p + ${res.N}n rời`, bx - 82 * sc, by + 40 * sc);
    ctx.fillStyle = th.danger; ctx.fillText(`${res.mConstituents.toFixed(4)} u`, bx - 82 * sc, by + 2 * sc);

    // Right pan (bound nucleus)
    ctx.fillStyle = th.tertiary; ctx.fillRect(bx + 50 * sc, by - 16 * sc, 64 * sc, 10 * sc);
    ctx.fillStyle = th.text; ctx.fillText(`Hạt nhân ${res.sym}`, bx + 82 * sc, by + 10 * sc);
    ctx.fillStyle = th.tertiary; ctx.fillText(`${res.mass.toFixed(4)} u`, bx + 82 * sc, by - 28 * sc);

    // Summary stats at bottom of left panel
    const sy = leftBox.y + leftBox.h - 68 * sc;
    ctx.textAlign = 'left'; ctx.fillStyle = th.primary; ctx.font = `700 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(`Δm = ${res.dm.toFixed(5)} u`, leftBox.x + 12 * sc, sy);
    ctx.fillStyle = th.accent;
    ctx.fillText(`E_lk = Δm·c² = ${Core.fmtVi(res.Elk, 2)} MeV`, leftBox.x + 12 * sc, sy + 18 * sc);
    ctx.fillStyle = th.tertiary;
    ctx.fillText(`E_lkr = E_lk / A = ${Core.fmtVi(res.Elkr, 2)} MeV/nucl.`, leftBox.x + 12 * sc, sy + 36 * sc);
    ctx.restore();

    // Right: Official E_lkr(A) curve peaking at Fe-56!
    const plotBox = { x: 284 * sc, y: 46 * sc, w: w - 300 * sc, h: h - 134 * sc };
    const curvePts = Nuc.NUCLIDES.map((n) => {
      const e = Nuc.evalBindingEnergy(n);
      return { x: n.A, y: e.Elkr, sym: n.sym };
    });
    const dots = curvePts.map((pt, idx) => ({
      x: pt.x, y: pt.y,
      color: idx === p.nuclideIdx ? th.danger : (pt.x === 56 ? th.accent : th.primary),
      r: idx === p.nuclideIdx ? 6.5 : 3.5,
      label: (idx === p.nuclideIdx || pt.x === 4 || pt.x === 56 || pt.x === 235) ? pt.sym : ''
    }));
    Rend.drawPlot(ctx, plotBox, [{ points: curvePts, color: th.tertiary, lineWidth: 2.4 }], {
      sc, theme: th, xMin: 0, xMax: 250, yMin: 0, yMax: 10,
      title: 'Đường cong Năng lượng liên kết riêng E_lkr(A) — Đỉnh bền vững tại ⁵⁶Fe (50 ≤ A ≤ 70)',
      xLabel: 'Số khối A', dots, yDigits: 1
    });

    return [
      { text: `${res.sym} (${res.name}):  Δm = ${res.dm.toFixed(5)} amu  ⇒  E_lk = ${Core.fmtVi(res.Elk, 2)} MeV  |  E_lkr = ${Core.fmtVi(res.Elkr, 2)} MeV/nucleon`, color: th.accent, bold: true },
      { text: `Quy luật độ bền vững: E_lkr càng LỚN hạt nhân càng BỀN! Hạt nhẹ tổng hợp (Nhiệt hạch) & hạt nặng vỡ ra (Phân hạch) đều tiến về đỉnh ⁵⁶Fe để TỎA năng lượng!`, color: th.text }
    ];
  }

  function drawReactionMode(ctx, w, h, sc, p, th) {
    const rx = Nuc.evalReaction(p.rxnId);
    const box = { x: 18 * sc, y: 46 * sc, w: w - 36 * sc, h: h - 134 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 9 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.4 * sc; ctx.stroke();

    const cx = box.x + box.w * 0.5;
    // Big Equation Banner
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(18 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(rx.eq, cx, box.y + 42 * sc);

    // Mass Before vs Mass After Energy Diagram
    const yBar = box.y + 135 * sc;
    const drawMassCard = (bx, title, massVal, aVal, zVal, col) => {
      Rend.roundRectPath(ctx, bx, yBar - 44 * sc, 210 * sc, 94 * sc, 8 * sc);
      ctx.fillStyle = th.bg; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2 * sc; ctx.stroke();
      ctx.fillStyle = col; ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText(title, bx + 105 * sc, yBar - 24 * sc);
      ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(13.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(`${massVal.toFixed(5)} amu`, bx + 105 * sc, yBar + 2 * sc);
      ctx.fillStyle = th.muted; ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(`ΣA = ${aVal}  |  ΣZ = ${zVal}`, bx + 105 * sc, yBar + 28 * sc);
    };

    drawMassCard(box.x + 36 * sc, 'TRƯỚC PHẢN ỨNG (m_trước)', rx.mBefore, rx.A_before, rx.Z_before, th.primary);
    drawMassCard(box.x + box.w - 246 * sc, 'SAU PHẢN ỨNG (m_sau)', rx.mAfter, rx.A_after, rx.Z_after, th.tertiary);
    Rend.drawVectorArrow(ctx, box.x + 258 * sc, yBar, box.x + box.w - 258 * sc, yBar, {
      color: rx.isExo ? th.danger : th.primary, sc, lineWidth: 3.0,
      label: rx.isExo ? `TỎA +${Core.fmtVi(rx.Q_MeV, 2)} MeV` : `THU ${Core.fmtVi(rx.Q_MeV, 2)} MeV`,
      labelAtMid: true, labelDx: 0, labelDy: -18, halo: th.halo
    });

    // Conservation badge at bottom
    const badgeCol = rx.isExo ? th.tertiary : th.danger;
    Rend.roundRectPath(ctx, cx - 220 * sc, box.y + box.h - 54 * sc, 440 * sc, 36 * sc, 7 * sc);
    ctx.fillStyle = th.bg; ctx.fill(); ctx.strokeStyle = badgeCol; ctx.lineWidth = 1.8 * sc; ctx.stroke();
    ctx.fillStyle = badgeCol; ctx.font = `800 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(
      `✅ Bảo toàn ΣA (${rx.A_before}=${rx.A_after}) & ΣZ (${rx.Z_before}=${rx.Z_after})  ·  ΔE = ${rx.Q_MeV >= 0 ? '+' : ''}${Core.fmtVi(rx.Q_MeV, 2)} MeV`,
      cx, box.y + box.h - 36 * sc
    );
    ctx.restore();

    return [
      { text: `${rx.name}:  ΔE = (m_trước − m_sau)·931,5 = (${rx.dm.toFixed(5)}) × 931,5 = ${rx.Q_MeV >= 0 ? '+' : ''}${Core.fmtVi(rx.Q_MeV, 2)} MeV`, color: th.accent, bold: true },
      { text: rx.isExo ? 'Vì m_trước > m_sau (ΔE > 0) ⇒ Đây là phản ứng TỎA NĂNG LƯỢNG!' : 'Vì m_trước < m_sau (ΔE < 0) ⇒ Đây là phản ứng THU NĂNG LƯỢNG!', color: th.text }
    ];
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 450;
    const sc = Math.min(w / 740, h / 450);
    const layers = obj.layers || {};

    const title = p.subMode === 'binding'
      ? '⚖ NUC02 — Độ hụt khối Δm & Đường cong Năng lượng liên kết riêng E_lkr(A) (Bài 22)'
      : '💥 NUC02 — Phản ứng hạt nhân, Bảo toàn (A, Z) & Năng lượng tỏa/thu ΔE (Bài 22)';
    Rend.drawFrame(ctx, w, h, title, th, sc, '1 amu·c² = 931,5 MeV');

    const lines = p.subMode === 'binding'
      ? drawBindingMode(ctx, w, h, sc, p, th)
      : drawReactionMode(ctx, w, h, sc, p, th);

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  const controlSchema = [
    { id: 'subMode', label: 'Chế độ (Độ hụt khối / Phản ứng hạt nhân)', defaultBasic: true },
    { id: 'nuclideIdx', label: 'Chọn hạt nhân trên đường cong E_lkr(A)', defaultBasic: true },
    { id: 'rxnId', label: 'Chọn phản ứng hạt nhân SGK (4 phản ứng)', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('subMode')) {
      body.appendChild(ui.createSelectChips('Chọn mô hình Bài 22', [
        { key: 'binding', label: '⚖ Độ hụt khối & E_lkr' },
        { key: 'reaction', label: '💥 Phản ứng hạt nhân' }
      ], p.subMode, (k) => { commit(); obj.params.subMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (p.subMode === 'binding' && visibleIds.has('nuclideIdx')) {
      const items = Nuc.NUCLIDES.map((n, idx) => ({ key: String(idx), label: `${n.sym} — ${n.name}` }));
      body.appendChild(ui.createDropdown('Chọn hạt nhân so sánh', items, String(p.nuclideIdx), (k) => {
        commit(); obj.params.nuclideIdx = parseInt(k, 10); helpers.redraw();
      }));
    }
    if (p.subMode === 'reaction' && visibleIds.has('rxnId')) {
      const items = Nuc.REACTIONS.map((r) => ({ key: r.id, label: r.name }));
      body.appendChild(ui.createDropdown('Chọn phản ứng hạt nhân', items, p.rxnId, (k) => {
        commit(); obj.params.rxnId = k; helpers.redraw();
      }));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '⚖ NUC02: Độ hụt khối, E_lkr(A) & Phản ứng hạt nhân', minW: 540, minH: 350, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
