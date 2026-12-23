# costeffective.cv — web chạy cục bộ

Bản clone chức năng dựng từ hồ sơ dịch ngược trong [README gốc](../README.md). Chạy bằng **Node.js thuần, không cần cài package**.

## Đang chạy

- URL: **<http://127.0.0.1:8787>**
- Port/host đổi được bằng biến môi trường `PORT`, `HOST`.
- Tài khoản demo: `demo@costeffective.cv` / `Demo@123`
- Tài khoản admin: `admin@costeffective.cv` / `Admin@123` tại <http://127.0.0.1:8787/admin/login>
- OTP khi đăng ký mới được hiện ngay trên toast và tự điền vào form (bản clone không gửi email thật).

![Trang chủ clone](screenshots/home-520.png)

## Khởi chạy lại

```powershell
cd "C:\Users\chanh\Downloads\ganma clone"
node app\server.mjs
```

- Dữ liệu demo lưu ở `app/data/store.json`; secret ký cookie ở `app/data/.session-secret` (tự sinh, không commit).
- Muốn reset dữ liệu demo về ban đầu: dừng server, xoá `app/data/store.json`, chạy lại; hoặc PowerShell:

```powershell
$env:RESET_STORE='1'; node app\server.mjs
```

## Trang đã có

| Nhóm | Route |
|---|---|
| Hub / tài khoản | `/`, `/ca-nhan`, `/thong-bao`, `/gioi-thieu`, `/hang-thanh-vien`, `/doi-qua`, `/thong-ke`, `/xoa-tai-khoan` |
| Công cụ | `/tich-diem`, `/lich-su-gia`, `/dong-ho`, `/ma-giam-gia` |
| Săn Deal | `/san-deal` (tab, tìm kiếm, like, lưu, bình luận, đăng bài) |
| Đua Top | `/dua-top` (top 10, thưởng, countdown, thành tích cá nhân) |
| Voucher | `/yt`, `/yt_lz`, `/zalo`, `/ma25`, `/ma-25`, `/fashion`, `/thoi-trang`, `/fb`, `/ig`, `/ma30`, `/ma-30` |
| Phụ | `/meo`, `/chinh-sach-bao-mat`, `/tai-app`, `/tham-gia-zalo`, `/admin/login`, `/admin`, `/deal/:slug` |

## Luồng hoạt động thật trong bản clone

- **SSR + API JSON**: trang do Node render HTML; JavaScript gọi các endpoint cùng origin như `/api/me`, `/auth/*`, `/api/deals*`, `/api/price-history*`, `/api/generate-affiliate-link`, `/dua-top/api/data`, voucher feeds, `/yt/request-conversion` → `/yt/check-status`, `/fashion/convert`, `/ma30/api/get-link`.
- **Đăng nhập/đăng ký email**: mật khẩu scrypt, session cookie ký HMAC HttpOnly, OTP demo 6 số, giới hạn 10 phút; đăng xuất/xoá tài khoản thật.
- **Voucher/conversion**: job giả lập trạng thái `pending → processing → complete`; sync convert một-shot; `/ma30` trả link `/deal/demo30`; short link `/deal/:slug` redirect.
- **Tích điểm**: khách xem preview; sau đăng nhập `tracking_user_id` gắn với user, sao chép/mở link được; link affiliate dùng `/deal/<10 ký tự>`.
- **Lịch sử giá**: tạo dữ liệu minh hoạ 30/90/180 ngày, SVG chart vẽ phía client, lịch sử localStorage, tạo link Shopee.
- **Săn Deal**: feed lọc/tìm kiếm, like/bookmark theo cookie khách hoặc user, comment (yêu cầu đăng nhập), tạo/sửa/xoá/ghim qua API; ảnh minh hoạ SVG sinh phía server.
- **Đổi quà & tích luỹ**: phần **tự thiết kế cho clone** vì bản gốc chỉ lộ màn khách — trừ điểm, ghi lịch sử, tạo thông báo.
- **Thông báo**: đọc/đánh dấu đã đọc, click điều hướng; **Đua Top**: đủ top 10, thưởng, `my_standing` theo user; **Đăng ký referral**: cookie `gm_ref`, gắn người mời khi tạo tài khoản.
- **Admin**: form đăng nhập và dashboard thống kê cơ bản.

## Phần mô phỏng / khác bản gốc có chủ đích

- Voucher, conversion, giá, ảnh, feed deal, leaderboard là **dữ liệu seed cục bộ**; không gọi Shopee/Affiliate thật. Link YouTube/Shopee khi bấm có thể mở trang ngoài.
- Không có Google/Apple OAuth thật, push FCM/APNs, native Android/iOS shell hay email SMTP; đây là bản web clone.
- `/doi-qua`, `/thong-ke` là phần tự thiết kế theo blueprint; các trang gốc khác bám field/hành vi đã quan sát.
- CSS/hiệu ứng được viết mới lấy cảm hứng từ Ganma, không sao chép pixel-perfect; logo tự vẽ làm nhận diện cho bản clone.

## Kiểm thử

Server phải đang chạy. Test dùng dữ liệu thật trong `app/data/store.json` nên có thể làm thay đổi điểm/đơn/comment demo; reset store nếu muốn trạng thái sạch.

```powershell
node app\smoke-test.mjs   # 88 check HTTP/API + trang
node app\ui-smoke.mjs     # 21 check UI bằng Chrome headless qua CDP
```

Kết quả lần chạy gần nhất: **88/88 API/page checks** và **21/21 UI checks** đạt; không có exception JavaScript chưa bắt trong các luồng được kiểm.

## Mã nguồn

| File | Vai trò |
|---|---|
| `app/server.mjs` | HTTP server, định tuyến trang + API, session, conversion, deal, leaderboard, admin |
| `app/lib/store.mjs` | Seed dữ liệu, ghi store JSON, mật khẩu, hạng, tiện ích |
| `app/lib/layout.mjs` | Layout, header, auth sheet, drawer, bottom nav |
| `app/lib/pages.mjs` | Template các trang |
| `app/public/style.css` | Giao diện responsive mobile-first |
| `app/public/app.js` | Auth modal, logout, toast, thông báo, đổi quà, copy, countdown |
| `app/public/landing.js` | Logic voucher/convert/claim và lịch sử |
| `app/public/points.js`, `price.js`, `deals.js`, `clock.js` | Logic từng công cụ |
| `app/smoke-test.mjs`, `ui-smoke.mjs` | Kiểm thử API và UI |
