(function () {
  'use strict';
  var page = window.__PAGE__ && window.__PAGE__.landing;
  if (!page) return;
  var gm = window.gm;
  var $ = gm.$;
  var prefix = page.prefix;
  var area = $('#voucher-area');
  var list = $('#voucher-list');
  var maintenance = $('#maintenanceBanner');
  var isMaintenance = false;
  var hasAvailable = page.mode === 'claim' ? false : true;
  var hasLink = true;
  var loading = false;
  var pollTimer = null;
  var historyKey = 'ce_history_' + prefix;

  function esc(v) { return gm.escapeHtml(v); }

  function renderVoucher(v) {
    var left = Math.max(0, Math.min(100, Number(v.percent_left) || 0));
    var used = 100 - left;
    var soldOut = typeof v.sold_out === 'boolean' ? v.sold_out : left <= 0;
    var pct = (String(v.title || '').match(/(\d{1,3})\s*%/) || [])[1] || '•';
    return '<article class="voucher-card ' + (soldOut ? 'sold-out' : '') + '">' +
      '<div class="vc-stub"><span class="vc-giam">GIẢM</span><strong>' + esc(v.discount_pct || pct) + '</strong><span class="vc-unit">' + (String(v.title).includes('%') ? '%' : '') + '</span><small>' + esc(v.ticket_label || 'VOUCHER') + '</small></div>' +
      '<div class="vc-body"><div class="vc-top"><b>' + esc(v.title) + '</b><span class="status ' + (soldOut ? 'off' : 'on') + '">' + (soldOut ? 'Tạm hết' : 'Còn mã') + '</span></div><p>' + esc(v.subtitle || '') + '</p>' +
      (typeof v.percent_left === 'number' ? '<div class="progress"><i style="width:' + used + '%"></i></div><div class="vc-meta"><span>Đã dùng ' + used + '%</span><span>' + (soldOut && v.hours ? 'Thêm lượt theo khung giờ' : 'Còn ' + left + '%') + '</span></div>' : '') + '</div></article>';
  }

  function applyVoucherData(data) {
    if (!data || !Array.isArray(data.vouchers)) return;
    var vs = data.vouchers;
    isMaintenance = !!data.disabled;
    if (typeof data.has_link === 'boolean') hasLink = data.has_link;
    hasAvailable = vs.some(function (v) { return v.confirmed_available === true; });
    if (isMaintenance) { maintenance.hidden = false; maintenance.textContent = '⚠️ ' + page.title + ' đang tạm bảo trì. Bạn vẫn có thể xem ưu đãi bên dưới.'; }
    else maintenance.hidden = true;
    if (!vs.length) { area.hidden = true; } else { area.hidden = false; list.innerHTML = vs.map(renderVoucher).join(''); }
    updateClaimBtn();
  }

  async function loadVouchers() {
    try { var data = await gm.api(page.voucherEndpoint); applyVoucherData(data); } catch (e) {}
  }

  function updateClaimBtn() {
    var btn = $('#claimBtn'); if (!btn) return;
    if (loading) return;
    var disabled = isMaintenance || !hasAvailable || !hasLink;
    btn.disabled = disabled;
    btn.classList.toggle('is-disabled', disabled);
    if (isMaintenance) btn.textContent = '⏳ Tạm bảo trì';
    else if (!hasLink) btn.textContent = 'Đang cập nhật link lấy mã';
    else if (!hasAvailable) btn.textContent = 'Tạm hết mã';
    else btn.innerHTML = '🔗 Mở link lấy mã ngay';
  }

  function showError(message) {
    var el = $('#claimError') || $('#priceError');
    var box = el && el.id === 'claimError' ? el : null;
    if (box) { box.hidden = false; box.textContent = message; }
    var result = $('#result-area');
    if (result) { result.hidden = false; result.innerHTML = '<div class="notice error">' + esc(String(message || 'Có lỗi xảy ra, vui lòng thử lại.').replace(/^[⚠️❌❗\s]+/, '')) + '</div>'; }
  }

  function clearError() {
    var c = $('#claimError'); if (c) c.hidden = true;
    var r = $('#result-area'); if (r) r.innerHTML = '';
  }

  function setLoading(on, text) {
    loading = on;
    var btn = $('#convertBtn'); if (!btn) return;
    btn.disabled = on;
    btn.classList.toggle('is-loading', on);
    btn.innerHTML = on ? '<span class="btn-spinner">◌</span> ' + esc(text || 'Đang gắn mã…') : '⚡ ' + esc(page.cta);
  }

  function productHtml(info) {
    info = info || {};
    var name = info.product_name || 'Sản phẩm Shopee';
    var price = Number(info.product_price) > 0 ? Number(info.product_price).toLocaleString('vi-VN') + 'đ' : '';
    var points = Number(info.points_estimated) > 0 ? '~' + Number(info.points_estimated).toLocaleString('vi-VN') + ' điểm' : '';
    var thumb = info.product_image ? '<img src="' + esc(info.product_image) + '" alt="" onerror="this.style.display=\'none\'">' : '🍳';
    return '<div class="result-product"><div class="product-thumb">' + thumb + '</div><div class="grow"><h4>' + esc(name) + '</h4>' + (price ? '<div class="price">' + price + '</div>' : '') + (points ? '<div class="points">' + points + '</div>' : '') + '</div></div>';
  }

  function saveHistory(entry) {
    try {
      var rows = JSON.parse(localStorage.getItem(historyKey) || '[]');
      if (!Array.isArray(rows)) rows = [];
      rows.unshift(entry); rows = rows.slice(0, 5);
      localStorage.setItem(historyKey, JSON.stringify(rows));
      renderHistory();
    } catch (e) {}
  }

  function renderHistory() {
    var section = $('#history-section'); if (!section) return;
    var rows = [];
    try { rows = JSON.parse(localStorage.getItem(historyKey) || '[]'); } catch (e) {}
    if (!Array.isArray(rows) || !rows.length) { section.hidden = true; return; }
    section.hidden = false;
    section.innerHTML = '<div class="history-head"><h3>🕘 Gần đây</h3><button type="button" id="clearHistoryBtn">Xoá lịch sử</button></div>' + rows.map(function (r) {
      return '<div class="history-row"><span class="noti-icon reward">🔗</span><div class="grow"><b>' + esc(r.name || 'Kết quả gắn mã') + '</b><small>' + esc(r.date || '') + '</small></div>' + (r.link ? '<a class="btn btn-soft btn-sm" target="_blank" rel="noopener" href="' + esc(r.link) + '">Mở lại</a>' : '') + '</div>';
    }).join('');
    var clear = $('#clearHistoryBtn');
    if (clear) clear.onclick = function () { try { localStorage.removeItem(historyKey); } catch (e) {} renderHistory(); };
  }

  function resultLinksHtml(data) {
    var links = [];
    var mode = data.output_mode || 'product_link';
    if (data.youtube_link) links.push('<a class="btn btn-primary" target="_blank" rel="noopener" href="' + esc(data.youtube_link) + '">' + (mode === 'live_link' ? '▶ Lấy Mã (mở YouTube Live)' : '① Mở Link Lấy Mã') + '</a>');
    if (data.cashback_link && !(mode === 'live_link' && !data.voucher_unsupported)) links.push('<a class="btn btn-soft" target="_blank" rel="noopener" href="' + esc(data.cashback_link) + '">② Tích Điểm</a>');
    return links.length ? '<div class="result-links">' + links.join('') + '</div>' : '';
  }

  function renderAsyncComplete(data) {
    clearError();
    var areaEl = $('#result-area'); if (!areaEl) return;
    areaEl.hidden = false;
    var msg = data.voucher_unsupported ? 'Shop này chưa hỗ trợ mã, nhưng bạn vẫn được tích điểm.' : 'Gắn mã thành công! Bấm nút bên dưới để lấy mã hoặc tích điểm.';
    areaEl.innerHTML = '<div class="result-success"><div class="success-line"><span class="success-icon">✓</span>' + esc(msg) + '</div>' + productHtml(data.product_info) + resultLinksHtml(data) + '</div>';
    var urlInput = $('#shopee-url'); var originalUrl = urlInput ? urlInput.value.trim() : '';
    if (urlInput) urlInput.value = '';
    saveHistory({ name: (data.product_info && data.product_info.product_name) || page.title, link: data.youtube_link || data.cashback_link || '', url: originalUrl, date: new Date().toLocaleString('vi-VN') });
  }

  function renderSyncComplete(data) {
    clearError();
    var first = data.results && data.results[0];
    if (!first || !first.success || !first.link) { showError((first && first.error) || 'Không gắn được mã.'); return; }
    var areaEl = $('#result-area'); if (!areaEl) return;
    areaEl.hidden = false;
    areaEl.innerHTML = '<div class="result-success"><div class="success-line"><span class="success-icon">✓</span>Gắn mã thành công! Mở link để lấy mã nhé.</div>' + productHtml(data.product_info) + '<div class="result-links"><a class="btn btn-primary" target="_blank" rel="noopener" href="' + esc(first.link) + '">🔗 Mở Link Lấy Mã</a></div></div>';
    var urlInput = $('#shopee-url'); var originalUrl = urlInput ? urlInput.value.trim() : '';
    if (urlInput) urlInput.value = '';
    saveHistory({ name: (data.product_info && data.product_info.product_name) || page.title, link: first.link, url: originalUrl, date: new Date().toLocaleString('vi-VN') });
  }

  async function checkStatus(jobId) {
    try {
      var data = await gm.api('/' + prefix + '/check-status?job_id=' + encodeURIComponent(jobId));
      if (data.status === 'complete') {
        clearInterval(pollTimer); pollTimer = null; setLoading(false);
        renderAsyncComplete(data); return;
      }
      if (data.status === 'error') {
        clearInterval(pollTimer); pollTimer = null; setLoading(false);
        showError(data.error || 'Có lỗi xảy ra, vui lòng gắn lại mã.'); return;
      }
      if (data.queue_position > 0) setLoading(true, 'Hàng đợi #' + data.queue_position + '…');
    } catch (e) {}
  }

  function validUrl(raw) {
    var value = String(raw || '').trim();
    if (!value) return { error: 'Vui lòng nhập link sản phẩm!' };
    if (!/^https?:\/\//i.test(value)) value = 'https://' + value;
    var lower = value.toLowerCase();
    if (lower.includes('smtt=0')) return { error: 'Đây là link video. Vui lòng nhập đúng link sản phẩm.' };
    if (prefix !== 'yt_lz' && /^https?:\/\/(www\.)?shopee\.vn\b/.test(lower)) return { error: 'Vui lòng sử dụng link sản phẩm từ ứng dụng Shopee (vn.shp.ee hoặc s.shopee.vn).' };
    if (!/shopee|lazada|shp\.ee|lzd\.co/i.test(lower)) return { error: 'Link chưa đúng định dạng sản phẩm. Hãy dùng link mẫu để thử.' };
    return { value: value };
  }

  async function startConversion() {
    if (loading || isMaintenance) return;
    var input = $('#shopee-url'); if (!input) return;
    var check = validUrl(input.value);
    if (check.error) { showError(check.error); return; }
    input.value = check.value;
    clearError();
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    setLoading(true, 'Đang gắn mã…');
    var result = $('#result-area'); if (result) result.hidden = true;
    try {
      if (page.mode === 'async') {
        var data = await gm.api('/' + prefix + '/request-conversion', { method: 'POST', body: { url: check.value, source: page.source } });
        if (data.status === 'maintenance') { setLoading(false); isMaintenance = true; applyVoucherData({ vouchers: [], disabled: true }); showError(data.error || 'Hệ thống đang bảo trì.'); return; }
        if (data.status === 'complete') { setLoading(false); renderAsyncComplete(data); return; }
        if (!data.job_id) { setLoading(false); showError(data.error || 'Có lỗi xảy ra, vui lòng gắn lại mã.'); return; }
        setLoading(true, 'Đang xử lý đơn hàng…');
        pollTimer = setInterval(function () { checkStatus(data.job_id); }, 800);
        checkStatus(data.job_id);
      } else {
        var res = await gm.api('/' + prefix + '/convert', { method: 'POST', body: { url: check.value } });
        setLoading(false);
        if (!res.success) { showError(res.error || 'Có lỗi xảy ra, vui lòng thử lại.'); return; }
        renderSyncComplete(res);
      }
    } catch (e) { setLoading(false); showError('Lỗi kết nối máy chủ, vui lòng thử lại.'); }
  }

  var form = $('#convertForm');
  if (form) {
    form.addEventListener('submit', function (e) { e.preventDefault(); startConversion(); });
    var input = $('#shopee-url');
    var timer = null;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      if (!input.value.trim()) return;
      timer = setTimeout(function () { var check = validUrl(input.value); if (!check.error) startConversion(); }, 650);
    });
    var paste = $('#pasteBtn');
    paste.addEventListener('click', async function () {
      if (input.value) { input.value = ''; input.focus(); updateInputButton(); return; }
      try { var text = await navigator.clipboard.readText(); input.value = text.trim(); updateInputButton(); startConversion(); }
      catch (e) { gm.toast('Hãy dán link thủ công vào ô nhập', 'error'); input.focus(); }
    });
    var sample = $('#sampleUrlBtn');
    sample.addEventListener('click', function () { input.value = page.sample; startConversion(); });
  }

  function updateInputButton() {
    var input = $('#shopee-url'); var btn = $('#pasteBtn');
    if (!input || !btn) return;
    btn.textContent = input.value ? 'Xoá' : 'Dán';
  }

  var claimBtn = $('#claimBtn');
  if (claimBtn) claimBtn.addEventListener('click', async function () {
    if (loading || claimBtn.disabled) return;
    loading = true; claimBtn.disabled = true; claimBtn.textContent = 'Đang mở ưu đãi…';
    var err = $('#claimError'); if (err) err.hidden = true;
    try {
      var data = await gm.api('/' + prefix + '/api/get-link', { method: 'POST', body: {} });
      if (data.success && data.link) { gm.toast('Đang chuyển tới link lấy mã…', 'success', 1200); setTimeout(function () { window.location.href = data.link; }, 250); return; }
      loading = false; updateClaimBtn(); if (err) { err.hidden = false; err.textContent = data.error || 'Không mở được link lúc này, vui lòng thử lại.'; }
    } catch (e) { loading = false; updateClaimBtn(); if (err) { err.hidden = false; err.textContent = 'Kết nối không ổn định, vui lòng thử lại.'; } }
  });

  async function tickMaintenance() {
    if (!['yt', 'yt_lz', 'zalo', 'ma25', 'ma-25'].includes(prefix)) return;
    try {
      var data = await gm.api('/' + prefix + '/maintenance-status');
      if (typeof data.is_maintenance === 'boolean') {
        isMaintenance = data.is_maintenance;
        if (maintenance) { maintenance.hidden = !isMaintenance; maintenance.textContent = isMaintenance ? '⚠️ Hệ thống đang bảo trì. Vui lòng quay lại sau.' : ''; }
        updateClaimBtn();
      }
    } catch (e) {}
  }

  loadVouchers();
  renderHistory();
  updateInputButton();
  setInterval(loadVouchers, 30000);
  if (['yt', 'yt_lz', 'zalo', 'ma25', 'ma-25'].includes(prefix)) { tickMaintenance(); setInterval(tickMaintenance, 3000); }
})();
