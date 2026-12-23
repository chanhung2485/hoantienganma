const fs = require('fs');
const html = fs.readFileSync('evidence/extension/play-store.html', 'utf8');
console.log('title:', html.match(/<title>([^<]+)<\/title>/)?.[1]);
const patterns = [
  /itemprop="name"[^>]*>([^<]+)</,
  /itemprop="description"[^>]*>([\s\S]*?)<\//,
  /<meta name="description" content="([^"]+)"/,
  /<meta property="og:title" content="([^"]+)"/,
  /<meta property="og:description" content="([^"]+)"/,
];
for (const pattern of patterns) console.log(pattern.toString(), '=>', html.match(pattern)?.[1]?.slice(0, 600));
for (const needle of ['Xuan Duy', 'Nguyễn', 'Lượt tải', 'lượt tải', 'Cập nhật', 'Phiên bản', 'vn.ganma.app', 'An toàn dữ liệu']) {
  let from = 0;
  let found = 0;
  while (found < 3) {
    const i = html.indexOf(needle, from);
    if (i < 0) break;
    console.log(`\n[${needle}] ${html.slice(Math.max(0, i - 160), i + 320).replace(/\s+/g, ' ')}`);
    from = i + needle.length;
    found++;
  }
}
const versions = [...new Set([...html.matchAll(/"(?:versionName|currentVersion|versionCode|updated)":"?([^",}]+)/g)].map(m => m[0]))];
console.log('\nversion fields:', versions.slice(0, 15));
const imgs = [...new Set([...html.matchAll(/https:\/\/play-lh\.googleusercontent\.com\/[A-Za-z0-9_-]+/g)].map(m => m[0]))];
console.log('screenshot urls sample:', imgs.slice(0, 8));
