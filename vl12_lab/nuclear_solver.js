/**
 * NKPdf VL12 Physics Lab — Chapter IV Nuclear Physics Solver (Bài 21–25 SGK KNTT)
 * Rutherford alpha scattering trajectories, nuclear radius R = 1.2e-15 A^(1/3),
 * mass defect Δm, binding energy E_lk & E_lkr(A) curve, reaction Q-value,
 * radioactivity (ray deflection in E/B fields, N(t) = N0 * 2^(-t/T), C-14 dating),
 * fission chain reaction (neutron multiplication k) & nuclear power fuel consumption!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKVL12NuclearSolver = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  /** Official textbook nuclide table (atomic mass in amu for exact Δm, E_lk, E_lkr) */
  const NUCLIDES = [
    { sym: '²₁H', name: 'Đơteri', Z: 1, A: 2, mass: 2.01355 },
    { sym: '³₁H', name: 'Triti', Z: 1, A: 3, mass: 3.01550 },
    { sym: '⁴₂He', name: 'Hêli-4', Z: 2, A: 4, mass: 4.00151 },
    { sym: '⁶₃Li', name: 'Liti-6', Z: 3, A: 6, mass: 6.01348 },
    { sym: '¹²₆C', name: 'Cacbon-12', Z: 6, A: 12, mass: 11.99671 },
    { sym: '¹⁶₈O', name: 'Ôxi-16', Z: 8, A: 16, mass: 15.99053 },
    { sym: '²⁷₁₃Al', name: 'Nhôm-27', Z: 13, A: 27, mass: 26.97439 },
    { sym: '⁵⁶₂₆Fe', name: 'Sắt-56 (Bền nhất)', Z: 26, A: 56, mass: 55.92068 },
    { sym: '⁹⁸₄₂Mo', name: 'Molipđen-98', Z: 42, A: 98, mass: 97.88255 },
    { sym: '¹⁴¹₅₆Ba', name: 'Bari-141', Z: 56, A: 141, mass: 140.88354 },
    { sym: '²⁰⁶₈₂Pb', name: 'Chì-206', Z: 82, A: 206, mass: 205.92949 },
    { sym: '²³⁵₉₂U', name: 'Urani-235', Z: 92, A: 235, mass: 234.99342 },
    { sym: '²³⁸₉₂U', name: 'Urani-238', Z: 92, A: 238, mass: 238.00032 }
  ];

  const ISOTOPES_DECAY = {
    C14: { name: 'Cacbon-14 (Định tuổi cổ vật)', sym: '¹⁴₆C → ¹⁴₇N + β⁻', T: 5730, unit: 'năm', mode: 'β⁻' },
    Po210: { name: 'Pôlôni-210 (Phóng xạ α)', sym: '²¹⁰₈₄Po → ²⁰⁶₈₂Pb + α', T: 138, unit: 'ngày', mode: 'α' },
    I131: { name: 'Iôt-131 (Điều trị tuyến giáp)', sym: '¹³¹₅₃I → ¹³¹₅₄Xe + β⁻', T: 8.0, unit: 'ngày', mode: 'β⁻' },
    Tc99m: { name: 'Technetium-99m (Chẩn đoán SPECT)', sym: '⁹⁹ᵐ₄₃Tc → ⁹⁹₄₃Tc + γ', T: 6.0, unit: 'giờ', mode: 'γ' },
    Rn222: { name: 'Rađôn-222 (SGK H.23.5)', sym: '²²²₈₆Rn → ²¹⁸₈₄Po + α', T: 3.8, unit: 'ngày', mode: 'α' }
  };

  /** Bài 21: Rutherford scattering deflection angle: tan(θ/2) = D_min / (2b) */
  function evalRutherfordAngle(impactParam, dMin = 1.0) {
    const b = Math.abs(Core.safeNum(impactParam, 1));
    if (b < 1e-6) return { thetaRad: Math.PI, thetaDeg: 180 };
    const thetaRad = 2 * Math.atan(dMin / (2 * b));
    return { thetaRad, thetaDeg: Core.radToDeg(thetaRad) };
  }

  function evalNucleusRadius(A) {
    const massNum = Math.max(1, Math.round(Core.safeNum(A, 12)));
    const R_fm = 1.2 * Math.cbrt(massNum); // fm (10^-15 m)
    return { A: massNum, R_fm, R_m: R_fm * 1e-15 };
  }

  /** Bài 22: Mass defect & Binding Energy */
  function evalBindingEnergy(nuclide) {
    const n = nuclide || NUCLIDES[2]; // default He-4
    const N = n.A - n.Z;
    const mConstituents = n.Z * Core.M_PROTON + N * Core.M_NEUTRON;
    const dm = Math.max(0, mConstituents - n.mass);
    const Elk = dm * Core.AMU_MEV; // MeV
    const Elkr = Elk / n.A;        // MeV/nucleon
    return { ...n, N, mConstituents, dm, Elk, Elkr };
  }

  const REACTIONS = [
    {
      id: 'dt_fusion',
      name: 'Nhiệt hạch D–T (Tỏa 17,6 MeV)',
      eq: '²₁H + ³₁H → ⁴₂He + ¹₀n',
      mBefore: 2.01355 + 3.01550,
      mAfter: 4.00151 + 1.00866,
      A_before: 5, A_after: 5, Z_before: 2, Z_after: 2
    },
    {
      id: 'u235_fission',
      name: 'Phân hạch U-235 (Tỏa ~200 MeV)',
      eq: '¹₀n + ²³⁵₉₂U → ¹⁴¹₅₆Ba + ⁹²₃₆Kr + 3¹₀n',
      mBefore: 1.00866 + 234.99342,
      mAfter: 140.88354 + 91.89730 + 3 * 1.00866,
      A_before: 236, A_after: 236, Z_before: 92, Z_after: 92
    },
    {
      id: 'alpha_n14',
      name: 'Bắn phá Nitơ (Thu năng lượng)',
      eq: '⁴₂He + ¹⁴₇N → ¹⁷₈O + ¹₁H',
      mBefore: 4.00151 + 13.99923,
      mAfter: 16.99474 + 1.00728,
      A_before: 18, A_after: 18, Z_before: 9, Z_after: 9
    },
    {
      id: 'po210_decay',
      name: 'Phóng xạ α của Po-210 (Tỏa 5,4 MeV)',
      eq: '²¹⁰₈₄Po → ⁴₂He + ²⁰⁶₈₂Pb',
      mBefore: 209.93679,
      mAfter: 4.00151 + 205.92949,
      A_before: 210, A_after: 210, Z_before: 84, Z_after: 84
    }
  ];

  function evalReaction(rxnId) {
    const r = REACTIONS.find((x) => x.id === rxnId) || REACTIONS[0];
    const dm = r.mBefore - r.mAfter;
    const Q_MeV = dm * Core.AMU_MEV;
    return {
      ...r,
      dm,
      Q_MeV,
      isExo: Q_MeV >= 0,
      conserved: r.A_before === r.A_after && r.Z_before === r.Z_after
    };
  }

  /** Bài 23: Radioactive Decay Law N(t) = N0 * 2^(-t/T) & Radiocarbon Dating */
  function evalRadioactiveDecay(N0, T_half, tVal) {
    const n0 = Math.max(1, Core.safeNum(N0, 100));
    const T = Math.max(1e-6, Core.safeNum(T_half, 1));
    const t = Math.max(0, Core.safeNum(tVal, 0));
    const lambda = Math.LN2 / T;
    const fracRemain = Math.pow(2, -t / T);
    const N_remain = n0 * fracRemain;
    const dN_decayed = n0 - N_remain;
    const ratioDaughterParent = fracRemain > 1e-12 ? (1 / fracRemain - 1) : Infinity;
    const H_rel = lambda * N_remain;
    return { N0: n0, T, t, tOverT: t / T, lambda, fracRemain, N_remain, dN_decayed, ratioDaughterParent, H_rel };
  }

  function evalCarbonDating(remainPct, T_c14 = 5730) {
    const frac = Core.clamp(remainPct / 100, 0.005, 1.0);
    const ageYears = -T_c14 * Math.log2(frac);
    return { remainPct: frac * 100, ageYears };
  }

  /** Bài 24: Nuclear Power Plant Fuel Consumption (U-235 fission ~ 200 MeV/fission) */
  function evalNuclearPlant(P_elec_MW, effPct = 33, days = 1, E_fission_MeV = 200) {
    const Pe = Core.clamp(P_elec_MW, 100, 3000) * 1e6; // W
    const H = Core.clamp(effPct / 100, 0.15, 0.6);
    const P_therm = Pe / H;
    const E_1fiss_J = E_fission_MeV * 1e6 * Core.E_CHARGE;
    const fissionsPerSec = P_therm / E_1fiss_J;
    const sec = Math.max(1, days) * 86400;
    const totalFissions = fissionsPerSec * sec;
    const molU235 = totalFissions / Core.N_AVOGADRO;
    const massU235_kg = molU235 * 0.235;
    return { P_elec_MW: Pe / 1e6, P_therm_MW: P_therm / 1e6, H, fissionsPerSec, massU235_kg, massU235_g: massU235_kg * 1000 };
  }

  return {
    NUCLIDES,
    ISOTOPES_DECAY,
    REACTIONS,
    evalRutherfordAngle,
    evalNucleusRadius,
    evalBindingEnergy,
    evalReaction,
    evalRadioactiveDecay,
    evalCarbonDating,
    evalNuclearPlant
  };
});
