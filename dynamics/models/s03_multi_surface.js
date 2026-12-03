/**
 * NKPdf Dynamics Lab — Phase 3 Model S03: Chuyển động qua nhiều mặt phẳng liên tiếp
 * Bao phủ đầy đủ 6 dạng bài toán chuẩn Vật lí 10 (D13–D18):
 *  - D13: Xuống dốc rồi đi ngang
 *  - D14: Đi ngang rồi lên dốc
 *  - D15: Xuống dốc, đi ngang rồi lên dốc
 *  - D16: Đi ngang qua hai vùng có hệ số ma sát khác nhau (μ₁ ≠ μ₂)
 *  - D17: Xuống hai dốc có góc nghiêng khác nhau (α₁ ≠ α₂)
 *  - D18: Lên dốc rồi đi ngang
 *
 * Đặc tả khoa học:
 *  - Chia đoạn chính xác theo chiều dài cung s ∈ [0, L_tổng].
 *  - Chuyển tiếp lý tưởng tại điểm nối (cắt nghiệm bậc hai chính xác tới biên đoạn, bảo toàn vận tốc v_sau = v_trước).
 *  - Tính riêng N_k, F_msk, a_k trên từng giai đoạn; tự xử lý dừng (ma sát nghỉ) hoặc trượt ngược (đổi chiều ma sát).
 *  - Ghi nhận đầy đủ t_nối, v_nối, t_i, s_i từng giai đoạn và độ cao cực đại h_max.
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
    root.NKDynamicsModels.s03_multi_surface = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Renderer) {
  'use strict';

  const PRESETS = {
    D13: {
      code: 'D13',
      label: 'D13 Xuống→Ngang',
      title: 'D13: Xuống dốc rồi đi ngang',
      params: {
        m: 2, v0: 0, Fext: 0, forceScope: 'seg0', s0: 0.2,
        segs: [
          { len: 5.0, slopeDownDeg: 30, mu: 0.15, name: 'Dốc xuống' },
          { len: 8.0, slopeDownDeg: 0, mu: 0.25, name: 'Mặt ngang' }
        ],
        showForces: true, showDecomp: true, showGraph: true, graphType: 'vt'
      }
    },
    D14: {
      code: 'D14',
      label: 'D14 Ngang→Lên',
      title: 'D14: Đi ngang rồi lên dốc',
      params: {
        m: 2, v0: 9.0, Fext: 0, forceScope: 'seg0', s0: 0.3,
        segs: [
          { len: 4.5, slopeDownDeg: 0, mu: 0.15, name: 'Mặt ngang' },
          { len: 6.5, slopeDownDeg: -25, mu: 0.20, name: 'Lên dốc' }
        ],
        showForces: true, showDecomp: true, showGraph: true, graphType: 'vt'
      }
    },
    D15: {
      code: 'D15',
      label: 'D15 Xuống→Ngang→Lên',
      title: 'D15: Xuống dốc, đi ngang rồi lên dốc',
      params: {
        m: 2, v0: 0, Fext: 0, forceScope: 'seg0', s0: 0.2,
        segs: [
          { len: 5.0, slopeDownDeg: 32, mu: 0.10, name: 'Dốc xuống' },
          { len: 4.0, slopeDownDeg: 0, mu: 0.15, name: 'Đoạn ngang' },
          { len: 5.5, slopeDownDeg: -26, mu: 0.15, name: 'Dốc lên' }
        ],
        showForces: true, showDecomp: false, showGraph: true, graphType: 'vt'
      }
    },
    D16: {
      code: 'D16',
      label: 'D16 Hai vùng μ',
      title: 'D16: Đi ngang qua hai vùng ma sát khác nhau',
      params: {
        m: 2, v0: 8.0, Fext: 0, forceScope: 'seg0', s0: 0.3,
        segs: [
          { len: 5.0, slopeDownDeg: 0, mu: 0.10, name: 'Vùng 1 (nhẵn)' },
          { len: 7.0, slopeDownDeg: 0, mu: 0.45, name: 'Vùng 2 (nhám)' }
        ],
        showForces: true, showDecomp: false, showGraph: true, graphType: 'vt'
      }
    },
    D17: {
      code: 'D17',
      label: 'D17 Hai dốc α₁,α₂',
      title: 'D17: Xuống hai dốc có góc nghiêng khác nhau',
      params: {
        m: 2, v0: 0, Fext: 0, forceScope: 'seg0', s0: 0.2,
        segs: [
          { len: 4.5, slopeDownDeg: 38, mu: 0.15, name: 'Dốc 1 (gắt)' },
          { len: 6.5, slopeDownDeg: 14, mu: 0.15, name: 'Dốc 2 (thoải)' }
        ],
        showForces: true, showDecomp: true, showGraph: true, graphType: 'vt'
      }
    },
    D18: {
      code: 'D18',
      label: 'D18 Lên→Ngang',
      title: 'D18: Lên dốc rồi đi ngang',
      params: {
        m: 2, v0: 9.5, Fext: 0, forceScope: 'seg0', s0: 0.3,
        segs: [
          { len: 4.5, slopeDownDeg: -25, mu: 0.15, name: 'Lên dốc' },
          { len: 7.0, slopeDownDeg: 0, mu: 0.25, name: 'Đỉnh ngang' }
        ],
        showForces: true, showDecomp: true, showGraph: true, graphType: 'vt'
      }
    }
  };

  const controlSchema = [
    { id: 'presets', label: 'Chọn nhanh D13 – D18', defaultBasic: true },
    { id: 'seg_angles', label: 'Góc nghiêng các đoạn dốc (α₁, α₂)', defaultBasic: true },
    { id: 'seg_mus', label: 'Hệ số ma sát từng đoạn (μ₁, μ₂, μ₃)', defaultBasic: true },
    { id: 'v0', label: 'Vận tốc ban đầu v₀ (m/s)', defaultBasic: true },
    { id: 'toggles_main', label: 'Bật/Tắt Lực, Chiếu P, Ẩn KQ, Đồ thị', defaultBasic: true },
    { id: 'seg_lengths', label: 'Chiều dài từng đoạn (L₁, L₂, L₃)', defaultBasic: false },
    { id: 'force_ext', label: 'Lực đẩy/kéo phụ F (tùy chọn)', defaultBasic: false },
    { id: 'mass', label: 'Khối lượng m (kg)', defaultBasic: false },
    { id: 'scrubber', label: 'Thanh tua thời gian t', defaultBasic: false },
    { id: 'gravity', label: 'Gia tốc trọng trường g (9.8 / 9.81 / 10)', defaultBasic: false },
    { id: 'graph_select', label: 'Chọn loại đồ thị (x-t / v-t / a-t)', defaultBasic: false },
    { id: 'toggles_extra', label: 'Hệ trục Ox,Oy · Hợp lực · Bảng GĐ · Nền', defaultBasic: false }
  ];

  function cloneSegs(segs) {
    return (segs || []).map((s) => ({
      len: Math.max(1.5, Core.safeNum(s.len, 5)),
      slopeDownDeg: Core.clamp(Core.safeNum(s.slopeDownDeg, 0), -50, 50),
      mu: Math.max(0, Core.safeNum(s.mu, 0.15)),
      name: s.name || 'Đoạn'
    }));
  }

  function getTrackMeta(obj) {
    const segs = Array.isArray(obj.segs) && obj.segs.length >= 2 ? obj.segs : cloneSegs(PRESETS.D13.params.segs);
    const nodes = [{ s: 0, wx: 0, wy: 0 }]; // wy > 0 is UPWARD in physical meters
    let accS = 0, wx = 0, wy = 0;
    let minY = 0, maxY = 0;
    const segRanges = [];
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const rad = Core.degToRad(seg.slopeDownDeg);
      const nx = wx + seg.len * Math.cos(rad);
      const ny = wy - seg.len * Math.sin(rad); // slopeDownDeg > 0 goes DOWN (wy decreases)
      segRanges.push({
        idx: i,
        sStart: accS,
        sEnd: accS + seg.len,
        len: seg.len,
        slopeDownDeg: seg.slopeDownDeg,
        slopeDownRad: rad,
        mu: seg.mu,
        name: seg.name,
        x0: wx, y0: wy, x1: nx, y1: ny
      });
      accS += seg.len;
      wx = nx;
      wy = ny;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;
      nodes.push({ s: accS, wx, wy });
    }
    // Shift elevations so lowest point of track is h = 0
    for (const n of nodes) n.h = n.wy - minY;
    for (const r of segRanges) {
      r.h0 = r.y0 - minY;
      r.h1 = r.y1 - minY;
    }
    return { segs, segRanges, nodes, totalLen: accS, totalW: Math.max(1, wx), minY, maxY, totalH: Math.max(0.5, maxY - minY) };
  }

  function locateOnTrack(meta, sVal, velHint) {
    const s = Core.clamp(Core.safeNum(sVal, 0), 0, meta.totalLen);
    let idx = meta.segRanges.length - 1;
    for (let i = 0; i < meta.segRanges.length; i++) {
      const r = meta.segRanges[i];
      if (s < r.sEnd - 1e-9 || (Math.abs(s - r.sEnd) <= 1e-9 && (velHint < 0 || i === meta.segRanges.length - 1))) {
        idx = i;
        break;
      }
    }
    const r = meta.segRanges[idx];
    const localS = Core.clamp(s - r.sStart, 0, r.len);
    const u = r.len > 1e-9 ? localS / r.len : 0;
    const wx = r.x0 + u * (r.x1 - r.x0);
    const wy = r.y0 + u * (r.y1 - r.y0);
    const h = r.h0 + u * (r.h1 - r.h0);
    return { idx, seg: r, localS, u, wx, wy, h, s };
  }

  function createDefaultState(cx, cy, style) {
    const obj = {
      type: 'hcn',
      isDynamicsLab: true,
      simId: 's03_multi_surface',
      x: cx - 390,
      y: cy - 210,
      w: 780,
      h: 420,
      presetCode: 'D13',
      m: 2,
      g: 10,
      v0: 0,
      s0: 0.2,
      Fext: 0,
      forceScope: 'seg0', // 'seg0' | 'all'
      segs: cloneSegs(PRESETS.D13.params.segs),
      // Runtime kinematics
      t: 0,
      posS: 0.2,
      distS: 0,
      vel: 0,
      maxHeightM: 0,
      junctions: [], // [{ idx, t, s, v, label }]
      stageStats: [], // [{ idx, enteredT, exitedT, dist, acc }]
      oscSpeed: 0.35,
      isRunning: false,
      // Visual layers
      showForces: true,
      showDecomp: true,
      showNetForce: false,
      showAxes: false,
      showEquations: true,
      showGraph: true,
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
    obj.m = p.params.m;
    obj.v0 = p.params.v0;
    obj.s0 = p.params.s0;
    obj.Fext = p.params.Fext;
    obj.forceScope = p.params.forceScope;
    obj.segs = cloneSegs(p.params.segs);
    obj.showForces = p.params.showForces;
    obj.showDecomp = p.params.showDecomp;
    obj.showGraph = p.params.showGraph;
    if (p.params.graphType) obj.graphType = p.params.graphType;
    reset(obj);
  }

  function evaluateOnSegment(obj, seg, vel) {
    const fVal = Core.safeNum(obj.Fext, 0);
    const applyF = fVal > 1e-6 && (obj.forceScope === 'all' || seg.idx === 0);
    const res = Core.solvePlanarBlockForces({
      m: obj.m,
      g: obj.g,
      slopeDownDeg: seg.slopeDownDeg,
      forces: applyF ? [{ F: fVal, betaDeg: 0, label: 'F' }] : [],
      muStatic: seg.mu,
      muKinetic: seg.mu,
      separateMu: false,
      vel
    });
    res.segIdx = seg.idx;
    res.segName = seg.name;
    return res;
  }

  function evaluatePhysics(obj, sOverride, velOverride) {
    const meta = getTrackMeta(obj);
    const s = sOverride !== undefined ? sOverride : obj.posS;
    const v = velOverride !== undefined ? velOverride : obj.vel;
    const loc = locateOnTrack(meta, s, v);
    const res = evaluateOnSegment(obj, loc.seg, v);
    res.loc = loc;
    res.meta = meta;
    return res;
  }

  function ensureTimeline(obj) {
    if (!obj._tl || !Array.isArray(obj._tl.samples)) {
      obj._tl = Core.createTimeline();
    }
    return obj._tl;
  }

  function reset(obj) {
    const meta = getTrackMeta(obj);
    obj.isRunning = false;
    obj.t = 0;
    obj.posS = Core.clamp(Core.safeNum(obj.s0, 0.2), 0.1, meta.totalLen - 0.3);
    obj.distS = 0;
    obj.vel = Core.safeNum(obj.v0, 0);
    obj.junctions = [];
    const loc0 = locateOnTrack(meta, obj.posS, obj.vel);
    obj.maxHeightM = loc0.h;
    obj.peakS = obj.posS;
    obj.stageStats = meta.segRanges.map((r) => ({
      idx: r.idx,
      name: r.name,
      slopeDownDeg: r.slopeDownDeg,
      mu: r.mu,
      len: r.len,
      accSample: evaluateOnSegment(obj, r, obj.vel !== 0 ? obj.vel : 1).ax,
      tIn: r.idx === loc0.idx ? 0 : null,
      tOut: null,
      vIn: r.idx === loc0.idx ? obj.vel : null,
      vOut: null
    }));

    obj._tl = Core.createTimeline();
    const phys = evaluateOnSegment(obj, loc0.seg, obj.vel);
    Core.pushTimelineSample(obj._tl, {
      t: 0, x: obj.posS - obj.s0, posS: obj.posS, s: 0, v: obj.vel, a: phys.ax,
      h: loc0.h, segIdx: loc0.idx
    }, 0, true);
  }

  function onPlayStart(obj) {
    const meta = getTrackMeta(obj);
    if (obj.posS >= meta.totalLen - 0.35 || obj.posS <= 0.12) {
      reset(obj);
      obj.isRunning = true;
    }
  }

  /**
   * Solve positive root tau in [0, h] for s0 + v*tau + 0.5*a*tau^2 = sTarget
   */
  function solveBoundaryTime(s0, v, a, sTarget, hMax) {
    const ds = sTarget - s0;
    if (Math.abs(ds) < 1e-10) return 0;
    if (Math.abs(a) < 1e-9) {
      if (Math.abs(v) < 1e-9) return null;
      const t = ds / v;
      return (t >= -1e-9 && t <= hMax + 1e-9) ? Core.clamp(t, 0, hMax) : null;
    }
    const disc = v * v + 2 * a * ds;
    if (disc < -1e-9) return null;
    const sq = Math.sqrt(Math.max(0, disc));
    const r1 = (-v + sq) / a;
    const r2 = (-v - sq) / a;
    let best = null;
    for (const r of [r1, r2]) {
      if (r >= -1e-9 && r <= hMax + 1e-9) {
        const c = Core.clamp(r, 0, hMax);
        if (best === null || c < best) best = c;
      }
    }
    return best;
  }

  function step(obj, dtRaw) {
    const dt = Core.clamp(dtRaw, 0, 0.05);
    if (dt <= 0) return true;
    const meta = getTrackMeta(obj);
    const tl = ensureTimeline(obj);

    let t = Core.safeNum(obj.t, 0);
    let s = Core.safeNum(obj.posS, 0.2);
    let distS = Core.safeNum(obj.distS, 0);
    let v = Core.safeNum(obj.vel, 0);
    let remaining = dt;
    let hitBound = false;
    let stoppedByFriction = false;
    let hadEvent = false;

    const sMin = 0.1;
    const sMax = meta.totalLen - 0.2;

    let guard = 0;
    while (remaining > 1e-9 && guard < 160) {
      guard++;
      const h = Math.min(Core.SUB_DT, remaining);
      const loc = locateOnTrack(meta, s, v);
      const seg = loc.seg;
      const phys = evaluateOnSegment(obj, seg, v);
      const a = Core.safeNum(phys.ax, 0);

      // Update stage stat acceleration observed
      if (obj.stageStats && obj.stageStats[seg.idx]) {
        if (obj.stageStats[seg.idx].tIn === null) {
          obj.stageStats[seg.idx].tIn = t;
          obj.stageStats[seg.idx].vIn = v;
        }
        obj.stageStats[seg.idx].accSample = a;
      }

      // 1. Check zero-velocity event (v -> 0) first
      let zeroTau = null;
      if (Math.abs(v) >= Core.VEL_EPS && Math.abs(a) > Core.EPS) {
        const nextV = v + a * h;
        if (v * nextV <= 0 || (v * a < 0 && Math.abs(nextV) < Core.VEL_EPS)) {
          zeroTau = Core.clamp(-v / a, 0, h);
        }
      }

      // 2. Check segment boundary crossing (forward to seg.sEnd or backward to seg.sStart)
      const hLimit = zeroTau !== null ? zeroTau : h;
      const dxTest = v * hLimit + 0.5 * a * hLimit * hLimit;
      const nextS = s + dxTest;

      let boundTau = null;
      let boundType = null; // 'next_seg' | 'prev_seg' | 'end_max' | 'end_min'
      let boundTargetS = null;

      if (nextS > seg.sEnd && seg.idx < meta.segRanges.length - 1) {
        boundTau = solveBoundaryTime(s, v, a, seg.sEnd, hLimit);
        boundType = 'next_seg';
        boundTargetS = seg.sEnd;
      } else if (nextS < seg.sStart && seg.idx > 0) {
        boundTau = solveBoundaryTime(s, v, a, seg.sStart, hLimit);
        boundType = 'prev_seg';
        boundTargetS = seg.sStart;
      } else if (nextS > sMax) {
        boundTau = solveBoundaryTime(s, v, a, sMax, hLimit);
        boundType = 'end_max';
        boundTargetS = sMax;
      } else if (nextS < sMin) {
        boundTau = solveBoundaryTime(s, v, a, sMin, hLimit);
        boundType = 'end_min';
        boundTargetS = sMin;
      }

      // Handle whichever event happens FIRST
      if (boundTau !== null && (zeroTau === null || boundTau <= zeroTau)) {
        const dsStep = boundTargetS - s;
        s = boundTargetS;
        distS += Math.abs(dsStep);
        v += a * boundTau;
        t += boundTau;
        remaining -= boundTau;
        hadEvent = true;

        if (boundType === 'next_seg' || boundType === 'prev_seg') {
          const fromIdx = seg.idx;
          const toIdx = boundType === 'next_seg' ? seg.idx + 1 : seg.idx - 1;
          const jLabel = `Nối ${fromIdx + 1}→${toIdx + 1}`;
          if (obj.stageStats && obj.stageStats[fromIdx]) {
            obj.stageStats[fromIdx].tOut = t;
            obj.stageStats[fromIdx].vOut = v;
          }
          if (obj.stageStats && obj.stageStats[toIdx] && obj.stageStats[toIdx].tIn === null) {
            obj.stageStats[toIdx].tIn = t;
            obj.stageStats[toIdx].vIn = v;
          }
          // Record ideal velocity junction (only first crossing per pair or update cleanly)
          const existingJ = obj.junctions.find((j) => j.fromIdx === fromIdx && j.toIdx === toIdx);
          if (!existingJ) {
            obj.junctions.push({ fromIdx, toIdx, t, s: boundTargetS, v, label: jLabel });
          }
          tl.events.push({ t, x: s - obj.s0, type: 'junction', label: jLabel });
          // Nudge imperceptibly into next segment so locateOnTrack picks toIdx cleanly
          s += boundType === 'next_seg' ? 1e-7 : -1e-7;
          continue;
        } else {
          v = 0;
          hitBound = true;
          tl.events.push({ t, x: s - obj.s0, type: 'bound', label: 'Cuối đường' });
          break;
        }
      }

      if (zeroTau !== null) {
        const dsStep = v * zeroTau + 0.5 * a * zeroTau * zeroTau;
        s += dsStep;
        distS += Math.abs(dsStep);
        t += zeroTau;
        v = 0;
        remaining -= zeroTau;
        hadEvent = true;

        const curLoc = locateOnTrack(meta, s, 0);
        if (curLoc.h > obj.maxHeightM) {
          obj.maxHeightM = curLoc.h;
          obj.peakS = s;
        }
        const postPhys = evaluateOnSegment(obj, curLoc.seg, 0);
        tl.events.push({ t, x: s - obj.s0, type: 'zero_v', label: postPhys.isStatic ? 'Dừng' : 'Đỉnh (đổi chiều)' });
        if (postPhys.isStatic) {
          stoppedByFriction = true;
          if (obj.stageStats && obj.stageStats[curLoc.idx]) {
            obj.stageStats[curLoc.idx].tOut = t;
            obj.stageStats[curLoc.idx].vOut = 0;
          }
          if (remaining > 1e-9) { t += remaining; remaining = 0; }
          break;
        }
        continue;
      }

      // Normal sub-step
      if (phys.isStatic && Math.abs(v) < Core.VEL_EPS) {
        t += h;
        remaining -= h;
      } else {
        const dsStep = v * h + 0.5 * a * h * h;
        s += dsStep;
        distS += Math.abs(dsStep);
        v += a * h;
        t += h;
        remaining -= h;
      }

      const locAfter = locateOnTrack(meta, s, v);
      if (locAfter.h > obj.maxHeightM) {
        obj.maxHeightM = locAfter.h;
        obj.peakS = s;
      }
    }

    obj.t = t;
    obj.posS = Core.clamp(s, sMin, sMax);
    obj.distS = distS;
    obj.vel = v;

    const finalLoc = locateOnTrack(meta, obj.posS, obj.vel);
    const finalPhys = evaluateOnSegment(obj, finalLoc.seg, obj.vel);
    if (finalLoc.h > obj.maxHeightM) {
      obj.maxHeightM = finalLoc.h;
      obj.peakS = obj.posS;
    }

    Core.pushTimelineSample(tl, {
      t: obj.t, x: obj.posS - obj.s0, posS: obj.posS, s: obj.distS, v: obj.vel, a: finalPhys.ax,
      h: finalLoc.h, segIdx: finalLoc.idx
    }, 0.02, hitBound || stoppedByFriction || hadEvent);

    if (hitBound || stoppedByFriction) {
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
    obj.posS = sample.posS !== undefined ? sample.posS : (obj.s0 + sample.x);
    obj.distS = sample.s;
    obj.vel = sample.v;
  }

  // Geometry: Map multi-segment physical polyline (wx, wy) cleanly into canvas rect
  function getGeom(obj) {
    const meta = getTrackMeta(obj);
    const x0 = obj.x, y0 = obj.y;
    const w = Math.max(340, Math.abs(obj.w || 780));
    const h = Math.max(210, Math.abs(obj.h || 420));
    const sc = Core.clamp(Math.min(w / 580, h / 310), 0.78, 1.8);

    const padL = 34 * sc, padR = 34 * sc;
    const padTop = 148 * sc; // Reserve clean top band for HUD + Graph
    const padBot = 36 * sc;
    const availW = Math.max(160, w - padL - padR);
    const availH = Math.max(70, h - padTop - padBot);

    const scaleX = availW / Math.max(1, meta.totalW);
    const scaleY = meta.totalH > 0.2 ? (availH / meta.totalH) : scaleX;
    const pxPerM = Math.min(scaleX, scaleY);

    // Center horizontally and align lowest track point near yBase
    const drawW = meta.totalW * pxPerM;
    const originX = x0 + padL + (availW - drawW) * 0.5;
    const yBottom = y0 + h - padBot;

    const toScreen = (wx, wy) => ({
      x: originX + wx * pxPerM,
      y: yBottom - (wy - meta.minY) * pxPerM
    });

    const screenNodes = meta.nodes.map((n) => ({ ...n, ...toScreen(n.wx, n.wy) }));
    const loc = locateOnTrack(meta, obj.posS, obj.vel);
    const contact = toScreen(loc.wx, loc.wy);

    // Tangent (+x along segment) and outward normal (+y) in SCREEN coords
    // Since slopeDownDeg > 0 tilts DOWN to the right in screen space:
    // +x = (cos rad, +sin rad); +y outward normal = (+sin rad, -cos rad)
    const rad = loc.seg.slopeDownRad;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    const nx = Math.sin(rad);
    const ny = -Math.cos(rad);

    const blockW = 38 * sc;
    const blockH = 24 * sc;
    const bx = contact.x + nx * (blockH * 0.5);
    const by = contact.y + ny * (blockH * 0.5);
    const forceScale = Math.max(2.2, 2.9 * sc);

    return {
      meta, x0, y0, w, h, sc, pxPerM, yBottom, toScreen, screenNodes,
      loc, contact, rad, ux, uy, nx, ny, blockW, blockH, bx, by, forceScale
    };
  }

  function hitTest(obj, px, py) {
    const g = getGeom(obj);
    if (obj.darkCard && px >= g.x0 && px <= g.x0 + g.w && py >= g.y0 && py <= g.y0 + g.h) return 0;
    let best = Math.max(0, Math.hypot(px - g.bx, py - g.by) - Math.max(g.blockW, g.blockH) * 0.8);
    for (let i = 0; i < g.screenNodes.length - 1; i++) {
      const a = g.screenNodes[i], b = g.screenNodes[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
      const t = l2 > 1e-6 ? Core.clamp(((px - a.x) * dx + (py - a.y) * dy) / l2, 0, 1) : 0;
      best = Math.min(best, Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy)));
    }
    return best;
  }

  function getHandles(obj) {
    if (obj.isRunning) return [];
    const g = getGeom(obj);
    return [{ x: g.bx, y: g.by, role: 'dyn_block', isCurveControl: true }];
  }

  function dragHandle(obj, role, newX, newY) {
    if (role !== 'dyn_block' || obj.isRunning) return false;
    const g = getGeom(obj);
    // Project onto nearest segment
    let bestD = Infinity, bestS = obj.s0;
    for (let i = 0; i < g.meta.segRanges.length; i++) {
      const a = g.screenNodes[i], b = g.screenNodes[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
      const u = l2 > 1e-6 ? Core.clamp(((newX - a.x) * dx + (newY - a.y) * dy) / l2, 0, 1) : 0;
      const d = Math.hypot(newX - (a.x + u * dx), newY - (a.y + u * dy));
      if (d < bestD) {
        bestD = d;
        bestS = g.meta.segRanges[i].sStart + u * g.meta.segRanges[i].len;
      }
    }
    obj.s0 = +Core.clamp(bestS, 0.1, g.meta.totalLen - 0.3).toFixed(2);
    reset(obj);
    return true;
  }

  function buildEquationLines(obj, phys) {
    const hide = Boolean(obj.hideResults);
    const meta = phys.meta;
    const lines = [];
    const curSeg = phys.loc.seg;

    lines.push({
      text: hide
        ? `Đang ở Đoạn ${curSeg.idx + 1}/${meta.segRanges.length} (${curSeg.name}) — ❓ Ẩn KQ`
        : `Đoạn ${curSeg.idx + 1}/${meta.segRanges.length}: ${curSeg.name} (α=${Math.round(Math.abs(curSeg.slopeDownDeg))}°, μ=${Core.fmt(curSeg.mu, 2)})`,
      color: hide ? '#FACC15' : '#38BDF8',
      bold: true
    });

    if (hide) {
      lines.push({ text: 'Gia tốc từng đoạn: a₁ = ?  |  a₂ = ?  m/s²', color: '#FACC15' });
      lines.push({ text: 'Điểm nối: v_nối = ? m/s  |  h_max = ? m', color: '#FACC15' });
      lines.push({ text: `v₀ = ${Core.fmt(obj.v0, 1)} m/s · m = ${Core.fmt(obj.m, 1)} kg · g = ${obj.g}`, color: '#E2E8F0' });
      return lines;
    }

    // Per-stage summary
    for (let i = 0; i < meta.segRanges.length; i++) {
      const r = meta.segRanges[i];
      const st = (obj.stageStats && obj.stageStats[i]) || {};
      const aShow = i === curSeg.idx ? phys.ax : (st.accSample !== undefined ? st.accSample : evaluateOnSegment(obj, r, 1).ax);
      const isCur = i === curSeg.idx;
      let txt = `GĐ${i + 1} (${r.name}): a${i + 1}=${Core.fmt(aShow, 2)} m/s²`;
      if (st.vOut !== null && st.vOut !== undefined && st.tOut !== null) {
        txt += ` · v_nối=${Core.fmt(st.vOut, 2)} m/s`;
      }
      lines.push({ text: txt, color: isCur ? '#A3E635' : '#CBD5E1', bold: isCur });
    }

    lines.push({
      text: `t=${Core.fmt(obj.t, 2)}s · v=${Core.fmt(obj.vel, 2)} m/s · s=${Core.fmt(obj.distS, 2)}m · h=${Core.fmt(phys.loc.h, 2)}m (h_max=${Core.fmt(obj.maxHeightM, 2)}m)`,
      color: '#FFD54F'
    });
    return lines;
  }

  function draw(ctx, obj) {
    if (!Renderer) return;
    const g = getGeom(obj);
    const phys = evaluatePhysics(obj, obj.posS, obj.vel);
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

    // Draw each segment with distinct friction tint & labels
    const segColors = ['#38BDF8', '#FB923C', '#A78BFA'];
    for (let i = 0; i < g.meta.segRanges.length; i++) {
      const r = g.meta.segRanges[i];
      const p0 = g.screenNodes[i];
      const p1 = g.screenNodes[i + 1];
      const segCol = obj.colorScheme === 'tv3'
        ? (i % 2 === 0 ? '#E2E8F0' : '#FFB74D')
        : segColors[i % segColors.length];

      // Subtle shaded polygon under sloped segments
      if (Math.abs(r.slopeDownDeg) > 0.5) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p1.x, g.yBottom);
        ctx.lineTo(p0.x, g.yBottom);
        ctx.closePath();
        ctx.fillStyle = segCol;
        ctx.globalAlpha = surf.isDark ? 0.10 : 0.08;
        ctx.fill();
        ctx.restore();
      }

      // Segment surface line
      ctx.save();
      ctx.strokeStyle = segCol;
      ctx.lineWidth = 3.0 * sc;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      // Hatching along segment underside (denser when mu is higher!)
      const segPx = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const stepPx = Math.max(8 * sc, (18 - r.mu * 18) * sc);
      const ux = (p1.x - p0.x) / Math.max(1, segPx);
      const uy = (p1.y - p0.y) / Math.max(1, segPx);
      const inX = -uy, inY = ux; // inward normal
      ctx.lineWidth = 1.0 * sc;
      ctx.globalAlpha = 0.55;
      for (let d = 6 * sc; d < segPx - 4 * sc; d += stepPx) {
        const hx = p0.x + ux * d, hy = p0.y + uy * d;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + inX * 6 * sc - ux * 4 * sc, hy + inY * 6 * sc - uy * 4 * sc);
        ctx.stroke();
      }
      ctx.restore();

      // Segment label (α, μ, L) below midpoint
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      const angTxt = Math.abs(r.slopeDownDeg) > 0.5 ? `${Math.round(Math.abs(r.slopeDownDeg))}°·` : '';
      const segLbl = `(${i + 1}) ${angTxt}μ=${Core.fmt(r.mu, 2)}·${Core.fmt(r.len, 1)}m`;
      ctx.save();
      ctx.font = `700 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 3 * sc;
      ctx.strokeStyle = surf.halo;
      const ly = Math.min(g.yBottom + 7 * sc, midY + 13 * sc);
      ctx.strokeText(segLbl, midX, ly);
      ctx.fillStyle = segCol;
      ctx.fillText(segLbl, midX, ly);
      ctx.restore();
    }

    // Horizontal ground baseline reference
    ctx.save();
    ctx.strokeStyle = surf.subText;
    ctx.globalAlpha = 0.35;
    ctx.setLineDash([4 * sc, 4 * sc]);
    ctx.lineWidth = 1.0 * sc;
    ctx.beginPath();
    ctx.moveTo(g.screenNodes[0].x, g.yBottom);
    ctx.lineTo(g.screenNodes[g.screenNodes.length - 1].x, g.yBottom);
    ctx.stroke();
    ctx.restore();

    // Junction markers (vertical dashed dividers + v_nối badge when crossed)
    for (let i = 1; i < g.screenNodes.length - 1; i++) {
      const jn = g.screenNodes[i];
      ctx.save();
      ctx.strokeStyle = '#FACC15';
      ctx.globalAlpha = 0.75;
      ctx.setLineDash([4 * sc, 3 * sc]);
      ctx.lineWidth = 1.3 * sc;
      ctx.beginPath();
      ctx.moveTo(jn.x, jn.y - 36 * sc);
      ctx.lineTo(jn.x, g.yBottom + 4 * sc);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(jn.x, jn.y, 4 * sc, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();

      const rec = obj.junctions && obj.junctions.find((j) => j.fromIdx === i - 1 && j.toIdx === i);
      if (rec && !obj.hideResults) {
        ctx.font = `700 ${Math.round(9.8 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.lineWidth = 3 * sc;
        ctx.strokeStyle = surf.halo;
        const vTxt = `v=${Core.fmt(rec.v, 2)} m/s`;
        ctx.strokeText(vTxt, jn.x, jn.y - 38 * sc);
        ctx.fillStyle = '#FACC15';
        ctx.fillText(vTxt, jn.x, jn.y - 38 * sc);
      }
      ctx.restore();
    }

    // Coordinate Axes on block (tilted with current segment)
    if (obj.showAxes) {
      Renderer.drawAxes(ctx, g.bx, g.by, g.rad, 66 * sc, sc, pal.axis, surf.halo);
    }

    // Block rotated to current segment tangent
    ctx.save();
    ctx.translate(g.bx, g.by);
    ctx.rotate(g.rad);
    Renderer.drawRoundedRect(ctx, -g.blockW * 0.5, -g.blockH * 0.5, g.blockW, g.blockH, 5 * sc);
    ctx.fillStyle = pal.blockFill;
    ctx.globalAlpha = 0.90;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.0 * sc;
    ctx.strokeStyle = pal.blockStroke;
    ctx.stroke();
    ctx.restore();

    // Velocity vector
    if (Math.abs(obj.vel) > 0.08) {
      const vLen = Core.clamp(Math.abs(obj.vel) * 8 * sc, 16 * sc, 64 * sc) * Math.sign(obj.vel);
      const vx0 = g.bx + g.nx * (g.blockH * 0.5 + 12 * sc);
      const vy0 = g.by + g.ny * (g.blockH * 0.5 + 12 * sc);
      Renderer.drawLabeledArrow(ctx, vx0, vy0, vx0 + g.ux * vLen, vy0 + g.uy * vLen, {
        obj, sc, color: pal.vel, lineWidth: 2.1, label: 'v', fontSize: 11.5, halo: surf.halo,
        lxOff: g.ux * Math.sign(vLen) * 10 * sc, lyOff: g.uy * Math.sign(vLen) * 10 * sc - 4 * sc
      });
    }

    // Force vectors on current segment
    if (obj.showForces !== false) {
      const fScale = g.forceScale;
      const clampLen = (Nval) => Nval > 1e-4 ? Core.clamp(Nval * fScale, 18 * sc, 96 * sc) : 0;

      // Gravity P (strictly vertical down) + optional Px, Py on sloped segments
      const pLen = clampLen(phys.P);
      if (obj.showDecomp && Math.abs(g.loc.seg.slopeDownDeg) > 1) {
        const pxLen = pLen * Math.sin(g.rad);
        const pyLen = pLen * Math.cos(g.rad);
        const pxTipX = g.bx + g.ux * pxLen, pxTipY = g.by + g.uy * pxLen;
        const pyTipX = g.bx - g.nx * pyLen, pyTipY = g.by - g.ny * pyLen;
        ctx.save();
        ctx.strokeStyle = pal.comp; ctx.globalAlpha = 0.55; ctx.setLineDash([3 * sc, 3 * sc]); ctx.lineWidth = 1.1 * sc;
        ctx.beginPath();
        ctx.moveTo(g.bx, g.by + pLen); ctx.lineTo(pxTipX, pxTipY);
        ctx.moveTo(g.bx, g.by + pLen); ctx.lineTo(pyTipX, pyTipY);
        ctx.stroke();
        ctx.restore();
        Renderer.drawLabeledArrow(ctx, g.bx, g.by, pxTipX, pxTipY, {
          obj, sc, color: pal.comp, dashed: true, label: 'Px', fontSize: 10.5, halo: surf.halo,
          lxOff: g.ux * Math.sign(pxLen) * 9 * sc, lyOff: g.uy * Math.sign(pxLen) * 9 * sc + 8 * sc
        });
        Renderer.drawLabeledArrow(ctx, g.bx, g.by, pyTipX, pyTipY, {
          obj, sc, color: pal.comp, dashed: true, label: 'Py', fontSize: 10.5, halo: surf.halo,
          lxOff: -g.nx * 10 * sc + 10 * sc, lyOff: -g.ny * 10 * sc + 6 * sc
        });
      }
      Renderer.drawLabeledArrow(ctx, g.bx, g.by, g.bx, g.by + pLen, {
        obj, sc, color: pal.P, label: 'P', halo: surf.halo, lxOff: -12 * sc, lyOff: 5 * sc
      });

      // Normal N
      if (!phys.liftedOff && phys.N > 1e-4) {
        const nLen = clampLen(phys.N);
        Renderer.drawLabeledArrow(ctx, g.bx, g.by, g.bx + g.nx * nLen, g.by + g.ny * nLen, {
          obj, sc, color: pal.N, label: 'N', halo: surf.halo,
          lxOff: g.nx * 12 * sc, lyOff: g.ny * 12 * sc
        });
      }

      // Applied Force F (if active on current segment)
      const fItem = phys.forces[0];
      if (fItem && fItem.active) {
        const fLen = clampLen(fItem.F);
        Renderer.drawLabeledArrow(ctx, g.bx, g.by, g.bx + g.ux * fLen, g.by + g.uy * fLen, {
          obj, sc, color: pal.F1, label: 'F', halo: surf.halo,
          lxOff: g.ux * 12 * sc, lyOff: g.uy * 12 * sc - 8 * sc
        });
      }

      // Friction Fmsn / Fmst
      if (!phys.liftedOff && Math.abs(phys.fFric) > 1e-4) {
        const frLen = clampLen(Math.abs(phys.fFric)) * Math.sign(phys.fFric);
        const frX = g.contact.x + g.nx * 2 * sc;
        const frY = g.contact.y + g.ny * 2 * sc;
        Renderer.drawLabeledArrow(ctx, frX, frY, frX + g.ux * frLen, frY + g.uy * frLen, {
          obj, sc, color: pal.Fms, label: phys.isStatic ? 'Fmsn' : 'Fmst', halo: surf.halo,
          lxOff: g.ux * Math.sign(frLen) * 12 * sc + g.nx * 10 * sc,
          lyOff: g.uy * Math.sign(frLen) * 12 * sc + g.ny * 10 * sc
        });
      }

      // Net Force Fhl
      if (obj.showNetForce && phys.Fnet > 1e-4) {
        const netLen = clampLen(Math.abs(phys.FnetX)) * Math.sign(phys.FnetX);
        const ox = g.bx + g.nx * (g.blockH * 0.5 + 22 * sc);
        const oy = g.by + g.ny * (g.blockH * 0.5 + 22 * sc);
        Renderer.drawLabeledArrow(ctx, ox, oy, ox + g.ux * netLen, oy + g.uy * netLen, {
          obj, sc, color: pal.Fnet, lineWidth: 3.0, label: 'Fhl', halo: surf.halo,
          lxOff: g.ux * Math.sign(netLen) * 12 * sc, lyOff: g.uy * Math.sign(netLen) * 12 * sc - 6 * sc
        });
      }
    }

    // Top HUD: Multi-stage summary card + Live Graph
    const topY = g.y0 + 10 * sc;
    if (obj.showEquations !== false) {
      const hudW = Math.min(obj.showGraph ? g.w * 0.53 : g.w * 0.64, 410 * sc);
      const eqLines = buildEquationLines(obj, phys);
      const presetTitle = (PRESETS[obj.presetCode] && PRESETS[obj.presetCode].title) || 'S03: Nhiều mặt phẳng';
      Renderer.drawHudCard(ctx, { x: g.x0 + 10 * sc, y: topY, w: hudW }, eqLines, sc, `⚡ ${presetTitle}`, '#38BDF8');
    }

    if (obj.showGraph) {
      const gw = Math.min(g.w * 0.41, 270 * sc);
      const gh = Math.min(g.h * 0.34, 122 * sc);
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
      wrap.style.cssText = 'display:grid;grid-template-columns:repeat(2,1fr);gap:4px;';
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

    if (ctrlId === 'seg_angles') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      let added = 0;
      (obj.segs || []).forEach((seg, idx) => {
        if (Math.abs(seg.slopeDownDeg) < 0.5 && obj.presetCode === 'D16') return;
        if (Math.abs(seg.slopeDownDeg) < 0.5 && obj._uiTab === 'basic') return;
        added++;
        const isUp = seg.slopeDownDeg < 0;
        const mag = Math.round(Math.abs(seg.slopeDownDeg));
        box.appendChild(createTouchSlider({
          label: `Góc α${idx + 1} (${seg.name})`,
          min: 5, max: 50, step: 1,
          value: Math.max(5, mag),
          fmt: (v) => `${Math.round(v)}°`,
          onChange: (v) => {
            seg.slopeDownDeg = isUp ? -v : v;
            onParamEdit();
          }
        }));
      });
      return added > 0 ? box : null;
    }

    if (ctrlId === 'seg_mus') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      (obj.segs || []).forEach((seg, idx) => {
        box.appendChild(createTouchSlider({
          label: `Ma sát μ${idx + 1} (${seg.name})`,
          min: 0, max: 0.7, step: 0.05,
          value: Core.safeNum(seg.mu, 0.15),
          fmt: (v) => v <= 0 ? '0 (Nhẵn)' : v.toFixed(2),
          onChange: (v) => { seg.mu = v; onParamEdit(); }
        }));
      });
      return box;
    }

    if (ctrlId === 'seg_lengths') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      (obj.segs || []).forEach((seg, idx) => {
        box.appendChild(createTouchSlider({
          label: `Chiều dài L${idx + 1} (${seg.name})`,
          min: 2.0, max: 10.0, step: 0.5,
          value: Core.safeNum(seg.len, 5),
          fmt: (v) => `${v.toFixed(1)} m`,
          onChange: (v) => { seg.len = v; onParamEdit(); }
        }));
      });
      return box;
    }

    if (ctrlId === 'v0') {
      return createTouchSlider({
        label: 'Vận tốc đầu v₀',
        min: 0, max: 14, step: 0.5,
        value: Core.safeNum(obj.v0, 0),
        fmt: (v) => `${v.toFixed(1)} m/s`,
        onChange: (v) => { obj.v0 = v; onParamEdit(); }
      });
    }

    if (ctrlId === 'force_ext') {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
      box.appendChild(createTouchSlider({
        label: 'Lực đẩy/kéo phụ F',
        min: 0, max: 30, step: 0.5,
        value: Core.safeNum(obj.Fext, 0),
        fmt: (v) => v <= 0 ? 'Tắt (0 N)' : `${v.toFixed(1)} N`,
        onChange: (v) => { obj.Fext = v; onParamEdit(); }
      }));
      if (obj.Fext > 0) {
        const r = document.createElement('div');
        r.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
        r.appendChild(createBtn('Chỉ Đoạn 1', obj.forceScope !== 'all' ? '#0F766E' : '#334155', () => {
          obj.forceScope = 'seg0'; onParamEdit(); helpers.rerenderPanel();
        }, { minHeight: 26, fontSize: 10.5 }));
        r.appendChild(createBtn('Cả tuyến đường', obj.forceScope === 'all' ? '#0F766E' : '#334155', () => {
          obj.forceScope = 'all'; onParamEdit(); helpers.rerenderPanel();
        }, { minHeight: 26, fontSize: 10.5 }));
        box.appendChild(r);
      }
      return box;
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

    if (ctrlId === 'toggles_main') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      grid.appendChild(createBtn(obj.showForces !== false ? '📐 Lực: Bật' : '📐 Lực: Tắt', obj.showForces !== false ? '#0284C7' : '#334155', () => {
        obj.showForces = obj.showForces === false; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.showDecomp ? '✂ Chiếu P: Bật' : '✂ Chiếu P: Tắt', obj.showDecomp ? '#0F766E' : '#334155', () => {
        obj.showDecomp = !obj.showDecomp; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.hideResults ? '🙈 Đang ẩn KQ' : '👁 Hiện KQ', obj.hideResults ? '#D97706' : '#059669', () => {
        obj.hideResults = !obj.hideResults; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.showGraph ? '📈 Đồ thị: Bật' : '📈 Đồ thị: Tắt', obj.showGraph ? '#7C3AED' : '#334155', () => {
        obj.showGraph = !obj.showGraph; helpers.redraw(); helpers.rerenderPanel();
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
      grid.appendChild(createBtn(obj.showEquations !== false ? '📝 Bảng GĐ: Bật' : '📝 Bảng GĐ: Tắt', obj.showEquations !== false ? '#0F766E' : '#334155', () => {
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
    id: 's03_multi_surface',
    shapeId: 'vl10_dyn_s03_multi_surface',
    title: '⚡ ĐL II: Nhiều mặt phẳng',
    presets: PRESETS,
    controlSchema,
    getTrackMeta,
    locateOnTrack,
    createDefaultState,
    applyPreset,
    evaluateOnSegment,
    evaluatePhysics,
    reset,
    onPlayStart,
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
