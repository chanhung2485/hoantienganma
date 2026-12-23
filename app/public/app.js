(function () {
  'use strict';
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var toastTimer = null;

  function toast(message, kind, duration) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = message || '';
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, duration || 2800);
  }

  async function api(url, options) {
    options = options || {};
    var init = { method: options.method || 'GET', headers: {}, credentials: 'same-origin' };
    if (options.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    var res = await fetch(url, init);
    var text = await res.text();
    var data;
    try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { error: text || ('HTTP ' + res.status) }; }
    if (!res.ok && !data.error && !data.detail && !data.message) data.error = 'HTTP ' + res.status;
    data.__status = res.status;
    data.__ok = res.ok;
    return data;
  }

  async function copy(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  // Auth sheet
  function openAuth(tab) {
    var modal = $('#authModal');
    if (!modal) return;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (tab) switchAuthTab(tab);
    setTimeout(function () { var first = $('.auth-form:not([hidden]) input', modal); if (first) first.focus(); }, 180);
  }
  function closeAuth() {
    var modal = $('#authModal');
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
  function switchAuthTab(tab) {
    $$('.auth-tab').forEach(function (b) { b.classList.toggle('active', b.dataset.authTab === tab); });
    var login = $('#loginForm'), reg = $('#registerForm');
    if (login) login.hidden = tab !== 'login';
    if (reg) reg.hidden = tab !== 'register';
  }

  document.addEventListener('click', function (event) {
    var open = event.target.closest('[data-open-auth]');
    if (open) { event.preventDefault(); openAuth(); return; }
    if (event.target.closest('[data-close-auth]')) { closeAuth(); return; }
    var tabBtn = event.target.closest('[data-auth-tab]');
    if (tabBtn) { switchAuthTab(tabBtn.dataset.authTab); return; }
    var modal = $('#authModal');
    if (modal && event.target === modal) closeAuth();
    var profileBtn = event.target.closest('[data-open-profile]');
    if (profileBtn) { openProfile(); return; }
    if (event.target.closest('[data-close-profile]')) { closeProfile(); return; }
    var drawer = $('#profileDrawer');
    if (drawer && event.target === drawer) closeProfile();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') { closeAuth(); closeProfile(); var cm = $('#commentsBackdrop'); if (cm) cm.classList.remove('open'); }
  });

  function openProfile() {
    var drawer = $('#profileDrawer');
    if (!drawer) return;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
  }
  function closeProfile() {
    var drawer = $('#profileDrawer');
    if (!drawer) return;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
  }

  var loginForm = $('#loginForm');
  if (loginForm) loginForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    var fd = new FormData(loginForm);
    var btn = $('button[type=submit]', loginForm);
    btn.disabled = true; btn.textContent = 'Đang đăng nhập…';
    try {
      var data = await api('/auth/login', { method: 'POST', body: { email: String(fd.get('email') || '').trim(), password: String(fd.get('password') || '') } });
      if (data.success) { toast('Đăng nhập thành công', 'success', 900); setTimeout(function () { window.location.reload(); }, 450); }
      else { toast(data.error || 'Đăng nhập thất bại', 'error'); btn.disabled = false; btn.textContent = 'Đăng nhập'; }
    } catch (e) { toast('Lỗi kết nối máy chủ', 'error'); btn.disabled = false; btn.textContent = 'Đăng nhập'; }
  });

  var regForm = $('#registerForm');
  if (regForm) regForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    var fd = new FormData(regForm);
    var btn = $('button[type=submit]', regForm);
    btn.disabled = true; btn.textContent = 'Đang tạo tài khoản…';
    try {
      var data = await api('/auth/register', { method: 'POST', body: { email: String(fd.get('email') || '').trim(), password: String(fd.get('password') || ''), otp: String(fd.get('otp') || '').trim() } });
      if (data.success) { toast('Đăng ký thành công!', 'success', 900); setTimeout(function () { window.location.reload(); }, 450); }
      else { toast(data.error || 'Đăng ký thất bại', 'error'); btn.disabled = false; btn.textContent = 'Tạo tài khoản'; }
    } catch (e) { toast('Lỗi kết nối máy chủ', 'error'); btn.disabled = false; btn.textContent = 'Tạo tài khoản'; }
  });

  var sendOtpBtn = $('#sendOtpBtn');
  if (sendOtpBtn) sendOtpBtn.addEventListener('click', async function () {
    if (!regForm) return;
    var email = String(new FormData(regForm).get('email') || '').trim();
    if (!email) { toast('Vui lòng nhập email trước', 'error'); return; }
    sendOtpBtn.disabled = true; sendOtpBtn.textContent = 'Đang gửi…';
    try {
      var data = await api('/auth/send-otp', { method: 'POST', body: { email: email, type: 'reg' } });
      if (data.success) {
        if (data.dev_otp) { regForm.elements.otp.value = data.dev_otp; toast('Mã OTP demo: ' + data.dev_otp + ' (đã điền sẵn)', 'success', 4200); }
        else toast(data.message || 'Đã gửi mã OTP', 'success');
        var left = 60;
        var timer = setInterval(function () { left--; sendOtpBtn.textContent = left + 's'; if (left <= 0) { clearInterval(timer); sendOtpBtn.disabled = false; sendOtpBtn.textContent = 'Lấy mã'; } }, 1000);
      } else { toast(data.error || 'Không gửi được mã', 'error'); sendOtpBtn.disabled = false; sendOtpBtn.textContent = 'Lấy mã'; }
    } catch (e) { toast('Lỗi kết nối', 'error'); sendOtpBtn.disabled = false; sendOtpBtn.textContent = 'Lấy mã'; }
  });

  // Logout (delegated)
  document.addEventListener('click', async function (event) {
    var btn = event.target.closest('[data-logout]');
    if (!btn) return;
    btn.disabled = true;
    try {
      await api('/auth/logout', { method: 'POST' });
      try { sessionStorage.removeItem('ce_hide_balance'); } catch (e) {}
      toast('Đã đăng xuất', 'success', 800);
      setTimeout(function () { window.location.href = '/'; }, 350);
    } catch (e) { toast('Không thể đăng xuất', 'error'); btn.disabled = false; }
  });

  // Balance masking
  function maskBalance() {
    var hidden = true;
    try { hidden = sessionStorage.getItem('ce_hide_balance') !== '0'; } catch (e) {}
    $$('.mask-value').forEach(function (el) { el.textContent = hidden ? '********' : (el.dataset.real || '0đ'); });
    $$('[data-toggle-balance]').forEach(function (el) { el.textContent = hidden ? '🙈' : '👁'; el.setAttribute('aria-pressed', hidden ? 'true' : 'false'); });
  }
  document.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-toggle-balance]');
    if (!btn) return;
    event.stopPropagation();
    var hidden = false;
    try { hidden = sessionStorage.getItem('ce_hide_balance') !== '0'; } catch (e) {}
    try { sessionStorage.setItem('ce_hide_balance', hidden ? '0' : '1'); } catch (e) {}
    maskBalance();
  });
  maskBalance();

  // Phone form
  var phoneForm = $('#phoneForm');
  if (phoneForm) phoneForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    var phone = String(phoneForm.elements.phone.value || '').trim();
    if (phone.length < 9) { toast('Vui lòng nhập số điện thoại hợp lệ (tối thiểu 9 số)', 'error'); return; }
    var data = await api('/api/update-phone', { method: 'POST', body: { phone: phone } });
    if (data.success || data.status === 'ok') { toast('Cập nhật số điện thoại thành công', 'success'); } else toast(data.error || data.msg || 'Có lỗi xảy ra', 'error');
  });

  // Notifications page
  var notiList = $('#notiList');
  if (notiList) {
    notiList.addEventListener('click', async function (event) {
      var item = event.target.closest('.noti-item');
      if (!item) return;
      var id = Number(item.dataset.notiId);
      if (item.classList.contains('unread')) {
        await api('/api/notifications/read-one', { method: 'POST', body: { id: id } });
        item.classList.remove('unread');
        var dot = $('.unread-dot', item); if (dot) dot.remove();
        var remaining = $$('.noti-item.unread').length;
        var uc = $('#unreadCount'); if (uc) uc.textContent = remaining;
        if (!remaining) { var rb = $('[data-read-all]'); if (rb) rb.hidden = true; }
      }
      if (item.dataset.notiUrl) window.location.href = item.dataset.notiUrl;
    });
    var readAll = $('[data-read-all]');
    if (readAll) readAll.addEventListener('click', async function () {
      var data = await api('/api/notifications/read', { method: 'POST' });
      if (data.success) { $$('.noti-item').forEach(function (i) { i.classList.remove('unread'); var d = $('.unread-dot', i); if (d) d.remove(); }); $('#unreadCount').textContent = '0'; readAll.hidden = true; toast('Đã đọc tất cả thông báo', 'success'); }
    });
  }

  // Rewards
  $$('[data-reward]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      if (btn.disabled) return;
      var id = btn.dataset.reward;
      btn.disabled = true;
      var old = btn.textContent; btn.textContent = 'Đang xử lý…';
      var data = await api('/api/rewards/redeem', { method: 'POST', body: { reward_id: id } });
      if (data.success) { toast('Đổi quà thành công! Điểm đã được trừ.', 'success'); setTimeout(function () { location.reload(); }, 650); }
      else { toast(data.error || 'Không thể đổi quà', 'error'); btn.disabled = false; btn.textContent = old; }
    });
  });

  // Copy referral
  var copyRef = $('#copyRefBtn');
  if (copyRef) copyRef.addEventListener('click', async function () {
    var val = $('#refLink').value;
    var ok = await copy(val);
    if (ok) { copyRef.textContent = 'Đã chép ✓'; toast('Đã sao chép link giới thiệu!', 'success'); setTimeout(function () { copyRef.textContent = 'Sao chép'; }, 1800); }
    else toast('Không sao chép được', 'error');
  });

  // Delete account
  var deleteBtn = $('#deleteAccountBtn');
  if (deleteBtn) deleteBtn.addEventListener('click', async function () {
    if (!confirm('Bạn có chắc muốn xoá vĩnh viễn tài khoản và toàn bộ điểm tích lũy? Hành động này không thể hoàn tác!')) return;
    deleteBtn.disabled = true; deleteBtn.textContent = 'Đang xoá…';
    var data = await api('/auth/delete-account', { method: 'POST' });
    if (data.success) { toast('Tài khoản đã được xoá', 'success'); setTimeout(function () { location.href = '/'; }, 700); }
    else { toast(data.error || 'Có lỗi xảy ra', 'error'); deleteBtn.disabled = false; deleteBtn.textContent = 'Xoá tài khoản của tôi'; }
  });

  // Voucher hub filters + refresh
  var hubFilters = $('#hubFilters');
  if (hubFilters) {
    hubFilters.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-filter]'); if (!btn) return;
      var filter = btn.dataset.filter;
      $$('[data-filter]', hubFilters).forEach(function (b) { b.classList.toggle('active', b === btn); });
      $$('#voucherList .ticket-card').forEach(function (card) { card.hidden = !(filter === 'all' || card.dataset.category === filter || card.dataset.theme === filter); });
    });
    async function refreshHub() {
      try {
        var data = await api('/ma-giam-gia/api/vouchers');
        if (!data.success || !Array.isArray(data.vouchers)) return;
        var list = $('#voucherList'); if (!list) return;
        var sig = JSON.stringify(data.vouchers); if (sig === refreshHub.sig) return; refreshHub.sig = sig;
        list.innerHTML = data.vouchers.map(function (v, idx) {
          return '<a href="' + escapeHtml(v.href) + '" class="ticket-card theme-' + escapeHtml(v.theme) + '" data-category="' + escapeHtml(v.category) + '" data-theme="' + escapeHtml(v.theme) + '" style="--delay:' + (idx * 40) + 'ms"><div class="ticket-stub"><small>' + escapeHtml(v.stub_top) + '</small><strong>' + escapeHtml(v.stub_num) + '</strong><span>' + escapeHtml(v.stub_unit) + '</span><em>' + escapeHtml(v.stub_tag) + '</em></div><div class="ticket-info"><h3>' + escapeHtml(v.title) + '</h3><p>' + escapeHtml(v.subtitle) + '</p>' + (v.note ? '<small>' + escapeHtml(v.note) + '</small>' : '') + '<span class="ticket-cta">Lấy mã →</span></div></a>';
        }).join('');
      } catch (e) {}
    }
    refreshHub.sig = JSON.stringify(__PAGE__ && __PAGE__.hubVouchers ? __PAGE__.hubVouchers : []);
    setInterval(refreshHub, 30000);
  }

  function escapeHtml(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // Leaderboard countdown
  if (window.__PAGE__ && __PAGE__.leaderboard) {
    var target = new Date(__PAGE__.leaderboard.countdown).getTime();
    var cd = $('#lbCountdown');
    function tickLb() {
      if (!cd) return;
      var diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
      var d = Math.floor(diff / 86400), h = Math.floor(diff % 86400 / 3600), m = Math.floor(diff % 3600 / 60), s = diff % 60;
      cd.textContent = (d > 0 ? d + ' ngày ' : '') + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }
    tickLb(); setInterval(tickLb, 1000);
  }

  window.gm = { $: $, $$: $$, api: api, toast: toast, copy: copy, openAuth: openAuth, closeAuth: closeAuth, escapeHtml: escapeHtml };
})();
