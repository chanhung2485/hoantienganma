// Build an evidence index from every string literal that resembles an endpoint.
const fs = require('fs');
const path = require('path');

const inputs = process.argv.slice(2);
const findings = new Map();
const contexts = [];

const canonical = new Map();
for (const file of inputs) {
  let source = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.html')) {
    const title = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '';
    const key = title + '|' + source.length;
    if (canonical.has(key) && !file.endsWith('home.html')) continue;
    canonical.set(key, file);
  }
  const regex = /["'`]((?:\/api\/|\/auth\/|\/ganmaadmin\/api\/|\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/(?:vouchers|request-conversion|maintenance-status|convert|api\/[^"'`]*))[^"'`\\\s]*)["'`]/gi;
  for (const m of source.matchAll(regex)) {
    let value = m[1];
    if (value.includes('${') || value.startsWith('//')) continue;
    const start = Math.max(0, m.index - 120);
    const context = source.slice(start, m.index + m[0].length + 160).replace(/\s+/g, ' ');
    if (!findings.has(value)) findings.set(value, new Set());
    findings.get(value).add(path.basename(file));
    contexts.push({ file: path.basename(file), value, context });
  }
}

const sorted = [...findings.entries()].sort(([a], [b]) => a.localeCompare(b));
fs.mkdirSync('evidence/api', { recursive: true });
fs.writeFileSync('evidence/api/endpoint-index.json', JSON.stringify(
  sorted.map(([endpoint, files]) => ({ endpoint, files: [...files] })), null, 2));
fs.writeFileSync('evidence/api/endpoint-contexts.txt', contexts.map(x =>
  `### ${x.value} [${x.file}]\n${x.context}\n`).join('\n'));
console.log(`Unique endpoint-like literals: ${sorted.length}`);
for (const [endpoint, files] of sorted) console.log(`${endpoint}\t${[...files].join(', ')}`);
