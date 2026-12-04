/**
 * NKPdf Measurement Model C17 — Bộ kí hiệu & Biển báo an toàn PTN (Bảng 2.1 & Hình 2.8 SGK)
 * Supports single large icon (with Quiz/Exercise mode hiding name & meaning) OR full vector grids!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null),
    (root && root.NKMeasCompSafetyIcons) || (typeof require === 'function' ? require('../components/safety_icons.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels.c17_safety_symbols = api;
    root.NKMeasurementModels.vl10_meas_c17 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Guide, Icons) {
  'use strict';

  const DEFAULT_PARAMS = {
    viewMode: 'grid_h28', // 'single' | 'grid_b21' | 'grid_h28'
    symbolId: 'h28_electric'
  };

  const CONTROL_SCHEMA = [
    { id: 'view_mode', label: 'Chế độ hiển thị (1 biển lớn / Bảng 2.1 / Hình 2.8)', defaultBasic: true },
    { id: 'pick_symbol', label: 'Chọn kí hiệu cụ thể (khi xem 1 biển cỡ lớn)', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    if (p.viewMode !== 'single' && p.viewMode !== 'grid_b21') p.viewMode = 'grid_h28';
    const valid = Icons && Icons.getSymbol ? Icons.getSymbol(p.symbolId) : null;
    p.symbolId = valid ? valid.id : 'h28_electric';
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 520;
    const h = 340;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c17_safety_symbols',
      shapeId: 'vl10_meas_c17',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 260,
      minH: 220,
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

  function draw(ctx, obj, theme) {
    const p = validateParams(obj.params);
    const w = Math.max(260, obj.w || 520);
    const h = Math.max(220, obj.h || 340);
    const sc = Core.clamp(Math.min(w / 500, h / 330), 0.65, 1.8);
    const th = theme || {};
    const isLight = Boolean(th.isLight);
    const hideMeaning = obj.teachMode === 'exercise';

    ctx.save();
    // Outer card
    Guide.drawRoundedRect(ctx, 8 * sc, 8 * sc, w - 16 * sc, h - 16 * sc, 12 * sc);
    ctx.fillStyle = th.bodyFill || (isLight ? '#FFFFFF' : 'rgba(15,23,42,0.86)');
    ctx.fill();
    ctx.lineWidth = 1.6 * sc;
    ctx.strokeStyle = th.bodyStroke || (isLight ? '#334155' : '#94A3B8');
    ctx.stroke();

    // Header
    const title = p.viewMode === 'grid_b21'
      ? '📋 BẢNG 2.1: 15 KÍ HIỆU THIẾT BỊ THÍ NGHIỆM (SGK TR. 13)'
      : (p.viewMode === 'grid_h28'
        ? '⚠️ HÌNH 2.8: 8 BIỂN BÁO CẢNH BÁO PHÒNG THỰC HÀNH (SGK TR. 16)'
        : '⚠️ BIỂN BÁO & KÍ HIỆU AN TOÀN PHÒNG THỰC HÀNH');
    ctx.fillStyle = th.accent || (isLight ? '#1D4ED8' : '#FACC15');
    ctx.font = `800 ${Math.round(12 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 20 * sc, 28 * sc, w - 40 * sc);

    if (p.viewMode === 'single') {
      const sym = Icons.getSymbol(p.symbolId);
      const iconSize = Math.min(w * 0.42, (h - 115 * sc) * 0.92);
      Icons.drawIcon(ctx, sym.id, w * 0.5, 44 * sc + iconSize * 0.52, iconSize, { isLight });
      const cardY = 50 * sc + iconSize + 10 * sc;
      const lines = hideMeaning
        ? [{ text: '❓ CHẾ ĐỘ ĐỐ NHANH: Học sinh nêu tên & ý nghĩa kí hiệu này!', color: th.accent || '#F59E0B', bold: true }]
        : [
            { text: `${sym.code} — ${sym.name}`, color: th.accent || '#FACC15', bold: true },
            { text: sym.meaning, color: th.primary || '#F8FAFC' }
          ];
      Guide.drawReadoutCard(ctx, 20 * sc, cardY, w - 40 * sc, lines, { sc, theme: th });
    } else {
      const list = Icons.getSymbolsByGroup(p.viewMode === 'grid_b21' ? 'bang21' : 'hinh28');
      const cols = p.viewMode === 'grid_b21' ? 5 : 4;
      const rows = Math.ceil(list.length / cols);
      const padX = 18 * sc, padTop = 44 * sc, padBot = 16 * sc;
      const cellW = (w - padX * 2) / cols;
      const cellH = (h - padTop - padBot) / rows;
      const iconSz = Math.min(cellW * 0.62, cellH * 0.58);

      list.forEach((sym, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = padX + col * cellW + cellW * 0.5;
        const cy = padTop + row * cellH + cellH * 0.38;
        Icons.drawIcon(ctx, sym.id, cx, cy, iconSz, { isLight });
        ctx.fillStyle = th.primary || '#F8FAFC';
        ctx.font = `700 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const lbl = hideMeaning ? `#${i + 1} ???` : sym.name;
        ctx.fillText(lbl, cx, cy + iconSz * 0.54, cellW - 8 * sc);
      });
    }

    ctx.restore();
  }

  function hitTestLocal(obj, lx, ly) {
    return Transform.distToRect(lx, ly, 8, 8, (obj.w || 520) - 16, (obj.h || 340) - 16);
  }

  function getLocalHandles() { return []; }
  function dragLocalHandle() { return false; }

  function renderControls(container, obj, visibleIds, helpers, P) {
    const p = validateParams(obj.params);
    const setP = (patch) => {
      helpers.commitUndo();
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      helpers.rerenderPanel();
    };
    if (visibleIds.has('view_mode')) {
      container.appendChild(P.createSelectChips('📋 Chọn bộ hiển thị:', [
        { key: 'grid_h28', label: '⚠️ Hình 2.8 (8 biển)', activeBg: '#D97706' },
        { key: 'grid_b21', label: '📋 Bảng 2.1 (15 kí hiệu)', activeBg: '#0284C7' },
        { key: 'single', label: '🔍 1 biểu tượng lớn', activeBg: '#7C3AED' }
      ], p.viewMode, (k) => setP({ viewMode: k }), 1));
    }
    if (visibleIds.has('pick_symbol') && p.viewMode === 'single') {
      const sel = document.createElement('select');
      sel.style.cssText = 'width:100%;height:34px;border-radius:7px;background:#0F172A;color:#F8FAFC;border:1px solid rgba(56,189,248,0.45);padding:4px 8px;font-size:11.5px;font-weight:700;';
      Icons.SYMBOLS.forEach((s) => {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = `[${s.code}] ${s.name}`;
        if (s.id === p.symbolId) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => setP({ symbolId: sel.value }));
      container.appendChild(sel);
    }
  }

  return {
    id: 'c17_safety_symbols',
    modelKey: 'c17_safety_symbols',
    shapeId: 'vl10_meas_c17',
    title: '⚠️ C17: Kí hiệu & Biển báo an toàn',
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
