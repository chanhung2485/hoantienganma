// Record the observed alias routes/endpoints without touching account state.
import fs from 'node:fs';

const origin = 'https://ganma.vn';
const targets = [
  ['GET', '/ma25'], ['GET', '/ma-25'], ['GET', '/ma-30'], ['GET', '/thoi-trang'],
  ['GET', '/ma25/vouchers'], ['GET', '/ma-25/vouchers'], ['GET', '/ma-30/vouchers'], ['GET', '/thoi-trang/vouchers'],
  ['GET', '/ma25/maintenance-status'], ['GET', '/ma-25/maintenance-status'], ['GET', '/zalo/maintenance-status'],
  ['GET', '/ma25/check-status'], ['GET', '/ma-25/check-status'],
  ['POST', '/ma-30/api/get-link', {}], ['POST', '/thoi-trang/convert', { url: 'https://s.shopee.vn/not-a-real-link' }],
  ['GET', '/tai-khoan'], ['GET', '/thong-ke'], ['GET', '/dieu-khoan-dich-vu'],
];
const results = [];
for (const [method, route, body] of targets) {
  const headers = { 'user-agent': 'Mozilla/5.0', accept: 'application/json,text/html,*/*' };
  if (body) { headers['content-type'] = 'application/json'; headers.origin = origin; }
  const res = await fetch(origin + route, { method, headers, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  const buffer = Buffer.from(await res.arrayBuffer());
  let parsed;
  try { parsed = JSON.parse(buffer.toString('utf8')); } catch {}
  results.push({
    method, route, status: res.status, contentType: res.headers.get('content-type'), location: res.headers.get('location'),
    bytes: buffer.length, title: (buffer.toString('utf8').match(/<title>([^<]*)<\/title>/i) || [])[1],
    json: parsed,
  });
  console.log(method, route, res.status, res.headers.get('content-type'), res.headers.get('location') || (parsed ? JSON.stringify(parsed).slice(0, 130) : buffer.length + ' bytes'));
  await new Promise(r => setTimeout(r, 80));
}
fs.writeFileSync('evidence/api/alias-probes.json', JSON.stringify(results, null, 2));
