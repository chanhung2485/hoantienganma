(function () {
  'use strict';
  var gm = window.gm; if (!gm) return;
  var $ = gm.$, $$ = gm.$$;
  var page = window.__PAGE__ || {};
  var feed = $('#dealFeed'); if (!feed) return;
  var state = { category: 'all', q: '', savedView: false, posts: [], beforeId: null, hasMore: false, loading: false, highestId: 0, currentCommentId: null };
  var searchInput = $('#dealSearch'), tabs = $('#dealTabs'), loadMoreBtn = $('#loadMoreBtn'), newPill = $('#newPill'), savedBtn = $('#savedBtn');

  function esc(v) { return gm.escapeHtml(v); }
  function linkify(text) {
    return esc(text).replace(/(https?:\/\/[^\s<]+)/g, function (m) { return '<a href="' + m + '" target="_blank" rel="noopener">' + m + '</a>'; });
  }
  function timeAgo(unixSec) {
    var diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(unixSec || 0));
    if (diff < 60) return 'Vừa xong';
    if (diff < 3600) return Math.floor(diff / 60) + ' phút trước';
    if (diff < 86400) return Math.floor(diff / 3600) + ' giờ trước';
    var d = new Date(Number(unixSec) * 1000);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' · ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }
  var groupLabels = { 'tap-hoa': ['🛒', 'Deal Tạp Hoá'], 'voucher': ['🏷️', 'Săn Voucher'], 'cong-nghe': ['💻', 'Deal Công Nghệ'] };
  var groupClass = { 'tap-hoa': 'orange', 'voucher': 'red', 'cong-nghe': 'blue' };

  function cardHtml(p, likesMap, commentsMap, likedIds, bookmarkedIds) {
    var likeCount = Number(likesMap && likesMap[p.id] || 0);
    var commentCount = Number(commentsMap && commentsMap[p.id] || 0);
    var liked = (likedIds || []).map(Number).indexOf(Number(p.id)) !== -1;
    var bookmarked = (bookmarkedIds || []).map(Number).indexOf(Number(p.id)) !== -1;
    var gl = groupLabels[p.target_group] || groupLabels['tap-hoa'];
    var group = (p.target_group === 'voucher') ? 'voucher' : p.target_group === 'cong-nghe' ? 'cong-nghe' : 'tap-hoa';
    var manual = p.is_manual ? '<span class="deal-badge">Tác giả</span>' : '';
    return '<article class="deal-card" data-deal-id="' + p.id + '" data-caption="' + esc(p.caption) + '" data-image="' + esc(p.image || '') + '">' +
      '<div class="deal-image-wrap"><img class="deal-image" loading="lazy" src="' + esc(p.image || ('/api/deals/' + p.id + '/image')) + '" alt="Ảnh deal" data-action="image" data-id="' + p.id + '"><div class="deal-badges">' + (p.is_pinned ? '<span class="deal-badge pin">📌 Ghim</span>' : '') + manual + '<span class="deal-badge">' + gl[0] + ' ' + gl[1] + '</span></div></div>' +
      '<div class="deal-body"><div class="deal-caption">' + linkify(p.caption) + '</div><div class="deal-meta"><span>🕒 ' + timeAgo(p.created_at) + '</span><span>·</span><span>costeffective.cv Deal</span></div>' +
      '<div class="deal-actions">' +
      '<button type="button" class="deal-action ' + (liked ? 'liked' : '') + '" data-action="like" data-id="' + p.id + '">' + (liked ? '❤️' : '🤍') + ' Thích <span class="count">' + (likeCount ? likeCount : '') + '</span></button>' +
      '<button type="button" class="deal-action" data-action="comment" data-id="' + p.id + '">💬 Bình luận <span class="count">' + (commentCount ? commentCount : '') + '</span></button>' +
      '<button type="button" class="deal-action ' + (bookmarked ? 'bookmarked' : '') + '" data-action="bookmark" data-id="' + p.id + '">' + (bookmarked ? '🔖' : '🏷️') + ' Lưu</button>' +
      '</div></div></article>';
  }

  function renderPosts(posts, maps, append) {
    var html = posts.length ? posts.map(function (p) { return cardHtml(p, maps.likes_map, maps.comments_map, maps.liked_ids, maps.bookmarked_ids); }).join('') : '<div class="deal-empty"><div class="empty-icon">🔎</div><b>Không có deal phù hợp</b><br>Thử từ khoá khác hoặc quay lại sau nhé!</div>';
    if (append) feed.insertAdjacentHTML('beforeend', html); else feed.innerHTML = html;
  }

  async function loadFeed(reset) {
    if (state.loading) return;
    state.loading = true; loadMoreBtn.hidden = true;
    if (reset) { state.beforeId = null; feed.innerHTML = '<div class="skeleton-card"></div><div class="skeleton-card"></div>'; }
    try {
      var data;
      if (state.savedView) {
        data = await gm.api('/api/deals/bookmarks');
        if (data.ok && Array.isArray(data.posts)) {
          state.posts = data.posts; state.beforeId = null; state.hasMore = false; state.highestId = data.posts[0] ? data.posts[0].id : 0;
          renderPosts(data.posts, { likes_map: {}, comments_map: {}, liked_ids: [], bookmarked_ids: data.posts.map(function (p) { return p.id; }) }, false);
          $('#savedCount').textContent = String(data.count || data.posts.length || 0);
        } else { feed.innerHTML = '<div class="deal-empty">Không tải được danh sách đã lưu.</div>'; }
      } else {
        var limit = state.q ? 30 : 15;
        var url = '/api/deals?limit=' + limit + '&category=' + encodeURIComponent(state.category);
        if (state.q) url += '&q=' + encodeURIComponent(state.q);
        if (!reset && state.beforeId) url += '&before_id=' + state.beforeId;
        data = await gm.api(url);
        if (data.ok && Array.isArray(data.posts)) {
          state.posts = reset ? data.posts : state.posts.concat(data.posts);
          if (data.posts.length) state.beforeId = data.posts[data.posts.length - 1].id;
          if (reset && data.posts.length) state.highestId = data.posts[0].id;
          state.hasMore = data.posts.length === limit;
          renderPosts(data.posts, data, !reset);
          loadMoreBtn.hidden = !state.hasMore;
        } else { if (reset) feed.innerHTML = '<div class="deal-empty">Không tải được deal. Thử lại sau nhé!</div>'; }
      }
    } catch (e) {
      if (reset) feed.innerHTML = '<div class="deal-empty">Không tải được deal. Kiểm tra kết nối và thử lại.</div>';
    } finally {
      state.loading = false;
      if (state.hasMore && !state.savedView && state.q) { loadMoreBtn.hidden = false; loadMoreBtn.textContent = 'Xem thêm kết quả'; }
      else if (!state.savedView) loadMoreBtn.textContent = 'Xem thêm deal';
    }
  }

  tabs.addEventListener('click', function (event) {
    var b = event.target.closest('[data-cat]'); if (!b) return;
    state.category = b.dataset.cat; state.savedView = false; state.q = ''; searchInput.value = '';
    $$('.tab', tabs).forEach(function (x) { x.classList.toggle('active', x === b); });
    savedBtn.classList.remove('btn-primary'); newPill.hidden = true;
    loadFeed(true);
  });
  loadMoreBtn.addEventListener('click', function () { loadFeed(false); });
  newPill.addEventListener('click', function () { newPill.hidden = true; loadFeed(true); });

  var searchTimer = null;
  searchInput.addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { state.q = searchInput.value.trim(); state.savedView = false; $$('.tab', tabs).forEach(function (x) { x.classList.remove('active'); }); loadFeed(true); }, 320);
  });
  $('#clearSearch').addEventListener('click', function () { searchInput.value = ''; state.q = ''; state.category = 'all'; $$('.tab', tabs).forEach(function (x) { x.classList.toggle('active', x.dataset.cat === 'all'); }); loadFeed(true); });

  savedBtn.addEventListener('click', function () { state.savedView = !state.savedView; state.q = ''; searchInput.value = ''; $$('.tab', tabs).forEach(function (x) { x.classList.remove('active'); }); newPill.hidden = true; savedBtn.classList.toggle('btn-primary', state.savedView); loadFeed(true); });

  // Lightbox
  function ensureLightbox() {
    var lb = $('#dealLightbox');
    if (!lb) { lb = document.createElement('div'); lb.id = 'dealLightbox'; lb.className = 'lightbox'; lb.innerHTML = '<img alt="Ảnh deal">'; lb.addEventListener('click', function () { lb.classList.remove('open'); }); document.body.appendChild(lb); }
    return lb;
  }

  feed.addEventListener('click', async function (event) {
    var btn = event.target.closest('[data-action]'); if (!btn) return;
    var action = btn.dataset.action, id = Number(btn.dataset.id);
    if (action === 'image') { var lb = ensureLightbox(); $('img', lb).src = btn.src; lb.classList.add('open'); return; }
    if (action === 'like') {
      var data = await gm.api('/api/deals/like', { method: 'POST', body: { deal_id: id } });
      if (data.ok) $$('[data-action="like"][data-id="' + id + '"]').forEach(function (b) {
        b.classList.toggle('liked', !!data.liked); b.innerHTML = (data.liked ? '❤️' : '🤍') + ' Thích <span class="count">' + (data.likes_count > 0 ? data.likes_count : '') + '</span>';
      }); else gm.toast(data.error || 'Không thể thích bài', 'error');
      return;
    }
    if (action === 'bookmark') {
      var card = btn.closest('.deal-card');
      var isBook = btn.classList.contains('bookmarked');
      var dataB = await gm.api('/api/deals/bookmark', { method: 'POST', body: { deal_id: id, caption: card.dataset.caption || '', image: card.dataset.image || '' } });
      if (dataB.ok) {
        $$('[data-action="bookmark"][data-id="' + id + '"]').forEach(function (b) { b.classList.toggle('bookmarked', !!dataB.bookmarked); b.innerHTML = (dataB.bookmarked ? '🔖' : '🏷️') + ' Lưu'; });
        $('#savedCount').textContent = String(dataB.saved_count || 0); gm.toast(dataB.bookmarked ? 'Đã lưu bài viết' : 'Đã bỏ lưu bài viết', 'success', 1500);
        if (state.savedView && !dataB.bookmarked) loadFeed(true);
      } else gm.toast(dataB.error || 'Không thể lưu bài', 'error');
      return;
    }
    if (action === 'comment') openComments(id);
  });

  // Comments sheet
  var backdrop = $('#commentsBackdrop'), commentList = $('#commentList'), commentForm = $('#commentForm'), commentInput = $('#commentInput'), hint = $('#commentLoginHint');
  function closeComments() { backdrop.classList.remove('open'); backdrop.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; state.currentCommentId = null; }
  $('#closeComments').addEventListener('click', closeComments);
  backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeComments(); });
  async function loadComments(id) {
    commentList.innerHTML = '<div class="empty-state small">Đang tải bình luận…</div>';
    var data = await gm.api('/api/deals/' + id + '/comments?t=' + Date.now());
    if (!data.ok || !Array.isArray(data.comments)) { commentList.innerHTML = '<div class="empty-state small">Không tải được bình luận.</div>'; return; }
    if (!data.comments.length) { commentList.innerHTML = '<div class="empty-state small"><div class="empty-icon">💬</div>Chưa có bình luận nào. Hãy là người đầu tiên!</div>'; return; }
    commentList.innerHTML = data.comments.map(function (c) {
      return '<div class="comment-item"><div class="comment-avatar">' + esc(String(c.user_name || 'U').charAt(0).toUpperCase()) + '</div><div class="comment-bubble"><b>' + esc(c.user_name || 'Người dùng') + '</b><p>' + esc(c.content) + '</p><small>' + timeAgo(c.created_at) + '</small></div></div>';
    }).join('');
    commentList.scrollTop = commentList.scrollHeight;
  }
  function openComments(id) { state.currentCommentId = id; backdrop.classList.add('open'); backdrop.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; gateComment(); loadComments(id); setTimeout(function () { if (page.loggedIn) commentInput.focus(); }, 220); }
  function gateComment() { if (hint) hint.hidden = !!page.loggedIn; commentInput.disabled = !page.loggedIn; $('button[type=submit]', commentForm).disabled = !page.loggedIn; }
  commentForm.addEventListener('submit', async function (event) {
    event.preventDefault(); if (!state.currentCommentId) return;
    if (!page.loggedIn) { gm.openAuth(); return; }
    var content = commentInput.value.trim(); if (!content) { commentInput.focus(); return; }
    var btn = $('button[type=submit]', commentForm); btn.disabled = true;
    var data = await gm.api('/api/deals/' + state.currentCommentId + '/comments', { method: 'POST', body: { content: content } });
    btn.disabled = false;
    if (data.ok) { commentInput.value = ''; gm.toast('Đã gửi bình luận', 'success', 1400); loadComments(state.currentCommentId); loadFeed(true); }
    else gm.toast(data.error || 'Không gửi được bình luận', 'error');
  });

  // Composer
  var dealForm = $('#dealForm');
  if (dealForm) dealForm.addEventListener('submit', async function (event) {
    event.preventDefault(); var fd = new FormData(dealForm); var btn = $('button[type=submit]', dealForm);
    btn.disabled = true; btn.textContent = 'Đang đăng…';
    var data = await gm.api('/api/deals/create', { method: 'POST', body: { caption: String(fd.get('caption') || '').trim(), target_group: String(fd.get('target_group') || 'tap-hoa'), image_data: '', remove_image: false, is_pinned: false } });
    btn.disabled = false; btn.textContent = 'Đăng bài';
    if (data.ok) { gm.toast('Đã đăng bài thành công' + (data.converted_links ? ' · đã chuyển ' + data.converted_links + ' link' : ''), 'success'); dealForm.reset(); state.category = 'all'; $$('.tab', tabs).forEach(function (x) { x.classList.toggle('active', x.dataset.cat === 'all'); }); loadFeed(true); }
    else gm.toast(data.error || 'Không thể đăng bài', 'error');
  });

  async function loadSavedCount() {
    try { var d = await gm.api('/api/deals/bookmarks'); if (d.ok) $('#savedCount').textContent = String(d.count || 0); } catch (e) {}
  }
  async function checkNew() {
    if (state.savedView || state.q || document.hidden || !state.highestId) return;
    try {
      var d = await gm.api('/api/deals/check-new?category=' + encodeURIComponent(state.category) + '&after_id=' + state.highestId);
      if (d.ok && d.count > 0) { newPill.hidden = false; newPill.textContent = '⬆ Có ' + d.count + ' deal mới vừa đăng'; }
    } catch (e) {}
  }
  setInterval(checkNew, 15000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkNew(); });
  loadFeed(true); loadSavedCount();
})();
