/**
 * NKPdf Kinematics Component — Pure Vector Lab Apparatus (Shared by KIN03, KIN11, KIN12)
 * Faucet & Water Droplets, Multi-Floor Windows, Photogates, Light Flag, Ticker Tape & Electromagnet Stand.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinCompApparatus = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function drawFaucet(ctx, x, y, sc = 1, theme) {
    const th = theme || {};
    ctx.save();
    ctx.fillStyle = th.isLight ? '#475569' : '#94A3B8';
    ctx.strokeStyle = th.primary || '#F8FAFC';
    ctx.lineWidth = 1.4 * sc;
    ctx.fillRect(x - 28 * sc, y - 14 * sc, 32 * sc, 9 * sc);
    ctx.strokeRect(x - 28 * sc, y - 14 * sc, 32 * sc, 9 * sc);
    // Nozzle spout downward
    ctx.fillRect(x - 4 * sc, y - 10 * sc, 8 * sc, 12 * sc);
    ctx.strokeRect(x - 4 * sc, y - 10 * sc, 8 * sc, 12 * sc);
    // Valve handle
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(x - 20 * sc, y - 21 * sc, 16 * sc, 4 * sc);
    ctx.restore();
  }

  function drawDroplet(ctx, cx, cy, r, label, sc = 1, side = 1, theme) {
    const th = theme || {};
    ctx.save();
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2 * sc;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.55);
    ctx.quadraticCurveTo(cx + r * 1.15, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 1.15, cy, cx, cy - r * 1.55);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (label) {
      ctx.fillStyle = th.primary || '#F8FAFC';
      ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = side >= 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx + side * (r + 6 * sc), cy);
    }
    ctx.restore();
  }

  function drawPhotogate(ctx, cx, yTrack, sc = 1, active = false, label = '') {
    ctx.save();
    const gw = 16 * sc, gh = 34 * sc;
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = active ? '#22C55E' : '#94A3B8';
    ctx.lineWidth = 1.8 * sc;
    ctx.fillRect(cx - gw * 0.5, yTrack - gh, gw, gh);
    ctx.strokeRect(cx - gw * 0.5, yTrack - gh, gw, gh);
    // IR beam indicator dot
    ctx.fillStyle = active ? '#22C55E' : '#EF4444';
    ctx.beginPath(); ctx.arc(cx, yTrack - gh + 8 * sc, 3.2 * sc, 0, Math.PI * 2); ctx.fill();
    if (label) {
      ctx.fillStyle = '#FACC15';
      ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(label, cx, yTrack - gh - 4 * sc);
    }
    ctx.restore();
  }

  function drawElectromagnet(ctx, cx, y, energized = true, sc = 1) {
    ctx.save();
    ctx.fillStyle = energized ? '#1D4ED8' : '#475569';
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4 * sc;
    ctx.fillRect(cx - 16 * sc, y - 20 * sc, 32 * sc, 20 * sc);
    ctx.strokeRect(cx - 16 * sc, y - 20 * sc, 32 * sc, 20 * sc);
    ctx.fillStyle = energized ? '#FACC15' : '#94A3B8';
    ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('NCĐ', cx, y - 10 * sc);
    ctx.restore();
  }

  function drawWindowFrame(ctx, x, yTop, w, h, label, sc = 1, theme) {
    const th = theme || {};
    ctx.save();
    ctx.fillStyle = th.isLight ? 'rgba(186,230,253,0.55)' : 'rgba(56,189,248,0.22)';
    ctx.fillRect(x, yTop, w, h);
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2 * sc;
    ctx.strokeRect(x, yTop, w, h);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, yTop); ctx.lineTo(x + w * 0.5, yTop + h);
    ctx.moveTo(x, yTop + h * 0.5); ctx.lineTo(x + w, yTop + h * 0.5);
    ctx.stroke();
    if (label) {
      ctx.fillStyle = th.primary || '#F8FAFC';
      ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x + w + 8 * sc, yTop + h * 0.5);
    }
    ctx.restore();
  }

  return { drawFaucet, drawDroplet, drawPhotogate, drawElectromagnet, drawWindowFrame };
});
