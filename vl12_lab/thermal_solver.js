/**
 * NKPdf VL12 Physics Lab — Chapter I Thermal Physics Solver (Bài 1–7 SGK KNTT)
 * Exact 5-stage heating curve, First Law ΔU = A + Q & Joule paddle wheel,
 * temperature scale conversions (°C / K / °F / custom miscalibrated thermometer X),
 * SGK calorimetry labs (c, λ, L), and thermal equilibrium with ice melting.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKVL12ThermalSolver = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const SUBSTANCES = {
    water: { name: 'Nước / Nước đá', tMelt: 0, tBoil: 100, cSolid: 2100, cLiquid: 4200, cGas: 2000, lambda: 3.34e5, L: 2.26e6 },
    aluminum: { name: 'Nhôm (Al)', tMelt: 660, tBoil: 2470, cSolid: 880, cLiquid: 1080, cGas: 900, lambda: 4.0e5, L: 1.05e7 },
    copper: { name: 'Đồng (Cu)', tMelt: 1085, tBoil: 2562, cSolid: 380, cLiquid: 495, cGas: 400, lambda: 1.8e5, L: 4.73e6 },
    lead: { name: 'Chì (Pb)', tMelt: 327, tBoil: 1749, cSolid: 130, cLiquid: 145, cGas: 130, lambda: 0.25e5, L: 8.5e5 }
  };

  /** First Law of Thermodynamics (SGK VL12 KNTT sign convention): ΔU = A + Q */
  function evalFirstLaw(A, Q) {
    const a = Core.safeNum(A, 0);
    const q = Core.safeNum(Q, 0);
    const dU = a + q;
    const qLabel = q > 0 ? 'Hệ NHẬN nhiệt lượng (Q > 0)' : (q < 0 ? 'Hệ TRUYỀN nhiệt ra ngoài (Q < 0)' : 'Đoạn nhiệt (Q = 0)');
    const aLabel = a > 0 ? 'Hệ NHẬN công (A > 0)' : (a < 0 ? 'Hệ THỰC HIỆN công (A < 0)' : 'Không trao đổi công (A = 0)');
    const uLabel = dU > 0 ? 'Nội năng TĂNG (ΔU > 0)' : (dU < 0 ? 'Nội năng GIẢM (ΔU < 0)' : 'Nội năng KHÔNG ĐỔI (ΔU = 0)');
    return { A: a, Q: q, dU, qLabel, aLabel, uLabel };
  }

  /** Joule's Paddle Wheel Experiment (Hình 2.5 SGK): W = n * m * g * h => Δt = W / (m_water * c) */
  function evalJouleExp(mWeightKg, dropHeightM, mWaterKg, drops = 10, g = 9.8, cWater = 4200) {
    const mw = Core.clamp(mWeightKg, 1, 50);
    const h = Core.clamp(dropHeightM, 0.5, 5);
    const mn = Core.clamp(mWaterKg, 0.1, 5);
    const n = Math.max(1, Math.round(Core.safeNum(drops, 10)));
    const workJ = n * mw * g * h;
    const deltaT = workJ / (mn * cWater);
    return { workJ, deltaT, mw, h, mn, drops: n };
  }

  /** Temperature scales (°C <-> K <-> °F <-> custom linear thermometer X) */
  function evalTempScales(tC, exactZero = false, x0 = 5, x100 = 85) {
    const c = Core.clamp(Core.safeNum(tC, 25), -273.15, 500);
    const offset = exactZero ? 273.15 : 273;
    const K = Math.max(0, c + offset);
    const F = 1.8 * c + 32;
    const X = x0 + (c / 100) * (x100 - x0);
    return { C: c, K, F, X, offset, x0, x100 };
  }

  function convertXToC(xVal, x0, x100) {
    const span = x100 - x0;
    if (Math.abs(span) < 1e-6) return 0;
    return 100 * (xVal - x0) / span;
  }

  /**
   * 5-Stage Heating Curve for substance starting at tStartC receiving total heat Q_J (in Joules).
   * Exact piecewise phase computation: Solid -> Melting -> Liquid -> Boiling -> Vapor.
   */
  function evalHeatingCurve(substanceKey, massKg, tStartC, Q_J) {
    const sub = SUBSTANCES[substanceKey] || SUBSTANCES.water;
    const m = Core.clamp(Core.safeNum(massKg, 0.2), 0.02, 5.0);
    const t0 = Core.clamp(Core.safeNum(tStartC, -20), -100, sub.tMelt - 1);
    const Q = Math.max(0, Core.safeNum(Q_J, 0));

    const Q1 = m * sub.cSolid * (sub.tMelt - t0);
    const Q2 = m * sub.lambda;
    const Q3 = m * sub.cLiquid * (sub.tBoil - sub.tMelt);
    const Q4 = m * sub.L;
    const Q5 = m * sub.cGas * 40; // heat vapor +40°C above boiling point

    const pts = [
      { q: 0, t: t0, stage: 'Rắn' },
      { q: Q1, t: sub.tMelt, stage: 'Bắt đầu nóng chảy' },
      { q: Q1 + Q2, t: sub.tMelt, stage: 'Nóng chảy hoàn toàn' },
      { q: Q1 + Q2 + Q3, t: sub.tBoil, stage: 'Bắt đầu sôi' },
      { q: Q1 + Q2 + Q3 + Q4, t: sub.tBoil, stage: 'Hóa hơi hoàn toàn' },
      { q: Q1 + Q2 + Q3 + Q4 + Q5, t: sub.tBoil + 40, stage: 'Hơi quá nhiệt' }
    ];

    let T = t0, phase = 'Thể rắn', solidFrac = 1, liquidFrac = 0, gasFrac = 0;
    if (Q <= Q1) {
      T = t0 + Q / (m * sub.cSolid);
      phase = 'Thể rắn (tăng nhiệt độ)';
    } else if (Q <= Q1 + Q2) {
      T = sub.tMelt;
      liquidFrac = (Q - Q1) / Math.max(1, Q2);
      solidFrac = 1 - liquidFrac;
      phase = `Đang nóng chảy (${Math.round(liquidFrac * 100)}% lỏng)`;
    } else if (Q <= Q1 + Q2 + Q3) {
      T = sub.tMelt + (Q - Q1 - Q2) / (m * sub.cLiquid);
      solidFrac = 0; liquidFrac = 1;
      phase = 'Thể lỏng (tăng nhiệt độ)';
    } else if (Q <= Q1 + Q2 + Q3 + Q4) {
      T = sub.tBoil;
      gasFrac = (Q - Q1 - Q2 - Q3) / Math.max(1, Q4);
      solidFrac = 0; liquidFrac = 1 - gasFrac;
      phase = `Đang sôi / Hóa hơi (${Math.round(gasFrac * 100)}% hơi)`;
    } else {
      T = sub.tBoil + (Q - Q1 - Q2 - Q3 - Q4) / (m * sub.cGas);
      solidFrac = 0; liquidFrac = 0; gasFrac = 1;
      phase = 'Thể hơi (tăng nhiệt độ)';
    }

    return {
      sub, m, t0, Q, QTotal: Q1 + Q2 + Q3 + Q4 + Q5,
      Q1, Q2, Q3, Q4, Q5, pts,
      T, phase, solidFrac, liquidFrac, gasFrac
    };
  }

  /**
   * Thermal Equilibrium Solver with Ice Melting (SGK Bài 4–7):
   * Mix mIce (kg) at tIce (<= 0°C) with mWater (kg) at tWater (> 0°C).
   */
  function solveIceWaterBalance(mIceKg, tIceC, mWaterKg, tWaterC) {
    const mi = Core.clamp(mIceKg, 0.02, 5);
    const ti = Core.clamp(tIceC, -40, 0);
    const mw = Core.clamp(mWaterKg, 0.05, 10);
    const tw = Core.clamp(tWaterC, 1, 100);
    const cIce = 2100, cW = 4200, lam = 3.34e5;

    const QwarmIce = mi * cIce * (0 - ti);
    const QmeltAll = mi * lam;
    const QcoolWater = mw * cW * (tw - 0);

    if (QcoolWater >= QwarmIce + QmeltAll) {
      const rem = QcoolWater - QwarmIce - QmeltAll;
      const tEq = rem / ((mi + mw) * cW);
      return {
        caseType: 'all_melted',
        tEq,
        mIceRemain: 0,
        mWaterFinal: mi + mw,
        QwarmIce, QmeltAll, QcoolWater,
        desc: `Đá tan HOÀN TOÀN → Nước ở ${Core.fmtVi(tEq, 2)} °C`
      };
    } else if (QcoolWater >= QwarmIce) {
      const mMelted = (QcoolWater - QwarmIce) / lam;
      return {
        caseType: 'partial_melt',
        tEq: 0,
        mIceRemain: Math.max(0, mi - mMelted),
        mWaterFinal: mw + mMelted,
        mMelted,
        QwarmIce, QmeltAll, QcoolWater,
        desc: `Đá tan MỘT PHẦN (${Core.fmtVi(mMelted * 1000, 1)} g) → Hỗn hợp ở 0 °C (còn ${Core.fmtVi((mi - mMelted) * 1000, 1)} g đá)`
      };
    } else {
      const Qfreeze = mw * lam;
      if (QwarmIce <= QcoolWater + Qfreeze) {
        const mFrozen = (QwarmIce - QcoolWater) / lam;
        return {
          caseType: 'partial_freeze',
          tEq: 0,
          mIceRemain: mi + mFrozen,
          mWaterFinal: Math.max(0, mw - mFrozen),
          QwarmIce, QmeltAll, QcoolWater,
          desc: `Nước đông đặc một phần (${Core.fmtVi(mFrozen * 1000, 1)} g) → Hỗn hợp ở 0 °C`
        };
      }
      const tEq = -(QwarmIce - QcoolWater - Qfreeze) / ((mi + mw) * cIce);
      return {
        caseType: 'all_frozen',
        tEq,
        mIceRemain: mi + mw,
        mWaterFinal: 0,
        QwarmIce, QmeltAll, QcoolWater,
        desc: `Đông đặc hoàn toàn thành đá ở ${Core.fmtVi(tEq, 2)} °C`
      };
    }
  }

  /**
   * 3-in-1 SGK Calorimetry Experiment Simulator (Bài 4: c, Bài 5: λ, Bài 6: L)
   */
  function evalCalorimetryLab(labType, params, tauSec) {
    const p = params || {};
    const P = Core.clamp(p.powerW, 5, 1000);
    const eff = Core.clamp(p.efficiency, 0.5, 1.0); // thermal efficiency H
    const P_eff = P * eff;
    const m = Core.clamp(p.massKg, 0.05, 1.0);
    const tau = Math.max(0, Core.safeNum(tauSec, 0));

    if (labType === 'measure_c') {
      // Bài 4: Nước đun từ t0 = 25°C, c_true = 4200 J/(kg.K)
      const cTrue = 4200;
      const t0 = 25.0;
      const tCur = Math.min(99, t0 + (P_eff * tau) / (m * cTrue));
      const cMeasured = (P * tau) / Math.max(1e-6, m * (tCur - t0));
      return {
        labType, P, eff, m, tau, t0, tCur,
        cTrue,
        measuredVal: tau > 1 ? cMeasured : cTrue / eff,
        unit: 'J/(kg·K)',
        formula: 'c = P·Δτ / (m·Δt)'
      };
    }
    if (labType === 'measure_lambda') {
      // Bài 5: Nước đá ở 0°C tan hết sau tauMelt = m*lambda / P_eff, sau đó tăng nhiệt độ
      const lamTrue = 3.34e5;
      const tauMelt = (m * lamTrue) / P_eff;
      const tCur = tau <= tauMelt ? 0 : Math.min(40, (P_eff * (tau - tauMelt)) / (m * 4200));
      const meltedFrac = Core.clamp(tau / Math.max(1, tauMelt), 0, 1);
      const lamMeasured = (P * tauMelt) / m;
      return {
        labType, P, eff, m, tau, tauMelt, tCur, meltedFrac,
        lamTrue,
        measuredVal: lamMeasured,
        unit: 'J/kg',
        formula: 'λ = P·τ_M / m'
      };
    }
    // Bài 6: Đo nhiệt hóa hơi riêng L của nước sôi 100°C trên cân điện tử
    const LTrue = 2.26e6;
    const dmEvap = Math.min(m * 0.85, (P_eff * tau) / LTrue);
    const mRemain = m - dmEvap;
    const LMeasured = dmEvap > 1e-6 ? (P * tau) / dmEvap : LTrue / eff;
    return {
      labType: 'measure_L', P, eff, m, tau, tCur: 100,
      dmEvap, mRemain, LTrue,
      measuredVal: LMeasured,
      unit: 'J/kg',
      formula: 'L = P·τ / Δm'
    };
  }

  return {
    SUBSTANCES,
    evalFirstLaw,
    evalJouleExp,
    evalTempScales,
    convertXToC,
    evalHeatingCurve,
    solveIceWaterBalance,
    evalCalorimetryLab
  };
});
