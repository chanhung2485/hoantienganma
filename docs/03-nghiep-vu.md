# 03 — Các luồng nghiệp vụ end-to-end

## 1. Đăng nhập, đăng ký, quên mật khẩu, xoá tài khoản

### 1.1 Sơ đồ tổng quát

```mermaid
flowchart TD
    A["Người dùng mở auth modal"] --> B{"Chọn cách đăng nhập"}
    B -->|Google web| C["GET /auth/login/google?next=..."]
    C --> D["Google OAuth → /auth/google/callback"]
    D --> E["Server tạo/cập nhật user + session cookie"]
    E --> F["Redirect next nội bộ"]
    B -->|Apple| G["GET /auth/login/apple?next=..."]
    G --> H["Apple form_post → /auth/apple/callback"]
    H --> E
    B -->|Google/Apple native| I["SDK native → id_token"]
    I --> J["POST /api/auth/*-native\n{id_token,next,device_id}"]
    J -->|success| K["redirect hoặc reload"]
    B -->|Email đăng ký| L["POST /auth/send-otp {type:'reg'}"]
    L --> M["Nhập OTP → POST /auth/register"]
    M --> E
    B -->|Email đăng nhập| N["POST /auth/login"]
    N --> E
    B -->|Quên mật khẩu| O["POST /auth/send-otp {type:'forgot'}"]
    O --> P["POST /auth/reset-password {email,otp,new_password}"]
    P --> Q["Quay lại tab đăng nhập"]
```

### 1.2 Email + mật khẩu + OTP

- Email được trim và kiểm regex `^[^\s@]+@[^\s@]+\.[^\s@]+$`.
- Mật khẩu đăng ký: tối thiểu 6 ký tự, có ít nhất một chữ hoa ASCII, một chữ số, một ký tự `\W_` (ký tự đặc biệt hoặc dấu gạch dưới). Server kiểm lại; probe cho thấy `abcdef` bị từ chối dù đủ 6 ký tự.
- Luồng đăng ký:
  1. `POST /auth/send-otp {email,type:"reg"}` → `{success:true,message}`; client khoá nút 60 s.
  2. Người dùng nhập OTP email + mật khẩu + nhắc lại.
  3. `POST /auth/register {email,password,otp}`; lỗi OTP: `Mã OTP không hợp lệ, đã hết hạn hoặc không thể sử dụng.`
  4. Thành công server đặt cookie phiên; trang home redirect `next` nội bộ nếu có, còn các modal dùng chung reload trang.
- Luồng quên mật khẩu:
  1. `POST /auth/send-otp {email,type:"forgot"}` (client không kiểm độ mạnh mật khẩu ở bước này).
  2. `POST /auth/reset-password {email,otp,new_password}`; server vẫn áp chính sách mật khẩu mạnh (probe xác nhận).
  3. Thành công báo `data.message`, sau 1,5 s quay lại tab đăng nhập; không tự đăng nhập.
- Đăng nhập: `POST /auth/login {email,password}`. Với email chưa đăng ký, server trả `Email chưa được đăng ký hoặc tài khoản dùng đăng nhập Google`, tức là có thể phân biệt email tồn tại/không.
- Cooldown OTP 60 s chỉ ở client; backend có thể có rate limit/cooldown riêng (chưa probe vì không muốn gửi mail thật).

### 1.3 OAuth web và native

- Web Google dùng authorization code + OIDC `nonce`; state lưu trong session cookie ký. Web Apple dùng `response_type=code id_token`, `form_post`, state JWT + cookie `ganma_apple_flow` 10 phút.
- Native:
  - Android: `AndroidStatusBar.nativeGoogleLogin()` → callback JS `onGoogleNativeSuccess(idToken)`.
  - iOS: `Capacitor.Plugins.GanmaGoogleAuth.signIn()` / `GanmaAppleAuth.signIn()`.
  - Client gửi `{id_token,next,device_id}` (Apple thêm `user,name`) tới `/api/auth/google-native` / `/api/auth/apple-native`. Server xác minh token, upsert user, gắn session, trả `redirect`; client điều hướng.
- Google One Tap web dùng cùng endpoint native với `next=location.pathname+search`.
- `next` chỉ được nhận khi bắt đầu `/` và không bắt đầu `//`; native trả `redirect` server-side. Cookie state Apple `SameSite=None; Secure` vì Apple POST form cross-site.

### 1.4 Logout và xoá tài khoản

- Logout: `POST /auth/logout` (same-origin, Origin hợp lệ); xoá storage auth cũ, token push, gọi native flush cookie; điều hướng nội bộ `/`.
- Xoá tài khoản:
  - Từ home/profile modal: `POST /auth/delete-account`, confirm trước; thành công xoá localStorage/sessionStorage nhưng **cố ý giữ `ganma_did`** (cả cookie), gọi native `clearCookies`, về `/`.
  - Trang riêng `/xoa-tai-khoan` cũng gọi cùng endpoint.
  - Khách gọi endpoint bị 401 `Bạn chưa đăng nhập`.

## 2. Voucher: hiển thị, thông báo và chuyển đổi

### 2.1 Nguồn dữ liệu voucher

```mermaid
sequenceDiagram
    participant U as UI/VoucherCard
    participant S as FastAPI
    U->>S: GET /<platform>/vouchers
    S-->>U: vouchers[], hours, disabled?, ...
    Note over U: render percent_left/sold_out, countdown hours
    loop mỗi 30 s
      U->>S: GET /<platform>/vouchers
    end
```

- Các landing (`yt`, `yt_lz`, `zalo`+alias, `ma30`+alias, `fashion`+alias, `fb`, `ig`) gọi endpoint voucher tương ứng. `VoucherCard` poll ngay lúc DOM ready rồi mỗi 30 s.
- `title/subtitle` là text nghiệp vụ; `percent_left` là phần trăm lượt còn lại; `sold_out` boolean ưu tiên; `confirmed_available` là xác nhận backend dùng cho **nút**, không phải card; `hours` là các khung giờ thêm lượt; `disabled` tắt cả module; `desktop_blocked` riêng FB.
- Trong app, switch thông báo đọc/ghi preference backend và đăng ký FCM/APNs token. Ngoài app bấm switch chỉ hiện modal tải app.

### 2.2 Nhóm async: `/yt`, `/yt_lz`, `/zalo` (+ alias `/ma25`, `/ma-25`)

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Posting: validate URL, POST request-conversion
    Posting --> Idle: error / maintenance / rate_limited
    Posting --> Polling: nhận job_id
    Polling --> Polling: status processing (queue_position)
    Polling --> Complete: status complete
    Polling --> Failed: status error
    Polling --> Failed: >45 s kể từ processing đầu tiên
    Complete --> [*]
    Failed --> [*]
```

- Trước gửi: bóc URL khỏi text; `/yt` còn unwrap redirect Facebook/Instagram/Threads/YouTube tối đa 3 hop; chặn link video (`smtt=0…`) và link `https://shopee.vn/...` trực tiếp; yêu cầu host dạng `vn.shp.ee`/`s.shopee.vn`/`shopee.vn` (riêng `/yt_lz` nhận Lazada; `/zalo` nhận thêm Lazada).
- `POST /<prefix>/request-conversion` kèm `source`:
  - `/yt`: `source:"YT"`; `/yt_lz`: `source:"LZ"`; `/zalo`: `source:"25"`.
  - Có thể trả ngay `status:"maintenance"` hoặc `rate_limited` + `error`; `/zalo` còn xử lý `status:"complete"` ngay không cần poll.
- Có `job_id` → poll `GET /<prefix>/check-status?job_id=…` mỗi **1 s** (setInterval, không chờ request trước).
- `processing` lần đầu ghi `processingStartTime`; quá **45.000 ms** từ mốc đó và response không phải `complete` → dừng, báo lỗi chung. `complete` luôn thắng timeout; lỗi mạng chỉ log và tiếp tục poll.
- `queue_position > 0` hiện “Hàng đợi #N…”, còn lại “Đang gắn mã…”.
- Khi complete:
  - `/yt`: đọc `youtube_link, cashback_link, output_mode, voucher_unsupported, is_logged_in, product_info, suggested_shop`.
    - `output_mode="live_link"` + không `voucher_unsupported`: CTA duy nhất “Lấy Mã” → `youtube_link`; ẩn cashback.
    - `output_mode="live_link"` + `voucher_unsupported` + `cashback_link`: fallback “Tích điểm ngay” → `cashback_link`.
    - `product_link`: nếu có `cashback_link` hiện 2 CTA “① Lấy mã” (`youtube_link`) và “② Tích điểm” (`cashback_link`); nếu không chỉ “Mở Link Lấy Mã”.
    - Lưu lịch sử; lưu ý `YT_OUTPUT_MODE="live_link"` hardcode nên “kết quả gần nhất” không lưu local, nhưng history vẫn lưu để “Gắn lại”.
  - `/yt_lz`: CTA tới `youtube_link`; card sản phẩm; không cashback/login/output_mode.
  - `/zalo` + alias: engine/profile lấy từ maintenance/response. Hợp lệ chỉ `youtube`, `universal_ig`; nếu engine/profile thay đổi giữa chừng → báo “Cấu hình đã cập nhật…” và dừng. Link kết quả vẫn đọc chung field `youtube_link`.
- Poll maintenance riêng mỗi **3 s**; `/zalo` đồng thời cập nhật engine runtime. Hiện `/yt` bật, `/yt_lz` tắt; `/zalo` bảo trì với engine `universal_ig`, profile `5416a25ce4a452411d8fcc83`.
- Live `/yt` kiểm chứng: gửi link `s.shopee.vn/an_redir` cho sản phẩm 42072771309 → `pending` → `processing` (đã có product_info) → `complete` trong ~1–2 s với `youtube_link=https://www.youtube.com/live/lNvXwWKMmC4`, `output_mode=live_link`, `points_estimated=28785`. Gửi link `shopee.vn/product/...` trực tiếp bị từ chối ở request, `status:"error"`.

### 2.3 Nhóm một-shot: `/fashion` (+ `/thoi-trang`), `/ig`, `/fb`

- Không có job_id/polling. `POST /<platform>/convert {url}`. Thành công client đọc `data.success`, `data.results[]`, `data.product_info`.
- UI chỉ dùng `results[0]`: nếu `success && link` → CTA mở link; nếu lỗi → `error` hoặc “Không gắn được mã.”.
- Lưu lịch sử nếu tìm phần tử đầu có `success && link`; history lưu link AffiPad.
- Khoá nút:
  - `fashion`: `hardOff = !!disabled`; `soldOutAll = vouchers.length>0 && every(sold_out)`; rỗng không bị coi hết.
  - `ig`: `hardOff || !some(confirmed_available===true)`.
  - `fb`: thêm `desktop_blocked`; nhưng hàm bắt đầu conversion quên kiểm `soldOutAll` (bug UI/logic).
- Hiện tại fashion/ig `disabled:true`; fb bật nhưng voucher duy nhất hết lượt. Probe convert fashion/ig trả `{success:false,error:"⚠️ Hệ thống đang bảo trì, vui lòng quay lại sau."}`; `/fb/convert` với link thử trả 500.

### 2.4 `/ma30` (+ `/ma-30`) — claim link

- `VoucherCard.init("/ma30/vouchers", onVoucherData)`; UI claim khoá ban đầu vì `soldOutAll=true`.
- Callback đọc `disabled`, `hours`, `has_link`, và chỉ bật claim nếu có ít nhất voucher `confirmed_available===true`.
- Bấm claim: `POST /ma30/api/get-link {}` → yêu cầu `res.ok && data.success && data.link` rồi `window.location.href = data.link`. Live trả `{success:true,link:"https://ganma.vn/deal/bTmOxeonaG",engine:"ig_reel"}`.
- Link nội bộ `/deal/...` redirect UA-aware sang Shopee; mobile nhận link IG Reels tracking. Timer reset trạng thái claim 5 s; `pageshow`/visibilitychange reset.

### 2.5 Phân loại link nền tảng

| Trang | Đầu vào nhận | Chặn | Đầu ra CTA |
|---|---|---|---|
| `/yt` | Shopee links + unwrap FB/IG/Threads/YouTube redirect | link video/direct shopee | `youtube_link` (live), có thể `cashback_link` |
| `/yt_lz` | Lazada `lazada.vn`, `lzd.co` | — | `youtube_link` |
| `/zalo`, `/ma25`, `/ma-25` | Shopee + Lazada (validate lỏng `includes("lazada")`) | link video/direct shopee | `youtube_link` |
| `/fashion`, `/thoi-trang`, `/ig`, `/fb` | Shopee | `?smtt=0`, direct shopee | `results[0].link` |

## 3. Tích điểm Affiliate (`/tich-diem`)

```mermaid
sequenceDiagram
    participant U as /tich-diem
    participant S as FastAPI
    participant R as deal short-link
    U->>U: detectPlatform(url) + trích URL
    U->>S: POST /api/generate-affiliate-link {url, platform}
    S-->>U: {affiliate_url, platform, tracking_user_id, product_*}
    Note over U: safe link: Shopee phải đúng https://ganma.vn/deal/<10 ký tự>
    alt khách
      U->>U: lưu draft session 30 phút; mua/copy → mở auth
      U->>S: POST /auth/login hoặc OAuth
      U->>S: gọi lại generate-affiliate-link bằng link gốc
    else đã đăng nhập (buyer)
      U->>R: mở affiliate_url
      R-->>U: 302 Shopee tracking
      Note over S: hoàn điểm sau khi đơn được duyệt (24–48h cập nhật; 7–15 ngày duyệt)
    end
```

- Hỗ trợ 4 sàn: Shopee, ShopeeFood, TikTok Shop, Lazada. `detectPlatform` ưu tiên ShopeeFood → TikTok → Lazada → Shopee; TikTok chấp nhận chuỗi chỉ gồm 18–20 số (đổi thành `https://www.tiktok.com/view/product/<id>`).
- UI mặc định tab Shopee. Các cờ bảo trì `shopee_disabled`, `shopeefood_disabled`, `tiktok_disabled`, `lazada_disabled` trong `CB_FLAGS`; `buyer_rate=40`, `buyer_rates` cả 4 sàn = 40 (không thấy script đọc để tính điểm; điểm hiển thị lấy từ backend).
- Không polling. Auto tìm khi gõ (debounce 300 ms), khi dán (50 ms), watcher 400 ms và Android watcher 300 ms khi focus.
- Khách được xem preview (nếu backend trả `tracking_user_id:null` → owner `guest`), nhưng bấm mua/copy gọi `requireLogin()` → lưu draft `sessionStorage["ganma_points_login_draft"]` (URL, platform, savedAt; TTL 30 phút) → mở auth. Sau khi đăng nhập modal reload trang, draft được khôi phục và **tạo lại link** vì preview khách không dùng để ghi nhận điểm.
- Cache gần nhất `localStorage["ganma_points_last_result_v1"]` TTL 24 h; lưu owner `u<tracking_user_id>` hoặc `guest`; chỉ dùng lại khi cùng buyer, đúng platform, link còn hợp lệ; Shopee còn yêu cầu `linkFormat:"ig_opaanlp_v2"`.
- Link Shopee hợp lệ với client phải là `https://ganma.vn/deal/<đúng 10 ký tự chữ+số>`, không query/hash/port/user. Link sàn khác chỉ cần http/https.
- Điểm/đơn: nội dung tĩnh nói đơn cập nhật sau 24–48 h, chờ duyệt 7–15 ngày; đủ 10.000 điểm mới được giới thiệu/đổi quà. Backend là nơi tính `points_estimated` và trạng thái điểm.

## 4. Tra cứu lịch sử giá (`/lich-su-gia`)

1. Người dùng dán text; `extractValidShopeeUrl` tìm URL/host `shp.ee|s.shopee.vn|shopee.vn`, bỏ ký tự vô hình, thêm https, bỏ `)`/`]` cuối.
2. Auto submit sau 300 ms (gõ) hoặc 50 ms (dán); request cũ bị abort qua `AbortController`; mỗi request timeout 45 s.
3. `GET /api/price-history?url=<encoded>&days=<30|90|180>` → `{name,points,days,item_id,image,product_url}`.
4. Client tự tính:
   - giá hiện tại = `points.at(-1).price`;
   - đỉnh = `Math.max`;
   - đáy = `Math.min`;
   - số ngày trên tiêu đề chart = `points.length` (số mốc dữ liệu, không phải span ngày).
5. Vẽ SVG chart; lưu lịch sử 5 dòng (`ganma_price_lookup_history_v1`) và cache toàn response 24 h (`ganma_price_last_result_v1`). Cache chỉ hợp lệ nếu days ∈ {30,90,180}, points ≤730, mỗi điểm date parse được, price hữu hạn >0.
6. Tái tạo link mua: `POST /api/price-history/convert {url}` → `{success:true,link}`; link chỉ gắn DOM, không lưu cache. Probe direct product URL trả link `https://ganma.vn/deal/s2WYFeDopI`; redirect desktop dùng `sub_id=guest<epoch>-price`.
7. Kết quả từ cache khi mở lại trang (input rỗng) vẫn gọi lại convert để tạo link mới; không gọi lại API lịch sử.

## 5. Săn Deal

### 5.1 Feed, phân trang, tìm kiếm, poll

- Trang tải sẵn 4 feed SSR (mỗi tab 15 bài; 60 instance nhưng 45 ID duy nhất); `all/tap-hoa/voucher/cong-nghe`.
- Tab lưu `sessionStorage.ganma_deal_active_tab` + query `?tab=` (hỗ trợ đọc `?category=` cũ).
- Cuộn gần cuối → `GET /api/deals?limit=15&category=<tab>&before_id=<lowestId>`; nối thêm, cập nhật `lowestId`.
- Poll `GET /api/deals/check-new?category=<tab>&after_id=<highestId>` mỗi **10 s** khi tab hiển thị; `count>0` hiện pill. Bấm pill → `GET /api/deals?limit=25&category=…&t=…`, **thay toàn bộ list** bằng tối đa 25 bài mới (mất các trang đã cuộn).
- Tìm kiếm: chuẩn hoá tiếng Việt (NFD, bỏ dấu, `đ→d`, lowercase, gộp space). Lọc local tức thời trên caption của 5 list; đồng thời debounce 300 ms gọi `GET /api/deals?limit=30&category=…&q=…&before_id=0|<nextId>`. Kết quả server nối sau, có nút “Xem thêm kết quả”; chống race bằng version.

### 5.2 Tương tác

| Hành động | API | Điểm đáng chú ý |
|---|---|---|
| Thích | `POST /api/deals/like {deal_id}` | Cập nhật lạc quan mọi instance của bài; server trả `liked,likes_count`; không rollback khi lỗi/double-click |
| Lưu | `POST /api/deals/bookmark {deal_id,caption,image}` | Snapshot caption/image từ DOM; server trả `saved_count`; “Deal đã lưu” lấy `GET /api/deals/bookmarks`, render không kèm like/comment count |
| Bình luận | `GET/POST /api/deals/{id}/comments` | GET cache-bust `t`; POST `{content}` đã trim, maxlength 500; thành công tải lại toàn bộ; không phân trang |
| Chia sẻ | Web Share API → fallback copy | Ưu tiên URL đầu tiên trong caption; không API |
| Copy mã | Regex nhận diện mã voucher trong caption | `navigator.clipboard` → fallback `execCommand` |
| Xem ảnh | Lightbox dùng lại `img.src` | Không ảnh lớn riêng |

### 5.3 Đăng/sửa/xoá/ghim (moderator/owner)

- `DEAL_ACTOR` server nhúng: `{canPost,isOwner,isModerator,userId,...}` (snapshot khách toàn quyền false; chưa thấy object đầy đủ khi login).
- Quyền suy ra từ JS:
  - Sửa: bài `is_manual`/`source_type==="manual"` và (owner hoặc (moderator + author_user_id===userId)).
  - Xoá: owner hoặc được sửa.
  - Ghim: chỉ owner (“Chủ hệ thống”).
- Composer nhận caption, nhóm đích `tap-hoa|voucher|cong-nghe`, ảnh paste/chọn ≤6 MB → `FileReader.readAsDataURL`; payload `{caption,target_group,image_data,remove_image,is_pinned}`.
- `POST /api/deals/create` hoặc `/api/deals/{id}/edit`; server có thể chuyển link trong caption thành affiliate (`converted_links`), client reload sau 550 ms để nhận HTML mới.
- Xoá `POST /api/deals/{id}/delete`; ghim `POST /api/deals/{id}/pin`; ghim reload sau 450 ms.

### 5.4 Phân loại bài và nguồn

- API live có `source_type:"zalo"`/`"telegram"`, `source_group` là ID/tên nhóm, `message_id`, `post_type:"TEXT_SINGLE_IMAGE"`, `target_group`. Bài tự động không có `is_manual` true.
- Badge client:
  - manual → “Deal Tạp Hoá” / “Săn Voucher” / “Deal Công Nghệ” theo target_group.
  - tự động: voucher nếu target_group voucher hoặc tab voucher hoặc caption chứa `voucher|mã giảm giá|magiamgia`; tech nếu source_group chứa `tai nghe|true wireless` hoặc target_group công nghệ hoặc source telegram hoặc tab công nghệ.
- Link trong caption là `https://deal.ganma.vn/<slug>`; service này redirect sang affiliate Shopee theo UA.

## 6. Hạng thành viên, Đua Top và giới thiệu

### 6.1 Hạng thành viên (5 bậc)

| Tier | Slug | Tên | Ngưỡng điểm 90 ngày | Accent |
|---:|---|---|---:|---|
| 1 | `tan-binh` | Tân binh | 0đ | `#64748B` |
| 2 | `tho-san` | Thợ săn | 30.000đ | `#10B981` |
| 3 | `cao-thu` | Cao thủ | 150.000đ | `#2563EB` |
| 4 | `chien-than` | Chiến thần | 500.000đ | `#9333EA` |
| 5 | `huyen-thoai` | Huyền thoại | 1.500.000đ | `#D97706` |

- `TIERS` được server nhúng inline; `CURRENT_TIER` khách = 1. `user-ranks.js` render avatar frame/badge/medallion tương ứng, không gọi API.
- Thể lệ: xét điểm đã duyệt 90 ngày; loại trừ thưởng Đua Top/cài app/hoa hồng/sự kiện; rớt hạng khi hoàn/quá hạn (theo nội dung trang; client không tự tính).
- Ví điểm trên home/profile che bằng `********`; đổi trạng thái ẩn/hiện lưu sessionStorage; không phải bảo mật dữ liệu.

### 6.2 Đua Top tháng

- `GET /dua-top/api/data` (optional `?month=YYYY-MM`) trả bảng tháng, hoặc HTML `/dua-top` nhúng `INITIAL_DATA`.
- Phase: `upcoming → racing → reconciling → finalized → paid` (client có icon riêng; snapshot `racing`).
- Thưởng tháng 12/2026: `[500000,300000,200000,100000,100000,50000,50000,50000,50000,50000]`, pool 1.450.000 điểm. Top 1 500k; 2 300k; 3 200k; 4–5 100k; 6–10 50k.
- Trong tháng đua, điểm BXH tạm tính = đã duyệt + chờ duyệt của đơn trong tháng; kết quả cuối chỉ tính đã duyệt. Đối soát 25 ngày tháng kế tiếp; công bố 25, cộng ví 28 (hoặc ngày cuối) tháng kế tiếp. Đồng điểm ưu tiên điểm đã duyệt → số đơn → đạt mốc sớm hơn.
- Dữ liệu người đã login có `my_standing`; client hỗ trợ `disqualified`, `ranked`, `rank`, `total_points`, `order_count`, `gap_to_next`, `gap_to_top10`, `prize_points`. Chưa có mẫu thật (guest null).
- Không có polling BXH; countdown mỗi giây; chỉ phase `upcoming` tự gọi lại data khi hết giờ (retry tối đa 5 lần cách 3 s). `racing` hết giờ không tự reload.

### 6.3 Giới thiệu bạn mới (referral)

- Điều kiện hiển thị trên `/gioi-thieu`: người mời đã tích luỹ đủ **10.000đ điểm thưởng**; bạn mới vẫn nhận đủ 100% điểm; người mời nhận thêm **30%** trên mỗi đơn được duyệt của bạn mới trong **3 tháng**; link hiệu lực **24 h**; loại trừ nhiều tài khoản cùng thiết bị/tự giới thiệu.
- Thu thập ref nằm ở home, không phải trang `/gioi-thieu`:
  ```js
  const params = new URLSearchParams(location.search);
  if (params.get('ref')) document.cookie = "ganma_ref=" + params.get('ref') + "; path=/; max-age=86400";
  ```
  Không validate/encode, ghi đè mỗi lần vào home có ref. Cookie `ganma_ref` gửi cùng request đăng ký/OAuth; client không gửi `ref` trong JSON. Backend là nơi xác thực mã, gắn người mời, tính thưởng, chống gian lận dùng `ganma_did`.
- Khách thấy số liệu 0; sau login server render `#refLinkInput`, số bạn/hoa hồng; client chỉ copy/share, không fetch API.

## 7. Thông báo, push, thưởng cài app

### 7.1 Inbox thông báo

- Home (khi login) gọi `GET /api/notifications` → badge unread (`9+` nếu >9); `/thong-bao` nhận `rawNotifications` server nhúng, không tự GET.
- Kiểu thông báo: `approved` (check xanh), `pending` (đồng hồ), `rejected` (X đỏ), `reward|success` (hộp quà), còn lại `info` (chuông).
- Click chưa đọc: cập nhật UI ngay + `POST /api/notifications/read-one {id}` keepalive.
- “Đọc tất cả”: `POST /api/notifications/read`, cần `{success:true}` mới đổi UI.
- Thời gian backend trả dạng UTC `YYYY-MM-DD HH:mm:ss`; client ghép `T` + `Z`.
- Điều hướng: ưu tiên `n.url` khác rỗng/`#`/`/thong-bao`; nếu không, suy theo từ khoá title/message: rút tiền/đổi quà → `/doi-qua`; thưởng/cài app/giới thiệu/biến động điểm/cộng điểm → `/ca-nhan`; đơn/Shopee/Lazada/type approved-pending-rejected → `/thong-ke`; còn lại mở modal chi tiết.

### 7.2 Push thiết bị và preference voucher

- Android token lấy từ `AndroidStatusBar.getFcmToken()`, iOS từ `GanmaPush`. Gửi `POST /api/notifications/register-device {fcm_token,device_id,platform}` khi shared runtime khởi động (trễ 1,2 s) hoặc khi bật switch voucher.
- `voucher-preference` lưu theo `{profile?}` + platform: hiện các giá trị `youtube,instagram,facebook,fashion,zalo_video,ma30`. Chỉ hoạt động trong app; API POST UA thường bị 403.
- iOS bấm thông báo dùng `consumePendingNotification()` → URL nội bộ an toàn (`/`, không `//`, không `\`) → `location.assign`.

### 7.3 Thưởng tester cài app

- Trong app, một lần mỗi session gửi `POST /api/claim-app-reward {device_id}`. Hiện chương trình đã kết thúc toàn cục (`reason:"program_ended"`, thông báo 30 tester). Khi còn hiệu lực: `awarded:true` kèm `order_num`, `points` (mặc định hiển thị 10.000); `not_logged_in`/`invalid_session` thì xoá cờ session để thử lại sau.
- Hàm không có call site trong bundle hiện tại → endpoint chưa được gọi thực tế từ JS đã chụp.

## 8. Đồng hồ săn sale (`/dong-ho`)

- 3 precision: 0 = giây; 1 = .1 s; 2 = .01 s (mặc định).
- Nguồn giờ:
  - `GET /api/time?t=…` 3 lần liên tiếp, đo `performance.now`; `rtt = t1 - t0`; `offset = server_time*1000 - (clientTimeBefore + rtt/2)`; chọn mẫu có RTT nhỏ nhất; đồng bộ lại mỗi **120.000 ms**.
  - Hoặc giờ thiết bị (không bù trễ).
- Vòng `requestAnimationFrame` cập nhật; thanh 3 giây cuối đổi màu vàng/cam/đỏ ở giây 57/58/59, xanh ở giây 0 với `ms<650`.
- Mini widget nổi/Android floating clock; Document Picture-in-Picture nếu hỗ trợ, fallback Video PiP; kéo thả, nút đóng; nhớ vị trí widget bằng storage (client).
- Trên web thường một số tính năng PiP/floating có thể yêu cầu app → modal tải app.

## 9. Admin và redirect

### 9.1 Admin login

- GET `/ganmaadmin` → 307 `/ganmaadmin/login`; trang login có form username/password, OTP panel ẩn, `#errMsg`.
- Bước 1 `POST /ganmaadmin/api/login {username,password}`:
  - sai → 401 `Sai tài khoản hoặc mật khẩu!`; 429 → đếm ngược `Retry-After`.
  - đúng → nếu `otp_required:true`: hiện OTP, khoá username/password, nút resend (60 s). Nếu đăng nhập xong luôn: redirect `/ganmaadmin`.
- Bước 2 `POST /ganmaadmin/api/login/verify {code}` với code 6 số; lỗi 429/401 hiện `error`; thành công redirect `/ganmaadmin`.
- `reason=session_expired` hiện thông báo phiên admin hết hạn; `pagehide/pageshow` ẩn dữ liệu khi BFCache.
- Mọi endpoint admin đều có kiểm tra Origin/Referer và trả JSON.

### 9.2 Short link redirect

- Khi tạo deal hoặc convert, backend ghi short slug 10 ký tự; service trả 302 không body.
- `deal.ganma.vn`: Express; UA mobile (Android/iPhone) nhận link `s.shopee.vn/<short>` kèm `channel_type=ig&content_source=ig&content_type=REELS&fb_content_id=...&encrypted_payload=...&fbclid=...`; desktop/Zalo/bot nhận `s.shopee.vn/an_redir?affiliate_id=...&sub_id=...&origin_link=...&nohelpkit=1`.
- `ganma.vn/deal/<slug>` cũng UA-aware (probe `s2WYFeDopI`), nhưng dùng request trực tiếp tới FastAPI/nginx, không có header Express.
- `fb_content_id`, `encrypted_payload`, `fbclid` thay đổi mỗi lần redirect; affiliate_id cố định `17373350682` tại thời điểm chụp.

## 10. Kho dữ liệu suy ra cho clone

Đây là model logic tối thiểu để hiện thực các luồng trên (chi tiết field ở [04-du-lieu-va-schema.md](04-du-lieu-va-schema.md)):

- `users` (id, email, password_hash, name, avatar, phone, provider IDs, points, points_pending, rank-derived, locked, created_at, referred_by, device_id…).
- `point_ledger` / `orders` (đơn sàn, giá trị, điểm ước tính/chờ/duyệt, trạng thái, mốc thời gian, user_id, affiliate tracking id).
- `referrals` (referrer_id, referee_id, expires_at, commission_rate, earned_points, status).
- `voucher_configs` + `voucher_snapshots` (platform, title, percent_left, sold_out, confirmed_available, hours, disabled, updated_at…).
- `conversion_jobs` (id UUID, module/platform, user/session, url, source, status, queue_position, result JSON, error, created/updated).
- `short_links` (slug, target/affiliate link, module, sub_id, UA variants/expiry…).
- `deals`, `deal_comments`, `deal_likes`, `deal_bookmarks` (hoặc cột JSON), `deal_images`.
- `leaderboard_months`, `leaderboard_entries` / query tổng hợp từ orders; `member_ranks`.
- `notifications`, `device_tokens`, `voucher_preferences`, `reward_claims`.
- `price_history` (item_id, date, price, name, image, product_url).
- `admin_users`, `admin_sessions/otp`.
