# Ghi chú dịch ngược: tài khoản, hạng, thông báo, referral và đồng hồ

## 0. Quy ước và giới hạn bằng chứng

- **[QS]** = quan sát trực tiếp trong HTML/JS đã lưu (hoặc kết quả đối chiếu byte/hash nêu rõ).
- **[SL]** = suy luận từ code; chưa quan sát phản hồi server thật, chưa có mã backend.
- Đường dẫn và số dòng tính theo bản lưu trong workspace. `evidence/pretty/*` là JS đã format; `evidence/inline/*` và script nhúng trong `evidence/pages/*.html` là bản trích/nguyên bản. Các kết luận hành vi dưới đây dựa trên code client, không phải đặc tả backend.
- **Giới hạn lớn nhất:** mọi ảnh chụp HTML của các trang được giao đều là **trạng thái khách/chưa đăng nhập**. Vì vậy HTML server render cho người đã đăng nhập (hero hồ sơ, số dư ví, link referral, danh sách thông báo) không có trong snapshot. Các phần đó chỉ được suy ra từ CSS/ID mà JS truy cập và từ API của trang chủ dùng chung.

### 0.1. Ảnh chụp các route

| Route | File raw | HTTP / finalUrl | Trạng thái nội dung quan sát |
|---|---|---|---|
| `/ca-nhan` | `evidence/pages/ca-nhan.html` | 200 → `https://ganma.vn/ca-nhan` (`evidence/crawl-pages.json:86-93`) | Khách: chỉ có guest card + link chính sách bảo mật + auth modal ẩn (`ca-nhan.html:640-674`, `1060-1168`) |
| `/tai-khoan` | `evidence/pages/tai-khoan.html` | 200 → `https://ganma.vn/tai-khoan` (`crawl-pages.json:279-286`) | Cùng nội dung tài khoản khách; không có dấu hiệu khác biệt |
| `/thong-bao` | `evidence/pages/thong-bao.html` | 200 → `https://ganma.vn/thong-bao` (`crawl-pages.json:304-311`) | Khách: guest card; modal chi tiết ẩn; `rawNotifications = []` (`thong-bao.html:570-623`) |
| `/xoa-tai-khoan` | `evidence/pages/xoa-tai-khoan.html` | 200 → `https://ganma.vn/xoa-tai-khoan` (`crawl-pages.json:339-346`) | Trang công khai có nút xác nhận xóa (`xoa-tai-khoan.html:212-233`) |
| `/gioi-thieu` | `evidence/pages/gioi-thieu.html` | 200 → `https://ganma.vn/gioi-thieu` (`crawl-pages.json:203-210`) | Khách: banner giới thiệu + CTA đăng nhập + thống kê `0` / `0đ`; chưa có link cá nhân (`gioi-thieu.html:617-663`) |
| `/hang-thanh-vien` | `evidence/pages/hang-thanh-vien.html` | 200 → `https://ganma.vn/hang-thanh-vien` (`crawl-pages.json:211-218`) | Khách: “Khách ghé thăm”, hạng Tân binh, điểm hạng `0đ`, `CURRENT_TIER = 1` (`hang-thanh-vien.html:357-384,412-413`) |
| `/dong-ho` | `evidence/pages/dong-ho.html` | 200 → `https://ganma.vn/dong-ho` (`crawl-pages.json:118-125`) | Công cụ đồng hồ công khai, không phụ thuộc đăng nhập (`dong-ho.html:655-784`) |
| `/chinh-sach-bao-mat` | `evidence/pages/chinh-sach-bao-mat.html` | 200 → `https://ganma.vn/chinh-sach-bao-mat` (`crawl-pages.json:94-101`) | Văn bản tĩnh, cập nhật ghi trên trang `01/01/2026` (`chinh-sach-bao-mat.html:226-265`) |
| `/meo` | `evidence/pages/meo.html` | 200 → `https://ganma.vn/meo` (`crawl-pages.json:263-270`) | Trang tĩnh nhúng một video YouTube (`meo.html:81-94`) |

**Đối chiếu `/ca-nhan` và `/tai-khoan`:** hai file có cùng kích thước 68.441 byte và cùng SHA-256 `63aa2d40d36b981bca1c50d8cd0636c3f61906984bd5185b2521a3f5676870a2`. [QS] Nội dung byte-identical. Không thấy redirect phía client; không thể kết luận server có alias/rewrite hay không, chỉ có thể nói snapshot của hai route giống hệt nhau.

**Tải dùng chung:** mọi trang trên đều có `/static/app_transitions.css?v=93` và `/static/app_transitions.js?v=92` (ví dụ `ca-nhan.html:34-36`, `gioi-thieu.html:38-39`, `dong-ho.html:32-33`). Riêng `/hang-thanh-vien` tải thêm `/static/user-ranks.css?v=1` và `/static/user-ranks.js?v=1` (`hang-thanh-vien.html:28-31`); `/ca-nhan` chỉ thấy link CSS `user-ranks.css`, không thấy thẻ script `user-ranks.js` trong snapshot khách (`ca-nhan.html:35`). `/dong-ho` tải thêm `/static/voucher-card.js?v=32` (`dong-ho.html:34`).

## 1. Mô hình dữ liệu quan sát được

Không có schema server trong evidence. Bảng dưới liệt kê **đúng những field mà client đọc/ghi**; field nào chỉ xuất hiện trong suy luận được đánh dấu.

| Thực thể / field | Kiểu, ý nghĩa phía client | Bằng chứng |
|---|---|---|
| `/api/me` → `logged_in` | boolean; quyết định nhánh đã đăng nhập | `evidence/inline/home__script7.js:467-479` |
| `user.name`, `user.email`, `user.avatar_url` | tên hiển thị, email, URL ảnh đại diện | `home__script7.js:479-515,602-615,745-752` |
| `user.phone_number` | chuỗi tùy chọn; có thể rỗng/chưa cập nhật; gửi lên `/api/update-phone` | `home__script7.js:754-760,795-806`; `evidence/pretty/ca-nhan__script3.js:8-31` |
| `user.points` | số điểm tích lũy khả dụng; client `Number(... \|\| 0)` rồi định dạng kèm `đ` | `home__script7.js:602,623-624`; hồ sơ cũ hiển thị `points` + “điểm” (`home__script7.js:763-766`) |
| `user.points_pending` | điểm chờ duyệt; định dạng tương tự, nhãn UI “Chờ duyệt” | `home__script7.js:602-603,626-629` |
| `user.rank` | object `{tier, name, accent}`; fallback `{tier:1,name:'Tân binh',accent:'#64748B'}` | `home__script7.js:479-487,503,604-606` |
| `locked` (top-level `/api/me`) | cờ tài khoản bị khóa; home xóa token/cache cũ, gọi logout, hiện toast khóa | `home__script7.js:647-652,859-871` |
| `rank.tier`, `rank.name`, `rank.accent` | hạng số 1..5, tên hạng, màu nhấn | `home__script7.js:479-481`; `evidence/pretty/shared_user_ranks.js:190-219` |
| Notification `id` | định danh dùng so khớp `item.id === notiId` và gửi đọc một cái; HTML kỳ vọng số nguyên | `evidence/pretty/thong-bao__script3.js:196,215-218,248-254` |
| Notification `type` | chuỗi phân loại; client so khớp không phân biệt hoa thường: `approved`, `pending`, `rejected`, `reward`/`success`, còn lại `info` | `thong-bao__script3.js:10-32` |
| Notification `title`, `message` | tiêu đề/nội dung; được escape khi render card, dùng `innerText` khi mở modal | `thong-bao__script3.js:192-212,270-287` |
| Notification `url` | route đích tùy chỉnh; rỗng/`#`/`/thong-bao` thì rơi sang phân tích ngữ cảnh | `thong-bao__script3.js:54-141` |
| Notification `is_read` | cờ đã đọc; `!n.is_read` ⇒ chưa đọc; client đổi thành số `1` | `thong-bao__script3.js:194-196,221-254,373-381` |
| Notification `created_at` | chuỗi thời gian dạng `YYYY-MM-DD HH:mm:ss`, client ghép `T` + `Z` để hiểu là UTC | `thong-bao__script3.js:38-52,201-204` |
| Danh sách thông báo qua API | `logged_in`, `notifications[]`, `unread` (số badge, hiển thị tối đa `9+`) | `home__script7.js:714-730` |
| Hạng thành viên | `tier`, `slug`, `name`, `shimmer`, `accent`, `min_points`, `min_text`, cộng `CURRENT_TIER` do server nhúng | `hang-thanh-vien.html:410-414`; `evidence/inline/hang-thanh-vien__script4.js:2-4` |
| Referral | mã `ref` lấy từ query của trang chủ, lưu cookie `ganma_ref`; chưa thấy field referral nào trong payload đăng ký | `evidence/inline/home__script7.js:366-377`; `ca-nhan__script4.js:337-349` |

**Về quà/điểm:** trong phạm vi các file được giao không có endpoint riêng cho đổi quà hay cộng điểm. Dấu vết quà/thưởng chỉ là: loại thông báo `reward`/`success` dùng icon hộp quà (`thong-bao__script3.js:15,27-28`), định tuyến thông báo đổi quà/rút tiền sang `/doi-qua` (`thong-bao__script3.js:83-99`), luật hạng loại trừ thưởng Đua Top/cài app/hoa hồng/sự kiện (`hang-thanh-vien.html:402`), và chính sách nhắc đổi quà/voucher (`chinh-sach-bao-mat.html:241-246`). [SL] Điểm thưởng/đơn hàng do backend tính; client chỉ hiển thị.

## 2. `/ca-nhan` và `/tai-khoan`

### 2.1. Những gì thực sự có trong raw

- [QS] DOM khách gồm header “Tài khoản cá nhân”, guest card mời đăng nhập, **một** mục “Thông tin chung → Chính sách bảo mật”, không có dữ liệu người dùng (`ca-nhan.html:627-674`). Nút đăng nhập gọi `openAuthModal('/ca-nhan')` (`ca-nhan.html:653-656`).
- [QS] CSS có các khối cho giao diện đã đăng nhập nhưng DOM snapshot không render chúng: hero theo hạng `.profile-hero-card`, `.profile-name`, `.profile-email`, `.profile-rank-btn`, `.profile-rank-box/*`, `.profile-id-badge` (`ca-nhan.html:123-256`); thẻ ví `.wallet-card`, `.wallet-eye-btn`, `.wallet-hist-link`, `.wallet-divider`, `.wallet-bal-item`, `.wallet-bal-lbl`, `.wallet-bal-val` (`258-376`); nút đăng xuất `.btn-logout` (`500-527`); hàng thông tin `.item-row`, `.item-label`, `.item-right-val`, `#phoneDisplay`, `.btn-action-small` (`397-463`).
- [SL] Khi đã đăng nhập, server render cùng template với nhánh khác: avatar/tên/email/ID, khối hạng + tiến độ, ví điểm có nút ẩn/hiện, hàng số điện thoại kèm nút sửa, menu điều hướng và nút đăng xuất. Tên field template/backend cụ thể không thấy trong snapshot; không nên khẳng định tên biến như `wallet_balance`.
- [QS] Script khách vẫn chứa đầy đủ handler cho các phần tử đó; nếu phần tử vắng mặt, nhiều handler tự bỏ qua (`if (form)`, `if (btn)`, `querySelectorAll(...).forEach`).

### 2.2. Chức năng và state

| Chức năng | Hành vi quan sát | Trạng thái / suy luận |
|---|---|---|
| Hiện/ẩn form sửa điện thoại | `toggleEditPhone()` đảo `#phoneEditForm.style.display` giữa `block` và `none` (`evidence/pretty/ca-nhan__script3.js:1-6`) | Không lưu state; mặc định theo inline style server/HTML. |
| Lưu điện thoại | `savePhone()`: lấy `#inputPhone.value.trim()`; nếu rỗng hoặc `length < 9` báo “Vui lòng nhập số điện thoại hợp lệ (tối thiểu 9 số)” (`ca-nhan__script3.js:8-15`). Gọi `POST /api/update-phone` (`17-24`). Thành công cập nhật `#phoneDisplay.textContent`, `#btnEditPhone.innerText = "Sửa"`, `input.value`, đóng form, alert thành công (`25-31`). Lỗi nghiệp vụ hiện `data.error \|\| data.msg \|\|` câu mặc định (`32-34`); lỗi mạng/catch alert riêng (`35-37`). | **Lưu ý:** kiểm tra “tối thiểu 9 số” thực chất chỉ là độ dài chuỗi ≥ 9 sau trim, không kiểm tra toàn chữ số, không giới hạn max, không kiểm tra đầu số. Không cập nhật `localStorage`; chỉ DOM + server. [SL] Server phải tự chuẩn hóa/validate. |
| Ẩn/hiện số dư trên hồ sơ | `isProfileBalanceHidden()` đọc `sessionStorage['ganma_hide_balance'] !== '0'`; lỗi đọc ⇒ coi như ẩn (`ca-nhan__script3.js:45-51`). `applyProfileBalanceMask()` duyệt `.wallet-bal-val`, ẩn dùng `data-mask` hoặc `********`, hiện dùng `data-real` hoặc `0đ`; đổi icon `#profileEyeBtn` và `aria-pressed` (`52-62`). `toggleProfileBalance(ev)` preventDefault/stopPropagation, đảo trạng thái, ghi `'1'` khi ẩn / `'0'` khi hiện (`63-73`). Gọi lúc load và mỗi `pageshow` (`74-75`). | **Mặc định ẩn** trừ khi session có đúng chuỗi `"0"`. Giá trị thật vẫn nằm trong attribute `data-real` của DOM, đây chỉ là che hiển thị, không phải mã hóa. Lưu theo tab/session; đóng tab mất; không đồng bộ server. CSS `.wallet-bal-val` có biến thể amber/muted (`ca-nhan.html:362-370`) nhưng snapshot không có giá trị thật. |
| Đăng xuất | `handleLogout()` ưu tiên `window.promptLogout('/ca-nhan')`, rồi `window.ganmaLogout('/ca-nhan')`, cuối cùng mới tự gọi `POST /auth/logout` với `credentials:'same-origin'` rồi `location.replace('/ca-nhan')` trong `.finally()` (`ca-nhan__script3.js:77-87`). | [QS] Trang có tải shared `app_transitions.js` định nghĩa cả hai global (`shared_app_transitions.js:6-27,58-121`), nên thực tế bấm logout đi vào modal xác nhận của shared. Xem 2.4. |
| Dọn credential cũ | Khi script chạy: `localStorage.removeItem('ganma_token')`, `removeItem('ganma_user_cache')`, bọc try/catch (`ca-nhan__script3.js:89-93`). Comment: “Cookie HttpOnly is authoritative; remove old client-side credentials.” | [QS] Không có chỗ nào trong trang ghi token/user vào localStorage. [SL] Phiên đăng nhập nằm ở cookie HttpOnly do server set; JS không đọc được. |

`ca-nhan__script3.js` không gọi API lấy hồ sơ, không đọc query, không polling. Toàn bộ dữ liệu hồ sơ/số dư/hạng là server render sẵn. [SL] API `/api/me` của home là nguồn dữ liệu client-side tương ứng cho cùng tài khoản (xem bảng mục 1).

### 2.3. Auth modal & script 4

`evidence/pretty/{ca-nhan,thong-bao}__script4.js` và `{gioi-thieu,hang-thanh-vien}__script5.js` có cùng 404 dòng sau khi chuẩn hóa tên route mặc định (đối chiếu `Compare-Object`: 0 khác biệt). Đoạn dưới trích bản `ca-nhan__script4.js`; các trang này dùng chung hành vi, chỉ khác route mặc định khi không truyền `nextUrl`.

**A. Mở/đóng, focus, lịch sử**

- `openAuthModal(nextUrl)` (`ca-nhan__script4.js:16-46`):
  - Gọi `savePointsDraft()` nếu hàm này tồn tại (hook của trang tích điểm; trang này không định nghĩa).
  - Chỉ nhận `nextUrl` là chuỗi bắt đầu bằng `/` và ký tự thứ hai không phải `/`; còn lại fallback `/ca-nhan` (`18-21`). Không kiểm tra backslash/URL decode sâu.
  - Nếu `#authModal` không tồn tại hoặc đang `.open` thì return (`22-23`).
  - Lưu active element và `body.style.overflow` cũ (`24-25`), xóa message cũ (`26-30`).
  - Gắn lại href Google/Apple: `/auth/login/google?next=` + `encodeURIComponent(nextUrl)`, tương tự `/auth/login/apple` (`31-36`). HTML tĩnh ban đầu đã có `next=%2Fca-nhan` (`ca-nhan.html:1079,1088`).
  - `body.classList.add('auth-modal-open')`; ép `#ganmaBottomBar` display none important; `m.style.display='flex'`; ép reflow `void m.offsetWidth`; thêm `.open`; khóa scroll body; focus nút đóng (`37-45`). Xuất `window.openAuthModal`, `window.closeAuthModal` (`107-108`).
- `handleAuthBackdrop(event)` (`48-78`): `pointerdown` chỉ hợp lệ khi target chính backdrop, chuột trái, primary; lưu toạ độ/id/released=false. Di chuyển >8px hủy allowed. `pointerup` chỉ allowed nếu vẫn target backdrop, đánh dấu released. `click` chỉ đóng khi allowed && released && target===modal; pointercancel/id khác thì xóa gesture.
- `closeAuthModal()` (`80-106`): bỏ class body/modal, khôi phục bottom bar, sau 320ms nếu vẫn chưa mở lại thì `display:none`; nếu form quên mật khẩu đang hiện thì chuyển về tab login, ẩn `#email-auth-section`, reset mũi tên; khôi phục overflow và focus phần tử cũ nếu còn kết nối. Không reset giá trị input.
- BFCache iOS (`110-126`): `pagehide` khi modal đang mở đặt cờ, đóng modal; `pageshow` với `event.persisted && cờ` thì đóng và `location.reload()` để tránh UI khách/login bị restore sai.
- Bàn phím (`364-386`): chỉ khi modal open. `Escape` preventDefault+đóng. `Tab` gom `a[href], button, input, [tabindex="0"]` không disabled và có layout; Shift+Tab ở first → last; Tab ở last → first (focus trap).

**B. Chuyển tab/form**

- `toggleEmailSection()` đảo `#email-auth-section` giữa block/none, đổi mũi tên `▼`/`▲` và rotate 0/180 (`ca-nhan__script4.js:128-145`).
- `showAuthTab(tab)` (`147-199`): luôn mở section email, mũi tên ▲/rotate180; ẩn cả 3 form. Với `login`: hiện `#form-login`, hiện hàng tab login/register, tô login `#F09819` + border dưới 2px, register `#888`/none; hiện divider, Google, wrap Google, toggle email; ẩn nút quay lại. Với `register`: tương tự nhưng highlight register và hiện `#form-register`. Với `forgot`: hiện `#form-forgot`, ẩn hàng tab, divider, Google+wrap, toggle email; hiện `#btn-back-forgot`. So sánh `tab` chính xác chuỗi; giá trị khác sẽ chỉ hiện section email và ẩn cả 3 form.
- `window.switchAuthTab` (`201-206`) map `true→'login'`, `false→'register'` rồi gọi `showAuthTab`. Các form HTML gọi `switchAuthTab('login'/'register')`, link quên mật khẩu gọi `showAuthTab('forgot')` (`ca-nhan.html:1115-1159`).
- `togglePw(id)` (`ca-nhan__script4.js:208-222`): đổi input kế bên `type` password↔text, đổi SVG mắt. Không đổi dữ liệu.

**C. OTP, đăng ký, đăng nhập, quên mật khẩu**

- Biến module `otpCooldowns = {reg:0, forgot:0}` (`ca-nhan__script4.js:224`) chỉ nằm trong bộ nhớ; bắt đầu 0, không đọc/ghi storage.
- `showAuthToast(msg)` (`311-317`): ghi `textContent` vào `#pointsAuthMessage`, `display:block`, scroll mượt vào vùng nhìn; nếu msg falsy dùng câu mặc định “Không thể thực hiện thao tác. Vui lòng thử lại.”.
- `sendOtp(type)` (`226-280`):
  1. Nếu `otpCooldowns[type] > 0` return. Chọn input `reg-email` nếu `type==='reg'`, ngược lại `forgot-email`; trim; regex email `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`, sai/rỗng ⇒ toast “Vui lòng nhập email hợp lệ” (`227-230`).
  2. Chỉ khi `type==='reg'`: đọc `reg-password`, `reg-password-confirm`; khác nhau ⇒ toast; kiểm tra `/^(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{6,}$/`, sai ⇒ toast yêu cầu ít nhất 1 chữ hoa, 1 số, 1 ký tự đặc biệt (`232-238`). Không kiểm tra độ mạnh khi gửi OTP `forgot`.
  3. Nút `#btn-`+type+`-otp` (tức `btn-reg-otp`/`btn-forgot-otp`): innerText “Đang gửi...”, disabled (`240-242`).
  4. `POST /auth/send-otp`, header JSON, body `{email, type}` (`244-249`). Không tự set `credentials` (cùng origin nên mặc định same-origin).
  5. Parse JSON có try riêng; lỗi parse ⇒ Error kèm HTTP status (`250-255`). Thành công chỉ khi `res.ok && data.success`; hiện `data.message`; đặt cooldown 60, nút “60s”, mỗi giây giảm một, về 0 thì clear interval, trả nút “Lấy mã” và enabled (`256-269`). Không thành công hiện `data.error || data.message ||` câu mặc định, trả nút về “Lấy mã”/enabled (`270-274`). Lỗi mạng/parse hiện `e.message` hoặc câu mặc định, cũng reset nút (`275-279`). Không đặt cooldown khi thất bại.
- `submitResetPw()` (`282-308`):
  - Đọc `forgot-email` (trim), `forgot-otp`, `forgot-new-password`, `forgot-confirm-password` (không trim ba field sau) (`283-286`).
  - Rỗng bất kỳ ⇒ toast nhập đầy đủ; regex email; `pw!==confirmPw` ⇒ toast không khớp (`288-290`). **Không áp dụng `pwRegex` độ mạnh mật khẩu ở luồng này**; OTP chỉ cần khác rỗng, không giới hạn độ dài/định dạng.
  - `POST /auth/reset-password`, JSON `{email, otp, new_password: pw}` (`292-297`; raw `ca-nhan.html:1436-1441`).
  - `data.success` ⇒ toast `data.message`, sau 1500ms `showAuthTab('login')`; ngược lại toast `data.error`; catch toast “Lỗi kết nối” (`298-307`). Không xóa input/không tự đăng nhập.
- `submitLocalAuth(type)` (`319-362`):
  - Chọn `login-email`/`login-password` nếu type login, còn lại `reg-email`/`reg-password`; email trim, password không trim (`320-325`).
  - Validate email regex; password rỗng; nếu register kiểm tra confirm khớp và cùng `pwRegex` như trên (`327-335`).
  - Payload `{email, password:p}`; register thêm `otp = #reg-otp.value` (không trim), OTP rỗng ⇒ toast (`337-341`). **Không gửi `ref`, `next`, hay device id trong payload này.**
  - Endpoint `/auth/login` nếu login, còn lại `/auth/register`; `POST`, JSON; KHÔNG truyền `credentials` tường minh (`343-349`).
  - `data.success` ⇒ `closeAuthModal()`, gọi `savePointsDraft()` nếu có, `window.location.reload()` để server render lại trạng thái đăng nhập (`350-356`). Ngược lại toast `data.error`; catch toast “Lỗi kết nối” (`357-361`). Không lưu token/user vào localStorage; không dùng `data.token`/`data.user`.
- Regex mật khẩu: `(?=.*[A-Z])` chữ hoa ASCII, `(?=.*\d)` chữ số, `(?=.*[\W_])` ký tự không thuộc `[A-Za-z0-9_]` hoặc gạch dưới, tổng tối thiểu 6 ký tự. Không bắt buộc chữ thường, không max; đây chỉ là kiểm tra client, có thể bỏ qua. [SL] Backend phải kiểm tra lại.

**D. Google/Apple, iOS WebView**

- `isInAppBrowser()` chỉ true với UA có `iPhone|iPad|iPod` **và** `AppleWebKit` **và không** có `Safari` (`ca-nhan__script4.js:1-5`). `showInAppBrowserWarning()` alert hướng dẫn bấm `···` → “Mở bằng Safari” (`7-11`; biến `isIOS` không dùng).
- IIFE cuối (`387-404`): thêm `is-apple-device` nếu UA iPhone/iPad/iPod/Macintosh hoặc MacIntel+maxTouchPoints>1; CSS chỉ hiện nút Apple trên `.is-apple-device` (`ca-nhan.html:955-977`). Với nút Google, nếu `isInAppBrowser()` và **không** có `window.Capacitor.Plugins.GanmaGoogleAuth`, chặn click (preventDefault+stopPropagation) và hiện cảnh báo; có plugin native thì để plugin/shared xử lý.
- Hai nút là thẻ `<a>` điều hướng GET; inline `onclick` gọi `window.handleGoogleLoginClick`/`handleAppleLoginClick` nếu có, mặc định trả `true` (`ca-nhan.html:1079,1088`). Shared `app_transitions.js` định nghĩa hai handler này và có thể chặn để gọi native bridge (xem 7.2).

### 2.4. Luồng đăng xuất thực tế qua shared `app_transitions`

[QS] `app_transitions.js` chạy đầu mỗi trang, ngay cả khi khách: xóa `ganma_token`, `ganma_user_cache` khỏi localStorage (`shared_app_transitions.js:1-5`). `window.ganmaLogout(next)` (`6-27`):

1. `POST /auth/logout`, `credentials:'same-origin'`, header `Accept: application/json`, không body.
2. Nếu `!response.ok` thì throw; không xóa state/không chuyển trang trong nhánh lỗi.
3. Thành công: xóa localStorage `ganma_token`, `ganma_user_cache`, `ganma_registered_fcm_token`; xóa sessionStorage `reward_claim_checked` (`13-18`).
4. Nếu có `window.AndroidStatusBar.flushCookies()` thì gọi try/catch (`19-23`).
5. Kiểm tra `next`: chuỗi bắt đầu `/`, không bắt đầu `//`, không chứa `\`, nếu không hợp lệ về `/`; sau đó `window.location.replace(target)` (`24-26`). Với ca-nhan target `/ca-nhan`.

`window.promptLogout(next)` (`58-121`) tạo modal “Đăng xuất tài khoản”, nút hủy/đóng/backdrop/Escape chỉ đóng modal; nút xác nhận disable + đổi chữ “Đang đăng xuất...”, `await window.ganmaLogout(next || window.location.pathname)`. Lỗi thì enable lại, đóng modal, hiện `showAuthToast(err.message)` nếu có hoặc alert. `window.confirmLogout` alias cùng hàm (`122`). Do đó nhánh fallback trong `handleLogout` của ca-nhan hầu như không chạy khi shared tải thành công.

## 3. `/thong-bao`

### 3.1. Raw, dữ liệu và trạng thái

- [QS] Khách thấy guest card “Đăng nhập để xem thông báo”, mô tả theo dõi duyệt đơn, cộng điểm, cập nhật; nút gọi `openAuthModal('/thong-bao')` (`thong-bao.html:570-586`). Modal chi tiết `#notiDetailModal` có sẵn `display:none`, gồm icon, title, time, message, link action, nút đóng (`590-612`).
- [QS] Inline script3: xóa localStorage `ganma_token`, `ganma_user_cache` (`thong-bao.html:615-619`; bản format `thong-bao__script3.js:1-5`); `var rawNotifications = []`, `var currentFilter = 'all'` (`622-623`). Trong snapshot **không có phần tử** `#notiContainer`, `#tabCountUnread`, `#btnReadAll`, `.tab-btn`, `#notiFilterTabs`; cũng không có lời gọi `fetch('/api/notifications')` trong script3.
- [SL] Nhánh đã đăng nhập do server render `#notiContainer` + tabs + nút đọc tất cả và **nhúng sẵn** dữ liệu vào `rawNotifications` (có thể thay giá trị `[]` bằng mảng JSON). Đây là suy luận mạnh vì mọi hàm render chỉ đọc biến này và init không fetch. Field của mỗi phần tử suy ra từ cách dùng: `{id, type, title, message, created_at, is_read, url?}`. Không thấy tên field backend nào khác.
- [QS] Home có `GET /api/notifications` trả `{logged_in, notifications, unread}` và gán `window._notiData = data.notifications || []` (`home__script7.js:714-730`). [SL] Nhiều khả năng cùng cấu trúc bản ghi được server đưa vào trang `/thong-bao`; endpoint này **không được gọi bởi script của `/thong-bao`** theo evidence hiện có.

### 3.2. Phân loại icon và thời gian

- `getIconClassForType(type)` (`thong-bao__script3.js:10-17`): chuẩn hóa `(type||"").toLowerCase()`; `approved→type-approved`, `pending→type-pending`, `rejected→type-rejected`, `reward|success→type-reward`, còn lại `type-info`.
- `getIconSvgForType(type)` (`19-32`): approved = dấu check trong vòng tròn; pending = đồng hồ; rejected = X trong vòng tròn; reward/success = hộp quà; info/mặc định = chuông. `getIconForType` ghép `div.noti-icon-box <class>` + SVG (`34-36`).
- `formatTime(ts)` (`38-52`): rỗng ⇒ `""`. Tạo `new Date(ts.replace(" ", "T") + "Z")`; tính `diff = floor((Date.now()-d.getTime())/1000)`. `<60` → “Vừa xong”; `<3600` → `floor(diff/60) + " phút trước"`; `<86400` → giờ trước; `<172800` → “Hôm qua”; `<604800` → ngày trước; còn lại `toLocaleDateString("vi-VN")`. Lỗi/không parse được trả nguyên `ts`. [SL] Chuỗi phải là giờ UTC không có hậu tố múi giờ; ghép `Z` cho thấy backend lưu/trả UTC. `diff` âm cũng rơi “Vừa xong”.

### 3.3. Chọn đích đến: `resolveNotificationTarget(n)`

Thứ tự ưu tiên từ trên xuống (`thong-bao__script3.js:54-141`):

| Ưu tiên | Điều kiện quan sát | `url` | `actionText` | `tagClass` | `isDirect` |
|---|---|---|---|---|---|
| 1 | `customUrl = (n.url\|\|"").trim()` khác rỗng, khác `/thong-bao`, khác `#` | chính `customUrl` | mặc định “Xem chi tiết”; nếu startsWith `/thong-ke` → “Xem đơn hàng & điểm”; `/doi-qua` → “Xem lịch sử đổi quà”; `/ca-nhan` → “Kiểm tra ví điểm” | primary; warning cho `/doi-qua`; success cho `/ca-nhan` | `true` |
| 2a | `title` hoặc `message` chứa `rút tiền`, **hoặc** `message` chứa `chuyển khoản` | `/doi-qua` | Xem lịch sử rút tiền | tag-warning | `true` |
| 2b | `title` chứa `đổi quà` hoặc `đổi thẻ`, **hoặc** `message` chứa `thẻ cào` | `/doi-qua` | Xem kho thẻ cào | tag-warning | `true` |
| 2c | `title` chứa `thưởng`, `cài app`, `giới thiệu`, `biến động điểm`, hoặc `cộng điểm` | `/ca-nhan` | Kiểm tra ví điểm | tag-success | `true` |
| 2d | `title` chứa `đơn`, `shopee`, `lazada`, **hoặc** `type` (lowercase) đúng `approved`/`pending`/`rejected` | `/thong-ke` | Xem đơn hàng & điểm | tag-primary | `true` |
| 3 | Không khớp trên | `#` | Xem thông báo | tag-info | `false` |

Chi tiết dễ bỏ sót:

- `customUrl` chỉ cần khác rỗng, không phải chuỗi bắt đầu `/`; client không allowlist scheme/host trước khi gán `window.location.href` cho nhánh direct. [QS] Với dữ liệu server tin cậy thì bình thường; [SL] nếu nội dung `url` bị kiểm soát bởi người dùng thì cần kiểm tra thêm ở backend.
- Ở nhánh fallback, các từ khóa “rút tiền/chuyển khoản/đổi quà/đổi thẻ/thẻ cào/thưởng/cài app/giới thiệu/biến động điểm/cộng điểm” được kiểm tra trên `title`, còn `message` chỉ được dùng cho vài điều kiện cụ thể (2a: `rút tiền`, `chuyển khoản`; 2b: `thẻ cào`). Comment nhắc “ngân hàng/đổi thẻ cào/voucher”, nhưng điều kiện thực tế chỉ gồm các chuỗi ở bảng. `type` reward/success **không tự động** đưa về `/ca-nhan`; phải có từ khóa tiêu đề. Tất cả so khớp bằng `indexOf` trên chuỗi đã lowercase, nên phụ thuộc dấu tiếng Việt và khoảng trắng.
- `tagClass` và `target.actionText` hầu như không được dùng lại: card không render tag; nhánh direct chỉ dùng `target.url`; nhánh modal gọi cứng `openNotiDetail(n, target.url, 'Đóng')` (`852-861`), nên nút hành động trong modal hiện **“Đóng”** và trỏ `#`, không phải “Xem thông báo”. `actionText` của target chỉ được trả về chứ không có nhánh nào dùng để hiện nhãn. [QS]
- `isOrderNotification(n)` định nghĩa là `resolveNotificationTarget(n).url === '/thong-ke'` so sánh bằng tuyệt đối (`143-146`). Vì vậy custom URL `/thong-ke?...` vẫn có `isDirect:true` và điều hướng tới đó, nhưng không được tính vào tab “Đơn hàng” vì url không bằng đúng chuỗi. Custom URL khác cũng có thể làm thông báo loại `approved` không nằm trong tab orders.

### 3.4. Render, lọc tab, click, đánh dấu đã đọc

- `escapeHtml(str)` (`thong-bao__script3.js:310-318`): falsy → `""`; ép String; thay `& < > " '` thành `&amp; &lt; &gt; &quot; &#039;`. Chỉ dùng cho title/message trong card; modal dùng `innerText`/`textContent`.
- `renderNotifications()` (`148-213`):
  - Lấy `#notiContainer`; thiếu ⇒ return. `items = rawNotifications || []`.
  - `currentFilter==='orders'` ⇒ giữ `isOrderNotification(n)`; `'system'` ⇒ giữ phần còn lại; mọi giá trị khác (kể cả rỗng tùy setFilter) ⇒ toàn bộ.
  - Rỗng: render `.empty-box` kèm tiêu đề/mô tả theo từng tab (`164-188`): mặc định “Chưa có thông báo nào”; orders “Chưa có đơn hàng & điểm”; system “Chưa có thông báo hệ thống”; luôn có link `/` “Khám phá ngay”.
  - Có dữ liệu (`192-212`): mỗi `n` tạo `<div class="noti-card [unread]" id="noti-card-${n.id}" onclick="handleNotificationClick(${n.id})">`; `isUnread = !n.is_read`; icon từ `n.type`; title `escapeHtml(n.title)`, body `escapeHtml(n.message||'')`; thời gian `formatTime(n.created_at)`; mũi tên phải. [SL] `n.id` nội suy không quote nên phải là số nguyên an toàn; id chuỗi số sẽ thành literal số và không khớp strict equality khi click. `is_read` kiểu `"0"` (chuỗi khác rỗng) bị coi là đã đọc; backend nên trả số/boolean.
- `setFilter(filter, btn)` (`320-337`): `currentFilter = filter || 'all'`; nếu `btn` rỗng hoặc là chuỗi thì tìm `.tab-btn[data-filter="<currentFilter>"]`; xóa `.active` mọi tab; thêm active cho `btn` nếu có; render lại. Không allowlist filter; không đổi URL/lưu storage.
- `bindTabEvents()` (`339-359`): (1) nếu có `#notiFilterTabs`, gắn một listener click ủy quyền: `e.target.closest('.tab-btn')`, preventDefault, đọc `data-filter || 'all'`, gọi `setFilter(f, btn)`; (2) sau đó gắn listener click trực tiếp cho **mọi** `.tab-btn` hiện có, cũng preventDefault + đọc attribute + `setFilter(f,this)`. [SL] Nút nằm trong `#notiFilterTabs` có thể kích hoạt cả hai handler trong cùng một click (không có stopPropagation/once), khiến `setFilter` và render chạy hai lần; vô hại về hiển thị nhưng là chi tiết implementation.
- `markAllAsRead()` (`361-385`): `POST /api/notifications/read`, `credentials:'same-origin'`, header `Content-Type: application/json`, **không body**. `.then(res.json)`: chỉ khi `data && data.success` mới đặt mọi `n.is_read = 1`, ẩn `#tabCountUnread`, ẩn `#btnReadAll`, render lại. Không cập nhật lạc quan trước phản hồi; response lỗi/không success hoặc lỗi mạng bị bỏ qua im lặng (`.catch(()=>{})`). Không có khóa chống click lặp.
- `initPage()` (`387-395`): `bindTabEvents()` rồi `renderNotifications()`. Nếu `document.readyState==='loading'` chờ `DOMContentLoaded`, nếu không chạy ngay.

### 3.5. `handleNotificationClick(notiId)` và modal

`handleNotificationClick` (`215-268`, gán global `268`):

1. Tìm `n` trong `rawNotifications` bằng `item.id === notiId`; không có ⇒ return.
2. Nếu `!n.is_read` (`222`):
   - Cập nhật lạc quan `n.is_read = 1`, bỏ class `.unread` khỏi `#noti-card-<id>` (`223-227`).
   - Đếm lại số chưa đọc trên toàn bộ `rawNotifications`; cập nhật `#tabCountUnread.innerText` và display `inline-block`/`none`; `#btnReadAll.style.display = unreadCount>0 ? 'flex' : 'none'` (`229-244`).
   - Gọi ngầm `POST /api/notifications/read-one`, `credentials:'same-origin'`, header `Content-Type: application/json`, body `JSON.stringify({id: notiId})`, `keepalive:true`; `.catch(()=>{})` (`246-254`). **Không await**, không kiểm tra HTTP status/body, không rollback nếu lỗi; keepalive để request sống khi trình duyệt điều hướng ngay sau đó. Nếu đã đọc từ trước thì không gọi lại API.
3. `target = resolveNotificationTarget(n)` (`257-266`). Nếu `target.isDirect && target.url && target.url !== '#'`: gọi `showInstantSkeleton(target.url)` nếu hàm tồn tại (shared transition), rồi `window.location.href = target.url` (điều hướng cùng tab). Ngược lại gọi `openNotiDetail(n, target.url, 'Đóng')`.

`openNotiDetail(n,targetUrl,actionText)` (`270-299`, export global): cần `#notiDetailModal`, thiếu thì return. Gán `innerText` title (`n.title || 'Thông báo'`), thời gian `formatTime(n.created_at)`, message (`n.message || ''`) vào `#modalMessage`; đặt `#modalIconBox.className = 'noti-icon-box ' + getIconClassForType(n.type)` và innerHTML SVG; `#modalActionBtn.href = targetUrl || '/'`; `#modalActionText.innerText = actionText || 'Xem chi tiết'`; hiện modal `display:flex`, `body.style.overflow='hidden'`. `closeNotiDetail()` (`301-308`, global) ẩn modal `display:none`, trả overflow về `""`. Không có hành vi đánh dấu đã đọc riêng cho modal ngoài bước 2.

**Response field suy ra:** `/api/notifications/read-one` không có field nào được client kiểm tra (chỉ gửi); `/api/notifications/read` cần `success` truthy để cập nhật UI; `/api/notifications` (từ home) dùng `logged_in`, `notifications`, `unread`; bản ghi thông báo dùng các field ở mục 1.

## 4. `/xoa-tai-khoan`

### 4.1. Nội dung và luồng

- [QS] Header quay lại `/ca-nhan` (`xoa-tai-khoan.html:200-210`). Tiêu đề “Xóa Tài Khoản & Dữ Liệu Ganma” (`214-219`). Cảnh báo: khi xóa, **toàn bộ thông tin đăng nhập, điểm tích lũy chưa đổi và lịch sử gắn mã bị xóa vĩnh viễn, không khôi phục** (`221-223`). Hướng dẫn: nếu đang đăng nhập trên thiết bị này bấm nút dưới (`225-228`). Nút `onclick="confirmDelete()"`; link hủy về `/ca-nhan` (`229-230`).
- [QS] `confirmDelete()` (`xoa-tai-khoan__script3.js:1-40`; raw `xoa-tai-khoan.html:235-272`):
  1. Hộp thoại `confirm` native: “Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản và toàn bộ điểm tích lũy không? Hành động này không thể hoàn tác!”; Cancel ⇒ return (`2-8`). Đây là **xác nhận duy nhất**, không nhập lại mật khẩu/OTP/gõ chữ.
  2. `POST /auth/delete-account`, `credentials:'same-origin'`, không header/body (`10`). `await res.json()` (`11`).
  3. `data.success` truthy ⇒ alert “Tài khoản của bạn đã được xóa thành công.” (`12-13`).
  4. Cứu device id: đọc `localStorage.getItem('ganma_did')`; nếu falsy thì regex cookie `/(?:^|;\s*)ganma_did=([^;]+)/`, nếu có thì `decodeURIComponent` (`14-20`).
  5. `localStorage.clear()` và `sessionStorage.clear()` phá sạch mọi key, kể cả cờ ẩn số dư (cooldown OTP vốn chỉ nằm trong RAM); nếu có `did` ghi lại `localStorage.setItem('ganma_did',did)` (`21-25`).
  6. Nếu `window.AndroidStatusBar.clearCookies` là hàm thì gọi (`26-28`).
  7. Nếu có `did`, ghi lại cookie `"ganma_did="+encodeURIComponent(did)+"; path=/; max-age=315360000; SameSite=Lax"` (`29-31`). Toàn bộ khối cứu/clear/restore bọc try/catch rỗng (`15-32`), lỗi storage/bridge bị nuốt.
  8. `window.location.replace('/')` (`33`).
  9. `data.success` falsy ⇒ alert `data.error ||` câu mặc định “Có lỗi xảy ra khi xóa tài khoản. Vui lòng thử lại sau.” (`34-36`); exception (mạng/JSON) ⇒ alert “Không thể kết nối đến máy chủ. Vui lòng thử lại.” (`37-39`). Không xóa local state/không chuyển hướng nếu thất bại.

### 4.2. Nhận xét

- **Quan sát:** sau khi server báo xóa thành công, client vẫn cố ý giữ `ganma_did` (localStorage + cookie) trong khi xóa mọi storage khác; gọi bridge xóa cookie native nếu có. JS không tự xóa `ganma_ref` hay cookie HttpOnly auth; việc thu hồi phiên/clear cookie native phụ thuộc server/bridge. [SL] `clearCookies()` có thể xóa cả cookie `did`, nên bước ghi lại sau đó là để khôi phục định danh thiết bị. `ganma_did` phục vụ chống gian lận/nhiều tài khoản cùng thiết bị và referral (mục 5), nên giữ lại nghĩa là giới hạn theo thiết bị vẫn tồn tại sau khi tài khoản bị xóa.
- **Quan sát:** trang không tự kiểm tra đăng nhập; khách vẫn thấy nút. Gửi khi chưa đăng nhập sẽ nhận JSON lỗi/không success và hiện alert. Không có trạng thái loading/disable nút, có thể bấm lặp. [SL] Backend xác thực bằng cookie phiên, thực thi xóa; client chỉ phản ánh.
- **Đối chiếu chính sách:** policy nói xóa vĩnh viễn dữ liệu tài khoản khỏi DB khi nhận yêu cầu (`chinh-sach-bao-mat.html:254-260`); trang xóa nêu cụ thể thông tin đăng nhập, điểm chưa đổi, lịch sử gắn mã (`xoa-tai-khoan.html:221-223`). Không có backend để xác minh thời hạn/xóa thật hay dữ liệu nào được giữ lại ngoài `ganma_did` phía client.

## 5. `/gioi-thieu`, mã `ref`, cookie và logic referral

### 5.1. Chương trình hiển thị trên trang

| Mục | Nội dung quan sát | Nguồn |
|---|---|---|
| Hero | Tag “Thưởng giới thiệu 30%”; H1 “Mời bạn mới, nhận hoa hồng 30%”; mô tả nhận **riêng 30% điểm thưởng** trên mỗi đơn bạn bè được duyệt trong **3 tháng**, bạn bè vẫn nhận đủ **100% điểm** | `gioi-thieu.html:618-625` |
| Khách | Nút `/?login=1&next=/gioi-thieu`, onclick chặn mặc định để `openAuthModal('/gioi-thieu')`; subtitle modal “Đăng nhập để lấy link giới thiệu nhận hoa hồng” | `gioi-thieu.html:627-630,1114` |
| Thống kê | “Thống kê của bạn”: pill “Đăng nhập ›” cùng URL login; “Đã giới thiệu” = `0`; “Thu nhập giới thiệu” = `0đ` | `gioi-thieu.html:634-663` |
| 3 bước | (1) Chia sẻ/sao chép link riêng; (2) bạn mới tạo tài khoản trong 24 giờ và mua sắm tích điểm; (3) hệ thống tự cộng thưởng 30% liên tục suốt 3 tháng | `gioi-thieu.html:665-689` |
| Điều kiện thành viên | “Áp dụng cho thành viên đã tích luỹ đủ **10,000đ điểm thưởng** trên hệ thống Ganma.” | `gioi-thieu.html:695-700` |
| Hoa hồng | Nhận riêng **30% điểm thưởng** trên mỗi đơn hàng được duyệt của bạn mới trong vòng **3 tháng** kể từ khi đăng ký thành công | `gioi-thieu.html:701-706` |
| Ví dụ | Bạn giới thiệu A; A được cộng 10.000đ và vẫn nhận đủ 10.000đ; Ganma thưởng riêng cho bạn 3.000đ = 30% của A | `gioi-thieu.html:709-717` |
| Hiệu lực link | Link chỉ hiệu lực **24 giờ** kể từ lúc bạn bè nhấn vào; bạn bè phải đăng ký trong thời gian này để hệ thống ghi nhận | `gioi-thieu.html:719-727` |
| Từ chối thưởng | Gian lận gồm **nhiều tài khoản trên cùng một thiết bị** hoặc **tự giới thiệu bản thân** | `gioi-thieu.html:729-736` |
| Thời hạn chương trình | Áp dụng đến khi có thông báo mới | `gioi-thieu.html:739` |

[SL] “Thành viên đã tích lũy đủ 10,000đ điểm thưởng” là điều kiện đối với người được nhận hoa hồng giới thiệu (người mời), không phải mức tối thiểu của đơn bạn mới; trang không định nghĩa thêm thời gian/cách tính “tích luỹ đủ” ngoài câu chữ trên. Quyền lợi người mời là điểm thưởng riêng, không trừ vào 100% của bạn mới.

### 5.2. Trạng thái đã đăng nhập và JS sao chép/chia sẻ

- [QS] Raw khách **không có** DOM `#refLinkInput`, `#btnCopyRef`; các ID này chỉ xuất hiện trong script (`gioi-thieu.html:745-799`). CSS vẫn có `.hero-ref-box`, `.ref-input-wrap`, `.ref-input`, `.btn-share-ref`, `.stats-pill-link` (`263-334,381-410`). [SL] Server thay khối CTA khách bằng hộp link cá nhân (input readonly + nút sao chép/chia sẻ) và thay hai số 0 bằng thống kê thật khi đăng nhập. Tên field backend cho số lượng/doanh thu referral **không có trong evidence**.
- `copyRefLink()` (`gioi-thieu__script4.js:22-45`, raw `gioi-thieu.html:765-785`): đọc `el = #refLinkInput`, thiếu ⇒ return. Lấy `val = el.value || ""` tại thời điểm gọi (không hardcode link). Nếu `navigator.clipboard && writeText`: `writeText(val).then(markCopiedBtn + toast “Đã sao chép link giới thiệu!”)`; `.catch` fallback `el.select(); document.execCommand('copy')` rồi vẫn markCopied+toast. Không có Clipboard API cũng fallback tương tự. Giá trị trả về của `execCommand('copy')` không được kiểm tra. [QS] Nếu input không có value, vẫn có thể báo đã chép chuỗi rỗng khi fallback; thực tế server phải render value.
- `markCopiedBtn()` (`12-21`): `#btnCopyRef.textContent = "Đã chép ✓"`, thêm class `copied`; sau 1800ms trả “Sao chép”, bỏ class. Nếu thiếu nút, chỉ bỏ qua phần đổi nút; toast vẫn chạy.
- `showToast(msg)` (`1-11`): `#toast.textContent=msg`, thêm `.show`; clear timer cũ; sau 2400ms bỏ `.show`. Không lưu state.
- `shareRefLink()` (`46-60`): cần input tồn tại và `value` truthy, nếu không return. Nếu `navigator.share`: gọi `share({title:"Ganma - Mua sắm Shopee tích điểm hoàn tiền", text:"Đăng ký Ganma qua link của mình để săn mã giảm giá & tích điểm hoàn tiền Shopee nhé!", url: el.value})`; `.catch(function(){})` nuốt lỗi kể cả người dùng hủy. Không gọi `markCopiedBtn`. Không có Web Share API ⇒ gọi `copyRefLink()`.
- `script1` chỉ thêm class UA (`ganma-app`, `is-zalo`, `is-apple-device`) + overflow; `script3` ép overflow visible/clip; `script5` là auth modal dùng chung, fallback next `/gioi-thieu` (`gioi-thieu__script1.js:1-24`, `script3.js:1-6`, `script5.js:1-404`; raw `gioi-thieu.html:599-605,745-799,1078-1206,1212-1571`).
- **Không có lời gọi API nào trong các script riêng của `/gioi-thieu`:** không fetch thống kê, không fetch tạo link, không đọc `location.search`, không đặt/đọc cookie. [SL] Link cá nhân, số liệu referral là server render; sao chép/chia sẻ thuần client.

### 5.3. Bắt mã `ref` và cookie `ganma_ref` — nằm ở home, không nằm ở trang giới thiệu

[QS] Logic duy nhất trong toàn bộ evidence là inline script của trang chủ, trong `DOMContentLoaded` (`evidence/inline/home__script7.js:366-377`; bản format `home__script7.js:392-403`; raw `evidence/pages/home.html:1911-1922`):

```js
const params = new URLSearchParams(window.location.search);
// Bắt mã thiết bị
if (!document.cookie.includes('ganma_did=')) {
  document.cookie = "ganma_did=" + generateUUID() + "; path=/; max-age=315360000";
}
// Bắt link ref
if (params.get('ref')) {
  document.cookie = "ganma_ref=" + params.get('ref') + "; path=/; max-age=86400";
}
```

Phân tích:

1. **Nguồn mã:** query parameter tên `ref` của URL trang chủ, được `URLSearchParams` giải mã phần trăm. Chỉ cần `params.get('ref')` truthy (khác rỗng); không kiểm tra định dạng/độ dài/ký tự, không chuẩn hóa hoa thường, không kiểm tra mã có tồn tại. Giá trị được nội suy trực tiếp vào chuỗi cookie, không `encodeURIComponent`; ký tự `;`, khoảng trắng... có thể ảnh hưởng cú pháp cookie. [SL] Mã referral thực tế do server sinh và phải được kiểm tra khi đăng ký; client chỉ là bộ thu.
2. **Tên và thuộc tính cookie:** `ganma_ref=<ref>; path=/; max-age=86400`. Phạm vi toàn site, sống 86400 giây = **24 giờ** kể từ lần ghi. Không đặt `HttpOnly`, `Secure`, `SameSite`, `Domain` tường minh trong đoạn này; đây là cookie do JS ghi nên không thể HttpOnly. Trùng khớp với thể lệ “hiệu lực 24 giờ kể từ khi bạn bè nhấn vào”.
3. **Ghi đè/không ghi:** mỗi lần vào trang chủ có `ref` truthy sẽ ghi đè `ganma_ref` và làm mới 24 giờ, kể cả đã có cookie cũ. Vào trang chủ không có `ref` thì không chạm cookie cũ; cookie hết hạn theo max-age. Không có logic ưu tiên referral đầu tiên hay kiểm tra trùng ở client.
4. **Chỉ chạy trên trang chủ:** mã nằm trong script inline của home; các script `/gioi-thieu` không có đoạn tương đương. [SL] Link được chia sẻ phải đưa người nhận tới trang `/` kèm `?ref=<mã>` (thường dạng `https://ganma.vn/?ref=...` hoặc đường dẫn tương đối `/?ref=...`) để được bắt. Vì `#refLinkInput.value` không có trong snapshot, host/path/format mã chính xác chưa xác minh được; không nên tự bịa mã. CTA đăng nhập của trang giới thiệu là `/?login=1&next=/gioi-thieu`, không mang `ref`.
5. **Không gửi `ref` trong payload đăng ký:** `submitLocalAuth('register')` chỉ gửi `{email,password,otp}` (`ca-nhan__script4.js:337-349`); Google/Apple chỉ là điều hướng với `next`. [SL] Server nhận attribution bằng cách đọc cookie `ganma_ref` đi kèm request `/auth/register` hoặc callback OAuth (path `/`, cùng origin). Không thấy client gửi mã trong JSON hay header tùy biến. Việc server xác thực mã, gắn referral, xóa cookie, tính thưởng không quan sát được trong code client.
6. **Liên hệ với luật referral:** thời hạn cookie 24h khớp điều kiện đăng ký trong 24h; thưởng 30% trên điểm của mỗi đơn được duyệt trong 3 tháng kể từ đăng ký thành công; thưởng referral không tính vào điểm hạng thành viên (`hang-thanh-vien.html:402`). Điều kiện/từ chối do backend quyết định; client không có mã kiểm tra gian lận ngoài device id.
7. **Không nhầm với affiliate:** `/api/generate-affiliate-link` chỉ xuất hiện ở `tich-diem.html` (`evidence/api/endpoint-index.json:345-348`, `evidence/api/endpoint-contexts.txt:643-644`) để tạo link tiếp thị Shopee theo URL sản phẩm; không được gọi trong `/gioi-thieu` hay các script khách của home. “Affiliate link” khác “referral link mời bạn mới”.

### 5.4. `ganma_did` — định danh thiết bị dùng cho chống gian lận

- [QS] Home khi thiếu cookie `ganma_did=` sinh UUID kiểu v4 bằng `generateUUID()` (`home__script7.js:383-390,396-399`): regex `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx`, thay `x` bằng nibble ngẫu nhiên của `Math.random()*16|0`, `y` bằng `(r & 0x3)|0x8`. Đây không phải CSPRNG. Ghi cookie `ganma_did=<uuid>; path=/; max-age=315360000` (~3650 ngày, comment “10 năm”), không có SameSite/Secure/HttpOnly tường minh. Chỉ kiểm tra chuỗi con `ganma_did=` trong `document.cookie`.
- [QS] Shared `syncDeviceId()` (`shared_app_transitions.js:1438-1471`) có thứ tự lấy: (1) native `AndroidStatusBar.getDeviceId()` nếu có, tiền tố `android_` + trim; (2) cookie `ganma_did` giải mã; (3) `localStorage.ganma_did`; (4) tự sinh `"did_" + Date.now().toString(36) + Math.random().toString(36).substring(2,12)`. Sau đó ghi cả `localStorage.setItem('ganma_did', did)` và cookie `encodeURIComponent(did) + "; path=/; max-age=315360000; SameSite=Lax"` (try/catch riêng).
- [QS] `ganma_did` được gửi làm `device_id` trong native Google login (`shared_app_transitions.js:1312-1322,1042-1052`), native Apple login (`1161-1172`) và đăng ký nhận thông báo (`1530-1537`); cũng là `device_id` gửi `/api/claim-app-reward` (`1495-1504`). `/xoa-tai-khoan` giữ lại giá trị này (mục 4).
- [SL] `did` là dấu vân tay thiết bị phục vụ “nhiều tài khoản trên cùng một thiết bị”/chống lạm dụng. Trên trình duyệt thường, giá trị UUID sinh bởi home là nguồn chính; shared có thể sinh lại định dạng `did_...` nếu home chưa chạy. Native Android ưu tiên ID do app cung cấp nên giá trị có thể khác UUID web.

## 6. `/hang-thanh-vien` và shared rank

### 6.1. Dữ liệu TIERS nhúng đầy đủ

[QS] `TIERS` là mảng JSON 5 object nhúng literal trong raw tại `hang-thanh-vien.html:412` (cùng giá trị trong `evidence/inline/hang-thanh-vien__script4.js:2`; bản format tách dòng tại `evidence/pretty/hang-thanh-vien__script4.js:2-40`). Không gọi API để lấy; server nhúng trực tiếp cùng `CURRENT_TIER = 1` (`hang-thanh-vien.html:413`; `inline/...script4.js:3`).

| `tier` | `slug` | `name` | `shimmer` | `accent` | `min_points` | `min_text` |
|---:|---|---|---|---:|---:|---|
| 1 | `tan-binh` | Tân binh | `false` | `#64748B` | `0` | `0đ` |
| 2 | `tho-san` | Thợ săn | `false` | `#10B981` | `30000` | `30.000đ` |
| 3 | `cao-thu` | Cao thủ | `true` | `#2563EB` | `150000` | `150.000đ` |
| 4 | `chien-than` | Chiến thần | `true` | `#9333EA` | `500000` | `500.000đ` |
| 5 | `huyen-thoai` | Huyền thoại | `true` | `#D97706` | `1500000` | `1.500.000đ` |

[SL] Diễn giải ngưỡng nếu backend xét từ hạng cao xuống/thấp lên theo `min_points`:

| Hạng | Khoảng điểm hạng 90 ngày (đã duyệt) suy luận |
|---|---|
| 1 Tân binh | `0 ≤ điểm < 30.000` |
| 2 Thợ săn | `30.000 ≤ điểm < 150.000` |
| 3 Cao thủ | `150.000 ≤ điểm < 500.000` |
| 4 Chiến thần | `500.000 ≤ điểm < 1.500.000` |
| 5 Huyền thoại | `điểm ≥ 1.500.000` |

Đây là suy ra từ các ngưỡng tối thiểu; client **không** tự tính hạng. Trong snapshot khách `CURRENT_TIER = 1` là literal. [SL] Với thành viên đã đăng nhập server thay bằng hạng thực (và có thể thay điểm, tên, email, avatar, thanh tiến độ). `shimmer` và `accent` có mặt trong dữ liệu nhưng script inline không đọc hai field này; accent thực tế của CSS không lấy từ JS TIERS (shared dùng bảng màu cứng riêng). Không có bằng chứng chúng điều khiển quyền lợi gì.

### 6.2. Luật xét hạng hiển thị cho người dùng

Từ `hang-thanh-vien.html:387-406`:

1. **Định nghĩa điểm hạng:** tổng điểm hoàn của các đơn mua hàng đã chuyển trạng thái **Đã duyệt** trong **90 ngày gần nhất**; `1 điểm = 1đ`; đơn chờ duyệt hoặc bị hủy không tính; rút tiền/đổi thẻ không làm giảm điểm hạng (`389,401`).
2. **Khoản loại trừ:** tiền thưởng Đua Top, thưởng tải ứng dụng, điểm hoa hồng giới thiệu bạn bè, điểm cộng sự kiện không tính vào điểm xét hạng (`402`).
3. **Cập nhật cuốn chiếu:** hệ thống tự cập nhật hằng ngày theo cửa sổ 90 ngày gần nhất; đạt mốc lên hạng ngay; rút tiền/đổi quà không làm tụt điểm hạng (`403`).
4. **Đồng bộ hiển thị & rớt hạng:** khung avatar + huy hiệu đồng bộ trên hồ sơ Cá nhân, bảng xếp hạng Đua Top, bình luận Săn Deal; đơn bị hoàn trả hoặc quá hạn 90 ngày làm điểm dưới mốc thì hạng điều chỉnh tương ứng (`404`).
5. **Chống gian lận:** cấm đặt đơn ảo, tạo nhiều tài khoản hoặc gian lận nâng hạng; Ganma có quyền thu hồi hạng và điều chỉnh mốc khi cần (`405`).

[SL] Vì là cửa sổ trượt 90 ngày và có thể giảm khi đơn hoàn/quá hạn, hạng không phải “cao nhất từng đạt” và cũng không bị trừ bởi tiêu điểm. Công thức/thời điểm job backend không có trong client.

### 6.3. Hero và tương tác client

- [QS] Khách: section `.htv-hero.gm-hero-t1`, avatar `/static/logo.jpg` alt “Khách ghé thăm”, frame tier 1; tên “Khách ghé thăm” + badge `.gm-rank-1` “Tân binh”; dòng “Đăng nhập để tích điểm và thăng hạng”; nút neo “Quy định” tới `#quy-dinh-hang` (`hang-thanh-vien.html:356-368`).
- [QS] Điểm: nhãn “Điểm hạng 90 ngày (đã duyệt)” giá trị `0đ`; “Hạng hiện tại” `Bậc 1/5`; progress `.htv-bar-fill` width `0%`; meta “Tân binh · 0đ” / “Thợ săn · 30.000đ” (`369-383`). CTA `/?login=1&next=/hang-thanh-vien`, onclick nếu có `openAuthModal` thì preventDefault và mở modal với `/hang-thanh-vien` (`384`). [SL] Các giá trị này do server điền; thanh tiến độ hiện tại 0% vì khách 0 điểm.
- [QS] `render()` trong script inline (`hang-thanh-vien.html:416-451`; pretty `hang-thanh-vien__script4.js:44-98`):
  - Cần đủ `#tierStrip`, `#perkBox`, `window.GanmaRank`; thiếu ⇒ return (`416-419`). Vì vậy trang phải tải `user-ranks.js` trước (raw line31); nếu lỗi tải thì hai vùng trống, không có fallback.
  - `TIERS.map`: tạo `<button type="button" class="tier-chip[ active]" data-tier="${t.tier}">`; bên trong `GanmaRank.renderMedallion(t.tier,48)`, `.tier-chip-name` tên hạng, nếu là `CURRENT_TIER` thêm `<span class="tier-chip-you">Bạn</span>`, còn lại span placeholder height14 (`421-429`).
  - Gắn click cho từng chip: `viewingTier = Number(this.dataset.tier || 1); render();` — render lại toàn bộ strip và perk, gắn lại listener (`431-436`). Chỉ là state bộ nhớ, mặc định `viewingTier = CURRENT_TIER` (`414`), không lưu storage/không gọi API.
  - `vt = TIERS.find(t.tier===viewingTier) || TIERS[0]`; `reached = CURRENT_TIER >= vt.tier` (`438-439`). Trạng thái: bằng hạng hiện tại → `● Hạng hiện tại`; thấp hơn → `✓ Đã mở khoá`; cao hơn → `Chưa đạt` (`440`). Class `perk-status` thêm `locked` chỉ khi `!reached` (`445`).
  - Nội dung `#perkBox`: header gồm `GanmaRank.renderBadge(vt)` (truyền cả object nên dùng `vt.name`) + trạng thái; **một** `.perk-row` với nhãn `📈 Điểm cần đạt (90 ngày)` và giá trị `vt.min_text` (`442-450`).
- **Không có bảng quyền lợi/quà khác trong snapshot:** CSS có `.perk-box`, `.perk-head`, `.perk-row`, `.rule-list` nhưng JS chỉ sinh đúng một dòng điểm cần đạt; không thấy mô tả đặc quyền riêng cho từng hạng (ngoài màu sắc/huy hiệu/khung avatar, shimmer). Các field `shimmer`, `accent` không được script này dùng.
- Ra ngoài script4, trang còn có auth modal script5 (bản sao script4 của ca-nhan, default `/hang-thanh-vien`, raw `hang-thanh-vien.html:868+`) nên khách có thể đăng nhập ngay tại trang; đăng nhập thành công reload để server render hạng thật. Không có fetch dữ liệu hạng riêng.

### 6.4. `shared_user_ranks.js` — renderer thuần client

Nguồn: `evidence/pretty/shared_user_ranks.js:1-312`; bản raw/static: `evidence/raw/user-ranks.js_v_1`, `evidence/static/user-ranks.js__258c7611`. IIFE nhận `window`, `"use strict"`, không fetch, không đọc/ghi storage/cookie, không event global ngoài xuất `window.GanmaRank` cuối file (`305-312`). `TIER_NAMES` nội bộ map 1..5 giống tên TIERS (`5-11`), `uidCounter` tăng dần (`13`).

**Hàm phụ:**

- `esc(s)` (`15-22`): `null/undefined→""`; ép String; escape `& < > " '` (single quote thành `&#39;`). Dùng cho tên, URL ảnh, alt, initial trong markup.
- `safeAvatarUrl(url)` (`24-29`): trim; rỗng → `""`; chỉ chấp nhận chuỗi khớp `/^https?:\/\//i` hoặc bắt đầu `/`; còn lại trả `""`. Do đó `http(s)` và đường dẫn gốc `/...` được phép; `javascript:`, `data:`, `blob:` bị loại. Chuỗi bắt đầu `//` cũng khớp `indexOf("/")===0` (protocol-relative vẫn được chấp nhận).
- `badgeIconSvg(tier,isAdmin)` (`31-47`): nếu `isAdmin` trả ngay SVG ngôi sao 5 cánh bất kể tier. Ngược lại `switch(Number(tier)||1)`: `2` = vòng tròn đồng tâm (bia ngắm); `3` = viên kim cương/đá nhiều mặt; `4` = tia sét; `5` = vương miện; `default` (1 và giá trị khác không khớp) = khiên có ngôi sao bên trong. Các SVG `fill=currentColor`, `aria-hidden=true`.

**Bảng tier, icon và khung avatar (`frameSvg` dòng 49-188; CSS `evidence/raw/user-ranks.css_v_1:73-155`):**

| Tier | Tên | Icon badge | Khung SVG / gradient | Hiệu ứng CSS |
|---:|---|---|---|---|
| 1 | Tân binh | Khiên + sao | Khung bạc/xám mặc định `gmf1_`: gradient `#f1f5f9 → #94a3b8 → #475569`; vòng ngoài bán kính 44, viền 6; vòng trong trắng mờ r40; chân cung dưới + kim cương trắng nhỏ | Badge nền xám `#94a3b8→#475569`, không shimmer, không glow frame; medallion xám nhạt |
| 2 | Thợ săn | Bia ngắm | Khung lục bảo `gmf2_`: gradient `#a7f3d0 → #10b981 → #047857`; vòng ngoài r44 viền 6.5; vòng trong r39.5 `#d1fae5`; đỉnh giống vương miện nhỏ + kim cương `#34d399`, hai cánh hai bên, chân cung dưới, chấm tròn `#ecfdf5`/viền `#047857` | Badge xanh lục `#34d399→#059669`, không shimmer/glow; medallion xanh bạc hà |
| 3 | Cao thủ | Đá quý nhiều mặt | Khung xanh dương `gmf3_`: gradient `#bae6fd → #3b82f6 → #1d4ed8`; vòng ngoài r44 viền 7; vòng trong r39 `#e0f2fe` nét đứt `5 3`; hai cánh bên, đỉnh kim cương `#38bdf8` viền trắng, chân cung dưới, kim cương nhỏ giữa đáy `#e0f2fe`/`#1d4ed8` | Badge xanh `#38bdf8→#1d4ed8`, có `has-shimmer` (vệt sáng chạy); frame không glow riêng; medallion xanh dương nhạt |
| 4 | Chiến thần | Tia sét | Khung tím `gmf4_`: gradient `#f5d0fe → #a855f7 → #581c87`; vòng ngoài r43.5 viền 7.5; vòng trong r38.5 `#fae8ff`; cánh bên lớn + hai mảnh trong `#e879f9`; đỉnh dạng vương miện nhọn `#fae8ff`; kim cương giữa đỉnh `#f0abfc`; chân cung dưới có viền; chấm tròn `#fdf4ff`/`#7e22ce` | Badge tím `#c084fc→#6d28d9`, bóng tím, `has-shimmer`; frame animation `gmRankGlowPurple` 2.8s (drop-shadow tím); medallion tím |
| 5 | Huyền thoại | Vương miện | Khung vàng `gmf5_`: gradient `#fef08a → #f59e0b → #b45309 → #fde047`; vòng ngoài tâm y63 r42 viền 7.5; vòng trong r37 `#fef9c3`; vương miện đỉnh có ba viên tròn vàng, hai cánh bên + mảnh trong `#fde047`, chân cung dưới, kim cương `#fffbeb`/`#d97706` | Badge vàng `#fde047→#f59e0b→#b45309`, chữ nâu tối, bóng vàng, `has-shimmer`; frame animation `gmRankGlowGold` 2.4s; medallion vàng |

Chi tiết triển khai:

- `frameSvg(tier,uid)` (`49-188`): chuẩn hóa `t=Math.min(5,Math.max(1,Number(tier)||1))`; `id = String(uid || "u" + ++uidCounter).replace(/[^a-zA-Z0-9_]/g,"")`; ghép vào id gradient `gmf{t}_{id}`. Trả chuỗi `<svg class="gm-frame-svg" viewBox="0 0 120 120" fill="none" aria-hidden="true">...`. Tier 2/3/4/5 có nhánh riêng; tier1 và mọi giá trị không khớp khác rơi cuối hàm (nhưng đã clamp). [SL] Nếu caller truyền `uid` tùy ý, sau khi lọc ký tự có thể rỗng/trùng; renderAvatar/renderMedallion không truyền `uid` nên dùng bộ đếm nội bộ `u1`, `u2`... mỗi lần render; ID chỉ cần duy nhất trong document tại thời điểm render.
- `renderBadge(tierOrObj,opts)` (`190-220`):
  - `opts=opts||{}`; `isAdmin=!!opts.isAdmin`; `sizeCls`: `' xs'` nếu `opts.size==='xs'`, `' sm'` nếu `'sm'`, còn lại rỗng (giá trị khác không validate).
  - Admin: trả `<span class="gm-rank-badge{size} gm-rank-admin has-shimmer">` + icon sao + `<span>Admin</span>`; bỏ qua tier/name.
  - Thường: `tier = typeof tierOrObj==='object' && tierOrObj ? Number(tierOrObj.tier||1) : Number(tierOrObj||1)`; clamp `1..5`; `name = object && tierOrObj.name ? tierOrObj.name : TIER_NAMES[tier] || 'Tân binh'`; `shimmerCls = tier>=3 ? ' has-shimmer' : ''`.
  - Trả `<span class="gm-rank-badge{size} gm-rank-{tier}{shimmer}">` + `badgeIconSvg(tier,false)` + `<span>` + `esc(name)` + `</span></span>`. Tên object do server cung cấp được ưu tiên hơn tên chuẩn theo tier, và được escape. CSS `.has-shimmer::after` tạo vệt trắng nghiêng chạy 2.6s vô hạn (`user-ranks.css_v_1:63-71`); `.gm-rank-admin` gradient hồng/tím (`97-100`).
- `renderAvatar(tier,avatarUrl,name,size)` (`222-267`):
  - Clamp tier; `sz=Number(size)||46`; `inner=Math.round(sz*0.65)`; `topOffset = t===5 ? Math.round(sz*0.03) : 0` (chỉ tier5 dịch xuống 3% để cân vương miện); `fz=Math.max(11,Math.round(inner*0.4))`.
  - `safeUrl=safeAvatarUrl(avatarUrl)`. Initial = ký tự đầu của `String(name||'G').trim()` hoặc `'G'`, uppercase, escape.
  - Nếu có URL an toàn: `<img src=esc(safeUrl) alt=esc(name) data-initial=esc(initial) referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="...">`; khi ảnh lỗi, ẩn ảnh (`this.style.display='none'`) và đặt `parentNode.textContent` bằng `dataset.initial||'G'` (chữ cái đầu thay ảnh). Không URL: `<span>` initial.
  - Trả `<div class="gm-avatar-frame gm-tier-{t}" style="width:{sz}px;height:{sz}px;"><div class="gm-avatar-core" style="width:{inner}px;height:{inner}px;font-size:{fz}px;margin-top:{topOffset}px;">{innerHtml}</div>{frameSvg(t)}</div>`. CSS core hình tròn, nền gradient cam đỏ `#ff7a59→#ee4d2d`, chữ trắng đậm; frame absolute z-index2 đè lên (`user-ranks.css_v_1:102-147`).
- `renderMedallion(tier,size)` (`269-303`): clamp; `sz=Number(size)||54`; `inner=Math.round(sz*0.65)`; `iconSz=Math.round(inner*0.56)`; `topOffset` tier5 = `Math.round(sz*0.03)`; trả `.gm-avatar-frame.gm-tier-{t}` cùng kích thước; core `.gm-medallion-core.gm-medallion-{t}` chứa `<span style="width:{iconSz}px;height:{iconSz}px;display:inline-flex;">` + `badgeIconSvg(t,false)` (không có tên/chữ cái, không option admin), rồi `frameSvg(t)`. CSS màu nền/icon từng medallion tại `user-ranks.css_v_1:124-138`; tier4/5 frame có glow animation (`149-155`).
- `window.GanmaRank = {renderBadge, renderAvatar, renderMedallion, frameSvg, badgeIconSvg}` (`305-311`). Đây là API dùng chung: home dùng renderAvatar/renderBadge (sm) cho drawer/card hồ sơ (`home__script7.js:479-487,525-528,604-617`); hang dùng medallion+badge; `dua-top`/`san-deal` dùng avatar/badge theo `member_rank` (`evidence/pretty/dua-top__script4.js:379-385,432-437`, `evidence/pretty/san-deal__script5.js:865-875`). Không có dữ liệu điểm hay quyền lợi trong renderer; toàn bộ màu/khung/icon là hardcode theo tier 1..5, admin là biến thể riêng.

## 7. Các endpoint được gọi — bảng tổng hợp

### 7.1. Fetch/XHR trực tiếp trong các script được giao

| Endpoint | Method, query/body | Response field client thực sự đọc/kiểm tra | Nơi gọi, điều kiện |
|---|---|---|---|
| `/api/update-phone` | `POST`, JSON `{phone}`; `credentials:'same-origin'`; `Content-Type: application/json` | Thành công nếu `status==="ok"` **hoặc** `success` truthy; đọc `phone` (tùy chọn, fallback chuỗi đã nhập); thất bại `error` hoặc `msg` | `ca-nhan__script3.js:17-37`; `/tai-khoan` cùng nội dung; cũng có ở home `home__script7.js:795-809` |
| `/auth/logout` | `POST`, `credentials:'same-origin'`, không body. Nhánh fallback ca-nhan không header; shared thêm `Accept: application/json` | Ca-nhan fallback không đọc response, luôn redirect trong `finally`. Shared yêu cầu `response.ok`; không đọc JSON | `ca-nhan__script3.js:77-87`; shared `app_transitions.js:6-27`; cũng home |
| `/auth/send-otp` | `POST`, JSON `{email, type:'reg'\|'forgot'}`; `Content-Type: application/json`; không credentials tường minh | Thành công cần `res.ok && data.success`; đọc `message`; thất bại đọc `error`, fallback `message`; lỗi parse dùng `res.status` để tạo thông báo | `ca-nhan__script4.js:226-280`; bản sao ở thong-bao/gioi-thieu/hang |
| `/auth/reset-password` | `POST`, JSON `{email, otp, new_password}`; header JSON; không credentials tường minh | `success` boolean; thành công đọc `message`; thất bại đọc `error` | `ca-nhan__script4.js:282-308`; các trang có auth modal |
| `/auth/login` | `POST`, JSON `{email, password}`; header JSON; không credentials tường minh | `success`; thất bại `error` | `ca-nhan__script4.js:319-362`, endpoint chọn ở `343`; các trang có auth modal |
| `/auth/register` | `POST`, JSON `{email, password, otp}`; header JSON; không credentials tường minh | `success`; thất bại `error` | `ca-nhan__script4.js:319-362`, payload `337-341`; các trang có auth modal |
| `/auth/login/google` | Điều hướng GET `<a href>`, query `next=<encodeURIComponent(route)>` | Không đọc bằng JS; server OAuth redirect + set cookie [SL] | Raw links `ca-nhan.html:1079`; cập nhật href động `ca-nhan__script4.js:31-36`; có ở cả 4 trang auth modal |
| `/auth/login/apple` | Điều hướng GET `<a href>`, query `next=...`; chỉ hiện trên thiết bị Apple qua CSS/class | Không đọc bằng JS; server callback + cookie [SL] | `ca-nhan.html:1088`; `ca-nhan__script4.js:34-36,387-404` |
| `/api/notifications/read-one` | `POST`, JSON `{id:notiId}`, `credentials:'same-origin'`, `Content-Type: application/json`, `keepalive:true` | **Không đọc field nào**; bỏ qua cả HTTP status lẫn body; chỉ `.catch` nuốt lỗi | `thong-bao__script3.js:246-254`; chỉ khi click một thông báo chưa đọc |
| `/api/notifications/read` | `POST`, `credentials:'same-origin'`, `Content-Type: application/json`, **không body**, không keepalive | Chỉ `data.success` truthy; không đọc field khác | `thong-bao__script3.js:361-385` (handler `markAllAsRead`) |
| `/auth/delete-account` | `POST`, `credentials:'same-origin'`, không header/body | `success` boolean; thất bại `error` | `xoa-tai-khoan__script3.js:10-39`; cũng home `home__script7.js:824-857` |
| `/api/time?t=<Date.now()>` | `GET`, query `t` là timestamp ms hiện tại, `{cache:'no-store'}`; không credentials tường minh | Bắt buộc có `server_time` dạng số **giây** (client `*1000`); không đọc field khác | `dong-ho__script4.js:67-98`; gọi lúc load, theo interval, và khi chọn lại nguồn server |

Không có fetch/XHR/WebSocket/EventSource/sendBeacon nào khác trong các inline script thuộc `/ca-nhan`, `/thong-bao`, `/xoa-tai-khoan`, `/gioi-thieu`, `/hang-thanh-vien`, `/dong-ho`, `/chinh-sach-bao-mat`, `/meo`. [QS] Kiểm tra toàn bộ inline được trích và đối chiếu raw. `/hang-thanh-vien` và `/gioi-thieu` chỉ có thêm các endpoint auth qua modal dùng chung; nếu không bấm đăng nhập thì không phát request nào từ code riêng.

### 7.2. Endpoint phát sinh từ shared loader trên các trang này (không phải code riêng của trang)

| Endpoint | Method, payload/query | Response field client dùng | Trigger / ghi chú |
|---|---|---|---|
| `/api/auth/google-native` | `POST`, JSON `{id_token,next:dest,device_id}`; `credentials:'same-origin'`; JSON header | `success`; thành công `redirect` (fallback `/`), lỗi đọc `message` để alert. OneTap thành công chỉ reload, không dùng redirect | Hai nơi gọi: callback native bridge `window.onGoogleNativeSuccess` (`shared_app_transitions.js:1041-1076`) và Google One Tap (`1307-1341`). `dest` lấy từ `next` trên href/nút hoặc pathname; với ca-nhan có thể là `/ca-nhan`. OneTap chỉ chạy khi không phải app, chưa thấy dấu hiệu đã đăng nhập (`1240-1259`), tải thêm script ngoài `https://accounts.google.com/gsi/client` (`1256-1291`) |
| `/api/auth/apple-native` | `POST`, JSON `{id_token,user,name,next:dest,device_id}`; `credentials:'same-origin'`; JSON header | `success`, `redirect` fallback `/`, lỗi `message` | Chỉ plugin iOS `Capacitor.Plugins.GanmaAppleAuth.signIn()` có idToken (`shared_app_transitions.js:1119-1206`). Không có nhánh OneTap Apple |
| `/api/notifications/register-device` | `POST`, JSON `{fcm_token:cleanToken,device_id:did,platform:'android'\|'ios'}`, `credentials:'same-origin'`, JSON header | Chỉ `success` truthy; thành công lưu `localStorage.ganma_registered_fcm_token` | Shared đăng ký FCM sau `DOMContentLoaded` + 1200ms nếu là app (`shared_app_transitions.js:1526-1608`): Android lấy `AndroidStatusBar.getFcmToken()`, iOS dùng plugin `GanmaPush` listener token/tokenReceived/getToken. `window.onFcmTokenReceived` cho native gọi lại (`1552-1554`). Nếu là web thường hàm return sớm, không gọi |
| `/api/claim-app-reward` | `POST`, JSON `{device_id:did}`, `credentials:'same-origin'`, JSON header | `awarded` truthy → hiện celebration với `order_num`, `points` fallback `1e4`; `reason` `'not_logged_in'` hoặc `'invalid_session'` → xóa cờ session và return | Nằm trong `checkTesterAppReward()` (`shared_app_transitions.js:1491-1524`). [QS] Trong file chỉ có **một** lần xuất hiện tên hàm (định nghĩa), không thấy lời gọi và không gán `window.checkTesterAppReward`; nhiều khả năng là code chờ/không được kích hoạt trong bản này. Nếu được gọi: chỉ app (`GanmaApp` hoặc có `AndroidStatusBar`), chỉ một lần mỗi session nhờ `sessionStorage.reward_claim_checked='1'`. Cờ này bị xóa khi login native thành công (`1064,1180`), logout (`17`), API trả reason trên hoặc lỗi mạng (`1509-1522`) |
| `/api/notifications/voucher-preference` (`?platform=...`) và `/api/notifications/register-device` | GET preference (query platform) / POST `{platform,enabled}` / POST register `{fcm_token, platform:'ios'\|'android'}` | GET: `enabled`; POST pref: `success`, `enabled`, `error`; register: `success` | Thuộc `shared_voucher_card.js` (`evidence/pretty/shared_voucher_card.js:167-280`), không phải inline của dong-ho. Raw dong-ho chỉ gọi `VoucherCard.showAppModal({title:'Thu nhỏ đồng hồ',icon:'⏱️'})` (`dong-ho__script4.js:396-399`), không gọi `VoucherCard.init/load` nên không tự phát các API này. Nếu tích hợp đầy đủ thư viện: chỉ app, platform suy từ prefix route (`yt→youtube`, `ig→instagram`, `fb→facebook`, `fashion→fashion`, `zalo/ma25/...→zalo_video`, `ma30→ma30`) |

**Prefetch shared:** `app_transitions.js` có thể phát `GET` nội bộ cho các link người dùng hover/touch (delay 65ms, `credentials:'same-origin', priority:'low', cache:'force-cache'`) (`shared_app_transitions.js:675-748`); danh sách loại trừ gồm `/auth`, `/admin`, `/ganmaadmin`, `/api`, `/san-deal`, `/deal`, `/ca-nhan`, `/tai-khoan`, `/doi-qua`, `/tich-diem`, `/thong-bao`; trang chủ bị loại riêng. Đây là tải trước HTML/route, không phải API dữ liệu; không thấy nó gọi các endpoint bảng trên.

## 8. State phía client, cookie và storage

| Khóa | Loại | Giá trị / vòng đời quan sát | Nguồn |
|---|---|---|---|
| `localStorage.ganma_token` | localStorage | Credential cũ; bị xóa khi shared/script trang chạy, logout, xóa tài khoản; không thấy nơi ghi mới | `shared_app_transitions.js:2-5,14-17`; `ca-nhan__script3.js:89-93`; `xoa-tai-khoan__script3.js:21-25` |
| `localStorage.ganma_user_cache` | localStorage | Cache user cũ; bị xóa tương tự; không thấy ghi mới | cùng nguồn trên |
| `localStorage.ganma_registered_fcm_token` | localStorage | Chuỗi token FCM đã trim sau khi register-device thành công; bị xóa khi logout; bị `clear()` khi xóa tài khoản | `shared_app_transitions.js:1538-1546`; `14-17` |
| `localStorage.ganma_did` | localStorage | Device id; shared sync ghi; xóa tài khoản cứu rồi ghi lại; bị `clear()` tạm thời nếu trước đó không lấy được cookie/localStorage | `shared_app_transitions.js:1456-1463`; `xoa-tai-khoan__script3.js:14-25`; home cookie `home__script7.js:396-399` |
| `sessionStorage.ganma_hide_balance` | sessionStorage | Chuỗi `'1'` = ẩn, `'0'` = hiện; thiếu/lỗi/sai kiểu ⇒ ẩn. Chỉ ca-nhan ghi trong phạm vi này; `pageshow` áp lại. Bị xóa khi delete; logout không xóa trực tiếp key này | `ca-nhan__script3.js:45-75`; `xoa-tai-khoan__script3.js:21-25` |
| `sessionStorage.reward_claim_checked` | sessionStorage | Cờ `'1'` chống thử nhận thưởng app lặp; xóa khi logout, native Google/Apple thành công, API reason chưa đăng nhập/session invalid hoặc lỗi mạng | `shared_app_transitions.js:14-18,1064,1180,1495-1522` |
| Cookie `ganma_did` | cookie JS đọc/ghi | Định danh thiết bị; home sinh UUID nếu thiếu, max-age 315360000s (~10 năm), path `/`; shared sync có thể ghi đè bằng native id/`did_...` với encode + SameSite=Lax; delete khôi phục | `home__script7.js:371-373,383-399`; `shared_app_transitions.js:1438-1466`; `xoa-tai-khoan__script3.js:14-31` |
| Cookie `ganma_ref` | cookie JS ghi | Mã referral thô từ query `?ref=` trang chủ, path `/`, max-age 86400s (24h); không encode/validate; không thấy code đọc lại phía client | `home__script7.js:374-377` |
| Cookie `ganma_logged_in=1` | cookie đọc bởi shared | Dùng để đoán đã đăng nhập hòng bỏ qua One Tap/nhận diện UI; không thấy nơi set trong JS được giao | `shared_app_transitions.js:1244-1251` |
| Cookie phiên HttpOnly | cookie server | Tên không quan sát được; comment nói là nguồn xác thực; JS không đọc; server set/xóa qua login/OAuth/logout/delete [SL] | `ca-nhan__script3.js:89-93`; `thong-bao__script3.js:1-5`; shared logout |
| Biến bộ nhớ auth modal | RAM | `pointsAuthPreviousFocus`, `pointsAuthPreviousOverflow`, `authPageNeedsRefresh`, `otpCooldowns{reg,forgot}` (giây), giá trị input/form chỉ nằm DOM | `ca-nhan__script4.js:13-14,110-126,224,364-404` |
| State thông báo | RAM | `rawNotifications` mảng object, `currentFilter` mặc định `all`, biến đổi `n.is_read=1`; reload lấy lại từ server | `thong-bao__script3.js:7-8,221-254,361-385` |
| State hạng | RAM | `CURRENT_TIER` literal server nhúng; `viewingTier` khởi tạo bằng current, đổi khi click chip; reload reset | `hang-thanh-vien__script4.js:41-42,67-72`; raw `412-414` |
| State đồng hồ | RAM / native | `precisionMode=2`, `useServerTime=true`, `serverOffsetMs=0`, `countdownEnabled=true`; `docPipWindow`, worker, dragging; không lưu localStorage/session/cookie trong dong-ho. Native giữ trạng thái floating clock ngoài JS | `dong-ho__script4.js:1-6,393-413,555-576` |
| State UI chung | DOM/class | `.auth-modal-open`, `.open`, `.active`, `.unread`, `.locked`, `.show`, `.copied`, inline `display/overflow`; Eye mặc định ẩn; Apple class theo UA | các file đã trích |

**Ghi chú lưu trữ:** Khi xóa tài khoản, `localStorage.clear()` và `sessionStorage.clear()` xóa cả `ganma_registered_fcm_token` và mọi key lạ khác; chỉ `ganma_did` được phục hồi. Trên web không có bước JS xóa tường minh cookie HttpOnly hay `ganma_ref`; `AndroidStatusBar.clearCookies()` và response server mới là cơ chế có thể xóa cookie. [SL] Việc logout không xóa `ganma_did`/`ganma_ref` phía client là chủ ý để giữ định danh thiết bị/attribution đến hạn; chưa có bằng chứng server có xóa hay không.

## 9. `/dong-ho` — đồng hồ săn sale

### 9.1. UI và state

- [QS] Raw: tiêu đề “⏱️ Đồng hồ săn sale”; đồng hồ lớn `#hmText` `--:--:`, `#secText` `--`, `#msText` `.00`; hint mặc định “Chế độ: 2 số thập phân (.01s) - Click để đổi” (`dong-ho.html:657-691`). “Đếm nhịp 3 giây cuối” với 3 thanh `#seg3,#seg2,#seg1` (`693-703`). Nguồn thời gian: nút `#tabTimeIs` active “Chuẩn time.is / NTP”, `#tabDeviceTime` “Giờ trên máy”, trạng thái `#syncDescText` ban đầu “Đang đo độ trễ mạng và hiệu chỉnh mili-giây...” (`706-721`). Tùy chọn checkbox `#chkCountdown` checked “Đếm nhịp 3 giây cuối (mỗi phút) — Chớp thanh báo hiệu ở giây 57, 58, 59” (`723-737`). Nút `#btnPiP` “Thu nhỏ đồng hồ”, mô tả cửa sổ mini nổi (`739-748`). Banner Zalo `#zaloBanner` ẩn mặc định, nút xem cách mở (`750-757`).
- [QS] Ẩn: canvas `#pipCanvas` 340×144 (comment nói tỉ lệ 340×144=2.36 so với tối đa 2.39 Android), video `#pipVideo` autoplay muted playsinline, mini widget `#floatingMiniWidget` gồm các span giờ/phút/giây/ms và 3 bar; modal Zalo hướng dẫn mở trình duyệt ngoài (`761-830`).
- State khởi tạo JS (`dong-ho__script4.js:1-6`): `precisionMode=2` (0 chỉ giây, 1 một chữ số thập phân `.1s`, 2 hai chữ số `.01s`), `useServerTime=true`, `serverOffsetMs=0`, `countdownEnabled=true`. Không có storage/persistence.

### 9.2. Độ chính xác, nguồn giờ và đồng bộ

- Click `#clockTrigger` (`dong-ho__script4.js:35-41`): tăng vòng `(mode+1)%3`: 0 → hiện tới giây, text “Chế độ: Chỉ hiển thị Giây - Click để đổi”; 1 → `.1s`, “Chế độ: 1 số thập phân (.1s) - Click để đổi”; 2 → `.01s`, “Chế độ: 2 số thập phân (.01s) - Click để đổi”.
- Click `#tabTimeIs` (`43-49`): `useServerTime=true`, gán class active cho tab server, bỏ active tab device, gọi `syncServerTime()` async. Click `#tabDeviceTime` (`51-56`): `useServerTime=false`, đổi active, text “Đang dùng giờ máy điện thoại (chưa bù trừ trễ mạng)”. Không reset `serverOffsetMs`; vì tick nhân `useServerTime ? offset : 0` nên bỏ qua offset cũ.
- Checkbox `#chkCountdown` (`58-64`): cập nhật biến; nếu bridge Android có `setFloatingClockCountdown` thì gọi kèm giá trị mới.
- `syncServerTime()` (`66-100`):
  - Nếu `!useServerTime` return. Vòng lặp `for i=0..2` (3 lần liên tiếp, không delay): lấy `t0=performance.now()`, `clientTimeBefore=Date.now()`, `await fetch('/api/time?t='+Date.now(),{cache:'no-store'})`, `t1=performance.now()` ngay sau fetch, `await resp.json()`. `rtt=t1-t0`; `serverTimeMs=data.server_time*1000`; `offset = serverTimeMs - (clientTimeBefore + rtt/2)`. Chọn mẫu có RTT nhỏ nhất: `bestRTT`, `bestOffset`.
  - Gán `serverOffsetMs=bestOffset`; hiện `syncDescText.innerHTML` = “Đã đồng bộ time.is / NTP (Độ trễ: <round(bestRTT)>ms, Bù lệch: <sign><(offset/1000).toFixed(3)>s)”. Không kiểm tra `resp.ok`; chỉ catch nếu fetch/JSON ném lỗi → text “Không thể kết nối máy chủ NTP, đang dùng giờ máy”.
  - Gọi ngay `syncServerTime()` lúc khởi tạo và `setInterval(syncServerTime,120000)` mỗi 2 phút (`99-100`). [QS] Dòng 707 của raw ghi “time.is / NTP” nhưng request thực tế là API cùng origin `/api/time`, không phải NTP UDP hay time.is. [SL] Chỉ số tin cậy là RTT nhỏ nhất trong 3 mẫu; ước lượng bỏ qua thời gian đọc/parse JSON và độ trễ xử lý server. Trong nhánh catch không thấy đặt `useServerTime=false` hay reset `serverOffsetMs`, nên thông báo “đang dùng giờ máy” nhưng tick vẫn cộng offset cũ (nếu có); đây là quan sát code, hành vi lỗi thực tế có thể lệch thông báo.
- Vòng `tick()` dùng `requestAnimationFrame` (`102-199`):
  - `now = new Date(Date.now() + (useServerTime ? serverOffsetMs : 0))`; lấy giờ/phút/giây/mili giây theo local time (`getHours`...), không phải UTC. Ghi `hmText = h+":"+m+":"`, `secText=s`.
  - Precision 0: `msText=""`; precision1: `"." + Math.floor(ms/100)` (0..9, một chữ số); precision2: `"." + String(Math.floor(ms/10)).padStart(2,"0")` (00..99). Độ chính xác hiển thị tối đa 10ms (hai chữ số phần trăm giây) dù gọi là mili-giây; không hiển thị ms lẻ.
  - Đếm nhịp 3 giây cuối mỗi phút nếu bật (`121-145`): giây 57 → `seg3` `#FBBF24` (hổ phách), các thanh còn lại `#E2E8F0`; giây 58 → `seg3` và `seg2` `#F97316` (cam); giây 59 → cả 3 `#EF4444` (đỏ); giây 0 và `ms<650` → cả 3 `#10B981` (xanh); còn lại `#E2E8F0`. [SL] Đây chỉ là đổi màu thanh; `seg3` là phần tử đầu DOM nên hiệu ứng lấp dần từ trái. Khi tắt giữa lúc đang sáng, nhánh không có `else` trả màu về xám; widget mini bị ẩn riêng, thanh lớn có thể giữ màu cuối cho đến khi bật lại.
  - Nếu `#floatingMiniWidget.style.display==='block'`: cập nhật `#miniHm`, `#miniSec`, `#miniMs` cùng quy tắc precision; nếu countdown bật hiện `#miniCountdown` và tô nhóm màu tương tự cho `#miniBar1..3` (57: bar1 vàng; 58: bar1,2 cam; 59: cả3 đỏ; 0<650ms: cả3 xanh, else xám); tắt thì ẩn countdown (`147-192`).
  - Gọi `updateDocPip(...)` mỗi frame (`194-195`) rồi lên lịch frame kế (`197`).

### 9.3. PiP, floating clock native, mini widget

- **Domain Picture-in-Picture (Chrome/Edge desktop):** `updateDocPip(h,m,s,ms,secInt)` (`dong-ho__script4.js:201-250`) nếu `docPipWindow` tồn tại/chưa đóng thì cập nhật `#docPipHm`, `#docPipSec`, `#docPipMs`, `#docPipCountdown` và `#docPipBar1..3` theo cùng logic màu/tắt. Mọi lỗi bị catch rỗng.
- **Background timer:** `startPiPTimer()` (`252-282`) tạo `Blob` code cho Worker: `setInterval(postMessage('t'),25)` khi nhận `'start'`; `Worker(URL.createObjectURL(blob))`; mỗi message lấy `now` như tick, nếu đang `document.pictureInPictureElement` vẽ canvas `drawPiPFrame`, nếu `docPipWindow` mở cập nhật DOM PiP. `stopPiPTimer()` (`283-293`) chỉ dừng nếu không còn PiP/video hay doc window; post `'stop'`, terminate, null/inactive. [SL] Worker giúp timer tiếp tục khi tab bị ẩn/nền; code không tạo âm thanh, chỉ gửi tín hiệu mỗi 25ms.
- **Canvas Video PiP:** `drawPiPFrame(h,m,s,ms,secInt)` (`295-391`) vẽ nền trắng 340×144 full-bleed, thanh gradient trên `#FF512F→#F09819` cao 4.5px, tiêu đề “Ganma • Đồng hồ săn sale” bên trái, dấu × bên phải; `HH:mm:` đậm 46px màu `#0F172A`; giây `ss` màu `#FF512F`; phần `.ms` màu `#F09819` 32px chỉ 00–99 tùy precision; 3 thanh đếm nhịp bo góc ở đáy chỉ vẽ khi `countdownEnabled`, màu theo giây như trên. Nếu không truyền tham số, tự lấy `now` hiện tại. Nếu đang ở PiP và worker chưa active, dùng `requestAnimationFrame` để tự vẽ tiếp. Comment ghi tỉ lệ Android; raw canvas 340×144.
- **Handler `#btnPiP`** (`396-553`):
  1. Nếu UA **không** chứa `GanmaApp` **và** không có `window.AndroidStatusBar`: gọi `window.VoucherCard.showAppModal({title:"Thu nhỏ đồng hồ",icon:"⏱️"})` rồi return (`396-400`). [QS] Modal của shared có tiêu đề/icon truyền vào, mô tả cố định “Vui lòng tải app để sử dụng tính năng này.”, nút `Tải App Ngay` href `/tai-app` (`shared_voucher_card.js:89-112`, `50-58`). [SL] Vì nhánh chặn này đứng đầu, trình duyệt web thường (không bridge) sẽ thấy modal tải app, không đi tới các nhánh Document PiP/Video PiP bên dưới; code web PiP chỉ tới được khi có UA/bridge giả lập hoặc môi trường đặc biệt.
  2. Nếu `AndroidStatusBar.openFloatingClock` là hàm (`402-413`): nếu `isFloatingClockRunning()` true → `closeFloatingClock()`, text “Thu nhỏ đồng hồ”; nếu false → `openFloatingClock(Math.round(serverOffsetMs||0), precisionMode, countdownEnabled)`; sau đó nếu có `hasOverlayPermission` và hàm trả true → text “Đang bật đồng hồ nổi (Bấm để đóng)”. Return. Trạng thái native được đồng bộ callback `window.onFloatingClockStateChanged(isOpen)` (`555-558`) và khi load nếu đang chạy thì đặt text tương ứng (`560-564`). Các bridge khác chỉ là native, không HTTP.
  3. Nếu là Zalo browser (`/zalo/i.test(navigator.userAgent)`) → `openZaloBrowserModal()` return (`415-419,623-642`). Zalo modal chỉ có ý nghĩa khi chưa bị bước 1 chặn, tức trong app không có bridge Android hoặc UA vừa GanmaApp vừa Zalo; banner Zalo chỉ hiện nếu UA Zalo (`652-654`).
  4. Nếu mini widget đang hiện (`display==='block'`) → ẩn, trả text “Thu nhỏ đồng hồ”, return (`421-426`). [SL] Đây là toggle đóng thủ công trước khi thử PiP khác.
  5. iOS (`iPhone|iPad|iPod` hoặc MacIntel + maxTouchPoints>1): hiện ngay mini widget display block, text “Đang mở đồng hồ mini (Bấm để đóng)”, return (`428-437`). Comment nói ưu tiên phản hồi ngay, không chờ media/PiP.
  6. Desktop không mobile và có `documentPictureInPicture`: nếu `docPipWindow` đang mở thì close/null, reset text, stop timer, return (`441-451`). Nếu chưa: `requestWindow({width:220,height:98})`; đặt text “Đang bật đồng hồ nổi (Bấm để đóng)”, start worker; set title “⏱️ Đồng hồ săn sale - Ganma.vn”, style body trắng/Outfit/overflow hidden/cursor default/user-select none (`453-467`). Ghi markup tĩnh gồm bar trên 4px gradient, nhãn “Ganma • Đồng hồ săn sale”, nút `#docPipClose` ×, các span giờ `#docPipHm`, giây `#docPipSec`, ms `#docPipMs`, container `#docPipCountdown` flex hoặc none cùng 3 bar (`469-492`). Click × stopPropagation + close (`494-501`); click thân trừ ×: `window.focus()`, nếu pathname không phải `/dong-ho` cũng không phải `/dong-ho-san-sale` thì chuyển `/dong-ho` (`503-510`). `pagehide` của cửa sổ PiP: null window, reset text, stop timer (`512-516`). Lỗi request → warn và fallback Video PiP (`519-521`).
  7. Video PiP: `hasPiP = 'pictureInPictureEnabled' in document && document.pictureInPictureEnabled`. Nếu `document.pictureInPictureElement` đang có thì `await document.exitPictureInPicture()`, reset text, stop timer, return (`524-532`). Nếu hỗ trợ: `drawPiPFrame()`, `pipCanvas.captureStream(60)`, gán `pipVideo.srcObject=stream`, `await pipVideo.play()`, `await pipVideo.requestPictureInPicture()`, đặt text “Đang bật đồng hồ thu nhỏ (Bấm để đóng)”, start worker, vẽ tiếp; lỗi → warn và rơi xuống mini widget (`534-548`). Sự kiện `leavepictureinpicture` của video reset text + stop worker (`566-570`).
  8. Fallback cuối: hiện `#floatingMiniWidget` block, text “Đang mở đồng hồ mini (Bấm để đóng)” (`550-553`).
- **Mini widget kéo thả:** `#miniClose` click ẩn widget, reset text (`572-576`). Pointer down trên widget (trừ nút close) ghi `isDragging=true`, `hasMoved=false`, toạ độ bắt đầu và rect hiện tại, `setPointerCapture` (`578-595`). Pointer move khi dragging tính `dx,dy`, đặt `hasMoved=true` nếu `|dx|>4` hoặc `|dy|>4`, cập nhật `left/top = init + delta`, `right/bottom='auto'` (`596-607`). Pointer up: nếu dragging && chưa di chuyển quá ngưỡng && target không phải close → coi là tap: nếu không ở `/dong-ho` hay `/dong-ho-san-sale` thì về `/dong-ho`, ngược lại cuộn mượt lên đầu; luôn `isDragging=false` (`608-618`). Pointer cancel bỏ dragging (`619-621`).
- **Zalo / Chrome intent:** modal `#zaloBrowserModal` mở bằng `display:flex` + khóa scroll body; đóng khi click nút `#btnZaloCloseModal`, backdrop chính modal, hoặc `#btnZaloBannerGuide` mở (`623-650`). Text hướng dẫn bấm `···` góc trên phải → “Mở bằng trình duyệt”/“Safari/Chrome” (`raw dong-ho.html:786-830`). Nếu UA không phải Android thì ẩn nút thử Chrome; nếu Android, click tính `targetUrl = window.location.href.replace(/^https?:\/\//i,'')` rồi chuyển `intent://<targetUrl>#Intent;scheme=https;package=com.android.chrome;end;` (`656-664`). [SL] Luôn dùng scheme https trong intent dù trang hiện tại http; trên production https là bình thường.
- **Không có tài khoản/điểm/referral/thông báo trong dong-ho:** không đọc cookie/localStorage/sessionStorage; không hiện dữ liệu người dùng; mọi thứ là tiện ích công cụ. Chỉ endpoint mạng `/api/time`; các tương tác còn lại là native bridge/UI.

## 10. `/chinh-sach-bao-mat`

[QS] Trang tĩnh, không form, không fetch, không biến dữ liệu; script duy nhất chỉ thêm class UA (`chinh-sach-bao-mat.html:12-28`; `evidence/pretty/chinh-sach-bao-mat__script1.js:1-14`), ngoài shared `app_transitions`. Nội dung chính:

- **Cập nhật lần cuối:** `01/01/2026` (`226-228`). Lời mở cam kết bảo vệ quyền riêng tư (`230`).
- **1. Thu thập dữ liệu** (`232-239`):
  - Thông tin tài khoản: tên hiển thị, địa chỉ email, ảnh đại diện khi đăng nhập Google OAuth hoặc đăng ký bằng Email (`235`).
  - Số điện thoại: thu thập khi người dùng **tự nguyện cập nhật**, phục vụ nhận thẻ quà tặng hoặc xác thực OTP (`236`).
  - Dữ liệu tích điểm & đơn hàng: lịch sử tích lũy điểm thưởng từ mua sắm qua các liên kết giới thiệu Shopee (`237`).
  - Thông tin kỹ thuật: địa chỉ IP, loại thiết bị, mã định danh thiết bị nhằm ngăn gian lận và bảo vệ an toàn hệ thống (`238`).
- **2. Mục đích sử dụng** (`241-246`): quản lý tài khoản, tích lũy điểm, hỗ trợ đổi quà/voucher; xác thực người dùng + bảo đảm an ninh chống gian lận/lạm dụng; gửi thông báo cập nhật điểm thưởng hoặc ưu đãi khi được sự cho phép.
- **3. Bảo vệ & chia sẻ** (`248-249`): tuyên bố “tuyệt đối không bán, trao đổi hoặc chia sẻ dữ liệu cá nhân… cho bất kỳ bên thứ ba nào vì mục đích thương mại”; truyền tải mã hóa SSL/HTTPS. Đây là tuyên bố chính sách, không phải kiểm chứng kỹ thuật từ code.
- **4. Tiếp thị liên kết** (`251-252`): Ganma cung cấp công cụ tạo liên kết tiếp thị liên kết Shopee Affiliate; click sẽ chuyển sang app/website chính thức Shopee; thanh toán, vận chuyển do Shopee quản lý theo chính sách Shopee. Phù hợp với công cụ `/api/generate-affiliate-link` ở trang tích điểm, không phải mã referral mời bạn.
- **5. Quyền xóa dữ liệu & hủy tài khoản** (`254-260`): quyền yêu cầu xóa tài khoản và mọi dữ liệu liên quan bất cứ lúc nào; đường dẫn trong ứng dụng “Tài khoản cá nhân > Yêu cầu xóa tài khoản”, hoặc trang tiếp nhận `ganma.vn/xoa-tai-khoan` (link href `/xoa-tai-khoan`). Khi nhận yêu cầu, hệ thống xóa vĩnh viễn dữ liệu tài khoản khỏi cơ sở dữ liệu. [SL] Trong snapshot ca-nhan khách không có mục “Yêu cầu xóa tài khoản”; home profile modal mới thấy nút `requestDeleteAccount()` gọi trực tiếp endpoint (`home__script7.js:767-770,824-857`), còn trang độc lập là `/xoa-tai-khoan`. Có thể nhánh đăng nhập của ca-nhan có link, nhưng không có trong raw đã lưu.
- **6. Liên hệ** (`262-263`): qua kênh Zalo chính thức hoặc email hỗ trợ được công bố trên hệ thống; snapshot không nêu địa chỉ email cụ thể. Nút “Quay lại” href `/` có `data-nav="back"` (`265`) được shared xử lý: nếu referrer cùng origin và history>1 thì history.back, ngược lại điều hướng href (`shared_app_transitions.js:188-219`).

## 11. `/meo`

- [QS] Trang tĩnh rất ngắn: header quay lại `/`, tiêu đề in hoa “CÁCH LẤY MÃ CHO ĐƠN HÀNG CHƯA ĐỦ ĐIỀU KIỆN ĐƠN TỐI THIỂU” (`meo.html:81-86`); một `.video-box` chứa iframe YouTube `https://www.youtube.com/embed/Bj4ga9cc8M4?autoplay=1&rel=0`, `allowfullscreen`, `allow="autoplay; encrypted-media"` (`87-92`); không có text hướng dẫn khác, không form, không dữ liệu người dùng.
- [QS] JS duy nhất inline: script1 UA thêm `ganma-app`/`is-zalo` (không có nhánh is-apple-device), đặt màu status bar native `#D91E2A` và `--safe-top/--safe-bottom` (`meo.html:16-31`; `meo__script1.js:1-14`). Không localStorage/cookie/API. Ngoài ra tải shared `app_transitions.js` defer (`meo.html:32-33`), có thể chạy các hành vi dùng chung ở mục 7.2 nhưng không có endpoint riêng của nội dung meo.
- [SL] Nội dung “mẹo lấy mã cho đơn chưa đủ điều kiện tối thiểu” được truyền tải hoàn toàn bằng video nhúng YouTube; không có transcript/alt text trong HTML. Home có tham số `tip=ghep-don` mở video khác `LCwfMIxun1c` trong modal (`home__script7.js:404-405`); `/meo` là trang video riêng `Bj4ga9cc8M4`. Không quan sát được nội dung video từ evidence chữ.

## 12. Luồng chính và các điểm cần lưu ý khi dựng lại

### 12.1. Luồng người dùng

1. **Khách → đăng nhập:** bấm CTA ở ca-nhan/thong-bao/gioi-thieu/hang mở `authModal`. Chọn Google/Apple (điều hướng OAuth kèm `next`) hoặc mở form email. Email đăng ký: nhập email, mật khẩu + xác nhận, gửi OTP (`type:'reg'`) → nhận `message`, chờ 60s mới gửi lại → nhập OTP → `POST /auth/register` → reload. Đăng nhập: email/password → `/auth/login` → reload. Quên mật khẩu: email → OTP `type:'forgot'` → mật khẩu mới + xác nhận → `/auth/reset-password` → quay lại login. Thành công dựa vào cookie server; không có token trả cho JS.
2. **Hồ sơ:** server render theo cookie. Khách thấy guest card; người dùng thấy dữ liệu. Sửa điện thoại gọi `/api/update-phone`; eye che/hiện số dư bằng sessionStorage; menu điều hướng sang hạng, thông báo, đổi quà, điểm, chính sách. Logout qua modal shared → API → xóa cache client → reload `/ca-nhan`.
3. **Hạng:** khách xem 5 hạng, mặc định tier1. Người dùng xem điểm hạng 90 ngày đã duyệt, hạng hiện tại; click từng chip xem ngưỡng điểm cần đạt và trạng thái đạt/khóa. Không tự thăng hạng client; server tính cuốn chiếu hàng ngày.
4. **Thông báo:** người dùng thấy danh sách server nhúng. Tab all/orders/system lọc client. Click chưa đọc → cập nhật lạc quan + read-one keepalive → điều hướng đích (hoặc modal cho tin hệ thống). “Đọc tất cả” → read API → nếu success đánh dấu toàn bộ + ẩn badge/nút.
5. **Giới thiệu:** bạn bè click link `/?ref=<mã>` → home ghi `ganma_ref` 24h → đăng ký trong hạn → backend (suy luận) gắn người mời. Người mời đủ điều kiện tích lũy 10.000đ nhận thêm 30% điểm thưởng trên đơn được duyệt của bạn mới trong 3 tháng; bạn mới giữ 100%. Cùng thiết bị/nhiều tài khoản/tự giới thiệu có thể bị từ chối.
6. **Xóa tài khoản:** confirm → `/auth/delete-account` → thành công xóa local/session storage, giữ `ganma_did`, gọi native clearCookies nếu có, ghi lại did, về `/`. Không có bước xác thực lại danh tính phía client.
7. **Đồng hồ:** độc lập tài khoản. Sync giờ server 3 mẫu chọn RTT nhỏ nhất; tick hiển thị giờ+phần thập phân; đếm nhịp màu 3 giây cuối; thử thu nhỏ qua app/floating native, Zalo hướng dẫn, PiP desktop/video, mini widget kéo thả.

### 12.2. Phân biệt quan sát / suy luận ở các điểm chưa chắc

- **Chưa có:** HTML logged-in của ca-nhan, thong-bao, gioi-thieu, hang-thanh-vien; response thật của mọi API; mã backend; tên cookie phiên; cách server tính hạng, gắn referral, xóa dữ liệu, lưu lịch sử gắn mã, xử lý notification read lỗi. Không nên trình bày các phần đó như đã kiểm chứng.
- **Suy luận có cơ sở:** dữ liệu hạng/referral/wallet/notification được server render hoặc nhúng sẵn; auth bằng cookie HttpOnly; backend đọc `ganma_ref`; `ganma_did` dùng chống gian lận; TIERS thresholds tạo khoảng điểm; shared `checkTesterAppReward` có thể không được gọi trong bản này.
- **Điểm dễ cài sai:** tự động gửi GET `/api/notifications` từ trang thông báo (không có trong code trang); gửi `ref` trong body đăng ký (không có); dùng `/api/generate-affiliate-link` cho referral (khác nghĩa); áp dụng regex mật khẩu cho reset (không có); coi `success` của `/api/update-phone` là boolean duy nhất (còn chấp nhận `status:'ok'`); quên `keepalive`/optimistic update read-one; coi `tagClass`/`actionText` được dùng trong modal (không); cho rằng khách có dữ liệu thật hay TIERS phụ thuộc API; coi `shimmer`/`accent` trong TIERS được JS dùng (không); nhầm `/dong-ho` luôn mở PiP trên web (thực tế thường gặp modal tải app trước); cho rằng logout mặc định gọi thẳng endpoint không qua modal xác nhận (shared chặn trước); quên giữ `ganma_did` sau khi xóa.
