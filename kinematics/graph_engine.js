/**
 * NKPdf Kinematics Lab — Unified Kinematic Graph Engine
 * Reuses Chapter I's NKMeasCompCoordAxes (nice 1/2/5 ticks & grid!) for:
 *  - x-t, d-t, s-t, v-t, a-t synchronized curves + vertical time cursor + meeting dots
 *  - v-t multi-segment analyzer with AUTOMATIC zero-crossing split (signed area d vs unsigned area s)
 *  - a-t -> v-t -> x-t analytical integrator
 *  - Tangent & Secant slope visualization on x-t
 *  - Unified Braking Scenario solver (reaction time + deceleration + obstacle check)
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKKinematicsCore) || (typeof require === 'function' ? require('./core.js') : null),
    (root && root.NKMeasCompCoordAxes) || (typeof require === 'function' ? require('../measurement/components/coord_axes.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsGraph = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, CoordAxes) {
  'use strict';

  const EPS = 1e-9;

  /**
   * Analyze a piecewise-linear v-t polyline [{ t, v }, ...].
   * Automatically splits every segment crossing v = 0 so displacement d = ∫v dt and distance s = ∫|v| dt are EXACT!
   */
  function analyzeVTPolyline(rawKnots) {
    const knots = (Array.isArray(rawKnots) ? rawKnots : [])
      .map((k) => ({ t: Core.safeNum(k.t, 0), v: Core.safeNum(k.v, 0) }))
      .sort((a, b) => a.t - b.t);
    if (knots.length < 2) {
      return { knots, segments: [], zeroCrossings: [], totalDisplacement: 0, totalDistance: 0, totalTime: 0, avgSpeed: 0, avgVel: 0, posPolys: [], negPolys: [] };
    }
    const segments = [];
    const zeroCrossings = [];
    const posPolys = [];
    const negPolys = [];
    let totalD = 0, totalS = 0;

    for (let i = 0; i < knots.length - 1; i++) {
      const k0 = knots[i], k1 = knots[i + 1];
      const dt = k1.t - k0.t;
      if (dt < EPS) continue;
      const a = (k1.v - k0.v) / dt;
      const dSeg = 0.5 * (k0.v + k1.v) * dt;
      let sSeg = 0;

      if (k0.v * k1.v < -EPS) {
        // Crosses v = 0 inside (k0.t, k1.t) — SPLIT into 2 triangles!
        const tc = k0.t - (k0.v * dt) / (k1.v - k0.v);
        zeroCrossings.push(tc);
        const area1 = 0.5 * k0.v * (tc - k0.t);
        const area2 = 0.5 * k1.v * (k1.t - tc);
        sSeg = Math.abs(area1) + Math.abs(area2);
        const poly1 = [{ t: k0.t, v: 0 }, { t: k0.t, v: k0.v }, { t: tc, v: 0 }];
        const poly2 = [{ t: tc, v: 0 }, { t: k1.t, v: k1.v }, { t: k1.t, v: 0 }];
        if (k0.v > 0) { posPolys.push(poly1); negPolys.push(poly2); }
        else { negPolys.push(poly1); posPolys.push(poly2); }
      } else {
        sSeg = Math.abs(dSeg);
        const poly = [{ t: k0.t, v: 0 }, { t: k0.t, v: k0.v }, { t: k1.t, v: k1.v }, { t: k1.t, v: 0 }];
        if (k0.v + k1.v >= 0) posPolys.push(poly); else negPolys.push(poly);
      }

      totalD += dSeg;
      totalS += sSeg;
      segments.push({ t0: k0.t, t1: k1.t, v0: k0.v, v1: k1.v, dt, a, d: dSeg, s: sSeg });
    }

    const totalTime = knots[knots.length - 1].t - knots[0].t;
    return {
      knots,
      segments,
      zeroCrossings,
      totalDisplacement: totalD,
      totalDistance: totalS,
      totalTime,
      avgSpeed: totalTime > EPS ? totalS / totalTime : 0,
      avgVel: totalTime > EPS ? totalD / totalTime : 0,
      posPolys,
      negPolys
    };
  }

  /**
   * Integrate piecewise-constant a-t stages [{ t0, t1, a }] with initial (x0, v0) into exact v-t and x-t curves.
   */
  function integrateATtoVTX(atSegs, v0 = 0, x0 = 0) {
    const segs = Array.isArray(atSegs) ? atSegs : [];
    let curV = Core.safeNum(v0, 0);
    let curX = Core.safeNum(x0, 0);
    const vtKnots = [];
    const xtSamples = [];
    if (segs.length > 0) vtKnots.push({ t: segs[0].t0, v: curV });
    for (const sg of segs) {
      const dt = Math.max(0, sg.t1 - sg.t0);
      const a = Core.safeNum(sg.a, 0);
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const tau = (dt * i) / steps;
        xtSamples.push({ t: sg.t0 + tau, val: curX + curV * tau + 0.5 * a * tau * tau });
      }
      curX = curX + curV * dt + 0.5 * a * dt * dt;
      curV = curV + a * dt;
      vtKnots.push({ t: sg.t1, v: curV });
    }
    return { vtKnots, xtSamples, finalX: curX, finalV: curV };
  }

  /**
   * Exact analytical braking scenario solver (shared across KIN08 & KIN10).
   */
  function solveBrakingScenario(raw) {
    const v0 = Math.max(0, Core.safeNum(raw && raw.v0, 20));
    const tReaction = Math.max(0, Core.safeNum(raw && raw.tReaction, 0.5));
    const aMag = Math.max(0.1, Math.abs(Core.safeNum(raw && raw.aBrake, 4)));
    const obstacleDistM = Math.max(1, Core.safeNum(raw && raw.obstacleDistM, 70));
    const sReact = v0 * tReaction;
    const tBrake = v0 / aMag;
    const sBrake = (v0 * v0) / (2 * aMag);
    const sStop = sReact + sBrake;
    const tStop = tReaction + tBrake;

    let status = 'safe'; // 'safe' | 'impact_braking' | 'impact_reaction'
    let marginM = obstacleDistM - sStop;
    let impactSpeed = 0;
    let impactTime = null;

    if (sStop <= obstacleDistM + EPS) {
      status = 'safe';
      marginM = Math.max(0, obstacleDistM - sStop);
    } else if (obstacleDistM < sReact - EPS) {
      status = 'impact_reaction';
      marginM = obstacleDistM - sStop;
      impactSpeed = v0;
      impactTime = v0 > EPS ? obstacleDistM / v0 : 0;
    } else {
      status = 'impact_braking';
      marginM = obstacleDistM - sStop;
      const remD = Math.max(0, obstacleDistM - sReact);
      impactSpeed = Math.sqrt(Math.max(0, v0 * v0 - 2 * aMag * remD));
      impactTime = tReaction + (v0 - impactSpeed) / aMag;
    }

    return {
      v0, tReaction, aBrake: -aMag, obstacleDistM,
      sReact, tBrake, sBrake, sStop, tStop,
      safe: status === 'safe', status, marginM, impactSpeed, impactTime
    };
  }

  /**
   * Draw a crisp kinematic graph (x-t, d-t, s-t, v-t, a-t) reusing NKMeasCompCoordAxes!
   * seriesList: [{ label, color, dashed, points: [{ t, val }] }]
   */
  function drawKinematicGraph(ctx, box, seriesList, opts) {
    const o = opts || {};
    const sc = o.sc || 1;
    const th = o.theme || {};
    const isLight = Boolean(th.isLight);

    // Compute auto-fit bounds across all series with 12% vertical padding
    let xMin = o.tMin != null ? o.tMin : (o.xMin != null ? o.xMin : 0);
    let xMax = o.tMax != null ? o.tMax : (o.xMax != null ? o.xMax : 10);
    let yMin = o.yMin != null ? o.yMin : Infinity;
    let yMax = o.yMax != null ? o.yMax : -Infinity;

    for (const sr of (seriesList || [])) {
      for (const pt of (sr.points || [])) {
        if (o.tMax == null && o.xMax == null && pt.t > xMax) xMax = pt.t;
        if (o.yMin == null && pt.val < yMin) yMin = pt.val;
        if (o.yMax == null && pt.val > yMax) yMax = pt.val;
      }
    }
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) { yMin = 0; yMax = 10; }
    if (o.includeZeroY !== false) { yMin = Math.min(yMin, 0); yMax = Math.max(yMax, 0); }
    const spanY = Math.max(1, yMax - yMin);
    if (o.yMin == null) yMin = yMin < 0 ? yMin - spanY * 0.14 : Math.min(0, yMin);
    if (o.yMax == null) yMax = yMax + spanY * 0.14;
    if (xMax <= xMin + 1e-6) xMax = xMin + 1;

    const padL = (o.padL || 46) * sc;
    const padR = (o.padR || 20) * sc;
    const padT = (o.padT || 22) * sc;
    const padB = (o.padB || 28) * sc;

    const plotBox = {
      x: box.x + padL,
      y: box.y + padT,
      w: Math.max(60, box.w - padL - padR),
      h: Math.max(45, box.h - padT - padB)
    };
    const proj = CoordAxes.createPlotTransform(plotBox, { xMin, xMax, yMin, yMax });
    const vp = {
      ...proj,
      x: plotBox.x, y: plotBox.y, w: plotBox.w, h: plotBox.h,
      dataToPx: (dx, dy) => ({ x: proj.toPxX(dx), y: proj.toPxY(dy) }),
      pxToData: (px, py) => ({ x: proj.toDataX(px), y: proj.toDataY(py) })
    };

    ctx.save();
    // Subtle graph backdrop
    ctx.fillStyle = isLight ? 'rgba(248,250,252,0.88)' : 'rgba(15,23,42,0.55)';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = isLight ? 'rgba(148,163,184,0.65)' : 'rgba(148,163,184,0.32)';
    ctx.lineWidth = 1.1 * sc;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    // Axes & grid via Chapter I CoordAxes
    CoordAxes.drawAxes(ctx, proj, {
      sc,
      theme: { ...th, isDark: !isLight, secondary: th.muted || '#94A3B8', accent: th.disp || '#FACC15' },
      xLabel: o.xLabel || 't (s)',
      yLabel: o.yLabel || 'x (m)',
      showGrid: true
    });

    // Zero horizontal line highlight when yMin < 0 < yMax
    if (yMin < -1e-6 && yMax > 1e-6) {
      const y0Px = vp.dataToPx(xMin, 0).y;
      ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.55)' : 'rgba(248,250,252,0.55)';
      ctx.lineWidth = 1.4 * sc;
      ctx.beginPath(); ctx.moveTo(vp.x, y0Px); ctx.lineTo(vp.x + vp.w, y0Px); ctx.stroke();
    }

    // Optional shaded area polygons (posPolys / negPolys for v-t signed area!)
    const drawPolys = (polys, fillCol) => {
      if (!Array.isArray(polys)) return;
      ctx.fillStyle = fillCol;
      for (const poly of polys) {
        if (!poly || poly.length < 3) continue;
        ctx.beginPath();
        poly.forEach((pt, idx) => {
          const p = vp.dataToPx(pt.t, pt.v != null ? pt.v : pt.val);
          if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fill();
      }
    };
    drawPolys(o.posPolys, isLight ? 'rgba(22,163,74,0.24)' : 'rgba(34,197,94,0.28)');
    drawPolys(o.negPolys, isLight ? 'rgba(220,38,38,0.24)' : 'rgba(248,113,113,0.28)');

    // Optional single highlighted interval band [ta, tb]
    if (o.highlightInterval && o.highlightInterval.tb > o.highlightInterval.ta + 1e-6) {
      const pA = vp.dataToPx(o.highlightInterval.ta, yMax);
      const pB = vp.dataToPx(o.highlightInterval.tb, yMin);
      ctx.fillStyle = isLight ? 'rgba(245,158,11,0.18)' : 'rgba(250,204,21,0.18)';
      ctx.fillRect(pA.x, vp.y, pB.x - pA.x, vp.h);
    }

    // Draw series polylines (clipped strictly inside plot box so OLS lines never overflow!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(vp.x, vp.y, vp.w, vp.h);
    ctx.clip();
    for (const sr of (seriesList || [])) {
      const pts = sr.points || [];
      if (pts.length < 2) continue;
      ctx.strokeStyle = sr.color || '#38BDF8';
      ctx.lineWidth = (sr.lineWidth || 2.3) * sc;
      ctx.setLineDash(sr.dashed ? [5 * sc, 4 * sc] : []);
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const p = vp.dataToPx(pt.t, pt.val);
        if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // Optional markers (e.g., meeting intersections!)
    if (Array.isArray(o.markers)) {
      for (const mk of o.markers) {
        const p = vp.dataToPx(mk.t, mk.val);
        ctx.strokeStyle = mk.color || '#FACC15';
        ctx.lineWidth = 1.1 * sc;
        ctx.setLineDash([3 * sc, 3 * sc]);
        ctx.beginPath();
        ctx.moveTo(p.x, vp.y + vp.h); ctx.lineTo(p.x, p.y);
        ctx.moveTo(vp.x, p.y); ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.5 * sc, 0, Math.PI * 2);
        ctx.fillStyle = mk.color || '#FACC15'; ctx.fill();
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.2 * sc; ctx.stroke();
        if (mk.label) {
          ctx.fillStyle = mk.color || '#FACC15';
          ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
          ctx.fillText(mk.label, p.x + 6 * sc, p.y - 4 * sc);
        }
      }
    }

    // Vertical time cursor at current simTime
    if (typeof o.cursorT === 'number' && o.cursorT >= xMin && o.cursorT <= xMax) {
      const cx = vp.dataToPx(o.cursorT, yMin).x;
      ctx.strokeStyle = isLight ? '#DC2626' : '#FACC15';
      ctx.lineWidth = 1.4 * sc;
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath(); ctx.moveTo(cx, vp.y); ctx.lineTo(cx, vp.y + vp.h); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Optional legend in top-right corner
    if (o.showLegend !== false && Array.isArray(seriesList) && seriesList.length > 0) {
      let lx = box.x + box.w - 10 * sc;
      const ly = box.y + 12 * sc;
      ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (let i = seriesList.length - 1; i >= 0; i--) {
        const sr = seriesList[i];
        if (!sr.label) continue;
        ctx.fillStyle = sr.color || '#38BDF8';
        ctx.fillText(`● ${sr.label}`, lx, ly);
        lx -= (ctx.measureText(`● ${sr.label}`).width + 10 * sc);
      }
    }

    ctx.restore();
    return vp;
  }

  return {
    analyzeVTPolyline,
    integrateATtoVTX,
    solveBrakingScenario,
    drawKinematicGraph
  };
});
