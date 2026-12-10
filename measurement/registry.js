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
      {
        id: 'vl10_ch4',
        label: 'Chương IV: Năng lượng, công, công suất',
        lessons: [
          { id: 'VL10-B23', label: 'Bài 23: Năng lượng. Công cơ học' },
          { id: 'VL10-B24', label: 'Bài 24: Công suất' },
          { id: 'VL10-B25', label: 'Bài 25: Động năng, thế năng' },
          { id: 'VL10-B26', label: 'Bài 26: Cơ năng & Bảo toàn cơ năng' },
          { id: 'VL10-B27', label: 'Bài 27: Hiệu suất' }
        ]
      },
      {
        id: 'vl10_ch5',
        label: 'Chương V: Động lượng',
        lessons: [
          { id: 'VL10-B28', label: 'Bài 28: Động lượng' },
          { id: 'VL10-B29', label: 'Bài 29: Định luật bảo toàn động lượng' },
          { id: 'VL10-B30', label: 'Bài 30: Thực hành xác định động lượng' }
        ]
      },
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
      {
        id: 'vl11_ch1',
        label: 'Chương I: Dao động',
        lessons: [
          { id: 'VL11-B01', label: 'Bài 1: Dao động điều hòa' },
          { id: 'VL11-B02', label: 'Bài 2: Mô tả dao động điều hòa' },
          { id: 'VL11-B03', label: 'Bài 3: Vận tốc, gia tốc trong DĐĐH' },
          { id: 'VL11-B04', label: 'Bài 4: Bài tập về dao động điều hòa' },
          { id: 'VL11-B05', label: 'Bài 5: Động năng, Thế năng & Cơ năng' },
          { id: 'VL11-B06', label: 'Bài 6: Dao động tắt dần, cưỡng bức, cộng hưởng' },
          { id: 'VL11-B07', label: 'Bài 7: Bài tập sự chuyển hóa năng lượng' }
        ]
      },
      {
        id: 'vl11_ch2',
        label: 'Chương II: Sóng',
        lessons: [
          { id: 'VL11-B08', label: 'Bài 8: Mô tả sóng' },
          { id: 'VL11-B09', label: 'Bài 9: Sóng ngang, sóng dọc, năng lượng sóng' },
          { id: 'VL11-B10', label: 'Bài 10: Thực hành đo tần số sóng âm' },
          { id: 'VL11-B11', label: 'Bài 11: Sóng điện từ' },
          { id: 'VL11-B12', label: 'Bài 12: Giao thoa sóng' },
          { id: 'VL11-B13', label: 'Bài 13: Sóng dừng' },
          { id: 'VL11-B14', label: 'Bài 14: Bài tập về sóng' },
          { id: 'VL11-B15', label: 'Bài 15: Thực hành đo tốc độ truyền âm' }
        ]
      },
      { id: 'vl11_ch3', label: 'Chương III: Điện trường', lessons: [] },
      { id: 'vl11_ch4', label: 'Chương IV: Dòng điện & Mạch điện', lessons: [] }
    ],
    ly12: [
      {
        id: 'vl12_ch1',
        label: 'Chương I: Vật lí nhiệt',
        lessons: [
          { id: 'VL12-B01', label: 'Bài 1: Cấu trúc của chất. Sự chuyển thể' },
          { id: 'VL12-B02', label: 'Bài 2: Nội năng. Định luật I của nhiệt động lực học' },
          { id: 'VL12-B03', label: 'Bài 3: Nhiệt độ. Thang nhiệt độ – Nhiệt kế' },
          { id: 'VL12-B04', label: 'Bài 4: Nhiệt dung riêng' },
          { id: 'VL12-B05', label: 'Bài 5: Nhiệt nóng chảy riêng' },
          { id: 'VL12-B06', label: 'Bài 6: Nhiệt hóa hơi riêng' },
          { id: 'VL12-B07', label: 'Bài 7: Bài tập về Vật lí nhiệt' }
        ]
      },
      {
        id: 'vl12_ch2',
        label: 'Chương II: Khí lí tưởng',
        lessons: [
          { id: 'VL12-B08', label: 'Bài 8: Mô hình động học phân tử chất khí' },
          { id: 'VL12-B09', label: 'Bài 9: Định luật Boyle' },
          { id: 'VL12-B10', label: 'Bài 10: Định luật Charles' },
          { id: 'VL12-B11', label: 'Bài 11: Phương trình trạng thái của khí lí tưởng' },
          { id: 'VL12-B12', label: 'Bài 12: Áp suất khí theo mô hình động học phân tử' },
          { id: 'VL12-B13', label: 'Bài 13: Bài tập về Khí lí tưởng' }
        ]
      },
      {
        id: 'vl12_ch3',
        label: 'Chương III: Từ trường',
        lessons: [
          { id: 'VL12-B14', label: 'Bài 14: Từ trường' },
          { id: 'VL12-B15', label: 'Bài 15: Lực từ tác dụng lên dây dẫn mang dòng điện' },
          { id: 'VL12-B16', label: 'Bài 16: Từ thông. Hiện tượng cảm ứng điện từ' },
          { id: 'VL12-B17', label: 'Bài 17: Máy phát điện xoay chiều' },
          { id: 'VL12-B18', label: 'Bài 18: Ứng dụng hiện tượng cảm ứng điện từ' },
          { id: 'VL12-B19', label: 'Bài 19: Điện từ trường. Mô hình sóng điện từ' },
          { id: 'VL12-B20', label: 'Bài 20: Thực hành đo độ lớn cảm ứng từ' }
        ]
      },
      {
        id: 'vl12_ch4',
        label: 'Chương IV: Vật lí hạt nhân',
        lessons: [
          { id: 'VL12-B21', label: 'Bài 21: Cấu trúc hạt nhân' },
          { id: 'VL12-B22', label: 'Bài 22: Phản ứng hạt nhân và năng lượng liên kết' },
          { id: 'VL12-B23', label: 'Bài 23: Hiện tượng phóng xạ' },
          { id: 'VL12-B24', label: 'Bài 24: Công nghiệp hạt nhân' },
          { id: 'VL12-B25', label: 'Bài 25: Bài tập về Vật lí hạt nhân' }
        ]
      }
    ],
    toan: [
      { id: 'toan_hhp', label: 'Hình học phẳng & Dựng hình', lessons: [] },
      { id: 'toan_lg', label: 'Đường tròn & Lượng giác', lessons: [] },
      { id: 'toan_hhkg', label: 'Hình học không gian', lessons: [] }
    ]
  };

  // Non-invasive chapter/lesson tagging for existing tools (preserves IDs & ordering 100%)
  const LEGACY_TOOL_META = {
    // Vật lí 10 (11 existing tools — Chương III Động lực học grouped cleanly + dyn_projectile inside Chương II)
    ptl_smart: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B13', 'VL10-B22'], groupLabel: '1. Tổng hợp & Phân tích lực – Cân bằng tĩnh (Bài 13)', order: 301, keywords: ['phan tich luc', 'can bang tinh', 'treo day', 'thanh ngang', 'tong hop luc'] },
    dong_quy: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B13', 'VL10-B22'], groupLabel: '1. Tổng hợp & Phân tích lực – Cân bằng tĩnh (Bài 13)', order: 302, keywords: ['2 luc dong quy', 'tong hop luc'] },
    newton_lab: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B14'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 303, keywords: ['3 dinh luat newton', 'galile', 'quan tinh'] },
    dyn_s01: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 304, keywords: ['dong luc hoc', 'dinh luat 2', 'mp ngang', 'ma sat'] },
    dyn_s02: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 305, keywords: ['mp nghieng', 'mat phang nghieng', 'dinh luat 2'] },
    dyn_s03: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 306, keywords: ['nhieu mat phang', 'doc ngang'] },
    dyn_s04: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 307, keywords: ['do thi f-t', 'luc giai doan', 'xung luong'] },
    dyn_s05: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 308, keywords: ['he vat noi day', 'luc cang day'] },
    dyn_friction: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B18'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 308.5, keywords: ['luc ma sat', 'ma sat nghi', 'ma sat truot', 'ma sat lan', 'bai 18', 'con lan'] },
    mp_nghieng: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 309, keywords: ['xe mat phang nghieng'] },
    mp_ngang: { chapterIds: ['vl10_ch3'], lessonIds: ['VL10-B20'], groupLabel: '2. Định luật II Newton & Bài toán Động lực học (Bài 14–20)', order: 310, keywords: ['xe mat phang ngang'] },
    dyn_projectile: { chapterIds: ['vl10_ch2'], lessonIds: ['VL10-B12', 'VL10-B10'], groupLabel: '5. Rơi tự do & Chuyển động ném', order: 213, keywords: ['kin13', 'chuyen dong nem', 'nem ngang', 'nem xien', 'nem len', 'nem xuong', 'roi tu do'] },

    // Vật lí 11 (15 existing quick-draw shapes grouped cleanly underneath dynamic OSC01–07 & WAV01–07)
    dtlg: { chapterIds: ['vl11_ch1'], lessonIds: ['VL11-B02', 'VL11-B03'], groupLabel: '4. Khung vẽ nhanh trên bảng (ĐTLG · Trục t · Con lắc)', order: 350, keywords: ['duong tron luong giac', 'dtlg', 'vong tron luong giac', 'dao dong dieu hoa'] },
    dtlg_ddh: { chapterIds: ['vl11_ch1'], lessonIds: ['VL11-B02', 'VL11-B03'], groupLabel: '4. Khung vẽ nhanh trên bảng (ĐTLG · Trục t · Con lắc)', order: 351, keywords: ['duong tron luong giac', 'dao dong dieu hoa'] },
    truc_tg_ddh: { chapterIds: ['vl11_ch1'], lessonIds: ['VL11-B02', 'VL11-B03'], groupLabel: '4. Khung vẽ nhanh trên bảng (ĐTLG · Trục t · Con lắc)', order: 352, keywords: ['truc thoi gian', 'dao dong'] },
    cung_quet_11: { chapterIds: ['vl11_ch1'], lessonIds: ['VL11-B02', 'VL11-B03'], groupLabel: '4. Khung vẽ nhanh trên bảng (ĐTLG · Trục t · Con lắc)', order: 353, keywords: ['cung quet', 'pha dao dong'] },
    cllx: { chapterIds: ['vl11_ch1'], lessonIds: ['VL11-B04'], groupLabel: '4. Khung vẽ nhanh trên bảng (ĐTLG · Trục t · Con lắc)', order: 354, keywords: ['con lac lo xo ngang'] },
    cllx_dung: { chapterIds: ['vl11_ch1'], lessonIds: ['VL11-B04'], groupLabel: '4. Khung vẽ nhanh trên bảng (ĐTLG · Trục t · Con lắc)', order: 355, keywords: ['con lac lo xo dung'] },
    cld: { chapterIds: ['vl11_ch1'], lessonIds: ['VL11-B04'], groupLabel: '4. Khung vẽ nhanh trên bảng (ĐTLG · Trục t · Con lắc)', order: 356, keywords: ['con lac don'] },
    giao_thoa: { chapterIds: ['vl11_ch2'], lessonIds: ['VL11-B12'], groupLabel: '4. Khung vẽ nhanh trên bảng (Giao thoa · Sóng dừng · Sin)', order: 451, keywords: ['giao thoa song'] },
    gt_as_1mau: { chapterIds: ['vl11_ch2'], lessonIds: ['VL11-B12'], groupLabel: '4. Khung vẽ nhanh trên bảng (Giao thoa · Sóng dừng · Sin)', order: 452, keywords: ['giao thoa anh sang', 'don sac'] },
    gt_as_2mau: { chapterIds: ['vl11_ch2'], lessonIds: ['VL11-B12'], groupLabel: '4. Khung vẽ nhanh trên bảng (Giao thoa · Sóng dừng · Sin)', order: 453, keywords: ['giao thoa 2 anh sang'] },
    gt_as_3mau: { chapterIds: ['vl11_ch2'], lessonIds: ['VL11-B12'], groupLabel: '4. Khung vẽ nhanh trên bảng (Giao thoa · Sóng dừng · Sin)', order: 454, keywords: ['giao thoa 3 anh sang'] },
    gt_as_trang: { chapterIds: ['vl11_ch2'], lessonIds: ['VL11-B12'], groupLabel: '4. Khung vẽ nhanh trên bảng (Giao thoa · Sóng dừng · Sin)', order: 455, keywords: ['giao thoa anh sang trang'] },
    sd_2co: { chapterIds: ['vl11_ch2'], lessonIds: ['VL11-B13'], groupLabel: '4. Khung vẽ nhanh trên bảng (Giao thoa · Sóng dừng · Sin)', order: 456, keywords: ['song dung 2 dau co dinh'] },
    sd_1co_1tu: { chapterIds: ['vl11_ch2'], lessonIds: ['VL11-B13'], groupLabel: '4. Khung vẽ nhanh trên bảng (Giao thoa · Sóng dừng · Sin)', order: 457, keywords: ['song dung 1 co dinh 1 tu do'] },
    song_sin: { chapterIds: ['vl11_ch2'], lessonIds: ['VL11-B08', 'VL11-B09'], groupLabel: '4. Khung vẽ nhanh trên bảng (Giao thoa · Sóng dừng · Sin)', order: 458, keywords: ['song hinh sin'] },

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
    nua_dt: { chapterIds: ['toan_lg'] },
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
    },

    // ===== VẬT LÍ 11 — CHƯƠNG I: DAO ĐỘNG (OSC01–OSC07) =====
    {
      id: 'vl11_osc01',
      code: 'OSC01',
      shapeId: 'vl11_osc_01_circle_shm',
      modelKey: 'osc01_circle_shm',
      title: 'Đường tròn pha & Dao động điều hòa',
      shortLabel: '⭕ OSC01: Đường tròn pha & DĐĐH',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch1',
      chapterIds: ['vl11_ch1'],
      lessonIds: ['VL11-B01', 'VL11-B02', 'VL11-B04'],
      groupId: 'grp_vl11_shm',
      groupLabel: '1. Dao động điều hòa & Đồ thị (Bài 1–4)',
      keywords: ['osc01', 'duong tron pha', 'duong tron luong giac', 'dao dong dieu hoa', 'cung quet', 'thoi gian ngan nhat', 'pha ban dau', 'bien do', 'chu ki', 'bai 1', 'bai 2', 'bai 4'],
      icon: '⭕',
      order: 301,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_osc02',
      code: 'OSC02',
      shapeId: 'vl11_osc_02_xva_graphs',
      modelKey: 'osc02_xva_graphs',
      title: 'Vận tốc, Gia tốc & 3 Đồ thị (x, v, a)',
      shortLabel: '📈 OSC02: Đồ thị (x, v, a) & Elip độc lập',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch1',
      chapterIds: ['vl11_ch1'],
      lessonIds: ['VL11-B02', 'VL11-B03', 'VL11-B04'],
      groupId: 'grp_vl11_shm',
      groupLabel: '1. Dao động điều hòa & Đồ thị (Bài 1–4)',
      keywords: ['osc02', 'van toc', 'gia toc', 'do thi x v a', 'elip', 'he thuc doc lap', 'lech pha', 'doc do thi', 'bai 3', 'bai 4'],
      icon: '📈',
      order: 302,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_osc03',
      code: 'OSC03',
      shapeId: 'vl11_osc_03_spring_pendulum',
      modelKey: 'osc03_spring_pendulum',
      title: 'Con lắc lò xo (Nằm ngang & Thẳng đứng)',
      shortLabel: '🌀 OSC03: Con lắc lò xo (Ngang · Đứng)',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch1',
      chapterIds: ['vl11_ch1'],
      lessonIds: ['VL11-B01', 'VL11-B05', 'VL11-B07'],
      groupId: 'grp_vl11_pend',
      groupLabel: '2. Con lắc & Năng lượng (Bài 1, 5, 7)',
      keywords: ['osc03', 'con lac lo xo', 'nam ngang', 'thang dung', 'luc dan hoi', 'luc keo ve', 'nen dan', 'do dan tinh', 'bai 1', 'bai 5', 'bai 7'],
      icon: '🌀',
      order: 303,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_osc04',
      code: 'OSC04',
      shapeId: 'vl11_osc_04_simple_pendulum',
      modelKey: 'osc04_simple_pendulum',
      title: 'Con lắc đơn (Góc nhỏ & Góc lớn)',
      shortLabel: '⏱️ OSC04: Con lắc đơn (Lực căng T & Góc lớn)',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch1',
      chapterIds: ['vl11_ch1'],
      lessonIds: ['VL11-B01', 'VL11-B05', 'VL11-B07'],
      groupId: 'grp_vl11_pend',
      groupLabel: '2. Con lắc & Năng lượng (Bài 1, 5, 7)',
      keywords: ['osc04', 'con lac don', 'goc nho', 'goc lon', 'luc cang day', 'phan tich luc', 'chu ki con lac don', 'bai 1', 'bai 7'],
      icon: '⏱️',
      order: 304,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_osc05',
      code: 'OSC05',
      shapeId: 'vl11_osc_05_energy_shm',
      modelKey: 'osc05_energy_shm',
      title: 'Động năng, Thế năng & Bảo toàn Cơ năng',
      shortLabel: '⚡ OSC05: Động năng, Thế năng & Cơ năng',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch1',
      chapterIds: ['vl11_ch1'],
      lessonIds: ['VL11-B05', 'VL11-B07'],
      groupId: 'grp_vl11_pend',
      groupLabel: '2. Con lắc & Năng lượng (Bài 1, 5, 7)',
      keywords: ['osc05', 'dong nang', 'the nang', 'co nang', 'chuyen hoa nang luong', 'parabol', 'bao toan', 'bai 5', 'bai 7'],
      icon: '⚡',
      order: 305,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_osc06',
      code: 'OSC06',
      shapeId: 'vl11_osc_06_damped_resonance',
      modelKey: 'osc06_damped_resonance',
      title: 'Dao động tắt dần, Cưỡng bức & Cộng hưởng',
      shortLabel: '🔥 OSC06: Tắt dần, Cưỡng bức & Cộng hưởng',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch1',
      chapterIds: ['vl11_ch1'],
      lessonIds: ['VL11-B06'],
      groupId: 'grp_vl11_res',
      groupLabel: '3. Tắt dần, Cộng hưởng & Tổng hợp (Bài 6)',
      keywords: ['osc06', 'tat dan', 'cuong buc', 'cong huong', 'duong cong cong huong', 'luc can', 'ma sat', 'bai 6'],
      icon: '🔥',
      order: 306,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_osc07',
      code: 'OSC07',
      shapeId: 'vl11_osc_07_superposition',
      modelKey: 'osc07_superposition',
      title: 'Tổng hợp 2 dao động điều hòa (Fresnel)',
      shortLabel: '🔀 OSC07: Tổng hợp 2 DĐĐH (Vectơ Fresnel)',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch1',
      chapterIds: ['vl11_ch1'],
      lessonIds: ['VL11-B02', 'VL11-B04'],
      groupId: 'grp_vl11_res',
      groupLabel: '3. Tắt dần, Cộng hưởng & Tổng hợp (Bài 6)',
      keywords: ['osc07', 'tong hop dao dong', 'vecto quay', 'fresnel', 'cung pha', 'nguoc pha', 'vuong pha', 'hinh binh hanh'],
      icon: '🔀',
      order: 307,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: false
    },

    // ===== VẬT LÍ 11 — CHƯƠNG II: SÓNG (WAV01–WAV07) =====
    {
      id: 'vl11_wav01',
      code: 'WAV01',
      shapeId: 'vl11_wav_01_wave_motion',
      modelKey: 'wav01_wave_motion',
      title: 'Sóng cơ: Sóng ngang, Sóng dọc & Độ lệch pha',
      shortLabel: '〰️ WAV01: Sóng ngang, Sóng dọc & Pha M, N',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch2',
      chapterIds: ['vl11_ch2'],
      lessonIds: ['VL11-B08', 'VL11-B09', 'VL11-B14'],
      groupId: 'grp_vl11_mech_wave',
      groupLabel: '1. Sóng cơ & Thực hành Âm học (Bài 8–10)',
      keywords: ['wav01', 'song co', 'song ngang', 'song doc', 'buoc song', 'lambda', 'lech pha', 'di len di xuong', 'bai 8', 'bai 9'],
      icon: '〰️',
      order: 401,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_wav02',
      code: 'WAV02',
      shapeId: 'vl11_wav_02_sound_oscilloscope',
      modelKey: 'wav02_sound_oscilloscope',
      title: 'Thực hành: Dao động kí đo tần số sóng âm',
      shortLabel: '🔊 WAV02: Dao động kí đo tần số âm (Bài 10)',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch2',
      chapterIds: ['vl11_ch2'],
      lessonIds: ['VL11-B10'],
      groupId: 'grp_vl11_mech_wave',
      groupLabel: '1. Sóng cơ & Thực hành Âm học (Bài 8–10)',
      keywords: ['wav02', 'dao dong ki', 'song am', 'do tan so', 'oscilloscope', 'timebase', 'ha am', 'sieu am', 'thuc hanh', 'bai 10'],
      icon: '🔊',
      order: 402,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_wav03',
      code: 'WAV03',
      shapeId: 'vl11_wav_03_em_wave',
      modelKey: 'wav03_em_wave',
      title: 'Sóng điện từ (3D E ⊥ B ⊥ v) & Thang sóng',
      shortLabel: '📡 WAV03: Sóng điện từ 3D & Thang 7 miền',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch2',
      chapterIds: ['vl11_ch2'],
      lessonIds: ['VL11-B11'],
      groupId: 'grp_vl11_em_inter',
      groupLabel: '2. Sóng điện từ & Giao thoa (Bài 11–12, 14)',
      keywords: ['wav03', 'song dien tu', 'thang song dien tu', 'vo tuyen', 'vi song', 'hong ngoai', 'tu ngoai', 'tia x', 'gamma', 'anh sang', 'bai 11'],
      icon: '📡',
      order: 403,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_wav04',
      code: 'WAV04',
      shapeId: 'vl11_wav_04_water_interference',
      modelKey: 'wav04_water_interference',
      title: 'Giao thoa sóng cơ mặt nước 2 nguồn S₁, S₂',
      shortLabel: '💧 WAV04: Giao thoa mặt nước 2 nguồn (Đếm CĐ/CT)',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch2',
      chapterIds: ['vl11_ch2'],
      lessonIds: ['VL11-B12', 'VL11-B14'],
      groupId: 'grp_vl11_em_inter',
      groupLabel: '2. Sóng điện từ & Giao thoa (Bài 11–12, 14)',
      keywords: ['wav04', 'giao thoa song', 'mat nuoc', 'hai nguon', 'hypebol', 'cuc dai', 'cuc tieu', 'dem van', 'bai 12', 'bai 14'],
      icon: '💧',
      order: 404,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_wav05',
      code: 'WAV05',
      shapeId: 'vl11_wav_05_young_light',
      modelKey: 'wav05_young_light',
      title: 'Giao thoa ánh sáng Y-âng (1 màu · 2 màu · Trắng)',
      shortLabel: '🌈 WAV05: Giao thoa Y-âng (Đơn sắc · Trùng · Trắng)',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch2',
      chapterIds: ['vl11_ch2'],
      lessonIds: ['VL11-B12', 'VL11-B14'],
      groupId: 'grp_vl11_em_inter',
      groupLabel: '2. Sóng điện từ & Giao thoa (Bài 11–12, 14)',
      keywords: ['wav05', 'giao thoa anh sang', 'khe yang', 'young', 'khoang van', 'van trung', 'anh sang trang', 'quang pho', 'bai 12', 'bai 14'],
      icon: '🌈',
      order: 405,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_wav06',
      code: 'WAV06',
      shapeId: 'vl11_wav_06_standing_wave',
      modelKey: 'wav06_standing_wave',
      title: 'Sóng dừng trên dây (2 đầu CĐ & 1 CĐ 1 TD)',
      shortLabel: '🌊 WAV06: Sóng dừng động (Nút · Bụng · Pha M,N)',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch2',
      chapterIds: ['vl11_ch2'],
      lessonIds: ['VL11-B13', 'VL11-B14'],
      groupId: 'grp_vl11_stand',
      groupLabel: '3. Sóng dừng & Ống cộng hưởng (Bài 13–15)',
      keywords: ['wav06', 'song dung', 'nut song', 'bung song', 'hai dau co dinh', 'mot dau tu do', 'song toi', 'song phan xa', 'bai 13', 'bai 14'],
      icon: '🌊',
      order: 406,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },
    {
      id: 'vl11_wav07',
      code: 'WAV07',
      shapeId: 'vl11_wav_07_resonance_tube',
      modelKey: 'wav07_resonance_tube',
      title: 'Thực hành: Ống cộng hưởng đo tốc độ truyền âm',
      shortLabel: '🎺 WAV07: Ống cộng hưởng đo tốc độ âm (Bài 15)',
      subject: 'ly11',
      grades: [11],
      chapterId: 'vl11_ch2',
      chapterIds: ['vl11_ch2'],
      lessonIds: ['VL11-B15'],
      groupId: 'grp_vl11_stand',
      groupLabel: '3. Sóng dừng & Ống cộng hưởng (Bài 13–15)',
      keywords: ['wav07', 'ong cong huong', 'do toc do am', 'pit tong', 'am thoa', 'thuc hanh', 'cong huong am', 'bai 15'],
      icon: '🎺',
      order: 407,
      mainList: true,
      schemaVersion: 1,
      isSgkCore: true
    },

    // =========================================================================
    // VẬT LÍ 12 — CHƯƠNG I: VẬT LÍ NHIỆT (Bài 1–7 SGK KNTT) — THM01–THM05
    // =========================================================================
    {
      id: 'vl12_thm01', code: 'THM01', shapeId: 'vl12_thm_01_matter_phases', modelKey: 'thm01_matter_phases',
      title: 'Cấu trúc của chất (Rắn–Lỏng–Khí) & Quá trình chuyển thể',
      shortLabel: '🧊 THM01: Cấu trúc chất & Chuyển thể (Bài 1)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch1', chapterIds: ['vl12_ch1'], lessonIds: ['VL12-B01'],
      groupId: 'grp_vl12_thm', groupLabel: 'Chương I: Vật lí nhiệt (Bài 1–7)',
      keywords: ['thm01', 'cau truc chat', 'ran long khi', 'chuyen the', 'nong chay', 'dong dac', 'hoa hoi', 'ngung tu', 'mang tinh the', 'bai 1'],
      icon: '🧊', order: 501, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_thm02', code: 'THM02', shapeId: 'vl12_thm_02_first_law_joule', modelKey: 'thm02_first_law_joule',
      title: 'Nội năng, Định luật I NĐLH (ΔU = A + Q) & Thí nghiệm Joule',
      shortLabel: '🔥 THM02: Định luật I NĐLH & TN Joule (Bài 2)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch1', chapterIds: ['vl12_ch1'], lessonIds: ['VL12-B02', 'VL12-B07'],
      groupId: 'grp_vl12_thm', groupLabel: 'Chương I: Vật lí nhiệt (Bài 1–7)',
      keywords: ['thm02', 'noi nang', 'dinh luat 1', 'delta u', 'a cong q', 'joule', 'cong', 'truyen nhiet', 'pit tong', 'bai 2'],
      icon: '🔥', order: 502, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_thm03', code: 'THM03', shapeId: 'vl12_thm_03_temp_scales', modelKey: 'thm03_temp_scales',
      title: 'Thang nhiệt độ Celsius – Kelvin – Fahrenheit & Nhiệt kế thang X',
      shortLabel: '🌡 THM03: Thang đo °C – K – °F & Thang X (Bài 3)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch1', chapterIds: ['vl12_ch1'], lessonIds: ['VL12-B03'],
      groupId: 'grp_vl12_thm', groupLabel: 'Chương I: Vật lí nhiệt (Bài 1–7)',
      keywords: ['thm03', 'nhiet do', 'thang nhiet do', 'celsius', 'kelvin', 'fahrenheit', 'nhiet ke', 'thang x', 'bai 3'],
      icon: '🌡', order: 503, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_thm04', code: 'THM04', shapeId: 'vl12_thm_04_calorimetry_labs', modelKey: 'thm04_calorimetry_labs',
      title: 'Thực hành đo Nhiệt dung riêng (c), Nhiệt nóng chảy (λ) & Hóa hơi (L)',
      shortLabel: '🧪 THM04: Đo c, λ, L bằng nhiệt lượng kế (Bài 4–6)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch1', chapterIds: ['vl12_ch1'], lessonIds: ['VL12-B04', 'VL12-B05', 'VL12-B06'],
      groupId: 'grp_vl12_thm', groupLabel: 'Chương I: Vật lí nhiệt (Bài 1–7)',
      keywords: ['thm04', 'nhiet dung rieng', 'nhiet nong chay rieng', 'nhiet hoa hoi rieng', 'nhiet luong ke', 'oat ke', 'thuc hanh', 'bai 4', 'bai 5', 'bai 6'],
      icon: '🧪', order: 504, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_thm05', code: 'THM05', shapeId: 'vl12_thm_05_phase_curve_balance', modelKey: 'thm05_phase_curve_balance',
      title: 'Đồ thị chuyển thể 5 giai đoạn & Bài toán Cân bằng nhiệt (Đá + Nước)',
      shortLabel: '📈 THM05: Đồ thị 5 GĐ & Cân bằng nhiệt (Bài 7)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch1', chapterIds: ['vl12_ch1'], lessonIds: ['VL12-B05', 'VL12-B06', 'VL12-B07'],
      groupId: 'grp_vl12_thm', groupLabel: 'Chương I: Vật lí nhiệt (Bài 1–7)',
      keywords: ['thm05', 'do thi chuyen the', '5 giai doan', 'can bang nhiet', 'nuoc da', 'tan het', 'tan mot phan', 'q toa q thu', 'bai 7'],
      icon: '📈', order: 505, mainList: true, schemaVersion: 1, isSgkCore: true
    },

    // =========================================================================
    // VẬT LÍ 12 — CHƯƠNG II: KHÍ LÍ TƯỞNG (Bài 8–13 SGK KNTT) — GAS01–GAS05
    // =========================================================================
    {
      id: 'vl12_gas01', code: 'GAS01', shapeId: 'vl12_gas_01_kinetic_theory', modelKey: 'gas01_kinetic_theory',
      title: 'Mô hình động học phân tử khí & Áp suất khí (p = 2/3 μ E_đ)',
      shortLabel: '💨 GAS01: Động học phân tử & Áp suất khí (Bài 8 & 12)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch2', chapterIds: ['vl12_ch2'], lessonIds: ['VL12-B08', 'VL12-B12'],
      groupId: 'grp_vl12_gas', groupLabel: 'Chương II: Khí lí tưởng (Bài 8–13)',
      keywords: ['gas01', 'dong hoc phan tu', 'ap suat khi', 'v_rms', 'toc do can quan phuong', 'dong nang tinh tien', 'boltzmann', 'bai 8', 'bai 12'],
      icon: '💨', order: 601, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_gas02', code: 'GAS02', shapeId: 'vl12_gas_02_boyle_isotherm', modelKey: 'gas02_boyle_isotherm',
      title: 'Định luật Boyle — Quá trình đẳng nhiệt (pV = const, p–V & p–1/V)',
      shortLabel: '📉 GAS02: Định luật Boyle – Đẳng nhiệt (Bài 9)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch2', chapterIds: ['vl12_ch2'], lessonIds: ['VL12-B09'],
      groupId: 'grp_vl12_gas', groupLabel: 'Chương II: Khí lí tưởng (Bài 8–13)',
      keywords: ['gas02', 'boyle', 'dang nhiet', 'hypebol', 'xi lanh', 'ap ke', 'p v', 'p 1/v', 'bai 9'],
      icon: '📉', order: 602, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_gas03', code: 'GAS03', shapeId: 'vl12_gas_03_charles_isobar', modelKey: 'gas03_charles_isobar',
      title: 'Định luật Charles — Quá trình đẳng áp (V/T = const, −273 °C)',
      shortLabel: '🌡 GAS03: Định luật Charles – Đẳng áp (Bài 10)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch2', chapterIds: ['vl12_ch2'], lessonIds: ['VL12-B10'],
      groupId: 'grp_vl12_gas', groupLabel: 'Chương II: Khí lí tưởng (Bài 8–13)',
      keywords: ['gas03', 'charles', 'dang ap', 'do khong tuyet doi', '-273', 'v t', 'bai 10'],
      icon: '🌡', order: 603, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_gas04', code: 'GAS04', shapeId: 'vl12_gas_04_state_cycles_3axes', modelKey: 'gas04_state_cycles_3axes',
      title: 'Chu trình trạng thái khí trên ĐỒNG THỜI 3 hệ tọa độ (p–V, V–T, p–T)',
      shortLabel: '🔄 GAS04: Chu trình khí 3 hệ tọa độ (Bài 11 & 13)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch2', chapterIds: ['vl12_ch2'], lessonIds: ['VL12-B11', 'VL12-B13'],
      groupId: 'grp_vl12_gas', groupLabel: 'Chương II: Khí lí tưởng (Bài 8–13)',
      keywords: ['gas04', 'chu trinh khi', '3 he toa do', 'p v', 'v t', 'p t', 'clapeyron', 'phuong trinh trang thai', 'cong', 'hieu suat', 'bai 11', 'bai 13'],
      icon: '🔄', order: 604, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_gas05', code: 'GAS05', shapeId: 'vl12_gas_05_mercury_tube_bubble', modelKey: 'gas05_mercury_tube_bubble',
      title: 'Bài toán thực tiễn: Ống thủy ngân Hg, Bọt khí đáy hồ & Khinh khí cầu',
      shortLabel: '🧪 GAS05: Ống Hg, Bọt khí & Khinh khí cầu (Bài 9–13)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch2', chapterIds: ['vl12_ch2'], lessonIds: ['VL12-B09', 'VL12-B11', 'VL12-B13'],
      groupId: 'grp_vl12_gas', groupLabel: 'Chương II: Khí lí tưởng (Bài 8–13)',
      keywords: ['gas05', 'ong thuy ngan', 'bot khi', 'khinh khi cau', 'doc nguoc', 'nghieng ong', 'khoi luong rieng', 'bai 13'],
      icon: '🧪', order: 605, mainList: true, schemaVersion: 1, isSgkCore: true
    },

    // =========================================================================
    // VẬT LÍ 12 — CHƯƠNG III: TỪ TRƯỜNG (Bài 14–20 SGK KNTT) — MAG01–MAG07
    // =========================================================================
    {
      id: 'vl12_mag01', code: 'MAG01', shapeId: 'vl12_mag_01_field_lines_rhr', modelKey: 'mag01_field_lines_rhr',
      title: 'Từ trường, Đường sức từ (4 nguồn) & Quy tắc nắm tay phải',
      shortLabel: '🧭 MAG01: Đường sức từ & Nắm tay phải (Bài 14)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch3', chapterIds: ['vl12_ch3'], lessonIds: ['VL12-B14'],
      groupId: 'grp_vl12_mag', groupLabel: 'Chương III: Từ trường & Cảm ứng điện từ (Bài 14–20)',
      keywords: ['mag01', 'tu truong', 'duong suc tu', 'nam tay phai', 'nam cham', 'day thang', 'khung tron', 'ong day', 'solenoid', 'kim nam cham', 'bai 14'],
      icon: '🧭', order: 701, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_mag02', code: 'MAG02', shapeId: 'vl12_mag_02_lorentz_balance_rails', modelKey: 'mag02_lorentz_balance_rails',
      title: 'Lực từ F = BIl·sinα: Cân dòng điện (H.15.2), Thanh ray, Dây treo & Lorentz',
      shortLabel: '⚖ MAG02: Cân dòng điện, Ray, Dây treo & Lorentz (Bài 15)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch3', chapterIds: ['vl12_ch3'], lessonIds: ['VL12-B15', 'VL12-B20'],
      groupId: 'grp_vl12_mag', groupLabel: 'Chương III: Từ trường & Cảm ứng điện từ (Bài 14–20)',
      keywords: ['mag02', 'luc tu', 'can dong dien', 'ban tay trai', 'thanh truot', 'ray nghieng', 'day treo', 'lorentz', 'do b', 'bai 15', 'bai 20'],
      icon: '⚖', order: 702, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_mag03', code: 'MAG03', shapeId: 'vl12_mag_03_flux_cases', modelKey: 'mag03_flux_cases',
      title: '8 Tình huống CÓ / KHÔNG Biến thiên Từ thông & Suất điện động cảm ứng',
      shortLabel: '⚡ MAG03: 8 TH CÓ/KHÔNG Biến thiên Từ thông (Bài 16 ★)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch3', chapterIds: ['vl12_ch3'], lessonIds: ['VL12-B16'],
      groupId: 'grp_vl12_mag', groupLabel: 'Chương III: Từ trường & Cảm ứng điện từ (Bài 14–20)',
      keywords: ['mag03', 'tu thong', 'bien thien tu thong', 'quay khung', 'truc vuong goc', 'truc song song', 'tinh tien', 'nam cham lai gan ra xa', 'dien ke g', 'suat dien dong cam ung', 'bai 16'],
      icon: '⚡', order: 703, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_mag04', code: 'MAG04', shapeId: 'vl12_mag_04_faraday_lenz_rod', modelKey: 'mag04_faraday_lenz_rod',
      title: 'Định luật Lenz (4 bước), Thanh trượt MN (e_c = Bℓv) & Đồ thị B(t)→e_c(t)',
      shortLabel: '🧲 MAG04: Lenz, Thanh trượt & Đồ thị B(t) (Bài 16)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch3', chapterIds: ['vl12_ch3'], lessonIds: ['VL12-B16'],
      groupId: 'grp_vl12_mag', groupLabel: 'Chương III: Từ trường & Cảm ứng điện từ (Bài 14–20)',
      keywords: ['mag04', 'lenz', 'faraday', 'chieu dong dien cam ung', 'thanh dan mn', 'do thi b t', 'xung vuong', 'bai 16'],
      icon: '🧲', order: 704, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_mag05', code: 'MAG05', shapeId: 'vl12_mag_05_ac_generator', modelKey: 'mag05_ac_generator',
      title: 'Máy phát điện xoay chiều, Đồ thị Φ(t)–e(t) vuông pha & Giá trị hiệu dụng',
      shortLabel: '⚡ MAG05: Máy phát điện AC & Hiệu dụng (Bài 17)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch3', chapterIds: ['vl12_ch3'], lessonIds: ['VL12-B17'],
      groupId: 'grp_vl12_mag', groupLabel: 'Chương III: Từ trường & Cảm ứng điện từ (Bài 14–20)',
      keywords: ['mag05', 'may phat dien', 'xoay chieu', 'gia tri hieu dung', 'vuong pha', 'vanh khuyen', 'e0', 'i0', 'bai 17'],
      icon: '⚡', order: 705, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_mag06', code: 'MAG06', shapeId: 'vl12_mag_06_transformer_grid_apps', modelKey: 'mag06_transformer_grid_apps',
      title: 'Máy biến áp, Truyền tải điện năng 500 kV, Bếp từ & Đàn ghi-ta điện',
      shortLabel: '🔌 MAG06: Máy biến áp, Lưới 500 kV & Bếp từ (Bài 18)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch3', chapterIds: ['vl12_ch3'], lessonIds: ['VL12-B18'],
      groupId: 'grp_vl12_mag', groupLabel: 'Chương III: Từ trường & Cảm ứng điện từ (Bài 14–20)',
      keywords: ['mag06', 'may bien ap', 'tang ap', 'ha ap', 'truyen tai dien', 'hao phi', '500 kv', 'bep tu', 'foucault', 'ghita dien', 'bai 18'],
      icon: '🔌', order: 706, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_mag07', code: 'MAG07', shapeId: 'vl12_mag_07_em_field_maxwell', modelKey: 'mag07_em_field_maxwell',
      title: 'Hai luận điểm Điện từ trường Maxwell & Sóng điện từ (E ⊥ B ⊥ v)',
      shortLabel: '📡 MAG07: Điện từ trường & Sóng điện từ (Bài 19)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch3', chapterIds: ['vl12_ch3'], lessonIds: ['VL12-B19'],
      groupId: 'grp_vl12_mag', groupLabel: 'Chương III: Từ trường & Cảm ứng điện từ (Bài 14–20)',
      keywords: ['mag07', 'dien tu truong', 'maxwell', 'song dien tu', 'tam dien thuan', 'dien truong xoay', 'tu truong xoay', 'bai 19'],
      icon: '📡', order: 707, mainList: true, schemaVersion: 1, isSgkCore: true
    },

    // =========================================================================
    // VẬT LÍ 12 — CHƯƠNG IV: VẬT LÍ HẠT NHÂN (Bài 21–25 SGK KNTT) — NUC01–NUC04
    // =========================================================================
    {
      id: 'vl12_nuc01', code: 'NUC01', shapeId: 'vl12_nuc_01_rutherford_nucleus', modelKey: 'nuc01_rutherford_nucleus',
      title: 'Thí nghiệm tán xạ hạt α Rutherford & Xây dựng Cấu tạo hạt nhân ᴬ_Z X',
      shortLabel: '⚛ NUC01: Tán xạ Rutherford & Cấu tạo ᴬ_Z X (Bài 21)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch4', chapterIds: ['vl12_ch4'], lessonIds: ['VL12-B21'],
      groupId: 'grp_vl12_nuc', groupLabel: 'Chương IV: Vật lí hạt nhân (Bài 21–25)',
      keywords: ['nuc01', 'rutherford', 'tan xa alpha', 'hat nhan', 'proton', 'neutron', 'dong vi', 'ban kinh hat nhan', 'bai 21'],
      icon: '⚛', order: 801, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_nuc02', code: 'NUC02', shapeId: 'vl12_nuc_02_binding_energy_rxn', modelKey: 'nuc02_binding_energy_rxn',
      title: 'Độ hụt khối Δm, Đường cong E_lkr(A) (đỉnh ⁵⁶Fe) & Phản ứng hạt nhân',
      shortLabel: '⚖ NUC02: Độ hụt khối, E_lkr(A) & Phản ứng (Bài 22)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch4', chapterIds: ['vl12_ch4'], lessonIds: ['VL12-B22', 'VL12-B25'],
      groupId: 'grp_vl12_nuc', groupLabel: 'Chương IV: Vật lí hạt nhân (Bài 21–25)',
      keywords: ['nuc02', 'do hut khoi', 'nang luong lien ket', 'e lkr', 'fe 56', 'phan ung hat nhan', 'toa nang luong', 'thu nang luong', '931.5', 'bai 22'],
      icon: '⚖', order: 802, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_nuc03', code: 'NUC03', shapeId: 'vl12_nuc_03_radioactivity_rays', modelKey: 'nuc03_radioactivity_rays',
      title: 'Phóng xạ: Độ lệch & Đâm xuyên tia α, β, γ + Định luật N(t) & C-14',
      shortLabel: '☢ NUC03: Tia α, β, γ & Định luật phóng xạ (Bài 23)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch4', chapterIds: ['vl12_ch4'], lessonIds: ['VL12-B23', 'VL12-B25'],
      groupId: 'grp_vl12_nuc', groupLabel: 'Chương IV: Vật lí hạt nhân (Bài 21–25)',
      keywords: ['nuc03', 'phong xa', 'tia alpha', 'tia beta', 'tia gamma', 'dam xuyen', 'chu ki ban ra', 'cacbon 14', 'dinh tuoi', 'y hoc hat nhan', 'bai 23'],
      icon: '☢', order: 803, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl12_nuc04', code: 'NUC04', shapeId: 'vl12_nuc_04_fission_fusion_reactor', modelKey: 'nuc04_fission_fusion_reactor',
      title: 'Phân hạch dây chuyền (k), Thanh điều khiển lò, Nhiệt hạch & Điện hạt nhân',
      shortLabel: '🏭 NUC04: Dây chuyền k & Nhà máy điện HN (Bài 24)',
      subject: 'ly12', grades: [12], chapterId: 'vl12_ch4', chapterIds: ['vl12_ch4'], lessonIds: ['VL12-B24', 'VL12-B25'],
      groupId: 'grp_vl12_nuc', groupLabel: 'Chương IV: Vật lí hạt nhân (Bài 21–25)',
      keywords: ['nuc04', 'phan hach', 'nhiet hach', 'day chuyen', 'he so nhan neutron', 'thanh dieu khien', 'lo phan ung', 'dien hat nhan', 'u235', 'bai 24'],
      icon: '🏭', order: 804, mainList: true, schemaVersion: 1, isSgkCore: true
    },

    // =========================================================================
    // VẬT LÍ 10 — CHƯƠNG IV: NĂNG LƯỢNG, CÔNG, CÔNG SUẤT (BÀI 23 – BÀI 27)
    // =========================================================================
    {
      id: 'vl10_eng01', code: 'ENG01', shapeId: 'vl10_eng_01', modelKey: 'eng01_work',
      title: 'Bài 23: Năng lượng. Công cơ học (A = F·s·cos α)',
      shortLabel: '⚡ ENG01: Công cơ học A = F·s·cosα (Bài 23)',
      subject: 'ly10', grades: [10], chapterId: 'vl10_ch4', chapterIds: ['vl10_ch4'], lessonIds: ['VL10-B23'],
      groupId: 'grp_vl10_ch4', groupLabel: 'Chương IV: Năng lượng, Công, Công suất (Bài 23–27)',
      keywords: ['eng01', 'cong co hoc', 'nang luong', 'cong phat dong', 'cong can', 'bai 23'],
      icon: '⚡', order: 401, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl10_eng02', code: 'ENG02', shapeId: 'vl10_eng_02', modelKey: 'eng02_power',
      title: 'Bài 24: Công suất (P = A/t = F·v)',
      shortLabel: '⚡ ENG02: Công suất P = A/t = F·v (Bài 24)',
      subject: 'ly10', grades: [10], chapterId: 'vl10_ch4', chapterIds: ['vl10_ch4'], lessonIds: ['VL10-B24'],
      groupId: 'grp_vl10_ch4', groupLabel: 'Chương IV: Năng lượng, Công, Công suất (Bài 23–27)',
      keywords: ['eng02', 'cong suat', 'can cau', 'toc do', 'bai 24'],
      icon: '⚡', order: 402, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl10_eng03', code: 'ENG03', shapeId: 'vl10_eng_03', modelKey: 'eng03_ke_pe',
      title: 'Bài 25: Động năng & Thế năng trọng trường',
      shortLabel: '⚡ ENG03: Động năng Wđ & Thế năng Wt (Bài 25)',
      subject: 'ly10', grades: [10], chapterId: 'vl10_ch4', chapterIds: ['vl10_ch4'], lessonIds: ['VL10-B25'],
      groupId: 'grp_vl10_ch4', groupLabel: 'Chương IV: Năng lượng, Công, Công suất (Bài 23–27)',
      keywords: ['eng03', 'dong nang', 'the nang', 'moc the nang', 'dinh li dong nang', 'bai 25'],
      icon: '⚡', order: 403, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl10_eng04', code: 'ENG04', shapeId: 'vl10_eng_04', modelKey: 'eng04_mech_energy',
      title: 'Bài 26: Cơ năng & Định luật bảo toàn cơ năng',
      shortLabel: '⚡ ENG04: Bảo toàn cơ năng (Máng · Con lắc) (Bài 26)',
      subject: 'ly10', grades: [10], chapterId: 'vl10_ch4', chapterIds: ['vl10_ch4'], lessonIds: ['VL10-B26'],
      groupId: 'grp_vl10_ch4', groupLabel: 'Chương IV: Năng lượng, Công, Công suất (Bài 23–27)',
      keywords: ['eng04', 'co nang', 'bao toan co nang', 'mang truot', 'con lac don', 'vuong dinh', 'bai 26'],
      icon: '⚡', order: 404, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl10_eng05', code: 'ENG05', shapeId: 'vl10_eng_05', modelKey: 'eng05_efficiency',
      title: 'Bài 27: Hiệu suất & Dòng năng lượng (H = A_ích / A_tp)',
      shortLabel: '⚡ ENG05: Hiệu suất H = A_ích/A_tp (Bài 27)',
      subject: 'ly10', grades: [10], chapterId: 'vl10_ch4', chapterIds: ['vl10_ch4'], lessonIds: ['VL10-B27'],
      groupId: 'grp_vl10_ch4', groupLabel: 'Chương IV: Năng lượng, Công, Công suất (Bài 23–27)',
      keywords: ['eng05', 'hieu suat', 'hao phi', 'co ich', 'toan phan', 'mat phang nghieng', 'bai 27'],
      icon: '⚡', order: 405, mainList: true, schemaVersion: 1, isSgkCore: true
    },

    // =========================================================================
    // VẬT LÍ 10 — CHƯƠNG V: ĐỘNG LƯỢNG (BÀI 28 – BÀI 30)
    // =========================================================================
    {
      id: 'vl10_mom01', code: 'MOM01', shapeId: 'vl10_mom_01', modelKey: 'mom01_momentum_impulse',
      title: 'Bài 28: Động lượng & Xung lượng của lực (p = m·v, F·Δt = Δp)',
      shortLabel: '🎯 MOM01: Động lượng & Xung lượng (Bài 28)',
      subject: 'ly10', grades: [10], chapterId: 'vl10_ch5', chapterIds: ['vl10_ch5'], lessonIds: ['VL10-B28'],
      groupId: 'grp_vl10_ch5', groupLabel: 'Chương V: Động lượng (Bài 28–30)',
      keywords: ['mom01', 'dong luong', 'xung luong', 'bai 28'],
      icon: '🎯', order: 501, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl10_mom02', code: 'MOM02', shapeId: 'vl10_mom_02', modelKey: 'mom02_conservation',
      title: 'Bài 29: Định luật bảo toàn động lượng (Va chạm & Phản lực)',
      shortLabel: '🎯 MOM02: Bảo toàn động lượng (Bài 29)',
      subject: 'ly10', grades: [10], chapterId: 'vl10_ch5', chapterIds: ['vl10_ch5'], lessonIds: ['VL10-B29'],
      groupId: 'grp_vl10_ch5', groupLabel: 'Chương V: Động lượng (Bài 28–30)',
      keywords: ['mom02', 'bao toan dong luong', 'va cham mem', 'va cham dan hoi', 'phan luc', 'sung giat', 'bai 29'],
      icon: '🎯', order: 502, mainList: true, schemaVersion: 1, isSgkCore: true
    },
    {
      id: 'vl10_mom03', code: 'MOM03', shapeId: 'vl10_mom_03', modelKey: 'mom03_airtrack_lab',
      title: 'Bài 30: Thực hành Đệm khí & Cổng quang điện đo động lượng',
      shortLabel: '🔬 MOM03: Thí nghiệm đệm khí (Bài 30)',
      subject: 'ly10', grades: [10], chapterId: 'vl10_ch5', chapterIds: ['vl10_ch5'], lessonIds: ['VL10-B30'],
      groupId: 'grp_vl10_ch5', groupLabel: 'Chương V: Động lượng (Bài 28–30)',
      keywords: ['mom03', 'dem khi', 'cong quang dien', 'thuc hanh', 'bai 30'],
      icon: '🔬', order: 503, mainList: true, schemaVersion: 1, isSgkCore: true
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
