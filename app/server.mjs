#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  DATA_DIR, APP_DIR, STORE_FILE, loadStore, saveStore, createSeed, hashPassword, verifyPassword,
  sessionSecret, tierFor, publicUser, randomToken, randomDigits, randomSlug, normalizeText,
  formatVnd, escapeHtml, TIERS, REWARDS, crypto as _crypto,
} from './lib/store.mjs';
import {
  homePage, voucherHubPage, pointsPage, pricePage, clockPage, landingPage, dealsPage, leaderboardPage,
  profilePage, referralPage, rankPage, notificationsPage, rewardsPage, statsPage, privacyPage, tipsPage,
  deleteAccountPage, taiAppPage, adminLoginPage, adminDashboardPage, notFoundPage,
} from './lib/pages.mjs';
import {
  fetchPriceHistory, extractShopeeUrl, resolveShopeeUrl, PriceHistoryError,
} from './lib/price-history.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
if (process.env.RESET_STORE === '1' && fs.existsSync(STORE_FILE)) fs.unlinkSync(STORE_FILE);
let store = loadStore();
if (!store.links) store.links = {};
if (!store.sessionsRevokedBefore) store.sessionsRevokedBefore = {};
const secret = sessionSecret();
const otpStore = new Map();
const jobs = new Map();
const COOKIE_SESSION = 'gm_session';
const COOKIE_GUEST = 'gm_gid';

// ---------- Low-level helpers ----------
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    let v = part.slice(idx + 1).trim();
    try { v = decodeURIComponent(v); } catch (e) {}
    out[k] = v;
  }
  return out;
}
function addCookie(res, name, value, attrs = 'Path=/; HttpOnly; SameSite=Lax') {
  if (!res._cookies) res._cookies = [];
  res._cookies.push(`${name}=${encodeURIComponent(value)}; ${attrs}`);
  res.setHeader('Set-Cookie', res._cookies);
}
function clearCookie(res, name) { addCookie(res, name, '', 'Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); }
function baseHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Robots-Tag', 'noindex, noarchive, nosnippet');
}
function sendJson(res, status, data, headers = {}) {
  baseHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}
function sendHtml(res, status, html, headers = {}) {
  baseHeaders(res);
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(html);
}
function sendText(res, status, text, contentType = 'text/plain; charset=utf-8') {
  baseHeaders(res);
  res.writeHead(status, { 'Content-Type': contentType });
  res.end(text);
}
function redirect(res, location, status = 302) {
  baseHeaders(res);
  res.writeHead(status, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}
async function readBody(req, limit = 4 * 1024 * 1024) {
  const chunks = []; let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limit) throw new Error('Body quá lớn');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function readJson(req) {
  const raw = await readBody(req);
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch (e) { return {}; }
}
async function readForm(req) {
  const raw = await readBody(req);
  return Object.fromEntries(new URLSearchParams(raw));
}
function originOf(req) { return process.env.PUBLIC_ORIGIN || `http://${req.headers.host || `${HOST}:${PORT}`}`; }
function absolute(req, p) { return originOf(req).replace(/\/$/, '') + p; }

// ---------- Session ----------
function signSession(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function readSession(req) {
  const token = parseCookies(req)[COOKIE_SESSION];
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.uid || !payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch (e) { return null; }
}
function currentUser(req) {
  const session = readSession(req);
  if (!session) return null;
  const user = store.users.find(u => u.id === session.uid);
  return user || null;
}
function startSession(res, user) {
  const token = signSession({ uid: user.id, exp: Date.now() + 14 * 24 * 3600 * 1000 });
  addCookie(res, COOKIE_SESSION, token, 'Path=/; HttpOnly; SameSite=Lax; Max-Age=1209600');
}
function guestId(req, res) {
  const cookies = parseCookies(req);
  if (cookies[COOKIE_GUEST]) return cookies[COOKIE_GUEST];
  const gid = 'g_' + randomToken(9);
  addCookie(res, COOKIE_GUEST, gid, 'Path=/; SameSite=Lax; Max-Age=31536000');
  return gid;
}
function actorFor(req, res, user) { return user ? 'u' + user.id : guestId(req, res); }
function requireUser(req, res) {
  const user = currentUser(req);
  if (!user) { sendJson(res, 401, { success: false, ok: false, error: 'Vui lòng đăng nhập để tiếp tục.' }); return null; }
  return user;
}
function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '')); }
function passwordPolicyError(password) {
  if (String(password || '').length < 6) return 'Mật khẩu tối thiểu 6 ký tự';
  if (!/^(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{6,}$/.test(String(password))) return 'Mật khẩu phải chứa ít nhất 1 chữ hoa, 1 số và 1 ký tự đặc biệt';
  return '';
}
function checkSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch (e) { return false; }
}
function originRejected(req, res) {
  if (checkSameOrigin(req)) return false;
  sendJson(res, 403, { success: false, error: 'Yêu cầu xác thực không hợp lệ. Vui lòng tải lại trang và thử lại.' });
  return true;
}

// ---------- Domain helpers ----------
const VOUCHER_ALIAS = { 'thoi-trang': 'fashion', 'ma-25': 'ma25', 'ma-30': 'ma30' };
function voucherKey(prefix) { return VOUCHER_ALIAS[prefix] || prefix; }
function voucherFeed(prefix, query = {}) {
  const key = voucherKey(prefix);
  const base = store.vouchers[key] || { vouchers: [], hours: '', disabled: true };
  let vouchers = base.vouchers.map(v => ({ ...v, updated_at: new Date().toISOString() }));
  if (prefix === 'yt' && query.get('cap')) {
    const cap = String(query.get('cap')).toLowerCase();
    vouchers = vouchers.filter(v => String(v.title).toLowerCase().includes(cap === '3tr' ? '3tr' : cap));
  }
  return { ...base, vouchers };
}
function addNotification(userId, title, message, type = 'info', url = '/thong-bao') {
  if (!store.notifications[userId]) store.notifications[userId] = [];
  const id = store.nextNotificationId++;
  store.notifications[userId].unshift({ id, type, title, message, url, is_read: 0, created_at: new Date().toISOString() });
}
function productForUrl(url, prefix = '') {
  const u = String(url || '').toLowerCase();
  let name = 'Sản phẩm Shopee chính hãng — ưu đãi giới hạn';
  let emoji = '🛍️';
  if (u.includes('42072771309') || u.includes('amer')) { name = 'Nồi Chống Dính Vân Đá Đáy Từ AMERCOOK LUNA SOL Công Nghệ Mỹ Cho Mọi Loại Bếp Size 20, 24cm'; emoji = '🍳'; }
  else if (u.includes('fashion') || prefix.includes('fashion') || prefix.includes('thoi-trang')) { name = 'Áo khoác gió chống nước 2 lớp form unisex'; emoji = '🧥'; }
  else if (u.includes('facebook') || prefix === 'fb') { name = 'Set quần áo thể thao năng động cho nam nữ'; emoji = '👕'; }
  else if (u.includes('zalo') || u.includes('ma25') || prefix.includes('zalo')) { name = 'Tai nghe Bluetooth chống ồn, pin 40 giờ'; emoji = '🎧'; }
  else if (u.includes('lazada') || prefix === 'yt_lz') { name = 'Bình giữ nhiệt inox 500ml giữ nóng 12 giờ'; emoji = '🧴'; }
  const seed = parseInt(crypto.createHash('sha1').update(String(url) + prefix).digest('hex').slice(0, 8), 16);
  const price = 149000 + (seed % 280) * 1000;
  const itemId = Number(String(seed).padStart(11, '0').slice(0, 11));
  return { product_name: name, product_image: absolute({ headers: { host: `${HOST}:${PORT}` } }, `/api/placeholder/product.svg?emoji=${encodeURIComponent(emoji)}`), product_price: price, points_estimated: Math.round(price * 0.068), item_id: itemId };
}
function targetForUrl(url) {
  try { const u = new URL(url); if (/shopee|lazada|tiktok/i.test(u.hostname)) return u.href; } catch (e) {}
  return 'https://shopee.vn/';
}
function makeShortLink(req, sourceUrl, extra = {}) {
  const slug = randomSlug(10);
  store.links[slug] = { url: sourceUrl || '', target: targetForUrl(sourceUrl), created_at: new Date().toISOString(), ...extra };
  saveStore(store);
  return `${originOf(req)}/deal/${slug}`;
}
function productSvg(emoji = '🛍️') {
  const safeEmoji = escapeHtml(emoji || '🛍️');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 560"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe6d6"/><stop offset=".55" stop-color="#fff5ea"/><stop offset="1" stop-color="#ffd9c6"/></linearGradient><radialGradient id="r" cx=".25" cy=".2" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="900" height="560" fill="url(#g)"/><circle cx="190" cy="90" r="260" fill="url(#r)"/><circle cx="760" cy="490" r="210" fill="#ffd0b5" opacity=".45"/><rect x="150" y="70" width="600" height="420" rx="46" fill="#fff" opacity=".68"/><text x="450" y="325" text-anchor="middle" font-size="190">${safeEmoji}</text><text x="450" y="420" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="#9a4f37">COST-EFFECTIVE · ƯU ĐÃI HOT</text><text x="450" y="460" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" fill="#b4826e">costeffective.cv</text></svg>`;
}
function dealSvg(deal) {
  const map = {
    voucher: ['🎟️', '#ff8c4a', '#e42c2c', 'SĂN VOUCHER'],
    'tap-hoa': ['🛒', '#5dd3a8', '#178f6d', 'DEAL TẠP HOÁ'],
    'cong-nghe': ['🎧', '#70a8ff', '#2f57cf', 'DEAL CÔNG NGHỆ'],
  };
  const [emoji, c1, c2, label] = map[deal.target_group] || map['tap-hoa'];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 560"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><radialGradient id="b" cx=".7" cy=".2" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="900" height="560" fill="url(#a)"/><circle cx="700" cy="90" r="310" fill="url(#b)"/><circle cx="90" cy="510" r="190" fill="#fff" opacity=".1"/><g opacity=".14" fill="#fff">${Array.from({ length: 16 }, (_, i) => `<circle cx="${(i * 97 + deal.id * 13) % 880}" cy="${(i * 61 + deal.id * 7) % 540}" r="${4 + i % 5}"/>`).join('')}</g><rect x="260" y="86" width="380" height="325" rx="56" fill="#fff" opacity=".93"/><text x="450" y="290" text-anchor="middle" font-size="175">${emoji}</text><text x="450" y="490" text-anchor="middle" font-family="Arial, sans-serif" font-size="35" font-weight="800" letter-spacing="2" fill="#fff">${label}</text><text x="450" y="532" text-anchor="middle" font-family="Arial, sans-serif" font-size="21" fill="#fff" opacity=".8">costeffective.cv · DEAL #{deal.id}</text></svg>`;
}
function productsForDealImage(deal) { return dealSvg(deal); }

const LEADERBOARD_ENTRIES = [
  [1, 'Ngọc Mai', 408070, 76, 500000, 3, 'Cao thủ'],
  [2, 'Quốc Bảo 96', 354820, 54, 300000, 3, 'Cao thủ'],
  [3, 'Vũ Bảo Châu', 303310, 53, 200000, 3, 'Cao thủ'],
  [4, 'Hoàng Nam', 267500, 38, 100000, 3, 'Cao thủ'],
  [5, 'Mai Thanh Vinh', 206289, 55, 100000, 3, 'Cao thủ'],
  [6, 'Tuan Le', 181020, 36, 50000, 2, 'Thợ săn'],
  [7, 'Anh Kim', 47999, 7, 50000, 1, 'Tân binh'],
  [8, 'bong meng', 30664, 2, 50000, 2, 'Thợ săn'],
  [9, 'Tân Lê', 28002, 5, 50000, 1, 'Tân binh'],
  [10, 'Khánh Duy Nguyễn', 27660, 4, 50000, 1, 'Tân binh'],
].map(([rank, name, total_points, order_count, prize_points, tier, tierName]) => ({
  rank, name, avatar_url: '', total_points, order_count, prize_points, status: 'provisional', paid_at: '', is_me: false, member_rank: { tier, name: tierName },
}));
const PRIZES = [500000, 300000, 200000, 100000, 100000, 50000, 50000, 50000, 50000, 50000];
function leaderboard(user) {
  const now = new Date();
  const hu = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const date = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  const mk = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const ml = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  const lb = {
    success: true, logged_in: !!user,
    months: [{ month_key: mk, month_label: ml, status: 'open', phase: 'racing', phase_label: 'Đang diễn ra', is_current: true, is_upcoming: false }],
    month: { month_key: mk, month_label: ml, status: 'open', phase: 'racing', phase_label: 'Đang diễn ra', race_start_date: `01/${ml}`, race_end_date: `31/${ml}`, publish_date: `25/01/${now.getFullYear() + 1}`, payout_date: `28/01/${now.getFullYear() + 1}`, countdown_target: `${mk}-31T23:59:59+07:00`, countdown_label: `Kết thúc đua tháng ${ml} sau` },
    prizes: PRIZES, total_prize_pool: 1450000, is_final: false, finalized_at: '', paid_at: '',
    last_updated_at: `${hu} ${date}`, entries: LEADERBOARD_ENTRIES, my_standing: null,
  };
  if (user) {
    const pts = Number(user.monthly_points || 0);
    if (pts > 0) {
      const all = LEADERBOARD_ENTRIES.map(e => e.total_points).concat([pts]).sort((a, b) => b - a);
      const rank = all.indexOf(pts) + 1;
      const above = rank > 1 ? all[rank - 2] : pts;
      const tenth = all[9] !== undefined ? all[9] : LEADERBOARD_ENTRIES[9].total_points;
      lb.my_standing = { disqualified: false, ranked: true, rank, total_points: pts, order_count: Math.max(1, Math.round(pts / 28000)), gap_to_next: rank > 1 ? Math.max(0, above - pts + 1) : 0, gap_to_top10: rank > 10 ? Math.max(0, tenth - pts + 1) : 0, prize_points: rank <= 10 ? PRIZES[rank - 1] : 0 };
    } else {
      lb.my_standing = { disqualified: false, ranked: false, rank: 0, total_points: 0, order_count: 0, gap_to_next: 0, gap_to_top10: LEADERBOARD_ENTRIES[9].total_points + 1, prize_points: 0 };
    }
  }
  return lb;
}

// ---------- API: auth & account ----------
async function handleAuth(req, res, url) {
  const p = url.pathname;
  if (p === '/auth/send-otp' && req.method === 'POST') {
    if (originRejected(req, res)) return;
    const body = await readJson(req);
    const email = String(body.email || '').trim().toLowerCase();
    const type = body.type || 'reg';
    if (!isValidEmail(email)) return sendJson(res, 200, { success: false, error: 'Email không hợp lệ' });
    if (!['reg', 'forgot'].includes(type)) return sendJson(res, 200, { success: false, error: 'Mục đích OTP không hợp lệ' });
    if (type === 'reg' && store.users.some(u => u.email.toLowerCase() === email)) return sendJson(res, 200, { success: false, error: 'Email đã được đăng ký' });
    if (type === 'forgot' && !store.users.some(u => u.email.toLowerCase() === email)) return sendJson(res, 200, { success: false, error: 'Email chưa được đăng ký' });
    const code = randomDigits(6);
    otpStore.set(type + ':' + email, { code, exp: Date.now() + 10 * 60 * 1000 });
    return sendJson(res, 200, { success: true, message: 'Đã gửi mã OTP đến email của bạn.', dev_otp: code });
  }
  if (p === '/auth/register' && req.method === 'POST') {
    if (originRejected(req, res)) return;
    const body = await readJson(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const otp = String(body.otp || '').trim();
    if (!isValidEmail(email)) return sendJson(res, 200, { success: false, error: 'Email không hợp lệ' });
    const pe = passwordPolicyError(password); if (pe) return sendJson(res, 200, { success: false, error: pe });
    if (store.users.some(u => u.email.toLowerCase() === email)) return sendJson(res, 200, { success: false, error: 'Email đã được đăng ký' });
    const rec = otpStore.get('reg:' + email);
    if (!rec || rec.exp < Date.now() || rec.code !== otp) return sendJson(res, 200, { success: false, error: 'Mã OTP không hợp lệ, đã hết hạn hoặc không thể sử dụng.' });
    const id = store.nextUserId++;
    const cookies = parseCookies(req);
    const refCode = cookies.gm_ref || '';
    const referrer = store.users.find(u => u.referral_code === refCode);
    const user = {
      id, email, password_hash: hashPassword(password), name: email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      phone_number: '', avatar_url: '', points: 0, points_pending: 0, monthly_points: 0, role: 'user', locked: false,
      referral_code: 'GM' + id + randomSlug(4).toUpperCase(), referred_by_id: referrer && referrer.id !== id ? referrer.id : null, created_at: new Date().toISOString(),
    };
    store.users.push(user);
    addNotification(id, 'Chào mừng bạn đến costeffective.cv!', 'Tài khoản đã được tạo thành công. Bắt đầu mua sắm tích điểm ngay hôm nay nhé.', 'reward', '/tich-diem');
    otpStore.delete('reg:' + email); saveStore(store); startSession(res, user);
    return sendJson(res, 200, { success: true, message: 'Đăng ký thành công' });
  }
  if (p === '/auth/login' && req.method === 'POST') {
    if (originRejected(req, res)) return;
    const body = await readJson(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) return sendJson(res, 422, { detail: [{ type: 'missing', loc: ['body', 'email'], msg: 'Field required' }] });
    const user = store.users.find(u => u.email.toLowerCase() === email);
    if (!user) return sendJson(res, 200, { success: false, error: 'Email chưa được đăng ký hoặc tài khoản dùng đăng nhập Google' });
    if (user.locked) return sendJson(res, 200, { success: false, error: 'Tài khoản của bạn đã bị khoá. Vui lòng liên hệ hỗ trợ.' });
    if (!verifyPassword(password, user.password_hash)) return sendJson(res, 200, { success: false, error: 'Mật khẩu không đúng' });
    startSession(res, user);
    return sendJson(res, 200, { success: true, message: 'Đăng nhập thành công' });
  }
  if (p === '/auth/reset-password' && req.method === 'POST') {
    if (originRejected(req, res)) return;
    const body = await readJson(req);
    const email = String(body.email || '').trim().toLowerCase();
    const user = store.users.find(u => u.email.toLowerCase() === email);
    const pe = passwordPolicyError(body.new_password); if (pe) return sendJson(res, 200, { success: false, error: pe });
    const rec = otpStore.get('forgot:' + email);
    if (!user || !rec || rec.exp < Date.now() || rec.code !== String(body.otp || '')) return sendJson(res, 200, { success: false, error: 'Mã OTP không hợp lệ, đã hết hạn hoặc không thể sử dụng.' });
    user.password_hash = hashPassword(body.new_password); otpStore.delete('forgot:' + email); saveStore(store);
    return sendJson(res, 200, { success: true, message: 'Đặt lại mật khẩu thành công' });
  }
  if (p === '/auth/logout' && req.method === 'POST') {
    clearCookie(res, COOKIE_SESSION);
    return sendJson(res, 200, { success: true });
  }
  if (p === '/auth/delete-account' && req.method === 'POST') {
    if (originRejected(req, res)) return;
    const user = requireUser(req, res); if (!user) return;
    store.users = store.users.filter(u => u.id !== user.id);
    delete store.notifications[user.id];
    saveStore(store); clearCookie(res, COOKIE_SESSION);
    return sendJson(res, 200, { success: true });
  }
  if (p === '/auth/login/google' || p === '/auth/login/apple') {
    return redirect(res, '/?login=1');
  }
  return false;
}

async function handleApi(req, res, url) {
  const p = url.pathname;
  const user = currentUser(req);
  const method = req.method;

  if (p === '/api/me' && method === 'GET') return sendJson(res, 200, user ? { logged_in: true, user: publicUser(user) } : { logged_in: false });
  if (p === '/api/time' && method === 'GET') { const ms = Date.now(); return sendJson(res, 200, { server_time: ms / 1000, server_time_ms: ms, timezone: 'Asia/Ho_Chi_Minh' }); }
  if (p === '/api/update-phone' && method === 'POST') {
    const body = await readJson(req); const phone = String(body.phone || '').trim();
    if (phone.length < 9) return sendJson(res, 200, { success: false, status: 'error', error: 'Vui lòng nhập số điện thoại hợp lệ (tối thiểu 9 số)', msg: 'Vui lòng nhập số điện thoại hợp lệ (tối thiểu 9 số)' });
    if (!user) return sendJson(res, 200, { success: false, status: 'error', error: 'Chưa đăng nhập', msg: 'Chưa đăng nhập' });
    user.phone_number = phone; saveStore(store);
    return sendJson(res, 200, { success: true, status: 'ok', phone });
  }
  if (p === '/api/claim-app-reward' && method === 'POST') return sendJson(res, 200, { success: false, awarded: false, reason: 'program_ended', message: 'Chương trình tặng thưởng cho 30 tester cài đặt App đã kết thúc.' });

  // Notifications
  if (p === '/api/notifications' && method === 'GET') {
    if (!user) return sendJson(res, 200, { logged_in: false, notifications: [], unread: 0 });
    const list = (store.notifications[user.id] || []).slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return sendJson(res, 200, { logged_in: true, notifications: list, unread: list.filter(n => !n.is_read).length });
  }
  if (p === '/api/notifications/read' && method === 'POST') {
    if (!user) return sendJson(res, 200, { success: false });
    (store.notifications[user.id] || []).forEach(n => { n.is_read = 1; }); saveStore(store); return sendJson(res, 200, { success: true });
  }
  if (p === '/api/notifications/read-one' && method === 'POST') {
    if (!user) return sendJson(res, 200, { success: false });
    const body = await readJson(req); const n = (store.notifications[user.id] || []).find(x => x.id === Number(body.id));
    if (!n) return sendJson(res, 200, { success: false });
    n.is_read = 1; saveStore(store); return sendJson(res, 200, { success: true });
  }
  if (p === '/api/notifications/register-device' && method === 'POST') {
    if (!user) return sendJson(res, 200, { success: false, error: 'unauthorized' });
    return sendJson(res, 200, { success: true });
  }
  if (p === '/api/notifications/voucher-preference') {
    if (method === 'GET') { if (!user) return sendJson(res, 401, { success: false, error: 'Vui lòng đăng nhập để nhận thông báo.' }); return sendJson(res, 200, { enabled: true }); }
    if (method === 'POST') { if (!user) return sendJson(res, 401, { success: false, error: 'Vui lòng đăng nhập để nhận thông báo.' }); const body = await readJson(req); return sendJson(res, 200, { success: true, enabled: !!body.enabled }); }
  }

  // Rewards
  if (p === '/api/rewards/redeem' && method === 'POST') {
    if (!user) return sendJson(res, 401, { success: false, error: 'Vui lòng đăng nhập để đổi quà.' });
    const body = await readJson(req); const reward = REWARDS.find(r => r.id === body.reward_id);
    if (!reward) return sendJson(res, 400, { success: false, error: 'Phần quà không tồn tại.' });
    if (user.points < reward.cost) return sendJson(res, 400, { success: false, error: 'Bạn không đủ điểm để đổi phần quà này.' });
    user.points -= reward.cost;
    const redemption = { id: 'RD' + Date.now().toString(36), reward_id: reward.id, title: reward.title, cost: reward.cost, created_at: new Date().toISOString(), status: 'processing' };
    store.redemptions.push({ ...redemption, user_id: user.id });
    addNotification(user.id, 'Đổi quà thành công', `Bạn đã đổi “${reward.title}” với ${formatVnd(reward.cost)}. Hệ thống đang xử lý yêu cầu.`, 'reward', '/doi-qua');
    saveStore(store);
    return sendJson(res, 200, { success: true, points: user.points, redemption });
  }

  // Voucher feeds
  const vm = p.match(/^\/(yt|yt_lz|zalo|ma25|ma-25|fashion|thoi-trang|fb|ig|ma30|ma-30)\/vouchers$/);
  if (vm && method === 'GET') return sendJson(res, 200, voucherFeed(vm[1], url.searchParams));
  if (p === '/ma-giam-gia/api/vouchers' && method === 'GET') return sendJson(res, 200, { success: true, vouchers: store.hubVouchers });

  // Maintenance
  const mm = p.match(/^\/(yt|yt_lz|zalo|ma25|ma-25)\/maintenance-status$/);
  if (mm && method === 'GET') {
    const z = ['zalo', 'ma25', 'ma-25'].includes(mm[1]);
    return sendJson(res, 200, z ? { is_maintenance: false, engine: 'universal_ig', link_profile: '5416a25ce4a452411d8fcc83' } : { is_maintenance: false });
  }

  // Affiliate link generation
  if (p === '/api/generate-affiliate-link' && method === 'POST') {
    const body = await readJson(req);
    if (!body.url || !body.platform) return sendJson(res, 422, { detail: [{ type: 'missing', loc: ['body', !body.url ? 'url' : 'platform'], msg: 'Field required', input: body }] });
    const allowed = ['shopee', 'shopeefood', 'tiktok', 'lazada'];
    if (!allowed.includes(body.platform)) return sendJson(res, 200, { error: 'Sàn thương mại chưa được hỗ trợ.' });
    const url = String(body.url);
    const info = productForUrl(url, body.platform);
    if (body.platform === 'shopeefood') { info.product_name = 'Tạo link tích điểm thành công'; info.product_price = 0; }
    const slug = randomSlug(10); store.links[slug] = { url, target: targetForUrl(url), user_id: user ? user.id : null, platform: body.platform, created_at: new Date().toISOString() }; saveStore(store);
    return sendJson(res, 200, { affiliate_url: `${originOf(req)}/deal/${slug}`, platform: body.platform, tracking_user_id: user ? user.id : null, ...info });
  }

  // Price history
  if (p === '/api/price-history' && method === 'GET') {
    const raw = url.searchParams.get('url') || '';
    const days = url.searchParams.get('days') || '90';
    try {
      const data = await fetchPriceHistory(raw, days, originOf(req));
      return sendJson(res, 200, data);
    } catch (err) {
      if (err instanceof PriceHistoryError) return sendJson(res, err.status, { detail: err.detail });
      return sendJson(res, 502, { detail: 'Chưa tải được lịch sử giá. Vui lòng thử lại.' });
    }
  }
  if (p === '/api/price-history/convert' && method === 'POST') {
    const body = await readJson(req);
    if (!body.url) return sendJson(res, 422, { detail: [{ type: 'missing', loc: ['body', 'url'], msg: 'Field required', input: body }] });
    const cleaned = extractShopeeUrl(String(body.url)) || String(body.url).trim();
    const resolved = await resolveShopeeUrl(cleaned);
    return sendJson(res, 200, { success: true, link: makeShortLink(req, resolved, { module: 'price-history', user_id: user ? user.id : null }) });
  }

  // Async conversion
  const jm = p.match(/^\/(yt|yt_lz|zalo|ma25|ma-25)\/(request-conversion|check-status)$/);
  if (jm) {
    const prefix = jm[1], action = jm[2];
    if (action === 'request-conversion' && method === 'POST') {
      const body = await readJson(req); const raw = String(body.url || '').trim();
      if (!raw) return sendJson(res, 422, { detail: [{ type: 'missing', loc: ['body', 'url'], msg: 'Field required', input: body }] });
      const lower = raw.toLowerCase();
      if (lower.includes('smtt=0')) return sendJson(res, 200, { job_id: null, status: 'error', error: 'Đây là link video. Vui lòng nhập đúng link sản phẩm.' });
      if (prefix !== 'yt_lz' && /^https?:\/\/(www\.)?shopee\.vn\b/.test(lower)) return sendJson(res, 200, { job_id: null, status: 'error', error: '❌ Vui lòng sử dụng link sản phẩm từ ứng dụng Shopee.' });
      const id = crypto.randomUUID();
      jobs.set(id, { id, prefix, url: raw, source: body.source || '', start: Date.now(), user_id: user ? user.id : null });
      return sendJson(res, 200, { job_id: id, status: 'pending' });
    }
    if (action === 'check-status' && method === 'GET') {
      const id = url.searchParams.get('job_id');
      if (!id) return sendJson(res, 422, { detail: [{ type: 'missing', loc: ['query', 'job_id'], msg: 'Field required', input: null }] });
      const job = jobs.get(id); if (!job) return sendJson(res, 404, { detail: 'Job not found' });
      const elapsed = Date.now() - job.start; const info = productForUrl(job.url, job.prefix);
      const z = ['zalo', 'ma25', 'ma-25'].includes(job.prefix);
      if (elapsed < 300) return sendJson(res, 200, { job_id: id, status: 'pending', queue_position: 0 });
      if (elapsed < 1300) return sendJson(res, 200, { status: 'processing', queue_position: 0, youtube_link: null, cashback_link: null, output_mode: job.prefix === 'yt' ? 'live_link' : undefined, voucher_unsupported: false, is_logged_in: !!user, error: null, shopee_url: job.url, product_info: info, suggested_shop: false });
      const common = { status: 'complete', youtube_link: job.prefix === 'yt_lz' ? 'https://www.youtube.com/watch?v=Bj4ga9cc8M4' : 'https://www.youtube.com/live/lNvXwWKMmC4', cashback_link: null, voucher_unsupported: false, is_logged_in: !!user, error: null, shopee_url: job.url, queue_position: 0, product_info: info, suggested_shop: false };
      if (job.prefix === 'yt') return sendJson(res, 200, { ...common, output_mode: 'live_link' });
      if (z) return sendJson(res, 200, { ...common, engine: 'universal_ig', link_profile: '5416a25ce4a452411d8fcc83' });
      return sendJson(res, 200, common);
    }
  }

  // Sync convert
  const cm = p.match(/^\/(fashion|thoi-trang|fb|ig)\/convert$/);
  if (cm && method === 'POST') {
    const body = await readJson(req); if (!body.url) return sendJson(res, 422, { detail: [{ type: 'missing', loc: ['body', 'url'], msg: 'Field required', input: body }] });
    const prefix = cm[1]; const url = String(body.url);
    return sendJson(res, 200, { success: true, results: [{ success: true, link: makeShortLink(req, url, { module: prefix, user_id: user ? user.id : null }) }], product_info: productForUrl(url, prefix) });
  }

  // Claim link
  const km = p.match(/^\/(ma30|ma-30)\/api\/get-link$/);
  if (km && method === 'POST') {
    const slug = 'demo30'; if (!store.links[slug]) store.links[slug] = { url: 'https://shopee.vn/', target: 'https://shopee.vn/', created_at: new Date().toISOString() };
    return sendJson(res, 200, { success: true, link: absolute(req, `/deal/${slug}`), engine: 'ig_reel' });
  }

  // Deals
  if (p === '/api/deals' && method === 'GET') {
    const actor = actorFor(req, res, user);
    const limitRaw = Number(url.searchParams.get('limit') || 0);
    const limit = Math.min(50, Math.max(1, limitRaw > 0 ? limitRaw : 30));
    const category = url.searchParams.get('category') || 'all';
    const q = normalizeText(url.searchParams.get('q') || '');
    const before = Number(url.searchParams.get('before_id') || 0);
    let posts = store.deals.slice();
    if (['tap-hoa', 'voucher', 'cong-nghe'].includes(category)) posts = posts.filter(d => d.target_group === category);
    if (q) posts = posts.filter(d => normalizeText(d.caption).includes(q));
    if (before > 0) posts = posts.filter(d => d.id < before);
    posts.sort((a, b) => (Number(!!b.is_pinned) - Number(!!a.is_pinned)) || (b.created_at - a.created_at) || (b.id - a.id));
    posts = posts.slice(0, limit);
    const likesMap = {}, commentsMap = {};
    store.likes.forEach(l => { likesMap[l.deal_id] = (likesMap[l.deal_id] || 0) + 1; });
    store.comments.forEach(c => { commentsMap[c.deal_id] = (commentsMap[c.deal_id] || 0) + 1; });
    const liked = store.likes.filter(l => l.actor === actor).map(l => l.deal_id);
    const bookmarked = store.bookmarks.filter(b => b.actor === actor).map(b => b.deal_id);
    return sendJson(res, 200, { ok: true, count: posts.length, posts, likes_map: likesMap, comments_map: commentsMap, liked_ids: liked, bookmarked_ids: bookmarked });
  }
  if (p === '/api/deals/check-new' && method === 'GET') {
    const cat = url.searchParams.get('category') || 'all'; const after = Number(url.searchParams.get('after_id') || 0);
    const count = store.deals.filter(d => (cat === 'all' || d.target_group === cat) && d.id > after).length;
    return sendJson(res, 200, { ok: true, count });
  }
  if (p === '/api/deals/bookmarks' && method === 'GET') {
    const actor = actorFor(req, res, user);
    const bks = store.bookmarks.filter(b => b.actor === actor);
    const posts = bks.map(b => { const d = store.deals.find(x => x.id === b.deal_id); return d ? { ...d } : { id: b.deal_id, caption: b.caption || '', image: b.image || `/api/deals/${b.deal_id}/image`, target_group: 'tap-hoa', created_at: Math.floor(Date.now() / 1000), is_pinned: false, is_manual: false }; });
    return sendJson(res, 200, { ok: true, count: posts.length, posts });
  }
  if (p === '/api/deals/like' && method === 'POST') {
    const actor = actorFor(req, res, user); const body = await readJson(req); const id = Number(body.deal_id);
    if (!id) return sendJson(res, 400, { ok: false, error: 'Thiếu deal_id' });
    if (!store.deals.some(d => d.id === id)) return sendJson(res, 404, { ok: false, error: 'Bài viết không tồn tại' });
    const idx = store.likes.findIndex(l => l.deal_id === id && l.actor === actor); let liked;
    if (idx >= 0) { store.likes.splice(idx, 1); liked = false; } else { store.likes.push({ deal_id: id, actor }); liked = true; }
    saveStore(store); return sendJson(res, 200, { ok: true, liked, likes_count: store.likes.filter(l => l.deal_id === id).length });
  }
  if (p === '/api/deals/bookmark' && method === 'POST') {
    const actor = actorFor(req, res, user); const body = await readJson(req); const id = Number(body.deal_id);
    if (!id) return sendJson(res, 400, { ok: false, error: 'Thiếu deal_id' });
    const deal = store.deals.find(d => d.id === id); if (!deal) return sendJson(res, 404, { ok: false, error: 'Bài viết không tồn tại' });
    const idx = store.bookmarks.findIndex(b => b.deal_id === id && b.actor === actor); let bookmarked;
    if (idx >= 0) { store.bookmarks.splice(idx, 1); bookmarked = false; } else { store.bookmarks.push({ deal_id: id, actor, caption: body.caption || deal.caption, image: body.image || deal.image, created_at: new Date().toISOString() }); bookmarked = true; }
    saveStore(store); return sendJson(res, 200, { ok: true, bookmarked, saved_count: store.bookmarks.filter(b => b.actor === actor).length });
  }
  if (p === '/api/deals/create' && method === 'POST') {
    if (!user) return sendJson(res, 403, { ok: false, error: 'Bạn không có quyền đăng bài Săn Deal.' });
    const body = await readJson(req); const caption = String(body.caption || '').trim();
    if (!caption) return sendJson(res, 400, { ok: false, error: 'Vui lòng nhập nội dung bài deal!' });
    const target = ['tap-hoa', 'voucher', 'cong-nghe'].includes(body.target_group) ? body.target_group : 'tap-hoa';
    const id = store.nextDealId++; const links = (caption.match(/https?:\/\/[^\s]+/g) || []);
    let converted = 0; const newCaption = caption.replace(/https?:\/\/[^\s]+/g, m => { try { const u = new URL(m); if (/costeffective\.cv\/deal\//.test(u.href)) return m; if (/shopee|lazada|tiktok/i.test(u.hostname)) { converted++; return makeShortLink(req, u.href, { module: 'deal-manual', user_id: user.id }); } } catch (e) {} return m; });
    const deal = { id, message_id: 'manual-' + id, caption: newCaption, image: (String(body.image_data || '').startsWith('data:image/') ? body.image_data : `/api/deals/${id}/image`), image_width: 900, image_height: 560, post_type: 'TEXT_SINGLE_IMAGE', source_group: user.name || user.email, source_type: 'manual', target_group: target, created_at: Math.floor(Date.now() / 1000), is_manual: true, is_pinned: !!(body.is_pinned && user.role === 'admin'), pinned_at: 0, author_user_id: user.id, author_name: user.name, author_email: user.email, created_by: user.id };
    store.deals.unshift(deal); saveStore(store);
    return sendJson(res, 200, { ok: true, converted_links: converted, id });
  }
  const dm = p.match(/^\/api\/deals\/(\d+)(?:\/(edit|delete|pin|comments|image))?$/);
  if (dm) {
    const id = Number(dm[1]), action = dm[2] || ''; const deal = store.deals.find(d => d.id === id);
    if (!deal) return sendJson(res, 404, { ok: false, error: 'Bài viết không tồn tại', detail: 'Not Found' });
    if (!action && method === 'GET') return sendJson(res, 404, { detail: 'Not Found' });
    if (action === 'image' && method === 'GET') {
      const svg = productsForDealImage(deal);
      baseHeaders(res); res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=2592000, immutable', ETag: `"${id}"` }); return res.end(svg);
    }
    if (action === 'comments') {
      if (method === 'GET') {
        const comments = store.comments.filter(c => c.deal_id === id).sort((a, b) => a.created_at - b.created_at).map(c => {
          const u = store.users.find(x => x.id === c.user_id); const tier = tierFor(u ? u.points : 0);
          return { created_at: c.created_at, user_name: c.user_name || (u && u.name) || 'Người dùng', user_avatar: c.user_avatar || (u && u.avatar_url) || '', content: c.content, member_rank: { tier: tier.tier, name: tier.name }, is_admin: u ? u.role === 'admin' : false };
        });
        return sendJson(res, 200, { ok: true, comments });
      }
      if (method === 'POST') {
        if (!user) return sendJson(res, 200, { ok: false, error: 'Vui lòng đăng nhập để bình luận' });
        const body = await readJson(req); const content = String(body.content || '').trim();
        if (!content) return sendJson(res, 400, { ok: false, error: 'Bình luận không được để trống' });
        if (content.length > 500) return sendJson(res, 400, { ok: false, error: 'Bình luận tối đa 500 ký tự' });
        store.comments.push({ id: store.nextCommentId++, deal_id: id, user_id: user.id, user_name: user.name, user_avatar: user.avatar_url || '', content, created_at: Math.floor(Date.now() / 1000) }); saveStore(store);
        return sendJson(res, 200, { ok: true });
      }
    }
    if (action === 'edit' && method === 'POST') {
      if (!user) return sendJson(res, 403, { ok: false, error: 'Bạn không có quyền chỉnh sửa bài viết.' });
      if (user.role !== 'admin' && deal.created_by !== user.id) return sendJson(res, 403, { ok: false, error: 'Bạn không có quyền chỉnh sửa bài viết.' });
      const body = await readJson(req); const caption = String(body.caption || '').trim(); if (!caption) return sendJson(res, 400, { ok: false, error: 'Vui lòng nhập nội dung bài deal!' });
      deal.caption = caption; deal.target_group = ['tap-hoa', 'voucher', 'cong-nghe'].includes(body.target_group) ? body.target_group : deal.target_group;
      if (String(body.image_data || '').startsWith('data:image/')) deal.image = body.image_data;
      saveStore(store); return sendJson(res, 200, { ok: true, converted_links: 0 });
    }
    if (action === 'delete' && method === 'POST') {
      if (!user) return sendJson(res, 403, { ok: false, error: 'Bạn không có quyền xoá bài viết.' });
      if (user.role !== 'admin' && deal.created_by !== user.id) return sendJson(res, 403, { ok: false, error: 'Bạn không có quyền xoá bài viết.' });
      store.deals = store.deals.filter(d => d.id !== id); store.comments = store.comments.filter(c => c.deal_id !== id); store.likes = store.likes.filter(l => l.deal_id !== id); store.bookmarks = store.bookmarks.filter(b => b.deal_id !== id); saveStore(store);
      return sendJson(res, 200, { ok: true, message: 'Đã xoá bài viết!' });
    }
    if (action === 'pin' && method === 'POST') {
      if (!user) return sendJson(res, 403, { ok: false, error: 'Chỉ Chủ hệ thống mới có quyền ghim bài.' });
      deal.is_pinned = !deal.is_pinned; deal.pinned_at = deal.is_pinned ? Math.floor(Date.now() / 1000) : 0; saveStore(store); return sendJson(res, 200, { ok: true, is_pinned: deal.is_pinned });
    }
  }

  // Leaderboard
  if (p === '/dua-top/api/data' && method === 'GET') return sendJson(res, 200, leaderboard(user));

  // Placeholder images
  if (p === '/api/placeholder/product.svg' && method === 'GET') {
    baseHeaders(res); res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' }); return res.end(productSvg(url.searchParams.get('emoji') || '🛍️'));
  }

  // Admin JSON (also accepts form)
  if (p === '/admin/api/login' && method === 'POST') {
    const ct = String(req.headers['content-type'] || '');
    const body = ct.includes('application/json') ? await readJson(req) : await readForm(req);
    if (!body.username || !body.password) return sendJson(res, 422, { detail: [{ type: 'missing', loc: ['body', 'username'], msg: 'Field required', input: body }] });
    const admin = store.users.find(u => u.role === 'admin' && (u.email.toLowerCase() === String(body.username).toLowerCase() || String(body.username) === 'admin'));
    if (!admin || !verifyPassword(String(body.password), admin.password_hash)) {
      if (ct.includes('application/json')) return sendJson(res, 401, { success: false, error: 'Sai tài khoản hoặc mật khẩu!' });
      return redirect(res, '/admin/login?error=1');
    }
    startSession(res, admin);
    if (ct.includes('application/json')) return sendJson(res, 200, { success: true, otp_required: false, redirect: '/admin' });
    return redirect(res, '/admin');
  }
  if (p === '/admin/logout' && method === 'POST') { clearCookie(res, COOKIE_SESSION); return redirect(res, '/admin/login'); }
  return false;
}

// ---------- Static files ----------
const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8' };
function serveStatic(req, res, pathname) {
  let rel = pathname;
  if (rel === '/favicon.ico') rel = '/public/logo.jpg';
  if (!rel.startsWith('/public/')) return false;
  const file = path.normalize(path.join(PUBLIC_DIR, rel.slice('/public/'.length)));
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
  baseHeaders(res);
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'public, max-age=3600' });
  fs.createReadStream(file).pipe(res);
  return true;
}

// ---------- Page routes ----------
async function handlePage(req, res, url) {
  const p = url.pathname;
  const userRaw = currentUser(req);
  const user = userRaw ? publicUser(userRaw) : null;
  const origin = originOf(req);
  if (p === '/' && req.method === 'GET') {
    const ref = url.searchParams.get('ref');
    if (ref) addCookie(res, 'gm_ref', ref, 'Path=/; Max-Age=86400; SameSite=Lax');
    return sendHtml(res, 200, homePage({ user, origin }));
  }
  if (p === '/ma-giam-gia') return sendHtml(res, 200, voucherHubPage({ user, items: store.hubVouchers }));
  if (p === '/tich-diem') return sendHtml(res, 200, pointsPage({ user }));
  if (p === '/lich-su-gia') return sendHtml(res, 200, pricePage({ user }));
  if (p === '/dong-ho') return sendHtml(res, 200, clockPage({ user }));
  if (p === '/san-deal') return sendHtml(res, 200, dealsPage({ user }));
  if (p === '/dua-top') return sendHtml(res, 200, leaderboardPage({ user, lb: leaderboard(userRaw) }));
  if (p === '/ca-nhan' || p === '/tai-khoan') return sendHtml(res, 200, profilePage({ user }));
  if (p === '/gioi-thieu') {
    const invited = userRaw ? store.users.filter(u => u.referred_by_id === userRaw.id).length : 0;
    return sendHtml(res, 200, referralPage({ user, origin, stats: { invited, income: 0 } }));
  }
  if (p === '/hang-thanh-vien') return sendHtml(res, 200, rankPage({ user }));
  if (p === '/thong-bao') return sendHtml(res, 200, notificationsPage({ user, notifications: userRaw ? (store.notifications[userRaw.id] || []).slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)) : [] }));
  if (p === '/doi-qua') return sendHtml(res, 200, rewardsPage({ user, redemptions: userRaw ? store.redemptions.filter(r => r.user_id === userRaw.id) : [] }));
  if (p === '/thong-ke') {
    if (!userRaw) return redirect(res, '/?login=1&next=/thong-ke');
    return sendHtml(res, 200, statsPage({ user, orders: store.orders }));
  }
  if (p === '/chinh-sach-bao-mat') return sendHtml(res, 200, privacyPage({ user }));
  if (p === '/meo') return sendHtml(res, 200, tipsPage({ user }));
  if (p === '/xoa-tai-khoan') return sendHtml(res, 200, deleteAccountPage({ user }));
  if (p === '/tai-app') return sendHtml(res, 200, taiAppPage({ user }));
  if (p === '/tham-gia-zalo') return redirect(res, 'https://zalo.me/g/o6gewnph1u4ixrserjcm');
  const lm = p.match(/^\/(yt|yt_lz|zalo|ma25|ma-25|fashion|thoi-trang|fb|ig|ma30|ma-30)$/);
  if (lm) {
    const prefix = lm[1];
    const vq = prefix === 'yt' && (url.searchParams.get('pick') || url.searchParams.get('cap')) ? ('?' + new URLSearchParams({ pick: url.searchParams.get('pick') || '', cap: url.searchParams.get('cap') || '' }).toString()) : '';
    return sendHtml(res, 200, landingPage({ prefix, user, voucherQuery: vq }));
  }
  if (p === '/admin/login') return sendHtml(res, 200, adminLoginPage({ error: url.searchParams.get('error') ? 'Sai tài khoản hoặc mật khẩu!' : '' }));
  if (p === '/admin') {
    if (!userRaw || userRaw.role !== 'admin') return redirect(res, '/admin/login');
    return sendHtml(res, 200, adminDashboardPage({ user, store }));
  }
  const dsm = p.match(/^\/deal\/([A-Za-z0-9]{4,32})$/);
  if (dsm) {
    const link = store.links[dsm[1]];
    return redirect(res, (link && link.target) || 'https://shopee.vn/');
  }
  return false;
}

// ---------- HTTP server ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, originOf(req));
    const p = decodeURIComponent(url.pathname);
    if (p === '/manifest.json') {
      return sendJson(res, 200, { name: 'costeffective.cv - Gắn Mã & Tích Điểm', short_name: 'costeffective.cv', start_url: '/', display: 'standalone', background_color: '#F5F7FA', theme_color: '#B91C1C', icons: [{ src: '/public/logo.jpg', sizes: '1024x1024', type: 'image/jpeg' }] }, { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' });
    }
    if (req.method === 'GET' && serveStatic(req, res, p)) return;
    await handleApi(req, res, url); if (res.writableEnded) return;
    if (p.startsWith('/auth/')) { await handleAuth(req, res, url); if (res.writableEnded) return; }
    if (p.startsWith('/api/')) return sendJson(res, 404, { detail: 'Not Found' });
    if (req.method === 'GET') { await handlePage(req, res, url); if (res.writableEnded) return; }
    const user = currentUser(req) ? publicUser(currentUser(req)) : null;
    sendHtml(res, 404, notFoundPage({ user, path: p }));
  } catch (error) {
    console.error('[server error]', error);
    if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'Internal Server Error' });
    else try { res.end(); } catch (e) {}
  }
});

server.listen(PORT, HOST, () => {
  console.log(`costeffective.cv đang chạy tại http://${HOST}:${PORT}`);
  console.log(`Demo: demo@costeffective.cv / Demo@123`);
});
