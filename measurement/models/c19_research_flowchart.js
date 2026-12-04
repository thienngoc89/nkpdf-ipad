/**
 * NKPdf Measurement Model C19 — Sơ đồ khối phương pháp nghiên cứu (Hình 1.8 & Hình 1.10 SGK)
 * Reusable interactive Flowchart Builder across all subjects:
 *  - 2 one-tap SGK VL10 KNTT templates: Phương pháp thực nghiệm (H.1.8) & Phương pháp mô hình (H.1.10).
 *  - Direct node dragging on canvas (edge arrows clip automatically to node borders; feedback edges route via curved Bézier).
 *  - Add / Edit / Recolor / Delete nodes (with automatic orphan-edge cleanup!).
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('../core.js') : null),
    (root && root.NKMeasurementTransform) || (typeof require === 'function' ? require('../transform.js') : null),
    (root && root.NKMeasCompGuideLines) || (typeof require === 'function' ? require('../components/guide_lines.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.NKMeasurementModels = root.NKMeasurementModels || {};
    root.NKMeasurementModels.c19_research_flowchart = api;
    root.NKMeasurementModels.vl10_meas_c19 = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Transform, Guide) {
  'use strict';

  const NODE_COLORS = ['#1D4ED8', '#0284C7', '#0F766E', '#D97706', '#7C3AED', '#DC2626'];

  function makeTemplate(templateId) {
    if (templateId === 'model') {
      return {
        template: 'model',
        title: 'SƠ ĐỒ PHƯƠNG PHÁP MÔ HÌNH (HÌNH 1.10 SGK)',
        selectedNodeId: 'm1',
        nodes: [
          { id: 'm1', text: '1. Xác định đối tượng cần mô hình hóa', x: 0.50, y: 0.14, color: '#1D4ED8' },
          { id: 'm2', text: '2. Xây dựng mô hình giả thuyết', x: 0.50, y: 0.34, color: '#0284C7' },
          { id: 'm3', text: '3. Kiểm tra sự phù hợp của mô hình', x: 0.50, y: 0.55, color: '#D97706' },
          { id: 'm4', text: '4. Điều chỉnh mô hình', x: 0.25, y: 0.78, color: '#DC2626' },
          { id: 'm5', text: '5. Kết luận & Ứng dụng', x: 0.75, y: 0.78, color: '#0F766E' }
        ],
        edges: [
          { from: 'm1', to: 'm2', label: '' },
          { from: 'm2', to: 'm3', label: '' },
          { from: 'm3', to: 'm4', label: 'Chưa đúng' },
          { from: 'm4', to: 'm2', label: 'Sửa lại', feedback: true },
          { from: 'm3', to: 'm5', label: 'Phù hợp' }
        ]
      };
    }
    // Default: Phương pháp thực nghiệm (Hình 1.8 SGK)
    return {
      template: 'experimental',
      title: 'SƠ ĐỒ PHƯƠNG PHÁP THỰC NGHIỆM (HÌNH 1.8 SGK)',
      selectedNodeId: 'e1',
      nodes: [
        { id: 'e1', text: '1. Xác định vấn đề cần nghiên cứu', x: 0.44, y: 0.13, color: '#1D4ED8' },
        { id: 'e2', text: '2. Quan sát, thu thập thông tin', x: 0.44, y: 0.31, color: '#0284C7' },
        { id: 'e3', text: '3. Đưa ra dự đoán (Giả thuyết)', x: 0.44, y: 0.49, color: '#7C3AED' },
        { id: 'e4', text: '4. Thí nghiệm kiểm tra dự đoán', x: 0.44, y: 0.67, color: '#D97706' },
        { id: 'e5', text: '5. Kết luận (Rút ra quy luật / ĐL)', x: 0.44, y: 0.86, color: '#0F766E' }
      ],
      edges: [
        { from: 'e1', to: 'e2', label: '' },
        { from: 'e2', to: 'e3', label: '' },
        { from: 'e3', to: 'e4', label: '' },
        { from: 'e4', to: 'e5', label: 'Đúng' },
        { from: 'e4', to: 'e3', label: 'Sai → Điều chỉnh', feedback: true },
        { from: 'e5', to: 'e1', label: 'Vấn đề mới', feedback: true }
      ]
    };
  }

  const CONTROL_SCHEMA = [
    { id: 'templates', label: 'Mẫu chuẩn SGK 1 chạm (Hình 1.8 · Hình 1.10)', defaultBasic: true },
    { id: 'edit_node', label: 'Sửa chữ, đổi màu, thêm/xóa ô đang chọn', defaultBasic: true },
    { id: 'edit_edges', label: 'Thêm / Xóa mũi tên liên kết giữa các ô', defaultBasic: false }
  ];

  function validateParams(raw) {
    const base = makeTemplate(raw && raw.template === 'model' ? 'model' : 'experimental');
    if (!raw || typeof raw !== 'object') return base;
    const nodes = Array.isArray(raw.nodes) && raw.nodes.length > 0
      ? raw.nodes.slice(0, 12).map((n, idx) => ({
          id: String(n.id || `n${idx + 1}`),
          text: String(n.text || `Bước ${idx + 1}`).slice(0, 64),
          x: Core.clamp(Core.safeNum(n.x, 0.5), 0.12, 0.88),
          y: Core.clamp(Core.safeNum(n.y, 0.15 + idx * 0.15), 0.10, 0.90),
          color: n.color || NODE_COLORS[idx % NODE_COLORS.length]
        }))
      : base.nodes;
    const validIds = new Set(nodes.map((n) => n.id));
    const edges = Array.isArray(raw.edges)
      ? raw.edges.filter((e) => e && validIds.has(e.from) && validIds.has(e.to) && e.from !== e.to).map((e) => ({
          from: String(e.from),
          to: String(e.to),
          label: String(e.label || '').slice(0, 24),
          feedback: Boolean(e.feedback)
        }))
      : base.edges.filter((e) => validIds.has(e.from) && validIds.has(e.to));
    const sel = validIds.has(raw.selectedNodeId) ? raw.selectedNodeId : nodes[0].id;
    return {
      template: raw.template === 'model' ? 'model' : 'experimental',
      title: String(raw.title || base.title).slice(0, 64),
      selectedNodeId: sel,
      nodes,
      edges
    };
  }

  /** Pure helper: deletes a node and removes ALL orphan edges referencing it. */
  function deleteNode(rawParams, nodeId) {
    const p = validateParams(rawParams);
    if (p.nodes.length <= 1) return p;
    const nodes = p.nodes.filter((n) => n.id !== nodeId);
    const ids = new Set(nodes.map((n) => n.id));
    const edges = p.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
    return validateParams({ ...p, nodes, edges, selectedNodeId: nodes[0].id });
  }

  function addNode(rawParams, text) {
    const p = validateParams(rawParams);
    if (p.nodes.length >= 12) return p;
    const id = `n${Date.now().toString(36).slice(-4)}${p.nodes.length + 1}`;
    const prev = p.nodes[p.nodes.length - 1];
    const ny = Core.clamp((prev ? prev.y : 0.2) + 0.14, 0.15, 0.88);
    const nx = Core.clamp((prev ? prev.x : 0.5) + (prev && prev.y > 0.78 ? 0.25 : 0), 0.18, 0.82);
    const node = { id, text: text || `Bước ${p.nodes.length + 1}`, x: nx, y: ny, color: NODE_COLORS[p.nodes.length % NODE_COLORS.length] };
    const edges = prev ? [...p.edges, { from: prev.id, to: id, label: '', feedback: false }] : p.edges.slice();
    return validateParams({ ...p, nodes: [...p.nodes, node], edges, selectedNodeId: id });
  }

  function createDefaultState(cx, cy, style) {
    const w = 520;
    const h = 420;
    return {
      type: 'measurement_lab',
      isMeasurementLab: true,
      schemaVersion: 1,
      modelKey: 'c19_research_flowchart',
      shapeId: 'vl10_meas_c19',
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w, h,
      angle: 0,
      allowRotate: true,
      minW: 320,
      minH: 260,
      teachMode: 'explain',
      layers: { showReading: true, showRangeDiv: true, showGuides: true, showFormula: true, showError: false },
      colorScheme: 'auto',
      color: (style && style.color) || '#FFFFFF',
      width: Math.max(1.6, (style && style.width) || 2.0),
      params: makeTemplate('experimental'),
      labelOffsets: {}
    };
  }

  function reset(obj) {
    Core.syncParamsInPlace(obj, validateParams, makeTemplate('experimental'), true);
    obj.angle = 0;
    obj.teachMode = 'explain';
  }

  function getNodeRects(obj, p) {
    const w = Math.max(320, obj.w || 520);
    const h = Math.max(260, obj.h || 420);
    const sc = Core.clamp(Math.min(w / 520, h / 420), 0.65, 1.8);
    const areaX = 18 * sc, areaY = 44 * sc, areaW = w - 36 * sc, areaH = h - 62 * sc;
    const boxWFull = Math.min(250 * sc, areaW * 0.54);
    const boxWHalf = Math.min(185 * sc, areaW * 0.42);
    const boxH = Math.max(32 * sc, Math.min(44 * sc, areaH * 0.125));
    const map = new Map();
    for (const n of p.nodes) {
      const hasSiblingSameRow = p.nodes.some((o) => o.id !== n.id && Math.abs(o.y - n.y) < 0.12);
      const bw = hasSiblingSameRow ? boxWHalf : boxWFull;
      const cx = Core.clamp(areaX + n.x * areaW, areaX + bw * 0.5 + 4 * sc, areaX + areaW - bw * 0.5 - 4 * sc);
      const cy = areaY + n.y * areaH;
      map.set(n.id, { ...n, cx, cy, x0: cx - bw * 0.5, y0: cy - boxH * 0.5, w: bw, h: boxH });
    }
    return { w, h, sc, areaX, areaY, areaW, areaH, map };
  }

  function rectEdgePoint(rc, tx, ty) {
    const dx = tx - rc.cx;
    const dy = ty - rc.cy;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return { x: rc.cx, y: rc.cy };
    const sx = Math.abs(dx) > 1e-6 ? (rc.w * 0.5) / Math.abs(dx) : Infinity;
    const sy = Math.abs(dy) > 1e-6 ? (rc.h * 0.5) / Math.abs(dy) : Infinity;
    const s = Math.min(sx, sy);
    return { x: rc.cx + dx * s, y: rc.cy + dy * s };
  }

  function drawArrowHead(ctx, x, y, ang, sc, color) {
    const sz = 7.5 * sc;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(ang - 0.45) * sz, y - Math.sin(ang - 0.45) * sz);
    ctx.lineTo(x - Math.cos(ang + 0.45) * sz, y - Math.sin(ang + 0.45) * sz);
    ctx.closePath();
    ctx.fill();
  }

  function draw(ctx, obj, theme) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const G = getNodeRects(obj, p);
    const th = theme || {};
    const isLight = Boolean(th.isLight);
    const hideLabels = obj.teachMode === 'exercise';

    ctx.save();
    // Outer frame
    Guide.drawRoundedRect(ctx, 8 * G.sc, 8 * G.sc, G.w - 16 * G.sc, G.h - 16 * G.sc, 12 * G.sc);
    ctx.fillStyle = th.bodyFill || (isLight ? '#FFFFFF' : 'rgba(15,23,42,0.86)');
    ctx.fill();
    ctx.lineWidth = 1.6 * G.sc;
    ctx.strokeStyle = th.bodyStroke || (isLight ? '#334155' : '#94A3B8');
    ctx.stroke();

    // Header
    ctx.fillStyle = th.accent || (isLight ? '#1D4ED8' : '#FACC15');
    ctx.font = `800 ${Math.round(12 * G.sc)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`🔀 ${p.title}`, 20 * G.sc, 26 * G.sc, G.w - 40 * G.sc);

    // 1. Draw Edges first (straight boundary-clipped or outside Bézier feedback arcs)
    let fbIdx = 0;
    for (const e of p.edges) {
      const a = G.map.get(e.from);
      const b = G.map.get(e.to);
      if (!a || !b) continue;
      const isBack = e.feedback || b.cy < a.cy - 10;
      const col = isBack ? (isLight ? '#DC2626' : '#F87171') : (th.primary || '#F8FAFC');
      ctx.strokeStyle = col;
      ctx.lineWidth = (isBack ? 1.8 : 2.1) * G.sc;
      ctx.setLineDash(isBack ? [5 * G.sc, 3 * G.sc] : []);

      if (isBack) {
        fbIdx++;
        const sideRight = a.cx <= G.w * 0.55;
        const startX = sideRight ? a.x0 + a.w : a.x0;
        const endX = sideRight ? b.x0 + b.w : b.x0;
        const ctrlX = sideRight
          ? Math.min(G.w - 22 * G.sc, Math.max(startX, endX) + (42 + fbIdx * 24) * G.sc)
          : Math.max(22 * G.sc, Math.min(startX, endX) - (42 + fbIdx * 24) * G.sc);
        ctx.beginPath();
        ctx.moveTo(startX, a.cy);
        ctx.bezierCurveTo(ctrlX, a.cy, ctrlX, b.cy, endX, b.cy);
        ctx.stroke();
        ctx.setLineDash([]);
        drawArrowHead(ctx, endX, b.cy, sideRight ? Math.PI : 0, G.sc, col);
        if (e.label) {
          ctx.fillStyle = col;
          ctx.font = `700 ${Math.round(9.5 * G.sc)}px "Be Vietnam Pro", sans-serif`;
          const midY = (a.cy + b.cy) * 0.5 + (fbIdx % 2 === 0 ? -12 * G.sc : 0);
          ctx.textAlign = sideRight ? 'right' : 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(e.label, sideRight ? ctrlX - 10 * G.sc : ctrlX + 10 * G.sc, midY);
        }
      } else {
        const p0 = rectEdgePoint(a, b.cx, b.cy);
        const p1 = rectEdgePoint(b, a.cx, a.cy);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.setLineDash([]);
        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        drawArrowHead(ctx, p1.x, p1.y, ang, G.sc, col);
        if (e.label) {
          ctx.fillStyle = th.accent || '#FACC15';
          ctx.font = `700 ${Math.round(9.5 * G.sc)}px "Be Vietnam Pro", sans-serif`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText(e.label, (p0.x + p1.x) * 0.5 + 8 * G.sc, (p0.y + p1.y) * 0.5);
        }
      }
    }

    // 2. Draw Nodes
    for (const rc of G.map.values()) {
      const sel = rc.id === p.selectedNodeId;
      Guide.drawRoundedRect(ctx, rc.x0, rc.y0, rc.w, rc.h, 8 * G.sc);
      ctx.fillStyle = rc.color || '#1D4ED8';
      ctx.fill();
      ctx.lineWidth = (sel ? 2.6 : 1.5) * G.sc;
      ctx.strokeStyle = sel ? '#FACC15' : '#FFFFFF';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(11 * G.sc)}px "Be Vietnam Pro", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const txt = hideLabels ? `Bước ???` : rc.text;
      ctx.fillText(txt, rc.cx, rc.cy, rc.w - 14 * G.sc);
    }

    ctx.restore();
  }

  function hitTestLocal(obj, lx, ly) {
    return Transform.distToRect(lx, ly, 8, 8, (obj.w || 520) - 16, (obj.h || 420) - 16);
  }

  function getLocalHandles(obj) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const G = getNodeRects(obj, p);
    const out = [];
    for (const rc of G.map.values()) {
      out.push({ role: `node_${rc.id}`, x: rc.cx, y: rc.cy, label: `Kéo ô: ${rc.text}` });
    }
    return out;
  }

  function dragLocalHandle(obj, role, lx, ly) {
    if (!role || !role.startsWith('node_')) return false;
    const nodeId = role.slice(5);
    const p = Core.syncParamsInPlace(obj, validateParams);
    const G = getNodeRects(obj, p);
    const nx = Core.clamp((lx - G.areaX) / Math.max(10, G.areaW), 0.12, 0.88);
    const ny = Core.clamp((ly - G.areaY) / Math.max(10, G.areaH), 0.10, 0.90);
    const nodes = obj.params.nodes.map((n) => (n.id === nodeId ? { ...n, x: nx, y: ny } : n));
    Core.syncParamsInPlace(obj, validateParams, { nodes, selectedNodeId: nodeId });
    return true;
  }

  function renderControls(container, obj, visibleIds, helpers, P) {
    const p = Core.syncParamsInPlace(obj, validateParams);
    const setP = (nextParams) => {
      helpers.commitUndo();
      Core.syncParamsInPlace(obj, validateParams, nextParams, true);
      helpers.redraw();
      helpers.rerenderPanel();
    };

    if (visibleIds.has('templates')) {
      container.appendChild(P.createSelectChips('📚 Nạp mẫu chuẩn SGK (1 chạm):', [
        { key: 'experimental', label: '🔬 PP Thực nghiệm (H.1.8)', activeBg: '#0284C7' },
        { key: 'model', label: '🧩 PP Mô hình (H.1.10)', activeBg: '#7C3AED' }
      ], p.template, (k) => setP(makeTemplate(k)), 1));
    }

    if (visibleIds.has('edit_node')) {
      const selNode = p.nodes.find((n) => n.id === p.selectedNodeId) || p.nodes[0];
      const sel = document.createElement('select');
      sel.style.cssText = 'width:100%;height:32px;border-radius:7px;background:#0F172A;color:#F8FAFC;border:1px solid rgba(56,189,248,0.45);padding:3px 6px;font-size:11.2px;font-weight:700;';
      p.nodes.forEach((n) => {
        const opt = document.createElement('option');
        opt.value = n.id; opt.textContent = n.text;
        if (n.id === selNode.id) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => setP({ ...obj.params, selectedNodeId: sel.value }));
      container.appendChild(sel);

      const txtInp = document.createElement('input');
      txtInp.type = 'text';
      txtInp.value = selNode.text;
      txtInp.placeholder = 'Nhập nội dung ô...';
      txtInp.style.cssText = 'width:100%;height:32px;border-radius:7px;background:#0F172A;color:#F8FAFC;border:1px solid rgba(148,163,184,0.45);padding:4px 8px;font-size:11.5px;box-sizing:border-box;';
      txtInp.addEventListener('keydown', (e) => e.stopPropagation());
      txtInp.addEventListener('change', () => {
        const nodes = obj.params.nodes.map((n) => (n.id === selNode.id ? { ...n, text: txtInp.value || n.text } : n));
        setP({ ...obj.params, nodes });
      });
      container.appendChild(txtInp);

      const actRow = document.createElement('div');
      actRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      actRow.appendChild(P.createBtn('➕ Thêm ô mới', '#16A34A', () => setP(addNode(obj.params)), { minHeight: 30, fontSize: 11 }));
      actRow.appendChild(P.createBtn('🗑 Xóa ô này', '#DC2626', () => setP(deleteNode(obj.params, selNode.id)), { minHeight: 30, fontSize: 11 }));
      container.appendChild(actRow);

      const colRow = document.createElement('div');
      colRow.style.cssText = 'display:flex;gap:4px;';
      NODE_COLORS.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.cssText = `flex:1;height:24px;border-radius:6px;border:${selNode.color === c ? '2px solid #FACC15' : '1px solid rgba(255,255,255,0.25)'};background:${c};cursor:pointer;`;
        b.addEventListener('click', () => {
          const nodes = obj.params.nodes.map((n) => (n.id === selNode.id ? { ...n, color: c } : n));
          setP({ ...obj.params, nodes });
        });
        colRow.appendChild(b);
      });
      container.appendChild(colRow);
    }
  }

  return {
    id: 'c19_research_flowchart',
    modelKey: 'c19_research_flowchart',
    shapeId: 'vl10_meas_c19',
    title: '🔀 C19: Sơ đồ phương pháp nghiên cứu',
    controlSchema: CONTROL_SCHEMA,
    makeTemplate,
    validateParams,
    addNode,
    deleteNode,
    createDefaultState,
    reset,
    draw,
    hitTestLocal,
    getLocalHandles,
    dragLocalHandle,
    renderControls
  };
});
