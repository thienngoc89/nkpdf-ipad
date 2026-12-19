/* ============================================================================
 * NKPDF 2.9 iPad / Web PWA — Module Camera Nổi (PiP), Micro & Loa Trợ Giảng
 * - Gọn nhẹ, 100% thuần trình duyệt (không cần OBS, không cần server ngoài).
 * - Tương thích mượt trên cả iPad (Safari PWA) lẫn PC (Chrome / Edge).
 * - Bảo vệ tuyệt đối: không cướp nét vẽ Apple Pencil, không tự bật Loa gây hú.
 * ============================================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'nkpdf_camera_audio_v1';
  const SHAPES = ['circle', 'rounded', 'wide'];
  const SHAPE_LABELS = {
    circle: '⭕ Tròn',
    rounded: '▢ Bo góc',
    wide: '▭ 16:9'
  };
  const SHAPE_ICONS = {
    circle: '⭕',
    rounded: '▢',
    wide: '▭'
  };

  const DEFAULT_PREFS = {
    xPct: 0.84,          // Vị trí góc dưới phải (tỷ lệ viewport để xoay iPad không bị lệch)
    yPct: 0.78,
    size: 200,           // px (chiều rộng cơ sở, từ 110 đến 420)
    shape: 'circle',     // 'circle' | 'rounded' | 'wide'
    mirror: true,        // Lật gương ngang cho camera trước
    quality: 'hd',       // 'hd' (720p) | 'sd' (480p tiết kiệm pin iPad)
    facingMode: 'user',  // 'user' | 'environment'
    camDeviceId: '',
    micDeviceId: '',
    micGain: 100,        // 50 - 200 (%)
    aec: true,           // Chống vọng + lọc ồn
    spkDeviceId: '',
    spkVol: 80           // 0 - 150 (%)
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_PREFS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch (_) {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs(p) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch (_) {}
  }

  const state = {
    prefs: loadPrefs(),
    camOn: false,
    micOn: false,
    spkOn: false,        // Luôn mặc định TẮT khi mới mở trang để tránh hú rít
    popoverOpen: false,
    controlsVisible: false,
    controlsHideTimer: null,

    camStream: null,
    micStream: null,

    audioCtx: null,
    micSource: null,
    micGainNode: null,
    analyserNode: null,
    compressorNode: null,
    spkGainNode: null,
    spkDestNode: null,
    spkAudioEl: null,

    vuRafId: 0,
    vuLevel: 0,

    videoDevices: [],
    audioInDevices: [],
    audioOutDevices: [],
    supportsSinkId: typeof HTMLMediaElement !== 'undefined' && typeof HTMLMediaElement.prototype.setSinkId === 'function'
  };

  // Tham chiếu DOM chính
  let btnTopCam = null;
  let btnTopAudio = null;
  let bubbleEl = null;
  let videoEl = null;
  let ringEl = null;
  let badgeEl = null;
  let popoverEl = null;
  let errBoxEl = null;

  // Helpers kích thước khung Camera theo hình dáng
  function getBubbleDims() {
    const base = Math.max(110, Math.min(420, Number(state.prefs.size) || 200));
    if (state.prefs.shape === 'wide') {
      const w = Math.round(base * 1.42);
      const h = Math.round(w * 9 / 16);
      return { w, h };
    }
    return { w: base, h: base };
  }

  function showToastSafe(msg) {
    try {
      if (typeof window.showToast === 'function') {
        window.showToast(msg);
        return;
      }
      const tb = document.getElementById('ToastBanner') || document.querySelector('.toast-banner');
      if (tb) {
        tb.textContent = msg;
        tb.classList.add('show');
        clearTimeout(tb._nkCamT);
        tb._nkCamT = setTimeout(() => tb.classList.remove('show'), 2600);
      }
    } catch (_) {}
  }

  function setErrorMsg(msg) {
    if (!errBoxEl) return;
    if (!msg) {
      errBoxEl.textContent = '';
      errBoxEl.classList.add('hidden');
    } else {
      errBoxEl.textContent = msg;
      errBoxEl.classList.remove('hidden');
    }
  }

  function hasMediaDevicesApi() {
    return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');
  }

  function explainMediaError(err, kind) {
    const name = (err && err.name) || '';
    if (!hasMediaDevicesApi()) {
      return 'Trình duyệt yêu cầu kết nối bảo mật HTTPS (hoặc localhost) để mở Camera/Micro. Thầy hãy mở bằng link HTTPS chính thức của NKPDF PWA.';
    }
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return `Chưa được cấp quyền ${kind}. Thầy hãy bấm biểu tượng ổ khóa / chữ "AA" trên thanh địa chỉ trình duyệt để Cho phép ${kind}.`;
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return `Không tìm thấy thiết bị ${kind} nào đang kết nối trên máy.`;
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return `${kind} đang bị ứng dụng khác (Zoom/Meet/OBS...) chiếm dụng. Thầy hãy tắt ứng dụng kia rồi bật lại.`;
    }
    if (name === 'OverconstrainedError') {
      return `Thiết bị ${kind} đã chọn không khả dụng, hãy chuyển về Mặc định.`;
    }
    return `Không mở được ${kind}: ${(err && err.message) || name || 'Lỗi không xác định'}.`;
  }

  // ==========================================================================
  // 1. KHỞI TẠO GIAO DIỆN (BONG BÓNG CAMERA + POPOVER CÀI ĐẶT CAMERA/MIC/LOA)
  // ==========================================================================
  function injectDom() {
    if (document.getElementById('NkCameraBubble')) return;

    // 1A. Bong bóng Camera nổi (#NkCameraBubble)
    bubbleEl = document.createElement('div');
    bubbleEl.id = 'NkCameraBubble';
    bubbleEl.className = 'nk-cam-bubble hidden shape-circle';
    bubbleEl.setAttribute('aria-label', 'Camera nổi giáo viên');
    bubbleEl.innerHTML = `
      <div class="nk-cam-ring" id="nk-cam-ring"></div>
      <div class="nk-cam-frame" id="nk-cam-frame">
        <video id="nk-cam-video" autoplay playsinline webkit-playsinline muted></video>
      </div>
      <div class="nk-cam-badge hidden" id="nk-cam-badge"></div>
      <div class="nk-cam-minibar" id="nk-cam-minibar">
        <button type="button" class="nk-cam-mbtn" data-camact="mirror" title="Lật gương ngang">↔</button>
        <button type="button" class="nk-cam-mbtn" data-camact="shape" title="Đổi kiểu khung (Tròn / Bo góc / 16:9)">⭕</button>
        <button type="button" class="nk-cam-mbtn" data-camact="flip" title="Đổi Camera trước / sau hoặc Webcam khác">🔄</button>
        <button type="button" class="nk-cam-mbtn" data-camact="mic" title="Bật / Tắt Micro">🎤</button>
        <button type="button" class="nk-cam-mbtn" data-camact="spk" title="Bật / Tắt Loa trợ giảng">🔊</button>
        <button type="button" class="nk-cam-mbtn" data-camact="settings" title="Mở cài đặt Camera · Mic · Loa">⚙</button>
        <button type="button" class="nk-cam-mbtn nk-cam-mbtn-close" data-camact="close" title="Tắt Camera">✕</button>
      </div>
      <div class="nk-cam-resize" id="nk-cam-resize" title="Kéo để phóng to / thu nhỏ Camera">⤡</div>
    `;
    document.body.appendChild(bubbleEl);

    videoEl = document.getElementById('nk-cam-video');
    ringEl = document.getElementById('nk-cam-ring');
    badgeEl = document.getElementById('nk-cam-badge');

    // 1B. Thẻ <audio> ẩn dùng để điều hướng Loa đầu ra (setSinkId trên Chrome/Edge PC)
    state.spkAudioEl = document.createElement('audio');
    state.spkAudioEl.id = 'nk-spk-monitor-audio';
    state.spkAudioEl.autoplay = true;
    state.spkAudioEl.playsInline = true;
    state.spkAudioEl.muted = true;
    state.spkAudioEl.style.display = 'none';
    document.body.appendChild(state.spkAudioEl);

    // 1C. Popover điều khiển Camera · Micro · Loa (#NkMediaPopover)
    popoverEl = document.createElement('div');
    popoverEl.id = 'NkMediaPopover';
    popoverEl.className = 'nk-media-popover hidden';
    popoverEl.setAttribute('role', 'dialog');
    popoverEl.setAttribute('aria-label', 'Điều khiển Camera, Micro và Loa');
    popoverEl.innerHTML = `
      <div class="nk-mp-header">
        <span>🎥 Camera · 🎤 Micro · 🔊 Loa</span>
        <button type="button" class="nk-mp-close" id="nk-mp-close" title="Đóng bảng">✕</button>
      </div>
      <div class="nk-mp-body">
        <div class="nk-mp-error hidden" id="nk-mp-error"></div>

        <!-- KHỐI 1: CAMERA NỔI -->
        <div class="nk-mp-section">
          <div class="nk-mp-sec-head">
            <span class="nk-mp-sec-title">📹 Camera nổi</span>
            <label class="nk-switch">
              <input type="checkbox" id="nk-sw-cam" />
              <span class="nk-slider"></span>
            </label>
          </div>
          <div class="nk-mp-row">
            <select id="nk-cam-select" class="nk-mp-select" title="Chọn thiết bị Camera">
              <option value="">Camera mặc định (Trước)</option>
            </select>
            <button type="button" class="nk-mp-btn-sm" id="nk-btn-flip-cam" title="Đổi Camera trước / sau">🔄 Đổi</button>
          </div>
          <div class="nk-mp-row nk-mp-shapes">
            <button type="button" class="nk-shape-chip" data-shape="circle">⭕ Tròn</button>
            <button type="button" class="nk-shape-chip" data-shape="rounded">▢ Bo góc</button>
            <button type="button" class="nk-shape-chip" data-shape="wide">▭ 16:9</button>
          </div>
          <div class="nk-mp-row">
            <span class="nk-mp-lbl">Cỡ khung</span>
            <input type="range" id="nk-cam-size" min="110" max="420" step="10" value="200" class="nk-mp-range" />
            <span class="nk-mp-val" id="nk-cam-size-val">200px</span>
          </div>
          <div class="nk-mp-row nk-mp-between">
            <label class="nk-mp-chk"><input type="checkbox" id="nk-cam-mirror" checked /> Lật gương</label>
            <label class="nk-mp-chk"><input type="checkbox" id="nk-cam-hd" checked /> Nét HD</label>
            <div class="nk-mp-snaps" title="Đưa nhanh Camera về 4 góc">
              <button type="button" class="nk-snap-btn" data-snap="tl" title="Góc trên trái">↖</button>
              <button type="button" class="nk-snap-btn" data-snap="tr" title="Góc trên phải">↗</button>
              <button type="button" class="nk-snap-btn" data-snap="bl" title="Góc dưới trái">↙</button>
              <button type="button" class="nk-snap-btn" data-snap="br" title="Góc dưới phải">↘</button>
            </div>
          </div>
        </div>

        <!-- KHỐI 2: MICRO -->
        <div class="nk-mp-section">
          <div class="nk-mp-sec-head">
            <span class="nk-mp-sec-title">🎤 Micro</span>
            <label class="nk-switch">
              <input type="checkbox" id="nk-sw-mic" />
              <span class="nk-slider"></span>
            </label>
          </div>
          <div class="nk-mp-row">
            <select id="nk-mic-select" class="nk-mp-select" title="Chọn thiết bị Micro">
              <option value="">Micro mặc định</option>
            </select>
          </div>
          <div class="nk-mp-row">
            <span class="nk-mp-lbl">Sóng âm</span>
            <div class="nk-vu-track">
              <div class="nk-vu-fill" id="nk-vu-fill"></div>
            </div>
            <span class="nk-mp-val" id="nk-vu-val">0%</span>
          </div>
          <div class="nk-mp-row">
            <span class="nk-mp-lbl">Độ nhạy</span>
            <input type="range" id="nk-mic-gain" min="50" max="200" step="5" value="100" class="nk-mp-range" />
            <span class="nk-mp-val" id="nk-mic-gain-val">100%</span>
          </div>
          <div class="nk-mp-row">
            <label class="nk-mp-chk"><input type="checkbox" id="nk-mic-aec" checked /> Lọc ồn &amp; chống vọng (khuyên bật)</label>
          </div>
        </div>

        <!-- KHỐI 3: LOA TRỢ GIẢNG & KIỂM TRA LOA -->
        <div class="nk-mp-section">
          <div class="nk-mp-sec-head">
            <span class="nk-mp-sec-title">🔊 Loa (Phát tiếng Mic ra Loa)</span>
            <label class="nk-switch">
              <input type="checkbox" id="nk-sw-spk" />
              <span class="nk-slider nk-slider-spk"></span>
            </label>
          </div>
          <div class="nk-mp-hint hidden" id="nk-spk-warn">
            ⚠️ Đang phát tiếng Micro ra Loa — nên hướng loa ra phía lớp hoặc dùng tai nghe để tránh hú.
          </div>
          <div class="nk-mp-row">
            <select id="nk-spk-select" class="nk-mp-select" title="Chọn thiết bị Loa đầu ra">
              <option value="">Loa mặc định của máy</option>
            </select>
            <button type="button" class="nk-mp-btn-sm nk-mp-btn-test" id="nk-btn-test-spk" title="Phát âm chuông ngắn để kiểm tra Loa">🔔 Thử loa</button>
          </div>
          <div class="nk-mp-row">
            <span class="nk-mp-lbl">Âm lượng</span>
            <input type="range" id="nk-spk-vol" min="0" max="150" step="5" value="80" class="nk-mp-range" />
            <span class="nk-mp-val" id="nk-spk-vol-val">80%</span>
          </div>
          <div class="nk-mp-note hidden" id="nk-spk-ipad-note">
            💡 Trên iPad: chọn Loa ngoài / Bluetooth / AirPlay trong Trung tâm điều khiển iPadOS.
          </div>
        </div>

        <div class="nk-mp-footer">
          <button type="button" class="nk-mp-btn-stopall" id="nk-btn-stop-all">⏹ Tắt hết Camera · Mic · Loa</button>
        </div>
      </div>
    `;
    document.body.appendChild(popoverEl);
    errBoxEl = document.getElementById('nk-mp-error');

    if (!state.supportsSinkId) {
      const note = document.getElementById('nk-spk-ipad-note');
      if (note) note.classList.remove('hidden');
    }
  }

  // ==========================================================================
  // 2. QUẢN LÝ THIẾT BỊ (CAMERA, MICRO, LOA)
  // ==========================================================================
  async function refreshDevices() {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      state.videoDevices = list.filter((d) => d.kind === 'videoinput');
      state.audioInDevices = list.filter((d) => d.kind === 'audioinput');
      state.audioOutDevices = list.filter((d) => d.kind === 'audiooutput');
      renderDeviceSelects();
    } catch (_) {}
  }

  function renderDeviceSelects() {
    const camSel = document.getElementById('nk-cam-select');
    if (camSel) {
      const cur = state.prefs.camDeviceId || '';
      camSel.innerHTML = '';
      const defOpt = document.createElement('option');
      defOpt.value = '';
      defOpt.textContent = state.prefs.facingMode === 'environment' ? 'Mặc định (Camera sau)' : 'Mặc định (Camera trước)';
      camSel.appendChild(defOpt);
      state.videoDevices.forEach((d, idx) => {
        if (!d.deviceId) return;
        const opt = document.createElement('option');
        opt.value = d.deviceId;
        opt.textContent = d.label || `Camera ${idx + 1}`;
        camSel.appendChild(opt);
      });
      if (cur && Array.from(camSel.options).some((o) => o.value === cur)) {
        camSel.value = cur;
      } else {
        camSel.value = '';
      }
    }

    const micSel = document.getElementById('nk-mic-select');
    if (micSel) {
      const cur = state.prefs.micDeviceId || '';
      micSel.innerHTML = '<option value="">Micro mặc định</option>';
      state.audioInDevices.forEach((d, idx) => {
        if (!d.deviceId) return;
        const opt = document.createElement('option');
        opt.value = d.deviceId;
        opt.textContent = d.label || `Micro ${idx + 1}`;
        micSel.appendChild(opt);
      });
      if (cur && Array.from(micSel.options).some((o) => o.value === cur)) {
        micSel.value = cur;
      } else {
        micSel.value = '';
      }
    }

    const spkSel = document.getElementById('nk-spk-select');
    if (spkSel) {
      const cur = state.prefs.spkDeviceId || '';
      spkSel.innerHTML = '<option value="">Loa mặc định của máy</option>';
      state.audioOutDevices.forEach((d, idx) => {
        if (!d.deviceId) return;
        const opt = document.createElement('option');
        opt.value = d.deviceId;
        opt.textContent = d.label || `Loa ${idx + 1}`;
        spkSel.appendChild(opt);
      });
      if (cur && Array.from(spkSel.options).some((o) => o.value === cur)) {
        spkSel.value = cur;
      } else {
        spkSel.value = '';
      }
      spkSel.disabled = !state.supportsSinkId && state.audioOutDevices.length <= 1;
    }
  }

  // ==========================================================================
  // 3. CAMERA NỔI (BẬT / TẮT / ĐỔI CAM / KÉO THẢ / CO GIÃN)
  // ==========================================================================
  function stopCameraTracks() {
    if (state.camStream) {
      state.camStream.getTracks().forEach((t) => {
        try { t.stop(); } catch (_) {}
      });
      state.camStream = null;
    }
    if (videoEl) {
      try { videoEl.srcObject = null; } catch (_) {}
    }
  }

  async function startCamera() {
    setErrorMsg('');
    if (!hasMediaDevicesApi()) {
      const msg = explainMediaError(null, 'Camera');
      setErrorMsg(msg);
      openPopover();
      return false;
    }

    stopCameraTracks();

    const isHD = state.prefs.quality === 'hd';
    const videoConstraints = {
      width: { ideal: isHD ? 1280 : 640 },
      height: { ideal: isHD ? 720 : 480 }
    };
    if (state.prefs.camDeviceId) {
      videoConstraints.deviceId = { exact: state.prefs.camDeviceId };
    } else {
      videoConstraints.facingMode = { ideal: state.prefs.facingMode || 'user' };
    }

    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
    } catch (err) {
      // Nếu deviceId cũ không còn cắm vào máy -> tự lùi về camera mặc định
      if (state.prefs.camDeviceId && (err.name === 'OverconstrainedError' || err.name === 'NotFoundError')) {
        state.prefs.camDeviceId = '';
        savePrefs(state.prefs);
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: state.prefs.facingMode || 'user' } },
            audio: false
          });
        } catch (err2) {
          setErrorMsg(explainMediaError(err2, 'Camera'));
          state.camOn = false;
          syncAllUi();
          openPopover();
          return false;
        }
      } else {
        setErrorMsg(explainMediaError(err, 'Camera'));
        state.camOn = false;
        syncAllUi();
        openPopover();
        return false;
      }
    }

    state.camStream = stream;
    state.camOn = true;
    if (videoEl) {
      videoEl.srcObject = stream;
      try { await videoEl.play(); } catch (_) {}
    }
    if (bubbleEl) {
      bubbleEl.classList.remove('hidden');
      applyBubbleLayout();
    }
    refreshDevices();
    syncAllUi();
    showToastSafe('📹 Đã bật Camera nổi');
    return true;
  }

  function stopCamera() {
    stopCameraTracks();
    state.camOn = false;
    if (bubbleEl) bubbleEl.classList.add('hidden');
    syncAllUi();
    showToastSafe('📹 Đã tắt Camera nổi');
  }

  async function toggleCamera() {
    if (state.camOn) {
      stopCamera();
    } else {
      await startCamera();
    }
  }

  async function flipCamera() {
    if (state.videoDevices.length >= 2) {
      const ids = state.videoDevices.map((d) => d.deviceId).filter(Boolean);
      const curTrack = state.camStream && state.camStream.getVideoTracks()[0];
      const curId = (curTrack && curTrack.getSettings && curTrack.getSettings().deviceId) || state.prefs.camDeviceId || '';
      const idx = ids.indexOf(curId);
      const nextId = ids[(idx + 1) % ids.length];
      state.prefs.camDeviceId = nextId;
      // Tự tắt lật gương nếu chuyển sang camera sau (back/rear/environment)
      const dev = state.videoDevices.find((d) => d.deviceId === nextId);
      if (dev && /back|rear|sau|environment/i.test(dev.label || '')) {
        state.prefs.mirror = false;
        state.prefs.facingMode = 'environment';
      } else if (dev && /front|trước|facetime|user/i.test(dev.label || '')) {
        state.prefs.mirror = true;
        state.prefs.facingMode = 'user';
      }
    } else {
      state.prefs.camDeviceId = '';
      state.prefs.facingMode = state.prefs.facingMode === 'environment' ? 'user' : 'environment';
      state.prefs.mirror = state.prefs.facingMode === 'user';
    }
    savePrefs(state.prefs);
    if (state.camOn) {
      await startCamera();
    } else {
      syncAllUi();
    }
  }

  // ==========================================================================
  // 4. MICRO & LOA TRỢ GIẢNG (WEB AUDIO API + CHỐNG VỠ TIẾNG + VU METER)
  // ==========================================================================
  function ensureAudioContext() {
    if (!state.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      state.audioCtx = new AC({ latencyHint: 'interactive' });
    }
    if (state.audioCtx.state === 'suspended') {
      state.audioCtx.resume().catch(() => {});
    }
    return state.audioCtx;
  }

  function disconnectAudioNodes() {
    if (state.vuRafId) {
      cancelAnimationFrame(state.vuRafId);
      state.vuRafId = 0;
    }
    ['micSource', 'micGainNode', 'analyserNode', 'compressorNode', 'spkGainNode', 'spkDestNode'].forEach((k) => {
      if (state[k]) {
        try { state[k].disconnect(); } catch (_) {}
        state[k] = null;
      }
    });
    if (state.spkAudioEl) {
      try {
        state.spkAudioEl.pause();
        state.spkAudioEl.srcObject = null;
        state.spkAudioEl.muted = true;
      } catch (_) {}
    }
    state.vuLevel = 0;
    updateVuUi(0);
  }

  function stopMicTracks() {
    disconnectAudioNodes();
    if (state.micStream) {
      state.micStream.getTracks().forEach((t) => {
        try { t.stop(); } catch (_) {}
      });
      state.micStream = null;
    }
  }

  async function applySpeakerSink(el) {
    if (!el || !state.supportsSinkId) return;
    const sinkId = state.prefs.spkDeviceId || '';
    try {
      await el.setSinkId(sinkId);
    } catch (_) {}
  }

  function applyAudioGains() {
    const ctx = state.audioCtx;
    const now = ctx ? ctx.currentTime : 0;
    if (state.micGainNode) {
      const g = Math.max(0.2, Math.min(2.5, (Number(state.prefs.micGain) || 100) / 100));
      try { state.micGainNode.gain.setTargetAtTime(g, now, 0.02); } catch (_) { state.micGainNode.gain.value = g; }
    }
    if (state.spkGainNode) {
      const sv = state.spkOn ? Math.max(0, Math.min(1.5, (Number(state.prefs.spkVol) || 80) / 100)) : 0;
      try { state.spkGainNode.gain.setTargetAtTime(sv, now, 0.02); } catch (_) { state.spkGainNode.gain.value = sv; }
    }
    if (state.spkAudioEl) {
      state.spkAudioEl.muted = !state.spkOn;
      if (state.spkOn && state.spkAudioEl.srcObject) {
        state.spkAudioEl.play().catch(() => {});
      }
    }
  }

  function updateVuUi(level01) {
    const pct = Math.min(100, Math.round(level01 * 100));
    const fill = document.getElementById('nk-vu-fill');
    const val = document.getElementById('nk-vu-val');
    if (fill) {
      fill.style.width = `${pct}%`;
      if (pct > 82) fill.style.background = '#EF4444';
      else if (pct > 55) fill.style.background = '#F59E0B';
      else fill.style.background = '#10B981';
    }
    if (val) val.textContent = `${pct}%`;

    // Hiệu ứng vòng sáng nhịp giọng nói quanh bong bóng Camera
    if (ringEl) {
      if (state.camOn && state.micOn && level01 > 0.05) {
        const glow = Math.round(4 + level01 * 16);
        const col = state.spkOn ? 'rgba(16, 185, 129, 0.78)' : 'rgba(59, 130, 246, 0.75)';
        ringEl.style.boxShadow = `0 0 ${glow}px ${Math.round(glow * 0.45)}px ${col}`;
        ringEl.style.opacity = '1';
      } else {
        ringEl.style.boxShadow = 'none';
        ringEl.style.opacity = '0';
      }
    }
  }

  function startVuLoop() {
    if (!state.analyserNode) return;
    const buf = new Uint8Array(state.analyserNode.fftSize);
    const tick = () => {
      if (!state.micOn || !state.analyserNode) {
        updateVuUi(0);
        return;
      }
      state.analyserNode.getByteTimeDomainData(buf);
      let sumSq = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / buf.length);
      const norm = Math.min(1, rms * 3.4);
      state.vuLevel = state.vuLevel * 0.6 + norm * 0.4;
      updateVuUi(state.vuLevel);
      state.vuRafId = requestAnimationFrame(tick);
    };
    state.vuRafId = requestAnimationFrame(tick);
  }

  async function startMic() {
    setErrorMsg('');
    if (!hasMediaDevicesApi()) {
      setErrorMsg(explainMediaError(null, 'Micro'));
      openPopover();
      return false;
    }

    const ctx = ensureAudioContext();
    stopMicTracks();

    const aec = !!state.prefs.aec;
    const audioConstraints = {
      echoCancellation: aec,
      noiseSuppression: aec,
      autoGainControl: aec
    };
    if (state.prefs.micDeviceId) {
      audioConstraints.deviceId = { exact: state.prefs.micDeviceId };
    }

    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
    } catch (err) {
      if (state.prefs.micDeviceId && (err.name === 'OverconstrainedError' || err.name === 'NotFoundError')) {
        state.prefs.micDeviceId = '';
        savePrefs(state.prefs);
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: aec, noiseSuppression: aec, autoGainControl: aec },
            video: false
          });
        } catch (err2) {
          setErrorMsg(explainMediaError(err2, 'Micro'));
          state.micOn = false;
          state.spkOn = false;
          syncAllUi();
          openPopover();
          return false;
        }
      } else {
        setErrorMsg(explainMediaError(err, 'Micro'));
        state.micOn = false;
        state.spkOn = false;
        syncAllUi();
        openPopover();
        return false;
      }
    }

    state.micStream = stream;
    state.micOn = true;

    if (ctx) {
      if (ctx.state === 'suspended') {
        try { await ctx.resume(); } catch (_) {}
      }
      state.micSource = ctx.createMediaStreamSource(stream);
      state.micGainNode = ctx.createGain();
      state.analyserNode = ctx.createAnalyser();
      state.analyserNode.fftSize = 512;

      // Bộ nén động lực chống rè / chống vỡ loa khi nói to
      state.compressorNode = ctx.createDynamicsCompressor();
      state.compressorNode.threshold.value = -14;
      state.compressorNode.knee.value = 18;
      state.compressorNode.ratio.value = 6;
      state.compressorNode.attack.value = 0.005;
      state.compressorNode.release.value = 0.15;

      state.spkGainNode = ctx.createGain();
      state.spkGainNode.gain.value = 0;

      state.micSource.connect(state.micGainNode);
      state.micGainNode.connect(state.analyserNode);
      state.micGainNode.connect(state.compressorNode);
      state.compressorNode.connect(state.spkGainNode);

      if (state.supportsSinkId && typeof ctx.createMediaStreamDestination === 'function' && state.spkAudioEl) {
        state.spkDestNode = ctx.createMediaStreamDestination();
        state.spkGainNode.connect(state.spkDestNode);
        state.spkAudioEl.srcObject = state.spkDestNode.stream;
        await applySpeakerSink(state.spkAudioEl);
      } else {
        state.spkGainNode.connect(ctx.destination);
      }

      applyAudioGains();
      startVuLoop();
    }

    refreshDevices();
    syncAllUi();
    showToastSafe('🎤 Đã bật Micro');
    return true;
  }

  function stopMic() {
    stopMicTracks();
    state.micOn = false;
    state.spkOn = false;
    syncAllUi();
    showToastSafe('🎤 Đã tắt Micro');
  }

  async function toggleMic() {
    if (state.micOn) {
      stopMic();
    } else {
      await startMic();
    }
  }

  async function toggleSpeaker() {
    setErrorMsg('');
    ensureAudioContext();
    if (!state.spkOn) {
      // Nếu Mic chưa bật -> tự bật Mic luôn rồi mở Loa trợ giảng
      if (!state.micOn) {
        const ok = await startMic();
        if (!ok) return;
      }
      state.spkOn = true;
      applyAudioGains();
      syncAllUi();
      showToastSafe('🔊 Đã bật Loa trợ giảng (Mic → Loa)');
    } else {
      state.spkOn = false;
      applyAudioGains();
      syncAllUi();
      showToastSafe('🔇 Đã tắt phát ra Loa');
    }
  }

  // Phát âm báo 2 nốt chuông êm tai để Thầy kiểm tra Loa đã ra tiếng chưa
  async function testSpeakerTone() {
    const ctx = ensureAudioContext();
    if (!ctx) {
      showToastSafe('⚠️ Trình duyệt không hỗ trợ Web Audio.');
      return;
    }
    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch (_) {}
    }

    const vol = Math.max(0.15, Math.min(1.0, ((Number(state.prefs.spkVol) || 80) / 100) * 0.45));
    const notes = [523.25, 659.25]; // C5 -> E5 dịu tai
    const now = ctx.currentTime;

    let targetNode = ctx.destination;
    let tempAudio = null;
    if (state.supportsSinkId && state.prefs.spkDeviceId && typeof ctx.createMediaStreamDestination === 'function') {
      const dest = ctx.createMediaStreamDestination();
      tempAudio = document.createElement('audio');
      tempAudio.srcObject = dest.stream;
      tempAudio.autoplay = true;
      await applySpeakerSink(tempAudio);
      try { await tempAudio.play(); } catch (_) {}
      targetNode = dest;
    }

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      gain.gain.setValueAtTime(0.0001, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(vol, now + i * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.28);
      osc.connect(gain);
      gain.connect(targetNode);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.3);
    });

    if (tempAudio) {
      setTimeout(() => {
        try { tempAudio.pause(); tempAudio.srcObject = null; } catch (_) {}
      }, 750);
    }
    showToastSafe('🔔 Đã phát âm kiểm tra Loa');
  }

  function stopAllMedia() {
    stopCameraTracks();
    stopMicTracks();
    state.camOn = false;
    state.micOn = false;
    state.spkOn = false;
    if (bubbleEl) bubbleEl.classList.add('hidden');
    syncAllUi();
    showToastSafe('⏹ Đã tắt Camera, Micro và Loa');
  }

  // ==========================================================================
  // 5. ĐỒNG BỘ BỐ CỤC BONG BÓNG CAMERA & TRẠNG THÁI GIAO DIỆN
  // ==========================================================================
  function applyBubbleLayout() {
    if (!bubbleEl) return;
    const { w, h } = getBubbleDims();
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;

    const minX = 8;
    const minY = 54;
    const maxX = Math.max(minX, vw - w - 8);
    const maxY = Math.max(minY, vh - h - 8);

    const x = Math.round(Math.max(minX, Math.min(maxX, state.prefs.xPct * (vw - w))));
    const y = Math.round(Math.max(minY, Math.min(maxY, state.prefs.yPct * (vh - h))));

    bubbleEl.style.width = `${w}px`;
    bubbleEl.style.height = `${h}px`;
    bubbleEl.style.left = `${x}px`;
    bubbleEl.style.top = `${y}px`;

    bubbleEl.classList.remove('shape-circle', 'shape-rounded', 'shape-wide');
    bubbleEl.classList.add(`shape-${state.prefs.shape || 'circle'}`);

    if (videoEl) {
      videoEl.style.transform = state.prefs.mirror ? 'scaleX(-1)' : 'none';
    }
  }

  function snapBubbleToCorner(corner) {
    const map = {
      tl: { xPct: 0.02, yPct: 0.08 },
      tr: { xPct: 0.98, yPct: 0.08 },
      bl: { xPct: 0.02, yPct: 0.94 },
      br: { xPct: 0.98, yPct: 0.94 }
    };
    const t = map[corner] || map.br;
    state.prefs.xPct = t.xPct;
    state.prefs.yPct = t.yPct;
    savePrefs(state.prefs);
    applyBubbleLayout();
  }

  function setBubbleControlsVisible(show, autoHideMs = 0) {
    state.controlsVisible = !!show;
    if (bubbleEl) bubbleEl.classList.toggle('controls-open', state.controlsVisible);
    clearTimeout(state.controlsHideTimer);
    if (show && autoHideMs > 0) {
      state.controlsHideTimer = setTimeout(() => {
        state.controlsVisible = false;
        if (bubbleEl) bubbleEl.classList.remove('controls-open');
      }, autoHideMs);
    }
  }

  function syncAllUi() {
    // 1. Nút thanh trên cùng
    if (btnTopCam) {
      btnTopCam.classList.toggle('active', state.camOn);
      btnTopCam.classList.toggle('nk-live-cam-on', state.camOn);
      const sp = btnTopCam.querySelector('span');
      if (sp) sp.textContent = state.camOn ? '📹 Camera ●' : '📹 Camera';
    }
    if (btnTopAudio) {
      const anyAudio = state.micOn || state.spkOn;
      btnTopAudio.classList.toggle('active', anyAudio || state.popoverOpen);
      btnTopAudio.classList.toggle('nk-live-mic-on', state.micOn && !state.spkOn);
      btnTopAudio.classList.toggle('nk-live-spk-on', state.spkOn);
      const sp = btnTopAudio.querySelector('span');
      if (sp) {
        if (state.spkOn) sp.textContent = '🔊 Mic→Loa';
        else if (state.micOn) sp.textContent = '🎤 Mic ●';
        else sp.textContent = '🎤 Mic · Loa';
      }
    }

    // 2. Huy hiệu nhỏ trên góc Bong bóng Camera
    if (badgeEl) {
      if (state.spkOn) {
        badgeEl.textContent = '🔊';
        badgeEl.classList.remove('hidden');
      } else if (state.micOn) {
        badgeEl.textContent = '🎤';
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.classList.add('hidden');
      }
    }

    // 3. Các nút mini trên bong bóng
    if (bubbleEl) {
      const mShape = bubbleEl.querySelector('[data-camact="shape"]');
      if (mShape) mShape.textContent = SHAPE_ICONS[state.prefs.shape] || '⭕';
      const mMir = bubbleEl.querySelector('[data-camact="mirror"]');
      if (mMir) mMir.classList.toggle('on', !!state.prefs.mirror);
      const mMic = bubbleEl.querySelector('[data-camact="mic"]');
      if (mMic) mMic.classList.toggle('on', state.micOn);
      const mSpk = bubbleEl.querySelector('[data-camact="spk"]');
      if (mSpk) mSpk.classList.toggle('on-spk', state.spkOn);
    }

    // 4. Các công tắc & thanh trượt trong Popover
    const swCam = document.getElementById('nk-sw-cam');
    if (swCam) swCam.checked = state.camOn;
    const swMic = document.getElementById('nk-sw-mic');
    if (swMic) swMic.checked = state.micOn;
    const swSpk = document.getElementById('nk-sw-spk');
    if (swSpk) swSpk.checked = state.spkOn;

    const spkWarn = document.getElementById('nk-spk-warn');
    if (spkWarn) spkWarn.classList.toggle('hidden', !state.spkOn);

    const rngSize = document.getElementById('nk-cam-size');
    const valSize = document.getElementById('nk-cam-size-val');
    if (rngSize) rngSize.value = String(state.prefs.size || 200);
    if (valSize) valSize.textContent = `${state.prefs.size || 200}px`;

    const chkMir = document.getElementById('nk-cam-mirror');
    if (chkMir) chkMir.checked = !!state.prefs.mirror;
    const chkHd = document.getElementById('nk-cam-hd');
    if (chkHd) chkHd.checked = state.prefs.quality === 'hd';

    const rngGain = document.getElementById('nk-mic-gain');
    const valGain = document.getElementById('nk-mic-gain-val');
    if (rngGain) rngGain.value = String(state.prefs.micGain || 100);
    if (valGain) valGain.textContent = `${state.prefs.micGain || 100}%`;

    const chkAec = document.getElementById('nk-mic-aec');
    if (chkAec) chkAec.checked = !!state.prefs.aec;

    const rngSpk = document.getElementById('nk-spk-vol');
    const valSpk = document.getElementById('nk-spk-vol-val');
    if (rngSpk) rngSpk.value = String(state.prefs.spkVol ?? 80);
    if (valSpk) valSpk.textContent = `${state.prefs.spkVol ?? 80}%`;

    if (popoverEl) {
      popoverEl.querySelectorAll('.nk-shape-chip').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.shape === state.prefs.shape);
      });
    }
  }

  // ==========================================================================
  // 6. ĐÓNG / MỞ POPOVER THÔNG MINH
  // ==========================================================================
  function positionPopover(anchorEl) {
    if (!popoverEl) return;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const popW = Math.min(336, vw - 16);
    popoverEl.style.width = `${popW}px`;

    let left = vw - popW - 12;
    let top = 56;
    if (anchorEl && anchorEl.getBoundingClientRect) {
      const r = anchorEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        top = Math.min(vh - 180, Math.max(48, r.bottom + 6));
        left = r.left + r.width / 2 - popW / 2;
      }
    }
    left = Math.max(8, Math.min(vw - popW - 8, left));
    popoverEl.style.left = `${Math.round(left)}px`;
    popoverEl.style.top = `${Math.round(top)}px`;
  }

  function openPopover(anchorEl) {
    if (!popoverEl) return;
    state.popoverOpen = true;
    popoverEl.classList.remove('hidden');
    positionPopover(anchorEl || btnTopAudio || btnTopCam);
    refreshDevices();
    syncAllUi();
  }

  function closePopover() {
    if (!popoverEl) return;
    state.popoverOpen = false;
    popoverEl.classList.add('hidden');
    syncAllUi();
  }

  function togglePopover(anchorEl) {
    if (state.popoverOpen) closePopover();
    else openPopover(anchorEl);
  }

  // ==========================================================================
  // 7. GẮN SỰ KIỆN KÉO THẢ, PHÓNG TO/THU NHỎ & CÁC NÚT ĐIỀU KHIỂN
  // ==========================================================================
  function bindBubbleInteractions() {
    if (!bubbleEl) return;

    // Chặn sự kiện xuyên xuống canvas PDF / Bảng xanh phía dưới
    ['touchstart', 'mousedown'].forEach((ev) => {
      bubbleEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    });

    // Kéo thả toàn bộ bong bóng
    let dragInfo = null;
    bubbleEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.nk-cam-minibar') || e.target.closest('.nk-cam-resize')) {
        e.stopPropagation();
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      const rect = bubbleEl.getBoundingClientRect();
      dragInfo = {
        pid: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origLeft: rect.left,
        origTop: rect.top,
        moved: false,
        t0: Date.now()
      };
      try { bubbleEl.setPointerCapture(e.pointerId); } catch (_) {}
      bubbleEl.classList.add('dragging');
    });

    bubbleEl.addEventListener('pointermove', (e) => {
      if (!dragInfo || e.pointerId !== dragInfo.pid) return;
      e.stopPropagation();
      const dx = e.clientX - dragInfo.startX;
      const dy = e.clientY - dragInfo.startY;
      if (!dragInfo.moved && Math.hypot(dx, dy) >= 6) {
        dragInfo.moved = true;
      }
      if (!dragInfo.moved) return;

      const { w, h } = getBubbleDims();
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const nx = Math.max(8, Math.min(vw - w - 8, dragInfo.origLeft + dx));
      const ny = Math.max(54, Math.min(vh - h - 8, dragInfo.origTop + dy));
      bubbleEl.style.left = `${Math.round(nx)}px`;
      bubbleEl.style.top = `${Math.round(ny)}px`;
      state.prefs.xPct = vw > w ? nx / (vw - w) : 0.85;
      state.prefs.yPct = vh > h ? ny / (vh - h) : 0.80;
    });

    const endDrag = (e) => {
      if (!dragInfo || e.pointerId !== dragInfo.pid) return;
      const wasTap = !dragInfo.moved && (Date.now() - dragInfo.t0 < 350);
      dragInfo = null;
      bubbleEl.classList.remove('dragging');
      try { bubbleEl.releasePointerCapture(e.pointerId); } catch (_) {}
      if (wasTap) {
        setBubbleControlsVisible(!state.controlsVisible, 4200);
      } else {
        savePrefs(state.prefs);
      }
    };
    bubbleEl.addEventListener('pointerup', endDrag);
    bubbleEl.addEventListener('pointercancel', endDrag);

    // Kéo góc để phóng to / thu nhỏ bong bóng
    const resizeHandle = document.getElementById('nk-cam-resize');
    if (resizeHandle) {
      let rInfo = null;
      resizeHandle.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        rInfo = {
          pid: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          origSize: Number(state.prefs.size) || 200
        };
        try { resizeHandle.setPointerCapture(e.pointerId); } catch (_) {}
      });
      resizeHandle.addEventListener('pointermove', (e) => {
        if (!rInfo || e.pointerId !== rInfo.pid) return;
        e.stopPropagation();
        const delta = Math.round(((e.clientX - rInfo.startX) + (e.clientY - rInfo.startY)) * 0.7);
        state.prefs.size = Math.max(110, Math.min(420, rInfo.origSize + delta));
        applyBubbleLayout();
        syncAllUi();
      });
      const endResize = (e) => {
        if (!rInfo || e.pointerId !== rInfo.pid) return;
        rInfo = null;
        try { resizeHandle.releasePointerCapture(e.pointerId); } catch (_) {}
        savePrefs(state.prefs);
      };
      resizeHandle.addEventListener('pointerup', endResize);
      resizeHandle.addEventListener('pointercancel', endResize);
    }

    // Các nút trên thanh mini nổi của bong bóng
    const miniBar = document.getElementById('nk-cam-minibar');
    if (miniBar) {
      miniBar.addEventListener('click', (e) => {
        e.stopPropagation();
        const btn = e.target.closest('[data-camact]');
        if (!btn) return;
        const act = btn.dataset.camact;
        if (act === 'mirror') {
          state.prefs.mirror = !state.prefs.mirror;
          savePrefs(state.prefs);
          applyBubbleLayout();
          syncAllUi();
        } else if (act === 'shape') {
          const idx = SHAPES.indexOf(state.prefs.shape);
          state.prefs.shape = SHAPES[(idx + 1) % SHAPES.length];
          savePrefs(state.prefs);
          applyBubbleLayout();
          syncAllUi();
          showToastSafe(`📹 Khung Camera: ${SHAPE_LABELS[state.prefs.shape]}`);
        } else if (act === 'flip') {
          flipCamera();
        } else if (act === 'mic') {
          toggleMic();
        } else if (act === 'spk') {
          toggleSpeaker();
        } else if (act === 'settings') {
          togglePopover(bubbleEl);
        } else if (act === 'close') {
          stopCamera();
        }
        setBubbleControlsVisible(true, 4200);
      });
    }
  }

  function bindPopoverEvents() {
    if (!popoverEl) return;

    popoverEl.addEventListener('pointerdown', (e) => e.stopPropagation());

    document.getElementById('nk-mp-close')?.addEventListener('click', closePopover);

    // Đóng popover khi bấm ra ngoài
    document.addEventListener('pointerdown', (e) => {
      if (!state.popoverOpen) return;
      if (popoverEl.contains(e.target)) return;
      if (btnTopAudio && btnTopAudio.contains(e.target)) return;
      if (btnTopCam && btnTopCam.contains(e.target)) return;
      if (bubbleEl && bubbleEl.contains(e.target)) return;
      closePopover();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.popoverOpen) closePopover();
    });

    // Camera controls
    document.getElementById('nk-sw-cam')?.addEventListener('change', (e) => {
      if (e.target.checked) startCamera();
      else stopCamera();
    });
    document.getElementById('nk-cam-select')?.addEventListener('change', (e) => {
      state.prefs.camDeviceId = e.target.value;
      savePrefs(state.prefs);
      if (state.camOn) startCamera();
    });
    document.getElementById('nk-btn-flip-cam')?.addEventListener('click', flipCamera);

    popoverEl.querySelectorAll('.nk-shape-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.prefs.shape = btn.dataset.shape || 'circle';
        savePrefs(state.prefs);
        applyBubbleLayout();
        syncAllUi();
      });
    });

    document.getElementById('nk-cam-size')?.addEventListener('input', (e) => {
      state.prefs.size = Number(e.target.value) || 200;
      applyBubbleLayout();
      syncAllUi();
    });
    document.getElementById('nk-cam-size')?.addEventListener('change', () => savePrefs(state.prefs));

    document.getElementById('nk-cam-mirror')?.addEventListener('change', (e) => {
      state.prefs.mirror = !!e.target.checked;
      savePrefs(state.prefs);
      applyBubbleLayout();
      syncAllUi();
    });

    document.getElementById('nk-cam-hd')?.addEventListener('change', (e) => {
      state.prefs.quality = e.target.checked ? 'hd' : 'sd';
      savePrefs(state.prefs);
      if (state.camOn) startCamera();
    });

    popoverEl.querySelectorAll('.nk-snap-btn').forEach((btn) => {
      btn.addEventListener('click', () => snapBubbleToCorner(btn.dataset.snap));
    });

    // Mic controls
    document.getElementById('nk-sw-mic')?.addEventListener('change', (e) => {
      if (e.target.checked) startMic();
      else stopMic();
    });
    document.getElementById('nk-mic-select')?.addEventListener('change', (e) => {
      state.prefs.micDeviceId = e.target.value;
      savePrefs(state.prefs);
      if (state.micOn) startMic();
    });
    document.getElementById('nk-mic-gain')?.addEventListener('input', (e) => {
      state.prefs.micGain = Number(e.target.value) || 100;
      applyAudioGains();
      syncAllUi();
    });
    document.getElementById('nk-mic-gain')?.addEventListener('change', () => savePrefs(state.prefs));
    document.getElementById('nk-mic-aec')?.addEventListener('change', (e) => {
      state.prefs.aec = !!e.target.checked;
      savePrefs(state.prefs);
      if (state.micOn) startMic();
    });

    // Speaker controls
    document.getElementById('nk-sw-spk')?.addEventListener('change', (e) => {
      if (e.target.checked && !state.spkOn) toggleSpeaker();
      else if (!e.target.checked && state.spkOn) toggleSpeaker();
    });
    document.getElementById('nk-spk-select')?.addEventListener('change', async (e) => {
      state.prefs.spkDeviceId = e.target.value;
      savePrefs(state.prefs);
      await applySpeakerSink(state.spkAudioEl);
    });
    document.getElementById('nk-spk-vol')?.addEventListener('input', (e) => {
      state.prefs.spkVol = Number(e.target.value);
      applyAudioGains();
      syncAllUi();
    });
    document.getElementById('nk-spk-vol')?.addEventListener('change', () => savePrefs(state.prefs));
    document.getElementById('nk-btn-test-spk')?.addEventListener('click', testSpeakerTone);
    document.getElementById('nk-btn-stop-all')?.addEventListener('click', stopAllMedia);
  }

  function init() {
    btnTopCam = document.getElementById('top-btn-camera-live');
    btnTopAudio = document.getElementById('top-btn-audio-live');

    injectDom();
    bindBubbleInteractions();
    bindPopoverEvents();
    syncAllUi();

    if (btnTopCam) {
      btnTopCam.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleCamera();
      });
    }
    if (btnTopAudio) {
      btnTopAudio.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePopover(btnTopAudio);
      });
    }

    // Tự cập nhật danh sách khi cắm / rút webcam, tai nghe, loa Bluetooth
    if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
      navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
    }

    // Giữ bong bóng gọn trong màn hình khi xoay iPad hoặc resize cửa sổ
    window.addEventListener('resize', () => {
      if (state.camOn) applyBubbleLayout();
      if (state.popoverOpen) positionPopover(btnTopAudio || btnTopCam);
    });

    // Dọn sạch tài nguyên phần cứng khi đóng trang
    window.addEventListener('pagehide', () => {
      stopCameraTracks();
      stopMicTracks();
    });

    // Xuất API công khai gọn cho tương lai nếu cần gọi từ nơi khác
    window.NKCameraAudio = {
      toggleCamera,
      startCamera,
      stopCamera,
      toggleMic,
      toggleSpeaker,
      testSpeakerTone,
      openPanel: () => openPopover(btnTopAudio || btnTopCam),
      closePanel: closePopover,
      stopAll: stopAllMedia,
      getState: () => ({ camOn: state.camOn, micOn: state.micOn, spkOn: state.spkOn })
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
