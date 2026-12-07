/**
 * NKPdf Dynamics Lab — Phase 5 Model S05: Hệ vật nối dây trên mặt phẳng ngang
 * Bao phủ đầy đủ các dạng bài toán chuẩn Vật lí 10:
 *  - D19: Hai vật nối dây trên mặt ngang (kéo ngang hoặc kéo chếch góc β, có/không ma sát)
 *  - D26 (liên kết dây): Ba vật nối dây liên tiếp (tách rõ lực căng từng dây T₁, T₂)
 *  - D43: Hai vật đang chuyển động thì dây đứt (tức thì hoặc hẹn giờ t_cắt; 2 vật tách PT độc lập!)
 *  - D36* (liên kết): Kiểm tra giới hạn lực căng tối đa T ≤ T_max (tự đứt dây khi T > T_max)
 *
 * Đặc tả khoa học:
 *  - Giải chính xác ma sát nghỉ theo lan truyền lực từ vật dẫn đầu về sau (KHÔNG mặc định Fmsn = μₙN!).
 *  - Kiểm tra điều kiện dây không đẩy (T ≥ 0); nếu dây chùng tự tách cụm độc lập.
 *  - Khi cắt/đứt dây tại t_cắt: tách bước chính xác tại t = t_cắt, cập nhật T → 0 tức thì,
 *    vật sau giảm tốc độc lập (a₁ = -μ₁g đến dừng hẳn v₁ = 0), vật trước tăng tốc mạnh hơn!
 *  - Không vẽ chấm tròn trắng trước đầu lực, không vẽ chữ khối lượng giữa vật;
 *    mọi nhãn lực (P₁, N₁, Fms₁, T₁, T₁', P₂, N₂, F, ...) đều kéo tự do quanh đầu mũi tên & chạy theo từng vật!
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKDynamicsCore) || (typeof require === 'function' ? require('../core.js') : null),
    root ? root.NKDynamicsRenderer : null
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKDynamicsModels = root.NKDynamicsModels || {};
    root.NKDynamicsModels.s05_connected_flat = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Renderer) {
  'use strict';

  const STRING_SEP_M = 2.6; // Khoảng cách tâm giữa 2 vật nối dây (m)
  const SUB_NUM = ['₁', '₂', '₃'];
  const BLOCK_COLORS = [
    { fill: '#2563EB', stroke: '#93C5FD' }, // m₁: Blue
    { fill: '#0D9488', stroke: '#5EEAD4' }, // m₂: Teal
    { fill: '#D97706', stroke: '#FCD34D' }  // m₃: Amber
  ];

  const PRESETS = {
    D19_a: {
      code: 'D19_a',
      label: 'D19 2 vật ngang',
      title: 'D19: Hai vật nối dây kéo ngang trên mặt phẳng ngang',
      params: {
        blockCount: 2, m1: 2, m2: 3, m3: 5,
        F: 20, betaDeg: 0, mu: 0.2, individualMu: false, mu1: 0.2, mu2: 0.2, mu3: 0.2,
        g: 10, autoCutTime: 0, enableTmax: false, tMax: 12,
        trackLenM: 28, showForces: true, showTensionPair: true, showDecomp: false, showGraph: false, graphType: 'vt'
      }
    },
    D19_b: {
      code: 'D19_b',
      label: 'D19 Kéo chếch β',
      title: 'D19: Hai vật nối dây — kéo chếch góc β',
      params: {
        blockCount: 2, m1: 2, m2: 3, m3: 5,
        F: 25, betaDeg: 30, mu: 0.2, individualMu: false, mu1: 0.2, mu2: 0.2, mu3: 0.2,
        g: 10, autoCutTime: 0, enableTmax: false, tMax: 12,
        trackLenM: 28, showForces: true, showTensionPair: true, showDecomp: true, showGraph: false, graphType: 'vt'
      }
    },
    D26: {
      code: 'D26',
      label: 'D26 3 vật (T₁,T₂)',
      title: 'D26: Ba vật nối dây liên tiếp — lực căng T₁, T₂',
      params: {
        blockCount: 3, m1: 2, m2: 3, m3: 5,
        F: 40, betaDeg: 0, mu: 0.2, individualMu: false, mu1: 0.2, mu2: 0.2, mu3: 0.2,
        g: 10, autoCutTime: 0, enableTmax: false, tMax: 25,
        trackLenM: 32, showForces: true, showTensionPair: true, showDecomp: false, showGraph: false, graphType: 'tt'
      }
    },
    D43: {
      code: 'D43',
      label: 'D43 Đứt dây (t=2s)',
      title: 'D43: Hai vật đang chuyển động thì dây đứt tại t = 2s',
      params: {
        blockCount: 2, m1: 2, m2: 3, m3: 5,
        F: 20, betaDeg: 0, mu: 0.2, individualMu: false, mu1: 0.2, mu2: 0.2, mu3: 0.2,
        g: 10, autoCutTime: 2.0, enableTmax: false, tMax: 12,
        trackLenM: 32, showForces: true, showTensionPair: true, showDecomp: false, showGraph: false, graphType: 'vt'
      }
    },
    D36_s05: {
      code: 'D36_s05',
      label: 'D36* Giới hạn T_max',
      title: 'D36*: Khảo sát lực kéo cực đại để dây không đứt (T ≤ T_max)',
      params: {
        blockCount: 2, m1: 2, m2: 3, m3: 5,
        F: 24, betaDeg: 0, mu: 0.2, individualMu: false, mu1: 0.2, mu2: 0.2, mu3: 0.2,
        g: 10, autoCutTime: 0, enableTmax: true, tMax: 12,
        trackLenM: 28, showForces: true, showTensionPair: true, showDecomp: false, showGraph: false, graphType: 'tt'
      }
    }
  };

  const CONTROL_SCHEMA = [
    { id: 'presets', label: 'Chọn nhanh D19 / D26 / D43 / D36*', defaultBasic: true },
    { id: 'force', label: 'Lực kéo F trên vật dẫn đầu (N)', defaultBasic: true },
    { id: 'masses', label: 'Khối lượng các vật m₁, m₂ (, m₃)', defaultBasic: true },
    { id: 'mu', label: 'Hệ số ma sát μ', defaultBasic: true },
    { id: 'cut_now', label: 'Nút ✂ Cắt / Đứt dây ngay (D43)', defaultBasic: true },
    { id: 'toggles_main', label: 'Bật/Tắt Lực, Tách T/T\', Ẩn KQ, Đồ thị', defaultBasic: true },
    { id: 'block_count', label: 'Số lượng vật (2 vật / 3 vật)', defaultBasic: false },
    { id: 'beta', label: 'Góc lực kéo β (°)', defaultBasic: false },
    { id: 'auto_cut', label: 'Hẹn giờ tự đứt dây t_cắt (s — D43)', defaultBasic: false },
    { id: 'tmax', label: 'Giới hạn căng dây T_max (tự đứt dây)', defaultBasic: false },
    { id: 'individual_mu', label: 'Tách riêng ma sát μ₁, μ₂, (μ₃) từng vật', defaultBasic: false },
    { id: 'separate_mu', label: 'Tách riêng μₙ (nghỉ) & μₜ (trượt)', defaultBasic: false },
    { id: 'graph_select', label: 'Chọn đồ thị (v–t / T–t / a–t / x–t)', defaultBasic: false },
    { id: 'scrubber', label: 'Thanh tua thời gian t', defaultBasic: false },
    { id: 'gravity', label: 'Gia tốc trọng trường g (9.8 / 9.81 / 10)', defaultBasic: false },
    { id: 'toggles_extra', label: 'Chiếu Fx,Fy · Ox,Oy · PT Newton · Nền', defaultBasic: false }
  ];

  function createDefaultState(cx, cy, style) {
    const w = 680, h = 415;
    const obj = {
      type: 'hcn',
      isDynamicsLab: true,
      simId: 's05_connected_flat',
      presetCode: 'D19_a',
      x1: cx - w * 0.5,
      y1: cy - h * 0.5,
      x2: cx + w * 0.5,
      y2: cy + h * 0.5,
      stroke: (style && style.color) || '#FFFFFF',
      width: (style && style.width) || 2,
      // Physics parameters (SI)
      blockCount: 2,
      m1: 2.0,
      m2: 3.0,
      m3: 5.0,
      g: 10.0,
      F: 20.0,
      betaDeg: 0,
      mu: 0.2,
      muStatic: 0.2,
      separateMu: false,
      individualMu: false,
      mu1: 0.2,
      mu2: 0.2,
      mu3: 0.2,
      autoCutTime: 0, // 0 = không hẹn giờ
      enableTmax: false,
      tMax: 12.0,
      trackLenM: 28,
      // Runtime simulation state
      t: 0,
      posX: [1.5, 1.5 + STRING_SEP_M],
      posX0: [1.5, 1.5 + STRING_SEP_M],
      distS: [0, 0],
      vel: [0, 0],
      stringCut: [false, false],
      cutInfo: null, // { t, v, sLead, reason }
      oscSpeed: 0.35,
      isRunning: false,
      // Visual layers
      showForces: true,
      showTensionPair: true,
      showDecomp: false,
      showAxes: false,
      showEquations: true,
      showGraph: false,
      graphType: 'vt', // 'vt' | 'tt' | 'at' | 'xt'
      hideResults: false,
      darkCard: false,
      colorScheme: 'standard',
      _uiTab: 'basic',
      _uiCustomizing: false,
      _tl: Core.createTimeline()
    };
    reset(obj);
    return obj;
  }

  function applyPreset(obj, code) {
    const p = PRESETS[code];
    if (!p) return;
    obj.presetCode = code;
    Object.assign(obj, p.params);
    if (!obj.separateMu) obj.muStatic = obj.mu;
    reset(obj);
  }

  function getMasses(obj) {
    const n = obj.blockCount === 3 ? 3 : 2;
    const raw = [
      Math.max(0.2, Core.safeNum(obj.m1, 2)),
      Math.max(0.2, Core.safeNum(obj.m2, 3)),
      Math.max(0.2, Core.safeNum(obj.m3, 5))
    ];
    return raw.slice(0, n);
  }

  function getMuArrays(obj, n) {
    const baseK = Math.max(0, Core.safeNum(obj.mu, 0));
    const muRatio = obj.separateMu && baseK > 1e-6
      ? Math.max(1.0, Core.safeNum(obj.muStatic, baseK) / baseK)
      : (obj.separateMu ? 1.0 : 1.0);
    const muSExtra = obj.separateMu ? Math.max(0, Core.safeNum(obj.muStatic, baseK) - baseK) : 0;

    const muK = [];
    const muS = [];
    const ind = [
      Math.max(0, Core.safeNum(obj.mu1, baseK)),
      Math.max(0, Core.safeNum(obj.mu2, baseK)),
      Math.max(0, Core.safeNum(obj.mu3, baseK))
    ];
    for (let i = 0; i < n; i++) {
      const mk = obj.individualMu ? ind[i] : baseK;
      const ms = obj.separateMu
        ? (obj.individualMu ? Math.max(mk, mk + muSExtra) : Math.max(mk, Core.safeNum(obj.muStatic, mk)))
        : mk;
      muK.push(mk);
      muS.push(ms * (muRatio > 1 && obj.individualMu ? 1 : 1));
    }
    return { muK, muS };
  }

  function solveClusterRecursive(start, end, n, masses, muK, muS, N, Fx, vels, out) {
    // Cluster [start..end] connected by intact taut strings
    const vLead = vels[end];
    const Fext = end === n - 1 ? Fx : 0;

    // 1. Cluster currently at rest (|v| < VEL_EPS)
    if (Math.abs(vLead) < Core.VEL_EPS) {
      let fStaticMaxTot = 0;
      let fKineticTot = 0;
      let mTot = 0;
      for (let i = start; i <= end; i++) {
        fStaticMaxTot += muS[i] * N[i];
        fKineticTot += muK[i] * N[i];
        mTot += masses[i];
      }
      if (Fext <= fStaticMaxTot + Core.EPS) {
        // Entire cluster stays at rest; propagate force backward from lead block!
        let rem = Math.max(0, Fext);
        for (let i = end; i >= start; i--) {
          const cap = muS[i] * N[i];
          const absorb = Math.min(rem, cap);
          out.fFric[i] = absorb > 0 ? -absorb : 0;
          out.isStatic[i] = true;
          out.atRest[i] = true;
          out.a[i] = 0;
          rem = Math.max(0, rem - absorb);
          if (i > start) {
            out.T[i - 1] = rem;
            out.slack[i - 1] = rem <= Core.EPS;
          }
        }
        return;
      }
      // Breaks static friction -> slides forward!
      const aSys = Math.max(0, (Fext - fKineticTot) / mTot);
      let cumT = 0;
      for (let i = start; i <= end; i++) {
        out.fFric[i] = -muK[i] * N[i];
        out.isStatic[i] = false;
        out.atRest[i] = false;
        out.a[i] = aSys;
        if (i < end) {
          cumT += masses[i] * aSys + muK[i] * N[i];
          out.T[i] = Math.max(0, cumT);
          out.slack[i] = false;
        }
      }
      return;
    }

    // 2. Cluster moving forward (v >= VEL_EPS)
    const dir = vLead >= 0 ? 1 : -1;
    let mTot = 0;
    let fKinTot = 0;
    for (let i = start; i <= end; i++) {
      mTot += masses[i];
      fKinTot += muK[i] * N[i];
    }
    const aCand = (Fext - dir * fKinTot) / mTot;

    // Check internal tensions (inextensible string CANNOT push: T_k must be >= 0!)
    let cumT = 0;
    let slackIdx = -1;
    const candT = [];
    for (let i = start; i < end; i++) {
      // Rear block equation: T_i - dir*muK[i]*N[i] = m_i * a (plus prior tension)
      cumT += masses[i] * aCand + dir * muK[i] * N[i];
      candT.push(cumT);
      if (cumT < -1e-6 && slackIdx === -1) {
        slackIdx = i;
      }
    }

    if (slackIdx !== -1) {
      // String slackIdx goes slack (T = 0); split cluster and solve independently!
      out.T[slackIdx] = 0;
      out.slack[slackIdx] = true;
      solveClusterRecursive(start, slackIdx, n, masses, muK, muS, N, Fx, vels, out);
      solveClusterRecursive(slackIdx + 1, end, n, masses, muK, muS, N, Fx, vels, out);
      return;
    }

    for (let i = start; i <= end; i++) {
      out.fFric[i] = -dir * muK[i] * N[i];
      out.isStatic[i] = false;
      out.atRest[i] = false;
      out.a[i] = aCand;
      if (i < end) {
        out.T[i] = Math.max(0, candT[i - start]);
        out.slack[i] = false;
      }
    }
  }

  function evaluatePhysics(obj, velOverride, cutOverride) {
    const n = obj.blockCount === 3 ? 3 : 2;
    const masses = getMasses(obj);
    const g = Math.max(0.1, Core.safeNum(obj.g, 10));
    const { muK, muS } = getMuArrays(obj, n);
    const F = Math.max(0, Core.safeNum(obj.F, 0));
    const betaDeg = Core.clamp(Core.safeNum(obj.betaDeg, 0), -45, 65);
    const betaRad = Core.degToRad(betaDeg);
    const Fx = F * Math.cos(betaRad);
    const Fy = F * Math.sin(betaRad);

    const vels = velOverride || obj.vel || new Array(n).fill(0);
    const cuts = cutOverride || obj.stringCut || [false, false];

    const P = [];
    const N = [];
    let leadLiftedOff = false;
    for (let i = 0; i < n; i++) {
      const pi = masses[i] * g;
      P.push(pi);
      if (i === n - 1) {
        const nRaw = pi - Fy;
        if (nRaw <= 1e-7) {
          leadLiftedOff = true;
          N.push(0);
        } else {
          N.push(nRaw);
        }
      } else {
        N.push(pi);
      }
    }

    const out = {
      n, g, masses, muK, muS,
      F, betaDeg, betaRad, Fx, Fy,
      P, N, leadLiftedOff,
      a: new Array(n).fill(0),
      fFric: new Array(n).fill(0),
      isStatic: new Array(n).fill(true),
      atRest: new Array(n).fill(true),
      T: new Array(n - 1).fill(0),
      slack: new Array(n - 1).fill(false),
      cuts: cuts.slice(0, n - 1),
      clusters: []
    };

    // Partition into connected clusters using cuts[]
    let start = 0;
    for (let k = 0; k < n - 1; k++) {
      if (cuts[k]) {
        out.clusters.push([start, k]);
        out.T[k] = 0;
        out.slack[k] = true;
        start = k + 1;
      }
    }
    out.clusters.push([start, n - 1]);

    for (const [cStart, cEnd] of out.clusters) {
      solveClusterRecursive(cStart, cEnd, n, masses, muK, muS, N, Fx, vels, out);
    }

    // Check T_max limit status
    out.tMaxExceededIdx = -1;
    if (obj.enableTmax) {
      const tLim = Math.max(0.5, Core.safeNum(obj.tMax, 12));
      for (let k = 0; k < n - 1; k++) {
        if (!cuts[k] && out.T[k] > tLim + 1e-6) {
          out.tMaxExceededIdx = k;
          break;
        }
      }
    }

    return out;
  }

  function pushSample(obj, phys, forcePush) {
    if (!obj._tl) return;
    const leadIdx = phys.n - 1;
    // Primary curve = lead block (m₂ or m₃); secondary curve = rear block m₁ (shows Y-fork after D43 cut!)
    const tPlot = phys.n === 3 ? Math.max(phys.T[0], phys.T[1]) : phys.T[0];
    Core.pushTimelineSample(obj._tl, {
      t: obj.t,
      x: obj.posX[leadIdx] - obj.posX0[leadIdx],
      x1: obj.posX[0] - obj.posX0[0],
      posX: obj.posX.slice(),
      distS: obj.distS.slice(),
      vel: obj.vel.slice(),
      cuts: obj.stringCut.slice(),
      v: obj.vel[leadIdx],
      v1: obj.vel[0],
      a: phys.a[leadIdx],
      a1: phys.a[0],
      T: tPlot,
      T1: phys.T[0] || 0,
      T2: phys.T[1] || 0
    }, 0.02, forcePush);
  }

  function reset(obj) {
    const n = obj.blockCount === 3 ? 3 : 2;
    obj.isRunning = false;
    obj.t = 0;
    obj.stringCut = n === 3 ? [false, false] : [false];
    obj.cutInfo = null;
    obj.posX = [];
    obj.posX0 = [];
    obj.distS = [];
    obj.vel = [];
    const xStart = 1.6;
    for (let i = 0; i < n; i++) {
      const xi = +(xStart + i * STRING_SEP_M).toFixed(3);
      obj.posX.push(xi);
      obj.posX0.push(xi);
      obj.distS.push(0);
      obj.vel.push(0);
    }
    obj._tl = Core.createTimeline();
    const phys = evaluatePhysics(obj);
    pushSample(obj, phys, true);
  }

  function cutString(obj, strIdx, reason) {
    const n = obj.blockCount === 3 ? 3 : 2;
    const idx = Core.clamp(Math.round(Core.safeNum(strIdx, 0)), 0, n - 2);
    if (obj.stringCut[idx]) return false;
    const prePhys = evaluatePhysics(obj);
    pushSample(obj, prePhys, true);

    obj.stringCut[idx] = true;
    const lbl = reason || (n === 3 ? `✂ Đứt dây ${idx + 1}` : '✂ Đứt dây');
    obj.cutInfo = {
      t: obj.t,
      v: obj.vel[n - 1],
      sLead: obj.distS[n - 1],
      sRear: obj.distS[0],
      idx,
      label: lbl
    };
    if (obj._tl && Array.isArray(obj._tl.events)) {
      obj._tl.events.push({ t: obj.t, label: lbl, v: obj.vel[n - 1] });
    }
    const postPhys = evaluatePhysics(obj);
    pushSample(obj, postPhys, true);
    return true;
  }

  function advanceOneSubstep(obj, dh) {
    const trackLen = Math.max(18, Core.safeNum(obj.trackLenM, 28));
    const phys = evaluatePhysics(obj);

    // Check auto-break from T > T_max!
    if (phys.tMaxExceededIdx !== -1) {
      cutString(obj, phys.tMaxExceededIdx, '✂ Đứt (T>T_max)');
      return { hitWall: false, allRest: false, reeval: true };
    }

    let allRest = true;
    let hitWall = false;

    for (const [cStart, cEnd] of phys.clusters) {
      // Check if cluster has slack split (different accelerations inside cluster)
      // Integrate each block individually (blocks in taut cluster share exact same a and v!)
      for (let i = cStart; i <= cEnd; i++) {
        const v0 = obj.vel[i];
        const a = phys.a[i];
        if (phys.atRest[i] && Math.abs(v0) < Core.VEL_EPS) {
          obj.vel[i] = 0;
          continue;
        }
        allRest = false;
        const nextV = v0 + a * dh;
        const decelToZero = Math.abs(v0) >= Core.VEL_EPS && v0 * a < -1e-9;

        if (Math.abs(v0) >= Core.VEL_EPS && (v0 * nextV <= 0 || (decelToZero && Math.abs(nextV) < Core.VEL_EPS))) {
          const dtStop = Math.abs(a) > 1e-9 ? Math.min(dh, Math.max(0, Math.abs(v0 / a))) : dh;
          const dxStop = v0 * dtStop + 0.5 * a * dtStop * dtStop;
          obj.posX[i] += dxStop;
          obj.distS[i] += Math.abs(dxStop);
          obj.vel[i] = 0;
          if (obj._tl && Array.isArray(obj._tl.events)) {
            const stopLbl = `m${SUB_NUM[i]} dừng`;
            const exists = obj._tl.events.some((e) => e.label === stopLbl && Math.abs(e.t - (obj.t + dtStop)) < 0.05);
            if (!exists) obj._tl.events.push({ t: obj.t + dtStop, label: stopLbl, v: 0 });
          }
        } else {
          const dx = v0 * dh + 0.5 * a * dh * dh;
          obj.posX[i] += dx;
          obj.distS[i] += Math.abs(dx);
          obj.vel[i] = nextV;
        }
      }

      // Maintain exact string spacing inside any taut sub-cluster
      for (let i = cStart; i < cEnd; i++) {
        if (!phys.slack[i]) {
          obj.posX[i] = obj.posX[i + 1] - STRING_SEP_M;
          obj.vel[i] = obj.vel[i + 1];
        }
      }
    }

    obj.t += dh;

    // Wall boundary check on lead block
    const leadIdx = phys.n - 1;
    if (obj.posX[leadIdx] >= trackLen - 0.6) {
      const overshoot = obj.posX[leadIdx] - (trackLen - 0.6);
      // Clamp intact lead cluster cleanly
      const lastCl = phys.clusters[phys.clusters.length - 1];
      for (let i = lastCl[0]; i <= lastCl[1]; i++) {
        obj.posX[i] -= overshoot;
        obj.vel[i] = 0;
      }
      obj.isRunning = false;
      hitWall = true;
    }

    return { hitWall, allRest, reeval: false };
  }

  function step(obj, dtReal) {
    const dt = Math.min(0.05, Math.max(0, Core.safeNum(dtReal, 0)));
    if (dt <= 0) return Boolean(obj.isRunning);

    const hMax = 0.002;
    let remaining = dt;
    let guard = 0;
    const autoCut = Math.max(0, Core.safeNum(obj.autoCutTime, 0));

    while (remaining > 1e-9 && guard++ < 600) {
      let dh = Math.min(hMax, remaining);

      // Exact scheduled string cut (D43)
      if (autoCut > 0 && !obj.stringCut[0] && obj.t < autoCut - 1e-9 && obj.t + dh >= autoCut - 1e-9) {
        const dtToCut = Math.max(0, autoCut - obj.t);
        if (dtToCut > 1e-12) {
          const r = advanceOneSubstep(obj, dtToCut);
          remaining -= dtToCut;
          if (r.hitWall) break;
        }
        obj.t = autoCut;
        cutString(obj, 0, '✂ Đứt dây');
        continue;
      }

      const res = advanceOneSubstep(obj, dh);
      if (res.reeval) continue; // String just auto-snapped via T > T_max; re-integrate same dh!
      remaining -= dh;
      if (res.hitWall) break;
      if (res.allRest) {
        // Check if scheduled cut hasn't happened yet? If already resting with F constant, stop loop
        if (autoCut <= 0 || obj.t >= autoCut) {
          obj.isRunning = false;
          break;
        }
      }
    }

    const finalPhys = evaluatePhysics(obj);
    pushSample(obj, finalPhys, !obj.isRunning);
    if (obj.t >= 20) obj.isRunning = false;
    return Boolean(obj.isRunning);
  }

  function seekToTime(obj, targetT) {
    const s = Core.findTimelineAt(obj._tl, targetT);
    if (!s) return;
    obj.isRunning = false;
    obj.t = s.t;
    if (Array.isArray(s.posX)) obj.posX = s.posX.slice();
    if (Array.isArray(s.distS)) obj.distS = s.distS.slice();
    if (Array.isArray(s.vel)) obj.vel = s.vel.slice();
    if (Array.isArray(s.cuts)) obj.stringCut = s.cuts.slice();
  }

  function getLayout(obj) {
    const x0 = Math.min(obj.x1, obj.x2);
    const y0 = Math.min(obj.y1, obj.y2);
    const w = Math.max(320, Math.abs(obj.x2 - obj.x1));
    const h = Math.max(210, Math.abs(obj.y2 - obj.y1));
    const sc = Math.max(0.68, Math.min(1.45, Math.min(w / 660, h / 400)));

    const padX = 36 * sc;
    const trackLenM = Math.max(18, Core.safeNum(obj.trackLenM, 28));
    const trackPx = Math.max(180, w - padX * 2);
    const pxPerM = trackPx / trackLenM;
    const xLeft = x0 + padX;
    const yGround = y0 + h * 0.78;
    const blockW = 38 * sc;
    const blockH = 26 * sc;
    const blockCenterY = yGround - blockH * 0.5;
    const forceScale = 2.6 * sc;

    const n = obj.blockCount === 3 ? 3 : 2;
    const bx = [];
    for (let i = 0; i < n; i++) {
      const xi = Core.clamp(Core.safeNum(obj.posX[i], 1.6 + i * STRING_SEP_M), 0.3, trackLenM - 0.3);
      bx.push(xLeft + xi * pxPerM);
    }

    return {
      x0, y0, w, h, sc, n,
      xLeft, trackPx, trackLenM, pxPerM,
      yGround, blockW, blockH, blockCenterY,
      bx, forceScale
    };
  }

  function buildEquationLines(obj, phys) {
    const n = phys.n;
    const anyCut = phys.cuts.some(Boolean);

    if (obj.hideResults) {
      const mStr = phys.masses.map((mv, i) => `m${SUB_NUM[i]}=${Core.fmt(mv, 1)}`).join(', ');
      return [
        { text: `Hệ ${n} vật nối dây: ${mStr} kg | F = ${Core.fmt(phys.F, 1)} N (β=${Math.round(phys.betaDeg)}°)`, color: '#E2E8F0' },
        { text: `μ = ${Core.fmt(phys.muK[0], 2)}${obj.individualMu ? ' (tách riêng)' : ''} | ${anyCut ? '✂ Dây đã đứt!' : 'Dây căng nối liền'}`, color: '#FACC15', bold: true },
        { text: 'Hệ: F·cosβ − ΣFms = (Σm)·a  |  Từng vật: T − Fms₁ = m₁·a', color: '#93C5FD', bold: true },
        { text: '❓ Ẩn kết quả: Tính gia tốc a và lực căng T trước khi mở!', color: '#FACC15', bold: true }
      ];
    }

    const lines = [];
    if (phys.leadLiftedOff) {
      lines.push({ text: '⚠️ Vật dẫn đầu bị nhấc khỏi mặt sàn (N = 0)!', color: '#F87171', bold: true });
    }

    if (!anyCut) {
      const aSys = phys.a[n - 1];
      const vSys = obj.vel[n - 1];
      const sSys = obj.distS[n - 1];
      if (n === 2) {
        const tmaxWarn = obj.enableTmax ? ` (T_max=${Core.fmt(obj.tMax, 1)}N)` : '';
        lines.push({
          text: `Hệ (m₁+m₂): a = ${Core.fmt(aSys, 2)} m/s² | Lực căng T = ${Core.fmt(phys.T[0], 2)} N${tmaxWarn}`,
          color: '#F472B6',
          bold: true
        });
        lines.push({
          text: `Vật 1: T − Fms₁ = m₁·a (${Core.fmt(phys.T[0], 1)} − ${Core.fmt(Math.abs(phys.fFric[0]), 1)} = ${Core.fmt(phys.masses[0] * aSys, 1)})`,
          color: '#93C5FD'
        });
        lines.push({
          text: `Vật 2: Fx − T − Fms₂ = m₂·a  |  N₂ = ${Core.fmt(phys.N[1], 1)} N`,
          color: '#5EEAD4'
        });
      } else {
        lines.push({
          text: `Hệ 3 vật: a = ${Core.fmt(aSys, 2)} m/s² | T₁ = ${Core.fmt(phys.T[0], 2)} N | T₂ = ${Core.fmt(phys.T[1], 2)} N`,
          color: '#F472B6',
          bold: true
        });
        lines.push({
          text: `T₁ = m₁(a+μ₁g) = ${Core.fmt(phys.T[0], 1)} N | T₂ = (m₁+m₂)(a+μg) = ${Core.fmt(phys.T[1], 1)} N`,
          color: '#E2E8F0'
        });
      }
      lines.push({
        text: `v = ${Core.fmt(vSys, 2)} m/s | s = ${Core.fmt(sSys, 2)} m | t = ${Core.fmt(obj.t, 2)} s`,
        color: '#38BDF8',
        bold: true
      });
    } else {
      // Sau khi đứt dây (D43) — hiển thị tách biệt rõ ràng từng vật!
      const gapExtra = Math.max(0, (obj.posX[n - 1] - obj.posX[0]) - (n - 1) * STRING_SEP_M);
      lines.push({
        text: `✂ DÂY ĐÃ ĐỨT${obj.cutInfo ? ` tại t=${Core.fmt(obj.cutInfo.t, 2)}s (v=${Core.fmt(obj.cutInfo.v, 1)} m/s)` : ''} → T = 0 N!`,
        color: '#F87171',
        bold: true
      });
      lines.push({
        text: `Vật 1 (sau): a₁ = ${Core.fmt(phys.a[0], 2)} m/s² | v₁ = ${Core.fmt(obj.vel[0], 2)} m/s | s₁ = ${Core.fmt(obj.distS[0], 2)} m`,
        color: '#93C5FD',
        bold: true
      });
      lines.push({
        text: `Vật ${n} (trước): a${SUB_NUM[n - 1]} = ${Core.fmt(phys.a[n - 1], 2)} m/s² | v${SUB_NUM[n - 1]} = ${Core.fmt(obj.vel[n - 1], 2)} m/s | s${SUB_NUM[n - 1]} = ${Core.fmt(obj.distS[n - 1], 2)} m`,
        color: '#5EEAD4',
        bold: true
      });
      lines.push({
        text: `Khoảng giãn thêm sau đứt: Δd = ${Core.fmt(gapExtra, 2)} m | t = ${Core.fmt(obj.t, 2)} s`,
        color: '#FACC15'
      });
    }
    return lines;
  }

  function draw(ctx, obj) {
    if (!Renderer) return;
    const g = getLayout(obj);
    const sc = g.sc;
    const pal = Renderer.getPalette(obj);
    const surf = Renderer.getSurfaceColors(obj, obj.stroke);
    const phys = evaluatePhysics(obj);

    ctx.save();

    // Optional Dark Card
    if (obj.darkCard) {
      Renderer.drawRoundedRect(ctx, g.x0, g.y0, g.w, g.h, 12 * sc);
      ctx.fillStyle = '#121212';
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.stroke();
    }

    // Horizontal surface + hatching + ruler ticks
    ctx.save();
    ctx.strokeStyle = surf.track;
    ctx.lineWidth = 2.6 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.xLeft, g.yGround);
    ctx.lineTo(g.xLeft + g.trackPx, g.yGround);
    ctx.stroke();

    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.1 * sc;
    const hatchN = Math.max(12, Math.floor(g.trackPx / (18 * sc)));
    for (let i = 0; i <= hatchN; i++) {
      const hx = g.xLeft + (g.trackPx * i) / hatchN;
      ctx.beginPath();
      ctx.moveTo(hx, g.yGround);
      ctx.lineTo(hx - 6 * sc, g.yGround + 7 * sc);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.font = `600 ${Math.round(9 * sc)}px monospace`;
    ctx.fillStyle = surf.subText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    if (obj.showTrackScale) {
      const tickStep = g.trackLenM > 28 ? 6 : 5;
      for (let mVal = 0; mVal <= g.trackLenM + 0.01; mVal += tickStep) {
        const tx = g.xLeft + mVal * g.pxPerM;
        ctx.beginPath();
        ctx.strokeStyle = surf.subText;
        ctx.lineWidth = 1.0 * sc;
        ctx.moveTo(tx, g.yGround);
        ctx.lineTo(tx, g.yGround + 5 * sc);
        ctx.stroke();
        ctx.fillText(`${mVal}m`, tx, g.yGround + 8 * sc);
      }
    }
    ctx.restore();

    // Draw connecting strings between adjacent blocks
    for (let k = 0; k < g.n - 1; k++) {
      const xRightOfLeft = g.bx[k] + g.blockW * 0.5;
      const xLeftOfRight = g.bx[k + 1] - g.blockW * 0.5;
      const sy = g.blockCenterY;
      ctx.save();
      if (!phys.cuts[k]) {
        ctx.strokeStyle = phys.slack[k] ? 'rgba(226,232,240,0.55)' : '#FDE047';
        ctx.lineWidth = 2.1 * sc;
        if (phys.slack[k]) ctx.setLineDash([4 * sc, 3 * sc]);
        ctx.beginPath();
        ctx.moveTo(xRightOfLeft, sy);
        if (phys.slack[k]) {
          ctx.quadraticCurveTo((xRightOfLeft + xLeftOfRight) * 0.5, sy + 10 * sc, xLeftOfRight, sy);
        } else {
          ctx.lineTo(xLeftOfRight, sy);
        }
        ctx.stroke();
      } else {
        // Broken string stubs + red scissors marker in gap
        const stub = Math.min(11 * sc, Math.max(4 * sc, (xLeftOfRight - xRightOfLeft) * 0.2));
        ctx.strokeStyle = '#F87171';
        ctx.lineWidth = 1.8 * sc;
        ctx.setLineDash([3 * sc, 2 * sc]);
        ctx.beginPath();
        ctx.moveTo(xRightOfLeft, sy);
        ctx.quadraticCurveTo(xRightOfLeft + stub * 0.5, sy + 7 * sc, xRightOfLeft + stub, sy + 9 * sc);
        ctx.moveTo(xLeftOfRight, sy);
        ctx.quadraticCurveTo(xLeftOfRight - stub * 0.5, sy + 7 * sc, xLeftOfRight - stub, sy + 9 * sc);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Optional coordinate axes on lead block
    if (obj.showAxes) {
      Renderer.drawAxes(ctx, g.bx[g.n - 1], g.blockCenterY, 0, 58 * sc, sc, pal.axis, surf.halo, { hostObj: obj });
    }

    // Draw each block (NO center mass text inside block — clean origin dot G + crisp small m₁/m₂/m₃ tag!)
    const fScale = g.forceScale;
    const clampLen = (Nval) => Nval > 1e-4 ? Core.clamp(Nval * fScale, 18 * sc, 96 * sc) : 0;

    for (let i = 0; i < g.n; i++) {
      const cx = g.bx[i];
      const cy = g.blockCenterY;
      const bx0 = cx - g.blockW * 0.5;
      const by0 = g.yGround - g.blockH;
      const bCol = obj.colorScheme === 'tv3'
        ? { fill: i === g.n - 1 ? '#FFD54F' : '#FF9800', stroke: '#FFFFFF' }
        : BLOCK_COLORS[i % BLOCK_COLORS.length];

      ctx.save();
      Renderer.drawRoundedRect(ctx, bx0, by0, g.blockW, g.blockH, 5 * sc);
      ctx.fillStyle = bCol.fill;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = bCol.stroke;
      ctx.stroke();
      ctx.restore();

      // Tiny clean index badge outside center (bottom-left below track, never colliding with vectors!)
      ctx.save();
      ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = bCol.stroke;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(`m${SUB_NUM[i]}`, cx - 6 * sc, g.yGround + 18 * sc);
      ctx.restore();

      // Origin dot G
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5 * sc, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      // Velocity vector vᵢ (above block when moving; in intact mode only draw on lead block or all when separated!)
      const showVelOnThis = phys.cuts.some(Boolean) || i === g.n - 1;
      if (showVelOnThis && Math.abs(obj.vel[i]) > 0.08) {
        const vLen = Core.clamp(Math.abs(obj.vel[i]) * 8 * sc, 16 * sc, 56 * sc) * Math.sign(obj.vel[i]);
        const vy = by0 - 13 * sc;
        const vLbl = phys.cuts.some(Boolean) ? `v${SUB_NUM[i]}` : 'v';
        Renderer.drawLabeledArrow(ctx, cx, vy, cx + vLen, vy, {
          obj, sc, color: pal.vel, lineWidth: 2.1, label: vLbl, fontSize: 11.5, halo: surf.halo,
          lxOff: Math.sign(vLen) * 9 * sc, lyOff: -4 * sc
        });
      }
    }

    // Force vectors on each block (all pass obj -> orbit-draggable & follow each block!)
    if (obj.showForces !== false) {
      for (let i = 0; i < g.n; i++) {
        const cx = g.bx[i];
        const cy = g.blockCenterY;
        const sub = SUB_NUM[i];

        // 1. Gravity Pᵢ
        const pLen = clampLen(phys.P[i]);
        Renderer.drawLabeledArrow(ctx, cx, cy, cx, cy + pLen, {
          obj, sc, color: pal.P, label: `P${sub}`, fontSize: 12, halo: surf.halo,
          lxOff: 12 * sc, lyOff: 2 * sc
        });

        // 2. Normal Nᵢ
        if (phys.N[i] > 1e-4) {
          const nLen = clampLen(phys.N[i]);
          Renderer.drawLabeledArrow(ctx, cx, cy, cx, cy - nLen, {
            obj, sc, color: pal.N, label: `N${sub}`, fontSize: 12, halo: surf.halo,
            lxOff: -12 * sc, lyOff: -2 * sc
          });
        }

        // 3. Friction Fmsnᵢ / Fmstᵢ at contact surface
        if (Math.abs(phys.fFric[i]) > 1e-4) {
          const frLen = clampLen(Math.abs(phys.fFric[i])) * Math.sign(phys.fFric[i]);
          const frY = g.yGround - 2 * sc;
          const frLbl = `${phys.isStatic[i] ? 'Fmsn' : 'Fmst'}${sub}`;
          Renderer.drawLabeledArrow(ctx, cx, frY, cx + frLen, frY, {
            obj, sc, color: pal.Fms, label: frLbl, fontSize: 11, halo: surf.halo,
            lxOff: Math.sign(frLen) * 11 * sc, lyOff: -12 * sc
          });
        }
      }

      // 4. Tension pairs T, T' (or T₁, T₁', T₂, T₂') along each taut string!
      if (obj.showTensionPair !== false) {
        const tCol = '#F472B6';
        for (let k = 0; k < g.n - 1; k++) {
          if (phys.cuts[k] || phys.T[k] <= 1e-4) continue;
          const xL = g.bx[k] + g.blockW * 0.5;
          const xR = g.bx[k + 1] - g.blockW * 0.5;
          const span = Math.max(20 * sc, xR - xL);
          const tLen = Math.min(span * 0.44, clampLen(phys.T[k]));
          const tLbl = g.n === 3 ? `T${SUB_NUM[k]}` : 'T';
          const tPrimeLbl = g.n === 3 ? `T${SUB_NUM[k]}'` : "T'";

          // T pulling rear block rightward
          Renderer.drawLabeledArrow(ctx, xL, g.blockCenterY, xL + tLen, g.blockCenterY, {
            obj, sc, color: tCol, lineWidth: 2.5, label: tLbl, fontSize: 11.5, halo: surf.halo,
            lxOff: 2 * sc, lyOff: -13 * sc
          });
          // T' pulling front block leftward (equal & opposite — Newton III!)
          Renderer.drawLabeledArrow(ctx, xR, g.blockCenterY, xR - tLen, g.blockCenterY, {
            obj, sc, color: tCol, lineWidth: 2.5, label: tPrimeLbl, fontSize: 11.5, halo: surf.halo,
            lxOff: -2 * sc, lyOff: 14 * sc
          });
        }
      }

      // 5. External pulling force F on lead block + optional Fx, Fy projections
      if (phys.F > 1e-4) {
        const cx = g.bx[g.n - 1];
        const cy = g.blockCenterY;
        const fLen = clampLen(phys.F);
        const tipX = cx + Math.cos(phys.betaRad) * fLen;
        const tipY = cy - Math.sin(phys.betaRad) * fLen;

        if (obj.showDecomp && Math.abs(Math.sin(phys.betaRad)) > 0.05 && Math.abs(Math.cos(phys.betaRad)) > 0.05) {
          ctx.save();
          ctx.strokeStyle = pal.comp; ctx.globalAlpha = 0.6; ctx.setLineDash([3 * sc, 3 * sc]); ctx.lineWidth = 1.2 * sc;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY); ctx.lineTo(tipX, cy);
          ctx.moveTo(tipX, tipY); ctx.lineTo(cx, tipY);
          ctx.stroke();
          ctx.restore();

          Renderer.drawLabeledArrow(ctx, cx, cy, tipX, cy, {
            obj, sc, color: pal.comp, dashed: true, label: 'Fx', fontSize: 11, halo: surf.halo,
            lxOff: 8 * sc, lyOff: 12 * sc
          });
          Renderer.drawLabeledArrow(ctx, cx, cy, cx, tipY, {
            obj, sc, color: pal.comp, dashed: true, label: 'Fy', fontSize: 11, halo: surf.halo,
            lxOff: 14 * sc, lyOff: Math.sign(tipY - cy) * 4 * sc
          });
        }

        Renderer.drawLabeledArrow(ctx, cx, cy, tipX, tipY, {
          obj, sc, color: pal.F1, label: 'F', fontSize: 13, halo: surf.halo,
          lxOff: Math.cos(phys.betaRad) * 12 * sc,
          lyOff: -Math.sin(phys.betaRad) * 12 * sc - (Math.abs(phys.betaDeg) < 10 ? 10 * sc : 0)
        });
      }
    }

    // Top HUD: Equations card (left) + Live Graph (right, with dual v₁/v₂ fork on v-t!)
    const topY = g.y0 + 10 * sc;
    if (obj.showEquations !== false) {
      const hudW = Math.min(obj.showGraph ? g.w * 0.52 : g.w * 0.64, 390 * sc);
      const eqLines = buildEquationLines(obj, phys);
      const presetTitle = (PRESETS[obj.presetCode] && PRESETS[obj.presetCode].title) || 'S05: Hệ vật nối dây';
      Renderer.drawHudCard(ctx, { x: g.x0 + 10 * sc, y: topY, w: hudW }, eqLines, sc, `⚡ ${presetTitle}`, '#F472B6');
    }

    if (obj.showGraph) {
      const gw = Math.min(g.w * 0.42, 260 * sc);
      const gh = 110 * sc;
      const gType = obj.graphType || 'vt';
      const extraOpts = gType === 'vt'
        ? { secondaryKey: 'v1', secondaryColor: '#FACC15', minHorizonT: 4.5 }
        : gType === 'at'
          ? { secondaryKey: 'a1', secondaryColor: '#FACC15', minHorizonT: 4.5 }
          : { minHorizonT: 4.5 };
      Renderer.drawLiveGraph(ctx, { x: g.x0 + g.w - gw - 10 * sc, y: topY, w: gw, h: gh }, obj._tl, gType, obj.t, obj.hideResults, sc, extraOpts);
    }

    ctx.restore();
  }

  function hitTest(obj, px, py) {
    const g = getLayout(obj);
    if (px >= g.x0 && px <= g.x0 + g.w && py >= g.y0 && py <= g.y0 + g.h) return 4;
    return 1e9;
  }

  function getHandles(obj) {
    const g = getLayout(obj);
    return [{ x: g.bx[g.n - 1], y: g.blockCenterY, role: 'dyn_block', isCurveControl: true }];
  }

  function dragHandle(obj, role, newX) {
    if (role !== 'dyn_block') return false;
    const g = getLayout(obj);
    const leadPos = Core.clamp((newX - g.xLeft) / g.pxPerM, (g.n - 1) * STRING_SEP_M + 0.8, g.trackLenM - 1.0);
    const shift = leadPos - obj.posX[g.n - 1];
    for (let i = 0; i < g.n; i++) {
      obj.posX[i] += shift;
      obj.posX0[i] = obj.posX[i];
    }
    return true;
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const { createBtn, createTouchSlider } = ui;
    const n = obj.blockCount === 3 ? 3 : 2;

    if (ctrlId === 'presets') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      Object.keys(PRESETS).forEach((code) => {
        const p = PRESETS[code];
        const active = obj.presetCode === code;
        wrap.appendChild(createBtn(
          p.label,
          active ? '#0284C7' : '#334155',
          () => { applyPreset(obj, code); helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 30, fontSize: 10.5, title: p.title }
        ));
      });
      return wrap;
    }

    if (ctrlId === 'force') {
      return createTouchSlider({
        label: 'Lực kéo F (vật trước)',
        min: 0, max: 60, step: 1,
        value: Core.safeNum(obj.F, 20),
        fmt: (v) => `${v.toFixed(1)} N`,
        onChange: (v) => { obj.F = v; reset(obj); helpers.redraw(); }
      });
    }

    if (ctrlId === 'masses') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
      box.appendChild(createTouchSlider({
        label: 'Khối lượng m₁ (vật sau)',
        min: 0.5, max: 10, step: 0.5,
        value: Core.safeNum(obj.m1, 2),
        fmt: (v) => `${v.toFixed(1)} kg`,
        onChange: (v) => { obj.m1 = v; reset(obj); helpers.redraw(); }
      }));
      box.appendChild(createTouchSlider({
        label: n === 3 ? 'Khối lượng m₂ (vật giữa)' : 'Khối lượng m₂ (vật trước)',
        min: 0.5, max: 10, step: 0.5,
        value: Core.safeNum(obj.m2, 3),
        fmt: (v) => `${v.toFixed(1)} kg`,
        onChange: (v) => { obj.m2 = v; reset(obj); helpers.redraw(); }
      }));
      if (n === 3) {
        box.appendChild(createTouchSlider({
          label: 'Khối lượng m₃ (vật trước)',
          min: 0.5, max: 10, step: 0.5,
          value: Core.safeNum(obj.m3, 5),
          fmt: (v) => `${v.toFixed(1)} kg`,
          onChange: (v) => { obj.m3 = v; reset(obj); helpers.redraw(); }
        }));
      }
      return box;
    }

    if (ctrlId === 'mu') {
      return createTouchSlider({
        label: obj.separateMu ? 'Ma sát trượt μₜ' : 'Hệ số ma sát μ',
        min: 0, max: 0.8, step: 0.05,
        value: Core.safeNum(obj.mu, 0.2),
        fmt: (v) => v.toFixed(2),
        onChange: (v) => {
          obj.mu = v;
          if (!obj.individualMu) { obj.mu1 = v; obj.mu2 = v; obj.mu3 = v; }
          if (!obj.separateMu) obj.muStatic = v;
          else if (obj.muStatic < v) obj.muStatic = v;
          reset(obj);
          helpers.redraw();
        }
      });
    }

    if (ctrlId === 'cut_now') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:4px;';
      if (n === 2) {
        row.appendChild(createBtn(
          obj.stringCut[0] ? '✂ Dây đã đứt (T = 0)' : '✂ Cắt / Đứt dây ngay (D43)',
          obj.stringCut[0] ? '#475569' : '#DC2626',
          () => { cutString(obj, 0, '✂ Đứt dây'); helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 32, fontSize: 11 }
        ));
      } else {
        row.appendChild(createBtn(
          obj.stringCut[0] ? '✂ Dây 1 đứt' : '✂ Cắt dây 1 (T₁)',
          obj.stringCut[0] ? '#475569' : '#DC2626',
          () => { cutString(obj, 0, '✂ Đứt dây 1'); helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 30, fontSize: 10.5 }
        ));
        row.appendChild(createBtn(
          obj.stringCut[1] ? '✂ Dây 2 đứt' : '✂ Cắt dây 2 (T₂)',
          obj.stringCut[1] ? '#475569' : '#DC2626',
          () => { cutString(obj, 1, '✂ Đứt dây 2'); helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 30, fontSize: 10.5 }
        ));
      }
      return row;
    }

    if (ctrlId === 'toggles_main') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      const mkTog = (label, key, onCol) => createBtn(
        `${label}: ${obj[key] ? 'Bật' : 'Tắt'}`,
        obj[key] ? onCol : '#334155',
        () => { obj[key] = !obj[key]; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 10.5 }
      );
      grid.appendChild(mkTog('📐 Lực', 'showForces', '#0284C7'));
      grid.appendChild(mkTog('🧵 Tách T', 'showTensionPair', '#DB2777'));
      grid.appendChild(mkTog('🙈 Ẩn KQ', 'hideResults', '#B45309'));
      grid.appendChild(mkTog('📈 Đồ thị', 'showGraph', '#4F46E5'));
      return grid;
    }

    if (ctrlId === 'block_count') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:4px;';
      [2, 3].forEach((cnt) => {
        row.appendChild(createBtn(
          cnt === 2 ? '📦📦 2 vật (D19/D43)' : '📦📦📦 3 vật (D26)',
          n === cnt ? '#0284C7' : '#334155',
          () => { obj.blockCount = cnt; reset(obj); helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 30, fontSize: 10.5 }
        ));
      });
      return row;
    }

    if (ctrlId === 'beta') {
      return createTouchSlider({
        label: 'Góc kéo β (vật trước)',
        min: -45, max: 60, step: 5,
        value: Core.safeNum(obj.betaDeg, 0),
        fmt: (v) => `${Math.round(v)}°`,
        onChange: (v) => { obj.betaDeg = v; reset(obj); helpers.redraw(); }
      });
    }

    if (ctrlId === 'auto_cut') {
      return createTouchSlider({
        label: 'Hẹn giờ tự đứt dây (0 = tắt)',
        min: 0, max: 6.0, step: 0.2,
        value: Core.safeNum(obj.autoCutTime, 0),
        fmt: (v) => v <= 0.01 ? 'Tắt' : `${v.toFixed(1)} s`,
        onChange: (v) => { obj.autoCutTime = v; reset(obj); helpers.redraw(); }
      });
    }

    if (ctrlId === 'tmax') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;padding:6px;border-radius:7px;background:rgba(30,41,59,0.6);border:1px solid rgba(148,163,184,0.2);';
      box.appendChild(createBtn(
        obj.enableTmax ? '⚠️ Tự đứt khi T > T_max: Bật' : '⚠️ Tự đứt khi T > T_max: Tắt',
        obj.enableTmax ? '#DC2626' : '#334155',
        () => { obj.enableTmax = !obj.enableTmax; reset(obj); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 28, fontSize: 10.5 }
      ));
      if (obj.enableTmax) {
        box.appendChild(createTouchSlider({
          label: 'Lực căng giới hạn T_max',
          min: 2, max: 40, step: 1,
          value: Core.safeNum(obj.tMax, 12),
          fmt: (v) => `${v.toFixed(1)} N`,
          onChange: (v) => { obj.tMax = v; reset(obj); helpers.redraw(); }
        }));
      }
      return box;
    }

    if (ctrlId === 'individual_mu') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:7px;background:rgba(30,41,59,0.6);border:1px solid rgba(148,163,184,0.2);';
      box.appendChild(createBtn(
        obj.individualMu ? '🔓 Ma sát riêng từng vật: Bật' : '🔒 Ma sát chung μ (bấm để tách)',
        obj.individualMu ? '#0D9488' : '#334155',
        () => { obj.individualMu = !obj.individualMu; reset(obj); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 28, fontSize: 10.5 }
      ));
      if (obj.individualMu) {
        ['mu1', 'mu2', ...(n === 3 ? ['mu3'] : [])].forEach((k, idx) => {
          box.appendChild(createTouchSlider({
            label: `Hệ số ma sát μ${SUB_NUM[idx]}`,
            min: 0, max: 0.8, step: 0.05,
            value: Core.safeNum(obj[k], obj.mu),
            fmt: (v) => v.toFixed(2),
            onChange: (v) => { obj[k] = v; reset(obj); helpers.redraw(); }
          }));
        });
      }
      return box;
    }

    if (ctrlId === 'separate_mu') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;padding:6px;border-radius:7px;background:rgba(30,41,59,0.6);border:1px solid rgba(148,163,184,0.2);';
      box.appendChild(createBtn(
        obj.separateMu ? '🔓 Đang tách μₙ & μₜ' : '🔒 Khóa μₙ = μₜ (bấm để tách)',
        obj.separateMu ? '#0D9488' : '#334155',
        () => {
          obj.separateMu = !obj.separateMu;
          if (!obj.separateMu) obj.muStatic = obj.mu;
          else obj.muStatic = Math.max(obj.mu, +(obj.mu + 0.1).toFixed(2));
          reset(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 28, fontSize: 10.5 }
      ));
      if (obj.separateMu) {
        box.appendChild(createTouchSlider({
          label: 'Ma sát nghỉ cực đại μₙ',
          min: obj.mu, max: 1.0, step: 0.05,
          value: Math.max(obj.mu, Core.safeNum(obj.muStatic, obj.mu)),
          fmt: (v) => v.toFixed(2),
          onChange: (v) => { obj.muStatic = v; reset(obj); helpers.redraw(); }
        }));
      }
      return box;
    }

    if (ctrlId === 'graph_select') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:3px;';
      [
        { k: 'vt', l: 'v–t' },
        { k: 'tt', l: 'T–t' },
        { k: 'at', l: 'a–t' },
        { k: 'xt', l: 'x–t' }
      ].forEach((it) => {
        const active = (obj.graphType || 'vt') === it.k;
        row.appendChild(createBtn(
          it.l,
          active ? '#0284C7' : '#334155',
          () => { obj.graphType = it.k; obj.showGraph = true; helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 28, fontSize: 10.5 }
        ));
      });
      return row;
    }

    if (ctrlId === 'scrubber') {
      const samples = (obj._tl && obj._tl.samples) || [];
      const maxT = samples.length > 0 ? Math.max(0.1, samples[samples.length - 1].t) : 0.1;
      return createTouchSlider({
        label: 'Tua thời gian t',
        min: 0, max: +maxT.toFixed(2), step: 0.02,
        value: Math.min(maxT, Core.safeNum(obj.t, 0)),
        fmt: (v) => `${v.toFixed(2)} s`,
        onChange: (v) => { seekToTime(obj, v); helpers.redraw(); }
      });
    }

    if (ctrlId === 'gravity') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:4px;align-items:center;';
      const lbl = document.createElement('span');
      lbl.textContent = 'g:';
      lbl.style.cssText = 'font-size:11px;color:#CBD5E1;font-weight:700;';
      row.appendChild(lbl);
      [9.8, 9.81, 10].forEach((gv) => {
        const active = Math.abs(Core.safeNum(obj.g, 10) - gv) < 0.005;
        row.appendChild(createBtn(
          `${gv}`,
          active ? '#0284C7' : '#334155',
          () => { obj.g = gv; reset(obj); helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 28, fontSize: 11 }
        ));
      });
      return row;
    }

    if (ctrlId === 'toggles_extra') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      const mkTog = (label, key, onCol) => createBtn(
        `${label}: ${obj[key] ? 'Bật' : 'Tắt'}`,
        obj[key] ? onCol : '#334155',
        () => { obj[key] = !obj[key]; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 28, fontSize: 10.5 }
      );
      grid.appendChild(mkTog('✂ Chiếu F', 'showDecomp', '#0D9488'));
      grid.appendChild(mkTog('╋ Ox,Oy', 'showAxes', '#0284C7'));
      grid.appendChild(mkTog('∑ PT Newton', 'showEquations', '#0D9488'));
      grid.appendChild(mkTog('🌑 Thẻ tối', 'darkCard', '#475569'));
      grid.appendChild(createBtn(
        obj.colorScheme === 'tv3' ? '🎨 Màu: TV 3 màu' : '🎨 Màu: Đa sắc',
        obj.colorScheme === 'tv3' ? '#B45309' : '#334155',
        () => { obj.colorScheme = obj.colorScheme === 'tv3' ? 'standard' : 'tv3'; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 28, fontSize: 10.5 }
      ));
      return grid;
    }

    return null;
  }

  return {
    id: 's05_connected_flat',
    shapeId: 'vl10_dyn_s05_connected_flat',
    title: '⚡ ĐL II: Hệ vật nối dây (S05)',
    presets: PRESETS,
    controlSchema: CONTROL_SCHEMA,
    createDefaultState,
    applyPreset,
    evaluatePhysics,
    reset,
    cutString,
    step,
    seekToTime,
    buildEquationLines,
    draw,
    hitTest,
    getHandles,
    dragHandle,
    renderControl
  };
});
