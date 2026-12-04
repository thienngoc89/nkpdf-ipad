/**
 * NKPdf Measurement Lab — Shared Floating Property Panel (PC & iPad Touch-Friendly)
 * Renders inside #nk-physics-ctrl-panel with:
 *  - Teaching Mode Switcher (📝 Bài tập vs 🎓 Giảng giải + model-specific sub-modes)
 *  - Compact Tab "🎯 Cơ bản" vs Full Tab "🔬 Nâng cao" + "⚙" Teacher Customizer
 *  - Touch sliders (-/+) + Exact numeric input fields (inputmode="decimal")
 *  - Debounced Undo integration via helpers.commitUndo()
 * NOTE: Loaded ONLY in index.html — NOT loaded in tv.html!
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementPanel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PREFS_KEY = 'nkpdf_meas_basic_prefs_v1';

  function loadAllPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (_) {}
    return {};
  }

  function saveAllPrefs(all) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function resolveModelId(model) {
    return (model && (model.id || model.modelKey || model.shapeId)) || 'unknown';
  }

  function getBasicIdsForModel(model) {
    const all = loadAllPrefs();
    const saved = all[resolveModelId(model)];
    const schema = Array.isArray(model && model.controlSchema) ? model.controlSchema : [];
    const validIds = new Set(schema.map((c) => c.id));
    if (Array.isArray(saved)) {
      const filtered = saved.filter((id) => validIds.has(id));
      if (filtered.length > 0) return filtered;
    }
    return schema.filter((c) => c.defaultBasic).map((c) => c.id);
  }

  function setBasicIdsForModel(modelId, ids) {
    const all = loadAllPrefs();
    all[modelId] = ids;
    saveAllPrefs(all);
  }

  function resetBasicIdsForModel(model) {
    const all = loadAllPrefs();
    delete all[resolveModelId(model)];
    saveAllPrefs(all);
    const schema = Array.isArray(model && model.controlSchema) ? model.controlSchema : [];
    return schema.filter((c) => c.defaultBasic).map((c) => c.id);
  }

  function createToggleBtn(label, active, onClick, activeBg) {
    return createBtn(
      label,
      active ? (activeBg || '#16A34A') : '#334155',
      onClick,
      { minHeight: 30, fontSize: 10.8 }
    );
  }

  function createBtn(label, bg, onClick, opts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    const minH = (opts && opts.minHeight) || 34;
    b.style.cssText = [
      'flex:1',
      `min-height:${minH}px`,
      'padding:5px 7px',
      'border-radius:7px',
      'border:1px solid rgba(255,255,255,0.20)',
      `background:${bg}`,
      'color:#FFFFFF',
      'font-weight:700',
      `font-size:${(opts && opts.fontSize) || 11.5}px`,
      'cursor:pointer',
      'line-height:1.2'
    ].join(';');
    if (opts && opts.title) b.title = opts.title;
    b.addEventListener('click', (e) => { e.stopPropagation(); if (typeof onClick === 'function') onClick(e); });
    return b;
  }

  function createTouchSlider(cfg) {
    const { label, min, max, step, value, fmt, onChange, onCommit } = cfg;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;';

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#CBD5E1;';
    const lbl = document.createElement('span');
    lbl.textContent = label;
    const valSpan = document.createElement('span');
    valSpan.dataset.valSpan = '1';
    valSpan.style.cssText = 'font-weight:700;color:#38BDF8;font-variant-numeric:tabular-nums;';
    valSpan.textContent = fmt(value);
    top.appendChild(lbl);
    top.appendChild(valSpan);

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:5px;';

    const mkStepBtn = (txt, delta) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = txt;
      b.style.cssText = 'width:32px;height:32px;flex:none;border-radius:7px;border:1px solid rgba(148,163,184,0.35);background:#1E293B;color:#F8FAFC;font-weight:800;font-size:14px;cursor:pointer;line-height:1;padding:0;';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof onCommit === 'function') onCommit();
        const cur = parseFloat(inp.value);
        const next = Math.max(min, Math.min(max, +(cur + delta).toFixed(6)));
        inp.value = String(next);
        valSpan.textContent = fmt(next);
        onChange(next, true);
      });
      return b;
    };

    let dragCommitted = false;
    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(value);
    inp.style.cssText = 'flex:1;min-width:0;accent-color:#38BDF8;cursor:pointer;height:26px;';
    inp.addEventListener('pointerdown', (e) => { e.stopPropagation(); dragCommitted = false; });
    inp.addEventListener('input', () => {
      if (!dragCommitted && typeof onCommit === 'function') {
        dragCommitted = true;
        onCommit();
      }
      const nv = parseFloat(inp.value);
      valSpan.textContent = fmt(nv);
      onChange(nv, false);
    });

    row.appendChild(mkStepBtn('−', -step));
    row.appendChild(inp);
    row.appendChild(mkStepBtn('+', step));

    wrap.appendChild(top);
    wrap.appendChild(row);
    return wrap;
  }

  function createNumberField(cfg) {
    const { label, value, min, max, step, unit, onChange, onCommit } = cfg;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;';
    const lbl = document.createElement('span');
    lbl.textContent = label;
    lbl.style.cssText = 'font-size:11.5px;color:#CBD5E1;flex:1;';

    const right = document.createElement('div');
    right.style.cssText = 'display:flex;align-items:center;gap:4px;';
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.inputMode = 'decimal';
    if (min !== undefined) inp.min = String(min);
    if (max !== undefined) inp.max = String(max);
    if (step !== undefined) inp.step = String(step);
    inp.value = String(value);
    inp.style.cssText = 'width:76px;height:30px;padding:2px 6px;border-radius:6px;border:1px solid rgba(56,189,248,0.45);background:#0F172A;color:#F8FAFC;font-size:12px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums;';
    const commitVal = () => {
      const parsed = parseFloat(String(inp.value).replace(',', '.'));
      if (!Number.isFinite(parsed)) {
        inp.value = String(value);
        return;
      }
      if (typeof onCommit === 'function') onCommit();
      onChange(parsed);
    };
    inp.addEventListener('change', commitVal);
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        commitVal();
        inp.blur();
      }
    });
    right.appendChild(inp);
    if (unit) {
      const u = document.createElement('span');
      u.textContent = unit;
      u.style.cssText = 'font-size:11px;color:#94A3B8;min-width:22px;';
      right.appendChild(u);
    }
    wrap.appendChild(lbl);
    wrap.appendChild(right);
    return wrap;
  }

  function createSelectChips(label, items, activeKey, onSelect, cols = 3) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
    if (label) {
      const l = document.createElement('div');
      l.textContent = label;
      l.style.cssText = 'font-size:11px;color:#CBD5E1;font-weight:700;';
      wrap.appendChild(l);
    }
    const grid = document.createElement('div');
    grid.style.cssText = `display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;`;
    items.forEach((it) => {
      const active = it.key === activeKey;
      grid.appendChild(createBtn(
        it.label,
        active ? (it.activeBg || '#0284C7') : '#334155',
        () => onSelect(it.key),
        { minHeight: 30, fontSize: 10.8, title: it.title || it.label }
      ));
    });
    wrap.appendChild(grid);
    return wrap;
  }

  function renderPanel(body, obj, model, helpers) {
    if (obj._uiTab !== 'basic' && obj._uiTab !== 'advanced') obj._uiTab = 'basic';
    const isCustomizing = Boolean(obj._uiCustomizing);
    const commitUndo = () => {
      if (helpers && typeof helpers.commitUndo === 'function') helpers.commitUndo();
    };

    // 1. Teaching Mode Bar (Bài tập / Giảng giải — or model-specific modes e.g. C03)
    const modeChoices = (Array.isArray(model.teachModes) && model.teachModes.length)
      ? model.teachModes
      : [
          { key: 'exercise', label: '📝 Chế độ Bài tập', bg: '#D97706' },
          { key: 'explain', label: '🎓 Giảng giải', bg: '#16A34A' }
        ];
    const modeRow = document.createElement('div');
    modeRow.style.cssText = `display:grid;grid-template-columns:repeat(${modeChoices.length},1fr);gap:4px;`;
    modeChoices.forEach((m) => {
      const on = (obj.teachMode || 'explain') === m.key;
      modeRow.appendChild(createBtn(
        m.label,
        on ? (m.bg || '#0284C7') : '#1E293B',
        () => {
          commitUndo();
          if (typeof model.applyTeachMode === 'function') {
            model.applyTeachMode(obj, m.key);
          } else {
            obj.teachMode = m.key;
            const ser = globalThis.NKMeasurementSerialization;
            if (ser) obj.layers = ser.defaultLayersForMode(m.key);
          }
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 34, fontSize: 11 }
      ));
    });
    body.appendChild(modeRow);

    // 2. Quick Reset + Theme TV High-Contrast Row
    const actRow = document.createElement('div');
    actRow.style.cssText = 'display:flex;gap:5px;';
    actRow.appendChild(createBtn(
      '↺ Mặc định',
      '#475569',
      () => {
        commitUndo();
        if (typeof model.reset === 'function') model.reset(obj);
        helpers.redraw();
        helpers.rerenderPanel();
      },
      { minHeight: 32, fontSize: 11.2, title: 'Khôi phục toàn bộ thông số mặc định của dụng cụ' }
    ));
    actRow.appendChild(createBtn(
      obj.colorScheme === 'tv3' ? '📺 Chế độ TV: Bật' : '🎨 Màu: Tự động',
      obj.colorScheme === 'tv3' ? '#D97706' : '#334155',
      () => {
        commitUndo();
        obj.colorScheme = obj.colorScheme === 'tv3' ? 'auto' : 'tv3';
        helpers.redraw();
        helpers.rerenderPanel();
      },
      { minHeight: 32, fontSize: 11.2, title: 'Bật chế độ trình chiếu TV tương phản cao (chỉ áp dụng riêng dụng cụ này)' }
    ));
    body.appendChild(actRow);

    // 3. Tab Switcher: [🎯 Cơ bản] [🔬 Nâng cao] [⚙]
    const tabRow = document.createElement('div');
    tabRow.style.cssText = 'display:flex;gap:4px;background:rgba(15,23,42,0.75);padding:3px;border-radius:8px;border:1px solid rgba(148,163,184,0.25);';
    const mkTabBtn = (key, label) => {
      const active = !isCustomizing && obj._uiTab === key;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = `flex:1;min-height:30px;padding:5px 6px;border-radius:6px;border:none;font-size:11.5px;font-weight:700;cursor:pointer;background:${active ? '#0284C7' : 'transparent'};color:${active ? '#FFF' : '#94A3B8'};`;
      b.addEventListener('click', () => {
        obj._uiTab = key;
        obj._uiCustomizing = false;
        helpers.rerenderPanel();
      });
      return b;
    };
    tabRow.appendChild(mkTabBtn('basic', '🎯 Cơ bản'));
    tabRow.appendChild(mkTabBtn('advanced', '🔬 Nâng cao'));

    const cfgBtn = document.createElement('button');
    cfgBtn.type = 'button';
    cfgBtn.textContent = '⚙';
    cfgBtn.title = 'Tùy chỉnh các mục hiện trên Tab Cơ bản';
    cfgBtn.style.cssText = `width:34px;min-height:30px;flex:none;padding:5px 0;border-radius:6px;border:none;font-size:13px;font-weight:700;cursor:pointer;background:${isCustomizing ? '#9333EA' : 'rgba(51,65,85,0.85)'};color:#FFF;`;
    cfgBtn.addEventListener('click', () => {
      obj._uiCustomizing = !obj._uiCustomizing;
      helpers.rerenderPanel();
    });
    tabRow.appendChild(cfgBtn);
    body.appendChild(tabRow);

    // 4. Teacher Customizer View
    if (isCustomizing) {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;background:rgba(30,41,59,0.75);padding:8px;border-radius:8px;border:1px solid rgba(168,85,247,0.45);';
      const note = document.createElement('div');
      note.style.cssText = 'font-size:11px;color:#E9D5FF;line-height:1.35;';
      note.innerHTML = '<b>⚙ Tùy chỉnh Tab Cơ bản:</b> Tick chọn các mục muốn hiển thị sẵn.';
      box.appendChild(note);

      const basicIds = getBasicIdsForModel(model);
      const basicSet = new Set(basicIds);
      const listWrap = document.createElement('div');
      listWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;max-height:240px;overflow-y:auto;';

      model.controlSchema.forEach((ctrl) => {
        const checked = basicSet.has(ctrl.id);
        const lbl = document.createElement('label');
        lbl.style.cssText = `display:flex;align-items:center;gap:6px;padding:5px 6px;border-radius:6px;cursor:pointer;font-size:11.5px;color:#F8FAFC;background:${checked ? 'rgba(2,132,199,0.22)' : 'rgba(15,23,42,0.55)'};`;
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = checked;
        cb.style.cssText = 'width:16px;height:16px;accent-color:#38BDF8;cursor:pointer;';
        cb.addEventListener('change', () => {
          const cur = getBasicIdsForModel(model);
          let next = cb.checked ? (cur.includes(ctrl.id) ? cur : [...cur, ctrl.id]) : cur.filter((x) => x !== ctrl.id);
          if (!next.length) next = [ctrl.id];
          setBasicIdsForModel(resolveModelId(model), next);
          helpers.rerenderPanel();
        });
        const sp = document.createElement('span');
        sp.textContent = ctrl.label;
        lbl.appendChild(cb);
        lbl.appendChild(sp);
        listWrap.appendChild(lbl);
      });
      box.appendChild(listWrap);

      const foot = document.createElement('div');
      foot.style.cssText = 'display:flex;gap:6px;';
      foot.appendChild(createBtn('↺ Mặc định', '#475569', () => {
        resetBasicIdsForModel(model);
        helpers.rerenderPanel();
      }, { minHeight: 30, fontSize: 11 }));
      foot.appendChild(createBtn('✔ Xong', '#16A34A', () => {
        obj._uiCustomizing = false;
        obj._uiTab = 'basic';
        helpers.rerenderPanel();
      }, { minHeight: 30, fontSize: 11 }));
      box.appendChild(foot);
      body.appendChild(box);
      return;
    }

    // 5. Render Model Controls (supports BOTH renderControl(ctrlId,...) and renderControls(body, obj, visibleIds,...))
    const schema = Array.isArray(model && model.controlSchema) ? model.controlSchema : [];
    const idsToRender = obj._uiTab === 'basic'
      ? getBasicIdsForModel(model)
      : schema.map((c) => c.id);

    const uiKit = {
      createBtn,
      createToggleBtn,
      createTouchSlider,
      createSlider: createTouchSlider,
      createNumberField,
      createSelectChips,
      commitUndo
    };
    if (typeof model.renderControls === 'function') {
      model.renderControls(body, obj, new Set(idsToRender), helpers, uiKit);
    } else if (typeof model.renderControl === 'function') {
      for (const ctrlId of idsToRender) {
        const node = model.renderControl(ctrlId, obj, helpers, uiKit);
        if (node) body.appendChild(node);
      }
    }
  }

  return {
    PREFS_KEY,
    getBasicIdsForModel,
    setBasicIdsForModel,
    resetBasicIdsForModel,
    createBtn,
    createToggleBtn,
    createTouchSlider,
    createSlider: createTouchSlider,
    createNumberField,
    createSelectChips,
    renderPanel
  };
});
