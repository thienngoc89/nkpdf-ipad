/**
 * Model C08 — Đồng hồ bấm giây (Hiện số Hình 3.1 SGK & Đồng hồ kim cơ)
 * SGK Vật lí 10 KNTT, Bài 3 (Hình 3.1) & Tái sử dụng Chương II (Đo tốc độ).
 * Uses performance.now() wall-clock deltas (NEVER frame counting!) for 100% FPS independence.
 * Reuses: NKMeasurementCore, NKMeasurementTransform, NKMeasCompArcDial, NKMeasCompNeedle, NKMeasCompDigitalDisplay, NKMeasCompGuideLines.
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompArcDial) || (typeof require === 'function' ? require('../components/arc_dial.js') : null),
    (root && root.NKMeasCompNeedle) || (typeof require === 'function' ? require('../components/needle.js') : null),
    (root && root.NKMeasCompDigitalDisplay) || (typeof require === 'function' ? require('../components/digital_display.js') : null),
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, ArcDial, Needle, DigitalDisp, Guide) {
  'use strict';

  const DEFAULT_PARAMS = {
    kind: 'digital',     // 'digital' | 'analog'
    resolution: 0.01,    // 0.01 s | 0.1 s | 0.2 s
    elapsedSec: 12.47,   // seconds
    laps: [],
    instErrRule: 'half_div',
    customInstErr: 0.01,
    roundRule: 'sgk'
  };

  const controlSchema = [
    { id: 'kind_res', label: 'Kiểu đồng hồ (Hiện số Hình 3.1 / Kim cơ) & ĐCNN', defaultBasic: true },
    { id: 'realtime_ctrl', label: 'Bấm giờ thực (Start / Stop / Lap / Reset)', defaultBasic: true },
    { id: 'manual_time', label: 'Đặt thời gian bài tập (tĩnh) để học sinh đọc', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn số chỉ, GHĐ–ĐCNN, sai số', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.kind = p.kind === 'analog' ? 'analog' : 'digital';
    p.resolution = [0.01, 0.1, 0.2].includes(Number(p.resolution)) ? Number(p.resolution) : 0.01;
    p.elapsedSec = Core.clamp(Core.safeNum(p.elapsedSec, 0), 0, 3599.99);
    p.laps = Array.isArray(p.laps) ? p.laps.slice(0, 6).map((v) => Core.clamp(Core.safeNum(v, 0), 0, 3599.99)) : [];
    if (p.instErrRule !== 'one_div' && p.instErrRule !== 'custom') p.instErrRule = 'half_div';
    p.customInstErr = Math.max(0, Core.safeNum(p.customInstErr, p.resolution * 0.5));
    if (p.roundRule !== 'sigfig1' && p.roundRule !== 'sigfig2') p.roundRule = 'sgk';
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 270;
    const h = 300;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c08_stopwatch',
      shapeId: 'vl10_meas_c08',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      angle: 0,
      allowRotate: true,
      isRunning: false,
      minW: 195,
      minH: 215,
      teachMode: 'explain',
      layers: { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: false },
      colorScheme: 'auto',
      color: (style && style.color) || '#FFFFFF',
      width: Math.max(1.6, (style && style.width) || 2.0),
      params: validateParams(DEFAULT_PARAMS),
      labelOffsets: {}
    };
  }

  function reset(obj) {
    obj.isRunning = false;
    obj._startedAtPerfMs = null;
    obj._baseElapsedSec = 0;
    Core.syncParamsInPlace(obj, validateParams, { ...DEFAULT_PARAMS, kind: (obj.params && obj.params.kind) || 'digital', elapsedSec: 0, laps: [] }, true);
    obj.angle = 0;
    obj.teachMode = 'explain';
  }

  function nowMs() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  /**
   * FPS-independent wall-clock elapsed time computation.
   */
  function computeElapsed(obj, overrideNowMs) {
    const p = validateParams(obj.params);
    let sec = p.elapsedSec;
    if (obj.isRunning && typeof obj._startedAtPerfMs === 'number') {
      const tNow = typeof overrideNowMs === 'number' ? overrideNowMs : nowMs();
      const base = typeof obj._baseElapsedSec === 'number' ? obj._baseElapsedSec : p.elapsedSec;
      sec = Core.clamp(base + Math.max(0, tNow - obj._startedAtPerfMs) / 1000, 0, 3599.99);
    }
    return sec;
  }

  function formatStopwatch(sec, resolution) {
    const s = Math.max(0, Core.safeNum(sec, 0));
    const dec = resolution <= 0.01 ? 2 : 1;
    const snapped = Core.roundToStep(s, resolution, 0);
    const mins = Math.floor(snapped / 60);
    const remSec = snapped - mins * 60;
    const mm = String(mins).padStart(2, '0');
    const wholeS = Math.floor(remSec);
    const frac = Math.round((remSec - wholeS) * Math.pow(10, dec));
    const ss = String(wholeS).padStart(2, '0');
    const ff = String(Math.min(Math.pow(10, dec) - 1, Math.max(0, frac))).padStart(dec, '0');
    return `${mm}:${ss}.${ff}`;
  }

  function start(obj, overrideNowMs) {
    const p = validateParams(obj.params);
    obj._baseElapsedSec = p.elapsedSec;
    obj._startedAtPerfMs = typeof overrideNowMs === 'number' ? overrideNowMs : nowMs();
    obj.isRunning = true;
  }

  function stop(obj, overrideNowMs) {
    if (obj.isRunning) {
      const sec = computeElapsed(obj, overrideNowMs);
      Core.syncParamsInPlace(obj, validateParams, { elapsedSec: Core.roundDec(sec, 3) });
    }
    obj.isRunning = false;
    obj._startedAtPerfMs = null;
    obj._baseElapsedSec = obj.params.elapsedSec;
  }

  function recordLap(obj, overrideNowMs) {
    const sec = Core.roundDec(computeElapsed(obj, overrideNowMs), 2);
    const prev = Array.isArray(obj.params.laps) ? obj.params.laps.slice() : [];
    prev.unshift(sec);
    Core.syncParamsInPlace(obj, validateParams, { elapsedSec: sec, laps: prev.slice(0, 4) });
  }

  function step(obj) {
    if (!obj || !obj.isRunning) return false;
    const sec = computeElapsed(obj);
    obj.params.elapsedSec = Core.roundDec(sec, 3);
    return true;
  }

  function computeMeasurement(obj, overrideNowMs) {
    const p = validateParams(obj.params);
    const sec = computeElapsed(obj, overrideNowMs);
    const timeStr = formatStopwatch(sec, p.resolution);
    const secSpec = Core.buildTickSpec({ minVal: 0, maxVal: 60, stepDiv: 1, majorEvery: 5 });
    const instErrExact = Core.computeInstrumentError(p.resolution, p.instErrRule, p.customInstErr);
    const formatted = Core.formatMeasurementResult(sec, instErrExact, {
      roundRule: p.roundRule, stepDiv: p.resolution, unit: 's'
    });
    return { params: p, sec, timeStr, secSpec, instErrExact, formatted };
  }

  function getLocalLayout(obj) {
    const w = Math.max(195, obj.w || 270);
    const h = Math.max(215, obj.h || 300);
    const sc = Core.clamp(Math.min(w / 260, h / 290), 0.7, 1.8);
    const cx = w * 0.5;
    const bodyR = Math.min(w * 0.42, (h - 78 * sc) * 0.48);
    const cy = 24 * sc + bodyR;
    return { w, h, sc, cx, cy, bodyR };
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    const d = Math.hypot(lx - L.cx, ly - L.cy) - L.bodyR;
    return Math.max(0, d);
  }

  function getLocalHandles(obj) {
    const calc = computeMeasurement(obj);
    if (calc.params.kind !== 'analog' || obj.isRunning) return [];
    const L = getLocalLayout(obj);
    const ang = ArcDial.valueToAngleRad(calc.secSpec, calc.sec % 60, -90, 270);
    return [{ x: L.cx + Math.cos(ang) * L.bodyR * 0.76, y: L.cy + Math.sin(ang) * L.bodyR * 0.76, role: 'c08_hand' }];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'c08_hand' || obj.isRunning) return false;
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj);
    let deg = Core.radToDeg(Math.atan2(ly - L.cy, lx - L.cx));
    while (deg < -90) deg += 360;
    const frac = Core.clamp((deg + 90) / 360, 0, 1);
    const mins = Math.floor(calc.sec / 60);
    const newSec = mins * 60 + Core.roundToStep(frac * 60, Math.max(0.1, calc.params.resolution), 0);
    Core.syncParamsInPlace(obj, validateParams, { elapsedSec: newSec });
    return true;
  }

  function draw(ctx, obj, theme) {
    const calc = computeMeasurement(obj);
    const L = getLocalLayout(obj);
    const sc = L.sc;
    const p = calc.params;
    const layers = obj.layers || {};
    const th = theme || {
      primary: '#FFFFFF', accent: '#FFD54F', needle: '#FF7A2F', guide: '#38BDF8',
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.82)',
      faceFill: 'rgba(11,24,38,0.9)', ok: '#4ADE80', halo: 'rgba(8,36,30,0.92)',
      hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    if (th.cardBg) {
      Guide.drawRoundedRect(ctx, 0, 0, L.w, L.h, 10 * sc);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
    }

    // Top crown & side pushers
    ctx.save();
    ctx.fillStyle = th.secondary;
    ctx.strokeStyle = th.primary;
    ctx.lineWidth = 1.5 * sc;
    Guide.drawRoundedRect(ctx, L.cx - 10 * sc, L.cy - L.bodyR - 15 * sc, 20 * sc, 13 * sc, 4 * sc);
    ctx.fill(); ctx.stroke();
    // Side start/lap pushers at ±34°
    [-34, 34].forEach((deg) => {
      const rad = Core.degToRad(-90 + deg);
      const px = L.cx + Math.cos(rad) * (L.bodyR + 7 * sc);
      const py = L.cy + Math.sin(rad) * (L.bodyR + 7 * sc);
      ctx.beginPath();
      ctx.arc(px, py, 6 * sc, 0, Math.PI * 2);
      ctx.fillStyle = deg > 0 ? (obj.isRunning ? '#EF4444' : '#22C55E') : '#38BDF8';
      ctx.fill();
      ctx.stroke();
    });

    // Main circular stopwatch housing
    ctx.beginPath();
    ctx.arc(L.cx, L.cy, L.bodyR, 0, Math.PI * 2);
    ctx.fillStyle = th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 2.2 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();
    ctx.restore();

    if (p.kind === 'digital') {
      const lcdW = L.bodyR * 1.56;
      const lcdH = L.bodyR * 0.64;
      DigitalDisp.drawDigitalDisplay(ctx, {
        x: L.cx - lcdW * 0.5,
        y: L.cy - lcdH * 0.55,
        w: lcdW,
        h: lcdH,
        sc,
        mode: 'lcd',
        valueText: calc.timeStr,
        unitText: '',
        badges: [obj.isRunning ? '● RUN' : 'STOP', `ĐCNN ${p.resolution}s`],
        subText: p.laps.length ? `LAP1: ${formatStopwatch(p.laps[0], p.resolution)}` : '',
        hiddenAnswer: !layers.showReading,
        theme: th
      });
      ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = th.secondary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('ĐỒNG HỒ BẤM GIÂY (H.3.1)', L.cx, L.cy + lcdH * 0.52);
    } else {
      // Analog stopwatch face (60s outer + 30m subdial)
      ctx.beginPath();
      ctx.arc(L.cx, L.cy, L.bodyR * 0.90, 0, Math.PI * 2);
      ctx.fillStyle = th.faceFill;
      ctx.fill();

      ArcDial.drawArcScale(ctx, {
        spec: calc.secSpec,
        cx: L.cx,
        cy: L.cy,
        radius: L.bodyR * 0.85,
        startDeg: -90,
        endDeg: 264,
        sc,
        tickDir: 'in',
        majorLen: 10,
        midLen: 6,
        minorLen: 4,
        fontSize: 8.5,
        labelOffset: 17,
        color: th.primary,
        mutedColor: th.muted,
        accentColor: th.accent,
        haloColor: th.halo
      });

      // Small minutes subdial
      const subCy = L.cy - L.bodyR * 0.32;
      const subR = L.bodyR * 0.22;
      ctx.beginPath();
      ctx.arc(L.cx, subCy, subR, 0, Math.PI * 2);
      ctx.strokeStyle = th.muted;
      ctx.lineWidth = 1.1 * sc;
      ctx.stroke();
      const minAng = Core.degToRad(-90 + ((calc.sec / 60) % 30) * 12);
      Needle.drawRotaryNeedle(ctx, {
        cx: L.cx, cy: subCy, angleRad: minAng, length: subR * 0.8, tailLength: 3 * sc,
        sc, color: th.guide, pivotFill: th.primary, width: 1.6
      });

      // Main seconds hand
      const secAng = ArcDial.valueToAngleRad(calc.secSpec, calc.sec % 60, -90, 270);
      Needle.drawRotaryNeedle(ctx, {
        cx: L.cx, cy: L.cy, angleRad: secAng, length: L.bodyR * 0.78, tailLength: L.bodyR * 0.16,
        sc, color: th.needle, pivotFill: th.primary, width: 2.3
      });
    }

    // Bottom readout card
    if (layers.showReading || layers.showRangeDiv) {
      const lines = [];
      if (layers.showReading) {
        lines.push({
          text: layers.showError ? `t = ${calc.formatted.formatted}` : `t = ${Core.fmt(calc.sec, p.resolution <= 0.01 ? 2 : 1)} s (${calc.timeStr})`,
          color: th.accent, bold: true
        });
      }
      if (layers.showRangeDiv) {
        lines.push({ text: `ĐCNN: ${p.resolution} s  ·  ${obj.isRunning ? 'Đang chạy' : 'Đang dừng'}`, color: th.secondary, bold: false });
      }
      Guide.drawReadoutCard(ctx, 14 * sc, L.cy + L.bodyR + 8 * sc, L.w - 28 * sc, lines, { sc, theme: th, fontSize: 10 });
    }
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const calc = computeMeasurement(obj);
    const p = calc.params;
    const layers = obj.layers || (obj.layers = {});
    const update = (patch, rerender = false) => {
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      if (rerender) helpers.rerenderPanel();
    };

    if (ctrlId === 'kind_res') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const rowK = document.createElement('div');
      rowK.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowK.appendChild(ui.createToggleBtn('📟 Hiện số (H.3.1)', p.kind === 'digital', () => { helpers.commitUndo(); update({ kind: 'digital' }, true); }, '#0284C7'));
      rowK.appendChild(ui.createToggleBtn('⏱️ Đồng hồ kim', p.kind === 'analog', () => { helpers.commitUndo(); update({ kind: 'analog' }, true); }, '#0284C7'));
      box.appendChild(rowK);

      const rowR = document.createElement('div');
      rowR.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [0.01, 0.1, 0.2].forEach((res) => {
        rowR.appendChild(ui.createToggleBtn(`ĐCNN ${res}s`, p.resolution === res, () => { helpers.commitUndo(); update({ resolution: res }, true); }, '#0F766E'));
      });
      box.appendChild(rowR);
      return box;
    }

    if (ctrlId === 'realtime_ctrl') {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:4px;';
      const bPlay = document.createElement('button');
      bPlay.type = 'button';
      bPlay.textContent = obj.isRunning ? '⏸ Dừng' : '▶ Bấm giờ';
      bPlay.style.cssText = `padding:7px 4px;border-radius:7px;border:none;background:${obj.isRunning ? '#D97706' : '#16A34A'};color:#FFF;font-size:11.5px;font-weight:800;cursor:pointer;`;
      bPlay.addEventListener('click', () => {
        if (obj.isRunning) {
          stop(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        } else {
          helpers.commitUndo();
          start(obj);
          if (typeof helpers.ensureLoop === 'function') helpers.ensureLoop();
          helpers.redraw();
          helpers.rerenderPanel();
        }
      });
      const bLap = document.createElement('button');
      bLap.type = 'button';
      bLap.textContent = '🚩 Lap';
      bLap.style.cssText = 'padding:7px 4px;border-radius:7px;border:1px solid rgba(148,163,184,0.3);background:#1E293B;color:#38BDF8;font-size:11px;font-weight:700;cursor:pointer;';
      bLap.addEventListener('click', () => { recordLap(obj); helpers.redraw(); helpers.rerenderPanel(); });
      const bZero = document.createElement('button');
      bZero.type = 'button';
      bZero.textContent = '↺ Về 0';
      bZero.style.cssText = 'padding:7px 4px;border-radius:7px;border:1px solid rgba(148,163,184,0.3);background:#334155;color:#F8FAFC;font-size:11px;font-weight:700;cursor:pointer;';
      bZero.addEventListener('click', () => { helpers.commitUndo(); stop(obj); update({ elapsedSec: 0, laps: [] }, true); });
      row.appendChild(bPlay); row.appendChild(bLap); row.appendChild(bZero);
      return row;
    }

    if (ctrlId === 'manual_time') {
      return ui.createNumberField({
        label: 'Đặt thời gian bài tập t',
        value: Core.roundDec(calc.sec, 2),
        min: 0,
        max: 600,
        step: p.resolution,
        unit: 's',
        onCommit: helpers.commitUndo,
        onChange: (nv) => { stop(obj); update({ elapsedSec: nv }, true); }
      });
    }

    if (ctrlId === 'layers') {
      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      g.appendChild(ui.createToggleBtn(layers.showReading ? '✓ Số chỉ t' : 'Số chỉ: Ẩn', !!layers.showReading, () => { helpers.commitUndo(); layers.showReading = !layers.showReading; helpers.redraw(); helpers.rerenderPanel(); }));
      g.appendChild(ui.createToggleBtn(layers.showError ? '✓ Sai số Δt' : 'Sai số: Ẩn', !!layers.showError, () => { helpers.commitUndo(); layers.showError = !layers.showError; helpers.redraw(); helpers.rerenderPanel(); }));
      return g;
    }
    return null;
  }

  return {
    modelKey: 'c08_stopwatch',
    shapeId: 'vl10_meas_c08',
    title: '⏱️ C08: Đồng hồ bấm giây',
    minW: 195,
    minH: 215,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    start,
    stop,
    recordLap,
    step,
    computeElapsed,
    formatStopwatch,
    computeMeasurement,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    draw,
    renderControl
  };
});
