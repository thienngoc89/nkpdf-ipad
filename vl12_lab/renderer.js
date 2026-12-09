/**
 * NKPdf VL12 Physics Lab — Shared Vector Canvas Renderer Helpers
 * Auto Dark/Light whiteboard & PDF theme + TV3 High Contrast (#121212/#FFD54F/#FF9800/#FFFFFF).
 * Reusable primitives: Frame, Readout, Plot, VectorArrow, DragHandle, BarMagnet, Galvanometer, BFieldGrid, Gauge.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('./core.js') : null),
    (root && root.NKMeasurementTheme) || (typeof require === 'function' ? require('../measurement/theme.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKVL12Renderer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, MeasTheme) {
  'use strict';

  function resolveTheme(obj, renderOpts) {
    const normOpts = renderOpts ? { ...renderOpts } : {};
    if (typeof normOpts.isDark !== 'boolean' && typeof normOpts.isDarkBoard === 'boolean') {
      normOpts.isDark = normOpts.isDarkBoard;
    }
    const base = MeasTheme ? MeasTheme.resolveTheme(obj, normOpts) : { isLight: false, isDark: true };
    const isLight = Boolean(base.isLight || base.isDark === false);
    const isTv3 = Boolean(obj && (obj.colorScheme === 'tv3' || obj.colorScheme === 'tv_high_contrast'));
    const penColor = (!isTv3 && obj && typeof obj.color === 'string' && obj.color.trim()) ? obj.color.trim() : null;
    return {
      isLight, isTv3, penColor,
      bg: isTv3 ? '#121212' : (isLight ? 'rgba(255,255,255,0.96)' : 'rgba(8,36,30,0.90)'),
      panelBg: isTv3 ? '#1E1E1E' : (isLight ? 'rgba(241,245,249,0.95)' : 'rgba(11,50,42,0.82)'),
      border: isTv3 ? '#FFFFFF' : (penColor || (isLight ? '#334155' : '#64748B')),
      grid: isTv3 ? 'rgba(255,255,255,0.14)' : (isLight ? 'rgba(100,116,139,0.22)' : 'rgba(148,163,184,0.20)'),
      axis: isTv3 ? '#FFFFFF' : (penColor || (isLight ? '#0F172A' : '#E2E8F0')),
      text: isTv3 ? '#FFFFFF' : (penColor || (isLight ? '#0F172A' : '#F8FAFC')),
      muted: isTv3 ? '#D0D0D0' : (isLight ? '#475569' : '#CBD5E1'),
      halo: isTv3 ? '#121212' : (isLight ? 'rgba(255,255,255,0.92)' : 'rgba(8,36,30,0.90)'),
      primary: isTv3 ? '#FFD54F' : (penColor || (isLight ? '#0369A1' : '#38BDF8')),
      accent: isTv3 ? '#FFD54F' : (isLight ? '#D97706' : '#FACC15'),
      secondary: isTv3 ? '#FF9800' : (isLight ? '#EA580C' : '#FB923C'),
      tertiary: isTv3 ? '#FFFFFF' : (isLight ? '#15803D' : '#4ADE80'),
      danger: isTv3 ? '#FF9800' : (isLight ? '#DC2626' : '#F87171'),
      purple: isTv3 ? '#FFD54F' : (isLight ? '#7C3AED' : '#C084FC'),
      guide: isTv3 ? 'rgba(255,255,255,0.45)' : (isLight ? 'rgba(71,85,105,0.48)' : 'rgba(203,213,225,0.42)')
    };
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawFrame(ctx, w, h, title, th, sc = 1, badgeRight = '') {
    // Mặc định vẽ trực tiếp lên nền bảng xanh / trang PDF (không đóng khung hộp nền đen che bảng)
    const showCard = Boolean((th && th.isTv3) || (typeof window !== 'undefined' && window._nkCurrentObjShowCardFrame));
    if (showCard) {
      ctx.save();
      roundRectPath(ctx, 5 * sc, 5 * sc, w - 10 * sc, h - 10 * sc, 12 * sc);
      ctx.fillStyle = th.bg; ctx.fill();
      ctx.lineWidth = 1.6 * sc; ctx.strokeStyle = th.border; ctx.stroke();

      if (title) {
        ctx.fillStyle = th.accent;
        ctx.font = `800 ${Math.round(11.8 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(title, 16 * sc, 22 * sc, w - (badgeRight ? 160 : 32) * sc);
      }
      ctx.strokeStyle = th.grid; ctx.lineWidth = 1 * sc;
      ctx.beginPath(); ctx.moveTo(14 * sc, 34 * sc); ctx.lineTo(w - 14 * sc, 34 * sc); ctx.stroke();
      ctx.restore();
    }
    if (badgeRight && !(typeof window !== 'undefined' && window._nkCurrentObjHideDataBox)) {
      ctx.save();
      ctx.fillStyle = th.primary;
      ctx.font = `700 ${Math.round(10.2 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(badgeRight, w - 16 * sc, 22 * sc);
      ctx.restore();
    }
  }

  function drawReadout(ctx, x, y, w, lines, th, sc = 1) {
    if (typeof window !== 'undefined' && window._nkCurrentObjHideDataBox) return;
    if (!lines || !lines.length) return;
    const lh = 15.2 * sc, padX = 9 * sc, padY = 6 * sc;
    const boxH = padY * 2 + lines.length * lh;
    ctx.save();
    roundRectPath(ctx, x, y, w, boxH, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.lineWidth = 1.1 * sc; ctx.strokeStyle = th.border; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    lines.forEach((ln, idx) => {
      const text = typeof ln === 'string' ? ln : (ln.text || '');
      const color = (ln && typeof ln === 'object' && ln.color) ? ln.color : (idx === 0 ? th.accent : th.text);
      const bold = (ln && typeof ln === 'object' && ln.bold) || idx === 0;
      ctx.font = `${bold ? 700 : 500} ${Math.round((bold ? 10.4 : 10.0) * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = color;
      ctx.fillText(text, x + padX, y + padY + (idx + 0.5) * lh, w - padX * 2);
    });
    ctx.restore();
  }

  function drawVectorArrow(ctx, x1, y1, x2, y2, opts) {
    const o = opts || {};
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 3) return;
    const sc = o.sc || 1;
    const col = o.color || '#FACC15';
    const lw = (o.lineWidth || 2.3) * sc;
    const ang = Math.atan2(dy, dx);
    const head = Math.min(11 * sc, Math.max(6 * sc, len * 0.34));

    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = lw; ctx.lineCap = 'round';
    if (o.dashed) ctx.setLineDash([5 * sc, 3.5 * sc]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * head * 0.72, y2 - Math.sin(ang) * head * 0.72);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.43), y2 - head * Math.sin(ang - 0.43));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.43), y2 - head * Math.sin(ang + 0.43));
    ctx.closePath(); ctx.fill();

    if (o.label) {
      const mx = o.labelAtMid ? (x1 + x2) * 0.5 : x2;
      const my = o.labelAtMid ? (y1 + y2) * 0.5 : y2;
      const ox = o.labelDx != null ? o.labelDx * sc : Math.cos(ang) * 10 * sc;
      const oy = o.labelDy != null ? o.labelDy * sc : (Math.sin(ang) * 10 - 9) * sc;
      ctx.font = `800 ${Math.round(10.2 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = o.halo || 'rgba(15,23,42,0.88)'; ctx.lineWidth = 3 * sc;
      ctx.strokeText(o.label, mx + ox, my + oy);
      ctx.fillStyle = col;
      ctx.fillText(o.label, mx + ox, my + oy);
    }
    ctx.restore();
  }

  function drawPlot(ctx, box, seriesList, opts) {
    const o = opts || {};
    const sc = o.sc || 1;
    const th = o.theme || resolveTheme(null, {});
    const padL = (o.padL != null ? o.padL : 36) * sc;
    const padR = (o.padR != null ? o.padR : 10) * sc;
    const padT = (o.padT != null ? o.padT : 17) * sc;
    const padB = (o.padB != null ? o.padB : 20) * sc;
    const px0 = box.x + padL, py0 = box.y + padT;
    const pw = Math.max(20, box.w - padL - padR);
    const ph = Math.max(20, box.h - padT - padB);

    const xMin = o.xMin != null ? o.xMin : 0;
    const xMax = Math.max(xMin + 1e-6, o.xMax != null ? o.xMax : 10);
    let yMin = o.yMin != null ? o.yMin : -1;
    let yMax = o.yMax != null ? o.yMax : 1;
    if (yMax <= yMin + 1e-9) { yMin -= 1; yMax += 1; }
    const toPx = (xv, yv) => ({
      x: px0 + ((xv - xMin) / (xMax - xMin)) * pw,
      y: py0 + (1 - (yv - yMin) / (yMax - yMin)) * ph
    });

    ctx.save();
    if (o.bg || (th && th.isTv3)) {
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 7 * sc);
      ctx.fillStyle = o.bg || th.panelBg; ctx.fill();
      ctx.strokeStyle = th.border; ctx.lineWidth = 1 * sc; ctx.stroke();
    }

    ctx.strokeStyle = th.grid; ctx.lineWidth = 0.8 * sc;
    const nx = o.gridX || 4, ny = o.gridY || 4;
    for (let i = 0; i <= nx; i++) {
      const gx = px0 + (pw * i) / nx;
      ctx.beginPath(); ctx.moveTo(gx, py0); ctx.lineTo(gx, py0 + ph); ctx.stroke();
    }
    for (let j = 0; j <= ny; j++) {
      const gy = py0 + (ph * j) / ny;
      ctx.beginPath(); ctx.moveTo(px0, gy); ctx.lineTo(px0 + pw, gy); ctx.stroke();
    }

    ctx.strokeStyle = th.axis; ctx.lineWidth = 1.2 * sc;
    if (yMin <= 0 && yMax >= 0) {
      const zy = toPx(xMin, 0).y;
      ctx.beginPath(); ctx.moveTo(px0, zy); ctx.lineTo(px0 + pw, zy); ctx.stroke();
    }
    if (xMin <= 0 && xMax >= 0) {
      const zx = toPx(0, yMin).x;
      ctx.beginPath(); ctx.moveTo(zx, py0); ctx.lineTo(zx, py0 + ph); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px0, py0 + ph); ctx.stroke();
    }

    ctx.save();
    ctx.beginPath(); ctx.rect(px0 - 1, py0 - 1, pw + 2, ph + 2); ctx.clip();
    for (const sr of (seriesList || [])) {
      const pts = sr.points || [];
      if (pts.length < 2) continue;
      ctx.save();
      if (sr.fill) {
        ctx.fillStyle = sr.fill;
        ctx.beginPath();
        pts.forEach((pt, idx) => { const p = toPx(pt.x, pt.y); if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = sr.color || th.primary;
      ctx.lineWidth = (sr.lineWidth || 2.1) * sc;
      if (sr.dashed) ctx.setLineDash([5 * sc, 3.5 * sc]);
      ctx.beginPath();
      pts.forEach((pt, idx) => { const p = toPx(pt.x, pt.y); if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.stroke();
      ctx.restore();
    }
    if (o.cursorX != null && Number.isFinite(o.cursorX) && o.cursorX >= xMin && o.cursorX <= xMax) {
      const cx = toPx(o.cursorX, 0).x;
      ctx.strokeStyle = th.accent; ctx.lineWidth = 1.4 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(cx, py0); ctx.lineTo(cx, py0 + ph); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (Array.isArray(o.dots)) {
      for (const d of o.dots) {
        const p = toPx(d.x, d.y);
        ctx.fillStyle = d.color || th.accent;
        ctx.beginPath(); ctx.arc(p.x, p.y, (d.r || 4.2) * sc, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = th.halo; ctx.lineWidth = 1.2 * sc; ctx.stroke();
        if (d.label) {
          ctx.fillStyle = d.color || th.text;
          ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
          const nearLeft = p.x < px0 + 46 * sc;
          const nearRight = p.x > px0 + pw - 46 * sc;
          ctx.textAlign = nearLeft ? 'left' : (nearRight ? 'right' : 'center');
          ctx.textBaseline = p.y < py0 + 20 * sc ? 'top' : 'bottom';
          const lx = nearLeft ? Math.max(px0 + 4 * sc, p.x) : (nearRight ? Math.min(px0 + pw - 4 * sc, p.x) : p.x);
          const ly = p.y < py0 + 20 * sc ? (p.y + 6 * sc) : (p.y - 5 * sc);
          ctx.fillText(d.label, lx, ly);
        }
      }
    }
    ctx.restore();

    if (o.title) {
      ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9.4 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(o.title, box.x + 8 * sc, box.y + 3 * sc, box.w - 16 * sc);
    }
    ctx.fillStyle = th.muted; ctx.font = `600 ${Math.round(8.4 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const yd = o.yDigits != null ? o.yDigits : 1;
    ctx.fillText(Core.fmt(yMax, yd), px0 - 4 * sc, py0 + 3 * sc);
    ctx.fillText(Core.fmt(yMin, yd), px0 - 4 * sc, py0 + ph - 3 * sc);
    if (yMin < -1e-6 && yMax > 1e-6) ctx.fillText('0', px0 - 4 * sc, toPx(xMin, 0).y);
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(o.xLabel || '', box.x + box.w - 6 * sc, box.y + box.h - 2 * sc);
    if (o.showXBounds !== false) {
      ctx.textAlign = 'left'; ctx.fillText(Core.fmt(xMin, 1), px0, box.y + box.h - 2 * sc);
      ctx.textAlign = 'center'; ctx.fillText(Core.fmt((xMin + xMax) * 0.5, 1), px0 + pw * 0.5, box.y + box.h - 2 * sc);
    }
    ctx.restore();
    return { toPx, px0, py0, pw, ph, xMin, xMax, yMin, yMax };
  }

  function drawDragHandle(ctx, x, y, label, color, th, sc = 1) {
    ctx.save();
    ctx.fillStyle = color || th.accent;
    ctx.beginPath(); ctx.arc(x, y, 6 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = th.bg; ctx.lineWidth = 2 * sc; ctx.stroke();
    ctx.strokeStyle = color || th.accent; ctx.lineWidth = 1.2 * sc;
    ctx.beginPath(); ctx.arc(x, y, 9.2 * sc, 0, Math.PI * 2); ctx.stroke();
    if (label) {
      ctx.font = `800 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.strokeStyle = th.halo; ctx.lineWidth = 3 * sc;
      ctx.strokeText(label, x, y - 10 * sc);
      ctx.fillStyle = color || th.accent;
      ctx.fillText(label, x, y - 10 * sc);
    }
    ctx.restore();
  }

  /** Draw a bar magnet (N red / S blue) centered at (cx, cy) */
  function drawBarMagnet(ctx, cx, cy, w, h, flipNS = false, th, sc = 1) {
    ctx.save();
    const x0 = cx - w * 0.5, y0 = cy - h * 0.5;
    const colN = th && th.isTv3 ? '#FF9800' : '#EF4444';
    const colS = th && th.isTv3 ? '#334155' : '#2563EB';
    ctx.fillStyle = flipNS ? colS : colN;
    ctx.fillRect(x0, y0, w * 0.5, h);
    ctx.fillStyle = flipNS ? colN : colS;
    ctx.fillRect(cx, y0, w * 0.5, h);
    ctx.strokeStyle = th ? th.text : '#FFF'; ctx.lineWidth = 1.4 * sc;
    ctx.strokeRect(x0, y0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(Math.min(13, h * 0.55) * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(flipNS ? 'S' : 'N', cx - w * 0.25, cy);
    ctx.fillText(flipNS ? 'N' : 'S', cx + w * 0.25, cy);
    ctx.restore();
  }

  /** Draw a center-zero Galvanometer G dial (deflection in [-1, +1]) */
  function drawGalvanometer(ctx, cx, cy, r, normDefl, label, th, sc = 1) {
    ctx.save();
    ctx.fillStyle = th.panelBg;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.8 * sc; ctx.stroke();

    // Scale ticks (-5..0..+5)
    for (let i = -4; i <= 4; i++) {
      const ang = -Math.PI * 0.5 + (i / 4) * (Math.PI * 0.38);
      const rIn = r * (i === 0 ? 0.62 : 0.72), rOut = r * 0.88;
      ctx.strokeStyle = i === 0 ? th.accent : th.muted;
      ctx.lineWidth = (i === 0 ? 1.8 : 1.1) * sc;
      ctx.beginPath();
      ctx.moveTo(cx + rIn * Math.cos(ang), cy + rIn * Math.sin(ang));
      ctx.lineTo(cx + rOut * Math.cos(ang), cy + rOut * Math.sin(ang));
      ctx.stroke();
    }
    // Needle
    const d = Core.clamp(normDefl, -1, 1);
    const nAng = -Math.PI * 0.5 + d * (Math.PI * 0.38);
    ctx.strokeStyle = Math.abs(d) > 0.05 ? th.danger : th.primary;
    ctx.lineWidth = 2.2 * sc;
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.12);
    ctx.lineTo(cx + r * 0.78 * Math.cos(nAng), cy + r * 0.78 * Math.sin(nAng));
    ctx.stroke();
    ctx.fillStyle = th.accent;
    ctx.beginPath(); ctx.arc(cx, cy + r * 0.12, 3.2 * sc, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = th.text; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label || 'G', cx, cy + r * 0.55);
    ctx.restore();
  }

  /** Draw uniform magnetic field markers (⊗ into page or ⊙ out of page) across a rectangle */
  function drawBFieldGrid(ctx, x, y, w, h, dirInto, th, sc = 1, cols = 5, rows = 3) {
    ctx.save();
    ctx.strokeStyle = th.primary; ctx.fillStyle = th.primary;
    ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2 * sc;
    const r = 5.5 * sc;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const px = x + ((i + 0.5) / cols) * w;
        const py = y + ((j + 0.5) / rows) * h;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
        if (dirInto) {
          ctx.beginPath();
          ctx.moveTo(px - r * 0.58, py - r * 0.58); ctx.lineTo(px + r * 0.58, py + r * 0.58);
          ctx.moveTo(px + r * 0.58, py - r * 0.58); ctx.lineTo(px - r * 0.58, py + r * 0.58);
          ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(px, py, 2 * sc, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  return {
    resolveTheme, roundRectPath, drawFrame, drawReadout, drawVectorArrow,
    drawPlot, drawDragHandle, drawBarMagnet, drawGalvanometer, drawBFieldGrid
  };
});
