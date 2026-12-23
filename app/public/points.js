(function () {
  'use strict';
  var gm = window.gm; if (!gm) return;
  var $ = gm.$, $$ = gm.$$;
  var page = window.__PAGE__ || {};
  var form = $('#pointsForm'); if (!form) return;
  var input = $('#pointsUrl');
  var submit = $('#pointsSubmit');
  var resultBox = $('#pointsResult');
  var errorBox = $('#pointsError');
  var currentPlatform = 'shopee';
  var currentData = null;
  var busy = false;
  var placeholders = {
    shopee: 'Dán link sản phẩm Shopee (vn.shp.ee hoặc s.shopee.vn)…',
    shopeefood: 'Dán link ShopeeFood (shopeefood.vn / spf.shopee.vn)…',
    tiktok: 'Dán link sản phẩm TikTok Shop…',
    lazada: 'Dán link sản phẩm Lazada…'
  };

  function detectPlatform(text) {
    var t = String(text || '').toLowerCase();
    if (/shopeefood\.vn|shopeefood\.shopee\.vn|spf\.shopee\.vn|now\.vn|now-food/.test(t)) return 'shopeefood';
    if (/tiktok\.com|onelink\.me/.test(t) || /^\d{18,20}$/.test(t.trim())) return 'tiktok';
    if (/lazada\.vn/.test(t)) return 'lazada';
    if (/shopee\.vn|shp\.ee|shope\.ee/.test(t)) return 'shopee';
    return null;
  }
  function switchPlatform(p) {
    currentPlatform = p;
    $$('.platform-tab').forEach(function (b) { b.classList.toggle('active', b.dataset.platform === p); });
    input.placeholder = placeholders[p] || placeholders.shopee;
  }
  $$('.platform-tab').forEach(function (b) { b.addEventListener('click', function () { switchPlatform(b.dataset.platform); }); });
  input.addEventListener('input', function () {
    var detected = detectPlatform(input.value);
    if (detected && detected !== currentPlatform) switchPlatform(detected);
  });
  $('#pointsPaste').addEventListener('click', async function () {
    if (input.value) { input.value = ''; input.focus(); return; }
    try { input.value = (await navigator.clipboard.readText()).trim(); input.dispatchEvent(new Event('input')); }
    catch (e) { gm.toast('Hãy dán link thủ công vào ô nhập', 'error'); input.focus(); }
  });

  function error(message) { errorBox.hidden = false; errorBox.textContent = message; }
  function clearError() { errorBox.hidden = true; }
  function setLoading(on) { busy = on; submit.disabled = on; submit.textContent = on ? 'Đang xử lý…' : 'Tạo link tích điểm'; }

  function render(data, originalUrl) {
    currentData = data;
    clearError();
    var ready = data.__ready !== false;
    var isGuest = data.tracking_user_id === null || data.tracking_user_id === undefined || !ready;
    var isFood = currentPlatform === 'shopeefood';
    var name = isFood ? 'Tạo link tích điểm thành công' : (data.product_name || 'Sản phẩm');
    var price = Number(data.product_price);
    var points = Number(data.points_estimated);
    var img = data.product_image;
    var imgHtml = img && /^https?:\/\//.test(img) ? '<img src="' + gm.escapeHtml(img) + '" alt="" onerror="this.parentNode.textContent=\'🛍️\'">' : ({ shopee: '🛍️', shopeefood: '🍜', tiktok: '🎵', lazada: '🟠' }[currentPlatform] || '🛍️');
    resultBox.hidden = false;
    resultBox.innerHTML = '<div class="result-product"><div class="product-thumb">' + imgHtml + '</div><div class="grow"><h4>' + gm.escapeHtml(name) + '</h4>' +
      (!isFood && Number.isFinite(price) && price > 0 ? '<div class="price">' + price.toLocaleString('vi-VN') + 'đ</div>' : '') +
      (Number.isFinite(points) && points > 0 ? '<div class="points">~' + points.toLocaleString('vi-VN') + ' điểm hoàn</div>' : '<div class="points">Nhận hoàn điểm sau khi hoàn thành đơn</div>') +
      '</div></div>' +
      (isGuest ? '<div class="notice amber">Đây là link xem trước. Đăng nhập để chốt link ghi nhận điểm cho tài khoản của bạn.</div>' : '<div class="notice green">Link đã sẵn sàng cho tài khoản #' + gm.escapeHtml(data.tracking_user_id) + '. Mở link để mua sắm và nhận hoàn điểm!</div>') +
      '<div class="result-actions"><button class="btn btn-soft" type="button" id="pointsCopy">' + (isGuest ? '🔐 Đăng nhập để sao chép' : '📋 Sao chép link') + '</button><a class="btn btn-primary" id="pointsBuy" target="_blank" rel="noopener" href="' + (isGuest ? '#' : gm.escapeHtml(data.affiliate_url)) + '">' + (isFood ? 'Đặt Món Ngay' : 'Tích Điểm Ngay') + '</a></div>';
    $('#pointsCopy').onclick = async function () {
      if (isGuest) { gm.toast('Lưu link và đăng nhập để tạo link chính thức', '', 2500); gm.openAuth(); return; }
      var ok = await gm.copy(data.affiliate_url); gm.toast(ok ? 'Đã sao chép link mua hàng!' : 'Không sao chép được', ok ? 'success' : 'error');
    };
    $('#pointsBuy').onclick = function (event) {
      if (isGuest) { event.preventDefault(); gm.toast('Vui lòng đăng nhập để mở link tích điểm', '', 2200); gm.openAuth(); }
    };
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (busy) return;
    var raw = input.value.trim();
    if (!raw) { error('Vui lòng dán link Shopee, ShopeeFood, TikTok hoặc Lazada!'); input.focus(); return; }
    var detected = detectPlatform(raw);
    if (!detected) { error('Link không hợp lệ! Vui lòng dán đúng link từ Shopee, ShopeeFood, TikTok Shop hoặc Lazada.'); return; }
    switchPlatform(detected);
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    setLoading(true); resultBox.hidden = true; clearError();
    try {
      var data = await gm.api('/api/generate-affiliate-link', { method: 'POST', body: { url: raw, platform: currentPlatform } });
      if (data.error) { error(data.error); return; }
      if (!data.affiliate_url) { error('Không tạo được link mua hàng. Vui lòng thử lại.'); return; }
      render(data, raw);
      input.value = '';
    } catch (e) { error('Có lỗi xảy ra, vui lòng thử lại.'); }
    finally { setLoading(false); }
  });
})();
