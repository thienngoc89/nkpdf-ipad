/**
 * NKPdf Dynamics Lab — Mô hình Dựng hình & Mô phỏng động: CHUYỂN ĐỘNG NÉM (Vật lí 10)
 * Hợp nhất Ném ngang & Ném xiên, đồng thời bổ sung đầy đủ Ném thẳng đứng lên & Ném thẳng đứng xuống:
 *   1. 🎯 Ném ngang       (α = 0°, h₀ > 0, v₀ > 0)
 *   2. 🚀 Ném xiên        (α ∈ [5°, 85°], h₀ ≥ 0, v₀ > 0)
 *   3. ⬆ Ném lên         (thẳng đứng hướng lên: α = +90°, v₀ > 0, h₀ ≥ 0)
 *   4. ⬇ Ném xuống       (thẳng đứng hướng xuống: α = −90°, v₀ ≥ 0 — v₀ = 0 là rơi tự do!, h₀ > 0)
 *
 * Đặc điểm sư phạm & kỹ thuật:
 *   - Động học giải tích chính xác hệ SI (độc lập 100% FPS: 30 FPS và 120 FPS khớp tuyệt đối).
 *   - Hình chiếu chuyển động trên trục Ox, Oy (chứng minh tính độc lập của 2 chuyển động thành phần).
 *   - Ảnh hoạt nghiệm (Stroboscope) theo bước Δt đều nhau (trực quan hóa quy luật 1:3:5 và tính đối xứng ném lên).
 *   - Lưu tối đa 3 vết quỹ đạo so sánh (so sánh 30° vs 60° cùng tầm xa, 45° tầm xa cực đại, rơi tự do vs ném xuống).
 *   - Bật/Tắt vectơ vận tốc v, thành phần vx/vy, gia tốc g (để thầy tự vẽ tay khi giảng).
 *   - Kéo trực tiếp đầu mũi tên v₀, độ cao bệ phóng h₀, tua vật dọc quỹ đạo, kéo nhãn vectơ tự do (0 vòng tròn trắng).
 *   - Đồ thị trực tiếp y–t, vy–t, v–t, x–t và chế độ Ẩn đáp số (?).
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
    root.NKDynamicsModels.projectile_motion = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Renderer) {
  'use strict';

  const MODES = [
    {
      id: 'horizontal',
      chip: '🎯 1. Ném ngang',
      title: '1. Chuyển động ném ngang',
      dragHint: 'Kéo đầu v₀ (đổi v₀) hoặc kéo bệ h₀ lên/xuống',
      defaults: { v0: 20, h0: 45, alphaDeg: 0 },
      v0Min: 2, v0Max: 45,
      h0Min: 5, h0Max: 100,
      hasAlpha: false,
      isVertical: false
    },
    {
      id: 'oblique',
      chip: '🚀 2. Ném xiên',
      title: '2. Chuyển động ném xiên',
      dragHint: 'Kéo đầu mũi tên v₀ để đổi cả tốc độ v₀ và góc ném α',
      defaults: { v0: 25, h0: 0, alphaDeg: 45 },
      v0Min: 4, v0Max: 45,
      h0Min: 0, h0Max: 80,
      alphaMin: 5, alphaMax: 85,
      hasAlpha: true,
      isVertical: false
    },
    {
      id: 'vertical_up',
      chip: '⬆ 3. Ném lên',
      title: '3. Ném thẳng đứng lên trên',
      dragHint: 'Kéo đầu mũi tên v₀ lên/xuống để đổi vận tốc ném lên',
      defaults: { v0: 20, h0: 0, alphaDeg: 90 },
      v0Min: 4, v0Max: 45,
      h0Min: 0, h0Max: 80,
      hasAlpha: false,
      isVertical: true
    },
    {
      id: 'vertical_down',
      chip: '⬇ 4. Ném xuống',
      title: '4. Ném thẳng đứng xuống dưới',
      dragHint: 'Kéo v₀ = 0 m/s để chuyển thành rơi tự do; kéo bệ để đổi h₀',
      defaults: { v0: 10, h0: 40, alphaDeg: -90 },
      v0Min: 0, v0Max: 40,
      h0Min: 5, h0Max: 100,
      hasAlpha: false,
      isVertical: true
    }
  ];

  const MODE_MAP = {};
  MODES.forEach((m) => { MODE_MAP[m.id] = m; });

  function getModeMeta(id) {
    return MODE_MAP[id] || MODES[0];
  }

  const controlSchema = [
    { id: 'mode_picker', label: 'Chọn 4 dạng ném (Ngang · Xiên · Lên · Xuống)', defaultBasic: true },
    { id: 'params', label: 'Thông số ném (v₀, h₀, góc α)', defaultBasic: true },
    { id: 'scrubber', label: 'Thanh tua thời gian t', defaultBasic: true },
    { id: 'toggles_main', label: 'Vectơ v · Chiếu vx,vy · Quỹ đạo · Ẩn đáp số', defaultBasic: true },
    { id: 'compare_trace', label: '📌 Lưu vết quỹ đạo so sánh (30°/45°/60°)', defaultBasic: false },
    { id: 'kin13_advanced', label: '🧱 Tường chắn · 🎯 Bia mục tiêu · 🚀🚀 2 vật ném (C2H)', defaultBasic: false },
    { id: 'strobe', label: 'Ảnh hoạt nghiệm (Strobe Δt) & Hình chiếu Ox,Oy', defaultBasic: false },
    { id: 'graph_select', label: 'Đồ thị trực tiếp (y–t / vy–t / v–t / x–t)', defaultBasic: false },
    { id: 'gravity', label: 'Gia tốc trọng trường g (9.8 / 9.81 / 10)', defaultBasic: false },
    { id: 'toggles_extra', label: 'Gia tốc g⃗ · Bảng CT · Nền đen · Bảng màu', defaultBasic: false }
  ];

  function createDefaultState(cx, cy, style) {
    const obj = {
      type: 'hcn',
      isDynamicsLab: true,
      simId: 'projectile_motion',
      x: cx - 350,
      y: cy - 205,
      w: 700,
      h: 410,
      projMode: 'oblique',
      v0: 25,
      h0: 0,
      alphaDeg: 45,
      g: 10,
      t: 0,
      oscSpeed: 0.40,
      isRunning: false,
      // Visual & Pedagogical Toggles
      showTrajectory: true,
      showVectors: true,
      showDecomp: true,
      showGravityVec: true,
      showProjections: true,
      showStrobe: false,
      strobeDt: 0.5,
      showEquations: true,
      showGraph: false,
      graphType: 'vy',
      hideResults: true,
      darkCard: false,
      colorScheme: 'standard',
      savedTraces: [],
      // Bài toán thực tế (Lưới, Cửa sổ, Máy bay - Xe)
      taskMode: 'none',
      winX: 25,
      winYMin: 8,
      winH: 5,
      carX0: 60,
      carV: 8,
      // Optional C2H extensions (100% backward-compatible — disabled by default!)
      enableObstacle: false,
      wallX: 25,
      wallH: 10,
      enableTarget: false,
      targetX: 40,
      targetY: 5,
      enableSecondProj: false,
      proj2: { x0: 50, h0: 0, v0: 25, alphaDeg: 135, tDelay: 0 },
      labelOffsets: {},
      color: (style && style.color) || '#38BDF8',
      width: Math.max(1.8, (style && style.width) || 2.0),
      _uiTab: 'basic',
      _uiCustomizing: false
    };
    reset(obj);
    return obj;
  }

  const TASKS = [
    { id: 'none', chip: '🔓 0. Tự do', title: 'Chế độ tự do (không chướng ngại)' },
    { id: 'net', chip: '🏐 5. Qua lưới', title: 'Bài toán dựng lưới: Hỏi vật có bay qua lưới không?' },
    { id: 'window', chip: '🪟 6. Lọt cửa sổ', title: 'Bài toán cửa sổ: Điều kiện bay lọt qua ô cửa sổ' },
    { id: 'car_still', chip: '✈️ 7. Xe đứng yên', title: 'Máy bay thả hàng trúng xe đứng yên' },
    { id: 'car_same', chip: '✈️ 8. Xe cùng chiều', title: 'Máy bay thả hàng trúng xe chạy cùng chiều' },
    { id: 'car_opp', chip: '✈️ 9. Xe ngược chiều', title: 'Máy bay thả hàng trúng xe chạy ngược chiều' }
  ];

  function applyTaskMode(obj, taskId) {
    obj.taskMode = taskId || 'none';
    if (taskId === 'net') {
      if (obj.projMode === 'vertical_up' || obj.projMode === 'vertical_down') applyMode(obj, 'oblique');
      obj.wallX = obj.wallX || 25;
      obj.wallH = obj.wallH || 10;
    } else if (taskId === 'window') {
      if (obj.projMode === 'vertical_up' || obj.projMode === 'vertical_down') applyMode(obj, 'oblique');
      obj.winX = obj.winX || 25;
      obj.winYMin = obj.winYMin != null ? obj.winYMin : 8;
      obj.winH = obj.winH || 5;
    } else if (taskId === 'car_still' || taskId === 'car_same' || taskId === 'car_opp') {
      obj.projMode = 'horizontal';
      obj.v0 = 20;
      obj.h0 = 45;
      obj.alphaDeg = 0;
      const tF = Math.sqrt((2 * obj.h0) / Math.max(0.1, obj.g || 10));
      if (taskId === 'car_still') {
        obj.carV = 0;
        obj.carX0 = Math.round(obj.v0 * tF);
      } else if (taskId === 'car_same') {
        obj.carV = 8;
        obj.carX0 = Math.round((obj.v0 - obj.carV) * tF);
      } else {
        obj.carV = 8;
        obj.carX0 = Math.round((obj.v0 + obj.carV) * tF);
      }
    }
    reset(obj);
  }

  function applyMode(obj, modeId) {
    const meta = getModeMeta(modeId);
    obj.projMode = meta.id;
    obj.v0 = meta.defaults.v0;
    obj.h0 = meta.defaults.h0;
    obj.alphaDeg = meta.defaults.alphaDeg;
    obj.savedTraces = [];
    obj.labelOffsets = {};
    if (meta.isVertical) obj.taskMode = 'none';
    if (meta.isVertical && obj.graphType === 'xt') obj.graphType = 'yt';
    reset(obj);
  }

  /**
   * Pure closed-form SI kinematics solver for all 4 projectile modes.
   */
  function solveProjectile(obj) {
    const meta = getModeMeta(obj.projMode);
    const g = Core.clamp(Core.safeNum(obj.g, 10), 1, 30);
    const v0 = Core.clamp(Core.safeNum(obj.v0, meta.defaults.v0), meta.v0Min, meta.v0Max);
    const h0 = Core.clamp(Core.safeNum(obj.h0, meta.defaults.h0), meta.h0Min, meta.h0Max);

    let alphaDeg = meta.defaults.alphaDeg;
    let vx0 = 0;
    let vy0 = 0;

    if (meta.id === 'horizontal') {
      alphaDeg = 0;
      vx0 = v0;
      vy0 = 0;
    } else if (meta.id === 'oblique') {
      const aMin = h0 > 0.1 ? -85 : meta.alphaMin;
      alphaDeg = Core.clamp(Core.safeNum(obj.alphaDeg, 45), aMin, meta.alphaMax);
      const rad = Core.degToRad(alphaDeg);
      vx0 = v0 * Math.cos(rad);
      vy0 = v0 * Math.sin(rad);
    } else if (meta.id === 'vertical_up') {
      alphaDeg = 90;
      vx0 = 0;
      vy0 = v0;
    } else if (meta.id === 'vertical_down') {
      alphaDeg = -90;
      vx0 = 0;
      vy0 = -v0;
    }

    const alphaRad = Core.degToRad(alphaDeg);
    const disc = Math.max(0, vy0 * vy0 + 2 * g * h0);
    const tGround = Math.max(0, (vy0 + Math.sqrt(disc)) / g);
    const rangeGround = vx0 * tGround;

    // Kiểm tra va chạm với Lưới / Tường chắn / Tường cửa sổ
    let blocked = null;
    if (!meta.isVertical && vx0 > 1e-6) {
      if (obj.taskMode === 'net' || obj.enableObstacle) {
        const wallX = Math.max(0.5, Core.safeNum(obj.wallX, 25));
        const wallH = Math.max(0.5, Core.safeNum(obj.wallH, 10));
        const tW = wallX / vx0;
        if (tW <= tGround + 1e-6) {
          const yW = h0 + vy0 * tW - 0.5 * g * tW * tW;
          if (yW <= wallH + 1e-6) {
            blocked = {
              type: obj.taskMode === 'net' ? 'net' : 'wall',
              t: tW,
              x: wallX,
              y: Math.max(0, yW)
            };
          }
        }
      }
      if (obj.taskMode === 'window') {
        const winX = Math.max(1, Core.safeNum(obj.winX, 25));
        const winYMin = Math.max(0, Core.safeNum(obj.winYMin, 8));
        const winH = Math.max(1, Core.safeNum(obj.winH, 5));
        const winYMax = winYMin + winH;
        const tWin = winX / vx0;
        if (tWin <= tGround + 1e-6) {
          const yWin = h0 + vy0 * tWin - 0.5 * g * tWin * tWin;
          const passes = yWin > winYMin + 1e-4 && yWin < winYMax - 1e-4;
          if (!passes && (!blocked || tWin < blocked.t)) {
            blocked = {
              type: 'window',
              t: tWin,
              x: winX,
              y: Math.max(0, yWin)
            };
          }
        }
      }
    }

    const tFlight = blocked ? blocked.t : tGround;
    const tPeak = vy0 > 0 ? vy0 / g : 0;
    const hMax = vy0 > 0 ? h0 + (vy0 * vy0) / (2 * g) : h0;
    const xPeak = vx0 * tPeak;
    const rangeL = blocked ? blocked.x : rangeGround;
    const vyLand = vy0 - g * tFlight;
    const vLand = Math.hypot(vx0, vyLand);

    return {
      modeId: meta.id,
      meta,
      isVertical: meta.isVertical,
      g,
      v0,
      h0,
      alphaDeg,
      alphaRad,
      vx0,
      vy0,
      tFlight,
      tFlightGround: tGround,
      tPeak,
      hMax,
      xPeak,
      rangeL,
      rangeLGround: rangeGround,
      vyLand,
      vLand,
      blocked
    };
  }

  function stateAt(phys, tRaw) {
    const t = Core.clamp(Core.safeNum(tRaw, 0), 0, phys.tFlight);
    const x = phys.vx0 * t;
    const y = Math.max(0, phys.h0 + phys.vy0 * t - 0.5 * phys.g * t * t);
    const vx = phys.vx0;
    const vy = phys.vy0 - phys.g * t;
    const v = Math.hypot(vx, vy);

    // Exact path distance s(t) for vertical motions
    let pathS = 0;
    if (phys.modeId === 'vertical_up') {
      pathS = t <= phys.tPeak
        ? (y - phys.h0)
        : ((phys.hMax - phys.h0) + (phys.hMax - y));
    } else if (phys.modeId === 'vertical_down') {
      pathS = Math.max(0, phys.h0 - y);
    } else {
      pathS = x;
    }

    const phase = phys.tFlight > 0 && t >= phys.tFlight - 1e-6
      ? (phys.blocked ? 'blocked' : 'landed')
      : (vy > 0.05 ? 'rising' : (vy < -0.05 ? 'falling' : 'peak'));

    return { t, x, y, vx, vy, v, pathS, phase };
  }

  /** C2H: Exact optimal range angle α_opt = arcsin(v0 / sqrt(2*(v0^2 + g*h0))) */
  function computeOptimalRangeAngle(v0, h0, g = 10) {
    const V = Math.max(0.1, Core.safeNum(v0, 20));
    const H = Math.max(0, Core.safeNum(h0, 0));
    const G = Math.max(0.1, Core.safeNum(g, 10));
    const sinOpt = Core.clamp(V / Math.sqrt(2 * (V * V + G * H)), 0, 1);
    const alphaOptRad = Math.asin(sinOpt);
    const alphaOptDeg = alphaOptRad * 180 / Math.PI;
    const vx = V * Math.cos(alphaOptRad);
    const vy = V * Math.sin(alphaOptRad);
    const tFlight = (vy + Math.sqrt(vy * vy + 2 * G * H)) / G;
    return { alphaOptDeg, alphaOptRad, rangeMax: vx * tFlight, tFlight };
  }

  /** C2H: Obstacle wall (xW, HW) & Target (xM, yM) analytical checker */
  function checkObstacleAndTarget(phys, cfg) {
    const o = cfg || {};
    const wallX = Math.max(0.5, Core.safeNum(o.wallX, 25));
    const wallH = Math.max(0.5, Core.safeNum(o.wallH, 10));
    const targetX = Math.max(0.5, Core.safeNum(o.targetX, 40));
    const targetY = Math.max(0, Core.safeNum(o.targetY, 5));
    const tol = Math.max(0.1, Core.safeNum(o.tol, 1.2));

    const tGround = phys.tFlightGround != null ? phys.tFlightGround : phys.tFlight;
    let yAtWall = null, clearsWall = true, tAtWall = null;
    if (phys.vx0 > 1e-6) {
      tAtWall = wallX / phys.vx0;
      if (tAtWall <= tGround + 1e-6) {
        yAtWall = phys.h0 + phys.vy0 * tAtWall - 0.5 * phys.g * tAtWall * tAtWall;
        clearsWall = yAtWall > wallH + 1e-6;
      } else {
        yAtWall = 0;
        clearsWall = true; // lands before reaching wall
      }
    }

    let yAtTarget = null, missDist = Infinity, hitsTarget = false;
    if (phys.vx0 > 1e-6) {
      const tT = targetX / phys.vx0;
      if (tT <= tGround + 1e-6) {
        yAtTarget = phys.h0 + phys.vy0 * tT - 0.5 * phys.g * tT * tT;
        missDist = Math.abs(yAtTarget - targetY);
        hitsTarget = missDist <= tol;
      }
    }
    return { wallX, wallH, tAtWall, yAtWall, clearsWall, targetX, targetY, yAtTarget, missDist, hitsTarget };
  }

  /** Bài toán cửa sổ: tính y(xC) và khoảng v₀ để lọt qua [yMin, yMax] */
  function solveWindowTask(phys, obj) {
    const winX = Math.max(1, Core.safeNum(obj.winX, 25));
    const winYMin = Math.max(0, Core.safeNum(obj.winYMin, 8));
    const winH = Math.max(1, Core.safeNum(obj.winH, 5));
    const winYMax = winYMin + winH;
    const tGround = phys.tFlightGround != null ? phys.tFlightGround : phys.tFlight;
    let tAtWin = null, yAtWin = null, status = 'short'; // 'pass' | 'high' | 'low' | 'short'
    if (phys.vx0 > 1e-6) {
      tAtWin = winX / phys.vx0;
      if (tAtWin <= tGround + 1e-6) {
        yAtWin = phys.h0 + phys.vy0 * tAtWin - 0.5 * phys.g * tAtWin * tAtWin;
        if (yAtWin > winYMin + 1e-4 && yAtWin < winYMax - 1e-4) status = 'pass';
        else if (yAtWin >= winYMax - 1e-4) status = 'high';
        else status = 'low';
      }
    }
    // Tính khoảng v0 lọt cửa sổ (giữ nguyên alphaDeg, h0)
    const cosA = Math.cos(phys.alphaRad);
    const tanA = Math.tan(phys.alphaRad);
    const calcV = (yTarget) => {
      const drop = phys.h0 + winX * tanA - yTarget;
      if (drop <= 1e-6 || Math.abs(cosA) < 1e-4) return null;
      return Math.sqrt((phys.g * winX * winX) / (2 * cosA * cosA * drop));
    };
    const vMin = calcV(winYMin);
    const vMax = calcV(winYMax);
    return { winX, winYMin, winYMax, winH, tAtWin, yAtWin, status, passes: status === 'pass', vMin, vMax };
  }

  /** Bài toán máy bay thả hàng trúng xe (đứng yên / cùng chiều / ngược chiều) */
  function solvePlaneCarTask(phys, obj) {
    const mode = obj.taskMode || 'car_still';
    const carX0 = Core.safeNum(obj.carX0, 60);
    const carSpd = mode === 'car_still' ? 0 : Math.max(0, Core.safeNum(obj.carV, 8));
    const carSignedV = mode === 'car_same' ? carSpd : (mode === 'car_opp' ? -carSpd : 0);
    const tF = phys.tFlight;
    const xDrop = phys.rangeL;
    const carXAtLand = carX0 + carSignedV * tF;
    const deltaX = xDrop - carXAtLand;
    const hitsCar = Math.abs(deltaX) <= 2.2;
    const optCarX0 = (phys.vx0 - carSignedV) * tF;
    return { mode, carX0, carSpd, carSignedV, tF, xDrop, carXAtLand, deltaX, hitsCar, optCarX0 };
  }

  /** C2H: Two projectiles analytical mid-air meeting solver (gravity cancels when tDelay = 0!) */
  function solveTwoProjectiles(p1, p2, g = 10, tol = 0.5) {
    const G = Math.max(0.1, Core.safeNum(g, 10));
    const a1 = Core.degToRad(Core.safeNum(p1.alphaDeg, 45));
    const a2 = Core.degToRad(Core.safeNum(p2.alphaDeg, 135));
    const x01 = Core.safeNum(p1.x0, 0), y01 = Core.safeNum(p1.h0, 0), v01 = Core.safeNum(p1.v0, 20);
    const x02 = Core.safeNum(p2.x0, 50), y02 = Core.safeNum(p2.h0, 0), v02 = Core.safeNum(p2.v0, 20);
    const td = Math.max(0, Core.safeNum(p2.tDelay, 0));
    const vx1 = v01 * Math.cos(a1), vy1 = v01 * Math.sin(a1);
    const vx2 = v02 * Math.cos(a2), vy2 = v02 * Math.sin(a2);
    const tF1 = (vy1 + Math.sqrt(Math.max(0, vy1 * vy1 + 2 * G * y01))) / G;
    const tF2 = td + (vy2 + Math.sqrt(Math.max(0, vy2 * vy2 + 2 * G * y02))) / G;

    // Solve x1(t) = x2(t): x01 + vx1*t = x02 + vx2*(t - td)
    const dvx = vx1 - vx2;
    let collision = false, tHit = null, xHit = null, yHit = null, dyAtCross = null;
    if (Math.abs(dvx) > 1e-6) {
      const tc = (x02 - vx2 * td - x01) / dvx;
      if (tc >= td - 1e-6 && tc <= Math.min(tF1, tF2) + 1e-6) {
        const y1 = y01 + vy1 * tc - 0.5 * G * tc * tc;
        const y2 = y02 + vy2 * (tc - td) - 0.5 * G * (tc - td) * (tc - td);
        dyAtCross = Math.abs(y1 - y2);
        if (y1 >= -1e-4 && y2 >= -1e-4 && dyAtCross <= tol) {
          collision = true;
          tHit = tc;
          xHit = x01 + vx1 * tc;
          yHit = 0.5 * (y1 + y2);
        }
      }
    }
    return { collision, tHit, xHit, yHit, dyAtCross, tF1, tF2, vx2, vy2, x02, y02, td };
  }

  function rebuildTimeline(obj, physOpt) {
    const phys = physOpt || solveProjectile(obj);
    const tl = Core.createTimeline();
    const curT = Core.clamp(Core.safeNum(obj.t, 0), 0, phys.tFlight);
    const steps = Math.max(2, Math.min(180, Math.ceil(curT / 0.04) + 1));
    for (let i = 0; i <= steps; i++) {
      const ti = curT > 0 ? (curT * i) / steps : 0;
      const st = stateAt(phys, ti);
      Core.pushTimelineSample(tl, {
        t: st.t, x: st.x, y: st.y, vy: st.vy, v: st.v
      }, 0, true);
    }
    if (phys.tPeak > 1e-3 && curT >= phys.tPeak) {
      tl.events.push({ t: phys.tPeak, type: 'peak', label: 'Hmax' });
    }
    obj._tl = tl;
    return tl;
  }

  function reset(obj) {
    obj.isRunning = false;
    obj.t = 0;
    rebuildTimeline(obj);
  }

  function onPlayStart(obj) {
    const phys = solveProjectile(obj);
    if (Core.safeNum(obj.t, 0) >= phys.tFlight - 0.015) {
      obj.t = 0;
    }
    rebuildTimeline(obj, phys);
  }

  function step(obj, dt) {
    const phys = solveProjectile(obj);
    if (phys.tFlight <= 1e-6) {
      obj.t = 0;
      obj.isRunning = false;
      return false;
    }
    const safeDt = Math.max(0, Math.min(0.25, Core.safeNum(dt, 0)));
    const nextT = Core.safeNum(obj.t, 0) + safeDt;
    if (nextT >= phys.tFlight) {
      obj.t = phys.tFlight;
      obj.isRunning = false;
      rebuildTimeline(obj, phys);
      return false;
    }
    obj.t = nextT;
    rebuildTimeline(obj, phys);
    return true;
  }

  function scrubToTime(obj, tTarget) {
    const phys = solveProjectile(obj);
    obj.isRunning = false;
    obj.t = Core.clamp(Core.safeNum(tTarget, 0), 0, phys.tFlight);
    rebuildTimeline(obj, phys);
  }

  function pinCurrentTrace(obj) {
    const phys = solveProjectile(obj);
    if (!Array.isArray(obj.savedTraces)) obj.savedTraces = [];
    const pts = [];
    const N = 48;
    for (let i = 0; i <= N; i++) {
      const ti = (phys.tFlight * i) / N;
      const st = stateAt(phys, ti);
      pts.push({ x: st.x, y: st.y });
    }
    const label = phys.modeId === 'oblique'
      ? `α=${Math.round(phys.alphaDeg)}°, v₀=${Math.round(phys.v0)}`
      : (phys.modeId === 'horizontal'
        ? `h₀=${Math.round(phys.h0)}m, v₀=${Math.round(phys.v0)}`
        : `${phys.meta.chip.slice(2)}: v₀=${Math.round(phys.v0)}, h₀=${Math.round(phys.h0)}`);
    obj.savedTraces.push({
      modeId: phys.modeId,
      label,
      rangeL: phys.rangeL,
      hMax: phys.hMax,
      tFlight: phys.tFlight,
      pts
    });
    if (obj.savedTraces.length > 3) obj.savedTraces.shift();
  }

  function getGeom(obj, physOpt) {
    const phys = physOpt || solveProjectile(obj);
    const x0 = obj.x;
    const y0 = obj.y;
    const w = Math.max(320, Math.abs(obj.w || 700));
    const h = Math.max(220, Math.abs(obj.h || 410));
    const sc = Core.clamp(Math.min(w / 560, h / 340), 0.72, 1.75);

    // Reserve top zone for HUD/Graph cleanly if shown so trajectory never collides with HUD!
    const hasTopHud = (obj.showEquations !== false) || Boolean(obj.showGraph);
    const topReserve = hasTopHud ? Math.min(h * 0.34, 128 * sc) : 22 * sc;
    const oy = y0 + h - 34 * sc;
    const plotTop = y0 + topReserve + 12 * sc;
    const plotH = Math.max(85 * sc, oy - plotTop);

    // Account for pinned comparison traces and active task objects so nothing clips off screen!
    let maxRange = phys.rangeL;
    let maxHeight = phys.hMax;
    if (!phys.isVertical) {
      if (obj.taskMode === 'net' || obj.enableObstacle) {
        maxRange = Math.max(maxRange, Core.safeNum(obj.wallX, 25) * 1.15);
        maxHeight = Math.max(maxHeight, Core.safeNum(obj.wallH, 10) * 1.15);
      } else if (obj.taskMode === 'window') {
        maxRange = Math.max(maxRange, Core.safeNum(obj.winX, 25) * 1.15);
        maxHeight = Math.max(maxHeight, (Core.safeNum(obj.winYMin, 8) + Core.safeNum(obj.winH, 5)) * 1.15);
      } else if (obj.taskMode === 'car_still' || obj.taskMode === 'car_same' || obj.taskMode === 'car_opp') {
        const pc = solvePlaneCarTask(phys, obj);
        maxRange = Math.max(maxRange, pc.carX0 + 8, pc.carXAtLand + 8, 20);
      }
    }
    if (Array.isArray(obj.savedTraces)) {
      for (const tr of obj.savedTraces) {
        if (tr.modeId === phys.modeId || (!phys.isVertical && tr.modeId !== 'vertical_up' && tr.modeId !== 'vertical_down')) {
          if (tr.rangeL > maxRange) maxRange = tr.rangeL;
          if (tr.hMax > maxHeight) maxHeight = tr.hMax;
        }
      }
    }

    if (phys.isVertical) {
      // Centered vertical track!
      const ox = x0 + w * 0.44;
      const plotW = Math.max(140 * sc, w * 0.50);
      const maxYM = Math.max(10, maxHeight * 1.18);
      const pxPerM = plotH / maxYM;
      const vScale = Core.clamp((plotH * 0.28) / Math.max(15, phys.v0, phys.vLand), 1.4 * sc, 4.2 * sc);
      return { x0, y0, w, h, sc, ox, oy, plotTop, plotW, plotH, maxXM: 0, maxYM, pxPerM, vScale, isVertical: true };
    }

    // 2D Projectile stage (Horizontal / Oblique)
    const ox = x0 + 50 * sc;
    const plotW = Math.max(150 * sc, (x0 + w - 28 * sc) - ox);
    const maxXM = Math.max(16, maxRange * 1.14);
    const maxYM = Math.max(12, maxHeight * 1.18);
    // Keep isotropic 1:1 meter scaling when aspect ratio allows; cap extreme distortion gently
    const sx = plotW / maxXM;
    const sy = plotH / maxYM;
    const pxPerM = Math.min(sx, sy);
    const vScale = Core.clamp((Math.min(plotW, plotH) * 0.26) / Math.max(15, phys.v0, phys.vLand), 1.3 * sc, 3.8 * sc);

    return { x0, y0, w, h, sc, ox, oy, plotTop, plotW, plotH, maxXM, maxYM, pxPerM, vScale, isVertical: false };
  }

  function toScreen(g, xm, ym) {
    return {
      x: g.ox + xm * g.pxPerM,
      y: g.oy - ym * g.pxPerM
    };
  }

  function getV0Tip(phys, g) {
    const start = toScreen(g, 0, phys.h0);
    const len = Math.max(24 * g.sc, phys.v0 * g.vScale);
    if (phys.v0 < 0.1 && phys.modeId === 'vertical_down') {
      return { x: start.x, y: start.y + 22 * g.sc };
    }
    return {
      x: start.x + Math.cos(phys.alphaRad) * len,
      y: start.y - Math.sin(phys.alphaRad) * len
    };
  }

  function hitTest(obj, px, py) {
    const phys = solveProjectile(obj);
    const g = getGeom(obj, phys);
    if (obj.darkCard && px >= g.x0 && px <= g.x0 + g.w && py >= g.y0 && py <= g.y0 + g.h) return 0;

    const st = stateAt(phys, obj.t);
    const pBall = toScreen(g, st.x, st.y);
    const dBall = Math.max(0, Math.hypot(px - pBall.x, py - pBall.y) - 22 * g.sc);
    const dGround = (px >= g.x0 && px <= g.x0 + g.w) ? Math.abs(py - g.oy) : 1e9;
    const dAxis = (py >= g.plotTop - 10 && py <= g.oy + 10) ? Math.abs(px - g.ox) : 1e9;
    const handles = getHandles(obj);
    let best = Math.min(dBall, dGround, dAxis);
    for (const h of handles) {
      const dh = Math.max(0, Math.hypot(px - h.x, py - h.y) - 14 * g.sc);
      if (dh < best) best = dh;
    }
    return best;
  }

  function getHandles(obj) {
    const phys = solveProjectile(obj);
    const g = getGeom(obj, phys);
    const handles = [];
    const st = stateAt(phys, obj.t);
    const pBall = toScreen(g, st.x, st.y);
    const pStart = toScreen(g, 0, phys.h0);

    // Ball scrubber handle (when not running and t > 0)
    if (!obj.isRunning) {
      if (Core.safeNum(obj.t, 0) < 0.02 && obj.showVectors !== false) {
        const tip = getV0Tip(phys, g);
        handles.push({ x: tip.x, y: tip.y, role: 'proj_v0_tip', isCurveControl: true });
      }
      if (Core.safeNum(obj.t, 0) < 0.02) {
        handles.push({ x: pStart.x - 16 * g.sc, y: pStart.y, role: 'proj_h0', isCurveControl: true });
      }
      if (Core.safeNum(obj.t, 0) >= 0.02) {
        handles.push({ x: pBall.x, y: pBall.y, role: 'proj_ball', isCurveControl: true });
      }
    }
    return handles;
  }

  function dragHandle(obj, role, newX, newY) {
    const phys = solveProjectile(obj);
    const g = getGeom(obj, phys);
    const meta = phys.meta;
    const pStart = toScreen(g, 0, phys.h0);

    if (role === 'proj_v0_tip') {
      const dx = newX - pStart.x;
      const dy = -(newY - pStart.y); // physics +y UP
      if (meta.id === 'horizontal') {
        const nextV = Core.clamp(Math.round(Math.max(0, dx) / Math.max(g.vScale, 0.5)), meta.v0Min, meta.v0Max);
        obj.v0 = nextV;
      } else if (meta.id === 'oblique') {
        const len = Math.hypot(Math.max(4, dx), Math.max(4, dy));
        const nextV = Core.clamp(Math.round(len / Math.max(g.vScale, 0.5)), meta.v0Min, meta.v0Max);
        const nextA = Core.clamp(Math.round(Core.radToDeg(Math.atan2(Math.max(2, dy), Math.max(2, dx)))), meta.alphaMin, meta.alphaMax);
        obj.v0 = nextV;
        obj.alphaDeg = nextA;
      } else if (meta.id === 'vertical_up') {
        const nextV = Core.clamp(Math.round(Math.max(0, dy) / Math.max(g.vScale, 0.5)), meta.v0Min, meta.v0Max);
        obj.v0 = nextV;
      } else if (meta.id === 'vertical_down') {
        const downPx = Math.max(0, -dy);
        const nextV = downPx < 14 * g.sc ? 0 : Core.clamp(Math.round(downPx / Math.max(g.vScale, 0.5)), meta.v0Min, meta.v0Max);
        obj.v0 = nextV;
      }
      reset(obj);
      return true;
    }

    if (role === 'proj_h0') {
      const nextH = Core.clamp(Math.round((g.oy - newY) / Math.max(g.pxPerM, 0.5)), meta.h0Min, meta.h0Max);
      obj.h0 = nextH;
      reset(obj);
      return true;
    }

    if (role === 'proj_ball' && phys.tFlight > 1e-4) {
      if (!phys.isVertical && phys.vx0 > 1e-4) {
        const xM = Math.max(0, (newX - g.ox) / g.pxPerM);
        scrubToTime(obj, xM / phys.vx0);
      } else {
        // Vertical scrub: map vertical drag smoothly near current phase
        const yM = Core.clamp((g.oy - newY) / g.pxPerM, 0, phys.hMax);
        const disc = Math.max(0, phys.vy0 * phys.vy0 - 2 * phys.g * (yM - phys.h0));
        const t1 = (phys.vy0 - Math.sqrt(disc)) / phys.g;
        const t2 = (phys.vy0 + Math.sqrt(disc)) / phys.g;
        const curT = Core.safeNum(obj.t, 0);
        const cands = [t1, t2].filter((tv) => tv >= -1e-4 && tv <= phys.tFlight + 1e-4);
        if (cands.length > 0) {
          cands.sort((a, b) => Math.abs(a - curT) - Math.abs(b - curT));
          scrubToTime(obj, cands[0]);
        }
      }
      return true;
    }

    return false;
  }

  function buildEquationLines(obj, phys, st) {
    const hide = Boolean(obj.hideResults);
    const q = (val, dec) => hide ? '?' : Core.fmt(val, dec !== undefined ? dec : 2);
    const lines = [];

    if (phys.modeId === 'horizontal') {
      lines.push({ text: `v₀=${Core.fmt(phys.v0, 0)} m/s · h₀=${Core.fmt(phys.h0, 0)} m · g=${phys.g}`, color: '#E2E8F0' });
      lines.push({
        text: phys.blocked
          ? `t_va = ${q(phys.tFlight, 2)} s · x_dừng = ${q(phys.rangeL, 1)} m (y=${q(phys.blocked.y, 1)} m)`
          : `t_bay = √(2h₀/g) = ${q(phys.tFlight, 2)} s · L = v₀·t = ${q(phys.rangeL, 1)} m`,
        color: phys.blocked ? '#FCA5A5' : '#BEF264',
        bold: true
      });
      lines.push({ text: `t=${Core.fmt(st.t, 2)}s: x=${q(st.x, 1)}m, y=${q(st.y, 1)}m`, color: '#7DD3FC' });
      lines.push({ text: `vx=${q(st.vx, 1)} · vy=${q(st.vy, 1)} ⇒ v=${q(st.v, 1)} m/s`, color: '#FDE68A', bold: true });
    } else if (phys.modeId === 'oblique') {
      lines.push({ text: `v₀=${Core.fmt(phys.v0, 0)}m/s · α=${Math.round(phys.alphaDeg)}° · h₀=${Core.fmt(phys.h0, 0)}m · g=${phys.g}`, color: '#E2E8F0' });
      lines.push({
        text: phys.blocked
          ? `t_va=${q(phys.tFlight, 2)}s · x_dừng=${q(phys.rangeL, 1)}m · y_va=${q(phys.blocked.y, 1)}m`
          : `Hmax=${q(phys.hMax, 1)}m · L=${q(phys.rangeL, 1)}m · t_bay=${q(phys.tFlight, 2)}s`,
        color: phys.blocked ? '#FCA5A5' : '#BEF264',
        bold: true
      });
      lines.push({ text: `t=${Core.fmt(st.t, 2)}s: x=${q(st.x, 1)}m, y=${q(st.y, 1)}m`, color: '#7DD3FC' });
      lines.push({ text: `vx=${q(st.vx, 1)} · vy=${q(st.vy, 1)} ⇒ v=${q(st.v, 1)} m/s`, color: '#FDE68A', bold: true });
    } else if (phys.modeId === 'vertical_up') {
      const phTxt = st.phase === 'rising' ? '↑ Đang đi lên (chậm dần)' : (st.phase === 'falling' ? '↓ Đang rơi xuống (nhanh dần)' : (st.phase === 'landed' ? '● Chạm đất' : '★ Đỉnh Hmax (v=0)'));
      lines.push({ text: `v₀=${Core.fmt(phys.v0, 0)}m/s (↑) · h₀=${Core.fmt(phys.h0, 0)}m · g=${phys.g}`, color: '#E2E8F0' });
      lines.push({ text: `t_lên=${q(phys.tPeak, 2)}s · Hmax=${q(phys.hMax, 1)}m · t_bay=${q(phys.tFlight, 2)}s`, color: '#BEF264', bold: true });
      lines.push({ text: `t=${Core.fmt(st.t, 2)}s: y=${q(st.y, 1)}m · Quãng đường s=${q(st.pathS, 1)}m`, color: '#7DD3FC' });
      lines.push({ text: `v = v₀ − gt = ${q(st.vy, 1)} m/s  (${hide ? '?' : phTxt})`, color: '#FDE68A', bold: true });
    } else if (phys.modeId === 'vertical_down') {
      const isFreeFall = phys.v0 < 0.05;
      lines.push({ text: isFreeFall ? `RƠI TỰ DO (v₀=0) · h₀=${Core.fmt(phys.h0, 0)}m · g=${phys.g}` : `v₀=${Core.fmt(phys.v0, 0)}m/s (↓) · h₀=${Core.fmt(phys.h0, 0)}m · g=${phys.g}`, color: '#E2E8F0' });
      lines.push({ text: `t_chạm=${q(phys.tFlight, 2)}s · v_chạm=${q(phys.vLand, 1)} m/s`, color: '#BEF264', bold: true });
      lines.push({ text: `t=${Core.fmt(st.t, 2)}s: y=${q(st.y, 1)}m · Đã rơi s=${q(st.pathS, 1)}m`, color: '#7DD3FC' });
      lines.push({ text: `v = v₀ + gt = ${q(st.v, 1)} m/s (hướng xuống)`, color: '#FDE68A', bold: true });
    }

    if (!phys.isVertical && obj.taskMode === 'net') {
      const net = checkObstacleAndTarget(phys, { wallX: obj.wallX, wallH: obj.wallH });
      const yStr = net.yAtWall != null ? q(net.yAtWall, 1) : '?';
      lines.push({
        text: hide
          ? `🏐 Lưới x=${Core.fmt(net.wallX, 0)}m, H=${Core.fmt(net.wallH, 0)}m → Qua lưới?`
          : `🏐 Tại x=${Core.fmt(net.wallX, 0)}m: y=${yStr}m ${net.clearsWall ? '>' : '≤'} H=${Core.fmt(net.wallH, 0)}m (${net.clearsWall ? 'QUA LƯỚI ✓' : 'VƯỚNG LƯỚI ✗'})`,
        color: net.clearsWall ? '#4ADE80' : '#F87171',
        bold: true
      });
    } else if (!phys.isVertical && obj.taskMode === 'window') {
      const wn = solveWindowTask(phys, obj);
      const condStr = (wn.vMin != null && wn.vMax != null) ? ` | ĐK: ${Core.fmt(wn.vMin, 1)} < v₀ < ${Core.fmt(wn.vMax, 1)}` : '';
      lines.push({
        text: hide
          ? `🪟 Cửa sổ x=${Core.fmt(wn.winX, 0)}m, y∈[${Core.fmt(wn.winYMin, 0)};${Core.fmt(wn.winYMax, 0)}]m → Lọt qua?`
          : `🪟 y(x)=${wn.yAtWin != null ? Core.fmt(wn.yAtWin, 1) : '0'}m → ${wn.passes ? 'LỌT QUA ✓' : 'KHÔNG LỌT ✗'}${condStr}`,
        color: wn.passes ? '#4ADE80' : '#F87171',
        bold: true
      });
    } else if (!phys.isVertical && (obj.taskMode === 'car_still' || obj.taskMode === 'car_same' || obj.taskMode === 'car_opp')) {
      const pc = solvePlaneCarTask(phys, obj);
      const lbl = obj.taskMode === 'car_still' ? 'Xe đứng yên' : (obj.taskMode === 'car_same' ? 'Xe cùng chiều' : 'Xe ngược chiều');
      lines.push({
        text: hide
          ? `✈️ ${lbl}: x_xe₀=${Core.fmt(pc.carX0, 0)}m · v_xe=${Core.fmt(pc.carSpd, 0)}m/s → Trúng?`
          : `✈️ x_rơi=${Core.fmt(pc.xDrop, 1)}m · x_xe=${Core.fmt(pc.carXAtLand, 1)}m (Cần x₀=${Core.fmt(pc.optCarX0, 1)}m) → ${pc.hitsCar ? 'TRÚNG ✓' : 'TRƯỢT ✗'}`,
        color: pc.hitsCar ? '#4ADE80' : '#FACC15',
        bold: true
      });
    }

    if (hide) {
      lines.push({ text: '🙈 Đang ẩn số liệu (Bấm 👁 Đáp số để xem)', color: '#FACC15' });
    }
    return lines;
  }

  function drawNiceTicks(ctx, g, surf, hide) {
    const sc = g.sc;
    const pickStep = (maxVal) => {
      const raw = maxVal / 4.5;
      if (raw <= 2) return 2;
      if (raw <= 5) return 5;
      if (raw <= 10) return 10;
      if (raw <= 20) return 20;
      if (raw <= 25) return 25;
      return 50;
    };

    ctx.save();
    ctx.font = `600 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", monospace`;
    ctx.fillStyle = surf.subText;
    ctx.strokeStyle = surf.subText;
    ctx.lineWidth = 1.0 * sc;

    // Y-axis ticks (meters)
    const yStep = pickStep(g.maxYM);
    const axisX = g.isVertical ? (g.ox - 52 * sc) : g.ox;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let ym = yStep; ym <= g.maxYM * 0.96; ym += yStep) {
      const py = g.oy - ym * g.pxPerM;
      if (py < g.plotTop + 8 * sc) break;
      ctx.beginPath();
      ctx.moveTo(axisX - 4 * sc, py);
      ctx.lineTo(axisX + 3 * sc, py);
      ctx.stroke();
      if (!hide) ctx.fillText(`${ym}`, axisX - 7 * sc, py);
    }

    // X-axis ticks (meters, 2D only)
    if (!g.isVertical) {
      const xStep = pickStep(g.maxXM);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let xm = xStep; xm <= g.maxXM * 0.96; xm += xStep) {
        const px = g.ox + xm * g.pxPerM;
        if (px > g.ox + g.plotW - 18 * sc) break;
        ctx.beginPath();
        ctx.moveTo(px, g.oy - 3 * sc);
        ctx.lineTo(px, g.oy + 4 * sc);
        ctx.stroke();
        if (!hide) ctx.fillText(`${xm}`, px, g.oy + 6 * sc);
      }
    }
    ctx.restore();
  }

  function draw(ctx, obj) {
    const phys = solveProjectile(obj);
    const st = stateAt(phys, obj.t);
    const g = getGeom(obj, phys);
    const sc = g.sc;
    const pal = Renderer.getPalette(obj);
    const surf = Renderer.getSurfaceColors(obj, obj.color);
    const hide = Boolean(obj.hideResults);

    ctx.save();

    // Optional dark card (#121212)
    if (obj.darkCard) {
      Renderer.drawRoundedRect(ctx, g.x0, g.y0, g.w, g.h, 12 * sc);
      ctx.fillStyle = '#121212';
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.stroke();
    }

    // 1. Ground & Coordinate Axes
    const axisX = g.isVertical ? (g.ox - 52 * sc) : g.ox;
    const groundX1 = g.isVertical ? (g.ox - 78 * sc) : (g.ox - 16 * sc);
    const groundX2 = g.isVertical ? (g.ox + 88 * sc) : (g.ox + g.plotW);

    // Hatched ground line
    ctx.save();
    ctx.strokeStyle = surf.track;
    ctx.lineWidth = 2.2 * sc;
    ctx.beginPath();
    ctx.moveTo(groundX1, g.oy);
    ctx.lineTo(groundX2, g.oy);
    ctx.stroke();
    ctx.lineWidth = 1.0 * sc;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    for (let hx = groundX1 + 8 * sc; hx < groundX2 - 8 * sc; hx += 16 * sc) {
      ctx.moveTo(hx, g.oy);
      ctx.lineTo(hx - 6 * sc, g.oy + 7 * sc);
    }
    ctx.stroke();
    ctx.restore();

    // Axes arrows (Oy always; Ox in 2D)
    Renderer.drawLabeledArrow(ctx, axisX, g.oy + 10 * sc, axisX, g.plotTop - 4 * sc, {
      sc, color: surf.subText, lineWidth: 1.5, label: 'y (m)', fontSize: 11, halo: surf.halo,
      lxOff: 18 * sc, lyOff: 2 * sc
    });
    if (!g.isVertical) {
      Renderer.drawLabeledArrow(ctx, g.ox - 10 * sc, g.oy, g.ox + g.plotW, g.oy, {
        sc, color: surf.subText, lineWidth: 1.5, label: 'x (m)', fontSize: 11, halo: surf.halo,
        lxOff: -12 * sc, lyOff: 14 * sc
      });
    }
    drawNiceTicks(ctx, g, surf, hide);

    // Launch tower / platform if h0 > 0.2
    const pStart = toScreen(g, 0, phys.h0);
    if (phys.h0 > 0.2) {
      ctx.save();
      const platX1 = g.isVertical ? (g.ox - 28 * sc) : (g.ox - 26 * sc);
      const platX2 = g.isVertical ? (g.ox + 4 * sc) : (g.ox + 4 * sc);
      ctx.fillStyle = surf.isDark ? 'rgba(56,189,248,0.16)' : 'rgba(29,78,216,0.12)';
      ctx.fillRect(platX1, pStart.y, platX2 - platX1, g.oy - pStart.y);
      ctx.strokeStyle = surf.track;
      ctx.lineWidth = 2.0 * sc;
      ctx.beginPath();
      ctx.moveTo(platX1, pStart.y);
      ctx.lineTo(platX2, pStart.y);
      ctx.lineTo(platX2, g.oy);
      ctx.stroke();
      ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#38BDF8';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(hide ? 'h₀' : `h₀=${Math.round(phys.h0)}m`, platX2 - 2 * sc, pStart.y - 4 * sc);
      ctx.restore();
    }

    // 2. Pinned Comparison Traces (if any)
    if (Array.isArray(obj.savedTraces) && obj.savedTraces.length > 0 && !phys.isVertical) {
      const traceCols = ['#C084FC', '#34D399', '#FB7185'];
      obj.savedTraces.forEach((tr, idx) => {
        if (tr.modeId === 'vertical_up' || tr.modeId === 'vertical_down') return;
        const col = traceCols[idx % traceCols.length];
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 1.6 * sc;
        ctx.setLineDash([4 * sc, 3 * sc]);
        ctx.beginPath();
        tr.pts.forEach((pt, i) => {
          const sp = toScreen(g, pt.x, pt.y);
          if (i === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        // Small label near trace peak
        const midPt = tr.pts[Math.floor(tr.pts.length * 0.5)];
        if (midPt) {
          const mp = toScreen(g, midPt.x, midPt.y);
          ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.fillStyle = col;
          ctx.textAlign = 'center';
          ctx.fillText(tr.label, mp.x, mp.y - 7 * sc);
        }
        ctx.restore();
      });
    }

    // 3. Predicted Trajectory & Live Traced Path
    if (obj.showTrajectory !== false) {
      if (!phys.isVertical) {
        // 2D dashed full parabola
        ctx.save();
        ctx.strokeStyle = surf.isDark ? 'rgba(226,232,240,0.42)' : 'rgba(51,65,85,0.40)';
        ctx.lineWidth = 1.5 * sc;
        ctx.setLineDash([5 * sc, 4 * sc]);
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const ti = (phys.tFlight * i) / 64;
          const spt = stateAt(phys, ti);
          const sp = toScreen(g, spt.x, spt.y);
          if (i === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Solid glowing travelled path
        if (st.t > 0.005) {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.4 * sc;
          ctx.beginPath();
          const steps = Math.max(8, Math.round(56 * (st.t / Math.max(0.01, phys.tFlight))));
          for (let i = 0; i <= steps; i++) {
            const ti = (st.t * i) / steps;
            const spt = stateAt(phys, ti);
            const sp = toScreen(g, spt.x, spt.y);
            if (i === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Peak Hmax & Range L markers (hide numeric labels when hide === true)
        if (phys.modeId === 'oblique' && phys.tPeak > 1e-3 && phys.tPeak <= phys.tFlight + 1e-6) {
          const pPeak = toScreen(g, phys.xPeak, phys.hMax);
          ctx.save();
          ctx.strokeStyle = 'rgba(251,146,60,0.65)';
          ctx.lineWidth = 1.2 * sc;
          ctx.setLineDash([3 * sc, 3 * sc]);
          ctx.beginPath();
          ctx.moveTo(pPeak.x, pPeak.y); ctx.lineTo(pPeak.x, g.oy);
          ctx.moveTo(g.ox, pPeak.y); ctx.lineTo(pPeak.x, pPeak.y);
          ctx.stroke();
          ctx.setLineDash([]);
          if (!hide) {
            ctx.fillStyle = '#FB923C';
            ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(`Hmax = ${Core.fmt(phys.hMax, 1)}m`, pPeak.x, pPeak.y - 8 * sc);
          }
          ctx.restore();
        }
        if (phys.rangeL > 0.5 && !phys.blocked) {
          const pLand = toScreen(g, phys.rangeL, 0);
          ctx.save();
          ctx.fillStyle = '#A3E635';
          ctx.beginPath();
          ctx.arc(pLand.x, g.oy, 3.5 * sc, 0, Math.PI * 2);
          ctx.fill();
          if (!hide) {
            ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(`L = ${Core.fmt(phys.rangeL, 1)}m`, pLand.x, g.oy + 17 * sc);
          }
          ctx.restore();
        }
      } else if (phys.modeId === 'vertical_up') {
        // Smart vertical-up visual: separate rising guide (left -16px) and falling guide (right +16px) with apex arch!
        const pPeak = toScreen(g, 0, phys.hMax);
        const sep = 16 * sc;
        ctx.save();
        // Horizontal Hmax line
        ctx.strokeStyle = 'rgba(251,146,60,0.65)';
        ctx.lineWidth = 1.2 * sc;
        ctx.setLineDash([4 * sc, 3 * sc]);
        ctx.beginPath();
        ctx.moveTo(axisX, pPeak.y);
        ctx.lineTo(g.ox + sep + 34 * sc, pPeak.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FB923C';
        ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(hide ? 'Hmax = ? (v=0)' : `Hmax = ${Core.fmt(phys.hMax, 1)}m (v=0)`, g.ox + sep + 38 * sc, pPeak.y);

        // Rising lane (left, cyan) & Falling lane (right, amber)
        ctx.strokeStyle = 'rgba(34,211,238,0.55)';
        ctx.lineWidth = 1.6 * sc;
        ctx.setLineDash([4 * sc, 3 * sc]);
        ctx.beginPath();
        ctx.moveTo(g.ox - sep, pStart.y);
        ctx.lineTo(g.ox - sep, pPeak.y + 8 * sc);
        ctx.quadraticCurveTo(g.ox - sep, pPeak.y, g.ox, pPeak.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(250,204,21,0.55)';
        ctx.beginPath();
        ctx.moveTo(g.ox, pPeak.y);
        ctx.quadraticCurveTo(g.ox + sep, pPeak.y, g.ox + sep, pPeak.y + 8 * sc);
        ctx.lineTo(g.ox + sep, g.oy);
        ctx.stroke();
        ctx.setLineDash([]);

        // Lane legends
        const midY = (pPeak.y + Math.min(g.oy, pStart.y)) * 0.5;
        ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = '#22D3EE';
        ctx.textAlign = 'right';
        ctx.fillText('↑ Lên', g.ox - sep - 5 * sc, midY);
        ctx.fillStyle = '#FACC15';
        ctx.textAlign = 'left';
        ctx.fillText('↓ Rơi', g.ox + sep + 5 * sc, midY);
        ctx.restore();
      } else {
        // vertical_down: crisp vertical reference track from h0 to ground
        ctx.save();
        ctx.strokeStyle = 'rgba(250,204,21,0.52)';
        ctx.lineWidth = 1.8 * sc;
        ctx.setLineDash([5 * sc, 4 * sc]);
        ctx.beginPath();
        ctx.moveTo(g.ox, pStart.y);
        ctx.lineTo(g.ox, g.oy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 4. Stroboscopic Ghost Snapshots (Ảnh hoạt nghiệm mỗi Δt)
    if (obj.showStrobe && phys.tFlight > 0.05) {
      const dtStrobe = Core.clamp(Core.safeNum(obj.strobeDt, 0.5), 0.1, 2.0);
      const tLim = st.t > 0.05 ? st.t : phys.tFlight;
      ctx.save();
      for (let ts = 0; ts <= tLim + 1e-6; ts += dtStrobe) {
        const ss = stateAt(phys, ts);
        let sx = g.ox + ss.x * g.pxPerM;
        const sy = g.oy - ss.y * g.pxPerM;
        if (phys.modeId === 'vertical_up') {
          sx = ts <= phys.tPeak + 1e-4 ? (g.ox - 16 * sc) : (g.ox + 16 * sc);
        }
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2 * sc, 0, Math.PI * 2);
        ctx.fillStyle = phys.modeId === 'vertical_up' && ts > phys.tPeak ? 'rgba(250,204,21,0.55)' : 'rgba(56,189,248,0.55)';
        ctx.fill();
        ctx.lineWidth = 1.1 * sc;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
      ctx.restore();
    }

    // Current ball screen coordinate (in vertical_up, gently offset onto rising/falling lane during flight or keep on center!)
    const pBallRaw = toScreen(g, st.x, st.y);
    const pBall = {
      x: phys.modeId === 'vertical_up' && st.t > 0.01 && st.t < phys.tFlight - 0.01
        ? (st.t <= phys.tPeak ? g.ox - 16 * sc : g.ox + 16 * sc)
        : pBallRaw.x,
      y: pBallRaw.y
    };

    // 5. Shadow Projections on Ox & Oy (2D modes)
    if (obj.showProjections !== false && !phys.isVertical) {
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.48)';
      ctx.lineWidth = 1.15 * sc;
      ctx.setLineDash([3.5 * sc, 3 * sc]);
      ctx.beginPath();
      ctx.moveTo(pBall.x, pBall.y); ctx.lineTo(pBall.x, g.oy);
      ctx.moveTo(pBall.x, pBall.y); ctx.lineTo(g.ox, pBall.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Shadow dots on Ox (uniform motion) and Oy (free fall / vertical throw)
      ctx.fillStyle = pal.F1;
      ctx.beginPath(); ctx.arc(pBall.x, g.oy, 4.2 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.F2;
      ctx.beginPath(); ctx.arc(g.ox, pBall.y, 4.2 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 6. Launch angle arc α (for oblique at t ≈ 0)
    if (phys.modeId === 'oblique' && st.t < 0.05 && obj.showVectors !== false) {
      ctx.save();
      ctx.strokeStyle = pal.vel;
      ctx.lineWidth = 1.4 * sc;
      ctx.beginPath();
      ctx.arc(pStart.x, pStart.y, 26 * sc, Math.min(0, -phys.alphaRad), Math.max(0, -phys.alphaRad));
      ctx.stroke();
      ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = pal.vel;
      const midA = -phys.alphaRad * 0.5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(phys.alphaDeg)}°`, pStart.x + Math.cos(midA) * 38 * sc, pStart.y + Math.sin(midA) * 38 * sc);
      ctx.restore();
    }

    // 6B. Optional C2H Overlays: Obstacle Wall, Target Crosshair & 2nd Projectile
    if (!phys.isVertical && (obj.enableObstacle || obj.enableTarget || obj.enableSecondProj)) {
      const chk = checkObstacleAndTarget(phys, { wallX: obj.wallX, wallH: obj.wallH, targetX: obj.targetX, targetY: obj.targetY });
      ctx.save();
      if (obj.enableObstacle) {
        const wBot = toScreen(g, chk.wallX, 0);
        const wTop = toScreen(g, chk.wallX, chk.wallH);
        const wallCol = chk.clearsWall ? '#22C55E' : '#EF4444';
        ctx.fillStyle = chk.clearsWall ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.45)';
        ctx.strokeStyle = wallCol; ctx.lineWidth = 2 * sc;
        ctx.fillRect(wBot.x - 4 * sc, wTop.y, 8 * sc, Math.max(4, wBot.y - wTop.y));
        ctx.strokeRect(wBot.x - 4 * sc, wTop.y, 8 * sc, Math.max(4, wBot.y - wTop.y));
        if (!obj.hideResults) {
          ctx.fillStyle = wallCol; ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
          ctx.fillText(chk.clearsWall ? `✓ Qua tường` : `✗ Chạm tường`, wBot.x, wTop.y - 7 * sc);
        }
      }
      if (obj.enableTarget) {
        const pTgt = toScreen(g, chk.targetX, chk.targetY);
        const tCol = chk.hitsTarget ? '#22C55E' : '#FACC15';
        ctx.strokeStyle = tCol; ctx.lineWidth = 2 * sc;
        ctx.beginPath(); ctx.arc(pTgt.x, pTgt.y, 8 * sc, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pTgt.x - 11 * sc, pTgt.y); ctx.lineTo(pTgt.x + 11 * sc, pTgt.y);
        ctx.moveTo(pTgt.x, pTgt.y - 11 * sc); ctx.lineTo(pTgt.x, pTgt.y + 11 * sc);
        ctx.stroke();
      }
      if (obj.enableSecondProj && obj.proj2) {
        const p2 = obj.proj2;
        const two = solveTwoProjectiles({ x0: 0, h0: phys.h0, v0: phys.v0, alphaDeg: phys.alphaDeg }, p2, phys.g);
        ctx.strokeStyle = '#FB923C'; ctx.lineWidth = 1.9 * sc; ctx.setLineDash([5 * sc, 4 * sc]);
        ctx.beginPath();
        const dur2 = Math.max(0.1, two.tF2 - two.td);
        for (let k = 0; k <= 40; k++) {
          const tau = (dur2 * k) / 40;
          const x2 = two.x02 + two.vx2 * tau;
          const y2 = Math.max(0, two.y02 + two.vy2 * tau - 0.5 * phys.g * tau * tau);
          const q = toScreen(g, x2, y2);
          if (k === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
        }
        ctx.stroke(); ctx.setLineDash([]);
        // Current position of projectile 2 at st.t
        const tauNow = Core.clamp(st.t - two.td, 0, dur2);
        const cur2 = toScreen(g, two.x02 + two.vx2 * tauNow, Math.max(0, two.y02 + two.vy2 * tauNow - 0.5 * phys.g * tauNow * tauNow));
        ctx.fillStyle = '#FB923C'; ctx.beginPath(); ctx.arc(cur2.x, cur2.y, 6.5 * sc, 0, Math.PI * 2); ctx.fill();
        if (two.collision && !obj.hideResults) {
          const pHit = toScreen(g, two.xHit, two.yHit);
          ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(pHit.x, pHit.y, 5.5 * sc, 0, Math.PI * 2); ctx.fill();
          ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`; ctx.textAlign = 'center';
          ctx.fillText(`★ Gặp nhau (${two.tHit.toFixed(2)}s)`, pHit.x, pHit.y - 10 * sc);
        }
      }
      ctx.restore();
    }

    // 6C. Bài toán thực tế: Dựng lưới (net), Cửa sổ (window), Máy bay thả hàng trúng xe (car_still / car_same / car_opp)
    if (!phys.isVertical && obj.taskMode && obj.taskMode !== 'none') {
      ctx.save();
      if (obj.taskMode === 'net') {
        const net = checkObstacleAndTarget(phys, { wallX: obj.wallX, wallH: obj.wallH });
        const nBot = toScreen(g, net.wallX, 0);
        const nTop = toScreen(g, net.wallX, net.wallH);
        const netCol = net.clearsWall ? '#22C55E' : '#EF4444';
        const netW = 8 * sc;
        const netH = Math.max(8, nBot.y - nTop.y);
        // Cột & khung lưới
        ctx.fillStyle = net.clearsWall ? 'rgba(34,197,94,0.18)' : 'rgba(239,68,68,0.22)';
        ctx.fillRect(nBot.x - netW * 0.5, nTop.y, netW, netH);
        ctx.strokeStyle = netCol;
        ctx.lineWidth = 2.0 * sc;
        ctx.strokeRect(nBot.x - netW * 0.5, nTop.y, netW, netH);
        // Mắt lưới đan ngang/dọc
        ctx.lineWidth = 0.9 * sc;
        ctx.beginPath();
        for (let yy = nTop.y + 6 * sc; yy < nBot.y; yy += 6 * sc) {
          ctx.moveTo(nBot.x - netW * 0.5, yy);
          ctx.lineTo(nBot.x + netW * 0.5, yy);
        }
        ctx.stroke();
        // Điểm cắt tại xL
        if (net.yAtWall != null && net.tAtWall <= phys.tFlight + 1e-6) {
          const pCross = toScreen(g, net.wallX, net.yAtWall);
          ctx.fillStyle = netCol;
          ctx.beginPath();
          ctx.arc(pCross.x, pCross.y, 4.2 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = netCol;
        ctx.textAlign = 'center';
        ctx.fillText(hide ? '🏐 Lưới' : (net.clearsWall ? '✓ Qua lưới' : '✗ Vướng lưới'), nBot.x, nTop.y - 7 * sc);
        if (!hide) {
          ctx.fillStyle = '#E2E8F0';
          ctx.font = `700 ${Math.round(8.8 * sc)}px monospace`;
          ctx.fillText(`H=${Core.fmt(net.wallH, 0)}m`, nBot.x, nBot.y + 13 * sc);
        }
      } else if (obj.taskMode === 'window') {
        const wn = solveWindowTask(phys, obj);
        const wBot = toScreen(g, wn.winX, 0);
        const wY1 = toScreen(g, wn.winX, wn.winYMin);
        const wY2 = toScreen(g, wn.winX, wn.winYMax);
        const wTop = toScreen(g, wn.winX, Math.max(wn.winYMax + 6, g.maxYM * 0.92));
        const wallW = 10 * sc;
        const winCol = wn.passes ? '#22C55E' : '#F87171';
        // Phần tường dưới cửa sổ
        ctx.fillStyle = 'rgba(148,163,184,0.38)';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.6 * sc;
        if (wBot.y > wY1.y) {
          ctx.fillRect(wBot.x - wallW * 0.5, wY1.y, wallW, wBot.y - wY1.y);
          ctx.strokeRect(wBot.x - wallW * 0.5, wY1.y, wallW, wBot.y - wY1.y);
        }
        // Phần tường trên cửa sổ
        if (wY2.y > wTop.y) {
          ctx.fillRect(wBot.x - wallW * 0.5, wTop.y, wallW, wY2.y - wTop.y);
          ctx.strokeRect(wBot.x - wallW * 0.5, wTop.y, wallW, wY2.y - wTop.y);
        }
        // Khoảng trống cửa sổ
        ctx.fillStyle = wn.passes ? 'rgba(34,197,94,0.22)' : 'rgba(56,189,248,0.16)';
        ctx.fillRect(wBot.x - wallW * 0.5, wY2.y, wallW, Math.max(4, wY1.y - wY2.y));
        ctx.strokeStyle = winCol;
        ctx.lineWidth = 2.0 * sc;
        ctx.strokeRect(wBot.x - wallW * 0.5, wY2.y, wallW, Math.max(4, wY1.y - wY2.y));
        if (wn.yAtWin != null && wn.tAtWin <= phys.tFlight + 1e-6) {
          const pCross = toScreen(g, wn.winX, wn.yAtWin);
          ctx.fillStyle = winCol;
          ctx.beginPath();
          ctx.arc(pCross.x, pCross.y, 4.2 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = `800 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = winCol;
        ctx.textAlign = 'center';
        ctx.fillText(hide ? '🪟 Cửa sổ' : (wn.passes ? '✓ Lọt cửa sổ' : '✗ Chạm tường'), wBot.x, wTop.y - 7 * sc);
      } else if (obj.taskMode === 'car_still' || obj.taskMode === 'car_same' || obj.taskMode === 'car_opp') {
        const pc = solvePlaneCarTask(phys, obj);
        // Máy bay bay ngang ở y = h0 với tốc độ v_mb = vx0 (luôn thẳng đứng trên gói hàng khi rơi!)
        const planeScreen = toScreen(g, st.x, phys.h0);
        ctx.save();
        ctx.translate(planeScreen.x, planeScreen.y - 16 * sc);
        // Thân máy bay nhỏ gọn sắc nét
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.4 * sc;
        ctx.beginPath();
        ctx.moveTo(-16 * sc, 0);
        ctx.lineTo(14 * sc, 0);
        ctx.lineTo(20 * sc, 3 * sc);
        ctx.lineTo(14 * sc, 5 * sc);
        ctx.lineTo(-12 * sc, 5 * sc);
        ctx.lineTo(-18 * sc, -5 * sc);
        ctx.lineTo(-13 * sc, -5 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Cánh
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(-2 * sc, 1 * sc);
        ctx.lineTo(5 * sc, 1 * sc);
        ctx.lineTo(-1 * sc, -8 * sc);
        ctx.lineTo(-6 * sc, -8 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Đường gióng thẳng đứng từ máy bay xuống vật rơi
        if (st.t > 0.02) {
          ctx.strokeStyle = 'rgba(56,189,248,0.45)';
          ctx.lineWidth = 1.1 * sc;
          ctx.setLineDash([3 * sc, 3 * sc]);
          ctx.beginPath();
          ctx.moveTo(planeScreen.x, planeScreen.y - 10 * sc);
          ctx.lineTo(pBall.x, pBall.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Xe mục tiêu trên mặt đất y = 0
        const curCarX = pc.carX0 + pc.carSignedV * st.t;
        const pCar = toScreen(g, curCarX, 0);
        const carCol = (st.t >= phys.tFlight - 0.05 && pc.hitsCar) ? '#22C55E' : '#FACC15';
        const cw = 26 * sc, ch = 12 * sc;
        ctx.fillStyle = carCol;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.4 * sc;
        Renderer.drawRoundedRect(ctx, pCar.x - cw * 0.5, pCar.y - ch - 3 * sc, cw, ch, 3 * sc);
        ctx.fill();
        ctx.stroke();
        // Bánh xe
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(pCar.x - cw * 0.28, pCar.y - 3 * sc, 3 * sc, 0, Math.PI * 2);
        ctx.arc(pCar.x + cw * 0.28, pCar.y - 3 * sc, 3 * sc, 0, Math.PI * 2);
        ctx.fill();
        // Mũi tên hướng chuyển động xe
        if (Math.abs(pc.carSignedV) > 0.1) {
          const dir = Math.sign(pc.carSignedV);
          Renderer.drawLabeledArrow(ctx, pCar.x, pCar.y - ch - 10 * sc, pCar.x + dir * 24 * sc, pCar.y - ch - 10 * sc, {
            obj, labelKey: 'vxe', sc, color: carCol, lineWidth: 1.8,
            label: hide ? 'v_xe' : `v_xe=${Core.fmt(pc.carSpd, 0)}`, fontSize: 9.5, halo: surf.halo, lxOff: 0, lyOff: -10 * sc
          });
        } else {
          ctx.fillStyle = carCol;
          ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('Xe (v=0)', pCar.x, pCar.y - ch - 9 * sc);
        }
        // Thông báo kết quả khi chạm đất
        if (!hide && st.t >= phys.tFlight - 0.05) {
          ctx.fillStyle = pc.hitsCar ? '#4ADE80' : '#F87171';
          ctx.font = `800 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(pc.hitsCar ? '🎯 TRÚNG XE!' : `✗ Trượt (${Core.fmt(Math.abs(pc.deltaX), 1)}m)`, pCar.x, pCar.y - ch - 26 * sc);
        }
      }
      ctx.restore();
    }

    // 7. Vectors: Velocity v, Components vx & vy, Gravity acceleration g (toggled via showVectors so teacher can draw by hand!)
    if (obj.showVectors !== false) {
      const vxPx = st.vx * g.vScale;
      const vyPx = -st.vy * g.vScale; // screen y inverted

      // Components vx, vy (2D modes)
      if (!phys.isVertical && obj.showDecomp !== false) {
        if (Math.abs(vxPx) > 4 && Math.abs(vyPx) > 4) {
          ctx.save();
          ctx.strokeStyle = pal.comp;
          ctx.globalAlpha = 0.58;
          ctx.lineWidth = 1.15 * sc;
          ctx.setLineDash([3 * sc, 3 * sc]);
          ctx.beginPath();
          ctx.moveTo(pBall.x + vxPx, pBall.y + vyPx); ctx.lineTo(pBall.x + vxPx, pBall.y);
          ctx.moveTo(pBall.x + vxPx, pBall.y + vyPx); ctx.lineTo(pBall.x, pBall.y + vyPx);
          ctx.stroke();
          ctx.restore();
        }
        if (Math.abs(vxPx) > 4) {
          Renderer.drawLabeledArrow(ctx, pBall.x, pBall.y, pBall.x + vxPx, pBall.y, {
            obj, labelKey: 'vx', sc, color: pal.F1, dashed: true, lineWidth: 1.9,
            label: 'vx', fontSize: 12, halo: surf.halo, lxOff: 10 * sc, lyOff: -10 * sc
          });
        }
        if (Math.abs(vyPx) > 4) {
          Renderer.drawLabeledArrow(ctx, pBall.x, pBall.y, pBall.x, pBall.y + vyPx, {
            obj, labelKey: 'vy', sc, color: pal.F2, dashed: true, lineWidth: 1.9,
            label: 'vy', fontSize: 12, halo: surf.halo, lxOff: -14 * sc, lyOff: Math.sign(vyPx) * 6 * sc
          });
        }
      }

      // Total velocity vector v (or v₀ at t=0)
      if (Math.hypot(vxPx, vyPx) > 4) {
        const vLbl = st.t < 0.02 ? 'v₀' : 'v';
        Renderer.drawLabeledArrow(ctx, pBall.x, pBall.y, pBall.x + vxPx, pBall.y + vyPx, {
          obj, labelKey: 'v', sc, color: pal.vel, lineWidth: 2.8,
          label: vLbl, fontSize: 13.5, halo: surf.halo
        });
      }

      // Gravity acceleration vector g (always straight downward!)
      if (obj.showGravityVec !== false) {
        const gLen = Core.clamp(phys.g * g.vScale * 0.65, 22 * sc, 46 * sc);
        const gxOff = phys.isVertical ? 14 * sc : 0;
        Renderer.drawLabeledArrow(ctx, pBall.x + gxOff, pBall.y, pBall.x + gxOff, pBall.y + gLen, {
          obj, labelKey: 'g', sc, color: pal.P, lineWidth: 2.2,
          label: 'g', fontSize: 12.5, halo: surf.halo, lxOff: 12 * sc, lyOff: 2 * sc
        });
      }
    }

    // 8. Projectile Ball Body (clean glowing sphere, NO mass text clutter!)
    ctx.save();
    ctx.beginPath();
    ctx.arc(pBall.x, pBall.y, 8.5 * sc, 0, Math.PI * 2);
    ctx.fillStyle = pal.blockFill;
    ctx.fill();
    ctx.lineWidth = 2.0 * sc;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.restore();

    // 9. Top HUD Card (left) + Optional Live Graph (right)
    const topY = g.y0 + 10 * sc;
    if (obj.showEquations !== false) {
      const hudW = Math.min(obj.showGraph ? g.w * 0.54 : g.w * 0.64, 385 * sc);
      const eqLines = buildEquationLines(obj, phys, st);
      Renderer.drawHudCard(ctx, { x: g.x0 + 10 * sc, y: topY, w: hudW }, eqLines, sc, `🚀 ${phys.meta.title}`, '#38BDF8');
    }

    if (obj.showGraph) {
      const gw = Math.min(g.w * 0.40, 265 * sc);
      const gh = Math.min(g.h * 0.34, 122 * sc);
      const gx = g.x0 + g.w - gw - 10 * sc;
      const gType = obj.graphType || 'vy';
      const tl = obj._tl || rebuildTimeline(obj, phys);
      // Map y-t and vy-t cleanly into drawLiveGraph keys
      const keyMap = { yt: 'y', vy: 'vy', vt: 'v', xt: 'x' };
      const mappedSamples = tl.samples.map((p) => ({ t: p.t, x: p.x, v: p[keyMap[gType] || 'vy'], a: p.vy }));
      const graphBox = { x: gx, y: topY, w: gw, h: gh };
      const titleMap = { yt: 'Đồ thị độ cao y – t (m)', vy: 'Đồ thị vận tốc vy – t (m/s)', vt: 'Đồ thị tốc độ v – t (m/s)', xt: 'Đồ thị tọa độ x – t (m)' };
      drawCustomGraph(ctx, graphBox, tl, gType, titleMap[gType] || titleMap.vy, st.t, phys.tFlight, hide, sc);
    }

    ctx.restore();
  }

  function drawCustomGraph(ctx, box, tl, gType, title, curT, maxTVal, hideResults, sc) {
    const { x, y, w, h } = box;
    ctx.save();
    Renderer.drawRoundedRect(ctx, x, y, w, h, 8 * sc);
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.fill();
    ctx.lineWidth = 1.1 * sc;
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.stroke();

    ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, x + 8 * sc, y + 6 * sc);

    if (hideResults) {
      ctx.font = `600 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#FACC15';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🙈 Đang ẩn đồ thị kết quả', x + w * 0.5, y + h * 0.56);
      ctx.restore();
      return;
    }

    const padL = 30 * sc, padR = 10 * sc, padT = 22 * sc, padB = 16 * sc;
    const gx = x + padL, gy = y + padT, gw = Math.max(40, w - padL - padR), gh = Math.max(28, h - padT - padB);
    const key = gType === 'yt' ? 'y' : (gType === 'vy' ? 'vy' : (gType === 'xt' ? 'x' : 'v'));
    const col = gType === 'yt' ? '#FACC15' : (gType === 'vy' ? '#38BDF8' : (gType === 'xt' ? '#A3E635' : '#22D3EE'));
    const samples = (tl && tl.samples) || [];
    const maxT = Math.max(0.5, maxTVal || 2.0);
    let minY = 0, maxY = 1;
    if (samples.length > 0) {
      minY = Math.min(0, ...samples.map((p) => p[key] || 0));
      maxY = Math.max(0, ...samples.map((p) => p[key] || 0));
    }
    const span = Math.max(1, maxY - minY);
    minY -= span * 0.12;
    maxY += span * 0.16;

    const mx = (tv) => gx + (tv / maxT) * gw;
    const my = (yv) => gy + gh - ((yv - minY) / (maxY - minY)) * gh;

    // Zero line & axes
    const y0 = my(0);
    if (y0 >= gy && y0 <= gy + gh) {
      ctx.strokeStyle = 'rgba(226,232,240,0.45)';
      ctx.lineWidth = 1.0 * sc;
      ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx + gw, y0); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(226,232,240,0.6)';
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke();

    ctx.font = `600 ${Math.round(8.5 * sc)}px monospace`;
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(Core.fmt(maxY, 0), gx - 4 * sc, gy + 3 * sc);
    ctx.fillText(Core.fmt(minY, 0), gx - 4 * sc, gy + gh - 2 * sc);
    ctx.textBaseline = 'top';
    ctx.fillText(`${Core.fmt(maxT, 1)}s`, gx + gw, gy + gh + 2 * sc);

    if (samples.length >= 2) {
      ctx.beginPath();
      samples.forEach((p, i) => {
        const px = mx(p.t), py = my(p[key] || 0);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.0 * sc;
      ctx.stroke();

      const last = samples[samples.length - 1];
      ctx.beginPath();
      ctx.arc(mx(last.t), my(last[key] || 0), 3.4 * sc, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5 * sc;
      ctx.stroke();
    }
    ctx.restore();
  }

  // ===== Floating Control Panel Schema Renderer =====
  function renderControl(ctrlId, obj, helpers, ui) {
    const { createBtn, createTouchSlider } = ui;
    const phys = solveProjectile(obj);
    const meta = phys.meta;

    const onParamEdit = () => {
      reset(obj);
      helpers.redraw();
    };

    if (ctrlId === 'mode_picker') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      MODES.forEach((m) => {
        const active = m.id === meta.id && (!obj.taskMode || obj.taskMode === 'none');
        grid.appendChild(createBtn(
          m.chip,
          active ? '#0284C7' : '#1E293B',
          () => {
            applyMode(obj, m.id);
            helpers.redraw();
            helpers.rerenderPanel();
          },
          { minHeight: 30, fontSize: 11, title: m.title }
        ));
      });
      wrap.appendChild(grid);

      if (!meta.isVertical) {
        const tLbl = document.createElement('div');
        tLbl.style.cssText = 'font-size:10px;color:#94A3B8;font-weight:700;margin-top:2px;';
        tLbl.textContent = '📚 Bài toán thực tế (Chướng ngại & Máy bay - Xe):';
        wrap.appendChild(tLbl);
        const tGrid = document.createElement('div');
        tGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
        TASKS.forEach((tk) => {
          const active = (obj.taskMode || 'none') === tk.id;
          tGrid.appendChild(createBtn(
            tk.chip,
            active ? '#0F766E' : '#1E293B',
            () => {
              applyTaskMode(obj, tk.id);
              helpers.redraw();
              helpers.rerenderPanel();
            },
            { minHeight: 28, fontSize: 10.5, title: tk.title }
          ));
        });
        wrap.appendChild(tGrid);

        if (obj.taskMode === 'car_still' || obj.taskMode === 'car_same' || obj.taskMode === 'car_opp') {
          wrap.appendChild(createBtn('🎯 Căn thả trúng xe', '#D97706', () => {
            const pc = solvePlaneCarTask(phys, obj);
            obj.carX0 = Math.max(0, Math.round(pc.optCarX0 * 10) / 10);
            onParamEdit(); helpers.rerenderPanel();
          }, { minHeight: 28, fontSize: 10.8 }));
        }
      }

      if (meta.dragHint) {
        const hint = document.createElement('div');
        hint.style.cssText = 'font-size:10.5px;color:#7DD3FC;background:rgba(2,132,199,0.14);border:1px solid rgba(56,189,248,0.28);border-radius:6px;padding:4px 7px;line-height:1.3;';
        hint.textContent = `👆 ${meta.dragHint}`;
        wrap.appendChild(hint);
      }
      return wrap;
    }

    if (ctrlId === 'params') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:7px;';
      const tm = obj.taskMode || 'none';
      const isCarTask = tm === 'car_still' || tm === 'car_same' || tm === 'car_opp';

      box.appendChild(createTouchSlider({
        label: isCarTask ? 'Tốc độ máy bay v_mb' : (meta.id === 'vertical_down' ? 'Vận tốc ném xuống v₀ (0 = rơi tự do)' : 'Vận tốc đầu v₀'),
        min: meta.v0Min,
        max: meta.v0Max,
        step: 1,
        value: Math.round(phys.v0),
        fmt: (v) => v <= 0 && meta.id === 'vertical_down' ? '0 m/s (Rơi tự do)' : `${Math.round(v)} m/s`,
        onChange: (v) => { obj.v0 = v; onParamEdit(); }
      }));

      if (tm === 'net') {
        if (meta.hasAlpha) {
          box.appendChild(createTouchSlider({
            label: 'Góc ném α',
            min: phys.h0 > 0.1 ? -85 : meta.alphaMin,
            max: meta.alphaMax,
            step: 1,
            value: Math.round(phys.alphaDeg),
            fmt: (v) => `${Math.round(v)}°`,
            onChange: (v) => { obj.alphaDeg = v; onParamEdit(); }
          }));
        } else {
          box.appendChild(createTouchSlider({
            label: 'Độ cao ban đầu h₀',
            min: meta.h0Min, max: meta.h0Max, step: 1, value: Math.round(phys.h0),
            fmt: (v) => `${Math.round(v)} m`,
            onChange: (v) => { obj.h0 = v; onParamEdit(); }
          }));
        }
        box.appendChild(createTouchSlider({ label: 'Vị trí lưới x_L', min: 5, max: 100, step: 1, value: Math.round(obj.wallX || 25), fmt: (v) => `${v} m`, onChange: (v) => { obj.wallX = v; onParamEdit(); } }));
        box.appendChild(createTouchSlider({ label: 'Chiều cao lưới H_L', min: 2, max: 50, step: 1, value: Math.round(obj.wallH || 10), fmt: (v) => `${v} m`, onChange: (v) => { obj.wallH = v; onParamEdit(); } }));
        return box;
      }

      if (tm === 'window') {
        if (meta.hasAlpha) {
          box.appendChild(createTouchSlider({
            label: 'Góc ném α',
            min: phys.h0 > 0.1 ? -85 : meta.alphaMin,
            max: meta.alphaMax,
            step: 1,
            value: Math.round(phys.alphaDeg),
            fmt: (v) => `${Math.round(v)}°`,
            onChange: (v) => { obj.alphaDeg = v; onParamEdit(); }
          }));
        }
        box.appendChild(createTouchSlider({ label: 'Vị trí tường x_C', min: 5, max: 100, step: 1, value: Math.round(obj.winX || 25), fmt: (v) => `${v} m`, onChange: (v) => { obj.winX = v; onParamEdit(); } }));
        box.appendChild(createTouchSlider({ label: 'Mép dưới y₁', min: 1, max: 40, step: 1, value: Math.round(obj.winYMin != null ? obj.winYMin : 8), fmt: (v) => `${v} m`, onChange: (v) => { obj.winYMin = v; onParamEdit(); } }));
        box.appendChild(createTouchSlider({ label: 'Rộng cửa Δh', min: 2, max: 20, step: 1, value: Math.round(obj.winH || 5), fmt: (v) => `${v} m`, onChange: (v) => { obj.winH = v; onParamEdit(); } }));
        return box;
      }

      if (isCarTask) {
        box.appendChild(createTouchSlider({ label: 'Độ cao máy bay h₀', min: meta.h0Min, max: meta.h0Max, step: 1, value: Math.round(phys.h0), fmt: (v) => `${Math.round(v)} m`, onChange: (v) => { obj.h0 = v; onParamEdit(); } }));
        if (tm !== 'car_still') {
          box.appendChild(createTouchSlider({ label: 'Tốc độ xe v_xe', min: 2, max: 25, step: 1, value: Math.round(obj.carV != null ? obj.carV : 8), fmt: (v) => `${v} m/s`, onChange: (v) => { obj.carV = v; onParamEdit(); } }));
        }
        box.appendChild(createTouchSlider({ label: 'Vị trí xe x_xe₀', min: 5, max: 150, step: 1, value: Math.round(obj.carX0 != null ? obj.carX0 : 60), fmt: (v) => `${v} m`, onChange: (v) => { obj.carX0 = v; onParamEdit(); } }));
        return box;
      }

      box.appendChild(createTouchSlider({
        label: 'Độ cao ban đầu h₀',
        min: meta.h0Min,
        max: meta.h0Max,
        step: 1,
        value: Math.round(phys.h0),
        fmt: (v) => `${Math.round(v)} m`,
        onChange: (v) => { obj.h0 = v; onParamEdit(); }
      }));
      if (meta.hasAlpha) {
        const aMin = phys.h0 > 0.1 ? -85 : meta.alphaMin;
        box.appendChild(createTouchSlider({
          label: phys.h0 > 0.1 ? 'Góc ném α (âm = ném xiên xuống)' : 'Góc ném α',
          min: aMin,
          max: meta.alphaMax,
          step: 1,
          value: Math.round(phys.alphaDeg),
          fmt: (v) => `${Math.round(v)}°`,
          onChange: (v) => { obj.alphaDeg = v; onParamEdit(); }
        }));
        box.appendChild(createBtn('⚡ Đặt góc tầm xa cực đại α_opt', '#0F766E', () => {
          const opt = computeOptimalRangeAngle(phys.v0, phys.h0, phys.g);
          obj.alphaDeg = Math.round(opt.alphaOptDeg * 10) / 10;
          onParamEdit(); helpers.rerenderPanel();
        }, { minHeight: 28, fontSize: 10.8 }));
      }
      return box;
    }

    if (ctrlId === 'scrubber') {
      return createTouchSlider({
        label: '⏱ Tua thời gian t',
        min: 0,
        max: Math.max(0.2, +phys.tFlight.toFixed(2)),
        step: 0.02,
        value: Core.clamp(Core.safeNum(obj.t, 0), 0, phys.tFlight),
        fmt: (v) => `${v.toFixed(2)} / ${phys.tFlight.toFixed(2)} s`,
        onChange: (v) => { scrubToTime(obj, v); helpers.redraw(); }
      });
    }

    if (ctrlId === 'toggles_main') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      grid.appendChild(createBtn(
        obj.showVectors !== false ? '↗ Vectơ v,g: Bật' : '🙈 Vectơ v,g: Tắt',
        obj.showVectors !== false ? '#16A34A' : '#D97706',
        () => { obj.showVectors = obj.showVectors === false; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 11, title: 'Tắt vectơ để thầy tự vẽ tay cho học sinh' }
      ));
      grid.appendChild(createBtn(
        obj.showTrajectory !== false ? '〰 Quỹ đạo: Bật' : '〰 Quỹ đạo: Tắt',
        obj.showTrajectory !== false ? '#0284C7' : '#334155',
        () => { obj.showTrajectory = obj.showTrajectory === false; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 11 }
      ));
      if (!phys.isVertical) {
        grid.appendChild(createBtn(
          obj.showDecomp !== false ? '✂ Chiếu vx,vy: Bật' : '✂ Chỉ hiện v',
          obj.showDecomp !== false ? '#0F766E' : '#334155',
          () => { obj.showDecomp = obj.showDecomp === false; helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 30, fontSize: 11 }
        ));
      } else {
        grid.appendChild(createBtn(
          obj.showStrobe ? '✨ Hoạt nghiệm: Bật' : '✨ Hoạt nghiệm: Tắt',
          obj.showStrobe ? '#7C3AED' : '#334155',
          () => { obj.showStrobe = !obj.showStrobe; helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 30, fontSize: 11 }
        ));
      }
      grid.appendChild(createBtn(
        obj.hideResults ? '🙈 Ẩn đáp số: Bật' : '👁 Đáp số: Hiện',
        obj.hideResults ? '#D97706' : '#334155',
        () => { obj.hideResults = !obj.hideResults; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 30, fontSize: 11 }
      ));
      return grid;
    }

    if (ctrlId === 'compare_trace') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:5px;';
      const cnt = Array.isArray(obj.savedTraces) ? obj.savedTraces.length : 0;
      row.appendChild(createBtn(
        `📌 Lưu vết so sánh (${cnt}/3)`,
        '#7C3AED',
        () => { pinCurrentTrace(obj); helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 29, fontSize: 11, title: 'Giữ lại quỹ đạo hiện tại rồi đổi góc α hoặc v₀ để so sánh trực tiếp' }
      ));
      if (cnt > 0) {
        row.appendChild(createBtn(
          '🗑 Xóa vết',
          '#475569',
          () => { obj.savedTraces = []; helpers.redraw(); helpers.rerenderPanel(); },
          { minHeight: 29, fontSize: 11 }
        ));
      }
      return row;
    }

    if (ctrlId === 'kin13_advanced') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
      row.appendChild(createBtn(obj.enableObstacle ? '🧱 Tường: Bật' : '🧱 Tường: Tắt', obj.enableObstacle ? '#DC2626' : '#334155', () => {
        obj.enableObstacle = !obj.enableObstacle; helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 28, fontSize: 10.2 }));
      row.appendChild(createBtn(obj.enableTarget ? '🎯 Bia: Bật' : '🎯 Bia: Tắt', obj.enableTarget ? '#16A34A' : '#334155', () => {
        obj.enableTarget = !obj.enableTarget; helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 28, fontSize: 10.2 }));
      row.appendChild(createBtn(obj.enableSecondProj ? '🚀 2 vật: Bật' : '🚀 2 vật: Tắt', obj.enableSecondProj ? '#D97706' : '#334155', () => {
        obj.enableSecondProj = !obj.enableSecondProj;
        if (obj.enableSecondProj && !obj.proj2) obj.proj2 = { x0: Math.max(20, Math.round(phys.rangeL * 0.9)), h0: 0, v0: phys.v0, alphaDeg: 135, tDelay: 0 };
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 28, fontSize: 10.2 }));
      box.appendChild(row);
      if (obj.enableObstacle) {
        box.appendChild(createTouchSlider({ label: 'Vị trí tường x_W', min: 5, max: 120, step: 1, value: obj.wallX || 25, fmt: (v) => `${v} m`, onChange: (v) => { obj.wallX = v; helpers.redraw(); } }));
        box.appendChild(createTouchSlider({ label: 'Chiều cao tường H_W', min: 2, max: 60, step: 1, value: obj.wallH || 10, fmt: (v) => `${v} m`, onChange: (v) => { obj.wallH = v; helpers.redraw(); } }));
      }
      if (obj.enableTarget) {
        box.appendChild(createTouchSlider({ label: 'Tọa độ bia x_M', min: 5, max: 150, step: 1, value: obj.targetX || 40, fmt: (v) => `${v} m`, onChange: (v) => { obj.targetX = v; helpers.redraw(); } }));
        box.appendChild(createTouchSlider({ label: 'Độ cao bia y_M', min: 0, max: 60, step: 1, value: obj.targetY || 5, fmt: (v) => `${v} m`, onChange: (v) => { obj.targetY = v; helpers.redraw(); } }));
      }
      return box;
    }

    if (ctrlId === 'strobe') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      grid.appendChild(createBtn(
        obj.showStrobe ? '✨ Hoạt nghiệm: Bật' : '✨ Hoạt nghiệm: Tắt',
        obj.showStrobe ? '#7C3AED' : '#334155',
        () => { obj.showStrobe = !obj.showStrobe; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 29, fontSize: 11 }
      ));
      grid.appendChild(createBtn(
        obj.showProjections !== false ? '🎯 Hình chiếu Ox,Oy' : '🎯 Ẩn hình chiếu',
        obj.showProjections !== false ? '#0284C7' : '#334155',
        () => { obj.showProjections = obj.showProjections === false; helpers.redraw(); helpers.rerenderPanel(); },
        { minHeight: 29, fontSize: 11 }
      ));
      return grid;
    }

    if (ctrlId === 'graph_select') {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;';
      const opts = phys.isVertical
        ? [['off', 'Tắt'], ['yt', 'y – t'], ['vy', 'vy – t'], ['vt', '|v| – t']]
        : [['off', 'Tắt'], ['yt', 'y – t'], ['vy', 'vy – t'], ['xt', 'x – t']];
      opts.forEach(([k, lbl]) => {
        const active = k === 'off' ? !obj.showGraph : (obj.showGraph && (obj.graphType || 'vy') === k);
        row.appendChild(createBtn(
          lbl,
          active ? '#7C3AED' : '#334155',
          () => {
            if (k === 'off') {
              obj.showGraph = false;
            } else {
              obj.showGraph = true;
              obj.graphType = k;
            }
            helpers.redraw();
            helpers.rerenderPanel();
          },
          { minHeight: 28, fontSize: 10.5 }
        ));
      });
      wrap.appendChild(row);
      return wrap;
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
          () => { obj.g = gv; onParamEdit(); helpers.rerenderPanel(); },
          { minHeight: 28, fontSize: 11 }
        ));
      });
      return row;
    }

    if (ctrlId === 'toggles_extra') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      grid.appendChild(createBtn(
        obj.showGravityVec !== false ? '↓ Vectơ g⃗: Bật' : '↓ Vectơ g⃗: Tắt',
        obj.showGravityVec !== false ? '#DC2626' : '#334155',
        () => { obj.showGravityVec = obj.showGravityVec === false; helpers.redraw(); helpers.rerenderPanel(); }
      ));
      grid.appendChild(createBtn(
        obj.showEquations !== false ? '📝 Bảng CT: Bật' : '📝 Bảng CT: Ẩn',
        obj.showEquations !== false ? '#0F766E' : '#334155',
        () => { obj.showEquations = obj.showEquations === false; helpers.redraw(); helpers.rerenderPanel(); }
      ));
      grid.appendChild(createBtn(
        obj.darkCard ? '🌑 Nền đen #121212' : '🪟 Trong suốt',
        obj.darkCard ? '#1E293B' : '#334155',
        () => { obj.darkCard = !obj.darkCard; helpers.redraw(); helpers.rerenderPanel(); }
      ));
      grid.appendChild(createBtn(
        obj.colorScheme === 'tv3' ? '🎨 3 màu TV' : '🎨 Đa sắc',
        obj.colorScheme === 'tv3' ? '#D97706' : '#334155',
        () => { obj.colorScheme = obj.colorScheme === 'tv3' ? 'standard' : 'tv3'; helpers.redraw(); helpers.rerenderPanel(); }
      ));
      return grid;
    }

    return null;
  }

  return {
    id: 'projectile_motion',
    shapeId: 'vl10_dyn_projectile',
    title: '🚀 Chuyển động ném (4 dạng)',
    modes: MODES,
    controlSchema,
    createDefaultState,
    applyMode,
    solveProjectile,
    stateAt,
    computeOptimalRangeAngle,
    checkObstacleAndTarget,
    solveTwoProjectiles,
    reset,
    onPlayStart,
    step,
    scrubToTime,
    pinCurrentTrace,
    getGeom,
    hitTest,
    getHandles,
    dragHandle,
    buildEquationLines,
    draw,
    renderControl
  };
});
