/**
 * NKPDF 2.9 iPad Edition — Full Application Controller
 * Đồng bộ 100% tính năng bản PC:
 * 1. Sắp xếp & Ẩn/Hiện công cụ trên cả BẢNG XANH và THANH CÔNG CỤ DỌC (nút ⚙ hoặc chuột phải vào công cụ).
 * 2. Thay đổi hình dạng đường cong (Parabol, Cung tròn, Sóng Sin, Hyperbol, Đường cong tự do) bằng cách
 *    kéo trực tiếp các điểm điều khiển tròn ngay khi chọn bằng Chọn/Sửa hoặc Hình động.
 * 3. Kéo 4 cạnh & 4 góc Bảng Xanh (hoặc bấm ⬓ Nửa dưới / ◨ Nửa phải) để vừa mở xem đề PDF vừa viết Bảng Xanh ở dưới.
 * 4. Tối ưu 120Hz cho trình đọc PDF trên iPad:
 *    - Kiến trúc 2 lớp Canvas mực (committed ink + active stroke canvas) -> độ trễ < 1.5ms khi viết bút Apple Pencil.
 *    - Render trang PDF thông minh theo vùng nhìn (IntersectionObserver) + Cuộn quán tính mượt (Kinetic Inertia) + Zoom 2 ngón.
 */
(function () {
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
  }

  function hydrateAllIcons() {
    if (!window.NKIcons) return;
    document.querySelectorAll('.ic[data-icon]').forEach((el) => {
      const name = el.dataset.icon;
      const dark = el.dataset.dark === '1';
      el.innerHTML = window.NKIcons.svg(name, 18, dark);
    });
  }
  hydrateAllIcons();

  let swUpdateDismissed = false;
  function showSwUpdateBanner() {
    if (swUpdateDismissed || document.getElementById('nk-sw-update-toast')) return;
    const bar = document.createElement('div');
    bar.id = 'nk-sw-update-toast';
    bar.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:999999;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:rgba(15,23,42,0.95);color:#F8FAFC;border:1px solid rgba(56,189,248,0.65);box-shadow:0 10px 28px rgba(0,0,0,0.42);font-size:12.5px;font-weight:600;';
    const txt = document.createElement('span');
    txt.textContent = '✨ Có phiên bản NKPdf mới – Cập nhật';
    const btnNow = document.createElement('button');
    btnNow.type = 'button';
    btnNow.textContent = 'Cập nhật';
    btnNow.style.cssText = 'padding:4px 10px;border-radius:7px;border:none;background:#0284C7;color:#FFF;font-weight:700;font-size:12px;cursor:pointer;';
    btnNow.addEventListener('click', () => {
      window.location.reload();
    });
    const btnDecline = document.createElement('button');
    btnDecline.type = 'button';
    btnDecline.textContent = 'Từ chối';
    btnDecline.title = 'Từ chối cập nhật và ẩn thông báo này';
    btnDecline.style.cssText = 'padding:4px 10px;border-radius:7px;border:1px solid rgba(148,163,184,0.45);background:rgba(51,65,85,0.85);color:#E2E8F0;font-weight:700;font-size:12px;cursor:pointer;';
    btnDecline.addEventListener('click', () => {
      swUpdateDismissed = true;
      bar.remove();
    });
    bar.appendChild(txt);
    bar.appendChild(btnNow);
    bar.appendChild(btnDecline);
    document.body.appendChild(bar);
  }

  if ('serviceWorker' in navigator) {
    let swReloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swReloading) return;
      if (activeWorkspace === 'rubik') {
        try {
          const rf = document.getElementById('rubik-frame');
          rf?.contentWindow?.postMessage({ type: 'nkpdf:v1:suspend', payload: {} }, window.location.origin);
        } catch (_) {}
        showSwUpdateBanner();
        return;
      }
      const hasInk = typeof state === 'object' && state && state.annots && Object.values(state.annots).some((arr) => Array.isArray(arr) && arr.length > 0);
      if (hasInk || (typeof state === 'object' && state && state.mode === 'board')) {
        // Không tự động reload khi giáo viên đang viết bảng hoặc có dữ liệu chưa lưu!
        showSwUpdateBanner();
        return;
      }
      swReloading = true;
      showSwUpdateBanner();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js?v=20270102.161920').then((reg) => {
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              showSwUpdateBanner();
            }
          });
        });
        reg.update().catch(() => {});
      }).catch(() => {});
    });
  }

  let activeWorkspace = 'document'; // 'document' | 'rubik'

  const state = {
    mode: 'pdf',
    tool: 'but',
    color: '#0066e0',
    width: 2.6,
    dashed: false,
    showGrid: false,
    showBoardGrid: true,
    palmRejection: true,
    snapPoint: false,
    snapAngle: false,
    twoPages: false,
    multiSelect: false,
    showPointDots: true,
    showLabels: true,
    hatchMode: 'diagonal',
    hatchOpacity: 0.28,
    pointCounter: 0,
    pdfTheme: 'white',
    boardTheme: 'green',
    boardGridMode: 'grid',
    boardColor: '#ffd60a',
    boardWidth: 3.2,
    // Camera Bảng xanh vô hạn (Zoom & Kéo vô hạn 4 hướng đồng bộ lưới ô ly)
    boardCam: { panX: 0, panY: 0, zoom: 1.0 },
    // Trạng thái Thước kẻ xoay 360° có hút nét bút
    ruler: { visible: false, cx: 520, cy: 320, angleDeg: 0, widthPx: 720, heightPx: 72 },
    zoom: 1.25,
    pdfDoc: null,
    pdfBytes: null,
    pdfFileName: 'Lop_Ly_Thay_Ngoc.pdf',
    pageSlots: [],
    currentPage: 1,
    totalPages: 1,
    pageRotations: {},
    annots: { board: [] },
    undoStack: { board: [] },
    redoStack: { board: [] },
    selectedIndices: [],
    activeSurfaceId: 1,
    isLivePdf: false,
    liveSlideMode: false,
    livePageGroups: {},
    liveRemoteSwipeMode: (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0),
    liveRemoteInvert: (function () { try { return localStorage.getItem('nkpdf_live_remote_invert') === '1'; } catch (_) { return false; } })(),
    liveRemoteDebug: false,
    // Trạng thái khung cửa sổ Bảng toàn màn hình (phủ kín 100% từ mép trên tới đáy, không hở thanh xanh hay dải trống đáy)
    bxRect: {
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
      isFullscreen: true
    }
  };

  const surfaces = {};
  const statusLabel = document.getElementById('NhanThongBao');
  const toastBanner = document.getElementById('ToastBanner');
  const pdfHolder = document.getElementById('PdfPagesHolder');
  const pdfScroll = document.getElementById('KhungDocPdf');
  const thumbList = document.getElementById('ThumbnailList');
  const bxWindow = document.getElementById('CuaSoBangXanh');
  const bxWrap = document.getElementById('BangXanhCanvasWrap');
  const bxGridCanvas = document.getElementById('bx-grid-canvas');
  const bxInkCanvas = document.getElementById('bx-ink-canvas');
  const bxActiveCanvas = document.getElementById('bx-active-canvas');
  const bxBottomBar = document.getElementById('ThanhDayBangXanh');
  const geomToolbar = document.getElementById('ThanhDungHinh');
  const geomGuide = document.getElementById('GeomGuideText');
  const geomSubmenu = document.getElementById('GeomSubmenuBar');

  let toastTimer = null;
  let lastPenActivityTs = 0;
  let isPenActiveDown = false;
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') {
      lastPenActivityTs = performance.now();
      isPenActiveDown = true;
    }
  }, true);
  const _endPenGlobal = (e) => {
    if (e.pointerType === 'pen') {
      lastPenActivityTs = performance.now();
      isPenActiveDown = false;
    }
  };
  window.addEventListener('pointerup', _endPenGlobal, true);
  window.addEventListener('pointercancel', _endPenGlobal, true);

  function isValidFingerTouch(t) {
    if (!t) return false;
    if (t.touchType === 'stylus') return false;
    if ((t.radiusX || 0) > 65 || (t.radiusY || 0) > 65) return false;
    return true;
  }
  function isValidFingerPointer(e) {
    if (!e || e.pointerType !== 'touch') return false;
    if ((e.width || 0) > 84 || (e.height || 0) > 84) return false;
    if (isPenActiveDown || (performance.now() - lastPenActivityTs < 250)) return false;
    return true;
  }
  function notify(msg, showPopup = true) {
    if (statusLabel) statusLabel.textContent = msg;
    if (geomGuide && !geomToolbar.classList.contains('hidden')) geomGuide.innerHTML = msg;
    if (showPopup && toastBanner && state.mode !== 'board') {
      toastBanner.textContent = msg;
      toastBanner.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), 2300);
    }
  }

  function activeColor() { return state.mode === 'board' ? state.boardColor : state.color; }
  function activeWidth() { return state.mode === 'board' ? state.boardWidth : state.width; }
  function activeSid() { return state.mode === 'board' ? 'board' : state.activeSurfaceId; }

  function ensureStacks(sid) {
    if (!state.annots[sid]) state.annots[sid] = [];
    if (!state.undoStack[sid]) state.undoStack[sid] = [];
    if (!state.redoStack[sid]) state.redoStack[sid] = [];
  }

  function serializeAnnotList(list) {
    return (list || []).map((o) => {
      if (o && (o.isMeasurementLab || o.type === 'measurement_lab') && typeof NKMeasurementLab !== 'undefined' && NKMeasurementLab.serialize) {
        return NKMeasurementLab.serialize(o);
      }
      if (o && (o.isKinematicsLab || o.type === 'kinematics_lab') && typeof NKKinematicsLab !== 'undefined' && NKKinematicsLab.serialize) {
        return NKKinematicsLab.serialize(o);
      }
      if (o && (o.isOscWaveLab || o.type === 'osc_wave_lab') && typeof NKOscWaveLab !== 'undefined' && NKOscWaveLab.serialize) {
        return NKOscWaveLab.serialize(o);
      }
      if (o && (o.isVL12Lab || o.type === 'vl12_lab') && typeof NKVL12Lab !== 'undefined' && NKVL12Lab.serialize) {
        return NKVL12Lab.serialize(o);
      }
      return JSON.parse(JSON.stringify(o));
    });
  }

  function restoreAnnotList(list) {
    return (list || []).map((o) => {
      if (o && (o.isMeasurementLab || o.type === 'measurement_lab') && typeof NKMeasurementLab !== 'undefined' && NKMeasurementLab.restore) {
        return NKMeasurementLab.restore(o);
      }
      if (o && (o.isKinematicsLab || o.type === 'kinematics_lab') && typeof NKKinematicsLab !== 'undefined' && NKKinematicsLab.restore) {
        return NKKinematicsLab.restore(o);
      }
      if (o && (o.isOscWaveLab || o.type === 'osc_wave_lab') && typeof NKOscWaveLab !== 'undefined' && NKOscWaveLab.restore) {
        return NKOscWaveLab.restore(o);
      }
      if (o && (o.isVL12Lab || o.type === 'vl12_lab') && typeof NKVL12Lab !== 'undefined' && NKVL12Lab.restore) {
        return NKVL12Lab.restore(o);
      }
      return JSON.parse(JSON.stringify(o));
    });
  }

  function syncPhysCtrlPanelAfterListChange(sid) {
    if (!physCtrlTarget || physCtrlTarget.sid !== sid) return;
    const list = state.annots[sid] || [];
    if (list.includes(physCtrlTarget.obj)) {
      renderPhysCtrlPanel();
      return;
    }
    const targetId = physCtrlTarget.obj && physCtrlTarget.obj.id;
    const matched = targetId ? list.find((o) => o && o.id === targetId) : null;
    if (matched) {
      physCtrlTarget.obj = matched;
      renderPhysCtrlPanel();
    } else {
      closePhysCtrlPanel();
    }
  }

  function pushUndo(sid) {
    ensureStacks(sid);
    state.undoStack[sid].push(serializeAnnotList(state.annots[sid]));
    if (state.undoStack[sid].length > 50) state.undoStack[sid].shift();
    state.redoStack[sid] = [];
  }

  function performUndo() {
    const sid = activeSid();
    ensureStacks(sid);
    if (!state.undoStack[sid].length) {
      notify('Không còn thao tác để hoàn tác.');
      return;
    }
    state.redoStack[sid].push(serializeAnnotList(state.annots[sid]));
    state.annots[sid] = restoreAnnotList(state.undoStack[sid].pop());
    state.selectedIndices = [];
    syncPhysCtrlPanelAfterListChange(sid);
    redrawSurface(sid);
    notify('↩ Đã hoàn tác (Ctrl+Z)');
  }

  function performRedo() {
    const sid = activeSid();
    ensureStacks(sid);
    if (!state.redoStack[sid].length) {
      notify('Không còn thao tác để làm lại.');
      return;
    }
    state.undoStack[sid].push(serializeAnnotList(state.annots[sid]));
    state.annots[sid] = restoreAnnotList(state.redoStack[sid].pop());
    state.selectedIndices = [];
    syncPhysCtrlPanelAfterListChange(sid);
    redrawSurface(sid);
    notify('↪ Đã làm lại (Ctrl+Y)');
  }

  function deleteSelected() {
    const sid = activeSid();
    ensureStacks(sid);
    if (!state.selectedIndices.length) return;
    pushUndo(sid);
    const rem = new Set(state.selectedIndices);
    state.annots[sid] = state.annots[sid].filter((_, idx) => !rem.has(idx));
    state.selectedIndices = [];
    syncPhysCtrlPanelAfterListChange(sid);
    redrawSurface(sid);
    notify('🗑️ Đã xóa đối tượng đã chọn.');
  }

  function cloneObjectsWithNewIds(rawObjs, dx, dy) {
    const gidMap = new Map();
    const idMap = new Map();
    const copies = rawObjs.map((raw) => {
      if (raw && (raw.isMeasurementLab || raw.type === 'measurement_lab') && typeof NKMeasurementLab !== 'undefined' && NKMeasurementLab.cloneForDuplicate) {
        const cloned = NKMeasurementLab.cloneForDuplicate(raw, 0, 0);
        if (raw.id && cloned && cloned.id) idMap.set(raw.id, cloned.id);
        return cloned;
      }
      if (raw && (raw.isKinematicsLab || raw.type === 'kinematics_lab') && typeof NKKinematicsLab !== 'undefined' && NKKinematicsLab.cloneForDuplicate) {
        const cloned = NKKinematicsLab.cloneForDuplicate(raw, 0, 0);
        if (raw.id && cloned && cloned.id) idMap.set(raw.id, cloned.id);
        return cloned;
      }
      if (raw && (raw.isOscWaveLab || raw.type === 'osc_wave_lab') && typeof NKOscWaveLab !== 'undefined' && NKOscWaveLab.cloneForDuplicate) {
        const cloned = NKOscWaveLab.cloneForDuplicate(raw, 0, 0);
        if (raw.id && cloned && cloned.id) idMap.set(raw.id, cloned.id);
        return cloned;
      }
      if (raw && (raw.isVL12Lab || raw.type === 'vl12_lab') && typeof NKVL12Lab !== 'undefined' && NKVL12Lab.cloneForDuplicate) {
        const cloned = NKVL12Lab.cloneForDuplicate(raw, 0, 0);
        if (raw.id && cloned && cloned.id) idMap.set(raw.id, cloned.id);
        return cloned;
      }
      const copy = JSON.parse(JSON.stringify(raw));
      if (copy.id) {
        const nextId = 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        idMap.set(copy.id, nextId);
        copy.id = nextId;
      }
      if (copy.geomId) copy.geomId = 'g_' + Math.random().toString(36).slice(2, 10);
      if (copy.groupId) {
        if (!gidMap.has(copy.groupId)) gidMap.set(copy.groupId, 'grp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
        copy.groupId = gidMap.get(copy.groupId);
      }
      return copy;
    });
    const remapRef = (r) => {
      if (r && r.id && idMap.has(r.id)) r.id = idMap.get(r.id);
    };
    copies.forEach((copy) => {
      remapRef(copy.p1Ref);
      remapRef(copy.p2Ref);
      remapRef(copy.centerRef);
      remapRef(copy.onObjRef);
      if (Array.isArray(copy.vertexRefs)) copy.vertexRefs.forEach(remapRef);
      if (copy.shapeCenterRef && copy.shapeCenterRef.hostId && idMap.has(copy.shapeCenterRef.hostId)) {
        copy.shapeCenterRef.hostId = idMap.get(copy.shapeCenterRef.hostId);
      }
      NKInkEngine.translateObject(copy, dx, dy);
    });
    return copies;
  }

  function duplicateSelected() {
    const sid = activeSid();
    ensureStacks(sid);
    if (!state.selectedIndices.length) {
      notify('💡 Hãy chọn ít nhất 1 nét hoặc hình rồi bấm Nhân bản.');
      return;
    }
    const list = state.annots[sid] || [];
    const valid = state.selectedIndices.filter((idx) => idx >= 0 && idx < list.length && list[idx]);
    if (!valid.length) return;
    pushUndo(sid);
    const offset = sid === 'board' ? (24 / Math.max(0.25, state.boardCam.zoom)) : 24;
    const copies = cloneObjectsWithNewIds(valid.map((idx) => list[idx]), offset, offset);
    const newIndices = [];
    for (const copy of copies) {
      list.push(copy);
      newIndices.push(list.length - 1);
    }
    state.selectedIndices = newIndices;
    redrawSurface(sid);
    notify(`📋 Đã nhân bản ${newIndices.length} đối tượng — kéo để đặt vị trí mới.`);
  }

  function getSelectionBox(list, indices) {
    if (!indices || !indices.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const idx of indices) {
      const obj = list[idx];
      if (!obj) continue;
      const b = NKInkEngine.getObjectBBox(obj);
      if (b.x0 < x0) x0 = b.x0;
      if (b.y0 < y0) y0 = b.y0;
      if (b.x1 > x1) x1 = b.x1;
      if (b.y1 > y1) y1 = b.y1;
    }
    if (!isFinite(x0)) return null;
    // Đệm 18px để 8 ô vuông co dãn khung bao tách biệt rõ ràng bên ngoài các điểm điều khiển đường cong
    return { x0: x0 - 18, y0: y0 - 18, x1: x1 + 18, y1: y1 + 18 };
  }

  function getResizeHandles(box) {
    const mx = (box.x0 + box.x1) * 0.5, my = (box.y0 + box.y1) * 0.5;
    return [
      { id: 'nw', x: box.x0, y: box.y0 },
      { id: 'n',  x: mx,     y: box.y0 },
      { id: 'ne', x: box.x1, y: box.y0 },
      { id: 'e',  x: box.x1, y: my     },
      { id: 'se', x: box.x1, y: box.y1 },
      { id: 's',  x: mx,     y: box.y1 },
      { id: 'sw', x: box.x0, y: box.y1 },
      { id: 'w',  x: box.x0, y: my     }
    ];
  }

  function getRotateHandle(box) {
    return { x: (box.x0 + box.x1) * 0.5, y: box.y0 - 28 };
  }

  // ============================================================================
  // KIẾN TRÚC 2 LỚP CANVAS MỰC (LAYER 1: COMMITTED INK, LAYER 2: ACTIVE STROKE 120HZ)
  // Hỗ trợ Camera Vô Hạn (panX, panY, zoom) cho Bảng Xanh ('board')
  // ============================================================================
  function applySurfaceTransform(ctx, sid, dpr) {
    if (sid === 'board') {
      const cam = state.boardCam;
      ctx.setTransform(dpr * cam.zoom, 0, 0, dpr * cam.zoom, dpr * cam.panX, dpr * cam.panY);
    } else {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function updateBoardCameraHud() {
    const badge = document.getElementById('bx-hud-reset');
    if (!badge) return;
    const zPct = Math.round(state.boardCam.zoom * 100);
    const ox = Math.round(-state.boardCam.panX / state.boardCam.zoom);
    const oy = Math.round(-state.boardCam.panY / state.boardCam.zoom);
    badge.textContent = `${zPct}% • (${ox},${oy})`;
  }

  function redrawActiveLayer(sid) {
    const surf = surfaces[sid];
    if (!surf || !surf.activeCanvas) return;
    const { activeCanvas, dpr, cssWidth, cssHeight } = surf;
    const ctx = activeCanvas.getContext('2d');
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    applySurfaceTransform(ctx, sid, dpr);

    if (surf.previewObj) {
      NKInkEngine.drawObject(ctx, surf.previewObj, state.showPointDots, state.showLabels);
    }

    if (surf.marqueeBox) {
      const m = surf.marqueeBox;
      const isErase = state.tool === 'xoa_vung_but';
      const isEnclosed = !isErase && Boolean(m.enclosed);
      ctx.strokeStyle = isErase ? '#E11D48' : (isEnclosed ? '#0284C7' : '#10B981');
      ctx.fillStyle = isErase ? 'rgba(225, 29, 72, 0.12)' : (isEnclosed ? 'rgba(2, 132, 199, 0.14)' : 'rgba(16, 185, 129, 0.12)');
      ctx.lineWidth = 1.6;
      ctx.setLineDash(isEnclosed ? [] : [6, 4]);
      ctx.fillRect(m.x, m.y, m.w, m.h);
      ctx.strokeRect(m.x, m.y, m.w, m.h);
      ctx.setLineDash([]);
    }

    if (surf.snapBadge) {
      const sb = surf.snapBadge;
      ctx.strokeStyle = '#10B981';
      ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sb.x, sb.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
      const tw = ctx.measureText(sb.label).width + 12;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.92)';
      ctx.fillRect(sb.x + 10, sb.y - 22, tw, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(sb.label, sb.x + 16, sb.y - 9);
    }

    const redPts = [];
    if (Array.isArray(surf.pickedPoints)) redPts.push(...surf.pickedPoints);
    if (surf.activeVertexHighlight) redPts.push(surf.activeVertexHighlight);
    if (activeSid() === sid && Array.isArray(state.selectedIndices)) {
      const listPts = state.annots[sid] || [];
      for (const sIdx of state.selectedIndices) {
        const sObj = listPts[sIdx];
        if (sObj && !sObj.hidden && sObj.type === 'diem') {
          if (!redPts.some((rp) => Math.hypot(rp.x - sObj.x, rp.y - sObj.y) < 1)) {
            redPts.push({ x: sObj.x, y: sObj.y });
          }
        }
      }
    }
    for (const rp of redPts) {
      ctx.save();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    if (typeof tvVidActiveDirty !== 'undefined' && typeof tvStreamMode !== 'undefined' && tvStreamMode !== 'vector') {
      tvVidActiveDirty = true;
    }
  }

  const oscLoopTimers = {};
  function ensureOscillationLoop(sid) {
    if (oscLoopTimers[sid]) return;
    let lastTs = performance.now();
    const step = (ts) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const list = state.annots[sid] || [];
      let anyRunning = false;
      for (const obj of list) {
        if (!obj || obj.hidden || (!obj.isOscillating && !obj.isRunning)) continue;
        const speed = typeof obj.oscSpeed === 'number' ? obj.oscSpeed : 1.0;
        const omega = 2.6 * speed;
        if (obj.isProjectileLab && obj.isRunning) {
          const stillGoing = (typeof NKInkEngine !== 'undefined' && NKInkEngine.stepProjectileLab)
            ? NKInkEngine.stepProjectileLab(obj, dt * speed)
            : false;
          if (stillGoing) anyRunning = true;
          else if (physCtrlTarget && physCtrlTarget.obj === obj) setTimeout(renderPhysCtrlPanel, 0);
        } else if (obj.isDynamicsLab && obj.isRunning) {
          const stillGoing = (typeof NKDynamicsLab !== 'undefined' && NKDynamicsLab.step)
            ? NKDynamicsLab.step(obj, dt * speed)
            : false;
          if (stillGoing) anyRunning = true;
          else if (physCtrlTarget && physCtrlTarget.obj === obj) setTimeout(renderPhysCtrlPanel, 0);
        } else if (obj.isMeasurementLab && obj.isRunning) {
          const stillGoing = (typeof NKMeasurementLab !== 'undefined' && NKMeasurementLab.step)
            ? NKMeasurementLab.step(obj, dt * speed)
            : false;
          if (stillGoing) anyRunning = true;
          else if (physCtrlTarget && physCtrlTarget.obj === obj) setTimeout(renderPhysCtrlPanel, 0);
        } else if (obj.isKinematicsLab && obj.isRunning) {
          const stillGoing = (typeof NKKinematicsLab !== 'undefined' && NKKinematicsLab.step)
            ? NKKinematicsLab.step(obj, dt)
            : false;
          if (stillGoing && obj.isRunning) anyRunning = true;
          else if (physCtrlTarget && physCtrlTarget.obj === obj) setTimeout(renderPhysCtrlPanel, 0);
        } else if (obj.isOscWaveLab && obj.isRunning) {
          const stillGoing = (typeof NKOscWaveLab !== 'undefined' && NKOscWaveLab.step)
            ? NKOscWaveLab.step(obj, dt)
            : false;
          if (stillGoing && obj.isRunning) anyRunning = true;
          else if (physCtrlTarget && physCtrlTarget.obj === obj) setTimeout(renderPhysCtrlPanel, 0);
        } else if (obj.isVL12Lab && obj.isRunning) {
          const stillGoing = (typeof NKVL12Lab !== 'undefined' && NKVL12Lab.step)
            ? NKVL12Lab.step(obj, dt)
            : false;
          if (stillGoing && obj.isRunning) anyRunning = true;
          else if (physCtrlTarget && physCtrlTarget.obj === obj) setTimeout(renderPhysCtrlPanel, 0);
        } else if (obj.isNewtonLab && obj.isRunning) {
          const stillGoing = (typeof NKInkEngine !== 'undefined' && NKInkEngine.stepNewtonLab)
            ? NKInkEngine.stepNewtonLab(obj, dt * speed)
            : false;
          if (stillGoing) anyRunning = true;
          else if (physCtrlTarget && physCtrlTarget.obj === obj) setTimeout(renderPhysCtrlPanel, 0);
        } else if (obj.isPendulum) {
          anyRunning = true;
          const amp = typeof obj.ampAlphaRad === 'number' ? Math.max(0.15, obj.ampAlphaRad) : (28 * Math.PI) / 180;
          obj._oscPhase = (typeof obj._oscPhase === 'number' ? obj._oscPhase : 0) + omega * dt;
          obj.alphaRad = amp * Math.cos(obj._oscPhase);
        } else if (obj.isSpringOscillator) {
          anyRunning = true;
          const amp = typeof obj._oscAmp === 'number' ? Math.max(0.3, obj._oscAmp) : 1.0;
          obj._oscPhase = (typeof obj._oscPhase === 'number' ? obj._oscPhase : 0) + omega * dt;
          obj.dispRatio = amp * Math.cos(obj._oscPhase);
        }
      }
      if (!anyRunning) {
        delete oscLoopTimers[sid];
        return;
      }
      redrawSurface(sid);
      if (physCtrlTarget && physCtrlTarget.sid === sid && physCtrlTarget.obj && physCtrlTarget.obj.isRunning && physCtrlPanelEl && physCtrlPanelEl.style.display !== 'none') {
        const nowScrub = performance.now();
        if (!physCtrlPanelEl._lastScrubSync || nowScrub - physCtrlPanelEl._lastScrubSync >= 90) {
          physCtrlPanelEl._lastScrubSync = nowScrub;
          const scrubWrap = physCtrlPanelEl.querySelector('[data-nk-time-scrubber="1"]');
          const scrubInp = scrubWrap && scrubWrap.querySelector('input[type="range"]');
          if (scrubInp && document.activeElement !== scrubInp) {
            const curT = typeof physCtrlTarget.obj.time === 'number' ? physCtrlTarget.obj.time : 0;
            scrubInp.value = String(Number(curT.toFixed(3)));
            const valSpan = scrubWrap.querySelector('[data-val-span="1"]');
            if (valSpan) valSpan.textContent = `${curT.toFixed(2)} s`;
          }
        }
      }
      oscLoopTimers[sid] = requestAnimationFrame(step);
    };
    oscLoopTimers[sid] = requestAnimationFrame(step);
  }

  // Bảng điều khiển độc lập, gọn gàng cho Vật lí (Con lắc đơn, Con lắc lò xo, Đồ thị Sin/Cos, VL10–11–12)
  let physCtrlTarget = null; // { sid, obj }
  let physCtrlPanelEl = null;
  const PHYS_HORIZ_KEY = 'nkpdf_phys_panel_horiz_v1';
  let physPanelHoriz = false;
  try { physPanelHoriz = localStorage.getItem(PHYS_HORIZ_KEY) === '1'; } catch (_) {}

  function positionPhysCtrlPanel(el, obj, sid) {
    if (!el) return;
    const isLab = Boolean(obj && (obj.isDynamicsLab || obj.isMeasurementLab || obj.isKinematicsLab || obj.isOscWaveLab || obj.isVL12Lab));
    el.classList.toggle('nk-phys-horiz', physPanelHoriz);
    if (!physPanelHoriz) {
      el.style.maxWidth = '';
      el.style.width = isLab ? '296px' : '258px';
      if (!el.dataset.userDragged) {
        el.style.top = '76px';
        el.style.right = '18px';
        el.style.left = 'auto';
        el.style.bottom = 'auto';
      }
      return;
    }
    // Chế độ NGANG 2 dòng gọn cho iPad: đặt ngay bên dưới khung mô phỏng (hoặc sát đáy màn hình)
    let placedLeft = 10;
    let placedTop = Math.max(66, window.innerHeight - 92);
    if (obj && typeof obj.x === 'number' && typeof obj.y === 'number' && typeof obj.w === 'number' && typeof obj.h === 'number') {
      const surf = surfaces[sid];
      if (sid === 'board' && bxInkCanvas) {
        const br = bxInkCanvas.getBoundingClientRect();
        const zoom = (state.boardCam && state.boardCam.zoom) || 1;
        const panX = (state.boardCam && state.boardCam.panX) || 0;
        const panY = (state.boardCam && state.boardCam.panY) || 0;
        const sx = br.left + obj.x * zoom + panX;
        const sbot = br.top + (obj.y + obj.h) * zoom + panY;
        placedLeft = Math.max(8, Math.min(window.innerWidth - 460, Math.round(sx)));
        if (sbot + 92 < window.innerHeight) {
          placedTop = Math.max(66, Math.round(sbot + 8));
        }
      } else if (surf && surf.wrap) {
        const wr = surf.wrap.getBoundingClientRect();
        const sx = wr.left + obj.x;
        const sbot = wr.top + obj.y + obj.h;
        placedLeft = Math.max(8, Math.min(window.innerWidth - 460, Math.round(sx)));
        if (sbot + 92 < window.innerHeight) {
          placedTop = Math.max(66, Math.round(sbot + 8));
        }
      }
    }
    el.style.width = 'auto';
    el.style.maxWidth = Math.max(320, window.innerWidth - 16) + 'px';
    if (!el.dataset.userDragged) {
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.left = placedLeft + 'px';
      el.style.top = Math.min(Math.max(66, placedTop), Math.max(66, window.innerHeight - 90)) + 'px';
    }
  }

  function clampPhysCtrlPanelToViewport(el) {
    if (!el || el.style.display === 'none') return;
    if (el.style.left && el.style.left !== 'auto') {
      const rect = el.getBoundingClientRect();
      const maxL = Math.max(6, window.innerWidth - rect.width - 6);
      const maxT = Math.max(6, window.innerHeight - Math.min(rect.height, window.innerHeight - 16) - 6);
      const nextL = Math.max(6, Math.min(maxL, rect.left));
      const nextT = Math.max(6, Math.min(maxT, rect.top));
      el.style.left = Math.round(nextL) + 'px';
      el.style.top = Math.round(nextT) + 'px';
    }
  }

  function ensurePhysCtrlPanel() {
    if (physCtrlPanelEl) return physCtrlPanelEl;
    const el = document.createElement('div');
    el.id = 'nk-physics-ctrl-panel';
    el.style.cssText = [
      'position:fixed', 'top:76px', 'right:18px', 'width:258px', 'z-index:10050',
      'background:rgba(15, 23, 42, 0.94)', 'backdrop-filter:blur(10px)',
      'color:#F8FAFC', 'border:1px solid rgba(148,163,184,0.38)', 'border-radius:12px',
      'box-shadow:0 12px 30px rgba(0,0,0,0.40)', 'font-family:system-ui,-apple-system,sans-serif',
      'font-size:12.5px', 'display:none', 'user-select:none', 'overflow:hidden',
      'touch-action:manipulation'
    ].join(';');

    // Cô lập hoàn toàn sự kiện trong bảng điều khiển để KHÔNG bao giờ rò sang canvas / document
    ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick', 'wheel'].forEach((evName) => {
      el.addEventListener(evName, (ev) => { ev.stopPropagation(); });
    });

    // Header cố định (không bị hủy DOM khi bấm nút bên trong -> tránh giật/cuộn/đóng nhầm)
    const hdr = document.createElement('div');
    hdr.className = 'nk-phys-ctrl-hdr';
    hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:rgba(30,41,59,0.96);border-bottom:1px solid rgba(148,163,184,0.22);cursor:move;font-weight:700;font-size:12.5px;touch-action:none;';
    const titleSpan = document.createElement('span');
    titleSpan.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    hdr.appendChild(titleSpan);

    const btnHideData = document.createElement('button');
    btnHideData.type = 'button';
    btnHideData.id = 'nk-phys-btn-databox';
    btnHideData.textContent = '📊 Ẩn số liệu';
    btnHideData.title = 'Ẩn / Hiện bảng số liệu trên hình mô phỏng';
    btnHideData.style.cssText = 'flex:none;height:26px;padding:0 7px;border-radius:6px;background:rgba(148,163,184,0.16);border:1px solid rgba(148,163,184,0.38);color:#F1F5F9;font-size:11px;font-weight:700;cursor:pointer;line-height:1;display:flex;align-items:center;justify-content:center;white-space:nowrap;';
    btnHideData.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); });
    btnHideData.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (!physCtrlTarget || !physCtrlTarget.obj) return;
      const tObj = physCtrlTarget.obj;
      const currentlyHidden = tObj.hideDataBox !== false;
      tObj.hideDataBox = !currentlyHidden;
      const nowHidden = tObj.hideDataBox !== false;
      btnHideData.textContent = nowHidden ? '📊 Hiện số liệu' : '📊 Ẩn số liệu';
      btnHideData.style.background = nowHidden ? 'rgba(217,119,6,0.45)' : 'rgba(148,163,184,0.16)';
      btnHideData.style.borderColor = nowHidden ? '#F59E0B' : 'rgba(148,163,184,0.38)';
      if (typeof redrawSurface === 'function') redrawSurface(physCtrlTarget.sid);
    });
    hdr.appendChild(btnHideData);

    const btnOrient = document.createElement('button');
    btnOrient.type = 'button';
    btnOrient.textContent = physPanelHoriz ? '⬍ Dọc' : '⬌ Ngang';
    btnOrient.title = 'Chuyển bảng điều khiển Ngang / Dọc';
    btnOrient.style.cssText = 'flex:none;height:26px;padding:0 8px;border-radius:6px;background:rgba(2,132,199,0.28);border:1px solid rgba(56,189,248,0.45);color:#E0F2FE;font-size:11px;font-weight:700;cursor:pointer;line-height:1;display:flex;align-items:center;justify-content:center;white-space:nowrap;';
    btnOrient.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); });
    btnOrient.addEventListener('click', (ev) => {
      ev.stopPropagation();
      physPanelHoriz = !physPanelHoriz;
      try { localStorage.setItem(PHYS_HORIZ_KEY, physPanelHoriz ? '1' : '0'); } catch (_) {}
      delete el.dataset.userDragged;
      btnOrient.textContent = physPanelHoriz ? '⬍ Dọc' : '⬌ Ngang';
      document.querySelectorAll('.nk-horiz-popover').forEach((p) => p.remove());
      if (physCtrlTarget && physCtrlTarget.obj) {
        renderPhysCtrlPanel();
      }
    });
    hdr.appendChild(btnOrient);

    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.textContent = '✕';
    btnClose.title = 'Đóng bảng điều khiển';
    btnClose.style.cssText = 'flex:none;width:26px;height:26px;border-radius:6px;background:rgba(148,163,184,0.14);border:none;color:#CBD5E1;font-size:13px;cursor:pointer;padding:0;line-height:1;display:flex;align-items:center;justify-content:center;';
    btnClose.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); });
    btnClose.addEventListener('click', (ev) => { ev.stopPropagation(); closePhysCtrlPanel(); });
    hdr.appendChild(btnClose);
    el.appendChild(hdr);

    // Kéo thả di chuyển bảng điều khiển
    hdr.addEventListener('pointerdown', (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('button')) return;
      ev.preventDefault();
      const rect = el.getBoundingClientRect();
      const ox = ev.clientX - rect.left, oy = ev.clientY - rect.top;
      el.style.right = 'auto';
      el.style.left = rect.left + 'px';
      el.style.top = rect.top + 'px';
      const onMove = (mv) => {
        el.dataset.userDragged = '1';
        el.style.left = Math.max(6, Math.min(window.innerWidth - el.offsetWidth - 6, mv.clientX - ox)) + 'px';
        el.style.top = Math.max(6, Math.min(window.innerHeight - el.offsetHeight - 6, mv.clientY - oy)) + 'px';
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    const body = document.createElement('div');
    body.className = 'nk-phys-ctrl-body';
    body.style.cssText = 'padding:10px;display:flex;flex-direction:column;gap:9px;max-height:calc(100vh - 135px);overflow-y:auto;';
    el.appendChild(body);

    el._titleSpan = titleSpan;
    el._bodyEl = body;
    el._btnOrient = btnOrient;
    el._btnHideData = btnHideData;
    document.body.appendChild(el);
    physCtrlPanelEl = el;
    return el;
  }

  function closePhysCtrlPanel() {
    document.querySelectorAll('.nk-horiz-popover').forEach((p) => p.remove());
    document.querySelectorAll('.nk-horiz-customizer-backdrop').forEach((p) => p.remove());
    if (physCtrlPanelEl) physCtrlPanelEl.style.display = 'none';
    physCtrlTarget = null;
  }

  function shortPhysParamLabel(raw) {
    const t = String(raw || '').replace(/\([^)]*\)/g, '').trim();
    if (!t) return 'x';
    if (/tốc độ/i.test(t)) return 'Tốc độ';
    const symMatch = t.match(/([A-Za-zα-ωΑ-ΩΔφθλμω][₀₁₂₀-₉a-zA-Z0-9]*)\s*$/);
    if (symMatch && symMatch[1].length <= 4) return symMatch[1];
    return t.length > 10 ? t.slice(0, 9).trim() + '…' : t;
  }

  function getPhysTemplateModelKey(obj) {
    if (!obj) return 'default';
    return String(obj.modelKey || obj.simId || obj.shapeId || obj.type || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  function openPhysTemplatePopover(anchorBtn, obj, title) {
    const existing = document.querySelector('.nk-horiz-popover.nk-tpl-popover');
    if (existing) { existing.remove(); return; }
    document.querySelectorAll('.nk-horiz-popover').forEach((p) => p.remove());

    const mKey = getPhysTemplateModelKey(obj);
    const activeStorageKey = `nkpdf_phys_tpl_active_v1:${mKey}`;
    const slotKey = (s) => `nkpdf_phys_tpl_v1:${mKey}:slot${s}`;
    const readSlot = (s) => { try { return localStorage.getItem(slotKey(s)) || ''; } catch (_) { return ''; } };
    const writeSlot = (s, val) => { try { localStorage.setItem(slotKey(s), val); } catch (_) {} };
    let curSlot = 1;
    try {
      const saved = parseInt(localStorage.getItem(activeStorageKey) || '1', 10);
      if (saved >= 1 && saved <= 4) curSlot = saved;
    } catch (_) {}

    const pop = document.createElement('div');
    pop.className = 'nk-horiz-popover nk-tpl-popover';
    pop.style.cssText = 'width:348px;max-width:calc(100vw - 16px);padding:10px;display:flex;flex-direction:column;gap:8px;z-index:9999;';
    ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown', 'keyup', 'keypress'].forEach((evN) => {
      pop.addEventListener(evN, (ev) => ev.stopPropagation());
    });

    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;';
    const hTitle = document.createElement('span');
    hTitle.style.cssText = 'font-weight:800;font-size:12px;color:#FACC15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    hTitle.textContent = `📝 Mẫu làm bài${title ? ' — ' + title : ''}`;
    const saveBadge = document.createElement('span');
    saveBadge.style.cssText = 'font-size:10.5px;font-weight:700;color:#4ADE80;white-space:nowrap;';
    saveBadge.textContent = '✓ Tự động lưu';
    hdr.appendChild(hTitle);
    hdr.appendChild(saveBadge);
    pop.appendChild(hdr);

    const tabsRow = document.createElement('div');
    tabsRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;';
    const tabBtns = [];

    const ta = document.createElement('textarea');
    ta.rows = 6;
    ta.placeholder = 'Thầy viết mẫu làm bài, các bước giải hoặc công thức gợi ý tại đây...\n(Hệ thống tự động lưu ngay khi thầy gõ)';
    ta.style.cssText = 'width:100%;min-height:118px;resize:vertical;border-radius:7px;border:1px solid rgba(148,163,184,0.4);background:#0F172A;color:#F8FAFC;padding:8px;font-size:12.5px;line-height:1.45;font-family:inherit;outline:none;';

    const syncTabs = () => {
      tabBtns.forEach((b, idx) => {
        const s = idx + 1;
        const hasTxt = readSlot(s).trim().length > 0;
        const isAct = s === curSlot;
        b.textContent = `Mẫu ${s}${hasTxt ? ' •' : ''}`;
        b.style.background = isAct ? '#0284C7' : '#334155';
        b.style.borderColor = isAct ? '#38BDF8' : 'rgba(148,163,184,0.4)';
        b.style.color = isAct ? '#FFFFFF' : '#E2E8F0';
      });
    };

    for (let s = 1; s <= 4; s++) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = 'nk-horiz-btn';
      tb.style.cssText = 'justify-content:center;font-weight:700;font-size:11px;padding:4px 6px;';
      tb.addEventListener('click', (ev) => {
        ev.stopPropagation();
        curSlot = s;
        try { localStorage.setItem(activeStorageKey, String(curSlot)); } catch (_) {}
        ta.value = readSlot(curSlot);
        syncTabs();
        ta.focus();
      });
      tabBtns.push(tb);
      tabsRow.appendChild(tb);
    }
    pop.appendChild(tabsRow);

    ta.value = readSlot(curSlot);
    syncTabs();

    let saveTimer = null;
    ta.addEventListener('input', () => {
      saveBadge.textContent = '⏳ Đang lưu...';
      saveBadge.style.color = '#FACC15';
      writeSlot(curSlot, ta.value);
      syncTabs();
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        saveBadge.textContent = '✓ Đã tự lưu';
        saveBadge.style.color = '#4ADE80';
      }, 180);
    });
    pop.appendChild(ta);

    const foot = document.createElement('div');
    foot.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;';
    const bClear = document.createElement('button');
    bClear.type = 'button';
    bClear.className = 'nk-horiz-btn';
    bClear.textContent = '🗑 Xóa mẫu';
    bClear.style.background = 'rgba(220,38,38,0.28)';
    bClear.style.borderColor = 'rgba(248,113,113,0.5)';
    bClear.addEventListener('click', (ev) => {
      ev.stopPropagation();
      ta.value = '';
      writeSlot(curSlot, '');
      syncTabs();
      saveBadge.textContent = '✓ Đã xóa';
      saveBadge.style.color = '#F8FAFC';
    });

    const bDone = document.createElement('button');
    bDone.type = 'button';
    bDone.className = 'nk-horiz-btn';
    bDone.textContent = '✕ Đóng';
    bDone.style.background = '#334155';
    bDone.addEventListener('click', (ev) => {
      ev.stopPropagation();
      pop.remove();
    });
    foot.appendChild(bClear);
    foot.appendChild(bDone);
    pop.appendChild(foot);

    document.body.appendChild(pop);
    const br = anchorBtn.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - pr.width - 8, br.left));
    const top = (br.top - pr.height - 8 >= 8) ? (br.top - pr.height - 8) : (br.bottom + 8);
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function applyPhysHorizStrip(el, body) {
    document.querySelectorAll('.nk-horiz-popover').forEach((p) => p.remove());
    const origNodes = Array.from(body.childNodes);
    const origWrap = document.createElement('div');
    origWrap.style.display = 'none';
    origNodes.forEach((n) => origWrap.appendChild(n));

    const C = (typeof window !== 'undefined' && window.NKPhysHorizCustomizer) ? window.NKPhysHorizCustomizer : null;
    const curObj = (typeof physCtrlTarget !== 'undefined' && physCtrlTarget) ? physCtrlTarget.obj : null;
    const modelKey = getPhysTemplateModelKey(curObj);
    const modelTitle = (el._titleSpan && el._titleSpan.textContent) ? el._titleSpan.textContent : 'Mô hình hiện tại';

    const row1 = document.createElement('div');
    row1.className = 'nk-horiz-row';
    const row2 = document.createElement('div');
    row2.className = 'nk-horiz-row';

    // 1. Kéo thả di chuyển thanh ngang (luôn cố định ở đầu Dòng 1)
    const grip = document.createElement('div');
    grip.className = 'nk-horiz-grip';
    grip.title = 'Kéo để di chuyển thanh điều khiển';
    grip.textContent = '⋮⋮';
    grip.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const rect = el.getBoundingClientRect();
      const ox = ev.clientX - rect.left, oy = ev.clientY - rect.top;
      el.style.right = 'auto';
      el.style.left = rect.left + 'px';
      el.style.top = rect.top + 'px';
      const onMove = (mv) => {
        el.dataset.userDragged = '1';
        el.style.left = Math.max(6, Math.min(window.innerWidth - el.offsetWidth - 6, mv.clientX - ox)) + 'px';
        el.style.top = Math.max(6, Math.min(window.innerHeight - el.offsetHeight - 6, mv.clientY - oy)) + 'px';
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    // Thu thập các phần tử điều khiển từ DOM gốc (giữ nguyên closure & sự kiện)
    const allButtons = Array.from(origWrap.querySelectorAll('button'));
    const allRanges = Array.from(origWrap.querySelectorAll('input[type="range"]'));
    const allSelects = Array.from(origWrap.querySelectorAll('select'));

    const sliderStepBtns = new Set();
    allRanges.forEach((inp) => {
      const row = inp.parentElement;
      if (row) row.querySelectorAll('button').forEach((b) => sliderStepBtns.add(b));
    });

    const isSpeedChip = (txt) => /^\d+(\.\d+)?×$/.test(txt);
    const isModePresetBtn = (txt) => /^(D\d+\b|(?:🎯|🚀|⬆|⬇|🏐|🪟|✈️|🔓)?\s*\d+\.)/i.test(txt);
    const isPlaybackBtn = (txt) => !isModePresetBtn(txt) && (/chạy|tạm dừng|dừng|bước|đặt lại|mặc định|ném|reset|phát|dao động|về vtcb|nấc đặc biệt|⏮|⏭|\bt\s*=\s*0\b|\bSK\b|lùi|tiến|điểm đặc biệt/i.test(txt) || txt.startsWith('↺')) && !isSpeedChip(txt) && !/mô phỏng/i.test(txt);
    const isQuickToggleBtn = (txt) => !isModePresetBtn(txt) && (/^[☑☐]/.test(txt) || txt.includes(':') || /hiện kq|ẩn kq|đồ thị|ngừng lực|hiện φ|ẩn φ|hiện lực|ẩn lực|hiện độ|ẩn độ|lưới|trục|vectơ|vẽ/i.test(txt));

    const playbackBtns = [];
    const quickToggleBtns = [];
    const modeBtns = [];

    allButtons.forEach((b) => {
      if (sliderStepBtns.has(b)) return;
      const txt = (b.textContent || '').trim();
      if (!txt || txt === '⚙' || txt === '−' || txt === '+' || isSpeedChip(txt)) return;
      if (isPlaybackBtn(txt)) playbackBtns.push(b);
      else if (isQuickToggleBtn(txt)) quickToggleBtns.push(b);
      else modeBtns.push(b);
    });

    const formatHorizBtnLabel = (raw) => {
      const t = String(raw || '').trim();
      const mPlay = t.match(/^(▶|⏸)\s*(Chạy|Dừng|Tạm dừng)$/i);
      if (mPlay) return mPlay[1];
      if (/^⏭\s*Bước$/i.test(t)) return '⏭';
      if (/^↺\s*Đặt lại(\s*mô hình)?$/i.test(t)) return '↺';
      const mForce = t.match(/^((?:📐\s*)?Lực)\s*:\s*(Bật|Tắt)$/i);
      if (mForce) return mForce[1];
      const mAxes = t.match(/^((?:┼\s*)?(?:Trục\s*Oxy|Ox,Oy))\s*:\s*(Bật|Tắt)$/i);
      if (mAxes) return mAxes[1];
      const mDecomp = t.match(/^((?:✂\s*)?Chiếu)\s*:\s*(Bật|Tắt)$/i);
      if (mDecomp) return mDecomp[1];
      const mGraph = t.match(/^((?:📈\s*)?Đồ thị)\s*:\s*(Bật|Tắt)$/i);
      if (mGraph) return mGraph[1];
      if (/^(👁|🙈)\s*(Đáp số|Ẩn đáp số)\s*:\s*(Hiện|Bật)$/i.test(t)) return '👁 Đáp số';
      const mYoung = t.match(/^(📝\s*Bài tập|🌑\s*Vân tối|📏\s*Vùng MN|🔍\s*2 vân trùng)\s*:\s*(Bật|Tắt)$/i);
      if (mYoung) return mYoung[1];
      return t;
    };

    const makeProxyBtn = (origBtn, extraClass) => {
      const nb = document.createElement('button');
      nb.type = 'button';
      nb.className = 'nk-horiz-btn' + (extraClass ? ' ' + extraClass : '');
      const rawTxt = (origBtn.textContent || '').trim();
      nb.textContent = formatHorizBtnLabel(rawTxt);
      nb.title = origBtn.title || rawTxt;
      nb.style.background = origBtn.style.background || '#334155';
      if (origBtn.style.borderColor) nb.style.borderColor = origBtn.style.borderColor;
      nb.addEventListener('click', (e) => {
        e.stopPropagation();
        origBtn.click();
      });
      return nb;
    };

    const usedIds = new Set();
    const allocId = (base) => {
      const clean = String(base || 'item');
      if (!usedIds.has(clean)) { usedIds.add(clean); return clean; }
      let n = 2;
      while (usedIds.has(`${clean}_${n}`)) n++;
      const res = `${clean}_${n}`;
      usedIds.add(res);
      return res;
    };

    const friendlyPlaybackLabel = (baseId, rawTxt) => {
      if (baseId === 'pb_play') return '▶ Chạy / Tạm dừng';
      if (baseId === 'pb_prev') return '⏮ Lùi bước';
      if (baseId === 'pb_next') return '⏭ Tiến bước';
      if (baseId === 'pb_t0') return '↺ Về t = 0';
      if (baseId === 'pb_event') return '⏸ SK (Dừng sự kiện)';
      if (baseId === 'pb_reset') return '↺ Mặc định / Đặt lại';
      return rawTxt || 'Điều khiển';
    };

    const customItems = [];

    // 2. Các nút Chạy / Bước / Đặt lại (mặc định Dòng 1)
    playbackBtns.forEach((b, idx) => {
      const rawTxt = (b.textContent || '').trim();
      const baseId = C ? C.classifyPlaybackId(rawTxt) : `pb_${idx}`;
      customItems.push({
        id: allocId(baseId),
        label: friendlyPlaybackLabel(baseId, rawTxt),
        category: 'playback',
        defaultZone: 'row1',
        node: makeProxyBtn(b),
        origBtn: b,
      });
    });

    // 3. Các tham số dạng nút lên/xuống nhỏ gọn (mặc định Dòng 2: tham số vật lí trước, Tốc độ sau)
    const speedPills = [];
    const paramPills = [];
    allRanges.forEach((inp) => {
      const row = inp.parentElement;
      const wrap = (row && row.parentElement && row.parentElement !== origWrap) ? row.parentElement : row;
      let lblText = '';
      let valSpan = wrap ? wrap.querySelector('[data-val-span="1"]') : null;
      if (wrap) {
        const spans = Array.from(wrap.querySelectorAll('span'));
        const lblSpan = spans.find((s) => s !== valSpan && !s.closest('button'));
        if (lblSpan) lblText = (lblSpan.textContent || '').trim();
        if (!valSpan && spans.length >= 2) valSpan = spans[spans.length - 1];
      }
      const stepBtns = row ? Array.from(row.querySelectorAll('button')) : [];
      const minusBtn = stepBtns.find((b) => /[−\-]/.test(b.textContent || '')) || stepBtns[0] || null;
      const plusBtn = stepBtns.find((b) => /\+/.test(b.textContent || '')) || (stepBtns.length > 1 ? stepBtns[stepBtns.length - 1] : null);

      const shortLbl = shortPhysParamLabel(lblText);
      const pill = document.createElement('div');
      pill.className = 'nk-horiz-param';
      pill.title = lblText || 'Tham số';

      const lblEl = document.createElement('span');
      lblEl.className = 'nk-horiz-param-lbl';
      lblEl.textContent = shortLbl;

      const valEl = document.createElement('span');
      valEl.className = 'nk-horiz-param-val';
      valEl.textContent = valSpan ? (valSpan.textContent || '').trim() : inp.value;

      const stepVal = (dir) => {
        if (dir < 0 && minusBtn) {
          minusBtn.click();
        } else if (dir > 0 && plusBtn) {
          plusBtn.click();
        } else {
          const min = parseFloat(inp.min || '0');
          const max = parseFloat(inp.max || '100');
          const st = parseFloat(inp.step || '1') || 1;
          const cur = parseFloat(inp.value || '0') || 0;
          const next = Math.max(min, Math.min(max, +(cur + dir * st).toFixed(4)));
          inp.value = String(next);
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        }
        valEl.textContent = valSpan ? (valSpan.textContent || '').trim() : inp.value;
      };

      const btnDown = document.createElement('button');
      btnDown.type = 'button';
      btnDown.className = 'nk-horiz-step';
      btnDown.textContent = '▼';
      btnDown.title = `Giảm ${lblEl.textContent}`;
      btnDown.addEventListener('click', (e) => { e.stopPropagation(); stepVal(-1); });

      const btnUp = document.createElement('button');
      btnUp.type = 'button';
      btnUp.className = 'nk-horiz-step';
      btnUp.textContent = '▲';
      btnUp.title = `Tăng ${lblEl.textContent}`;
      btnUp.addEventListener('click', (e) => { e.stopPropagation(); stepVal(1); });

      pill.appendChild(lblEl);
      pill.appendChild(valEl);
      pill.appendChild(btnDown);
      pill.appendChild(btnUp);
      const entry = { pill, lblText, shortLbl };
      if (/tốc độ/i.test(lblText)) speedPills.push(entry);
      else paramPills.push(entry);
    });

    // 4. Nút Dọc (quay lại bảng dọc đầy đủ - mặc định Dòng 1)
    if (el._btnOrient) {
      const bVert = document.createElement('button');
      bVert.type = 'button';
      bVert.className = 'nk-horiz-btn';
      bVert.textContent = '⬍ Dọc';
      bVert.title = 'Mở lại bảng điều khiển dọc đầy đủ';
      bVert.style.background = 'rgba(2,132,199,0.42)';
      bVert.style.borderColor = 'rgba(56,189,248,0.65)';
      bVert.addEventListener('click', (e) => { e.stopPropagation(); el._btnOrient.click(); });
      customItems.push({
        id: allocId('sys_orient'),
        label: '⬍ Dọc (Đổi bảng dọc)',
        category: 'system',
        defaultZone: 'row1',
        node: bVert,
        onPopClick: () => el._btnOrient.click(),
      });
    }

    // 5. Nút Chuyển mô hình / Chế độ (mọi kịch bản con & dropdown đều có thể đưa thẳng ra Dòng 1 / Dòng 2 trong bộ tùy chỉnh!)
    let openModelPopover = null;
    if (modeBtns.length > 0 || allSelects.length > 0) {
      // Đăng ký từng dropdown trong Chuyển mô hình như một công cụ tùy chỉnh được
      allSelects.forEach((sel, idx) => {
        const wrap = sel.parentElement;
        let selLbl = '';
        if (wrap) {
          const firstDiv = wrap.querySelector('div, label, span');
          if (firstDiv && !firstDiv.contains(sel)) selLbl = (firstDiv.textContent || '').trim();
        }
        const optTxt = (sel.options && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex])
          ? sel.options[sel.selectedIndex].textContent.trim()
          : '';
        const friendlyLbl = selLbl || (optTxt ? `Danh sách: ${optTxt}` : `Danh sách chọn ${idx + 1}`);
        const baseId = C ? ('sel_' + C.slugifyKey(selLbl || ('select_' + idx))) : `sel_${idx}`;
        const proxySel = sel.cloneNode(true);
        proxySel.className = 'nk-horiz-select';
        proxySel.value = sel.value;
        proxySel.title = friendlyLbl;
        ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach((evN) => {
          proxySel.addEventListener(evN, (ev) => ev.stopPropagation());
        });
        proxySel.addEventListener('change', () => {
          sel.value = proxySel.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        });
        customItems.push({
          id: allocId(baseId),
          label: `▾ ${friendlyLbl}`,
          category: 'mode',
          sourceGroup: 'model',
          defaultZone: 'hidden',
          node: proxySel,
          origSelect: sel,
        });
      });

      // Đăng ký từng nút trong Chuyển mô hình (Cơ bản, Nâng cao, 1. Ném ngang, 2. Ném xiên, Đặt góc tầm xa cực đại...)
      modeBtns.forEach((mb, idx) => {
        const rawTxt = (mb.textContent || '').trim();
        const baseId = (C && C.classifyModeBtnId) ? C.classifyModeBtnId(rawTxt, idx) : `mode_${idx}`;
        customItems.push({
          id: allocId(baseId),
          label: rawTxt,
          category: 'mode',
          sourceGroup: 'model',
          defaultZone: 'hidden',
          node: makeProxyBtn(mb),
          origBtn: mb,
        });
      });

      openModelPopover = (anchorEl) => {
        const existing = document.querySelector('.nk-horiz-popover');
        if (existing) { existing.remove(); return; }
        const pop = document.createElement('div');
        pop.className = 'nk-horiz-popover';
        ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach((evN) => {
          pop.addEventListener(evN, (ev) => ev.stopPropagation());
        });

        const hiddenModelItems = currentHiddenItems.filter((it) => it.sourceGroup === 'model');
        const hiddenSelects = hiddenModelItems.filter((it) => it.origSelect);
        const hiddenModeBtns = hiddenModelItems.filter((it) => it.origBtn);

        if (hiddenSelects.length > 0) {
          hiddenSelects.forEach((it) => {
            const sel = it.origSelect;
            const cloneSel = sel.cloneNode(true);
            cloneSel.value = sel.value;
            cloneSel.addEventListener('change', () => {
              sel.value = cloneSel.value;
              sel.dispatchEvent(new Event('change', { bubbles: true }));
              pop.remove();
            });
            pop.appendChild(cloneSel);
          });
        }
        if (hiddenModeBtns.length > 0) {
          const grid = document.createElement('div');
          grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
          hiddenModeBtns.forEach((it) => {
            const cb = makeProxyBtn(it.origBtn);
            cb.addEventListener('click', () => pop.remove());
            grid.appendChild(cb);
          });
          pop.appendChild(grid);
        } else if (hiddenSelects.length === 0) {
          const emptyNote = document.createElement('div');
          emptyNote.style.cssText = 'font-size:11px;color:#94A3B8;text-align:center;padding:4px 2px;';
          emptyNote.textContent = 'Tất cả công cụ Chuyển mô hình đã được đưa ra Dòng 1 / Dòng 2.';
          pop.appendChild(emptyNote);
        }

        if (C) {
          const bPinOut = document.createElement('button');
          bPinOut.type = 'button';
          bPinOut.className = 'nk-horiz-btn';
          bPinOut.textContent = '📌 Chọn nút đưa ra Dòng 1 / Dòng 2...';
          bPinOut.style.cssText = 'width:100%;justify-content:center;margin-top:2px;background:rgba(99,102,241,0.36);border-color:rgba(129,140,248,0.68);';
          bPinOut.addEventListener('click', (ev) => {
            ev.stopPropagation();
            pop.remove();
            openCustomizer('model');
          });
          pop.appendChild(bPinOut);
        }

        document.body.appendChild(pop);
        const br = anchorEl.getBoundingClientRect();
        const pr = pop.getBoundingClientRect();
        const left = Math.max(8, Math.min(window.innerWidth - pr.width - 8, br.left));
        const top = (br.top - pr.height - 8 >= 8) ? (br.top - pr.height - 8) : (br.bottom + 8);
        pop.style.left = Math.round(left) + 'px';
        pop.style.top = Math.round(top) + 'px';
      };

      const bModel = document.createElement('button');
      bModel.type = 'button';
      bModel.className = 'nk-horiz-btn';
      bModel.textContent = '🔄 Chuyển mô hình ▾';
      bModel.style.background = '#334155';
      bModel.style.borderColor = 'rgba(250,204,21,0.55)';
      bModel.addEventListener('click', (e) => {
        e.stopPropagation();
        openModelPopover(bModel);
      });
      customItems.push({
        id: allocId('sys_model'),
        label: '🔄 Chuyển mô hình',
        category: 'system',
        defaultZone: 'row1',
        node: bModel,
        onPopClick: () => openModelPopover(bOpts),
      });
    }

    // 6. Các nút bật/tắt nhanh: nút chính mặc định Dòng 1, nút phụ mặc định Ẩn (nằm trong ⚙, thầy có thể kéo ra Dòng 1/2 tùy ý)
    const isPrimaryQuickBtn = (b) => {
      const t = (b.textContent || '').trim();
      return /oxy|ngừng lực|bật lại|lực:\s*(bật|tắt)|chiếu|đồ thị|đáp số|bài tập|vân tối|vùng mn|2 vân trùng/i.test(t);
    };
    const primaryQuickBtns = quickToggleBtns.filter(isPrimaryQuickBtn);
    const extraQuickBtns = quickToggleBtns.filter((b) => !isPrimaryQuickBtn(b));

    const pushQuickToggle = (btn, zone, idx) => {
      const rawTxt = (btn.textContent || '').trim();
      const baseId = C ? C.classifyQuickBtnId(rawTxt) : `q_${zone}_${idx}`;
      const cleanLbl = rawTxt
        .replace(/:\s*(Bật|Tắt|Hiện|Ẩn)$/i, '')
        .replace(/^[☑☐]\s*/, '')
        .trim() || rawTxt;
      customItems.push({
        id: allocId(baseId),
        label: cleanLbl,
        category: 'toggle',
        defaultZone: zone,
        node: makeProxyBtn(btn),
        origBtn: btn,
      });
    };
    primaryQuickBtns.forEach((pb, i) => pushQuickToggle(pb, 'row1', i));
    extraQuickBtns.forEach((eb, i) => pushQuickToggle(eb, 'hidden', i));

    // Nút Ẩn/Hiện số liệu (mặc định nằm trong ⚙, thầy có thể đưa thẳng ra Dòng 1 hoặc Dòng 2)
    let syncDataDirect = null;
    if (el._btnHideData) {
      const bDataDirect = document.createElement('button');
      bDataDirect.type = 'button';
      bDataDirect.className = 'nk-horiz-btn';
      syncDataDirect = () => {
        bDataDirect.textContent = el._btnHideData.textContent;
        bDataDirect.title = el._btnHideData.title || 'Ẩn / Hiện bảng số liệu';
        bDataDirect.style.background = el._btnHideData.style.background || 'rgba(148,163,184,0.22)';
        bDataDirect.style.borderColor = el._btnHideData.style.borderColor || 'rgba(148,163,184,0.45)';
      };
      syncDataDirect();
      bDataDirect.addEventListener('click', (ev) => {
        ev.stopPropagation();
        el._btnHideData.click();
        syncDataDirect();
      });
      customItems.push({
        id: allocId('sys_hide_data'),
        label: '📊 Ẩn / Hiện số liệu',
        category: 'toggle',
        defaultZone: 'hidden',
        node: bDataDirect,
        isHideData: true,
      });
    }

    let currentHiddenItems = [];
    let applyCurrentLayout = () => {};
    const openCustomizer = (focusSection) => {
      if (!C) return;
      C.openCustomizerModal({
        items: customItems,
        modelKey,
        modelTitle,
        focusSection: focusSection || null,
        onApply: () => applyCurrentLayout(),
      });
    };

    // Nút ⚙ (luôn hiển thị — chống khóa cứng, chứa nút Tùy chỉnh bố cục + toàn bộ công cụ đang ẩn ngoài Chuyển mô hình)
    const bOpts = document.createElement('button');
    bOpts.type = 'button';
    bOpts.className = 'nk-horiz-btn';
    bOpts.textContent = '⚙';
    bOpts.title = 'Tùy chọn hiển thị, công cụ đang ẩn & sắp xếp Dòng 1 / Dòng 2';
    bOpts.style.background = '#334155';
    bOpts.style.borderColor = 'rgba(148,163,184,0.45)';
    bOpts.addEventListener('click', (e) => {
      e.stopPropagation();
      const existing = document.querySelector('.nk-horiz-popover');
      if (existing) { existing.remove(); return; }
      const pop = document.createElement('div');
      pop.className = 'nk-horiz-popover';
      ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach((evN) => {
        pop.addEventListener(evN, (ev) => ev.stopPropagation());
      });

      if (C) {
        const bCustPop = document.createElement('button');
        bCustPop.type = 'button';
        bCustPop.className = 'nk-horiz-btn';
        bCustPop.textContent = '⚙ Tùy chỉnh Dòng 1 / Dòng 2 (Hồ sơ GV)';
        bCustPop.style.cssText = 'width:100%;justify-content:center;background:rgba(99,102,241,0.45);border-color:rgba(129,140,248,0.75);';
        bCustPop.addEventListener('click', (ev) => {
          ev.stopPropagation();
          pop.remove();
          openCustomizer();
        });
        pop.appendChild(bCustPop);
      }

      const hiddenBtns = currentHiddenItems.filter((it) => it.category !== 'param' && it.sourceGroup !== 'model');
      const hiddenParams = currentHiddenItems.filter((it) => it.category === 'param');

      if (hiddenBtns.length > 0) {
        const grid = document.createElement('div');
        grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        hiddenBtns.forEach((it) => {
          if (it.isHideData && el._btnHideData) {
            const bData = document.createElement('button');
            bData.type = 'button';
            bData.className = 'nk-horiz-btn';
            const syncBtn = () => {
              bData.textContent = el._btnHideData.textContent;
              bData.style.background = el._btnHideData.style.background || 'rgba(148,163,184,0.22)';
              bData.style.borderColor = el._btnHideData.style.borderColor || 'rgba(148,163,184,0.45)';
            };
            syncBtn();
            bData.addEventListener('click', (ev) => {
              ev.stopPropagation();
              el._btnHideData.click();
              syncBtn();
              if (syncDataDirect) syncDataDirect();
              pop.remove();
            });
            grid.appendChild(bData);
          } else if (it.origBtn) {
            const cb = makeProxyBtn(it.origBtn);
            cb.addEventListener('click', () => pop.remove());
            grid.appendChild(cb);
          } else if (typeof it.onPopClick === 'function') {
            const cb = document.createElement('button');
            cb.type = 'button';
            cb.className = 'nk-horiz-btn';
            cb.textContent = it.node ? (it.node.textContent || it.label) : it.label;
            cb.style.background = (it.node && it.node.style.background) || '#334155';
            if (it.node && it.node.style.borderColor) cb.style.borderColor = it.node.style.borderColor;
            cb.addEventListener('click', (ev) => {
              ev.stopPropagation();
              pop.remove();
              it.onPopClick();
            });
            grid.appendChild(cb);
          }
        });
        pop.appendChild(grid);
      }

      if (hiddenParams.length > 0) {
        const pLbl = document.createElement('div');
        pLbl.style.cssText = 'font-size:10.5px;color:#94A3B8;font-weight:700;margin-top:2px;';
        pLbl.textContent = 'Tham số đang ẩn:';
        pop.appendChild(pLbl);
        const pGrid = document.createElement('div');
        pGrid.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        hiddenParams.forEach((it) => pGrid.appendChild(it.node));
        pop.appendChild(pGrid);
      }

      document.body.appendChild(pop);
      const br = bOpts.getBoundingClientRect();
      const pr = pop.getBoundingClientRect();
      const left = Math.max(8, Math.min(window.innerWidth - pr.width - 8, br.left));
      const top = (br.top - pr.height - 8 >= 8) ? (br.top - pr.height - 8) : (br.bottom + 8);
      pop.style.left = Math.round(left) + 'px';
      pop.style.top = Math.round(top) + 'px';
    });
    customItems.push({
      id: allocId('sys_opts'),
      label: '⚙ Menu tùy chọn & Công cụ ẩn',
      category: 'system',
      defaultZone: 'row1',
      lockedVisible: true,
      node: bOpts,
    });

    // Nút Tùy chỉnh bố cục nhanh (icon SVG thanh trượt sắc nét trên cả Windows & iPad)
    if (C) {
      const bCustomize = document.createElement('button');
      bCustomize.type = 'button';
      bCustomize.className = 'nk-horiz-btn';
      bCustomize.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2.2" fill="currentColor"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2.2" fill="currentColor"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="10" cy="18" r="2.2" fill="currentColor"/></svg>';
      bCustomize.title = 'Tùy chỉnh sắp xếp công cụ Dòng 1 / Dòng 2 theo từng giáo viên';
      bCustomize.style.background = 'rgba(99,102,241,0.42)';
      bCustomize.style.borderColor = 'rgba(129,140,248,0.72)';
      bCustomize.addEventListener('click', (e) => {
        e.stopPropagation();
        openCustomizer();
      });
      customItems.push({
        id: allocId('sys_customize'),
        label: '☰ Nút Tùy chỉnh bố cục',
        category: 'system',
        defaultZone: 'row1',
        node: bCustomize,
        onPopClick: () => openCustomizer(),
      });
    }

    // 7. Nút Mẫu làm bài (Mẫu 1–4 tự lưu cho mọi mô hình)
    const bTpl = document.createElement('button');
    bTpl.type = 'button';
    bTpl.className = 'nk-horiz-btn';
    bTpl.textContent = '📝 Mẫu';
    bTpl.title = 'Mẫu làm bài (Mẫu 1 – Mẫu 4, tự động lưu)';
    bTpl.style.background = 'rgba(14,116,144,0.45)';
    bTpl.style.borderColor = 'rgba(56,189,248,0.6)';
    bTpl.addEventListener('click', (e) => {
      e.stopPropagation();
      const objNow = (typeof physCtrlTarget !== 'undefined' && physCtrlTarget) ? physCtrlTarget.obj : null;
      const titleNow = el._titleSpan ? el._titleSpan.textContent : '';
      openPhysTemplatePopover(bTpl, objNow, titleNow);
    });
    customItems.push({
      id: allocId('sys_tpl'),
      label: '📝 Mẫu làm bài',
      category: 'system',
      defaultZone: 'row1',
      node: bTpl,
      onPopClick: () => {
        const objNow = (typeof physCtrlTarget !== 'undefined' && physCtrlTarget) ? physCtrlTarget.obj : null;
        const titleNow = el._titleSpan ? el._titleSpan.textContent : '';
        openPhysTemplatePopover(bOpts, objNow, titleNow);
      },
    });

    // Đăng ký tất cả tham số vào customItems (mặc định Dòng 2, thầy có thể đưa lên Dòng 1 hoặc Ẩn)
    paramPills.concat(speedPills).forEach((p, idx) => {
      const baseId = C ? C.classifyParamId(p.lblText, p.shortLbl, idx) : `param_${idx}`;
      const cleanFull = String(p.lblText || '').replace(/\([^)]*\)/g, '').trim();
      const friendlyLbl = (cleanFull && cleanFull !== p.shortLbl)
        ? `${p.shortLbl} — ${cleanFull}`
        : (p.shortLbl || cleanFull || 'Tham số');
      customItems.push({
        id: allocId(baseId),
        label: friendlyLbl,
        category: 'param',
        defaultZone: 'row2',
        node: p.pill,
      });
    });

    // 8. Nút đóng bảng điều khiển (luôn cố định ở cuối Dòng 1)
    const bClose = document.createElement('button');
    bClose.type = 'button';
    bClose.className = 'nk-horiz-btn';
    bClose.textContent = '✕';
    bClose.title = 'Đóng bảng điều khiển';
    bClose.style.background = 'rgba(148,163,184,0.18)';
    bClose.addEventListener('click', (e) => { e.stopPropagation(); closePhysCtrlPanel(); });

    applyCurrentLayout = () => {
      const layout = C
        ? C.resolveItemsLayout(customItems, modelKey)
        : {
            row1: customItems.filter((it) => it.defaultZone === 'row1'),
            row2: customItems.filter((it) => it.defaultZone === 'row2'),
            hidden: customItems.filter((it) => it.defaultZone === 'hidden'),
          };
      currentHiddenItems = layout.hidden || [];
      if (syncDataDirect) syncDataDirect();
      while (row1.firstChild) row1.removeChild(row1.firstChild);
      while (row2.firstChild) row2.removeChild(row2.firstChild);
      row1.appendChild(grip);
      layout.row1.forEach((it) => row1.appendChild(it.node));
      row1.appendChild(bClose);
      layout.row2.forEach((it) => row2.appendChild(it.node));
      row2.style.display = row2.childElementCount > 0 ? '' : 'none';
      if (typeof clampPhysCtrlPanelToViewport === 'function') {
        clampPhysCtrlPanelToViewport(el);
      }
    };

    body.appendChild(row1);
    body.appendChild(row2);
    body.appendChild(origWrap);
    applyCurrentLayout();
  }

  function openPhysCtrlPanel(sid, obj) {
    if (obj && typeof ensureGeomId === 'function') ensureGeomId(obj);
    physCtrlTarget = { sid, obj };
    renderPhysCtrlPanel();
  }

  function renderPhysCtrlPanel() {
    const el = ensurePhysCtrlPanel();
    if (!physCtrlTarget || !physCtrlTarget.obj || physCtrlTarget.obj.hidden) {
      el.style.display = 'none';
      return;
    }
    const sid = physCtrlTarget.sid;
    let obj = physCtrlTarget.obj;
    const list = state.annots[sid] || [];
    if (!list.includes(obj)) {
      const targetId = obj && obj.id;
      const matched = targetId ? list.find((o) => o && o.id === targetId && !o.hidden) : null;
      if (matched) {
        obj = matched;
        physCtrlTarget.obj = matched;
      } else {
        el.style.display = 'none';
        physCtrlTarget = null;
        return;
      }
    }
    el.style.display = 'block';
    if (el._btnOrient) el._btnOrient.textContent = physPanelHoriz ? '⬍ Dọc' : '⬌ Ngang';
    if (el._btnHideData) {
      const hiddenData = obj.hideDataBox !== false;
      el._btnHideData.textContent = hiddenData ? '📊 Hiện số liệu' : '📊 Ẩn số liệu';
      el._btnHideData.style.background = hiddenData ? 'rgba(217,119,6,0.45)' : 'rgba(148,163,184,0.16)';
      el._btnHideData.style.borderColor = hiddenData ? '#F59E0B' : 'rgba(148,163,184,0.38)';
    }
    positionPhysCtrlPanel(el, obj, sid);
    const title = obj.isVL12Lab && typeof NKVL12Lab !== 'undefined'
      ? NKVL12Lab.getTitle(obj)
      : obj.isOscWaveLab && typeof NKOscWaveLab !== 'undefined'
      ? NKOscWaveLab.getTitle(obj)
      : obj.isKinematicsLab && typeof NKKinematicsLab !== 'undefined'
      ? NKKinematicsLab.getTitle(obj)
      : obj.isMeasurementLab && typeof NKMeasurementLab !== 'undefined'
      ? NKMeasurementLab.getTitle(obj)
      : obj.isDynamicsLab && typeof NKDynamicsLab !== 'undefined'
      ? NKDynamicsLab.getTitle(obj)
      : obj.isProjectileLab
      ? (obj.projMode === 'oblique' ? '🚀 Ném xiên' : '🎯 Ném ngang')
      : obj.isNewtonLab
        ? '⚡ 3 Định luật Newton'
      : obj.isPendulum
        ? '⏱️ Con lắc đơn'
        : obj.isSpringOscillator
          ? (obj.orient === 'v' ? '🌀 Con lắc lò xo đứng' : '🌀 Con lắc lò xo ngang')
          : '〰️ Đồ thị Sin / Cos';

    if (el._titleSpan) el._titleSpan.textContent = title;
    const body = el._bodyEl;
    const prevScrollTop = body ? body.scrollTop : 0;
    body.innerHTML = '';

    const makeBtn = (label, bg, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = `flex:1;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.22);background:${bg};color:#FFF;font-weight:600;font-size:12px;cursor:pointer;`;
      b.addEventListener('click', onClick);
      return b;
    };

    const makeSlider = (labelText, min, max, step, val, fmtVal, onInput) => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;font-size:11.5px;color:#CBD5E1;';
      const lbl = document.createElement('span');
      lbl.textContent = labelText;
      const valSpan = document.createElement('span');
      valSpan.style.cssText = 'font-weight:700;color:#38BDF8;';
      valSpan.textContent = fmtVal(val);
      top.appendChild(lbl); top.appendChild(valSpan);
      const inp = document.createElement('input');
      inp.type = 'range'; inp.min = String(min); inp.max = String(max); inp.step = String(step); inp.value = String(val);
      inp.style.cssText = 'width:100%;accent-color:#38BDF8;cursor:pointer;';
      inp.addEventListener('input', () => {
        const nv = parseFloat(inp.value);
        valSpan.textContent = fmtVal(nv);
        onInput(nv);
      });
      wrap.appendChild(top); wrap.appendChild(inp);
      return wrap;
    };

    if (obj.isVL12Lab && typeof NKVL12Lab !== 'undefined') {
      NKVL12Lab.renderPanel(body, obj, {
        commitUndo: () => pushUndo(sid),
        ensureLoop: () => ensureOscillationLoop(sid),
        redraw: () => redrawSurface(sid),
        rerenderPanel: () => renderPhysCtrlPanel(),
        insertShape: (shapeId, label) => insertPresetShape(shapeId, label)
      });
    } else if (obj.isOscWaveLab && typeof NKOscWaveLab !== 'undefined') {
      NKOscWaveLab.renderPanel(body, obj, {
        commitUndo: () => pushUndo(sid),
        ensureLoop: () => ensureOscillationLoop(sid),
        redraw: () => redrawSurface(sid),
        rerenderPanel: () => renderPhysCtrlPanel(),
        insertShape: (shapeId, label) => insertPresetShape(shapeId, label)
      });
    } else if (obj.isKinematicsLab && typeof NKKinematicsLab !== 'undefined') {
      NKKinematicsLab.renderPanel(body, obj, {
        commitUndo: () => pushUndo(sid),
        ensureLoop: () => ensureOscillationLoop(sid),
        redraw: () => redrawSurface(sid),
        rerenderPanel: () => renderPhysCtrlPanel(),
        insertShape: (shapeId, label) => insertPresetShape(shapeId, label)
      });
    } else if (obj.isMeasurementLab && typeof NKMeasurementLab !== 'undefined') {
      NKMeasurementLab.renderPanel(body, obj, {
        commitUndo: () => pushUndo(sid),
        ensureLoop: () => ensureOscillationLoop(sid),
        redraw: () => redrawSurface(sid),
        rerenderPanel: () => renderPhysCtrlPanel()
      });
    } else if (obj.isDynamicsLab && typeof NKDynamicsLab !== 'undefined') {
      NKDynamicsLab.renderPanel(body, obj, {
        ensureLoop: () => ensureOscillationLoop(sid),
        redraw: () => redrawSurface(sid),
        rerenderPanel: () => renderPhysCtrlPanel()
      });
    } else if (obj.isProjectileLab) {
      const isObl = obj.projMode === 'oblique';
      const gProj = (typeof NKInkEngine !== 'undefined' && NKInkEngine.getProjectileGeom)
        ? NKInkEngine.getProjectileGeom(obj)
        : { tFlight: 3.0 };

      const row1 = document.createElement('div');
      row1.style.cssText = 'display:flex;gap:6px;';
      row1.appendChild(makeBtn(
        obj.isRunning ? '⏸ Dừng' : '▶ Ném',
        obj.isRunning ? '#D97706' : '#16A34A',
        () => {
          obj.isRunning = !obj.isRunning;
          if (obj.isRunning) {
            if ((obj.projT || 0) >= gProj.tFlight - 0.02) obj.projT = 0;
            ensureOscillationLoop(sid);
          }
          redrawSurface(sid);
          renderPhysCtrlPanel();
        }
      ));
      row1.appendChild(makeBtn('↺ Đặt lại', '#475569', () => {
        obj.isRunning = false;
        obj.projT = 0;
        redrawSurface(sid);
        renderPhysCtrlPanel();
      }));
      body.appendChild(row1);

      const rowMode = document.createElement('div');
      rowMode.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
      rowMode.appendChild(makeBtn('🎯 Ném ngang', !isObl ? '#0284C7' : '#334155', () => {
        obj.isRunning = false; obj.projMode = 'horizontal'; obj.projAlphaDeg = 0;
        obj.projH0 = Math.max(10, typeof obj.projH0 === 'number' && obj.projH0 >= 10 ? obj.projH0 : 45);
        obj.projV0 = typeof obj.projV0 === 'number' ? obj.projV0 : 20;
        obj.projT = 0;
        redrawSurface(sid); renderPhysCtrlPanel();
      }));
      rowMode.appendChild(makeBtn('🚀 Ném xiên', isObl ? '#0284C7' : '#334155', () => {
        obj.isRunning = false; obj.projMode = 'oblique';
        obj.projAlphaDeg = Math.max(10, typeof obj.projAlphaDeg === 'number' && obj.projAlphaDeg >= 10 ? obj.projAlphaDeg : 45);
        obj.projH0 = typeof obj.projH0 === 'number' ? Math.min(60, obj.projH0) : 0;
        obj.projV0 = typeof obj.projV0 === 'number' ? obj.projV0 : 25;
        obj.projT = 0;
        redrawSurface(sid); renderPhysCtrlPanel();
      }));
      body.appendChild(rowMode);

      const curSpd = typeof obj.oscSpeed === 'number' ? obj.oscSpeed : 0.7;
      body.appendChild(makeSlider('Tốc độ mô phỏng', 0.2, 2.0, 0.1, curSpd, (v) => `${v.toFixed(1)}x`, (v) => {
        obj.oscSpeed = v;
      }));
      body.appendChild(makeSlider('Vận tốc đầu v₀', 5, 40, 1, Math.round(obj.projV0 ?? (isObl ? 25 : 20)), (v) => `${Math.round(v)} m/s`, (v) => {
        obj.projV0 = v; if (!obj.isRunning) obj.projT = 0;
        redrawSurface(sid);
      }));
      body.appendChild(makeSlider('Độ cao ban đầu h₀', isObl ? 0 : 10, isObl ? 60 : 80, 1, Math.round(obj.projH0 ?? (isObl ? 0 : 45)), (v) => `${Math.round(v)} m`, (v) => {
        obj.projH0 = v; if (!obj.isRunning) obj.projT = 0;
        redrawSurface(sid);
      }));
      if (isObl) {
        body.appendChild(makeSlider('Góc ném α', 10, 80, 1, Math.round(obj.projAlphaDeg ?? 45), (v) => `${Math.round(v)}°`, (v) => {
          obj.projAlphaDeg = v; if (!obj.isRunning) obj.projT = 0;
          redrawSurface(sid);
        }));
      }
      body.appendChild(makeSlider('Tua thời gian t', 0, Math.max(0.5, gProj.tFlight), 0.02, Math.min(gProj.tFlight, obj.projT || 0), (v) => `${v.toFixed(2)} s`, (v) => {
        obj.isRunning = false; obj.projT = v;
        redrawSurface(sid);
      }));

      const rowTog = document.createElement('div');
      rowTog.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
      rowTog.appendChild(makeBtn(obj.showTrajectory !== false ? '〰 Quỹ đạo: Bật' : '〰 Quỹ đạo: Tắt', obj.showTrajectory !== false ? '#0284C7' : '#334155', () => {
        obj.showTrajectory = obj.showTrajectory === false; redrawSurface(sid); renderPhysCtrlPanel();
      }));
      rowTog.appendChild(makeBtn(obj.showDecomp !== false ? '✂ Phân tích vx,vy' : '✂ Chỉ hiện v', obj.showDecomp !== false ? '#0F766E' : '#334155', () => {
        obj.showDecomp = obj.showDecomp === false; redrawSurface(sid); renderPhysCtrlPanel();
      }));
      rowTog.appendChild(makeBtn(obj.showProjections ? '┼ Chiếu Ox,Oy: Bật' : '┼ Chiếu Ox,Oy: Tắt', obj.showProjections ? '#7C3AED' : '#334155', () => {
        obj.showProjections = !obj.showProjections; redrawSurface(sid); renderPhysCtrlPanel();
      }));
      rowTog.appendChild(makeBtn(obj.showStats !== false ? '📊 Số liệu: Bật' : '📊 Số liệu: Tắt', obj.showStats !== false ? '#059669' : '#334155', () => {
        obj.showStats = obj.showStats === false; redrawSurface(sid); renderPhysCtrlPanel();
      }));
      body.appendChild(rowTog);
    } else if (obj.isNewtonLab) {
      const applyPreset = (key) => {
        obj.isRunning = false;
        obj.presetKey = key;
        if (key === 'dl1') {
          obj.mode = '1vat'; obj.alphaDeg = 0; obj.forceF = 0; obj.forceBetaDeg = 0;
          obj.muStatic = 0; obj.v0 = 0; obj.vel = 0; obj.posS = 0.4;
          obj.dl1SubMode = obj.dl1SubMode || 'flat';
          obj.galAlpha2Deg = typeof obj.galAlpha2Deg === 'number' ? obj.galAlpha2Deg : 32;
          obj.galS = 0; obj.galV = 0;
        } else if (key === 'dl2') {
          obj.mode = '1vat'; obj.alphaDeg = 0; obj.forceF = 6; obj.forceBetaDeg = 0;
          obj.muStatic = 0.4; obj.v0 = 0; obj.vel = 0; obj.posS = 0.4;
        } else if (key === 'dl3') {
          obj.mode = '2vat'; obj.alphaDeg = 0; obj.forceF = 18; obj.forceBetaDeg = 0;
          obj.muStatic = 0.2; obj.v0 = 0; obj.vel = 0; obj.posS = 1.0;
          obj.dl3SubMode = obj.dl3SubMode || 'push';
          obj.colPos1 = 1.1; obj.colPos2 = 4.5; obj.colV1 = 3.0; obj.colV2 = -1.5;
          obj.colFlash = 0; obj.colImpactF = 0;
          obj.wallAlphaDeg = typeof obj.wallAlphaDeg === 'number' ? obj.wallAlphaDeg : 0;
          obj.wallProg = 0; obj.wallPhase = 'in';
        } else {
          obj.mode = '1vat'; obj.alphaDeg = 28; obj.forceF = 0; obj.forceBetaDeg = 0;
          obj.muStatic = 0.15; obj.v0 = 0; obj.vel = 0; obj.posS = 0.35;
        }
        redrawSurface(sid);
        renderPhysCtrlPanel();
      };

      const row1 = document.createElement('div');
      row1.style.cssText = 'display:flex;gap:6px;';
      row1.appendChild(makeBtn(
        obj.isRunning ? '⏸ Dừng' : '▶ Chạy',
        obj.isRunning ? '#D97706' : '#16A34A',
        () => {
          obj.isRunning = !obj.isRunning;
          if (obj.isRunning) {
            if (obj.presetKey === 'dl1' && obj.dl1SubMode === 'galileo') {
              if (Math.abs(obj.galV || 0) < 0.05 && (obj.galS || 0) > 0.2) {
                obj.galS = 0; obj.galV = 0;
              }
            } else if (obj.presetKey === 'dl3' && obj.dl3SubMode === 'collide') {
              const v1 = typeof obj.colV1 === 'number' ? obj.colV1 : 0;
              const v2 = typeof obj.colV2 === 'number' ? obj.colV2 : 0;
              if ((Math.abs(v1) < 0.05 && Math.abs(v2) < 0.05) || (obj.colPos1 <= 0.4 && v1 <= 0) || (obj.colPos2 >= 5.6 && v2 >= 0)) {
                obj.colPos1 = 1.1; obj.colPos2 = 4.5; obj.colV1 = 3.0; obj.colV2 = -1.5; obj.colFlash = 0;
              }
            } else if (obj.posS >= 5.9) {
              obj.posS = 0.35; obj.vel = obj.v0 || 0;
            }
            ensureOscillationLoop(sid);
          }
          redrawSurface(sid);
          renderPhysCtrlPanel();
        }
      ));
      row1.appendChild(makeBtn('↺ Đặt lại', '#475569', () => {
        obj.isRunning = false;
        if (obj.presetKey === 'dl1' && obj.dl1SubMode === 'galileo') {
          obj.galS = 0; obj.galV = 0;
        } else if (obj.presetKey === 'dl3' && obj.dl3SubMode === 'wall') {
          obj.wallProg = 0; obj.wallPhase = 'in'; obj.colFlash = 0;
        } else if (obj.presetKey === 'dl3' && obj.dl3SubMode === 'collide') {
          obj.colPos1 = 1.1; obj.colPos2 = 4.5; obj.colV1 = 3.0; obj.colV2 = -1.5;
          obj.colFlash = 0; obj.colImpactF = 0;
        } else {
          obj.posS = obj.mode === '2vat' ? 1.0 : 0.35;
          obj.vel = 0;
        }
        redrawSurface(sid);
        renderPhysCtrlPanel();
      }));
      body.appendChild(row1);

      const curSpd = typeof obj.oscSpeed === 'number' ? obj.oscSpeed : 0.4;
      body.appendChild(makeSlider('Tốc độ mô phỏng', 0.1, 1.5, 0.05, curSpd, (v) => `${v.toFixed(2)}x`, (v) => {
        obj.oscSpeed = v;
      }));

      const rowPre = document.createElement('div');
      rowPre.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
      const preList = [
        { k: 'dl1', lbl: 'ĐL 1' },
        { k: 'dl2', lbl: 'ĐL 2' },
        { k: 'dl3', lbl: 'ĐL 3' },
        { k: 'doc_ngang', lbl: 'Dốc→Ngang' }
      ];
      preList.forEach((p) => {
        rowPre.appendChild(makeBtn(p.lbl, obj.presetKey === p.k ? '#0284C7' : '#334155', () => applyPreset(p.k)));
      });
      body.appendChild(rowPre);

      if (obj.presetKey === 'dl1') {
        const sub1 = obj.dl1SubMode === 'galileo' ? 'galileo' : (obj.dl1SubMode === 'slope_static' ? 'slope_static' : 'flat');
        const rowDl1 = document.createElement('div');
        rowDl1.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;';
        rowDl1.appendChild(makeBtn('➡ Ngang', sub1 === 'flat' ? '#0F766E' : '#334155', () => {
          obj.isRunning = false; obj.dl1SubMode = 'flat'; obj.alphaDeg = 0; obj.forceF = 0; obj.muStatic = 0; obj.posS = 0.4; obj.v0 = 0; obj.vel = 0;
          redrawSurface(sid); renderPhysCtrlPanel();
        }));
        rowDl1.appendChild(makeBtn('⛰️ Dốc nghỉ', sub1 === 'slope_static' ? '#9333EA' : '#334155', () => {
          obj.isRunning = false; obj.dl1SubMode = 'slope_static'; obj.alphaDeg = 22; obj.forceF = 0; obj.muStatic = 0.60; obj.posS = 0.35; obj.v0 = 0; obj.vel = 0;
          redrawSurface(sid); renderPhysCtrlPanel();
        }));
        rowDl1.appendChild(makeBtn('🎢 Galilê', sub1 === 'galileo' ? '#0F766E' : '#334155', () => {
          obj.isRunning = false; obj.dl1SubMode = 'galileo';
          obj.galAlpha2Deg = typeof obj.galAlpha2Deg === 'number' ? obj.galAlpha2Deg : 32;
          obj.galS = 0; obj.galV = 0;
          redrawSurface(sid); renderPhysCtrlPanel();
        }));
        body.appendChild(rowDl1);

        if (sub1 === 'galileo') {
          const rowGal = document.createElement('div');
          rowGal.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;';
          for (const [lbl, ang, mu] of [['a) Dốc 35°', 35, 0.12], ['b) Hạ 16°', 16, 0.12], ['c) Ngang 0°', 0, 0]]) {
            const isAct = Math.round(obj.galAlpha2Deg ?? 32) === ang;
            rowGal.appendChild(makeBtn(lbl, isAct ? '#0284C7' : '#334155', () => {
              obj.isRunning = false; obj.galAlpha2Deg = ang; obj.muStatic = mu; obj.galS = 0; obj.galV = 0;
              redrawSurface(sid); renderPhysCtrlPanel();
            }));
          }
          body.appendChild(rowGal);
          body.appendChild(makeSlider('Góc máng 2 (α₂)', 0, 40, 1, Math.round(obj.galAlpha2Deg ?? 32), (v) => `${Math.round(v)}°`, (v) => {
            obj.galAlpha2Deg = v;
            if (!obj.isRunning) { obj.galS = 0; obj.galV = 0; }
            redrawSurface(sid);
          }));
        }
      }

      if (obj.presetKey === 'dl3') {
        const subMode = obj.dl3SubMode === 'collide' ? 'collide' : (obj.dl3SubMode === 'wall' ? 'wall' : 'push');
        const rowDl3 = document.createElement('div');
        rowDl3.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;';
        rowDl3.appendChild(makeBtn('🧱 Đẩy', subMode === 'push' ? '#0F766E' : '#334155', () => {
          obj.isRunning = false; obj.dl3SubMode = 'push'; obj.mode = '2vat'; obj.posS = 1.0; obj.vel = 0;
          redrawSurface(sid); renderPhysCtrlPanel();
        }));
        rowDl3.appendChild(makeBtn('💥 Va chạm', subMode === 'collide' ? '#D97706' : '#334155', () => {
          obj.isRunning = false; obj.dl3SubMode = 'collide'; obj.mode = '2vat'; obj.alphaDeg = 0;
          obj.colPos1 = 1.1; obj.colPos2 = 4.5; obj.colV1 = 3.0; obj.colV2 = -1.5;
          obj.colFlash = 0; obj.colImpactF = 0;
          redrawSurface(sid); renderPhysCtrlPanel();
        }));
        rowDl3.appendChild(makeBtn('⚽ Tường', subMode === 'wall' ? '#0284C7' : '#334155', () => {
          obj.isRunning = false; obj.dl3SubMode = 'wall'; obj.wallProg = 0; obj.wallPhase = 'in'; obj.colFlash = 0;
          obj.wallAlphaDeg = typeof obj.wallAlphaDeg === 'number' ? obj.wallAlphaDeg : 0;
          redrawSurface(sid); renderPhysCtrlPanel();
        }));
        body.appendChild(rowDl3);

        if (subMode === 'wall') {
          const rowWallPre = document.createElement('div');
          rowWallPre.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
          rowWallPre.appendChild(makeBtn('⊥ Vuông góc (0°)', Math.round(obj.wallAlphaDeg || 0) === 0 ? '#0F766E' : '#334155', () => {
            obj.isRunning = false; obj.wallAlphaDeg = 0; obj.wallProg = 0; obj.wallPhase = 'in'; obj.colFlash = 0;
            redrawSurface(sid); renderPhysCtrlPanel();
          }));
          rowWallPre.appendChild(makeBtn('↗ Xiên góc (35°)', Math.round(obj.wallAlphaDeg || 0) === 35 ? '#0F766E' : '#334155', () => {
            obj.isRunning = false; obj.wallAlphaDeg = 35; obj.wallProg = 0; obj.wallPhase = 'in'; obj.colFlash = 0;
            redrawSurface(sid); renderPhysCtrlPanel();
          }));
          body.appendChild(rowWallPre);
          body.appendChild(makeSlider('Góc tới α với pháp tuyến', 0, 60, 1, Math.round(obj.wallAlphaDeg || 0), (v) => `${Math.round(v)}°`, (v) => {
            obj.wallAlphaDeg = v;
            if (!obj.isRunning) { obj.wallProg = 0; obj.wallPhase = 'in'; obj.colFlash = 0; }
            redrawSurface(sid);
          }));
        } else {
          body.appendChild(makeSlider('Khối lượng m₁', 1, 10, 0.5, typeof obj.mass1 === 'number' ? obj.mass1 : 2, (v) => `${v.toFixed(1)} kg`, (v) => {
            obj.mass1 = v; redrawSurface(sid);
          }));
          body.appendChild(makeSlider('Khối lượng m₂', 1, 10, 0.5, typeof obj.mass2 === 'number' ? obj.mass2 : 4, (v) => `${v.toFixed(1)} kg`, (v) => {
            obj.mass2 = v; redrawSurface(sid);
          }));
        }
      }

      if (!(obj.presetKey === 'dl3' && (obj.dl3SubMode === 'collide' || obj.dl3SubMode === 'wall')) && !(obj.presetKey === 'dl1' && obj.dl1SubMode === 'galileo')) {
        body.appendChild(makeSlider('Góc dốc α (0° = ngang)', 0, 50, 1, Math.round(obj.alphaDeg || 0), (v) => `${Math.round(v)}°`, (v) => {
          obj.alphaDeg = v;
          if (!obj.isRunning) { obj.posS = v > 0.5 ? 0.35 : 0.4; obj.vel = obj.presetKey === 'dl1' ? (obj.v0 || 0) : 0; }
          redrawSurface(sid);
        }));
        body.appendChild(makeSlider('Lực kéo/đẩy F', 0, 40, 0.5, typeof obj.forceF === 'number' ? obj.forceF : 0, (v) => `${v.toFixed(1)} N`, (v) => {
          obj.forceF = v;
          redrawSurface(sid);
        }));
        body.appendChild(makeSlider('Góc lực β (0° = song song)', -45, 45, 5, Math.round(obj.forceBetaDeg || 0), (v) => `${Math.round(v)}°`, (v) => {
          obj.forceBetaDeg = v;
          redrawSurface(sid);
        }));
      }
      if (!(obj.presetKey === 'dl3' && obj.dl3SubMode === 'wall')) {
        body.appendChild(makeSlider('Hệ số ma sát μ (0 = tắt)', 0, 0.6, 0.05, typeof obj.muStatic === 'number' ? obj.muStatic : 0, (v) => v <= 0 ? 'Tắt (0)' : v.toFixed(2), (v) => {
          obj.muStatic = v;
          redrawSurface(sid);
        }));
      }

      const rowTog = document.createElement('div');
      rowTog.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
      rowTog.appendChild(makeBtn(obj.showForces !== false ? '📐 Lực: Bật' : '📐 Lực: Tắt', obj.showForces !== false ? '#0284C7' : '#334155', () => {
        obj.showForces = obj.showForces === false; redrawSurface(sid); renderPhysCtrlPanel();
      }));
      rowTog.appendChild(makeBtn(obj.showDecomp !== false ? '✂ Chiếu: Bật' : '✂ Chiếu: Tắt', obj.showDecomp !== false ? '#0F766E' : '#334155', () => {
        obj.showDecomp = obj.showDecomp === false; redrawSurface(sid); renderPhysCtrlPanel();
      }));
      rowTog.appendChild(makeBtn(obj.showAxes ? '┼ Ox,Oy: Bật' : '┼ Ox,Oy: Tắt', obj.showAxes ? '#7C3AED' : '#334155', () => {
        obj.showAxes = !obj.showAxes; redrawSurface(sid); renderPhysCtrlPanel();
      }));
      rowTog.appendChild(makeBtn(obj.showStats !== false ? '📊 Số liệu: Bật' : '📊 Số liệu: Tắt', obj.showStats !== false ? '#059669' : '#334155', () => {
        obj.showStats = obj.showStats === false; redrawSurface(sid); renderPhysCtrlPanel();
      }));
      body.appendChild(rowTog);
    } else if (obj.isPendulum || obj.isSpringOscillator) {
      // Hàng 1: Play/Pause + VTCB
      const row1 = document.createElement('div');
      row1.style.cssText = 'display:flex;gap:6px;';
      row1.appendChild(makeBtn(
        obj.isOscillating ? '⏸ Dừng' : '▶ Dao động',
        obj.isOscillating ? '#D97706' : '#16A34A',
        () => {
          obj.isOscillating = !obj.isOscillating;
          if (obj.isOscillating) {
            if (obj.isPendulum) {
              const cur = typeof obj.alphaRad === 'number' ? obj.alphaRad : (28 * Math.PI) / 180;
              obj.ampAlphaRad = Math.max(Math.abs(cur), typeof obj.ampAlphaRad === 'number' ? obj.ampAlphaRad : (28 * Math.PI) / 180);
              obj._oscPhase = Math.acos(Math.max(-1, Math.min(1, cur / Math.max(0.05, obj.ampAlphaRad))));
            } else {
              const cur = typeof obj.dispRatio === 'number' ? obj.dispRatio : 0.8;
              obj._oscAmp = 1.0;
              obj._oscPhase = Math.acos(Math.max(-1, Math.min(1, cur)));
            }
            ensureOscillationLoop(sid);
          }
          redrawSurface(sid);
          renderPhysCtrlPanel();
        }
      ));
      row1.appendChild(makeBtn('↺ Về VTCB', '#475569', () => {
        obj.isOscillating = false;
        if (obj.isPendulum) obj.alphaRad = 0;
        else obj.dispRatio = 0;
        obj._oscPhase = Math.PI * 0.5;
        obj.showSweepArc = false;
        delete obj._sweepStartPhase;
        redrawSurface(sid);
        renderPhysCtrlPanel();
      }));
      body.appendChild(row1);

      // Thanh trượt Biên độ
      if (obj.isPendulum) {
        const curDeg = Math.round(((typeof obj.ampAlphaRad === 'number' ? obj.ampAlphaRad : (28 * Math.PI) / 180) * 180) / Math.PI);
        body.appendChild(makeSlider('Biên độ góc α₀', 10, 70, 1, curDeg, (v) => `${Math.round(v)}°`, (v) => {
          const rad = (v * Math.PI) / 180;
          obj.ampAlphaRad = rad;
          if (!obj.isOscillating) obj.alphaRad = (obj.alphaRad < 0 ? -1 : 1) * rad;
          redrawSurface(sid);
        }));
      } else {
        const curAmp = typeof obj.ampRatio === 'number' ? obj.ampRatio : 0.34;
        body.appendChild(makeSlider('Biên độ (-A .. +A)', 0.16, 0.45, 0.01, curAmp, (v) => `${Math.round((v / 0.34) * 100)}%`, (v) => {
          obj.ampRatio = v;
          redrawSurface(sid);
        }));
        if (obj.orient === 'v') {
          const curDl0 = typeof obj.dl0Ratio === 'number' ? obj.dl0Ratio : 0.65;
          body.appendChild(makeSlider('Vị trí tự nhiên l₀ (Δl₀/A)', 0.20, 1.60, 0.05, curDl0, (v) => `${v.toFixed(2)} A`, (v) => {
            obj.dl0Ratio = v;
            redrawSurface(sid);
          }));
        }
      }

      // Thanh trượt Tốc độ
      const curSpd = typeof obj.oscSpeed === 'number' ? obj.oscSpeed : 1.0;
      body.appendChild(makeSlider('Tốc độ dao động', 0.4, 2.5, 0.1, curSpd, (v) => `${v.toFixed(1)}x`, (v) => {
        obj.oscSpeed = v;
      }));

      // Hàng nút bật/tắt hiển thị
      const row2 = document.createElement('div');
      row2.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      row2.appendChild(makeBtn(
        obj.showForces ? '📐 Ẩn Lực' : '📐 Hiện Lực',
        obj.showForces ? '#DC2626' : '#0284C7',
        () => { obj.showForces = !obj.showForces; redrawSurface(sid); renderPhysCtrlPanel(); }
      ));
      if (obj.isPendulum) {
        row2.appendChild(makeBtn(
          obj.showArc !== false ? '〰 Quỹ đạo: Bật' : '〰 Quỹ đạo: Tắt',
          obj.showArc !== false ? '#0F766E' : '#475569',
          () => { obj.showArc = obj.showArc === false; redrawSurface(sid); renderPhysCtrlPanel(); }
        ));
        row2.appendChild(makeBtn(
          obj.showAngleVal ? '👁 Ẩn độ α' : '👁 Hiện độ α',
          obj.showAngleVal ? '#7C3AED' : '#475569',
          () => { obj.showAngleVal = !obj.showAngleVal; redrawSurface(sid); renderPhysCtrlPanel(); }
        ));
      } else {
        row2.appendChild(makeBtn(
          obj.showMarks !== false ? '📏 Mốc Ox: Bật' : '📏 Mốc Ox: Tắt',
          obj.showMarks !== false ? '#0F766E' : '#475569',
          () => { obj.showMarks = obj.showMarks === false; redrawSurface(sid); renderPhysCtrlPanel(); }
        ));
      }
      body.appendChild(row2);
      // Hàng nút đồng bộ Đường tròn, Trục thời gian & Quét cung lượng giác
      const row3 = document.createElement('div');
      row3.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      row3.appendChild(makeBtn(
        obj.showCircleSync ? '⭕ Đường tròn: Bật' : '⭕ Đường tròn: Tắt',
        obj.showCircleSync ? '#0284C7' : '#334155',
        () => { obj.showCircleSync = !obj.showCircleSync; redrawSurface(sid); renderPhysCtrlPanel(); }
      ));
      row3.appendChild(makeBtn(
        obj.showTimeAxisSync ? '📏 Trục TG: Bật' : '📏 Trục TG: Tắt',
        obj.showTimeAxisSync ? '#0F766E' : '#334155',
        () => { obj.showTimeAxisSync = !obj.showTimeAxisSync; redrawSurface(sid); renderPhysCtrlPanel(); }
      ));
      row3.appendChild(makeBtn(
        '⏭ Nấc đặc biệt',
        '#059669',
        () => {
          obj.isOscillating = false;
          obj.showCircleSync = true;
          const specialDegs = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];
          const curRatio = obj.isPendulum
            ? (typeof obj.alphaRad === 'number' ? obj.alphaRad : 0) / Math.max(0.15, typeof obj.ampAlphaRad === 'number' ? obj.ampAlphaRad : (28 * Math.PI) / 180)
            : (typeof obj.dispRatio === 'number' ? obj.dispRatio : 0);
          let curPhi = typeof obj._oscPhase === 'number' ? obj._oscPhase : Math.acos(Math.max(-1, Math.min(1, curRatio)));
          if (!obj.showSweepArc || typeof obj._sweepStartPhase !== 'number') {
            obj.showSweepArc = true;
            obj._sweepStartPhase = curPhi;
          }
          // Tìm nấc góc đặc biệt tiếp theo ngược chiều kim đồng hồ (> curPhi)
          const TWO_PI = Math.PI * 2;
          const baseTurns = Math.floor(curPhi / TWO_PI);
          let nextPhi = null;
          for (let turn = baseTurns; turn <= baseTurns + 1; turn++) {
            for (const d of specialDegs) {
              const cand = turn * TWO_PI + (d * Math.PI) / 180;
              if (cand > curPhi + 0.03) {
                nextPhi = cand;
                break;
              }
            }
            if (nextPhi !== null) break;
          }
          if (nextPhi === null) nextPhi = curPhi + Math.PI / 6;
          obj._oscPhase = nextPhi;
          if (obj.isPendulum) {
            const amp = typeof obj.ampAlphaRad === 'number' ? Math.max(0.15, obj.ampAlphaRad) : (28 * Math.PI) / 180;
            obj.alphaRad = amp * Math.cos(nextPhi);
          } else {
            obj.dispRatio = Math.cos(nextPhi);
          }
          redrawSurface(sid);
          renderPhysCtrlPanel();
        }
      ));
      row3.appendChild(makeBtn(
        obj.showSweepArc ? '📍 Ẩn M₀' : '📍 Hiện M₀',
        obj.showSweepArc ? '#D97706' : '#334155',
        () => {
          obj.showSweepArc = !obj.showSweepArc;
          if (obj.showSweepArc) {
            obj.showCircleSync = true;
            const curRatio = obj.isPendulum
              ? (typeof obj.alphaRad === 'number' ? obj.alphaRad : 0) / Math.max(0.15, typeof obj.ampAlphaRad === 'number' ? obj.ampAlphaRad : (28 * Math.PI) / 180)
              : (typeof obj.dispRatio === 'number' ? obj.dispRatio : 0);
            obj._oscPhase = typeof obj._oscPhase === 'number' ? obj._oscPhase : Math.acos(Math.max(-1, Math.min(1, curRatio)));
            obj._sweepStartPhase = obj._oscPhase;
          } else {
            delete obj._sweepStartPhase;
          }
          redrawSurface(sid);
          renderPhysCtrlPanel();
        }
      ));
      body.appendChild(row3);
    } else if (obj.isSinCosGraph) {
      const curDeg = Math.round(((typeof obj.phaseRad === 'number' ? obj.phaseRad : -Math.PI * 0.5) * 180) / Math.PI);
      body.appendChild(makeSlider('Trượt pha ban đầu φ₀', -180, 180, 5, curDeg, (v) => `${Math.round(v)}°`, (v) => {
        obj.phaseRad = (v * Math.PI) / 180;
        redrawSurface(sid);
      }));
      const presets = document.createElement('div');
      presets.style.cssText = 'display:flex;gap:4px;';
      for (const [lbl, rad] of [['-π/2', -Math.PI / 2], ['-π/3', -Math.PI / 3], ['0', 0], ['π/3', Math.PI / 3], ['π/2', Math.PI / 2]]) {
        presets.appendChild(makeBtn(lbl, '#334155', () => {
          obj.phaseRad = rad;
          redrawSurface(sid);
          renderPhysCtrlPanel();
        }));
      }
      body.appendChild(presets);
      const row2 = document.createElement('div');
      row2.style.cssText = 'display:flex;gap:6px;';
      row2.appendChild(makeBtn(
        obj.showPhaseInfo ? '🙈 Ẩn φ₀' : '👁 Hiện φ₀',
        obj.showPhaseInfo ? '#DC2626' : '#0284C7',
        () => { obj.showPhaseInfo = !obj.showPhaseInfo; redrawSurface(sid); renderPhysCtrlPanel(); }
      ));
      row2.appendChild(makeBtn(
        obj.snapPhase !== false ? '🧲 Bắt pha: Bật' : '🧲 Bắt pha: Tắt',
        obj.snapPhase !== false ? '#0F766E' : '#475569',
        () => { obj.snapPhase = obj.snapPhase === false; renderPhysCtrlPanel(); }
      ));
      body.appendChild(row2);
    }
    if (!physPanelHoriz) {
      const bTplVert = document.createElement('button');
      bTplVert.type = 'button';
      bTplVert.textContent = '📝 Mẫu làm bài (Mẫu 1–4)';
      bTplVert.style.cssText = 'width:100%;margin-top:6px;padding:7px 10px;border-radius:7px;border:1px solid rgba(56,189,248,0.6);background:rgba(14,116,144,0.42);color:#F8FAFC;font-weight:700;font-size:12px;cursor:pointer;';
      bTplVert.addEventListener('click', (e) => {
        e.stopPropagation();
        openPhysTemplatePopover(bTplVert, obj, title);
      });
      body.appendChild(bTplVert);
    }
    if (physPanelHoriz) {
      applyPhysHorizStrip(el, body);
    }
    if (body && !physPanelHoriz) body.scrollTop = prevScrollTop;
    clampPhysCtrlPanelToViewport(el);
  }

  function redrawSurface(sid) {
    const surf = surfaces[sid];
    if (!surf || !surf.inkCanvas) return;
    const { inkCanvas, dpr, cssWidth, cssHeight } = surf;
    const ctx = inkCanvas.getContext('2d');
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    applySurfaceTransform(ctx, sid, dpr);

    const list = state.annots[sid] || [];
    const isCircuitComp = (o) => Boolean(o && (o.isBoardMask || (typeof o.groupId === 'string' && o.groupId.startsWith('md_'))));
    for (const obj of list) {
      if (isCircuitComp(obj)) continue;
      try {
        NKInkEngine.drawObject(ctx, obj, state.showPointDots, state.showLabels);
      } catch (err) {
        console.warn('drawObject error:', err);
      }
    }
    for (const obj of list) {
      if (!isCircuitComp(obj)) continue;
      try {
        NKInkEngine.drawObject(ctx, obj, state.showPointDots, state.showLabels);
      } catch (err) {
        console.warn('drawObject error:', err);
      }
    }
    drawPerpForceMarks(ctx, list);

    // 1a. Tô đỏ tất cả các điểm (`diem`) hoặc đỉnh hình chuẩn đang chọn
    if (activeSid() === sid) {
      for (const sIdx of state.selectedIndices) {
        const sObj = list[sIdx];
        if (sObj && sObj.type === 'diem' && !sObj.hidden) {
          ctx.save();
          ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
          ctx.beginPath(); ctx.arc(sObj.x, sObj.y, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#EF4444';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.arc(sObj.x, sObj.y, 6.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
      if (Array.isArray(state.selectedVertices)) {
        for (const sv of state.selectedVertices) {
          const pObj = list[sv.objIdx];
          if (!pObj || pObj.hidden) continue;
          const vs = NKInkEngine.getObjectVertices(pObj);
          const vMatch = vs.find((vv) => vv.role === sv.role);
          if (vMatch && !vMatch.invisible) {
            ctx.save();
            ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
            ctx.beginPath(); ctx.arc(vMatch.x, vMatch.y, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#EF4444';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2.0;
            ctx.beginPath(); ctx.arc(vMatch.x, vMatch.y, 6.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // 1. Vẽ Khung bao + 8 điểm neo vuông co dãn/đối xứng + Nút xoay tự do 360° ở lớp dưới
    if (activeSid() === sid && state.selectedIndices.length > 0 && !state.hideSelectionBoxForVertex) {
      for (const sIdx of state.selectedIndices) {
        const sObj = list[sIdx];
        if (!sObj || sObj.hidden) continue;
        if (sObj.type === 'duong' || sObj.type === 'mui_ten') {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = (sObj.width || 2.4) + 9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sObj.x1, sObj.y1);
          ctx.lineTo(sObj.x2, sObj.y2);
          ctx.stroke();
          ctx.restore();
        } else if (sObj.type === 'hcn') {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = (sObj.width || 2.4) + 8;
          ctx.lineJoin = 'round';
          if (Array.isArray(sObj.points) && sObj.points.length >= 3) {
            ctx.beginPath();
            ctx.moveTo(sObj.points[0].x, sObj.points[0].y);
            for (let pi = 1; pi < sObj.points.length; pi++) ctx.lineTo(sObj.points[pi].x, sObj.points[pi].y);
            ctx.closePath();
            ctx.stroke();
          } else {
            ctx.strokeRect(sObj.x, sObj.y, sObj.w, sObj.h);
          }
          ctx.restore();
        } else if (sObj.type === 'elip') {
          const cx = sObj.x + sObj.w * 0.5, cy = sObj.y + sObj.h * 0.5;
          const rx = Math.max(1, Math.abs(sObj.w) * 0.5), ry = Math.max(1, Math.abs(sObj.h) * 0.5);
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = (sObj.width || 2.4) + 8;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, sObj.rotation || 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (Array.isArray(sObj.points) && sObj.points.length >= 2 && (sObj.type === 'tam_giac' || sObj.type === 'to_trong_suot' || sObj.type === 'but')) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = (sObj.width || 2.4) + 8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(sObj.points[0].x, sObj.points[0].y);
          for (let pi = 1; pi < sObj.points.length; pi++) ctx.lineTo(sObj.points[pi].x, sObj.points[pi].y);
          if (sObj.type === 'tam_giac' || sObj.type === 'to_trong_suot') ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }
      const rawBox = getSelectionBox(list, state.selectedIndices);
      const box = rawBox ? {
        x0: (rawBox.x1 - rawBox.x0 < 14) ? (rawBox.x0 + rawBox.x1) * 0.5 - 8 : rawBox.x0,
        x1: (rawBox.x1 - rawBox.x0 < 14) ? (rawBox.x0 + rawBox.x1) * 0.5 + 8 : rawBox.x1,
        y0: (rawBox.y1 - rawBox.y0 < 14) ? (rawBox.y0 + rawBox.y1) * 0.5 - 8 : rawBox.y0,
        y1: (rawBox.y1 - rawBox.y0 < 14) ? (rawBox.y0 + rawBox.y1) * 0.5 + 8 : rawBox.y1
      } : null;
      if (box) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
        ctx.setLineDash([]);

        // Cần nối & Nút xoay tự do 360° màu xanh ngọc (#10B981) ở phía trên khung bao
        const rotH = getRotateHandle(box);
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo((box.x0 + box.x1) * 0.5, box.y0);
        ctx.lineTo(rotH.x, rotH.y);
        ctx.stroke();
        ctx.fillStyle = '#10B981';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rotH.x, rotH.y, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 8 điểm neo vuông co dãn & kéo qua đối diện để lật đối xứng
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 1.5;
        for (const h of getResizeHandles(box)) {
          ctx.beginPath();
          ctx.rect(h.x - 4.8, h.y - 4.8, 9.6, 9.6);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 2. Chỉ vẽ các Điểm điều khiển Đường cong & Đỉnh hình học khi đang ở chế độ Sửa hình động hoặc Chọn/Sửa đúng 1 đối tượng (không hiện hàng loạt chấm tròn gây rối khi chọn nhiều nét để di chuyển!)
    if (typeof updateSelectionQuickBar === 'function') updateSelectionQuickBar(sid);
    const isSingleSelectTool = (state.tool === 'chon' || state.tool === 'chinh_sua' || state.tool === 'chinh_hinh_dong') && activeSid() === sid && state.selectedIndices.length === 1;
    const singleSelObj = isSingleSelectTool ? list[state.selectedIndices[0]] : null;
    const isSingleCurve = Boolean(singleSelObj && (singleSelObj.waveRole === 'hyperbola' || (singleSelObj.bezierCtrlPts && singleSelObj.bezierCtrlPts.length === 4)));
    const showCtrlVerts = (state.showPointDots && isSingleSelectTool) || isSingleCurve;
    if (showCtrlVerts) {
      const indicesToShow = state.selectedIndices;

      if (indicesToShow.length > 0) {
        ctx.save();
        for (const idx of indicesToShow) {
          const obj = list[idx];
          if (!obj || obj.hidden || obj.groupId) continue;
          if (obj.type === 'but' && !obj.curveType && obj.waveRole !== 'hyperbola' && !(obj.bezierCtrlPts && obj.bezierCtrlPts.length === 4)) continue;
          const verts = NKInkEngine.getObjectVertices(obj);

          // Vẽ 2 cánh tay đòn tiếp tuyến P0->C1 và P3->C2 cho đường cong tự do Bézier
          if (obj.bezierCtrlPts && obj.bezierCtrlPts.length === 4) {
            const [p0, c1, c2, p3] = obj.bezierCtrlPts;
            ctx.save();
            ctx.strokeStyle = '#FB923C';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y); ctx.lineTo(c1.x, c1.y);
            ctx.moveTo(p3.x, p3.y); ctx.lineTo(c2.x, c2.y);
            ctx.stroke();
            ctx.restore();
          }

          // Vẽ đường nối mờ giữa các điểm điều khiển đường cong Toán-Lý (Parabol, Cung tròn, Sóng Sin, Hyperbol)
          if (obj.curveControls && obj.curveControls.length >= 3) {
            ctx.save();
            ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
            ctx.lineWidth = 1.3;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(obj.curveControls[0].x, obj.curveControls[0].y);
            for (let k = 1; k < obj.curveControls.length; k++) {
              ctx.lineTo(obj.curveControls[k].x, obj.curveControls[k].y);
            }
            ctx.stroke();
            ctx.restore();
          }

          for (const v of verts) {
            if (v.readOnly || v.invisible) continue;
            if (v.isTangentHandle) {
              // Tay nắm tiếp tuyến C1, C2: Nút tròn màu cam viền trắng
              ctx.fillStyle = '#FB923C';
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(v.x, v.y, 7.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else if (v.isMidCurve) {
              // Điểm uốn giữa nằm ngay trên đường cong: Nút tròn vàng/xanh nổi bật có tâm chấm nhỏ
              ctx.fillStyle = '#00E5FF';
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(v.x, v.y, 8.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.fillStyle = v.isCurveControl ? '#00E5FF' : '#FEF08A';
              ctx.strokeStyle = v.isCurveControl ? '#0F172A' : '#0284C7';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(v.x, v.y, v.isCurveControl ? 8.2 : 7.0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }
    }

    ctx.restore();
    redrawActiveLayer(sid);
    if (typeof tvSkipNextSurfaceSync !== 'undefined' && tvSkipNextSurfaceSync) {
      tvSkipNextSurfaceSync = false;
    } else if (typeof scheduleTvFrameSync === 'function') {
      scheduleTvFrameSync('surface');
    }
  }

  function drawGrid(gridCanvas, cssW, cssH, dpr, isBoard) {
    const ctx = gridCanvas.getContext('2d');
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    if (isBoard) {
      const bgMap = { green: '#0B6251', black: '#000000', white: '#FFFFFF', cream: '#FDF6E3' };
      ctx.fillStyle = bgMap[state.boardTheme] || '#0B6251';
      ctx.fillRect(0, 0, cssW, cssH);
    }

    const gMode = isBoard ? state.boardGridMode : 'grid';
    const gridEnabled = isBoard ? state.showBoardGrid : state.showGrid;
    if (gridEnabled && gMode !== 'none') {
      let subCol = 'rgba(180, 205, 235, 0.32)';
      let mainCol = 'rgba(140, 175, 220, 0.55)';
      if (isBoard) {
        if (state.boardTheme === 'green' || state.boardTheme === 'black') {
          subCol = 'rgba(255, 255, 255, 0.045)';
          mainCol = 'rgba(255, 255, 255, 0.10)';
        } else if (state.boardTheme === 'white') {
          subCol = 'rgba(148, 163, 184, 0.15)';
          mainCol = 'rgba(100, 116, 139, 0.28)';
        } else if (state.boardTheme === 'cream') {
          subCol = 'rgba(180, 155, 110, 0.14)';
          mainCol = 'rgba(145, 120, 75, 0.26)';
        }
      } else if (state.pdfTheme === 'board' || state.pdfTheme === 'night') {
        subCol = 'rgba(255, 255, 255, 0.06)';
        mainCol = 'rgba(255, 255, 255, 0.13)';
      }

      if (isBoard) {
        // Lưới ô ly đồng bộ với Camera Vô Hạn (panX, panY, zoom) của Bảng Xanh — nét mảnh nhạt dịu mắt!
        const cam = state.boardCam;
        const baseStep = state.gridStep || 20;
        const wx0 = -cam.panX / cam.zoom;
        const wy0 = -cam.panY / cam.zoom;
        const wx1 = (cssW - cam.panX) / cam.zoom;
        const wy1 = (cssH - cam.panY) / cam.zoom;
        const iStart = Math.floor(wx0 / baseStep) - 1;
        const iEnd = Math.ceil(wx1 / baseStep) + 1;
        const jStart = Math.floor(wy0 / baseStep) - 1;
        const jEnd = Math.ceil(wy1 / baseStep) + 1;

        ctx.save();
        ctx.setTransform(dpr * cam.zoom, 0, 0, dpr * cam.zoom, dpr * cam.panX, dpr * cam.panY);
        ctx.lineWidth = 0.65 / cam.zoom;

        if (gMode === 'dots') {
          ctx.fillStyle = mainCol;
          const r = 1.6 / cam.zoom;
          for (let i = iStart; i <= iEnd; i++) {
            for (let j = jStart; j <= jEnd; j++) {
              ctx.beginPath();
              ctx.arc(i * baseStep, j * baseStep, (i % 4 === 0 && j % 4 === 0) ? r * 1.4 : r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else {
          if (gMode === 'grid') {
            for (let i = iStart; i <= iEnd; i++) {
              const x = i * baseStep;
              ctx.strokeStyle = ((i % 4) + 4) % 4 === 0 ? mainCol : subCol;
              ctx.beginPath(); ctx.moveTo(x, wy0); ctx.lineTo(x, wy1); ctx.stroke();
            }
          }
          for (let j = jStart; j <= jEnd; j++) {
            const y = j * baseStep;
            ctx.strokeStyle = ((j % 4) + 4) % 4 === 0 ? mainCol : subCol;
            ctx.beginPath(); ctx.moveTo(wx0, y); ctx.lineTo(wx1, y); ctx.stroke();
          }
        }

        // Dấu thập Gốc tọa độ (0,0) trong không gian vô hạn
        const ox = Math.round(cssW * 0.5), oy = Math.round(cssH * 0.5);
        ctx.strokeStyle = (state.boardTheme === 'green' || state.boardTheme === 'black')
          ? 'rgba(255, 214, 10, 0.65)'
          : 'rgba(217, 119, 6, 0.72)';
        ctx.fillStyle = ctx.strokeStyle;
        ctx.lineWidth = 1.4 / cam.zoom;
        ctx.beginPath();
        ctx.moveTo(ox - 12 / cam.zoom, oy); ctx.lineTo(ox + 12 / cam.zoom, oy);
        ctx.moveTo(ox, oy - 12 / cam.zoom); ctx.lineTo(ox, oy + 12 / cam.zoom);
        ctx.stroke();
        ctx.font = `600 ${Math.round(11 / cam.zoom)}px "Segoe UI", sans-serif`;
        ctx.fillText('Gốc (0,0)', ox + 6 / cam.zoom, oy - 6 / cam.zoom);
        ctx.restore();
      } else {
        const step = state.gridStep || 16;
        ctx.lineWidth = 0.8;
        for (let x = 0, i = 0; x <= cssW; x += step, i++) {
          ctx.strokeStyle = i % 4 === 0 ? mainCol : subCol;
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, cssH); ctx.stroke();
        }
        for (let y = 0, i = 0; y <= cssH; y += step, i++) {
          ctx.strokeStyle = i % 4 === 0 ? mainCol : subCol;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cssW, y); ctx.stroke();
        }
      }
    }
    ctx.restore();
    if (typeof tvVidActiveDirty !== 'undefined' && typeof tvStreamMode !== 'undefined' && tvStreamMode !== 'vector') {
      tvVidActiveDirty = true;
    }
  }

  // ============================================================================
  // CUỘN QUÁN TÍNH TỰ NHIÊN THEO TỐC ĐỘ VUỐT (CHUẨN HÓA THEO THỜI GIAN 60/120HZ)
  // Không bao giờ chạy vọt 1 mạch đến trang cuối trên iPad Pro 120Hz!
  // ============================================================================
  let inertiaRaf = null;
  function stopInertia() {
    if (inertiaRaf) {
      cancelAnimationFrame(inertiaRaf);
      inertiaRaf = null;
    }
  }
  function startInertiaScroll(vxPerMs, vyPerMs, isBoard = false) {
    stopInertia();
    // Giới hạn vận tốc tối đa ở mức tự nhiên (1.65 px/ms) để vuốt nhẹ chạy nhẹ, vuốt nhanh chạy vừa phải
    const maxV = isBoard ? 2.2 : 1.65;
    let vx = Math.max(-maxV, Math.min(maxV, vxPerMs));
    let vy = Math.max(-maxV, Math.min(maxV, vyPerMs));
    if (Math.hypot(vx, vy) < 0.08) return;

    let lastTime = performance.now();
    function step(now) {
      const dt = Math.min(34, Math.max(4, now - lastTime));
      lastTime = now;
      if (Math.hypot(vx, vy) < 0.03) {
        inertiaRaf = null;
        return;
      }
      const dx = vx * dt;
      const dy = vy * dt;
      if (isBoard) {
        state.boardCam.panX += dx;
        state.boardCam.panY += dy;
        updateBoardCameraHud();
        if (surfaces.board) {
          drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
          redrawSurface('board');
        }
      } else {
        pdfScroll.scrollLeft -= dx;
        pdfScroll.scrollTop -= dy;
      }
      // Ma sát chuẩn hóa theo thời gian thực (đồng đều giữa iPad 60Hz và 120Hz, dừng êm sau ~0.35s)
      const decay = Math.pow(0.86, dt / 16.67);
      vx *= decay;
      vy *= decay;
      inertiaRaf = requestAnimationFrame(step);
    }
    inertiaRaf = requestAnimationFrame(step);
  }

  // ============================================================================
  // THƯỚC KẺ TƯƠNG TÁC XOAY 360° & HÚT NÉT BÚT DỌC CẠNH THƯỚC
  // ============================================================================
  function snapSmartGridPoint(sid, pos) {
    const gridEnabled = sid === 'board' ? state.showBoardGrid : state.showGrid;
    if (!gridEnabled || !state.snapPoint || !pos) return null;
    const step = sid === 'board' ? (state.gridStep || 20) : (state.gridStep || 16);
    const zoom = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
    const tol = Math.min(step * 0.42, (sid === 'board' ? 8 / zoom : 7));
    const gx = Math.round(pos.x / step) * step;
    const gy = Math.round(pos.y / step) * step;
    if (Math.hypot(pos.x - gx, pos.y - gy) <= tol) {
      return { x: gx, y: gy, label: '⊞ Góc lưới' };
    }
    return null;
  }

  function snapPointToRulerEdge(inkCanvas, worldPt, sid, startWorldPt = null) {
    if (!state.ruler.visible) return null;
    const r = inkCanvas.getBoundingClientRect();
    let sx, sy;
    if (sid === 'board') {
      sx = r.left + worldPt.x * state.boardCam.zoom + state.boardCam.panX;
      sy = r.top + worldPt.y * state.boardCam.zoom + state.boardCam.panY;
    } else {
      sx = r.left + worldPt.x;
      sy = r.top + worldPt.y;
    }
    const rad = (state.ruler.angleDeg * Math.PI) / 180;
    const cosA = Math.cos(rad), sinA = Math.sin(rad);
    const dx = sx - state.ruler.cx, dy = sy - state.ruler.cy;
    const localU = dx * cosA + dy * sinA;
    const localV = -dx * sinA + dy * cosA;
    const halfW = state.ruler.widthPx * 0.5;
    const halfH = state.ruler.heightPx * 0.5;

    if (Math.abs(localU) <= halfW + 25) {
      let edgeV = null;
      if (Math.abs(localV - (-halfH)) <= 28) edgeV = -halfH - 2;
      else if (Math.abs(localV - halfH) <= 28) edgeV = halfH + 2;
      if (edgeV !== null) {
        const clampedU = Math.max(-halfW, Math.min(halfW, localU));
        const snapSx = state.ruler.cx + clampedU * cosA - edgeV * sinA;
        const snapSy = state.ruler.cy + clampedU * sinA + edgeV * cosA;
        let wx, wy;
        if (sid === 'board') {
          wx = (snapSx - r.left - state.boardCam.panX) / state.boardCam.zoom;
          wy = (snapSy - r.top - state.boardCam.panY) / state.boardCam.zoom;
        } else {
          wx = snapSx - r.left;
          wy = snapSy - r.top;
        }
        let lenCm = '';
        if (startWorldPt) {
          const distPx = Math.hypot(wx - startWorldPt.x, wy - startWorldPt.y);
          lenCm = ` • ${(distPx / 32).toFixed(1)} cm`;
        }
        return { x: wx, y: wy, label: `📏 Cạnh thước (${state.ruler.angleDeg}°${lenCm})` };
      }
    }
    return null;
  }

  // ============================================================================
  // GẮN SỰ KIỆN TƯƠNG TÁC BÚT APPLE PENCIL 120HZ + KÉO ĐIỂM ĐƯỜNG CONG
  // ============================================================================
  let isMultiTouch = false;
  let spacePanActive = false;
  const activeActCancels = {};
  function cancelAllSurfaceActs() {
    Object.values(activeActCancels).forEach((fn) => {
      try { fn(); } catch (_) {}
    });
  }

  function bindSurfaceEvents(sid, inkCanvas) {
    ensureStacks(sid);
    let act = null;
    let holdTimer = null;
    let touchHoldTimer = null;
    let lastTapTime = 0, lastTapIdx = -1;
    const inkProc = new NKInkEngine.AdaptiveInkProcessor();

    function clearTouchHold() {
      if (touchHoldTimer) {
        clearTimeout(touchHoldTimer);
        touchHoldTimer = null;
      }
    }

    activeActCancels[sid] = () => {
      clearHold();
      clearTouchHold();
      if (act) {
        const s = surfaces[sid];
        if (s) {
          s.previewObj = null;
          s.marqueeBox = null;
          s.snapBadge = null;
          redrawActiveLayer(sid);
        }
        act = null;
      }
    };

    function localPos(e, cachedRect = null) {
      const r = cachedRect || inkCanvas.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      if (sid === 'board') {
        return {
          x: (sx - state.boardCam.panX) / state.boardCam.zoom,
          y: (sy - state.boardCam.panY) / state.boardCam.zoom
        };
      }
      return { x: sx, y: sy };
    }

    function drawIncrementalSegment(prevPt, ctrlPt, nextPt, color, width, dashed, isHighlighter) {
      const surf = surfaces[sid];
      if (!surf || !surf.activeCanvas) return;
      const ctx = surf.activeCanvas.getContext('2d');
      ctx.save();
      applySurfaceTransform(ctx, sid, surf.dpr);
      ctx.strokeStyle = color;
      ctx.lineWidth = isHighlighter ? width * 5.5 : width;
      ctx.lineCap = isHighlighter ? 'square' : 'round';
      ctx.lineJoin = 'round';
      if (isHighlighter) ctx.globalAlpha = 0.34;
      if (dashed) ctx.setLineDash([width * 2.5, width * 1.9]);
      else ctx.setLineDash([]);
      const m1x = (prevPt.x + ctrlPt.x) * 0.5;
      const m1y = (prevPt.y + ctrlPt.y) * 0.5;
      const m2x = (ctrlPt.x + nextPt.x) * 0.5;
      const m2y = (ctrlPt.y + nextPt.y) * 0.5;
      ctx.beginPath();
      ctx.moveTo(m1x, m1y);
      ctx.quadraticCurveTo(ctrlPt.x, ctrlPt.y, m2x, m2y);
      ctx.stroke();
      ctx.restore();
    }

    function clearHold() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    }

    inkCanvas.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.pointerType === 'pen') {
        isMultiTouch = false;
      } else if (isMultiTouch) {
        return;
      }
      stopInertia();
      if (sid === 'board') {
        state.mode = 'board';
      } else if (typeof sid === 'number') {
        state.mode = 'pdf';
        state.activeSurfaceId = sid;
        state.currentPage = sid;
        attachSharedActiveCanvas(sid);
        updateStatusPage();
      }

      const isPen = e.pointerType === 'pen';
      const isTouch = e.pointerType === 'touch';

      // Chế độ Remote GoChek SS100 khi đang Quay Live 1 Slide:
      // Khóa nét vẽ từ chuột Bluetooth/AssistiveTouch & ngón tay để vuốt/bấm GoChek chuyển dòng mượt mà,
      // trong khi bút Apple Pencil (isPen) vẫn viết/vẽ trực tiếp bình thường 100%!
      if (state.liveSlideMode && state.liveRemoteSwipeMode && typeof sid === 'number' && !isPen) {
        return;
      }

      // Chống chạm tay:
      // - Trên trang PDF: Nhường 100% cho cuộn gốc mượt chuẩn iPadOS (Native UIScrollView, bám đúng tốc độ ngón tay, không bao giờ nhảy trang!)
      // - Trên Bảng xanh vô hạn: Dùng kéo camera JS có quán tính êm nhẹ
      // - Giữ 1 ngón tay yên ~480ms trên nền (kể cả khi đang chọn Bút hay Kéo) -> Hiện menu nhanh (Dán ảnh Clipboard, Ẩn/hiện lưới, Dựng nhanh hình Toán Lý, Nền bảng)
      if (isTouch && (state.palmRejection || state.tool === 'tay')) {
        if (state.palmRejection && state.tool !== 'tay' && !window._nkPalmHintShown) {
          window._nkPalmHintShown = true;
          notify('✋ Đang bật Chống chạm tay (chỉ nhận bút Apple Pencil). Bấm nút ✋ ở thanh trái để vẽ bằng ngón tay!');
        }
        if (isValidFingerPointer(e)) {
          const sx0 = e.clientX, sy0 = e.clientY;
          const cachedR0 = inkCanvas.getBoundingClientRect();
          const worldP0 = localPos(e, cachedR0);
          const isMobileGonPdf = document.body.classList.contains('mobile-student-mode') && typeof sid === 'number';
          clearTouchHold();
          touchHoldTimer = setTimeout(() => {
            touchHoldTimer = null;
            if (isMultiTouch || isPenActiveDown || (performance.now() - lastPenActivityTs < 500)) return;
            if (act && act.mode === 'pan' && act.panStarted) return;
            act = null;
            if (isMobileGonPdf) {
              ensureStacks(sid);
              pushUndo(sid);
              const r = Math.max(7, 8.5 * (state.zoom || 1));
              const circleObj = {
                id: (typeof nextObjId === 'function' ? nextObjId() : ('c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6))),
                type: 'elip',
                isCircle: true,
                x: worldP0.x - r,
                y: worldP0.y - r,
                w: r * 2,
                h: r * 2,
                color: '#ef4444',
                width: Math.max(1.6, 1.8 * (state.zoom || 1)),
                dashed: false,
                rotation: 0
              };
              if (!Array.isArray(state.annots[sid])) state.annots[sid] = [];
              state.annots[sid].push(circleObj);
              state.currentPage = sid;
              state.activeSurfaceId = sid;
              redrawSurface(sid);
              try { if (navigator.vibrate) navigator.vibrate(18); } catch (_) {}
              notify('⭕ Đã khoanh đáp án (Chạm 2 ngón để Undo)');
            } else {
              showCanvasContextMenu(sid, sx0, sy0, worldP0);
            }
          }, isMobileGonPdf ? 380 : 480);
          const t0 = performance.now();
          act = {
            mode: 'pan',
            pointerId: e.pointerId,
            isBoardPan: sid === 'board',
            panStarted: false,
            sx: sx0, sy: sy0,
            samples: [{ x: sx0, y: sy0, t: t0 }],
            sl: sid === 'board' ? state.boardCam.panX : pdfScroll.scrollLeft,
            st: sid === 'board' ? state.boardCam.panY : pdfScroll.scrollTop
          };
        }
        return;
      }

      if (isPen && state.tool === 'tay') {
        setTool('but');
      }

      e.preventDefault();
      // Khi đặt bút Apple Pencil lên trang PDF, khóa touch-action = 'none' trong suốt nét vẽ để iPadOS không bao giờ gửi pointercancel khi giữ bút nắn thẳng!
      if (sid !== 'board') {
        inkCanvas.style.touchAction = 'none';
      }
      try { inkCanvas.setPointerCapture(e.pointerId); } catch (_) {}

      const cachedRect = inkCanvas.getBoundingClientRect();
      let pos = localPos(e, cachedRect);
      const list = state.annots[sid];
      const surf = surfaces[sid];

      if (state.tool === 'tay' || spacePanActive) {
        // Trên PDF nếu đang dùng ngón tay thì để iPadOS cuộn gốc; nếu dùng chuột PC thì kéo JS
        if (isTouch && sid !== 'board') return;
        if (spacePanActive) inkCanvas.style.cursor = 'grabbing';
        const t0 = performance.now();
        act = {
          mode: 'pan',
          isBoardPan: sid === 'board',
          sx: e.clientX, sy: e.clientY,
          samples: [{ x: e.clientX, y: e.clientY, t: t0 }],
          sl: sid === 'board' ? state.boardCam.panX : pdfScroll.scrollLeft,
          st: sid === 'board' ? state.boardCam.panY : pdfScroll.scrollTop
        };
        return;
      }

      if (state.tool === 'dung_diem') {
        const zoom = sid === 'board' ? Math.max(0.5, (state.boardCam && state.boardCam.zoom) || 1) : 1;
        let attachedRef = null;
        let intersectRefVal = null;
        if (!state.forceFreePoint && typeof projectPointOntoObject === 'function') {
          const tolInt = 20 / zoom;
          const nearObjs = [];
          let bestObj = null, bestProj = null, bestD = 16 / zoom;
          for (const o of list) {
            if (!o || o.hidden || o.type === 'diem' || o.type === 'chu' || o.type === 'ghi_chu' || o.type === 'cong_thuc') continue;
            if (o.trigSweepRef || o.rightAngleRef || o.cornerRightAngleRef || o.angleArcRef) continue;
            const proj = projectPointOntoObject(o, pos.x, pos.y);
            if (proj && proj.dist < tolInt) {
              nearObjs.push({ o, proj, segIdx: typeof proj.segIdx === 'number' ? proj.segIdx : (typeof proj.edgeIdx === 'number' ? proj.edgeIdx : 0) });
            }
            if (proj && proj.dist < bestD) {
              bestD = proj.dist; bestObj = o; bestProj = proj;
            }
          }
          if (nearObjs.length >= 2 && typeof computeObjectIntersection === 'function') {
            let bestIp = null, bestIpD = 18 / zoom, bestPair = null;
            for (let i = 0; i < nearObjs.length; i++) {
              for (let j = i + 1; j < nearObjs.length; j++) {
                const a = nearObjs[i], b = nearObjs[j];
                const ip = computeObjectIntersection(a.o, a.segIdx, b.o, b.segIdx, pos);
                if (ip) {
                  const dIp = Math.hypot(ip.x - pos.x, ip.y - pos.y);
                  if (dIp < bestIpD) {
                    bestIpD = dIp; bestIp = ip; bestPair = [a, b];
                  }
                }
              }
            }
            if (bestIp && bestPair) {
              pos = { x: bestIp.x, y: bestIp.y };
              intersectRefVal = {
                id1: ensureGeomId(bestPair[0].o),
                segIdx1: bestPair[0].segIdx,
                id2: ensureGeomId(bestPair[1].o),
                segIdx2: bestPair[1].segIdx
              };
            }
          }
          if (!intersectRefVal && bestObj && bestProj) {
            pos = { x: bestProj.x, y: bestProj.y };
            attachedRef = {
              kind: bestObj.type,
              id: ensureGeomId(bestObj),
              t: bestProj.t,
              theta: bestProj.theta,
              segIdx: bestProj.segIdx,
              edgeIdx: bestProj.edgeIdx
            };
          }
        }
        if (!intersectRefVal && !attachedRef) {
          const gSnap = snapSmartGridPoint(sid, pos);
          if (gSnap) pos = { x: gSnap.x, y: gSnap.y };
        }
        const lbl = nextPointLabel(list);
        state.showLabels = true;
        pushUndo(sid);
        const newPt = { type: 'diem', x: pos.x, y: pos.y, text: lbl, color: activeColor() };
        if (intersectRefVal) newPt.intersectRef = intersectRefVal;
        else if (attachedRef) newPt.onObjRef = attachedRef;
        ensureGeomId(newPt);
        list.push(newPt);
        redrawSurface(sid);
        notify(intersectRefVal ? `✕ Đã dựng giao điểm ${lbl}!` : (attachedRef ? `🎯 Đã dựng điểm ${lbl} gắn trên đường!` : `• Đã dựng điểm ${lbl}`));
        return;
      }

      if (state.tool === 'geom_construct' && geomConstructState) {
        handleGeomConstructTap(sid, pos, list);
        return;
      }

      if (state.tool === 'dung_doan' || state.tool === 'dung_mui_ten') {
        handleLinkedLineToolDown(sid, pos, list, cachedRect);
        return;
      }

      if (state.tool === 'dung_tron') {
        handleCircleToolDown(sid, pos, list);
        return;
      }

      if (state.tool === 'dung_da_giac') {
        handlePolygonToolDown(sid, pos, list);
        return;
      }

      if (state.tool === 'them_chu' || state.tool === 'ghi_chu' || state.tool === 'cong_thuc') {
        const tMode = state.tool === 'ghi_chu' ? 'ghi_chu' : (state.tool === 'cong_thuc' ? 'cong_thuc' : 'chu');
        openInlineTextEditor(sid, pos.x, pos.y, e.clientX, e.clientY, tMode, null);
        return;
      }

      // Kiểm tra ở chế độ Chọn/Sửa và Hình động (Khi đang dùng Bút viết thì KHÔNG tự động bắt điểm điều khiển để Thầy viết tiếp mượt mà)
      if (state.tool === 'chon' || state.tool === 'chinh_sua' || state.tool === 'chinh_hinh_dong') {
        const hitScale = sid === 'board' ? 1 / Math.max(0.5, state.boardCam.zoom) : 1;

        if (window._pendingSymmetryPick && window._pendingSymmetryPick.sid === sid) {
          const sym = window._pendingSymmetryPick;
          try { inkCanvas.releasePointerCapture(e.pointerId); } catch (_) {}
          if (sym.mode === 'point') {
            let bestPt = null, bestPtD = 24 * hitScale;
            for (const o of list) {
              if (!o || o.hidden || o.type !== 'diem') continue;
              const d = Math.hypot(pos.x - o.x, pos.y - o.y);
              if (d < bestPtD) { bestPtD = d; bestPt = o; }
            }
            const sp = bestPt ? null : NKInkEngine.findNearestSnapPoint(list, pos.x, pos.y);
            const fallbackPt = sp ? { x: sp.x, y: sp.y } : { x: pos.x, y: pos.y };
            window._pendingSymmetryPick = null;
            applyDynamicSymmetry(sid, sym.indices, 'point', bestPt, fallbackPt);
            notify(bestPt ? '🎯 Đã tạo điểm đối xứng động qua điểm!' : '🎯 Đã tạo hình đối xứng qua điểm!');
            return;
          } else if (sym.mode === 'line') {
            let bestLine = null, bestD = 22 * hitScale;
            for (const o of list) {
              if (!o || o.hidden) continue;
              if (o.type === 'duong' || o.type === 'mui_ten') {
                const d = NKInkEngine.distToSegment(pos.x, pos.y, o.x1, o.y1, o.x2, o.y2);
                if (d < bestD) { bestD = d; bestLine = o; }
              }
            }
            if (!bestLine) {
              notify('⚠️ Hãy chạm đúng vào 1 đường thẳng / đoạn thẳng làm trục đối xứng!');
              return;
            }
            window._pendingSymmetryPick = null;
            applyDynamicSymmetry(sid, sym.indices, 'line', bestLine, null);
            notify('╱ Đã tạo đối xứng động qua đường thẳng!');
            return;
          }
        }

        // ƯU TIÊN SỐ 1: Luôn bắt Điểm dựng (`diem`) trước tiên (kể cả khi tắt hiện nút điều khiển); sau đó mới đến đỉnh hình chuẩn & điểm điều khiển
        const isSingleSelHit = (state.tool === 'chon' || state.tool === 'chinh_sua') && state.selectedIndices.length === 1;
        const singleHitObj = isSingleSelHit ? list[state.selectedIndices[0]] : null;
        const isSingleHitCurve = Boolean(singleHitObj && singleHitObj.bezierCtrlPts && singleHitObj.bezierCtrlPts.length === 4);
        const isSingleHitMeas = Boolean(singleHitObj && (singleHitObj.isMeasurementLab || singleHitObj.type === 'measurement_lab' || singleHitObj.isKinematicsLab || singleHitObj.type === 'kinematics_lab' || singleHitObj.isOscWaveLab || singleHitObj.type === 'osc_wave_lab' || singleHitObj.isVL12Lab || singleHitObj.type === 'vl12_lab'));
        const canHitCtrlVerts = state.showPointDots || state.tool === 'chinh_hinh_dong' || isSingleHitCurve || isSingleHitMeas;
        {
          const baseRad = state.tool === 'chon' ? 16 : 22;
          const hitRadius = sid === 'board' ? baseRad / Math.max(0.5, state.boardCam.zoom) : baseRad;
          const allIndicesRev = list.map((_, i) => i).reverse();
          const ctrlIndices = canHitCtrlVerts
            ? (state.tool === 'chinh_hinh_dong' || (state.tool === 'chon' && state.showPointDots)
                ? allIndicesRev
                : state.selectedIndices.slice().reverse())
            : [];

          // Kiểm tra chạm vào nhãn lực của mô phỏng Động lực học (S01–S10): kéo tự do quanh đầu vectơ, tự chạy theo vật khi chuyển động
          if (typeof NKDynamicsLab !== 'undefined' && typeof NKDynamicsLab.hitTestLabel === 'function') {
            let bestDynHit = null;
            for (let objIdx = list.length - 1; objIdx >= 0; objIdx--) {
              const obj = list[objIdx];
              if (!obj || obj.hidden || !obj.isDynamicsLab) continue;
              const hit = NKDynamicsLab.hitTestLabel(obj, pos.x, pos.y, hitScale);
              if (hit && (!bestDynHit || hit.dist < bestDynHit.dist)) {
                bestDynHit = { objIdx, obj, hit };
              }
            }
            if (bestDynHit) {
              pushUndo(sid);
              bestDynHit.obj._activeDragLabelKey = bestDynHit.hit.key;
              redrawSurface(sid);
              act = { mode: 'drag_dyn_label', rect: cachedRect, objIdx: bestDynHit.objIdx, labelKey: bestDynHit.hit.key };
              notify(`🏷 Nhãn "${bestDynHit.hit.label}": Kéo quanh đầu lực để đổi vị trí.`);
              return;
            }
          }

          // Kiểm tra chạm vào nhãn tên điểm/đoạn/đỉnh đa giác để kéo xoay quanh đối tượng (bán kính 8..36px giống EXE)
          if (state.showLabels) {
            for (let objIdx = list.length - 1; objIdx >= 0; objIdx--) {
              const obj = list[objIdx];
              if (!obj || obj.hidden) continue;
              if (Array.isArray(obj.points) && Array.isArray(obj.vertexLabels)) {
                const offs = Array.isArray(obj.vertexLabelOffsets) ? obj.vertexLabelOffsets : [];
                for (let vIdx = 0; vIdx < obj.points.length; vIdx++) {
                  const vLbl = obj.vertexLabels[vIdx];
                  if (!vLbl) continue;
                  const vp = obj.points[vIdx];
                  const off = offs[vIdx];
                  const lox = (off && typeof off.dx === 'number') ? off.dx : 6;
                  const loy = (off && typeof off.dy === 'number') ? off.dy : -6;
                  const lx = vp.x + lox + 4, ly = vp.y + loy - 5;
                  const dLbl = Math.hypot(pos.x - lx, pos.y - ly);
                  const dAnchor = Math.hypot(pos.x - vp.x, pos.y - vp.y);
                  if (dLbl <= 20 * hitScale && dLbl <= dAnchor + 4) {
                    pushUndo(sid);
                    state.selectedIndices = [objIdx];
                    redrawSurface(sid);
                    act = { mode: 'drag_label', rect: cachedRect, objIdx, vertexIdx: vIdx };
                    notify(`🏷 Nhãn "${vLbl}": Kéo quanh đỉnh để đổi vị trí.`);
                    return;
                  }
                }
              }
              if (!obj.text) continue;
              if (obj.type !== 'diem' && obj.type !== 'duong' && obj.type !== 'mui_ten') continue;
              const ax = obj.type === 'diem' ? obj.x : (obj.x1 + obj.x2) * 0.5;
              const ay = obj.type === 'diem' ? obj.y : (obj.y1 + obj.y2) * 0.5;
              const lox = typeof obj.labelDx === 'number' ? obj.labelDx : (obj.type === 'diem' ? 7 : 8);
              const loy = typeof obj.labelDy === 'number' ? obj.labelDy : (obj.type === 'diem' ? -6 : -8);
              const lx = ax + lox + 4, ly = ay + loy - 5;
              const dLbl = Math.hypot(pos.x - lx, pos.y - ly);
              const dAnchor = Math.hypot(pos.x - ax, pos.y - ay);
              if (dLbl <= 18 * hitScale && dLbl <= dAnchor + 4) {
                pushUndo(sid);
                state.selectedIndices = [objIdx];
                redrawSurface(sid);
                act = { mode: 'drag_label', rect: cachedRect, objIdx };
                notify(`🏷 Nhãn "${obj.text}": Kéo quanh đối tượng để đổi vị trí.`);
                return;
              }
            }
          }

          // Pass 0: `diem` trước nhất (luôn bật) -> Pass 1: Đỉnh hình học (`tam_giac`, `hcn`, `elip`) & đầu mút tự do -> Pass 2: Đầu mút đã liên kết
          const maxPass = canHitCtrlVerts ? 3 : 1;
          for (let pass = 0; pass < maxPass; pass++) {
            const passIndices = pass === 0 ? allIndicesRev : ctrlIndices;
            for (const objIdx of passIndices) {
              const obj = list[objIdx];
              if (!obj || obj.hidden || obj.groupId) continue;
              const isDiem = obj.type === 'diem';
              if (isDiem && !obj.text && (obj.oppTipRef || obj.sumTipRef) && state.tool !== 'chinh_hinh_dong') continue;
              if (isDiem && !state.showPointDots && (state.tool === 'chon' || state.tool === 'chinh_sua') && !obj.text && obj.id && list.some((v) => v && !v.hidden && v.type === 'mui_ten' && ((v.p1Ref && v.p1Ref.id === obj.id) || (v.p2Ref && v.p2Ref.id === obj.id)))) continue;
              const isPolyOrBox = obj.type === 'tam_giac' || obj.type === 'to_trong_suot' || obj.type === 'hcn' || obj.type === 'elip' || obj.type === 'measurement_lab' || obj.type === 'kinematics_lab' || obj.type === 'osc_wave_lab' || obj.type === 'vl12_lab';
              const isCurveObj = obj.type === 'but' && Boolean(obj.curveType || obj.waveRole === 'hyperbola' || (obj.bezierCtrlPts && obj.bezierCtrlPts.length === 4));
              const isCurveSel = isCurveObj && (state.tool === 'chinh_hinh_dong' || (isSingleSelHit && state.selectedIndices[0] === objIdx));
              if (!isDiem && !isPolyOrBox && !isCurveSel && obj.type !== 'duong' && obj.type !== 'mui_ten') continue;
              if (obj.type === 'but' && !isCurveSel) continue;

              const isExplicitlySelected = state.selectedIndices.length === 1 && state.selectedIndices[0] === objIdx;
              const verts = NKInkEngine.getObjectVertices(obj);
              for (const v of verts) {
                if (v.readOnly) continue;
                const isLineObj = (obj.type === 'duong' || obj.type === 'mui_ten');
                const isLinkedEnd = isLineObj && (
                  (v.role === 'p1' && obj.p1Ref) || (v.role === 'p2' && obj.p2Ref)
                );
                if (pass === 0 && !isDiem) continue;
                // Trong chế độ Chọn/Sửa (`chon`), chỉ kéo đầu mút đoạn/mũi tên khi đã chọn đối tượng đó (hoặc khi dùng `chinh_hinh_dong`)
                if (pass === 1 && (isDiem || isLinkedEnd || (isLineObj && state.tool === 'chon' && !isExplicitlySelected))) continue;
                if (pass === 2 && !(isLinkedEnd && isExplicitlySelected)) continue;
                if (Math.hypot(pos.x - v.x, pos.y - v.y) <= hitRadius) {
                  pushUndo(sid);
                  state.hideSelectionBoxForVertex = true;
                  if (state.multiSelect || e.shiftKey || e.ctrlKey) {
                    if (obj.type === 'diem') {
                      const posIdx = state.selectedIndices.indexOf(objIdx);
                      if (posIdx >= 0) state.selectedIndices.splice(posIdx, 1);
                      else state.selectedIndices.push(objIdx);
                    } else {
                      if (!Array.isArray(state.selectedVertices)) state.selectedVertices = [];
                      const svIdx = state.selectedVertices.findIndex((sv) => sv.objIdx === objIdx && sv.role === v.role);
                      if (svIdx >= 0) state.selectedVertices.splice(svIdx, 1);
                      else state.selectedVertices.push({ objIdx, role: v.role });
                    }
                    redrawSurface(sid);
                    redrawActiveLayer(sid);
                    return;
                  } else {
                    state.selectedIndices = [objIdx];
                    state.selectedVertices = obj.type === 'diem' ? [] : [{ objIdx, role: v.role }];
                    redrawSurface(sid);
                  }
                  if (surfaces[sid]) {
                    surfaces[sid].activeVertexHighlight = { x: v.x, y: v.y };
                    redrawActiveLayer(sid);
                  }
                  act = { mode: 'drag_vertex', rect: cachedRect, objIdx, role: v.role };
                  return;
                }
              }
            }
          }
        }

        // Kiểm tra chạm vào Nút xoay 360° hoặc 8 tay cầm co dãn/đối xứng của khung bao
        if (state.selectedIndices.length > 0 && !state.hideSelectionBoxForVertex) {
          const box = getSelectionBox(list, state.selectedIndices);
          if (box) {
            const rotH = getRotateHandle(box);
            if (Math.hypot(pos.x - rotH.x, pos.y - rotH.y) <= 18 * hitScale) {
              pushUndo(sid);
              const cx = (box.x0 + box.x1) * 0.5, cy = (box.y0 + box.y1) * 0.5;
              act = {
                mode: 'rotate_sel',
                cx, cy,
                startAng: Math.atan2(pos.y - cy, pos.x - cx),
                origObjs: state.selectedIndices.map((idx) => JSON.parse(JSON.stringify(list[idx])))
              };
              return;
            }
            for (const h of getResizeHandles(box)) {
              if (Math.hypot(pos.x - h.x, pos.y - h.y) <= 14 * hitScale) {
                pushUndo(sid);
                act = {
                  mode: 'resize_sel',
                  handle: h.id,
                  origBox: { ...box },
                  origObjs: state.selectedIndices.map((idx) => JSON.parse(JSON.stringify(list[idx])))
                };
                return;
              }
            }
          }
        }

        // Kiểm tra chạm trúng đối tượng (ưu tiên Điểm > Đoạn/Mũi tên > Hình; riêng mút khóa oppTip/sumTip không tên nhường cho mũi tên)
        const getHitRank = (o) => {
          if (!o) return 0;
          if (o.type === 'diem') {
            if (!o.text && (o.oppTipRef || o.sumTipRef)) return 0;
            return 2;
          }
          return (o.type === 'duong' || o.type === 'mui_ten') ? 1 : 0;
        };
        let bestIdx = -1, bestDist = 13 * hitScale, bestRank = -1;
        for (let i = list.length - 1; i >= 0; i--) {
          const cand = list[i];
          if (!cand || cand.hidden) continue;
          const d = NKInkEngine.hitDistanceToObject(cand, pos.x, pos.y);
          if (d <= 13 * hitScale) {
            const rank = getHitRank(cand);
            if (bestIdx === -1 || rank > bestRank || (rank === bestRank && d < bestDist)) {
              bestDist = d;
              bestIdx = i;
              bestRank = rank;
            }
          }
        }

        if (bestIdx !== -1) {
          state.hideSelectionBoxForVertex = false;
          const nowTap = performance.now();
          const selObj = list[bestIdx];
          // Chạm đúp (Double-tap) vào chữ, ghi chú hoặc công thức KaTeX để sửa trực tiếp!
          if (bestIdx === lastTapIdx && nowTap - lastTapTime < 380 && selObj) {
            if (selObj.type === 'chu' || selObj.type === 'ghi_chu') {
              openInlineTextEditor(sid, selObj.x, selObj.y, e.clientX, e.clientY, selObj.type, bestIdx);
              return;
            } else if (selObj.type === 'cong_thuc') {
              openInlineTextEditor(sid, selObj.x, selObj.y, e.clientX, e.clientY, 'cong_thuc', bestIdx);
              return;
            } else if (selObj.type === 'bbt' || selObj.type === 'do_thi') {
              openInlineTextEditor(sid, selObj.x, selObj.y, e.clientX, e.clientY, 'chu', bestIdx);
              if (iteTextarea) {
                iteTextarea.value = `${selObj.type === 'bbt' ? '/bbt' : '/dothi'} ${selObj.expr || 'x^3 - 3x^2 + 2'}`;
                updateIteCmdSuggest();
              }
              return;
            }
          }
          lastTapTime = nowTap;
          lastTapIdx = bestIdx;

          const alreadySelected = state.selectedIndices.includes(bestIdx);
          if (state.multiSelect || e.shiftKey || e.ctrlKey) {
            if (alreadySelected) {
              if (selObj && selObj.groupId) {
                const gid = selObj.groupId;
                state.selectedIndices = state.selectedIndices.filter((i) => !(list[i] && list[i].groupId === gid));
              } else {
                state.selectedIndices.splice(state.selectedIndices.indexOf(bestIdx), 1);
              }
            } else {
              state.selectedIndices = expandSelectionWithGroups(list, [...state.selectedIndices, bestIdx]);
            }
          } else if (!alreadySelected) {
            state.selectedIndices = expandSelectionWithGroups(list, [bestIdx]);
          } else if (selObj && selObj.groupId) {
            state.selectedIndices = expandSelectionWithGroups(list, state.selectedIndices);
          }
          state.selectedEdge = null;
          const _edgePtsTap = selObj && (selObj.type === 'hcn'
            ? [{ x: selObj.x, y: selObj.y }, { x: selObj.x + selObj.w, y: selObj.y }, { x: selObj.x + selObj.w, y: selObj.y + selObj.h }, { x: selObj.x, y: selObj.y + selObj.h }]
            : ((selObj.type === 'tam_giac' || selObj.type === 'to_trong_suot') ? selObj.points : null));
          if (_edgePtsTap && Array.isArray(_edgePtsTap) && _edgePtsTap.length >= 3) {
            let bestEi = 0, bestEd = Infinity;
            for (let ei = 0; ei < _edgePtsTap.length; ei++) {
              const pA = _edgePtsTap[ei], pB = _edgePtsTap[(ei + 1) % _edgePtsTap.length];
              const dE = NKInkEngine.distToSegment(pos.x, pos.y, pA.x, pA.y, pB.x, pB.y);
              if (dE < bestEd) { bestEd = dE; bestEi = ei; }
            }
            if (bestEd <= 22 * hitScale) state.selectedEdge = { objIdx: bestIdx, edgeIdx: bestEi };
          }
          const isCurveObj = selObj && selObj.type === 'but' && Boolean(selObj.curveType || (selObj.bezierCtrlPts && selObj.bezierCtrlPts.length === 4));
          if (isCurveObj && (state.tool === 'chinh_sua' || state.tool === 'chinh_hinh_dong') && state.selectedIndices.length === 1) {
            NKInkEngine.getObjectVertices(selObj);
          }
          redrawSurface(sid);
          pushUndo(sid);
          act = { mode: 'move_sel', rect: cachedRect, lx: pos.x, ly: pos.y };
          if (isCurveObj && state.tool !== 'chon' && state.selectedIndices.length === 1) {
            notify('💡 Đã chọn đường cong: Kéo các nút tròn xanh/cam trên đường cong để uốn độ cong!');
          } else if (selObj && (selObj.type === 'chu' || selObj.type === 'cong_thuc')) {
            notify('💡 Chạm đúp (2 lần) vào chữ hoặc công thức để chỉnh sửa lại nội dung.');
          }
          return;
        }

        // Khi khung chọn đang hiện, đặt bút vào vùng bên trong khung bao là di chuyển cả hình/nhóm dễ dàng
        if (state.selectedIndices.length > 0 && !state.hideSelectionBoxForVertex) {
          const box = getSelectionBox(list, state.selectedIndices);
          if (box && pos.x >= box.x0 && pos.x <= box.x1 && pos.y >= box.y0 && pos.y <= box.y1) {
            pushUndo(sid);
            act = { mode: 'move_sel', rect: cachedRect, lx: pos.x, ly: pos.y };
            return;
          }
        }

        // Nhấn bút ra màn hình trống -> bỏ chọn ngay
        state.hideSelectionBoxForVertex = false;
        state.selectedIndices = [];
        state.selectedVertices = [];
        if (surfaces[sid]) {
          surfaces[sid].pickedPoints = [];
          surfaces[sid].activeVertexHighlight = null;
        }
        act = { mode: 'marquee', rect: cachedRect, sx: pos.x, sy: pos.y };
        surf.marqueeBox = { x: pos.x, y: pos.y, w: 0, h: 0 };
        redrawSurface(sid);
        return;
      }

      if (state.tool === 'xoa_vung_but') {
        act = { mode: 'marquee_erase', rect: cachedRect, sx: pos.x, sy: pos.y };
        surf.marqueeBox = { x: pos.x, y: pos.y, w: 0, h: 0 };
        redrawActiveLayer(sid);
        return;
      }

      if (state.tool === 'tay_net') {
        act = { mode: 'erase', erasedAny: false };
        eraseAt(sid, pos.x, pos.y, act);
        return;
      }

      if (state.snapPoint && (state.tool === 'duong' || state.tool === 'mui_ten' || state.tool === 'mui_ten_2dau' || state.tool === 'dung_dang_nhiet')) {
        const zoomSnap = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
        const refStart = findPointRef(list, pos.x, pos.y, 26 / zoomSnap);
        if (refStart) {
          pos = { x: refStart.x, y: refStart.y };
        } else {
          const sp = NKInkEngine.findNearestSnapPoint(list, pos.x, pos.y, 20 / zoomSnap);
          if (sp) pos = { x: sp.x, y: sp.y };
          else {
            const gSnap = snapSmartGridPoint(sid, pos);
            if (gSnap) pos = { x: gSnap.x, y: gSnap.y };
          }
        }
      }

      if (state.selectedIndices.length > 0) {
        state.selectedIndices = [];
        redrawSurface(sid);
      }

      if (state.tool === 'but' || state.tool === 'to_sang') {
        const rSnap = snapPointToRulerEdge(inkCanvas, pos, sid, null);
        if (rSnap) pos = { x: rSnap.x, y: rSnap.y };
        inkProc.reset();
        inkProc.addPoint(pos.x, pos.y, performance.now());
        surf.previewObj = {
          type: state.tool,
          points: [{ x: pos.x, y: pos.y }],
          color: activeColor(),
          width: activeWidth(),
          dashed: state.dashed
        };
        act = {
          mode: 'freehand',
          pointerId: e.pointerId,
          rect: cachedRect,
          rawPts: [{ x: pos.x, y: pos.y }],
          snapped: null,
          rulerLocked: Boolean(rSnap),
          lastScribCheck: 0,
          lastHoldPos: { x: pos.x, y: pos.y },
          holdAnchor: { x: pos.x, y: pos.y }
        };
        redrawActiveLayer(sid);
        if (typeof tvEmitStrokeStart === 'function') tvEmitStrokeStart(sid, surf.previewObj, pos);
      } else {
        const rSnap = snapPointToRulerEdge(inkCanvas, pos, sid, null);
        if (rSnap) pos = { x: rSnap.x, y: rSnap.y };
        act = { mode: 'shape', rect: cachedRect, sx: pos.x, sy: pos.y };
      }
    });

    inkCanvas.addEventListener('pointermove', (e) => {
      if (!act && !isMultiTouch && state.tool === 'dung_da_giac' && polyBuildPick && polyBuildPick.sid === sid && polyBuildPick.pts.length > 0) {
        const surf = surfaces[sid];
        const list = state.annots[sid] || [];
        if (surf && surf.inkCanvas) {
          let pCur = localPos(e, surf.inkCanvas.getBoundingClientRect());
          const zoom = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
          const first = polyBuildPick.pts[0];
          if (polyBuildPick.pts.length >= 3 && Math.hypot(pCur.x - first.x, pCur.y - first.y) <= 28 / zoom) {
            pCur = { x: first.x, y: first.y };
            surf.snapBadge = { x: pCur.x, y: pCur.y, label: 'Đóng đa giác' };
          } else {
            const refHover = findPointRef(list, pCur.x, pCur.y, 24 / zoom);
            if (refHover) { pCur = { x: refHover.x, y: refHover.y }; surf.snapBadge = { x: pCur.x, y: pCur.y, label: 'Điểm / Đỉnh' }; }
            else surf.snapBadge = null;
          }
          surf.previewObj = {
            type: 'but',
            isPolyline: true,
            points: [...polyBuildPick.pts, pCur],
            color: activeColor(),
            width: activeWidth(),
            dashed: state.dashed
          };
          redrawActiveLayer(sid);
        }
        return;
      }
      if (!act && !isMultiTouch && state.tool === 'dung_tron' && circleCenterPick && circleCenterPick.sid === sid) {
        const surf = surfaces[sid];
        const list = state.annots[sid] || [];
        if (surf && surf.inkCanvas) {
          let pCur = localPos(e, surf.inkCanvas.getBoundingClientRect());
          const zoom = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
          const refHover = findPointRef(list, pCur.x, pCur.y, 24 / zoom);
          if (refHover) { pCur = { x: refHover.x, y: refHover.y }; }
          const r = Math.hypot(pCur.x - circleCenterPick.pt.x, pCur.y - circleCenterPick.pt.y);
          surf.snapBadge = { x: pCur.x, y: pCur.y, label: `R = ${Math.round(r)} px` };
          surf.previewObj = {
            type: 'elip',
            isCircle: true,
            x: circleCenterPick.pt.x - r,
            y: circleCenterPick.pt.y - r,
            w: r * 2,
            h: r * 2,
            previewRadiusEnd: pCur,
            color: activeColor(),
            width: activeWidth(),
            dashed: state.dashed
          };
          redrawActiveLayer(sid);
        }
        return;
      }
      if (!act && !isMultiTouch && (state.tool === 'dung_doan' || state.tool === 'dung_mui_ten') && linkedLinePick && linkedLinePick.sid === sid) {
        const surf = surfaces[sid];
        const list = state.annots[sid] || [];
        if (surf && surf.inkCanvas) {
          let pCur = localPos(e, surf.inkCanvas.getBoundingClientRect());
          const zoom = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
          const refHover = findPointRef(list, pCur.x, pCur.y, 24 / zoom);
          if (refHover) { pCur = { x: refHover.x, y: refHover.y }; surf.snapBadge = { x: pCur.x, y: pCur.y, label: 'Điểm / Đỉnh' }; }
          else {
            const sa = state.snapAngle ? NKInkEngine.snapAnglePoint(linkedLinePick.pt.x, linkedLinePick.pt.y, pCur.x, pCur.y) : null;
            if (sa && sa.angleLabel) {
              pCur = { x: sa.x, y: sa.y };
              surf.snapBadge = { x: pCur.x, y: pCur.y, label: sa.angleLabel };
            } else {
              const gSnap = snapSmartGridPoint(sid, pCur);
              if (gSnap) { pCur = { x: gSnap.x, y: gSnap.y }; surf.snapBadge = gSnap; }
              else surf.snapBadge = null;
            }
          }
          surf.previewObj = {
            type: linkedLinePick.isVec ? 'mui_ten' : 'duong',
            x1: linkedLinePick.pt.x, y1: linkedLinePick.pt.y,
            x2: pCur.x, y2: pCur.y,
            color: activeColor(), width: activeWidth(), dashed: state.dashed
          };
          redrawActiveLayer(sid);
        }
        return;
      }
      if (!act || isMultiTouch) return;
      if (act.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== act.pointerId) return;
      if (act.mode === 'touch_hold_watch') {
        if (Math.hypot(e.clientX - act.sx, e.clientY - act.sy) > 10) {
          clearTouchHold();
          act = null;
        }
        return;
      }
      if (act.mode === 'pan') {
        if (touchHoldTimer && Math.hypot(e.clientX - act.sx, e.clientY - act.sy) > 10) {
          clearTouchHold();
        }
        const now = performance.now();
        act.samples.push({ x: e.clientX, y: e.clientY, t: now });
        // Chỉ giữ mẫu trong 90ms gần nhất để tính vận tốc vuốt thực tế chính xác
        while (act.samples.length > 2 && now - act.samples[0].t > 90) {
          act.samples.shift();
        }
        if (!act.panStarted) {
          if (Math.hypot(e.clientX - act.sx, e.clientY - act.sy) < 12) return;
          act.panStarted = true;
        }
        if (act.isBoardPan) {
          state.boardCam.panX = act.sl + (e.clientX - act.sx);
          state.boardCam.panY = act.st + (e.clientY - act.sy);
          updateBoardCameraHud();
          if (surfaces.board) {
            drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
            redrawSurface('board');
          }
        } else {
          pdfScroll.scrollLeft = act.sl - (e.clientX - act.sx);
          pdfScroll.scrollTop = act.st - (e.clientY - act.sy);
        }
        return;
      }

      e.preventDefault();
      let pos = localPos(e, act.rect);
      const list = state.annots[sid];
      const surf = surfaces[sid];

      // Kéo đỉnh hoặc 4 điểm điều khiển đường cong Bézier (P0, C1, C2, P3) giống hệt bản EXE trên PC!
      if (act.mode === 'drag_dyn_label') {
        const obj = list[act.objIdx];
        if (obj && typeof NKDynamicsLab !== 'undefined') {
          NKDynamicsLab.dragHandle(obj, `dyn_lbl:${act.labelKey}`, pos.x, pos.y);
          redrawSurface(sid);
        }
        return;
      }

      if (act.mode === 'drag_label') {
        const obj = list[act.objIdx];
        if (obj) {
          const isPolyVert = typeof act.vertexIdx === 'number' && Array.isArray(obj.points) && obj.points[act.vertexIdx];
          const ax = isPolyVert ? obj.points[act.vertexIdx].x : (obj.type === 'diem' ? obj.x : (obj.x1 + obj.x2) * 0.5);
          const ay = isPolyVert ? obj.points[act.vertexIdx].y : (obj.type === 'diem' ? obj.y : (obj.y1 + obj.y2) * 0.5);
          const dx = pos.x - ax, dy = pos.y - ay;
          const dist = Math.hypot(dx, dy);
          const MIN_R = 8.0, MAX_R = 36.0;
          let offDx = 6, offDy = -6;
          if (dist < 0.001) {
            offDx = isPolyVert ? 6 : 7; offDy = -6;
          } else {
            const clampedR = Math.max(MIN_R, Math.min(dist, MAX_R));
            offDx = Number((dx * clampedR / dist).toFixed(2));
            offDy = Number((dy * clampedR / dist).toFixed(2));
          }
          if (isPolyVert) {
            if (!Array.isArray(obj.vertexLabelOffsets)) obj.vertexLabelOffsets = [];
            obj.vertexLabelOffsets[act.vertexIdx] = { dx: offDx, dy: offDy };
          } else {
            obj.labelDx = offDx;
            obj.labelDy = offDy;
          }
          redrawSurface(sid);
        }
        return;
      }

      if (act.mode === 'drag_vertex') {
        const obj = list[act.objIdx];
        if (!obj) return;
        if (state.snapPoint && !obj.isMeasurementLab && !obj.isKinematicsLab && !obj.isOscWaveLab && !obj.isVL12Lab) {
          const sp = NKInkEngine.findNearestSnapPoint(list.filter((_, k) => k !== act.objIdx), pos.x, pos.y);
          if (sp) { pos = { x: sp.x, y: sp.y }; surf.snapBadge = sp; }
          else {
            let snapped = false;
            if (state.snapAngle && (obj.type === 'duong' || obj.type === 'mui_ten') && (act.role === 'p1' || act.role === 'p2') && !obj.axisLock && !obj.perpBisectorRef && !obj.lineConstraintRef && !obj.tangentLineRef) {
              const ax = act.role === 'p2' ? obj.x1 : obj.x2;
              const ay = act.role === 'p2' ? obj.y1 : obj.y2;
              const sa = NKInkEngine.snapAnglePoint(ax, ay, pos.x, pos.y);
              if (sa && sa.angleLabel) {
                pos = { x: sa.x, y: sa.y };
                surf.snapBadge = { x: pos.x, y: pos.y, label: sa.angleLabel };
                snapped = true;
              }
            }
            if (!snapped && (obj.type === 'diem' && !obj.onObjRef) || (!snapped && (obj.type === 'duong' || obj.type === 'mui_ten') && !obj.axisLock)) {
              const gSnap = snapSmartGridPoint(sid, pos);
              if (gSnap) { pos = { x: gSnap.x, y: gSnap.y }; surf.snapBadge = gSnap; snapped = true; }
            }
            if (!snapped) surf.snapBadge = null;
          }
        }
        if (obj.type === 'duong' || obj.type === 'mui_ten') {
          const endRef = act.role === 'p1' ? obj.p1Ref : (act.role === 'p2' ? obj.p2Ref : null);
          const linkedGlider = (endRef && endRef.kind === 'diem')
            ? list.find((o) => o && o.id === endRef.id && o.type === 'diem' && o.onObjRef)
            : null;
          if (linkedGlider && typeof projectPointOntoObject === 'function') {
            const gParent = list.find((o) => o && o.id === linkedGlider.onObjRef.id && !o.hidden);
            const gProj = gParent ? projectPointOntoObject(gParent, pos.x, pos.y) : null;
            if (gProj) {
              pos = { x: gProj.x, y: gProj.y };
              linkedGlider.onObjRef.t = gProj.t;
              linkedGlider.onObjRef.theta = gProj.theta;
              linkedGlider.onObjRef.segIdx = gProj.segIdx;
              linkedGlider.onObjRef.edgeIdx = gProj.edgeIdx;
              linkedGlider.x = gProj.x;
              linkedGlider.y = gProj.y;
              surf.snapBadge = null;
            }
          } else {
            if (act.role === 'p1') obj.p1Ref = null;
            else if (act.role === 'p2') obj.p2Ref = null;
          }
        }
        if (obj.type === 'diem' && obj.onObjRef && typeof projectPointOntoObject === 'function') {
          const parentObj = list.find((o) => o && o.id === obj.onObjRef.id && !o.hidden);
          if (parentObj) {
            const proj = projectPointOntoObject(parentObj, pos.x, pos.y);
            if (proj) {
              pos = { x: proj.x, y: proj.y };
              obj.onObjRef.t = proj.t;
              obj.onObjRef.theta = proj.theta;
              obj.onObjRef.segIdx = proj.segIdx;
              obj.onObjRef.edgeIdx = proj.edgeIdx;
              surf.snapBadge = null;
            }
          }
        }
        if (obj.type === 'diem' && obj.onSlopeCenterRef && typeof getObjectStraightSegment === 'function') {
          const sc = obj.onSlopeCenterRef;
          const sObj = list.find((o) => o && !o.hidden && o.id === sc.slopeId);
          const seg = sObj ? getObjectStraightSegment(sObj, sc.segIdx) : null;
          if (seg) {
            const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y, l2 = dx * dx + dy * dy;
            const len = Math.max(1e-4, Math.sqrt(l2));
            let t = l2 > 1e-6 ? ((pos.x - seg.p1.x) * dx + (pos.y - seg.p1.y) * dy) / l2 : 0.5;
            t = Math.max(0.12, Math.min(0.88, t));
            sc.t = t;
            const blk = sc.blockId ? list.find((o) => o && o.id === sc.blockId) : null;
            if (blk && blk.onSlopeBlockRef) blk.onSlopeBlockRef.t = t;
            let nx = dy / len, ny = -dx / len;
            if (ny > 0) { nx = -nx; ny = -ny; }
            pos = { x: seg.p1.x + t * dx + sc.halfH * nx, y: seg.p1.y + t * dy + sc.halfH * ny };
          }
        }
        if (obj.type === 'mui_ten' && obj.forceConstraint && act.role === 'p2') {
          const fc = obj.forceConstraint;
          let ux = 0, uy = 1;
          if (fc.kind !== 'gravity') {
            const sObj = list.find((o) => o && !o.hidden && o.id === fc.slopeId);
            const seg = sObj ? getObjectStraightSegment(sObj, fc.segIdx) : null;
            if (seg) {
              const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y, len = Math.max(1e-4, Math.hypot(dx, dy));
              const tx = dx / len, ty = dy / len;
              let nx = ty, ny = -tx;
              if (ny > 0) { nx = -nx; ny = -ny; }
              if (fc.kind === 'normal') { ux = nx; uy = ny; }
              else if (fc.kind === 'parallel_up') { ux = -tx; uy = -ty; }
              else { ux = tx; uy = ty; }
            }
          }
          const projLen = Math.max(24, (pos.x - obj.x1) * ux + (pos.y - obj.y1) * uy);
          fc.len = projLen;
          pos = { x: obj.x1 + ux * projLen, y: obj.y1 + uy * projLen };
        }
        const isDerivedLockedPt = obj.type === 'diem' && Boolean(obj.standingRole === 'node' || obj.sumTipRef || obj.oppTipRef || obj.symPointRef || obj.symLineRef || (Array.isArray(obj.symRef) && obj.symRef.length === 2) || obj.intersectRef || obj.footPerpRef || obj.midSegRef || (Array.isArray(obj.midRef) && obj.midRef.length === 2));
        if (!isDerivedLockedPt) {
          NKInkEngine.updateObjectVertex(obj, act.role, pos.x, pos.y);
          syncWaveDragTwin(list, obj, pos, act.role);
          if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.vertexRefs) && typeof act.role === 'number') {
            const vr = obj.vertexRefs[act.role];
            if (vr && vr.kind === 'diem') {
              const dObj = list.find((o) => o && o.id === vr.id);
              if (dObj && !dObj.onObjRef && !dObj.intersectRef && !dObj.footPerpRef && !dObj.sumTipRef && !dObj.oppTipRef && !dObj.symPointRef && !dObj.symLineRef && !(Array.isArray(dObj.symRef) && dObj.symRef.length === 2) && !(Array.isArray(dObj.midRef) && dObj.midRef.length === 2)) {
                dObj.x = pos.x; dObj.y = pos.y;
              }
            }
          }
        }
        if (typeof updateConstrainedLineEndpoint === 'function') {
          updateConstrainedLineEndpoint(list, obj, act.role, pos);
        }
        if (typeof snapPerpForceDrag === 'function') {
          const snappedPerp = snapPerpForceDrag(list, obj, act.role, pos);
          if (snappedPerp) {
            pos = { x: snappedPerp.x, y: snappedPerp.y };
            const isDerivedLockedPt = obj.type === 'diem' && Boolean(obj.standingRole === 'node' || obj.sumTipRef || obj.oppTipRef || obj.symPointRef || obj.symLineRef || (Array.isArray(obj.symRef) && obj.symRef.length === 2) || obj.intersectRef || obj.footPerpRef || obj.midSegRef || (Array.isArray(obj.midRef) && obj.midRef.length === 2));
        if (!isDerivedLockedPt) {
          NKInkEngine.updateObjectVertex(obj, act.role, pos.x, pos.y);
          syncWaveDragTwin(list, obj, pos, act.role);
          if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.vertexRefs) && typeof act.role === 'number') {
            const vr = obj.vertexRefs[act.role];
            if (vr && vr.kind === 'diem') {
              const dObj = list.find((o) => o && o.id === vr.id);
              if (dObj && !dObj.onObjRef && !dObj.intersectRef && !dObj.footPerpRef && !dObj.sumTipRef && !dObj.oppTipRef && !dObj.symPointRef && !dObj.symLineRef && !(Array.isArray(dObj.symRef) && dObj.symRef.length === 2) && !(Array.isArray(dObj.midRef) && dObj.midRef.length === 2)) {
                dObj.x = pos.x; dObj.y = pos.y;
              }
            }
          }
        }
        if (typeof updateConstrainedLineEndpoint === 'function') {
          updateConstrainedLineEndpoint(list, obj, act.role, pos);
        }
            if (surf) surf.snapBadge = { x: pos.x, y: pos.y, label: '⟂ Vuông góc 90°' };
          }
        }
        if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(list);
        const updatedVerts = NKInkEngine.getObjectVertices(obj);
        const updatedV = updatedVerts.find((vv) => vv.role === act.role);
        if (surf) {
          surf.activeVertexHighlight = updatedV ? { x: updatedV.x, y: updatedV.y } : { x: pos.x, y: pos.y };
        }
        // Hiển thị nhãn Độ dốc đầu / Độ dốc đuôi khi kéo 2 điểm tiếp tuyến C1, C2 giống hệt bản EXE (view.py dòng 2357-2366)
        if (obj.bezierCtrlPts && obj.bezierCtrlPts.length === 4) {
          if (act.role === 'bezier_cp_1') {
            const dx = obj.bezierCtrlPts[1].x - obj.bezierCtrlPts[0].x;
            const dy = obj.bezierCtrlPts[1].y - obj.bezierCtrlPts[0].y;
            const deg = ((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1);
            surf.snapBadge = { x: pos.x, y: pos.y, label: `Độ dốc đầu: ${deg}°` };
          } else if (act.role === 'bezier_cp_2') {
            const dx = obj.bezierCtrlPts[3].x - obj.bezierCtrlPts[2].x;
            const dy = obj.bezierCtrlPts[3].y - obj.bezierCtrlPts[2].y;
            const deg = ((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1);
            surf.snapBadge = { x: pos.x, y: pos.y, label: `Độ dốc đuôi: ${deg}°` };
          }
        }
        redrawSurface(sid);
        return;
      }

      if (act.mode === 'move_sel') {
        const dx = pos.x - act.lx, dy = pos.y - act.ly;
        act.lx = pos.x; act.ly = pos.y;
        const selectedIds = new Set(state.selectedIndices.map((idx) => list[idx] && list[idx].id).filter(Boolean));
        const selHasWaveAxis = state.selectedIndices.some((idx) => list[idx] && list[idx].waveRole === 'axis');
        const selHasStandingAxis = state.selectedIndices.some((idx) => list[idx] && list[idx].standingRole === 'axis');
        for (const idx of state.selectedIndices) {
          const item = list[idx];
          if (!item) continue;
          if (!selHasStandingAxis && item.standingRole === 'node') {
            continue;
          }
          if (!item.groupId && !selHasWaveAxis && item.waveGroupId && (item.waveRole === 'hyperbola' || (item.waveRole === 'intersect_dot' && item.waveOrder > 0))) {
            const axisObj = list.find((o) => o && o.waveGroupId === item.waveGroupId && o.waveRole === 'axis');
            const cx = axisObj ? (axisObj.x1 + axisObj.x2) * 0.5 : 0;
            const sign = (item.waveRole === 'hyperbola' && item.waveParams ? item.waveParams.sign : item.waveSign) || 1;
            const curA = item.waveRole === 'hyperbola' && item.waveParams ? item.waveParams.a : Math.abs(item.x - cx);
            syncWaveUniformSpacing(list, item, curA + dx * sign);
            continue;
          }
          if (item.type === 'duong' || item.type === 'mui_ten') {
            if (!item.p1Ref) { item.x1 += dx; item.y1 += dy; }
            if (!item.p2Ref) { item.x2 += dx; item.y2 += dy; }
            continue;
          }
          if (item.type === 'elip' && item.centerRef && item.centerRef.kind === 'diem' && !selectedIds.has(item.centerRef.id)) {
            const cObj = list.find((o) => o && o.id === item.centerRef.id);
            if (cObj && !cObj.onObjRef && !(Array.isArray(cObj.midRef) && cObj.midRef.length === 2)) {
              NKInkEngine.translateObject(cObj, dx, dy);
            }
          }
          if (item.type === 'diem' && item.onObjRef && state.selectedIndices.length === 1 && typeof projectPointOntoObject === 'function') {
            const pObj = list.find((o) => o && o.id === item.onObjRef.id && !o.hidden);
            const proj = pObj ? projectPointOntoObject(pObj, item.x + dx, item.y + dy) : null;
            if (proj) {
              item.x = proj.x;
              item.y = proj.y;
              item.onObjRef.t = proj.t;
              item.onObjRef.theta = proj.theta;
              item.onObjRef.segIdx = proj.segIdx;
              item.onObjRef.edgeIdx = proj.edgeIdx;
              continue;
            }
          }
          if (item.type === 'diem' && (item.sumTipRef || item.oppTipRef || item.symPointRef || item.symLineRef || (Array.isArray(item.symRef) && item.symRef.length === 2) || item.intersectRef || item.footPerpRef || item.midSegRef || (Array.isArray(item.midRef) && item.midRef.length === 2))) {
            continue;
          }
          NKInkEngine.translateObject(item, dx, dy);
        }
        if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(list);
        redrawSurface(sid);
        return;
      }

      if (act.mode === 'rotate_sel') {
        const curAng = Math.atan2(pos.y - act.cy, pos.x - act.cx);
        let deltaRad = curAng - act.startAng;
        if (e.shiftKey) {
          const step = (15 * Math.PI) / 180;
          deltaRad = Math.round(deltaRad / step) * step;
        }
        const deg = Math.round((deltaRad * 180) / Math.PI);
        surf.snapBadge = { x: pos.x, y: pos.y, label: `⟳ ${deg >= 0 ? '+' : ''}${deg}°` };
        const selectedIdSet = new Set(act.origObjs.map((o) => o && o.id).filter(Boolean));
        state.selectedIndices.forEach((objIdx, k) => {
          const copy = JSON.parse(JSON.stringify(act.origObjs[k]));
          if (copy.p1Ref?.id && !selectedIdSet.has(copy.p1Ref.id)) delete copy.p1Ref;
          if (copy.p2Ref?.id && !selectedIdSet.has(copy.p2Ref.id)) delete copy.p2Ref;
          if (copy.onObjRef?.id && !selectedIdSet.has(copy.onObjRef.id)) delete copy.onObjRef;
          if (copy.shapeCenterRef?.hostId && !selectedIdSet.has(copy.shapeCenterRef.hostId)) delete copy.shapeCenterRef;
          NKInkEngine.rotateObject(copy, deltaRad, act.cx, act.cy);
          list[objIdx] = copy;
        });
        if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(list);
        redrawSurface(sid);
        return;
      }

      if (act.mode === 'resize_sel') {
        const r0 = act.origBox;
        const w0 = Math.max(1, r0.x1 - r0.x0);
        const h0 = Math.max(1, r0.y1 - r0.y0);
        const h = act.handle;
        let ax = (r0.x0 + r0.x1) * 0.5, sx = 1.0;
        let ay = (r0.y0 + r0.y1) * 0.5, sy = 1.0;

        // Kéo vượt qua cạnh đối diện -> sx, sy < 0 -> Lật đối xứng trực tiếp giống hệt bản PC!
        if (h.includes('w')) { ax = r0.x1; sx = (pos.x - ax) / (-w0); }
        else if (h.includes('e')) { ax = r0.x0; sx = (pos.x - ax) / w0; }

        if (h.includes('n')) { ay = r0.y1; sy = (pos.y - ay) / (-h0); }
        else if (h.includes('s')) { ay = r0.y0; sy = (pos.y - ay) / h0; }

        if (Math.abs(sx) < 0.04) sx = sx < 0 ? -0.04 : 0.04;
        if (Math.abs(sy) < 0.04) sy = sy < 0 ? -0.04 : 0.04;

        const hasElip = Array.isArray(act.origObjs) && act.origObjs.some((o) => o && o.type === 'elip');
        const isCornerHandle = (h === 'nw' || h === 'ne' || h === 'sw' || h === 'se');
        if (hasElip && isCornerHandle) {
          const u = Math.max(Math.abs(sx), Math.abs(sy));
          sx = (sx < 0 ? -1 : 1) * u;
          sy = (sy < 0 ? -1 : 1) * u;
        }

        if (sx < 0 || sy < 0) {
          const flipLbl = (sx < 0 && sy > 0) ? '↔ Đối xứng ngang' : ((sy < 0 && sx > 0) ? '↕ Đối xứng dọc' : '⤡ Đối xứng tâm');
          surf.snapBadge = { x: pos.x, y: pos.y, label: flipLbl };
        } else {
          surf.snapBadge = null;
        }

        const selectedIdSet = new Set(act.origObjs.map((o) => o && o.id).filter(Boolean));
        state.selectedIndices.forEach((objIdx, k) => {
          const copy = JSON.parse(JSON.stringify(act.origObjs[k]));
          if (copy.p1Ref?.id && !selectedIdSet.has(copy.p1Ref.id)) delete copy.p1Ref;
          if (copy.p2Ref?.id && !selectedIdSet.has(copy.p2Ref.id)) delete copy.p2Ref;
          if (copy.onObjRef?.id && !selectedIdSet.has(copy.onObjRef.id)) delete copy.onObjRef;
          if (copy.shapeCenterRef?.hostId && !selectedIdSet.has(copy.shapeCenterRef.hostId)) delete copy.shapeCenterRef;
          NKInkEngine.scaleObjectFromAnchor(copy, ax, ay, sx, sy);
          list[objIdx] = copy;
        });
        if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(list);
        redrawSurface(sid);
        return;
      }

      if (act.mode === 'marquee' || act.mode === 'marquee_erase') {
        surf.marqueeBox = {
          x: Math.min(act.sx, pos.x),
          y: Math.min(act.sy, pos.y),
          w: Math.abs(pos.x - act.sx),
          h: Math.abs(pos.y - act.sy),
          enclosed: act.mode === 'marquee' ? (pos.x < act.sx) : false
        };
        redrawActiveLayer(sid);
        return;
      }

      if (act.mode === 'erase') {
        eraseAt(sid, pos.x, pos.y, act);
        return;
      }

      if (act.mode === 'freehand') {
        if (act.snapped) {
          // ĐANG Ở TRẠNG THÁI ĐÃ GIỮ BÚT NẮN HÌNH (HOLD-TO-SHAPE):
          // Dịch chuyển mũi bút -> Đường cong, Căn bậc 2, Đoạn thẳng, Đường tròn, Tam giác, HCN, Hệ trục Oxy
          // đều biến thiên trực tiếp theo mũi bút giống 100% bản EXE trên PC!
          surf.snapBadge = NKInkEngine.updateHeldShapeOnMove(
            act.snapped,
            pos,
            list,
            state.snapPoint,
            state.snapAngle,
            e.shiftKey
          );
          surf.previewObj = act.snapped;
          redrawActiveLayer(sid);
          return;
        }

        const now = performance.now();
        const rSnap = state.ruler.visible ? snapPointToRulerEdge(inkCanvas, pos, sid, act.rawPts[0]) : null;
        if (rSnap) {
          // Đang kẻ bút dọc theo cạnh Thước kẻ -> Nét bút trượt thẳng tắp theo cạnh thước và báo độ dài cm!
          surf.snapBadge = rSnap;
          surf.previewObj.points = [act.rawPts[0], { x: rSnap.x, y: rSnap.y }];
          redrawActiveLayer(sid);
          return;
        }
        surf.snapBadge = null;

        const isHl = state.tool === 'to_sang';
        const penCol = activeColor();
        const penW = activeWidth();
        const prevFn = inkProc.filteredPoints.length;
        let addedAny = false;
        const lastRaw = act.rawPts[act.rawPts.length - 1];
        const dtMove = act.lastMoveTs ? (now - act.lastMoveTs) : 16;
        act.lastMoveTs = now;
        const jumpDist = lastRaw ? Math.hypot(pos.x - lastRaw.x, pos.y - lastRaw.y) : 0;
        const isGlitchJump = lastRaw && jumpDist > 180 && dtMove < 35;
        if (!isGlitchJump && inkProc.addPoint(pos.x, pos.y, now)) {
          act.rawPts.push({ x: pos.x, y: pos.y });
          if (act.rawPts.length === 3 && Math.hypot(act.rawPts[1].x - act.rawPts[0].x, act.rawPts[1].y - act.rawPts[0].y) > 120 && Math.hypot(act.rawPts[2].x - act.rawPts[1].x, act.rawPts[2].y - act.rawPts[1].y) < 80) {
            act.rawPts.shift();
            inkProc.reset();
            act.rawPts.forEach((pt, idx) => inkProc.addPoint(pt.x, pt.y, now - (act.rawPts.length - idx) * 8));
            surf.previewObj.points = inkProc.filteredPoints;
            redrawActiveLayer(sid);
          }
          addedAny = true;
          // Vẽ tăng dần O(1) trực tiếp lên activeCanvas (không xóa vẽ lại cả trang -> 120Hz siêu nhẹ, độ trễ 0ms!)
          const fPts = inkProc.filteredPoints;
          const fn = fPts.length;
          if (!isHl && !state.dashed && !act.scribbleState && fn >= 3) {
            drawIncrementalSegment(fPts[fn - 3], fPts[fn - 2], fPts[fn - 1], penCol, penW, false, false);
          }
          if (typeof tvQueueStrokePoint === 'function') tvQueueStrokePoint(sid, pos);
        }

        // Bút tô sáng (có độ mờ) hoặc nét đứt hoặc đoạn ngắn đầu tiên cần vẽ lại toàn bộ nét hiện tại
        if (addedAny && (isHl || state.dashed || act.scribbleState || prevFn < 4 || inkProc.filteredPoints.length < 4)) {
          surf.previewObj.points = inkProc.filteredPoints;
          redrawActiveLayer(sid);
        }

        // Nhận diện xoáy bút xóa nhanh (giới hạn bán kính chạm siêu gọn 4.5px: chỉ xóa đúng nét đang đụng!)
        if ((state.tool === 'but' || state.tool === 'to_sang') && act.rawPts.length >= 24 && (now - act.lastScribCheck > 90)) {
          act.lastScribCheck = now;
          const hitTol = sid === 'board' ? 4.5 / Math.max(0.5, state.boardCam.zoom) : 4.5;
          const scrib = NKInkEngine.detectScribbleErase(act.rawPts, list, hitTol);
          if (scrib.isScribble) {
            clearHold();
            act.scribbleState = scrib;
            surf.previewObj.points = inkProc.filteredPoints;
            surf.previewObj.color = '#F43F5E';
            surf.previewObj.dashed = true;
            surf.snapBadge = {
              x: pos.x,
              y: pos.y,
              label: scrib.hitIndices.length > 0
                ? `🌀 Xoáy xóa nhanh (${scrib.hitIndices.length} đối tượng)`
                : '🌀 Xoáy bút xóa nhanh'
            };
            redrawActiveLayer(sid);
            return;
          } else if (act.scribbleState) {
            act.scribbleState = null;
            surf.previewObj.color = activeColor();
            surf.previewObj.dashed = state.dashed;
            surf.snapBadge = null;
            redrawActiveLayer(sid);
          }
        }

        // Cơ chế Giữ bút nắn thẳng / nắn hình chuẩn GoodNotes:
        // - Bán kính giữ yên nhỏ (4.5px cho Apple Pencil, 7px cho ngón tay, 4px cho chuột) để khi viết chậm chữ nhỏ không bị kích hoạt nhầm giữa chừng!
        // - Thời gian giữ yên 580ms (bút/tay) hoặc 550ms (chuột): viết chậm vẫn mượt, dừng hẳn mới nắn hình!
        if ((state.tool === 'but' || state.tool === 'to_sang') && !act.scribbleState) {
          const holdRadius = (e.pointerType === 'touch') ? 7.0 : ((e.pointerType === 'pen') ? 4.5 : 4.0);
          const holdDelayMs = (e.pointerType === 'pen' || e.pointerType === 'touch') ? 580 : 550;
          const anchorMove = act.holdAnchor ? Math.hypot(pos.x - act.holdAnchor.x, pos.y - act.holdAnchor.y) : 999;
          act.lastHoldPos = { x: pos.x, y: pos.y };
          if (anchorMove > holdRadius || !holdTimer) {
            if (anchorMove > holdRadius) act.holdAnchor = { x: pos.x, y: pos.y };
            clearHold();
            holdTimer = setTimeout(() => {
              if (!act || act.mode !== 'freehand' || act.snapped) return;
              const isHw = inkProc.isLikelyHandwriting();
              const shape = NKInkEngine.recognizeSpecialShape(
                act.rawPts,
                {
                  color: activeColor(),
                  width: activeWidth(),
                  dashed: state.dashed
                },
                isHw
              );
              if (shape) {
                if (state.tool === 'to_sang' && shape.type === 'duong') {
                  shape.isHighlighter = true;
                }
                act.snapped = shape;
                surf.previewObj = shape;
                redrawActiveLayer(sid);
                notify(`✨ Giữ bút: ${shape.shapeLabel}`);
              }
            }, holdDelayMs);
          }
        }
        return;
      }

      if (act.mode === 'shape') {
        const sx = act.sx, sy = act.sy;
        let ex = pos.x, ey = pos.y;
        surf.snapBadge = null;

        if (state.tool === 'duong' || state.tool === 'mui_ten' || state.tool === 'mui_ten_2dau' || state.tool === 'gach_chan' || state.tool === 'gach_ngang') {
          const rSnap = snapPointToRulerEdge(inkCanvas, { x: ex, y: ey }, sid, { x: sx, y: sy });
          if (rSnap) {
            ex = rSnap.x; ey = rSnap.y; surf.snapBadge = rSnap;
          } else if (state.snapPoint) {
            const zoomSnap = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
            const refEnd = findPointRef(list, ex, ey, 26 / zoomSnap);
            if (refEnd) {
              ex = refEnd.x; ey = refEnd.y; surf.snapBadge = { x: ex, y: ey, label: 'Điểm / Đỉnh' };
            } else {
              const sp = NKInkEngine.findNearestSnapPoint(list, ex, ey, 20 / zoomSnap);
              if (sp) { ex = sp.x; ey = sp.y; surf.snapBadge = sp; }
            }
          }
          if (!surf.snapBadge && (state.snapAngle || state.tool === 'gach_chan' || state.tool === 'gach_ngang')) {
            const sa = NKInkEngine.snapAnglePoint(sx, sy, ex, ey);
            ex = sa.x; ey = sa.y;
            if (sa.angleLabel) surf.snapBadge = { x: ex, y: ey, label: sa.angleLabel };
          }
          if (!surf.snapBadge) {
            const gSnap = snapSmartGridPoint(sid, { x: ex, y: ey });
            if (gSnap) { ex = gSnap.x; ey = gSnap.y; surf.snapBadge = gSnap; }
          }
        }

        const style = { color: activeColor(), width: activeWidth(), dashed: state.dashed };
        if (state.tool === 'duong' || state.tool === 'mui_ten' || state.tool === 'mui_ten_2dau') {
          surf.previewObj = {
            type: state.tool === 'mui_ten_2dau' ? 'mui_ten' : state.tool,
            ...(state.tool === 'mui_ten_2dau' ? { doubleHead: true } : {}),
            x1: sx, y1: sy, x2: ex, y2: ey, ...style
          };
        } else if (state.tool === 'dung_dang_nhiet') {
          const ox = Math.min(sx, ex), oy = Math.max(sy, ey);
          const vMin = 24, vMax = Math.max(vMin + 40, Math.abs(ex - sx));
          const kVal = vMin * Math.max(20, oy - Math.min(sy, ey));
          const pts = [];
          for (let s = 0; s < 45; s++) {
            const v = vMin + (vMax - vMin) * (s / 44);
            pts.push({ x: ox + v, y: oy - kVal / Math.max(1, v) });
          }
          surf.previewObj = NKInkEngine.attachCurveControls({ type: 'but', points: pts, ...style }, 'hyperbol');
        } else if (state.tool === 'gach_chan' || state.tool === 'gach_ngang') {
          surf.previewObj = {
            type: 'duong',
            x1: sx, y1: sy, x2: ex, y2: sy,
            color: state.tool === 'gach_ngang' ? '#D9534F' : activeColor(),
            width: 2.0
          };
        } else if (state.tool === 'hcn') {
          surf.previewObj = {
            type: 'hcn',
            x: Math.min(sx, ex), y: Math.min(sy, ey),
            w: Math.abs(ex - sx), h: Math.abs(ey - sy),
            ...style
          };
        } else if (state.tool === 'elip') {
          const d = Math.max(Math.abs(ex - sx), Math.abs(ey - sy));
          surf.previewObj = {
            type: 'elip',
            x: ex >= sx ? sx : sx - d,
            y: ey >= sy ? sy : sy - d,
            w: d,
            h: d,
            ...style
          };
        } else if (state.tool === 'hinh_binh_hanh') {
          const x0 = Math.min(sx, ex), x1 = Math.max(sx, ex);
          const y0 = Math.min(sy, ey), y1 = Math.max(sy, ey);
          const skew = (x1 - x0) * 0.24;
          surf.previewObj = {
            type: 'tam_giac',
            isParallelogram: true,
            geomConstraint: 'hinh_binh_hanh',
            points: [
              { x: x0 + skew, y: y0 },
              { x: x1, y: y0 },
              { x: x1 - skew, y: y1 },
              { x: x0, y: y1 }
            ],
            ...style
          };
        } else if (state.tool === 'xoa_vung') {
          const fillMap = { green: '#0B6251', black: '#000000', white: '#FFFFFF', cream: '#FDF6E3' };
          surf.previewObj = {
            type: 'xoa_vung',
            x: Math.min(sx, ex), y: Math.min(sy, ey),
            w: Math.abs(ex - sx), h: Math.abs(ey - sy),
            isPreview: true,
            isBoardErase: state.mode === 'board',
            keepGrid: state.mode === 'board' ? state.showBoardGrid : state.showGrid,
            gridStep: state.gridStep || 16,
            fillColor: state.mode === 'board' ? (fillMap[state.boardTheme] || '#0B6251') : '#FFFFFF'
          };
        } else if (state.tool === 'shape3d') {
          const cx3 = (sx + ex) * 0.5;
          const cy3 = (sy + ey) * 0.5;
          const sz3 = Math.max(36, Math.max(Math.abs(ex - sx), Math.abs(ey - sy)) * 0.52);
          surf.previewObj = {
            type: 'shape3d',
            kind3d: state.activeKind3D || 'chop_tu_giac',
            cx: cx3,
            cy: cy3,
            size: sz3,
            yaw: 0.42,
            pitch: 0.34,
            showAux: true,
            show3DLabels: true,
            ...style
          };
        } else if (state.tool === 'tam_giac' || state.tool === 'to_trong_suot') {
          const topY = Math.min(sy, ey);
          const botY = Math.max(sy, ey);
          surf.previewObj = {
            type: state.tool,
            points: [{ x: (sx + ex) * 0.5, y: topY }, { x: sx, y: botY }, { x: ex, y: botY }],
            hatch: state.tool === 'to_trong_suot' ? state.hatchMode : null,
            fillOpacity: state.hatchOpacity,
            ...style
          };
        }
        redrawActiveLayer(sid);
      }
    });

    inkCanvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      clearTouchHold();
      if (e.pointerType === 'pen' || e.pointerType === 'touch') return;
      if (isMultiTouch || isPenActiveDown) return;
      const rect = inkCanvas.getBoundingClientRect();
      showCanvasContextMenu(sid, e.clientX, e.clientY, localPos(e, rect));
    });

    function endPointer(e) {
      if (act && act.pointerId !== undefined && e && e.pointerId !== undefined && e.pointerId !== act.pointerId) return;
      clearHold();
      clearTouchHold();
      if (act && act.mode === 'touch_hold_watch') {
        act = null;
        return;
      }
      if (!act) {
        if (e && e.clientX !== undefined && state.tool === 'dung_tron' && circleCenterPick && circleCenterPick.sid === sid) {
          const surfUp = surfaces[sid];
          const listUp = state.annots[sid] || [];
          if (surfUp && surfUp.inkCanvas) {
            const pUp = localPos(e, surfUp.inkCanvas.getBoundingClientRect());
            if (Math.hypot(pUp.x - circleCenterPick.pt.x, pUp.y - circleCenterPick.pt.y) >= 10) {
              handleCircleToolDown(sid, pUp, listUp);
            }
          }
        }
        if (e && e.clientX !== undefined && (state.tool === 'dung_doan' || state.tool === 'dung_mui_ten') && linkedLinePick && linkedLinePick.sid === sid) {
          const surfUp = surfaces[sid];
          const listUp = state.annots[sid] || [];
          if (surfUp && surfUp.inkCanvas) {
            const pUp = localPos(e, surfUp.inkCanvas.getBoundingClientRect());
            if (Math.hypot(pUp.x - linkedLinePick.pt.x, pUp.y - linkedLinePick.pt.y) >= 14) {
              handleLinkedLineToolDown(sid, pUp, listUp, surfUp.inkCanvas.getBoundingClientRect());
            }
          }
        }
        return;
      }
      const surf = surfaces[sid];
      const list = state.annots[sid];
      surf.snapBadge = null;

      if (act.mode === 'pan') {
        const now = performance.now();
        const smps = act.samples || [];
        if (smps.length >= 2) {
          const last = smps[smps.length - 1];
          // Nếu ngón tay đã dừng lại > 70ms trước khi nhấc lên thì dừng hẳn, không trôi thêm
          if (now - last.t <= 70) {
            const first = smps[0];
            const dtMs = Math.max(16, last.t - first.t);
            const vxPerMs = (last.x - first.x) / dtMs;
            const vyPerMs = (last.y - first.y) / dtMs;
            if (Math.hypot(vxPerMs, vyPerMs) > 0.14) {
              startInertiaScroll(vxPerMs, vyPerMs, Boolean(act.isBoardPan));
            }
          }
        }
        if (surf) {
          surf.snapBadge = null;
          surf.activeVertexHighlight = null;
          redrawActiveLayer(sid);
        }
        act = null;
        return;
      }

      const segHitsBox = (x1, y1, x2, y2, rx0, ry0, rx1, ry1) => {
        let t0 = 0, t1 = 1;
        const dx = x2 - x1, dy = y2 - y1;
        const checks = [
          [-dx, x1 - rx0], [dx, rx1 - x1],
          [-dy, y1 - ry0], [dy, ry1 - y1]
        ];
        for (let ci = 0; ci < 4; ci++) {
          const p = checks[ci][0], q = checks[ci][1];
          if (Math.abs(p) < 1e-9) {
            if (q < 0) return false;
          } else {
            const r = q / p;
            if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
            else { if (r < t0) return false; if (r < t1) t1 = r; }
          }
        }
        return t0 <= t1;
      };
      const objHitsMarquee = (obj, rx0, ry0, rx1, ry1, skipMask = false) => {
        if (!obj || obj.hidden) return false;
        if (skipMask && obj.type === 'xoa_vung') return false;
        const b = NKInkEngine.getObjectBBox(obj);
        if (b.x1 < rx0 || b.x0 > rx1 || b.y1 < ry0 || b.y0 > ry1) return false;
        if (obj.type === 'duong' || obj.type === 'mui_ten') {
          return segHitsBox(obj.x1, obj.y1, obj.x2, obj.y2, rx0, ry0, rx1, ry1);
        }
        if (Array.isArray(obj.points) && obj.points.length > 0) {
          const pts = obj.points;
          if (pts.length === 1) {
            return pts[0].x >= rx0 && pts[0].x <= rx1 && pts[0].y >= ry0 && pts[0].y <= ry1;
          }
          for (let pi = 0; pi < pts.length - 1; pi++) {
            if (segHitsBox(pts[pi].x, pts[pi].y, pts[pi + 1].x, pts[pi + 1].y, rx0, ry0, rx1, ry1)) {
              return true;
            }
          }
          if (obj.type === 'tam_giac' || obj.type === 'to_trong_suot') {
            if (segHitsBox(pts[pts.length - 1].x, pts[pts.length - 1].y, pts[0].x, pts[0].y, rx0, ry0, rx1, ry1)) {
              return true;
            }
          }
          return false;
        }
        if (obj.type === 'hcn') {
          return (
            segHitsBox(b.x0, b.y0, b.x1, b.y0, rx0, ry0, rx1, ry1) ||
            segHitsBox(b.x1, b.y0, b.x1, b.y1, rx0, ry0, rx1, ry1) ||
            segHitsBox(b.x1, b.y1, b.x0, b.y1, rx0, ry0, rx1, ry1) ||
            segHitsBox(b.x0, b.y1, b.x0, b.y0, rx0, ry0, rx1, ry1)
          );
        }
        if (obj.type === 'elip') {
          const cx = obj.x + obj.w * 0.5, cy = obj.y + obj.h * 0.5;
          const rx = Math.max(1, Math.abs(obj.w) * 0.5), ry = Math.max(1, Math.abs(obj.h) * 0.5);
          const rot = obj.rotation || 0;
          const cosR = Math.cos(rot), sinR = Math.sin(rot);
          const STEPS = 48;
          let prevX = cx + rx * cosR, prevY = cy + rx * sinR;
          for (let si = 1; si <= STEPS; si++) {
            const ang = (si / STEPS) * Math.PI * 2;
            const lx = rx * Math.cos(ang), ly = ry * Math.sin(ang);
            const curX = cx + lx * cosR - ly * sinR;
            const curY = cy + lx * sinR + ly * cosR;
            if (segHitsBox(prevX, prevY, curX, curY, rx0, ry0, rx1, ry1)) return true;
            prevX = curX; prevY = curY;
          }
          return false;
        }
        return true;
      };

      if (act.mode === 'marquee') {
        const m = surf.marqueeBox;
        surf.marqueeBox = null;
        if (m && (m.w > 10 || m.h > 10)) {
          state.hideSelectionBoxForVertex = false;
          const rx0 = m.x, ry0 = m.y, rx1 = m.x + m.w, ry1 = m.y + m.h;
          const hits = [];
          if (m.enclosed) {
            // Quét Trái -> Phải (Window): CHỈ chọn đối tượng nằm trọn vẹn bên trong khung
            list.forEach((obj, idx) => {
              if (!obj || obj.hidden) return;
              const b = NKInkEngine.getObjectBBox(obj);
              if (b.x0 >= rx0 && b.x1 <= rx1 && b.y0 >= ry0 && b.y1 <= ry1) hits.push(idx);
            });
          } else {
            // Quét Phải -> Trái (Crossing): Chạm khung là chọn
            list.forEach((obj, idx) => {
              if (objHitsMarquee(obj, rx0, ry0, rx1, ry1, false)) hits.push(idx);
            });
          }
          state.selectedIndices = expandSelectionWithGroups(list, hits);
          state.selectedEdge = null;
          if (state.selectedIndices.length === 1) {
            const sIdx = state.selectedIndices[0];
            const sObj = list[sIdx];
            const ePts = sObj && (sObj.type === 'hcn'
              ? [{ x: sObj.x, y: sObj.y }, { x: sObj.x + sObj.w, y: sObj.y }, { x: sObj.x + sObj.w, y: sObj.y + sObj.h }, { x: sObj.x, y: sObj.y + sObj.h }]
              : ((sObj.type === 'tam_giac' || sObj.type === 'to_trong_suot') ? sObj.points : null));
            if (ePts && Array.isArray(ePts) && ePts.length >= 3) {
              const mcx = (rx0 + rx1) * 0.5, mcy = (ry0 + ry1) * 0.5;
              let bestHitEi = -1, bestHitDist = Infinity;
              let bestAnyEi = 0, bestAnyDist = Infinity;
              for (let ei = 0; ei < ePts.length; ei++) {
                const pA = ePts[ei], pB = ePts[(ei + 1) % ePts.length];
                const dC = NKInkEngine.distToSegment(mcx, mcy, pA.x, pA.y, pB.x, pB.y);
                if (dC < bestAnyDist) { bestAnyDist = dC; bestAnyEi = ei; }
                if (segHitsBox(pA.x, pA.y, pB.x, pB.y, rx0, ry0, rx1, ry1) && dC < bestHitDist) {
                  bestHitDist = dC;
                  bestHitEi = ei;
                }
              }
              state.selectedEdge = { objIdx: sIdx, edgeIdx: bestHitEi >= 0 ? bestHitEi : bestAnyEi };
            }
          }
          if (state.selectedIndices.length) {
            const tag = m.enclosed ? 'Trọn khung' : 'Chạm khung';
            notify(`Đã chọn ${state.selectedIndices.length} đối tượng (${tag}). Kéo bên trong khung để di chuyển hoặc dùng 8 điểm neo / nút xoay.`);
          }
        }
        redrawSurface(sid);
      } else if (act.mode === 'marquee_erase') {
        const m = surf.marqueeBox;
        surf.marqueeBox = null;
        if (m && (m.w > 4 || m.h > 4)) {
          state.hideSelectionBoxForVertex = false;
          const rx0 = m.x, ry0 = m.y, rx1 = m.x + m.w, ry1 = m.y + m.h;
          const keep = [];
          let removed = 0;
          list.forEach((obj) => {
            if (objHitsMarquee(obj, rx0, ry0, rx1, ry1, true)) removed++;
            else keep.push(obj);
          });
          if (removed > 0) {
            pushUndo(sid);
            state.annots[sid] = keep;
            notify(`Đã quét xóa ${removed} nét vẽ.`);
          }
        }
        redrawSurface(sid);
      } else if (act.mode === 'freehand' || act.mode === 'shape') {
        if (act.mode === 'shape' && state.tool === 'to_trong_suot') {
          const distMove = Math.hypot((e.clientX !== undefined ? localPos(e, act.rect).x : act.sx) - act.sx, (e.clientY !== undefined ? localPos(e, act.rect).y : act.sy) - act.sy);
          if (distMove < 20) {
            surf.previewObj = null;
            smartFloodFillAtPoint(sid, { x: act.sx, y: act.sy });
            redrawActiveLayer(sid);
            act = null;
            return;
          }
        }
        if (surf.previewObj) {
          if (surf.previewObj.type === 'xoa_vung' && Math.abs(surf.previewObj.w) < 4 && Math.abs(surf.previewObj.h) < 4) {
            surf.previewObj = null;
            redrawActiveLayer(sid);
            act = null;
            return;
          }
          // Kiểm tra nếu là nét xoáy bút nhiều vòng để xóa nhanh kiểu GoodNotes (Scribble-to-Erase — bán kính chạm chính xác 4.5px)
          if (act.mode === 'freehand' && !act.snapped && (state.tool === 'but' || state.tool === 'to_sang')) {
            const hitTol = sid === 'board' ? 4.5 / Math.max(0.5, state.boardCam.zoom) : 4.5;
            const scrib = NKInkEngine.detectScribbleErase(act.rawPts, list, hitTol);
            if (scrib && scrib.isScribble) {
              surf.previewObj = null;
              if (scrib.hitIndices.length > 0) {
                pushUndo(sid);
                const remSet = new Set(scrib.hitIndices);
                state.annots[sid] = list.filter((_, idx) => !remSet.has(idx));
                state.selectedIndices = [];
                notify(`🌀 Đã xoáy bút xóa nhanh ${scrib.hitIndices.length} đối tượng (Chạm 2 ngón / Ctrl+Z để hoàn tác).`);
              } else {
                notify('🌀 Đã hủy nét xoáy (Không có đối tượng nào dưới vùng xoáy).');
              }
              redrawSurface(sid);
              act = null;
              return;
            }
          }

          pushUndo(sid);
          if (surf.previewObj.type === 'he_truc_oxy_nan') {
            const o = surf.previewObj;
            list.push({ type: 'mui_ten', x1: o.O.x, y1: o.O.y, x2: o.Py.x, y2: o.Py.y, color: o.color, width: o.width });
            list.push({ type: 'mui_ten', x1: o.O.x, y1: o.O.y, x2: o.Px.x, y2: o.Px.y, color: o.color, width: o.width });
          } else {
            if (surf.previewObj.type === 'xoa_vung') {
              delete surf.previewObj.isPreview;
            }
            if (!act.snapped && act.mode === 'freehand') {
              if (e && e.clientX !== undefined && e.type !== 'pointercancel') {
                const pEnd = localPos(e, act.rect);
                const lastRawEnd = act.rawPts[act.rawPts.length - 1];
                if ((!lastRawEnd || Math.hypot(pEnd.x - lastRawEnd.x, pEnd.y - lastRawEnd.y) <= 100) && inkProc.addPoint(pEnd.x, pEnd.y, performance.now())) {
                  act.rawPts.push({ x: pEnd.x, y: pEnd.y });
                }
              }
              surf.previewObj.points = inkProc.buildSmoothPoints(true);
            }
            const committedObj = surf.previewObj;
            let twoStrokeRes = null;
            if (!act.snapped && act.mode === 'freehand' && state.tool === 'but' && list.length >= 1 && typeof NKInkEngine.tryAutoTwoStrokeSymbol === 'function') {
              twoStrokeRes = NKInkEngine.tryAutoTwoStrokeSymbol(list[list.length - 1], committedObj, list);
            }
            if (twoStrokeRes && Array.isArray(twoStrokeRes.items) && twoStrokeRes.items.length > 0) {
              list.pop();
              twoStrokeRes.items.forEach((it) => list.push(it));
              notify(`✨ ${twoStrokeRes.label}`);
            } else {
              if ((committedObj.type === 'duong' || committedObj.type === 'mui_ten') && typeof findPointRef === 'function') {
                const tolLink = sid === 'board' ? 36 / Math.max(0.5, state.boardCam.zoom) : 36;
                if (!committedObj.p1Ref) committedObj.p1Ref = findPointRef(list, committedObj.x1, committedObj.y1, tolLink);
                if (!committedObj.p2Ref) committedObj.p2Ref = findPointRef(list, committedObj.x2, committedObj.y2, tolLink);
              }
              list.push(committedObj);
            }
            if (committedObj.isSemicircle && committedObj.semiCenter) {
              ensureGeomId(committedObj);
              const cPt = {
                type: 'diem',
                x: committedObj.semiCenter.x,
                y: committedObj.semiCenter.y,
                text: '',
                color: committedObj.color || '#FFFFFF',
                shapeCenterRef: { hostId: committedObj.id, kind: 'semi' }
              };
              ensureGeomId(cPt);
              list.push(cPt);
            }
            // KHÔNG tự động chọn hình vừa vẽ/nắn khi đang ở chế độ Bút viết để Thầy viết tiếp biểu thức dưới dấu căn hoặc cạnh đường thẳng ngay lập tức!
            surf.previewObj = null;
            if (typeof tvEmitStrokeEnd === 'function') tvEmitStrokeEnd(sid, !act.snapped && act.mode === 'freehand', committedObj);
          }
          if (surf.previewObj) {
            surf.previewObj = null;
            if (typeof tvEmitStrokeEnd === 'function') tvEmitStrokeEnd(sid, false, null);
          }
          redrawSurface(sid);
        }
      } else {
        if (act && act.mode === 'drag_dyn_label') {
          const obj = list[act.objIdx];
          if (obj) obj._activeDragLabelKey = null;
        }
        if (act && act.mode === 'drag_vertex') {
          const obj = list[act.objIdx];
          if (surf) {
            surf.activeVertexHighlight = null;
            redrawActiveLayer(sid);
          }
          if (obj && (obj.isMeasurementLab || obj.isKinematicsLab || obj.isOscWaveLab || obj.isVL12Lab) && physCtrlTarget && physCtrlTarget.obj === obj) {
            renderPhysCtrlPanel();
          }
        }
        redrawSurface(sid);
      }
      act = null;
    }

    inkCanvas.addEventListener('pointerup', endPointer);
    inkCanvas.addEventListener('pointercancel', endPointer);

    // Chặn tuyệt đối trình duyệt iPadOS cuộn trang khi đặt bút Apple Pencil (stylus) hoặc khi đã tắt Chống chạm tay để vẽ bằng ngón tay
    if (sid !== 'board') {
      const blockStylusScroll = (e) => {
        if (e.touches && e.touches.length >= 1) {
          const hasStylus = Array.from(e.touches).some((t) => t.touchType === 'stylus');
          const penRecent = isPenActiveDown || (performance.now() - lastPenActivityTs < 250);
          if (hasStylus || (state.palmRejection && penRecent) || (!state.palmRejection && state.tool !== 'tay')) {
            e.preventDefault();
          }
        }
      };
      inkCanvas.addEventListener('touchstart', blockStylusScroll, { passive: false });
      inkCanvas.addEventListener('touchmove', blockStylusScroll, { passive: false });
    }
  }

  function showCanvasContextMenu(sid, clientX, clientY, worldPos) {
    const oldMenu = document.getElementById('nk-canvas-ctx-menu');
    if (oldMenu) oldMenu.remove();

    const menu = document.createElement('div');
    menu.id = 'nk-canvas-ctx-menu';
    menu.style.cssText = [
      'position:fixed',
      'z-index:99999',
      'display:flex',
      'flex-direction:column',
      'gap:6px',
      'padding:8px',
      'background:rgba(15,23,42,0.96)',
      'border:1px solid rgba(125,211,252,0.55)',
      'border-radius:12px',
      'box-shadow:0 12px 32px rgba(0,0,0,0.5)',
      'backdrop-filter:blur(10px)',
      'min-width:215px'
    ].join(';');

    const mkBtn = (label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = [
        'text-align:left',
        'padding:9px 11px',
        'border-radius:8px',
        'border:1px solid rgba(255,255,255,0.12)',
        'background:rgba(30,41,59,0.92)',
        'color:#F8FAFC',
        'font-size:13.5px',
        'font-weight:600',
        'cursor:pointer'
      ].join(';');
      return b;
    };

    const insertImageDataUrl = (dataUrl) => {
      const surf = surfaces[sid];
      if (!surf) return;
      const img = new Image();
      img.onload = () => {
        const w = Math.min(360, Math.max(120, img.naturalWidth || 240));
        const h = w * ((img.naturalHeight || 180) / Math.max(1, img.naturalWidth || 240));
        ensureStacks(sid);
        pushUndo(sid);
        state.annots[sid].push({
          type: 'anh',
          x: Math.max(8, worldPos.x - w * 0.5),
          y: Math.max(8, worldPos.y - h * 0.5),
          w,
          h,
          dataUrl
        });
        state.selectedIndices = [state.annots[sid].length - 1];
        setTool('chon');
        redrawSurface(sid);
        notify('📋 Đã dán ảnh từ Clipboard!');
      };
      img.src = dataUrl;
    };

    // 1. Dán ảnh từ Clipboard
    const bPaste = mkBtn('📋 Dán ảnh từ Clipboard');
    bPaste.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      menu.remove();
      try {
        if (navigator.clipboard && navigator.clipboard.read) {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            const imgType = item.types.find((t) => t.startsWith('image/'));
            if (imgType) {
              const blob = await item.getType(imgType);
              const reader = new FileReader();
              reader.onload = () => insertImageDataUrl(reader.result);
              reader.readAsDataURL(blob);
              return;
            }
          }
          notify('⚠️ Clipboard hiện không có hình ảnh!');
          return;
        }
      } catch (_) {}
      // Dự phòng nếu Safari iPadOS chặn clipboard.read(): mở ô dán nhanh để chạm "Dán"
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;';
      const card = document.createElement('div');
      card.style.cssText = 'background:#0F172A;color:#F8FAFC;padding:14px;border-radius:12px;border:1px solid #38BDF8;width:270px;display:flex;flex-direction:column;gap:8px;text-align:center;';
      card.innerHTML = '<div style="font-weight:700;font-size:14px;">📋 Chạm giữ vào ô dưới rồi chọn <b>Dán (Paste)</b></div>';
      const pasteZone = document.createElement('div');
      pasteZone.contentEditable = 'true';
      pasteZone.style.cssText = 'min-height:44px;border:1.5px dashed #38BDF8;border-radius:8px;padding:10px;background:#1E293B;color:#94A3B8;outline:none;';
      pasteZone.textContent = 'Chạm giữ đây để Dán ảnh...';
      pasteZone.addEventListener('paste', (pe) => {
        const files = pe.clipboardData && pe.clipboardData.files;
        if (files && files.length > 0 && files[0].type.startsWith('image/')) {
          pe.preventDefault();
          const reader = new FileReader();
          reader.onload = () => insertImageDataUrl(reader.result);
          reader.readAsDataURL(files[0]);
          box.remove();
        }
      });
      const cancelB = mkBtn('Đóng');
      cancelB.style.textAlign = 'center';
      cancelB.addEventListener('click', () => box.remove());
      card.appendChild(pasteZone);
      card.appendChild(cancelB);
      box.appendChild(card);
      document.body.appendChild(box);
      setTimeout(() => pasteZone.focus(), 50);
    });
    menu.appendChild(bPaste);

    // 1b. Thêm Công thức Toán - Lý (LaTeX) ngay tại vị trí chạm
    const bFormula = mkBtn('Σ Thêm Công thức (LaTeX)');
    bFormula.addEventListener('click', (ev) => {
      ev.stopPropagation();
      menu.remove();
      state.activeSurfaceId = sid;
      const wx = worldPos && typeof worldPos.x === 'number' ? worldPos.x : 120;
      const wy = worldPos && typeof worldPos.y === 'number' ? worldPos.y : 120;
      openInlineTextEditor(sid, wx, wy, clientX, clientY, 'cong_thuc', null);
    });
    menu.appendChild(bFormula);

    // 1c. Thêm Chữ tại vị trí chuột phải
    const bText = mkBtn('T Thêm Chữ');
    bText.addEventListener('click', (ev) => {
      ev.stopPropagation();
      menu.remove();
      state.activeSurfaceId = sid;
      const wx = worldPos && typeof worldPos.x === 'number' ? worldPos.x : 120;
      const wy = worldPos && typeof worldPos.y === 'number' ? worldPos.y : 120;
      openInlineTextEditor(sid, wx, wy, clientX, clientY, 'chu', null);
    });
    menu.appendChild(bText);

    // 2. Ẩn / Hiện lưới ô ly
    const isBoard = sid === 'board';
    const curGrid = isBoard ? state.showBoardGrid : state.showGrid;
    const bGrid = mkBtn(curGrid ? '▦ Ẩn lưới ô ly' : '▦ Hiện lưới ô ly');
    bGrid.addEventListener('click', (ev) => {
      ev.stopPropagation();
      menu.remove();
      if (isBoard) {
        document.getElementById('bx-btn-grid')?.click();
      } else {
        togglePdfGrid();
      }
    });
    menu.appendChild(bGrid);

    // 3. Khung dựng hình các môn (mở #ThanhDungHinh)
    const bQuickHub = mkBtn('📐 Khung dựng hình các môn');
    bQuickHub.addEventListener('click', (ev) => {
      ev.stopPropagation();
      menu.remove();
      const hub = document.getElementById('ThanhDungHinh');
      if (hub && hub.classList.contains('hidden')) {
        if (typeof toggleGeometryToolbar === 'function') toggleGeometryToolbar();
        else hub.classList.remove('hidden');
      }
    });
    menu.appendChild(bQuickHub);

    // 3b. Bộ công cụ Vẽ Mạch điện mini
    const bCircuit = mkBtn('🔌 Vẽ Mạch điện');
    bCircuit.addEventListener('click', (ev) => {
      ev.stopPropagation();
      menu.remove();
      document.getElementById('ThanhDungHinh')?.classList.add('hidden');
      if (typeof window.openCircuitMiniToolbar === 'function') window.openCircuitMiniToolbar(true);
    });
    menu.appendChild(bCircuit);

    // 3c. Bộ Hình Đặc biệt
    const bSpecial = mkBtn('⭐ Hình Đặc biệt');
    bSpecial.addEventListener('click', (ev) => {
      ev.stopPropagation();
      menu.remove();
      document.getElementById('ModalKhoHinh')?.classList.remove('hidden');
    });
    menu.appendChild(bSpecial);

    // 4. Nền bảng (Xanh / Đen / Trắng / Kem)
    const bgRow = document.createElement('div');
    bgRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;padding:6px 8px;background:rgba(30,41,59,0.92);border-radius:8px;border:1px solid rgba(255,255,255,0.12);';
    const bgLbl = document.createElement('span');
    bgLbl.textContent = '🎨 Nền:';
    bgLbl.style.cssText = 'color:#F8FAFC;font-size:13px;font-weight:600;margin-right:2px;';
    bgRow.appendChild(bgLbl);
    const themes = [
      { id: 'green', bg: '#0B6251', title: 'Xanh' },
      { id: 'black', bg: '#000000', title: 'Đen' },
      { id: 'white', bg: '#FFFFFF', title: 'Trắng' },
      { id: 'cream', bg: '#FDF6E3', title: 'Kem' }
    ];
    themes.forEach((th) => {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.title = `Nền ${th.title}`;
      sw.style.cssText = `width:26px;height:26px;border-radius:50%;background:${th.bg};border:${state.boardTheme === th.id ? '2.5px solid #38BDF8' : '1.5px solid rgba(148,163,184,0.8)'};cursor:pointer;`;
      sw.addEventListener('click', (ev) => {
        ev.stopPropagation();
        menu.remove();
        if (!isBoard && typeof openBangXanh === 'function') openBangXanh(true);
        const sel = document.getElementById('bx-bg-select');
        if (sel) {
          sel.value = th.id;
          sel.dispatchEvent(new Event('change'));
        }
      });
      bgRow.appendChild(sw);
    });
    menu.appendChild(bgRow);

    document.body.appendChild(menu);
    const mw = menu.offsetWidth || 220;
    const mh = menu.offsetHeight || 200;
    const left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw * 0.5));
    const top = (clientY + 12 + mh <= window.innerHeight) ? (clientY + 12) : Math.max(8, clientY - mh - 12);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    const closeMenu = (eDoc) => {
      if (!menu.contains(eDoc.target)) {
        menu.remove();
        window.removeEventListener('pointerdown', closeMenu, true);
      }
    };
    setTimeout(() => window.addEventListener('pointerdown', closeMenu, true), 50);
  }

  function eraseAt(sid, x, y, act) {
    const list = state.annots[sid] || [];
    const r = Math.max(11, activeWidth() * 3.5);
    for (let i = list.length - 1; i >= 0; i--) {
      if (NKInkEngine.hitDistanceToObject(list[i], x, y) <= r) {
        if (!act.erasedAny) {
          pushUndo(sid);
          act.erasedAny = true;
        }
        list.splice(i, 1);
        redrawSurface(sid);
      }
    }
  }

  // ============================================================================
  // BẢNG XANH VÔ HẠN: KÉO 4 CẠNH & 4 GÓC CO GIÃN ĐỂ VỪA MỞ PDF VỪA VIẾT BẢNG XANH
  // ============================================================================
  function syncBoardThemeChrome() {
    const isBlack = state.boardTheme === 'black';
    const isLight = state.boardTheme === 'white' || state.boardTheme === 'cream';
    const bgMap = { green: '#0B6251', black: '#000000', white: '#FFFFFF', cream: '#FDF6E3' };
    const boardHex = bgMap[state.boardTheme] || '#0B6251';
    const boardBtns = document.querySelectorAll('.bx-color-board');
    const wasBoardColorActive = Array.from(boardBtns).some((b) => b.classList.contains('active'));
    boardBtns.forEach((b) => {
      b.dataset.bxcolor = boardHex;
      b.style.background = boardHex;
      b.style.border = isLight ? '1.5px dashed #0F172A' : '1.5px dashed rgba(255,255,255,0.85)';
    });
    if (wasBoardColorActive) {
      state.boardColor = boardHex;
    }
    const isFs = Boolean(state.bxRect && state.bxRect.isFullscreen) && !bxWindow.classList.contains('hidden');
    bxWindow.classList.toggle('bx-theme-black', isBlack);
    bxWindow.classList.toggle('bx-fullscreen', Boolean(state.bxRect && state.bxRect.isFullscreen));
    bxWindow.classList.toggle('bx-floating', !(state.bxRect && state.bxRect.isFullscreen));
    bxBottomBar.classList.toggle('bx-bar-black', isBlack);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', (isFs && isBlack) ? '#000000' : (isFs ? '#0B6251' : '#1D58B4'));
    }
    if (isFs) {
      const fsBg = isBlack ? '#000000' : (state.boardTheme === 'green' ? '#07473A' : '#E2E8F0');
      document.documentElement.style.background = fsBg;
      document.body.style.background = fsBg;
    } else {
      document.documentElement.style.background = '';
      document.body.style.background = '';
    }
  }

  function applyBangXanhRect() {
    const r = state.bxRect;
    if (r.isFullscreen) {
      bxWindow.style.left = '0px';
      bxWindow.style.top = '0px';
      bxWindow.style.width = '100%';
      bxWindow.style.height = '100%';
    } else {
      bxWindow.style.left = r.left + 'px';
      bxWindow.style.top = r.top + 'px';
      bxWindow.style.width = r.width + 'px';
      bxWindow.style.height = r.height + 'px';
    }
    syncBoardThemeChrome();
    initBoard();
    if (typeof window._updateBxMiniDockCols === 'function') window._updateBxMiniDockCols();
    requestAnimationFrame(() => {
      initBoard();
      if (typeof window._updateBxMiniDockCols === 'function') window._updateBxMiniDockCols();
    });
  }

  function initBoard() {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const w = Math.max(320, bxWrap.clientWidth || state.bxRect.width);
    const h = Math.max(200, (bxWrap.clientHeight || (state.bxRect.height - 44)));
    [bxGridCanvas, bxInkCanvas, bxActiveCanvas].forEach((c) => {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = w + 'px';
      c.style.height = h + 'px';
    });
    surfaces.board = {
      gridCanvas: bxGridCanvas,
      inkCanvas: bxInkCanvas,
      activeCanvas: bxActiveCanvas,
      dpr,
      cssWidth: w,
      cssHeight: h,
      previewObj: null,
      marqueeBox: null,
      snapBadge: null
    };
    drawGrid(bxGridCanvas, w, h, dpr, true);
    redrawSurface('board');
  }
  bindSurfaceEvents('board', bxInkCanvas);

  // Kéo 4 cạnh & 4 góc của Bảng Xanh để co giãn tùy ý (vừa đọc đề PDF phía trên vừa viết Bảng xanh phía dưới!)
  document.querySelectorAll('[data-bxedge]').forEach((edgeEl) => {
    let resizing = false, edge = '', sx = 0, sy = 0, orig = null;
    edgeEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      resizing = true;
      edge = edgeEl.dataset.bxedge;
      sx = e.clientX;
      sy = e.clientY;
      orig = { ...state.bxRect };
      state.bxRect.isFullscreen = false;
      try { edgeEl.setPointerCapture(e.pointerId); } catch (_) {}
    });
    edgeEl.addEventListener('pointermove', (e) => {
      if (!resizing) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      const minW = 360, minH = 220;
      const r = { ...orig };
      if (edge.includes('n')) {
        const minTop = window.matchMedia('(pointer: coarse)').matches ? 24 : 0;
        const newTop = Math.max(minTop, Math.min(orig.top + orig.height - minH, orig.top + dy));
        r.height = orig.height - (newTop - orig.top);
        r.top = newTop;
      }
      if (edge.includes('s')) {
        r.height = Math.max(minH, Math.min(window.innerHeight - orig.top, orig.height + dy));
      }
      if (edge.includes('w')) {
        const newLeft = Math.max(0, Math.min(orig.left + orig.width - minW, orig.left + dx));
        r.width = orig.width - (newLeft - orig.left);
        r.left = newLeft;
      }
      if (edge.includes('e')) {
        r.width = Math.max(minW, Math.min(window.innerWidth - orig.left, orig.width + dx));
      }
      state.bxRect = r;
      applyBangXanhRect();
    });
    edgeEl.addEventListener('pointerup', () => { resizing = false; });
  });

  // Nút chia nhanh: ⬓ Nửa dưới (Xem đề PDF ở trên), ◨ Nửa phải, 🗖 Toàn màn
  document.getElementById('bx-btn-split-bottom').addEventListener('click', () => {
    const topH = Math.round(window.innerHeight * 0.46);
    state.bxRect = { left: 0, top: topH, width: window.innerWidth, height: window.innerHeight - topH, isFullscreen: false };
    applyBangXanhRect();
    notify('⬓ Đã chia Bảng xanh nằm nửa dưới: Thầy có thể cuộn xem đề PDF ở nửa trên và viết Bảng xanh ở nửa dưới!');
  });

  document.getElementById('bx-btn-split-right').addEventListener('click', () => {
    const leftW = Math.round(window.innerWidth * 0.48);
    state.bxRect = { left: leftW, top: 38, width: window.innerWidth - leftW, height: window.innerHeight - 38, isFullscreen: false };
    applyBangXanhRect();
    notify('◨ Đã chia Bảng xanh nằm nửa phải: Xem đề PDF bên trái và viết Bảng xanh bên phải!');
  });

  document.getElementById('bx-btn-max').addEventListener('click', () => {
    if (!state.bxRect.isFullscreen) {
      state.bxRect = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, isFullscreen: true };
      notify('🗖 Đã mở rộng Bảng toàn màn hình (Kéo cạnh trên xuống để chia đôi với PDF).');
    } else {
      const topH = Math.round(window.innerHeight * 0.46);
      state.bxRect = { left: 0, top: topH, width: window.innerWidth, height: window.innerHeight - topH, isFullscreen: false };
      notify('⬓ Đã thu Bảng xuống nửa dưới màn hình.');
    }
    applyBangXanhRect();
  });

  function syncBangXanhOnViewportResize() {
    if (!state.bxRect || bxWindow.classList.contains('hidden')) return;
    const r = state.bxRect;
    if (r.isFullscreen) {
      r.width = window.innerWidth;
      r.height = window.innerHeight;
    } else {
      r.top = Math.max(38, Math.min(r.top, window.innerHeight - 160));
      r.height = Math.max(160, window.innerHeight - r.top);
      if (r.left <= 2) {
        r.left = 0;
        r.width = window.innerWidth;
      } else {
        r.width = Math.max(260, Math.min(r.width, window.innerWidth - r.left));
      }
    }
    applyBangXanhRect();
  }
  window.addEventListener('resize', syncBangXanhOnViewportResize);
  document.addEventListener('fullscreenchange', () => setTimeout(syncBangXanhOnViewportResize, 60));
  document.addEventListener('webkitfullscreenchange', () => setTimeout(syncBangXanhOnViewportResize, 60));

  function openBangXanh(open = true) {
    if (open) {
      state.mode = 'board';
      bxWindow.classList.remove('hidden');
      applyBangXanhRect();
      if (typeof updateLiveSlideHud === 'function') updateLiveSlideHud();
      notify('🟢 Đã mở Bảng (Kéo thanh mép trên xuống hoặc bấm "⬓ Nửa dưới" để vừa xem đề PDF vừa viết Bảng!)');
    } else {
      state.mode = 'pdf';
      bxWindow.classList.add('hidden');
      syncBoardThemeChrome();
      if (typeof updateLiveSlideHud === 'function') updateLiveSlideHud();
      notify('Đã trở về tài liệu PDF.');
    }
  }

  document.getElementById('top-btn-bang-xanh').addEventListener('click', () => openBangXanh(bxWindow.classList.contains('hidden')));
  document.getElementById('vbar-bang-xanh').addEventListener('click', () => openBangXanh(bxWindow.classList.contains('hidden')));
  document.getElementById('bx-btn-close').addEventListener('click', () => openBangXanh(false));

  // Tự động kích hoạt chế độ 'board' khi người dùng chạm bút vào Bảng xanh, và chế độ 'pdf' khi chạm vào trang PDF
  bxWindow.addEventListener('pointerdown', () => { state.mode = 'board'; });
  pdfScroll.addEventListener('pointerdown', () => { if (!bxWindow.classList.contains('hidden') && !state.bxRect.isFullscreen) state.mode = 'pdf'; });

  // ============================================================================
  // HỘP THOẠI ⚙ SẮP XẾP THỨ TỰ & ẨN/HIỆN CÔNG CỤ (DÙNG CHUNG CHO CẢ 4 THANH: TOP, RIBBON, THANH DỌC, BẢNG XANH)
  // ============================================================================
  const sortModal = document.getElementById('ModalSapXepCongCu');
  const sortListEl = document.getElementById('sort-list-container');
  const sortTitleEl = document.getElementById('sort-modal-title');
  let currentSortTarget = 'ribbon'; // 'top' | 'ribbon' | 'vbar' | 'bx'
  let sortItemsData = [];
  let selectedSortIdx = 0;

  const SORT_TARGET_META = {
    top: {
      containerId: 'TopDynamicTools',
      attr: 'data-topid',
      labelAttr: 'data-toplabel',
      storageKey: 'nkpdf_top_tool_config',
      title: '⚙ Sắp xếp thứ tự & Ẩn/Hiện công cụ trên THANH TRÊN CÙNG'
    },
    ribbon: {
      containerId: 'RibbonDynamicTools',
      attr: 'data-rbid',
      labelAttr: 'data-rblabel',
      storageKey: 'nkpdf_ribbon_tool_config',
      title: '⚙ Sắp xếp thứ tự & Ẩn/Hiện công cụ trên THANH RIBBON NGANG'
    },
    vbar: {
      containerId: 'VbarDynamicTools',
      attr: 'data-vbid',
      labelAttr: 'data-vblabel',
      storageKey: 'nkpdf_vbar_tool_config',
      title: '⚙ Sắp xếp thứ tự & Ẩn/Hiện công cụ trên THANH CÔNG CỤ DỌC'
    },
    bx: {
      containerId: 'BxDynamicTools',
      attr: 'data-bxid',
      labelAttr: 'data-bxlabel',
      storageKey: 'nkpdf_bx_tool_config',
      title: '⚙ Sắp xếp thứ tự & Ẩn/Hiện công cụ trên THANH BẢNG XANH'
    }
  };

  function getToolbarDomItems(target) {
    const meta = SORT_TARGET_META[target] || SORT_TARGET_META.bx;
    const container = document.getElementById(meta.containerId);
    if (!container) return [];
    return Array.from(container.children).map((el) => ({
      id: el.getAttribute(meta.attr),
      label: el.getAttribute(meta.labelAttr) || el.title || el.textContent.trim(),
      visible: !el.classList.contains('hidden'),
      el
    }));
  }

  function applySavedToolbarConfig(target) {
    const meta = SORT_TARGET_META[target];
    if (!meta) return;
    const raw = localStorage.getItem(meta.storageKey);
    if (!raw) return;
    try {
      const cfg = JSON.parse(raw);
      const container = document.getElementById(meta.containerId);
      if (!container) return;
      if (cfg.order && Array.isArray(cfg.order)) {
        cfg.order.forEach((id) => {
          const el = container.querySelector(`[${meta.attr}="${id}"]`);
          if (el) container.appendChild(el);
        });
      }
      if (cfg.hidden && Array.isArray(cfg.hidden)) {
        const hidSet = new Set(cfg.hidden);
        Array.from(container.children).forEach((el) => {
          const id = el.getAttribute(meta.attr);
          el.classList.toggle('hidden', hidSet.has(id));
        });
      }
    } catch (_) {}
  }
  ['top', 'ribbon', 'vbar', 'bx'].forEach(applySavedToolbarConfig);

  function renderSortModalList() {
    sortListEl.innerHTML = '';
    sortItemsData.forEach((it, idx) => {
      const row = document.createElement('div');
      row.className = `sort-item ${idx === selectedSortIdx ? 'selected' : ''} ${!it.visible ? 'sort-item-hidden' : ''}`;

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(it.visible);
      cb.addEventListener('pointerdown', (e) => e.stopPropagation());
      cb.addEventListener('click', (e) => {
        e.stopPropagation();
        it.visible = cb.checked;
        selectedSortIdx = idx;
        renderSortModalList();
      });

      const span = document.createElement('span');
      span.style.flex = '1';
      span.textContent = `${idx + 1}. ${it.label}`;

      const toggleBadge = document.createElement('button');
      toggleBadge.type = 'button';
      toggleBadge.className = `sort-vis-pill ${it.visible ? 'vis-on' : 'vis-off'}`;
      toggleBadge.textContent = it.visible ? '☑ Hiện' : '⬜ Ẩn';
      toggleBadge.addEventListener('pointerdown', (e) => e.stopPropagation());
      toggleBadge.addEventListener('click', (e) => {
        e.stopPropagation();
        it.visible = !it.visible;
        selectedSortIdx = idx;
        renderSortModalList();
      });

      row.appendChild(cb);
      row.appendChild(span);
      row.appendChild(toggleBadge);
      row.addEventListener('click', () => {
        if (selectedSortIdx === idx) {
          it.visible = !it.visible;
        } else {
          selectedSortIdx = idx;
        }
        renderSortModalList();
      });
      sortListEl.appendChild(row);
    });
  }

  function openSortModal(target) {
    currentSortTarget = SORT_TARGET_META[target] ? target : 'ribbon';
    const meta = SORT_TARGET_META[currentSortTarget];
    sortTitleEl.textContent = meta.title;
    document.querySelectorAll('.sort-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sorttarget === currentSortTarget);
    });
    sortItemsData = getToolbarDomItems(currentSortTarget);
    selectedSortIdx = 0;
    renderSortModalList();
    sortModal.classList.remove('hidden');
  }

  document.querySelectorAll('.sort-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => openSortModal(btn.dataset.sorttarget));
  });

  document.getElementById('top-btn-sort').addEventListener('click', () => openSortModal('top'));
  document.getElementById('rb-sort-btn').addEventListener('click', () => openSortModal('ribbon'));
  document.getElementById('vbar-sort-btn').addEventListener('click', () => openSortModal('vbar'));
  document.getElementById('bx-btn-sort').addEventListener('click', () => openSortModal('bx'));

  // Hỗ trợ chuột phải vào bất kỳ công cụ nào trên cả 4 thanh để mở hộp thoại sắp xếp
  document.getElementById('TopDynamicTools').addEventListener('contextmenu', (e) => { e.preventDefault(); openSortModal('top'); });
  document.getElementById('RibbonDynamicTools').addEventListener('contextmenu', (e) => { e.preventDefault(); openSortModal('ribbon'); });
  document.getElementById('VbarDynamicTools').addEventListener('contextmenu', (e) => { e.preventDefault(); openSortModal('vbar'); });
  document.getElementById('BxDynamicTools').addEventListener('contextmenu', (e) => { e.preventDefault(); openSortModal('bx'); });

  document.getElementById('sort-btn-top').addEventListener('click', () => {
    if (selectedSortIdx > 0) {
      const [it] = sortItemsData.splice(selectedSortIdx, 1);
      sortItemsData.unshift(it);
      selectedSortIdx = 0;
      renderSortModalList();
    }
  });
  document.getElementById('sort-btn-up').addEventListener('click', () => {
    if (selectedSortIdx > 0) {
      const tmp = sortItemsData[selectedSortIdx - 1];
      sortItemsData[selectedSortIdx - 1] = sortItemsData[selectedSortIdx];
      sortItemsData[selectedSortIdx] = tmp;
      selectedSortIdx--;
      renderSortModalList();
    }
  });
  document.getElementById('sort-btn-down').addEventListener('click', () => {
    if (selectedSortIdx < sortItemsData.length - 1) {
      const tmp = sortItemsData[selectedSortIdx + 1];
      sortItemsData[selectedSortIdx + 1] = sortItemsData[selectedSortIdx];
      sortItemsData[selectedSortIdx] = tmp;
      selectedSortIdx++;
      renderSortModalList();
    }
  });
  document.getElementById('sort-btn-bottom').addEventListener('click', () => {
    if (selectedSortIdx < sortItemsData.length - 1) {
      const [it] = sortItemsData.splice(selectedSortIdx, 1);
      sortItemsData.push(it);
      selectedSortIdx = sortItemsData.length - 1;
      renderSortModalList();
    }
  });
  document.getElementById('sort-btn-all').addEventListener('click', () => {
    sortItemsData.forEach((it) => { it.visible = true; });
    renderSortModalList();
  });
  document.getElementById('sort-btn-reset').addEventListener('click', () => {
    const meta = SORT_TARGET_META[currentSortTarget];
    if (meta) localStorage.removeItem(meta.storageKey);
    sortItemsData.forEach((it) => { it.visible = true; });
    renderSortModalList();
  });

  document.getElementById('save-sort-btn').addEventListener('click', () => {
    const meta = SORT_TARGET_META[currentSortTarget];
    if (!meta) return;
    const container = document.getElementById(meta.containerId);
    const order = [];
    const hidden = [];
    sortItemsData.forEach((it) => {
      order.push(it.id);
      if (!it.visible) hidden.push(it.id);
      it.el.classList.toggle('hidden', !it.visible);
      container.appendChild(it.el);
    });
    localStorage.setItem(meta.storageKey, JSON.stringify({ order, hidden }));
    sortModal.classList.add('hidden');
    notify('✅ Đã lưu cấu hình sắp xếp & ẩn/hiện công cụ.');
  });

  document.getElementById('close-sort-modal').addEventListener('click', () => sortModal.classList.add('hidden'));
  document.getElementById('cancel-sort-btn').addEventListener('click', () => sortModal.classList.add('hidden'));

  // ============================================================================
  // SỰ KIỆN BẢNG XANH & THANH DỰNG HÌNH 24 CÔNG CỤ
  // ============================================================================
  document.getElementById('bx-bg-select').addEventListener('change', (e) => {
    state.boardTheme = e.target.value;
    if (state.boardTheme === 'white' || state.boardTheme === 'cream') {
      bxBottomBar.classList.remove('bx-bar-dark');
      bxBottomBar.classList.add('bx-bar-light');
      if (state.boardColor === '#ffffff' || state.boardColor === '#ffd60a') {
        document.querySelector('.bx-color[data-bxcolor="#0066e0"]').click();
      }
    } else {
      bxBottomBar.classList.remove('bx-bar-light');
      bxBottomBar.classList.add('bx-bar-dark');
      if (state.boardColor === '#0066e0') {
        document.querySelector('.bx-color[data-bxcolor="#ffd60a"]').click();
      }
    }
    if (surfaces.board) {
      drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
    }
    syncBoardThemeChrome();
  });

  document.querySelectorAll('[data-bxtool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetTool = btn.dataset.bxtool;
      setTool(targetTool);
      document.querySelectorAll('[data-bxtool]').forEach((b) => b.classList.toggle('active', b.dataset.bxtool === targetTool));
    });
  });

  function applyBoardStrokeWidth(newW) {
    state.boardWidth = newW;
    document.querySelectorAll('.bx-size').forEach((b) => b.classList.toggle('active', Math.abs(parseFloat(b.dataset.bxwidth) - newW) < 0.1));
    document.querySelectorAll('.bx-top-stroke-opt').forEach((b) => b.classList.toggle('active', Math.abs(parseFloat(b.dataset.bxwidth) - newW) < 0.1));
    const topStrokeBtn = document.getElementById('bx-top-stroke-btn');
    if (topStrokeBtn) {
      const lbl = newW < 2.5 ? 'Mảnh' : (newW < 4.5 ? 'Vừa' : 'Đậm');
      topStrokeBtn.textContent = `📏 ${lbl} ▾`;
    }
    const sid = activeSid();
    if (state.selectedIndices.length > 0 && state.annots[sid]) {
      pushUndo(sid);
      state.selectedIndices.forEach((idx) => {
        if (state.annots[sid][idx]) state.annots[sid][idx].width = newW;
      });
      redrawSurface(sid);
    }
  }

  document.querySelectorAll('.bx-size').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyBoardStrokeWidth(parseFloat(btn.dataset.bxwidth));
    });
  });

  const bxTopStrokeBtn = document.getElementById('bx-top-stroke-btn');
  const bxTopStrokeMenu = document.getElementById('bx-top-stroke-menu');
  if (bxTopStrokeBtn && bxTopStrokeMenu) {
    bxTopStrokeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      bxTopStrokeMenu.classList.toggle('hidden');
    });
    document.querySelectorAll('.bx-top-stroke-opt').forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        applyBoardStrokeWidth(parseFloat(opt.dataset.bxwidth));
        bxTopStrokeMenu.classList.add('hidden');
      });
    });
    document.addEventListener('pointerdown', (e) => {
      if (!bxTopStrokeMenu.classList.contains('hidden') && !e.target.closest('.bx-top-stroke-wrap')) {
        bxTopStrokeMenu.classList.add('hidden');
      }
    });
  }

  const bxMiniTopToggle = document.getElementById('bx-mini-top-toggle');
  const bxTopMiniBar = document.getElementById('BxTopMiniBar');
  if (bxMiniTopToggle && bxTopMiniBar && bxBottomBar) {
    bxMiniTopToggle.addEventListener('click', () => {
      const showTop = bxTopMiniBar.classList.contains('hidden');
      bxTopMiniBar.classList.toggle('hidden', !showTop);
      bxBottomBar.classList.toggle('hidden', showTop);
      bxMiniTopToggle.classList.toggle('active', showTop);
      if (toastBanner) toastBanner.classList.add('hidden');
    });
  }

  const bxTopPanBtn = document.getElementById('bx-top-pan-btn');
  if (bxTopPanBtn && bxWindow) {
    let dragTopResize = null;
    bxTopPanBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const r = bxWindow.getBoundingClientRect();
      dragTopResize = {
        id: e.pointerId,
        startY: e.clientY,
        origLeft: r.left,
        origTop: r.top,
        origWidth: r.width,
        origBottom: r.top + r.height
      };
      try { bxTopPanBtn.setPointerCapture(e.pointerId); } catch (_) {}
    });
    bxTopPanBtn.addEventListener('pointermove', (e) => {
      if (!dragTopResize || e.pointerId !== dragTopResize.id) return;
      e.preventDefault();
      const dy = e.clientY - dragTopResize.startY;
      const maxTop = Math.max(0, dragTopResize.origBottom - 60);
      const newTop = Math.max(0, Math.min(maxTop, Math.round(dragTopResize.origTop + dy)));
      const newH = Math.max(60, Math.round(dragTopResize.origBottom - newTop));
      state.bxRect = {
        left: dragTopResize.origLeft,
        top: newTop,
        width: dragTopResize.origWidth,
        height: newH,
        isFullscreen: newTop <= 2 && newH >= window.innerHeight - 2
      };
      applyBangXanhRect();
    });
    const endTopResize = (e) => {
      if (!dragTopResize || e.pointerId !== dragTopResize.id) return;
      dragTopResize = null;
      try { bxTopPanBtn.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    bxTopPanBtn.addEventListener('pointerup', endTopResize);
    bxTopPanBtn.addEventListener('pointercancel', endTopResize);
  }

  function applyColorToSelectedGroups(sid, hex) {
    const list = state.annots[sid];
    if (!list || state.selectedIndices.length === 0) return;
    pushUndo(sid);
    const gids = new Set();
    state.selectedIndices.forEach((idx) => {
      const o = list[idx];
      if (!o) return;
      o.color = hex;
      if (o.groupId) gids.add(o.groupId);
    });
    if (gids.size > 0) {
      list.forEach((o) => {
        if (o && !o.hidden && o.groupId && gids.has(o.groupId)) {
          o.color = hex;
        }
      });
    }
    redrawSurface(sid);
  }

  document.querySelectorAll('.bx-color').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetColor = btn.dataset.bxcolor;
      const isBoardBtn = Boolean(btn.dataset.bxboard);
      state.boardColor = targetColor;
      document.querySelectorAll('.bx-color').forEach((b) => {
        const match = isBoardBtn
          ? Boolean(b.dataset.bxboard)
          : (!b.dataset.bxboard && b.dataset.bxcolor === targetColor);
        b.classList.toggle('active', match);
      });
      applyColorToSelectedGroups('board', state.boardColor);
    });
  });

  const applyBoardCustomColor = (col) => {
    state.boardColor = col;
    document.querySelectorAll('.bx-color').forEach((b) => b.classList.remove('active'));
    const b1 = document.getElementById('bx-custom-color');
    const b2 = document.getElementById('bx-top-custom-color');
    if (b1 && b1.value !== col) b1.value = col;
    if (b2 && b2.value !== col) b2.value = col;
    applyColorToSelectedGroups('board', state.boardColor);
  };
  const bxCustomColorEl = document.getElementById('bx-custom-color');
  if (bxCustomColorEl) bxCustomColorEl.addEventListener('input', (e) => applyBoardCustomColor(e.target.value));
  const bxTopCustomColorEl = document.getElementById('bx-top-custom-color');
  if (bxTopCustomColorEl) bxTopCustomColorEl.addEventListener('input', (e) => applyBoardCustomColor(e.target.value));

  function syncDashedButtons() {
    const on = Boolean(state.dashed);
    document.getElementById('bx-btn-dashed')?.classList.toggle('active', on);
    document.getElementById('bx-top-dashed-btn')?.classList.toggle('active', on);
    document.getElementById('rb-net-dut')?.classList.toggle('active', on);
    document.querySelectorAll('[data-qaction="toggle_dashed"]').forEach((el) => el.classList.toggle('active', on));
  }

  document.getElementById('bx-btn-dashed').addEventListener('click', () => {
    const sid = activeSid(), list = state.annots[sid] || [];
    if (state.selectedIndices.length > 0) {
      pushUndo(sid);
      const allDashed = state.selectedIndices.every((idx) => list[idx] && list[idx].dashed);
      const nextDashed = !allDashed;
      state.selectedIndices.forEach((idx) => { if (list[idx]) list[idx].dashed = nextDashed; });
      syncWaveInterferenceDash(list, state.selectedIndices.map((idx) => list[idx]));
      redrawSurface(sid);
      notify(nextDashed ? '−− Đã chuyển hình đang chọn sang Nét đứt' : '─ Đã chuyển hình đang chọn sang Nét liền');
      return;
    }
    state.dashed = !state.dashed;
    syncDashedButtons();
  });

  const bxTopDashedBtn = document.getElementById('bx-top-dashed-btn');
  if (bxTopDashedBtn) {
    bxTopDashedBtn.addEventListener('click', () => {
      document.getElementById('bx-btn-dashed')?.click();
    });
  }
  syncDashedButtons();

  document.getElementById('bx-btn-grid').addEventListener('click', (e) => {
    state.showBoardGrid = !state.showBoardGrid;
    e.currentTarget.classList.toggle('active', state.showBoardGrid);
    if (surfaces.board) {
      drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
    }
    syncBoardThemeChrome();
  });

  document.getElementById('bx-btn-clear').addEventListener('click', () => {
    if (!state.annots.board || !state.annots.board.length) return;
    pushUndo('board');
    state.annots.board = [];
    state.selectedIndices = [];
    redrawSurface('board');
    notify('🗑 Đã lau sạch Bảng xanh (Bấm ↩ Hoàn tác hoặc Ctrl+Z để lấy lại).');
  });

  document.getElementById('bx-btn-undo').addEventListener('click', performUndo);
  document.getElementById('bx-btn-redo').addEventListener('click', performRedo);

  document.getElementById('bx-btn-paste-pdf').addEventListener('click', () => {
    if (!surfaces.board || !surfaces[state.currentPage]) {
      notify('⚠️ Hãy mở một tài liệu PDF trước khi dán bảng.');
      return;
    }
    const w = surfaces.board.cssWidth, h = surfaces.board.cssHeight;
    const temp = document.createElement('canvas');
    temp.width = bxGridCanvas.width;
    temp.height = bxGridCanvas.height;
    const tctx = temp.getContext('2d');
    tctx.drawImage(bxGridCanvas, 0, 0);
    tctx.drawImage(bxInkCanvas, 0, 0);
    const dataUrl = temp.toDataURL('image/png');

    openBangXanh(false);
    const pno = state.currentPage, psurf = surfaces[pno];
    ensureStacks(pno);
    pushUndo(pno);
    const targetW = Math.min(psurf.cssWidth * 0.55, 420);
    const targetH = targetW * (h / w);
    state.annots[pno].push({
      type: 'anh',
      x: (psurf.cssWidth - targetW) * 0.5,
      y: (psurf.cssHeight - targetH) * 0.5,
      w: targetW,
      h: targetH,
      dataUrl
    });
    state.selectedIndices = [state.annots[pno].length - 1];
    setTool('chon');
    setTimeout(() => redrawSurface(pno), 80);
    notify('📸 Đã dán ảnh Bảng xanh vào trang PDF và tự động chọn để kéo thả, co dãn.');
  });

  function smartFloodFillAtPoint(sid, pt) {
    const list = state.annots[sid] || [];
    const surf = surfaces[sid];
    if (!surf || !list.length) {
      notify('🪣 Chưa có hình vẽ khép kín để tô màu.');
      return false;
    }

    const BOUNDARY_TYPES = new Set(['duong', 'mui_ten', 'hcn', 'elip', 'tam_giac', 'but', 'shape3d', 'he_truc_oxy_nan']);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const boundaries = [];
    for (const o of list) {
      if (!o || o.hidden || !BOUNDARY_TYPES.has(o.type)) continue;
      if (o.type === 'to_trong_suot' || o.isSmartFill) continue;
      if (o.type === 'but' && Array.isArray(o.points)) {
        if (o.points.length <= 1) continue;
        if (o.points.length === 2 && Math.hypot(o.points[1].x - o.points[0].x, o.points[1].y - o.points[0].y) < 4) continue;
      }
      const b = NKInkEngine.getObjectBBox(o);
      if (!b) continue;
      if (b.x0 < minX) minX = b.x0;
      if (b.y0 < minY) minY = b.y0;
      if (b.x1 > maxX) maxX = b.x1;
      if (b.y1 > maxY) maxY = b.y1;
      boundaries.push(o);
    }

    if (!boundaries.length || !isFinite(minX)) {
      notify('🪣 Chưa có đường biên khép kín tại vị trí chạm.');
      return false;
    }

    const pad = 24;
    let rx0 = minX - pad, ry0 = minY - pad;
    let rx1 = maxX + pad, ry1 = maxY + pad;
    if (pt.x < rx0 || pt.x > rx1 || pt.y < ry0 || pt.y > ry1) {
      notify('⚠️ Vùng này chưa khép kín hoàn toàn!');
      return false;
    }
    if (rx1 - rx0 > 1500) {
      rx0 = Math.max(rx0, pt.x - 750);
      rx1 = Math.min(rx1, pt.x + 750);
    }
    if (ry1 - ry0 > 1500) {
      ry0 = Math.max(ry0, pt.y - 750);
      ry1 = Math.min(ry1, pt.y + 750);
    }
    const rw = Math.max(10, rx1 - rx0);
    const rh = Math.max(10, ry1 - ry0);
    const localBoundaries = boundaries.filter((o) => {
      const b = NKInkEngine.getObjectBBox(o);
      return b && b.x1 >= rx0 && b.x0 <= rx1 && b.y1 >= ry0 && b.y0 <= ry1;
    });

    // Render mặt nạ ở độ phân giải cao (tối đa 2.5x supersampling) để mép tô mượt trên cả PDF lẫn Bảng Xanh
    const maxDim = 2000;
    const scale = Math.min(2.5, maxDim / Math.max(rw, rh));
    const bw = Math.max(4, Math.ceil(rw * scale));
    const bh = Math.max(4, Math.ceil(rh * scale));

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = bw;
    maskCanvas.height = bh;
    const mctx = maskCanvas.getContext('2d', { willReadFrequently: true });
    mctx.save();
    mctx.scale(scale, scale);
    mctx.translate(-rx0, -ry0);
    for (const o of localBoundaries) {
      const clone = {
        ...o,
        color: '#FFFFFF',
        width: Math.max(1.2 / scale, (o.width || 2.4) * 0.62),
        dashed: false,
        edgeStyles: null,
        solidForMask: true,
        hatch: null,
        fillColor: null
      };
      NKInkEngine.drawObject(mctx, clone, false, false);
    }
    mctx.restore();

    const imgData = mctx.getImageData(0, 0, bw, bh);
    const data = imgData.data;
    const isWall = (idx) => data[idx * 4 + 3] >= 64;

    let sx = Math.round((pt.x - rx0) * scale);
    let sy = Math.round((pt.y - ry0) * scale);
    sx = Math.max(0, Math.min(bw - 1, sx));
    sy = Math.max(0, Math.min(bh - 1, sy));

    if (isWall(sy * bw + sx)) {
      let found = false;
      const maxRad = Math.max(6, Math.ceil(10 * scale));
      for (let rad = 1; rad <= maxRad && !found; rad++) {
        for (let dy = -rad; dy <= rad && !found; dy++) {
          for (let dx = -rad; dx <= rad && !found; dx++) {
            const nx = sx + dx, ny = sy + dy;
            if (nx > 0 && nx < bw - 1 && ny > 0 && ny < bh - 1 && !isWall(ny * bw + nx)) {
              sx = nx; sy = ny; found = true;
            }
          }
        }
      }
      if (!found) {
        notify('⚠️ Vui lòng chạm vào vùng trống bên trong ô cần tô.');
        return false;
      }
    }

    // Scanline Flood Fill
    const visited = new Uint8Array(bw * bh);
    const stack = [sx, sy];
    visited[sy * bw + sx] = 1;
    let fMinX = sx, fMaxX = sx, fMinY = sy, fMaxY = sy;
    let leaked = false;
    let count = 0;

    while (stack.length > 0) {
      const cy = stack.pop();
      const cx = stack.pop();
      if (cx === 0 || cx === bw - 1 || cy === 0 || cy === bh - 1) {
        leaked = true;
        break;
      }
      if (cx < fMinX) fMinX = cx;
      if (cx > fMaxX) fMaxX = cx;
      if (cy < fMinY) fMinY = cy;
      if (cy > fMaxY) fMaxY = cy;
      count++;

      const nbs = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1]
      ];
      for (let i = 0; i < 4; i++) {
        const nx = nbs[i][0], ny = nbs[i][1];
        if (nx < 0 || nx >= bw || ny < 0 || ny >= bh) {
          leaked = true;
          break;
        }
        const nIdx = ny * bw + nx;
        if (!visited[nIdx] && !isWall(nIdx)) {
          visited[nIdx] = 1;
          stack.push(nx, ny);
        }
      }
      if (leaked) break;
    }

    if (leaked || count < 3) {
      notify('⚠️ Vùng này chưa khép kín hoàn toàn, hãy đóng kín các cạnh trước khi tô!');
      return false;
    }

    // Cắt gọn vùng vừa tô (nở 1px sát mép biên để lấp kín khe hở dưới nét vẽ thật)
    const bx0 = Math.max(0, fMinX - 1);
    const by0 = Math.max(0, fMinY - 1);
    const bx1 = Math.min(bw - 1, fMaxX + 1);
    const by1 = Math.min(bh - 1, fMaxY + 1);
    const outW = bx1 - bx0 + 1;
    const outH = by1 - by0 + 1;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const octx = outCanvas.getContext('2d');
    const outImg = octx.createImageData(outW, outH);
    const od = outImg.data;

    for (let y = by0; y <= by1; y++) {
      for (let x = bx0; x <= bx1; x++) {
        const srcIdx = y * bw + x;
        const isCore = visited[srcIdx] === 1;
        let isFringe = false;
        if (!isCore) {
          if (
            (x > 0 && visited[srcIdx - 1]) ||
            (x < bw - 1 && visited[srcIdx + 1]) ||
            (y > 0 && visited[srcIdx - bw]) ||
            (y < bh - 1 && visited[srcIdx + bw])
          ) {
            isFringe = true;
          }
        }
        if (isCore || isFringe) {
          const oi = ((y - by0) * outW + (x - bx0)) * 4;
          od[oi] = 255;
          od[oi + 1] = 255;
          od[oi + 2] = 255;
          od[oi + 3] = isCore ? 255 : 200;
        }
      }
    }
    octx.putImageData(outImg, 0, 0);

    const fillCol = activeColor() || '#ffd60a';
    const op = Math.max(0.22, Math.min(0.85, state.hatchOpacity || 0.35));

    // Tô màu nền bán trong suốt đúng vào vùng mask (hỗ trợ mọi định dạng màu CSS)
    octx.save();
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = fillCol;
    octx.globalAlpha = op;
    octx.fillRect(0, 0, outW, outH);
    octx.restore();

    // Áp thêm họa tiết gạch chéo / caro / chấm bi lên trên (source-atop giữ nguyên nền màu + thêm nét sọc)
    if (state.hatchMode && state.hatchMode !== 'solid') {
      octx.save();
      octx.globalCompositeOperation = 'source-atop';
      octx.strokeStyle = fillCol;
      octx.fillStyle = fillCol;
      octx.globalAlpha = Math.min(0.95, op + 0.35);
      octx.lineWidth = 1.5;
      const step = 11;
      if (state.hatchMode === 'diagonal' || state.hatchMode === 'grid' || state.hatchMode === 'cross') {
        for (let k = -outH; k < outW + outH; k += step) {
          octx.beginPath();
          octx.moveTo(k, 0);
          octx.lineTo(k - outH, outH);
          octx.stroke();
        }
      }
      if (state.hatchMode === 'back_diagonal' || state.hatchMode === 'grid' || state.hatchMode === 'cross') {
        for (let k = -outH; k < outW + outH; k += step) {
          octx.beginPath();
          octx.moveTo(k, outH);
          octx.lineTo(k - outH, 0);
          octx.stroke();
        }
      } else if (state.hatchMode === 'horizontal') {
        for (let yy = 5; yy < outH; yy += step) {
          octx.beginPath();
          octx.moveTo(0, yy);
          octx.lineTo(outW, yy);
          octx.stroke();
        }
      } else if (state.hatchMode === 'vertical') {
        for (let xx = 5; xx < outW; xx += step) {
          octx.beginPath();
          octx.moveTo(xx, 0);
          octx.lineTo(xx, outH);
          octx.stroke();
        }
      } else if (state.hatchMode === 'dots') {
        for (let yy = 5; yy < outH; yy += 9) {
          for (let xx = 5; xx < outW; xx += 9) {
            octx.beginPath();
            octx.arc(xx, yy, 1.8, 0, Math.PI * 2);
            octx.fill();
          }
        }
      }
      octx.restore();
    }

    const dataUrl = outCanvas.toDataURL('image/png');
    if (typeof NKInkEngine.cacheCanvasBitmap === 'function') {
      NKInkEngine.cacheCanvasBitmap(dataUrl, outCanvas);
    }
    const fillObj = {
      type: 'anh',
      isSmartFill: true,
      x: rx0 + bx0 / scale,
      y: ry0 + by0 / scale,
      w: outW / scale,
      h: outH / scale,
      dataUrl,
      color: fillCol
    };
    ensureGeomId(fillObj);
    pushUndo(sid);
    // Đặt vùng tô xuống lớp dưới cùng (trên xoa_vung) để không che mất nét mực
    const insertIdx = list.findIndex((o) => o && o.type !== 'xoa_vung' && !o.isSmartFill);
    if (insertIdx === -1) list.push(fillObj);
    else list.splice(insertIdx, 0, fillObj);

    redrawSurface(sid);
    notify('🪣 Đã tô màu thông minh vùng khép kín!');
    return true;
  }

  const geomSubjectTabsEl = document.getElementById('GeomSubjectTabs');
  const geomChapterSel = document.getElementById('geom-chapter-select');
  const geomLessonSel = document.getElementById('geom-lesson-select');
  const geomToolSearch = document.getElementById('geom-tool-search');
  const geomHubGrid = document.getElementById('GeomHubGrid');
  let geomHubCat = 'ly10';
  let geomHubChapter = 'all';
  let geomHubLesson = 'all';

  function populateGeomChapterSelect() {
    if (!geomChapterSel) return;
    geomChapterSel.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'all';
    optAll.textContent = '📚 Tất cả chương';
    geomChapterSel.appendChild(optAll);

    if (typeof NKMeasurementRegistry !== 'undefined' && NKMeasurementRegistry.getChapters) {
      const subjLabels = { ly10: 'VL10', ly11: 'VL11', ly12: 'VL12', toan: 'Toán' };
      const keys = geomHubCat === 'all' ? ['ly10', 'ly11', 'ly12', 'toan'] : [geomHubCat];
      keys.forEach((sk) => {
        const chs = NKMeasurementRegistry.getChapters(sk);
        chs.forEach((ch) => {
          const opt = document.createElement('option');
          opt.value = ch.id;
          opt.textContent = geomHubCat === 'all' ? `[${subjLabels[sk] || sk}] ${ch.label}` : ch.label;
          opt.dataset.subject = sk;
          geomChapterSel.appendChild(opt);
        });
      });
    }
    const validVals = Array.from(geomChapterSel.options).map((o) => o.value);
    if (!validVals.includes(geomHubChapter)) geomHubChapter = 'all';
    geomChapterSel.value = geomHubChapter;
  }

  function populateGeomLessonSelect() {
    if (!geomLessonSel) return;
    let lessons = [];
    if (geomHubChapter !== 'all' && typeof NKMeasurementRegistry !== 'undefined' && NKMeasurementRegistry.getLessons) {
      const selOpt = geomChapterSel ? geomChapterSel.selectedOptions[0] : null;
      const subj = (selOpt && selOpt.dataset && selOpt.dataset.subject) || (geomHubCat !== 'all' ? geomHubCat : 'ly10');
      lessons = NKMeasurementRegistry.getLessons(subj, geomHubChapter);
    }
    if (!lessons.length) {
      geomHubLesson = 'all';
      geomLessonSel.innerHTML = '';
      geomLessonSel.classList.add('hidden');
      return;
    }
    geomLessonSel.classList.remove('hidden');
    geomLessonSel.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'all';
    optAll.textContent = '📖 Tất cả bài';
    geomLessonSel.appendChild(optAll);
    lessons.forEach((ls) => {
      const opt = document.createElement('option');
      opt.value = ls.id;
      opt.textContent = ls.label;
      geomLessonSel.appendChild(opt);
    });
    const validVals = Array.from(geomLessonSel.options).map((o) => o.value);
    if (!validVals.includes(geomHubLesson)) geomHubLesson = 'all';
    geomLessonSel.value = geomHubLesson;
  }

  if (geomChapterSel) {
    geomChapterSel.addEventListener('change', () => {
      geomHubChapter = geomChapterSel.value || 'all';
      geomHubLesson = 'all';
      renderGeomHub();
    });
  }
  if (geomLessonSel) {
    geomLessonSel.addEventListener('change', () => {
      geomHubLesson = geomLessonSel.value || 'all';
      renderGeomHub();
    });
  }

  function renderGeomHub() {
    if (!geomHubGrid) return;
    if (geomHubCat === 'all') geomHubCat = 'ly10';
    const cat = getDungThemCatalog();
    const cats = [
      { key: 'toan', label: '📐 Toán' },
      { key: 'ly10', label: '⚡ Vật lí 10' },
      { key: 'ly11', label: '🌊 Vật lí 11' },
      { key: 'ly12', label: '🔥 Vật lí 12' },
      ...(typeof NKMeasurementRegistry !== 'undefined' ? [
        { key: 'favs', label: '⭐ Yêu thích' },
        { key: 'recent', label: '🕘 Gần đây' }
      ] : [])
    ];
    if (geomSubjectTabsEl) {
      geomSubjectTabsEl.innerHTML = '';
      cats.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'gsub-tab' + (geomHubCat === c.key ? ' active' : '');
        b.textContent = c.label;
        b.addEventListener('click', () => {
          geomHubCat = c.key;
          geomHubChapter = 'all';
          geomHubLesson = 'all';
          renderGeomHub();
        });
        geomSubjectTabsEl.appendChild(b);
      });
      const bCircuitTab = document.createElement('button');
      bCircuitTab.type = 'button';
      bCircuitTab.className = 'gsub-tab';
      bCircuitTab.style.cssText = 'background:#0369A1;color:#FFFFFF;border-color:#38BDF8;';
      bCircuitTab.textContent = '🔌 Mạch điện';
      bCircuitTab.addEventListener('click', () => {
        geomToolbar.classList.add('hidden');
        if (typeof window.openCircuitMiniToolbar === 'function') window.openCircuitMiniToolbar(true);
      });
      geomSubjectTabsEl.appendChild(bCircuitTab);
    }

    populateGeomChapterSelect();
    populateGeomLessonSelect();

    const q = (geomToolSearch && geomToolSearch.value ? geomToolSearch.value : '').trim();
    const isFavTab = geomHubCat === 'favs';
    const isRecentTab = geomHubCat === 'recent';
    let pool = getNumberedCatalogItems(cat, (isFavTab || isRecentTab) ? 'all' : geomHubCat);

    // Include all Measurement entries when filtering by specific chapter, searching, or viewing Favorites/Recent (keeps main list compact per Q1!)
    const showAllMeasInPool = geomHubChapter !== 'all' || q.length > 0 || isFavTab || isRecentTab;
    if (typeof NKMeasurementRegistry !== 'undefined') {
      const measEnabled = typeof NKMeasurementLab !== 'undefined' && NKMeasurementLab.isEnabled();
      const kinEnabled = typeof NKKinematicsLab !== 'undefined' && NKKinematicsLab.isEnabled();
      const owEnabled = typeof NKOscWaveLab !== 'undefined' && NKOscWaveLab.isEnabled();
      const vl12Enabled = typeof NKVL12Lab !== 'undefined' && NKVL12Lab.isEnabled();
      const isEntryEnabled = (e) => {
        if (e.shapeId && e.shapeId.startsWith('vl10_kin_')) return kinEnabled;
        if (e.shapeId && (e.shapeId.startsWith('vl11_osc_') || e.shapeId.startsWith('vl11_wav_'))) return owEnabled;
        if (e.shapeId && (e.shapeId.startsWith('vl12_thm_') || e.shapeId.startsWith('vl12_gas_') || e.shapeId.startsWith('vl12_mag_') || e.shapeId.startsWith('vl12_nuc_'))) return vl12Enabled;
        return measEnabled;
      };
      if (showAllMeasInPool) {
        const subjForExtra = (geomHubCat === 'all' || isFavTab || isRecentTab) ? 'all' : geomHubCat;
        const extra = NKMeasurementRegistry.getEntriesForSubject(subjForExtra)
          .filter((e) => isEntryEnabled(e) && !pool.some((p) => p.id === e.id))
          .map((e, k) => ({
            id: e.id,
            label: e.shortLabel || e.title,
            action: () => insertPresetShape(e.shapeId, e.title),
            groupLabel: (geomHubChapter !== 'all' && e.chapterId && e.chapterId !== geomHubChapter) ? '📎 Dụng cụ đo liên chương (Chương I)' : e.groupLabel,
            primaryChapterId: e.chapterId || null,
            tabKey: e.subject || 'ly10',
            tabNum: pool.length + k + 1,
            tabCode: `${e.code || (pool.length + k + 1)}`
          }));
        pool = pool.concat(extra);
      } else if (geomHubCat === 'ly10') {
        // Tab Vật lí 10 (Tất cả chương): chỉ hiển thị gọn đúng 3 thẻ Chương I → II → III (không lặp dụng cụ đo hay Ném ở ngoài)
        const ch1Count = measEnabled ? NKMeasurementRegistry.entries.filter((e) => e.chapterId === 'vl10_ch1').length : 0;
        const ch2Count = kinEnabled ? (NKMeasurementRegistry.entries.filter((e) => e.chapterId === 'vl10_ch2' && e.shapeId && e.shapeId.startsWith('vl10_kin_')).length + 1) : 0;
        const ch3Items = pool.filter((it) => {
          const meta = NKMeasurementRegistry.getMetaForTool ? NKMeasurementRegistry.getMetaForTool(it.id) : null;
          return meta && Array.isArray(meta.chapterIds) && meta.chapterIds.includes('vl10_ch3') && !meta.chapterId;
        });
        const orderedPool = [];
        if (ch1Count > 0) {
          orderedPool.push({
            id: 'meas_open_ch1_all',
            label: `📚 Chương I: Mở đầu (${ch1Count} công cụ)`,
            action: () => {
              geomHubChapter = 'vl10_ch1';
              geomHubLesson = 'all';
              renderGeomHub();
            },
            tabKey: 'ly10'
          });
        }
        if (ch2Count > 0) {
          orderedPool.push({
            id: 'kin_open_ch2_all',
            label: `🚗 Chương II: Động học (${ch2Count} khung)`,
            action: () => {
              geomHubChapter = 'vl10_ch2';
              geomHubLesson = 'all';
              renderGeomHub();
            },
            tabKey: 'ly10'
          });
        }
        if (ch3Items.length > 0) {
          orderedPool.push({
            id: 'dyn_open_ch3_all',
            label: `⚡ Chương III: Động lực học (${ch3Items.length} khung)`,
            action: () => {
              geomHubChapter = 'vl10_ch3';
              geomHubLesson = 'all';
              renderGeomHub();
            },
            tabKey: 'ly10'
          });
        }
        const ch4Count = measEnabled ? NKMeasurementRegistry.entries.filter((e) => e.chapterId === 'vl10_ch4').length : 0;
        if (ch4Count > 0) {
          orderedPool.push({
            id: 'eng_open_ch4_all',
            label: `🔋 Chương IV: Năng lượng, Công, Công suất (${ch4Count} khung)`,
            action: () => {
              geomHubChapter = 'vl10_ch4';
              geomHubLesson = 'all';
              renderGeomHub();
            },
            tabKey: 'ly10'
          });
        }
        const ch5Count = measEnabled ? NKMeasurementRegistry.entries.filter((e) => e.chapterId === 'vl10_ch5').length : 0;
        if (ch5Count > 0) {
          orderedPool.push({
            id: 'mom_open_ch5_all',
            label: `🎯 Chương V: Động lượng (${ch5Count} khung)`,
            action: () => {
              geomHubChapter = 'vl10_ch5';
              geomHubLesson = 'all';
              renderGeomHub();
            },
            tabKey: 'ly10'
          });
        }
        pool = orderedPool.map((it, idx) => ({ ...it, tabNum: idx + 1, tabCode: `10.${idx + 1}` }));
      } else if (geomHubCat === 'ly11') {
        // Tab Vật lí 11 (Tất cả chương): gom gọn thành đúng 2 thẻ Chương I (Dao động) & Chương II (Sóng)
        const countByChap = (chapId) => pool.filter((it) => {
          const meta = NKMeasurementRegistry.getMetaForTool ? NKMeasurementRegistry.getMetaForTool(it.id) : null;
          return meta && (meta.chapterId === chapId || (Array.isArray(meta.chapterIds) && meta.chapterIds.includes(chapId)));
        }).length;
        const ch1Count = countByChap('vl11_ch1');
        const ch2Count = countByChap('vl11_ch2');
        const orderedPool = [];
        if (ch1Count > 0) {
          orderedPool.push({
            id: 'vl11_open_ch1_all',
            label: `⭕ Chương I: Dao động (${ch1Count} khung)`,
            action: () => {
              geomHubChapter = 'vl11_ch1';
              geomHubLesson = 'all';
              renderGeomHub();
            },
            tabKey: 'ly11'
          });
        }
        if (ch2Count > 0) {
          orderedPool.push({
            id: 'vl11_open_ch2_all',
            label: `🌊 Chương II: Sóng (${ch2Count} khung)`,
            action: () => {
              geomHubChapter = 'vl11_ch2';
              geomHubLesson = 'all';
              renderGeomHub();
            },
            tabKey: 'ly11'
          });
        }
        pool = orderedPool.map((it, idx) => ({ ...it, tabNum: idx + 1, tabCode: `11.${idx + 1}` }));
      }
      if (isFavTab) {
        const favIds = NKMeasurementRegistry.getFavorites();
        pool = favIds.map((id) => pool.find((x) => x.id === id)).filter(Boolean);
      } else if (isRecentTab) {
        const recIds = NKMeasurementRegistry.getRecent();
        pool = recIds.map((id) => pool.find((x) => x.id === id)).filter(Boolean);
      }
    }

    const filtered = (typeof NKMeasurementRegistry !== 'undefined' && NKMeasurementRegistry.matchesFilters)
      ? pool.filter((it) => NKMeasurementRegistry.matchesFilters(it, {
          chapterId: geomHubChapter,
          lessonId: geomHubLesson,
          query: q
        }))
      : (q ? pool.filter((it) => `${it.tabNum} ${it.tabCode} ${it.label || ''}`.toLowerCase().includes(q.toLowerCase())) : pool);

    // Prioritize items whose primary chapter matches the selected chapter over cross-referenced tools from other chapters
    if (geomHubChapter !== 'all' && filtered.length > 1) {
      const rankOf = (it) => {
        if (it.primaryChapterId === geomHubChapter) return 0;
        if (!it.primaryChapterId) return 1;
        return 2;
      };
      filtered.sort((a, b) => rankOf(a) - rankOf(b));
    }

    geomHubGrid.innerHTML = '';
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'geom-hub-empty';
      empty.textContent = 'Không tìm thấy dụng cụ / khung dựng hình phù hợp.';
      geomHubGrid.appendChild(empty);
      return;
    }

    const showGroupHeaders = geomHubChapter === 'vl10_ch1' || geomHubChapter === 'vl10_ch2' || geomHubChapter === 'vl10_ch3' || geomHubChapter === 'vl11_ch1' || geomHubChapter === 'vl11_ch2' || (typeof geomHubChapter === 'string' && geomHubChapter.startsWith('vl12_ch'));
    if (showGroupHeaders && typeof NKMeasurementRegistry !== 'undefined' && NKMeasurementRegistry.getMetaForTool) {
      filtered.sort((a, b) => {
        const ma = NKMeasurementRegistry.getMetaForTool(a.id) || {};
        const mb = NKMeasurementRegistry.getMetaForTool(b.id) || {};
        const ra = (ma.chapterId === geomHubChapter || (!ma.chapterId && Array.isArray(ma.chapterIds) && ma.chapterIds[0] === geomHubChapter)) ? 0 : 1;
        const rb = (mb.chapterId === geomHubChapter || (!mb.chapterId && Array.isArray(mb.chapterIds) && mb.chapterIds[0] === geomHubChapter)) ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return (ma.order || 999) - (mb.order || 999);
      });
    }
    if (geomHubCat === 'toan' && typeof NKMathGeomExtra !== 'undefined') {
      if (!window._nkExpandedMathGroups) window._nkExpandedMathGroups = new Set(['diem']);
      const expSet = window._nkExpandedMathGroups;
      const groups = NKMathGeomExtra.MATH_GROUPS;
      let runningIdx = 0;
      groups.forEach((grp) => {
        const gItems = filtered.filter((it) => it.mathGroup === grp.id);
        if (!gItems.length) return;
        const isOpen = Boolean(q) || expSet.has(grp.id);
        const hdr = document.createElement('button');
        hdr.type = 'button';
        hdr.className = 'math-group-acc-hdr' + (isOpen ? ' open' : '');
        hdr.innerHTML = `<span>${grp.label} <small style="opacity:0.75">(${gItems.length})</small></span><span>${isOpen ? '▾' : '▸'}</span>`;
        hdr.addEventListener('click', () => {
          if (expSet.has(grp.id)) expSet.delete(grp.id);
          else expSet.add(grp.id);
          renderGeomHub();
        });
        geomHubGrid.appendChild(hdr);
        if (!isOpen) return;
        gItems.forEach((it) => {
          runningIdx += 1;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'gsub-btn has-idx';
          setNumberedToolBtnContent(b, String(runningIdx), it.label);
          b.title = it.label;
          b.addEventListener('click', () => {
            if (typeof NKMeasurementRegistry !== 'undefined' && it.id) NKMeasurementRegistry.recordRecent(it.id);
            it.action();
            geomToolbar?.classList.add('hidden');
          });
          geomHubGrid.appendChild(b);
        });
      });
      return;
    }

    let lastGroup = null;
    filtered.forEach((it, visIdx) => {
      if (showGroupHeaders) {
        const meta = (typeof NKMeasurementRegistry !== 'undefined' && NKMeasurementRegistry.getMetaForTool)
          ? NKMeasurementRegistry.getMetaForTool(it.id)
          : null;
        const isCrossRef = geomHubChapter !== 'all' && meta && meta.chapterId && meta.chapterId !== geomHubChapter;
        const gLbl = isCrossRef ? '📎 Dụng cụ đo liên chương (Chương I)' : ((meta && meta.groupLabel) || it.groupLabel || null);
        if (gLbl && gLbl !== lastGroup) {
          lastGroup = gLbl;
          const gh = document.createElement('div');
          gh.className = 'geom-hub-group-hdr';
          gh.textContent = gLbl;
          geomHubGrid.appendChild(gh);
        }
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gsub-btn has-idx';
      const isChapterShortcut = it.id === 'meas_open_ch1_all' || it.id === 'kin_open_ch2_all' || it.id === 'dyn_open_ch3_all' || it.id === 'vl11_open_ch1_all' || it.id === 'vl11_open_ch2_all';
      const badgeText = (isFavTab || isRecentTab) ? it.tabCode : String(geomHubChapter !== 'all' ? (visIdx + 1) : it.tabNum);
      setNumberedToolBtnContent(b, badgeText, it.label);
      if (typeof NKMeasurementRegistry !== 'undefined' && it.id && !isChapterShortcut) {
        const star = document.createElement('span');
        const fav = NKMeasurementRegistry.isFavorite(it.id);
        star.textContent = fav ? '★' : '☆';
        star.title = fav ? 'Bỏ khỏi Yêu thích' : 'Thêm vào Yêu thích';
        star.style.cssText = `margin-left:auto;padding:0 3px;font-size:13px;color:${fav ? '#F59E0B' : '#94A3B8'};flex:none;`;
        star.addEventListener('click', (ev) => {
          ev.stopPropagation();
          NKMeasurementRegistry.toggleFavorite(it.id);
          renderGeomHub();
        });
        b.appendChild(star);
      }
      b.title = `[${it.tabCode}] ${it.label}`;
      b.addEventListener('click', () => {
        if (typeof NKMeasurementRegistry !== 'undefined' && it.id && !isChapterShortcut) {
          NKMeasurementRegistry.recordRecent(it.id);
        }
        it.action();
      });
      geomHubGrid.appendChild(b);
    });
  }
  if (geomToolSearch) geomToolSearch.addEventListener('input', renderGeomHub);
  renderGeomHub();

  window.nkGetActiveSurfaceBg = function () {
    if (state.mode === 'board') {
      const map = { green: '#0B6251', black: '#000000', white: '#FFFFFF', cream: '#FDF6E3' };
      return map[state.boardTheme] || '#0B6251';
    }
    const pdfMap = { white: '#FFFFFF', cream: '#FDF6E3', blue: '#EBF5FF', board: '#0B6251', night: '#1E293B' };
    return pdfMap[state.pdfTheme] || '#FFFFFF';
  };

  window.openCircuitMiniToolbar = function (show = true) {
    const bar = document.getElementById('CircuitMiniToolbar');
    if (!bar) return;
    if (!show) {
      bar.classList.add('hidden');
      return;
    }
    if (geomToolbar) geomToolbar.classList.add('hidden');
    const grid = document.getElementById('CircuitMiniGrid');
    const closeBtn = document.getElementById('circuit-mini-close');
    const dragHdr = document.getElementById('circuit-mini-drag') || bar;
    if (closeBtn && !closeBtn.dataset.bound) {
      closeBtn.dataset.bound = '1';
      closeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        bar.classList.add('hidden');
      });
    }
    if (grid && grid.children.length === 0) {
      const quickItems = [
        { label: '➖ Dây nối', bg: '#0F766E', fn: () => { setTool('duong'); notify('➖ Kéo để vẽ dây nối mạch điện'); } },
        { label: '🔘 Chọn/Kéo', bg: '#334155', fn: () => setTool('chon') },
        { label: '↻ Xoay 90°', bg: '#6D28D9', fn: () => {
          const sid = activeSid(), list = state.annots[sid] || [];
          const targets = state.selectedIndices.map((i) => list[i]).filter((o) => o && !o.hidden);
          if (!targets.length) { notify('Hãy chọn linh kiện cần xoay!'); return; }
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          targets.forEach((o) => {
            const b = NKInkEngine.getObjectBBox(o);
            minX = Math.min(minX, b.x0); minY = Math.min(minY, b.y0);
            maxX = Math.max(maxX, b.x1); maxY = Math.max(maxY, b.y1);
          });
          const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5;
          pushUndo(sid);
          targets.forEach((o) => NKInkEngine.rotateObject(o, Math.PI * 0.5, cx, cy));
          redrawSurface(sid);
        } },
        { label: '↩ Hoàn tác', bg: '#475569', fn: performUndo }
      ];
      quickItems.forEach((q) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'circuit-mini-btn';
        b.style.cssText = `background:${q.bg};color:#FFFFFF;border-color:rgba(255,255,255,0.28);font-weight:700;`;
        b.textContent = q.label;
        b.addEventListener('click', q.fn);
        grid.appendChild(b);
      });
      const parts = [
        { id: 'md_dien_tro', label: '▬ Điện trở (R)' },
        { id: 'md_bien_tro', label: '🎚️ Biến trở (con chạy)' },
        { id: 'md_bien_tro_cheo', label: '↗️ Biến trở (mũi tên)' },
        { id: 'md_nguon_1_chieu', label: '🔋 Nguồn 1 chiều' },
        { id: 'md_bo_nguon', label: '🔋🔋 Bộ nguồn' },
        { id: 'md_nguon_ac', label: '∿ Nguồn AC' },
        { id: 'md_binh_dien_phan', label: '🧪 Bình điện phân' },
        { id: 'md_ampe_ke', label: 'Ⓐ Ampe kế' },
        { id: 'md_von_ke', label: 'Ⓥ Vôn kế' },
        { id: 'md_dien_ke', label: 'Ⓖ Điện kế' },
        { id: 'md_khoa_k_mo', label: '⏻ Khóa K (Mở)' },
        { id: 'md_khoa_k_dong', label: '⏻ Khóa K (Đóng)' },
        { id: 'md_bong_den', label: '💡 Bóng đèn' },
        { id: 'md_tu_dien', label: '⫤ Tụ điện (C)' },
        { id: 'md_cuon_cam', label: '➰ Cuộn cảm (L)' },
        { id: 'md_cau_chi', label: '⛭ Cầu chì' },
        { id: 'md_nut_mach', label: '● Nút mạch' }
      ];
      parts.forEach((p, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'circuit-mini-btn';
        const wrap = document.createElement('span');
        const numSpan = document.createElement('span');
        numSpan.className = 'cm-idx';
        numSpan.textContent = `${idx + 1}. `;
        wrap.appendChild(numSpan);
        wrap.appendChild(document.createTextNode(p.label));
        b.appendChild(wrap);
        b.title = `[M${idx + 1}] ${p.label}`;
        b.addEventListener('click', () => insertPresetShape(p.id, p.label));
        grid.appendChild(b);
      });
      if (typeof makeDraggable === 'function') makeDraggable(bar, dragHdr);
    }
    bar.classList.remove('hidden');
  };

  function toggleGeometryToolbar() {
    geomToolbar.classList.toggle('hidden');
    if (!geomToolbar.classList.contains('hidden')) {
      renderGeomHub();
      if (typeof clampGeomHubToViewport === 'function') clampGeomHubToViewport();
      setTool('chinh_hinh_dong');
      notify('📐 Đã mở Khung dựng hình các môn.');
    }
  }
  document.getElementById('top-btn-dung-hinh').addEventListener('click', toggleGeometryToolbar);
  document.getElementById('rb-dung-hinh').addEventListener('click', toggleGeometryToolbar);
  document.getElementById('vbar-dung-hinh').addEventListener('click', toggleGeometryToolbar);
  document.getElementById('bx-btn-dung-hinh').addEventListener('click', toggleGeometryToolbar);
  document.getElementById('geom-close-btn').addEventListener('click', () => geomToolbar.classList.add('hidden'));

  function openShape3DPicker(anchorBtn) {
    let pop = document.getElementById('BxShape3DPickerPop');
    if (pop) {
      const wasHidden = pop.classList.contains('hidden');
      pop.classList.toggle('hidden', !wasHidden);
      if (!wasHidden) return;
    } else {
      pop = document.createElement('div');
      pop.id = 'BxShape3DPickerPop';
      pop.className = 'bx-mini-picker';
      pop.style.left = '64px';
      pop.style.width = '248px';
      pop.innerHTML = `
        <div class="bx-mini-picker-hd">
          <span>🧊 Chọn khối Hình Không Gian 3D</span>
          <button type="button" id="bx-3d-pop-close">✕</button>
        </div>
        <div class="bx-mini-picker-grid" id="bx-3d-pop-grid"></div>
      `;
      const wrap = document.getElementById('BangXanhCanvasWrap') || document.body;
      wrap.appendChild(pop);
      ['pointerdown', 'mousedown', 'touchstart'].forEach((ev) => pop.addEventListener(ev, (e) => e.stopPropagation()));
      pop.querySelector('#bx-3d-pop-close')?.addEventListener('click', () => pop.classList.add('hidden'));
      const grid = pop.querySelector('#bx-3d-pop-grid');
      const items = [
        { k: 'chop_tu_giac', lbl: '🔺 Chóp tứ giác S.ABCD' },
        { k: 'chop_tg', lbl: '△ Chóp tam giác S.ABC' },
        { k: 'lap_phuong', lbl: '🧊 Lập phương / Hộp' },
        { k: 'lang_tru_tg', lbl: '◫ Lăng trụ tam giác' },
        { k: 'hinh_non', lbl: '🎉 Hình nón (có SO)' },
        { k: 'hinh_tru', lbl: '🛢️ Hình trụ (có OO\')' },
        { k: 'mat_cau', lbl: '🌐 Mặt cầu (xích đạo)' }
      ];
      items.forEach((it) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bx-mini-opt';
        b.textContent = it.lbl;
        b.addEventListener('click', () => {
          state.activeKind3D = it.k;
          setTool('shape3d');
          pop.classList.add('hidden');
          notify(`🧊 Kéo trên bảng để vẽ ${it.lbl} (tự động nét đứt khuất)!`);
        });
        grid.appendChild(b);
      });
    }
    pop.classList.remove('hidden');
  }

  // === THANH MINI DỌC TÙY CHỌN CÔNG CỤ HAY DÙNG TRÊN BẢNG XANH ===
  (function initBxQuickMiniDock() {
    const dock = document.getElementById('BxQuickMiniDock');
    const listEl = document.getElementById('BxQuickMiniList');
    const collapseBtn = document.getElementById('bx-mini-collapse');
    const cfgBtn = document.getElementById('bx-mini-cfg');
    const picker = document.getElementById('BxQuickMiniPicker');
    const pickerGrid = document.getElementById('BxQuickMiniPickerGrid');
    const pickerClose = document.getElementById('bx-mini-picker-close');
    const resetBtn = document.getElementById('bx-mini-reset');
    if (!dock || !listEl || !picker || !pickerGrid) return;

    const STORAGE_KEY = 'nkpdf_bx_mini_dock_v1';
    const COLLAPSE_KEY = 'nkpdf_bx_mini_dock_collapsed_v1';
    const DEFAULT_IDS = ['dung_mui_ten', 'duong', 'dung_doan', 'dung_diem', 'hinh_3d', 'but', 'chon', 'chon_nhieu', 'toggle_dashed'];
    const CATALOG = [
      { id: 'dung_mui_ten', ico: '↗', lbl: 'Lực', name: '↗ Lực / Vectơ động', kind: 'tool' },
      { id: 'duong', ico: '╱', lbl: 'Đường', name: '╱ Đường thẳng', kind: 'tool' },
      { id: 'dung_doan', ico: '•—•', lbl: 'Đoạn', name: '•—• Đoạn nối 2 điểm', kind: 'tool' },
      { id: 'dung_diem', ico: '•', lbl: 'Điểm', name: '• Điểm động', kind: 'tool' },
      { id: 'dung_da_giac', ico: '▱', lbl: 'Đa giác', name: '▱ Đa giác động', kind: 'tool' },
      { id: 'hcn', ico: '▭', lbl: 'HCN', name: '▭ Hình chữ nhật', kind: 'tool' },
      { id: 'elip', ico: '⭕', lbl: 'Tròn', name: '⭕ Hình tròn (kéo cạnh thành Elip)', kind: 'tool' },
      { id: 'tam_giac', ico: '△', lbl: 'Tam giác', name: '△ Tam giác', kind: 'tool' },
      { id: 'hinh_binh_hanh', ico: '▱', lbl: 'HBH', name: '▱ Vẽ nhanh Hình bình hành', kind: 'tool' },
      { id: 'hinh_3d', ico: '🧊', lbl: 'Khối 3D', name: '🧊 Hình Không Gian 3D (tự động nét khuất)', kind: 'action' },
      { id: 'but', ico: '✏️', lbl: 'Bút', name: '✏️ Bút viết phấn', kind: 'tool' },
      { id: 'chon', ico: '👆', lbl: 'Chọn', name: '👆 Chọn / Sửa', kind: 'tool' },
      { id: 'chon_nhieu', ico: '☑', lbl: 'Ch.nhiều', name: '☑ Bật/tắt Chọn nhiều đối tượng', kind: 'action' },
      { id: 'chinh_hinh_dong', ico: '✥', lbl: 'Kéo đỉnh', name: '✥ Kéo đỉnh hình động', kind: 'tool' },
      { id: 'tay_net', ico: '🧹', lbl: 'Tẩy', name: '🧹 Tẩy nét', kind: 'tool' },
      { id: 'to_trong_suot', ico: '🪣', lbl: 'Tô màu', name: '🪣 Tô màu thông minh (chạm ô kín)', kind: 'tool' },
      { id: 'toggle_dashed', ico: '┈', lbl: 'Nét đứt', name: '┈ Bật/tắt nét đứt', kind: 'action' },
      { id: 'toggle_diem_dung', ico: '👁', lbl: 'Điểm dựng', name: '👁 Hiện/ẩn điểm dựng', kind: 'action' },
      { id: 'toggle_nhan', ico: '🏷', lbl: 'Nhãn', name: '🏷 Hiện/ẩn nhãn A, B, C...', kind: 'action' },
      // --- Toàn bộ công cụ DỰNG HÌNH ĐỘNG ---
      { id: 'duong_qua_2_diem', ico: '⟷', lbl: 'Đ.thẳng 2Đ', name: '⟷ Đường thẳng đi qua 2 điểm (kéo dài 2 đầu)', kind: 'geom' },
      { id: 'trung_truc', ico: '⊥', lbl: 'Tr.trực', name: '⊥ Dựng Đường trung trực', kind: 'geom' },
      { id: 'song_song', ico: '∥', lbl: 'Song song', name: '∥ Dựng Đường thẳng song song', kind: 'geom' },
      { id: 'vuong_goc', ico: '⊥', lbl: 'Vuông góc', name: '⊥ Dựng Đường thẳng vuông góc', kind: 'geom' },
      { id: 'chan_vuong_goc', ico: '📐', lbl: 'Chân vg', name: '📐 Dựng Chân đường cao / góc vuông', kind: 'geom' },
      { id: 'tron_noi_tiep', ico: '⭕', lbl: 'Nội tiếp', name: '⭕ Đường tròn nội tiếp tam giác', kind: 'geom' },
      { id: 'tron_ngoai_tiep', ico: '⭕', lbl: 'Ngoại tiếp', name: '⭕ Đường tròn ngoại tiếp tam giác', kind: 'geom' },
      { id: 'tiep_tuyen', ico: '📐', lbl: 'Tiếp tuyến', name: '📐 Tiếp tuyến đường tròn', kind: 'geom' }
    ];
    const CATALOG_MAP = Object.fromEntries(CATALOG.map((item) => [item.id, item]));

    let selectedIds = [...DEFAULT_IDS];
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(saved) && saved.length > 0) {
        const valid = saved.filter((id) => CATALOG_MAP[id]);
        if (valid.length > 0) selectedIds = valid;
      }
      if (!localStorage.getItem('nkpdf_bx_mini_migrated_multi_v1')) {
        if (!selectedIds.includes('chon_nhieu')) {
          const chonIdx = selectedIds.indexOf('chon');
          if (chonIdx >= 0) selectedIds.splice(chonIdx + 1, 0, 'chon_nhieu');
          else selectedIds.push('chon_nhieu');
          localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedIds));
        }
        localStorage.setItem('nkpdf_bx_mini_migrated_multi_v1', '1');
      }
    } catch (_) {}

    const saveSelected = () => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedIds)); } catch (_) {}
    };

    const updateDockColumns = () => {
      if (dock.classList.contains('collapsed')) {
        dock.classList.remove('two-col');
        return;
      }
      const wrapH = (dock.parentElement && dock.parentElement.clientHeight) ? dock.parentElement.clientHeight : window.innerHeight;
      const neededH = selectedIds.length * 40 + 68;
      dock.classList.toggle('two-col', selectedIds.length > 1 && neededH > wrapH - 20);
    };
    window._updateBxMiniDockCols = updateDockColumns;

    const setCollapsed = (flag) => {
      dock.classList.toggle('collapsed', flag);
      collapseBtn.textContent = flag ? '›' : '‹';
      if (flag) picker.classList.add('hidden');
      try { localStorage.setItem(COLLAPSE_KEY, flag ? '1' : '0'); } catch (_) {}
      updateDockColumns();
    };

    const renderDock = () => {
      listEl.innerHTML = '';
      selectedIds.forEach((id) => {
        const item = CATALOG_MAP[id];
        if (!item) return;
        const btn = document.createElement('button');
        btn.className = 'bx-mini-btn';
        btn.title = item.name;
        if (item.kind === 'tool') {
          btn.dataset.qtool = item.id;
          if (state.tool === item.id) btn.classList.add('active');
        } else if (item.kind === 'geom') {
          btn.dataset.qgeom = item.id;
          if (state.tool === 'geom_construct' && geomConstructState && geomConstructState.mode === item.id) btn.classList.add('active');
        } else {
          btn.dataset.qaction = item.id;
          if (item.id === 'toggle_dashed' && state.dashed) btn.classList.add('active');
          if (item.id === 'toggle_diem_dung' && state.showPointDots) btn.classList.add('active');
          if (item.id === 'toggle_nhan' && state.showLabels) btn.classList.add('active');
          if (item.id === 'chon_nhieu' && state.multiSelect) btn.classList.add('active');
        }
        btn.innerHTML = `<span class="bx-m-ico">${item.ico}</span><span class="bx-m-lbl">${item.lbl}</span>`;
        btn.addEventListener('click', () => {
          if (item.kind === 'tool') {
            setTool(item.id);
          } else if (item.kind === 'geom') {
            startGeomConstruction(item.id);
            listEl.querySelectorAll('[data-qgeom]').forEach((b) => b.classList.toggle('active', b === btn));
          } else if (item.id === 'toggle_dashed') {
            document.getElementById('bx-btn-dashed')?.click();
          } else if (item.id === 'toggle_diem_dung') {
            state.showPointDots = !state.showPointDots;
            btn.classList.toggle('active', Boolean(state.showPointDots));
            redrawSurface(activeSid());
            notify(state.showPointDots ? '👁 Đã HIỆN điểm dựng' : '👁 Đã ẨN điểm dựng');
          } else if (item.id === 'toggle_nhan') {
            state.showLabels = !state.showLabels;
            btn.classList.toggle('active', Boolean(state.showLabels));
            redrawSurface(activeSid());
            notify(state.showLabels ? '🏷 Đã HIỆN nhãn' : '🏷 Đã ẨN nhãn');
          } else if (item.id === 'chon_nhieu') {
            toggleMultiSelect();
          } else if (item.id === 'hinh_3d') {
            openShape3DPicker(btn);
          } else if (item.id === 'undo') {
            document.getElementById('sb-undo')?.click() || document.getElementById('rb-undo')?.click();
          }
        });
        listEl.appendChild(btn);
      });
      updateDockColumns();
    };

    const renderPicker = () => {
      pickerGrid.innerHTML = '';
      CATALOG.forEach((item) => {
        const opt = document.createElement('button');
        opt.className = 'bx-mini-opt' + (selectedIds.includes(item.id) ? ' selected' : '');
        opt.textContent = item.name;
        opt.addEventListener('click', () => {
          if (selectedIds.includes(item.id)) {
            if (selectedIds.length <= 1) return;
            selectedIds = selectedIds.filter((x) => x !== item.id);
          } else {
            selectedIds = [...selectedIds, item.id];
          }
          saveSelected();
          renderDock();
          renderPicker();
        });
        pickerGrid.appendChild(opt);
      });
    };

    // Chặn sự kiện chạm lan xuống canvas bảng xanh
    [dock, picker].forEach((el) => {
      ['pointerdown', 'mousedown', 'touchstart'].forEach((ev) => {
        el.addEventListener(ev, (e) => e.stopPropagation());
      });
    });

    collapseBtn?.addEventListener('click', () => setCollapsed(!dock.classList.contains('collapsed')));
    cfgBtn?.addEventListener('click', () => {
      renderPicker();
      picker.classList.toggle('hidden');
    });
    pickerClose?.addEventListener('click', () => picker.classList.add('hidden'));
    resetBtn?.addEventListener('click', () => {
      selectedIds = [...DEFAULT_IDS];
      saveSelected();
      renderDock();
      renderPicker();
    });

    renderDock();
    try {
      if (localStorage.getItem(COLLAPSE_KEY) === '1') setCollapsed(true);
    } catch (_) {}
  })();

  document.querySelectorAll('[data-gtool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTool(btn.dataset.gtool);
      document.querySelectorAll('[data-gtool]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  function getViewportCenterWorld(sid) {
    const surf = surfaces[sid];
    if (!surf) return { x: 400, y: 300 };
    if (sid === 'board') {
      const cam = state.boardCam || { panX: 0, panY: 0, zoom: 1.0 };
      return {
        x: (surf.cssWidth * 0.5 - cam.panX) / cam.zoom,
        y: (surf.cssHeight * 0.45 - cam.panY) / cam.zoom
      };
    }
    return { x: surf.cssWidth * 0.5, y: surf.cssHeight * 0.45 };
  }

  let geomIdCounter = 1;
  function ensureGeomId(obj) {
    if (!obj) return null;
    if (!obj.id) obj.id = 'g_' + Date.now().toString(36) + '_' + (geomIdCounter++);
    return obj.id;
  }

  function findPointRef(list, x, y, tol = 22) {
    let best = null, bestD = tol;
    for (const obj of list) {
      if (!obj || obj.hidden) continue;
      if (obj.type === 'diem') {
        const d = Math.hypot(x - obj.x, y - obj.y);
        if (d < bestD) { bestD = d; best = { kind: 'diem', id: ensureGeomId(obj), x: obj.x, y: obj.y }; }
      }
    }
    if (best) return best;
    for (const obj of list) {
      if (!obj || obj.hidden) continue;
      if (obj.type === 'elip' && obj.isCircle) {
        const cx = obj.x + obj.w * 0.5, cy = obj.y + obj.h * 0.5;
        const d = Math.hypot(x - cx, y - cy);
        if (d < bestD) { bestD = d; best = { kind: 'elipCenter', id: ensureGeomId(obj), x: cx, y: cy }; }
      }
      if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.points)) {
        for (let i = 0; i < obj.points.length; i++) {
          const p = obj.points[i];
          const d = Math.hypot(x - p.x, y - p.y);
          if (d < bestD) { bestD = d; best = { kind: 'poly', id: ensureGeomId(obj), vIdx: i, x: p.x, y: p.y }; }
        }
      }
      if (obj.type === 'shape3d' && typeof NKInkEngine.computeShape3DGeometry === 'function') {
        const g3 = NKInkEngine.computeShape3DGeometry(obj);
        for (const v of g3.vertices) {
          const d = Math.hypot(x - v.x, y - v.y);
          if (d < bestD) { bestD = d; best = { kind: 'shape3dPt', id: ensureGeomId(obj), role: v.role, x: v.x, y: v.y }; }
        }
      }
    }
    return best;
  }

  function resolvePointRef(list, ref) {
    if (!ref || !ref.id) return null;
    for (const obj of list) {
      if (!obj || obj.id !== ref.id) continue;
      if (ref.kind === 'diem' && obj.type === 'diem') return { x: obj.x, y: obj.y };
      if (ref.kind === 'elipCenter' && obj.type === 'elip') {
        return { x: obj.x + obj.w * 0.5, y: obj.y + obj.h * 0.5 };
      }
      if (ref.kind === 'poly' && Array.isArray(obj.points) && obj.points[ref.vIdx]) {
        return { x: obj.points[ref.vIdx].x, y: obj.points[ref.vIdx].y };
      }
      if (ref.kind === 'line_end' && (obj.type === 'duong' || obj.type === 'mui_ten')) {
        return ref.role === 'p1' ? { x: obj.x1, y: obj.y1 } : { x: obj.x2, y: obj.y2 };
      }
    }
    return null;
  }

  function projectPointOntoPolyline(pts, px, py, closed = false) {
    if (!Array.isArray(pts) || pts.length < 2) return null;
    const count = closed ? pts.length : pts.length - 1;
    let best = null, bestD = Infinity;
    for (let i = 0; i < count; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
      const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0;
      const x = a.x + t * dx, y = a.y + t * dy;
      const d = Math.hypot(px - x, py - y);
      if (d < bestD) { bestD = d; best = { x, y, segIdx: i, t, dist: d }; }
    }
    return best;
  }

  function projectPointOntoObject(obj, px, py) {
    if (!obj || obj.hidden) return null;
    if (obj.type === 'duong' || obj.type === 'mui_ten') {
      const dx = obj.x2 - obj.x1, dy = obj.y2 - obj.y1, l2 = dx * dx + dy * dy;
      const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - obj.x1) * dx + (py - obj.y1) * dy) / l2)) : 0;
      const x = obj.x1 + t * dx, y = obj.y1 + t * dy;
      return { x, y, t, dist: Math.hypot(px - x, py - y) };
    }
    if (obj.type === 'elip') {
      const cx = obj.x + obj.w * 0.5, cy = obj.y + obj.h * 0.5;
      const rx = Math.max(4, Math.abs(obj.w) * 0.5), ry = Math.max(4, Math.abs(obj.h) * 0.5);
      let theta = Math.atan2((py - cy) / ry, (px - cx) / rx);
      if (obj.isTrigCircle) {
        const snapDegs = [0, 30, 45, 60, 90, 120, 150, 180, -30, -45, -60, -90, -120, -150, -180];
        const deg = (-theta * 180) / Math.PI;
        for (const sd of snapDegs) {
          if (Math.abs(deg - sd) <= 3.5) {
            theta = (-sd * Math.PI) / 180;
            break;
          }
        }
      }
      const x = cx + rx * Math.cos(theta), y = cy + ry * Math.sin(theta);
      return { x, y, theta, dist: Math.hypot(px - x, py - y) };
    }
    if (obj.type === 'hcn') {
      const pts = [
        { x: obj.x, y: obj.y }, { x: obj.x + obj.w, y: obj.y },
        { x: obj.x + obj.w, y: obj.y + obj.h }, { x: obj.x, y: obj.y + obj.h }
      ];
      const r = projectPointOntoPolyline(pts, px, py, true);
      return r ? { x: r.x, y: r.y, edgeIdx: r.segIdx, t: r.t, dist: r.dist } : null;
    }
    if (obj.type === 'tam_giac' || obj.type === 'to_trong_suot') {
      return projectPointOntoPolyline(obj.points, px, py, true);
    }
    if (obj.type === 'but' && Array.isArray(obj.points) && obj.points.length >= 2) {
      return projectPointOntoPolyline(obj.points, px, py, false);
    }
    return null;
  }

  function evalGliderPoint(parentObj, ref) {
    if (!parentObj || !ref) return null;
    if (parentObj.type === 'duong' || parentObj.type === 'mui_ten') {
      const t = typeof ref.t === 'number' ? Math.max(0, Math.min(1, ref.t)) : 0.5;
      return { x: parentObj.x1 + t * (parentObj.x2 - parentObj.x1), y: parentObj.y1 + t * (parentObj.y2 - parentObj.y1) };
    }
    if (parentObj.type === 'elip') {
      const cx = parentObj.x + parentObj.w * 0.5, cy = parentObj.y + parentObj.h * 0.5;
      const rx = Math.max(4, Math.abs(parentObj.w) * 0.5), ry = Math.max(4, Math.abs(parentObj.h) * 0.5);
      const th = typeof ref.theta === 'number' ? ref.theta : 0;
      return { x: cx + rx * Math.cos(th), y: cy + ry * Math.sin(th) };
    }
    if (parentObj.type === 'hcn') {
      const pts = [
        { x: parentObj.x, y: parentObj.y }, { x: parentObj.x + parentObj.w, y: parentObj.y },
        { x: parentObj.x + parentObj.w, y: parentObj.y + parentObj.h }, { x: parentObj.x, y: parentObj.y + parentObj.h }
      ];
      const idx = Math.max(0, Math.min(3, ref.edgeIdx || 0));
      const a = pts[idx], b = pts[(idx + 1) % 4];
      const t = typeof ref.t === 'number' ? Math.max(0, Math.min(1, ref.t)) : 0.5;
      return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
    }
    if ((parentObj.type === 'tam_giac' || parentObj.type === 'to_trong_suot' || parentObj.type === 'but') && Array.isArray(parentObj.points) && parentObj.points.length >= 2) {
      const closed = parentObj.type !== 'but';
      const maxSeg = closed ? parentObj.points.length : parentObj.points.length - 1;
      const idx = Math.max(0, Math.min(maxSeg - 1, ref.segIdx || 0));
      const a = parentObj.points[idx], b = parentObj.points[(idx + 1) % parentObj.points.length];
      const t = typeof ref.t === 'number' ? Math.max(0, Math.min(1, ref.t)) : 0.5;
      return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
    }
    return null;
  }

  function updateConstrainedLineEndpoint(list, obj, role, pos) {
    if (obj && ((obj.type === 'diem' && obj.decompTipRef) || (obj.type === 'mui_ten' && obj.decompVecRef && role === 'p2'))) {
      const dr = obj.decompTipRef || obj.decompVecRef;
      const mainVec = list.find((o) => o && !o.hidden && o.id === dr.mainVecId);
      const selfTip = obj.type === 'diem' ? obj : list.find((o) => o && !o.hidden && o.id === dr.selfTipId);
      const otherTip = list.find((o) => o && !o.hidden && o.id === dr.otherTipId);
      const p0 = resolvePointRef(list, dr.p0Ref);
      const pMainTip = resolvePointRef(list, dr.mainTipRef);
      if (mainVec && selfTip && otherTip && p0 && pMainTip) {
        selfTip.x = pos.x;
        selfTip.y = pos.y;
        if (selfTip.decompTipRef) {
          selfTip.decompTipRef.theta = Math.atan2(pos.y - p0.y, pos.x - p0.x);
        }
        otherTip.x = p0.x + (pMainTip.x - pos.x);
        otherTip.y = p0.y + (pMainTip.y - pos.y);
        if (otherTip.decompTipRef) {
          otherTip.decompTipRef.theta = Math.atan2(otherTip.y - p0.y, otherTip.x - p0.x);
        }
        if (mainVec.decompGroup) {
          mainVec.decompGroup.lastOx = p0.x;
          mainVec.decompGroup.lastOy = p0.y;
          mainVec.decompGroup.lastFx = pMainTip.x - p0.x;
          mainVec.decompGroup.lastFy = pMainTip.y - p0.y;
        }
        return true;
      }
    }
    if (!obj || obj.type !== 'duong' || (role !== 'p1' && role !== 'p2')) return false;
    if (obj.lineThroughRef) {
      const lt = obj.lineThroughRef;
      const p1 = resolvePointRef(list, lt.p1Ref);
      const p2 = resolvePointRef(list, lt.p2Ref);
      if (!p1 || !p2) return false;
      const dx = p2.x - p1.x, dy = p2.y - p1.y, segLen = Math.hypot(dx, dy);
      if (segLen < 1e-4) return false;
      const ux = dx / segLen, uy = dy / segLen;
      const curExt1 = typeof lt.ext1 === 'number' ? lt.ext1 : 90;
      const curExt2 = typeof lt.ext2 === 'number' ? lt.ext2 : 90;
      if (role === 'p1') {
        if (!lt.isRay) {
          const nextExt1 = -((pos.x - p1.x) * ux + (pos.y - p1.y) * uy);
          if (segLen + nextExt1 + curExt2 >= 16) lt.ext1 = nextExt1;
        } else {
          lt.ext1 = 0;
        }
      } else {
        const nextExt2 = (pos.x - p2.x) * ux + (pos.y - p2.y) * uy;
        if (segLen + curExt1 + nextExt2 >= 16) lt.ext2 = nextExt2;
      }
      const e1 = typeof lt.ext1 === 'number' ? lt.ext1 : 90;
      const e2 = typeof lt.ext2 === 'number' ? lt.ext2 : 90;
      obj.x1 = p1.x - ux * e1; obj.y1 = p1.y - uy * e1;
      obj.x2 = p2.x + ux * e2; obj.y2 = p2.y + uy * e2;
      return true;
    }
    let ref = null, ax = 0, ay = 0, vx = 1, vy = 0, defHalf = 110;
    if (obj.perpBisectorRef) {
      const pb = obj.perpBisectorRef;
      let a = null, b = null;
      if (pb.kind === 'seg') {
        const baseObj = list.find((o) => o && o.id === pb.objId);
        const seg = baseObj ? getObjectStraightSegment(baseObj, pb.segIdx) : null;
        if (seg) { a = seg.p1; b = seg.p2; }
      } else if (pb.kind === 'pts') {
        a = resolvePointRef(list, pb.p1Ref);
        b = resolvePointRef(list, pb.p2Ref);
      }
      if (!a || !b) return false;
      ax = (a.x + b.x) * 0.5; ay = (a.y + b.y) * 0.5;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.max(1e-4, Math.hypot(dx, dy));
      vx = -dy / len; vy = dx / len;
      defHalf = Math.max(90, len * 0.7);
      ref = pb;
    } else if (obj.lineConstraintRef) {
      const lc = obj.lineConstraintRef;
      const baseObj = list.find((o) => o && o.id === lc.baseObjId);
      const seg = baseObj ? getObjectStraightSegment(baseObj, lc.baseSegIdx) : null;
      const passPt = resolvePointRef(list, lc.ptRef);
      if (!seg || !passPt) return false;
      ax = passPt.x; ay = passPt.y;
      const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y, len = Math.max(1e-4, Math.hypot(dx, dy));
      const ux = dx / len, uy = dy / len;
      vx = lc.mode === 'parallel' ? ux : -uy;
      vy = lc.mode === 'parallel' ? uy : ux;
      defHalf = Math.max(110, len * 0.65);
      ref = lc;
    } else if (obj.tangentLineRef) {
      const tl = obj.tangentLineRef;
      const cir = list.find((o) => o && o.id === tl.circleId);
      const tPt = resolvePointRef(list, tl.ptRef);
      if (!cir || !tPt) return false;
      const cx = cir.x + cir.w * 0.5, cy = cir.y + cir.h * 0.5, r = Math.abs(cir.w * 0.5);
      const dx = tPt.x - cx, dy = tPt.y - cy, d = Math.hypot(dx, dy);
      if (d < 1e-4) return false;
      ax = tPt.x; ay = tPt.y;
      vx = -dy / d; vy = dx / d;
      defHalf = Math.max(110, r * 1.4);
      ref = tl;
    } else if (obj.bisectorRef) {
      const br = obj.bisectorRef;
      let ip = null, u1 = null, u2 = null;
      if (br.kind === 'poly') {
        const pObj = list.find((o) => o && o.id === br.objId);
        if (pObj && Array.isArray(pObj.points) && pObj.points.length >= 3) {
          const n = pObj.points.length, vi = br.vIdx % n;
          const V = pObj.points[vi], P1 = pObj.points[(vi - 1 + n) % n], P2 = pObj.points[(vi + 1) % n];
          const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
          if (d1 > 1e-4 && d2 > 1e-4) {
            ip = V;
            u1 = { x: (P1.x - V.x) / d1, y: (P1.y - V.y) / d1 };
            u2 = { x: (P2.x - V.x) / d2, y: (P2.y - V.y) / d2 };
          }
        }
      } else if (br.kind === 'pts') {
        const P1 = resolvePointRef(list, br.p1Ref);
        const V = resolvePointRef(list, br.vRef);
        const P2 = resolvePointRef(list, br.p2Ref);
        if (P1 && V && P2) {
          const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
          if (d1 > 1e-4 && d2 > 1e-4) {
            ip = V;
            u1 = { x: (P1.x - V.x) / d1, y: (P1.y - V.y) / d1 };
            u2 = { x: (P2.x - V.x) / d2, y: (P2.y - V.y) / d2 };
          }
        }
      } else {
        const s1 = list.find((o) => o && !o.hidden && o.id === br.id1);
        const s2 = list.find((o) => o && !o.hidden && o.id === br.id2);
        if (s1 && s2) {
          ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
          if (ip) {
            const pickRay = (seg) => {
              const d1 = Math.hypot(seg.x1 - ip.x, seg.y1 - ip.y);
              const d2 = Math.hypot(seg.x2 - ip.x, seg.y2 - ip.y);
              const far = d2 >= d1 ? { x: seg.x2, y: seg.y2 } : { x: seg.x1, y: seg.y1 };
              const ln = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
              return { x: (far.x - ip.x) / ln, y: (far.y - ip.y) / ln };
            };
            u1 = pickRay(s1); u2 = pickRay(s2);
          }
        }
      }
      if (!ip || !u1 || !u2) return false;
      const bx = u1.x + u2.x, by = u1.y + u2.y, bl = Math.hypot(bx, by);
      if (bl < 1e-4) return false;
      const ux = bx / bl, uy = by / bl;
      if (role === 'p2') {
        const lenNew = Math.max(20, (pos.x - ip.x) * ux + (pos.y - ip.y) * uy);
        br.len = lenNew;
        obj.x1 = ip.x; obj.y1 = ip.y;
        obj.x2 = ip.x + ux * lenNew; obj.y2 = ip.y + uy * lenNew;
      } else {
        const lenCur = br.len || 130;
        obj.x1 = ip.x; obj.y1 = ip.y;
        obj.x2 = ip.x + ux * lenCur; obj.y2 = ip.y + uy * lenCur;
      }
      return true;
    }
    if (!ref) return false;
    const tNew = (pos.x - ax) * vx + (pos.y - ay) * vy;
    const cur1 = typeof ref.t1 === 'number' ? ref.t1 : -defHalf;
    const cur2 = typeof ref.t2 === 'number' ? ref.t2 : defHalf;
    if (role === 'p1') {
      if (Math.abs(cur2 - tNew) >= 16) ref.t1 = tNew;
    } else {
      if (Math.abs(tNew - cur1) >= 16) ref.t2 = tNew;
    }
    return true;
  }

  function computeLineIntersection(a1, a2, b1, b2) {
    if (!a1 || !a2 || !b1 || !b2) return null;
    const x1 = a1.x, y1 = a1.y, x2 = a2.x, y2 = a2.y;
    const x3 = b1.x, y3 = b1.y, x4 = b2.x, y4 = b2.y;
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 1e-6) return null;
    const px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / denom;
    const py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / denom;
    return { x: px, y: py };
  }

  function computeAngleArcPoints(V, u1, u2, r = 22) {
    const dot = u1.x * u2.x + u1.y * u2.y;
    if (Math.abs(dot) <= 0.0262) {
      const s = Math.min(15, Math.max(10, r * 0.62));
      return [
        { x: V.x + u1.x * s, y: V.y + u1.y * s },
        { x: V.x + (u1.x + u2.x) * s, y: V.y + (u1.y + u2.y) * s },
        { x: V.x + u2.x * s, y: V.y + u2.y * s }
      ];
    }
    const th1 = Math.atan2(u1.y, u1.x);
    const th2 = Math.atan2(u2.y, u2.x);
    let dTh = ((th2 - th1 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    if (Math.abs(dTh) < 0.02) dTh = 0.02;
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const th = th1 + (i / 24) * dTh;
      pts.push({ x: V.x + r * Math.cos(th), y: V.y + r * Math.sin(th) });
    }
    return pts;
  }

  function findCornerRaysAtPoint(list, pt, tol) {
    for (const o of list) {
      if (!o || o.hidden) continue;
      if ((o.type === 'tam_giac' || o.type === 'to_trong_suot') && Array.isArray(o.points) && o.points.length >= 3) {
        for (let vi = 0; vi < o.points.length; vi++) {
          const V = o.points[vi];
          if (Math.hypot(V.x - pt.x, V.y - pt.y) <= tol) {
            const n = o.points.length;
            const P1 = o.points[(vi - 1 + n) % n], P2 = o.points[(vi + 1) % n];
            const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
            if (d1 > 1e-4 && d2 > 1e-4) {
              return {
                V,
                u1: { x: (P1.x - V.x) / d1, y: (P1.y - V.y) / d1 },
                u2: { x: (P2.x - V.x) / d2, y: (P2.y - V.y) / d2 },
                polyRef: { kind: 'poly', objId: ensureGeomId(o), vIdx: vi }
              };
            }
          }
        }
      }
    }
    const nearSegs = [];
    for (const o of list) {
      if (!o || o.hidden || (o.type !== 'duong' && o.type !== 'mui_ten')) continue;
      const d = NKInkEngine.distToSegment(pt.x, pt.y, o.x1, o.y1, o.x2, o.y2);
      if (d <= tol) nearSegs.push({ o, d });
    }
    nearSegs.sort((a, b) => a.d - b.d);
    if (nearSegs.length >= 2) {
      const s1 = nearSegs[0].o, s2 = nearSegs[1].o;
      const ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
      if (ip && Math.hypot(ip.x - pt.x, ip.y - pt.y) <= tol * 1.6) {
        const pickRay = (s) => {
          const d1 = Math.hypot(s.x1 - ip.x, s.y1 - ip.y);
          const d2 = Math.hypot(s.x2 - ip.x, s.y2 - ip.y);
          const far = d2 >= d1 ? { x: s.x2, y: s.y2 } : { x: s.x1, y: s.y1 };
          const len = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
          return { x: (far.x - ip.x) / len, y: (far.y - ip.y) / len };
        };
        return {
          V: ip,
          u1: pickRay(s1),
          u2: pickRay(s2),
          segsRef: { kind: 'segs', id1: ensureGeomId(s1), id2: ensureGeomId(s2) }
        };
      }
    }
    return null;
  }

  function syncWaveUniformSpacing(list, obj, newA) {
    if (!obj || !obj.waveGroupId || !obj.waveOrder) return;
    const axisObj = list.find((o) => o && o.waveGroupId === obj.waveGroupId && o.waveRole === 'axis');
    const cy = axisObj ? axisObj.y1 : (obj.waveParams ? obj.waveParams.cy : obj.y);
    const cx = axisObj ? (axisObj.x1 + axisObj.x2) * 0.5 : (obj.waveParams ? obj.waveParams.cx : obj.x);
    const dHalf = axisObj ? Math.abs(axisObj.x2 - axisObj.x1) * 0.5 : 140;
    const grp = list.filter((o) => o && !o.hidden && o.waveGroupId === obj.waveGroupId);
    const maxOrder = Math.max(
      obj.waveOrder,
      ...grp.filter((o) => o.waveRole === 'hyperbola').map((o) => o.waveOrder || 0.5)
    );
    const newUnit = Math.max(4, Math.min((dHalf - 6) / maxOrder, newA / obj.waveOrder));

    for (const twin of grp) {
      if (twin.waveRole === 'hyperbola' && twin.waveParams) {
        const aVal = twin.waveOrder * newUnit;
        twin.waveParams.cx = cx;
        twin.waveParams.cy = cy;
        twin.waveParams.a = aVal;
        twin.points = NKInkEngine.buildWaveHyperbolaPoints(cx, cy, twin.waveParams.sign, aVal, twin.waveParams.b, twin.waveParams.maxY);
      } else if (twin.waveRole === 'intersect_dot') {
        twin.y = cy;
        twin.x = twin.waveOrder === 0 ? cx : cx + (twin.waveSign || 0) * (twin.waveOrder * newUnit);
      }
    }
  }

  function syncWaveDragTwin(list, obj, pos, role) {
    if (!obj || !obj.waveGroupId) return;
    if (obj.waveRole === 'hyperbola' && obj.waveParams && (role === 'wave_top' || role === 'wave_bot')) {
      const wp = obj.waveParams;
      for (const twin of list) {
        if (!twin || twin === obj || twin.waveGroupId !== obj.waveGroupId) continue;
        if (twin.waveRole === 'hyperbola' && twin.waveOrder === obj.waveOrder && twin.waveParams) {
          twin.waveParams.b = wp.b;
          twin.waveParams.maxY = wp.maxY;
          twin.points = NKInkEngine.buildWaveHyperbolaPoints(twin.waveParams.cx, twin.waveParams.cy, twin.waveParams.sign, twin.waveParams.a, wp.b, wp.maxY);
        }
      }
      return;
    }
    const axisObj = list.find((o) => o && o.waveGroupId === obj.waveGroupId && o.waveRole === 'axis');
    const cx = axisObj ? (axisObj.x1 + axisObj.x2) * 0.5 : (obj.waveParams ? obj.waveParams.cx : obj.x);
    if ((obj.waveRole === 'hyperbola' && obj.waveParams) || (obj.waveRole === 'intersect_dot' && obj.waveOrder > 0)) {
      syncWaveUniformSpacing(list, obj, Math.abs(pos.x - cx));
    }
  }

  function syncWaveInterferenceDash(list, changedObjs) {
    if (!Array.isArray(list) || !Array.isArray(changedObjs)) return;
    const bisectors = changedObjs.filter((o) => o && o.waveGroupId && o.waveRole === 'bisector');
    for (const bis of bisectors) {
      const bisDashed = Boolean(bis.dashed);
      for (const h of list) {
        if (!h || h.waveGroupId !== bis.waveGroupId || h.waveRole !== 'hyperbola') continue;
        const isHalf = Math.round((h.waveOrder || 0) * 2) % 2 === 1;
        h.dashed = isHalf ? !bisDashed : bisDashed;
      }
    }
  }

  function syncMovedGliderPoints(movedObjs, list) {
    if (!Array.isArray(movedObjs) || !Array.isArray(list) || typeof projectPointOntoObject !== 'function') return;
    const movedIds = new Set(movedObjs.map((o) => o && o.id).filter(Boolean));
    for (const o of movedObjs) {
      if (!o || o.type !== 'diem' || !o.onObjRef || !o.onObjRef.id) continue;
      if (movedIds.has(o.onObjRef.id)) continue;
      const parentObj = list.find((p) => p && !p.hidden && p.id === o.onObjRef.id);
      if (!parentObj) continue;
      const proj = projectPointOntoObject(parentObj, o.x, o.y);
      if (proj && proj.dist <= 6) {
        o.onObjRef.t = proj.t;
        o.onObjRef.theta = proj.theta;
        o.onObjRef.segIdx = proj.segIdx;
        o.onObjRef.edgeIdx = proj.edgeIdx;
        o.x = proj.x;
        o.y = proj.y;
      } else {
        delete o.onObjRef;
      }
    }
  }

  function syncLinkedEndpoints(list) {
    if (!Array.isArray(list)) return;
    const waveGroups = new Map();
    for (const obj of list) {
      if (!obj || obj.hidden || !obj.waveGroupId || obj.waveDetached) continue;
      if (!waveGroups.has(obj.waveGroupId)) waveGroups.set(obj.waveGroupId, []);
      waveGroups.get(obj.waveGroupId).push(obj);
    }
    for (const [, grp] of waveGroups) {
      const axis = grp.find((o) => o.waveRole === 'axis');
      const bis = grp.find((o) => o.waveRole === 'bisector');
      if (axis && bis) {
        const cx = (axis.x1 + axis.x2) * 0.5;
        const cy = axis.y1;
        axis.y2 = cy;
        bis.x1 = cx;
        bis.x2 = cx;
        for (const o of grp) {
          if (o.waveRole === 'source') {
            o.y = cy;
            o.x = o.waveSign < 0 ? axis.x1 : axis.x2;
          } else if (o.waveRole === 'intersect_dot') {
            o.y = cy;
            if (o.waveOrder === 0) {
              o.x = cx;
            } else {
              const hyp = grp.find((h) => h.waveRole === 'hyperbola' && h.waveOrder === o.waveOrder && h.waveParams);
              if (hyp) o.x = cx + (o.waveSign || 0) * hyp.waveParams.a;
            }
          } else if (o.waveRole === 'hyperbola' && o.waveParams) {
            if (Math.abs(o.waveParams.cx - cx) > 0.1 || Math.abs(o.waveParams.cy - cy) > 0.1) {
              o.waveParams.cx = cx;
              o.waveParams.cy = cy;
              o.points = NKInkEngine.buildWaveHyperbolaPoints(cx, cy, o.waveParams.sign, o.waveParams.a, o.waveParams.b, o.waveParams.maxY);
            }
          }
        }
      }
    }
    for (let _gPass = 0; _gPass < 2; _gPass++) {
    for (const obj of list) {
      if (!obj || obj.type !== 'diem' || !obj.onObjRef || !obj.onObjRef.id || obj.waveDetached) continue;
      const parentObj = list.find((o) => o && o.id === obj.onObjRef.id);
      if (parentObj) {
        const gp = evalGliderPoint(parentObj, obj.onObjRef);
        if (gp) { obj.x = gp.x; obj.y = gp.y; }
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'diem' || !obj.shapeCenterRef) continue;
      const host = list.find((o) => o && o.id === obj.shapeCenterRef.hostId);
      if (!host) continue;
      if (host.type === 'hcn') {
        obj.x = host.x + host.w * 0.5;
        obj.y = host.y + host.h * 0.5;
      } else if (Array.isArray(host.points) && host.points.length >= 3) {
        let sx = 0, sy = 0;
        for (const p of host.points) { sx += p.x; sy += p.y; }
        obj.x = sx / host.points.length;
        obj.y = sy / host.points.length;
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'diem' || !obj.cosProjRef) continue;
      const cir = list.find((o) => o && o.id === obj.cosProjRef.circleId);
      const src = list.find((o) => o && o.id === obj.cosProjRef.ptId);
      if (cir && src) {
        obj.x = src.x;
        obj.y = cir.y + cir.h * 0.5;
      }
    }
    for (const obj of list) {
      if (!obj) continue;
      if (obj.type === 'diem' && obj.midSegRef) {
        const baseObj = list.find((o) => o && o.id === obj.midSegRef.objId);
        const seg = baseObj ? getObjectStraightSegment(baseObj, obj.midSegRef.segIdx) : null;
        if (seg) {
          obj.x = (seg.p1.x + seg.p2.x) * 0.5;
          obj.y = (seg.p1.y + seg.p2.y) * 0.5;
        }
      }
      if (obj.type === 'diem' && Array.isArray(obj.midRef) && obj.midRef.length === 2) {
        const p1 = resolvePointRef(list, obj.midRef[0]);
        const p2 = resolvePointRef(list, obj.midRef[1]);
        if (p1 && p2) {
          obj.x = (p1.x + p2.x) * 0.5;
          obj.y = (p1.y + p2.y) * 0.5;
        }
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'diem' || !obj.intersectRef) continue;
      const ir = obj.intersectRef;
      const o1 = list.find((o) => o && o.id === ir.id1);
      const o2 = list.find((o) => o && o.id === ir.id2);
      if (o1 && o2) {
        const cands = computeObjectIntersections(o1, ir.segIdx1, o2, ir.segIdx2);
        let ip = null;
        if (typeof ir.candIdx === 'number' && cands[ir.candIdx]) {
          ip = cands[ir.candIdx];
        } else if (cands.length > 0) {
          ip = pickClosestCandidate(cands, { x: obj.x, y: obj.y });
        }
        if (ip) { obj.x = ip.x; obj.y = ip.y; }
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'diem' || !obj.tangentPtRef) continue;
      const tr = obj.tangentPtRef;
      const cir = list.find((o) => o && o.id === tr.circleId);
      const extPt = resolvePointRef(list, tr.ptRef);
      if (cir && extPt) {
        const cx = cir.x + cir.w * 0.5, cy = cir.y + cir.h * 0.5, r = Math.abs(cir.w * 0.5);
        const dx = extPt.x - cx, dy = extPt.y - cy, d = Math.hypot(dx, dy);
        if (d > r + 0.5) {
          const ang = Math.atan2(dy, dx) + tr.side * Math.acos(r / d);
          obj.x = cx + r * Math.cos(ang);
          obj.y = cy + r * Math.sin(ang);
        }
      }
    }
    for (const obj of list) {
      if (obj && obj.type === 'diem' && obj.footPerpRef) {
        const fp = obj.footPerpRef;
        const baseObj = list.find((o) => o && o.id === fp.baseObjId);
        const seg = baseObj ? getObjectStraightSegment(baseObj, fp.baseSegIdx) : null;
        const extPt = resolvePointRef(list, fp.ptRef);
        if (seg && extPt) {
          const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y;
          const l2 = dx * dx + dy * dy;
          if (l2 > 1e-4) {
            const t = ((extPt.x - seg.p1.x) * dx + (extPt.y - seg.p1.y) * dy) / l2;
            obj.x = seg.p1.x + t * dx;
            obj.y = seg.p1.y + t * dy;
          }
        }
      }
    }
    for (const obj of list) {
      if (!obj) continue;
      if (obj.type === 'duong' && obj.lineThroughRef) {
        const lt = obj.lineThroughRef;
        const p1 = resolvePointRef(list, lt.p1Ref);
        const p2 = resolvePointRef(list, lt.p2Ref);
        if (p1 && p2) {
          const dx = p2.x - p1.x, dy = p2.y - p1.y, segLen = Math.hypot(dx, dy);
          if (segLen > 1e-4) {
            const ux = dx / segLen, uy = dy / segLen;
            const e1 = typeof lt.ext1 === 'number' ? lt.ext1 : 90;
            const e2 = typeof lt.ext2 === 'number' ? lt.ext2 : 90;
            obj.x1 = p1.x - ux * e1; obj.y1 = p1.y - uy * e1;
            obj.x2 = p2.x + ux * e2; obj.y2 = p2.y + uy * e2;
          }
        }
      }
      if (obj.type === 'duong' && obj.perpBisectorRef) {
        const pb = obj.perpBisectorRef;
        let a = null, b = null;
        if (pb.kind === 'seg') {
          const baseObj = list.find((o) => o && o.id === pb.objId);
          const seg = baseObj ? getObjectStraightSegment(baseObj, pb.segIdx) : null;
          if (seg) { a = seg.p1; b = seg.p2; }
        } else if (pb.kind === 'pts') {
          a = resolvePointRef(list, pb.p1Ref);
          b = resolvePointRef(list, pb.p2Ref);
        }
        if (a && b) {
          const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
          const dx = b.x - a.x, dy = b.y - a.y;
          const len = Math.max(1e-4, Math.hypot(dx, dy));
          const nx = -dy / len, ny = dx / len, half = Math.max(90, len * 0.7);
          const t1 = typeof pb.t1 === 'number' ? pb.t1 : -half;
          const t2 = typeof pb.t2 === 'number' ? pb.t2 : half;
          obj.x1 = mx + nx * t1; obj.y1 = my + ny * t1;
          obj.x2 = mx + nx * t2; obj.y2 = my + ny * t2;
        }
      }
      if (obj.type === 'duong' && obj.lineConstraintRef) {
        const lc = obj.lineConstraintRef;
        const baseObj = list.find((o) => o && o.id === lc.baseObjId);
        const seg = baseObj ? getObjectStraightSegment(baseObj, lc.baseSegIdx) : null;
        const passPt = resolvePointRef(list, lc.ptRef);
        if (seg && passPt) {
          const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y;
          const len = Math.max(1e-4, Math.hypot(dx, dy));
          const ux = dx / len, uy = dy / len;
          const vx = lc.mode === 'parallel' ? ux : -uy;
          const vy = lc.mode === 'parallel' ? uy : ux;
          const half = Math.max(110, len * 0.65);
          const t1 = typeof lc.t1 === 'number' ? lc.t1 : -half;
          const t2 = typeof lc.t2 === 'number' ? lc.t2 : half;
          obj.x1 = passPt.x + vx * t1; obj.y1 = passPt.y + vy * t1;
          obj.x2 = passPt.x + vx * t2; obj.y2 = passPt.y + vy * t2;
        }
      }
      if (obj.type === 'but' && obj.cornerRightAngleRef) {
        const cr = obj.cornerRightAngleRef;
        const s = cr.size || 13;
        if (cr.kind === 'poly') {
          const pObj = list.find((o) => o && o.id === cr.objId);
          if (pObj && Array.isArray(pObj.points) && pObj.points.length >= 3) {
            const n = pObj.points.length, vi = cr.vIdx;
            const V = pObj.points[vi], P1 = pObj.points[(vi - 1 + n) % n], P2 = pObj.points[(vi + 1) % n];
            const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
            if (d1 > 1e-4 && d2 > 1e-4) {
              const u1x = (P1.x - V.x) / d1, u1y = (P1.y - V.y) / d1;
              const u2x = (P2.x - V.x) / d2, u2y = (P2.y - V.y) / d2;
              obj.points = [
                { x: V.x + u1x * s, y: V.y + u1y * s },
                { x: V.x + (u1x + u2x) * s, y: V.y + (u1y + u2y) * s },
                { x: V.x + u2x * s, y: V.y + u2y * s }
              ];
            }
          }
        } else if (cr.kind === 'segs') {
          const s1 = list.find((o) => o && o.id === cr.id1);
          const s2 = list.find((o) => o && o.id === cr.id2);
          if (s1 && s2) {
            const ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
            if (ip) {
              const pickRay = (seg) => {
                const d1 = Math.hypot(seg.x1 - ip.x, seg.y1 - ip.y);
                const d2 = Math.hypot(seg.x2 - ip.x, seg.y2 - ip.y);
                const far = d2 >= d1 ? { x: seg.x2, y: seg.y2 } : { x: seg.x1, y: seg.y1 };
                const len = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
                return { x: (far.x - ip.x) / len, y: (far.y - ip.y) / len };
              };
              const u1 = pickRay(s1), u2 = pickRay(s2);
              obj.points = [
                { x: ip.x + u1.x * s, y: ip.y + u1.y * s },
                { x: ip.x + (u1.x + u2.x) * s, y: ip.y + (u1.y + u2.y) * s },
                { x: ip.x + u2.x * s, y: ip.y + u2.y * s }
              ];
            }
          }
        }
      }
      if (obj.type === 'duong' && obj.bisectorRef) {
        const br = obj.bisectorRef;
        let ip = null, u1 = null, u2 = null;
        if (br.kind === 'poly') {
          const pObj = list.find((o) => o && o.id === br.objId);
          if (pObj && Array.isArray(pObj.points) && pObj.points.length >= 3) {
            const n = pObj.points.length, vi = br.vIdx % n;
            const V = pObj.points[vi], P1 = pObj.points[(vi - 1 + n) % n], P2 = pObj.points[(vi + 1) % n];
            const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
            if (d1 > 1e-4 && d2 > 1e-4) {
              ip = V;
              u1 = { x: (P1.x - V.x) / d1, y: (P1.y - V.y) / d1 };
              u2 = { x: (P2.x - V.x) / d2, y: (P2.y - V.y) / d2 };
            }
          }
        } else if (br.kind === 'pts') {
          const P1 = resolvePointRef(list, br.p1Ref);
          const V = resolvePointRef(list, br.vRef);
          const P2 = resolvePointRef(list, br.p2Ref);
          if (P1 && V && P2) {
            const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
            if (d1 > 1e-4 && d2 > 1e-4) {
              ip = V;
              u1 = { x: (P1.x - V.x) / d1, y: (P1.y - V.y) / d1 };
              u2 = { x: (P2.x - V.x) / d2, y: (P2.y - V.y) / d2 };
            }
          }
        } else {
          const s1 = list.find((o) => o && o.id === br.id1);
          const s2 = list.find((o) => o && o.id === br.id2);
          if (s1 && s2) {
            ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
            if (ip) {
              const pickRay = (seg) => {
                const d1 = Math.hypot(seg.x1 - ip.x, seg.y1 - ip.y);
                const d2 = Math.hypot(seg.x2 - ip.x, seg.y2 - ip.y);
                const far = d2 >= d1 ? { x: seg.x2, y: seg.y2 } : { x: seg.x1, y: seg.y1 };
                const len = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
                return { x: (far.x - ip.x) / len, y: (far.y - ip.y) / len };
              };
              u1 = pickRay(s1); u2 = pickRay(s2);
            }
          }
        }
        if (ip && u1 && u2) {
          const bx = u1.x + u2.x, by = u1.y + u2.y;
          const bl = Math.hypot(bx, by);
          if (bl > 1e-4) {
            const ux = bx / bl, uy = by / bl;
            const L = br.len || 130;
            obj.x1 = ip.x; obj.y1 = ip.y;
            obj.x2 = ip.x + ux * L; obj.y2 = ip.y + uy * L;
          }
        }
      }
      if (obj.type === 'but' && obj.rightAngleRef) {
        const ra = obj.rightAngleRef;
        const baseObj = list.find((o) => o && o.id === ra.baseObjId);
        const seg = baseObj ? getObjectStraightSegment(baseObj, ra.baseSegIdx) : null;
        const extPt = resolvePointRef(list, ra.ptRef);
        const hPt = list.find((o) => o && o.id === ra.footId);
        if (seg && extPt && hPt) {
          const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y;
          const len = Math.max(1e-4, Math.hypot(dx, dy));
          const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
          const s = 10;
          const sgn = ((extPt.x - hPt.x) * nx + (extPt.y - hPt.y) * ny) >= 0 ? 1 : -1;
          obj.points = [
            { x: hPt.x + ux * s, y: hPt.y + uy * s },
            { x: hPt.x + ux * s + nx * s * sgn, y: hPt.y + uy * s + ny * s * sgn },
            { x: hPt.x + nx * s * sgn, y: hPt.y + ny * s * sgn }
          ];
        }
      }
      if (obj.p1Ref) {
        const p1 = resolvePointRef(list, obj.p1Ref);
        if (p1) { obj.x1 = p1.x; obj.y1 = p1.y; }
      }
      if (obj.p2Ref) {
        const p2 = resolvePointRef(list, obj.p2Ref);
        if (p2) { obj.x2 = p2.x; obj.y2 = p2.y; }
      }
      if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.vertexRefs) && Array.isArray(obj.points)) {
        for (let vi = 0; vi < obj.points.length; vi++) {
          const vr = obj.vertexRefs[vi];
          if (vr) {
            const rp = resolvePointRef(list, vr);
            if (rp) { obj.points[vi].x = rp.x; obj.points[vi].y = rp.y; }
          }
        }
      }
      if (obj.type === 'diem' && Array.isArray(obj.symRef) && obj.symRef.length === 2) {
        const s = resolvePointRef(list, obj.symRef[0]);
        const c = resolvePointRef(list, obj.symRef[1]);
        if (s && c) {
          obj.x = 2 * c.x - s.x;
          obj.y = 2 * c.y - s.y;
        }
      }
      if (obj.type === 'diem' && Array.isArray(obj.centroidRef) && obj.centroidRef.length === 3) {
        const p1 = resolvePointRef(list, obj.centroidRef[0]);
        const p2 = resolvePointRef(list, obj.centroidRef[1]);
        const p3 = resolvePointRef(list, obj.centroidRef[2]);
        if (p1 && p2 && p3) {
          obj.x = (p1.x + p2.x + p3.x) / 3;
          obj.y = (p1.y + p2.y + p3.y) / 3;
        }
      }
      if (obj.type === 'diem' && obj.ratioRef) {
        const rr = obj.ratioRef;
        const p1 = resolvePointRef(list, rr.p1Ref);
        const p2 = resolvePointRef(list, rr.p2Ref);
        if (p1 && p2) {
          obj.x = p1.x + rr.k * (p2.x - p1.x);
          obj.y = p1.y + rr.k * (p2.y - p1.y);
        }
      }
      if (obj.type === 'diem' && obj.symPointRef) {
        const s = list.find((o) => o && o.id === obj.symPointRef.srcId);
        const c = list.find((o) => o && o.id === obj.symPointRef.centerId);
        if (s && c) {
          obj.x = 2 * c.x - s.x;
          obj.y = 2 * c.y - s.y;
        }
      }
      if (obj.type === 'diem' && obj.symLineRef) {
        const s = list.find((o) => o && o.id === obj.symLineRef.srcId);
        const ln = list.find((o) => o && o.id === obj.symLineRef.lineId);
        const seg = ln ? getObjectStraightSegment(ln, obj.symLineRef.segIdx || 0) : null;
        if (s && seg) {
          const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y;
          const l2 = dx * dx + dy * dy;
          if (l2 > 1e-6) {
            const proj = ((s.x - seg.p1.x) * dx + (s.y - seg.p1.y) * dy) / l2;
            const fx = seg.p1.x + proj * dx, fy = seg.p1.y + proj * dy;
            obj.x = 2 * fx - s.x;
            obj.y = 2 * fy - s.y;
          }
        }
      }
      if (obj.centerRef) {
        const c = resolvePointRef(list, obj.centerRef);
        if (c) {
          obj.x = c.x - obj.w * 0.5;
          obj.y = c.y - obj.h * 0.5;
        }
      }
      if (obj.type === 'elip' && obj.circlePtsRef) {
        const cp = obj.circlePtsRef;
        if (cp.kind === 'compass') {
          const c = resolvePointRef(list, cp.centerRef);
          const segObj = list.find((o) => o && o.id === cp.segObjId);
          const seg = segObj ? getObjectStraightSegment(segObj, cp.segIdx || 0) : null;
          if (c && seg) {
            const r = Math.hypot(seg.p2.x - seg.p1.x, seg.p2.y - seg.p1.y);
            if (r > 1) {
              obj.x = c.x - r; obj.y = c.y - r;
              obj.w = r * 2; obj.h = r * 2;
            }
          }
        } else {
          const p1 = resolvePointRef(list, cp.p1Ref);
          const p2 = resolvePointRef(list, cp.p2Ref);
          if (p1 && p2) {
            let cx = 0, cy = 0, r = 0;
            if (cp.kind === 'diam') {
              cx = (p1.x + p2.x) * 0.5;
              cy = (p1.y + p2.y) * 0.5;
              r = Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.5;
              if (cp.centerId) {
                const cPt = list.find((o) => o && o.id === cp.centerId);
                if (cPt) { cPt.x = cx; cPt.y = cy; }
              }
            } else {
              cx = p1.x; cy = p1.y;
              r = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            }
            if (r > 1) {
              obj.x = cx - r; obj.y = cy - r;
              obj.w = r * 2; obj.h = r * 2;
            }
          }
        }
      }
      if (obj.type === 'chu' && obj.measureLenRef) {
        const ml = obj.measureLenRef;
        const segObj = list.find((o) => o && o.id === ml.objId);
        const seg = segObj ? getObjectStraightSegment(segObj, ml.segIdx || 0) : null;
        if (seg) {
          const lenPx = Math.hypot(seg.p2.x - seg.p1.x, seg.p2.y - seg.p1.y);
          const cm = (lenPx / 40).toFixed(2);
          obj.text = ml.prefix ? `${ml.prefix} = ${cm} cm` : `${cm} cm`;
        }
      }
      if (obj.type === 'chu' && obj.measureAngleRef) {
        const ma = obj.measureAngleRef;
        const p1 = resolvePointRef(list, ma.p1Ref);
        const v = resolvePointRef(list, ma.vRef);
        const p2 = resolvePointRef(list, ma.p2Ref);
        if (p1 && v && p2) {
          const d1 = Math.hypot(p1.x - v.x, p1.y - v.y), d2 = Math.hypot(p2.x - v.x, p2.y - v.y);
          if (d1 > 1e-4 && d2 > 1e-4) {
            const dot = ((p1.x - v.x) * (p2.x - v.x) + (p1.y - v.y) * (p2.y - v.y)) / (d1 * d2);
            const deg = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI).toFixed(1);
            obj.text = `${deg}°`;
          }
        }
      }
      if (obj.type === 'elip' && obj.triangleCircleRef) {
        const tc = obj.triangleCircleRef;
        const pA = resolvePointRef(list, tc.pts[0]);
        const pB = resolvePointRef(list, tc.pts[1]);
        const pC = resolvePointRef(list, tc.pts[2]);
        const res = (pA && pB && pC) ? computeTriangleCircle(tc.mode, pA, pB, pC) : null;
        if (res) {
          obj.x = res.cx - res.r;
          obj.y = res.cy - res.r;
          obj.w = res.r * 2;
          obj.h = res.r * 2;
          if (tc.centerId) {
            const cPt = list.find((o) => o && o.id === tc.centerId);
            if (cPt) { cPt.x = res.cx; cPt.y = res.cy; }
          }
        }
      }
      if (obj.type === 'duong' && obj.tangentLineRef) {
        const tl = obj.tangentLineRef;
        const cir = list.find((o) => o && o.id === tl.circleId);
        const tPt = resolvePointRef(list, tl.ptRef);
        if (cir && tPt) {
          const cx = cir.x + cir.w * 0.5, cy = cir.y + cir.h * 0.5, r = Math.abs(cir.w * 0.5);
          const dx = tPt.x - cx, dy = tPt.y - cy, d = Math.hypot(dx, dy);
          if (d > 1e-4) {
            const tx = -dy / d, ty = dx / d;
            const halfLen = Math.max(110, r * 1.4);
            const t1 = typeof tl.t1 === 'number' ? tl.t1 : -halfLen;
            const t2 = typeof tl.t2 === 'number' ? tl.t2 : halfLen;
            obj.x1 = tPt.x + tx * t1;
            obj.y1 = tPt.y + ty * t1;
            obj.x2 = tPt.x + tx * t2;
            obj.y2 = tPt.y + ty * t2;
          }
        }
      }
    }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'diem' || !obj.sumTipRef) continue;
      const sr = obj.sumTipRef;
      const p0 = resolvePointRef(list, sr.p0Ref);
      const v1 = list.find((o) => o && o.id === sr.v1Id);
      const v2 = list.find((o) => o && o.id === sr.v2Id);
      if (p0 && v1 && v2) {
        obj.x = p0.x + (v1.x2 - v1.x1) + (v2.x2 - v2.x1);
        obj.y = p0.y + (v1.y2 - v1.y1) + (v2.y2 - v2.y1);
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'diem' || !obj.oppTipRef) continue;
      const v = list.find((o) => o && o.id === obj.oppTipRef.vecId);
      if (v) {
        obj.x = 2 * v.x1 - v.x2;
        obj.y = 2 * v.y1 - v.y2;
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'mui_ten' || !obj.decompGroup) continue;
      const dg = obj.decompGroup;
      const p0 = resolvePointRef(list, dg.p0Ref);
      const pMainTip = resolvePointRef(list, dg.mainTipRef);
      const pt1 = list.find((o) => o && !o.hidden && o.id === dg.pt1Id);
      const pt2 = list.find((o) => o && !o.hidden && o.id === dg.pt2Id);
      if (!p0 || !pMainTip || !pt1 || !pt2) continue;
      const fx = pMainTip.x - p0.x;
      const fy = pMainTip.y - p0.y;
      const oxChanged = Math.abs(p0.x - (dg.lastOx ?? p0.x)) > 1e-3 || Math.abs(p0.y - (dg.lastOy ?? p0.y)) > 1e-3;
      const fChanged = Math.abs(fx - (dg.lastFx ?? fx)) > 1e-3 || Math.abs(fy - (dg.lastFy ?? fy)) > 1e-3;
      if (oxChanged || fChanged) {
        const th1 = pt1.decompTipRef ? pt1.decompTipRef.theta : 0;
        const th2 = pt2.decompTipRef ? pt2.decompTipRef.theta : Math.PI * 0.5;
        const u1x = Math.cos(th1), u1y = Math.sin(th1);
        const u2x = Math.cos(th2), u2y = Math.sin(th2);
        const det = u1x * u2y - u1y * u2x;
        if (Math.abs(det) > 1e-3) {
          const a = (fx * u2y - fy * u2x) / det;
          const b = (u1x * fy - u1y * fx) / det;
          pt1.x = p0.x + a * u1x;
          pt1.y = p0.y + a * u1y;
          pt2.x = p0.x + b * u2x;
          pt2.y = p0.y + b * u2y;
        } else {
          const dxo = p0.x - (dg.lastOx ?? p0.x);
          const dyo = p0.y - (dg.lastOy ?? p0.y);
          pt1.x += dxo; pt1.y += dyo;
          pt2.x += dxo; pt2.y += dyo;
        }
        dg.lastOx = p0.x; dg.lastOy = p0.y;
        dg.lastFx = fx; dg.lastFy = fy;
      }
    }
    for (const obj of list) {
      if (!obj) continue;
      if (obj.p1Ref) {
        const p1 = resolvePointRef(list, obj.p1Ref);
        if (p1) { obj.x1 = p1.x; obj.y1 = p1.y; }
      }
      if (obj.p2Ref) {
        const p2 = resolvePointRef(list, obj.p2Ref);
        if (p2) { obj.x2 = p2.x; obj.y2 = p2.y; }
      }
      if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.vertexRefs) && Array.isArray(obj.points)) {
        for (let vi = 0; vi < obj.points.length; vi++) {
          const vr = obj.vertexRefs[vi];
          if (vr) {
            const rp = resolvePointRef(list, vr);
            if (rp) { obj.points[vi].x = rp.x; obj.points[vi].y = rp.y; }
          }
        }
      }
    }
    for (const obj of list) {
      if (!obj) continue;
      if (obj.p1Ref) {
        const p1 = resolvePointRef(list, obj.p1Ref);
        if (p1) { obj.x1 = p1.x; obj.y1 = p1.y; }
      }
      if (obj.p2Ref) {
        const p2 = resolvePointRef(list, obj.p2Ref);
        if (p2) { obj.x2 = p2.x; obj.y2 = p2.y; }
      }
      if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.vertexRefs) && Array.isArray(obj.points)) {
        for (let vi = 0; vi < obj.points.length; vi++) {
          const vr = obj.vertexRefs[vi];
          if (vr) {
            const rp = resolvePointRef(list, vr);
            if (rp) { obj.points[vi].x = rp.x; obj.points[vi].y = rp.y; }
          }
        }
      }
    }
    for (const obj of list) {
      if (!obj) continue;
      if (obj.type === 'diem' && obj.onSlopeCenterRef && typeof getObjectStraightSegment === 'function') {
        const sc = obj.onSlopeCenterRef;
        const sObj = list.find((o) => o && !o.hidden && o.id === sc.slopeId);
        const seg = sObj ? getObjectStraightSegment(sObj, sc.segIdx) : null;
        if (seg) {
          const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y, len = Math.max(1e-4, Math.hypot(dx, dy));
          let nx = dy / len, ny = -dx / len;
          if (ny > 0) { nx = -nx; ny = -ny; }
          obj.x = seg.p1.x + sc.t * dx + sc.halfH * nx;
          obj.y = seg.p1.y + sc.t * dy + sc.halfH * ny;
        }
      }
      if (obj.type === 'tam_giac' && obj.onSlopeBlockRef && Array.isArray(obj.points) && obj.points.length === 4 && typeof getObjectStraightSegment === 'function') {
        const sb = obj.onSlopeBlockRef;
        const sObj = list.find((o) => o && !o.hidden && o.id === sb.slopeId);
        const seg = sObj ? getObjectStraightSegment(sObj, sb.segIdx) : null;
        if (seg) {
          const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y, len = Math.max(1e-4, Math.hypot(dx, dy));
          const ux = dx / len, uy = dy / len;
          let nx = uy, ny = -ux;
          if (ny > 0) { nx = -nx; ny = -ny; }
          const bx = seg.p1.x + sb.t * dx, by = seg.p1.y + sb.t * dy;
          obj.points[0] = { x: bx - sb.halfW * ux, y: by - sb.halfW * uy };
          obj.points[1] = { x: bx + sb.halfW * ux, y: by + sb.halfW * uy };
          obj.points[2] = { x: bx + sb.halfW * ux + 2 * sb.halfH * nx, y: by + sb.halfW * uy + 2 * sb.halfH * ny };
          obj.points[3] = { x: bx - sb.halfW * ux + 2 * sb.halfH * nx, y: by - sb.halfW * uy + 2 * sb.halfH * ny };
        }
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'but' || !obj.semiCircleRef) continue;
      const sr = obj.semiCircleRef;
      const p1 = resolvePointRef(list, sr.p1Ref);
      const p2 = resolvePointRef(list, sr.p2Ref);
      if (p1 && p2) {
        const cx = (p1.x + p2.x) * 0.5, cy = (p1.y + p2.y) * 0.5;
        const r = Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.5;
        if (r > 2) {
          const thStart = Math.atan2(p2.y - cy, p2.x - cx);
          const pts = [];
          for (let i = 0; i <= 64; i++) {
            const th = thStart - (i / 64) * Math.PI;
            pts.push({ x: cx + r * Math.cos(th), y: cy + r * Math.sin(th) });
          }
          obj.points = pts;
        }
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'but' || !obj.trigSweepRef) continue;
      const ts = obj.trigSweepRef;
      const cir = list.find((o) => o && !o.hidden && o.id === ts.circleId);
      const p1 = resolvePointRef(list, ts.p1Ref);
      const p2 = resolvePointRef(list, ts.p2Ref);
      if (cir && p1 && p2) {
        const pts = computeTrigSweepPoints(cir, p1, p2, ts.offset || 14);
        if (pts.length >= 2) obj.points = pts;
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'mui_ten' || !obj.forceConstraint) continue;
      const fc = obj.forceConstraint;
      if (fc.kind === 'gravity') {
        obj.x2 = obj.x1;
        obj.y2 = obj.y1 + fc.len;
      } else if (typeof getObjectStraightSegment === 'function') {
        const sObj = list.find((o) => o && !o.hidden && o.id === fc.slopeId);
        const seg = sObj ? getObjectStraightSegment(sObj, fc.segIdx) : null;
        if (seg) {
          const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y, len = Math.max(1e-4, Math.hypot(dx, dy));
          const tx = dx / len, ty = dy / len;
          let nx = ty, ny = -tx;
          if (ny > 0) { nx = -nx; ny = -ny; }
          if (fc.kind === 'normal') { obj.x2 = obj.x1 + nx * fc.len; obj.y2 = obj.y1 + ny * fc.len; }
          else if (fc.kind === 'parallel_up') { obj.x2 = obj.x1 - tx * fc.len; obj.y2 = obj.y1 - ty * fc.len; }
          else { obj.x2 = obj.x1 + tx * fc.len; obj.y2 = obj.y1 + ty * fc.len; }
        }
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'but' || !obj.cornerRightAngleRef) continue;
      const cr = obj.cornerRightAngleRef;
      if (cr.kind === 'segs') {
        const s1 = list.find((o) => o && !o.hidden && o.id === cr.id1);
        const s2 = list.find((o) => o && !o.hidden && o.id === cr.id2);
        if (s1 && s2) {
          const ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
          if (ip) {
            const pickRay = (seg) => {
              const d1 = Math.hypot(seg.x1 - ip.x, seg.y1 - ip.y);
              const d2 = Math.hypot(seg.x2 - ip.x, seg.y2 - ip.y);
              const far = d2 >= d1 ? { x: seg.x2, y: seg.y2 } : { x: seg.x1, y: seg.y1 };
              const len = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
              return { x: (far.x - ip.x) / len, y: (far.y - ip.y) / len };
            };
            const u1 = pickRay(s1), u2 = pickRay(s2);
            obj.points = [
              { x: ip.x + u1.x * s, y: ip.y + u1.y * s },
              { x: ip.x + (u1.x + u2.x) * s, y: ip.y + (u1.y + u2.y) * s },
              { x: ip.x + u2.x * s, y: ip.y + u2.y * s }
            ];
          }
        }
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'but' || !obj.angleArcRef) continue;
      const ar = obj.angleArcRef;
      const r = ar.r || 22;
      if (ar.kind === 'poly') {
        const pObj = list.find((o) => o && !o.hidden && o.id === ar.objId);
        if (pObj && Array.isArray(pObj.points) && pObj.points.length >= 3) {
          const n = pObj.points.length, vi = ar.vIdx;
          const V = pObj.points[vi], P1 = pObj.points[(vi - 1 + n) % n], P2 = pObj.points[(vi + 1) % n];
          const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
          if (d1 > 1e-4 && d2 > 1e-4) {
            obj.points = computeAngleArcPoints(
              V,
              { x: (P1.x - V.x) / d1, y: (P1.y - V.y) / d1 },
              { x: (P2.x - V.x) / d2, y: (P2.y - V.y) / d2 },
              r
            );
          }
        }
      } else if (ar.kind === 'segs') {
        const s1 = list.find((o) => o && !o.hidden && o.id === ar.id1);
        const s2 = list.find((o) => o && !o.hidden && o.id === ar.id2);
        if (s1 && s2) {
          const ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
          if (ip) {
            const pickRay = (seg) => {
              const d1 = Math.hypot(seg.x1 - ip.x, seg.y1 - ip.y);
              const d2 = Math.hypot(seg.x2 - ip.x, seg.y2 - ip.y);
              const far = d2 >= d1 ? { x: seg.x2, y: seg.y2 } : { x: seg.x1, y: seg.y1 };
              const len = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
              return { x: (far.x - ip.x) / len, y: (far.y - ip.y) / len };
            };
            obj.points = computeAngleArcPoints(ip, pickRay(s1), pickRay(s2), r);
          }
        }
      }
    }
    for (const obj of list) {
      if (!obj || obj.type !== 'chu' || !obj.followVecTipRef) continue;
      const fv = obj.followVecTipRef;
      const vObj = list.find((o) => o && !o.hidden && o.id === fv.vecId);
      if (vObj) {
        obj.x = vObj.x2 + (fv.dx || 0);
        obj.y = vObj.y2 + (fv.dy || 0);
      }
    }
  }

  function drawPerpForceMarks(ctx, list) {
    if (!Array.isArray(list) || list.length < 2) return;
    const vecs = list.filter((o) => o && !o.hidden && o.type === 'mui_ten' && !o.resultantRef && !o.oppositeOfId && !o.axisLock);
    if (vecs.length < 2) return;
    const drawn = new Set();
    for (let i = 0; i < vecs.length; i++) {
      const a = vecs[i];
      const dxa = a.x2 - a.x1, dya = a.y2 - a.y1, la = Math.hypot(dxa, dya);
      if (la < 14) continue;
      for (let j = i + 1; j < vecs.length; j++) {
        const b = vecs[j];
        if (Math.hypot(a.x1 - b.x1, a.y1 - b.y1) > 4) continue;
        const dxb = b.x2 - b.x1, dyb = b.y2 - b.y1, lb = Math.hypot(dxb, dyb);
        if (lb < 14) continue;
        const cosT = (dxa * dxb + dya * dyb) / (la * lb);
        if (Math.abs(cosT) <= 0.055) {
          const key = `${Math.round(a.x1)},${Math.round(a.y1)}`;
          if (drawn.has(key)) continue;
          drawn.add(key);
          const uxa = dxa / la, uya = dya / la;
          const uxb = dxb / lb, uyb = dyb / lb;
          const s = Math.min(13, la * 0.25, lb * 0.25);
          const ox = a.x1, oy = a.y1;
          ctx.save();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(ox + uxa * s, oy + uya * s);
          ctx.lineTo(ox + (uxa + uxb) * s, oy + (uya + uyb) * s);
          ctx.lineTo(ox + uxb * s, oy + uyb * s);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  function snapPerpForceDrag(list, obj, role, pos) {
    if (!Array.isArray(list)) return null;
    let draggedVec = null;
    if (obj.type === 'mui_ten' && role === 'p2') {
      draggedVec = obj;
    } else if (obj.type === 'diem') {
      const id = obj.id;
      if (id) draggedVec = list.find((o) => o && !o.hidden && o.type === 'mui_ten' && !o.resultantRef && !o.oppositeOfId && o.p2Ref && o.p2Ref.id === id);
    }
    if (!draggedVec) return null;
    const ox = draggedVec.x1, oy = draggedVec.y1;
    const dx = pos.x - ox, dy = pos.y - oy, len = Math.hypot(dx, dy);
    if (len < 14) return null;
    for (const other of list) {
      if (!other || other === draggedVec || other.hidden || other.type !== 'mui_ten' || other.resultantRef || other.oppositeOfId || other.axisLock) continue;
      if (Math.hypot(other.x1 - ox, other.y1 - oy) > 4) continue;
      const odx = other.x2 - other.x1, ody = other.y2 - other.y1, olen = Math.hypot(odx, ody);
      if (olen < 14) continue;
      const cosT = (dx * odx + dy * ody) / (len * olen);
      if (Math.abs(cosT) <= 0.052) {
        const nx = -ody / olen, ny = odx / olen;
        const sgn = (dx * nx + dy * ny) >= 0 ? 1 : -1;
        return { x: ox + nx * len * sgn, y: oy + ny * len * sgn };
      }
    }
    return null;
  }

  function ensureVectorEndpointsAsPoints(list, vec, col) {
    ensureGeomId(vec);
    if (!vec.p1Ref) {
      const existingTail = findPointRef(list, vec.x1, vec.y1, 6);
      if (existingTail) {
        vec.p1Ref = existingTail;
      } else {
        const oPt = { type: 'diem', x: vec.x1, y: vec.y1, text: '', color: col || vec.color || '#ffffff' };
        ensureGeomId(oPt);
        list.push(oPt);
        vec.p1Ref = { kind: 'diem', id: oPt.id, x: oPt.x, y: oPt.y };
      }
    }
    if (!vec.p2Ref) {
      const existingTip = findPointRef(list, vec.x2, vec.y2, 6);
      if (existingTip) {
        vec.p2Ref = existingTip;
      } else {
        const tPt = { type: 'diem', x: vec.x2, y: vec.y2, text: '', color: col || vec.color || '#ffffff' };
        ensureGeomId(tPt);
        list.push(tPt);
        vec.p2Ref = { kind: 'diem', id: tPt.id, x: tPt.x, y: tPt.y };
      }
    }
    return { p1Ref: vec.p1Ref, p2Ref: vec.p2Ref };
  }

  function createForceResultant(sid, v1, v2) {
    if (!v1 || !v2 || v1 === v2) return false;
    const list = state.annots[sid] || [];
    pushUndo(sid);
    ensureGeomId(v1);
    ensureGeomId(v2);
    if (Math.hypot(v2.x1 - v1.x1, v2.y1 - v1.y1) > 12) {
      const dx = v1.x1 - v2.x1, dy = v1.y1 - v2.y1;
      v2.x1 += dx; v2.y1 += dy; v2.x2 += dx; v2.y2 += dy;
      v2.p1Ref = null;
      if (v2.p2Ref && v2.p2Ref.kind === 'diem') {
        const t2 = list.find((o) => o && o.id === v2.p2Ref.id);
        if (t2) { t2.x += dx; t2.y += dy; }
      }
    } else {
      v2.x1 = v1.x1; v2.y1 = v1.y1;
    }
    const e1 = ensureVectorEndpointsAsPoints(list, v1);
    v2.p1Ref = { ...e1.p1Ref };
    const e2 = ensureVectorEndpointsAsPoints(list, v2);

    const sx = v1.x1 + (v1.x2 - v1.x1) + (v2.x2 - v2.x1);
    const sy = v1.y1 + (v1.y2 - v1.y1) + (v2.y2 - v2.y1);
    const sumTip = {
      type: 'diem',
      x: sx, y: sy,
      text: '',
      color: '#EF4444',
      sumTipRef: { p0Ref: e1.p1Ref, v1Id: v1.id, v2Id: v2.id }
    };
    ensureGeomId(sumTip);
    const sumTipRef = { kind: 'diem', id: sumTip.id, x: sx, y: sy };
    list.push(sumTip);

    const dashCol = v1.color || '#E2E8F0';
    list.push({ type: 'duong', x1: v1.x2, y1: v1.y2, x2: sx, y2: sy, p1Ref: e1.p2Ref, p2Ref: sumTipRef, color: dashCol, width: 1.5, dashed: true });
    list.push({ type: 'duong', x1: v2.x2, y1: v2.y2, x2: sx, y2: sy, p1Ref: e2.p2Ref, p2Ref: sumTipRef, color: dashCol, width: 1.5, dashed: true });
    list.push({
      type: 'mui_ten',
      x1: v1.x1, y1: v1.y1, x2: sx, y2: sy,
      p1Ref: e1.p1Ref, p2Ref: sumTipRef,
      resultantRef: { v1Id: v1.id, v2Id: v2.id },
      color: '#EF4444',
      width: Math.max(v1.width || 2.6, 3.0)
    });
    syncLinkedEndpoints(list);
    state.hideSelectionBoxForVertex = false;
    state.selectedIndices = [list.length - 1];
    state.selectedVertices = [];
    setTool('chon');
    redrawSurface(sid);
    notify('⊕ Đã dựng hợp lực theo quy tắc hình bình hành (kéo mút 2 lực để đổi phương & độ lớn!)');
    return true;
  }

  function createForceDecomposition(sid, vMain) {
    if (!vMain || vMain.type !== 'mui_ten') return false;
    const list = state.annots[sid] || [];
    pushUndo(sid);
    ensureGeomId(vMain);
    const eMain = ensureVectorEndpointsAsPoints(list, vMain);
    const ox = vMain.x1, oy = vMain.y1;
    const tx = vMain.x2, ty = vMain.y2;
    const fx = tx - ox, fy = ty - oy;
    if (Math.hypot(fx, fy) < 8) {
      notify('Lực quá ngắn để phân tích!');
      return false;
    }
    let th1 = 0, th2 = Math.PI * 0.5;
    if (Math.abs(fx) < 16 || Math.abs(fy) < 16) {
      th1 = Math.atan2(fy, fx) - (35 * Math.PI) / 180;
      th2 = th1 + Math.PI * 0.5;
    }
    const u1x = Math.cos(th1), u1y = Math.sin(th1);
    const u2x = Math.cos(th2), u2y = Math.sin(th2);
    const a = fx * u1x + fy * u1y;
    const b = fx * u2x + fy * u2y;
    const p1x = ox + a * u1x, p1y = oy + a * u1y;
    const p2x = ox + b * u2x, p2y = oy + b * u2y;

    const pt1 = { type: 'diem', x: p1x, y: p1y, text: '', color: '#2563EB' };
    const pt2 = { type: 'diem', x: p2x, y: p2y, text: '', color: '#16A34A' };
    ensureGeomId(pt1);
    ensureGeomId(pt2);
    pt1.decompTipRef = { mainVecId: vMain.id, otherTipId: pt2.id, p0Ref: eMain.p1Ref, mainTipRef: eMain.p2Ref, theta: th1 };
    pt2.decompTipRef = { mainVecId: vMain.id, otherTipId: pt1.id, p0Ref: eMain.p1Ref, mainTipRef: eMain.p2Ref, theta: th2 };
    list.push(pt1, pt2);

    const pt1Ref = { kind: 'diem', id: pt1.id, x: p1x, y: p1y };
    const pt2Ref = { kind: 'diem', id: pt2.id, x: p2x, y: p2y };
    const dashCol = vMain.color || '#64748B';
    list.push({ type: 'duong', x1: p1x, y1: p1y, x2: tx, y2: ty, p1Ref: pt1Ref, p2Ref: eMain.p2Ref, color: dashCol, width: 1.5, dashed: true });
    list.push({ type: 'duong', x1: p2x, y1: p2y, x2: tx, y2: ty, p1Ref: pt2Ref, p2Ref: eMain.p2Ref, color: dashCol, width: 1.5, dashed: true });

    const vecW = Math.max(2.2, vMain.width || 2.6);
    const v1 = {
      type: 'mui_ten', x1: ox, y1: oy, x2: p1x, y2: p1y,
      p1Ref: eMain.p1Ref, p2Ref: pt1Ref,
      decompVecRef: { mainVecId: vMain.id, selfTipId: pt1.id, otherTipId: pt2.id, p0Ref: eMain.p1Ref, mainTipRef: eMain.p2Ref },
      color: '#2563EB', width: vecW
    };
    const v2 = {
      type: 'mui_ten', x1: ox, y1: oy, x2: p2x, y2: p2y,
      p1Ref: eMain.p1Ref, p2Ref: pt2Ref,
      decompVecRef: { mainVecId: vMain.id, selfTipId: pt2.id, otherTipId: pt1.id, p0Ref: eMain.p1Ref, mainTipRef: eMain.p2Ref },
      color: '#16A34A', width: vecW
    };
    ensureGeomId(v1);
    ensureGeomId(v2);
    list.push(v1, v2);

    vMain.decompGroup = {
      pt1Id: pt1.id, pt2Id: pt2.id,
      v1Id: v1.id, v2Id: v2.id,
      p0Ref: eMain.p1Ref, mainTipRef: eMain.p2Ref,
      lastOx: ox, lastOy: oy, lastFx: fx, lastFy: fy
    };

    syncLinkedEndpoints(list);
    state.hideSelectionBoxForVertex = false;
    state.selectedIndices = [list.length - 1];
    state.selectedVertices = [];
    setTool('chon');
    redrawSurface(sid);
    notify('↙ Đã phân tích lực thành 2 thành phần vuông góc (kéo mút để đổi phương/độ lớn!)');
    return true;
  }

  function createOppositeForce(sid, v1) {
    if (!v1) return false;
    const list = state.annots[sid] || [];
    pushUndo(sid);
    const e1 = ensureVectorEndpointsAsPoints(list, v1);
    const ox = 2 * v1.x1 - v1.x2, oy = 2 * v1.y1 - v1.y2;
    const oppTip = {
      type: 'diem',
      x: ox, y: oy,
      text: '',
      color: '#38BDF8',
      oppTipRef: { vecId: v1.id }
    };
    ensureGeomId(oppTip);
    const oppTipRef = { kind: 'diem', id: oppTip.id, x: ox, y: oy };
    list.push(oppTip);
    const oppVec = {
      type: 'mui_ten',
      x1: v1.x1, y1: v1.y1, x2: ox, y2: oy,
      p1Ref: e1.p1Ref, p2Ref: oppTipRef,
      oppositeOfId: v1.id,
      color: '#38BDF8',
      width: v1.width || activeWidth()
    };
    ensureGeomId(oppVec);
    list.push(oppVec);
    syncLinkedEndpoints(list);
    state.hideSelectionBoxForVertex = false;
    state.selectedIndices = [list.length - 1];
    state.selectedVertices = [];
    setTool('chon');
    redrawSurface(sid);
    notify('⇄ Đã dựng lực đối (-F) cùng phương, ngược chiều, bằng độ lớn!');
    return true;
  }

  function insertConcurrentForcesSample(sid) {
    const surf = surfaces[sid];
    if (!surf) return;
    ensureStacks(sid);
    pushUndo(sid);
    const c = getViewportCenterWorld(sid);
    const list = state.annots[sid];
    const oPt = { type: 'diem', x: c.x - 40, y: c.y + 40, text: 'O', color: '#FFFFFF' };
    const t1 = { type: 'diem', x: c.x + 100, y: c.y + 40, text: '', color: '#FACC15' };
    const t2 = { type: 'diem', x: c.x + 20, y: c.y - 70, text: '', color: '#4ADE80' };
    ensureGeomId(oPt); ensureGeomId(t1); ensureGeomId(t2);
    const oRef = { kind: 'diem', id: oPt.id, x: oPt.x, y: oPt.y };
    const t1Ref = { kind: 'diem', id: t1.id, x: t1.x, y: t1.y };
    const t2Ref = { kind: 'diem', id: t2.id, x: t2.x, y: t2.y };
    const f1 = { type: 'mui_ten', x1: oPt.x, y1: oPt.y, x2: t1.x, y2: t1.y, p1Ref: oRef, p2Ref: t1Ref, color: '#FACC15', width: 2.8 };
    const f2 = { type: 'mui_ten', x1: oPt.x, y1: oPt.y, x2: t2.x, y2: t2.y, p1Ref: oRef, p2Ref: t2Ref, color: '#4ADE80', width: 2.8 };
    ensureGeomId(f1); ensureGeomId(f2);
    list.push(oPt, t1, t2, f1, f2);
    createForceResultant(sid, f1, f2);
  }

  let polyBuildPick = null;
  function handlePolygonToolDown(sid, pos, list) {
    const zoom = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
    const tol = 36 / zoom;
    const ref = findPointRef(list, pos.x, pos.y, tol);
    const pt = ref ? { x: ref.x, y: ref.y } : { x: pos.x, y: pos.y };

    if (!polyBuildPick || polyBuildPick.sid !== sid) {
      polyBuildPick = { sid, pts: [pt], refs: [ref || null] };
    } else {
      const first = polyBuildPick.pts[0];
      const n = polyBuildPick.pts.length;
      const closeToFirst = n >= 3 && Math.hypot(pt.x - first.x, pt.y - first.y) <= 28 / zoom;
      const sameAsLast = Math.hypot(pt.x - polyBuildPick.pts[n - 1].x, pt.y - polyBuildPick.pts[n - 1].y) <= 8 / zoom;
      if (closeToFirst || (n >= 3 && sameAsLast)) {
        const ptsOut = polyBuildPick.pts.map((p) => ({ x: p.x, y: p.y }));
        const refsOut = polyBuildPick.refs.slice();
        polyBuildPick = null;
        const surfClear = surfaces[sid];
        if (surfClear) {
          surfClear.pickedPoints = [];
          surfClear.previewObj = null;
          surfClear.snapBadge = null;
          redrawActiveLayer(sid);
        }
        pushUndo(sid);
        const polyObj = {
          type: 'tam_giac',
          points: ptsOut,
          vertexRefs: refsOut,
          color: activeColor(),
          width: activeWidth(),
          dashed: state.dashed
        };
        ensureGeomId(polyObj);
        list.push(polyObj);
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify(`▱ Đã dựng xong ${ptsOut.length === 3 ? 'tam giác' : 'đa giác ' + ptsOut.length + ' đỉnh'} (1 hình gộp liên kết động)!`);
        return;
      }
      if (sameAsLast) {
        notify('⚠️ Hãy chạm điểm tiếp theo khác vị trí vừa chọn.');
        return;
      }
      polyBuildPick.pts.push(pt);
      polyBuildPick.refs.push(ref || null);
    }

    const surf = surfaces[sid];
    if (surf) {
      surf.pickedPoints = polyBuildPick.pts.map((p) => ({ x: p.x, y: p.y }));
      surf.previewObj = {
        type: 'but',
        isPolyline: true,
        points: polyBuildPick.pts.slice(),
        color: activeColor(),
        width: activeWidth(),
        dashed: state.dashed
      };
      redrawActiveLayer(sid);
    }
    const cnt = polyBuildPick.pts.length;
    notify(cnt < 3
      ? `▱ Đã chọn đỉnh ${cnt} — chạm tiếp đỉnh ${cnt + 1}...`
      : `▱ Đã chọn ${cnt} đỉnh — chạm tiếp đỉnh mới hoặc chạm lại đỉnh đầu để khép kín!`);
  }

  let circleCenterPick = null;
  function nextCircleCenterLabel(list) {
    const used = new Set((list || []).filter((o) => o && o.type === 'diem' && o.text).map((o) => o.text));
    for (const ch of ['O', 'I', 'J', 'K', 'A', 'B', 'C', 'D', 'E', 'F', 'M', 'N', 'P', 'Q']) {
      if (!used.has(ch)) return ch;
    }
    const labels = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lbl = labels[state.pointCounter % labels.length];
    state.pointCounter++;
    return lbl;
  }

  function handleCircleToolDown(sid, pos, list) {
    const zoom = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
    const tol = 36 / zoom;
    const ref = findPointRef(list, pos.x, pos.y, tol);
    const pt = ref ? { x: ref.x, y: ref.y } : { x: pos.x, y: pos.y };

    if (!circleCenterPick || circleCenterPick.sid !== sid) {
      circleCenterPick = { sid, pt, ref };
      const surf = surfaces[sid];
      if (surf) {
        surf.pickedPoints = [{ x: pt.x, y: pt.y }];
        surf.previewObj = {
          type: 'elip',
          isCircle: true,
          x: pt.x, y: pt.y, w: 0, h: 0,
          previewRadiusEnd: { x: pt.x, y: pt.y },
          color: activeColor(), width: activeWidth(), dashed: state.dashed
        };
        redrawActiveLayer(sid);
      }
      notify('⭕ Đã chọn tâm — kéo hoặc chạm điểm trên đường tròn để xác định bán kính!');
      return;
    }

    const cPt = circleCenterPick.pt;
    let cRef = circleCenterPick.ref;
    const r = Math.hypot(pt.x - cPt.x, pt.y - cPt.y);
    if (r < 6) {
      notify('⚠️ Bán kính quá nhỏ, hãy kéo hoặc chạm xa tâm hơn.');
      return;
    }

    circleCenterPick = null;
    const surfClear = surfaces[sid];
    if (surfClear) {
      surfClear.pickedPoints = [];
      surfClear.previewObj = null;
      surfClear.snapBadge = null;
      redrawActiveLayer(sid);
    }

    pushUndo(sid);
    let centerLabel = '';
    if (!cRef) {
      const centerObj = { type: 'diem', x: cPt.x, y: cPt.y, text: nextPointLabel(list), color: activeColor() };
      ensureGeomId(centerObj);
      list.push(centerObj);
      cRef = { kind: 'diem', id: centerObj.id, x: cPt.x, y: cPt.y };
    } else if (cRef.kind === 'diem') {
      const cObj = list.find((o) => o && o.id === cRef.id);
      if (cObj && cObj.text) centerLabel = cObj.text;
    }

    list.push({
      type: 'elip',
      isCircle: true,
      x: cPt.x - r,
      y: cPt.y - r,
      w: r * 2,
      h: r * 2,
      centerRef: cRef,
      color: activeColor(),
      width: activeWidth(),
      dashed: state.dashed
    });
    redrawSurface(sid);
    notify(centerLabel
      ? `⭕ Đã dựng đường tròn tâm ${centerLabel} (R = ${Math.round(r)} px)`
      : `⭕ Đã dựng đường tròn rõ tâm (R = ${Math.round(r)} px)`);
  }

  let linkedLinePick = null;
  function handleLinkedLineToolDown(sid, pos, list, cachedRect) {
    const isVec = state.tool === 'dung_mui_ten';
    const zoom = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
    const tol = 36 / zoom;
    const ref = findPointRef(list, pos.x, pos.y, tol);
    const pt = ref ? { x: ref.x, y: ref.y } : { x: pos.x, y: pos.y };

    if (!linkedLinePick || linkedLinePick.sid !== sid || linkedLinePick.isVec !== isVec) {
      linkedLinePick = { sid, isVec, pt, ref };
      const surf = surfaces[sid];
      if (surf) {
        surf.pickedPoints = [{ x: pt.x, y: pt.y }];
        surf.previewObj = {
          type: isVec ? 'mui_ten' : 'duong',
          x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y,
          color: activeColor(), width: activeWidth(), dashed: state.dashed
        };
        redrawActiveLayer(sid);
      }
      notify('Đã chọn điểm đầu — chạm tiếp điểm thứ 2!');
      return;
    }

    const p1 = linkedLinePick.pt, r1 = linkedLinePick.ref;
    const p2 = pt, r2 = ref;
    linkedLinePick = null;
    const surfClear = surfaces[sid];
    if (surfClear) {
      surfClear.pickedPoints = [];
      surfClear.previewObj = null;
      surfClear.snapBadge = null;
      redrawActiveLayer(sid);
    }
    if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 3) {
      notify('⚠️ Hai điểm trùng nhau, hãy chọn điểm thứ 2 khác vị trí.');
      return;
    }
    pushUndo(sid);
    list.push({
      type: isVec ? 'mui_ten' : 'duong',
      x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
      p1Ref: r1 || null,
      p2Ref: r2 || null,
      color: activeColor(),
      width: activeWidth(),
      dashed: state.dashed
    });
    redrawSurface(sid);
    const linkedCnt = (r1 ? 1 : 0) + (r2 ? 1 : 0);
    if (linkedCnt === 2) {
      notify(isVec ? '🔗↗ Đã nối vectơ lực vào 2 điểm (kéo điểm sẽ kéo theo lực)!' : '🔗╱ Đã nối đoạn thẳng vào 2 điểm (kéo điểm sẽ kéo theo đoạn)!');
    } else if (linkedCnt === 1) {
      notify(isVec ? '🔗↗ Đã gắn 1 đầu vectơ vào điểm!' : '🔗╱ Đã gắn 1 đầu đoạn thẳng vào điểm!');
    } else {
      notify(isVec ? '↗ Đã dựng vectơ / lực!' : '╱ Đã dựng đoạn thẳng!');
    }
  }

  const selQuickBar = document.getElementById('SelQuickBar');
  const selBtnMergePts = document.getElementById('sel-btn-merge-pts');
  const selBtnDashed = document.getElementById('sel-btn-dashed');
  const selBtnDelete = document.getElementById('sel-btn-delete');
  const selBtnMore = document.getElementById('sel-btn-more');
  const selMoreMenu = document.getElementById('SelMoreMenu');
  let selObjClipboard = [];

  function closeSelMoreMenu() {
    if (selMoreMenu) selMoreMenu.classList.add('hidden');
  }

  function copySelectedObjects() {
    const sid = activeSid();
    const list = state.annots[sid] || [];
    if (!state.selectedIndices.length) return false;
    selObjClipboard = state.selectedIndices
      .map((idx) => list[idx])
      .filter(Boolean)
      .map((obj) => JSON.parse(JSON.stringify(obj)));
    return selObjClipboard.length > 0;
  }

  function pasteSelectedObjects() {
    if (!selObjClipboard.length) {
      notify('Chưa có đối tượng nào được sao chép.');
      return;
    }
    const sid = activeSid();
    const list = state.annots[sid] || (state.annots[sid] = []);
    pushUndo(sid);
    const copies = cloneObjectsWithNewIds(selObjClipboard, 20, 20);
    const newIdxs = [];
    copies.forEach((cloned) => {
      list.push(cloned);
      newIdxs.push(list.length - 1);
    });
    state.selectedIndices = newIdxs;
    redrawSurface(sid);
    notify(`📥 Đã dán ${newIdxs.length} đối tượng`);
  }

  function reorderSelectedLayer(toFront) {
    const sid = activeSid();
    const list = state.annots[sid] || [];
    if (!state.selectedIndices.length || list.length < 2) return;
    pushUndo(sid);
    const selSet = new Set(state.selectedIndices);
    const picked = [];
    const rest = [];
    list.forEach((obj, idx) => {
      if (selSet.has(idx)) picked.push(obj);
      else rest.push(obj);
    });
    const nextList = toFront ? [...rest, ...picked] : [...picked, ...rest];
    state.annots[sid] = nextList;
    state.selectedIndices = toFront
      ? picked.map((_, i) => rest.length + i)
      : picked.map((_, i) => i);
    redrawSurface(sid);
    notify(toFront ? '⬆️ Đã đưa lên trên cùng' : '⬇️ Đã đưa xuống dưới cùng');
  }

  function applyDynamicSymmetry(sid, srcIndices, mode, targetObj, fallbackPt) {
    const list = state.annots[sid] || [];
    if (!Array.isArray(srcIndices) || !srcIndices.length) return false;
    pushUndo(sid);
    const newIdxs = [];
    const gidMap = new Map();
    if (mode === 'point') {
      const pt = targetObj ? { x: targetObj.x, y: targetObj.y } : fallbackPt;
      if (!pt) return false;
      if (targetObj) ensureGeomId(targetObj);
      srcIndices.forEach((idx) => {
        const orig = list[idx];
        if (!orig || orig.hidden || orig === targetObj) return;
        const copy = JSON.parse(JSON.stringify(orig));
        delete copy.id; delete copy.geomId; delete copy.p1Ref; delete copy.p2Ref; delete copy.onObjRef; delete copy.midRef;
        delete copy.symPointRef; delete copy.symLineRef;
        delete copy.waveGroupId; delete copy.waveRole; delete copy.standingGroupId; delete copy.standingRole;
        if (copy.groupId) {
          if (!gidMap.has(copy.groupId)) gidMap.set(copy.groupId, 'grp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
          copy.groupId = gidMap.get(copy.groupId);
        }
        if (orig.type === 'diem' && targetObj && targetObj.id) {
          ensureGeomId(orig);
          copy.x = 2 * targetObj.x - orig.x;
          copy.y = 2 * targetObj.y - orig.y;
          copy.symPointRef = { srcId: orig.id, centerId: targetObj.id };
          if (orig.text && !orig.text.endsWith("'")) copy.text = orig.text + "'";
          ensureGeomId(copy);
        } else {
          NKInkEngine.rotateObject(copy, Math.PI, pt.x, pt.y);
        }
        newIdxs.push(list.length);
        list.push(copy);
      });
    } else if (mode === 'line' && targetObj) {
      ensureGeomId(targetObj);
      srcIndices.forEach((idx) => {
        const orig = list[idx];
        if (!orig || orig.hidden || orig === targetObj) return;
        const copy = JSON.parse(JSON.stringify(orig));
        delete copy.id; delete copy.geomId; delete copy.p1Ref; delete copy.p2Ref; delete copy.onObjRef; delete copy.midRef;
        delete copy.symPointRef; delete copy.symLineRef;
        delete copy.waveGroupId; delete copy.waveRole; delete copy.standingGroupId; delete copy.standingRole;
        if (copy.groupId) {
          if (!gidMap.has(copy.groupId)) gidMap.set(copy.groupId, 'grp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
          copy.groupId = gidMap.get(copy.groupId);
        }
        NKInkEngine.reflectObjectAcrossLine(copy, targetObj.x1, targetObj.y1, targetObj.x2, targetObj.y2);
        if (orig.type === 'diem') {
          ensureGeomId(orig);
          copy.symLineRef = { srcId: orig.id, lineId: targetObj.id };
          if (orig.text && !orig.text.endsWith("'")) copy.text = orig.text + "'";
          ensureGeomId(copy);
        }
        newIdxs.push(list.length);
        list.push(copy);
      });
    }
    if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(list);
    state.hideSelectionBoxForVertex = false;
    if (newIdxs.length) state.selectedIndices = newIdxs;
    state.selectedVertices = [];
    redrawSurface(sid);
    return newIdxs.length > 0;
  }

  function getSingleSelectedForce(selObjs) {
    if (!Array.isArray(selObjs) || !selObjs.length) return null;
    const vecs = selObjs.filter((o) => o && !o.hidden && o.type === 'mui_ten');
    if (vecs.length !== 1) return null;
    const v = vecs[0];
    const p1Id = v.p1Ref && v.p1Ref.id;
    const p2Id = v.p2Ref && v.p2Ref.id;
    const allMatch = selObjs.every((o) => {
      if (o === v) return true;
      return o && o.type === 'diem' && !o.text && (
        (p1Id && o.id === p1Id) || (p2Id && o.id === p2Id) || o.oppTipRef || o.sumTipRef
      );
    });
    return allMatch ? v : null;
  }

  function openSelMoreMenu() {
    if (!selMoreMenu || !selBtnMore) return;
    if (!selMoreMenu.classList.contains('hidden')) {
      closeSelMoreMenu();
      return;
    }
    const sid = activeSid();
    const list = state.annots[sid] || [];
    const selObjs = state.selectedIndices.map((idx) => list[idx]).filter(Boolean);
    if (!selObjs.length) return;

    selMoreMenu.innerHTML = '';

    const topGrid = document.createElement('div');
    topGrid.className = 'sel-more-top-grid';
    const mkTopBtn = (ic, label, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sel-more-top-btn';
      b.innerHTML = `<span class="sel-more-top-ic">${ic}</span><span>${label}</span>`;
      b.addEventListener('click', () => {
        closeSelMoreMenu();
        onClick();
      });
      return b;
    };
    topGrid.appendChild(mkTopBtn('✂️', 'Cắt', () => {
      if (copySelectedObjects()) {
        deleteSelected();
        notify('✂️ Đã cắt đối tượng');
      }
    }));
    topGrid.appendChild(mkTopBtn('⬆️', 'Trên', () => reorderSelectedLayer(true)));
    topGrid.appendChild(mkTopBtn('⬇️', 'Dưới', () => reorderSelectedLayer(false)));
    selMoreMenu.appendChild(topGrid);

    const mkItem = (ic, label, onClick, isDanger = false) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `sel-more-item${isDanger ? ' danger' : ''}`;
      b.innerHTML = `<span>${ic}</span><span>${label}</span>`;
      b.addEventListener('click', () => {
        closeSelMoreMenu();
        onClick();
      });
      return b;
    };

    selMoreMenu.appendChild(mkItem('📋', 'Sao chép', () => {
      if (copySelectedObjects()) notify('📋 Đã sao chép đối tượng');
    }));
    selMoreMenu.appendChild(mkItem('📑', 'Nhân bản', () => duplicateSelected()));
    if (selObjClipboard.length > 0) {
      selMoreMenu.appendChild(mkItem('📥', 'Dán', () => pasteSelectedObjects()));
    }

    const allDashed = selObjs.every((o) => !!o.dashed);
    selMoreMenu.appendChild(mkItem(allDashed ? '─' : '╌', allDashed ? 'Chuyển Nét liền' : 'Chuyển Nét đứt', () => {
      if (selBtnDashed) selBtnDashed.click();
    }));

    const firstColor = activeColor();
    selMoreMenu.appendChild(mkItem('🎨', 'Đổi sang màu bút hiện tại', () => {
      pushUndo(sid);
      selObjs.forEach((o) => { o.color = firstColor; });
      redrawSurface(sid);
      notify('🎨 Đã đổi màu đối tượng đang chọn');
    }));

    if (selObjs.length === 1 && (selObjs[0].type === 'chu' || selObjs[0].type === 'diem')) {
      selMoreMenu.appendChild(mkItem('✏️', 'Sửa chữ / nhãn', () => {
        const obj = selObjs[0];
        const next = window.prompt('Nhập nội dung mới:', obj.text || '');
        if (next !== null) {
          pushUndo(sid);
          obj.text = next;
          redrawSurface(sid);
        }
      }));
    }

    const singleForceMore = getSingleSelectedForce(selObjs);
    if (singleForceMore) {
      selMoreMenu.appendChild(mkItem('↙', 'Phân tích lực (HBH)', () => createForceDecomposition(sid, singleForceMore)));
    }

    // Dựng hình thông minh theo ngữ cảnh đối tượng đang chọn
    const geomSegs = selObjs.filter((o) => o.type === 'duong' || o.type === 'mui_ten');
    const geomPts = selObjs.filter((o) => o.type === 'diem');
    const addGeomSep = () => {
      const s = document.createElement('div');
      s.className = 'sel-more-sep';
      selMoreMenu.appendChild(s);
    };
    if (selObjs.length === 1 && (selObjs[0].type === 'diem' || selObjs[0].type === 'duong' || selObjs[0].type === 'mui_ten')) {
      const rObj = selObjs[0];
      selMoreMenu.appendChild(mkItem('✏️', 'Đổi tên nhãn', () => {
        const nextName = prompt('Nhập tên nhãn mới (để trống để ẩn):', rObj.text || '');
        if (nextName === null) return;
        pushUndo(sid);
        rObj.text = nextName.trim();
        if (rObj.text) state.showLabels = true;
        redrawSurface(sid);
        notify(rObj.text ? `🏷 Đã đổi nhãn thành "${rObj.text}"` : '🏷 Đã ẩn nhãn');
      }));
    }
    if (selObjs.length === 1 && geomSegs.length === 1) {
      const segObj = geomSegs[0];
      addGeomSep();
      if (segObj.type === 'duong' && segObj.p1Ref && segObj.p2Ref && !segObj.lineThroughRef) {
        selMoreMenu.appendChild(mkItem('⟷', 'Kéo dài thành đường thẳng', () => {
          const p1 = resolvePointRef(list, segObj.p1Ref) || { x: segObj.x1, y: segObj.y1 };
          const p2 = resolvePointRef(list, segObj.p2Ref) || { x: segObj.x2, y: segObj.y2 };
          const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.max(1e-4, Math.hypot(dx, dy));
          const ux = dx / len, uy = dy / len, ext = 90;
          pushUndo(sid);
          segObj.lineThroughRef = { p1Ref: segObj.p1Ref, p2Ref: segObj.p2Ref, ext1: ext, ext2: ext };
          delete segObj.p1Ref;
          delete segObj.p2Ref;
          segObj.x1 = p1.x - ux * ext; segObj.y1 = p1.y - uy * ext;
          segObj.x2 = p2.x + ux * ext; segObj.y2 = p2.y + uy * ext;
          redrawSurface(sid);
          notify('⟷ Đã chuyển thành đường thẳng qua 2 điểm (kéo 2 mút tùy ý!)');
        }));
      }
      selMoreMenu.appendChild(mkItem('📍', 'Dựng trung điểm', () => {
        pushUndo(sid);
        const midPt = {
          type: 'diem',
          x: (segObj.x1 + segObj.x2) * 0.5,
          y: (segObj.y1 + segObj.y2) * 0.5,
          text: nextPointLabel(list),
          color: activeColor(),
          midSegRef: { objId: ensureGeomId(segObj), segIdx: 0 }
        };
        ensureGeomId(midPt);
        list.push(midPt);
        state.selectedIndices = [list.length - 1];
        redrawSurface(sid);
        notify('📍 Đã dựng trung điểm!');
      }));
      selMoreMenu.appendChild(mkItem('⊥', 'Dựng đường trung trực', () => {
        pushUndo(sid);
        const mx = (segObj.x1 + segObj.x2) * 0.5, my = (segObj.y1 + segObj.y2) * 0.5;
        const dx = segObj.x2 - segObj.x1, dy = segObj.y2 - segObj.y1;
        const len = Math.max(1e-4, Math.hypot(dx, dy));
        const nx = -dy / len, ny = dx / len, half = Math.max(90, len * 0.7);
        const pb = {
          type: 'duong',
          x1: mx - nx * half, y1: my - ny * half,
          x2: mx + nx * half, y2: my + ny * half,
          color: activeColor(), width: Math.max(1.8, activeWidth() * 0.85),
          perpBisectorRef: { kind: 'seg', objId: ensureGeomId(segObj), segIdx: 0, t1: -half, t2: half }
        };
        ensureGeomId(pb);
        list.push(pb);
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify('⊥ Đã dựng đường trung trực!');
      }));
      selMoreMenu.appendChild(mkItem('∥', 'Đánh dấu bằng nhau (| / ||)', () => {
        pushUndo(sid);
        const mx = (segObj.x1 + segObj.x2) * 0.5, my = (segObj.y1 + segObj.y2) * 0.5;
        const dx = segObj.x2 - segObj.x1, dy = segObj.y2 - segObj.y1;
        const len = Math.max(1e-4, Math.hypot(dx, dy));
        const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
        const cnt = (segObj._tickCount = ((segObj._tickCount || 0) % 2) + 1);
        const offsets = cnt === 1 ? [0] : [-3.5, 3.5];
        offsets.forEach((off) => {
          list.push({
            type: 'duong',
            x1: mx + ux * off - nx * 7, y1: my + uy * off - ny * 7,
            x2: mx + ux * off + nx * 7, y2: my + uy * off + ny * 7,
            color: segObj.color || activeColor(),
            width: Math.max(1.6, activeWidth() * 0.75)
          });
        });
        redrawSurface(sid);
        notify(`✓ Đã đánh dấu ${cnt} gạch bằng nhau trên đoạn!`);
      }));
    } else if (selObjs.length === 2 && geomPts.length === 2) {
      const [pa, pb] = geomPts;
      const p1Ref = { kind: 'diem', id: ensureGeomId(pa), x: pa.x, y: pa.y };
      const p2Ref = { kind: 'diem', id: ensureGeomId(pb), x: pb.x, y: pb.y };
      addGeomSep();
      selMoreMenu.appendChild(mkItem('📍', 'Dựng trung điểm', () => {
        pushUndo(sid);
        const midPt = {
          type: 'diem',
          x: (pa.x + pb.x) * 0.5, y: (pa.y + pb.y) * 0.5,
          text: nextPointLabel(list), color: activeColor(),
          midRef: [p1Ref, p2Ref]
        };
        ensureGeomId(midPt);
        list.push(midPt);
        redrawSurface(sid);
        notify('📍 Đã dựng trung điểm!');
      }));
      selMoreMenu.appendChild(mkItem('╱', 'Nối đoạn thẳng', () => {
        pushUndo(sid);
        const ln = { type: 'duong', x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, p1Ref, p2Ref, color: activeColor(), width: activeWidth() };
        ensureGeomId(ln);
        list.push(ln);
        redrawSurface(sid);
        notify('╱ Đã nối đoạn thẳng!');
      }));
      selMoreMenu.appendChild(mkItem('⟷', 'Đường thẳng qua 2 điểm (kéo dài)', () => {
        pushUndo(sid);
        const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.max(1e-4, Math.hypot(dx, dy));
        const ux = dx / len, uy = dy / len, ext = 90;
        const ln = {
          type: 'duong',
          x1: pa.x - ux * ext, y1: pa.y - uy * ext,
          x2: pb.x + ux * ext, y2: pb.y + uy * ext,
          lineThroughRef: { p1Ref, p2Ref, ext1: ext, ext2: ext },
          color: activeColor(), width: activeWidth()
        };
        ensureGeomId(ln);
        list.push(ln);
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify('⟷ Đã dựng đường thẳng qua 2 điểm (kéo 2 mút để chỉnh độ dài!)');
      }));
      selMoreMenu.appendChild(mkItem('⊥', 'Dựng đường trung trực', () => {
        pushUndo(sid);
        const mx = (pa.x + pb.x) * 0.5, my = (pa.y + pb.y) * 0.5;
        const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.max(1e-4, Math.hypot(dx, dy));
        const nx = -dy / len, ny = dx / len, half = Math.max(90, len * 0.7);
        const lineObj = {
          type: 'duong',
          x1: mx - nx * half, y1: my - ny * half,
          x2: mx + nx * half, y2: my + ny * half,
          color: activeColor(), width: Math.max(1.8, activeWidth() * 0.85),
          perpBisectorRef: { kind: 'pts', p1Ref, p2Ref, t1: -half, t2: half }
        };
        ensureGeomId(lineObj);
        list.push(lineObj);
        redrawSurface(sid);
        notify('⊥ Đã dựng đường trung trực!');
      }));
      selMoreMenu.appendChild(mkItem('⭕', `Đường tròn (Tâm ${pa.text || '#1'}, qua ${pb.text || '#2'})`, () => {
        createDynamicCircleFrom2Pts(sid, list, 'center_pt', p1Ref, p2Ref, activeColor(), activeWidth(), state.dashed);
      }));
      selMoreMenu.appendChild(mkItem('⭕', `Đường tròn (Đường kính ${pa.text || '#1'}${pb.text || '#2'})`, () => {
        createDynamicCircleFrom2Pts(sid, list, 'diam', p1Ref, p2Ref, activeColor(), activeWidth(), state.dashed);
      }));
    } else if (selObjs.length === 2 && geomSegs.length === 1 && geomPts.length === 1) {
      const segObj = geomSegs[0], ptObj = geomPts[0];
      const baseId = ensureGeomId(segObj);
      const ptRef = { kind: 'diem', id: ensureGeomId(ptObj), x: ptObj.x, y: ptObj.y };
      const dx = segObj.x2 - segObj.x1, dy = segObj.y2 - segObj.y1;
      const len = Math.max(1e-4, Math.hypot(dx, dy));
      const ux = dx / len, uy = dy / len, half = Math.max(110, len * 0.65);
      addGeomSep();
      selMoreMenu.appendChild(mkItem('∥', 'Dựng đường song song', () => {
        pushUndo(sid);
        const ln = {
          type: 'duong',
          x1: ptObj.x - ux * half, y1: ptObj.y - uy * half,
          x2: ptObj.x + ux * half, y2: ptObj.y + uy * half,
          color: activeColor(), width: Math.max(1.8, activeWidth() * 0.85),
          lineConstraintRef: { mode: 'parallel', baseObjId: baseId, baseSegIdx: 0, ptRef, t1: -half, t2: half }
        };
        ensureGeomId(ln);
        list.push(ln);
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify('∥ Đã dựng đường song song qua điểm!');
      }));
      selMoreMenu.appendChild(mkItem('⊥', 'Dựng đường vuông góc', () => {
        pushUndo(sid);
        const vx = -uy, vy = ux;
        const ln = {
          type: 'duong',
          x1: ptObj.x - vx * half, y1: ptObj.y - vy * half,
          x2: ptObj.x + vx * half, y2: ptObj.y + vy * half,
          color: activeColor(), width: Math.max(1.8, activeWidth() * 0.85),
          lineConstraintRef: { mode: 'perp', baseObjId: baseId, baseSegIdx: 0, ptRef, t1: -half, t2: half }
        };
        ensureGeomId(ln);
        list.push(ln);
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify('⊥ Đã dựng đường vuông góc qua điểm!');
      }));
      selMoreMenu.appendChild(mkItem('📐', 'Hạ đường cao (Chân vuông góc)', () => {
        pushUndo(sid);
        const l2 = dx * dx + dy * dy;
        const t = l2 > 1e-4 ? ((ptObj.x - segObj.x1) * dx + (ptObj.y - segObj.y1) * dy) / l2 : 0;
        const hx = segObj.x1 + t * dx, hy = segObj.y1 + t * dy;
        const hPt = { type: 'diem', x: hx, y: hy, text: nextPointLabel(list), color: activeColor(), footPerpRef: { baseObjId: baseId, baseSegIdx: 0, ptRef } };
        ensureGeomId(hPt);
        const hRef = { kind: 'diem', id: hPt.id, x: hx, y: hy };
        list.push(hPt);
        list.push({ type: 'duong', x1: ptObj.x, y1: ptObj.y, x2: hx, y2: hy, p1Ref: ptRef, p2Ref: hRef, color: activeColor(), width: Math.max(1.6, activeWidth() * 0.8), dashed: true });
        list.push({ type: 'but', isPolyline: true, points: [], color: activeColor(), width: 1.5, rightAngleRef: { baseObjId: baseId, baseSegIdx: 0, ptRef, footId: hPt.id } });
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify('📐 Đã hạ đường cao & ký hiệu vuông góc!');
      }));
    } else if (selObjs.length === 1 && (selObjs[0].type === 'tam_giac' || selObjs[0].type === 'to_trong_suot' || selObjs[0].type === 'hcn')) {
      const pObj = selObjs[0];
      const ensurePolyPts = (o) => {
        if (o.type === 'hcn' && !Array.isArray(o.points)) {
          o.points = [
            { x: o.x, y: o.y },
            { x: o.x + o.w, y: o.y },
            { x: o.x + o.w, y: o.y + o.h },
            { x: o.x, y: o.y + o.h }
          ];
          o.type = 'tam_giac';
          o.geomConstraint = o.geomConstraint || 'hinh_chu_nhat';
        }
      };
      const nV = pObj.type === 'hcn' ? 4 : (Array.isArray(pObj.points) ? pObj.points.length : 0);
      if (nV >= 3) {
        addGeomSep();
        for (let vi = 0; vi < Math.min(nV, 6); vi++) {
          const vLbl = (Array.isArray(pObj.vertexLabels) && pObj.vertexLabels[vi]) ? pObj.vertexLabels[vi] : `#${vi + 1}`;
          selMoreMenu.appendChild(mkItem('∠', `Phân giác góc ${vLbl}`, () => {
            pushUndo(sid);
            ensurePolyPts(pObj);
            const pid = ensureGeomId(pObj);
            const bis = {
              type: 'duong',
              x1: pObj.points[vi].x, y1: pObj.points[vi].y,
              x2: pObj.points[vi].x + 120, y2: pObj.points[vi].y,
              color: activeColor(), width: Math.max(1.8, activeWidth() * 0.85), dashed: true,
              bisectorRef: { kind: 'poly', objId: pid, vIdx: vi, len: 130 }
            };
            ensureGeomId(bis);
            list.push(bis);
            syncLinkedEndpoints(list);
            redrawSurface(sid);
            notify(`∠ Đã dựng phân giác góc ${vLbl} (kéo mút để chỉnh độ dài!)`);
          }));
        }
        if (nV === 3) {
          addGeomSep();
          for (let vi = 0; vi < 3; vi++) {
            const vLbl = (Array.isArray(pObj.vertexLabels) && pObj.vertexLabels[vi]) ? pObj.vertexLabels[vi] : `#${vi + 1}`;
            const oppSegIdx = (vi + 1) % 3;
            selMoreMenu.appendChild(mkItem('📐', `Đường cao từ đỉnh ${vLbl}`, () => {
              pushUndo(sid);
              ensurePolyPts(pObj);
              const pid = ensureGeomId(pObj);
              const V = pObj.points[vi];
              const A = pObj.points[oppSegIdx], B = pObj.points[(oppSegIdx + 1) % 3];
              const dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy;
              const t = l2 > 1e-4 ? ((V.x - A.x) * dx + (V.y - A.y) * dy) / l2 : 0;
              const hx = A.x + t * dx, hy = A.y + t * dy;
              const ptRef = { kind: 'poly', id: pid, vIdx: vi, x: V.x, y: V.y };
              const hPt = { type: 'diem', x: hx, y: hy, text: nextPointLabel(list), color: activeColor(), footPerpRef: { baseObjId: pid, baseSegIdx: oppSegIdx, ptRef } };
              ensureGeomId(hPt);
              const hRef = { kind: 'diem', id: hPt.id, x: hx, y: hy };
              list.push(hPt);
              list.push({ type: 'duong', x1: V.x, y1: V.y, x2: hx, y2: hy, p1Ref: ptRef, p2Ref: hRef, color: activeColor(), width: Math.max(1.6, activeWidth() * 0.8), dashed: true });
              list.push({ type: 'but', isPolyline: true, points: [], color: activeColor(), width: 1.5, rightAngleRef: { baseObjId: pid, baseSegIdx: oppSegIdx, ptRef, footId: hPt.id } });
              syncLinkedEndpoints(list);
              redrawSurface(sid);
              notify(`📐 Đã hạ đường cao từ đỉnh ${vLbl} & ký hiệu vuông góc!`);
            }));
            selMoreMenu.appendChild(mkItem('⎯', `Đường trung tuyến từ đỉnh ${vLbl}`, () => {
              pushUndo(sid);
              ensurePolyPts(pObj);
              const pid = ensureGeomId(pObj);
              const V = pObj.points[vi];
              const A = pObj.points[oppSegIdx], B = pObj.points[(oppSegIdx + 1) % 3];
              const mx = (A.x + B.x) * 0.5, my = (A.y + B.y) * 0.5;
              const ptRef = { kind: 'poly', id: pid, vIdx: vi, x: V.x, y: V.y };
              const mPt = { type: 'diem', x: mx, y: my, text: nextPointLabel(list), color: activeColor(), midSegRef: { objId: pid, segIdx: oppSegIdx } };
              ensureGeomId(mPt);
              const mRef = { kind: 'diem', id: mPt.id, x: mx, y: my };
              list.push(mPt);
              list.push({ type: 'duong', x1: V.x, y1: V.y, x2: mx, y2: my, p1Ref: ptRef, p2Ref: mRef, color: activeColor(), width: Math.max(1.6, activeWidth() * 0.8), dashed: true });
              syncLinkedEndpoints(list);
              redrawSurface(sid);
              notify(`⎯ Đã dựng đường trung tuyến từ đỉnh ${vLbl}!`);
            }));
          }
          addGeomSep();
          const triRefs = () => {
            ensurePolyPts(pObj);
            const pid = ensureGeomId(pObj);
            return [0, 1, 2].map((vIdx) => ({ kind: 'poly', id: pid, vIdx, x: pObj.points[vIdx].x, y: pObj.points[vIdx].y }));
          };
          selMoreMenu.appendChild(mkItem('⭕', 'Đường tròn nội tiếp', () => {
            createTriangleCircleFromRefs(sid, list, 'in', triRefs(), activeColor(), activeWidth(), state.dashed);
          }));
          selMoreMenu.appendChild(mkItem('⭕', 'Đường tròn ngoại tiếp', () => {
            createTriangleCircleFromRefs(sid, list, 'circum', triRefs(), activeColor(), activeWidth(), state.dashed);
          }));
          selMoreMenu.appendChild(mkItem('🏷️', 'Đổi tên các đỉnh (VD: A, B, C)', () => {
            ensurePolyPts(pObj);
            const cur = Array.isArray(pObj.vertexLabels) ? pObj.vertexLabels.join(', ') : 'A, B, C';
            const raw = prompt('Nhập tên 3 đỉnh cách nhau bởi dấu phẩy:', cur);
            if (raw === null) return;
            pushUndo(sid);
            pObj.vertexLabels = raw.split(',').map((s) => s.trim()).slice(0, 3);
            state.showLabels = true;
            redrawSurface(sid);
            notify('🏷️ Đã cập nhật nhãn các đỉnh!');
          }));
        }
      }
    } else if (selObjs.length === 2 && selObjs.some((o) => o.type === 'elip') && selObjs.some((o) => o.type === 'diem')) {
      const cir = selObjs.find((o) => o.type === 'elip');
      const pt = selObjs.find((o) => o.type === 'diem');
      addGeomSep();
      selMoreMenu.appendChild(mkItem('⌒', 'Dựng 2 tiếp tuyến cắt nhau', () => {
        const cx0 = cir.x + cir.w * 0.5, cy0 = cir.y + cir.h * 0.5, r0 = Math.abs(cir.w * 0.5);
        const d0 = Math.hypot(pt.x - cx0, pt.y - cy0);
        if (d0 <= r0 + 2) { notify('⚠️ Điểm phải nằm ngoài đường tròn!'); return; }
        pushUndo(sid);
        const cirId = ensureGeomId(cir);
        const ptRef = { kind: 'diem', id: ensureGeomId(pt), x: pt.x, y: pt.y };
        const baseAng = Math.atan2(pt.y - cy0, pt.x - cx0);
        const alpha = Math.acos(r0 / d0);
        const cPt = { type: 'diem', x: cx0, y: cy0, text: 'O', color: cir.color || activeColor() };
        ensureGeomId(cPt);
        cir.centerRef = { kind: 'diem', id: cPt.id, x: cx0, y: cy0 };
        list.push(cPt);
        [1, -1].forEach((side) => {
          const ang = baseAng + side * alpha;
          const tx = cx0 + r0 * Math.cos(ang), ty = cy0 + r0 * Math.sin(ang);
          const tPt = { type: 'diem', x: tx, y: ty, text: nextPointLabel(list), color: activeColor(), tangentPtRef: { circleId: cirId, ptRef, side } };
          ensureGeomId(tPt);
          const tRef = { kind: 'diem', id: tPt.id, x: tx, y: ty };
          list.push(tPt);
          list.push({ type: 'duong', x1: pt.x, y1: pt.y, x2: tx, y2: ty, p1Ref: ptRef, p2Ref: tRef, color: activeColor(), width: activeWidth() });
          list.push({ type: 'duong', x1: cx0, y1: cy0, x2: tx, y2: ty, p1Ref: { kind: 'diem', id: cPt.id, x: cx0, y: cy0 }, p2Ref: tRef, color: cir.color || activeColor(), width: 1.4, dashed: true });
        });
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify('⌒ Đã dựng 2 tiếp tuyến cắt nhau động!');
      }));
    } else if (selObjs.length === 2 && geomSegs.length === 2) {
      const [s1, s2] = geomSegs;
      addGeomSep();
      selMoreMenu.appendChild(mkItem('∠', 'Dựng đường phân giác', () => {
        const ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
        if (!ip) { notify('⚠️ Hai cạnh song song, không có phân giác!'); return; }
        pushUndo(sid);
        const bis = {
          type: 'duong', x1: ip.x, y1: ip.y, x2: ip.x + 120, y2: ip.y,
          color: activeColor(), width: Math.max(1.8, activeWidth() * 0.85), dashed: true,
          bisectorRef: { kind: 'segs', id1: ensureGeomId(s1), id2: ensureGeomId(s2), len: 130 }
        };
        ensureGeomId(bis);
        list.push(bis);
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify('∠ Đã dựng đường phân giác động!');
      }));
      selMoreMenu.appendChild(mkItem('◔', 'Ký hiệu góc (tự động 90°)', () => {
        const ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
        if (!ip) { notify('⚠️ Hai cạnh song song!'); return; }
        pushUndo(sid);
        const arcObj = {
          type: 'but', isPolyline: true, points: [],
          color: activeColor(), width: Math.max(1.6, activeWidth() * 0.75),
          angleArcRef: { kind: 'segs', id1: ensureGeomId(s1), id2: ensureGeomId(s2), r: 22 }
        };
        list.push(arcObj);
        syncLinkedEndpoints(list);
        redrawSurface(sid);
        notify('∠ Đã đặt ký hiệu góc động (tự chuyển vuông góc khi 90°)!');
      }));
    }
    if (geomPts.length === 3) {
      addGeomSep();
      const pt3Refs = () => geomPts.map((p) => ({ kind: 'diem', id: ensureGeomId(p), x: p.x, y: p.y }));
      selMoreMenu.appendChild(mkItem('⭕', 'Đường tròn nội tiếp (3 điểm)', () => {
        createTriangleCircleFromRefs(sid, list, 'in', pt3Refs(), activeColor(), activeWidth(), state.dashed);
      }));
      selMoreMenu.appendChild(mkItem('⭕', 'Đường tròn ngoại tiếp (3 điểm)', () => {
        createTriangleCircleFromRefs(sid, list, 'circum', pt3Refs(), activeColor(), activeWidth(), state.dashed);
      }));
    }

    const sep = document.createElement('div');
    sep.className = 'sel-more-sep';
    selMoreMenu.appendChild(sep);
    selMoreMenu.appendChild(mkItem('🗑', 'Xóa đối tượng', () => deleteSelected(), true));

    selMoreMenu.classList.remove('hidden');
    const br = selBtnMore.getBoundingClientRect();
    const mw = 220;
    const mh = selMoreMenu.offsetHeight || 280;
    const left = Math.max(8, Math.min(window.innerWidth - mw - 8, br.right - mw));
    let top = br.bottom + 8;
    if (top + mh > window.innerHeight - 10) {
      top = Math.max(10, br.top - mh - 8);
    }
    selMoreMenu.style.left = `${left}px`;
    selMoreMenu.style.top = `${top}px`;
  }

  if (selBtnMore) {
    selBtnMore.addEventListener('click', (e) => {
      e.stopPropagation();
      openSelMoreMenu();
    });
  }
  document.addEventListener('pointerdown', (e) => {
    if (selMoreMenu && !selMoreMenu.classList.contains('hidden')) {
      if (!selMoreMenu.contains(e.target) && e.target !== selBtnMore) {
        closeSelMoreMenu();
      }
    }
  });

  function collectSelectedPointTargets(sid) {
    const list = state.annots[sid] || [];
    const targets = [];
    const seen = new Set();
    for (const idx of state.selectedIndices) {
      const obj = list[idx];
      if (!obj || obj.hidden || obj.type !== 'diem') continue;
      const id = ensureGeomId(obj);
      const key = 'diem:' + id;
      if (seen.has(key)) continue;
      seen.add(key);
      const isConstrained = Boolean(obj.onObjRef || obj.intersectRef || obj.footPerpRef || obj.midSegRef || (Array.isArray(obj.midRef) && obj.midRef.length === 2));
      const hasLinks = list.some((o) => o && ((o.p1Ref && o.p1Ref.id === id) || (o.p2Ref && o.p2Ref.id === id) || (o.centerRef && o.centerRef.id === id)));
      const desc = obj.onObjRef
        ? 'Trượt trên đối tượng'
        : (obj.intersectRef ? 'Giao điểm' : ((obj.midSegRef || (Array.isArray(obj.midRef) && obj.midRef.length === 2)) ? 'Trung điểm' : (hasLinks ? 'Đang nối đường' : 'Tự do')));
      targets.push({
        key,
        kind: 'diem',
        objIdx: idx,
        id,
        label: (obj.text || obj.label) ? `Điểm ${obj.text || obj.label}` : `Điểm #${targets.length + 1}`,
        desc,
        x: obj.x,
        y: obj.y,
        priority: isConstrained ? 3 : (hasLinks ? 2 : 1),
        ref: { kind: 'diem', id, x: obj.x, y: obj.y }
      });
    }
    if (Array.isArray(state.selectedVertices)) {
      for (const sv of state.selectedVertices) {
        const pObj = list[sv.objIdx];
        if (!pObj || pObj.hidden) continue;
        if (Array.isArray(pObj.points)) {
          const vIdx = typeof sv.role === 'number' ? sv.role : -1;
          if (vIdx < 0 || !pObj.points[vIdx]) continue;
          const id = ensureGeomId(pObj);
          const key = `poly:${id}:${vIdx}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const pt = pObj.points[vIdx];
          const vLbl = (Array.isArray(pObj.vertexLabels) && pObj.vertexLabels[vIdx]) ? pObj.vertexLabels[vIdx] : `#${vIdx + 1}`;
          targets.push({
            key,
            kind: 'poly',
            objIdx: sv.objIdx,
            vIdx,
            id,
            label: `Đỉnh ${vLbl}`,
            desc: pObj.geomConstraint ? 'Đỉnh ràng buộc' : 'Đỉnh đa giác',
            x: pt.x,
            y: pt.y,
            priority: pObj.geomConstraint ? 3 : 2,
            ref: { kind: 'poly', id, vIdx, x: pt.x, y: pt.y }
          });
        } else if ((pObj.type === 'duong' || pObj.type === 'mui_ten') && (sv.role === 'p1' || sv.role === 'p2')) {
          const id = ensureGeomId(pObj);
          const key = `line:${id}:${sv.role}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const lx = sv.role === 'p1' ? pObj.x1 : pObj.x2;
          const ly = sv.role === 'p1' ? pObj.y1 : pObj.y2;
          targets.push({
            key,
            kind: 'line_end',
            objIdx: sv.objIdx,
            role: sv.role,
            id,
            label: `Đầu mút #${targets.length + 1}`,
            desc: 'Đầu mút đoạn/vectơ',
            x: lx,
            y: ly,
            priority: 1,
            ref: { kind: 'line_end', id, role: sv.role, x: lx, y: ly }
          });
        }
      }
    }
    return targets;
  }

  function promptMergeTarget(sid) {
    const targets = collectSelectedPointTargets(sid);
    if (targets.length < 2) {
      notify('⚠️ Hãy chọn ít nhất 2 điểm (bật ☑ Chọn nhiều rồi chạm các điểm) để gộp!');
      return false;
    }
    const sorted = [...targets].sort((a, b) => b.priority - a.priority);
    showGeomSubmenu([
      ...sorted.map((t) => ({
        label: `${t.priority >= 3 ? '⭐' : '•'} Gộp vào ${t.label} (${t.desc})`,
        action: () => {
          if (geomSubmenu) geomSubmenu.classList.add('hidden');
          mergeSelectedPoints(sid, t.key);
        }
      })),
      {
        label: '✕ Hủy',
        action: () => { if (geomSubmenu) geomSubmenu.classList.add('hidden'); }
      }
    ]);
    notify('🔗 Hãy chọn điểm đích để gộp các điểm còn lại vào!');
    return true;
  }

  function mergeSelectedPoints(sid, targetKey = null) {
    const list = state.annots[sid] || [];
    const targets = collectSelectedPointTargets(sid);
    if (targets.length < 2) {
      notify('⚠️ Hãy chọn ít nhất 2 điểm (bật ☑ Chọn nhiều rồi chạm các điểm) để gộp!');
      return false;
    }
    let anchorIdx = targetKey ? targets.findIndex((t) => t.key === targetKey) : -1;
    if (anchorIdx < 0) {
      targets.sort((a, b) => b.priority - a.priority);
      anchorIdx = 0;
    }
    const anchor = targets[anchorIdx];
    pushUndo(sid);
    if (anchor.kind === 'line_end') {
      const lbl = nextPointLabel();
      const newPt = { type: 'diem', x: anchor.x, y: anchor.y, text: lbl, color: activeColor() };
      ensureGeomId(newPt);
      list.push(newPt);
      anchor.ref = { kind: 'diem', id: newPt.id, x: newPt.x, y: newPt.y };
      const lineObj = list[anchor.objIdx];
      if (lineObj) lineObj[anchor.role + 'Ref'] = { ...anchor.ref };
    }

    const removedDiemIds = new Set();
    for (let i = 0; i < targets.length; i++) {
      if (i === anchorIdx) continue;
      const t = targets[i];
      if (t.kind === 'line_end') {
        const lineObj = list[t.objIdx];
        if (lineObj) lineObj[t.role + 'Ref'] = { ...anchor.ref };
      } else if (t.kind === 'diem') {
        removedDiemIds.add(t.id);
        for (const obj of list) {
          if (!obj) continue;
          if (obj.p1Ref && obj.p1Ref.id === t.id) obj.p1Ref = { ...anchor.ref };
          if (obj.p2Ref && obj.p2Ref.id === t.id) obj.p2Ref = { ...anchor.ref };
          if (obj.centerRef && obj.centerRef.id === t.id) obj.centerRef = { ...anchor.ref };
          if (Array.isArray(obj.midRef)) {
            if (obj.midRef[0] && obj.midRef[0].id === t.id) obj.midRef[0] = { ...anchor.ref };
            if (obj.midRef[1] && obj.midRef[1].id === t.id) obj.midRef[1] = { ...anchor.ref };
          }
        }
      } else if (t.kind === 'poly') {
        const pObj = list[t.objIdx];
        if (pObj) {
          NKInkEngine.updateObjectVertex(pObj, t.vIdx, anchor.x, anchor.y);
          for (const obj of list) {
            if (!obj) continue;
            if (obj.p1Ref && obj.p1Ref.kind === 'poly' && obj.p1Ref.id === t.id && obj.p1Ref.vIdx === t.vIdx) obj.p1Ref = { ...anchor.ref };
            if (obj.p2Ref && obj.p2Ref.kind === 'poly' && obj.p2Ref.id === t.id && obj.p2Ref.vIdx === t.vIdx) obj.p2Ref = { ...anchor.ref };
            if (obj.centerRef && obj.centerRef.kind === 'poly' && obj.centerRef.id === t.id && obj.centerRef.vIdx === t.vIdx) obj.centerRef = { ...anchor.ref };
          }
        }
      }
    }

    if (removedDiemIds.size > 0) {
      state.annots[sid] = list.filter((o) => !(o && o.type === 'diem' && removedDiemIds.has(o.id)));
    }
    syncLinkedEndpoints(state.annots[sid]);
    state.selectedIndices = [];
    state.selectedVertices = [];
    state.hideSelectionBoxForVertex = false;
    if (surfaces[sid]) {
      surfaces[sid].pickedPoints = [];
      surfaces[sid].activeVertexHighlight = null;
      redrawActiveLayer(sid);
    }
    redrawSurface(sid);
    notify(anchor.priority >= 3
      ? `🔗 Đã gộp ${targets.length} điểm vào ${anchor.label} (${anchor.desc})!`
      : `🔗 Đã gộp ${targets.length} điểm vào ${anchor.label}!`);
    return true;
  }

  function expandSelectionWithGroups(list, indices) {
    const idxSet = new Set(indices);
    const gids = new Set();
    for (const i of indices) {
      const o = list[i];
      if (o && o.groupId) gids.add(o.groupId);
    }
    if (gids.size > 0) {
      list.forEach((o, i) => {
        if (o && !o.hidden && o.groupId && gids.has(o.groupId)) idxSet.add(i);
      });
    }
    return Array.from(idxSet).sort((a, b) => a - b);
  }

  function groupSelectedObjects(sid) {
    const list = state.annots[sid] || [];
    const valid = state.selectedIndices.filter((i) => list[i] && !list[i].hidden);
    if (valid.length < 2) return;
    pushUndo(sid);
    const gid = 'grp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    valid.forEach((i) => { list[i].groupId = gid; });
    state.selectedIndices = expandSelectionWithGroups(list, valid);
    redrawSurface(sid);
    notify(`🧩 Đã gộp ${valid.length} hình thành 1 nhóm!`);
  }

  function ungroupSelectedObjects(sid) {
    const list = state.annots[sid] || [];
    const gids = new Set(state.selectedIndices.map((i) => list[i] && list[i].groupId).filter(Boolean));
    if (gids.size === 0) return;
    pushUndo(sid);
    let cnt = 0;
    list.forEach((o) => {
      if (o && o.groupId && gids.has(o.groupId)) {
        delete o.groupId;
        cnt++;
      }
    });
    redrawSurface(sid);
    notify(`🔓 Đã bỏ gộp ${cnt} hình!`);
  }

  function updateSelectionQuickBar(sid) {
    if (!selQuickBar) return;
    if (activeSid() !== sid) {
      selQuickBar.classList.add('hidden');
      return;
    }
    const ptTargets = collectSelectedPointTargets(sid);
    const canMergePts = ptTargets.length >= 2;
    const hasNormalSel = state.selectedIndices.length > 0 && !state.hideSelectionBoxForVertex;
    if (!canMergePts && !hasNormalSel) {
      selQuickBar.classList.add('hidden');
      return;
    }
    const list = state.annots[sid] || [];
    const surf = surfaces[sid];
    if (!surf || !surf.inkCanvas) {
      selQuickBar.classList.add('hidden');
      return;
    }

    selQuickBar.querySelectorAll('.sel-merge-choice, .sel-force-action, .sel-group-action').forEach((el) => el.remove());
    if (state.selectedIndices.length === 1) {
      const sObj = list[state.selectedIndices[0]];
      if (sObj && !sObj.hidden && (sObj.type === 'diem' || sObj.type === 'duong' || sObj.type === 'mui_ten' || sObj.type === 'chu')) {
        const bRename = document.createElement('button');
        bRename.type = 'button';
        bRename.className = 'sel-qbtn sel-force-action';
        bRename.style.background = '#0F766E';
        bRename.textContent = '✏️ Đổi tên';
        bRename.title = 'Đổi tên nhãn (hoặc để trống để ẩn nhãn)';
        bRename.addEventListener('click', () => {
          const curName = sObj.text || '';
          const nextName = prompt('Nhập tên nhãn mới (để trống để ẩn):', curName);
          if (nextName === null) return;
          pushUndo(sid);
          sObj.text = nextName.trim();
          if (sObj.text) state.showLabels = true;
          redrawSurface(sid);
          notify(sObj.text ? `🏷 Đã đổi nhãn thành "${sObj.text}"` : '🏷 Đã ẩn nhãn');
        });
        selQuickBar.insertBefore(bRename, selBtnDashed || selQuickBar.firstChild);
      }
      const unlabeledPts = state.selectedIndices.map((idx) => list[idx]).filter((o) => o && !o.hidden && o.type === 'diem' && !o.text);
      if (unlabeledPts.length > 0) {
        const bAutoLbl = document.createElement('button');
        bAutoLbl.type = 'button';
        bAutoLbl.className = 'sel-qbtn sel-force-action';
        bAutoLbl.style.background = '#0D9488';
        bAutoLbl.textContent = unlabeledPts.length > 1 ? `🏷️ Gán nhãn (${unlabeledPts.length})` : '🏷️ Gán nhãn';
        bAutoLbl.title = 'Tự động đặt nhãn A, B, C... cho các điểm chưa có nhãn';
        bAutoLbl.addEventListener('click', () => {
          pushUndo(sid);
          state.showLabels = true;
          const assigned = [];
          unlabeledPts.forEach((pt) => {
            pt.text = nextPointLabel(list);
            assigned.push(pt.text);
          });
          redrawSurface(sid);
          notify(`🏷️ Đã gán nhãn: ${assigned.join(', ')}`);
        });
        selQuickBar.insertBefore(bAutoLbl, selBtnDashed || selQuickBar.firstChild);
      }
    }
    const waveSelObj = state.selectedIndices.map((idx) => list[idx]).find((o) => o && !o.hidden && o.waveGroupId);
    if (waveSelObj) {
      const wgId = waveSelObj.waveGroupId;
      const bAddWave = document.createElement('button');
      bAddWave.type = 'button';
      bAddWave.className = 'sel-qbtn sel-force-action';
      bAddWave.style.background = '#0F766E';
      bAddWave.style.borderColor = '#5EEAD4';
      bAddWave.textContent = '➕ Thêm vân';
      bAddWave.title = 'Thêm 1 cặp vân hyperbol đối xứng hai bên';
      bAddWave.addEventListener('click', () => {
        pushUndo(sid);
        const grp = list.filter((o) => o && !o.hidden && o.waveGroupId === wgId);
        const axisObj = grp.find((o) => o.waveRole === 'axis');
        const bisObj = grp.find((o) => o.waveRole === 'bisector');
        const hyps = grp.filter((o) => o.waveRole === 'hyperbola' && o.waveParams);
        const cx = axisObj ? (axisObj.x1 + axisObj.x2) * 0.5 : (hyps[0] ? hyps[0].waveParams.cx : 200);
        const cy = axisObj ? axisObj.y1 : (hyps[0] ? hyps[0].waveParams.cy : 200);
        const dHalf = axisObj ? Math.abs(axisObj.x2 - axisObj.x1) * 0.5 : 185;
        const maxOrder = hyps.length ? Math.max(...hyps.map((h) => h.waveOrder || 0.5)) : 0;
        const nextOrder = +(maxOrder + 0.5).toFixed(1);
        const refH = hyps.find((h) => h.waveOrder > 0);
        let unit = refH ? (refH.waveParams.a / refH.waveOrder) : 60;
        if (nextOrder * unit > dHalf - 10) {
          unit = Math.max(4, (dHalf - 10) / nextOrder);
          for (const h of grp) {
            if (h.waveRole === 'hyperbola' && h.waveParams) {
              h.waveParams.cx = cx; h.waveParams.cy = cy;
              h.waveParams.a = h.waveOrder * unit;
              h.points = NKInkEngine.buildWaveHyperbolaPoints(cx, cy, h.waveParams.sign, h.waveParams.a, h.waveParams.b, h.waveParams.maxY);
            } else if (h.waveRole === 'intersect_dot') {
              h.y = cy;
              h.x = h.waveOrder === 0 ? cx : cx + (h.waveSign || 0) * (h.waveOrder * unit);
            }
          }
        }
        const newA = nextOrder * unit;
        const newB = Math.max(18, Math.sqrt(Math.max(64, dHalf * dHalf - newA * newA)));
        const minPrevY = hyps.length ? Math.min(...hyps.map((h) => h.waveParams.maxY || 120)) : 160;
        const newMaxY = Math.max(85, minPrevY - 14);
        const bisDashed = bisObj ? Boolean(bisObj.dashed) : false;
        const isHalf = Math.round(nextOrder * 2) % 2 === 1;
        const dashed = isHalf ? !bisDashed : bisDashed;
        const lineCol = (axisObj && axisObj.color) || (refH && refH.color) || activeColor();
        const lineW = dashed ? 1.6 : 1.8;
        [1, -1].forEach((sign) => {
          const pts = NKInkEngine.buildWaveHyperbolaPoints(cx, cy, sign, newA, newB, newMaxY);
          list.push({
            type: 'but',
            points: pts,
            isPolyline: true,
            color: lineCol,
            width: lineW,
            dashed,
            waveGroupId: wgId,
            waveRole: 'hyperbola',
            waveOrder: nextOrder,
            waveSign: sign,
            waveParams: { cx, cy, sign, a: newA, b: newB, maxY: newMaxY, dHalf }
          });
          list.push({
            type: 'diem',
            x: cx + sign * newA,
            y: cy,
            color: '#FACC15',
            radius: 4.5,
            waveGroupId: wgId,
            waveRole: 'intersect_dot',
            waveOrder: nextOrder,
            waveSign: sign
          });
        });
        redrawSurface(sid);
        notify(`➕ Đã thêm cặp vân bậc ${nextOrder}`);
      });
      selQuickBar.appendChild(bAddWave);

      const bRemWave = document.createElement('button');
      bRemWave.type = 'button';
      bRemWave.className = 'sel-qbtn sel-force-action';
      bRemWave.style.background = '#B45309';
      bRemWave.style.borderColor = '#FCD34D';
      bRemWave.textContent = '➖ Bớt vân';
      bRemWave.title = 'Xóa cặp vân hyperbol ngoài cùng';
      bRemWave.addEventListener('click', () => {
        const hyps = list.filter((o) => o && !o.hidden && o.waveGroupId === wgId && o.waveRole === 'hyperbola');
        if (!hyps.length) return;
        const maxOrder = Math.max(...hyps.map((h) => h.waveOrder || 0.5));
        if (hyps.length <= 2) {
          notify('⚠️ Cần giữ lại ít nhất 1 cặp vân!');
          return;
        }
        pushUndo(sid);
        for (let i = list.length - 1; i >= 0; i--) {
          const o = list[i];
          if (o && o.waveGroupId === wgId && (o.waveRole === 'hyperbola' || o.waveRole === 'intersect_dot') && o.waveOrder === maxOrder) {
            list.splice(i, 1);
          }
        }
        state.selectedIndices = state.selectedIndices.filter((idx) => idx < list.length);
        redrawSurface(sid);
        notify(`➖ Đã bớt cặp vân bậc ${maxOrder}`);
      });
      selQuickBar.appendChild(bRemWave);
    }
    const standingSelObj = state.selectedIndices.map((idx) => list[idx]).find((o) => o && !o.hidden && o.standingGroupId);
    if (standingSelObj) {
      const sgId = standingSelObj.standingGroupId;
      const updateStandingLoops = (delta) => {
        const grp = list.filter((o) => o && !o.hidden && o.standingGroupId === sgId);
        const axisObj = grp.find((o) => o.standingRole === 'axis');
        const wave1 = grp.find((o) => o.standingRole === 'wave1');
        const wave2 = grp.find((o) => o.standingRole === 'wave2');
        const wallL = grp.find((o) => o.standingRole === 'wall_l');
        const wallR = grp.find((o) => o.standingRole === 'wall_r');
        if (!axisObj || !axisObj.standingParams || !wave1 || !wave2) return;
        const sp = axisObj.standingParams;
        const minLoops = sp.mode === '1co1tu' ? 0.5 : 1;
        const nextLoops = Math.max(minLoops, Math.min(12.5, +(sp.loops + delta).toFixed(1)));
        if (nextLoops === sp.loops) {
          notify(delta < 0 ? '⚠️ Đã đạt số bó tối thiểu!' : '⚠️ Đã đạt số bó tối đa!');
          return;
        }
        pushUndo(sid);
        sp.loops = nextLoops;
        const xStart = wallL ? wallL.x1 : axisObj.x1;
        const xEnd = wallR ? wallR.x1 : axisObj.x2;
        const cy = axisObj.y1;
        let amp = sp.amp || 46;
        if (Array.isArray(wave1.points) && wave1.points.length) {
          let maxDy = 0;
          for (const p of wave1.points) {
            const d = Math.abs(p.y - cy);
            if (d > maxDy) maxDy = d;
          }
          if (maxDy > 2) amp = maxDy;
        }
        sp.amp = amp;
        const steps = Math.max(96, Math.round(nextLoops * 32));
        const pts1 = [], pts2 = [];
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = xStart + t * (xEnd - xStart);
          const dy = Math.sin(t * Math.PI * nextLoops) * amp;
          pts1.push({ x, y: cy - dy });
          pts2.push({ x, y: cy + dy });
        }
        wave1.points = pts1;
        wave2.points = pts2;

        // Cập nhật lại các điểm nút trên trục
        const nodeColor = (grp.find((o) => o.standingRole === 'node') || {}).color || axisObj.color;
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i] && list[i].standingGroupId === sgId && list[i].standingRole === 'node') {
            list.splice(i, 1);
          }
        }
        const nCount = sp.mode === '1co1tu' ? (Math.floor(nextLoops) + 1) : (Math.round(nextLoops) + 1);
        for (let k = 0; k < nCount; k++) {
          list.push({
            type: 'diem',
            x: xStart + (k / nextLoops) * (xEnd - xStart),
            y: cy,
            text: '',
            color: nodeColor,
            standingGroupId: sgId,
            standingRole: 'node'
          });
        }
        state.selectedIndices = [];
        for (let i = 0; i < list.length; i++) {
          if (list[i] && !list[i].hidden && list[i].standingGroupId === sgId) {
            state.selectedIndices.push(i);
          }
        }
        redrawSurface(sid);
        notify(`〰️ Sóng dừng: ${nextLoops} bó sóng`);
      };

      const bAddBo = document.createElement('button');
      bAddBo.type = 'button';
      bAddBo.className = 'sel-qbtn sel-force-action';
      bAddBo.style.background = '#0F766E';
      bAddBo.style.borderColor = '#5EEAD4';
      bAddBo.textContent = '➕ Thêm bó';
      bAddBo.title = 'Tăng thêm 1 bó sóng dừng';
      bAddBo.addEventListener('click', () => updateStandingLoops(1));
      selQuickBar.appendChild(bAddBo);

      const bRemBo = document.createElement('button');
      bRemBo.type = 'button';
      bRemBo.className = 'sel-qbtn sel-force-action';
      bRemBo.style.background = '#B45309';
      bRemBo.style.borderColor = '#FCD34D';
      bRemBo.textContent = '➖ Bớt bó';
      bRemBo.title = 'Giảm đi 1 bó sóng dừng';
      bRemBo.addEventListener('click', () => updateStandingLoops(-1));
      selQuickBar.appendChild(bRemBo);
    }
    if (ptTargets.length === 2) {
      const t1 = ptTargets[0], t2 = ptTargets[1];
      if (t1.ref && t2.ref) {
        const bMid = document.createElement('button');
        bMid.type = 'button';
        bMid.className = 'sel-qbtn sel-force-action';
        bMid.style.background = '#0369A1';
        bMid.style.borderColor = '#7DD3FC';
        bMid.textContent = '📍 Trung điểm';
        bMid.addEventListener('click', () => {
          pushUndo(sid);
          const midPt = {
            type: 'diem',
            x: (t1.x + t2.x) * 0.5,
            y: (t1.y + t2.y) * 0.5,
            text: '',
            color: activeColor(),
            midRef: [{ ...t1.ref }, { ...t2.ref }]
          };
          ensureGeomId(midPt);
          list.push(midPt);
          state.selectedIndices = [list.length - 1];
          state.selectedVertices = [];
          redrawSurface(sid);
          notify('📍 Đã dựng trung điểm!');
        });
        selQuickBar.insertBefore(bMid, selBtnDashed || selQuickBar.firstChild);

        const bSymPt = document.createElement('button');
        bSymPt.type = 'button';
        bSymPt.className = 'sel-qbtn sel-force-action';
        bSymPt.style.background = '#6D28D9';
        bSymPt.style.borderColor = '#C4B5FD';
        bSymPt.textContent = '🎯 Đối xứng (#1 qua #2)';
        bSymPt.addEventListener('click', () => {
          if (t1.kind === 'diem' && t2.kind === 'diem' && list[t1.objIdx] && list[t2.objIdx]) {
            applyDynamicSymmetry(sid, [t1.objIdx], 'point', list[t2.objIdx], null);
          } else {
            pushUndo(sid);
            const symPt = {
              type: 'diem',
              x: 2 * t2.x - t1.x,
              y: 2 * t2.y - t1.y,
              text: '',
              color: activeColor(),
              symRef: [{ ...t1.ref }, { ...t2.ref }]
            };
            ensureGeomId(symPt);
            list.push(symPt);
            state.selectedIndices = [list.length - 1];
            state.selectedVertices = [];
            redrawSurface(sid);
          }
          notify('🎯 Đã dựng điểm đối xứng động (#1 qua #2)!');
        });
        selQuickBar.insertBefore(bSymPt, selBtnDashed || selQuickBar.firstChild);
      }
      const commonCir = findCommonCircleForPoints(list, t1, t2, t1.ref, t2.ref);
      if (commonCir) {
        const bArc = document.createElement('button');
        bArc.type = 'button';
        bArc.className = 'sel-qbtn sel-force-action';
        bArc.style.background = '#0F766E';
        bArc.style.borderColor = '#5EEAD4';
        bArc.textContent = '↪ Cung quét (ĐTLG)';
        bArc.addEventListener('click', () => createCircleSweepArc(sid, commonCir, t1.ref, t2.ref));
        selQuickBar.insertBefore(bArc, selBtnDashed || selQuickBar.firstChild);
      }
    }
    const selVecs = hasNormalSel
      ? state.selectedIndices.map((idx) => list[idx]).filter((o) => o && !o.hidden && o.type === 'mui_ten')
      : [];
    const singleSelObj = hasNormalSel && state.selectedIndices.length === 1 ? list[state.selectedIndices[0]] : null;
    const isSingleCenterShape = Boolean(
      singleSelObj && !singleSelObj.hidden && (
        singleSelObj.type === 'elip' ||
        (singleSelObj.type === 'hcn' && !singleSelObj.isSinCosGraph && !singleSelObj.isTimeAxisDDH && !singleSelObj.isPendulum && !singleSelObj.isSpringOscillator && !singleSelObj.isNewtonLab && !singleSelObj.isProjectileLab && !singleSelObj.isDynamicsLab) ||
        ((singleSelObj.type === 'tam_giac' || singleSelObj.type === 'to_trong_suot') && Array.isArray(singleSelObj.points) && singleSelObj.points.length >= 3 && !singleSelObj.onSlopeBlockRef)
      )
    );
    const alreadyHasCenter = isSingleCenterShape && (
      (singleSelObj.type === 'elip' && singleSelObj.centerRef && resolvePointRef(list, singleSelObj.centerRef)) ||
      (singleSelObj.id && list.some((o) => o && !o.hidden && o.type === 'diem' && o.shapeCenterRef && o.shapeCenterRef.hostId === singleSelObj.id))
    );
    if (isSingleCenterShape && !alreadyHasCenter) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sel-qbtn sel-force-action';
      b.style.background = '#0F766E';
      b.style.borderColor = '#5EEAD4';
      b.textContent = (singleSelObj.type === 'tam_giac' && singleSelObj.points && singleSelObj.points.length === 3) ? '⊙ Tạo trọng tâm' : '⊙ Tạo điểm tâm';
      b.addEventListener('click', () => createShapeCenterPoint(sid, singleSelObj));
      selQuickBar.insertBefore(b, selBtnDashed || selQuickBar.firstChild);
    }
    if (singleSelObj && !singleSelObj.hidden && (singleSelObj.isSpringOscillator || singleSelObj.isPendulum || singleSelObj.isSinCosGraph || singleSelObj.isNewtonLab || singleSelObj.isProjectileLab || singleSelObj.isDynamicsLab || singleSelObj.isMeasurementLab || singleSelObj.isKinematicsLab || singleSelObj.isOscWaveLab || singleSelObj.isVL12Lab)) {
      const bCtrl = document.createElement('button');
      bCtrl.type = 'button';
      bCtrl.className = 'sel-qbtn sel-force-action';
      bCtrl.style.background = '#0284C7';
      bCtrl.style.borderColor = '#7DD3FC';
      bCtrl.textContent = '🎛️ Điều khiển';
      bCtrl.addEventListener('click', () => {
        openPhysCtrlPanel(sid, singleSelObj);
        state.selectedIndices = [];
        updateSelectionToolbar();
        redrawSurface(sid);
      });
      selQuickBar.insertBefore(bCtrl, selBtnDashed || selQuickBar.firstChild);
    }
    if (singleSelObj && !singleSelObj.hidden && (singleSelObj.isDynamicsLab || singleSelObj.isNewtonLab)) {
      const bTpl = document.createElement('button');
      bTpl.type = 'button';
      bTpl.className = 'sel-qbtn sel-force-action';
      bTpl.style.background = '#0F766E';
      bTpl.style.borderColor = '#5EEAD4';
      bTpl.textContent = '📝 Mẫu bài làm';
      bTpl.title = 'Chèn mẫu bài làm Định luật II Newton (chọn Oxy, chiếu Ox, Oy)';
      bTpl.addEventListener('click', () => {
        ensureStacks(sid);
        pushUndo(sid);
        const simId = singleSelObj.simId || '';
        const mode = singleSelObj.mode || '';
        const ang = Number(singleSelObj.angle || 0);
        let tplText = '';
        if (simId === 'dyn_incline') {
          tplText = [
            'Chọn hệ trục tọa độ Oxy (Ox dọc mặt nghiêng, Oy vuông góc).',
            'Áp dụng định luật II Newton:',
            '$\\vec{P} + \\vec{N} + \\vec{F}_{mst} = m\\vec{a}\\quad (*)$',
            'Chiếu $(*)$ lên $Oy$: $N - P\\cos\\alpha = 0 \\Rightarrow N = P\\cos\\alpha$',
            'Chiếu $(*)$ lên $Ox$: $P\\sin\\alpha - F_{mst} = ma$'
          ].join('\n');
        } else if (simId === 'dyn_horizontal') {
          if (mode === 'release') {
            tplText = [
              'Chọn hệ trục tọa độ Oxy như hình vẽ.',
              'Áp dụng định luật II Newton:',
              '$\\vec{F}_{mst} + \\vec{P} + \\vec{N} = m\\vec{a}\\quad (*)$',
              'Chiếu $(*)$ lên $Oy$: $N = P$',
              'Chiếu $(*)$ lên $Ox$: $-F_{mst} = ma$'
            ].join('\n');
          } else if (mode === 'pull_up' || ang > 0.5) {
            tplText = [
              'Chọn hệ trục tọa độ Oxy như hình vẽ.',
              'Áp dụng định luật II Newton:',
              '$\\vec{F} + \\vec{F}_{mst} + \\vec{P} + \\vec{N} = m\\vec{a}\\quad (*)$',
              'Chiếu $(*)$ lên $Oy$: $N + F\\sin\\beta - P = 0 \\Rightarrow N = P - F\\sin\\beta$',
              'Chiếu $(*)$ lên $Ox$: $F\\cos\\beta - F_{mst} = ma$'
            ].join('\n');
          } else if (mode === 'push_down' || ang < -0.5) {
            tplText = [
              'Chọn hệ trục tọa độ Oxy như hình vẽ.',
              'Áp dụng định luật II Newton:',
              '$\\vec{F} + \\vec{F}_{mst} + \\vec{P} + \\vec{N} = m\\vec{a}\\quad (*)$',
              'Chiếu $(*)$ lên $Oy$: $N - F\\sin|\\beta| - P = 0 \\Rightarrow N = P + F\\sin|\\beta|$',
              'Chiếu $(*)$ lên $Ox$: $F\\cos|\\beta| - F_{mst} = ma$'
            ].join('\n');
          } else if (mode === 'multi') {
            tplText = [
              'Chọn hệ trục tọa độ Oxy như hình vẽ.',
              'Áp dụng định luật II Newton:',
              '$\\vec{F}_1 + \\vec{F}_2 + \\vec{F}_{mst} + \\vec{P} + \\vec{N} = m\\vec{a}\\quad (*)$',
              'Chiếu $(*)$ lên $Oy$: $N - P + F_{1y} + F_{2y} = 0$',
              'Chiếu $(*)$ lên $Ox$: $F_{1x} + F_{2x} - F_{mst} = ma$'
            ].join('\n');
          } else {
            tplText = [
              'Chọn hệ trục tọa độ Oxy như hình vẽ.',
              'Áp dụng định luật II Newton:',
              '$\\vec{F} + \\vec{F}_{mst} + \\vec{P} + \\vec{N} = m\\vec{a}\\quad (*)$',
              'Chiếu $(*)$ lên $Oy$: $N = P$',
              'Chiếu $(*)$ lên $Ox$: $F - F_{mst} = ma$'
            ].join('\n');
          }
        } else {
          tplText = [
            'Chọn hệ trục tọa độ Oxy như hình vẽ.',
            'Áp dụng định luật II Newton:',
            '$\\vec{F} + \\vec{F}_{ms} + \\vec{P} + \\vec{N} = m\\vec{a}\\quad (*)$',
            'Chiếu $(*)$ lên $Oy$: $N = P$',
            'Chiếu $(*)$ lên $Ox$: $F - F_{ms} = ma$'
          ].join('\n');
        }
        const isDarkBoard = sid === 'board' && (state.boardTheme === 'green' || state.boardTheme === 'black');
        const col = isDarkBoard ? '#F8FAFC' : '#0F172A';
        const tx = Math.round((singleSelObj.x || 80) + 32);
        const ty = Math.round((singleSelObj.y || 90) + 46);
        list.push({
          type: 'chu',
          x: tx,
          y: ty,
          text: tplText,
          color: col,
          fontSize: 18
        });
        state.selectedIndices = [list.length - 1];
        setTool('chon');
        updateSelectionToolbar();
        redrawSurface(sid);
        notify('📝 Đã tạo mẫu bài làm Định luật II Newton (chạm đúp để sửa, kéo để di chuyển)!');
      });
      selQuickBar.insertBefore(bTpl, selBtnDashed || selQuickBar.firstChild);
    }
    if (state.selectedIndices.length > 0 && state.selectedIndices.some((idx) => list[idx] && !list[idx].hidden)) {
      const bHideObj = document.createElement('button');
      bHideObj.type = 'button';
      bHideObj.className = 'sel-qbtn sel-force-action';
      bHideObj.style.background = '#475569';
      bHideObj.style.borderColor = '#94A3B8';
      bHideObj.textContent = '🙈 Ẩn';
      bHideObj.title = 'Ẩn đối tượng này (vẫn giữ ràng buộc hình học; vào Dựng hình → Hiện/Ẩn để hiện lại)';
      bHideObj.addEventListener('click', () => {
        ensureStacks(sid);
        pushUndo(sid);
        state.selectedIndices.forEach((idx) => { if (list[idx]) list[idx].hidden = true; });
        state.selectedIndices = [];
        updateSelectionToolbar();
        redrawSurface(sid);
        notify('🙈 Đã ẩn đối tượng (ràng buộc hình học vẫn hoạt động bình thường).');
      });
      selQuickBar.insertBefore(bHideObj, selBtnDashed || selQuickBar.firstChild);
    }
    if (singleSelObj && !singleSelObj.hidden && singleSelObj.type === 'shape3d') {
      const add3DBtn = (txt, bg, bc, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sel-qbtn sel-force-action';
        b.style.background = bg;
        b.style.borderColor = bc;
        b.textContent = txt;
        b.addEventListener('click', fn);
        selQuickBar.insertBefore(b, selBtnDashed || selQuickBar.firstChild);
      };
      add3DBtn('✂ Tách nét', '#7C3AED', '#C4B5FD', () => {
        if (typeof NKInkEngine.explodeShape3D !== 'function') return;
        pushUndo(sid);
        const parts = NKInkEngine.explodeShape3D(singleSelObj);
        const idx3 = state.selectedIndices[0];
        list.splice(idx3, 1, ...parts);
        state.selectedIndices = [];
        redrawSurface(sid);
        notify('✂ Đã tách khối 3D thành các nét/điểm rời!');
      });
      add3DBtn(singleSelObj.show3DLabels !== false ? '🏷 Ẩn chữ' : '🏷 Hiện chữ', '#0F766E', '#5EEAD4', () => {
        pushUndo(sid);
        singleSelObj.show3DLabels = !(singleSelObj.show3DLabels !== false);
        redrawSurface(sid);
      });
      add3DBtn(singleSelObj.showAux !== false ? '👁 Ẩn SO/trục' : '👁 Hiện SO/trục', '#0F766E', '#5EEAD4', () => {
        pushUndo(sid);
        singleSelObj.showAux = !(singleSelObj.showAux !== false);
        redrawSurface(sid);
      });
      add3DBtn('▼ Cúi', '#0369A1', '#7DD3FC', () => {
        pushUndo(sid);
        singleSelObj.pitch = Math.max(-1.2, (singleSelObj.pitch !== undefined ? singleSelObj.pitch : 0.34) - 0.14);
        redrawSurface(sid);
      });
      add3DBtn('▲ Ngẩng', '#0369A1', '#7DD3FC', () => {
        pushUndo(sid);
        singleSelObj.pitch = Math.min(1.2, (singleSelObj.pitch !== undefined ? singleSelObj.pitch : 0.34) + 0.14);
        redrawSurface(sid);
      });
      add3DBtn('Xoay ▶', '#0369A1', '#7DD3FC', () => {
        pushUndo(sid);
        singleSelObj.yaw = (singleSelObj.yaw !== undefined ? singleSelObj.yaw : 0.42) + 0.22;
        redrawSurface(sid);
      });
      add3DBtn('◀ Xoay', '#0369A1', '#7DD3FC', () => {
        pushUndo(sid);
        singleSelObj.yaw = (singleSelObj.yaw !== undefined ? singleSelObj.yaw : 0.42) - 0.22;
        redrawSurface(sid);
      });
    }
    if (singleSelObj && !singleSelObj.hidden && (singleSelObj.type === 'hcn' || ((singleSelObj.type === 'tam_giac' || singleSelObj.type === 'to_trong_suot') && Array.isArray(singleSelObj.points) && singleSelObj.points.length >= 3))) {
      const selIdx0 = state.selectedIndices[0];
      const eIdx = (state.selectedEdge && state.selectedEdge.objIdx === selIdx0) ? state.selectedEdge.edgeIdx : 0;
      const _ensurePolyForEdge = (o) => {
        if (o.type === 'hcn') {
          o.points = [
            { x: o.x, y: o.y },
            { x: o.x + o.w, y: o.y },
            { x: o.x + o.w, y: o.y + o.h },
            { x: o.x, y: o.y + o.h }
          ];
          o.type = 'tam_giac';
          o.geomConstraint = o.geomConstraint || 'hinh_chu_nhat';
        }
      };
      const bEdgeDash = document.createElement('button');
      bEdgeDash.type = 'button';
      bEdgeDash.className = 'sel-qbtn sel-force-action';
      bEdgeDash.style.background = '#334155';
      bEdgeDash.style.borderColor = '#94A3B8';
      bEdgeDash.textContent = `┈ Đứt/Liền cạnh #${eIdx + 1}`;
      bEdgeDash.addEventListener('click', () => {
        pushUndo(sid);
        _ensurePolyForEdge(singleSelObj);
        if (!singleSelObj.edgeStyles) singleSelObj.edgeStyles = {};
        const cur = singleSelObj.edgeStyles[eIdx] || {};
        singleSelObj.edgeStyles[eIdx] = { ...cur, dashed: cur.dashed !== undefined ? !cur.dashed : !Boolean(singleSelObj.dashed) };
        redrawSurface(sid);
      });
      selQuickBar.insertBefore(bEdgeDash, selBtnDashed || selQuickBar.firstChild);

      const bEdgeCol = document.createElement('button');
      bEdgeCol.type = 'button';
      bEdgeCol.className = 'sel-qbtn sel-force-action';
      bEdgeCol.style.background = '#0F766E';
      bEdgeCol.style.borderColor = '#5EEAD4';
      bEdgeCol.textContent = `🎨 Màu cạnh #${eIdx + 1} ▾`;
      bEdgeCol.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const existingPop = document.getElementById('SelEdgeColorPopover');
        if (existingPop) { existingPop.remove(); return; }
        const pop = document.createElement('div');
        pop.id = 'SelEdgeColorPopover';
        pop.style.cssText = 'position:fixed;z-index:600;display:flex;align-items:center;gap:6px;padding:7px 9px;background:rgba(15,23,42,0.96);border:1px solid rgba(148,163,184,0.4);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.4);';
        const palette = [
          { col: '#EF4444', title: 'Đỏ' },
          { col: '#3B82F6', title: 'Xanh dương' },
          { col: '#22C55E', title: 'Xanh lá' },
          { col: '#FACC15', title: 'Vàng' },
          { col: '#F97316', title: 'Cam' },
          { col: '#FFFFFF', title: 'Trắng' },
          { col: '#0F172A', title: 'Đen' }
        ];
        palette.forEach((p) => {
          const sw = document.createElement('button');
          sw.type = 'button';
          sw.title = p.title;
          sw.style.cssText = `width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,0.75);background:${p.col};cursor:pointer;padding:0;`;
          sw.addEventListener('click', () => {
            pushUndo(sid);
            _ensurePolyForEdge(singleSelObj);
            if (!singleSelObj.edgeStyles) singleSelObj.edgeStyles = {};
            const cur = singleSelObj.edgeStyles[eIdx] || {};
            singleSelObj.edgeStyles[eIdx] = { ...cur, color: p.col };
            pop.remove();
            redrawSurface(sid);
            notify(`🎨 Đã đổi màu cạnh #${eIdx + 1}`);
          });
          pop.appendChild(sw);
        });
        const rst = document.createElement('button');
        rst.type = 'button';
        rst.textContent = '↺';
        rst.title = 'Màu mặc định';
        rst.style.cssText = 'width:22px;height:22px;border-radius:50%;border:1px solid rgba(255,255,255,0.4);background:rgba(255,255,255,0.14);color:#F8FAFC;font-size:12px;cursor:pointer;padding:0;';
        rst.addEventListener('click', () => {
          pushUndo(sid);
          if (singleSelObj.edgeStyles) {
            delete singleSelObj.edgeStyles[eIdx];
            delete singleSelObj.edgeStyles[String(eIdx)];
          }
          pop.remove();
          redrawSurface(sid);
        });
        pop.appendChild(rst);
        document.body.appendChild(pop);
        const r = bEdgeCol.getBoundingClientRect();
        pop.style.left = `${Math.max(8, Math.min(window.innerWidth - 240, r.left))}px`;
        pop.style.top = `${Math.max(8, r.top - 44)}px`;
        const closePop = (e2) => {
          if (!pop.contains(e2.target) && e2.target !== bEdgeCol) {
            pop.remove();
            document.removeEventListener('pointerdown', closePop);
          }
        };
        setTimeout(() => document.addEventListener('pointerdown', closePop), 10);
      });
      selQuickBar.insertBefore(bEdgeCol, selBtnDashed || selQuickBar.firstChild);
    }
    if (singleSelObj && !singleSelObj.hidden && singleSelObj.type === 'elip') {
      const bDiam = document.createElement('button');
      bDiam.type = 'button';
      bDiam.className = 'sel-qbtn sel-force-action';
      bDiam.style.background = '#0369A1';
      bDiam.style.borderColor = '#7DD3FC';
      bDiam.textContent = '⊖ Đường kính ngang';
      bDiam.addEventListener('click', () => {
        pushUndo(sid);
        ensureGeomId(singleSelObj);
        const cx = singleSelObj.x + singleSelObj.w * 0.5;
        const cy = singleSelObj.y + singleSelObj.h * 0.5;
        const rx = Math.abs(singleSelObj.w) * 0.5;
        const col = singleSelObj.color || '#FFFFFF';
        const pLeft = {
          type: 'diem',
          x: cx - rx,
          y: cy,
          text: nextPointLabel(list),
          color: col,
          onObjRef: { kind: 'elip', id: singleSelObj.id, theta: Math.PI }
        };
        const pRight = {
          type: 'diem',
          x: cx + rx,
          y: cy,
          text: nextPointLabel(list),
          color: col,
          onObjRef: { kind: 'elip', id: singleSelObj.id, theta: 0 }
        };
        ensureGeomId(pLeft);
        ensureGeomId(pRight);
        list.push(pLeft, pRight);
        const diamLine = {
          type: 'duong',
          x1: pLeft.x,
          y1: pLeft.y,
          x2: pRight.x,
          y2: pRight.y,
          color: col,
          width: singleSelObj.width || 2.4,
          dashed: Boolean(state.dashed),
          p1Ref: { kind: 'diem', id: pLeft.id, x: pLeft.x, y: pLeft.y },
          p2Ref: { kind: 'diem', id: pRight.id, x: pRight.x, y: pRight.y }
        };
        ensureGeomId(diamLine);
        list.push(diamLine);
        redrawSurface(sid);
        notify('⊖ Đã vẽ đường kính ngang gắn với đường tròn!');
      });
      selQuickBar.insertBefore(bDiam, selBtnDashed || selQuickBar.firstChild);
    }
    const selObjsAll = hasNormalSel ? state.selectedIndices.map((idx) => list[idx]).filter((o) => o && !o.hidden) : [];
    const singleForceSel = hasNormalSel ? getSingleSelectedForce(selObjsAll) : null;
    if (singleForceSel) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sel-qbtn sel-force-action';
      b.style.background = '#0284C7';
      b.style.borderColor = '#38BDF8';
      b.textContent = '⇄ Vẽ lực đối (-F)';
      b.addEventListener('click', () => createOppositeForce(sid, singleForceSel));
      selQuickBar.insertBefore(b, selBtnDashed || selQuickBar.firstChild);
    }
    if (singleSelObj && !singleSelObj.hidden && (singleSelObj.type === 'duong' || singleSelObj.type === 'mui_ten')) {
      const bSegMid = document.createElement('button');
      bSegMid.type = 'button';
      bSegMid.className = 'sel-qbtn sel-force-action';
      bSegMid.style.background = '#0369A1';
      bSegMid.style.borderColor = '#7DD3FC';
      bSegMid.textContent = '📍 Trung điểm';
      bSegMid.addEventListener('click', () => {
        pushUndo(sid);
        const midPt = {
          type: 'diem',
          x: (singleSelObj.x1 + singleSelObj.x2) * 0.5,
          y: (singleSelObj.y1 + singleSelObj.y2) * 0.5,
          text: nextPointLabel(list),
          color: activeColor(),
          midSegRef: { objId: ensureGeomId(singleSelObj), segIdx: 0 }
        };
        ensureGeomId(midPt);
        list.push(midPt);
        state.selectedIndices = [list.length - 1];
        state.selectedVertices = [];
        redrawSurface(sid);
        notify('📍 Đã dựng trung điểm!');
      });
      selQuickBar.insertBefore(bSegMid, selBtnDashed || selQuickBar.firstChild);
    }
    if (singleForceSel) {
      const bDecomp = document.createElement('button');
      bDecomp.type = 'button';
      bDecomp.className = 'sel-qbtn sel-force-action';
      bDecomp.style.background = '#0369A1';
      bDecomp.style.borderColor = '#38BDF8';
      bDecomp.textContent = '↙ Phân tích lực';
      bDecomp.addEventListener('click', () => createForceDecomposition(sid, singleForceSel));
      selQuickBar.insertBefore(bDecomp, selBtnDashed || selQuickBar.firstChild);
    } else if (hasNormalSel && selVecs.length === 2 && state.selectedIndices.length === 2) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sel-qbtn sel-force-action';
      b.style.background = '#DC2626';
      b.style.borderColor = '#FCA5A5';
      b.textContent = '⊕ Hợp lực (HBH)';
      b.addEventListener('click', () => createForceResultant(sid, selVecs[0], selVecs[1]));
      selQuickBar.insertBefore(b, selBtnDashed || selQuickBar.firstChild);
    }
    if (selBtnMergePts) {
      selBtnMergePts.textContent = ptTargets.length > 3 ? `🔗 Gộp điểm (${ptTargets.length}) ▾` : '🔗 Gộp điểm';
      selBtnMergePts.classList.toggle('hidden', !canMergePts);
    }
    if (canMergePts && ptTargets.length <= 3) {
      const sortedPts = [...ptTargets].sort((a, b) => b.priority - a.priority);
      sortedPts.forEach((t) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sel-qbtn sel-merge-choice';
        b.style.background = t.priority >= 3 ? '#0369A1' : '#0284C7';
        b.style.borderColor = '#38BDF8';
        b.textContent = `${t.priority >= 3 ? '⭐' : '🔗'} Gộp vào ${t.label}`;
        b.title = t.desc;
        b.addEventListener('click', () => mergeSelectedPoints(sid, t.key));
        if (selBtnMergePts && selBtnMergePts.parentNode === selQuickBar) {
          selQuickBar.insertBefore(b, selBtnMergePts);
        } else {
          selQuickBar.appendChild(b);
        }
      });
    }
    if (selBtnDashed) selBtnDashed.classList.toggle('hidden', !hasNormalSel);
    if (selBtnDelete) selBtnDelete.classList.toggle('hidden', !hasNormalSel && !canMergePts);

    if (hasNormalSel) {
      const grpObjs = state.selectedIndices.map((idx) => list[idx]).filter((o) => o && !o.hidden);
      const grpIds = new Set(grpObjs.map((o) => o.groupId).filter(Boolean));
      const canGroup = grpObjs.length >= 2 && (grpIds.size !== 1 || grpObjs.some((o) => !o.groupId));
      const canUngroup = grpIds.size > 0;
      const buildAlignUnits = (objs) => {
        const units = [];
        const byGid = new Map();
        for (const o of objs) {
          if (o.groupId) {
            if (!byGid.has(o.groupId)) {
              const u = { objs: [] };
              byGid.set(o.groupId, u);
              units.push(u);
            }
            byGid.get(o.groupId).objs.push(o);
          } else {
            units.push({ objs: [o] });
          }
        }
        return units;
      };
      if (grpObjs.length >= 1) {
        const bTrans = document.createElement('button');
        bTrans.type = 'button';
        bTrans.className = 'sel-qbtn sel-group-action';
        bTrans.style.background = '#7C3AED';
        bTrans.style.borderColor = '#C4B5FD';
        bTrans.textContent = '🔄 Xoay/Đ.xứng ▾';
        bTrans.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const oldMenu = document.getElementById('nk-transform-popover');
          if (oldMenu) { oldMenu.remove(); return; }
          const menu = document.createElement('div');
          menu.id = 'nk-transform-popover';
          menu.style.cssText = [
            'position:fixed',
            'z-index:99999',
            'display:flex',
            'flex-direction:column',
            'gap:4px',
            'padding:6px',
            'background:rgba(15,23,42,0.96)',
            'border:1px solid rgba(196,181,253,0.55)',
            'border-radius:10px',
            'box-shadow:0 10px 28px rgba(0,0,0,0.45)',
            'backdrop-filter:blur(8px)',
            'min-width:195px'
          ].join(';');
          const getSelCenter = (targets) => {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const o of targets) {
              const b = NKInkEngine.getObjectBBox(o);
              if (b.x0 < minX) minX = b.x0;
              if (b.y0 < minY) minY = b.y0;
              if (b.x1 > maxX) maxX = b.x1;
              if (b.y1 > maxY) maxY = b.y1;
            }
            return { cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 };
          };
          const rotateSelDeg = (deg) => {
            const curList = state.annots[sid] || [];
            const targets = state.selectedIndices.map((idx) => curList[idx]).filter((o) => o && !o.hidden);
            if (!targets.length) return;
            const { cx, cy } = getSelCenter(targets);
            const rad = (deg * Math.PI) / 180;
            pushUndo(sid);
            for (const o of targets) NKInkEngine.rotateObject(o, rad, cx, cy);
            syncMovedGliderPoints(targets, curList);
            if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(curList);
            redrawSurface(sid);
            notify(`🔄 Đã xoay ${deg}°`);
          };
          const flipSel = (sx, sy, lbl) => {
            const curList = state.annots[sid] || [];
            const targets = state.selectedIndices.map((idx) => curList[idx]).filter((o) => o && !o.hidden);
            if (!targets.length) return;
            const { cx, cy } = getSelCenter(targets);
            pushUndo(sid);
            for (const o of targets) NKInkEngine.scaleObjectFromAnchor(o, cx, cy, sx, sy);
            syncMovedGliderPoints(targets, curList);
            if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(curList);
            redrawSurface(sid);
            notify(lbl);
          };
          const items = [
            { label: '↻ Xoay +90°', run: () => rotateSelDeg(90) },
            { label: '↺ Xoay -90°', run: () => rotateSelDeg(-90) },
            { label: '🔄 Xoay 180°', run: () => rotateSelDeg(180) },
            { label: '📐 Xoay góc tùy ý...', run: () => {
              const v = prompt('Nhập góc xoay (độ, ví dụ 45 hoặc -30):', '45');
              if (v === null) return;
              const deg = parseFloat(v);
              if (Number.isFinite(deg)) rotateSelDeg(deg);
            } },
            { label: '↔️ Đối xứng ngang (Lật)', run: () => flipSel(-1, 1, '↔️ Đã lật đối xứng ngang') },
            { label: '↕️ Đối xứng dọc (Lật)', run: () => flipSel(1, -1, '↕️ Đã lật đối xứng dọc') },
            { label: '🎯 Đối xứng qua 1 điểm...', run: () => {
              const curList = state.annots[sid] || [];
              const selPts = state.selectedIndices.map((idx) => ({ idx, obj: curList[idx] })).filter((x) => x.obj && !x.obj.hidden && x.obj.type === 'diem');
              if (state.selectedIndices.length === 2 && selPts.length === 2) {
                applyDynamicSymmetry(sid, [selPts[0].idx], 'point', selPts[1].obj, null);
                notify('🎯 Đã tạo điểm đối xứng của điểm #1 qua điểm #2!');
              } else {
                window._pendingSymmetryPick = { sid, mode: 'point', indices: state.selectedIndices.slice() };
                notify('🎯 Chạm vào 1 điểm bất kỳ trên trang làm tâm đối xứng...');
              }
            } },
            { label: '╱ Đối xứng qua 1 đường...', run: () => {
              const curList = state.annots[sid] || [];
              const selLines = state.selectedIndices.map((idx) => ({ idx, obj: curList[idx] })).filter((x) => x.obj && !x.obj.hidden && (x.obj.type === 'duong' || x.obj.type === 'mui_ten'));
              const nonLineIdxs = state.selectedIndices.filter((idx) => {
                const o = curList[idx];
                return o && !o.hidden && o.type !== 'duong' && o.type !== 'mui_ten';
              });
              if (selLines.length === 1 && nonLineIdxs.length >= 1) {
                applyDynamicSymmetry(sid, nonLineIdxs, 'line', selLines[0].obj, null);
                notify('╱ Đã tạo đối xứng động qua đường thẳng!');
              } else {
                window._pendingSymmetryPick = { sid, mode: 'line', indices: state.selectedIndices.slice() };
                notify('╱ Chạm vào 1 đường thẳng/đoạn thẳng làm trục đối xứng...');
              }
            } }
          ];
          items.forEach((it) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = it.label;
            btn.style.cssText = 'text-align:left;padding:7px 10px;border-radius:7px;border:1px solid rgba(255,255,255,0.12);background:rgba(30,41,59,0.9);color:#F8FAFC;font-size:13px;font-weight:600;cursor:pointer;';
            btn.addEventListener('click', (eIt) => {
              eIt.stopPropagation();
              menu.remove();
              it.run();
            });
            menu.appendChild(btn);
          });
          document.body.appendChild(menu);
          const br = bTrans.getBoundingClientRect();
          const mh = menu.offsetHeight || 260;
          const topPos = br.bottom + mh + 10 <= window.innerHeight ? br.bottom + 6 : Math.max(8, br.top - mh - 6);
          menu.style.left = `${Math.max(8, Math.min(window.innerWidth - 210, Math.round(br.left)))}px`;
          menu.style.top = `${Math.round(topPos)}px`;
          const onDoc = (eDoc) => {
            if (!menu.contains(eDoc.target) && eDoc.target !== bTrans) {
              menu.remove();
              document.removeEventListener('pointerdown', onDoc, true);
            }
          };
          setTimeout(() => document.addEventListener('pointerdown', onDoc, true), 0);
        });
        selQuickBar.insertBefore(bTrans, selBtnDelete || null);
      }
      const alignUnitsPreview = buildAlignUnits(grpObjs);
      if (alignUnitsPreview.length >= 2) {
        const bAlign = document.createElement('button');
        bAlign.type = 'button';
        bAlign.className = 'sel-qbtn sel-group-action';
        bAlign.style.background = '#0284C7';
        bAlign.style.borderColor = '#7DD3FC';
        bAlign.textContent = '📐 Align ▾';
        bAlign.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const oldMenu = document.getElementById('nk-align-popover');
          if (oldMenu) {
            oldMenu.remove();
            return;
          }
          const menu = document.createElement('div');
          menu.id = 'nk-align-popover';
          menu.style.cssText = [
            'position:fixed',
            'z-index:99999',
            'display:flex',
            'flex-direction:column',
            'gap:4px',
            'padding:6px',
            'background:rgba(15,23,42,0.96)',
            'border:1px solid rgba(125,211,252,0.55)',
            'border-radius:10px',
            'box-shadow:0 10px 28px rgba(0,0,0,0.45)',
            'backdrop-filter:blur(8px)',
            'min-width:155px'
          ].join(';');
          const opts = [
            { mode: 'left', label: '⬅ Canh trái' },
            { mode: 'centerX', label: '↔ Canh giữa ngang' },
            { mode: 'right', label: '➡ Canh phải' },
            { mode: 'top', label: '⬆ Canh trên' },
            { mode: 'centerY', label: '↕ Canh giữa dọc' },
            { mode: 'bottom', label: '⬇ Canh dưới' },
            { mode: 'centerBoth', label: '🎯 Đồng tâm (Giữa X & Y)' }
          ];
          if (alignUnitsPreview.length >= 3) {
            opts.push(
              { divider: true },
              { mode: 'distH', label: '⬌ Canh đều ngang (Giàn đều)' },
              { mode: 'distV', label: '⬍ Canh đều dọc (Giàn đều)' }
            );
          }
          const runAlign = (mode) => {
            const curList = state.annots[sid] || [];
            const targets = state.selectedIndices.map((idx) => curList[idx]).filter((o) => o && !o.hidden);
            const units = buildAlignUnits(targets);
            if (units.length < 2) return;
            if ((mode === 'distH' || mode === 'distV') && units.length < 3) {
              notify('⚠️ Cần chọn ít nhất 3 hình để canh đều!');
              return;
            }
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            const boxes = units.map((u) => {
              let ux0 = Infinity, uy0 = Infinity, ux1 = -Infinity, uy1 = -Infinity;
              for (const o of u.objs) {
                const b = NKInkEngine.getObjectBBox(o);
                if (b.x0 < ux0) ux0 = b.x0;
                if (b.y0 < uy0) uy0 = b.y0;
                if (b.x1 > ux1) ux1 = b.x1;
                if (b.y1 > uy1) uy1 = b.y1;
              }
              if (ux0 < minX) minX = ux0;
              if (uy0 < minY) minY = uy0;
              if (ux1 > maxX) maxX = ux1;
              if (uy1 > maxY) maxY = uy1;
              return { x0: ux0, y0: uy0, x1: ux1, y1: uy1 };
            });
            const midX = (minX + maxX) * 0.5;
            const midY = (minY + maxY) * 0.5;
            pushUndo(sid);
            if (mode === 'distH') {
              const order = units.map((u, idx) => ({
                u,
                b: boxes[idx],
                cx: (boxes[idx].x0 + boxes[idx].x1) * 0.5
              })).sort((a, b) => (a.cx - b.cx) || (a.b.x0 - b.b.x0));
              const first = order[0];
              const last = order[order.length - 1];
              let midWidthSum = 0;
              for (let k = 1; k < order.length - 1; k++) {
                midWidthSum += (order[k].b.x1 - order[k].b.x0);
              }
              const gap = ((last.b.x0 - first.b.x1) - midWidthSum) / (order.length - 1);
              let cursorX = first.b.x1 + gap;
              for (let k = 1; k < order.length - 1; k++) {
                const item = order[k];
                const w = item.b.x1 - item.b.x0;
                const dx = cursorX - item.b.x0;
                if (Math.abs(dx) > 1e-4) {
                  for (const o of item.u.objs) NKInkEngine.translateObject(o, dx, 0);
                }
                cursorX += w + gap;
              }
            } else if (mode === 'distV') {
              const order = units.map((u, idx) => ({
                u,
                b: boxes[idx],
                cy: (boxes[idx].y0 + boxes[idx].y1) * 0.5
              })).sort((a, b) => (a.cy - b.cy) || (a.b.y0 - b.b.y0));
              const first = order[0];
              const last = order[order.length - 1];
              let midHeightSum = 0;
              for (let k = 1; k < order.length - 1; k++) {
                midHeightSum += (order[k].b.y1 - order[k].b.y0);
              }
              const gap = ((last.b.y0 - first.b.y1) - midHeightSum) / (order.length - 1);
              let cursorY = first.b.y1 + gap;
              for (let k = 1; k < order.length - 1; k++) {
                const item = order[k];
                const h = item.b.y1 - item.b.y0;
                const dy = cursorY - item.b.y0;
                if (Math.abs(dy) > 1e-4) {
                  for (const o of item.u.objs) NKInkEngine.translateObject(o, 0, dy);
                }
                cursorY += h + gap;
              }
            } else {
              units.forEach((u, i) => {
                const b = boxes[i];
                let dx = 0, dy = 0;
                if (mode === 'left') dx = minX - b.x0;
                else if (mode === 'centerX') dx = midX - (b.x0 + b.x1) * 0.5;
                else if (mode === 'right') dx = maxX - b.x1;
                else if (mode === 'top') dy = minY - b.y0;
                else if (mode === 'centerY') dy = midY - (b.y0 + b.y1) * 0.5;
                else if (mode === 'bottom') dy = maxY - b.y1;
                else if (mode === 'centerBoth') {
                  dx = midX - (b.x0 + b.x1) * 0.5;
                  dy = midY - (b.y0 + b.y1) * 0.5;
                }
                if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4) {
                  for (const o of u.objs) {
                    NKInkEngine.translateObject(o, dx, dy);
                  }
                }
              });
            }
            syncMovedGliderPoints(targets, curList);
            if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(curList);
            redrawSurface(sid);
            const found = opts.find((x) => x.mode === mode);
            notify(`📐 Đã ${found ? found.label.replace(/^[^\s]+\s*/, '').toLowerCase() : 'căn chỉnh'} ${units.length} khối!`);
          };
          opts.forEach((op) => {
            if (op.divider) {
              const sep = document.createElement('div');
              sep.style.cssText = 'height:1px;background:rgba(148,163,184,0.35);margin:2px 0;';
              menu.appendChild(sep);
              return;
            }
            const item = document.createElement('button');
            item.type = 'button';
            item.textContent = op.label;
            item.style.cssText = [
              'text-align:left',
              'padding:7px 10px',
              'border-radius:7px',
              'border:1px solid rgba(255,255,255,0.12)',
              'background:rgba(30,41,59,0.9)',
              'color:#F8FAFC',
              'font-size:13px',
              'font-weight:600',
              'cursor:pointer'
            ].join(';');
            item.addEventListener('click', (eItem) => {
              eItem.stopPropagation();
              menu.remove();
              runAlign(op.mode);
            });
            menu.appendChild(item);
          });
          document.body.appendChild(menu);
          const br = bAlign.getBoundingClientRect();
          const mw = menu.offsetWidth || 165;
          const mh = menu.offsetHeight || 240;
          const left = Math.max(8, Math.min(window.innerWidth - mw - 8, br.left));
          const top = (br.bottom + 6 + mh <= window.innerHeight) ? (br.bottom + 6) : Math.max(8, br.top - mh - 6);
          menu.style.left = `${left}px`;
          menu.style.top = `${top}px`;
          const closeOnce = (eDoc) => {
            if (!menu.contains(eDoc.target) && eDoc.target !== bAlign) {
              menu.remove();
              window.removeEventListener('pointerdown', closeOnce, true);
            }
          };
          setTimeout(() => window.addEventListener('pointerdown', closeOnce, true), 0);
        });
        selQuickBar.insertBefore(bAlign, selBtnDelete || null);
      }
      if (canGroup) {
        const bg = document.createElement('button');
        bg.type = 'button';
        bg.className = 'sel-qbtn sel-group-action';
        bg.style.background = '#7C3AED';
        bg.style.borderColor = '#C4B5FD';
        bg.textContent = '🧩 Gộp hình';
        bg.addEventListener('click', () => groupSelectedObjects(sid));
        selQuickBar.insertBefore(bg, selBtnDelete || null);
      }
      const segObjs = grpObjs.filter((o) => o.type === 'duong' || o.type === 'mui_ten');
      if (segObjs.length === 2 && grpObjs.length === 2) {
        const bRa = document.createElement('button');
        bRa.type = 'button';
        bRa.className = 'sel-qbtn sel-group-action';
        bRa.style.background = '#0369A1';
        bRa.style.borderColor = '#7DD3FC';
        bRa.textContent = '∟ Góc vuông';
        bRa.addEventListener('click', () => {
          const s1 = { p1: { x: segObjs[0].x1, y: segObjs[0].y1 }, p2: { x: segObjs[0].x2, y: segObjs[0].y2 } };
          const s2 = { p1: { x: segObjs[1].x1, y: segObjs[1].y1 }, p2: { x: segObjs[1].x2, y: segObjs[1].y2 } };
          const ip = computeLineIntersection(s1.p1, s1.p2, s2.p1, s2.p2);
          if (!ip) { notify('⚠️ Hai đường song song, không có góc!'); return; }
          const pickRay = (seg) => {
            const d1 = Math.hypot(seg.p1.x - ip.x, seg.p1.y - ip.y);
            const d2 = Math.hypot(seg.p2.x - ip.x, seg.p2.y - ip.y);
            const far = d2 >= d1 ? seg.p2 : seg.p1;
            const len = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
            return { x: (far.x - ip.x) / len, y: (far.y - ip.y) / len };
          };
          const u1 = pickRay(s1), u2 = pickRay(s2), sz = 13;
          pushUndo(sid);
          list.push({
            type: 'but',
            isPolyline: true,
            points: [
              { x: ip.x + u1.x * sz, y: ip.y + u1.y * sz },
              { x: ip.x + (u1.x + u2.x) * sz, y: ip.y + (u1.y + u2.y) * sz },
              { x: ip.x + u2.x * sz, y: ip.y + u2.y * sz }
            ],
            cornerRightAngleRef: { kind: 'segs', id1: ensureGeomId(segObjs[0]), id2: ensureGeomId(segObjs[1]), size: sz },
            color: activeColor(),
            width: Math.max(1.6, activeWidth() * 0.75)
          });
          redrawSurface(sid);
          notify('∟ Đã vẽ ký hiệu góc vuông!');
        });
        selQuickBar.insertBefore(bRa, selBtnDelete || null);
        const bAng = document.createElement('button');
        bAng.type = 'button';
        bAng.className = 'sel-qbtn sel-group-action';
        bAng.style.background = '#0F766E';
        bAng.style.borderColor = '#5EEAD4';
        bAng.textContent = '∠ Ký hiệu góc';
        bAng.addEventListener('click', () => {
          const s1 = { p1: { x: segObjs[0].x1, y: segObjs[0].y1 }, p2: { x: segObjs[0].x2, y: segObjs[0].y2 } };
          const s2 = { p1: { x: segObjs[1].x1, y: segObjs[1].y1 }, p2: { x: segObjs[1].x2, y: segObjs[1].y2 } };
          const ip = computeLineIntersection(s1.p1, s1.p2, s2.p1, s2.p2);
          if (!ip) { notify('⚠️ Hai đường song song, không có góc!'); return; }
          const pickRay = (seg) => {
            const d1 = Math.hypot(seg.p1.x - ip.x, seg.p1.y - ip.y);
            const d2 = Math.hypot(seg.p2.x - ip.x, seg.p2.y - ip.y);
            const far = d2 >= d1 ? seg.p2 : seg.p1;
            const len = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
            return { x: (far.x - ip.x) / len, y: (far.y - ip.y) / len };
          };
          const r = 22;
          pushUndo(sid);
          list.push({
            type: 'but',
            isPolyline: true,
            points: computeAngleArcPoints(ip, pickRay(s1), pickRay(s2), r),
            angleArcRef: { kind: 'segs', id1: ensureGeomId(segObjs[0]), id2: ensureGeomId(segObjs[1]), r },
            color: activeColor(),
            width: Math.max(1.6, activeWidth() * 0.75)
          });
          redrawSurface(sid);
          notify('∠ Đã vẽ ký hiệu góc động!');
        });
        selQuickBar.insertBefore(bAng, selBtnDelete || null);
      }
      const selDiem = grpObjs.filter((o) => o.type === 'diem');
      const selHost = grpObjs.filter((o) => o.type !== 'diem' && o.type !== 'chu' && o.type !== 'ghi_chu' && o.type !== 'cong_thuc' && !o.trigSweepRef && !o.rightAngleRef && !o.cornerRightAngleRef);
      if (selDiem.length === 1 && selHost.length === 1 && grpObjs.length === 2 && typeof projectPointOntoObject === 'function') {
        const dPt = selDiem[0], hObj = selHost[0];
        const bAtt = document.createElement('button');
        bAtt.type = 'button';
        bAtt.className = 'sel-qbtn sel-group-action';
        bAtt.style.background = '#0F766E';
        bAtt.style.borderColor = '#5EEAD4';
        bAtt.textContent = '🎯 Gắn trượt lên đường';
        bAtt.addEventListener('click', () => {
          const proj = projectPointOntoObject(hObj, dPt.x, dPt.y);
          if (!proj) return;
          pushUndo(sid);
          dPt.x = proj.x; dPt.y = proj.y;
          dPt.onObjRef = { kind: hObj.type, id: ensureGeomId(hObj), t: proj.t, theta: proj.theta, segIdx: proj.segIdx, edgeIdx: proj.edgeIdx };
          if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(list);
          redrawSurface(sid);
          notify(`🎯 Đã gắn điểm ${dPt.text || ''} trượt trên đối tượng!`);
        });
        selQuickBar.insertBefore(bAtt, selBtnDelete || null);
      } else if (selDiem.length === 1 && grpObjs.length === 1 && !selDiem[0].onObjRef && typeof projectPointOntoObject === 'function') {
        const dPt = selDiem[0];
        let nearHost = null, nearProj = null, bestD = 18;
        for (const o of list) {
          if (!o || o.hidden || o === dPt || o.type === 'diem' || o.type === 'chu' || o.type === 'ghi_chu' || o.type === 'cong_thuc') continue;
          if (o.trigSweepRef || o.rightAngleRef || o.cornerRightAngleRef) continue;
          const proj = projectPointOntoObject(o, dPt.x, dPt.y);
          if (proj && proj.dist < bestD) { bestD = proj.dist; nearHost = o; nearProj = proj; }
        }
        if (nearHost && nearProj) {
          const bAtt = document.createElement('button');
          bAtt.type = 'button';
          bAtt.className = 'sel-qbtn sel-group-action';
          bAtt.style.background = '#0F766E';
          bAtt.style.borderColor = '#5EEAD4';
          bAtt.textContent = '🎯 Gắn trượt lên đường';
          bAtt.addEventListener('click', () => {
            pushUndo(sid);
            dPt.x = nearProj.x; dPt.y = nearProj.y;
            dPt.onObjRef = { kind: nearHost.type, id: ensureGeomId(nearHost), t: nearProj.t, theta: nearProj.theta, segIdx: nearProj.segIdx, edgeIdx: nearProj.edgeIdx };
            if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(list);
            redrawSurface(sid);
            notify(`🎯 Đã gắn điểm ${dPt.text || ''} trượt trên đường!`);
          });
          selQuickBar.insertBefore(bAtt, selBtnDelete || null);
        }
      }
      const intObjs = grpObjs.filter((o) => o.type !== 'diem' && o.type !== 'chu' && o.type !== 'ghi_chu' && o.type !== 'cong_thuc' && !o.trigSweepRef && !o.rightAngleRef && !o.cornerRightAngleRef && !o.angleArcRef);
      if (intObjs.length === 2 && grpObjs.length === 2 && typeof computeObjectIntersection === 'function') {
        const bInt = document.createElement('button');
        bInt.type = 'button';
        bInt.className = 'sel-qbtn sel-group-action';
        bInt.style.background = '#B91C1C';
        bInt.style.borderColor = '#FCA5A5';
        bInt.textContent = '✕ Giao điểm';
        bInt.addEventListener('click', () => {
          const o1 = intObjs[0], o2 = intObjs[1];
          const created = createAllIntersectionsForPair(sid, list, o1, 0, o2, 0, activeColor());
          if (!created.length) { notify('⚠️ Hai đối tượng không cắt nhau!'); return; }
          state.selectedIndices = [list.indexOf(created[created.length - 1])];
          redrawSurface(sid);
          const lbls = created.map((p) => p.text).filter(Boolean).join(', ');
          notify(created.length > 1
            ? `✕ Đã dựng ${created.length} giao điểm: ${lbls}!`
            : `✕ Đã dựng giao điểm ${lbls}!`);
        });
        selQuickBar.insertBefore(bInt, selBtnDelete || null);
      }
      if (canUngroup) {
        const bu = document.createElement('button');
        bu.type = 'button';
        bu.className = 'sel-qbtn sel-group-action';
        bu.style.background = '#B45309';
        bu.style.borderColor = '#FCD34D';
        bu.textContent = '🔓 Bỏ gộp';
        bu.addEventListener('click', () => ungroupSelectedObjects(sid));
        selQuickBar.insertBefore(bu, selBtnDelete || null);
      }
      if (grpObjs.length >= 1) {
        const bDup = document.createElement('button');
        bDup.type = 'button';
        bDup.className = 'sel-qbtn sel-group-action';
        bDup.style.background = '#0284C7';
        bDup.style.borderColor = '#7DD3FC';
        bDup.textContent = '📋 Nhân bản';
        bDup.addEventListener('click', () => duplicateSelected());
        selQuickBar.insertBefore(bDup, selBtnDelete || null);
      }
    }

    let box = hasNormalSel ? getSelectionBox(list, state.selectedIndices) : null;
    if (!box && ptTargets.length > 0) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const t of ptTargets) {
        if (t.x < x0) x0 = t.x; if (t.y < y0) y0 = t.y;
        if (t.x > x1) x1 = t.x; if (t.y > y1) y1 = t.y;
      }
      box = { x0: x0 - 16, y0: y0 - 16, x1: x1 + 16, y1: y1 + 16 };
    }
    if (!box) {
      selQuickBar.classList.add('hidden');
      return;
    }
    if (hasNormalSel) {
      const selObjs = state.selectedIndices.map((idx) => list[idx]).filter(Boolean);
      const allDashed = selObjs.length > 0 && selObjs.every((o) => Boolean(o.dashed));
      if (selBtnDashed) {
        selBtnDashed.textContent = allDashed ? '─ Chuyển Nét liền' : '-- Chuyển Nét đứt';
        selBtnDashed.classList.toggle('is-dashed', allDashed);
      }
    }

    const rect = surf.inkCanvas.getBoundingClientRect();
    let vx = (box.x0 + box.x1) * 0.5;
    let vy = box.y0;
    if (sid === 'board') {
      const cam = state.boardCam || { panX: 0, panY: 0, zoom: 1.0 };
      vx = vx * cam.zoom + cam.panX;
      vy = vy * cam.zoom + cam.panY;
    }
    selQuickBar.classList.remove('hidden');
    const barW = selQuickBar.offsetWidth || 260;
    const barH = selQuickBar.offsetHeight || 40;
    const leftPos = Math.max(12, Math.min(window.innerWidth - barW - 12, Math.round(rect.left + vx - barW * 0.5)));
    const topPos = Math.max(48, Math.min(window.innerHeight - barH - 12, Math.round(rect.top + vy - barH - 10)));
    selQuickBar.style.left = leftPos + 'px';
    selQuickBar.style.top = topPos + 'px';
  }

  if (selBtnMergePts) {
    selBtnMergePts.addEventListener('click', () => promptMergeTarget(activeSid()));
  }

  if (selBtnDashed) {
    selBtnDashed.addEventListener('click', () => {
      const sid = activeSid(), list = state.annots[sid] || [];
      if (!state.selectedIndices.length) return;
      pushUndo(sid);
      const allDashed = state.selectedIndices.every((idx) => list[idx] && list[idx].dashed);
      const nextDashed = !allDashed;
      state.selectedIndices.forEach((idx) => { if (list[idx]) list[idx].dashed = nextDashed; });
      syncWaveInterferenceDash(list, state.selectedIndices.map((idx) => list[idx]));
      redrawSurface(sid);
      notify(nextDashed ? '-- Đã chuyển sang Nét đứt' : '─ Đã chuyển sang Nét liền');
    });
  }

  if (selBtnDelete) {
    selBtnDelete.addEventListener('click', () => {
      const sid = activeSid();
      if (!state.selectedIndices.length) return;
      pushUndo(sid);
      const rem = new Set(state.selectedIndices);
      state.annots[sid] = (state.annots[sid] || []).filter((_, idx) => !rem.has(idx));
      state.selectedIndices = [];
      redrawSurface(sid);
      notify('🗑 Đã xóa đối tượng đang chọn.');
    });
  }

  function computeTrigSweepPoints(cir, p1, p2, offset = 14) {
    if (!cir || !p1 || !p2) return [];
    const cx = cir.x + cir.w * 0.5, cy = cir.y + cir.h * 0.5;
    const r = Math.abs(cir.w * 0.5) + offset;
    const th1 = Math.atan2(p1.y - cy, p1.x - cx);
    const th2 = Math.atan2(p2.y - cy, p2.x - cx);
    let sweep = ((th1 - th2) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    if (sweep < 0.05) sweep = Math.PI * 2;
    const steps = Math.max(24, Math.ceil(sweep * 24));
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const th = th1 - (i / steps) * sweep;
      pts.push({ x: cx + r * Math.cos(th), y: cy + r * Math.sin(th) });
    }
    return pts;
  }

  function findCommonCircleForPoints(list, p1, p2, ref1, ref2) {
    if (!p1 || !p2) return null;
    const getOnCircleId = (ref) => {
      if (!ref || ref.kind !== 'diem') return null;
      const dObj = list.find((o) => o && !o.hidden && o.id === ref.id && o.type === 'diem');
      return (dObj && dObj.onObjRef && dObj.onObjRef.kind === 'elip') ? dObj.onObjRef.id : null;
    };
    const cid1 = getOnCircleId(ref1), cid2 = getOnCircleId(ref2);
    if (cid1 && cid1 === cid2) {
      const cir = list.find((o) => o && !o.hidden && o.id === cid1 && o.type === 'elip');
      if (cir) return cir;
    }
    for (const o of list) {
      if (!o || o.hidden || o.type !== 'elip') continue;
      if (!o.isCircle && Math.abs(Math.abs(o.w) - Math.abs(o.h)) >= 2) continue;
      const cx = o.x + o.w * 0.5, cy = o.y + o.h * 0.5, r = Math.abs(o.w * 0.5);
      if (r < 8) continue;
      if (Math.abs(Math.hypot(p1.x - cx, p1.y - cy) - r) <= 18 && Math.abs(Math.hypot(p2.x - cx, p2.y - cy) - r) <= 18) {
        return o;
      }
    }
    return null;
  }

  function createCircleSweepArc(sid, cir, ref1, ref2) {
    const list = state.annots[sid] || [];
    const p1 = resolvePointRef(list, ref1), p2 = resolvePointRef(list, ref2);
    if (!cir || !p1 || !p2) return;
    pushUndo(sid);
    ensureGeomId(cir);
    const pts = computeTrigSweepPoints(cir, p1, p2, 14);
    const arcObj = {
      type: 'but',
      points: pts,
      isPolyline: true,
      hasArrowEnd: true,
      trigSweepRef: { circleId: cir.id, p1Ref: { ...ref1 }, p2Ref: { ...ref2 }, offset: 14 },
      color: cir.color || activeColor(),
      width: Math.max(1.8, (cir.width || activeWidth()) * 0.85)
    };
    ensureGeomId(arcObj);
    list.push(arcObj);
    state.selectedIndices = [list.length - 1];
    redrawSurface(sid);
    notify('↪ Đã vẽ cung quét song song ngoài đường tròn!');
  }

  function createShapeCenterPoint(sid, shapeObj) {
    const list = state.annots[sid] || [];
    if (!shapeObj) return;
    if (shapeObj.type === 'elip') {
      createCircleCenterPoint(sid, shapeObj);
      return;
    }
    ensureGeomId(shapeObj);
    if (list.some((o) => o && !o.hidden && o.type === 'diem' && o.shapeCenterRef && o.shapeCenterRef.hostId === shapeObj.id)) return;
    let cx = 0, cy = 0, prefLbl = 'O';
    if (shapeObj.type === 'hcn') {
      cx = shapeObj.x + shapeObj.w * 0.5;
      cy = shapeObj.y + shapeObj.h * 0.5;
    } else if (shapeObj.isSemicircle && Array.isArray(shapeObj.points) && shapeObj.points.length >= 2) {
      const pFirst = shapeObj.points[0], pLast = shapeObj.points[shapeObj.points.length - 1];
      cx = (pFirst.x + pLast.x) * 0.5;
      cy = (pFirst.y + pLast.y) * 0.5;
    } else if (Array.isArray(shapeObj.points) && shapeObj.points.length >= 3) {
      let sx = 0, sy = 0;
      for (const p of shapeObj.points) { sx += p.x; sy += p.y; }
      cx = sx / shapeObj.points.length;
      cy = sy / shapeObj.points.length;
      if (shapeObj.points.length === 3) prefLbl = 'G';
    } else {
      return;
    }
    pushUndo(sid);
    const centerObj = {
      type: 'diem',
      x: cx,
      y: cy,
      text: nextPointLabel(list),
      color: shapeObj.color || '#FFFFFF',
      shapeCenterRef: { hostId: shapeObj.id, kind: shapeObj.type === 'hcn' ? 'hcn' : 'poly' }
    };
    ensureGeomId(centerObj);
    list.push(centerObj);
    redrawSurface(sid);
    notify('⊙ Đã tạo điểm tâm!');
  }

  function createCircleCenterPoint(sid, circleObj) {
    const list = state.annots[sid] || [];
    if (!circleObj || circleObj.type !== 'elip') return;
    if (circleObj.centerRef && resolvePointRef(list, circleObj.centerRef)) return;
    pushUndo(sid);
    ensureGeomId(circleObj);
    if (!circleObj.isCircle && Math.abs(Math.abs(circleObj.w) - Math.abs(circleObj.h)) < 1.5) {
      circleObj.isCircle = true;
    }
    const cx = circleObj.x + circleObj.w * 0.5;
    const cy = circleObj.y + circleObj.h * 0.5;
    const centerObj = {
      type: 'diem',
      x: cx,
      y: cy,
      text: nextPointLabel(list),
      color: circleObj.color || '#FFFFFF'
    };
    ensureGeomId(centerObj);
    list.push(centerObj);
    circleObj.centerRef = { kind: 'diem', id: centerObj.id, x: cx, y: cy };
    redrawSurface(sid);
    notify('⊙ Đã tạo điểm tâm cho đường tròn!');
  }

  let geomConstructState = null;

  function setGeomGuide(msg) {
    const el = document.getElementById('GeomGuideText');
    if (el) el.innerHTML = msg;
  }

  function startGeomConstruction(mode) {
    geomConstructState = { mode, picks: [] };
    setTool('geom_construct');
    if (geomSubmenu) geomSubmenu.classList.add('hidden');
    const guides = {
      diem_tren_doi_tuong: '🎯 <b>Điểm trượt trên đối tượng:</b> Chạm lên đoạn, đường, tròn, parabol hoặc cạnh hình để gắn điểm trượt.',
      trung_diem: '📍 <b>Trung điểm:</b> Chạm chọn <b>2 điểm</b> (hoặc chạm vào 1 đoạn thẳng).',
      trung_truc: '📐 <b>Đường trung trực:</b> Chạm chọn <b>2 điểm</b> (hoặc chạm vào 1 đoạn thẳng).',
      song_song: '⫽ <b>Đường song song:</b> Bước 1: Chạm vào <b>đoạn/đường thẳng gốc</b>.',
      vuong_goc: '⟂ <b>Đường vuông góc:</b> Bước 1: Chạm vào <b>đoạn/đường thẳng gốc</b>.',
      chan_vuong_goc: '📐 <b>Chân đường cao &amp; Góc vuông:</b> Bước 1: Chạm vào <b>đoạn/đường thẳng đáy</b>.',
      giao_diem: '✕ <b>Giao điểm 2 đường/đoạn:</b> Bước 1: Chạm vào <b>đoạn/đường thứ nhất</b>.',
      duong_qua_2_diem: '⟷ <b>Đường thẳng qua 2 điểm:</b> Bước 1: Chạm vào <b>điểm thứ nhất</b> (hoặc vùng trống để tạo điểm).',
      duong_tron_tam_diem: '⭕ <b>Đường tròn (Tâm &amp; 1 điểm):</b> Bước 1: Chạm <b>tâm đường tròn</b>.',
      duong_tron_duong_kinh: '⭕ <b>Đường tròn đường kính 2 điểm:</b> Bước 1: Chạm <b>đầu mút thứ nhất</b> của đường kính.',
      doi_xung_tam: '⊙ <b>Đối xứng qua điểm:</b> Bước 1: Chạm <b>điểm gốc</b> cần lấy đối xứng.',
      doi_xung_truc: '🪞 <b>Đối xứng qua đường:</b> Bước 1: Chạm <b>điểm gốc</b> cần lấy đối xứng.',
      doan_thang_2_diem: '╱ <b>Đoạn thẳng qua 2 điểm:</b> Bước 1: Chạm <b>điểm đầu</b> của đoạn thẳng.',
      tia_2_diem: '↦ <b>Tia gốc A qua B:</b> Bước 1: Chạm <b>điểm gốc A</b> của tia.',
      duong_phan_giac: '∠ <b>Đường phân giác (3 điểm A, B, C):</b> Bước 1: Chạm <b>điểm A</b> trên cạnh thứ nhất.',
      duong_tron_compa: '⭕ <b>Compa (Tâm O, R = đoạn AB):</b> Bước 1: Chạm <b>tâm đường tròn O</b>.',
      do_do_dai: '📏 <b>Đo độ dài đoạn thẳng:</b> Chạm vào <b>đoạn thẳng / cạnh hình</b> cần đo.',
      do_goc: '📐 <b>Đo số đo góc (3 điểm A, B, C):</b> Bước 1: Chạm <b>điểm A</b> trên cạnh thứ nhất.',
      trong_tam_3_diem: '📍 <b>Trọng tâm tam giác (3 điểm):</b> Bước 1: Chạm <b>đỉnh thứ nhất</b>.',
      chia_doan_ti_so: '📍 <b>Chia đoạn AB theo tỉ số k:</b> Bước 1: Chạm <b>điểm đầu A</b>.',
      vecto_2_diem: '→ <b>Vectơ AB (2 điểm):</b> Bước 1: Chạm <b>điểm gốc A</b>.',
      ky_hieu_bang_nhau: '≍ <b>Ký hiệu đoạn bằng nhau:</b> Chạm vào <b>đoạn thẳng / cạnh hình</b>.',
      tron_noi_tiep: '⭕ <b>Đường tròn nội tiếp:</b> Chạm vào <b>tam giác</b> (hoặc lần lượt 3 đỉnh A, B, C).',
      tron_ngoai_tiep: '⭕ <b>Đường tròn ngoại tiếp:</b> Chạm vào <b>tam giác</b> (hoặc lần lượt 3 đỉnh A, B, C).',
      tiep_tuyen: '📐 <b>Tiếp tuyến đường tròn:</b> Bước 1: Chạm vào <b>đường tròn</b>.',
      hop_luc: '⊕ <b>Hợp lực (Hình bình hành):</b> Bước 1: Chạm vào <b>vectơ lực thứ nhất</b>.',
      luc_doi: '⇄ <b>Lực đối (-F):</b> Chạm vào <b>vectơ lực</b> cần vẽ lực đối.',
      phan_tich_luc: '↙ <b>Phân tích lực (HBH):</b> Chạm vào <b>vectơ lực</b> cần phân tích.',
      cung_quet_tron: '↪ <b>Cung quét (ĐTLG):</b> Bước 1: Chạm <b>điểm đầu M₁</b> trên đường tròn.',
      ky_hieu_goc_vuong: '∟ <b>Ký hiệu góc vuông:</b> Chạm vào <b>đỉnh góc vuông</b> (hoặc chỗ bất kỳ để đặt nhanh).',
      ky_hieu_goc: '∠ <b>Ký hiệu góc nhọn / tù:</b> Chạm vào <b>đỉnh góc</b> (nơi 2 cạnh gặp nhau) để gắn cung góc động.'
    };
    const g = guides[mode] || 'Chạm trên bảng để dựng hình.';
    setGeomGuide(g);
    notify(g.replace(/<[^>]+>/g, ''));
  }

  function getObjectStraightSegment(obj, segIdx) {
    if (!obj) return null;
    if (obj.type === 'duong' || obj.type === 'mui_ten') {
      return { p1: { x: obj.x1, y: obj.y1 }, p2: { x: obj.x2, y: obj.y2 } };
    }
    if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.points) && obj.points.length >= 2) {
      const i = typeof segIdx === 'number' ? segIdx : 0;
      const a = obj.points[i], b = obj.points[(i + 1) % obj.points.length];
      if (a && b) return { p1: { x: a.x, y: a.y }, p2: { x: b.x, y: b.y } };
    }
    if (obj.type === 'hcn') {
      const corners = [
        { x: obj.x, y: obj.y },
        { x: obj.x + obj.w, y: obj.y },
        { x: obj.x + obj.w, y: obj.y + obj.h },
        { x: obj.x, y: obj.y + obj.h }
      ];
      const i = typeof segIdx === 'number' ? segIdx : 0;
      const a = corners[i], b = corners[(i + 1) % 4];
      if (a && b) return { p1: a, p2: b };
    }
    return null;
  }

  function sampleObjectPolyline(obj, segIdx) {
    const seg = getObjectStraightSegment(obj, segIdx);
    if (seg) return [seg.p1, seg.p2];
    if (obj.type === 'elip') {
      const cx = obj.x + obj.w * 0.5, cy = obj.y + obj.h * 0.5;
      const rx = Math.abs(obj.w * 0.5), ry = Math.abs(obj.h * 0.5);
      const pts = [], N = 72;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
      }
      return pts;
    }
    if (obj.type === 'but' && Array.isArray(obj.points) && obj.points.length >= 2) {
      return obj.points;
    }
    return null;
  }

  function pickClosestCandidate(cands, hint) {
    if (!cands || cands.length === 0) return null;
    if (cands.length === 1 || !hint) return cands[0];
    let best = cands[0], bestD = Math.hypot(cands[0].x - hint.x, cands[0].y - hint.y);
    for (let i = 1; i < cands.length; i++) {
      const d = Math.hypot(cands[i].x - hint.x, cands[i].y - hint.y);
      if (d < bestD) { bestD = d; best = cands[i]; }
    }
    return best;
  }

  function computeObjectIntersections(obj1, segIdx1, obj2, segIdx2) {
    const s1 = getObjectStraightSegment(obj1, segIdx1);
    const s2 = getObjectStraightSegment(obj2, segIdx2);

    // 1. Đường thẳng/Đoạn thẳng cắt Đường thẳng/Đoạn thẳng
    if (s1 && s2) {
      const a1 = s1.p2.y - s1.p1.y, b1 = s1.p1.x - s1.p2.x, c1 = a1 * s1.p1.x + b1 * s1.p1.y;
      const a2 = s2.p2.y - s2.p1.y, b2 = s2.p1.x - s2.p2.x, c2 = a2 * s2.p1.x + b2 * s2.p1.y;
      const det = a1 * b2 - a2 * b1;
      if (Math.abs(det) < 1e-4) return [];
      return [{ x: (b2 * c1 - b1 * c2) / det, y: (a1 * c2 - a2 * c1) / det }];
    }

    // 2. Đường thẳng cắt Đường tròn (giải tích chính xác)
    const isCircleObj = (o) => o && o.type === 'elip' && Math.abs(Math.abs(o.w) - Math.abs(o.h)) < 1.5 && Math.abs(o.w) > 2;
    if ((s1 && isCircleObj(obj2)) || (s2 && isCircleObj(obj1))) {
      const seg = s1 || s2;
      const cir = s1 ? obj2 : obj1;
      const cx = cir.x + cir.w * 0.5, cy = cir.y + cir.h * 0.5, r = Math.abs(cir.w * 0.5);
      const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y;
      const fx = seg.p1.x - cx, fy = seg.p1.y - cy;
      const A = dx * dx + dy * dy;
      if (A < 1e-6) return [];
      const B = 2 * (fx * dx + fy * dy);
      const C = fx * fx + fy * fy - r * r;
      const disc = B * B - 4 * A * C;
      if (disc < -1e-3) return [];
      const sq = Math.sqrt(Math.max(0, disc));
      const t1 = (-B - sq) / (2 * A);
      const t2 = (-B + sq) / (2 * A);
      const cands = [{ x: seg.p1.x + t1 * dx, y: seg.p1.y + t1 * dy }];
      if (sq > 1e-3) cands.push({ x: seg.p1.x + t2 * dx, y: seg.p1.y + t2 * dy });
      return cands;
    }

    // 3. Đường tròn cắt Đường tròn (giải tích chính xác)
    if (isCircleObj(obj1) && isCircleObj(obj2)) {
      const x0 = obj1.x + obj1.w * 0.5, y0 = obj1.y + obj1.h * 0.5, r0 = Math.abs(obj1.w * 0.5);
      const x1 = obj2.x + obj2.w * 0.5, y1 = obj2.y + obj2.h * 0.5, r1 = Math.abs(obj2.w * 0.5);
      const d = Math.hypot(x1 - x0, y1 - y0);
      if (d < 1e-4 || d > r0 + r1 + 1e-3 || d < Math.abs(r0 - r1) - 1e-3) return [];
      const a = (r0 * r0 - r1 * r1 + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, r0 * r0 - a * a));
      const xm = x0 + (a * (x1 - x0)) / d, ym = y0 + (a * (y1 - y0)) / d;
      const rx = -(y1 - y0) * (h / d), ry = (x1 - x0) * (h / d);
      const cands = [{ x: xm + rx, y: ym + ry }];
      if (h > 1e-3) cands.push({ x: xm - rx, y: ym - ry });
      return cands;
    }

    // 4. Đường cong / Elip / Đa tuyến cắt nhau
    const p1 = sampleObjectPolyline(obj1, segIdx1);
    const p2 = sampleObjectPolyline(obj2, segIdx2);
    if (!p1 || !p2 || p1.length < 2 || p2.length < 2) return [];
    const cands = [];
    for (let i = 0; i < p1.length - 1; i++) {
      const a = p1[i], b = p1[i + 1];
      for (let j = 0; j < p2.length - 1; j++) {
        const c = p2[j], d = p2[j + 1];
        const den = (a.x - b.x) * (c.y - d.y) - (a.y - b.y) * (c.x - d.x);
        if (Math.abs(den) < 1e-5) continue;
        const t = ((a.x - c.x) * (c.y - d.y) - (a.y - c.y) * (c.x - d.x)) / den;
        const u = -((a.x - b.x) * (a.y - c.y) - (a.y - b.y) * (a.x - c.x)) / den;
        if (t >= -1e-4 && t <= 1 + 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) {
          cands.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
        }
      }
    }
    return cands;
  }

  function computeObjectIntersection(obj1, segIdx1, obj2, segIdx2, hint) {
    return pickClosestCandidate(computeObjectIntersections(obj1, segIdx1, obj2, segIdx2), hint);
  }

  function createAllIntersectionsForPair(sid, list, o1, segIdx1, o2, segIdx2, col) {
    const cands = computeObjectIntersections(o1, segIdx1, o2, segIdx2);
    if (!cands.length) return [];
    const id1 = ensureGeomId(o1);
    const id2 = ensureGeomId(o2);
    pushUndo(sid);
    state.showLabels = true;
    const created = [];
    cands.forEach((ip, idx) => {
      const dup = list.find((o) => o && !o.hidden && o.type === 'diem' && Math.hypot(o.x - ip.x, o.y - ip.y) < 4);
      if (dup) { created.push(dup); return; }
      const lbl = nextPointLabel(list);
      const ptObj = {
        type: 'diem',
        x: ip.x,
        y: ip.y,
        text: lbl,
        color: col,
        intersectRef: { id1, segIdx1, id2, segIdx2, candIdx: idx }
      };
      ensureGeomId(ptObj);
      list.push(ptObj);
      created.push(ptObj);
    });
    return created;
  }

  function findNearestIntersectTarget(list, x, y, tol = 36, excludeTarget = null) {
    let best = null, bestD = tol;
    const segDist = (p1, p2) => {
      const dx = p2.x - p1.x, dy = p2.y - p1.y, l2 = dx * dx + dy * dy;
      if (l2 < 1e-4) return Infinity;
      const t = Math.max(0, Math.min(1, ((x - p1.x) * dx + (y - p1.y) * dy) / l2));
      return Math.hypot(x - (p1.x + t * dx), y - (p1.y + t * dy));
    };
    for (let idx = list.length - 1; idx >= 0; idx--) {
      const obj = list[idx];
      if (!obj || obj.hidden || obj.type === 'diem' || obj.type === 'chu' || obj.type === 'ghi_chu' || obj.type === 'cong_thuc') continue;
      if (obj.type === 'duong' || obj.type === 'mui_ten') {
        if (excludeTarget && excludeTarget.obj === obj) continue;
        const d = segDist({ x: obj.x1, y: obj.y1 }, { x: obj.x2, y: obj.y2 });
        if (d < bestD) { bestD = d; best = { obj, segIdx: 0 }; }
      } else if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.points) && obj.points.length >= 2) {
        for (let i = 0; i < obj.points.length; i++) {
          if (excludeTarget && excludeTarget.obj === obj && excludeTarget.segIdx === i) continue;
          const d = segDist(obj.points[i], obj.points[(i + 1) % obj.points.length]);
          if (d < bestD) { bestD = d; best = { obj, segIdx: i }; }
        }
      } else if (obj.type === 'hcn') {
        const corners = [
          { x: obj.x, y: obj.y },
          { x: obj.x + obj.w, y: obj.y },
          { x: obj.x + obj.w, y: obj.y + obj.h },
          { x: obj.x, y: obj.y + obj.h }
        ];
        for (let i = 0; i < 4; i++) {
          if (excludeTarget && excludeTarget.obj === obj && excludeTarget.segIdx === i) continue;
          const d = segDist(corners[i], corners[(i + 1) % 4]);
          if (d < bestD) { bestD = d; best = { obj, segIdx: i }; }
        }
      } else if (obj.type === 'elip' || obj.type === 'but') {
        if (excludeTarget && excludeTarget.obj === obj) continue;
        const d = NKInkEngine.hitDistanceToObject(obj, x, y);
        if (d < bestD) { bestD = d; best = { obj, segIdx: 0 }; }
      }
    }
    return best;
  }

  function findNearestSegmentForGeom(list, x, y, tol = 36) {
    let best = null, bestD = tol;
    const checkSeg = (p1, p2, obj, segIdx) => {
      const dx = p2.x - p1.x, dy = p2.y - p1.y;
      const l2 = dx * dx + dy * dy;
      if (l2 < 1e-4) return;
      const t = Math.max(0, Math.min(1, ((x - p1.x) * dx + (y - p1.y) * dy) / l2));
      const px = p1.x + t * dx, py = p1.y + t * dy;
      const d = Math.hypot(x - px, y - py);
      if (d < bestD) { bestD = d; best = { p1: { x: p1.x, y: p1.y }, p2: { x: p2.x, y: p2.y }, obj, segIdx }; }
    };
    for (const obj of list) {
      if (!obj || obj.hidden) continue;
      if (obj.type === 'duong' || obj.type === 'mui_ten') {
        checkSeg({ x: obj.x1, y: obj.y1 }, { x: obj.x2, y: obj.y2 }, obj, 0);
      } else if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && obj.points && obj.points.length >= 2) {
        for (let i = 0; i < obj.points.length; i++) {
          checkSeg(obj.points[i], obj.points[(i + 1) % obj.points.length], obj, i);
        }
      } else if (obj.type === 'hcn') {
        const corners = [
          { x: obj.x, y: obj.y },
          { x: obj.x + obj.w, y: obj.y },
          { x: obj.x + obj.w, y: obj.y + obj.h },
          { x: obj.x, y: obj.y + obj.h }
        ];
        for (let i = 0; i < 4; i++) checkSeg(corners[i], corners[(i + 1) % 4], obj, i);
      }
    }
    return best;
  }

  function computeTriangleCircle(mode, A, B, C) {
    if (!A || !B || !C) return null;
    if (mode === 'in') {
      const a = Math.hypot(B.x - C.x, B.y - C.y);
      const b = Math.hypot(A.x - C.x, A.y - C.y);
      const c = Math.hypot(A.x - B.x, A.y - B.y);
      const p = a + b + c;
      if (p < 1e-4) return null;
      const area2 = Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y));
      const r = area2 / p;
      if (r < 1) return null;
      return { cx: (a * A.x + b * B.x + c * C.x) / p, cy: (a * A.y + b * B.y + c * C.y) / p, r };
    }
    const D = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
    if (Math.abs(D) < 1e-4) return null;
    const a2 = A.x * A.x + A.y * A.y, b2 = B.x * B.x + B.y * B.y, c2 = C.x * C.x + C.y * C.y;
    const cx = (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / D;
    const cy = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / D;
    const r = Math.hypot(A.x - cx, A.y - cy);
    if (!Number.isFinite(r) || r < 1 || r > 5000) return null;
    return { cx, cy, r };
  }

  function createDynamicCircleFrom2Pts(sid, list, mode, p1Ref, p2Ref, col, w, dashed) {
    const p1 = resolvePointRef(list, p1Ref) || p1Ref;
    const p2 = resolvePointRef(list, p2Ref) || p2Ref;
    if (!p1 || !p2) return false;
    const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (d < 2) {
      notify('⚠️ Hai điểm quá gần nhau, không dựng được đường tròn!');
      return false;
    }
    pushUndo(sid);
    state.showLabels = true;
    let cx = p1.x, cy = p1.y, r = d, centerRef = p1Ref, centerId = p1Ref.id || null;
    if (mode === 'diam') {
      cx = (p1.x + p2.x) * 0.5;
      cy = (p1.y + p2.y) * 0.5;
      r = d * 0.5;
      const cPt = { type: 'diem', x: cx, y: cy, text: nextPointLabel(list), color: col };
      ensureGeomId(cPt);
      list.push(cPt);
      centerId = cPt.id;
      centerRef = { kind: 'diem', id: cPt.id, x: cx, y: cy };
    }
    const cir = {
      type: 'elip',
      isCircle: true,
      x: cx - r, y: cy - r,
      w: r * 2, h: r * 2,
      centerRef,
      circlePtsRef: { kind: mode, p1Ref, p2Ref, centerId },
      color: col, width: w, dashed: !!dashed
    };
    ensureGeomId(cir);
    list.push(cir);
    syncLinkedEndpoints(list);
    redrawSurface(sid);
    notify(mode === 'diam'
      ? '⭕ Đã dựng đường tròn theo đường kính động!'
      : '⭕ Đã dựng đường tròn theo tâm và 1 điểm động!');
    return true;
  }

  function createTriangleCircleFromRefs(sid, list, tcMode, ptRefs, col, w, dashed) {
    const pA = resolvePointRef(list, ptRefs[0]);
    const pB = resolvePointRef(list, ptRefs[1]);
    const pC = resolvePointRef(list, ptRefs[2]);
    const res = computeTriangleCircle(tcMode, pA, pB, pC);
    if (!res) {
      notify('⚠️ 3 điểm thẳng hàng, không dựng được đường tròn!');
      return false;
    }
    pushUndo(sid);
    const centerObj = { type: 'diem', x: res.cx, y: res.cy, text: nextPointLabel(list), color: col };
    ensureGeomId(centerObj);
    list.push(centerObj);
    list.push({
      type: 'elip',
      isCircle: true,
      x: res.cx - res.r,
      y: res.cy - res.r,
      w: res.r * 2,
      h: res.r * 2,
      centerRef: { kind: 'diem', id: centerObj.id, x: res.cx, y: res.cy },
      triangleCircleRef: { mode: tcMode, pts: ptRefs, centerId: centerObj.id },
      color: col,
      width: w,
      dashed: !!dashed
    });
    syncLinkedEndpoints(list);
    redrawSurface(sid);
    notify(tcMode === 'in'
      ? `⭕ Đã dựng đường tròn nội tiếp tam giác (tâm ${centerObj.text})!`
      : `⭕ Đã dựng đường tròn ngoại tiếp tam giác (tâm ${centerObj.text})!`);
    return true;
  }

  function findNearestTriangleForGeom(list, x, y, tol = 36) {
    let best = null, bestD = tol;
    for (let i = list.length - 1; i >= 0; i--) {
      const obj = list[i];
      if (!obj || obj.hidden) continue;
      if ((obj.type === 'tam_giac' || obj.type === 'to_trong_suot') && Array.isArray(obj.points) && obj.points.length === 3) {
        const d = NKInkEngine.hitDistanceToObject(obj, x, y);
        const pts = obj.points;
        const minX = Math.min(pts[0].x, pts[1].x, pts[2].x) - 10;
        const maxX = Math.max(pts[0].x, pts[1].x, pts[2].x) + 10;
        const minY = Math.min(pts[0].y, pts[1].y, pts[2].y) - 10;
        const maxY = Math.max(pts[0].y, pts[1].y, pts[2].y) + 10;
        const insideBox = x >= minX && x <= maxX && y >= minY && y <= maxY;
        if (d < bestD || (insideBox && !best)) {
          bestD = Math.min(bestD, d);
          best = obj;
        }
      }
    }
    return best;
  }

  function findNearestCircleForGeom(list, x, y, tol = 36) {
    let best = null, bestD = tol;
    for (let i = list.length - 1; i >= 0; i--) {
      const obj = list[i];
      if (!obj || obj.hidden || obj.type !== 'elip') continue;
      if (Math.abs(Math.abs(obj.w) - Math.abs(obj.h)) > 2) continue;
      const d = NKInkEngine.hitDistanceToObject(obj, x, y);
      if (d < bestD) { bestD = d; best = obj; }
    }
    return best;
  }

  function nextPointLabel(listArg) {
    const labels = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const curList = Array.isArray(listArg) ? listArg : (state.annots[activeSid()] || []);
    const used = new Set();
    curList.forEach((o) => {
      if (!o || o.hidden) return;
      if (Array.isArray(o.vertexLabels)) {
        o.vertexLabels.forEach((vl) => {
          if (vl && String(vl).trim()) used.add(String(vl).trim());
        });
      }
    });
    for (let round = 0; round < 20; round++) {
      for (let i = 0; i < labels.length; i++) {
        const cand = round === 0 ? labels[i] : `${labels[i]}${round}`;
        if (!used.has(cand)) {
          state.pointCounter++;
          return cand;
        }
      }
    }
    const lbl = labels[state.pointCounter % labels.length];
    state.pointCounter++;
    return lbl;
  }

  function handleGeomConstructTap(sid, pos, list) {
    if (!geomConstructState) return;
    const gs = geomConstructState;
    const zoom = sid === 'board' ? Math.max(0.5, state.boardCam.zoom) : 1;
    const tol = 24 / zoom;
    const sp = findPointRef(list, pos.x, pos.y, tol);
    const pt = sp ? { x: sp.x, y: sp.y } : { x: pos.x, y: pos.y };
    const col = activeColor(), w = activeWidth();

    if (gs.mode === 'diem_tren_doi_tuong') {
      const snapTol = 36 / zoom;
      let bestTarget = null, bestProj = null, bestDist = snapTol;
      for (let i = list.length - 1; i >= 0; i--) {
        const cand = list[i];
        if (!cand || cand.hidden || cand.type === 'diem') continue;
        const proj = projectPointOntoObject(cand, pos.x, pos.y);
        if (proj && proj.dist <= bestDist) {
          bestDist = proj.dist;
          bestTarget = cand;
          bestProj = proj;
        }
      }
      if (!bestTarget || !bestProj) {
        notify('⚠️ Hãy chạm gần vào đoạn thẳng, đường tròn, parabol hoặc cạnh hình!');
        return;
      }
      pushUndo(sid);
      const lbl = nextPointLabel();
      const glider = {
        type: 'diem',
        x: bestProj.x,
        y: bestProj.y,
        text: lbl,
        color: col,
        onObjRef: {
          id: ensureGeomId(bestTarget),
          t: bestProj.t,
          theta: bestProj.theta,
          segIdx: bestProj.segIdx,
          edgeIdx: bestProj.edgeIdx
        }
      };
      ensureGeomId(glider);
      list.push(glider);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      redrawSurface(sid);
      notify(`🎯 Đã dựng điểm trượt ${lbl} trên đối tượng (kéo ${lbl} sẽ trượt dọc theo đường)!`);
      return;
    }

    if (gs.mode === 'trung_diem' || gs.mode === 'trung_truc') {
      if (gs.picks.length === 0) {
        const seg = !sp ? findNearestSegmentForGeom(list, pos.x, pos.y, 36 / zoom) : null;
        if (seg) {
          pushUndo(sid);
          ensureGeomId(seg.obj);
          const mx = (seg.p1.x + seg.p2.x) * 0.5, my = (seg.p1.y + seg.p2.y) * 0.5;
          let r1 = findPointRef(list, seg.p1.x, seg.p1.y, 4);
          let r2 = findPointRef(list, seg.p2.x, seg.p2.y, 4);
          if ((!r1 || !r2) && (seg.obj.type === 'tam_giac' || seg.obj.type === 'to_trong_suot' || seg.obj.type === 'hcn')) {
            r1 = { kind: 'poly', id: seg.obj.id, vIdx: seg.segIdx, x: seg.p1.x, y: seg.p1.y };
            const nPts = seg.obj.type === 'hcn' ? 4 : seg.obj.points.length;
            r2 = { kind: 'poly', id: seg.obj.id, vIdx: (seg.segIdx + 1) % nPts, x: seg.p2.x, y: seg.p2.y };
          }
          const midRefVal = (r1 && r2) ? [r1, r2] : null;
          const midSegVal = midRefVal ? null : { objId: seg.obj.id, segIdx: seg.segIdx };
          if (gs.mode === 'trung_diem') {
            list.push({ type: 'diem', x: mx, y: my, text: nextPointLabel(list), color: col, midRef: midRefVal, midSegRef: midSegVal });
            notify('📍 Đã dựng trung điểm');
          } else {
            const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y;
            const len = Math.max(1e-4, Math.hypot(dx, dy));
            const nx = -dy / len, ny = dx / len, half = Math.max(90, len * 0.7);
            list.push({
              type: 'duong',
              x1: mx - nx * half, y1: my - ny * half,
              x2: mx + nx * half, y2: my + ny * half,
              perpBisectorRef: { kind: 'seg', objId: seg.obj.id, segIdx: seg.segIdx },
              color: col, width: w, dashed: state.dashed
            });
            list.push({ type: 'diem', x: mx, y: my, text: nextPointLabel(list), color: col, midRef: midRefVal, midSegRef: midSegVal });
            notify('📐 Đã dựng đường trung trực (tự động chạy theo đoạn gốc!)');
          }
          geomConstructState = null;
          setTool('chinh_hinh_dong');
          redrawSurface(sid);
          return;
        }
        let r1 = sp;
        if (!r1) {
          pushUndo(sid);
          const o1 = { type: 'diem', x: pt.x, y: pt.y, text: nextPointLabel(list), color: col };
          ensureGeomId(o1);
          list.push(o1);
          r1 = { kind: 'diem', id: o1.id, x: pt.x, y: pt.y };
        }
        gs.picks.push({ pt, ref: r1 });
        if (surfaces[sid]) {
          surfaces[sid].pickedPoints = [{ x: pt.x, y: pt.y }];
          redrawActiveLayer(sid);
        }
        notify('Đã chọn điểm thứ nhất — chạm điểm/đỉnh thứ 2!');
        return;
      }
      const p1 = gs.picks[0].pt, r1 = gs.picks[0].ref;
      let r2 = sp;
      if (!r2) {
        const o2 = { type: 'diem', x: pt.x, y: pt.y, text: nextPointLabel(list), color: col };
        ensureGeomId(o2);
        list.push(o2);
        r2 = { kind: 'diem', id: o2.id, x: pt.x, y: pt.y };
      }
      const p2 = pt;
      if (surfaces[sid]) {
        surfaces[sid].pickedPoints = [];
        redrawActiveLayer(sid);
      }
      pushUndo(sid);
      const mx = (p1.x + p2.x) * 0.5, my = (p1.y + p2.y) * 0.5;
      if (gs.mode === 'trung_diem') {
        list.push({ type: 'diem', x: mx, y: my, text: nextPointLabel(list), color: col, midRef: [r1, r2] });
        notify('📍 Đã dựng trung điểm');
      } else {
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const len = Math.max(1e-4, Math.hypot(dx, dy));
        const nx = -dy / len, ny = dx / len, half = Math.max(90, len * 0.7);
        list.push({
          type: 'duong',
          x1: mx - nx * half, y1: my - ny * half,
          x2: mx + nx * half, y2: my + ny * half,
          perpBisectorRef: { kind: 'pts', p1Ref: r1, p2Ref: r2 },
          color: col, width: w, dashed: state.dashed
        });
        list.push({ type: 'diem', x: mx, y: my, text: nextPointLabel(list), color: col, midRef: [r1, r2] });
        notify('📐 Đã dựng đường trung trực (tự động chạy theo 2 điểm!)');
      }
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      redrawSurface(sid);
      return;
    }

    if (gs.mode === 'song_song' || gs.mode === 'vuong_goc' || gs.mode === 'chan_vuong_goc') {
      if (gs.picks.length === 0) {
        const seg = findNearestSegmentForGeom(list, pos.x, pos.y, 36 / zoom);
        if (!seg) { notify('⚠️ Hãy chạm gần vào một đoạn thẳng hoặc cạnh đa giác.'); return; }
        ensureGeomId(seg.obj);
        gs.picks.push(seg);
        setGeomGuide('Bước 2: Chạm vào <b>điểm đi qua</b>.');
        notify('Đã chọn đường gốc — chạm vào điểm đi qua.');
        return;
      }
      const seg = gs.picks[0];
      const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y;
      const len = Math.max(1e-4, Math.hypot(dx, dy));
      const ux = dx / len, uy = dy / len;
      const nx = -uy, ny = ux;
      pushUndo(sid);
      let ptRef = sp;
      if (!ptRef) {
        const pLbl = nextPointLabel();
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: pLbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        ptRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      if (gs.mode === 'song_song') {
        const half = Math.max(110, len * 0.65);
        list.push({
          type: 'duong',
          x1: pt.x - ux * half, y1: pt.y - uy * half,
          x2: pt.x + ux * half, y2: pt.y + uy * half,
          lineConstraintRef: { mode: 'parallel', baseObjId: seg.obj.id, baseSegIdx: seg.segIdx, ptRef },
          color: col, width: w, dashed: state.dashed
        });
        notify('⫽ Đã dựng đường song song (liên kết động!)');
      } else if (gs.mode === 'vuong_goc') {
        const half = Math.max(110, len * 0.65);
        list.push({
          type: 'duong',
          x1: pt.x - nx * half, y1: pt.y - ny * half,
          x2: pt.x + nx * half, y2: pt.y + ny * half,
          lineConstraintRef: { mode: 'perp', baseObjId: seg.obj.id, baseSegIdx: seg.segIdx, ptRef },
          color: col, width: w, dashed: state.dashed
        });
        notify('⟂ Đã dựng đường vuông góc (liên kết động!)');
      } else {
        const t = (pt.x - seg.p1.x) * ux + (pt.y - seg.p1.y) * uy;
        const hx = seg.p1.x + t * ux, hy = seg.p1.y + t * uy;
        const lbl = nextPointLabel();
        const hObj = {
          type: 'diem',
          x: hx, y: hy,
          text: lbl,
          color: col,
          footPerpRef: { baseObjId: seg.obj.id, baseSegIdx: seg.segIdx, ptRef }
        };
        ensureGeomId(hObj);
        const hRef = { kind: 'diem', id: hObj.id, x: hx, y: hy };
        list.push({ type: 'duong', x1: pt.x, y1: pt.y, x2: hx, y2: hy, p1Ref: ptRef, p2Ref: hRef, color: col, width: w, dashed: true });
        list.push(hObj);
        const s = 10, sgn = ((pt.x - hx) * nx + (pt.y - hy) * ny) >= 0 ? 1 : -1;
        list.push({
          type: 'but',
          points: [
            { x: hx + ux * s, y: hy + uy * s },
            { x: hx + ux * s + nx * s * sgn, y: hy + uy * s + ny * s * sgn },
            { x: hx + nx * s * sgn, y: hy + ny * s * sgn }
          ],
          rightAngleRef: { baseObjId: seg.obj.id, baseSegIdx: seg.segIdx, ptRef, footId: hObj.id },
          color: col, width: 1.3
        });
        notify(`📐 Đã dựng đường cao & chân vuông góc ${lbl} (liên kết động!)`);
      }
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      return;
    }

    if (gs.mode === 'trong_tam_3_diem') {
      let pRef = sp;
      if (!pRef) {
        const lbl = nextPointLabel();
        pushUndo(sid);
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length < 3) {
        setGeomGuide(`Bước ${gs.picks.length + 1}: Chạm <b>đỉnh thứ ${gs.picks.length + 1}</b>.`);
        redrawSurface(sid);
        return;
      }
      const [r1, r2, r3] = gs.picks;
      const p1 = resolvePointRef(list, r1) || r1;
      const p2 = resolvePointRef(list, r2) || r2;
      const p3 = resolvePointRef(list, r3) || r3;
      pushUndo(sid);
      state.showLabels = true;
      const lbl = list.some((o) => o && !o.hidden && o.text === 'G') ? nextPointLabel(list) : 'G';
      const gPt = {
        type: 'diem',
        x: (p1.x + p2.x + p3.x) / 3,
        y: (p1.y + p2.y + p3.y) / 3,
        text: lbl, color: col,
        centroidRef: [r1, r2, r3]
      };
      ensureGeomId(gPt);
      list.push(gPt);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify(`📍 Đã dựng trọng tâm ${lbl}!`);
      return;
    }

    if (gs.mode === 'chia_doan_ti_so') {
      let pRef = sp;
      if (!pRef) {
        const lbl = nextPointLabel();
        pushUndo(sid);
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length === 1) {
        setGeomGuide('Bước 2: Chạm <b>điểm cuối B</b>.');
        redrawSurface(sid);
        return;
      }
      const rawK = prompt('Nhập tỉ số k = AM / AB (VD: 1/3, 2/3, 0.25, -0.5):', '1/3');
      if (rawK === null) { geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); return; }
      let kVal = NaN;
      const frac = rawK.trim().match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/);
      if (frac && Number(frac[2]) !== 0) kVal = Number(frac[1]) / Number(frac[2]);
      else kVal = Number(rawK.trim().replace(',', '.'));
      if (!Number.isFinite(kVal)) { notify('⚠️ Tỉ số không hợp lệ!'); gs.picks.pop(); return; }
      const [r1, r2] = gs.picks;
      const p1 = resolvePointRef(list, r1) || r1;
      const p2 = resolvePointRef(list, r2) || r2;
      pushUndo(sid);
      state.showLabels = true;
      const lbl = nextPointLabel(list);
      const mPt = {
        type: 'diem',
        x: p1.x + kVal * (p2.x - p1.x),
        y: p1.y + kVal * (p2.y - p1.y),
        text: lbl, color: col,
        ratioRef: { p1Ref: r1, p2Ref: r2, k: kVal }
      };
      ensureGeomId(mPt);
      list.push(mPt);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify(`📍 Đã dựng điểm ${lbl} với tỉ số k = ${rawK.trim()}!`);
      return;
    }

    if (gs.mode === 'vecto_2_diem') {
      let pRef = sp;
      if (!pRef) {
        const lbl = nextPointLabel();
        pushUndo(sid);
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length === 1) {
        setGeomGuide('Bước 2: Chạm <b>điểm ngọn B</b> của vectơ.');
        redrawSurface(sid);
        return;
      }
      const [r1, r2] = gs.picks;
      const p1 = resolvePointRef(list, r1) || r1;
      const p2 = resolvePointRef(list, r2) || r2;
      if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 2) { gs.picks.pop(); return; }
      pushUndo(sid);
      const vec = {
        type: 'mui_ten',
        x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
        p1Ref: r1, p2Ref: r2,
        color: col, width: Math.max(2, w), dashed: state.dashed
      };
      ensureGeomId(vec);
      list.push(vec);
      syncLinkedEndpoints(list);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify('→ Đã dựng vectơ nối 2 điểm!');
      return;
    }

    if (gs.mode === 'ky_hieu_bang_nhau') {
      const seg = findNearestStraightTarget(list, pos.x, pos.y, 34 / zoom);
      if (!seg) { notify('⚠️ Hãy chạm vào đoạn thẳng hoặc cạnh hình!'); return; }
      const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y, len = Math.max(1e-4, Math.hypot(dx, dy));
      const mx = (seg.p1.x + seg.p2.x) * 0.5, my = (seg.p1.y + seg.p2.y) * 0.5;
      const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      pushUndo(sid);
      const cnt = (seg.obj._eqTickCount = ((seg.obj._eqTickCount || 0) % 2) + 1);
      const offs = cnt === 1 ? [0] : [-3.5, 3.5];
      offs.forEach((off) => {
        list.push({
          type: 'duong',
          x1: mx + ux * off - nx * 7, y1: my + uy * off - ny * 7,
          x2: mx + ux * off + nx * 7, y2: my + uy * off + ny * 7,
          color: seg.obj.color || col, width: Math.max(1.6, w * 0.75)
        });
      });
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify(`≍ Đã đánh dấu ${cnt} gạch bằng nhau!`);
      return;
    }

    if (gs.mode === 'doi_xung_tam') {
      let pRef = sp;
      if (!pRef) {
        const lbl = nextPointLabel();
        pushUndo(sid);
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length === 1) {
        setGeomGuide('Bước 2: Chạm <b>tâm đối xứng I</b>.');
        redrawSurface(sid);
        return;
      }
      const sPt = resolvePointRef(list, gs.picks[0]) || gs.picks[0];
      const cPt = resolvePointRef(list, gs.picks[1]) || gs.picks[1];
      pushUndo(sid);
      state.showLabels = true;
      const lbl = nextPointLabel(list);
      const symPt = {
        type: 'diem',
        x: 2 * cPt.x - sPt.x,
        y: 2 * cPt.y - sPt.y,
        text: lbl,
        color: col,
        symRef: [gs.picks[0], gs.picks[1]]
      };
      ensureGeomId(symPt);
      list.push(symPt);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify(`⊙ Đã dựng điểm đối xứng ${lbl} qua tâm!`);
      return;
    }

    if (gs.mode === 'doi_xung_truc') {
      if (gs.picks.length === 0) {
        let pRef = sp;
        if (!pRef) {
          const lbl = nextPointLabel();
          pushUndo(sid);
          const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
          ensureGeomId(pObj);
          list.push(pObj);
          pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
        }
        gs.picks.push(pRef);
        setGeomGuide('Bước 2: Chạm vào <b>đường thẳng / đoạn thẳng trục đối xứng</b>.');
        redrawSurface(sid);
        return;
      }
      const seg = findNearestStraightTarget(list, pos.x, pos.y, 34 / zoom);
      if (!seg) { notify('⚠️ Hãy chạm vào đường thẳng hoặc cạnh làm trục đối xứng!'); return; }
      const sPt = resolvePointRef(list, gs.picks[0]) || gs.picks[0];
      const dx = seg.p2.x - seg.p1.x, dy = seg.p2.y - seg.p1.y, l2 = dx * dx + dy * dy;
      if (l2 < 1e-4) return;
      const proj = ((sPt.x - seg.p1.x) * dx + (sPt.y - seg.p1.y) * dy) / l2;
      const fx = seg.p1.x + proj * dx, fy = seg.p1.y + proj * dy;
      ensureGeomId(seg.obj);
      pushUndo(sid);
      state.showLabels = true;
      const lbl = nextPointLabel(list);
      const symPt = {
        type: 'diem',
        x: 2 * fx - sPt.x,
        y: 2 * fy - sPt.y,
        text: lbl,
        color: col,
        symLineRef: { srcId: gs.picks[0].id, lineId: seg.obj.id, segIdx: seg.segIdx || 0 }
      };
      ensureGeomId(symPt);
      list.push(symPt);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify(`🪞 Đã dựng điểm đối xứng ${lbl} qua đường!`);
      return;
    }

    if (gs.mode === 'doan_thang_2_diem' || gs.mode === 'tia_2_diem') {
      const isRay = gs.mode === 'tia_2_diem';
      let pRef = sp;
      if (!pRef) {
        const lbl = nextPointLabel();
        pushUndo(sid);
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length === 1) {
        setGeomGuide(isRay ? 'Bước 2: Chạm <b>điểm B mà tia đi qua</b>.' : 'Bước 2: Chạm <b>điểm cuối</b> của đoạn thẳng.');
        redrawSurface(sid);
        return;
      }
      const p1Ref = gs.picks[0], p2Ref = gs.picks[1];
      const pa = resolvePointRef(list, p1Ref) || p1Ref;
      const pb = resolvePointRef(list, p2Ref) || p2Ref;
      const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy);
      if (len < 1e-3) { notify('⚠️ Hai điểm trùng nhau!'); gs.picks.pop(); return; }
      pushUndo(sid);
      let ln;
      if (isRay) {
        const ux = dx / len, uy = dy / len, ext2 = 120;
        ln = {
          type: 'duong',
          x1: pa.x, y1: pa.y,
          x2: pb.x + ux * ext2, y2: pb.y + uy * ext2,
          lineThroughRef: { p1Ref, p2Ref, ext1: 0, ext2, isRay: true },
          color: col, width: w, dashed: state.dashed
        };
      } else {
        ln = { type: 'duong', x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, p1Ref, p2Ref, color: col, width: w, dashed: state.dashed };
      }
      ensureGeomId(ln);
      list.push(ln);
      syncLinkedEndpoints(list);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify(isRay ? '↦ Đã dựng tia gốc A qua B (kéo đầu mút tia tùy ý!)' : '╱ Đã nối đoạn thẳng!');
      return;
    }

    if (gs.mode === 'duong_phan_giac') {
      let pRef = sp;
      if (!pRef) {
        const lbl = nextPointLabel();
        pushUndo(sid);
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length === 1) { setGeomGuide('Bước 2: Chạm <b>đỉnh góc B</b>.'); redrawSurface(sid); return; }
      if (gs.picks.length === 2) { setGeomGuide('Bước 3: Chạm <b>điểm C</b> trên cạnh thứ hai.'); redrawSurface(sid); return; }
      const [p1Ref, vRef, p2Ref] = gs.picks;
      const P1 = resolvePointRef(list, p1Ref) || p1Ref;
      const V = resolvePointRef(list, vRef) || vRef;
      const P2 = resolvePointRef(list, p2Ref) || p2Ref;
      const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
      if (d1 < 1e-3 || d2 < 1e-3) { notify('⚠️ Các điểm không được trùng đỉnh góc!'); gs.picks.pop(); return; }
      const bx = (P1.x - V.x) / d1 + (P2.x - V.x) / d2;
      const by = (P1.y - V.y) / d1 + (P2.y - V.y) / d2;
      const bl = Math.hypot(bx, by);
      if (bl < 1e-4) { notify('⚠️ Ba điểm thẳng hàng tạo góc 180°, thử lại!'); gs.picks.pop(); return; }
      const ux = bx / bl, uy = by / bl, len = 130;
      pushUndo(sid);
      const bis = {
        type: 'duong',
        x1: V.x, y1: V.y, x2: V.x + ux * len, y2: V.y + uy * len,
        color: col, width: Math.max(1.8, w * 0.85), dashed: true,
        bisectorRef: { kind: 'pts', p1Ref, vRef, p2Ref, len }
      };
      ensureGeomId(bis);
      list.push(bis);
      syncLinkedEndpoints(list);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify('∠ Đã dựng đường phân giác động!');
      return;
    }

    if (gs.mode === 'duong_tron_compa') {
      if (gs.picks.length === 0) {
        let pRef = sp;
        if (!pRef) {
          const lbl = nextPointLabel();
          pushUndo(sid);
          const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
          ensureGeomId(pObj);
          list.push(pObj);
          pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
        }
        gs.picks.push(pRef);
        setGeomGuide('Bước 2: Chạm vào <b>đoạn thẳng AB</b> làm bán kính R.');
        redrawSurface(sid);
        return;
      }
      const seg = findNearestStraightTarget(list, pos.x, pos.y, 34 / zoom);
      if (!seg) { notify('⚠️ Hãy chạm vào đoạn thẳng làm bán kính!'); return; }
      const r = Math.hypot(seg.p2.x - seg.p1.x, seg.p2.y - seg.p1.y);
      if (r < 2) return;
      const cPt = resolvePointRef(list, gs.picks[0]) || gs.picks[0];
      ensureGeomId(seg.obj);
      pushUndo(sid);
      const cir = {
        type: 'elip',
        isCircle: true,
        x: cPt.x - r, y: cPt.y - r, w: r * 2, h: r * 2,
        centerRef: gs.picks[0],
        circlePtsRef: { kind: 'compass', centerRef: gs.picks[0], segObjId: seg.obj.id, segIdx: seg.segIdx || 0 },
        color: col, width: w, dashed: state.dashed
      };
      ensureGeomId(cir);
      list.push(cir);
      syncLinkedEndpoints(list);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify('⭕ Đã dựng đường tròn Compa theo bán kính đoạn thẳng!');
      return;
    }

    if (gs.mode === 'do_do_dai') {
      const seg = findNearestStraightTarget(list, pos.x, pos.y, 34 / zoom);
      if (!seg) { notify('⚠️ Hãy chạm vào đoạn thẳng cần đo độ dài!'); return; }
      ensureGeomId(seg.obj);
      const lenPx = Math.hypot(seg.p2.x - seg.p1.x, seg.p2.y - seg.p1.y);
      const mx = (seg.p1.x + seg.p2.x) * 0.5, my = (seg.p1.y + seg.p2.y) * 0.5;
      pushUndo(sid);
      const lblObj = {
        type: 'chu',
        x: mx - 24, y: my - 22,
        text: `${(lenPx / 40).toFixed(2)} cm`,
        fontSize: 15,
        color: col,
        measureLenRef: { objId: seg.obj.id, segIdx: seg.segIdx || 0 }
      };
      ensureGeomId(lblObj);
      list.push(lblObj);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify('📏 Đã gắn nhãn đo độ dài động!');
      return;
    }

    if (gs.mode === 'do_goc') {
      if (!sp) { notify('⚠️ Hãy chạm lần lượt vào 3 điểm A, B (đỉnh góc), C!'); return; }
      gs.picks.push(sp);
      if (gs.picks.length === 1) { setGeomGuide('Bước 2: Chạm <b>đỉnh góc B</b>.'); return; }
      if (gs.picks.length === 2) { setGeomGuide('Bước 3: Chạm <b>điểm C</b> trên cạnh thứ hai.'); return; }
      const [p1Ref, vRef, p2Ref] = gs.picks;
      const P1 = resolvePointRef(list, p1Ref) || p1Ref;
      const V = resolvePointRef(list, vRef) || vRef;
      const P2 = resolvePointRef(list, p2Ref) || p2Ref;
      const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
      if (d1 < 1e-3 || d2 < 1e-3) { gs.picks.pop(); return; }
      const dot = ((P1.x - V.x) * (P2.x - V.x) + (P1.y - V.y) * (P2.y - V.y)) / (d1 * d2);
      const deg = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI).toFixed(1);
      const bx = (P1.x - V.x) / d1 + (P2.x - V.x) / d2;
      const by = (P1.y - V.y) / d1 + (P2.y - V.y) / d2;
      const bl = Math.hypot(bx, by) || 1;
      pushUndo(sid);
      const lblObj = {
        type: 'chu',
        x: V.x + (bx / bl) * 28 - 14,
        y: V.y + (by / bl) * 28 - 8,
        text: `${deg}°`,
        fontSize: 15,
        color: col,
        measureAngleRef: { p1Ref, vRef, p2Ref }
      };
      ensureGeomId(lblObj);
      list.push(lblObj);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify(`📐 Góc đo được: ${deg}° (tự động cập nhật khi kéo đỉnh!)`);
      return;
    }

    if (gs.mode === 'duong_qua_2_diem') {
      let pRef = sp;
      if (!pRef) {
        const lbl = nextPointLabel();
        pushUndo(sid);
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length === 1) {
        setGeomGuide('Bước 2: Chạm vào <b>điểm thứ hai</b> (hoặc vùng trống để tạo điểm).');
        redrawSurface(sid);
        return;
      }
      const p1Ref = gs.picks[0], p2Ref = gs.picks[1];
      const pa = resolvePointRef(list, p1Ref) || p1Ref;
      const pb = resolvePointRef(list, p2Ref) || p2Ref;
      const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy);
      if (len < 1e-3) {
        notify('⚠️ Hai điểm trùng nhau, hãy chọn điểm thứ 2 khác vị trí!');
        gs.picks.pop();
        return;
      }
      const ux = dx / len, uy = dy / len, ext = 90;
      pushUndo(sid);
      const ln = {
        type: 'duong',
        x1: pa.x - ux * ext, y1: pa.y - uy * ext,
        x2: pb.x + ux * ext, y2: pb.y + uy * ext,
        lineThroughRef: { p1Ref, p2Ref, ext1: ext, ext2: ext },
        color: col, width: w
      };
      ensureGeomId(ln);
      list.push(ln);
      syncLinkedEndpoints(list);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify('⟷ Đã dựng đường thẳng qua 2 điểm (kéo 2 mút tùy ý!)');
      return;
    }

    if (gs.mode === 'duong_tron_tam_diem' || gs.mode === 'duong_tron_duong_kinh') {
      const cMode = gs.mode === 'duong_tron_duong_kinh' ? 'diam' : 'center_pt';
      let pRef = sp;
      if (!pRef) {
        const lbl = nextPointLabel();
        pushUndo(sid);
        const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length === 1) {
        setGeomGuide(cMode === 'diam'
          ? 'Bước 2: Chạm <b>đầu mút thứ hai</b> của đường kính.'
          : 'Bước 2: Chạm <b>1 điểm nằm trên đường tròn</b>.');
        redrawSurface(sid);
        return;
      }
      const ok = createDynamicCircleFrom2Pts(sid, list, cMode, gs.picks[0], gs.picks[1], col, w, state.dashed);
      if (!ok) { gs.picks.pop(); return; }
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      return;
    }

    if (gs.mode === 'giao_diem') {
      const pickTol = 36 / zoom;
      const firstPick = gs.picks.length > 0 ? gs.picks[0] : null;
      const target = findNearestIntersectTarget(list, pos.x, pos.y, pickTol, firstPick);
      if (!target) {
        notify(firstPick
          ? '⚠️ Hãy chạm gần vào đường/cạnh/hình tròn thứ hai (khác đường thứ nhất)!'
          : '⚠️ Hãy chạm gần vào đoạn thẳng, đường tròn, parabol hoặc cạnh hình!');
        return;
      }
      if (!firstPick) {
        gs.picks.push(target);
        setGeomGuide('Bước 2: Chạm vào <b>đường / cạnh / hình tròn thứ hai</b>.');
        notify('Đã chọn đường thứ 1 — chạm tiếp đường thứ 2.');
        return;
      }
      const created = createAllIntersectionsForPair(sid, list, firstPick.obj, firstPick.segIdx, target.obj, target.segIdx, col);
      if (!created.length) {
        notify('⚠️ Hai đường này không cắt nhau (hoặc song song)! Hãy chạm đường khác.');
        return;
      }
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      const lbls = created.map((p) => p.text).filter(Boolean).join(', ');
      notify(created.length > 1
        ? `✕ Đã dựng ${created.length} giao điểm ${lbls} (tự động chạy theo khi kéo hình!)`
        : `✕ Đã dựng giao điểm ${lbls} (tự động chạy theo khi kéo đường!)`);
    }

    if (gs.mode === 'ky_hieu_goc') {
      const tol = 28 / zoom, r = 22;
      const found = findCornerRaysAtPoint(list, pt, tol);
      if (!found) {
        notify('⚠️ Hãy chạm vào đỉnh góc (nơi 2 cạnh / đoạn gặp nhau)!');
        return;
      }
      pushUndo(sid);
      const refObj = found.polyRef
        ? { ...found.polyRef, r }
        : (found.segsRef ? { ...found.segsRef, r } : null);
      const arcObj = {
        type: 'but',
        isPolyline: true,
        points: computeAngleArcPoints(found.V, found.u1, found.u2, r),
        color: col,
        width: Math.max(1.6, w * 0.75)
      };
      if (refObj) arcObj.angleArcRef = refObj;
      list.push(arcObj);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify('∠ Đã đặt ký hiệu góc động!');
      return;
    }

    if (gs.mode === 'ky_hieu_goc_vuong') {
      const tol = 28 / zoom, sz = 13;
      let found = null;
      // 1. Ưu tiên đỉnh đa giác / tam giác / hình chữ nhật
      for (const o of list) {
        if (!o || o.hidden) continue;
        if ((o.type === 'tam_giac' || o.type === 'to_trong_suot') && Array.isArray(o.points) && o.points.length >= 3) {
          for (let vi = 0; vi < o.points.length; vi++) {
            const V = o.points[vi];
            if (Math.hypot(V.x - pt.x, V.y - pt.y) <= tol) {
              const n = o.points.length;
              const P1 = o.points[(vi - 1 + n) % n], P2 = o.points[(vi + 1) % n];
              const d1 = Math.hypot(P1.x - V.x, P1.y - V.y), d2 = Math.hypot(P2.x - V.x, P2.y - V.y);
              if (d1 > 1e-4 && d2 > 1e-4) {
                found = {
                  V,
                  u1: { x: (P1.x - V.x) / d1, y: (P1.y - V.y) / d1 },
                  u2: { x: (P2.x - V.x) / d2, y: (P2.y - V.y) / d2 },
                  ref: { kind: 'poly', objId: ensureGeomId(o), vIdx: vi, size: sz }
                };
                break;
              }
            }
          }
          if (found) break;
        }
      }
      // 2. Tìm 2 đoạn/vectơ gần điểm chạm nhất
      if (!found) {
        const nearSegs = [];
        for (const o of list) {
          if (!o || o.hidden || (o.type !== 'duong' && o.type !== 'mui_ten')) continue;
          const d = NKInkEngine.distToSegment(pt.x, pt.y, o.x1, o.y1, o.x2, o.y2);
          if (d <= tol) nearSegs.push({ o, d });
        }
        nearSegs.sort((a, b) => a.d - b.d);
        if (nearSegs.length >= 2) {
          const s1 = nearSegs[0].o, s2 = nearSegs[1].o;
          const ip = computeLineIntersection({ x: s1.x1, y: s1.y1 }, { x: s1.x2, y: s1.y2 }, { x: s2.x1, y: s2.y1 }, { x: s2.x2, y: s2.y2 });
          if (ip && Math.hypot(ip.x - pt.x, ip.y - pt.y) <= tol * 1.6) {
            const pickRay = (s) => {
              const d1 = Math.hypot(s.x1 - ip.x, s.y1 - ip.y);
              const d2 = Math.hypot(s.x2 - ip.x, s.y2 - ip.y);
              const far = d2 >= d1 ? { x: s.x2, y: s.y2 } : { x: s.x1, y: s.y1 };
              const len = Math.max(1e-4, Math.hypot(far.x - ip.x, far.y - ip.y));
              return { x: (far.x - ip.x) / len, y: (far.y - ip.y) / len };
            };
            found = {
              V: ip,
              u1: pickRay(s1),
              u2: pickRay(s2),
              ref: { kind: 'segs', id1: ensureGeomId(s1), id2: ensureGeomId(s2), size: sz }
            };
          }
        }
      }
      pushUndo(sid);
      const pts = found
        ? [
            { x: found.V.x + found.u1.x * sz, y: found.V.y + found.u1.y * sz },
            { x: found.V.x + (found.u1.x + found.u2.x) * sz, y: found.V.y + (found.u1.y + found.u2.y) * sz },
            { x: found.V.x + found.u2.x * sz, y: found.V.y + found.u2.y * sz }
          ]
        : [
            { x: pt.x, y: pt.y - 15 },
            { x: pt.x + 15, y: pt.y - 15 },
            { x: pt.x + 15, y: pt.y }
          ];
      const markObj = { type: 'but', isPolyline: true, points: pts, color: col, width: Math.max(1.6, w * 0.75) };
      if (found && found.ref) markObj.cornerRightAngleRef = found.ref;
      list.push(markObj);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify('∟ Đã đặt ký hiệu góc vuông!');
      return;
    }

    if (gs.mode === 'cung_quet_tron') {
      let pRef = sp;
      if (!pRef) {
        let bestCir = null, bestProj = null, bestD = 24 / zoom;
        for (const o of list) {
          if (!o || o.hidden || o.type !== 'elip') continue;
          if (!o.isCircle && Math.abs(Math.abs(o.w) - Math.abs(o.h)) >= 2) continue;
          const proj = projectPointOntoObject(o, pt.x, pt.y);
          if (proj && proj.dist < bestD) { bestD = proj.dist; bestCir = o; bestProj = proj; }
        }
        if (!bestCir || !bestProj) {
          notify('⚠️ Hãy chạm vào điểm nằm trên đường tròn!');
          return;
        }
        ensureGeomId(bestCir);
        pushUndo(sid);
        const pObj = {
          type: 'diem', x: bestProj.x, y: bestProj.y, text: nextPointLabel(), color: col,
          onObjRef: { kind: 'elip', id: bestCir.id, theta: bestProj.theta }
        };
        ensureGeomId(pObj);
        list.push(pObj);
        pRef = { kind: 'diem', id: pObj.id, x: pObj.x, y: pObj.y };
      }
      gs.picks.push(pRef);
      if (gs.picks.length < 2) {
        setGeomGuide('↪ <b>Cung quét (ĐTLG):</b> Bước 2: Chạm <b>điểm cuối M₂</b> trên đường tròn.');
        redrawSurface(sid);
        return;
      }
      const p1 = resolvePointRef(list, gs.picks[0]), p2 = resolvePointRef(list, gs.picks[1]);
      const cir = findCommonCircleForPoints(list, p1, p2, gs.picks[0], gs.picks[1]);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      if (!cir) {
        notify('⚠️ Hai điểm phải nằm trên cùng một đường tròn!');
        redrawSurface(sid);
        return;
      }
      createCircleSweepArc(sid, cir, gs.picks[0], gs.picks[1]);
      return;
    }

    if (gs.mode === 'tron_noi_tiep' || gs.mode === 'tron_ngoai_tiep') {
      const tcMode = gs.mode === 'tron_noi_tiep' ? 'in' : 'circum';
      const tri = gs.picks.length === 0 ? findNearestTriangleForGeom(list, pos.x, pos.y, 36 / zoom) : null;
      const tappedTriVertex = tri && tri.points.some((v) => Math.hypot(v.x - pos.x, v.y - pos.y) <= 16 / zoom);
      let ptRefs = null;
      if (tri && !tappedTriVertex && (!sp || Math.hypot(sp.x - pos.x, sp.y - pos.y) > 8 / zoom || list.some((o) => o && o.type === 'elip' && o.triangleCircleRef && o.triangleCircleRef.centerId === sp.id))) {
        ensureGeomId(tri);
        ptRefs = [0, 1, 2].map((vIdx) => ({ kind: 'poly', id: tri.id, vIdx, x: tri.points[vIdx].x, y: tri.points[vIdx].y }));
      } else {
        let pRef = sp;
        if (!pRef) {
          const lbl = nextPointLabel();
          pushUndo(sid);
          const pObj = { type: 'diem', x: pt.x, y: pt.y, text: lbl, color: col };
          ensureGeomId(pObj);
          list.push(pObj);
          pRef = { kind: 'diem', id: pObj.id, x: pt.x, y: pt.y };
        }
        gs.picks.push(pRef);
        if (gs.picks.length < 3) {
          setGeomGuide(`Đã chọn ${gs.picks.length}/3 điểm — chạm tiếp điểm thứ ${gs.picks.length + 1}.`);
          redrawSurface(sid);
          return;
        }
        ptRefs = gs.picks.slice(0, 3);
      }
      createTriangleCircleFromRefs(sid, list, tcMode, ptRefs, col, w, state.dashed);
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      return;
    }

    if (gs.mode === 'tiep_tuyen') {
      if (gs.picks.length === 0) {
        const cir = findNearestCircleForGeom(list, pos.x, pos.y, 36 / zoom);
        if (!cir) { notify('⚠️ Hãy chạm vào đường tròn cần dựng tiếp tuyến!'); return; }
        ensureGeomId(cir);
        gs.picks.push(cir);
        setGeomGuide('Bước 2: Chạm 1 <b>điểm trên đường tròn</b> hoặc <b>điểm ngoài đường tròn</b>.');
        notify('Đã chọn đường tròn — chạm tiếp điểm trên đường tròn hoặc điểm ngoài đường tròn!');
        return;
      }
      const cir = gs.picks[0];
      const cx = cir.x + cir.w * 0.5, cy = cir.y + cir.h * 0.5, r = Math.abs(cir.w * 0.5);
      const targetPt = sp ? { x: sp.x, y: sp.y } : pt;
      const dx = targetPt.x - cx, dy = targetPt.y - cy, d = Math.hypot(dx, dy);
      if (d < r - 8) {
        notify('⚠️ Điểm nằm bên trong đường tròn, không kẻ được tiếp tuyến!');
        return;
      }
      pushUndo(sid);
      ensureGeomId(cir);
      if (Math.abs(d - r) <= 8) {
        // Điểm trên đường tròn -> 1 tiếp tuyến tại tiếp điểm
        const theta = Math.atan2(dy, dx);
        const tx = cx + r * Math.cos(theta), ty = cy + r * Math.sin(theta);
        let tRef = sp;
        if (!tRef) {
          const lbl = nextPointLabel();
          const tObj = { type: 'diem', x: tx, y: ty, text: lbl, color: col, onObjRef: { kind: 'elip', id: cir.id, theta } };
          ensureGeomId(tObj);
          list.push(tObj);
          tRef = { kind: 'diem', id: tObj.id, x: tx, y: ty };
        }
        const ux = -Math.sin(theta), uy = Math.cos(theta);
        const halfLen = Math.max(110, r * 1.4);
        list.push({
          type: 'duong',
          x1: tx - ux * halfLen, y1: ty - uy * halfLen,
          x2: tx + ux * halfLen, y2: ty + uy * halfLen,
          tangentLineRef: { circleId: cir.id, ptRef: tRef },
          color: col, width: w, dashed: state.dashed
        });
        notify('📐 Đã dựng tiếp tuyến tại điểm trên đường tròn!');
      } else {
        // Điểm ngoài đường tròn -> 2 tiếp tuyến MT1, MT2
        let mRef = sp;
        if (!mRef) {
          const mLbl = nextPointLabel();
          const mObj = { type: 'diem', x: targetPt.x, y: targetPt.y, text: mLbl, color: col };
          ensureGeomId(mObj);
          list.push(mObj);
          mRef = { kind: 'diem', id: mObj.id, x: targetPt.x, y: targetPt.y };
        }
        const alpha = Math.atan2(dy, dx), beta = Math.acos(r / d);
        for (const side of [1, -1]) {
          const ang = alpha + side * beta;
          const tx = cx + r * Math.cos(ang), ty = cy + r * Math.sin(ang);
          const tLbl = nextPointLabel();
          const tObj = {
            type: 'diem',
            x: tx, y: ty,
            text: tLbl,
            color: col,
            tangentPtRef: { circleId: cir.id, ptRef: mRef, side }
          };
          ensureGeomId(tObj);
          list.push(tObj);
          list.push({
            type: 'duong',
            x1: targetPt.x, y1: targetPt.y,
            x2: tx, y2: ty,
            p1Ref: mRef,
            p2Ref: { kind: 'diem', id: tObj.id, x: tx, y: ty },
            color: col, width: w, dashed: state.dashed
          });
        }
        notify('📐 Đã dựng 2 tiếp tuyến từ điểm ngoài đến đường tròn!');
      }
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
    }

    if (gs.mode === 'hop_luc' || gs.mode === 'luc_doi' || gs.mode === 'phan_tich_luc') {
      const pickTol = 36 / zoom;
      let bestVec = null, bestD = pickTol;
      for (let i = list.length - 1; i >= 0; i--) {
        const cand = list[i];
        if (!cand || cand.hidden || cand.type !== 'mui_ten') continue;
        if (gs.picks[0] === cand) continue;
        const d = NKInkEngine.hitDistanceToObject(cand, pos.x, pos.y);
        if (d < bestD) { bestD = d; bestVec = cand; }
      }
      if (!bestVec) {
        notify('⚠️ Hãy chạm gần vào một vectơ lực (mũi tên)!');
        return;
      }
      if (gs.mode === 'luc_doi') {
        geomConstructState = null;
        setGeomGuide('Sẵn sàng.');
        createOppositeForce(sid, bestVec);
        return;
      }
      if (gs.mode === 'phan_tich_luc') {
        geomConstructState = null;
        setGeomGuide('Sẵn sàng.');
        createForceDecomposition(sid, bestVec);
        return;
      }
      if (gs.picks.length === 0) {
        gs.picks.push(bestVec);
        setGeomGuide('Bước 2: Chạm vào <b>vectơ lực thứ hai</b>.');
        notify('Đã chọn lực thứ 1 — chạm tiếp lực thứ 2.');
        return;
      }
      const v1 = gs.picks[0];
      geomConstructState = null;
      setGeomGuide('Sẵn sàng.');
      createForceResultant(sid, v1, bestVec);
    }

    // === CÁC CÔNG CỤ TOÁN BỔ SUNG CHUẨN GEOGEBRA ===
    if (gs.mode === 'dan_huy_dan_diem') {
      if (!sp || sp.kind !== 'diem') { notify('⚠️ Hãy chạm vào một điểm (A, B, C...) để dán / hủy dán!'); return; }
      const dObj = list.find((o) => o && o.id === sp.id);
      if (!dObj) return;
      pushUndo(sid);
      if (dObj.attachRef) {
        delete dObj.attachRef;
        notify(`📍 Đã hủy dán điểm ${dObj.text || ''} (kéo tự do).`);
      } else {
        const host = list.find((o) => o && !o.hidden && o !== dObj && (o.type === 'duong' || o.type === 'elip' || o.type === 'da_giac'));
        if (host) {
          dObj.attachRef = { objId: host.id };
          notify(`📍 Đã dán điểm ${dObj.text || ''} vào hình.`);
        } else {
          notify('⚠️ Chưa có đoạn/đường tròn/đa giác nào để dán!');
        }
      }
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      return;
    }

    if (gs.mode === 'cuc_tri_nghiem') {
      const gObj = list.find((o) => o && !o.hidden && o.type === 'do_thi');
      if (!gObj || typeof NKMathPlotBBT === 'undefined') {
        notify('⚠️ Hãy vẽ một Đồ thị (/dothi ...) trên bảng trước!');
        geomConstructState = null;
        return;
      }
      const an = NKMathPlotBBT.analyzeFunction(gObj.expr || 'x^3 - 3x^2 + 2');
      const ox = gObj.x + gObj.w * 0.5, oy = gObj.y + gObj.h * 0.5;
      const sx = gObj.w / 9, sy = gObj.h / 9;
      pushUndo(sid);
      let cnt = 0;
      an.nodes.forEach((n) => {
        if (n.kind !== 'crit') return;
        const wy = an.fn(n.x);
        if (Math.abs(n.x) <= 4.5 && Math.abs(wy) <= 4.5) {
          const p = { type: 'diem', x: ox + n.x * sx, y: oy - wy * sy, text: nextPointLabel(), color: '#F59E0B' };
          ensureGeomId(p); list.push(p); cnt++;
        }
      });
      // Nghiệm giao Ox (Roots)
      for (let x = -4.2; x <= 4.2; x += 0.15) {
        const y1 = an.fn(x), y2 = an.fn(x + 0.15);
        if (Number.isFinite(y1) && Number.isFinite(y2) && y1 * y2 <= 0) {
          const rx = Math.abs(y1 - y2) > 1e-6 ? x - y1 * 0.15 / (y2 - y1) : x;
          const p = { type: 'diem', x: ox + rx * sx, y: oy, text: nextPointLabel(), color: '#10B981' };
          ensureGeomId(p); list.push(p); cnt++;
        }
      }
      geomConstructState = null;
      setTool('chinh_hinh_dong');
      setGeomGuide('Sẵn sàng.');
      redrawSurface(sid);
      notify(`📍 Đã chấm ${cnt} điểm cực trị & giao trục Ox trên đồ thị!`);
      return;
    }

    if (gs.mode === 'doan_do_dai_co_dinh') {
      if (gs.picks.length === 0) {
        const p1 = sp || { kind: 'pt', x: pt.x, y: pt.y };
        if (!sp) {
          pushUndo(sid);
          const pObj = { type: 'diem', x: pt.x, y: pt.y, text: nextPointLabel(), color: col };
          ensureGeomId(pObj); list.push(pObj);
          p1.id = pObj.id; p1.kind = 'diem';
        }
        const lenStr = window.prompt('Nhập độ dài đoạn thẳng (cm, quy ước 1 cm = 40 px):', '4');
        const lenCm = parseFloat((lenStr || '').replace(',', '.'));
        if (!Number.isFinite(lenCm) || lenCm <= 0) { geomConstructState = null; return; }
        gs.fixedLenPx = lenCm * 40;
        gs.picks.push(p1);
        setGeomGuide('Bước 2: Chạm hướng của điểm cuối.');
        redrawSurface(sid);
        return;
      }
      const p1 = resolvePointRef(list, gs.picks[0]) || gs.picks[0];
      const ang = Math.atan2(pt.y - p1.y, pt.x - p1.x);
      const ex = p1.x + Math.cos(ang) * gs.fixedLenPx;
      const ey = p1.y + Math.sin(ang) * gs.fixedLenPx;
      pushUndo(sid);
      const p2Obj = { type: 'diem', x: ex, y: ey, text: nextPointLabel(), color: col };
      ensureGeomId(p2Obj); list.push(p2Obj);
      const segObj = { type: 'duong', x1: p1.x, y1: p1.y, x2: ex, y2: ey, color: col, width: activeWidth() };
      ensureGeomId(segObj); list.push(segObj);
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify(`╱ Đã dựng đoạn thẳng dài ${(gs.fixedLenPx / 40).toFixed(2)} cm!`);
      return;
    }

    if (gs.mode === 'da_giac_deu') {
      const pRef = sp || (() => { const o = { type: 'diem', x: pt.x, y: pt.y, text: nextPointLabel(), color: col }; ensureGeomId(o); pushUndo(sid); list.push(o); return { kind: 'diem', id: o.id, x: pt.x, y: pt.y }; })();
      gs.picks.push(pRef);
      if (gs.picks.length === 1) { setGeomGuide('Bước 2: Chạm điểm thứ hai (cạnh đáy AB).'); redrawSurface(sid); return; }
      const A = resolvePointRef(list, gs.picks[0]) || gs.picks[0];
      const B = resolvePointRef(list, gs.picks[1]) || gs.picks[1];
      const nStr = window.prompt('Nhập số cạnh của đa giác đều (n ≥ 3):', '5');
      const n = parseInt(nStr, 10);
      if (!Number.isFinite(n) || n < 3) { geomConstructState = null; return; }
      const pts = NKMathGeomExtra.regularPolygonVertices(A, B, n);
      pushUndo(sid);
      const polyObj = { type: 'da_giac', points: pts, color: col, width: activeWidth(), fill: false };
      ensureGeomId(polyObj); list.push(polyObj);
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify(`⬟ Đã dựng đa giác đều ${n} cạnh!`);
      return;
    }

    if (gs.mode === 'duong_tron_tam_ban_kinh') {
      const O = sp || pt;
      const rStr = window.prompt('Nhập bán kính đường tròn R (cm, 1 cm = 40 px):', '2.5');
      const rCm = parseFloat((rStr || '').replace(',', '.'));
      if (!Number.isFinite(rCm) || rCm <= 0) { geomConstructState = null; return; }
      const r = rCm * 40;
      pushUndo(sid);
      const cObj = { type: 'elip', x: O.x - r, y: O.y - r, w: 2 * r, h: 2 * r, color: col, width: activeWidth() };
      ensureGeomId(cObj); list.push(cObj);
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify(`⭕ Đã dựng đường tròn R = ${rCm} cm!`);
      return;
    }

    if (gs.mode === 'duong_tron_3_diem') {
      const pRef = sp || (() => { const o = { type: 'diem', x: pt.x, y: pt.y, text: nextPointLabel(), color: col }; ensureGeomId(o); pushUndo(sid); list.push(o); return { kind: 'diem', id: o.id, x: pt.x, y: pt.y }; })();
      gs.picks.push(pRef);
      if (gs.picks.length < 3) { setGeomGuide(`Bước ${gs.picks.length + 1}: Chạm điểm thứ ${gs.picks.length + 1}.`); redrawSurface(sid); return; }
      const A = resolvePointRef(list, gs.picks[0]) || gs.picks[0];
      const B = resolvePointRef(list, gs.picks[1]) || gs.picks[1];
      const C = resolvePointRef(list, gs.picks[2]) || gs.picks[2];
      const circ = NKMathGeomExtra.circleThrough3Points(A, B, C);
      if (!circ) { notify('⚠️ 3 điểm thẳng hàng!'); geomConstructState = null; return; }
      pushUndo(sid);
      const cObj = { type: 'elip', x: circ.cx - circ.r, y: circ.cy - circ.r, w: 2 * circ.r, h: 2 * circ.r, color: col, width: activeWidth() };
      ensureGeomId(cObj); list.push(cObj);
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify('⭕ Đã dựng đường tròn đi qua 3 điểm!');
      return;
    }

    if (gs.mode === 'cung_tron_tam_2_diem' || gs.mode === 'hinh_quat_tam_2_diem') {
      const pRef = sp || (() => { const o = { type: 'diem', x: pt.x, y: pt.y, text: nextPointLabel(), color: col }; ensureGeomId(o); pushUndo(sid); list.push(o); return { kind: 'diem', id: o.id, x: pt.x, y: pt.y }; })();
      gs.picks.push(pRef);
      if (gs.picks.length === 1) { setGeomGuide('Bước 2: Chạm điểm đầu cung (A).'); redrawSurface(sid); return; }
      if (gs.picks.length === 2) { setGeomGuide('Bước 3: Chạm điểm định hướng kết thúc (B).'); redrawSurface(sid); return; }
      const O = resolvePointRef(list, gs.picks[0]) || gs.picks[0];
      const A = resolvePointRef(list, gs.picks[1]) || gs.picks[1];
      const B = resolvePointRef(list, gs.picks[2]) || gs.picks[2];
      const r = Math.max(12, Math.hypot(A.x - O.x, A.y - O.y));
      const a1 = Math.atan2(A.y - O.y, A.x - O.x);
      const a2 = Math.atan2(B.y - O.y, B.x - O.x);
      pushUndo(sid);
      const obj = { type: gs.mode === 'hinh_quat_tam_2_diem' ? 'hinh_quat' : 'cung_tron', cx: O.x, cy: O.y, r, startAngle: a1, endAngle: a2, anticlockwise: true, color: col, width: activeWidth() };
      ensureGeomId(obj); list.push(obj);
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify(gs.mode === 'hinh_quat_tam_2_diem' ? '◔ Đã dựng hình quạt tròn!' : '⌒ Đã dựng cung tròn!');
      return;
    }

    if (gs.mode === 'cung_tron_3_diem' || gs.mode === 'hinh_quat_3_diem') {
      const pRef = sp || (() => { const o = { type: 'diem', x: pt.x, y: pt.y, text: nextPointLabel(), color: col }; ensureGeomId(o); pushUndo(sid); list.push(o); return { kind: 'diem', id: o.id, x: pt.x, y: pt.y }; })();
      gs.picks.push(pRef);
      if (gs.picks.length < 3) { setGeomGuide(`Bước ${gs.picks.length + 1}: Chạm điểm thứ ${gs.picks.length + 1}.`); redrawSurface(sid); return; }
      const A = resolvePointRef(list, gs.picks[0]) || gs.picks[0];
      const B = resolvePointRef(list, gs.picks[1]) || gs.picks[1];
      const C = resolvePointRef(list, gs.picks[2]) || gs.picks[2];
      const circ = NKMathGeomExtra.circleThrough3Points(A, B, C);
      if (!circ) { notify('⚠️ 3 điểm thẳng hàng!'); geomConstructState = null; return; }
      const angs = NKMathGeomExtra.arcAngles3Points(circ.cx, circ.cy, A, B, C);
      pushUndo(sid);
      const obj = { type: gs.mode === 'hinh_quat_3_diem' ? 'hinh_quat' : 'cung_tron', cx: circ.cx, cy: circ.cy, r: circ.r, ...angs, color: col, width: activeWidth() };
      ensureGeomId(obj); list.push(obj);
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify(gs.mode === 'hinh_quat_3_diem' ? '◔ Đã dựng hình quạt qua 3 điểm!' : '⌒ Đã dựng cung tròn qua 3 điểm!');
      return;
    }

    if (gs.mode === 'conic_elip_3_diem' || gs.mode === 'conic_hypebol') {
      const pRef = sp || pt;
      gs.picks.push({ x: pRef.x, y: pRef.y });
      if (gs.picks.length === 1) { setGeomGuide('Bước 2: Chạm tiêu điểm F₂.'); return; }
      if (gs.picks.length === 2) { setGeomGuide('Bước 3: Chạm điểm M thuộc đường cô-níc.'); return; }
      const [F1, F2, M] = gs.picks;
      pushUndo(sid);
      if (gs.mode === 'conic_elip_3_diem') {
        const cx = (F1.x + F2.x) * 0.5, cy = (F1.y + F2.y) * 0.5;
        const c = Math.hypot(F2.x - F1.x, F2.y - F1.y) * 0.5;
        const a = Math.max(c + 8, (Math.hypot(M.x - F1.x, M.y - F1.y) + Math.hypot(M.x - F2.x, M.y - F2.y)) * 0.5);
        const b = Math.sqrt(Math.max(16, a * a - c * c));
        const ang = Math.atan2(F2.y - F1.y, F2.x - F1.x);
        const eObj = { type: 'elip', x: cx - a, y: cy - b, w: 2 * a, h: 2 * b, angle: ang, color: col, width: activeWidth() };
        ensureGeomId(eObj); list.push(eObj);
      } else {
        const hObj = { type: 'hypebol_conic', f1x: F1.x, f1y: F1.y, f2x: F2.x, f2y: F2.y, mx: M.x, my: M.y, cx: (F1.x + F2.x) * 0.5, cy: (F1.y + F2.y) * 0.5, color: col, width: activeWidth() };
        ensureGeomId(hObj); list.push(hObj);
      }
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify(gs.mode === 'conic_elip_3_diem' ? '⬭ Đã dựng Elip!' : ')( Đã dựng Hypebôn!');
      return;
    }

    if (gs.mode === 'conic_parabol') {
      const pRef = sp || pt;
      gs.picks.push({ x: pRef.x, y: pRef.y });
      if (gs.picks.length === 1) { setGeomGuide('Bước 2: Chạm điểm thứ 1 trên đường chuẩn d.'); return; }
      if (gs.picks.length === 2) { setGeomGuide('Bước 3: Chạm điểm thứ 2 trên đường chuẩn d.'); return; }
      const [F, D1, D2] = gs.picks;
      pushUndo(sid);
      const pObj = { type: 'parabol_conic', fx: F.x, fy: F.y, d1x: D1.x, d1y: D1.y, d2x: D2.x, d2y: D2.y, color: col, width: activeWidth() };
      ensureGeomId(pObj); list.push(pObj);
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify('⌒ Đã dựng Parabôn!');
      return;
    }

    if (gs.mode === 'tinh_tien_vecto' || gs.mode === 'quay_quanh_diem' || gs.mode === 'vi_tu_tam_o') {
      if (gs.picks.length === 0) {
        const idx = NKInkEngine.findTopObjectAt ? NKInkEngine.findTopObjectAt(list, pt.x, pt.y, 16) : -1;
        if (idx < 0 || !list[idx]) { notify('⚠️ Bước 1: Hãy chạm vào hình cần biến hình!'); return; }
        gs.targetObj = list[idx];
        gs.picks.push({ kind: 'obj' });
        if (gs.mode === 'tinh_tien_vecto') setGeomGuide('Bước 2: Chạm điểm đầu và điểm cuối vectơ tịnh tiến.');
        else setGeomGuide('Bước 2: Chạm tâm phép biến hình O.');
        return;
      }
      if (gs.mode === 'tinh_tien_vecto') {
        gs.picks.push({ x: (sp || pt).x, y: (sp || pt).y });
        if (gs.picks.length === 2) { setGeomGuide('Bước 3: Chạm điểm cuối vectơ tịnh tiến.'); return; }
        const P1 = gs.picks[1], P2 = gs.picks[2];
        const cloned = NKMathGeomExtra.cloneTransformedObject(gs.targetObj, 'translate', { dx: P2.x - P1.x, dy: P2.y - P1.y });
        if (cloned) { pushUndo(sid); ensureGeomId(cloned); list.push(cloned); }
        geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
        notify('↗️ Đã thực hiện Phép tịnh tiến!');
        return;
      }
      const O = sp || pt;
      if (gs.mode === 'quay_quanh_diem') {
        const degStr = window.prompt('Nhập góc quay α (độ, dương = ngược chiều KĐH):', '60');
        const deg = parseFloat((degStr || '').replace(',', '.'));
        if (!Number.isFinite(deg)) { geomConstructState = null; return; }
        const cloned = NKMathGeomExtra.cloneTransformedObject(gs.targetObj, 'rotate', { cx: O.x, cy: O.y, deg });
        if (cloned) { pushUndo(sid); ensureGeomId(cloned); list.push(cloned); }
        notify(`🔄 Đã quay hình ${deg}° quanh tâm!`);
      } else {
        const kStr = window.prompt('Nhập tỉ số vị tự k (vd: 1.5 hoặc -0.5):', '1.5');
        const k = parseFloat((kStr || '').replace(',', '.'));
        if (!Number.isFinite(k) || k === 0) { geomConstructState = null; return; }
        const cloned = NKMathGeomExtra.cloneTransformedObject(gs.targetObj, 'dilate', { cx: O.x, cy: O.y, k });
        if (cloned) { pushUndo(sid); ensureGeomId(cloned); list.push(cloned); }
        notify(`🔍 Đã vị tự hình với tỉ số k = ${k}!`);
      }
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      return;
    }

    if (gs.mode === 'do_dien_tich') {
      const idx = NKInkEngine.findTopObjectAt ? NKInkEngine.findTopObjectAt(list, pt.x, pt.y, 18) : -1;
      if (idx < 0 || !list[idx]) { notify('⚠️ Chạm vào đa giác, hình tròn hoặc hình quạt để đo diện tích!'); return; }
      const area = NKMathGeomExtra.computeAreaCm2(list[idx]);
      if (area === null) { notify('⚠️ Chỉ hỗ trợ đo diện tích Đa giác, Hình chữ nhật, Hình tròn/Elip, Hình quạt!'); return; }
      pushUndo(sid);
      const lblObj = { type: 'chu', x: pt.x - 20, y: pt.y - 10, text: `S = ${area.toFixed(2)} cm²`, fontSize: 16, color: col };
      ensureGeomId(lblObj); list.push(lblObj);
      geomConstructState = null; setTool('chinh_hinh_dong'); setGeomGuide('Sẵn sàng.'); redrawSurface(sid);
      notify(`📏 Diện tích đo được: S = ${area.toFixed(2)} cm²`);
      return;
    }
  }

  function insertPresetShape(shapeId, label) {
    const sid = activeSid(), surf = surfaces[sid];
    if (!surf) return;
    ensureStacks(sid);
    pushUndo(sid);
    const center = getViewportCenterWorld(sid);
    const objs = NKInkEngine.createMathPhysicsPresets(
      shapeId,
      center.x,
      center.y,
      { color: activeColor(), width: activeWidth() }
    );
    const startIdx = state.annots[sid].length;
    if (typeof ensureGeomId === 'function') objs.forEach((o) => { if (o) ensureGeomId(o); });
    state.annots[sid].push(...objs);
    if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(state.annots[sid]);
    const isDynCreated = Boolean(objs[0] && objs[0].isDynamicsLab);
    const isMeasCreated = Boolean(objs[0] && objs[0].isMeasurementLab);
    const isKinCreated = Boolean(objs[0] && objs[0].isKinematicsLab);
    const isOwCreated = Boolean(objs[0] && objs[0].isOscWaveLab);
    const isVL12Created = Boolean(objs[0] && objs[0].isVL12Lab);
    state.selectedIndices = (shapeId === 'duong_tron_luong_giac_ddh' || shapeId === 'vat_mat_phang_nghieng' || shapeId === 'vat_mat_phang_ngang' || shapeId === 'nua_duong_tron' || shapeId === 'vl10_newton_lab' || shapeId === 'nem_ngang' || shapeId === 'nem_xien' || isDynCreated || isMeasCreated || isKinCreated || isOwCreated || isVL12Created) ? [] : objs.map((_, k) => startIdx + k);
    setTool('chinh_hinh_dong');
    redrawSurface(sid);
    geomSubmenu.classList.add('hidden');
    if ((shapeId === 'vl10_newton_lab' || shapeId === 'nem_ngang' || shapeId === 'nem_xien' || isDynCreated || isMeasCreated || isKinCreated || isOwCreated || isVL12Created) && objs[0] && typeof openPhysCtrlPanel === 'function') {
      openPhysCtrlPanel(sid, objs[0]);
      notify(shapeId === 'vl10_newton_lab'
        ? '⚡ Đã mở Khung dựng 3 Định luật Newton & Động lực học!'
        : (isVL12Created ? `🔥 Đã mở mô hình Vật lí 12: ${label}` : (isOwCreated ? `🌊 Đã mở khung Dao động & Sóng: ${label}` : (isKinCreated ? `🚗 Đã mở khung Động học: ${label}` : (isMeasCreated ? `📏 Đã chèn dụng cụ đo: ${label}` : `🎯 Đã mở mô phỏng ${label}!`)))));
      return;
    }
    notify(`📐 Đã dựng ${label} (Kéo các đỉnh để biến dạng giữ nguyên tính chất hình học!).`);
  }

  function showGeomSubmenu(items) {
    geomSubmenu.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'geom-sub-grid';
    items.forEach((it) => {
      const b = document.createElement('button');
      b.className = 'gsub-btn';
      b.textContent = it.label;
      b.addEventListener('click', it.action);
      grid.appendChild(b);
    });
    geomSubmenu.appendChild(grid);
    geomSubmenu.classList.remove('hidden');
  }

  let activeDungThemTab = 'ly10';
  let subReorderMode = false;
  let subReorderFirstKey = null;

  function loadSubOrderMap() {
    try { return JSON.parse(localStorage.getItem('nkpdf_geom_sub_order') || '{}'); } catch (_) { return {}; }
  }
  function saveSubOrderMap(map) {
    try { localStorage.setItem('nkpdf_geom_sub_order', JSON.stringify(map)); } catch (_) {}
  }

  function getDungThemCatalog() {
    const pick2Forces = () => {
      const sid = activeSid(), list = state.annots[sid] || [];
      const vecs = state.selectedIndices.map((idx) => list[idx]).filter((o) => o && !o.hidden && o.type === 'mui_ten');
      if (vecs.length === 2) {
        if (geomSubmenu) geomSubmenu.classList.add('hidden');
        createForceResultant(sid, vecs[0], vecs[1]);
      } else {
        startGeomConstruction('hop_luc');
      }
    };
    const pick1ForceOpp = () => {
      const sid = activeSid(), list = state.annots[sid] || [];
      const vecs = state.selectedIndices.map((idx) => list[idx]).filter((o) => o && !o.hidden && o.type === 'mui_ten');
      if (vecs.length === 1) {
        if (geomSubmenu) geomSubmenu.classList.add('hidden');
        createOppositeForce(sid, vecs[0]);
      } else {
        startGeomConstruction('luc_doi');
      }
    };
    const pick1ForceDecomp = () => {
      const sid = activeSid(), list = state.annots[sid] || [];
      const vecs = state.selectedIndices.map((idx) => list[idx]).filter((o) => o && !o.hidden && o.type === 'mui_ten');
      if (vecs.length === 1) {
        if (geomSubmenu) geomSubmenu.classList.add('hidden');
        createForceDecomposition(sid, vecs[0]);
      } else {
        startGeomConstruction('phan_tich_luc');
      }
    };
    return {
      toan: [
        // 1. Nhóm ĐIỂM
        { id: 'diem_moi', mathGroup: 'diem', label: '📍 Điểm mới (A, B, C...)', action: () => { setTool('them_diem'); geomToolbar?.classList.add('hidden'); geomSubmenu?.classList.add('hidden'); notify('📍 Chạm lên bảng để đặt điểm mới.'); } },
        { id: 'diem_truot', mathGroup: 'diem', label: '🎯 Điểm trượt trên hình', action: () => startGeomConstruction('diem_tren_doi_tuong') },
        { id: 'trung_diem', mathGroup: 'diem', label: '📍 Trung điểm', action: () => startGeomConstruction('trung_diem') },
        { id: 'trong_tam', mathGroup: 'diem', label: '📍 Trọng tâm Δ (3 điểm)', action: () => startGeomConstruction('trong_tam_3_diem') },
        { id: 'chia_doan', mathGroup: 'diem', label: '📍 Điểm chia đoạn tỉ số k', action: () => startGeomConstruction('chia_doan_ti_so') },
        { id: 'giao_diem', mathGroup: 'diem', label: '✕ Giao điểm 2 đường', action: () => startGeomConstruction('giao_diem') },
        { id: 'chan_vg', mathGroup: 'diem', label: '📐 Chân đường cao', action: () => startGeomConstruction('chan_vuong_goc') },
        { id: 'dan_diem', mathGroup: 'diem', label: '📌 Dán / Hủy dán điểm', action: () => startGeomConstruction('dan_huy_dan_diem') },
        { id: 'cuc_tri_nghiem', mathGroup: 'diem', label: '📈 Cực trị & Nghiệm đồ thị', action: () => startGeomConstruction('cuc_tri_nghiem') },
        // 2. Nhóm ĐOẠN, TIA, VECTƠ & ĐƯỜNG
        { id: 'doan_thang_2_diem', mathGroup: 'duong', label: '╱ Đoạn thẳng qua 2 điểm', action: () => startGeomConstruction('doan_thang_2_diem') },
        { id: 'doan_co_dinh', mathGroup: 'duong', label: '📏 Đoạn độ dài cố định', action: () => startGeomConstruction('doan_do_dai_co_dinh') },
        { id: 'tia_2_diem', mathGroup: 'duong', label: '↦ Tia gốc A qua B', action: () => startGeomConstruction('tia_2_diem') },
        { id: 'vecto_2_diem', mathGroup: 'duong', label: '→ Vectơ AB (2 điểm)', action: () => startGeomConstruction('vecto_2_diem') },
        { id: 'bang_nhau', mathGroup: 'duong', label: '≍ Ký hiệu bằng nhau (|, ||)', action: () => startGeomConstruction('ky_hieu_bang_nhau') },
        { id: 'duong_qua_2_diem', mathGroup: 'duong', label: '⟷ Đường thẳng qua 2 điểm', action: () => startGeomConstruction('duong_qua_2_diem') },
        { id: 'song_song', mathGroup: 'duong', label: '⫽ Đường song song', action: () => startGeomConstruction('song_song') },
        { id: 'vuong_goc', mathGroup: 'duong', label: '⟂ Đường vuông góc', action: () => startGeomConstruction('vuong_goc') },
        { id: 'trung_truc', mathGroup: 'duong', label: '📐 Đường trung trực', action: () => startGeomConstruction('trung_truc') },
        { id: 'duong_phan_giac', mathGroup: 'duong', label: '∠ Đường phân giác (3 điểm)', action: () => startGeomConstruction('duong_phan_giac') },
        // 3. Nhóm ĐA GIÁC & KHÔNG GIAN
        { id: 'da_giac_tu_do', mathGroup: 'dagiac', label: '⬟ Đa giác tự do', action: () => { setTool('dung_da_giac'); geomToolbar?.classList.add('hidden'); geomSubmenu?.classList.add('hidden'); notify('⬟ Chạm từng đỉnh để vẽ đa giác (chạm lại đỉnh đầu để khép kín).'); } },
        { id: 'da_giac_deu', mathGroup: 'dagiac', label: '⬠ Đa giác đều (n cạnh)', action: () => startGeomConstruction('da_giac_deu') },
        { id: 'hinh_chop_3', mathGroup: 'dagiac', label: '🔺 Hình chóp S.ABC (Tứ diện)', action: () => insertPresetShape('hinh_chop_tam_giac', 'Hình chóp S.ABC') },
        { id: 'hinh_chop', mathGroup: 'dagiac', label: '🔺 Hình chóp S.ABCD', action: () => insertPresetShape('hinh_chop', 'Hình chóp S.ABCD') },
        { id: 'hinh_chop_deu', mathGroup: 'dagiac', label: '🔺 Hình chóp đều S.ABCD (SO)', action: () => insertPresetShape('hinh_chop_deu', 'Hình chóp đều S.ABCD') },
        { id: 'lang_tru_3', mathGroup: 'dagiac', label: "⬡ Lăng trụ đứng ABC.A'B'C'", action: () => insertPresetShape('lang_tru_tam_giac', "Lăng trụ ABC.A'B'C'") },
        { id: 'hinh_hop', mathGroup: 'dagiac', label: "🧊 Hình hộp / Lập phương", action: () => insertPresetShape('hinh_hop', "Hình hộp ABCD.A'B'C'D'") },
        { id: 'hinh_non', mathGroup: 'dagiac', label: '🍦 Hình nón (S, O, R)', action: () => insertPresetShape('hinh_non', 'Hình nón') },
        { id: 'hinh_tru', mathGroup: 'dagiac', label: "🛢 Hình trụ (O, O', R)", action: () => insertPresetShape('hinh_tru', 'Hình trụ') },
        { id: 'hinh_cau', mathGroup: 'dagiac', label: '🌐 Hình cầu (O, R)', action: () => insertPresetShape('hinh_cau', 'Hình cầu') },
        // 4. Nhóm ĐƯỜNG TRÒN, CUNG & QUẠT
        { id: 'dt_tam_diem', mathGroup: 'tron', label: '⭕ ĐT (Tâm & 1 điểm)', action: () => startGeomConstruction('duong_tron_tam_diem') },
        { id: 'dt_tam_r', mathGroup: 'tron', label: '⭕ ĐT (Tâm & bán kính R)', action: () => startGeomConstruction('duong_tron_tam_ban_kinh') },
        { id: 'dt_duong_kinh', mathGroup: 'tron', label: '⭕ ĐT đường kính 2 điểm', action: () => startGeomConstruction('duong_tron_duong_kinh') },
        { id: 'dt_3_diem', mathGroup: 'tron', label: '⭕ ĐT qua 3 điểm', action: () => startGeomConstruction('duong_tron_3_diem') },
        { id: 'dt_compa', mathGroup: 'tron', label: '⭕ ĐT Compa (Tâm & R=AB)', action: () => startGeomConstruction('duong_tron_compa') },
        { id: 'noi_tiep', mathGroup: 'tron', label: '⭕ ĐT nội tiếp Δ', action: () => startGeomConstruction('tron_noi_tiep') },
        { id: 'ngoai_tiep', mathGroup: 'tron', label: '⭕ ĐT ngoại tiếp Δ', action: () => startGeomConstruction('tron_ngoai_tiep') },
        { id: 'tiep_tuyen', mathGroup: 'tron', label: '📐 Tiếp tuyến ĐT', action: () => startGeomConstruction('tiep_tuyen') },
        { id: 'nua_dt', mathGroup: 'tron', label: '🌓 Nửa đường tròn (O, AB)', action: () => insertPresetShape('nua_duong_tron', 'Nửa đường tròn tâm O, đường kính AB') },
        { id: 'cung_tam_2_diem', mathGroup: 'tron', label: '⌒ Cung tròn (Tâm & 2 điểm)', action: () => startGeomConstruction('cung_tron_tam_2_diem') },
        { id: 'cung_3_diem', mathGroup: 'tron', label: '⌒ Cung tròn qua 3 điểm', action: () => startGeomConstruction('cung_tron_3_diem') },
        { id: 'quat_tam_2_diem', mathGroup: 'tron', label: '◔ Hình quạt (Tâm & 2 điểm)', action: () => startGeomConstruction('hinh_quat_tam_2_diem') },
        { id: 'quat_3_diem', mathGroup: 'tron', label: '◔ Hình quạt qua 3 điểm', action: () => startGeomConstruction('hinh_quat_3_diem') },
        { id: 'cung_quet', mathGroup: 'tron', label: '↪ Cung quét ngoài ĐT', action: () => startGeomConstruction('cung_quet_tron') },
        { id: 'dt_luong_giac', mathGroup: 'tron', label: '⭕ Đường tròn lượng giác', action: () => insertPresetShape('duong_tron_luong_giac', 'Đường tròn lượng giác') },
        // 5. Nhóm CÔ-NÍC
        { id: 'conic_elip', mathGroup: 'conic', label: '⬭ Elip chuẩn (F₁, F₂)', action: () => insertPresetShape('conic_elip', 'Elip chuẩn (F₁, F₂)') },
        { id: 'conic_elip_3d', mathGroup: 'conic', label: '⬭ Elip (F₁, F₂ & điểm M)', action: () => startGeomConstruction('conic_elip_3_diem') },
        { id: 'conic_parabol', mathGroup: 'conic', label: '⌒ Parabôn (F & đường chuẩn)', action: () => startGeomConstruction('conic_parabol') },
        { id: 'conic_hypebol', mathGroup: 'conic', label: ')( Hypebôn (F₁, F₂ & điểm M)', action: () => startGeomConstruction('conic_hypebol') },
        // 6. Nhóm PHÉP BIẾN HÌNH
        { id: 'doi_xung_tam', mathGroup: 'bienhinh', label: '⊙ Đối xứng qua điểm', action: () => startGeomConstruction('doi_xung_tam') },
        { id: 'doi_xung_truc', mathGroup: 'bienhinh', label: '🪞 Đối xứng qua đường', action: () => startGeomConstruction('doi_xung_truc') },
        { id: 'tinh_tien', mathGroup: 'bienhinh', label: '↗️ Phép tịnh tiến theo vectơ', action: () => startGeomConstruction('tinh_tien_vecto') },
        { id: 'phep_quay', mathGroup: 'bienhinh', label: '🔄 Phép quay quanh điểm α°', action: () => startGeomConstruction('quay_quanh_diem') },
        { id: 'phep_vi_tu', mathGroup: 'bienhinh', label: '🔍 Phép vị tự tâm O tỉ số k', action: () => startGeomConstruction('vi_tu_tam_o') },
        // 7. Nhóm ĐO ĐẠC & KÝ HIỆU
        { id: 'goc_vuong', mathGroup: 'do', label: '∟ Ký hiệu góc vuông', action: () => startGeomConstruction('ky_hieu_goc_vuong') },
        { id: 'goc_nhon', mathGroup: 'do', label: '∠ Ký hiệu góc', action: () => startGeomConstruction('ky_hieu_goc') },
        { id: 'do_do_dai', mathGroup: 'do', label: '📏 Đo độ dài đoạn', action: () => startGeomConstruction('do_do_dai') },
        { id: 'do_goc', mathGroup: 'do', label: '📐 Đo số đo góc (3 điểm)', action: () => startGeomConstruction('do_goc') },
        { id: 'do_dien_tich', mathGroup: 'do', label: '📏 Đo diện tích hình', action: () => startGeomConstruction('do_dien_tich') },
        // 8. Nhóm ĐỒ THỊ & BBT
        { id: 'bbt_tu_dong', mathGroup: 'dothi', label: '📊 Bảng biến thiên (/bbt)', action: () => { geomToolbar?.classList.add('hidden'); geomSubmenu?.classList.add('hidden'); const sid = activeSid(); const c = getViewportCenterWorld(sid); openInlineTextEditor(sid, c.x - 160, c.y - 80, window.innerWidth * 0.35, window.innerHeight * 0.3, 'chu', null); if (iteTextarea) { iteTextarea.value = '/bbt x^3 - 3x^2 + 2'; updateIteCmdSuggest(); } } },
        { id: 'dothi_tu_dong', mathGroup: 'dothi', label: '📈 Đồ thị tự động (/dothi)', action: () => { geomToolbar?.classList.add('hidden'); geomSubmenu?.classList.add('hidden'); const sid = activeSid(); const c = getViewportCenterWorld(sid); openInlineTextEditor(sid, c.x - 170, c.y - 140, window.innerWidth * 0.35, window.innerHeight * 0.3, 'chu', null); if (iteTextarea) { iteTextarea.value = '/dothi x^3 - 3x^2 + 2'; updateIteCmdSuggest(); } } },
        { id: 'dt_bac3', mathGroup: 'dothi', label: '📈 Đồ thị bậc 3 (2 cực trị)', action: () => insertPresetShape('do_thi_bac_3', 'Đồ thị hàm bậc 3') },
        { id: 'dt_bac4', mathGroup: 'dothi', label: '📈 Đồ thị bậc 4 trùng phương', action: () => insertPresetShape('do_thi_bac_4', 'Đồ thị hàm bậc 4') },
        { id: 'dt_phanthuc', mathGroup: 'dothi', label: '📈 Đồ thị (ax+b)/(cx+d) + TC', action: () => insertPresetShape('do_thi_phan_thuc', 'Đồ thị hàm phân thức 1/1') },
        { id: 'dt_mulog', mathGroup: 'dothi', label: '📈 Đồ thị Mũ & Logarit', action: () => insertPresetShape('do_thi_mu_log', 'Đồ thị Mũ & Logarit') }
      ],
      ly10: [
        { id: 'dyn_s01', label: '⚡ ĐL II: MP ngang (D01–D05)', action: () => insertPresetShape('vl10_dyn_s01_horizontal', 'ĐL II Newton: Mặt phẳng ngang (D01–D05)') },
        { id: 'dyn_s02', label: '⚡ ĐL II: MP nghiêng (D06–D12)', action: () => insertPresetShape('vl10_dyn_s02_incline', 'ĐL II Newton: Mặt phẳng nghiêng (D06–D12)') },
        { id: 'dyn_s03', label: '⚡ ĐL II: Nhiều MP (D13–D18)', action: () => insertPresetShape('vl10_dyn_s03_multi_surface', 'ĐL II Newton: Nhiều mặt phẳng liên tiếp (D13–D18)') },
        { id: 'dyn_s04', label: '⚡ ĐL II: Lực GĐ & F–t (D37–D45)', action: () => insertPresetShape('vl10_dyn_s04_piecewise_force', 'ĐL II Newton: Lực thay đổi theo giai đoạn & Đồ thị F–t (D37–D45)') },
        { id: 'dyn_s05', label: '⚡ ĐL II: Hệ nối dây (D19,D26,D43)', action: () => insertPresetShape('vl10_dyn_s05_connected_flat', 'ĐL II Newton: Hệ vật nối dây mặt ngang (D19, D26, D43)') },
        { id: 'dyn_friction', label: '🧱 Bài 18: Lực ma sát (Nghỉ·Trượt·Lăn)', action: () => insertPresetShape('vl10_dyn_friction', 'Bài 18: Lực ma sát (Nghỉ · Trượt · Lăn)') },
        { id: 'newton_lab', label: '⚡ 3 Định luật Newton', action: () => insertPresetShape('vl10_newton_lab', '3 Định luật Newton & Động lực học') },
        { id: 'dong_quy', label: '⚡ 2 lực đồng quy + F', action: () => { if (geomSubmenu) geomSubmenu.classList.add('hidden'); insertConcurrentForcesSample(activeSid()); } },
        { id: 'mp_nghieng', label: '🚗 Xe/Vật MP nghiêng', action: () => insertPresetShape('vat_mat_phang_nghieng', 'Động lực học: Mặt phẳng nghiêng') },
        { id: 'mp_ngang', label: '🚙 Xe/Vật MP ngang', action: () => insertPresetShape('vat_mat_phang_ngang', 'Động lực học: Mặt phẳng ngang') },
        { id: 'ptl_smart', label: '⚖️ Phân tích lực (8 dạng)', action: () => insertPresetShape('vl10_dyn_ptl', 'Phân tích lực & Cân bằng tĩnh (8 mô hình động)') },
        { id: 'dyn_projectile', label: '🚀 Chuyển động ném (4 dạng)', action: () => insertPresetShape('vl10_dyn_projectile', 'Chuyển động ném (Ngang · Xiên · Lên · Xuống)') },
        ...((typeof NKMeasurementLab !== 'undefined' && NKMeasurementLab.isEnabled() && typeof NKMeasurementRegistry !== 'undefined')
          ? NKMeasurementRegistry.entries
              .filter((e) => e.subject === 'ly10' && e.mainList !== false)
              .map((e) => ({
                id: e.id,
                label: e.shortLabel || e.title,
                action: () => insertPresetShape(e.shapeId, e.title)
              }))
          : [])
      ],
      ly11: [
        { id: 'dtlg', label: '⭕ Đường tròn LG', action: () => insertPresetShape('duong_tron_luong_giac', 'Đường tròn lượng giác') },
        { id: 'dtlg_ddh', label: '⭕ ĐTLG Dao động ĐH', action: () => insertPresetShape('duong_tron_luong_giac_ddh', 'ĐTLG Dao động điều hòa') },
        { id: 'truc_tg_ddh', label: '📏 Trục thời gian (-A..+A)', action: () => insertPresetShape('truc_thoi_gian_ddh', 'Trục thời gian Dao động điều hòa') },
        { id: 'cung_quet_11', label: '↪ Cung quét (ĐTLG)', action: () => startGeomConstruction('cung_quet_tron') },
        { id: 'giao_thoa', label: '〰️ Giao thoa sóng', action: () => insertPresetShape('giao_thoa_song', 'Giao thoa sóng 2 nguồn S₁, S₂') },
        { id: 'gt_as_1mau', label: '💡 Giao thoa AS (1 màu)', action: () => insertPresetShape('giao_thoa_as_1mau', 'Hệ vân giao thoa 1 ánh sáng đơn sắc') },
        { id: 'gt_as_2mau', label: '💡 Giao thoa AS (2 màu)', action: () => insertPresetShape('giao_thoa_as_2mau', 'Giao thoa 2 ánh sáng đơn sắc') },
        { id: 'gt_as_3mau', label: '💡 Giao thoa AS (3 màu)', action: () => insertPresetShape('giao_thoa_as_3mau', 'Giao thoa 3 ánh sáng đơn sắc') },
        { id: 'gt_as_trang', label: '🌈 Giao thoa AS trắng', action: () => insertPresetShape('giao_thoa_as_trang', 'Giao thoa ánh sáng trắng (7 màu)') },
        { id: 'sd_2co', label: '🌊 Sóng dừng (2 CĐ)', action: () => insertPresetShape('song_dung_2co', 'Sóng dừng 2 đầu cố định') },
        { id: 'sd_1co_1tu', label: '🌊 Sóng dừng (1 CĐ 1 TD)', action: () => insertPresetShape('song_dung_1co_1tu', 'Sóng dừng 1 đầu cố định, 1 đầu tự do') },
        { id: 'song_sin', label: '〰️ Sóng hình Sin/Cos', action: () => insertPresetShape('song_sin', 'Đồ thị sóng hình Sin') },
        { id: 'cllx', label: '🌀 Con lắc lò xo ngang', action: () => insertPresetShape('con_lac_lo_xo', 'Con lắc lò xo nằm ngang') },
        { id: 'cllx_dung', label: '🌀 Con lắc lò xo đứng', action: () => insertPresetShape('con_lac_lo_xo_dung', 'Con lắc lò xo thẳng đứng') },
        { id: 'cld', label: '⏱️ Con lắc đơn', action: () => insertPresetShape('con_lac_don', 'Con lắc đơn') },
        ...((typeof NKOscWaveLab !== 'undefined' && NKOscWaveLab.isEnabled() && typeof NKMeasurementRegistry !== 'undefined')
          ? NKMeasurementRegistry.entries
              .filter((e) => e.subject === 'ly11' && e.mainList !== false)
              .map((e) => ({
                id: e.id,
                label: e.shortLabel || e.title,
                action: () => insertPresetShape(e.shapeId, e.title)
              }))
          : [])
      ],
      ly12: [
        ...((typeof NKVL12Lab !== 'undefined' && NKVL12Lab.isEnabled() && typeof NKMeasurementRegistry !== 'undefined')
          ? NKMeasurementRegistry.entries
              .filter((e) => e.subject === 'ly12' && e.mainList !== false)
              .map((e) => ({
                id: e.id,
                label: e.shortLabel || e.title,
                action: () => insertPresetShape(e.shapeId, e.title)
              }))
          : [])
      ]
    };
  }

  function getNumberedCatalogItems(catalog, tabKey) {
    const prefixes = { toan: 'T', ly10: '10.', ly11: '11.', ly12: '12.' };
    const annotate = (k) => (catalog[k] || []).map((it, idx) => ({
      ...it,
      tabKey: k,
      tabNum: idx + 1,
      tabCode: `${prefixes[k] || ''}${idx + 1}`
    }));
    if (tabKey === 'all') {
      return [
        ...annotate('toan'),
        ...annotate('ly10'),
        ...annotate('ly11'),
        ...annotate('ly12')
      ];
    }
    return annotate(tabKey);
  }

  function setNumberedToolBtnContent(btn, badgeText, labelText) {
    btn.textContent = '';
    const badge = document.createElement('span');
    badge.className = 'gsub-idx';
    badge.textContent = badgeText;
    const lbl = document.createElement('span');
    lbl.className = 'gsub-lbl';
    lbl.textContent = labelText;
    btn.appendChild(badge);
    btn.appendChild(lbl);
  }

  let quickToanLyTab = 'ly10';
  function openFloatingQuickToanLy(targetSid = null) {
    const prev = document.getElementById('nk-quick-toan-ly-panel');
    if (prev) prev.remove();

    const panel = document.createElement('div');
    panel.id = 'nk-quick-toan-ly-panel';
    panel.style.cssText = [
      'position:fixed',
      'z-index:99995',
      'top:62px',
      'left:50%',
      'transform:translateX(-50%)',
      'width:min(780px, 92vw)',
      'max-height:72vh',
      'overflow-y:auto',
      'padding:10px 12px',
      'background:#F0F9FF',
      'border:1.5px solid #38BDF8',
      'border-radius:14px',
      'box-shadow:0 14px 38px rgba(0,0,0,0.42)',
      'display:flex',
      'flex-direction:column',
      'gap:8px'
    ].join(';');

    const renderBody = () => {
      panel.innerHTML = '';
      const catalog = getDungThemCatalog();
      const tabsBar = document.createElement('div');
      tabsBar.className = 'geom-sub-tabs';
      tabsBar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;';
      const tabs = [
        { key: 'toan', label: '📐 TOÁN' },
        { key: 'ly10', label: '⚡ LÍ 10' },
        { key: 'ly11', label: '🌊 LÍ 11' },
        { key: 'ly12', label: '🔥 LÍ 12' }
      ];
      tabs.forEach((t) => {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = 'gsub-tab' + (quickToanLyTab === t.key ? ' active' : '');
        tb.textContent = t.label;
        tb.addEventListener('click', (e) => {
          e.stopPropagation();
          quickToanLyTab = t.key;
          renderBody();
        });
        tabsBar.appendChild(tb);
      });

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '✕ Đóng';
      closeBtn.style.cssText = 'margin-left:auto;padding:5px 11px;border-radius:8px;border:1px solid #FCA5A5;background:#FEE2E2;color:#B91C1C;font-weight:700;font-size:12.5px;cursor:pointer;';
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        panel.remove();
      });
      tabsBar.appendChild(closeBtn);

      const grid = document.createElement('div');
      grid.className = 'geom-sub-grid';
      const items = getNumberedCatalogItems(catalog, quickToanLyTab);
      items.forEach((it) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'gsub-btn has-idx';
        const badgeText = quickToanLyTab === 'all' ? it.tabCode : String(it.tabNum);
        setNumberedToolBtnContent(b, badgeText, it.label);
        b.title = `[${it.tabCode}] ${it.label}`;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          panel.remove();
          if (targetSid === 'board' && state.mode !== 'board' && typeof openBangXanh === 'function') {
            openBangXanh(true);
          }
          it.action();
        });
        grid.appendChild(b);
      });

      panel.appendChild(tabsBar);
      panel.appendChild(grid);
    };

    renderBody();
    document.body.appendChild(panel);
    const closeOutside = (ev) => {
      if (!panel.contains(ev.target)) {
        panel.remove();
        window.removeEventListener('pointerdown', closeOutside, true);
      }
    };
    setTimeout(() => window.addEventListener('pointerdown', closeOutside, true), 60);
  }

  function renderDungThemMatrix() {
    const catalog = getDungThemCatalog();
    const orderMap = loadSubOrderMap();
    const getOrdered = (tabKey) => {
      const raw = getNumberedCatalogItems(catalog, tabKey);
      const saved = orderMap[tabKey];
      if (!Array.isArray(saved) || saved.length === 0) return raw;
      const byId = new Map(raw.map((it) => [it.id, it]));
      const res = [];
      saved.forEach((id) => { if (byId.has(id)) { res.push(byId.get(id)); byId.delete(id); } });
      byId.forEach((it) => res.push(it));
      return res;
    };

    geomSubmenu.innerHTML = '';
    const tabsBar = document.createElement('div');
    tabsBar.className = 'geom-sub-tabs';
    const tabs = [
      { key: 'toan', label: '📐 TOÁN' },
      { key: 'ly10', label: '⚡ LÍ 10' },
      { key: 'ly11', label: '🌊 LÍ 11' },
      { key: 'ly12', label: '🔥 LÍ 12' }
    ];
    tabs.forEach((t) => {
      const tb = document.createElement('button');
      tb.className = 'gsub-tab' + (activeDungThemTab === t.key ? ' active' : '');
      tb.textContent = t.label;
      tb.addEventListener('click', () => {
        activeDungThemTab = t.key;
        subReorderFirstKey = null;
        renderDungThemMatrix();
      });
      tabsBar.appendChild(tb);
    });

    const rb = document.createElement('button');
    rb.className = 'gsub-tab is-reorder' + (subReorderMode ? ' active' : '');
    rb.textContent = subReorderMode ? '✓ Xong' : '🔀 Sắp xếp';
    rb.title = 'Bật rồi chạm lần lượt 2 công cụ để đổi chỗ tùy ý';
    rb.addEventListener('click', () => {
      subReorderMode = !subReorderMode;
      subReorderFirstKey = null;
      renderDungThemMatrix();
      if (subReorderMode) notify('🔀 Chế độ Sắp xếp: Chạm lần lượt 2 ô để đổi vị trí cho nhau!');
    });
    tabsBar.appendChild(rb);

    if (subReorderMode) {
      const resetB = document.createElement('button');
      resetB.className = 'gsub-tab';
      resetB.textContent = '↺ Mặc định';
      resetB.addEventListener('click', () => {
        const m = loadSubOrderMap();
        delete m[activeDungThemTab];
        saveSubOrderMap(m);
        subReorderFirstKey = null;
        renderDungThemMatrix();
        notify('↺ Đã khôi phục thứ tự mặc định của mục này.');
      });
      tabsBar.appendChild(resetB);
    }

    geomSubmenu.appendChild(tabsBar);

    const grid = document.createElement('div');
    grid.className = 'geom-sub-grid';
    let items = getOrdered(activeDungThemTab);
    if (activeDungThemTab === 'toan' && typeof NKMathGeomExtra !== 'undefined') {
      if (!window._nkActiveSubMathGroup) window._nkActiveSubMathGroup = 'diem';
      const bar = document.createElement('div');
      bar.className = 'math-group-bar';
      NKMathGeomExtra.MATH_GROUPS.forEach((grp) => {
        const pb = document.createElement('button');
        pb.type = 'button';
        pb.className = 'math-group-pill' + (window._nkActiveSubMathGroup === grp.id ? ' active' : '');
        pb.textContent = grp.label.replace(/\s*\(\d+\)$/, '') + ' ▾';
        pb.addEventListener('click', () => {
          window._nkActiveSubMathGroup = grp.id;
          renderDungThemMatrix();
        });
        bar.appendChild(pb);
      });
      geomSubmenu.appendChild(bar);
      items = items.filter((it) => it.mathGroup === window._nkActiveSubMathGroup);
    }
    items.forEach((it, idx) => {
      const b = document.createElement('button');
      b.className = 'gsub-btn has-idx' + (subReorderMode && subReorderFirstKey === it.id ? ' reorder-pick' : '');
      const badgeText = activeDungThemTab === 'all' ? it.tabCode : String(idx + 1);
      setNumberedToolBtnContent(b, badgeText, it.label);
      b.title = `[${it.tabCode}] ${it.label}`;
      b.addEventListener('click', () => {
        if (!subReorderMode) {
          it.action();
          return;
        }
        if (!subReorderFirstKey) {
          subReorderFirstKey = it.id;
          renderDungThemMatrix();
          return;
        }
        if (subReorderFirstKey === it.id) {
          subReorderFirstKey = null;
          renderDungThemMatrix();
          return;
        }
        const ids = items.map((x) => x.id);
        const i1 = ids.indexOf(subReorderFirstKey), i2 = ids.indexOf(it.id);
        if (i1 >= 0 && i2 >= 0) {
          const tmp = ids[i1]; ids[i1] = ids[i2]; ids[i2] = tmp;
          const m = loadSubOrderMap();
          m[activeDungThemTab] = ids;
          saveSubOrderMap(m);
        }
        subReorderFirstKey = null;
        renderDungThemMatrix();
      });
      grid.appendChild(b);
    });
    geomSubmenu.appendChild(grid);
    geomSubmenu.classList.remove('hidden');
  }

  document.getElementById('gbtn-to-mien')?.addEventListener('click', () => {
    const modes = [
      { id: 'diagonal', label: '▨ Sọc chéo 45° (///)' },
      { id: 'back_diagonal', label: '▧ Sọc ngược (\\\\\\)' },
      { id: 'cross', label: '▦ Caro đan chéo (###)' },
      { id: 'horizontal', label: '▤ Gạch ngang (===)' },
      { id: 'vertical', label: '▥ Gạch dọc (|||)' },
      { id: 'dots', label: '⠿ Chấm bi (•••)' },
      { id: 'solid', label: '☑ Tô phẳng trong suốt' }
    ];
    showGeomSubmenu(modes.map((m) => ({
      label: m.label,
      action: () => {
        state.hatchMode = m.id;
        const sid = activeSid();
        if (state.selectedIndices.length > 0 && state.annots[sid]) {
          pushUndo(sid);
          state.selectedIndices.forEach((idx) => {
            const obj = state.annots[sid][idx];
            if (obj && obj.points) obj.hatch = m.id;
          });
          redrawSurface(sid);
          notify(`🎨 Đã áp dụng kiểu tô miền: ${m.label}`);
        } else {
          setTool('to_trong_suot');
          notify(`🎨 Đã chọn kiểu tô miền: ${m.label}. Kéo trên trang để vẽ miền tô.`);
        }
        geomSubmenu.classList.add('hidden');
      }
    })));
  });

  document.getElementById('gbtn-hinh-chuan')?.addEventListener('click', () => {
    showGeomSubmenu([
      { label: '🔺 Tam giác đều (3 cạnh bằng nhau)', action: () => insertPresetShape('tam_giac_deu', 'Tam giác đều ABC') },
      { label: '🔺 Tam giác cân (CA = CB)', action: () => insertPresetShape('tam_giac_can', 'Tam giác cân ABC') },
      { label: '📐 Tam giác vuông (∠A = 90°)', action: () => insertPresetShape('tam_giac_vuong', 'Tam giác vuông tại A') },
      { label: '∟ Ký hiệu góc vuông', action: () => startGeomConstruction('ky_hieu_goc_vuong') },
      { label: '∠ Ký hiệu góc (động)', action: () => startGeomConstruction('ky_hieu_goc') },
      { label: '🟩 Hình vuông (4 cạnh =, 4 góc 90°)', action: () => insertPresetShape('hinh_vuong', 'Hình vuông ABCD') },
      { label: '▭ Hình chữ nhật (4 góc 90°)', action: () => insertPresetShape('hinh_chu_nhat', 'Hình chữ nhật ABCD') },
      { label: '▰ Hình bình hành (AB // DC, AD // BC)', action: () => insertPresetShape('hinh_binh_hanh', 'Hình bình hành ABCD') },
      { label: '◆ Hình thoi (4 cạnh =, 2 chéo ⊥)', action: () => insertPresetShape('hinh_thoi', 'Hình thoi ABCD') },
      { label: '⏢ Hình thang (AB // DC)', action: () => insertPresetShape('hinh_thang', 'Hình thang ABCD') },
      { label: '⏢ Hình thang cân (2 cạnh bên =)', action: () => insertPresetShape('hinh_thang_can', 'Hình thang cân ABCD') },
      { label: '⏢ Hình thang vuông (∠A = ∠D = 90°)', action: () => insertPresetShape('hinh_thang_vuong', 'Hình thang vuông ABCD') },
      { label: '🌓 Nửa đường tròn (Tâm O, ĐK AB)', action: () => insertPresetShape('nua_duong_tron', 'Nửa đường tròn tâm O, đường kính AB') },
      { label: '⭕ Đường tròn lượng giác (Oxy)', action: () => insertPresetShape('duong_tron_luong_giac', 'Đường tròn lượng giác') }
    ]);
  });

  document.getElementById('gbtn-conic')?.addEventListener('click', () => {
    showGeomSubmenu([
      { label: '⬭ Elip chuẩn (2 tiêu điểm F₁, F₂)', action: () => insertPresetShape('conic_elip', 'Elip chuẩn (F₁, F₂)') },
      { label: '📐 Đồ thị Parabol chuẩn (Kéo được đỉnh)', action: () => insertPresetShape('conic_parabol', 'Đồ thị Parabol') },
      { label: '⚡ Hyperbol 2 nhánh chuẩn', action: () => insertPresetShape('conic_hyperbol', 'Đồ thị Hyperbol 2 nhánh') },
      { label: '📈 Đồ thị hàm bậc 3 (2 cực trị)', action: () => insertPresetShape('do_thi_bac_3', 'Đồ thị hàm bậc 3') },
      { label: '📈 Đồ thị bậc 4 trùng phương', action: () => insertPresetShape('do_thi_bac_4', 'Đồ thị hàm bậc 4') },
      { label: '📈 Đồ thị (ax+b)/(cx+d) + Tiệm cận', action: () => insertPresetShape('do_thi_phan_thuc', 'Đồ thị hàm phân thức 1/1') },
      { label: '📈 Đồ thị Mũ & Logarit', action: () => insertPresetShape('do_thi_mu_log', 'Đồ thị Mũ & Logarit') },
      { label: '📈 Đường đẳng nhiệt p = k/V (Kéo vẽ)', action: () => { setTool('dung_dang_nhiet'); geomSubmenu.classList.add('hidden'); notify('📈 Kéo trên trang để dựng đường cong đẳng nhiệt p = k/V.'); } },
      { label: '📊 Mẫu 2 đường đẳng nhiệt T₂ > T₁', action: () => insertPresetShape('dang_nhiet_pv', 'Đồ thị 2 đường đẳng nhiệt T₂ > T₁') }
    ]);
  });

  document.getElementById('gbtn-dung-them')?.addEventListener('click', () => {
    subReorderFirstKey = null;
    renderDungThemMatrix();
  });

  document.getElementById('gbtn-bien-hinh')?.addEventListener('click', () => {
    showGeomSubmenu([
      {
        label: '🪞 Lật đối xứng ngang (Qua trục đứng)',
        action: () => {
          const sid = activeSid(), list = state.annots[sid] || [];
          const box = getSelectionBox(list, state.selectedIndices);
          if (!box) { notify('⚠️ Hãy chọn đối tượng trước khi lấy đối xứng.'); return; }
          const cx = (box.x0 + box.x1) * 0.5;
          pushUndo(sid);
          state.selectedIndices.forEach((idx) => {
            const copy = JSON.parse(JSON.stringify(list[idx]));
            if (copy.points) copy.points.forEach((p) => { p.x = 2 * cx - p.x; });
            if (copy.curveControls) copy.curveControls.forEach((c) => { c.x = 2 * cx - c.x; });
            if (copy.x1 !== undefined) { copy.x1 = 2 * cx - copy.x1; copy.x2 = 2 * cx - copy.x2; }
            list.push(copy);
          });
          redrawSurface(sid);
          notify('🪞 Đã dựng hình đối xứng qua trục đứng.');
        }
      },
      {
        label: '🪞 Lật đối xứng dọc (Qua trục ngang)',
        action: () => {
          const sid = activeSid(), list = state.annots[sid] || [];
          const box = getSelectionBox(list, state.selectedIndices);
          if (!box) { notify('⚠️ Hãy chọn đối tượng trước khi lấy đối xứng.'); return; }
          const cy = (box.y0 + box.y1) * 0.5;
          pushUndo(sid);
          state.selectedIndices.forEach((idx) => {
            const copy = JSON.parse(JSON.stringify(list[idx]));
            if (copy.points) copy.points.forEach((p) => { p.y = 2 * cy - p.y; });
            if (copy.curveControls) copy.curveControls.forEach((c) => { c.y = 2 * cy - c.y; });
            if (copy.y1 !== undefined) { copy.y1 = 2 * cy - copy.y1; copy.y2 = 2 * cy - copy.y2; }
            list.push(copy);
          });
          redrawSurface(sid);
          notify('🪞 Đã dựng hình đối xứng qua trục ngang.');
        }
      }
    ]);
  });

  document.getElementById('gbtn-so-do')?.addEventListener('click', () => {
    showGeomSubmenu([
      {
        label: '📐 Thước đo độ 180° (bán nguyệt)',
        action: () => {
          toggleProtractor();
          geomSubmenu.classList.add('hidden');
        }
      },
      {
        label: '📏 Đoạn thẳng độ dài L...',
        action: () => {
          const val = parseFloat(window.prompt('Nhập độ dài đoạn thẳng L (px):', '160'));
          if (!val || val <= 0) return;
          const sid = activeSid(), surf = surfaces[sid];
          if (!surf) return;
          pushUndo(sid);
          const center = getViewportCenterWorld(sid);
          state.annots[sid].push({ type: 'duong', x1: center.x - val * 0.5, y1: center.y, x2: center.x + val * 0.5, y2: center.y, color: activeColor(), width: activeWidth() });
          redrawSurface(sid);
          geomSubmenu.classList.add('hidden');
        }
      },
      {
        label: '⭕ Đường tròn bán kính R...',
        action: () => {
          const r = parseFloat(window.prompt('Nhập bán kính đường tròn R (px):', '75'));
          if (!r || r <= 0) return;
          const sid = activeSid(), surf = surfaces[sid];
          if (!surf) return;
          pushUndo(sid);
          const center = getViewportCenterWorld(sid);
          const list = state.annots[sid];
          const centerObj = { type: 'diem', x: center.x, y: center.y, text: nextPointLabel(list), color: activeColor() };
          ensureGeomId(centerObj);
          list.push(centerObj);
          list.push({
            type: 'elip',
            isCircle: true,
            x: center.x - r,
            y: center.y - r,
            w: r * 2,
            h: r * 2,
            centerRef: { kind: 'diem', id: centerObj.id, x: center.x, y: center.y },
            color: activeColor(),
            width: activeWidth()
          });
          redrawSurface(sid);
          geomSubmenu.classList.add('hidden');
        }
      }
    ]);
  });

  document.getElementById('gbtn-tao-oxy')?.addEventListener('click', () => {
    showGeomSubmenu([
      { label: '📐 Hệ trục tọa độ Oxy mini', action: () => insertPresetShape('oxy_mini', 'Hệ trục tọa độ Oxy mini') },
      { label: '⭕ Đường tròn lượng giác (Oxy)', action: () => insertPresetShape('duong_tron_luong_giac', 'Đường tròn lượng giác') },
      { label: '⭕ ĐTLG Dao động điều hòa (2 điểm + Cung + Chiếu cos)', action: () => insertPresetShape('duong_tron_luong_giac_ddh', 'ĐTLG Dao động điều hòa') }
    ]);
  });

  document.getElementById('gbtn-thao-tac')?.addEventListener('click', () => {
    showGeomSubmenu([
      {
        label: '🔗 Gộp điểm đang chọn (Chọn điểm đích...)',
        action: () => {
          if (geomSubmenu) geomSubmenu.classList.add('hidden');
          promptMergeTarget(activeSid());
        }
      },
      {
        label: '📋 Nhân bản đối tượng đang chọn (Ctrl+D)',
        action: () => {
          duplicateSelected();
          geomSubmenu.classList.add('hidden');
        }
      },
      {
        label: '−− Chuyển Nét đứt / Nét liền',
        action: () => {
          const sid = activeSid(), list = state.annots[sid] || [];
          if (!state.selectedIndices.length) return;
          pushUndo(sid);
          state.selectedIndices.forEach((idx) => {
            if (list[idx]) list[idx].dashed = !list[idx].dashed;
          });
          syncWaveInterferenceDash(list, state.selectedIndices.map((idx) => list[idx]));
          redrawSurface(sid);
          geomSubmenu.classList.add('hidden');
        }
      },
      { label: '🗑️ Xóa đối tượng đang chọn', action: () => { deleteSelected(); geomSubmenu.classList.add('hidden'); } }
    ]);
  });

  function toggleMultiSelect() {
    state.multiSelect = !state.multiSelect;
    document.getElementById('gbtn-chon-nhieu')?.classList.toggle('active', state.multiSelect);
    document.querySelectorAll('[data-qaction="chon_nhieu"]').forEach((b) => b.classList.toggle('active', state.multiSelect));
    if (state.multiSelect && state.tool !== 'chon' && state.tool !== 'chinh_sua' && state.tool !== 'chinh_hinh_dong') {
      setTool('chon');
    }
    notify(state.multiSelect ? '☑ Đã BẬT chế độ Chọn nhiều đối tượng' : 'Đã TẮT chế độ Chọn nhiều');
  }

  document.getElementById('gbtn-chon-nhieu')?.addEventListener('click', () => {
    toggleMultiSelect();
  });

  (() => {
    const topFullscreen = document.getElementById('top-btn-fullscreen');
    if (!topFullscreen) return;
    let zenExitBtn = null;
    const setZenFullscreen = (on) => {
      document.body.classList.toggle('nk-zen-fullscreen', on);
      if (on) {
        if (!zenExitBtn) {
          zenExitBtn = document.createElement('button');
          zenExitBtn.type = 'button';
          zenExitBtn.className = 'nk-zen-exit-pill';
          zenExitBtn.textContent = '⛶ Thoát Toàn MH';
          zenExitBtn.addEventListener('click', () => setZenFullscreen(false));
          document.body.appendChild(zenExitBtn);
        }
        zenExitBtn.style.display = '';
      } else if (zenExitBtn) {
        zenExitBtn.style.display = 'none';
      }
      if (typeof syncBangXanhOnViewportResize === 'function') {
        setTimeout(syncBangXanhOnViewportResize, 50);
      }
      syncFullscreenBtn();
    };
    const syncFullscreenBtn = () => {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement || document.body.classList.contains('nk-zen-fullscreen'));
      topFullscreen.classList.toggle('active', isFs);
      const lbl = topFullscreen.querySelector('span');
      if (lbl) lbl.textContent = isFs ? '⛶ Thoát MH' : '⛶ Toàn MH';
    };
    topFullscreen.addEventListener('click', async () => {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      const el = document.documentElement;
      const canNativeFs = Boolean(el.requestFullscreen || el.webkitRequestFullscreen) && !(/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
      if (canNativeFs) {
        try {
          if (!fsEl) {
            if (el.requestFullscreen) await el.requestFullscreen();
            else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
          } else {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          }
          syncFullscreenBtn();
          return;
        } catch (_) {}
      }
      // Trên iPadOS (Apple khóa API requestFullscreen trên Safari): dùng chế độ Ẩn thanh công cụ tối đa màn hình
      const nextZen = !document.body.classList.contains('nk-zen-fullscreen');
      setZenFullscreen(nextZen);
      if (nextZen) {
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
        notify(isStandalone ? '⛶ Đã ẩn thanh công cụ tối đa màn hình iPad!' : '⛶ Đã mở rộng tối đa! (Mẹo: Bấm "📲 Cài iPad" -> Thêm vào MH chính để mất luôn thanh Safari)');
      }
    });
    document.addEventListener('fullscreenchange', syncFullscreenBtn);
    document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);
  })();

  // ============================================================================
  // ĐỒNG BỘ BỘ CON TRỎ ĐẦU BÚT (PEN CURSOR) GIỐNG BẢN EXE
  // ============================================================================
  (() => {
    const PEN_CURSOR_STYLES = [
      { id: 'cham_trang', short: '⚪ Con trỏ', label: '⚪ Chấm tròn trắng' },
      { id: 'cham_mau', short: '🔵 Con trỏ', label: '🔵 Chấm theo màu bút' },
      { id: 'con_tro_chuot', short: '🖱️ Con trỏ', label: '🖱️ Con trỏ chuột' },
      { id: 'chu_thap', short: '➕ Con trỏ', label: '➕ Chữ thập chính xác' },
      { id: 'cay_but', short: '✏️ Con trỏ', label: '✏️ Cây bút' },
      { id: 'but_tay_cam', short: '✍️ Con trỏ', label: '✍️ Bút có tay cầm' },
    ];
    const VALID_IDS = new Set(PEN_CURSOR_STYLES.map((s) => s.id));
    let curStyle = 'cham_trang';
    try {
      const saved = localStorage.getItem('nkpdf_pen_cursor_style');
      if (saved && VALID_IDS.has(saved)) curStyle = saved;
    } catch (_) {}

    const styleEl = document.createElement('style');
    styleEl.id = 'nk-pen-cursor-style';
    document.head.appendChild(styleEl);

    const isLightColor = (hex) => {
      const m = String(hex || '#ffffff').replace('#', '');
      if (m.length < 6) return true;
      const r = parseInt(m.slice(0, 2), 16), g = parseInt(m.slice(2, 4), 16), b = parseInt(m.slice(4, 6), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) > 140;
    };

    const buildCursorCss = (stId, penHex) => {
      const col = penHex || '#2563eb';
      const svgUri = (svg) => `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
      if (stId === 'con_tro_chuot') return 'default';
      if (stId === 'cham_trang') {
        const s = `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17"><circle cx="8.5" cy="8.5" r="5" fill="#ffffff" stroke="#000000" stroke-width="2"/></svg>`;
        return `${svgUri(s)} 8 8, crosshair`;
      }
      if (stId === 'cham_mau') {
        const bd = isLightColor(col) ? '#000000' : '#ffffff';
        const s = `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17"><circle cx="8.5" cy="8.5" r="5" fill="${col}" stroke="${bd}" stroke-width="2"/></svg>`;
        return `${svgUri(s)} 8 8, crosshair`;
      }
      if (stId === 'chu_thap') {
        const s = `<svg xmlns="http://www.w3.org/2000/svg" width="25" height="25"><g stroke="#000" stroke-width="2.6" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="22"/><line x1="2" y1="12" x2="8" y2="12"/><line x1="16" y1="12" x2="22" y2="12"/></g><g stroke="#fff" stroke-width="1.3" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="22"/><line x1="2" y1="12" x2="8" y2="12"/><line x1="16" y1="12" x2="22" y2="12"/></g><circle cx="12" cy="12" r="2.8" fill="${col}" stroke="#000" stroke-width="1"/></svg>`;
        return `${svgUri(s)} 12 12, crosshair`;
      }
      if (stId === 'cay_but') {
        const s = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><polygon points="8.5,19.5 23.5,4.5 27.5,8.5 12.5,23.5" fill="#ffcc00" stroke="#141414" stroke-width="1.3" stroke-linejoin="round"/><polygon points="23.5,4.5 26.2,1.8 30.2,5.8 27.5,8.5" fill="#ef5350" stroke="#141414" stroke-width="1.2" stroke-linejoin="round"/><polygon points="8.5,19.5 12.5,23.5 2,30" fill="#f5deb3" stroke="#141414" stroke-width="1.2" stroke-linejoin="round"/><polygon points="4.8,25.4 6.6,27.2 2,30" fill="${col}" stroke="#000" stroke-width="0.9" stroke-linejoin="round"/></svg>`;
        return `${svgUri(s)} 2 30, crosshair`;
      }
      // but_tay_cam
      const s = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><polygon points="7.5,23.5 25,4 29,7.5 11.5,27" fill="#2196f3" stroke="#141414" stroke-width="1.2" stroke-linejoin="round"/><polygon points="7.5,23.5 11.5,27 2,33.5" fill="#f5f5f5" stroke="#141414" stroke-width="1.2" stroke-linejoin="round"/><polygon points="4.6,29 6.6,30.8 2,33.5" fill="${col}" stroke="#000" stroke-width="0.9"/><path d="M14,17.5 C17.5,13 25.5,13.5 31.5,17.5 C34.5,20 34.5,26.5 30.5,29.5 C26,32.5 18.5,31.5 15,28 C12.5,25.5 12,20.5 14,17.5 Z" fill="#ffd5ad" stroke="#5a371e" stroke-width="1.2"/><rect x="10.5" y="17" width="9.5" height="4.2" rx="2" fill="#ffd5ad" stroke="#5a371e" stroke-width="1.2"/><rect x="12.5" y="21.8" width="9.5" height="4" rx="2" fill="#ffd5ad" stroke="#5a371e" stroke-width="1.2"/></svg>`;
      return `${svgUri(s)} 2 33, crosshair`;
    };

    const topBtn = document.getElementById('top-btn-pen-cursor');
    const syncTopBtn = () => {
      if (!topBtn) return;
      const meta = PEN_CURSOR_STYLES.find((x) => x.id === curStyle) || PEN_CURSOR_STYLES[0];
      const sp = topBtn.querySelector('span');
      if (sp) sp.textContent = meta.short;
    };

    window.applyPenCursorStyle = () => {
      const t = state.tool;
      if (t === 'tay') {
        styleEl.textContent = '.pdf-ink-canvas, #bx-ink-canvas { cursor: grab; }';
        return;
      }
      if (t === 'chon' || t === 'chinh_sua' || t === 'chinh_hinh_dong') {
        styleEl.textContent = '.pdf-ink-canvas, #bx-ink-canvas { cursor: default; }';
        return;
      }
      const pdfCss = buildCursorCss(curStyle, state.color || '#2563eb');
      const bxCss = buildCursorCss(curStyle, state.boardColor || state.color || '#facc15');
      styleEl.textContent = `.pdf-ink-canvas { cursor: ${pdfCss}; }\n#bx-ink-canvas { cursor: ${bxCss}; }`;
    };

    let menuEl = null;
    const closeMenu = () => {
      if (menuEl) {
        menuEl.remove();
        menuEl = null;
      }
    };

    if (topBtn) {
      topBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (menuEl) {
          closeMenu();
          return;
        }
        menuEl = document.createElement('div');
        menuEl.style.cssText = 'position:fixed;z-index:1600;background:#0f172a;border:1px solid #334155;border-radius:10px;padding:6px;box-shadow:0 12px 32px rgba(0,0,0,0.45);display:flex;flex-direction:column;gap:4px;min-width:195px;';
        const rect = topBtn.getBoundingClientRect();
        menuEl.style.top = `${Math.round(rect.bottom + 6)}px`;
        menuEl.style.left = `${Math.max(8, Math.min(window.innerWidth - 210, Math.round(rect.left)))}px`;
        PEN_CURSOR_STYLES.forEach((st) => {
          const item = document.createElement('button');
          item.type = 'button';
          const active = st.id === curStyle;
          item.style.cssText = `text-align:left;padding:7px 10px;border-radius:7px;border:none;font-size:13px;font-weight:${active ? '700' : '600'};cursor:pointer;background:${active ? '#2563eb' : 'transparent'};color:${active ? '#fff' : '#e2e8f0'};`;
          item.textContent = (active ? '✓ ' : '') + st.label;
          item.addEventListener('click', () => {
            curStyle = st.id;
            try { localStorage.setItem('nkpdf_pen_cursor_style', curStyle); } catch (_) {}
            syncTopBtn();
            window.applyPenCursorStyle();
            closeMenu();
            notify(`🎯 Kiểu con trỏ bút: ${st.label}`);
          });
          menuEl.appendChild(item);
        });
        document.body.appendChild(menuEl);
      });
      document.addEventListener('click', (e) => {
        if (menuEl && !menuEl.contains(e.target) && e.target !== topBtn) closeMenu();
      });
    }

    syncTopBtn();
    window.applyPenCursorStyle();
    document.addEventListener('click', () => setTimeout(() => window.applyPenCursorStyle && window.applyPenCursorStyle(), 30));
  })();

  document.getElementById('gbtn-bo-chon')?.addEventListener('click', () => {
    const sid = activeSid();
    state.selectedIndices = [];
    state.selectedVertices = [];
    state.hideSelectionBoxForVertex = false;
    linkedLinePick = null;
    circleCenterPick = null;
    polyBuildPick = null;
    geomConstructState = null;
    if (surfaces[sid]) {
      surfaces[sid].pickedPoints = [];
      surfaces[sid].activeVertexHighlight = null;
      surfaces[sid].previewObj = null;
      redrawActiveLayer(sid);
    }
    redrawSurface(sid);
  });

  function toggleShowPointDots() {
    state.showPointDots = !state.showPointDots;
    ['gbtn-diem-dung', 'top-btn-diem-dung', 'vbar-btn-diem-dung'].forEach((id) => {
      document.getElementById(id)?.classList.toggle('active', state.showPointDots);
    });
    redrawSurface(activeSid());
    notify(state.showPointDots ? '👁 Đã HIỆN điểm dựng' : '👁 Đã ẨN điểm dựng');
  }
  function toggleShowLabels() {
    state.showLabels = !state.showLabels;
    ['gbtn-nhan', 'top-btn-nhan', 'vbar-btn-nhan'].forEach((id) => {
      document.getElementById(id)?.classList.toggle('active', state.showLabels);
    });
    redrawSurface(activeSid());
    notify(state.showLabels ? '🏷️ Đã HIỆN nhãn' : '🏷️ Đã ẨN nhãn');
  }
  ['gbtn-diem-dung', 'top-btn-diem-dung', 'vbar-btn-diem-dung'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', toggleShowPointDots);
  });
  ['gbtn-nhan', 'top-btn-nhan', 'vbar-btn-nhan'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', toggleShowLabels);
  });

  document.getElementById('gbtn-hien-an')?.addEventListener('click', () => {
    const sid = activeSid(), list = state.annots[sid] || [];
    if (state.selectedIndices.length > 0) {
      state.selectedIndices.forEach((idx) => { if (list[idx]) list[idx].hidden = !list[idx].hidden; });
    } else {
      list.forEach((obj) => { obj.hidden = false; });
    }
    redrawSurface(sid);
  });

  function setGeomMatrixCols(cols) {
    const allowed = [2, 3, 4, 6, 8, 12];
    const best = allowed.reduce((a, b) => Math.abs(b - cols) < Math.abs(a - cols) ? b : a, 8);
    const grid = document.getElementById('GeomMatrixGrid');
    const badge = document.getElementById('geom-matrix-badge');
    if (grid) grid.className = 'geom-matrix-grid cols-' + best;
    if (badge) badge.textContent = `[${best}×${Math.round(24 / best)}]`;
    return best;
  }

  let mainGridReorderMode = false;
  let mainGridFirstBtn = null;
  const geomGridEl = document.getElementById('GeomMatrixGrid');
  if (geomGridEl) {
    const btns = Array.from(geomGridEl.querySelectorAll('.gbtn'));
    const defaultMainOrder = btns.map((b) => b.dataset.gtool || b.id);
    try {
      const savedOrder = JSON.parse(localStorage.getItem('nkpdf_geom_main_order') || 'null');
      if (Array.isArray(savedOrder) && savedOrder.length > 0) {
        const byKey = new Map(btns.map((b) => [b.dataset.gtool || b.id, b]));
        savedOrder.forEach((k) => { if (byKey.has(k)) { geomGridEl.appendChild(byKey.get(k)); byKey.delete(k); } });
        byKey.forEach((b) => geomGridEl.appendChild(b));
      }
    } catch (_) {}
    geomGridEl.addEventListener('click', (e) => {
      if (!mainGridReorderMode) return;
      const btn = e.target.closest('.gbtn');
      if (!btn || btn.id === 'gbtn-sap-xep') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!mainGridFirstBtn) {
        mainGridFirstBtn = btn;
        btn.classList.add('reorder-pick');
        return;
      }
      if (mainGridFirstBtn === btn) {
        btn.classList.remove('reorder-pick');
        mainGridFirstBtn = null;
        return;
      }
      const all = Array.from(geomGridEl.querySelectorAll('.gbtn'));
      const i1 = all.indexOf(mainGridFirstBtn), i2 = all.indexOf(btn);
      if (i1 >= 0 && i2 >= 0) {
        const tmp = all[i1]; all[i1] = all[i2]; all[i2] = tmp;
        all.forEach((el) => geomGridEl.appendChild(el));
        try { localStorage.setItem('nkpdf_geom_main_order', JSON.stringify(all.map((b) => b.dataset.gtool || b.id))); } catch (_) {}
      }
      mainGridFirstBtn.classList.remove('reorder-pick');
      mainGridFirstBtn = null;
    }, true);
    geomGridEl._resetMainOrder = () => {
      const byKey = new Map(Array.from(geomGridEl.querySelectorAll('.gbtn')).map((b) => [b.dataset.gtool || b.id, b]));
      defaultMainOrder.forEach((k) => { if (byKey.has(k)) geomGridEl.appendChild(byKey.get(k)); });
      try { localStorage.removeItem('nkpdf_geom_main_order'); } catch (_) {}
    };
  }

  document.getElementById('gbtn-sap-xep')?.addEventListener('click', () => {
    showGeomSubmenu([
      {
        label: mainGridReorderMode ? '✓ Xong sắp xếp nút' : '🔀 Đổi vị trí các nút',
        action: () => {
          mainGridReorderMode = !mainGridReorderMode;
          if (mainGridFirstBtn) { mainGridFirstBtn.classList.remove('reorder-pick'); mainGridFirstBtn = null; }
          geomSubmenu.classList.add('hidden');
          notify(mainGridReorderMode ? '🔀 Chạm lần lượt 2 ô trên bảng dựng hình để đổi vị trí!' : '✓ Đã lưu vị trí các công cụ.');
        }
      },
      {
        label: '↺ Vị trí mặc định',
        action: () => {
          if (geomGridEl && geomGridEl._resetMainOrder) geomGridEl._resetMainOrder();
          mainGridReorderMode = false;
          if (mainGridFirstBtn) { mainGridFirstBtn.classList.remove('reorder-pick'); mainGridFirstBtn = null; }
          geomSubmenu.classList.add('hidden');
          notify('↺ Đã khôi phục vị trí mặc định các công cụ.');
        }
      },
      { label: '12 cột × 2 hàng', action: () => { setGeomMatrixCols(12); geomSubmenu.classList.add('hidden'); } },
      { label: '8 cột × 3 hàng (Mặc định)', action: () => { setGeomMatrixCols(8); geomSubmenu.classList.add('hidden'); } },
      { label: '6 cột × 4 hàng', action: () => { setGeomMatrixCols(6); geomSubmenu.classList.add('hidden'); } },
      { label: '4 cột × 6 hàng', action: () => { setGeomMatrixCols(4); geomSubmenu.classList.add('hidden'); } },
      { label: '3 cột × 8 hàng', action: () => { setGeomMatrixCols(3); geomSubmenu.classList.add('hidden'); } },
      { label: '2 cột × 12 hàng', action: () => { setGeomMatrixCols(2); geomSubmenu.classList.add('hidden'); } }
    ]);
  });

  document.getElementById('gbtn-huy')?.addEventListener('click', () => {
    const sid = activeSid();
    state.selectedIndices = [];
    state.selectedVertices = [];
    state.hideSelectionBoxForVertex = false;
    linkedLinePick = null;
    circleCenterPick = null;
    polyBuildPick = null;
    geomConstructState = null;
    if (surfaces[sid]) {
      surfaces[sid].pickedPoints = [];
      surfaces[sid].activeVertexHighlight = null;
      surfaces[sid].previewObj = null;
      redrawActiveLayer(sid);
    }
    geomSubmenu.classList.add('hidden');
    setTool('chinh_hinh_dong');
    redrawSurface(sid);
  });

  function makeDraggable(winEl, handleEl) {
    if (!winEl || !handleEl) return;
    let dragging = false, ox = 0, oy = 0, activePid = null;
    const onDown = (e) => {
      if (e.target.closest('button, select, input, .geom-hub-grid, .geom-resize-e, .geom-resize-s, .geom-resize-se')) return;
      dragging = true;
      activePid = e.pointerId;
      const r = winEl.getBoundingClientRect();
      if (getComputedStyle(winEl).position === 'static') {
        winEl.style.position = 'fixed';
        winEl.style.left = r.left + 'px';
        winEl.style.top = r.top + 'px';
        winEl.style.width = r.width + 'px';
        winEl.style.margin = '0';
      }
      ox = e.clientX - r.left;
      oy = e.clientY - r.top;
      try { handleEl.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    };
    const onMove = (e) => {
      if (!dragging || (activePid !== null && e.pointerId !== activePid)) return;
      const maxL = Math.max(4, window.innerWidth - 90);
      const maxT = Math.max(4, window.innerHeight - 60);
      winEl.style.left = Math.max(4, Math.min(maxL, e.clientX - ox)) + 'px';
      winEl.style.top = Math.max(4, Math.min(maxT, e.clientY - oy)) + 'px';
      winEl.style.right = 'auto';
      e.preventDefault();
    };
    const onUp = () => { dragging = false; activePid = null; };
    handleEl.addEventListener('pointerdown', onDown);
    handleEl.addEventListener('pointermove', onMove);
    handleEl.addEventListener('pointerup', onUp);
    handleEl.addEventListener('pointercancel', onUp);
  }
  makeDraggable(geomToolbar, geomToolbar);
  makeDraggable(document.getElementById('CuaSoCasio'), document.getElementById('casio-drag-handle'));
  makeDraggable(document.getElementById('formula-dialog'), document.getElementById('formula-drag-handle'));
  makeDraggable(document.getElementById('HopNhapChuNoi'), document.getElementById('ite-drag-handle'));

  const GEOM_HUB_SIZE_KEY = 'nkpdf_geom_hub_size';

  function clampGeomHubToViewport() {
    if (!geomToolbar || geomToolbar.classList.contains('hidden')) return;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const r = geomToolbar.getBoundingClientRect();
    let left = r.left;
    let top = r.top;
    if (left > vw - 120) {
      left = Math.max(8, vw - Math.min(r.width, vw - 16) - 8);
      geomToolbar.style.left = Math.round(left) + 'px';
    }
    if (top > vh - 100) {
      top = Math.max(8, vh - Math.min(r.height, vh - 24) - 8);
      geomToolbar.style.top = Math.round(top) + 'px';
    }
    const maxW = Math.max(220, vw - Math.max(8, left) - 8);
    const maxH = Math.max(180, vh - Math.max(8, top) - 8);
    if (geomToolbar.style.width) {
      const curW = parseFloat(geomToolbar.style.width);
      if (Number.isFinite(curW) && curW > maxW) geomToolbar.style.width = Math.round(maxW) + 'px';
    }
    if (geomToolbar.style.height) {
      const curH = parseFloat(geomToolbar.style.height);
      if (Number.isFinite(curH) && curH > maxH) geomToolbar.style.height = Math.round(maxH) + 'px';
    }
  }

  function restoreGeomHubSize() {
    if (!geomToolbar) return;
    try {
      const raw = JSON.parse(localStorage.getItem(GEOM_HUB_SIZE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return;
      if (Number.isFinite(raw.w) && raw.w >= 220) {
        geomToolbar.style.width = Math.round(raw.w) + 'px';
      }
      if (Number.isFinite(raw.h) && raw.h >= 180) {
        geomToolbar.style.height = Math.round(raw.h) + 'px';
        geomToolbar.classList.add('is-custom-height');
      }
    } catch (_) {}
  }

  function saveGeomHubSize() {
    if (!geomToolbar) return;
    try {
      const payload = {};
      if (geomToolbar.style.width) payload.w = Math.round(parseFloat(geomToolbar.style.width));
      if (geomToolbar.style.height) payload.h = Math.round(parseFloat(geomToolbar.style.height));
      if (payload.w || payload.h) {
        localStorage.setItem(GEOM_HUB_SIZE_KEY, JSON.stringify(payload));
      }
    } catch (_) {}
  }

  (function setupGeomMatrixResize() {
    if (!geomToolbar) return;
    restoreGeomHubSize();
    const rE = document.getElementById('geom-resize-e');
    const rS = document.getElementById('geom-resize-s');
    const rSE = document.getElementById('geom-resize-se');

    const resetSize = (e) => {
      e.stopPropagation();
      e.preventDefault();
      geomToolbar.style.width = '';
      geomToolbar.style.height = '';
      geomToolbar.classList.remove('is-custom-height');
      try { localStorage.removeItem(GEOM_HUB_SIZE_KEY); } catch (_) {}
      notify('📐 Đã đặt lại kích thước mặc định Khung dựng hình.');
    };

    const bindResize = (el, mode) => {
      if (!el) return;
      let active = false;
      let pid = null;
      let startX = 0;
      let startY = 0;
      let startRect = null;

      const onMove = (e) => {
        if (!active || (pid !== null && e.pointerId !== pid) || !startRect) return;
        const vw = window.innerWidth || 1024;
        const vh = window.innerHeight || 768;
        const maxW = Math.max(240, vw - startRect.left - 8);
        const maxH = Math.max(190, vh - startRect.top - 8);
        const nextW = Math.round(Math.max(220, Math.min(maxW, startRect.width + (e.clientX - startX))));
        const nextH = Math.round(Math.max(180, Math.min(maxH, startRect.height + (e.clientY - startY))));

        if (mode === 'e' || mode === 'se') {
          geomToolbar.style.width = nextW + 'px';
        }
        if (mode === 's' || mode === 'se') {
          geomToolbar.style.height = nextH + 'px';
          geomToolbar.classList.add('is-custom-height');
        }
        if (geomGridEl && !geomGridEl.classList.contains('hidden')) {
          if (mode === 's') {
            const rows = Math.max(2, Math.min(12, Math.round((nextH - 56) / 32)));
            setGeomMatrixCols(Math.round(24 / rows));
          } else {
            setGeomMatrixCols(Math.round((nextW - 18) / 100));
          }
        }
        e.preventDefault();
      };

      const done = (e) => {
        if (!active) return;
        if (e && pid !== null && e.pointerId !== undefined && e.pointerId !== pid) return;
        active = false;
        pid = null;
        startRect = null;
        el.classList.remove('resizing');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', done);
        window.removeEventListener('pointercancel', done);
        saveGeomHubSize();
      };

      el.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        active = true;
        pid = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        startRect = geomToolbar.getBoundingClientRect();
        geomToolbar.style.left = Math.round(startRect.left) + 'px';
        geomToolbar.style.top = Math.round(startRect.top) + 'px';
        geomToolbar.style.right = 'auto';
        geomToolbar.style.bottom = 'auto';
        el.classList.add('resizing');
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', done);
        window.addEventListener('pointercancel', done);
        e.stopPropagation();
        e.preventDefault();
      });

      el.addEventListener('dblclick', resetSize);
    };

    bindResize(rE, 'e');
    bindResize(rS, 's');
    bindResize(rSE, 'se');
    window.addEventListener('resize', clampGeomHubToViewport);
  })();

  // ============================================================================
  // TRÌNH ĐỌC PDF SIÊU NHẸ CHỐNG NHẢY TRANG & CHỐNG TREO IPADOS 100%
  // Nguyên lý vàng trên Safari WebKit:
  // 1. TRONG LÚC NGÓN TAY ĐANG VUỐT CUỘN: KHÔNG render PDF, KHÔNG đổi DOM -> 120 FPS mượt tuyệt đối, không bao giờ nhảy trang!
  // 2. KHI CUỘN DỪNG (150ms): Chỉ nạp đúng 1-2 trang đang ở trong khung nhìn (tối đa 3 trang trong RAM),
  //    dùng chung 1 activeCanvas duy nhất -> Tổng RAM GPU < 20 MB dù PDF dài 200 trang!
  // ============================================================================
  const mountedOrder = [];
  let scrollIdleTimer = null;
  let renderChain = Promise.resolve();
  let renderEpoch = 0;
  const MAX_MOUNTED_PAGES = 3;
  const sharedPdfActiveCanvas = document.createElement('canvas');
  sharedPdfActiveCanvas.className = 'pdf-active-canvas';

  function attachSharedActiveCanvas(pno) {
    const surf = surfaces[pno];
    if (!surf || !surf.mounted || !surf.wrap) return;
    const targetW = Math.round(surf.cssWidth * surf.dpr);
    const targetH = Math.round(surf.cssHeight * surf.dpr);
    if (sharedPdfActiveCanvas.parentNode !== surf.wrap) {
      Object.keys(surfaces).forEach((k) => {
        if (k !== 'board' && surfaces[k] && surfaces[k].activeCanvas === sharedPdfActiveCanvas) {
          surfaces[k].activeCanvas = null;
        }
      });
      surf.wrap.appendChild(sharedPdfActiveCanvas);
    }
    if (sharedPdfActiveCanvas.width !== targetW || sharedPdfActiveCanvas.height !== targetH) {
      sharedPdfActiveCanvas.width = targetW;
      sharedPdfActiveCanvas.height = targetH;
    }
    surf.activeCanvas = sharedPdfActiveCanvas;
  }

  function updateRamBadge() {
    const badge = document.getElementById('ram-status-badge');
    if (!badge) return;
    badge.textContent = `⚡ RAM GPU an toàn: ${mountedOrder.length}/${state.totalPages} trang`;
  }

  function getVisiblePageRange() {
    const topY = pdfScroll.scrollTop;
    const botY = topY + pdfScroll.clientHeight;
    const hits = [];
    for (let pno = 1; pno <= state.totalPages; pno++) {
      const surf = surfaces[pno];
      if (!surf || !surf.wrap) continue;
      const elTop = surf.wrap.offsetTop;
      const elBot = elTop + surf.cssHeight;
      if (elBot >= topY - 100 && elTop <= botY + 100) {
        hits.push(pno);
      } else if (elTop > botY + 100) {
        break;
      }
    }
    return hits;
  }

  function syncVisiblePdfPages() {
    scrollIdleTimer = null;
    if (!state.pdfDoc || state.totalPages === 0) return;
    const vis = getVisiblePageRange();
    if (vis.length === 0) return;

    const midPage = vis[Math.floor(vis.length / 2)];
    state.currentPage = midPage;
    updateStatusPage();

    // Giữ tối đa 3 trang quanh vùng đang nhìn, giải phóng NGAY các trang ngoài vùng nhìn
    const keepSet = new Set(vis.slice(0, MAX_MOUNTED_PAGES));
    mountedOrder.slice().forEach((p) => {
      if (!keepSet.has(p)) unmountPdfPageCanvases(p);
    });

    const myEpoch = ++renderEpoch;
    const targets = Array.from(keepSet);
    targets.forEach((pno) => {
      renderChain = renderChain.then(() => {
        if (myEpoch !== renderEpoch) return;
        return mountPdfPageCanvases(pno);
      }).then(() => {
        if (myEpoch === renderEpoch && typeof scheduleTvFrameSync === 'function') {
          scheduleTvFrameSync('page', true);
        }
      }).catch(() => {});
    });
  }

  pdfScroll.addEventListener('scroll', () => {
    if (!state.pdfDoc) return;
    // Hủy mọi tác vụ render đang chờ trong lúc ngón tay đang vuốt để CPU 100% rảnh cho cuộn mượt!
    renderEpoch++;
    if (scrollIdleTimer) clearTimeout(scrollIdleTimer);
    scrollIdleTimer = setTimeout(syncVisiblePdfPages, 150);
    if (typeof scheduleTvScrollSync === 'function') scheduleTvScrollSync();
  }, { passive: true });

  window.nkpdfLoadPdfBytes = loadPdfBytes;
  async function loadPdfBytes(uint8, fileName) {
    if (!window.pdfjsLib) return;
    try {
      state.pdfBytes = uint8.slice();
      state.pdfFileName = fileName || 'Tai_lieu.pdf';
      document.getElementById('doc-tab-title').textContent = state.pdfFileName;
      state.pdfDoc = await window.pdfjsLib.getDocument({ data: uint8 }).promise;
      state.pageSlots = [];
      for (let i = 1; i <= state.pdfDoc.numPages; i++) {
        state.pageSlots.push({ kind: 'pdf', pdfPageNo: i });
      }
      state.totalPages = state.pageSlots.length;
      state.currentPage = 1;
      state.activeSurfaceId = 1;
      state.selectedIndices = [];

      // Nhận diện bản PDF Quay Live Beamer 16:9 (metadata NKPDF_LIVE_GROUPS hoặc tên *_Live.pdf)
      state.livePageGroups = {};
      state.isLivePdf = /_live\.pdf$/i.test(state.pdfFileName || '');
      try {
        const metaRes = await state.pdfDoc.getMetadata();
        const kw = String((metaRes && metaRes.info && metaRes.info.Keywords) || '');
        const subj = String((metaRes && metaRes.info && metaRes.info.Subject) || '');
        if (kw.includes('NKPDF_LIVE_GROUPS:') || kw.includes('NKPDF_LIVE_MODE') || subj.includes('NKPDF Live Beamer')) {
          state.isLivePdf = true;
          const idxM = kw.indexOf('NKPDF_LIVE_GROUPS:');
          if (idxM >= 0) {
            const rawList = kw.slice(idxM + 'NKPDF_LIVE_GROUPS:'.length).split(';');
            rawList.forEach((pair) => {
              const eq = pair.indexOf('=');
              if (eq > 0) {
                const pNum = parseInt(pair.slice(0, eq).trim(), 10);
                const gId = pair.slice(eq + 1).trim();
                if (pNum >= 1 && gId) state.livePageGroups[pNum] = gId;
              }
            });
          }
        }
      } catch (_) {}

      // Chia sẻ chung mảng nét bút cho các bước \pause thuộc cùng 1 frame câu hỏi
      const liveGroupArrays = {};
      Object.keys(state.livePageGroups).forEach((pKey) => {
        const pNum = parseInt(pKey, 10);
        const gId = state.livePageGroups[pNum];
        if (!liveGroupArrays[gId]) liveGroupArrays[gId] = [];
        state.annots[pNum] = liveGroupArrays[gId];
      });
      state.liveSlideMode = Boolean(state.isLivePdf);

      await buildPagePlaceholders();
      if (state.liveSlideMode) {
        await fitLiveSlide();
        applyLiveSlideVisibility();
        updateLiveSlideHud();
        notify(`🎬 Chế độ Quay Live 16:9 (${state.totalPages} bước) — Bấm Remote GoChek (↑↓←→ / ▶⏸) hoặc PgDn/PgUp để hiện từng dòng!`, false);
      } else {
        if (typeof stopLiveRemoteMediaAnchor === 'function') stopLiveRemoteMediaAnchor();
        updateLiveSlideHud();
        notify(`Đã mở nhẹ nhàng ${state.pdfFileName} — ${state.totalPages} trang.`, false);
      }
      updateStatusPage();
      if (typeof tvOnPdfLoaded === 'function') tvOnPdfLoaded();
    } catch (err) {
      notify('⚠️ Lỗi đọc tệp PDF: ' + err.message);
    }
  }

  function evictExcessMountedPages(keepPage) {
    while (mountedOrder.length >= MAX_MOUNTED_PAGES) {
      let victimIdx = -1;
      let maxDist = -1;
      for (let i = 0; i < mountedOrder.length; i++) {
        const p = mountedOrder[i];
        if (p === keepPage) continue;
        const dist = Math.abs(p - keepPage);
        if (dist > maxDist) {
          maxDist = dist;
          victimIdx = i;
        }
      }
      if (victimIdx === -1) break;
      unmountPdfPageCanvases(mountedOrder[victimIdx]);
    }
  }

  async function mountPdfPageCanvases(pno) {
    const surf = surfaces[pno];
    if (!surf || !surf.wrap) return;
    const { wrap, cssWidth: cssW, cssHeight: cssH, dpr } = surf;

    if (!surf.mounted) {
      evictExcessMountedPages(pno);
      wrap.innerHTML = '';

      const baseC = document.createElement('canvas');
      baseC.className = 'pdf-base-canvas';
      baseC.width = Math.round(cssW * dpr);
      baseC.height = Math.round(cssH * dpr);
      baseC.style.width = cssW + 'px';
      baseC.style.height = cssH + 'px';

      const inkC = document.createElement('canvas');
      inkC.className = 'pdf-ink-canvas';
      inkC.width = Math.round(cssW * dpr);
      inkC.height = Math.round(cssH * dpr);

      wrap.appendChild(baseC);
      wrap.appendChild(inkC);

      surf.baseCanvas = baseC;
      surf.inkCanvas = inkC;
      surf.activeCanvas = null;
      surf.mounted = true;
      surf.renderedZoom = null;
      surf.renderedRot = null;
      surf.renderTask = null;

      if (!mountedOrder.includes(pno)) mountedOrder.push(pno);
      bindSurfaceEvents(pno, inkC);
      redrawSurface(pno);
      updateRamBadge();
    }

    const rotPref = state.pageRotations[pno] || 0;
    if (surf.renderedZoom === state.zoom && surf.renderedRot === rotPref) return;

    if (surf.renderTask) {
      try { surf.renderTask.cancel(); } catch (_) {}
      surf.renderTask = null;
    }
    const mySeq = (surf.renderSeq = (surf.renderSeq || 0) + 1);

    try {
      const slot = state.pageSlots[pno - 1] || { kind: 'pdf', pdfPageNo: pno };
      if (slot.kind === 'blank') {
        if (!surf.mounted || !surf.baseCanvas) return;
        surf.baseCanvas.width = Math.round(surf.cssWidth * dpr);
        surf.baseCanvas.height = Math.round(surf.cssHeight * dpr);
        surf.baseCanvas.style.width = surf.cssWidth + 'px';
        surf.baseCanvas.style.height = surf.cssHeight + 'px';
        const bctx = surf.baseCanvas.getContext('2d');
        bctx.save();
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.fillStyle = '#FFFFFF';
        bctx.fillRect(0, 0, surf.baseCanvas.width, surf.baseCanvas.height);
        bctx.restore();
        surf.renderedZoom = state.zoom;
        surf.renderedRot = rotPref;
        return;
      }
      const page = await state.pdfDoc.getPage(slot.pdfPageNo);
      if (mySeq !== surf.renderSeq || !surf.mounted || !surf.baseCanvas) return;
      const rot = (page.rotate + rotPref) % 360;
      const targetW = Math.max(1, Math.round(surf.cssWidth * dpr));
      const targetH = Math.max(1, Math.round(surf.cssHeight * dpr));
      const rvp = page.getViewport({ scale: state.zoom * dpr, rotation: rot });
      const offC = document.createElement('canvas');
      offC.width = targetW;
      offC.height = targetH;
      const task = page.render({ canvasContext: offC.getContext('2d'), viewport: rvp });
      surf.renderTask = task;
      await task.promise;
      if (surf.renderTask === task) surf.renderTask = null;
      if (mySeq !== surf.renderSeq || !surf.mounted || !surf.baseCanvas) return;
      surf.baseCanvas.width = offC.width;
      surf.baseCanvas.height = offC.height;
      surf.baseCanvas.style.width = surf.cssWidth + 'px';
      surf.baseCanvas.style.height = surf.cssHeight + 'px';
      const bctx = surf.baseCanvas.getContext('2d');
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.clearRect(0, 0, offC.width, offC.height);
      bctx.drawImage(offC, 0, 0);
      surf.renderedZoom = state.zoom;
      surf.renderedRot = rotPref;
    } catch (_) {
      surf.renderTask = null;
    }
  }

  function unmountPdfPageCanvases(pno) {
    const surf = surfaces[pno];
    if (!surf || !surf.mounted) return;
    if (surf.renderTask) {
      try { surf.renderTask.cancel(); } catch (_) {}
      surf.renderTask = null;
    }
    if (surf.activeCanvas === sharedPdfActiveCanvas && sharedPdfActiveCanvas.parentNode === surf.wrap) {
      surf.wrap.removeChild(sharedPdfActiveCanvas);
    }
    // Giải phóng NGAY lập tức toàn bộ GPU IOSurface RAM trên WebKit iPadOS (width=0, height=0)
    [surf.baseCanvas, surf.inkCanvas].forEach((c) => {
      if (c) {
        c.width = 0;
        c.height = 0;
      }
    });
    if (surf.wrap) surf.wrap.innerHTML = '';
    surf.baseCanvas = null;
    surf.inkCanvas = null;
    surf.activeCanvas = null;
    surf.mounted = false;
    surf.renderedZoom = null;
    const idx = mountedOrder.indexOf(pno);
    if (idx >= 0) mountedOrder.splice(idx, 1);
    updateRamBadge();
  }

  async function buildPagePlaceholders() {
    if (!state.pdfDoc) return;
    const prevScrollRatio = pdfScroll.scrollHeight > 0 ? pdfScroll.scrollTop / pdfScroll.scrollHeight : 0;

    renderEpoch++;
    if (scrollIdleTimer) { clearTimeout(scrollIdleTimer); scrollIdleTimer = null; }
    Object.keys(surfaces).forEach((k) => {
      if (k !== 'board') {
        unmountPdfPageCanvases(parseInt(k, 10));
        delete surfaces[k];
      }
    });
    mountedOrder.length = 0;
    pdfHolder.innerHTML = '';
    // Tối ưu dpr = 1.35 trên PDF để giảm >54% RAM GPU WebKit mà chữ vẫn cực sắc nét!
    const dpr = Math.min(1.35, Math.max(1.15, window.devicePixelRatio || 1));

    // Đọc kích thước trang 1 làm chuẩn nhanh (với PDF 50-200 trang đồng cỡ, chỉ mất <15ms tạo toàn bộ khung trang!)
    let defaultW = Math.round(595.28 * state.zoom);
    let defaultH = Math.round(841.89 * state.zoom);
    try {
      const p1 = await state.pdfDoc.getPage(1);
      const vp1 = p1.getViewport({ scale: state.zoom, rotation: p1.rotate % 360 });
      defaultW = Math.round(vp1.width);
      defaultH = Math.round(vp1.height);
    } catch (_) {}

    const frag = document.createDocumentFragment();
    for (let pno = 1; pno <= state.totalPages; pno++) {
      const slot = state.pageSlots[pno - 1] || { kind: 'pdf', pdfPageNo: pno };
      let cssW = defaultW, cssH = defaultH;
      if (slot.kind === 'blank') {
        const rotPref = state.pageRotations[pno] || 0;
        const swapped = rotPref % 180 !== 0;
        cssW = Math.round((swapped ? slot.heightPt : slot.widthPt) * state.zoom);
        cssH = Math.round((swapped ? slot.widthPt : slot.heightPt) * state.zoom);
      } else if (state.pageRotations[pno]) {
        const swapped = (state.pageRotations[pno] || 0) % 180 !== 0;
        cssW = swapped ? defaultH : defaultW;
        cssH = swapped ? defaultW : defaultH;
      }

      const wrap = document.createElement('div');
      wrap.className = `pdf-page-wrapper theme-${state.pdfTheme} ${state.showGrid ? 'show-css-grid' : ''}`;
      wrap.style.width = cssW + 'px';
      wrap.style.height = cssH + 'px';
      wrap.dataset.page = pno;
      frag.appendChild(wrap);

      surfaces[pno] = {
        wrap,
        gridCanvas: null,
        inkCanvas: null,
        activeCanvas: null,
        baseCanvas: null,
        mounted: false,
        dpr,
        cssWidth: cssW,
        cssHeight: cssH,
        previewObj: null,
        marqueeBox: null,
        snapBadge: null,
        renderedZoom: null,
        renderedRot: null,
        renderTask: null
      };
    }
    pdfHolder.appendChild(frag);

    if (prevScrollRatio > 0 && !state.liveSlideMode) {
      pdfScroll.scrollTop = prevScrollRatio * pdfScroll.scrollHeight;
    }
    if (state.liveSlideMode) {
      applyLiveSlideVisibility();
    } else {
      syncVisiblePdfPages();
    }
  }

  // Tự động thêm trang trống mới ở đầu hoặc cuối PDF khi Thầy kéo mạnh ở trang đầu / trang cuối!
  let addingBlankPage = false;
  async function insertBlankPage(position = 'bottom') {
    if (addingBlankPage || !state.pdfDoc) return;
    addingBlankPage = true;
    try {
      // Lấy kích thước chuẩn theo trang 1 hiện tại (mặc định A4 595.28 x 841.89 pt)
      let widthPt = 595.28, heightPt = 841.89;
      try {
        const p1 = await state.pdfDoc.getPage(1);
        const vp1 = p1.getViewport({ scale: 1.0 });
        widthPt = vp1.width;
        heightPt = vp1.height;
      } catch (_) {}

      const dpr = Math.min(1.5, Math.max(1.25, window.devicePixelRatio || 1));

      if (position === 'bottom') {
        const newPno = state.totalPages + 1;
        state.pageSlots.push({ kind: 'blank', widthPt, heightPt });
        state.totalPages = state.pageSlots.length;

        const cssW = Math.round(widthPt * state.zoom);
        const cssH = Math.round(heightPt * state.zoom);
        const wrap = document.createElement('div');
        wrap.className = `pdf-page-wrapper theme-${state.pdfTheme} ${state.showGrid ? 'show-css-grid' : ''}`;
        wrap.style.width = cssW + 'px';
        wrap.style.height = cssH + 'px';
        wrap.dataset.page = newPno;
        pdfHolder.appendChild(wrap);

        surfaces[newPno] = {
          wrap, gridCanvas: null, inkCanvas: null, activeCanvas: null, baseCanvas: null,
          mounted: false, dpr, cssWidth: cssW, cssHeight: cssH,
          previewObj: null, marqueeBox: null, snapBadge: null,
          renderedZoom: null, renderedRot: null, renderTask: null
        };
        await mountPdfPageCanvases(newPno);
        state.currentPage = newPno;
        updateStatusPage();
        wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
        notify(`📄 Đã thêm trang trống mới (Trang ${newPno}) ở cuối tài liệu!`);
      } else {
        // Thêm trang trống ở đầu -> Dịch chuyển toàn bộ nét vẽ, undo/redo, xoay trang sang +1
        for (let p = state.totalPages; p >= 1; p--) {
          state.annots[p + 1] = state.annots[p] || [];
          state.undoStack[p + 1] = state.undoStack[p] || [];
          state.redoStack[p + 1] = state.redoStack[p] || [];
          if (state.pageRotations[p] !== undefined) state.pageRotations[p + 1] = state.pageRotations[p];
          else delete state.pageRotations[p + 1];
        }
        state.annots[1] = [];
        state.undoStack[1] = [];
        state.redoStack[1] = [];
        delete state.pageRotations[1];

        state.pageSlots.unshift({ kind: 'blank', widthPt, heightPt });
        state.totalPages = state.pageSlots.length;
        state.currentPage = 1;
        state.activeSurfaceId = 1;
        await buildPagePlaceholders();
        pdfScroll.scrollTop = 0;
        updateStatusPage();
        notify(`📄 Đã thêm trang trống mới ở đầu tài liệu (Tổng ${state.totalPages} trang)!`);
      }
    } finally {
      setTimeout(() => { addingBlankPage = false; }, 350);
    }
  }

  // Bắt cử chỉ kéo mạnh ở đầu trang 1 hoặc cuối trang cuối để tự động tạo trang trống mới (kiểu GoodNotes)
  const pullAddPill = document.getElementById('PullAddPagePill');
  let pullStartY = 0, pullAtTop = false, pullAtBottom = false, pullReady = null;

  pdfScroll.addEventListener('touchstart', (e) => {
    if (document.body.classList.contains('mobile-student-mode') || isPenActiveDown || (performance.now() - lastPenActivityTs < 500) || (!state.palmRejection && state.tool !== 'tay')) {
      pullAtTop = false; pullAtBottom = false; pullReady = null;
      return;
    }
    if (e.touches && e.touches.length === 1 && e.touches[0].touchType !== 'stylus' && !isMultiTouch) {
      pullStartY = e.touches[0].clientY;
      pullAtTop = pdfScroll.scrollTop <= 1;
      pullAtBottom = (pdfScroll.scrollTop + pdfScroll.clientHeight >= pdfScroll.scrollHeight - 2);
      pullReady = null;
    } else {
      pullAtTop = false;
      pullAtBottom = false;
      pullReady = null;
    }
  }, { passive: true });

  pdfScroll.addEventListener('touchmove', (e) => {
    if (!pullAddPill || document.body.classList.contains('mobile-student-mode') || isPenActiveDown || (performance.now() - lastPenActivityTs < 500) || (!state.palmRejection && state.tool !== 'tay') || !e.touches || e.touches.length !== 1 || e.touches[0].touchType === 'stylus' || isMultiTouch) {
      if (pullAddPill) pullAddPill.classList.add('hidden');
      pullReady = null;
      return;
    }
    const dy = e.touches[0].clientY - pullStartY;
    const PULL_HINT_PX = 85;
    const PULL_TRIGGER_PX = 220;
    if (pullAtTop && pdfScroll.scrollTop <= 1 && dy > PULL_HINT_PX) {
      pullAddPill.classList.remove('hidden', 'pos-bottom');
      pullAddPill.classList.add('pos-top');
      if (dy >= PULL_TRIGGER_PX) {
        pullReady = 'top';
        pullAddPill.classList.add('ready');
        pullAddPill.textContent = '✨ Thả tay để thêm trang trống mới ở ĐẦU!';
      } else {
        pullReady = null;
        pullAddPill.classList.remove('ready');
        const pct = Math.min(99, Math.round(((dy - PULL_HINT_PX) / (PULL_TRIGGER_PX - PULL_HINT_PX)) * 100));
        pullAddPill.textContent = `⬇️ Kéo thật mạnh thêm (${pct}%) để tạo trang ở ĐẦU...`;
      }
    } else if (pullAtBottom && (pdfScroll.scrollTop + pdfScroll.clientHeight >= pdfScroll.scrollHeight - 2) && dy < -PULL_HINT_PX) {
      pullAddPill.classList.remove('hidden', 'pos-top');
      pullAddPill.classList.add('pos-bottom');
      if (dy <= -PULL_TRIGGER_PX) {
        pullReady = 'bottom';
        pullAddPill.classList.add('ready');
        pullAddPill.textContent = '✨ Thả tay để thêm trang trống mới ở CUỐI!';
      } else {
        pullReady = null;
        pullAddPill.classList.remove('ready');
        const pct = Math.min(99, Math.round(((-dy - PULL_HINT_PX) / (PULL_TRIGGER_PX - PULL_HINT_PX)) * 100));
        pullAddPill.textContent = `⬆️ Kéo thật mạnh thêm (${pct}%) để tạo trang ở CUỐI...`;
      }
    } else {
      pullAddPill.classList.add('hidden');
      pullReady = null;
    }
  }, { passive: true });

  pdfScroll.addEventListener('touchend', () => {
    if (pullAddPill) pullAddPill.classList.add('hidden');
    if (pullReady === 'top') insertBlankPage('top');
    else if (pullReady === 'bottom') insertBlankPage('bottom');
    pullReady = null;
    pullAtTop = false;
    pullAtBottom = false;
  }, { passive: true });

  // ============================================================================
  // CỬ CHỈ ĐA ĐIỂM IPAD: 2 NGÓN UNDO, 3 NGÓN REDO, CHỤM/MỞ ZOOM, GÕ 2 LẦN VỀ 100%
  // ============================================================================
  function bindMultiTouchGestures(targetEl, isBoard) {
    if (!targetEl) return;
    let gStartTime = 0;
    let gMaxFingers = 0;
    let gMoved = false;
    let gPinching = false;
    let gHadPen = false;
    let gStartFingers = [];
    let gStartDist = 0;
    let gStartMid = { x: 0, y: 0 };
    let gStartZoom = 1;
    let gStartPanX = 0;
    let gStartPanY = 0;
    let gPendingPdfZoom = 1;
    let gPdfStartMid = null;
    let gPdfLastMid = null;
    let gPdfOriginX = 0;
    let gPdfOriginY = 0;
    let gPdfAnchor = null;
    let lastSingleTapTs = 0;
    let lastSingleTapPt = { x: 0, y: 0 };
    let multiTouchResetTimer = null;

    const getFingers = (e) => Array.from(e.touches || []).filter(isValidFingerTouch);

    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evName) => {
      targetEl.addEventListener(evName, (e) => e.preventDefault(), { passive: false });
    });

    targetEl.addEventListener('touchstart', (e) => {
      const hasStylusNow = Array.from(e.touches || []).some((t) => t.touchType === 'stylus');
      if (isPenActiveDown || hasStylusNow || (performance.now() - lastPenActivityTs < 220)) {
        gHadPen = true;
        return;
      }
      const fingers = getFingers(e);
      if (fingers.length >= 2) {
        if (multiTouchResetTimer) {
          clearTimeout(multiTouchResetTimer);
          multiTouchResetTimer = null;
        }
        isMultiTouch = true;
        cancelAllSurfaceActs();
        if (gMaxFingers < 2) {
          gStartTime = performance.now();
          gMoved = false;
          gPinching = false;
          gHadPen = false;
        }
        gMaxFingers = Math.max(gMaxFingers, fingers.length);
        gStartFingers = fingers.map((f) => ({ id: f.identifier, x: f.clientX, y: f.clientY, rx: f.radiusX || 0, ry: f.radiusY || 0 }));
        if (fingers.length === 2) {
          const f1 = fingers[0], f2 = fingers[1];
          gStartDist = Math.hypot(f2.clientX - f1.clientX, f2.clientY - f1.clientY);
          gStartMid = { x: (f1.clientX + f2.clientX) * 0.5, y: (f1.clientY + f2.clientY) * 0.5 };
          gStartZoom = isBoard ? state.boardCam.zoom : state.zoom;
          gPendingPdfZoom = gStartZoom;
          if (isBoard) {
            gStartPanX = state.boardCam.panX;
            gStartPanY = state.boardCam.panY;
          } else if (pdfHolder && pdfScroll) {
            pdfHolder.style.transform = '';
            pdfHolder.style.transformOrigin = '';
            gPdfStartMid = { x: gStartMid.x, y: gStartMid.y };
            gPdfLastMid = { x: gStartMid.x, y: gStartMid.y };
            const hr0 = pdfHolder.getBoundingClientRect();
            gPdfOriginX = gStartMid.x - hr0.left;
            gPdfOriginY = gStartMid.y - hr0.top;
            gPdfAnchor = capturePdfFocalAnchor(gStartMid.x, gStartMid.y);
          }
        }
      } else if (fingers.length === 1 && !isMultiTouch) {
        gStartTime = performance.now();
        gMaxFingers = 1;
        gMoved = false;
        gPinching = false;
        gHadPen = false;
        gStartFingers = [{ id: fingers[0].identifier, x: fingers[0].clientX, y: fingers[0].clientY, rx: fingers[0].radiusX || 0, ry: fingers[0].radiusY || 0 }];
      }
    }, { passive: true });

    targetEl.addEventListener('touchmove', (e) => {
      const fingers = getFingers(e);
      if (!isMultiTouch) {
        if (fingers.length === 1 && gStartFingers.length === 1) {
          if (Math.hypot(fingers[0].clientX - gStartFingers[0].x, fingers[0].clientY - gStartFingers[0].y) > 16) {
            gMoved = true;
          }
        }
        return;
      }
      e.preventDefault();
      for (const f of fingers) {
        const sf = gStartFingers.find((s) => s.id === f.identifier);
        if (sf && Math.hypot(f.clientX - sf.x, f.clientY - sf.y) > 22) {
          gMoved = true;
        }
      }
      if (fingers.length === 2 && gStartDist > 16) {
        const f1 = fingers[0], f2 = fingers[1];
        const curDist = Math.hypot(f2.clientX - f1.clientX, f2.clientY - f1.clientY);
        const curMid = { x: (f1.clientX + f2.clientX) * 0.5, y: (f1.clientY + f2.clientY) * 0.5 };
        const ratio = curDist / gStartDist;
        const distDelta = Math.abs(curDist - gStartDist);
        const midDelta = Math.hypot(curMid.x - gStartMid.x, curMid.y - gStartMid.y);
        // Vùng chết (deadzone) chống rung 2-3px khi chạm 2 ngón đồng thời để Undo không bị nhận nhầm thành Zoom
        if (gPinching || (distDelta > 14 && Math.abs(ratio - 1) > 0.08) || midDelta > 20) {
          gPinching = true;
          if (isBoard) {
            const rect = targetEl.getBoundingClientRect();
            const nextZ = Math.max(0.25, Math.min(4.0, gStartZoom * ratio));
            const sMidX = gStartMid.x - rect.left;
            const sMidY = gStartMid.y - rect.top;
            const cMidX = curMid.x - rect.left;
            const cMidY = curMid.y - rect.top;
            const worldX = (sMidX - gStartPanX) / gStartZoom;
            const worldY = (sMidY - gStartPanY) / gStartZoom;
            state.boardCam.zoom = nextZ;
            state.boardCam.panX = cMidX - worldX * nextZ;
            state.boardCam.panY = cMidY - worldY * nextZ;
            updateBoardCameraHud();
            if (surfaces.board) {
              drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
              redrawSurface('board');
            }
          } else if (pdfHolder) {
            const maxPinchZ = state.liveSlideMode ? 8.5 : 4.5;
            const nextZ = Math.max(0.45, Math.min(maxPinchZ, gStartZoom * ratio));
            gPendingPdfZoom = nextZ;
            gPdfLastMid = curMid;
            const scaleCss = nextZ / Math.max(0.1, state.zoom);
            const panDx = gPdfStartMid ? (curMid.x - gPdfStartMid.x) : 0;
            const panDy = gPdfStartMid ? (curMid.y - gPdfStartMid.y) : 0;
            pdfHolder.style.transformOrigin = `${gPdfOriginX}px ${gPdfOriginY}px`;
            pdfHolder.style.transform = `translate3d(${panDx}px, ${panDy}px, 0) scale(${scaleCss})`;
          }
        }
      }
    }, { passive: false });

    const endGesture = (e, isCancel = false) => {
      const remaining = getFingers(e);
      if (remaining.length > 0 && !isCancel) return;

      const now = performance.now();
      const dt = now - gStartTime;
      if (isMultiTouch) {
        if (gPinching && !isBoard && pdfHolder) {
          pdfHolder.style.transform = '';
          pdfHolder.style.transformOrigin = '';
          const endMid = gPdfLastMid || gPdfStartMid || gStartMid;
          if (!isCancel && Math.abs(gPendingPdfZoom - state.zoom) > 0.02) {
            const sr = pdfScroll.getBoundingClientRect();
            const focal = gPdfAnchor
              ? { ...gPdfAnchor, vx: endMid.x - sr.left, vy: endMid.y - sr.top }
              : { clientX: endMid.x, clientY: endMid.y };
            changeZoom(gPendingPdfZoom, focal);
          } else if (!isCancel && gPdfStartMid && gPdfLastMid) {
            const panDx = gPdfLastMid.x - gPdfStartMid.x;
            const panDy = gPdfLastMid.y - gPdfStartMid.y;
            if (Math.hypot(panDx, panDy) > 2) {
              pdfScroll.scrollLeft = Math.max(0, pdfScroll.scrollLeft - panDx);
              pdfScroll.scrollTop = Math.max(0, pdfScroll.scrollTop - panDy);
            }
          }
          gPdfStartMid = null;
          gPdfLastMid = null;
          gPdfAnchor = null;
        } else if (!isCancel && !gMoved && !gPinching && !gHadPen && !isPenActiveDown && (now - lastPenActivityTs > 220) && dt <= 420) {
          const allFingertips = gStartFingers.length >= 2 && gStartFingers.every((f) => f.rx <= 44 && f.ry <= 44);
          if (allFingertips) {
            if (gMaxFingers === 2 && gStartDist >= 16 && gStartDist <= 420) {
              performUndo();
            } else if (gMaxFingers === 3) {
              performRedo();
            }
          }
        }
        if (multiTouchResetTimer) clearTimeout(multiTouchResetTimer);
        multiTouchResetTimer = setTimeout(() => {
          isMultiTouch = false;
          multiTouchResetTimer = null;
        }, 40);
      } else if (!isCancel && gMaxFingers === 1 && !gMoved && dt < 300 && !isPenActiveDown && (state.tool === 'tay' || state.palmRejection)) {
        const pt = gStartFingers[0];
        if (pt && now - lastSingleTapTs < 340 && Math.hypot(pt.x - lastSingleTapPt.x, pt.y - lastSingleTapPt.y) < 36) {
          lastSingleTapTs = 0;
          if (isBoard) {
            const rect = targetEl.getBoundingClientRect();
            const lx = pt.x - rect.left;
            const ly = pt.y - rect.top;
            const worldX = (lx - state.boardCam.panX) / Math.max(0.1, state.boardCam.zoom);
            const worldY = (ly - state.boardCam.panY) / Math.max(0.1, state.boardCam.zoom);
            state.boardCam.zoom = 1.0;
            state.boardCam.panX = lx - worldX;
            state.boardCam.panY = ly - worldY;
            updateBoardCameraHud();
            if (surfaces.board) {
              drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
              redrawSurface('board');
            }
            notify('🔍 Đã đưa thu phóng Bảng xanh về 100% tại vị trí hiện tại');
          } else {
            if (state.liveSlideMode) fitLiveSlide().catch(() => {});
            else fitWidth();
          }
        } else if (pt) {
          lastSingleTapTs = now;
          lastSingleTapPt = { x: pt.x, y: pt.y };
        }
      }
      gMaxFingers = 0;
      gPinching = false;
      gMoved = false;
      gHadPen = false;
      gStartFingers = [];
      gPdfStartMid = null;
      gPdfLastMid = null;
      gPdfAnchor = null;
    };

    targetEl.addEventListener('touchend', (e) => endGesture(e, false), { passive: true });
    targetEl.addEventListener('touchcancel', (e) => endGesture(e, true), { passive: true });
  }

  bindMultiTouchGestures(pdfScroll, false);
  bindMultiTouchGestures(bxInkCanvas, true);

  pdfScroll.addEventListener('touchcancel', () => {
    if (pullAddPill) pullAddPill.classList.add('hidden');
    pullReady = null;
  }, { passive: true });

  // ============================================================================
  // ĐIỀU KHIỂN QUAY LIVE 16:9 & REMOTE BLUETOOTH GOCHEK SS100 (iPadOS & PC)
  // Hỗ trợ đồng thời:
  //   1. GoChek SS100 (AssistiveTouch / HID Mouse swipe & center tap, không vẽ rác)
  //   2. Phím HID / Presenter (PgDn/PgUp, ↑↓←→, Enter, Space, MediaNext/Prev/PlayPause)
  //   3. Con lăn / HID Scroll (wheel)
  //   4. Web MediaSession + âm thanh im lặng neo tiến trình trên iPadOS Safari
  //   5. Apple Pencil (pointerType === 'pen') luôn viết/vẽ tự do không bị chặn
  // ============================================================================
  const liveRemoteDebugLogs = [];
  let liveRemoteLastStepTs = 0;
  let liveSilentAudio = null;
  let liveSilentAudioUrl = null;
  let liveMediaAnchorStartTs = 0;

  function isInteractiveLiveUiTarget(el) {
    if (!el || !el.closest) return false;
    return Boolean(el.closest(
      'button, a, input, select, textarea, label, [role="button"], ' +
      '#nk-live-slide-hud, #nk-remote-debug-pill, #ThanhTren, #Ribbon, ' +
      '#ThanhTrai, #ThanhPhai, #ThanhDuoi, #ThanhDungHinh, #ThanhDayBangXanh, ' +
      '.modal-backdrop, .nk-ctx-menu, #BangDieuKhienVatLy, #ThuocKeTuongTac'
    ));
  }

  function logLiveRemoteEvent(kind, detail, actionText) {
    const nowD = new Date();
    const ts = `${String(nowD.getHours()).padStart(2, '0')}:${String(nowD.getMinutes()).padStart(2, '0')}:${String(nowD.getSeconds()).padStart(2, '0')}`;
    liveRemoteDebugLogs.unshift({ ts, kind, detail: String(detail || ''), action: String(actionText || '') });
    if (liveRemoteDebugLogs.length > 5) liveRemoteDebugLogs.length = 5;
    if (state.liveRemoteDebug) renderLiveRemoteDebugPanel();
  }

  function createSilentWavBlobUrl() {
    if (liveSilentAudioUrl) return liveSilentAudioUrl;
    const sampleRate = 8000;
    const numSamples = sampleRate * 2; // 2 giây im lặng 16-bit PCM (0 tuyệt đối, không gây tiếng lách tách)
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    liveSilentAudioUrl = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
    return liveSilentAudioUrl;
  }

  function startLiveRemoteMediaAnchor() {
    if (!state.liveSlideMode || !state.liveRemoteSwipeMode) return;
    try {
      if (!liveSilentAudio) {
        liveSilentAudio = document.createElement('audio');
        liveSilentAudio.src = createSilentWavBlobUrl();
        liveSilentAudio.loop = true;
        liveSilentAudio.volume = 0.01;
        liveSilentAudio.setAttribute('playsinline', '');
        liveSilentAudio.setAttribute('webkit-playsinline', '');
      }
      if (liveSilentAudio.paused) {
        liveMediaAnchorStartTs = performance.now();
        const p = liveSilentAudio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: 'NKPDF Quay Live',
            artist: 'Remote GoChek SS100'
          });
        } catch (_) {}
        const safeSet = (actName, fn) => {
          try { navigator.mediaSession.setActionHandler(actName, fn); } catch (_) {}
        };
        safeSet('nexttrack', () => {
          if (document.hidden || !state.liveSlideMode || state.mode !== 'pdf') return;
          triggerLiveRemoteStep(1, 'MEDIA nexttrack', { allowInvert: false });
        });
        safeSet('previoustrack', () => {
          if (document.hidden || !state.liveSlideMode || state.mode !== 'pdf') return;
          triggerLiveRemoteStep(-1, 'MEDIA previoustrack', { allowInvert: false });
        });
        safeSet('seekforward', () => {
          if (document.hidden || !state.liveSlideMode || state.mode !== 'pdf') return;
          triggerLiveRemoteStep(1, 'MEDIA seekfwd', { allowInvert: false });
        });
        safeSet('seekbackward', () => {
          if (document.hidden || !state.liveSlideMode || state.mode !== 'pdf') return;
          triggerLiveRemoteStep(-1, 'MEDIA seekback', { allowInvert: false });
        });
        safeSet('pause', () => {
          if (document.hidden || !state.liveSlideMode || !state.liveRemoteSwipeMode || state.mode !== 'pdf') return;
          if (performance.now() - liveMediaAnchorStartTs < 600) return;
          triggerLiveRemoteStep(1, 'MEDIA ▶⏸', { allowInvert: false });
          // Chạy lại audio im lặng sau 90ms để lần bấm nút ▶⏸ tiếp theo trên GoChek vẫn tiếp tục nhận!
          setTimeout(() => {
            if (!document.hidden && state.liveSlideMode && state.liveRemoteSwipeMode && liveSilentAudio) {
              liveMediaAnchorStartTs = performance.now();
              liveSilentAudio.play().catch(() => {});
            }
          }, 90);
        });
        safeSet('play', () => {
          if (document.hidden || !state.liveSlideMode || !state.liveRemoteSwipeMode || state.mode !== 'pdf') return;
          if (performance.now() - liveMediaAnchorStartTs < 600) return;
          triggerLiveRemoteStep(1, 'MEDIA ▶', { allowInvert: false });
        });
      }
    } catch (_) {}
  }

  function stopLiveRemoteMediaAnchor() {
    try {
      if (liveSilentAudio && !liveSilentAudio.paused) liveSilentAudio.pause();
    } catch (_) {}
  }

  function triggerLiveRemoteStep(rawDelta, sourceLabel, opts = {}) {
    if (!state.pdfDoc || state.mode !== 'pdf') return false;
    const now = performance.now();
    const cooldown = typeof opts.cooldown === 'number' ? opts.cooldown : 240;
    if (now - liveRemoteLastStepTs < cooldown) {
      if (state.liveRemoteDebug) logLiveRemoteEvent(sourceLabel || 'REMOTE', 'debounce', 'bỏ qua trùng');
      return false;
    }
    const delta = (opts.allowInvert && state.liveRemoteInvert) ? -rawDelta : rawDelta;
    if (!delta) return false;
    liveRemoteLastStepTs = now;
    const before = state.currentPage || 1;
    jumpToPage(before + delta);
    const after = state.currentPage || 1;
    const dirTxt = delta > 0 ? `▶ Tiến (${after}/${state.totalPages})` : `◀ Lùi (${after}/${state.totalPages})`;
    logLiveRemoteEvent(sourceLabel || 'REMOTE', opts.detail || '', dirTxt);
    // Nháy nhẹ bộ đếm slide trên HUD để báo hiệu đã nhận tín hiệu Remote
    const cnt = document.getElementById('nk-live-counter');
    if (cnt) {
      cnt.classList.remove('nk-live-pulse');
      void cnt.offsetWidth;
      cnt.classList.add('nk-live-pulse');
    }
    return true;
  }

  function renderLiveRemoteDebugPanel() {
    let panel = document.getElementById('nk-remote-debug-pill');
    if (!state.liveRemoteDebug || !state.isLivePdf || state.mode !== 'pdf') {
      if (panel) panel.style.display = 'none';
      return;
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'nk-remote-debug-pill';
      panel.className = 'nk-remote-debug-pill';
      document.body.appendChild(panel);
    }
    panel.style.display = 'block';
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rowsHtml = liveRemoteDebugLogs.length
      ? liveRemoteDebugLogs.map((it) =>
          `<div class="nk-rd-row"><span class="nk-rd-ts">${esc(it.ts)}</span> <b>${esc(it.kind)}</b> ${esc(it.detail)}${it.action ? ` <span class="nk-rd-act">→ ${esc(it.action)}</span>` : ''}</div>`
        ).join('')
      : '<div class="nk-rd-empty">Bấm nút trên GoChek SS100 để xem tín hiệu gửi về...</div>';
    panel.innerHTML =
      `<div class="nk-rd-head">` +
        `<span>📡 Test GoChek SS100</span>` +
        `<div class="nk-rd-btns">` +
          `<button type="button" id="nk-rd-invert" title="Đảo chiều vuốt lên/xuống của GoChek">${state.liveRemoteInvert ? '⇄ Đã đảo' : '⇄ Đảo chiều'}</button>` +
          `<button type="button" id="nk-rd-close" title="Đóng">✕</button>` +
        `</div>` +
      `</div>` +
      `<div class="nk-rd-meta">Chế độ GoChek: <b>${state.liveRemoteSwipeMode ? 'ĐANG BẬT' : 'TẮT'}</b> · Chiều: <b>${state.liveRemoteInvert ? 'Đảo' : 'Chuẩn'}</b></div>` +
      `<div class="nk-rd-log">${rowsHtml}</div>` +
      `<div class="nk-rd-tip">💡 iPad: <b>Cài đặt → Trợ năng → Cảm ứng → AssistiveTouch: BẬT</b> để nhận 4 nút mũi tên GoChek. Bút Apple Pencil vẫn viết bình thường.</div>`;
    const btnInv = panel.querySelector('#nk-rd-invert');
    if (btnInv) {
      btnInv.addEventListener('click', () => {
        state.liveRemoteInvert = !state.liveRemoteInvert;
        try { localStorage.setItem('nkpdf_live_remote_invert', state.liveRemoteInvert ? '1' : '0'); } catch (_) {}
        renderLiveRemoteDebugPanel();
        notify(state.liveRemoteInvert ? '⇄ Đã đảo chiều nút GoChek SS100' : '⇄ Đã về chiều chuẩn GoChek SS100');
      });
    }
    const btnClose = panel.querySelector('#nk-rd-close');
    if (btnClose) {
      btnClose.addEventListener('click', () => {
        state.liveRemoteDebug = false;
        renderLiveRemoteDebugPanel();
        updateLiveSlideHud();
      });
    }
    if (!panel.dataset.dragBound) {
      panel.dataset.dragBound = '1';
      makeLivePanelDraggable(panel, 'nkpdf_live_dbg_pos', { handleSelector: '.nk-rd-head' });
    }
  }

  // Cho phép kéo thả tự do bảng điều khiển Live HUD (Chuột PC, ngón tay & Apple Pencil), nhớ vị trí và tự giữ gọn trong màn hình
  function clampFloatingPanelToViewport(el) {
    if (!el || el.style.display === 'none') return;
    if (!el.style.left || el.style.left === 'auto') return;
    const rect = el.getBoundingClientRect();
    const maxL = Math.max(6, window.innerWidth - rect.width - 6);
    const maxT = Math.max(6, window.innerHeight - rect.height - 6);
    const curL = parseFloat(el.style.left) || 0;
    const curT = parseFloat(el.style.top) || 0;
    el.style.left = Math.round(Math.max(6, Math.min(maxL, curL))) + 'px';
    el.style.top = Math.round(Math.max(6, Math.min(maxT, curT))) + 'px';
  }

  function makeLivePanelDraggable(el, storageKey, opts = {}) {
    if (!el) return;
    // Khôi phục vị trí đã lưu (nếu có)
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) {
        el.style.left = saved.left + 'px';
        el.style.top = saved.top + 'px';
        el.style.right = 'auto';
        el.style.bottom = 'auto';
      }
    } catch (_) {}

    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (opts.handleSelector) {
        const h = e.target.closest(opts.handleSelector);
        if (!h || e.target.closest('button')) return;
      } else if (e.target.closest('button')) {
        // Nếu bấm trực tiếp vào nút bấm, vẫn ưu tiên bấm nút gọn gàng
        return;
      }
      const rect = el.getBoundingClientRect();
      drag = {
        id: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        startL: rect.left,
        startT: rect.top,
        w: rect.width,
        h: rect.height,
        moved: false
      };
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      e.stopPropagation();
    });

    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx;
      const dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        el.classList.add('dragging');
      }
      const maxL = Math.max(6, window.innerWidth - drag.w - 6);
      const maxT = Math.max(6, window.innerHeight - drag.h - 6);
      const nl = Math.round(Math.max(6, Math.min(maxL, drag.startL + dx)));
      const nt = Math.round(Math.max(6, Math.min(maxT, drag.startT + dy)));
      el.style.left = nl + 'px';
      el.style.top = nt + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      e.preventDefault();
      e.stopPropagation();
    });

    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const wasMoved = drag.moved;
      drag = null;
      el.classList.remove('dragging');
      try { el.releasePointerCapture(e.pointerId); } catch (_) {}
      if (wasMoved) {
        try {
          localStorage.setItem(storageKey, JSON.stringify({
            left: Math.round(parseFloat(el.style.left) || 0),
            top: Math.round(parseFloat(el.style.top) || 0)
          }));
        } catch (_) {}
      }
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
  }

  // Bắt tín hiệu GoChek SS100: Pointer/AssistiveTouch swipe & tap + Touch fallback + Wheel
  (function bindLiveRemoteListeners() {
    const activeNonPenPointers = new Set();
    let ptrGesture = null;
    let touchSwipe = null;

    function handleSwipeVector(dx, dy, pType, viaTag) {
      const dist = Math.hypot(dx, dy);
      const minDist = (pType === 'mouse') ? 26 : 42;
      if (dist < minDist) return false;
      let delta = 0;
      let dirIcon = '';
      if (Math.abs(dy) >= Math.abs(dx)) {
        // Trên TikTok/GoChek SS100: bấm ▼ (xuống) gửi vuốt LÊN (dy < 0) = Bước tiếp (+1)
        delta = dy < 0 ? 1 : -1;
        dirIcon = dy < 0 ? '↑' : '↓';
      } else {
        // Vuốt TRÁI (dx < 0) = Bước tiếp (+1), vuốt PHẢI (dx > 0) = Bước trước (-1)
        delta = dx < 0 ? 1 : -1;
        dirIcon = dx < 0 ? '←' : '→';
      }
      return triggerLiveRemoteStep(delta, `${viaTag} ${pType} ${dirIcon}`, {
        allowInvert: true,
        detail: `dx=${Math.round(dx)},dy=${Math.round(dy)}`
      });
    }

    window.addEventListener('pointerdown', (e) => {
      if (!state.liveSlideMode || !state.liveRemoteSwipeMode || state.mode !== 'pdf') return;
      if (e.pointerType === 'pen') return;
      if (isInteractiveLiveUiTarget(e.target)) return;
      if (e.button !== undefined && e.button !== 0) return;

      // Tự kích hoạt neo MediaSession trong lần chạm đầu tiên của người dùng trên iPad
      if (!liveSilentAudio || liveSilentAudio.paused) startLiveRemoteMediaAnchor();

      activeNonPenPointers.add(e.pointerId);
      if (activeNonPenPointers.size > 1 || isMultiTouch) {
        // Đang dùng 2 ngón (Undo/Zoom) → hủy theo dõi vuốt đơn
        ptrGesture = null;
        return;
      }
      ptrGesture = {
        id: e.pointerId,
        type: e.pointerType || 'mouse',
        x0: e.clientX,
        y0: e.clientY,
        x: e.clientX,
        y: e.clientY,
        t0: performance.now(),
        fired: false
      };
    }, true);

    window.addEventListener('pointermove', (e) => {
      if (!ptrGesture || e.pointerId !== ptrGesture.id) {
        if (state.liveRemoteDebug && state.mode === 'pdf' && e.pointerType === 'mouse' && e.buttons === 0) {
          const nowM = performance.now();
          if (!window._nkLastDbgMoveTs || nowM - window._nkLastDbgMoveTs > 650) {
            window._nkLastDbgMoveTs = nowM;
            logLiveRemoteEvent('HOVER mouse', `x=${Math.round(e.clientX)},y=${Math.round(e.clientY)}`, 'chỉ di chuột');
          }
        }
        return;
      }
      if (!state.liveSlideMode || !state.liveRemoteSwipeMode || state.mode !== 'pdf') {
        ptrGesture = null;
        return;
      }
      if (activeNonPenPointers.size > 1 || isMultiTouch) {
        ptrGesture = null;
        return;
      }
      ptrGesture.x = e.clientX;
      ptrGesture.y = e.clientY;
      const dx = ptrGesture.x - ptrGesture.x0;
      const dy = ptrGesture.y - ptrGesture.y0;
      const earlyDist = ptrGesture.type === 'mouse' ? 48 : 72;
      if (!ptrGesture.fired && Math.hypot(dx, dy) >= earlyDist) {
        ptrGesture.fired = true;
        handleSwipeVector(dx, dy, ptrGesture.type, 'SWIPE');
      }
    }, true);

    function finishPtrGesture(e, isCancel) {
      activeNonPenPointers.delete(e.pointerId);
      if (!ptrGesture || e.pointerId !== ptrGesture.id) return;
      const g = ptrGesture;
      ptrGesture = null;
      if (g.fired || isMultiTouch || isPenActiveDown) return;
      if (!state.liveSlideMode || !state.liveRemoteSwipeMode || state.mode !== 'pdf') return;
      const dx = (typeof e.clientX === 'number' ? e.clientX : g.x) - g.x0;
      const dy = (typeof e.clientY === 'number' ? e.clientY : g.y) - g.y0;
      const dt = performance.now() - g.t0;
      const dist = Math.hypot(dx, dy);
      if (dt < 1100 && handleSwipeVector(dx, dy, g.type, isCancel ? 'SWIPE*' : 'SWIPE')) {
        return;
      }
      // Nếu là chuột Bluetooth / AssistiveTouch bấm gọn (nút giữa ▶⏸ của GoChek SS100) trên vùng slide -> Bước tiếp!
      if (!isCancel && g.type === 'mouse' && dist < 16 && dt < 420) {
        triggerLiveRemoteStep(1, 'TAP mouse', { allowInvert: false, detail: `${Math.round(dt)}ms` });
      } else if (state.liveRemoteDebug && !isCancel) {
        logLiveRemoteEvent(`PTR ${g.type}`, `dx=${Math.round(dx)},dy=${Math.round(dy)} (${Math.round(dt)}ms)`, 'chưa đủ ngưỡng');
      }
    }

    window.addEventListener('pointerup', (e) => finishPtrGesture(e, false), true);
    window.addEventListener('pointercancel', (e) => finishPtrGesture(e, true), true);

    // Fallback TouchEvent (phòng trường hợp HID Digitizer trên iPadOS chỉ phát touch mà không phát pointer)
    if (pdfScroll) {
      pdfScroll.addEventListener('touchstart', (e) => {
        if (!state.liveSlideMode || !state.liveRemoteSwipeMode || state.mode !== 'pdf') return;
        if (isInteractiveLiveUiTarget(e.target)) return;
        const ts = Array.from(e.touches || []);
        if (ts.length !== 1 || ts.some((t) => t.touchType === 'stylus')) {
          touchSwipe = null;
          return;
        }
        touchSwipe = {
          id: ts[0].identifier,
          x0: ts[0].clientX,
          y0: ts[0].clientY,
          x: ts[0].clientX,
          y: ts[0].clientY,
          t0: performance.now()
        };
      }, { passive: true, capture: true });

      pdfScroll.addEventListener('touchmove', (e) => {
        if (!touchSwipe) return;
        const ts = Array.from(e.touches || []);
        if (ts.length !== 1 || ts.some((t) => t.touchType === 'stylus')) {
          touchSwipe = null;
          return;
        }
        const t = ts.find((it) => it.identifier === touchSwipe.id) || ts[0];
        touchSwipe.x = t.clientX;
        touchSwipe.y = t.clientY;
      }, { passive: true, capture: true });

      pdfScroll.addEventListener('touchend', (e) => {
        if (!touchSwipe) return;
        const g = touchSwipe;
        touchSwipe = null;
        if (!state.liveSlideMode || !state.liveRemoteSwipeMode || state.mode !== 'pdf') return;
        if (isMultiTouch || isPenActiveDown) return;
        const dt = performance.now() - g.t0;
        if (dt < 950) {
          handleSwipeVector(g.x - g.x0, g.y - g.y0, 'touch', 'TOUCH');
        }
      }, { passive: true, capture: true });

      pdfScroll.addEventListener('touchcancel', () => { touchSwipe = null; }, { passive: true, capture: true });
    }

    // Bắt tín hiệu Wheel / HID Scroll (một số mẫu Remote GoChek/TikTok giả lập cuộn chuột)
    window.addEventListener('wheel', (e) => {
      if (!state.liveSlideMode || state.mode !== 'pdf') return;
      if (e.ctrlKey || e.metaKey) return;
      if (isInteractiveLiveUiTarget(e.target)) return;
      const dx = e.deltaX || 0;
      const dy = e.deltaY || 0;
      if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
      e.preventDefault();
      const delta = (Math.abs(dy) >= Math.abs(dx)) ? (dy > 0 ? 1 : -1) : (dx > 0 ? 1 : -1);
      triggerLiveRemoteStep(delta, 'WHEEL', { allowInvert: true, detail: `dx=${Math.round(dx)},dy=${Math.round(dy)}` });
    }, { passive: false, capture: true });
  })();

  function updateLiveSlideHud() {
    let hud = document.getElementById('nk-live-slide-hud');
    if (!state.isLivePdf || state.mode !== 'pdf') {
      if (hud) hud.style.display = 'none';
      const dbg = document.getElementById('nk-remote-debug-pill');
      if (dbg) dbg.style.display = 'none';
      return;
    }
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'nk-live-slide-hud';
      hud.className = 'nk-live-slide-hud';
      hud.innerHTML =
        '<span class="nk-live-grip" id="nk-live-grip" title="Kéo tự do bảng điều khiển tới bất kỳ vị trí nào (Nhấp đúp để về góc dưới phải)">⋮⋮</span>' +
        '<button type="button" id="nk-live-prev" title="Bước trước (PgUp / ← / ↑)">◀</button>' +
        '<span id="nk-live-counter" title="Kéo để di chuyển bảng điều khiển">🎬 1/1</span>' +
        '<button type="button" id="nk-live-next" title="Bước tiếp (PgDn / → / ↓)">▶</button>' +
        '<button type="button" id="nk-live-toggle-mode" title="Bật/Tắt chế độ 1 Slide khít màn hình (Shift+L)">1 Slide</button>' +
        '<button type="button" id="nk-live-toggle-remote" title="Bật/Tắt chế độ Remote GoChek SS100 (nhận vuốt & nút Media, vẫn viết Apple Pencil bình thường)">📡 GoChek</button>' +
        '<button type="button" id="nk-live-toggle-debug" title="Kiểm tra tín hiệu Remote GoChek & Đảo chiều vuốt">🔍</button>';
      document.body.appendChild(hud);
      makeLivePanelDraggable(hud, 'nkpdf_live_hud_pos');
      const grip = hud.querySelector('#nk-live-grip');
      if (grip) {
        grip.addEventListener('dblclick', () => {
          hud.style.left = '';
          hud.style.top = '';
          hud.style.right = '14px';
          hud.style.bottom = '12px';
          try { localStorage.removeItem('nkpdf_live_hud_pos'); } catch (_) {}
          notify('📍 Đã đưa thanh điều khiển Quay Live về góc dưới phải');
        });
      }
      hud.querySelector('#nk-live-prev').addEventListener('click', (ev) => {
        if (ev.currentTarget && ev.currentTarget.blur) ev.currentTarget.blur();
        jumpToPage(state.currentPage - 1);
      });
      hud.querySelector('#nk-live-next').addEventListener('click', (ev) => {
        if (ev.currentTarget && ev.currentTarget.blur) ev.currentTarget.blur();
        jumpToPage(state.currentPage + 1);
      });
      hud.querySelector('#nk-live-toggle-mode').addEventListener('click', async (ev) => {
        if (ev.currentTarget && ev.currentTarget.blur) ev.currentTarget.blur();
        state.liveSlideMode = !state.liveSlideMode;
        applyLiveSlideVisibility();
        if (state.liveSlideMode) {
          await fitLiveSlide();
          if (state.liveRemoteSwipeMode) startLiveRemoteMediaAnchor();
        } else {
          stopLiveRemoteMediaAnchor();
        }
        updateLiveSlideHud();
      });
      hud.querySelector('#nk-live-toggle-remote').addEventListener('click', (ev) => {
        if (ev.currentTarget && ev.currentTarget.blur) ev.currentTarget.blur();
        state.liveRemoteSwipeMode = !state.liveRemoteSwipeMode;
        if (state.liveRemoteSwipeMode) {
          if (!state.liveSlideMode) {
            state.liveSlideMode = true;
            fitLiveSlide().catch(() => {});
          }
          startLiveRemoteMediaAnchor();
          notify('📡 Đã BẬT chế độ Remote GoChek SS100 (Dùng 4 nút mũi tên / ▶⏸ để chuyển dòng; Apple Pencil vẫn viết bình thường!)');
        } else {
          stopLiveRemoteMediaAnchor();
          notify('📡 Đã TẮT chế độ Remote GoChek SS100 (Chuột & ngón tay hoạt động lại như cũ)');
        }
        applyLiveSlideVisibility();
        updateLiveSlideHud();
        if (state.liveRemoteDebug) renderLiveRemoteDebugPanel();
      });
      hud.querySelector('#nk-live-toggle-debug').addEventListener('click', (ev) => {
        if (ev.currentTarget && ev.currentTarget.blur) ev.currentTarget.blur();
        state.liveRemoteDebug = !state.liveRemoteDebug;
        if (state.liveRemoteDebug && state.liveRemoteSwipeMode) startLiveRemoteMediaAnchor();
        renderLiveRemoteDebugPanel();
        updateLiveSlideHud();
      });
    }
    hud.style.display = 'flex';
    const cnt = hud.querySelector('#nk-live-counter');
    if (cnt) cnt.textContent = `🎬 ${state.currentPage}/${state.totalPages}`;
    const btnM = hud.querySelector('#nk-live-toggle-mode');
    if (btnM) {
      btnM.textContent = state.liveSlideMode ? '📺 1 Slide' : '📜 Cuộn';
      btnM.classList.toggle('active', Boolean(state.liveSlideMode));
    }
    const btnR = hud.querySelector('#nk-live-toggle-remote');
    if (btnR) {
      btnR.classList.toggle('remote-on', Boolean(state.liveSlideMode && state.liveRemoteSwipeMode));
      btnR.textContent = (state.liveSlideMode && state.liveRemoteSwipeMode) ? '📡 GoChek ✓' : '📡 GoChek';
    }
    const btnD = hud.querySelector('#nk-live-toggle-debug');
    if (btnD) btnD.classList.toggle('active', Boolean(state.liveRemoteDebug));
    renderLiveRemoteDebugPanel();
    requestAnimationFrame(() => clampFloatingPanelToViewport(hud));
  }

  function applyLiveSlideVisibility() {
    if (!pdfHolder || !pdfScroll) return;
    pdfHolder.classList.toggle('nk-live-slide-mode', Boolean(state.liveSlideMode));
    pdfScroll.classList.toggle('nk-live-slide-scroll', Boolean(state.liveSlideMode));
    pdfScroll.classList.toggle('nk-live-remote-active', Boolean(state.liveSlideMode && state.liveRemoteSwipeMode));
    if (!state.liveSlideMode) {
      Object.values(surfaces).forEach((s) => {
        if (s && s.wrap) s.wrap.classList.remove('live-active');
      });
      syncVisiblePdfPages();
      return;
    }
    const cur = Math.max(1, Math.min(state.totalPages, state.currentPage || 1));
    Object.keys(surfaces).forEach((k) => {
      if (k === 'board') return;
      const pNum = parseInt(k, 10);
      const s = surfaces[pNum];
      if (s && s.wrap) s.wrap.classList.toggle('live-active', pNum === cur);
    });
    pdfScroll.scrollTop = 0;
    mountPdfPageCanvases(cur).then(() => {
      redrawSurface(cur);
      // Pre-render sẵn slide kế tiếp (cur + 1) ở nền để bấm Remote tiến có độ trễ 0ms
      if (cur + 1 <= state.totalPages && surfaces[cur + 1] && !surfaces[cur + 1].mounted) {
        mountPdfPageCanvases(cur + 1).catch(() => {});
      }
    }).catch(() => {});
  }

  async function fitLiveSlide() {
    if (!state.pdfDoc) return;
    const pno = state.currentPage || 1;
    const slot = state.pageSlots[pno - 1] || { kind: 'pdf', pdfPageNo: 1 };
    let baseW = 453.54, baseH = 255.12;
    if (slot.kind !== 'blank') {
      const p1 = await state.pdfDoc.getPage(slot.pdfPageNo);
      const rot = (p1.rotate + (state.pageRotations[pno] || 0)) % 360;
      const vp = p1.getViewport({ scale: 1.0, rotation: rot });
      baseW = vp.width;
      baseH = vp.height;
    }
    const availW = Math.max(320, pdfScroll.clientWidth - 6);
    const availH = Math.max(200, pdfScroll.clientHeight - 6);
    const scale = Math.min(availW / baseW, availH / baseH);
    changeZoom(scale);
  }

  // Tự động co giãn khít 100% khung hiển thị khi đổi cỡ cửa sổ, bật Toàn MH, ẩn/hiện Ribbon hoặc xoay iPad
  (function bindLiveSlideAutoRefit() {
    let refitTimer = null;
    const scheduleRefit = () => {
      const hud = document.getElementById('nk-live-slide-hud');
      if (hud) clampFloatingPanelToViewport(hud);
      const dbg = document.getElementById('nk-remote-debug-pill');
      if (dbg) clampFloatingPanelToViewport(dbg);
      if (!state.liveSlideMode || state.mode !== 'pdf' || !state.pdfDoc) return;
      if (refitTimer) clearTimeout(refitTimer);
      refitTimer = setTimeout(() => {
        refitTimer = null;
        if (state.liveSlideMode && state.mode === 'pdf' && state.pdfDoc) {
          fitLiveSlide().catch(() => {});
        }
      }, 90);
    };
    window.addEventListener('resize', scheduleRefit);
    document.addEventListener('fullscreenchange', scheduleRefit);
    document.addEventListener('webkitfullscreenchange', scheduleRefit);
    if (typeof ResizeObserver !== 'undefined' && pdfScroll) {
      const ro = new ResizeObserver(scheduleRefit);
      ro.observe(pdfScroll);
    }
  })();

  function jumpToPage(pno) {
    if (!state.pdfDoc) return;
    const prevPage = state.currentPage || 1;
    const nextPage = Math.max(1, Math.min(state.totalPages, pno));
    state.currentPage = nextPage;
    state.activeSurfaceId = nextPage;
    if (state.liveSlideMode) {
      // Giữ nguyên nét bút cùng câu khi bấm Remote chuyển bước \pause
      if (state.livePageGroups && state.livePageGroups[prevPage] && state.livePageGroups[prevPage] === state.livePageGroups[nextPage]) {
        if (!state.annots[prevPage]) state.annots[prevPage] = [];
        state.annots[nextPage] = state.annots[prevPage];
      }
      applyLiveSlideVisibility();
      updateLiveSlideHud();
      updateStatusPage();
      return;
    }
    const el = document.querySelector(`.pdf-page-wrapper[data-page="${state.currentPage}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    updateLiveSlideHud();
    updateStatusPage();
  }

  function updateStatusPage() {
    document.getElementById('sb-page-input').value = state.currentPage;
    document.getElementById('sb-total-pages').textContent = `/ ${state.totalPages}`;
    const msPageInfo = document.getElementById('ms-page-info');
    if (msPageInfo) {
      msPageInfo.textContent = `Trang ${state.currentPage}/${state.totalPages}`;
    }
  }

  // ============================================================================
  // ĐIỀU KHIỂN RIBBON TINH GỌN, THANH DỌC, CÔNG CỤ, MÀU BÚT, HỘP THOẠI
  // ============================================================================
  document.querySelectorAll('.ribbon-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const rb = document.getElementById('Ribbon');
      const target = tab.dataset.rtab;
      const isSameActive = tab.classList.contains('active') && rb && !rb.classList.contains('hidden');
      if (isSameActive) {
        rb.classList.add('hidden');
        tab.classList.remove('active');
        const iconEl = document.getElementById('collapse-ribbon-icon');
        if (iconEl) iconEl.textContent = '▼';
        return;
      }
      document.querySelectorAll('.ribbon-tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.ribbon-page').forEach((p) => {
        p.classList.toggle('active', p.id === `rpage-${target}`);
      });
      if (rb) rb.classList.remove('hidden');
      const iconEl = document.getElementById('collapse-ribbon-icon');
      if (iconEl) iconEl.textContent = '▲';
    });
  });

  document.getElementById('top-btn-collapse-ribbon').addEventListener('click', () => {
    const rb = document.getElementById('Ribbon');
    rb.classList.toggle('hidden');
    document.getElementById('collapse-ribbon-icon').textContent = rb.classList.contains('hidden') ? '▼' : '▲';
  });

  function toggleVerticalBar() {
    const vb = document.getElementById('ThanhCongCuDoc');
    vb.classList.toggle('hidden');
    document.getElementById('top-btn-thanh-doc').classList.toggle('active', !vb.classList.contains('hidden'));
  }
  document.getElementById('top-btn-thanh-doc').addEventListener('click', toggleVerticalBar);
  document.getElementById('vbar-toggle-btn').addEventListener('click', toggleVerticalBar);

  function setTool(t) {
    const sid = activeSid();
    if (t === 'xoa_vung_but' && state.selectedIndices.length > 0) {
      const cnt = state.selectedIndices.length;
      deleteSelected();
      setTool('but');
      notify(`🗑️ Đã xóa ${cnt} đối tượng đang chọn (đã chuyển về Bút viết).`);
      return;
    }
    state.tool = t;
    document.querySelectorAll('[data-tool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === t);
    });
    document.querySelectorAll('[data-bxtool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.bxtool === t);
    });
    document.querySelectorAll('[data-gtool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.gtool === t);
    });
    document.querySelectorAll('[data-qtool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.qtool === t);
    });
    if (t !== 'dung_doan' && t !== 'dung_mui_ten') linkedLinePick = null;
    if (t !== 'dung_tron') circleCenterPick = null;
    if (t !== 'dung_da_giac') polyBuildPick = null;
    if (t !== 'chon' && t !== 'chinh_sua' && t !== 'chinh_hinh_dong') {
      state.selectedIndices = [];
    }
    redrawSurface(sid);
  }
  document.querySelectorAll('[data-tool]').forEach((b) => {
    b.addEventListener('click', () => setTool(b.dataset.tool));
  });

  function setPenColor(hex) {
    state.color = hex;
    document.querySelectorAll('.c-dot, .vc-dot').forEach((d) => {
      d.classList.toggle('active', d.dataset.color === hex);
    });
    const sid = activeSid();
    applyColorToSelectedGroups(sid, hex);
  }
  document.querySelectorAll('.c-dot, .vc-dot').forEach((d) => {
    d.addEventListener('click', () => setPenColor(d.dataset.color));
  });
  document.getElementById('custom-pen-color').addEventListener('input', (e) => setPenColor(e.target.value));

  document.querySelectorAll('.w-pill[data-width]').forEach((p) => {
    p.addEventListener('click', () => {
      const newW = parseFloat(p.dataset.width);
      state.width = newW;
      if (state.mode === 'board') state.boardWidth = newW;
      document.querySelectorAll('.w-pill[data-width]').forEach((w) => w.classList.toggle('active', w === p));
      const sid = activeSid();
      if (state.selectedIndices.length > 0 && state.annots[sid]) {
        pushUndo(sid);
        state.selectedIndices.forEach((idx) => {
          if (state.annots[sid][idx]) state.annots[sid][idx].width = newW;
        });
        redrawSurface(sid);
        notify(`✏️ Đã đổi cỡ nét hình đang chọn (${p.textContent.trim()})`);
      }
    });
  });

  function toggleSnapPoint() {
    state.snapPoint = !state.snapPoint;
    document.getElementById('top-btn-hut-diem').classList.toggle('active', state.snapPoint);
    document.getElementById('bx-btn-snap-pt').classList.toggle('active', state.snapPoint);
    notify(state.snapPoint ? '🧲 Đã BẬT Hút điểm đầu mút và đỉnh hình học' : 'Đã TẮT Hút điểm');
  }
  document.getElementById('top-btn-hut-diem').addEventListener('click', toggleSnapPoint);
  document.getElementById('bx-btn-snap-pt').addEventListener('click', toggleSnapPoint);

  function toggleSnapAngle() {
    state.snapAngle = !state.snapAngle;
    document.getElementById('top-btn-hut-goc').classList.toggle('active', state.snapAngle);
    document.getElementById('bx-btn-snap-ang').classList.toggle('active', state.snapAngle);
    notify(state.snapAngle ? '📐 Đã BẬT Hút góc chuẩn (0°, 30°, 45°, 60°, 90°)' : 'Đã TẮT Hút góc');
  }
  document.getElementById('top-btn-hut-goc').addEventListener('click', toggleSnapAngle);
  document.getElementById('bx-btn-snap-ang').addEventListener('click', toggleSnapAngle);

  const vbarPalmBtn = document.getElementById('vbar-palm-btn');
  if (vbarPalmBtn) {
    vbarPalmBtn.classList.toggle('active', state.palmRejection);
    vbarPalmBtn.addEventListener('click', () => {
      state.palmRejection = !state.palmRejection;
      vbarPalmBtn.classList.toggle('active', state.palmRejection);
      notify(
        state.palmRejection
          ? '✋ Đã BẬT Chống chạm tay (chỉ nhận bút cảm ứng, ngón tay dùng để cuộn trang)'
          : '👆 Đã TẮT Chống chạm tay (vẽ bằng cả ngón tay và bút)'
      );
    });
  }

  const fileInput = document.getElementById('pdf-file-input');
  document.getElementById('rb-open').addEventListener('click', () => fileInput.click());
  document.getElementById('btn-add-tab').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const buf = await f.arrayBuffer();
    await loadPdfBytes(new Uint8Array(buf), f.name);
  });

  async function loadSampleExam() {
    try {
      const resp = await fetch('./sample.pdf', { cache: 'no-cache' });
      if (!resp.ok) throw new Error('Không tìm thấy sample.pdf');
      const buf = await resp.arrayBuffer();
      await loadPdfBytes(new Uint8Array(buf), 'Lop_Ly_Thay_Ngoc.pdf');
      await fitWidth();
    } catch (_) {
      notify('⚠️ Không tải được trang mẫu, hãy bấm "Mở PDF" để chọn tệp.');
    }
  }
  document.getElementById('rb-sample').addEventListener('click', loadSampleExam);
  document.getElementById('btn-sample-tab').addEventListener('click', loadSampleExam);
  setTimeout(() => {
    if (!state.pdfDoc) loadSampleExam();
  }, 120);

  function capturePdfFocalAnchor(clientX, clientY) {
    if (!pdfScroll || !state.pdfDoc || !state.totalPages) return null;
    const sr = pdfScroll.getBoundingClientRect();
    if (sr.width <= 0 || sr.height <= 0) return null;
    const cx = Number.isFinite(clientX) ? clientX : (sr.left + sr.width * 0.5);
    const cy = Number.isFinite(clientY) ? clientY : (sr.top + sr.height * 0.5);
    const vx = cx - sr.left;
    const vy = cy - sr.top;

    let bestPno = null;
    let bestDist = Infinity;
    let bestRect = null;
    for (let pno = 1; pno <= state.totalPages; pno++) {
      const surf = surfaces[pno];
      if (!surf || !surf.wrap) continue;
      const pr = surf.wrap.getBoundingClientRect();
      if (pr.width <= 0 || pr.height <= 0) continue;
      const dy = cy < pr.top ? (pr.top - cy) : (cy > pr.bottom ? (cy - pr.bottom) : 0);
      const dx = cx < pr.left ? (pr.left - cx) : (cx > pr.right ? (cx - pr.right) : 0);
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        bestPno = pno;
        bestRect = pr;
        if (dist === 0) break;
      }
    }
    if (!bestPno || !bestRect) return null;
    return {
      pno: bestPno,
      fx: (cx - bestRect.left) / Math.max(1, bestRect.width),
      fy: (cy - bestRect.top) / Math.max(1, bestRect.height),
      vx,
      vy
    };
  }

  function changeZoom(newZ, focal = null) {
    const oldZ = state.zoom;
    const maxZ = state.liveSlideMode ? 8.5 : 4.5;
    state.zoom = Math.max(0.25, Math.min(maxZ, +newZ.toFixed(3)));
    const ratio = state.zoom / Math.max(0.1, oldZ);
    if (Math.abs(ratio - 1.0) < 0.001) return;

    // Xác định điểm neo chính xác theo từng trang TRƯỚC khi đổi kích thước trang (chống nhảy về trang 1!)
    let pageAnchor = null;
    if (focal && Number.isFinite(focal.pno) && Number.isFinite(focal.fx) && Number.isFinite(focal.fy) && Number.isFinite(focal.vx) && Number.isFinite(focal.vy)) {
      pageAnchor = focal;
    } else if (focal && (Number.isFinite(focal.clientX) || Number.isFinite(focal.x))) {
      const cx = Number.isFinite(focal.clientX) ? focal.clientX : focal.x;
      const cy = Number.isFinite(focal.clientY) ? focal.clientY : focal.y;
      pageAnchor = capturePdfFocalAnchor(cx, cy);
    } else if (!focal) {
      pageAnchor = capturePdfFocalAnchor(undefined, undefined);
    }

    const seenAnnotArrs = new Set();
    Object.keys(state.annots).forEach((k) => {
      if (k === 'board') return;
      const arr = state.annots[k];
      if (!Array.isArray(arr) || seenAnnotArrs.has(arr)) return;
      seenAnnotArrs.add(arr);
      arr.forEach((obj) => {
        if (obj.points) obj.points.forEach((p) => { p.x *= ratio; p.y *= ratio; });
        if (obj.curveControls) obj.curveControls.forEach((c) => { c.x *= ratio; c.y *= ratio; });
        if (obj.bezierCtrlPts) obj.bezierCtrlPts.forEach((c) => { c.x *= ratio; c.y *= ratio; });
        if (obj.x1 !== undefined) { obj.x1 *= ratio; obj.y1 *= ratio; obj.x2 *= ratio; obj.y2 *= ratio; }
        if (obj.x !== undefined) { obj.x *= ratio; obj.y *= ratio; }
        if (obj.w !== undefined) { obj.w *= ratio; obj.h *= ratio; }
      });
    });

    // Cập nhật kích thước khung trang PDF tại chỗ (In-place) không xóa DOM, không nháy trắng màn hình!
    let hasAllPages = Boolean(state.pdfDoc && state.totalPages > 0);
    if (hasAllPages) {
      for (let pno = 1; pno <= state.totalPages; pno++) {
        if (!surfaces[pno] || !surfaces[pno].wrap) { hasAllPages = false; break; }
      }
    }
    if (hasAllPages) {
      const prevRatio = pdfScroll.scrollHeight > 0 ? pdfScroll.scrollTop / pdfScroll.scrollHeight : 0;
      for (let pno = 1; pno <= state.totalPages; pno++) {
        const surf = surfaces[pno];
        if (!surf || !surf.wrap) continue;
        surf.cssWidth = Math.round(surf.cssWidth * ratio);
        surf.cssHeight = Math.round(surf.cssHeight * ratio);
        surf.wrap.style.width = surf.cssWidth + 'px';
        surf.wrap.style.height = surf.cssHeight + 'px';

        if (surf.mounted) {
          const dpr = surf.dpr;
          [surf.inkCanvas, surf.activeCanvas].forEach((c) => {
            if (c) {
              c.width = Math.round(surf.cssWidth * dpr);
              c.height = Math.round(surf.cssHeight * dpr);
            }
          });
          if (surf.baseCanvas) {
            surf.baseCanvas.style.width = surf.cssWidth + 'px';
            surf.baseCanvas.style.height = surf.cssHeight + 'px';
          }
          redrawSurface(pno);
          // Đánh dấu cần render lại ở độ phân giải mới; giao hoàn toàn cho syncVisiblePdfPages() -> mountPdfPageCanvases()
          // để tránh chạy 2 page.render() song song gây lật ngược / đè ảnh trang PDF trên iPadOS!
          if (surf.renderTask) {
            try { surf.renderTask.cancel(); } catch (_) {}
            surf.renderTask = null;
          }
          surf.renderSeq = (surf.renderSeq || 0) + 1;
          surf.renderedZoom = null;
        }
      }

      if (pageAnchor && surfaces[pageAnchor.pno] && surfaces[pageAnchor.pno].wrap) {
        const srAfter = pdfScroll.getBoundingClientRect();
        const prAfter = surfaces[pageAnchor.pno].wrap.getBoundingClientRect();
        const pageDocLeft = pdfScroll.scrollLeft + (prAfter.left - srAfter.left);
        const pageDocTop = pdfScroll.scrollTop + (prAfter.top - srAfter.top);
        const nextLeft = Math.max(0, pageDocLeft + pageAnchor.fx * prAfter.width - pageAnchor.vx);
        const nextTop = Math.max(0, pageDocTop + pageAnchor.fy * prAfter.height - pageAnchor.vy);
        if (Number.isFinite(nextLeft)) pdfScroll.scrollLeft = nextLeft;
        if (Number.isFinite(nextTop)) pdfScroll.scrollTop = nextTop;
      } else if (focal && Number.isFinite(focal.docX) && Number.isFinite(focal.docY) && Number.isFinite(focal.vx1) && Number.isFinite(focal.vy1)) {
        pdfScroll.scrollLeft = Math.max(0, focal.docX * ratio - focal.vx1);
        pdfScroll.scrollTop = Math.max(0, focal.docY * ratio - focal.vy1);
      } else if (prevRatio > 0) {
        pdfScroll.scrollTop = prevRatio * pdfScroll.scrollHeight;
      }
      if (state.liveSlideMode) {
        applyLiveSlideVisibility();
      } else {
        syncVisiblePdfPages();
      }
    } else {
      buildPagePlaceholders();
    }
  }
  document.getElementById('rb-zoom-in').addEventListener('click', () => changeZoom(state.zoom + 0.2));
  document.getElementById('sb-zoom-in').addEventListener('click', () => changeZoom(state.zoom + 0.2));
  document.getElementById('rb-zoom-out').addEventListener('click', () => changeZoom(state.zoom - 0.2));
  document.getElementById('sb-zoom-out').addEventListener('click', () => changeZoom(state.zoom - 0.2));

  async function fitWidth() {
    if (!state.pdfDoc) return;
    const pno = state.currentPage || 1;
    const slot = state.pageSlots[pno - 1] || { kind: 'pdf', pdfPageNo: 1 };
    let baseW = 595.28;
    if (slot.kind === 'blank') {
      baseW = (state.pageRotations[pno] || 0) % 180 !== 0 ? slot.heightPt : slot.widthPt;
    } else {
      const p1 = await state.pdfDoc.getPage(slot.pdfPageNo);
      const rot = (p1.rotate + (state.pageRotations[pno] || 0)) % 360;
      baseW = p1.getViewport({ scale: 1.0, rotation: rot }).width;
    }
    const maxFitZ = state.liveSlideMode ? 8.5 : 4.5;
    const targetZ = Math.max(0.5, Math.min(maxFitZ, (pdfScroll.clientWidth - 12) / baseW));
    changeZoom(targetZ);
    pdfScroll.scrollLeft = 0;
    notify('↔️ Đã tự căn full bề rộng trang PDF');
  }
  async function fitPage() {
    if (!state.pdfDoc) return;
    const pno = state.currentPage || 1;
    const slot = state.pageSlots[pno - 1] || { kind: 'pdf', pdfPageNo: 1 };
    let baseH = 841.89;
    if (slot.kind === 'blank') {
      baseH = (state.pageRotations[pno] || 0) % 180 !== 0 ? slot.widthPt : slot.heightPt;
    } else {
      const p1 = await state.pdfDoc.getPage(slot.pdfPageNo);
      const rot = (p1.rotate + (state.pageRotations[pno] || 0)) % 360;
      baseH = p1.getViewport({ scale: 1.0, rotation: rot }).height;
    }
    changeZoom((pdfScroll.clientHeight - 16) / baseH);
  }

  // Gõ 2 lần (Double-tap bằng ngón tay trên trang PDF / nền PDF, hoặc nhấp đúp lên nền PDF) -> Tự căn full bề rộng!
  let lastPdfTapTime = 0, lastPdfTapX = 0, lastPdfTapY = 0;
  let pdfTapDownTime = 0, pdfTapDownX = 0, pdfTapDownY = 0, pdfTapValid = false;

  pdfScroll.addEventListener('pointerdown', (e) => {
    if (isMultiTouch) { pdfTapValid = false; return; }
    const isBgTap = (e.target === pdfScroll || e.target === pdfHolder);
    const isFingerTap = (e.pointerType === 'touch');
    const isPanOrSelectTap = (state.tool === 'tay' || state.tool === 'chon');
    if (isFingerTap || isBgTap || isPanOrSelectTap) {
      pdfTapDownTime = performance.now();
      pdfTapDownX = e.clientX;
      pdfTapDownY = e.clientY;
      pdfTapValid = true;
    } else {
      pdfTapValid = false;
    }
  }, { passive: true });

  pdfScroll.addEventListener('pointerup', (e) => {
    if (!pdfTapValid || isMultiTouch) return;
    pdfTapValid = false;
    const now = performance.now();
    const dtDown = now - pdfTapDownTime;
    const moveDist = Math.hypot(e.clientX - pdfTapDownX, e.clientY - pdfTapDownY);
    if (dtDown < 260 && moveDist < 20) {
      if (now - lastPdfTapTime < 350 && Math.hypot(e.clientX - lastPdfTapX, e.clientY - lastPdfTapY) < 42) {
        lastPdfTapTime = 0;
        fitWidth();
      } else {
        lastPdfTapTime = now;
        lastPdfTapX = e.clientX;
        lastPdfTapY = e.clientY;
      }
    }
  }, { passive: true });
  function triggerBlobDownload(blob, outName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function deliverPdfOutput(outBlob, outName) {
    const canNativeShare = (() => {
      try {
        if (!navigator.share || !navigator.canShare || typeof File === 'undefined') return false;
        const f = new File([outBlob], outName, { type: 'application/pdf' });
        return navigator.canShare({ files: [f] });
      } catch (_) {
        return false;
      }
    })();

    if (!canNativeShare) {
      triggerBlobDownload(outBlob, outName);
      notify(`✅ Đã lưu ${outName}`);
      return;
    }

    // Show clean quick sheet so user can either Share (Zalo/Messages/Save to Files) or Download directly
    let modal = document.getElementById('ModalSharePdf');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'ModalSharePdf';
    modal.style.cssText = 'position:fixed;inset:0;z-index:2200;background:rgba(15,23,42,0.72);display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#fff;color:#0f172a;border-radius:14px;max-width:360px;width:100%;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,0.35);font-family:sans-serif">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <strong style="font-size:15px">📄 Xuất PDF thành công</strong>
          <button type="button" id="share-pdf-close" style="border:none;background:#e2e8f0;border-radius:8px;padding:4px 9px;cursor:pointer;font-weight:700">✕</button>
        </div>
        <div style="font-size:13px;color:#475569;margin-bottom:12px;word-break:break-all">${outName}</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button type="button" id="share-pdf-native" style="background:#0284c7;color:#fff;border:none;border-radius:10px;padding:11px 14px;font-weight:700;font-size:14px;cursor:pointer">📤 Chia sẻ (Zalo, Tin nhắn, Lưu Tệp...)</button>
          <button type="button" id="share-pdf-dl" style="background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;border-radius:10px;padding:10px 14px;font-weight:700;font-size:13.5px;cursor:pointer">⬇ Tải trực tiếp về máy</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#share-pdf-close').onclick = () => modal.remove();
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    modal.querySelector('#share-pdf-dl').onclick = () => {
      triggerBlobDownload(outBlob, outName);
      notify(`✅ Đã tải ${outName}`);
      modal.remove();
    };
    modal.querySelector('#share-pdf-native').onclick = async () => {
      try {
        const pdfFile = new File([outBlob], outName, { type: 'application/pdf' });
        await navigator.share({ files: [pdfFile], title: outName });
        modal.remove();
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          triggerBlobDownload(outBlob, outName);
          notify(`✅ Đã tải ${outName}`);
        }
        modal.remove();
      }
    };
  }

  let isSavingPdf = false;
  async function saveAnnotatedPdf() {
    if (isSavingPdf) return;
    if (!state.pdfBytes) {
      notify('Chưa mở file PDF nào để lưu.');
      return;
    }
    if (!window.PDFLib || !window.PDFLib.PDFDocument) {
      notify('Không tìm thấy thư viện xuất PDF (pdf-lib).');
      return;
    }
    isSavingPdf = true;
    const saveBtn = document.getElementById('top-btn-save-pdf');
    if (saveBtn) saveBtn.disabled = true;
    notify('Đang xuất PDF kèm mực viết...');
    try {
      const pdfDoc = await window.PDFLib.PDFDocument.load(state.pdfBytes);
      const pdfPages = pdfDoc.getPages();
      const total = Math.min(state.totalPages || pdfPages.length, pdfPages.length);
      const scale = 2;
      for (let pno = 1; pno <= total; pno++) {
        const objs = (state.annots && state.annots[pno] || []).filter((o) => o && !o.hidden);
        if (!objs.length) continue;
        const pdfPage = pdfPages[pno - 1];
        const { width: pw, height: ph } = pdfPage.getSize();
        const surf = surfaces && surfaces[pno];
        const cssW = (surf && surf.cssWidth) ? surf.cssWidth : pw * (state.zoom || 1.25);
        const cssH = (surf && surf.cssHeight) ? surf.cssHeight : ph * (state.zoom || 1.25);
        const offCanvas = document.createElement('canvas');
        offCanvas.width = Math.max(1, Math.round(cssW * scale));
        offCanvas.height = Math.max(1, Math.round(cssH * scale));
        const ctx = offCanvas.getContext('2d');
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        const prevExportBg = window._nkExportSurfaceBg;
        window._nkExportSurfaceBg = '#FFFFFF';
        try {
          for (const obj of objs) {
            NKInkEngine.drawObject(ctx, obj, false, !!state.showLabels);
          }
        } finally {
          window._nkExportSurfaceBg = prevExportBg;
        }
        const pngBlob = await new Promise((resolve) => offCanvas.toBlob(resolve, 'image/png'));
        if (!pngBlob) continue;
        const pngBytes = await pngBlob.arrayBuffer();
        const pngImg = await pdfDoc.embedPng(pngBytes);
        pdfPage.drawImage(pngImg, { x: 0, y: 0, width: pw, height: ph });
      }
      const outBytes = await pdfDoc.save();
      const outBlob = new Blob([outBytes], { type: 'application/pdf' });
      const baseName = (state.pdfFileName || 'NKPDF_document.pdf').replace(/\.pdf$/i, '');
      const outName = `${baseName}_NKPDF.pdf`;
      deliverPdfOutput(outBlob, outName);
    } catch (err) {
      console.error('saveAnnotatedPdf error:', err);
      notify('Lỗi khi lưu PDF: ' + (err && err.message ? err.message : err));
    } finally {
      isSavingPdf = false;
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  async function saveBoardPdf() {
    if (isSavingPdf) return;
    if (!window.PDFLib || !window.PDFLib.PDFDocument) {
      notify('Không tìm thấy thư viện xuất PDF (pdf-lib).');
      return;
    }
    const list = (state.annots && state.annots.board || []).filter((o) => o && !o.hidden);
    if (!list.length) {
      notify('Bảng xanh chưa có nội dung để xuất PDF.');
      return;
    }
    isSavingPdf = true;
    const bxSaveBtn = document.getElementById('bx-btn-save-pdf');
    if (bxSaveBtn) bxSaveBtn.disabled = true;
    notify('Đang xuất PDF Bảng xanh...');
    try {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const obj of list) {
        const b = NKInkEngine.getObjectBBox(obj);
        if (b.x0 < minX) minX = b.x0;
        if (b.y0 < minY) minY = b.y0;
        if (b.x1 > maxX) maxX = b.x1;
        if (b.y1 > maxY) maxY = b.y1;
      }
      const pad = 40;
      minX -= pad; minY -= pad; maxX += pad; maxY += pad;
      const w = Math.max(400, Math.ceil(maxX - minX));
      const h = Math.max(300, Math.ceil(maxY - minY));
      const scale = 2;
      const offCanvas = document.createElement('canvas');
      offCanvas.width = Math.round(w * scale);
      offCanvas.height = Math.round(h * scale);
      const ctx = offCanvas.getContext('2d');
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      const bgHex = state.boardTheme === 'white' ? '#ffffff' : (state.boardTheme === 'black' ? '#0f172a' : '#0b3d2e');
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, w, h);

      if (state.showBoardGrid) {
        ctx.strokeStyle = state.boardTheme === 'white' ? 'rgba(148,163,184,0.28)' : 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        const step = 32;
        for (let gx = (-(minX % step) + step) % step; gx < w; gx += step) {
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
        }
        for (let gy = (-(minY % step) + step) % step; gy < h; gy += step) {
          ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
        }
      }

      ctx.translate(-minX, -minY);
      const prevBoardExportBg = window._nkExportSurfaceBg;
      window._nkExportSurfaceBg = bgHex;
      try {
        for (const obj of list) {
          NKInkEngine.drawObject(ctx, obj, false, !!state.showLabels);
        }
      } finally {
        window._nkExportSurfaceBg = prevBoardExportBg;
      }

      const pngBlob = await new Promise((resolve) => offCanvas.toBlob(resolve, 'image/png'));
      const pngBytes = await pngBlob.arrayBuffer();
      const pdfDoc = await window.PDFLib.PDFDocument.create();
      const page = pdfDoc.addPage([w, h]);
      const pngImg = await pdfDoc.embedPng(pngBytes);
      page.drawImage(pngImg, { x: 0, y: 0, width: w, height: h });

      const outBytes = await pdfDoc.save();
      const outBlob = new Blob([outBytes], { type: 'application/pdf' });
      const stamp = new Date().toISOString().slice(0, 10);
      deliverPdfOutput(outBlob, `BangXanh_NKPDF_${stamp}.pdf`);
    } catch (err) {
      console.error('saveBoardPdf error:', err);
      notify('Lỗi khi xuất PDF Bảng xanh: ' + (err && err.message ? err.message : err));
    } finally {
      isSavingPdf = false;
      if (bxSaveBtn) bxSaveBtn.disabled = false;
    }
  }

  const bxSavePdfBtn = document.getElementById('bx-btn-save-pdf');
  if (bxSavePdfBtn) bxSavePdfBtn.addEventListener('click', saveBoardPdf);

  document.getElementById('rb-fit-width').addEventListener('click', fitWidth);
  const topFitWidthBtn = document.getElementById('top-btn-fit-width');
  if (topFitWidthBtn) topFitWidthBtn.addEventListener('click', fitWidth);
  const topOpenPdfBtn = document.getElementById('top-btn-open-pdf');
  if (topOpenPdfBtn) topOpenPdfBtn.addEventListener('click', () => fileInput.click());
  const topSavePdfBtn = document.getElementById('top-btn-save-pdf');
  if (topSavePdfBtn) topSavePdfBtn.addEventListener('click', saveAnnotatedPdf);
  window.addEventListener('keydown', (e) => {
    if (activeWorkspace === 'rubik') return;
    const ae = document.activeElement;
    const tag = ae && ae.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ae && ae.isContentEditable)) return;

    const k = (e.key || '').toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    if (!mod && ae && physCtrlPanelEl && physCtrlPanelEl.contains(ae) && e.key !== 'Escape') return;

    if (mod && !e.altKey) {
      if (k === 's' && !e.shiftKey) {
        e.preventDefault();
        saveAnnotatedPdf();
        return;
      }
      if (k === 'z') {
        e.preventDefault();
        if (e.shiftKey) performRedo();
        else performUndo();
        return;
      }
      if (k === 'y' && !e.shiftKey) {
        e.preventDefault();
        performRedo();
        return;
      }
      if (k === 'd' && !e.shiftKey) {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (k === 'c' && !e.shiftKey && state.selectedIndices.length > 0) {
        e.preventDefault();
        copySelectedObjects();
        return;
      }
      if (k === 'v' && !e.shiftKey && selObjClipboard.length > 0) {
        e.preventDefault();
        pasteSelectedObjects();
        return;
      }
      if (k === 'a' && !e.shiftKey) {
        e.preventDefault();
        const sid = activeSid();
        const list = state.annots[sid] || [];
        state.selectedIndices = list.map((o, i) => (o && !o.hidden ? i : -1)).filter((i) => i >= 0);
        setTool('chon');
        redrawSurface(sid);
        return;
      }
      if (k === 'g') {
        e.preventDefault();
        const sid = activeSid();
        if (e.shiftKey) ungroupSelectedObjects(sid);
        else groupSelectedObjects(sid);
        return;
      }
      if (k === '=' || k === '+') {
        e.preventDefault();
        changeZoom((state.zoom || 1) + 0.15);
        return;
      }
      if (k === '-') {
        e.preventDefault();
        changeZoom((state.zoom || 1) - 0.15);
        return;
      }
      if (k === '0') {
        e.preventDefault();
        fitWidth();
        return;
      }
      return;
    }

    if (e.altKey) return;

    if (e.key === ' ') {
      if (!spacePanActive) {
        spacePanActive = true;
      }
      e.preventDefault();
      return;
    }
    if (e.key === 'F9') {
      e.preventDefault();
      toggleVerticalBar();
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selectedIndices.length > 0) {
        e.preventDefault();
        deleteSelected();
      }
      return;
    }
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach((m) => m.classList.add('hidden'));
      if (geomConstructState) {
        geomConstructState = null;
        setGeomGuide('Sẵn sàng.');
      }
      if (state.selectedIndices.length > 0) {
        state.selectedIndices = [];
        redrawSurface(activeSid());
      }
      return;
    }
    if (state.selectedIndices.length > 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const sid = activeSid();
      const list = state.annots[sid] || [];
      const baseStep = e.shiftKey ? 0.5 : 3;
      const step = sid === 'board' ? (baseStep / Math.max(0.5, state.boardCam.zoom)) : baseStep;
      const dx = e.key === 'ArrowLeft' ? -step : (e.key === 'ArrowRight' ? step : 0);
      const dy = e.key === 'ArrowUp' ? -step : (e.key === 'ArrowDown' ? step : 0);
      pushUndo(sid);
      const movedItems = [];
      for (const idx of state.selectedIndices) {
        const item = list[idx];
        if (!item || item.hidden) continue;
        if (item.type === 'diem' && (item.sumTipRef || item.oppTipRef || item.symPointRef || item.symLineRef || item.intersectRef || item.footPerpRef || item.midSegRef || (Array.isArray(item.midRef) && item.midRef.length === 2))) {
          continue;
        }
        NKInkEngine.translateObject(item, dx, dy);
        movedItems.push(item);
      }
      syncMovedGliderPoints(movedItems, list);
      if (typeof syncLinkedEndpoints === 'function') syncLinkedEndpoints(list);
      redrawSurface(sid);
      return;
    }
    if (k === 'l' && e.shiftKey && state.isLivePdf && state.mode === 'pdf') {
      e.preventDefault();
      state.liveSlideMode = !state.liveSlideMode;
      applyLiveSlideVisibility();
      if (state.liveSlideMode) fitLiveSlide().catch(() => {});
      updateLiveSlideHud();
      return;
    }
    const kc = e.keyCode || 0;
    const isLiveNextKey = (
      e.key === 'PageDown' || kc === 34 ||
      (state.selectedIndices.length === 0 && state.mode === 'pdf' && (
        e.key === 'ArrowRight' || kc === 39 ||
        (state.liveSlideMode && !e.ctrlKey && !e.metaKey && !e.altKey && (
          e.key === 'ArrowDown' || kc === 40 ||
          e.key === 'Enter' || e.code === 'NumpadEnter' || kc === 13 ||
          e.key === ' ' || e.code === 'Space' || kc === 32 ||
          e.key === 'MediaTrackNext' || kc === 176 ||
          e.key === 'AudioVolumeDown' || e.key === 'VolumeDown' || kc === 174 ||
          e.key === 'MediaPlayPause' || kc === 179 ||
          e.key === 'BrowserForward'
        ))
      ))
    );
    if (isLiveNextKey) {
      e.preventDefault();
      if (state.liveSlideMode) {
        triggerLiveRemoteStep(1, `KEY ${e.key || kc}`, { allowInvert: false, cooldown: 120 });
      } else {
        jumpToPage(state.currentPage + 1);
      }
      return;
    }
    const isLivePrevKey = (
      e.key === 'PageUp' || kc === 33 ||
      (state.selectedIndices.length === 0 && state.mode === 'pdf' && (
        e.key === 'ArrowLeft' || kc === 37 ||
        (state.liveSlideMode && !e.ctrlKey && !e.metaKey && !e.altKey && (
          e.key === 'ArrowUp' || kc === 38 ||
          e.key === 'Backspace' || kc === 8 ||
          e.key === 'MediaTrackPrevious' || kc === 177 ||
          e.key === 'AudioVolumeUp' || e.key === 'VolumeUp' || kc === 175 ||
          e.key === 'BrowserBack'
        ))
      ))
    );
    if (isLivePrevKey) {
      e.preventDefault();
      if (state.liveSlideMode) {
        triggerLiveRemoteStep(-1, `KEY ${e.key || kc}`, { allowInvert: false, cooldown: 120 });
      } else {
        jumpToPage(state.currentPage - 1);
      }
      return;
    }
    if (state.liveRemoteDebug && state.mode === 'pdf') {
      logLiveRemoteEvent('KEY', `${e.key || '?'} (${e.code || e.keyCode || ''})`, 'chưa gán');
    }

    if (k === 'g' && e.shiftKey) {
      e.preventDefault();
      setTool('chinh_hinh_dong');
      return;
    }

    const toolKeys = {
      p: 'but', '1': 'but',
      q: 'chon', v: 'chon', s: 'chon', '2': 'chon',
      e: 'chinh_sua',
      x: 'tay_net', '3': 'tay_net',
      l: 'duong',
      a: 'mui_ten',
      r: 'hcn',
      c: 'elip',
      g: 'tam_giac',
      f: 'to_trong_suot',
      t: 'them_chu',
      w: 'tay', h: 'tay'
    };
    if ((k === 'a' || e.code === 'KeyA') && !e.shiftKey) {
      if (e.repeat) return;
      e.preventDefault();
      const nowA = performance.now();
      if (window._nkLastAKeyTs && (nowA - window._nkLastAKeyTs < 750)) {
        window._nkLastAKeyTs = 0;
        setTool('mui_ten_2dau');
        notify('⇄ Đã chọn Mũi tên 2 đầu (A A)');
      } else {
        window._nkLastAKeyTs = nowA;
        setTool('mui_ten');
        notify('↗ Mũi tên 1 đầu (Gõ thêm A lần nữa để chọn 2 đầu)');
      }
      return;
    }
    if (!e.shiftKey && toolKeys[k]) {
      e.preventDefault();
      setTool(toolKeys[k]);
      return;
    }
    if (k === 'b' && !e.shiftKey) {
      e.preventDefault();
      openBangXanh(bxWindow.classList.contains('hidden'));
      return;
    }
    if (k === 'k' && !e.shiftKey) {
      e.preventDefault();
      document.getElementById('ModalKhoHinh')?.classList.toggle('hidden');
      return;
    }
    if (k === 'u' && !e.shiftKey) {
      e.preventDefault();
      toggleRuler();
      return;
    }
    if (k === 'd' && !e.shiftKey) {
      e.preventDefault();
      document.getElementById('bx-btn-dashed')?.click();
      return;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (activeWorkspace === 'rubik') return;
    if (e.key === ' ') spacePanActive = false;
  });
  document.getElementById('rb-fit-page').addEventListener('click', fitPage);
  document.getElementById('rb-fullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  });

  document.getElementById('sb-zoom-select').addEventListener('change', (e) => {
    if (e.target.value === 'fit_width') fitWidth();
    else changeZoom(parseFloat(e.target.value));
  });

  document.getElementById('sb-first-page').addEventListener('click', () => jumpToPage(1));
  document.getElementById('sb-prev-page').addEventListener('click', () => jumpToPage(state.currentPage - 1));
  document.getElementById('sb-next-page').addEventListener('click', () => jumpToPage(state.currentPage + 1));
  document.getElementById('sb-last-page').addEventListener('click', () => jumpToPage(state.totalPages));
  document.getElementById('sb-page-input').addEventListener('change', (e) => {
    jumpToPage(parseInt(e.target.value, 10) || 1);
  });

  function setReadingMode(m) {
    state.pdfTheme = m;
    document.getElementById('sb-reading-mode').value = m;
    const topSel = document.getElementById('top-reading-select');
    if (topSel) topSel.value = m;
    pdfScroll.className = m === 'white' ? '' : `env-${m}`;
    document.querySelectorAll('.pdf-page-wrapper').forEach((w) => {
      w.className = `pdf-page-wrapper theme-${m} ${state.showGrid ? 'show-css-grid' : ''}`;
    });
    const modeNames = {
      white: '☀️ Nền trắng chuẩn',
      cream: '📜 Giấy kem dịu mắt',
      blue: '📘 Xanh dịu mắt',
      board: '🟩 Nền Bảng xanh',
      night: '🌙 Ban đêm chống mỏi mắt'
    };
    notify(`👁 Chế độ đọc PDF: ${modeNames[m] || m}`);
  }
  document.getElementById('sb-reading-mode').addEventListener('change', (e) => setReadingMode(e.target.value));
  const topReadSel = document.getElementById('top-reading-select');
  if (topReadSel) topReadSel.addEventListener('change', (e) => setReadingMode(e.target.value));
  document.getElementById('rb-reading-mode').addEventListener('click', () => {
    const modes = ['white', 'cream', 'blue', 'board', 'night'];
    const next = modes[(modes.indexOf(state.pdfTheme) + 1) % modes.length];
    setReadingMode(next);
  });

  function togglePdfGrid() {
    state.showGrid = !state.showGrid;
    const rbGrid = document.getElementById('rb-grid');
    if (rbGrid) rbGrid.classList.toggle('active', state.showGrid);
    const topGrid = document.getElementById('top-btn-grid');
    if (topGrid) topGrid.classList.toggle('active', state.showGrid);
    const msGrid = document.getElementById('ms-dock-grid');
    if (msGrid) {
      msGrid.classList.toggle('active', state.showGrid);
      msGrid.textContent = state.showGrid ? '⊞ Ẩn lưới' : '⊞ Hiện lưới';
    }
    document.querySelectorAll('.pdf-page-wrapper').forEach((w) => {
      w.classList.toggle('show-css-grid', state.showGrid);
    });
    notify(state.showGrid ? 'Đã BẬT lưới ô ly PDF (CSS 0 MB RAM)' : 'Đã TẮT lưới ô ly PDF');
  }

  document.getElementById('rb-grid').addEventListener('click', togglePdfGrid);
  const topGridBtn = document.getElementById('top-btn-grid');
  if (topGridBtn) topGridBtn.addEventListener('click', togglePdfGrid);

  // Tùy chỉnh kích cỡ ô lưới (12px / 16px / 20px / 25px) cho cả PDF và Bảng xanh
  const gridSizeSelect = document.getElementById('rb-grid-size');
  function applyGridStep(px) {
    const step = Math.max(10, Math.min(36, parseInt(px, 10) || 16));
    state.gridStep = step;
    document.documentElement.style.setProperty('--pdf-grid-step', step + 'px');
    try { localStorage.setItem('nkpdf_grid_step', String(step)); } catch (_) {}
    if (gridSizeSelect) gridSizeSelect.value = String(step);
    if (surfaces.board) {
      drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
    }
  }
  const savedGridStep = (() => { try { return localStorage.getItem('nkpdf_grid_step'); } catch (_) { return null; } })();
  applyGridStep(savedGridStep || 16);
  if (gridSizeSelect) {
    gridSizeSelect.addEventListener('change', (e) => {
      applyGridStep(e.target.value);
      notify(`▦ Đã đổi kích cỡ ô lưới sang ${state.gridStep}px`);
    });
  }

  document.getElementById('rb-undo').addEventListener('click', performUndo);
  document.getElementById('rb-redo').addEventListener('click', performRedo);
  document.getElementById('rb-delete-obj').addEventListener('click', deleteSelected);
  const rbDupBtn = document.getElementById('rb-duplicate-obj');
  if (rbDupBtn) rbDupBtn.addEventListener('click', duplicateSelected);
  const vbarDupBtn = document.getElementById('vbar-duplicate-obj');
  if (vbarDupBtn) vbarDupBtn.addEventListener('click', duplicateSelected);
  const bxDupBtn = document.getElementById('bx-btn-duplicate');
  if (bxDupBtn) bxDupBtn.addEventListener('click', duplicateSelected);
  document.getElementById('rb-net-dut').addEventListener('click', () => {
    state.dashed = !state.dashed;
    syncDashedButtons();
  });

  document.getElementById('rb-rotate-page').addEventListener('click', () => {
    const p = state.currentPage;
    state.pageRotations[p] = ((state.pageRotations[p] || 0) + 90) % 360;
    buildPagePlaceholders();
  });

  document.getElementById('rb-clear-all-ink').addEventListener('click', () => {
    const sid = activeSid();
    ensureStacks(sid);
    if (!state.annots[sid].length) return;
    pushUndo(sid);
    state.annots[sid] = [];
    redrawSurface(sid);
    notify('Đã xóa sạch nét vẽ trên trang hiện tại (Ctrl+Z / Chạm 2 ngón để hoàn tác).');
  });

  const imgInput = document.getElementById('img-file-input');
  document.getElementById('rb-insert-img').addEventListener('click', () => imgInput.click());
  imgInput.addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const sid = activeSid(), surf = surfaces[sid];
      if (!surf) return;
      ensureStacks(sid);
      pushUndo(sid);
      state.annots[sid].push({
        type: 'anh',
        x: surf.cssWidth * 0.25,
        y: surf.cssHeight * 0.25,
        w: 240,
        h: 180,
        dataUrl: reader.result
      });
      state.selectedIndices = [state.annots[sid].length - 1];
      setTool('chon');
      setTimeout(() => redrawSurface(sid), 80);
      notify('🖼️ Đã chèn ảnh và tự động chọn để kéo thả, co dãn.');
    };
    reader.readAsDataURL(f);
  });

  // ============================================================================
  // HỘP NHẬP CHỮ NỔI TRỰC TIẾP TRÊN TRANG (#HopNhapChuNoi) & CÔNG THỨC KATEX VECTOR
  // ============================================================================
  const inlineTextBox = document.getElementById('HopNhapChuNoi');
  const iteTextarea = document.getElementById('ite-textarea');
  const iteFontLbl = document.getElementById('ite-font-lbl');
  const iteTitle = document.getElementById('ite-title');
  let iteState = { sid: 1, worldX: 100, worldY: 100, type: 'chu', editIdx: null, fontSize: 20 };
  const iteLiveKatex = document.getElementById('ite-live-katex');
  const itePhrasesBox = document.getElementById('ite-phrases-box');
  const itePhrasesToggle = document.getElementById('ite-phrases-toggle');
  const iteModeLatexBtn = document.getElementById('ite-mode-latex-btn');
  const iteFormulaTemplatesBtn = document.getElementById('ite-formula-templates-btn');

  function syncIteAppearance() {
    const { sid, type, fontSize } = iteState;
    const surf = surfaces[sid];
    const zoom = sid === 'board' ? (state.boardCam?.zoom || 1) : (surf?.scale || 1);
    const screenFs = Math.max(14, Math.min(64, Math.round(fontSize * Math.max(0.75, Math.min(1.6, zoom)))));
    const col = type === 'ghi_chu' ? '#1E293B' : (activeColor() || '#0066e0');
    const isDarkBoard = sid === 'board' && state.boardBg !== 'white';
    inlineTextBox.classList.toggle('is-dark-surface', isDarkBoard);
    inlineTextBox.classList.toggle('is-note', type === 'ghi_chu');
    if (iteModeLatexBtn) iteModeLatexBtn.classList.toggle('active', type === 'cong_thuc');
    if (iteTitle) {
      iteTitle.textContent = type === 'ghi_chu'
        ? '📌 Ghi chú'
        : (type === 'cong_thuc'
          ? 'Σ LaTeX (Space: render, Enter: chèn)'
          : 'T Nhập trực tiếp (gõ $..$ + Space)');
    }
    if (iteTextarea) {
      iteTextarea.style.fontSize = `${screenFs}px`;
      iteTextarea.style.color = col;
      iteTextarea.placeholder = type === 'cong_thuc'
        ? 'Gõ LaTeX (vd: \\frac{1}{2}mv^2), bấm Space để render...'
        : 'Gõ chữ hoặc $LaTeX$ ngay trên trang (Space: render)...';
      iteTextarea.style.height = 'auto';
      iteTextarea.style.height = Math.max(36, Math.min(240, iteTextarea.scrollHeight)) + 'px';
    }
    if (iteLiveKatex) {
      iteLiveKatex.style.fontSize = `${screenFs}px`;
      iteLiveKatex.style.color = col;
    }
  }

  function renderInlineLiveKatex(forceShow = false) {
    if (!iteLiveKatex || !iteTextarea) return;
    const raw = iteTextarea.value || '';
    const trimmed = raw.trim();
    if (!trimmed) {
      iteLiveKatex.innerHTML = '';
      iteLiveKatex.classList.add('hidden');
      return;
    }
    const isFormula = iteState.type === 'cong_thuc';
    const hasDollar = trimmed.includes('$');
    const hasLatexCmd = /\\[a-zA-Z]+/.test(trimmed);
    if (!isFormula && !hasDollar && !(forceShow && hasLatexCmd)) {
      iteLiveKatex.innerHTML = '';
      iteLiveKatex.classList.add('hidden');
      return;
    }
    if (!window.katex) {
      iteLiveKatex.textContent = trimmed;
      iteLiveKatex.classList.remove('hidden');
      return;
    }
    iteLiveKatex.innerHTML = '';
    if (isFormula || (!hasDollar && hasLatexCmd)) {
      try {
        window.katex.render(trimmed, iteLiveKatex, { throwOnError: false, displayMode: isFormula, macros: EX_TEST_MACROS });
      } catch (_) {
        iteLiveKatex.textContent = trimmed;
      }
    } else {
      const lines = raw.split('\n');
      lines.forEach((line, lIdx) => {
        if (lIdx > 0) iteLiveKatex.appendChild(document.createElement('br'));
        const parts = line.split(/(\$[^$]+\$)/g);
        parts.forEach((part) => {
          if (part.startsWith('$') && part.endsWith('$') && part.length >= 2) {
            const span = document.createElement('span');
            try {
              window.katex.render(part.slice(1, -1), span, { throwOnError: false, displayMode: false, macros: EX_TEST_MACROS });
            } catch (_) {
              span.textContent = part;
            }
            iteLiveKatex.appendChild(span);
          } else if (part) {
            iteLiveKatex.appendChild(document.createTextNode(part));
          }
        });
      });
    }
    iteLiveKatex.classList.remove('hidden');
  }

  let iteLastSpaceUndo = null;
  function autoWrapLatexTokenBeforeSpace() {
    if (!iteTextarea || iteState.type !== 'chu') return;
    const pos = iteTextarea.selectionStart ?? iteTextarea.value.length;
    const val = iteTextarea.value;
    if (pos < 2 || val[pos - 1] !== ' ') return;
    const beforeSpace = val.slice(0, pos - 1);
    if (beforeSpace.trimStart().startsWith('/')) return; // Đang gõ /lệnh nhanh
    const dollarCount = (beforeSpace.match(/\$/g) || []).length;
    if (dollarCount % 2 === 1) return; // Đang ở trong $...$ rồi

    let replaced = null;
    let tokLen = 0;

    // 1. Bộ gõ tắt 2 từ: \v AB, \goc ABC, \tg ABC, \cung AB
    const m2 = beforeSpace.match(/(?:^|\s)(\\(?:v|goc|tg|cung)\s+[A-Za-z0-9']+)$/i);
    if (m2 && m2[1]) {
      const raw2 = m2[1];
      tokLen = raw2.length;
      const parts2 = raw2.trim().split(/\s+/);
      const cmd2 = parts2[0].toLowerCase();
      const arg2 = parts2[1] || '';
      if (cmd2 === '\\v') replaced = `$\\vec{${arg2}}$`;
      else if (cmd2 === '\\goc') replaced = `$\\widehat{${arg2}}$`;
      else if (cmd2 === '\\tg') replaced = `$\\triangle ${arg2}$`;
      else if (cmd2 === '\\cung') replaced = `$\\overset{\\frown}{${arg2}}$`;
    }

    // 2. Bộ gõ tắt ký hiệu đơn: \ss, \vg, \R, \N, \Z, \=>, <=>
    if (!replaced) {
      const mShort = beforeSpace.match(/(?:^|\s)(\\ss|\\vg|\\R|\\N|\\Z|=>|<=>)$/);
      if (mShort && mShort[1]) {
        const sTok = mShort[1];
        tokLen = sTok.length;
        const mapShort = {
          '\\ss': '$\\parallel$',
          '\\vg': '$\\perp$',
          '\\R': '$\\mathbb{R}$',
          '\\N': '$\\mathbb{N}$',
          '\\Z': '$\\mathbb{Z}$',
          '=>': '$\\Rightarrow$',
          '<=>': '$\\Leftrightarrow$'
        };
        replaced = mapShort[sTok] || null;
      }
    }

    // 3. Lệnh LaTeX chuẩn (\frac, \vec, \alpha...) hoặc biểu thức toán chứa ^, _, = (vd: x^2, a_1, y=x^3-3x+2)
    if (!replaced) {
      const mCmd = beforeSpace.match(/(?:^|\s)(\\[a-zA-Z]+(?:\{[^{}]*\})*(?:[_^](?:\{[^{}]*\}|[a-zA-Z0-9]))*)$/);
      if (mCmd && mCmd[1]) {
        tokLen = mCmd[1].length;
        replaced = `$${mCmd[1]}$`;
      } else {
        const mExpr = beforeSpace.match(/(?:^|\s)([A-Za-z0-9()+\-*/.,{}]+(?:[\^_][A-Za-z0-9{}()+\-]+|=)[A-Za-z0-9()+\-*/.,{}\^_\\]*)$/);
        if (mExpr && mExpr[1] && !/^[A-Za-z]+$/.test(mExpr[1])) {
          tokLen = mExpr[1].length;
          replaced = `$${mExpr[1]}$`;
        }
      }
    }

    if (replaced && tokLen > 0) {
      const tokStart = beforeSpace.length - tokLen;
      const newVal = val.slice(0, tokStart) + replaced + val.slice(pos - 1);
      iteLastSpaceUndo = { beforeVal: val, afterVal: newVal, restorePos: pos };
      iteTextarea.value = newVal;
      const newPos = tokStart + replaced.length + 1;
      iteTextarea.setSelectionRange(newPos, newPos);
    }
  }

  function openInlineTextEditor(sid, worldX, worldY, clientX, clientY, objType = 'chu', editIdx = null) {
    const list = state.annots[sid] || [];
    const existing = editIdx !== null ? list[editIdx] : null;
    iteState = {
      sid,
      worldX,
      worldY,
      type: objType,
      editIdx,
      fontSize: existing ? (existing.fontSize || (objType === 'cong_thuc' ? 26 : 20)) : (objType === 'cong_thuc' ? 26 : Math.round(16 + activeWidth() * 2.2))
    };
    iteFontLbl.textContent = `${iteState.fontSize}pt`;
    iteTextarea.value = existing ? (existing.rawTex || existing.text || '') : '';
    if (itePhrasesBox) itePhrasesBox.classList.add('hidden');
    const boxW = Math.min(480, window.innerWidth - 24);
    const left = Math.max(12, Math.min(window.innerWidth - boxW - 12, clientX - 10));
    const top = Math.max(46, Math.min(window.innerHeight - 160, clientY - 48));
    inlineTextBox.style.left = left + 'px';
    inlineTextBox.style.top = top + 'px';
    renderItePhrases();
    inlineTextBox.classList.remove('hidden');
    syncIteAppearance();
    renderInlineLiveKatex(Boolean(existing));
    if (iteCmdSuggest) { iteCmdSuggest.innerHTML = ''; iteCmdSuggest.classList.add('hidden'); }
    setTimeout(() => iteTextarea.focus(), 20);
  }

  if (itePhrasesToggle && itePhrasesBox) {
    itePhrasesToggle.addEventListener('click', () => {
      itePhrasesBox.classList.toggle('hidden');
    });
  }
  if (iteModeLatexBtn) {
    iteModeLatexBtn.addEventListener('click', () => {
      iteState.type = iteState.type === 'cong_thuc' ? 'chu' : 'cong_thuc';
      syncIteAppearance();
      renderInlineLiveKatex(true);
      iteTextarea?.focus();
    });
  }
  if (iteFormulaTemplatesBtn) {
    iteFormulaTemplatesBtn.addEventListener('click', () => {
      inlineTextBox.classList.add('hidden');
      openFormulaModal(iteState.editIdx);
    });
  }

  const iteCmdSuggest = document.getElementById('ite-cmd-suggest');
  function normViCmd(str) {
    return String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .toLowerCase().trim();
  }
  const DYN_QUICK_COMMANDS = [
    { id: 'd01', label: '⚡ MP ngang · Lực ngang (D01)', keys: ['mp ngang luc ngang', 'ngang luc ngang', 'luc ngang', 'd01'], simId: 's01_horizontal', preset: 'D01' },
    { id: 'd02', label: '⚡ MP ngang · Lực nghiêng (D02)', keys: ['mp ngang luc nghieng', 'ngang luc nghieng', 'luc nghieng', 'chech len', 'd02'], simId: 's01_horizontal', preset: 'D02' },
    { id: 'd03', label: '⚡ MP ngang · Đẩy xuống (D03)', keys: ['mp ngang day xuong', 'day xuong', 'd03'], simId: 's01_horizontal', preset: 'D03' },
    { id: 'd04', label: '⚡ Ngừng lực → trượt dừng (D04)', keys: ['ngung luc', 'tat luc', 'd04'], simId: 's01_horizontal', preset: 'D04' },
    { id: 'd05', label: '⚡ MP ngang · Nhiều lực (D05)', keys: ['nhieu luc', '2 luc', 'd05'], simId: 's01_horizontal', preset: 'D05' },
    { id: 'd06', label: '⚡ Trượt xuống dốc (D06)', keys: ['truot xuong', 'tu truot', 'mp nghieng', 'doc xuong', 'd06'], simId: 's02_incline', preset: 'D06' },
    { id: 'd07', label: '⚡ Trượt lên dốc v₀ (D07)', keys: ['truot len', 'len doc v0', 'd07'], simId: 's02_incline', preset: 'D07' },
    { id: 'd08', label: '⚡ Kéo lên // dốc (D08)', keys: ['keo len doc', 'keo len', 'len doc', 'd08'], simId: 's02_incline', preset: 'D08' },
    { id: 'd09', label: '⚡ Kéo dốc góc β (D09)', keys: ['keo doc nghieng', 'keo goc beta', 'd09'], simId: 's02_incline', preset: 'D09' },
    { id: 'd13', label: '⚡ Xuống dốc → Ngang (D13)', keys: ['xuong roi ngang', 'doc roi ngang', 'xuong ngang', 'd13'], simId: 's03_multi_surface', preset: 'D13' },
    { id: 'd14', label: '⚡ Ngang → Lên dốc (D14)', keys: ['ngang roi len', 'ngang len doc', 'd14'], simId: 's03_multi_surface', preset: 'D14' },
    { id: 'd37', label: '⚡ Lực giai đoạn → Ngừng (D37)', keys: ['giai doan', 'luc s1', 'ngung luc s1', 'd37', 'd38'], simId: 's04_piecewise_force', preset: 'D37' },
    { id: 'd19', label: '⚡ 2 vật nối dây (D19)', keys: ['2 vat', 'noi day', 'he vat', 'd19'], simId: 's05_connected_flat', preset: 'D19_a' },
    { id: 'nem_ngang', label: '🎯 Ném ngang', keys: ['nem ngang'], simId: 'projectile_motion', shapeId: 'nem_ngang' },
    { id: 'nem_xien', label: '🎯 Ném xiên', keys: ['nem xien'], simId: 'projectile_motion', shapeId: 'nem_xien' },
    { id: 'bbt', label: '📊 Bảng biến thiên (/bbt hàm số)', keys: ['bbt', 'bang bien thien'], kind: 'bbt' },
    { id: 'dothi', label: '📈 Đồ thị hàm số (/dothi hàm số)', keys: ['dothi', 'do thi', 've do thi'], kind: 'do_thi' }
  ];

  function matchQuickDynCommands(rawText) {
    const raw = (rawText || '').trim();
    if (!raw || iteState.type === 'cong_thuc') return { items: [], isSlash: false, exact: null };
    const isSlash = raw.startsWith('/');
    const q = normViCmd(isSlash ? raw.slice(1) : raw);
    if (!isSlash && q.length < 3) return { items: [], isSlash: false, exact: null };
    if (/^(?:bbt|bang bien thien)\b/.test(q)) {
      const cmdBbt = DYN_QUICK_COMMANDS.find((c) => c.id === 'bbt');
      return { items: cmdBbt ? [cmdBbt] : [], isSlash, exact: cmdBbt || null };
    }
    if (/^(?:dothi|do thi|ve do thi)\b/.test(q)) {
      const cmdDt = DYN_QUICK_COMMANDS.find((c) => c.id === 'dothi');
      return { items: cmdDt ? [cmdDt] : [], isSlash, exact: cmdDt || null };
    }
    // Tách phần chữ (bỏ tham số số ở cuối như F=10, mu=0.2, 30)
    const qWords = q.replace(/\b(?:f|m|mu|goc|alpha|beta)\s*=?\s*-?\d+(?:[.,]\d+)?/g, '').replace(/\s+\d+(?:[.,]\d+)?\s*$/g, '').trim();
    if (isSlash && !qWords) return { items: DYN_QUICK_COMMANDS.slice(0, 8), isSlash: true, exact: null };
    const scored = [];
    for (const cmd of DYN_QUICK_COMMANDS) {
      let best = 0;
      for (const k of cmd.keys) {
        if (qWords === k) best = Math.max(best, 100);
        else if (k.startsWith(qWords) && qWords.length >= 2) best = Math.max(best, 80);
        else if (qWords.includes(k)) best = Math.max(best, 70 + k.length);
        else if (isSlash && k.includes(qWords)) best = Math.max(best, 60);
      }
      if (best > 0) scored.push({ cmd, score: best });
    }
    scored.sort((a, b) => b.score - a.score);
    const items = scored.map((s) => s.cmd).slice(0, 6);
    const exact = scored.length > 0 && (scored[0].score >= 100 || (isSlash && scored.length === 1)) ? scored[0].cmd : null;
    return { items, isSlash, exact };
  }

  function spawnQuickDynCommand(cmd, rawText) {
    const sid = iteState.sid || activeSid();
    const surf = surfaces[sid];
    if (!surf) return false;
    if (cmd.kind === 'bbt' || cmd.kind === 'do_thi') {
      const expr = (typeof NKMathPlotBBT !== 'undefined')
        ? NKMathPlotBBT.cleanExprInput(rawText)
        : 'x^3 - 3x^2 + 2';
      ensureStacks(sid);
      pushUndo(sid);
      const isDark = sid === 'board' && state.boardBg !== 'white';
      const obj = {
        type: cmd.kind,
        x: iteState.worldX || 180,
        y: iteState.worldY || 180,
        w: cmd.kind === 'bbt' ? 400 : 340,
        h: cmd.kind === 'bbt' ? 160 : 280,
        expr,
        color: activeColor(),
        isDarkSurface: isDark
      };
      if (typeof ensureGeomId === 'function') ensureGeomId(obj);
      if (iteState.editIdx !== null && state.annots[sid][iteState.editIdx] && (state.annots[sid][iteState.editIdx].type === 'bbt' || state.annots[sid][iteState.editIdx].type === 'do_thi')) {
        state.annots[sid][iteState.editIdx] = { ...state.annots[sid][iteState.editIdx], ...obj, _analysis: null };
        state.selectedIndices = [iteState.editIdx];
      } else {
        state.annots[sid].push(obj);
        state.selectedIndices = [state.annots[sid].length - 1];
      }
      inlineTextBox.classList.add('hidden');
      if (iteCmdSuggest) iteCmdSuggest.classList.add('hidden');
      setTool('chon');
      redrawSurface(sid);
      notify(`${cmd.kind === 'bbt' ? '📊 Đã vẽ Bảng biến thiên' : '📈 Đã vẽ Đồ thị'} hàm y = ${expr} (chạm đúp để sửa hàm số).`);
      return true;
    }
    const shapeId = cmd.shapeId || (`vl10_dyn_${cmd.simId}`);
    ensureStacks(sid);
    pushUndo(sid);
    const objs = NKInkEngine.createMathPhysicsPresets(
      shapeId,
      iteState.worldX || 260,
      iteState.worldY || 260,
      { color: activeColor(), width: activeWidth() }
    );
    if (!objs || !objs.length) return false;
    const obj = objs[0];
    if (cmd.preset && typeof window.NKDynamicsModels === 'object') {
      const m = window.NKDynamicsModels[cmd.simId];
      if (m && typeof m.applyPreset === 'function') {
        m.applyPreset(obj, cmd.preset);
      }
    }
    // Áp dụng nhanh tham số số nếu Thầy gõ kèm (vd: F=15, mu=0.2, goc=30)
    const q = normViCmd(rawText);
    const mF = q.match(/\bf\s*=\s*(\d+(?:[.,]\d+)?)/);
    if (mF) {
      const valF = parseFloat(mF[1].replace(',', '.'));
      if ('F1' in obj) obj.F1 = valF;
      else if ('F' in obj) obj.F = valF;
    }
    const mMu = q.match(/\bmu\s*=\s*(\d+(?:[.,]\d+)?)/);
    if (mMu) {
      const valMu = parseFloat(mMu[1].replace(',', '.'));
      if ('muStatic' in obj) obj.muStatic = valMu;
      if ('muKinetic' in obj) obj.muKinetic = valMu;
      if ('mu' in obj) obj.mu = valMu;
    }
    const mM = q.match(/\bm\s*=\s*(\d+(?:[.,]\d+)?)/);
    if (mM && 'm' in obj) obj.m = parseFloat(mM[1].replace(',', '.'));
    const mAng = q.match(/(?:\bgoc\b|\balpha\b|\bbeta\b)\s*=?\s*(-?\d+(?:[.,]\d+)?)/);
    if (mAng) {
      const valA = parseFloat(mAng[1].replace(',', '.'));
      if (cmd.simId === 's02_incline' && 'alphaDeg' in obj) obj.alphaDeg = Math.abs(valA);
      else if ('beta1Deg' in obj) obj.beta1Deg = valA;
    }

    if (typeof ensureGeomId === 'function') objs.forEach((o) => { if (o) ensureGeomId(o); });
    state.annots[sid].push(...objs);
    state.selectedIndices = [];
    inlineTextBox.classList.add('hidden');
    if (iteCmdSuggest) iteCmdSuggest.classList.add('hidden');
    setTool('chinh_hinh_dong');
    redrawSurface(sid);
    if (typeof openPhysCtrlPanel === 'function') openPhysCtrlPanel(sid, obj);
    notify(`${cmd.label} — đã chèn ngay tại vị trí chọn!`);
    return true;
  }

  function updateIteCmdSuggest() {
    if (!iteCmdSuggest || !iteTextarea) return;
    const { items } = matchQuickDynCommands(iteTextarea.value);
    if (!items.length) {
      iteCmdSuggest.innerHTML = '';
      iteCmdSuggest.classList.add('hidden');
      return;
    }
    iteCmdSuggest.innerHTML = '';
    items.forEach((cmd) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ite-cmd-chip';
      b.textContent = cmd.label;
      b.addEventListener('click', () => spawnQuickDynCommand(cmd, iteTextarea.value));
      iteCmdSuggest.appendChild(b);
    });
    iteCmdSuggest.classList.remove('hidden');
  }

  if (iteTextarea) {
    iteTextarea.addEventListener('input', () => {
      iteTextarea.style.height = 'auto';
      iteTextarea.style.height = Math.max(36, Math.min(240, iteTextarea.scrollHeight)) + 'px';
      if (iteState.type === 'cong_thuc' || iteTextarea.value.includes('$')) {
        renderInlineLiveKatex(false);
      }
      updateIteCmdSuggest();
    });
    iteTextarea.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && iteLastSpaceUndo && iteTextarea.value === iteLastSpaceUndo.afterVal) {
        e.preventDefault();
        iteTextarea.value = iteLastSpaceUndo.beforeVal;
        const rp = iteLastSpaceUndo.restorePos;
        iteTextarea.setSelectionRange(rp, rp);
        iteLastSpaceUndo = null;
        renderInlineLiveKatex(false);
        return;
      }
      if (e.key !== ' ' && e.code !== 'Space') iteLastSpaceUndo = null;
      if (e.key === ' ' || e.code === 'Space') {
        setTimeout(() => {
          autoWrapLatexTokenBeforeSpace();
          renderInlineLiveKatex(true);
        }, 0);
      } else if (e.key === 'Enter') {
        if (!e.shiftKey) {
          const match = matchQuickDynCommands(iteTextarea.value);
          if (match.exact || (match.isSlash && match.items.length > 0)) {
            e.preventDefault();
            spawnQuickDynCommand(match.exact || match.items[0], iteTextarea.value);
            return;
          }
        }
        if ((iteState.type === 'cong_thuc' && !e.shiftKey) || (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          commitInlineText();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        inlineTextBox.classList.add('hidden');
      }
    });
  }

  const ITE_PRESETS_KEY = 'nkpdf_text_presets_v1';
  const ITE_DEFAULT_PHRASES = [
    'Áp dụng định luật 2 Niuton',
    'Chiếu (*) lên Oy',
    'Chiếu (*) lên Ox'
  ];
  function loadItePhrases() {
    try {
      const raw = localStorage.getItem(ITE_PRESETS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter((s) => typeof s === 'string' && s.trim());
      }
    } catch (_) {}
    return [...ITE_DEFAULT_PHRASES];
  }
  function saveItePhrases(list) {
    try { localStorage.setItem(ITE_PRESETS_KEY, JSON.stringify(list)); } catch (_) {}
  }
  function insertItePhrase(phrase) {
    const start = iteTextarea.selectionStart ?? iteTextarea.value.length;
    const end = iteTextarea.selectionEnd ?? iteTextarea.value.length;
    const before = iteTextarea.value.slice(0, start);
    const after = iteTextarea.value.slice(end);
    const needNewline = before.length > 0 && !before.endsWith('\n') && !before.endsWith(' ');
    const insertStr = (needNewline ? '\n' : '') + phrase;
    iteTextarea.value = before + insertStr + after;
    const pos = before.length + insertStr.length;
    iteTextarea.focus();
    iteTextarea.setSelectionRange(pos, pos);
  }
  function renderItePhrases() {
    const listEl = document.getElementById('ite-phrases-list');
    if (!listEl) return;
    const phrases = loadItePhrases();
    listEl.innerHTML = '';
    phrases.forEach((phrase, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ite-phrase-chip';
      const labelSpan = document.createElement('span');
      labelSpan.textContent = phrase;
      const delSpan = document.createElement('span');
      delSpan.className = 'ite-phrase-del';
      delSpan.textContent = '×';
      delSpan.title = 'Xóa mẫu câu này';
      delSpan.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = loadItePhrases().filter((_, i) => i !== idx);
        saveItePhrases(next);
        renderItePhrases();
      });
      chip.appendChild(labelSpan);
      chip.appendChild(delSpan);
      chip.addEventListener('click', () => insertItePhrase(phrase));
      listEl.appendChild(chip);
    });
  }
  const iteNewPhraseInput = document.getElementById('ite-new-phrase');
  const iteAddPhraseBtn = document.getElementById('ite-add-phrase-btn');
  function addCustomItePhrase() {
    const val = (iteNewPhraseInput?.value || '').trim() || iteTextarea.value.trim();
    if (!val) {
      notify('✍️ Nhập mẫu câu vào ô thêm mẫu hoặc ô chữ trước khi lưu.');
      return;
    }
    const list = loadItePhrases();
    if (!list.includes(val)) {
      list.push(val);
      saveItePhrases(list);
    }
    if (iteNewPhraseInput) iteNewPhraseInput.value = '';
    renderItePhrases();
  }
  if (iteAddPhraseBtn) iteAddPhraseBtn.addEventListener('click', addCustomItePhrase);
  if (iteNewPhraseInput) {
    iteNewPhraseInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addCustomItePhrase();
      }
    });
  }

  function commitInlineText() {
    const txt = iteTextarea.value.trim();
    const { sid, worldX, worldY, type, editIdx, fontSize } = iteState;
    ensureStacks(sid);
    if (txt) {
      pushUndo(sid);
      if (editIdx !== null && state.annots[sid][editIdx]) {
        const obj = state.annots[sid][editIdx];
        obj.type = type;
        obj.text = txt;
        if (type === 'cong_thuc') obj.rawTex = txt;
        obj.fontSize = fontSize;
      } else {
        const newObj = {
          type,
          x: worldX,
          y: worldY,
          text: txt,
          color: activeColor(),
          fontSize
        };
        if (type === 'cong_thuc') newObj.rawTex = txt;
        state.annots[sid].push(newObj);
        state.selectedIndices = [state.annots[sid].length - 1];
      }
      redrawSurface(sid);
    }
    inlineTextBox.classList.add('hidden');
  }

  document.getElementById('ite-commit-btn').addEventListener('click', commitInlineText);
  document.getElementById('ite-cancel-btn').addEventListener('click', () => inlineTextBox.classList.add('hidden'));
  document.getElementById('ite-font-dec').addEventListener('click', () => {
    iteState.fontSize = Math.max(12, iteState.fontSize - 2);
    iteFontLbl.textContent = `${iteState.fontSize}pt`;
    syncIteAppearance();
  });
  document.getElementById('ite-font-inc').addEventListener('click', () => {
    iteState.fontSize = Math.min(72, iteState.fontSize + 2);
    iteFontLbl.textContent = `${iteState.fontSize}pt`;
    syncIteAppearance();
  });

  const formulaModal = document.getElementById('ModalCongThuc');
  const formulaInput = document.getElementById('formula-input');
  const formulaPreview = document.getElementById('formula-preview');
  const formulaSizeRange = document.getElementById('formula-size-range');
  const formulaSizeLbl = document.getElementById('formula-size-lbl');
  let editingFormulaIdx = null;

  if (formulaSizeRange) {
    formulaSizeRange.addEventListener('input', () => {
      if (formulaSizeLbl) formulaSizeLbl.textContent = `${formulaSizeRange.value} pt`;
    });
  }

  const EX_TEST_MACROS = {
    '\\heva': '\\left\\{\\begin{aligned}#1\\end{aligned}\\right.',
    '\\hoac': '\\left[\\begin{aligned}#1\\end{aligned}\\right.',
    '\\abs': '\\left|#1\\right|',
    '\\norm': '\\left\\|#1\\right\\|',
    '\\degree': '^\\circ',
  };

  function updateFormulaPreview() {
    const tex = formulaInput.value.trim() || 'x = A\\cos(\\omega t + \\varphi)';
    if (window.katex) {
      try {
        window.katex.render(tex, formulaPreview, { throwOnError: false, displayMode: true, macros: EX_TEST_MACROS });
      } catch (_) {
        formulaPreview.textContent = tex;
      }
    } else {
      formulaPreview.textContent = tex;
    }
  }

  function openFormulaModal(editIdx = null) {
    editingFormulaIdx = typeof editIdx === 'number' ? editIdx : null;
    const sid = activeSid(), list = state.annots[sid] || [];
    if (editingFormulaIdx !== null && list[editingFormulaIdx]) {
      const obj = list[editingFormulaIdx];
      formulaInput.value = obj.rawTex || obj.text || '';
      if (formulaSizeRange) {
        formulaSizeRange.value = obj.fontSize || 26;
        if (formulaSizeLbl) formulaSizeLbl.textContent = `${formulaSizeRange.value} pt`;
      }
    } else if (!formulaInput.value) {
      formulaInput.value = 'x = A\\cos(\\omega t + \\varphi)';
    }
    const formulaDialog = document.getElementById('formula-dialog');
    if (formulaDialog) {
      formulaDialog.style.position = '';
      formulaDialog.style.left = '';
      formulaDialog.style.top = '';
      formulaDialog.style.width = '';
      formulaDialog.style.margin = '';
    }
    formulaModal.classList.remove('hidden');
    updateFormulaPreview();
    formulaInput.focus();
  }

  function activateDirectFormulaTool() {
    setTool('cong_thuc');
    notify('Σ Chạm trực tiếp lên Bảng xanh hoặc PDF để gõ LaTeX (bấm Space để render công thức đẹp, Enter để chèn).');
  }
  document.getElementById('rb-formula').addEventListener('click', activateDirectFormulaTool);
  document.getElementById('vbar-formula').addEventListener('click', activateDirectFormulaTool);
  document.getElementById('bx-btn-formula').addEventListener('click', activateDirectFormulaTool);
  document.getElementById('close-formula-modal').addEventListener('click', () => formulaModal.classList.add('hidden'));
  document.getElementById('cancel-formula-btn').addEventListener('click', () => formulaModal.classList.add('hidden'));
  formulaInput.addEventListener('input', updateFormulaPreview);

  document.querySelectorAll('.fp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      formulaInput.value = btn.dataset.tex;
      updateFormulaPreview();
    });
  });

  document.getElementById('insert-formula-btn').addEventListener('click', () => {
    const raw = formulaInput.value.trim();
    if (!raw) return;
    const fs = formulaSizeRange ? parseInt(formulaSizeRange.value, 10) || 26 : 26;
    const sid = activeSid(), surf = surfaces[sid];
    if (surf) {
      ensureStacks(sid);
      pushUndo(sid);
      if (editingFormulaIdx !== null && state.annots[sid][editingFormulaIdx]) {
        const obj = state.annots[sid][editingFormulaIdx];
        obj.rawTex = raw;
        obj.text = raw;
        obj.fontSize = fs;
        state.selectedIndices = [editingFormulaIdx];
      } else {
        const cx = sid === 'board'
          ? (surf.cssWidth * 0.38 - state.boardCam.panX) / state.boardCam.zoom
          : surf.cssWidth * 0.35;
        const cy = sid === 'board'
          ? (surf.cssHeight * 0.42 - state.boardCam.panY) / state.boardCam.zoom
          : surf.cssHeight * 0.35;
        state.annots[sid].push({
          type: 'cong_thuc',
          x: cx,
          y: cy,
          text: raw,
          rawTex: raw,
          color: activeColor(),
          fontSize: fs
        });
        state.selectedIndices = [state.annots[sid].length - 1];
      }
      setTool('chon');
      redrawSurface(sid);
      notify('Σ Đã chèn công thức Toán - Lý Vector (chạm đúp để sửa LaTeX, kéo góc để phóng to/thu nhỏ).');
    }
    editingFormulaIdx = null;
    formulaModal.classList.add('hidden');
  });

  // ============================================================================
  // HỘP THOẠI 📐 KHO HÌNH TOÁN - LÝ
  // ============================================================================
  const khModal = document.getElementById('ModalKhoHinh');
  function openKhoHinh() { khModal.classList.remove('hidden'); }
  const topKhoHinhBtn = document.getElementById('top-btn-kho-hinh');
  if (topKhoHinhBtn) topKhoHinhBtn.addEventListener('click', openKhoHinh);
  const rbKhoHinhBtn = document.getElementById('rb-kho-hinh2');
  if (rbKhoHinhBtn) rbKhoHinhBtn.addEventListener('click', openKhoHinh);
  const vbarKhoHinhBtn = document.getElementById('vbar-kho-hinh');
  if (vbarKhoHinhBtn) vbarKhoHinhBtn.addEventListener('click', openKhoHinh);
  const bxKhoHinhBtn = document.getElementById('bx-btn-kho-hinh');
  if (bxKhoHinhBtn) bxKhoHinhBtn.addEventListener('click', openKhoHinh);
  const openSpecialShapesModal = () => {
    openKhoHinh();
    setTimeout(() => {
      const sec = document.getElementById('kh-sec-special');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };
  const bxSpecialShapesBtn = document.getElementById('bx-btn-special-shapes');
  if (bxSpecialShapesBtn) bxSpecialShapesBtn.addEventListener('click', openSpecialShapesModal);
  const rbSpecialShapesBtn = document.getElementById('rb-special-shapes');
  if (rbSpecialShapesBtn) rbSpecialShapesBtn.addEventListener('click', openSpecialShapesModal);
  document.getElementById('close-khohinh-modal').addEventListener('click', () => khModal.classList.add('hidden'));

  document.querySelectorAll('.kh-card').forEach((card) => {
    card.addEventListener('click', () => {
      insertPresetShape(card.dataset.shape, card.querySelector('b').textContent);
      khModal.classList.add('hidden');
    });
  });

  document.querySelectorAll('.kh-img-card').forEach((card) => {
    card.addEventListener('click', () => {
      const imgUrl = card.dataset.img;
      const sid = activeSid(), surf = surfaces[sid];
      if (surf) {
        ensureStacks(sid);
        pushUndo(sid);
        state.annots[sid].push({
          type: 'anh',
          x: surf.cssWidth * 0.25,
          y: surf.cssHeight * 0.22,
          w: 260,
          h: 200,
          dataUrl: imgUrl
        });
        state.selectedIndices = [state.annots[sid].length - 1];
        setTool('chon');
        setTimeout(() => redrawSurface(sid), 100);
        notify('🖼️ Đã chèn hình từ Kho hình Toán - Lý (dùng 8 điểm neo để co dãn, kéo thả).');
      }
      khModal.classList.add('hidden');
    });
  });

  // ============================================================================
  // 🧮 MÁY TÍNH KHOA HỌC CASIO FX-580VN X & ⚡ MÔ PHỎNG VẬT LÍ
  // ============================================================================
  const casioWin = document.getElementById('CuaSoCasio');
  const casioExpr = document.getElementById('casio-expr');
  const casioRes = document.getElementById('casio-result');
  let exprStr = '', lastAns = '0';

  function toggleCasio() { casioWin.classList.toggle('hidden'); }
  document.getElementById('top-btn-casio').addEventListener('click', toggleCasio);
  document.getElementById('rb-casio2').addEventListener('click', toggleCasio);
  document.getElementById('vbar-casio').addEventListener('click', toggleCasio);
  document.getElementById('close-casio-btn').addEventListener('click', () => casioWin.classList.add('hidden'));

  document.querySelectorAll('.casio-keys button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.ck;
      if (k === 'C') {
        exprStr = ''; casioExpr.textContent = ''; casioRes.textContent = '0';
      } else if (k === 'DEL') {
        exprStr = exprStr.slice(0, -1); casioExpr.textContent = exprStr;
      } else if (k === '=') {
        try {
          const jsExpr = exprStr
            .replace(/Ans/g, `(${lastAns})`)
            .replace(/pi/g, 'Math.PI')
            .replace(/sqrt\(/g, 'Math.sqrt(')
            .replace(/sin\(/g, 'Math.sin((Math.PI/180)*')
            .replace(/cos\(/g, 'Math.cos((Math.PI/180)*')
            .replace(/tan\(/g, 'Math.tan((Math.PI/180)*')
            .replace(/asin\(/g, '(180/Math.PI)*Math.asin(')
            .replace(/acos\(/g, '(180/Math.PI)*Math.acos(')
            .replace(/\^/g, '**');
          const val = Function(`"use strict"; return (${jsExpr})`)();
          const formatted = Number.isFinite(val) ? +val.toPrecision(10) : 'Math Error';
          casioRes.textContent = formatted;
          lastAns = String(formatted);
        } catch (_) {
          casioRes.textContent = 'Syntax Error';
        }
      } else {
        exprStr += k; casioExpr.textContent = exprStr;
      }
    });
  });

  const simWin = document.getElementById('CuaSoMoPhong');
  const simIframe = document.getElementById('sim-iframe');
  const simSelect = document.getElementById('sim-select');

  function openPhysicsSim() {
    if (!simWin || !simIframe || !simSelect) return;
    simWin.classList.remove('hidden');
    if (simIframe.src === 'about:blank' || !simIframe.src) simIframe.src = simSelect.value;
  }
  document.getElementById('rb-physics-sim')?.addEventListener('click', openPhysicsSim);
  document.getElementById('vbar-physics-sim')?.addEventListener('click', openPhysicsSim);
  document.getElementById('close-sim-btn')?.addEventListener('click', () => simWin && simWin.classList.add('hidden'));
  simSelect?.addEventListener('change', (e) => { if (simIframe) simIframe.src = e.target.value; });

  // Thu nhỏ góc màn hình (PiP) để vừa chạy mô phỏng Vật lí vừa viết Bảng xanh / PDF
  const simPipBtn = document.getElementById('sim-pip-btn');
  if (simPipBtn) {
    simPipBtn.addEventListener('click', () => {
      simWin.classList.toggle('pip-mode');
      simPipBtn.textContent = simWin.classList.contains('pip-mode') ? '🗖 Mở rộng' : '🗗 Thu nhỏ góc';
      notify(simWin.classList.contains('pip-mode')
        ? '🗗 Đã thu nhỏ Mô phỏng Vật lí về góc màn hình để vừa quan sát vừa viết bài!'
        : '🗖 Đã mở rộng cửa sổ Mô phỏng Vật lí.');
    });
  }

  // Chụp màn hình Mô phỏng Vật lí hiện tại và dán ngay vào Bảng xanh / PDF
  const simCaptureBtn = document.getElementById('sim-capture-btn');
  if (simCaptureBtn) {
    simCaptureBtn.addEventListener('click', () => {
      try {
        const doc = simIframe.contentDocument || (simIframe.contentWindow && simIframe.contentWindow.document);
        const simCanvas = doc ? doc.querySelector('canvas') : null;
        if (!simCanvas) {
          notify('⚠️ Không tìm thấy khung hình canvas trong mô phỏng hiện tại.');
          return;
        }
        const dataUrl = simCanvas.toDataURL('image/png');
        const sid = activeSid(), surf = surfaces[sid];
        if (surf) {
          ensureStacks(sid);
          pushUndo(sid);
          const w = 340, h = Math.round(340 * (simCanvas.height / Math.max(1, simCanvas.width)));
          const cx = sid === 'board'
            ? (surf.cssWidth * 0.5 - state.boardCam.panX) / state.boardCam.zoom
            : surf.cssWidth * 0.5;
          const cy = sid === 'board'
            ? (surf.cssHeight * 0.45 - state.boardCam.panY) / state.boardCam.zoom
            : surf.cssHeight * 0.45;
          state.annots[sid].push({
            type: 'anh',
            x: cx - w * 0.5,
            y: cy - h * 0.5,
            w,
            h,
            dataUrl
          });
          state.selectedIndices = [state.annots[sid].length - 1];
          simWin.classList.add('pip-mode');
          if (simPipBtn) simPipBtn.textContent = '🗖 Mở rộng';
          setTool('chon');
          setTimeout(() => redrawSurface(sid), 60);
          notify('📸 Đã chụp hình Mô phỏng Vật lí và dán vào bài giảng để Thầy viết vẽ chú thích!');
        }
      } catch (err) {
        notify('⚠️ Không thể chụp khung mô phỏng: ' + err.message);
      }
    });
  }

  // ============================================================================
  // CAMERA BẢNG XANH VÔ HẠN (HUD ZOOM & KÉO VÔ HẠN 4 HƯỚNG + 4 KIỂU LƯỚI)
  // ============================================================================
  function zoomBoardCamera(factor, pivotSx, pivotSy) {
    const surf = surfaces.board;
    if (!surf) return;
    const px = pivotSx !== undefined ? pivotSx : surf.cssWidth * 0.5;
    const py = pivotSy !== undefined ? pivotSy : surf.cssHeight * 0.5;
    const oldZ = state.boardCam.zoom;
    const newZ = Math.max(0.25, Math.min(4.0, +(oldZ * factor).toFixed(3)));
    const wx = (px - state.boardCam.panX) / oldZ;
    const wy = (py - state.boardCam.panY) / oldZ;
    state.boardCam.zoom = newZ;
    state.boardCam.panX = px - wx * newZ;
    state.boardCam.panY = py - wy * newZ;
    updateBoardCameraHud();
    drawGrid(bxGridCanvas, surf.cssWidth, surf.cssHeight, surf.dpr, true);
    redrawSurface('board');
  }

  document.getElementById('bx-hud-zoom-in').addEventListener('click', () => zoomBoardCamera(1.25));
  document.getElementById('bx-hud-zoom-out').addEventListener('click', () => zoomBoardCamera(0.8));
  document.getElementById('bx-hud-reset').addEventListener('click', () => {
    state.boardCam = { panX: 0, panY: 0, zoom: 1.0 };
    updateBoardCameraHud();
    if (surfaces.board) {
      drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
      redrawSurface('board');
    }
    notify('🎯 Đã đưa Bảng xanh về Gốc tọa độ (0,0) tỷ lệ 100%.');
  });
  document.getElementById('bx-hud-pan').addEventListener('click', () => {
    setTool(state.tool === 'tay' ? 'but' : 'tay');
    document.getElementById('bx-hud-pan').classList.toggle('active', state.tool === 'tay');
    notify(state.tool === 'tay' ? '✋ Đã bật chế độ Kéo bảng vô hạn 4 hướng' : '✏️ Đã quay lại Bút viết phấn');
  });
  document.getElementById('bx-hud-expand').addEventListener('click', () => {
    const surf = surfaces.board;
    if (!surf) return;
    state.boardCam.panY -= surf.cssHeight * 0.65;
    updateBoardCameraHud();
    drawGrid(bxGridCanvas, surf.cssWidth, surf.cssHeight, surf.dpr, true);
    redrawSurface('board');
    notify('➕ Đã mở rộng và cuộn Bảng xanh xuống vùng trống mới (bài viết phía trên vẫn được giữ nguyên!).');
  });

  // Lăn chuột trên máy tính để cuộn Bảng xanh (Ctrl + Lăn chuột để phóng to/thu nhỏ)
  if (bxWrap) {
    let bxWheelRaf = null;
    bxWrap.addEventListener('wheel', (e) => {
      if (!surfaces.board) return;
      e.preventDefault();
      if (e.ctrlKey) {
        const r = bxInkCanvas.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        const oldZ = state.boardCam.zoom;
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        const newZ = Math.max(0.25, Math.min(4.0, oldZ * factor));
        const wx = (mx - state.boardCam.panX) / oldZ;
        const wy = (my - state.boardCam.panY) / oldZ;
        state.boardCam.zoom = newZ;
        state.boardCam.panX = mx - wx * newZ;
        state.boardCam.panY = my - wy * newZ;
      } else {
        const dx = e.shiftKey && Math.abs(e.deltaX) < 0.1 ? e.deltaY : e.deltaX;
        const dy = e.shiftKey && Math.abs(e.deltaX) < 0.1 ? 0 : e.deltaY;
        state.boardCam.panX -= dx;
        state.boardCam.panY -= dy;
      }
      if (!bxWheelRaf) {
        bxWheelRaf = requestAnimationFrame(() => {
          bxWheelRaf = null;
          updateBoardCameraHud();
          if (surfaces.board) {
            drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
            redrawSurface('board');
          }
        });
      }
    }, { passive: false });
  }

  // Khóa zoom trình duyệt khi giữ Ctrl + Lăn chuột (hoặc chụm tay trên màn hình cảm ứng PC) để giữ cố định thanh công cụ, chỉ zoom nội dung PDF bên dưới
  let pdfWheelZoomTimer = null;
  let pdfWheelPendingDelta = 0;
  window.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (typeof bxWrap !== 'undefined' && bxWrap && bxWrap.contains(e.target) && activeSid() === 'board') return;
    e.preventDefault();
    if (activeSid() === 'board') return;
    pdfWheelPendingDelta += (e.deltaY < 0 ? 0.1 : -0.1);
    if (!pdfWheelZoomTimer) {
      pdfWheelZoomTimer = setTimeout(() => {
        const d = pdfWheelPendingDelta;
        pdfWheelPendingDelta = 0;
        pdfWheelZoomTimer = null;
        if (Math.abs(d) > 0.001) {
          changeZoom(state.zoom + d);
        }
      }, 28);
    }
  }, { passive: false, capture: true });

  const bxGridSel = document.getElementById('bx-grid-select');
  if (bxGridSel) {
    bxGridSel.addEventListener('change', (e) => {
      state.boardGridMode = e.target.value;
      state.showBoardGrid = state.boardGridMode !== 'none';
      document.getElementById('bx-btn-grid').classList.toggle('active', state.showBoardGrid);
      if (surfaces.board) {
        drawGrid(bxGridCanvas, surfaces.board.cssWidth, surfaces.board.cssHeight, surfaces.board.dpr, true);
      }
    });
  }

  // ============================================================================
  // THƯỚC KẺ TƯƠNG TÁC XOAY 360° & HÚT NÉT BÚT (#ThuocKeTuongTac)
  // ============================================================================
  const rulerEl = document.getElementById('ThuocKeTuongTac');
  const rulerTicksCanvas = document.getElementById('ruler-ticks-canvas');
  const rulerAngleLbl = document.getElementById('ruler-angle-lbl');

  function drawRulerTicks() {
    if (!rulerTicksCanvas) return;
    const ctx = rulerTicksCanvas.getContext('2d');
    const W = rulerTicksCanvas.width, H = rulerTicksCanvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#0369A1';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
    const pxPerMm = 3.2; // 32px = 1cm -> 20cm = 640px
    const startX = 10;
    for (let mm = 0; mm <= 200; mm++) {
      const x = startX + mm * pxPerMm;
      const isCm = mm % 10 === 0;
      const isHalf = mm % 5 === 0;
      const tickH = isCm ? 15 : (isHalf ? 10 : 6);
      ctx.lineWidth = isCm ? 1.5 : 0.9;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, tickH);
      ctx.stroke();
      if (isCm) {
        const cm = mm / 10;
        ctx.fillText(String(cm), x - (cm >= 10 ? 6 : 3), 27);
      }
    }
  }
  drawRulerTicks();

  function applyRulerTransform() {
    if (!rulerEl) return;
    const r = state.ruler;
    rulerEl.style.left = Math.round(r.cx - r.widthPx * 0.5) + 'px';
    rulerEl.style.top = Math.round(r.cy - r.heightPx * 0.5) + 'px';
    rulerEl.style.transform = `rotate(${r.angleDeg}deg)`;
    if (rulerAngleLbl) rulerAngleLbl.textContent = `${r.angleDeg}°`;
  }

  function toggleRuler() {
    state.ruler.visible = !state.ruler.visible;
    rulerEl.classList.toggle('hidden', !state.ruler.visible);
    document.getElementById('top-btn-ruler').classList.toggle('active', state.ruler.visible);
    const bxRulerBtn = document.getElementById('bx-btn-ruler');
    if (bxRulerBtn) bxRulerBtn.classList.toggle('active', state.ruler.visible);
    if (state.ruler.visible) {
      state.ruler.cx = Math.round(window.innerWidth * 0.5);
      state.ruler.cy = Math.round(window.innerHeight * 0.52);
      applyRulerTransform();
      notify('📏 Đã bật Thước kẻ 20cm: Kéo thân thước để di chuyển, kéo 2 đầu ⟳ để xoay 360°, đưa bút lại gần mép thước để kẻ thẳng tắp!');
    } else {
      notify('Đã ẩn Thước kẻ.');
    }
  }
  document.getElementById('top-btn-ruler').addEventListener('click', toggleRuler);
  document.getElementById('bx-btn-ruler').addEventListener('click', toggleRuler);
  document.getElementById('ruler-close-btn').addEventListener('click', toggleRuler);

  // ============================================================================
  // THƯỚC ĐO ĐỘ BÁN NGUYỆT 180° (#ThuocDoDoTuongTac)
  // ============================================================================
  const protEl = document.getElementById('ThuocDoDoTuongTac');
  const protCanvas = document.getElementById('protractor-canvas');
  const protAngleLbl = document.getElementById('prot-angle-lbl');
  const protState = { visible: false, cx: 420, cy: 360, angleDeg: 0 };

  function drawProtractorTicks() {
    if (!protCanvas) return;
    const ctx = protCanvas.getContext('2d');
    const W = protCanvas.width, H = protCanvas.height;
    const ox = W * 0.5, oy = 158, R = 148;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox, oy, R, Math.PI, 0, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.72)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.stroke();

    // Inner cutout
    ctx.beginPath();
    ctx.arc(ox, oy, 76, Math.PI, 0, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
    ctx.stroke();

    // Center crosshair
    ctx.beginPath();
    ctx.moveTo(ox - 10, oy); ctx.lineTo(ox + 10, oy);
    ctx.moveTo(ox, oy - 10); ctx.lineTo(ox, oy + 6);
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let deg = 0; deg <= 180; deg += 2) {
      const rad = Math.PI + (deg * Math.PI) / 180;
      const is10 = deg % 10 === 0;
      const is5 = deg % 5 === 0;
      const rIn = is10 ? R - 16 : (is5 ? R - 11 : R - 6);
      ctx.beginPath();
      ctx.moveTo(ox + R * Math.cos(rad), oy + R * Math.sin(rad));
      ctx.lineTo(ox + rIn * Math.cos(rad), oy + rIn * Math.sin(rad));
      ctx.strokeStyle = is10 ? '#0F172A' : '#475569';
      ctx.lineWidth = is10 ? 1.4 : 0.8;
      ctx.stroke();
      if (is10 && deg % 20 === 0) {
        const rTxt = R - 26;
        ctx.fillStyle = '#0F172A';
        ctx.fillText(String(deg), ox + rTxt * Math.cos(rad), oy + rTxt * Math.sin(rad));
      }
    }
    ctx.restore();
  }
  drawProtractorTicks();

  function applyProtractorTransform() {
    if (!protEl) return;
    protEl.style.left = Math.round(protState.cx - 160) + 'px';
    protEl.style.top = Math.round(protState.cy - 158) + 'px';
    protEl.style.transform = `rotate(${protState.angleDeg}deg)`;
    if (protAngleLbl) protAngleLbl.textContent = `${Math.round(protState.angleDeg)}°`;
  }

  function toggleProtractor() {
    if (!protEl) return;
    protState.visible = !protState.visible;
    protEl.classList.toggle('hidden', !protState.visible);
    const bxProt = document.getElementById('bx-btn-protractor');
    if (bxProt) bxProt.classList.toggle('active', protState.visible);
    if (protState.visible) {
      protState.cx = Math.round(window.innerWidth * 0.5);
      protState.cy = Math.round(window.innerHeight * 0.56);
      applyProtractorTransform();
      notify('📐 Đã bật Thước đo độ 180°: Kéo thước đặt tâm đỏ vào đỉnh góc để đọc số đo!');
    }
  }

  const bxProtBtn = document.getElementById('bx-btn-protractor');
  if (bxProtBtn) bxProtBtn.addEventListener('click', toggleProtractor);
  const protCloseBtn = document.getElementById('prot-close-btn');
  if (protCloseBtn) protCloseBtn.addEventListener('click', toggleProtractor);
  const protRotL = document.getElementById('prot-rot-left');
  if (protRotL) protRotL.addEventListener('click', (e) => { e.stopPropagation(); protState.angleDeg -= 15; applyProtractorTransform(); });
  const protRotR = document.getElementById('prot-rot-right');
  if (protRotR) protRotR.addEventListener('click', (e) => { e.stopPropagation(); protState.angleDeg += 15; applyProtractorTransform(); });
  const protRotZ = document.getElementById('prot-rot-zero');
  if (protRotZ) protRotZ.addEventListener('click', (e) => { e.stopPropagation(); protState.angleDeg = 0; applyProtractorTransform(); });

  if (protEl) {
    let dragProt = false, rotProt = false, pOx = 0, pOy = 0, pStartAng = 0, pBaseDeg = 0;
    const protRotHandle = document.getElementById('prot-drag-rot');
    if (protRotHandle) {
      protRotHandle.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        rotProt = true;
        pStartAng = Math.atan2(e.clientY - protState.cy, e.clientX - protState.cx);
        pBaseDeg = protState.angleDeg;
        try { protRotHandle.setPointerCapture(e.pointerId); } catch (_) {}
      });
      protRotHandle.addEventListener('pointermove', (e) => {
        if (!rotProt) return;
        const cur = Math.atan2(e.clientY - protState.cy, e.clientX - protState.cx);
        protState.angleDeg = Math.round(pBaseDeg + ((cur - pStartAng) * 180) / Math.PI);
        applyProtractorTransform();
      });
      const endProtRot = () => { rotProt = false; };
      protRotHandle.addEventListener('pointerup', endProtRot);
      protRotHandle.addEventListener('pointercancel', endProtRot);
    }
    protEl.addEventListener('pointerdown', (e) => {
      if (e.target.tagName === 'BUTTON' || e.target === protRotHandle) return;
      e.preventDefault();
      dragProt = true;
      pOx = e.clientX - protState.cx;
      pOy = e.clientY - protState.cy;
      try { protEl.setPointerCapture(e.pointerId); } catch (_) {}
    });
    protEl.addEventListener('pointermove', (e) => {
      if (!dragProt) return;
      protState.cx = e.clientX - pOx;
      protState.cy = e.clientY - pOy;
      applyProtractorTransform();
    });
    const endProtDrag = () => { dragProt = false; };
    protEl.addEventListener('pointerup', endProtDrag);
    protEl.addEventListener('pointercancel', endProtDrag);
  }

  document.querySelectorAll('[data-rang]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.ruler.angleDeg = parseInt(btn.dataset.rang, 10) || 0;
      applyRulerTransform();
    });
  });

  // Kéo di chuyển Thước kẻ
  const rulerBody = document.getElementById('ruler-drag-body');
  if (rulerBody) {
    let draggingRuler = false, rOx = 0, rOy = 0;
    rulerBody.addEventListener('pointerdown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      draggingRuler = true;
      rOx = e.clientX - state.ruler.cx;
      rOy = e.clientY - state.ruler.cy;
      try { rulerBody.setPointerCapture(e.pointerId); } catch (_) {}
    });
    rulerBody.addEventListener('pointermove', (e) => {
      if (!draggingRuler) return;
      state.ruler.cx = e.clientX - rOx;
      state.ruler.cy = e.clientY - rOy;
      applyRulerTransform();
    });
    rulerBody.addEventListener('pointerup', () => { draggingRuler = false; });
  }

  // Kéo 2 đầu Thước kẻ để xoay 360°
  document.querySelectorAll('[data-rulerrot]').forEach((hEl) => {
    let rotatingRuler = false, startMouseAng = 0, startRulerDeg = 0;
    hEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      rotatingRuler = true;
      startMouseAng = Math.atan2(e.clientY - state.ruler.cy, e.clientX - state.ruler.cx);
      startRulerDeg = state.ruler.angleDeg;
      try { hEl.setPointerCapture(e.pointerId); } catch (_) {}
    });
    hEl.addEventListener('pointermove', (e) => {
      if (!rotatingRuler) return;
      const curAng = Math.atan2(e.clientY - state.ruler.cy, e.clientX - state.ruler.cx);
      let deg = Math.round(startRulerDeg + ((curAng - startMouseAng) * 180) / Math.PI);
      while (deg <= -180) deg += 360;
      while (deg > 180) deg -= 360;
      state.ruler.angleDeg = deg;
      applyRulerTransform();
    });
    hEl.addEventListener('pointerup', () => { rotatingRuler = false; });
  });

  // ============================================================================
  // HỘP THOẠI 📲 CÀI APP LÊN MÀN HÌNH CHÍNH IPAD & KIỂM TRA 100% OFFLINE
  // ============================================================================
  const installModal = document.getElementById('ModalCaiDatIpad');
  let deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });
  document.getElementById('top-btn-install-pwa').addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          return;
        }
      } catch (_) {}
    }
    installModal.classList.remove('hidden');
  });
  document.getElementById('close-install-modal').addEventListener('click', () => installModal.classList.add('hidden'));
  document.getElementById('ok-install-modal').addEventListener('click', () => installModal.classList.add('hidden'));
  const forceSyncIpadBtn = document.getElementById('btn-force-sync-ipad');
  if (forceSyncIpadBtn) {
    forceSyncIpadBtn.addEventListener('click', async () => {
      forceSyncIpadBtn.disabled = true;
      forceSyncIpadBtn.textContent = '⏳ Đang đồng bộ bản mới...';
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch (_) {}
      const u = new URL(window.location.href);
      u.searchParams.set('sync', String(Date.now()));
      window.location.replace(u.toString());
    });
  }

  const copyrightModal = document.getElementById('ModalBanQuyen');
  if (copyrightModal) {
    const openCopyright = () => copyrightModal.classList.remove('hidden');
    const closeCopyright = () => copyrightModal.classList.add('hidden');
    const brandBtn = document.getElementById('btn-open-copyright');
    const topCopyrightBtn = document.getElementById('top-btn-copyright');
    const closeCopyrightBtn = document.getElementById('close-copyright-modal');
    const okCopyrightBtn = document.getElementById('ok-copyright-modal');
    if (brandBtn) brandBtn.addEventListener('click', openCopyright);
    if (topCopyrightBtn) topCopyrightBtn.addEventListener('click', openCopyright);
    if (closeCopyrightBtn) closeCopyrightBtn.addEventListener('click', closeCopyright);
    if (okCopyrightBtn) okCopyrightBtn.addEventListener('click', closeCopyright);
    copyrightModal.addEventListener('click', (e) => {
      if (e.target === copyrightModal) closeCopyright();
    });
  }

  // ============================================================================
  // KHO ĐỀ LUYỆN TẬP (VẬT LÝ 10-12, TOÁN 6-12, HÓA 10-12) (#ModalDeVatLy)
  // ============================================================================
  const deModal = document.getElementById('ModalDeVatLy');
  if (deModal) {
    const DE_SUBJECTS = {
      ly: {
        title: '📚 Kho Đề Vật lý 10 · 11 · 12 (Học sinh luyện tập trực tiếp)',
        label: 'Vật lý',
        folder: 'de_vat_ly',
        grades: ['10', '11', '12']
      },
      toan: {
        title: '📐 Kho Đề Toán 6 · 7 · 8 · 9 · 10 · 11 · 12 (Học sinh luyện tập trực tiếp)',
        label: 'Toán',
        folder: 'de_toan',
        grades: ['6', '7', '8', '9', '10', '11', '12']
      },
      hoa: {
        title: '🧪 Kho Đề Hóa học 10 · 11 · 12 (Học sinh luyện tập trực tiếp)',
        label: 'Hóa học',
        shortLabel: '🧪 Hóa',
        folder: 'de_hoa',
        grades: ['10', '11', '12']
      },
      sinh: {
        title: '🧬 Kho Đề Sinh học 10 · 11 · 12 (Học sinh luyện tập trực tiếp)',
        label: 'Sinh học',
        shortLabel: '🧬 Sinh',
        folder: 'de_sinh',
        grades: ['10', '11', '12']
      },
      anh: {
        title: '🇬🇧 Kho Đề Tiếng Anh 6 · 7 · 8 · 9 · 10 · 11 · 12 (Học sinh luyện tập trực tiếp)',
        label: 'Tiếng Anh',
        shortLabel: '🇬🇧 Anh',
        folder: 'de_anh',
        grades: ['6', '7', '8', '9', '10', '11', '12']
      }
    };
    let deSubjectKey = 'ly';
    let deCatalog = { grades: {} };
    let deActiveGrade = '10';
    const deTitleEl = document.getElementById('de-modal-title');
    const deSubjectTabsEl = document.getElementById('DeSubjectTabs');
    const deTabsEl = document.getElementById('DeGradeTabs');
    const deListEl = document.getElementById('DeExamList');
    const deSearchEl = document.getElementById('de-search-input');

    const SUBJECT_ORDER = ['toan', 'ly', 'hoa', 'sinh', 'anh'];
    const SUBJECT_SHORT = {
      toan: '📐 Toán',
      ly: '📚 Lý',
      hoa: '🧪 Hóa',
      sinh: '🧬 Sinh',
      anh: '🇬🇧 Anh'
    };

    function renderDeSubjectTabs() {
      if (!deSubjectTabsEl) return;
      deSubjectTabsEl.innerHTML = '';
      for (const sk of SUBJECT_ORDER) {
        if (!DE_SUBJECTS[sk]) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `de-tab${sk === deSubjectKey ? ' active' : ''}`;
        btn.textContent = SUBJECT_SHORT[sk] || DE_SUBJECTS[sk].label;
        btn.addEventListener('click', () => {
          if (sk !== deSubjectKey) openSubjectExamsModal(sk);
        });
        deSubjectTabsEl.appendChild(btn);
      }
    }

    function renderDeTabs() {
      if (!deTabsEl) return;
      const cfg = DE_SUBJECTS[deSubjectKey];
      deTabsEl.innerHTML = '';
      for (const g of cfg.grades) {
        const cnt = (deCatalog.grades && deCatalog.grades[g]) ? deCatalog.grades[g].length : 0;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `de-tab${g === deActiveGrade ? ' active' : ''}`;
        btn.dataset.grade = g;
        btn.innerHTML = `${cfg.label} ${g} <span class="de-cnt">${cnt}</span>`;
        btn.addEventListener('click', () => {
          deActiveGrade = g;
          renderDeTabs();
          renderDeList();
        });
        deTabsEl.appendChild(btn);
      }
    }

    const DE_STATS_KEY = 'nkpdf_exam_stats_v1';
    function loadExamStats() {
      try {
        return JSON.parse(localStorage.getItem(DE_STATS_KEY) || '{}') || {};
      } catch (_) {
        return {};
      }
    }
    function getExamKey(it) {
      return (it && (it.url || it.fileName || it.title)) || '';
    }

    function renderDeList() {
      if (!deListEl) return;
      const cfg = DE_SUBJECTS[deSubjectKey];
      const q = (deSearchEl && deSearchEl.value ? deSearchEl.value : '').trim().toLowerCase();
      const rawItems = (deCatalog.grades && deCatalog.grades[deActiveGrade]) || [];
      const statsMap = loadExamStats();
      const submittedCount = rawItems.filter((it) => (statsMap[getExamKey(it)]?.attempts || 0) > 0).length;
      const totalAttempts = rawItems.reduce((acc, it) => acc + (statsMap[getExamKey(it)]?.attempts || 0), 0);
      if (deTitleEl) {
        deTitleEl.textContent = `${cfg.title} — Đã nộp: ${submittedCount}/${rawItems.length} đề (${totalAttempts} lượt)`;
      }
      const items = q
        ? rawItems.filter((it) => (`${it.title} ${it.topic || ''}`).toLowerCase().includes(q))
        : rawItems;

      deListEl.innerHTML = '';
      if (!items.length) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'de-empty';
        emptyDiv.innerHTML = rawItems.length
          ? 'Không tìm thấy đề phù hợp với từ khóa.'
          : `Chưa có file PDF nào trong mục <b>${cfg.label} ${deActiveGrade}</b>.<br/>Thầy chỉ cần chép các file PDF vào thư mục <code>nkpdf_dev/ipad_pwa/${cfg.folder}/lop_${deActiveGrade}/</code> rồi chạy cập nhật web là danh sách đề sẽ tự hiện tại đây!`;
        deListEl.appendChild(emptyDiv);
        return;
      }

      for (const it of items) {
        const row = document.createElement('div');
        row.className = 'de-item';
        const meta = document.createElement('div');
        meta.className = 'de-item-meta';
        const titleEl = document.createElement('div');
        titleEl.className = 'de-item-title';
        titleEl.textContent = `📄 ${it.title}`;
        if (it.answersUrl || it.hdgUrl) {
          const badge = document.createElement('span');
          badge.className = 'de-badge-ans';
          badge.textContent = it.answersUrl && it.hdgUrl ? '✅ Đáp án & HDG' : (it.answersUrl ? '✅ Có đáp án' : '📖 Có HDG');
          titleEl.appendChild(badge);
        }
        const st = statsMap[getExamKey(it)];
        const att = st && st.attempts ? st.attempts : 0;
        const statBadge = document.createElement('span');
        statBadge.className = `de-badge-stat${att > 0 ? ' done' : ''}`;
        if (att > 0) {
          const bestTxt = typeof st.bestScore === 'number' ? st.bestScore.toFixed(2).replace('.', ',') : '';
          statBadge.textContent = bestTxt ? `📝 Đã nộp ${att} lượt • Cao nhất: ${bestTxt}` : `📝 Đã nộp ${att} lượt`;
        } else {
          statBadge.textContent = 'Chưa nộp';
        }
        titleEl.appendChild(statBadge);
        const subEl = document.createElement('div');
        subEl.className = 'de-item-sub';
        subEl.textContent = [it.topic ? `Chuyên đề: ${it.topic}` : `${cfg.label} ${deActiveGrade}`, it.sizeKb ? `${it.sizeKb} KB` : ''].filter(Boolean).join(' • ');
        meta.appendChild(titleEl);
        meta.appendChild(subEl);

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'mbtn primary';
        openBtn.textContent = '✏️ Làm bài';
        openBtn.addEventListener('click', async () => {
          openBtn.disabled = true;
          openBtn.textContent = '⏳ Đang tải...';
          try {
            const resp = await fetch(it.url);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const buf = await resp.arrayBuffer();
            if (state.mode === 'board') openBangXanh(false);
            await loadPdfBytes(new Uint8Array(buf), it.fileName || `${it.title}.pdf`);
            if (typeof window.nkSetActiveExam === 'function') {
              window.nkSetActiveExam(it);
            }
            deModal.classList.add('hidden');
            notify(`📚 Đã mở đề: ${it.title}`);
          } catch (err) {
            notify('Không tải được đề PDF: ' + (err && err.message ? err.message : err));
          } finally {
            openBtn.disabled = false;
            openBtn.textContent = '✏️ Làm bài';
          }
        });

        row.appendChild(meta);
        row.appendChild(openBtn);
        deListEl.appendChild(row);
      }
    }

    async function openSubjectExamsModal(subjectKey) {
      deSubjectKey = DE_SUBJECTS[subjectKey] ? subjectKey : 'ly';
      const cfg = DE_SUBJECTS[deSubjectKey];
      deActiveGrade = cfg.grades[0];
      deCatalog = { grades: {} };
      if (deTitleEl) deTitleEl.textContent = cfg.title;
      if (deSearchEl) deSearchEl.value = '';
      deModal.classList.remove('hidden');
      renderDeSubjectTabs();
      renderDeTabs();
      renderDeList();
      try {
        const resp = await fetch(`./${cfg.folder}/catalog.json`, { cache: 'no-cache' });
        if (resp.ok) deCatalog = await resp.json();
      } catch (_) {}
      renderDeSubjectTabs();
      renderDeTabs();
      renderDeList();
    }

    if (deSearchEl) deSearchEl.addEventListener('input', renderDeList);

    const bindDeOpen = (id, subj) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => openSubjectExamsModal(subj));
    };
    bindDeOpen('top-btn-de-vat-ly', 'ly');
    bindDeOpen('rb-de-vat-ly', 'ly');
    bindDeOpen('top-btn-de-toan', 'toan');
    bindDeOpen('rb-de-toan', 'toan');
    bindDeOpen('top-btn-de-hoa', 'hoa');
    bindDeOpen('rb-de-hoa', 'hoa');
    bindDeOpen('top-btn-de-sinh', 'sinh');
    bindDeOpen('rb-de-sinh', 'sinh');
    bindDeOpen('top-btn-de-anh', 'anh');
    bindDeOpen('rb-de-anh', 'anh');

    const closeDeBtn = document.getElementById('close-de-modal');
    const okDeBtn = document.getElementById('ok-de-modal');
    const openLocalDeBtn = document.getElementById('de-btn-open-local');
    if (closeDeBtn) closeDeBtn.addEventListener('click', () => deModal.classList.add('hidden'));
    if (okDeBtn) okDeBtn.addEventListener('click', () => deModal.classList.add('hidden'));
    if (openLocalDeBtn) openLocalDeBtn.addEventListener('click', () => {
      deModal.classList.add('hidden');
      if (fileInput) fileInput.click();
    });
    deModal.addEventListener('click', (e) => {
      if (e.target === deModal) deModal.classList.add('hidden');
    });
  }

  // ============================================================================
  // PHIẾU TRẢ LỜI & CHẤM ĐIỂM TỰ ĐỘNG (NÂNG CAO / HẠ THẤP ĐỂ XEM ĐỀ)
  // ============================================================================
  const msHandBtn = document.getElementById('ms-dock-hand');
  const msGridBtn = document.getElementById('ms-dock-grid');
  const msFitBtn = document.getElementById('ms-dock-fit');
  const msBar = document.getElementById('mobile-student-bar');
  const msDock = document.getElementById('mobile-student-dock');
  const topStudentBtn = document.getElementById('top-btn-student-mode');
  const msFullBtn = document.getElementById('ms-btn-full');
  const msExamsBtn = document.getElementById('ms-btn-exams');
  const msDownloadBtn = document.getElementById('ms-btn-download');
  let msManualOverride = null;

  function syncMobileDockPlacement() {
    if (!msBar || !msDock) return;
    const isWide = window.innerWidth >= 760;
    if (isWide) {
      const rightBox = msBar.querySelector('.ms-bar-right');
      if (msDock.parentElement !== msBar) {
        msBar.insertBefore(msDock, rightBox || null);
      }
      msDock.classList.add('in-top-bar');
    } else {
      if (msDock.parentElement !== document.body) {
        const toast = document.getElementById('ToastBanner');
        document.body.insertBefore(msDock, toast || null);
      }
      msDock.classList.remove('in-top-bar');
    }
  }
  window.addEventListener('resize', syncMobileDockPlacement);
  window.addEventListener('orientationchange', () => setTimeout(syncMobileDockPlacement, 80));

  function setMobileStudentMode(on) {
    const enabled = Boolean(on);
    document.body.classList.toggle('mobile-student-mode', enabled);
    syncMobileDockPlacement();
    if (msBar) msBar.classList.toggle('hidden', !enabled);
    if (msDock) msDock.classList.toggle('hidden', !enabled);
    if (topStudentBtn) topStudentBtn.classList.toggle('active', enabled);
    if (enabled) {
      if (state.mode === 'board' && typeof openBangXanh === 'function') openBangXanh(false);
      setTool('tay');
      setTimeout(() => { if (typeof fitWidth === 'function') fitWidth(); }, 80);
    } else {
      setTool('but');
    }
  }
  if (topStudentBtn) {
    topStudentBtn.addEventListener('click', () => {
      const next = !document.body.classList.contains('mobile-student-mode');
      msManualOverride = next;
      setMobileStudentMode(next);
    });
  }
  if (msFullBtn) {
    msFullBtn.addEventListener('click', () => {
      msManualOverride = false;
      setMobileStudentMode(false);
    });
  }
  if (msExamsBtn) {
    msExamsBtn.addEventListener('click', () => {
      document.getElementById('top-btn-de-vat-ly')?.click();
    });
  }

  // ============================================================================
  // KHO VIDEO BÀI GIẢNG VẬT LÍ 10 · 11 · 12 (#ModalVideoLy)
  // ============================================================================
  const videoModal = document.getElementById('ModalVideoLy');
  const msVideoBtn = document.getElementById('ms-btn-video');
  if (videoModal) {
    const videoGradeTabsEl = document.getElementById('VideoGradeTabs');
    const videoListEl = document.getElementById('VideoLessonList');
    const videoSearchEl = document.getElementById('video-search-input');
    const playerPanel = document.getElementById('VideoPlayerPanel');
    const playerTitle = document.getElementById('video-player-title');
    const playerEl = document.getElementById('video-ly-player');
    const prevBtn = document.getElementById('video-btn-prev');
    const nextBtn = document.getElementById('video-btn-next');
    const toggleFullBtn = document.getElementById('video-btn-toggle-full');
    const hidePlayerBtn = document.getElementById('video-btn-hide-player');

    let videoCatalog = { grades: { '10': [], '11': [], '12': [] } };
    let videoActiveGrade = '11';
    let videoFlatPlaylist = [];
    let videoCurrentIdx = -1;
    let videoIsFullscreen = false;

    const GRADE_INFO = {
      '10': { label: '⚡ Vật lí 10', hint: 'Chuyển động cơ, Động lực học, Công & Năng lượng (SGK KNTT)' },
      '11': { label: '🌊 Vật lí 11', hint: 'Chương 1: Dao động & Chương 2: Sóng (SGK KNTT)' },
      '12': { label: '🔥 Vật lí 12', hint: 'Vật lí nhiệt, Khí lí tưởng, Từ trường & Hạt nhân (SGK KNTT)' }
    };

    function setVideoFullscreen(on) {
      videoIsFullscreen = Boolean(on);
      if (playerPanel) playerPanel.classList.toggle('video-fullscreen', videoIsFullscreen);
      if (toggleFullBtn) {
        toggleFullBtn.textContent = videoIsFullscreen ? '🗗 Tắt Full' : '⛶ Full màn hình';
      }
    }

    function stopVideoPlayer(hidePanel = true) {
      if (playerEl) {
        try { playerEl.pause(); } catch (_) {}
      }
      setVideoFullscreen(false);
      if (hidePanel && playerPanel) playerPanel.classList.add('hidden');
    }

    function playVideoAt(idx) {
      if (idx < 0 || idx >= videoFlatPlaylist.length) return;
      videoCurrentIdx = idx;
      const ep = videoFlatPlaylist[idx];
      if (playerTitle) playerTitle.textContent = `▶ ${ep.title}`;
      if (playerPanel) playerPanel.classList.remove('hidden');
      setVideoFullscreen(true);
      if (playerEl) {
        playerEl.src = ep.url;
        playerEl.play().catch(() => {});
      }
      if (prevBtn) prevBtn.disabled = idx <= 0;
      if (nextBtn) nextBtn.disabled = idx >= videoFlatPlaylist.length - 1;
      renderVideoList(false);
    }

    function renderVideoTabs() {
      if (!videoGradeTabsEl) return;
      videoGradeTabsEl.innerHTML = '';
      for (const g of ['10', '11', '12']) {
        const chaps = (videoCatalog.grades && videoCatalog.grades[g]) || [];
        const cnt = chaps.reduce((acc, c) => acc + (c.items ? c.items.length : 0), 0);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `de-tab${g === videoActiveGrade ? ' active' : ''}`;
        btn.innerHTML = `${GRADE_INFO[g].label} <span class="de-cnt">${cnt}</span>`;
        btn.addEventListener('click', () => {
          videoActiveGrade = g;
          renderVideoTabs();
          renderVideoList(true);
        });
        videoGradeTabsEl.appendChild(btn);
      }
    }

    function renderVideoList(rebuildPlaylist = true) {
      if (!videoListEl) return;
      const q = (videoSearchEl?.value || '').trim().toLowerCase();
      const chaps = (videoCatalog.grades && videoCatalog.grades[videoActiveGrade]) || [];
      if (rebuildPlaylist) {
        videoFlatPlaylist = [];
        for (const ch of chaps) {
          for (const it of (ch.items || [])) {
            videoFlatPlaylist.push({ ...it, chapterTitle: ch.title });
          }
        }
      }
      videoListEl.innerHTML = '';
      let matchedTotal = 0;
      for (const ch of chaps) {
        const filtered = (ch.items || []).filter((it) => {
          if (!q) return true;
          return (it.title || '').toLowerCase().includes(q) || (ch.title || '').toLowerCase().includes(q);
        });
        if (!filtered.length) continue;
        matchedTotal += filtered.length;

        const box = document.createElement('div');
        box.className = 'video-chapter';
        const head = document.createElement('button');
        head.type = 'button';
        head.className = 'video-chapter-head';
        head.innerHTML = `<span>📂 ${ch.title}</span><span>${filtered.length} tập</span>`;
        const itemsWrap = document.createElement('div');
        itemsWrap.className = 'video-chapter-items';
        head.addEventListener('click', () => itemsWrap.classList.toggle('hidden'));

        for (const it of filtered) {
          const flatIdx = videoFlatPlaylist.findIndex((p) => p.url === it.url);
          const epBtn = document.createElement('button');
          epBtn.type = 'button';
          epBtn.className = `video-ep-btn${flatIdx === videoCurrentIdx ? ' active' : ''}`;
          epBtn.innerHTML = `<span>🎬 ${it.title}</span><span class="video-ep-meta">${it.duration || '00:55'} • ${it.sizeMb || ''} MB</span>`;
          epBtn.addEventListener('click', () => playVideoAt(flatIdx));
          itemsWrap.appendChild(epBtn);
        }
        box.appendChild(head);
        box.appendChild(itemsWrap);
        videoListEl.appendChild(box);
      }

      if (matchedTotal === 0) {
        const empty = document.createElement('div');
        empty.className = 'video-empty-box';
        const info = GRADE_INFO[videoActiveGrade];
        empty.innerHTML = q
          ? `Không tìm thấy video phù hợp với từ khóa "<b>${q}</b>" ở ${info.label}.`
          : `<b>${info.label}</b>: ${info.hint}<br>⏳ <i>Kho video khối ${videoActiveGrade} đang được Thầy Ngọc tiếp tục dựng và cập nhật!</i>`;
        videoListEl.appendChild(empty);
      }
    }

    async function openVideoLyModal() {
      videoModal.classList.remove('hidden');
      try {
        const resp = await fetch(`./video_ly/catalog.json?t=${Date.now()}`);
        if (resp.ok) {
          videoCatalog = await resp.json();
        }
      } catch (_) {}
      const cnt11 = ((videoCatalog.grades && videoCatalog.grades['11']) || []).reduce((a, c) => a + (c.items?.length || 0), 0);
      if (cnt11 > 0 && !videoFlatPlaylist.length) videoActiveGrade = '11';
      renderVideoTabs();
      renderVideoList(true);
    }

    if (msVideoBtn) msVideoBtn.addEventListener('click', openVideoLyModal);
    if (videoSearchEl) videoSearchEl.addEventListener('input', () => renderVideoList(false));
    if (prevBtn) prevBtn.addEventListener('click', () => playVideoAt(videoCurrentIdx - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => playVideoAt(videoCurrentIdx + 1));
    if (toggleFullBtn) toggleFullBtn.addEventListener('click', () => setVideoFullscreen(!videoIsFullscreen));
    if (hidePlayerBtn) hidePlayerBtn.addEventListener('click', () => stopVideoPlayer(true));

    const closeVideo = () => {
      stopVideoPlayer(false);
      videoModal.classList.add('hidden');
    };
    document.getElementById('close-video-modal')?.addEventListener('click', closeVideo);
    document.getElementById('ok-video-modal')?.addEventListener('click', closeVideo);
    videoModal.addEventListener('click', (e) => {
      if (e.target === videoModal) closeVideo();
    });
  }
  if (msDownloadBtn) msDownloadBtn.addEventListener('click', saveAnnotatedPdf);

  const checkAutoPhoneMode = () => {
    if (activeWorkspace === 'rubik') return;
    if (msManualOverride !== null) return;
    const isPhone = window.innerWidth <= 680;
    const cur = document.body.classList.contains('mobile-student-mode');
    if (isPhone !== cur) setMobileStudentMode(isPhone);
  };
  checkAutoPhoneMode();
  window.addEventListener('resize', checkAutoPhoneMode);

  if (msHandBtn) msHandBtn.addEventListener('click', () => setTool('tay'));
  if (msGridBtn) msGridBtn.addEventListener('click', togglePdfGrid);
  if (msFitBtn) msFitBtn.addEventListener('click', fitWidth);

  const ansToggleBtn = document.getElementById('AnswerSheetToggleBtn');
  const msSubmitBtn = document.getElementById('ms-dock-submit');
  const ansDrawer = document.getElementById('AnswerSheetDrawer');
  const ansDragHandle = document.getElementById('ans-drag-handle');
  const ansHeightUpBtn = document.getElementById('ans-height-up');
  const ansHeightDownBtn = document.getElementById('ans-height-down');
  const ansCloseBtn = document.getElementById('close-answer-drawer');
  const ansTitleEl = document.getElementById('ans-drawer-title');
  const ansScoreBanner = document.getElementById('ans-score-banner');
  const ansBodyEl = document.getElementById('AnswerSheetBody');
  const ansGradeBtn = document.getElementById('btn-grade-answers');
  const ansHdgBtn = document.getElementById('btn-open-hdg');
  const ansResetBtn = document.getElementById('btn-reset-answers');

  let activeExamItem = null;
  let activeExamKey = null;
  let studentAnswers = { part1: [], part2: [], part3: [] };

  const setAnsDrawerHeight = (pxOrVh) => {
    if (!ansDrawer) return;
    ansDrawer.style.height = typeof pxOrVh === 'number' ? `${Math.max(120, Math.min(Math.round(window.innerHeight * 0.88), pxOrVh))}px` : pxOrVh;
  };
  if (ansHeightUpBtn) ansHeightUpBtn.addEventListener('click', () => setAnsDrawerHeight('68vh'));
  if (ansHeightDownBtn) ansHeightDownBtn.addEventListener('click', () => setAnsDrawerHeight('34vh'));
  if (ansCloseBtn) ansCloseBtn.addEventListener('click', () => ansDrawer && ansDrawer.classList.add('hidden'));
  const toggleAnsDrawer = () => {
    if (!ansDrawer) return;
    ansDrawer.classList.toggle('hidden');
  };
  if (ansToggleBtn) ansToggleBtn.addEventListener('click', toggleAnsDrawer);
  if (msSubmitBtn) msSubmitBtn.addEventListener('click', toggleAnsDrawer);
  if (ansDragHandle && ansDrawer) {
    let draggingAns = false, startY = 0, startH = 0;
    ansDragHandle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      draggingAns = true;
      startY = e.clientY;
      startH = ansDrawer.getBoundingClientRect().height;
      try { ansDragHandle.setPointerCapture(e.pointerId); } catch (_) {}
    });
    ansDragHandle.addEventListener('pointermove', (e) => {
      if (!draggingAns) return;
      const dy = startY - e.clientY;
      setAnsDrawerHeight(startH + dy);
    });
    const endAnsDrag = () => { draggingAns = false; };
    ansDragHandle.addEventListener('pointerup', endAnsDrag);
    ansDragHandle.addEventListener('pointercancel', endAnsDrag);
  }

  function renderAnswerSheet(graded = false, revealAnswers = false) {
    if (!ansBodyEl || !activeExamKey) return;
    ansBodyEl.innerHTML = '';
    const p1 = Array.isArray(activeExamKey.part1) ? activeExamKey.part1 : [];
    const p2 = Array.isArray(activeExamKey.part2) ? activeExamKey.part2 : [];
    const p3 = Array.isArray(activeExamKey.part3) ? activeExamKey.part3 : [];

    if (p1.length) {
      const h = document.createElement('div');
      h.className = 'ans-part-title';
      h.textContent = `PHẦN I. Trắc nghiệm nhiều lựa chọn (${p1.length} câu)`;
      ansBodyEl.appendChild(h);
      p1.forEach((keyAns, idx) => {
        const row = document.createElement('div');
        const userAns = studentAnswers.part1[idx] || '';
        const isOk = graded && userAns === keyAns;
        row.className = 'ans-q-row' + (graded ? (isOk ? ' is-correct' : ' is-wrong') : '');
        const num = document.createElement('span');
        num.className = 'ans-q-num';
        num.textContent = `Câu ${idx + 1}`;
        row.appendChild(num);
        const opts = document.createElement('div');
        opts.className = 'ans-opts';
        ['A', 'B', 'C', 'D'].forEach((ch) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'ans-opt-btn' + (userAns === ch ? ' selected' : '') + (graded && revealAnswers && keyAns === ch ? ' ans-key' : '');
          b.textContent = ch;
          b.addEventListener('click', () => {
            studentAnswers.part1[idx] = studentAnswers.part1[idx] === ch ? '' : ch;
            renderAnswerSheet(false);
          });
          opts.appendChild(b);
        });
        row.appendChild(opts);
        ansBodyEl.appendChild(row);
      });
    }

    if (p2.length) {
      const h = document.createElement('div');
      h.className = 'ans-part-title';
      h.textContent = `PHẦN II. Đúng / Sai (${p2.length} câu)`;
      ansBodyEl.appendChild(h);
      p2.forEach((keyObj, idx) => {
        const card = document.createElement('div');
        card.className = 'ans-tf-card';
        const title = document.createElement('div');
        title.className = 'ans-q-num';
        title.textContent = `Câu ${idx + 1}`;
        card.appendChild(title);
        const uObj = studentAnswers.part2[idx] || (studentAnswers.part2[idx] = {});
        ['a', 'b', 'c', 'd'].forEach((sub) => {
          if (keyObj[sub] === undefined) return;
          const subRow = document.createElement('div');
          const uVal = uObj[sub];
          const ok = graded && uVal === keyObj[sub];
          subRow.className = 'ans-tf-sub' + (graded ? (ok ? ' is-correct' : ' is-wrong') : '');
          const lbl = document.createElement('span');
          lbl.textContent = `Ý ${sub})` + (graded && revealAnswers ? ` (ĐA: ${keyObj[sub] ? 'Đ' : 'S'})` : '');
          subRow.appendChild(lbl);
          const btns = document.createElement('div');
          btns.style.cssText = 'display:flex;gap:5px;';
          [{ v: true, t: 'Đúng' }, { v: false, t: 'Sai' }].forEach((opt) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'ans-tf-btn' + (uVal === opt.v ? ' selected' : '');
            b.textContent = opt.t;
            b.addEventListener('click', () => {
              uObj[sub] = uObj[sub] === opt.v ? undefined : opt.v;
              renderAnswerSheet(false);
            });
            btns.appendChild(b);
          });
          subRow.appendChild(btns);
          card.appendChild(subRow);
        });
        ansBodyEl.appendChild(card);
      });
    }

    if (p3.length) {
      const h = document.createElement('div');
      h.className = 'ans-part-title';
      h.textContent = `PHẦN III. Trả lời ngắn (${p3.length} câu)`;
      ansBodyEl.appendChild(h);
      const norm = (s) => String(s || '').trim().replace(/\s+/g, '').replace('.', ',');
      p3.forEach((keyVal, idx) => {
        const row = document.createElement('div');
        const uVal = studentAnswers.part3[idx] || '';
        const ok = graded && norm(uVal) === norm(keyVal);
        row.className = 'ans-q-row' + (graded ? (ok ? ' is-correct' : ' is-wrong') : '');
        const num = document.createElement('span');
        num.className = 'ans-q-num';
        num.textContent = `Câu ${idx + 1}` + (graded && revealAnswers ? ` (ĐA: ${keyVal})` : '');
        row.appendChild(num);
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'ans-short-input';
        inp.placeholder = 'Nhập đáp số...';
        inp.value = uVal;
        inp.addEventListener('input', () => { studentAnswers.part3[idx] = inp.value; });
        row.appendChild(inp);
        ansBodyEl.appendChild(row);
      });
    }
  }

  if (ansGradeBtn) {
    ansGradeBtn.addEventListener('click', () => {
      if (!activeExamKey) return;
      const p1 = Array.isArray(activeExamKey.part1) ? activeExamKey.part1 : [];
      const p2 = Array.isArray(activeExamKey.part2) ? activeExamKey.part2 : [];
      const p3 = Array.isArray(activeExamKey.part3) ? activeExamKey.part3 : [];
      let score = 0;
      p1.forEach((k, i) => { if (studentAnswers.part1[i] === k) score += 0.25; });
      const tfPts = [0, 0.1, 0.25, 0.5, 1.0];
      p2.forEach((kObj, i) => {
        const uObj = studentAnswers.part2[i] || {};
        let cnt = 0;
        ['a', 'b', 'c', 'd'].forEach((s) => { if (kObj[s] !== undefined && uObj[s] === kObj[s]) cnt++; });
        score += tfPts[Math.min(4, cnt)] || 0;
      });
      const norm = (s) => String(s || '').trim().replace(/\s+/g, '').replace('.', ',');
      p3.forEach((k, i) => { if (norm(studentAnswers.part3[i]) === norm(k)) score += 0.5; });
      const HDG_MIN_SCORE = 6.0;
      const passedHdg = score >= HDG_MIN_SCORE - 1e-9;
      // Ghi nhận số lượt làm & điểm cao nhất vào localStorage cho Kho Đề
      if (activeExamItem) {
        try {
          const k = (activeExamItem.url || activeExamItem.fileName || activeExamItem.title || '');
          if (k) {
            const allStats = JSON.parse(localStorage.getItem('nkpdf_exam_stats_v1') || '{}') || {};
            const prev = allStats[k] || { attempts: 0, bestScore: 0 };
            allStats[k] = {
              attempts: (prev.attempts || 0) + 1,
              bestScore: Math.max(typeof prev.bestScore === 'number' ? prev.bestScore : 0, score),
              lastScore: score,
              lastAt: Date.now()
            };
            localStorage.setItem('nkpdf_exam_stats_v1', JSON.stringify(allStats));
          }
        } catch (_) {}
      }
      const scoreText = score.toFixed(2).replace('.', ',');
      if (ansScoreBanner) {
        const msgHtml = passedHdg
          ? `<div style="margin-top:4px;font-weight:700;color:#15803d;">🎉 Chúc mừng! Em đạt từ 6,0 điểm trở lên — Đã mở khóa Hướng dẫn giải chi tiết.</div>`
          : `<div style="margin-top:4px;font-weight:700;color:#b45309;">🔒 Cần đạt từ 6,0 điểm trở lên mới được xem Hướng dẫn giải chi tiết. Em hãy xem lại các câu sai và bấm "🔄 Làm lại" nhé!</div>`;
        ansScoreBanner.innerHTML = `<div class="ans-score-big">🎯 Điểm: ${scoreText} / 10</div>${msgHtml}`;
        ansScoreBanner.style.background = passedHdg ? '#f0fdf4' : '#fffbeb';
        ansScoreBanner.style.borderColor = passedHdg ? '#bbf7d0' : '#fde68a';
        ansScoreBanner.classList.remove('hidden');
      }
      if (ansResetBtn) ansResetBtn.classList.remove('hidden');
      if (ansHdgBtn) {
        if (passedHdg && activeExamItem && activeExamItem.hdgUrl) {
          ansHdgBtn.classList.remove('hidden');
        } else {
          ansHdgBtn.classList.add('hidden');
        }
      }
      notify(passedHdg
        ? `🎉 Đạt ${scoreText}/10 điểm — Đã mở Hướng dẫn giải chi tiết!`
        : `🔒 Đạt ${scoreText}/10 điểm — Cần ≥ 6,0 điểm để xem Hướng dẫn giải!`);
      renderAnswerSheet(true, passedHdg);
    });
  }
  if (ansResetBtn) {
    ansResetBtn.addEventListener('click', () => {
      studentAnswers = { part1: [], part2: [], part3: [] };
      if (ansScoreBanner) ansScoreBanner.classList.add('hidden');
      renderAnswerSheet(false);
    });
  }
  if (ansHdgBtn) {
    ansHdgBtn.addEventListener('click', async () => {
      if (!activeExamItem || !activeExamItem.hdgUrl) return;
      try {
        const resp = await fetch(activeExamItem.hdgUrl);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const buf = await resp.arrayBuffer();
        await loadPdfBytes(new Uint8Array(buf), `${activeExamItem.title}_HDG.pdf`);
        notify('📖 Đã mở Hướng dẫn giải chi tiết!');
      } catch (err) {
        notify('Không mở được HDG: ' + (err && err.message ? err.message : err));
      }
    });
  }

  window.nkSetActiveExam = async function (it) {
    activeExamItem = it || null;
    activeExamKey = null;
    studentAnswers = { part1: [], part2: [], part3: [] };
    if (ansScoreBanner) ansScoreBanner.classList.add('hidden');
    if (ansResetBtn) ansResetBtn.classList.add('hidden');
    if (ansHdgBtn) ansHdgBtn.classList.add('hidden');
    if (!it || !it.answersUrl) {
      if (ansToggleBtn) ansToggleBtn.classList.add('hidden');
      if (msSubmitBtn) msSubmitBtn.classList.add('hidden');
      if (ansDrawer) ansDrawer.classList.add('hidden');
      return;
    }
    try {
      const resp = await fetch(it.answersUrl, { cache: 'no-cache' });
      if (!resp.ok) return;
      activeExamKey = await resp.json();
      if (ansTitleEl) ansTitleEl.textContent = `📝 Phiếu trả lời: ${it.title}`;
      renderAnswerSheet(false);
      if (ansToggleBtn) ansToggleBtn.classList.remove('hidden');
      if (msSubmitBtn) msSubmitBtn.classList.remove('hidden');
      if (ansDrawer) {
        setAnsDrawerHeight('40vh');
        ansDrawer.classList.remove('hidden');
      }
    } catch (_) {}
  };

  // ============================================================================
  // HỌC RUBIK WORKSPACE INTEGRATION (Phase 1)
  // ============================================================================
  const RUBIK_ENABLED =
    window.NKPDF_ENABLE_RUBIK !== false &&
    !new URLSearchParams(window.location.search).has('norubik') &&
    localStorage.getItem('nkpdf_disable_rubik') !== '1';

  const rubikWorkspaceEl = document.getElementById('RubikWorkspace');
  const rubikFrameEl = document.getElementById('rubik-frame');
  const topRubikBtn = document.getElementById('top-btn-rubik');
  const msRubikBtn = document.getElementById('ms-btn-rubik');

  if (!RUBIK_ENABLED) {
    if (topRubikBtn) topRubikBtn.classList.add('hidden');
    if (msRubikBtn) msRubikBtn.classList.add('hidden');
  } else if (rubikWorkspaceEl && rubikFrameEl) {
    let rubikLoaded = false;
    let rubikReady = false;
    let docSnapshot = null;

    function postToRubik(type, payload = {}) {
      if (!rubikFrameEl.contentWindow || !rubikReady) return;
      try {
        rubikFrameEl.contentWindow.postMessage({ type, payload }, window.location.origin);
      } catch (_) {}
    }

    function openRubikWorkspace() {
      if (activeWorkspace === 'rubik') return;
      cancelAllSurfaceActs();
      spacePanActive = false;
      isMultiTouch = false;

      docSnapshot = {
        mode: state.mode,
        bxVisible: bxWindow ? !bxWindow.classList.contains('hidden') : false,
        scrollTop: pdfScroll ? pdfScroll.scrollTop : 0,
        scrollLeft: pdfScroll ? pdfScroll.scrollLeft : 0,
        zoom: state.zoom,
        focusEl: document.activeElement,
      };

      activeWorkspace = 'rubik';
      document.body.classList.add('rubik-active');
      if (topRubikBtn) topRubikBtn.classList.add('active');
      if (msRubikBtn) msRubikBtn.classList.add('active');
      rubikWorkspaceEl.classList.remove('hidden');

      if (!rubikLoaded) {
        rubikLoaded = true;
        rubikFrameEl.src = './rubik/index.html?v=20270102.161920';
      } else if (rubikReady) {
        postToRubik('nkpdf:v1:activate', { fromMode: docSnapshot.mode });
      }
      setTimeout(() => {
        try { rubikFrameEl.focus(); } catch (_) {}
      }, 60);
    }

    function closeRubikWorkspace() {
      if (activeWorkspace !== 'rubik') return;
      postToRubik('nkpdf:v1:suspend', {});
      activeWorkspace = 'document';
      document.body.classList.remove('rubik-active');
      if (topRubikBtn) topRubikBtn.classList.remove('active');
      if (msRubikBtn) msRubikBtn.classList.remove('active');
      rubikWorkspaceEl.classList.add('hidden');

      if (docSnapshot) {
        state.mode = docSnapshot.mode;
        if (bxWindow) {
          bxWindow.classList.toggle('hidden', !docSnapshot.bxVisible);
        }
        requestAnimationFrame(() => {
          if (pdfScroll) {
            pdfScroll.scrollTop = docSnapshot.scrollTop;
            pdfScroll.scrollLeft = docSnapshot.scrollLeft;
          }
          if (docSnapshot.focusEl && typeof docSnapshot.focusEl.focus === 'function') {
            try { docSnapshot.focusEl.focus({ preventScroll: true }); } catch (_) {}
          }
        });
      }
    }

    window.addEventListener('message', (event) => {
      if (event.origin !== window.location.origin) return;
      if (!rubikFrameEl.contentWindow || event.source !== rubikFrameEl.contentWindow) return;
      const data = event.data;
      if (!data || typeof data.type !== 'string' || !data.type.startsWith('rubik:v1:')) return;

      if (data.type === 'rubik:v1:ready') {
        rubikReady = true;
        if (activeWorkspace === 'rubik') {
          postToRubik('nkpdf:v1:activate', { fromMode: docSnapshot?.mode || state.mode });
        }
      } else if (data.type === 'rubik:v1:request-close') {
        closeRubikWorkspace();
      }
    });

    if (topRubikBtn) {
      topRubikBtn.addEventListener('click', () => {
        if (activeWorkspace === 'rubik') closeRubikWorkspace();
        else openRubikWorkspace();
      });
    }
    if (msRubikBtn) {
      msRubikBtn.addEventListener('click', openRubikWorkspace);
    }
  }

  const msRefreshBtn = document.getElementById('ms-btn-refresh');
  if (msRefreshBtn) {
    msRefreshBtn.addEventListener('click', async () => {
      msRefreshBtn.disabled = true;
      msRefreshBtn.textContent = '⏳';
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.filter((k) => k.startsWith('nkpdf-')).map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update().catch(() => {})));
        }
      } catch (_) {}
      window.location.reload();
    });
  }

  window.nkExportSurfaceState = function (sid) {
    const targetSid = sid || activeSid();
    return JSON.stringify({
      schemaVersion: 1,
      sid: targetSid,
      annots: serializeAnnotList(state.annots[targetSid] || [])
    });
  };
  window.nkImportSurfaceState = function (jsonStr, sid) {
    const parsed = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
    const targetSid = sid || (parsed && parsed.sid) || activeSid();
    ensureStacks(targetSid);
    pushUndo(targetSid);
    state.annots[targetSid] = restoreAnnotList((parsed && parsed.annots) || []);
    state.selectedIndices = [];
    if (surfaces[targetSid]) {
      surfaces[targetSid].activeVertexHighlight = null;
      redrawActiveLayer(targetSid);
    }
    syncPhysCtrlPanelAfterListChange(targetSid);
    redrawSurface(targetSid);
    return state.annots[targetSid].length;
  };

  // Phase C1E: Controlled IndexedDB Session Autosave for Bảng xanh (non-blocking, safe fallback)
  let _idbSaveTimer = null;
  function scheduleBoardAutosave() {
    if (typeof NKMeasurementSerialization === 'undefined' || !NKMeasurementSerialization.saveBoardSessionIDB) return;
    if (_idbSaveTimer) clearTimeout(_idbSaveTimer);
    _idbSaveTimer = setTimeout(() => {
      _idbSaveTimer = null;
      const list = state.annots && state.annots.board ? state.annots.board : [];
      NKMeasurementSerialization.saveBoardSessionIDB(serializeAnnotList(list), { mode: 'board', sid: 'board' });
    }, 1200);
  }
  window.nkSaveSessionIDB = async function (sid = 'board') {
    if (typeof NKMeasurementSerialization === 'undefined') return false;
    const list = (state.annots && state.annots[sid]) || [];
    return NKMeasurementSerialization.saveBoardSessionIDB(serializeAnnotList(list), { mode: sid === 'board' ? 'board' : 'pdf', sid });
  };
  window.nkLoadSessionIDB = async function (sid = 'board') {
    if (typeof NKMeasurementSerialization === 'undefined') return null;
    const sess = await NKMeasurementSerialization.loadBoardSessionIDB(
      (k) => (typeof NKMeasurementLab !== 'undefined' ? NKMeasurementLab.getModel(k) : null)
    );
    if (sess && Array.isArray(sess.annots) && sess.annots.length > 0) {
      ensureStacks(sid);
      state.annots[sid] = restoreAnnotList(sess.annots);
      syncPhysCtrlPanelAfterListChange(sid);
      if (surfaces[sid]) redrawSurface(sid);
    }
    return sess;
  };
  window.addEventListener('pagehide', () => {
    try {
      const list = state.annots && state.annots.board ? state.annots.board : [];
      if (list.length > 0 && typeof NKMeasurementSerialization !== 'undefined') {
        NKMeasurementSerialization.saveBoardSessionIDB(serializeAnnotList(list), { mode: 'board', sid: 'board' });
      }
    } catch (_) {}
  });
  // Hook board edits gently when user commits undo on board
  const _origPushUndoForIdb = pushUndo;
  pushUndo = function (sid) {
    _origPushUndoForIdb(sid);
    if (sid === 'board') scheduleBoardAutosave();
  };
  // Non-destructive initial restore if board is empty and a previous autosave exists
  setTimeout(async () => {
    try {
      if (state.annots && (!state.annots.board || state.annots.board.length === 0)) {
        const sess = await NKMeasurementSerialization?.loadBoardSessionIDB(
          (k) => (typeof NKMeasurementLab !== 'undefined' ? NKMeasurementLab.getModel(k) : null)
        );
        if (sess && Array.isArray(sess.annots) && sess.annots.length > 0 && (!state.annots.board || state.annots.board.length === 0)) {
          state.annots.board = restoreAnnotList(sess.annots);
          if (surfaces.board) redrawSurface('board');
        }
      }
    } catch (_) {}
  }, 400);
})();