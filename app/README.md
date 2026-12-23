# costeffective.cv: web chạy cục bộ

Ứng dụng web SSR + JSON API chạy bằng **Node.js thuần, không cần cài package**. Xem tổng quan tại [README gốc](../README.md).

## Đang chạy

- URL: **<http://127.0.0.1:8787>**
- Port/host đổi được bằng biến môi trường `PORT`, `HOST`.
- Tài khoản demo: `demo@costeffective.cv` / `Demo@123`
- Tài khoản admin: `admin@costeffective.cv` / `Admin@123` tại <http://127.0.0.1:8787/admin/login>
- OTP khi đăng ký mới được hiện ngay trên toast và tự điền vào form (môi trường cục bộ không gửi email thật).

![Trang chủ](screenshots/home-520.png)

## Khởi chạy lại

```powershell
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

## Luồng hoạt động

- **SSR + API JSON**: trang do Node render HTML; JavaScript gọi các endpoint cùng origin như `/api/me`, `/auth/*`, `/api/deals*`, `/api/price-history*`, `/api/generate-affiliate-link`, `/dua-top/api/data`, voucher feeds, `/yt/request-conversion` → `/yt/check-status`, `/fashion/convert`, `/ma30/api/get-link`.
- **Đăng nhập/đăng ký email**: mật khẩu scrypt, session cookie ký HMAC HttpOnly, OTP demo 6 số, giới hạn 10 phút; đăng xuất/xoá tài khoản thật.
- **Voucher/conversion**: job trạng thái `pending → processing → complete`; sync convert một-shot; `/ma30` trả link `/deal/demo30`; short link `/deal/:slug` redirect.
- **Tích điểm**: khách xem preview; sau đăng nhập `tracking_user_id` gắn với user, sao chép/mở link được; link affiliate dùng `/deal/<10 ký tự>`.
- **Lịch sử giá**: tạo dữ liệu 30/90/180 ngày (hoặc qua `PRICE_HISTORY_UPSTREAM` nếu cấu hình), SVG chart vẽ phía client, lịch sử localStorage, tạo link Shopee.
- **Săn Deal**: feed lọc/tìm kiếm, like/bookmark theo cookie khách hoặc user, comment (yêu cầu đăng nhập), tạo/sửa/xoá/ghim qua API; ảnh minh hoạ SVG sinh phía server.
- **Đổi quà & tích luỹ**: trừ điểm, ghi lịch sử, tạo thông báo.
- **Thông báo**: đọc/đánh dấu đã đọc, click điều hướng; **Đua Top**: đủ top 10, thưởng, `my_standing` theo user; **Đăng ký referral**: cookie `ce_ref`, gắn người mời khi tạo tài khoản.
- **Admin**: form đăng nhập và dashboard thống kê cơ bản.

## Lưu ý môi trường cục bộ

- Voucher, conversion, giá, ảnh, feed deal, leaderboard dùng **dữ liệu seed cục bộ**; không gọi Shopee/Affiliate thật.
- Không có Google/Apple OAuth thật, push FCM/APNs, native Android/iOS shell hay email SMTP.

## Kiểm thử

Server phải đang chạy. Test dùng dữ liệu trong `app/data/store.json` nên có thể làm thay đổi điểm/đơn/comment demo; reset store nếu muốn trạng thái sạch.

```powershell
node app\smoke-test.mjs   # 88 check HTTP/API + trang
node app\ui-smoke.mjs     # 21 check UI bằng Chrome headless qua CDP
```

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
