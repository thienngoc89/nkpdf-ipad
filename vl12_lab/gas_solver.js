/**
 * NKPdf VL12 Physics Lab — Chapter II Ideal Gas Solver (Bài 8–13 SGK KNTT)
 * Kinetic theory (p = 2/3 μ E_d, E_d = 3/2 k_B T, v_rms), Boyle's Law, Charles's Law,
 * Ideal Gas State Equation & 3-axis Thermodynamic Cycles (p-V, V-T, p-T + A, Q, ΔU),
 * Mercury-column glass tube (rotatable angle α), U-tube, rising air bubble & hot-air balloon!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKVL12GasSolver = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const GAS_SPECIES = {
    H2: { name: 'Hiđrô (H₂)', M: 0.002, dof: 5, color: '#38BDF8' },
    He: { name: 'Hêli (He)', M: 0.004, dof: 3, color: '#FACC15' },
    N2: { name: 'Nitơ (N₂)', M: 0.028, dof: 5, color: '#4ADE80' },
    O2: { name: 'Ôxi (O₂)', M: 0.032, dof: 5, color: '#FB923C' },
    CO2: { name: 'Cacbon đioxit (CO₂)', M: 0.044, dof: 6, color: '#C084FC' }
  };

  /** Bài 8 & 12: Kinetic Theory of Ideal Gases */
  function evalKineticGas(speciesKey, T_K, nMol, V_L) {
    const sp = GAS_SPECIES[speciesKey] || GAS_SPECIES.O2;
    const T = Core.clamp(T_K, 50, 1200);
    const n = Core.clamp(nMol, 0.05, 5.0);
    const Vm3 = Core.clamp(V_L, 0.5, 50) * 1e-3;
    const N = n * Core.N_AVOGADRO;
    const mu = N / Vm3; // molecules / m^3
    const Ed = 1.5 * Core.K_BOLTZ * T; // J (average translational KE)
    const pPa = (2 / 3) * mu * Ed; // identically equals nRT / V!
    const pAtm = pPa / 101325;
    const vRms = Math.sqrt((3 * Core.R_GAS * T) / sp.M); // m/s
    const rho = (n * sp.M) / Vm3; // kg/m^3
    return { sp, T, tC: T - 273, n, V_L: Vm3 * 1000, Vm3, N, mu, Ed, pPa, pAtm, vRms, rho };
  }

  /** Bài 9: Boyle's Law (p1*V1 = p2*V2 = nRT) */
  function evalBoyle(V_L, T_K, nMol = 0.2) {
    const V = Core.clamp(V_L, 0.8, 10.0);
    const T = Core.clamp(T_K, 150, 800);
    const n = Core.clamp(nMol, 0.05, 2.0);
    const pPa = (n * Core.R_GAS * T) / (V * 1e-3);
    const pAtm = pPa / 101325;
    const pBar = pPa / 1e5; // 10^5 Pa (SGK Bảng 9.1 uses 10^5 Pa!)
    return { V, invV: 1 / V, T, tC: T - 273, n, pPa, pAtm, pBar, pV_barL: pBar * V };
  }

  /** Bài 10: Charles's Law (V / T = nR / p = const) */
  function evalCharles(tC, pBar = 1.0, nMol = 0.15) {
    const tc = Core.clamp(tC, -250, 300);
    const T = Math.max(10, tc + 273);
    const pPa = Core.clamp(pBar, 0.4, 4.0) * 1e5;
    const n = Core.clamp(nMol, 0.05, 1.0);
    const V_L = ((n * Core.R_GAS * T) / pPa) * 1000;
    const V0_L = ((n * Core.R_GAS * 273) / pPa) * 1000;
    return { tC: tc, T, pBar: pPa / 1e5, V_L, V0_L, slope: V0_L / 273 };
  }

  /**
   * Bài 11 & 13: Closed Thermodynamic Cycle across (p-V), (V-T), (p-T) with exact work A, Q, ΔU!
   * Supports 3 classic exam cycles:
   *  - 'rect': (1)->(2) isobaric expansion, (2)->(3) isochoric cooling, (3)->(4) isobaric compression, (4)->(1) isochoric heating
   *  - 'tri_iso': (1)->(2) isothermal expansion, (2)->(3) isobaric compression, (3)->(1) isochoric heating
   *  - 'tri_cool': (1)->(2) isochoric heating, (2)->(3) isobaric expansion, (3)->(1) isothermal compression (approx linear V-T)
   */
  function evalGasCycle(preset, p1Bar = 2.0, V1L = 2.0, V2L = 6.0, pLowBar = 1.0, nMol = 0.2) {
    const p1 = Core.clamp(p1Bar, 1.2, 5.0);
    const pLow = Core.clamp(pLowBar, 0.5, p1 - 0.3);
    const V1 = Core.clamp(V1L, 1.0, 5.0);
    const V2 = Core.clamp(V2L, V1 + 1.0, 10.0);
    const n = Core.clamp(nMol, 0.05, 1.0);
    const toT = (pB, vL) => (pB * 1e5 * vL * 1e-3) / (n * Core.R_GAS);

    const states = [];
    const legs = []; // { from, to, type: 'isobar'|'isochor'|'isotherm', W_gas_J, A_sys_J, dU_J, Q_J }
    // Monatomic ideal gas Cv = 1.5 R so ΔU = 1.5 n R ΔT
    const Cv = 1.5 * Core.R_GAS;

    if (preset === 'tri_iso') {
      // (1): (p1, V1) -> isothermal -> (2): (p2=p1*V1/V2, V2) -> isobaric -> (3): (p2, V1) -> isochoric -> (1)
      const T1 = toT(p1, V1);
      const p2 = (p1 * V1) / V2;
      const T3 = toT(p2, V1);
      states.push(
        { id: 1, p: p1, V: V1, T: T1 },
        { id: 2, p: p2, V: V2, T: T1 },
        { id: 3, p: p2, V: V1, T: T3 }
      );
      const W12 = p1 * 1e5 * V1 * 1e-3 * Math.log(V2 / V1); // gas does positive work
      const W23 = p2 * 1e5 * (V1 - V2) * 1e-3; // negative (compression)
      const W31 = 0;
      const dU12 = 0;
      const dU23 = n * Cv * (T3 - T1);
      const dU31 = n * Cv * (T1 - T3);
      // SGK VL12 sign convention: A_sys = -W_gas (work done ON gas), Q = dU - A_sys = dU + W_gas
      legs.push(
        { from: 0, to: 1, type: 'isotherm', label: '1→2 Đẳng nhiệt', A: -W12, dU: dU12, Q: dU12 + W12 },
        { from: 1, to: 2, type: 'isobar', label: '2→3 Đẳng áp', A: -W23, dU: dU23, Q: dU23 + W23 },
        { from: 2, to: 0, type: 'isochor', label: '3→1 Đẳng tích', A: -W31, dU: dU31, Q: dU31 + W31 }
      );
    } else {
      // Rectangular 4-state cycle: (1)(p1,V1) -> isobar (2)(p1,V2) -> isochor (3)(pLow,V2) -> isobar (4)(pLow,V1) -> isochor (1)
      const T1 = toT(p1, V1), T2 = toT(p1, V2), T3 = toT(pLow, V2), T4 = toT(pLow, V1);
      states.push(
        { id: 1, p: p1, V: V1, T: T1 },
        { id: 2, p: p1, V: V2, T: T2 },
        { id: 3, p: pLow, V: V2, T: T3 },
        { id: 4, p: pLow, V: V1, T: T4 }
      );
      const addLeg = (i, j, type, label) => {
        const s0 = states[i], s1 = states[j];
        const Wg = type === 'isobar' ? s0.p * 1e5 * (s1.V - s0.V) * 1e-3 : 0;
        const dU = n * Cv * (s1.T - s0.T);
        legs.push({ from: i, to: j, type, label, A: -Wg, dU, Q: dU + Wg });
      };
      addLeg(0, 1, 'isobar', '1→2 Đẳng áp');
      addLeg(1, 2, 'isochor', '2→3 Đẳng tích');
      addLeg(2, 3, 'isobar', '3→4 Đẳng áp');
      addLeg(3, 0, 'isochor', '4→1 Đẳng tích');
    }

    const netWorkByGas = legs.reduce((acc, lg) => acc - lg.A, 0);
    const Qabsorbed = legs.reduce((acc, lg) => acc + (lg.Q > 0 ? lg.Q : 0), 0);
    const efficiency = Qabsorbed > 1e-6 ? netWorkByGas / Qabsorbed : 0;
    return { states, legs, netWorkByGas, Qabsorbed, efficiency };
  }

  /**
   * Bài 9 & 13 Classic Exam Solvers:
   *  1. Rotatable Mercury-Column Glass Tube (tiltDeg: +90 upright open up, 0 horizontal, -90 inverted open down)
   *  2. Rising Air Bubble in lake (depthM -> radius ratio)
   *  3. Hot-Air Balloon (T_in > T_out buoyancy lift force!)
   */
  function evalMercuryTube(p0CmHg, hHgCm, lHorizCm, tiltDeg) {
    const p0 = Core.clamp(p0CmHg, 70, 80); // 76 cmHg
    const h = Core.clamp(hHgCm, 4, 30);
    const l0 = Core.clamp(lHorizCm, 10, 40);
    const rad = Core.degToRad(Core.clamp(tiltDeg, -90, 90));
    // tiltDeg = +90 (open end UP) => p = p0 + h; tiltDeg = 0 (horizontal) => p = p0; tiltDeg = -90 (open end DOWN) => p = p0 - h
    const pGas = p0 + h * Math.sin(rad);
    const lGas = (p0 * l0) / Math.max(10, pGas);
    return { p0, h, l0, tiltDeg, pGas, lGas };
  }

  function evalAirBubble(depthM, p0Pa = 1e5, rhoWater = 1000, g = 10, rBottomMm = 2.0) {
    const H = Core.clamp(depthM, 0, 50);
    const pBottom = p0Pa + rhoWater * g * H;
    const volRatio = pBottom / p0Pa;
    const radRatio = Math.cbrt(volRatio);
    return { depthM: H, pBottom, pSurface: p0Pa, volRatio, radRatio, rSurfaceMm: rBottomMm * radRatio };
  }

  function evalHotAirBalloon(V_m3, tOutC, tInC, p0Pa = 101325, M_air = 0.029) {
    const V = Core.clamp(V_m3, 50, 2000);
    const Tout = Core.clamp(tOutC, -10, 45) + 273;
    const Tin = Core.clamp(tInC, tOutC + 1, 200) + 273;
    const rhoOut = (p0Pa * M_air) / (Core.R_GAS * Tout);
    const rhoIn = (p0Pa * M_air) / (Core.R_GAS * Tin);
    const liftKg = V * (rhoOut - rhoIn); // max payload + envelope mass lifted
    return { V, Tout, Tin, rhoOut, rhoIn, liftKg, liftN: liftKg * 9.8 };
  }

  return {
    GAS_SPECIES,
    evalKineticGas,
    evalBoyle,
    evalCharles,
    evalGasCycle,
    evalMercuryTube,
    evalAirBubble,
    evalHotAirBalloon
  };
});
