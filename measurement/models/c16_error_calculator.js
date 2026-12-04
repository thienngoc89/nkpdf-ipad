/**
 * Model C16 — Bảng tính sai số tự động (Phép đo trực tiếp Bảng 3.1 & Phép đo gián tiếp SGK VL10 KNTT tr. 17–19)
 * ZERO INTERMEDIATE ROUNDING: all internal math uses full IEEE-754 precision; rounding occurs ONLY on final display.
 * Step-by-step pedagogical reveal (0 -> 7) for live classroom teaching!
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

  const DEFAULT_PARAMS = {
    mode: 'direct',            // 'direct' | 'indirect'
    symbol: 't',
    unit: 's',
    trials: [2.01, 2.04, 1.98, 2.02, 2.00], // SGK Bài 3 classic 5-trial timing dataset
    stepDiv: 0.01,
    instErrRule: 'half_div',   // 'half_div' | 'one_div' | 'custom'
    customInstErr: 0.005,
    roundRule: 'sgk',          // 'sgk' | 'sigfig1' | 'sigfig2'
    stepReveal: 7,             // 0..7 step-by-step reveal for teaching!

    // Indirect measurement fields
    indirectFormula: 'quotient', // 'sum' (B+C) | 'diff' (B-C) | 'product' (B*C) | 'quotient' (v=s/t) | 'power' (k*B^p*C^q)
    bSym: 's', bUnit: 'm', bMean: 1.00, bErr: 0.01, bPow: 1,
    cSym: 't', cUnit: 's', cMean: 2.00, cErr: 0.04, cPow: -1,
    outSym: 'v', outUnit: 'm/s', kConst: 1
  };

  const controlSchema = [
    { id: 'mode_step', label: 'Phép đo (Trực tiếp Bảng 3.1 / Gián tiếp) & Hiện từng bước (0→7)', defaultBasic: true },
    { id: 'data_ctrl', label: 'Chỉnh số liệu các lần đo / Đại lượng B, C', defaultBasic: true },
    { id: 'err_rules', label: 'ĐCNN · Quy tắc ΔA_dc (½ ĐCNN / 1 ĐCNN / Tay) · Làm tròn', defaultBasic: true }
  ];

  function validateParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.mode = p.mode === 'indirect' ? 'indirect' : 'direct';
    p.symbol = String(p.symbol || 't').slice(0, 6);
    p.unit = String(p.unit != null ? p.unit : 's').slice(0, 8);
    if (!Array.isArray(p.trials) || p.trials.length < 2) p.trials = DEFAULT_PARAMS.trials.slice();
    p.trials = p.trials.slice(0, 10).map((v) => Core.safeNum(v, 0));
    p.stepDiv = Math.max(1e-5, Core.safeNum(p.stepDiv, 0.01));
    if (p.instErrRule !== 'one_div' && p.instErrRule !== 'custom') p.instErrRule = 'half_div';
    p.customInstErr = Math.max(0, Core.safeNum(p.customInstErr, p.stepDiv * 0.5));
    if (p.roundRule !== 'sigfig1' && p.roundRule !== 'sigfig2') p.roundRule = 'sgk';
    p.stepReveal = Core.clamp(Math.round(Core.safeNum(p.stepReveal, 7)), 0, 7);

    if (!['sum', 'diff', 'product', 'quotient', 'power'].includes(p.indirectFormula)) p.indirectFormula = 'quotient';
    p.bMean = Core.safeNum(p.bMean, 1.0);
    p.bErr = Math.max(0, Core.safeNum(p.bErr, 0.01));
    p.bPow = Core.safeNum(p.bPow, 1);
    p.cMean = Core.safeNum(p.cMean, 2.0);
    p.cErr = Math.max(0, Core.safeNum(p.cErr, 0.04));
    p.cPow = Core.safeNum(p.cPow, -1);
    p.kConst = Core.safeNum(p.kConst, 1);
    return p;
  }

  function createDefaultState(cx, cy, style) {
    const w = 510;
    const h = 360;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c16_error_calculator',
      shapeId: 'vl10_meas_c16',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 340,
      minH: 250,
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
   * Pure Direct Error Solver (SGK VL10 KNTT tr. 18 — ZERO intermediate rounding!).
   */
  function computeDirectError(rawParams) {
    const p = validateParams(rawParams);
    const n = p.trials.length;
    const mean = p.trials.reduce((s, v) => s + v, 0) / n;
    const deviations = p.trials.map((v) => Math.abs(mean - v));
    const randErr = deviations.reduce((s, d) => s + d, 0) / n;
    const instErr = Core.computeInstrumentError(p.stepDiv, p.instErrRule, p.customInstErr);
    const absErr = randErr + instErr; // Exact unrounded sum!
    const relErrPct = Math.abs(mean) > 1e-12 ? (absErr / Math.abs(mean)) * 100 : null;
    const formatted = Core.formatMeasurementResult(mean, absErr, {
      roundRule: p.roundRule, stepDiv: p.stepDiv, unit: p.unit
    });
    return {
      params: p,
      n,
      mean,
      deviations,
      randErr,
      instErr,
      absErr,
      relErrPct,
      formatted
    };
  }

  /**
   * Pure Indirect Error Solver (SGK VL10 KNTT tr. 18 — Sum, Diff, Product, Quotient, Power k*B^p*C^q).
   */
  function computeIndirectError(rawParams) {
    const p = validateParams(rawParams);
    const f = p.indirectFormula;
    let mean = 0;
    let absErr = 0;
    let relErrPct = null;
    let formulaDesc = '';
    const relB = Math.abs(p.bMean) > 1e-12 ? (p.bErr / Math.abs(p.bMean)) : null;
    const relC = Math.abs(p.cMean) > 1e-12 ? (p.cErr / Math.abs(p.cMean)) : null;

    if (f === 'sum' || f === 'diff') {
      mean = f === 'sum' ? (p.bMean + p.cMean) : (p.bMean - p.cMean);
      absErr = p.bErr + p.cErr;
      relErrPct = Math.abs(mean) > 1e-12 ? (absErr / Math.abs(mean)) * 100 : null;
      formulaDesc = `${p.outSym} = ${p.bSym} ${f === 'sum' ? '+' : '−'} ${p.cSym}   ⇒   Δ${p.outSym} = Δ${p.bSym} + Δ${p.cSym}`;
    } else {
      const pExp = f === 'product' ? 1 : (f === 'quotient' ? 1 : p.bPow);
      const qExp = f === 'product' ? 1 : (f === 'quotient' ? -1 : p.cPow);
      const safeC = (qExp < 0 && Math.abs(p.cMean) < 1e-12) ? NaN : p.cMean;
      const validPow = Number.isFinite(safeC) && !(pExp !== Math.floor(pExp) && p.bMean < 0) && !(qExp !== Math.floor(qExp) && safeC < 0);
      if (!validPow || relB === null || relC === null) {
        return { params: p, valid: false, reason: 'Không hợp lệ (chia 0 hoặc căn số âm)', mean: 0, absErr: 0, relErrPct: null, relBPct: null, relCPct: null, formulaDesc: '' };
      }
      mean = p.kConst * Math.pow(p.bMean, pExp) * Math.pow(safeC, qExp);
      const relRatio = Math.abs(pExp) * relB + Math.abs(qExp) * relC;
      relErrPct = relRatio * 100;
      absErr = relRatio * Math.abs(mean);
      formulaDesc = f === 'quotient'
        ? `${p.outSym} = ${p.bSym} / ${p.cSym}   ⇒   δ${p.outSym} = δ${p.bSym} + δ${p.cSym}`
        : (f === 'product'
          ? `${p.outSym} = ${p.bSym} · ${p.cSym}   ⇒   δ${p.outSym} = δ${p.bSym} + δ${p.cSym}`
          : `${p.outSym} = ${p.kConst === 1 ? '' : p.kConst + '·'}${p.bSym}^${pExp} · ${p.cSym}^${qExp}   ⇒   δ${p.outSym} = |${pExp}|δ${p.bSym} + |${qExp}|δ${p.cSym}`);
    }

    const formatted = Core.formatMeasurementResult(mean, absErr, {
      roundRule: p.roundRule === 'sgk' ? 'sigfig2' : p.roundRule,
      stepDiv: Math.max(1e-4, absErr),
      unit: p.outUnit
    });
    return {
      params: p,
      valid: true,
      mean,
      absErr,
      relErrPct,
      relBPct: relB !== null ? relB * 100 : null,
      relCPct: relC !== null ? relC * 100 : null,
      formulaDesc,
      formatted
    };
  }

  function computeMeasurement(obj) {
    const p = validateParams(obj.params);
    return p.mode === 'indirect' ? computeIndirectError(p) : computeDirectError(p);
  }

  function hitTestLocal(obj, lx, ly) {
    const w = Math.max(340, obj.w || 510);
    const h = Math.max(250, obj.h || 360);
    return Transform.distToRect(lx, ly, 4, 4, w - 8, h - 8);
  }

  function draw(ctx, obj, theme) {
    const p = validateParams(obj.params);
    const w = Math.max(340, obj.w || 510);
    const h = Math.max(250, obj.h || 360);
    const sc = Core.clamp(Math.min(w / 500, h / 350), 0.72, 1.8);
    const layers = obj.layers || {};
    const stepRev = layers.showReading === false ? 0 : p.stepReveal;
    const th = theme || {
      primary: '#FFFFFF', accent: '#FFD54F', needle: '#FF7A2F', guide: '#38BDF8',
      secondary: '#E2E8F0', muted: 'rgba(255,255,255,0.68)', bodyFill: 'rgba(15,23,42,0.88)',
      hudBg: 'rgba(15,23,42,0.92)', hudBorder: 'rgba(148,163,184,0.45)', hudText: '#F8FAFC'
    };

    ctx.save();
    // Main card container
    Guide.drawRoundedRect(ctx, 4 * sc, 4 * sc, w - 8 * sc, h - 8 * sc, 10 * sc);
    ctx.fillStyle = th.cardBg || th.bodyFill;
    ctx.fill();
    ctx.lineWidth = 1.8 * sc;
    ctx.strokeStyle = th.primary;
    ctx.stroke();

    // Header bar
    ctx.font = `800 ${Math.round(12 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = th.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const title = p.mode === 'direct'
      ? `📊 BẢNG TÍNH SAI SỐ TRỰC TIẾP (BẢNG 3.1 SGK) — Bước ${stepRev}/7`
      : `🧮 SAI SỐ PHÉP ĐO GIÁN TIẾP (SGK TR. 18) — Bước ${stepRev}/7`;
    ctx.fillText(title, 16 * sc, 13 * sc, w - 32 * sc);

    if (p.mode === 'direct') {
      const res = computeDirectError(p);
      const dec = Math.max(2, Core.decimalsOf(p.stepDiv));
      const tblX = 16 * sc;
      const tblY = 36 * sc;
      const tblW = w - 32 * sc;
      const colW = [tblW * 0.16, tblW * 0.42, tblW * 0.42];
      const rowH = Math.min(22 * sc, (h * 0.44) / (res.n + 1));

      // Table header
      ctx.fillStyle = th.isDark ? 'rgba(56,189,248,0.22)' : 'rgba(29,78,216,0.12)';
      ctx.fillRect(tblX, tblY, tblW, rowH);
      ctx.strokeStyle = th.muted;
      ctx.lineWidth = 1 * sc;
      ctx.strokeRect(tblX, tblY, tblW, rowH * (res.n + 1));

      ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = th.primary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const hdrs = ['Lần đo', `${p.symbol}ᵢ (${p.unit})`, `Δ${p.symbol}ᵢ = |${p.symbol}̄ − ${p.symbol}ᵢ| (${p.unit})`];
      let cx = tblX;
      hdrs.forEach((hd, i) => {
        ctx.fillText(hd, cx + colW[i] * 0.5, tblY + rowH * 0.5);
        if (i > 0) {
          ctx.beginPath(); ctx.moveTo(cx, tblY); ctx.lineTo(cx, tblY + rowH * (res.n + 1)); ctx.stroke();
        }
        cx += colW[i];
      });

      // Table rows
      ctx.font = `600 ${Math.round(10 * sc)}px "Consolas", monospace`;
      for (let i = 0; i < res.n; i++) {
        const ry = tblY + rowH * (i + 1);
        ctx.beginPath(); ctx.moveTo(tblX, ry); ctx.lineTo(tblX + tblW, ry); ctx.stroke();
        ctx.fillStyle = th.secondary;
        ctx.fillText(String(i + 1), tblX + colW[0] * 0.5, ry + rowH * 0.5);
        ctx.fillStyle = th.primary;
        ctx.fillText(Core.fmt(p.trials[i], dec), tblX + colW[0] + colW[1] * 0.5, ry + rowH * 0.5);
        ctx.fillStyle = stepRev >= 2 ? th.guide : th.muted;
        ctx.fillText(stepRev >= 2 ? Core.fmt(res.deviations[i], dec + 1) : '?', tblX + colW[0] + colW[1] + colW[2] * 0.5, ry + rowH * 0.5);
      }

      // Step-by-step calculation lines below table
      const yStep = tblY + rowH * (res.n + 1) + 10 * sc;
      const lines = [];
      lines.push({ text: stepRev >= 1 ? `1. Giá trị TB: ${p.symbol}̄ = ${Core.fmt(res.mean, dec + 1)} ${p.unit}` : `1. Giá trị TB: ${p.symbol}̄ = ?`, color: th.guide, bold: false });
      lines.push({ text: stepRev >= 3 ? `2. Sai số ngẫu nhiên TB: Δ${p.symbol}̄ = ${Core.fmt(res.randErr, dec + 2)} ${p.unit}` : `2. Sai số ngẫu nhiên TB: Δ${p.symbol}̄ = ?`, color: th.secondary, bold: false });
      lines.push({ text: stepRev >= 4 ? `3. Sai số dụng cụ: Δ${p.symbol}_dc = ${Core.fmtClean(res.instErr, 4)} ${p.unit} (ĐCNN ${p.stepDiv})` : `3. Sai số dụng cụ: Δ${p.symbol}_dc = ?`, color: th.secondary, bold: false });
      lines.push({ text: stepRev >= 5 ? `4. Sai số tuyệt đối: Δ${p.symbol} = Δ${p.symbol}̄ + Δ${p.symbol}_dc = ${Core.fmt(res.absErr, dec + 2)} ${p.unit}` : `4. Sai số tuyệt đối: Δ${p.symbol} = ?`, color: th.needle, bold: true });
      lines.push({ text: stepRev >= 6 ? `5. Sai số tỉ đối: δ${p.symbol} = ${res.relErrPct === null ? '—' : Core.fmt(res.relErrPct, 2) + '%'}` : `5. Sai số tỉ đối: δ${p.symbol} = ?`, color: th.guide, bold: false });
      lines.push({ text: stepRev >= 7 ? `6. Kết quả đo: ${p.symbol} = ${res.formatted.formatted}` : `6. Kết quả đo: ${p.symbol} = ? ± ? ${p.unit}`, color: th.accent, bold: true });

      Guide.drawReadoutCard(ctx, tblX, yStep, tblW, lines, { sc, theme: th, fontSize: 10 });
    } else {
      const res = computeIndirectError(p);
      const lines = [];
      lines.push({ text: `Dữ kiện: ${p.bSym} = ${p.bMean} ± ${p.bErr} ${p.bUnit}   ;   ${p.cSym} = ${p.cMean} ± ${p.cErr} ${p.cUnit}`, color: th.primary, bold: true });
      lines.push({ text: res.valid ? `Công thức: ${res.formulaDesc}` : `⚠ ${res.reason}`, color: res.valid ? th.guide : th.danger, bold: false });
      if (res.valid) {
        lines.push({ text: stepRev >= 2 ? `Giá trị trung bình: ${p.outSym}̄ = ${Core.fmt(res.mean, 4)} ${p.outUnit}` : `${p.outSym}̄ = ?`, color: th.secondary, bold: false });
        if (p.indirectFormula !== 'sum' && p.indirectFormula !== 'diff') {
          lines.push({ text: stepRev >= 4 ? `δ${p.bSym} = ${Core.fmt(res.relBPct, 2)}%  ·  δ${p.cSym} = ${Core.fmt(res.relCPct, 2)}%` : `δ${p.bSym}, δ${p.cSym} = ?`, color: th.secondary, bold: false });
        }
        lines.push({ text: stepRev >= 5 ? `Sai số tỉ đối: δ${p.outSym} = ${res.relErrPct === null ? '—' : Core.fmt(res.relErrPct, 2) + '%'}` : `δ${p.outSym} = ?`, color: th.guide, bold: false });
        lines.push({ text: stepRev >= 6 ? `Sai số tuyệt đối: Δ${p.outSym} = ${Core.fmt(res.absErr, 4)} ${p.outUnit}` : `Δ${p.outSym} = ?`, color: th.needle, bold: true });
        lines.push({ text: stepRev >= 7 ? `Kết quả cuối: ${p.outSym} = ${res.formatted.formatted}` : `Kết quả cuối: ${p.outSym} = ? ± ? ${p.outUnit}`, color: th.accent, bold: true });
      }
      Guide.drawReadoutCard(ctx, 16 * sc, 44 * sc, w - 32 * sc, lines, { sc, theme: th, fontSize: 10.5 });
    }
    ctx.restore();
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const p = validateParams(obj.params);
    const update = (patch, rerender = false) => {
      Core.syncParamsInPlace(obj, validateParams, patch);
      helpers.redraw();
      if (rerender) helpers.rerenderPanel();
    };

    if (ctrlId === 'mode_step') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
      const rowM = document.createElement('div');
      rowM.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      rowM.appendChild(ui.createToggleBtn('📊 Trực tiếp (B.3.1)', p.mode === 'direct', () => { helpers.commitUndo(); update({ mode: 'direct' }, true); }, '#0284C7'));
      rowM.appendChild(ui.createToggleBtn('🧮 Gián tiếp', p.mode === 'indirect', () => { helpers.commitUndo(); update({ mode: 'indirect' }, true); }, '#0284C7'));
      box.appendChild(rowM);

      // Step reveal buttons (0 -> 7)
      const sRow = document.createElement('div');
      sRow.style.cssText = 'display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:4px;';
      const mkB = (txt, bg, fn) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = txt;
        b.style.cssText = `padding:6px 4px;border-radius:7px;border:none;background:${bg};color:#FFF;font-size:11px;font-weight:700;cursor:pointer;`;
        b.addEventListener('click', fn); return b;
      };
      sRow.appendChild(mkB('Ẩn hết (0)', '#475569', () => { helpers.commitUndo(); update({ stepReveal: 0 }, true); }));
      sRow.appendChild(mkB(`⏭ Bước tiếp (${p.stepReveal}/7)`, '#16A34A', () => { helpers.commitUndo(); update({ stepReveal: Math.min(7, p.stepReveal + 1) }, true); }));
      sRow.appendChild(mkB('Hiện hết (7)', '#0284C7', () => { helpers.commitUndo(); update({ stepReveal: 7 }, true); }));
      box.appendChild(sRow);
      return box;
    }

    if (ctrlId === 'data_ctrl') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      if (p.mode === 'direct') {
        const lbl = document.createElement('div');
        lbl.textContent = 'Nhập các lần đo (cách nhau bằng dấu phẩy):';
        lbl.style.cssText = 'font-size:11px;color:#CBD5E1;';
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = p.trials.join(', ');
        inp.style.cssText = 'width:100%;padding:5px 7px;border-radius:6px;border:1px solid rgba(148,163,184,0.45);background:#0F172A;color:#F8FAFC;font-size:11.5px;font-family:monospace;';
        inp.addEventListener('change', () => {
          const vals = inp.value.split(/[,\s;]+/).map((s) => parseFloat(s)).filter((n) => Number.isFinite(n));
          if (vals.length >= 2) { helpers.commitUndo(); update({ trials: vals }, true); }
        });
        box.appendChild(lbl); box.appendChild(inp);
      } else {
        const rowF = document.createElement('div');
        rowF.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;';
        [
          ['quotient', 'v = s / t', { bSym: 's', bUnit: 'm', bMean: 1.0, bErr: 0.01, cSym: 't', cUnit: 's', cMean: 2.0, cErr: 0.04, outSym: 'v', outUnit: 'm/s' }],
          ['sum', 'A = B + C', { bSym: 'B', bUnit: 'cm', bMean: 4.5, bErr: 0.1, cSym: 'C', cUnit: 'cm', cMean: 2.3, cErr: 0.1, outSym: 'A', outUnit: 'cm' }],
          ['power', 'A = B·√C', { bSym: 'B', bUnit: '', bMean: 2.0, bErr: 0.02, bPow: 1, cSym: 'C', cUnit: '', cMean: 4.0, cErr: 0.16, cPow: 0.5, outSym: 'A', outUnit: '' }]
        ].forEach(([fk, lbl, preset]) => {
          rowF.appendChild(ui.createToggleBtn(lbl, p.indirectFormula === fk, () => {
            helpers.commitUndo();
            update({ indirectFormula: fk, ...preset }, true);
          }, '#0F766E'));
        });
        box.appendChild(rowF);
        box.appendChild(ui.createNumberField({ label: `${p.bSym}̄`, value: p.bMean, min: -1000, max: 1000, step: 0.01, unit: p.bUnit, onCommit: helpers.commitUndo, onChange: (nv) => update({ bMean: nv }, true) }));
        box.appendChild(ui.createNumberField({ label: `Δ${p.bSym}`, value: p.bErr, min: 0, max: 100, step: 0.005, unit: p.bUnit, onCommit: helpers.commitUndo, onChange: (nv) => update({ bErr: nv }, true) }));
        box.appendChild(ui.createNumberField({ label: `${p.cSym}̄`, value: p.cMean, min: -1000, max: 1000, step: 0.01, unit: p.cUnit, onCommit: helpers.commitUndo, onChange: (nv) => update({ cMean: nv }, true) }));
        box.appendChild(ui.createNumberField({ label: `Δ${p.cSym}`, value: p.cErr, min: 0, max: 100, step: 0.005, unit: p.cUnit, onCommit: helpers.commitUndo, onChange: (nv) => update({ cErr: nv }, true) }));
      }
      return box;
    }

    if (ctrlId === 'err_rules') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      box.appendChild(ui.createNumberField({ label: 'ĐCNN dụng cụ', value: p.stepDiv, min: 0.001, max: 10, step: 0.01, unit: p.unit, onCommit: helpers.commitUndo, onChange: (nv) => update({ stepDiv: nv }, true) }));
      const rRow = document.createElement('div');
      rRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [['half_div', '½ ĐCNN'], ['one_div', '1 ĐCNN'], ['custom', 'Nhập tay']].forEach(([rk, lbl]) => {
        rRow.appendChild(ui.createToggleBtn(lbl, p.instErrRule === rk, () => { helpers.commitUndo(); update({ instErrRule: rk }, true); }, '#7C3AED'));
      });
      box.appendChild(rRow);
      return box;
    }
    return null;
  }

  return {
    modelKey: 'c16_error_calculator',
    shapeId: 'vl10_meas_c16',
    title: '📊 C16: Bảng tính sai số (Bảng 3.1 SGK)',
    minW: 340,
    minH: 250,
    allowRotate: true,
    controlSchema,
    validateParams,
    createDefaultState,
    reset,
    computeDirectError,
    computeIndirectError,
    computeMeasurement,
    hitTestLocal,
    draw,
    renderControl
  };
});
