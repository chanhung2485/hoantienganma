# Hoàn Tiền Ganma (`hoantienganma`)

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](#)
[![OpenAPI 3.0](https://img.shields.io/badge/OpenAPI-3.0-6BA539?logo=openapiinitiative&logoColor=white)](api/ganma-openapi.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Nền tảng web **hoàn tiền, săn deal, mã giảm giá và theo dõi lịch sử giá Shopee** được xây dựng theo kiến trúc **Server-Side Rendered (SSR) + JSON API** bằng **Node.js thuần (không dependency)**, đi kèm bộ tài liệu kiến trúc hệ thống, đặc tả OpenAPI 3.0 và bộ kiểm thử tự động.

---

## Xem trước giao diện

| Trang chủ | Tích điểm hoàn tiền | Lịch sử giá | Săn Deal |
| :---: | :---: | :---: | :---: |
| ![Trang chủ](app/screenshots/home-520.png) | ![Tích điểm](app/screenshots/tich-diem-520.png) | ![Lịch sử giá](app/screenshots/lich-su-gia-520.png) | ![Săn Deal](app/screenshots/san-deal-520.png) |

---

## Tính năng chính

- **Tích điểm & hoàn tiền (`/tich-diem`)**: Dán link sản phẩm để tạo link mua có tracking theo tài khoản, ước tính điểm thưởng và quản lý lịch sử đơn.
- **Chuyển đổi & săn mã giảm giá (`/ma-giam-gia`, `/yt`, `/yt_lz`, `/zalo`, `/fashion`, `/fb`, `/ig`, `/ma30`)**: Hỗ trợ cả luồng xử lý job bất đồng bộ (`request-conversion` → polling `check-status`) lẫn chuyển đổi một-shot và short link `/deal/:slug`.
- **Theo dõi lịch sử giá (`/lich-su-gia`)**: Phân tích biến động giá 30/90/180 ngày với biểu đồ SVG render phía client và lưu lịch sử tra cứu.
- **Cộng đồng Săn Deal (`/san-deal`)**: Feed theo danh mục (`Tất cả`, `Tạp hóa`, `Voucher`, `Công nghệ`), tìm kiếm, thích, lưu bài, bình luận và đăng/ghim deal.
- **Đua Top & Hạng thành viên (`/dua-top`, `/hang-thanh-vien`, `/doi-qua`, `/gioi-thieu`)**: Bảng xếp hạng tháng, 5 bậc thành viên, cơ chế giới thiệu nhận thưởng và đổi quà.
- **Xác thực & Quản trị (`/ca-nhan`, `/thong-bao`, `/admin`)**: Đăng ký/đăng nhập email với mật khẩu băm `scrypt`, cookie phiên `HttpOnly` ký HMAC, OTP demo và trang quản trị thống kê.

---

## Khởi chạy nhanh

Yêu cầu **Node.js >= 18**. Không cần `npm install`.

```bash
git clone https://github.com/chanhung2485/hoantienganma.git
cd hoantienganma
npm start
```

Mở trình duyệt tại **http://127.0.0.1:8787**.

### Biến môi trường

| Biến | Mặc định | Mô tả |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Địa chỉ lắng nghe của HTTP server |
| `PORT` | `8787` | Cổng chạy server |
| `PUBLIC_ORIGIN` | *(theo request)* | Origin công khai khi chạy sau reverse proxy/tunnel |
| `RESET_STORE` | `0` | Đặt `1` để khởi tạo lại dữ liệu seed (`app/data/store.json`) |

### Tài khoản demo

- **Người dùng**: `demo@costeffective.cv` / `Demo@123`
- **Quản trị (`/admin/login`)**: `admin@costeffective.cv` / `Admin@123`

> Chi tiết kỹ thuật về ứng dụng web và các luồng chạy cục bộ xem thêm tại [app/README.md](app/README.md).

---

## Kiểm thử

Khởi động server trước, sau đó chạy các bộ smoke test:

```bash
# 88 kiểm thử HTTP / API / SSR pages
npm test

# 21 kiểm thử giao diện end-to-end qua Chrome headless (CDP)
npm run test:ui
```

---

## Cấu trúc dự án

```text
hoantienganma/
├── app/                      # Ứng dụng web SSR + JSON API (Node.js thuần)
│   ├── server.mjs            # HTTP server, router, auth, API endpoints
│   ├── lib/                  # Store, layout, page templates, price history
│   ├── public/               # CSS & JS phía client (ES5/vanilla)
│   ├── screenshots/          # Ảnh xem trước giao diện
│   ├── smoke-test.mjs        # Kiểm thử API & SSR (88 checks)
│   └── ui-smoke.mjs          # Kiểm thử UI qua CDP (21 checks)
├── api/
│   └── ganma-openapi.yaml    # Đặc tả OpenAPI 3.0 cho các API JSON
├── docs/                     # Tài liệu kiến trúc, nghiệp vụ & bảo mật
├── notes/                    # Ghi chú phân tích chi tiết theo từng phân hệ
├── tools/                    # Script hỗ trợ phân tích & kiểm tra API
├── package.json
└── LICENSE
```

---

## Tài liệu kỹ thuật

| Tài liệu | Nội dung |
| --- | --- |
| [docs/00-tong-quan-kien-truc.md](docs/00-tong-quan-kien-truc.md) | Kiến trúc tổng thể, tech stack và sơ đồ module |
| [docs/01-frontend.md](docs/01-frontend.md) | Bản đồ route, component UI, state, storage và PWA |
| [docs/02-backend-api.md](docs/02-backend-api.md) | Hành vi HTTP, xác thực, CSRF/CORS, cookie và nhóm endpoint |
| [docs/03-nghiep-vu.md](docs/03-nghiep-vu.md) | Luồng nghiệp vụ end-to-end: auth, voucher, tích điểm, deal, đua top |
| [docs/04-du-lieu-va-schema.md](docs/04-du-lieu-va-schema.md) | Schema thực thể và cấu trúc payload |
| [docs/05-bao-mat-va-chat-luong.md](docs/05-bao-mat-va-chat-luong.md) | Đánh giá bảo mật, rủi ro và chất lượng hệ thống |
| [docs/06-lo-trinh-clone.md](docs/06-lo-trinh-clone.md) | Bản thiết kế triển khai và checklist parity |
| [api/ganma-openapi.yaml](api/ganma-openapi.yaml) | Hợp đồng OpenAPI 3.0 |

---

## Giấy phép

Phát hành theo giấy phép [MIT](LICENSE).
