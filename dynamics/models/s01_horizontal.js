/**
 * NKPdf Dynamics Lab — Phase 1 Model S01: Mặt phẳng ngang – Lực tác dụng tùy ý
 * Bao phủ đầy đủ 5 dạng bài toán chuẩn Vật lí 10:
 *  - D01: Lực kéo nằm ngang (có hoặc không có ma sát)
 *  - D02: Lực kéo chếch lên (giảm phản lực N = mg - F sin β, cảnh báo tách mặt phẳng N = 0)
 *  - D03: Lực đẩy chếch xuống (tăng phản lực N = mg + F sin|β|)
 *  - D04: Ngừng lực, vật trượt quán tính đến khi dừng (hỗ trợ cả nút Ngừng tức thì & hẹn giờ t_ngừng)
 *  - D05: Nhiều lực đồng thời (F1, F2), tổng hợp và chiếu lực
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
    root.NKDynamicsModels.s01_horizontal = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Renderer) {
  'use strict';

  const TRACK_LEN_M = 12.0; // Chiều dài mặt phẳng ngang 12 m

  const PRESETS = {
    D01: {
      code: 'D01',
      label: 'D01 Ngang',
      title: 'D01: Lực kéo nằm ngang',
      params: { m: 2, F1: 10, beta1Deg: 0, F2: 0, beta2Deg: 180, muStatic: 0.25, muKinetic: 0.25, separateMu: false, v0: 0, cutTime: 0, x0: 1.2, showForces: true, showDecomp: false, showNetForce: false }
    },
    D02: {
      code: 'D02',
      label: 'D02 Chếch lên',
      title: 'D02: Kéo chếch lên (giảm N)',
      params: { m: 2, F1: 12, beta1Deg: 30, F2: 0, beta2Deg: 180, muStatic: 0.30, muKinetic: 0.30, separateMu: false, v0: 0, cutTime: 0, x0: 1.2, showForces: true, showDecomp: true, showNetForce: false }
    },
    D03: {
      code: 'D03',
      label: 'D03 Đẩy xuống',
      title: 'D03: Đẩy chếch xuống (tăng N)',
      params: { m: 2, F1: 14, beta1Deg: -30, F2: 0, beta2Deg: 180, muStatic: 0.25, muKinetic: 0.25, separateMu: false, v0: 0, cutTime: 0, x0: 1.2, showForces: true, showDecomp: true, showNetForce: false }
    },
    D04: {
      code: 'D04',
      label: 'D04 Ngừng lực',
      title: 'D04: Ngừng lực → trượt đến dừng',
      params: { m: 2, F1: 10, beta1Deg: 0, F2: 0, beta2Deg: 180, muStatic: 0.30, muKinetic: 0.30, separateMu: false, v0: 0, cutTime: 1.5, x0: 1.0, showForces: true, showDecomp: false, showNetForce: false, showGraph: false, graphType: 'vt' }
    },
    D05: {
      code: 'D05',
      label: 'D05 Nhiều lực',
      title: 'D05: Nhiều lực đồng thời (F₁, F₂)',
      params: { m: 2, F1: 14, beta1Deg: 30, F2: 6, beta2Deg: 180, muStatic: 0.20, muKinetic: 0.20, separateMu: false, v0: 0, cutTime: 0, x0: 2.5, showForces: true, showDecomp: true, showNetForce: true }
    }
  };

  // Schema điều khiển đầy đủ — giáo viên có thể bấm ⚙ để tick bất kỳ mục nào đưa ra Tab Cơ bản!
  const controlSchema = [
    { id: 'presets', label: 'Chọn nhanh D01 – D05', defaultBasic: true },
    { id: 'force1', label: 'Lực kéo/đẩy F₁ (N)', defaultBasic: true },
    { id: 'beta1', label: 'Góc lực β₁ (°)', defaultBasic: true },
    { id: 'mu', label: 'Hệ số ma sát μ', defaultBasic: true },
    { id: 'mass', label: 'Khối lượng m (kg)', defaultBasic: true },
    { id: 'cut_now', label: 'Nút ✋ Ngừng lực ngay', defaultBasic: true },
    { id: 'toggles_main', label: 'Bật/Tắt Lực, Chiếu, Ẩn KQ, Đồ thị', defaultBasic: true },
    { id: 'scrubber', label: 'Thanh tua thời gian t', defaultBasic: false },
    { id: 'v0', label: 'Vận tốc ban đầu v₀ (m/s)', defaultBasic: false },
    { id: 'separate_mu', label: 'Tách riêng μₙ (nghỉ) & μₜ (trượt)', defaultBasic: false },
    { id: 'force2', label: 'Lực thứ 2 (F₂, góc β₂ — D05)', defaultBasic: false },
    { id: 'cut_time', label: 'Hẹn giờ tự ngừng lực t_ngừng (D04)', defaultBasic: false },
    { id: 'gravity', label: 'Gia tốc trọng trường g (9.8 / 9.81 / 10)', defaultBasic: false },
    { id: 'graph_select', label: 'Chọn loại đồ thị (x-t / v-t / a-t)', defaultBasic: false },
    { id: 'toggles_extra', label: 'Hệ trục Ox,Oy · Hợp lực · PT Newton · Nền', defaultBasic: false }
  ];

  function createDefaultState(cx, cy, style) {
    const obj = {
      type: 'hcn',
      isDynamicsLab: true,
      simId: 's01_horizontal',
      x: cx - 360,
      y: cy - 195,
      w: 720,
      h: 390,
      presetCode: 'D01',
      m: 2,
      g: 10,
      F1: 10,
      beta1Deg: 0,
      F2: 0,
      beta2Deg: 180,
      muStatic: 0.25,
      muKinetic: 0.25,
      separateMu: false,
      v0: 0,
      x0: 1.2,
      cutTime: 0,
      forceCutActive: false,
      // Runtime kinematics
      t: 0,
      posX: 1.2,
      distS: 0,
      vel: 0,
      oscSpeed: 0.35,
      isRunning: false,
      // Visual layers
      showForces: true,
      showDecomp: false,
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
    const activeF1 = obj.forceCutActive ? 0 : Core.safeNum(obj.F1, 0);
    const activeF2 = obj.forceCutActive ? 0 : Core.safeNum(obj.F2, 0);
    const forces = [{ F: activeF1, betaDeg: Core.safeNum(obj.beta1Deg, 0), label: activeF2 > 0 ? 'F₁' : 'F' }];
    if (activeF2 > 1e-6) {
      forces.push({ F: activeF2, betaDeg: Core.safeNum(obj.beta2Deg, 180), label: 'F₂' });
    }
    return Core.solvePlanarBlockForces({
      m: obj.m,
      g: obj.g,
      slopeDownDeg: 0,
      forces,
      muStatic: obj.muStatic,
      muKinetic: obj.separateMu ? obj.muKinetic : obj.muStatic,
      separateMu: obj.separateMu,
      vel: v
    });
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
    obj.posX = Core.clamp(Core.safeNum(obj.x0, 1.2), 0.5, TRACK_LEN_M - 0.8);
    obj.distS = 0;
    obj.vel = Core.safeNum(obj.v0, 0);
    obj._tl = Core.createTimeline();
    const phys = evaluatePhysics(obj, obj.vel);
    Core.pushTimelineSample(obj._tl, {
      t: 0, x: obj.posX - obj.x0, posX: obj.posX, s: 0, v: obj.vel, a: phys.ax,
      N: phys.N, fFric: phys.fFric, FnetX: phys.FnetX, forceCutActive: false
    }, 0, true);
  }

  function onPlayStart(obj) {
    if (obj.posX >= TRACK_LEN_M - 0.55 || obj.posX <= 0.45) {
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
    const cutTime = !obj.forceCutActive && Core.safeNum(obj.cutTime, 0) > 0 ? obj.cutTime : null;
    const res = Core.integratePlanarStep(
      { t: obj.t, x: obj.posX, s: obj.distS, v: obj.vel },
      (_t, _x, v) => evaluatePhysics(obj, v),
      dt,
      {
        sMin: 0.45,
        sMax: TRACK_LEN_M - 0.55,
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

  // Geometry on Canvas (World SI meters -> Canvas px)
  function getGeom(obj) {
    const x0 = obj.x, y0 = obj.y;
    const w = Math.max(300, Math.abs(obj.w || 720));
    const h = Math.max(180, Math.abs(obj.h || 390));
    const sc = Core.clamp(Math.min(w / 540, h / 280), 0.78, 1.85);
    const padX = 28 * sc;
    const trackX1 = x0 + padX;
    const trackX2 = x0 + w - padX;
    const trackW = Math.max(160, trackX2 - trackX1);
    const pxPerM = trackW / TRACK_LEN_M;
    const yGround = y0 + h - 42 * sc;
    const blockW = 46 * sc;
    const blockH = 30 * sc;
    const bx = trackX1 + Core.clamp(obj.posX, 0.4, TRACK_LEN_M - 0.4) * pxPerM;
    const by = yGround - blockH * 0.5;
    const forceScale = Math.max(2.6, 3.6 * sc); // px per Newton
    return { x0, y0, w, h, sc, trackX1, trackX2, trackW, pxPerM, yGround, blockW, blockH, bx, by, forceScale };
  }

  function getForceTipPos(obj, g) {
    const F = obj.forceCutActive ? 0 : Core.safeNum(obj.F1, 0);
    const rad = Core.degToRad(obj.beta1Deg || 0);
    const len = Math.max(26 * g.sc, Math.min(130 * g.sc, F * g.forceScale));
    return {
      x: g.bx + Math.cos(rad) * len,
      y: g.by - Math.sin(rad) * len
    };
  }

  function hitTest(obj, px, py) {
    const g = getGeom(obj);
    const dGround = Math.abs(py - g.yGround);
    const onGround = px >= g.trackX1 - 10 && px <= g.trackX2 + 10 ? dGround : 1e9;
    const dBlock = Math.max(0, Math.hypot(px - g.bx, py - g.by) - Math.max(g.blockW, g.blockH) * 0.7);
    if (obj.darkCard && px >= g.x0 && px <= g.x0 + g.w && py >= g.y0 && py <= g.y0 + g.h) return 0;
    return Math.min(onGround, dBlock);
  }

  function getHandles(obj) {
    const g = getGeom(obj);
    const handles = [];
    if (!obj.forceCutActive && obj.showForces !== false) {
      const tip = getForceTipPos(obj, g);
      handles.push({ x: tip.x, y: tip.y, role: 'dyn_f1_tip', isCurveControl: true });
    }
    if (!obj.isRunning) {
      handles.push({ x: g.bx, y: g.by, role: 'dyn_block', isCurveControl: true });
    }
    return handles;
  }

  function dragHandle(obj, role, newX, newY) {
    const g = getGeom(obj);
    if (role === 'dyn_f1_tip') {
      const dx = newX - g.bx;
      const dy = -(newY - g.by);
      const lenPx = Math.hypot(dx, dy);
      const newF = Core.clamp(Math.round((lenPx / g.forceScale) * 2) / 2, 0, 40);
      const rawDeg = Core.radToDeg(Math.atan2(dy, dx));
      const snappedDeg = Core.clamp(Math.round(rawDeg / 5) * 5, -75, 180);
      obj.F1 = newF;
      obj.beta1Deg = snappedDeg;
      if (!obj.isRunning && obj.t === 0) reset(obj);
      return true;
    }
    if (role === 'dyn_block' && !obj.isRunning) {
      const nextX = Core.clamp((newX - g.trackX1) / g.pxPerM, 0.5, TRACK_LEN_M - 0.8);
      obj.x0 = +nextX.toFixed(2);
      reset(obj);
      return true;
    }
    return false;
  }

  function buildEquationLines(obj, phys) {
    const hide = Boolean(obj.hideResults);
    const f1Active = obj.forceCutActive ? 0 : Core.safeNum(obj.F1, 0);
    const f2Active = obj.forceCutActive ? 0 : Core.safeNum(obj.F2, 0);
    const beta1 = Math.round(Core.safeNum(obj.beta1Deg, 0));
    const lines = [];

    // Status line
    let stText = 'TRẠNG THÁI: Đứng yên';
    let stCol = '#94A3B8';
    if (phys.liftedOff) {
      stText = '⚠ VẬT TÁCH MẶT PHẲNG (N = 0)';
      stCol = '#F87171';
    } else if (phys.motionState === 'static') {
      stText = 'ĐỨNG YÊN — Ma sát nghỉ cân bằng';
      stCol = '#C084FC';
    } else if (phys.motionState === 'sliding') {
      stText = obj.forceCutActive ? 'ĐANG TRƯỢT QUÁN TÍNH (Đã ngừng lực)' : 'ĐANG TRƯỢT — Ma sát trượt';
      stCol = '#38BDF8';
    }
    lines.push({ text: hide ? 'Trạng thái: ❓ (Đang ẩn kết quả)' : stText, color: hide ? '#FACC15' : stCol, bold: true });

    // Givens line (always visible so students can calculate!)
    const muTxt = obj.separateMu
      ? `μₙ=${Core.fmt(obj.muStatic, 2)}, μₜ=${Core.fmt(obj.muKinetic, 2)}`
      : `μ=${Core.fmt(obj.muStatic, 2)}`;
    const fTxt = f2Active > 0
      ? `F₁=${Core.fmt(f1Active, 1)}N(${beta1}°), F₂=${Core.fmt(f2Active, 1)}N`
      : `F=${Core.fmt(f1Active, 1)}N (β=${beta1}°)`;
    lines.push({ text: `m=${Core.fmt(phys.m, 1)}kg · g=${phys.g} · ${fTxt} · ${muTxt}`, color: '#E2E8F0' });

    if (hide) {
      lines.push({ text: 'Oy: N = ? N   |   Ox: a = ? m/s²', color: '#FACC15', bold: true });
      lines.push({ text: 'Fms = ? N   |   v = ? m/s   |   s = ? m', color: '#FACC15' });
      return lines;
    }

    // Oy equation
    let oyFormula = 'Oy: N = P = mg';
    if (f1Active > 0 && Math.abs(beta1) > 0 && f2Active <= 0) {
      oyFormula = beta1 > 0
        ? `Oy: N = mg − F·sin${beta1}°`
        : `Oy: N = mg + F·sin${Math.abs(beta1)}°`;
    } else if (f2Active > 0) {
      oyFormula = 'Oy: N = mg − (F₁y + F₂y)';
    }
    lines.push({ text: `${oyFormula} = ${Core.fmt(phys.N, 2)} N`, color: '#7DD3FC' });

    // Ox equation
    const fricLbl = phys.isStatic ? 'Fmsn' : 'Fmst';
    if (phys.isStatic && Math.abs(phys.fDrive) > Core.EPS) {
      lines.push({
        text: `Ox: |Fx|=${Core.fmt(Math.abs(phys.fDrive), 2)} ≤ μₙN=${Core.fmt(phys.fFricMax, 2)} ⇒ a=0, Fmsn=${Core.fmt(Math.abs(phys.fFric), 2)}N`,
        color: '#E9D5FF'
      });
    } else {
      lines.push({
        text: `Ox: Fx=${Core.fmt(phys.FextX, 2)}N, ${fricLbl}=${Core.fmt(Math.abs(phys.fFric), 2)}N ⇒ a = ${Core.fmt(phys.ax, 2)} m/s²`,
        color: '#A3E635',
        bold: true
      });
    }

    lines.push({
      text: `t=${Core.fmt(obj.t, 2)}s · v=${Core.fmt(obj.vel, 2)} m/s · Δx=${Core.fmt(obj.posX - obj.x0, 2)}m · s=${Core.fmt(obj.distS, 2)}m`,
      color: '#FFD54F'
    });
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

    // Optional Dark Physics Theme card (#121212) — default is transparent directly on Board/PDF
    if (obj.darkCard) {
      Renderer.drawRoundedRect(ctx, g.x0, g.y0, g.w, g.h, 12 * sc);
      ctx.fillStyle = '#121212';
      ctx.fill();
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.stroke();

      // Subtle 1 m grid inside dark card
      ctx.strokeStyle = '#242424';
      ctx.lineWidth = 0.8 * sc;
      for (let m = 0; m <= TRACK_LEN_M; m++) {
        const gx = g.trackX1 + m * g.pxPerM;
        ctx.beginPath(); ctx.moveTo(gx, g.y0 + 12 * sc); ctx.lineTo(gx, g.yGround); ctx.stroke();
      }
    }

    // Ground line + hatch + meter ruler ticks
    ctx.strokeStyle = surf.track;
    ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    ctx.moveTo(g.trackX1, g.yGround);
    ctx.lineTo(g.trackX2, g.yGround);
    ctx.stroke();

    ctx.lineWidth = 1.1 * sc;
    ctx.globalAlpha = 0.6;
    for (let x = g.trackX1 + 6 * sc; x <= g.trackX2 - 4 * sc; x += 14 * sc) {
      ctx.beginPath();
      ctx.moveTo(x, g.yGround);
      ctx.lineTo(x - 7 * sc, g.yGround + 8 * sc);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Meter ticks every 2 m
    if (obj.showTrackScale) {
      ctx.font = `600 ${Math.round(10 * sc)}px monospace`;
      ctx.fillStyle = surf.subText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let m = 0; m <= TRACK_LEN_M; m += 2) {
        const tx = g.trackX1 + m * g.pxPerM;
        ctx.strokeStyle = surf.subText;
        ctx.lineWidth = 1.2 * sc;
        ctx.beginPath();
        ctx.moveTo(tx, g.yGround);
        ctx.lineTo(tx, g.yGround + 5 * sc);
        ctx.stroke();
        ctx.fillText(`${m}m`, tx, g.yGround + 9 * sc);
      }
    }

    // Start marker x0
    const x0Px = g.trackX1 + Core.clamp(obj.x0, 0.4, TRACK_LEN_M - 0.4) * g.pxPerM;
    ctx.save();
    ctx.strokeStyle = 'rgba(250,204,21,0.55)';
    ctx.setLineDash([4 * sc, 3 * sc]);
    ctx.lineWidth = 1.2 * sc;
    ctx.beginPath();
    ctx.moveTo(x0Px, g.yGround - g.blockH - 18 * sc);
    ctx.lineTo(x0Px, g.yGround);
    ctx.stroke();
    ctx.restore();

    // Coordinate Axes Ox, Oy placed cleanly at top-left of track (away from block forces)
    if (obj.showAxes) {
      const axX = g.trackX1 + 6 * sc;
      const axY = g.yGround - g.blockH - 82 * sc;
      Renderer.drawAxes(ctx, axX, axY, 0, 54 * sc, sc, pal.axis, surf.halo, { hostObj: obj });
    }

    // Block body (lifts slightly if N == 0!)
    const liftOffset = phys.liftedOff ? 12 * sc : 0;
    const blockCenterY = g.by - liftOffset;
    const bx0 = g.bx - g.blockW * 0.5;
    const by0 = blockCenterY - g.blockH * 0.5;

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

    // Center dot G
    ctx.beginPath();
    ctx.arc(g.bx, blockCenterY, 2.8 * sc, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Velocity vector v (drawn neatly above block when moving)
    if (Math.abs(obj.vel) > 0.08) {
      const vLen = Core.clamp(Math.abs(obj.vel) * 10 * sc, 18 * sc, 72 * sc) * Math.sign(obj.vel);
      const vy = by0 - 14 * sc;
      Renderer.drawLabeledArrow(ctx, g.bx, vy, g.bx + vLen, vy, {
        obj, sc, color: pal.vel, lineWidth: 2.2, label: 'v', fontSize: 12, halo: surf.halo,
        lxOff: Math.sign(vLen) * 9 * sc, lyOff: -4 * sc
      });
    }

    // Force vectors
    if (obj.showForces !== false) {
      const fScale = g.forceScale;
      const clampLen = (Nval) => Nval > 1e-4 ? Core.clamp(Nval * fScale, 20 * sc, 118 * sc) : 0;

      // 1. Gravity P (downward from G)
      const pLen = clampLen(phys.P);
      Renderer.drawLabeledArrow(ctx, g.bx, blockCenterY, g.bx, blockCenterY + pLen, {
        obj, sc, color: pal.P, label: 'P', halo: surf.halo, lxOff: 12 * sc, lyOff: 2 * sc
      });

      // 2. Normal reaction N (upward from contact/G, only if N > 0)
      if (!phys.liftedOff && phys.N > 1e-4) {
        const nLen = clampLen(phys.N);
        Renderer.drawLabeledArrow(ctx, g.bx, blockCenterY, g.bx, blockCenterY - nLen, {
          obj, sc, color: pal.N, label: 'N', halo: surf.halo, lxOff: -13 * sc, lyOff: -2 * sc
        });
      }

      // 3. Applied force(s) F1, F2 + optional projections Fx, Fy
      phys.forces.forEach((fItem, idx) => {
        if (!fItem.active) return;
        const len = clampLen(fItem.F);
        const fxPx = Math.cos(fItem.betaRad) * len;
        const fyPx = -Math.sin(fItem.betaRad) * len; // screen y is inverted
        const tipX = g.bx + fxPx;
        const tipY = blockCenterY + fyPx;
        const fCol = idx === 0 ? pal.F1 : pal.F2;

        // Dashed projections Fx, Fy when angle is non-trivial
        if (obj.showDecomp && Math.abs(Math.sin(fItem.betaRad)) > 0.05 && Math.abs(Math.cos(fItem.betaRad)) > 0.05) {
          // Dotted drop lines
          ctx.save();
          ctx.strokeStyle = pal.comp;
          ctx.globalAlpha = 0.6;
          ctx.setLineDash([3 * sc, 3 * sc]);
          ctx.lineWidth = 1.2 * sc;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY); ctx.lineTo(tipX, blockCenterY);
          ctx.moveTo(tipX, tipY); ctx.lineTo(g.bx, tipY);
          ctx.stroke();
          ctx.restore();

          Renderer.drawLabeledArrow(ctx, g.bx, blockCenterY, tipX, blockCenterY, {
            obj, sc, color: pal.comp, dashed: true, label: `${fItem.label}x`, fontSize: 11.5, halo: surf.halo,
            lxOff: Math.sign(fxPx) * 8 * sc, lyOff: 13 * sc
          });
          Renderer.drawLabeledArrow(ctx, g.bx, blockCenterY, g.bx, tipY, {
            obj, sc, color: pal.comp, dashed: true, label: `${fItem.label}y`, fontSize: 11.5, halo: surf.halo,
            lxOff: 15 * sc, lyOff: Math.sign(fyPx) * 4 * sc
          });
        }

        // Angle arc for beta1
        if (idx === 0 && Math.abs(fItem.betaDeg) >= 5 && Math.abs(fItem.betaDeg) <= 85) {
          const rArc = 24 * sc;
          ctx.save();
          ctx.strokeStyle = fCol;
          ctx.globalAlpha = 0.75;
          ctx.lineWidth = 1.3 * sc;
          ctx.beginPath();
          if (fItem.betaDeg > 0) ctx.arc(g.bx, blockCenterY, rArc, -fItem.betaRad, 0);
          else ctx.arc(g.bx, blockCenterY, rArc, 0, -fItem.betaRad);
          ctx.stroke();
          ctx.font = `700 ${Math.round(10.5 * sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.fillStyle = fCol;
          const midA = -fItem.betaRad * 0.5;
          ctx.fillText(`${Math.abs(Math.round(fItem.betaDeg))}°`, g.bx + Math.cos(midA) * (rArc + 13 * sc), blockCenterY + Math.sin(midA) * (rArc + 13 * sc));
          ctx.restore();
        }

        Renderer.drawLabeledArrow(ctx, g.bx, blockCenterY, tipX, tipY, {
          obj,
          sc,
          color: fCol,
          label: fItem.label,
          halo: surf.halo,
          lxOff: Math.cos(fItem.betaRad) * 12 * sc,
          lyOff: -Math.sin(fItem.betaRad) * 12 * sc - (Math.abs(fItem.betaDeg) < 10 ? 11 * sc : 0)
        });
      });

      // 4. Friction Fmsn / Fmst drawn at contact surface (yGround - 2px)
      if (!phys.liftedOff && Math.abs(phys.fFric) > 1e-4) {
        const frLen = clampLen(Math.abs(phys.fFric)) * Math.sign(phys.fFric);
        const frY = g.yGround - 2 * sc;
        const frLbl = phys.isStatic ? 'Fmsn' : 'Fmst';
        Renderer.drawLabeledArrow(ctx, g.bx, frY, g.bx + frLen, frY, {
          obj, sc, color: pal.Fms, label: frLbl, halo: surf.halo,
          lxOff: Math.sign(frLen) * 10 * sc, lyOff: -12 * sc
        });
      }

      // 5. Net Force Fhl (offset slightly above block so it doesn't overlap F1)
      if (obj.showNetForce && phys.Fnet > 1e-4) {
        const netLen = clampLen(phys.Fnet);
        const nx = (phys.FnetX / phys.Fnet) * netLen;
        const ny = -(phys.FnetY / phys.Fnet) * netLen;
        const oy = by0 - 26 * sc;
        Renderer.drawLabeledArrow(ctx, g.bx, oy, g.bx + nx, oy + ny, {
          obj, sc, color: pal.Fnet, lineWidth: 3.2, label: 'Fhl', halo: surf.halo,
          lxOff: Math.sign(nx || 1) * 14 * sc, lyOff: -8 * sc
        });
      }
    }

    // Top HUD: Equations card (left) + Live Graph (right)
    const topY = g.y0 + 10 * sc;
    if (obj.showEquations !== false) {
      const hudW = Math.min(obj.showGraph ? g.w * 0.52 : g.w * 0.62, 370 * sc);
      const eqLines = buildEquationLines(obj, phys);
      const presetTitle = (PRESETS[obj.presetCode] && PRESETS[obj.presetCode].title) || 'S01: Mặt phẳng ngang';
      Renderer.drawHudCard(ctx, { x: g.x0 + 10 * sc, y: topY, w: hudW }, eqLines, sc, `⚡ ${presetTitle}`, '#38BDF8');
    }

    if (obj.showGraph) {
      const gw = Math.min(g.w * 0.42, 270 * sc);
      const gh = Math.min(g.h * 0.42, 132 * sc);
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

    if (ctrlId === 'force1') {
      return createTouchSlider({
        label: obj.F2 > 0 ? 'Lực kéo/đẩy F₁' : 'Lực kéo/đẩy F',
        min: 0, max: 40, step: 0.5,
        value: Core.safeNum(obj.F1, 10),
        fmt: (v) => `${v.toFixed(1)} N`,
        onChange: (v) => { obj.F1 = v; obj.forceCutActive = false; onParamEdit(); }
      });
    }

    if (ctrlId === 'beta1') {
      return createTouchSlider({
        label: 'Góc lực β (+ lên, − xuống)',
        min: -60, max: 180, step: 5,
        value: Math.round(Core.safeNum(obj.beta1Deg, 0)),
        fmt: (v) => `${Math.round(v)}°`,
        onChange: (v) => { obj.beta1Deg = v; onParamEdit(); }
      });
    }

    if (ctrlId === 'mu') {
      return createTouchSlider({
        label: obj.separateMu ? 'Ma sát nghỉ μₙ' : 'Hệ số ma sát μ',
        min: 0, max: 0.8, step: 0.05,
        value: Core.safeNum(obj.muStatic, 0.25),
        fmt: (v) => v <= 0 ? '0 (Nhẵn)' : v.toFixed(2),
        onChange: (v) => {
          obj.muStatic = v;
          if (!obj.separateMu) obj.muKinetic = v;
          onParamEdit();
        }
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
        obj.forceCutActive ? '✅ Đã ngừng lực (Bấm bật lại)' : '✋ Ngừng lực ngay (D04)',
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
      grid.appendChild(createBtn(obj.showDecomp ? '✂ Chiếu: Bật' : '✂ Chiếu: Tắt', obj.showDecomp ? '#0F766E' : '#334155', () => {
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

    if (ctrlId === 'v0') {
      return createTouchSlider({
        label: 'Vận tốc ban đầu v₀',
        min: -8, max: 12, step: 0.5,
        value: Core.safeNum(obj.v0, 0),
        fmt: (v) => `${v.toFixed(1)} m/s`,
        onChange: (v) => { obj.v0 = v; onParamEdit(); }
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
          min: 0, max: 0.8, step: 0.05,
          value: Core.safeNum(obj.muKinetic, 0.2),
          fmt: (v) => v.toFixed(2),
          onChange: (v) => { obj.muKinetic = v; onParamEdit(); }
        }));
      }
      return box;
    }

    if (ctrlId === 'force2') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;padding:6px;border-radius:7px;background:rgba(30,41,59,0.55);border:1px solid rgba(148,163,184,0.2);';
      box.appendChild(createTouchSlider({
        label: 'Lực thứ 2 (F₂ — D05)',
        min: 0, max: 30, step: 0.5,
        value: Core.safeNum(obj.F2, 0),
        fmt: (v) => v <= 0 ? 'Tắt (0 N)' : `${v.toFixed(1)} N`,
        onChange: (v) => { obj.F2 = v; onParamEdit(); }
      }));
      if (obj.F2 > 0) {
        box.appendChild(createTouchSlider({
          label: 'Góc lực β₂',
          min: -180, max: 180, step: 5,
          value: Math.round(Core.safeNum(obj.beta2Deg, 180)),
          fmt: (v) => `${Math.round(v)}°`,
          onChange: (v) => { obj.beta2Deg = v; onParamEdit(); }
        }));
      }
      return box;
    }

    if (ctrlId === 'cut_time') {
      return createTouchSlider({
        label: 'Tự ngừng lực sau t_ngừng (0 = không)',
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
    id: 's01_horizontal',
    shapeId: 'vl10_dyn_s01_horizontal',
    title: '⚡ ĐL II: Mặt phẳng ngang',
    presets: PRESETS,
    controlSchema,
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
