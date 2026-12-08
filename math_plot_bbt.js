/**
 * NKMathPlotBBT — Bộ phân tích hàm số & Vẽ Bảng biến thiên / Đồ thị tự động (Offline Vector Canvas)
 * Hỗ trợ: Đa thức bậc 1–4, Phân thức (ax+b)/(cx+d), (ax²+bx+c)/(dx+e), Lượng giác & hàm tổng quát f(x).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMathPlotBBT = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function fmtNum(v) {
    if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
    if (Math.abs(v) < 1e-9) return '0';
    const r = Math.round(v * 100) / 100;
    if (Math.abs(r - Math.round(r)) < 1e-6) return String(Math.round(r));
    return String(r).replace('.', ',');
  }

  function cleanExprInput(raw) {
    let s = String(raw || '').trim();
    s = s.replace(/^\/?(?:bbt|dothi|do_thi|hamso)\s*/i, '').trim();
    s = s.replace(/^(?:y|f\s*\(\s*[xt]\s*\))\s*=\s*/i, '').trim();
    if (!s) s = 'x^3 - 3x^2 + 2';
    return s;
  }

  function compileEvaluator(exprRaw) {
    let s = cleanExprInput(exprRaw)
      .replace(/,/g, '.')
      .replace(/−/g, '-')
      .replace(/·|×/g, '*')
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '(($1)/($2))')
      .replace(/\\sqrt\{([^{}]+)\}/g, 'Math.sqrt($1)')
      .replace(/\\sin/g, 'sin').replace(/\\cos/g, 'cos').replace(/\\tan/g, 'tan')
      .replace(/\\pi/g, 'Math.PI')
      .replace(/\bt\b/g, 'x')
      .replace(/(\d)([a-zA-Z(])/g, '$1*$2')
      .replace(/(\))(\d|[a-zA-Z(])/g, '$1*$2')
      .replace(/([x])(\()/g, '$1*$2')
      .replace(/\^/g, '**')
      .replace(/\bpi\b/gi, 'Math.PI')
      .replace(/\bsin\b/g, 'Math.sin')
      .replace(/\bcos\b/g, 'Math.cos')
      .replace(/\btan\b/g, 'Math.tan')
      .replace(/\bsqrt\b/g, 'Math.sqrt')
      .replace(/\babs\b/g, 'Math.abs')
      .replace(/\bln\b/g, 'Math.log');
    try {
      const fn = new Function('x', `return (${s});`);
      const test = fn(0.5);
      if (typeof test === 'number') return fn;
    } catch (_) {}
    return (x) => x * x * x - 3 * x * x + 2;
  }

  // Phân tích đa thức dạng a4*x^4 + a3*x^3 + a2*x^2 + a1*x + a0 bằng nội suy tại 5 điểm
  function tryExtractPolynomial(fn) {
    const xs = [-2, -1, 0, 1, 2];
    const ys = xs.map((x) => fn(x));
    if (ys.some((y) => !Number.isFinite(y))) return null;
    // Giải hệ Vandermonde 5x5 bằng sai phân hữu hạn
    const d0 = ys.slice();
    const d1 = [d0[1] - d0[0], d0[2] - d0[1], d0[3] - d0[2], d0[4] - d0[3]];
    const d2 = [d1[1] - d1[0], d1[2] - d1[1], d1[3] - d1[2]];
    const d3 = [d2[1] - d2[0], d2[2] - d2[1]];
    const d4 = d3[1] - d3[0];
    const a4 = d4 / 24;
    // Kiểm tra lại tại x = 3, x = -3 xem có khớp chính xác đa thức bậc <= 4 không
    const c0 = d0[2];
    // Nội suy chính xác Newton tại -2,-1,0,1,2:
    const f0 = fn(0), f1 = fn(1), fm1 = fn(-1), f2 = fn(2), fm2 = fn(-2);
    const A4 = (f2 + fm2 - 4 * (f1 + fm1) + 6 * f0) / 24;
    const A3 = (f2 - fm2 - 2 * (f1 - fm1)) / 12;
    const A2 = (f1 + fm1 - 2 * f0) / 2 - A4;
    const A1 = (f1 - fm1) / 2 - A3;
    const A0 = f0;
    const evalP = (x) => A4 * x ** 4 + A3 * x ** 3 + A2 * x ** 2 + A1 * x + A0;
    if (Math.abs(evalP(3) - fn(3)) > 1e-4 || Math.abs(evalP(-3) - fn(-3)) > 1e-4 || Math.abs(evalP(0.5) - fn(0.5)) > 1e-4) {
      return null;
    }
    const clean = (v) => (Math.abs(v) < 1e-7 ? 0 : v);
    return [clean(A0), clean(A1), clean(A2), clean(A3), clean(A4)];
  }

  function solvePolyDerivative(coeffs) {
    // coeffs = [a0, a1, a2, a3, a4] => y' = a1 + 2*a2*x + 3*a3*x^2 + 4*a4*x^3
    const [a0, a1, a2, a3, a4] = coeffs;
    const c0 = a1, c1 = 2 * a2, c2 = 3 * a3, c3 = 4 * a4;
    const roots = [];
    if (Math.abs(c3) > 1e-7) {
      // Bậc 3 (thường gặp hàm trùng phương a3=0, a1=0 hoặc tổng quát quét số)
      if (Math.abs(c2) < 1e-7 && Math.abs(c0) < 1e-7) {
        roots.push(0);
      } else {
        // Quét [-20, 20] + Newton-Raphson
        const fp = (x) => c3 * x ** 3 + c2 * x ** 2 + c1 * x + c0;
        const fpp = (x) => 3 * c3 * x ** 2 + 2 * c2 * x + c1;
        for (let x = -20; x < 20; x += 0.25) {
          const y1 = fp(x), y2 = fp(x + 0.25);
          if (y1 === 0) roots.push(x);
          else if (y1 * y2 < 0) {
            let r = x + 0.125;
            for (let it = 0; it < 20; it++) {
              const d = fpp(r);
              if (Math.abs(d) < 1e-9) break;
              r -= fp(r) / d;
            }
            roots.push(r);
          }
        }
      }
    } else if (Math.abs(c2) > 1e-7) {
      const delta = c1 * c1 - 4 * c2 * c0;
      if (delta > 1e-9) {
        roots.push((-c1 - Math.sqrt(delta)) / (2 * c2));
        roots.push((-c1 + Math.sqrt(delta)) / (2 * c2));
      } else if (Math.abs(delta) <= 1e-9) {
        roots.push(-c1 / (2 * c2));
      }
    } else if (Math.abs(c1) > 1e-7) {
      roots.push(-c0 / c1);
    }
    roots.sort((a, b) => a - b);
    const uniq = [];
    for (const r of roots) {
      if (!uniq.length || Math.abs(r - uniq[uniq.length - 1]) > 1e-4) uniq.push(r);
    }
    return uniq;
  }

  function analyzeFunction(exprRaw) {
    const cleanStr = cleanExprInput(exprRaw);
    const fn = compileEvaluator(cleanStr);
    const poly = tryExtractPolynomial(fn);
    const h = 1e-5;
    const deriv = (x) => (fn(x + h) - fn(x - h)) / (2 * h);

    const asymX = [];
    const critX = [];

    if (poly) {
      critX.push(...solvePolyDerivative(poly));
    } else {
      // Quét trên [-8, 8] tìm tiệm cận đứng và cực trị
      let prevX = -8, prevY = fn(prevX), prevD = deriv(prevX);
      for (let x = -7.9; x <= 8.001; x += 0.1) {
        const y = fn(x);
        const d = deriv(x);
        if (!Number.isFinite(y) || Math.abs(y) > 800) {
          if (!asymX.length || Math.abs(x - asymX[asymX.length - 1]) > 0.35) {
            asymX.push(Math.round(x * 10) / 10);
          }
        } else if (Number.isFinite(prevY) && Math.abs(prevY) < 200 && Math.abs(y) < 200) {
          if (Math.abs(y - prevY) > 60 && y * prevY < 0) {
            const ax = Math.round(((x + prevX) * 0.5) * 4) / 4;
            if (!asymX.length || Math.abs(ax - asymX[asymX.length - 1]) > 0.35) {
              asymX.push(ax);
            }
          } else if (Number.isFinite(prevD) && Number.isFinite(d) && prevD * d <= 0 && Math.abs(d - prevD) < 200) {
            // Bisection for deriv = 0
            let lo = prevX, hi = x;
            for (let it = 0; it < 18; it++) {
              const mid = 0.5 * (lo + hi);
              if (deriv(lo) * deriv(mid) <= 0) hi = mid;
              else lo = mid;
            }
            const r = 0.5 * (lo + hi);
            if (!critX.length || Math.abs(r - critX[critX.length - 1]) > 0.05) {
              critX.push(r);
            }
          }
        }
        prevX = x; prevY = y; prevD = d;
      }
    }

    // Gom mốc x cho BBT: { x, kind: 'crit' | 'asym' }
    const nodes = [];
    critX.forEach((x) => nodes.push({ x, kind: 'crit' }));
    asymX.forEach((x) => nodes.push({ x, kind: 'asym' }));
    nodes.sort((a, b) => a.x - b.x);

    // Tạo danh sách khoảng (lấy tối đa 4 điểm giữa để bảng gọn đẹp)
    const trimmedNodes = nodes.slice(0, 4);
    const bounds = [-Infinity, ...trimmedNodes.map((n) => n.x), Infinity];
    const intervals = [];
    for (let i = 0; i < bounds.length - 1; i++) {
      const a = bounds[i], b = bounds[i + 1];
      let sampleX;
      if (a === -Infinity && b === Infinity) sampleX = 0;
      else if (a === -Infinity) sampleX = b - 1.0;
      else if (b === Infinity) sampleX = a + 1.0;
      else sampleX = 0.5 * (a + b);
      const dVal = deriv(sampleX);
      const sign = dVal > 1e-6 ? '+' : (dVal < -1e-6 ? '−' : '0');
      intervals.push({ a, b, sign });
    }

    // Tính giá trị y ở các đầu mút và mốc
    const limMinusInf = fn(-1000) > 0 ? '+∞' : '−∞';
    const limPlusInf = fn(1000) > 0 ? '+∞' : '−∞';

    return {
      expr: cleanStr,
      fn,
      poly,
      nodes: trimmedNodes,
      intervals,
      limMinusInf,
      limPlusInf
    };
  }

  const _analysisCache = Object.create(null);
  function getAnalysis(exprRaw) {
    const key = cleanExprInput(exprRaw);
    if (!_analysisCache[key] || typeof _analysisCache[key].fn !== 'function') {
      _analysisCache[key] = analyzeFunction(key);
    }
    return _analysisCache[key];
  }

  function drawBBT(ctx, obj, themeDark) {
    const x0 = obj.x || 120;
    const y0 = obj.y || 120;
    const analysis = getAnalysis(obj.expr || 'x^3 - 3x^2 + 2');
    const cols = analysis.nodes.length;
    const headW = Math.round(Math.max(44, Math.min(72, (obj.w || 400) * 0.13)));
    const totalW = Math.max(240, obj.w || (headW + (cols + 1) * 95 + 46));
    const totalH = Math.max(120, obj.h || 160);
    if (!obj.w) obj.w = totalW;
    if (!obj.h) obj.h = totalH;
    const r1H = Math.round(totalH * 0.22);
    const r2H = Math.round(totalH * 0.22);
    const r3H = totalH - r1H - r2H;
    const sc = Math.max(0.75, Math.min(2.0, Math.min(totalW / 400, totalH / 160)));

    const fg = obj.color || (themeDark ? '#F8FAFC' : '#0F172A');
    const accent = themeDark ? '#38BDF8' : '#0284C7';
    const arrowCol = themeDark ? '#FFD54F' : '#DC2626';
    const bgFill = themeDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.94)';

    ctx.save();
    // Khung nền nhẹ
    ctx.fillStyle = bgFill;
    ctx.strokeStyle = fg;
    ctx.lineWidth = 1.6;
    ctx.fillRect(x0, y0, totalW, totalH);
    ctx.strokeRect(x0, y0, totalW, totalH);

    // Đường kẻ ngang phân 3 hàng
    ctx.beginPath();
    ctx.moveTo(x0, y0 + r1H); ctx.lineTo(x0 + totalW, y0 + r1H);
    ctx.moveTo(x0, y0 + r1H + r2H); ctx.lineTo(x0 + totalW, y0 + r1H + r2H);
    ctx.moveTo(x0 + headW, y0); ctx.lineTo(x0 + headW, y0 + totalH);
    ctx.stroke();

    // Tiêu đề hàng x, y', y
    ctx.fillStyle = accent;
    ctx.font = `italic 700 ${Math.round(18 * sc)}px "Times New Roman", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('x', x0 + headW * 0.5, y0 + r1H * 0.5);
    ctx.fillText("y'", x0 + headW * 0.5, y0 + r1H + r2H * 0.5);
    ctx.fillText('y', x0 + headW * 0.5, y0 + r1H + r2H + r3H * 0.5);

    // Tọa độ X của các mốc: -∞, x1, ..., +∞
    const padX = Math.round(24 * sc);
    const xStart = x0 + headW + padX;
    const xEnd = x0 + totalW - padX;
    const stepX = (xEnd - xStart) / (cols + 1);
    const xCoords = [xStart];
    for (let i = 0; i < cols; i++) xCoords.push(xStart + (i + 1) * stepX);
    xCoords.push(xEnd);

    // Hàng x
    ctx.fillStyle = fg;
    ctx.font = `700 ${Math.round(16 * sc)}px "Times New Roman", serif`;
    ctx.fillText('−∞', xCoords[0], y0 + r1H * 0.5);
    ctx.fillText('+∞', xCoords[xCoords.length - 1], y0 + r1H * 0.5);
    analysis.nodes.forEach((n, idx) => {
      const mx = xCoords[idx + 1];
      ctx.fillText(fmtNum(n.x), mx, y0 + r1H * 0.5);
      if (n.kind === 'asym') {
        // Vạch đôi || ở hàng y' và y
        ctx.save();
        ctx.strokeStyle = fg;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(mx - 2.5, y0 + r1H); ctx.lineTo(mx - 2.5, y0 + totalH);
        ctx.moveTo(mx + 2.5, y0 + r1H); ctx.lineTo(mx + 2.5, y0 + totalH);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillText('0', mx, y0 + r1H + r2H * 0.5);
      }
    });

    // Hàng y' (+ / -)
    ctx.font = `700 ${Math.round(18 * sc)}px "Times New Roman", serif`;
    analysis.intervals.forEach((iv, i) => {
      const midX = 0.5 * (xCoords[i] + xCoords[i + 1]);
      ctx.fillStyle = iv.sign === '+' ? '#10B981' : '#F97316';
      ctx.fillText(iv.sign, midX, y0 + r1H + r2H * 0.5);
    });

    // Hàng y: giá trị tại các mốc + mũi tên ↗ / ↘
    const padY = Math.round(18 * sc);
    const yTop = y0 + r1H + r2H + padY;
    const yBot = y0 + totalH - padY;
    const yMid = 0.5 * (yTop + yBot);

    const nodeLevels = [];
    // Xác định độ cao tương đối cho từng đầu mút khoảng
    for (let i = 0; i < xCoords.length; i++) {
      if (i === 0) {
        const goUp = analysis.intervals[0]?.sign === '+';
        nodeLevels.push({ label: analysis.limMinusInf, y: goUp ? yBot : yTop });
      } else if (i === xCoords.length - 1) {
        const lastUp = analysis.intervals[analysis.intervals.length - 1]?.sign === '+';
        nodeLevels.push({ label: analysis.limPlusInf, y: lastUp ? yTop : yBot });
      } else {
        const n = analysis.nodes[i - 1];
        if (n.kind === 'asym') {
          const leftUp = analysis.intervals[i - 1]?.sign === '+';
          const rightUp = analysis.intervals[i]?.sign === '+';
          nodeLevels.push({
            asym: true,
            leftLabel: leftUp ? '+∞' : '−∞',
            leftY: leftUp ? yTop : yBot,
            rightLabel: rightUp ? '−∞' : '+∞',
            rightY: rightUp ? yBot : yTop
          });
        } else {
          const val = analysis.fn(n.x);
          const leftUp = analysis.intervals[i - 1]?.sign === '+';
          const rightUp = analysis.intervals[i]?.sign === '+';
          let yy = yMid;
          if (leftUp && !rightUp) yy = yTop;
          else if (!leftUp && rightUp) yy = yBot;
          nodeLevels.push({ label: fmtNum(val), y: yy });
        }
      }
    }

    // Vẽ nhãn giá trị & mũi tên
    ctx.fillStyle = fg;
    ctx.font = '700 15px "Times New Roman", serif';
    for (let i = 0; i < xCoords.length; i++) {
      const nl = nodeLevels[i];
      if (nl.asym) {
        ctx.fillText(nl.leftLabel, xCoords[i] - 14, nl.leftY);
        ctx.fillText(nl.rightLabel, xCoords[i] + 14, nl.rightY);
      } else {
        ctx.fillText(nl.label, xCoords[i], nl.y);
      }
    }

    for (let i = 0; i < analysis.intervals.length; i++) {
      const iv = analysis.intervals[i];
      const nlL = nodeLevels[i];
      const nlR = nodeLevels[i + 1];
      const sx = xCoords[i] + (nlL.asym ? 24 : 18);
      const sy = nlL.asym ? nlL.rightY : nlL.y;
      const ex = xCoords[i + 1] - (nlR.asym ? 24 : 18);
      const ey = nlR.asym ? nlR.leftY : nlR.y;
      const dx = ex - sx, dy = ey - sy;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const px1 = sx + ux * 6, py1 = sy + uy * 6;
      const px2 = ex - ux * 6, py2 = ey - uy * 6;
      ctx.save();
      ctx.strokeStyle = arrowCol;
      ctx.fillStyle = arrowCol;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(px1, py1);
      ctx.lineTo(px2, py2);
      ctx.stroke();
      const ang = Math.atan2(py2 - py1, px2 - px1);
      ctx.beginPath();
      ctx.moveTo(px2, py2);
      ctx.lineTo(px2 - 9 * Math.cos(ang - 0.42), py2 - 9 * Math.sin(ang - 0.42));
      ctx.lineTo(px2 - 9 * Math.cos(ang + 0.42), py2 - 9 * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Tiêu đề hàm số nhỏ phía trên bảng
    ctx.fillStyle = accent;
    ctx.font = 'italic 700 14px "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.fillText(`BBT: y = ${analysis.expr}`, x0 + 4, y0 - 11);
    ctx.restore();
  }

  function drawFunctionGraph(ctx, obj, themeDark) {
    const x0 = obj.x || 120;
    const y0 = obj.y || 120;
    const w = Math.max(220, obj.w || 340);
    const h = Math.max(200, obj.h || 280);
    if (!obj.w) obj.w = w;
    if (!obj.h) obj.h = h;
    const analysis = getAnalysis(obj.expr || 'x^3 - 3x^2 + 2');

    const xMin = -4.5, xMax = 4.5, yMin = -4.5, yMax = 4.5;
    const ox = x0 + w * 0.5;
    const oy = y0 + h * 0.5;
    const scaleX = w / (xMax - xMin);
    const scaleY = h / (yMax - yMin);
    const toPx = (wx, wy) => ({ px: ox + wx * scaleX, py: oy - wy * scaleY });

    const axisCol = themeDark ? '#E2E8F0' : '#1E293B';
    const gridCol = themeDark ? 'rgba(148,163,184,0.18)' : 'rgba(100,116,139,0.16)';
    const curveCol = obj.color || (themeDark ? '#38BDF8' : '#DC2626');
    const bgFill = themeDark ? 'rgba(15, 23, 42, 0.45)' : 'rgba(255, 255, 255, 0.85)';

    ctx.save();
    ctx.fillStyle = bgFill;
    ctx.fillRect(x0, y0, w, h);

    // Lưới tọa độ nhẹ
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    for (let gx = -4; gx <= 4; gx++) {
      const p = toPx(gx, 0).px;
      ctx.beginPath(); ctx.moveTo(p, y0); ctx.lineTo(p, y0 + h); ctx.stroke();
    }
    for (let gy = -4; gy <= 4; gy++) {
      const p = toPx(0, gy).py;
      ctx.beginPath(); ctx.moveTo(x0, p); ctx.lineTo(x0 + w, p); ctx.stroke();
    }

    // Trục Ox, Oy
    ctx.strokeStyle = axisCol;
    ctx.fillStyle = axisCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x0 + 6, oy); ctx.lineTo(x0 + w - 6, oy);
    ctx.moveTo(ox, y0 + h - 6); ctx.lineTo(ox, y0 + 6);
    ctx.stroke();
    // Mũi tên trục
    ctx.beginPath();
    ctx.moveTo(x0 + w - 4, oy); ctx.lineTo(x0 + w - 12, oy - 4); ctx.lineTo(x0 + w - 12, oy + 4); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox, y0 + 4); ctx.lineTo(ox - 4, y0 + 12); ctx.lineTo(ox + 4, y0 + 12); ctx.closePath(); ctx.fill();

    ctx.font = 'italic 700 14px "Times New Roman", serif';
    ctx.fillText('x', x0 + w - 14, oy + 15);
    ctx.fillText('y', ox + 12, y0 + 14);
    ctx.fillText('O', ox - 12, oy + 14);

    // Vạch số trên trục
    ctx.font = '600 11px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const px = toPx(k, 0).px;
      ctx.fillText(String(k), px, oy + 13);
      const py = toPx(0, k).py;
      ctx.fillText(String(k), ox - 12, py + 4);
    }

    // Vẽ đường cong y = f(x) (cắt trong khung [y0, y0+h])
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, w, h);
    ctx.clip();
    ctx.strokeStyle = curveCol;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    let penDown = false;
    let prevPy = null;
    for (let wx = xMin; wx <= xMax; wx += 0.03) {
      const wy = analysis.fn(wx);
      if (!Number.isFinite(wy) || Math.abs(wy) > 40) {
        penDown = false;
        prevPy = null;
        continue;
      }
      const pt = toPx(wx, wy);
      if (prevPy !== null && Math.abs(pt.py - prevPy) > h * 0.7) {
        penDown = false;
      }
      if (!penDown) {
        ctx.moveTo(pt.px, pt.py);
        penDown = true;
      } else {
        ctx.lineTo(pt.px, pt.py);
      }
      prevPy = pt.py;
    }
    ctx.stroke();

    // Chấm các điểm cực trị nằm trong khung
    ctx.fillStyle = '#FFD54F';
    analysis.nodes.forEach((n) => {
      if (n.kind !== 'crit') return;
      const wy = analysis.fn(n.x);
      if (n.x >= xMin && n.x <= xMax && wy >= yMin && wy <= yMax) {
        const pt = toPx(n.x, wy);
        ctx.beginPath();
        ctx.arc(pt.px, pt.py, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = axisCol;
        ctx.stroke();
      }
    });
    ctx.restore();

    // Nhãn hàm số
    ctx.fillStyle = curveCol;
    ctx.font = 'italic 700 14px "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.fillText(`y = ${analysis.expr}`, x0 + 8, y0 + 16);
    ctx.restore();
  }

  return {
    cleanExprInput,
    analyzeFunction,
    drawBBT,
    drawFunctionGraph
  };
});
