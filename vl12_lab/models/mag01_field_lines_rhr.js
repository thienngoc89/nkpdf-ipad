/**
 * MAG01 — Từ trường, Đường sức từ & Quy tắc nắm tay phải (VL12 Bài 14)
 * 4 Magnetic Field Sources: Thanh nam châm, Dây dẫn thẳng dài, Khung dây tròn, Ống dây hình trụ (Solenoid).
 * Toggle current direction (⊗/⊙), drag compass probe anywhere to see needle align tangent to B, live B magnitude!
 */
(function (root, factory) {
  const model = factory(
    (root && root.NKVL12Core) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKVL12MagSolver) || (typeof require === 'function' ? require('../magnetism_solver.js') : null),
    (root && root.NKVL12Renderer) || (typeof require === 'function' ? require('../renderer.js') : null),
    (root && root.NKVL12Serialization) || (typeof require === 'function' ? require('../serialization.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (root) { root.NKVL12Models = root.NKVL12Models || {}; root.NKVL12Models[model.id] = model; root.NKVL12Models[model.shapeId] = model; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Mag, Rend, Ser) {
  'use strict';

  const ID = 'mag01_field_lines_rhr';
  const SHAPE_ID = 'vl12_mag_01_field_lines_rhr';

  function validateParams(raw) {
    const p = {
      sourceType: 'wire', currentA: 5.0, flipDir: false, turnsN: 20, geomCm: 5.0,
      probeXFrac: 0.66, probeYFrac: 0.42, showRHR: true, ...(raw || {})
    };
    if (!['magnet', 'wire', 'loop', 'solenoid'].includes(p.sourceType)) p.sourceType = 'wire';
    p.currentA = Core.clamp(p.currentA, 0.5, 20);
    p.flipDir = Boolean(p.flipDir);
    p.turnsN = Math.round(Core.clamp(p.turnsN, 1, 200));
    p.geomCm = Core.clamp(p.geomCm, 2, 30);
    p.probeXFrac = Core.clamp(p.probeXFrac, 0.12, 0.88);
    p.probeYFrac = Core.clamp(p.probeYFrac, 0.16, 0.84);
    p.showRHR = p.showRHR !== false;
    return p;
  }

  function createDefaultState(cx, cy) {
    const w = 720, h = 440;
    return {
      type: 'vl12_lab', isVL12Lab: true, modelKey: ID, shapeId: SHAPE_ID, schemaVersion: 1,
      x: (cx || 400) - w * 0.5, y: (cy || 260) - h * 0.5, w, h, minW: 520, minH: 340,
      angle: 0, allowRotate: false, teachMode: 'explain', colorScheme: 'auto',
      isRunning: false, loopTime: true, time: 0, tMax: 6, playSpeed: 0.5,
      layers: Ser ? Ser.defaultLayersForMode('explain') : {},
      params: validateParams({})
    };
  }

  function reset(obj) { Core.syncParamsInPlace(obj, validateParams, { sourceType: obj.params ? obj.params.sourceType : 'wire' }, true); Core.resetTime(obj); }
  function step(obj, dt) { return Core.stepTime(obj, dt); }

  function getStageBox(obj) {
    const w = obj.w || 720, h = obj.h || 440;
    const sc = Math.min(w / 720, h / 440);
    return { sc, x: 18 * sc, y: 46 * sc, w: w - 36 * sc, h: h - 134 * sc };
  }

  function getInteractiveHandles(obj) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const st = getStageBox(obj);
    return [{ id: 'compass', x: st.x + p.probeXFrac * st.w, y: st.y + p.probeYFrac * st.h, r: 16 * st.sc }];
  }

  function onHandleDrag(obj, hid, lx, ly) {
    if (hid !== 'compass') return false;
    const st = getStageBox(obj);
    obj.params.probeXFrac = Number(Core.clamp((lx - st.x) / st.w, 0.12, 0.88).toFixed(3));
    obj.params.probeYFrac = Number(Core.clamp((ly - st.y) / st.h, 0.16, 0.84).toFixed(3));
    return true;
  }

  /** Compute local B-field tangent angle at probe (px, py) relative to stage center (cx, cy) */
  function fieldAngleAt(p, px, py, cx, cy, sc) {
    const sgn = p.flipDir ? -1 : 1;
    if (p.sourceType === 'wire') {
      // Straight wire perpendicular to page: I out (⊙, flipDir=false) => B CCW; I into (⊗, flipDir=true) => B CW
      const dx = px - cx, dy = py - cy;
      return Math.atan2(dy, dx) + (p.flipDir ? Math.PI * 0.5 : -Math.PI * 0.5);
    }
    // Dipole approximation for bar magnet / loop / solenoid oriented horizontally
    const dHalf = (p.sourceType === 'solenoid' ? 88 : 54) * sc;
    // Left pole = N if !flipDir (so field leaves left N -> loops outside to right S; inside S->N = right->left... wait!)
    // Let's put N on RIGHT when !flipDir so external lines leave RIGHT (+x) and enter LEFT (-x), inside points LEFT->RIGHT (+x)!
    const nx = cx + sgn * dHalf, sx = cx - sgn * dHalf;
    const d1x = px - nx, d1y = py - cy, r1 = Math.max(18 * sc, Math.hypot(d1x, d1y));
    const d2x = px - sx, d2y = py - cy, r2 = Math.max(18 * sc, Math.hypot(d2x, d2y));
    // Inside solenoid box: uniform along +sgn x
    if (p.sourceType === 'solenoid' && Math.abs(px - cx) < dHalf && Math.abs(py - cy) < 34 * sc) {
      return sgn > 0 ? 0 : Math.PI;
    }
    const bx = d1x / Math.pow(r1, 3) - d2x / Math.pow(r2, 3);
    const by = d1y / Math.pow(r1, 3) - d2y / Math.pow(r2, 3);
    return Math.atan2(by, bx);
  }

  function drawMiniArrowOnPath(ctx, x, y, ang, color, sc) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(6 * sc, 0); ctx.lineTo(-4 * sc, -3.8 * sc); ctx.lineTo(-4 * sc, 3.8 * sc); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function draw(ctx, obj, th) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const w = obj.w || 720, h = obj.h || 440;
    const st = getStageBox(obj); const sc = st.sc;
    const cx = st.x + st.w * 0.5, cy = st.y + st.h * 0.5;
    const layers = obj.layers || {};
    const sgn = p.flipDir ? -1 : 1;

    const srcLabels = {
      magnet: 'Thanh nam châm thẳng',
      wire: 'Dòng điện thẳng dài',
      loop: 'Dòng điện tròn',
      solenoid: 'Ống dây hình trụ (Solenoid)'
    };
    Rend.drawFrame(ctx, w, h, `🧭 MAG01 — Từ trường & Đường sức từ: ${srcLabels[p.sourceType]} (Bài 14)`, th, sc, p.flipDir ? 'Đổi chiều' : 'Chiều chuẩn');

    ctx.save();
    Rend.roundRectPath(ctx, st.x, st.y, st.w, st.h, 8 * sc);
    ctx.fillStyle = th.panelBg; ctx.fill();
    ctx.strokeStyle = th.border; ctx.lineWidth = 1.2 * sc; ctx.stroke();

    // Draw field lines according to sourceType
    ctx.strokeStyle = th.primary; ctx.lineWidth = 1.5 * sc;
    if (p.sourceType === 'wire') {
      const radii = [36, 66, 98, 128];
      radii.forEach((rr) => {
        const r = rr * sc;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Core.TWO_PI); ctx.stroke();
        // 4 directional arrowheads along circle (CCW if ⊙, CW if ⊗)
        const dirA = p.flipDir ? Math.PI * 0.5 : -Math.PI * 0.5;
        [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5].forEach((a) => {
          drawMiniArrowOnPath(ctx, cx + r * Math.cos(a), cy + r * Math.sin(a), a + dirA, th.primary, sc);
        });
      });
      // Central wire symbol (⊙ out or ⊗ in)
      ctx.fillStyle = th.bg; ctx.beginPath(); ctx.arc(cx, cy, 15 * sc, 0, Core.TWO_PI); ctx.fill();
      ctx.strokeStyle = th.danger; ctx.lineWidth = 2.4 * sc; ctx.stroke();
      if (p.flipDir) {
        ctx.beginPath(); ctx.moveTo(cx - 8 * sc, cy - 8 * sc); ctx.lineTo(cx + 8 * sc, cy + 8 * sc);
        ctx.moveTo(cx + 8 * sc, cy - 8 * sc); ctx.lineTo(cx - 8 * sc, cy + 8 * sc); ctx.stroke();
      } else {
        ctx.fillStyle = th.danger; ctx.beginPath(); ctx.arc(cx, cy, 4.5 * sc, 0, Core.TWO_PI); ctx.fill();
      }
      ctx.fillStyle = th.danger; ctx.font = `800 ${Math.round(10 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(p.flipDir ? 'I ⊗ (Đi vào)' : 'I ⊙ (Đi ra)', cx + 20 * sc, cy - 16 * sc);
    } else if (p.sourceType === 'magnet') {
      // Closed dipole loops: out of N (right if !flipDir) -> curve to S (left)
      const loops = [44, 78, 114];
      loops.forEach((ry) => {
        const rx = (98 + ry * 0.55) * sc;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry * sc, 0, 0, Core.TWO_PI); ctx.stroke();
        // Arrows at top & bottom (go from N->S outside: right->left if !flipDir, so angle = PI when sgn=+1)
        const outAng = sgn > 0 ? Math.PI : 0;
        drawMiniArrowOnPath(ctx, cx, cy - ry * sc, outAng, th.primary, sc);
        drawMiniArrowOnPath(ctx, cx, cy + ry * sc, outAng, th.primary, sc);
      });
      // Axis line
      ctx.beginPath(); ctx.moveTo(cx - 210 * sc, cy); ctx.lineTo(cx + 210 * sc, cy); ctx.stroke();
      drawMiniArrowOnPath(ctx, cx + 150 * sc, cy, sgn > 0 ? 0 : Math.PI, th.primary, sc);
      drawMiniArrowOnPath(ctx, cx - 150 * sc, cy, sgn > 0 ? 0 : Math.PI, th.primary, sc);
      // Draw Bar Magnet (N on right when !flipDir => pass flipNS = !p.flipDir to drawBarMagnet which puts N on left by default!)
      Rend.drawBarMagnet(ctx, cx, cy, 132 * sc, 34 * sc, !p.flipDir, th, sc);
    } else if (p.sourceType === 'loop') {
      // Cross section of circular loop (top wire & bottom wire)
      const hy = 52 * sc;
      // Central axis B line
      ctx.beginPath(); ctx.moveTo(cx - 190 * sc, cy); ctx.lineTo(cx + 190 * sc, cy); ctx.stroke();
      drawMiniArrowOnPath(ctx, cx, cy, sgn > 0 ? 0 : Math.PI, th.accent, sc);
      drawMiniArrowOnPath(ctx, cx + 120 * sc, cy, sgn > 0 ? 0 : Math.PI, th.primary, sc);
      drawMiniArrowOnPath(ctx, cx - 120 * sc, cy, sgn > 0 ? 0 : Math.PI, th.primary, sc);
      // Loops around top & bottom conductors
      [26, 52, 82].forEach((r) => {
        ctx.beginPath(); ctx.arc(cx, cy - hy, r * sc, 0, Core.TWO_PI); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy + hy, r * sc, 0, Core.TWO_PI); ctx.stroke();
      });
      // Top & bottom conductor symbols (top ⊗, bottom ⊙ when sgn > 0 so center B points RIGHT!)
      const drawWireDot = (wx, wy, isIn, lbl) => {
        ctx.fillStyle = th.bg; ctx.beginPath(); ctx.arc(wx, wy, 11 * sc, 0, Core.TWO_PI); ctx.fill();
        ctx.strokeStyle = th.danger; ctx.lineWidth = 2 * sc; ctx.stroke();
        if (isIn) {
          ctx.beginPath(); ctx.moveTo(wx - 6 * sc, wy - 6 * sc); ctx.lineTo(wx + 6 * sc, wy + 6 * sc);
          ctx.moveTo(wx + 6 * sc, wy - 6 * sc); ctx.lineTo(wx - 6 * sc, wy + 6 * sc); ctx.stroke();
        } else {
          ctx.fillStyle = th.danger; ctx.beginPath(); ctx.arc(wx, wy, 3.6 * sc, 0, Core.TWO_PI); ctx.fill();
        }
        ctx.fillStyle = th.text; ctx.font = `700 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'left'; ctx.fillText(lbl, wx + 15 * sc, wy);
      };
      drawWireDot(cx, cy - hy, sgn > 0, sgn > 0 ? 'I ⊗' : 'I ⊙');
      drawWireDot(cx, cy + hy, sgn < 0, sgn < 0 ? 'I ⊗' : 'I ⊙');
    } else {
      // Solenoid: uniform parallel lines inside, dipole return outside!
      const sw = 186 * sc, sh = 66 * sc;
      // Parallel uniform lines inside solenoid
      [-20, 0, 20].forEach((dy) => {
        ctx.beginPath(); ctx.moveTo(cx - sw * 0.72, cy + dy * sc); ctx.lineTo(cx + sw * 0.72, cy + dy * sc); ctx.stroke();
        drawMiniArrowOnPath(ctx, cx, cy + dy * sc, sgn > 0 ? 0 : Math.PI, th.accent, sc);
      });
      // Outer return loops
      [68, 102].forEach((ry) => {
        ctx.beginPath(); ctx.ellipse(cx, cy, sw * 0.78 + ry * 0.35 * sc, ry * sc, 0, 0, Core.TWO_PI); ctx.stroke();
        drawMiniArrowOnPath(ctx, cx, cy - ry * sc, sgn > 0 ? Math.PI : 0, th.primary, sc);
        drawMiniArrowOnPath(ctx, cx, cy + ry * sc, sgn > 0 ? Math.PI : 0, th.primary, sc);
      });
      // Solenoid coils (top & bottom turns)
      const nCoils = 8;
      for (let i = 0; i < nCoils; i++) {
        const kx = cx - sw * 0.45 + (i / (nCoils - 1)) * sw * 0.90;
        ctx.strokeStyle = th.secondary; ctx.lineWidth = 3.2 * sc;
        ctx.beginPath(); ctx.moveTo(kx - 4 * sc, cy - sh * 0.5); ctx.lineTo(kx + 4 * sc, cy + sh * 0.5); ctx.stroke();
        // Top & bottom dots
        ctx.fillStyle = th.bg;
        ctx.beginPath(); ctx.arc(kx, cy - sh * 0.5, 5.5 * sc, 0, Core.TWO_PI); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(kx, cy + sh * 0.5, 5.5 * sc, 0, Core.TWO_PI); ctx.fill(); ctx.stroke();
      }
      // Label effective N and S faces of solenoid
      ctx.fillStyle = th.danger; ctx.font = `800 ${Math.round(11 * sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sgn > 0 ? 'Mặt Bắc (N)' : 'Mặt Nam (S)', cx + sw * 0.62, cy - sh * 0.75);
      ctx.fillText(sgn > 0 ? 'Mặt Nam (S)' : 'Mặt Bắc (N)', cx - sw * 0.62, cy - sh * 0.75);
    }

    // Draggable Test Compass Needle aligned tangent to B
    const px = st.x + p.probeXFrac * st.w, py = st.y + p.probeYFrac * st.h;
    const bAng = fieldAngleAt(p, px, py, cx, cy, sc);
    ctx.save();
    ctx.translate(px, py);
    ctx.fillStyle = th.bg; ctx.beginPath(); ctx.arc(0, 0, 17 * sc, 0, Core.TWO_PI); ctx.fill();
    ctx.strokeStyle = th.accent; ctx.lineWidth = 1.8 * sc; ctx.stroke();
    ctx.rotate(bAng);
    // Red North tip pointing along +x (direction of B!)
    ctx.fillStyle = th.danger;
    ctx.beginPath(); ctx.moveTo(14 * sc, 0); ctx.lineTo(0, -4.5 * sc); ctx.lineTo(0, 4.5 * sc); ctx.closePath(); ctx.fill();
    ctx.fillStyle = th.primary;
    ctx.beginPath(); ctx.moveTo(-14 * sc, 0); ctx.lineTo(0, -4.5 * sc); ctx.lineTo(0, 4.5 * sc); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = th.accent; ctx.font = `800 ${Math.round(9 * sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText('Kéo kim nam châm (N→B)', px, py - 19 * sc);
    ctx.restore();

    if (layers.showResults !== false) {
      let line1, line2;
      if (p.sourceType === 'magnet') {
        line1 = 'Đường sức từ thanh nam châm: Đường cong KHÉP KÍN — Ra Bắc (N), Vào Nam (S) ở bên ngoài; S → N bên trong!';
        line2 = 'Kéo kim nam châm thử đến bất kỳ điểm nào: Cực Bắc (đỏ) luôn chỉ đúng hướng vectơ cảm ứng từ B tiếp tuyến đường sức.';
      } else {
        const res = Mag.evalBSource(p.sourceType, p.currentA, p.geomCm * 1e-2, p.turnsN);
        const rhrHint = p.sourceType === 'wire'
          ? 'Quy tắc nắm tay phải: Ngón cái chỉ chiều dòng điện I ⇒ 4 ngón khum lại chỉ chiều đường sức từ B!'
          : 'Quy tắc nắm tay phải: 4 ngón khum theo chiều dòng điện I ⇒ Ngón cái choãi ra chỉ chiều B (vào Nam ra Bắc)!';
        line1 = `${res.formula}  ⇒  I = ${Core.fmtVi(p.currentA, 1)} A, N = ${p.turnsN}  ⇒  B = ${Core.fmtVi(res.B_uT, 1)} μT (${Core.fmtSci(res.B, 2)} T)`;
        line2 = p.showRHR ? rhrHint : `Khoảng cách / kích thước chuẩn: ${Core.fmtVi(p.geomCm, 1)} cm — Kéo kim nam châm để kiểm tra hướng B!`;
      }
      Rend.drawReadout(ctx, 16 * sc, h - 76 * sc, w - 32 * sc, [
        { text: line1, color: th.accent, bold: true },
        { text: line2, color: th.text }
      ], th, sc);
    }
  }

  const controlSchema = [
    { id: 'sourceType', label: 'Nguồn từ trường (4 dạng)', defaultBasic: true },
    { id: 'flipDir', label: 'Đảo chiều dòng điện I / Cực N–S', defaultBasic: true },
    { id: 'currentA', label: 'Cường độ dòng điện I (A)', defaultBasic: true },
    { id: 'geomCm', label: 'Khoảng cách r / Bán kính R / Dài ℓ (cm)', defaultBasic: false },
    { id: 'turnsN', label: 'Số vòng dây N', defaultBasic: false },
    { id: 'showRHR', label: 'Hiện gợi ý Quy tắc nắm tay phải', defaultBasic: false }
  ];

  function renderControls(body, obj, visibleIds, helpers, ui) {
    const p = Core.syncParamsInPlace(obj, validateParams); const commit = () => helpers.commitUndo && helpers.commitUndo();
    if (visibleIds.has('sourceType')) {
      body.appendChild(ui.createSelectChips('Chọn nguồn sinh từ trường', [
        { key: 'magnet', label: '🧲 Nam châm' },
        { key: 'wire', label: '⚡ Dây thẳng' },
        { key: 'loop', label: '⭕ Khung tròn' },
        { key: 'solenoid', label: '🌀 Ống dây' }
      ], p.sourceType, (k) => { commit(); obj.params.sourceType = k; helpers.redraw(); helpers.rerenderPanel(); }, 2));
    }
    if (visibleIds.has('flipDir')) {
      body.appendChild(ui.createToggleBtn(p.flipDir ? '🔄 Đang ĐẢO chiều I / N–S' : '🔄 Chiều chuẩn (nhấn để đảo)', p.flipDir, () => {
        commit(); obj.params.flipDir = !obj.params.flipDir; helpers.redraw(); helpers.rerenderPanel();
      }, '#D97706'));
    }
    if (visibleIds.has('currentA') && p.sourceType !== 'magnet') {
      body.appendChild(ui.createTouchSlider({
        label: 'Dòng điện I', min: 0.5, max: 20, step: 0.5, value: p.currentA, unit: 'A',
        onCommit: commit, onChange: (v) => { obj.params.currentA = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('geomCm') && p.sourceType !== 'magnet') {
      const gLbl = p.sourceType === 'wire' ? 'Khoảng cách r' : (p.sourceType === 'loop' ? 'Bán kính R' : 'Chiều dài ống ℓ');
      body.appendChild(ui.createTouchSlider({
        label: gLbl, min: 2, max: 30, step: 1, value: p.geomCm, unit: 'cm',
        onCommit: commit, onChange: (v) => { obj.params.geomCm = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('turnsN') && (p.sourceType === 'loop' || p.sourceType === 'solenoid')) {
      body.appendChild(ui.createTouchSlider({
        label: 'Số vòng dây N', min: 1, max: 200, step: 5, value: p.turnsN, unit: 'vòng',
        onCommit: commit, onChange: (v) => { obj.params.turnsN = v; helpers.redraw(); }
      }));
    }
    if (visibleIds.has('showRHR')) {
      body.appendChild(ui.createToggleBtn(p.showRHR ? '✋ Quy tắc nắm tay phải: BẬT' : '✋ Quy tắc nắm tay phải: TẮT', p.showRHR, () => {
        commit(); obj.params.showRHR = !obj.params.showRHR; helpers.redraw(); helpers.rerenderPanel();
      }, '#16A34A'));
    }
  }

  return { id: ID, shapeId: SHAPE_ID, title: '🧭 MAG01: Đường sức từ & Quy tắc nắm tay phải', minW: 520, minH: 340, allowRotate: false, validateParams, createDefaultState, reset, step, getInteractiveHandles, onHandleDrag, draw, controlSchema, renderControls };
});
