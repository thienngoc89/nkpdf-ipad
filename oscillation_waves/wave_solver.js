/**
 * NKPdf Oscillation & Wave Lab — Shared Wave Field & Optics Engine (VL11 Chương II: Bài 8–15)
 * Progressive mechanical waves (transverse/longitudinal), sound oscilloscope, 3D EM wave & spectrum,
 * 2D water wave interference + extrema counter, Young's optical interference (mono/dual/white),
 * 1D standing waves (2 fixed / 1 fixed 1 free), and acoustic resonance tube lab.
 * Pure JS UMD (Browser window.NKWaveFieldSolver + Node module.exports).
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKOscWaveCore) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKWaveFieldSolver = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const PI = Math.PI;
  const TWO_PI = 2 * Math.PI;

  /**
   * 1D Progressive Wave u(x, t) = A cos(2*pi*f*t - 2*pi*x/lambda + phi0)
   * Note: x in cm (or m), v in cm/s (or m/s), f in Hz => lambda = v / f in same length unit.
   */
  function evalProgressiveWave(A, f, v, x, t, phi0 = 0) {
    const amp = Math.max(0.1, Core.safeNum(A, 2));
    const freq = Core.clamp(Core.safeNum(f, 1.0), 0.1, 20);
    const speed = Core.clamp(Core.safeNum(v, 4.0), 0.2, 200);
    const lambda = speed / freq;
    const T = 1 / freq;
    const omega = TWO_PI * freq;
    const k = TWO_PI / lambda;
    const pos = Core.safeNum(x, 0);
    const time = Math.max(0, Core.safeNum(t, 0));

    const phase = omega * time - k * pos + Core.safeNum(phi0, 0);
    const u = amp * Math.cos(phase);
    const vPart = -amp * omega * Math.sin(phase);
    const dir = Math.abs(vPart) < 1e-4 ? 'rest' : (vPart > 0 ? 'up' : 'down');
    return { A: amp, f: freq, v: speed, lambda, T, omega, k, x: pos, t: time, phase, u, vPart, dir };
  }

  function classifyWavePhaseDiff(d, lambda) {
    const lam = Math.max(1e-6, Core.safeNum(lambda, 4));
    const dist = Math.abs(Core.safeNum(d, 0));
    const dPhi = (TWO_PI * dist) / lam;
    const ratio = dist / lam; // d / lambda
    const frac = ((ratio % 1) + 1) % 1;
    let relation = 'Lệch pha bất kì';
    if (frac < 0.04 || frac > 0.96) relation = 'Cùng pha (Δφ = 2kπ)';
    else if (Math.abs(frac - 0.5) < 0.04) relation = 'Ngược pha (Δφ = (2k+1)π)';
    else if (Math.abs(frac - 0.25) < 0.04 || Math.abs(frac - 0.75) < 0.04) relation = 'Vuông pha (Δφ = (2k+1)π/2)';
    return { d: dist, dPhi, dOverLambda: ratio, relation };
  }

  /**
   * Sound Oscilloscope Solver (VL11 Bài 10).
   */
  function evalOscilloscope(fHz, ampV, waveform, timebaseMs, gainV) {
    const f = Core.clamp(Core.safeNum(fHz, 440), 5, 25000);
    const amp = Core.clamp(Core.safeNum(ampV, 2.4), 0.2, 10);
    const tb = Core.clamp(Core.safeNum(timebaseMs, 0.5), 0.02, 50); // ms/div
    const gv = Core.clamp(Core.safeNum(gainV, 1.0), 0.1, 10); // V/div
    const T_s = 1 / f;
    const T_ms = T_s * 1000;
    const divsPerPeriod = T_ms / tb;
    let category = 'Âm nghe được (16 Hz – 20 kHz)';
    if (f < 16) category = 'Hạ âm (f < 16 Hz)';
    else if (f > 20000) category = 'Siêu âm (f > 20 kHz)';

    const sample = (tMs, tAnim = 0) => {
      const ph = TWO_PI * f * (tMs * 1e-3 + tAnim * 0.0004);
      if (waveform === 'square') return amp * (Math.sin(ph) >= 0 ? 1 : -1);
      if (waveform === 'triangle') return (2 * amp / PI) * Math.asin(Math.sin(ph));
      if (waveform === 'harmonic') return amp * (0.72 * Math.sin(ph) + 0.22 * Math.sin(2 * ph + 0.5) + 0.10 * Math.sin(3 * ph));
      return amp * Math.sin(ph);
    };
    return { f, amp, waveform: waveform || 'sine', timebaseMs: tb, gainV: gv, T_s, T_ms, divsPerPeriod, category, sample };
  }

  /**
   * Electromagnetic Wave & 7-Band Spectrum (VL11 Bài 11).
   * log10Lambda in [-13, 3] (lambda from 10^-13 m Gamma to 10^3 m Radio).
   */
  const EM_BANDS = [
    { id: 'radio', name: 'Sóng vô tuyến', minLog: -1, maxLog: 4, color: '#38BDF8', app: 'Phát thanh, truyền hình, Wi-Fi, vệ tinh' },
    { id: 'microwave', name: 'Vi sóng', minLog: -3, maxLog: -1, color: '#818CF8', app: 'Lò vi sóng, radar, mạng 5G' },
    { id: 'ir', name: 'Tia hồng ngoại', minLog: -6.12, maxLog: -3, color: '#FB7185', app: 'Điều khiển từ xa, camera nhiệt, sưởi ấm' },
    { id: 'visible', name: 'Ánh sáng nhìn thấy', minLog: -6.42, maxLog: -6.12, color: '#FACC15', app: 'Quang phổ 380–760 nm (Đỏ → Tím), thị giác' },
    { id: 'uv', name: 'Tia tử ngoại (UV)', minLog: -8, maxLog: -6.42, color: '#C084FC', app: 'Khử trùng, soi tiền giả, tổng hợp vitamin D' },
    { id: 'xray', name: 'Tia X (Rơnghen)', minLog: -11, maxLog: -8, color: '#67E8F9', app: 'Chụp X-quang y tế, soi hành lí sân bay' },
    { id: 'gamma', name: 'Tia Gamma (γ)', minLog: -14, maxLog: -11, color: '#4ADE80', app: 'Xạ trị ung thư, nghiên cứu hạt nhân' }
  ];

  function evalEMWave(log10Lambda) {
    const lg = Core.clamp(Core.safeNum(log10Lambda, -6.26), -13, 3);
    const lambda = Math.pow(10, lg);
    const freq = Core.C_LIGHT / lambda;
    let band = EM_BANDS[3];
    for (const b of EM_BANDS) {
      if (lg >= b.minLog && lg <= b.maxLog) { band = b; break; }
    }
    const isVisible = lg >= -6.42 && lg <= -6.12;
    const nm = lambda * 1e9;
    const rgb = isVisible ? Core.wavelengthToRgb(nm) : { css: band.color };
    return { log10Lambda: lg, lambda, lambdaNm: nm, freq, band, isVisible, color: rgb.css };
  }

  /**
   * 2D Water Wave Interference from two coherent sources S1, S2 (VL11 Bài 12 & 14).
   * deltaPhi = phi2 - phi1 (0 = in-phase, PI = anti-phase).
   * Condition for maximum: d2 - d1 = (k + deltaPhi/(2*pi)) * lambda (with u1 = A cos(wt + phi1), u2 = A cos(wt + phi2)).
   */
  function evalWaterInterference(S1S2, lambda, deltaPhiRad, mx, my, A = 1) {
    const L = Core.clamp(Core.safeNum(S1S2, 16), 2, 40); // cm
    const lam = Core.clamp(Core.safeNum(lambda, 3), 0.5, 15); // cm
    const dPhi = Core.wrapAnglePi(Core.safeNum(deltaPhiRad, 0));
    const s1x = -L * 0.5, s1y = 0;
    const s2x = L * 0.5, s2y = 0;
    const x = Core.safeNum(mx, 0), y = Core.safeNum(my, 4);

    const d1 = Math.hypot(x - s1x, y - s1y);
    const d2 = Math.hypot(x - s2x, y - s2y);
    const dd = d2 - d1; // signed path difference
    // Phase difference at M: delta_M = 2*pi*(d2 - d1)/lam - (phi2 - phi1)
    const phaseAtM = (TWO_PI * dd) / lam - dPhi;
    const ampM = 2 * Math.max(0.1, A) * Math.abs(Math.cos(phaseAtM * 0.5));
    const kEff = dd / lam - dPhi / TWO_PI; // integer => max, half-integer => min
    const kRound = Math.round(kEff);
    const kHalf = Math.floor(kEff) + 0.5;
    const isMax = Math.abs(kEff - kRound) < 0.08;
    const isMin = Math.abs(kEff - kHalf) < 0.08;

    // Count maxima and minima strictly inside open segment S1S2 (-L < d2 - d1 < L)
    const maxOrders = [];
    const minOrders = [];
    const shift = dPhi / TWO_PI;
    const kMin = Math.floor(-L / lam - shift) - 1;
    const kMax = Math.ceil(L / lam - shift) + 1;
    for (let k = kMin; k <= kMax; k++) {
      const ddMax = (k + shift) * lam;
      if (ddMax > -L + 1e-6 && ddMax < L - 1e-6) maxOrders.push(k);
      const ddMin = (k + 0.5 + shift) * lam;
      if (ddMin > -L + 1e-6 && ddMin < L - 1e-6) minOrders.push(k);
    }

    return {
      S1S2: L, lambda: lam, deltaPhi: dPhi,
      s1: { x: s1x, y: s1y }, s2: { x: s2x, y: s2y },
      M: { x, y }, d1, d2, dd, kEff, kRound,
      ampM, isMax, isMin,
      maxOrders, minOrders,
      maxCount: maxOrders.length,
      minCount: minOrders.length
    };
  }

  /**
   * Young's Double-Slit Optical Interference (VL11 Bài 12 & 14).
   * Units: lambda in nm (380–760), a in mm (0.2–4), D in m (0.5–4), x in mm, L_field in mm.
   * Formula: i (mm) = (lambda_um * D_m) / a_mm = (lambda_nm * 1e-3 * D_m) / a_mm.
   */
  function evalYoungMono(lambdaNm, aMm, DM, xMm = 0, fieldLMm = 12) {
    const lam = Core.clamp(Core.safeNum(lambdaNm, 600), 380, 760);
    const a = Core.clamp(Core.safeNum(aMm, 1.0), 0.1, 5.0);
    const D = Core.clamp(Core.safeNum(DM, 2.0), 0.3, 5.0);
    const L = Core.clamp(Core.safeNum(fieldLMm, 12), 2, 40);
    const iMm = (lam * 1e-3 * D) / a;
    const x = Core.safeNum(xMm, 0);
    const ratio = x / iMm;
    const kBright = Math.round(ratio);
    const kDark = Math.floor(Math.abs(ratio)) + 1;
    const isBright = Math.abs(ratio - kBright) < 0.08;
    const isDark = Math.abs(Math.abs(ratio) - (Math.floor(Math.abs(ratio)) + 0.5)) < 0.08;
    const intensity = Math.pow(Math.cos(PI * ratio), 2);
    const nBrightHalf = Math.floor((L * 0.5) / iMm + 1e-9);
    const nDarkHalf = Math.floor((L * 0.5) / iMm + 0.5 + 1e-9);
    return {
      lambdaNm: lam, aMm: a, DM: D, iMm, xMm: x, ratio,
      kBright, kDark, isBright, isDark, intensity,
      fieldLMm: L,
      numBright: 2 * nBrightHalf + 1,
      numDark: 2 * nDarkHalf,
      color: Core.wavelengthToRgb(lam).css
    };
  }

  function evalYoungDual(l1Nm, l2Nm, aMm, DM) {
    const lam1 = Math.round(Core.clamp(Core.safeNum(l1Nm, 480), 380, 760));
    const lam2 = Math.round(Core.clamp(Core.safeNum(l2Nm, 640), 380, 760));
    const a = Core.clamp(Core.safeNum(aMm, 1.0), 0.1, 5.0);
    const D = Core.clamp(Core.safeNum(DM, 2.0), 0.3, 5.0);
    const i1 = (lam1 * 1e-3 * D) / a;
    const i2 = (lam2 * 1e-3 * D) / a;
    const g = Core.gcd(lam1, lam2);
    const k1 = lam2 / g; // k1 * lam1 = k2 * lam2
    const k2 = lam1 / g;
    const iCoincide = k1 * i1;
    return {
      l1Nm: lam1, l2Nm: lam2, aMm: a, DM: D, i1, i2,
      k1, k2, iCoincide,
      betweenCount1: Math.max(0, k1 - 1),
      betweenCount2: Math.max(0, k2 - 1),
      color1: Core.wavelengthToRgb(lam1).css,
      color2: Core.wavelengthToRgb(lam2).css
    };
  }

  function evalYoungWhite(aMm, DM, xMm = 2.0, lMin = 380, lMax = 760) {
    const a = Core.clamp(Core.safeNum(aMm, 1.0), 0.1, 5.0);
    const D = Core.clamp(Core.safeNum(DM, 2.0), 0.3, 5.0);
    const iViolet = (lMin * 1e-3 * D) / a;
    const iRed = (lMax * 1e-3 * D) / a;
    const xAbs = Math.abs(Core.safeNum(xMm, 2.0));
    const brightWavelengths = [];
    if (xAbs > 1e-6) {
      const kMin = Math.max(1, Math.ceil((a * xAbs) / (D * lMax * 1e-3) - 1e-9));
      const kMax = Math.floor((a * xAbs) / (D * lMin * 1e-3) + 1e-9);
      for (let k = kMin; k <= kMax && brightWavelengths.length < 10; k++) {
        const wl = (a * xAbs) / (k * D * 1e-3);
        if (wl >= lMin - 0.5 && wl <= lMax + 0.5) {
          brightWavelengths.push({ k, nm: wl, color: Core.wavelengthToRgb(wl).css });
        }
      }
    }
    return {
      aMm: a, DM: D, iViolet, iRed,
      widthOrder1: iRed - iViolet,
      widthOrder2: 2 * (iRed - iViolet),
      xMm: Core.safeNum(xMm, 2.0),
      brightWavelengths
    };
  }

  /**
   * 1D Standing Wave on a string (VL11 Bài 13 & 14).
   * boundaryMode: 'fixed_fixed' (L = n*lambda/2) | 'fixed_free' (L = (2n-1)*lambda/4).
   */
  function evalStandingWave(params, t) {
    const p = params || {};
    const L = Core.clamp(Core.safeNum(p.L, 1.2), 0.2, 5.0); // m
    const n = Math.round(Core.clamp(Core.safeNum(p.n, 3), 1, 8));
    const mode = p.boundaryMode === 'fixed_free' ? 'fixed_free' : 'fixed_fixed';
    const A = Core.clamp(Core.safeNum(p.A, 2.0), 0.5, 5.0); // single-wave amplitude (cm)
    const v = Core.clamp(Core.safeNum(p.v, 2.4), 0.4, 50); // m/s
    const time = Math.max(0, Core.safeNum(t, 0));

    const lambda = mode === 'fixed_fixed' ? (2 * L) / n : (4 * L) / (2 * n - 1);
    const f = v / lambda;
    const T = 1 / f;
    const omega = TWO_PI * f;
    const k = TWO_PI / lambda;

    const nodes = [];
    const antinodes = [];
    if (mode === 'fixed_fixed') {
      for (let i = 0; i <= n; i++) nodes.push((i * lambda) * 0.5);
      for (let i = 0; i < n; i++) antinodes.push(((i + 0.5) * lambda) * 0.5);
    } else {
      for (let i = 0; i < n; i++) nodes.push((i * lambda) * 0.5);
      for (let i = 0; i < n; i++) antinodes.push(((i + 0.5) * lambda) * 0.5);
    }

    // u(x, t) = 2A sin(kx) cos(wt) = A sin(kx - wt) + A sin(kx + wt)
    const uAt = (x) => 2 * A * Math.sin(k * x) * Math.cos(omega * time);
    const uIncAt = (x) => A * Math.sin(k * x - omega * time);
    const uRefAt = (x) => A * Math.sin(k * x + omega * time);
    const envAt = (x) => 2 * A * Math.abs(Math.sin(k * x));
    const loopIndex = (x) => Math.floor((2 * x) / lambda + 1e-6);

    const comparePoints = (xM, xN) => {
      const aM = envAt(xM), aN = envAt(xN);
      if (aM < 1e-3 || aN < 1e-3) return 'Một điểm nằm tại nút (đứng yên)';
      const sM = Math.sin(k * xM), sN = Math.sin(k * xN);
      return (sM * sN > 0) ? 'Cùng pha (cùng bó / bó chẵn)' : 'Ngược pha (hai bó kề / bó lẻ)';
    };

    return {
      L, n, mode, A, Ab: 2 * A, v, lambda, f, T, omega, k, t: time,
      nodes, antinodes,
      nodeCount: nodes.length,
      antinodeCount: antinodes.length,
      uAt, uIncAt, uRefAt, envAt, loopIndex, comparePoints
    };
  }

  /**
   * Acoustic Resonance Tube Experiment (VL11 Bài 15: Thực hành đo tốc độ truyền âm).
   * One closed end (piston = node), one open end (mouth = antinode, optional end-correction dl).
   * Resonance at: l_n + dl = (2n - 1) * lambda / 4.
   */
  function evalResonanceTube(params) {
    const p = params || {};
    const f = Core.clamp(Core.safeNum(p.f, 680), 250, 1500); // Hz
    const tempC = Core.clamp(Core.safeNum(p.tempC, 25), 0, 45);
    const tubeLenM = Core.clamp(Core.safeNum(p.tubeLenM, 0.375), 0.05, 1.0);
    const endCorrM = p.useEndCorrection ? Core.clamp(Core.safeNum(p.endCorrM, 0.012), 0, 0.03) : 0;

    const vTheory = 331.5 + 0.6 * tempC; // exact textbook sound speed in air (m/s)
    const lambda = vTheory / f;
    const k = TWO_PI / lambda;

    // Effective acoustic column length
    const lEff = tubeLenM + endCorrM;
    // Lorentzian-like resonance sharpness curve around cos(k * lEff) = 0
    const cosVal = Math.cos(k * lEff);
    const qFactor = 14;
    const normRes = 1 / (1 + Math.pow(qFactor * cosVal, 2)); // 1 at peak, ~0 off-resonance
    const intensityDb = 48 + 38 * normRes; // 48 dB ambient -> 86 dB loud resonance!
    const isResonant = normRes > 0.85;

    const resonanceLengths = [];
    for (let n = 1; n <= 6; n++) {
      const ln = ((2 * n - 1) * lambda) / 4 - endCorrM;
      if (ln >= 0.04 && ln <= 1.0) resonanceLengths.push({ n, l: ln });
    }

    return {
      f, tempC, tubeLenM, endCorrM, vTheory, lambda, k, lEff,
      normRes, intensityDb, isResonant, resonanceLengths
    };
  }

  function evalYoungTriple(l1Nm, l2Nm, l3Nm, aMm, DM) {
    const lam1 = Math.round(Core.clamp(Core.safeNum(l1Nm, 400), 380, 760));
    const lam2 = Math.round(Core.clamp(Core.safeNum(l2Nm, 500), 380, 760));
    const lam3 = Math.round(Core.clamp(Core.safeNum(l3Nm, 600), 380, 760));
    const a = Core.clamp(Core.safeNum(aMm, 1.0), 0.1, 5.0);
    const D = Core.clamp(Core.safeNum(DM, 2.0), 0.3, 5.0);
    const i1 = (lam1 * 1e-3 * D) / a;
    const i2 = (lam2 * 1e-3 * D) / a;
    const i3 = (lam3 * 1e-3 * D) / a;
    const lcm2 = (x, y) => Math.round((x * y) / Core.gcd(x, y));
    const lcm12 = lcm2(lam1, lam2);
    const lcm13 = lcm2(lam1, lam3);
    const lcm23 = lcm2(lam2, lam3);
    const lcm123 = lcm2(lcm12, lam3);
    const k1 = lcm123 / lam1;
    const k2 = lcm123 / lam2;
    const k3 = lcm123 / lam3;
    return {
      l1Nm: lam1, l2Nm: lam2, l3Nm: lam3,
      aMm: a, DM: D, i1, i2, i3,
      k1, k2, k3,
      i12: (lcm12 * 1e-3 * D) / a,
      i13: (lcm13 * 1e-3 * D) / a,
      i23: (lcm23 * 1e-3 * D) / a,
      i123: (lcm123 * 1e-3 * D) / a,
      color1: Core.wavelengthToRgb(lam1).css,
      color2: Core.wavelengthToRgb(lam2).css,
      color3: Core.wavelengthToRgb(lam3).css
    };
  }

  function countFringesInRange(iMm, x1Mm, x2Mm) {
    const lo = Math.min(x1Mm, x2Mm);
    const hi = Math.max(x1Mm, x2Mm);
    if (iMm <= 1e-9) return { brightCount: 0, darkCount: 0, kMin: 0, kMax: -1 };
    const eps = 1e-6;
    const kMin = Math.ceil(lo / iMm - eps);
    const kMax = Math.floor(hi / iMm + eps);
    const dMin = Math.ceil(lo / iMm - 0.5 - eps);
    const dMax = Math.floor(hi / iMm - 0.5 + eps);
    return {
      brightCount: Math.max(0, kMax - kMin + 1),
      darkCount: Math.max(0, dMax - dMin + 1),
      kMin, kMax, dMin, dMax
    };
  }

  return {
    EM_BANDS,
    evalProgressiveWave,
    classifyWavePhaseDiff,
    evalOscilloscope,
    evalEMWave,
    evalWaterInterference,
    evalYoungMono,
    evalYoungDual,
    evalYoungTriple,
    evalYoungWhite,
    countFringesInRange,
    evalStandingWave,
    evalResonanceTube
  };
});
