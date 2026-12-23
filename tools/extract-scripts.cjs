// Split inline <script> blocks into a convenient per-page evidence folder.
const fs = require('fs');
const path = require('path');
const crawl = JSON.parse(fs.readFileSync('evidence/crawl-pages.json', 'utf8'));
const skip = new Set([
  '/tai-khoan', '/yt?pick=22&cap=100k', '/yt?pick=22&cap=3tr',
]);
fs.mkdirSync('evidence/inline', { recursive: true });
const index = [];
for (const [route, info] of Object.entries(crawl)) {
  if (!info.file || skip.has(route) || route.startsWith('/?login=')) continue;
  const html = fs.readFileSync('evidence/' + info.file, 'utf8');
  const base = route === '/' ? 'home' : route.replace(/^\//, '').replace(/[^a-zA-Z0-9-]+/g, '_');
  let n = 0;
  for (const match of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    n++;
    const attrs = match[1].trim();
    const body = match[2].trim();
    if (/application\/ld\+json/.test(attrs)) continue;
    if (!attrs && body) {
      const file = `${base}__script${n}.js`;
      fs.writeFileSync(path.join('evidence/inline', file), body + '\n');
      index.push({ route, block: n, type: 'inline', file: 'evidence/inline/' + file, bytes: Buffer.byteLength(body) });
    } else if (/src=/.test(attrs)) {
      const src = attrs.match(/src=["']([^"']+)/i)?.[1] || '';
      index.push({ route, block: n, type: 'external', src, file: info.file });
    }
  }
}
fs.writeFileSync('evidence/inline-index.json', JSON.stringify(index, null, 2));
for (const item of index) console.log([item.route, '#' + item.block, item.type, item.bytes || '', item.src || item.file].join('\t'));
