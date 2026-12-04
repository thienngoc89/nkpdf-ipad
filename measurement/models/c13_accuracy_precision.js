/**
 * Model C13 — Sai số hệ thống & Sai số ngẫu nhiên (Độ đúng Accuracy vs Độ chụm Precision)
 * SGK Vật lí 10 KNTT, Bài 3 — Khái niệm sai số hệ thống và sai số ngẫu nhiên.
 * Deterministic mulberry32(seed) PRNG + Box-Muller transform for 100% reproducible classroom examples!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Guide) {
  'use strict';

  const PRESETS = {
    high_high: { label: 'Đúng cao · Chụm cao', biasX: 0.0, biasY: 0.0, spread: 0.11, desc: 'Sai số hệ thống nhỏ, sai số ngẫu nhiên nhỏ (phép đo chuẩn).' },
    low_high:  { label: 'Đúng thấp · Chụm cao', biasX: 0.42, biasY: -0.34, spread: 0.11, desc: 'Sai số hệ thống lớn (lệch cùng chiều), sai số ngẫu nhiên nhỏ.' },
    high_low:  { label: 'Đúng cao · Chụm thấp', biasX: 0.02, biasY: -0.02, spread: 0.36, desc: 'Sai số hệ thống nhỏ (trung bình gần tâm), sai số ngẫu nhiên lớn.' },
    low_low:   { label: 'Đúng thấp · Chụm thấp', biasX: 0.38, biasY: -0.32, spread: 0.36, desc: 'Cả sai số hệ thống và sai số ngẫu nhiên đều lớn.' }
  };

  const DEFAULT_PARAMS = {
    preset: 'low_high',
    viewMode: 'target', // 'target' (2D bullseye) | 'dist1d' (1D value distribution)
    seed: 42,
    sampleCount: 10,
    biasX: 0.42,
    biasY: -0.34,
    spread: 0.11
  };

  const controlSchema = [
    { id: 'presets', label: '4 trường hợp Độ đúng (Accuracy) × Độ chụm (Precision)', defaultBasic: true },
    { id: 'view_seed', label: 'Dạng hiển thị (Bia ngắm 2D / Phân bố 1D) & Số lần đo', defaultBasic: true },
    { id: 'params_ctrl', label: 'Độ lệch hệ thống · Độ phân tán ngẫu nhiên', defaultBasic: false }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    if (!PRESETS[p.preset]) p.preset = 'low_high';
    p.viewMode = p.viewMode === 'dist1d' ? 'dist1d' : 'target';
    p.seed = Math.max(1, Math.round(Core.safeNum(p.seed, 42)));
    p.sampleCount = Core.clamp(Math.round(Core.safeNum(p.sampleCount, 10)), 3, 25);
    p.biasX = Core.clamp(Core.safeNum(p.biasX, 0.42), -0.7, 0.7);
    p.biasY = Core.clamp(Core.safeNum(p.biasY, -0.34), -0.7, 0.7);
    p.spread = Core.clamp(Core.safeNum(p.spread, 0.11), 0.03, 0.55);
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 370;
    const h = 340;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c13_accuracy_precision',
      shapeId: 'vl10_meas_c13',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 250,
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

  // Deterministic PRNG mulberry32 (reproducible across runs & devices!)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateShots(rawParams) {
    const p = validateParams(rawParams);
    const rng = mulberry32(p.seed);
    const pts = [];
    for (let i = 0; i < p.sampleCount; i++) {
      const u1 = Math.max(1e-6, rng());
      const u2 = rng();
      const mag = Math.sqrt(-2 * Math.log(u1));
      const z0 = mag * Math.cos(2 * Math.PI * u2);
      const z1 = mag * Math.sin(2 * Math.PI * u2);
      const x = Core.clamp(p.biasX + z0 * p.spread * 0.65, -0.92, 0.92);
      const y = Core.clamp(p.biasY + z1 * p.spread * 0.65, -0.92, 0.92);
      pts.push({ x, y });
    }
    const mx = pts.reduce((s, q) => s + q.x, 0) / pts.length;
    const my = pts.reduce((s, q) => s + q.y, 0) / pts.length;
    const meanDistFromTrue = Math.hypot(mx, my);
    const stdDev = Math.sqrt(pts.reduce((s, q) => s + (q.x - mx) ** 2 + (q.y - my) ** 2, 0) / pts.length);
    return { params: p, pts, meanX: mx, meanY: my, meanDistFromTrue, stdDev };
  }

  function computeMeasurement(obj) {
    return generateShots(obj.params);
  }

  function hitTestLocal(obj, lx, ly) {
    const w = Math.max(250, obj.w || 370);
    const h = Math.max(240, obj.h || 340);
    return Transform.distToRect(lx, ly, 6, 6, w - 12, h - 12);
  }

  function draw(ctx, obj, theme) {
    const res = generateShots(obj.params);
    const p = res.params;
    const w = Math.max(250, obj.w || 370);
    const h = Math.max(240, obj.h || 340);
    const sc = Core.clamp(Math.min(w / 360, h / 330), 0.72, 1.8);
    const layers = obj.layers || {};
    const th = theme || {
      primary: '#FFFFFF', accent: '#FFD54F', needle: '#FF7A2F', guide: '#38BDF8',
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.84)',
      halo: 'rgba(8,36,30,0.92)', hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    ctx.save();
    Guide.drawRoundedRect(ctx, 4 * sc, 4 * sc, w - 8 * sc, h - 8 * sc, 10 * sc);
    ctx.fillStyle = th.cardBg || th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 1.6 * sc;
    ctx.strokeStyle = th.muted;
    ctx.stroke();

    const presetInfo = PRESETS[p.preset] || PRESETS.low_high;
    ctx.font = `800 ${Math.round(11.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = th.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(layers.showReading ? `🎯 ${presetInfo.label}` : '🎯 Đoán loại sai số (Hệ thống / Ngẫu nhiên)', w * 0.5, 11 * sc);

    if (p.viewMode === 'target') {
      const rMax = Math.min(w * 0.34, (h - 115 * sc) * 0.46);
      const cx = w * 0.5;
      const cy = 34 * sc + rMax;

      // 4 concentric target rings
      [1.0, 0.72, 0.44, 0.18].forEach((f, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, rMax * f, 0, Math.PI * 2);
        ctx.fillStyle = idx === 3
          ? 'rgba(239, 68, 68, 0.35)'
          : (idx % 2 === 0 ? (th.isDark ? 'rgba(30,41,59,0.72)' : 'rgba(226,232,240,0.65)') : (th.isDark ? 'rgba(15,23,42,0.85)' : '#FFFFFF'));
        ctx.fill();
        ctx.lineWidth = 1.3 * sc;
        ctx.strokeStyle = idx === 3 ? '#EF4444' : th.muted;
        ctx.stroke();
      });

      // Crosshairs through true center
      ctx.strokeStyle = th.muted;
      ctx.lineWidth = 1 * sc;
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath();
      ctx.moveTo(cx - rMax, cy); ctx.lineTo(cx + rMax, cy);
      ctx.moveTo(cx, cy - rMax); ctx.lineTo(cx, cy + rMax);
      ctx.stroke();
      ctx.setLineDash([]);

      // Shots
      for (const q of res.pts) {
        const px = cx + q.x * rMax;
        const py = cy + q.y * rMax;
        ctx.beginPath();
        ctx.arc(px, py, 4.2 * sc, 0, Math.PI * 2);
        ctx.fillStyle = th.needle;
        ctx.fill();
        ctx.lineWidth = 1.2 * sc;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }

      // Mean cluster marker + systematic bias arrow from true center
      const mpx = cx + res.meanX * rMax;
      const mpy = cy + res.meanY * rMax;
      if (layers.showGuides && res.meanDistFromTrue > 0.12) {
        Guide.drawVectorArrow(ctx, cx, cy, mpx, mpy, { sc, color: th.guide, width: 2, headLen: 8 });
      }
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 2 * sc;
      ctx.beginPath();
      ctx.moveTo(mpx - 5 * sc, mpy - 5 * sc); ctx.lineTo(mpx + 5 * sc, mpy + 5 * sc);
      ctx.moveTo(mpx + 5 * sc, mpy - 5 * sc); ctx.lineTo(mpx - 5 * sc, mpy + 5 * sc);
      ctx.stroke();
    } else {
      // 1D value distribution plot around true value A_true = 10.0
      const ax1 = 30 * sc, ax2 = w - 30 * sc, ay = h * 0.48;
      Guide.drawVectorArrow(ctx, ax1, ay, ax2, ay, { sc, color: th.primary, width: 1.8 });
      const midX = (ax1 + ax2) * 0.5;
      const halfW = (ax2 - ax1) * 0.44;
      // True value dashed vertical line
      Guide.drawDashedGuide(ctx, midX, ay - 62 * sc, midX, ay + 18 * sc, { sc, color: '#22C55E', width: 2 });
      ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#22C55E';
      ctx.textAlign = 'center';
      ctx.fillText('Giá trị thực', midX, ay - 66 * sc);

      res.pts.forEach((q, i) => {
        const px = midX + q.x * halfW;
        const py = ay - 14 * sc - (i % 4) * 11 * sc;
        ctx.beginPath();
        ctx.arc(px, py, 4 * sc, 0, Math.PI * 2);
        ctx.fillStyle = th.needle;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.1 * sc;
        ctx.stroke();
      });
    }

    // Bottom explanation card
    const lines = [];
    if (layers.showReading) {
      lines.push({ text: presetInfo.desc, color: th.accent, bold: true });
      lines.push({
        text: `Độ lệch tâm (hệ thống): ${Core.fmt(res.meanDistFromTrue, 2)}  ·  Độ phân tán (ngẫu nhiên): ${Core.fmt(res.stdDev, 2)}`,
        color: th.guide, bold: false
      });
    } else {
      lines.push({ text: `n = ${p.sampleCount} lần đo (seed #${p.seed}) · Hãy nhận xét độ đúng & độ chụm`, color: th.secondary, bold: false });
    }
    Guide.drawReadoutCard(ctx, 14 * sc, h - 66 * sc, w - 28 * sc, lines, { sc, theme: th, fontSize: 9.8 });
    ctx.restore();
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const p = validateParams(obj.params);
    const update = (patch, rerender = false) => {
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      if (rerender) helpers.rerenderPanel();
    };

    if (ctrlId === 'presets') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      Object.entries(PRESETS).forEach(([k, pr]) => {
        g.appendChild(ui.createToggleBtn(pr.label, p.preset === k, () => {
          helpers.commitUndo();
          update({ preset: k, biasX: pr.biasX, biasY: pr.biasY, spread: pr.spread }, true);
        }, '#0284C7'));
      });
      return g;
    }

    if (ctrlId === 'view_seed') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const rowV = document.createElement('div');
      rowV.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowV.appendChild(ui.createToggleBtn('🎯 Bia ngắm 2D', p.viewMode === 'target', () => { helpers.commitUndo(); update({ viewMode: 'target' }, true); }, '#0F766E'));
      rowV.appendChild(ui.createToggleBtn('📊 Phân bố 1D', p.viewMode === 'dist1d', () => { helpers.commitUndo(); update({ viewMode: 'dist1d' }, true); }, '#0F766E'));
      box.appendChild(rowV);

      box.appendChild(ui.createSlider({
        label: 'Số lần đo (n)', value: p.sampleCount, min: 4, max: 20, step: 1,
        fmt: (v) => `${v} lần`,
        onCommit: helpers.commitUndo,
        onChange: (nv) => update({ sampleCount: nv }, false)
      }));
      return box;
    }

    if (ctrlId === 'params_ctrl') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      box.appendChild(ui.createSlider({
        label: 'Lệch hệ thống (bias)', value: p.biasX, min: -0.6, max: 0.6, step: 0.05,
        fmt: (v) => Core.fmt(v, 2), onCommit: helpers.commitUndo,
        onChange: (nv) => update({ biasX: nv }, false)
      }));
      box.appendChild(ui.createSlider({
        label: 'Phân tán ngẫu nhiên', value: p.spread, min: 0.04, max: 0.5, step: 0.02,
        fmt: (v) => Core.fmt(v, 2), onCommit: helpers.commitUndo,
        onChange: (nv) => update({ spread: nv }, false)
      }));
      return box;
    }
    return null;
  }

  return {
    modelKey: 'c13_accuracy_precision',
    shapeId: 'vl10_meas_c13',
    title: '🎯 C13: Sai số hệ thống & Ngẫu nhiên',
    minW: 250,
    minH: 240,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    generateShots,
    computeMeasurement,
    hitTestLocal,
    draw,
    renderControl
  };
});
