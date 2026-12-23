import { escapeHtml } from './store.mjs';

const ICON_PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
  ticket: '<path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z"/><path d="M13 5v14"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.8a1 1 0 0 0 1-.8L21 8H6.2"/>',
  trophy: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a3 3 0 0 0 3 3"/><path d="M17 6h3v2a3 3 0 0 1-3 3"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/><path d="M12 8H8.5a2.5 2.5 0 1 1 0-5C11 3 12 8 12 8Z"/><path d="M12 8h3.5a2.5 2.5 0 1 0 0-5C13 3 12 8 12 8Z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a4.5 4.5 0 0 1 5 4.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bell: '<path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.4 8.2 8 9 4.6-.8 8-4 8-9V6l-8-3Z"/>',
  medal: '<circle cx="12" cy="14" r="5"/><path d="M9 3h6l-1.5 6h-3L9 3Z"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8"/><path d="M9.5 10.5c0-1 1.1-1.5 2.5-1.5s2.5.5 2.5 1.5-1 1.4-2.5 1.5-2.5.5-2.5 1.5 1.1 1.5 2.5 1.5 2.5-.5 2.5-1.5"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4V4Z"/>',
  play: '<polygon points="8,5 19,12 8,19" fill="currentColor" stroke="none"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  compass: '<circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.2,13.2 8.5,15.5 10.8,10.8"/>',
  box: '<path d="M3 8.5 12 4l9 4.5-9 4.5-9-4.5Z"/><path d="M3 8.5V16l9 4.5 9-4.5V8.5"/><path d="M12 13v7.5"/>',
  receipt: '<path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V3Z"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/>',
  flag: '<path d="M5 3v18"/><path d="M5 4h11l-2 4 2 4H5"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  close: '<path d="m6 6 12 12"/><path d="M18 6 6 18"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
  bulb: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
  tag: '<path d="M20.6 11.4 12.6 3.4A2 2 0 0 0 11.2 3H5a2 2 0 0 0-2 2v6.2a2 2 0 0 0 .6 1.4l8 8a2 2 0 0 0 2.8 0l6.2-6.2a2 2 0 0 0 0-2.8Z"/><circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none"/>',
};

export function icon(name, size = 20) {
  const path = ICON_PATHS[name] || ICON_PATHS.tag;
  return `<svg class="svg-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

export function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function authModalHtml() {
  return `
  <div id="authModal" class="modal-backdrop" aria-hidden="true">
    <section class="auth-sheet" role="dialog" aria-modal="true" aria-labelledby="authTitle">
      <button class="modal-close" type="button" data-close-auth aria-label="Đóng">${icon('close', 16)}</button>
      <div class="auth-brand"><img src="/public/logo.jpg" alt="costeffective.cv" width="54" height="54"><div><span class="eyebrow">COST-EFFECTIVE</span><h2 id="authTitle">Chào mừng đến costeffective.cv</h2></div></div>
      <p class="auth-sub">Đăng nhập để tích điểm, đổi quà và lưu deal yêu thích.</p>
      <div class="auth-tabs" role="tablist">
        <button type="button" class="auth-tab active" data-auth-tab="login">Đăng nhập</button>
        <button type="button" class="auth-tab" data-auth-tab="register">Đăng ký</button>
      </div>
      <form id="loginForm" class="auth-form">
        <label>Email<input class="input" type="email" name="email" value="demo@costeffective.cv" autocomplete="username" required></label>
        <label>Mật khẩu<input class="input" type="password" name="password" value="Demo@123" autocomplete="current-password" required></label>
        <button class="btn btn-primary btn-block" type="submit">Đăng nhập</button>
        <div class="demo-hint">Tài khoản demo: <b>demo@costeffective.cv</b> · <b>Demo@123</b></div>
      </form>
      <form id="registerForm" class="auth-form" hidden>
        <label>Email<input class="input" type="email" name="email" placeholder="ban@email.com" autocomplete="username" required></label>
        <label>Mật khẩu<input class="input" type="password" name="password" placeholder="Ít nhất 6 ký tự, có chữ hoa, số, ký tự đặc biệt" autocomplete="new-password" required></label>
        <div class="otp-row">
          <label>Mã OTP<input class="input" name="otp" inputmode="numeric" maxlength="6" placeholder="6 chữ số" required></label>
          <button class="btn btn-soft" type="button" id="sendOtpBtn">Lấy mã</button>
        </div>
        <button class="btn btn-primary btn-block" type="submit">Tạo tài khoản</button>
        <div class="demo-hint">OTP được hiển thị ngay sau khi bấm “Lấy mã”.</div>
      </form>
      <p class="auth-foot">Bằng việc tiếp tục, bạn đồng ý với <a href="/chinh-sach-bao-mat">Chính sách bảo mật</a>.</p>
    </section>
  </div>`;
}

export function headerHtml(user, active = '') {
  const nav = user
    ? `<a class="icon-btn" href="/thong-bao" aria-label="Thông báo">${icon('bell', 18)}<span class="bell-dot"></span></a>
       <button class="avatar-btn" type="button" data-open-profile aria-label="Mở menu tài khoản" title="${escapeHtml(user.name)}">${escapeHtml((user.name || 'G').trim().charAt(0).toUpperCase())}</button>`
    : `<button class="btn btn-white btn-sm" type="button" data-open-auth>Đăng nhập</button>`;
  return `
  <header class="topbar">
    <a class="brand" href="/" aria-label="costeffective.cv trang chủ">
      <img src="/public/logo.jpg" alt="" width="40" height="40">
      <span class="brand-word">costeffective<span>.cv</span></span>
    </a>
    <div class="top-actions">${nav}</div>
  </header>`;
}

export function seasonStrip() {
  return `<div class="season-strip">${icon('tag', 16)}<div><b>Ưu đãi tháng 12</b> · Săn mã giảm giá Shopee mỗi ngày</div></div>`;
}

export function profileDrawer(user) {
  if (!user) return '';
  return `
  <div id="profileDrawer" class="drawer-backdrop" aria-hidden="true">
    <aside class="drawer-panel">
      <button class="modal-close" type="button" data-close-profile aria-label="Đóng">${icon('close', 16)}</button>
      <div class="drawer-hero">
        <div class="avatar-lg" style="background:${user.rank.accent}">${escapeHtml(user.name.charAt(0).toUpperCase())}</div>
        <div><span class="eyebrow" style="color:#ffe4d6">TÀI KHOẢN COST-EFFECTIVE</span><h3>${escapeHtml(user.name)}</h3>
        <span class="rank-pill" style="--accent:${user.rank.accent}">${escapeHtml(user.rank.name)}</span></div>
      </div>
      <div class="drawer-links">
        <a href="/ca-nhan">${icon('user', 18)}<span>Tài khoản cá nhân</span></a>
        <a href="/thong-ke">${icon('chart', 18)}<span>Điểm tích luỹ &amp; đơn hàng</span></a>
        <a href="/doi-qua">${icon('gift', 18)}<span>Đổi quà &amp; rút tiền</span></a>
        <a href="/hang-thanh-vien">${icon('medal', 18)}<span>Hạng thành viên</span></a>
        <a href="/gioi-thieu">${icon('users', 18)}<span>Giới thiệu bạn mới</span></a>
        <a href="/thong-bao">${icon('bell', 18)}<span>Thông báo</span></a>
      </div>
      <button class="btn btn-danger-outline btn-block" type="button" data-logout>Đăng xuất tài khoản</button>
    </aside>
  </div>`;
}

export function bottomNav(active = '') {
  const item = (key, href, iconName, label) => `<a href="${href}" class="bottom-link ${active === key ? 'active' : ''}"><span class="bottom-icon">${icon(iconName, 20)}</span><span>${label}</span></a>`;
  return `<nav class="bottom-nav" aria-label="Điều hướng nhanh">
    ${item('home', '/', 'home', 'Trang chủ')}
    ${item('points', '/tich-diem', 'coin', 'Tích điểm')}
    <a href="/san-deal" class="bottom-deal ${active === 'deals' ? 'active' : ''}"><span class="deal-fab">${icon('bolt', 22)}</span><span>Săn Deal</span></a>
    ${item('rewards', '/doi-qua', 'gift', 'Đổi quà')}
    ${item('profile', '/ca-nhan', 'user', 'Cá nhân')}
  </nav>`;
}

export function layout({ title, description = '', body = '', user = null, active = '', bodyClass = '', scripts = [], pageData = null }) {
  const dataScript = pageData === null ? '' : `<script>window.__PAGE__ = ${jsonForScript(pageData)};</script>`;
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#B91C1C">
  <meta name="description" content="${escapeHtml(description || 'costeffective.cv: công cụ gắn mã, tích điểm và săn deal Shopee.')}">
  <title>${escapeHtml(title)}${/costeffective\.cv/i.test(title) ? '' : ' · costeffective.cv'}</title>
  <link rel="icon" href="/public/logo.jpg">
  <link rel="manifest" href="/manifest.json">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap">
  <link rel="stylesheet" href="/public/style.css">
</head>
<body class="${escapeHtml(bodyClass)}">
  <div class="app-shell">
    <div class="hero-bg" aria-hidden="true"></div>
    ${headerHtml(user, active)}
    <main class="page">
      ${body}
    </main>
    ${bottomNav(active)}
  </div>
  ${authModalHtml()}
  ${profileDrawer(user)}
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
  ${dataScript}
  <script src="/public/app.js"></script>
  ${scripts.map(src => `<script src="${src}"></script>`).join('\n')}
</body>
</html>`;
}

export function pageHead(title, subtitle = '', back = '/') {
  return `<div class="page-head">
    <a class="back-btn" href="${back}" aria-label="Quay lại">‹</a>
    <div><h1>${escapeHtml(title)}</h1>${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}</div>
  </div>`;
}

export function loginPrompt(title, text) {
  return `<section class="card empty-login">
    <div class="empty-icon">${icon('lock', 32)}</div>
    <h2>${escapeHtml(title)}</h2>
    <p>${escapeHtml(text)}</p>
    <button class="btn btn-primary" type="button" data-open-auth>Đăng nhập ngay</button>
  </section>`;
}

export function voucherCardHtml(v) {
  const left = Math.max(0, Math.min(100, Number(v.percent_left) || 0));
  const used = 100 - left;
  const soldOut = typeof v.sold_out === 'boolean' ? v.sold_out : left <= 0;
  return `<article class="voucher-card ${soldOut ? 'sold-out' : ''}">
    <div class="vc-stub"><span class="vc-giam">GIẢM</span><strong>${escapeHtml(v.discount_pct || (String(v.title).match(/(\d{1,3})%/) || [])[1] || '%')}</strong><span class="vc-unit">${v.discount_pct ? '%' : String(v.title).includes('%') ? '%' : ''}</span><small>${escapeHtml(v.ticket_label || 'VOUCHER')}</small></div>
    <div class="vc-body">
      <div class="vc-top"><b>${escapeHtml(v.title)}</b><span class="status ${soldOut ? 'off' : 'on'}">${soldOut ? 'Tạm hết' : 'Còn mã'}</span></div>
      <p>${escapeHtml(v.subtitle || '')}</p>
      ${typeof v.percent_left === 'number' ? `<div class="progress"><i style="width:${used}%"></i></div><div class="vc-meta"><span>Đã dùng ${used}%</span><span>${soldOut && v.hours ? `Thêm lượt theo khung giờ` : `Còn ${left}%`}</span></div>` : ''}
    </div>
  </article>`;
}
