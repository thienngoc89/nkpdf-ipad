/**
 * NKPdf Kinematics Lab — Shared 3-Mode Property Panel (PC & iPad Touch-Friendly)
 *  - 3 Pedagogical Modes: 📐 Dựng hình (construct) | ▶ Mô phỏng (simulate) | 🎓 Giảng giải (explain)
 *  - Shared Time Controller Bar: Play/Pause, Step -/+, Reset, Exact Time Input, Scrubber, Speed 0.25x..4x, Pause-at-Event
 *  - Compact Tab "🎯 Cơ bản" vs Full Tab "🔬 Nâng cao" + "⚙" Teacher Customizer + 9 Layer Toggles
 * NOTE: Loaded ONLY in index.html — NEVER loaded in tv.html!
 */
(function (root, factory) {
  const api = factory(
    root ? root.NKKinematicsTime : null,
    root ? root.NKKinematicsSerialization : null,
    root ? root.NKMeasurementPanel : null
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NKKinematicsPanel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (TimeCtrl, Ser, MeasPanel) {
  'use strict';

  const PREFS_KEY = 'nkpdf_kin_basic_prefs_v1';

  function loadAllPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) { const p = JSON.parse(raw); if (p && typeof p === 'object') return p; }
    } catch (_) {}
    return {};
  }
  function saveAllPrefs(all) {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(all)); } catch (_) {}
  }

  function createBtn(label, bg, onClick, opts) {
    if (MeasPanel && MeasPanel.createBtn) return MeasPanel.createBtn(label, bg, onClick, opts);
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    const minH = (opts && opts.minHeight) || 32;
    b.style.cssText = `flex:1;min-height:${minH}px;padding:4px 6px;border-radius:7px;border:1px solid rgba(255,255,255,0.20);background:${bg};color:#FFF;font-weight:700;font-size:${(opts && opts.fontSize) || 11.2}px;cursor:pointer;line-height:1.2;`;
    if (opts && opts.title) b.title = opts.title;
    b.addEventListener('click', onClick);
    return b;
  }

  function createTouchSlider(cfg) {
    const unit = cfg && cfg.unit ? ` ${cfg.unit}` : '';
    const normCfg = {
      ...cfg,
      fmt: (cfg && typeof cfg.fmt === 'function') ? cfg.fmt : (v) => `${v}${unit}`,
      onCommit: (cfg && cfg.onCommit) || (() => {}),
      onChange: (v, isStep) => { if (cfg && typeof cfg.onChange === 'function') cfg.onChange(v, Boolean(isStep)); }
    };
    if (MeasPanel && MeasPanel.createTouchSlider) return MeasPanel.createTouchSlider(normCfg);
    const wrap = document.createElement('div');
    const inp = document.createElement('input');
    inp.type = 'range'; inp.min = normCfg.min; inp.max = normCfg.max; inp.step = normCfg.step; inp.value = normCfg.value;
    inp.addEventListener('input', () => normCfg.onChange(parseFloat(inp.value)));
    wrap.appendChild(inp);
    return wrap;
  }

  function createNumberField(cfg) {
    if (MeasPanel && MeasPanel.createNumberField) return MeasPanel.createNumberField(cfg);
    const inp = document.createElement('input');
    inp.type = 'number'; inp.value = cfg.value;
    inp.addEventListener('change', () => cfg.onChange(parseFloat(inp.value)));
    return inp;
  }

  function createSelectChips(label, items, activeKey, onSelect, cols = 3) {
    if (MeasPanel && MeasPanel.createSelectChips) return MeasPanel.createSelectChips(label, items, activeKey, onSelect, cols);
    const wrap = document.createElement('div');
    items.forEach((it) => wrap.appendChild(createBtn(it.label, it.key === activeKey ? '#0284C7' : '#334155', () => onSelect(it.key))));
    return wrap;
  }

  function createDropdown(label, items, activeKey, onSelect) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
    if (label) {
      const l = document.createElement('div');
      l.textContent = label;
      l.style.cssText = 'font-size:11px;color:#CBD5E1;font-weight:700;';
      wrap.appendChild(l);
    }
    const sel = document.createElement('select');
    sel.style.cssText = 'width:100%;height:34px;border-radius:7px;background:#0F172A;color:#F8FAFC;border:1px solid rgba(56,189,248,0.45);padding:4px 8px;font-size:11.5px;font-weight:700;';
    items.forEach((it) => {
      const opt = document.createElement('option');
      opt.value = it.key; opt.textContent = it.label;
      if (it.key === activeKey) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => onSelect(sel.value));
    wrap.appendChild(sel);
    return wrap;
  }

  function getBasicIdsForModel(model) {
    const all = loadAllPrefs();
    const saved = all[model.id];
    const valid = new Set((model.controlSchema || []).map((c) => c.id));
    if (Array.isArray(saved)) {
      const f = saved.filter((id) => valid.has(id));
      if (f.length > 0) return f;
    }
    return (model.controlSchema || []).filter((c) => c.defaultBasic).map((c) => c.id);
  }

  const PANEL_API = { createBtn, createTouchSlider, createNumberField, createSelectChips, createDropdown };

  function renderPanel(body, obj, model, helpers) {
    if (obj._uiTab !== 'basic' && obj._uiTab !== 'advanced') obj._uiTab = 'basic';
    const isCustomizing = Boolean(obj._uiCustomizing);
    const commitUndo = () => { if (helpers && typeof helpers.commitUndo === 'function') helpers.commitUndo(); };

    // 1. Three Pedagogical Modes: 📐 Dựng hình | ▶ Mô phỏng | 🎓 Giảng giải
    const modeRow = document.createElement('div');
    modeRow.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:4px;';
    [
      { key: 'construct', label: '📐 Dựng hình', bg: '#D97706' },
      { key: 'simulate', label: '▶ Mô phỏng', bg: '#0284C7' },
      { key: 'explain', label: '🎓 Giảng giải', bg: '#16A34A' }
    ].forEach((m) => {
      const on = (obj.teachMode || 'explain') === m.key;
      modeRow.appendChild(createBtn(m.label, on ? m.bg : '#1E293B', () => {
        commitUndo();
        obj.teachMode = m.key;
        if (Ser) obj.layers = Ser.defaultLayersForMode(m.key);
        if (m.key === 'construct') obj.isRunning = false;
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 33, fontSize: 10.6 }));
    });
    body.appendChild(modeRow);

    // 2. Shared Time Controller Bar (hidden only if model explicitly sets hidePlayback: true)
    if (!model.hidePlayback && TimeCtrl) {
      const tc = TimeCtrl.syncFromObj ? TimeCtrl.syncFromObj(obj) : TimeCtrl.validateTimeCtrl(obj.timeCtrl);
      obj.timeCtrl = tc;
      const playRow = document.createElement('div');
      playRow.style.cssText = 'display:grid;grid-template-columns:1.25fr 0.85fr 0.85fr 0.9fr;gap:4px;';
      playRow.appendChild(createBtn(obj.isRunning ? '⏸ Dừng' : '▶ Chạy', obj.isRunning ? '#D97706' : '#16A34A', () => {
        if (!obj.isRunning && tc.t >= tc.tMax - 1e-4) { tc.t = 0; obj.time = 0; }
        obj.isRunning = !obj.isRunning;
        if (obj.isRunning && obj.teachMode === 'construct') {
          obj.teachMode = 'simulate';
          if (Ser) obj.layers = Ser.defaultLayersForMode('simulate');
        }
        if (obj.isRunning && typeof helpers.ensureLoop === 'function') helpers.ensureLoop();
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 34, fontSize: 11.2 }));
      playRow.appendChild(createBtn('⏮ −', '#334155', () => {
        TimeCtrl.nudgeStep(obj, -Math.max(0.1, tc.tMax / 40));
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 34, fontSize: 11, title: 'Lùi 1 bước thời gian' }));
      playRow.appendChild(createBtn('⏭ +', '#0284C7', () => {
        TimeCtrl.nudgeStep(obj, Math.max(0.1, tc.tMax / 40));
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 34, fontSize: 11, title: 'Tiến 1 bước thời gian' }));
      playRow.appendChild(createBtn('↺ t=0', '#475569', () => {
        TimeCtrl.resetTime(obj);
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 34, fontSize: 11 }));
      body.appendChild(playRow);

      // Scrubber + exact t readout
      const scrubEl = createTouchSlider({
        label: `Thời điểm t (0 – ${tc.tMax.toFixed(1)} s)`,
        min: 0, max: tc.tMax, step: Number(Math.max(0.01, tc.tMax / 200).toFixed(3)),
        value: Number(tc.t.toFixed(3)),
        fmt: (v) => `${v.toFixed(2)} s`,
        onCommit: commitUndo,
        onChange: (v) => { TimeCtrl.scrubTo(obj, v); helpers.redraw(); }
      });
      scrubEl.dataset.nkTimeScrubber = '1';
      body.appendChild(scrubEl);

      // Speed selector (0.25x..4x) + Pause-at-Event toggle
      const spRow = document.createElement('div');
      spRow.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr) 1.3fr;gap:3px;';
      TimeCtrl.SPEED_PRESETS.forEach((sp) => {
        spRow.appendChild(createBtn(`${sp}×`, tc.speed === sp ? '#7C3AED' : '#1E293B', () => {
          tc.speed = sp; obj.playSpeed = sp; helpers.rerenderPanel();
        }, { minHeight: 26, fontSize: 9.8 }));
      });
      spRow.appendChild(createBtn(tc.pauseAtEvents ? '⏸ SK' : '▶ SK', tc.pauseAtEvents ? '#0F766E' : '#334155', () => {
        tc.pauseAtEvents = !tc.pauseAtEvents; obj.pauseAtEvents = tc.pauseAtEvents; helpers.rerenderPanel();
      }, { minHeight: 26, fontSize: 9.8, title: 'Tự động tạm dừng tại sự kiện gặp nhau / đổi chiều / chạm đất' }));
      body.appendChild(spRow);
    }

    // 3. Utility row: Reset Default + Auto/TV3 + Clear/Toggle Trail
    const utilRow = document.createElement('div');
    utilRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
    utilRow.appendChild(createBtn('↺ Mặc định', '#475569', () => {
      commitUndo();
      if (typeof model.reset === 'function') model.reset(obj);
      helpers.redraw(); helpers.rerenderPanel();
    }, { minHeight: 30, fontSize: 10.8 }));
    utilRow.appendChild(createBtn(
      obj.colorScheme === 'tv3' ? '📺 Chế độ TV: Bật' : '🎨 Màu: Tự động',
      obj.colorScheme === 'tv3' ? '#D97706' : '#334155',
      () => {
        commitUndo();
        obj.colorScheme = obj.colorScheme === 'tv3' ? 'auto' : 'tv3';
        helpers.redraw(); helpers.rerenderPanel();
      }, { minHeight: 30, fontSize: 10.8 }
    ));
    body.appendChild(utilRow);

    // 4. Tab Switcher: [🎯 Cơ bản] [🔬 Nâng cao] [⚙]
    const tabRow = document.createElement('div');
    tabRow.style.cssText = 'display:flex;gap:4px;background:rgba(15,23,42,0.75);padding:3px;border-radius:8px;border:1px solid rgba(148,163,184,0.25);';
    const mkTab = (key, label) => {
      const act = !isCustomizing && obj._uiTab === key;
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.style.cssText = `flex:1;min-height:28px;border-radius:6px;border:none;font-size:11.2px;font-weight:700;cursor:pointer;background:${act ? '#0284C7' : 'transparent'};color:${act ? '#FFF' : '#94A3B8'};`;
      b.addEventListener('click', () => { obj._uiTab = key; obj._uiCustomizing = false; helpers.rerenderPanel(); });
      return b;
    };
    tabRow.appendChild(mkTab('basic', '🎯 Cơ bản'));
    tabRow.appendChild(mkTab('advanced', '🔬 Nâng cao'));
    const cfg = document.createElement('button'); cfg.type = 'button'; cfg.textContent = '⚙';
    cfg.style.cssText = `width:32px;min-height:28px;flex:none;border-radius:6px;border:none;font-size:13px;font-weight:700;cursor:pointer;background:${isCustomizing ? '#9333EA' : 'rgba(51,65,85,0.85)'};color:#FFF;`;
    cfg.addEventListener('click', () => { obj._uiCustomizing = !obj._uiCustomizing; helpers.rerenderPanel(); });
    tabRow.appendChild(cfg);
    body.appendChild(tabRow);

    if (isCustomizing) {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:5px;background:rgba(30,41,59,0.8);padding:8px;border-radius:8px;';
      const curBasic = new Set(getBasicIdsForModel(model));
      (model.controlSchema || []).forEach((c) => {
        const lbl = document.createElement('label');
        lbl.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;color:#E2E8F0;cursor:pointer;';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = curBasic.has(c.id);
        cb.addEventListener('change', () => {
          if (cb.checked) curBasic.add(c.id); else curBasic.delete(c.id);
          const all = loadAllPrefs(); all[model.id] = Array.from(curBasic); saveAllPrefs(all);
        });
        lbl.appendChild(cb); lbl.appendChild(document.createTextNode(c.label));
        box.appendChild(lbl);
      });
      body.appendChild(box);
      return;
    }

    // 5. Model Controls
    const visibleIds = obj._uiTab === 'advanced'
      ? new Set((model.controlSchema || []).map((c) => c.id))
      : new Set(getBasicIdsForModel(model));

    if (typeof model.renderControls === 'function') {
      if (model.id === 'kin01_displacement' || model.id === 'kin02_avg_speed') {
        model.renderControls(body, obj, visibleIds, helpers, PANEL_API);
      } else {
        model.renderControls(body, obj, helpers, PANEL_API, (id) => visibleIds.has(id));
      }
    }

    // 6. Independent 9-Layer Visibility Toggles in Advanced Tab
    if (obj._uiTab === 'advanced') {
      const layers = obj.layers || {};
      const lTitle = document.createElement('div');
      lTitle.textContent = '👁 Bật/Tắt độc lập từng lớp hiển thị:';
      lTitle.style.cssText = 'font-size:11px;color:#CBD5E1;font-weight:700;margin-top:4px;';
      body.appendChild(lTitle);
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
      [
        ['showPointNames', 'Tên điểm'], ['showGivens', 'Dữ kiện'],
        ['showVectors', 'Vectơ'], ['showGuides', 'Đường gióng'],
        ['showTrajectory', 'Quỹ đạo / Vết'], ['showGraph', 'Đồ thị'],
        ['showFormulas', 'Công thức'], ['showResults', 'Đáp số']
      ].forEach(([k, lbl]) => {
        const on = layers[k] !== false;
        grid.appendChild(createBtn(`${on ? '☑' : '☐'} ${lbl}`, on ? '#0F766E' : '#334155', () => {
          commitUndo();
          obj.layers = { ...layers, [k]: !on };
          helpers.redraw(); helpers.rerenderPanel();
        }, { minHeight: 26, fontSize: 10.2 }));
      });
      body.appendChild(grid);
    }
  }

  return {
    ...PANEL_API,
    renderPanel
  };
});
