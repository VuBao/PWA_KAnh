# Project Structure

Mục tiêu của cây thư mục này là để kỹ sư mới nhìn vào biết ngay phần nào cần sửa, không phải lần theo nhiều folder rời rạc.

## Top-level

- `src/` - source React/Vite runtime.
- `src/app/` - app shell/layout cấp ứng dụng.
- `src/features/` - business features. Mỗi feature tự chứa UI, hook, parser/service và type riêng.
- `public/` - static assets được serve trực tiếp từ root URL, ví dụ `/logo.png`.
- `gas-scripts/` - Google Apps Script hỗ trợ thao tác ngoài frontend.
- `docs/` - tài liệu kỹ thuật cho kỹ sư.
- `dist/`, `dev-dist/`, `node_modules/`, `.vite/`, `.netlify/` - generated/local output, không commit.

## Jobs feature

`src/features/jobs/` chứa toàn bộ logic dashboard việc làm:

- `components/JobCard.tsx` - UI cho một job card.
- `hooks/useJobs.ts` - fetch Google Sheet CSV, fetch PDF hyperlinks, cache theo giờ, test polling.
- `lib/parseJobs.ts` - parse CSV thành `Job[]`, map header tiếng Nhật sang field nội bộ.
- `lib/fetchHyperlinks.ts` - đọc hyperlink PDF từ Google Sheets API.
- `types/job.ts` - contract dữ liệu `Job`.

## Where to fix

- Muốn đổi cách đọc/map cột Google Sheet: sửa `src/features/jobs/lib/parseJobs.ts`.
- Muốn đổi fetch/cache/realtime/test env: sửa `src/features/jobs/hooks/useJobs.ts`.
- Muốn đổi UI từng card, màu badge, nút Share/Preview: sửa `src/features/jobs/components/JobCard.tsx`.
- Muốn đổi filter/sort/layout danh sách: sửa `src/app/App.tsx`.
- Muốn đổi PWA/service worker update: sửa `src/main.tsx` và `vite.config.ts`.
- Muốn đổi domain/build/deploy Netlify: sửa `netlify.toml`.

## Root config files

Các file config như `package.json`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `tsconfig*.json`, `netlify.toml` được giữ ở root vì các tool tương ứng tự tìm ở vị trí này. Không nên move chúng vào folder khác nếu không có lý do mạnh, vì sẽ làm tăng cấu hình phụ và rủi ro deploy.
