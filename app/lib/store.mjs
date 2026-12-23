import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const APP_DIR = path.resolve(HERE, '..');
export const DATA_DIR = path.join(APP_DIR, 'data');
export const STORE_FILE = path.join(DATA_DIR, 'store.json');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');

export const TIERS = [
  { tier: 1, slug: 'tan-binh', name: 'Tân binh', accent: '#64748B', min_points: 0, min_text: '0đ' },
  { tier: 2, slug: 'tho-san', name: 'Thợ săn', accent: '#10B981', min_points: 30000, min_text: '30.000đ' },
  { tier: 3, slug: 'cao-thu', name: 'Cao thủ', accent: '#2563EB', min_points: 150000, min_text: '150.000đ' },
  { tier: 4, slug: 'chien-than', name: 'Chiến thần', accent: '#9333EA', min_points: 500000, min_text: '500.000đ' },
  { tier: 5, slug: 'huyen-thoai', name: 'Huyền thoại', accent: '#D97706', min_points: 1500000, min_text: '1.500.000đ' },
];

export const REWARDS = [
  { id: 'card20', title: 'Thẻ cào điện thoại 20.000đ', cost: 20000, icon: '📱', note: 'Viettel / Mobifone / Vinaphone', kind: 'card' },
  { id: 'card50', title: 'Thẻ cào điện thoại 50.000đ', cost: 50000, icon: '🎁', note: 'Viettel / Mobifone / Vinaphone', kind: 'card' },
  { id: 'card100', title: 'Thẻ cào điện thoại 100.000đ', cost: 100000, icon: '💳', note: 'Viettel / Mobifone / Vinaphone', kind: 'card' },
  { id: 'cash50', title: 'Rút tiền về ngân hàng', cost: 50000, icon: '🏦', note: 'Tối thiểu 50.000đ · xử lý 1–3 ngày làm việc', kind: 'cash' },
];

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [salt, hash] = String(stored).split(':');
    const candidate = crypto.scryptSync(password, salt, 32);
    const expected = Buffer.from(hash, 'hex');
    return expected.length === candidate.length && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function sessionSecret() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(SECRET_FILE)) return fs.readFileSync(SECRET_FILE, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 });
  return secret;
}

function voucher(platform, title, subtitle, percentLeft, brand = 'SHOPEE', extra = {}) {
  return {
    platform, title, subtitle, label: '', brand, logo: '', percent_left: percentLeft, expiry: '',
    removed: false, updated_at: new Date().toISOString(), sold_out: percentLeft <= 0,
    confirmed_available: percentLeft > 0, ...extra,
  };
}

export function createSeed(nowMs = Date.now()) {
  const nowSec = Math.floor(nowMs / 1000);
  const nowIso = new Date(nowMs).toISOString();
  const deal = (id, caption, target, sourceType, sourceGroup, minutesAgo, pinned = false, manual = false) => ({
    id, message_id: String(8624000000000 + id), caption,
    image: `/api/deals/${id}/image`, image_width: 900, image_height: 560,
    post_type: 'TEXT_SINGLE_IMAGE', source_group: sourceGroup, source_type: sourceType,
    target_group: target, created_at: nowSec - minutesAgo * 60, is_manual: manual,
    is_pinned: pinned, pinned_at: pinned ? nowSec - 300 : 0,
  });
  return {
    meta: { version: 1, createdAt: nowIso, clone: true },
    nextUserId: 3,
    nextDealId: 1009,
    nextCommentId: 3,
    users: [
      {
        id: 1, email: 'demo@costeffective.cv', password_hash: hashPassword('Demo@123'),
        name: 'Nguyễn Văn Demo', phone_number: '0912345678', avatar_url: '', points: 185000,
        points_pending: 42000, monthly_points: 126500, role: 'user', locked: false,
        referral_code: 'DEMO2026', referred_by_id: null, created_at: nowIso,
      },
      {
        id: 2, email: 'admin@costeffective.cv', password_hash: hashPassword('Admin@123'),
        name: 'Quản trị viên', phone_number: '', avatar_url: '', points: 0,
        points_pending: 0, monthly_points: 0, role: 'admin', locked: false,
        referral_code: 'ADMIN2026', referred_by_id: null, created_at: nowIso,
      },
    ],
    sessionsRevokedBefore: {},
    vouchers: {
      yt: {
        vouchers: [
          voucher('youtube', 'Giảm 22% - Tối đa 3tr', 'Đơn tối thiểu 500K', 52),
          voucher('youtube', 'Giảm 22% - Tối đa 100K', 'Đơn tối thiểu 150K', 4),
        ], hours: '0H - 9H - 12H - 18H', disabled: false,
      },
      yt_lz: {
        vouchers: [voucher('youtube_lazada', 'Giảm 22% - Tối đa 1tr', 'Đơn từ 200K', 66, 'LAZADA')],
        hours: '0H - 9H - 12H - 18H', disabled: false,
      },
      zalo: {
        vouchers: [voucher('zalo_video', 'Giảm 25% - Tối đa 150K', 'Đơn tối thiểu 100K', 36)],
        hours: '0H - 9H - 12H - 18H', disabled: false,
      },
      ma25: {
        vouchers: [voucher('zalo_video', 'Giảm 25% - Tối đa 150K', 'Đơn tối thiểu 100K', 36)],
        hours: '0H - 9H - 12H - 18H', disabled: false,
      },
      fashion: {
        vouchers: [voucher('fashion', 'Giảm 24% - Tối đa 200K', 'Đơn tối thiểu 50K', 48, 'SHOPEE', { ticket_label: 'Ngành thời trang' })],
        hours: '0H - 9H - 12H - 18H', disabled: false,
      },
      fb: {
        vouchers: [voucher('facebook', 'Giảm 24% - Tối đa 200K', 'Đơn tối thiểu 50K', 0, 'SHOPEE', { ticket_label: 'Ngành thời trang' })],
        hours: '0H - 9H - 15H - 20H', disabled: false, desktop_blocked: false,
      },
      ig: {
        vouchers: [voucher('instagram', 'Giảm 22% - Tối đa 150K', 'Đơn tối thiểu 80K', 58)],
        hours: '0H - 9H - 15H - 20H', disabled: false,
      },
      ma30: {
        vouchers: [voucher('ma30', 'Giảm 30% - Tối đa 50K', 'Đơn tối thiểu 0đ', 28)],
        hours: '0H - 9H - 12H - 18H', disabled: false, has_link: true, engine: 'ig_reel',
      },
    },
    hubVouchers: [
      { href: '/yt?pick=22&cap=100k', category: 'shopee', theme: 'yt', stub_top: 'GIẢM', stub_num: '22', stub_unit: '%', stub_tag: 'VOUCHER', title: 'Giảm tối đa 100k', subtitle: 'Đơn từ 150k', note: '' },
      { href: '/yt?pick=22&cap=3tr', category: 'shopee', theme: 'yt', stub_top: 'GIẢM', stub_num: '22', stub_unit: '%', stub_tag: 'VOUCHER', title: 'Giảm tối đa 3tr', subtitle: 'Đơn từ 500k', note: '' },
      { href: '/ma30', category: 'shopee', theme: 'ma30', stub_top: 'GIẢM', stub_num: '30', stub_unit: '%', stub_tag: 'VOUCHER', title: 'Giảm tối đa 50k', subtitle: 'Đơn tối thiểu 0đ', note: '' },
      { href: '/fb', category: 'shopee', theme: 'fb', stub_top: 'GIẢM', stub_num: '24', stub_unit: '%', stub_tag: 'Ngành thời trang', title: 'Giảm tối đa 200k', subtitle: 'Đơn từ 50k', note: 'Chỉ áp dụng ngành thời trang' },
    ],
    deals: [
      deal(1001, '🔥 Mã giảm 30% tối đa 50K cho đơn từ 0đ — lấy mã ngay trước khi hết lượt: https://costeffective.cv/ma30', 'voucher', 'zalo', 'Costeffective Voucher VIP', 4, true),
      deal(1002, 'Nồi chống dính đáy từ AMERCOOK LUNA SOL size 20/24cm đang giảm sâu, thêm mã 22% cực hời: https://costeffective.cv/deal/demo01', 'tap-hoa', 'zalo', 'Costeffective Tạp Hoá', 12),
      deal(1003, 'Tai nghe Bluetooth chống ồn, pin 40 giờ — giá chỉ 199K, bảo hành 12 tháng: https://costeffective.cv/deal/demo02', 'cong-nghe', 'telegram', 'Cuồng Tai Nghe - True Wireless', 25),
      deal(1004, 'Áo khoác gió 2 lớp chống nước, form unisex, mã giảm thêm 24% ngành thời trang: https://costeffective.cv/deal/demo03', 'voucher', 'zalo', 'Costeffective Voucher VIP', 38, false, true),
      deal(1005, 'Combo 4 gói bông tẩy trang DRMIJU 160×4 miếng, dùng cả năm chỉ 87K: https://costeffective.cv/deal/demo04', 'tap-hoa', 'zalo', 'Costeffective Tạp Hoá', 52),
      deal(1006, 'Sạc dự phòng 20.000mAh sạc nhanh 22.5W, màn hình LED, giá sốc 259K: https://costeffective.cv/deal/demo05', 'cong-nghe', 'telegram', 'Hội Săn Deal Công Nghệ', 70),
      deal(1007, 'Sữa chua uống KUN thùng 48 lốc — có mã 100K, tính ra chưa tới 5K/lốc: https://costeffective.cv/deal/demo06', 'voucher', 'zalo', 'Costeffective Voucher VIP', 95),
      deal(1008, 'Giấy ăn Elene khuyến mãi 5 bịch lớn, áp mã còn 35K: https://costeffective.cv/deal/demo07', 'tap-hoa', 'zalo', 'Costeffective Tạp Hoá', 130),
    ],
    likes: [{ deal_id: 1001, actor: 'seed-1' }, { deal_id: 1001, actor: 'seed-2' }, { deal_id: 1002, actor: 'seed-3' }],
    bookmarks: [],
    comments: [
      { id: 1, deal_id: 1001, user_id: 1, user_name: 'Nguyễn Văn Demo', user_avatar: '', content: 'Mã ngon quá, cảm ơn shop!', created_at: nowSec - 600 },
      { id: 2, deal_id: 1002, user_id: 1, user_name: 'Nguyễn Văn Demo', user_avatar: '', content: 'Đã áp thử, giảm thật mọi người ạ.', created_at: nowSec - 1200 },
    ],
    notifications: {
      1: [
        { id: 1, type: 'reward', title: 'Chào mừng đến costeffective.cv', message: 'Tài khoản demo đã được tặng 185.000đ điểm thưởng để trải nghiệm đổi quà.', url: '/doi-qua', is_read: 0, created_at: new Date(nowMs - 3600000).toISOString() },
        { id: 2, type: 'approved', title: 'Đơn hàng #GM1024 đã được duyệt', message: '+28.500 điểm đã vào ví của bạn. Tiếp tục mua sắm qua Tích điểm để nhận thêm hoàn tiền nhé!', url: '/thong-ke', is_read: 0, created_at: new Date(nowMs - 7200000).toISOString() },
        { id: 3, type: 'pending', title: 'Đơn hàng #GM1088 đang chờ duyệt', message: 'Hệ thống đang đối soát đơn hàng, thường mất 7–15 ngày sau khi bạn nhận hàng.', url: '/thong-ke', is_read: 1, created_at: new Date(nowMs - 86400000).toISOString() },
      ],
    },
    nextNotificationId: 4,
    redemptions: [],
    orders: [
      { id: 'GM1024', title: 'Đơn Shopee · Nồi chống dính AMERCOOK', points: 28500, status: 'approved', created_at: new Date(nowMs - 86400000 * 2).toISOString() },
      { id: 'GM1088', title: 'Đơn Shopee · Tai nghe Bluetooth', points: 13500, status: 'pending', created_at: new Date(nowMs - 10800000).toISOString() },
      { id: 'GM1071', title: 'Đơn TikTok Shop · Áo khoác gió', points: 9500, status: 'pending', created_at: new Date(nowMs - 5400000).toISOString() },
    ],
  };
}

export function loadStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_FILE)) {
    const seed = createSeed();
    fs.writeFileSync(STORE_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
  return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
}

export function saveStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.renameSync(tmp, STORE_FILE);
}

export function tierFor(points) {
  const n = Number(points) || 0;
  return [...TIERS].reverse().find(t => n >= t.min_points) || TIERS[0];
}

export function publicUser(user) {
  const tier = tierFor(user.points);
  return {
    id: user.id, name: user.name, email: user.email, avatar_url: user.avatar_url || '',
    phone_number: user.phone_number || '', points: Number(user.points || 0),
    points_pending: Number(user.points_pending || 0),
    rank: { tier: tier.tier, name: tier.name, accent: tier.accent },
    role: user.role || 'user', referral_code: user.referral_code || '',
  };
}

export function randomToken(bytes = 18) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function randomDigits(length = 6) {
  let out = '';
  while (out.length < length) out += crypto.randomInt(0, 10);
  return out;
}

export function randomSlug(length = 10) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[crypto.randomInt(0, alphabet.length)];
  return out;
}

export function formatVnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function normalizeText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
}

export { voucher, crypto };
