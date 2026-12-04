/**
 * NKPdf Dynamics Lab — Phase 0 Shared Floating Control Panel
 * Renders directly inside #nk-physics-ctrl-panel with:
 *  - Compact Tab "🎯 Cơ bản" vs Full Tab "🔬 Nâng cao"
 *  - "⚙ Tùy chỉnh" teacher customizer (toggle & reorder ANY control onto Tab Cơ bản, saved in localStorage)
 *  - Touch-friendly sliders with - / + micro-step buttons for iPad & Apple Pencil
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKDynamicsPanel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PREFS_KEY = 'nkpdf_dynlab_basic_prefs_v1';

  function loadAllTeacherPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (_) {}
    return {};
  }

  function saveAllTeacherPrefs(all) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function getBasicIdsForModel(model) {
    const all = loadAllTeacherPrefs();
    const saved = all[model.id];
    const validIds = new Set(model.controlSchema.map((c) => c.id));
    if (Array.isArray(saved)) {
      const filtered = saved.filter((id) => validIds.has(id));
      if (filtered.length > 0) return filtered;
    }
    return model.controlSchema.filter((c) => c.defaultBasic).map((c) => c.id);
  }

  function setBasicIdsForModel(modelId, ids) {
    const all = loadAllTeacherPrefs();
    all[modelId] = ids;
    saveAllTeacherPrefs(all);
  }

  function resetBasicIdsForModel(model) {
    const all = loadAllTeacherPrefs();
    delete all[model.id];
    saveAllTeacherPrefs(all);
    return model.controlSchema.filter((c) => c.defaultBasic).map((c) => c.id);
  }

  function createBtn(label, bg, onClick, opts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    const minH = (opts && opts.minHeight) || 32;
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
    const { label, min, max, step, value, fmt, onChange } = cfg;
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
      b.style.cssText = 'width:26px;height:26px;flex:none;border-radius:6px;border:1px solid rgba(148,163,184,0.35);background:#1E293B;color:#F8FAFC;font-weight:800;font-size:13px;cursor:pointer;line-height:1;padding:0;';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const cur = parseFloat(inp.value);
        const next = Math.max(min, Math.min(max, +(cur + delta).toFixed(4)));
        inp.value = String(next);
        valSpan.textContent = fmt(next);
        onChange(next, true);
      });
      return b;
    };

    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(value);
    inp.style.cssText = 'flex:1;min-width:0;accent-color:#38BDF8;cursor:pointer;height:22px;';
    inp.addEventListener('input', () => {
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

  function renderPanel(body, obj, model, helpers) {
    // Panel UI transient state on obj
    if (obj._uiTab !== 'basic' && obj._uiTab !== 'advanced') obj._uiTab = 'basic';
    const isCustomizing = Boolean(obj._uiCustomizing);

    // 1. Always-visible top bar:
    //    - Dynamic time-stepping models (S01–S10): Playback bar (Chạy/Dừng, Bước, Đặt lại) + Speed bar
    //    - Static / Smart Construction models (model.hidePlayback === true): Clean Reset + Reset Labels bar
    if (model.hidePlayback) {
      const staticRow = document.createElement('div');
      staticRow.style.cssText = 'display:flex;gap:5px;';
      staticRow.appendChild(createBtn(
        '↺ Đặt lại mô hình',
        '#475569',
        () => {
          if (typeof model.reset === 'function') model.reset(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 32, fontSize: 11.5, title: 'Khôi phục góc, lực và thông số mặc định của dạng hiện tại' }
      ));
      staticRow.appendChild(createBtn(
        '🏷 Đặt lại nhãn',
        '#334155',
        () => {
          obj.labelOffsets = {};
          helpers.redraw();
        },
        { minHeight: 32, fontSize: 11.5, title: 'Đưa các nhãn lực đã kéo về vị trí tự động ban đầu' }
      ));
      body.appendChild(staticRow);
    } else {
      const playRow = document.createElement('div');
      playRow.style.cssText = 'display:flex;gap:5px;';
      playRow.appendChild(createBtn(
        obj.isRunning ? '⏸ Dừng' : '▶ Chạy',
        obj.isRunning ? '#D97706' : '#16A34A',
        () => {
          obj.isRunning = !obj.isRunning;
          if (obj.isRunning) {
            if (typeof model.onPlayStart === 'function') model.onPlayStart(obj);
            helpers.ensureLoop();
          }
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 34, fontSize: 12 }
      ));
      playRow.appendChild(createBtn(
        '⏭ Bước',
        '#0284C7',
        () => {
          obj.isRunning = false;
          model.step(obj, 0.1);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 34, fontSize: 11.5, title: 'Chạy tiến từng bước +0.10 s' }
      ));
      playRow.appendChild(createBtn(
        '↺ Đặt lại',
        '#475569',
        () => {
          model.reset(obj);
          helpers.redraw();
          helpers.rerenderPanel();
        },
        { minHeight: 34, fontSize: 11.5 }
      ));
      body.appendChild(playRow);

      // 1b. Always-visible Simulation Speed slider & quick slow-mo chips (pinned below Playback bar for S01–S10)
      const curSpd = (typeof obj.oscSpeed === 'number' && Number.isFinite(obj.oscSpeed))
        ? Math.max(0.05, Math.min(1.5, obj.oscSpeed))
        : 0.35;
      obj.oscSpeed = curSpd;
      const speedWrap = document.createElement('div');
      speedWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;background:rgba(15,23,42,0.55);padding:6px 7px;border-radius:8px;border:1px solid rgba(56,189,248,0.28);';

      const chipBtns = [];
      const syncSpdChips = (val) => {
        chipBtns.forEach(({ btn, v }) => {
          const on = Math.abs(val - v) < 0.015;
          btn.style.background = on ? '#0284C7' : 'rgba(30,41,59,0.85)';
          btn.style.color = on ? '#FFFFFF' : '#CBD5E1';
          btn.style.borderColor = on ? '#7DD3FC' : 'rgba(148,163,184,0.25)';
        });
      };

      const spdSlider = createTouchSlider({
        label: '🐢 Tốc độ mô phỏng',
        min: 0.05,
        max: 1.5,
        step: 0.05,
        value: curSpd,
        fmt: (v) => `${v.toFixed(2)}x`,
        onChange: (v) => {
          obj.oscSpeed = v;
          syncSpdChips(v);
        }
      });
      speedWrap.appendChild(spdSlider);

      const spdChipsRow = document.createElement('div');
      spdChipsRow.style.cssText = 'display:flex;gap:3px;';
      const sliderInput = spdSlider.querySelector('input[type="range"]');
      const sliderValSpan = spdSlider.querySelector('[data-val-span="1"]');
      [
        { v: 0.10, lbl: '0.1×' },
        { v: 0.25, lbl: '0.25×' },
        { v: 0.40, lbl: '0.4×' },
        { v: 0.70, lbl: '0.7×' },
        { v: 1.00, lbl: '1.0×' }
      ].forEach(({ v, lbl }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = lbl;
        b.title = `Đặt tốc độ mô phỏng ${v.toFixed(2)}x`;
        b.style.cssText = 'flex:1;padding:3px 2px;border-radius:5px;border:1px solid rgba(148,163,184,0.25);background:rgba(30,41,59,0.85);color:#CBD5E1;font-size:10.5px;font-weight:700;cursor:pointer;';
        b.addEventListener('click', () => {
          obj.oscSpeed = v;
          if (sliderInput) sliderInput.value = String(v);
          if (sliderValSpan) sliderValSpan.textContent = `${v.toFixed(2)}x`;
          syncSpdChips(v);
        });
        chipBtns.push({ btn: b, v });
        spdChipsRow.appendChild(b);
      });
      syncSpdChips(curSpd);
      speedWrap.appendChild(spdChipsRow);
      body.appendChild(speedWrap);
    }

    // 2. Tab switcher: [🎯 Cơ bản] [🔬 Nâng cao] [⚙]
    const tabRow = document.createElement('div');
    tabRow.style.cssText = 'display:flex;gap:4px;background:rgba(15,23,42,0.75);padding:3px;border-radius:8px;border:1px solid rgba(148,163,184,0.25);';
    const mkTabBtn = (key, label) => {
      const active = !isCustomizing && obj._uiTab === key;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = `flex:1;padding:5px 6px;border-radius:6px;border:none;font-size:11.5px;font-weight:700;cursor:pointer;background:${active ? '#0284C7' : 'transparent'};color:${active ? '#FFF' : '#94A3B8'};`;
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
    cfgBtn.title = 'Tùy chỉnh các mục hiện trên Tab Cơ bản (dành cho Giáo viên)';
    cfgBtn.style.cssText = `width:32px;flex:none;padding:5px 0;border-radius:6px;border:none;font-size:13px;font-weight:700;cursor:pointer;background:${isCustomizing ? '#9333EA' : 'rgba(51,65,85,0.85)'};color:#FFF;`;
    cfgBtn.addEventListener('click', () => {
      obj._uiCustomizing = !obj._uiCustomizing;
      helpers.rerenderPanel();
    });
    tabRow.appendChild(cfgBtn);
    body.appendChild(tabRow);

    // 3. Teacher Customizer View (⚙ Tùy chỉnh Tab Cơ bản)
    if (isCustomizing) {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:6px;background:rgba(30,41,59,0.75);padding:8px;border-radius:8px;border:1px solid rgba(168,85,247,0.45);';

      const note = document.createElement('div');
      note.style.cssText = 'font-size:11px;color:#E9D5FF;line-height:1.35;';
      note.innerHTML = '<b>⚙ Tùy chỉnh Tab Cơ bản:</b> Tick chọn các mục thầy muốn hiện sẵn ở Tab Cơ bản (tự lưu lâu dài).';
      box.appendChild(note);

      const basicIds = getBasicIdsForModel(model);
      const basicSet = new Set(basicIds);

      const listWrap = document.createElement('div');
      listWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;max-height:260px;overflow-y:auto;padding-right:2px;';

      // Show selected items first in their saved order, then remaining schema items
      const orderedSchema = [
        ...basicIds.map((id) => model.controlSchema.find((c) => c.id === id)).filter(Boolean),
        ...model.controlSchema.filter((c) => !basicSet.has(c.id))
      ];

      orderedSchema.forEach((ctrl) => {
        const checked = basicSet.has(ctrl.id);
        const item = document.createElement('div');
        item.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border-radius:6px;background:${checked ? 'rgba(2,132,199,0.22)' : 'rgba(15,23,42,0.55)'};border:1px solid ${checked ? 'rgba(56,189,248,0.45)' : 'rgba(148,163,184,0.18)'};`;

        const lbl = document.createElement('label');
        lbl.style.cssText = 'display:flex;align-items:center;gap:6px;flex:1;cursor:pointer;font-size:11.5px;color:#F8FAFC;';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = checked;
        cb.style.cssText = 'width:15px;height:15px;accent-color:#38BDF8;cursor:pointer;';
        cb.addEventListener('change', () => {
          const cur = getBasicIdsForModel(model);
          let next;
          if (cb.checked) next = cur.includes(ctrl.id) ? cur : [...cur, ctrl.id];
          else next = cur.filter((x) => x !== ctrl.id);
          if (next.length === 0) next = [ctrl.id]; // Keep at least 1 item in basic
          setBasicIdsForModel(model.id, next);
          helpers.rerenderPanel();
        });
        const sp = document.createElement('span');
        sp.textContent = ctrl.label;
        lbl.appendChild(cb);
        lbl.appendChild(sp);
        item.appendChild(lbl);

        if (checked) {
          const idx = basicIds.indexOf(ctrl.id);
          const mvWrap = document.createElement('div');
          mvWrap.style.cssText = 'display:flex;gap:2px;';
          const mkMv = (sym, dir) => {
            const mb = document.createElement('button');
            mb.type = 'button';
            mb.textContent = sym;
            mb.style.cssText = 'width:22px;height:22px;border-radius:4px;border:1px solid rgba(148,163,184,0.3);background:#0F172A;color:#CBD5E1;font-size:11px;cursor:pointer;padding:0;';
            mb.disabled = (dir < 0 && idx <= 0) || (dir > 0 && idx >= basicIds.length - 1);
            mb.style.opacity = mb.disabled ? '0.35' : '1';
            mb.addEventListener('click', () => {
              const cur = [...getBasicIdsForModel(model)];
              const j = idx + dir;
              if (j < 0 || j >= cur.length) return;
              [cur[idx], cur[j]] = [cur[j], cur[idx]];
              setBasicIdsForModel(model.id, cur);
              helpers.rerenderPanel();
            });
            return mb;
          };
          mvWrap.appendChild(mkMv('↑', -1));
          mvWrap.appendChild(mkMv('↓', 1));
          item.appendChild(mvWrap);
        }

        listWrap.appendChild(item);
      });
      box.appendChild(listWrap);

      const foot = document.createElement('div');
      foot.style.cssText = 'display:flex;gap:6px;margin-top:2px;';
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

    // 4. Render controls according to active tab (Basic uses teacher's custom order; Advanced shows everything)
    const idsToRender = obj._uiTab === 'basic'
      ? getBasicIdsForModel(model)
      : model.controlSchema.map((c) => c.id);

    const uiKit = { createBtn, createTouchSlider };
    for (const ctrlId of idsToRender) {
      const node = model.renderControl(ctrlId, obj, helpers, uiKit);
      if (node) body.appendChild(node);
    }
  }

  return {
    PREFS_KEY,
    getBasicIdsForModel,
    setBasicIdsForModel,
    resetBasicIdsForModel,
    createBtn,
    createTouchSlider,
    renderPanel
  };
});
