/**
 * NKPdf Kinematics Component — Pure Canvas 2D Vector Vehicles & Props (Sharp at 300% / TV 4K)
 * Cars (wheels rotate proportionally to traveled distance s!), Boats (oriented along v_boat/water),
 * Persons, Spheres, Obstacle Walls, and Compass Rose.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinCompVehicle = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** Crisp vector car sitting with wheels touching y = groundY, centered at x = cx */
  function drawCar(ctx, cx, groundY, opts) {
    const o = opts || {};
    const sc = o.sc || 1;
    const facing = o.facing === -1 ? -1 : 1;
    const w = (o.w || 46) * sc;
    const h = (o.h || 20) * sc;
    const wheelR = (o.wheelR || 5.2) * sc;
    const fill = o.fill || '#38BDF8';
    const stroke = o.stroke || '#FFFFFF';
    const wheelRot = (o.distM || 0) * 1.8;

    ctx.save();
    ctx.translate(cx, groundY);
    ctx.scale(facing, 1);

    // Lower body
    const bodyY = -wheelR - h * 0.56;
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4 * sc;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-w * 0.5, bodyY, w, h * 0.56, 4 * sc) : ctx.rect(-w * 0.5, bodyY, w, h * 0.56);
    ctx.fill(); ctx.stroke();

    // Cabin roof
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, bodyY);
    ctx.lineTo(-w * 0.16, bodyY - h * 0.44);
    ctx.lineTo(w * 0.18, bodyY - h * 0.44);
    ctx.lineTo(w * 0.34, bodyY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Windshield highlight
    ctx.fillStyle = 'rgba(226,232,240,0.75)';
    ctx.beginPath();
    ctx.moveTo(w * 0.04, bodyY - 2 * sc);
    ctx.lineTo(w * 0.04, bodyY - h * 0.36);
    ctx.lineTo(w * 0.16, bodyY - h * 0.36);
    ctx.lineTo(w * 0.28, bodyY - 2 * sc);
    ctx.closePath();
    ctx.fill();

    // Headlight
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(w * 0.44, bodyY + 2 * sc, 3 * sc, 4 * sc);

    // Two rotating wheels
    [-w * 0.28, w * 0.28].forEach((wx) => {
      const wy = -wheelR;
      ctx.beginPath(); ctx.arc(wx, wy, wheelR, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A'; ctx.fill();
      ctx.lineWidth = 1.4 * sc; ctx.strokeStyle = '#CBD5E1'; ctx.stroke();
      ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 1 * sc;
      for (let k = 0; k < 2; k++) {
        const a = wheelRot + k * Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(wx - Math.cos(a) * wheelR * 0.7, wy - Math.sin(a) * wheelR * 0.7);
        ctx.lineTo(wx + Math.cos(a) * wheelR * 0.7, wy + Math.sin(a) * wheelR * 0.7);
        ctx.stroke();
      }
    });

    ctx.restore();

    // Upright badge label (never flipped!)
    if (o.badge) {
      ctx.save();
      ctx.fillStyle = '#0F172A';
      ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(o.badge, cx, groundY - wheelR - h * 0.28);
      ctx.restore();
    }
  }

  /** Crisp top-down vector boat pointed strictly along headingRad (0 = right +x, -pi/2 = up -y canvas) */
  function drawBoat(ctx, cx, cy, headingRad, opts) {
    const o = opts || {};
    const sc = o.sc || 1;
    const len = (o.len || 38) * sc;
    const wid = (o.wid || 16) * sc;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(headingRad);

    // Hull (pointed bow at +len/2, flat stern at -len/2)
    ctx.beginPath();
    ctx.moveTo(len * 0.56, 0);
    ctx.quadraticCurveTo(len * 0.22, wid * 0.55, -len * 0.44, wid * 0.44);
    ctx.lineTo(-len * 0.48, -wid * 0.44);
    ctx.quadraticCurveTo(len * 0.22, -wid * 0.55, len * 0.56, 0);
    ctx.closePath();
    ctx.fillStyle = o.fill || '#F59E0B';
    ctx.fill();
    ctx.lineWidth = 1.6 * sc;
    ctx.strokeStyle = o.stroke || '#FFFFFF';
    ctx.stroke();

    // Inner deck bench + bow indicator dot
    ctx.strokeStyle = 'rgba(15,23,42,0.55)'; ctx.lineWidth = 1.2 * sc;
    ctx.beginPath(); ctx.moveTo(-len * 0.14, -wid * 0.32); ctx.lineTo(-len * 0.14, wid * 0.32); ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath(); ctx.arc(len * 0.34, 0, 2.4 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /** Crisp vector walking person */
  function drawPerson(ctx, cx, groundY, opts) {
    const o = opts || {};
    const sc = o.sc || 1;
    const col = o.color || '#FACC15';
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.2 * sc; ctx.lineCap = 'round';
    const headY = groundY - 26 * sc;
    ctx.beginPath(); ctx.arc(cx, headY, 4.2 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, headY + 4 * sc); ctx.lineTo(cx, groundY - 10 * sc);
    ctx.moveTo(cx - 6 * sc, headY + 11 * sc); ctx.lineTo(cx + 6 * sc, headY + 11 * sc);
    ctx.moveTo(cx, groundY - 10 * sc); ctx.lineTo(cx - 5 * sc, groundY);
    ctx.moveTo(cx, groundY - 10 * sc); ctx.lineTo(cx + 5 * sc, groundY);
    ctx.stroke();
    ctx.restore();
  }

  /** Crisp compass rose (N-E-S-W) for KIN01 & KIN05 */
  function drawCompassRose(ctx, cx, cy, r, theme, sc = 1) {
    const th = theme || {};
    ctx.save();
    ctx.strokeStyle = th.muted || '#94A3B8'; ctx.lineWidth = 1.2 * sc;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
    ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
    ctx.stroke();
    // North red triangle
    ctx.fillStyle = '#EF4444';
    ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.95); ctx.lineTo(cx - 4 * sc, cy); ctx.lineTo(cx + 4 * sc, cy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = th.primary || '#F8FAFC';
    ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('B (N)', cx, cy - r - 9 * sc);
    ctx.fillText('N (S)', cx, cy + r + 9 * sc);
    ctx.fillText('Đ', cx + r + 9 * sc, cy);
    ctx.fillText('T', cx - r - 9 * sc, cy);
    ctx.restore();
  }

  /** Hazard obstacle block for braking problems */
  function drawObstacleWall(ctx, x, groundY, w, h, sc = 1) {
    ctx.save();
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(x, groundY - h, w, h);
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 2 * sc;
    for (let y = groundY - h + 6 * sc; y < groundY; y += 10 * sc) {
      ctx.beginPath(); ctx.moveTo(x + 2 * sc, y); ctx.lineTo(x + w - 2 * sc, y - 5 * sc); ctx.stroke();
    }
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4 * sc;
    ctx.strokeRect(x, groundY - h, w, h);
    ctx.restore();
  }

  return { drawCar, drawBoat, drawPerson, drawCompassRose, drawObstacleWall };
});
