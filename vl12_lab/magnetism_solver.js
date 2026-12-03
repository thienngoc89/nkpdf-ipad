/**
 * NKPdf VL12 Physics Lab — Chapter III Magnetism & Electromagnetic Induction Solver (Bài 14–20 SGK KNTT)
 * Includes: B-field formulas (wire, loop, solenoid), F = BIl sinα (Current Balance, Inclined Rails, Hanging Wire, Lorentz Circle),
 * 8-Case Magnetic Flux Variation Lab (MAG03), Faraday-Lenz sliding rod & piecewise B(t),
 * AC Generator (Φ, e, RMS), Ideal/Real Transformer & Power Grid Transmission Loss!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKVL12MagSolver = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  /** Bài 14: Magnetic field magnitude of classic current sources */
  function evalBSource(sourceType, I_A, geomVal, turnsN = 10) {
    const I = Math.abs(Core.safeNum(I_A, 5));
    const N = Math.max(1, Math.round(Core.safeNum(turnsN, 10)));
    if (sourceType === 'wire') {
      const r = Math.max(0.005, Core.safeNum(geomVal, 0.05)); // m
      const B = 2e-7 * I / r;
      return { B, B_uT: B * 1e6, formula: 'B = 2·10⁻⁷·I / r' };
    }
    if (sourceType === 'loop') {
      const R = Math.max(0.01, Core.safeNum(geomVal, 0.08)); // m
      const B = 2 * Math.PI * 1e-7 * N * I / R;
      return { B, B_uT: B * 1e6, formula: 'B = 2π·10⁻⁷·N·I / R' };
    }
    // solenoid
    const L = Math.max(0.05, Core.safeNum(geomVal, 0.25)); // m
    const B = 4 * Math.PI * 1e-7 * (N / L) * I;
    return { B, B_uT: B * 1e6, formula: 'B = 4π·10⁻⁷·(N/ℓ)·I' };
  }

  /** Bài 15: Magnetic force F = B * I * l * sin(alpha) + Current Balance + Inclined Rails + Hanging Wire + Lorentz Circle */
  function evalMagneticForce(B_T, I_A, L_m, alphaDeg) {
    const B = Core.clamp(B_T, 0, 5);
    const I = Core.clamp(I_A, -20, 20);
    const L = Core.clamp(L_m, 0.02, 2.0);
    const rad = Core.degToRad(Core.clamp(alphaDeg, 0, 180));
    const F = B * Math.abs(I) * L * Math.sin(rad);
    return { B, I, L, alphaDeg, F, sign: I >= 0 ? 1 : -1 };
  }

  function evalCurrentBalance(B_T, I_A, L_m, alphaDeg, mZeroGram = 150, g = 9.8) {
    const mf = evalMagneticForce(B_T, I_A, L_m, alphaDeg);
    // Current flowing +I produces downward magnetic force on magnet -> scale reads heavier (+Δm); -I reads lighter (-Δm)
    const dMassGram = (mf.sign * mf.F / g) * 1000;
    const scaleReadGram = Math.max(0, mZeroGram + dMassGram);
    return { ...mf, mZeroGram, dMassGram, scaleReadGram };
  }

  function evalHangingWire(B_T, I_A, L_m, massGram, g = 9.8) {
    const mKg = Math.max(0.002, massGram * 1e-3);
    const F = Math.abs(B_T * I_A * L_m);
    const P = mKg * g;
    const tanTheta = F / P;
    const thetaRad = Math.atan(tanTheta);
    const tensionTotal = Math.hypot(P, F);
    return { F, P, thetaRad, thetaDeg: Core.radToDeg(thetaRad), tensionEach: tensionTotal * 0.5 };
  }

  function evalLorentzCircle(qSign, v_1e6, B_T, massAmu = 1) {
    const B = Math.max(0.05, Math.abs(B_T));
    const v = Math.max(0.1, Math.abs(v_1e6)) * 1e6;
    const m = Math.max(0.000548, massAmu) * 1.6605e-27;
    const q = Math.abs(qSign || 1) * Core.E_CHARGE;
    const R = (m * v) / (q * B); // meters
    const T = (2 * Math.PI * m) / (q * B);
    return { R, R_cm: R * 100, T, f_MHz: (1 / T) * 1e-6, qSign };
  }

  /**
   * MAG03 — Dedicated 8-Case Magnetic Flux Variation Lab ("CÓ / KHÔNG xuất hiện suất điện động cảm ứng?")
   * Evaluates instantaneous flux Φ(t) (mWb) and induced emf e_c(t) = -dΦ/dt (mV) analytically for every case!
   */
  const FLUX_CASES = {
    magnet_move: {
      label: '1. Đưa nam châm lại gần / ra xa',
      hasEmf: true,
      reason: 'Khoảng cách thay đổi ⇒ Cảm ứng từ B qua khung biến thiên ⇒ ΔΦ ≠ 0 ⇒ CÓ e_c!'
    },
    rotate_perp_B: {
      label: '2. Quay khung quanh trục ⊥ B',
      hasEmf: true,
      reason: 'Góc α = (n, B) thay đổi liên tục ⇒ Φ = NBS·cos(ωt) biến thiên ⇒ CÓ e_c!'
    },
    rotate_para_B: {
      label: '3. Quay khung quanh trục ∥ B',
      hasEmf: false,
      reason: 'Góc α = (n, B) KHÔNG ĐỔI, số đường sức qua khung không đổi ⇒ Φ = const ⇒ KHÔNG CÓ e_c (e_c = 0)!'
    },
    translate_uniform: {
      label: '4. Tịnh tiến trong từ trường ĐỀU',
      hasEmf: false,
      reason: 'Từ trường đều nên ở mọi vị trí B, S, α đều không đổi ⇒ Φ = BS = const ⇒ KHÔNG CÓ e_c!'
    },
    enter_exit_region: {
      label: '5. Đưa khung VÀO / RA biên từ trường',
      hasEmf: true,
      reason: 'Khi cắt qua biên, diện tích S nằm trong từ trường thay đổi ⇒ ΔΦ ≠ 0 ⇒ CÓ e_c (vào hẳn trong thì e_c = 0)!'
    },
    deform_area: {
      label: '6. Bóp méo / Co dãn diện tích S',
      hasEmf: true,
      reason: 'Diện tích khung S(t) thay đổi ⇒ ΔΦ = B·ΔS ≠ 0 ⇒ CÓ e_c!'
    },
    electromagnet_rheostat: {
      label: '7. Kéo biến trở / Đóng ngắt K (H.16.7)',
      hasEmf: true,
      reason: 'Dòng điện I(t) biến thiên ⇒ Từ trường B(t) của nam châm điện biến thiên ⇒ CÓ e_c!'
    },
    spin_magnet_axis: {
      label: '8. Quay nam châm quanh trục N–S',
      hasEmf: false,
      reason: 'Từ trường nam châm đối xứng quanh trục N–S ⇒ Quay quanh trục này KHÔNG làm đổi Φ ⇒ e_c = 0!'
    }
  };

  function evalFluxCase(caseId, tSec, B0 = 0.4, S0 = 0.02, N = 50) {
    const t = Core.safeNum(tSec, 0);
    const w = Core.PI; // T = 2s visual period
    const phiMax = N * B0 * S0; // Webers (e.g. 50 * 0.4 * 0.02 = 0.4 Wb)
    let phi = phiMax, dPhiDt = 0, meta = {};

    switch (caseId) {
      case 'magnet_move': {
        // Magnet oscillates distance d(t) = 1.6 - 0.85 * sin(w*t) -> B ~ 1 / d^2
        const u = Math.sin(w * t);
        const du = w * Math.cos(w * t);
        const factor = 0.28 + 0.72 * (0.5 + 0.5 * u); // [0.28..1.0]
        phi = phiMax * factor;
        dPhiDt = phiMax * 0.36 * du;
        meta = { magnetPos: 0.5 + 0.5 * u }; // 1 = closest, 0 = farthest
        break;
      }
      case 'rotate_perp_B': {
        const ang = w * t;
        phi = phiMax * Math.cos(ang);
        dPhiDt = -phiMax * w * Math.sin(ang);
        meta = { angleRad: ang };
        break;
      }
      case 'rotate_para_B': {
        phi = phiMax; // n || B always, loop rotates in its own plane!
        dPhiDt = 0;
        meta = { angleRad: w * t };
        break;
      }
      case 'translate_uniform': {
        phi = phiMax;
        dPhiDt = 0;
        meta = { shiftFrac: 0.5 + 0.42 * Math.sin(w * t) };
        break;
      }
      case 'enter_exit_region': {
        // Frame moves continuously from left (outside) -> inside -> right (outside) over 0..4s
        const cyc = (t % 4.0) / 4.0; // 0..1
        // xLeft in [-0.35 .. 1.05], field box in [0.22 .. 0.78], frame width = 0.28
        const xLeft = -0.1 + cyc * 0.92;
        const fw = 0.26;
        const overlap = Math.max(0, Math.min(xLeft + fw, 0.78) - Math.max(xLeft, 0.22));
        const frac = overlap / fw;
        const speedX = 0.92 / 4.0;
        let dFracDt = 0;
        if (xLeft + fw > 0.22 && xLeft < 0.22) dFracDt = speedX / fw;
        else if (xLeft + fw > 0.78 && xLeft < 0.78) dFracDt = -speedX / fw;
        phi = phiMax * frac;
        dPhiDt = phiMax * dFracDt;
        meta = { xLeft, fw, overlapFrac: frac };
        break;
      }
      case 'deform_area': {
        const areaFrac = 0.65 + 0.35 * Math.cos(w * t);
        phi = phiMax * areaFrac;
        dPhiDt = -phiMax * 0.35 * w * Math.sin(w * t);
        meta = { areaFrac };
        break;
      }
      case 'electromagnet_rheostat': {
        const iFrac = 0.55 + 0.45 * Math.sin(w * t);
        phi = phiMax * iFrac;
        dPhiDt = phiMax * 0.45 * w * Math.cos(w * t);
        meta = { iFrac };
        break;
      }
      case 'spin_magnet_axis': {
        phi = phiMax * 0.75;
        dPhiDt = 0;
        meta = { spinRad: w * t };
        break;
      }
      default: {
        phi = phiMax; dPhiDt = 0;
      }
    }
    const ec = (-dPhiDt) || 0; // Faraday's Law: e_c = -dΦ/dt (V), normalize -0 to +0
    const info = FLUX_CASES[caseId] || FLUX_CASES.magnet_move;
    return {
      caseId, info, t, phi, phiMax, ec,
      phi_mWb: phi * 1000,
      ec_V: ec,
      isActiveEmf: Math.abs(ec) > 1e-3,
      meta
    };
  }

  /** Bài 16: Sliding Conducting Rod in uniform B-field (e_c = B*l*v, I_c = e_c/R, F_ret = B*I_c*l) */
  function evalSlidingRod(B_T, L_m, v_ms, R_ohm) {
    const B = Core.clamp(B_T, 0.05, 3.0);
    const L = Core.clamp(L_m, 0.1, 2.0);
    const v = Core.clamp(v_ms, -15, 15);
    const R = Core.clamp(R_ohm, 0.5, 50);
    const ec = B * L * Math.abs(v);
    const Ic = ec / R;
    const F_lenz = B * Ic * L;
    const P_joule = Ic * Ic * R;
    return { B, L, v, R, ec, Ic, F_lenz, P_joule };
  }

  /** Bài 17: AC Generator (Φ = Φ0 cos(wt), e = E0 sin(wt)) */
  function evalACGenerator(N, B_T, S_cm2, freqHz, tSec, R_load = 50) {
    const turns = Math.max(1, Math.round(N));
    const B = Core.clamp(B_T, 0.05, 2.0);
    const S = Core.clamp(S_cm2, 10, 500) * 1e-4;
    const f = Core.clamp(freqHz, 0.5, 100);
    const omega = Core.TWO_PI * f;
    const phi0 = turns * B * S;
    const E0 = omega * phi0;
    const E_rms = E0 / Math.SQRT2;
    const I0 = E0 / Math.max(1, R_load);
    const I_rms = I0 / Math.SQRT2;
    const phase = omega * Core.safeNum(tSec, 0);
    const phi = phi0 * Math.cos(phase);
    const e = E0 * Math.sin(phase);
    const i = e / Math.max(1, R_load);
    return { turns, B, S, f, T: 1 / f, omega, phi0, E0, E_rms, I0, I_rms, phase, phi, e, i };
  }

  /** Bài 18: Transformer & Power Transmission Line */
  function evalTransformer(U1_V, N1, N2, R_load = 100, eff = 1.0) {
    const u1 = Core.clamp(U1_V, 10, 500000);
    const n1 = Math.max(10, Math.round(N1));
    const n2 = Math.max(10, Math.round(N2));
    const H = Core.clamp(eff, 0.6, 1.0);
    const k = n2 / n1;
    const U2 = u1 * k;
    const I2 = U2 / Math.max(1, R_load);
    const P2 = U2 * I2;
    const P1 = P2 / H;
    const I1 = P1 / u1;
    return { U1: u1, U2, N1: n1, N2: n2, k, I1, I2, P1, P2, H, isStepUp: n2 > n1 };
  }

  function evalPowerGrid(P_MW, U_kV, R_line_ohm) {
    const P = Core.clamp(P_MW, 1, 500) * 1e6;
    const U = Core.clamp(U_kV, 5, 500) * 1e3;
    const R = Core.clamp(R_line_ohm, 1, 200);
    const I = P / U;
    const dP = Math.min(P, I * I * R);
    const eff = Math.max(0, 1 - dP / P);
    return { P_MW: P / 1e6, U_kV: U / 1e3, R, I_A: I, dP_MW: dP / 1e6, effPct: eff * 100 };
  }

  return {
    FLUX_CASES,
    evalBSource,
    evalMagneticForce,
    evalCurrentBalance,
    evalHangingWire,
    evalLorentzCircle,
    evalFluxCase,
    evalSlidingRod,
    evalACGenerator,
    evalTransformer,
    evalPowerGrid
  };
});
