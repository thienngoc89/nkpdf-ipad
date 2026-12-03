/* NKPDF Cloud Drive Client: Google Sign-In + Kho Drive Cá Nhân + Cache Offline IndexedDB */
(function () {
  'use strict';

  const LS_API_URL = 'nkpdf_cloud_api_url';
  const LS_CLIENT_ID = 'nkpdf_cloud_client_id';
  const LS_ID_TOKEN = 'nkpdf_cloud_id_token';
  const LS_USER = 'nkpdf_cloud_user';

  const DB_NAME = 'nkpdf_cloud_drive_db';
  const DB_VERSION = 1;
  const STORE_FILES = 'pdf_files';

  const state = {
    apiUrl: (localStorage.getItem(LS_API_URL) || '').replace(/\/+$/, ''),
    clientId: (localStorage.getItem(LS_CLIENT_ID) || '').trim(),
    idToken: localStorage.getItem(LS_ID_TOKEN) || '',
    user: null,
    authorized: false,
    rootFolderId: null,
    currentFolderId: null,
    breadcrumbs: [],
    folders: [],
    files: [],
    cachedMap: new Map(),
    gsiLoaded: false,
    syncing: false,
  };

  try {
    const rawUser = localStorage.getItem(LS_USER);
    if (rawUser) state.user = JSON.parse(rawUser);
  } catch (_) {}

  // -------------------- IndexedDB Offline Cache --------------------
  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_FILES)) {
          db.createObjectStore(STORE_FILES, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGetAll() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const req = tx.objectStore(STORE_FILES).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPut(rec) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      tx.objectStore(STORE_FILES).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbClear() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      tx.objectStore(STORE_FILES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function refreshCacheMap() {
    try {
      const list = await idbGetAll();
      state.cachedMap = new Map(list.map((r) => [r.id, r]));
    } catch (_) {
      state.cachedMap = new Map();
    }
  }

  // -------------------- Helpers --------------------
  function isTokenValid(token) {
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return !payload.exp || payload.exp * 1000 > Date.now() + 30000;
    } catch (_) {
      return false;
    }
  }

  function formatSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatDate(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch (_) {
      return '';
    }
  }

  function setStatus(msg, tone) {
    const el = document.getElementById('cd-status-bar');
    if (!el) return;
    el.textContent = msg;
    el.style.background =
      tone === 'error' ? '#FEE2E2' : tone === 'ok' ? '#DCFCE7' : tone === 'warn' ? '#FEF3C7' : '#EFF6FF';
    el.style.color =
      tone === 'error' ? '#991B1B' : tone === 'ok' ? '#166534' : tone === 'warn' ? '#92400E' : '#1E3A8A';
  }

  function updateTopButtonBadge(newCount) {
    const btn = document.getElementById('top-btn-cloud-drive');
    if (!btn) return;
    const span = btn.querySelector('span');
    if (!span) return;
    span.textContent = newCount > 0 ? `☁️ Kho Drive (${newCount})` : '☁️ Kho Drive';
  }

  async function apiFetch(path) {
    if (!state.apiUrl) throw new Error('Chưa cấu hình Worker API URL.');
    const resp = await fetch(`${state.apiUrl}${path}`, {
      headers: { Authorization: `Bearer ${state.idToken}` },
    });
    if (resp.status === 401) {
      signOut(false);
      throw new Error('Phiên đăng nhập Google đã hết hạn. Vui lòng đăng nhập lại.');
    }
    if (!resp.ok) {
      let msg = `Lỗi máy chủ (${resp.status})`;
      try {
        const j = await resp.json();
        if (j.error) msg = j.error;
      } catch (_) {}
      throw new Error(msg);
    }
    return resp;
  }

  // -------------------- Google Identity Services --------------------
  function loadGsiScript() {
    if (window.google && window.google.accounts && window.google.accounts.id) {
      state.gsiLoaded = true;
      return Promise.resolve();
    }
    if (!navigator.onLine) return Promise.reject(new Error('Đang ngoại tuyến'));
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (existing) {
        existing.addEventListener('load', () => {
          state.gsiLoaded = true;
          resolve();
        });
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = () => {
        state.gsiLoaded = true;
        resolve();
      };
      s.onerror = () => reject(new Error('Không tải được Google Sign-In'));
      document.head.appendChild(s);
    });
  }

  async function renderGoogleButton() {
    const host = document.getElementById('cd-google-btn-host');
    if (!host) return;
    host.innerHTML = '';
    if (!state.clientId) {
      host.innerHTML = '<div style="font-size:12px;color:#B45309">Vui lòng bấm <b>⚙ Cấu hình</b> để nhập Google Client ID và Worker URL.</div>';
      return;
    }
    try {
      await loadGsiScript();
      window.google.accounts.id.initialize({
        client_id: state.clientId,
        callback: handleGoogleCredential,
        auto_select: false,
      });
      window.google.accounts.id.renderButton(host, {
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        locale: 'vi',
        width: 260,
      });
    } catch (err) {
      host.innerHTML = `<div style="font-size:12px;color:#991B1B">${err.message}</div>`;
    }
  }

  async function handleGoogleCredential(response) {
    if (!response || !response.credential) return;
    state.idToken = response.credential;
    localStorage.setItem(LS_ID_TOKEN, state.idToken);
    await connectAndLoadRoot();
  }

  function signOut(clearCacheToo) {
    state.idToken = '';
    state.user = null;
    state.authorized = false;
    state.rootFolderId = null;
    state.currentFolderId = null;
    state.breadcrumbs = [];
    state.folders = [];
    state.files = [];
    localStorage.removeItem(LS_ID_TOKEN);
    localStorage.removeItem(LS_USER);
    updateTopButtonBadge(0);
    if (clearCacheToo) idbClear().then(refreshCacheMap);
    renderModalState();
  }

  // -------------------- Cloud Sync & Navigation --------------------
  async function connectAndLoadRoot() {
    await refreshCacheMap();
    if (!state.apiUrl || !isTokenValid(state.idToken)) {
      renderModalState();
      return;
    }
    setStatus('Đang xác thực tài khoản và kiểm tra kho Drive...', 'info');
    try {
      const meResp = await apiFetch('/api/me');
      const me = await meResp.json();
      state.user = me.user || null;
      state.authorized = Boolean(me.authorized);
      state.rootFolderId = me.folderId || null;
      if (state.user) localStorage.setItem(LS_USER, JSON.stringify(state.user));

      if (!state.authorized || !state.rootFolderId) {
        setStatus(
          me.status === 'expired'
            ? 'Tài khoản NKPDF đã hết hạn. Vui lòng liên hệ quản trị viên.'
            : `Email ${me.user?.email || ''} chưa được cấp kho Drive NKPDF.`,
          'error'
        );
        renderModalState();
        return;
      }

      state.breadcrumbs = [{ id: state.rootFolderId, name: 'Kho của tôi' }];
      await loadFolder(state.rootFolderId);
    } catch (err) {
      if (!navigator.onLine && state.cachedMap.size > 0) {
        setStatus(`Đang ngoại tuyến — hiển thị ${state.cachedMap.size} tệp đã lưu trên iPad.`, 'warn');
      } else {
        setStatus(err.message || 'Không kết nối được máy chủ Cloud Drive.', 'error');
      }
      renderModalState();
    }
  }

  async function loadFolder(folderId) {
    setStatus('Đang tải danh sách tài liệu từ Google Drive...', 'info');
    const resp = await apiFetch(`/api/files?folderId=${encodeURIComponent(folderId)}`);
    const data = await resp.json();
    state.currentFolderId = data.folderId;
    state.folders = data.folders || [];
    state.files = data.files || [];

    const pendingCount = countNewOrUpdated(state.files);
    updateTopButtonBadge(pendingCount);
    setStatus(
      pendingCount > 0
        ? `Đồng bộ xong: có ${pendingCount} tệp mới/cập nhật trong thư mục này.`
        : `Đã cập nhật mới nhất (${state.files.length} tệp PDF).`,
      pendingCount > 0 ? 'warn' : 'ok'
    );
    renderModalState();
  }

  function countNewOrUpdated(files) {
    let n = 0;
    for (const f of files) {
      const cached = state.cachedMap.get(f.id);
      if (!cached || cached.modifiedTime !== f.modifiedTime) n++;
    }
    return n;
  }

  async function downloadAndCacheFile(fileMeta) {
    const resp = await apiFetch(`/api/file/${encodeURIComponent(fileMeta.id)}`);
    const buf = await resp.arrayBuffer();
    const rec = {
      id: fileMeta.id,
      name: fileMeta.name,
      modifiedTime: fileMeta.modifiedTime,
      size: fileMeta.size || buf.byteLength,
      folderId: state.currentFolderId || state.rootFolderId || '',
      savedAt: new Date().toISOString(),
      bytes: buf,
    };
    await idbPut(rec);
    state.cachedMap.set(fileMeta.id, rec);
    return rec;
  }

  async function openDriveFile(fileMeta) {
    try {
      const cached = state.cachedMap.get(fileMeta.id);
      const isUpToDate = cached && cached.modifiedTime === fileMeta.modifiedTime && cached.bytes;
      let rec = cached;

      if (!isUpToDate) {
        if (!navigator.onLine && cached && cached.bytes) {
          setStatus(`Đang ngoại tuyến: mở bản đã lưu (${fileMeta.name})...`, 'warn');
        } else {
          setStatus(`Đang tải "${fileMeta.name}" từ Drive...`, 'info');
          rec = await downloadAndCacheFile(fileMeta);
        }
      }

      if (!rec || !rec.bytes) {
        setStatus('Không có dữ liệu PDF để mở.', 'error');
        return;
      }

      if (typeof window.nkpdfLoadPdfBytes === 'function') {
        await window.nkpdfLoadPdfBytes(new Uint8Array(rec.bytes), rec.name);
        closeModal();
      } else {
        setStatus('Trình đọc PDF chưa sẵn sàng.', 'error');
      }
      renderModalState();
    } catch (err) {
      setStatus(err.message || 'Lỗi mở tệp từ Drive.', 'error');
    }
  }

  async function syncAllCurrentFolder() {
    if (state.syncing) return;
    const toSync = state.files.filter((f) => {
      const c = state.cachedMap.get(f.id);
      return !c || c.modifiedTime !== f.modifiedTime;
    });
    if (toSync.length === 0) {
      setStatus('Tất cả tệp trong thư mục đã được tải mới nhất để dạy Offline!', 'ok');
      return;
    }
    state.syncing = true;
    try {
      for (let i = 0; i < toSync.length; i++) {
        const f = toSync[i];
        setStatus(`Đang đồng bộ Offline (${i + 1}/${toSync.length}): ${f.name}...`, 'info');
        await downloadAndCacheFile(f);
        renderModalState();
      }
      updateTopButtonBadge(0);
      setStatus(`Đã đồng bộ xong ${toSync.length} tệp để dùng Offline trên lớp!`, 'ok');
    } catch (err) {
      setStatus(`Lỗi đồng bộ: ${err.message}`, 'error');
    } finally {
      state.syncing = false;
      renderModalState();
    }
  }

  // -------------------- Render UI --------------------
  function renderModalState() {
    const authBox = document.getElementById('cd-auth-box');
    const userBar = document.getElementById('cd-user-bar');
    const browserBox = document.getElementById('cd-browser-box');
    const cfgBox = document.getElementById('cd-config-box');
    const apiInput = document.getElementById('cd-cfg-api');
    const clientInput = document.getElementById('cd-cfg-client');

    if (apiInput && !apiInput.value) apiInput.value = state.apiUrl;
    if (clientInput && !clientInput.value) clientInput.value = state.clientId;

    const signedIn = isTokenValid(state.idToken) && state.user;
    if (authBox) authBox.classList.toggle('hidden', Boolean(signedIn));
    if (userBar) {
      userBar.classList.toggle('hidden', !signedIn);
      if (signedIn) {
        const nameEl = document.getElementById('cd-user-name');
        const emailEl = document.getElementById('cd-user-email');
        if (nameEl) nameEl.textContent = state.user.name || state.user.email;
        if (emailEl) emailEl.textContent = state.user.email || '';
      }
    }

    if (!signedIn) {
      renderGoogleButton();
    }

    // Hiển thị danh sách (Online từ Drive hoặc Offline từ IndexedDB)
    const showOfflineOnly = !navigator.onLine && state.cachedMap.size > 0 && state.files.length === 0;
    if (browserBox) browserBox.classList.toggle('hidden', !signedIn && !showOfflineOnly);

    const bcEl = document.getElementById('cd-breadcrumbs');
    if (bcEl) {
      bcEl.innerHTML = '';
      state.breadcrumbs.forEach((b, idx) => {
        if (idx > 0) {
          const sep = document.createElement('span');
          sep.textContent = ' › ';
          sep.style.color = '#94A3B8';
          bcEl.appendChild(sep);
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = b.name;
        btn.style.cssText = 'border:none;background:transparent;color:#0369A1;font-weight:700;cursor:pointer;padding:2px 4px;font-size:12.5px';
        btn.onclick = () => {
          state.breadcrumbs = state.breadcrumbs.slice(0, idx + 1);
          loadFolder(b.id);
        };
        bcEl.appendChild(btn);
      });
    }

    const listEl = document.getElementById('cd-file-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (showOfflineOnly) {
      for (const rec of state.cachedMap.values()) {
        listEl.appendChild(buildFileRow(rec, true));
      }
      return;
    }

    for (const folder of state.folders) {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;padding:9px 10px;border-bottom:1px solid #E2E8F0;cursor:pointer;background:#F8FAFC';
      row.innerHTML = `<div style="display:flex;align-items:center;gap:8px;font-weight:700;color:#0F172A;font-size:13px"><span>📁</span><span>${escapeHtml(folder.name)}</span></div><span style="font-size:12px;color:#64748B">Mở ›</span>`;
      row.onclick = () => {
        state.breadcrumbs.push({ id: folder.id, name: folder.name });
        loadFolder(folder.id);
      };
      listEl.appendChild(row);
    }

    for (const file of state.files) {
      listEl.appendChild(buildFileRow(file, false));
    }

    if (state.folders.length === 0 && state.files.length === 0 && signedIn && state.authorized) {
      listEl.innerHTML = '<div style="padding:20px;text-align:center;color:#64748B;font-size:13px">Thư mục này chưa có tệp PDF nào.</div>';
    }

    if (cfgBox && (!state.apiUrl || !state.clientId)) {
      cfgBox.classList.remove('hidden');
    }
  }

  function buildFileRow(file, offlineOnly) {
    const cached = state.cachedMap.get(file.id);
    let badgeHtml = '<span style="background:#DBEAFE;color:#1E40AF;padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700">🆕 Mới</span>';
    if (offlineOnly || (cached && cached.modifiedTime === file.modifiedTime)) {
      badgeHtml = '<span style="background:#DCFCE7;color:#166534;padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700">✔ Offline</span>';
    } else if (cached && cached.modifiedTime !== file.modifiedTime) {
      badgeHtml = '<span style="background:#FEF3C7;color:#92400E;padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700">🔄 Cập nhật</span>';
    }

    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;border-bottom:1px solid #E2E8F0;cursor:pointer;background:#FFFFFF';
    row.innerHTML = `
      <div style="min-width:0;flex:1">
        <div style="font-weight:600;color:#0F172A;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📄 ${escapeHtml(file.name)}</div>
        <div style="font-size:11px;color:#64748B;margin-top:2px">${formatSize(file.size)} ${file.modifiedTime ? '• ' + formatDate(file.modifiedTime) : ''}</div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">${badgeHtml}</div>
    `;
    row.onclick = () => openDriveFile(file);
    return row;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function openModal() {
    const modal = document.getElementById('ModalCloudDrive');
    if (!modal) return;
    modal.classList.remove('hidden');
    refreshCacheMap().then(() => {
      if (isTokenValid(state.idToken) && state.apiUrl && navigator.onLine && state.files.length === 0) {
        connectAndLoadRoot();
      } else {
        renderModalState();
      }
    });
  }

  function closeModal() {
    const modal = document.getElementById('ModalCloudDrive');
    if (modal) modal.classList.add('hidden');
  }

  // -------------------- Init --------------------
  document.addEventListener('DOMContentLoaded', () => {
    const openBtn = document.getElementById('top-btn-cloud-drive');
    const closeBtn = document.getElementById('close-cloud-drive-modal');
    const syncBtn = document.getElementById('cd-btn-sync-all');
    const clearCacheBtn = document.getElementById('cd-btn-clear-cache');
    const signOutBtn = document.getElementById('cd-btn-signout');
    const toggleCfgBtn = document.getElementById('cd-btn-toggle-cfg');
    const saveCfgBtn = document.getElementById('cd-btn-save-cfg');

    if (openBtn) openBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (syncBtn) syncBtn.addEventListener('click', syncAllCurrentFolder);
    if (clearCacheBtn) {
      clearCacheBtn.addEventListener('click', async () => {
        await idbClear();
        await refreshCacheMap();
        setStatus('Đã xóa bộ nhớ đệm Offline trên iPad.', 'info');
        renderModalState();
      });
    }
    if (signOutBtn) signOutBtn.addEventListener('click', () => signOut(false));
    if (toggleCfgBtn) {
      toggleCfgBtn.addEventListener('click', () => {
        const box = document.getElementById('cd-config-box');
        if (box) box.classList.toggle('hidden');
      });
    }
    if (saveCfgBtn) {
      saveCfgBtn.addEventListener('click', () => {
        const api = (document.getElementById('cd-cfg-api')?.value || '').trim().replace(/\/+$/, '');
        const cid = (document.getElementById('cd-cfg-client')?.value || '').trim();
        state.apiUrl = api;
        state.clientId = cid;
        localStorage.setItem(LS_API_URL, api);
        localStorage.setItem(LS_CLIENT_ID, cid);
        const box = document.getElementById('cd-config-box');
        if (box && api && cid) box.classList.add('hidden');
        setStatus('Đã lưu cấu hình kết nối Cloud Drive.', 'ok');
        if (isTokenValid(state.idToken)) connectAndLoadRoot();
        else renderModalState();
      });
    }

    // Kiểm tra ngầm khi khởi động nếu đã đăng nhập trước đó
    refreshCacheMap().then(() => {
      if (navigator.onLine && state.apiUrl && isTokenValid(state.idToken)) {
        connectAndLoadRoot().catch(() => {});
      }
    });
  });
})();
