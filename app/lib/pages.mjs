import { TIERS, REWARDS, formatVnd, escapeHtml } from './store.mjs';
import { layout, pageHead, seasonStrip, loginPrompt, icon } from './layout.mjs';

const utilityItems = [
  { href: '/ma-giam-gia', icon: 'ticket', color: 'orange', title: 'Mã giảm giá' },
  { href: '/tich-diem', icon: 'cart', color: 'green', title: 'Mua hàng tích điểm' },
  { href: '/dua-top', icon: 'trophy', color: 'amber', title: 'Đua Top Điểm' },
  { href: '/doi-qua', icon: 'gift', color: 'red', title: 'Đổi quà rút tiền' },
  { href: '/san-deal', icon: 'bolt', color: 'pink', title: 'Săn Deal Hot' },
  { href: '/lich-su-gia', icon: 'chart', color: 'red', title: 'Lịch sử giá' },
  { href: '/gioi-thieu', icon: 'users', color: 'blue', title: 'Giới thiệu bạn mới' },
  { href: '/dong-ho', icon: 'clock', color: 'amber', title: 'Đồng hồ săn sale' },
];

export function homePage({ user, origin }) {
  const userCard = user
    ? `<section class="user-hero card">
        <div class="user-row">
          <div class="avatar-md" style="background:${user.rank.accent}">${escapeHtml(user.name.charAt(0).toUpperCase())}</div>
          <div class="grow"><div class="muted small">Chào mừng trở lại</div><h2>${escapeHtml(user.name)}</h2><span class="rank-pill" style="--accent:${user.rank.accent}">${escapeHtml(user.rank.name)}</span></div>
          <a href="/hang-thanh-vien" class="tiny-link">Xem hạng ›</a>
        </div>
        <div class="balance-row">
          <a href="/thong-ke" class="balance-box"><span>Tích luỹ</span><b class="mask-value" data-real="${formatVnd(user.points)}">********</b></a>
          <a href="/thong-ke" class="balance-box"><span>Chờ duyệt</span><b class="mask-value" data-real="${formatVnd(user.points_pending)}">********</b></a>
          <button class="eye-btn" type="button" data-toggle-balance aria-label="Ẩn hoặc hiện điểm">${icon('eye', 16)}</button>
        </div>
      </section>`
    : `<button type="button" class="user-hero guest card" data-open-auth>
        <div class="user-row">
          <div class="avatar-md guest-avatar">${icon('user', 22)}</div>
          <div class="grow"><div class="muted small">Chào bạn mới</div><h2>Đăng nhập tài khoản</h2></div>
          <span class="btn btn-primary btn-sm">Đăng nhập</span>
        </div>
        <p class="guest-note">Đăng nhập để tích điểm, lưu deal và đổi quà mỗi ngày.</p>
      </button>`;
  const grid = utilityItems.map(i => `<a class="util-card" href="${i.href}">
    <span class="util-icon ${i.color}">${icon(i.icon, 22)}</span><span class="util-label">${escapeHtml(i.title)}</span></a>`).join('');
  const body = `
    ${seasonStrip()}
    ${userCard}
    <div class="section-title">${icon('grid', 18)}<h2>Tiện ích</h2></div>
    <section class="util-grid">${grid}</section>
    <div class="section-title">${icon('bulb', 18)}<h2>Khám phá</h2></div>
    <section class="tips-card card">
      <a href="/meo" class="tip-row"><span class="tip-icon">${icon('play', 16)}</span><div><b>Cách lấy mã cho đơn hàng chưa đủ điều kiện tối thiểu</b><small>Video hướng dẫn · Xem ngay</small></div><span>›</span></a>
      <div class="divider"></div>
      <a href="/tham-gia-zalo" class="tip-row"><span class="tip-icon zalo">Zalo</span><div><b>Nhóm Zalo hỗ trợ</b><small>Giải đáp thắc mắc · Tham gia ngay</small></div><span>›</span></a>
    </section>
    <p class="footnote"><a href="/tai-app">Mở trang tải app</a></p>`;
  return layout({ title: 'costeffective.cv - Gắn Mã Voucher Tự Động & Săn Sale Giảm Giá', body, user, active: 'home', bodyClass: 'home-page' });
}

export function voucherHubPage({ user, items }) {
  const tickets = items.map((v, idx) => `<a href="${escapeHtml(v.href)}" class="ticket-card theme-${escapeHtml(v.theme)}" data-category="${escapeHtml(v.category)}" data-theme="${escapeHtml(v.theme)}" style="--delay:${idx * 40}ms">
      <div class="ticket-stub"><small>${escapeHtml(v.stub_top)}</small><strong>${escapeHtml(v.stub_num)}</strong><span>${escapeHtml(v.stub_unit)}</span><em>${escapeHtml(v.stub_tag)}</em></div>
      <div class="ticket-info"><h3>${escapeHtml(v.title)}</h3><p>${escapeHtml(v.subtitle)}</p>${v.note ? `<small>${escapeHtml(v.note)}</small>` : ''}<span class="ticket-cta">Lấy mã</span></div>
    </a>`).join('');
  const body = `${pageHead('Mã giảm giá', 'Chọn mã phù hợp rồi lấy mã trong vài giây')}
    <div class="filter-row" id="hubFilters"><button class="chip active" data-filter="all">Tất cả</button><button class="chip" data-filter="shopee">Shopee</button><button class="chip" data-filter="voucher">Voucher</button></div>
    <section id="voucherList" class="ticket-list">${tickets}</section>
    <p class="footnote">Danh sách tự làm mới mỗi 30 giây.</p>`;
  return layout({ title: 'Mã Giảm Giá - costeffective.cv', body, user, active: 'deals', pageData: { page: 'hub' } });
}

export function pointsPage({ user }) {
  const tabs = [['shopee', 'Shopee'], ['shopeefood', 'ShopeeFood'], ['tiktok', 'TikTok Shop'], ['lazada', 'Lazada']]
    .map(([p, label], i) => `<button type="button" class="platform-tab ${i === 0 ? 'active' : ''}" data-platform="${p}">${label}</button>`).join('');
  const body = `${pageHead('Mua hàng tích điểm', 'Dán link sản phẩm để tạo link hoàn điểm', '/')}
    <section class="steps-strip"><span><b>1</b> Dán link</span><span><b>2</b> Mua hàng</span><span><b>3</b> Chờ duyệt</span><span><b>4</b> Nhận điểm</span></section>
    <section class="card convert-card">
      <div class="platform-tabs">${tabs}</div>
      <form id="pointsForm" autocomplete="off">
        <div class="input-action">
          <input class="input" id="pointsUrl" type="text" placeholder="Dán link sản phẩm Shopee vào đây…" aria-label="Link sản phẩm">
          <button type="button" class="paste-btn" id="pointsPaste">Dán</button>
        </div>
        <button class="btn btn-primary btn-block" id="pointsSubmit" type="submit">Tạo link tích điểm</button>
      </form>
      <div id="pointsResult" class="result-box" hidden></div>
      <div id="pointsError" class="notice error" hidden></div>
    </section>
    <section class="card rules-card">
      <h3>Điểm được cộng thế nào?</h3>
      <p>Đơn hàng cập nhật sau <b>24–48 giờ</b> kể từ lúc đặt và thanh toán thành công, khi đó điểm vào trạng thái <b>Chờ duyệt</b>. Sau khi nhận hàng và không đổi trả (thường 7–15 ngày), điểm chuyển sang <b>Đã duyệt</b>.</p>
      ${!user ? '<div class="notice amber">Bạn đang xem preview. Cần đăng nhập để sao chép / mua link và ghi nhận điểm.</div>' : ''}
    </section>`;
  return layout({ title: 'Mua hàng tích điểm - costeffective.cv', body, user, active: 'points', scripts: ['/public/points.js'], pageData: { loggedIn: !!user } });
}

export function pricePage({ user }) {
  const body = `${pageHead('Lịch sử giá', 'Tra cứu biến động giá Shopee', '/')}
    <section class="card convert-card price-lookup-card">
      <h2 class="price-card-heading">Tra cứu biến động giá</h2>
      <p class="price-card-subtext">Xem mức giá rẻ nhất trong quá khứ để biết shop có tăng giá ảo trước khi sale không.</p>
      <form id="priceForm" autocomplete="off">
        <label class="price-input-label" for="priceUrl">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
          <span>Dán link sản phẩm Shopee cần kiểm tra giá</span>
        </label>
        <div class="input-action">
          <input class="input" id="priceUrl" type="text" required maxlength="2048" placeholder="https://vn.shp.ee/..." autocomplete="off" enterkeyhint="go">
          <button type="button" class="paste-btn" id="pricePaste" title="Dán từ bộ nhớ tạm">Dán</button>
        </div>
        <select id="priceDays" aria-label="Khoảng thời gian" hidden>
          <option value="30">30 ngày</option>
          <option value="90" selected>90 ngày</option>
          <option value="180">180 ngày</option>
        </select>
        <button class="btn btn-primary btn-block" id="priceSubmit" type="submit">Kiểm tra lịch sử giá</button>
      </form>
      <div id="priceError" class="notice error" role="status" aria-live="polite" hidden></div>
    </section>

    <div id="priceResult" class="price-result-wrap" hidden>
      <p id="lookupSavedNotice" class="lookup-saved-notice" hidden></p>
      <section class="card price-product-card" aria-label="Thông tin sản phẩm">
        <div class="price-product-header">
          <img id="productImage" width="64" height="64" alt="" referrerpolicy="no-referrer" hidden>
          <div class="price-product-info">
            <h3 id="productName"></h3>
            <div id="productPrice" class="price-product-price"></div>
            <div class="price-product-badge">✓ Tra cứu thành công</div>
          </div>
        </div>
        <a id="openShopeeBtn" class="btn btn-primary btn-block product-open" target="_blank" rel="noopener noreferrer" aria-disabled="true">
          <span id="openShopeeLabel">Đang chuẩn bị link Shopee…</span>
        </a>
        <button id="openShopeeRetry" class="btn btn-primary btn-block product-open" type="button" hidden>Thử lại xem trên Shopee</button>
        <p id="openShopeeError" class="product-open-error" role="status" hidden></p>
      </section>

      <section class="card price-chart-card" aria-label="Biến động giá">
        <div class="deal-cards-grid">
          <div class="deal-card deal-current">
            <span class="deal-card-label">Giá gốc hiện tại</span>
            <div class="deal-card-val" id="currentVal">--</div>
          </div>
          <div class="deal-card deal-peak">
            <span class="deal-card-label">Giá đỉnh gần nhất</span>
            <div class="deal-card-val" id="peakVal">--</div>
          </div>
          <div class="deal-card deal-bottom">
            <span class="deal-card-label">Đáy sale rẻ nhất</span>
            <div class="deal-card-val" id="bottomVal">--</div>
          </div>
        </div>

        <div class="chart-shell">
          <div class="chart-title-bar">
            <span id="chartPeriodTitle">Biến động giá</span>
            <div class="chart-pill-tabs" id="chartPillTabs">
              <button type="button" class="chart-pill-tab" data-days="30">30 ngày</button>
              <button type="button" class="chart-pill-tab active" data-days="90">90 ngày</button>
              <button type="button" class="chart-pill-tab" data-days="180">180 ngày</button>
            </div>
          </div>
          <div class="chart-svg-wrap" id="chartSvgWrap">
            <svg id="priceChart" viewBox="0 0 720 280" role="img" aria-label="Biểu đồ lịch sử giá"></svg>
            <div id="chartTooltip" class="chart-floating-tooltip" hidden>
              <div id="tipDate" class="tip-date">--</div>
              <div id="tipPrice" class="tip-price">--</div>
            </div>
          </div>
          <div class="chart-hint-bar">Chạm hoặc rê trên biểu đồ để xem giá từng ngày</div>
        </div>
      </section>
    </div>

    <section id="priceHistory" class="card history-card" hidden aria-label="Lịch sử tra cứu">
      <div class="history-head">
        <h3>Lịch sử tra cứu</h3>
        <button type="button" id="clearPriceHistory">Xoá lịch sử</button>
      </div>
      <div id="priceHistoryList"></div>
      <button type="button" id="togglePriceHistory" class="history-toggle" hidden>Xem thêm</button>
    </section>`;
  return layout({ title: 'Lịch sử giá Shopee - costeffective.cv', body, user, scripts: ['/public/price.js'] });
}

export function clockPage({ user }) {
  const body = `${pageHead('Đồng hồ săn sale', 'Chuẩn mili-giây, đồng bộ giờ server', '/')}
    <section class="clock-card card">
      <span class="clock-label">THỜI GIAN HIỆN TẠI</span>
      <div class="clock-display"><span id="clockHm">00:00:</span><span id="clockSec">00</span><span id="clockMs">.00</span></div>
      <div id="clockDate" class="clock-date"></div>
      <div class="clock-bars" aria-hidden="true"><i id="bar1"></i><i id="bar2"></i><i id="bar3"></i></div>
      <p id="clockCountdownText" class="clock-hint">Chuẩn bị countdown 3 giây cuối mỗi phút</p>
      <div class="clock-controls">
        <div class="segmented"><button type="button" data-precision="0">Giây</button><button type="button" data-precision="1">.1s</button><button type="button" class="active" data-precision="2">.01s</button></div>
        <label class="switch-label"><input type="checkbox" id="countdownToggle" checked><span></span> Countdown 3s</label>
      </div>
      <div class="clock-status"><span id="clockSyncDot" class="dot"></span><span id="clockSyncText">Đang đồng bộ giờ server…</span><button class="tiny-link" type="button" id="clockResync">Đồng bộ lại</button></div>
    </section>
    <section class="card rules-card"><h3>Mẹo săn sale</h3><p>Canh đúng khung giờ voucher thêm lượt (0H · 9H · 12H · 18H) và mở sẵn trang mã giảm giá trước vài giây. Đồng hồ này bù độ trễ mạng bằng cách chọn mẫu có RTT nhỏ nhất trong 3 lần đo.</p><a href="/ma-giam-gia" class="btn btn-soft btn-block">Mở kho mã giảm giá</a></section>`;
  return layout({ title: 'Đồng hồ săn sale chuẩn mili-giây - costeffective.cv', body, user, active: 'home', scripts: ['/public/clock.js'] });
}

const landings = {
  yt: { title: 'Mã 22% x Shopee', sub: 'Gắn mã YouTube Shopping, tối đa 3TR mỗi đơn', mode: 'async', source: 'YT', sample: 'https://s.shopee.vn/demo-shopee-product', cta: 'Gắn Mã YouTube' },
  yt_lz: { title: 'Mã YT x Lazada', sub: 'Hoàn tiền Lazada qua link YouTube', mode: 'async', source: 'LZ', sample: 'https://www.lazada.vn/products/demo.html', cta: 'Gắn Mã Lazada' },
  zalo: { title: 'Mã 25% x Shopee', sub: 'Voucher Zalo Video, giảm tới 150K', mode: 'async', source: '25', sample: 'https://s.shopee.vn/demo-zalo-video', cta: 'Gắn Mã 25%' },
  ma25: { title: 'Mã 25% x Shopee', sub: 'Voucher Zalo Video, giảm tới 150K', mode: 'async', source: '25', sample: 'https://s.shopee.vn/demo-zalo-video', cta: 'Gắn Mã 25%' },
  'ma-25': { title: 'Mã 25% x Shopee', sub: 'Voucher Zalo Video, giảm tới 150K', mode: 'async', source: '25', sample: 'https://s.shopee.vn/demo-zalo-video', cta: 'Gắn Mã 25%' },
  fashion: { title: 'Mã 24% Thời trang', sub: 'Ưu đãi riêng cho ngành thời trang, tối đa 200K', mode: 'sync', source: '', sample: 'https://s.shopee.vn/demo-fashion', cta: 'Gắn Mã Thời Trang' },
  'thoi-trang': { title: 'Mã 24% Thời trang', sub: 'Ưu đãi riêng cho ngành thời trang, tối đa 200K', mode: 'sync', source: '', sample: 'https://s.shopee.vn/demo-fashion', cta: 'Gắn Mã Thời Trang' },
  fb: { title: 'Mã 24% x Shopee', sub: 'Voucher Facebook cho ngành thời trang', mode: 'sync', source: '', sample: 'https://s.shopee.vn/demo-facebook', cta: 'Gắn Mã Facebook' },
  ig: { title: 'Mã 22% x MXH', sub: 'Voucher Instagram, giảm tới 150K', mode: 'sync', source: '', sample: 'https://s.shopee.vn/demo-instagram', cta: 'Gắn Mã Instagram' },
  ma30: { title: 'Mã 30% x Shopee', sub: 'Voucher giảm tới 50K cho đơn từ 0đ', mode: 'claim', source: '', sample: '', cta: 'Mở link lấy mã ngay' },
  'ma-30': { title: 'Mã 30% x Shopee', sub: 'Voucher giảm tới 50K cho đơn từ 0đ', mode: 'claim', source: '', sample: '', cta: 'Mở link lấy mã ngay' },
};

export function landingPage({ prefix, user, voucherQuery = '' }) {
  const config = { ...landings[prefix], prefix, voucherEndpoint: `/${prefix}/vouchers${voucherQuery}` };
  const claim = config.mode === 'claim';
  const form = claim
    ? `<div id="claimWrap"><button class="btn btn-primary btn-block btn-claim" id="claimBtn" type="button">Đang kiểm tra ưu đãi…</button><div id="claimError" class="notice error" hidden></div></div>`
    : `<form id="convertForm" autocomplete="off">
        <div class="input-action"><input class="input" id="shopee-url" type="text" placeholder="${prefix === 'yt_lz' ? 'Dán link Lazada…' : 'Dán link Shopee từ ứng dụng…'}" aria-label="Link sản phẩm"><button type="button" class="paste-btn" id="pasteBtn">Dán</button></div>
        <div class="sample-row"><button class="chip" type="button" id="sampleUrlBtn">Dùng link mẫu</button><span class="muted small">Tự động gửi sau khi dán link hợp lệ</span></div>
        <button class="btn btn-primary btn-block" id="convertBtn" type="submit">${icon('bolt', 16)}<span>${escapeHtml(config.cta)}</span></button>
      </form>`;
  const body = `${pageHead(config.title, config.sub, '/')}
    <div id="maintenanceBanner" class="notice amber" hidden></div>
    <section id="voucher-area" class="card voucher-zone" hidden>
      <div class="section-head"><h3>Ưu đãi đang mở</h3><span class="live-tag"><i></i> LIVE</span></div>
      <div id="voucher-list" class="voucher-list"></div>
    </section>
    <section class="card convert-card">
      <div class="section-head"><h3>${claim ? 'Lấy mã giảm giá' : 'Gắn mã cho đơn hàng'}</h3><span class="secure-tag">${icon('lock', 13)} An toàn</span></div>
      ${form}
      <div id="result-area" class="result-box" hidden></div>
    </section>
    <section id="history-section" class="card history-card" hidden></section>
    <p class="footnote">${claim ? 'Bấm để mở ưu đãi và lấy mã ngay.' : 'Dán link sản phẩm để gắn mã ưu đãi tự động.'}</p>`;
  return layout({ title: `${config.title} - costeffective.cv`, body, user, active: 'deals', scripts: ['/public/landing.js'], pageData: { landing: config }, bodyClass: 'landing-page' });
}

export function dealsPage({ user }) {
  const composer = user ? `<details class="composer card"><summary>${icon('plus', 15)} Đăng deal mới</summary><form id="dealForm"><textarea class="input" name="caption" rows="3" placeholder="Viết nội dung deal, kèm link sản phẩm…" required></textarea><div class="composer-row"><select class="input" name="target_group"><option value="tap-hoa">Tạp hoá</option><option value="voucher">Voucher</option><option value="cong-nghe">Công nghệ</option></select><button class="btn btn-primary" type="submit">Đăng bài</button></div></form></details>` : `<div class="notice amber">Đăng nhập để đăng deal và bình luận. Khách vẫn có thể thích và lưu bài.</div>`;
  const body = `${pageHead('Săn Deal Hot', 'Deal mới mỗi ngày từ các nhóm săn sale', '/')}
    <div class="deal-tools"><div class="search-wrap"><input class="input" id="dealSearch" type="search" placeholder="Tìm deal theo tên sản phẩm…" aria-label="Tìm deal"><button class="icon-btn" id="clearSearch" type="button" aria-label="Xoá tìm kiếm">${icon('close', 14)}</button></div><button class="btn btn-soft btn-sm" id="savedBtn" type="button">${icon('bookmark', 14)}<span>Đã lưu</span><span id="savedCount">0</span></button></div>
    <div class="deal-tabs" id="dealTabs"><button class="tab active" data-cat="all">Tất cả</button><button class="tab" data-cat="tap-hoa">Tạp hoá</button><button class="tab" data-cat="voucher">Voucher</button><button class="tab" data-cat="cong-nghe">Công nghệ</button></div>
    <button class="new-pill" id="newPill" type="button" hidden></button>
    ${composer}
    <div id="dealFeed" class="deal-feed"><div class="skeleton-card"></div><div class="skeleton-card"></div></div>
    <button class="btn btn-soft btn-block" id="loadMoreBtn" type="button" hidden>Xem thêm deal</button>
    <div id="commentsBackdrop" class="modal-backdrop" aria-hidden="true"><section class="comment-sheet" role="dialog" aria-modal="true"><button class="modal-close" type="button" id="closeComments" aria-label="Đóng">${icon('close', 16)}</button><h3>Bình luận</h3><div id="commentList" class="comment-list"></div><form id="commentForm"><div class="input-action"><input class="input" id="commentInput" maxlength="500" placeholder="Viết bình luận…" autocomplete="off"><button class="btn btn-primary btn-sm" type="submit">Gửi</button></div><p class="muted small" id="commentLoginHint" hidden>Đăng nhập để gửi bình luận.</p></form></section></div>`;
  return layout({ title: 'Săn Deal Hot - costeffective.cv', body, user, active: 'deals', scripts: ['/public/deals.js'], pageData: { loggedIn: !!user, userName: user?.name || '' } });
}

export function leaderboardPage({ user, lb }) {
  const medals = ['#1', '#2', '#3'];
  const top = lb.entries.slice(0, 3).map(e => `<div class="podium-item rank-${e.rank}"><div class="podium-avatar" style="--ring:${e.member_rank.tier >= 4 ? '#f59e0b' : e.member_rank.tier >= 2 ? '#3b82f6' : '#94a3b8'}">${escapeHtml(e.name.charAt(0))}</div><span class="medal">${medals[e.rank - 1] || e.rank}</span><b>${escapeHtml(e.name)}</b><span>${Number(e.total_points).toLocaleString('vi-VN')} điểm</span><em>+${Number(e.prize_points).toLocaleString('vi-VN')}đ</em></div>`).join('');
  const rest = lb.entries.slice(3).map(e => `<div class="rank-row ${e.is_me ? 'me' : ''}"><span class="rank-no">#${e.rank}</span><div class="rank-avatar" style="--ring:${e.member_rank.tier >= 2 ? '#3b82f6' : '#94a3b8'}">${escapeHtml(e.name.charAt(0))}</div><div class="grow"><b>${escapeHtml(e.name)}</b><small>${escapeHtml(e.member_rank.name)}${e.is_me ? ' · Bạn' : ''}</small></div><div class="rank-points"><b>${Number(e.total_points).toLocaleString('vi-VN')}</b><small>+${Number(e.prize_points).toLocaleString('vi-VN')}đ</small></div></div>`).join('');
  let standing = '';
  if (!user) standing = `<section class="card standing-card"><div class="standing-head"><h3>${icon('flag', 16)} Thành tích của bạn</h3><span class="muted small">Tháng ${escapeHtml(lb.month.month_label)}</span></div><p>Đăng nhập để xem thứ hạng, khoảng cách điểm và phần thưởng dự kiến của bạn.</p><button class="btn btn-primary btn-sm" type="button" data-open-auth>Đăng nhập ngay</button></section>`;
  else {
    const ms = lb.my_standing;
    standing = `<section class="card standing-card"><div class="standing-head"><h3>${icon('flag', 16)} Thành tích của bạn</h3><span class="muted small">Tháng ${escapeHtml(lb.month.month_label)}</span></div>${ms && ms.ranked ? `<div class="standing-grid"><div><span>Hạng hiện tại</span><b>#${ms.rank}</b></div><div><span>Điểm tạm tính</span><b>${Number(ms.total_points).toLocaleString('vi-VN')}</b></div><div><span>Số đơn hợp lệ</span><b>${ms.order_count}</b></div><div><span>Thưởng dự kiến</span><b>+${Number(ms.prize_points || 0).toLocaleString('vi-VN')}đ</b></div></div><p class="muted small">${ms.rank <= 10 ? `Bạn đang trong Top 10, tiếp tục giữ phong độ nhé!` : `Còn thiếu ${Number(ms.gap_to_top10 || 0).toLocaleString('vi-VN')} điểm để vào Top 10.`}</p>` : `<p>Bạn chưa có điểm trong tháng ${escapeHtml(lb.month.month_label)}. Mua sắm qua Tích điểm để tham gia đua top nhận thưởng tới 500.000đ!</p><a class="btn btn-primary btn-sm" href="/tich-diem">Mua ngay</a>`}</section>`;
  }
  const body = `<section class="lb-hero">
      <div class="lb-top"><a class="back-btn light" href="/" aria-label="Quay lại">‹</a><span class="lb-pill">${escapeHtml(lb.month.phase_label)}</span></div>
      <span class="eyebrow" style="color:#ffe0cf">COST-EFFECTIVE LEADERBOARD</span>
      <h1>Đua Top Điểm Tháng ${escapeHtml(lb.month.month_label)}</h1>
      <p>Tích điểm mua sắm mỗi ngày, chinh phục bảng xếp hạng và nhận thưởng vào ví.</p>
      <div class="countdown-box"><small>${escapeHtml(lb.month.countdown_label)}</small><strong id="lbCountdown">--:--:--</strong></div>
    </section>
    <section class="card podium-card"><div class="section-head"><h3>Top 3 dẫn đầu</h3><span class="muted small">Cập nhật ${escapeHtml(lb.last_updated_at)}</span></div><div class="podium">${top}</div></section>
    <section class="card rank-list-card"><div class="section-head"><h3>Bảng xếp hạng</h3><span class="muted small">Top 4 – 10</span></div>${rest}</section>
    ${standing}
    <section class="card prize-card"><h3>Cơ cấu giải thưởng</h3><div class="prize-grid"><div><span>Top 1</span><b>500.000đ</b></div><div><span>Top 2</span><b>300.000đ</b></div><div><span>Top 3</span><b>200.000đ</b></div><div><span>Top 4–5</span><b>100.000đ</b></div><div><span>Top 6–10</span><b>50.000đ</b></div><div class="total"><span>Tổng giải</span><b>1.450.000đ</b></div></div><p class="muted small">Điểm xếp hạng tạm tính gồm điểm Đã duyệt + Chờ duyệt của các đơn phát sinh trong tháng. Kết quả cuối chỉ tính đơn Đã duyệt.</p></section>`;
  return layout({ title: 'Đua Top Điểm Tháng - costeffective.cv', body, user, active: 'home', pageData: { leaderboard: { countdown: lb.month.countdown_target } } });
}

export function profilePage({ user }) {
  const body = !user ? `${pageHead('Tài khoản cá nhân', '', '/')}${loginPrompt('Đăng nhập tài khoản', 'Xem hồ sơ, ví điểm, hạng thành viên và cài đặt tài khoản của bạn.')}`
    : `${pageHead('Tài khoản cá nhân', 'Quản lý hồ sơ và ví điểm của bạn', '/')}
      <section class="profile-card card">
        <div class="profile-top"><div class="avatar-lg" style="background:${user.rank.accent}">${escapeHtml(user.name.charAt(0).toUpperCase())}</div><div><h2>${escapeHtml(user.name)}</h2><span class="rank-pill" style="--accent:${user.rank.accent}">${escapeHtml(user.rank.name)}</span><p class="muted small">${escapeHtml(user.email)}</p></div></div>
        <div class="wallet-grid"><a href="/thong-ke"><span>Điểm tích luỹ</span><b class="mask-value" data-real="${formatVnd(user.points)}">********</b></a><a href="/thong-ke"><span>Chờ duyệt</span><b class="mask-value" data-real="${formatVnd(user.points_pending)}">********</b></a><button class="eye-btn" type="button" data-toggle-balance aria-label="Ẩn hoặc hiện điểm">${icon('eye', 16)}</button></div>
      </section>
      <section class="card account-card"><h3>Thông tin chung</h3>
        <form id="phoneForm" class="phone-form"><label>Số điện thoại<input class="input" id="phoneInput" name="phone" value="${escapeHtml(user.phone_number || '')}" placeholder="Chưa cập nhật" inputmode="tel"></label><button class="btn btn-soft" type="submit">Lưu</button></form>
        <a class="menu-row" href="/hang-thanh-vien"><span class="menu-label">${icon('medal', 17)} Hạng thành viên</span><b>${escapeHtml(user.rank.name)} ›</b></a>
        <a class="menu-row" href="/gioi-thieu"><span class="menu-label">${icon('users', 17)} Giới thiệu bạn mới</span><b>Nhận 30% ›</b></a>
        <a class="menu-row" href="/doi-qua"><span class="menu-label">${icon('gift', 17)} Đổi quà &amp; rút tiền</span><b>›</b></a>
        <a class="menu-row" href="/thong-bao"><span class="menu-label">${icon('bell', 17)} Thông báo</span><b>›</b></a>
        <a class="menu-row" href="/chinh-sach-bao-mat"><span class="menu-label">${icon('shield', 17)} Chính sách bảo mật</span><b>›</b></a>
      </section>
      <button class="btn btn-danger-outline btn-block" type="button" data-logout>Đăng xuất tài khoản</button>`;
  return layout({ title: 'Tài khoản cá nhân - costeffective.cv', body, user, active: 'profile' });
}

export function referralPage({ user, origin, stats = { invited: 0, income: 0 } }) {
  const link = user ? `${origin}/?ref=${encodeURIComponent(user.referral_code)}` : '';
  const body = `${pageHead('Giới thiệu bạn mới', 'Mời bạn mới, nhận hoa hồng 30%', '/')}
    <section class="ref-hero"><span class="tag">THƯỞNG GIỚI THIỆU 30%</span><h1>Mời bạn mới,<br>nhận hoa hồng 30%</h1><p>Nhận riêng 30% điểm thưởng trên mỗi đơn bạn bè được duyệt trong 3 tháng. Bạn mới vẫn nhận đủ 100% điểm.</p></section>
    ${user ? `<section class="card ref-link-card"><label>Link giới thiệu của bạn</label><div class="input-action"><input class="input" id="refLink" readonly value="${escapeHtml(link)}"><button class="btn btn-primary btn-sm" type="button" id="copyRefBtn">Sao chép</button></div>
      <div class="stats-row"><div><span>Đã giới thiệu</span><b>${stats.invited}</b></div><div><span>Thu nhập giới thiệu</span><b>${formatVnd(stats.income)}</b></div></div></section>`
      : `<section class="card empty-login compact"><p>Đăng nhập để lấy link giới thiệu và theo dõi hoa hồng.</p><button class="btn btn-primary" type="button" data-open-auth>Đăng nhập ngay</button></section>`}
    <section class="card ref-steps"><h3>Chương trình hoạt động thế nào?</h3><ol><li><b>Chia sẻ link riêng</b> cho bạn bè qua Zalo, Facebook hoặc sao chép.</li><li><b>Bạn mới đăng ký trong 24 giờ</b> và mua sắm qua mục Tích điểm.</li><li><b>Nhận 30% điểm thưởng</b> trên mỗi đơn được duyệt của bạn mới trong 3 tháng.</li></ol><div class="notice green">Ví dụ: bạn bè được cộng 10.000đ, bạn nhận thêm 3.000đ. Bạn bè vẫn nhận đủ 10.000đ.</div><p class="muted small">Áp dụng cho thành viên đã tích luỹ đủ 10.000đ điểm thưởng. Không áp dụng nếu nhiều tài khoản cùng thiết bị hoặc tự giới thiệu.</p></section>`;
  return layout({ title: 'Giới thiệu bạn mới - costeffective.cv', body, user, active: 'profile' });
}

export function rankPage({ user }) {
  const current = user ? user.rank.tier : 0;
  const list = [...TIERS].reverse().map(t => `<section class="card tier-card ${current === t.tier ? 'current' : ''}" style="--accent:${t.accent}">
      <div class="tier-medal" style="background:${t.accent}">${t.tier}</div>
      <div class="grow"><div class="tier-head"><h3>${escapeHtml(t.name)}</h3>${current === t.tier ? '<span class="tag">Hạng của bạn</span>' : ''}</div><p>Điểm cần đạt (90 ngày): <b>${escapeHtml(t.min_text)}</b></p></div>
    </section>`).join('');
  const body = `${pageHead('Hạng thành viên', '5 cấp bậc thành viên costeffective.cv', '/')}
    <section class="rank-banner"><span class="eyebrow" style="color:#ffe0cf">COST-EFFECTIVE MEMBER RANKS</span><h1>Hành trình tích luỹ<br>của riêng bạn</h1><p>Thăng hạng bằng điểm đã duyệt trong 90 ngày. Hạng càng cao, ưu đãi càng nhiều.</p></section>
    <div class="tier-list">${list}</div>
    <section class="card rules-card"><h3>Quy tắc xét hạng</h3><p>Xét theo điểm đã duyệt trong 90 ngày gần nhất. Không tính thưởng Đua Top, cài app, hoa hồng giới thiệu hoặc thưởng sự kiện. Hạng có thể thay đổi khi đơn hoàn hoặc quá hạn đối soát.</p></section>`;
  return layout({ title: 'Hạng thành viên - costeffective.cv', body, user, active: 'profile' });
}

export function notificationsPage({ user, notifications }) {
  if (!user) return layout({ title: 'Thông báo - costeffective.cv', body: `${pageHead('Thông báo', 'Cập nhật đơn hàng và phần thưởng', '/')}${loginPrompt('Đăng nhập để xem thông báo', 'Theo dõi duyệt đơn, cộng điểm, đổi quà và các chương trình ưu đãi.')}`, user, active: 'home' });
  const unread = notifications.filter(n => !n.is_read).length;
  const icons = { approved: icon('check', 16), pending: icon('clock', 16), rejected: icon('close', 16), reward: icon('gift', 16), success: icon('gift', 16), info: icon('bell', 16) };
  const cards = notifications.length ? notifications.map(n => `<div class="noti-item ${!n.is_read ? 'unread' : ''}" data-noti-id="${n.id}" data-noti-url="${escapeHtml(n.url || '')}">
      <span class="noti-icon ${escapeHtml(n.type)}">${icons[n.type] || icon('bell', 16)}</span>
      <div class="grow"><b>${escapeHtml(n.title)}</b><p>${escapeHtml(n.message || '')}</p><small>${new Date(n.created_at).toLocaleString('vi-VN')}</small></div>
      ${!n.is_read ? '<i class="unread-dot"></i>' : ''}
    </div>`).join('') : `<div class="empty-state"><div class="empty-icon">${icon('bell', 32)}</div><h3>Chưa có thông báo</h3><p>Khi bạn có đơn hàng hoặc phần thưởng mới, thông tin sẽ xuất hiện tại đây.</p></div>`;
  const body = `${pageHead('Thông báo', 'Cập nhật đơn hàng và phần thưởng', '/')}
    <div class="noti-summary"><span><b id="unreadCount">${unread}</b> chưa đọc</span><button class="btn btn-soft btn-sm" type="button" data-read-all ${unread ? '' : 'hidden'}>Đọc tất cả</button></div>
    <section id="notiList" class="card noti-list">${cards}</section>`;
  return layout({ title: 'Thông báo - costeffective.cv', body, user, active: 'home' });
}

export function rewardsPage({ user, redemptions }) {
  if (!user) return layout({ title: 'Đổi quà & Rút tiền - costeffective.cv', body: `${pageHead('Đổi quà & Rút tiền', 'Dùng điểm thưởng đổi quà và rút tiền', '/')}${loginPrompt('Đăng nhập để đổi quà', 'Kiểm tra số dư điểm thưởng, đổi thẻ cào điện thoại và rút tiền về tài khoản ngân hàng!')}`, user, active: 'rewards' });
  const rewardCards = REWARDS.map(r => `<article class="reward-card" style="--delay:${Number(r.id.replace(/\D/g, '')) || 0}ms"><div class="reward-icon">${icon(r.kind === 'cash' ? 'coin' : 'gift', 20)}</div><div class="grow"><h3>${escapeHtml(r.title)}</h3><small>${escapeHtml(r.note)}</small></div><div class="reward-foot"><b>${formatVnd(r.cost)}</b><button class="btn btn-primary btn-sm reward-btn" type="button" data-reward="${r.id}">${r.kind === 'cash' ? 'Rút tiền' : 'Đổi ngay'}</button></div></article>`).join('');
  const history = redemptions.length ? redemptions.slice().reverse().map(r => `<div class="history-row"><span class="noti-icon reward">${icon('gift', 16)}</span><div class="grow"><b>${escapeHtml(r.title)}</b><small>${new Date(r.created_at).toLocaleString('vi-VN')}</small></div><div class="right"><b>-${formatVnd(r.cost)}</b><small class="status-pill">Đang xử lý</small></div></div>`).join('') : `<div class="empty-state small"><p>Chưa có giao dịch đổi quà nào.</p></div>`;
  const body = `${pageHead('Đổi quà & Rút tiền', 'Dùng điểm thưởng đổi quà và rút tiền', '/')}
    <section class="wallet-card"><span class="eyebrow" style="color:#ffe0cf">VÍ ĐIỂM COST-EFFECTIVE</span><div class="wallet-amount"><small>Điểm khả dụng</small><strong class="mask-value" data-real="${formatVnd(user.points)}">********</strong><button class="eye-btn light" type="button" data-toggle-balance aria-label="Ẩn hiện điểm">${icon('eye', 16)}</button></div><div class="wallet-stats"><div><span>Chờ duyệt</span><b>${formatVnd(user.points_pending)}</b></div><div><span>Hạng thành viên</span><b>${escapeHtml(user.rank.name)}</b></div></div></section>
    <div class="section-title">${icon('gift', 18)}<h2>Kho phần quà</h2></div>
    <section class="reward-list">${rewardCards}</section>
    <section class="card rules-card"><h3>Lưu ý khi đổi quà</h3><p>Điểm sẽ bị trừ ngay khi tạo lệnh. Thẻ cào được xử lý trong vài phút; rút tiền về ngân hàng mất 1–3 ngày làm việc.</p></section>
    <div class="section-title">${icon('receipt', 18)}<h2>Lịch sử đổi quà</h2></div>
    <section class="card history-card">${history}</section>`;
  return layout({ title: 'Đổi quà & Rút tiền - costeffective.cv', body, user, active: 'rewards' });
}

export function statsPage({ user, orders }) {
  if (!user) return layout({ title: 'Điểm tích luỹ - costeffective.cv', body: `${pageHead('Điểm tích luỹ', 'Theo dõi đơn hàng và điểm thưởng', '/')}${loginPrompt('Đăng nhập để xem điểm', 'Theo dõi điểm chờ duyệt, điểm đã duyệt và lịch sử đơn hàng của bạn.')}`, user, active: 'home' });
  const rows = orders.map(o => `<div class="history-row"><span class="noti-icon ${o.status === 'approved' ? 'approved' : 'pending'}">${o.status === 'approved' ? icon('check', 16) : icon('clock', 16)}</span><div class="grow"><b>${escapeHtml(o.title)}</b><small>#${escapeHtml(o.id)} · ${new Date(o.created_at).toLocaleDateString('vi-VN')}</small></div><div class="right"><b class="green">+${Number(o.points).toLocaleString('vi-VN')}đ</b><small>${o.status === 'approved' ? 'Đã duyệt' : 'Chờ duyệt'}</small></div></div>`).join('');
  const body = `${pageHead('Điểm tích luỹ', 'Theo dõi đơn hàng và điểm thưởng', '/')}
    <section class="wallet-card"><span class="eyebrow" style="color:#ffe0cf">VÍ ĐIỂM COST-EFFECTIVE</span><div class="wallet-amount"><small>Tổng điểm khả dụng</small><strong class="mask-value" data-real="${formatVnd(user.points)}">********</strong><button class="eye-btn light" type="button" data-toggle-balance aria-label="Ẩn hiện điểm">${icon('eye', 16)}</button></div><div class="wallet-stats"><div><span>Đã duyệt</span><b>${formatVnd(user.points)}</b></div><div><span>Chờ duyệt</span><b>${formatVnd(user.points_pending)}</b></div></div></section>
    <div class="section-title">${icon('box', 18)}<h2>Đơn hàng gần đây</h2></div>
    <section class="card history-card">${rows}</section>
    <div class="notice amber">Đơn được cập nhật sau 24–48 giờ kể từ khi đặt và thanh toán thành công. Điểm chờ duyệt thường được duyệt sau 7–15 ngày.</div>`;
  return layout({ title: 'Điểm tích luỹ - costeffective.cv', body, user, active: 'home' });
}

export function privacyPage({ user }) {
  const body = `${pageHead('Chính sách bảo mật', 'Cập nhật 01/01/2026', '/')}
    <article class="card prose-card"><h2>1. Dữ liệu chúng tôi thu thập</h2><p>Email, tên hiển thị, ảnh đại diện, số điện thoại (nếu bạn cung cấp), lịch sử đơn hàng và điểm thưởng; mã thiết bị dùng để chống gian lận referral và gửi thông báo.</p><h2>2. Mục đích sử dụng</h2><p>Xác thực tài khoản, ghi nhận điểm hoàn tiền, xử lý đổi quà/rút tiền, chống gian lận và cải thiện trải nghiệm mua sắm.</p><h2>3. Chia sẻ dữ liệu</h2><p>Dữ liệu được chia sẻ với đối tác vận chuyển/đối soát đơn hàng, nhà cung cấp email và dịch vụ push khi cần để vận hành tính năng. Chúng tôi không bán dữ liệu cá nhân.</p><h2>4. Quyền của bạn</h2><p>Bạn có thể xem, cập nhật số điện thoại hoặc yêu cầu xoá tài khoản bất cứ lúc nào tại <a href="/xoa-tai-khoan">trang xoá tài khoản</a>.</p><h2>5. Lưu trữ &amp; bảo mật</h2><p>Phiên đăng nhập được lưu trong cookie HttpOnly; mật khẩu được băm an toàn bằng scrypt.</p></article>`;
  return layout({ title: 'Chính sách bảo mật - costeffective.cv', body, user, active: '' });
}

export function tipsPage({ user }) {
  const body = `${pageHead('Mẹo lấy mã', 'Video hướng dẫn nhanh', '/')}
    <section class="card video-card"><div class="video-cover"><span class="play-big">▶</span><span>Video hướng dẫn · YouTube</span></div><h2>Cách lấy mã cho đơn hàng chưa đủ điều kiện tối thiểu</h2><p>Mẹo nhỏ giúp bạn vẫn dùng được voucher giảm giá khi giá trị đơn hàng chưa đạt mức tối thiểu.</p><a class="btn btn-primary btn-block" href="https://www.youtube.com/watch?v=Bj4ga9cc8M4" target="_blank" rel="noopener">Xem video trên YouTube</a></section>
    <section class="card rules-card"><h3>Mẹo nhanh</h3><ul class="tips-ul"><li>Dán link sản phẩm dạng <code>vn.shp.ee/…</code> hoặc <code>s.shopee.vn/…</code>, không dùng link video có <code>smtt=0</code>.</li><li>Canh các khung giờ <b>0H · 9H · 12H · 18H</b> để lấy voucher thêm lượt.</li><li>Đăng nhập trước khi tạo link tích điểm để hệ thống ghi nhận đúng người mua.</li></ul></section>`;
  return layout({ title: 'Mẹo lấy mã - costeffective.cv', body, user, active: '' });
}

export function deleteAccountPage({ user }) {
  const body = `${pageHead('Yêu cầu xoá tài khoản', 'Hành động không thể hoàn tác', '/ca-nhan')}
    <section class="card prose-card"><div class="empty-icon">${icon('trash', 32)}</div><h2>Xoá vĩnh viễn tài khoản?</h2><p>Toàn bộ điểm tích luỹ, lịch sử đơn hàng, thông báo và quyền lợi thành viên của ${user ? `<b>${escapeHtml(user.email)}</b>` : 'tài khoản hiện tại'} sẽ bị xoá. Bạn không thể khôi phục sau khi xác nhận.</p><div class="notice amber">Hệ thống giữ lại mã thiết bị trên trình duyệt để chống lạm dụng referral.</div>${user ? `<button class="btn btn-danger btn-block" type="button" id="deleteAccountBtn">Xoá tài khoản của tôi</button>` : `<button class="btn btn-primary btn-block" type="button" data-open-auth>Đăng nhập để tiếp tục</button>`}</section>`;
  return layout({ title: 'Yêu cầu xoá tài khoản - costeffective.cv', body, user, active: '' });
}

export function taiAppPage({ user }) {
  const body = `${pageHead('Tải App costeffective.cv', 'Dùng bản web ngay trên điện thoại', '/')}
    <section class="card app-download-card"><img src="/public/logo.jpg" alt="costeffective.cv" width="92" height="92"><h2>costeffective.cv: Gắn mã &amp; Mua sắm</h2><p>Ứng dụng Android/iOS đang hoàn thiện; bản web có đủ voucher, tích điểm và săn deal.</p><a class="btn btn-primary btn-block" href="/">Mở bản web</a></section>`;
  return layout({ title: 'Tải App costeffective.cv', body, user, active: '' });
}

export function adminLoginPage({ error = '' }) {
  const body = `<div class="admin-login card"><img src="/public/logo.jpg" alt="costeffective.cv" width="64" height="64"><span class="eyebrow">COST-EFFECTIVE ADMIN</span><h1>Đăng nhập quản trị</h1>${error ? `<div class="notice error">${escapeHtml(error)}</div>` : ''}<form method="POST" action="/admin/api/login"><label>Tài khoản<input class="input" name="username" value="admin@costeffective.cv" required></label><label>Mật khẩu<input class="input" name="password" type="password" value="Admin@123" required></label><button class="btn btn-primary btn-block" type="submit">Đăng nhập</button></form><p class="muted small">Demo: admin@costeffective.cv / Admin@123</p></div>`;
  return layout({ title: 'Quản trị - Đăng nhập', body, user: null, bodyClass: 'admin-page' });
}

export function adminDashboardPage({ user, store }) {
  const users = store.users.length, deals = store.deals.length, redemptions = store.redemptions.length;
  const rows = store.users.map(u => `<div class="rank-row"><div class="rank-avatar" style="--ring:#ef4444">${escapeHtml(u.name.charAt(0))}</div><div class="grow"><b>${escapeHtml(u.name)}</b><small>${escapeHtml(u.email)} · ${escapeHtml(u.role)}</small></div><div class="rank-points"><b>${Number(u.points).toLocaleString('vi-VN')}đ</b><small>chờ ${Number(u.points_pending).toLocaleString('vi-VN')}đ</small></div></div>`).join('');
  const body = `<div class="admin-shell"><div class="admin-head"><div><span class="eyebrow">COST-EFFECTIVE ADMIN</span><h1>Bảng điều khiển</h1></div><form method="POST" action="/admin/logout"><button class="btn btn-soft btn-sm" type="submit">Đăng xuất</button></form></div>
    <div class="admin-metrics"><div><span>Người dùng</span><b>${users}</b></div><div><span>Deal đang có</span><b>${deals}</b></div><div><span>Lượt đổi quà</span><b>${redemptions}</b></div></div>
    <section class="card rank-list-card"><div class="section-head"><h3>Thành viên</h3><span class="muted small">Dữ liệu demo cục bộ</span></div>${rows}</section></div>`;
  return layout({ title: 'Quản trị - Tổng quan', body, user, active: '', bodyClass: 'admin-page' });
}

export function notFoundPage({ user, path }) {
  const body = `<section class="card empty-state"><div class="empty-icon">${icon('compass', 32)}</div><h1>404</h1><p>Không tìm thấy trang <code>${escapeHtml(path)}</code>.</p><a class="btn btn-primary" href="/">Về trang chủ</a></section>`;
  return layout({ title: 'Không tìm thấy trang - costeffective.cv', body, user, active: '' });
}
