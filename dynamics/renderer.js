/**
 * NKPdf Dynamics Lab — Phase 0 Shared Canvas Renderer
 * Renders directly onto the NKPdf Board/PDF Canvas (transparent or dark #121212 card)
 * using SI world coordinates, anti-overlap force labels, Newton equations, and live x-t / v-t / a-t graphs.
 */
(function (root, factory) {
  const api = factory(root.NKDynamicsCore);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKDynamicsRenderer = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const PALETTES = {
    standard: {
      // Multi-color pedagogy (high contrast on both Green Board & White PDF)
      P: '#EF4444',
      N: '#38BDF8',
      F1: '#A3E635',
      F2: '#FACC15',
      Fms: '#FB923C',
      Fnet: '#E879F9',
      comp: '#F59E0B',
      vel: '#22D3EE',
      blockFill: '#2563EB',
      blockStroke: '#93C5FD',
      track: '#38BDF8',
      axis: '#E2E8F0'
    },
    tv3: {
      // Quy chuẩn QUY_CHUAN_VAT_LI_DONG.md (Trắng - Vàng - Cam)
      P: '#FFFFFF',
      N: '#E2E8F0',
      F1: '#FFD54F',
      F2: '#FF9800',
      Fms: '#FF9800',
      Fnet: '#FFF176',
      comp: '#FFB74D',
      vel: '#FFD54F',
      blockFill: '#FFD54F',
      blockStroke: '#FFFFFF',
      track: '#A0A0A0',
      axis: '#FFFFFF'
    }
  };

  function getPalette(obj) {
    return obj && obj.colorScheme === 'tv3' ? PALETTES.tv3 : PALETTES.standard;
  }

  function getSurfaceColors(obj, baseStroke) {
    if (obj && obj.darkCard) {
      return {
        isDark: true,
        track: obj.colorScheme === 'tv3' ? '#A0A0A0' : '#38BDF8',
        text: '#FFFFFF',
        subText: '#CBD5E1',
        halo: 'rgba(18,18,18,0.92)',
        hudBg: 'rgba(30,30,30,0.94)',
        hudBorder: 'rgba(255,255,255,0.22)'
      };
    }
    // Transparent over Board (dark green/black) or PDF (white/cream): infer from baseStroke or body
    const isLightBg = typeof baseStroke === 'string' && /^#(0|1|2|3|4|5)/i.test(baseStroke.trim());
    return {
      isDark: !isLightBg,
      track: isLightBg ? '#1D4ED8' : '#38BDF8',
      text: isLightBg ? '#0F172A' : '#FFFFFF',
      subText: isLightBg ? '#334155' : '#E2E8F0',
      halo: isLightBg ? 'rgba(255,255,255,0.92)' : 'rgba(10,20,30,0.88)',
      hudBg: 'rgba(15,23,42,0.90)',
      hudBorder: 'rgba(148,163,184,0.40)'
    };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  const MIN_LABEL_RADIUS = 8;  // Bán kính tối thiểu (px chuẩn hóa) tránh đè sát đầu mũi tên
  const MAX_LABEL_RADIUS = 40; // Bán kính tối đa (px chuẩn hóa) cho phép kéo tự do nhãn quanh đầu vectơ

  function normalizeLabelKey(label) {
    if (!label) return '';
    const s = String(label);
    if (s.startsWith('Fmsn') || s.startsWith('Fmst')) return 'Fms' + s.slice(4);
    return s;
  }

  function drawLabeledArrow(ctx, x1, y1, x2, y2, opts) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 3) return null;

    const sc = opts.sc || 1;
    const color = opts.color || '#FFD54F';
    const dashed = Boolean(opts.dashed);
    const lw = (opts.lineWidth || (dashed ? 1.9 : 2.8)) * sc;
    const headLen = Math.min(13 * sc, Math.max(7 * sc, len * 0.34));
    const headAng = 0.44;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(dashed ? [5 * sc, 3.5 * sc] : []);

    // Line shaft ends slightly before tip so arrowhead is sharp
    const shaftX2 = x2 - Math.cos(ang) * headLen * 0.72;
    const shaftY2 = y2 - Math.sin(ang) * headLen * 0.72;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(shaftX2, shaftY2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(ang - headAng), y2 - headLen * Math.sin(ang - headAng));
    ctx.lineTo(x2 - headLen * Math.cos(ang + headAng), y2 - headLen * Math.sin(ang + headAng));
    ctx.closePath();
    ctx.fill();

    if (opts.label) {
      const hostObj = opts.obj || null;
      const lblKey = opts.labelKey || normalizeLabelKey(opts.label);
      const customOff = hostObj && hostObj.labelOffsets && lblKey ? hostObj.labelOffsets[lblKey] : null;
      const hasCustom = Boolean(customOff && typeof customOff.dx === 'number' && typeof customOff.dy === 'number');
      let lx, ly;
      if (hasCustom) {
        lx = x2 + customOff.dx * sc;
        ly = y2 + customOff.dy * sc;
      } else {
        lx = x2 + (opts.lxOff !== undefined ? opts.lxOff : Math.cos(ang) * 11 * sc);
        ly = y2 + (opts.lyOff !== undefined ? opts.lyOff : Math.sin(ang) * 11 * sc);
      }

      const fontSize = Math.round((opts.fontSize || 13) * sc);
      ctx.font = `700 ${fontSize}px "Times New Roman", "Be Vietnam Pro", serif`;
      const textAlign = hasCustom ? 'center' : (opts.align || 'center');
      ctx.textAlign = textAlign;
      ctx.textBaseline = 'middle';

      const mW = (typeof ctx.measureText === 'function' && ctx.measureText(opts.label))
        ? (ctx.measureText(opts.label).width || fontSize * 0.65 * String(opts.label).length)
        : fontSize * 0.65 * String(opts.label).length;
      const halfW = Math.max(8 * sc, mW * 0.5);
      const halfH = Math.max(8 * sc, fontSize * 0.55);
      let cxLbl = lx;
      if (textAlign === 'left' || textAlign === 'start') cxLbl = lx + halfW;
      else if (textAlign === 'right' || textAlign === 'end') cxLbl = lx - halfW;

      if (hostObj && lblKey) {
        if (!hostObj._labelAnchors) hostObj._labelAnchors = {};
        hostObj._labelAnchors[lblKey] = {
          ax: x2, ay: y2,
          lx: cxLbl, ly,
          halfW, halfH,
          sc,
          key: lblKey,
          label: String(opts.label)
        };

        // Chỉ hiện vòng quỹ đạo mảnh khi Thầy đang trực tiếp kéo nhãn (buông tay sẽ ẩn ngay)
        if (hostObj._activeDragLabelKey === lblKey) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(x2, y2, MAX_LABEL_RADIUS * sc, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.34)';
          ctx.lineWidth = 1.1 * sc;
          ctx.setLineDash([4 * sc, 3 * sc]);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.lineWidth = 3.2 * sc;
      ctx.strokeStyle = opts.halo || 'rgba(15,23,42,0.9)';
      ctx.strokeText(opts.label, lx, ly);
      ctx.fillStyle = color;
      ctx.fillText(opts.label, lx, ly);
    }

    ctx.restore();
    return { x2, y2 };
  }

  function drawAnchoredText(ctx, text, ax, ay, opts) {
    const sc = (opts && opts.sc) || 1;
    const hostObj = opts && opts.obj ? opts.obj : null;
    const lblKey = (opts && opts.labelKey) || normalizeLabelKey(text);
    const customOff = hostObj && hostObj.labelOffsets && lblKey ? hostObj.labelOffsets[lblKey] : null;
    const hasCustom = Boolean(customOff && typeof customOff.dx === 'number' && typeof customOff.dy === 'number');
    const lx = hasCustom ? (ax + customOff.dx * sc) : (ax + ((opts && opts.dx) || 0) * sc);
    const ly = hasCustom ? (ay + customOff.dy * sc) : (ay + ((opts && opts.dy) || 0) * sc);

    ctx.save();
    const fontSize = Math.round(((opts && opts.fontSize) || 10) * sc);
    ctx.font = (opts && opts.font) || `700 ${fontSize}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const mW = (typeof ctx.measureText === 'function' && ctx.measureText(text))
      ? (ctx.measureText(text).width || fontSize * 0.62 * String(text).length)
      : fontSize * 0.62 * String(text).length;
    const halfW = Math.max(10 * sc, mW * 0.5);
    const halfH = Math.max(8 * sc, fontSize * 0.6);

    if (hostObj && lblKey) {
      if (!hostObj._labelAnchors) hostObj._labelAnchors = {};
      hostObj._labelAnchors[lblKey] = {
        ax, ay, lx, ly, halfW, halfH, sc,
        key: lblKey,
        label: String(text)
      };
      if (hostObj._activeDragLabelKey === lblKey) {
        ctx.beginPath();
        ctx.arc(ax, ay, Math.max(8 * sc, Math.hypot(lx - ax, ly - ay)), 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3 * sc, 3 * sc]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    if (opts && opts.halo) {
      ctx.lineWidth = 3 * sc;
      ctx.strokeStyle = opts.halo;
      ctx.lineJoin = 'round';
      ctx.strokeText(text, lx, ly);
    }
    ctx.fillStyle = (opts && opts.color) || '#F8FAFC';
    ctx.fillText(text, lx, ly);
    ctx.restore();
  }

  function drawAxes(ctx, cx, cy, angleRad, lenPx, sc, color, halo, opts) {
    ctx.save();
    const hostObj = opts && opts.hostObj;
    const axesKey = (opts && opts.axesKey) || 'axes_origin';
    const savedOff = hostObj && hostObj.labelOffsets && hostObj.labelOffsets[axesKey];
    const effCx = cx + (savedOff && Number.isFinite(savedOff.dx) ? savedOff.dx * sc : 0);
    const effCy = cy + (savedOff && Number.isFinite(savedOff.dy) ? savedOff.dy * sc : 0);

    const ux = Math.cos(angleRad);
    const uy = Math.sin(angleRad);
    const oyAng = (opts && typeof opts.oyAngleRad === 'number') ? opts.oyAngleRad : null;
    const nx = oyAng !== null ? Math.cos(oyAng) : uy;
    const ny = oyAng !== null ? Math.sin(oyAng) : -ux;
    const isDashed = Boolean(opts && opts.dashed);

    drawLabeledArrow(ctx, effCx, effCy, effCx + ux * lenPx, effCy + uy * lenPx, {
      sc, color, dashed: isDashed, lineWidth: 1.7, label: 'x', fontSize: 13, halo,
      lxOff: ux * 11 * sc, lyOff: uy * 11 * sc
    });
    drawLabeledArrow(ctx, effCx, effCy, effCx + nx * lenPx * 0.9, effCy + ny * lenPx * 0.9, {
      sc, color, dashed: isDashed, lineWidth: 1.7, label: 'y', fontSize: 13, halo,
      lxOff: nx * 11 * sc, lyOff: ny * 11 * sc
    });

    // Điểm nắm gốc tọa độ O để kéo tự do hệ trục Oxy
    if (hostObj) {
      const isActive = hostObj._activeDragLabelKey === axesKey;
      if (isActive) {
        ctx.beginPath();
        ctx.arc(effCx, effCy, 11 * sc, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 213, 79, 0.25)';
        ctx.fill();
        ctx.lineWidth = 1.4 * sc;
        ctx.strokeStyle = '#FFD54F';
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(effCx, effCy, (isActive ? 4.2 : 3.2) * sc, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? '#FFD54F' : color;
      ctx.fill();
      if (halo) {
        ctx.lineWidth = 1.2 * sc;
        ctx.strokeStyle = halo;
        ctx.stroke();
      }
    }

    // Nhãn gốc tọa độ O
    ctx.font = `700 ${Math.round(12 * sc)}px "Times New Roman", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const oxLbl = effCx - (ux + nx) * 10 * sc;
    const oyLbl = effCy - (uy + ny) * 10 * sc;
    if (halo) {
      ctx.lineWidth = 3 * sc;
      ctx.strokeStyle = halo;
      ctx.strokeText('O', oxLbl, oyLbl);
    }
    ctx.fillStyle = color;
    ctx.fillText('O', oxLbl, oyLbl);

    if (hostObj) {
      if (!hostObj._labelAnchors) hostObj._labelAnchors = {};
      hostObj._labelAnchors[axesKey] = {
        ax: cx,
        ay: cy,
        lx: effCx,
        ly: effCy,
        sc,
        label: 'Gốc O (Oxy)',
        freeMove: true,
        unlimitedMove: true,
        halfW: 22 * sc,
        halfH: 22 * sc
      };
    }
    ctx.restore();
  }

  function drawLiveGraph(ctx, box, tl, graphType, curT, hideResults, sc, extraOpts) {
    const { x, y, w, h } = box;
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 8 * sc);
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.fill();
    ctx.lineWidth = 1.1 * sc;
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.stroke();

    const titleMap = {
      xt: 'Đồ thị x – t (m)',
      vt: 'Đồ thị v – t (m/s)',
      at: 'Đồ thị a – t (m/s²)',
      ft: 'Đồ thị F – t (N)',
      tt: 'Đồ thị lực căng T – t (N)'
    };
    const keyMap = { xt: 'x', vt: 'v', at: 'a', ft: 'F', tt: 'T' };
    const colMap = { xt: '#FFD54F', vt: '#38BDF8', at: '#FB923C', ft: '#A3E635', tt: '#F472B6' };
    const key = keyMap[graphType] || 'vt';
    const curveCol = colMap[graphType] || '#38BDF8';

    ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(titleMap[graphType] || titleMap.vt, x + 8 * sc, y + 6 * sc);

    if (hideResults) {
      ctx.font = `600 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🙈 Đang ẩn đồ thị kết quả', x + w * 0.5, y + h * 0.55);
      ctx.restore();
      return;
    }

    const padL = 30 * sc, padR = 10 * sc, padT = 22 * sc, padB = 18 * sc;
    const gx = x + padL, gy = y + padT, gw = Math.max(40, w - padL - padR), gh = Math.max(30, h - padT - padB);

    const samples = (tl && Array.isArray(tl.samples)) ? tl.samples : [];
    const previewPts = (extraOpts && Array.isArray(extraOpts.previewPoints)) ? extraOpts.previewPoints : null;
    const secKey = (extraOpts && extraOpts.secondaryKey) || null;
    const secCol = (extraOpts && extraOpts.secondaryColor) || '#FACC15';
    const minHorizonT = (extraOpts && extraOpts.minHorizonT) || 3.0;
    const maxPreviewT = previewPts && previewPts.length ? previewPts[previewPts.length - 1].t : 0;
    const maxT = Math.max(minHorizonT, maxPreviewT, curT, samples.length > 0 ? samples[samples.length - 1].t : 3.0);

    let minY = 0, maxY = 1;
    if (samples.length > 0) {
      minY = Math.min(0, ...samples.map((p) => p[key] || 0));
      maxY = Math.max(0, ...samples.map((p) => p[key] || 0));
      if (secKey) {
        minY = Math.min(minY, ...samples.map((p) => (typeof p[secKey] === 'number' ? p[secKey] : 0)));
        maxY = Math.max(maxY, ...samples.map((p) => (typeof p[secKey] === 'number' ? p[secKey] : 0)));
      }
    }
    if (previewPts && previewPts.length > 0) {
      minY = Math.min(minY, ...previewPts.map((p) => p.y || 0));
      maxY = Math.max(maxY, ...previewPts.map((p) => p.y || 0));
    }
    const spanY = Math.max(1, maxY - minY);
    minY -= spanY * 0.12;
    maxY += spanY * 0.16;

    const mapX = (tVal) => gx + (tVal / maxT) * gw;
    const mapY = (yVal) => gy + gh - ((yVal - minY) / (maxY - minY)) * gh;

    // Subtle grid + zero line
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 0.8 * sc;
    for (let i = 0; i <= 4; i++) {
      const yy = gy + (gh * i) / 4;
      ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
    }
    const y0 = mapY(0);
    if (y0 >= gy && y0 <= gy + gh) {
      ctx.strokeStyle = 'rgba(226,232,240,0.45)';
      ctx.lineWidth = 1.0 * sc;
      ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx + gw, y0); ctx.stroke();
    }
    // Axes border
    ctx.strokeStyle = 'rgba(226,232,240,0.6)';
    ctx.beginPath();
    ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh);
    ctx.stroke();

    // Axis ticks
    ctx.font = `600 ${Math.round(9 * sc)}px monospace`;
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(Core.fmt(maxY, 1), gx - 4 * sc, gy + 3 * sc);
    ctx.fillText(Core.fmt(minY, 1), gx - 4 * sc, gy + gh - 2 * sc);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Core.fmt(maxT, 1)}s`, gx + gw, gy + gh + 3 * sc);

    // Optional faint dashed preview curve (e.g. planned F-t schedule before play)
    if (previewPts && previewPts.length >= 2) {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < previewPts.length; i++) {
        const px = mapX(previewPts[i].t);
        const py = mapY(previewPts[i].y || 0);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(163,230,53,0.38)';
      ctx.lineWidth = 1.5 * sc;
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.stroke();
      ctx.restore();
    }

    // Curve
    if (samples.length >= 2) {
      // Shaded signed impulse area under F-t graph
      if (graphType === 'ft') {
        const yZeroClamped = Math.max(gy, Math.min(gy + gh, y0));
        for (let i = 0; i < samples.length - 1; i++) {
          const pA = samples[i], pB = samples[i + 1];
          const valAvg = ((pA[key] || 0) + (pB[key] || 0)) * 0.5;
          if (Math.abs(valAvg) < 1e-4) continue;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(mapX(pA.t), yZeroClamped);
          ctx.lineTo(mapX(pA.t), mapY(pA[key] || 0));
          ctx.lineTo(mapX(pB.t), mapY(pB[key] || 0));
          ctx.lineTo(mapX(pB.t), yZeroClamped);
          ctx.closePath();
          ctx.fillStyle = valAvg >= 0 ? 'rgba(163,230,53,0.18)' : 'rgba(248,113,113,0.20)';
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const px = mapX(samples[i].t);
        const py = mapY(samples[i][key] || 0);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = curveCol;
      ctx.lineWidth = 2.0 * sc;
      ctx.stroke();

      // Optional secondary curve (e.g. v₁ of trailing block after string snap in S05-D43, or slipping blocks in S08)
      if (secKey) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < samples.length; i++) {
          const px = mapX(samples[i].t);
          const py = mapY(typeof samples[i][secKey] === 'number' ? samples[i][secKey] : 0);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = secCol;
        ctx.lineWidth = 1.8 * sc;
        ctx.setLineDash([4 * sc, 2.5 * sc]);
        ctx.stroke();
        ctx.restore();
      }

      // Current sample marker
      const curSample = Core.findTimelineAt(tl, curT);
      if (curSample) {
        const cx = mapX(curSample.t);
        const cy = mapY(curSample[key] || 0);
        ctx.beginPath();
        ctx.arc(cx, cy, 3.6 * sc, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = curveCol;
        ctx.lineWidth = 1.6 * sc;
        ctx.stroke();
      }
    }

    // Event markers (Ngừng lực / v = 0)
    const evs = (tl && Array.isArray(tl.events)) ? tl.events : [];
    for (const ev of evs) {
      const ex = mapX(ev.t);
      if (ex < gx || ex > gx + gw) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(250,204,21,0.75)';
      ctx.setLineDash([3 * sc, 2 * sc]);
      ctx.lineWidth = 1.0 * sc;
      ctx.beginPath(); ctx.moveTo(ex, gy); ctx.lineTo(ex, gy + gh); ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawHudCard(ctx, box, lines, sc, title, accentCol) {
    if (typeof window !== 'undefined' && window._nkCurrentObjHideDataBox) return;
    const { x, y, w } = box;
    const lineH = 14.5 * sc;
    const padX = 9 * sc, padY = 7 * sc;
    const h = padY * 2 + (title ? 16 * sc : 0) + lines.length * lineH;

    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 8 * sc);
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.fill();
    ctx.lineWidth = 1.1 * sc;
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.stroke();

    let cy = y + padY;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (title) {
      ctx.font = `700 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = accentCol || '#38BDF8';
      ctx.fillText(title, x + padX, cy);
      cy += 16 * sc;
    }

    for (const ln of lines) {
      const txt = typeof ln === 'string' ? ln : ln.text;
      const col = (typeof ln === 'object' && ln.color) ? ln.color : '#F8FAFC';
      const bold = typeof ln === 'object' && ln.bold;
      ctx.font = `${bold ? '700' : '600'} ${Math.round(10.5 * sc)}px "Be Vietnam Pro", "Consolas", monospace`;
      ctx.fillStyle = col;
      ctx.fillText(txt, x + padX, cy, w - padX * 2);
      cy += lineH;
    }
    ctx.restore();
    return h;
  }

  return {
    PALETTES,
    MIN_LABEL_RADIUS,
    MAX_LABEL_RADIUS,
    normalizeLabelKey,
    getPalette,
    getSurfaceColors,
    drawRoundedRect,
    drawLabeledArrow,
    drawAnchoredText,
    drawAxes,
    drawLiveGraph,
    drawHudCard
  };
});
