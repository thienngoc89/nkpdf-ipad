/**
 * NKPdf Kinematics Lab — Shared Canvas Renderer Helpers
 * Adapts Chapter I NKMeasurementTheme (Auto dark/light + TV3) to Kinematics semantics,
 * draws crisp coordinate axes Ox, labeled vectors (reusing NKDynamicsRenderer when present),
 * outer frames, and non-overlapping coordinate callouts.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('./core.js') : null),
    (root && root.NKMeasurementTheme) || (typeof require === 'function' ? require('../measurement/theme.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../measurement/components/guide_lines.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsRenderer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, MeasTheme, Guide) {
  'use strict';

  function resolveKinTheme(obj, renderOpts) {
    const normOpts = renderOpts ? { ...renderOpts } : {};
    if (typeof normOpts.isDark !== 'boolean' && typeof normOpts.isDarkBoard === 'boolean') {
      normOpts.isDark = normOpts.isDarkBoard;
    }
    const base = MeasTheme ? MeasTheme.resolveTheme(obj, normOpts) : { isLight: false, isDark: true, primary: '#F8FAFC', accent: '#FACC15', secondary: '#38BDF8', muted: '#94A3B8', halo: 'rgba(0,0,0,0.85)' };
    const isLight = Boolean(base.isLight || base.isDark === false);
    const isTv3 = obj && (obj.colorScheme === 'tv3' || obj.colorScheme === 'tv_high_contrast');
    return {
      ...base,
      isLight,
      isTv3,
      primary: isTv3 ? '#FFFFFF' : (isLight ? '#0F172A' : '#F8FAFC'),
      muted: isTv3 ? '#CBD5E1' : (isLight ? '#475569' : '#94A3B8'),
      axis: isTv3 ? '#FFFFFF' : (isLight ? '#0F172A' : '#F8FAFC'),
      path: isTv3 ? '#FFFFFF' : (isLight ? '#1D4ED8' : '#38BDF8'),
      disp: isTv3 ? '#FFD54F' : (isLight ? '#D97706' : '#FACC15'),
      vel: isTv3 ? '#FFD54F' : (isLight ? '#0369A1' : '#FACC15'),
      acc: isTv3 ? '#FF9800' : (isLight ? '#DC2626' : '#FB923C'),
      actorA: isTv3 ? '#FFFFFF' : (isLight ? '#2563EB' : '#38BDF8'),
      actorB: isTv3 ? '#FFD54F' : (isLight ? '#EA580C' : '#FB923C'),
      actorC: isTv3 ? '#FF9800' : (isLight ? '#15803D' : '#A3E635'),
      cardFill: isTv3 ? '#121212' : (isLight ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.86)'),
      cardBorder: isTv3 ? '#FFFFFF' : (isLight ? '#334155' : '#94A3B8'),
      guide: isLight ? 'rgba(71,85,105,0.55)' : 'rgba(226,232,240,0.45)'
    };
  }

  function drawFrame(ctx, w, h, title, th, sc = 1, badgeRight = '') {
    // Mặc định vẽ trực tiếp lên nền bảng xanh / trang PDF (không đóng khung hộp nền tối che bảng)
    if (typeof window !== 'undefined' && window._nkCurrentObjShowCardFrame) {
      ctx.save();
      if (Guide && Guide.drawRoundedRect) Guide.drawRoundedRect(ctx, 6 * sc, 6 * sc, w - 12 * sc, h - 12 * sc, 12 * sc);
      else { ctx.beginPath(); ctx.rect(6 * sc, 6 * sc, w - 12 * sc, h - 12 * sc); }
      ctx.fillStyle = th.cardFill;
      ctx.fill();
      ctx.lineWidth = 1.6 * sc;
      ctx.strokeStyle = th.cardBorder;
      ctx.stroke();
      if (title) {
        ctx.fillStyle = th.disp;
        ctx.font = `800 ${Math.round(12 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(title, 18 * sc, 24 * sc, w - (badgeRight ? 130 : 36) * sc);
      }
      ctx.restore();
    }
    if (badgeRight && !(typeof window !== 'undefined' && window._nkCurrentObjHideDataBox)) {
      ctx.save();
      ctx.fillStyle = th.actorA;
      ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(badgeRight, w - 18 * sc, 24 * sc);
      ctx.restore();
    }
  }

  function drawVectorArrow(ctx, x1, y1, x2, y2, opts) {
    const o = opts || {};
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 3) return;
    const sc = o.sc || 1;
    const col = o.color || '#FACC15';
    const lw = (o.lineWidth || 2.5) * sc;
    const ang = Math.atan2(dy, dx);
    const head = Math.min(12 * sc, Math.max(6.5 * sc, len * 0.34));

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
    ctx.lineTo(x2 - head * Math.cos(ang - 0.44), y2 - head * Math.sin(ang - 0.44));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.44), y2 - head * Math.sin(ang + 0.44));
    ctx.closePath();
    ctx.fill();

    if (o.label) {
      const mx = o.labelAtMid ? (x1 + x2) * 0.5 : x2;
      const my = o.labelAtMid ? (y1 + y2) * 0.5 : y2;
      const ox = o.labelDx != null ? o.labelDx * sc : Math.cos(ang) * 10 * sc;
      const oy = o.labelDy != null ? o.labelDy * sc : (Math.sin(ang) * 10 - 9) * sc;
      ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = o.halo || 'rgba(15,23,42,0.85)';
      ctx.lineWidth = 3 * sc;
      ctx.strokeText(o.label, mx + ox, my + oy);
      ctx.fillStyle = col;
      ctx.fillText(o.label, mx + ox, my + oy);
    }
    ctx.restore();
  }

  /** Draw a horizontal coordinate axis Ox with nice ticks, origin O, and positive direction arrow */
  function drawAxis1D(ctx, xStart, xEnd, yAxis, xMinVal, xMaxVal, opts) {
    const o = opts || {};
    const sc = o.sc || 1;
    const th = o.theme || {};
    const axisSign = o.axisSign === -1 ? -1 : 1;
    const span = Math.max(1e-6, xMaxVal - xMinVal);
    const valToPx = (val) => {
      const u = (val - xMinVal) / span;
      return axisSign === 1
        ? xStart + u * (xEnd - xStart)
        : xEnd - u * (xEnd - xStart);
    };

    ctx.save();
    // Main shaft
    ctx.strokeStyle = th.axis || '#F8FAFC';
    ctx.fillStyle = th.axis || '#F8FAFC';
    ctx.lineWidth = 2 * sc;
    ctx.beginPath(); ctx.moveTo(xStart, yAxis); ctx.lineTo(xEnd, yAxis); ctx.stroke();

    // Positive direction arrowhead
    const tipX = axisSign === 1 ? xEnd + 8 * sc : xStart - 8 * sc;
    const dir = axisSign;
    ctx.beginPath();
    ctx.moveTo(tipX, yAxis);
    ctx.lineTo(tipX - dir * 9 * sc, yAxis - 4.5 * sc);
    ctx.lineTo(tipX - dir * 9 * sc, yAxis + 4.5 * sc);
    ctx.closePath(); ctx.fill();

    ctx.font = `800 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = dir === 1 ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(o.axisLabel || `x (${o.unit || 'm'})`, tipX + dir * 4 * sc, yAxis);

    // Nice tick spacing
    const rawStep = span / 6;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    const step = (norm <= 1.5 ? 1 : (norm <= 3.5 ? 2 : (norm <= 7.5 ? 5 : 10))) * mag;
    const firstTick = Math.ceil(xMinVal / step - 1e-9) * step;

    ctx.font = `600 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let v = firstTick; v <= xMaxVal + 1e-9; v += step) {
      const px = valToPx(v);
      const isZero = Math.abs(v) < 1e-9;
      ctx.strokeStyle = isZero ? (th.disp || '#FACC15') : (th.muted || '#94A3B8');
      ctx.lineWidth = (isZero ? 2.2 : 1.2) * sc;
      ctx.beginPath();
      ctx.moveTo(px, yAxis - (isZero ? 6 : 4) * sc);
      ctx.lineTo(px, yAxis + (isZero ? 6 : 4) * sc);
      ctx.stroke();
      ctx.fillStyle = isZero ? (th.disp || '#FACC15') : (th.muted || '#94A3B8');
      ctx.fillText(isZero ? 'O (0)' : Core.fmt(v, 1), px, yAxis + 7 * sc);
    }

    ctx.restore();
    return { valToPx, pxToVal: (px) => {
      const u = axisSign === 1 ? (px - xStart) / Math.max(1, xEnd - xStart) : (xEnd - px) / Math.max(1, xEnd - xStart);
      return xMinVal + u * span;
    }};
  }

  function drawReadout(ctx, x, y, w, lines, th, sc = 1) {
    if (typeof window !== 'undefined' && window._nkCurrentObjHideDataBox) return;
    if (Guide && Guide.drawReadoutCard) {
      Guide.drawReadoutCard(ctx, x, y, w, lines, { sc, theme: th });
    }
  }

  return { resolveKinTheme, drawFrame, drawVectorArrow, drawAxis1D, drawReadout };
});
