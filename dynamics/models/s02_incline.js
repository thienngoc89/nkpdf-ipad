/**
 * NKPdf Dynamics Lab — Phase 2 Model S02: Mặt phẳng nghiêng – Lực tác dụng tùy ý
 * Bao phủ đầy đủ 7 dạng bài toán chuẩn Vật lí 10 (D06–D12):
 *  - D06: Vật tự trượt xuống dốc (có/không ma sát; đứng yên nếu tan α ≤ μₙ)
 *  - D07: Truyền vận tốc ban đầu để vật đi lên dốc (dừng ở đỉnh khi tan α ≤ μₙ)
 *  - D08: Kéo lên bằng lực song song mặt dốc
 *  - D09: Kéo lên bằng lực hợp góc β với mặt dốc (giảm N, kiểm tra tách mặt phẳng N = 0)
 *  - D10: Đẩy lên dốc bằng lực nằm ngang (tăng N = mg cos α + F sin α)
 *  - D11: Tác dụng lực kéo xuống dốc
 *  - D12: Vật đi lên, dừng tại đỉnh (v = 0) rồi trượt ngược xuống nếu thắng ma sát nghỉ; ma sát đổi chiều!
 *
 * Quy ước trục tọa độ gắn với mặt phẳng nghiêng (lên dốc từ trái-dưới lên phải-trên):
 *  - +x: dọc mặt phẳng nghiêng HƯỚNG LÊN DỐC (x = 0 tại chân dốc, x = L tại đỉnh dốc)
 *  - +y: vuông góc mặt phẳng nghiêng HƯỚNG RA NGOÀI (lên-trái)
 *  - Trọng lực: Px = -mg sin α (hướng xuống dốc), Py = -mg cos α (ép vào mặt dốc)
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
    root.NKDynamicsModels.s02_incline = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Renderer) {
  'use strict';

  const SLOPE_LEN_M = 10.0; // Chiều dài mặt phẳng nghiêng 10 m

  const PRESETS = {
    D06: {
      code: 'D06',
      label: 'D06 Tự trượt',
      title: 'D06: Vật tự trượt xuống dốc',
      params: { m: 2, alphaDeg: 30, F1: 0, beta1Deg: 0, forceRef: 'slope', muStatic: 0.20, muKinetic: 0.20, separateMu: false, v0: 0, x0: 8.2, cutTime: 0, showForces: true, showDecomp: true, showNetForce: false, showGraph: false }
    },
    D07: {
      code: 'D07',
      label: 'D07 Lên dốc v₀',
      title: 'D07: Truyền v₀ đi lên dốc (dừng ở đỉnh)',
      params: { m: 2, alphaDeg: 25, F1: 0, beta1Deg: 0, forceRef: 'slope', muStatic: 0.60, muKinetic: 0.50, separateMu: true, v0: 8.0, x0: 1.0, cutTime: 0, showForces: true, showDecomp: true, showNetForce: false, showGraph: false, graphType: 'vt' }
    },
    D08: {
      code: 'D08',
      label: 'D08 Kéo // dốc',
      title: 'D08: Kéo lên song song mặt dốc',
      params: { m: 2, alphaDeg: 30, F1: 18, beta1Deg: 0, forceRef: 'slope', muStatic: 0.20, muKinetic: 0.20, separateMu: false, v0: 0, x0: 1.2, cutTime: 0, showForces: true, showDecomp: true, showNetForce: false, showGraph: false }
    },
    D09: {
      code: 'D09',
      label: 'D09 Kéo góc β',
      title: 'D09: Kéo lên hợp góc β với mặt dốc',
      params: { m: 2, alphaDeg: 30, F1: 20, beta1Deg: 30, forceRef: 'slope', muStatic: 0.20, muKinetic: 0.20, separateMu: false, v0: 0, x0: 1.2, cutTime: 0, showForces: true, showDecomp: true, showNetForce: false, showGraph: false }
    },
    D10: {
      code: 'D10',
      label: 'D10 Đẩy ngang',
      title: 'D10: Đẩy lên dốc bằng lực nằm ngang',
      params: { m: 2, alphaDeg: 30, F1: 24, beta1Deg: 0, forceRef: 'horizontal', muStatic: 0.20, muKinetic: 0.20, separateMu: false, v0: 0, x0: 1.2, cutTime: 0, showForces: true, showDecomp: true, showNetForce: false, showGraph: false }
    },
    D11: {
      code: 'D11',
      label: 'D11 Kéo xuống',
      title: 'D11: Tác dụng lực kéo xuống dốc',
      params: { m: 2, alphaDeg: 30, F1: 8, beta1Deg: 180, forceRef: 'slope', muStatic: 0.20, muKinetic: 0.20, separateMu: false, v0: 0, x0: 8.4, cutTime: 0, showForces: true, showDecomp: true, showNetForce: false, showGraph: false }
    },
    D12: {
      code: 'D12',
      label: 'D12 Lên→Xuống',
      title: 'D12: Lên dốc, dừng rồi trượt xuống (ma sát đổi chiều)',
      params: { m: 2, alphaDeg: 30, F1: 0, beta1Deg: 0, forceRef: 'slope', muStatic: 0.25, muKinetic: 0.20, separateMu: true, v0: 7.5, x0: 1.0, cutTime: 0, showForces: true, showDecomp: true, showNetForce: false, showGraph: false, graphType: 'vt' }
    }
  };

  // Schema điều khiển đầy đủ — giáo viên tùy chọn tick mục nào đưa ra Tab Cơ bản!
  const controlSchema = [
    { id: 'presets', label: 'Chọn nhanh D06 – D12', defaultBasic: true },
    { id: 'alpha', label: 'Góc nghiêng mặt dốc α (°)', defaultBasic: true },
    { id: 'force1', label: 'Lực kéo / đẩy F (N)', defaultBasic: true },
    { id: 'force_dir', label: 'Góc lực β & Chế độ lực ngang (D10)', defaultBasic: true },
    { id: 'mu', label: 'Hệ số ma sát μ', defaultBasic: true },
    { id: 'v0', label: 'Vận tốc ban đầu v₀ (m/s)', defaultBasic: true },
    { id: 'toggles_main', label: 'Bật/Tắt Lực, Chiếu, Ẩn KQ, Đồ thị', defaultBasic: true },
    { id: 'mass', label: 'Khối lượng m (kg)', defaultBasic: false },
    { id: 'cut_now', label: 'Nút ✋ Ngừng lực ngay', defaultBasic: false },
    { id: 'scrubber', label: 'Thanh tua thời gian t', defaultBasic: false },
    { id: 'separate_mu', label: 'Tách riêng μₙ (nghỉ) & μₜ (trượt)', defaultBasic: false },
    { id: 'x0', label: 'Vị trí ban đầu x₀ trên dốc (m)', defaultBasic: false },
    { id: 'cut_time', label: 'Hẹn giờ tự ngừng lực t_ngừng (s)', defaultBasic: false },
    { id: 'gravity', label: 'Gia tốc trọng trường g (9.8 / 9.81 / 10)', defaultBasic: false },
    { id: 'graph_select', label: 'Chọn loại đồ thị (x-t / v-t / a-t)', defaultBasic: false },
    { id: 'toggles_extra', label: 'Hệ trục Ox,Oy · Hợp lực · PT Newton · Nền', defaultBasic: false }
  ];

  function getEffectiveBetaDeg(obj) {
    const alpha = Core.clamp(Core.safeNum(obj.alphaDeg, 30), 5, 60);
    const beta = Core.safeNum(obj.beta1Deg, 0);
    // Khi chọn lực phương nằm ngang (D10), góc đo theo phương ngang -> so với trục +x (lên dốc góc α) thì lệch -α
    return obj.forceRef === 'horizontal' ? (beta - alpha) : beta;
  }

  function createDefaultState(cx, cy, style) {
    const obj = {
      type: 'hcn',
      isDynamicsLab: true,
      simId: 's02_incline',
      x: cx - 370,
      y: cy - 210,
      w: 740,
      h: 420,
      presetCode: 'D06',
      m: 2,
      g: 10,
      alphaDeg: 30,
      F1: 0,
      beta1Deg: 0,
      forceRef: 'slope', // 'slope' | 'horizontal'
      muStatic: 0.20,
      muKinetic: 0.20,
      separateMu: false,
      v0: 0,
      x0: 8.2,
      cutTime: 0,
      forceCutActive: false,
      // Runtime kinematics
      t: 0,
      posX: 8.2,
      distS: 0,
      vel: 0,
      peakInfo: null, // { t, posX, hMax } khi vật lên dốc đạt v = 0 (D07/D12)
      oscSpeed: 0.35,
      isRunning: false,
      // Visual layers
      showForces: true,
      showDecomp: true,
      showNetForce: false,
      showAxes: false,
      showEquations: true,
      showGraph: false,
      graphType: 'vt',
      hideResults: false,
      darkCard: false,
      colorScheme: 'standard',
      color: (style && style.color) || '#38BDF8',
      width: Math.max(1.8, (style && style.width) || 2.0),
      _uiTab: 'basic',
      _uiCustomizing: false
    };
    reset(obj);
    return obj;
  }

  function applyPreset(obj, code) {
    const p = PRESETS[code];
    if (!p) return;
    obj.presetCode = code;
    Object.assign(obj, p.params);
    reset(obj);
  }

  function evaluatePhysics(obj, velOverride) {
    const v = velOverride !== undefined ? velOverride : Core.safeNum(obj.vel, 0);
    const alphaDeg = Core.clamp(Core.safeNum(obj.alphaDeg, 30), 5, 60);
    const activeF = obj.forceCutActive ? 0 : Core.safeNum(obj.F1, 0);
    const effBetaDeg = getEffectiveBetaDeg(obj);

    // +x hướng LÊN dốc góc alphaDeg => slopeDownDeg = -alphaDeg
    const res = Core.solvePlanarBlockForces({
      m: obj.m,
      g: obj.g,
      slopeDownDeg: -alphaDeg,
      forces: [{ F: activeF, betaDeg: effBetaDeg, label: 'F' }],
      muStatic: obj.muStatic,
      muKinetic: obj.separateMu ? obj.muKinetic : obj.muStatic,
      separateMu: obj.separateMu,
      vel: v
    });
    res.alphaDeg = alphaDeg;
    res.alphaRad = Core.degToRad(alphaDeg);
    res.effBetaDeg = effBetaDeg;
    res.forceRef = obj.forceRef === 'horizontal' ? 'horizontal' : 'slope';
    res.tanAlpha = Math.tan(res.alphaRad);
    return res;
  }

  function ensureTimeline(obj) {
    if (!obj._tl || !Array.isArray(obj._tl.samples)) {
      obj._tl = Core.createTimeline();
    }
    return obj._tl;
  }

  function reset(obj) {
    obj.isRunning = false;
    obj.forceCutActive = false;
    obj.t = 0;
    obj.posX = Core.clamp(Core.safeNum(obj.x0, 1.2), 0.5, SLOPE_LEN_M - 0.6);
    obj.distS = 0;
    obj.vel = Core.safeNum(obj.v0, 0);
    obj.peakInfo = null;
    obj._tl = Core.createTimeline();
    const phys = evaluatePhysics(obj, obj.vel);
    Core.pushTimelineSample(obj._tl, {
      t: 0, x: obj.posX - obj.x0, posX: obj.posX, s: 0, v: obj.vel, a: phys.ax,
      N: phys.N, fFric: phys.fFric, FnetX: phys.FnetX, forceCutActive: false
    }, 0, true);
  }

  function onPlayStart(obj) {
    if (obj.posX <= 0.50 && obj.vel <= 0) {
      reset(obj);
      obj.isRunning = true;
    } else if (obj.posX >= SLOPE_LEN_M - 0.60 && obj.vel >= 0) {
      reset(obj);
      obj.isRunning = true;
    }
  }

  function cutForceNow(obj) {
    if (obj.forceCutActive) return;
    obj.forceCutActive = true;
    const tl = ensureTimeline(obj);
    const phys = evaluatePhysics(obj, obj.vel);
    tl.events.push({ t: obj.t, x: obj.posX - obj.x0, type: 'cut_force', label: 'Ngừng lực' });
    Core.pushTimelineSample(tl, {
      t: obj.t, x: obj.posX - obj.x0, posX: obj.posX, s: obj.distS, v: obj.vel, a: phys.ax,
      N: phys.N, fFric: phys.fFric, FnetX: phys.FnetX, forceCutActive: true
    }, 0, true);
  }

  function step(obj, dt) {
    const tl = ensureTimeline(obj);
    const prevV = obj.vel;
    const cutTime = !obj.forceCutActive && Core.safeNum(obj.cutTime, 0) > 0 ? obj.cutTime : null;

    const res = Core.integratePlanarStep(
      { t: obj.t, x: obj.posX, s: obj.distS, v: obj.vel },
      (_t, _x, v) => evaluatePhysics(obj, v),
      dt,
      {
        sMin: 0.45,
        sMax: SLOPE_LEN_M - 0.55,
        cutTime,
        onCutForce: () => {
          if (!obj.forceCutActive) {
            obj.forceCutActive = true;
            return true;
          }
          return false;
        }
      }
    );

    obj.t = res.t;
    obj.posX = res.x;
    obj.distS = res.s;
    obj.vel = res.v;

    const phys = evaluatePhysics(obj, obj.vel);
    if (res.events && res.events.length > 0) {
      for (const ev of res.events) {
        if (ev.type === 'zero_v' && prevV > 0) {
          const hMax = (ev.x - obj.x0) * Math.sin(phys.alphaRad);
          obj.peakInfo = {
            t: ev.t,
            posX: ev.x,
            dUp: ev.x - obj.x0,
            hMax: Math.max(0, hMax),
            reversed: !res.stoppedByFriction && phys.ax < -Core.EPS
          };
          ev.label = obj.peakInfo.reversed ? 'Đỉnh (đổi chiều MS)' : 'Đỉnh (dừng hẳn)';
        }
        tl.events.push({ ...ev, x: ev.x - obj.x0 });
      }
    }

    Core.pushTimelineSample(tl, {
      t: obj.t, x: obj.posX - obj.x0, posX: obj.posX, s: obj.distS, v: obj.vel, a: phys.ax,
      N: phys.N, fFric: phys.fFric, FnetX: phys.FnetX, forceCutActive: Boolean(obj.forceCutActive)
    }, 0.02, res.hitBound || res.stoppedByFriction || (res.events && res.events.length > 0));

    if (res.hitBound || res.stoppedByFriction) {
      obj.isRunning = false;
      return false;
    }
    return true;
  }

  function scrubToTime(obj, targetT) {
    const tl = ensureTimeline(obj);
    const sample = Core.findTimelineAt(tl, targetT);
    if (!sample) return;
    obj.isRunning = false;
    obj.t = sample.t;
    obj.posX = sample.posX !== undefined ? sample.posX : (obj.x0 + sample.x);
    obj.distS = sample.s;
    obj.vel = sample.v;
    obj.forceCutActive = Boolean(sample.forceCutActive);
  }

  // Geometry: Slope rises from bottom-left (xFoot, yBase) to top-right (xTop, yTop)
  function getGeom(obj) {
    const x0 = obj.x, y0 = obj.y;
    const w = Math.max(320, Math.abs(obj.w || 740));
    const h = Math.max(200, Math.abs(obj.h || 420));
    const sc = Core.clamp(Math.min(w / 560, h / 310), 0.78, 1.85);
    const alphaDeg = Core.clamp(Core.safeNum(obj.alphaDeg, 30), 5, 60);
    const alphaRad = Core.degToRad(alphaDeg);

    const yBase = y0 + h - 34 * sc;
    const xFoot = x0 + 46 * sc;
    const maxRunW = Math.max(160, w - 96 * sc);
    const maxRiseH = Math.max(80, h - 135 * sc);

    // Choose slope length in px so both run and rise fit cleanly inside the box
    const lenByRun = maxRunW / Math.max(0.25, Math.cos(alphaRad));
    const lenByRise = maxRiseH / Math.max(0.08, Math.sin(alphaRad));
    const slopeLenPx = Math.min(lenByRun, lenByRise, w * 0.82);

    const xTop = xFoot + slopeLenPx * Math.cos(alphaRad);
    const yTop = yBase - slopeLenPx * Math.sin(alphaRad);
    const pxPerM = slopeLenPx / SLOPE_LEN_M;

    // Unit vectors in SCREEN coords (y goes down):
    // +x (uphill): (cos α, -sin α)
    // +y (outward normal, up-left): (-sin α, -cos α)
    const ux = Math.cos(alphaRad);
    const uy = -Math.sin(alphaRad);
    const nx = -Math.sin(alphaRad);
    const ny = -Math.cos(alphaRad);

    const blockW = 42 * sc;
    const blockH = 26 * sc;
    const sClamped = Core.clamp(obj.posX, 0.4, SLOPE_LEN_M - 0.4);
    const contactX = xFoot + ux * (sClamped * pxPerM);
    const contactY = yBase + uy * (sClamped * pxPerM);
    const bx = contactX + nx * (blockH * 0.5);
    const by = contactY + ny * (blockH * 0.5);
    const forceScale = Math.max(2.4, 3.2 * sc);

    return {
      x0, y0, w, h, sc, alphaDeg, alphaRad,
      xFoot, yBase, xTop, yTop, slopeLenPx, pxPerM,
      ux, uy, nx, ny, blockW, blockH, contactX, contactY, bx, by, forceScale
    };
  }

  function getForceTipPos(obj, g) {
    const F = obj.forceCutActive ? 0 : Core.safeNum(obj.F1, 0);
    const effBetaRad = Core.degToRad(getEffectiveBetaDeg(obj));
    const len = Math.max(24 * g.sc, Math.min(120 * g.sc, F * g.forceScale));
    const dirX = Math.cos(effBetaRad) * g.ux + Math.sin(effBetaRad) * g.nx;
    const dirY = Math.cos(effBetaRad) * g.uy + Math.sin(effBetaRad) * g.ny;
    return { x: g.bx + dirX * len, y: g.by + dirY * len };
  }

  function hitTest(obj, px, py) {
    const g = getGeom(obj);
    if (obj.darkCard && px >= g.x0 && px <= g.x0 + g.w && py >= g.y0 && py <= g.y0 + g.h) return 0;
    const segDist = (x1, y1, x2, y2) => {
      const dx = x2 - x1, dy = y2 - y1;
      const l2 = dx * dx + dy * dy;
      if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
      const t = Core.clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    };
    const dSlope = segDist(g.xFoot, g.yBase, g.xTop, g.yTop);
    const dBase = segDist(g.xFoot, g.yBase, g.xTop, g.yBase);
    const dBlock = Math.max(0, Math.hypot(px - g.bx, py - g.by) - Math.max(g.blockW, g.blockH) * 0.75);
    return Math.min(dSlope, dBase, dBlock);
  }

  function getHandles(obj) {
    const g = getGeom(obj);
    const handles = [];
    if (!obj.forceCutActive && obj.showForces !== false && Core.safeNum(obj.F1, 0) > 0.1) {
      const tip = getForceTipPos(obj, g);
      handles.push({ x: tip.x, y: tip.y, role: 'dyn_f1_tip', isCurveControl: true });
    }
    if (!obj.isRunning) {
      handles.push({ x: g.xTop, y: g.yTop, role: 'dyn_slope_peak', isCurveControl: true });
      handles.push({ x: g.bx, y: g.by, role: 'dyn_block', isCurveControl: true });
    }
    return handles;
  }

  function dragHandle(obj, role, newX, newY) {
    const g = getGeom(obj);
    if (role === 'dyn_f1_tip') {
      const dx = newX - g.bx;
      const dy = newY - g.by;
      const lenPx = Math.hypot(dx, dy);
      const newF = Core.clamp(Math.round((lenPx / g.forceScale) * 2) / 2, 0, 50);
      // Project onto (+x uphill, +y outward normal)
      const compX = dx * g.ux + dy * g.uy;
      const compY = dx * g.nx + dy * g.ny;
      const slopeBeta = Core.radToDeg(Math.atan2(compY, compX));
      obj.F1 = newF;
      if (obj.forceRef === 'horizontal') {
        obj.beta1Deg = Core.clamp(Math.round((slopeBeta + g.alphaDeg) / 5) * 5, -45, 45);
      } else {
        obj.beta1Deg = Core.clamp(Math.round(slopeBeta / 5) * 5, -60, 180);
      }
      if (!obj.isRunning && obj.t === 0) reset(obj);
      return true;
    }
    if (role === 'dyn_slope_peak' && !obj.isRunning) {
      const run = Math.max(40, newX - g.xFoot);
      const rise = Math.max(10, g.yBase - newY);
      const deg = Core.clamp(Math.round(Core.radToDeg(Math.atan2(rise, run))), 5, 60);
      obj.alphaDeg = deg;
      reset(obj);
      return true;
    }
    if (role === 'dyn_block' && !obj.isRunning) {
      const projPx = (newX - g.xFoot) * g.ux + (newY - g.yBase) * g.uy;
      const nextX = Core.clamp(projPx / g.pxPerM, 0.5, SLOPE_LEN_M - 0.6);
      obj.x0 = +nextX.toFixed(2);
      reset(obj);
      return true;
    }
    return false;
  }

  function buildEquationLines(obj, phys) {
    const hide = Boolean(obj.hideResults);
    const activeF = obj.forceCutActive ? 0 : Core.safeNum(obj.F1, 0);
    const aDeg = Math.round(phys.alphaDeg);
    const lines = [];

    let stText = 'TRẠNG THÁI: Đứng yên trên dốc';
    let stCol = '#94A3B8';
    if (phys.liftedOff) {
      stText = '⚠ VẬT TÁCH KHỎI MẶT DỐC (N = 0)';
      stCol = '#F87171';
    } else if (phys.motionState === 'static') {
      stText = 'ĐỨNG YÊN — Ma sát nghỉ cân bằng';
      stCol = '#C084FC';
    } else if (phys.motionState === 'sliding') {
      if (obj.vel > Core.VEL_EPS || (Math.abs(obj.vel) < Core.VEL_EPS && phys.ax > 0)) {
        stText = '↗ ĐANG LÊN DỐC (Fmst hướng XUỐNG dốc)';
        stCol = '#38BDF8';
      } else {
        stText = '↙ ĐANG XUỐNG DỐC (Fmst hướng LÊN dốc)';
        stCol = '#FB923C';
      }
    }
    lines.push({ text: hide ? 'Trạng thái: ❓ (Đang ẩn kết quả)' : stText, color: hide ? '#FACC15' : stCol, bold: true });

    const muTxt = obj.separateMu
      ? `μₙ=${Core.fmt(obj.muStatic, 2)}, μₜ=${Core.fmt(obj.muKinetic, 2)}`
      : `μ=${Core.fmt(obj.muStatic, 2)}`;
    const fTxt = activeF <= 0
      ? 'F=0'
      : (phys.forceRef === 'horizontal' ? `F=${Core.fmt(activeF, 1)}N (ngang)` : `F=${Core.fmt(activeF, 1)}N (β=${Math.round(obj.beta1Deg || 0)}°)`);
    lines.push({ text: `α=${aDeg}° · m=${Core.fmt(phys.m, 1)}kg · ${fTxt} · ${muTxt} · v₀=${Core.fmt(obj.v0, 1)}`, color: '#E2E8F0' });

    if (hide) {
      lines.push({ text: 'Oy: N = ? N   |   Ox: a = ? m/s²', color: '#FACC15', bold: true });
      lines.push({ text: 'Fms = ? N   |   v = ? m/s   |   s = ? m', color: '#FACC15' });
      return lines;
    }

    // Oy equation
    let oyEq = `Oy: N = mg·cos${aDeg}°`;
    if (activeF > 0) {
      if (phys.forceRef === 'horizontal') oyEq = `Oy: N = mg·cos${aDeg}° + F·sin${aDeg}°`;
      else if (Math.abs(phys.effBetaDeg) > 1) {
        oyEq = phys.effBetaDeg > 0
          ? `Oy: N = mg·cos${aDeg}° − F·sin${Math.round(phys.effBetaDeg)}°`
          : `Oy: N = mg·cos${aDeg}° + F·sin${Math.abs(Math.round(phys.effBetaDeg))}°`;
      }
    }
    lines.push({ text: `${oyEq} = ${Core.fmt(phys.N, 2)} N`, color: '#7DD3FC' });

    // Ox equation (chiều dương +x hướng LÊN dốc)
    const fricLbl = phys.isStatic ? 'Fmsn' : 'Fmst';
    const fricDir = phys.fFric > 1e-4 ? '↗lên' : (phys.fFric < -1e-4 ? '↙xuống' : '');
    if (phys.isStatic && Math.abs(phys.fDrive) > Core.EPS) {
      lines.push({
        text: `Ox: |Fđẩy|=${Core.fmt(Math.abs(phys.fDrive), 2)} ≤ μₙN=${Core.fmt(phys.fFricMax, 2)} ⇒ a=0, Fmsn=${Core.fmt(Math.abs(phys.fFric), 2)}N (${fricDir})`,
        color: '#E9D5FF'
      });
    } else {
      lines.push({
        text: `Ox (+lên): Px=${Core.fmt(phys.Px, 2)}, ${fricLbl}=${Core.fmt(Math.abs(phys.fFric), 2)}N(${fricDir}) ⇒ a=${Core.fmt(phys.ax, 2)} m/s²`,
        color: '#A3E635',
        bold: true
      });
    }

    let kinLine = `t=${Core.fmt(obj.t, 2)}s · v=${Core.fmt(obj.vel, 2)} m/s · s=${Core.fmt(obj.distS, 2)}m`;
    if (obj.peakInfo) {
      kinLine += ` · h_max=${Core.fmt(obj.peakInfo.hMax, 2)}m`;
    }
    lines.push({ text: kinLine, color: '#FFD54F' });
    return lines;
  }

  function draw(ctx, obj) {
    if (!Renderer) return;
    const g = getGeom(obj);
    const phys = evaluatePhysics(obj, obj.vel);
    const pal = Renderer.getPalette(obj);
    const surf = Renderer.getSurfaceColors(obj, ctx.strokeStyle);
    const sc = g.sc;

    ctx.save();

    if (obj.darkCard) {
      Renderer.drawRoundedRect(ctx, g.x0, g.y0, g.w, g.h, 12 * sc);
      ctx.fillStyle = '#121212';
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.stroke();
    }

    // Inclined plane right-triangle fill + borders
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.xFoot, g.yBase);
    ctx.lineTo(g.xTop, g.yBase);
    ctx.lineTo(g.xTop, g.yTop);
    ctx.closePath();
    ctx.fillStyle = surf.isDark ? 'rgba(56,189,248,0.09)' : 'rgba(37,99,235,0.07)';
    ctx.fill();
    ctx.strokeStyle = surf.track;
    ctx.lineWidth = 2.4 * sc;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Hatching along horizontal base
    ctx.lineWidth = 1.0 * sc;
    ctx.globalAlpha = 0.55;
    for (let x = g.xFoot + 6 * sc; x <= g.xTop - 4 * sc; x += 14 * sc) {
      ctx.beginPath();
      ctx.moveTo(x, g.yBase);
      ctx.lineTo(x - 6 * sc, g.yBase + 7 * sc);
      ctx.stroke();
    }
    ctx.restore();

    // Angle arc α at bottom-left foot
    const rArc = Math.min(36 * sc, g.slopeLenPx * 0.22);
    ctx.save();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.6 * sc;
    ctx.beginPath();
    ctx.arc(g.xFoot, g.yBase, rArc, -g.alphaRad, 0);
    ctx.stroke();
    ctx.font = `700 ${Math.round(11.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const midA = -g.alphaRad * 0.45;
    ctx.fillText(`α=${Math.round(g.alphaDeg)}°`, g.xFoot + Math.cos(midA) * (rArc + 8 * sc), g.yBase + Math.sin(midA) * (rArc + 8 * sc));
    ctx.restore();

    // Meter ticks along the slope (0m, 2m, ..., 10m)
    ctx.save();
    ctx.font = `600 ${Math.round(9.5 * sc)}px monospace`;
    ctx.fillStyle = surf.subText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    if (obj.showTrackScale) {
      for (let m = 0; m <= SLOPE_LEN_M; m += 2) {
        const tx = g.xFoot + g.ux * (m * g.pxPerM);
        const ty = g.yBase + g.uy * (m * g.pxPerM);
        ctx.strokeStyle = surf.subText;
        ctx.lineWidth = 1.1 * sc;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - g.nx * 5 * sc, ty - g.ny * 5 * sc);
        ctx.stroke();
        if (m > 0 && m < SLOPE_LEN_M) {
          ctx.fillText(`${m}m`, tx - g.nx * 10 * sc, ty - g.ny * 10 * sc);
        }
      }
    }
    ctx.restore();

    // Peak marker for D07/D12 when v = 0 occurred on slope
    if (obj.peakInfo && !obj.hideResults) {
      const pkX = g.xFoot + g.ux * (Core.clamp(obj.peakInfo.posX, 0.4, SLOPE_LEN_M - 0.4) * g.pxPerM);
      const pkY = g.yBase + g.uy * (Core.clamp(obj.peakInfo.posX, 0.4, SLOPE_LEN_M - 0.4) * g.pxPerM);
      ctx.save();
      ctx.strokeStyle = '#FACC15';
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.lineWidth = 1.3 * sc;
      ctx.beginPath();
      ctx.moveTo(pkX, pkY);
      ctx.lineTo(pkX, g.yBase);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(pkX, pkY, 4 * sc, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = 'left';
      ctx.fillText(`Đỉnh (h=${Core.fmt(obj.peakInfo.hMax, 2)}m)`, pkX + 6 * sc, pkY - 12 * sc);
      ctx.restore();
    }

    // Hệ trục tọa độ Oxy: Ox cùng chiều chuyển động, Oy vuông góc hướng ra khỏi mặt nghiêng (mặc định ẩn)
    if (obj.showAxes) {
      const movingUp = (obj.v > 0.05) || (Math.abs(obj.v) <= 0.05 && ((obj.v0 || 0) > 0.05 || obj.presetCode === 'D07' || obj.presetCode === 'D09' || obj.presetCode === 'D12'));
      const oxAngle = movingUp ? -g.alphaRad : (Math.PI - g.alphaRad);
      const oyAngle = -Math.PI * 0.5 - g.alphaRad;
      const ax = g.xFoot + 95 * sc;
      const ay = Math.max(g.yTop + 36 * sc, g.yBase - 140 * sc);
      const axCol = surf.isDark ? '#F8FAFC' : '#1E293B';
      Renderer.drawAxes(ctx, ax, ay, oxAngle, 64 * sc, sc, axCol, surf.halo, { oyAngleRad: oyAngle, hostObj: obj });
    }

    // Block (rotated parallel to slope; lifts off slightly if N == 0)
    const liftOffPx = phys.liftedOff ? 12 * sc : 0;
    const cx = g.bx + g.nx * liftOffPx;
    const cy = g.by + g.ny * liftOffPx;

    ctx.save();
    ctx.translate(cx, cy);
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

    // Center dot G
    ctx.beginPath();
    ctx.arc(cx, cy, 2.7 * sc, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Velocity vector v parallel to slope (offset outward along +y)
    if (Math.abs(obj.vel) > 0.08) {
      const vLen = Core.clamp(Math.abs(obj.vel) * 9 * sc, 18 * sc, 68 * sc) * Math.sign(obj.vel);
      const vx0 = cx + g.nx * (g.blockH * 0.5 + 14 * sc);
      const vy0 = cy + g.ny * (g.blockH * 0.5 + 14 * sc);
      Renderer.drawLabeledArrow(ctx, vx0, vy0, vx0 + g.ux * vLen, vy0 + g.uy * vLen, {
        obj, sc, color: pal.vel, lineWidth: 2.2, label: 'v', fontSize: 12, halo: surf.halo,
        lxOff: g.ux * Math.sign(vLen) * 10 * sc, lyOff: g.uy * Math.sign(vLen) * 10 * sc - 4 * sc
      });
    }

    // Force vectors
    if (obj.showForces !== false) {
      const fScale = g.forceScale;
      const clampLen = (Nval) => Nval > 1e-4 ? Core.clamp(Nval * fScale, 20 * sc, 112 * sc) : 0;

      // 1. Gravity P (strictly vertical downward) + optional projections Px, Py
      const pLen = clampLen(phys.P);
      const pTipX = cx;
      const pTipY = cy + pLen;

      if (obj.showDecomp) {
        const pxLen = pLen * Math.sin(g.alphaRad); // along -x (downhill)
        const pyLen = pLen * Math.cos(g.alphaRad); // along -y (into slope)
        const pxTipX = cx - g.ux * pxLen;
        const pxTipY = cy - g.uy * pxLen;
        const pyTipX = cx - g.nx * pyLen;
        const pyTipY = cy - g.ny * pyLen;

        // Dotted decomposition box
        ctx.save();
        ctx.strokeStyle = pal.comp;
        ctx.globalAlpha = 0.6;
        ctx.setLineDash([3 * sc, 3 * sc]);
        ctx.lineWidth = 1.2 * sc;
        ctx.beginPath();
        ctx.moveTo(pTipX, pTipY); ctx.lineTo(pxTipX, pxTipY);
        ctx.moveTo(pTipX, pTipY); ctx.lineTo(pyTipX, pyTipY);
        ctx.stroke();
        ctx.restore();

        Renderer.drawLabeledArrow(ctx, cx, cy, pxTipX, pxTipY, {
          obj, sc, color: pal.comp, dashed: true, label: 'Px', fontSize: 11.5, halo: surf.halo,
          lxOff: -g.ux * 10 * sc - 12 * sc, lyOff: -g.uy * 10 * sc + 12 * sc
        });
        Renderer.drawLabeledArrow(ctx, cx, cy, pyTipX, pyTipY, {
          obj, sc, color: pal.comp, dashed: true, label: 'Py', fontSize: 11.5, halo: surf.halo,
          lxOff: -g.nx * 10 * sc + 12 * sc, lyOff: -g.ny * 10 * sc + 8 * sc
        });
      }

      Renderer.drawLabeledArrow(ctx, cx, cy, pTipX, pTipY, {
        obj, sc, color: pal.P, label: 'P', halo: surf.halo, lxOff: -12 * sc, lyOff: 6 * sc
      });

      // 2. Normal reaction N (along +y outward normal)
      if (!phys.liftedOff && phys.N > 1e-4) {
        const nLen = clampLen(phys.N);
        Renderer.drawLabeledArrow(ctx, cx, cy, cx + g.nx * nLen, cy + g.ny * nLen, {
          obj, sc, color: pal.N, label: 'N', halo: surf.halo,
          lxOff: g.nx * 12 * sc - 10 * sc, lyOff: g.ny * 12 * sc
        });
      }

      // 3. Applied force F (slope-relative or horizontal D10) + optional projections Fx, Fy
      const fItem = phys.forces[0];
      if (fItem && fItem.active) {
        const len = clampLen(fItem.F);
        const dirX = Math.cos(fItem.betaRad) * g.ux + Math.sin(fItem.betaRad) * g.nx;
        const dirY = Math.cos(fItem.betaRad) * g.uy + Math.sin(fItem.betaRad) * g.ny;
        const tipX = cx + dirX * len;
        const tipY = cy + dirY * len;

        if (obj.showDecomp && Math.abs(Math.sin(fItem.betaRad)) > 0.05 && Math.abs(Math.cos(fItem.betaRad)) > 0.05) {
          const fxLen = len * Math.cos(fItem.betaRad);
          const fyLen = len * Math.sin(fItem.betaRad);
          const fxTipX = cx + g.ux * fxLen, fxTipY = cy + g.uy * fxLen;
          const fyTipX = cx + g.nx * fyLen, fyTipY = cy + g.ny * fyLen;
          ctx.save();
          ctx.strokeStyle = pal.F1;
          ctx.globalAlpha = 0.55;
          ctx.setLineDash([3 * sc, 3 * sc]);
          ctx.lineWidth = 1.2 * sc;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY); ctx.lineTo(fxTipX, fxTipY);
          ctx.moveTo(tipX, tipY); ctx.lineTo(fyTipX, fyTipY);
          ctx.stroke();
          ctx.restore();

          Renderer.drawLabeledArrow(ctx, cx, cy, fxTipX, fxTipY, {
            obj, sc, color: pal.F1, dashed: true, label: 'Fx', fontSize: 11, halo: surf.halo,
            lxOff: g.ux * Math.sign(fxLen) * 12 * sc, lyOff: g.uy * Math.sign(fxLen) * 12 * sc - 10 * sc
          });
          Renderer.drawLabeledArrow(ctx, cx, cy, fyTipX, fyTipY, {
            obj, sc, color: pal.F1, dashed: true, label: 'Fy', fontSize: 11, halo: surf.halo,
            lxOff: g.nx * Math.sign(fyLen) * 10 * sc + 16 * sc, lyOff: g.ny * Math.sign(fyLen) * 10 * sc - 4 * sc
          });
        }

        Renderer.drawLabeledArrow(ctx, cx, cy, tipX, tipY, {
          obj, sc, color: pal.F1, label: 'F', halo: surf.halo,
          lxOff: dirX * 12 * sc + 4 * sc, lyOff: dirY * 12 * sc - 4 * sc
        });
      }

      // 4. Friction Fmsn / Fmst at contact surface (flips automatically when velocity reverses in D12!)
      if (!phys.liftedOff && Math.abs(phys.fFric) > 1e-4) {
        const frLen = clampLen(Math.abs(phys.fFric)) * Math.sign(phys.fFric);
        const frX = g.contactX + g.nx * 2 * sc;
        const frY = g.contactY + g.ny * 2 * sc;
        const frLbl = phys.isStatic ? 'Fmsn' : 'Fmst';
        Renderer.drawLabeledArrow(ctx, frX, frY, frX + g.ux * frLen, frY + g.uy * frLen, {
          obj, sc, color: pal.Fms, label: frLbl, halo: surf.halo,
          lxOff: g.ux * Math.sign(frLen) * 16 * sc + g.nx * 14 * sc,
          lyOff: g.uy * Math.sign(frLen) * 16 * sc + g.ny * 14 * sc
        });
      }

      // 5. Net Force Fhl
      if (obj.showNetForce && phys.Fnet > 1e-4) {
        const netLen = clampLen(phys.Fnet);
        const netUx = (phys.FnetX / phys.Fnet) * g.ux + (phys.FnetY / phys.Fnet) * g.nx;
        const netUy = (phys.FnetX / phys.Fnet) * g.uy + (phys.FnetY / phys.Fnet) * g.ny;
        const ox = cx + g.nx * (g.blockH * 0.5 + 24 * sc);
        const oy = cy + g.ny * (g.blockH * 0.5 + 24 * sc);
        Renderer.drawLabeledArrow(ctx, ox, oy, ox + netUx * netLen, oy + netUy * netLen, {
          obj, sc, color: pal.Fnet, lineWidth: 3.1, label: 'Fhl', halo: surf.halo,
          lxOff: netUx * 14 * sc, lyOff: netUy * 14 * sc - 6 * sc
        });
      }
    }

    // Top HUD: Equations card (top-left) + Optional Live Graph (top-right)
    const topY = g.y0 + 10 * sc;
    if (obj.showEquations !== false) {
      const hudW = Math.min(obj.showGraph ? g.w * 0.52 : g.w * 0.62, 380 * sc);
      const eqLines = buildEquationLines(obj, phys);
      const presetTitle = (PRESETS[obj.presetCode] && PRESETS[obj.presetCode].title) || 'S02: Mặt phẳng nghiêng';
      Renderer.drawHudCard(ctx, { x: g.x0 + 10 * sc, y: topY, w: hudW }, eqLines, sc, `⚡ ${presetTitle}`, '#38BDF8');
    }

    if (obj.showGraph) {
      const gw = Math.min(g.w * 0.42, 270 * sc);
      const gh = Math.min(g.h * 0.38, 128 * sc);
      const gx = g.x0 + g.w - gw - 10 * sc;
      Renderer.drawLiveGraph(ctx, { x: gx, y: topY, w: gw, h: gh }, ensureTimeline(obj), obj.graphType || 'vt', obj.t, obj.hideResults, sc);
    }

    ctx.restore();
  }

  function renderControl(ctrlId, obj, helpers, ui) {
    const { createBtn, createTouchSlider } = ui;

    const onParamEdit = () => {
      if (obj.isRunning || obj.t > 0) reset(obj);
      helpers.redraw();
    };

    if (ctrlId === 'presets') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      Object.keys(PRESETS).forEach((code) => {
        const p = PRESETS[code];
        wrap.appendChild(createBtn(
          p.label,
          obj.presetCode === code ? '#0284C7' : '#334155',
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

    if (ctrlId === 'alpha') {
      return createTouchSlider({
        label: 'Góc nghiêng mặt dốc α',
        min: 5, max: 60, step: 1,
        value: Math.round(Core.safeNum(obj.alphaDeg, 30)),
        fmt: (v) => `${Math.round(v)}°`,
        onChange: (v) => { obj.alphaDeg = v; onParamEdit(); }
      });
    }

    if (ctrlId === 'force1') {
      return createTouchSlider({
        label: 'Lực kéo / đẩy F',
        min: 0, max: 50, step: 0.5,
        value: Core.safeNum(obj.F1, 0),
        fmt: (v) => v <= 0 ? '0 N (Không lực)' : `${v.toFixed(1)} N`,
        onChange: (v) => { obj.F1 = v; obj.forceCutActive = false; onParamEdit(); }
      });
    }

    if (ctrlId === 'force_dir') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const refRow = document.createElement('div');
      refRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      refRow.appendChild(createBtn('📐 Theo mặt dốc', obj.forceRef !== 'horizontal' ? '#0F766E' : '#334155', () => {
        obj.forceRef = 'slope'; onParamEdit(); helpers.rerenderPanel();
      }, { minHeight: 28, fontSize: 10.5 }));
      refRow.appendChild(createBtn('➡ Nằm ngang (D10)', obj.forceRef === 'horizontal' ? '#9333EA' : '#334155', () => {
        obj.forceRef = 'horizontal'; obj.beta1Deg = 0; onParamEdit(); helpers.rerenderPanel();
      }, { minHeight: 28, fontSize: 10.5 }));
      box.appendChild(refRow);

      if (obj.forceRef !== 'horizontal') {
        box.appendChild(createTouchSlider({
          label: 'Góc lực β với mặt dốc (0°=lên, 180°=xuống)',
          min: -45, max: 180, step: 5,
          value: Math.round(Core.safeNum(obj.beta1Deg, 0)),
          fmt: (v) => `${Math.round(v)}°`,
          onChange: (v) => { obj.beta1Deg = v; onParamEdit(); }
        }));
      }
      return box;
    }

    if (ctrlId === 'mu') {
      return createTouchSlider({
        label: obj.separateMu ? 'Ma sát nghỉ μₙ' : 'Hệ số ma sát μ',
        min: 0, max: 0.9, step: 0.05,
        value: Core.safeNum(obj.muStatic, 0.2),
        fmt: (v) => v <= 0 ? '0 (Nhẵn)' : v.toFixed(2),
        onChange: (v) => {
          obj.muStatic = v;
          if (!obj.separateMu) obj.muKinetic = v;
          onParamEdit();
        }
      });
    }

    if (ctrlId === 'v0') {
      return createTouchSlider({
        label: 'Vận tốc đầu v₀ (+ lên dốc, − xuống dốc)',
        min: -10, max: 12, step: 0.5,
        value: Core.safeNum(obj.v0, 0),
        fmt: (v) => `${v.toFixed(1)} m/s`,
        onChange: (v) => { obj.v0 = v; onParamEdit(); }
      });
    }

    if (ctrlId === 'mass') {
      return createTouchSlider({
        label: 'Khối lượng m',
        min: 0.5, max: 10, step: 0.5,
        value: Core.safeNum(obj.m, 2),
        fmt: (v) => `${v.toFixed(1)} kg`,
        onChange: (v) => { obj.m = v; onParamEdit(); }
      });
    }

    if (ctrlId === 'cut_now') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:5px;';
      row.appendChild(createBtn(
        obj.forceCutActive ? '✅ Đã ngừng lực (Bấm bật lại)' : '✋ Ngừng lực ngay',
        obj.forceCutActive ? '#0F766E' : '#DC2626',
        () => {
          if (obj.forceCutActive) obj.forceCutActive = false;
          else cutForceNow(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 32, fontSize: 11.5 }
      ));
      return row;
    }

    if (ctrlId === 'toggles_main') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      grid.appendChild(createBtn(obj.showForces !== false ? '📐 Lực: Bật' : '📐 Lực: Tắt', obj.showForces !== false ? '#0284C7' : '#334155', () => {
        obj.showForces = obj.showForces === false; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.showDecomp ? '✂ Chiếu P,F: Bật' : '✂ Chiếu P,F: Tắt', obj.showDecomp ? '#0F766E' : '#334155', () => {
        obj.showDecomp = !obj.showDecomp; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.hideResults ? '🙈 Đang ẩn KQ' : '👁 Hiện KQ', obj.hideResults ? '#D97706' : '#059669', () => {
        obj.hideResults = !obj.hideResults; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.showGraph ? '📈 Đồ thị: Bật' : '📈 Đồ thị: Tắt', obj.showGraph ? '#7C3AED' : '#334155', () => {
        obj.showGraph = !obj.showGraph; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.showAxes ? '┼ Trục Oxy: Bật' : '┼ Trục Oxy: Tắt', obj.showAxes ? '#0284C7' : '#334155', () => {
        obj.showAxes = !obj.showAxes; helpers.redraw(); helpers.rerenderPanel();
      }));
      return grid;
    }

    if (ctrlId === 'scrubber') {
      const tl = ensureTimeline(obj);
      const maxT = tl.samples.length > 0 ? tl.samples[tl.samples.length - 1].t : 0;
      if (maxT <= 0.01) return null;
      return createTouchSlider({
        label: 'Tua thời gian t',
        min: 0, max: +maxT.toFixed(2), step: 0.02,
        value: Math.min(maxT, Core.safeNum(obj.t, 0)),
        fmt: (v) => `${v.toFixed(2)} s`,
        onChange: (v) => { scrubToTime(obj, v); helpers.redraw(); }
      });
    }

    if (ctrlId === 'separate_mu') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      box.appendChild(createBtn(
        obj.separateMu ? '🔓 Đang tách riêng μₙ & μₜ' : '🔒 Khóa μₙ = μₜ (bấm để tách)',
        obj.separateMu ? '#9333EA' : '#334155',
        () => {
          obj.separateMu = !obj.separateMu;
          if (!obj.separateMu) obj.muKinetic = obj.muStatic;
          else obj.muKinetic = Math.max(0, +(obj.muStatic * 0.8).toFixed(2));
          onParamEdit();
          helpers.rerenderPanel();
        },
        { minHeight: 30, fontSize: 11 }
      ));
      if (obj.separateMu) {
        box.appendChild(createTouchSlider({
          label: 'Ma sát trượt μₜ',
          min: 0, max: 0.9, step: 0.05,
          value: Core.safeNum(obj.muKinetic, 0.2),
          fmt: (v) => v.toFixed(2),
          onChange: (v) => { obj.muKinetic = v; onParamEdit(); }
        }));
      }
      return box;
    }

    if (ctrlId === 'x0') {
      return createTouchSlider({
        label: 'Vị trí đầu x₀ (0=chân, 9=đỉnh)',
        min: 0.6, max: 9.2, step: 0.2,
        value: Core.safeNum(obj.x0, 1.2),
        fmt: (v) => `${v.toFixed(1)} m`,
        onChange: (v) => { obj.x0 = v; onParamEdit(); }
      });
    }

    if (ctrlId === 'cut_time') {
      return createTouchSlider({
        label: 'Tự ngừng lực sau t_ngừng (0 = tắt)',
        min: 0, max: 5, step: 0.5,
        value: Core.safeNum(obj.cutTime, 0),
        fmt: (v) => v <= 0 ? 'Tắt' : `${v.toFixed(1)} s`,
        onChange: (v) => { obj.cutTime = v; onParamEdit(); }
      });
    }

    if (ctrlId === 'gravity') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:4px;';
      const lbl = document.createElement('span');
      lbl.textContent = 'g:';
      lbl.style.cssText = 'font-size:11.5px;color:#CBD5E1;font-weight:700;padding:0 4px;';
      row.appendChild(lbl);
      [9.8, 9.81, 10].forEach((gv) => {
        row.appendChild(createBtn(String(gv), Math.abs((obj.g || 10) - gv) < 1e-3 ? '#0284C7' : '#334155', () => {
          obj.g = gv; onParamEdit(); helpers.rerenderPanel();
        }, { minHeight: 28, fontSize: 11 }));
      });
      return row;
    }

    if (ctrlId === 'graph_select') {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      [['xt', 'x – t'], ['vt', 'v – t'], ['at', 'a – t']].forEach(([k, lbl]) => {
        row.appendChild(createBtn(lbl, (obj.graphType || 'vt') === k ? '#7C3AED' : '#334155', () => {
          obj.graphType = k; obj.showGraph = true; helpers.redraw(); helpers.rerenderPanel();
        }, { minHeight: 28, fontSize: 11 }));
      });
      return row;
    }

    if (ctrlId === 'toggles_extra') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      grid.appendChild(createBtn(obj.showAxes ? '┼ Ox,Oy: Bật' : '┼ Ox,Oy: Tắt', obj.showAxes ? '#0284C7' : '#334155', () => {
        obj.showAxes = !obj.showAxes; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.showNetForce ? '⇒ Hợp lực: Bật' : '⇒ Hợp lực: Tắt', obj.showNetForce ? '#A21CAF' : '#334155', () => {
        obj.showNetForce = !obj.showNetForce; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.showEquations !== false ? '📝 PT Newton: Bật' : '📝 PT Newton: Tắt', obj.showEquations !== false ? '#0F766E' : '#334155', () => {
        obj.showEquations = obj.showEquations === false; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.darkCard ? '🌑 Nền đen' : '🪟 Trong suốt', obj.darkCard ? '#1E293B' : '#334155', () => {
        obj.darkCard = !obj.darkCard; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.colorScheme === 'tv3' ? '🎨 3 màu TV' : '🎨 Đa sắc lực', obj.colorScheme === 'tv3' ? '#D97706' : '#334155', () => {
        obj.colorScheme = obj.colorScheme === 'tv3' ? 'standard' : 'tv3'; helpers.redraw(); helpers.rerenderPanel();
      }));
      return grid;
    }

    return null;
  }

  return {
    id: 's02_incline',
    shapeId: 'vl10_dyn_s02_incline',
    title: '⚡ ĐL II: Mặt phẳng nghiêng',
    presets: PRESETS,
    controlSchema,
    getEffectiveBetaDeg,
    createDefaultState,
    applyPreset,
    evaluatePhysics,
    reset,
    onPlayStart,
    cutForceNow,
    step,
    scrubToTime,
    getGeom,
    hitTest,
    getHandles,
    dragHandle,
    buildEquationLines,
    draw,
    renderControl
  };
});
