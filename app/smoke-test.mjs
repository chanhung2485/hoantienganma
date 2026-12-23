import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787';
class Jar {
  constructor() { this.cookies = new Map(); }
  header() { return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; '); }
  store(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const raw of list) {
      const first = raw.split(';')[0]; const idx = first.indexOf('=');
      if (idx > 0) this.cookies.set(first.slice(0, idx), first.slice(idx + 1));
    }
  }
}
async function call(jar, route, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (jar && jar.cookies.size) headers.cookie = jar.header();
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(BASE + route, { method: options.method || 'GET', headers, body: options.body === undefined ? undefined : JSON.stringify(options.body), redirect: 'manual' });
  if (jar) jar.store(res);
  const text = await res.text(); let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}
let checks = 0;
function ok(cond, label) { assert.ok(cond, label); checks++; console.log('✓', label); }
function eq(a, b, label) { assert.equal(a, b, label); checks++; console.log('✓', label); }

// Pages and no obvious template errors
for (const route of ['/', '/ma-giam-gia', '/tich-diem', '/lich-su-gia', '/dong-ho', '/san-deal', '/dua-top', '/ca-nhan', '/gioi-thieu', '/hang-thanh-vien', '/thong-bao', '/doi-qua', '/yt', '/zalo', '/ma30', '/fashion', '/fb', '/ig', '/admin/login']) {
  const r = await call(null, route);
  eq(r.status, 200, `GET ${route}`);
  ok(!String(r.data).includes('undefined</') && !String(r.data).includes('[object Object]'), `HTML sạch ${route}`);
}

// Guest API
let guest = new Jar();
let r = await call(guest, '/api/me'); eq(r.data.logged_in, false, 'guest /api/me');
r = await call(guest, '/api/time'); ok(typeof r.data.server_time_ms === 'number' && r.data.timezone === 'Asia/Ho_Chi_Minh', 'server time');
r = await call(guest, '/yt/vouchers'); ok(r.data.vouchers.length === 2 && r.data.hours.includes('18H'), 'voucher feed yt');
r = await call(guest, '/yt/vouchers?pick=22&cap=100k'); ok(r.data.vouchers.length === 1 && /100K/i.test(r.data.vouchers[0].title), 'voucher pick/cap filter');
r = await call(guest, '/dua-top/api/data'); ok(r.data.success && r.data.entries.length === 10 && r.data.prizes[0] === 500000, 'leaderboard guest');

// Async job
r = await call(guest, '/yt/request-conversion', { method: 'POST', body: { url: 'https://s.shopee.vn/demo-test', source: 'YT' } });
ok(r.data.job_id && r.data.status === 'pending', 'create async job');
const jobId = r.data.job_id;
await new Promise(resolve => setTimeout(resolve, 1600));
r = await call(guest, '/yt/check-status?job_id=' + jobId);
eq(r.data.status, 'complete', 'job complete after poll');
ok(r.data.youtube_link && r.data.product_info.product_name && r.data.output_mode === 'live_link', 'job result schema');
r = await call(guest, '/yt/check-status?job_id=bad'); eq(r.status, 404, 'job not found');

// Sync conversion / claim / points / price
r = await call(guest, '/fashion/convert', { method: 'POST', body: { url: 'https://s.shopee.vn/demo-fashion' } });
ok(r.data.success && r.data.results[0].success && r.data.results[0].link.includes('/deal/'), 'sync convert');
r = await call(guest, '/ma30/api/get-link', { method: 'POST', body: {} });
ok(r.data.success && r.data.link.endsWith('/deal/demo30') && r.data.engine === 'ig_reel', 'ma30 claim link');
r = await call(guest, '/api/generate-affiliate-link', { method: 'POST', body: { url: 'https://s.shopee.vn/demo-link', platform: 'shopee' } });
ok(r.data.affiliate_url.endsWith(r.data.affiliate_url.split('/').pop()) && r.data.affiliate_url.includes('/deal/') && r.data.tracking_user_id === null, 'affiliate link guest');
const affGuest = r.data.affiliate_url;
r = await call(guest, '/api/price-history?url=' + encodeURIComponent('https://shopee.vn/product/1496883239/42072771309') + '&days=30');
ok(r.status === 200 && r.data.points.length === 4 && r.data.item_id === '42072771309', 'price history');
r = await call(guest, '/api/price-history?url=x&days=7'); eq(r.status, 400, 'price invalid days');
r = await call(guest, '/api/price-history/convert', { method: 'POST', body: { url: 'https://shopee.vn/product/1496883239/42072771309' } });
ok(r.data.success && r.data.link.includes('/deal/'), 'price convert link');
const priceLink = r.data.link.replace(BASE, '');
r = await call(guest, priceLink); ok([301, 302].includes(r.status) && r.headers.get('location'), 'short link redirects');

// Deals guest
r = await call(guest, '/api/deals?limit=3&category=all'); ok(r.data.ok && r.data.posts.length === 3 && r.data.count === 3, 'deals feed limit');
const firstDeal = r.data.posts[0].id;
r = await call(guest, '/api/deals/' + firstDeal + '/image'); eq(r.status, 200, 'deal image');
r = await call(guest, '/api/deals/like', { method: 'POST', body: { deal_id: firstDeal } }); ok(r.data.ok && typeof r.data.liked === 'boolean', 'deal like');
r = await call(guest, '/api/deals/bookmark', { method: 'POST', body: { deal_id: firstDeal, caption: 'x', image: '/x' } }); ok(r.data.ok && typeof r.data.saved_count === 'number', 'deal bookmark');
r = await call(guest, '/api/deals/bookmarks'); ok(r.data.ok && r.data.count >= 1, 'bookmarks list');
r = await call(guest, '/api/deals/' + firstDeal + '/comments'); ok(r.data.ok && Array.isArray(r.data.comments), 'comments get');
r = await call(guest, '/api/deals/like', { method: 'POST', body: { deal_id: firstDeal } }); ok(r.data.liked === false, 'deal unlike');

// Register new user
let userJar = new Jar();
const email = `smoke_${Date.now()}@example.com`;
r = await call(userJar, '/auth/send-otp', { method: 'POST', body: { email, type: 'reg' } });
ok(r.data.success && /^\d{6}$/.test(r.data.dev_otp), 'send OTP');
const otp = r.data.dev_otp;
r = await call(userJar, '/auth/register', { method: 'POST', body: { email, password: 'Smoke@123', otp } });
eq(r.data.success, true, 'register');
r = await call(userJar, '/api/me'); ok(r.data.logged_in && r.data.user.email === email && r.data.user.points === 0, 'registered user session');
r = await call(userJar, '/api/update-phone', { method: 'POST', body: { phone: '0987654321' } }); ok(r.data.success && r.data.status === 'ok', 'update phone');
r = await call(userJar, '/api/deals/' + firstDeal + '/comments', { method: 'POST', body: { content: 'Bình luận smoke test' } }); ok(r.data.ok, 'post comment as user');
r = await call(userJar, '/api/deals/' + firstDeal + '/comments'); ok(r.data.comments.some(c => c.content === 'Bình luận smoke test'), 'comment persisted');
r = await call(userJar, '/dua-top/api/data'); ok(r.data.logged_in && r.data.my_standing && r.data.my_standing.ranked === false, 'leaderboard logged unranked');
r = await call(userJar, '/api/rewards/redeem', { method: 'POST', body: { reward_id: 'card20' } }); ok(r.status === 400 && r.data.success === false, 'reward insufficient points');
r = await call(userJar, '/auth/delete-account', { method: 'POST' }); ok(r.data.success, 'delete account');
r = await call(userJar, '/api/me'); eq(r.data.logged_in, false, 'session cleared after delete');

// Demo user: login, notifications, rewards, create deal, leaderboard
let demo = new Jar();
r = await call(demo, '/auth/login', { method: 'POST', body: { email: 'demo@costeffective.cv', password: 'Demo@123' } }); eq(r.data.success, true, 'demo login');
r = await call(demo, '/api/me'); ok(r.data.logged_in && r.data.user.points >= 185000, 'demo /api/me');
r = await call(demo, '/api/notifications'); ok(r.data.logged_in && r.data.unread >= 1, 'notifications');
const notiId = r.data.notifications.find(n => !n.is_read).id;
r = await call(demo, '/api/notifications/read-one', { method: 'POST', body: { id: notiId } }); ok(r.data.success, 'read one notification');
r = await call(demo, '/api/notifications/read', { method: 'POST' }); ok(r.data.success, 'read all notifications');
r = await call(demo, '/api/rewards/redeem', { method: 'POST', body: { reward_id: 'card20' } }); ok(r.data.success && r.data.points >= 0, 'reward redeem');
r = await call(demo, '/dua-top/api/data'); ok(r.data.logged_in && r.data.my_standing && r.data.my_standing.rank === 7, 'leaderboard demo standing');
r = await call(demo, '/api/deals/create', { method: 'POST', body: { caption: 'Deal smoke test https://shopee.vn/product/1496883239/42072771309', target_group: 'tap-hoa', image_data: '', remove_image: false, is_pinned: false } });
ok(r.data.ok && r.data.id > 1008, 'create deal'); const createdId = r.data.id;
r = await call(demo, '/api/deals/' + createdId + '/edit', { method: 'POST', body: { caption: 'Deal smoke test đã sửa', target_group: 'voucher' } }); ok(r.data.ok, 'edit deal');
r = await call(demo, '/api/deals/' + createdId + '/pin', { method: 'POST' }); ok(r.data.ok && typeof r.data.is_pinned === 'boolean', 'pin deal');
r = await call(demo, '/api/deals/' + createdId + '/delete', { method: 'POST' }); ok(r.data.ok, 'delete deal');
r = await call(demo, '/api/generate-affiliate-link', { method: 'POST', body: { url: 'https://s.shopee.vn/demo-link', platform: 'shopee' } }); ok(r.data.tracking_user_id === 1, 'affiliate tracking user');
r = await call(demo, '/auth/logout', { method: 'POST' }); ok(r.data.success, 'logout');
r = await call(demo, '/api/me'); eq(r.data.logged_in, false, 'logged out session');

// Admin form login
let admin = new Jar();
const form = new URLSearchParams({ username: 'admin@costeffective.cv', password: 'Admin@123' });
let adminRes = await fetch(BASE + '/admin/api/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form, redirect: 'manual' });
admin.store(adminRes); eq(adminRes.status, 302, 'admin form login redirect');
adminRes = await fetch(BASE + '/admin', { headers: { cookie: admin.header() }, redirect: 'manual' });
eq(adminRes.status, 200, 'admin dashboard'); ok((await adminRes.text()).includes('Bảng điều khiển'), 'admin dashboard content');

console.log(`\nALL ${checks} CHECKS PASSED`);
