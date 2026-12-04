/**
 * NKPdf Measurement Model C10 — Bộ nguồn AC/DC (AC–DC Power Supply 3..24V, Hình 2.1a SGK)
 * Metal housing, voltage step selector (3/6/9/12/18/24V), LED readout, Power switch,
 * DC (+/-) & AC (~) output terminals, optional output leads & getPortAnchors() for circuit wiring.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null),
    (root && root.NKMeasCompDigitalDisplay) || (typeof require === 'function' ? require('../components/digital_display.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels.c10_power_supply = api;
    root.NKMeasurementModels.vl10_meas_c10 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Guide, Digital) {
  'use strict';

  const VOLTAGE_STEPS = [3, 6, 9, 12, 18, 24];

  const DEFAULT_PARAMS = {
    powerOn: true,
    outputMode: 'DC', // 'DC' | 'AC' | 'BOTH'
    voltageV: 12,
    showLeads: true
  };

  const CONTROL_SCHEMA = [
    { id: 'power_mode', label: 'Công tắc nguồn & Chế độ DC / AC', defaultBasic: true },
    { id: 'voltage_steps', label: 'Bậc điện áp (3 · 6 · 9 · 12 · 18 · 24 V)', defaultBasic: true },
    { id: 'layers', label: 'Hiện/Ẩn dây nối đầu ra & thẻ thông số', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.powerOn = p.powerOn !== false;
    if (p.outputMode !== 'AC' && p.outputMode !== 'BOTH') p.outputMode = 'DC';
    const vRaw = Core.safeNum(p.voltageV, 12);
    // Snap to closest valid transformer tap
    let best = VOLTAGE_STEPS[0];
    let bestD = Infinity;
    for (const s of VOLTAGE_STEPS) {
      const d = Math.abs(s - vRaw);
      if (d < bestD) { bestD = d; best = s; }
    }
    p.voltageV = best;
    p.showLeads = p.showLeads !== false;
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 440;
    const h = 290;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c10_power_supply',
      shapeId: 'vl10_meas_c10',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 300,
      minH: 210,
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
    const w = Math.max(300, obj.w || 440);
    const h = Math.max(210, obj.h || 290);
    const sc = Core.clamp(Math.min(w / 440, h / 290), 0.68, 1.8);
    const boxX = 16 * sc, boxY = 14 * sc;
    const boxW = w - 32 * sc, boxH = h - 70 * sc;
    const knobCx = boxX + boxW * 0.34;
    const knobCy = boxY + boxH * 0.58;
    const knobR = Math.min(boxW * 0.13, boxH * 0.25);
    const portY = boxY + boxH * 0.78;
    const ports = {
      dc_pos: { x: boxX + boxW * 0.62, y: portY, label: '+ DC', color: '#DC2626' },
      dc_neg: { x: boxX + boxW * 0.72, y: portY, label: '− DC', color: '#1E293B' },
      ac_1:   { x: boxX + boxW * 0.83, y: portY, label: '~ AC', color: '#EAB308' },
      ac_2:   { x: boxX + boxW * 0.92, y: portY, label: '~ AC', color: '#EAB308' }
    };
    return { w, h, sc, boxX, boxY, boxW, boxH, knobCx, knobCy, knobR, ports };
  }

  function getPortAnchors(obj) {
    const L = getLocalLayout(obj);
    const out = {};
    for (const k of Object.keys(L.ports)) {
      const lp = L.ports[k];
      out[k] = Transform ? Transform.localToWorld(obj, lp.x, lp.y) : { x: (obj.x || 0) + lp.x, y: (obj.y || 0) + lp.y };
    }
    return out;
  }

  function stepAngleRad(voltageV) {
    const idx = Math.max(0, VOLTAGE_STEPS.indexOf(voltageV));
    const startDeg = -135;
    const endDeg = 135;
    const deg = startDeg + (idx / (VOLTAGE_STEPS.length - 1)) * (endDeg - startDeg);
    return ((deg - 90) * Math.PI) / 180;
  }

  function draw(ctx, obj, theme) {
    const p = validateParams(obj.params);
    const L = getLocalLayout(obj);
    const th = theme || {};
    const layers = obj.layers || {};
    const isLight = Boolean(th.isLight);
    const effV = p.powerOn ? p.voltageV : 0;

    ctx.save();
    // 1. Metal chassis box
    Guide.drawRoundedRect(ctx, L.boxX, L.boxY, L.boxW, L.boxH, 12 * L.sc);
    ctx.fillStyle = isLight ? '#E2E8F0' : '#1E293B';
    ctx.fill();
    ctx.lineWidth = 2 * L.sc;
    ctx.strokeStyle = isLight ? '#334155' : '#94A3B8';
    ctx.stroke();

    // Top nameplate strip
    Guide.drawRoundedRect(ctx, L.boxX + 10 * L.sc, L.boxY + 8 * L.sc, L.boxW - 20 * L.sc, 26 * L.sc, 6 * L.sc);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.font = `800 ${Math.round(12 * L.sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('⚡ BỘ NGUỒN AC – DC (HÌNH 2.1a SGK)', L.boxX + 18 * L.sc, L.boxY + 21 * L.sc);
    ctx.fillStyle = p.powerOn ? '#22C55E' : '#EF4444';
    ctx.textAlign = 'right';
    ctx.fillText(p.powerOn ? '● ON' : '○ OFF', L.boxX + L.boxW - 18 * L.sc, L.boxY + 21 * L.sc);

    // 2. Power toggle rocker switch (left)
    const swX = L.boxX + 18 * L.sc;
    const swY = L.boxY + 54 * L.sc;
    const swW = 46 * L.sc;
    const swH = 74 * L.sc;
    Guide.drawRoundedRect(ctx, swX, swY, swW, swH, 7 * L.sc);
    ctx.fillStyle = '#0F172A'; ctx.fill();
    ctx.strokeStyle = '#64748B'; ctx.lineWidth = 1.4 * L.sc; ctx.stroke();
    Guide.drawRoundedRect(ctx, swX + 5 * L.sc, p.powerOn ? swY + 6 * L.sc : swY + swH * 0.46, swW - 10 * L.sc, swH * 0.46, 5 * L.sc);
    ctx.fillStyle = p.powerOn ? '#DC2626' : '#475569'; ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(10 * L.sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('I', swX + swW * 0.5, swY + 18 * L.sc);
    ctx.fillText('O', swX + swW * 0.5, swY + swH - 16 * L.sc);
    ctx.fillStyle = th.muted || '#94A3B8';
    ctx.fillText('NGUỒN', swX + swW * 0.5, swY + swH + 13 * L.sc);

    // 3. Rotary voltage selector knob
    const kR = L.knobR;
    VOLTAGE_STEPS.forEach((v) => {
      const ang = stepAngleRad(v);
      const tx = L.knobCx + Math.cos(ang) * (kR + 14 * L.sc);
      const ty = L.knobCy + Math.sin(ang) * (kR + 14 * L.sc);
      const active = v === p.voltageV;
      ctx.fillStyle = active ? (th.accent || '#FACC15') : (th.primary || '#F8FAFC');
      ctx.font = `${active ? 800 : 600} ${Math.round(10.5 * L.sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${v}V`, tx, ty);
    });
    ctx.beginPath(); ctx.arc(L.knobCx, L.knobCy, kR, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A'; ctx.fill();
    ctx.lineWidth = 2.2 * L.sc; ctx.strokeStyle = '#64748B'; ctx.stroke();
    const curAng = stepAngleRad(p.voltageV);
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3.2 * L.sc; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(L.knobCx, L.knobCy);
    ctx.lineTo(L.knobCx + Math.cos(curAng) * (kR - 4 * L.sc), L.knobCy + Math.sin(curAng) * (kR - 4 * L.sc));
    ctx.stroke();

    // 4. LED Digital Display (top right)
    const ledX = L.boxX + L.boxW * 0.56;
    const ledY = L.boxY + 46 * L.sc;
    const ledW = L.boxW * 0.40;
    const ledH = 56 * L.sc;
    if (Digital && Digital.drawDigitalDisplay) {
      Digital.drawDigitalDisplay(ctx, {
        x: ledX, y: ledY, w: ledW, h: ledH, sc: L.sc,
        mode: 'led',
        valueText: p.powerOn ? `${p.voltageV.toFixed(1)}` : '0.0',
        unitText: p.outputMode === 'AC' ? 'V~' : (p.outputMode === 'BOTH' ? 'V' : 'V='),
        badges: [p.powerOn ? p.outputMode : 'OFF'],
        hiddenAnswer: obj.teachMode === 'exercise',
        theme: th
      });
    }

    // 5. Output Ports (DC +/− & AC ~/~)
    const portR = 11 * L.sc;
    Object.entries(L.ports).forEach(([k, pt]) => {
      const isDc = k.startsWith('dc');
      const active = p.powerOn && (p.outputMode === 'BOTH' || (isDc && p.outputMode === 'DC') || (!isDc && p.outputMode === 'AC'));
      ctx.beginPath(); ctx.arc(pt.x, pt.y, portR, 0, Math.PI * 2);
      ctx.fillStyle = pt.color; ctx.fill();
      ctx.lineWidth = (active ? 2.5 : 1.5) * L.sc;
      ctx.strokeStyle = active ? '#FFFFFF' : '#64748B';
      ctx.stroke();
      ctx.beginPath(); ctx.arc(pt.x, pt.y, portR * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A'; ctx.fill();

      ctx.fillStyle = th.primary || '#F8FAFC';
      ctx.font = `700 ${Math.round(9.5 * L.sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(pt.label, pt.x, pt.y - portR - 4 * L.sc);

      // Optional banana leads hanging down
      if (p.showLeads && active) {
        ctx.strokeStyle = pt.color === '#1E293B' ? '#475569' : pt.color;
        ctx.lineWidth = 2.6 * L.sc;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.quadraticCurveTo(pt.x + (isDc ? -10 : 10) * L.sc, pt.y + 30 * L.sc, pt.x + (k.endsWith('pos') || k.endsWith('1') ? -14 : 14) * L.sc, L.boxY + L.boxH + 14 * L.sc);
        ctx.stroke();
      }
    });

    // 6. Readout card below
    if (layers.showReading !== false && obj.teachMode !== 'exercise') {
      const lines = [
        { text: `Ngõ ra: ${p.powerOn ? `${effV} V (${p.outputMode === 'BOTH' ? 'DC & AC' : p.outputMode})` : 'TẮT (0 V)'}  ·  Dải: 3 – 24 V`, color: th.accent || '#FACC15', bold: true },
        { text: 'Lưu ý an toàn: Luôn kiểm tra thang áp nhỏ nhất trước khi bật công tắc nguồn.', color: th.secondary || '#38BDF8' }
      ];
      Guide.drawReadoutCard(ctx, L.boxX, L.boxY + L.boxH + 14 * L.sc, L.boxW, lines, { sc: L.sc, theme: th });
    }

    ctx.restore();
  }

  function hitTestLocal(obj, lx, ly) {
    const L = getLocalLayout(obj);
    return Transform.distToRect(lx, ly, L.boxX, L.boxY, L.boxW, L.boxH + 56 * L.sc);
  }

  function getLocalHandles(obj) {
    const p = validateParams(obj.params);
    const L = getLocalLayout(obj);
    const ang = stepAngleRad(p.voltageV);
    return [
      { role: 'c10_knob', x: L.knobCx + Math.cos(ang) * L.knobR, y: L.knobCy + Math.sin(ang) * L.knobR, label: 'Xoay chọn điện áp (V)' }
    ];
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (role !== 'c10_knob') return false;
    const L = getLocalLayout(obj);
    let deg = (Math.atan2(ly - L.knobCy, lx - L.knobCx) * 180) / Math.PI + 90;
    if (deg > 180) deg -= 360;
    if (deg < -180) deg += 360;
    const t = Core.clamp((deg + 135) / 270, 0, 1);
    const idx = Math.round(t * (VOLTAGE_STEPS.length - 1));
    Core.syncParamsInPlace(obj, validateParams, { voltageV: VOLTAGE_STEPS[idx] });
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
    if (visibleIds.has('power_mode')) {
      container.appendChild(P.createSelectChips('⚡ Công tắc & Dạng dòng điện:', [
        { key: 'on', label: p.powerOn ? '🟢 Nguồn: BẬT' : '🔴 Nguồn: TẮT', activeBg: '#16A34A' },
        { key: 'DC', label: 'DC (Một chiều)', activeBg: '#DC2626' },
        { key: 'AC', label: 'AC (Xoay chiều)', activeBg: '#0284C7' },
        { key: 'BOTH', label: 'Cả DC & AC', activeBg: '#7C3AED' }
      ], p.outputMode, (k) => {
        if (k === 'on') setP({ powerOn: !p.powerOn });
        else setP({ outputMode: k });
      }, 2));
    }
    if (visibleIds.has('voltage_steps')) {
      container.appendChild(P.createSelectChips('🎚 Chọn bậc điện áp ngõ ra:', VOLTAGE_STEPS.map((v) => ({
        key: String(v), label: `${v} V`, activeBg: '#D97706'
      })), String(p.voltageV), (k) => setP({ voltageV: Number(k) }), 3));
    }
    if (visibleIds.has('layers')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      row.appendChild(P.createBtn(p.showLeads ? '🔌 Dây nối: Hiện' : '🔌 Dây nối: Ẩn', p.showLeads ? '#0284C7' : '#334155', () => setP({ showLeads: !p.showLeads }), { minHeight: 30, fontSize: 10.8 }));
      const sr = obj.layers && obj.layers.showReading !== false;
      row.appendChild(P.createBtn(sr ? '📋 Thông số: Hiện' : '📋 Thông số: Ẩn', sr ? '#16A34A' : '#334155', () => {
        helpers.commitUndo();
        obj.layers = { ...(obj.layers || {}), showReading: !sr };
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 30, fontSize: 10.8 }));
      container.appendChild(row);
    }
  }

  return {
    id: 'c10_power_supply',
    modelKey: 'c10_power_supply',
    shapeId: 'vl10_meas_c10',
    title: '⚡ C10: Bộ nguồn AC/DC (H.2.1a)',
    controlSchema: CONTROL_SCHEMA,
    VOLTAGE_STEPS,
    validateParams,
    createDefaultState,
    reset,
    getPortAnchors,
    draw,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    renderControls
  };
});
