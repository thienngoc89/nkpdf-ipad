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
          { id: 'VL10-B04', label: 'Bài 4: Độ dịch chuyển & Quãng đường' },
          { id: 'VL10-B05', label: 'Bài 5: Tốc độ & Vận tốc' },
          { id: 'VL10-B06', label: 'Bài 6: Thực hành đo tốc độ' },
          { id: 'VL10-B07', label: 'Bài 7: Đồ thị độ dịch chuyển – thời gian' },
          { id: 'VL10-B08', label: 'Bài 8: Chuyển động biến đổi. Gia tốc' },
          { id: 'VL10-B09', label: 'Bài 9: Chuyển động thẳng biến đổi đều' },
          { id: 'VL10-B10', label: 'Bài 10: Sự rơi tự do' },
          { id: 'VL10-B11', label: 'Bài 11: Thực hành đo gia tốc rơi tự do' },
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
    dyn_projectile: { chapterIds: ['vl10_ch2'], lessonIds: ['VL10-B12', 'VL10-B10'], groupLabel: '5. Rơi tự do & Chuyển động ném', order: 213, keywords: ['kin13', 'chuyen dong nem', 'nem ngang', 'nem xien', 'nem len', 'nem xuong', 'roi tu do'] },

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

  // Measurement Catalog Entries (grouped cleanly — mainList controls top-level VL10 compact view;
  // full Chapter I filter & Vietnamese search expose every model directly in 1 tap!)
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
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 3, Bảng 3.1, tr. 19'
    },
    {
      id: 'meas_c02_caliper',
      code: 'C02',
      shapeId: 'vl10_meas_c02',
      modelKey: 'c02_caliper_micrometer',
      title: 'Thước kẹp & Panme',
      shortLabel: '📐 Thước kẹp · Panme (0,01–0,1 mm)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1'],
      lessonIds: ['VL10-B03'],
      groupId: 'grp_length',
      groupLabel: '1. Dụng cụ đo chiều dài',
      keywords: ['c02', 'thuoc kep', 'du xich', 'panme', 'micrometer', 'vernier', '0.01', '0.02', '0.05', 'kinh lup', 'chieu dai'],
      icon: '📐',
      order: 102,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: false,
      sgkRef: 'Mở rộng sư phạm Chương I (đo kích thước nhỏ chính xác)'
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
      order: 103,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 2, Hình 2.5, tr. 14'
    },
    {
      id: 'meas_c04_multimeter',
      code: 'C04',
      shapeId: 'vl10_meas_c04',
      modelKey: 'c04_multimeter',
      title: 'Đồng hồ vạn năng (Kim & Số)',
      shortLabel: '🔌 Đồng hồ vạn năng (H.2.6)',
      subject: 'ly10',
      grades: [10, 11, 12],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl11_ch4'],
      lessonIds: ['VL10-B02', 'VL10-B03'],
      groupId: 'grp_electric',
      groupLabel: '2. Dụng cụ đo điện',
      keywords: ['c04', 'van nang', 'multimeter', 'dong ho da nang', 'hinh 2.6', 'dcv', 'acv', 'ohm', 'qua thang', 'ol', 'cam nham cong'],
      icon: '🔌',
      order: 104,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 2, Hình 2.6, tr. 14'
    },
    {
      id: 'meas_c05_thermometer',
      code: 'C05',
      shapeId: 'vl10_meas_c05',
      modelKey: 'c05_thermometer',
      title: 'Nhiệt kế (Chất lỏng & Điện tử)',
      shortLabel: '🌡️ Nhiệt kế (°C · K · °F)',
      subject: 'ly10',
      grades: [10, 12],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl12_ch1'],
      lessonIds: ['VL10-B02', 'VL10-B03'],
      groupId: 'grp_temp_time',
      groupLabel: '3. Dụng cụ đo nhiệt độ & thời gian',
      keywords: ['c05', 'nhiet ke', 'thuy ngan', 'ruou', 'dien tu', 'nhiet do', 'kelvin', 'celsius', 'fahrenheit', 'hinh 2.2'],
      icon: '🌡️',
      order: 105,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 2, Hình 2.2 & Tái sử dụng VL12 Ch.I'
    },
    {
      id: 'meas_c08_stopwatch',
      code: 'C08',
      shapeId: 'vl10_meas_c08',
      modelKey: 'c08_stopwatch',
      title: 'Đồng hồ bấm giây (Số & Kim)',
      shortLabel: '⏱️ Đồng hồ bấm giây (H.3.1)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl10_ch2'],
      lessonIds: ['VL10-B03', 'VL10-B06'],
      groupId: 'grp_temp_time',
      groupLabel: '3. Dụng cụ đo nhiệt độ & thời gian',
      keywords: ['c08', 'bam giay', 'dong ho', 'thoi gian', 'stopwatch', 'hinh 3.1', 'lap', '0.01s'],
      icon: '⏱️',
      order: 106,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 3, Hình 3.1, tr. 17'
    },
    {
      id: 'meas_c06_scale',
      code: 'C06',
      shapeId: 'vl10_meas_c06',
      modelKey: 'c06_scale_balance',
      title: 'Cân kim & Cân điện tử',
      shortLabel: '⚖️ Cân điện tử · Cân kim (TARE)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl10_ch3', 'vl10_ch7'],
      lessonIds: ['VL10-B03', 'VL10-B34'],
      groupId: 'grp_force_mass',
      groupLabel: '4. Dụng cụ đo khối lượng, lực & thể tích',
      keywords: ['c06', 'can', 'can dien tu', 'can kim', 'tru bi', 'tare', 'khoi luong', 'gram', 'kilogram'],
      icon: '⚖️',
      order: 107,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: false,
      sgkRef: 'Mở rộng Ch.I & Tái sử dụng Ch.III, Ch.VII'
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
      groupLabel: '4. Dụng cụ đo khối lượng, lực & thể tích',
      keywords: ['c07', 'luc ke', 'lo xo', 'hooke', 'do luc', 'newton', 'ghd', 'dcnn', 'vecto luc', 'can bang tinh'],
      icon: '🧲',
      order: 108,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: false,
      sgkRef: 'Mở rộng Ch.I & tái sử dụng SGK VL10 KNTT Bài 22 (tr. 110), Bài 33 (tr. 162)'
    },
    {
      id: 'meas_c09_cylinder',
      code: 'C09',
      shapeId: 'vl10_meas_c09',
      modelKey: 'c09_graduated_cylinder',
      title: 'Bình chia độ & Đo thể tích',
      shortLabel: '🧪 Bình chia độ (Đo thể tích)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl10_ch7'],
      lessonIds: ['VL10-B03', 'VL10-B34'],
      groupId: 'grp_force_mass',
      groupLabel: '4. Dụng cụ đo khối lượng, lực & thể tích',
      keywords: ['c09', 'binh chia do', 'the tich', 'mat khum', 'meniscus', 'ml', 'cm3', 'tha vat', 'nuoc tran'],
      icon: '🧪',
      order: 109,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: false,
      sgkRef: 'Mở rộng Ch.I & Tái sử dụng Ch.VII (Bài 34: Khối lượng riêng)'
    },
    {
      id: 'meas_c12_parallax',
      code: 'C12',
      shapeId: 'vl10_meas_c12',
      modelKey: 'c12_parallax_zero',
      title: 'Sai số thị sai & Sai số điểm 0',
      shortLabel: '👁️ Thị sai & Điểm 0 (Δ₀)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1'],
      lessonIds: ['VL10-B03'],
      groupId: 'grp_errors_graphs',
      groupLabel: '5. Xử lí sai số & Đồ thị thực nghiệm',
      keywords: ['c12', 'thi sai', 'parallax', 'diem 0', 'zero', 'lech mat', 'goc nhin', 'sai so he thong', 'bai 3'],
      icon: '👁️',
      order: 110,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 3 — Sai số hệ thống & đọc vuông góc'
    },
    {
      id: 'meas_c13_accuracy',
      code: 'C13',
      shapeId: 'vl10_meas_c13',
      modelKey: 'c13_accuracy_precision',
      title: 'Sai số hệ thống & Sai số ngẫu nhiên',
      shortLabel: '🎯 Độ đúng & Độ chụm (Bia 2D)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1'],
      lessonIds: ['VL10-B03'],
      groupId: 'grp_errors_graphs',
      groupLabel: '5. Xử lí sai số & Đồ thị thực nghiệm',
      keywords: ['c13', 'sai so he thong', 'ngau nhien', 'do dung', 'do chum', 'accuracy', 'precision', 'bia ngam', 'phan bo'],
      icon: '🎯',
      order: 111,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 3 — Phân biệt sai số hệ thống & ngẫu nhiên'
    },
    {
      id: 'meas_c14_interval',
      code: 'C14',
      shapeId: 'vl10_meas_c14',
      modelKey: 'c14_interval_axis',
      title: 'Trục khoảng giá trị đo (Ā ± ΔA)',
      shortLabel: '↔️ Khoảng giá trị đo [Ā − ΔA; Ā + ΔA]',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1'],
      lessonIds: ['VL10-B03'],
      groupId: 'grp_errors_graphs',
      groupLabel: '5. Xử lí sai số & Đồ thị thực nghiệm',
      keywords: ['c14', 'khoang gia tri', 'truc so', 'sai so tuyet doi', 'sai so ti doi', 'can duoi', 'can tren', 'ghi ket qua'],
      icon: '↔️',
      order: 112,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 3 — Cách ghi kết quả phép đo A = Ā ± ΔA'
    },
    {
      id: 'meas_c15_graph',
      code: 'C15',
      shapeId: 'vl10_meas_c15',
      modelKey: 'c15_experimental_graph',
      title: 'Đồ thị thực nghiệm & Ô bao sai số',
      shortLabel: '📈 Đồ thị thực nghiệm & Ô sai số (H.3.2)',
      subject: 'ly10',
      grades: [10, 11, 12],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl10_ch2', 'vl10_ch7', 'vl11_ch4', 'vl12_ch2'],
      lessonIds: ['VL10-B03', 'VL10-B06', 'VL10-B33'],
      groupId: 'grp_errors_graphs',
      groupLabel: '5. Xử lí sai số & Đồ thị thực nghiệm',
      keywords: ['c15', 'do thi', 'thuc nghiem', 'o bao sai so', 'hinh 3.2', 'hoi quy', 'ols', 'd-t', 'v-t', 'f-dl', 'u-i', 'p-v', 'error bar'],
      icon: '📈',
      order: 113,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 3, Hình 3.2, tr. 19'
    },
    {
      id: 'meas_c16_calc',
      code: 'C16',
      shapeId: 'vl10_meas_c16',
      modelKey: 'c16_error_calculator',
      title: 'Bảng tính sai số tự động (Bảng 3.1)',
      shortLabel: '🧮 Bảng tính sai số (Trực & Gián tiếp)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl10_ch2'],
      lessonIds: ['VL10-B03', 'VL10-B06'],
      groupId: 'grp_errors_graphs',
      groupLabel: '5. Xử lí sai số & Đồ thị thực nghiệm',
      keywords: ['c16', 'bang 3.1', 'tinh sai so', 'truc tiep', 'gian tiep', 'gia tri trung binh', 'sai so dung cu', 'lam tron', 'v=s/t'],
      icon: '🧮',
      order: 114,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 3, Bảng 3.1 & CT 3.1–3.3, tr. 18–19'
    },
    {
      id: 'meas_c10_power',
      code: 'C10',
      shapeId: 'vl10_meas_c10',
      modelKey: 'c10_power_supply',
      title: 'Bộ nguồn AC/DC (3–24 V)',
      shortLabel: '⚡ Bộ nguồn AC/DC (H.2.1a)',
      subject: 'ly10',
      grades: [10, 11, 12],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl11_ch4'],
      lessonIds: ['VL10-B02'],
      groupId: 'grp_lab_safety',
      groupLabel: '6. Thiết bị PTN & An toàn',
      keywords: ['c10', 'bo nguon', 'ac', 'dc', 'power supply', 'bien ap', 'hinh 2.1a', '24v', 'an toan dien'],
      icon: '⚡',
      order: 115,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 2, Hình 2.1a, tr. 12'
    },
    {
      id: 'meas_c11_heating',
      code: 'C11',
      shapeId: 'vl10_meas_c11',
      modelKey: 'c11_water_heating',
      title: 'Bộ dụng cụ đun nóng nước',
      shortLabel: '🔥 Đun nóng nước (H.2.2)',
      subject: 'ly10',
      grades: [10, 12],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl12_ch1'],
      lessonIds: ['VL10-B02'],
      groupId: 'grp_lab_safety',
      groupLabel: '6. Thiết bị PTN & An toàn',
      keywords: ['c11', 'dun nong nuoc', 'den con', 'gia do', 'nhiet ke', 'hinh 2.2', 'nhiet do soi', '100'],
      icon: '🔥',
      order: 116,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 2, Hình 2.2, tr. 12'
    },
    {
      id: 'meas_c17_safety',
      code: 'C17',
      shapeId: 'vl10_meas_c17',
      modelKey: 'c17_safety_symbols',
      title: 'Bộ kí hiệu & Biển báo an toàn PTN',
      shortLabel: '⚠️ 23 Kí hiệu & Biển báo PTN (B2.1 · H2.8)',
      subject: 'ly10',
      grades: [10, 11, 12],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1'],
      lessonIds: ['VL10-B02'],
      groupId: 'grp_lab_safety',
      groupLabel: '6. Thiết bị PTN & An toàn',
      keywords: ['c17', 'an toan', 'bien bao', 'ki hieu', 'bang 2.1', 'hinh 2.8', 'de chay', 'doc hai', 'phong xa', 'cam lua', 'thoat hiem', 'laser'],
      icon: '⚠️',
      order: 117,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 2, Bảng 2.1 (tr. 13) & Hình 2.8 (tr. 16)'
    },
    {
      id: 'meas_c18_drop',
      code: 'C18',
      shapeId: 'vl10_meas_c18',
      modelKey: 'c18_two_body_drop',
      title: 'Thí nghiệm thả rơi hai vật (Galilei)',
      shortLabel: '🏛️ Thả rơi hai vật (Galilei H.1.7)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1', 'vl10_ch2'],
      lessonIds: ['VL10-B01', 'VL10-B10'],
      groupId: 'grp_research_exp',
      groupLabel: '7. Phương pháp nghiên cứu & Thí nghiệm',
      keywords: ['c18', 'galilei', 'galile', 'thap pisa', 'tha roi', 'hai vat', 'roi tu do', 'hinh 1.7', 'luc can'],
      icon: '🏛️',
      order: 118,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 1, Hình 1.7, tr. 9 & Bài 10'
    },
    {
      id: 'meas_c19_flowchart',
      code: 'C19',
      shapeId: 'vl10_meas_c19',
      modelKey: 'c19_research_flowchart',
      title: 'Sơ đồ khối phương pháp nghiên cứu',
      shortLabel: '🔀 Sơ đồ PP Thực nghiệm & Mô hình (H.1.8 · 1.10)',
      subject: 'ly10',
      grades: [10, 11, 12],
      chapterId: 'vl10_ch1',
      chapterIds: ['vl10_ch1'],
      lessonIds: ['VL10-B01'],
      groupId: 'grp_research_exp',
      groupLabel: '7. Phương pháp nghiên cứu & Thí nghiệm',
      keywords: ['c19', 'so do khoi', 'phuong phap thuc nghiem', 'phuong phap mo hinh', 'hinh 1.8', 'hinh 1.10', 'flowchart', 'nghien cuu'],
      icon: '🔀',
      order: 119,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true,
      sgkRef: 'SGK VL10 KNTT, Bài 1, Hình 1.8 (tr. 10) & Hình 1.10 (tr. 11)'
    },
    // === CHƯƠNG II: ĐỘNG HỌC (KIN01–KIN12 + KIN13 hiện có) ===
    {
      id: 'kin_01_disp',
      code: 'KIN01',
      shapeId: 'vl10_kin_01',
      modelKey: 'kin01_displacement',
      title: 'Độ dịch chuyển – Quãng đường',
      shortLabel: '🧭 Độ dịch chuyển – Quãng đường (5 dạng)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B04'],
      groupId: 'grp_kin_disp',
      groupLabel: '1. Độ dịch chuyển & Tốc độ',
      keywords: ['kin01', 'do dich chuyen', 'quang duong', 'gap khuc', 'duong tron', 'la ban', 'dong tay nam bac', 'bai 4'],
      icon: '🧭',
      order: 201,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_02_avg',
      code: 'KIN02',
      shapeId: 'vl10_kin_02',
      modelKey: 'kin02_avg_speed',
      title: 'Tốc độ trung bình nhiều chặng',
      shortLabel: '🛣️ Tốc độ trung bình nhiều chặng (10 dạng)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B05'],
      groupId: 'grp_kin_disp',
      groupLabel: '1. Độ dịch chuyển & Tốc độ',
      keywords: ['kin02', 'toc do trung binh', 'nhieu chang', 'nua quang duong', 'nua thoi gian', 'thoi gian nghi', 'bai 5'],
      icon: '🛣️',
      order: 202,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_03_speedlab',
      code: 'KIN03',
      shapeId: 'vl10_kin_03',
      modelKey: 'kin03_speed_lab',
      title: 'Thực hành Đo tốc độ chuyển động',
      shortLabel: '⏱️ Thực hành Đo tốc độ (Cổng quang · Băng giấy)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B06'],
      groupId: 'grp_kin_disp',
      groupLabel: '1. Độ dịch chuyển & Tốc độ',
      keywords: ['kin03', 'thuc hanh do toc do', 'cong quang dien', 'tam chan sang', 'bang giay', 'can rung', 'dong ho hien so', 'bai 6'],
      icon: '⏱️',
      order: 203,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_04_river',
      code: 'KIN04',
      shapeId: 'vl10_kin_04',
      modelKey: 'kin04_river_boat',
      title: 'Thuyền – Nước – Bờ',
      shortLabel: '🚤 Thuyền – Nước – Bờ (12 dạng)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B05'],
      groupId: 'grp_kin_rel',
      groupLabel: '2. Chuyển động tương đối',
      keywords: ['kin04', 'thuyen', 'nuoc', 'bo', 'qua song', 'xuoi dong', 'nguoc dong', 'be troi', 'ngan nhat', 'doi dien', 'bai 5'],
      icon: '🚤',
      order: 204,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_05_relvel',
      code: 'KIN05',
      shapeId: 'vl10_kin_05',
      modelKey: 'kin05_relative_vel',
      title: 'Vận tốc tương đối & Hệ quy chiếu',
      shortLabel: '🧭 Vận tốc tương đối & HQC (10 dạng)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B05'],
      groupId: 'grp_kin_rel',
      groupLabel: '2. Chuyển động tương đối',
      keywords: ['kin05', 'van toc tuong doi', 'he quy chieu', 'mua roi', 'bang chuyen', 'may bay', 'gio', 'hai xe', 'cong van toc', 'bai 5'],
      icon: '🧭',
      order: 205,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_06_uni1d',
      code: 'KIN06',
      shapeId: 'vl10_kin_06',
      modelKey: 'kin06_uniform_1d',
      title: 'Chuyển động thẳng đều (1 xe)',
      shortLabel: '🚗 Chuyển động thẳng đều 1 xe (9 dạng)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B07'],
      groupId: 'grp_kin_uni',
      groupLabel: '3. Chuyển động thẳng đều',
      keywords: ['kin06', 'thang deu', 'do thi x-t', 'd-t', 's-t', 'v-t', 'phuong trinh toa do', 'bai 7'],
      icon: '🚗',
      order: 206,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_07_uni2car',
      code: 'KIN07',
      shapeId: 'vl10_kin_07',
      modelKey: 'kin07_two_cars_uni',
      title: 'Hai / Ba xe chuyển động thẳng đều',
      shortLabel: '🚗🚗 Hai / Ba xe thẳng đều (14 dạng)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B07'],
      groupId: 'grp_kin_uni',
      groupLabel: '3. Chuyển động thẳng đều',
      keywords: ['kin07', 'hai xe', 'ba xe', 'gap nhau', 'duoi kip', 'nguoc chieu', 'lech gio', 'duong tron', 'vuong goc', 'bai 7'],
      icon: '🚗',
      order: 207,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_08_acc1d',
      code: 'KIN08',
      shapeId: 'vl10_kin_08',
      modelKey: 'kin08_accel_1d',
      title: 'Chuyển động thẳng biến đổi đều',
      shortLabel: '🚀 Chuyển động thẳng BĐĐ (19 dạng)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B08', 'VL10-B09'],
      groupId: 'grp_kin_acc',
      groupLabel: '4. Chuyển động thẳng biến đổi đều',
      keywords: ['kin08', 'bien doi deu', 'nhanh dan deu', 'cham dan deu', 'gia toc', 'giay thu n', 'giay cuoi', 'phanh dung', 'doi chieu', 'bai 8', 'bai 9'],
      icon: '🚀',
      order: 208,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_09_acc2car',
      code: 'KIN09',
      shapeId: 'vl10_kin_09',
      modelKey: 'kin09_two_cars_acc',
      title: 'Hai xe chuyển động biến đổi đều',
      shortLabel: '🏎️ Hai xe BĐĐ (tổ hợp bất kỳ)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B09'],
      groupId: 'grp_kin_acc',
      groupLabel: '4. Chuyển động thẳng biến đổi đều',
      keywords: ['kin09', 'hai xe bien doi deu', 'duoi kip', 'khoang cach nho nhat', 'cung van toc', 'phanh dung', 'gap 2 lan', 'bai 9'],
      icon: '🏎️',
      order: 209,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_10_graphs',
      code: 'KIN10',
      shapeId: 'vl10_kin_10',
      modelKey: 'kin10_graphs_brake',
      title: 'Đồ thị Động học & Bài toán Phanh xe',
      shortLabel: '📈 Đồ thị v–t/a–t/Tiếp tuyến & Phanh xe',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B07', 'VL10-B08', 'VL10-B09'],
      groupId: 'grp_kin_acc',
      groupLabel: '4. Chuyển động thẳng biến đổi đều',
      keywords: ['kin10', 'do thi', 'dien tich v-t', 'tich phan a-t', 'tiep tuyen', 'cat tuyen', 'phanh xe', 'phan ung', 'vat can', 'bai 9'],
      icon: '📈',
      order: 210,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_11_freefall',
      code: 'KIN11',
      shapeId: 'vl10_kin_11',
      modelKey: 'kin11_free_fall',
      title: 'Rơi tự do & 10 Dạng toán',
      shortLabel: '🍎 Rơi tự do (10 dạng: Giọt nước, Cửa sổ…)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B10'],
      groupId: 'grp_kin_fall',
      groupLabel: '5. Rơi tự do & Chuyển động ném',
      keywords: ['kin11', 'roi tu do', 'giot nuoc', 'cua so', 'giay cuoi', 'chia do cao', 'chia thoi gian', 'chan khong', 'luc can', 'bai 10'],
      icon: '🍎',
      order: 211,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'kin_12_gravlab',
      code: 'KIN12',
      shapeId: 'vl10_kin_12',
      modelKey: 'kin12_gravity_lab',
      title: 'Thực hành Đo gia tốc rơi tự do g',
      shortLabel: '🔬 Thực hành Đo g rơi tự do (s–t² & Sai số)',
      subject: 'ly10',
      grades: [10],
      chapterId: 'vl10_ch2',
      chapterIds: ['vl10_ch2'],
      lessonIds: ['VL10-B11'],
      groupId: 'grp_kin_fall',
      groupLabel: '5. Rơi tự do & Chuyển động ném',
      keywords: ['kin12', 'thuc hanh do g', 'gia toc roi tu do', 'do thi s-t2', 'nam cham dien', 'cong quang', 'sai so', 'bai 11'],
      icon: '🔬',
      order: 212,
      mainList: false,
      schemaVersion: 1,
      isSgkCore: true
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

  const FAVS_KEY = 'nkpdf_meas_favs_v1';
  const RECENT_KEY = 'nkpdf_meas_recent_v1';
  let memFavs = [];
  let memRecent = [];

  function readStorageList(key, fallback) {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
        }
      }
    } catch (_) {}
    return fallback.slice();
  }

  function writeStorageList(key, list) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, JSON.stringify(list));
      }
    } catch (_) {}
  }

  function getFavorites() {
    memFavs = readStorageList(FAVS_KEY, memFavs);
    return memFavs.slice();
  }

  function isFavorite(id) {
    return getFavorites().includes(id);
  }

  function toggleFavorite(id) {
    if (!id) return false;
    const list = getFavorites();
    const idx = list.indexOf(id);
    let nowFav = false;
    if (idx >= 0) {
      list.splice(idx, 1);
      nowFav = false;
    } else {
      list.unshift(id);
      nowFav = true;
    }
    memFavs = list;
    writeStorageList(FAVS_KEY, list);
    return nowFav;
  }

  function getRecent() {
    memRecent = readStorageList(RECENT_KEY, memRecent);
    return memRecent.slice();
  }

  function recordRecent(id) {
    if (!id || id === 'meas_open_ch1_all') return getRecent();
    const list = getRecent().filter((x) => x !== id);
    list.unshift(id);
    if (list.length > 8) list.length = 8;
    memRecent = list;
    writeStorageList(RECENT_KEY, list);
    return list.slice();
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
    getFavorites,
    isFavorite,
    toggleFavorite,
    getRecent,
    recordRecent,
    stripDiacritics: strip
  };
});
