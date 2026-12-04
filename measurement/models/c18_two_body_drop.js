/**
 * NKPdf Measurement Model C18 — Thí nghiệm thả rơi hai vật (Galilei — Hình 1.7 SGK VL10 KNTT)
 * - Default Ideal Free-Fall Model (airDrag: false): EXACT closed-form analytical kinematics
 *   y1(t) = y2(t) = max(0, h0 - 0.5*g*t^2), v1(t) = v2(t) = g*min(t, tLand), tLand = sqrt(2*h0/g).
 *   Masses m1 != m2 NEVER affect fall time -> 30 FPS vs 120 FPS identical (< 1e-12)!
 * - Optional Extended Air-Drag Model (airDrag: true, clearly labeled): fixed sub-step dt=0.002s
 *   a_i = g - (k_i / m_i) * v_i^2.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null),
    (root && root.NKMeasCompLinearScale) || (typeof require === 'function' ? require('../components/linear_scale.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels.c18_two_body_drop = api;
    root.NKMeasurementModels.vl10_meas_c18 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Guide, LinearScale) {
  'use strict';

  const DEFAULT_PARAMS = {
    h0: 45,          // m
    g: 10,           // m/s² (supports 9.8, 9.81, 10)
    m1: 0.5,         // kg (light steel/glass ball)
    m2: 5.0,         // kg (heavy cannonball)
    airDrag: false,  // STRICTLY false by default (SGK ideal free fall)
    kDrag1: 0.08,    // drag coeff for body 1 when airDrag=true (e.g. paper/feather)
    kDrag2: 0.012,   // drag coeff for body 2 when airDrag=true (dense sphere)
    simTime: 0,      // s
    simSpeed: 0.5,   // 0.25x / 0.5x / 1x
    showStrobe: true,
    showVectors: true,
    strobeDt: 0.5
  };

  const CONTROL_SCHEMA = [
    { id: 'playback', label: 'Điều khiển Thả rơi (Chạy / Tạm dừng / Từng bước / Thanh t)', defaultBasic: true },
    { id: 'drop_params', label: 'Độ cao h₀ · Gia tốc g · Khối lượng m₁, m₂', defaultBasic: true },
    { id: 'model_mode', label: 'Chế độ Lí tưởng (Bỏ qua cản) vs Mở rộng (Có lực cản)', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn ảnh hoạt nghiệm, vectơ v & vạch ngang so sánh', defaultBasic: false }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.h0 = Core.clamp(Core.safeNum(p.h0, 45), 5, 120);
    p.g = Core.clamp(Core.safeNum(p.g, 10), 1.6, 25);
    p.m1 = Core.clamp(Core.safeNum(p.m1, 0.5), 0.05, 50);
    p.m2 = Core.clamp(Core.safeNum(p.m2, 5.0), 0.05, 50);
    p.airDrag = Boolean(p.airDrag);
    p.kDrag1 = Core.clamp(Core.safeNum(p.kDrag1, 0.08), 0, 2);
    p.kDrag2 = Core.clamp(Core.safeNum(p.kDrag2, 0.012), 0, 2);
    p.simSpeed = [0.25, 0.5, 1].includes(p.simSpeed) ? p.simSpeed : 0.5;
    p.strobeDt = Core.clamp(Core.safeNum(p.strobeDt, 0.5), 0.2, 2);
    p.showStrobe = p.showStrobe !== false;
    p.showVectors = p.showVectors !== false;
    p.simTime = Math.max(0, Core.safeNum(p.simTime, 0));
    return p;
  }

  function integrateDragAtTime(h0, g, m, kDrag, targetT) {
    const dt = 0.002;
    let t = 0, y = h0, v = 0;
    let tLand = null;
    const maxT = Math.max(targetT, 25);
    while (t < targetT - 1e-12 && y > 0) {
      const hStep = Math.min(dt, targetT - t);
      const a1 = g - (kDrag / Math.max(0.01, m)) * v * v;
      const vMid = v + 0.5 * a1 * hStep;
      const a2 = g - (kDrag / Math.max(0.01, m)) * vMid * vMid;
      const yNext = y - vMid * hStep;
      const vNext = Math.max(0, v + a2 * hStep);
      if (yNext <= 0) {
        const frac = y / Math.max(1e-9, y - yNext);
        tLand = t + frac * hStep;
        y = 0;
        v = v + a2 * frac * hStep;
        t = targetT;
        break;
      }
      y = yNext;
      v = vNext;
      t += hStep;
    }
    // Find exact landing time if not landed yet
    if (tLand === null) {
      let tl = t, yl = y, vl = v;
      while (yl > 0 && tl < maxT) {
        const a1 = g - (kDrag / Math.max(0.01, m)) * vl * vl;
        const vMid = vl + 0.5 * a1 * dt;
        const a2 = g - (kDrag / Math.max(0.01, m)) * vMid * vMid;
        const yNext = yl - vMid * dt;
        if (yNext <= 0) {
          tLand = tl + (yl / Math.max(1e-9, yl - yNext)) * dt;
          break;
        }
        yl = yNext;
        vl = Math.max(0, vl + a2 * dt);
        tl += dt;
      }
      if (tLand === null) tLand = maxT;
    }
    return { y: Math.max(0, y), v, landed: y <= 1e-9, tLand };
  }

  /**
   * Pure analytical/deterministic kinematics evaluator at time t (FPS-independent!).
   */
  function evaluateAtTime(rawParams, tIn) {
    const p = validateParams(rawParams);
    const t = Math.max(0, Core.safeNum(tIn, p.simTime));
    const tIdeal = Math.sqrt((2 * p.h0) / p.g);

    if (!p.airDrag) {
      const tc = Math.min(t, tIdeal);
      const y = Math.max(0, p.h0 - 0.5 * p.g * tc * tc);
      const v = p.g * tc;
      const landed = t >= tIdeal - 1e-12;
      return {
        params: p,
        t: tc,
        tMax: tIdeal,
        b1: { y, v, landed, tLand: tIdeal },
        b2: { y, v, landed, tLand: tIdeal }
      };
    }

    const b1 = integrateDragAtTime(p.h0, p.g, p.m1, p.kDrag1, t);
    const b2 = integrateDragAtTime(p.h0, p.g, p.m2, p.kDrag2, t);
    const tMax = Math.max(b1.tLand, b2.tLand);
    return {
      params: p,
      t: Math.min(t, tMax),
      tMax,
      b1,
      b2
    };
  }

  function createDefaultState(cx, cy, style) {
    const w = 440;
    const h = 440;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c18_two_body_drop',
      shapeId: 'vl10_meas_c18',
      isRunning: false,
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: false,
      minW: 300,
      minH: 300,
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
    Core.syncParamsInPlace(obj, validateParams, { ...DEFAULT_PARAMS, simTime: 0 }, true);
    obj.teachMode = 'explain';
  }

  function step(obj, dt) {
    if (!obj || !obj.isRunning) return false;
    const p = validateParams(obj.params);
    const safeDt = Math.min(0.05, Math.max(0, Core.safeNum(dt, 0)));
    const nextT = p.simTime + safeDt * p.simSpeed;
    const ev = evaluateAtTime(p, nextT);
    Core.syncParamsInPlace(obj, validateParams, { simTime: ev.t  });
    if (ev.b1.landed && ev.b2.landed) {
      obj.isRunning = false;
    }
    return true;
  }

  function getLocalLayout(obj) {
    const w = Math.max(300, obj.w || 440);
    const h = Math.max(300, obj.h || 440);
    const sc = Core.clamp(Math.min(w / 440, h / 440), 0.68, 1.8);
    const topY = 78 * sc;
    const groundY = h - 90 * sc;
    const rulerX = 64 * sc;
    const col1X = w * 0.42;
    const col2X = w * 0.72;
    return { w, h, sc, topY, groundY, rulerX, col1X, col2X };
  }

  function heightToY(yM, h0, topY, groundY) {
    const frac = Core.clamp(yM / Math.max(1e-6, h0), 0, 1);
    return groundY - frac * (groundY - topY);
  }

  function draw(ctx, obj, theme) {
    const p = validateParams(obj.params);
    const ev = evaluateAtTime(p, p.simTime);
    const L = getLocalLayout(obj);
    const th = theme || {};
    const isLight = Boolean(th.isLight);
    const hideAns = obj.teachMode === 'exercise';

    ctx.save();
    // Background frame
    Guide.drawRoundedRect(ctx, 8 * L.sc, 8 * L.sc, L.w - 16 * L.sc, L.h - 16 * L.sc, 12 * L.sc);
    ctx.fillStyle = th.bodyFill || (isLight ? '#FFFFFF' : 'rgba(15,23,42,0.85)');
    ctx.fill();
    ctx.lineWidth = 1.6 * L.sc;
    ctx.strokeStyle = th.bodyStroke || (isLight ? '#334155' : '#94A3B8');
    ctx.stroke();

    // Header badge (clearly marks ideal vs extended air drag!)
    const hdr = p.airDrag
      ? '⚠️ MÔ HÌNH MỞ RỘNG: CÓ LỰC CẢN KHÔNG KHÍ'
      : '🏛 THÍ NGHIỆM GALILEI: RƠI TỰ DO (BỎ QUA LỰC CẢN)';
    ctx.fillStyle = p.airDrag ? '#F97316' : (th.accent || '#FACC15');
    ctx.font = `800 ${Math.round(11.5 * L.sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(hdr, 20 * L.sc, 26 * L.sc, L.w - 40 * L.sc);

    // Release beam & Ground line
    ctx.strokeStyle = th.muted || '#94A3B8'; ctx.lineWidth = 2.4 * L.sc;
    ctx.beginPath(); ctx.moveTo(L.col1X - 45 * L.sc, L.topY - 12 * L.sc); ctx.lineTo(L.col2X + 45 * L.sc, L.topY - 12 * L.sc); ctx.stroke();

    ctx.fillStyle = isLight ? '#CBD5E1' : '#334155';
    ctx.fillRect(20 * L.sc, L.groundY, L.w - 40 * L.sc, 10 * L.sc);
    ctx.strokeStyle = th.primary || '#F8FAFC'; ctx.lineWidth = 2 * L.sc;
    ctx.beginPath(); ctx.moveTo(20 * L.sc, L.groundY); ctx.lineTo(L.w - 20 * L.sc, L.groundY); ctx.stroke();

    // Vertical height ruler on left
    const stepH = p.h0 <= 20 ? 5 : (p.h0 <= 60 ? 5 : 10);
    const specH = Core.buildTickSpec({ minVal: 0, maxVal: p.h0, stepDiv: stepH, majorEvery: 2 });
    LinearScale.drawLinearScale(ctx, {
      spec: specH, orientation: 'v', startPx: L.groundY, endPx: L.topY, basePos: L.rulerX,
      tickDir: -1, sc: L.sc, majorLen: 10, midLen: 7, minorLen: 4, fontSize: 10, labelOffset: 16,
      showLabels: true, color: th.primary || '#F8FAFC', mutedColor: th.muted || '#94A3B8', haloColor: th.halo
    });
    ctx.fillStyle = th.muted || '#94A3B8';
    ctx.font = `700 ${Math.round(10 * L.sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('h (m)', L.rulerX - 18 * L.sc, L.topY - 14 * L.sc);

    // Strobe snapshots with dashed horizontal alignment lines
    if (p.showStrobe && ev.t > 0.05) {
      const r1 = 10 * L.sc, r2 = 16 * L.sc;
      for (let ts = 0; ts < ev.t - 0.05; ts += p.strobeDt) {
        const es = evaluateAtTime(p, ts);
        const y1s = heightToY(es.b1.y, p.h0, L.topY, L.groundY);
        const y2s = heightToY(es.b2.y, p.h0, L.topY, L.groundY);
        if (!p.airDrag) {
          ctx.strokeStyle = 'rgba(250,204,21,0.40)';
          ctx.lineWidth = 1 * L.sc;
          ctx.setLineDash([4 * L.sc, 4 * L.sc]);
          ctx.beginPath(); ctx.moveTo(L.rulerX + 4 * L.sc, y1s); ctx.lineTo(L.col2X + 26 * L.sc, y1s); ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.beginPath(); ctx.arc(L.col1X, y1s, r1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(249,115,22,0.28)';
        ctx.beginPath(); ctx.arc(L.col2X, y2s, r2, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Current spheres
    const r1 = 11 * L.sc;
    const r2 = 18 * L.sc;
    const y1 = heightToY(ev.b1.y, p.h0, L.topY, L.groundY) - r1;
    const y2 = heightToY(ev.b2.y, p.h0, L.topY, L.groundY) - r2;

    // Horizontal alignment bar in ideal mode
    if (!p.airDrag) {
      const refY = heightToY(ev.b1.y, p.h0, L.topY, L.groundY);
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.4 * L.sc;
      ctx.setLineDash([5 * L.sc, 4 * L.sc]);
      ctx.beginPath(); ctx.moveTo(L.col1X - 24 * L.sc, refY); ctx.lineTo(L.col2X + 28 * L.sc, refY); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw sphere 1 (m1)
    ctx.beginPath(); ctx.arc(L.col1X, y1, r1, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8'; ctx.fill();
    ctx.lineWidth = 1.8 * L.sc; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
    ctx.fillStyle = th.primary || '#F8FAFC';
    ctx.font = `700 ${Math.round(10.5 * L.sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`m₁ = ${Core.fmtClean(p.m1, 2)} kg`, L.col1X, L.topY - 22 * L.sc);

    // Draw sphere 2 (m2)
    ctx.beginPath(); ctx.arc(L.col2X, y2, r2, 0, Math.PI * 2);
    ctx.fillStyle = '#F97316'; ctx.fill();
    ctx.lineWidth = 1.8 * L.sc; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
    ctx.fillStyle = th.primary || '#F8FAFC';
    ctx.fillText(`m₂ = ${Core.fmtClean(p.m2, 2)} kg`, L.col2X, L.topY - 22 * L.sc);

    // Velocity vectors
    if (p.showVectors && ev.t > 0.02) {
      const drawVel = (cx, cy, v, col) => {
        const len = Core.clamp(v * 2.0 * L.sc, 8 * L.sc, 55 * L.sc);
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.4 * L.sc;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + len); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy + len + 6 * L.sc);
        ctx.lineTo(cx - 4.5 * L.sc, cy + len - 1 * L.sc);
        ctx.lineTo(cx + 4.5 * L.sc, cy + len - 1 * L.sc);
        ctx.closePath(); ctx.fill();
      };
      if (!ev.b1.landed) drawVel(L.col1X, y1 + r1, ev.b1.v, '#38BDF8');
      if (!ev.b2.landed) drawVel(L.col2X, y2 + r2, ev.b2.v, '#F97316');
    }

    // Bottom readout card
    const lines = hideAns
      ? [{ text: `t = ${ev.t.toFixed(2)} s · h₀ = ${Core.fmtClean(p.h0, 1)} m · g = ${p.g} m/s² (Chế độ Bài tập: Ẩn đáp số)`, color: th.accent || '#F59E0B', bold: true }]
      : (p.airDrag
        ? [
            { text: `t = ${ev.t.toFixed(2)} s | Vật 1 (m₁=${p.m1}kg): y₁=${ev.b1.y.toFixed(1)}m, t_chạm=${ev.b1.tLand.toFixed(2)}s`, color: '#38BDF8', bold: true },
            { text: `Vật 2 (m₂=${p.m2}kg): y₂=${ev.b2.y.toFixed(1)}m, t_chạm=${ev.b2.tLand.toFixed(2)}s (Vật nặng hơn chạm đất trước do cản KK!)`, color: '#F97316' }
          ]
        : [
            { text: `t = ${ev.t.toFixed(2)} s | y₁ = y₂ = ${ev.b1.y.toFixed(2)} m | v₁ = v₂ = ${ev.b1.v.toFixed(2)} m/s`, color: th.accent || '#FACC15', bold: true },
            { text: `t_chạm = √(2h₀/g) = ${ev.b1.tLand.toFixed(2)} s — Rơi tự do KHÔNG phụ thuộc khối lượng m₁, m₂!`, color: '#22C55E' }
          ]);
    Guide.drawReadoutCard(ctx, 18 * L.sc, L.groundY + 18 * L.sc, L.w - 36 * L.sc, lines, { sc: L.sc, theme: th });

    ctx.restore();
  }

  function hitTestLocal(obj, lx, ly) {
    return Transform.distToRect(lx, ly, 8, 8, (obj.w || 440) - 16, (obj.h || 440) - 16);
  }

  function getLocalHandles() { return []; }
  function dragLocalHandle() { return false; }

  function renderControls(container, obj, visibleIds, helpers, P) {
    const p = validateParams(obj.params);
    const ev = evaluateAtTime(p, p.simTime);
    const setP = (patch, stopRun) => {
      helpers.commitUndo();
      if (stopRun) obj.isRunning = false;
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      helpers.rerenderPanel();
    };

    if (visibleIds.has('playback')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:4px;';
      row.appendChild(P.createBtn(obj.isRunning ? '⏸ Tạm dừng' : '▶ Thả rơi', obj.isRunning ? '#D97706' : '#16A34A', () => {
        if (!obj.isRunning && ev.b1.landed && ev.b2.landed) {
          Core.syncParamsInPlace(obj, validateParams, { simTime: 0 });
        }
        obj.isRunning = !obj.isRunning;
        if (obj.isRunning && typeof helpers.ensureLoop === 'function') helpers.ensureLoop();
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 34, fontSize: 11.2 }));
      row.appendChild(P.createBtn('⏭ +0,2s', '#0284C7', () => {
        obj.isRunning = false;
        const evNext = evaluateAtTime(p, p.simTime + 0.2);
        Core.syncParamsInPlace(obj, validateParams, { simTime: evNext.t });
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 34, fontSize: 11 }));
      row.appendChild(P.createBtn('↺ t = 0', '#475569', () => setP({ simTime: 0 }, true), { minHeight: 34, fontSize: 11 }));
      container.appendChild(row);

      container.appendChild(P.createTouchSlider({
        label: 'Thời điểm t (kéo tua)', min: 0, max: Number(ev.tMax.toFixed(2)), step: 0.05, value: Number(ev.t.toFixed(2)),
        fmt: (v) => `${v.toFixed(2)} s`, onCommit: helpers.commitUndo,
        onChange: (v) => { obj.isRunning = false; Core.syncParamsInPlace(obj, validateParams, { simTime: v }); helpers.redraw(); }
      }));

      container.appendChild(P.createSelectChips('Tốc độ phát:', [
        { key: '0.25', label: '0,25× (Rất chậm)', activeBg: '#7C3AED' },
        { key: '0.5', label: '0,5× (Chậm)', activeBg: '#0284C7' },
        { key: '1', label: '1× (Thực)', activeBg: '#16A34A' }
      ], String(p.simSpeed), (k) => setP({ simSpeed: Number(k) }), 3));
    }

    if (visibleIds.has('drop_params')) {
      container.appendChild(P.createTouchSlider({
        label: 'Độ cao thả h₀ (m)', min: 5, max: 100, step: 5, value: p.h0,
        fmt: (v) => `${v} m`, onCommit: helpers.commitUndo,
        onChange: (v) => { obj.isRunning = false; Core.syncParamsInPlace(obj, validateParams, { h0: v, simTime: 0 }); helpers.redraw(); }
      }));
      container.appendChild(P.createSelectChips('Gia tốc rơi tự do g:', [
        { key: '9.8', label: '9,8 m/s²', activeBg: '#0284C7' },
        { key: '9.81', label: '9,81 m/s²', activeBg: '#0284C7' },
        { key: '10', label: '10 m/s²', activeBg: '#0284C7' }
      ], String(p.g), (k) => setP({ g: Number(k), simTime: 0 }, true), 3));
      const mRow = document.createElement('div');
      mRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
      mRow.appendChild(P.createNumberField({ label: 'm₁', value: p.m1, min: 0.1, max: 50, step: 0.1, unit: 'kg', onCommit: helpers.commitUndo, onChange: (v) => setP({ m1: v, simTime: 0 }, true) }));
      mRow.appendChild(P.createNumberField({ label: 'm₂', value: p.m2, min: 0.1, max: 50, step: 0.5, unit: 'kg', onCommit: helpers.commitUndo, onChange: (v) => setP({ m2: v, simTime: 0 }, true) }));
      container.appendChild(mRow);
    }

    if (visibleIds.has('model_mode')) {
      container.appendChild(P.createSelectChips('Mô hình vật lí:', [
        { key: 'ideal', label: '✨ Lí tưởng (SGK)', activeBg: '#16A34A' },
        { key: 'drag', label: '💨 Có lực cản KK', activeBg: '#EA580C' }
      ], p.airDrag ? 'drag' : 'ideal', (k) => setP({ airDrag: k === 'drag', simTime: 0 }, true), 2));
    }

    if (visibleIds.has('layers')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(P.createBtn(p.showStrobe ? '📸 Hoạt nghiệm: Hiện' : '📸 Hoạt nghiệm: Ẩn', p.showStrobe ? '#0284C7' : '#334155', () => setP({ showStrobe: !p.showStrobe }), { minHeight: 30, fontSize: 10.6 }));
      row.appendChild(P.createBtn(p.showVectors ? '⬇ Vectơ v: Hiện' : '⬇ Vectơ v: Ẩn', p.showVectors ? '#0284C7' : '#334155', () => setP({ showVectors: !obj.params.showVectors }), { minHeight: 30, fontSize: 10.6 }));
      container.appendChild(row);
    }
  }

  return {
    id: 'c18_two_body_drop',
    modelKey: 'c18_two_body_drop',
    shapeId: 'vl10_meas_c18',
    title: '🏛 C18: Thả rơi hai vật (Galilei)',
    hidePlayback: false,
    controlSchema: CONTROL_SCHEMA,
    validateParams,
    evaluateAtTime,
    createDefaultState,
    reset,
    step,
    draw,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    renderControls
  };
});
