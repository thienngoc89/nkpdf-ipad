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

  function reset(obj) { obj.params = validateParams({}); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function drawChamber(ctx, box, stateType, t, showBonds, th, sc) {
    ctx.save();
    Rend.roundRectPath(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    const titleMap = { solid: '🧊 THỂ RẮN (Mạng tinh thể)', liquid: '💧 THỂ LỎNG (Trượt quanh nhau)', gas: '💨 THỂ KHÍ (Chuyển động hỗn loạn)' };
    const colMap = { solid: th.primary, liquid: th.tertiary, gas: th.secondary };
    ctx.fillStyle = colMap[stateType]; ctx.font = `800 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(titleMap[stateType], box.x + box.w * 0.5, box.y + 6 * sc);

    const inner = { x: box.x + 12 * sc, y: box.y + 26 * sc, w: box.w - 24 * sc, h: box.h - 54 * sc };
    ctx.strokeStyle = th.grid; ctx.strokeRect(inner.x, inner.y, inner.w, inner.h);

    const cols = 4, rows = 4;
    const pts = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        let px, py;
        if (stateType === 'solid') {
          const sx = inner.x + inner.w * 0.22 + (c / (cols - 1)) * inner.w * 0.56;
          const sy = inner.y + inner.h * 0.36 + (r / (rows - 1)) * inner.h * 0.54;
          px = sx + Math.sin(t * 7 + idx * 1.7) * 2.5 * sc;
          py = sy + Math.cos(t * 6.5 + idx * 2.3) * 2.5 * sc;
        } else if (stateType === 'liquid') {
          const baseX = inner.x + 14 * sc + (c / (cols - 1)) * (inner.w - 28 * sc);
          const baseY = inner.y + inner.h * 0.44 + (r / (rows - 1)) * (inner.h * 0.48);
          px = Core.clamp(baseX + Math.sin(t * 3.1 + idx * 2.1) * 14 * sc, inner.x + 8 * sc, inner.x + inner.w - 8 * sc);
          py = Core.clamp(baseY + Math.cos(t * 2.7 + idx * 1.5) * 9 * sc, inner.y + inner.h * 0.38, inner.y + inner.h - 8 * sc);
        } else {
          // Chaotic bounce inside full box
          const fx = Math.abs((((idx * 0.37 + t * (0.45 + (idx % 5) * 0.14)) % 2) + 2) % 2 - 1);
          const fy = Math.abs((((idx * 0.61 + t * (0.38 + ((idx + 2) % 4) * 0.17)) % 2) + 2) % 2 - 1);
          px = inner.x + 9 * sc + fx * (inner.w - 18 * sc);
          py = inner.y + 9 * sc + fy * (inner.h - 18 * sc);
        }
        pts.push({ x: px, y: py });
      }
    }

    if (showBonds && stateType === 'solid') {
      ctx.strokeStyle = th.guide; ctx.lineWidth = 1.1 * sc;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p0 = pts[r * cols + c];
          if (c + 1 < cols) { const p1 = pts[r * cols + c + 1]; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
          if (r + 1 < rows) { const p2 = pts[(r + 1) * cols + c]; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
        }
      }
    }

    pts.forEach((pt) => {
      ctx.fillStyle = colMap[stateType];
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 5.2 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.bg; ctx.lineWidth = 1.1 * sc; ctx.stroke();
    });

    const footMap = {
      solid: 'Lực liên kết RẤT MẠNH · V, hình dạng xác định',
      liquid: 'Lực liên kết TRUNG BÌNH · V xác định, không cố định dạng',
      gas: 'Lực liên kết RẤT YẾU · Chiếm toàn bộ thể tích bình'
    };
    ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(8.4 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(footMap[stateType], box.x + box.w * 0.5, box.y + box.h - 6 * sc, box.w - 10 * sc);
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const p = validateParams(obj.params); obj.params = p;
    const w = obj.w || 700, h = obj.h || 420;
    const sc = Math.min(w / 700, h / 420);
    const t = Core.safeNum(obj.time, 0);
    const layers = obj.layers || {};

    Rend.drawFrame(ctx, w, h, '🧊 THM01 — Cấu trúc chất (Rắn – Lỏng – Khí) & Sự chuyển thể (Bài 1)', th, sc, `t = ${Core.fmtVi(p.tempC, 0)} °C`);

    if (p.viewMode === 'compare3') {
      const gap = 10 * sc;
      const cw = (w - 32 * sc - gap * 2) / 3;
      const ch = h - 134 * sc;
      drawChamber(ctx, { x: 16 * sc, y: 46 * sc, w: cw, h: ch }, 'solid', t, p.showBonds, th, sc);
      drawChamber(ctx, { x: 16 * sc + cw + gap, y: 46 * sc, w: cw, h: ch }, 'liquid', t, p.showBonds, th, sc);
      drawChamber(ctx, { x: 16 * sc + (cw + gap) * 2, y: 46 * sc, w: cw, h: ch }, 'gas', t, p.showBonds, th, sc);
    } else {
      const stType = p.tempC < 0 ? 'solid' : (p.tempC < 100 ? 'liquid' : 'gas');
      drawChamber(ctx, { x: 18 * sc, y: 46 * sc, w: w * 0.52, h: h - 134 * sc }, stType, t, p.showBonds, th, sc);
      // Right: Phase transition arrow diagram
      const rx = w * 0.55, ry = 46 * sc, rw = w - rx - 18 * sc, rh = h - 134 * sc;
      ctx.save();
      Rend.roundRectPath(ctx, rx, ry, rw, rh, 8 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill();
      ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();
      const boxes = [
        { k: 'solid', y: ry + 34 * sc, lbl: 'RẮN (< 0°C)', col: th.primary },
        { k: 'liquid', y: ry + rh * 0.5, lbl: 'LỎNG (0–100°C)', col: th.tertiary },
        { k: 'gas', y: ry + rh - 34 * sc, lbl: 'KHÍ / HƠI (> 100°C)', col: th.secondary }
      ];
      boxes.forEach((b) => {
        const act = stType === b.k;
        Rend.roundRectPath(ctx, rx + 26 * sc, b.y - 16 * sc, rw - 52 * sc, 32 * sc, 7 * sc);
        ctx.fillStyle = act ? b.col : th.bg; ctx.fill();
        ctx.strokeStyle = b.col; ctx.lineWidth = (act ? 2.4 : 1.3) * sc; ctx.stroke();
        ctx.fillStyle = act ? th.bg : th.text; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.lbl, rx + rw * 0.5, b.y);
      });
      Rend.drawVectorArrow(ctx, rx + rw * 0.34, boxes[0].y + 18 * sc, rx + rw * 0.34, boxes[1].y - 18 * sc, { color: th.danger, sc, label: 'Nóng chảy (+Q)', labelAtMid: true, labelDx: -42, labelDy: 0, halo: th.halo });
      Rend.drawVectorArrow(ctx, rx + rw * 0.66, boxes[1].y - 18 * sc, rx + rw * 0.66, boxes[0].y + 18 * sc, { color: th.primary, sc, label: 'Đông đặc (-Q)', labelAtMid: true, labelDx: 42, labelDy: 0, halo: th.halo });
      Rend.drawVectorArrow(ctx, rx + rw * 0.34, boxes[1].y + 18 * sc, rx + rw * 0.34, boxes[2].y - 18 * sc, { color: th.danger, sc, label: 'Hóa hơi (+Q)', labelAtMid: true, labelDx: -42, labelDy: 0, halo: th.halo });
      Rend.drawVectorArrow(ctx, rx + rw * 0.66, boxes[2].y - 18 * sc, rx + rw * 0.66, boxes[1].y + 18 * sc, { color: th.primary, sc, label: 'Ngưng tụ (-Q)', labelAtMid: true, labelDx: 42, labelDy: 0, halo: th.halo });
      ctx.restore();
    }

    if (layers.showResults !== false) {
      const phStr = p.tempC < 0 ? 'THỂ RẮN (Nước đá)' : (p.tempC === 0 ? 'ĐANG NÓNG CHẢY / ĐÔNG ĐẶC (0°C)' : (p.tempC < 100 ? 'THỂ LỎNG (Bay hơi bề mặt)' : (p.tempC === 100 ? 'ĐANG SÔI (100°C — Hóa hơi trong lòng & mặt thoáng)' : 'THỂ KHÍ / HƠI')));
      Rend.drawReadout(ctx, 16 * sc, h - 66 * sc, w - 32 * sc, [
        { text: `Trạng thái ở ${Core.fmtVi(p.tempC, 0)} °C (p = 1 atm): ${phStr}`, color: th.accent, bold: true },
        { text: `Ghi nhớ SGK: Nhiệt độ càng cao, các phân tử chuyển động nhiệt càng nhanh. Khi đang chuyển thể (nóng chảy / sôi), nhiệt độ chất kết tinh KHÔNG ĐỔI!`, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'viewMode', label: 'Chế độ (So sánh 3 thể / Đun chuyển thể)', defaultBasic: true },
    { id: 'tempC', label: 'Nhiệt độ nước (°C)', defaultBasic: true },
    { id: 'showBonds', label: 'Hiện liên kết mạng tinh thể', defaultBasic: true }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = obj.params; const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('viewMode')) {
      body.appendChild(ui.createSelectChips('Chế độ quan sát', [
        { key: 'compare3', label: 'So sánh 3 thể' },
        { key: 'single_heat', label: 'Đun chuyển thể' }
      ], p.viewMode, (k) => { commit(); p.viewMode = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('tempC')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Nhiệt độ t', min: -30, max: 140, step: 5, value: p.tempC, unit: '°C',
        onCommit: commit, onChange: (v) => { p.tempC = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('showBonds')) {
      body.appendChild(ui.createToggleBtn(p.showBonds ? '🔗 Liên kết tinh thể: BẬT' : '🔗 Liên kết tinh thể: TẮT', p.showBonds, () => {
        commit(); p.showBonds = !p.showBonds; helpers.redraw(); helpers.rerenderPanel();
      }, '#0284C7'));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🧊 THM01: Cấu trúc chất & Sự chuyển thể', minW: 500, minH: 320, allowRotate: false, validateParams, createDefaultState, reset, step, draw, controlSchema, renderControls };
});
