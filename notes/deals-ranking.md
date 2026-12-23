# Phân tích ngược `/san-deal` và `/dua-top`

> Phạm vi: chỉ ghi chú từ bằng chứng tĩnh trong workspace, không gọi API, không sửa mã nguồn.
>
> Quy ước:
> - **[QS] Quan sát**: có trực tiếp trong HTML/JS đã lưu. Trích dẫn dạng `file:dòng`.
> - **[QS-API] Quan sát từ API capture**: kết quả probe có sẵn trong `evidence/api/` (do lượt khảo sát song song ghi lại; phân tích này chỉ đọc file, không tự gọi mạng). Những capture này xác nhận một phần schema/hành vi server nhưng không thay thế suy luận từ client.
> - **[SL] Suy luận**: rút ra từ cách client đọc/ghi dữ liệu hoặc từ tên field/thông điệp. Chưa kiểm chứng phía server.
> - Các file `evidence/pretty/...` là bản format của script inline tương ứng; số dòng dùng bản `pretty` cho dễ đọc. Dữ liệu và markup dùng bản `evidence/pages/...`.
> - Schema dưới đây là **phần client thực sự đọc/ghi**, không khẳng định là toàn bộ schema DB/API.

## 0. Nguồn chính

| Vai trò | File |
|---|---|
| HTML + dữ liệu render sẵn + script `/san-deal` | `evidence/pages/san-deal.html` |
| Logic `/san-deal` đã format | `evidence/pretty/san-deal__script5.js` (2.542 dòng) |
| HTML + `INITIAL_DATA` + auth modal `/dua-top` | `evidence/pages/dua-top.html` |
| Logic bảng xếp hạng `/dua-top` đã format | `evidence/pretty/dua-top__script4.js` (506 dòng) |
| Logic auth modal `/dua-top` đã format | `evidence/pretty/dua-top__script5.js` (404 dòng) |
| Runtime dùng chung (đăng xuất, OAuth native, bottom nav, tiện ích app) | `evidence/raw/app_transitions.js_v_92:1` (minified một dòng) |
| Render huy hiệu/avatar hạng thành viên | `evidence/raw/user-ranks.js_v_1:1` |
| API capture thực tế: feed all / bảng xếp hạng | `evidence/api/deals_all.json:1`, `evidence/api/dua_top_data.json:1` |
| API capture thực tế: guest happy/error paths | `evidence/api/probe-results.json`, `evidence/api/probe-results-deals.json`, `evidence/api/probe-results-mutations.json`, `evidence/api/probe-results-csrf.json`, `evidence/api/deal_image_headers.txt` |
| Kịch bản probe tương ứng | `evidence/api/probe-plan.json`, `evidence/api/probe-plan-deals.json`, `evidence/api/probe-plan-mutations.json`, `evidence/api/probe-plan-csrf.json` |

Hai trang đều nạp `/static/app_transitions.js?v=92` và `/static/user-ranks.js?v=1` (`evidence/pages/san-deal.html:34-35`, `evidence/pages/dua-top.html:33-34`).

---

# PHẦN A — `/san-deal`

## A1. Cấu trúc UI

### A1.1 Cây thành phần chính

```
body.deal-feed-page
├─ .deal-header-wrapper                         (sticky)
│  ├─ header.deal-header
│  │  ├─ a.btn-back-home[href="/"]              quay về trang chủ
│  │  ├─ tiêu đề "Săn Deal Hot" + badge LIVE
│  │  └─ .header-col-right
│  │     ├─ button#btnToggleSearch              mở/đóng thanh tìm kiếm
│  │     └─ button#btnSavedDeals + #savedHeaderBadge
│  ├─ #dealSearchWrap > form.deal-search-box    tìm kiếm trượt xuống
│  │  ├─ #btnSubmitDealSearch                   submit
│  │  ├─ input#dealSearchInput[name=q][type=search]
│  │  └─ #btnClearSearch                        xoá từ khoá
│  └─ nav#categoryScroller.deal-category-taskbar
│     ├─ #tabCatAll      "Tất cả"       selectCategory('all')
│     ├─ #tabCatVoucher  "Voucher"      selectCategory('voucher')
│     ├─ #tabCatTapHoa   "Tạp hóa"      selectCategory('tap-hoa')
│     └─ #tabCatCongNghe "Công nghệ"    selectCategory('cong-nghe')
├─ button#newDealsPill[onclick=loadNewDeals()]  pill nổi "Có N deal mới…"
├─ main#feedAll[style="display:flex"] > #cardsListAll + loader/end
├─ main#feedVoucher[display:none]     > #cardsListVoucher + loader/end
├─ main#feedTapHoa[display:none]      > #cardsListTapHoa + loader/end
├─ main#feedCongNghe[display:none]    > #cardsListCongNghe + loader/end
├─ main#feedSaved[display:none]
│  ├─ .saved-feed-header: nút quay lại feed + "Deal đã lưu (#savedCountTitle)"
│  └─ #savedCardsList
├─ button#btnScrollTop[onclick=scrollToTop()]   hiện khi scrollY > 380
├─ #dealToast
├─ #dealLightbox[onclick=closeLightbox(event)]
│  ├─ #btnCloseLightbox
│  └─ img#lightboxImg[onclick=event.stopPropagation()]
├─ #commentSheetBackdrop[onclick=closeCommentsBottomSheet()]
└─ #commentBottomSheet.comment-bottom-sheet
   ├─ #sheetHandleBar                           bấm/vuốt để đóng
   ├─ .sheet-header > #sheetCommentCount, nút đóng
   ├─ #sheetDealPreview > #sheetDealThumb, #sheetDealAuthor, #sheetDealSnippet
   ├─ #sheetCommentsList                        nội dung bình luận
   └─ #sheetFooter > form[onsubmit=submitBottomSheetComment(event)]
      ├─ #sheetCommentInput[maxlength=500]
      └─ #btnSheetSend
```

Nguồn: header/tìm kiếm/tab (`evidence/pages/san-deal.html:1383-1451`), pill mới (`:1453-1462`), bốn feed (`:1464-4904`), saved/scroll-top/lightbox (`:4906-4941`), bottom sheet (`:4945-4996`).

### A1.2 Điểm cần lưu ý

- **[QS]** Chỉ `#feedAll` hiển thị ban đầu; ba feed phân loại còn lại và `#feedSaved` có `display:none` (`evidence/pages/san-deal.html:1465`, `:2301`, `:3107`, `:3935`, `:4907`).
- **[QS]** Đổi tab **không gọi API**: chỉ đổi `style.display` của 4 feed, class `.active`, lưu state và lọc lại các card đã có (`evidence/pretty/san-deal__script5.js:60-105`). Bốn feed được server render sẵn độc lập.
- **[QS]** Mỗi card là `<article class="deal-card" data-deal-id data-manual data-group data-raw-caption data-raw-image id="card_{id}">`; bên trong: badge tác giả + giờ, ảnh, caption, hàng nút Thích / Bình luận / Lưu / Chia sẻ (`evidence/pages/san-deal.html:1468-1514`, template client `evidence/pretty/san-deal__script5.js:1991-2040`).
- **[QS]** Không có markup composer/đăng bài trong HTML đã lưu: không tìm thấy `#composerCaption`, `#dealComposerBackdrop`, `#composerCats`, `#composerImageInput`… trong body; chỉ có CSS (`evidence/pages/san-deal.html:1259-1367`) và hàm JS tham chiếu các ID này (`evidence/pretty/san-deal__script5.js:2328-2505`).
- **[QS]** `DEAL_ACTOR` bị đóng băng ở `{isOwner:false, isModerator:false, canPost:false, userId:0}` trong snapshot (`evidence/pretty/san-deal__script5.js:2316-2321`); không có đoạn nào trong script gán lại. Do đó không card nào render thanh quản trị và không có nút mở composer được render.
- **[QS]** `#ganmaBottomBar` chỉ được JS tham chiếu nếu tồn tại (`evidence/pretty/san-deal__script5.js:265-266`, `:417-418`); runtime chung tự chèn bottom nav khi nhận diện app Ganma (`evidence/raw/app_transitions.js_v_92:1`, hàm `initBottomNavigation`).

## A2. Dữ liệu ban đầu và schema

### A2.1 Snapshot HTML ban đầu

- **[QS]** Đếm trên 4 danh sách trong HTML: mỗi danh sách có 15 `<article>`; tổng 60 phần tử nhưng chỉ **45 deal ID duy nhất** vì các feed trùng bài. `#cardsListAll`: 15 (13 `tap-hoa`, 1 `voucher`, 1 `cong-nghe`); `#cardsListVoucher`: 15 `voucher`; `#cardsListTapHoa`: 15 `tap-hoa`; `#cardsListCongNghe`: 15 `cong-nghe` (`evidence/pages/san-deal.html:1466-2290`, `:2302-3096`, `:3108-3924`, `:3936-4896`).
- **[QS]** Tất cả 60 instance có `data-manual="0"`; HTML ban đầu không có like/comment count, không có card đã lưu; `#savedCardsList` đang là placeholder "Đang tải bài viết đã lưu..." (`evidence/pages/san-deal.html:4917-4919`).
- **[QS]** Có 2 chip voucher được render sẵn, cho mã `SVIPDDVKH1612M0C200`, trong bài `34216` và `34197` của feed Voucher (`evidence/pages/san-deal.html:2620-2633`, `:2993-3006`).
- **[QS]** State client khởi tạo cứng theo snapshot:
  - `all`: `highestId=34255`, `lowestId=34238`
  - `voucher`: `highestId=34239`, `lowestId=34196`
  - `tap-hoa`: `highestId=34255`, `lowestId=34236`
  - `cong-nghe`: `highestId=34248`, `lowestId=34106`
  - mỗi tab `hasMore:true`, `isLoadingMore:false`, `newCount:0`
  (`evidence/pretty/san-deal__script5.js:1-31`; bản inline `evidence/pages/san-deal.html:4999-5029`).

### A2.2 Schema một deal/post do client sử dụng

Nguồn chính là `createCardHtml(p, likesMap, commentsMap, likedIds, bookmarkedIds)` (`evidence/pretty/san-deal__script5.js:1865-2040`) và các chỗ đọc `p.*`.

| Field | Kiểu client giả định | Cách dùng / giá trị quan sát được |
|---|---|---|
| `id` | number dương | Khoá card, DOM id `card_{id}`, các nút `data-deal-id`, cursor `before_id`/`after_id`. |
| `created_at` | number, **Unix giây** (API thực tế trả number, ví dụ `1797867623`) | `formatDealTime(p.created_at)` nhân `1000`; hiển thị tương đối/giờ VN (`san-deal__script5.js:1379-1409`, `:1866`; `evidence/api/deals_all.json:1`). |
| `caption` | string | Nội dung bài, có thể chứa URL; được escape rồi linkify và gắn chip voucher (`:1330-1377`, `:1885`). Cũng lưu vào `data-raw-caption` để prefill sửa bài (`:1987`, `:2409`). |
| `image` | string URL, có thể rỗng | Nếu truthy mới render `<img class="deal-img">`; SSR dùng `/api/deals/{id}/image` (`san-deal__script5.js:1878-1884`; `san-deal.html:1480`). |
| `image_width`, `image_height` | number không bắt buộc | Nếu cả hai là số nguyên dương `<=100000` thì gắn `width`/`height`; ngược lại dùng `style="height:380px"` (`:1867-1877`). |
| `is_manual` | bool (API thực tế `false`) | Quyết định badge tác giả, quyền sửa/xoá, `data-manual` (`:1901`, `:1944-1989`, `:1992`). Snapshot HTML toàn `0`; API guest thực tế toàn `false`. |
| `source_type` | string | Client xử lý `"manual"` ⇒ bài thủ công, `"telegram"` ⇒ nhánh badge Công nghệ (`:1901`, `:1930`). API thực tế trong mẫu trả `"zalo"` (14 bài) và `"telegram"` (1 bài) (`evidence/api/deals_all.json:1`). |
| `source_group` | string, có thể thiếu | Nếu không phải voucher và chuỗi lowercase chứa `"tai nghe"` hoặc `"true wireless"` ⇒ badge Công nghệ (`:1926-1931`). API thực tế: `"zalo_4255784958782473498"` cho nhóm Zalo và `"Cuồng Tai Nghe - True Wireless"` cho bài Telegram `34248` (`evidence/api/deals_all.json:1`). |
| `target_group` | string; mặc định `"tap-hoa"` khi thiếu | Nhận `"tap-hoa"`, `"voucher"`, `"cong-nghe"`; dùng cho badge, `data-group`, prefill composer và gửi khi tạo/sửa (`:1907-1915`, `:1924-1940`, `:1989`, `:2408`, `:2474`). |
| `is_pinned` | bool; API thực tế kèm `pinned_at` number | Gắn class `.is-pinned`, badge "📌 Ghim", nút bỏ ghim; giá trị từ endpoint pin (`:1902`, `:1943`, `:1992`, `:2537`). API mẫu trả `is_pinned:false`, `pinned_at:0`. |
| `author_user_id` | number/string số | So khớp với `DEAL_ACTOR.userId` để cấp quyền sửa/xoá cho moderator (`:1946-1948`). |
| `author_name`, `author_email` | string không bắt buộc | Chỉ owner thấy trong thanh quản trị của bài manual (`:1952-1958`). |

**Field API thực tế trả thêm mà client không đọc** [QS-API, riêng endpoint list/detail dạng bài Zalo/Telegram]:

| Field | Giá trị mẫu | Ghi chú |
|---|---|---|
| `message_id` | string `"8624186465976"` (Zalo), `"54747"` (Telegram) | ID bài phía nguồn; `createCardHtml` không dùng. |
| `post_type` | string `"TEXT_SINGLE_IMAGE"` | Loại bài nguồn; client không đọc. |
| `pinned_at` | number `0` | Thời điểm ghim [SL]; client không đọc, chỉ đọc `is_pinned`. |
| `count` (top-level) | number `15` ở `deals_all.json` | Bằng `posts.length`; client không đọc, dùng `posts.length` và `posts.at(-1).id` làm cursor. |

Toàn bộ khoá một post trong `evidence/api/deals_all.json:1`: `id, message_id, caption, image, image_width, image_height, post_type, source_group, source_type, target_group, created_at, is_manual, is_pinned, pinned_at`. Không thấy `author_*` trong bài tự động; các field đó chỉ xuất hiện trong logic quản trị bài manual.

**Field phản hồi theo danh sách** [QS từ cách đọc + QS-API]:

- `{ok:boolean, count?:number, posts: Deal[], likes_map: {[dealId]: number}, comments_map: {[dealId]: number}, liked_ids: number[], bookmarked_ids: number[]}` — dùng cho feed, tìm kiếm, refresh (`evidence/pretty/san-deal__script5.js:1719-1733`, `:2076-2087`, `:2158-2165`). `deals_all.json:1` xác nhận `ok:true, count:15`, `likes_map:{}`, `comments_map:{}`, `liked_ids:[]`, `bookmarked_ids:[]`; `probe-results.json:94-111` xác nhận `limit=1` trả `count:1`.
- [SL] `liked_ids`, `bookmarked_ids` là trạng thái của người dùng hiện tại; `likes_map`, `comments_map` là bộ đếm tổng hợp theo ID. Client không có schema nào khác cho bài viết: giá, mã giảm giá, link affiliate… đều không xuất hiện dưới dạng field riêng, chỉ nằm trong `caption`/`image`.

### A2.3 Quy tắc phân loại badge và quyền quản trị

- **[QS]** Nếu `is_manual || source_type==="manual"`: badge mặc định "Deal Tạp Hoá" 🛒; `target_group==="voucher"` → "Săn Voucher" 🏷️; `target_group==="cong-nghe"` → "Deal Công Nghệ" 💻 (`evidence/pretty/san-deal__script5.js:1901-1916`).
- **[QS]** Nếu bài tự động: `isVoucher` đúng khi `target_group==="voucher"` **hoặc** đang ở tab voucher **hoặc** caption chứa `voucher` / `mã giảm giá` / `magiamgia`; khi đó badge Voucher. Nếu không voucher, `isTech` đúng khi `source_group` chứa `tai nghe`/`true wireless`, hoặc `target_group==="cong-nghe"`, hoặc `source_type==="telegram"`, hoặc đang ở tab công nghệ (`:1917-1941`). Vì vậy nhãn badge [SL] chỉ là phân loại hiển thị phía client, không nhất thiết bằng category server trả về.
- **[QS]** Quyền:
  - Sửa: chỉ bài manual và (`isOwner` hoặc (`isModerator && userId>0 && author_user_id===userId`)).
  - Xoá: `isOwner` hoặc được sửa.
  - Ghim/bỏ ghim: chỉ `isOwner` (nút vẫn render cho mọi bài nếu là owner).
  - Tên/email tác giả: chỉ owner thấy trên bài manual (`san-deal__script5.js:1944-1985`).
- **[QS]** Chế độ xác thực/quyền không được fetch từ đâu trong trang này; snapshot là ẩn danh/quyền false.

## A3. State phía client `/san-deal`

| State | Kiểu / khởi tạo | Vai trò |
|---|---|---|
| `currentCategory` | `"all"` | Tab đang chọn; dùng cho API, state cursor, tạo bài mới. |
| `categoryState[cat]` | object 5 field | Cursor `highestId`, `lowestId`; cờ `hasMore`, `isLoadingMore`; `newCount` cho pill. |
| `isFetching` | false | Khoá `refreshFeed`. |
| `isCheckingNewDeals` | false | Khoá polling `check-new`. |
| `toastTimer` | null | Timer tự ẩn toast sau 2200 ms. |
| `totalSavedCount` | 0 | Badge/đếm "Deal đã lưu"; cập nhật optimistic, rồi theo `saved_count`/`count`. |
| `userBookmarkedIds` | `[]` | Mảng ID đã lưu phía client [QS]; không được nạp sẵn khi load trang, chỉ push/filter khi bấm. |
| `isSavedViewOpen` | false | Chặn load-more, refresh, polling, tìm kiếm server; điều khiển feed saved. |
| `dealSearchState` | `{key,completedKey,version,timer,loading,nextId,hasMore}` | Phiên bản request, debounce 300 ms, cursor tìm kiếm. |
| `currentSheetDealId` | null | Deal đang mở bottom sheet; cũng là ID gửi comment. |
| `baseViewportHeight`, `iosCommentKeyboardHeight`, `savedBodyScrollY` | số | Xử lý bàn phím ảo/iOS và khôi phục scroll khi đóng sheet. |
| `isSubmittingComment` | false | Chặn gửi bình luận trùng. |
| `_composerEditId`, `_composerGroup`, `_composerImageData`, `_composerRemoveImage` | 0 / `"tap-hoa"` / `""` / false | State soạn/sửa bài. |

Nguồn: `evidence/pretty/san-deal__script5.js:1-46`, `:204-212`, `:901`, `:2316-2326`.

**Bộ nhớ trình duyệt** [QS]:
- `sessionStorage["ganma_deal_active_tab"]`: tab đang chọn (`san-deal__script5.js:64`).
- URL query `?tab=...` được `history.replaceState` ghi khi đổi tab (`:65-69`). Khi đọc chấp nhận cả `?category=...`, ưu tiên URL rồi tới sessionStorage; chỉ nhận 4 giá trị hợp lệ (`:108-125`).
- Xoá key cũ `localStorage["ganma_deal_active_tab"]` và cookie `ganma_deal_tab` (`:112-115`).
- Không lưu bookmark/like/tìm kiếm vào localStorage; bookmark nằm ở server theo session [SL].
- `history.pushState({modal:"deal_sheet"})` khi mở bottom sheet; back phần cứng được xử lý qua `popstate`, `backbutton`, Capacitor App (`:227-232`, `:362-469`).

## A4. Toàn bộ endpoint `/san-deal` gọi từ script trang

Tất cả là đường dẫn tương đối cùng origin. Fetch mặc định là `GET`; cookie same-origin được gửi theo mặc định trình duyệt [SL]. Các POST tạo/sửa/xoá/ghim ghi rõ `credentials:"same-origin"`.

| # | Method + URL | Khi nào | Query / body | Response được code đọc |
|---|---|---|---|---|
| 1 | `GET /api/deals` | Cuộn vô tận | `limit=15&category={currentCategory}&before_id={lowestId}` | `ok, count?, posts[], likes_map{}, comments_map{}, liked_ids[], bookmarked_ids[]` (`san-deal__script5.js:2047-2109`); API thật xác nhận cấu trúc này (`evidence/api/deals_all.json:1`). |
| 2 | `GET /api/deals` | Bấm pill deal mới → `refreshFeed()` | `limit=25&category={currentCategory}&t={Date.now()}` | Cùng cấu trúc trên (`:2137-2179`). |
| 3 | `GET /api/deals` | Tìm kiếm server | `limit=30&category={cat}&q={normalized}&before_id={0 hoặc nextId}` | `ok, posts[], likes_map, comments_map, liked_ids, bookmarked_ids` (`:1685-1736`). |
| 4 | `POST /api/deals/like` | Bấm Thích/Bỏ thích | JSON `{"deal_id": number}` | `{ok, likes_count:number, liked:boolean}` (`:150-199`). Guest thực tế: HTTP 200 `{ok:true,liked:true,likes_count:1}` (`evidence/api/probe-results-deals.json:3-10`). |
| 5 | `GET /api/deals/{dealId}/comments?t={Date.now()}` | Mở bottom sheet và sau khi gửi comment thành công | Cache-buster `t` | `{ok, comments:[Comment]}` (`:828-895`). Guest thực tế với deal 34255: HTTP 200 `{ok:true,comments:[]}` (`evidence/api/probe-results.json:200-217`). |
| 6 | `POST /api/deals/{dealId}/comments` | Gửi bình luận | JSON `{"content": string}` đã trim | `{ok, error?}`; thành công thì gọi lại endpoint #5 (`:903-953`). Probe guest gửi `{"text":"   "}` nhận HTTP 400 `{ok:false,error:"Bình luận không được để trống"}` (`evidence/api/probe-plan-deals.json:4`, `evidence/api/probe-results-deals.json:53-58`). |
| 7 | `POST /api/deals/bookmark` | Bấm Lưu/Bỏ lưu | JSON `{"deal_id": number, "caption": string, "image": string}` | `{ok, saved_count:number}` (`:1429-1517`); API thật còn trả `bookmarked:boolean`. Guest thực tế: HTTP 200 `{ok:true,bookmarked:true,saved_count:1}` (`evidence/api/probe-results-deals.json:28-35`). |
| 8 | `GET /api/deals/bookmarks` | Mở màn "Deal đã lưu" | — | `{ok, posts:Deal[], count:number}` (`:1823-1862`). |
| 9 | `POST /api/deals/create` | Gửi composer khi tạo mới | JSON `{caption, target_group, image_data, remove_image:boolean, is_pinned:boolean}` | `{ok, error?, converted_links?:number}` (`:2457-2505`). |
| 10 | `POST /api/deals/{id}/edit` | Gửi composer khi `_composerEditId > 0` | Cùng payload như #9 | Cùng response #9; thông báo có `converted_links` (`:2470-2495`). |
| 11 | `POST /api/deals/{id}/delete` | Bấm Xoá và xác nhận `confirm()` | Không body | `{ok, error?, message?}` (`:2507-2524`). |
| 12 | `POST /api/deals/{id}/pin` | Bấm Ghim/Bỏ ghim | Không body | `{ok, error?, is_pinned:boolean}` (`:2526-2542`). |
| 13 | `GET /api/deals/check-new` | Poll định kỳ, khi tab visible lại, khi đổi tab | `category={cat}&after_id={highestId}` | `{ok, count:number}` (`:2184-2205`). |
| 14 | `GET /api/deals/{id}/image` | Trình duyệt tải ảnh trong `<img src>` | — | Tài nguyên ảnh; không gọi bằng `fetch` trong JS (`san-deal.html:1480`; template `san-deal__script5.js:1878-1884`). **[QS-API]** ảnh `34255`: HTTP 200, `Content-Type: image/jpeg`, `Content-Length: 192863`, `cache-control: public, max-age=2592000, immutable`, `etag: "34255"` (`evidence/api/deal_image_headers.txt:1-7`). |

Ghi chú endpoint:
- **[QS]** Like/bookmark không có `credentials` tường minh, không kiểm tra `res.ok`, chỉ kiểm tra `data.ok`. Create/edit/delete/pin kiểm tra `!res.ok || !data.ok`.
- **[QS]** Bookmark gửi kèm snapshot `caption` (innerText đã render) và `image` (URL tuyệt đối `img.src`) lên server (`san-deal__script5.js:1488-1503`). [SL] server lưu snapshot bài đã lưu để trả lại qua `/api/deals/bookmarks`.
- **[QS]** `converted_links` là số link được server chuyển thành link Affiliate; client chỉ hiện trong toast (`:2491-2495`). [SL] việc chuyển link diễn ra server-side khi create/edit.
- **[QS-API]** Các capture guest xác nhận:
  - `GET /api/deals/check-new?category=all&after_id=34255` → HTTP 200 `{ok:true,count:1}` (`evidence/api/probe-results.json:137-154`).
  - `GET /api/deals/bookmarks` → HTTP 200 `{ok:true,count:0,posts:[]}` (`evidence/api/probe-results.json:158-175`).
  - Like và bookmark từ phiên guest đều được server chấp nhận HTTP 200 và trả trạng thái bật; response bookmark có thêm `bookmarked:true` ngoài field client đọc (`evidence/api/probe-results-deals.json:3-10`, `:28-35`; `evidence/api/me_guest.json:1`).
  - Thiếu `deal_id`: like/bookmark trả HTTP 400 `{ok:false,error:"Thiếu deal_id"}` (`evidence/api/probe-results-mutations.json:407-411`, `:428-432`).
  - Các thao tác quản trị từ guest bị từ chối 403: create "Bạn không có quyền đăng bài Săn Deal."; edit "Bạn không có quyền chỉnh sửa bài viết."; delete "Bạn không có quyền xoá bài viết."; pin "Chỉ Chủ hệ thống mới có quyền ghim bài." (`evidence/api/probe-results-mutations.json:449-453`, `:470-474`, `:491-495`, `:512-516`; `evidence/api/probe-results-deals.json:77-82`).
  - [QS-API] Chưa có capture thành công của create/edit/delete/pin/comment bằng tài khoản có quyền; các response đó vẫn là schema suy ra từ client.

## A5. Các luồng `/san-deal`

### A5.1 Feed ban đầu và lọc theo tab

- **[QS]** Trang nhận HTML đã render sẵn cả 4 feed; không có lời gọi `/api/deals` khi vừa tải trang. JS chỉ khôi phục tab mong muốn rồi đổi hiển thị (`san-deal__script5.js:60-126`).
- **[QS]** Tab mặc định `"all"`. Khi `selectCategory(cat, updateUrl=true)`:
  1. `categoryChanged = cat !== currentCategory`; gán `currentCategory = cat`.
  2. Ghi sessionStorage, ghi `?tab=cat` bằng `replaceState`.
  3. Bật/tắt `.active` cho 4 nút, đặt `display:flex/none` cho 4 feed.
  4. Cuộn nút active vào giữa; nếu tab thực sự đổi và `updateUrl` thì cuộn trang lên đầu.
  5. Cập nhật pill, gọi `checkNewDeals()`, gọi `reapplyDealSearch()`.
  (`:60-105`).
- **[QS]** Khi tải trang: đọc `tab` hoặc `category` trên URL; nếu không có lấy sessionStorage; chỉ nhận `all|cong-nghe|tap-hoa|voucher`. Gọi `selectCategory(desiredTab, false)` nếu khác tab mặc định (`:108-126`).
- **[QS]** Mỗi tab giữ cursor và danh sách DOM riêng; đổi qua lại không tải lại các trang cũ đã cuộn (`:2-31`, `:2047-2109`).
- **[SL]** Việc phân trang/48 giờ do server quyết định; HTML ghi "Đã hiển thị tất cả deal … trong 48 giờ qua" (`san-deal.html:2295-2296`, `:3101-3102`, `:3929-3930`, `:4901-4902`). Client không tự lọc theo thời gian.

### A5.2 Tìm kiếm (client + server)

- **Chuẩn hoá từ khoá** [QS]: `normalizeDealSearch` — NFD, bỏ dấu kết hợp `[\u0300-\u036f]`, đổi `đ/Đ → d`, lowercase, gộp khoảng trắng, trim (`san-deal__script5.js:1581-1589`). Query gửi server là chuỗi đã chuẩn hoá.
- **Lọc client tức thời** [QS]: `handleSearchInput` chạy cho cả 5 danh sách (`cardsListAll`, `cardsListTapHoa`, `cardsListCongNghe`, `cardsListVoucher`, `savedCardsList`). Với mỗi `.deal-card`, clone `.deal-caption`, xoá `.btn-voucher-copy` (chữ "Copy") rồi chuẩn hoá `textContent`; card khớp nếu `text.includes(q)`. Không khớp thì `display:none`. Nếu không còn card hiển thị, không đang chờ server, không có spinner/error thì chèn `.deal-search-empty` "Không tìm thấy deal phù hợp" (`:1591-1646`). Chỉ tìm trong caption, không tìm theo tên tác giả/badge.
- **Debounce và chống race** [QS]: `scheduleDealSearch(q)` tạo `key = q && !isSavedViewOpen ? currentCategory + ":" + q : ""`. Nếu key đổi: xoá timer cũ, tăng `version`, reset `completedKey`, `loading=false`, `hasMore=false`, xoá `.deal-search-loading/.deal-search-more/.deal-search-error`; nếu từ khoá khác trước thì xoá các `[data-search-result]`; nếu có key hẹn `fetchDealSearch` sau **300 ms** (`:1670-1683`). `fetchDealSearch` bỏ qua response nếu `version` hoặc `currentCategory` đã đổi (`:1721-1725`).
- **Hiển thị** [QS]: Ô nhập trong form có `oninput="handleSearchInput(this.value, event)"`; `bindDealSearchInput` bắt Enter (submit), compositionstart/end cho IME (`san-deal.html:1420-1428`, `san-deal__script5.js:1544-1568`, `:1653-1668`). `submitDealSearch` gọi fetch ngay nếu chưa có kết quả cho key hiện tại, rồi blur input và ẩn bàn phím native. `toggleSearchBar` khi thanh đang mở: nếu có từ khoá thì submit; nếu rỗng thì đóng + `clearSearch()` (`:1522-1542`).
- **Kết quả server** [QS]: `GET /api/deals?limit=30&category={cat}&q={q}&before_id={more ? nextId : 0}`. Mỗi post trả về được render bằng `createCardHtml`, gắn `data-search-result="1"`, nối vào cuối danh sách của tab hiện tại; bỏ qua nếu ID đã có trong list. `nextId` = `id` của post cuối; `hasMore = posts.length === 30`; nếu còn thì thêm nút "Xem thêm kết quả" gọi `fetchDealSearch(true)` — **phân trang bằng nút bấm, không tự cuộn vô tận**. Lỗi mạng/HTTP/JSON không hợp lệ hiện nút "Không tải được kết quả. Thử lại" (`:1685-1761`).
- **Tương tác với saved view** [QS]: Khi `isSavedViewOpen`, key rỗng nên không gọi server; từ khoá vẫn lọc cục bộ danh sách đã lưu qua `reapplyDealSearch()` (được gọi bởi MutationObserver khi card saved được thêm). `fetchDealSearch` return sớm nếu saved view đang mở (`:1671`, `:1687`, `:2289-2295`).
- **[SL]** Kết quả server được nối sau các card feed đang khớp cục bộ, không thay thế feed; đổi sang tab khác rồi quay lại có thể còn card `data-search-result` cũ trong list cũ do điều kiện xoá chỉ xét `q !== oldQuery` (`:1673-1681`).

### A5.3 Like (Thích)

- **[QS]** `toggleLike(dealId)` cập nhật lạc quan ngay: tìm mọi nút `.btn-like` trong mọi phần tử `[data-deal-id="{id}"]` (do bài có thể xuất hiện ở nhiều feed), đảo `.liked`, đổi màu fill/stroke trái tim, tăng/giảm `.action-count` theo text của nút đầu tiên, tối thiểu 0 (`san-deal__script5.js:150-173`).
- **[QS]** `POST /api/deals/like` với `{"deal_id": dealId}`. Nếu `data.ok`: đồng bộ mọi nút theo `data.liked`, mọi count theo `data.likes_count` (0 thì chuỗi rỗng, ngược lại có khoảng trắng đầu) (`:175-195`).
- **[QS]** Không có cơ chế rollback nếu HTTP lỗi/json lỗi/`ok:false`; nhánh catch chỉ `console.error`, nên UI lạc quan có thể giữ trạng thái sai. Không có chặn double-click/in-flight theo deal (`:175-198`). [SL] request đồng thời có thể đua nhau.
- **[QS-API]** Probe từ phiên guest gửi đúng `{"deal_id":34255}` nhận HTTP 200 `{ok:true,liked:true,likes_count:1}`; client sẽ đồng bộ nút sang đã thích, count 1 (`evidence/api/probe-plan-deals.json:2`, `evidence/api/probe-results-deals.json:3-10`). Đây là một lần bấm, chưa có capture lần bấm thứ hai để xác nhận toggle giảm; [SL] theo tên hàm/endpoint, server đảo trạng thái theo user.

### A5.4 Bookmark / Lưu bài và màn "Deal đã lưu"

- **[QS]** `toggleBookmark(dealId)` tìm mọi `.btn-bookmark`, label `[id^="bookmarkLabel_"]` của deal. Đảo `.bookmarked`, đổi icon sang vàng `#F59E0B` hoặc rỗng, label `"Đã lưu"` / `"Lưu"` (`san-deal__script5.js:1429-1451`).
- **[QS]** Lạc quan phía client: thêm/bớt ID trong `userBookmarkedIds`, tăng/giảm `totalSavedCount` (không âm), toast "Đã lưu bài viết 🔖"/"Đã bỏ lưu bài viết"; cập nhật badge header và `#savedCountTitle`. Nếu đang mở saved view và bỏ lưu: ẩn card (opacity 0), sau 200 ms remove khỏi `#savedCardsList`; nếu list rỗng thì thay bằng empty state (`:1453-1486`).
- **[QS]** Lấy snapshot từ DOM: `caption = .deal-caption.innerText`, `image = .deal-img.src` (URL tuyệt đối), rồi `POST /api/deals/bookmark` với `{deal_id, caption, image}`. Thành công thì gán `totalSavedCount = data.saved_count`, cập nhật badge/title (`:1488-1516`). Không rollback khi lỗi; chỉ log (`:1514-1516`).
- **[QS-API]** Probe guest gửi `{"deal_id":34255}` không kèm caption/image nhận HTTP 200 `{ok:true,bookmarked:true,saved_count:1}`. API thật trả thêm `bookmarked` nhưng client không đọc; client chỉ dùng `saved_count` (`evidence/api/probe-results-deals.json:28-35`). [SL] `bookmarked` dùng để đối chiếu trạng thái nếu muốn làm client chắc hơn; caption/image có thể là tùy chọn ở server (probe thiếu vẫn thành công), còn client luôn gửi khi bấm.
- **[QS]** Mở saved view: đặt `isSavedViewOpen=true`, tắt 4 feed + taskbar, hiện `#feedSaved`, ẩn pill, cuộn mượt lên đầu, gọi `loadSavedDeals()` (`:1774-1795`).
- **[QS]** `loadSavedDeals()`: `GET /api/deals/bookmarks`; nếu `data.ok && Array.isArray(data.posts)` thì set `totalSavedCount = data.count`, cập nhật badge. Rỗng thì empty state. Ngược lại render từng post bằng `createCardHtml(p, {}, {}, [], [p.id])`: **không có like/comment count**, luôn ở trạng thái đã lưu (`:1823-1862`, đặc biệt `:1852-1854`). Lỗi mạng hiện "Lỗi tải danh sách đã lưu". Nếu server trả `ok:false` không có nhánh riêng, placeholder loading vẫn còn [QS].
- **[QS]** Đóng saved view: trả `isSavedViewOpen=false`, ẩn feed saved, hiện lại taskbar và feed của `currentCategory`, gọi `checkNewDeals()` (`:1797-1821`).

### A5.5 Bình luận (bottom sheet)

- **Mở sheet** [QS]: `toggleComments(id)` → `openCommentsBottomSheet(id)`:
  1. Lưu `currentSheetDealId`; kiểm tra DOM backdrop/sheet.
  2. Ghi `window.visualViewport.height` hoặc `innerHeight` vào `baseViewportHeight`.
  3. `history.pushState({modal:"deal_sheet"})` nếu chưa ở state đó.
  4. Thêm `.open` cho backdrop/sheet; ẩn `#ganmaBottomBar`; khoá scroll `html/body` bằng class `sheet-open` + inline `overflow:hidden !important`; lưu `savedBodyScrollY`.
  5. Bind input/keyboard; đọc thumbnail/tác giả/caption từ card DOM để điền preview (caption cắt 70 ký tự); đặt badge bằng `#commentCount_{id}`.
  6. Gọi `loadBottomSheetComments(dealId)`.
  (`san-deal__script5.js:206-316`).
- **Tải bình luận** [QS]: `GET /api/deals/{id}/comments?t={Date.now()}`. Khi `data.ok && Array.isArray(data.comments)`: badge = `comments.length`, cập nhật mọi `[id^="commentCount_"]` của deal. Rỗng hiện tip "Chưa có bình luận nào". Có dữ liệu thì render từng item theo thứ tự server trả (không sort), sau đó `scrollTop = scrollHeight` (`:828-895`). **[QS-API]** `GET /api/deals/34255/comments` từ guest trả HTTP 200 `{ok:true,comments:[]}` (`evidence/api/probe-results.json:200-217`), đúng nhánh rỗng của client.
- **Schema Comment đọc bởi client** [QS]:

| Field | Kiểu | Dùng để |
|---|---|---|
| `created_at` | Unix giây (number/string số) | `formatTimeAgo` → "Vừa xong", "N phút trước", "N giờ trước", hoặc `hh:mm • dd/mm` (`:1411-1424`, `:863`). |
| `user_name` | string | Tên hiển thị, escape HTML, lấy chữ cái đầu làm avatar fallback (`:864`, `:883`). |
| `user_avatar` | string optional | Ảnh đại diện; nếu rỗng dùng chữ cái đầu (`:867-872`). |
| `content` | string | Nội dung bình luận, escape HTML (`:887`). |
| `member_rank` | object optional, có `tier` (1..5), có thể có `name` | Truyền cho `window.GanmaRank.renderAvatar/renderBadge`; fallback tier 1 khi thiếu (`:865-876`; xem `evidence/raw/user-ranks.js_v_1:1`). |
| `is_admin` | bool optional | Admin ⇒ avatar hạng 5 + badge Admin đặc biệt (`:866`, `:869`, `:875`). |

  Không thấy client đọc `id` bình luận hay phân trang/limit; [SL] endpoint trả toàn bộ bình luận của deal tại thời điểm gọi.
- **Gửi bình luận** [QS]: Input tối đa 500 ký tự (`san-deal.html:4987`). `submitBottomSheetComment` chặn nếu thiếu `currentSheetDealId`, trim rỗng thì focus lại; bật `isSubmittingComment` + disable nút để chống gửi trùng; `POST /api/deals/{currentSheetDealId}/comments` JSON `{content}`. Thành công: xoá input, hạ bàn phím, gọi lại `loadBottomSheetComments`, toast "Đã gửi bình luận". `data.ok=false`: `alert(data.error || ...)`; lỗi mạng: alert "Lỗi kết nối máy chủ"; finally mở khoá nút (`:901-954`). [SL] muốn bình luận thành công cần session hợp lệ do server quyết định; client không kiểm tra đăng nhập trước.
- **[QS-API] lưu ý khoá body**: Probe gửi `POST /api/deals/34255/comments` với `{"text":"   "}` nhận HTTP 400 `{ok:false,error:"Bình luận không được để trống"}` (`evidence/api/probe-plan-deals.json:4`, `evidence/api/probe-results-deals.json:53-58`). Probe dùng `text`, còn client dùng `content`; capture này chỉ xác nhận lỗi bị từ chối, **không xác nhận** `text` hay `content` là khoá đúng khi nội dung hợp lệ. Chưa có capture gửi bình luận thành công.
- **Đóng bằng tương tác** [QS]:
  - Backdrop, thanh handle, nút X gọi `closeCommentsBottomSheet()`; mặc định gọi `history.back()` nếu state là `deal_sheet` (`:397-426`, `san-deal.html:4946-4964`).
  - `popstate`/`backbutton`/Capacitor `backButton` gọi `handleBackPress`: nếu footer đang nâng hoặc input focus thì lần back đầu chỉ hạ bàn phím; lần sau đóng sheet (`:362-469`).
  - Escape đóng lightbox trước nếu mở, nếu không thì `handleBackPress` (`:446-469`).
  - Vuốt xuống từ handle/header/preview hoặc đầu danh sách: kéo sheet theo tay; thả quá 50 px thì đóng sau 200 ms (`:684-826`).
  - Khi đóng: bỏ `.open`, mở khoá scroll, khôi phục `savedBodyScrollY`, hiện lại bottom bar, reset `currentSheetDealId` (`:397-426`).
- **Bàn phím ảo** [QS]: theo dõi `visualViewport` resize/scroll, `window.resize`, `orientationchange`; iOS dùng Capacitor Keyboard plugin; Android native gọi `window.onNativeKeyboardState(visible,height)`; footer được nâng bằng transform/absolute để không bị bàn phím che (`:471-682`).

### A5.6 Xem ảnh, chia sẻ, mã voucher

- **Xem ảnh** [QS]: Ảnh card có `loading="lazy"`, `onclick="viewFullImage(this.src)"` (`san-deal.html:1480`; template `san-deal__script5.js:1878-1884`). `viewFullImage(src)` gán cùng `src` đó cho `#lightboxImg`, thêm `.open` cho `#dealLightbox`, đặt `body.style.overflow="hidden"`. Không gọi API ảnh riêng, không có URL ảnh lớn hơn: dùng lại đúng URL đang hiển thị (`:128-145`). Bấm nền/nút X đóng; bấm vào ảnh không đóng nhờ `stopPropagation` (`san-deal.html:4933-4941`); đóng thì bỏ `.open`, gán `img.src=""`, `removeProperty("overflow")`.
- **Chia sẻ** [QS]: `shareDeal(id)` lấy `innerText` caption; URL chia sẻ mặc định `location.origin + "/san-deal#card_" + id`; nếu caption có `<a>` đầu tiên thì dùng `href` đó làm URL. Ưu tiên `navigator.share({title:"Săn Deal Ganma", text, url})`; lỗi khác `AbortError` hoặc không hỗ trợ thì copy `text + "\n\n" + url` vào clipboard, toast tương ứng (`san-deal__script5.js:956-995`). Không có endpoint chia sẻ.
- **Nhận diện/copy mã voucher** [QS]: `extractVoucherCodes(raw)` (bộ từ loại trừ `EXCLUDE_VOUCHER_WORDS`, 10 nhóm regex: prefix `SVIP`/`AFF`, dãy mã sau URL, sau "mã/code/voucher/nhập/áp", dạng `...30K`, trong ngoặc, bullet, trước "giảm", dòng đứng riêng, trước "nhập/áp/lưu tại") → `linkifyText` escape toàn bộ, biến URL thành `<a target="_blank" rel="noopener" class="deal-link">`, biến token khớp mã thành `.voucher-chip` có nút copy (`:1000-1377`). `copyVoucherCode(code,chip,e)` dùng `navigator.clipboard.writeText`, fallback `textarea + document.execCommand("copy")`, toast "Đã copy mã…", đổi nhãn "Đã copy ✓" 1,8 giây (`:1263-1319`). Các chip được tạo cả trong HTML SSR (`san-deal.html:2633`, `:3006`).

### A5.7 Đăng / sửa / xoá / ghim deal (phần quản trị)

- **Điều kiện vào UI** [QS]: `openDealComposer()` và `openEditDeal()` return ngay nếu `!DEAL_ACTOR.canPost`. Trong snapshot `canPost=false`, HTML lại không có markup composer/nút mở ⇒ đây là năng lực có code nhưng bị ẩn/không render ở bản đã lưu.
- **Mở tạo mới** [QS]: reset `_composerEditId=0`, ảnh rỗng, `_composerRemoveImage=false`; nhóm mặc định = `currentCategory` nếu là `voucher|cong-nghe|tap-hoa`, nếu `all` thì `"tap-hoa"`; đặt tiêu đề "➕ Đăng bài Săn Deal", nút "Đăng bài ngay"; chỉ hiện `#composerPinWrap` nếu owner; mở `#dealComposerBackdrop.open`, focus textarea (`san-deal__script5.js:2374-2399`).
- **Mở sửa** [QS]: đọc `data-group`, `data-raw-caption`, `data-raw-image` từ card DOM; điền lại textarea/nhóm/ảnh; tiêu đề "✏️ Chỉnh sửa bài Deal", nút "Lưu thay đổi"; ẩn pin; mở modal (`:2401-2432`).
- **Ảnh trong composer** [QS]: `_loadComposerImageBlob(file)` chỉ nhận `file.type` bắt đầu `image/`, từ chối `file.size > 6*1024*1024`; đọc bằng `FileReader.readAsDataURL`, lưu chuỗi data URL vào `_composerImageData`, hiện preview, đặt `_composerRemoveImage=false` (`:2347-2372`). Sự kiện `paste` toàn tài liệu: nếu modal đang mở và clipboard có item `image/*` thì lấy file, preventDefault, đọc như trên, toast "Đã dán ảnh thành công!" (`:2439-2455`). `clearComposerImage()` xoá dữ liệu/preview, reset input, đặt `_composerRemoveImage=true` (`:2336-2345`).
- **Gửi** [QS]: `submitDealComposer()` trim caption, rỗng thì toast lỗi; disable nút và đổi chữ "Đang xử lý link & đăng..."; chọn URL `/api/deals/create` hoặc `/api/deals/{_composerEditId}/edit`; payload:
  ```json
  {"caption":"...","target_group":"tap-hoa|voucher|cong-nghe","image_data":"data:image/...;base64,... hoặc rỗng","remove_image":false,"is_pinned":false}
  ```
  `POST`, `credentials:"same-origin"`, JSON. Nếu `!res.ok || !data.ok` toast `data.error`; thành công đóng modal, toast "Đã đăng/cập nhật bài viết…" kèm "(đã chuyển N link Affiliate)" nếu `Number(data.converted_links)>0`, rồi `window.location.reload()` sau 550 ms (`:2457-2505`). [SL] reload khiến server render lại feed/actor; client không tự chèn bài mới vào DOM.
- **Xoá** [QS]: `deleteDealPost(id)` hỏi `confirm`; `POST /api/deals/{id}/delete` không body, same-origin. `!res.ok || !data.ok` toast lỗi; thành công xoá mọi `article[data-deal-id="{id}"]` khỏi DOM, toast `data.message || "Đã xoá bài viết!"`; không reload (`:2507-2524`).
- **Ghim** [QS]: `togglePinDeal(id)` `POST /api/deals/{id}/pin` không body, same-origin; response `is_pinned` quyết định toast "📌 Đã ghim bài lên đầu!" hoặc "Đã bỏ ghim bài viết!"; sau 450 ms reload (`:2526-2542`). [SL] server sắp xếp bài ghim lên đầu; client không sort.
- **Lưu ý payload sửa** [QS]: payload edit vẫn gửi `is_pinned` theo checkbox hiện tại dù `#composerPinWrap` bị ẩn (`:2419`, `:2477`). Có thể checkbox vẫn giữ giá trị cũ; hành vi server với field này khi edit không được ghi chú.
- **[QS-API]** Guest gọi create/edit/delete/pin đều bị HTTP 403 với thông điệp lần lượt: "Bạn không có quyền đăng bài Săn Deal.", "Bạn không có quyền chỉnh sửa bài viết.", "Bạn không có quyền xoá bài viết.", "Chỉ Chủ hệ thống mới có quyền ghim bài." (`evidence/api/probe-results-deals.json:77-82`; `evidence/api/probe-results-mutations.json:449-453`, `:470-474`, `:491-495`, `:512-516`). Điều này khớp với `DEAL_ACTOR` toàn false ở snapshot. Chưa có capture thành công với tài khoản có quyền.

### A5.8 Đăng nhập / phiên trên `/san-deal`

- **[QS]** Không có markup modal đăng nhập, không có script auth hay lời gọi `/auth/*` trong `/san-deal`; không có nút đăng nhập trong header. Header chỉ có back, search, saved (`san-deal.html:1400-1414`).
- **[QS]** Các request like/bookmark/comments/create/edit/delete/pin không tự mở login hoặc kiểm tra cờ đăng nhập ở client; chúng gửi tới API cùng origin và xử lý `data.ok`. Các request quản trị ghi rõ `credentials:"same-origin"`; các fetch còn lại dựa vào mặc định cookies same-origin [SL].
- **[QS]** Comment lỗi hiện `alert(data.error)`; like/bookmark lỗi chỉ log console, giữ nguyên UI lạc quan; create/edit/delete/pin toast `data.error`; saved view lỗi mạng có empty state lỗi.
- **[QS-API]** Trên phiên guest chưa đăng nhập (`evidence/api/me_guest.json:1`): like/bookmark/GET comments/check-new/GET bookmarks đều hoạt động; create/edit/delete/pin bị 403. Vì vậy không thể nói mọi tương tác đều cần đăng nhập: ít nhất like/bookmark được server cho phép theo phiên khách (có thể lưu theo cookie/session khách [SL]). Các thao tác quản trị bài viết cần quyền tài khoản.
- **[SL]** Tài khoản/quyền được server xác thực; `DEAL_ACTOR` có thể được template server điền khi có quyền, nhưng bản HTML lưu là false. Không thấy cơ chế tự đăng nhập lại trong `/san-deal`; nếu cookie/session hết hạn, các API on chức năng có thể trả `ok:false`/lỗi và UI xử lý như mục A5.3–A5.7.
- Runtime dùng chung có đăng xuất (`window.ganmaLogout`) nhưng không thấy nút hoặc lời gọi trong hai trang; xem bảng runtime chung cuối ghi chú.

### A5.9 Infinite scroll (cuộn vô tận)

- **[QS]** State riêng từng tab: `lowestId` là con trỏ cũ nhất đã render; `isLoadingMore` khoá đồng thời; `hasMore` cho phép tải tiếp (`san-deal__script5.js:2-31`, `:2047-2051`).
- **[QS]** `loadMoreDeals()` bỏ qua nếu đang mở saved view, có từ khoá tìm kiếm chưa rỗng, state không hợp lệ/đang tải/hết bài/`lowestId<=0`. Hiện loader tương ứng (`infiniteScrollLoaderAll|Voucher|TapHoa|CongNghe`). Gọi `GET /api/deals?limit=15&category={currentCategory}&before_id={s.lowestId}` (`:2047-2075`).
- **[QS]** Thành công có posts: với mỗi post chưa có ID trong list thì render bằng `createCardHtml` với maps/ids của response và `insertAdjacentHTML("beforeend")`; cập nhật `s.lowestId = posts.at(-1).id`; nếu `posts.length < 15` đặt `hasMore=false` và hiện thông báo hết. Nếu `ok` không đúng hoặc mảng rỗng: cũng đặt `hasMore=false`, hiện end. Cuối cùng luôn `isLoadingMore=false`, ẩn loader. Lỗi mạng chỉ log, vẫn reset loading (`:2076-2109`).
- **[QS]** Listener `window.scroll` (passive): hiện `#btnScrollTop` khi `scrollY > 380`; nếu tab hiện tại đủ điều kiện và `scrollTop + innerHeight >= scrollHeight - 380` thì gọi `loadMoreDeals()` (`:2112-2131`). `scrollToTop()` cuộn mượt về 0 (`:2133-2135`).
- **[QS]** Response API dùng `limit=15` cho mỗi lần tải thêm; state giữ `hasMore=true` ban đầu kể cả nếu HTML ban đầu ít hơn 15.

### A5.10 Polling deal mới và làm mới feed

- **[QS]** `checkNewDeals()`:
  - Bỏ qua nếu `document.hidden`, `isSavedViewOpen`, đang có request check khác (`isCheckingNewDeals`) hoặc `highestId<=0`.
  - Gọi `GET /api/deals/check-new?category={currentCategory}&after_id={s.highestId}`.
  - `data.ok && data.count>0`: lưu `s.newCount=data.count`, hiện `#newDealsPill` với text `"Có {count} deal mới vừa đăng"`.
  - `data.ok && data.count===0`: reset `newCount=0`, ẩn pill.
  - Lỗi mạng bỏ qua; finally nhả cờ (`san-deal__script5.js:2184-2224`).
- **[QS]** Lịch gọi: `setInterval(checkNewDeals, 10000)` (10 giây); `visibilitychange` khi quay lại tab thì gọi ngay; `selectCategory` gọi mỗi lần đổi tab; đóng saved view cũng gọi (`:102-104`, `:1819`, `:2303-2311`). Không polling khi tab ẩn.
- **[QS]** Bấm pill → `loadNewDeals()`: reset `newCount`, ẩn pill, cuộn mượt lên đầu, đặt `isFetching=false`, gọi `refreshFeed()` (`:2226-2236`).
- **[QS]** `refreshFeed()`: bỏ qua nếu `isFetching`, saved view đang mở hoặc ô tìm kiếm có từ khoá chuẩn hoá khác rỗng. Gọi `GET /api/deals?limit=25&category={currentCategory}&t={Date.now()}`. Nếu `data.ok && posts.length>0`: render toàn bộ posts rồi **thay `list.innerHTML`** (mất các trang cũ đã cuộn, chỉ còn tối đa 25 bài mới); cập nhật `highestId=posts[0].id`, `lowestId=posts.at(-1).id`, `hasMore = posts.length>=25`; ẩn/hiện end message. Nếu không có posts hoặc lỗi: không thay đổi danh sách (catch chỉ log). finally nhả `isFetching` (`:2137-2179`).
- **Hệ quả [QS/SL]**: `loadNewDeals()` reset cờ/xoá pill trước khi gọi `refreshFeed()`; nếu đang có từ khoá tìm kiếm, `refreshFeed` return sớm nên chỉ cuộn lên đầu và ẩn pill, danh sách không đổi. `highestId` chỉ được cập nhật bởi `refreshFeed`; tải thêm bài cũ không đổi mốc này. Không có pull-to-refresh hay nút refresh riêng trong JS trang.

---

# PHẦN B — `/dua-top`

## B1. Cấu trúc UI

```
body
├─ header.header > .header-inner
│  ├─ a.btn-back[href="/"]              quay lại trang chủ
│  ├─ .header-title "🏆 Đua Top Điểm"
│  └─ .header-spacer
├─ main.container
│  ├─ .hero
│  │  ├─ #phasePill                    nhãn trạng thái theo phase
│  │  ├─ .pool-pill                    tổng giải (tĩnh 1.450.000 điểm)
│  │  ├─ h1#heroTitle                  "Đua Top Điểm Tháng {label}"
│  │  ├─ .hero-sub                     mô tả, thưởng tới 500.000 điểm vào ví
│  │  └─ #countdownBox [hidden ban đầu]
│  │     ├─ #cdLabel
│  │     └─ #cdNums
│  ├─ #monthPills                       nút chọn tháng do JS render
│  ├─ #myStandingBox [hidden]          thẻ "thành tích của tôi" / CTA đăng nhập
│  ├─ .card.podium-card#podiumWrap
│  │  ├─ tiêu đề "🥇 Vinh danh Top 3"
│  │  └─ #podiumGrid                    podium
│  ├─ .card#listWrap
│  │  ├─ tiêu đề "📊 Bảng Xếp Hạng Top 4 – 10"
│  │  └─ #rankList                      các dòng hạng còn lại
│  ├─ .card.rules-card                  cơ cấu giải thưởng + thể lệ tĩnh
│  └─ #lastUpdatedFooter                "Cập nhật lần cuối: ..."
└─ #authModal.auth-bottom-sheet-overlay (ẩn cho tới khi mở)
   ├─ .auth-sheet-notch / .auth-sheet-close
   ├─ header thương hiệu Ganma + tiêu đề/subtitle
   ├─ #auth-google-btn  [href="/auth/login/google?next=%2Fdua-top"]
   ├─ #auth-apple-btn   [href="/auth/login/apple?next=%2Fdua-top"]
   ├─ #auth-divider + #btn-toggle-email
   ├─ #email-auth-section
   │  ├─ tabs #tab-login / #tab-register
   │  ├─ #form-login     email + password + Quên mật khẩu?
   │  ├─ #form-register  email + mật khẩu + nhập lại + OTP + nút lấy mã
   │  └─ #form-forgot    email + OTP + mật khẩu mới + nhập lại
   ├─ #pointsAuthMessage
   └─ .auth-sheet-policy
```

Nguồn: khung trang `evidence/pages/dua-top.html:416-505`; auth modal `:1119-1228`; style auth ở khối thứ hai `:820-1118`.

- **[QS]** Hero, pool, mức thưởng tối đa và toàn bộ thể lệ là chữ tĩnh trong HTML; JS chỉ cập nhật `#phasePill`, `#heroTitle`, countdown, months, my standing, podium, list, footer (`evidence/pages/dua-top.html:429-503`; `evidence/pretty/dua-top__script4.js:457-484`).
- **[QS]** UI không có nút refresh/đăng xuất/tài khoản trong header; luồng auth chỉ là bottom sheet và CTA đăng nhập trong `#myStandingBox`.
- **[QS]** Podium hiển thị theo thứ tự thị giác **hạng 2 bên trái, hạng 1 ở giữa, hạng 3 bên phải** (`order=[2,1,3]`, `dua-top__script4.js:342-347`); hạng 1 có vương miện; mỗi bục có avatar/huy hiệu hạng thành viên, tên, điểm, icon bục và phần thưởng dự kiến nếu `prize_points>0` (`:349-404`).
- **[QS]** Danh sách dưới lấy `entries.slice(3)` (mọi entry sau top 3, không cắt cứng ở 10) và render các dòng; entry hạng `<=10` có class `is-top10`, entry `is_me` có class `is-me` và chữ "(Bạn)" (`:407-455`).

## B2. `INITIAL_DATA` và schema bảng xếp hạng

### B2.1 Snapshot nhúng

- **[QS]** `INITIAL_MONTH = ""`, `INITIAL_DATA` là object JSON nhúng thẳng trong HTML (dòng 509 rất dài), bản format đầy đủ ở `evidence/pretty/dua-top__script4.js:1-158`. `IS_LOGGED_IN=false`, `IS_DISABLED=false` (`dua-top.html:510-514`; `dua-top__script4.js:159-163`).
- **[QS]** Snapshot là tháng `2026-12`, phase `racing`, `logged_in:false`, `is_final:false`, `finalized_at:""`, `paid_at:""`, `last_updated_at:"22:00 21/12/2026"`, `my_standing:null`, 10 entries, tất cả `status:"provisional"`, `paid_at:""`, `is_me:false` (`dua-top__script4.js:2-158`).
- **[QS-API]** `GET /dua-top/api/data` từ guest trả HTTP 200 JSON cùng schema và cùng giá trị snapshot (`evidence/api/dua_top_data.json:1`; yêu cầu nằm ở `evidence/api/probe-results.json:1327`).
- **[QS]** `IS_LOGGED_IN` được khai báo nhưng **không được dùng** trong script4; giao diện dựa vào `data.logged_in`. `IS_DISABLED` chặn khởi tạo/tải bảng (`:159-160`, `:486-505`).

### B2.2 Schema top-level

| Field | Kiểu / giá trị snapshot | Client dùng |
|---|---|---|
| `success` | boolean `true` | Cổng vào `applyLeaderboardData`; chỉ render khi truthy (`dua-top__script4.js:457-459`, `:501-505`). |
| `logged_in` | boolean `false` | `renderMyStanding`: false ⇒ CTA đăng nhập; true ⇒ đọc `my_standing` (`:257-285`). |
| `months` | `MonthOption[]` (1 phần tử) | Render các nút chọn tháng (`:237-255`, `:475`). |
| `month` | `MonthInfo` | Tiêu đề, phase pill, countdown, điều kiện upcoming, footer, nhãn thưởng (`:457-484`). |
| `prizes` | `number[10]` = `[500000,300000,200000,100000,100000,50000,50000,50000,50000,50000]` | Client chỉ đọc `prizes[0]` làm mức thưởng top 1 trong thông điệp "chưa có điểm" (`:291-296`); mảng đầy đủ hiện không được dùng để vẽ bảng thưởng (bảng tĩnh trong HTML). |
| `total_prize_pool` | number `1450000` | Không được script4 đọc; HTML hiển thị tĩnh "1.450.000 điểm" (`dua-top.html:433`). |
| `is_final` | boolean `false` | Chỉ đổi nhãn phần thưởng cá nhân: `false` → "Dự kiến", `true` → "Giải thưởng" (`dua-top__script4.js:310-313`). |
| `finalized_at`, `paid_at` | string `""` | Có trong snapshot nhưng script4 không đọc. |
| `last_updated_at` | string `"22:00 21/12/2026"` | Footer "Cập nhật lần cuối: …"; ẩn nếu upcoming/rỗng (`:479-483`). |
| `entries` | `Entry[]` (10) | Podium + danh sách + my standing top prize. |
| `my_standing` | `null` hoặc `MyStanding` | Thông tin cá nhân khi đăng nhập (`:257-324`). |

### B2.3 Tháng (`months[]`, `month`)

`months[]` — nút chọn tháng:

| Field | Kiểu / snapshot | Ghi chú |
|---|---|---|
| `month_key` | string `"2026-12"` | Giá trị truyền vào `loadLeaderboard(monthKey)` → query `month`; cũng so với active key để thêm `.active`. |
| `month_label` | string `"12/2026"` | Chữ trên nút "Tháng 12/2026". |
| `status` | string `"open"` | Có trong data, script không đọc. |
| `phase` | string `"racing"` | Quyết định emoji trên nút: `paid` ✅, `finalized` 🔒, `upcoming` 🔜, còn lại nếu `is_current` thì 🔥. |
| `phase_label` | string `"Đang diễn ra"` | Có trong data, script4 không đọc cho nút (dùng cho `month.phase_label`). |
| `is_current` | boolean `true` | Thêm 🔥 khi phase không thuộc paid/finalized/upcoming. |
| `is_upcoming` | boolean `false` | Có trong snapshot, script không đọc (`renderMyStanding` dùng `month.phase`). |

Nguồn: `evidence/pretty/dua-top__script4.js:5-15`, `:237-255`.

`month` — thông tin tháng đang xem:

| Field | Kiểu / snapshot | Ghi chú |
|---|---|---|
| `month_key` | string `"2026-12"` | Key active trả về cho `renderMonths`. |
| `month_label` | string `"12/2026"` | Tiêu đề "Đua Top Điểm Tháng 12/2026"; CTA tháng upcoming; thông báo chưa có điểm. |
| `status` | string `"open"` | Không đọc trong script4. |
| `phase` | `"racing"` hiện tại; code nhận biết `"upcoming"`, `"reconciling"`, `"finalized"`, `"paid"` | Điều khiển pill icon, chế độ upcoming, auto reload countdown, nhãn "Dự kiến/Giải thưởng". |
| `phase_label` | string `"Đang diễn ra"` | Text cạnh icon phase pill. |
| `race_start_date`, `race_end_date` | string `"01/12/2026"`, `"31/12/2026"` | Có trong data; JS không đọc để tính toán (thể lệ tĩnh). |
| `publish_date`, `payout_date` | string `"25/01/2027"`, `"28/01/2027"` | Có trong data; JS không đọc. |
| `countdown_target` | ISO string có offset `"2026-12-31T23:59:59+07:00"` | `startCountdown` dùng `new Date(...).getTime()`. |
| `countdown_label` | string `"Kết thúc đua tháng 12/2026 sau"` | Gán vào `#cdLabel`. |

Nguồn: `evidence/pretty/dua-top__script4.js:16-28`, `:460-475`.

### B2.4 Entry bảng xếp hạng

Mỗi phần tử `entries[]` (snapshot có đúng 10, rank 1..10):

| Field | Kiểu / ví dụ | Ghi chú |
|---|---|---|
| `rank` | number `1..10` | Podium map theo `rank`; list hiển thị `#rank`; `<=10` nhận class top10. |
| `name` | string `"Ngọc Mai"` | Tên hiển thị, escape. |
| `avatar_url` | string URL | Ảnh `/static/avatars/...` hoặc URL `https://...` (snapshot có avatar Google); fallback chữ cái đầu nếu rỗng/sai scheme/lỗi tải (`:184-194`, `:379-385`, `:430-438`). |
| `total_points` | number `408070` | Điểm hiển thị (`fmtPts`: `toLocaleString("vi-VN")`). |
| `order_count` | number `76` | Có trong snapshot nhưng **không được render** ở podium/list; chỉ `my_standing.order_count` được hiển thị. |
| `prize_points` | number `500000` | Thưởng của hạng; `>0` thì hiện `+500k điểm` trên podium hoặc `+500k điểm` ở dòng. |
| `status` | string `"provisional"`; code đặc biệt xử lý `"paid"` | `paid` ⇒ podium thêm `✅`, dòng cá nhân thêm `<span class="paid-tag">Đã cộng ví</span>`; giá trị khác không có nhãn. |
| `paid_at` | string `""` | Có trong snapshot, không đọc trực tiếp; UI chỉ xét `status`. |
| `is_me` | boolean `false` | Thêm class `is-me` và nhãn "(Bạn)" ở dòng list; [SL] do server đánh dấu theo user hiện tại. |
| `member_rank` | object `{tier: 1..5, name: string}`; snapshot tier 3 "Cao thủ", tier 2 "Thợ săn", tier 1 "Tân binh" | Truyền cho `GanmaRank.renderAvatar(tier,...)` và `renderBadge(member_rank || mrTier,...)`; nếu không có plugin thì fallback avatar chữ cái, không badge (`:379-386`, `:432-438`). |

Nguồn chung: `evidence/pretty/dua-top__script4.js:35-156`; render `:326-455`; `evidence/raw/user-ranks.js_v_1:1` cho `renderBadge/renderAvatar` (tier kẹp 1..5, badge dùng `member_rank.name` nếu có).

Bảng điểm snapshot (tất cả `provisional`):

| Hạng | Tên | Điểm | Đơn | Thưởng | Member rank |
|---:|---|---:|---:|---:|---|
| 1 | Ngọc Mai | 408.070 | 76 | 500.000 | tier 3 — Cao thủ |
| 2 | Quốc Bảo 96 | 354.820 | 54 | 300.000 | tier 3 — Cao thủ |
| 3 | Vũ Bảo Châu | 303.310 | 53 | 200.000 | tier 3 — Cao thủ |
| 4 | Hoàng Nam | 267.500 | 38 | 100.000 | tier 3 — Cao thủ |
| 5 | Mai Thanh Vinh | 206.289 | 55 | 100.000 | tier 3 — Cao thủ |
| 6 | Tuan Le | 181.020 | 36 | 50.000 | tier 2 — Thợ săn |
| 7 | Anh Kim | 47.999 | 7 | 50.000 | tier 1 — Tân binh |
| 8 | bong meng | 30.664 | 2 | 50.000 | tier 2 — Thợ săn |
| 9 | Tân Lê | 28.002 | 5 | 50.000 | tier 1 — Tân binh |
| 10 | Khánh Duy Nguyễn | 27.660 | 4 | 50.000 | tier 1 — Tân binh |

### B2.5 `my_standing` — schema suy ra từ nhánh render

Snapshot là `null` vì chưa đăng nhập (`dua-top__script4.js:157`, `:159`), nên không có mẫu thực. Khi `data.logged_in===true` và không upcoming, `renderMyStanding(data)` đọc (`:257-324`):

| Field | Kiểu suy ra | Ý nghĩa |
|---|---|---|
| `my_standing` | object hoặc `null` | `null` ⇒ ẩn hộp. |
| `disqualified` | boolean | true ⇒ cảnh báo tài khoản không đủ điều kiện tham gia BXH. |
| `ranked` | boolean | false ⇒ "Bạn chưa có điểm trong tháng {label}", CTA `/tich-diem` "Mua ngay", nhắc thưởng top 1. |
| `rank` | number | Hạng hiện tại; 1 ⇒ "Bạn đang dẫn đầu BXH!"; `2..10` ⇒ thiếu `gap_to_next` điểm để lên hạng `rank-1`. |
| `total_points` | number | Điểm hiển thị. |
| `order_count` | number | Số đơn hiển thị cạnh điểm. |
| `gap_to_next` | number | Dùng khi `1 < rank <= 10`. |
| `gap_to_top10` | number | Dùng khi `rank > 10` và `>0`: thiếu bao nhiêu điểm để vào Top 10. |
| `prize_points` | number | `>0` ⇒ badge "🎁 Dự kiến/Giải thưởng: +… điểm" (theo `data.is_final`). |

Thứ tự ưu tiên nhánh: chưa đăng nhập → CTA; đã đăng nhập + upcoming → ẩn; `!my_standing` → ẩn; `disqualified` → cảnh báo; `!ranked` → CTA tích điểm; còn lại → thẻ hạng/điểm/khoảng cách/thưởng (`:257-324`).

## B3. State client và logic render `/dua-top`

- **State chính** [QS]: `INITIAL_MONTH=""`, `INITIAL_DATA` (const), `IS_LOGGED_IN=false`, `IS_DISABLED=false`, `currentMonth = INITIAL_MONTH`, `countdownTimer=null`, `upcomingRetryCount=0` (`dua-top__script4.js:1`, `:159-163`). Không dùng localStorage/sessionStorage cho bảng xếp hạng.
- **Định dạng** [QS]: `fmtPts` = `Number(n||0).toLocaleString("vi-VN")`; `fmtPrizeShort`: nếu `>=1000` và chia hết 1000 ⇒ `n/1000 + "k điểm"`, còn lại số đầy đủ + " điểm" (`:174-182`). `esc` escape `& < > " '` trước khi chèn HTML (`:165-172`).
- **`applyLeaderboardData(data)`** [QS]: return nếu `!data || !data.success`. Các bước:
  1. `m=data.month||{}`; gán phase pill theo icon `paid ✅ / finalized 🔒 / reconciling 🔍 / upcoming 🔜 / khác 🔥` + `m.phase_label`.
  2. `heroTitle = "Đua Top Điểm Tháng " + m.month_label`.
  3. `startCountdown(m.countdown_target,m.countdown_label, m.phase==="upcoming")`.
  4. `renderMonths(data.months||[], m.month_key)`.
  5. `renderMyStanding(data)`.
  6. `renderPodium(data.entries||[],data.is_final,m)`.
  7. `renderRankList(data.entries||[],data.is_final,m)`.
  8. Footer `"Cập nhật lần cuối: " + data.last_updated_at` nếu không upcoming và có giá trị.
  (`:457-484`). Không có bước sort/validate điểm; tin cậy dữ liệu server.
- **Phase và hiển thị** [QS]:
  - `upcoming`: podium thay bằng thông báo "sắp khởi tranh" + xem cơ cấu giải; `listWrap` bị ẩn; khách thấy CTA đăng nhập nhắc sẵn sàng; người đã đăng nhập thấy `myStandingBox` ẩn; footer ngày cập nhật trống; countdown bật auto reload (`:260-280`, `:326-335`, `:407-417`, `:479-483`, `:196-235`).
  - `racing` (snapshot): hiển thị bình thường, pill 🔥.
  - `reconciling`: chỉ có icon 🔍 riêng ở phase pill; không có nhánh render đặc biệt nào khác trong script.
  - `finalized`: icon 🔒; `is_final` đổi nhãn thưởng cá nhân thành "Giải thưởng".
  - `paid`: icon ✅; các entry có `status:"paid"` nhận dấu ✅/"Đã cộng ví" (dựa vào `status` từng entry, không dựa trực tiếp `month.phase==="paid"`).
- **`renderPodium`** [QS]: upcoming ⇒ thông báo; entries rỗng ⇒ "Chưa có thành viên nào phát sinh đơn hợp lệ…"; thiếu hạng cụ thể trong top3 ⇒ slot "Đang chờ" mờ. Có đủ thì hiện tên, avatar/huy hiệu, điểm `đ`, `prize_points>0` hiện `+{fmtPrizeShort bỏ ' điểm'}`, `status==="paid"` thêm ✅. Tham số `isFinal` không được dùng bên trong hàm (`:326-405`).
- **`renderRankList`** [QS]: upcoming ẩn; lấy `slice(3)`. Không còn entry ⇒ thông báo Top 4–10 trống; còn thì mỗi dòng `#rank`, avatar, tên (+ "(Bạn)" nếu is_me), badge hạng, `paidHtml`, điểm, thưởng nếu >0. Tham số `isFinal` cũng không dùng (`:407-455`).

## B4. Endpoint `/dua-top`

### B4.1 Bảng xếp hạng

| Method + URL | Khi nào | Query / body | Response được đọc |
|---|---|---|---|
| `GET /dua-top/api/data` | `loadLeaderboard(monthKey)`: khi fallback lúc khởi tạo (nếu `INITIAL_DATA` không success) hoặc người dùng bấm nút tháng / gọi lại trong timer | Nếu `currentMonth` truthy: `?month={encodeURIComponent(monthKey)}`; nếu rỗng: không query. `credentials:"same-origin"` | Cùng schema `INITIAL_DATA` ở B2. `await res.json(); applyLeaderboardData(data)`; không kiểm tra `res.ok` (`dua-top__script4.js:486-498`). |

- **[QS]** Khi `INITIAL_DATA.success===true` (snapshot), trang **không gọi** `/dua-top/api/data` lúc tải; chỉ dùng dữ liệu nhúng (`:500-505`). Khi `IS_DISABLED===true`, không khởi tạo/tải gì (`:487`, `:500`).
- **[QS]** Nút tháng được render với `onclick="loadLeaderboard('${esc(m.month_key)}')"`; bấm bất kỳ tháng nào (kể cả tháng hiện tại) đều gọi API, không cache client (`:237-255`).
- **[QS]** Lỗi khi fetch: chỉ ghi đè `#podiumGrid` bằng thông báo lỗi; các vùng khác giữ dữ liệu cũ; không có toast/retry tự động cho lỗi này (`:494-497`).

### B4.2 Auth endpoint do script auth `/dua-top` gọi

| Method + URL | Khi nào | Body / query | Response được đọc |
|---|---|---|---|
| `GET /auth/login/google?next=%2Fdua-top` | Bấm nút Google ở modal (web fallback / điều hướng trình duyệt) | Query `next` được `encodeURIComponent(nextUrl)` | Điều hướng OAuth server-side; không phải fetch JSON từ script trang (`dua-top.html:1139`; `dua-top__script5.js:31-36`). |
| `GET /auth/login/apple?next=%2Fdua-top` | Bấm nút Apple | Tương tự | Tương tự (`dua-top.html:1148`). |
| `POST /auth/send-otp` | Bấm "Lấy mã" ở form đăng ký (`type="reg"`) hoặc quên mật khẩu (`type="forgot"`) | JSON `{"email": string, "type": "reg"\|"forgot"}` | `{success?:boolean, message?:string, error?:string}`; thành công khi `res.ok && data.success`, hiện `data.message`, khoá nút đếm ngược 60 giây (`dua-top__script5.js:224-280`). |
| `POST /auth/reset-password` | Submit form quên mật khẩu | JSON `{"email": string, "otp": string, "new_password": string}` | `{success, message?, error?}`; success hiện message rồi tự chuyển tab login sau 1,5 giây (`:282-308`). |
| `POST /auth/login` | Submit form đăng nhập email | JSON `{"email": string, "password": string}` | `{success:boolean, error?:string}`; success đóng modal rồi reload trang (`:319-362`). |
| `POST /auth/register` | Submit form đăng ký email | JSON `{"email": string, "password": string, "otp": string}` | Cùng xử lý như login (`:337-355`). |

- **[QS]** Các fetch auth trên không ghi `credentials`; mặc định cùng origin gửi cookie [SL]. Không endpoint nào trả token xuống JS; [SL] server đặt cookie phiên và reload nhận lại trạng thái qua HTML/INITIAL_DATA.
- **[SL]** `data.message` ở send-otp/reset-password có thể là chuỗi thông báo thành công; `data.error` là lỗi. Script không đọc field nào khác.

## B5. Các luồng `/dua-top`

### B5.1 Khởi tạo, chọn tháng và refresh

1. **Khởi tạo** [QS]: nếu `!IS_DISABLED` và `INITIAL_DATA?.success` → `applyLeaderboardData(INITIAL_DATA)` ngay, không fetch. Ngược lại → `loadLeaderboard(INITIAL_MONTH)` với query rỗng (`dua-top__script4.js:486-505`). `renderMonths` dùng key active là `m.month_key` từ response.
2. **Chọn tháng** [QS]: bấm nút `.month-pill` → `loadLeaderboard(month_key)`. Hàm return nếu `IS_DISABLED`; đặt `currentMonth = monthKey || ""`; dựng `?month={encodeURIComponent(currentMonth)}` nếu khác rỗng; `fetch` GET same-origin; parse JSON; `applyLeaderboardData(data)` (`:486-494`). Nếu người dùng bấm tháng trước khi request cũ xong, không có `AbortController`/số version: [SL] response cũ có thể về sau và ghi đè tháng mới.
3. **Làm mới dữ liệu** [QS]: không có polling bảng xếp hạng, không có nút refresh, không có WebSocket/EventSource. Các cách dữ liệu mới đi vào trang:
   - Tải lại toàn trang: server nhúng `INITIAL_DATA` mới và render lại;
   - Bấm lại nút tháng → GET `/dua-top/api/data?month=...`;
   - Timer countdown khi hết giờ ở phase `upcoming` gọi lại `loadLeaderboard(currentMonth)` (mô tả dưới).
4. **Countdown/poll đặc biệt** [QS]: `startCountdown(target,label,autoReloadOnEnd)` xoá timer cũ; nếu thiếu target hoặc target không hợp lệ/đã qua thì ẩn `#countdownBox`; nếu target đã qua < 60 giây, `autoReloadOnEnd` và `upcomingRetryCount < 5` thì tăng bộ đếm, hẹn `loadLeaderboard(currentMonth)` sau 3.000 ms. Nếu hợp lệ: hiện box, gán label, tick ngay và mỗi 1.000 ms; khi `diff<=0`: dừng interval, gán `00:00:00`, nếu `autoReloadOnEnd` hẹn `loadLeaderboard(currentMonth)` sau 1.500 ms (`:196-235`).
   - `autoReloadOnEnd` chỉ được truyền `true` khi `m.phase==="upcoming"` (`:474`). [SL] với phase `racing` (snapshot), khi đồng hồ về 0 trang **không tự tải lại**; người dùng phải refresh/bấm tháng để thấy phase mới.
   - `countdownTimer` là biến toàn cục đơn; mỗi lần render gọi `clearInterval` timer cũ trước khi tạo timer mới (`:162`, `:196-197`, `:234`). `upcomingRetryCount` không thấy reset trong script (`:163`, `:208-210`).
5. **Lỗi** [QS]: `loadLeaderboard` catch mọi lỗi fetch/parse và chỉ đặt `#podiumGrid.innerHTML` thành thông báo lỗi; `upcomingRetryCount` chỉ tăng trong `startCountdown` khi target đã qua, không tăng trong catch này (`:490-497`).

### B5.2 Thành tích cá nhân, hạn mức và phần thưởng

- **[QS]** Khách chưa đăng nhập: `logged_in=false` ⇒ `#myStandingBox` hiện dạng CTA. Tháng thường: "🔐 Đăng nhập ngay để bắt đầu đua top!"; tháng upcoming: nhắc đăng nhập trước để sẵn sàng đua top tháng đó. Nút là `<a href="/?login=1&next=/dua-top">Đăng nhập</a>`; nếu `window.openAuthModal` tồn tại thì `preventDefault()` và gọi `openAuthModal('/dua-top')` (`dua-top__script4.js:257-274`; CTA trong HTML/JS tương ứng `dua-top.html:590-610`). [SL] đây là link dự phòng về trang chủ với query login; trong trang hiện tại có script auth nên mở bottom sheet tại chỗ.
- **[QS]** Người đã đăng nhập:
  - upcoming ⇒ ẩn hộp;
  - `my_standing=null` ⇒ ẩn;
  - `disqualified` ⇒ cảnh báo đỏ không đủ điều kiện;
  - chưa ranked ⇒ CTA `/tich-diem` "Mua ngay", nhắc mua sắm qua mục Tích điểm, mức thưởng top1 lấy từ `data.prizes[0]` fallback 500000;
  - ranked ⇒ hiện hạng, điểm, số đơn, khoảng cách (`gap_to_next`/`gap_to_top10`), badge thưởng nếu `prize_points>0`.
  (`dua-top__script4.js:257-324`).
- **[QS]** Các trạng thái thưởng nhìn thấy trong code:
  - Thưởng cá nhân: nhãn "Dự kiến" khi `is_final=false`, "Giải thưởng" khi `is_final=true` (`:310-313`).
  - Thưởng từng entry: dấu ✅ trên podium hoặc nhãn "Đã cộng ví" ở dòng khi `entry.status==="paid"` (`:374-378`, `:431`, `:445`).
  - Không có nút nhận thưởng/endpoint claim trong `/dua-top`; đây là hiển thị trạng thái, không phải luồng người dùng tự lĩnh thưởng (`evidence/pretty/dua-top__script4.js:257-455`).
- **[QS] Thể lệ in trong HTML** (`dua-top.html:470-500`):
  1. **Cơ cấu hàng tháng**: Top 1 500.000 điểm; Top 2 300.000; Top 3 200.000; Top 4–5 100.000 điểm/giải; Top 6–10 50.000 điểm/giải. Tổng = 1.450.000 điểm, khớp `prizes`/`total_prize_pool`; hero nêu thưởng lớn đến 500.000 điểm vào ví.
  2. **Đơn hợp lệ**: chỉ đơn mua trực tiếp trên hệ thống, không tính điểm giới thiệu bạn bè/thưởng sự kiện. Trong thời gian đua, BXH hiển thị tổng điểm tạm tính = **Đã duyệt + Chờ duyệt** của đơn trong tháng, từ 00:00 ngày 01 đến 23:59 ngày cuối tháng. Kết quả sau cùng chỉ tính đơn **Đã duyệt**.
  3. **Đối soát**: hệ thống cần 25 ngày của tháng kế tiếp để đối soát/chốt; đơn chưa được duyệt trước mốc chốt vẫn được cộng điểm tích luỹ vào ví bình thường nhưng không tính vào BXH kỳ đó.
  4. **Xử lý đồng điểm**: ưu tiên điểm Đã duyệt cao hơn → số đơn hợp lệ nhiều hơn → đạt mốc sớm hơn. Tài khoản vi phạm/gian lận/bị khoá bị loại khỏi BXH.
  5. **Công bố & trả thưởng**: công bố kết quả chính thức ngày 25 tháng kế tiếp; trả thưởng bằng cách cộng trực tiếp vào ví tài khoản User, khả dụng để rút vào ngày 28 (hoặc ngày cuối cùng) tháng kế tiếp.
  - Snapshot tháng 12/2026: đua `01/12/2026`–`31/12/2026`; công bố `25/01/2027`; trả thưởng `28/01/2027` (`dua-top__script4.js:22-27`).
  - **[SL]** Trong lúc `racing`, số điểm hiển thị có thể gồm cả đơn chờ duyệt (đúng chữ "tạm tính" trong thể lệ); `status:"provisional"` của entry thể hiện kết quả chưa chốt. Client không tự tính điểm/thưởng, chỉ vẽ dữ liệu server.

### B5.3 Đăng nhập trên `/dua-top`

- **Mở modal** [QS]: `openAuthModal(nextUrl)` chuẩn hoá `nextUrl`: chỉ nhận chuỗi bắt đầu `/` và ký tự thứ hai khác `/`, nếu không dùng `/dua-top`. Nếu `savePointsDraft` là hàm thì gọi (hook tùy chọn; file `dua-top` không định nghĩa hàm này). Xoá thông báo cũ; cập nhật `href` nút Google/Apple theo `/auth/login/{provider}?next=` + `encodeURIComponent(nextUrl)`; thêm class `auth-modal-open`, ẩn `#ganmaBottomBar`, hiện `#authModal` dạng flex + `.open`, khoá scroll body, focus nút đóng (`dua-top__script5.js:16-46`). Close khôi phục scroll/focus; đóng trước khi mở chuyển form quên mật khẩu về login (`:80-108`).
- **Tab form** [QS]: mặc định mở bằng nút "Đăng nhập hoặc Đăng ký với Email" → hiện `#email-auth-section`; tab Đăng nhập/Đăng ký chuyển form; link "Quên mật khẩu?" hiện form forgot và ẩn tab/social/divider; có nút quay lại login (`san-deal` không có phần này; `dua-top__script5.js:128-206`; markup `dua-top.html:1163-1219`).
- **Google/Apple** [QS]:
  - Web: anchor điều hướng tới `/auth/login/google?next=%2Fdua-top` hoặc `/auth/login/apple?next=%2Fdua-top` (`dua-top.html:1139-1153`).
  - Native: anchor có `onclick="return window.handleGoogleLoginClick ? ... : true"`; runtime chung định nghĩa handler. Nếu có plugin `Capacitor.Plugins.GanmaGoogleAuth.signIn` (iOS) hoặc `AndroidStatusBar.nativeGoogleLogin` (Android): lấy `idToken`, gọi `POST /api/auth/google-native` JSON `{id_token,next,device_id}` same-origin; thành công (`data.success`) flush cookie native nếu có rồi `location.href = data.redirect || "/"`; lỗi `alert(data.message)`. Apple native tương tự qua `GanmaAppleAuth.signIn` → `POST /api/auth/apple-native` JSON `{id_token,user,name,next,device_id}`, thành công chuyển `data.redirect || "/"` (`app_transitions.js_v_92:1`, đoạn `handleGoogleLoginClick`/`handleAppleLoginClick`). [SL] `redirect` nhiều khả năng là `/dua-top` theo `next`; fallback `/`.
  - iOS WebView không có Safari trên UA và không có plugin GanmaGoogleAuth: bấm Google bị chặn, alert hướng dẫn mở Safari (`dua-top__script5.js:1-11`, `:387-404`).
- **Đăng nhập email** [QS]: `submitLocalAuth("login")` kiểm tra email regex `/^\S+@\S+\.\S+$/`, mật khẩu không rỗng → `POST /auth/login` JSON `{email,password}`. `data.success` → `closeAuthModal()`, gọi `savePointsDraft` nếu có, `window.location.reload()`; ngược lại toast `data.error`; lỗi mạng "Lỗi kết nối" (`dua-top__script5.js:319-362`).
- **Đăng ký email + OTP** [QS]:
  - Bấm "Lấy mã": `sendOtp("reg")` kiểm tra email, mật khẩu nhập lại khớp, policy `^(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{6,}$` (≥6 ký tự, có chữ hoa, số, ký tự đặc biệt) rồi `POST /auth/send-otp` JSON `{email,type:"reg"}`. Thành công khi `res.ok && data.success`: toast `data.message`, disable nút, đếm ngược 60 giây (`:224-280`).
  - Submit: kiểm tra lại policy + xác nhận mật khẩu + OTP không rỗng; `POST /auth/register` JSON `{email,password,otp}`. `data.success` → đóng modal, reload; lỗi toast `data.error` (`:319-362`).
- **Quên/đặt lại mật khẩu** [QS]: chọn tab forgot; `sendOtp("forgot")` chỉ kiểm tra email hợp lệ rồi `POST /auth/send-otp` `{email,type:"forgot"}`. `submitResetPw` kiểm tra đủ 4 trường, email regex, mật khẩu nhập lại khớp (không áp regex độ mạnh mật khẩu ở client cho form này) → `POST /auth/reset-password` JSON `{email,otp,new_password}`. `data.success` → toast `data.message`, sau 1,5 giây quay lại tab login; lỗi toast `data.error` (`:282-308`, `:224-280`).
- **BFCache** [QS]: nếu modal mở khi `pagehide`, đánh dấu và đóng; khi `pageshow` khôi phục từ BFCache thì reload trang để tránh UI khách bị kẹt (`:110-126`).
- **Không có trong `/san-deal`**: script auth nói trên chỉ được nạp ở `/dua-top` và các trang điểm khác; `/san-deal` không có modal hay script5 auth.

## B6. Endpoint runtime dùng chung (không riêng hai trang)

Các mục này nằm trong `evidence/raw/app_transitions.js_v_92:1` (file minified một dòng), được cả hai trang nạp defer. Chỉ gọi trong điều kiện runtime tương ứng; không phải lời gọi chính của luồng deal/ranking.

| Method + URL | Điều kiện | Body / response được đọc |
|---|---|---|
| `POST /auth/logout` | Khi gọi `window.ganmaLogout(next)`, không thấy nút trong HTML hai trang | Headers `Accept: application/json`, same-origin, không body. Thành công (`response.ok`) xoá `ganma_token`, `ganma_user_cache`, `ganma_registered_fcm_token` khỏi localStorage, `reward_claim_checked` khỏi sessionStorage, flush cookie native nếu có, `location.replace(next)` với `next` phải bắt đầu `/`, không `//`, không `\`, mặc định `/`. |
| `POST /api/auth/google-native` | App native có plugin Google; gọi khi native trả `idToken` | JSON `{id_token,next,device_id}`, same-origin; response `{success,redirect?,message?}`. |
| `POST /api/auth/apple-native` | App iOS có plugin Apple | JSON `{id_token,user,name,next,device_id}`, same-origin; response `{success,redirect?,message?}`. |
| `POST /api/claim-app-reward` | App Ganma, mỗi session một lần (`sessionStorage.reward_claim_checked`) | JSON `{device_id}`; response đọc `reason` (`not_logged_in`, `invalid_session`), `awarded`, `order_num`, `points` (mặc định hiển thị 10000 nếu thiếu). [QS] tiện ích thưởng cài app dùng chung, không liên quan giải thưởng đua top. |
| `POST /api/notifications/register-device` | App có token FCM/GanmaPush | JSON `{fcm_token,device_id,platform}` (`platform` mặc định `"android"` hoặc `"ios"`); response đọc `success`. |
| `GET {same-origin path}` (prefetch) | Hover/pointer/touch lên link nội bộ đủ điều kiện | `fetch(cleanPath,{method:"GET",credentials:"same-origin",priority:"low",cache:"force-cache"})`, bỏ qua path bắt đầu `/auth`, `/admin`, `/ganmaadmin`, `/api`, `/san-deal`, `/deal`, `/ca-nhan`, `/tai-khoan`, `/doi-qua`, `/tich-diem`, `/thong-bao`, `/`. Không phải endpoint API nghiệp vụ. |

---

# PHẦN C — Điểm giao nhau, khoảng trống và gợi ý dựng lại

## C1. Đối chiếu nhanh hai trang

| Mục | `/san-deal` | `/dua-top` |
|---|---|---|
| Dữ liệu ban đầu | HTML server-render 60 card (45 deal) + `categoryState` cứng; không gọi API khi load | `INITIAL_DATA` JSON nhúng; không gọi API khi `success:true` |
| API chính | `/api/deals*` | `/dua-top/api/data` |
| Poll định kỳ | Có: `check-new` mỗi 10 giây + khi visible/đổi tab | Không poll dữ liệu; chỉ tick countdown mỗi giây, auto-retry khi hết giờ ở phase upcoming |
| Ghi dữ liệu | Like, bookmark, comment, CRUD deal (ẩn ở snapshot) | Không có thao tác ghi BXH từ trang; auth ghi qua `/auth/*` |
| Xác thực trong trang | Không có UI/script đăng nhập; actor false | Có bottom sheet đăng nhập đầy đủ; `logged_in` trong data |
| Trạng thái lưu trình duyệt | sessionStorage tab + URL `?tab`; còn lại trong RAM | Không lưu state BXH; chỉ hook auth/BFCache |

## C2. Điều chưa xác định / không được khẳng định

- Schema trong A2.2/B2 đã đối chiếu với capture thật ở những chỗ có file: feed/bảng xếp hạng guest, like/bookmark guest, comments rỗng, ảnh JPEG, lỗi quyền 403. Các field server trả thêm mà client không đọc (ví dụ `message_id`, `post_type`, `pinned_at`, `count`, `bookmarked`) đã được ghi riêng; comment có nội dung, bookmark có caption/image, và các ca thành công của create/edit/delete/pin vẫn chưa có capture — schema của chúng là **field client đọc/ghi**.
- Đã xác định một số HTTP status/error body qua probe guest (200/400/403), nhưng chưa có ma trận đầy đủ cho mọi lỗi và chưa có capture luồng thành công khi đã đăng nhập/có quyền. Probe comment gửi khoá `text` trong khi client gửi `content`; cần kiểm chứng lại khoá đúng của API comment trước khi clone.
- Không xác định cơ chế auth/policy/rate limit/CSRF của server; không có token header trong các fetch của hai script trang. [SL] dùng cookie same-origin.
- `san-deal`: chưa rõ đã đăng nhập thì HTML/JS được server thay `DEAL_ACTOR` ra sao; bản lưu là false và không có markup composer. Muốn clone đầy đủ đăng bài cần tự dựng UI theo ID/hành vi JS đã mô tả (CSS composer đã có sẵn trong HTML).
- `dua-top`: không có mẫu `my_standing` thật (null); schema ở B2.5 chỉ từ nhánh code. Không rõ các giá trị `status` khác ngoài `provisional`/`paid`; không rõ `finalized_at`, `paid_at`, `total_prize_pool`, `publish_date`, `payout_date`, `race_start_date`, `race_end_date` có được trang khác dùng hay không.
- `dua-top`: chưa rõ thứ tự/cách server chốt top, xử lý đồng điểm, cộng ví; client chỉ hiển thị thể lệ và dữ liệu.
- Auth: các POST `/auth/*` trong probe thiếu ngữ cảnh CSRF bị 403 "Yêu cầu xác thực không hợp lệ…"; probe có CSRF nhận các phản hồi nghiệp vụ 200/422 (`evidence/api/probe-results-mutations.json:3-8`; `evidence/api/probe-results-csrf.json:44-71`, `:144-152`, `:309-334`). Các script trang đã đọc không thấy chuỗi `csrf`/`xsrf`; [SL] token được xử lý bởi runtime/cookie khác ngoài phần script đã trích, cần kiểm tra khi dựng lại luồng đăng nhập.
- Không có service worker/websocket nào được hai script trang nhắc tới; polling chỉ là các cơ chế đã nêu. (`app_transitions` có đăng ký `/sw.js`, ngoài phạm vi dữ liệu hai trang.)
