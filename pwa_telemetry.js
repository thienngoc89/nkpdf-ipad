/* NKPDF 2.9 iPad/Web PWA — Anonymous Lightweight Usage Telemetry
 * - Sends at most 1 simple POST (text/plain, zero CORS preflight) per 30-minute window.
 * - 100% anonymous (random local clientId, no personal data or filenames).
 * - Completely silent when offline; never blocks UI or PDF rendering.
 */
(function () {
  'use strict';

  var ENDPOINT = 'https://lop-vat-ly-thay-ngoc.vercel.app/api/nkpdf/pwa-ping';
  var CID_KEY = 'nkpdf_pwa_cid_v1';
  var LAST_PING_KEY = 'nkpdf_pwa_last_ping_v1';
  var COOLDOWN_MS = 30 * 60 * 1000; // 30 phút

  function getOrCreateClientId() {
    try {
      var cid = localStorage.getItem(CID_KEY);
      if (cid && cid.length >= 10) return cid;
      var rand = '';
      if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        var bytes = new Uint8Array(10);
        window.crypto.getRandomValues(bytes);
        for (var i = 0; i < bytes.length; i++) {
          rand += bytes[i].toString(16).padStart(2, '0');
        }
      } else {
        rand = Math.random().toString(36).slice(2) + Date.now().toString(36);
      }
      cid = 'nk_' + rand.slice(0, 20);
      localStorage.setItem(CID_KEY, cid);
      return cid;
    } catch (_) {
      return 'nk_ephemeral';
    }
  }

  function detectDevice() {
    try {
      var ua = navigator.userAgent || '';
      var plat = navigator.platform || '';
      var touch = navigator.maxTouchPoints || 0;
      if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && touch > 1) || (plat === 'MacIntel' && touch > 1)) {
        return 'ipad';
      }
      if (/iPhone|iPod/i.test(ua)) return 'iphone';
      if (/Android/i.test(ua)) return 'android';
      if (/Windows/i.test(ua)) return 'windows';
      if (/Macintosh|Mac OS X/i.test(ua)) return 'mac';
      return 'other';
    } catch (_) {
      return 'other';
    }
  }

  function detectMode() {
    try {
      var standalone =
        window.navigator.standalone === true ||
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
      return standalone ? 'pwa' : 'browser';
    } catch (_) {
      return 'browser';
    }
  }

  function detectAppVersion() {
    try {
      var scripts = document.getElementsByTagName('script');
      for (var i = scripts.length - 1; i >= 0; i--) {
        var src = scripts[i].getAttribute('src') || '';
        var m = src.match(/[?&]v=([0-9A-Za-z._-]+)/);
        if (m) return m[1].slice(0, 32);
      }
    } catch (_) {}
    return '';
  }

  function sendPayload(payload) {
    try {
      if (navigator.onLine === false) return;
      var body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon(ENDPOINT, blob)) return;
      }
      if (typeof fetch === 'function') {
        fetch(ENDPOINT, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: body,
          keepalive: true,
        }).catch(function () {});
      }
    } catch (_) {}
  }

  var cid = getOrCreateClientId();
  var device = detectDevice();
  var mode = detectMode();
  var appVersion = detectAppVersion();
  var usedFeatures = {};
  var flushedFeatures = false;
  var sessionStart = Date.now();

  function markFeature(name) {
    if (!name) return;
    usedFeatures[name] = true;
  }

  // Expose lightweight hook if other modules want to mark a feature
  window.NKTelemetry = { mark: markFeature };

  // Passive click observer to infer top-level feature usage without touching app logic
  document.addEventListener(
    'click',
    function (ev) {
      try {
        var el = ev.target && ev.target.closest ? ev.target.closest('button, a, [data-panel], [id]') : null;
        if (!el) return;
        var id = (el.id || '').toLowerCase();
        var cls = (typeof el.className === 'string' ? el.className : '').toLowerCase();
        var txt = (el.textContent || '').toLowerCase();
        if (id.indexOf('bangxanh') !== -1 || id.indexOf('whiteboard') !== -1 || id.indexOf('bx-') === 0 || txt.indexOf('bảng xanh') !== -1) {
          markFeature('whiteboard');
        } else if (id.indexOf('open-pdf') !== -1 || id.indexOf('file') !== -1 || txt.indexOf('mở pdf') !== -1) {
          markFeature('open_pdf');
        } else if (id.indexOf('rec') !== -1 || txt.indexOf('quay') !== -1) {
          markFeature('record');
        } else if (id.indexOf('cam') !== -1 || cls.indexOf('cam') !== -1 || txt.indexOf('webcam') !== -1 || txt.indexOf('camera') !== -1) {
          markFeature('camera');
        } else if (id.indexOf('vl12') !== -1 || txt.indexOf('lý 12') !== -1 || txt.indexOf('lí 12') !== -1) {
          markFeature('sim_vl12');
        } else if (id.indexOf('vl11') !== -1 || txt.indexOf('lý 11') !== -1 || txt.indexOf('lí 11') !== -1) {
          markFeature('sim_vl11');
        } else if (id.indexOf('vl10') !== -1 || id.indexOf('kin') !== -1 || id.indexOf('dyn') !== -1 || txt.indexOf('lý 10') !== -1 || txt.indexOf('lí 10') !== -1) {
          markFeature('sim_vl10');
        } else if (id.indexOf('cloud') !== -1 || id.indexOf('drive') !== -1) {
          markFeature('cloud_drive');
        } else if (id.indexOf('exam') !== -1 || id.indexOf('de-thi') !== -1 || txt.indexOf('kho đề') !== -1) {
          markFeature('exam_bank');
        } else if (id.indexOf('tv') !== -1) {
          markFeature('tv_mode');
        }
      } catch (_) {}
    },
    { passive: true, capture: true }
  );

  // 1. Send initial visit ping after 2.5s idle delay (subject to 30-minute cooldown)
  setTimeout(function () {
    try {
      var last = Number(localStorage.getItem(LAST_PING_KEY) || 0);
      var now = Date.now();
      if (now - last < COOLDOWN_MS) return;
      localStorage.setItem(LAST_PING_KEY, String(now));
      var initialFeatures = [];
      if (window.location.pathname.indexOf('tv.html') !== -1) {
        initialFeatures.push('tv_mode');
      }
      sendPayload({
        clientId: cid,
        device: device,
        mode: mode,
        appVersion: appVersion,
        kind: 'visit',
        features: initialFeatures,
      });
    } catch (_) {}
  }, 2500);

  // 2. Flush feature usage at most once when leaving page (if session > 15s and features used)
  function flushFeaturesOnce() {
    if (flushedFeatures) return;
    var keys = Object.keys(usedFeatures);
    if (!keys.length || Date.now() - sessionStart < 15000) return;
    flushedFeatures = true;
    sendPayload({
      clientId: cid,
      device: device,
      mode: mode,
      appVersion: appVersion,
      kind: 'features',
      features: keys.slice(0, 10),
    });
  }
  window.addEventListener('pagehide', flushFeaturesOnce, { passive: true });
})();
