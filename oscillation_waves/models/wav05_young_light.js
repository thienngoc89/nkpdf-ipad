/**
 * WAV05 — Giao thoa ánh sáng khe Y-âng (1 màu · 2 màu · 3 màu · AS trắng) (VL11 Bài 12 & 14)
 * - Dynamic Young schematic: changing `a` visibly moves slits S1, S2; changing `D` visibly moves screen E.
 * - Exercise Mode (`exerciseMode`): clean chalkboard fringe axis (bright/dark ticks) for 1, 2, 3 colors & white.
 * - Dark fringe toggle (`showDarkFringes`), draggable region MN (`x1Mm`, `x2Mm`) with 2 endpoints + center move.
 * - Dual mode: zoom to 2 consecutive coincidence fringes (`zoomCoincide`) & integer ratio p/q (`λ₁/λ₂ = p/q`).
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKOscWaveCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKWaveFieldSolver) || (typeof require === 'function' ? require('../wave_solver.js') : null),
    (root && root.NKOscWaveRenderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKOscWaveSerialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) {
    root.NKOscWaveModels = root.NKOscWaveModels || {};
    root.NKOscWaveModels[model.id] = model;
    root.NKOscWaveModels[model.shapeId] = model;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Solver, Rend, Ser) {
  'use strict';

  const ID = 'wav05_young_light';
  const SHAPE_ID = 'vl11_wav_05_young_light';

  function computeReducedRatio(l1, l2) {
    const g = Core.gcd(Math.round(l1), Math.round(l2)) || 1;
    return { p: Math.round(l1 / g), q: Math.round(l2 / g) };
  }

  function applyRatioToWavelengths(pVal, qVal, currentL1) {
    const p = Math.max(1, Math.min(15, Math.round(pVal || 4)));
    const q = Math.max(1, Math.min(15, Math.round(qVal || 3)));
    const g = Core.gcd(p, q) || 1;
    const pr = p / g, qr = q / g;
    // Try keeping currentL1 if l2 = currentL1 * qr / pr stays in [380, 760]
    let l1 = Math.round(currentL1 || 600);
    let l2 = Math.round((l1 * qr) / pr);
    if (l2 >= 380 && l2 <= 760 && Math.round((l1 * qr) / pr) === (l1 * qr) / pr) {
      return { l1, l2 };
    }
    // Otherwise pick a clean integer multiplier m so both m*pr and m*qr lie in [380, 760]
    const mMin = Math.ceil(Math.max(380 / pr, 380 / qr));
    const mMax = Math.floor(Math.min(760 / pr, 760 / qr));
    if (mMin <= mMax) {
      // Pick multiplier closest to currentL1 / pr
      const idealM = Math.round((currentL1 || 560) / pr);
      const m = Math.max(mMin, Math.min(mMax, idealM));
      return { l1: m * pr, l2: m * qr };
    }
    // Fallback clamp if ratio is extreme
    l1 = Math.round(Core.clamp(currentL1 || 600, 380, 760));
    l2 = Math.round(Core.clamp((l1 * qr) / pr, 380, 760));
    return { l1, l2 };
  }

  function validateParams(raw) {
    const p = {
      lightMode: 'mono',      // 'mono' | 'dual' | 'triple' | 'white'
      exerciseMode: false,    // false = Thí nghiệm, true = Bài tập
      showDarkFringes: true,  // toggle ẩn/hiện vân tối
      showRegionMN: true,     // vùng bề rộng MN kéo thả 2 đầu mút
      zoomCoincide: false,    // dual mode: phóng to vùng 2 vân trùng liên tiếp
      aMm: 1.0,               // mm
      DM: 2.0,                // m
      lambda1Nm: 600,         // nm
      lambda2Nm: 450,         // nm
      lambda3Nm: 500,         // nm (triple mode)
      ratioP: 4,              // λ₁ / λ₂ = p / q
      ratioQ: 3,
      xMm: 2.4,               // mm (probe coordinate x_M)
      x1Mm: -2.0,             // mm (region M endpoint)
      x2Mm: 3.0,              // mm (region N endpoint)
      fieldLMm: 12.0,         // mm
      ...(raw || {})
    };
    if (!['mono', 'dual', 'triple', 'white'].includes(p.lightMode)) p.lightMode = 'mono';
    p.exerciseMode = !!p.exerciseMode;
    p.showDarkFringes = p.showDarkFringes !== false;
    p.showRegionMN = p.showRegionMN !== false;
    p.zoomCoincide = !!p.zoomCoincide && p.lightMode === 'dual';
    p.aMm = Core.clamp(p.aMm, 0.3, 3.0);
    p.DM = Core.clamp(p.DM, 0.5, 4.0);
    p.lambda1Nm = Math.round(Core.clamp(p.lambda1Nm, 380, 760));
    p.lambda2Nm = Math.round(Core.clamp(p.lambda2Nm, 380, 760));
    p.lambda3Nm = Math.round(Core.clamp(p.lambda3Nm, 380, 760));
    const r = computeReducedRatio(p.lambda1Nm, p.lambda2Nm);
    p.ratioP = r.p;
    p.ratioQ = r.q;
    p.fieldLMm = Core.clamp(p.fieldLMm, 6, 24);
    p.xMm = Core.clamp(p.xMm, -p.fieldLMm * 0.5, p.fieldLMm * 0.5);
    p.x1Mm = Number(Core.clamp(p.x1Mm, -p.fieldLMm * 0.5, p.fieldLMm * 0.5).toFixed(2));
    p.x2Mm = Number(Core.clamp(p.x2Mm, -p.fieldLMm * 0.5, p.fieldLMm * 0.5).toFixed(2));
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 740, h = 440;
    return {
      type: 'osc_wave_lab', isOscWaveLab: true,
      modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 2,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5,
      w, h, minW: 500, minH: 340, angle: 0, allowRotate: false,
      teachMode: 'explain', colorScheme: 'auto', isRunning: false, loopTime: true,
      time: 0, tMax: 4.0, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, {
      lightMode: obj.params ? obj.params.lightMode : 'mono',
      exerciseMode: obj.params ? obj.params.exerciseMode : false
    }, true);
    Core.resetTime(obj);
  }

  function step(obj, dt) {
    return Core.stepOscTime(obj, dt);
  }

  function drawDoubleArrow(ctx, x1, y1, x2, y2, color, sc) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.1 * sc;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const sz = 4.2 * sc;
    const head = (px, py, a) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - sz * Math.cos(a - 0.45), py - sz * Math.sin(a - 0.45));
      ctx.lineTo(px - sz * Math.cos(a + 0.45), py - sz * Math.sin(a + 0.45));
      ctx.closePath();
      ctx.fill();
    };
    head(x2, y2, ang);
    head(x1, y1, ang + Math.PI);
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 740, h = obj.h || 440;
    const sc = Math.min(w / 740, h / 440);
    const layers = obj.layers || {};

    const titleMap = {
      mono: p.exerciseMode ? '📝 Giao thoa Y-âng 1 màu — Chế độ Bài tập (i = λD/a)' : '💡 WAV05 — Giao thoa ánh sáng Y-âng (Đơn sắc: i = λD/a)',
      dual: p.exerciseMode ? '📝 Giao thoa Y-âng 2 màu — Chế độ Bài tập (Vân trùng)' : '💡 WAV05 — Giao thoa 2 ánh sáng đơn sắc (Vân sáng trùng nhau)',
      triple: p.exerciseMode ? '📝 Giao thoa Y-âng 3 màu — Chế độ Bài tập (Trùng 2 & 3)' : '✨ WAV05 — Giao thoa 3 ánh sáng đơn sắc',
      white: p.exerciseMode ? '📝 Giao thoa AS trắng — Chế độ Bài tập (Quang phổ)' : '🌈 WAV05 — Giao thoa ánh sáng trắng (380–760 nm)'
    };
    Rend.drawFrame(ctx, w, h, titleMap[p.lightMode], th, sc, `a = ${Core.fmtVi(p.aMm, 2)} mm · D = ${Core.fmtVi(p.DM, 2)} m`);

    // 1. Left: Dynamic Young double-slit schematic (a moves S1/S2, D moves screen E)
    const sch = { x: 16 * sc, y: 44 * sc, w: 204 * sc, h: h - 122 * sc };
    ctx.save();
    Rend.roundRectPath(ctx, sch.x, sch.y, sch.w, sch.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.1 * sc; ctx.stroke();

    const midY = sch.y + sch.h * 0.48;
    const srcX = sch.x + 20 * sc;
    const slitX = sch.x + 62 * sc;
    // D moves screen E dynamically between D=0.5m and D=4.0m
    const dFrac = (p.DM - 0.5) / 3.5;
    const minScrX = slitX + 36 * sc;
    const maxScrX = sch.x + sch.w - 18 * sc;
    const scrLineX = minScrX + dFrac * (maxScrX - minScrX);
    // a moves slits S1, S2 dynamically between a=0.3mm and a=3.0mm
    const aFrac = (p.aMm - 0.3) / 2.7;
    const slitGap = (9 + aFrac * 34) * sc;

    // Central optical axis (dashed)
    ctx.strokeStyle = th.muted; ctx.lineWidth = 0.9 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
    ctx.beginPath(); ctx.moveTo(srcX, midY); ctx.lineTo(scrLineX, midY); ctx.stroke();
    ctx.setLineDash([]);

    // Source S
    const rayCol = p.lightMode === 'white' ? th.accent : Core.wavelengthToRgb(p.lambda1Nm).css;
    ctx.fillStyle = p.lightMode === 'white' ? '#FFFFFF' : rayCol;
    ctx.beginPath(); ctx.arc(srcX, midY, 5 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('S', srcX, midY + 14 * sc);

    // Double-slit barrier with dynamic S1, S2 openings
    ctx.strokeStyle = th.axis; ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    ctx.moveTo(slitX, sch.y + 16 * sc); ctx.lineTo(slitX, midY - slitGap - 3.5 * sc);
    ctx.moveTo(slitX, midY - slitGap + 3.5 * sc); ctx.lineTo(slitX, midY + slitGap - 3.5 * sc);
    ctx.moveTo(slitX, midY + slitGap + 3.5 * sc); ctx.lineTo(slitX, sch.y + sch.h - 26 * sc);
    ctx.stroke();

    // Screen E line (moves with D)
    ctx.strokeStyle = th.accent; ctx.lineWidth = 2.4 * sc;
    ctx.beginPath(); ctx.moveTo(scrLineX, sch.y + 16 * sc); ctx.lineTo(scrLineX, sch.y + sch.h - 26 * sc); ctx.stroke();

    // Rays S -> S1, S2 -> M on screen
    const mFrac = Core.clamp(p.xMm / (p.fieldLMm * 0.5), -0.82, 0.82);
    const mY = midY - mFrac * (sch.h * 0.33);
    ctx.strokeStyle = rayCol; ctx.lineWidth = 1.25 * sc;
    ctx.beginPath();
    ctx.moveTo(srcX, midY); ctx.lineTo(slitX, midY - slitGap); ctx.lineTo(scrLineX, mY);
    ctx.moveTo(srcX, midY); ctx.lineTo(slitX, midY + slitGap); ctx.lineTo(scrLineX, mY);
    ctx.stroke();

    // Dimension arrows for `a` and `D`
    drawDoubleArrow(ctx, slitX - 11 * sc, midY - slitGap, slitX - 11 * sc, midY + slitGap, '#38BDF8', sc);
    ctx.fillStyle = '#38BDF8'; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'right'; ctx.fillText(`a=${Core.fmtVi(p.aMm, 2)}`, slitX - 14 * sc, midY + 3 * sc);

    const dArrowY = sch.y + sch.h - 18 * sc;
    drawDoubleArrow(ctx, slitX, dArrowY, scrLineX, dArrowY, '#FACC15', sc);
    ctx.fillStyle = '#FACC15'; ctx.textAlign = 'center';
    ctx.fillText(`D = ${Core.fmtVi(p.DM, 2)} m`, (slitX + scrLineX) * 0.5, dArrowY + 11 * sc);

    // Labels S1, S2, O, M
    ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('S₁', slitX + 4 * sc, midY - slitGap - 2 * sc);
    ctx.fillText('S₂', slitX + 4 * sc, midY + slitGap + 8 * sc);
    ctx.fillText('O', scrLineX + 4 * sc, midY + 3 * sc);
    ctx.fillStyle = th.accent; ctx.fillText('M', scrLineX + 4 * sc, mY + 3 * sc);
    ctx.restore();

    // 2. Right side: Observation Screen (Lab optical strip OR Exercise simplified axis)
    const rx = sch.x + sch.w + 14 * sc;
    const rw = w - rx - 16 * sc;
    const stripY = 46 * sc;
    const showGraph = !p.exerciseMode && layers.showGraph !== false;
    const stripH = p.exerciseMode
      ? Math.max(150 * sc, h - stripY - 78 * sc)
      : (p.lightMode === 'white' ? 132 * sc : 114 * sc);

    // Determine visible x-range [xViewMin, xViewMax]
    let xViewMin = -p.fieldLMm * 0.5;
    let xViewMax = p.fieldLMm * 0.5;
    let dualState = null;
    if (p.lightMode === 'dual') {
      dualState = Solver.evalYoungDual(p.lambda1Nm, p.lambda2Nm, p.aMm, p.DM);
      if (p.zoomCoincide && dualState.iCoincide > 0) {
        const span = dualState.iCoincide;
        xViewMin = -0.10 * span;
        xViewMax = 1.10 * span;
      }
    }
    const viewSpan = Math.max(1e-6, xViewMax - xViewMin);
    const xToPx = (xm) => rx + ((xm - xViewMin) / viewSpan) * rw;

    ctx.save();
    Rend.roundRectPath(ctx, rx, stripY, rw, stripH, 8 * sc);
    ctx.fillStyle = p.exerciseMode ? th.panelBg : '#05070B';
    ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.4 * sc; ctx.stroke();

    ctx.save();
    Rend.roundRectPath(ctx, rx + 1, stripY + 1, rw - 2, stripH - 2, 7 * sc);
    ctx.clip();

    if (!p.exerciseMode) {
      // === LAB MODE: Realistic Optical Fringe Pattern ===
      const cols = Math.min(300, Math.max(140, Math.round(rw)));
      const colW = rw / cols;
      if (p.lightMode === 'mono') {
        const st = Solver.evalYoungMono(p.lambda1Nm, p.aMm, p.DM, p.xMm, p.fieldLMm);
        const rgb = Core.wavelengthToRgb(p.lambda1Nm);
        for (let i = 0; i < cols; i++) {
          const xm = xViewMin + ((i + 0.5) / cols) * viewSpan;
          const I = Math.pow(Math.cos(Math.PI * xm / st.iMm), 2);
          ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${I.toFixed(3)})`;
          ctx.fillRect(rx + i * colW, stripY, colW + 0.8, stripH);
        }
        // Bright fringe orders
        ctx.fillStyle = '#FFFFFF'; ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        const kLo = Math.ceil(xViewMin / st.iMm), kHi = Math.floor(xViewMax / st.iMm);
        for (let k = kLo; k <= kHi; k++) {
          if (kHi - kLo <= 16 || k % 2 === 0) ctx.fillText(`${k}`, xToPx(k * st.iMm), stripY + stripH - 3 * sc);
        }
        // Optional dark fringe markers
        if (p.showDarkFringes) {
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
          const dLo = Math.ceil(xViewMin / st.iMm - 0.5), dHi = Math.floor(xViewMax / st.iMm - 0.5);
          for (let k = dLo; k <= dHi; k++) {
            const px = xToPx((k + 0.5) * st.iMm);
            ctx.beginPath(); ctx.moveTo(px, stripY + stripH - 18 * sc); ctx.lineTo(px, stripY + stripH); ctx.stroke();
          }
          ctx.setLineDash([]);
        }
      } else if (p.lightMode === 'dual') {
        const st = dualState;
        const rgb1 = Core.wavelengthToRgb(p.lambda1Nm);
        const rgb2 = Core.wavelengthToRgb(p.lambda2Nm);
        for (let i = 0; i < cols; i++) {
          const xm = xViewMin + ((i + 0.5) / cols) * viewSpan;
          const I1 = Math.pow(Math.cos(Math.PI * xm / st.i1), 2);
          const I2 = Math.pow(Math.cos(Math.PI * xm / st.i2), 2);
          const R = Math.min(255, Math.round(rgb1.r * I1 + rgb2.r * I2));
          const G = Math.min(255, Math.round(rgb1.g * I1 + rgb2.g * I2));
          const B = Math.min(255, Math.round(rgb1.b * I1 + rgb2.b * I2));
          ctx.fillStyle = `rgb(${R},${G},${B})`;
          ctx.fillRect(rx + i * colW, stripY, colW + 0.8, stripH);
        }
        // Coincidence markers
        const mLo = Math.ceil(xViewMin / st.iCoincide - 1e-6), mHi = Math.floor(xViewMax / st.iCoincide + 1e-6);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
        for (let m = mLo; m <= mHi; m++) {
          const px = xToPx(m * st.iCoincide);
          ctx.beginPath(); ctx.moveTo(px, stripY); ctx.lineTo(px, stripY + stripH); ctx.stroke();
          ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          ctx.fillText(m === 0 ? 'O (Trùng)' : `Trùng ${m}`, px, stripY + 3 * sc);
        }
        ctx.setLineDash([]);
        // When zoomed between 2 coincidence fringes, number monochromatic fringes clearly!
        if (p.zoomCoincide) {
          ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = st.color1; ctx.textBaseline = 'top';
          for (let k = 1; k < st.k1; k++) {
            ctx.fillText(`${k}`, xToPx(k * st.i1), stripY + 18 * sc);
          }
          ctx.fillStyle = st.color2; ctx.textBaseline = 'bottom';
          for (let k = 1; k < st.k2; k++) {
            ctx.fillText(`${k}`, xToPx(k * st.i2), stripY + stripH - 4 * sc);
          }
        }
      } else if (p.lightMode === 'triple') {
        const st = Solver.evalYoungTriple(p.lambda1Nm, p.lambda2Nm, p.lambda3Nm, p.aMm, p.DM);
        const rgb1 = Core.wavelengthToRgb(p.lambda1Nm);
        const rgb2 = Core.wavelengthToRgb(p.lambda2Nm);
        const rgb3 = Core.wavelengthToRgb(p.lambda3Nm);
        for (let i = 0; i < cols; i++) {
          const xm = xViewMin + ((i + 0.5) / cols) * viewSpan;
          const I1 = Math.pow(Math.cos(Math.PI * xm / st.i1), 2);
          const I2 = Math.pow(Math.cos(Math.PI * xm / st.i2), 2);
          const I3 = Math.pow(Math.cos(Math.PI * xm / st.i3), 2);
          const R = Math.min(255, Math.round(rgb1.r * I1 + rgb2.r * I2 + rgb3.r * I3));
          const G = Math.min(255, Math.round(rgb1.g * I1 + rgb2.g * I2 + rgb3.g * I3));
          const B = Math.min(255, Math.round(rgb1.b * I1 + rgb2.b * I2 + rgb3.b * I3));
          ctx.fillStyle = `rgb(${R},${G},${B})`;
          ctx.fillRect(rx + i * colW, stripY, colW + 0.8, stripH);
        }
        // Mark triple coincidences
        const mLo = Math.ceil(xViewMin / st.i123 - 1e-6), mHi = Math.floor(xViewMax / st.i123 + 1e-6);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
        for (let m = mLo; m <= mHi; m++) {
          const px = xToPx(m * st.i123);
          ctx.beginPath(); ctx.moveTo(px, stripY); ctx.lineTo(px, stripY + stripH); ctx.stroke();
          ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          ctx.fillText(m === 0 ? 'O (Trùng 3)' : `Trùng 3 (${m})`, px, stripY + 3 * sc);
        }
        ctx.setLineDash([]);
      } else {
        // White light
        const wls = [];
        for (let wl = 380; wl <= 760; wl += 20) {
          wls.push({ wl, iMm: (wl * 1e-3 * p.DM) / p.aMm, rgb: Core.wavelengthToRgb(wl) });
        }
        for (let i = 0; i < cols; i++) {
          const xm = xViewMin + ((i + 0.5) / cols) * viewSpan;
          let R = 0, G = 0, B = 0;
          for (const wItem of wls) {
            const I = Math.pow(Math.cos(Math.PI * xm / wItem.iMm), 2);
            R += wItem.rgb.r * I; G += wItem.rgb.g * I; B += wItem.rgb.b * I;
          }
          const norm = wls.length * 0.34;
          ctx.fillStyle = `rgb(${Math.min(255, Math.round(R / norm))},${Math.min(255, Math.round(G / norm))},${Math.min(255, Math.round(B / norm))})`;
          ctx.fillRect(rx + i * colW, stripY, colW + 0.8, stripH);
        }
        ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.strokeStyle = 'rgba(0,0,0,0.88)'; ctx.lineWidth = 3 * sc;
        ctx.strokeText('Vân trung tâm TRẮNG (k=0)', xToPx(0), stripY + 5 * sc);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('Vân trung tâm TRẮNG (k=0)', xToPx(0), stripY + 5 * sc);
      }
    } else {
      // === EXERCISE MODE: Clean, High-Contrast Chalkboard Axis Screen ===
      const drawSingleTrack = (cy, iMm, colHex, labelTag, trackHalfH, showDark, numberMonochromRange) => {
        // Horizontal axis
        ctx.strokeStyle = colHex;
        ctx.lineWidth = 1.6 * sc;
        ctx.beginPath();
        ctx.moveTo(rx + 10 * sc, cy);
        ctx.lineTo(rx + rw - 10 * sc, cy);
        ctx.stroke();

        if (labelTag) {
          ctx.fillStyle = colHex;
          ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
          ctx.fillText(labelTag, rx + 8 * sc, cy - trackHalfH + 2 * sc);
        }

        // Bright fringes (solid crisp ticks)
        const kLo = Math.ceil(xViewMin / iMm - 1e-6);
        const kHi = Math.floor(xViewMax / iMm + 1e-6);
        const stepLabel = (kHi - kLo) > 18 ? 2 : 1;
        for (let k = kLo; k <= kHi; k++) {
          const px = xToPx(k * iMm);
          const isCenter = (k === 0);
          const hh = isCenter ? trackHalfH : trackHalfH * 0.72;
          ctx.strokeStyle = isCenter ? '#FACC15' : colHex;
          ctx.lineWidth = (isCenter ? 3.0 : 2.2) * sc;
          ctx.beginPath();
          ctx.moveTo(px, cy - hh);
          ctx.lineTo(px, cy + hh);
          ctx.stroke();

          if (isCenter) {
            ctx.fillStyle = '#FACC15';
            ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
            ctx.fillText('VSTT', px, cy - hh - 2 * sc);
          } else if (numberMonochromRange) {
            if (k >= 1 && k < numberMonochromRange) {
              ctx.fillStyle = colHex;
              ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
              ctx.textAlign = 'center'; ctx.textBaseline = 'top';
              ctx.fillText(`${k}`, px, cy + hh + 2 * sc);
            }
          } else if (k % stepLabel === 0) {
            ctx.fillStyle = th.text;
            ctx.font = `700 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'top';
            ctx.fillText(`${k}`, px, cy + hh + 2 * sc);
          }
        }

        // Dark fringes (dashed shorter ticks)
        if (showDark) {
          const dLo = Math.ceil(xViewMin / iMm - 0.5 - 1e-6);
          const dHi = Math.floor(xViewMax / iMm - 0.5 + 1e-6);
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
          ctx.lineWidth = 1.3 * sc;
          ctx.setLineDash([3 * sc, 2.5 * sc]);
          for (let k = dLo; k <= dHi; k++) {
            const px = xToPx((k + 0.5) * iMm);
            const dh = trackHalfH * 0.45;
            ctx.beginPath();
            ctx.moveTo(px, cy - dh);
            ctx.lineTo(px, cy + dh);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }
      };

      if (p.lightMode === 'mono') {
        const st = Solver.evalYoungMono(p.lambda1Nm, p.aMm, p.DM, p.xMm, p.fieldLMm);
        const col = th.isTv3 ? '#FACC15' : st.color;
        drawSingleTrack(stripY + stripH * 0.54, st.iMm, col, `λ = ${p.lambda1Nm} nm (i = ${Core.fmtVi(st.iMm, 2)} mm)`, 28 * sc, p.showDarkFringes, 0);
      } else if (p.lightMode === 'dual') {
        const st = dualState;
        const y1 = stripY + stripH * 0.34;
        const y2 = stripY + stripH * 0.68;
        drawSingleTrack(y1, st.i1, st.color1, `λ₁ = ${st.l1Nm} nm`, 18 * sc, p.showDarkFringes, p.zoomCoincide ? st.k1 : 0);
        drawSingleTrack(y2, st.i2, st.color2, `λ₂ = ${st.l2Nm} nm`, 18 * sc, p.showDarkFringes, p.zoomCoincide ? st.k2 : 0);
        // Vertical dashed lines for coincidence fringes
        const mLo = Math.ceil(xViewMin / st.iCoincide - 1e-6), mHi = Math.floor(xViewMax / st.iCoincide + 1e-6);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
        for (let m = mLo; m <= mHi; m++) {
          const px = xToPx(m * st.iCoincide);
          ctx.beginPath(); ctx.moveTo(px, stripY + 14 * sc); ctx.lineTo(px, stripY + stripH - 12 * sc); ctx.stroke();
          ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          ctx.fillText(m === 0 ? 'Trùng 0' : `Trùng ${m}`, px, stripY + 3 * sc);
        }
        ctx.setLineDash([]);
      } else if (p.lightMode === 'triple') {
        const st = Solver.evalYoungTriple(p.lambda1Nm, p.lambda2Nm, p.lambda3Nm, p.aMm, p.DM);
        const y1 = stripY + stripH * 0.25;
        const y2 = stripY + stripH * 0.52;
        const y3 = stripY + stripH * 0.79;
        drawSingleTrack(y1, st.i1, st.color1, `λ₁=${st.l1Nm}`, 13 * sc, p.showDarkFringes, 0);
        drawSingleTrack(y2, st.i2, st.color2, `λ₂=${st.l2Nm}`, 13 * sc, p.showDarkFringes, 0);
        drawSingleTrack(y3, st.i3, st.color3, `λ₃=${st.l3Nm}`, 13 * sc, p.showDarkFringes, 0);
        // Mark triple coincidences
        const mLo = Math.ceil(xViewMin / st.i123 - 1e-6), mHi = Math.floor(xViewMax / st.i123 + 1e-6);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
        for (let m = mLo; m <= mHi; m++) {
          const px = xToPx(m * st.i123);
          ctx.beginPath(); ctx.moveTo(px, stripY + 14 * sc); ctx.lineTo(px, stripY + stripH - 6 * sc); ctx.stroke();
          ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          ctx.fillText(m === 0 ? 'Trùng 3 (O)' : `Trùng 3`, px, stripY + 3 * sc);
        }
        ctx.setLineDash([]);
      } else {
        // White light simplified spectrum bars
        const stW = Solver.evalYoungWhite(p.aMm, p.DM, p.xMm);
        const cy = stripY + stripH * 0.52;
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * sc;
        ctx.beginPath(); ctx.moveTo(rx + 10 * sc, cy); ctx.lineTo(rx + rw - 10 * sc, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(xToPx(0), cy - 30 * sc); ctx.lineTo(xToPx(0), cy + 30 * sc); ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.fillText('VSTT Trắng', xToPx(0), cy - 34 * sc);
        for (const k of [1, 2, 3]) {
          for (const sgn of [-1, 1]) {
            const pA = xToPx(sgn * k * stW.iViolet), pB = xToPx(sgn * k * stW.iRed);
            const left = Math.min(pA, pB), bw = Math.abs(pB - pA);
            const grad = ctx.createLinearGradient(pA, 0, pB, 0);
            grad.addColorStop(0, '#A855F7'); grad.addColorStop(0.35, '#22C55E'); grad.addColorStop(0.7, '#FACC15'); grad.addColorStop(1, '#EF4444');
            ctx.fillStyle = grad;
            ctx.fillRect(left, cy + (k % 2 ? -18 : 6) * sc, bw, 12 * sc);
          }
        }
      }
    }

    // === Draggable Region MN (Bề rộng tự do di chuyển & thay đổi độ dài bằng 2 đầu mút) ===
    obj._hM = null; obj._hN = null; obj._hMid = null;
    if (p.showRegionMN) {
      const mPx = xToPx(p.x1Mm);
      const nPx = xToPx(p.x2Mm);
      const leftPx = Math.min(mPx, nPx);
      const rightPx = Math.max(mPx, nPx);
      const regW = Math.max(2, rightPx - leftPx);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(leftPx, stripY + 2 * sc, regW, stripH - 4 * sc);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.8 * sc;
      ctx.beginPath();
      ctx.moveTo(mPx, stripY); ctx.lineTo(mPx, stripY + stripH);
      ctx.moveTo(nPx, stripY); ctx.lineTo(nPx, stripY + stripH);
      ctx.stroke();

      // Top dimension bar between M and N
      const barY = stripY + stripH - 22 * sc;
      drawDoubleArrow(ctx, leftPx, barY, rightPx, barY, '#38BDF8', sc);
      const midPx = (mPx + nPx) * 0.5;
      const lenMm = Math.abs(p.x2Mm - p.x1Mm);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(midPx - 36 * sc, barY - 14 * sc, 72 * sc, 13 * sc);
      ctx.fillStyle = '#38BDF8';
      ctx.font = `800 ${Math.round(8.2 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`MN = ${Core.fmtVi(lenMm, 2)} mm`, midPx, barY - 7.5 * sc);

      obj._hM = { x: mPx, y: stripY + stripH * 0.30 };
      obj._hN = { x: nPx, y: stripY + stripH * 0.30 };
      obj._hMid = { x: midPx, y: barY - 7 * sc };
    }

    // Draggable vertical probe cursor x_M (when not zoomed)
    const mxPx = xToPx(p.xMm);
    ctx.strokeStyle = th.accent; ctx.lineWidth = 1.6 * sc;
    ctx.beginPath(); ctx.moveTo(mxPx, stripY); ctx.lineTo(mxPx, stripY + stripH); ctx.stroke();
    ctx.restore(); // end clip

    // Draw drag handles outside clip so they are always crisp
    if (p.showRegionMN && obj._hM && obj._hN && obj._hMid) {
      Rend.drawDragHandle(ctx, obj._hM.x, obj._hM.y, 'M', '#38BDF8', th, sc * 0.88);
      Rend.drawDragHandle(ctx, obj._hN.x, obj._hN.y, 'N', '#38BDF8', th, sc * 0.88);
      Rend.drawDragHandle(ctx, obj._hMid.x, obj._hMid.y, '⇄', '#FACC15', th, sc * 0.82);
    }
    Rend.drawDragHandle(ctx, mxPx, stripY + stripH * 0.58, 'x_M', th.accent, th, sc * 0.86);
    obj._scrMap = { rx, rw, xViewMin, xViewMax, viewSpan };
    obj._hXM = { x: mxPx, y: stripY + stripH * 0.58 };
    ctx.restore();

    // 3. Intensity distribution graph I(x) (Lab mode only, when showGraph)
    const plotY = stripY + stripH + 10 * sc;
    const plotH = h - plotY - 76 * sc;
    if (showGraph && plotH > 55 * sc) {
      const series = [];
      const N = 180;
      if (p.lightMode === 'mono') {
        const st = Solver.evalYoungMono(p.lambda1Nm, p.aMm, p.DM, p.xMm, p.fieldLMm);
        const pts = [];
        for (let i = 0; i <= N; i++) {
          const xm = xViewMin + (viewSpan * i) / N;
          pts.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.iMm), 2) });
        }
        series.push({ points: pts, color: th.isTv3 ? th.accent : st.color, lineWidth: 2.2 });
      } else if (p.lightMode === 'dual') {
        const st = dualState;
        const pts1 = [], pts2 = [];
        for (let i = 0; i <= N; i++) {
          const xm = xViewMin + (viewSpan * i) / N;
          pts1.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.i1), 2) });
          pts2.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.i2), 2) });
        }
        series.push({ points: pts1, color: th.isTv3 ? th.accent : st.color1, lineWidth: 2.0 });
        series.push({ points: pts2, color: th.isTv3 ? th.secondary : st.color2, lineWidth: 2.0, dashed: true });
      } else if (p.lightMode === 'triple') {
        const st = Solver.evalYoungTriple(p.lambda1Nm, p.lambda2Nm, p.lambda3Nm, p.aMm, p.DM);
        const pts1 = [], pts2 = [], pts3 = [];
        for (let i = 0; i <= N; i++) {
          const xm = xViewMin + (viewSpan * i) / N;
          pts1.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.i1), 2) });
          pts2.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.i2), 2) });
          pts3.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / st.i3), 2) });
        }
        series.push({ points: pts1, color: st.color1, lineWidth: 1.8 });
        series.push({ points: pts2, color: st.color2, lineWidth: 1.8, dashed: true });
        series.push({ points: pts3, color: st.color3, lineWidth: 1.8 });
      } else {
        const stW = Solver.evalYoungWhite(p.aMm, p.DM, p.xMm);
        const ptsV = [], ptsR = [];
        for (let i = 0; i <= N; i++) {
          const xm = xViewMin + (viewSpan * i) / N;
          ptsV.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / stW.iViolet), 2) });
          ptsR.push({ x: xm, y: Math.pow(Math.cos(Math.PI * xm / stW.iRed), 2) });
        }
        series.push({ points: ptsV, color: '#A855F7', lineWidth: 1.7 });
        series.push({ points: ptsR, color: '#EF4444', lineWidth: 1.7 });
      }
      Rend.drawPlot(ctx, { x: rx, y: plotY, w: rw, h: plotH }, series, {
        theme: th, sc, title: 'Phân bố cường độ sáng I(x) trên màn quan sát',
        xMin: xViewMin, xMax: xViewMax, yMin: 0, yMax: 1.15, xLabel: 'x (mm)', cursorX: p.xMm
      });
    }

    // 4. Bottom Readout
    if (layers.showResults !== false) {
      let lines = [];
      const loMN = Math.min(p.x1Mm, p.x2Mm), hiMN = Math.max(p.x1Mm, p.x2Mm);
      const lenMN = hiMN - loMN;
      if (p.lightMode === 'mono') {
        const st = Solver.evalYoungMono(p.lambda1Nm, p.aMm, p.DM, p.xMm, p.fieldLMm);
        const cntMN = Solver.countFringesInRange(st.iMm, loMN, hiMN);
        const posDesc = st.isBright ? `Vân SÁNG bậc k = ${st.kBright}` : (st.isDark ? `Vân TỐI thứ ${st.kDark}` : `Vị trí (x/i = ${Core.fmtVi(st.ratio, 2)})`);
        const line1 = p.showRegionMN
          ? `i = λD/a = ${Core.fmtVi(st.iMm, 2)} mm | Vùng MN [${Core.fmtVi(loMN, 2)}; ${Core.fmtVi(hiMN, 2)}] (L = ${Core.fmtVi(lenMN, 2)} mm): ${cntMN.brightCount} vân sáng, ${cntMN.darkCount} vân tối`
          : `λ = ${p.lambda1Nm} nm | Khoảng vân i = λD/a = ${Core.fmtVi(st.iMm, 2)} mm | Trường L = ${Core.fmtVi(p.fieldLMm, 0)} mm: ${st.numBright} sáng, ${st.numDark} tối`;
        lines = [
          { text: line1, color: th.accent, bold: true },
          { text: `Tại tọa độ x_M = ${Core.fmtVi(p.xMm, 2)} mm: x/i = ${Core.fmtVi(st.ratio, 2)} ⇒ ${posDesc}`, color: th.tertiary }
        ];
      } else if (p.lightMode === 'dual') {
        const st = dualState;
        const c1 = Solver.countFringesInRange(st.i1, loMN, hiMN);
        const c2 = Solver.countFringesInRange(st.i2, loMN, hiMN);
        const cCoin = Solver.countFringesInRange(st.iCoincide, loMN, hiMN);
        const totalDistinct = c1.brightCount + c2.brightCount - cCoin.brightCount;
        const line2 = p.showRegionMN && !p.zoomCoincide
          ? `Trên MN (L = ${Core.fmtVi(lenMN, 2)} mm): ${c1.brightCount} vân λ₁, ${c2.brightCount} vân λ₂, ${cCoin.brightCount} vân trùng ⇒ ${totalDistinct} vạch sáng`
          : `i_trùng = ${st.k1}·i₁ = ${st.k2}·i₂ = ${Core.fmtVi(st.iCoincide, 2)} mm | Giữa 2 vân trùng có ${st.betweenCount1} vân λ₁ và ${st.betweenCount2} vân λ₂`;
        lines = [
          { text: `λ₁/λ₂ = ${p.ratioP}/${p.ratioQ} (${st.l1Nm}/${st.l2Nm} nm) | i₁ = ${Core.fmtVi(st.i1, 2)} mm, i₂ = ${Core.fmtVi(st.i2, 2)} mm ⇒ k₁/k₂ = ${st.k1}/${st.k2}`, color: th.accent, bold: true },
          { text: line2, color: th.tertiary }
        ];
      } else if (p.lightMode === 'triple') {
        const st = Solver.evalYoungTriple(p.lambda1Nm, p.lambda2Nm, p.lambda3Nm, p.aMm, p.DM);
        const c1 = Solver.countFringesInRange(st.i1, loMN, hiMN);
        const c2 = Solver.countFringesInRange(st.i2, loMN, hiMN);
        const c3 = Solver.countFringesInRange(st.i3, loMN, hiMN);
        const c123 = Solver.countFringesInRange(st.i123, loMN, hiMN);
        lines = [
          { text: `λ₁=${st.l1Nm} (i₁=${Core.fmtVi(st.i1, 2)}) | λ₂=${st.l2Nm} (i₂=${Core.fmtVi(st.i2, 2)}) | λ₃=${st.l3Nm} (i₃=${Core.fmtVi(st.i3, 2)}) mm | i_trùng3 = ${Core.fmtVi(st.i123, 2)} mm`, color: th.accent, bold: true },
          { text: `Trên MN (L = ${Core.fmtVi(lenMN, 2)} mm): ${c1.brightCount} vân λ₁, ${c2.brightCount} vân λ₂, ${c3.brightCount} vân λ₃, ${c123.brightCount} vân trùng ba`, color: th.tertiary }
        ];
      } else {
        const st = Solver.evalYoungWhite(p.aMm, p.DM, p.xMm);
        const bList = st.brightWavelengths.length
          ? st.brightWavelengths.map((b) => `${Math.round(b.nm)}nm(k=${b.k})`).join(', ')
          : 'Không có bức xạ cho vân sáng tại vị trí này';
        lines = [
          { text: `Bề rộng quang phổ bậc 1: Δx₁ = i_đỏ − i_tím = ${Core.fmtVi(st.widthOrder1, 2)} mm  |  Bậc 2: Δx₂ = ${Core.fmtVi(st.widthOrder2, 2)} mm`, color: th.accent, bold: true },
          { text: `Tại x_M = ${Core.fmtVi(p.xMm, 2)} mm: Các bức xạ cho vân sáng: ${bList}`, color: th.tertiary }
        ];
      }
      Rend.drawReadout(ctx, 16 * sc, h - 58 * sc, w - 32 * sc, lines, th, sc);
    }
  }

  function getLocalHandles(obj) {
    const hs = [];
    if (obj._hM) hs.push({ role: 'region_m', x: obj._hM.x, y: obj._hM.y });
    if (obj._hN) hs.push({ role: 'region_n', x: obj._hN.x, y: obj._hN.y });
    if (obj._hMid) hs.push({ role: 'region_mid', x: obj._hMid.x, y: obj._hMid.y });
    if (obj._hXM) hs.push({ role: 'screen_x', x: obj._hXM.x, y: obj._hXM.y });
    return hs;
  }

  function dragLocalHandle(obj, role, lx) {
    if (!obj._scrMap) return false;
    const { rx, rw, xViewMin, viewSpan } = obj._scrMap;
    const u = Core.clamp((lx - rx) / Math.max(1, rw), 0, 1);
    const xm = Number((xViewMin + u * viewSpan).toFixed(2));
    if (role === 'screen_x') {
      obj.params.xMm = xm;
      return true;
    }
    if (role === 'region_m') {
      obj.params.x1Mm = xm;
      return true;
    }
    if (role === 'region_n') {
      obj.params.x2Mm = xm;
      return true;
    }
    if (role === 'region_mid') {
      const halfSpan = (obj.params.x2Mm - obj.params.x1Mm) * 0.5;
      const halfL = obj.params.fieldLMm * 0.5;
      const clampedMid = Core.clamp(xm, -halfL + Math.abs(halfSpan), halfL - Math.abs(halfSpan));
      obj.params.x1Mm = Number((clampedMid - halfSpan).toFixed(2));
      obj.params.x2Mm = Number((clampedMid + halfSpan).toFixed(2));
      return true;
    }
    return false;
  }

  const controlSchema = [
    { id: 'lightMode', label: 'Loại ánh sáng (1 màu / 2 màu / 3 màu / AS trắng)', defaultBasic: true },
    { id: 'exerciseToggle', label: 'Chế độ Bài tập / Thí nghiệm', defaultBasic: true },
    { id: 'darkToggle', label: 'Ẩn/Hiện vân tối', defaultBasic: true },
    { id: 'regionToggle', label: 'Vùng bề rộng MN (kéo 2 đầu mút)', defaultBasic: true },
    { id: 'zoomToggle', label: 'Phóng to 2 vân trùng (chế độ 2 màu)', defaultBasic: true },
    { id: 'lambda1Nm', label: 'Bước sóng λ₁ (nm)', defaultBasic: true },
    { id: 'lambda2Nm', label: 'Bước sóng λ₂ (nm)', defaultBasic: true },
    { id: 'lambda3Nm', label: 'Bước sóng λ₃ (nm)', defaultBasic: true },
    { id: 'ratioPQ', label: 'Tỉ lệ λ₁/λ₂ = p/q', defaultBasic: true },
    { id: 'aMm', label: 'Khoảng cách 2 khe a (mm)', defaultBasic: true },
    { id: 'DM', label: 'Khoảng cách màn D (m)', defaultBasic: true },
    { id: 'xMm', label: 'Tọa độ khảo sát x_M (mm)', defaultBasic: false },
    { id: 'fieldLMm', label: 'Bề rộng trường giao thoa L (mm)', defaultBasic: false }
  ];

  function createToggleBtn(label, active, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `${label}: ${active ? 'Bật' : 'Tắt'}`;
    btn.style.cssText = `padding:6px 10px;border-radius:7px;border:1px solid ${active ? '#0284c7' : '#475569'};background:${active ? '#0284c7' : '#334155'};color:#fff;font-size:11px;font-weight:700;cursor:pointer;`;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const commit = () => helpers.commitUndo && helpers.commitUndo();

    if (visibleIds.has('lightMode')) {
      body.appendChild(ui.createSelectChips('Chế độ ánh sáng', [
        { key: 'mono', label: 'D01 1 màu' },
        { key: 'dual', label: 'D02 2 màu' },
        { key: 'triple', label: 'D03 3 màu' },
        { key: 'white', label: 'D04 AS trắng' }
      ], p.lightMode, (k) => {
        commit();
        obj.params.lightMode = k;
        if (k !== 'dual') obj.params.zoomCoincide = false;
        helpers.redraw();
        helpers.rerenderPanel();
      }, 2));
    }

    // Quick toggle row (picked up by applyPhysHorizStrip onto Row 1!)
    const togWrap = document.createElement('div');
    togWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:4px 0;';
    if (visibleIds.has('exerciseToggle')) {
      togWrap.appendChild(createToggleBtn('📝 Bài tập', p.exerciseMode, () => {
        commit(); obj.params.exerciseMode = !p.exerciseMode;
        if (obj.params.exerciseMode) obj.params.showRegionMN = true;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }
    if (visibleIds.has('darkToggle') && p.lightMode !== 'white') {
      togWrap.appendChild(createToggleBtn('🌑 Vân tối', p.showDarkFringes, () => {
        commit(); obj.params.showDarkFringes = !p.showDarkFringes;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }
    if (visibleIds.has('regionToggle')) {
      togWrap.appendChild(createToggleBtn('📏 Vùng MN', p.showRegionMN, () => {
        commit(); obj.params.showRegionMN = !p.showRegionMN;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }
    if (visibleIds.has('zoomToggle') && p.lightMode === 'dual') {
      togWrap.appendChild(createToggleBtn('🔍 2 vân trùng', p.zoomCoincide, () => {
        commit(); obj.params.zoomCoincide = !p.zoomCoincide;
        helpers.redraw(); helpers.rerenderPanel();
      }));
    }
    if (togWrap.childNodes.length) body.appendChild(togWrap);

    if (p.lightMode !== 'white' && visibleIds.has('lambda1Nm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bước sóng λ₁', min: 380, max: 760, step: 10, value: p.lambda1Nm, unit: 'nm',
        onCommit: commit, onChange: (v) => {
          obj.params.lambda1Nm = v;
          const r = computeReducedRatio(v, obj.params.lambda2Nm);
          obj.params.ratioP = r.p; obj.params.ratioQ = r.q;
          helpers.redraw();
        }
      }));
    }
    if ((p.lightMode === 'dual' || p.lightMode === 'triple') && visibleIds.has('lambda2Nm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bước sóng λ₂', min: 380, max: 760, step: 10, value: p.lambda2Nm, unit: 'nm',
        onCommit: commit, onChange: (v) => {
          obj.params.lambda2Nm = v;
          const r = computeReducedRatio(obj.params.lambda1Nm, v);
          obj.params.ratioP = r.p; obj.params.ratioQ = r.q;
          helpers.redraw();
        }
      }));
    }
    if (p.lightMode === 'triple' && visibleIds.has('lambda3Nm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bước sóng λ₃', min: 380, max: 760, step: 10, value: p.lambda3Nm, unit: 'nm',
        onCommit: commit, onChange: (v) => { obj.params.lambda3Nm = v; helpers.redraw(); }
      }));
    }
    if (p.lightMode === 'dual' && visibleIds.has('ratioPQ')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tỉ lệ p (λ₁)', min: 1, max: 12, step: 1, value: p.ratioP, unit: '',
        onCommit: commit, onChange: (v) => {
          const res = applyRatioToWavelengths(v, obj.params.ratioQ, obj.params.lambda1Nm);
          obj.params.lambda1Nm = res.l1; obj.params.lambda2Nm = res.l2;
          const r = computeReducedRatio(res.l1, res.l2);
          obj.params.ratioP = r.p; obj.params.ratioQ = r.q;
          helpers.redraw(); helpers.rerenderPanel();
        }
      }));
      body.appendChild(ui.createTouchSlider({
        label: 'Tỉ lệ q (λ₂)', min: 1, max: 12, step: 1, value: p.ratioQ, unit: '',
        onCommit: commit, onChange: (v) => {
          const res = applyRatioToWavelengths(obj.params.ratioP, v, obj.params.lambda1Nm);
          obj.params.lambda1Nm = res.l1; obj.params.lambda2Nm = res.l2;
          const r = computeReducedRatio(res.l1, res.l2);
          obj.params.ratioP = r.p; obj.params.ratioQ = r.q;
          helpers.redraw(); helpers.rerenderPanel();
        }
      }));
    }
    if (visibleIds.has('aMm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khoảng cách 2 khe a', min: 0.3, max: 3.0, step: 0.1, value: p.aMm, unit: 'mm',
        onCommit: commit, onChange: (v) => { obj.params.aMm = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('DM')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Khoảng cách màn D', min: 0.5, max: 4.0, step: 0.1, value: p.DM, unit: 'm',
        onCommit: commit, onChange: (v) => { obj.params.DM = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('xMm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Tọa độ điểm M (x_M)', min: -p.fieldLMm * 0.5, max: p.fieldLMm * 0.5, step: 0.2, value: p.xMm, unit: 'mm',
        onCommit: commit, onChange: (v) => { obj.params.xMm = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('fieldLMm')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Bề rộng trường giao thoa L', min: 6, max: 24, step: 2, value: p.fieldLMm, unit: 'mm',
        onCommit: commit, onChange: (v) => {
          obj.params.fieldLMm = v;
          obj.params.xMm = Core.clamp(p.xMm, -v * 0.5, v * 0.5);
          obj.params.x1Mm = Core.clamp(p.x1Mm, -v * 0.5, v * 0.5);
          obj.params.x2Mm = Core.clamp(p.x2Mm, -v * 0.5, v * 0.5);
          helpers.redraw();
        }
      }));
    }
  }

  return {
    id: ID, shapeId: SHAPE_ID, title: '🌈 WAV05: Giao thoa ánh sáng Y-âng',
    minW: 500, minH: 340, allowRotate: false, hidePlayback: true,
    validateParams, createDefaultState, reset, step, draw,
    getLocalHandles, dragLocalHandle, controlSchema, renderControls
  };
});
