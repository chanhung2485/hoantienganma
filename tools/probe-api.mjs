// Read-only / harmless-invalid probes of the public Ganma API.
// No account is created and no email OTP is requested.
import fs from 'node:fs';

const ORIGIN = 'https://ganma.vn';
const planPath = process.argv[2] || 'evidence/api/probe-plan.json';
const resultPath = process.argv[3] || 'evidence/api/probe-results.json';
const probes = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const results = [];
for (const probe of probes) {
  const method = probe.method || 'GET';
  const headers = { 'user-agent': 'Mozilla/5.0', accept: 'application/json,text/plain,*/*' };
  if (probe.body !== undefined) headers['content-type'] = 'application/json';
  if (probe.origin === 'same') {
    headers.origin = 'https://ganma.vn';
    headers.referer = 'https://ganma.vn/';
    headers['sec-fetch-site'] = 'same-origin';
  } else if (probe.origin === 'cross') {
    headers.origin = 'https://example.com';
    headers.referer = 'https://example.com/';
    headers['sec-fetch-site'] = 'cross-site';
  }
  Object.assign(headers, probe.headers || {});
  let status, text, responseHeaders;
  try {
    const res = await fetch(ORIGIN + probe.path, {
      method, headers, body: probe.body === undefined ? undefined : JSON.stringify(probe.body), redirect: 'manual',
    });
    status = res.status;
    responseHeaders = Object.fromEntries(res.headers);
    text = await res.text();
  } catch (error) {
    status = 'ERROR'; text = error.message; responseHeaders = {};
  }
  let body;
  try { body = JSON.parse(text); } catch { body = text.slice(0, 3000); }
  results.push({ ...probe, method, status, headers: responseHeaders, body });
  console.log(`${String(status).padEnd(5)} ${method.padEnd(7)} ${probe.path}  ${typeof body === 'string' ? body.slice(0, 100).replace(/\n/g, ' ') : JSON.stringify(body).slice(0, 180)}`);
  await new Promise(r => setTimeout(r, 80));
}
fs.writeFileSync(resultPath, JSON.stringify(results, null, 2));
