/**
 * NKPdf Measurement & Physics Shared Catalog Registry (Q1 — Generalized Multi-Subject/Chapter/Lesson)
 * Pure JS UMD (Browser window.NKMeasurementRegistry + Node module.exports).
 * Supports Vật lí 10 (Ch.I–VII), Vật lí 11 (Ch.I–IV), Vật lí 12 (Ch.I–IV), and Toán — zero Chương I hardcoding.
 * Preserves exact order & IDs of the 11 existing VL10 tools in default "Tất cả chương" view.
 */
(function (root, factory) {
  const api = factory(
    (root && root.NKMeasurementCore) || (typeof require === 'function' ? require('./core.js') : null)
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NKMeasurementRegistry = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  const strip = (s) => (Core && Core.stripDiacritics ? Core.stripDiacritics(s) : String(s || '').toLowerCase());

  // Generalized curriculum chapter & lesson hierarchy across subjects (SGK KNTT)
  const CHAPTERS_BY_SUBJECT = {
    ly10: [
      {
        id: 'vl10_ch1',
        label: 'Chương I: Mở đầu',
        lessons: [
          { id: 'VL10-B01', label: 'Bài 1: Làm quen với Vật lí' },
          { id: 'VL10-B02', label: 'Bài 2: Quy tắc an toàn phòng thực hành' },
          { id: 'VL10-B03', label: 'Bài 3: Thực hành tính sai số & ghi kết quả đo' }
        ]
      },
      {
        id: 'vl10_ch2',
        label: 'Chương II: Động học',
        lessons: [
          { id: 'VL10-B06', label: 'Bài 6: Thực hành đo tốc độ' },
          { id: 'VL10-B10', label: 'Bài 10: Sự rơi tự do' },
          { id: 'VL10-B12', label: 'Bài 12: Chuyển động ném' }
        ]
      },
      {
        id: 'vl10_ch3',
        label: 'Chương III: Động lực học',
        lessons: [
          { id: 'VL10-B13', label: 'Bài 13: Tổng hợp & phân tích lực' },
          { id: 'VL10-B14', label: 'Bài 14–16: Ba định luật Newton' },
          { id: 'VL10-B20', label: 'Bài 20: Bài toán động lực học (ĐL II)' },
          { id: 'VL10-B22', label: 'Bài 22: Thực hành tổng hợp lực' }
        ]
      },
      { id: 'vl10_ch4', label: 'Chương IV: Năng lượng, công, công suất', lessons: [] },
      { id: 'vl10_ch5', label: 'Chương V: Động lượng', lessons: [] },
      { id: 'vl10_ch6', label: 'Chương VI: Chuyển động tròn', lessons: [] },
      {
        id: 'vl10_ch7',
        label: 'Chương VII: Biến dạng vật rắn & Áp suất',
        lessons: [
          { id: 'VL10-B33', label: 'Bài 33: Biến dạng của vật rắn (Hooke)' },
          { id: 'VL10-B34', label: 'Bài 34: Khối lượng riêng & Áp suất' }
        ]
      }
    ],
    ly11: [
      { id: 'vl11_ch1', label: 'Chương I: Dao động', lessons: [] },
      { id: 'vl11_ch2', label: 'Chương II: Sóng', lessons: [] },
      { id: 'vl11_ch3', label: 'Chương III: Điện trường', lessons: [] },
      { id: 'vl11_ch4', label: 'Chương IV: Dòng điện & Mạch điện', lessons: [] }
    ],
    ly12: [
      { id: 'vl12_ch1', label: 'Chương I: Vật lí nhiệt', lessons: [] },
      { id: 'vl12_ch2', label: 'Chương II: Khí lí tưởng', lessons: [] },
      { id: 'vl12_ch3', label: 'Chương III: Từ trường', lessons: [] },
      { id: 'vl12_ch4', label: 'Chương IV: Vật lí hạt nhân', lessons: [] }
    ],
    toan: [
      { id: 'toan_hhp', label: 'Hình học phẳng & Dựng hình', lessons: [] },
      { id: 'toan_lg', label: 'Đường tròn & Lượng giác', lessons: [] },
      { id: 'toan_hhkg', label: 'Hình học không gian', lessons: [] }
    ]
  };

  // Non-invasive chapter/lesson tagging for existing tools (preserves IDs & ordering 100%)
  const LEGACY_TOOL_META = {
    // Vật lí 10 (11 existing tools)
    dyn_s01: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], keywords: ['dong luc hoc', 'dinh luat 2', 'mp ngang', 'ma sat'] },
    dyn_s02: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], keywords: ['mp nghieng', 'mat phang nghieng', 'dinh luat 2'] },
    dyn_s03: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], keywords: ['nhieu mat phang', 'doc ngang'] },
    dyn_s04: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], keywords: ['do thi f-t', 'luc giai doan', 'xung luong'] },
    dyn_s05: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], keywords: ['he vat noi day', 'luc cang day'] },
    newton_lab: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B14'], keywords: ['3 dinh luat newton', 'galile', 'quan tinh'] },
    dong_quy: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B13'], keywords: ['2 luc dong quy', 'tong hop luc'] },
    mp_nghieng: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], keywords: ['xe mat phang nghieng'] },
    mp_ngang: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], keywords: ['xe mat phang ngang'] },
    ptl_smart: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B13'], keywords: ['phan tich luc', 'can bang tinh', 'treo day', 'thanh ngang'] },
    dyn_projectile: { chapterIds: ['vl10_ch2'], lessonIds: ['VL10-B12', 'VL10-B10'], keywords: ['chuyen dong nem', 'nem ngang', 'nem xien', 'nem len', 'nem xuong', 'roi tu do'] },

    // Vật lí 11 (14 existing tools)
    dtlg_ddh: { chapterIds: ['vl11_ch1'], keywords: ['duong tron luong giac', 'dao dong dieu hoa'] },
    truc_tg_ddh: { chapterIds: ['vl11_ch1'], keywords: ['truc thoi gian', 'dao dong'] },
    cung_quet_11: { chapterIds: ['vl11_ch1'], keywords: ['cung quet', 'pha dao dong'] },
    cllx: { chapterIds: ['vl11_ch1'], keywords: ['con lac lo xo ngang'] },
    cllx_dung: { chapterIds: ['vl11_ch1'], keywords: ['con lac lo xo dung'] },
    cld: { chapterIds: ['vl11_ch1'], keywords: ['con lac don'] },
    giao_thoa: { chapterIds: ['vl11_ch2'], keywords: ['giao thoa song'] },
    gt_as_1mau: { chapterIds: ['vl11_ch2'], keywords: ['giao thoa anh sang', 'don sac'] },
    gt_as_2mau: { chapterIds: ['vl11_ch2'], keywords: ['giao thoa 2 anh sang'] },
    gt_as_3mau: { chapterIds: ['vl11_ch2'], keywords: ['giao thoa 3 anh sang'] },
    gt_as_trang: { chapterIds: ['vl11_ch2'], keywords: ['giao thoa anh sang trang'] },
    sd_2co: { chapterIds: ['vl11_ch2'], keywords: ['song dung 2 dau co dinh'] },
    sd_1co_1tu: { chapterIds: ['vl11_ch2'], keywords: ['song dung 1 co dinh 1 tu do'] },
    song_sin: { chapterIds: ['vl11_ch2'], keywords: ['song hinh sin'] },

    // Vật lí 12 (4 existing tools)
    vl12_chuyen_the: { chapterIds: ['vl12_ch1'], keywords: ['do thi chuyen the', 'nong chay', 'soi'] },
    vl12_nhiet_dung_rieng: { chapterIds: ['vl12_ch1'], keywords: ['nhiet luong ke', 'nhiet dung rieng'] },
    dang_nhiet_keo: { chapterIds: ['vl12_ch2'], keywords: ['dang nhiet', 'boyle'] },
    dang_nhiet_2: { chapterIds: ['vl12_ch2'], keywords: ['2 duong dang nhiet'] },

    // Toán (16 existing tools)
    diem_truot: { chapterIds: ['toan_hhp'] }, trung_diem: { chapterIds: ['toan_hhp'] },
    trung_truc: { chapterIds: ['toan_hhp'] }, song_song: { chapterIds: ['toan_hhp'] },
    vuong_goc: { chapterIds: ['toan_hhp'] }, goc_vuong: { chapterIds: ['toan_hhp'] },
    goc_nhon: { chapterIds: ['toan_hhp'] }, chan_vg: { chapterIds: ['toan_hhp'] },
    giao_diem: { chapterIds: ['toan_hhp'] }, noi_tiep: { chapterIds: ['toan_hhp'] },
    ngoai_tiep: { chapterIds: ['toan_hhp'] }, tiep_tuyen: { chapterIds: ['toan_lg', 'toan_hhp'] },
    dtlg: { chapterIds: ['toan_lg'] }, nua_dt: { chapterIds: ['toan_lg'] },
    cung_quet: { chapterIds: ['toan_lg'] }, hinh_chop: { chapterIds: ['toan_hhkg'] }
  };

  // Phase C1A Measurement Catalog Entries (grouped cleanly — future C02, C04, C06 plug into these same groups!)
  const entries = [
    {
      id: 'meas_grp_length',
      code: 'C01',
      shapeId: 'vl10_meas_c01',
      modelKey: 'c01_ruler',
      title: 'Thước đo chiều dài',
      shortLabel: '📏 Đo chiều dài (Thước)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl10_ch2'],
      lessonIds: ['VL10-B03', 'VL10-B06'],
      groupId: 'grp_length',
      groupLabel: '1. Dụng cụ đo chiều dài',
      keywords: ['c01', 'thuoc do', 'chieu dai', 'ghd', 'dcnn', 'do chia nho nhat', 'gioi han do', 'mat dau', 'khac 0', 'sai so', 'mm', 'cm'],
      icon: '📏',
      order: 101,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 3, Bảng 3.1, tr. 19'
    },
    {
      id: 'meas_grp_electric',
      code: 'C03',
      shapeId: 'vl10_meas_c03',
      modelKey: 'c03_analog_meter',
      title: 'Ampe kế · Vôn kế · Điện kế kim',
      shortLabel: '📟 Đo điện (Ampe · Vôn · G)',
      subject: 'ly10',
      grades: [10, 11, 12],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl11_ch4'],
      lessonIds: ['VL10-B02', 'VL10-B03'],
      groupId: 'grp_electric',
      groupLabel: '2. Dụng cụ đo điện',
      keywords: ['c03', 'ampe ke', 'miliampe', 'von ke', 'milivon', 'dien ke', 'kim chi thi', 'thang do', 'ghd', 'dcnn', '0 giua', 'do dien'],
      icon: '📟',
      order: 102,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 2, Hình 2.5, tr. 14'
    },
    {
      id: 'meas_grp_force',
      code: 'C07',
      shapeId: 'vl10_meas_c07',
      modelKey: 'c07_dynamometer',
      title: 'Lực kế lò xo',
      shortLabel: '🧲 Đo lực (Lực kế lò xo)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl10_ch3', 'vl10_ch7'],
      lessonIds: ['VL10-B03', 'VL10-B22', 'VL10-B33'],
      groupId: 'grp_force_mass',
      groupLabel: '4. Dụng cụ đo khối lượng và lực',
      keywords: ['c07', 'luc ke', 'lo xo', 'hooke', 'do luc', 'newton', 'ghd', 'dcnn', 'vecto luc', 'can bang tinh'],
      icon: '🧲',
      order: 103,
      schemaVersion: 1,
      isSgkCore: false,
      sgkRef: 'Mở rộng Ch.I & tái sử dụng SGK VL10 KNTT Bài 22 (tr. 110), Bài 33 (tr. 162)'
    }
  ];

  function registerEntry(entry) {
    if (!entry || !entry.id) return;
    const idx = entries.findIndex((e) => e.id === entry.id);
    if (idx >= 0) entries[idx] = entry;
    else entries.push(entry);
  }

  function getEntriesForSubject(subjectKey) {
    const out = [];
    for (const e of entries) {
      if (subjectKey === 'all' || e.subject === subjectKey ||
          (subjectKey === 'ly11' && Array.isArray(e.grades) && e.grades.includes(11)) ||
          (subjectKey === 'ly12' && Array.isArray(e.grades) && e.grades.includes(12))) {
        out.push(e);
      }
    }
    return out.sort((a, b) => (a.order || 999) - (b.order || 999));
  }

  function getChapters(subjectKey) {
    return CHAPTERS_BY_SUBJECT[subjectKey] ? CHAPTERS_BY_SUBJECT[subjectKey].slice() : [];
  }

  function getLessons(subjectKey, chapterId) {
    const chaps = getChapters(subjectKey);
    const found = chaps.find((c) => c.id === chapterId);
    return found && Array.isArray(found.lessons) ? found.lessons.slice() : [];
  }

  function getMetaForTool(toolId) {
    const meas = entries.find((e) => e.id === toolId || e.shapeId === toolId);
    if (meas) return meas;
    return LEGACY_TOOL_META[toolId] || null;
  }

  function matchesFilters(item, opts) {
    const o = opts || {};
    const meta = getMetaForTool(item.id) || {};
    const chapterIds = meta.chapterIds || (meta.chapterId ? [meta.chapterId] : []);
    const lessonIds = meta.lessonIds || [];

    if (o.chapterId && o.chapterId !== 'all') {
      if (!chapterIds.includes(o.chapterId)) return false;
    }
    if (o.lessonId && o.lessonId !== 'all') {
      if (!lessonIds.includes(o.lessonId)) return false;
    }
    const qRaw = (o.query || '').trim();
    if (qRaw) {
      const qNorm = strip(qRaw);
      const hay = strip([
        item.tabNum,
        item.tabCode,
        item.label,
        meta.code,
        meta.title,
        meta.groupLabel,
        ...(meta.keywords || [])
      ].filter(Boolean).join(' '));
      const tokens = qNorm.split(/\s+/).filter(Boolean);
      for (const tk of tokens) {
        if (!hay.includes(tk)) return false;
      }
    }
    return true;
  }

  return {
    CHAPTERS_BY_SUBJECT,
    LEGACY_TOOL_META,
    entries,
    registerEntry,
    getEntriesForSubject,
    getChapters,
    getLessons,
    getMetaForTool,
    matchesFilters,
    stripDiacritics: strip
  };
});
