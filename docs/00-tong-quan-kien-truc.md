# 00 — Kiến trúc tổng thể

## 1. Sơ đồ domain và thành phần

```mermaid
flowchart LR
    subgraph Clients["Client"]
        Web["Web / PWA\nHTML SSR + inline JS/CSS\n4 shared static scripts"]
        Android["Android app\nUA GanmaApp\nwindow.AndroidStatusBar"]
        iOS["iOS app\nCapacitor-style plugins\nGanmaGoogleAuth / GanmaAppleAuth / GanmaPush"]
    end

    subgraph Edge["Edge"]
        Nginx["nginx\nTLS, reverse proxy\nX-Frame-Options, HSTS, Referrer-Policy"]
    end

    subgraph Main["ganma.vn — FastAPI-like monolith (suy luận)"]
        Pages["Server-rendered routes\nJinja2 templates + JSON nhúng"]
        API["/api/*\nJSON API"]
        Auth["/auth/*\nGoogle OAuth, Apple OAuth\nemail + OTP + mật khẩu\nsession cookie ký HttpOnly"]
        Conv["Voucher conversion\njob queue + workers\nma30 get-link"]
        Deals["Sản Deal\nfeed SSR + /api/deals/*"]
        Rank["Đua Top + hạng + referral\n/api/me, /dua-top/api/data"]
        Price["Lịch sử giá\n/api/price-history*"]
    end

    Redir["deal.ganma.vn — Express\nShort link service\nUA-aware Shopee redirect"]
    Aff["Shopee Affiliate\ns.shopee.vn / an_redir\nIG Reels tracking params"]
    Social["Zalo / Telegram groups\n(nguồn deal tự động, suy luận)"]
    Stores["Google Play / App Store"]
    Email["Email OTP / Push FCM/APNs"]

    Web --> Nginx
    Android --> Nginx
    iOS --> Nginx
    Nginx --> Pages
    Nginx --> API
    Nginx --> Auth
    Pages --> Conv
    Pages --> Deals
    Pages --> Rank
    API --> Conv
    API --> Deals
    API --> Rank
    API --> Price
    API --> Auth
    Conv --> Redir
    Price --> Redir
    Deals --> Redir
    Conv --> Aff
    Redir --> Aff
    Deals -. "bài tự động" .-> Social
    Auth --> Email
    Rank --> Email
    Web -.-> Stores
```

## 2. Các domain

| Domain/path | Vai trò | Bằng chứng |
|---|---|---|
| `https://ganma.vn` | Web app SSR, API JSON, auth, admin | Header `server: nginx`; HTML nhiều route; tài liệu này |
| `https://ganma.vn/deal/<10 ký tự>` | Short link do backend chính trả về; 302 sang Shopee | `affiliate_response`/`price-history/convert`; `curl -D -` |
| `https://deal.ganma.vn/<mã>` | Short link service riêng, Express, UA-aware | `X-Powered-By: Express`, `Vary: User-Agent, Accept`, `Location` Shopee |
| `https://s.shopee.vn/...`, `https://shopee.vn/...` | Đích affiliate cuối | redirect chain đã ghi |
| `https://play.google.com/store/apps/details?id=vn.ganma.app` | App Android | HTML home, Play Store |
| `https://apps.apple.com/vn/app/ganma/id6817179308` | App iOS | HTML home, iTunes lookup API |
| `https://zalo.me/g/o6gewnph1u4ixrserjcm` | Nhóm Zalo hỗ trợ | `/tham-gia-zalo` → 302 |

Không thấy domain API riêng trong bundle; mọi call đều same-origin `/api/*`, `/auth/*`, hoặc path theo module (`/yt/*`, `/zzalo/*`, `/dua-top/*`, …).

## 3. Tech stack: quan sát hay suy luận?

| Lớp | Kết luận | Mức độ | Căn cứ |
|---|---|---|---|
| Reverse proxy | **nginx** | Quan sát | `Server: nginx` trên HTML/API/static |
| Backend framework | **FastAPI (Python)** | Suy luận rất mạnh | 422 `{"detail":[{"type":"missing","loc":["body","url"],...}]}` đúng Pydantic/FastAPI; 404 `{"detail":"Not Found"}`; 405 `{"detail":"Method Not Allowed"}` + `Allow`; endpoint trả JSON/HTML trên cùng app |
| Template/HTML | **Server-side template, khả năng cao Jinja2** | Suy luận | HTML đầy đủ theo từng route; biến server render vào script (`INITIAL_DATA`, `TIERS`, `currentItems`, `DEAL_ACTOR`, `rawNotifications`); dữ liệu khách/đăng nhập khác nhau |
| Session | **Starlette `SessionMiddleware`-style cookie ký** | Suy luận rất mạnh | Cookie `session=eyJ...<payload>.<sig>`; payload chứa `_state_google_<state>` khi bắt đầu OAuth; Max-Age 1209600, HttpOnly, SameSite=lax |
| OAuth | **Authlib/Starlette OAuth client** | Suy luận | State key `_state_google_<state>` trong session; redirect chuẩn authorization code; nonce OIDC; callback `/auth/google/callback`, `/auth/apple/callback` |
| Database | **Không xác định** (quan hệ/MySQL/Postgres hay document store đều có thể) | Chưa biết | Không có lỗi SQL/engine nào lộ ra qua probe; dữ liệu có quan hệ User/Deal/Comment/Voucher rõ ràng |
| Hàng đợi/job | **In-process/background worker hoặc hàng đợi nội bộ**, không thấy broker riêng | Suy luận | `job_id` UUID, trạng thái `pending → processing → complete/error`, `queue_position`; response POST trả ngay |
| Short-link service | **Node.js + Express** | Quan sát | `deal.ganma.vn` trả `X-Powered-By: Express`, `Vary: User-Agent, Accept`, `Cache-Control: private, no-cache, no-store, must-revalidate` |
| Frontend | **Vanilla JS/CSS, ES5/IIFE, không framework, không bundler** | Quan sát | 4 file tĩnh dùng chung; inline script trong HTML; không import map/JSX/react/vue; `var`, function declaration, template literal chọn lọc |
| PWA | Có manifest + service worker tự viết | Quan sát | `/manifest.json`, `/sw.js` (cache `ganma-cache-v94-ruby`) |
| Mobile | **WebView/Web shell + native bridge**, iOS theo hướng Capacitor | Suy luận từ tên bridge | UA `GanmaApp`, `window.AndroidStatusBar`, `Capacitor.Plugins.GanmaGoogleAuth/GanmaAppleAuth/GanmaPush/Clipboard`, `nativePromise`, `backButton`, `Keyboard`; store metadata |
| Analytics/third party | Google Fonts, Google Identity Services, YouTube embed, Shopee CDN ảnh, avatar Google | Quan sát | Link/script/fetch trong HTML |

## 4. Cách web app được dựng

### 4.1 Multi-page SSR + tăng cường bằng JS

- Mỗi URL chính trả nguyên trang HTML tiếng Việt, CSS layout + SVG icon đều inline, dữ liệu ban đầu được nhúng thẳng hoặc render sẵn trong DOM.
- Không có client router. Điều hướng bằng `<a href>` hoặc `location.href/replace/reload`; `app_transitions.js` thêm hiệu ứng chuyển trang, skeleton, prefetch.
- Các bundle tĩnh dùng chung:
  - `app_transitions.js` (~61.7 KB, 1823 dòng sau format): logout modal, safe-area, bottom navigation cho app, skeleton/prefetch, native Google/Apple login, Google One Tap, clipboard, `ganma_did`, app reward, FCM token, xử lý back Android, toast, offline banner.
  - `voucher-card.js` (~19.1 KB): render thẻ voucher, countdown khung giờ, poll voucher 30 s, bật/tắt thông báo mã thêm lượt.
  - `price-history.js` (~52 KB): form tra cứu giá, SVG chart tương tác, lịch sử localStorage, cache kết quả 24 h, tạo link Shopee.
  - `user-ranks.js` (~12.4 KB): SVG avatar frame/badge/medallion 5 hạng, không gọi API.
- Một số trang lớn có script nghiệp vụ inline: `san-deal` ~102 KB, `dua-top` ~21 KB, `yt` ~50 KB, `tich-diem` ~38 KB, `dong-ho` ~30 KB. Auth bottom-sheet được copy inline cho từng trang (~17.5 KB/lần).

### 4.2 Dữ liệu đầu vào / đầu ra

```mermaid
sequenceDiagram
    participant B as Browser/App WebView
    participant N as nginx → FastAPI
    B->>N: GET /yt (Cookie session, UA GanmaApp?)
    N->>N: Đọc session, render template + INITIAL_DATA
    N-->>B: HTML + JS inline + asset /static
    B->>N: GET /static/app_transitions.js, voucher-card.js, ...
    B->>N: GET /yt/vouchers (parallel / 30 s)
    B->>N: POST /yt/request-conversion {url,source:"YT"}
    N-->>B: {job_id,status:"pending"}
    loop mỗi 1000 ms
      B->>N: GET /yt/check-status?job_id=...
      N-->>B: processing | complete | error
    end
    Note over B,N: complete: product_info + youtube_link/cashback_link/output_mode
    B->>N: GET /api/me, /api/notifications, native-only endpoints...
```

### 4.3 Auth và trạng thái

- Cookie phiên HttpOnly được server đặt sau đăng nhập; JS không lưu JWT. Home vẫn gọi `/auth/logout` để server xoá cookie.
- Các trang (`/doi-qua`, `/ca-nhan`, `/gioi-thieu`, `/dua-top`, …) nhúng cờ `IS_LOGGED_IN`/`CURRENT_TIER`/`DEAL_ACTOR` từ server. Login thành công → reload hoặc redirect để server render lại.
- Các API JSON dùng cùng cookie; endpoint nào bắt buộc auth sẽ trả `success:false`/401/403 tuỳ nhóm.

## 5. Các module nghiệp vụ

| Module | Route/API | Trách nhiệm |
|---|---|---|
| Home & hub | `/`, `/ma-giam-gia`, `/tham-gia-zalo` | Điểm vào, thẻ tiện ích, banner, danh mục voucher, menu người dùng, modal hồ sơ, hành trình ref/device ID |
| Voucher engine | `/yt`, `/yt_lz`, `/zalo` (+ `/ma25`, `/ma-25`), `/ma30` (+ `/ma-30`), `/fashion` (+ `/thoi-trang`), `/fb`, `/ig` | Trạng thái voucher, nhận link Shopee/Lazada, gọi pipeline chuyển đổi Affiliate, hiển thị CTA lấy mã/tích điểm |
| Job conversion | `/yt*`, `/yt_lz*`, `/zalo*`, `/ma25*`, `/ma-25*` | Hàng đợi job, worker, `check-status`, bảo trì runtime |
| Points/affiliate | `/tich-diem`, `/api/generate-affiliate-link` | Sinh link Affiliate + ước tính điểm cho 4 sàn |
| Price intelligence | `/lich-su-gia`, `/api/price-history*` | Tra lịch sử giá Shopee, biểu đồ, tái tạo link affiliate |
| Deal feed | `/san-deal`, `/api/deals/*`, `deal.ganma.vn` | Feed social, tương tác, quản trị bài, short link affiliate |
| Ranking | `/dua-top`, `/dua-top/api/data`, `/hang-thanh-vien` | Bảng xếp hạng tháng, thưởng, hạng thành viên 5 bậc |
| Account | `/ca-nhan`, `/tai-khoan`, `/xoa-tai-khoan`, `/auth/*` | Hồ sơ, SĐT, điểm, hạng, xoá tài khoản, đăng nhập/đăng ký/quên mật khẩu |
| Notifications | `/thong-bao`, `/api/notifications/*` | Inbox, đánh dấu đã đọc, token FCM/APNs, preference voucher |
| Referral | `/gioi-thieu`, `/?ref=...` | Link mời, thống kê, hoa hồng 30%/3 tháng |
| Rewards | `/doi-qua` | Đổi thẻ cào/rút tiền — **chỉ thấy guest shell**, nghiệp vụ sau login chưa rõ |
| Utilities | `/dong-ho`, `/meo`, `/tai-app`, `/tham-gia-zalo` | Đồng hồ mili-giây, video hướng dẫn, store selector, nhóm Zalo |
| Admin | `/ganmaadmin/login` | Đăng nhập admin user/pass + OTP 6 số; phần sau login chưa thấy |

## 6. Mức độ chắc chắn và khoảng trống

- **Chắc chắn cao:** route HTML, tên endpoint, field request/response mà client đọc, cookie/storage, timer/polling, schema voucher/deal/leaderboard, redirect Shopee.
- **Suy luận hợp lý:** FastAPI/Jinja2/Authlib, cấu trúc DB, worker nội bộ, danh sách nguồn deal, cơ chế attribution phía server.
- **Chưa biết:**
  - Endpoint/UI sau đăng nhập của `/doi-qua` (đổi quà, thẻ cào, rút tiền, lịch sử giao dịch) và `/thong-ke` (chi tiết đơn/điểm).
  - Dữ liệu thật trong `/ca-nhan` (tiến độ hạng, số dư), `/gioi-thieu` (link ref, số bạn, thu nhập), `/thong-bao` (mảng `rawNotifications`) khi có session.
  - API/UI hậu đăng nhập của `/ganmaadmin`.
  - DB, tên bảng/cột, thuật toán tính điểm/hoàn tiền/đối soát, cơ chế retry/queue backend, rate limit cụ thể.
  - Hợp đồng đầy đủ của `/api/generate-affiliate-link` khi thành công (probe thật bị Shopee/link trả lỗi); schema chỉ suy từ client.
  - API key/bí mật Affiliate, OAuth client secret, session secret (không lộ phía client).

Xem [05-bao-mat-va-chat-luong.md](05-bao-mat-va-chat-luong.md) cho danh sách bug/lệch pha và [06-lo-trinh-clone.md](06-lo-trinh-clone.md) cho blueprint dựng lại.
