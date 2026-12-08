/**
 * NKMathGeomExtra — Bổ sung đầy đủ công cụ dựng hình Toán chuẩn GeoGebra & Phân nhóm 8 nhóm xổ xuống
 * Gồm: Điểm mới, Dán/Hủy dán điểm, Cực trị & Nghiệm, Đoạn độ dài cố định, Đa giác & Đa giác đều,
 * ĐT tâm & R, ĐT qua 3 điểm, Cung tròn (2 loại), Hình quạt (2 loại), Cô-níc (Elip 3 điểm, Parabôn, Hypebôn),
 * Phép biến hình (Tịnh tiến, Quay, Vị tự), Đo diện tích.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMathGeomExtra = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MATH_GROUPS = [
    { id: 'diem', label: '📍 Điểm (11)' },
    { id: 'duong', label: '╱ Đoạn, Tia, Vectơ & Đường (10)' },
    { id: 'dagiac', label: '⬟ Đa giác & Không gian (10)' },
    { id: 'tron', label: '⭕ Đường tròn, Cung & Quạt (15)' },
    { id: 'conic', label: '⬭ Đường Cô-níc (4)' },
    { id: 'bienhinh', label: '🔄 Phép biến hình (5)' },
    { id: 'do', label: '📏 Đo đạc & Ký hiệu (5)' },
    { id: 'dothi', label: '📈 Đồ thị & BBT (6)' }
  ];

  // Tính đường tròn ngoại tiếp 3 điểm A, B, C
  function circleThrough3Points(A, B, C) {
    const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
    if (Math.abs(d) < 1e-4) return null;
    const a2 = A.x * A.x + A.y * A.y;
    const b2 = B.x * B.x + B.y * B.y;
    const c2 = C.x * C.x + C.y * C.y;
    const cx = (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / d;
    const cy = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d;
    const r = Math.hypot(A.x - cx, A.y - cy);
    return { cx, cy, r };
  }

  // Tính góc quét cung từ A qua B tới C (chiều đúng đi qua B)
  function arcAngles3Points(cx, cy, A, B, C) {
    const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const a1 = norm(Math.atan2(A.y - cy, A.x - cx));
    const a2 = norm(Math.atan2(B.y - cy, B.x - cx));
    const a3 = norm(Math.atan2(C.y - cy, C.x - cx));
    const ccwSweep = norm(a3 - a1);
    const bOnCcw = norm(a2 - a1) <= ccwSweep;
    return { startAngle: a1, endAngle: a3, anticlockwise: !bOnCcw };
  }

  // Tính các đỉnh đa giác đều n cạnh từ cạnh AB
  function regularPolygonVertices(A, B, n) {
    const count = Math.max(3, Math.min(24, Math.round(n || 5)));
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const stepAng = (2 * Math.PI) / count;
    const pts = [{ x: A.x, y: A.y }, { x: B.x, y: B.y }];
    let curX = B.x, curY = B.y;
    let vx = dx, vy = dy;
    for (let i = 2; i < count; i++) {
      // Quay ngược chiều kim đồng hồ trên màn hình (góc -stepAng) để dựng phía trên AB
      const nx = vx * Math.cos(-stepAng) - vy * Math.sin(-stepAng);
      const ny = vx * Math.sin(-stepAng) + vy * Math.cos(-stepAng);
      curX += nx;
      curY += ny;
      pts.push({ x: curX, y: curY });
      vx = nx;
      vy = ny;
    }
    return pts;
  }

  // Tính diện tích đối tượng (px^2 -> cm^2 với quy ước 40px = 1cm giống thước đo độ dài)
  function computeAreaCm2(obj) {
    if (!obj) return null;
    const PX_PER_CM = 40;
    const px2ToCm2 = (areaPx2) => areaPx2 / (PX_PER_CM * PX_PER_CM);
    if (obj.type === 'da_giac' && Array.isArray(obj.points) && obj.points.length >= 3) {
      let s = 0;
      const pts = obj.points;
      for (let i = 0; i < pts.length; i++) {
        const j = (i + 1) % pts.length;
        s += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
      }
      return px2ToCm2(Math.abs(s) * 0.5);
    }
    if (obj.type === 'hcn') {
      return px2ToCm2(Math.abs((obj.w || 0) * (obj.h || 0)));
    }
    if (obj.type === 'elip') {
      const rx = Math.abs(obj.w || 0) * 0.5;
      const ry = Math.abs(obj.h || 0) * 0.5;
      return px2ToCm2(Math.PI * rx * ry);
    }
    if (obj.type === 'hinh_quat') {
      const r = obj.r || 60;
      let sweep = (obj.endAngle - obj.startAngle);
      if (obj.anticlockwise) sweep = -sweep;
      while (sweep <= 0) sweep += 2 * Math.PI;
      while (sweep > 2 * Math.PI) sweep -= 2 * Math.PI;
      return px2ToCm2(0.5 * r * r * sweep);
    }
    return null;
  }

  // Biến đổi tọa độ 1 điểm theo phép Tịnh tiến / Quay / Vị tự
  function transformPoint(px, py, kind, params) {
    if (kind === 'translate') {
      return { x: px + params.dx, y: py + params.dy };
    }
    if (kind === 'rotate') {
      const rad = -(params.deg || 0) * Math.PI / 180; // Dương = ngược chiều kim đồng hồ
      const dx = px - params.cx, dy = py - params.cy;
      return {
        x: params.cx + dx * Math.cos(rad) - dy * Math.sin(rad),
        y: params.cy + dx * Math.sin(rad) + dy * Math.cos(rad)
      };
    }
    if (kind === 'dilate') {
      const k = typeof params.k === 'number' ? params.k : 1.5;
      return {
        x: params.cx + k * (px - params.cx),
        y: params.cy + k * (py - params.cy)
      };
    }
    return { x: px, y: py };
  }

  function cloneTransformedObject(src, kind, params) {
    if (!src) return null;
    const copy = JSON.parse(JSON.stringify(src));
    delete copy.id;
    if (Array.isArray(copy.points)) {
      copy.points = copy.points.map((p) => transformPoint(p.x, p.y, kind, params));
    }
    if (typeof copy.x1 === 'number' && typeof copy.y1 === 'number' && typeof copy.x2 === 'number' && typeof copy.y2 === 'number') {
      const p1 = transformPoint(copy.x1, copy.y1, kind, params);
      const p2 = transformPoint(copy.x2, copy.y2, kind, params);
      copy.x1 = p1.x; copy.y1 = p1.y;
      copy.x2 = p2.x; copy.y2 = p2.y;
    } else if (typeof copy.cx === 'number' && typeof copy.cy === 'number') {
      const pc = transformPoint(copy.cx, copy.cy, kind, params);
      copy.cx = pc.x; copy.cy = pc.y;
      if (kind === 'dilate' && typeof copy.r === 'number') copy.r = Math.abs(copy.r * params.k);
      if (kind === 'rotate' && (copy.type === 'cung_tron' || copy.type === 'hinh_quat')) {
        const rad = -(params.deg || 0) * Math.PI / 180;
        copy.startAngle += rad;
        copy.endAngle += rad;
      }
    } else if (typeof copy.x === 'number' && typeof copy.y === 'number') {
      if (typeof copy.w === 'number' && typeof copy.h === 'number' && (copy.type === 'elip' || copy.type === 'hcn')) {
        const c = transformPoint(copy.x + copy.w * 0.5, copy.y + copy.h * 0.5, kind, params);
        if (kind === 'dilate') {
          copy.w *= Math.abs(params.k);
          copy.h *= Math.abs(params.k);
        }
        copy.x = c.x - copy.w * 0.5;
        copy.y = c.y - copy.h * 0.5;
        if (kind === 'rotate') copy.angle = (copy.angle || 0) - (params.deg || 0) * Math.PI / 180;
      } else {
        const p = transformPoint(copy.x, copy.y, kind, params);
        copy.x = p.x; copy.y = p.y;
        if (copy.type === 'diem' && copy.text && !copy.text.endsWith("'")) {
          copy.text = `${copy.text}'`;
        }
      }
    }
    return copy;
  }

  function getExtraBBox(obj) {
    if (!obj) return { x0: 0, y0: 0, x1: 0, y1: 0 };
    if (obj.type === 'cung_tron' || obj.type === 'hinh_quat') {
      const r = Math.max(10, obj.r || 60);
      return { x0: obj.cx - r, y0: obj.cy - r, x1: obj.cx + r, y1: obj.cy + r };
    }
    if (obj.type === 'parabol_conic' || obj.type === 'hypebol_conic') {
      const span = Math.max(120, obj.span || 200);
      const cx = obj.fx ?? obj.cx ?? 200;
      const cy = obj.fy ?? obj.cy ?? 200;
      return { x0: cx - span, y0: cy - span, x1: cx + span, y1: cy + span };
    }
    return { x0: 0, y0: 0, x1: 0, y1: 0 };
  }

  function moveExtraObject(obj, dx, dy) {
    if (!obj) return;
    if (obj.type === 'cung_tron' || obj.type === 'hinh_quat') {
      obj.cx += dx; obj.cy += dy;
    } else if (obj.type === 'parabol_conic') {
      obj.fx += dx; obj.fy += dy;
      obj.d1x += dx; obj.d1y += dy;
      obj.d2x += dx; obj.d2y += dy;
    } else if (obj.type === 'hypebol_conic') {
      obj.f1x += dx; obj.f1y += dy;
      obj.f2x += dx; obj.f2y += dy;
      obj.mx += dx; obj.my += dy;
      obj.cx += dx; obj.cy += dy;
    }
  }

  function drawExtraShape(ctx, obj) {
    if (!obj) return;
    const col = obj.color || '#0066e0';
    const lw = obj.width || 2.4;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;

    if (obj.type === 'cung_tron') {
      ctx.beginPath();
      ctx.arc(obj.cx, obj.cy, Math.max(8, obj.r || 60), obj.startAngle || 0, obj.endAngle || Math.PI, Boolean(obj.anticlockwise));
      ctx.stroke();
    } else if (obj.type === 'hinh_quat') {
      const r = Math.max(8, obj.r || 60);
      const a1 = obj.startAngle || 0;
      const a2 = obj.endAngle || Math.PI * 0.5;
      const acw = Boolean(obj.anticlockwise);
      ctx.beginPath();
      ctx.moveTo(obj.cx, obj.cy);
      ctx.arc(obj.cx, obj.cy, r, a1, a2, acw);
      ctx.closePath();
      ctx.fillStyle = col.startsWith('#') && col.length === 7 ? `${col}33` : 'rgba(56, 189, 248, 0.22)';
      ctx.fill();
      ctx.stroke();
    } else if (obj.type === 'parabol_conic') {
      // Tiêu điểm F(fx, fy), đường chuẩn qua (d1, d2)
      const dx = obj.d2x - obj.d1x;
      const dy = obj.d2y - obj.d1y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len; // Dọc đường chuẩn
      let nx = -uy, ny = ux; // Vuông góc đường chuẩn
      const distSigned = (obj.fx - obj.d1x) * nx + (obj.fy - obj.d1y) * ny;
      if (distSigned < 0) { nx = -nx; ny = -ny; }
      const p = Math.max(12, Math.abs(distSigned)); // Khoảng cách từ F tới đường chuẩn = 2*f => f = p/2
      const vx = obj.fx - nx * (p * 0.5);
      const vy = obj.fy - ny * (p * 0.5);
      // Vẽ đường chuẩn nét đứt nhẹ
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(vx - nx * (p * 0.5) - ux * 180, vy - ny * (p * 0.5) - uy * 180);
      ctx.lineTo(vx - nx * (p * 0.5) + ux * 180, vy - ny * (p * 0.5) + uy * 180);
      ctx.stroke();
      ctx.restore();
      // Parabôn: dọc trục n là s = t^2 / (2p), dọc u là t
      ctx.beginPath();
      const tMax = Math.max(140, obj.span || 180);
      for (let t = -tMax; t <= tMax; t += 4) {
        const s = (t * t) / (2 * p);
        const px = vx + ux * t + nx * s;
        const py = vy + uy * t + ny * s;
        if (t === -tMax) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      // Chấm tiêu điểm F
      ctx.fillStyle = '#FFD54F';
      ctx.beginPath(); ctx.arc(obj.fx, obj.fy, 4, 0, Math.PI * 2); ctx.fill();
    } else if (obj.type === 'hypebol_conic') {
      const f1x = obj.f1x, f1y = obj.f1y, f2x = obj.f2x, f2y = obj.f2y;
      const cx = (f1x + f2x) * 0.5, cy = (f1y + f2y) * 0.5;
      const c = Math.max(12, Math.hypot(f2x - f1x, f2y - f1y) * 0.5);
      const d1 = Math.hypot(obj.mx - f1x, obj.my - f1y);
      const d2 = Math.hypot(obj.mx - f2x, obj.my - f2y);
      const a = Math.max(6, Math.min(c - 4, Math.abs(d1 - d2) * 0.5));
      const b = Math.sqrt(Math.max(9, c * c - a * a));
      const ang = Math.atan2(f2y - f1y, f2x - f1x);
      const ux = Math.cos(ang), uy = Math.sin(ang);
      const nx = -uy, ny = ux;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        for (let t = -1.65; t <= 1.65; t += 0.05) {
          const lx = side * a * Math.cosh(t);
          const ly = b * Math.sinh(t);
          const px = cx + lx * ux + ly * nx;
          const py = cy + lx * uy + ly * ny;
          if (t === -1.65) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#FFD54F';
      ctx.beginPath(); ctx.arc(f1x, f1y, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(f2x, f2y, 3.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  return {
    MATH_GROUPS,
    circleThrough3Points,
    arcAngles3Points,
    regularPolygonVertices,
    computeAreaCm2,
    cloneTransformedObject,
    getExtraBBox,
    moveExtraObject,
    drawExtraShape
  };
});
