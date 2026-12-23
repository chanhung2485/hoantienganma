# 02 — Backend và hợp đồng API

## 1. Hành vi HTTP chung

### 1.1 Edge, content type, cache

| Quan sát | Giá trị |
|---|---|
| Reverse proxy | `Server: nginx` trên ganma.vn và cả phía trước `deal.ganma.vn` |
| API thành công | `Content-Type: application/json`; đa số không có `Cache-Control`; `/api/me` có `no-cache, no-store, must-revalidate, private`, `Pragma: no-cache`, `Expires: 0` |
| Header bảo mật HTML/API | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=86400`; API thêm `X-Robots-Tag: noindex, noarchive, nosnippet` |
| Không thấy | `Content-Security-Policy`, `Permissions-Policy`, `X-XSS-Protection` trên HTML/API chính |
| Static JS/CSS | `Content-Type: application/javascript` / `text/css`, `ETag`, `Last-Modified`, không có Cache-Control trong response kiểm tra; `?v=` không đổi ETag/nội dung |
| `/sw.js` | `Cache-Control: no-cache, no-store, must-revalidate` |
| Ảnh deal | `Content-Type: image/jpeg`, `Cache-Control: public, max-age=2592000, immutable`, `ETag: "34255"` (bằng id bài) |
| `/deal/<slug>` | `302`, `Location: https://s.shopee.vn/...`, `Cache-Control: no-store`, `Vary: User-Agent` |

### 1.2 Dấu hiệu framework

- Lỗi validation: HTTP **422** `{"detail":[{"type":"missing","loc":["body","url"],"msg":"Field required","input":{}}]}` — đúng định dạng FastAPI/Pydantic.
- Route sai: **404** `{"detail":"Not Found"}`; sai method: **405** `{"detail":"Method Not Allowed"}` kèm `Allow: GET|POST`. `OPTIONS` không được cấu hình tự động → 405 (không phải CORS preflight hoàn chỉnh).
- Có `access-control-allow-origin` + `vary: Origin` khi request gửi `Origin` hợp lệ. Probe: `Origin: https://ganma.vn` và `https://www.ganma.vn` được echo; `https://example.com` và `null` không có header CORS.
- Suy luận: FastAPI + Pydantic + Starlette session/static/templates; có thể có `CORSMiddleware` allowlist `ganma.vn`/`www.ganma.vn`.

### 1.3 Cookie và phiên

- `GET /auth/login/google`: tạo state OAuth, đặt cookie:
  - `session=<base64 payload>.<hmac>; path=/; Max-Age=1209600; httponly; samesite=lax`
  - Payload session chứa key `_state_google_<state>` với `data.url`, `data.nonce`, `data.redirect_uri`, `exp`.
  - Redirect tới Google với `client_id=167483027757-j2b5o9kmha54ipu9ogthumuftp1vt6t0.apps.googleusercontent.com`, `redirect_uri=https://ganma.vn/auth/google/callback`, `scope=openid email profile`, `state`, `nonce`.
- `GET /auth/login/apple` (307): redirect Apple:
  - `client_id=vn.ganma.app.client`, `redirect_uri=https://ganma.vn/auth/apple/callback`, `response_type=code id_token`, `response_mode=form_post`, `scope=name email`, `state` là JWT HS256 chứa `{nonce,next,created}`, thêm `nonce`.
  - Cookie riêng `ganma_apple_flow` chứa state/nonce/next/created; `HttpOnly; Max-Age=600; Path=/; SameSite=none; Secure`.
- Session chính thức do backend cấp sau login/register/OAuth native; JS không đọc token. Logout xoá session; `/auth/logout` khách vẫn `{success:true}`.
- **Chưa xác minh** tên secret, thuật toán ký cookie, thời hạn session chính xác sau login, cấu trúc payload khi đã login.

### 1.4 CSRF/Origin và các cổng phụ

- Các POST `/auth/send-otp`, `/auth/register`, `/auth/login`, `/auth/reset-password`, `/auth/logout`, `/auth/delete-account`, `/api/auth/google-native`, `/api/auth/apple-native`, `/ganmaadmin/api/login`, `/ganmaadmin/api/login/verify`:
  - Thiếu `Origin`/`Referer` hoặc `Origin: https://example.com` → **403** `{"success":false,"error":"Yêu cầu xác thực không hợp lệ. Vui lòng tải lại trang và thử lại."}`
  - Có `Origin: https://ganma.vn` + `Referer` cùng origin → qua cổng, tới validation/business logic.
- `/api/notifications/voucher-preference` POST bằng UA thường + Origin đúng + body hợp lệ → **403** `{"success":false,"error":"Vui lòng tải app để sử dụng tính năng này."}` (cổng app; không phải CSRF).
- `/api/generate-affiliate-link`, `/api/update-phone`, `/api/price-history/convert`, `/api/deals/*` không cần header Origin để vào handler (probe không Origin vẫn tới validation), nhưng trình duyệt cùng origin vẫn gửi cookie.

### 1.5 Định dạng lỗi

| Loại | Mẫu |
|---|---|
| FastAPI validation | `422 {"detail":[{type,loc,msg,input}]}` |
| FastAPI HTTP | `404/405/400 {"detail":"..."}` |
| Auth JSON | `{"success":false,"error":"..."}` hoặc có `message` |
| Voucher/convert | `{"success":false,"error":"..."}`; async request còn `{job_id:null,status:"error"|"maintenance",error}` |
| Deal JSON | `{"ok":false,"error":"..."}` |
| Notification guest | HTTP 200 `{"success":false}` / `{"success":false,"error":"unauthorized"}` |
| Lỗi server thô | `/fb/convert` từng trả HTTP 500 plain text `Internal Server Error` |

## 2. Danh mục endpoint

Ký hiệu **C** = công khai/không cần đăng nhập theo probe; **S** = cần session (suy ra từ UI/lỗi 401/403); **A** = chỉ app Ganma; **AD** = admin; **?** = chưa xác minh. “Query/body” chỉ liệt kê field client gửi hoặc probe xác nhận.

### 2.1 Auth và tài khoản

| Method + path | Quyền | Request | Response / lỗi quan trọng |
|---|---|---|---|
| `GET /auth/login/google` | C | query `next?` | 302 Google; Set-Cookie state như §1.3 |
| `GET /auth/google/callback` | C | `code`, `state` | Chưa probe callback; suy ra tạo/cập nhật user + session rồi redirect `next` |
| `GET /auth/login/apple` | C | query `next?` | 307 Apple + cookie `ganma_apple_flow` |
| `POST /auth/apple/callback` | C | Apple form_post (`code`,`id_token`,`state`,…) | Chưa probe; suy ra xác thực state/nonce/JWT rồi cấp session |
| `POST /api/auth/google-native` | C (Origin same) | `{id_token (bắt buộc), next?, device_id?}` | `{success, redirect?, message?}`; thiếu token 422; thiếu Origin 403 |
| `POST /api/auth/apple-native` | C (Origin same) | `{id_token (bắt buộc), user?, name?, next?, device_id?}` | Tương tự Google native |
| `POST /auth/send-otp` | C (Origin same) | `{email, type:"reg"|"forgot"}` | `{success,true?,message}`; sai email `Email không hợp lệ`; sai type `Mục đích OTP không hợp lệ`; probe không gửi mail thật |
| `POST /auth/register` | C (Origin same) | `{email,password,otp}` | `{success,message?}`/`{success:false,error}`; mật khẩu yếu/không đủ lớp ký tự bị từ chối; OTP sai `Mã OTP không hợp lệ, đã hết hạn hoặc không thể sử dụng.` |
| `POST /auth/login` | C (Origin same) | `{email,password}` | Thành công đặt cookie; sai email `Email chưa được đăng ký hoặc tài khoản dùng đăng nhập Google`; probe không có mật khẩu đúng để xem lỗi sai mật khẩu |
| `POST /auth/reset-password` | C (Origin same) | `{email,otp,new_password}` | `{success,message}`; server áp chính sách mật khẩu giống register (đã probe), OTP lỗi như trên |
| `POST /auth/logout` | C/S (Origin same) | — | Khách vẫn `{success:true}`; xoá cookie phiên |
| `POST /auth/delete-account` | S (Origin same) | — | Khách 401 `{success:false,error:"Bạn chưa đăng nhập"}`; thành công xoá tài khoản |
| `GET /api/me` | C/S | cache-buster `t` | Khách `{logged_in:false}`; login `{logged_in:true,user}`; bị khoá có `locked` |
| `POST /api/update-phone` | S | `{phone}` | Khách 200 `{success:false,status:"error",error:"Chưa đăng nhập",msg:"Chưa đăng nhập"}`; thành công client chấp nhận `success` hoặc `status:"ok"`, có `phone`; thiếu phone 422 |

`user` từ `/api/me` mà home đọc: `name,email,avatar_url,phone_number,points,points_pending,rank{tier,name,accent}`. Không có bằng chứng các field khác.

### 2.2 Thông báo, thiết bị, push

| Method + path | Quyền | Request | Response / lỗi |
|---|---|---|---|
| `GET /api/notifications` | C/S | — | Khách `{logged_in:false,notifications:[],unread:0}`; login `{logged_in:true,notifications:[Notification],unread:int}` |
| `POST /api/notifications/read` | S | không body | Khách 200 `{success:false}`; login `{success:true}` |
| `POST /api/notifications/read-one` | S | `{id}` | Khách 200 `{success:false}`; login `{success:true}` (suy ra) |
| `POST /api/notifications/register-device` | S + app | `{fcm_token,device_id?,platform:"android"|"ios"?}` | Khách 200 `{success:false,error:"unauthorized"}`; thành công `{success:true}` |
| `GET /api/notifications/voucher-preference?platform=…` | S + app | platform: `youtube,instagram,facebook,fashion,zalo_video,ma30` | Khách 401 `{success:false,error:"Vui lòng đăng nhập để nhận thông báo."}`; login `{enabled:boolean}` |
| `POST /api/notifications/voucher-preference` | S + app | `{platform, enabled}` | UA thường 403 `Vui lòng tải app…`; thiếu field 422; app/login `{success:true,enabled:boolean}` (client đọc) |
| `POST /api/claim-app-reward` | app, S để nhận | `{device_id}` | Probe UA thường: 200 `{success:false,awarded:false,reason:"program_ended",message:"Chương trình tặng thưởng cho 30 tester cài đặt App đã kết thúc."}`; client còn xử lý `reason:"not_logged_in"|"invalid_session"`; awarded có `{awarded:true,order_num,points}` |

### 2.3 Voucher feed và conversion

| Method + path | Quyền | Request | Response / ghi chú |
|---|---|---|---|
| `GET /yt/vouchers` | C | query tuỳ chọn `pick=22&cap=100k|3tr` | `{vouchers:[Voucher],hours}`; live 2 voucher YouTube; query lọc còn 1 voucher |
| `GET /yt_lz/vouchers` | C | — | `{vouchers:[],hours:""}` live |
| `GET /zalo/vouchers`, `/ma25/vouchers`, `/ma-25/vouchers` | C | — | `{vouchers,hours,disabled:true}` live |
| `GET /ma30/vouchers`, `/ma-30/vouchers` | C | — | `{vouchers,hours,disabled,has_link,engine}`; live `disabled:false,has_link:true,engine:"ig_reel"` |
| `GET /fashion/vouchers`, `/thoi-trang/vouchers` | C | — | `{vouchers,hours,disabled:true}` live |
| `GET /fb/vouchers` | C | — | `{vouchers,hours,disabled,desktop_blocked}`; live 1 voucher 24% hết lượt |
| `GET /ig/vouchers` | C | — | `{vouchers,hours,disabled:true}` live |
| `GET /ma-giam-gia/api/vouchers` | C | — | `{success:true,vouchers:[HubVoucher]}` live 4 mục |
| `POST /yt/request-conversion` | C | `{url,source:"YT"}` | Live: link `s.shopee.vn/an_redir` → 200 `{job_id:"<uuid>",status:"pending"}`; link `shopee.vn/product/...` → 200 `{job_id:null,status:"error",error:"❌ Vui lòng sử dụng link sản phẩm từ ứng dụng Shopee."}`; thiếu url 422 |
| `GET /yt/check-status?job_id=…` | C | `job_id` | Thiếu 422; UUID lạ 404 `{"detail":"Job not found"}`; live `processing`→`complete` (schema §3.1) |
| `GET /yt/maintenance-status` | C | — | `{is_maintenance:false}` live |
| `POST /yt_lz/request-conversion` | C | `{url,source:"LZ"}` | Live khi bảo trì `{job_id:null,status:"maintenance",error:"⚠️ Hệ thống đang bảo trì, vui lòng quay lại sau."}` |
| `GET /yt_lz/check-status?job_id=…` | C | `job_id` | Thiếu 422; schema client như /yt (không cashback) |
| `GET /yt_lz/maintenance-status` | C | — | `{is_maintenance:true}` live |
| `POST /zalo/request-conversion` (và `/ma25/*`, `/ma-25/*`) | C | `{url,source:"25"}` | Live bảo trì `{job_id:null,status:"maintenance",error:"⚠️ Tính năng Mã 25% Shopee đang tạm dừng bảo trì, vui lòng quay lại sau."}`; có thể trả `status:"complete"` ngay |
| `GET /zalo/check-status?job_id=…` (và alias) | C | `job_id` | Thiếu 422; client nhận `status,queue_position,error,youtube_link,product_info,suggested_shop,engine,link_profile` |
| `GET /zalo/maintenance-status` (và alias) | C | — | Live `{is_maintenance:true,engine:"universal_ig",link_profile:"5416a25ce4a452411d8fcc83"}` |
| `POST /fashion/convert`, `/thoi-trang/convert` | C | `{url}` | Live bảo trì `{success:false,error:"⚠️ Hệ thống đang bảo trì, vui lòng quay lại sau."}`; thiếu url 422. Thành công client đọc `{success:true,results:[{success,link?,error?}],product_info?}` |
| `POST /ig/convert` | C | `{url}` | Live bảo trì như fashion; thiếu url 422 |
| `POST /fb/convert` | C | `{url}` | Live với link YT thử nghiệm trả HTTP 500 plain `Internal Server Error`; thiếu url 422; client cùng schema với fashion/ig |
| `POST /ma30/api/get-link`, `/ma-30/api/get-link` | C | `{}` | Live 200 `{success:true,link:"https://ganma.vn/deal/bTmOxeonaG",engine:"ig_reel"}` |

Alias `/ma25/*`, `/ma-25/*`, `/thoi-trang/*`, `/ma-30/*` được kiểm tra trực tiếp bằng GET/POST; chúng chạy cùng logic module tương ứng.

### 2.4 Tích điểm, lịch sử giá, thời gian

| Method + path | Quyền | Request | Response / lỗi |
|---|---|---|---|
| `POST /api/generate-affiliate-link` | C (preview); S để tracking buyer | `{url,platform:"shopee"|"shopeefood"|"tiktok"|"lazada"}` | Thiếu field 422. Thành công theo client: `{affiliate_url,platform,tracking_user_id|null,product_name,product_image,product_price,points_estimated}`. Probe với link `s.shopee.vn` trả 200 `{"error":"Lỗi: Không tạo được link Shopee. Vui lòng thử lại."}` (chưa lấy được success live) |
| `GET /api/price-history` | C | query `url` (bắt buộc), `days=30|90|180` | Live 200 `{name,points:[{date:"YYYY-MM-DD",price:int}],days,item_id,image,product_url}`; `days=7` → 400 `{"detail":"Khoảng thời gian không hợp lệ."}`; URL rác → 400 `{"detail":"Vui lòng dán link sản phẩm Shopee hợp lệ (https)."}` |
| `POST /api/price-history/convert` | C | `{url}` | Thiếu url 422; live 200 `{success:true,link:"https://ganma.vn/deal/s2WYFeDopI"}` |
| `GET /api/time` | C | query cache-bust `t?` | `{server_time: float epoch giây, server_time_ms:int, timezone:"Asia/Ho_Chi_Minh"}`; `Cache-Control: no-store` phía client |

### 2.5 Săn Deal

| Method + path | Quyền | Request | Response / lỗi |
|---|---|---|---|
| `GET /api/deals` | C/S | `limit`, `category=all|tap-hoa|voucher|cong-nghe`, `before_id`, `q`, `t` | `{ok:true,count,posts:[Deal],likes_map,comments_map,liked_ids,bookmarked_ids}`. Live: limit=1→1, 15→15, 0→30 (mặc định 30), 1000→50 (cap 50), category lạ không báo lỗi; q tìm kiếm; before_id cursor cũ hơn |
| `GET /api/deals/check-new` | C/S | `category`, `after_id` | `{ok:true,count}`; live after_id=34255 → count 1 |
| `GET /api/deals/bookmarks` | C/S (guest rỗng) | — | `{ok:true,count:0,posts:[]}` live; login trả snapshot đã lưu |
| `POST /api/deals/like` | C (guest probe OK) | `{deal_id}` | Live `{ok:true,liked:true,likes_count:1}`; thiếu deal_id → 400 `{"ok":false,"error":"Thiếu deal_id"}` |
| `POST /api/deals/bookmark` | C (guest probe OK) | `{deal_id,caption?,image?}` | Live `{ok:true,bookmarked:true,saved_count:1}`; thiếu deal_id → 400 tương tự |
| `GET /api/deals/{id}/comments` | C | cache-bust `t` | `{ok:true,comments:[Comment]}`; live id 34255 rỗng |
| `POST /api/deals/{id}/comments` | S (suy ra) | `{content}` | Live body rỗng/text sai khóa → 400 `{"ok":false,"error":"Bình luận không được để trống"}`; client gửi `content`, tối đa 500 ký tự |
| `POST /api/deals/create` | Moderator/Owner | `{caption,target_group,image_data?,remove_image?,is_pinned?}` | Guest 403 `{"ok":false,"error":"Bạn không có quyền đăng bài Săn Deal."}`; thành công `{ok:true,converted_links?}` |
| `POST /api/deals/{id}/edit` | Owner/Moderator của bài | cùng payload create | Guest 403 `{"ok":false,"error":"Bạn không có quyền chỉnh sửa bài viết."}` |
| `POST /api/deals/{id}/delete` | Owner/Moderator | — | Guest 403 `{"ok":false,"error":"Bạn không có quyền xoá bài viết."}`; thành công `{ok:true,message?}` |
| `POST /api/deals/{id}/pin` | Chủ hệ thống | — | Guest 403 `{"ok":false,"error":"Chỉ Chủ hệ thống mới có quyền ghim bài."}`; thành công `{ok:true,is_pinned:boolean}` |
| `GET /api/deals/{id}/image` | C | — | Live 200 ảnh JPEG 192.863 B, cache public 30 ngày immutable; `HEAD` → 405 `Allow: GET`; id không tồn tại chưa thử |
| `GET /api/deals/{id}` | C | — | **Không tồn tại** (404 JSON) — không dùng làm chi tiết bài |

`liked_ids`, `bookmarked_ids` là trạng thái của người gọi; `likes_map`/`comments_map` là count theo id. Không có field giá/affiliate riêng trong Deal; liên kết nằm trong `caption`/`image`.

### 2.6 Đua Top

| Method + path | Quyền | Request | Response |
|---|---|---|---|
| `GET /dua-top/api/data` | C/S | query `month=YYYY-MM` tuỳ chọn | `{success,logged_in,months:[MonthOption],month:MonthInfo,prizes:[10 số],total_prize_pool,is_final,finalized_at,paid_at,last_updated_at,entries:[Entry],my_standing?}`; gửi cookie để có `my_standing` |

Không có endpoint ghi/claim nào trên trang. Live snapshot tháng `2026-12`, phase `racing`, tổng giải 1.450.000, 10 entry.

### 2.7 Admin

| Method + path | Quyền | Request | Response |
|---|---|---|---|
| `GET /ganmaadmin` | C | — | 307 → `/ganmaadmin/login` (khi chưa session admin) |
| `GET /ganmaadmin/login` | C | — | HTML login 9.946 B |
| `POST /ganmaadmin/api/login` | C (Origin same) | `{username,password}` | Thiếu field 422; sai 401 `{"success":false,"error":"Sai tài khoản hoặc mật khẩu!"}`; thành công `{success:true,otp_required:true}` hoặc đăng nhập xong; 429 xử lý theo `Retry-After` |
| `POST /ganmaadmin/api/login/verify` | C + cookie flow admin | `{code}` (6 số) | Cùng cổng Origin; lỗi/đúng client đọc `success`, `otp_required`, `error`; chưa có credential để thử |

### 2.8 Short-link redirect

| URL | Hành vi |
|---|---|
| `GET https://ganma.vn/deal/<slug>` | 302; cache no-store; `Vary: User-Agent`; không có body |
| `GET https://deal.ganma.vn/<slug>` | 302; Express `X-Powered-By`, `Vary: User-Agent, Accept`; HTML 404 146 B cho slug lạ/root |

Chuỗi redirect live:

- Desktop / Zalo UA:
  `https://s.shopee.vn/an_redir?affiliate_id=17373350682&sub_id=sandeal&origin_link=https%3A%2F%2Fshopee.vn%2Fproduct%2F1496883239%2F42072771309&nohelpkit=1`
  → `https://shopee.vn/opaanlp/1496883239/42072771309?__mobile__=1&mmp_pid=an_17373350682&uls_trackid=...&utm_campaign=-&utm_content=sandeal&utm_medium=affiliates&utm_source=an_17373350682&utm_term=...`
- Mobile Android/iPhone UA:
  `https://s.shopee.vn/<short>?channel_type=ig&content_source=ig&content_type=REELS&fb_content_id=...&encrypted_payload=...&fbclid=...`
- Link do `/api/price-history/convert` trả: desktop → `sub_id=guest1797868612-price`, origin_link trỏ đúng product URL; mobile → link short IG attribution.
- Link do `/ma30/api/get-link` trả `https://ganma.vn/deal/bTmOxeonaG`; mobile UA → link `s.shopee.vn/7pvlSSIUNC?...channel_type=ig...`.

`sub_id=sandeal` gắn với feed deal; `guest<epoch>-price` với lịch sử giá khách. Định dạng các sub_id khác (buyer đăng nhập, YT, Zalo, IG…) chưa quan sát trực tiếp.

## 3. Response mẫu đầy đủ

### 3.1 Job YT hoàn tất (live)

```json
{
  "status": "complete",
  "youtube_link": "https://www.youtube.com/live/lNvXwWKMmC4",
  "cashback_link": null,
  "output_mode": "live_link",
  "voucher_unsupported": false,
  "is_logged_in": false,
  "error": null,
  "shopee_url": "https://s.shopee.vn/an_redir?affiliate_id=17373350682&sub_id=sandeal&origin_link=https%3A%2F%2Fshopee.vn%2Fproduct%2F1496883239%2F42072771309&nohelpkit=1",
  "queue_position": 0,
  "product_info": {
    "product_name": "Nồi Chống Dính Vân Đá Đáy Từ AMERCOOK LUNA SOL Công Nghệ Mỹ Cho Mọi Loại Bếp Size 20, 24cm",
    "product_image": "https://cf.shopee.vn/file/vn-11134207-820l4-mi9p0qkpp24m0d",
    "product_price": 423312,
    "points_estimated": 28785,
    "item_id": 42072771309
  },
  "suggested_shop": false
}
```

Job bắt đầu `{"job_id":"4c356617-b6a1-462d-bd33-2bb650190dc5","status":"pending"}`; lần poll kế tiếp `processing` với `product_info` đã có, `youtube_link:null`; lần sau `complete`. Tổng thời gian quan sát khoảng 1–2 s. `shopee_url` không được script `/yt` đọc; `points_estimated` có trong `product_info` và chỉ được hiển thị ở nhánh có `cashback_link`, nên nhánh `live_link` hiện tại không dùng tới.

### 3.2 Voucher feed (`/fb/vouchers`, live)

```json
{
  "vouchers": [{
    "platform": "facebook",
    "title": "Giảm 24% - Tối đa 200K",
    "subtitle": "Đơn tối thiểu 50K",
    "label": "", "brand": "SHOPEE", "logo": "",
    "percent_left": 0, "expiry": "", "removed": false,
    "updated_at": "2026-12-21T20:25:07.426586+07:00",
    "sold_out": true, "confirmed_available": false,
    "ticket_label": "Ngành thời trang"
  }],
  "hours": "0H - 9H - 15H - 20H",
  "disabled": false,
  "desktop_blocked": false
}
```

### 3.3 Lịch sử giá (live, rút gọn)

```json
{
  "name": "Nồi Chống Dính Vân Đá Đáy Từ AMERCOOK LUNA SOL Công Nghệ Mỹ Cho Mọi Loại Bếp Size 20, 24cm",
  "points": [
    {"date": "2026-11-26", "price": 407227},
    {"date": "2026-11-29", "price": 400543},
    {"date": "2026-12-16", "price": 428528},
    {"date": "2026-12-21", "price": 423312}
  ],
  "days": 30,
  "item_id": "42072771309",
  "image": "https://cf.shopee.vn/file/vn-11134207-820l4-mi9p0qkpp24m0d",
  "product_url": "https://shopee.vn/product/1496883239/42072771309"
}
```

Điểm trả về là các mốc ghi nhận giá, không phải đủ 30 dòng. Client tự lấy `last/min/max` của mảng.

### 3.4 Một Deal trong feed (live, rút gọn)

```json
{
  "id": 34255,
  "message_id": "8624186465976",
  "caption": "‼️Phân loại 24cm rẻ: https://deal.ganma.vn/M5J2",
  "image": "/api/deals/34255/image",
  "image_width": 1439, "image_height": 1830,
  "post_type": "TEXT_SINGLE_IMAGE",
  "source_group": "zalo_4255784958782473498",
  "source_type": "zalo",
  "target_group": "tap-hoa",
  "created_at": 1797867623,
  "is_manual": false,
  "is_pinned": false,
  "pinned_at": 0
}
```

### 3.5 Nguồn bằng chứng

- [probe-results.json](../evidence/api/probe-results.json) — GET/OPTIONS/redirect.
- [probe-results-mutations.json](../evidence/api/probe-results-mutations.json) — POST thiếu field/không Origin.
- [probe-results-csrf.json](../evidence/api/probe-results-csrf.json) — same-origin/cross-origin.
- [probe-results-deals.json](../evidence/api/probe-results-deals.json) — deal validation, giá, giới hạn.
- [yt_check_status_complete.json](../evidence/api/yt_check_status_complete.json) — job YT live.
- [endpoint-index.json](../evidence/api/endpoint-index.json), [endpoint-contexts.txt](../evidence/api/endpoint-contexts.txt) — trích từ bundle.
