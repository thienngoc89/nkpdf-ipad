/* ============================================================================
 * NKPDF 2.9 iPad / Web PWA — Studio Quay Video Màn Hình (FastStone Style)
 * Tích hợp 3-trong-1 vào ĐÚNG 1 NÚT & 1 BẢNG:
 *   1. Quay video màn hình (Toàn màn hình / Vùng chữ nhật / Trang NKPDF),
 *      có Tạm dừng / Tiếp tục liền mạch, đếm ngược & xuất MP4 chuẩn H.264.
 *      - Hợp nhất bộ điều khiển quay gọn ngay trong thanh ẩn dưới Webcam!
 *      - Khi không bật Webcam: hiện thanh pill siêu nhỏ bán trong suốt.
 *   2. Bong bóng Camera nổi sạch đẹp (không chấm đỏ, không viền sáng nhấp nháy)
 *      + AI Tách nền / Thay Background (Làm mờ, 4 mẫu sẵn, chọn ảnh từ máy).
 *   3. Micro & Loa trợ giảng (VU-meter sóng âm, lọc ồn AEC, thử loa, chống hú).
 * ============================================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'nkpdf_camera_audio_v2';
  const LEGACY_STORAGE_KEY = 'nkpdf_camera_audio_v1';
  const CUSTOM_BG_KEY = 'nkpdf_cam_custom_bg_v1';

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

  const BG_PRESETS = [
    { id: 'none', label: 'Nền thật', icon: '🚫', url: '' },
    { id: 'blur', label: 'Làm mờ', icon: '🌫️', url: '' },
    { id: 'chalkboard', label: 'Bảng đen', icon: '📐', url: './assets/cam_bg/bg_chalkboard.jpg' },
    { id: 'greenboard', label: 'Bảng xanh', icon: '🟩', url: './assets/cam_bg/bg_greenboard.jpg' },
    { id: 'studio_blue', label: 'Studio xanh', icon: '🌊', url: './assets/cam_bg/bg_studio_blue.jpg' },
    { id: 'classroom_warm', label: 'Phòng dạy', icon: '🏫', url: './assets/cam_bg/bg_classroom_warm.jpg' }
  ];

  const DEFAULT_PREFS = {
    // Camera nổi
    xPct: 0.84,
    yPct: 0.78,
    size: 200,
    shape: 'circle',
    mirror: true,
    quality: 'hd',
    facingMode: 'user',
    camDeviceId: '',
    bgMode: 'none',          // 'none' | 'blur' | 'chalkboard' | 'greenboard' | 'studio_blue' | 'classroom_warm' | 'custom'
    // Micro & Loa
    micDeviceId: '',
    micGain: 100,
    aec: true,
    spkDeviceId: '',
    spkVol: 80,
    // Quay video (FastStone Style)
    recMode: 'tab',          // 'tab' (Bảng NKPDF sạch 0 dải trắng) | 'region' | 'screen'
    recAudio: 'mic',         // 'mic' | 'mic_sys' | 'sys' | 'none'
    recQuality: '1080p',     // '1080p' | '720p'
    recCountdown: true,
    recAutoHide: true,
    lastRegion: null
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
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

  function loadCustomBgDataUrl() {
    try {
      return localStorage.getItem(CUSTOM_BG_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function saveCustomBgDataUrl(dataUrl) {
    try {
      if (!dataUrl) localStorage.removeItem(CUSTOM_BG_KEY);
      else localStorage.setItem(CUSTOM_BG_KEY, dataUrl);
      return true;
    } catch (_) {
      return false;
    }
  }

  function supportsDisplayMedia() {
    return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function');
  }

  function supportsMediaRecorder() {
    return typeof window.MediaRecorder === 'function';
  }

  // Ưu tiên tuyệt đối MP4 chuẩn (H.264 + AAC/Opus) — Chrome 126+, Edge 126+, Safari 14.5+/iPadOS
  function pickBestRecorderMime(withAudio) {
    if (!supportsMediaRecorder() || typeof MediaRecorder.isTypeSupported !== 'function') {
      return { mimeType: '', ext: 'mp4', label: 'MP4', isNativeMp4: true };
    }
    const audioCandidates = [
      { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264/AAC)', mp4: true },
      { mime: 'video/mp4;codecs=avc1.4D401E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264/AAC)', mp4: true },
      { mime: 'video/mp4;codecs=avc1.640028,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264/AAC)', mp4: true },
      { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264/AAC)', mp4: true },
      { mime: 'video/mp4;codecs=avc1,opus', ext: 'mp4', label: 'MP4 (H.264)', mp4: true },
      { mime: 'video/mp4;codecs=h264,aac', ext: 'mp4', label: 'MP4 (H.264/AAC)', mp4: true },
      { mime: 'video/mp4;codecs=h264,opus', ext: 'mp4', label: 'MP4 (H.264)', mp4: true },
      { mime: 'video/mp4', ext: 'mp4', label: 'MP4', mp4: true },
      { mime: 'video/webm;codecs=h264,opus', ext: 'webm', label: 'WebM (H.264)', mp4: false },
      { mime: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM (VP9)', mp4: false },
      { mime: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM (VP8)', mp4: false },
      { mime: 'video/webm', ext: 'webm', label: 'WebM', mp4: false }
    ];
    const silentCandidates = [
      { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4', label: 'MP4 (H.264)', mp4: true },
      { mime: 'video/mp4;codecs=avc1', ext: 'mp4', label: 'MP4 (H.264)', mp4: true },
      { mime: 'video/mp4;codecs=h264', ext: 'mp4', label: 'MP4 (H.264)', mp4: true },
      { mime: 'video/mp4', ext: 'mp4', label: 'MP4', mp4: true },
      { mime: 'video/webm;codecs=h264', ext: 'webm', label: 'WebM (H.264)', mp4: false },
      { mime: 'video/webm;codecs=vp9', ext: 'webm', label: 'WebM (VP9)', mp4: false },
      { mime: 'video/webm;codecs=vp8', ext: 'webm', label: 'WebM (VP8)', mp4: false },
      { mime: 'video/webm', ext: 'webm', label: 'WebM', mp4: false }
    ];
    const list = withAudio ? audioCandidates : silentCandidates;
    for (const c of list) {
      try {
        if (MediaRecorder.isTypeSupported(c.mime)) {
          return { mimeType: c.mime, ext: c.ext, label: c.label, isNativeMp4: c.mp4 };
        }
      } catch (_) {}
    }
    return { mimeType: '', ext: 'webm', label: 'WebM', isNativeMp4: false };
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  function formatBytes(bytes) {
    const b = Math.max(0, Number(bytes) || 0);
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
    return `${(b / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }

  function makeDefaultFilename(ext) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    let base = 'BaiGiang_NKPDF';
    try {
      const activeTab = document.querySelector('.doc-tab.active .doc-tab-title, #DocTitle, .pdf-doc-title');
      if (activeTab && activeTab.textContent) {
        const cleaned = activeTab.textContent
          .replace(/\.pdf$/i, '')
          .replace(/[\\/:*?"<>|]+/g, '_')
          .replace(/\s+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 42);
        if (cleaned) base = cleaned;
      }
    } catch (_) {}
    return `${base}_${stamp}.${ext || 'mp4'}`;
  }

  const state = {
    prefs: loadPrefs(),
    customBgUrl: loadCustomBgDataUrl(),
    camOn: false,
    micOn: false,
    spkOn: false,
    popoverOpen: false,
    camDetailsOpen: false,
    controlsVisible: false,
    controlsHideTimer: null,

    camStream: null,
    micStream: null,

    // AI Virtual Background (MediaPipe Selfie Segmenter)
    bgSegmenter: null,
    bgLoading: false,
    bgLoadFailed: false,
    bgRafId: 0,
    bgLastTs: 0,
    bgImgCache: {},          // id -> HTMLImageElement
    bgMaskCanvas: null,
    bgMaskCtx: null,
    bgMaskImgData: null,
    bgFgCanvas: null,
    bgFgCtx: null,
    bgBlurCanvas: null,
    bgBlurCtx: null,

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
    supportsSinkId: typeof HTMLMediaElement !== 'undefined' && typeof HTMLMediaElement.prototype.setSinkId === 'function',

    // Trạng thái Quay video (FastStone Style)
    recState: 'idle',        // 'idle' | 'selecting' | 'countdown' | 'recording' | 'paused' | 'stopping'
    recMutedMic: false,
    recMediaRecorder: null,
    recChunks: [],
    recBytes: 0,
    recFormat: pickBestRecorderMime(true),
    recDisplayStream: null,
    recCompositeStream: null,
    recCropTimerId: 0,
    recCropVideoEl: null,
    recCropCanvas: null,
    recAudioDest: null,
    recMicGain: null,
    recSysSource: null,
    recSysGain: null,
    recAccumMs: 0,
    recSegStartMs: 0,
    recTimerInterval: 0,
    recActiveRegion: null,
    recAutoStartedMic: false,
    recCancelled: false,
    recCancelArmed: false,
    recCancelTimer: 0,
    recUsingDirectCanvas: false,
    recPointer: { x: -1, y: -1, down: false, ts: 0 },

    // Bản ghi vừa xuất xong
    lastBlob: null,
    lastBlobUrl: '',
    lastDurationMs: 0,
    lastFormat: null,
    lastSaved: false
  };

  // Tham chiếu DOM chính
  let btnTopStudio = null;
  let bubbleEl = null;
  let videoEl = null;
  let bgCanvasEl = null;
  let popoverEl = null;
  let errBoxEl = null;
  let recBarEl = null;
  let regionOverlayEl = null;
  let regionFrameEl = null;
  let countdownEl = null;
  let exportModalEl = null;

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
        tb._nkCamT = setTimeout(() => tb.classList.remove('show'), 2800);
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
      return 'Trình duyệt yêu cầu kết nối bảo mật HTTPS (hoặc localhost) để mở Camera/Micro/Quay màn hình. Thầy hãy mở bằng link HTTPS chính thức của NKPDF PWA.';
    }
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return `Chưa được cấp quyền ${kind} (hoặc đã bấm Hủy chọn màn hình). Thầy hãy chọn cho phép rồi thử lại.`;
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
  // 1. KHỞI TẠO GIAO DIỆN HỢP NHẤT (BONG BÓNG CAM SẠCH + 1 BẢNG + PILL SIÊU GỌN)
  // ==========================================================================
  function injectDom() {
    if (document.getElementById('NkCameraBubble')) return;

    // 1A. Bong bóng Camera nổi SẠCH ĐẸP (KHÔNG chấm đỏ góc, KHÔNG viền phát sáng âm thanh!)
    //     Thanh điều khiển ẩn dưới webcam hợp nhất cả Camera + Nút Quay/Tạm dừng/Lưu MP4!
    bubbleEl = document.createElement('div');
    bubbleEl.id = 'NkCameraBubble';
    bubbleEl.className = 'nk-cam-bubble hidden shape-circle';
    bubbleEl.setAttribute('aria-label', 'Camera nổi giáo viên');
    bubbleEl.innerHTML = `
      <div class="nk-cam-frame" id="nk-cam-frame">
        <video id="nk-cam-video" autoplay playsinline webkit-playsinline muted></video>
        <canvas id="nk-cam-bg-canvas" class="nk-cam-bg-canvas hidden"></canvas>
      </div>
      <div class="nk-cam-minibar" id="nk-cam-minibar">
        <!-- Chế độ chờ (không quay) -->
        <div class="nk-cam-bar-group" id="nk-cam-bar-idle">
          <button type="button" class="nk-cam-mbtn nk-cam-mbtn-rec" data-camact="rec_start" title="Bắt đầu quay video MP4">⏺</button>
          <button type="button" class="nk-cam-mbtn" data-camact="bg" title="Đổi nền ảo Webcam (Làm mờ / Bảng đen / Bảng xanh / Studio)">🖼️</button>
          <button type="button" class="nk-cam-mbtn" data-camact="shape" title="Đổi kiểu khung (Tròn / Bo góc / 16:9)">⭕</button>
          <button type="button" class="nk-cam-mbtn" data-camact="mirror" title="Lật gương ngang">↔</button>
          <button type="button" class="nk-cam-mbtn" data-camact="flip" title="Đổi Camera trước / sau">🔄</button>
          <button type="button" class="nk-cam-mbtn" data-camact="mic" title="Bật / Tắt Micro">🎤</button>
          <button type="button" class="nk-cam-mbtn" data-camact="settings" title="Mở bảng Quay video · Camera · Mic · Loa">⚙</button>
          <button type="button" class="nk-cam-mbtn nk-cam-mbtn-close" data-camact="close" title="Tắt Camera">✕</button>
        </div>
        <!-- Chế độ đang quay / tạm dừng (HỢP NHẤT ĐẦY ĐỦ NGAY DƯỚI WEBCAM!) -->
        <div class="nk-cam-bar-group hidden" id="nk-cam-bar-rec">
          <span class="nk-cam-rec-time" id="nk-cam-rec-time">00:00</span>
          <button type="button" class="nk-cam-mbtn nk-cam-mbtn-pause" data-camact="rec_pause" id="nk-cam-btn-pause" title="Tạm dừng / Tiếp tục quay (Alt+R)">⏸</button>
          <button type="button" class="nk-cam-mbtn nk-cam-mbtn-stop" data-camact="rec_stop" title="Kết thúc quay &amp; Lưu MP4 (Alt+S)">⏹</button>
          <button type="button" class="nk-cam-mbtn" data-camact="rec_mic" id="nk-cam-btn-recmic" title="Tắt / Mở tiếng Micro trong bản quay">🎤</button>
          <button type="button" class="nk-cam-mbtn" data-camact="bg" title="Đổi nhanh nền ảo Webcam">🖼️</button>
          <button type="button" class="nk-cam-mbtn" data-camact="settings" title="Mở bảng cài đặt">⚙</button>
          <button type="button" class="nk-cam-mbtn nk-cam-mbtn-close" data-camact="rec_cancel" id="nk-cam-btn-reccancel" title="Hủy bản quay (bấm 2 lần)">🗑</button>
        </div>
      </div>
      <div class="nk-cam-resize" id="nk-cam-resize" title="Kéo để phóng to / thu nhỏ Camera">⤡</div>
    `;
    document.body.appendChild(bubbleEl);
    videoEl = document.getElementById('nk-cam-video');
    bgCanvasEl = document.getElementById('nk-cam-bg-canvas');

    // 1B. Thẻ <audio> ẩn dùng để điều hướng Loa đầu ra
    state.spkAudioEl = document.createElement('audio');
    state.spkAudioEl.id = 'nk-spk-monitor-audio';
    state.spkAudioEl.autoplay = true;
    state.spkAudioEl.playsInline = true;
    state.spkAudioEl.muted = true;
    state.spkAudioEl.style.display = 'none';
    document.body.appendChild(state.spkAudioEl);

    const fmtInfo = pickBestRecorderMime(true);
    state.recFormat = fmtInfo;

    const bgTilesHtml = BG_PRESETS.map((p) => {
      const thumbStyle = p.url ? `style="background-image:url('${p.url}')"` : '';
      return `
        <button type="button" class="nk-bg-tile" data-bgid="${p.id}" title="${p.label}">
          <span class="nk-bg-thumb nk-bg-thumb-${p.id}" ${thumbStyle}>${p.url ? '' : p.icon}</span>
          <span class="nk-bg-lbl">${p.label}</span>
        </button>
      `;
    }).join('');

    // 1C. 1 BẢNG THỐNG NHẤT: Quay video (FastStone) + Camera nổi (có Background AI) + Micro · Loa
    popoverEl = document.createElement('div');
    popoverEl.id = 'NkMediaPopover';
    popoverEl.className = 'nk-media-popover hidden';
    popoverEl.setAttribute('role', 'dialog');
    popoverEl.setAttribute('aria-label', 'Bảng điều khiển Quay video, Camera, Micro và Loa');
    popoverEl.innerHTML = `
      <div class="nk-mp-header">
        <span>🎬 Quay video · 📹 Camera · 🎤 Mic &amp; Loa</span>
        <button type="button" class="nk-mp-close" id="nk-mp-close" title="Đóng bảng">✕</button>
      </div>
      <div class="nk-mp-body">
        <div class="nk-mp-error hidden" id="nk-mp-error"></div>

        <!-- KHỐI 1: QUAY VIDEO MÀN HÌNH (FASTSTONE CAPTURE STYLE) -->
        <div class="nk-mp-section nk-rec-section">
          <div class="nk-mp-sec-head">
            <span class="nk-mp-sec-title">🎬 Quay màn hình</span>
            <span class="nk-rec-fmt-badge ${fmtInfo.isNativeMp4 ? 'is-mp4' : 'is-webm'}" id="nk-rec-fmt-badge" title="Định dạng video xuất trực tiếp trên trình duyệt hiện tại">${fmtInfo.label}</span>
          </div>

          <div class="nk-rec-modes" role="radiogroup" aria-label="Chế độ vùng quay">
            <button type="button" class="nk-rec-mode-btn" data-recmode="tab" title="Quay sạch trực tiếp bảng dạy NKPDF + Webcam — KHÔNG có thanh trắng thừa của Chrome">
              <span>📄</span><span>Trang NKPDF</span>
            </button>
            <button type="button" class="nk-rec-mode-btn" data-recmode="region" title="Kéo chọn vùng chữ nhật trên bảng NKPDF (0 thanh trắng khi dùng Micro)">
              <span>✂️</span><span>Vùng chọn</span>
            </button>
            <button type="button" class="nk-rec-mode-btn" data-recmode="screen" title="Quay toàn màn hình, ứng dụng khác hoặc thu thêm âm thanh máy tính">
              <span>🖥️</span><span>Màn hình</span>
            </button>
          </div>

          <div class="nk-rec-last-region hidden" id="nk-rec-last-region">
            <span id="nk-rec-last-region-txt">Vùng gần nhất: 1280×720</span>
            <button type="button" class="nk-mp-btn-sm nk-rec-repeat-btn" id="nk-btn-rec-repeat" title="Quay ngay đúng vùng chữ nhật lần trước">↺ Quay vùng cũ</button>
          </div>

          <div class="nk-mp-row">
            <span class="nk-mp-lbl">Âm thanh</span>
            <select id="nk-rec-audio" class="nk-mp-select" title="Chọn nguồn âm thanh thu vào video">
              <option value="mic">🎤 Micro giáo viên</option>
              <option value="mic_sys">🎤+🔊 Micro + Âm thanh máy tính</option>
              <option value="sys">🔊 Chỉ âm thanh máy tính / Tab</option>
              <option value="none">🔇 Không thu tiếng</option>
            </select>
          </div>

          <div class="nk-mp-row nk-mp-between">
            <select id="nk-rec-quality" class="nk-mp-select nk-rec-qual-sel" title="Độ phân giải video xuất ra">
              <option value="1080p">HD 1080p (Nét)</option>
              <option value="720p">HD 720p (Nhẹ)</option>
            </select>
            <label class="nk-mp-chk" title="Đếm ngược 3-2-1 trước khi bắt đầu ghi"><input type="checkbox" id="nk-rec-countdown" checked /> Đếm 3s</label>
            <label class="nk-mp-chk" title="Tự đóng bảng cài đặt khi bắt đầu quay"><input type="checkbox" id="nk-rec-autohide" checked /> Ẩn bảng</label>
          </div>

          <!-- Trạng thái trực tiếp khi đang quay / tạm dừng -->
          <div class="nk-rec-live-box hidden" id="nk-rec-live-box">
            <span class="nk-rec-dot" id="nk-rec-panel-dot"></span>
            <span class="nk-rec-live-status" id="nk-rec-panel-status">Đang quay</span>
            <span class="nk-rec-live-timer" id="nk-rec-panel-timer">00:00</span>
            <span class="nk-rec-live-size" id="nk-rec-panel-size">0 KB</span>
          </div>

          <div class="nk-rec-actions" id="nk-rec-actions-idle">
            <button type="button" class="nk-rec-btn-start" id="nk-btn-rec-start">
              <span class="nk-rec-start-dot"></span> Bắt đầu quay MP4
            </button>
          </div>

          <div class="nk-rec-actions-live hidden" id="nk-rec-actions-live">
            <button type="button" class="nk-rec-btn-pause" id="nk-btn-rec-pause">⏸ Tạm dừng</button>
            <button type="button" class="nk-rec-btn-stop" id="nk-btn-rec-stop">⏹ Lưu MP4</button>
            <button type="button" class="nk-rec-btn-cancel" id="nk-btn-rec-cancel" title="Hủy bản quay này">🗑</button>
          </div>

          <div class="nk-mp-note" id="nk-rec-clean-note">
            ✨ Quay trực tiếp bảng NKPDF (PDF · Bảng xanh · Thước · Mô phỏng · Webcam · Con trỏ) — <b>không hiện thanh trắng thừa của Chrome</b>.
          </div>
          <div class="nk-mp-note hidden" id="nk-rec-ipad-note">
            💡 Trên iPad Safari: quay trực tiếp bảng viết PDF + Nét bút + Camera nổi + Micro, xuất thẳng MP4.
          </div>
        </div>

        <!-- KHỐI 2: CAMERA NỔI (PiP) + NỀN ẢO AI -->
        <div class="nk-mp-section">
          <div class="nk-mp-sec-head">
            <span class="nk-mp-sec-title">📹 Camera nổi &amp; Nền ảo</span>
            <div class="nk-mp-head-right">
              <button type="button" class="nk-mp-toggle-detail" id="nk-btn-cam-details" title="Mở rộng / Thu gọn tùy chỉnh Camera &amp; Nền ảo">Tùy chỉnh ▾</button>
              <label class="nk-switch">
                <input type="checkbox" id="nk-sw-cam" />
                <span class="nk-slider"></span>
              </label>
            </div>
          </div>
          <div class="nk-mp-collapsible hidden" id="nk-cam-details">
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

            <!-- CHỌN NỀN ẢO WEBCAM (AI TÁCH NỀN) -->
            <div class="nk-mp-divider"></div>
            <div class="nk-mp-sec-head">
              <span class="nk-bg-title">🖼️ Nền ảo Webcam (AI)</span>
              <span class="nk-bg-status hidden" id="nk-bg-status">⏳ Đang nạp AI...</span>
            </div>
            <div class="nk-bg-grid" id="nk-bg-grid">
              ${bgTilesHtml}
            </div>
            <div class="nk-bg-custom-row">
              <input type="file" id="nk-bg-file" accept="image/*" hidden />
              <button type="button" class="nk-bg-upload-btn" id="nk-btn-bg-upload">📁 Chọn ảnh nền từ máy...</button>
              <button type="button" class="nk-bg-custom-tile hidden" id="nk-bg-custom-tile" data-bgid="custom" title="Dùng ảnh nền riêng đã chọn">
                <span class="nk-bg-custom-thumb" id="nk-bg-custom-thumb"></span>
                <span>Ảnh riêng</span>
              </button>
              <button type="button" class="nk-bg-clear-btn hidden" id="nk-btn-bg-clear" title="Xóa ảnh nền riêng">✕</button>
            </div>
          </div>
        </div>

        <!-- KHỐI 3: MICRO & LOA TRỢ GIẢNG -->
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

          <div class="nk-mp-divider"></div>

          <div class="nk-mp-sec-head">
            <span class="nk-mp-sec-title">🔊 Loa trợ giảng (Mic → Loa)</span>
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

        <div class="nk-mp-footer-wrap">
          <div class="nk-mp-shortcuts">⌨️ Phím tắt: <b>Alt+R</b> Tạm dừng/Tiếp tục · <b>Alt+S</b> Lưu MP4</div>
          <button type="button" class="nk-mp-btn-stopall" id="nk-btn-stop-all">⏹ Tắt hết Camera · Mic · Loa</button>
        </div>
      </div>
    `;
    document.body.appendChild(popoverEl);
    errBoxEl = document.getElementById('nk-mp-error');

    if (!state.supportsSinkId) {
      document.getElementById('nk-spk-ipad-note')?.classList.remove('hidden');
    }
    if (!supportsDisplayMedia()) {
      document.getElementById('nk-rec-ipad-note')?.classList.remove('hidden');
      state.prefs.recMode = 'tab';
    }

    // 1D. Viên thuốc nổi SIÊU GỌN (chỉ hiện khi đang quay mà KHÔNG bật Webcam — khi bật Webcam đã hợp nhất ngay dưới Webcam!)
    recBarEl = document.createElement('div');
    recBarEl.id = 'NkRecBar';
    recBarEl.className = 'nk-rec-bar nk-rec-bar-compact hidden';
    recBarEl.setAttribute('role', 'toolbar');
    recBarEl.setAttribute('aria-label', 'Thanh điều khiển quay video thu gọn');
    recBarEl.innerHTML = `
      <span class="nk-rec-grip" title="Kéo di chuyển">⋮⋮</span>
      <span class="nk-rec-dot" id="nk-recbar-dot"></span>
      <span class="nk-rec-bar-time" id="nk-recbar-time">00:00</span>
      <button type="button" class="nk-rec-bar-btn nk-rec-bar-icon nk-rec-bar-pause" id="nk-recbar-pause" title="Tạm dừng / Tiếp tục (Alt+R)">⏸</button>
      <button type="button" class="nk-rec-bar-btn nk-rec-bar-icon nk-rec-bar-stop" id="nk-recbar-stop" title="Dừng &amp; Lưu MP4 (Alt+S)">⏹</button>
      <button type="button" class="nk-rec-bar-btn nk-rec-bar-icon" id="nk-recbar-mic" title="Tắt / Mở tiếng Micro">🎤</button>
      <button type="button" class="nk-rec-bar-btn nk-rec-bar-icon" id="nk-recbar-cam" title="Bật Webcam nổi">📹</button>
      <button type="button" class="nk-rec-bar-btn nk-rec-bar-cancel" id="nk-recbar-cancel" title="Hủy bản quay (bấm 2 lần)">✕</button>
    `;
    document.body.appendChild(recBarEl);

    // 1E. Lớp chọn vùng chữ nhật (FastStone Rectangular Region Overlay)
    regionOverlayEl = document.createElement('div');
    regionOverlayEl.id = 'NkRegionOverlay';
    regionOverlayEl.className = 'nk-region-overlay hidden';
    regionOverlayEl.innerHTML = `
      <div class="nk-region-banner">
        <span>✂️ Kéo chuột để chọn vùng cần quay (nhấn <b>Esc</b> để hủy)</span>
        <button type="button" class="nk-region-top-btn hidden" id="nk-region-use-last">↺ Dùng lại vùng cũ</button>
        <button type="button" class="nk-region-top-btn nk-region-top-cancel" id="nk-region-cancel">✕ Hủy</button>
      </div>
      <div class="nk-region-box hidden" id="nk-region-box">
        <div class="nk-region-dim" id="nk-region-dim">0 × 0 px</div>
        <div class="nk-region-confirm hidden" id="nk-region-confirm">
          <button type="button" class="nk-region-go" id="nk-region-go">⏺ Quay vùng này</button>
          <button type="button" class="nk-region-redo" id="nk-region-redo">↺ Chọn lại</button>
          <button type="button" class="nk-region-abort" id="nk-region-abort">Hủy</button>
        </div>
      </div>
    `;
    document.body.appendChild(regionOverlayEl);

    // 1F. Khung viền vùng đang quay
    regionFrameEl = document.createElement('div');
    regionFrameEl.id = 'NkRegionFrame';
    regionFrameEl.className = 'nk-region-frame hidden';
    document.body.appendChild(regionFrameEl);

    // 1G. Số đếm ngược 3 - 2 - 1
    countdownEl = document.createElement('div');
    countdownEl.id = 'NkRecCountdown';
    countdownEl.className = 'nk-rec-countdown hidden';
    countdownEl.innerHTML = '<div class="nk-rec-cd-num" id="nk-rec-cd-num">3</div><div class="nk-rec-cd-sub">Chuẩn bị quay bài giảng...</div>';
    document.body.appendChild(countdownEl);

    // 1H. Hộp thoại xem trước & xuất file MP4
    exportModalEl = document.createElement('div');
    exportModalEl.id = 'NkRecExportModal';
    exportModalEl.className = 'nk-rec-modal-backdrop hidden';
    exportModalEl.setAttribute('role', 'dialog');
    exportModalEl.setAttribute('aria-modal', 'true');
    exportModalEl.innerHTML = `
      <div class="nk-rec-modal">
        <div class="nk-rec-modal-head">
          <span>🎬 Video bài giảng đã quay xong!</span>
          <button type="button" class="nk-mp-close" id="nk-ex-close" title="Đóng">✕</button>
        </div>
        <div class="nk-rec-modal-body">
          <div class="nk-rec-video-wrap">
            <video id="nk-ex-preview" controls playsinline webkit-playsinline></video>
          </div>
          <div class="nk-rec-meta-row">
            <span class="nk-rec-meta-chip" id="nk-ex-dur">⏱ 00:00</span>
            <span class="nk-rec-meta-chip" id="nk-ex-size">📦 0 KB</span>
            <span class="nk-rec-meta-chip nk-rec-meta-fmt" id="nk-ex-fmt">🎞️ MP4</span>
          </div>
          <div class="nk-rec-name-row">
            <label for="nk-ex-filename">Tên tệp:</label>
            <input type="text" id="nk-ex-filename" class="nk-rec-name-input" spellcheck="false" />
          </div>
          <div class="nk-mp-note hidden" id="nk-ex-webm-note">
            ℹ️ Trình duyệt hiện tại không hỗ trợ ghi MP4 trực tiếp nên đã xuất chuẩn WebM. Khuyên dùng Chrome/Edge bản mới nhất để xuất thẳng MP4.
          </div>
          <div class="nk-rec-modal-actions">
            <button type="button" class="nk-rec-ex-save" id="nk-ex-save">💾 Lưu file MP4</button>
            <button type="button" class="nk-rec-ex-share hidden" id="nk-ex-share">📤 Chia sẻ</button>
            <button type="button" class="nk-rec-ex-new" id="nk-ex-new">🎬 Quay mới</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(exportModalEl);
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
      camSel.value = cur && Array.from(camSel.options).some((o) => o.value === cur) ? cur : '';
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
      micSel.value = cur && Array.from(micSel.options).some((o) => o.value === cur) ? cur : '';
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
      spkSel.value = cur && Array.from(spkSel.options).some((o) => o.value === cur) ? cur : '';
      spkSel.disabled = !state.supportsSinkId && state.audioOutDevices.length <= 1;
    }
  }

  // ==========================================================================
  // 3. AI TÁCH NỀN WEBCAM (MEDIAPIPE SELFIE SEGMENTER — 100% CỤC BỘ TRÊN MÁY)
  // ==========================================================================
  function getBgImageForMode(mode) {
    if (!mode || mode === 'none' || mode === 'blur') return null;
    if (mode === 'custom') {
      if (!state.customBgUrl) return null;
      if (!state.bgImgCache.custom || state.bgImgCache.custom._src !== state.customBgUrl) {
        const im = new Image();
        im._src = state.customBgUrl;
        im.src = state.customBgUrl;
        state.bgImgCache.custom = im;
      }
      return state.bgImgCache.custom;
    }
    const preset = BG_PRESETS.find((p) => p.id === mode);
    if (!preset || !preset.url) return null;
    if (!state.bgImgCache[mode]) {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.src = preset.url;
      state.bgImgCache[mode] = im;
    }
    return state.bgImgCache[mode];
  }

  function setBgStatusUi(text) {
    const el = document.getElementById('nk-bg-status');
    if (!el) return;
    if (!text) {
      el.textContent = '';
      el.classList.add('hidden');
    } else {
      el.textContent = text;
      el.classList.remove('hidden');
    }
  }

  async function ensureBgSegmenter() {
    if (state.bgSegmenter) return state.bgSegmenter;
    if (state.bgLoading) return null;

    state.bgLoading = true;
    state.bgLoadFailed = false;
    setBgStatusUi('⏳ Đang nạp AI tách nền...');
    showToastSafe('🖼️ Đang nạp AI tách nền Webcam (lần đầu ~2 giây)...');

    try {
      const mpDirUrl = new URL('./vendor/mediapipe/', window.location.href).href.replace(/\/+$/, '');
      const mpBundleUrl = `${mpDirUrl}/vision_bundle.mjs`;
      const modelUrl = `${mpDirUrl}/selfie_segmenter_landscape.tflite`;
      const mp = await import(mpBundleUrl);
      const vision = await mp.FilesetResolver.forVisionTasks(mpDirUrl);

      // Thử GPU WebGL trước cho mượt 30-60fps, tự lùi sang CPU WASM nếu GPU hạn chế
      let seg = null;
      try {
        seg = await mp.ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: modelUrl,
            delegate: 'GPU'
          },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true
        });
      } catch (_) {
        seg = await mp.ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: modelUrl,
            delegate: 'CPU'
          },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true
        });
      }
      state.bgSegmenter = seg;
      state.bgLoading = false;
      setBgStatusUi('');
      showToastSafe('✨ Đã bật nền ảo Webcam!');
      return seg;
    } catch (err) {
      state.bgLoading = false;
      state.bgLoadFailed = true;
      setBgStatusUi('');
      setErrorMsg(`Không nạp được AI tách nền Webcam: ${(err && err.message) || 'Lỗi trình duyệt/WASM'}.`);
      return null;
    }
  }

  function stopBgLoop() {
    if (state.bgRafId) {
      cancelAnimationFrame(state.bgRafId);
      state.bgRafId = 0;
    }
    if (bgCanvasEl) bgCanvasEl.classList.add('hidden');
    if (videoEl) videoEl.classList.remove('nk-vid-hidden');
  }

  function drawCoverImage(ctx, img, w, h) {
    const iw = img.naturalWidth || img.width || w;
    const ih = img.naturalHeight || img.height || h;
    if (!iw || !ih) return;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawVideoFrame(ctx, vid, w, h, mirror) {
    ctx.save();
    if (mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(vid, 0, 0, w, h);
    ctx.restore();
  }

  function renderSegmentedFrame() {
    if (!state.camOn || !videoEl || !bgCanvasEl || state.prefs.bgMode === 'none') {
      stopBgLoop();
      return;
    }

    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0 && state.bgSegmenter) {
      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      const maxW = 640;
      const scale = vw > maxW ? (maxW / vw) : 1;
      const cw = Math.max(160, Math.round(vw * scale));
      const ch = Math.max(120, Math.round(vh * scale));

      if (bgCanvasEl.width !== cw || bgCanvasEl.height !== ch) {
        bgCanvasEl.width = cw;
        bgCanvasEl.height = ch;
      }
      if (!state.bgFgCanvas) {
        state.bgFgCanvas = document.createElement('canvas');
        state.bgFgCtx = state.bgFgCanvas.getContext('2d');
      }
      if (state.bgFgCanvas.width !== cw || state.bgFgCanvas.height !== ch) {
        state.bgFgCanvas.width = cw;
        state.bgFgCanvas.height = ch;
      }

      const nowTs = Math.max(state.bgLastTs + 1, Math.round(performance.now()));
      state.bgLastTs = nowTs;

      let result = null;
      try {
        result = state.bgSegmenter.segmentForVideo(videoEl, nowTs);
      } catch (_) {
        result = null;
      }

      if (result && result.confidenceMasks && result.confidenceMasks.length > 0) {
        const maskObj = result.confidenceMasks.length >= 2
          ? result.confidenceMasks[1]
          : result.confidenceMasks[0];
        const mw = maskObj.width;
        const mh = maskObj.height;
        const probs = maskObj.getAsFloat32Array();

        if (!state.bgMaskCanvas || state.bgMaskCanvas.width !== mw || state.bgMaskCanvas.height !== mh) {
          state.bgMaskCanvas = document.createElement('canvas');
          state.bgMaskCanvas.width = mw;
          state.bgMaskCanvas.height = mh;
          state.bgMaskCtx = state.bgMaskCanvas.getContext('2d');
          state.bgMaskImgData = state.bgMaskCtx.createImageData(mw, mh);
        }

        const data = state.bgMaskImgData.data;
        const len = mw * mh;
        // Làm mượt biên tóc & vai bằng đường cong smoothstep [0.30, 0.72]
        for (let i = 0; i < len; i++) {
          const p = probs[i];
          let a = 0;
          if (p >= 0.72) a = 255;
          else if (p > 0.30) {
            const t = (p - 0.30) / 0.42;
            a = Math.round((t * t * (3 - 2 * t)) * 255);
          }
          const idx4 = i * 4;
          data[idx4] = 255;
          data[idx4 + 1] = 255;
          data[idx4 + 2] = 255;
          data[idx4 + 3] = a;
        }
        state.bgMaskCtx.putImageData(state.bgMaskImgData, 0, 0);
        try { result.close(); } catch (_) {}

        const outCtx = bgCanvasEl.getContext('2d');
        const fgCtx = state.bgFgCtx;
        const mirror = !!state.prefs.mirror;
        const mode = state.prefs.bgMode;

        // 1. Vẽ nền phía sau (Làm mờ hoặc Ảnh nền KHÔNG bị lật ngược chữ công thức!)
        outCtx.save();
        if (mode === 'blur') {
          if (typeof outCtx.filter === 'string') {
            outCtx.filter = 'blur(11px)';
            drawVideoFrame(outCtx, videoEl, cw, ch, mirror);
            outCtx.filter = 'none';
          } else {
            // Fallback làm mờ downscale cho trình duyệt Safari cũ
            if (!state.bgBlurCanvas) {
              state.bgBlurCanvas = document.createElement('canvas');
              state.bgBlurCanvas.width = 48;
              state.bgBlurCanvas.height = 36;
              state.bgBlurCtx = state.bgBlurCanvas.getContext('2d');
            }
            drawVideoFrame(state.bgBlurCtx, videoEl, 48, 36, mirror);
            outCtx.drawImage(state.bgBlurCanvas, 0, 0, cw, ch);
          }
        } else {
          const bgImg = getBgImageForMode(mode);
          if (bgImg && bgImg.complete && (bgImg.naturalWidth || bgImg.width) > 0) {
            drawCoverImage(outCtx, bgImg, cw, ch);
          } else {
            outCtx.fillStyle = '#1E293B';
            outCtx.fillRect(0, 0, cw, ch);
          }
        }
        outCtx.restore();

        // 2. Tách người trên fgCanvas với viền mờ nhẹ chống răng cưa
        fgCtx.clearRect(0, 0, cw, ch);
        fgCtx.save();
        if (typeof fgCtx.filter === 'string') fgCtx.filter = 'blur(1.5px)';
        if (mirror) {
          fgCtx.translate(cw, 0);
          fgCtx.scale(-1, 1);
        }
        fgCtx.drawImage(state.bgMaskCanvas, 0, 0, cw, ch);
        fgCtx.restore();

        fgCtx.save();
        fgCtx.globalCompositeOperation = 'source-in';
        drawVideoFrame(fgCtx, videoEl, cw, ch, mirror);
        fgCtx.restore();

        // 3. Ghép giáo viên lên nền ảo
        outCtx.drawImage(state.bgFgCanvas, 0, 0);

        if (bgCanvasEl.classList.contains('hidden')) {
          bgCanvasEl.classList.remove('hidden');
          videoEl.classList.add('nk-vid-hidden');
        }
      } else if (result) {
        try { result.close(); } catch (_) {}
      }
    }

    state.bgRafId = requestAnimationFrame(renderSegmentedFrame);
  }

  async function syncVirtualBackground() {
    const mode = state.prefs.bgMode || 'none';
    if (!state.camOn || mode === 'none') {
      stopBgLoop();
      return;
    }
    if (mode === 'custom' && !state.customBgUrl) {
      state.prefs.bgMode = 'none';
      savePrefs(state.prefs);
      stopBgLoop();
      syncAllUi();
      return;
    }
    // Tải trước ảnh nền
    getBgImageForMode(mode);
    const seg = await ensureBgSegmenter();
    if (!seg) {
      stopBgLoop();
      return;
    }
    if (!state.bgRafId) {
      state.bgRafId = requestAnimationFrame(renderSegmentedFrame);
    }
  }

  async function setBackgroundMode(mode) {
    if (mode === 'custom' && !state.customBgUrl) {
      document.getElementById('nk-bg-file')?.click();
      return;
    }
    state.prefs.bgMode = mode || 'none';
    savePrefs(state.prefs);
    syncAllUi();
    if (state.camOn) {
      await syncVirtualBackground();
    } else if (mode !== 'none') {
      showToastSafe('🖼️ Đã chọn nền ảo — sẽ áp dụng ngay khi Thầy bật Camera');
    }
  }

  function cycleBackgroundQuick() {
    const list = BG_PRESETS.map((p) => p.id);
    if (state.customBgUrl) list.push('custom');
    const idx = list.indexOf(state.prefs.bgMode || 'none');
    const next = list[(idx + 1) % list.length];
    const meta = BG_PRESETS.find((p) => p.id === next);
    setBackgroundMode(next);
    showToastSafe(`🖼️ Nền Webcam: ${meta ? meta.label : 'Ảnh riêng'}`);
  }

  function handleCustomBgFile(file) {
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      showToastSafe('⚠️ Hãy chọn đúng tệp ảnh (JPG, PNG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Nén gọn ảnh nền tối đa 960px để lưu mượt vào localStorage & vẽ 30fps siêu nhẹ
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(64, Math.round((img.width || 640) * scale));
        const h = Math.max(64, Math.round((img.height || 480) * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = c.toDataURL('image/jpeg', 0.84);
        state.customBgUrl = dataUrl;
        delete state.bgImgCache.custom;
        saveCustomBgDataUrl(dataUrl);
        state.prefs.bgMode = 'custom';
        savePrefs(state.prefs);
        syncAllUi();
        if (state.camOn) syncVirtualBackground();
        else showToastSafe('🖼️ Đã lưu ảnh nền riêng cho Webcam!');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  // ==========================================================================
  // 4. CAMERA NỔI (BẬT / TẮT / ĐỔI CAM / KÉO THẢ / CO GIÃN)
  // ==========================================================================
  function stopCameraTracks() {
    stopBgLoop();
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
      setErrorMsg(explainMediaError(null, 'Camera'));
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
    state.camDetailsOpen = true;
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
    if (state.prefs.bgMode && state.prefs.bgMode !== 'none') {
      syncVirtualBackground();
    }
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
    if (state.camOn) stopCamera();
    else await startCamera();
  }

  async function flipCamera() {
    if (state.videoDevices.length >= 2) {
      const ids = state.videoDevices.map((d) => d.deviceId).filter(Boolean);
      const curTrack = state.camStream && state.camStream.getVideoTracks()[0];
      const curId = (curTrack && curTrack.getSettings && curTrack.getSettings().deviceId) || state.prefs.camDeviceId || '';
      const idx = ids.indexOf(curId);
      const nextId = ids[(idx + 1) % ids.length];
      state.prefs.camDeviceId = nextId;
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
    if (state.camOn) await startCamera();
    else syncAllUi();
  }

  // ==========================================================================
  // 5. MICRO & LOA TRỢ GIẢNG (WEB AUDIO API + CHỐNG VỠ TIẾNG + VU METER)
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
    if (state.recMicGain) {
      const rg = state.recMutedMic ? 0 : 1;
      try { state.recMicGain.gain.setTargetAtTime(rg, now, 0.02); } catch (_) { state.recMicGain.gain.value = rg; }
    }
    if (state.spkAudioEl) {
      state.spkAudioEl.muted = !state.spkOn;
      if (state.spkOn && state.spkAudioEl.srcObject) {
        state.spkAudioEl.play().catch(() => {});
      }
    }
  }

  // CHỈ cập nhật thanh sóng âm VU-meter trong bảng cài đặt — TẮT HOÀN TOÀN phát sáng quanh Webcam!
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

  async function startMic(silentToast = false) {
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

      if (state.recMicGain) {
        try { state.compressorNode.connect(state.recMicGain); } catch (_) {}
      }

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
    if (!silentToast) showToastSafe('🎤 Đã bật Micro');
    return true;
  }

  function stopMic() {
    if (state.recState === 'recording' || state.recState === 'paused') {
      state.recMutedMic = true;
      applyAudioGains();
      syncAllUi();
      showToastSafe('🔇 Đã tắt tiếng Micro trong bản quay');
      return;
    }
    stopMicTracks();
    state.micOn = false;
    state.spkOn = false;
    syncAllUi();
    showToastSafe('🎤 Đã tắt Micro');
  }

  async function toggleMic() {
    if (state.micOn) stopMic();
    else await startMic();
  }

  async function toggleSpeaker() {
    setErrorMsg('');
    ensureAudioContext();
    if (!state.spkOn) {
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
    const notes = [523.25, 659.25];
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
    if (state.recState === 'recording' || state.recState === 'paused') {
      stopRecording(false);
    }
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
  // 6. QUAY VIDEO MÀN HÌNH KIỂU FASTSTONE CAPTURE (PAUSE / RESUME / REGION / MP4)
  // ==========================================================================
  function getRecElapsedMs() {
    if (state.recState === 'recording' && state.recSegStartMs > 0) {
      return state.recAccumMs + (Date.now() - state.recSegStartMs);
    }
    return state.recAccumMs;
  }

  function updateRecTimersUi() {
    const ms = getRecElapsedMs();
    const txt = formatDuration(ms);
    const sz = formatBytes(state.recBytes);

    const pTimer = document.getElementById('nk-rec-panel-timer');
    const pSize = document.getElementById('nk-rec-panel-size');
    if (pTimer) pTimer.textContent = txt;
    if (pSize) pSize.textContent = sz;

    const bTime = document.getElementById('nk-recbar-time');
    if (bTime) bTime.textContent = txt;

    const camTime = document.getElementById('nk-cam-rec-time');
    if (camTime) camTime.textContent = txt;

    if (btnTopStudio && (state.recState === 'recording' || state.recState === 'paused')) {
      const sp = btnTopStudio.querySelector('span');
      if (sp) {
        sp.textContent = state.recState === 'paused' ? `⏸ ${txt}` : `● ${txt}`;
      }
    }
  }

  function positionRecBar(regionRect) {
    if (!recBarEl) return;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const barW = recBarEl.offsetWidth || 210;
    const barH = recBarEl.offsetHeight || 36;

    let left = 14;
    let top = vh - barH - 14;
    if (regionRect) {
      if (regionRect.y + regionRect.h + barH + 14 < vh) {
        top = regionRect.y + regionRect.h + 10;
        left = Math.max(8, Math.min(vw - barW - 8, regionRect.x));
      } else if (regionRect.y - barH - 12 > 48) {
        top = regionRect.y - barH - 10;
        left = Math.max(8, Math.min(vw - barW - 8, regionRect.x));
      }
    }
    left = Math.max(8, Math.min(vw - barW - 8, left));
    top = Math.max(52, Math.min(vh - barH - 8, top));
    recBarEl.style.left = `${Math.round(left)}px`;
    recBarEl.style.top = `${Math.round(top)}px`;
    recBarEl.style.bottom = 'auto';
  }

  function showRegionFrame(rect, paused) {
    if (!regionFrameEl) return;
    if (!rect) {
      regionFrameEl.classList.add('hidden');
      return;
    }
    regionFrameEl.style.left = `${Math.round(rect.x - 2)}px`;
    regionFrameEl.style.top = `${Math.round(rect.y - 2)}px`;
    regionFrameEl.style.width = `${Math.round(rect.w + 4)}px`;
    regionFrameEl.style.height = `${Math.round(rect.h + 4)}px`;
    regionFrameEl.classList.toggle('is-paused', !!paused);
    regionFrameEl.classList.remove('hidden');
  }

  function cleanupRecorderPipeline() {
    clearInterval(state.recTimerInterval);
    state.recTimerInterval = 0;

    clearInterval(state.recCropTimerId);
    state.recCropTimerId = 0;

    clearTimeout(state.recCancelTimer);
    state.recCancelTimer = 0;
    state.recCancelArmed = false;

    if (state.recCropVideoEl) {
      try {
        state.recCropVideoEl.pause();
        state.recCropVideoEl.srcObject = null;
      } catch (_) {}
      state.recCropVideoEl = null;
    }
    state.recCropCanvas = null;

    if (state.recDisplayStream) {
      state.recDisplayStream.getTracks().forEach((t) => {
        try { t.stop(); } catch (_) {}
      });
      state.recDisplayStream = null;
    }
    if (state.recCompositeStream) {
      state.recCompositeStream.getTracks().forEach((t) => {
        try { t.stop(); } catch (_) {}
      });
      state.recCompositeStream = null;
    }

    ['recMicGain', 'recSysSource', 'recSysGain', 'recAudioDest'].forEach((k) => {
      if (state[k]) {
        try { state[k].disconnect(); } catch (_) {}
        state[k] = null;
      }
    });

    state.recMediaRecorder = null;
    state.recActiveRegion = null;
    state.recUsingDirectCanvas = false;
    state.recPointer.down = false;
    showRegionFrame(null);
    if (recBarEl) recBarEl.classList.add('hidden');
  }

  async function createRegionCroppedVideoStream(displayStream, regionRect) {
    const srcVid = document.createElement('video');
    srcVid.srcObject = displayStream;
    srcVid.muted = true;
    srcVid.playsInline = true;
    await new Promise((resolve) => {
      srcVid.onloadedmetadata = () => resolve();
      setTimeout(resolve, 1500);
    });
    try { await srcVid.play(); } catch (_) {}

    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const vidW = srcVid.videoWidth || vw;
    const vidH = srcVid.videoHeight || vh;
    const sxRatio = vidW / vw;
    const syRatio = vidH / vh;

    const sx = Math.max(0, Math.min(vidW - 2, Math.round(regionRect.x * sxRatio)));
    const sy = Math.max(0, Math.min(vidH - 2, Math.round(regionRect.y * syRatio)));
    const sw = Math.max(64, Math.min(vidW - sx, Math.round(regionRect.w * sxRatio)));
    const sh = Math.max(64, Math.min(vidH - sy, Math.round(regionRect.h * syRatio)));

    const maxW = state.prefs.recQuality === '720p' ? 1280 : 1920;
    const scaleDown = sw > maxW ? (maxW / sw) : 1;
    const outW = Math.max(64, Math.floor((sw * scaleDown) / 2) * 2);
    const outH = Math.max(64, Math.floor((sh * scaleDown) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx2d = canvas.getContext('2d', { alpha: false });

    const drawFrame = () => {
      if (state.recState === 'paused') return;
      if (srcVid.readyState >= 2) {
        try {
          ctx2d.drawImage(srcVid, sx, sy, sw, sh, 0, 0, outW, outH);
        } catch (_) {}
      }
    };
    drawFrame();
    state.recCropVideoEl = srcVid;
    state.recCropCanvas = canvas;
    state.recCropTimerId = setInterval(drawFrame, 33);
    return canvas.captureStream(30);
  }

  function getActiveBoardRect() {
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const bxWin = document.getElementById('CuaSoBangXanh');
    if (bxWin && !bxWin.classList.contains('hidden') && bxWin.classList.contains('bx-fullscreen')) {
      const bxWrap = document.getElementById('BangXanhCanvasWrap');
      if (bxWrap && bxWrap.getBoundingClientRect) {
        const r = bxWrap.getBoundingClientRect();
        if (r.width > 120 && r.height > 120) return { x: r.left, y: r.top, w: r.width, h: r.height };
      }
      return { x: 0, y: 0, w: vw, h: vh };
    }
    const khung = document.getElementById('KhungDocPdf');
    if (khung && khung.getBoundingClientRect) {
      const r = khung.getBoundingClientRect();
      if (r.width > 120 && r.height > 120) return { x: r.left, y: r.top, w: r.width, h: r.height };
    }
    return { x: 0, y: 0, w: vw, h: vh };
  }

  function parseRotationDeg(el) {
    if (!el) return 0;
    const st = (el.style && el.style.transform) || '';
    const m = st.match(/rotate\(\s*(-?[\d.]+)deg\s*\)/i);
    if (m) return parseFloat(m[1]) || 0;
    try {
      const tf = getComputedStyle(el).transform;
      if (tf && tf !== 'none' && tf.startsWith('matrix(')) {
        const nums = tf.slice(7, -1).split(',').map(Number);
        if (nums.length >= 2 && !Number.isNaN(nums[0]) && !Number.isNaN(nums[1])) {
          return Math.atan2(nums[1], nums[0]) * (180 / Math.PI);
        }
      }
    } catch (_) {}
    return 0;
  }

  function isElementVisibleForRec(el) {
    if (!el || el.classList.contains('hidden')) return false;
    try {
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
    } catch (_) {}
    const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 0, height: 0 };
    return r.width > 1 && r.height > 1;
  }

  // Quay trực tiếp các lớp Canvas bảng dạy NKPDF (KHÔNG gọi getDisplayMedia -> 0 dải trắng Chrome, 0 hộp thoại chia sẻ!)
  // Tự động ghép chuẩn 1:1: Trang PDF (kèm 5 chế độ đọc + lưới ô ly) + Nét viết + Bảng xanh + Mô phỏng + Thước xoay 360° + Webcam nền ảo AI + Con trỏ chỉ bài!
  function createBoardCompositeVideoStream(regionRect) {
    const initReg = regionRect || getActiveBoardRect();
    const maxW = state.prefs.recQuality === '720p' ? 1280 : 1920;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const rawW = initReg.w * dpr;
    const rawH = initReg.h * dpr;
    const scale0 = rawW > maxW ? (maxW / rawW) : 1;
    const outW = Math.max(320, Math.floor((rawW * scale0) / 2) * 2);
    const outH = Math.max(240, Math.floor((rawH * scale0) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx2d = canvas.getContext('2d', { alpha: false });

    const drawGridOverlay = (ctx, x, y, w, h, stepPx, darkTheme) => {
      if (!stepPx || stepPx < 4) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      const minorCol = darkTheme ? 'rgba(255, 255, 255, 0.06)' : 'rgba(148, 185, 228, 0.24)';
      const majorCol = darkTheme ? 'rgba(255, 255, 255, 0.13)' : 'rgba(118, 162, 215, 0.42)';
      ctx.lineWidth = 1;

      ctx.beginPath();
      let idx = 0;
      for (let gx = 0; gx <= w; gx += stepPx, idx++) {
        if (idx % 4 === 0) continue;
        const px = Math.round(x + gx) + 0.5;
        ctx.moveTo(px, y);
        ctx.lineTo(px, y + h);
      }
      idx = 0;
      for (let gy = 0; gy <= h; gy += stepPx, idx++) {
        if (idx % 4 === 0) continue;
        const py = Math.round(y + gy) + 0.5;
        ctx.moveTo(x, py);
        ctx.lineTo(x + w, py);
      }
      ctx.strokeStyle = minorCol;
      ctx.stroke();

      const majorStep = stepPx * 4;
      ctx.beginPath();
      for (let gx = 0; gx <= w; gx += majorStep) {
        const px = Math.round(x + gx) + 0.5;
        ctx.moveTo(px, y);
        ctx.lineTo(px, y + h);
      }
      for (let gy = 0; gy <= h; gy += majorStep) {
        const py = Math.round(y + gy) + 0.5;
        ctx.moveTo(x, py);
        ctx.lineTo(x + w, py);
      }
      ctx.strokeStyle = majorCol;
      ctx.stroke();
      ctx.restore();
    };

    const drawBoard = () => {
      if (state.recState === 'paused') return;
      const reg = regionRect || getActiveBoardRect();
      const fit = Math.min(outW / Math.max(1, reg.w), outH / Math.max(1, reg.h));
      const drawW = reg.w * fit;
      const drawH = reg.h * fit;
      const offX = (outW - drawW) * 0.5;
      const offY = (outH - drawH) * 0.5;
      const mapX = (cx) => offX + (cx - reg.x) * fit;
      const mapY = (cy) => offY + (cy - reg.y) * fit;

      // 1. Nền vùng bảng dạy (tự động bám theo Chế độ đọc: Trắng / Kem / Xanh / Bảng xanh / Đêm)
      const khung = document.getElementById('KhungDocPdf');
      let bgCol = '#E2E8F0';
      try {
        const kBg = khung ? getComputedStyle(khung).backgroundColor : '';
        const bBg = getComputedStyle(document.body).backgroundColor;
        bgCol = (kBg && kBg !== 'rgba(0, 0, 0, 0)' && kBg !== 'transparent') ? kBg : (bBg || '#F1F5F9');
      } catch (_) {}
      ctx2d.fillStyle = bgCol;
      ctx2d.fillRect(0, 0, outW, outH);

      const drawnCanvases = new Set([canvas, bgCanvasEl]);

      // 2. Vẽ các trang PDF trong #KhungDocPdf (đúng bộ lọc chế độ đọc + lưới ô ly + nét bút!)
      const pdfWraps = document.querySelectorAll('.pdf-page-wrapper');
      if (pdfWraps.length > 0) {
        ctx2d.save();
        if (khung && khung.getBoundingClientRect) {
          const kr = khung.getBoundingClientRect();
          ctx2d.beginPath();
          ctx2d.rect(mapX(kr.left), mapY(kr.top), kr.width * fit, kr.height * fit);
          ctx2d.clip();
        }
        pdfWraps.forEach((wrap) => {
          if (!isElementVisibleForRec(wrap)) return;
          const wr = wrap.getBoundingClientRect();
          if (wr.right < reg.x || wr.left > reg.x + reg.w || wr.bottom < reg.y || wr.top > reg.y + reg.h) return;

          const wx = mapX(wr.left);
          const wy = mapY(wr.top);
          const ww = wr.width * fit;
          const wh = wr.height * fit;

          ctx2d.fillStyle = '#FFFFFF';
          ctx2d.fillRect(wx, wy, ww, wh);

          const baseC = wrap.querySelector('.pdf-base-canvas');
          if (baseC && baseC.width > 0 && baseC.height > 0) {
            drawnCanvases.add(baseC);
            ctx2d.save();
            try {
              const flt = getComputedStyle(baseC).filter;
              if (flt && flt !== 'none' && typeof ctx2d.filter === 'string') ctx2d.filter = flt;
            } catch (_) {}
            try { ctx2d.drawImage(baseC, wx, wy, ww, wh); } catch (_) {}
            ctx2d.restore();
          }

          wrap.querySelectorAll('canvas').forEach((c) => {
            if (drawnCanvases.has(c) || c.width === 0 || c.height === 0) return;
            drawnCanvases.add(c);
            if (!isElementVisibleForRec(c)) return;
            const cr = c.getBoundingClientRect();
            try { ctx2d.drawImage(c, mapX(cr.left), mapY(cr.top), cr.width * fit, cr.height * fit); } catch (_) {}
          });

          if (wrap.classList.contains('show-css-grid')) {
            let rawStep = 20;
            try {
              const sv = getComputedStyle(wrap).getPropertyValue('--pdf-grid-step')
                || getComputedStyle(document.documentElement).getPropertyValue('--pdf-grid-step');
              const parsed = parseFloat(sv);
              if (parsed > 2) rawStep = parsed;
            } catch (_) {}
            const isDark = wrap.classList.contains('theme-board') || wrap.classList.contains('theme-night');
            drawGridOverlay(ctx2d, wx, wy, ww, wh, rawStep * fit, isDark);
          }

          ctx2d.strokeStyle = 'rgba(148, 163, 184, 0.45)';
          ctx2d.lineWidth = 1;
          ctx2d.strokeRect(wx, wy, ww, wh);
        });
        ctx2d.restore();
      }

      // 3. Vẽ Cửa sổ Bảng xanh (#CuaSoBangXanh) nếu đang mở (toàn màn hình hoặc chia đôi)
      const bxWin = document.getElementById('CuaSoBangXanh');
      const bxWrap = document.getElementById('BangXanhCanvasWrap');
      if (bxWin && bxWrap && isElementVisibleForRec(bxWin) && isElementVisibleForRec(bxWrap)) {
        const br = bxWrap.getBoundingClientRect();
        if (!(br.right < reg.x || br.left > reg.x + reg.w || br.bottom < reg.y || br.top > reg.y + reg.h)) {
          const bx = mapX(br.left);
          const by = mapY(br.top);
          const bw = br.width * fit;
          const bh = br.height * fit;
          let bxBg = '#12372A';
          try {
            const cBg = getComputedStyle(bxWin).backgroundColor;
            if (cBg && cBg !== 'rgba(0, 0, 0, 0)' && cBg !== 'transparent') bxBg = cBg;
          } catch (_) {}
          ctx2d.save();
          ctx2d.beginPath();
          ctx2d.rect(bx, by, bw, bh);
          ctx2d.clip();
          ctx2d.fillStyle = bxBg;
          ctx2d.fillRect(bx, by, bw, bh);

          ['bx-grid-canvas', 'bx-ink-canvas', 'bx-active-canvas'].forEach((cid) => {
            const c = document.getElementById(cid);
            if (!c || c.width === 0 || c.height === 0) return;
            drawnCanvases.add(c);
            if (!isElementVisibleForRec(c)) return;
            const cr = c.getBoundingClientRect();
            try { ctx2d.drawImage(c, mapX(cr.left), mapY(cr.top), cr.width * fit, cr.height * fit); } catch (_) {}
          });
          ctx2d.restore();

          ctx2d.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx2d.lineWidth = 1.5;
          ctx2d.strokeRect(bx, by, bw, bh);
        }
      }

      // Đánh dấu thước kẻ & đo độ để vẽ riêng có xoay góc ở bước 5
      const rulerC = document.getElementById('ruler-ticks-canvas');
      const protC = document.getElementById('protractor-canvas');
      if (rulerC) drawnCanvases.add(rulerC);
      if (protC) drawnCanvases.add(protC);

      // 4. Vẽ các Canvas phụ nổi khác (Mô phỏng Vật lí Động, Đếm giờ, ...)
      document.querySelectorAll('canvas').forEach((c) => {
        if (!c || drawnCanvases.has(c) || c.width === 0 || c.height === 0) return;
        drawnCanvases.add(c);
        if (!isElementVisibleForRec(c)) return;
        const r = c.getBoundingClientRect();
        if (r.right < reg.x || r.left > reg.x + reg.w || r.bottom < reg.y || r.top > reg.y + reg.h) return;
        const dx = mapX(r.left);
        const dy = mapY(r.top);
        const dw = r.width * fit;
        const dh = r.height * fit;
        try {
          const pBg = c.parentElement ? getComputedStyle(c.parentElement).backgroundColor : '';
          if (pBg && pBg !== 'rgba(0, 0, 0, 0)' && pBg !== 'transparent') {
            ctx2d.fillStyle = pBg;
            ctx2d.fillRect(dx, dy, dw, dh);
          }
          ctx2d.drawImage(c, dx, dy, dw, dh);
        } catch (_) {}
      });

      // 5. Vẽ Thước kẻ 360° & Thước đo độ 180° (giữ đúng góc xoay thực tế!)
      const rulerEl = document.getElementById('ThuocKeTuongTac');
      if (rulerEl && rulerC && isElementVisibleForRec(rulerEl) && rulerC.width > 0) {
        const rr = rulerEl.getBoundingClientRect();
        const cx = mapX(rr.left + rr.width * 0.5);
        const cy = mapY(rr.top + rr.height * 0.5);
        const ang = parseRotationDeg(rulerEl) * (Math.PI / 180);
        const rw = (rulerC.width || 660) * fit;
        const rh = (rulerC.height || 68) * fit;
        ctx2d.save();
        ctx2d.translate(cx, cy);
        ctx2d.rotate(ang);
        ctx2d.fillStyle = 'rgba(224, 242, 254, 0.84)';
        ctx2d.strokeStyle = 'rgba(3, 105, 161, 0.8)';
        ctx2d.lineWidth = 1.5;
        ctx2d.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
        ctx2d.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
        try { ctx2d.drawImage(rulerC, -rw * 0.5, -rh * 0.5, rw, rh); } catch (_) {}
        ctx2d.restore();
      }

      const protEl = document.getElementById('ThuocDoDoTuongTac');
      if (protEl && protC && isElementVisibleForRec(protEl) && protC.width > 0) {
        const pr = protEl.getBoundingClientRect();
        const cx = mapX(pr.left + pr.width * 0.5);
        const cy = mapY(pr.top + pr.height * 0.5);
        const ang = parseRotationDeg(protEl) * (Math.PI / 180);
        const pw = (protC.width || 320) * fit;
        const ph = (protC.height || 175) * fit;
        ctx2d.save();
        ctx2d.translate(cx, cy);
        ctx2d.rotate(ang);
        try { ctx2d.drawImage(protC, -pw * 0.5, -ph * 0.5, pw, ph); } catch (_) {}
        ctx2d.restore();
      }

      // 6. Vẽ Bong bóng Webcam nổi (kèm nền ảo AI + viền trắng sắc nét)
      if (state.camOn && bubbleEl && !bubbleEl.classList.contains('hidden')) {
        const useBgCanvas = bgCanvasEl && !bgCanvasEl.classList.contains('hidden') && bgCanvasEl.width > 0;
        const camSrc = useBgCanvas ? bgCanvasEl : (videoEl && videoEl.readyState >= 2 ? videoEl : null);
        if (camSrc) {
          const br = bubbleEl.getBoundingClientRect();
          const bx = mapX(br.left);
          const by = mapY(br.top);
          const bw = br.width * fit;
          const bh = br.height * fit;
          const buildPath = () => {
            ctx2d.beginPath();
            if (state.prefs.shape === 'circle') {
              ctx2d.arc(bx + bw / 2, by + bh / 2, Math.min(bw, bh) / 2, 0, Math.PI * 2);
            } else {
              const rad = (state.prefs.shape === 'wide' ? 16 : 22) * fit;
              ctx2d.roundRect ? ctx2d.roundRect(bx, by, bw, bh, rad) : ctx2d.rect(bx, by, bw, bh);
            }
          };

          ctx2d.save();
          buildPath();
          ctx2d.clip();
          const sw = camSrc.videoWidth || camSrc.width || bw;
          const sh = camSrc.videoHeight || camSrc.height || bh;
          const cov = Math.max(bw / Math.max(1, sw), bh / Math.max(1, sh));
          const dw = sw * cov;
          const dh = sh * cov;
          const dx = bx + (bw - dw) * 0.5;
          const dy = by + (bh - dh) * 0.5;
          if (!useBgCanvas && state.prefs.mirror) {
            ctx2d.translate(bx + bw, by);
            ctx2d.scale(-1, 1);
            ctx2d.drawImage(camSrc, (bw - dw) * 0.5, (bh - dh) * 0.5, dw, dh);
          } else {
            ctx2d.drawImage(camSrc, dx, dy, dw, dh);
          }
          ctx2d.restore();

          ctx2d.save();
          buildPath();
          ctx2d.lineWidth = Math.max(2, 3.2 * fit);
          ctx2d.strokeStyle = 'rgba(255, 255, 255, 0.96)';
          ctx2d.stroke();
          ctx2d.restore();
        }
      }

      // 7. Vẽ con trỏ chỉ bài / đầu bút laser mềm (tự ẩn sau 3,5 giây không di chuyển)
      const pt = state.recPointer;
      if (pt && pt.ts > 0 && (Date.now() - pt.ts) < 3500) {
        if (pt.x >= reg.x && pt.x <= reg.x + reg.w && pt.y >= reg.y && pt.y <= reg.y + reg.h) {
          const px = mapX(pt.x);
          const py = mapY(pt.y);
          const rDot = (pt.down ? 6 : 5) * Math.max(0.9, Math.min(1.4, fit));
          ctx2d.save();
          ctx2d.beginPath();
          ctx2d.arc(px, py, rDot + 2.5, 0, Math.PI * 2);
          ctx2d.fillStyle = pt.down ? 'rgba(239, 68, 68, 0.28)' : 'rgba(239, 68, 68, 0.16)';
          ctx2d.fill();

          ctx2d.beginPath();
          ctx2d.arc(px, py, rDot, 0, Math.PI * 2);
          ctx2d.fillStyle = pt.down ? '#EF4444' : 'rgba(239, 68, 68, 0.78)';
          ctx2d.fill();
          ctx2d.lineWidth = 1.6;
          ctx2d.strokeStyle = '#FFFFFF';
          ctx2d.stroke();
          ctx2d.restore();
        }
      }
    };

    drawBoard();
    state.recCropCanvas = canvas;
    state.recCropTimerId = setInterval(drawBoard, 33);
    return canvas.captureStream(30);
  }

  function buildMixedRecordingAudioTrack(displayStream, audioMode) {
    if (audioMode === 'none') return null;

    const wantMic = (audioMode === 'mic' || audioMode === 'mic_sys') && state.micOn && state.micStream;
    const sysAudioTracks = (audioMode === 'sys' || audioMode === 'mic_sys') && displayStream
      ? displayStream.getAudioTracks()
      : [];
    const wantSys = sysAudioTracks.length > 0;

    if (!wantMic && !wantSys) return null;

    const ctx = ensureAudioContext();
    if (!ctx || typeof ctx.createMediaStreamDestination !== 'function') {
      return wantMic ? state.micStream.getAudioTracks()[0] : sysAudioTracks[0];
    }

    const dest = ctx.createMediaStreamDestination();
    state.recAudioDest = dest;

    if (wantMic && state.compressorNode) {
      state.recMicGain = ctx.createGain();
      state.recMicGain.gain.value = state.recMutedMic ? 0 : 1;
      state.compressorNode.connect(state.recMicGain);
      state.recMicGain.connect(dest);
    } else if (wantMic && state.micStream) {
      const mSrc = ctx.createMediaStreamSource(state.micStream);
      state.recMicGain = ctx.createGain();
      state.recMicGain.gain.value = state.recMutedMic ? 0 : 1;
      mSrc.connect(state.recMicGain);
      state.recMicGain.connect(dest);
    }

    if (wantSys) {
      const sysStream = new MediaStream(sysAudioTracks);
      state.recSysSource = ctx.createMediaStreamSource(sysStream);
      state.recSysGain = ctx.createGain();
      state.recSysGain.gain.value = 1;
      state.recSysSource.connect(state.recSysGain);
      state.recSysGain.connect(dest);
    }

    return dest.stream.getAudioTracks()[0] || null;
  }

  async function runCountdown(seconds = 3) {
    if (!countdownEl || !state.prefs.recCountdown) return true;
    state.recState = 'countdown';
    syncAllUi();
    const numEl = document.getElementById('nk-rec-cd-num');
    countdownEl.classList.remove('hidden');
    for (let i = seconds; i >= 1; i--) {
      if (state.recCancelled) {
        countdownEl.classList.add('hidden');
        return false;
      }
      if (numEl) {
        numEl.textContent = String(i);
        numEl.classList.remove('pop');
        void numEl.offsetWidth;
        numEl.classList.add('pop');
      }
      await new Promise((r) => setTimeout(r, 750));
    }
    countdownEl.classList.add('hidden');
    await new Promise((r) => setTimeout(r, 100));
    return !state.recCancelled;
  }

  async function startRecording(options = {}) {
    setErrorMsg('');
    if (state.recState === 'recording' || state.recState === 'paused') {
      showToastSafe('⚠️ Đang quay video rồi!');
      return false;
    }
    if (!supportsMediaRecorder()) {
      setErrorMsg('Trình duyệt hiện tại không hỗ trợ API MediaRecorder để quay video.');
      openPopover();
      return false;
    }

    const mode = options.mode || state.prefs.recMode || 'screen';
    const regionRect = options.regionRect || null;

    if (mode === 'region' && !regionRect) {
      openRegionSelector();
      return true;
    }

    state.recCancelled = false;
    state.recMutedMic = false;
    state.recAutoStartedMic = false;

    const audioMode = state.prefs.recAudio || 'mic';
    const needMic = audioMode === 'mic' || audioMode === 'mic_sys';
    const needSysAudio = audioMode === 'sys' || audioMode === 'mic_sys';

    if (needMic && !state.micOn) {
      const micOk = await startMic(true);
      if (micOk) state.recAutoStartedMic = true;
      else showToastSafe('⚠️ Không mở được Micro — tiếp tục quay không có tiếng Micro.');
    }

    if (state.spkOn && needSysAudio) {
      showToastSafe('💡 Đang bật Loa trợ giảng + Thu âm máy tính, khuyên dùng tai nghe để tránh dội tiếng.');
    }

    let displayStream = null;
    let videoTrack = null;
    const is720 = state.prefs.recQuality === '720p';

    // Chế độ "Trang NKPDF" (tab) và "Vùng chọn" (khi không cần thu âm máy tính) dùng QUAY TRỰC TIẾP CANVAS NỘI BỘ:
    // -> XÓA SỔ 100% dải trắng "Đang chia sẻ thẻ này với..." của Chrome/Edge trên app PWA và không hiện hộp thoại hỏi chia sẻ!
    const useDirectBoardCapture = !supportsDisplayMedia()
      || mode === 'tab'
      || (mode === 'region' && !needSysAudio);
    state.recUsingDirectCanvas = useDirectBoardCapture;

    if (useDirectBoardCapture) {
      if (mode === 'tab' && needSysAudio && supportsDisplayMedia()) {
        showToastSafe('💡 Chế độ Trang NKPDF quay sạch (không thanh trắng Chrome) với Micro. Cần thu âm máy tính hãy chọn chế độ Màn hình.');
      }
      const boardStream = createBoardCompositeVideoStream(mode === 'region' ? regionRect : null);
      videoTrack = boardStream.getVideoTracks()[0];
      if (mode === 'region' && regionRect) state.recActiveRegion = regionRect;
    } else {
      const displayConstraints = {
        video: {
          frameRate: { ideal: 30, max: 30 },
          width: { ideal: is720 ? 1280 : 1920 },
          height: { ideal: is720 ? 720 : 1080 }
        },
        audio: needSysAudio ? { echoCancellation: false, noiseSuppression: false } : false,
        selfBrowserSurface: 'include'
      };
      if (mode === 'region') {
        displayConstraints.preferCurrentTab = true;
      }

      try {
        displayStream = await navigator.mediaDevices.getDisplayMedia(displayConstraints);
      } catch (err) {
        if (state.recAutoStartedMic) {
          stopMicTracks();
          state.micOn = false;
        }
        if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
          showToastSafe('Đã hủy chọn màn hình quay.');
        } else {
          setErrorMsg(explainMediaError(err, 'Quay màn hình'));
          openPopover();
        }
        state.recState = 'idle';
        syncAllUi();
        return false;
      }
      state.recDisplayStream = displayStream;

      const rawVTrack = displayStream.getVideoTracks()[0];
      if (rawVTrack) {
        rawVTrack.addEventListener('ended', () => {
          if (state.recState === 'recording' || state.recState === 'paused') {
            stopRecording(false);
          }
        });
      }

      if (mode === 'region' && regionRect) {
        const croppedStream = await createRegionCroppedVideoStream(displayStream, regionRect);
        videoTrack = croppedStream.getVideoTracks()[0];
        state.recActiveRegion = regionRect;
      } else {
        videoTrack = rawVTrack;
      }
    }

    if (!videoTrack) {
      cleanupRecorderPipeline();
      setErrorMsg('Không lấy được luồng video từ màn hình.');
      state.recState = 'idle';
      syncAllUi();
      return false;
    }

    if (state.prefs.recAutoHide) {
      closePopover();
    }
    setBubbleControlsVisible(false);

    const cdOk = await runCountdown(3);
    if (!cdOk) {
      cleanupRecorderPipeline();
      state.recState = 'idle';
      syncAllUi();
      return false;
    }

    const mixedAudioTrack = buildMixedRecordingAudioTrack(displayStream, audioMode);
    const finalTracks = [videoTrack];
    if (mixedAudioTrack) finalTracks.push(mixedAudioTrack);
    const composite = new MediaStream(finalTracks);
    state.recCompositeStream = composite;

    const fmt = pickBestRecorderMime(!!mixedAudioTrack);
    state.recFormat = fmt;
    const recOpts = { videoBitsPerSecond: is720 ? 2200000 : 3800000 };
    if (mixedAudioTrack) recOpts.audioBitsPerSecond = is720 ? 96000 : 128000;
    if (fmt.mimeType) recOpts.mimeType = fmt.mimeType;

    let mr = null;
    try {
      mr = new MediaRecorder(composite, recOpts);
    } catch (_) {
      try {
        mr = fmt.mimeType ? new MediaRecorder(composite, { mimeType: fmt.mimeType }) : new MediaRecorder(composite);
      } catch (err2) {
        cleanupRecorderPipeline();
        setErrorMsg(`Không khởi tạo được bộ ghi hình: ${(err2 && err2.message) || err2}`);
        state.recState = 'idle';
        openPopover();
        syncAllUi();
        return false;
      }
    }

    state.recMediaRecorder = mr;
    state.recChunks = [];
    state.recBytes = 0;
    state.recAccumMs = 0;
    state.recSegStartMs = Date.now();
    state.recState = 'recording';

    mr.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        state.recChunks.push(ev.data);
        state.recBytes += ev.data.size;
        updateRecTimersUi();
      }
    };

    mr.onstop = () => {
      const wasCancelled = state.recCancelled;
      const totalMs = state.recAccumMs;
      const fmtUsed = state.recFormat;
      const chunks = state.recChunks.slice();
      state.recChunks = [];

      cleanupRecorderPipeline();
      state.recState = 'idle';
      syncAllUi();

      if (wasCancelled || chunks.length === 0) {
        showToastSafe('🗑️ Đã hủy bản quay.');
        return;
      }

      const blobType = (fmtUsed && fmtUsed.mimeType) || (chunks[0] && chunks[0].type) || 'video/mp4';
      const blob = new Blob(chunks, { type: blobType });
      openExportModal(blob, totalMs, fmtUsed);
    };

    mr.onerror = (ev) => {
      showToastSafe(`⚠️ Lỗi ghi hình: ${(ev.error && ev.error.message) || 'Không xác định'}`);
    };

    try {
      mr.start(1000);
    } catch (err3) {
      cleanupRecorderPipeline();
      setErrorMsg(`Không bắt đầu ghi được: ${(err3 && err3.message) || err3}`);
      state.recState = 'idle';
      openPopover();
      syncAllUi();
      return false;
    }

    if (state.recActiveRegion) {
      showRegionFrame(state.recActiveRegion, false);
    }

    state.recTimerInterval = setInterval(updateRecTimersUi, 250);
    updateRecTimersUi();
    syncAllUi();
    if (recBarEl && !recBarEl.classList.contains('hidden')) {
      positionRecBar(state.recActiveRegion);
    }
    const hint = state.camOn
      ? 'rê chuột vào Webcam để Tạm dừng / Lưu MP4'
      : 'Alt+R tạm dừng · Alt+S lưu MP4';
    showToastSafe(`🔴 Đang quay (${fmt.label}) — ${hint}`);
    return true;
  }

  function pauseRecording() {
    if (state.recState !== 'recording' || !state.recMediaRecorder) return;
    try {
      if (state.recMediaRecorder.state === 'recording') {
        state.recMediaRecorder.pause();
      }
    } catch (_) {}
    state.recAccumMs += Math.max(0, Date.now() - state.recSegStartMs);
    state.recSegStartMs = 0;
    state.recState = 'paused';
    if (state.recActiveRegion) showRegionFrame(state.recActiveRegion, true);
    updateRecTimersUi();
    syncAllUi();
    showToastSafe('⏸ Đã tạm dừng quay — bấm ▶ để quay nối tiếp');
  }

  function resumeRecording() {
    if (state.recState !== 'paused' || !state.recMediaRecorder) return;
    try {
      if (state.recMediaRecorder.state === 'paused') {
        state.recMediaRecorder.resume();
      }
    } catch (_) {}
    state.recSegStartMs = Date.now();
    state.recState = 'recording';
    if (state.recActiveRegion) showRegionFrame(state.recActiveRegion, false);
    updateRecTimersUi();
    syncAllUi();
    showToastSafe('▶ Tiếp tục quay nối tiếp!');
  }

  function togglePauseRecording() {
    if (state.recState === 'recording') pauseRecording();
    else if (state.recState === 'paused') resumeRecording();
  }

  function stopRecording(cancel = false) {
    if (state.recState === 'countdown') {
      state.recCancelled = true;
      return;
    }
    if (state.recState !== 'recording' && state.recState !== 'paused') return;
    if (state.recState === 'recording') {
      state.recAccumMs += Math.max(0, Date.now() - state.recSegStartMs);
      state.recSegStartMs = 0;
    }
    state.recCancelled = !!cancel;
    state.recState = 'stopping';
    syncAllUi();
    try {
      if (state.recMediaRecorder && state.recMediaRecorder.state !== 'inactive') {
        if (typeof state.recMediaRecorder.requestData === 'function') {
          try { state.recMediaRecorder.requestData(); } catch (_) {}
        }
        state.recMediaRecorder.stop();
      } else {
        cleanupRecorderPipeline();
        state.recState = 'idle';
        syncAllUi();
      }
    } catch (_) {
      cleanupRecorderPipeline();
      state.recState = 'idle';
      syncAllUi();
    }
  }

  function requestCancelRecording() {
    if (!state.recCancelArmed) {
      state.recCancelArmed = true;
      showToastSafe('⚠️ Bấm Hủy lần nữa trong 3 giây để xác nhận bỏ bản quay này');
      clearTimeout(state.recCancelTimer);
      state.recCancelTimer = setTimeout(() => {
        state.recCancelArmed = false;
        syncAllUi();
      }, 3000);
      syncAllUi();
      return;
    }
    state.recCancelArmed = false;
    stopRecording(true);
  }

  function toggleRecMicMute() {
    if (!state.micOn) {
      startMic(false).then((ok) => {
        if (ok && state.recAudioDest && state.compressorNode && !state.recMicGain && state.audioCtx) {
          state.recMicGain = state.audioCtx.createGain();
          state.recMicGain.gain.value = 1;
          state.compressorNode.connect(state.recMicGain);
          state.recMicGain.connect(state.recAudioDest);
        }
        state.recMutedMic = false;
        applyAudioGains();
        syncAllUi();
      });
      return;
    }
    state.recMutedMic = !state.recMutedMic;
    applyAudioGains();
    syncAllUi();
    showToastSafe(state.recMutedMic ? '🔇 Đã tạm tắt tiếng Micro' : '🎤 Đã mở lại tiếng Micro');
  }

  // ==========================================================================
  // 7. CHỌN VÙNG CHỮ NHẬT KIỂU FASTSTONE (RECTANGULAR REGION)
  // ==========================================================================
  let pendingRegion = null;

  function openRegionSelector() {
    if (!regionOverlayEl) return;
    closePopover();
    state.recState = 'selecting';
    pendingRegion = null;

    const box = document.getElementById('nk-region-box');
    const confirmBar = document.getElementById('nk-region-confirm');
    const lastBtn = document.getElementById('nk-region-use-last');
    if (box) box.classList.add('hidden');
    if (confirmBar) confirmBar.classList.add('hidden');
    if (lastBtn) {
      if (state.prefs.lastRegion && state.prefs.lastRegion.w >= 80 && state.prefs.lastRegion.h >= 80) {
        lastBtn.textContent = `↺ Dùng lại vùng cũ (${Math.round(state.prefs.lastRegion.w)}×${Math.round(state.prefs.lastRegion.h)})`;
        lastBtn.classList.remove('hidden');
      } else {
        lastBtn.classList.add('hidden');
      }
    }
    regionOverlayEl.classList.remove('hidden');
    syncAllUi();
  }

  function closeRegionSelector() {
    if (!regionOverlayEl) return;
    regionOverlayEl.classList.add('hidden');
    if (state.recState === 'selecting') {
      state.recState = 'idle';
      syncAllUi();
    }
  }

  function applyRegionBoxDom(r) {
    const box = document.getElementById('nk-region-box');
    const dim = document.getElementById('nk-region-dim');
    if (!box) return;
    box.style.left = `${Math.round(r.x)}px`;
    box.style.top = `${Math.round(r.y)}px`;
    box.style.width = `${Math.round(r.w)}px`;
    box.style.height = `${Math.round(r.h)}px`;
    box.classList.remove('hidden');
    if (dim) {
      const ew = Math.floor(r.w / 2) * 2;
      const eh = Math.floor(r.h / 2) * 2;
      dim.textContent = `${ew} × ${eh} px`;
    }
  }

  function bindRegionSelectorEvents() {
    if (!regionOverlayEl) return;
    const confirmBar = document.getElementById('nk-region-confirm');
    let dragging = null;

    regionOverlayEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.nk-region-banner') || e.target.closest('.nk-region-confirm')) return;
      e.preventDefault();
      e.stopPropagation();
      if (confirmBar) confirmBar.classList.add('hidden');
      dragging = { pid: e.pointerId, x0: e.clientX, y0: e.clientY };
      try { regionOverlayEl.setPointerCapture(e.pointerId); } catch (_) {}
      pendingRegion = { x: e.clientX, y: e.clientY, w: 0, h: 0 };
      applyRegionBoxDom(pendingRegion);
    });

    regionOverlayEl.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== dragging.pid) return;
      e.preventDefault();
      const x = Math.min(dragging.x0, e.clientX);
      const y = Math.min(dragging.y0, e.clientY);
      const w = Math.abs(e.clientX - dragging.x0);
      const h = Math.abs(e.clientY - dragging.y0);
      pendingRegion = { x, y, w, h };
      applyRegionBoxDom(pendingRegion);
    });

    const finishDrag = (e) => {
      if (!dragging || e.pointerId !== dragging.pid) return;
      dragging = null;
      try { regionOverlayEl.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!pendingRegion || pendingRegion.w < 80 || pendingRegion.h < 80) {
        showToastSafe('✂️ Hãy kéo khung rộng ít nhất 80×80 px');
        document.getElementById('nk-region-box')?.classList.add('hidden');
        pendingRegion = null;
        return;
      }
      if (confirmBar) confirmBar.classList.remove('hidden');
    };
    regionOverlayEl.addEventListener('pointerup', finishDrag);
    regionOverlayEl.addEventListener('pointercancel', finishDrag);

    document.getElementById('nk-region-cancel')?.addEventListener('click', closeRegionSelector);
    document.getElementById('nk-region-abort')?.addEventListener('click', closeRegionSelector);
    document.getElementById('nk-region-redo')?.addEventListener('click', () => {
      pendingRegion = null;
      document.getElementById('nk-region-box')?.classList.add('hidden');
      if (confirmBar) confirmBar.classList.add('hidden');
    });

    document.getElementById('nk-region-go')?.addEventListener('click', () => {
      if (!pendingRegion || pendingRegion.w < 80 || pendingRegion.h < 80) return;
      const chosen = {
        x: Math.round(pendingRegion.x),
        y: Math.round(pendingRegion.y),
        w: Math.round(pendingRegion.w),
        h: Math.round(pendingRegion.h)
      };
      state.prefs.lastRegion = chosen;
      savePrefs(state.prefs);
      regionOverlayEl.classList.add('hidden');
      state.recState = 'idle';
      startRecording({ mode: 'region', regionRect: chosen });
    });

    document.getElementById('nk-region-use-last')?.addEventListener('click', () => {
      if (!state.prefs.lastRegion) return;
      regionOverlayEl.classList.add('hidden');
      state.recState = 'idle';
      startRecording({ mode: 'region', regionRect: { ...state.prefs.lastRegion } });
    });
  }

  // ==========================================================================
  // 8. HỘP THOẠI XEM TRƯỚC & XUẤT FILE MP4
  // ==========================================================================
  function releaseLastBlob() {
    if (state.lastBlobUrl) {
      try { URL.revokeObjectURL(state.lastBlobUrl); } catch (_) {}
      state.lastBlobUrl = '';
    }
    state.lastBlob = null;
    state.lastSaved = false;
  }

  function openExportModal(blob, durationMs, fmt) {
    if (!exportModalEl) return;
    releaseLastBlob();

    state.lastBlob = blob;
    state.lastBlobUrl = URL.createObjectURL(blob);
    state.lastDurationMs = durationMs || 0;
    state.lastFormat = fmt || { ext: 'mp4', label: 'MP4', isNativeMp4: true };
    state.lastSaved = false;

    const vid = document.getElementById('nk-ex-preview');
    const durEl = document.getElementById('nk-ex-dur');
    const szEl = document.getElementById('nk-ex-size');
    const fmtEl = document.getElementById('nk-ex-fmt');
    const nameIn = document.getElementById('nk-ex-filename');
    const saveBtn = document.getElementById('nk-ex-save');
    const shareBtn = document.getElementById('nk-ex-share');
    const webmNote = document.getElementById('nk-ex-webm-note');

    const ext = state.lastFormat.ext || 'mp4';
    if (vid) {
      vid.src = state.lastBlobUrl;
      vid.load();
    }
    if (durEl) durEl.textContent = `⏱ ${formatDuration(state.lastDurationMs)}`;
    if (szEl) szEl.textContent = `📦 ${formatBytes(blob.size)}`;
    if (fmtEl) fmtEl.textContent = `🎞️ ${state.lastFormat.label || ext.toUpperCase()}`;
    if (nameIn) nameIn.value = makeDefaultFilename(ext);
    if (saveBtn) saveBtn.textContent = ext === 'mp4' ? '💾 Lưu file MP4' : `💾 Lưu file ${ext.toUpperCase()}`;
    if (webmNote) webmNote.classList.toggle('hidden', ext === 'mp4');

    if (shareBtn) {
      let canShareFile = false;
      try {
        if (navigator.canShare && typeof File === 'function') {
          const testFile = new File([blob.slice(0, 16)], `test.${ext}`, { type: blob.type || 'video/mp4' });
          canShareFile = navigator.canShare({ files: [testFile] });
        }
      } catch (_) {}
      shareBtn.classList.toggle('hidden', !canShareFile);
    }

    exportModalEl.classList.remove('hidden');
  }

  function closeExportModal(force = false) {
    if (!exportModalEl || exportModalEl.classList.contains('hidden')) return;
    if (!force && state.lastBlob && !state.lastSaved) {
      const ok = window.confirm('Thầy chưa lưu video bài giảng này về máy. Bạn có chắc muốn đóng và bỏ qua video vừa quay không?');
      if (!ok) return;
    }
    const vid = document.getElementById('nk-ex-preview');
    if (vid) {
      try { vid.pause(); vid.removeAttribute('src'); vid.load(); } catch (_) {}
    }
    exportModalEl.classList.add('hidden');
    releaseLastBlob();
  }

  function getExportFilename() {
    const ext = (state.lastFormat && state.lastFormat.ext) || 'mp4';
    const nameIn = document.getElementById('nk-ex-filename');
    let name = (nameIn && nameIn.value ? nameIn.value.trim() : '') || makeDefaultFilename(ext);
    name = name.replace(/[\\/:*?"<>|]+/g, '_');
    const reExt = new RegExp(`\\.${ext}$`, 'i');
    if (!reExt.test(name)) name = `${name}.${ext}`;
    return name;
  }

  async function saveExportedVideo() {
    if (!state.lastBlob) return;
    const filename = getExportFilename();
    const ext = (state.lastFormat && state.lastFormat.ext) || 'mp4';
    const mime = ext === 'mp4' ? 'video/mp4' : 'video/webm';

    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{
            description: ext === 'mp4' ? 'Video MP4 (*.mp4)' : 'Video WebM (*.webm)',
            accept: { [mime]: [`.${ext}`] }
          }]
        });
        const writable = await handle.createWritable();
        await writable.write(state.lastBlob);
        await writable.close();
        state.lastSaved = true;
        showToastSafe(`✅ Đã lưu thành công: ${filename}`);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    const a = document.createElement('a');
    a.href = state.lastBlobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 200);
    state.lastSaved = true;
    showToastSafe(`💾 Đang tải xuống: ${filename}`);
  }

  async function shareExportedVideo() {
    if (!state.lastBlob || typeof navigator.share !== 'function') return;
    const filename = getExportFilename();
    const file = new File([state.lastBlob], filename, { type: state.lastBlob.type || 'video/mp4' });
    try {
      await navigator.share({ files: [file], title: filename });
      state.lastSaved = true;
    } catch (_) {}
  }

  // ==========================================================================
  // 9. ĐỒNG BỘ BỐ CỤC BONG BÓNG CAMERA & TRẠNG THÁI GIAO DIỆN THỐNG NHẤT
  // ==========================================================================
  function updateMinibarEdgeClasses(x, y, w, h) {
    if (!bubbleEl) return;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const cx = x + w / 2;
    bubbleEl.classList.toggle('bar-align-right', (vw - cx) < 150);
    bubbleEl.classList.toggle('bar-align-left', cx < 150 && (vw - cx) >= 150);
    bubbleEl.classList.toggle('bar-inside', (vh - (y + h)) < 26);
  }

  function applyBubbleLayout() {
    if (!bubbleEl) return;
    const { w, h } = getBubbleDims();
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;

    const minX = 8;
    const minY = 54;
    const maxX = Math.max(minX, vw - w - 8);
    const maxY = Math.max(minY, vh - h - 14);

    const x = Math.round(Math.max(minX, Math.min(maxX, state.prefs.xPct * (vw - w))));
    const y = Math.round(Math.max(minY, Math.min(maxY, state.prefs.yPct * (vh - h))));

    bubbleEl.style.width = `${w}px`;
    bubbleEl.style.height = `${h}px`;
    bubbleEl.style.left = `${x}px`;
    bubbleEl.style.top = `${y}px`;

    bubbleEl.classList.remove('shape-circle', 'shape-rounded', 'shape-wide');
    bubbleEl.classList.add(`shape-${state.prefs.shape || 'circle'}`);
    updateMinibarEdgeClasses(x, y, w, h);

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
    const isRec = state.recState === 'recording';
    const isPaused = state.recState === 'paused';
    const isLiveRec = isRec || isPaused;

    // 1. ĐÚNG 1 NÚT DUY NHẤT trên thanh công cụ (#top-btn-record-studio)
    if (btnTopStudio) {
      const anyMedia = state.camOn || state.micOn || state.spkOn;
      btnTopStudio.classList.toggle('active', isLiveRec || anyMedia || state.popoverOpen);
      btnTopStudio.classList.toggle('nk-live-rec-on', isRec);
      btnTopStudio.classList.toggle('nk-live-rec-paused', isPaused);
      btnTopStudio.classList.toggle('nk-live-spk-on', !isLiveRec && state.spkOn);
      btnTopStudio.classList.toggle('nk-live-mic-on', !isLiveRec && !state.spkOn && anyMedia);

      const sp = btnTopStudio.querySelector('span');
      if (sp) {
        if (isRec) {
          sp.textContent = `● ${formatDuration(getRecElapsedMs())}`;
        } else if (isPaused) {
          sp.textContent = `⏸ ${formatDuration(getRecElapsedMs())}`;
        } else if (anyMedia) {
          const icons = `${state.camOn ? '📹' : ''}${state.spkOn ? '🔊' : state.micOn ? '🎤' : ''}`;
          sp.textContent = `🎬 Quay · ${icons}`;
        } else {
          sp.textContent = '🎬 Quay video';
        }
      }
    }

    // 2. Thanh mini ẩn dưới Webcam: HỢP NHẤT điều khiển quay khi đang quay!
    if (bubbleEl) {
      const idleGrp = document.getElementById('nk-cam-bar-idle');
      const recGrp = document.getElementById('nk-cam-bar-rec');
      if (idleGrp) idleGrp.classList.toggle('hidden', isLiveRec);
      if (recGrp) recGrp.classList.toggle('hidden', !isLiveRec);

      const mShape = bubbleEl.querySelector('[data-camact="shape"]');
      if (mShape) mShape.textContent = SHAPE_ICONS[state.prefs.shape] || '⭕';
      const mMir = bubbleEl.querySelector('[data-camact="mirror"]');
      if (mMir) mMir.classList.toggle('on', !!state.prefs.mirror);
      const mMic = bubbleEl.querySelector('[data-camact="mic"]');
      if (mMic) mMic.classList.toggle('on', state.micOn);
      bubbleEl.querySelectorAll('[data-camact="bg"]').forEach((b) => {
        b.classList.toggle('on', (state.prefs.bgMode || 'none') !== 'none');
      });

      const cTime = document.getElementById('nk-cam-rec-time');
      if (cTime) cTime.classList.toggle('is-paused', isPaused);

      const cPause = document.getElementById('nk-cam-btn-pause');
      if (cPause) {
        cPause.textContent = isPaused ? '▶' : '⏸';
        cPause.classList.toggle('is-resume', isPaused);
      }
      const cRecMic = document.getElementById('nk-cam-btn-recmic');
      if (cRecMic) {
        const micActive = state.micOn && !state.recMutedMic;
        cRecMic.textContent = micActive ? '🎤' : '🔇';
        cRecMic.classList.toggle('is-muted', !micActive);
      }
      const cCancel = document.getElementById('nk-cam-btn-reccancel');
      if (cCancel) {
        cCancel.textContent = state.recCancelArmed ? 'Bỏ?' : '🗑';
        cCancel.classList.toggle('is-armed', state.recCancelArmed);
      }
    }

    // 3. Viên thuốc nổi siêu gọn #NkRecBar: CHỈ HIỆN khi đang quay mà KHÔNG bật Webcam!
    //    Khi đã bật Webcam -> bộ điều khiển quay nằm gọn hoàn toàn dưới Webcam, màn hình sạch 100%!
    if (recBarEl) {
      const showCompactBar = isLiveRec && !state.camOn;
      recBarEl.classList.toggle('hidden', !showCompactBar);
      recBarEl.classList.toggle('is-paused', isPaused);
      const bDot = document.getElementById('nk-recbar-dot');
      if (bDot) bDot.classList.toggle('is-paused', isPaused);
      const bPause = document.getElementById('nk-recbar-pause');
      if (bPause) {
        bPause.textContent = isPaused ? '▶' : '⏸';
        bPause.classList.toggle('is-resume', isPaused);
      }
      const bMic = document.getElementById('nk-recbar-mic');
      if (bMic) {
        const micActive = state.micOn && !state.recMutedMic;
        bMic.textContent = micActive ? '🎤' : '🔇';
        bMic.classList.toggle('is-muted', !micActive);
      }
      const bCancel = document.getElementById('nk-recbar-cancel');
      if (bCancel) {
        bCancel.textContent = state.recCancelArmed ? 'Bỏ?' : '✕';
        bCancel.classList.toggle('is-armed', state.recCancelArmed);
      }
    }

    // 4. Trạng thái phần Quay video trong Popover
    if (popoverEl) {
      popoverEl.querySelectorAll('.nk-rec-mode-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.recmode === state.prefs.recMode);
        b.disabled = isLiveRec;
      });
    }
    const lastRegBox = document.getElementById('nk-rec-last-region');
    const lastRegTxt = document.getElementById('nk-rec-last-region-txt');
    if (lastRegBox) {
      const showLast = !isLiveRec && state.prefs.recMode === 'region' && state.prefs.lastRegion && state.prefs.lastRegion.w >= 80;
      lastRegBox.classList.toggle('hidden', !showLast);
      if (showLast && lastRegTxt) {
        lastRegTxt.textContent = `Vùng cũ: ${Math.round(state.prefs.lastRegion.w)}×${Math.round(state.prefs.lastRegion.h)}`;
      }
    }

    const selAudio = document.getElementById('nk-rec-audio');
    if (selAudio) {
      selAudio.value = state.prefs.recAudio || 'mic';
      selAudio.disabled = isLiveRec;
    }
    const selQual = document.getElementById('nk-rec-quality');
    if (selQual) {
      selQual.value = state.prefs.recQuality || '1080p';
      selQual.disabled = isLiveRec;
    }
    const chkCd = document.getElementById('nk-rec-countdown');
    if (chkCd) chkCd.checked = !!state.prefs.recCountdown;
    const chkAuto = document.getElementById('nk-rec-autohide');
    if (chkAuto) chkAuto.checked = !!state.prefs.recAutoHide;

    document.getElementById('nk-rec-live-box')?.classList.toggle('hidden', !isLiveRec);
    document.getElementById('nk-rec-actions-idle')?.classList.toggle('hidden', isLiveRec);
    document.getElementById('nk-rec-actions-live')?.classList.toggle('hidden', !isLiveRec);

    const cleanNote = document.getElementById('nk-rec-clean-note');
    if (cleanNote) {
      const isDirect = state.prefs.recMode === 'tab'
        || (state.prefs.recMode === 'region' && state.prefs.recAudio !== 'sys' && state.prefs.recAudio !== 'mic_sys');
      cleanNote.classList.toggle('hidden', !isDirect || !supportsDisplayMedia());
    }

    const pDot = document.getElementById('nk-rec-panel-dot');
    const pStatus = document.getElementById('nk-rec-panel-status');
    const pPauseBtn = document.getElementById('nk-btn-rec-pause');
    if (pDot) pDot.classList.toggle('is-paused', isPaused);
    if (pStatus) pStatus.textContent = isPaused ? 'Đang tạm dừng' : 'Đang quay';
    if (pPauseBtn) {
      pPauseBtn.textContent = isPaused ? '▶ Tiếp tục' : '⏸ Tạm dừng';
      pPauseBtn.classList.toggle('is-resume', isPaused);
    }

    // 5. Camera, Nền ảo, Micro & Loa controls trong Popover
    const swCam = document.getElementById('nk-sw-cam');
    if (swCam) swCam.checked = state.camOn;
    const camDet = document.getElementById('nk-cam-details');
    const camDetBtn = document.getElementById('nk-btn-cam-details');
    if (camDet) camDet.classList.toggle('hidden', !state.camDetailsOpen);
    if (camDetBtn) camDetBtn.textContent = state.camDetailsOpen ? 'Thu gọn ▴' : 'Tùy chỉnh ▾';

    const curBg = state.prefs.bgMode || 'none';
    if (popoverEl) {
      popoverEl.querySelectorAll('.nk-bg-tile').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.bgid === curBg);
      });
    }
    const customTile = document.getElementById('nk-bg-custom-tile');
    const customThumb = document.getElementById('nk-bg-custom-thumb');
    const customClear = document.getElementById('nk-btn-bg-clear');
    const hasCustom = !!state.customBgUrl;
    if (customTile) {
      customTile.classList.toggle('hidden', !hasCustom);
      customTile.classList.toggle('active', hasCustom && curBg === 'custom');
    }
    if (customThumb && hasCustom) {
      customThumb.style.backgroundImage = `url("${state.customBgUrl}")`;
    }
    if (customClear) {
      customClear.classList.toggle('hidden', !hasCustom);
    }

    const swMic = document.getElementById('nk-sw-mic');
    if (swMic) swMic.checked = state.micOn;
    const swSpk = document.getElementById('nk-sw-spk');
    if (swSpk) swSpk.checked = state.spkOn;

    document.getElementById('nk-spk-warn')?.classList.toggle('hidden', !state.spkOn);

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
  // 10. ĐÓNG / MỞ POPOVER THÔNG MINH
  // ==========================================================================
  function positionPopover(anchorEl) {
    if (!popoverEl) return;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const popW = Math.min(354, vw - 16);
    popoverEl.style.width = `${popW}px`;

    let left = vw - popW - 12;
    let top = 56;
    if (anchorEl && anchorEl.getBoundingClientRect) {
      const r = anchorEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        top = Math.min(vh - 200, Math.max(48, r.bottom + 6));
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
    positionPopover(anchorEl || btnTopStudio);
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
  // 11. GẮN SỰ KIỆN TƯƠNG TÁC
  // ==========================================================================
  function bindBubbleInteractions() {
    if (!bubbleEl) return;

    ['touchstart', 'mousedown'].forEach((ev) => {
      bubbleEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    });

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
      if (!dragInfo.moved && Math.hypot(dx, dy) >= 6) dragInfo.moved = true;
      if (!dragInfo.moved) return;

      const { w, h } = getBubbleDims();
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const nx = Math.max(8, Math.min(vw - w - 8, dragInfo.origLeft + dx));
      const ny = Math.max(54, Math.min(vh - h - 14, dragInfo.origTop + dy));
      bubbleEl.style.left = `${Math.round(nx)}px`;
      bubbleEl.style.top = `${Math.round(ny)}px`;
      updateMinibarEdgeClasses(nx, ny, w, h);
      state.prefs.xPct = vw > w ? nx / (vw - w) : 0.85;
      state.prefs.yPct = vh > h ? ny / (vh - h) : 0.80;
    });

    const endDrag = (e) => {
      if (!dragInfo || e.pointerId !== dragInfo.pid) return;
      const wasTap = !dragInfo.moved && (Date.now() - dragInfo.t0 < 350);
      dragInfo = null;
      bubbleEl.classList.remove('dragging');
      try { bubbleEl.releasePointerCapture(e.pointerId); } catch (_) {}
      if (wasTap) setBubbleControlsVisible(!state.controlsVisible, 4200);
      else savePrefs(state.prefs);
    };
    bubbleEl.addEventListener('pointerup', endDrag);
    bubbleEl.addEventListener('pointercancel', endDrag);

    const resizeHandle = document.getElementById('nk-cam-resize');
    if (resizeHandle) {
      let rInfo = null;
      resizeHandle.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        rInfo = { pid: e.pointerId, startX: e.clientX, startY: e.clientY, origSize: Number(state.prefs.size) || 200 };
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

    document.getElementById('nk-cam-minibar')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = e.target.closest('[data-camact]');
      if (!btn) return;
      const act = btn.dataset.camact;
      if (act === 'rec_start') {
        startRecording();
      } else if (act === 'rec_pause') {
        togglePauseRecording();
      } else if (act === 'rec_stop') {
        stopRecording(false);
      } else if (act === 'rec_mic') {
        toggleRecMicMute();
      } else if (act === 'rec_cancel') {
        requestCancelRecording();
      } else if (act === 'bg') {
        cycleBackgroundQuick();
      } else if (act === 'mirror') {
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
      } else if (act === 'settings') {
        togglePopover(bubbleEl);
      } else if (act === 'close') {
        stopCamera();
      }
      if (act !== 'rec_start' && act !== 'rec_stop') {
        setBubbleControlsVisible(true, 4200);
      }
    });
  }

  function bindRecBarInteractions() {
    if (!recBarEl) return;

    ['touchstart', 'mousedown'].forEach((ev) => {
      recBarEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    });

    let drag = null;
    recBarEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      e.stopPropagation();
      e.preventDefault();
      const r = recBarEl.getBoundingClientRect();
      drag = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, left0: r.left, top0: r.top };
      try { recBarEl.setPointerCapture(e.pointerId); } catch (_) {}
      recBarEl.classList.add('dragging');
    });
    recBarEl.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const bw = recBarEl.offsetWidth || 200;
      const bh = recBarEl.offsetHeight || 36;
      const nx = Math.max(6, Math.min(vw - bw - 6, drag.left0 + (e.clientX - drag.x0)));
      const ny = Math.max(50, Math.min(vh - bh - 6, drag.top0 + (e.clientY - drag.y0)));
      recBarEl.style.left = `${Math.round(nx)}px`;
      recBarEl.style.top = `${Math.round(ny)}px`;
      recBarEl.style.bottom = 'auto';
    });
    const endBarDrag = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      drag = null;
      recBarEl.classList.remove('dragging');
      try { recBarEl.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    recBarEl.addEventListener('pointerup', endBarDrag);
    recBarEl.addEventListener('pointercancel', endBarDrag);

    document.getElementById('nk-recbar-pause')?.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePauseRecording();
    });
    document.getElementById('nk-recbar-stop')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stopRecording(false);
    });
    document.getElementById('nk-recbar-mic')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleRecMicMute();
    });
    document.getElementById('nk-recbar-cam')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleCamera();
    });
    document.getElementById('nk-recbar-cancel')?.addEventListener('click', (e) => {
      e.stopPropagation();
      requestCancelRecording();
    });
  }

  function bindPopoverAndModalEvents() {
    if (!popoverEl) return;

    popoverEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.getElementById('nk-mp-close')?.addEventListener('click', closePopover);

    document.addEventListener('pointerdown', (e) => {
      if (!state.popoverOpen) return;
      if (popoverEl.contains(e.target)) return;
      if (btnTopStudio && btnTopStudio.contains(e.target)) return;
      if (bubbleEl && bubbleEl.contains(e.target)) return;
      if (recBarEl && recBarEl.contains(e.target)) return;
      closePopover();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (state.recState === 'selecting') closeRegionSelector();
        else if (state.popoverOpen) closePopover();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = (e.key || '').toLowerCase();
        if (k === 'r') {
          e.preventDefault();
          if (state.recState === 'recording' || state.recState === 'paused') {
            togglePauseRecording();
          } else if (state.recState === 'idle') {
            togglePopover(btnTopStudio);
          }
        } else if (k === 's') {
          if (state.recState === 'recording' || state.recState === 'paused') {
            e.preventDefault();
            stopRecording(false);
          }
        }
      }
    });

    // Quay video controls
    popoverEl.querySelectorAll('.nk-rec-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.recState === 'recording' || state.recState === 'paused') return;
        state.prefs.recMode = btn.dataset.recmode || 'screen';
        savePrefs(state.prefs);
        syncAllUi();
      });
    });

    document.getElementById('nk-rec-audio')?.addEventListener('change', (e) => {
      state.prefs.recAudio = e.target.value || 'mic';
      savePrefs(state.prefs);
      const fmt = pickBestRecorderMime(state.prefs.recAudio !== 'none');
      const badge = document.getElementById('nk-rec-fmt-badge');
      if (badge) {
        badge.textContent = fmt.label;
        badge.classList.toggle('is-mp4', fmt.isNativeMp4);
        badge.classList.toggle('is-webm', !fmt.isNativeMp4);
      }
    });

    document.getElementById('nk-rec-quality')?.addEventListener('change', (e) => {
      state.prefs.recQuality = e.target.value || '1080p';
      savePrefs(state.prefs);
    });
    document.getElementById('nk-rec-countdown')?.addEventListener('change', (e) => {
      state.prefs.recCountdown = !!e.target.checked;
      savePrefs(state.prefs);
    });
    document.getElementById('nk-rec-autohide')?.addEventListener('change', (e) => {
      state.prefs.recAutoHide = !!e.target.checked;
      savePrefs(state.prefs);
    });

    document.getElementById('nk-btn-rec-start')?.addEventListener('click', () => startRecording());
    document.getElementById('nk-btn-rec-repeat')?.addEventListener('click', () => {
      if (state.prefs.lastRegion) {
        startRecording({ mode: 'region', regionRect: { ...state.prefs.lastRegion } });
      }
    });
    document.getElementById('nk-btn-rec-pause')?.addEventListener('click', togglePauseRecording);
    document.getElementById('nk-btn-rec-stop')?.addEventListener('click', () => stopRecording(false));
    document.getElementById('nk-btn-rec-cancel')?.addEventListener('click', requestCancelRecording);

    // Camera & Virtual Background controls
    document.getElementById('nk-btn-cam-details')?.addEventListener('click', () => {
      state.camDetailsOpen = !state.camDetailsOpen;
      syncAllUi();
    });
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

    // Nền ảo Webcam
    document.getElementById('nk-bg-grid')?.addEventListener('click', (e) => {
      const tile = e.target.closest('.nk-bg-tile');
      if (!tile) return;
      setBackgroundMode(tile.dataset.bgid || 'none');
    });
    document.getElementById('nk-btn-bg-upload')?.addEventListener('click', () => {
      const inp = document.getElementById('nk-bg-file');
      if (inp) {
        inp.value = '';
        inp.click();
      }
    });
    document.getElementById('nk-bg-file')?.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) handleCustomBgFile(f);
    });
    document.getElementById('nk-bg-custom-tile')?.addEventListener('click', () => {
      setBackgroundMode('custom');
    });
    document.getElementById('nk-btn-bg-clear')?.addEventListener('click', () => {
      state.customBgUrl = '';
      delete state.bgImgCache.custom;
      saveCustomBgDataUrl('');
      if (state.prefs.bgMode === 'custom') {
        state.prefs.bgMode = 'none';
        savePrefs(state.prefs);
        stopBgLoop();
      }
      syncAllUi();
      showToastSafe('🗑️ Đã xóa ảnh nền riêng');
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

    // Export MP4 modal controls
    document.getElementById('nk-ex-close')?.addEventListener('click', () => closeExportModal(false));
    document.getElementById('nk-ex-save')?.addEventListener('click', saveExportedVideo);
    document.getElementById('nk-ex-share')?.addEventListener('click', shareExportedVideo);
    document.getElementById('nk-ex-new')?.addEventListener('click', () => {
      closeExportModal(false);
      if (exportModalEl && exportModalEl.classList.contains('hidden')) {
        openPopover(btnTopStudio);
      }
    });
    exportModalEl?.addEventListener('pointerdown', (e) => {
      if (e.target === exportModalEl) closeExportModal(false);
    });
  }

  function init() {
    btnTopStudio = document.getElementById('top-btn-record-studio')
      || document.getElementById('top-btn-audio-live')
      || document.getElementById('top-btn-camera-live');

    injectDom();
    bindBubbleInteractions();
    bindRecBarInteractions();
    bindRegionSelectorEvents();
    bindPopoverAndModalEvents();
    syncAllUi();

    if (btnTopStudio) {
      btnTopStudio.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePopover(btnTopStudio);
      });
    }

    if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
      navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
    }

    window.addEventListener('resize', () => {
      if (state.camOn) applyBubbleLayout();
      if (state.popoverOpen) positionPopover(btnTopStudio);
    });

    // Theo dõi tọa độ con trỏ/bút cực nhẹ để vẽ chấm chỉ bài laser mềm khi quay trực tiếp Trang NKPDF
    window.addEventListener('pointermove', (e) => {
      if (state.recState !== 'recording' || !state.recUsingDirectCanvas) return;
      state.recPointer.x = e.clientX;
      state.recPointer.y = e.clientY;
      state.recPointer.ts = Date.now();
    }, { passive: true });
    window.addEventListener('pointerdown', (e) => {
      if (state.recState !== 'recording' || !state.recUsingDirectCanvas) return;
      state.recPointer.x = e.clientX;
      state.recPointer.y = e.clientY;
      state.recPointer.down = true;
      state.recPointer.ts = Date.now();
    }, { passive: true });
    window.addEventListener('pointerup', () => {
      state.recPointer.down = false;
    }, { passive: true });
    window.addEventListener('pointerleave', () => {
      state.recPointer.down = false;
      state.recPointer.ts = 0;
    }, { passive: true });

    window.addEventListener('pagehide', () => {
      cleanupRecorderPipeline();
      stopCameraTracks();
      stopMicTracks();
      releaseLastBlob();
      if (state.bgSegmenter) {
        try { state.bgSegmenter.close(); } catch (_) {}
        state.bgSegmenter = null;
      }
    });

    window.NKCameraAudio = {
      // Quay video FastStone style
      startRecording,
      pauseRecording,
      resumeRecording,
      togglePauseRecording,
      stopRecording,
      openRegionSelector,
      pickBestRecorderMime,
      // Camera · Nền ảo · Mic · Loa
      toggleCamera,
      startCamera,
      stopCamera,
      setBackgroundMode,
      cycleBackgroundQuick,
      BG_PRESETS,
      toggleMic,
      toggleSpeaker,
      testSpeakerTone,
      openPanel: () => openPopover(btnTopStudio),
      closePanel: closePopover,
      stopAll: stopAllMedia,
      getState: () => ({
        camOn: state.camOn,
        micOn: state.micOn,
        spkOn: state.spkOn,
        bgMode: state.prefs.bgMode,
        recMode: state.prefs.recMode,
        recUsingDirectCanvas: state.recUsingDirectCanvas,
        recState: state.recState,
        recElapsedMs: getRecElapsedMs(),
        recFormat: state.recFormat
      })
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
