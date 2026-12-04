/**
 * Model C15 — Đồ thị thực nghiệm & Ô bao sai số (SGK Vật lí 10 KNTT, Bài 3, Hình 3.2)
 * Generalized experimental plotter for d-t, v-t, F-Δl, U-I, t-τ, p-V!
 * Features: draggable data points, 2Δx × 2Δy error boxes, OLS linear regression (with Sxx=0 guard),
 * and honest separation of nonlinear theoretical curves (never forces linear fit on p=k/V!).
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompCoordAxes) || (typeof require === 'function' ? require('../components/coord_axes.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = model;
  }
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels[model.shapeId] = model;
    root.NKMeasurementModels[model.modelKey] = model;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, CoordAxes, Guide) {
  'use strict';

  const PRESETS = {
    dt: {
      label: 'd – t', xLabel: 't (s)', yLabel: 'd (m)', linear: true,
      points: [
        { x: 1, y: 2.1, dx: 0.1, dy: 0.25 },
        { x: 2, y: 3.9, dx: 0.1, dy: 0.25 },
        { x: 3, y: 6.2, dx: 0.1, dy: 0.25 },
        { x: 4, y: 8.0, dx: 0.1, dy: 0.25 },
        { x: 5, y: 10.1, dx: 0.1, dy: 0.25 }
      ]
    },
    hooke: {
      label: 'F – Δl', xLabel: 'Δl (cm)', yLabel: 'F (N)', linear: true,
      points: [
        { x: 2, y: 1.0, dx: 0.2, dy: 0.15 },
        { x: 4, y: 2.1, dx: 0.2, dy: 0.15 },
        { x: 6, y: 2.9, dx: 0.2, dy: 0.15 },
        { x: 8, y: 4.0, dx: 0.2, dy: 0.15 },
        { x: 10, y: 5.1, dx: 0.2, dy: 0.15 }
      ]
    },
    ui: {
      label: 'U – I', xLabel: 'I (A)', yLabel: 'U (V)', linear: true,
      points: [
        { x: 0.2, y: 1.0, dx: 0.02, dy: 0.15 },
        { x: 0.4, y: 2.0, dx: 0.02, dy: 0.15 },
        { x: 0.6, y: 3.1, dx: 0.02, dy: 0.15 },
        { x: 0.8, y: 3.9, dx: 0.02, dy: 0.15 },
        { x: 1.0, y: 5.0, dx: 0.02, dy: 0.15 }
      ]
    },
    pv: {
      label: 'p – V (phi tuyến)', xLabel: 'V (L)', yLabel: 'p (atm)', linear: false,
      kTheory: 4.0,
      points: [
        { x: 1.0, y: 4.0, dx: 0.1, dy: 0.2 },
        { x: 1.5, y: 2.7, dx: 0.1, dy: 0.2 },
        { x: 2.0, y: 2.0, dx: 0.1, dy: 0.2 },
        { x: 3.0, y: 1.35, dx: 0.1, dy: 0.15 },
        { x: 4.0, y: 1.0, dx: 0.1, dy: 0.15 }
      ]
    }
  };

  const DEFAULT_PARAMS = {
    presetKey: 'dt',
    xLabel: 't (s)',
    yLabel: 'd (m)',
    isLinearModel: true,
    kTheory: 4.0,
    errorStyle: 'box', // 'box' (SGK H.3.2 2Δx×2Δy) | 'bars' | 'both' | 'none'
    showFit: true,
    showPolyline: false,
    points: PRESETS.dt.points.map((p) => ({ ...p }))
  };

  const controlSchema = [
    { id: 'presets', label: 'Chọn hệ đồ thị thực nghiệm (d–t · F–Δl · U–I · p–V)', defaultBasic: true },
    { id: 'error_style', label: 'Kiểu biểu diễn sai số (Ô bao 2Δx×2Δy H.3.2 / Thanh / Cả hai)', defaultBasic: true },
    { id: 'layers', label: 'Đường hồi quy OLS · Nối điểm · Hiện phương trình & R²', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.xLabel = String(p.xLabel || 'x');
    p.yLabel = String(p.yLabel || 'y');
    p.isLinearModel = p.isLinearModel !== false;
    p.kTheory = Core.safeNum(p.kTheory, 4.0);
    if (!['box', 'bars', 'both', 'none'].includes(p.errorStyle)) p.errorStyle = 'box';
    p.showFit = p.showFit !== false;
    p.showPolyline = Boolean(p.showPolyline);
    if (!Array.isArray(p.points) || p.points.length < 2) {
      p.points = DEFAULT_PARAMS.points.map((pt) => ({ ...pt }));
    } else {
      p.points = p.points.slice(0, 12).map((pt) => ({
        x: Core.safeNum(pt && pt.x, 0),
        y: Core.safeNum(pt && pt.y, 0),
        dx: Math.max(0, Core.safeNum(pt && pt.dx, 0.1)),
        dy: Math.max(0, Core.safeNum(pt && pt.dy, 0.2))
      }));
    }
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 480;
    const h = 360;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c15_experimental_graph',
      shapeId: 'vl10_meas_c15',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 320,
      minH: 240,
      teachMode: 'explain',
      layers: { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: true },
      colorScheme: 'auto',
      color: (style && style.color) || '#FFFFFF',
      width: Math.max(1.6, (style && style.width) || 2.0),
      params: validateParams(DEFAULT_PARAMS),
      labelOffsets: {}
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, DEFAULT_PARAMS, true);
    obj.angle = 0;
    obj.teachMode = 'explain';
  }

  /**
   * Pure Ordinary Least Squares Linear Regression with Sxx=0 singularity protection!
   */
  function computeLinearRegression(points) {
    const pts = Array.isArray(points) ? points : [];
    const n = pts.length;
    if (n < 2) return { valid: false, reason: 'Cần ít nhất 2 điểm dữ liệu', a: 0, b: 0, r2: 0 };
    const mx = pts.reduce((s, p) => s + p.x, 0) / n;
    const my = pts.reduce((s, p) => s + p.y, 0) / n;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of pts) {
      const dx = p.x - mx;
      const dy = p.y - my;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    if (sxx < 1e-12) {
      return { valid: false, reason: 'Các điểm có cùng hoành độ x', a: 0, b: 0, r2: 0 };
    }
    const a = sxy / sxx;
    const b = my - a * mx;
    const r2 = syy < 1e-12 ? 1 : Core.clamp((sxy * sxy) / (sxx * syy), 0, 1);
    return { valid: true, a, b, r2, mx, my, sxx };
  }

  function computeBounds(points) {
    let xMin = 0, yMin = 0, xMax = 1, yMax = 1;
    for (const p of points) {
      xMin = Math.min(xMin, p.x - p.dx);
      yMin = Math.min(yMin, p.y - p.dy);
      xMax = Math.max(xMax, p.x + p.dx);
      yMax = Math.max(yMax, p.y + p.dy);
    }
    const xPad = Math.max(0.2, (xMax - xMin) * 0.14);
    const yPad = Math.max(0.2, (yMax - yMin) * 0.16);
    return { xMin: xMin < 0 ? xMin - xPad : 0, xMax: xMax + xPad, yMin: yMin < 0 ? yMin - yPad : 0, yMax: yMax + yPad };
  }

  function getLocalLayout(obj) {
    const p = validateParams(obj.params);
    const w = Math.max(320, obj.w || 480);
    const h = Math.max(240, obj.h || 360);
    const sc = Core.clamp(Math.min(w / 460, h / 350), 0.72, 1.8);
    const plotBox = { x: 52 * sc, y: 36 * sc, w: w - 82 * sc, h: h - 118 * sc };
    const bounds = computeBounds(p.points);
    const proj = CoordAxes.createPlotTransform(plotBox, bounds);
    return { w, h, sc, plotBox, bounds, proj, params: p };
  }

  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    const reg = p.isLinearModel ? computeLinearRegression(p.points) : { valid: false, reason: 'Mô hình phi tuyến (chỉ vẽ đường lí thuyết tham chiếu)' };
    return { params: p, reg };
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    return Transform.distToRect(lx, ly, 8 * L.sc, 8 * L.sc, L.w - 16 * L.sc, L.h - 16 * L.sc);
  }

  function getLocalHandles(obj) {
    const L = getLocalLayout(obj);
    return L.params.points.map((pt, idx) => ({
      x: L.proj.toPxX(pt.x),
      y: L.proj.toPxY(pt.y),
      role: `c15_pt_${idx}`
    }));
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (typeof role !== 'string' || !role.startsWith('c15_pt_')) return false;
    const idx = parseInt(role.slice(7), 10);
    const L = getLocalLayout(obj);
    if (!Number.isInteger(idx) || idx < 0 || idx >= L.params.points.length) return false;
    const nx = Core.roundDec(Core.clamp(L.proj.toDataX(lx), L.bounds.xMin, L.bounds.xMax), 2);
    const ny = Core.roundDec(Core.clamp(L.proj.toDataY(ly), L.bounds.yMin, L.bounds.yMax), 2);
    const nextPts = L.params.points.map((pt, i) => (i === idx ? { ...pt, x: nx, y: ny } : { ...pt }));
    Core.syncParamsInPlace(obj, validateParams, { points: nextPts });
    return true;
  }

  function draw(ctx, obj, theme) {
    const L = getLocalLayout(obj);
    const p = L.params;
    const sc = L.sc;
    const layers = obj.layers || {};
    const th = theme || {
      primary: '#FFFFFF', accent: '#FFD54F', needle: '#FF7A2F', guide: '#38BDF8',
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.82)',
      halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    ctx.save();
    Guide.drawRoundedRect(ctx, 4 * sc, 4 * sc, L.w - 8 * sc, L.h - 8 * sc, 10 * sc);
    ctx.fillStyle = th.cardBg || th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 1.6 * sc;
    ctx.strokeStyle = th.muted;
    ctx.stroke();

    // 1. Axes & grid
    CoordAxes.drawAxes(ctx, L.proj, { sc, theme: th, xLabel: p.xLabel, yLabel: p.yLabel });

    // 2. Optional polyline
    if (p.showPolyline && p.points.length >= 2) {
      const sorted = p.points.slice().sort((a, b) => a.x - b.x);
      ctx.strokeStyle = th.secondary;
      ctx.lineWidth = 1.4 * sc;
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath();
      sorted.forEach((pt, i) => {
        const px = L.proj.toPxX(pt.x), py = L.proj.toPxY(pt.y);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Linear OLS Fit OR Nonlinear Theoretical Curve (NEVER mixes them!)
    const reg = p.isLinearModel ? computeLinearRegression(p.points) : null;
    if (p.showFit) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(L.plotBox.x, L.plotBox.y, L.plotBox.w, L.plotBox.h);
      ctx.clip();
      if (p.isLinearModel && reg && reg.valid) {
        const x1 = L.bounds.xMin, x2 = L.bounds.xMax;
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 2.2 * sc;
        ctx.beginPath();
        ctx.moveTo(L.proj.toPxX(x1), L.proj.toPxY(reg.a * x1 + reg.b));
        ctx.lineTo(L.proj.toPxX(x2), L.proj.toPxY(reg.a * x2 + reg.b));
        ctx.stroke();
      } else if (!p.isLinearModel) {
        // Theoretical hyperbola p = k / V
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 2.0 * sc;
        ctx.setLineDash([6 * sc, 4 * sc]);
        ctx.beginPath();
        let started = false;
        const steps = 60;
        for (let i = 1; i <= steps; i++) {
          const xv = Math.max(0.15, L.bounds.xMin + ((L.bounds.xMax - L.bounds.xMin) * i) / steps);
          const yv = p.kTheory / xv;
          if (yv > L.bounds.yMax * 1.4) continue;
          const px = L.proj.toPxX(xv), py = L.proj.toPxY(yv);
          if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // 4. Data points + SGK error boxes / error bars
    CoordAxes.drawDataPointsWithErrors(ctx, L.proj, p.points, {
      sc, errorStyle: p.errorStyle, pointColor: th.needle, errColor: th.guide
    });

    // 5. Bottom info card
    if (layers.showReading || layers.showFormula) {
      const lines = [];
      if (p.isLinearModel && reg && reg.valid && layers.showReading) {
        const bSign = reg.b >= 0 ? '+' : '−';
        lines.push({
          text: `Đường khớp tuyến tính (OLS): y = ${Core.fmt(reg.a, 3)}·x ${bSign} ${Core.fmt(Math.abs(reg.b), 3)}   (R² = ${Core.fmt(reg.r2, 4)})`,
          color: th.accent, bold: true
        });
      } else if (!p.isLinearModel) {
        lines.push({ text: `Đường lí thuyết (tham chiếu phi tuyến): y = ${Core.fmtClean(p.kTheory, 2)} / x`, color: th.accent, bold: true });
      }
      lines.push({ text: `Ô bao sai số 2Δx × 2Δy (Hình 3.2 SGK) · Kéo từng điểm trực tiếp trên đồ thị`, color: th.secondary, bold: false });
      Guide.drawReadoutCard(ctx, 16 * sc, L.plotBox.y + L.plotBox.h + 32 * sc, L.w - 32 * sc, lines, { sc, theme: th, fontSize: 9.8 });
    }
    ctx.restore();
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const p = validateParams(obj.params);
    const layers = obj.layers || (obj.layers = {});
    const update = (patch, rerender = false) => {
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      if (rerender) helpers.rerenderPanel();
    };

    if (ctrlId === 'presets') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      Object.entries(PRESETS).forEach(([k, pr]) => {
        g.appendChild(ui.createToggleBtn(pr.label, p.presetKey === k, () => {
          helpers.commitUndo();
          update({
            presetKey: k, xLabel: pr.xLabel, yLabel: pr.yLabel,
            isLinearModel: pr.linear, kTheory: pr.kTheory || 4.0,
            points: pr.points.map((pt) => ({ ...pt }))
          }, true);
        }, '#0284C7'));
      });
      return g;
    }

    if (ctrlId === 'error_style') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      [['box', '⬜ Ô bao 2Δx×2Δy'], ['bars', '┼ Thanh sai số'], ['both', '✨ Cả hai'], ['none', 'Ẩn sai số']].forEach(([sk, lbl]) => {
        g.appendChild(ui.createToggleBtn(lbl, p.errorStyle === sk, () => { helpers.commitUndo(); update({ errorStyle: sk }, true); }, '#0F766E'));
      });
      return g;
    }

    if (ctrlId === 'layers') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(p.showFit ? '✓ Đường khớp / LT' : 'Đường khớp: Ẩn', p.showFit, () => { helpers.commitUndo(); update({ showFit: !p.showFit }, true); }));
      g.appendChild(ui.createToggleBtn(p.showPolyline ? '✓ Nối điểm' : 'Nối điểm: Tắt', p.showPolyline, () => { helpers.commitUndo(); update({ showPolyline: !p.showPolyline }, true); }));
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ PT & R²' : 'PT & R²: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      return g;
    }
    return null;
  }

  return {
    modelKey: 'c15_experimental_graph',
    shapeId: 'vl10_meas_c15',
    title: '📈 C15: Đồ thị thực nghiệm & Ô sai số',
    minW: 320,
    minH: 240,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    computeLinearRegression,
    computeMeasurement,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    draw,
    renderControl
  };
});
