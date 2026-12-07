/**
 * NKPdf Dynamics Lab — Phase 4 Model S04: Lực thay đổi theo giai đoạn & Đồ thị F–t
 * Bao phủ đầy đủ 8 dạng bài toán chuẩn Vật lí 10 (D37–D42, D44–D45):
 *  - D37: Tác dụng lực trong thời gian t₁ rồi ngừng
 *  - D38: Tác dụng lực trên quãng đường s₁ rồi ngừng
 *  - D39: Lực kéo đổi từ F₁ sang F₂
 *  - D40: Đổi chiều lực khi vật đang chuyển động (giảm tốc -> dừng v=0 -> đảo chiều, ma sát đổi chiều)
 *  - D41: Đồ thị lực – thời gian F–t (3 giai đoạn, diện tích xung lượng J = ∫F dt = Δp)
 *  - D42: Đồ thị gia tốc a–t, vận tốc v–t (3 giai đoạn: tăng tốc -> đều -> chậm dần)
 *  - D44: Xe đang chuyển động thì phanh gấp (lực hãm tự ngắt khi v = 0, không đẩy xe chạy lùi!)
 *  - D45: Xe đang lên dốc (hoặc xuống dốc) thì tắt máy
 *
 * Đặc tả khoa học:
 *  - Cắt bước chính xác tại biên giai đoạn (t = t₁, t = t₂ trong mode 'time' và nghiệm bậc hai chính xác s = s₁ trong mode 'distance').
 *  - Xử lý dừng chính xác v = 0, phân biệt lực hãm phanh (brakeMode) với lực đẩy ngược chiều (D40).
 *  - Theo dõi xung lượng J_F = ∫F dt và J_hl = ∫F_hl dt khớp định lý xung lượng Δp = m(v - v₀).
 *  - Tương thích kéo tự do nhãn lực quanh đầu mũi tên & chạy theo vật; không vẽ chấm tròn đầu lực hay nhãn khối lượng trong vật.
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
    root.NKDynamicsModels.s04_piecewise_force = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Renderer) {
  'use strict';

  const PRESETS = {
    D37: {
      code: 'D37',
      label: 'D37 Lực t₁→Ngừng',
      title: 'D37: Tác dụng lực thời gian t₁ rồi ngừng',
      params: {
        m: 2, v0: 0, alphaDeg: 0, mu: 0.2, g: 10,
        stageMode: 'time', useStage3: false, brakeMode: false,
        F1: 12, t1: 2.0, s1: 8.0, F2: 0, t2: 4.0, F3: 0,
        trackLenM: 28, x0: 1.5,
        showForces: true, showDecomp: false, showGraph: false, graphType: 'vt'
      }
    },
    D38: {
      code: 'D38',
      label: 'D38 Lực s₁→Ngừng',
      title: 'D38: Tác dụng lực trên quãng đường s₁ rồi ngừng',
      params: {
        m: 2, v0: 0, alphaDeg: 0, mu: 0.2, g: 10,
        stageMode: 'distance', useStage3: false, brakeMode: false,
        F1: 12, t1: 2.0, s1: 8.0, F2: 0, t2: 4.0, F3: 0,
        trackLenM: 28, x0: 1.5,
        showForces: true, showDecomp: false, showGraph: false, graphType: 'vt'
      }
    },
    D39: {
      code: 'D39',
      label: 'D39 Đổi F₁→F₂',
      title: 'D39: Lực kéo đổi từ F₁ sang F₂',
      params: {
        m: 2, v0: 0, alphaDeg: 0, mu: 0.2, g: 10,
        stageMode: 'time', useStage3: false, brakeMode: false,
        F1: 12, t1: 2.0, s1: 8.0, F2: 6, t2: 4.0, F3: 0,
        trackLenM: 36, x0: 1.5,
        showForces: true, showDecomp: false, showGraph: false, graphType: 'ft'
      }
    },
    D40: {
      code: 'D40',
      label: 'D40 Đổi chiều F',
      title: 'D40: Đổi chiều lực khi đang chuyển động',
      params: {
        m: 2, v0: 0, alphaDeg: 0, mu: 0.1, g: 10,
        stageMode: 'time', useStage3: false, brakeMode: false,
        F1: 10, t1: 2.0, s1: 8.0, F2: -10, t2: 5.0, F3: 0,
        trackLenM: 22, x0: 4.5,
        showForces: true, showDecomp: false, showGraph: false, graphType: 'vt'
      }
    },
    D41: {
      code: 'D41',
      label: 'D41 Đồ thị F–t',
      title: 'D41: Đồ thị lực – thời gian F–t (3 giai đoạn)',
      params: {
        m: 2, v0: 0, alphaDeg: 0, mu: 0.0, g: 10,
        stageMode: 'time', useStage3: true, brakeMode: false,
        F1: 10, t1: 2.0, s1: 8.0, F2: 4, t2: 4.0, F3: -6,
        trackLenM: 68, x0: 2.0,
        showForces: true, showDecomp: false, showGraph: false, graphType: 'ft'
      }
    },
    D42: {
      code: 'D42',
      label: 'D42 Đồ thị a,v–t',
      title: 'D42: Đồ thị a–t, v–t (Tăng tốc → Đều → Chậm dần)',
      params: {
        m: 2, v0: 0, alphaDeg: 0, mu: 0.2, g: 10,
        stageMode: 'time', useStage3: true, brakeMode: false,
        F1: 12, t1: 2.0, s1: 8.0, F2: 4, t2: 4.0, F3: 0,
        trackLenM: 45, x0: 1.5,
        showForces: true, showDecomp: false, showGraph: false, graphType: 'vt'
      }
    },
    D44: {
      code: 'D44',
      label: 'D44 Phanh gấp',
      title: 'D44: Xe đang chuyển động thì phanh gấp',
      params: {
        m: 2, v0: 10.0, alphaDeg: 0, mu: 0.2, g: 10,
        stageMode: 'time', useStage3: false, brakeMode: true,
        F1: 4, t1: 1.0, s1: 10.0, F2: -12, t2: 4.0, F3: 0,
        trackLenM: 22, x0: 1.5,
        showForces: true, showDecomp: false, showGraph: false, graphType: 'vt'
      }
    },
    D45: {
      code: 'D45',
      label: 'D45 Dốc tắt máy',
      title: 'D45: Xe lên dốc (hoặc xuống dốc) thì tắt máy',
      params: {
        m: 2, v0: 2.0, alphaDeg: 20, mu: 0.15, g: 10,
        stageMode: 'time', useStage3: false, brakeMode: false,
        F1: 16, t1: 1.5, s1: 6.0, F2: 0, t2: 4.0, F3: 0,
        trackLenM: 18, x0: 2.0,
        showForces: true, showDecomp: true, showGraph: false, graphType: 'vt'
      }
    }
  };

  const CONTROL_SCHEMA = [
    { id: 'presets', label: 'Chọn nhanh D37–D42, D44–D45', defaultBasic: true },
    { id: 'stage_mode', label: 'Kiểu chuyển giai đoạn (t / s / 3 GĐ)', defaultBasic: true },
    { id: 'force1', label: 'Lực giai đoạn 1: F₁ (N)', defaultBasic: true },
    { id: 'trigger1', label: 'Mốc chuyển GĐ 1→2 (t₁ hoặc s₁)', defaultBasic: true },
    { id: 'force2', label: 'Lực giai đoạn 2: F₂ (N)', defaultBasic: true },
    { id: 'graph_select', label: 'Chọn đồ thị (F–t / a–t / v–t / x–t)', defaultBasic: true },
    { id: 'toggles_main', label: 'Bật/Tắt Lực, Chiếu, Ẩn KQ, Đồ thị', defaultBasic: true },
    { id: 'stage3', label: 'Giai đoạn 3 (mốc t₂ & lực F₃ — D41/D42)', defaultBasic: false },
    { id: 'alpha', label: 'Góc nghiêng dốc α (° — D45 lên/xuống)', defaultBasic: false },
    { id: 'mu', label: 'Hệ số ma sát μ', defaultBasic: false },
    { id: 'mass', label: 'Khối lượng m (kg)', defaultBasic: false },
    { id: 'v0', label: 'Vận tốc ban đầu v₀ (m/s)', defaultBasic: false },
    { id: 'brake_toggle', label: 'Chế độ Lực hãm phanh (D44 — dừng hẳn tại v=0)', defaultBasic: false },
    { id: 'cut_now', label: 'Nút ⚡ Chuyển giai đoạn ngay', defaultBasic: false },
    { id: 'scrubber', label: 'Thanh tua thời gian t', defaultBasic: false },
    { id: 'separate_mu', label: 'Tách riêng μₙ (nghỉ) & μₜ (trượt)', defaultBasic: false },
    { id: 'gravity', label: 'Gia tốc trọng trường g (9.8 / 9.81 / 10)', defaultBasic: false },
    { id: 'toggles_extra', label: 'Hệ trục Ox,Oy · Hợp lực · PT Newton · Nền', defaultBasic: false }
  ];

  function createDefaultState(cx, cy, style) {
    const w = 680, h = 415;
    const obj = {
      type: 'hcn',
      isDynamicsLab: true,
      simId: 's04_piecewise_force',
      presetCode: 'D37',
      x1: cx - w * 0.5,
      y1: cy - h * 0.5,
      x2: cx + w * 0.5,
      y2: cy + h * 0.5,
      stroke: (style && style.color) || '#FFFFFF',
      width: (style && style.width) || 2,
      // Physics parameters (SI)
      m: 2.0,
      g: 10.0,
      alphaDeg: 0,
      mu: 0.2,
      muStatic: 0.2,
      separateMu: false,
      v0: 0,
      x0: 1.5,
      trackLenM: 28,
      // Piecewise schedule
      stageMode: 'time', // 'time' | 'distance'
      useStage3: false,
      brakeMode: false,
      F1: 12.0,
      t1: 2.0,
      s1: 8.0,
      F2: 0.0,
      t2: 4.0,
      F3: 0.0,
      // Runtime simulation state
      t: 0,
      posX: 1.5,
      distS: 0,
      vel: 0,
      stageIdx: 0, // 0, 1, 2
      manualShifted: false,
      impulseF: 0,
      impulseNet: 0,
      milestones: [], // [{ t, s, v, x, label }]
      oscSpeed: 0.35,
      isRunning: false,
      // Visual layers
      showForces: true,
      showDecomp: false,
      showAxes: false,
      showNetForce: false,
      showEquations: true,
      showGraph: false,
      graphType: 'vt', // 'ft' | 'at' | 'vt' | 'xt'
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

  function getStageIdxAtTime(obj, tVal) {
    if (obj.stageMode === 'distance') {
      return Core.clamp(Math.round(Core.safeNum(obj.stageIdx, 0)), 0, 1);
    }
    if (obj.manualShifted) {
      if (obj.useStage3 && tVal >= Math.max(obj.t1 + 0.1, Core.safeNum(obj.t2, 4.0))) return 2;
      return 1;
    }
    const t1 = Math.max(0.05, Core.safeNum(obj.t1, 2.0));
    const t2 = Math.max(t1 + 0.05, Core.safeNum(obj.t2, 4.0));
    if (tVal < t1 - 1e-9) return 0;
    if (obj.useStage3 && tVal >= t2 - 1e-9) return 2;
    return 1;
  }

  function getRawStageForce(obj, stIdx) {
    if (stIdx === 0) return Core.safeNum(obj.F1, 0);
    if (stIdx === 2 && obj.useStage3) return Core.safeNum(obj.F3, 0);
    return Core.safeNum(obj.F2, 0);
  }

  function evaluatePhysics(obj, velOverride, stageOverride) {
    const m = Math.max(0.1, Core.safeNum(obj.m, 2.0));
    const g = Math.max(0.1, Core.safeNum(obj.g, 10.0));
    const alphaDeg = Core.clamp(Core.safeNum(obj.alphaDeg, 0), -35, 35);
    const alphaRad = Core.degToRad(alphaDeg);
    const sinA = Math.sin(alphaRad);
    const cosA = Math.cos(alphaRad);
    const muK = Math.max(0, Core.safeNum(obj.mu, 0));
    const muS = obj.separateMu ? Math.max(muK, Core.safeNum(obj.muStatic, muK)) : muK;
    const v = velOverride !== undefined ? velOverride : Core.safeNum(obj.vel, 0);
    const stIdx = stageOverride !== undefined ? stageOverride : getStageIdxAtTime(obj, Core.safeNum(obj.t, 0));

    const P = m * g;
    // +x points forward along track (uphill when alpha > 0, downhill-right when alpha < 0)
    const Px = -P * sinA;
    const Py = -P * cosA;
    const N = Math.max(0, P * cosA);

    const rawF = getRawStageForce(obj, stIdx);
    let Fapplied = rawF;
    let brakeEngaged = false;
    // Chế độ lực hãm phanh (D44): ở GĐ >= 1 khi có lực phanh, chỉ ngược chiều chuyển động và tự ngắt = 0 khi v = 0!
    if (obj.brakeMode && stIdx >= 1 && Math.abs(rawF) > 1e-6) {
      if (Math.abs(v) >= Core.VEL_EPS) {
        Fapplied = -Math.sign(v) * Math.abs(rawF);
        brakeEngaged = true;
      } else {
        Fapplied = 0;
        brakeEngaged = false;
      }
    }

    const solved = Core.solvePlanarBlockForces({
      m,
      g,
      slopeDownDeg: -alphaDeg,
      muStatic: muS,
      muKinetic: muK,
      separateMu: Boolean(obj.separateMu),
      vel: v,
      forces: Math.abs(Fapplied) > 1e-6
        ? [{ F: Math.abs(Fapplied), betaDeg: Fapplied >= 0 ? 0 : 180, label: brakeEngaged ? 'Fh' : 'F' }]
        : []
    });

    const atRest = solved.motionState === 'rest' || solved.motionState === 'static';

    return {
      m, g, alphaDeg, alphaRad, sinA, cosA,
      muK, muS,
      P: solved.P,
      Px: solved.Px,
      Py: solved.Py,
      N: solved.N,
      stIdx, rawF, Fapplied, brakeEngaged,
      fDrive: solved.fDrive,
      fFric: solved.fFric,
      isStatic: solved.isStatic,
      atRest,
      fStaticMax: solved.fFricMax,
      fKineticMag: solved.fFricSlide,
      FnetX: solved.FnetX,
      Fnet: Math.abs(solved.FnetX),
      ax: solved.ax
    };
  }

  function recordMilestone(obj, label, phys) {
    if (!Array.isArray(obj.milestones)) obj.milestones = [];
    const last = obj.milestones[obj.milestones.length - 1];
    if (last && last.label === label && Math.abs(last.t - obj.t) < 0.02) return;
    obj.milestones.push({
      t: obj.t,
      s: obj.distS,
      x: obj.posX,
      v: obj.vel,
      F: phys ? phys.Fapplied : 0,
      label
    });
    if (obj._tl && Array.isArray(obj._tl.events)) {
      obj._tl.events.push({ t: obj.t, label, v: obj.vel, s: obj.distS });
    }
  }

  function pushSample(obj, phys, forcePush) {
    if (!obj._tl) return;
    Core.pushTimelineSample(obj._tl, {
      t: obj.t,
      x: obj.posX - Core.safeNum(obj.x0, 1.5),
      posX: obj.posX,
      s: obj.distS,
      v: obj.vel,
      a: phys.ax,
      F: phys.Fapplied,
      N: phys.N,
      fFric: phys.fFric,
      FnetX: phys.FnetX,
      stageIdx: phys.stIdx,
      impulseF: obj.impulseF,
      impulseNet: obj.impulseNet
    }, 0.02, forcePush);
  }

  function reset(obj) {
    const trackLen = Math.max(12, Core.safeNum(obj.trackLenM, 28));
    obj.isRunning = false;
    obj.t = 0;
    obj.stageIdx = 0;
    obj.manualShifted = false;
    obj.posX = Core.clamp(Core.safeNum(obj.x0, 1.5), 0.5, trackLen - 1.0);
    obj.distS = 0;
    obj.vel = Core.safeNum(obj.v0, 0);
    obj.impulseF = 0;
    obj.impulseNet = 0;
    obj.milestones = [];
    obj._tl = Core.createTimeline();
    const phys = evaluatePhysics(obj, obj.vel, 0);
    pushSample(obj, phys, true);
  }

  function triggerStageNow(obj) {
    if (obj.stageMode === 'distance') {
      if (obj.stageIdx === 0) {
        const prevPhys = evaluatePhysics(obj, obj.vel, 0);
        pushSample(obj, prevPhys, true);
        obj.stageIdx = 1;
        const nextPhys = evaluatePhysics(obj, obj.vel, 1);
        recordMilestone(obj, 'Đổi GĐ 2', nextPhys);
        pushSample(obj, nextPhys, true);
      }
      return;
    }
    if (!obj.manualShifted && obj.stageIdx === 0) {
      const prevPhys = evaluatePhysics(obj, obj.vel, 0);
      pushSample(obj, prevPhys, true);
      obj.manualShifted = true;
      obj.stageIdx = 1;
      obj.t1 = Math.max(0.05, +obj.t.toFixed(2));
      const nextPhys = evaluatePhysics(obj, obj.vel, 1);
      recordMilestone(obj, 'Đổi GĐ 2', nextPhys);
      pushSample(obj, nextPhys, true);
    }
  }

  /**
   * Solve exact positive time dt <= maxDt to traverse remaining positive distance rem
   * under constant velocity v0 and acceleration a (where motion keeps same sign or starts from 0).
   */
  function solveExactDistanceTime(v, a, rem, maxDt) {
    if (rem <= 1e-12) return 0;
    // Direction of displacement during this tiny substep
    const dir = Math.abs(v) >= Core.VEL_EPS ? Math.sign(v) : Math.sign(a);
    if (dir === 0) return null;
    const vDir = v * dir; // >= 0
    const aDir = a * dir;
    if (Math.abs(aDir) < 1e-9) {
      if (vDir <= 1e-9) return null;
      const dt = rem / vDir;
      return dt >= 0 && dt <= maxDt + 1e-12 ? Math.min(dt, maxDt) : null;
    }
    const disc = vDir * vDir + 2 * aDir * rem;
    if (disc < 0) return null;
    const dt = (-vDir + Math.sqrt(Math.max(0, disc))) / aDir;
    if (dt >= -1e-12 && dt <= maxDt + 1e-12) return Math.max(0, Math.min(dt, maxDt));
    return null;
  }

  function advanceSegmentNoBoundary(obj, dh, stIdx) {
    const trackLen = Math.max(12, Core.safeNum(obj.trackLenM, 28));
    const phys = evaluatePhysics(obj, obj.vel, stIdx);
    const v0 = obj.vel;
    const a = phys.ax;
    const nextV = v0 + a * dh;
    const deceleratingTowardZero = Math.abs(v0) >= Core.VEL_EPS && v0 * a < -1e-9;

    // Check zero-crossing v = 0 inside this substep
    if (Math.abs(v0) >= Core.VEL_EPS && (v0 * nextV <= 0 || (deceleratingTowardZero && Math.abs(nextV) < Core.VEL_EPS))) {
      const dtStop = Math.abs(a) > 1e-9 ? Math.min(dh, Math.max(0, Math.abs(v0 / a))) : dh;
      const dxStop = v0 * dtStop + 0.5 * a * dtStop * dtStop;
      obj.posX += dxStop;
      obj.distS += Math.abs(dxStop);
      obj.t += dtStop;
      obj.vel = 0;
      obj.impulseF += phys.Fapplied * dtStop;
      obj.impulseNet += phys.FnetX * dtStop;

      const physAtZero = evaluatePhysics(obj, 0, stIdx);
      if (physAtZero.atRest) {
        recordMilestone(obj, 'Dừng v=0', physAtZero);
        pushSample(obj, physAtZero, true);
        // Stay at rest for remaining part of substep
        const remT = dh - dtStop;
        if (remT > 1e-9) {
          obj.t += remT;
          obj.impulseF += physAtZero.Fapplied * remT;
          obj.impulseNet += physAtZero.FnetX * remT;
        }
        return { stopped: true, hitWall: false };
      }
      // Will immediately reverse direction!
      recordMilestone(obj, 'Đảo chiều', physAtZero);
      pushSample(obj, physAtZero, true);
      const remT = dh - dtStop;
      if (remT > 1e-9) {
        const dxRev = 0.5 * physAtZero.ax * remT * remT;
        obj.posX += dxRev;
        obj.distS += Math.abs(dxRev);
        obj.t += remT;
        obj.vel = physAtZero.ax * remT;
        obj.impulseF += physAtZero.Fapplied * remT;
        obj.impulseNet += physAtZero.FnetX * remT;
      }
      return { stopped: false, hitWall: false };
    }

    if (phys.atRest && Math.abs(v0) < Core.VEL_EPS) {
      obj.t += dh;
      obj.vel = 0;
      obj.impulseF += phys.Fapplied * dh;
      obj.impulseNet += phys.FnetX * dh;
      return { stopped: true, hitWall: false };
    }

    const dx = v0 * dh + 0.5 * a * dh * dh;
    obj.posX += dx;
    obj.distS += Math.abs(dx);
    obj.t += dh;
    obj.vel = nextV;
    obj.impulseF += phys.Fapplied * dh;
    obj.impulseNet += phys.FnetX * dh;

    // Boundary check at track ends
    if (obj.posX >= trackLen - 0.5) {
      obj.posX = trackLen - 0.5;
      obj.vel = 0;
      obj.isRunning = false;
      return { stopped: true, hitWall: true };
    }
    if (obj.posX <= 0.4) {
      obj.posX = 0.4;
      obj.vel = 0;
      obj.isRunning = false;
      return { stopped: true, hitWall: true };
    }
    return { stopped: false, hitWall: false };
  }

  function step(obj, dtReal) {
    const dt = Math.min(0.05, Math.max(0, Core.safeNum(dtReal, 0)));
    if (dt <= 0) return Boolean(obj.isRunning);

    const hMax = 0.002;
    let remaining = dt;
    let guard = 0;

    while (remaining > 1e-9 && guard++ < 600) {
      let dh = Math.min(hMax, remaining);
      const t1 = Math.max(0.05, Core.safeNum(obj.t1, 2.0));
      const t2 = Math.max(t1 + 0.05, Core.safeNum(obj.t2, 4.0));
      const s1 = Math.max(0.5, Core.safeNum(obj.s1, 8.0));

      // 1. Check exact TIME stage boundary crossing
      if (obj.stageMode === 'time') {
        const curSt = getStageIdxAtTime(obj, obj.t);
        obj.stageIdx = curSt;

        if (!obj.manualShifted && curSt === 0 && obj.t < t1 - 1e-9 && obj.t + dh >= t1 - 1e-9) {
          const dtToB = Math.max(0, t1 - obj.t);
          if (dtToB > 1e-12) {
            const res = advanceSegmentNoBoundary(obj, dtToB, 0);
            remaining -= dtToB;
            if (res.hitWall) break;
          }
          obj.t = t1;
          pushSample(obj, evaluatePhysics(obj, obj.vel, 0), true);
          obj.stageIdx = 1;
          const postP = evaluatePhysics(obj, obj.vel, 1);
          recordMilestone(obj, obj.brakeMode ? 'Phanh gấp' : (Math.abs(obj.F2) < 1e-6 ? 'Ngừng lực' : 'Đổi GĐ 2'), postP);
          pushSample(obj, postP, true);
          continue;
        }

        if (obj.useStage3 && curSt === 1 && obj.t < t2 - 1e-9 && obj.t + dh >= t2 - 1e-9) {
          const dtToB2 = Math.max(0, t2 - obj.t);
          if (dtToB2 > 1e-12) {
            const res = advanceSegmentNoBoundary(obj, dtToB2, 1);
            remaining -= dtToB2;
            if (res.hitWall) break;
          }
          obj.t = t2;
          pushSample(obj, evaluatePhysics(obj, obj.vel, 1), true);
          obj.stageIdx = 2;
          const postP2 = evaluatePhysics(obj, obj.vel, 2);
          recordMilestone(obj, Math.abs(obj.F3) < 1e-6 ? 'Ngừng lực' : 'Đổi GĐ 3', postP2);
          pushSample(obj, postP2, true);
          continue;
        }

        const res = advanceSegmentNoBoundary(obj, dh, curSt);
        remaining -= dh;
        if (res.hitWall) break;

        // Auto-stop once in FINAL stage and resting at v=0
        const isFinalStage = obj.useStage3 ? (curSt === 2) : (curSt >= 1);
        if (isFinalStage && res.stopped && Math.abs(obj.vel) < Core.VEL_EPS) {
          const endPhys = evaluatePhysics(obj, 0, curSt);
          if (endPhys.atRest) {
            obj.isRunning = false;
            pushSample(obj, endPhys, true);
            break;
          }
        }
        continue;
      }

      // 2. Check exact DISTANCE stage boundary crossing (D38)
      if (obj.stageIdx === 0) {
        const phys0 = evaluatePhysics(obj, obj.vel, 0);
        const remS = s1 - obj.distS;
        if (remS <= 1e-9) {
          pushSample(obj, phys0, true);
          obj.stageIdx = 1;
          const postP = evaluatePhysics(obj, obj.vel, 1);
          recordMilestone(obj, 'Hết s₁', postP);
          pushSample(obj, postP, true);
          continue;
        }
        const dtHit = solveExactDistanceTime(obj.vel, phys0.ax, remS, dh);
        if (dtHit !== null) {
          if (dtHit > 1e-12) {
            const res = advanceSegmentNoBoundary(obj, dtHit, 0);
            remaining -= dtHit;
            if (res.hitWall) break;
          }
          obj.distS = s1;
          pushSample(obj, evaluatePhysics(obj, obj.vel, 0), true);
          obj.stageIdx = 1;
          const postP = evaluatePhysics(obj, obj.vel, 1);
          recordMilestone(obj, 'Hết s₁', postP);
          pushSample(obj, postP, true);
          continue;
        }
      }

      const curSt = obj.stageIdx;
      const res = advanceSegmentNoBoundary(obj, dh, curSt);
      remaining -= dh;
      if (res.hitWall) break;
      if (curSt >= 1 && res.stopped && Math.abs(obj.vel) < Core.VEL_EPS) {
        const endPhys = evaluatePhysics(obj, 0, curSt);
        if (endPhys.atRest) {
          obj.isRunning = false;
          pushSample(obj, endPhys, true);
          break;
        }
      }
    }

    const finalPhys = evaluatePhysics(obj, obj.vel, obj.stageIdx);
    pushSample(obj, finalPhys, !obj.isRunning);
    if (obj.t >= 20) obj.isRunning = false;
    return Boolean(obj.isRunning);
  }

  function seekToTime(obj, targetT) {
    const s = Core.findTimelineAt(obj._tl, targetT);
    if (!s) return;
    obj.isRunning = false;
    obj.t = s.t;
    obj.posX = s.posX;
    obj.distS = s.s;
    obj.vel = s.v;
    obj.stageIdx = s.stageIdx !== undefined ? s.stageIdx : getStageIdxAtTime(obj, s.t);
    if (typeof s.impulseF === 'number') obj.impulseF = s.impulseF;
    if (typeof s.impulseNet === 'number') obj.impulseNet = s.impulseNet;
  }

  function getLayout(obj) {
    const x0 = Math.min(obj.x1, obj.x2);
    const y0 = Math.min(obj.y1, obj.y2);
    const w = Math.max(300, Math.abs(obj.x2 - obj.x1));
    const h = Math.max(210, Math.abs(obj.y2 - obj.y1));
    const sc = Math.max(0.68, Math.min(1.45, Math.min(w / 660, h / 400)));

    const alphaDeg = Core.clamp(Core.safeNum(obj.alphaDeg, 0), -35, 35);
    const alphaRad = Core.degToRad(alphaDeg);
    const trackLenM = Math.max(12, Core.safeNum(obj.trackLenM, 28));

    const padX = 44 * sc;
    const availW = Math.max(180, w - padX * 2);
    const availH = Math.max(95, h * 0.42);

    // Track segment in screen coordinates:
    // Forward direction (+x) goes right; when alphaDeg > 0 it slopes UP to the right; when alphaDeg < 0 it slopes DOWN to the right.
    const cosA = Math.cos(alphaRad);
    const sinA = Math.sin(alphaRad);
    const maxLenByW = availW / Math.max(0.4, cosA);
    const maxLenByH = Math.abs(sinA) > 0.05 ? (availH / Math.abs(sinA)) : maxLenByW;
    const trackPx = Math.min(maxLenByW, maxLenByH);
    const pxPerM = trackPx / trackLenM;

    const ux = cosA;
    const uy = -sinA; // screen Y down -> positive alpha slopes upward
    // Outward normal (+y) perpendicular to track, always pointing upward (ny < 0)
    const nx = -sinA;
    const ny = -cosA;

    const midX = x0 + w * 0.5;
    const baseLineY = y0 + h * 0.78;
    const midY = alphaDeg > 0
      ? baseLineY - Math.sin(alphaRad) * trackPx * 0.42
      : alphaDeg < 0
        ? baseLineY - Math.abs(Math.sin(alphaRad)) * trackPx * 0.42
        : baseLineY;

    const startX = midX - ux * trackPx * 0.5;
    const startY = midY - uy * trackPx * 0.5;
    const endX = startX + ux * trackPx;
    const endY = startY + uy * trackPx;

    const posClamped = Core.clamp(Core.safeNum(obj.posX, 1.5), 0.2, trackLenM - 0.2);
    const contactX = startX + ux * posClamped * pxPerM;
    const contactY = startY + uy * posClamped * pxPerM;

    const blockW = 46 * sc;
    const blockH = 28 * sc;
    const bx = contactX + nx * (blockH * 0.5);
    const by = contactY + ny * (blockH * 0.5);
    const forceScale = 3.0 * sc;

    return {
      x0, y0, w, h, sc,
      alphaDeg, alphaRad, trackLenM, trackPx, pxPerM,
      ux, uy, nx, ny,
      startX, startY, endX, endY,
      contactX, contactY, bx, by,
      blockW, blockH, forceScale
    };
  }

  function buildForcePreviewPoints(obj) {
    if (obj.stageMode !== 'time') return null;
    const t1 = Math.max(0.05, Core.safeNum(obj.t1, 2.0));
    const t2 = Math.max(t1 + 0.05, Core.safeNum(obj.t2, 4.0));
    const F1 = Core.safeNum(obj.F1, 0);
    const F2 = Core.safeNum(obj.F2, 0);
    const F3 = Core.safeNum(obj.F3, 0);
    const tEnd = obj.useStage3 ? Math.max(t2 + 2.0, 6.0) : Math.max(t1 + 3.0, 5.0);
    if (obj.useStage3) {
      return [
        { t: 0, y: F1 },
        { t: t1, y: F1 },
        { t: t1, y: F2 },
        { t: t2, y: F2 },
        { t: t2, y: F3 },
        { t: tEnd, y: F3 }
      ];
    }
    return [
      { t: 0, y: F1 },
      { t: t1, y: F1 },
      { t: t1, y: F2 },
      { t: tEnd, y: F2 }
    ];
  }

  function buildEquationLines(obj, phys) {
    const stageLbl = obj.stageMode === 'distance'
      ? (phys.stIdx === 0 ? `GĐ 1 (s < ${Core.fmt(obj.s1, 1)}m)` : `GĐ 2 (s ≥ ${Core.fmt(obj.s1, 1)}m)`)
      : (phys.stIdx === 0
        ? `GĐ 1 (0–${Core.fmt(obj.t1, 1)}s)`
        : (phys.stIdx === 2
          ? `GĐ 3 (t ≥ ${Core.fmt(obj.t2, 1)}s)`
          : (obj.useStage3 ? `GĐ 2 (${Core.fmt(obj.t1, 1)}–${Core.fmt(obj.t2, 1)}s)` : `GĐ 2 (t ≥ ${Core.fmt(obj.t1, 1)}s)`)));

    if (obj.hideResults) {
      const fTag = obj.brakeMode && phys.stIdx >= 1 ? `F_hãm = ${Core.fmt(Math.abs(obj.F2), 1)} N` : `F = ${Core.fmt(phys.Fapplied, 1)} N`;
      return [
        { text: `Đang ở: ${stageLbl} | ${fTag}`, color: '#FACC15', bold: true },
        { text: `m = ${Core.fmt(phys.m, 1)} kg, μ = ${Core.fmt(phys.muK, 2)}, α = ${Core.fmt(phys.alphaDeg, 0)}°, v₀ = ${Core.fmt(obj.v0, 1)} m/s`, color: '#E2E8F0' },
        { text: 'P⃗ + N⃗ + F⃗ + F⃗ms = m·a⃗', color: '#93C5FD', bold: true },
        { text: '❓ Ẩn kết quả: Tính a₁, a₂, v, s, J = ∫F dt trước khi mở!', color: '#FACC15', bold: true }
      ];
    }

    const lines = [];
    const tagExtra = phys.brakeEngaged ? ' [PHANH]' : (Math.abs(phys.Fapplied) < 1e-4 ? ' [TẮT LỰC]' : '');
    lines.push({
      text: `${stageLbl}${tagExtra} | F = ${Core.fmt(phys.Fapplied, 1)} N, N = ${Core.fmt(phys.N, 1)} N`,
      color: '#A3E635',
      bold: true
    });

    const frName = phys.isStatic ? 'Fmsn' : 'Fmst';
    if (Math.abs(phys.alphaDeg) > 0.5) {
      lines.push({
        text: `Ox: F ${phys.Px < 0 ? '−' : '+'} |Px| + ${frName} = m·a  (Px = ${Core.fmt(phys.Px, 1)} N)`,
        color: '#E2E8F0'
      });
    } else {
      lines.push({
        text: `Ox: F + ${frName} = m·a  (${frName} = ${Core.fmt(phys.fFric, 1)} N)`,
        color: '#E2E8F0'
      });
    }

    const dp = phys.m * (obj.vel - Core.safeNum(obj.v0, 0));
    lines.push({
      text: `a = ${Core.fmt(phys.ax, 2)} m/s² | v = ${Core.fmt(obj.vel, 2)} m/s | s = ${Core.fmt(obj.distS, 2)} m | t = ${Core.fmt(obj.t, 2)} s`,
      color: '#38BDF8',
      bold: true
    });
    lines.push({
      text: `Xung lượng: J_F = ${Core.fmt(obj.impulseF, 2)} N·s | J_hl = ${Core.fmt(obj.impulseNet, 2)} = Δp (${Core.fmt(dp, 2)})`,
      color: '#FACC15'
    });

    if (Array.isArray(obj.milestones) && obj.milestones.length > 0) {
      const mSummary = obj.milestones.slice(-2).map((ms) => `${ms.label}: t=${Core.fmt(ms.t, 2)}s, v=${Core.fmt(ms.v, 1)}, s=${Core.fmt(ms.s, 1)}m`).join(' | ');
      lines.push({ text: `★ ${mSummary}`, color: '#FDE68A' });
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

    // Optional Dark Card background
    if (obj.darkCard) {
      Renderer.drawRoundedRect(ctx, g.x0, g.y0, g.w, g.h, 12 * sc);
      ctx.fillStyle = '#121212';
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.stroke();
    }

    // Track surface (horizontal or inclined for D45)
    ctx.save();
    ctx.strokeStyle = surf.track;
    ctx.lineWidth = 2.6 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.startX, g.startY);
    ctx.lineTo(g.endX, g.endY);
    ctx.stroke();

    // Support base triangle when sloped (D45)
    if (Math.abs(g.alphaDeg) > 1) {
      const lowY = Math.max(g.startY, g.endY);
      ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 1.4 * sc;
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath();
      ctx.moveTo(g.startX, lowY);
      ctx.lineTo(g.endX, lowY);
      if (g.alphaDeg > 0) {
        ctx.moveTo(g.endX, g.endY);
        ctx.lineTo(g.endX, lowY);
      } else {
        ctx.moveTo(g.startX, g.startY);
        ctx.lineTo(g.startX, lowY);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Angle label
      const footX = g.alphaDeg > 0 ? g.startX : g.endX;
      const footY = lowY;
      ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = g.alphaDeg > 0 ? 'left' : 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`α=${Math.round(Math.abs(g.alphaDeg))}°`, footX + (g.alphaDeg > 0 ? 18 : -18) * sc, footY - 4 * sc);
    }

    // Hatching beneath track surface
    ctx.strokeStyle = surf.track;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.1 * sc;
    const hatchN = Math.max(10, Math.floor(g.trackPx / (18 * sc)));
    for (let i = 0; i <= hatchN; i++) {
      const frac = i / hatchN;
      const hx = g.startX + g.ux * g.trackPx * frac;
      const hy = g.startY + g.uy * g.trackPx * frac;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - g.ux * 6 * sc - g.nx * 7 * sc, hy - g.uy * 6 * sc - g.ny * 7 * sc);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Distance ruler ticks
    const stepM = g.trackLenM > 40 ? 10 : (g.trackLenM > 20 ? 5 : 4);
    ctx.font = `600 ${Math.round(9 * sc)}px monospace`;
    ctx.fillStyle = surf.subText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    if (obj.showTrackScale) {
      for (let mVal = 0; mVal <= g.trackLenM + 0.01; mVal += stepM) {
        const tx = g.startX + g.ux * mVal * g.pxPerM;
        const ty = g.startY + g.uy * mVal * g.pxPerM;
        ctx.beginPath();
        ctx.strokeStyle = surf.subText;
        ctx.lineWidth = 1.0 * sc;
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - g.nx * 5 * sc, ty - g.ny * 5 * sc);
        ctx.stroke();
        if (Math.abs(g.alphaDeg) < 2) {
          ctx.fillText(`${mVal}m`, tx, ty + 8 * sc);
        }
      }
    }
    ctx.restore();

    // Distance milestone flag s₁ in D38 mode
    if (obj.stageMode === 'distance') {
      const xFlagM = Core.clamp(Core.safeNum(obj.x0, 1.5) + Core.safeNum(obj.s1, 8.0), 0.5, g.trackLenM - 0.5);
      const fx = g.startX + g.ux * xFlagM * g.pxPerM;
      const fy = g.startY + g.uy * xFlagM * g.pxPerM;
      const passed = obj.stageIdx >= 1;
      ctx.save();
      ctx.strokeStyle = passed ? '#4ADE80' : '#FACC15';
      ctx.lineWidth = 1.6 * sc;
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + g.nx * 56 * sc, fy + g.ny * 56 * sc);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = passed ? '#4ADE80' : '#FACC15';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`s₁=${Core.fmt(obj.s1, 1)}m`, fx + g.nx * 60 * sc, fy + g.ny * 60 * sc);
      ctx.restore();
    }

    // Optional coordinate axes Ox, Oy
    if (obj.showAxes) {
      Renderer.drawAxes(ctx, g.bx, g.by, Math.atan2(g.uy, g.ux), 62 * sc, sc, pal.axis, surf.halo, { hostObj: obj });
    }

    // Sliding block (clean without overlapping mass text inside!)
    ctx.save();
    ctx.translate(g.bx, g.by);
    ctx.rotate(-g.alphaRad);
    Renderer.drawRoundedRect(ctx, -g.blockW * 0.5, -g.blockH * 0.5, g.blockW, g.blockH, 5 * sc);
    ctx.fillStyle = pal.blockFill;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.0 * sc;
    ctx.strokeStyle = pal.blockStroke;
    ctx.stroke();
    ctx.restore();

    // Center origin dot G
    ctx.beginPath();
    ctx.arc(g.bx, g.by, 2.7 * sc, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Velocity vector v (drawn cleanly above block when moving)
    if (Math.abs(obj.vel) > 0.08) {
      const vLen = Core.clamp(Math.abs(obj.vel) * 7.5 * sc, 18 * sc, 68 * sc) * Math.sign(obj.vel);
      const vx0 = g.bx + g.nx * (g.blockH * 0.5 + 14 * sc);
      const vy0 = g.by + g.ny * (g.blockH * 0.5 + 14 * sc);
      Renderer.drawLabeledArrow(ctx, vx0, vy0, vx0 + g.ux * vLen, vy0 + g.uy * vLen, {
        obj, sc, color: pal.vel, lineWidth: 2.2, label: 'v', fontSize: 12, halo: surf.halo,
        lxOff: g.ux * Math.sign(vLen) * 10 * sc, lyOff: g.uy * Math.sign(vLen) * 10 * sc - 4 * sc
      });
    }

    // Force vectors (all pass obj -> orbit-draggable labels, zero white tip circles!)
    if (obj.showForces !== false) {
      const fScale = g.forceScale;
      const clampLen = (Nval) => Nval > 1e-4 ? Core.clamp(Nval * fScale, 20 * sc, 108 * sc) : 0;

      // 1. Gravity P + optional Px, Py when sloped
      const pLen = clampLen(phys.P);
      if (obj.showDecomp && Math.abs(g.alphaDeg) > 1) {
        const pxLen = pLen * Math.sin(g.alphaRad); // signed along -x
        const pyLen = pLen * Math.cos(g.alphaRad);
        const pxTipX = g.bx - g.ux * pxLen, pxTipY = g.by - g.uy * pxLen;
        const pyTipX = g.bx - g.nx * pyLen, pyTipY = g.by - g.ny * pyLen;
        ctx.save();
        ctx.strokeStyle = pal.comp; ctx.globalAlpha = 0.55; ctx.setLineDash([3 * sc, 3 * sc]); ctx.lineWidth = 1.2 * sc;
        ctx.beginPath();
        ctx.moveTo(g.bx, g.by + pLen); ctx.lineTo(pxTipX, pxTipY);
        ctx.moveTo(g.bx, g.by + pLen); ctx.lineTo(pyTipX, pyTipY);
        ctx.stroke();
        ctx.restore();
        Renderer.drawLabeledArrow(ctx, g.bx, g.by, pxTipX, pxTipY, {
          obj, sc, color: pal.comp, dashed: true, label: 'Px', fontSize: 11, halo: surf.halo,
          lxOff: -g.ux * Math.sign(pxLen || 1) * 10 * sc, lyOff: -g.uy * Math.sign(pxLen || 1) * 10 * sc + 12 * sc
        });
        Renderer.drawLabeledArrow(ctx, g.bx, g.by, pyTipX, pyTipY, {
          obj, sc, color: pal.comp, dashed: true, label: 'Py', fontSize: 11, halo: surf.halo,
          lxOff: -g.nx * 10 * sc + 12 * sc, lyOff: -g.ny * 10 * sc + 8 * sc
        });
      }
      Renderer.drawLabeledArrow(ctx, g.bx, g.by, g.bx, g.by + pLen, {
        obj, sc, color: pal.P, label: 'P', halo: surf.halo, lxOff: 12 * sc, lyOff: 2 * sc
      });

      // 2. Normal reaction N
      if (phys.N > 1e-4) {
        const nLen = clampLen(phys.N);
        Renderer.drawLabeledArrow(ctx, g.bx, g.by, g.bx + g.nx * nLen, g.by + g.ny * nLen, {
          obj, sc, color: pal.N, label: 'N', halo: surf.halo,
          lxOff: g.nx * 12 * sc - 10 * sc, lyOff: g.ny * 12 * sc
        });
      }

      // 3. Stage applied force F (or F_hãm in D44 braking mode)
      if (Math.abs(phys.Fapplied) > 1e-4) {
        const fLen = clampLen(Math.abs(phys.Fapplied)) * Math.sign(phys.Fapplied);
        const fCol = phys.brakeEngaged ? '#F87171' : (phys.Fapplied >= 0 ? pal.F1 : pal.F2);
        const fLbl = phys.brakeEngaged ? 'Fh' : 'F';
        Renderer.drawLabeledArrow(ctx, g.bx, g.by, g.bx + g.ux * fLen, g.by + g.uy * fLen, {
          obj, sc, color: fCol, label: fLbl, halo: surf.halo,
          lxOff: g.ux * Math.sign(fLen) * 12 * sc, lyOff: g.uy * Math.sign(fLen) * 12 * sc - 10 * sc
        });
      }

      // 4. Friction Fmsn / Fmst at contact surface
      if (Math.abs(phys.fFric) > 1e-4) {
        const frLen = clampLen(Math.abs(phys.fFric)) * Math.sign(phys.fFric);
        const frX = g.contactX + g.nx * 2 * sc;
        const frY = g.contactY + g.ny * 2 * sc;
        Renderer.drawLabeledArrow(ctx, frX, frY, frX + g.ux * frLen, frY + g.uy * frLen, {
          obj, sc, color: pal.Fms, label: phys.isStatic ? 'Fmsn' : 'Fmst', halo: surf.halo,
          lxOff: g.ux * Math.sign(frLen) * 12 * sc + g.nx * 10 * sc,
          lyOff: g.uy * Math.sign(frLen) * 12 * sc + g.ny * 10 * sc
        });
      }

      // 5. Net Force Fhl
      if (obj.showNetForce && phys.Fnet > 1e-4) {
        const netLen = clampLen(Math.abs(phys.FnetX)) * Math.sign(phys.FnetX);
        const ox = g.bx + g.nx * (g.blockH * 0.5 + 24 * sc);
        const oy = g.by + g.ny * (g.blockH * 0.5 + 24 * sc);
        Renderer.drawLabeledArrow(ctx, ox, oy, ox + g.ux * netLen, oy + g.uy * netLen, {
          obj, sc, color: pal.Fnet, lineWidth: 3.1, label: 'Fhl', halo: surf.halo,
          lxOff: g.ux * Math.sign(netLen) * 12 * sc, lyOff: g.uy * Math.sign(netLen) * 12 * sc - 6 * sc
        });
      }
    }

    // Top HUD: Equations card (left) + Live Graph F-t / a-t / v-t / x-t (right)
    const topY = g.y0 + 10 * sc;
    if (obj.showEquations !== false) {
      const hudW = Math.min(obj.showGraph ? g.w * 0.52 : g.w * 0.64, 390 * sc);
      const eqLines = buildEquationLines(obj, phys);
      const presetTitle = (PRESETS[obj.presetCode] && PRESETS[obj.presetCode].title) || 'S04: Lực theo giai đoạn';
      Renderer.drawHudCard(ctx, { x: g.x0 + 10 * sc, y: topY, w: hudW }, eqLines, sc, `⚡ ${presetTitle}`, '#A3E635');
    }

    if (obj.showGraph) {
      const gw = Math.min(g.w * 0.42, 265 * sc);
      const gh = 112 * sc;
      const gType = obj.graphType || 'vt';
      const extraOpts = gType === 'ft'
        ? { previewPoints: buildForcePreviewPoints(obj), minHorizonT: obj.useStage3 ? Math.max(6.0, obj.t2 + 2) : Math.max(5.0, obj.t1 + 3) }
        : { minHorizonT: obj.useStage3 ? Math.max(6.0, obj.t2 + 2) : 5.0 };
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
    return [{ x: g.bx, y: g.by, role: 'dyn_block', isCurveControl: true }];
  }

  function dragHandle(obj, role, newX, newY) {
    if (role !== 'dyn_block') return false;
    const g = getLayout(obj);
    const projPx = (newX - g.startX) * g.ux + (newY - g.startY) * g.uy;
    const newPos = Core.clamp(projPx / g.pxPerM, 0.5, g.trackLenM - 1.0);
    obj.x0 = +newPos.toFixed(1);
    reset(obj);
    return true;
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const { createBtn, createTouchSlider } = ui;

    if (ctrlId === 'presets') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      Object.keys(PRESETS).forEach((code) => {
        const p = PRESETS[code];
        const active = obj.presetCode === code;
        wrap.appendChild(createBtn(
          p.label,
          active ? '#0284C7' : '#334155',
          () => {
            applyPreset(obj, code);
            helpers.redraw();
            helpers.rerenderPanel();
          },
          { minHeight: 30, fontSize: 10.5, title: p.title }
        ));
      });
      return wrap;
    }

    if (ctrlId === 'stage_mode') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:4px;';
      row.appendChild(createBtn(
        '⏱ Theo t',
        obj.stageMode === 'time' ? '#0284C7' : '#334155',
        () => { obj.stageMode = 'time'; reset(obj); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 28, fontSize: 10.5 }
      ));
      row.appendChild(createBtn(
        '📏 Theo s₁',
        obj.stageMode === 'distance' ? '#0284C7' : '#334155',
        () => { obj.stageMode = 'distance'; obj.useStage3 = false; reset(obj); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 28, fontSize: 10.5 }
      ));
      row.appendChild(createBtn(
        obj.useStage3 ? '3 GĐ: Bật' : '3 GĐ: Tắt',
        obj.useStage3 ? '#0D9488' : '#334155',
        () => {
          obj.stageMode = 'time';
          obj.useStage3 = !obj.useStage3;
          reset(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 28, fontSize: 10.5 }
      ));
      return row;
    }

    if (ctrlId === 'force1') {
      return createTouchSlider({
        label: 'Lực giai đoạn 1 (F₁)',
        min: -25, max: 30, step: 0.5,
        value: Core.safeNum(obj.F1, 12),
        fmt: (v) => `${v.toFixed(1)} N`,
        onChange: (v) => { obj.F1 = v; reset(obj); helpers.redraw(); }
      });
    }

    if (ctrlId === 'trigger1') {
      if (obj.stageMode === 'distance') {
        return createTouchSlider({
          label: 'Quãng đường đổi lực s₁',
          min: 1, max: 20, step: 0.5,
          value: Core.safeNum(obj.s1, 8),
          fmt: (v) => `${v.toFixed(1)} m`,
          onChange: (v) => { obj.s1 = v; reset(obj); helpers.redraw(); }
        });
      }
      return createTouchSlider({
        label: 'Thời điểm đổi GĐ 1→2 (t₁)',
        min: 0.5, max: 6.0, step: 0.1,
        value: Core.safeNum(obj.t1, 2.0),
        fmt: (v) => `${v.toFixed(1)} s`,
        onChange: (v) => {
          obj.t1 = v;
          if (obj.t2 <= v + 0.5) obj.t2 = +(v + 1.5).toFixed(1);
          reset(obj);
          helpers.redraw();
        }
      });
    }

    if (ctrlId === 'force2') {
      return createTouchSlider({
        label: obj.brakeMode ? 'Lực hãm phanh F₂ (D44)' : 'Lực giai đoạn 2 (F₂)',
        min: -25, max: 30, step: 0.5,
        value: Core.safeNum(obj.F2, 0),
        fmt: (v) => `${v.toFixed(1)} N`,
        onChange: (v) => { obj.F2 = v; reset(obj); helpers.redraw(); }
      });
    }

    if (ctrlId === 'graph_select') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:3px;';
      [
        { k: 'ft', l: 'F–t' },
        { k: 'at', l: 'a–t' },
        { k: 'vt', l: 'v–t' },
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
      grid.appendChild(mkTog('✂ Chiếu', 'showDecomp', '#0D9488'));
      grid.appendChild(mkTog('🙈 Ẩn KQ', 'hideResults', '#B45309'));
      grid.appendChild(mkTog('📈 Đồ thị', 'showGraph', '#4F46E5'));
      return grid;
    }

    if (ctrlId === 'stage3') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;padding:6px;border-radius:7px;background:rgba(30,41,59,0.6);border:1px solid rgba(148,163,184,0.2);';
      box.appendChild(createBtn(
        obj.useStage3 ? '✅ Đang bật Giai đoạn 3 (D41/D42)' : '➕ Bật thêm Giai đoạn 3',
        obj.useStage3 ? '#0D9488' : '#334155',
        () => { obj.stageMode = 'time'; obj.useStage3 = !obj.useStage3; reset(obj); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 28, fontSize: 10.5 }
      ));
      if (obj.useStage3) {
        box.appendChild(createTouchSlider({
          label: 'Thời điểm đổi GĐ 2→3 (t₂)',
          min: Math.max(1.0, +(obj.t1 + 0.5).toFixed(1)), max: 10.0, step: 0.2,
          value: Core.safeNum(obj.t2, 4.0),
          fmt: (v) => `${v.toFixed(1)} s`,
          onChange: (v) => { obj.t2 = v; reset(obj); helpers.redraw(); }
        }));
        box.appendChild(createTouchSlider({
          label: 'Lực giai đoạn 3 (F₃)',
          min: -25, max: 30, step: 0.5,
          value: Core.safeNum(obj.F3, 0),
          fmt: (v) => `${v.toFixed(1)} N`,
          onChange: (v) => { obj.F3 = v; reset(obj); helpers.redraw(); }
        }));
      }
      return box;
    }

    if (ctrlId === 'alpha') {
      return createTouchSlider({
        label: 'Góc dốc α (+ lên / − xuống)',
        min: -30, max: 30, step: 1,
        value: Core.safeNum(obj.alphaDeg, 0),
        fmt: (v) => `${Math.round(v)}°`,
        onChange: (v) => { obj.alphaDeg = v; reset(obj); helpers.redraw(); }
      });
    }

    if (ctrlId === 'mu') {
      return createTouchSlider({
        label: obj.separateMu ? 'Ma sát trượt μₜ' : 'Hệ số ma sát μ',
        min: 0, max: 0.8, step: 0.05,
        value: Core.safeNum(obj.mu, 0.2),
        fmt: (v) => v.toFixed(2),
        onChange: (v) => {
          obj.mu = v;
          if (!obj.separateMu) obj.muStatic = v;
          else if (obj.muStatic < v) obj.muStatic = v;
          reset(obj);
          helpers.redraw();
        }
      });
    }

    if (ctrlId === 'mass') {
      return createTouchSlider({
        label: 'Khối lượng m',
        min: 0.5, max: 10, step: 0.5,
        value: Core.safeNum(obj.m, 2),
        fmt: (v) => `${v.toFixed(1)} kg`,
        onChange: (v) => { obj.m = v; reset(obj); helpers.redraw(); }
      });
    }

    if (ctrlId === 'v0') {
      return createTouchSlider({
        label: 'Vận tốc đầu v₀',
        min: -12, max: 16, step: 0.5,
        value: Core.safeNum(obj.v0, 0),
        fmt: (v) => `${v.toFixed(1)} m/s`,
        onChange: (v) => { obj.v0 = v; reset(obj); helpers.redraw(); }
      });
    }

    if (ctrlId === 'brake_toggle') {
      return createBtn(
        obj.brakeMode ? '🛑 Chế độ Phanh gấp (D44): Bật' : '🛑 Chế độ Phanh gấp (D44): Tắt',
        obj.brakeMode ? '#DC2626' : '#334155',
        () => { obj.brakeMode = !obj.brakeMode; reset(obj); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 10.5 }
      );
    }

    if (ctrlId === 'cut_now') {
      return createBtn(
        obj.stageIdx >= 1 ? '✅ Đã sang Giai đoạn 2' : '⚡ Chuyển sang GĐ 2 ngay',
        obj.stageIdx >= 1 ? '#475569' : '#DC2626',
        () => { triggerStageNow(obj); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 11 }
      );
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
      grid.appendChild(mkTog('╋ Ox,Oy', 'showAxes', '#0284C7'));
      grid.appendChild(mkTog('🟣 Hợp lực', 'showNetForce', '#9333EA'));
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
    id: 's04_piecewise_force',
    shapeId: 'vl10_dyn_s04_piecewise_force',
    title: '⚡ ĐL II: Lực theo giai đoạn & F–t (S04)',
    presets: PRESETS,
    controlSchema: CONTROL_SCHEMA,
    createDefaultState,
    applyPreset,
    evaluatePhysics,
    reset,
    step,
    seekToTime,
    triggerStageNow,
    buildEquationLines,
    buildForcePreviewPoints,
    draw,
    hitTest,
    getHandles,
    dragHandle,
    renderControl
  };
});
