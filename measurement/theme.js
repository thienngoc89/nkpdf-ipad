/**
 * NKPdf Measurement Lab — Adaptive Surface Theme Engine (Q4)
 * Pure JS UMD (Browser window.NKMeasurementTheme + Node module.exports).
 * Supports:
 *  - Auto Dark (Green Board #0B6251 / Black Board #000000 / Night PDF)
 *  - Auto Light (White PDF #FFFFFF / Cream PDF / PDF Export)
 *  - High-Contrast TV Mode ('tv3': #121212 card, White + Yellow + Orange)
 * Per-object color settings NEVER mutate the global app theme.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementTheme = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function parseHexLuminance(hex) {
    if (typeof hex !== 'string') return null;
    const m = hex.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return null;
    let h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function detectIsDarkSurface(obj, opts) {
    if (opts && opts.exportLight === true) return false;
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    if (opts && typeof opts.surfaceBg === 'string') {
      const lum = parseHexLuminance(opts.surfaceBg);
      if (lum !== null) return lum < 0.45;
    }
    if (typeof globalThis !== 'undefined') {
      if (globalThis._nkExportSurfaceBg) {
        const lum = parseHexLuminance(globalThis._nkExportSurfaceBg);
        if (lum !== null) return lum < 0.45;
      }
      if (typeof globalThis.nkGetActiveSurfaceBg === 'function') {
        const bg = globalThis.nkGetActiveSurfaceBg();
        const lum = parseHexLuminance(bg);
        if (lum !== null) return lum < 0.45;
      }
    }
    // Fallback inference from stroke color if running headless in Node/TV
    if (obj && typeof obj.color === 'string') {
      const lum = parseHexLuminance(obj.color);
      if (lum !== null) return lum > 0.5; // Light ink implies dark board
    }
    return true;
  }

  const THEMES = {
    darkBoard: {
      id: 'darkBoard',
      isDark: true,
      cardBg: null,
      primary: '#FFFFFF',          // Nét chính: trắng
      accent: '#FFD54F',           // Giá trị cần nhấn mạnh: vàng
      needle: '#FF7A2F',           // Kim chỉ thị / vectơ nổi bật: cam sáng
      forceDown: '#FF6B6B',        // Trọng lực P
      forceUp: '#4ADE80',          // Lực đàn hồi Fđh
      guide: '#38BDF8',            // Đường dóng phụ: xanh sáng
      secondary: '#E2E8F0',        // Đường phụ: trắng mờ / xám sáng
      muted: 'rgba(255,255,255,0.68)',
      bodyFill: 'rgba(15, 23, 42, 0.72)',
      bodyStroke: '#E2E8F0',
      faceFill: 'rgba(11, 24, 38, 0.88)',
      rulerFill: 'rgba(30, 58, 95, 0.76)',
      objectFill: 'rgba(250, 204, 21, 0.28)',
      objectStroke: '#FFD54F',
      danger: '#F87171',
      ok: '#4ADE80',
      halo: 'rgba(8, 36, 30, 0.92)',
      hudBg: 'rgba(15, 23, 42, 0.92)',
      hudBorder: 'rgba(148, 163, 184, 0.45)',
      hudText: '#F8FAFC'
    },
    lightPdf: {
      id: 'lightPdf',
      isDark: false,
      cardBg: null,
      primary: '#0F172A',          // Nét chính: đen đậm
      accent: '#1D4ED8',           // Đại lượng nhấn mạnh: xanh đậm
      needle: '#DC2626',           // Kim chỉ thị: đỏ đậm
      forceDown: '#B91C1C',        // Trọng lực P
      forceUp: '#15803D',          // Lực đàn hồi Fđh
      guide: '#0369A1',            // Đường dóng: xanh lam đậm
      secondary: '#334155',        // Đường phụ: xám đậm
      muted: '#475569',
      bodyFill: 'rgba(248, 250, 252, 0.96)',
      bodyStroke: '#0F172A',
      faceFill: '#FFFFFF',
      rulerFill: 'rgba(241, 245, 249, 0.95)',
      objectFill: 'rgba(37, 99, 235, 0.16)',
      objectStroke: '#1D4ED8',
      danger: '#B91C1C',
      ok: '#15803D',
      halo: 'rgba(255, 255, 255, 0.96)',
      hudBg: 'rgba(248, 250, 252, 0.97)',
      hudBorder: '#94A3B8',
      hudText: '#0F172A'
    },
    tv3: {
      id: 'tv3',
      isDark: true,
      cardBg: '#121212',           // Chế độ trình chiếu TV tương phản cao
      primary: '#FFFFFF',          // Trắng
      accent: '#FFD54F',           // Vàng
      needle: '#FF9800',           // Cam
      forceDown: '#FF9800',
      forceUp: '#FFD54F',
      guide: '#FFD54F',
      secondary: '#D0D0D0',
      muted: '#A0A0A0',
      bodyFill: '#1E1E1E',
      bodyStroke: '#FFFFFF',
      faceFill: '#181818',
      rulerFill: '#1E1E1E',
      objectFill: 'rgba(255, 213, 79, 0.24)',
      objectStroke: '#FFD54F',
      danger: '#FF9800',
      ok: '#FFD54F',
      halo: 'rgba(18, 18, 18, 0.96)',
      hudBg: 'rgba(24, 24, 24, 0.96)',
      hudBorder: 'rgba(255, 255, 255, 0.35)',
      hudText: '#FFFFFF'
    }
  };

  function resolveTheme(obj, opts) {
    const scheme = (obj && obj.colorScheme) || 'auto';
    if (opts && opts.exportLight === true) return THEMES.lightPdf;
    if (scheme === 'tv3' || scheme === 'tv_high_contrast' || (obj && obj.darkCard)) return THEMES.tv3;
    if (scheme === 'light') return THEMES.lightPdf;
    if (scheme === 'dark') return THEMES.darkBoard;
    const isDark = detectIsDarkSurface(obj, opts);
    return isDark ? THEMES.darkBoard : THEMES.lightPdf;
  }

  return {
    THEMES,
    parseHexLuminance,
    detectIsDarkSurface,
    resolveTheme
  };
});
