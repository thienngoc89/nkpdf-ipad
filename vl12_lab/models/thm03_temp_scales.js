/**
 * THM03 — Thang nhiệt độ (°C ↔ K ↔ °F) & Bài toán Nhiệt kế sai chuẩn / Thang X (VL12 Bài 3)
 * Interactive synchronized 3-column thermometer + linear calibration plot for arbitrary scale X!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12ThermalSolver) || (typeof require === 'function' ? require('../thermal_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Solver, Rend, Ser) {
  'use strict';

  const ID = 'thm03_temp_scales';
  const SHAPE_ID = 'vl12_thm_03_temp_scales';

  function validateParams(raw) {
    const p = { tempC: 25, exactZero: false, showCustomX: true, x0: 5, x100: 85, ...(raw || {}) };
    p.tempC = Core.clamp(p.tempC, -273, 150);
    p.exactZero = Boolean(p.exactZero);
    p.showCustomX = p.showCustomX !== false;
    p.x0 = Core.clamp(p.x0, -50, 50);
    p.x100 = Core.clamp(p.x100, p.x0 + 20, 250);
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 700, h = 420;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 500, minH: 320,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: false, time: 0, tMax: 4, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, {}, true); }
  function step() { return false; }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 700, h = obj.h || 420;
    const sc = Math.min(w / 700, h / 420);
    const st = Solver.evalTempScales(p.tempC, p.exactZero, p.x0, p.x100);
    const layers = obj.layers || {};

    Rend.drawFrame(ctx, w, h, '🌡️ THM03 — Thang nhiệt độ (°C ↔ K ↔ °F) & Nhiệt kế sai chuẩn (Bài 3)', th, sc, `${Core.fmtVi(st.C, 1)} °C = ${Core.fmtVi(st.K, 1)} K`);

    const cols = p.showCustomX
      ? [
          { lbl: 'Celsius (°C)', val: st.C, vMin: -273, vMax: 150, col: th.danger, marks: [-273, 0, 100] },
          { lbl: 'Kelvin (K)', val: st.K, vMin: 0, vMax: 423, col: th.primary, marks: [0, 273, 373] },
          { lbl: 'Fahrenheit (°F)', val: st.F, vMin: -459, vMax: 302, col: th.accent, marks: [-459, 32, 212] },
          { lbl: 'Thang X (Lạ)', val: st.X, vMin: p.x0 - 2.73 * (p.x100 - p.x0), vMax: p.x0 + 1.5 * (p.x100 - p.x0), col: th.tertiary, marks: [p.x0, p.x100] }
        ]
      : [
          { lbl: 'Celsius (°C)', val: st.C, vMin: -273, vMax: 150, col: th.danger, marks: [-273, 0, 100] },
          { lbl: 'Kelvin (K)', val: st.K, vMin: 0, vMax: 423, col: th.primary, marks: [0, 273, 373] },
          { lbl: 'Fahrenheit (°F)', val: st.F, vMin: -459, vMax: 302, col: th.accent, marks: [-459, 32, 212] }
        ];

    const topY = 64 * sc, botY = h - 102 * sc, tubeH = botY - topY;
    const areaW = p.showCustomX ? w * 0.58 : w - 40 * sc;
    const frac = (p.tempC - (-273)) / (150 - (-273));
    const curY = botY - frac * tubeH;

    ctx.save();
    // Horizontal alignment line across all thermometers
    ctx.strokeStyle = th.accent; ctx.lineWidth = 1.4 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
    ctx.beginPath(); ctx.moveTo(22 * sc, curY); ctx.lineTo(areaW, curY); ctx.stroke();
    ctx.setLineDash([]);

    // Reference lines for 0°C (Ice) & 100°C (Boil)
    const yIce = botY - ((0 + 273) / 423) * tubeH;
    const yBoil = botY - ((100 + 273) / 423) * tubeH;
    ctx.strokeStyle = th.grid; ctx.lineWidth = 1 * sc;
    [yIce, yBoil].forEach((yy) => { ctx.beginPath(); ctx.moveTo(22 * sc, yy); ctx.lineTo(areaW, yy); ctx.stroke(); });

    cols.forEach((c, idx) => {
      const cx = 24 * sc + (idx + 0.5) * ((areaW - 24 * sc) / cols.length);
      // Glass tube
      Rend.roundRectPath(ctx, cx - 8 * sc, topY, 16 * sc, tubeH, 8 * sc);
      ctx.fillStyle = th.panelBg; ctx.fill(); ctx.strokeStyle = th.border; ctx.lineWidth = 1.3 * sc; ctx.stroke();
      // Mercury fill
      const fh = Math.max(4 * sc, botY - curY);
      ctx.fillStyle = c.col;
      ctx.fillRect(cx - 5 * sc, curY, 10 * sc, fh);
      // Bulb
      ctx.beginPath(); ctx.arc(cx, botY + 8 * sc, 11 * sc, 0, Core.TWO_PI); ctx.fill();
      // Header & Value
      ctx.fillStyle = c.col; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(c.lbl, cx, topY - 4 * sc);
      ctx.fillStyle = th.text; ctx.textBaseline = 'top';
      ctx.fillText(Core.fmtVi(c.val, 1), cx, botY + 21 * sc);
    });

    // Draggable handle on first column
    const hX = 24 * sc + 0.5 * ((areaW - 24 * sc) / cols.length);
    Rend.drawDragHandle(ctx, hX, curY, `${Core.fmtVi(p.tempC, 0)}°C`, th.accent, th, sc * 0.9);
    obj._tMap = { topY, botY, tubeH };
    obj._hTemp = { x: hX, y: curY };

    // Right side linear calibration plot t(°C) vs X (when showCustomX)
    if (p.showCustomX) {
      const plotBox = { x: areaW + 10 * sc, y: 50 * sc, w: w - areaW - 26 * sc, h: h - 134 * sc };
      Rend.drawPlot(ctx, plotBox, [{
        points: [{ x: p.x0, y: 0 }, { x: p.x100, y: 100 }],
        color: th.tertiary, lineWidth: 2.4
      }], {
        theme: th, sc, title: 'Đồ thị hiệu chuẩn tuyến tính t(°C) theo Thang X',
        xMin: Math.min(0, p.x0 - 15), xMax: p.x100 + 20, yMin: -20, yMax: 120, xLabel: 'Giá trị X',
        dots: [
          { x: p.x0, y: 0, color: th.primary, label: `(${p.x0};0)` },
          { x: p.x100, y: 100, color: th.danger, label: `(${p.x100};100)` },
          { x: st.X, y: st.C, color: th.accent, r: 5 }
        ]
      });
    }
    ctx.restore();

    if (layers.showResults !== false) {
      Rend.drawReadout(ctx, 16 * sc, h - 62 * sc, w - 32 * sc, [
        { text: `t = ${Core.fmtVi(st.C, 2)} °C  ⇔  T = t + ${st.offset} = ${Core.fmtVi(st.K, 2)} K  ⇔  ${Core.fmtVi(st.F, 1)} °F${p.showCustomX ? `  ⇔  X = ${Core.fmtVi(st.X, 2)}°X` : ''}`, color: th.accent, bold: true },
        { text: `Công thức đổi thang lạ: t(°C) = 100·(X − X₀)/(X₁₀₀ − X₀) với X₀=${p.x0}, X₁₀₀=${p.x100} — Kéo cột thủy ngân để đối chiếu!`, color: th.text }
      ], th, sc);
    }
  }

  function getLocalHandles(obj) { return obj._hTemp ? [{ role: 'temp_lvl', x: obj._hTemp.x, y: obj._hTemp.y }] : []; }
  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'temp_lvl' || !obj._tMap) return false;
    const { botY, tubeH } = obj._tMap;
    const frac = Core.clamp((botY - ly) / Math.max(1, tubeH), 0, 1);
    obj.params.tempC = Math.round(-273 + frac * 423);
    return true;
  }

  const controlSchema = [
    { id: 'presets', label: 'Mốc nhiệt độ chuẩn (0 K, Đá tan, Cơ thể, Sôi)', defaultBasic: true },
    { id: 'tempC', label: 'Nhiệt độ t (°C)', defaultBasic: true },
    { id: 'showCustomX', label: 'Bật bài toán Nhiệt kế sai chuẩn (Thang X)', defaultBasic: true },
    { id: 'x0', label: 'Điểm băng tan X₀ trên thang X', defaultBasic: false },
    { id: 'x100', label: 'Điểm nước sôi X₁₀₀ trên thang X', defaultBasic: false },
    { id: 'exactZero', label: 'Dùng chuẩn chính xác 273,15 K', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('presets')) {
      body.appendChild(ui.createSelectChips('Mốc nhiệt độ chuẩn', [
        { key: -273, label: '0 K (-273°C)' },
        { key: 0, label: 'Đá tan (0°C)' },
        { key: 37, label: 'Cơ thể (37°C)' },
        { key: 100, label: 'Sôi (100°C)' }
      ], p.tempC, (v) => { commit(); obj.params.tempC = Number(v); helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('tempC')) {
      body.appendChild(ui.createTouchSlider({ label: 'Nhiệt độ t', min: -273, max: 150, step: 1, value: p.tempC, unit: '°C', onCommit: commit, onChange: (v) => { obj.params.tempC = v; helpers.redraw(); } }));
    }
    if (visibleIds.has('showCustomX')) {
      body.appendChild(ui.createToggleBtn(p.showCustomX ? '📐 Thang đo X (Sai chuẩn): BẬT' : '📐 Thang đo X: TẮT', p.showCustomX, () => { commit(); obj.params.showCustomX = !obj.params.showCustomX; helpers.redraw(); helpers.rerenderPanel(); }, '#0F766E'));
    }
    if (p.showCustomX && visibleIds.has('x0')) {
      body.appendChild(ui.createTouchSlider({ label: 'Mốc 0°C trên thang X (X₀)', min: -20, max: 40, step: 1, value: p.x0, onCommit: commit, onChange: (v) => { obj.params.x0 = v; if (p.x100 < v + 20) obj.params.x100 = v + 20; helpers.redraw(); } }));
    }
    if (p.showCustomX && visibleIds.has('x100')) {
      body.appendChild(ui.createTouchSlider({ label: 'Mốc 100°C trên thang X (X₁₀₀)', min: 30, max: 200, step: 5, value: p.x100, onCommit: commit, onChange: (v) => { obj.params.x100 = v; helpers.redraw(); } }));
    }
    if (visibleIds.has('exactZero')) {
      body.appendChild(ui.createToggleBtn(p.exactZero ? '273,15 K (Chính xác)' : '273 K (SGK làm tròn)', p.exactZero, () => { commit(); obj.params.exactZero = !obj.params.exactZero; helpers.redraw(); helpers.rerenderPanel(); }, '#7C3AED'));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🌡️ THM03: Thang nhiệt độ & Nhiệt kế sai chuẩn', minW: 500, minH: 320, allowRotate: false, hidePlayback: true, validateParams, createDefaultState, reset, step, draw, getLocalHandles, dragLocalHandle, controlSchema, renderControls };
});
