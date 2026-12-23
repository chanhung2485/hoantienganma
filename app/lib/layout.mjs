import { escapeHtml } from './store.mjs';

export function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function authModalHtml() {
  return `
  <div id="authModal" class="modal-backdrop" aria-hidden="true">
    <section class="auth-sheet" role="dialog" aria-modal="true" aria-labelledby="authTitle">
      <button class="modal-close" type="button" data-close-auth aria-label="Đóng">✕</button>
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
    ? `<a class="icon-btn" href="/thong-bao" aria-label="Thông báo">🔔<span class="bell-dot"></span></a>
       <button class="avatar-btn" type="button" data-open-profile title="${escapeHtml(user.name)}">${escapeHtml((user.name || 'G').trim().charAt(0).toUpperCase())}</button>`
    : `<button class="btn btn-white btn-sm" type="button" data-open-auth>Đăng nhập</button>`;
  return `
  <header class="topbar">
    <a class="brand" href="/" aria-label="costeffective.cv trang chủ">
      <img src="/public/logo.jpg" alt="" width="42" height="42">
      <span class="brand-word">costeffective<span>.cv</span></span>
    </a>
    <div class="top-actions">${nav}</div>
  </header>`;
}

export function seasonStrip() {
  return `<div class="season-strip"><span>🎄</span><div><b>Giáng Sinh An Lành</b> · Săn Sale Noel</div><span class="season-star">✦</span></div>`;
}

export function profileDrawer(user) {
  if (!user) return '';
  return `
  <div id="profileDrawer" class="drawer-backdrop" aria-hidden="true">
    <aside class="drawer-panel">
      <button class="modal-close" type="button" data-close-profile>✕</button>
      <div class="drawer-hero">
        <div class="avatar-lg" style="background:${user.rank.accent}">${escapeHtml(user.name.charAt(0).toUpperCase())}</div>
        <div><span class="eyebrow" style="color:#ffe4d6">TÀI KHOẢN COST-EFFECTIVE</span><h3>${escapeHtml(user.name)}</h3>
        <span class="rank-pill" style="--accent:${user.rank.accent}">${escapeHtml(user.rank.name)}</span></div>
      </div>
      <div class="drawer-links">
        <a href="/ca-nhan">👤 Tài khoản cá nhân</a>
        <a href="/thong-ke">📊 Điểm tích luỹ &amp; đơn hàng</a>
        <a href="/doi-qua">🎁 Đổi quà &amp; rút tiền</a>
        <a href="/hang-thanh-vien">🏅 Hạng thành viên</a>
        <a href="/gioi-thieu">👥 Giới thiệu bạn mới</a>
        <a href="/thong-bao">🔔 Thông báo</a>
      </div>
      <button class="btn btn-danger-outline btn-block" type="button" data-logout>Đăng xuất tài khoản</button>
    </aside>
  </div>`;
}

export function bottomNav(active = '') {
  const item = (key, href, icon, label) => `<a href="${href}" class="bottom-link ${active === key ? 'active' : ''}"><span class="bottom-icon">${icon}</span><span>${label}</span></a>`;
  return `<nav class="bottom-nav" aria-label="Điều hướng nhanh">
    ${item('home', '/', '⌂', 'Trang chủ')}
    ${item('points', '/tich-diem', '✦', 'Tích điểm')}
    <a href="/san-deal" class="bottom-deal ${active === 'deals' ? 'active' : ''}"><span class="deal-fab">⚡</span><span>Săn Deal</span></a>
    ${item('rewards', '/doi-qua', '🎁', 'Đổi quà')}
    ${item('profile', '/ca-nhan', '◉', 'Cá nhân')}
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
  <meta name="description" content="${escapeHtml(description || 'costeffective.cv — công cụ gắn mã, tích điểm và săn deal Shopee.')}">
  <title>${escapeHtml(title)}${/costeffective\.cv/i.test(title) ? '' : ' · costeffective.cv'}</title>
  <link rel="icon" href="/public/logo.jpg">
  <link rel="manifest" href="/manifest.json">
  <link rel="stylesheet" href="/public/style.css">
</head>
<body class="${escapeHtml(bodyClass)}">
  <div class="app-shell">
    <div class="hero-bg"><span class="hero-orb o1"></span><span class="hero-orb o2"></span><span class="snow s1">✦</span><span class="snow s2">✧</span><span class="snow s3">✦</span></div>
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
    <div class="empty-icon">🔐</div>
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
