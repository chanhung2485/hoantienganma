# 06 — Blueprint dựng lại clone Ganma

Mục tiêu: dựng lại được sản phẩm tương đương chức năng với chi phí hợp lý, không sao chép nguyên văn giao diện thương hiệu. Có thể giữ **multi-page SSR** để bám sát hành vi gốc, hoặc chuyển SPA; tài liệu này chọn **FastAPI + Jinja2 + Vanilla JS** vì khớp nhất với bằng chứng và đơn giản nhất để đạt parity.

## 1. Stack đề xuất

| Lớp | Chọn | Lý do |
|---|---|---|
| Web backend | Python 3.12 + FastAPI + Uvicorn | Khớp lỗi/validation/cookie; async job dễ làm |
| Template | Jinja2 | SSR theo route, nhúng JSON ban đầu |
| ORM/DB | SQLAlchemy 2 + PostgreSQL (dev SQLite cũng được) | Quan hệ user/order/deal/comment/ledger rõ; JSONB cho snapshot/result linh hoạt |
| Session | Starlette `SessionMiddleware` hoặc cookie ký tương đương | HttpOnly, SameSite=Lax, Secure trên HTTPS |
| OAuth | Authlib (`google`, `apple`) | State/nonce chuẩn |
| Password | Argon2id (hoặc bcrypt) | Không thấy thuật toán gốc; chọn an toàn |
| Job queue | Bảng `conversion_jobs` + asyncio worker/semaphore; Redis/RQ khi cần scale | Hỗ trợ `pending/processing/complete/error`, `queue_position`, `job_id` UUID |
| HTTP client | httpx | Gọi Shopee Affiliate, resolve link, email/push |
| Email OTP | SMTP/Resend/SES + hash OTP có TTL | Chưa biết nhà cung cấp gốc |
| Push | FCM + APNs (hoặc OneSignal) | Token/preference như schema |
| Frontend | Jinja2 + CSS inline/module + Vanilla JS modules/IIFE | Giữ nhẹ, không build step; có thể dùng Vite nếu muốn |
| PWA | manifest + service worker tự viết | Bám scope/cache hiện tại |
| Mobile (tuỳ chọn) | Capacitor Android/iOS hoặc WebView shell | Bridge names trong tài liệu để tương thích hành vi |
| Reverse proxy | Nginx | TLS, static, headers |
| Short link | Node.js Express service riêng hoặc chung FastAPI route `/deal/{slug}` | UA-aware, ghi nhận click nếu muốn |

## 2. Cấu trúc repo gợi ý

```text
ganma-clone/
  app/
    main.py                 # FastAPI app, middleware, routers
    config.py               # secrets/env, affiliate ids, sub_ids
    db.py, models.py
    deps.py                 # current_user, require_user, require_app, require_admin
    security.py             # session, Origin check, password, OTP/JWT
    templating.py           # Jinja env, filters tiền/ngày, nhúng JSON
    routers/
      pages.py              # /, /ma-giam-gia, /ca-nhan, /doi-qua, /dua-top, /hang-thanh-vien...
      auth.py               # /auth/*, /api/auth/*-native
      me.py                 # /api/me, update-phone, notifications, claim-app-reward
      vouchers.py           # /{platform}/vouchers, convert, request-conversion, check-status, maintenance
      points.py             # /api/generate-affiliate-link
      price_history.py
      deals.py              # /san-deal + /api/deals/*
      rewards.py            # /doi-qua + đổi thưởng/rút tiền (phần tự thiết kế)
      leaderboard.py        # /dua-top + API
      admin.py              # /ganmaadmin/*
      redirects.py          # /deal/{slug}, /tham-gia-zalo, /tai-app
    services/
      voucher_feed.py       # cấu hình voucher, đồng bộ trạng thái còn/hết lượt
      converters/
        youtube_live.py     # job pipeline /yt
        youtube_lazada.py   # /yt_lz
        ma25.py             # /zalo + alias; engine runtime
        ma30.py             # get-link / ig_reel
        social_convert.py   # fashion/fb/ig one-shot
      affiliate.py          # Shopee/Lazada/TikTok/ShopeeFood link builder
      points.py             # ước tính điểm, ghi nhận tracking
      price_crawler.py      # lịch sử giá Shopee + cache
      deal_ingest.py        # nhận bài Zalo/Telegram, phân loại, tải ảnh
      deal_links.py         # slug 10 ký tự, UA-aware redirect
      leaderboard.py        # tổng hợp điểm tháng, phase, chốt giải
      notifications.py      # inbox, badge, push
      referral.py           # ref cookie -> gắn người mời, thưởng 30%/3 tháng
      rewards.py            # đổi thẻ cào/rút tiền (bổ sung theo nghiệp vụ)
    templates/              # base, home, voucher_landing, san_deal, dua_top, account...
    static/                 # css/js/logo/icons/manifest/sw
  tests/
    api/                    # contract tests
    e2e/                    # Playwright
  migrations/
  docker-compose.yml
```

## 3. Hợp đồng cần giữ đúng nếu muốn tương thích client gốc

### 3.1 Tên route và field

- `/api/me`: `logged_in` + `user.{name,email,avatar_url,phone_number,points,points_pending,rank}`.
- `/api/notifications`: `{logged_in,notifications,unread}`; `read`/`read-one` dùng `success`.
- Voucher: `{vouchers:[{platform,title,subtitle,label,brand,logo,percent_left,expiry,removed,updated_at,sold_out,confirmed_available,ticket_label?}],hours,disabled?,desktop_blocked?,has_link?,engine?}`.
- Point conversion: `POST /api/generate-affiliate-link {url,platform}` → tối thiểu `affiliate_url,platform,tracking_user_id,product_name,product_image,product_price,points_estimated` hoặc `error`.
- Async conversion: prefix riêng từng nền tảng, body `{url,source}`; `job_id`; check-status `status,queue_position,error,youtube_link,product_info,suggested_shop` (+ `cashback_link,output_mode,voucher_unsupported,is_logged_in` cho /yt; + `engine,link_profile` cho /zalo).
- Deals: `/api/deals` list envelope `{ok,count,posts,likes_map,comments_map,liked_ids,bookmarked_ids}`; comments `{ok,comments}`; mutation `ok`.
- Leaderboard: `success,logged_in,months,month,prizes,total_prize_pool,is_final,last_updated_at,entries,my_standing`.
- Price history: `name,points[{date,price}],days,item_id,image,product_url`; convert `{success,link}`.
- Route alias: `/ma25`, `/ma-25`→ cùng flow zalo; `/ma-30`→ ma30; `/thoi-trang`→ fashion; `/tai-khoan`→ ca-nhan.

OpenAPI chi tiết: [api/ganma-openapi.yaml](../api/ganma-openapi.yaml).

### 3.2 Hành vi edge

- Nginx + app trả header như §02.1; bổ sung `Secure` cho cookie session, HSTS dài hơn, CSP nonce.
- `POST` auth/admin kiểm tra Origin/Referer; CORS allowlist `https://ganma.vn`, `https://www.ganma.vn`.
- `/sw.js` no-store; static nên có cache-control immutable + hash filename (cải tiến so với bản gốc).
- `/deal/<slug>` 302 no-store, Vary UA; mobile UA nhận link tracked ngắn, desktop nhận an_redir; sub_id theo module.

## 4. Thiết kế backend theo module

### 4.1 Auth

1. Email register: validate email/password policy → tạo OTP `reg` (hash, TTL 5–10 phút, một lần, rate limit theo email/IP) → gửi mail → `POST /auth/register` xác thực, tạo user, gắn ref cookie nếu hợp lệ, tạo session.
2. Login: tìm theo email; nếu provider-only báo đúng câu gốc; verify Argon2; chặn `locked`; tạo session.
3. Reset: OTP `forgot`, policy mật khẩu, cập nhật hash, vô hiệu hoá session cũ (khuyến nghị).
4. Google OAuth: Authlib authorization code + PKCE tuỳ chọn, verify id_token/email; state/nonce trong session. Callback tạo user, gắn ref, session.
5. Apple: form_post, verify state JWT/cookie `ganma_apple_flow`, verify identity token với Apple keys/audience, xử lý `user/name` chỉ có lần đầu; tạo user/session.
6. Native: verify Google/Apple id_token; kiểm `device_id`, `next` an toàn; trả `{success,redirect}`; set cookie.
7. Logout xoá session; delete-account cascade dữ liệu (trừ `ganma_did` phía client native giữ).

### 4.2 Affiliate conversion

**Interface chung**

```python
async def convert(platform, url, *, user=None, device_id=None, source=None) -> dict: ...
```

**Async pipeline** (`yt`, `yt_lz`, `zalo`, alias):

1. Validate URL & maintenance flags; rate limit theo user/IP/device → nếu vượt trả `{status:"rate_limited",error}`.
2. Tạo `ConversionJob` (`uuid4`, `pending`), trả ngay.
3. Worker acquire semaphore; cập nhật `processing`; lấy product info (Shopee/Lazada API hoặc scrape); resolve affiliate; nếu YT: chọn live video/youtube link + cashback link theo output_mode; nếu zalo: dùng engine/profile runtime để chọn pipeline; cập nhật `complete`/`error`.
4. `check-status` trả trạng thái + `queue_position` = số job pending/processing trước nó (hoặc 0 nếu đang chạy).
5. Timeout backend (khuyến nghị 30–40 s) → `error`; client tự timeout 45 s.
6. `maintenance-status` đọc config runtime (`is_maintenance, engine, link_profile`).

**Sync** (`fashion`, `fb`, `ig`): gọi cùng converter, có thể fan-out nhiều voucher → `results[]`; chỉ cần 1 result đầu cho UI gốc, nhưng nên trả đủ.

**ma30**: `get-link` xác định voucher khả dụng, tạo short link gắn engine `ig_reel`; trả `{success,link,engine}`.

**Affiliate builder**

- `sub_id` cấu hình theo module/user/device; ví dụ `sandeal`, `guest{epoch}-price`, `<uid>-yt`, … (đặt theo dõi nhất quán).
- Desktop/Zalo: `https://s.shopee.vn/an_redir?affiliate_id=...&sub_id=...&origin_link=<encoded>&nohelpkit=1`.
- Mobile: tạo link tracked `s.shopee.vn/<short>` kèm `channel_type=ig&content_source=ig&content_type=REELS&fb_content_id=...&encrypted_payload=...&fbclid=...` (nếu muốn giống bản gốc; có thể lấy từ API affiliate đối tác).
- Không cần ép client nào phụ thuộc URL format ngoài validate Shopee `ganma.vn/deal/[A-Za-z0-9]{10}` của `/tich-diem`; nếu giữ client gốc, phải trả đúng format.

### 4.3 Tích điểm và referral

- `generate-affiliate-link`: nhận `{url,platform}`, detect/validate URL, resolve product name/image/price, tạo short link, `tracking_user_id = user.id` hoặc `None`; `points_estimated = round(product_price * buyer_rate / 100)` hoặc công thức bạn chọn. `buyer_rate=40` trong config gốc gợi ý 40%; chưa xác minh công thức thật (live points_estimated 28.785 trên giá 423.312 ≈ 6,8%, không khớp 40% — có thể đây là điểm sau hoàn/giới hạn khác; **không hardcode**).
- Short link lưu `user_id`, `module`, `sub_id`; khi đơn được đối soát mới ghi `point_ledger` chờ duyệt → đã duyệt.
- Referral: đọc cookie `ganma_ref` lúc đăng ký/OAuth lần đầu; điều kiện: referrer đủ 10.000đ tích luỹ, không tự giới thiệu, không trùng device, cookie <24 h. Ghi `referrals`; khi đơn của referee được duyệt trong 3 tháng, cộng thêm 30% điểm cho referrer, không trừ referee, không tính vào điểm hạng.

### 4.4 Price history

- `GET /api/price-history`: parse Shopee URL/product/item id; validate days ∈ {30,90,180}; đọc cache DB/crawler; trả `name,points,days,item_id,image,product_url`; nếu chưa có → `points:[]` hoặc lỗi như bản gốc (client hiểu cả hai).
- Crawler định kỳ lưu `(item_id,date,price)`; dedupe theo ngày; không ghi đè lịch sử.
- `POST /api/price-history/convert`: tạo short link dạng `guest{epoch}-price` (nếu khách) hoặc sub_id user; trả `{success:true,link}`.

### 4.5 Săn Deal

- Ingest worker nhận Zalo/Telegram message → lưu caption/message_id/source_group/source_type/ảnh; phân loại `target_group`; tạo short link affiliate cho URL trong caption trước khi lưu; tải ảnh, ghi width/height; lưu `created_at` Unix giây.
- Feed query: filter category + thời gian (bản gốc ghi 48 h), sort pinned desc, created_at/id desc; cursor `before_id`; limit mặc định 30, max 50; search `q` không dấu (có thể dùng unaccent/pg_trgm hoặc chuẩn hoá sẵn cột `search_text`).
- Like/bookmark guest: cần danh tính. Bản gốc không thấy cookie set riêng khi probe trực tiếp API; để clone ổn định nên dùng `session` cookie ẩn danh do server cấp hoặc `ganma_did`. Ghi unique `(actor,deal_id)`, trả count.
- Comment/CRUD: kiểm role; lưu `author_user_id`; trả `{ok,...}`; `converted_links` = số URL được thay thành affiliate.
- Ảnh: `GET /api/deals/{id}/image` trả JPEG/WebP với `Cache-Control` dài, ETag id; nếu sửa ảnh phải đổi URL hoặc ETag phiên bản.
- Poll `check-new`: `count` bài id > after_id trong category (chỉ đếm, không trả bài).

### 4.6 Leaderboard

- Bảng `leaderboard_months` (key, start, end, publish, payout, phase, is_final, finalized_at, paid_at) + snapshot entries hoặc query động.
- Trong phase `racing`: tổng điểm tháng = approved + pending; sau chốt chỉ approved; tie-break approved points → order_count → thời điểm đạt; loại user locked/gian lận.
- `GET /dua-top/api/data?month=`: mặc định tháng hiện tại; trả `months[]` các tháng được phép xem; `my_standing` theo user; `prizes` fixed `[500k,300k,200k,100k,100k,50k,50k,50k,50k,50k]`; phase labels tiếng Việt.
- Tác vụ tháng: đóng đua → `reconciling` → chốt `finalized` ngày 25 → cộng ví `paid` ngày 28.

### 4.7 Thông báo/push

- Bảng notifications; push FCM/APNs khi tạo thông báo nếu user bật; `register-device` upsert `(user, token)`; `voucher-preference` upsert `(user, platform)`.
- Khi phát hiện voucher thêm lượt, job gửi push cho user có preference theo platform. Chưa quan sát scheduler backend; đây là hành vi người dùng mong đợi từ tên tính năng.
- Reward 30 tester: bảng `reward_claims` unique device/user; trả `program_ended` khi tắt.

### 4.8 Trang đổi quà (phần chưa có bằng chứng)

Thiết kế đề xuất, **không phải trích xuất từ Ganma**:

- `GET /api/rewards/catalog`, `POST /api/rewards/redeem {reward_id}`, `POST /api/rewards/withdraw {amount,bank_account…}`, `GET /api/rewards/history`; hoặc server-render form và POST.
- Trạng thái: available/pending/processing/paid/rejected; trừ điểm ngay khi tạo lệnh, hoàn nếu thất bại.
- Ghi rõ đây là phần tự thiết kế; không đưa các endpoint này vào OpenAPI “đã quan sát”.

## 5. Thiết kế frontend

### 5.1 Template/partial dùng chung

- `base.html`: meta, viewport, manifest, theme, font, `app_transitions.css/js`, header, user drawer, auth modal, app download modal, toast, logout modal, profile modal, bottom nav mount, scripts.
- `macros`: auth sheet, voucher card, deal card, rank badge, icon SVG.
- `static/js/`: `app_transitions.js`, `voucher_card.js`, `price_history.js`, `user_ranks.js` — viết lại module rõ ràng, không copy paste 17 KB auth vào từng trang.

### 5.2 Trang theo nhóm

| Nhóm | Trang | JS chính |
|---|---|---|
| Hub/account | home, ca-nhan, thong-bao, gioi-thieu, hang-thanh-vien, doi-qua, thong-ke | shared + auth; server render dữ liệu user |
| Voucher sync | fashion, fb, ig (+ alias) | `voucher_card.js` + inline page controller |
| Voucher async | yt, yt_lz, zalo/ma25/ma-25 | `voucher_card.js` + job poller + history |
| Voucher riêng | ma30/ma-30 | `voucher_card.js` + nút claim |
| Tools | tich-diem, lich-su-gia, dong-ho | page JS riêng + shared |
| Deal | san-deal | feed/tương tác/composer + shared |
| Ranking | dua-top | render BXH + auth |
| Admin | ganmaadmin/login (+ dashboard tự thiết kế) | inline riêng |

### 5.3 State client

- Chỉ giữ localStorage/sessionStorage cho dữ liệu tiện ích (draft, cache, history, active tab, ẩn số dư); trạng thái quyền/số dư luôn từ server render.
- Nếu viết lại bằng ES modules, vẫn giữ key storage tương thích nếu muốn migrate người dùng cũ; nếu clone mới có thể đổi prefix.
- Giữ validation tối thiểu phía client nhưng **bắt buộc validate lại server**: URL host/scheme, độ dài caption/comment, ảnh ≤6 MB, password, next URL.

### 5.4 Tương thích native (nếu làm app)

- Giữ UA `GanmaApp` + `window.AndroidStatusBar` cho Android; hoặc cung cấp adapter JS `bridge.js` bọc Capacitor cho cả hai nền tảng.
- Endpoint native auth: `/api/auth/google-native`, `/api/auth/apple-native`; push `/api/notifications/register-device`; preference voucher; claim reward.
- Android back button gọi `window.handleAppBackButton()`; iOS/Android keyboard nâng bottom sheet comment.

## 6. Thứ tự triển khai

### Phase 0 — Nền tảng và hợp đồng

1. Dựng DB + migrations cho users/sessions/OTP, voucher config, conversion_jobs, short_links, deals/comments/likes/bookmarks, notifications, point/order/referral, leaderboard, price_history.
2. FastAPI app, session middleware, Origin check, error envelopes giống §02.
3. Seed config voucher/deal/leaderboard mẫu, affiliate ID/sub_id để test.

### Phase 1 — Vertical slice có giá trị nhất

1. Auth email (register OTP login reset logout) + Google OAuth web.
2. `/api/me`, `/api/time`, `/`, auth modal, menu user.
3. Voucher feed + `voucher_card.js`; `/yt` async job + `/yt/check-status` live cho **một** sản phẩm Shopee; `/yt/vouchers`.
4. `/tich-diem` affiliate link generator + draft/cache.
5. `/san-deal` đọc feed/like/bookmark/comment guest.

### Phase 2 — Hoàn thiện nghiệp vụ cốt lõi

1. `/lich-su-gia` + crawler/cache.
2. Các landing còn lại (sync + async + ma30) và alias.
3. `/dua-top`, `/hang-thanh-vien`, referral + điểm/đơn giản (mô phỏng đơn/duyệt điểm).
4. Thông báo inbox + push + preference.
5. Deal composer + ingest Zalo/Telegram + short link redirect.

### Phase 3 — Native, admin, tối ưu

1. PWA service worker/manifest, offline banner.
2. Android/iOS shell + native auth/push/back/status bar.
3. Admin login OTP + dashboard duyệt đơn/đổi quà/rút tiền/deal.
4. Rate limit, CSP, tests, load test.

## 7. Checklist parity và test

### 7.1 API contract

- [ ] Cookie session có HttpOnly, Secure, SameSite=Lax; hết hạn đúng.
- [ ] 422 Pydantic giống field loc/type; 404/405 JSON; CORS đúng hai origin.
- [ ] POST auth thiếu Origin → 403; cross-origin → 403; same-origin → xử lý.
- [ ] Google/Apple OAuth state/nonce được verify, next nội bộ; native id_token verify audience/issuer.
- [ ] `/auth/send-otp`, register/login/reset trả đúng `{success,error|message}`; OTP dùng một lần/rate limit.
- [ ] `/api/me` khách/đăng nhập/locked; `/api/notifications` + read/read-one; update-phone.
- [ ] Voucher schema đủ field; filter pick/cap; disabled/desktop_blocked/has_link.
- [ ] Conversion job: pending→processing→complete/error; queue_position; timeout; maintenance/rate_limited; không lộ dữ liệu job người khác.
- [ ] Shopee URL validation: chặn direct/video ở cả client/server; link rút gọn được resolve.
- [ ] `/api/generate-affiliate-link`: 4 sàn, tracking_user_id null/khác null, short link Shopee đúng regex, error envelope.
- [ ] Price history days 30/90/180; points date/price; convert link.
- [ ] Deal list envelope, pagination before_id/limit max, search q, check-new, bookmarks, comments `content`, create/edit/delete/pin roles, image headers.
- [ ] Leaderboard schema, month query, phase/countdown/my_standing.
- [ ] Short link UA desktop/mobile + sub_id; 404 slug lạ.

### 7.2 E2E UI

- [ ] Home khách/đăng nhập; nút cài PWA; modal tải app; video; quên mật khẩu; OTP cooldown.
- [ ] Mobile viewport 360–430 px; bottom nav chỉ trong app; safe-area; back button đóng modal đúng thứ tự.
- [ ] Voucher card còn/hết lượt, countdown, notification switch khi giả lập `GanmaApp`.
- [ ] `/yt`: nhập/dán/auto; trạng thái loading/queue; kết quả live 1 CTA; product_link 2 CTA; lỗi maintenance; lịch sử “Gắn lại”.
- [ ] `/fb`: bug guard `soldOutAll` nên sửa; `/fashion` rỗng khác hết; `/ig`.
- [ ] `/tich-diem`: khách preview → login → restore draft → tạo lại link; sao chép chỉ khi ready; 4 sàn.
- [ ] `/lich-su-gia`: chart, tooltip, lịch sử 5, cache 24 h, đổi ngày, AbortController.
- [ ] `/san-deal`: 4 tab, vô hạn, search local+server, like/bookmark optimistic + rollback (cải tiến), comment sheet, composer, ảnh, poll.
- [ ] `/dua-top`: tháng, countdown, upcoming, trạng thái người dùng (disqualified/ranked/unranked), top 3/4–10.
- [ ] `/doi-qua` + `/thong-ke`: dựng màn sau login và test đổi quà/rút tiền theo thiết kế riêng.
- [ ] Admin OTP, rate limit, hết hạn session.

### 7.3 Phi chức năng

- [ ] CSP nonce không phá inline script; XSS test caption/comment/url/error/mã voucher.
- [ ] Rate limit OTP/login/convert/affiliate; audit log admin; không lộ secret.
- [ ] Job worker retry/backoff, idempotency; queue position chính xác; dọn job cũ.
- [ ] Ảnh deal cache bust khi sửa; CDN/ETag; static cache-control + filename hash.
- [ ] Backup DB, migration, healthcheck; log không ghi token/OTP/secret.
- [ ] Load test: `check-new` 10 s/user, voucher 30 s/user, conversion burst.

## 8. Phần cần tự quyết vì chưa có bằng chứng

1. **Tên/loại DB, schema SQL, ORM.**
2. **Công thức điểm/hoàn tiền thật** (`buyer_rate=40` không khớp ví dụ live; xem lại nghiệp vụ/đơn).
3. **Nhà cung cấp affiliate & API** (Shopee Affiliate, Accesstrade, HeyShop…); chỉ chắc chắn URL redirect có `affiliate_id=17373350682` và sub_id.
4. **UI/API `/doi-qua`, `/thong-ke`, `/ganmaadmin` sau login.**
5. **Cơ chế lấy dữ liệu giá** (API nào, tần suất crawl) và lịch sử deal 48 h có cấu hình không.
6. **Thuật toán công bằng Đua Top**, phase transition, tie-break và cách cộng ví; client chỉ hiển thị thể lệ và dữ liệu.
7. **Chống gian lận referral/device** thực tế; rate limit, OTP TTL, password hash.
8. **Push provider/FCM project, Apple Service ID/keys, Google OAuth client secret**, SMTP.
9. **Native shell thực tế**: Android dùng WebView wrapper nào? iOS dùng Capacitor bản nào? Bridge method đã quan sát là hợp đồng tối thiểu.
10. **Thương hiệu/asset**: logo, màu, font, bản quyền nội dung; clone nên dùng asset hợp lệ của bạn.

Các khoảng trống này không chặn việc dựng clone hoạt động; khi triển khai thật hãy ghi đè bằng credential/nghiệp vụ của bạn thay vì cố bám giá trị snapshot.
