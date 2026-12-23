# 04 — Mô hình dữ liệu và schema payload

Quy ước: **[QS]** = field/kiểu quan sát trực tiếp trong JSON/HTML hoặc probe; **[SL]** = suy ra từ cách client đọc/ghi. Không có schema SQL thật; tên bảng chỉ là gợi ý clone.

## 1. Người dùng và ví điểm

### 1.1 `User` (từ `/api/me`)

```json
{
  "logged_in": true,
  "user": {
    "name": "Nguyễn Văn A",
    "email": "a@example.com",
    "avatar_url": "https://…",
    "phone_number": "09…",
    "points": 123456,
    "points_pending": 28000,
    "rank": { "tier": 3, "name": "Cao thủ", "accent": "#2563EB" }
  }
}
```

| Field | Kiểu | Trạng thái | Ghi chú |
|---|---|---|---|
| `logged_in` | bool | QS | Khách `false`; login `true` |
| `locked` (top-level) | bool | SL từ nhánh xử lý | Có thể xuất hiện thay user khi tài khoản bị khoá; home gọi logout + toast |
| `user.name` | string | SL | Render text, escape |
| `user.email` | string | SL | Có thể rỗng với Apple ẩn email (không xác minh) |
| `user.avatar_url` | string URL | SL | Fallback `/static/logo.jpg`; chấp nhận http/https |
| `user.phone_number` | string? | SL | Có thể rỗng; cập nhật qua `/api/update-phone` |
| `user.points` | number | SL | Home định dạng `Number(...).toLocaleString('en-US') + 'đ'`; hồ sơ cũ ghi “điểm” |
| `user.points_pending` | number | SL | Điểm chờ duyệt |
| `user.rank` | object | SL | `{tier:1..5,name,accent}`; fallback `{tier:1,name:"Tân binh",accent:"#64748B"}` |

### 1.2 Hạng thành viên

```ts
type Tier = {
  tier: 1 | 2 | 3 | 4 | 5;
  slug: "tan-binh" | "tho-san" | "cao-thu" | "chien-than" | "huyen-thoai";
  name: string;
  shimmer: boolean;
  accent: string;      // hex
  min_points: number;  // điểm đã duyệt 90 ngày
  min_text: string;    // "30.000đ"…
};
```

Giá trị đầy đủ: xem [03-nghiep-vu.md §6.1](03-nghiep-vu.md#61-hạng-thành-viên-5-bậc). `CURRENT_TIER` do template server cung cấp; `user-ranks.js` chỉ vẽ.

## 2. Voucher

### 2.1 `Voucher`

```ts
type Voucher = {
  platform: string;             // "youtube" | "facebook" | …
  title: string;                // "Giảm 22% - Tối đa 3tr"
  subtitle: string;             // "Đơn tối thiểu 500K"
  label: string;
  brand: string;                // "SHOPEE"
  logo: string;                 // thường rỗng → vẽ ticket Shopee
  percent_left: number;         // 0..100
  expiry: string;               // ISO hoặc rỗng
  removed: boolean;
  updated_at: string;           // ISO có offset +07:00 (quan sát)
  sold_out: boolean;
  confirmed_available: boolean;
  ticket_label?: string;        // vd "Ngành thời trang"
  // Client còn đọc nếu backend có:
  discount_pct?: number;
  code?: string;
};

type VoucherFeed = {
  vouchers: Voucher[];
  hours: string;                // "0H - 9H - 12H - 18H"
  disabled?: boolean;
  desktop_blocked?: boolean;    // fb
  has_link?: boolean;           // ma30
  engine?: string;              // ma30 live: "ig_reel"
};
```

Ghi chú:

- `percent_left`/`sold_out` phục vụ **card**; `confirmed_available` phục vụ **nút claim**. `disabled`/`desktop_blocked`/`has_link` phục vụ callback từng trang; shared card bỏ qua các field này.
- `/yt/vouchers?pick=22&cap=100k|3tr` trả đúng một voucher tương ứng.
- `hours` parse ra các giờ 0–23; client tự tính mốc kế tiếp theo giờ máy.

### 2.2 `HubVoucher` (`/ma-giam-gia/api/vouchers`)

```ts
type HubVoucher = {
  href: string;       // "/yt?pick=22&cap=100k"
  category: string;   // "shopee"
  theme: string;      // "yt" | "ma30" | "fb"…
  stub_top: string;   // "GIẢM"
  stub_num: string;   // "22"
  stub_unit: string;  // "%"
  stub_tag: string;   // "VOUCHER" | "Ngành thời trang"
  title: string;
  subtitle: string;
  note: string;
};
```

Response: `{success:true, vouchers: HubVoucher[]}`.

## 3. Conversion và sản phẩm

### 3.1 `ProductInfo`

```ts
type ProductInfo = {
  product_name?: string;
  product_image?: string;   // https://cf.shopee.vn/...
  product_price?: number;   // VND, live 423312
  points_estimated?: number;// live 28785
  item_id?: number;         // live 42072771309
};
```

Ngữ nghĩa `suggested_shop` chưa rõ; boolean live `false`. `shopee_url` chỉ thấy trong response `/yt/check-status`, là link affiliate đã resolve.

### 3.2 Job bất đồng bộ

Request:

```json
{"url": "https://s.shopee.vn/...", "source": "YT"}
```

`source`: `YT` (/yt), `LZ` (/yt_lz), `25` (/zalo). Có thể bỏ trống? Probe `{}` chỉ báo thiếu `url`, nên `source` không bắt buộc ở mức schema.

Response khởi tạo:

```ts
type ConversionStart =
  | { status: "pending" | "processing"; job_id: string; error?: null }
  | { status: "maintenance" | "rate_limited" | "error"; job_id: null; error: string; engine?: string; link_profile?: string }
  | { status: "complete"; job_id?: null; youtube_link: string; product_info?: ProductInfo; … }; // zalo có thể complete ngay
```

Response poll chung:

```ts
type ConversionStatus = {
  status: "pending" | "processing" | "complete" | "error" | "maintenance" | "rate_limited";
  job_id?: string;
  queue_position?: number;
  error?: string | null;
  youtube_link?: string | null;
  cashback_link?: string | null;       // /yt
  output_mode?: "live_link" | "product_link"; // /yt
  voucher_unsupported?: boolean;       // /yt
  is_logged_in?: boolean;              // /yt
  product_info?: ProductInfo | null;
  suggested_shop?: boolean;
  shopee_url?: string;                 // live /yt, client không đọc
  engine?: string;                     // /zalo, /yt_lz?
  link_profile?: string;               // /zalo
};
```

Live `/yt/check-status` có đầy đủ `shopee_url`; client `/yt` bỏ qua. `/zalo` check-status đọc thêm `engine,link_profile`. `/yt_lz` chỉ đọc `youtube_link,product_info,suggested_shop`.

### 3.3 Convert một-shot

```ts
type ConvertResult = {
  success: boolean;
  error?: string;
  results?: Array<{ success: boolean; link?: string; error?: string }>;
  product_info?: ProductInfo;
};
```

Client chỉ render/lưu `results[0]`. Bảo trì trả `{success:false,error:"⚠️ Hệ thống đang bảo trì, vui lòng quay lại sau."}`.

### 3.4 `AffiliateLinkResponse` (`/api/generate-affiliate-link`) — **[SL từ client]**

```ts
type AffiliateLinkResponse = {
  error?: string;
  affiliate_url: string;
  platform: "shopee" | "shopeefood" | "tiktok" | "lazada";
  tracking_user_id: number | null; // có property; null = khách
  product_name?: string;
  product_image?: string;
  product_price?: number;
  points_estimated?: number;
};
```

Chưa capture được success live. Với Shopee, `affiliate_url` phải khớp `https://ganma.vn/deal/[A-Za-z0-9]{10}` (client validate strict).

## 4. Lịch sử giá

```ts
type PriceHistoryResponse = {
  name: string;
  points: Array<{ date: string; price: number }>; // date YYYY-MM-DD; price VND
  days: 30 | 90 | 180;
  item_id: string;
  image: string;
  product_url: string;
};
```

- `points` là các mốc ghi nhận giá (live 30 ngày chỉ có 4 điểm).
- Cache client cho phép tối đa 730 điểm; mỗi `price > 0`; `days` thuộc 30/90/180.
- Convert: `POST {url}` → `{success:true,link:"https://ganma.vn/deal/<slug>"}` hoặc `{success:false,error}`.

## 5. Săn Deal

### 5.1 `Deal`

```ts
type Deal = {
  id: number;
  message_id?: string;         // live
  caption: string;
  image: string;               // "/api/deals/<id>/image" hoặc URL
  image_width?: number;        // live
  image_height?: number;
  post_type?: string;          // live "TEXT_SINGLE_IMAGE"
  source_group?: string;       // live "zalo_..." hoặc tên nhóm Telegram
  source_type?: "zalo" | "telegram" | "manual" | string;
  target_group: "tap-hoa" | "voucher" | "cong-nghe" | string; // fallback "tap-hoa"
  created_at: number;          // Unix giây
  is_manual: boolean;
  is_pinned?: boolean;
  pinned_at?: number;
  author_user_id?: number;
  author_name?: string;
  author_email?: string;
};
```

### 5.2 Feed response

```ts
type DealsFeed = {
  ok: boolean;
  count?: number;
  posts: Deal[];
  likes_map?: Record<string, number>;     // { "<dealId>": count }
  comments_map?: Record<string, number>;
  liked_ids?: number[];
  bookmarked_ids?: number[];
  // lỗi:
  error?: string;
};
```

Probe live `/api/deals?limit=1&category=all`: `count:1`, các map rỗng, ids rỗng. `/api/deals/bookmarks`: `{ok:true,count,posts}` posts là snapshot đã đánh dấu nên client render không cần map.

### 5.3 `DealComment`

```ts
type DealComment = {
  created_at: number;          // Unix giây
  user_name: string;
  user_avatar?: string;
  content: string;
  member_rank?: { tier: number; name?: string };
  is_admin?: boolean;
};
```

Client không đọc `id` comment; response chỉ `{ok:true,comments:[…]}`. POST body `{content:string}` trim, tối đa 500 ký tự.

### 5.4 Mutation responses

| API | Response |
|---|---|
| like | `{ok:true,liked:boolean,likes_count:number}` |
| bookmark | `{ok:true,bookmarked:boolean,saved_count:number}` |
| create/edit | `{ok:true,converted_links?:number,error?:string}` |
| delete | `{ok:true,message?:string,error?:string}` |
| pin | `{ok:true,is_pinned:boolean,error?:string}` |
| create/edit request | `{caption,target_group,image_data?,remove_image?,is_pinned?}` |

Ảnh nhúng `image_data` là data URL ảnh do `FileReader.readAsDataURL`; giới hạn client 6 MB.

## 6. Đua Top

```ts
type MonthOption = {
  month_key: string;   // "2026-12"
  month_label: string; // "12/2026"
  status: string;      // "open"
  phase: "upcoming"|"racing"|"reconciling"|"finalized"|"paid"|string;
  phase_label: string;
  is_current: boolean;
  is_upcoming: boolean;
};

type MonthInfo = {
  month_key: string;
  month_label: string;
  status: string;
  phase: string;
  phase_label: string;
  race_start_date: string;  // dd/mm/yyyy
  race_end_date: string;
  publish_date: string;
  payout_date: string;
  countdown_target: string; // ISO +07:00
  countdown_label: string;
};

type LeaderboardEntry = {
  rank: number;
  name: string;
  avatar_url: string;
  total_points: number;
  order_count: number;
  prize_points: number;
  status: "provisional" | "paid" | string;
  paid_at: string;
  is_me: boolean;
  member_rank: { tier: number; name: string };
};

type MyStanding = { // suy từ render, chưa có mẫu
  disqualified: boolean;
  ranked: boolean;
  rank: number;
  total_points: number;
  order_count: number;
  gap_to_next: number;
  gap_to_top10: number;
  prize_points: number;
};

type Leaderboard = {
  success: boolean;
  logged_in: boolean;
  months: MonthOption[];
  month: MonthInfo;
  prizes: number[];               // 10 phần tử
  total_prize_pool: number;
  is_final: boolean;
  finalized_at: string;
  paid_at: string;
  last_updated_at: string;        // "22:00 21/12/2026"
  entries: LeaderboardEntry[];
  my_standing: MyStanding | null;
};
```

## 7. Thông báo, thiết bị, reward

```ts
type Notification = {
  id: number;
  type: "approved" | "pending" | "rejected" | "reward" | "success" | "info" | string;
  title: string;
  message: string;
  url?: string;
  is_read: boolean | 0 | 1;
  created_at: string; // UTC "YYYY-MM-DD HH:mm:ss" (SL)
};

type NotificationsResponse = {
  logged_in: boolean;
  notifications: Notification[];
  unread: number;
};

type DeviceRegistration = { fcm_token: string; device_id?: string; platform?: "android"|"ios" };
type VoucherPreferenceBody = { platform: "youtube"|"instagram"|"facebook"|"fashion"|"zalo_video"|"ma30"; enabled: boolean };
type RewardResponse =
  | { success: true; awarded: true; order_num: string; points: number }
  | { success: boolean; awarded: false; reason: "program_ended"|"not_logged_in"|"invalid_session"|string; message?: string };
```

## 8. Storage key và shape

| Key | Shape |
|---|---|
| `ganma_points_login_draft` | `{url:string, platform:string, savedAt:number}` |
| `ganma_points_last_result_v1` | `{originalUrl:string, owner:"guest"|"u<id>"|"unknown", savedAt:number, linkFormat:"ig_opaanlp_v2", result:{platform, product_name, product_image, product_price, points_estimated, affiliate_url}}` |
| `ganma_price_lookup_history_v1` | `Array<{itemId:string,url:string,name:string,image:string,price:number,time:ISOString}>` tối đa 5 |
| `ganma_price_last_result_v1` | `{at:number,url:string,days:number,data:PriceHistoryResponse}` |
| `shopeeYT_history` / `shopeeYT_lastResult` | Lịch sử/kết quả YT: URL gốc, link, product_info, cashback_link, output_mode… |
| `shopeeFB_history`, `shopeeIG_history`, `shopeeFashion_history` | Lịch sử từng landing, tối đa N mục; phần tử có `shopee_link`, `link`, `product_info`, `points_estimated`, thời gian |
| `lazadaYT_history` / `lazadaYT_lastResult` | Lịch sử/kết quả của `/yt_lz` |
| `shopee25_history` / `shopee25_lastResult` | Lịch sử/kết quả của `/zalo` và alias; kèm `engine`, `link_profile` để lọc đúng cấu hình runtime |
| `ganma_deal_active_tab` (session) | `"all"|"tap-hoa"|"voucher"|"cong-nghe"` |
| `ganma_hide_balance` (session) | `"0"` hiện, khác `"0"` ẩn |
| `reward_claim_checked` (session) | `"1"` sau lần đầu thử claim |

## 9. Mô hình quan hệ gợi ý cho clone

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ POINT_LEDGER : owns
    USERS ||--o{ REFERRALS : refers
    USERS ||--o{ DEVICE_TOKENS : registers
    USERS ||--o{ VOUCHER_PREFERENCES : sets
    USERS ||--o{ DEAL_COMMENTS : writes
    USERS ||--o{ DEAL_LIKES : gives
    USERS ||--o{ DEAL_BOOKMARKS : saves
    USERS ||--o{ DEALS : authors_manual
    USERS ||--o{ CONVERSION_JOBS : starts
    DEALS ||--o{ DEAL_COMMENTS : has
    DEALS ||--o{ DEAL_LIKES : has
    DEALS ||--o{ DEAL_BOOKMARKS : has
    LEADERBOARD_MONTHS ||--o{ LEADERBOARD_ENTRIES : snapshots
    USERS ||--o{ NOTIFICATIONS : receives
    VOUCHERS ||--o{ VOUCHER_PREFERENCES : platform
    PRODUCTS ||--o{ PRICE_POINTS : observed_prices
    SHORT_LINKS }o--|| CONVERSION_JOBS : generated_for
```

QR/URL/hash/secret/DB engine không có bằng chứng; sơ đồ chỉ là gợi ý triển khai.
