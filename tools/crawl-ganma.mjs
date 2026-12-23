// Public, read-only crawler for the Ganma web surface.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ORIGIN = 'https://ganma.vn';
const OUT = path.resolve('evidence');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const pageSeeds = new Set([
  '/', '/ma-giam-gia', '/san-deal', '/lich-su-gia', '/dua-top', '/doi-qua', '/dong-ho',
  '/gioi-thieu', '/ca-nhan', '/tich-diem', '/thong-ke', '/thong-bao', '/hang-thanh-vien',
  '/meo', '/fashion', '/yt', '/yt_lz', '/zalo', '/ig', '/fb', '/chinh-sach-bao-mat',
  '/tham-gia-zalo', '/admin', '/ganmaadmin', '/deal', '/tai-khoan'
]);
const staticQueue = new Set([
  '/static/app_transitions.css?v=93', '/static/app_transitions.js?v=92', '/static/user-ranks.css?v=1',
  '/static/user-ranks.js?v=1', '/static/voucher-card.css?v=26', '/static/voucher-card.js?v=26',
  '/sw.js', '/manifest.json', '/robots.txt', '/sitemap.xml'
]);
const pages = new Map();
const assets = new Map();
const skipped = [];
const extraPages = new Set();

function slugFor(urlPath) {
  const u = new URL(urlPath, ORIGIN);
  return (u.pathname === '/' ? 'home' : u.pathname.replace(/^\/+/, '').replace(/[^a-zA-Z0-9._-]+/g, '_'))
    + (u.search ? '__' + crypto.createHash('sha1').update(u.search).digest('hex').slice(0, 8) : '');
}

function staticFile(urlPath) {
  const u = new URL(urlPath, ORIGIN);
  let name = u.pathname.replace(/^\/+/, '').replace(/^static\//, '');
  if (u.search) name += '__' + crypto.createHash('sha1').update(u.search).digest('hex').slice(0, 8);
  return name.replace(/[^a-zA-Z0-9._-]+/g, '_');
}

function addPage(href, base = ORIGIN + '/') {
  try {
    const u = new URL(href, base);
    if (u.origin !== ORIGIN) return;
    if (/\$\{|%7B|%7D|\\|\s/.test(href) || href === '#' || href.startsWith('javascript:')) return;
    if (/^\/(?:api|auth)\//.test(u.pathname)) return;
    if (/\.(?:js|css|png|jpe?g|ico|svg|webp|gif|json|xml|txt|webmanifest|woff2?|map)(?:$|\?)/i.test(u.pathname)) return;
    if (u.pathname.startsWith('/static/')) return;
    const key = u.pathname + u.search;
    if (!pages.has(key)) pages.set(key, { status: 'queued' });
  } catch {}
}

function addStatic(href, base = ORIGIN + '/') {
  try {
    const u = new URL(href, base);
    if (u.origin !== ORIGIN) return;
    if (/^\/static\/[^?#]+\.(?:js|css)(?:$|\?)/.test(u.pathname + u.search) || ['/sw.js', '/manifest.json'].includes(u.pathname)) {
      if (!/favicon|logo|qr|apple-touch|\.png|\.jpg|\.ico/i.test(u.pathname)) {
        staticQueue.add(u.pathname + u.search);
      }
    }
  } catch {}
}

async function get(urlPath) {
  const url = ORIGIN + urlPath;
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': UA, accept: 'text/html,application/json,text/javascript,*/*;q=0.8' },
        redirect: 'manual',
      });
      const body = Buffer.from(await response.arrayBuffer());
      return { status: response.status, headers: Object.fromEntries(response.headers), body, url };
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw lastError;
}

function discoverFromHtml(html, pageUrl) {
  for (const match of html.matchAll(/(?:href|src|action)=["']([^"']+)["']/gi)) {
    const href = match[1].replace(/&amp;/g, '&');
    if (/^\/static\//.test(href)) addStatic(href, pageUrl);
    else if (/^https?:\/\/ganma\.vn\/static\//.test(href)) addStatic(href.replace(ORIGIN, ''), pageUrl);
    else addPage(href, pageUrl);
  }
  for (const match of html.matchAll(/["'`](\/static\/[^"'`\\\s]+\.(?:js|css)(?:\?[^"'`\\\s]*)?)["'`]/gi)) {
    addStatic(match[1]);
  }
  for (const match of html.matchAll(/["'`](\/(?:ma-giam-gia|san-deal|deal|lich-su-gia|dua-top|doi-qua|dong-ho|gioi-thieu|ca-nhan|tich-diem|thong-ke|thong-bao|hang-thanh-vien|meo|fashion|yt|yt_lz|zalo|ig|fb|admin|ganmaadmin|tai-khoan|chinh-sach-bao-mat)(?:\/[a-zA-Z0-9_?&=./-]*)?)["'`]/g)) {
    addPage(match[1], pageUrl);
  }
}

for (const p of pageSeeds) addPage(p);
for (let pass = 0; pass < 30; pass++) {
  const pending = [...pages.entries()].filter(([, v]) => v.status === 'queued');
  if (!pending.length) break;
  for (let i = 0; i < pending.length; i += 4) {
    await Promise.all(pending.slice(i, i + 4).map(async ([route]) => {
      try {
        const res = await get(route);
        const contentType = res.headers['content-type'] || '';
        if (res.status >= 300 && res.status < 400 && res.headers.location) {
          pages.set(route, { status: res.status, location: res.headers.location, headers: res.headers });
          addPage(res.headers.location, ORIGIN + route);
          return;
        }
        if (!contentType.includes('text/html')) {
          pages.set(route, { status: res.status, contentType });
          return;
        }
        let html = res.body.toString('utf8');
        const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '';
        const file = slugFor(route) + '.html';
        fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });
        fs.writeFileSync(path.join(OUT, 'pages', file), html);
        pages.set(route, {
          status: res.status, title, bytes: res.body.length, contentType, file: 'pages/' + file,
          finalUrl: ORIGIN + route,
          lastModified: res.headers['last-modified'], etag: res.headers.etag,
        });
        discoverFromHtml(html, ORIGIN + route);
      } catch (error) {
        pages.set(route, { status: 'error', error: error.message });
      }
    }));
  }
}

// Discover stylesheets/scripts referenced by downloaded CSS.
for (const asset of [...staticQueue]) {
  try {
    const res = await get(asset);
    const contentType = res.headers['content-type'] || '';
    const file = staticFile(asset);
    fs.mkdirSync(path.join(OUT, 'static'), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'static', file), res.body);
    assets.set(asset, {
      status: res.status, bytes: res.body.length, contentType, file: 'static/' + file,
      lastModified: res.headers['last-modified'], etag: res.headers.etag,
    });
    if (/text\/css/.test(contentType)) {
      const css = res.body.toString('utf8');
      for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        const value = match[1];
        if (/^\/static\/.*\.(?:js|css)(?:$|\?)/.test(value)) addStatic(value);
      }
    }
  } catch (error) {
    assets.set(asset, { status: 'error', error: error.message });
  }
}

const pageReport = Object.fromEntries([...pages].sort(([a], [b]) => a.localeCompare(b)));
const assetReport = Object.fromEntries([...assets].sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(path.join(OUT, 'crawl-pages.json'), JSON.stringify(pageReport, null, 2));
fs.writeFileSync(path.join(OUT, 'crawl-assets.json'), JSON.stringify(assetReport, null, 2));
console.log(`Pages: ${Object.keys(pageReport).length}; assets: ${Object.keys(assetReport).length}`);
for (const [route, info] of Object.entries(pageReport)) console.log(`${route}\t${info.status}\t${info.bytes ?? ''}\t${info.title ?? info.location ?? info.error ?? ''}`);
