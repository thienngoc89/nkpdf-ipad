/**
 * NKPdf Measurement Model C11 — Bộ dụng cụ đun nóng nước (Hình 2.2 SGK VL10 KNTT)
 * Reuses C05 Thermometer directly via drawThermometerEmbedded() + LiquidColumn!
 * Stand, clamp, beaker, water, tripod + gauze, alcohol burner flame toggle, and individual part toggles.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null),
    (root && root.NKMeasCompLiquidColumn) || (typeof require === 'function' ? require('../components/liquid_column.js') : null),
    (root && root.NKMeasurementModels && root.NKMeasurementModels.c05_thermometer) || (typeof require === 'function' ? require('./c05_thermometer.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels.c11_water_heating = api;
    root.NKMeasurementModels.vl10_meas_c11 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Guide, LiquidCol, C05Thermo) {
  'use strict';

  const DEFAULT_PARAMS = {
    tempC: 72,
    waterLevelPct: 65,
    burnerOn: true,
    showStand: true,
    showClamp: true,
    showThermometer: true,
    showBeaker: true,
    showBurner: true,
    showPartLabels: true
  };

  const CONTROL_SCHEMA = [
    { id: 'temp_ctrl', label: 'Nhiệt độ nước (°C) & Bật/Tắt đèn cồn', defaultBasic: true },
    { id: 'parts_toggle', label: 'Bật/Tắt từng bộ phận (Giá đỡ · Kẹp · Nhiệt kế · Cốc · Đèn cồn)', defaultBasic: true },
    { id: 'labels_ctrl', label: 'Hiện/Ẩn chú thích tên bộ phận (Hình 2.2 SGK)', defaultBasic: false }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.tempC = Core.clamp(Core.safeNum(p.tempC, 72), 20, 100);
    p.waterLevelPct = Core.clamp(Core.safeNum(p.waterLevelPct, 65), 25, 88);
    p.burnerOn = p.burnerOn !== false;
    p.showStand = p.showStand !== false;
    p.showClamp = p.showClamp !== false;
    p.showThermometer = p.showThermometer !== false;
    p.showBeaker = p.showBeaker !== false;
    p.showBurner = p.showBurner !== false;
    p.showPartLabels = p.showPartLabels !== false;
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 380;
    const h = 420;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c11_water_heating',
      shapeId: 'vl10_meas_c11',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 260,
      minH: 290,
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
    Core.syncParamsInPlace(obj, validateParams, DEFAULT_PARAMS, true);
    obj.angle = 0;
    obj.teachMode = 'explain';
  }

  function getLocalLayout(obj) {
    const w = Math.max(260, obj.w || 380);
    const h = Math.max(290, obj.h || 420);
    const sc = Core.clamp(Math.min(w / 380, h / 420), 0.68, 1.8);
    const baseY = h - 72 * sc;
    const rodX = 56 * sc;
    const rodTopY = 20 * sc;
    const beakerW = 104 * sc;
    const beakerH = 112 * sc;
    const beakerX = rodX + 76 * sc;
    const tripodTopY = baseY - 82 * sc;
    const beakerY = tripodTopY - beakerH - 4 * sc;
    const thW = 36 * sc;
    const thH = 195 * sc;
    const thX = beakerX + beakerW * 0.5 - thW * 0.42;
    const thY = beakerY - 110 * sc;
    return { w, h, sc, baseY, rodX, rodTopY, beakerX, beakerY, beakerW, beakerH, tripodTopY, thX, thY, thW, thH };
  }

  function draw(ctx, obj, theme) {
    const p = validateParams(obj.params);
    const L = getLocalLayout(obj);
    const th = theme || {};
    const layers = obj.layers || {};
    const isLight = Boolean(th.isLight);
    const metal = isLight ? '#475569' : '#94A3B8';
    const metalDark = isLight ? '#1E293B' : '#CBD5E1';

    ctx.save();
    // 1. Retort Stand & Base
    if (p.showStand) {
      Guide.drawRoundedRect(ctx, L.rodX - 30 * L.sc, L.baseY, 175 * L.sc, 14 * L.sc, 4 * L.sc);
      ctx.fillStyle = metal; ctx.fill();
      ctx.strokeStyle = metalDark; ctx.lineWidth = 1.4 * L.sc; ctx.stroke();
      ctx.fillStyle = metalDark;
      ctx.fillRect(L.rodX - 4 * L.sc, L.rodTopY, 8 * L.sc, L.baseY - L.rodTopY);
    }

    // 2. Tripod + Wire Gauze
    if (p.showBeaker || p.showBurner) {
      ctx.strokeStyle = metalDark; ctx.lineWidth = 3 * L.sc;
      ctx.beginPath();
      ctx.moveTo(L.beakerX - 10 * L.sc, L.tripodTopY); ctx.lineTo(L.beakerX + L.beakerW + 10 * L.sc, L.tripodTopY);
      ctx.moveTo(L.beakerX - 2 * L.sc, L.tripodTopY); ctx.lineTo(L.beakerX - 14 * L.sc, L.baseY);
      ctx.moveTo(L.beakerX + L.beakerW + 2 * L.sc, L.tripodTopY); ctx.lineTo(L.beakerX + L.beakerW + 14 * L.sc, L.baseY);
      ctx.stroke();
      // Wire gauze
      ctx.fillStyle = isLight ? '#CBD5E1' : '#64748B';
      ctx.fillRect(L.beakerX - 6 * L.sc, L.tripodTopY - 4 * L.sc, L.beakerW + 12 * L.sc, 4 * L.sc);
    }

    // 3. Alcohol Burner + Flame
    if (p.showBurner) {
      const bCx = L.beakerX + L.beakerW * 0.5;
      const bBot = L.baseY;
      const bW = 54 * L.sc, bH = 38 * L.sc;
      Guide.drawRoundedRect(ctx, bCx - bW * 0.5, bBot - bH, bW, bH, 10 * L.sc);
      ctx.fillStyle = isLight ? 'rgba(186,230,253,0.65)' : 'rgba(148,163,184,0.28)';
      ctx.fill();
      ctx.strokeStyle = metalDark; ctx.lineWidth = 1.6 * L.sc; ctx.stroke();
      // Alcohol inside
      ctx.fillStyle = 'rgba(56,189,248,0.45)';
      ctx.fillRect(bCx - bW * 0.44, bBot - bH * 0.52, bW * 0.88, bH * 0.46);
      // Burner neck & wick
      ctx.fillStyle = metal;
      ctx.fillRect(bCx - 9 * L.sc, bBot - bH - 9 * L.sc, 18 * L.sc, 9 * L.sc);
      if (p.burnerOn) {
        const fy = bBot - bH - 10 * L.sc;
        // Outer orange flame
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(bCx, fy - 32 * L.sc);
        ctx.quadraticCurveTo(bCx + 15 * L.sc, fy - 12 * L.sc, bCx, fy);
        ctx.quadraticCurveTo(bCx - 15 * L.sc, fy - 12 * L.sc, bCx, fy - 32 * L.sc);
        ctx.fill();
        // Inner bright yellow flame
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(bCx, fy - 20 * L.sc);
        ctx.quadraticCurveTo(bCx + 7 * L.sc, fy - 7 * L.sc, bCx, fy - 1 * L.sc);
        ctx.quadraticCurveTo(bCx - 7 * L.sc, fy - 7 * L.sc, bCx, fy - 20 * L.sc);
        ctx.fill();
      }
    }

    // 4. Glass Beaker + Water via shared LiquidColumn
    if (p.showBeaker) {
      const liqTopY = L.beakerY + L.beakerH * (1 - p.waterLevelPct / 100);
      if (LiquidCol && LiquidCol.drawLiquidColumn) {
        LiquidCol.drawLiquidColumn(ctx, {
          x: L.beakerX, y: L.beakerY, w: L.beakerW, h: L.beakerH, sc: L.sc,
          liquidTopY: liqTopY,
          meniscusType: 'concave',
          meniscusDepth: 3,
          liquidColor: p.tempC >= 95 ? 'rgba(56,189,248,0.58)' : 'rgba(14,165,233,0.42)',
          liquidStroke: '#38BDF8',
          glassFill: isLight ? 'rgba(241,245,249,0.35)' : 'rgba(255,255,255,0.08)',
          glassStroke: th.primary || '#F8FAFC'
        });
      }
      // Boiling bubbles when temp >= 98°C
      if (p.tempC >= 98) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.3 * L.sc;
        const pts = [[0.22, 0.72, 4], [0.46, 0.54, 5], [0.70, 0.66, 3.5], [0.35, 0.34, 4.5], [0.62, 0.38, 4]];
        for (const [rx, ry, br] of pts) {
          const bx = L.beakerX + rx * L.beakerW;
          const by = liqTopY + ry * (L.beakerY + L.beakerH - liqTopY);
          ctx.beginPath(); ctx.arc(bx, by, br * L.sc, 0, Math.PI * 2); ctx.stroke();
        }
        // Steam wisps
        ctx.strokeStyle = isLight ? 'rgba(100,116,139,0.65)' : 'rgba(226,232,240,0.65)';
        ctx.lineWidth = 1.6 * L.sc;
        [-18, 16].forEach((dx) => {
          const sx = L.beakerX + L.beakerW * 0.5 + dx * L.sc;
          ctx.beginPath();
          ctx.moveTo(sx, L.beakerY - 4 * L.sc);
          ctx.quadraticCurveTo(sx - 8 * L.sc, L.beakerY - 18 * L.sc, sx + 4 * L.sc, L.beakerY - 30 * L.sc);
          ctx.stroke();
        });
      }
    }

    // 5. Clamp arm holding thermometer
    if (p.showClamp) {
      const clampY = L.thY + 34 * L.sc;
      ctx.strokeStyle = metalDark; ctx.lineWidth = 5 * L.sc;
      ctx.beginPath(); ctx.moveTo(L.rodX, clampY); ctx.lineTo(L.thX + 4 * L.sc, clampY); ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(L.rodX - 7 * L.sc, clampY - 7 * L.sc, 14 * L.sc, 14 * L.sc);
    }

    // 6. Embedded C05 Thermometer (direct reuse — ZERO duplicated thermometer!)
    if (p.showThermometer) {
      const c05 = (typeof globalThis !== 'undefined' && globalThis.NKMeasurementModels && globalThis.NKMeasurementModels.c05_thermometer) || C05Thermo;
      if (c05 && typeof c05.drawThermometerEmbedded === 'function') {
        c05.drawThermometerEmbedded(ctx, L.thX, L.thY, L.thW, L.thH, p.tempC, {
          minC: 0, maxC: 100, stepDiv: 5, majorEvery: 4, sc: L.sc, theme: th, showLabels: true
        });
      }
    }

    // 7. Textbook Callout Labels (Hình 2.2 SGK)
    if (p.showPartLabels && obj.teachMode !== 'exercise') {
      const lx = L.beakerX + L.beakerW + 18 * L.sc;
      const callouts = [];
      if (p.showThermometer) callouts.push([L.thX + L.thW, L.thY + 26 * L.sc, lx, L.thY + 26 * L.sc, 'Nhiệt kế (C05)']);
      if (p.showClamp) callouts.push([L.rodX + 35 * L.sc, L.thY + 34 * L.sc, lx, L.thY + 62 * L.sc, 'Kẹp nhiệt kế']);
      if (p.showBeaker) callouts.push([L.beakerX + L.beakerW, L.beakerY + 48 * L.sc, lx, L.beakerY + 48 * L.sc, 'Cốc thủy tinh']);
      if (p.showBurner) callouts.push([L.beakerX + L.beakerW * 0.78, L.baseY - 22 * L.sc, lx, L.baseY - 22 * L.sc, p.burnerOn ? 'Đèn cồn (Bật)' : 'Đèn cồn (Tắt)']);
      ctx.font = `700 ${Math.round(10.5 * L.sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      for (const [x0, y0, x1, y1, txt] of callouts) {
        ctx.strokeStyle = th.muted || '#94A3B8'; ctx.lineWidth = 1.1 * L.sc;
        ctx.setLineDash([3 * L.sc, 3 * L.sc]);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - 4 * L.sc, y1); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = th.primary || '#F8FAFC';
        ctx.fillText(txt, x1, y1);
      }
    }

    // 8. Readout card
    if (layers.showReading !== false && obj.teachMode !== 'exercise') {
      const tempK = Core.roundDec(p.tempC + 273.15, 2);
      const boilNote = p.tempC >= 99.5 ? ' — Nước đang sôi (1 atm)!' : '';
      const lines = [
        { text: `Nhiệt độ nước: t = ${Core.fmtClean(p.tempC, 1)} °C  (${Core.fmtClean(tempK, 1)} K)${boilNote}`, color: th.accent || '#FACC15', bold: true },
        { text: `Đèn cồn: ${p.burnerOn ? 'Đang đun' : 'Đã tắt'}  ·  An toàn: Không để bầu nhiệt kế chạm đáy cốc!`, color: th.secondary || '#38BDF8' }
      ];
      Guide.drawReadoutCard(ctx, 14 * L.sc, L.baseY + 20 * L.sc, L.w - 28 * L.sc, lines, { sc: L.sc, theme: th });
    }

    ctx.restore();
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    return Transform.distToRect(lx, ly, 12 * L.sc, 14 * L.sc, L.w - 24 * L.sc, L.h - 24 * L.sc);
  }

  function getLocalHandles(obj) {
    const p = validateParams(obj.params);
    const L = getLocalLayout(obj);
    const frac = Core.clamp(p.tempC / 100, 0, 1);
    const hy = L.thY + L.thH - 18 * L.sc - frac * (L.thH - 36 * L.sc);
    return [
      { role: 'c11_temp', x: L.thX + L.thW * 0.5, y: hy, label: 'Kéo chỉnh nhiệt độ nước (°C)' }
    ];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'c11_temp') return false;
    const L = getLocalLayout(obj);
    const top = L.thY + 18 * L.sc;
    const bot = L.thY + L.thH - 18 * L.sc;
    const frac = Core.clamp((bot - ly) / Math.max(10, bot - top), 0, 1);
    Core.syncParamsInPlace(obj, validateParams, { tempC: Core.roundDec(frac * 100, 1) });
    return true;
  }

  function renderControls(container, obj, visibleIds, helpers, P) {
    const p = validateParams(obj.params);
    const setP = (patch) => {
      helpers.commitUndo();
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      helpers.rerenderPanel();
    };
    if (visibleIds.has('temp_ctrl')) {
      container.appendChild(P.createTouchSlider({
        label: 'Nhiệt độ nước (°C)', min: 20, max: 100, step: 1, value: p.tempC,
        fmt: (v) => `${v} °C`, onCommit: helpers.commitUndo,
        onChange: (v) => { Core.syncParamsInPlace(obj, validateParams, { tempC: v }); helpers.redraw(); }
      }));
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(P.createBtn(p.burnerOn ? '🔥 Đèn cồn: Bật' : '🔥 Đèn cồn: Tắt', p.burnerOn ? '#EA580C' : '#334155', () => setP({ burnerOn: !p.burnerOn }), { minHeight: 30, fontSize: 11 }));
      row.appendChild(P.createBtn('♨️ Đặt 100 °C (Sôi)', '#0284C7', () => setP({ tempC: 100, burnerOn: true }), { minHeight: 30, fontSize: 11 }));
      container.appendChild(row);
    }
    if (visibleIds.has('parts_toggle')) {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      [
        ['showStand', 'Giá đỡ'],
        ['showClamp', 'Kẹp nhiệt kế'],
        ['showThermometer', 'Nhiệt kế (C05)'],
        ['showBeaker', 'Cốc & Nước'],
        ['showBurner', 'Đèn cồn']
      ].forEach(([k, lbl]) => {
        grid.appendChild(P.createBtn(`${p[k] ? '☑' : '☐'} ${lbl}`, p[k] ? '#16A34A' : '#334155', () => setP({ [k]: !p[k] }), { minHeight: 28, fontSize: 10.6 }));
      });
      container.appendChild(grid);
    }
    if (visibleIds.has('labels_ctrl')) {
      container.appendChild(P.createBtn(p.showPartLabels ? '🏷 Chú thích bộ phận: Hiện' : '🏷 Chú thích bộ phận: Ẩn', p.showPartLabels ? '#0284C7' : '#334155', () => setP({ showPartLabels: !p.showPartLabels }), { minHeight: 30, fontSize: 11 }));
    }
  }

  return {
    id: 'c11_water_heating',
    modelKey: 'c11_water_heating',
    shapeId: 'vl10_meas_c11',
    title: '🔥 C11: Đun nóng nước (H.2.2 SGK)',
    controlSchema: CONTROL_SCHEMA,
    validateParams,
    createDefaultState,
    reset,
    draw,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    renderControls
  };
});
