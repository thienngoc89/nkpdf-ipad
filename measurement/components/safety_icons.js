/**
 * NKPdf Measurement Component — 23 SGK VL10 KNTT Vector Safety & Equipment Icons
 * 100% pure Canvas 2D vector paths (sharp at any zoom / 2x PDF / Smart TV 4K):
 *  - Bảng 2.1 (15 kí hiệu thiết bị, SGK VL10 KNTT tr. 13)
 *  - Hình 2.8 (8 biển báo cảnh báo & an toàn PTN, SGK VL10 KNTT tr. 16)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasCompSafetyIcons = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SYMBOLS = [
    // === BẢNG 2.1 (15 KÍ HIỆU TRÊN THIẾT BỊ THÍ NGHIỆM — SGK VL10 KNTT TR. 13) ===
    { id: 'b21_dc', group: 'bang21', code: '2.1-01', name: 'Dòng điện một chiều (DC)', meaning: 'Nguồn / thang đo dòng điện một chiều (DC hoặc dấu —).' },
    { id: 'b21_ac', group: 'bang21', code: '2.1-02', name: 'Dòng điện xoay chiều (AC)', meaning: 'Nguồn / thang đo dòng điện xoay chiều (AC hoặc dấu ~).' },
    { id: 'b21_pos', group: 'bang21', code: '2.1-03', name: 'Cực dương (+)', meaning: 'Cực dương nguồn điện / đầu nối màu đỏ.' },
    { id: 'b21_neg', group: 'bang21', code: '2.1-04', name: 'Cực âm (−)', meaning: 'Cực âm nguồn điện / đầu nối màu đen hoặc xanh.' },
    { id: 'b21_input', group: 'bang21', code: '2.1-05', name: 'Đầu vào (Input)', meaning: 'Cổng đưa tín hiệu hoặc điện áp vào thiết bị.' },
    { id: 'b21_output', group: 'bang21', code: '2.1-06', name: 'Đầu ra (Output)', meaning: 'Cổng lấy tín hiệu hoặc điện áp ra từ thiết bị.' },
    { id: 'b21_magnet', group: 'bang21', code: '2.1-07', name: 'Từ trường', meaning: 'Khu vực có từ trường mạnh — tránh đặt thiết bị nhạy cảm từ.' },
    { id: 'b21_ground', group: 'bang21', code: '2.1-08', name: 'Nối đất (Tiếp địa)', meaning: 'Chốt nối đất an toàn chống rò điện trên vỏ thiết bị.' },
    { id: 'b21_fragile', group: 'bang21', code: '2.1-09', name: 'Dụng cụ dễ vỡ', meaning: 'Dụng cụ bằng thủy tinh dễ vỡ — cầm nắm, đặt để nhẹ nhàng.' },
    { id: 'b21_upright', group: 'bang21', code: '2.1-10', name: 'Đặt thẳng đứng (↑↑)', meaning: 'Không được đặt nằm ngang hoặc lộn ngược thiết bị.' },
    { id: 'b21_no_sun', group: 'bang21', code: '2.1-11', name: 'Tránh ánh nắng trực tiếp', meaning: 'Bảo quản thiết bị nơi râm mát, tránh ánh nắng chiếu trực tiếp.' },
    { id: 'b21_keep_dry', group: 'bang21', code: '2.1-12', name: 'Giữ khô ráo / Tránh ẩm', meaning: 'Không để nước rơi vào, tránh môi trường ẩm ướt.' },
    { id: 'b21_recycle', group: 'bang21', code: '2.1-13', name: 'Có thể tái chế', meaning: 'Vật liệu / bao bì có thể thu gom tái chế bảo vệ môi trường.' },
    { id: 'b21_no_trash', group: 'bang21', code: '2.1-14', name: 'Không bỏ rác sinh hoạt', meaning: 'Thiết bị điện tử / pin không vứt vào thùng rác thông thường.' },
    { id: 'b21_high_temp', group: 'bang21', code: '2.1-15', name: 'Bề mặt nhiệt độ cao', meaning: 'Cảnh báo bộ phận nóng, có thể gây bỏng khi chạm vào.' },

    // === HÌNH 2.8 (8 BIỂN BÁO CẢNH BÁO & AN TOÀN PTN — SGK VL10 KNTT TR. 16) ===
    { id: 'h28_flammable', group: 'hinh28', code: '2.8-01', name: 'Chất dễ cháy', meaning: 'Cảnh báo hóa chất, cồn, khí dễ bắt lửa — tránh xa nguồn nhiệt.' },
    { id: 'h28_toxic', group: 'hinh28', code: '2.8-02', name: 'Chất độc hại', meaning: 'Cảnh báo hóa chất độc — không tiếp xúc trực tiếp, không ngửi.' },
    { id: 'h28_corrosive', group: 'hinh28', code: '2.8-03', name: 'Chất ăn mòn', meaning: 'Axit / bazơ mạnh gây bỏng da và ăn mòn kim loại.' },
    { id: 'h28_radioactive', group: 'hinh28', code: '2.8-04', name: 'Chất phóng xạ', meaning: 'Khu vực có nguồn bức xạ ion hóa nguy hiểm.' },
    { id: 'h28_electric', group: 'hinh28', code: '2.8-05', name: 'Nguy hiểm về điện', meaning: 'Cảnh báo điện áp cao / nguy cơ điện giật.' },
    { id: 'h28_laser', group: 'hinh28', code: '2.8-06', name: 'Cảnh báo tia laze', meaning: 'Không nhìn trực tiếp vào chùm tia laze — gây tổn thương mắt.' },
    { id: 'h28_no_fire', group: 'hinh28', code: '2.8-07', name: 'Cấm lửa', meaning: 'Nghiêm cấm bật lửa, diêm, nguồn phát tia lửa tại khu vực này.' },
    { id: 'h28_exit', group: 'hinh28', code: '2.8-08', name: 'Lối thoát hiểm', meaning: 'Chỉ dẫn hướng cửa thoát hiểm khẩn cấp trong phòng thực hành.' }
  ];

  function getSymbol(id) {
    return SYMBOLS.find((s) => s.id === id) || SYMBOLS[0];
  }

  function getSymbolsByGroup(group) {
    if (!group || group === 'all') return SYMBOLS.slice();
    return SYMBOLS.filter((s) => s.group === group);
  }

  function drawRoundedBox(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawWarningTriangle(ctx, cx, cy, r) {
    const h = r * 1.68;
    const topY = cy - h * 0.54;
    const botY = cy + h * 0.46;
    const halfW = r * 0.98;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx + halfW, botY);
    ctx.lineTo(cx - halfW, botY);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.2, r * 0.14);
    ctx.strokeStyle = '#111827';
    ctx.stroke();
  }

  function drawFlamePath(ctx, cx, cy, s, color) {
    ctx.save();
    ctx.fillStyle = color || '#111827';
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.62);
    ctx.bezierCurveTo(cx + s * 0.25, cy - s * 0.22, cx + s * 0.45, cy + s * 0.08, cx + s * 0.24, cy + s * 0.45);
    ctx.bezierCurveTo(cx + s * 0.12, cy + s * 0.58, cx - s * 0.14, cy + s * 0.58, cx - s * 0.26, cy + s * 0.44);
    ctx.bezierCurveTo(cx - s * 0.44, cy + s * 0.14, cx - s * 0.26, cy - s * 0.18, cx - s * 0.10, cy - s * 0.34);
    ctx.bezierCurveTo(cx - s * 0.06, cy - s * 0.18, cx - s * 0.04, cy - s * 0.38, cx, cy - s * 0.62);
    ctx.closePath();
    ctx.fill();
    // Inner cutout
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.10);
    ctx.bezierCurveTo(cx + s * 0.12, cy + s * 0.12, cx + s * 0.10, cy + s * 0.36, cx, cy + s * 0.38);
    ctx.bezierCurveTo(cx - s * 0.10, cy + s * 0.36, cx - s * 0.12, cy + s * 0.12, cx, cy - s * 0.10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawIcon(ctx, iconId, cx, cy, size, opts) {
    const o = opts || {};
    const r = size * 0.46;
    const isLight = Boolean(o.isLight);
    const ink = o.ink || (isLight ? '#0F172A' : '#F8FAFC');
    const cardBg = isLight ? '#F8FAFC' : '#1E293B';
    const cardBorder = isLight ? '#334155' : '#94A3B8';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawEquipFrame = (bg, border) => {
      drawRoundedBox(ctx, cx - r, cy - r, r * 2, r * 2, r * 0.22);
      ctx.fillStyle = bg || cardBg;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.strokeStyle = border || cardBorder;
      ctx.stroke();
    };

    switch (iconId) {
      case 'b21_dc': {
        drawEquipFrame();
        ctx.fillStyle = ink;
        ctx.font = `800 ${Math.round(r * 0.62)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('DC', cx, cy - r * 0.25);
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.11);
        ctx.beginPath(); ctx.moveTo(cx - r * 0.56, cy + r * 0.24); ctx.lineTo(cx + r * 0.56, cy + r * 0.24); ctx.stroke();
        ctx.setLineDash([r * 0.24, r * 0.14]);
        ctx.beginPath(); ctx.moveTo(cx - r * 0.56, cy + r * 0.48); ctx.lineTo(cx + r * 0.56, cy + r * 0.48); ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
      case 'b21_ac': {
        drawEquipFrame();
        ctx.fillStyle = ink;
        ctx.font = `800 ${Math.round(r * 0.62)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('AC', cx, cy - r * 0.26);
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = Math.max(2.2, r * 0.12);
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const px = cx - r * 0.58 + u * r * 1.16;
          const py = cy + r * 0.34 - Math.sin(u * Math.PI * 2) * r * 0.22;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        break;
      }
      case 'b21_pos': {
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = '#DC2626'; ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(2.6, r * 0.18);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.44, cy); ctx.lineTo(cx + r * 0.44, cy);
        ctx.moveTo(cx, cy - r * 0.44); ctx.lineTo(cx, cy + r * 0.44);
        ctx.stroke();
        break;
      }
      case 'b21_neg': {
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = '#1D4ED8'; ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(2.6, r * 0.18);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.46, cy); ctx.lineTo(cx + r * 0.46, cy);
        ctx.stroke();
        break;
      }
      case 'b21_input': {
        drawEquipFrame();
        ctx.strokeStyle = '#22C55E'; ctx.fillStyle = '#22C55E';
        ctx.lineWidth = Math.max(2, r * 0.11);
        ctx.beginPath(); ctx.moveTo(cx - r * 0.65, cy - r * 0.18); ctx.lineTo(cx + r * 0.12, cy - r * 0.18); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + r * 0.24, cy - r * 0.18); ctx.lineTo(cx - r * 0.04, cy - r * 0.38); ctx.lineTo(cx - r * 0.04, cy + r * 0.02); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = ink;
        ctx.beginPath(); ctx.arc(cx + r * 0.42, cy - r * 0.18, r * 0.24, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = ink; ctx.font = `800 ${Math.round(r * 0.42)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('INPUT', cx, cy + r * 0.46);
        break;
      }
      case 'b21_output': {
        drawEquipFrame();
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.11);
        ctx.beginPath(); ctx.arc(cx - r * 0.42, cy - r * 0.18, r * 0.24, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#F59E0B'; ctx.fillStyle = '#F59E0B';
        ctx.beginPath(); ctx.moveTo(cx - r * 0.12, cy - r * 0.18); ctx.lineTo(cx + r * 0.56, cy - r * 0.18); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + r * 0.70, cy - r * 0.18); ctx.lineTo(cx + r * 0.40, cy - r * 0.38); ctx.lineTo(cx + r * 0.40, cy + r * 0.02); ctx.closePath(); ctx.fill();
        ctx.fillStyle = ink; ctx.font = `800 ${Math.round(r * 0.38)}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('OUTPUT', cx, cy + r * 0.46);
        break;
      }
      case 'b21_magnet': {
        drawWarningTriangle(ctx, cx, cy, r);
        ctx.strokeStyle = '#111827'; ctx.lineWidth = Math.max(2.4, r * 0.16);
        ctx.beginPath();
        ctx.arc(cx, cy + r * 0.14, r * 0.28, 0, Math.PI, false);
        ctx.moveTo(cx - r * 0.28, cy + r * 0.14); ctx.lineTo(cx - r * 0.28, cy - r * 0.12);
        ctx.moveTo(cx + r * 0.28, cy + r * 0.14); ctx.lineTo(cx + r * 0.28, cy - r * 0.12);
        ctx.stroke();
        ctx.strokeStyle = '#DC2626'; ctx.lineWidth = Math.max(1.5, r * 0.08);
        ctx.beginPath(); ctx.moveTo(cx - r * 0.34, cy - r * 0.24); ctx.lineTo(cx - r * 0.18, cy - r * 0.24);
        ctx.moveTo(cx + r * 0.18, cy - r * 0.24); ctx.lineTo(cx + r * 0.34, cy - r * 0.24); ctx.stroke();
        break;
      }
      case 'b21_ground': {
        drawEquipFrame();
        ctx.strokeStyle = '#22C55E'; ctx.lineWidth = Math.max(2.2, r * 0.12);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.56); ctx.lineTo(cx, cy + r * 0.08);
        ctx.moveTo(cx - r * 0.54, cy + r * 0.08); ctx.lineTo(cx + r * 0.54, cy + r * 0.08);
        ctx.moveTo(cx - r * 0.36, cy + r * 0.32); ctx.lineTo(cx + r * 0.36, cy + r * 0.32);
        ctx.moveTo(cx - r * 0.18, cy + r * 0.54); ctx.lineTo(cx + r * 0.18, cy + r * 0.54);
        ctx.stroke();
        break;
      }
      case 'b21_fragile': {
        drawEquipFrame();
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.10);
        // Wine glass outline + crack
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.36, cy - r * 0.56);
        ctx.lineTo(cx + r * 0.36, cy - r * 0.56);
        ctx.quadraticCurveTo(cx + r * 0.36, cy + r * 0.08, cx, cy + r * 0.10);
        ctx.quadraticCurveTo(cx - r * 0.36, cy + r * 0.08, cx - r * 0.36, cy - r * 0.56);
        ctx.moveTo(cx, cy + r * 0.10); ctx.lineTo(cx, cy + r * 0.56);
        ctx.moveTo(cx - r * 0.30, cy + r * 0.56); ctx.lineTo(cx + r * 0.30, cy + r * 0.56);
        ctx.stroke();
        ctx.strokeStyle = '#EF4444'; ctx.lineWidth = Math.max(1.5, r * 0.07);
        ctx.beginPath(); ctx.moveTo(cx + r * 0.08, cy - r * 0.54); ctx.lineTo(cx - r * 0.06, cy - r * 0.28); ctx.lineTo(cx + r * 0.10, cy - r * 0.14); ctx.stroke();
        break;
      }
      case 'b21_upright': {
        drawEquipFrame();
        ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = Math.max(2.2, r * 0.12);
        [-r * 0.30, r * 0.30].forEach((dx) => {
          ctx.beginPath(); ctx.moveTo(cx + dx, cy + r * 0.34); ctx.lineTo(cx + dx, cy - r * 0.34); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx + dx, cy - r * 0.54); ctx.lineTo(cx + dx - r * 0.18, cy - r * 0.22); ctx.lineTo(cx + dx + r * 0.18, cy - r * 0.22); ctx.closePath(); ctx.fill();
        });
        ctx.beginPath(); ctx.moveTo(cx - r * 0.56, cy + r * 0.54); ctx.lineTo(cx + r * 0.56, cy + r * 0.54); ctx.stroke();
        break;
      }
      case 'b21_no_sun': {
        drawEquipFrame();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath(); ctx.arc(cx - r * 0.24, cy - r * 0.26, r * 0.20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = Math.max(1.5, r * 0.08);
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.24 + Math.cos(a) * r * 0.26, cy - r * 0.26 + Math.sin(a) * r * 0.26);
          ctx.lineTo(cx - r * 0.24 + Math.cos(a) * r * 0.36, cy - r * 0.26 + Math.sin(a) * r * 0.36);
          ctx.stroke();
        }
        // Roof shield over box
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.10);
        ctx.beginPath(); ctx.moveTo(cx - r * 0.45, cy + r * 0.24); ctx.lineTo(cx + r * 0.15, cy - r * 0.08); ctx.lineTo(cx + r * 0.65, cy + r * 0.24); ctx.stroke();
        ctx.strokeRect(cx - r * 0.15, cy + r * 0.20, r * 0.52, r * 0.38);
        break;
      }
      case 'b21_keep_dry': {
        drawEquipFrame();
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = Math.max(2, r * 0.10);
        ctx.beginPath(); ctx.arc(cx, cy + r * 0.06, r * 0.52, Math.PI, 0, false); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.46); ctx.lineTo(cx, cy + r * 0.46);
        ctx.arc(cx - r * 0.14, cy + r * 0.46, r * 0.14, 0, Math.PI, false); ctx.stroke();
        ctx.fillStyle = '#38BDF8';
        [-0.36, 0, 0.36].forEach((dx) => {
          ctx.beginPath(); ctx.arc(cx + dx * r, cy - r * 0.62, r * 0.07, 0, Math.PI * 2); ctx.fill();
        });
        break;
      }
      case 'b21_recycle': {
        drawEquipFrame();
        ctx.strokeStyle = '#16A34A'; ctx.fillStyle = '#16A34A'; ctx.lineWidth = Math.max(2.2, r * 0.13);
        for (let k = 0; k < 3; k++) {
          const a0 = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
          const a1 = a0 + 1.55;
          ctx.beginPath(); ctx.arc(cx, cy, r * 0.46, a0, a1); ctx.stroke();
          const ex = cx + Math.cos(a1) * r * 0.46;
          const ey = cy + Math.sin(a1) * r * 0.46;
          ctx.beginPath(); ctx.arc(ex, ey, r * 0.12, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'b21_no_trash': {
        drawEquipFrame();
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.09);
        ctx.strokeRect(cx - r * 0.32, cy - r * 0.30, r * 0.64, r * 0.72);
        ctx.beginPath(); ctx.moveTo(cx - r * 0.42, cy - r * 0.30); ctx.lineTo(cx + r * 0.42, cy - r * 0.30); ctx.stroke();
        ctx.strokeStyle = '#EF4444'; ctx.lineWidth = Math.max(2.4, r * 0.12);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.56, cy - r * 0.52); ctx.lineTo(cx + r * 0.56, cy + r * 0.56);
        ctx.moveTo(cx + r * 0.56, cy - r * 0.52); ctx.lineTo(cx - r * 0.56, cy + r * 0.56);
        ctx.stroke();
        break;
      }
      case 'b21_high_temp': {
        drawWarningTriangle(ctx, cx, cy, r);
        ctx.strokeStyle = '#111827'; ctx.lineWidth = Math.max(2, r * 0.11);
        [-0.24, 0, 0.24].forEach((dx) => {
          ctx.beginPath();
          ctx.moveTo(cx + dx * r, cy + r * 0.34);
          ctx.quadraticCurveTo(cx + (dx - 0.10) * r, cy + r * 0.14, cx + dx * r, cy - r * 0.02);
          ctx.quadraticCurveTo(cx + (dx + 0.10) * r, cy - r * 0.16, cx + dx * r, cy - r * 0.28);
          ctx.stroke();
        });
        ctx.beginPath(); ctx.moveTo(cx - r * 0.48, cy + r * 0.44); ctx.lineTo(cx + r * 0.48, cy + r * 0.44); ctx.stroke();
        break;
      }

      // === HÌNH 2.8 (8 BIỂN BÁO CẢNH BÁO PTN) ===
      case 'h28_flammable': {
        drawWarningTriangle(ctx, cx, cy, r);
        drawFlamePath(ctx, cx, cy + r * 0.12, r * 0.78, '#111827');
        break;
      }
      case 'h28_toxic': {
        drawWarningTriangle(ctx, cx, cy, r);
        ctx.fillStyle = '#111827'; ctx.strokeStyle = '#111827';
        ctx.beginPath(); ctx.arc(cx, cy - r * 0.04, r * 0.24, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(cx - r * 0.12, cy + r * 0.12, r * 0.24, r * 0.14);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(cx - r * 0.09, cy - r * 0.04, r * 0.06, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + r * 0.09, cy - r * 0.04, r * 0.06, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = Math.max(2, r * 0.11);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.38, cy + r * 0.20); ctx.lineTo(cx + r * 0.38, cy + r * 0.44);
        ctx.moveTo(cx + r * 0.38, cy + r * 0.20); ctx.lineTo(cx - r * 0.38, cy + r * 0.44);
        ctx.stroke();
        break;
      }
      case 'h28_corrosive': {
        drawWarningTriangle(ctx, cx, cy, r);
        ctx.strokeStyle = '#111827'; ctx.fillStyle = '#111827'; ctx.lineWidth = Math.max(1.8, r * 0.09);
        // Test tube pouring drops onto bar & hand
        ctx.beginPath(); ctx.moveTo(cx - r * 0.24, cy - r * 0.24); ctx.lineTo(cx + r * 0.06, cy - r * 0.04); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + r * 0.08, cy + r * 0.14, r * 0.07, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(cx - r * 0.44, cy + r * 0.32, r * 0.88, r * 0.12);
        break;
      }
      case 'h28_radioactive': {
        drawWarningTriangle(ctx, cx, cy, r);
        ctx.fillStyle = '#111827';
        const ry = cy + r * 0.14;
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(cx, ry);
          ctx.arc(cx, ry, r * 0.38, a - 0.45, a + 0.45);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(cx, ry, r * 0.13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(cx, ry, r * 0.08, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'h28_electric': {
        drawWarningTriangle(ctx, cx, cy, r);
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(cx + r * 0.08, cy - r * 0.38);
        ctx.lineTo(cx - r * 0.24, cy + r * 0.08);
        ctx.lineTo(cx + r * 0.02, cy + r * 0.08);
        ctx.lineTo(cx - r * 0.14, cy + r * 0.48);
        ctx.lineTo(cx + r * 0.28, cy - r * 0.04);
        ctx.lineTo(cx + r * 0.02, cy - r * 0.04);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'h28_laser': {
        drawWarningTriangle(ctx, cx, cy, r);
        const ly = cy + r * 0.14;
        ctx.strokeStyle = '#111827'; ctx.fillStyle = '#111827'; ctx.lineWidth = Math.max(1.6, r * 0.08);
        ctx.beginPath(); ctx.arc(cx - r * 0.16, ly, r * 0.10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - r * 0.16, ly); ctx.lineTo(cx + r * 0.44, ly); ctx.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.16 + Math.cos(a) * r * 0.12, ly + Math.sin(a) * r * 0.12);
          ctx.lineTo(cx - r * 0.16 + Math.cos(a) * r * 0.28, ly + Math.sin(a) * r * 0.28);
          ctx.stroke();
        }
        break;
      }
      case 'h28_no_fire': {
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.90, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.lineWidth = Math.max(3, r * 0.18); ctx.strokeStyle = '#DC2626'; ctx.stroke();
        drawFlamePath(ctx, cx, cy + r * 0.04, r * 0.78, '#111827');
        ctx.strokeStyle = '#DC2626'; ctx.lineWidth = Math.max(3, r * 0.16);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.62, cy - r * 0.62);
        ctx.lineTo(cx + r * 0.62, cy + r * 0.62);
        ctx.stroke();
        break;
      }
      case 'h28_exit': {
        drawRoundedBox(ctx, cx - r * 0.96, cy - r * 0.72, r * 1.92, r * 1.44, r * 0.16);
        ctx.fillStyle = '#15803D'; ctx.fill();
        ctx.lineWidth = Math.max(1.8, r * 0.08); ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
        // Doorway on right
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(cx + r * 0.26, cy - r * 0.50, r * 0.50, r * 1.00);
        // Running person silhouette
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(2.2, r * 0.12);
        ctx.beginPath(); ctx.arc(cx - r * 0.24, cy - r * 0.34, r * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.24, cy - r * 0.16); ctx.lineTo(cx - r * 0.32, cy + r * 0.16);
        ctx.moveTo(cx - r * 0.54, cy - r * 0.02); ctx.lineTo(cx - r * 0.24, cy - r * 0.10); ctx.lineTo(cx + r * 0.06, cy - r * 0.02);
        ctx.moveTo(cx - r * 0.32, cy + r * 0.16); ctx.lineTo(cx - r * 0.56, cy + r * 0.48);
        ctx.moveTo(cx - r * 0.32, cy + r * 0.16); ctx.lineTo(cx + r * 0.02, cy + r * 0.44);
        ctx.stroke();
        break;
      }
      default: {
        drawEquipFrame();
        break;
      }
    }
    ctx.restore();
  }

  return {
    SYMBOLS,
    getSymbol,
    getSymbolsByGroup,
    drawIcon
  };
});
