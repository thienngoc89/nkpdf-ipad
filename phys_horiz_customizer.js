/* NKPDF 2.9 iPad/Web PWA — Per-Teacher Customizable Horizontal Physics Control Bar
 * Allows each teacher (with named profiles + export/import JSON) to choose:
 *   - Which tools/parameters are visible vs hidden
 *   - Which items go on Row 1 vs Row 2
 *   - Exact left-to-right order in Row 1 and Row 2
 * Supports both Global layout (all physics models) and Per-Model overrides,
 * with live instant preview and zero loss of hidden tools (still accessible in ⚙).
 */
(function (global) {
  'use strict';

  var STORE_KEY = 'nkpdf_phys_horiz_customizer_v1';
  var DEFAULT_PROFILE_ID = 'default';

  function slugifyKey(raw) {
    return String(raw || '')
      .trim()
      .replace(/^(?:ẩn|hiện)\s+/i, '')
      .replace(/α/g, 'alpha').replace(/β/g, 'beta').replace(/γ/g, 'gamma')
      .replace(/Δ/g, 'delta').replace(/φ/g, 'phi').replace(/ω/g, 'omega')
      .replace(/λ/g, 'lambda').replace(/μ/g, 'mu').replace(/θ/g, 'theta').replace(/π/g, 'pi')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/:\s*(bat|tat|hien|an)\b/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'item';
  }

  function classifyPlaybackId(rawTxt) {
    var t = String(rawTxt || '').trim();
    if (/^(▶|⏸)\s*(chạy|dừng|tạm dừng|phát|thả|ném|dao động|bắt đầu)?$/i.test(t) || /^(chạy|tạm dừng|dừng|phát|thả vật|ném vật|dao động)$/i.test(t)) {
      return 'pb_play';
    }
    if (/⏮|lùi/i.test(t)) return 'pb_prev';
    if (/⏭|bước|tiến|nấc đặc biệt/i.test(t)) return 'pb_next';
    if (/\bt\s*=\s*0\b/i.test(t)) return 'pb_t0';
    if (/\bSK\b|sự kiện|điểm đặc biệt/i.test(t)) return 'pb_event';
    if (/mặc định|đặt lại|reset|về vtcb/i.test(t) || t === '↺') return 'pb_reset';
    return 'pb_' + slugifyKey(t);
  }

  function classifyQuickBtnId(rawTxt) {
    var t = String(rawTxt || '').trim();
    if (/chế độ tv|màu:\s*tự động/i.test(t)) return 'btn_color_tv';
    if (/^(?:📐\s*)?(?:ẩn|hiện)?\s*lực\b/i.test(t)) return 'btn_force';
    if (/(?:trục\s*oxy|ox,oy)/i.test(t)) return 'btn_axes';
    if (/chiếu\s*:/i.test(t)) return 'btn_decomp';
    if (/đồ thị/i.test(t)) return 'btn_graph';
    if (/ngừng lực|bật lại/i.test(t)) return 'btn_stop_force';
    if (/đáp số|hiện kq|ẩn kq/i.test(t)) return 'btn_answer';
    if (/độ\s*α/i.test(t)) return 'btn_angle_alpha';
    if (/φ₀|φ0/i.test(t)) return 'btn_phase_phi0';
    if (/lưới/i.test(t)) return 'btn_grid';
    if (/hợp lực/i.test(t)) return 'btn_net_force';
    return 'btn_' + slugifyKey(t);
  }

  function classifyParamId(rawLabel, shortLabel, indexFallback) {
    var cleaned = String(rawLabel || '').replace(/\([^)]*\)/g, '').trim();
    var s = slugifyKey(cleaned || shortLabel || ('p' + indexFallback));
    if (/toc_do/i.test(s)) return 'param_speed';
    return 'param_' + s;
  }

  function classifyModeBtnId(rawTxt, indexFallback) {
    var t = String(rawTxt || '').trim();
    if (/cơ bản/i.test(t)) return 'mode_co_ban';
    if (/nâng cao/i.test(t)) return 'mode_nang_cao';
    if (/dựng hình/i.test(t)) return 'mode_dung_hinh';
    if (/mô phỏng/i.test(t)) return 'mode_mo_phong';
    if (/giảng giải/i.test(t)) return 'mode_giang_giai';
    return 'mode_' + slugifyKey(t || ('m' + (indexFallback || 0)));
  }

  function defaultStore() {
    return {
      version: 1,
      activeProfileId: DEFAULT_PROFILE_ID,
      profiles: {
        default: {
          name: 'Mặc định (Thầy / Cô)',
          global: null,
          models: {},
        },
      },
    };
  }

  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultStore();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.profiles) return defaultStore();
      if (!parsed.profiles[DEFAULT_PROFILE_ID]) {
        parsed.profiles[DEFAULT_PROFILE_ID] = defaultStore().profiles.default;
      }
      if (!parsed.activeProfileId || !parsed.profiles[parsed.activeProfileId]) {
        parsed.activeProfileId = DEFAULT_PROFILE_ID;
      }
      return parsed;
    } catch (_) {
      return defaultStore();
    }
  }

  function saveStore(store) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  function getActiveProfile(store) {
    var st = store || loadStore();
    return st.profiles[st.activeProfileId] || st.profiles[DEFAULT_PROFILE_ID];
  }

  function normalizeLayout(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var r1 = Array.isArray(raw.row1) ? raw.row1.filter(function (x) { return typeof x === 'string'; }) : [];
    var r2 = Array.isArray(raw.row2) ? raw.row2.filter(function (x) { return typeof x === 'string'; }) : [];
    var hid = Array.isArray(raw.hidden) ? raw.hidden.filter(function (x) { return typeof x === 'string'; }) : [];
    // Deduplicate across row1, row2, hidden
    var seen = {};
    var dedup = function (arr) {
      var out = [];
      for (var i = 0; i < arr.length; i++) {
        if (!seen[arr[i]]) {
          seen[arr[i]] = true;
          out.push(arr[i]);
        }
      }
      return out;
    };
    return { row1: dedup(r1), row2: dedup(r2), hidden: dedup(hid) };
  }

  /**
   * Resolve how a given model's available items should be arranged into
   * { row1: Item[], row2: Item[], hidden: Item[], activeScope: 'model'|'global'|'default' }
   * Each item has: { id, label, defaultZone: 'row1'|'row2'|'hidden', node, category }
   */
  function resolveItemsLayout(items, modelKey, forcedScope) {
    var store = loadStore();
    var prof = getActiveProfile(store);
    var mKey = String(modelKey || 'default');
    var modelLayout = prof.models && prof.models[mKey] ? normalizeLayout(prof.models[mKey]) : null;
    var globalLayout = prof.global ? normalizeLayout(prof.global) : null;

    var chosen = null;
    var activeScope = 'default';
    if (forcedScope === 'model') {
      chosen = modelLayout;
      activeScope = modelLayout ? 'model' : 'default';
    } else if (forcedScope === 'global') {
      chosen = globalLayout;
      activeScope = globalLayout ? 'global' : 'default';
    } else {
      if (modelLayout) {
        chosen = modelLayout;
        activeScope = 'model';
      } else if (globalLayout) {
        chosen = globalLayout;
        activeScope = 'global';
      }
    }

    var itemMap = {};
    for (var i = 0; i < items.length; i++) {
      itemMap[items[i].id] = items[i];
    }

    if (!chosen) {
      var d1 = [], d2 = [], dh = [];
      for (var j = 0; j < items.length; j++) {
        var it = items[j];
        if (it.defaultZone === 'row1') d1.push(it);
        else if (it.defaultZone === 'row2') d2.push(it);
        else dh.push(it);
      }
      return { row1: d1, row2: d2, hidden: dh, activeScope: activeScope, profile: prof, store: store };
    }

    var placed = {};
    var out1 = [], out2 = [], outH = [];
    var pushFrom = function (idList, targetArr) {
      for (var k = 0; k < idList.length; k++) {
        var id = idList[k];
        if (itemMap[id] && !placed[id]) {
          placed[id] = true;
          targetArr.push(itemMap[id]);
        }
      }
    };
    pushFrom(chosen.row1, out1);
    pushFrom(chosen.row2, out2);
    // Locked-visible items can never stay hidden (zero-lockout guarantee)
    for (var hk = 0; hk < chosen.hidden.length; hk++) {
      var hid = chosen.hidden[hk];
      if (itemMap[hid] && !placed[hid]) {
        placed[hid] = true;
        if (itemMap[hid].lockedVisible) out1.push(itemMap[hid]);
        else outH.push(itemMap[hid]);
      }
    }

    // Any item present in this model that wasn't recorded in saved layout falls back to its defaultZone
    for (var m = 0; m < items.length; m++) {
      var cur = items[m];
      if (placed[cur.id]) continue;
      placed[cur.id] = true;
      if (cur.defaultZone === 'row1') out1.push(cur);
      else if (cur.defaultZone === 'row2') out2.push(cur);
      else outH.push(cur);
    }

    return { row1: out1, row2: out2, hidden: outH, activeScope: activeScope, profile: prof, store: store };
  }

  /**
   * Merge an edited layout for current model's visible item IDs back into saved global/model layout,
   * preserving IDs belonging to OTHER physics models when saving to global scope!
   */
  function saveScopeLayout(scope, modelKey, row1Ids, row2Ids, hiddenIds) {
    var store = loadStore();
    var prof = getActiveProfile(store);
    var mKey = String(modelKey || 'default');
    var touched = {};
    row1Ids.concat(row2Ids, hiddenIds).forEach(function (id) { touched[id] = true; });

    if (scope === 'model') {
      if (!prof.models) prof.models = {};
      prof.models[mKey] = { row1: row1Ids.slice(), row2: row2Ids.slice(), hidden: hiddenIds.slice() };
    } else {
      var prev = normalizeLayout(prof.global) || { row1: [], row2: [], hidden: [] };
      var keepUntouched = function (arr) {
        return arr.filter(function (id) { return !touched[id]; });
      };
      prof.global = {
        row1: row1Ids.concat(keepUntouched(prev.row1)),
        row2: row2Ids.concat(keepUntouched(prev.row2)),
        hidden: hiddenIds.concat(keepUntouched(prev.hidden)),
      };
      // If user edits global while a model override exists for this model, clear that model override
      // only when explicitly requested (handled separately in reset/scope switch).
    }
    saveStore(store);
    return store;
  }

  function resetScopeLayout(scope, modelKey) {
    var store = loadStore();
    var prof = getActiveProfile(store);
    var mKey = String(modelKey || 'default');
    if (scope === 'model') {
      if (prof.models) delete prof.models[mKey];
    } else {
      prof.global = null;
      if (prof.models) delete prof.models[mKey];
    }
    saveStore(store);
    return store;
  }

  function openCustomizerModal(opts) {
    // opts: { items, modelKey, modelTitle, onApply }
    var existing = document.querySelector('.nk-horiz-customizer-backdrop');
    if (existing) existing.remove();
    document.querySelectorAll('.nk-horiz-popover').forEach(function (p) { p.remove(); });

    var items = opts.items || [];
    var modelKey = String(opts.modelKey || 'default');
    var modelTitle = String(opts.modelTitle || 'Mô hình hiện tại');
    var onApply = typeof opts.onApply === 'function' ? opts.onApply : function () {};
    var pendingFocusSection = opts.focusSection || null;
    var modelFilterText = '';

    var store = loadStore();
    var prof = getActiveProfile(store);
    var editScope = (prof.models && prof.models[modelKey]) ? 'model' : 'global';

    var backdrop = document.createElement('div');
    backdrop.className = 'nk-horiz-customizer-backdrop';

    var dlg = document.createElement('div');
    dlg.className = 'nk-horiz-customizer-modal';
    ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown'].forEach(function (evN) {
      dlg.addEventListener(evN, function (ev) { ev.stopPropagation(); });
    });
    backdrop.appendChild(dlg);

    var modalPos = null;
    function applyModalPos() {
      if (!modalPos) return;
      dlg.style.position = 'fixed';
      dlg.style.left = modalPos.left + 'px';
      dlg.style.top = modalPos.top + 'px';
      dlg.style.margin = '0';
    }

    var dragState = null;

    function getCurrentZones() {
      var res = resolveItemsLayout(items, modelKey, editScope === 'model' ? undefined : 'global');
      return {
        row1: res.row1.map(function (x) { return x.id; }),
        row2: res.row2.map(function (x) { return x.id; }),
        hidden: res.hidden.map(function (x) { return x.id; }),
      };
    }

    var itemById = {};
    items.forEach(function (it) { itemById[it.id] = it; });

    function commitZones(z) {
      saveScopeLayout(editScope, modelKey, z.row1, z.row2, z.hidden);
      if (editScope === 'global') {
        // Ensure global changes apply immediately even if a stale per-model override existed
        var st = loadStore();
        var p = getActiveProfile(st);
        if (p.models && p.models[modelKey]) {
          delete p.models[modelKey];
          saveStore(st);
        }
      }
      onApply();
      renderModal();
    }

    function moveItem(id, targetZone, dir) {
      var z = getCurrentZones();
      var fromZone = z.row1.indexOf(id) !== -1 ? 'row1' : (z.row2.indexOf(id) !== -1 ? 'row2' : 'hidden');
      if (targetZone === fromZone && typeof dir === 'number') {
        var arr = z[fromZone];
        var idx = arr.indexOf(id);
        var nextIdx = idx + dir;
        if (idx < 0 || nextIdx < 0 || nextIdx >= arr.length) return;
        var tmp = arr[idx];
        arr[idx] = arr[nextIdx];
        arr[nextIdx] = tmp;
      } else {
        z[fromZone] = z[fromZone].filter(function (x) { return x !== id; });
        z[targetZone].push(id);
      }
      commitZones(z);
    }

    function dropItemAt(dragId, targetZone, beforeId) {
      if (!dragId || dragId === beforeId) return;
      if (targetZone === 'hidden' && itemById[dragId] && itemById[dragId].lockedVisible) return;
      var z = getCurrentZones();
      z.row1 = z.row1.filter(function (x) { return x !== dragId; });
      z.row2 = z.row2.filter(function (x) { return x !== dragId; });
      z.hidden = z.hidden.filter(function (x) { return x !== dragId; });
      var targetArr = z[targetZone];
      if (beforeId) {
        var idx = targetArr.indexOf(beforeId);
        if (idx >= 0) targetArr.splice(idx, 0, dragId);
        else targetArr.push(dragId);
      } else {
        targetArr.push(dragId);
      }
      commitZones(z);
    }

    function renderModal() {
      dlg.innerHTML = '';
      var st = loadStore();
      var activeProf = getActiveProfile(st);
      var z = getCurrentZones();

      // Header (draggable so teacher can move customizer anywhere to watch live horizontal bar)
      var hdr = document.createElement('div');
      hdr.className = 'nk-hc-hdr';
      hdr.title = 'Kéo thanh tiêu đề để di chuyển hộp thoại';
      var titleBox = document.createElement('div');
      titleBox.innerHTML =
        '<div class="nk-hc-title"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2.2" fill="currentColor"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2.2" fill="currentColor"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="10" cy="18" r="2.2" fill="currentColor"/></svg><span>Tùy chỉnh Bảng Điều Khiển Ngang</span></div>' +
        '<div class="nk-hc-sub">Bấm nút hoặc kéo thả để xếp Dòng 1 / Dòng 2 — bảng bên dưới cập nhật trực tiếp &amp; tự lưu</div>';
      var bX = document.createElement('button');
      bX.type = 'button';
      bX.className = 'nk-hc-icon-btn';
      bX.textContent = '✕';
      bX.title = 'Đóng';
      bX.addEventListener('click', function () { backdrop.remove(); });
      hdr.appendChild(titleBox);
      hdr.appendChild(bX);
      hdr.addEventListener('pointerdown', function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest('button')) return;
        ev.preventDefault();
        var rect = dlg.getBoundingClientRect();
        var ox = ev.clientX - rect.left;
        var oy = ev.clientY - rect.top;
        modalPos = { left: Math.round(rect.left), top: Math.round(rect.top) };
        applyModalPos();
        var onMove = function (mv) {
          var maxL = Math.max(8, window.innerWidth - dlg.offsetWidth - 8);
          var maxT = Math.max(8, window.innerHeight - dlg.offsetHeight - 8);
          modalPos = {
            left: Math.round(Math.max(8, Math.min(maxL, mv.clientX - ox))),
            top: Math.round(Math.max(8, Math.min(maxT, mv.clientY - oy))),
          };
          applyModalPos();
        };
        var onUp = function () {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
      dlg.appendChild(hdr);
      applyModalPos();

      // Profile row (Per-teacher profile selector + Add + Rename + Delete + Export/Import)
      var profBar = document.createElement('div');
      profBar.className = 'nk-hc-bar';

      var pLbl = document.createElement('span');
      pLbl.className = 'nk-hc-lbl';
      pLbl.textContent = '👤 Hồ sơ GV:';
      profBar.appendChild(pLbl);

      var pSel = document.createElement('select');
      pSel.className = 'nk-hc-select';
      Object.keys(st.profiles).forEach(function (pid) {
        var opt = document.createElement('option');
        opt.value = pid;
        opt.textContent = st.profiles[pid].name || pid;
        if (pid === st.activeProfileId) opt.selected = true;
        pSel.appendChild(opt);
      });
      pSel.addEventListener('change', function () {
        var s2 = loadStore();
        s2.activeProfileId = pSel.value;
        saveStore(s2);
        var p2 = getActiveProfile(s2);
        editScope = (p2.models && p2.models[modelKey]) ? 'model' : 'global';
        onApply();
        renderModal();
      });
      profBar.appendChild(pSel);

      var makeSmallBtn = function (txt, title, cls, fn) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'nk-hc-btn ' + (cls || '');
        b.textContent = txt;
        b.title = title;
        b.addEventListener('click', fn);
        return b;
      };

      profBar.appendChild(makeSmallBtn('➕ Thêm GV', 'Tạo hồ sơ riêng cho một giáo viên mới', 'nk-hc-btn-blue', function () {
        var name = window.prompt('Nhập tên hồ sơ giáo viên (VD: Thầy Ngọc, Cô Thúy, Cơ bản):', '');
        if (!name || !name.trim()) return;
        var s2 = loadStore();
        var pid = 'gv_' + Date.now().toString(36);
        var curP = getActiveProfile(s2);
        s2.profiles[pid] = {
          name: name.trim().slice(0, 36),
          global: curP.global ? JSON.parse(JSON.stringify(curP.global)) : null,
          models: {},
        };
        s2.activeProfileId = pid;
        saveStore(s2);
        onApply();
        renderModal();
      }));

      profBar.appendChild(makeSmallBtn('✏️', 'Đổi tên hồ sơ hiện tại', '', function () {
        var s2 = loadStore();
        var curP = getActiveProfile(s2);
        var name = window.prompt('Đổi tên hồ sơ:', curP.name || '');
        if (!name || !name.trim()) return;
        curP.name = name.trim().slice(0, 36);
        saveStore(s2);
        renderModal();
      }));

      if (st.activeProfileId !== DEFAULT_PROFILE_ID) {
        profBar.appendChild(makeSmallBtn('🗑', 'Xóa hồ sơ này', 'nk-hc-btn-red', function () {
          if (!window.confirm('Xóa hồ sơ "' + activeProf.name + '"?')) return;
          var s2 = loadStore();
          delete s2.profiles[s2.activeProfileId];
          s2.activeProfileId = DEFAULT_PROFILE_ID;
          saveStore(s2);
          onApply();
          renderModal();
        }));
      }

      profBar.appendChild(makeSmallBtn('💾 Xuất', 'Xuất tệp cấu hình .json để chuyển sang iPad/máy khác', '', function () {
        try {
          var s2 = loadStore();
          var blob = new Blob([JSON.stringify(s2, null, 2)], { type: 'application/json' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'NKPDF_BoCuc_BangNgang.json';
          document.body.appendChild(a);
          a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
        } catch (_) {}
      }));

      profBar.appendChild(makeSmallBtn('📂 Nhập', 'Nạp tệp cấu hình .json đã lưu', '', function () {
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json,application/json';
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0];
          if (!f) return;
          var rd = new FileReader();
          rd.onload = function () {
            try {
              var parsed = JSON.parse(String(rd.result || ''));
              if (!parsed || !parsed.profiles) throw new Error('Tệp JSON không đúng định dạng hồ sơ NKPDF.');
              saveStore(parsed);
              onApply();
              renderModal();
            } catch (e) {
              window.alert('Không thể nhập cấu hình: ' + (e && e.message ? e.message : e));
            }
          };
          rd.readAsText(f);
        });
        inp.click();
      }));

      dlg.appendChild(profBar);

      // Scope toggle row: Global vs This Model
      var scopeBar = document.createElement('div');
      scopeBar.className = 'nk-hc-scope-row';

      var bGlobal = document.createElement('button');
      bGlobal.type = 'button';
      bGlobal.className = 'nk-hc-scope-btn' + (editScope === 'global' ? ' active' : '');
      bGlobal.textContent = '🌐 Chung cho mọi mô hình';
      bGlobal.addEventListener('click', function () {
        editScope = 'global';
        renderModal();
      });

      var bModel = document.createElement('button');
      bModel.type = 'button';
      bModel.className = 'nk-hc-scope-btn' + (editScope === 'model' ? ' active' : '');
      var shortT = modelTitle.length > 26 ? modelTitle.slice(0, 25) + '…' : modelTitle;
      var hasModelOverride = Boolean(activeProf.models && activeProf.models[modelKey]);
      bModel.textContent = '🎯 Riêng: ' + shortT + (hasModelOverride ? ' •' : '');
      bModel.addEventListener('click', function () {
        editScope = 'model';
        renderModal();
      });

      scopeBar.appendChild(bGlobal);
      scopeBar.appendChild(bModel);
      dlg.appendChild(scopeBar);

      if (hasModelOverride && editScope === 'global') {
        var note = document.createElement('div');
        note.className = 'nk-hc-note';
        note.textContent = 'ℹ Mô hình này đang có bố cục Riêng. Khi thầy sửa ở tab Chung, mô hình này sẽ tự chuyển sang dùng bố cục Chung.';
        dlg.appendChild(note);
      }

      // Scrollable body with zones: Row 1, Row 2, Inside Chuyển mô hình (if any), Other Hidden (in ⚙)
      var scrollBody = document.createElement('div');
      scrollBody.className = 'nk-hc-body';

      var hiddenModelIds = z.hidden.filter(function (id) {
        return itemById[id] && itemById[id].sourceGroup === 'model';
      });
      var hiddenOtherIds = z.hidden.filter(function (id) {
        return itemById[id] && itemById[id].sourceGroup !== 'model';
      });
      var hasAnyModelItems = items.some(function (it) { return it.sourceGroup === 'model'; });

      function buildZone(zoneKey, titleHtml, badgeColor, ids, zoneOpts) {
        zoneOpts = zoneOpts || {};
        var dropTargetZone = zoneOpts.dropZone || zoneKey;
        var sec = document.createElement('div');
        sec.className = 'nk-hc-zone' + (zoneOpts.extraClass ? (' ' + zoneOpts.extraClass) : '');
        sec.dataset.zone = zoneKey;

        sec.addEventListener('dragover', function (ev) {
          ev.preventDefault();
          sec.classList.add('drag-over');
        });
        sec.addEventListener('dragleave', function () {
          sec.classList.remove('drag-over');
        });
        sec.addEventListener('drop', function (ev) {
          ev.preventDefault();
          sec.classList.remove('drag-over');
          if (dragState && dragState.id) {
            dropItemAt(dragState.id, dropTargetZone, null);
            dragState = null;
          }
        });

        var zh = document.createElement('div');
        zh.className = 'nk-hc-zone-hdr';
        zh.innerHTML =
          '<span style="color:' + badgeColor + ';font-weight:800;">' + titleHtml + '</span>' +
          '<span class="nk-hc-count">' + ids.length + ' công cụ</span>';
        sec.appendChild(zh);

        var filteredIds = ids;
        if (zoneOpts.searchable && ids.length > 6) {
          var searchInp = document.createElement('input');
          searchInp.type = 'text';
          searchInp.className = 'nk-hc-search';
          searchInp.placeholder = '🔍 Tìm nhanh công cụ trong Chuyển mô hình...';
          searchInp.value = modelFilterText;
          searchInp.addEventListener('input', function () {
            modelFilterText = searchInp.value;
            var q = slugifyKey(modelFilterText);
            var rawQ = modelFilterText.trim().toLowerCase();
            Array.from(listEl.children).forEach(function (ch) {
              if (!ch.dataset || !ch.dataset.searchKey) return;
              var ok = !rawQ || ch.dataset.searchKey.indexOf(q) !== -1 || (ch.dataset.searchRaw || '').indexOf(rawQ) !== -1;
              ch.style.display = ok ? '' : 'none';
            });
          });
          sec.appendChild(searchInp);
        }

        var listEl = document.createElement('div');
        listEl.className = 'nk-hc-list';

        if (filteredIds.length === 0) {
          var empty = document.createElement('div');
          empty.className = 'nk-hc-empty';
          empty.textContent = zoneOpts.emptyText || (zoneKey === 'row2'
            ? '(Trống — Dòng 2 sẽ tự ẩn, bảng ngang gọn thành 1 dòng duy nhất)'
            : '(Chưa có công cụ nào ở mục này — kéo thả hoặc bấm nút chuyển vào)');
          listEl.appendChild(empty);
        } else {
          filteredIds.forEach(function (id, idx) {
            var it = itemById[id];
            if (!it) return;
            var row = document.createElement('div');
            row.className = 'nk-hc-item';
            row.dataset.searchKey = slugifyKey(it.label);
            row.dataset.searchRaw = String(it.label || '').toLowerCase();
            if (zoneOpts.searchable && modelFilterText.trim()) {
              var fq = slugifyKey(modelFilterText);
              var fraw = modelFilterText.trim().toLowerCase();
              if (row.dataset.searchKey.indexOf(fq) === -1 && row.dataset.searchRaw.indexOf(fraw) === -1) {
                row.style.display = 'none';
              }
            }
            row.draggable = true;
            row.addEventListener('dragstart', function (ev) {
              dragState = { id: id, from: dropTargetZone };
              row.classList.add('dragging');
              try { ev.dataTransfer.setData('text/plain', id); } catch (_) {}
            });
            row.addEventListener('dragend', function () {
              row.classList.remove('dragging');
            });
            row.addEventListener('dragover', function (ev) {
              ev.preventDefault();
              ev.stopPropagation();
              row.classList.add('drop-target');
            });
            row.addEventListener('dragleave', function () {
              row.classList.remove('drop-target');
            });
            row.addEventListener('drop', function (ev) {
              ev.preventDefault();
              ev.stopPropagation();
              row.classList.remove('drop-target');
              if (dragState && dragState.id) {
                dropItemAt(dragState.id, dropTargetZone, id);
                dragState = null;
              }
            });

            var left = document.createElement('div');
            left.className = 'nk-hc-item-left';
            var grip = document.createElement('span');
            grip.className = 'nk-hc-grip';
            grip.textContent = '⋮⋮';
            var name = document.createElement('span');
            name.className = 'nk-hc-item-name';
            name.textContent = it.label;
            var tag = document.createElement('span');
            tag.className = 'nk-hc-item-tag' + (it.category === 'mode' ? ' tag-mode' : '');
            tag.textContent = it.category === 'param'
              ? 'Tham số'
              : (it.category === 'playback'
                ? 'Điều khiển'
                : (it.category === 'system'
                  ? 'Hệ thống'
                  : (it.category === 'mode' ? 'Mô hình' : 'Bật/Tắt')));
            left.appendChild(grip);
            left.appendChild(name);
            left.appendChild(tag);

            var acts = document.createElement('div');
            acts.className = 'nk-hc-acts';

            var isVisibleZone = (zoneKey === 'row1' || zoneKey === 'row2');
            if (isVisibleZone) {
              var bUp = makeSmallBtn('◀', 'Chuyển sang trái', 'nk-hc-mini', function () { moveItem(id, zoneKey, -1); });
              if (idx === 0) bUp.disabled = true;
              var bDn = makeSmallBtn('▶', 'Chuyển sang phải', 'nk-hc-mini', function () { moveItem(id, zoneKey, 1); });
              if (idx === filteredIds.length - 1) bDn.disabled = true;
              acts.appendChild(bUp);
              acts.appendChild(bDn);
            }

            if (zoneKey === 'row1') {
              acts.appendChild(makeSmallBtn('↓ Dòng 2', 'Đưa xuống Dòng 2', 'nk-hc-mini nk-hc-btn-teal', function () { moveItem(id, 'row2'); }));
              if (!it.lockedVisible) {
                var hideLbl1 = it.sourceGroup === 'model' ? '↩ Về menu' : 'Ẩn';
                var hideTip1 = it.sourceGroup === 'model' ? 'Đưa lại vào trong nút 🔄 Chuyển mô hình' : 'Ẩn khỏi thanh ngang (vẫn truy cập được trong ⚙)';
                acts.appendChild(makeSmallBtn(hideLbl1, hideTip1, 'nk-hc-mini nk-hc-btn-muted', function () { moveItem(id, 'hidden'); }));
              }
            } else if (zoneKey === 'row2') {
              acts.appendChild(makeSmallBtn('↑ Dòng 1', 'Đưa lên Dòng 1', 'nk-hc-mini nk-hc-btn-blue', function () { moveItem(id, 'row1'); }));
              if (!it.lockedVisible) {
                var hideLbl2 = it.sourceGroup === 'model' ? '↩ Về menu' : 'Ẩn';
                var hideTip2 = it.sourceGroup === 'model' ? 'Đưa lại vào trong nút 🔄 Chuyển mô hình' : 'Ẩn khỏi thanh ngang';
                acts.appendChild(makeSmallBtn(hideLbl2, hideTip2, 'nk-hc-mini nk-hc-btn-muted', function () { moveItem(id, 'hidden'); }));
              }
            } else {
              acts.appendChild(makeSmallBtn('+ Dòng 1', 'Đưa thẳng ra Dòng 1', 'nk-hc-mini nk-hc-btn-blue', function () { moveItem(id, 'row1'); }));
              acts.appendChild(makeSmallBtn('+ Dòng 2', 'Đưa thẳng ra Dòng 2', 'nk-hc-mini nk-hc-btn-teal', function () { moveItem(id, 'row2'); }));
            }

            row.appendChild(left);
            row.appendChild(acts);
            listEl.appendChild(row);
          });
        }

        sec.appendChild(listEl);
        return sec;
      }

      scrollBody.appendChild(buildZone('row1', '🟦 DÒNG 1 (Hàng trên — Trái → Phải)', '#38BDF8', z.row1));
      scrollBody.appendChild(buildZone('row2', '🟩 DÒNG 2 (Hàng dưới — Trái → Phải)', '#4ADE80', z.row2));
      var modelZoneEl = null;
      if (hasAnyModelItems) {
        modelZoneEl = buildZone(
          'hidden_model',
          '🔄 TRONG "CHUYỂN MÔ HÌNH" (Bấm + Dòng 1 / + Dòng 2 để đưa ra ngoài)',
          '#FACC15',
          hiddenModelIds,
          {
            dropZone: 'hidden',
            extraClass: 'nk-hc-zone-model',
            searchable: true,
            emptyText: '(Tất cả công cụ trong Chuyển mô hình đã được đưa ra ngoài Dòng 1 / Dòng 2)',
          }
        );
        scrollBody.appendChild(modelZoneEl);
      }
      scrollBody.appendChild(buildZone(
        'hidden_other',
        '⬜ ĐANG ẨN KHÁC (Nằm gọn trong menu ⚙)',
        '#94A3B8',
        hiddenOtherIds,
        { dropZone: 'hidden' }
      ));
      dlg.appendChild(scrollBody);

      if (pendingFocusSection === 'model' && modelZoneEl) {
        pendingFocusSection = null;
        setTimeout(function () {
          try { modelZoneEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
        }, 30);
      }

      // Footer
      var foot = document.createElement('div');
      foot.className = 'nk-hc-foot';

      var bReset = makeSmallBtn('↺ Khôi phục mặc định', 'Trả lại thứ tự mặc định ban đầu', 'nk-hc-btn-red', function () {
        resetScopeLayout(editScope, modelKey);
        onApply();
        renderModal();
      });
      var bClose = makeSmallBtn('✓ Xong (Đã tự lưu)', 'Đóng bảng tùy chỉnh', 'nk-hc-btn-green', function () {
        backdrop.remove();
      });

      foot.appendChild(bReset);
      foot.appendChild(bClose);
      dlg.appendChild(foot);
    }

    renderModal();
    document.body.appendChild(backdrop);
  }

  global.NKPhysHorizCustomizer = {
    STORE_KEY: STORE_KEY,
    slugifyKey: slugifyKey,
    classifyPlaybackId: classifyPlaybackId,
    classifyQuickBtnId: classifyQuickBtnId,
    classifyParamId: classifyParamId,
    classifyModeBtnId: classifyModeBtnId,
    loadStore: loadStore,
    saveStore: saveStore,
    resolveItemsLayout: resolveItemsLayout,
    saveScopeLayout: saveScopeLayout,
    resetScopeLayout: resetScopeLayout,
    openCustomizerModal: openCustomizerModal,
  };
})(typeof window !== 'undefined' ? window : globalThis);
