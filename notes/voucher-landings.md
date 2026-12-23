# Phân tích các landing mã voucher của Ganma

## 0. Phạm vi và quy ước

- Đối tượng: `/yt`, `/yt_lz`, `/zalo`, `/fashion`, `/ig`, `/fb`. Nguồn chính là HTML raw trong `evidence/pages/` và script inline đã format trong `evidence/pretty/*__script4.js`; đối chiếu thêm `evidence/pretty/shared_voucher_card.js` và các capture trong `evidence/api/`, `evidence/crawl-pages.json`.
- **QS** = quan sát trực tiếp trong mã/capture. **GD** = suy luận từ mã hoặc từ tên field, không phải hành vi backend đã được xác nhận.
- Không có mã nguồn backend trong workspace. Vì vậy mọi field response dưới đây là **field mà client thực sự đọc**; không khẳng định đó là toàn bộ schema server trả. Các probe chỉ gửi body rỗng/`job_id` giả nên không có một job chuyển đổi thành công nào được capture: `evidence/api/probe-results-mutations.json:575-673`, `evidence/api/probe-results-mutations.json:676-894`.
- Các file HTML không nhúng một khối JSON khởi tạo kiểu `__NEXT_DATA__`/`application/ld+json`; dữ liệu ban đầu là cấu hình JavaScript/HTML tĩnh và trạng thái `localStorage`. Voucher được tải sau khi DOM sẵn sàng qua `VoucherCard`.
- Giá trị phần trăm trong capture chỉ là ảnh chụp tại thời điểm crawl, không phải hằng số: `yt_vouchers.json` ghi 52/4 (`evidence/api/yt_vouchers.json:1`) còn probe vài phút sau ghi 51/3 (`evidence/api/probe-results.json:860-892`).

## 1. Mục đích và nhận diện từng trang

| Route | Mục đích quan sát được | Dấu hiệu nhận diện |
|---|---|---|
| `/yt` | Landing **Mã 22% x Shopee**, luồng chính gắn mã qua link YouTube Live; nhận một link sản phẩm Shopee rồi trả link lấy mã/cashback. | `<title>Mã 22% x Shopee</title>` (`evidence/pages/yt.html:12`), tiêu đề header (`evidence/pages/yt.html:544-546`), ghi chú sản phẩm loại trừ sữa/bỉm/... (`evidence/pages/yt.html:521-524`). |
| `/yt_lz` | Landing **Mã YT x Lazada**: nhận link sản phẩm Lazada và trả link lấy mã. Không phải trang Shopee dù DOM vẫn dùng id `shopee-url`. | `<title>Mã YT x Lazada</title>` (`evidence/pages/yt_lz.html:12`), header (`evidence/pages/yt_lz.html:448`), placeholder `https://s.lazada.vn/s...` (`evidence/pages/yt_lz.html:484`). |
| `/zalo` (họ `ma25`) | Landing **Mã 25% x Shopee**. Có hướng dẫn copy mã thủ công và một engine gắn mã có thể đổi cấu hình. | `<title>Mã 25% x Shopee</title>` (`evidence/pages/zalo.html:12`), header (`evidence/pages/zalo.html:571-573`), hướng dẫn 3 bước và ô mã (`evidence/pages/zalo.html:633-659`). |
| `/fashion` | Landing **mã ngành thời trang Shopee**. | Header `MÃ THỜI TRANG SHOPEE` (`evidence/pages/fashion.html:486`), modal nêu phạm vi quần áo/váy/túi/giày/balo (`evidence/pages/fashion.html:461-464`). |
| `/ig` | Landing **Mã 22% x MXH** (mạng xã hội) cho sản phẩm Shopee. | `<title>Mã 22% x MXH</title>` (`evidence/pages/ig.html:15`), header (`evidence/pages/ig.html:484-486`). |
| `/fb` | Landing **Mã 24% x Shopee**, dùng chung mô hình một-shot với `/ig`/`/fashion`. | `<title>Mã 24% x Shopee</title>` (`evidence/pages/fb.html:15`), header (`evidence/pages/fb.html:483-485`). |

Không có file trang `/ma25` hay `/ma-25` trong bộ evidence. Quan hệ `ma25` với `/zalo` là **QS trong mã**: trang dùng các tên `applyMa25Engine`, `completeMa25Conversion` (`evidence/pretty/zalo__script4.js:71,92`), khóa `shopee25_*` (`evidence/pretty/zalo__script4.js:9-10`) và `VoucherCard` ánh xạ cả `ma25`, `zalo`, `ma-25` sang cùng một platform thông báo `zalo_video` (`evidence/pretty/shared_voucher_card.js:247-259`).

## 2. Dữ liệu nhúng/khởi tạo ban đầu

### 2.1. Trạng thái tĩnh trong HTML

| Trang | Dữ liệu/trạng thái ban đầu | Nguồn |
|---|---|---|
| `/yt` | Input bật, nút **Gắn Mã** bật; `isUserLoggedIn = false`; `YT_OUTPUT_MODE = "live_link"`; khóa lịch sử/kết quả `shopeeYT_history`, `shopeeYT_lastResult`; `isSystemMaintenance` khởi tạo **false**. | `evidence/pages/yt.html:582-589`, `evidence/pretty/yt__script4.js:5-6,216-217,691`; HTML gán lại `false` tại `evidence/pages/yt.html:1236`. |
| `/yt_lz` | Input và nút **disabled**, chữ “Đang bảo trì hệ thống”; `isSystemMaintenance = true`; khóa `lazadaYT_history`, `lazadaYT_lastResult`; không hiển thị voucher. | `evidence/pages/yt_lz.html:484-492`, `evidence/pretty/yt_lz__script4.js:5-6,422`, `evidence/pages/yt_lz.html:906`; ghi chú không hiện voucher ở `evidence/pretty/yt_lz__script4.js:617`. |
| `/zalo` | Input và nút **disabled**, chữ “Đang bảo trì hệ thống”; `isSystemMaintenance = true`; `activeEngine = "universal_ig"`; `activeLinkProfile = "5416a25ce4a452411d8fcc83"`; `currentConversionEngine/Profile` chép từ hai biến trên; khóa `shopee25_history`, `shopee25_lastResult`. | `evidence/pages/zalo.html:609,615-617`, `evidence/pretty/zalo__script4.js:5-10,498`; HTML gốc `evidence/pages/zalo.html:689-694,1141`. |
| `/zalo` | Mã voucher **tĩnh** trong bảng hướng dẫn: `ZALOV11L08BVHWQO` (cả `onclick` truyền literal này). Hàm copy còn có fallback `ZALOVID91WYF1` nếu không có tham số/không tìm thấy phần tử. Đây không phải dữ liệu lấy từ API voucher. | `evidence/pages/zalo.html:642-651`, `evidence/pages/zalo.html:658`; fallback `evidence/pretty/zalo__script4.js:700-704`. |
| `/fashion` | `hardOff = true`, `soldOutAll = false`, `backHours = ""`; nút disabled sẵn với nhãn “⏳ Hết Mã”; khóa `shopeeFashion_*`. | `evidence/pages/fashion.html:528-531`, `evidence/pages/fashion.html:569-571`, `evidence/pretty/fashion__script4.js:1-5,15-17`. |
| `/ig` | `hardOff = true`, `soldOutAll = false`, `backHours = ""`; nút disabled sẵn với nhãn “⏳ Tạm hết mã”; khóa `shopeeIG_*`. | `evidence/pages/ig.html:528-531`, `evidence/pages/ig.html:568-570`, `evidence/pretty/ig__script4.js:1-5,14-16`. |
| `/fb` | `hardOff = false`, `soldOutAll = true`, `backHours = "0H - 9H - 15H - 20H"`, `desktopBlocked = false`; nút disabled sẵn: “⏳ Tạm hết mã — quay lại lúc 0H - 9H - 15H - 20H”; khóa `shopeeFB_*`. | `evidence/pages/fb.html:527-530`, `evidence/pages/fb.html:565-568`, `evidence/pretty/fb__script4.js:1-5,12-15`. |

Tất cả trang đều có `<div id="voucher-area" ... style="display:none">` ban đầu; voucher chỉ hiện sau khi `VoucherCard` tải dữ liệu (`evidence/pages/yt.html:596-598`, `evidence/pages/fashion.html:536-538`, tương tự các trang khác).

### 2.2. Dữ liệu bền trong `localStorage`

**QS** — schema do client tự ghi:

- `/yt`: lịch sử tối đa 5 phần tử, mỗi phần tử `{time, shopee_link, yt_link, cashback_link, output_mode, product_name, product_image, product_price, points_estimated}`; bỏ trùng theo `shopee_link` khi mode `live_link`, ngược lại theo `yt_link` hoặc cặp cashback/shopee (`evidence/pretty/yt__script4.js:736-767`). Kết quả gần nhất (nhánh không-live) `{yt_link, cashback_link, output_mode, voucher_unsupported, product_info, suggested_shop, at}`; bị xoá/không khôi phục khi `YT_OUTPUT_MODE === "live_link"` (`evidence/pretty/yt__script4.js:909-969`).
- `/yt_lz`: lịch sử `{time, shopee_link, yt_link, product_name, product_image, product_price}`; kết quả `{yt_link, product_info, suggested_shop, at}`; tối đa 5, hạn 24 giờ (`evidence/pretty/yt_lz__script4.js:467-488,571-600`).
- `/zalo`: lịch sử thêm `engine`, `link_profile`, `points_estimated`; kết quả thêm `engine`, `link_profile`; lịch sử được lọc theo đúng cặp engine/profile đang active; hạn 24 giờ (`evidence/pretty/zalo__script4.js:537-568,655-690`).
- `/fashion`, `/ig`: lịch sử `{time, shopee_link, link, product_name, product_image, product_price, points_estimated}`; chọn `link` đầu tiên có `success && link`; kết quả `{results, product_info, at}`; tối đa 5, hạn 24 giờ (`evidence/pretty/fashion__script4.js:443-468,552-581`; `evidence/pretty/ig__script4.js:439-464,548-577`).
- `/fb`: cùng schema lịch sử/kết quả như `/ig`; khi đọc lịch sử còn tương thích dữ liệu cũ `item.link || item.links[0].link` (`evidence/pretty/fb__script4.js:478-502,519,587-616`).

**QS** — cả sáu trang gọi `loadHistory()` và `restoreLastResult()` tại `DOMContentLoaded`. `/yt` hiện tại là live mode nên `saveLastResult()` luôn xoá khóa và `restoreLastResult()` thoát ngay (`evidence/pretty/yt__script4.js:909-916,932-938,980-984`).

## 3. Voucher: endpoint, schema, hiển thị và khóa nút

### 3.1. Endpoint và dữ liệu capture

Tất cả là `GET` JSON, gọi qua `fetch(endpoint)` không truyền header đặc biệt (`evidence/pretty/shared_voucher_card.js:549-575`).

| Endpoint | Ai gọi | Capture tiêu biểu |
|---|---|---|
| `/yt/vouchers` | `VoucherCard.init("/yt/vouchers")`, không callback | 200; 2 voucher YouTube, `hours: "0H - 9H - 12H - 18H"` (`evidence/api/yt_vouchers.json:1`, `evidence/api/probe-results.json:845-892`). |
| `/yt/vouchers?pick=22&cap=100k`, `/yt/vouchers?pick=22&cap=3tr` | Chỉ xuất hiện như endpoint của trang snapshot có query tương ứng, không có trong script gốc | Mỗi capture còn đúng một voucher cap 100K/3tr (`evidence/pages/yt__c628406e.html:1488`, `evidence/pages/yt__831c9ce1.html:1488`, `evidence/api/yt_vouchers_pick22_cap100k.json:1`, `evidence/api/yt_vouchers_pick22_cap3tr.json:1`). |
| `/yt_lz/vouchers` | **Không** được script `/yt_lz` gọi; chỉ có trong capture/probe | 200, `{"vouchers":[],"hours":""}` (`evidence/api/yt_lz_vouchers.json:1`, `evidence/api/probe-results.json:957-975`). |
| `/zalo/vouchers` | `VoucherCard.init("/zalo/vouchers")`, không callback | 200, `vouchers: []`, `hours: ""`, `disabled: true` (`evidence/api/zalo_vouchers.json:1`). |
| `/fashion/vouchers` | `VoucherCard.init("/fashion/vouchers", onVoucherData)` | 200, `vouchers: []`, `hours: "0H - 9H - 12H - 18H"`, `disabled: true` (`evidence/api/fashion_vouchers.json:1`). |
| `/ig/vouchers` | `VoucherCard.init("/ig/vouchers", onVoucherData)` | 200, `vouchers: []`, `hours: "0H - 9H - 15H - 20H"`, `disabled: true` (`evidence/api/ig_vouchers.json:1`). |
| `/fb/vouchers` | `VoucherCard.init("/fb/vouchers", onVoucherData)` | 200, một voucher Facebook `sold_out:true`, `confirmed_available:false`, `ticket_label:"Ngành thời trang"`, `disabled:false`, `desktop_blocked:false` (`evidence/api/fb_vouchers.json:1`). |

### 3.2. Schema quan sát được

Capture hợp nhất (`evidence/api/fb_vouchers.json:1`, `evidence/api/yt_vouchers.json:1`, `evidence/api/fashion_vouchers.json:1`):

```json
{
  "vouchers": [
    {
      "platform": "youtube | facebook | ...",
      "title": "Giảm 22% - Tối đa 3tr",
      "subtitle": "Đơn tối thiểu 500K",
      "label": "",
      "brand": "SHOPEE",
      "logo": "",
      "percent_left": 52,
      "expiry": "",
      "removed": false,
      "updated_at": "2026-12-21T22:46:31.581048+07:00",
      "sold_out": false,
      "confirmed_available": true,
      "ticket_label": "Ngành thời trang"
    }
  ],
  "hours": "0H - 9H - 12H - 18H",
  "disabled": false,
  "desktop_blocked": false
}
```

- `ticket_label` chỉ thấy trong capture `/fb/vouchers`; các capture YouTube không có. `disabled` thấy ở fashion/ig/fb/zalo; `desktop_blocked` mới thấy ở fb; `disabled`/`desktop_blocked` không có trong capture yt_lz. Vì vậy đây là các field **tuỳ endpoint**, không phải luôn bắt buộc.
- Shared card còn đọc các field **có thể có nhưng không xuất hiện trong capture voucher nào**: `discount_pct` (`evidence/pretty/shared_voucher_card.js:297-300`), `code` (dùng đoán % nếu title không có, `:306-314`), `ticket_label` (mặc định `"VOUCHER"`, `:358-360`). `brand`, `logo`, `platform` dùng cho nhánh thương hiệu (`:365-367,467-478`).
- `label`, `removed`, `updated_at` có trong JSON nhưng **không được shared card hay callback landing tiêu thụ** (đối chiếu `evidence/pretty/shared_voucher_card.js:436-504`).

### 3.3. Ý nghĩa các field và cách card xử lý

- `title`, `subtitle`: format lại để hiển thị (`formatVoucherTitle`, `formatVoucherSubtitle`, `evidence/pretty/shared_voucher_card.js:321-341`).
- `percent_left` kiểu number → vẽ thanh đã dùng `100 - percent_left` (`:436-463`). Nếu `sold_out` không phải boolean thì card tự suy hao khi `percent_left <= 0` (`SOLD_OUT_LEFT = 0`, `:368,437-438`). Nếu `sold_out` là boolean thì dùng boolean đó.
- `expiry` dùng để in hạn; rỗng thì bỏ qua (`:287-296,439,449-451`). `percent_left` và `sold_out` là hai căn cứ trạng thái hiển thị; `confirmed_available` không được card dùng.
- `hours`: chuỗi khung giờ thêm lượt. Card parse các số 0–23, tính mốc kế tiếp theo giờ địa phương, hiển thị countdown 1 giây/lần và ghi chú khung giờ (`:374-435,505-517,539-546`). Khi hết countdown, card tự reload endpoint, giới hạn tối đa một lần trong 5 giây (`:428-433`).
- `brand/logo`: nếu `logo` rỗng hoặc brand là `SHOPEE` thì vẽ ticket giảm giá; ngược lại hiện logo/tên brand (`:364-367,467-478`).
- `platform`: chỉ dùng để tra `LOGOS[platform]` khi `logo` rỗng (`:365-367`); `LOGOS` hiện là object rỗng (`:364`).
- Card ẩn toàn bộ `#voucher-area` khi danh sách rỗng **và** `notificationPlatform` rỗng; nếu có platform thông báo (app Ganma) thì vẫn render phần thông báo dù danh sách rỗng (`:519-537,143-158`).
- Poll voucher: gọi ngay khi DOM ready, sau đó mỗi `REFRESH_MS = 30 * 1000` ms (`evidence/pretty/shared_voucher_card.js:3,561-575`). Lỗi mạng bị nuốt (`:549-559`), nên **không gọi callback** khi fetch lỗi; ghi chú trong `/fashion` xác nhận thiết kế này (`evidence/pretty/fashion__script4.js:19-21`).

### 3.4. Callback và điều kiện khoá nút theo từng trang

| Trang | Callback | Quy tắc `hardOff` | Quy tắc `soldOutAll`/khoá | Nhãn nút |
|---|---|---|---|---|
| `/fashion` | Có | `!!data.disabled` | `vouchers.length > 0 && vouchers.every(v => v.sold_out)`; rỗng **không** bị coi là hết mã | Ưu tiên `hardOff` → “Hết Mã”; còn mã → “Gắn Mã”; hết mã → “Hết mã — quay lại lúc …”/“Đã hết mã, thử lại sau” (`evidence/pretty/fashion__script4.js:22-50`). |
| `/ig` | Có | `!!data.disabled` | `!vouchers.some(v => v.confirmed_available === true)`; rỗng hoặc không có xác nhận `true` đều bị khoá | `hardOff` → “Tạm hết mã”; còn mã → “Gắn Mã”; hết mã → “Tạm hết mã — quay lại lúc …”/“Tạm hết mã, thử lại sau” (`evidence/pretty/ig__script4.js:20-46`). |
| `/fb` | Có | `!!data.disabled` | `!vouchers.some(v => v.confirmed_available === true)`, cộng `desktop_blocked`; rỗng bị khoá | `disabled = hardOff || soldOutAll || desktopBlocked` (`evidence/pretty/fb__script4.js:19-44`). |
| `/yt`, `/zalo` | Không truyền callback | Không áp dụng vào nút | Nút chỉ do maintenance/job điều khiển; card vẫn hiển thị voucher | `evidence/pretty/yt__script4.js:988`, `evidence/pretty/zalo__script4.js:758`. |

**QS bổ sung cho `/fb`:**

- `desktopBlocked` chỉ đổi khi `typeof data.desktop_blocked === "boolean"`; thiếu field thì giữ giá trị cũ (`evidence/pretty/fb__script4.js:22`).
- Nhãn nút không có nhánh riêng cho `desktopBlocked`: nếu `soldOutAll === false` nhưng `desktopBlocked === true`, nút vẫn disabled nhưng chữ vẫn là “Gắn Mã” (`evidence/pretty/fb__script4.js:32-44`).
- `startConversion()` chỉ chặn `hardOff || desktopBlocked || isConverting`, **không kiểm tra `soldOutAll`** (`evidence/pretty/fb__script4.js:338`); `checkAndAutoConvert()` cũng chỉ chặn `hardOff || desktopBlocked` (`:143-144`). Vì vậy khi `soldOutAll=true` nhưng `desktopBlocked=false`, thao tác Enter hoặc auto-convert có thể vẫn gọi flow dù UI đang disabled. Đây là khác biệt mã nguồn so với `/ig` và `/fashion`, nơi `startConversion` chặn cả `soldOutAll` (`evidence/pretty/ig__script4.js:300`, `evidence/pretty/fashion__script4.js:304`).

### 3.5. `ma25` và `zalo_video`; thông báo voucher

- Trong `loadNotificationPreference(endpoint)`, shared card lấy prefix đầu tiên của endpoint rồi map: `yt→youtube`, `ig→instagram`, `fb→facebook`, `fashion→fashion`, `ma25|zalo|ma-25→zalo_video`, `ma30|ma-30→ma30` (`evidence/pretty/shared_voucher_card.js:247-260`).
- **QS:** chuỗi `zalo_video` chỉ xuất hiện ở mapping này, không xuất hiện trong request chuyển đổi `/zalo`; `activeEngine` của `/zalo` là `universal_ig`, không phải `zalo_video`. Hai khái niệm độc lập: `engine`/`link_profile` là cấu hình tạo link; `zalo_video` là định danh nền tảng thông báo voucher trong shared card (`evidence/pretty/zalo__script4.js:5-10`, `evidence/pretty/shared_voucher_card.js:250-260`).
- Khi ở app Ganma, shared card gọi `GET /api/notifications/voucher-preference?platform=<platform>` để đọc `enabled`; POST cùng URL với body `{platform, enabled}` để lưu (`evidence/pretty/shared_voucher_card.js:263-273,221-235`). Luồng bật còn gọi `POST /api/notifications/register-device` với `{fcm_token, platform:"ios"|"android"}` (`:177-220`). Đây là subsystem thông báo, không phải API tạo voucher.

## 4. Bản đồ endpoint và hợp đồng dữ liệu

### 4.1. Endpoint chuyển đổi

| Endpoint | Method + request | Field response client đọc | Kiểu luồng |
|---|---|---|---|
| `/fashion/convert` | `POST`, JSON `{ url }` (`evidence/pretty/fashion__script4.js:341-345`) | `success`, `error`, `results[]`, `product_info`; phần tử kết quả: `success`, `link`, `error` (`:348-356,374-385,445-462`) | **Đồng bộ một-shot** |
| `/ig/convert` | `POST`, JSON `{ url }` (`evidence/pretty/ig__script4.js:337-341`) | giống `/fashion/convert` (`:344-352,370-381,441-458`) | Đồng bộ một-shot |
| `/fb/convert` | `POST`, JSON `{ url }` (`evidence/pretty/fb__script4.js:375-379`) | giống `/ig/convert` (`:382-390,408-419,479-496`) | Đồng bộ một-shot |
| `/yt/request-conversion` | `POST`, JSON `{ url, source: "YT" }` (`evidence/pretty/yt__script4.js:126-130`) | Request-phase: `status`, `error`, `job_id` (`:133-147`) | Bất đồng bộ theo job |
| `/yt_lz/request-conversion` | `POST`, JSON `{ url, source: "LZ" }` (`evidence/pretty/yt_lz__script4.js:114-118`) | Request-phase: `status`, `error`, `job_id` (`:121-135`) | Bất đồng bộ theo job |
| `/zalo/request-conversion` | `POST`, JSON `{ url, source: "25" }` (`evidence/pretty/zalo__script4.js:172-176`) | Request-phase: `status`, `error`, `job_id`, `engine`, `link_profile`; có thể trả `status:"complete"` ngay (`:179-208`) | Bất đồng bộ theo job, có thể hoàn tất ngay |

**QS từ probe:**

- `OPTIONS` các endpoint conversion trả `405 Method Not Allowed`, kèm `allow: POST`; `OPTIONS` các check-status trả `allow: GET` (`evidence/api/probe-results.json:783-822,895-934,978-1017,1064-1083,1107-1126,1168-1187`).
- `POST {}` tới cả sáu conversion endpoint trả `422`, lỗi cấu trúc kiểu FastAPI: thiếu `body.url` (`evidence/api/probe-results-mutations.json:575-602,676-703,736-763,796-823,847-874,877-904`). Vậy `url` là bắt buộc; `source` không được probe bắt buộc.
- `GET /yt/check-status` thiếu `job_id` trả `422` với `loc:["query","job_id"]`; `job_id` giả `00000000-0000-0000-0000-000000000000` trả `404 {"detail":"Job not found"}` (`evidence/api/probe-results-mutations.json:626-673`). Các endpoint check-status còn lại cũng probe thiếu `job_id` và trả 422 tương tự (`:706-733,766-793`).
- Không có capture response 200 nào của request-conversion/check-status/convert vì probe không gửi URL sản phẩm thật. Mọi mô tả trạng thái thành công bên dưới là từ mã client.

### 4.2. Endpoint trạng thái job (chỉ ba trang async)

| Endpoint | Request | Response client đọc |
|---|---|---|
| `/yt/check-status?job_id=<id>` | `GET`; id nội suy trực tiếp, không `encodeURIComponent` (`evidence/pretty/yt__script4.js:155-160`) | `status` ∈ các nhánh client xử lý `processing`, `complete`, `error`; `queue_position`; `error`; khi complete: `youtube_link`, `product_info`, `suggested_shop`, `cashback_link`, `output_mode`, `voucher_unsupported`, `is_logged_in` (`:162-209,170-182`) |
| `/yt_lz/check-status?job_id=<id>` | `GET` (`evidence/pretty/yt_lz__script4.js:143-148`) | `status`, `queue_position`, `error`; complete: `youtube_link`, `product_info`, `suggested_shop` (`:150-178`) |
| `/zalo/check-status?job_id=<id>` | `GET` (`evidence/pretty/zalo__script4.js:214-219`) | `status`, `queue_position`, `error`; complete: `youtube_link`, `product_info`, `suggested_shop`, `engine`, `link_profile` (`:93-109,221-243`) |

### 4.3. Endpoint maintenance

| Endpoint | Ai gọi/tần suất | Field response | Ý nghĩa |
|---|---|---|---|
| `/yt/maintenance-status` | `/yt`, `setInterval(..., 3000)`; chỉ xử lý nếu `response.ok` (`evidence/pretty/yt__script4.js:717-725`) | `is_maintenance` | Bật/tắt UI bảo trì; capture `false` (`evidence/api/yt_maintenance.json:1`). |
| `/yt_lz/maintenance-status` | `/yt_lz`, mỗi 3000 ms (`evidence/pretty/yt_lz__script4.js:448-456`) | `is_maintenance` | Capture `true` (`evidence/api/yt_lz_maintenance.json:1`); trang khởi đầu disabled. |
| `/zalo/maintenance-status` | `/zalo`, mỗi 3000 ms (`evidence/pretty/zalo__script4.js:517-526`) | `is_maintenance`, `engine`, `link_profile` | Capture `true`, `engine:"universal_ig"`, profile hash (`evidence/api/zalo_maintenance.json:1`); đồng thời là kênh cập nhật engine. |

`/fashion`, `/ig`, `/fb` **không gọi endpoint maintenance riêng**; chúng nhận cờ qua `/…/vouchers` (`disabled`, riêng fb có `desktop_blocked`) trong callback `onVoucherData`.

### 4.4. Schema `product_info` mà client đọc

**QS** ở các trang async: `product_name`, `product_image`, `product_price`, `points_estimated` (`evidence/pretty/yt__script4.js:431-455,750-759`; `evidence/pretty/yt_lz__script4.js:216-225,474-481`; `evidence/pretty/zalo__script4.js:281-304,544-553`). Ba trang sync đọc cùng bộ field khi render/lưu (`evidence/pretty/fashion__script4.js:388-410,455-462`; `evidence/pretty/ig__script4.js:384-406,451-458`; `evidence/pretty/fb__script4.js:422-444,489-496`). Không có capture `product_info` thật.

## 5. Luồng gắn mã, state và timeout

### 5.1. Phần chung: nhập link và tự động gửi

- Ô nhập `#shopee-url` gọi `handleUrlInput()` ở `oninput`, `onchange`; `onpaste` hẹn 50 ms; Enter gọi `startConversion()` (`evidence/pages/yt.html:582`, tương tự các trang).
- Hàm trích link loại ký tự zero-width/vô hình, tìm URL hoặc host trần, tự thêm `https://` nếu thiếu scheme, bỏ `)`/`]` cuối. `/yt` và `/fb` còn unwrap redirect xã hội sau khi trích (`evidence/pretty/yt__script4.js:483-540`; `evidence/pretty/fb__script4.js:83-140`).
- Khi gõ tay: hẹn tự gọi sau **300 ms**; khi bấm nút Dán: đọc clipboard rồi hẹn **50 ms** (`evidence/pretty/yt__script4.js:542-568,588-621`; các trang khác cùng logic).
- Trong app `GanmaApp`, khi input focus có watcher so giá trị mỗi **300 ms**; blur rồi **500 ms** thì dừng watcher (`evidence/pretty/yt__script4.js:640-689`; tương tự ở các trang khác).
- Nút loading dùng `isConverting` để chặn gửi trùng; async còn `pollInterval/currentJobId/processingStartTime`. Thành công/xoá lỗi đều xoá giá trị input (`evidence/pretty/yt__script4.js:43-69,472-480`). Lỗi hiển thị khối đỏ `#result-area` và reset nút.

### 5.2. Nhóm đồng bộ: `/fashion`, `/ig`, `/fb`

Trạng thái quan sát: `hardOff`, `soldOutAll` (và riêng fb `desktopBlocked`), `isConverting`, `isCashbackEnabled=false`.

1. `startConversion()` kiểm tra khoá; `/fashion` và `/ig` chặn `hardOff || soldOutAll || isConverting`, `/fb` chặn `hardOff || desktopBlocked || isConverting` như đã nêu. Đặt `isConverting = true`.
2. Trích và kiểm tra URL; rỗng → `showError("Vui lòng nhập link Shopee!")`. Các kiểm tra video/trực tiếp/định dạng sai đều gọi `showError`; `showError` gọi `setButtonLoading(false)` và `isConverting=false` (`evidence/pretty/fashion__script4.js:260-283,304-332`; `evidence/pretty/ig__script4.js:256-279,300-328`; `evidence/pretty/fb__script4.js:294-317,338-366`).
3. Đặt nút “Đang gắn mã…”, ẩn kết quả cũ, xóa `LAST_RESULT_KEY`, gọi `POST /…/convert` với đúng `{url}`.
4. Thành công khi `data.success` truthy: ẩn khoảng cách input, `showResults(data.results || [], data.product_info || null)`, lưu lịch sử + last result, bỏ loading. `data.success` falsy → hiện `data.error` hoặc câu lỗi chung (`evidence/pretty/fashion__script4.js:334-360`; `evidence/pretty/ig__script4.js:330-356`; `evidence/pretty/fb__script4.js:368-394`).
5. `showResults` chỉ xét **phần tử đầu tiên** của `results`: nếu `firstResult.success && firstResult.link` thì render CTA `target="_blank"` tới link đã escape; ngược lại render `firstResult.error` hoặc “Không gắn được mã.” (`evidence/pretty/fashion__script4.js:368-385`; `evidence/pretty/ig__script4.js:364-381`; `evidence/pretty/fb__script4.js:402-419`). Các phần tử sau của mảng không được render.
6. Lưu lịch sử chỉ khi tìm thấy phần tử đầu tiên (theo `.find`) có `success && link`; lưu `shopee_link` gốc, `link` trả về, product info và `points_estimated` (`evidence/pretty/fashion__script4.js:444-467`; `evidence/pretty/ig__script4.js:440-463`; `evidence/pretty/fb__script4.js:478-501`).

Không có state job, không polling, không timeout phía client cho ba trang này. Lỗi HTTP không được kiểm tra bằng `response.ok`; client cứ gọi `response.json()` rồi rẽ theo `data.success`/`data.error` (`evidence/pretty/ig__script4.js:337-355`, tương tự fashion/fb).

### 5.3. Ba trang async: state máy trạng thái chung

Biến: `currentJobId` (ban đầu `null`), `pollInterval` (`null`), `processingStartTime` (`0`), `isConverting` (`false`), `currentShopeeUrl` (chuỗi rỗng) (`evidence/pretty/yt__script4.js:1-9`).

```
IDLE
  └─ startConversion() hợp lệ → xoá poll cũ, job cũ, processingStartTime=0, xoá LAST_RESULT
       → setButtonLoading(true, "Đang gắn mã...") → POST request-conversion
            ├─ status=maintenance → showError + reset
            ├─ status=rate_limited → showError(data.error) + reset
            ├─ không có job_id → showError(data.error hoặc câu chung) + reset   [riêng /zalo: status=complete được xử lý trước]
            └─ có job_id → currentJobId = job_id; setInterval(checkStatus, 1000)
POLL mỗi 1000 ms
  └─ GET check-status?job_id=...
       ├─ status=processing lần đầu → processingStartTime = Date.now()
       ├─ status=complete → dừng poll → hoàn tất
       ├─ status=error → dừng poll → showError(data.error)
       ├─ lần processing đầu đã quá 45000 ms → dừng poll → showError("Có lỗi xảy ra, vui lòng gắn lại mã.")
       └─ còn lại → queue_position>0 ? "Hàng đợi #N..." : "Đang gắn mã..."
```

Nguồn cho sơ đồ: `evidence/pretty/yt__script4.js:83-209`; `evidence/pretty/yt_lz__script4.js:83-179`; `evidence/pretty/zalo__script4.js:124-244`.

**Chi tiết quan sát quan trọng:**

- Poll interval là **1000 ms** (`setInterval(checkStatus, 1000)` ở cả ba), không phải interval do server trả. Request đầu tiên chạy bất đồng bộ; `setInterval` không chờ `fetch` trước, nên về lý thuyết có thể có nhiều request check-status cùng lúc nếu mỗi request lâu hơn 1 giây (GD từ cơ chế JS).
- `CLIENT_TIMEOUT_MS = 45000` được tính từ `processingStartTime` — tức từ lần **đầu tiên nhận `status:"processing"`**, không tính từ lúc POST hay lúc job xếp hàng (`evidence/pretty/yt__script4.js:162-165`, `yt_lz:150-153`, `zalo:221-224`).
- Timeout chỉ được kiểm tra khi một request check-status trả về. Nếu các request treo hoặc rơi vào `catch`, mã chỉ `console.error("Polling error:", err)` và tiếp tục poll; không có timer độc lập để báo lỗi (`evidence/pretty/yt__script4.js:195-213`, `yt_lz:164-182`, `zalo:229-247`).
- Nhánh `status === "complete"` được kiểm tra **trước** nhánh timeout. Vì vậy một kết quả complete đến sau 45 giây vẫn được chấp nhận; timeout chỉ thắng khi response không phải complete (`evidence/pretty/yt__script4.js:167-203`).
- `queue_position > 0` đổi chữ nút thành `Hàng đợi #${queue_position}...`; mọi trạng thái chưa kết thúc khác (kể cả không phải `processing`/`error`) đều hiện “Đang gắn mã…”. Timeout không áp dụng nếu job chưa từng trả `processing`.
- Khi complete/error, interval bị `clearInterval`; riêng `/zalo` complete còn đặt `currentJobId=null` (`evidence/pretty/zalo__script4.js:103-105`). `yt`/`yt_lz` chỉ dừng interval, không xoá job id.

### 5.4. Riêng `/yt`: kết quả, link và chế độ live

Khi complete, client đọc:

- `outputMode = data.output_mode || "product_link"` (`evidence/pretty/yt__script4.js:170`).
- `voucherUnsupported = !!data.voucher_unsupported` (`:171`).
- `cbLink`: **null** nếu `outputMode === "live_link" && !voucherUnsupported`; ngược lại lấy `data.cashback_link || null` (`:172`).
- `loggedInFlag = typeof data.is_logged_in === "boolean" ? data.is_logged_in : isUserLoggedIn` (`:173`, static false `:216`).
- `youtube_link`, `product_info`, `suggested_shop` (`:174-182`).

Các nhánh UI quan sát (`evidence/pretty/yt__script4.js:332-470`):

1. `isUnsupportedFallback = voucherUnsupported && cashbackLink && !link` (`:338`). Nếu đúng: cảnh báo shop không hỗ trợ mã nhưng vẫn tích điểm; CTA duy nhất “Tích điểm ngay” trỏ `cashback_link` (`:345-354,396-401`). `live_link` cũng rơi vào nhánh fallback này khi voucher không hỗ trợ nhưng có cashback.
2. Ngược lại, `isLiveMode = outputMode === "live_link" && !isUnsupportedFallback` (`:339`). CTA duy nhất “Lấy Mã (đọc hướng dẫn bên dưới)” trỏ `youtube_link`, `target="_blank"`, gắn `handleLiveLinkClick`; kèm hướng dẫn mở link YouTube → giỏ hàng/Xem sản phẩm → chọn sản phẩm; tip Zalo iOS mở Safari (`:381-395`).
3. `outputMode !== "live_link"`:
   - Nếu có `cashback_link`: hai nút “① Lấy mã” (`youtube_link`) và “② Tích điểm” (`cashback_link`); nhắc đăng nhập nếu chưa login; hướng dẫn bấm Lấy mã trước, quay lại bấm Tích điểm rồi mới mua (`:402-428`).
   - Nếu không có cashback: một nút “Mở Link Lấy Mã” trỏ `youtube_link` (`:429`).
4. `product_info.product_name` quyết định có render card sản phẩm (ảnh, tên, giá) hay card gọn (`:443-470`). `points_estimated` chỉ hiện khi có `safeCashbackLink`; nhánh live không cashback hiện badge “Gắn mã thành công” (`:431-441`).

Sau complete: `showResult(...)`; `resetButton()`; `saveLastResult(...)`; `saveToHistory(currentShopeeUrl, youtube_link, product_info, cbLink, outputMode)` (`evidence/pretty/yt__script4.js:167-193`). Vì `YT_OUTPUT_MODE` tĩnh là `"live_link"`, `saveLastResult` xoá key, còn lịch sử vẫn lưu phần tử live để “Gắn lại” (`:736-767,789-859,909-916`).

### 5.5. Riêng `/yt_lz`

Complete đọc `youtube_link`, `product_info`, `suggested_shop`, gọi `showResult`, reset, lưu lịch sử/kết quả (`evidence/pretty/yt_lz__script4.js:155-162`). Không có `output_mode`, cashback hay login. `showResult` chỉ render thông báo `suggested_shop`, card sản phẩm và một CTA `target="_blank"` tới `youtube_link`; nhãn “Gắn mã thành công” (`evidence/pretty/yt_lz__script4.js:190-251`). Không có timeout riêng khác; dùng chung 45 giây như mục 5.3.

### 5.6. Riêng `/zalo`: engine động và kiểm tra cấu hình

- Engine ban đầu `universal_ig`, profile `5416a25ce4a452411d8fcc83`; `applyMa25Engine(engine, linkProfile)` chỉ nhận `engine` thuộc `["youtube","universal_ig"]`. Nếu engine youtube mà không có `linkProfile`, profile mặc định là `"youtube"`; nếu không thì giữ `activeLinkProfile`. Khi cặp active thực sự đổi, hàm dừng poll, xoá job/timer/last result, xoá `#result-area`, reset nút và nạp lại lịch sử (`evidence/pretty/zalo__script4.js:71-90`).
- Khi bắt đầu: ghi nhận `engineAtRequest`, `profileAtRequest`; sau `await fetch` nếu active đã đổi trong lúc chờ thì báo “Cấu hình đã cập nhật. Vui lòng gắn mã lại.” (`:166-182`). Nếu response có `data.engine`, gọi `applyMa25Engine(data.engine, data.link_profile)`; chép `data.engine || activeEngine`, `data.link_profile || activeLinkProfile` vào `currentConversion*` (`:183-185`).
- Nhánh `data.status === "complete"` ở request được ưu tiên xử lý ngay (`:186-189`), không cần job_id. Ba trang async còn lại không có nhánh này.
- `completeMa25Conversion(data)` lấy `resultEngine = data.engine || currentConversionEngine`, `resultProfile = data.link_profile || currentConversionProfile`; nếu khác active hiện tại → lỗi “Cấu hình đã cập nhật…” và **return**; nếu thiếu `youtube_link` → lỗi “Không tạo được link…” và **return**; nếu hợp lệ mới dừng poll, `currentJobId=null`, render/lưu (`:92-110`). Ở hai nhánh lỗi này interval chưa bị clear trong hàm, nên có thể tiếp tục chạy (QS từ việc `return` trước `clearInterval` ở `:95-101,103`).
- Poller maintenance 3 giây cũng gọi `applyMa25Engine(data.engine, data.link_profile)` nếu response có `engine`, rồi cập nhật `is_maintenance` (`:517-526`). Capture hiện tại cho `universal_ig` + hash (`evidence/api/zalo_maintenance.json:1`).
- Lịch sử chỉ hiện item khớp active: `(item.engine || "youtube") === activeEngine && (item.link_profile || "youtube") === activeLinkProfile` (`:563-568`). `restoreLastResult` cũng loại kết quả khác engine/profile; dữ liệu cũ thiếu engine được mặc định `youtube` (`:671-690`).
- Kết quả engine nào cũng được client đọc chung một tên `data.youtube_link` và render CTA “Mở Link Lấy Mã” (`:99-109,255-279`). **GD:** tên field này là hợp đồng chung của backend, không đủ để kết luận engine `universal_ig` thực chất tạo link YouTube; engine/profile nhiều khả năng chọn pipeline tạo link phía server.

### 5.7. Maintenance và khoá UI

- `/yt`: `isSystemMaintenance` ban đầu false; poll 3 giây. `updateMaintenanceUI` lưu cờ trước, nhưng nếu không có nút **hoặc đang `isConverting`** thì return (UI chưa đổi ngay). Khi bảo trì: disable nút + input, hiện “⏳ Đang bảo trì hệ thống”; bình thường: bật lại, hiện “⚡ Gắn Mã”. `resetButton()` áp lại trạng thái maintenance (`evidence/pretty/yt__script4.js:691-725`).
- `/yt_lz`: cùng mẫu nhưng `isSystemMaintenance` ban đầu **true**, nên HTML bắt đầu disabled (`evidence/pretty/yt_lz__script4.js:422-456`). Không poll ngay lập tức; UI chỉ mở sau ít nhất một chu kỳ 3 giây nếu server báo false. Khác `/yt`/`/zalo`, `resetButton()` ở đây chỉ gọi `setButtonLoading(false)`; hàm này luôn bật nút và đổi chữ thành “Gắn Mã”, không tự áp lại trạng thái maintenance (`evidence/pretty/yt_lz__script4.js:33-45`). Tuy vậy `startConversion()` vẫn chặn bằng `isSystemMaintenance` (`:83`), và chu kỳ poll kế tiếp sẽ disable lại nếu cờ vẫn true.
- `/zalo`: khởi tạo true; `updateMaintenanceUI` đặt `input.disabled = btn.disabled = isMaintenance` (không có nhánh return khi isConverting), nhãn tương tự; poll 3 giây kèm engine (`evidence/pretty/zalo__script4.js:498-526`). `setButtonLoading(false)` gọi lại hàm này (`:37-45`).
- Nếu request-conversion trả `status:"maintenance"`, cả ba trang hiện thông báo bảo trì và reset nút; cờ `isSystemMaintenance` không được set trực tiếp từ response đó, chỉ có thể đổi ở chu kỳ maintenance kế tiếp (`evidence/pretty/yt__script4.js:133-141`; `yt_lz:121-133`; `zalo:191-203`).
- `/fashion`, `/ig`, `/fb`: không có timer maintenance; khoá nút đến từ callback voucher như mục 3.4.

## 6. Cơ chế affiliate link và xử lý link

### 6.1. Link đầu ra

**QS:**

- `/fashion`, `/ig`, `/fb`: mã nói rõ lịch sử lưu “link lấy mã AffiPad vừa tạo” (`evidence/pretty/fashion__script4.js:443-448`; `evidence/pretty/ig__script4.js:439-444`; `evidence/pretty/fb__script4.js:477-482`). Backend trả `results[]`; client lấy `firstResult.link` khi `success` để làm `href` CTA `Mở Link Lấy Mã`, mở tab mới (`fashion:382-385`, `ig:378-381`, `fb:416-419`). Link này cũng được lưu history và mở lại bằng `window.open` (`fashion:498-501`, `ig:494-497`, `fb:533-536`).
- `/yt`: backend trả tối thiểu hai loại link tuỳ mode: `youtube_link` là CTA lấy mã, `cashback_link` là CTA “Tích điểm”. Chỉ `/yt` có logic chọn/hiện link thứ hai, `output_mode`, `voucher_unsupported`, `is_logged_in` (`evidence/pretty/yt__script4.js:170-182,338-429`). **GD:** `cashback_link` là link theo dõi ghi nhận hoàn điểm/affiliate, còn `youtube_link` là link phiên YouTube Shopping hoặc link lấy mã tương ứng; căn cứ là tên field, nhãn CTA và hướng dẫn 2 bước, không có backend để xác nhận.
- `/yt_lz`, `/zalo`: mọi engine đều trả/đọc `youtube_link`; CTA “Mở Link Lấy Mã” mở tab mới trực tiếp link đó (`evidence/pretty/yt_lz__script4.js:158,213-214`; `evidence/pretty/zalo__script4.js:99-109,278`). `/zalo` còn hướng dẫn người dùng tự copy mã tĩnh rồi nhập ở bước 3 (`evidence/pages/zalo.html:642-659`).
- **Giới hạn bằng chứng:** client không tự ghép URL affiliate, không thấy tham số tracking/sub_id/redirect chain. Toàn bộ việc tạo link nằm sau các endpoint `/…/convert` hoặc job backend. Không thể từ frontend khẳng định mạng affiliate cụ thể, cách gắn cookie/attribution hay URL đích cuối.
- **GD:** các CTA đều mở link backend trả trong tab mới; history dùng lại chính link đã trả, không tái tạo phía client. Riêng `/yt` live mode hiển thị nút “Gắn lại” trong lịch sử thay vì mở link cũ trực tiếp (`evidence/pretty/yt__script4.js:803-847`).

### 6.2. Kiểm tra link đầu vào

| Trang | Extractor nhận | Điều kiện `isValidFormat` | Chặn link video/direct | Nguồn |
|---|---|---|---|---|
| `/yt` | `shp.ee`, `s.shopee.vn`, `shopee.vn` (có/không scheme); unwrap redirect xã hội | chứa `vn.shp.ee`, `s.shopee.vn`, `shopee.vn` | `smtt=0.0.9` hoặc `?smtt=0` hoặc `&smtt=0`; chặn URL bắt đầu `http(s)://shopee.vn` với lời nhắn dùng link từ app Shopee | `evidence/pretty/yt__script4.js:102-120,483-540` |
| `/yt_lz` | `lazada.vn`, `lzd.co`; không unwrap xã hội | chứa `lazada` hoặc `lzd.co` | Không có `isVideo`; không có chặn direct | `evidence/pretty/yt_lz__script4.js:98-108,260-277` |
| `/zalo` | `shp.ee`, `s.shopee.vn`, `shopee.vn`, `lazada.vn`; không unwrap xã hội | chứa `vn.shp.ee`, `s.shopee.vn`, `shopee.vn`, hoặc `lazada` | `smtt=0.0.9`/`?smtt=0`/`&smtt=0`; chặn direct `shopee.vn`; **không** chặn direct Lazada | `evidence/pretty/zalo__script4.js:143-164,336-373` |
| `/fashion` | Regex có cả `lazada.vn` nhưng… | …chỉ chấp nhận `vn.shp.ee`, `s.shopee.vn`, `shopee.vn` | Chỉ chặn `?smtt=0`; chặn direct `shopee.vn` | `evidence/pretty/fashion__script4.js:95,317-332` |
| `/ig` | Regex có cả `lazada.vn` nhưng… | …chỉ Shopee như fashion | Chỉ `?smtt=0`; chặn direct `shopee.vn` | `evidence/pretty/ig__script4.js:90-92,313-328` |
| `/fb` | Regex có `lazada.vn`; Shopee; unwrap xã hội | Chỉ Shopee như fashion | Chỉ `?smtt=0`; chặn direct `shopee.vn` | `evidence/pretty/fb__script4.js:122-160,351-366` |

**GD:** việc regex trích của `/fashion`, `/ig`, `/fb`, `/zalo` có `lazada.vn` chỉ làm bước tách URL nhận diện được chuỗi Lazada; ở fashion/ig/fb bước validate sau đó vẫn từ chối vì không thuộc ba host Shopee. `/zalo` là ngoại lệ thực sự cho Lazada qua validate lỏng `includes("lazada")`; `/yt_lz` là trang Lazada chính thức.

Auto-convert cũng bỏ qua URL chứa `?smtt=0`; `/yt` và `/zalo` kiểm thêm `smtt=0.0.9`/`&smtt=0`, còn `/ig`, `/fashion`, `/fb`, `/yt_lz` chỉ kiểm `?smtt=0` (`yt:546`; `zalo:359`; `ig:108`; `fashion:112`; `fb:146`; `yt_lz:283`).

### 6.3. Unwrap redirect Facebook/Instagram/Threads/YouTube (chỉ `/yt`, `/fb`)

`unwrapSocialRedirectUrl` lặp tối đa **3 hop**, nhận:

- `l.facebook.com`, `lm.facebook.com`, `l.instagram.com`, `l.threads.net`, `l.threads.com`: param `u`;
- `facebook.com`, `www.facebook.com`, `m.facebook.com` path `/l.php`: param `u`;
- `youtube.com`, `www.youtube.com`, `m.youtube.com` path `/redirect`: param `q`;
- giá trị param phải là URL `http(s)://`, khác URL hiện tại; ngược lại dừng (`evidence/pretty/yt__script4.js:483-520`; bản sao `/fb`: `evidence/pretty/fb__script4.js:83-120`).

Chuỗi unwrap chạy sau bước regex tìm domain Shopee trong text. Trình duyệt tự decode `searchParams`, nên URL Shopee bị bọc dạng encode trong `u=`/`q=` có thể được mở lớp. Không có unwrap cho link rút gọn Shopee hay redirect khác; không có ở `/ig`, `/fashion`, `/zalo`, `/yt_lz`.

### 6.4. Xử lý link YouTube đầu ra của `/yt`

Chỉ CTA live “Lấy Mã” gọi `handleLiveLinkClick`. `extractYoutubeVideoId` nhận:

- `youtube.com/live/<id>`;
- `?v=<id>` hoặc `&v=<id>`;
- `youtu.be/<id>`;
- id `[A-Za-z0-9_-]{6,}` (`evidence/pretty/yt__script4.js:233-243`).

Luồng mở (`evidence/pretty/yt__script4.js:245-330`):

- Không tìm được id → `return true`, để anchor `target="_blank"` mở bình thường.
- UA app Ganma (`GanmaApp`):
  - Android: chặn mặc định, điều hướng `intent://youtu.be/<id>#Intent;package=com.google.android.youtube;scheme=https;S.browser_fallback_url=<encoded short URL>;end`.
  - iOS: ghi nhận `visibilitychange/pagehide`; mở `youtube://www.youtube.com/watch?v=<id>`; sau **1200 ms**, nếu chưa rời trang, trang chưa ẩn và tổng thời gian < 2200 ms thì fallback `https://youtu.be/<id>`.
- Browser thường không phải webview xã hội → trả `true` để hệ điều hành/anchor mở như bình thường.
- WebView xã hội (UA khớp `/Zalo|FBAN|FBAV|FB_IAB|Instagram|Line|MicroMessenger|BytedanceWebview|TikTok/i`):
  - Android: `intent://www.youtube.com/watch?v=<id>#Intent;package=com.google.android.youtube;scheme=https;S.browser_fallback_url=<encoded webUrl>;end`.
  - iOS: thử `youtube://...`; sau **1400 ms** nếu vẫn chưa rời trang và trang chưa ẩn thì hiện `#zalo-ios-live-tip` (hướng dẫn mở Safari) và fallback về `webUrl`.
- Không nhánh nào hỗ trợ `youtube.com/shorts`/embed; khi không khớp regex hoặc UA không thuộc nhánh trên thì để anchor mở web bình thường.

**QS:** không có deep-link/intent tương tự cho Facebook, Instagram hay Zalo. Các trang chỉ nhận diện UA `Zalo`/`GanmaApp` để thêm class CSS (`evidence/pretty/yt__script1.js:1-16`, tương tự các trang) và `/yt` dùng UA xã hội cho YouTube; không có SDK/API gọi trực tiếp tới các mạng xã hội.

## 7. Khác biệt cốt lõi giữa các nền tảng

| Tiêu chí | `/yt` | `/yt_lz` | `/zalo` (`ma25`) | `/fashion` | `/ig` | `/fb` |
|---|---|---|---|---|---|---|
| Sản phẩm/link vào | Shopee, ưu tiên link app | Lazada (`lazada`, `lzd.co`) | Shopee; client lỏng tay nhận cả Lazada | Shopee | Shopee | Shopee, unwrap redirect xã hội |
| API tạo link | `request-conversion` job | `request-conversion` job | `request-conversion` job, có thể complete ngay | `convert` one-shot | `convert` one-shot | `convert` one-shot |
| `source` gửi kèm | `"YT"` | `"LZ"` | `"25"` | Không gửi | Không gửi | Không gửi |
| Field kết quả chính | `youtube_link`, `cashback_link`, `output_mode`, `voucher_unsupported`, `is_logged_in`, `suggested_shop`, `product_info` | `youtube_link`, `suggested_shop`, `product_info` | `youtube_link`, `suggested_shop`, `product_info`, `engine`, `link_profile` | `success`, `results[]`, `product_info`, `error` | như fashion | như fashion |
| Polling job | 1 s; timeout 45 s từ processing đầu | 1 s; timeout 45 s | 1 s; timeout 45 s; có thể complete ngay | Không | Không | Không |
| Poll maintenance 3 s | Có | Có | Có + engine/profile | Không | Không | Không |
| Khoá bằng voucher | Không (chỉ hiện card) | Không hiện voucher | Không áp vào nút | `disabled`, mọi `sold_out` | `disabled`, không có `confirmed_available:true` | `disabled`, không có `confirmed_available:true`, `desktop_blocked` |
| Cashback/2 CTA | Có; live mode ẩn cashback, trừ fallback voucher không hỗ trợ | Không | Code có nhưng `isCashbackEnabled=false` → ẩn | `false` → ẩn | `false` → ẩn | `false` → ẩn |
| Hiển thị `points_estimated` | Có khi có cashback | Không dùng | có save nhưng UI tắt | có save nhưng UI tắt | có save nhưng UI tắt | có save nhưng UI tắt |
| History/restore | live mode bỏ last-result; history “Gắn lại” | history mở link trực tiếp | history tách theo engine/profile | history mở link AffiPad | như fashion | như fashion, đọc tương thích `links[0].link` |
| Thông báo voucher `platform` | `youtube` | Không có | `zalo_video` | `fashion` | `instagram` | `facebook` |

### 7.1. Điểm dễ nhầm / ghi chú mã nguồn

- **Comment 15 phút vs thực thi 24 giờ:** `/fashion`, `/ig`, `/fb` đều có comment nói “mốc 15 phút” nhưng code so `24 * 60 * 60 * 1000` (`evidence/pretty/fashion__script4.js:550-551,573-576`; `ig:546-547,569-572`; `fb:585-586,608-611`). Hành vi thực tế theo code là 24 giờ.
- **`/yt` có hai khái niệm mode:** nội dung `showResult` dùng `data.output_mode || "product_link"` từ server (`evidence/pretty/yt__script4.js:170,339`), còn lịch sử/lưu kết quả dùng hằng số tĩnh `YT_OUTPUT_MODE="live_link"` (`:217,738,803,911-915`). Hiện tại hai nhánh bình thường đều live, nhưng nếu backend trả `product_link` thì `showResult` vẫn có thể render 2 nút, trong khi lịch sử vẫn bị xử lý theo hằng số live.
- **Nhãn/guard không đồng nhất ở `/fb`:** `soldOutAll` khoá nút nhưng bị bỏ sót trong guard `startConversion`/auto-convert; `desktopBlocked` khoá nút nhưng không có nhãn riêng. Xem mục 3.4.
- **Rỗng không đồng nghĩa hết mã:** fashion cố ý coi danh sách rỗng là không kết luận (`evidence/pretty/fashion__script4.js:19-30,573-580`); ig/fb coi rỗng là chưa có mã khả dụng và khoá (`ig:18-25`; `fb:17-25`). Capture hiện tại cả fashion/ig/zalo đều `disabled:true`, nên `hardOff` đang là lý do khoá chính; riêng fb `disabled:false`, `sold_out:true`, `confirmed_available:false` nên fb khoá bởi `soldOutAll`.
- **Static Zalo voucher code không đồng nhất:** HTML `ZALOV11L08BVHWQO`; fallback trong JS `ZALOVID91WYF1`; cả hai đều không lấy từ `/zalo/vouchers`. Không rõ mã nào còn hiệu lực; chỉ ghi nhận giá trị nhúng.
- **Không có URL affiliate thật trong evidence:** các capture chỉ có voucher/maintenance; field `link`, `youtube_link`, `cashback_link` chưa từng được capture thành công. Mọi kết luận về format/đích đến của chúng dừng ở tên field và cách client gắn `href`.
