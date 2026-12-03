# Module Học Rubik 3×3 — NKPdf Web/PWA

Tài liệu kỹ thuật & hướng dẫn vận hành cho module **Học Rubik** tích hợp trong **NKPdf 2.9 Web/PWA**.

## 1. Thông tin nền (Phase 0)
- **Repo triển khai**: `https://github.com/thienngoc89/nkpdf-ipad` (source trong `nkpdf_dev/ipad_pwa/`)
- **Nhánh tính năng**: `feature/rubik-learning-tab`
- **Commit nền**: `2f9e668dd7d8bd1d36be0819064a6192e05cd894`
- **Thư viện lõi**: `cubing@0.66.1` (đóng gói offline qua `esbuild` vào `rubik/dist/`)
- **Tác giả NKPdf**: Nguyễn Đức Hiền & Trần Văn Thiện Ngọc

## 2. Quy ước hệ màu & tư thế (Frame / Color Scheme)
- **Tuyến học chuẩn**: Cross Trắng ở mặt dưới (**D = White**), mặt trên Vàng (**U = Yellow**), mặt trước Xanh lá (**F = Green**), mặt sau Xanh dương (**B = Blue**), mặt phải Cam (**R = Orange**), mặt trái Đỏ (**L = Red**).
- Hệ màu này tương ứng chính xác phép quay chuẩn `z2` từ hệ WCA mặc định (U=White, D=Yellow, F=Green, B=Blue, R=Red, L=Orange), đảm bảo **SO(3) hợp lệ 100%** (không tạo ảnh gương).
- Khi người học hoặc thuật toán thực hiện xoay cả khối (`x`, `y`, `z`), frame tâm được theo dõi chính xác trong `KPattern.patternData.CENTERS`.

## 3. Kiến trúc tích hợp NKPdf
- **Host container**: `#RubikWorkspace` chứa `<iframe id="rubik-frame">` trỏ tới `./rubik/index.html` (lazy-load khi mở lần đầu).
- **Điều phối**: Biến `activeWorkspace = "document" | "rubik"` tách biệt hoàn toàn với `state.mode = "pdf" | "board"`.
- **Bridge**: `postMessage` có namespace `nkpdf:v1:*` và `rubik:v1:*`, kiểm tra `event.origin` và `event.source`.
- **Service Worker**: Giữ một SW duy nhất tại `./sw.js`, thêm danh sách asset của `./rubik/` và navigation fallback riêng cho `./rubik/index.html` để không trả nhầm `index.html` của NKPdf vào iframe.

## 4. Lệnh phát triển & kiểm thử
```bash
cd nkpdf_dev/ipad_pwa/rubik
npm install
npm run build   # Đóng gói cubing.js vào dist/
npm test        # Chạy unit tests (engine, content, integration)
```

## 5. Rollback
- **Feature flag**: Đặt `window.NKPDF_ENABLE_RUBIK = false` (hoặc `?norubik=1`) để ẩn toàn bộ nút vào Học Rubik mà không ảnh hưởng PDF/Bảng và không xóa tiến độ đã lưu.
- **Git revert**: Các phase được commit tách biệt; có thể `git revert` từng commit hoặc xóa thư mục `rubik/` và revert phần tích hợp trong `index.html`, `app.js`, `styles.css`, `sw.js`.
