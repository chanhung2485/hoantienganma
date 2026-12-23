# costeffective.cv

Nền tảng web hoàn tiền, săn deal, mã giảm giá và theo dõi lịch sử giá Shopee. Xây dựng theo kiến trúc **Server-Side Rendered (SSR) + JSON API** bằng **Node.js thuần (không dependency)**, đi kèm bộ kiểm thử tự động.

## Xem trước giao diện

| Trang chủ | Tích điểm hoàn tiền | Lịch sử giá | Săn Deal |
| :---: | :---: | :---: | :---: |
| ![Trang chủ](app/screenshots/home-520.png) | ![Tích điểm](app/screenshots/tich-diem-520.png) | ![Lịch sử giá](app/screenshots/lich-su-gia-520.png) | ![Săn Deal](app/screenshots/san-deal-520.png) |

## Tính năng chính

- **Tích điểm & hoàn tiền (`/tich-diem`)**: Dán link sản phẩm để tạo link mua có tracking theo tài khoản, ước tính điểm thưởng và quản lý lịch sử đơn.
- **Chuyển đổi & săn mã giảm giá (`/ma-giam-gia`, `/yt`, `/yt_lz`, `/zalo`, `/fashion`, `/fb`, `/ig`, `/ma30`)**: Hỗ trợ cả luồng xử lý job bất đồng bộ (`request-conversion`, polling `check-status`) lẫn chuyển đổi một-shot và short link `/deal/:slug`.
- **Theo dõi lịch sử giá (`/lich-su-gia`)**: Phân tích biến động giá 30/90/180 ngày với biểu đồ SVG render phía client và lưu lịch sử tra cứu.
- **Cộng đồng Săn Deal (`/san-deal`)**: Feed theo danh mục (`Tất cả`, `Tạp hóa`, `Voucher`, `Công nghệ`), tìm kiếm, thích, lưu bài, bình luận và đăng/ghim deal.
- **Đua Top & Hạng thành viên (`/dua-top`, `/hang-thanh-vien`, `/doi-qua`, `/gioi-thieu`)**: Bảng xếp hạng tháng, 5 bậc thành viên, cơ chế giới thiệu nhận thưởng và đổi quà.
- **Xác thực & Quản trị (`/ca-nhan`, `/thong-bao`, `/admin`)**: Đăng ký/đăng nhập email với mật khẩu băm `scrypt`, cookie phiên `HttpOnly` ký HMAC, OTP demo và trang quản trị thống kê.

## Khởi chạy nhanh

Yêu cầu **Node.js >= 18**. Không cần `npm install`.

```bash
npm start
```

Mở trình duyệt tại **http://127.0.0.1:8787**.

### Biến môi trường

| Biến | Mặc định | Mô tả |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Địa chỉ lắng nghe của HTTP server |
| `PORT` | `8787` | Cổng chạy server |
| `PUBLIC_ORIGIN` | *(theo request)* | Origin công khai khi chạy sau proxy hoặc tunnel |
| `PRICE_HISTORY_UPSTREAM` | *(trống)* | Endpoint upstream tuỳ chọn cho lịch sử giá (để trống sẽ dùng dữ liệu cục bộ) |
| `RESET_STORE` | `0` | Đặt `1` để khởi tạo lại dữ liệu seed (`app/data/store.json`) |

### Tài khoản demo

- **Người dùng**: `demo@costeffective.cv` / `Demo@123`
- **Quản trị (`/admin/login`)**: `admin@costeffective.cv` / `Admin@123`

Xem thêm chi tiết vận hành cục bộ tại [app/README.md](app/README.md).

## Kiểm thử

Khởi động server trước, sau đó chạy các bộ kiểm thử:

```bash
# 88 kiểm thử HTTP / API / SSR pages
npm test

# 21 kiểm thử giao diện end-to-end qua Chrome headless (CDP)
npm run test:ui
```

## Cấu trúc dự án

```text
.
├── app/                      # Ứng dụng web SSR + JSON API (Node.js thuần)
│   ├── server.mjs            # HTTP server, router, auth, API endpoints
│   ├── lib/                  # Store, layout, page templates, price history
│   ├── public/               # CSS & JS phía client (vanilla)
│   ├── screenshots/          # Ảnh xem trước giao diện thực tế
│   ├── smoke-test.mjs        # Kiểm thử API & SSR (88 checks)
│   └── ui-smoke.mjs          # Kiểm thử UI qua CDP (21 checks)
├── package.json
└── LICENSE
```

## Giấy phép

Phát hành theo giấy phép [MIT](LICENSE).
