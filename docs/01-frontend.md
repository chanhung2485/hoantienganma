# 01 — Frontend Ganma

## 1. Bản đồ route

Trạng thái ghi ngày 2026-12-21 (UTC+7). “SSR” = HTML server render; “Khách” = trang không có dữ liệu sau đăng nhập trong ảnh chụp.

| Route | Alias / redirect | Loại | Chức năng chính | Asset/script đặc thù |
|---|---|---|---|---|
| `/` | `/?login=1&next=…`, `/?ref=…`, `/?open_profile=true`, `/?error=account_locked` | SSR, khách | Hub 8 tiện ích, banner, đăng nhập, menu user, hồ sơ modal, video, ref/device ID | `app_transitions.js`, `user-ranks.js` |
| `/ma-giam-gia` | — | SSR + JS | Danh mục 4 voucher, lọc client, refresh 30 s | inline `currentItems` |
| `/tich-diem` | — | SSR + JS | Tạo link mua tích điểm cho Shopee/TikTok/Lazada/ShopeeFood | inline app, auth; `app_transitions.js` |
| `/san-deal` | `?tab=all|tap-hoa|voucher|cong-nghe`, hash `#card_<id>` | SSR + JS | Feed deal, tìm kiếm, like/lưu/comment/chia sẻ, composer ẩn | inline ~102 KB, `user-ranks.js`, `app_transitions.js` |
| `/dua-top` | — | SSR + JS | Bảng xếp hạng đua top tháng, tháng, thưởng, hạng cá nhân | inline `INITIAL_DATA`, `user-ranks.js`, auth |
| `/doi-qua` | — | SSR **khách** | Vỏ trang đổi quà/rút tiền; mời đăng nhập | auth, `app_transitions.js` |
| `/lich-su-gia` | — | SSR + static JS | Tra lịch sử giá Shopee, chart SVG, lịch sử/cache | `price-history.js`, `app_transitions.js` |
| `/dong-ho` | — | SSR + JS | Đồng hồ săn sale chính xác .01 s, countdown 3 giây, PiP/mini widget | inline ~30 KB, `voucher-card.js` |
| `/gioi-thieu` | — | SSR, khách | Chương trình referral 30%/3 tháng, CTA chia sẻ, thống kê | auth; không fetch API riêng |
| `/ca-nhan` | `/tai-khoan` (giống từng byte) | SSR **khách** | Hồ sơ, ví điểm, hạng, sửa SĐT, đăng xuất | auth, inline phone scripts |
| `/thong-bao` | — | SSR **khách** | Inbox thông báo, lọc, chi tiết, đánh dấu đã đọc | inline notifications, auth |
| `/thong-ke` | — | Auth-gated | Chi tiết đơn/điểm; khách 302 → `/?login=1&next=/thong-ke` | chưa có HTML sau login |
| `/hang-thanh-vien` | — | SSR + JS | 5 hạng thành viên, quyền lợi, min điểm 90 ngày | inline `TIERS`, `user-ranks.js`, auth |
| `/ma30` | `/ma-30` (trang riêng, cùng nội dung/flow) | SSR + JS | Voucher Shopee 30%, claim link | `voucher-card.js`, `app_transitions.js` |
| `/ma25` | `/ma-25`, `/zalo` (3 trang tương tự, khác prefix API) | SSR + JS | Flow mã 25%, engine động `youtube`/`universal_ig` | inline async job, `voucher-card.js` |
| `/yt` | `/yt?pick=22&cap=100k|3tr` | SSR + JS | Flow YouTube Shopping 22%, async job | inline ~50 KB, voucher card |
| `/yt_lz` | — | SSR + JS | Mã YouTube × Lazada | inline ~37 KB, voucher card |
| `/fashion` | `/thoi-trang` | SSR + JS | Voucher thời trang, convert một-shot | inline ~32 KB, voucher card |
| `/fb` | — | SSR + JS | Voucher Facebook, convert một-shot | inline ~33 KB, voucher card |
| `/ig` | — | SSR + JS | Voucher Instagram, convert một-shot | inline ~32 KB, voucher card |
| `/chinh-sach-bao-mat` | — | SSR tĩnh | Chính sách bảo mật, cập nhật 01/01/2026 | `app_transitions.js` |
| `/meo` | — | SSR tĩnh | Video hướng dẫn YouTube `Bj4ga9cc8M4` | `app_transitions.js` |
| `/xoa-tai-khoan` | — | SSR + JS | Trang yêu cầu xoá tài khoản | inline gọi `/auth/delete-account` |
| `/tai-app` | — | HTML nhỏ | Chọn Google Play/App Store; iPad/MacIntel tự chuyển App Store | inline redirect |
| `/tham-gia-zalo` | — | 302 | Vào nhóm Zalo hỗ trợ | — |
| `/ganmaadmin/login` | `/ganmaadmin` → 307 | SSR + inline | Đăng nhập admin user/pass + OTP | inline ~4 KB |
| `/deal/<slug>` | `deal.ganma.vn/<slug>` | 302 | Short link affiliate UA-aware | — |

Alias đã quan sát bằng HTTP:

- `/tai-khoan` = `/ca-nhan`; `/thoi-trang` = `/fashion`; `/ma25` ≈ `/ma-25` ≈ `/zalo`; `/ma-30` ≈ `/ma30`.
- Alias dùng endpoint theo prefix của alias: `/ma25/vouchers`, `/ma25/request-conversion`, `/ma25/check-status`, `/ma25/maintenance-status`; `/ma-25/*`, `/thoi-trang/vouchers`, `/thoi-trang/convert`, `/ma-30/vouchers`, `/ma-30/api/get-link`.
- `/dieu-khoan-dich-vu` được `/doi-qua` footer trỏ tới nhưng trả **404** tại thời điểm chụp. `/admin`, `/deal`, `/dang-nhap` cũng 404.

### 1.1 Route theo trạng thái đăng nhập

- Khách: `/`, `/doi-qua`, `/ca-nhan`, `/thong-bao`, `/gioi-thieu`, `/hang-thanh-vien`, `/dua-top` có CTA/modal đăng nhập. Sau login server trả lại cùng URL với dữ liệu đã render; không có JSON API riêng cho phần lớn UI hồ sơ.
- `/thong-ke` là route duy nhất quan sát được tự redirect khách sang home kèm `login=1&next=...`.
- `/san-deal` không có modal auth; like/bookmark/comment cứ gửi, server quyết định (khách vẫn like/bookmark được trong probe; comment lỗi/không có UI).

## 2. Kiến trúc bundle và mã nguồn

### 2.1 Static assets

| File | Kích thước | Vai trò |
|---|---:|---|
| `/static/app_transitions.js?v=…` | 61.651 B | Shared runtime điều hướng + auth native + tiện ích |
| `/static/app_transitions.css` | 26.785 B | Hiệu ứng chuyển trang, skeleton, bottom bar app, banner offline |
| `/static/voucher-card.js` | 19.114 B | `window.VoucherCard` render + poll + notification switch |
| `/static/voucher-card.css` | 14.002 B | Style thẻ voucher |
| `/static/price-history.js?v=33` | 52.010 B | Toàn bộ tool lịch sử giá |
| `/static/user-ranks.js` + `.css` | 12.366 B + 4.514 B | Renderer huy hiệu/avatar/medal hạng |
| `/manifest.json` | 932 B | PWA manifest |
| `/sw.js` | 3.318 B | Service worker |

Query `?v=` **chỉ là cache-buster phía URL**, nginx trả cùng nội dung/ETag cho mọi `v` (đã thử `voucher-card.js?v=26/32/33/34`; `app_transitions.js?v=86/88/92`). Service worker cache dùng `CACHE_NAME='ganma-cache-v94-ruby'`; `AUTH_SCRIPT='/static/app_transitions.js?v=86'`. Không có sourcemap/hash filename; file cố định, sửa trực tiếp.

### 2.2 Mẫu mã frontend

- ES5 chủ yếu (`var`, function, IIFE), string template HTML, DOM API thuần; không npm runtime, không TypeScript, không framework.
- CSS inline theo trang + một số file dùng chung; icon SVG inline; font Google `Montserrat` (800/900) + `Outfit` (400/600/700/900).
- Nhiều logic copy-paste: auth modal lặp ở mọi trang; 3 landing `/yt`, `/yt_lz`, `/zalo` cùng khung; `/fashion`, `/ig`, `/fb` cùng khung; 6 script inline giống nhau về auth.
- Hầu hết dữ liệu server truyền vào JS qua biến inline (`INITIAL_DATA`, `TIERS`, `currentItems`, `CB_FLAGS`, `DEAL_ACTOR`, `IS_LOGGED_IN`, `rawNotifications`).

## 3. Shared runtime `app_transitions.js`

Chạy trên mọi trang, `defer` (trừ `/lich-su-gia` dùng v=88 nhưng nội dung y hệt):

1. **Dọn auth cũ:** xoá `localStorage.ganma_token`, `ganma_user_cache`; cookie HttpOnly là nguồn phiên.
2. **Logout modal:** `window.ganmaLogout(next)` gọi `POST /auth/logout`; thành công xoá thêm `ganma_registered_fcm_token`, `sessionStorage.reward_claim_checked`, gọi native `AndroidStatusBar.flushCookies()` nếu có; chỉ nhận `next` nội bộ bắt đầu `/`, không `//`, không `\`. `promptLogout`/`confirmLogout` dựng modal xác nhận.
3. **Safe area/app detection:** UA `GanmaApp` hoặc có `window.AndroidStatusBar`; đọc `getStatusBarHeight`, `getNavigationBarHeight`, set CSS vars `--safe-top`, `--safe-bottom`; đồng bộ màu status bar qua `setStatusBarColor(metaThemeColor)`.
4. **Chuyển trang:** bắt click `.btn-back, .btn-back-home, [data-nav="back"]`; prefetch link nội bộ (`priority:'low'`, `cache:'force-cache'`, bỏ qua auth/admin/api/các trang riêng tư); skeleton, progress bar, hiệu ứng slide; xử lý `pageshow/popstate`.
5. **Bottom nav (chỉ app):** dựng `<nav id="ganmaBottomBar">` 5 tab: Trang chủ `/`, Tích điểm `/tich-diem`, Săn Deal `/san-deal` (FAB giữa), Đổi quà `/doi-qua`, Cá nhân `/ca-nhan`; tab active theo path; click dùng `location.replace`, tab hiện tại thì scroll top.
6. **Native Google/Apple login:** phát hiện `Capacitor.Plugins.GanmaGoogleAuth`/`GanmaAppleAuth` hoặc `AndroidStatusBar.nativeGoogleLogin`. Native trả `idToken` → gọi `POST /api/auth/google-native` hoặc `/api/auth/apple-native` kèm `device_id`, `next`; thành công `location.href = data.redirect || '/'`.
7. **Google One Tap web:** nếu chưa login, chèn `https://accounts.google.com/gsi/client`, client ID mặc định `167483027757-j2b5o9kmha54ipu9ogthumuftp1vt6t0.apps.googleusercontent.com`; callback gửi `credential` tới `/api/auth/google-native`.
8. **Tiện ích native:** `readClipboardUniversal()` thử `AndroidStatusBar.getClipboard` → `Capacitor.Plugins.Clipboard.read` → `Capacitor.nativePromise('Clipboard','read')` → `navigator.clipboard.readText`; `dismissKeyboard()`; `window.handleAppBackButton()` đóng lần lượt auth modal, reward modal, video, profile, saved deals, comment sheet, lightbox, note modal, user drawer, bottom bar rồi về `/` với các trang chính.
9. **Device ID `syncDeviceId()`:** ưu tiên `AndroidStatusBar.getDeviceId()` → `android_<id>`, cookie `ganma_did`, localStorage, cuối cùng tự sinh `did_<base36 time><random>`; ghi cả cookie (10 năm, `SameSite=Lax`) và localStorage.
10. **Thưởng cài app:** trong app, mỗi session gọi `POST /api/claim-app-reward {device_id}`; kết quả `awarded:true` hiện modal chúc mừng `order_num`, `points` (mặc định 10.000). Chú ý hàm `checkTesterAppReward()` **không có call site** trong bundle đã chụp — endpoint hiện chưa được kích hoạt từ code này.
11. **Push/FCM:** `onFcmTokenReceived` hoặc Android `getFcmToken()` gửi `POST /api/notifications/register-device {fcm_token,device_id,platform}`; iOS dùng `Capacitor.Plugins.GanmaPush` (`getToken`, `addListener('tokenReceived'|'notificationTap')`, `consumePendingNotification`).
12. **Khác:** toast toàn cục, banner online/offline, chặn submit khi offline, sửa CSS safe inset, đăng ký `/sw.js`.

## 4. Shared voucher card `VoucherCard`

`window.VoucherCard = { init, load, render, escapeHtml, showAppModal }`.

- Gọi `init(endpoint, onChange)` → `loadNotificationPreference` + `load` ngay + lặp mỗi **30 s**.
- Endpoint trả `{vouchers, hours, disabled?, desktop_blocked?, has_link?}`. Voucher card:
  - Tiêu đề/subtitle được chuẩn hoá tiếng Việt (`Tối đa …`, `Đơn từ …`, hạ `K/KTR`).
  - Thanh đã dùng = `100 - percent_left`.
  - `sold_out` boolean được ưu tiên; nếu không có thì suy ra `percent_left <= 0`.
  - `expiry` → nhãn hạn; `hours` → parse các giờ xuất hiện trong chuỗi, countdown tới mốc kế tiếp mỗi giây; hết countdown tự reload endpoint (tối đa 1 lần/5 s).
  - Nếu `hours` và đang hết mã: hiện “Thêm lượt: <giờ>H (mm:ss)”.
  - Không render gì nếu `vouchers` rỗng và không có `notificationPlatform` (trừ khi card có thông báo).
- Notification switch (chỉ trong app):
  - Map endpoint prefix → platform: `yt→youtube`, `ig→instagram`, `fb→facebook`, `fashion→fashion`, `ma25|zalo|ma-25→zalo_video`, `ma30|ma-30→ma30`.
  - Đọc `GET /api/notifications/voucher-preference?platform=…`; lưu `POST /api/notifications/voucher-preference {platform, enabled}`.
  - Bật: iOS lấy token qua `GanmaPush.getToken({requestPermission:true})`; Android `AndroidStatusBar.getFcmToken()`; đăng ký `POST /api/notifications/register-device`; sau đó mới lưu preference.
  - Ngoài app hoặc thiếu token: hiện modal “Vui lòng tải app…” hoặc đăng nhập.
- `voucher-card.js` là **UI thông báo**, không tạo voucher. Không render voucher nếu request lỗi; lỗi bị nuốt.

## 5. State, storage và cookie phía client

### 5.1 Cookie

| Cookie | Ai ghi | Thuộc tính quan sát | Mục đích |
|---|---|---|---|
| `session` | Server | `HttpOnly; Path=/; Max-Age=1209600 (~14 ngày); SameSite=lax` (chưa thấy `Secure` trong probe) | Session ký; chứa dữ liệu OAuth state tạm thời |
| `ganma_apple_flow` | Server (Apple OAuth) | `HttpOnly; Max-Age=600; Path=/; SameSite=none; Secure` | State/nonce/next cho Apple flow |
| `ganma_did` | JS (home/shared) | `path=/; max-age=315360000 (~10 năm)`; shared thêm `SameSite=Lax`; có thể URL-encode | Device fingerprint chống gian lận/referral/reward/push |
| `ganma_ref` | JS home | `path=/; max-age=86400`; **không encode** | Mã referral, sống 24 h |
| `ganma_logged_in=1` | Server (suy ra từ shared `checkIsLoggedIn`) | không rõ flags | Dấu hiệu nhanh để bỏ qua Google One Tap; không phải nguồn auth |

> Ghi chú: đoạn `checkIsLoggedIn()` trong `app_transitions.js` đọc `document.cookie.includes('ganma_logged_in=1')`, nên cookie này (nếu tồn tại) phải không HttpOnly.

### 5.2 localStorage

| Key | Trang | Nội dung / TTL |
|---|---|---|
| `ganma_did` | home/shared | Bản sao device ID |
| `ganma_registered_fcm_token` | shared | Token push cuối đã đăng ký thành công |
| `shopeeYT_history`, `shopeeYT_lastResult` | `/yt` | Lịch sử + kết quả gần nhất |
| `shopeeFB_history`, `shopeeIG_history`, `shopeeFashion_history` | `/fb`, `/ig`, `/fashion` | Lịch sử chuyển đổi; `*_lastResult` tùy trang |
| `lazadaYT_history`, `lazadaYT_lastResult` | `/yt_lz` | Lịch sử/kết quả Lazada |
| `shopee25_history`, `shopee25_lastResult` | `/zalo`, `/ma25`, `/ma-25` | Lịch sử gắn engine + profile |
| `ganma_points_last_result_v1` | `/tich-diem` | Kết quả affiliate gần nhất, owner (`guest`/`u<id>`), TTL 24 h |
| `ganma_price_lookup_history_v1` | `/lich-su-gia` | Tối đa 5 sản phẩm tra gần nhất |
| `ganma_price_last_result_v1` | `/lich-su-gia` | Toàn bộ response giá + points, TTL 24 h, tối đa 730 điểm, `days ∈ {30,90,180}` |
| `ganma_token`, `ganma_user_cache` | legacy | Bị xoá khi shared runtime chạy; không còn được ghi |

### 5.3 sessionStorage

| Key | Trang | Nội dung |
|---|---|---|
| `ganma_hide_balance` | home, `/ca-nhan` | `'0'` mới hiện số dư; mặc định/`'1'` che bằng `********`; giá trị thật vẫn ở `data-real` trong DOM |
| `ganma_nav_dir` | shared CSS/JS | Hướng hiệu ứng chuyển trang `forward/back` |
| `ganma_deal_active_tab` | `/san-deal` | Tab hiện tại; URL `?tab=` cũng được ghi |
| `ganma_points_login_draft` | `/tich-diem` | `{url,platform,savedAt}` giữ qua login, TTL 30 phút |
| `reward_claim_checked` | shared app | Cờ mỗi session cho `/api/claim-app-reward` |

## 6. Timer, polling, debounce

| Nơi | Nhịp | Việc |
|---|---|---|
| `VoucherCard` | 30.000 ms | `GET voucher endpoint`; countdown mỗi 1.000 ms; auto reload khi hết countdown ≤1 lần/5 s |
| `/ma-giam-gia` | 30.000 ms | Refresh danh mục, **không gọi ngay khi tải** |
| `/san-deal` | 10.000 ms | `GET /api/deals/check-new`; bỏ qua khi tab ẩn/saved view/mở search; `visibilitychange` gọi ngay |
| `/dua-top` | 1.000 ms | Chỉ countdown; phase `upcoming` tự reload khi hết giờ (retry tối đa 5 lần cách 3 s) |
| `/dong-ho` | 120.000 ms + RAF | Đồng bộ server time mỗi 2 phút; vẽ đồng hồ mỗi frame |
| `/yt`, `/yt_lz`, `/zalo`, `/ma25`, `/ma-25` | 1.000 ms | Poll job status; poll maintenance riêng mỗi 3.000 ms |
| `/tich-diem` | 400 ms + input debounce 300 ms | Watcher dự phòng (và Android watcher 300 ms khi focus), không phải poll API |
| `/lich-su-gia` | 300 ms/50 ms | Auto lookup sau khi URL hợp lệ; 2 AbortController timeout 45 s |
| `/yt` | 300 ms/50 ms | Auto convert sau nhập/dán; watcher Android 300 ms |
| Auth modal | 1.000 ms | OTP cooldown 60 s |

Không có WebSocket/SSE. Kết nối realtime chỉ là polling/kéo ngang ở trên.

## 7. PWA, offline và cài đặt

- Manifest: tên “Ganma - Gắn Mã Shopee Tự Động”, short_name `Ganma`, `display: standalone`, `orientation: portrait-primary`, theme `#FF512F`, background `#F5F7FA`, start/scope `/`, id `/`; icon 48/180/192/1024.
- `sw.js`: cache `ganma-cache-v94-ruby`, precache `app_transitions.css?v=93`, `app_transitions.js?v=86`, `voucher-card.css?v=26`, `voucher-card.js?v=26`, `favicon.ico`.
  - `app_transitions.js`: network-first no-store, fallback cache.
  - `app_transitions.css`: network-first fallback cache.
  - Static `/static/*` và `.ico`: cache-first, đồng thời background fetch `cache:'no-cache'` cập nhật cache.
  - Navigation: private paths (`/`, `/ca-nhan`, `/tai-khoan`, `/doi-qua`, `/tich-diem`, `/gioi-thieu`, `/thong-ke`, `/thong-bao`, `/auth*`, `/admin*`, `/ganmaadmin*`, `/san-deal`, `/deal*`, …) **không cache**, luôn mạng. Các trang công khai khác network-first, cache nếu 200, offline trả HTML báo offline 503.
  - Service worker gọi `skipWaiting()` + `clients.claim()`.
- Nút cài đặt trên Chrome (accessibility label “Install Ganma - Gắn Mã Shopee Tự Động”) là **PWA install prompt** từ manifest, không phải Chrome extension của Ganma. Không tìm thấy `chrome-extension://`/webstore nào trong bundle.
- Ngoài app: home có modal tải app (`#appDownloadModal`) với Google Play/App Store/QR; Android UA mở link Play, iOS UA đổi link top thành App Store; desktop hiện modal; trong app ẩn link tải.
- `/tai-app`: trang chọn store đơn giản; iPad/MacIntel touch tự chuyển App Store.

## 8. Shell Android/iOS và native bridge

### 8.1 Android

- UA chứa `GanmaApp`; HTML gắn class `ganma-app`, CSS dùng `--safe-top/--safe-bottom`.
- `window.AndroidStatusBar` (JavaScript interface) được gọi:
  - `getStatusBarHeight()`, `getNavigationBarHeight()`, `setStatusBarColor(hex)`, `getAppVersion()`.
  - `flushCookies()`, `clearCookies()` — đồng bộ cookie WebView ↔ native (có vẻ native HTTP client giữ cookie).
  - `nativeGoogleLogin()`; native gọi lại `window.onGoogleNativeSuccess(idToken)` / `onGoogleNativeError(code,msg)`.
  - `getDeviceId()`, `getClipboard()`, `getFcmToken()`.
  - `setFloatingClockCountdown(bool)` cho widget đồng hồ nổi.
- Native có thể gọi `window.handleAppBackButton()`, `window.onNativeKeyboardState(visible,height)`, `window.handleNetworkStatus(isOnline)`.

### 8.2 iOS / Capacitor-style

- Plugin được kiểm tra: `Capacitor.Plugins.GanmaGoogleAuth.signIn()` → `{idToken}`; `GanmaAppleAuth.signIn()` → `{idToken,user,name}`; `GanmaPush` (`getToken`, `addListener`, `consumePendingNotification`); `Clipboard.read`; `nativePromise('Clipboard','read',{})`; `Capacitor.Plugins.Keyboard` cho bottom sheet comment.
- iOS app có status bar inset mặc định 44px (`--safe-top` khi UA GanmaApp).
- iOS WebView không có `Safari` trong UA bị chặn Google login web để tránh lỗi; hiện alert hướng dẫn “Mở bằng Safari” trừ khi có `GanmaGoogleAuth`.

### 8.3 Store metadata

- Android package `vn.ganma.app`; Play Store hiển thị “Ganma - Gắn mã & Mua sắm”, developer Nguyễn Xuân Duy, liên hệ `hotro@ganma.vn`, website `ganma.vn`, 500+ lượt tải tại thời điểm chụp.
- iOS: tên “Ganma - Gắn mã & Mua sắm”, seller **Xuan Duy Nguyen**, app id `6817179308`, phiên bản **1.0.2** (cập nhật 2026-12-14), phát hành 2026-10-19, yêu cầu iOS 15.0+, rating 5/5 (1 đánh giá).
- Cả hai app chủ yếu là **shell bao quanh web**; không thấy UI native riêng ngoài widget/bridge; màn hình đăng nhập xã hội dùng SDK native rồi xác thực lại id token ở backend.

## 9. UI/UX và component đáng chú ý

| Thành phần | Quan sát |
|---|---|
| Auth bottom sheet | Copy trên nhiều trang; Google/Apple + email login/register/forgot; focus trap Tab, Escape, click backdrop có kiểm soát gesture; BFCache iOS reload; đổi nút Apple chỉ hiện trên thiết bị Apple |
| Menu user home | Drawer phải; khách có CTA đăng nhập; đã login hiện avatar frame theo hạng, badge, email, menu ví điểm/hạng/lịch sử đổi quà/thông báo/logout |
| Home cards | 8 thẻ tiện ích: mã giảm giá, tích điểm, đua top, đổi quà, săn deal (ẩn trong app), lịch sử giá (có placeholder `{price_history_hide}` chưa render trong HTML chụp), giới thiệu, đồng hồ |
| Thẻ voucher | Thiết kế ticket; số % lớn; màu theo nền tảng; thanh % đã dùng; trạng thái Còn mã/Tạm hết; khung giờ thêm lượt + countdown |
| Deal card | Ảnh lazy + lightbox; caption linkify + chip mã voucher copy được; badge theo nhóm; menu owner; like/comment/bookmark/chia sẻ; bottom sheet comment |
| Bottom navigation app | Chỉ render khi app/AndroidStatusBar; FAB Săn Deal nổi giữa; ẩn khi mở auth modal/comment sheet |
| Chart giá | SVG thuần client: đường + gradient area + point đánh dấu; tooltip theo pointer; responsive 280/330 px; không thư viện chart |
| Đồng hồ | 3 mức precision (giây, .1s, .01s); server-sync 3 mẫu chọn RTT nhỏ nhất; thanh cảnh báo 3 giây cuối; Document PiP/Video PiP/mini widget/Zalo intent |
| Admin login | CSS/JS inline riêng, form username/password → OTP 6 số; `pagehide/pageshow` ẩn dữ liệu nhạy cảm khi BFCache |

## 10. Điểm lệch pha/đáng lưu ý ở frontend

- `/fb`: UI disable khi `soldOutAll`, nhưng `startConversion()` và auto-convert **không chặn** `soldOutAll` — Enter/dán vẫn gọi `/fb/convert` dù voucher đã hết.
- `/yt`, `/yt_lz`, `/zalo`: `setInterval(checkStatus,1000)` không chờ request trước; request chậm có thể chồng; timeout 45 s chỉ tính từ lần đầu thấy `processing` và không hủy request treo; complete thắng timeout.
- `/zalo` alias: các nhánh lỗi trong `completeMa25Conversion` return trước `clearInterval` → poll có thể tiếp tục chạy.
- `/ma-giam-gia`: refresh 30 s nhưng không gọi ngay; `#filterBar` không có trong HTML khách dù code bind filter.
- `/tich-diem`: `showError` nội suy lỗi server vào `innerHTML` sau khi chỉ bỏ emoji; các chỗ khác escape. Store `ganma_ref` không encode khi ghi cookie.
- `/ca-nhan`, `/`: số dư chỉ bị che bằng text/attribute; `data-real` vẫn đọc được từ DOM.
- `home.html`: card lịch sử giá chứa literal placeholder `{price_history_hide}` trong HTML đã tải, có thể là lỗi template.
- `/doi-qua` footer trỏ `/dieu-khoan-dich-vu` nhưng route 404.
- Tên file cố định + query `?v=` không thực sự tạo phiên bản server-side; service worker còn trỏ `app_transitions.js?v=86` trong khi trang trỏ v=92; hiện nội dung giống nhau nên không lỗi, nhưng dễ lệch cache khi deploy.

Chi tiết dòng nguồn: [notes/voucher-landings.md](../notes/voucher-landings.md), [notes/deals-ranking.md](../notes/deals-ranking.md), [notes/account-rank.md](../notes/account-rank.md), [notes/points-rewards.md](../notes/points-rewards.md).
