# Ghi chú dịch ngược: tích điểm, đổi quà, mã giảm giá, lịch sử giá

## 0. Quy ước và phạm vi

- **[QS]** = quan sát trực tiếp trong HTML/JavaScript đã tải; **[SL]** = suy luận từ cách code đọc/ghi hoặc từ luồng điều khiển, không phải hợp đồng API đã kiểm chứng bằng runtime.
- Đường dẫn và số dòng tính theo từng file trong workspace. Các file trong `evidence/pretty/` được dùng vì giữ nguyên logic và dễ trích dòng; HTML thô được trích cho dữ liệu nhúng/markup.
- Đã đối chiếu SHA-256 các bundle tĩnh: mọi bản chụp `voucher-card.js` giống hệt nhau; hai bản `app_transitions.js` (`v88`, `v92`) giống hệt nhau; `price-history.js?v=33` chỉ có một bản chụp. Vì vậy dẫn `shared_voucher_card.js`, `shared_app_transitions.js`, `shared_price_history.js` đại diện đúng logic đang được các trang trích.
- **Không gọi API sống.** Toàn bộ tên field phía response dưới đây là những field mà client thực sự đọc; không khẳng định field nào là bắt buộc phía server, kiểu chính xác, hay response có thêm field gì.

## 1. Tổng quan nhanh

| Trang | Mục đích [QS] | Dữ liệu nghiệp vụ ban đầu [QS] | API nghiệp vụ riêng [QS] | Lưu máy khách riêng | Nhịp tự động |
|---|---|---|---|---|---|
| `/tich-diem` | Tạo link mua hàng có tracking để hưởng điểm hoàn; hỗ trợ Shopee, TikTok Shop, Lazada, ShopeeFood (`evidence/pages/tich-diem.html:11,379,387-400`) | Cờ cấu hình `IS_LOGGED_IN=false`, `POINTS_USER_KEY="guest"`, `CB_FLAGS`; không có kết quả sản phẩm SSR | `POST /api/generate-affiliate-link`; thêm 4 API auth inline | `sessionStorage["ganma_points_login_draft"]`, `localStorage["ganma_points_last_result_v1"]` | Không polling API; debounce/quét input 300/400 ms, clipboard 50 ms |
| `/doi-qua` | Trang đổi quà/rút tiền; bản chụp chỉ có màn khách mời đăng nhập để xem số dư, đổi thẻ cào, rút tiền ngân hàng (`evidence/pages/doi-qua.html:11,243,249-267`) | Không có số dư, danh mục quà hay giao dịch; chỉ markup khách + modal auth | Chỉ thấy API auth dùng chung; **không có endpoint đổi quà/rút tiền trong bằng chứng** | Không có state riêng của trang | Không có timer nghiệp vụ; chỉ timer UI/auth |
| `/ma30` | Hướng dẫn và mở link lấy voucher Shopee 30%; hiển thị thẻ tình trạng voucher, bật thông báo khi mã thêm lượt (`evidence/pages/ma30.html:13,274,286-307`) | `hardOff=false`, `soldOutAll=true`, `hasLink=true`, `backHours=""`, `isClaiming=false`; nút claim ban đầu bị disable, chữ “Tạm hết mã” (`evidence/pages/ma30.html:296-301,311-316`) | `GET /ma30/vouchers`, `POST /ma30/api/get-link`; kèm endpoint thông báo của `VoucherCard` | Không có localStorage/sessionStorage riêng; state trong closure | Tải voucher ngay khi khởi động rồi mỗi 30 s; đếm ngược 1 s; reset claim trễ 5 s |
| `/ma-giam-gia` | Danh mục voucher giảm giá, mỗi vé là link sang trang lấy mã tương ứng (`evidence/pages/ma-giam-gia.html:8,376-381`) | 4 voucher SSR trong `#voucherList` **và** mảng `currentItems` nhúng trong script, cùng nội dung (`evidence/pages/ma-giam-gia.html:379,388`) | `GET /ma-giam-gia/api/vouchers` | Không có; chỉ `activeFilter`, `currentItems` trong bộ nhớ | `setInterval(refreshVouchers, 30000)`; **không gọi ngay khi tải trang** |
| `/lich-su-gia` | Tra biến động giá sản phẩm Shopee, hiển thị giá hiện tại/đỉnh/đáy, biểu đồ SVG tương tác, lịch sử tra cứu và mở lại sản phẩm trên Shopee (`evidence/pages/lich-su-gia.html:8,739-740,785-831`) | Không có kết quả sản phẩm SSR; form mặc định `days=90`, `#result` và lịch sử đều ẩn (`evidence/pages/lich-su-gia.html:755-759,771,827`) | `GET /api/price-history?url=…&days=…`, `POST /api/price-history/convert` | `localStorage["ganma_price_lookup_history_v1"]`, `localStorage["ganma_price_last_result_v1"]` | Không polling API; auto tra cứu debounce 300 ms/paste 50 ms; AbortController hết hạn 45 s; watcher bàn phím app 300 ms |

## 2. Cách các bundle dùng chung được nạp

- `/tich-diem`: `app_transitions.js?v=92` (`evidence/pages/tich-diem.html:41-42`); logic chính là inline script tại `evidence/pages/tich-diem.html:550-1368`, auth tại `:1781-2141`. Bản format tương ứng: `evidence/pretty/tich-diem__script4.js` và `evidence/pretty/tich-diem__script5.js`.
- `/doi-qua`: `app_transitions.js?v=92` (`evidence/pages/doi-qua.html:34-35`), hai inline script tại `:12-30` (UA/app shell) và `:706-1066` (auth). Bản format: `evidence/pretty/doi-qua__script1.js`, `evidence/pretty/doi-qua__script3.js`.
- `/ma30`: nạp `voucher-card.js?v=34` **không defer** và `app_transitions.js?v=92` (`evidence/pages/ma30.html:26-29`); logic claim tại `:310-418`. `evidence/crawl-assets.json:38-60,94-124` ánh xạ các URL tĩnh sang file đã tải.
- `/ma-giam-gia` và `/lich-su-gia`: đều nạp `app_transitions.js`; `/lich-su-gia` nạp thêm `price-history.js?v=33` (`evidence/pages/lich-su-gia.html:22-23,836`).
- `app_transitions` được nạp trên **cả năm** trang nên các request của nó (auth native, FCM khi chạy trong app, prefetch link nội bộ, đăng ký `/sw.js`) là request nền dùng chung, không phải nghiệp vụ riêng của trang. Chi tiết ở mục 9.

## 3. `/tich-diem` — mua hàng tích điểm

### 3.1. Mục đích và dữ liệu nhúng ban đầu [QS]

- Tiêu đề “Mua hàng tích điểm - Ganma”; luồng UI 4 bước: dán link sản phẩm → mua hàng từ tích điểm → điểm chờ duyệt → nhận điểm vào ví (`evidence/pages/tich-diem.html:11,379,404-423`).
- Quy tắc hiển thị: đơn cập nhật sau 24–48 h kể từ đặt và thanh toán thành công, điểm vào trạng thái chờ duyệt; thường 7–15 ngày sau khi đã nhận hàng/không đổi trả thì thành đã duyệt. Đủ 10.000 điểm mới tham gia giới thiệu bạn mới/đổi quà. Một số điều kiện/từ chối khác chỉ là nội dung tĩnh (`evidence/pages/tich-diem.html:447-530`).
- Script config inline gán `IS_LOGGED_IN=false`, `POINTS_USER_KEY="guest"`, `CB_FLAGS` có bốn cờ `*_disabled=false`, `buyer_rate=40`, `buyer_rates` cả bốn sàn đều `40` (`evidence/pages/tich-diem.html:12-15`; `evidence/pretty/tich-diem__script1.js:1-10`). Đây là snapshot **khách**; server có thể render giá trị khác cho người đã đăng nhập.
- Trong các script của trang, `buyer_rate`/`buyer_rates` không được đọc lại; chỉ bốn cờ `shopee_disabled`, `shopeefood_disabled`, `tiktok_disabled`, `lazada_disabled` được dùng để chặn bảo trì (`evidence/pretty/tich-diem__script4.js:308-316`). **[SL]** không suy ra công thức điểm từ cấu hình này; điểm hiển thị lấy từ `points_estimated` của API.
- Mặc định tab Shopee, ô kết quả ẩn; không có sản phẩm/kết quả tính sẵn trong HTML (`evidence/pages/tich-diem.html:388,439`; `evidence/pretty/tich-diem__script4.js:1`).

### 3.2. Endpoint nghiệp vụ

#### `POST /api/generate-affiliate-link` [QS request; SL response]

- Gọi duy nhất trong `searchLink` (`evidence/pretty/tich-diem__script4.js:921-925`; raw: `evidence/pages/tich-diem.html:1325-1330`).
- Method `POST`; header `Content-Type: application/json`; không gửi header auth thủ công, không đặt `credentials` (trình duyệt dùng mặc định `same-origin`); không có `AbortController`/timeout.
- Request body: `{"url": link, "platform": currentPlatform}`. `url` là link đã chuẩn hoá từ input (không phải URL affiliate); `platform` là một trong `"shopee"`, `"shopeefood"`, `"tiktok"`, `"lazada"` sau khi nhận diện.
- Client gọi `await response.json()` vô điều kiện rồi **không kiểm tra `response.ok` hay `data.success`** (`evidence/pretty/tich-diem__script4.js:926-931`). HTTP lỗi nhưng JSON không có `error` vẫn có thể đi nhánh thành công nếu URL affiliate hợp lệ.

| Field response được code đọc | Cách dùng / điều kiện [SL từ code] |
|---|---|
| `error` | Nếu truthy: báo lỗi, không render/save response đó (`:928-930`). |
| `affiliate_url` | Bắt buộc phải qua `safePointsAffiliateUrl`; nếu không qua thì báo “Không tạo được link mua hàng…” và dừng (`:931-933,764-769,104-121`). Với Shopee phải đúng `https://ganma.vn/deal/{đúng 10 ký tự chữ+số}`, không port/user/pass/query/hash; với sàn khác chỉ cần URL `http:` hoặc `https:`. |
| `platform` | Nếu truthy và khác `currentPlatform` thì chuyển tab theo response; nếu thiếu thì dùng `currentPlatform` (`:770,935-937`). |
| `tracking_user_id` | Chỉ xét khi object **có own property** này. Có mặt + `null` → `IS_LOGGED_IN=false`, key `"guest"`; có mặt + khác `null` → `IS_LOGGED_IN=true`, key `"u"+tracking_user_id`; vắng property → giữ nguyên cờ đăng nhập hiện tại (`:938-941`). Đây là cách trang xác nhận buyer theo response, không chỉ dựa vào cờ HTML. |
| `product_name` | Tên sản phẩm cho sàn không phải ShopeeFood; thiếu thì hiện “Sản phẩm”. Với ShopeeFood tiêu đề là chuỗi cố định “Tạo link tích điểm thành công” (`:787,798`). |
| `product_image` | Ảnh sản phẩm; chỉ nhận URL `http/https`, hoặc với ảnh chấp nhận path `/static/` và data URI `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `image/svg+xml`; sai/thiếu dùng SVG placeholder (`:79-95,796`). |
| `product_price` | Ép `Number`; finite và `>0` thì định dạng VND “Giá: …”; còn lại hiện “Đang cập nhật” (`:771-775,790`). Với ShopeeFood dòng giá không được render. |
| `points_estimated` | Ép `Number`; finite và `>0` thì hiện `~N điểm`; ngược lại hiện “Nhận hoàn điểm sau khi hoàn thành đơn” (`:783-786,800`). |

### 3.3. State máy khách và lưu trữ

| Khoá / biến | Loại, nội dung, vòng đời | Bằng chứng |
|---|---|---|
| `ganma_points_login_draft` | `sessionStorage`; JSON `{url, platform: currentPlatform, savedAt: Date.now()}`. Dùng khi khách bấm sao chép/mua để mở auth, khi mở auth modal, khi `pagehide`, và sau khi chuyển đổi thành công. Nếu input rỗng nhưng còn `currentPointsResult.originalUrl` thì lưu URL gốc đó; nếu không có cả hai thì `removeItem`. Lỗi storage bị bỏ qua. | `evidence/pretty/tich-diem__script4.js:1-67,304-305,948`; `evidence/pretty/tich-diem__script5.js:16-18` |
| `ganma_points_last_result_v1` | `localStorage`; JSON `{originalUrl, owner, savedAt, linkFormat:"ig_opaanlp_v2", result:{platform, product_name, product_image, product_price, points_estimated, affiliate_url}}`. `owner` suy từ `tracking_user_id`: có property + null → `"guest"`; có + khác null → `"u"+id`; không có property → `"unknown"`. Chỉ lưu các field trên, không lưu cả response/`tracking_user_id`. TTL 24 h. | `evidence/pretty/tich-diem__script4.js:68-70,97-102,123-149` |
| Biến trong bộ nhớ | `currentPlatform="shopee"`, `isSearching=false`, `autoConvertTimer=null`, `lastSearchedUrl=""`, `lastCheckedVal=""`, `currentPointsResult=null`, `pendingSharedUrl=""`; reset khi tải lại trang. `currentPointsResult` giữ `{originalUrl,data,ready}` và `data` là response API trong phiên. | `:1-5,70,204,446-447,769` |
| Biến auth/UI | `otpCooldowns={reg:0,forgot:0}`, `authPageNeedsRefresh`, focus/overflow tạm; xem mục 4. | `evidence/pretty/tich-diem__script5.js:13-15,110-126,224` |

**Kiểm tra khi khôi phục draft** (`evidence/pretty/tich-diem__script4.js:36-67`): JSON phải có `url` string, sau trim khác rỗng, `url.length <= 4096`, `savedAt` finite và `Date.now()-savedAt <= 30 phút`. Không kiểm tra `savedAt` ở tương lai, không kiểm tra `platform` đã lưu mà tự `detectPlatform(draft.url)`. Nếu input đang có nội dung thì trả về, không ghi đè. Nếu hợp lệ: chuyển tab theo URL, điền lại input, đặt `lastCheckedVal`, cập nhật nút; chỉ tự `searchLink(draft.url)` khi đang đăng nhập và không defer. Comment nêu rõ không dùng lại URL affiliate preview của khách sau đăng nhập (`:58-60`).

**Kiểm tra cache kết quả cuối** (`evidence/pretty/tich-diem__script4.js:151-202`):

- `savedAt` finite, không lớn hơn thời điểm hiện tại, tuổi `< 24 h`; `originalUrl` string khác rỗng, dài không quá 4096; `saved.result.platform` thuộc bốn sàn; `detectPlatform(originalUrl) === saved.result.platform`. Sai bất kỳ điều kiện/JSON lỗi → `clearLastPointsResult()`.
- Không có input (`#linkInput` không tồn tại), hoặc input đang có URL khác URL cache → trả `false` và **không xoá cache** (`:174-175`).
- `sameBuyer = IS_LOGGED_IN && POINTS_USER_KEY !== "guest" && saved.owner === POINTS_USER_KEY`. `currentFormat = platform !== "shopee" || saved.linkFormat === "ig_opaanlp_v2"`. `ready = sameBuyer && currentFormat && không bảo trì && affiliate URL hợp lệ`.
- Render cache với `ready`, `loading = IS_LOGGED_IN && !ready && !bảo trì`; rồi luôn xoá input/lastCheckedVal/lastSearchedUrl. Nếu đang đăng nhập, chưa ready và không bảo trì → gọi `searchLink(saved.originalUrl, true)` để tạo link mới cho đúng buyer hiện tại (`:181-200`). **[SL]** khách khôi phục cache vẫn thấy dữ liệu sản phẩm nhưng `ready=false`; bấm mua/sao chép buộc đăng nhập và không được dùng URL preview cũ.

### 3.4. Luồng nghiệp vụ chính

1. **Khởi động**: nếu DOM đang loading thì chờ `DOMContentLoaded`, nếu không gọi ngay `restorePointsState()`; đăng ký `pagehide` để lưu draft (`evidence/pretty/tich-diem__script4.js:304-306`).
2. **Khôi phục** theo thứ tự: (a) `consumeSharedUrlFromQuery()` → (b) `restorePointsDraft(true)` (chỉ điền lại, không gọi mạng) → (c) `restoreLastPointsResult()` → (d) nếu vẫn đăng nhập và input còn URL thì `searchLink(input.value)` (`:254-280`). Nếu bước (b) đã có draft nhưng bước (c) trả `false`, (d) vẫn chạy; nếu (c) xử lý, nó có thể tự gọi lại API.
3. **Xử lý link chia sẻ**: đọc query ưu tiên `shared_url`, rồi `shared_text`, rồi `url`; trim, xoá bốn param `shared_url`, `shared_text`, `url`, `from_share` khỏi URL trình duyệt bằng `history.replaceState` (`:254-268`). `handleSharedUrl(raw)` bỏ zero-width/bidi, trim; nếu đang `isSearching` thì cất `pendingSharedUrl=raw` để chạy sau (giá trị mới ghi đè giá trị cũ); nếu không: nhận diện sàn, nếu bảo trì → chuyển tab, điền link trích được hoặc raw, báo lỗi + toast, dừng; nếu nhận diện được → chuyển tab, điền URL hợp lệ, xoá `lastSearchedUrl`, gọi `searchLink(target)` ngay; không nhận diện được → cố trích `https?://…` đầu tiên hoặc giữ raw, báo chưa hỗ trợ tích điểm (`:206-251`). `window.handleSharedUrl` được export (`:252`).
4. **Nhập/dán**: input có `oninput="handleUrlInput()"`, `onpaste` gọi lại sau 50 ms, `onchange`, Enter gọi `searchLink()` và chặn submit (`evidence/pages/tich-diem.html:427,433`). `handleUrlInput` cập nhật nút Dán/Xoá; nếu có URL thì nhận diện sàn, kiểm tra bảo trì/chuyển tab rồi gọi `checkAndAutoConvert(value,300)`. Hàm này bỏ qua nếu rỗng/đang tìm; nhận diện + kiểm tra bảo trì; trích URL theo sàn hiện tại; nếu có URL và khác `lastSearchedUrl` thì clear timer cũ và đặt `autoConvertTimer=setTimeout(searchLink,delay)` (`evidence/pretty/tich-diem__script4.js:489-533`). **[SL]** khách có thể tạo preview không cần đăng nhập vì auto/search không gọi `requireLogin`.
5. **Nút Dán/Xoá** (`:594-649`): nếu input có chữ → clear timer, `clearLink()` xoá kết quả hiện tại + cache local + input + draft + `lastSearchedUrl`. Nếu input rỗng → đọc clipboard qua `window.readClipboardUniversal` hoặc `navigator.clipboard.readText`. Có text: nhận diện/bảo trì/chuyển tab; điền URL trích được hoặc raw; cập nhật nút; ẩn bàn phím; hẹn `searchLink` sau 50 ms. Không có text: focus input + toast. 
6. **Chuyển tab** `switchTab(platform,isAuto)`: nếu bảo trì và không phải auto → toast, trả `false`; ngược lại đổi tab active, `currentPlatform`, xoá `lastSearchedUrl`, đổi class focus/placeholder, cập nhật nút (`:318-346`). Click tab là auto=false; auto nhận diện/link chia sẻ/khôi phục là auto=true nên vẫn có thể chọn tab trong lúc bảo trì rồi báo lỗi ở nơi gọi.
7. **Tạo link** `searchLink(forceUrl, preserveResult=false)` (`:819-962`):
   - Chặn đồng thời bằng `isSearching`: đang tìm thì return; clear timer auto; ẩn bàn phím.
   - Lấy `rawVal = (forceUrl || giá trị input).trim()`. Rỗng → báo lỗi. Không nhận diện được sàn → báo lỗi chung. Sàn bảo trì → đổi tab + báo lỗi + toast. Khác sàn → tự chuyển tab. Trích URL hợp lệ; nếu không có thì báo lỗi.
   - Đặt `lastSearchedUrl=link`, cập nhật nút; nếu không `preserveResult` thì điền URL đã chuẩn hoá vào input và ẩn kết quả cũ. `setButtonLoading(true)` đặt `isSearching=true`, disable nút, spinner “Đang xử lý…” (`:446-469,916-918`).
   - Gọi `POST /api/generate-affiliate-link`; nhánh lỗi như bảng 3.2. Nếu thành công: kiểm tra URL affiliate; đổi tab nếu response trả platform khác; cập nhật cờ login/key buyer nếu response có `tracking_user_id`; `renderPointsResult`; lưu cache; xoá input nếu vẫn đúng link vừa chuyển; reset `lastSearchedUrl`, `lastCheckedVal`; lưu draft (lúc này lấy `originalUrl` vì input đã rỗng); cập nhật nút (`:931-950`). **[QS]** URL affiliate hoàn chỉnh chỉ nằm trong `currentPointsResult.data` và cache local; URL gốc vẫn là thứ được lưu riêng để tạo lại.
   - `reportError(msg)`: nếu `preserveResult && currentPointsResult` thì render lại kết quả cache với `ready:false`, `error:msg`; ngược lại `showError(msg)` (khối đỏ trong `#resultArea`, đồng thời đặt `lastSearchedUrl=""` để thử lại được) (`:741-762,820-828`). Lỗi JSON/network vào catch → báo admin. `finally` luôn tắt loading (`isSearching=false`, nút enabled) và nếu có `pendingSharedUrl` thì lấy ra, xoá rồi `setTimeout(()=>handleSharedUrl(next),0)` (`:951-961`).
8. **Hiển thị kết quả** (`renderPointsResult`, `:764-817`): lưu `currentPointsResult={originalUrl,data,ready:!!readyLink}`; nếu `options.ready===false` thì `readyLink=""`, còn lại kiểm tra `safePointsAffiliateUrl(data.affiliate_url,data.platform||currentPlatform)`. Với ShopeeFood, tiêu đề cố định, phụ đề “Bấm đặt món ngay”, nút “Đặt Món Ngay”; sàn khác hiện tên + giá, nút “Tích Điểm Ngay”. Nút loading/“Thử lại” theo options. Ảnh/tên được escape; `options.error` cũng được escape. Hai nút:
   - **Sao Chép Link** → `copyCurrentPointsLink()`: `requireLogin`; nếu chưa có kết quả/chưa ready mà có `currentPointsResult` thì gọi `searchLink(originalUrl,true)`; nếu ready gọi `copyAffLink(data.affiliate_url)`. `copyAffLink` kiểm tra đăng nhập lần nữa, `navigator.clipboard.writeText`, mở popup `#pointsCopySuccess`; lỗi clipboard → toast (`:282-289,689-739`). Popup có focus management, Tab buộc focus nút xác nhận, Escape đóng và chặn lan (`:693-729`).
   - **Tích Điểm / Đặt Món Ngay** là thẻ `<a target="_blank" rel="noopener">` tới `readyLink||"#"`, `onclick="return buyCurrentPointsLink(event)"` (`:803-811`). Hàm này gọi `requireLogin`; nếu chưa có kết quả/chưa ready thì `preventDefault`, kích hoạt tạo lại link nếu có kết quả cũ, trả `false`; chỉ trả `true` cho trình duyệt mở link khi đã đăng nhập và link ready (`:291-302`).
9. **Cổng đăng nhập khi sao chép/mua** `requireLogin`: nếu `IS_LOGGED_IN` truthy thì cho qua; ngược lại `savePointsDraft()` rồi `openAuthModal("/tich-diem")`, trả `false` (`evidence/pretty/tich-diem__script4.js:8-13`). Sau đăng nhập thành công modal được đóng và trang `window.location.reload()`; draft được khôi phục rồi sinh lại link bằng tracking của buyer vừa đăng nhập (`evidence/pretty/tich-diem__script5.js:351-355`; `evidence/pretty/tich-diem__script4.js:36-61,199-200`).

### 3.5. Nhận diện sàn, trích URL và validation

- `detectPlatform(text)` (`evidence/pretty/tich-diem__script4.js:373-402`): bỏ zero-width/bidi + trim + lowercase. Thứ tự ưu tiên: **ShopeeFood** nếu chứa `shopeefood.vn`, `shopeefood.shopee.vn`, `spf.shopee.vn`, `now.vn`, `now-food`; **TikTok** nếu chứa `tiktok.com`, `onelink.me` hoặc chuỗi chỉ gồm **18–20 chữ số**; **Lazada** nếu chứa `lazada.vn`; **Shopee** nếu chứa `shopee.vn`, `shp.ee`, `shope.ee`; còn lại `null`.
- `extractValidUrl(text,platform)` (`:404-444`): bỏ zero-width/bidi, trim; regex tách URL hoặc host/path theo sàn; TikTok 18–20 số được đổi thành `https://www.tiktok.com/view/product/{id}`; thêm `https://` nếu thiếu scheme; bỏ dấu câu dính cuối `.,!?:;)}]`. **[SL]** đây là bóc link từ text dán, không phải xác thực host đầy đủ; các kiểm tra dưới đây mới chặn thêm.
- Trong `searchLink` (`:875-914`):
  - Shopee: nếu URL chứa `?smtt=0` hoặc `smtt=0` → báo đây là link video, phải nhập link sản phẩm. Nếu bắt đầu `https://shopee.vn`/`http://shopee.vn`, **hoặc** chứa `shopee.vn` mà không chứa `s.shopee.vn` và không chứa `shp.ee` → báo phải dùng link sản phẩm từ ứng dụng Shopee. Cuối cùng bắt buộc chứa một trong `vn.shp.ee`, `s.shopee.vn`, `shopee.vn`. **[SL]** vì vậy không phải mọi dạng `shp.ee`/`shopee.vn` mà `detectPlatform` chấp nhận đều qua được bước này (ví dụ `shp.ee` không có `vn.` sẽ không khớp điều kiện cuối).
  - TikTok: phải chứa `tiktok` hoặc `onelink.me`.
  - Lazada: phải chứa `lazada.vn`.
  - ShopeeFood: phải chứa một trong `shopeefood.vn`, `shopeefood.shopee.vn`, `spf.shopee.vn`, `now.vn`, `now-food`.
  - Không có giới hạn độ dài input khi gọi `searchLink`; giới hạn 4096 chỉ áp khi đọc draft/cache. Không kiểm tra `response.ok`, không kiểm tra kiểu của từng field trước khi lưu; việc render dựa vào ép kiểu/safe URL. `[QS ghi chú nhỏ]` `showError` nội suy `cleanMsg` từ `data.error` bằng `innerHTML` sau khi chỉ bỏ vài emoji/khoảng trắng; khác với `options.error` được `escapePointsHtml` (`:741-758,794`).

### 3.6. Polling/timer

- **Không có polling API định kỳ** trên trang; request sinh do người dùng/auto-convert/khôi phục/auth.
- Debounce auto từ input: mặc định **300 ms** (`checkAndAutoConvert`, gọi từ `handleUrlInput` tại `:489-533`). Sau khi tải, `lastCheckedVal` được đồng bộ theo draft/cache/input để tránh bắn lại oan (`:56,178,235,947`).
- **Watcher dự phòng toàn cục**: `setInterval(...,400)` luôn chạy; bỏ qua khi `isSearching`; đọc `#linkInput.value.trim()`, nếu khác `lastCheckedVal` thì cập nhật nút và khi có URL hợp lệ khác `lastSearchedUrl` gọi `checkAndAutoConvert(val,200)` (`:671-687`). Đây là để bắt dán từ context menu bàn phím Android không phát `input/paste`.
- **Watcher riêng Android WebView**: chỉ bật khi UA chứa `GanmaApp`. Khi input focus, `setInterval(...,300)` so giá trị; đổi thì cập nhật nút + `checkAndAutoConvert(v,300)`. Blur dừng sau 500 ms; `attach` tự thử lại sau 300 ms nếu chưa có `#linkInput` (`:535-587`).
- Nút Dán từ clipboard hẹn search sau **50 ms**; shared URL đang chờ trong `pendingSharedUrl` được chạy lại sau **0 ms** ở `finally` (`:641-643,956-960`).
- Timer UI: toast lỗi Dev và toast thường giữ **2500 ms** rồi fade **300 ms** trước khi xoá (`:348-371`). Auth có cooldown OTP 60 s tick 1 s, chuyển tab sau reset 1500 ms, ẩn modal sau 320 ms (mục 4).
- `[QS ngoài phạm vi nghiệp vụ]` shared `app_transitions` có prefetch/fade timer và đăng ký FCM trễ 1200 ms; xem mục 9.

## 4. Auth dùng chung của `/tich-diem` và `/doi-qua`

### 4.1. Endpoint

| Method + URL | Trigger [QS] | Request | Field response được đọc [SL] | Bằng chứng |
|---|---|---|---|---|
| `GET /auth/login/google?next=<path>` | Link Google trong modal auth (`next=%2Ftich-diem` hoặc `%2Fdoi-qua`); trên web bình thường là điều hướng; có thể bị `app_transitions` bắt để dùng native | Query `next` = đường dẫn nội bộ đã `encodeURIComponent` | Không đọc bằng JS tại đây; server tự redirect/đặt session | `evidence/pretty/tich-diem__script5.js:31-36`; `evidence/pages/doi-qua.html:613,722-736` |
| `GET /auth/login/apple?next=<path>` | Link Apple (CSS chỉ hiện trên thiết bị Apple) | Query `next` tương tự | Tương tự | `evidence/pretty/tich-diem__script5.js:34-35`; `evidence/pages/doi-qua.html:622` |
| `POST /auth/send-otp` | `sendOtp(type)` khi bấm “Lấy mã” đăng ký (`type="reg"`) hoặc quên mật khẩu (`type="forgot"`) | JSON `{email, type}`; `email` đã trim; header JSON | `res.ok && data.success` để vào cooldown; khi thành công hiện `data.message`; thất bại hiện `data.error || data.message || fallback`. JSON parse lỗi dùng `res.status` trong thông báo | `evidence/pretty/tich-diem__script5.js:224-280`; raw `/doi-qua`: `evidence/pages/doi-qua.html:902-959` |
| `POST /auth/reset-password` | Submit form quên mật khẩu | JSON `{email, otp, new_password}` | `data.success`; thành công hiện `data.message` rồi sau 1500 ms về tab đăng nhập; thất bại `data.error`. Không kiểm `res.ok` | `evidence/pretty/tich-diem__script5.js:282-308`; raw `/doi-qua`: `:960-984` |
| `POST /auth/login` | Submit form đăng nhập email | JSON `{email, password}` | `data.success` → đóng modal, lưu draft nếu có hàm, `location.reload()`; ngược lại `data.error` | `evidence/pretty/tich-diem__script5.js:319-362`; raw `/doi-qua`: `:996-1038` |
| `POST /auth/register` | Submit form đăng ký email + OTP | JSON `{email, password, otp}` | Như `/auth/login` | cùng dòng trên |

### 4.2. Validation auth [QS]

- `openAuthModal(nextUrl)`: chỉ chấp nhận chuỗi bắt đầu `/` và không bắt đầu `//`; nếu không hợp lệ dùng mặc định `/tich-diem` hoặc `/doi-qua`; gán lại `href` hai nút OAuth với `encodeURIComponent(nextUrl)`; xoá thông báo cũ, khoá scroll, focus nút đóng. Trước khi mở gọi `savePointsDraft` nếu hàm tồn tại (chỉ có ở `/tich-diem`) (`evidence/pretty/tich-diem__script5.js:16-46`).
- Email: `trim()`, bắt buộc khớp `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` ở gửi OTP, quên mật khẩu, đăng nhập/đăng ký (`:228-230,283-289,320-328`).
- Mật khẩu đăng ký (cả lúc gửi OTP đăng ký): phải khớp ô nhập lại và khớp `/^(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{6,}$/` — ít nhất 1 chữ hoa, 1 chữ số, 1 ký tự không phải chữ-số (lớp `\W_` gồm cả `_`), tổng từ 6 ký tự (`:232-237,330-334`).
- Đặt lại mật khẩu: bắt buộc đủ `email`, `otp`, `new_password`, `confirm`; email hợp lệ; hai mật khẩu khớp. **Không** áp regex độ mạnh cho mật khẩu mới tại `submitResetPw` (`:282-297`).
- Đăng nhập: bắt buộc email hợp lệ và mật khẩu khác rỗng. Đăng ký: thêm kiểm tra độ mạnh, khớp nhắc lại, và bắt buộc `reg-otp` khác rỗng (`:319-341`).
- `sendOtp`: chặn gửi lại nếu `otpCooldowns[type] > 0`; khi API trả `res.ok && data.success` đặt cooldown **60**, tick `setInterval(...,1000)` giảm tới 0, cập nhật chữ nút `60s…` rồi trả “Lấy mã”/enable. Lỗi/parse lỗi reset nút. Cooldown là biến bộ nhớ, mất khi reload (`:224-280`).
- Response JSON parse lỗi khi gửi OTP được bắt và tạo thông báo có HTTP status; các API auth khác không kiểm `res.ok`, chỉ đọc `data.success` (lỗi HTTP không phải JSON có thể nhảy vào catch “Lỗi kết nối”). 
- Giao diện modal: backdrop chỉ đóng bằng click chuột trái/primary, nhấn và nhả cùng trên backdrop, di chuyển không quá 8 px; Escape đóng; Tab bị trap vòng trong modal; iOS WebView (iPhone/iPad/iPod + AppleWebKit + không Safari) bấm Google bị chặn để cảnh báo mở Safari trừ khi có `Capacitor.Plugins.GanmaGoogleAuth` (`evidence/pretty/tich-diem__script5.js:48-78,364-403`).
- BFCache/iOS: `pagehide` khi modal đang mở đặt cờ và đóng modal; `pageshow` với `event.persisted` + cờ → reload trang (`:110-126`).

## 5. `/doi-qua` — đổi quà & rút tiền

### 5.1. Mục đích và bằng chứng snapshot

- **[QS]** Tiêu đề “Đổi quà & Rút tiền - Ganma”; header và nội dung khách: “Đăng nhập tài khoản để kiểm tra số dư điểm thưởng, đổi thẻ cào điện thoại và rút tiền về tài khoản ngân hàng!” (`evidence/pages/doi-qua.html:11,243,249-267`).
- **[QS]** Bản chụp `/doi-qua` ngày 200 là **trang khách**. Ngoài CSS/HTML khung, chỉ có hai inline script: script UA/safe-area `:12-30` và toàn bộ script auth `:706-1066`; external duy nhất là `app_transitions.js` `:35`. Không có script tải số dư, danh sách quà, lịch sử đổi/rút, form ngân hàng, mã giao dịch hay bất kỳ `fetch` nghiệp vụ nào trong HTML thô.
- **[QS]** Không có dữ liệu nghiệp vụ nhúng ban đầu: không có biến `IS_LOGGED_IN`, số dư, mảng quà, API endpoint ngoài auth. CTA duy nhất là nút “Đăng nhập tài khoản” gọi `openAuthModal('/doi-qua')` (`:263-265`). Hai link tĩnh “Chính sách bảo mật” `/chinh-sach-bao-mat` và “Điều khoản dịch vụ” `/dieu-khoan-dich-vu` (`:270-291`). Header quay lại `/` (`:238`).
- **[SL]** Giao diện người đã đăng nhập được server render sau khi auth (hoặc tải bằng cơ chế không xuất hiện trong snapshot); không thể suy ra số dư, đơn vị điểm, mệnh giá quà, ngưỡng/ phí rút, trạng thái đơn, endpoint đổi/rút từ bằng chứng hiện có. Không được bịa schema cho phần này.

### 5.2. Endpoint và luồng

- Luồng khách: bấm CTA → mở bottom-sheet auth → Google/Apple điều hướng tới `GET /auth/login/google?next=%2Fdoi-qua` hoặc `GET /auth/login/apple?next=%2Fdoi-qua`; hoặc email dùng chung 4 API `POST /auth/send-otp`, `POST /auth/register`, `POST /auth/login`, `POST /auth/reset-password` tại mục 4.1. Sau đăng nhập thành công nhánh email gọi `location.reload()` để server trả giao diện phù hợp (`evidence/pages/doi-qua.html:613,622,777-820,1023-1035`). Script auth ở đây có fallback `nextUrl` mặc định `"/doi-qua"` (`:722-725`) và gọi `savePointsDraft()` có điều kiện `typeof === "function"`; trang này không định nghĩa hàm đó nên thực tế là no-op.
- Thành công sau redirect OAuth hoặc state người dùng đăng nhập: **không có bằng chứng quan sát**. `app_transitions` vẫn chạy các endpoint nền ở mục 9 như mọi trang.
- Không có local/session storage riêng của `/doi-qua`; không đặt timer tải dữ liệu. Timer auth dùng cùng logic mục 4: ẩn modal 320 ms, OTP cooldown 60×1000 ms, reset password chuyển tab 1500 ms, `pageshow` reload khi bfcache. Shared runtime chỉ thêm storage/API nền ở mục 9.

## 6. `/ma30` — voucher Shopee 30%

### 6.1. Mục đích, DOM và state ban đầu [QS]

- Tiêu đề “Mã 30% x Shopee — Ganma.vn”; hướng dẫn: bấm “Mở link lấy mã ngay” để mở ưu đãi trong ứng dụng Shopee, lưu mã và mua/áp voucher; có chip nhóm Zalo hỗ trợ (`evidence/pages/ma30.html:13,274,281-295`).
- Nút `#claim-link-btn` ban đầu **disabled**, class `is-disabled`, `aria-disabled="true"`, icon ⏳ + chữ “Tạm hết mã”; `#claim-error` ẩn; `#voucher-area` `display:none` (`:296-307`).
- Biến module inline: `hardOff=false`, `soldOutAll=true`, `hasLink=true`, `backHours=""`, `isClaiming=false`, `claimResetTimer=null` (`:310-316`). Vì `soldOutAll` khởi tạo `true`, nút bị khoá cho tới khi có response voucher hợp lệ gọi callback; `hasLink=true` ban đầu chỉ có ý nghĩa sau khi bỏ điều kiện sold-out.
- Script nạp `VoucherCard.init('/ma30/vouchers', onVoucherData)` ngay cuối trang (`:418`); `VoucherCard` là IIFE toàn cục export `{init,load,render,escapeHtml,showAppModal}` (`evidence/pretty/shared_voucher_card.js:1-6,561-577`).

### 6.2. Endpoint nghiệp vụ

#### `GET /ma30/vouchers` — do `VoucherCard` gọi [QS request; SL response]

- Lần gọi đầu ngay khi `init`: nếu `document.readyState === "loading"` thì chờ `DOMContentLoaded`, ngược lại gọi `start()`; `start()` gọi `loadNotificationPreference(endpoint)`, `load(endpoint,onChange)`, rồi đặt `setInterval(load,30000)` (`evidence/pretty/shared_voucher_card.js:3,549-575`).
- `fetch(endpoint)` không có options: method GET, credentials mặc định `same-origin`, không `cache` chỉ định, không timeout/abort (`:549-560`). Response không `ok` → trả `null`, không render; lỗi mạng bị `.catch(function(){})` nuốt (`:552-559`).
- Khi parse được `d` truthy → `render(d.vouchers || [], onChange, d.hours, d)` (`:557`). Dữ liệu không được cache qua localStorage.

**Field cấp ngoài cùng được code đọc [SL]:**

| Field | Cách đọc |
|---|---|
| `vouchers` | Mảng voucher; thiếu/falsy → `[]`. Được truyền vào `render` và `onVoucherData`. |
| `hours` | Chuỗi lịch thêm lượt (ví dụ dạng chứa các giờ `8h`, `12h`… theo regex tại `:374-407`); thiếu/falsy → `""`. Dùng hiển thị ghi chú và tính đếm ngược/auto reload. |
| `disabled` | Callback `/ma30`: `hardOff = !!data.disabled` (`evidence/pages/ma30.html:374,418`). Truthy → nút luôn “Tạm hết mã”. |
| `has_link` | Chỉ cập nhật `hasLink` nếu `typeof data.has_link === "boolean"`; không có thì giữ giá trị trước đó (`:376`). `false` → disable, nhãn “Đang cập nhật link lấy mã”. |

**Field của từng phần tử `v` trong `vouchers` mà `VoucherCard` / callback đọc [SL]:**

| Field | Cách đọc / điều kiện |
|---|---|
| `confirmed_available` | Chỉ callback `/ma30` đọc: `soldOutAll = !vouchers.some(v => v.confirmed_available === true)` — phải **boolean đúng `true`** mới coi là còn mã để bật nút claim (`evidence/pages/ma30.html:377`). |
| `sold_out` | `VoucherCard.cardHtml`: nếu là boolean thì quyết định nhãn “Tạm hết”/class `vc-card-out`; không phải boolean thì fallback theo thanh phần trăm (`evidence/pretty/shared_voucher_card.js:436-438,482-497`). **[SL]** đây là field khác với `confirmed_available`; một thẻ có thể “Còn mã” theo `sold_out` nhưng nút claim bị khoá theo `confirmed_available`, hoặc ngược lại. |
| `percent_left` | Nếu `typeof === "number"`: vẽ thanh đã dùng `100 - percent_left`, hiện “Đã dùng …%”; fallback coi sold-out khi `percent_left <= 0` (`:437-438,453-463`). |
| `expiry` | Chuỗi ngày/ISO dự kiến; `new Date(expiry)` hợp lệ mới hiện. Tính `Math.ceil((end-now)/86400000)`: `<=0` “Hết hạn hôm nay”, `1` “Sắp hết hạn: Còn 1 ngày”, `<=7` “Còn n ngày”, còn lại “HSD ” + ngày vi-VN (`:287-296,439,449-450`). |
| `title` | Tên voucher; `formatVoucherTitle` rút gọn mẫu “tối đa …” → “Giảm tối đa …”, hoặc “giảm 50k” → viết thường; nếu không khớp giữ nguyên (`:321-334,479,492`). |
| `subtitle` | Chuẩn hoá “đơn tối thiểu” → “Đơn từ”, chuẩn hoá `K`/`TR` sang `k`/`tr`; rỗng thì không render (`:335-341,499`). |
| `discount_pct` | Nếu truthy dùng làm số giảm + đơn vị `%`; không có thì parse từ `title` hoặc `code` (`:297-320,342-363`). |
| `code` | Dùng fallback để đoán số giảm nếu title không parse được: regex tìm cặp số 20/22/25/15/30 → `%` (`:306-314`). |
| `ticket_label` | Nhãn trên vé thương hiệu; thiếu mặc định “VOUCHER” (`:358-360`). |
| `platform` | Logo fallback qua map `LOGOS[...]`, nhưng map trong bundle là `{}` nên thực tế không có logo dự phòng; còn dùng để xét `isShopee` gián tiếp qua `brand`/`logo` (`:364-367,468`). |
| `logo`, `brand` | `isShopee = !v.logo || (v.brand||"").toUpperCase()==="SHOPEE"`. Nếu có logo hoặc brand khác SHOPEE: hiện `<img src=v.logo>` (nếu có) + tên `brand` (escape, đổi `\n` thành `<br>`); nếu không có logo hoặc brand SHOPEE: vẽ vé chữ “GIẢM”, số `discount_pct`/parse title-code, nhãn `ticket_label` (`:342-367,467-478`). |

> `[SL phạm vi]` Bốn field `confirmed_available`, `disabled`, `has_link`, `hours` là hợp đồng phía trang `/ma30`; các field còn lại là hợp đồng render của `VoucherCard`. Ngoài các key trên, code không đọc key nào khác của response này.

#### `POST /ma30/api/get-link` [QS request; SL response]

- Chỉ gọi khi click nút claim đang enabled (`evidence/pages/ma30.html:381-409`; pretty: `evidence/pretty/ma30__script4.js:75-105`).
- `fetch('/ma30/api/get-link', {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'}, body:'{}'})` — body JSON rỗng literal `"{}"`, không gửi query/field nào.
- Response parse `res.json().catch(()=>null)`. Thành công khi và chỉ khi `res.ok && d && d.success && d.link` truthy (`ma30__script4.js:91-97`). Field đọc: `success`, `link`, `error`.
- Thành công: đặt `claimResetTimer=setTimeout(resetClaimState,5000)` rồi gán `window.location.href=d.link` (điều hướng cùng tab; client **không** kiểm tra scheme/host của `link`) (`:94-97`). Thất bại: `resetClaimState()`, hiện `d.error` nếu có, nếu không fallback “Không mở được link lúc này, vui lòng thử lại.” (`:99-100`). Lỗi mạng/JSON → reset + “Kết nối không ổn định, vui lòng thử lại.” (`:101-104`).

#### Endpoint thông báo của `VoucherCard` khi ở `/ma30`

- `[QS]` `loadNotificationPreference` lấy prefix `endpoint.split("/")[1]` = `ma30`, map sang `notificationPlatform="ma30"`; chỉ khi `isGanmaApp()` (`/GanmaApp/.test(UA)` hoặc có `window.AndroidStatusBar`) mới gọi API, ngoài app vẫn có `notificationPlatform` nên vẫn dựng nút gạt (`shared_voucher_card.js:7-9,143-158,247-281`).
- `GET /api/notifications/voucher-preference?platform=ma30` — credentials `same-origin`, `cache:"no-store"`; đọc `d.enabled === true`, lỗi/!ok coi `false`. Gọi nền lúc khởi động nếu là app (`:261-280`).
- `POST /api/notifications/voucher-preference` — JSON `{platform:"ma30", enabled:boolean}` (đảo trạng thái hiện tại), credentials same-origin. Đọc `data.success`, `data.error`, `data.enabled===true`; yêu cầu `response.ok && data.success`. Status 401 hoặc `data.error` khớp `/đăng nhập/i` → modal đăng nhập; lỗi khác alert (`:221-245`).
- Trước khi bật trong app, gọi thêm:
  - iOS (UA iPhone/iPad/iPod): kiểm tra plugin `Capacitor.Plugins.GanmaPush.getToken`; `GET /api/notifications/voucher-preference?platform=ma30` same-origin no-store chỉ để xem status 401/ok; xin token native (`getToken({requestPermission:true})`); `POST /api/notifications/register-device` JSON `{fcm_token: token, platform:"ios"}`, same-origin, cần `response.ok && result.success` (`:176-204`). Không gửi `device_id` ở đường này.
  - Android: nếu có `AndroidStatusBar.getFcmToken`, lấy token; `POST /api/notifications/register-device` JSON `{fcm_token: token, platform:"android"}`, same-origin, cần `ok && success`; token rỗng → lỗi (`:205-220`). Không gọi route đăng ký này khi tắt thông báo (`enabled=false`).
- Khi không phải app: click công tắc chỉ mở modal “tải app”, nút `/tai-app`; không POST gì (`:89-112,167-171`). Khi app kiểm tra hội thoại đăng nhập thất bại: nếu có `window.openAuthModal` và `#authModal` thì gọi, ngược lại chuyển `/?login=1&next=<encodeURIComponent(pathname+search)>`; ma30 raw không thấy `#authModal` nên **[SL]** nhiều khả năng đi fallback về trang chủ (`:113-142`).

### 6.3. State và luồng nút claim

- Biến toàn cục trang như mục 6.1; ngoài ra closure `VoucherCard`: `REFRESH_MS=30000`, `notificationPlatform`, `notificationEnabled`, `notificationBusy`, `activeEndpoint`, `activeOnChange`, `activeHours`, `countdownTimer`, `lastAutoReloadSec`, `SOLD_OUT_LEFT=0`. Không dùng localStorage/sessionStorage/cookie riêng (`shared_voucher_card.js:3-6,368-373`; toàn bộ file không có hai API storage).
- `refreshClaimBtn()` không làm gì nếu `isClaiming`; tính `disabled = hardOff || soldOutAll || !hasLink`, đồng bộ `btn.disabled`, class `is-disabled`, `aria-disabled`, gỡ `is-loading` (`ma30__script4.js:39-63`).
- Nhãn theo ưu tiên: `hardOff` → “Tạm hết mã”; else `!hasLink` → “Đang cập nhật link lấy mã”; else `!soldOutAll` → nút enabled “Mở link lấy mã ngay”; else có `backHours` → “Tạm hết mã — quay lại lúc {hours}”; else “Tạm hết mã” (`:39-62`). `backHours` luôn đồng bộ từ `d.hours||""`.
- `onVoucherData(n,vouchers,hours,data)` cập nhật `hardOff`, `backHours`, `hasLink` (chỉ nếu boolean), rồi tính lại `soldOutAll` theo `confirmed_available===true` và refresh nút (`:65-73`; raw `ma30.html:373-379`). **[SL]** kể cả khi mảng rỗng hoặc toàn voucher hết, `notificationPlatform="ma30"` làm `VoucherCard.render` vẫn hiện `#voucher-area` với công tắc thông báo/ghi chú thay vì ẩn hoàn toàn (`shared_voucher_card.js:519-537`).
- Click claim: guard chống double submit (`isClaiming || disabled || class is-disabled`); đặt `isClaiming=true`, ẩn lỗi cũ, disable, thêm `is-loading`, aria true, nội dung spinner “Đang mở ưu đãi…” → POST get-link → redirect/reset/error như trên. Trong lúc chờ, các lần refresh voucher gọi `onVoucherData` nhưng `refreshClaimBtn` return sớm vì `isClaiming`; state nền vẫn được cập nhật cho lần refresh sau (`ma30__script4.js:75-104,39-47`).
- `resetClaimState()` clear `claimResetTimer` nếu có, đặt `isClaiming=false`, gọi `refreshClaimBtn()` (`:30-37`). Ngoài timer 5 s sau thành công, `pageshow` reset nếu đang claim (quay lại từ trang Shopee); `visibilitychange` khi tab hiện lại, đang claim và có timer cũng reset (khi rời tab rồi quay lại) (`:107-112`).

### 6.4. Timer, polling, đếm ngược

- **Polling voucher**: `setInterval(load('/ma30/vouchers',...),30000)` sau lần tải đầu; không backoff, không dừng khi tab ẩn. Mỗi response hợp lệ đều gọi `render` và callback, kể cả dữ liệu không đổi (khác `/ma-giam-gia`).
- **Đếm ngược**: `render` tạo `countdownTimer=setInterval(updateCountdowns,1000)` một lần duy nhất nếu chưa có; chỉ có phần tử `.vc-next-slot` cho card đang sold-out **và** `hours` parse được mới hiển thị đếm ngược (`shared_voucher_card.js:414-448,539-546`). `getNextSlotInfo(hoursStr)` (`:374-407`): regex `\b\d{1,2}(?=[hH:]|\b)` lấy mọi số 1–2 chữ số, giữ số `0..23`, loại trùng, sort tăng; chọn giờ đầu tiên có `giờ*3600 > giây hiện tại` trong ngày, nếu không còn thì lấy giờ nhỏ nhất cộng sang ngày mai; `diffSec=floor((target-now)/1000)`. `formatCountdown` trả `h:mm:ss` (`:408-413`).
- **Auto reload tại mốc 0 giây**: khi `next.diffSec===0 && activeEndpoint`, nếu `nowSec-lastAutoReloadSec >= 5` thì cập nhật mốc và gọi ngay `load(activeEndpoint,activeOnChange)` (`:428-433`). `lastAutoReloadSec` khởi tạo 0; giới hạn 5 s tránh gọi liên tiếp trong cùng giây. Nếu API tại mốc đó thành công và trả trạng thái mới thì callback/refresh lần nữa; nếu lỗi, timer 1 s tiếp tục thử lại theo điều kiện ≥5 s (cho tới khi dữ liệu mới hoặc giờ qua).
- **Claim**: `setTimeout(resetClaimState,5000)` chỉ sau khi POST thành công, trước khi điều hướng; reset cũng được kích hoạt bởi `pageshow`/`visibilitychange` như trên. Không có timer kiểm tra trạng thái link thay cho POST.

## 7. `/ma-giam-gia` — danh mục mã giảm giá

### 7.1. Mục đích và dữ liệu nhúng [QS]

- Trang có tiêu đề “Mã Giảm Giá — Ganma.vn”; heading “🎁 Ưu đãi đang có HOT”; cuối trang là mẹo mua ghép đơn link `/meo`. Chỉ có CSS/JS tại `evidence/pages/ma-giam-gia.html:8,376-381`.
- **[QS]** Dữ liệu hiển thị ban đầu tồn tại ở **hai nơi cùng giá trị**: HTML server render trong `#voucherList` với 4 thẻ `<a class="ticket" data-cat="shopee">` (`evidence/pages/ma-giam-gia.html:379`) và literal `currentItems` trong script (`:388`; format `evidence/pretty/ma-giam-gia__script3.js:2-52`):

| # | href | theme / stub | tiêu đề, điều kiện, ghi chú |
|---|---|---|---|
| 1 | `/yt?pick=22&cap=100k` (source lưu `\u0026`, HTML attr là `&amp;`) | `yt`; GIẢM `22` `%`; tag `VOUCHER` | Giảm tối đa 100k — Đơn từ 150k — note rỗng |
| 2 | `/yt?pick=22&cap=3tr` | `yt`; GIẢM `22` `%`; tag `VOUCHER` | Giảm tối đa 3tr — Đơn từ 500k — note rỗng |
| 3 | `/ma30` | `ma30`; GIẢM `30` `%`; tag `VOUCHER` | Giảm tối đa 50k — Đơn tối thiểu 0đ — note rỗng |
| 4 | `/fb` | `fb`; GIẢM `24` `%`; tag `Ngành thời trang` | Giảm tối đa 200k — Đơn từ 50k — ghi chú “Chỉ áp dụng ngành thời trang” |

- Mỗi item có các key: `href`, `category`, `theme`, `stub_top`, `stub_num`, `stub_unit`, `stub_tag`, `title`, `subtitle`, `note`.
- **[QS]** CSS có định nghĩa `.filter-bar`/`.fpill` và JS có `bindFilters()` tìm `#filterBar`, nhưng HTML chụp được **không có** phần tử `id="filterBar"` hay `data-filter` nào trong body; `bindFilters` kiểm tra `if (!bar) return` nên no-op. Vì vậy trong snapshot chỉ thấy 4 vé, không thấy thanh lọc; không suy diễn thêm danh mục ngoài `shopee`. `[SL]` nếu server khác chèn `#filterBar` sau này thì code sẵn sàng lọc client theo `data-filter` mặc định `"all"`.
- Head chỉ có script màu thanh trạng thái Android; không có state đăng nhập hay dữ liệu người dùng.

### 7.2. Endpoint `GET /ma-giam-gia/api/vouchers` [QS request; SL response]

- `refreshVouchers()` gọi `fetch('/ma-giam-gia/api/vouchers', {cache:'no-store'})` — method GET mặc định, credentials mặc định same-origin, không header/body/query (`evidence/pages/ma-giam-gia.html:449-462`; `evidence/pretty/ma-giam-gia__script3.js:118-131`).
- `!res.ok` → return im lặng, giữ nguyên UI cũ. `await res.json()` có thể throw, bắt bởi `catch(_){}` cũng im lặng. Không có `AbortController`, không có trạng thái loading/error.
- Chỉ chấp nhận cập nhật khi `data && data.success && Array.isArray(data.vouchers)` (`:454`). Field đọc: `success`, `vouchers`; không đọc `error`/`message`.
- So sánh chuỗi `JSON.stringify(data.vouchers)` với `JSON.stringify(currentItems)`; chỉ khi khác mới gán `currentItems=data.vouchers` và gọi `renderList(currentItems)` (`:455-459`). **[SL]** cùng nội dung nhưng khác thứ tự cũng bị coi là khác; ngược lại response giống hệt thì không đụng DOM, giữ nguyên cuộn/focus.
- Mỗi phần tử `v` trong mảng được `renderList` đọc các key cùng tên với literal khởi tạo: `href`, `category`, `theme`, `stub_top`, `stub_num`, `stub_unit`, `stub_tag`, `title`, `subtitle`, `note` (`:54-99`). Không validate kiểu từng key ngoài `Array.isArray(vouchers)`; tất cả giá trị chèn vào HTML đều qua `esc()` (escape `& < > " '`), riêng `stub_num` dài ≥4 thêm class `stub-num-text`, ≥3 thêm `stub-num-sm`. `stub_unit`, `subtitle`, `note` rỗng/falsy thì bỏ phần tử tương ứng. Mảng rỗng → thay bằng `.empty-state` “Hiện chưa có mã giảm giá nào đang mở / Vui lòng quay lại sau ít phút nhé!”.

### 7.3. State, lọc và luồng

- Closure có `activeFilter="all"`, `currentItems` = mảng nhúng. Không localStorage/sessionStorage/cookie riêng (`ma-giam-gia__script3.js:1-52`).
- `bindFilters()` gắn click cho các `.fpill` đang có trong `#filterBar`: đặt `activeFilter=btn.data-filter||"all"`, đổi class `active`, rồi duyệt `.ticket` trong `#voucherList`, thêm/bỏ class `hidden` theo `activeFilter==="all" || data-cat===activeFilter`. Không gọi API, không đổi URL. Với snapshot không có nút lọc thì `activeFilter` luôn `"all"` (`:101-116`; raw `:432-447`).
- `renderList` tính lại `hidden` ngay khi dựng HTML theo `activeFilter` hiện tại nên lựa chọn lọc (nếu có UI) không bị mất sau refresh (`:71-99`).
- Mỗi vé là link điều hướng bình thường: vé `/yt?...` sang trang chọn mã YouTube, `/ma30` sang mục 6, `/fb` sang luồng Facebook; bản thân `/ma-giam-gia` không phát request lấy mã hay chuyển đổi (`evidence/pages/ma-giam-gia.html:379`; `ma-giam-gia__script3.js:79-96`). Shared `app_transitions` có thể prefetch các link nội bộ này khi hover/chạm (mục 9).

### 7.4. Polling/timer

- Cuối IIFE: `bindFilters(); setInterval(refreshVouchers,30000);` (`evidence/pretty/ma-giam-gia__script3.js:133-135`; raw `:464-466`). **[QS]** không gọi `refreshVouchers()` ngay lập tức: dữ liệu SSR/`currentItems` được hiển thị ít nhất tới tick 30 s đầu.
- Chỉ một interval duy nhất, không lưu id/không clear, không chống chồng request nếu mạng chậm hơn 30 s. Không timer debounce/đếm ngược nào khác. Timer nền của shared runtime không thuộc trang.

## 8. `/lich-su-gia` — tra cứu biến động giá Shopee

### 8.1. Mục đích, dữ liệu ban đầu [QS]

- SEO title/description: tra cứu lịch sử giá sản phẩm Shopee, xem mức giá thấp nhất/cao nhất, phát hiện tăng giá ảo trước sale (`evidence/pages/lich-su-gia.html:8,18,739-740`).
- Form `#form`: input text `#url` `required`, `maxlength="2048"`, placeholder `https://vn.shp.ee/...`, autocomplete off; sự kiện `oninput="handleUrlInput()"`, `onpaste` gọi lại sau 50 ms, `onchange`, Enter/`submit` gọi `submitForm()` rồi chặn submit mặc định (`:742-766,748`). Nút `#input-action-btn` gọi `handleInputBtn()`. Select `#days` ẩn có 3 option `30`, `90` (selected mặc định), `180` (`:755-759`); ba nút `.chart-pill-tab` 30/90/180, mặc định 90 active (`:808-810`).
- `#result hidden`: thẻ ảnh/tên/giá, link `#product-open` target `_blank`, nút retry ẩn; 3 thẻ giá trị `#current-val`, `#peak-val`, `#bottom-val` ban đầu `--`; SVG `#chart` rỗng; tooltip ẩn. `#lookup-history hidden`; `#status` rỗng (`:767-831`).
- Không có dữ liệu sản phẩm/kết quả nhúng SSR. Script inline duy nhất chỉ đặt màu `AndroidStatusBar` thành `#D91E2A` (`evidence/pretty/lich-su-gia__script1.js:1-5`). Toàn bộ logic ở `price-history.js?v=33` (`evidence/pages/lich-su-gia.html:836`; hash tĩnh tại mục 0).

### 8.2. Endpoint thứ nhất: `GET /api/price-history?url=…&days=…` [QS request; SL response]

- Gọi trong submit handler `#form` khi **không** phải khôi phục cache (`evidence/pretty/shared_price_history.js:1127-1179`).
- URL tạo bằng `"/api/price-history?" + new URLSearchParams({url: rawUrl, days: daysVal})`; đây là query string được percent-encode chuẩn. `rawUrl` là link Shopee đã bóc/chuẩn hoá; `daysVal = #days.value || 90`, trên UI chỉ 30/90/180. Không header/body; GET mặc định; `signal=controller.signal` của `AbortController`.
- `[QS]` Timeout cứng **45000 ms** bằng `setTimeout(()=>controller.abort(),45000)` (`:1162-1164`); khi abort, `error.name==="AbortError"` → “Tra cứu quá lâu. Vui lòng thử lại.” (`:1276-1280`). Không dùng `credentials` tùy chỉnh, không gửi token thủ công.
- `data = await response.json()` không có try parse riêng; JSON hỏng rơi vào catch và hiện `error.message`. Nếu `!response.ok`: ném `Error(typeof data.detail === "string" ? data.detail : "Chưa tải được lịch sử giá. Vui lòng thử lại.")` (`:1175-1179`). Vì vậy với lỗi không-ok client kỳ vọng có thể có `detail` dạng chuỗi; không đọc `data.error` ở endpoint này.
- Nhánh thành công: `points=data.points`; nếu `!points || !points.length` → hiện `#status` “Chưa có dữ liệu lịch sử giá cho sản phẩm này trong khoảng thời gian đã chọn.”, return (không lưu history/cache, `#result` vẫn ẩn) (`:1184-1190`).

**Các field response được đọc [SL từ code]:**

| Field | Cách dùng / điều kiện |
|---|---|
| `points` | Mảng điểm giá. Mỗi phần tử được dùng `p.price` (số; `Math.min/max`, `toLocaleString`, định dạng tiền) và `p.date` (chuỗi ngày/ISO; `Date.parse` để định vị trục thời gian/tooltip/ngày nhãn, `day()` cắt phần trước `T` rồi đảo thành dd/mm/yyyy). `[QS]` đường live chỉ kiểm `!points || !points.length`; việc validate chặt `date` parse được, `price` finite `>0`, tối đa 730 điểm chỉ có ở `readLastResult` cho cache (`:136-147`). Min/max/last lấy trực tiếp từ mảng; giá “hiện tại”/“đáy”/“đỉnh” là `lastPrice/min/max` của các điểm trả về, không gọi API khác (`:414-423,1229-1262`). |
| `name` | Tên sản phẩm, gán `textContent`; thiếu/falsy → “Sản phẩm Shopee”; đồng thời làm alt ảnh (`:1213,1217`). |
| `image` | URL ảnh; chỉ gán `img.src` nếu `new URL(data.image).protocol === "https:"`; ảnh load lỗi thì ẩn, load xong mới hiện (`:1214-1227`). Không có placeholder bắt buộc. |
| `item_id` | Dùng làm khoá lịch sử: `String(data.item_id || url)`. Có thì dedupe history theo `item_id`; thiếu/falsy fallback URL đã gửi (`:94-106`). |
| `product_url` | Truyền vào `prepareProductLink(data.product_url || rawUrl, version)` để tạo link mở Shopee; thiếu thì dùng lại `rawUrl` (`:1264-1267`). |

**Các field thứ hai chỉ có trong object cache `LAST_RESULT_KEY.data`:** vì cache lưu nguyên `data`, khi khôi phục code chỉ đọc lại các field trên; không có schema riêng hay field bổ sung nào được đọc. Cache chấp nhận bất kỳ property phụ nào của `data` miễn JSON lưu được; các property đó không ảnh hưởng logic vẽ.

### 8.3. Endpoint thứ hai: `POST /api/price-history/convert` [QS request; SL response]

- Gọi bởi `prepareProductLink(url, version)` sau khi đã render kết quả, **kể cả kết quả khôi phục từ cache**, để tạo link mở sản phẩm trên Shopee; comment nêu không lưu link affiliate (`evidence/pretty/shared_price_history.js:1264-1267,181-225`). Cũng gọi lại khi bấm `#product-open-retry`.
- Request: `fetch("/api/price-history/convert", {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({url}), signal: controller.signal})`; không credentials tùy chỉnh, không timeout mặc định nhưng có `setTimeout(()=>controller.abort(),45000)` riêng (`:194-202`).
- Mỗi lần gọi abort `productLinkController` cũ; nếu `version` không còn khớp `requestVersion` (đã có lookup mới/hủy) hoặc controller không còn là controller hiện tại thì bỏ response/catch (`:182-184,203-204,212-213`). `cancelLookup()` abort cả request tìm giá và request tạo link, tăng `requestVersion`, enabled nút (`:226-235`).
- `data=await response.json()`. Thành công khi `response.ok && data.success`; nếu không ném `Error(data.error || "Chưa tạo được link Shopee. Vui lòng thử lại.")` (`:203-205`). Field đọc: `success` truthy, `error`, `link`.
- `new URL(data.link)` phải parse được, protocol đúng `https:` và không có username/password; **không giới hạn hostname** (có thể là host bất kỳ miễn https sạch auth). Hợp lệ → gắn `href`, bỏ `aria-disabled`, đổi chữ “Xem trên Shopee” (`:205-211`). Lỗi/không hợp lệ → ẩn link, hiện `#product-open-error` với `err.message`, hiện nút retry; `AbortError` → “Tạo link quá lâu. Vui lòng thử lại.”; retry chỉ chạy nếu `version===requestVersion` (`:212-224`). Link kết quả chỉ nằm ở DOM `href`, không ghi vào localStorage/history.
- Hai timeout 45 s gắn với hai AbortController độc lập (`activeController` cho lookup, `productLinkController` cho convert) và cùng được abort khi người dùng đổi input/hủy.

### 8.4. State máy khách và localStorage

**`ganma_price_lookup_history_v1` — lịch sử tra cứu, tối đa 5 dòng (`evidence/pretty/shared_price_history.js:31-122,94-109`)**

- Lưu `localStorage` dạng mảng JSON. Một dòng do `saveHistory(data,url,points)` tạo: `{itemId:String(data.item_id||url), url, name:data.name, image:data.image, price:points.at(-1).price, time:new Date().toISOString()}`. `url` là URL đã gửi lấy lịch sử; `price` là giá điểm cuối mảng trả về tại thời điểm tra; `time` là lúc lưu (về sau hiển thị `toLocaleString("vi-VN")`).
- `saveHistory` đọc lịch sử cũ, loại dòng trùng `itemId`, đưa dòng mới lên đầu, cắt còn 5 rồi ghi lại; lỗi storage bỏ qua. Chỉ gọi cho lookup mới thành công có `points.length>0`, không gọi khi khôi phục cache (`:1192-1193`).
- `readHistory()`: parse lỗi → `[]`; chỉ nhận value là Array; lọc `row && typeof row.url==="string" && typeof row.itemId==="string"` rồi `.slice(0,5)` (`:33-42`).
- `renderHistory()`: section ẩn nếu rỗng; chỉ hiện tối đa 2 dòng đầu, các dòng sau ẩn cho tới “Xem thêm (n-2)”; rỗng mà >2 mới hiện nút toggle; nút đổi thành “Ẩn bớt”. Mỗi dòng hiện ảnh chỉ khi `new URL(row.image)` là `https:` (ảnh lỗi tự ẩn), tên `row.name||"Sản phẩm Shopee"` bằng textContent, giá nếu `Number.isFinite(row.price)` định dạng VND, thời gian nếu `new Date(row.time)` hợp lệ. Nút “Xem lại” phát `CustomEvent("submit",{cancelable:true,detail:{historyUrl:row.url}})` trên `#form`; không tự gọi API trực tiếp mà đi qua submit handler (`:43-93`).
- Nút `#lookup-history-clear`: hỏi `confirm("Bạn có chắc chắn muốn xoá toàn bộ lịch sử tra cứu không?")`, đồng ý → `removeItem(HISTORY_KEY)`, `historyExpanded=false`, render lại; không xoá `LAST_RESULT_KEY` (`:114-121`). Nút toggle được gắn listener ngay khi script chạy (`:110-113`), `renderHistory()` gọi lúc khởi tạo script (`:122`).

**`ganma_price_last_result_v1` — ảnh chụp kết quả gần nhất, TTL 24 h (`:124-172,1192-1200`)**

- Lưu `localStorage` object `{at:Date.now(), url:rawUrl, days:Number(daysVal), data}` trong đó `data` là toàn bộ response JSON `/api/price-history`; chỉ ghi khi lookup mới thành công có `points`; lỗi quota bỏ qua. Không lưu link từ endpoint convert.
- `readLastResult()` loại (và `removeItem`) nếu: `at` không finite, `at > Date.now()`, tuổi `>= 24*60*60*1000`; `days` ép Number không thuộc `[30,90,180]`; `url` không phải string; `!data`; `data.points` không phải Array; mảng rỗng; dài `>730`; hoặc có phần tử không phải object/`p.date` không phải string/`Date.parse(p.date)` không finite/`p.price` không finite hoặc `<=0`. JSON parse lỗi trả `null` (không gỡ item trong catch) (`:126-156`).
- `restoreLastResult()` chỉ chạy khi có saved **và** `#url` đang rỗng; đặt `#days.value=String(saved.days)`, cập nhật class `.pill-tab` theo `data-val` (không đổi `.chart-pill-tab`), rồi phát submit với `detail:{historyUrl:saved.url,restored:saved}` (`:162-172`). `[QS]` markup hiện tại chỉ có `.chart-pill-tab`, nên class active của các nút có thể không được đồng bộ khi restore mặc dù giá trị `#days` và dữ liệu tra đúng.
- `forgetLastResult()` gỡ khoá; submit mới **không phải restored** gọi hàm này ngay từ đầu, nên mọi lần tra mới (kể cả lỗi/không có dữ liệu) đều xoá cache cũ trước khi fetch (`:1127-1136`). Restored không xoá/ghi đè cache.

**State bộ nhớ khác (`:173-180,392-403`)**

- `lastProductUrl=""` (URL của lookup gần nhất dùng cho đổi ngày), `autoTimer=null`, `activeController=null`, `productLinkController=null`, `requestVersion=0`, `lastInput=""`, `pendingKey=""`; `historyExpanded=false`; `toastTimer`; `activeChartPoints`, `chartXFn`, `chartYFn`, `chartLow`, `chartHigh`, `chartViewHeight`, `resetChartSelection`. Tất cả mất khi tải lại trang. Không sessionStorage/cookie riêng của trang; không có state đăng nhập.

### 8.5. Luồng chính

1. **Khởi tạo**: script IIFE chạy; gắn listener toggle/clear history, gọi `renderHistory()` ngay (`:110-122`); đăng ký listener `submit`; nếu UA chứa `GanmaApp` gắn watcher input; đến `DOMContentLoaded` gọi `restoreLastResult()` rồi `handleUrlInput()` (`:1292-1314`).
2. **Khôi phục cache**: nếu hợp lệ và input rỗng, đặt ngày rồi phát submit với `restored`; handler dùng `data=restored.data`, **không gọi** GET price-history; vẫn render đầy đủ, hiện thông báo “Kết quả đã lưu · Tra cứu lúc …”, rồi gọi POST convert lại link Shopee (`:1165-1200,1208-1211,1264-1267`). Không lưu history/cache lần nữa. Khi restored, handler không tự scroll xuống kết quả (`:1272-1275`).
3. **Nhập link**: `handleUrlInput()` nếu input có nội dung thì cố `extractValidShopeeUrl`; nếu trích được mà khác giá trị trim hiện tại thì thay input bằng URL đã chuẩn hoá; cập nhật nút Dán/Xoá. Nếu giá trị trùng `lastInput` thì dừng. Nếu đổi: clear `autoTimer`, `cancelLookup()` (tăng version, abort cả hai request, xoá `pendingKey`, enabled nút, trả lại HTML nút gốc), rồi nếu URL hợp lệ hẹn `autoTimer=setTimeout(submitForm,300)` (`:283-322,226-235`). `[SL]` mỗi ký tự sửa đều huỷ request cũ; chỉ chuỗi trích được là link Shopee mới tự tra.
4. **Dán bằng nút**: `handleInputBtn()` nếu input đang có chữ → `clearInput()` (clear timer auto, rỗng input, `lastInput=""`, cập nhật nút, focus). Nếu input rỗng → đọc clipboard qua `window.readClipboardUniversal` (ưu tiên native Android/Capacitor/fallback `navigator.clipboard.readText`) trong `try/catch`; có text không rỗng: điền URL trích được hoặc raw, cập nhật nút, `lastInput=input.value`, ẩn bàn phím, clear timer cũ, hẹn `submitForm` sau **50 ms**; clipboard rỗng/lỗi đọc → focus + toast 2600 ms (`:248-259,325-357`).
5. **Submit lookup** (`:1127-1290`):
   - `preventDefault`, clear debounce. `restored` và `savedUrl` lấy từ `event.detail` nếu có. Không restored → `forgetLastResult()`.
   - Chọn `rawUrl=savedUrl || input.value.trim()`. Nếu extract được URL hợp lệ thì dùng URL đó; nếu là người dùng nhập (không có savedUrl) thì ghi URL chuẩn hoá lại vào input và cập nhật nút.
   - `lookupKey=rawUrl+"|"+#days.value`. Nếu đang có `activeController` và `pendingKey===lookupKey` → return (chống gửi trùng cùng URL+kỳ hạn). Ngược lại `cancelLookup()`, `version=requestVersion`, `pendingKey=lookupKey`, `lastInput=input.value`, ẩn bàn phím, disable nút và đặt spinner “Đang tra cứu lịch sử giá…”, ẩn `#result`, xoá `#status`, tạo controller mới + hẹn abort 45 s.
   - Nếu restored → data từ object cache; nếu không → GET ở 8.2. Kiểm tra `version` sau mỗi await để bỏ kết quả cũ. Nếu `!response.ok` ném lỗi như trên.
   - Khi có response hợp lệ: `lastProductUrl=rawUrl`; `clearInput()` (rỗng ô input, reset `lastInput`, clear autoTimer); kiểm `points` rỗng như trên.
   - Không rỗng, không phải restored → `saveHistory(...)` + ghi `LAST_RESULT_KEY`. Render:
     - `#name=data.name||"Sản phẩm Shopee"`; ảnh https an toàn như bảng.
     - `prices=points.map(p=>p.price)`; `minPrice=Math.min`, `maxPrice=Math.max`, `lastPrice=points.at(-1).price`. `#product-price` = `Number(lastPrice).toLocaleString("vi-VN")+"đ"`.
     - `#chart-period-title` = `Biến động giá (${points.length} ngày)` — số **điểm dữ liệu**, không phải chênh lệch ngày lịch.
     - `#current-val` = tiền `lastPrice`; `#peak-val` = tiền `maxPrice`; `#bottom-val` = tiền `minPrice`. Không có field server riêng cho current/peak/bottom. Code xoá các node `#current-sub`, `#saving-sub`, `#eval-sub` nếu tồn tại.
     - `draw(points)` vẽ SVG; `#result.hidden=false`; gọi `prepareProductLink(data.product_url||rawUrl,version)` (POST convert); xoá status. Hẹn 100 ms sau cuộn mượt tới kết quả nếu không restored và version còn khớp.
   - `catch`: chỉ xử lý nếu version còn khớp; `clearInput()`, hiện `#status` lỗi (AbortError → “Tra cứu quá lâu…” ngược lại `error.message`). `finally`: clear timeout; chỉ khi version còn khớp mới xoá `activeController`, reset `pendingKey=""`, enabled nút và khôi phục HTML ban đầu.
6. **Đổi kỳ hạn** `selectDays(days)`: đặt `#days.value=String(days)`, bật/tắt class `active` cho mọi `.pill-tab, .chart-pill-tab` có `data-val` tương ứng. Nếu input đang có link → `submitForm()`; ngược lại nếu `lastProductUrl` khác rỗng → phát submit với `historyUrl:lastProductUrl` (tra lại sản phẩm gần nhất theo kỳ mới, không cần nhập lại link) (`:359-381`). `[SL]` sau lookup thành công input bị xoá nên thường đi nhánh `lastProductUrl`; đổi kỳ tạo request mới và xoá cache cũ (không restored). Nếu đang có request cùng key thì guard ở submit return; khác key thì abort request cũ.
7. **Vẽ và tương tác biểu đồ** (`:406-1124`): SVG thuần do client tạo, không dùng thư viện chart, không gọi API. Trục X định vị theo `Date.parse(p.date)`, trục Y theo `p.price` giữa low/high; vẽ đường, vùng gradient, nhãn ngày/giá, đánh dấu các điểm đổi giá/đầu/cuối/đỉnh/đáy; tooltip khi pointer move gần điểm theo khoảng cách X, hiện “Ngày dd/mm/yyyy” + tiền; `matchMedia("(max-width:600px)")` đổi chiều cao 280/330 khi breakpoint đổi và vẽ lại; tương tác pointer/touch/click ngoài, timeout ẩn tooltip. `window.drawPriceChart=draw` (`:398-403,1124`).
8. **Mở lại từ lịch sử**: nút “Xem lại” phát submit detail `historyUrl`; handler `savedUrl` đặt raw, `restored` không có nên xoá cache cũ, gọi GET mới cho URL lịch sử với `days` hiện tại; không cần input chứa URL. `lastProductUrl` được cập nhật khi response về (`:79-85,1135-1145,1166-1182`).
9. **Xem trên Shopee**: chỉ là `<a id="product-open">` được điền href bởi convert; target `_blank`, rel `noopener noreferrer` (`evidence/pages/lich-su-gia.html:781`). Retry gọi lại convert. Không ghi nhận click thành công hay chuyển điểm.

### 8.6. Trích link Shopee và validation

- `extractValidShopeeUrl(text)` (`evidence/pretty/shared_price_history.js:262-280`): nếu falsy → `null`; ép String, bỏ ký tự zero-width/bidi `U+200B..200D, U+FEFF, U+200E, U+200F`, trim. Regex 1 tìm `https?://` theo sau là ký tự không phải whitespace/quote/`< >` chứa một trong `shp.ee`, `s.shopee.vn`, `shopee.vn`; nếu không có thì regex 2 tìm chuỗi không scheme bắt đầu bằng host đó rồi `/…`. Nếu tìm thấy: trim, thêm `https://` khi thiếu scheme, chỉ bỏ dấu `)` `]` ở cuối. Không kiểm tra host chặt hơn substring, không giới hạn độ dài tại hàm này. Trả `null` nếu không match. Đây là hàm bóc link khỏi text dán; dùng cả cho auto, clipboard, submit, lookup lịch sử.
- `[QS]` Form input có HTML validation `required`, `maxlength=2048`, nhưng handler JS **không gọi `checkValidity()`/`reportValidity()`** trước khi tự lấy `input.value.trim()` và fetch. `submitForm()` dùng `form.requestSubmit()` nên các lần submit qua form (bấm nút/Enter, hoặc auto-submit sau debounce/clipboard khi ô input đang được ràng buộc bởi form) vẫn trải qua constraint validation gốc trước khi phát sự kiện `submit`. Handler không tự kiểm độ dài 2048 cho URL lấy từ nút dán (gán value bằng JS) hay `historyUrl`.
- Không có nhận diện sàn khác, không hỗ trợ link TikTok/Lazada ở trang này. Không so sánh `days` ở client trước khi gửi ngoài lấy từ select; cache restore mới kiểm `[30,90,180]`.
- Response live không được schema-check đầy đủ trước khi render: `data.points` chỉ kiểm truthy + length; nếu thiếu `name/image/item_id/product_url` có fallback tương ứng; nếu phần tử point sai kiểu có thể ném lỗi khi tính toán. Lỗi HTTP đọc `detail` nếu là string; convert đọc `error`.

### 8.7. Timer/polling

- **Không polling API**; chỉ:
  - debounce nhập liệu `autoTimer` **300 ms** khi URL hợp lệ thay đổi (`:306-322`); nút dán đặt **50 ms** (`:342-351`).
  - watcher bàn phím app khi UA chứa `GanmaApp`: focus `#url` tạo `setInterval(handleUrlInput,300)`; blur gọi `handleUrlInput()` một lần rồi `stop()` clear interval; `pagehide` clear (`:1292-1308`). Kết hợp debounce 300 ms khi giá trị đổi.
  - timeout hủy GET lookup **45 s** và POST convert **45 s**, mỗi timer `clearTimeout` trong finally; nút retry không tự hẹn giờ mà do người dùng.
  - toast ẩn sau **2600 ms** (`:248-258`); tooltip ẩn có timeout ngắn trong `resetChartSelection` (**150 ms** trước khi đặt `display:none`, chỉ UI) (`:1071-1090`); scroll kết quả trễ **100 ms** (`:1272-1275`).
  - không có interval tự refresh bảng giá, không websocket/EventSource.

## 9. Runtime dùng chung `app_transitions.js` trên cả năm trang

### 9.1. Endpoint được gọi/định nghĩa

| Method + URL | Điều kiện gọi [QS] | Request | Response/field đọc [QS/SL] | Bằng chứng |
|---|---|---|---|---|
| `POST /auth/logout` | Khi ai đó gọi `window.ganmaLogout(next)` / `promptLogout(next)` (không tự chạy lúc tải; các trang trong phạm vi không có nút đăng xuất) | Header `Accept: application/json`, `credentials:"same-origin"`, không body | Chỉ đọc `response.ok`; nếu không ok throw message. Thành công mới xoá storage ở 9.2, flush cookie native nếu có, `location.replace(next||"/")` với next nội bộ bắt đầu `/`, không `//`, không `\` | `evidence/pretty/shared_app_transitions.js:6-27,58-121` |
| `POST /api/auth/google-native` | (a) `handleGoogleLoginClick` khi có plugin iOS `GanmaGoogleAuth.signIn` hoặc `AndroidStatusBar.nativeGoogleLogin`; (b) Google One Tap trên web không phải app, trang chưa đăng nhập | JSON `{id_token, next, device_id}`; credentials same-origin; header JSON. `next` lấy từ query `next` của nút hoặc path hiện tại; `device_id` từ `syncDeviceId()` | Đọc `data.success`, `data.message`, `data.redirect`; thành công điều hướng `location.href=data.redirect||"/"` (native) hoặc reload sau 300 ms (One Tap). Native thành công còn `AndroidStatusBar.flushCookies()`, xoá session `reward_claim_checked`. Lỗi hiện message hoặc alert | `:1010-1118,1317-1340` |
| `POST /api/auth/apple-native` | Khi có `Capacitor.Plugins.GanmaAppleAuth.signIn` (iOS native) | JSON `{id_token, user:result.user||"", name:result.name||"", next, device_id}`; credentials same-origin; header JSON | Đọc `data.success`, `data.message`, `data.redirect`; thành công xoá session `reward_claim_checked`, `location.href=data.redirect||"/"` | `:1119-1206` |
| `POST /api/claim-app-reward` | Chỉ trong hàm nội bộ `checkTesterAppReward()` khi là app (`GanmaApp`/AndroidStatusBar), có `device_id`; **không tìm thấy lời gọi hàm này trong toàn bộ evidence** → code hiện diện nhưng chưa được kích hoạt bởi bundle đã chụp | JSON `{device_id:did}`, headers `Content-Type: application/json`, credentials same-origin | Đọc `data.reason` (`"not_logged_in"`/`"invalid_session"` → xoá cờ session để thử lại), `data.awarded` truthy → hiện modal chúc mừng với `data.order_num`, `data.points||10000`. Lỗi mạng xoá cờ session | `:1440-1525` |
| `POST /api/notifications/register-device` | Hàm `registerFcmTokenToServer` gọi qua `window.onFcmTokenReceived(token)` (cầu native có thể gọi), hoặc trong app qua listener/token iOS / `AndroidStatusBar.getFcmToken`; `checkFcmTokenRegistration` hẹn chạy sau 1200 ms khi DOM ready | JSON `{fcm_token:cleanToken, device_id:did, platform: platform||"android"}`; credentials same-origin; header JSON | Thành công khi `res.success` truthy → lưu `localStorage["ganma_registered_fcm_token"]=cleanToken`; lỗi chỉ warn | `:1526-1608,1440-1467` |
| `GET /auth/login/google` (không query) hoặc `/auth/login/apple` | Fallback điều hướng khi WebView/native lỗi hoặc thiếu plugin trong `handleGoogleLoginClick`/`handleAppleLoginClick` | Điều hướng GET; có thể thêm `?next=encodeURIComponent(dest)` khi dest khác `/` | Server xử lý, không đọc response JS | `:1086-1091,1110-1114` |
| `GET <cùng origin><pathname>` (prefetch) | `prefetchUrl(url)` khi hover link nội bộ sau 65 ms, hoặc `touchstart`/`pointerdown`; **chỉ một lần mỗi pathname**; bỏ qua các prefix `/auth`, `/admin`, `/ganmaadmin`, `/api`, `/san-deal`, `/deal`, `/ca-nhan`, `/tai-khoan`, `/doi-qua`, `/tich-diem`, `/thong-bao` và bỏ qua `/` | `window.fetch(cleanPath,{method:"GET",credentials:"same-origin",priority:"low",cache:"force-cache"})`, bỏ query/hash | Không đọc response, lỗi bỏ qua. Đây là tải trước HTML trang, không phải API dữ liệu | `:668-710,711-780` |
| `GET /sw.js` | Khi `"serviceWorker" in navigator`, chờ `window.load` rồi `navigator.serviceWorker.register("/sw.js").catch(()=>{})` | Đăng ký service worker | Không đọc response; SW tải asset/HTML GET | `:901-905`; `evidence/static/sw.js:1-105` |

- Ngoài ra khi web không phải app và chưa thấy cookie `ganma_logged_in=1`/dấu hiệu user, bundle tự chèn `<script src="https://accounts.google.com/gsi/client">` để khởi tạo Google One Tap (`:1240-1347`); đây là script ngoài, không phải API nội bộ.
- Các endpoint auth email (`/auth/login`, `/auth/register`, `/auth/send-otp`, `/auth/reset-password`) **không** nằm trong `app_transitions` mà nằm trong inline auth của `/tich-diem`,`/doi-qua` (mục 4).

### 9.2. State lưu trữ của shared runtime [QS]

| Khoá / cookie | Vai trò |
|---|---|
| `localStorage["ganma_token"]`, `localStorage["ganma_user_cache"]` | Bị `removeItem` ngay khi IIFE `app_transitions` chạy và khi logout; target scripts không đọc/ghi thêm (`shared_app_transitions.js:2-5,13-18`). `[SL]` di sản auth/token phía client; auth hiện dùng cookie same-origin ở các fetch chính. |
| `localStorage["ganma_registered_fcm_token"]` | Ghi khi `POST /api/notifications/register-device` trả `success`; xoá khi logout (`:16,1542-1545`). |
| `localStorage["ganma_did"]`, cookie `ganma_did` | `syncDeviceId()` ưu tiên native `AndroidStatusBar.getDeviceId()` → `"android_"+id.trim()`; nếu không có đọc cookie `ganma_did` (decode URI), rồi localStorage, rồi sinh `"did_"+Date.now().toString(36)+Math.random().toString(36).substring(2,12)`. Luôn ghi localStorage và cookie `ganma_did=<encodeURIComponent(did)>; path=/; max-age=315360000; SameSite=Lax` (`:1438-1471`). Dùng trong body google-native, apple-native, claim-app-reward, register-device FCM. |
| Cookie `ganma_logged_in=1` | Chỉ `checkIsLoggedIn()` của Google One Tap đọc như một dấu hiệu đã đăng nhập (cùng dấu hiệu DOM); không dùng cho `/tich-diem`. (`:1244-1252`) |
| `sessionStorage["reward_claim_checked"]` | Cờ một lần cho claim-app-reward: đặt `"1"` trước fetch; xoá khi reason not_logged_in/invalid_session, lỗi mạng, khi login native Google/Apple thành công, khi logout (`:17,1064,1180,1496-1521`). Do `checkTesterAppReward` không được gọi trong bundle chụp, bình thường khoá này không được tạo mới từ đường này. |
| Cache Storage của service worker | `CACHE_NAME='ganma-cache-v94-ruby'`; precache asset app/voucher; GET static ưu tiên cache fallback, `app_transitions.js` xử lý riêng; navigation tới path private (gồm `/api`, `/doi-qua`, `/tich-diem`, `/ca-nhan`…) không cache/không can thiệp, path công khai như `/ma30`, `/ma-giam-gia`, `/lich-su-gia` network-first có ghi cache bản 200 và fallback offline (`evidence/static/sw.js:1-105`). Đây là lớp cache của trình duyệt, không phải localStorage. |

### 9.3. Timer/chuyển trang shared đáng lưu ý

- `checkFcmTokenRegistration` được hẹn `setTimeout(...,1200)` sau khi trang sẵn sàng, chỉ làm gì đó khi là app (`:1555-1608`); do đó trên web thường không có request FCM nền.
- Prefetch hover có debounce 65 ms, chạm thì ngay; `mouseout` clear timeout (`:711-780`). Skeleton quá 15 s hiện nút huỷ, các timer chuyển trang/chạm/fade khác chỉ UI.
- One Tap: nếu chưa có `google.accounts.id` thì tự thử lại mỗi 200 ms; thành công reload sau 300 ms; toast toàn cục tự ẩn theo duration. Không polling dữ liệu nghiệp vụ.
- Shared `app_transitions` không tự gọi `/auth/logout`, `/api/claim-app-reward`, không tự đọc `ganma_price_*`/`ganma_points_*`; nó không thay đổi các luồng chính của 5 trang ngoài việc bọc click link, prefetch và native auth/FCM.

## 10. Khoảng trống bằng chứng / lưu ý khi dựng lại

1. **Không có body response thực tế** trong `evidence/api/` cho năm endpoint chính (`generate-affiliate-link`, `ma30/vouchers`, `ma30/api/get-link`, `ma-giam-gia/api/vouchers`, `price-history*`); tất cả schema ở trên là field code đọc. Chỉ có metadata crawl (ví dụ `/ma-giam-gia/api/vouchers` status 200 tại `evidence/crawl-pages.json:251-254`; `/doi-qua`, `/ma30`, `/tich-diem` status 200 tại `:110-117,255-262,331-338`). Cần gọi thử/ lưu HAR nếu muốn xác nhận kiểu, giá trị mặc định, status lỗi thực.
2. **`/doi-qua` chưa có bằng chứng nghiệp vụ sau đăng nhập**: không có API số dư/đổi quà/rút tiền, không có schema quà/ngân hàng/trạng thái. Nếu cần clone đầy đủ phải chụp lại trang khi đã đăng nhập hoặc quan sát network.
3. **`/tich-diem`**: điểm hoàn là `points_estimated` do server trả; `buyer_rate(s)=40` chỉ là config chưa dùng ở client. Không tự tính điểm ở client. Việc ghi nhận đơn/duyệt điểm không xảy ra ở trang này; trang chỉ tạo link, hiển thị ước tính và lưu cache.
4. **`/ma30`**: không đồng nhất `confirmed_available` với `sold_out`/`percent_left`; phải giữ đúng hai tầng. Chưa có bằng chứng nội dung thực của `hours`/danh sách voucher; regex chỉ nhận các số giờ 0–23 xuất hiện trong chuỗi. `VoucherCard` còn dùng chung cho các trang mã khác nhưng trong phạm vi này chỉ `/ma30` nạp nó; các nhánh logo/brand hiện có thể không xuất hiện trên dữ liệu thật của `/ma30`.
5. **`/ma-giam-gia`**: HTML chụp không có thanh lọc dù code/CSS hỗ trợ; danh sách mẫu chỉ có 4 voucher đều `category="shopee"`; response API thật có thể có category/theme khác (code render động không giới hạn), nhưng đó là khả năng từ code, không phải dữ liệu quan sát.
6. **`/lich-su-gia`**: trang không xác nhận tính đúng của dữ liệu giá; “giá hiện tại/đỉnh/đáy” chỉ là phần tử cuối/min/max của `points` trả về. Cache giới hạn 730 điểm ở client nhưng đường live không tự cắt. Không có bằng chứng API convert trả hostname nào; client chỉ bắt buộc https và không credentials trong URL.
7. **Shared app_transitions**: `checkTesterAppReward` là hàm chết trong bundle chụp (không tìm thấy call site); nếu server hoặc bản bundle khác gọi bằng cách khác thì endpoint claim-app-reward mới phát. Các request native/FCM/One Tap phụ thuộc UA, plugin Capacitor/AndroidStatusBar và trạng thái đăng nhập nên không xảy ra trong snapshot web khách thông thường.
