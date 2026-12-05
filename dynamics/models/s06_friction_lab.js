/**
 * NKPdf Dynamics Lab — Model S06: Bài 18 — Lực Ma Sát (Nghỉ · Trượt · Lăn)
 * Thiết kế chuyên biệt cho giảng dạy trực quan Vật lí 10:
 *  - MS1 (Nghỉ -> Trượt MP ngang):
 *      + F = 0  => Không có ma sát nghỉ (F_msn = 0)
 *      + 0 < F <= F_msn,max => Vật chưa trượt, F_msn = F (tăng F thì F_msn tăng theo)
 *      + F > F_msn,max => Vượt ngưỡng, chuyển sang ma sát trượt (F_mst = mu_t * N < F_msn,max)
 *      + Kèm đồ thị trực tiếp F_ms(F) và chế độ Tự động tăng dần lực F
 *  - MS2 (Ma sát trên MP nghiêng):
 *      + Điều chỉnh góc nghiêng alpha: đứng yên (F_msn = P sin alpha) -> trượt (F_mst = mu_t P cos alpha)
 *  - MS3 (Ma sát trượt vs Ma sát lăn — Đặt cây gỗ tròn dưới vật):
 *      + Song song 2 làn: Làn trên kéo trượt trực tiếp (khó khăn) vs Làn dưới đặt các cây gỗ tròn quay đều (nhẹ nhàng)
 *  - Ý tưởng sư phạm bổ sung: Kính lúp vi mô soi mấu lồi lõm tiếp xúc bề mặt & Chọn nhanh 3 cặp bề mặt!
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
    root.NKDynamicsModels.s06_friction_lab = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Renderer) {
  'use strict';

  const TRACK_LEN_M = 10.0;

  const MATERIALS = {
    wood: { id: 'wood', label: '🪵 Gỗ – Gỗ', muStatic: 0.40, muKinetic: 0.25, muRoll: 0.03, color: '#D97706' },
    rubber: { id: 'rubber', label: '🛞 Cao su – Bê tông', muStatic: 0.80, muKinetic: 0.60, muRoll: 0.04, color: '#64748B' },
    ice: { id: 'ice', label: '🧊 Thép – Băng', muStatic: 0.08, muKinetic: 0.03, muRoll: 0.01, color: '#38BDF8' }
  };

  const PRESETS = {
    MS1: {
      code: 'MS1',
      label: 'MS1 Nghỉ→Trượt',
      title: 'MS1: Ma sát nghỉ → Ma sát trượt (MP ngang)',
      params: {
        mode: 'horiz', m: 2.0, F: 0.0, muStatic: 0.40, muKinetic: 0.25, muRoll: 0.03,
        alphaDeg: 20, material: 'wood', autoRamp: false, rampRate: 1.8,
        useRollers: false, showMicro: true, showGraph: false, showForces: true, showDecomp: false
      }
    },
    MS2: {
      code: 'MS2',
      label: 'MS2 MP nghiêng',
      title: 'MS2: Ma sát nghỉ & trượt trên mặt phẳng nghiêng',
      params: {
        mode: 'incline', m: 2.0, F: 0.0, muStatic: 0.40, muKinetic: 0.25, muRoll: 0.03,
        alphaDeg: 18, material: 'wood', autoRamp: false, rampRate: 1.8,
        useRollers: false, showMicro: true, showGraph: false, showForces: true, showDecomp: true
      }
    },
    MS3: {
      code: 'MS3',
      label: 'MS3 Trượt vs Lăn',
      title: 'MS3: So sánh Ma sát trượt & Ma sát lăn (Cây gỗ tròn)',
      params: {
        mode: 'compare_roll', m: 2.0, F: 6.0, muStatic: 0.40, muKinetic: 0.35, muRoll: 0.03,
        alphaDeg: 0, material: 'wood', autoRamp: false, rampRate: 1.8,
        useRollers: true, showMicro: true, showGraph: false, showForces: true, showDecomp: false
      }
    }
  };

  const controlSchema = [
    { id: 'presets', label: 'Chế độ bài giảng (MS1–MS3)', type: 'custom', defaultBasic: true },
    { id: 'F', label: 'Lực kéo F (N)', type: 'slider', min: 0, max: 24, step: 0.5, unit: 'N', defaultBasic: true },
    { id: 'alphaDeg', label: 'Góc nghiêng α (°)', type: 'slider', min: 0, max: 45, step: 1, unit: '°', defaultBasic: true },
    { id: 'muStatic', label: 'Hệ số ma sát nghỉ μₙ', type: 'slider', min: 0.05, max: 0.90, step: 0.05, unit: '', defaultBasic: true },
    { id: 'muKinetic', label: 'Hệ số ma sát trượt μₜ', type: 'slider', min: 0.02, max: 0.80, step: 0.05, unit: '', defaultBasic: false },
    { id: 'muRoll', label: 'Hệ số ma sát lăn μₗ', type: 'slider', min: 0.01, max: 0.15, step: 0.01, unit: '', defaultBasic: false },
    { id: 'm', label: 'Khối lượng vật m', type: 'slider', min: 0.5, max: 5.0, step: 0.5, unit: 'kg', defaultBasic: false },
    { id: 'actions', label: 'Công cụ giảng dạy', type: 'custom', defaultBasic: true },
    { id: 'materials', label: 'Chất liệu tiếp xúc', type: 'custom', defaultBasic: true }
  ];

  function createDefaultState(cx, cy, style) {
    const p = PRESETS.MS1.params;
    return {
      type: 'hcn',
      isDynamicsLab: true,
      simId: 's06_friction_lab',
      shapeId: 'vl10_dyn_friction',
      presetCode: 'MS1',
      mode: p.mode,
      x: cx !== undefined ? cx - 295 : 80,
      y: cy !== undefined ? cy - 180 : 120,
      w: 590,
      h: 370,
      m: p.m,
      g: 10.0,
      F: p.F,
      muStatic: p.muStatic,
      muKinetic: p.muKinetic,
      muRoll: p.muRoll,
      alphaDeg: p.alphaDeg,
      material: p.material,
      autoRamp: p.autoRamp,
      rampRate: p.rampRate,
      useRollers: p.useRollers,
      showMicro: p.showMicro,
      showGraph: p.showGraph,
      showForces: p.showForces,
      showDecomp: p.showDecomp,
      darkCard: false,
      hideResults: false,
      simSpeed: 0.5,
      isRunning: false,
      t: 0,
      // Làn 1 (hoặc làn chính)
      sPos: 1.0,
      v: 0,
      // Làn 2 (làn con lăn gỗ tròn trong MS3)
      sRoll: 1.0,
      vRoll: 0,
      rollerAngle: 0,
      labelOffsets: {},
      _labelAnchors: {},
      style: style || {}
    };
  }

  function applyPreset(obj, code) {
    const pre = PRESETS[code] || PRESETS.MS1;
    obj.presetCode = pre.code;
    Object.assign(obj, JSON.parse(JSON.stringify(pre.params)));
    reset(obj);
  }

  function reset(obj) {
    obj.isRunning = false;
    obj.t = 0;
    obj.sPos = 1.0;
    obj.v = 0;
    obj.sRoll = 1.0;
    obj.vRoll = 0;
    obj.rollerAngle = 0;
    if (obj.autoRamp) obj.F = 0;
  }

  function onPlayStart(obj) {
    if (obj.mode === 'horiz' && obj.autoRamp && obj.F >= 20) {
      obj.F = 0;
      obj.sPos = 1.0;
      obj.v = 0;
      obj.t = 0;
    }
  }

  function evaluateHoriz(obj) {
    const P = obj.m * obj.g;
    const N = P;
    const F = Math.max(0, obj.F || 0);
    const fMax = obj.muStatic * N;
    const fKin = obj.muKinetic * N;
    const isMoving = Math.abs(obj.v) > 1e-3;
    let stateName, fMs, a;

    if (isMoving || F > fMax + 1e-6) {
      // Đang trượt -> Ma sát trượt
      fMs = fKin;
      a = (F - fMs) / obj.m;
      if (!isMoving && a <= 0) {
        a = 0;
      }
      stateName = 'MA SÁT TRƯỢT';
    } else if (F <= 1e-6) {
      fMs = 0;
      a = 0;
      stateName = 'CHƯA CÓ LỰC KÉO (F = 0)';
    } else {
      fMs = F;
      a = 0;
      stateName = 'MA SÁT NGHỈ (Chưa trượt)';
    }
    return { P, N, F, fMax, fKin, fMs, a, stateName };
  }

  function evaluateIncline(obj) {
    const rad = (obj.alphaDeg || 0) * Math.PI / 180;
    const P = obj.m * obj.g;
    const Px = P * Math.sin(rad);
    const N = P * Math.cos(rad);
    const fMax = obj.muStatic * N;
    const fKin = obj.muKinetic * N;
    const isMoving = Math.abs(obj.v) > 1e-3;
    let fMs, a, stateName;

    if (isMoving || Px > fMax + 1e-6) {
      fMs = fKin;
      a = Math.max(0, (Px - fMs) / obj.m);
      stateName = 'TRƯỢT XUỐNG DỐC (Ma sát trượt)';
    } else if (Px <= 1e-6) {
      fMs = 0;
      a = 0;
      stateName = 'MẶT PHẲNG NGANG (α = 0° ⇒ Fₘₛₙ = 0)';
    } else {
      fMs = Px;
      a = 0;
      stateName = 'ĐỨNG YÊN TRÊN DỐC (Ma sát nghỉ)';
    }
    return { rad, P, Px, N, fMax, fKin, fMs, a, stateName };
  }

  function evaluateCompare(obj) {
    const P = obj.m * obj.g;
    const N = P;
    const F = Math.max(0, obj.F || 0);
    const fMax = obj.muStatic * N;
    const fKin = obj.muKinetic * N;
    const fRollMax = obj.muRoll * N;

    // Làn 1: Trượt trực tiếp (hoặc theo nút useRollers)
    const movingSlide = Math.abs(obj.v) > 1e-3;
    let fSlide, aSlide;
    if (movingSlide || F > fMax + 1e-6) {
      fSlide = fKin;
      aSlide = (F - fSlide) / obj.m;
    } else {
      fSlide = F;
      aSlide = 0;
    }

    // Làn 2: Con lăn gỗ tròn (Ma sát lăn cực nhỏ)
    const movingRoll = Math.abs(obj.vRoll) > 1e-3;
    let fRoll, aRoll;
    if (movingRoll || F > fRollMax + 1e-6) {
      fRoll = fRollMax;
      aRoll = (F - fRoll) / obj.m;
    } else {
      fRoll = F;
      aRoll = 0;
    }

    return { P, N, F, fMax, fKin, fSlide, aSlide, fRoll, aRoll, movingSlide, movingRoll };
  }

  function step(obj, dt) {
    if (!obj.isRunning) return false;
    const effDt = Math.min(0.04, dt) * (obj.simSpeed || 0.5);
    obj.t += effDt;

    if (obj.mode === 'horiz') {
      if (obj.autoRamp) {
        obj.F = Math.min(20.0, +(obj.F + (obj.rampRate || 1.8) * effDt).toFixed(2));
      }
      const ev = evaluateHoriz(obj);
      const nextV = obj.v + ev.a * effDt;
      if (nextV <= 0 && ev.F <= ev.fMax) {
        obj.v = 0;
      } else {
        obj.v = Math.max(0, nextV);
        obj.sPos += obj.v * effDt;
      }
      if (obj.sPos >= TRACK_LEN_M - 0.8) {
        obj.sPos = TRACK_LEN_M - 0.8;
        obj.isRunning = false;
      }
    } else if (obj.mode === 'incline') {
      const ev = evaluateIncline(obj);
      obj.v = Math.max(0, obj.v + ev.a * effDt);
      obj.sPos += obj.v * effDt;
      if (obj.sPos >= 7.5) {
        obj.sPos = 7.5;
        obj.isRunning = false;
      }
    } else if (obj.mode === 'compare_roll') {
      const ev = evaluateCompare(obj);
      obj.v = Math.max(0, obj.v + ev.aSlide * effDt);
      obj.sPos += obj.v * effDt;
      obj.vRoll = Math.max(0, obj.vRoll + ev.aRoll * effDt);
      const dsRoll = obj.vRoll * effDt;
      obj.sRoll += dsRoll;
      obj.rollerAngle += dsRoll * 5.2;
      if (obj.sPos >= TRACK_LEN_M - 0.8) obj.sPos = TRACK_LEN_M - 0.8;
      if (obj.sRoll >= TRACK_LEN_M - 0.8) {
        obj.sRoll = TRACK_LEN_M - 0.8;
        obj.isRunning = false;
      }
    }
    return true;
  }

  function drawMicroZoom(ctx, x, y, r, modeKind, sc, surf) {
    // Kính lúp soi vết lồi lõm tiếp xúc bề mặt
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = surf.cardBg;
    ctx.fill();
    ctx.clip();

    const midY = y + 2 * sc;
    // Bề mặt dưới (răng cưa lồi lõm)
    ctx.beginPath();
    ctx.moveTo(x - r, y + r);
    for (let xx = x - r; xx <= x + r; xx += 6 * sc) {
      const tooth = ((Math.round(xx / (6 * sc)) % 2) === 0 ? -4 : 3) * sc;
      ctx.lineTo(xx, midY + 4 * sc + tooth);
    }
    ctx.lineTo(x + r, y + r);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.4 * sc;
    ctx.stroke();

    if (modeKind === 'roll') {
      // Con lăn tròn nằm giữa hai bề mặt -> không cài răng!
      ctx.beginPath();
      ctx.arc(x, midY - 6 * sc, 9 * sc, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.stroke();
      // Đáy vật trên con lăn
      ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.fillRect(x - r, y - r, r * 2, r - 13 * sc);
    } else {
      // Đáy vật trên (mấu lồi lõm cài vào bề mặt dưới)
      const shift = modeKind === 'slide' ? 2.5 * sc : 0;
      const lift = modeKind === 'slide' ? -3.5 * sc : 0;
      ctx.beginPath();
      ctx.moveTo(x - r, y - r);
      for (let xx = x - r; xx <= x + r; xx += 6 * sc) {
        const tooth = ((Math.round(xx / (6 * sc)) % 2) === 0 ? 4 : -3) * sc;
        ctx.lineTo(xx + shift, midY + lift + tooth);
      }
      ctx.lineTo(x + r, y - r);
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.4 * sc;
      ctx.stroke();
    }
    ctx.restore();

    // Viền kính lúp + nhãn
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.0 * sc;
    ctx.stroke();
    ctx.font = `700 ${Math.round(8.8 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE68A';
    const cap = modeKind === 'roll' ? '🔍 Con lăn (Lăn êm)' : (modeKind === 'slide' ? '🔍 Trượt (Va chạm mấu)' : '🔍 Nghỉ (Mấu cài nhau)');
    ctx.fillText(cap, x, y + r + 11 * sc);
    ctx.restore();
  }

  function drawFrictionGraph(ctx, box, ev, sc, surf) {
    Renderer.drawRoundedRect(ctx, box.x, box.y, box.w, box.h, 8 * sc);
    ctx.fillStyle = surf.cardBg;
    ctx.fill();
    ctx.strokeStyle = surf.cardBorder;
    ctx.lineWidth = 1.1 * sc;
    ctx.stroke();

    const ox = box.x + 30 * sc;
    const oy = box.y + box.h - 22 * sc;
    const gw = box.w - 42 * sc;
    const gh = box.h - 40 * sc;
    const fMaxScale = 20;
    const yMaxScale = Math.max(12, Math.ceil(ev.fMax * 1.35));

    ctx.save();
    ctx.font = `700 ${Math.round(9.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('Đồ thị Fₘₛ theo lực kéo F', box.x + 8 * sc, box.y + 13 * sc);

    // Axes
    ctx.strokeStyle = surf.subText;
    ctx.lineWidth = 1.2 * sc;
    ctx.beginPath();
    ctx.moveTo(ox, oy - gh); ctx.lineTo(ox, oy); ctx.lineTo(ox + gw, oy);
    ctx.stroke();

    const toPxX = (fVal) => ox + (Math.min(fMaxScale, Math.max(0, fVal)) / fMaxScale) * gw;
    const toPxY = (yVal) => oy - (Math.min(yMaxScale, Math.max(0, yVal)) / yMaxScale) * gh;

    // Curve: 0 -> fMax (45 deg), drop to fKin -> 20N
    const pxBreakX = toPxX(ev.fMax);
    const pxBreakY = toPxY(ev.fMax);
    const pxKinY = toPxY(ev.fKin);

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.0 * sc;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(pxBreakX, pxBreakY);
    ctx.stroke();

    // Dashed drop + kinetic line
    ctx.setLineDash([3 * sc, 2 * sc]);
    ctx.beginPath();
    ctx.moveTo(pxBreakX, pxBreakY);
    ctx.lineTo(pxBreakX, pxKinY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.0 * sc;
    ctx.beginPath();
    ctx.moveTo(pxBreakX, pxKinY);
    ctx.lineTo(toPxX(fMaxScale), pxKinY);
    ctx.stroke();

    // Live point
    const curX = toPxX(ev.F);
    const curY = toPxY(ev.fMs);
    ctx.beginPath();
    ctx.arc(curX, curY, 4.5 * sc, 0, Math.PI * 2);
    ctx.fillStyle = '#22C55E';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5 * sc;
    ctx.stroke();

    ctx.font = `600 ${Math.round(8.5 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = surf.subText;
    ctx.fillText('F (N)', ox + gw - 22 * sc, oy + 12 * sc);
    ctx.fillText('Fₘₛ', box.x + 6 * sc, oy - gh + 4 * sc);
    ctx.restore();
  }

  function draw(ctx, obj) {
    const x0 = obj.x, y0 = obj.y, w = Math.max(360, obj.w || 590), h = Math.max(250, obj.h || 370);
    const sc = Math.min(w / 590, h / 370);
    const surf = Renderer.getSurfaceColors(obj, ctx.strokeStyle);
    const forceScale = 5.2 * sc;

    // 1. HUD Card tóm tắt trạng thái
    if (obj.mode === 'horiz') {
      const ev = evaluateHoriz(obj);
      const hudLines = [
        { text: ev.stateName, color: ev.stateName.includes('TRƯỢT') ? '#EF4444' : (ev.fMs > 0 ? '#F59E0B' : '#22C55E'), bold: true },
        { text: `F = ${Core.fmt(ev.F, 1)} N  ·  Fₘₛₙ,max = μₙN = ${Core.fmt(ev.fMax, 2)} N  ·  Fₘₛₜ = ${Core.fmt(ev.fKin, 2)} N`, color: surf.text },
        { text: `Fₘₛ hiện tại = ${Core.fmt(ev.fMs, 2)} N  ·  a = ${Core.fmt(ev.a, 2)} m/s²  ·  v = ${Core.fmt(obj.v, 2)} m/s`, color: '#38BDF8', bold: true }
      ];
      Renderer.drawHudCard(ctx, { x: x0 + 12 * sc, y: y0 + 10 * sc, w: obj.showGraph ? 340 * sc : (w - 24 * sc) }, hudLines, sc, '🧱 MS1: Ma sát nghỉ → Ma sát trượt', '#F59E0B', { darkCard: obj.darkCard });

      if (obj.showGraph) {
        drawFrictionGraph(ctx, { x: x0 + w - 225 * sc, y: y0 + 10 * sc, w: 213 * sc, h: 122 * sc }, ev, sc, surf);
      }

      // Mặt sàn ngang
      const trackX1 = x0 + 26 * sc, trackX2 = x0 + w - 26 * sc;
      const trackY = y0 + h - 58 * sc;
      ctx.save();
      ctx.strokeStyle = surf.track;
      ctx.lineWidth = 2.4 * sc;
      ctx.beginPath(); ctx.moveTo(trackX1, trackY); ctx.lineTo(trackX2, trackY); ctx.stroke();
      for (let xx = trackX1; xx < trackX2; xx += 14 * sc) {
        ctx.beginPath(); ctx.moveTo(xx, trackY); ctx.lineTo(xx - 6 * sc, trackY + 7 * sc); ctx.stroke();
      }
      ctx.restore();

      const pxPerM = (trackX2 - trackX1) / TRACK_LEN_M;
      const bx = trackX1 + obj.sPos * pxPerM;
      const bw = 54 * sc, bh = 32 * sc;
      const by = trackY - bh;

      // Vật
      Renderer.drawRoundedRect(ctx, bx - bw * 0.5, by, bw, bh, 5 * sc);
      ctx.fillStyle = '#2563EB';
      ctx.fill();
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 1.6 * sc;
      ctx.stroke();

      const cx = bx, cy = by + bh * 0.5;
      if (obj.showForces !== false) {
        Renderer.drawLabeledArrow(ctx, cx, cy, cx, cy + ev.P * 2.2 * sc, { sc, color: '#EF4444', label: 'P', halo: surf.halo, obj });
        Renderer.drawLabeledArrow(ctx, cx, cy, cx, cy - ev.N * 2.2 * sc, { sc, color: '#38BDF8', label: 'N', halo: surf.halo, obj });
        if (ev.F > 0.05) {
          Renderer.drawLabeledArrow(ctx, cx, cy, cx + ev.F * forceScale, cy, { sc, color: '#22C55E', label: `F=${Core.fmt(ev.F, 1)}N`, halo: surf.halo, obj, labelKey: 'F_pull' });
        }
        if (ev.fMs > 0.05) {
          const fLbl = ev.stateName.includes('TRƯỢT') ? `Fₘₛₜ=${Core.fmt(ev.fMs, 1)}N` : `Fₘₛₙ=${Core.fmt(ev.fMs, 1)}N`;
          Renderer.drawLabeledArrow(ctx, cx, trackY - 3 * sc, cx - ev.fMs * forceScale, trackY - 3 * sc, { sc, color: '#F59E0B', label: fLbl, halo: surf.halo, obj, labelKey: 'F_ms' });
        }
      }

      if (obj.showMicro) {
        const mKind = ev.stateName.includes('TRƯỢT') ? 'slide' : 'static';
        drawMicroZoom(ctx, x0 + w - 70 * sc, y0 + h - 102 * sc, 34 * sc, mKind, sc, surf);
      }
    } else if (obj.mode === 'incline') {
      const ev = evaluateIncline(obj);
      const hudLines = [
        { text: ev.stateName, color: ev.a > 0 ? '#EF4444' : '#22C55E', bold: true },
        { text: `α = ${Math.round(obj.alphaDeg)}°  ·  Pₓ = Psinα = ${Core.fmt(ev.Px, 2)} N  ·  Fₘₛₙ,max = ${Core.fmt(ev.fMax, 2)} N`, color: surf.text },
        { text: `Fₘₛ = ${Core.fmt(ev.fMs, 2)} N  ·  a = ${Core.fmt(ev.a, 2)} m/s²  ·  v = ${Core.fmt(obj.v, 2)} m/s`, color: '#38BDF8', bold: true }
      ];
      Renderer.drawHudCard(ctx, { x: x0 + 12 * sc, y: y0 + 10 * sc, w: w - 24 * sc }, hudLines, sc, '⛰️ MS2: Ma sát trên Mặt phẳng nghiêng', '#F59E0B', { darkCard: obj.darkCard });

      const xFoot = x0 + w - 95 * sc;
      const yBase = y0 + h - 38 * sc;
      const slopeLenPx = 340 * sc;
      const ux = -Math.cos(ev.rad), uy = -Math.sin(ev.rad); // Hướng lên dốc
      const xTop = xFoot + ux * slopeLenPx;
      const yTop = yBase + uy * slopeLenPx;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(xFoot, yBase); ctx.lineTo(xTop, yTop); ctx.lineTo(xTop, yBase); ctx.closePath();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fill();
      ctx.strokeStyle = surf.track;
      ctx.lineWidth = 2.4 * sc;
      ctx.beginPath(); ctx.moveTo(xTop, yTop); ctx.lineTo(xFoot, yBase); ctx.lineTo(xFoot + 36 * sc, yBase); ctx.stroke();
      ctx.font = `700 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#FBBF24';
      ctx.fillText(`α=${Math.round(obj.alphaDeg)}°`, xFoot - 48 * sc, yBase - 8 * sc);
      ctx.restore();

      const pxPerM = slopeLenPx / 8.5;
      const distFromTop = Math.min(7.5, obj.sPos) * pxPerM;
      const downUx = Math.cos(ev.rad), downUy = Math.sin(ev.rad);
      const nx = Math.sin(ev.rad), ny = -Math.cos(ev.rad);
      const bx = xTop + downUx * distFromTop + nx * 16 * sc;
      const by = yTop + downUy * distFromTop + ny * 16 * sc;

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(ev.rad);
      Renderer.drawRoundedRect(ctx, -22 * sc, -14 * sc, 44 * sc, 28 * sc, 4 * sc);
      ctx.fillStyle = '#2563EB'; ctx.fill();
      ctx.strokeStyle = '#93C5FD'; ctx.lineWidth = 1.5 * sc; ctx.stroke();
      ctx.restore();

      if (obj.showForces !== false) {
        const fSc = 2.8 * sc;
        Renderer.drawLabeledArrow(ctx, bx, by, bx, by + ev.P * fSc, { sc, color: '#EF4444', label: 'P', halo: surf.halo, obj });
        Renderer.drawLabeledArrow(ctx, bx, by, bx + nx * ev.N * fSc, by + ny * ev.N * fSc, { sc, color: '#38BDF8', label: 'N', halo: surf.halo, obj });
        if (ev.fMs > 0.05) {
          Renderer.drawLabeledArrow(ctx, bx, by, bx + ux * ev.fMs * fSc * 1.4, by + uy * ev.fMs * fSc * 1.4, { sc, color: '#F59E0B', label: ev.a > 0 ? 'Fₘₛₜ' : 'Fₘₛₙ', halo: surf.halo, obj, labelKey: 'F_ms' });
        }
        if (obj.showDecomp) {
          Renderer.drawLabeledArrow(ctx, bx, by, bx + downUx * ev.Px * fSc, by + downUy * ev.Px * fSc, { sc, color: '#F472B6', dashed: true, label: 'Pₓ', halo: surf.halo, obj });
        }
      }
    } else {
      // MS3: So sánh 2 làn: Ma sát trượt (trên) vs Ma sát lăn có cây gỗ tròn (dưới)
      const ev = evaluateCompare(obj);
      const hudLines = [
        { text: `Cùng lực kéo F = ${Core.fmt(ev.F, 1)} N`, color: '#38BDF8', bold: true },
        { text: `Làn trên (Trượt): Fₘₛₜ=${Core.fmt(ev.fSlide, 2)}N · a=${Core.fmt(ev.aSlide, 2)}m/s²  |  Làn dưới (Gỗ tròn lăn): Fₘₛₗ=${Core.fmt(ev.fRoll, 2)}N · a=${Core.fmt(ev.aRoll, 2)}m/s²`, color: surf.text }
      ];
      Renderer.drawHudCard(ctx, { x: x0 + 12 * sc, y: y0 + 10 * sc, w: w - 24 * sc }, hudLines, sc, '🪵 MS3: Kéo trượt vs Đặt cây gỗ tròn (Ma sát lăn)', '#22C55E', { darkCard: obj.darkCard });

      const trackX1 = x0 + 26 * sc, trackX2 = x0 + w - 26 * sc;
      const pxPerM = (trackX2 - trackX1) / TRACK_LEN_M;
      const ySlide = y0 + 188 * sc;
      const yRoll = y0 + 305 * sc;

      // Làn trên: Trượt trực tiếp
      ctx.save();
      ctx.strokeStyle = surf.track; ctx.lineWidth = 2.2 * sc;
      ctx.beginPath(); ctx.moveTo(trackX1, ySlide); ctx.lineTo(trackX2, ySlide); ctx.stroke();
      ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#F87171';
      ctx.fillText('Làn 1: Kéo trượt trực tiếp (Fₘₛ lớn)', trackX1, ySlide - 44 * sc);
      ctx.restore();

      const bx1 = trackX1 + obj.sPos * pxPerM;
      Renderer.drawRoundedRect(ctx, bx1 - 26 * sc, ySlide - 30 * sc, 52 * sc, 30 * sc, 4 * sc);
      ctx.fillStyle = '#2563EB'; ctx.fill();
      ctx.strokeStyle = '#93C5FD'; ctx.lineWidth = 1.5 * sc; ctx.stroke();
      if (ev.F > 0.05) {
        Renderer.drawLabeledArrow(ctx, bx1, ySlide - 15 * sc, bx1 + ev.F * 4.5 * sc, ySlide - 15 * sc, { sc, color: '#22C55E', label: 'F', halo: surf.halo, obj, labelKey: 'F1' });
        Renderer.drawLabeledArrow(ctx, bx1, ySlide - 3 * sc, bx1 - ev.fSlide * 4.5 * sc, ySlide - 3 * sc, { sc, color: '#EF4444', label: `Fₘₛ=${Core.fmt(ev.fSlide, 1)}N`, halo: surf.halo, obj, labelKey: 'Fms1' });
      }

      // Làn dưới: Đặt các cây gỗ tròn (Con lăn)
      ctx.save();
      ctx.strokeStyle = surf.track; ctx.lineWidth = 2.2 * sc;
      ctx.beginPath(); ctx.moveTo(trackX1, yRoll); ctx.lineTo(trackX2, yRoll); ctx.stroke();
      ctx.font = `700 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = '#4ADE80';
      ctx.fillText('Làn 2: Đặt các cây gỗ tròn dưới vật (Ma sát lăn cực nhỏ)', trackX1, yRoll - 52 * sc);
      ctx.restore();

      const bx2 = trackX1 + obj.sRoll * pxPerM;
      const logR = 6.5 * sc;
      const logY = yRoll - logR;
      // 4 cây gỗ tròn lăn dưới đáy vật
      for (let i = -1.5; i <= 1.5; i += 1) {
        const lx = bx2 + i * 15 * sc;
        ctx.save();
        ctx.beginPath();
        ctx.arc(lx, logY, logR, 0, Math.PI * 2);
        ctx.fillStyle = '#B45309';
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 1.3 * sc;
        ctx.stroke();
        // Vân quay tròn trên mặt cắt cây gỗ
        const ang = obj.rollerAngle;
        ctx.beginPath();
        ctx.moveTo(lx, logY);
        ctx.lineTo(lx + Math.cos(ang) * logR, logY + Math.sin(ang) * logR);
        ctx.strokeStyle = '#FEF3C7';
        ctx.stroke();
        ctx.restore();
      }
      // Vật nằm trên các cây gỗ tròn
      const by2 = yRoll - logR * 2 - 30 * sc;
      Renderer.drawRoundedRect(ctx, bx2 - 28 * sc, by2, 56 * sc, 30 * sc, 4 * sc);
      ctx.fillStyle = '#2563EB'; ctx.fill();
      ctx.strokeStyle = '#93C5FD'; ctx.lineWidth = 1.5 * sc; ctx.stroke();
      if (ev.F > 0.05) {
        Renderer.drawLabeledArrow(ctx, bx2, by2 + 15 * sc, bx2 + ev.F * 4.5 * sc, by2 + 15 * sc, { sc, color: '#22C55E', label: 'F', halo: surf.halo, obj, labelKey: 'F2' });
        Renderer.drawLabeledArrow(ctx, bx2, yRoll - 3 * sc, bx2 - Math.max(8, ev.fRoll * 4.5) * sc, yRoll - 3 * sc, { sc, color: '#F59E0B', label: `Fₘₛₗ=${Core.fmt(ev.fRoll, 2)}N`, halo: surf.halo, obj, labelKey: 'Fms2' });
      }

      if (obj.showMicro) {
        drawMicroZoom(ctx, x0 + w - 65 * sc, y0 + h - 55 * sc, 28 * sc, 'roll', sc, surf);
      }
    }
  }

  function hitTest(obj, px, py) {
    const w = Math.max(360, obj.w || 590), h = Math.max(250, obj.h || 370);
    if (px >= obj.x && px <= obj.x + w && py >= obj.y && py <= obj.y + h) return 0;
    return 1e9;
  }

  function renderControl(id, obj, helpers, uiKit) {
    const createBtn = (label, bg, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = `flex:1;min-height:30px;padding:4px 7px;border-radius:7px;border:1px solid rgba(255,255,255,0.20);background:${bg};color:#FFF;font-weight:700;font-size:11px;cursor:pointer;`;
      b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
      return b;
    };

    if (id === 'presets') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;';
      Object.values(PRESETS).forEach((pre) => {
        const active = obj.presetCode === pre.code;
        row.appendChild(createBtn(pre.label, active ? '#0284C7' : '#334155', () => {
          applyPreset(obj, pre.code);
          helpers.redraw();
          helpers.rerenderPanel();
        }));
      });
      return row;
    }

    if (id === 'actions') {
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      if (obj.mode === 'horiz') {
        grid.appendChild(createBtn(obj.autoRamp ? '📈 Tăng F tự động: Bật' : '📈 Tăng F tự động: Tắt', obj.autoRamp ? '#D97706' : '#334155', () => {
          obj.autoRamp = !obj.autoRamp;
          if (obj.autoRamp) { obj.F = 0; obj.sPos = 1.0; obj.v = 0; obj.isRunning = true; if (helpers.ensureLoop) helpers.ensureLoop(); }
          helpers.redraw(); helpers.rerenderPanel();
        }));
        grid.appendChild(createBtn(obj.showGraph ? '📊 Đồ thị Fₘₛ: Bật' : '📊 Đồ thị Fₘₛ: Tắt', obj.showGraph ? '#0F766E' : '#334155', () => {
          obj.showGraph = !obj.showGraph; helpers.redraw(); helpers.rerenderPanel();
        }));
      }
      grid.appendChild(createBtn(obj.showMicro ? '🔍 Kính lúp: Bật' : '🔍 Kính lúp: Tắt', obj.showMicro ? '#7C3AED' : '#334155', () => {
        obj.showMicro = !obj.showMicro; helpers.redraw(); helpers.rerenderPanel();
      }));
      grid.appendChild(createBtn(obj.showForces !== false ? '📐 Lực: Bật' : '📐 Lực: Tắt', obj.showForces !== false ? '#0284C7' : '#334155', () => {
        obj.showForces = !(obj.showForces !== false); helpers.redraw(); helpers.rerenderPanel();
      }));
      return grid;
    }

    if (id === 'F') {
      return uiKit.createTouchSlider({
        label: 'Lực kéo F (N)', min: 0, max: 24, step: 0.5, value: obj.F,
        fmt: (v) => `${Core.fmt(v, 1)} N`,
        onChange: (v) => { obj.F = v; obj.autoRamp = false; helpers.redraw(); }
      });
    }
    if (id === 'alphaDeg') {
      return uiKit.createTouchSlider({
        label: 'Góc nghiêng α (°)', min: 0, max: 45, step: 1, value: obj.alphaDeg,
        fmt: (v) => `${Math.round(v)}°`,
        onChange: (v) => { obj.alphaDeg = v; helpers.redraw(); }
      });
    }
    if (id === 'muStatic') {
      return uiKit.createTouchSlider({
        label: 'Hệ số ma sát nghỉ μₙ', min: 0.05, max: 0.90, step: 0.05, value: obj.muStatic,
        fmt: (v) => Core.fmt(v, 2),
        onChange: (v) => { obj.muStatic = v; helpers.redraw(); }
      });
    }
    if (id === 'muKinetic') {
      return uiKit.createTouchSlider({
        label: 'Hệ số ma sát trượt μₜ', min: 0.02, max: 0.80, step: 0.05, value: obj.muKinetic,
        fmt: (v) => Core.fmt(v, 2),
        onChange: (v) => { obj.muKinetic = v; helpers.redraw(); }
      });
    }
    if (id === 'muRoll') {
      return uiKit.createTouchSlider({
        label: 'Hệ số ma sát lăn μₗ', min: 0.01, max: 0.15, step: 0.01, value: obj.muRoll,
        fmt: (v) => Core.fmt(v, 2),
        onChange: (v) => { obj.muRoll = v; helpers.redraw(); }
      });
    }
    if (id === 'm') {
      return uiKit.createTouchSlider({
        label: 'Khối lượng m (kg)', min: 0.5, max: 5.0, step: 0.5, value: obj.m,
        fmt: (v) => `${Core.fmt(v, 1)} kg`,
        onChange: (v) => { obj.m = v; helpers.redraw(); }
      });
    }

    if (id === 'materials') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;';
      Object.values(MATERIALS).forEach((mat) => {
        const active = obj.material === mat.id;
        row.appendChild(createBtn(mat.label, active ? '#0F766E' : '#334155', () => {
          obj.material = mat.id;
          obj.muStatic = mat.muStatic;
          obj.muKinetic = mat.muKinetic;
          obj.muRoll = mat.muRoll;
          helpers.redraw(); helpers.rerenderPanel();
        }));
      });
      return row;
    }
    return null;
  }

  return {
    id: 's06_friction_lab',
    shapeId: 'vl10_dyn_friction',
    title: '🧱 Bài 18: Lực ma sát (Nghỉ·Trượt·Lăn)',
    presets: PRESETS,
    controlSchema,
    createDefaultState,
    applyPreset,
    reset,
    onPlayStart,
    step,
    draw,
    hitTest,
    renderControl
  };
});
