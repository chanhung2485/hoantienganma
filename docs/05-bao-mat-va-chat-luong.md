# 05 — Bảo mật, độ tin cậy và lỗi quan sát được

Đây là đánh giá **black-box + đọc JavaScript công khai**, không phải pentest đầy đủ. Mọi ý “có thể khai thác” đều cần kiểm chứng thêm; phần lớn kết luận dưới đây là quan sát trực tiếp.

## 1. Điểm mạnh đã quan sát

- **Session HttpOnly, ký phía server**: JS không đọc được cookie `session`; đã bỏ hẳn JWT/localStorage auth.
- **OAuth có state + nonce**: Google session state riêng; Apple state JWT có nonce/next/created + cookie `ganma_apple_flow` 600 s, `HttpOnly; SameSite=None; Secure` (cần thiết cho form_post).
- **Kiểm tra Origin/Referer cho POST auth/admin**: request thiếu/sai Origin trả 403 trước khi xử lý; giảm CSRF cho login/OTP/reset/xoá tài khoản.
- **Allowlist `next` nội bộ**: client chặn `//`, yêu cầu bắt đầu `/` (logout còn chặn `\`); backend cũng phải kiểm tra lại (chưa probe open redirect trực tiếp).
- **Escape tương đối nhất quán**: home/user/deal/comment/notification escape text; URL ảnh phần lớn lọc scheme http/https hoặc https; nhiều query gọi API dùng `encodeURIComponent`/`URLSearchParams`.
- **Rate limit ở admin login có giao diện xử lý**: 429 + `Retry-After`; bước OTP 6 số; client ẩn dữ liệu admin khi trang vào BFCache.
- **Mật khẩu có policy phía server**: probe xác nhận server từ chối mật khẩu thiếu lớp ký tự, không chỉ client.
- **Không có secret backend trong bundle**: chỉ Google OAuth client ID, Apple client ID/redirect; affiliate ID lộ qua redirect là bình thường.

## 2. Cookie, storage và quyền riêng tư

| Quan sát | Rủi ro/hệ quả |
|---|---|
| `session` trong probe không có `Secure` (chỉ `HttpOnly; SameSite=Lax`) | Thiếu hardening; HSTS 1 ngày giảm nguy cơ downgrade nhưng không thay thế cờ Secure. Cần kiểm tra lại khi đã login vì cookie cấp lúc đăng nhập có thể khác |
| HSTS `max-age=86400`, không `includeSubDomains`/`preload` | Cửa sổ downgrade lớn hơn chuẩn khuyến nghị; subdomain như `deal.ganma.vn` không được HSTS bảo vệ trừ khi tự set (curl cho thấy deal.ganma.vn không có HSTS) |
| `ganma_did` sống ~10 năm, ghi bởi JS, gửi native như `device_id` | Định danh thiết bị lâu dài, có thể theo dõi xuyên phiên; JS đọc được; UUID tạo từ `Math.random()` không phải CSPRNG |
| `ganma_ref` ghi cookie bằng nối chuỗi, `max-age=86400`, **không encode/validate** | Query `ref` chứa `;`, khoảng trắng… có thể chèn thuộc tính cookie khác; rủi ro chủ yếu phía người nhận link (cookie injection) và logic referral |
| Số dư bị che `********` nhưng giá trị thật ở `data-real` | Không phải kiểm soát bí mật; chỉ chống nhìn trộm |
| Lịch sử giá/tích điểm/deal tab lưu localStorage/sessionStorage không mã hoá | Người dùng chung máy hoặc XSS đọc được URL sản phẩm, tên, giá, link affiliate; không chứa token phiên |
| Thông báo `n.url` được gán trực tiếp `location.href` nếu khác rỗng | Nếu kẻ tấn công ghi được URL thông báo (admin/DB), có thể open redirect hoặc `javascript:`; client không allowlist scheme/host |
| Avatar/URL từ Google, ảnh Shopee, YouTube iframe, Google Fonts/GSI | Request ra bên thứ ba lộ IP/Referer (theo Referrer-Policy); là bề mặt supply-chain thông thường |

## 3. Xác thực, CSRF, enumeration

- **User enumeration**: `POST /auth/login` với email chưa đăng ký trả `Email chưa được đăng ký hoặc tài khoản dùng đăng nhập Google`. Khi email tồn tại, thông báo sẽ khác (chưa probe do không có credential). Kẻ tấn công có thể dò email hợp lệ; chưa kiểm tra rate limit login.
- **OTP**: thông báo lỗi gộp “không hợp lệ, đã hết hạn hoặc không thể sử dụng” (tốt, không lộ lý do). Chưa xác minh giới hạn thử OTP, thời hạn, one-time enforcement, rate limit theo email/IP.
- **Origin check chưa đủ nếu triển khai lỏng**: cần xác minh backend so khớp chính xác scheme+host, xử lý `Origin: null`, không chỉ `Referer` substring. Quan sát `https://example.com` bị 403, `https://ganma.vn` qua. Các API mutation không phải auth (`/api/deals/like|bookmark|comments|create|update-phone`) không thấy cổng Origin trong probe và phụ thuộc `SameSite=Lax`; cross-site form POST thường không gửi cookie Lax, nhưng top-level GET navigation và subdomain tin cậy vẫn có thể.
- **Referral/device**: `ganma_did` do client tự sinh và sửa được; cookie `ganma_ref` sửa được. Backend cần kiểm tra trùng/khống chế và đối chiếu thiết bị thật; không thể chống gian lận chỉ dựa vào hai cookie này.
- **Password reset**: client không kiểm policy nhưng server có; chưa biết có vô hiệu hoá session cũ sau đổi mật khẩu hay không.
- **Native token**: `/api/auth/*-native` nhận `id_token` từ app; cần xác minh audience/issuer/chữ ký/nonce. Probe chưa gửi token hợp lệ nên chưa xác nhận.
- **Admin**: có user/pass + OTP 6 số, 429; chưa xem cookie admin flags/role policy hay endpoint sau login. `session_expired` cho thấy có timeout phiên admin.

## 4. XSS và xử lý nội dung không tin cậy

- **Điểm cần kiểm tra nhất:** `/tich-diem` `showError(msg)` nội suy `cleanMsg` (từ `data.error` server hoặc câu do client tạo) vào `innerHTML` sau khi chỉ `.replace(/^[⚠️❌❗\s]+/,"")`. Nếu backend phản chiếu URL/input vào `error`, có thể HTML injection. Chưa tìm được payload thực tế từ probe.
- `/yt` `showError` tương tự: `cleanMsg` server error đưa trực tiếp vào `innerHTML`; các lỗi quan sát là chuỗi cố định.
- Caption deal được escape trước khi linkify/chèn chip mã; comment/notification/user name đều escape trong các renderer đã đọc. Tuy nhiên regex linkify/chip mã có bề mặt lớn, cần test XSS khi clone (URL `javascript:`, mã chứa HTML, caption nhiều link).
- `user-ranks.js` `safeAvatarUrl` chỉ nhận `http(s)` hoặc bắt đầu `/`; `data:` không qua cho avatar; phía tích điểm chấp nhận data URI `image/*` cho `product_image` nhưng đưa vào `<img src>` (data SVG có thể chứa script trong một số ngữ cảnh; cần kiểm tra CSP).
- **Không có CSP** trên HTML/API chính; nếu có một điểm injection, inline script/event handler không bị chặn. Inline script/CSS dày đặc khiến thêm CSP phải dùng nonce/hash.

## 5. Cấu hình HTTP và thông tin lộ

- Thiếu CSP, Permissions-Policy, COOP/COEP; `X-Frame-Options: SAMEORIGIN` và `frame-ancestors` không có CSP.
- `Server: nginx`, `X-Powered-By: Express` (deal.ganma.vn), thông báo FastAPI/Pydantic giúp fingerprint stack.
- Static version bằng query không được server phân biệt; ETag/Last-Modified cho phép fingerprint nội dung. Không có cache-control dài hạn cho JS/CSS; hiệu năng tải lại phụ thuộc validator/service worker.
- Ảnh deal `immutable` + `ETag:"<id>"`: nếu nội dung bài được sửa ảnh tại cùng ID, cache 30 ngày có thể trả ảnh cũ cho tới khi đổi URL; cần xác minh edit có đổi ID ảnh không.
- Response job YT trả thêm `shopee_url` (client không đọc) và `points_estimated` (chỉ dùng khi có `cashback_link`); lộ affiliate link/sub_id cho client là bình thường.
- `GET /api/me`, `/api/notifications` no-store; nhiều API khác không có `Cache-Control`, dựa vào fetch mặc định; có thể bị cache trung gian nếu cấu hình CDN sai.

## 6. Lỗi/logic lệch pha đáng chú ý

| Mức | Vị trí | Quan sát |
|---|---|---|
| Cao (luồng) | `/fb` | Nút disable theo `soldOutAll` nhưng `startConversion` và auto-convert không kiểm `soldOutAll`; người dùng vẫn gửi convert khi hết mã |
| Cao (poll) | `/yt`, `/yt_lz`, `/zalo` | `setInterval` 1 s chồng request nếu mạng chậm; timeout 45 s chỉ bắt đầu khi thấy `processing`; lỗi mạng tiếp tục poll vô hạn; `complete` thắng timeout |
| Trung bình | `/zalo`, alias | Nhánh engine đổi/thiếu `youtube_link` return trước `clearInterval` → poll có thể còn chạy |
| Trung bình | `/san-deal` | Like/bookmark cập nhật lạc quan, không rollback/không chặn in-flight; click đúp có thể đua request |
| Trung bình | `/san-deal` | Feed tìm kiếm server chỉ nối thêm, không thay thế; đổi tab có thể còn `data-search-result` cũ |
| Thấp | `/dua-top` | Chọn tháng nhanh không abort/version → response cũ ghi đè tháng mới; countdown hết ở phase racing không reload; `upcomingRetryCount` không reset |
| Thấp | `/tich-diem` | Không kiểm `response.ok`; `showError` dùng innerHTML; cache khôi phục có thể giữ dữ liệu khách đến khi bấm mới |
| Thấp | `/lich-su-gia` | Restore cache cập nhật `.pill-tab` nhưng HTML dùng `.chart-pill-tab` → active pill không đồng bộ |
| Thấp | `/ma-giam-gia` | Poll 30 s không chạy ngay; `#filterBar` thiếu nên filter code không hoạt động trên snapshot |
| Thấp | Home | Literal `{price_history_hide}` chưa render; `/doi-qua` link tới `/dieu-khoan-dich-vu` 404 |
| Thấp | Cache/version | `sw.js` trỏ `app_transitions.js?v=86` còn trang dùng v=92/v=88; server trả cùng nội dung nên chưa lỗi |

## 7. Hiệu năng và bảo trì frontend

- HTML `san-deal` ~425 KB với 60 card trùng lặp (45 deal); nhiều SVG/CSS inline.
- Auth modal ~17,5 KB lặp lại trên gần như mọi trang; 3 landing async và 3 landing sync copy cùng logic.
- Không minify HTML/CSS/JS người viết; JS tĩnh đã minify nhẹ; không source map.
- Không framework/bundler nghĩa là deploy file trực tiếp, nhưng khó tái sử dụng/kiểm thử; trùng lặp tên key storage tiềm ẩn (`ma25` alias).
- Ảnh deal lazy load, phục vụ qua API và cache dài → tốt; `Content-Length` ảnh 192 KB cho một ảnh JPEG.

## 8. Ghi chú về các probe làm thay đổi dữ liệu nhỏ

Các thao tác thử nghiệm trên production gồm:

- Một job `/yt/request-conversion` cho sản phẩm Shopee 42072771309 (job UUID `4c356617-b6a1-462d-bd33-2bb650190dc5`), hoàn tất vài giây sau.
- Một GET `/api/price-history` thật cho cùng sản phẩm (days=30) và một POST `/api/price-history/convert`.
- Một POST like và một POST bookmark ẩn danh cho deal 34255; một POST `/ma30/api/get-link` (không nhận cookie).
- Nhiều POST validation không tạo tài khoản/gửi OTP; một POST login admin sai username (có thể tính vào rate-limit admin trong thời gian ngắn).
- Không đăng nhập, không đặt OTP thật, không gửi email, không tạo tài khoản, không thay đổi cấu hình.

Response/header gốc nằm trong `evidence/api/` để đối chiếu.
