/**
 * NKPdf Dynamics Lab — Mô hình Dựng hình động thông minh: PHÂN TÍCH LỰC & CÂN BẰNG TĨNH (Vật lí 10)
 * Hợp nhất & nâng cấp toàn diện 8 mô hình phân tích lực kinh điển vào 1 công cụ tương tác duy nhất:
 *   1. Vật treo 1 dây thẳng đứng (T = P = mg)
 *   2. Vật treo 2 dây đối xứng AA' (T₁ = T₂ = P / (2 cos α))
 *   3. Vật kéo dây ngang / xiên trên mặt ngang (N = P − F sin β, Fms = F cos β)
 *   4. Quả cầu treo dây nghiêng tựa tường đứng (T = P / cos α, N = P tan α)
 *   5. Treo vật góc tường OAB (T_B = P / cos α, T_A = P tan α)
 *   6. Treo vật 2 cột lệch AOB (T₁ = P cos β / sin(α+β), T₂ = P cos α / sin(α+β))
 *   7. Vật trên mặt phẳng nghiêng có dây giữ (T = P sin α, N = P cos α, phân tích Px, Py)
 *   8. Thanh ngang AB tựa bản lề B + dây treo CA (T = P / sin α, N = P cot α)
 *
 * Tính năng thông minh:
 *   - Giải cân bằng tĩnh chính xác hệ SI (ΣFx = 0, ΣFy = 0) với tỷ lệ chiều dài vectơ đồng nhất (đóng khít hình bình hành & phép chiếu!)
 *   - Kéo trực tiếp nút treo / điểm neo tường / đỉnh dốc / đầu lực F trên bảng để biến thiên góc và lực theo thời gian thực
 *   - Chuyển đổi tức thì 2 phương pháp giải chuẩn SGK: Phân tích trục Oxy | Quy tắc hình bình hành | Cả hai | Chỉ lực chính
 *   - Hỗ trợ kéo nhãn vectơ quanh đầu mũi tên (orbit label drag), chế độ Ẩn đáp số, Nền tối / Trong suốt, Đa sắc / 3 màu TV.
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
    root.NKDynamicsModels.ptl_force_analysis = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Renderer) {
  'use strict';

  const SUB_MODELS = [
    {
      id: 'm1_treo_1_day',
      num: 1,
      chip: '1. Treo 1 dây',
      title: '1. Vật treo 1 dây thẳng đứng',
      dragHint: 'Kéo đầu mũi tên P lên/xuống để đổi khối lượng m',
      defaults: { alphaDeg: 30, betaDeg: 0, F: 10 },
      hasAlpha: false,
      hasBeta: false,
      hasF: false,
      hasFriction: false
    },
    {
      id: 'm2_treo_2_day',
      num: 2,
      chip: "2. Treo 2 dây AA'",
      title: "2. Vật treo 2 dây đối xứng AA'",
      dragHint: 'Kéo nút treo O lên/xuống để đổi góc α trực tiếp',
      defaults: { alphaDeg: 45, betaDeg: 45, F: 10 },
      alphaLabel: 'Góc dây với phương đứng α',
      alphaMin: 10,
      alphaMax: 78,
      hasAlpha: true,
      hasBeta: false,
      hasF: false,
      hasFriction: false
    },
    {
      id: 'm3_keo_ngang',
      num: 3,
      chip: '3. Vật kéo dây',
      title: '3. Vật kéo dây ngang / xiên',
      dragHint: 'Kéo đầu mũi tên lực F để đổi độ lớn F và góc nghiêng β',
      defaults: { alphaDeg: 30, betaDeg: 0, F: 10, frictionOn: true },
      betaLabel: 'Góc lực kéo β (với phương ngang)',
      betaMin: -45,
      betaMax: 75,
      hasAlpha: false,
      hasBeta: true,
      hasF: true,
      hasFriction: true
    },
    {
      id: 'm4_tuong_nghieng',
      num: 4,
      chip: '4. Dây tựa tường',
      title: '4. Quả cầu treo dây nghiêng tựa tường',
      dragHint: 'Kéo điểm neo A dọc tường để đổi góc dây α',
      defaults: { alphaDeg: 30, betaDeg: 0, F: 10 },
      alphaLabel: 'Góc dây hợp với tường đứng α',
      alphaMin: 12,
      alphaMax: 62,
      hasAlpha: true,
      hasBeta: false,
      hasF: false,
      hasFriction: false
    },
    {
      id: 'm5_goc_tuong',
      num: 5,
      chip: '5. Góc tường OAB',
      title: '5. Treo vật góc tường OAB',
      dragHint: 'Kéo điểm treo B dọc trần để đổi góc dây α',
      defaults: { alphaDeg: 35, betaDeg: 0, F: 10 },
      alphaLabel: 'Góc dây OB với phương đứng α',
      alphaMin: 12,
      alphaMax: 70,
      hasAlpha: true,
      hasBeta: false,
      hasF: false,
      hasFriction: false
    },
    {
      id: 'm6_hai_cot_lech',
      num: 6,
      chip: '6. 2 cột lệch AOB',
      title: '6. Treo vật 2 cột lệch AOB',
      dragHint: 'Kéo đỉnh cột A hoặc B lên/xuống để đổi góc α, β',
      defaults: { alphaDeg: 30, betaDeg: 60, F: 10 },
      alphaLabel: 'Góc dây OA với phương ngang α',
      alphaMin: 10,
      alphaMax: 76,
      betaLabel: 'Góc dây OB với phương ngang β',
      betaMin: 10,
      betaMax: 76,
      hasAlpha: true,
      hasBeta: true,
      hasF: false,
      hasFriction: false
    },
    {
      id: 'm7_mp_nghieng_day',
      num: 7,
      chip: '7. MP nghiêng dây',
      title: '7. Vật trên MP nghiêng có dây giữ',
      dragHint: 'Kéo đỉnh dốc lên/xuống để đổi góc nghiêng α',
      defaults: { alphaDeg: 30, betaDeg: 0, F: 10 },
      alphaLabel: 'Góc nghiêng mặt phẳng α',
      alphaMin: 12,
      alphaMax: 62,
      hasAlpha: true,
      hasBeta: false,
      hasF: false,
      hasFriction: false
    },
    {
      id: 'm8_thanh_ngang_day',
      num: 8,
      chip: '8. Thanh AB + dây CA',
      title: '8. Thanh ngang AB tựa tường B & dây CA',
      dragHint: 'Kéo điểm neo C dọc tường để đổi góc dây α',
      defaults: { alphaDeg: 35, betaDeg: 0, F: 10 },
      alphaLabel: 'Góc dây CA với thanh ngang α',
      alphaMin: 15,
      alphaMax: 70,
      hasAlpha: true,
      hasBeta: false,
      hasF: false,
      hasFriction: false
    }
  ];

  const SUB_MODEL_MAP = {};
  SUB_MODELS.forEach((m) => { SUB_MODEL_MAP[m.id] = m; });

  function getSubModel(id) {
    return SUB_MODEL_MAP[id] || SUB_MODELS[0];
  }

  const controlSchema = [
    { id: 'model_picker', label: 'Chọn nhanh 8 mô hình Phân tích lực', defaultBasic: true },
    { id: 'force_visibility', label: 'Bật/Tắt lực & Hiện từng bước vẽ', defaultBasic: true },
    { id: 'method_mode', label: 'Phương pháp giải (Oxy / Hình bình hành)', defaultBasic: true },
    { id: 'params', label: 'Thông số động (m, α, β, F)', defaultBasic: true },
    { id: 'toggles_main', label: 'Ẩn đáp số · Hiện góc · Hiện độ lớn · Bảng CT', defaultBasic: true },
    { id: 'vec_scale', label: 'Tỷ lệ độ dài mũi tên lực', defaultBasic: false },
    { id: 'gravity', label: 'Gia tốc trọng trường g (9.8 / 9.81 / 10)', defaultBasic: false },
    { id: 'toggles_extra', label: 'Hệ trục Ox,Oy · Nền đen · Bảng màu', defaultBasic: false }
  ];

  function createDefaultState(cx, cy, style) {
    const obj = {
      type: 'hcn',
      isDynamicsLab: true,
      simId: 'ptl_force_analysis',
      x: cx - 320,
      y: cy - 205,
      w: 640,
      h: 410,
      subModel: 'm2_treo_2_day',
      m: 2.0,
      g: 10,
      alphaDeg: 45,
      betaDeg: 0,
      F: 10,
      frictionOn: true,
      // Visual & Pedagogical Options
      methodMode: 'hbh', // 'oxy' | 'hbh' | 'both' | 'main'
      showForces: true,
      hiddenForces: {},
      showOverlayStep: true,
      showAngles: true,
      showValues: false,
      showAxes: false,
      showEquations: true,
      hideResults: false,
      vecScale: 1.0,
      darkCard: false,
      colorScheme: 'standard',
      color: (style && style.color) || '#38BDF8',
      width: Math.max(1.8, (style && style.width) || 2.0),
      labelOffsets: {},
      isRunning: false,
      _uiTab: 'basic',
      _uiCustomizing: false
    };
    return obj;
  }

  function applySubModel(obj, subId) {
    const meta = getSubModel(subId);
    obj.subModel = meta.id;
    if (meta.defaults) {
      if (typeof meta.defaults.alphaDeg === 'number') obj.alphaDeg = meta.defaults.alphaDeg;
      if (typeof meta.defaults.betaDeg === 'number') obj.betaDeg = meta.defaults.betaDeg;
      if (typeof meta.defaults.F === 'number') obj.F = meta.defaults.F;
      if (typeof meta.defaults.frictionOn === 'boolean') obj.frictionOn = meta.defaults.frictionOn;
    }
    // Smart default pedagogical method per setup:
    // MP nghiêng & Kéo xiên shine with Oxy decomposition; Hanging 2 cords / angle / bar shine with HBH or Oxy
    if (meta.id === 'm7_mp_nghieng_day' || meta.id === 'm3_keo_ngang') {
      obj.methodMode = 'oxy';
    } else if (meta.id === 'm1_treo_1_day') {
      obj.methodMode = 'main';
    } else {
      if (obj.methodMode === 'main') obj.methodMode = 'hbh';
    }
    obj.hiddenForces = {};
    if (obj.showForces !== false) obj.showOverlayStep = true;
    obj.labelOffsets = {};
  }

  function reset(obj) {
    const meta = getSubModel(obj.subModel);
    obj.m = 2.0;
    obj.g = 10;
    obj.vecScale = 1.0;
    obj.showForces = true;
    obj.hiddenForces = {};
    obj.showOverlayStep = true;
    obj.labelOffsets = {};
    if (meta.defaults) {
      if (typeof meta.defaults.alphaDeg === 'number') obj.alphaDeg = meta.defaults.alphaDeg;
      if (typeof meta.defaults.betaDeg === 'number') obj.betaDeg = meta.defaults.betaDeg;
      if (typeof meta.defaults.F === 'number') obj.F = meta.defaults.F;
      if (typeof meta.defaults.frictionOn === 'boolean') obj.frictionOn = meta.defaults.frictionOn;
    }
  }

  function isForceVisible(obj, key) {
    if (!obj || obj.showForces === false) return false;
    if (obj.hiddenForces && obj.hiddenForces[key]) return false;
    return true;
  }

  function hasMethodOverlayFor(obj, phys) {
    const mode = (obj && obj.methodMode) || 'hbh';
    if (mode === 'main') return false;
    if (phys.modelId === 'm1_treo_1_day') return false;
    if (phys.modelId === 'm3_keo_ngang' && Math.abs(phys.betaDeg) < 3) return false;
    return true;
  }

  function isOverlayVisible(obj, phys) {
    if (!obj || obj.showForces === false) return false;
    if (obj.showOverlayStep === false) return false;
    return hasMethodOverlayFor(obj, phys);
  }

  function getRevealProgress(obj, physOpt) {
    const phys = physOpt || solveEquilibrium(obj);
    const activeForces = phys.forces.filter((f) => f.mag >= 1e-4);
    const forceKeys = activeForces.map((f) => f.key);
    const hasOverlay = hasMethodOverlayFor(obj, phys);
    let shownForces = 0;
    for (const k of forceKeys) {
      if (isForceVisible(obj, k)) shownForces++;
    }
    const overlayShown = hasOverlay && isOverlayVisible(obj, phys);
    const total = forceKeys.length + (hasOverlay ? 1 : 0);
    const shownCount = shownForces + (overlayShown ? 1 : 0);
    return {
      activeForces,
      forceKeys,
      hasOverlay,
      overlayShown,
      total,
      shownCount,
      allHidden: shownCount === 0,
      allShown: total > 0 && shownCount >= total
    };
  }

  function hideAllForces(obj) {
    obj.showForces = false;
    obj.hiddenForces = {};
    obj.showOverlayStep = false;
  }

  function showAllForces(obj) {
    obj.showForces = true;
    obj.hiddenForces = {};
    obj.showOverlayStep = true;
  }

  function toggleSingleForce(obj, key, physOpt) {
    const phys = physOpt || solveEquilibrium(obj);
    const activeKeys = phys.forces.filter((f) => f.mag >= 1e-4).map((f) => f.key);
    if (!obj.hiddenForces || typeof obj.hiddenForces !== 'object') obj.hiddenForces = {};
    if (obj.showForces === false) {
      obj.showForces = true;
      obj.showOverlayStep = false;
      obj.hiddenForces = {};
      for (const k of activeKeys) {
        if (k !== key) obj.hiddenForces[k] = true;
      }
      return;
    }
    if (obj.hiddenForces[key]) {
      delete obj.hiddenForces[key];
    } else {
      obj.hiddenForces[key] = true;
    }
    const prog = getRevealProgress(obj, phys);
    if (prog.allHidden) {
      obj.showForces = false;
      obj.hiddenForces = {};
    }
  }

  function toggleOverlayStep(obj, physOpt) {
    const phys = physOpt || solveEquilibrium(obj);
    const activeKeys = phys.forces.filter((f) => f.mag >= 1e-4).map((f) => f.key);
    if (phys.modelId === 'm1_treo_1_day') return;
    if ((obj.methodMode || 'hbh') === 'main') {
      obj.methodMode = (phys.modelId === 'm7_mp_nghieng_day' || phys.modelId === 'm3_keo_ngang') ? 'oxy' : 'hbh';
      obj.showOverlayStep = true;
      if (obj.showForces === false) {
        obj.showForces = true;
        obj.hiddenForces = {};
      }
      return;
    }
    if (obj.showForces === false) {
      obj.showForces = true;
      obj.hiddenForces = {};
      for (const k of activeKeys) obj.hiddenForces[k] = true;
      obj.showOverlayStep = true;
      return;
    }
    obj.showOverlayStep = obj.showOverlayStep === false;
    const prog = getRevealProgress(obj, phys);
    if (prog.allHidden) {
      obj.showForces = false;
      obj.hiddenForces = {};
    }
  }

  function revealNextStep(obj) {
    const phys = solveEquilibrium(obj);
    const prog = getRevealProgress(obj, phys);
    if (prog.allShown) {
      hideAllForces(obj);
      return getRevealProgress(obj, phys);
    }
    if (obj.showForces === false) {
      obj.showForces = true;
      obj.showOverlayStep = false;
      obj.hiddenForces = {};
      for (let i = 1; i < prog.forceKeys.length; i++) {
        obj.hiddenForces[prog.forceKeys[i]] = true;
      }
      return getRevealProgress(obj, phys);
    }
    if (!obj.hiddenForces || typeof obj.hiddenForces !== 'object') obj.hiddenForces = {};
    for (const k of prog.forceKeys) {
      if (obj.hiddenForces[k]) {
        delete obj.hiddenForces[k];
        return getRevealProgress(obj, phys);
      }
    }
    if (prog.hasOverlay && obj.showOverlayStep === false) {
      obj.showOverlayStep = true;
    }
    return getRevealProgress(obj, phys);
  }

  function step() {
    return false; // Static equilibrium lab — no continuous time stepping needed
  }

  /**
   * Pure SI static-equilibrium solver for all 8 sub-models.
   * All vectors are expressed in standard physics coordinates: +x right, +y UP.
   * Guarantees |sumFx| < 1e-9 and |sumFy| < 1e-9 whenever system is in static equilibrium.
   */
  function solveEquilibrium(obj) {
    const meta = getSubModel(obj.subModel);
    const m = Core.clamp(Core.safeNum(obj.m, 2.0), 0.1, 100);
    const g = Core.clamp(Core.safeNum(obj.g, 10), 1, 30);
    const P = m * g;
    const alphaMin = meta.alphaMin !== undefined ? meta.alphaMin : 10;
    const alphaMax = meta.alphaMax !== undefined ? meta.alphaMax : 78;
    const betaMin = meta.betaMin !== undefined ? meta.betaMin : -45;
    const betaMax = meta.betaMax !== undefined ? meta.betaMax : 78;
    const alphaDeg = Core.clamp(Core.safeNum(obj.alphaDeg, meta.defaults.alphaDeg), alphaMin, alphaMax);
    const betaDeg = Core.clamp(Core.safeNum(obj.betaDeg, meta.defaults.betaDeg), betaMin, betaMax);
    const alphaRad = Core.degToRad(alphaDeg);
    const betaRad = Core.degToRad(betaDeg);
    const Fpull = Core.clamp(Core.safeNum(obj.F, 10), 0, 100);
    const frictionOn = obj.frictionOn !== false;

    const forces = [];
    const values = { P };
    let liftedOff = false;
    let isEquilibrium = true;

    if (meta.id === 'm1_treo_1_day') {
      const T = P;
      values.T = T;
      forces.push({ key: 'P', label: 'P', fx: 0, fy: -P, mag: P, colorKey: 'P' });
      forces.push({ key: 'T', label: 'T', fx: 0, fy: T, mag: T, colorKey: 'F1' });
    } else if (meta.id === 'm2_treo_2_day') {
      const T = P / (2 * Math.cos(alphaRad));
      const Tx = T * Math.sin(alphaRad);
      const Ty = T * Math.cos(alphaRad);
      values.T1 = T;
      values.T2 = T;
      values.Tx = Tx;
      values.Ty = Ty;
      values.angle2Alpha = alphaDeg * 2;
      forces.push({ key: 'P', label: 'P', fx: 0, fy: -P, mag: P, colorKey: 'P' });
      forces.push({ key: 'T1', label: 'T₁', fx: -Tx, fy: Ty, mag: T, colorKey: 'F1' });
      forces.push({ key: 'T2', label: 'T₂', fx: Tx, fy: Ty, mag: T, colorKey: 'F2' });
    } else if (meta.id === 'm3_keo_ngang') {
      const Fx = Fpull * Math.cos(betaRad);
      const Fy = Fpull * Math.sin(betaRad);
      const rawN = P - Fy;
      liftedOff = rawN <= 1e-6;
      const N = liftedOff ? 0 : rawN;
      const Fms = (!liftedOff && frictionOn) ? Fx : 0;
      isEquilibrium = !liftedOff && (frictionOn || Math.abs(Fx) < 1e-6);
      values.F = Fpull;
      values.Fx = Fx;
      values.Fy = Fy;
      values.N = N;
      values.Fms = Math.abs(Fms);
      forces.push({ key: 'P', label: 'P', fx: 0, fy: -P, mag: P, colorKey: 'P' });
      if (!liftedOff && N > 1e-6) {
        forces.push({ key: 'N', label: 'N', fx: 0, fy: N, mag: N, colorKey: 'N' });
      }
      if (Fpull > 1e-6) {
        forces.push({ key: 'F', label: 'F', fx: Fx, fy: Fy, mag: Fpull, colorKey: 'F1' });
      }
      if (!liftedOff && frictionOn && Math.abs(Fms) > 1e-6) {
        forces.push({ key: 'Fms', label: 'Fms', fx: -Fms, fy: 0, mag: Math.abs(Fms), colorKey: 'Fms', atFloor: true });
      }
    } else if (meta.id === 'm4_tuong_nghieng') {
      const T = P / Math.cos(alphaRad);
      const N = P * Math.tan(alphaRad);
      values.T = T;
      values.N = N;
      values.Tx = N;
      values.Ty = P;
      forces.push({ key: 'P', label: 'P', fx: 0, fy: -P, mag: P, colorKey: 'P' });
      forces.push({ key: 'N', label: 'N', fx: N, fy: 0, mag: N, colorKey: 'N' });
      forces.push({ key: 'T', label: 'T', fx: -N, fy: P, mag: T, colorKey: 'F1' });
    } else if (meta.id === 'm5_goc_tuong') {
      const TB = P / Math.cos(alphaRad);
      const TA = P * Math.tan(alphaRad);
      values.TB = TB;
      values.TA = TA;
      values.TBx = TA;
      values.TBy = P;
      values.ceilDeg = 90 - alphaDeg;
      forces.push({ key: 'P', label: 'P', fx: 0, fy: -P, mag: P, colorKey: 'P' });
      forces.push({ key: 'TA', label: 'TA', fx: TA, fy: 0, mag: TA, colorKey: 'N' });
      forces.push({ key: 'TB', label: 'TB', fx: -TA, fy: P, mag: TB, colorKey: 'F1' });
    } else if (meta.id === 'm6_hai_cot_lech') {
      const denom = Math.sin(alphaRad + betaRad);
      const T1 = (P * Math.cos(betaRad)) / denom;
      const T2 = (P * Math.cos(alphaRad)) / denom;
      const T1x = T1 * Math.cos(alphaRad);
      const T1y = T1 * Math.sin(alphaRad);
      const T2x = T2 * Math.cos(betaRad);
      const T2y = T2 * Math.sin(betaRad);
      values.T1 = T1;
      values.T2 = T2;
      values.T1x = T1x;
      values.T1y = T1y;
      values.T2x = T2x;
      values.T2y = T2y;
      forces.push({ key: 'P', label: 'P', fx: 0, fy: -P, mag: P, colorKey: 'P' });
      forces.push({ key: 'T1', label: 'T₁', fx: -T1x, fy: T1y, mag: T1, colorKey: 'F1' });
      forces.push({ key: 'T2', label: 'T₂', fx: T2x, fy: T2y, mag: T2, colorKey: 'F2' });
    } else if (meta.id === 'm7_mp_nghieng_day') {
      const sa = Math.sin(alphaRad);
      const ca = Math.cos(alphaRad);
      const T = P * sa;
      const N = P * ca;
      values.T = T;
      values.N = N;
      values.Px = T;
      values.Py = N;
      // Down-slope unit: (+ca, -sa); Outward normal unit: (+sa, +ca)
      forces.push({ key: 'P', label: 'P', fx: 0, fy: -P, mag: P, colorKey: 'P' });
      forces.push({ key: 'N', label: 'N', fx: N * sa, fy: N * ca, mag: N, colorKey: 'N' });
      forces.push({ key: 'T', label: 'T', fx: -T * ca, fy: T * sa, mag: T, colorKey: 'F1' });
    } else if (meta.id === 'm8_thanh_ngang_day') {
      const sa = Math.sin(alphaRad);
      const ca = Math.cos(alphaRad);
      const T = P / sa;
      const N = P * (ca / sa); // P cot α
      values.T = T;
      values.N = N;
      values.Tx = N;
      values.Ty = P;
      forces.push({ key: 'P', label: 'P', fx: 0, fy: -P, mag: P, colorKey: 'P' });
      forces.push({ key: 'N', label: 'N', fx: N, fy: 0, mag: N, colorKey: 'N' });
      forces.push({ key: 'T', label: 'T', fx: -N, fy: P, mag: T, colorKey: 'F1' });
    }

    let sumFx = 0;
    let sumFy = 0;
    let maxMag = P;
    for (const f of forces) {
      sumFx += f.fx;
      sumFy += f.fy;
      if (f.mag > maxMag) maxMag = f.mag;
    }

    return {
      modelId: meta.id,
      meta,
      m,
      g,
      P,
      alphaDeg,
      betaDeg,
      alphaRad,
      betaRad,
      Fpull,
      frictionOn,
      liftedOff,
      isEquilibrium,
      forces,
      values,
      maxMag,
      sumFx,
      sumFy
    };
  }

  /**
   * Computes stage box & exact screen geometry for active sub-model.
   * Guarantees every angle on screen matches phys.alphaDeg / phys.betaDeg exactly.
   */
  function getGeom(obj, physOpt) {
    const phys = physOpt || solveEquilibrium(obj);
    const x0 = obj.x;
    const y0 = obj.y;
    const w = Math.max(320, Math.abs(obj.w || 640));
    const h = Math.max(220, Math.abs(obj.h || 410));
    const sc = Core.clamp(Math.min(w / 560, h / 360), 0.72, 1.75);
    const showEq = obj.showEquations !== false;
    const hudW = showEq ? Core.clamp(w * 0.36, 185 * sc, 255 * sc) : 0;
    const stage = {
      x: x0 + 14 * sc,
      y: y0 + 14 * sc,
      w: showEq ? Math.max(160 * sc, w - hudW - 34 * sc) : (w - 28 * sc),
      h: h - 28 * sc
    };
    const hudBox = showEq
      ? { x: x0 + w - hudW - 10 * sc, y: y0 + 14 * sc, w: hudW }
      : null;

    const cx = stage.x + stage.w * 0.5;
    const cy = stage.y + stage.h * 0.5;
    const span = Math.min(stage.w, stage.h);
    const vecScale = Core.clamp(Core.safeNum(obj.vecScale, 1.0), 0.55, 1.55);
    // Unified pxPerN ensures EVERY parallelogram & Oxy projection closes to the exact pixel!
    // In m1 (single cord), let length respond smoothly to mass m so dragging tip of P tracks the finger 1-to-1!
    const targetMaxLen = phys.modelId === 'm1_treo_1_day'
      ? Core.clamp((36 + phys.m * 5.2) * sc * vecScale, 32 * sc, stage.h * 0.39)
      : span * 0.33 * vecScale;
    const pxPerN = targetMaxLen / Math.max(phys.maxMag, 1e-3);

    const g = { x0, y0, w, h, sc, stage, hudBox, cx, cy, span, pxPerN, origin: { x: cx, y: cy } };

    if (phys.modelId === 'm1_treo_1_day') {
      const yCeil = stage.y + 26 * sc;
      const ox = cx;
      const oy = stage.y + stage.h * 0.52;
      const ballR = 20 * sc;
      g.yCeil = yCeil;
      g.ceilX1 = cx - Math.min(95 * sc, stage.w * 0.34);
      g.ceilX2 = cx + Math.min(95 * sc, stage.w * 0.34);
      g.ballR = ballR;
      g.origin = { x: ox, y: oy };
    } else if (phys.modelId === 'm2_treo_2_day') {
      const yCeil = stage.y + 34 * sc;
      const yBot = stage.y + stage.h - 24 * sc;
      const maxHalfSpan = Math.min(stage.w * 0.38, 130 * sc);
      const maxDrop = stage.h * 0.36;
      const tanA = Math.tan(phys.alphaRad);
      // Drop from beam AA' to knot O satisfies halfSpan / drop = tan(alpha)
      let halfSpan = maxHalfSpan;
      let drop = halfSpan / Math.max(tanA, 0.08);
      if (drop > maxDrop) {
        drop = maxDrop;
        halfSpan = Math.max(26 * sc, drop * tanA);
      }
      if (drop < 18 * sc) {
        drop = 18 * sc;
        halfSpan = Math.min(maxHalfSpan, drop * tanA);
      }
      g.yCeil = yCeil;
      g.yBot = yBot;
      g.xLeft = cx - halfSpan;
      g.xRight = cx + halfSpan;
      g.halfSpan = halfSpan;
      g.drop = drop;
      g.origin = { x: cx, y: yCeil + drop };
      g.ballR = 16 * sc;
      g.hangLen = 44 * sc;
    } else if (phys.modelId === 'm3_keo_ngang') {
      const yFloor = stage.y + stage.h * 0.68;
      const blockW = 54 * sc;
      const blockH = 38 * sc;
      const ox = stage.x + stage.w * 0.42;
      const oy = yFloor - blockH * 0.5;
      g.yFloor = yFloor;
      g.floorX1 = stage.x + 12 * sc;
      g.floorX2 = stage.x + stage.w - 12 * sc;
      g.blockW = blockW;
      g.blockH = blockH;
      g.origin = { x: ox, y: oy };
    } else if (phys.modelId === 'm4_tuong_nghieng') {
      const xWall = stage.x + stage.w * 0.28;
      const yWallTop = stage.y + 16 * sc;
      const yWallBot = stage.y + stage.h - 18 * sc;
      const oy = stage.y + stage.h * 0.54;
      // Sphere touches vertical wall tangentially => center at xWall + R
      // Anchor A at (xWall, oy - R / tan(alpha)) so cord AO makes exact angle alpha with vertical wall!
      const maxDy = oy - (yWallTop + 14 * sc);
      let R = Core.clamp(span * 0.24 * Math.sin(phys.alphaRad), 18 * sc, 46 * sc);
      let dy = R / Math.tan(phys.alphaRad);
      if (dy > maxDy) {
        dy = maxDy;
        R = Math.max(15 * sc, dy * Math.tan(phys.alphaRad));
      }
      g.xWall = xWall;
      g.yWallTop = yWallTop;
      g.yWallBot = yWallBot;
      g.ballR = R;
      g.anchorA = { x: xWall, y: oy - dy };
      g.origin = { x: xWall + R, y: oy };
    } else if (phys.modelId === 'm5_goc_tuong') {
      const yCeil = stage.y + 28 * sc;
      const xWall = stage.x + stage.w - 30 * sc;
      const yWallBot = stage.y + stage.h - 18 * sc;
      const ox = stage.x + stage.w * 0.52;
      const oy = stage.y + stage.h * 0.48;
      const maxLeftDx = ox - (stage.x + 22 * sc);
      let dy = oy - yCeil;
      let dx = dy * Math.tan(phys.alphaRad);
      let actualYCeil = yCeil;
      if (dx > maxLeftDx) {
        dx = maxLeftDx;
        dy = dx / Math.tan(phys.alphaRad);
        actualYCeil = oy - dy;
      }
      g.yCeil = actualYCeil;
      g.xCeilLeft = stage.x + 14 * sc;
      g.xWall = xWall;
      g.yWallBot = yWallBot;
      g.anchorB = { x: ox - dx, y: actualYCeil };
      g.anchorA = { x: xWall, y: oy };
      g.origin = { x: ox, y: oy };
      g.ballR = 16 * sc;
      g.hangLen = 46 * sc;
    } else if (phys.modelId === 'm6_hai_cot_lech') {
      const yGround = stage.y + stage.h - 22 * sc;
      const ox = cx;
      const oy = stage.y + stage.h * 0.52;
      const maxH = oy - (stage.y + 30 * sc);
      const maxDxL = ox - (stage.x + 26 * sc);
      const maxDxR = (stage.x + stage.w - 26 * sc) - ox;
      const dxL = Math.min(maxDxL, maxH / Math.max(Math.tan(phys.alphaRad), 0.1));
      const dxR = Math.min(maxDxR, maxH / Math.max(Math.tan(phys.betaRad), 0.1));
      const yA = oy - dxL * Math.tan(phys.alphaRad);
      const yB = oy - dxR * Math.tan(phys.betaRad);
      g.yGround = yGround;
      g.poleA = { x: ox - dxL, y: yA };
      g.poleB = { x: ox + dxR, y: yB };
      g.origin = { x: ox, y: oy };
      g.ballR = 15 * sc;
      g.hangLen = 42 * sc;
    } else if (phys.modelId === 'm7_mp_nghieng_day') {
      const yBot = stage.y + stage.h - 32 * sc;
      const maxBaseW = stage.w * 0.78;
      const maxTriH = stage.h * 0.56;
      const tanA = Math.tan(phys.alphaRad);
      let baseW = maxBaseW;
      let triH = baseW * tanA;
      if (triH > maxTriH) {
        triH = maxTriH;
        baseW = triH / tanA;
      }
      const xL = cx - baseW * 0.5;
      const xR = cx + baseW * 0.5;
      const yTop = yBot - triH;
      const slopeLen = Math.hypot(xR - xL, yBot - yTop);
      // Screen unit vector down-slope: (ux, uy); outward normal (up-right): (nx, ny)
      const ux = (xR - xL) / slopeLen;
      const uy = (yBot - yTop) / slopeLen;
      const nx = uy;
      const ny = -ux;
      const blockW = 42 * sc;
      const blockH = 26 * sc;
      const tPos = 0.50;
      const baseX = xL + tPos * (xR - xL);
      const baseY = yTop + tPos * (yBot - yTop);
      const ox = baseX + nx * (blockH * 0.5);
      const oy = baseY + ny * (blockH * 0.5);
      const postH = blockH * 0.95;
      g.pTop = { x: xL, y: yTop };
      g.pBotL = { x: xL, y: yBot };
      g.pBotR = { x: xR, y: yBot };
      g.ux = ux;
      g.uy = uy;
      g.nx = nx;
      g.ny = ny;
      g.blockW = blockW;
      g.blockH = blockH;
      g.postTop = { x: xL + nx * postH, y: yTop + ny * postH };
      g.cordAttachPost = { x: xL + nx * (blockH * 0.5), y: yTop + ny * (blockH * 0.5) };
      g.cordAttachBlock = { x: ox - ux * (blockW * 0.5), y: oy - uy * (blockW * 0.5) };
      g.origin = { x: ox, y: oy };
    } else if (phys.modelId === 'm8_thanh_ngang_day') {
      const xWall = stage.x + stage.w * 0.22;
      const yWallTop = stage.y + 18 * sc;
      const yWallBot = stage.y + stage.h - 18 * sc;
      const yA = stage.y + stage.h * 0.52;
      const maxRod = stage.w * 0.48;
      const maxDy = yA - (yWallTop + 14 * sc);
      const tanA = Math.tan(phys.alphaRad);
      let rodLen = maxRod;
      let dy = rodLen * tanA;
      if (dy > maxDy) {
        dy = maxDy;
        rodLen = Math.max(46 * sc, dy / tanA);
      }
      g.xWall = xWall;
      g.yWallTop = yWallTop;
      g.yWallBot = yWallBot;
      g.ptB = { x: xWall, y: yA };
      g.ptC = { x: xWall, y: yA - dy };
      g.origin = { x: xWall + rodLen, y: yA }; // Joint A
      g.rodLen = rodLen;
      g.hangLen = 36 * sc;
      g.boxW = 28 * sc;
      g.boxH = 26 * sc;
    }

    return g;
  }

  function hitTest(obj, px, py) {
    const phys = solveEquilibrium(obj);
    const g = getGeom(obj, phys);
    if (obj.darkCard && px >= g.x0 && px <= g.x0 + g.w && py >= g.y0 && py <= g.y0 + g.h) {
      return 0;
    }
    const dOrigin = Math.max(0, Math.hypot(px - g.origin.x, py - g.origin.y) - 34 * g.sc);
    if (g.hudBox && px >= g.hudBox.x && px <= g.hudBox.x + g.hudBox.w && py >= g.hudBox.y && py <= g.hudBox.y + 150 * g.sc) {
      return 4;
    }
    // Check proximity to active handles / supports
    const handles = getHandles(obj);
    let best = dOrigin;
    for (const h of handles) {
      const dh = Math.max(0, Math.hypot(px - h.x, py - h.y) - 14 * g.sc);
      if (dh < best) best = dh;
    }
    // Also allow grabbing inside stage bounding frame cleanly
    if (px >= g.stage.x && px <= g.stage.x + g.stage.w && py >= g.stage.y && py <= g.stage.y + g.stage.h) {
      best = Math.min(best, 18);
    }
    return best;
  }

  function getHandles(obj) {
    const phys = solveEquilibrium(obj);
    const g = getGeom(obj, phys);
    const handles = [];
    if (phys.modelId === 'm1_treo_1_day') {
      if (isForceVisible(obj, 'P')) {
        handles.push({ x: g.origin.x, y: g.origin.y + phys.P * g.pxPerN, role: 'ptl_p_tip', isCurveControl: true });
      }
    } else if (phys.modelId === 'm2_treo_2_day') {
      handles.push({ x: g.origin.x, y: g.origin.y, role: 'ptl_knot_y', isCurveControl: true });
    } else if (phys.modelId === 'm3_keo_ngang') {
      const fVec = phys.forces.find((f) => f.key === 'F');
      if (fVec && isForceVisible(obj, 'F')) {
        handles.push({
          x: g.origin.x + fVec.fx * g.pxPerN,
          y: g.origin.y - fVec.fy * g.pxPerN,
          role: 'ptl_f_tip',
          isCurveControl: true
        });
      }
    } else if (phys.modelId === 'm4_tuong_nghieng') {
      handles.push({ x: g.anchorA.x, y: g.anchorA.y, role: 'ptl_wall_a', isCurveControl: true });
    } else if (phys.modelId === 'm5_goc_tuong') {
      handles.push({ x: g.anchorB.x, y: g.anchorB.y, role: 'ptl_ceil_b', isCurveControl: true });
    } else if (phys.modelId === 'm6_hai_cot_lech') {
      handles.push({ x: g.poleA.x, y: g.poleA.y, role: 'ptl_pole_a', isCurveControl: true });
      handles.push({ x: g.poleB.x, y: g.poleB.y, role: 'ptl_pole_b', isCurveControl: true });
    } else if (phys.modelId === 'm7_mp_nghieng_day') {
      handles.push({ x: g.pTop.x, y: g.pTop.y, role: 'ptl_slope_top', isCurveControl: true });
    } else if (phys.modelId === 'm8_thanh_ngang_day') {
      handles.push({ x: g.ptC.x, y: g.ptC.y, role: 'ptl_wall_c', isCurveControl: true });
    }
    return handles;
  }

  function dragHandle(obj, role, newX, newY) {
    const phys = solveEquilibrium(obj);
    const g = getGeom(obj, phys);
    const meta = phys.meta;

    if (role === 'ptl_p_tip' && phys.modelId === 'm1_treo_1_day') {
      const vecScale = Core.clamp(Core.safeNum(obj.vecScale, 1.0), 0.55, 1.55);
      const dy = Core.clamp(newY - g.origin.y, 32 * g.sc, g.stage.h * 0.40);
      const rawM = (dy / (g.sc * vecScale) - 36) / 5.2;
      obj.m = Core.clamp(Math.round(rawM * 2) / 2, 0.5, 20);
      return true;
    }

    if (role === 'ptl_knot_y' && phys.modelId === 'm2_treo_2_day') {
      const drop = Core.clamp(newY - g.yCeil, 14 * g.sc, g.stage.h * 0.42);
      const halfSpan = Math.max(30 * g.sc, g.halfSpan);
      const deg = Math.round(Core.radToDeg(Math.atan2(halfSpan, drop)));
      obj.alphaDeg = Core.clamp(deg, meta.alphaMin, meta.alphaMax);
      return true;
    }

    if (role === 'ptl_f_tip' && phys.modelId === 'm3_keo_ngang') {
      const dx = newX - g.origin.x;
      const dy = -(newY - g.origin.y); // physics +y up
      const lenPx = Math.hypot(dx, dy);
      const nextF = Core.clamp(Math.round((lenPx / Math.max(g.pxPerN, 0.5)) * 2) / 2, 1, 35);
      let rawDeg = Core.radToDeg(Math.atan2(dy, Math.max(4, dx)));
      if (Math.abs(rawDeg) < 3.5) rawDeg = 0; // Snap cleanly to horizontal!
      else rawDeg = Math.round(rawDeg);
      obj.F = nextF;
      obj.betaDeg = Core.clamp(rawDeg, meta.betaMin, meta.betaMax);
      return true;
    }

    if (role === 'ptl_wall_a' && phys.modelId === 'm4_tuong_nghieng') {
      const dy = Math.max(10 * g.sc, g.origin.y - newY);
      const deg = Math.round(Core.radToDeg(Math.atan2(g.ballR, dy)));
      obj.alphaDeg = Core.clamp(deg, meta.alphaMin, meta.alphaMax);
      return true;
    }

    if (role === 'ptl_ceil_b' && phys.modelId === 'm5_goc_tuong') {
      const dx = Math.max(10 * g.sc, g.origin.x - newX);
      const dy = Math.max(16 * g.sc, g.origin.y - g.yCeil);
      const deg = Math.round(Core.radToDeg(Math.atan2(dx, dy)));
      obj.alphaDeg = Core.clamp(deg, meta.alphaMin, meta.alphaMax);
      return true;
    }

    if (role === 'ptl_pole_a' && phys.modelId === 'm6_hai_cot_lech') {
      const dx = Math.max(16 * g.sc, g.origin.x - g.poleA.x);
      const dy = Math.max(8 * g.sc, g.origin.y - newY);
      const deg = Math.round(Core.radToDeg(Math.atan2(dy, dx)));
      obj.alphaDeg = Core.clamp(deg, meta.alphaMin, meta.alphaMax);
      return true;
    }

    if (role === 'ptl_pole_b' && phys.modelId === 'm6_hai_cot_lech') {
      const dx = Math.max(16 * g.sc, g.poleB.x - g.origin.x);
      const dy = Math.max(8 * g.sc, g.origin.y - newY);
      const deg = Math.round(Core.radToDeg(Math.atan2(dy, dx)));
      obj.betaDeg = Core.clamp(deg, meta.betaMin, meta.betaMax);
      return true;
    }

    if (role === 'ptl_slope_top' && phys.modelId === 'm7_mp_nghieng_day') {
      const baseW = Math.max(40 * g.sc, g.pBotR.x - g.pBotL.x);
      const triH = Math.max(12 * g.sc, g.pBotL.y - newY);
      const deg = Math.round(Core.radToDeg(Math.atan2(triH, baseW)));
      obj.alphaDeg = Core.clamp(deg, meta.alphaMin, meta.alphaMax);
      return true;
    }

    if (role === 'ptl_wall_c' && phys.modelId === 'm8_thanh_ngang_day') {
      const dy = Math.max(12 * g.sc, g.origin.y - newY);
      const rod = Math.max(36 * g.sc, g.rodLen);
      const deg = Math.round(Core.radToDeg(Math.atan2(dy, rod)));
      obj.alphaDeg = Core.clamp(deg, meta.alphaMin, meta.alphaMax);
      return true;
    }

    return false;
  }

  function buildEquationLines(obj, phys) {
    const hide = Boolean(obj.hideResults);
    const v = phys.values;
    const a = Math.round(phys.alphaDeg);
    const b = Math.round(phys.betaDeg);
    const q = (val, dec) => hide ? '?' : Core.fmt(val, dec !== undefined ? dec : 2);
    const lines = [];

    // Givens line
    if (phys.modelId === 'm1_treo_1_day') {
      lines.push({ text: `m = ${Core.fmt(phys.m, 1)} kg · g = ${phys.g} m/s²`, color: '#E2E8F0' });
      lines.push({ text: 'ĐK cân bằng: P⃗ + T⃗ = 0⃗', color: '#7DD3FC', bold: true });
      lines.push({ text: `P = m·g = ${q(v.P, 1)} N`, color: '#FCA5A5' });
      lines.push({ text: `T = P = ${q(v.T, 1)} N`, color: '#BEF264', bold: true });
    } else if (phys.modelId === 'm2_treo_2_day') {
      lines.push({ text: `m=${Core.fmt(phys.m, 1)}kg · P=${q(v.P, 1)}N · α=${a}° (2α=${2 * a}°)`, color: '#E2E8F0' });
      lines.push({ text: 'Cân bằng: T⃗₁ + T⃗₂ + P⃗ = 0⃗', color: '#7DD3FC', bold: true });
      lines.push({ text: `T₁ = T₂ = P / (2·cos ${a}°)`, color: '#CBD5E1' });
      lines.push({ text: `⇒ T₁ = T₂ = ${q(v.T1, 2)} N`, color: '#BEF264', bold: true });
      lines.push({ text: `Tx = ${q(v.Tx, 2)} N · Ty = ${q(v.Ty, 2)} N`, color: '#FDE68A' });
    } else if (phys.modelId === 'm3_keo_ngang') {
      lines.push({ text: `m=${Core.fmt(phys.m, 1)}kg · P=${q(v.P, 1)}N · F=${Core.fmt(v.F, 1)}N (β=${b}°)`, color: '#E2E8F0' });
      if (phys.liftedOff) {
        lines.push({ text: '⚠ F·sin β ≥ P ⇒ Vật nhấc khỏi sàn!', color: '#F87171', bold: true });
        lines.push({ text: `N = 0 N · Fy = ${q(v.Fy, 2)} N`, color: '#FCA5A5' });
      } else {
        const oyTxt = Math.abs(b) < 1
          ? `Oy: N = P = ${q(v.N, 2)} N`
          : (b > 0 ? `Oy: N = P − F·sin${b}° = ${q(v.N, 2)} N` : `Oy: N = P + F·sin${Math.abs(b)}° = ${q(v.N, 2)} N`);
        lines.push({ text: oyTxt, color: '#7DD3FC', bold: true });
        lines.push({ text: `Fx = F·cos${Math.abs(b)}° = ${q(v.Fx, 2)} N`, color: '#BEF264' });
        if (phys.frictionOn) {
          lines.push({ text: `Cân bằng Ox: Fms = Fx = ${q(v.Fms, 2)} N`, color: '#FDBA74', bold: true });
        } else {
          lines.push({ text: 'Không ma sát (Fms = 0)', color: '#94A3B8' });
        }
      }
    } else if (phys.modelId === 'm4_tuong_nghieng') {
      lines.push({ text: `m=${Core.fmt(phys.m, 1)}kg · P=${q(v.P, 1)}N · α=${a}°`, color: '#E2E8F0' });
      lines.push({ text: 'Cân bằng: P⃗ + T⃗ + N⃗ = 0⃗', color: '#7DD3FC', bold: true });
      lines.push({ text: `T = P / cos ${a}° = ${q(v.T, 2)} N`, color: '#BEF264', bold: true });
      lines.push({ text: `N = P · tan ${a}° = ${q(v.N, 2)} N`, color: '#38BDF8', bold: true });
      lines.push({ text: `Tx = N = ${q(v.Tx, 2)} N · Ty = P = ${q(v.Ty, 1)} N`, color: '#FDE68A' });
    } else if (phys.modelId === 'm5_goc_tuong') {
      lines.push({ text: `m=${Core.fmt(phys.m, 1)}kg · P=${q(v.P, 1)}N · α=${a}°`, color: '#E2E8F0' });
      lines.push({ text: 'Cân bằng tại O: P⃗ + T⃗A + T⃗B = 0⃗', color: '#7DD3FC', bold: true });
      lines.push({ text: `TB = P / cos ${a}° = ${q(v.TB, 2)} N`, color: '#BEF264', bold: true });
      lines.push({ text: `TA = P · tan ${a}° = ${q(v.TA, 2)} N`, color: '#38BDF8', bold: true });
      lines.push({ text: `Góc dây OB với trần: ${90 - a}°`, color: '#CBD5E1' });
    } else if (phys.modelId === 'm6_hai_cot_lech') {
      lines.push({ text: `m=${Core.fmt(phys.m, 1)}kg · P=${q(v.P, 1)}N · α=${a}°, β=${b}°`, color: '#E2E8F0' });
      lines.push({ text: 'Cân bằng: T⃗₁ + T⃗₂ + P⃗ = 0⃗', color: '#7DD3FC', bold: true });
      lines.push({ text: `T₁ = P·cos${b}°/sin(${a + b}°) = ${q(v.T1, 2)} N`, color: '#BEF264', bold: true });
      lines.push({ text: `T₂ = P·cos${a}°/sin(${a + b}°) = ${q(v.T2, 2)} N`, color: '#FACC15', bold: true });
      lines.push({ text: `T₁x = T₂x = ${q(v.T1x, 2)} N`, color: '#CBD5E1' });
    } else if (phys.modelId === 'm7_mp_nghieng_day') {
      lines.push({ text: `m=${Core.fmt(phys.m, 1)}kg · P=${q(v.P, 1)}N · α=${a}°`, color: '#E2E8F0' });
      lines.push({ text: 'Chiếu lên Ox (dọc dốc), Oy (⊥ dốc):', color: '#7DD3FC', bold: true });
      lines.push({ text: `Px = P·sin ${a}° = ${q(v.Px, 2)} N ⇒ T = ${q(v.T, 2)} N`, color: '#BEF264', bold: true });
      lines.push({ text: `Py = P·cos ${a}° = ${q(v.Py, 2)} N ⇒ N = ${q(v.N, 2)} N`, color: '#38BDF8', bold: true });
    } else if (phys.modelId === 'm8_thanh_ngang_day') {
      lines.push({ text: `m=${Core.fmt(phys.m, 1)}kg · P=${q(v.P, 1)}N · α=${a}°`, color: '#E2E8F0' });
      lines.push({ text: 'Cân bằng tại A: P⃗ + T⃗ + N⃗ = 0⃗', color: '#7DD3FC', bold: true });
      lines.push({ text: `T = P / sin ${a}° = ${q(v.T, 2)} N`, color: '#BEF264', bold: true });
      lines.push({ text: `N = P · cot ${a}° = ${q(v.N, 2)} N`, color: '#38BDF8', bold: true });
      lines.push({ text: `Tx = N = ${q(v.Tx, 2)} N · Ty = P = ${q(v.Ty, 1)} N`, color: '#FDE68A' });
    }

    if (hide) {
      lines.push({ text: '🙈 Đang ẩn đáp số (Bấm để hiện)', color: '#FACC15' });
    }
    return lines;
  }

  // ===== Canvas Drawing Helpers =====
  function drawHatchLine(ctx, x1, y1, x2, y2, nx, ny, step, hatchLen, sc, color) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const ux = dx / len;
    const uy = dy / len;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.lineWidth = 1.15 * sc;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    for (let d = step * 0.5; d < len; d += step) {
      const px = x1 + ux * d;
      const py = y1 + uy * d;
      ctx.moveTo(px, py);
      ctx.lineTo(px + (nx - ux * 0.55) * hatchLen, py + (ny - uy * 0.55) * hatchLen);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawAngleArc(ctx, cx, cy, r, aStart, aEnd, label, sc, color, halo) {
    let diff = aEnd - aStart;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const ccw = diff < 0;
    const mid = aStart + diff * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, aStart, aEnd, ccw);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.45 * sc;
    ctx.stroke();

    if (label) {
      const tx = cx + Math.cos(mid) * (r + 13 * sc);
      const ty = cy + Math.sin(mid) * (r + 13 * sc);
      ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3 * sc;
      ctx.strokeStyle = halo;
      ctx.strokeText(label, tx, ty);
      ctx.fillStyle = color;
      ctx.fillText(label, tx, ty);
    }
    ctx.restore();
  }

  function drawPointLabel(ctx, x, y, text, sc, color, halo) {
    ctx.save();
    ctx.font = `700 ${Math.round(13 * sc)}px "Times New Roman", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3 * sc;
    ctx.strokeStyle = halo;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawDashedSegment(ctx, x1, y1, x2, y2, sc, color, alpha) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha !== undefined ? alpha : 0.72;
    ctx.lineWidth = 1.3 * sc;
    ctx.setLineDash([4 * sc, 3.5 * sc]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawRightAngleMark(ctx, vx, vy, u1x, u1y, u2x, u2y, sz, sc, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2 * sc;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(vx + u1x * sz, vy + u1y * sz);
    ctx.lineTo(vx + (u1x + u2x) * sz, vy + (u1y + u2y) * sz);
    ctx.lineTo(vx + u2x * sz, vy + u2y * sz);
    ctx.stroke();
    ctx.restore();
  }

  function formatForceLabel(baseLabel, mag, obj) {
    if (!obj.showValues) return baseLabel;
    if (obj.hideResults) return `${baseLabel}=?`;
    return `${baseLabel}=${Core.fmt(mag, 1)}N`;
  }

  function drawApparatus(ctx, obj, phys, g, pal, surf) {
    const sc = g.sc;
    const cordCol = surf.text;
    const structCol = surf.track;
    const O = g.origin;

    if (phys.modelId === 'm1_treo_1_day') {
      drawHatchLine(ctx, g.ceilX1, g.yCeil, g.ceilX2, g.yCeil, 0, -1, 12 * sc, 8 * sc, sc, structCol);
      // Vertical cord
      ctx.save();
      ctx.strokeStyle = cordCol;
      ctx.lineWidth = 2.0 * sc;
      ctx.beginPath();
      ctx.moveTo(O.x, g.yCeil);
      ctx.lineTo(O.x, O.y - g.ballR);
      ctx.stroke();
      // Hanging sphere (NO mass text inside!)
      ctx.beginPath();
      ctx.arc(O.x, O.y, g.ballR, 0, Math.PI * 2);
      ctx.fillStyle = pal.blockFill;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = pal.blockStroke;
      ctx.stroke();
      ctx.restore();
    } else if (phys.modelId === 'm2_treo_2_day') {
      // Posts AB & A'B' + top beam AA'
      ctx.save();
      ctx.strokeStyle = structCol;
      ctx.lineWidth = 2.6 * sc;
      ctx.beginPath();
      ctx.moveTo(g.xLeft, g.yCeil); ctx.lineTo(g.xLeft, g.yBot);
      ctx.moveTo(g.xRight, g.yCeil); ctx.lineTo(g.xRight, g.yBot);
      ctx.stroke();
      ctx.lineWidth = 2.0 * sc;
      ctx.beginPath();
      ctx.moveTo(g.xLeft, g.yCeil); ctx.lineTo(g.xRight, g.yCeil);
      ctx.stroke();
      ctx.restore();

      // Vertical dashed symmetry line
      drawDashedSegment(ctx, O.x, g.yCeil, O.x, O.y, sc, surf.subText, 0.55);

      // Cords OA, OA', and vertical cord down to mass
      ctx.save();
      ctx.strokeStyle = cordCol;
      ctx.lineWidth = 2.0 * sc;
      ctx.beginPath();
      ctx.moveTo(g.xLeft, g.yCeil); ctx.lineTo(O.x, O.y);
      ctx.moveTo(g.xRight, g.yCeil); ctx.lineTo(O.x, O.y);
      ctx.moveTo(O.x, O.y); ctx.lineTo(O.x, O.y + g.hangLen);
      ctx.stroke();
      // Hanging mass
      ctx.beginPath();
      ctx.arc(O.x, O.y + g.hangLen + g.ballR, g.ballR, 0, Math.PI * 2);
      ctx.fillStyle = pal.blockFill;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = pal.blockStroke;
      ctx.stroke();
      ctx.restore();

      drawPointLabel(ctx, g.xLeft - 14 * sc, g.yCeil, 'A', sc, surf.text, surf.halo);
      drawPointLabel(ctx, g.xRight + 15 * sc, g.yCeil, "A'", sc, surf.text, surf.halo);
      drawPointLabel(ctx, g.xLeft - 14 * sc, g.yBot - 4 * sc, 'B', sc, surf.text, surf.halo);
      drawPointLabel(ctx, g.xRight + 15 * sc, g.yBot - 4 * sc, "B'", sc, surf.text, surf.halo);
      drawPointLabel(ctx, O.x - 14 * sc, O.y + 12 * sc, 'O', sc, surf.text, surf.halo);

      if (obj.showAngles !== false) {
        const angRightCord = Math.atan2(g.yCeil - O.y, g.xRight - O.x);
        drawAngleArc(ctx, O.x, O.y, 26 * sc, -Math.PI * 0.5, angRightCord, `${Math.round(phys.alphaDeg)}°`, sc, pal.F2, surf.halo);
      }
    } else if (phys.modelId === 'm3_keo_ngang') {
      drawHatchLine(ctx, g.floorX1, g.yFloor, g.floorX2, g.yFloor, 0, 1, 14 * sc, 9 * sc, sc, structCol);
      const liftY = phys.liftedOff ? 12 * sc : 0;
      const bx0 = O.x - g.blockW * 0.5;
      const by0 = O.y - g.blockH * 0.5 - liftY;
      ctx.save();
      Renderer.drawRoundedRect(ctx, bx0, by0, g.blockW, g.blockH, 5 * sc);
      ctx.fillStyle = pal.blockFill;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = pal.blockStroke;
      ctx.stroke();
      ctx.restore();

      // Pulling rope line from block face (always visible when F arrow is hidden so teacher can draw F by hand)
      if (!isForceVisible(obj, 'F')) {
        const ropeLen = 68 * sc;
        const rx1 = O.x + g.blockW * 0.5;
        const ry1 = O.y - liftY;
        ctx.save();
        ctx.strokeStyle = cordCol;
        ctx.lineWidth = 2.0 * sc;
        ctx.beginPath();
        ctx.moveTo(rx1, ry1);
        ctx.lineTo(rx1 + Math.cos(phys.betaRad) * ropeLen, ry1 - Math.sin(phys.betaRad) * ropeLen);
        ctx.stroke();
        ctx.restore();
      }

      if (obj.showAngles !== false && Math.abs(phys.betaDeg) >= 4) {
        drawDashedSegment(ctx, O.x, O.y - liftY, O.x + 76 * sc, O.y - liftY, sc, surf.subText, 0.5);
        drawAngleArc(ctx, O.x, O.y - liftY, 26 * sc, 0, -phys.betaRad, `${Math.abs(Math.round(phys.betaDeg))}°`, sc, pal.F1, surf.halo);
      }
    } else if (phys.modelId === 'm4_tuong_nghieng') {
      drawHatchLine(ctx, g.xWall, g.yWallTop, g.xWall, g.yWallBot, -1, 0, 13 * sc, 9 * sc, sc, structCol);
      // Cord from wall anchor A to sphere surface along AO
      const dx = O.x - g.anchorA.x;
      const dy = O.y - g.anchorA.y;
      const dist = Math.hypot(dx, dy);
      const surfX = O.x - (dx / dist) * g.ballR;
      const surfY = O.y - (dy / dist) * g.ballR;
      ctx.save();
      ctx.strokeStyle = cordCol;
      ctx.lineWidth = 2.2 * sc;
      ctx.beginPath();
      ctx.moveTo(g.anchorA.x, g.anchorA.y);
      ctx.lineTo(surfX, surfY);
      ctx.stroke();
      // Faint radial line inside sphere to show concurrency at O
      drawDashedSegment(ctx, surfX, surfY, O.x, O.y, sc, cordCol, 0.45);

      // Sphere tangent to wall
      ctx.beginPath();
      ctx.arc(O.x, O.y, g.ballR, 0, Math.PI * 2);
      ctx.fillStyle = pal.blockFill;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = pal.blockStroke;
      ctx.stroke();
      ctx.restore();

      drawPointLabel(ctx, g.anchorA.x - 14 * sc, g.anchorA.y, 'A', sc, surf.text, surf.halo);
      drawPointLabel(ctx, g.xWall - 14 * sc, O.y, 'I', sc, surf.subText, surf.halo);

      if (obj.showAngles !== false) {
        const angCord = Math.atan2(O.y - g.anchorA.y, O.x - g.anchorA.x);
        drawAngleArc(ctx, g.anchorA.x, g.anchorA.y, 26 * sc, Math.PI * 0.5, angCord, `${Math.round(phys.alphaDeg)}°`, sc, pal.F1, surf.halo);
      }
    } else if (phys.modelId === 'm5_goc_tuong') {
      drawHatchLine(ctx, g.xCeilLeft, g.yCeil, g.xWall, g.yCeil, 0, -1, 12 * sc, 8 * sc, sc, structCol);
      drawHatchLine(ctx, g.xWall, g.yCeil, g.xWall, g.yWallBot, 1, 0, 12 * sc, 8 * sc, sc, structCol);
      // Vertical dashed reference from O up to ceiling
      drawDashedSegment(ctx, O.x, g.yCeil, O.x, O.y, sc, surf.subText, 0.5);

      ctx.save();
      ctx.strokeStyle = cordCol;
      ctx.lineWidth = 2.1 * sc;
      ctx.beginPath();
      ctx.moveTo(g.anchorB.x, g.anchorB.y); ctx.lineTo(O.x, O.y);
      ctx.moveTo(O.x, O.y); ctx.lineTo(g.anchorA.x, g.anchorA.y);
      ctx.moveTo(O.x, O.y); ctx.lineTo(O.x, O.y + g.hangLen);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(O.x, O.y + g.hangLen + g.ballR, g.ballR, 0, Math.PI * 2);
      ctx.fillStyle = pal.blockFill;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = pal.blockStroke;
      ctx.stroke();
      ctx.restore();

      drawPointLabel(ctx, g.anchorB.x - 14 * sc, g.anchorB.y + 16 * sc, 'B', sc, surf.text, surf.halo);
      drawPointLabel(ctx, g.anchorA.x + 14 * sc, g.anchorA.y, 'A', sc, surf.text, surf.halo);
      drawPointLabel(ctx, O.x - 14 * sc, O.y + 12 * sc, 'O', sc, surf.text, surf.halo);

      if (obj.showAngles !== false) {
        const angOB = Math.atan2(g.anchorB.y - O.y, g.anchorB.x - O.x);
        drawAngleArc(ctx, O.x, O.y, 26 * sc, -Math.PI * 0.5, angOB, `${Math.round(phys.alphaDeg)}°`, sc, pal.F1, surf.halo);
        drawRightAngleMark(ctx, g.anchorA.x, g.anchorA.y, -1, 0, 0, -1, 9 * sc, sc, surf.subText);
      }
    } else if (phys.modelId === 'm6_hai_cot_lech') {
      // Ground + two vertical poles A and B
      drawHatchLine(ctx, g.stage.x + 10 * sc, g.yGround, g.stage.x + g.stage.w - 10 * sc, g.yGround, 0, 1, 14 * sc, 8 * sc, sc, structCol);
      ctx.save();
      ctx.strokeStyle = structCol;
      ctx.lineWidth = 2.8 * sc;
      ctx.beginPath();
      ctx.moveTo(g.poleA.x, g.poleA.y); ctx.lineTo(g.poleA.x, g.yGround);
      ctx.moveTo(g.poleB.x, g.poleB.y); ctx.lineTo(g.poleB.x, g.yGround);
      ctx.stroke();
      ctx.restore();

      // Horizontal dashed reference through O
      drawDashedSegment(ctx, g.poleA.x + 6 * sc, O.y, g.poleB.x - 6 * sc, O.y, sc, surf.subText, 0.55);

      ctx.save();
      ctx.strokeStyle = cordCol;
      ctx.lineWidth = 2.0 * sc;
      ctx.beginPath();
      ctx.moveTo(g.poleA.x, g.poleA.y); ctx.lineTo(O.x, O.y);
      ctx.moveTo(g.poleB.x, g.poleB.y); ctx.lineTo(O.x, O.y);
      ctx.moveTo(O.x, O.y); ctx.lineTo(O.x, O.y + g.hangLen);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(O.x, O.y + g.hangLen + g.ballR, g.ballR, 0, Math.PI * 2);
      ctx.fillStyle = pal.blockFill;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = pal.blockStroke;
      ctx.stroke();
      ctx.restore();

      drawPointLabel(ctx, g.poleA.x, g.poleA.y - 14 * sc, 'A', sc, surf.text, surf.halo);
      drawPointLabel(ctx, g.poleB.x, g.poleB.y - 14 * sc, 'B', sc, surf.text, surf.halo);
      drawPointLabel(ctx, O.x, O.y - 16 * sc, 'O', sc, surf.text, surf.halo);

      if (obj.showAngles !== false) {
        const angA = Math.atan2(g.poleA.y - O.y, g.poleA.x - O.x);
        const angB = Math.atan2(g.poleB.y - O.y, g.poleB.x - O.x);
        drawAngleArc(ctx, O.x, O.y, 26 * sc, Math.PI, angA, `${Math.round(phys.alphaDeg)}°`, sc, pal.F1, surf.halo);
        drawAngleArc(ctx, O.x, O.y, 24 * sc, 0, angB, `${Math.round(phys.betaDeg)}°`, sc, pal.F2, surf.halo);
      }
    } else if (phys.modelId === 'm7_mp_nghieng_day') {
      // Inclined plane triangle
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(g.pTop.x, g.pTop.y);
      ctx.lineTo(g.pBotL.x, g.pBotL.y);
      ctx.lineTo(g.pBotR.x, g.pBotR.y);
      ctx.closePath();
      ctx.fillStyle = surf.isDark ? 'rgba(56,189,248,0.10)' : 'rgba(29,78,216,0.08)';
      ctx.fill();
      ctx.strokeStyle = structCol;
      ctx.lineWidth = 2.2 * sc;
      ctx.stroke();

      // Holding post at top-left apex
      ctx.lineWidth = 2.6 * sc;
      ctx.beginPath();
      ctx.moveTo(g.pTop.x, g.pTop.y);
      ctx.lineTo(g.postTop.x, g.postTop.y);
      ctx.stroke();

      // Holding cord parallel to slope
      ctx.strokeStyle = cordCol;
      ctx.lineWidth = 2.0 * sc;
      ctx.beginPath();
      ctx.moveTo(g.cordAttachPost.x, g.cordAttachPost.y);
      ctx.lineTo(g.cordAttachBlock.x, g.cordAttachBlock.y);
      ctx.stroke();

      // Oriented block on slope (NO mass text inside!)
      const hw = g.blockW * 0.5;
      const hh = g.blockH * 0.5;
      ctx.beginPath();
      ctx.moveTo(O.x - hw * g.ux - hh * g.nx, O.y - hw * g.uy - hh * g.ny);
      ctx.lineTo(O.x + hw * g.ux - hh * g.nx, O.y + hw * g.uy - hh * g.ny);
      ctx.lineTo(O.x + hw * g.ux + hh * g.nx, O.y + hw * g.uy + hh * g.ny);
      ctx.lineTo(O.x - hw * g.ux + hh * g.nx, O.y - hw * g.uy + hh * g.ny);
      ctx.closePath();
      ctx.fillStyle = pal.blockFill;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = pal.blockStroke;
      ctx.stroke();
      ctx.restore();

      if (obj.showAngles !== false) {
        const angHyp = Math.atan2(g.pTop.y - g.pBotR.y, g.pTop.x - g.pBotR.x);
        drawAngleArc(ctx, g.pBotR.x, g.pBotR.y, 28 * sc, Math.PI, angHyp, `${Math.round(phys.alphaDeg)}°`, sc, pal.F2, surf.halo);
        drawRightAngleMark(ctx, g.pBotL.x, g.pBotL.y, 1, 0, 0, -1, 9 * sc, sc, surf.subText);
      }
    } else if (phys.modelId === 'm8_thanh_ngang_day') {
      drawHatchLine(ctx, g.xWall, g.yWallTop, g.xWall, g.yWallBot, -1, 0, 13 * sc, 9 * sc, sc, structCol);

      ctx.save();
      // Rigid horizontal bar BA
      ctx.strokeStyle = pal.N;
      ctx.lineWidth = 4.5 * sc;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.ptB.x, g.ptB.y);
      ctx.lineTo(O.x, O.y);
      ctx.stroke();

      // Hinge ring at B
      ctx.beginPath();
      ctx.arc(g.ptB.x, g.ptB.y, 4.5 * sc, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 1.6 * sc;
      ctx.strokeStyle = structCol;
      ctx.stroke();

      // Inclined cord CA + vertical cord to hanging block
      ctx.strokeStyle = cordCol;
      ctx.lineWidth = 2.0 * sc;
      ctx.beginPath();
      ctx.moveTo(g.ptC.x, g.ptC.y); ctx.lineTo(O.x, O.y);
      ctx.moveTo(O.x, O.y); ctx.lineTo(O.x, O.y + g.hangLen);
      ctx.stroke();

      // Hanging block (NO mass text inside!)
      Renderer.drawRoundedRect(ctx, O.x - g.boxW * 0.5, O.y + g.hangLen, g.boxW, g.boxH, 4 * sc);
      ctx.fillStyle = pal.blockFill;
      ctx.globalAlpha = 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0 * sc;
      ctx.strokeStyle = pal.blockStroke;
      ctx.stroke();
      ctx.restore();

      drawPointLabel(ctx, g.ptC.x - 16 * sc, g.ptC.y, 'C', sc, surf.text, surf.halo);
      drawPointLabel(ctx, g.ptB.x - 16 * sc, g.ptB.y, 'B', sc, surf.text, surf.halo);
      drawPointLabel(ctx, O.x + 14 * sc, O.y + 13 * sc, 'A', sc, surf.text, surf.halo);

      if (obj.showAngles !== false) {
        const angCA = Math.atan2(g.ptC.y - O.y, g.ptC.x - O.x);
        drawAngleArc(ctx, O.x, O.y, 28 * sc, Math.PI, angCA, `${Math.round(phys.alphaDeg)}°`, sc, pal.F1, surf.halo);
        drawRightAngleMark(ctx, g.ptB.x, g.ptB.y, 1, 0, 0, -1, 9 * sc, sc, surf.subText);
      }
    }
  }

  function drawMethodOverlays(ctx, obj, phys, g, pal, surf) {
    const mode = obj.methodMode || 'hbh';
    if (!isOverlayVisible(obj, phys)) return;
    const wantOxy = mode === 'oxy' || mode === 'both';
    const wantHbh = mode === 'hbh' || mode === 'both';
    const sc = g.sc;
    const O = g.origin;
    const s = g.pxPerN;
    const toTip = (fx, fy) => ({ x: O.x + fx * s, y: O.y - fy * s });
    const drawComp = (fx, fy, label, lblKey) => {
      const tip = toTip(fx, fy);
      if (Math.hypot(tip.x - O.x, tip.y - O.y) < 5) return tip;
      Renderer.drawLabeledArrow(ctx, O.x, O.y, tip.x, tip.y, {
        obj, labelKey: lblKey, sc, color: pal.comp, dashed: true, lineWidth: 1.8,
        label: formatForceLabel(label, Math.hypot(fx, fy), obj),
        fontSize: 11.5, halo: surf.halo
      });
      return tip;
    };
    const drawParallelogram = (v1, v2, resLabel, resKey) => {
      const p1 = toTip(v1.fx, v1.fy);
      const p2 = toTip(v2.fx, v2.fy);
      const pR = toTip(v1.fx + v2.fx, v1.fy + v2.fy);
      drawDashedSegment(ctx, p1.x, p1.y, pR.x, pR.y, sc, pal.Fnet, 0.78);
      drawDashedSegment(ctx, p2.x, p2.y, pR.x, pR.y, sc, pal.Fnet, 0.78);
      const magR = Math.hypot(v1.fx + v2.fx, v1.fy + v2.fy);
      Renderer.drawLabeledArrow(ctx, O.x, O.y, pR.x, pR.y, {
        obj, labelKey: resKey, sc, color: pal.Fnet, dashed: true, lineWidth: 2.3,
        label: formatForceLabel(resLabel, magR, obj),
        fontSize: 12, halo: surf.halo
      });
    };

    if (phys.modelId === 'm2_treo_2_day' || phys.modelId === 'm6_hai_cot_lech') {
      const f1 = phys.forces.find((f) => f.key === 'T1');
      const f2 = phys.forces.find((f) => f.key === 'T2');
      if (wantHbh && f1 && f2) {
        drawParallelogram(f1, f2, 'T₁₂', 'T12');
      }
      if (wantOxy && f1 && f2) {
        const t1 = toTip(f1.fx, f1.fy);
        const t2 = toTip(f2.fx, f2.fy);
        drawDashedSegment(ctx, t1.x, t1.y, t1.x, O.y, sc, pal.comp, 0.65);
        drawDashedSegment(ctx, t1.x, t1.y, O.x, t1.y, sc, pal.comp, 0.65);
        drawDashedSegment(ctx, t2.x, t2.y, t2.x, O.y, sc, pal.comp, 0.65);
        drawDashedSegment(ctx, t2.x, t2.y, O.x, t2.y, sc, pal.comp, 0.65);
        drawComp(f1.fx, 0, 'T₁x', 'T1x');
        drawComp(f2.fx, 0, 'T₂x', 'T2x');
        if (phys.modelId === 'm6_hai_cot_lech') {
          drawComp(0, f1.fy, 'T₁y', 'T1y');
          drawComp(0, f2.fy, 'T₂y', 'T2y');
        } else {
          drawComp(0, f1.fy, 'Ty', 'Ty');
        }
      }
    } else if (phys.modelId === 'm3_keo_ngang') {
      const fF = phys.forces.find((f) => f.key === 'F');
      if (fF && Math.abs(phys.betaDeg) >= 3) {
        const liftY = phys.liftedOff ? 12 * sc : 0;
        const oy = O.y - liftY;
        const tipX = O.x + fF.fx * s;
        const tipY = oy - fF.fy * s;
        drawDashedSegment(ctx, tipX, tipY, tipX, oy, sc, pal.comp, 0.72);
        drawDashedSegment(ctx, tipX, tipY, O.x, tipY, sc, pal.comp, 0.72);
        Renderer.drawLabeledArrow(ctx, O.x, oy, tipX, oy, {
          obj, labelKey: 'Fx', sc, color: pal.comp, dashed: true, lineWidth: 1.9,
          label: formatForceLabel('Fx', Math.abs(fF.fx), obj), fontSize: 11.5, halo: surf.halo,
          lxOff: 8 * sc, lyOff: 13 * sc
        });
        Renderer.drawLabeledArrow(ctx, O.x, oy, O.x, tipY, {
          obj, labelKey: 'Fy', sc, color: pal.comp, dashed: true, lineWidth: 1.9,
          label: formatForceLabel('Fy', Math.abs(fF.fy), obj), fontSize: 11.5, halo: surf.halo,
          lxOff: 15 * sc, lyOff: Math.sign(tipY - oy) * 4 * sc
        });
      }
    } else if (phys.modelId === 'm4_tuong_nghieng') {
      const fT = phys.forces.find((f) => f.key === 'T');
      const fP = phys.forces.find((f) => f.key === 'P');
      const fN = phys.forces.find((f) => f.key === 'N');
      if (wantHbh && fP && fN) {
        drawParallelogram(fP, fN, 'R', 'R');
      }
      if (wantOxy && fT) {
        const tT = toTip(fT.fx, fT.fy);
        drawDashedSegment(ctx, tT.x, tT.y, tT.x, O.y, sc, pal.comp, 0.65);
        drawDashedSegment(ctx, tT.x, tT.y, O.x, tT.y, sc, pal.comp, 0.65);
        drawComp(fT.fx, 0, 'Tx', 'Tx');
        drawComp(0, fT.fy, 'Ty', 'Ty');
      }
    } else if (phys.modelId === 'm5_goc_tuong') {
      const fTA = phys.forces.find((f) => f.key === 'TA');
      const fTB = phys.forces.find((f) => f.key === 'TB');
      if (wantHbh && fTA && fTB) {
        drawParallelogram(fTA, fTB, 'TAB', 'TAB');
      }
      if (wantOxy && fTB) {
        const tB = toTip(fTB.fx, fTB.fy);
        drawDashedSegment(ctx, tB.x, tB.y, tB.x, O.y, sc, pal.comp, 0.65);
        drawDashedSegment(ctx, tB.x, tB.y, O.x, tB.y, sc, pal.comp, 0.65);
        drawComp(fTB.fx, 0, 'TBx', 'TBx');
        drawComp(0, fTB.fy, 'TBy', 'TBy');
      }
    } else if (phys.modelId === 'm7_mp_nghieng_day') {
      const fT = phys.forces.find((f) => f.key === 'T');
      const fN = phys.forces.find((f) => f.key === 'N');
      const fP = phys.forces.find((f) => f.key === 'P');
      if (wantOxy && fP) {
        const pxFx = phys.values.Px * Math.cos(phys.alphaRad);
        const pxFy = -phys.values.Px * Math.sin(phys.alphaRad);
        const pyFx = -phys.values.Py * Math.sin(phys.alphaRad);
        const pyFy = -phys.values.Py * Math.cos(phys.alphaRad);
        const pTip = toTip(fP.fx, fP.fy);
        const pxTip = toTip(pxFx, pxFy);
        const pyTip = toTip(pyFx, pyFy);
        drawDashedSegment(ctx, pTip.x, pTip.y, pxTip.x, pxTip.y, sc, pal.comp, 0.72);
        drawDashedSegment(ctx, pTip.x, pTip.y, pyTip.x, pyTip.y, sc, pal.comp, 0.72);
        drawComp(pxFx, pxFy, 'Px', 'Px');
        drawComp(pyFx, pyFy, 'Py', 'Py');
        if (obj.showAngles !== false) {
          const angPy = Math.atan2(pyTip.y - O.y, pyTip.x - O.x);
          drawAngleArc(ctx, O.x, O.y, 22 * sc, Math.PI * 0.5, angPy, `${Math.round(phys.alphaDeg)}°`, sc, pal.comp, surf.halo);
        }
      }
      if (wantHbh && fT && fN) {
        drawParallelogram(fT, fN, 'Q', 'Q');
      }
    } else if (phys.modelId === 'm8_thanh_ngang_day') {
      const fT = phys.forces.find((f) => f.key === 'T');
      const fN = phys.forces.find((f) => f.key === 'N');
      if (wantHbh && fT && fN) {
        drawParallelogram(fT, fN, 'R', 'R');
      }
      if (wantOxy && fT) {
        const tT = toTip(fT.fx, fT.fy);
        drawDashedSegment(ctx, tT.x, tT.y, tT.x, O.y, sc, pal.comp, 0.65);
        drawDashedSegment(ctx, tT.x, tT.y, O.x, tT.y, sc, pal.comp, 0.65);
        drawComp(fT.fx, 0, 'Tx', 'Tx');
        drawComp(0, fT.fy, 'Ty', 'Ty');
      }
    }
  }

  function draw(ctx, obj) {
    const phys = solveEquilibrium(obj);
    const g = getGeom(obj, phys);
    const sc = g.sc;
    const pal = Renderer.getPalette(obj);
    const surf = Renderer.getSurfaceColors(obj, obj.color);

    ctx.save();

    // Optional dark card background (#121212)
    if (obj.darkCard) {
      Renderer.drawRoundedRect(ctx, g.x0, g.y0, g.w, g.h, 12 * sc);
      ctx.fillStyle = '#121212';
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.stroke();
    }

    // 1. Apparatus (walls, ceiling, poles, cords, block/sphere)
    drawApparatus(ctx, obj, phys, g, pal, surf);

    // 2. Coordinate Axes Ox, Oy (auto-rotates along incline for model 7!)
    if (obj.showAxes) {
      const axisAng = phys.modelId === 'm7_mp_nghieng_day' ? phys.alphaRad : 0;
      Renderer.drawAxes(ctx, g.origin.x, g.origin.y, axisAng, 78 * sc, sc, pal.axis, surf.halo, { hostObj: obj });
    }

    // 3. Method Overlays (Oxy projections &/or Parallelogram) drawn BEFORE main arrows so solid arrows pop on top
    drawMethodOverlays(ctx, obj, phys, g, pal, surf);

    // 4. Main Force Vectors (unified pxPerN scale; respects master toggle + individual force toggles)
    let anyForceDrawn = false;
    if (obj.showForces !== false) {
      const liftY = (phys.modelId === 'm3_keo_ngang' && phys.liftedOff) ? 12 * sc : 0;
      for (const f of phys.forces) {
        if (f.mag < 1e-4) continue;
        if (!isForceVisible(obj, f.key)) continue;
        anyForceDrawn = true;
        const startX = g.origin.x;
        const startY = f.atFloor ? (g.yFloor - 2 * sc) : (g.origin.y - liftY);
        const endX = startX + f.fx * g.pxPerN;
        const endY = startY - f.fy * g.pxPerN;
        const col = pal[f.colorKey] || pal.F1;
        Renderer.drawLabeledArrow(ctx, startX, startY, endX, endY, {
          obj,
          labelKey: f.key,
          sc,
          color: col,
          lineWidth: 2.9,
          label: formatForceLabel(f.label, f.mag, obj),
          fontSize: 13.5,
          halo: surf.halo
        });
      }
    }

    // 5. Center / Concurrency point O dot (shown on physical knots or when any force/overlay is visible)
    const isPhysicalKnot = phys.modelId === 'm2_treo_2_day' || phys.modelId === 'm5_goc_tuong' || phys.modelId === 'm6_hai_cot_lech' || phys.modelId === 'm8_thanh_ngang_day';
    if (anyForceDrawn || isOverlayVisible(obj, phys) || isPhysicalKnot) {
      const liftDot = (phys.modelId === 'm3_keo_ngang' && phys.liftedOff) ? 12 * sc : 0;
      ctx.beginPath();
      ctx.arc(g.origin.x, g.origin.y - liftDot, 3.0 * sc, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 1.2 * sc;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();
    }

    // 6. Right-side Formula & Equilibrium HUD Card (never overlaps apparatus!)
    if (g.hudBox) {
      const eqLines = buildEquationLines(obj, phys);
      Renderer.drawHudCard(ctx, g.hudBox, eqLines, sc, `⚖️ ${phys.meta.title}`, '#38BDF8');
    }

    ctx.restore();
  }

  // ===== Floating Control Panel Schema Renderer =====
  function renderControl(ctrlId, obj, helpers, ui) {
    const { createBtn, createTouchSlider } = ui;
    const meta = getSubModel(obj.subModel);

    if (ctrlId === 'model_picker') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;';

      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      SUB_MODELS.forEach((m) => {
        const active = m.id === meta.id;
        grid.appendChild(createBtn(
          m.chip,
          active ? '#0284C7' : '#1E293B',
          () => {
            applySubModel(obj, m.id);
            helpers.redraw();
            helpers.rerenderPanel();
          },
          { minHeight: 29, fontSize: 11, title: m.title }
        ));
      });
      wrap.appendChild(grid);

      if (meta.dragHint) {
        const hint = document.createElement('div');
        hint.style.cssText = 'font-size:10.5px;color:#7DD3FC;background:rgba(2,132,199,0.14);border:1px solid rgba(56,189,248,0.28);border-radius:6px;padding:4px 7px;line-height:1.3;';
        hint.textContent = `👆 ${meta.dragHint}`;
        wrap.appendChild(hint);
      }
      return wrap;
    }

    if (ctrlId === 'force_visibility') {
      const phys = solveEquilibrium(obj);
      const prog = getRevealProgress(obj, phys);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;background:rgba(15,23,42,0.55);padding:6px 7px;border-radius:8px;border:1px solid rgba(56,189,248,0.28);';

      const hdr = document.createElement('div');
      hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#CBD5E1;font-weight:700;';
      const hdrL = document.createElement('span');
      hdrL.textContent = '✏️ Bật/Tắt lực (tự vẽ từng bước):';
      const hdrR = document.createElement('span');
      hdrR.style.cssText = `font-size:10.5px;font-weight:800;color:${prog.allHidden ? '#FACC15' : '#4ADE80'};`;
      hdrR.textContent = prog.allHidden ? 'Đang ẩn hết' : `${prog.shownCount}/${prog.total} bước`;
      hdr.appendChild(hdrL);
      hdr.appendChild(hdrR);
      wrap.appendChild(hdr);

      // Row 1: Quick master actions (Ẩn hết | +1 bước | Hiện hết)
      const topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;gap:4px;';
      topRow.appendChild(createBtn(
        '🙈 Ẩn hết',
        prog.allHidden ? '#D97706' : '#334155',
        () => {
          hideAllForces(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 28, fontSize: 10.8, title: 'Ẩn toàn bộ mũi tên lực để thầy tự vẽ tay từ đầu' }
      ));
      topRow.appendChild(createBtn(
        prog.allShown ? '↺ Ẩn lại' : `⏭ +1 bước`,
        prog.allShown ? '#475569' : '#0284C7',
        () => {
          revealNextStep(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 28, fontSize: 10.8, title: 'Hiện lần lượt từng vectơ lực theo trình tự vẽ (P → N/T → Chiếu/HBH)' }
      ));
      topRow.appendChild(createBtn(
        '👁 Hiện hết',
        prog.allShown ? '#16A34A' : '#334155',
        () => {
          showAllForces(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 28, fontSize: 10.8, title: 'Hiện đầy đủ toàn bộ các lực và phân tích' }
      ));
      wrap.appendChild(topRow);

      // Row 2: Per-force toggle chips (P, N, T, T₁, T₂, F, Fms, + Phân tích)
      const chipRow = document.createElement('div');
      chipRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;';
      const bgMap = {
        P: '#DC2626',
        N: '#0284C7',
        F1: '#4D7C0F',
        F2: '#CA8A04',
        Fms: '#C2410C'
      };
      for (const f of prog.activeForces) {
        const on = isForceVisible(obj, f.key);
        const btn = createBtn(
          on ? `✓ ${f.label}` : f.label,
          on ? (bgMap[f.colorKey] || '#0284C7') : '#1E293B',
          () => {
            toggleSingleForce(obj, f.key, phys);
            helpers.redraw();
            helpers.rerenderPanel();
          },
          { minHeight: 26, fontSize: 11, title: `Bật/Tắt riêng vectơ lực ${f.label}` }
        );
        if (!on) btn.style.opacity = '0.58';
        chipRow.appendChild(btn);
      }
      if (phys.modelId !== 'm1_treo_1_day' && (phys.modelId !== 'm3_keo_ngang' || Math.abs(phys.betaDeg) >= 3)) {
        const ovOn = isOverlayVisible(obj, phys);
        const ovBtn = createBtn(
          ovOn ? '✓ Chiếu/HBH' : 'Chiếu/HBH',
          ovOn ? '#7C3AED' : '#1E293B',
          () => {
            toggleOverlayStep(obj, phys);
            helpers.redraw();
            helpers.rerenderPanel();
          },
          { minHeight: 26, fontSize: 10.5, title: 'Bật/Tắt bước vẽ phép chiếu Oxy / Hình bình hành' }
        );
        if (!ovOn) ovBtn.style.opacity = '0.58';
        chipRow.appendChild(ovBtn);
      }
      wrap.appendChild(chipRow);
      return wrap;
    }

    if (ctrlId === 'method_mode') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
      const lbl = document.createElement('div');
      lbl.style.cssText = 'font-size:11px;color:#CBD5E1;font-weight:700;';
      lbl.textContent = '📐 Phương pháp phân tích lực:';
      wrap.appendChild(lbl);

      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      const modes = [
        ['oxy', '➕ Chiếu trục Oxy'],
        ['hbh', '▱ Hình bình hành'],
        ['both', '✨ Cả 2 phương pháp'],
        ['main', '🎯 Chỉ lực chính']
      ];
      const curMode = obj.methodMode || 'hbh';
      modes.forEach(([k, text]) => {
        row.appendChild(createBtn(
          text,
          curMode === k ? '#7C3AED' : '#334155',
          () => {
            obj.methodMode = k;
            if (k !== 'main') {
              obj.showOverlayStep = true;
              if (obj.showForces === false) obj.showForces = true;
            }
            helpers.redraw();
            helpers.rerenderPanel();
          },
          { minHeight: 28, fontSize: 10.8 }
        ));
      });
      wrap.appendChild(row);
      return wrap;
    }

    if (ctrlId === 'params') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:7px;';

      // Mass m slider (always applicable)
      box.appendChild(createTouchSlider({
        label: 'Khối lượng vật m',
        min: 0.5,
        max: 20,
        step: 0.5,
        value: Core.safeNum(obj.m, 2.0),
        fmt: (v) => `${v.toFixed(1)} kg (P=${(v * (obj.g || 10)).toFixed(0)} N)`,
        onChange: (v) => { obj.m = v; helpers.redraw(); }
      }));

      // Alpha angle slider (for models 2, 4, 5, 6, 7, 8)
      if (meta.hasAlpha) {
        box.appendChild(createTouchSlider({
          label: meta.alphaLabel || 'Góc α',
          min: meta.alphaMin,
          max: meta.alphaMax,
          step: 1,
          value: Math.round(Core.clamp(Core.safeNum(obj.alphaDeg, meta.defaults.alphaDeg), meta.alphaMin, meta.alphaMax)),
          fmt: (v) => `${Math.round(v)}°`,
          onChange: (v) => { obj.alphaDeg = v; helpers.redraw(); }
        }));
      }

      // Pulling force F slider (for model 3)
      if (meta.hasF) {
        box.appendChild(createTouchSlider({
          label: 'Lực kéo F',
          min: 1,
          max: 35,
          step: 0.5,
          value: Core.safeNum(obj.F, 10),
          fmt: (v) => `${v.toFixed(1)} N`,
          onChange: (v) => { obj.F = v; helpers.redraw(); }
        }));
      }

      // Beta angle slider (for models 3 & 6)
      if (meta.hasBeta) {
        box.appendChild(createTouchSlider({
          label: meta.betaLabel || 'Góc β',
          min: meta.betaMin,
          max: meta.betaMax,
          step: 1,
          value: Math.round(Core.clamp(Core.safeNum(obj.betaDeg, meta.defaults.betaDeg), meta.betaMin, meta.betaMax)),
          fmt: (v) => `${Math.round(v)}°`,
          onChange: (v) => { obj.betaDeg = v; helpers.redraw(); }
        }));
      }

      // Friction toggle for model 3
      if (meta.hasFriction) {
        box.appendChild(createBtn(
          obj.frictionOn !== false ? '🔥 Ma sát nghỉ cân bằng: Bật' : '🧊 Ma sát nghỉ: Tắt',
          obj.frictionOn !== false ? '#C2410C' : '#334155',
          () => {
            obj.frictionOn = obj.frictionOn === false;
            helpers.redraw();
            helpers.rerenderPanel();
          },
          { minHeight: 28, fontSize: 11 }
        ));
      }

      return box;
    }

    if (ctrlId === 'toggles_main') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      grid.appendChild(createBtn(
        obj.hideResults ? '🙈 Ẩn đáp số: Bật' : '👁 Đáp số: Hiện',
        obj.hideResults ? '#D97706' : '#334155',
        () => { obj.hideResults = !obj.hideResults; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 11 }
      ));
      grid.appendChild(createBtn(
        obj.showValues ? '🔢 Số trên lực: Bật' : '🔤 Chỉ ký hiệu lực',
        obj.showValues ? '#0284C7' : '#334155',
        () => { obj.showValues = !obj.showValues; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 11 }
      ));
      grid.appendChild(createBtn(
        obj.showAngles !== false ? '∠ Hiện góc: Bật' : '∠ Hiện góc: Tắt',
        obj.showAngles !== false ? '#0F766E' : '#334155',
        () => { obj.showAngles = obj.showAngles === false; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 11 }
      ));
      grid.appendChild(createBtn(
        obj.showEquations !== false ? '📝 Bảng CT: Bật' : '📝 Bảng CT: Ẩn',
        obj.showEquations !== false ? '#0F766E' : '#334155',
        () => { obj.showEquations = obj.showEquations === false; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 11 }
      ));
      return grid;
    }

    if (ctrlId === 'vec_scale') {
      return createTouchSlider({
        label: '📏 Tỷ lệ độ dài vectơ lực',
        min: 0.6,
        max: 1.5,
        step: 0.05,
        value: Core.safeNum(obj.vecScale, 1.0),
        fmt: (v) => `${Math.round(v * 100)}%`,
        onChange: (v) => { obj.vecScale = v; helpers.redraw(); }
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
        row.appendChild(createBtn(
          String(gv),
          Math.abs((obj.g || 10) - gv) < 1e-3 ? '#0284C7' : '#334155',
          () => { obj.g = gv; helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 28, fontSize: 11 }
        ));
      });
      return row;
    }

    if (ctrlId === 'toggles_extra') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      grid.appendChild(createBtn(
        obj.showAxes ? '┼ Trục Ox,Oy: Bật' : '┼ Trục Ox,Oy: Tắt',
        obj.showAxes ? '#0284C7' : '#334155',
        () => { obj.showAxes = !obj.showAxes; helpers.redraw(); helpers.rerenderPanel(); }
      ));
      grid.appendChild(createBtn(
        obj.darkCard ? '🌑 Nền đen #121212' : '🪟 Nền trong suốt',
        obj.darkCard ? '#1E293B' : '#334155',
        () => { obj.darkCard = !obj.darkCard; helpers.redraw(); helpers.rerenderPanel(); }
      ));
      grid.appendChild(createBtn(
        obj.colorScheme === 'tv3' ? '🎨 3 màu TV' : '🎨 Đa sắc lực',
        obj.colorScheme === 'tv3' ? '#D97706' : '#334155',
        () => { obj.colorScheme = obj.colorScheme === 'tv3' ? 'standard' : 'tv3'; helpers.redraw(); helpers.rerenderPanel(); }
      ));
      return grid;
    }

    return null;
  }

  return {
    id: 'ptl_force_analysis',
    shapeId: 'vl10_dyn_ptl',
    title: '⚖️ Phân tích lực (8 mô hình động)',
    hidePlayback: true,
    subModels: SUB_MODELS,
    controlSchema,
    createDefaultState,
    applySubModel,
    reset,
    step,
    isForceVisible,
    isOverlayVisible,
    getRevealProgress,
    hideAllForces,
    showAllForces,
    toggleSingleForce,
    toggleOverlayStep,
    revealNextStep,
    solveEquilibrium,
    getGeom,
    hitTest,
    getHandles,
    dragHandle,
    buildEquationLines,
    draw,
    renderControl
  };
});
