# Job Dashboard

Dashboard hiển thị danh sách việc làm, lấy dữ liệu trực tiếp từ Google Sheet (dạng CSV export).

## Chạy local

```bash
npm install
npm run dev
```

Mở http://localhost:5173

## Chạy Test env

```bash
npm run dev:test
```

Test env set sẵn env flags để:
- Bỏ qua cache `localStorage` theo giờ
- Tự tải lại dữ liệu Google Sheet mỗi 10 giây

Mở URL Vite in ra trong terminal (thường là http://localhost:5173). Sau khi sửa sheet, chờ khoảng 10 giây hoặc bấm **"Làm mới dữ liệu"** để kiểm tra ngay.

## Cấu hình sheet

Mặc định app đọc từ sheet:
- Sheet ID: `1VP3TINk_jwojPJMoG1G6-kPGW0NrFPMc6LAVUJtP5fk`
- GID: `1315453280`

Sheet phải được share ở chế độ **"Anyone with the link" (Viewer)** thì fetch CSV mới hoạt động (không cần đăng nhập).

Muốn đổi sang sheet khác: copy `.env.example` thành `.env` rồi sửa `VITE_SHEET_ID` / `VITE_SHEET_GID`.

## Cấu trúc

- `src/app/App.tsx` — layout dashboard chính (filter tỉnh thành + sort)
- `src/features/jobs/types/job.ts` — định nghĩa kiểu dữ liệu `Job`
- `src/features/jobs/lib/parseJobs.ts` — parse CSV thô thành `Job[]` (map theo tên cột tiếng Nhật, không phụ thuộc thứ tự cột)
- `src/features/jobs/lib/fetchHyperlinks.ts` — lấy hyperlink PDF thật qua Google Sheets API (hỗ trợ cả link thủ công lẫn công thức `=HYPERLINK()`)
- `src/features/jobs/hooks/useJobs.ts` — fetch CSV + hyperlink + cache theo giờ + quản lý loading/error state
- `src/features/jobs/components/JobCard.tsx` — card hiển thị 1 job
- `docs/PROJECT_STRUCTURE.md` — bản đồ source tree và hướng dẫn "sửa gì ở đâu"

## Giới hạn hiện tại

- Chưa có search theo tên/từ khóa tự do (mới có filter theo tỉnh thành)
- `salary` giữ nguyên dạng text, chưa parse thành số để sort/filter theo khoảng lương
- Đã gỡ bỏ tính năng tự nhận diện "category" (VD "NHÀ HÀNG") từng có ở bản đầu — heuristic cũ không đáng tin cậy (dòng job data thưa dễ bị hiểu nhầm là category, làm sai lệch dữ liệu các job phía sau), nên đã bỏ hẳn thay vì vá

## Feature: Highlight theo status + nút Share (link PDF)

- Status `Stop` → card viền/nền đỏ
- Status `募集` → card viền/nền xanh lá, **và job này được ưu tiên lên đầu danh sách**
- Nút **Share** trên mỗi card: copy link vào clipboard
  - Nếu lấy được hyperlink PDF thật (gắn trên tên công ty trong sheet) → copy đúng link đó
  - Nếu chưa cấu hình API key hoặc lấy lỗi → tự động fallback sang link nhảy thẳng tới dòng đó trong Google Sheet, nút sẽ hiện chữ "Share (link sheet)". Mở Console (F12) sẽ thấy cảnh báo rõ ràng nếu đang ở trạng thái fallback do thiếu API key.

### Cấu hình để Share lấy được link PDF thật

CSV export **không** chứa hyperlink (Google tự lược bỏ), nên cần thêm Google Sheets API:

1. Vào https://console.cloud.google.com/ → tạo/chọn project
2. APIs & Services → Library → enable **"Google Sheets API"**
3. APIs & Services → Credentials → Create API Key
4. Restrict key: API restrictions → chỉ chọn Google Sheets API (và nên giới hạn thêm HTTP referrer là domain/localhost của bạn)
5. Copy `.env.example` thành `.env`, điền vào `VITE_GOOGLE_API_KEY=...`
6. Restart `npm run dev`

Không có key vẫn dùng app bình thường — chỉ riêng nút Share sẽ dùng link dự phòng thay vì link PDF thật.

## Feature: Tìm kiếm theo tỉnh thành

Dropdown ở đầu trang, danh sách tỉnh thành lấy **động** từ chính dữ liệu đang có (không hardcode), nên luôn khớp thực tế trong sheet.

## Feature: メモ hiển thị dạng label

Nội dung cột メモ được tách theo dấu 、, ・, /, ; thành các badge nhỏ riêng biệt thay vì 1 đoạn text dài.

## Bảo mật: ẩn tên công ty

- Tên hiển thị trên mỗi card giờ là **経営形** (loại hình kinh doanh, VD "ラーメン") thay vì tên công ty thật
- Tên công ty (`companyName`) vẫn được giữ trong dữ liệu nội bộ (dùng để khớp hyperlink PDF cho nút Share) nhưng **không render ra UI** ở bất kỳ đâu

## Feature: Cache dữ liệu theo giờ

Dữ liệu chỉ fetch thật từ Google Sheets **1 lần/giờ** (đúng lúc sang mốc giờ mới, VD 14:00 → 15:00). Trong cùng 1 giờ, mọi lần reload đều đọc từ cache lưu ở `localStorage` (nhanh, không tốn quota API). Tab đang mở sẵn không tự đổi dữ liệu giữa chừng — chỉ cập nhật khi user đó reload trang sau khi đã sang giờ mới. Nút "Thử lại" khi lỗi luôn fetch thật, bỏ qua cache.

Riêng Test env (`npm run dev:test`) tắt cache và bật auto-refresh theo `VITE_JOBS_POLL_INTERVAL_MS`, nên phù hợp để kiểm tra thay đổi sheet gần realtime.

## Các field/cột đã đổi so với bản đầu

- `国外` → đổi thành **`技能2号`**, giá trị `あり`/`なし` (field `technicalSkill2` trong code)
- Thêm cột **`優先度`** (3 trạng thái 🔴急募 / ⭐おすすめ / ⚪通常) → hiển thị ngay dưới title, đồng thời dùng để sort ưu tiên trong danh sách (sau khi đã ưu tiên status `募集`)
- Cột `経営形態` thực ra tên thật trong sheet là **`経営形`** (không có 態) — đã map đúng
- Cột **`Mã`** hiển thị thành badge đỏ trước `経営形`; parser map theo tên header nên việc chèn cột C không làm lệch các cột khác
