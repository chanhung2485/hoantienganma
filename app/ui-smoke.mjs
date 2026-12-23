// Lightweight Chrome DevTools Protocol smoke test using the installed Chrome and Node's built-in WebSocket.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787';
const DEBUG_PORT = 9333;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'costeffective-cdp-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, '--window-size=520,1000', '--no-first-run', '--disable-gpu', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitPort() {
  for (let i = 0; i < 50; i++) { try { const r = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`); if (r.ok) return; } catch (e) {} await sleep(150); }
  throw new Error('Chrome debugging port did not open');
}
let ws, seq = 0; const pending = new Map(); const errors = [];
function send(method, params = {}) { return new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); }); }
async function evaluate(expression) {
  const out = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (out.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(out.exceptionDetails.exception?.description || out.exceptionDetails.text));
  return out.result.value;
}
async function goto(route, wait = 1000) { await send('Page.navigate', { url: BASE + route }); await sleep(wait); }
let checks = 0; function ok(cond, label, detail) { assert.ok(cond, label + (detail ? ': ' + detail : '')); checks++; console.log('✓', label); }
try {
  await waitPort();
  const target = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?${encodeURIComponent(BASE + '/')}`, { method: 'PUT' })).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve); ws.addEventListener('error', reject); });
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  });
  await send('Page.enable'); await send('Runtime.enable');
  await sleep(800);
  ok(await evaluate('document.title.includes("costeffective.cv")'), 'home title renders');
  ok(await evaluate('document.querySelectorAll(".util-card").length === 8'), 'home has 8 utility cards');
  await evaluate('document.querySelector("[data-open-auth]").click()'); await sleep(250);
  ok(await evaluate('document.querySelector("#authModal").classList.contains("open")'), 'auth sheet opens');
  await evaluate('document.querySelector("#loginForm button[type=submit]").click()'); await sleep(1400);
  ok(await evaluate('document.body.innerText.includes("Nguyễn Văn Demo")'), 'demo login reloads logged-in home');
  ok(await evaluate('!!document.querySelector(".avatar-btn")'), 'logged-in avatar appears');
  await evaluate('document.querySelector("[data-toggle-balance]").click()'); await sleep(100);
  ok(await evaluate('document.querySelector(".mask-value").textContent !== "********"'), 'balance reveal works');

  await goto('/yt', 900);
  ok(await evaluate('document.querySelectorAll("#voucher-list .voucher-card").length >= 1'), 'yt page loads vouchers via JS');
  await evaluate('document.querySelector("#sampleUrlBtn").click()'); await sleep(2300);
  const ytResult = await evaluate('document.querySelector("#result-area").innerText');
  ok(ytResult.includes('Gắn mã thành công') && (await evaluate('!!document.querySelector("#result-area a")')), 'yt sample conversion completes in UI', ytResult.slice(0, 120));
  await goto('/ma30', 900);
  ok(await evaluate('!document.querySelector("#claimBtn").disabled'), 'ma30 claim button enables when voucher available');
  await goto('/san-deal', 1100);
  ok(await evaluate('document.querySelectorAll(".deal-card").length >= 3'), 'deal feed renders cards');
  const beforeLike = await evaluate('document.querySelector("[data-action=like]").innerText');
  await evaluate('document.querySelector("[data-action=like]").click()'); await sleep(400);
  const afterLike = await evaluate('document.querySelector("[data-action=like]").innerText');
  ok(beforeLike !== afterLike || (await evaluate('document.querySelector("[data-action=like]").classList.contains("liked")')), 'like button updates UI');
  await evaluate('document.querySelector("[data-action=comment]").click()'); await sleep(500);
  ok(await evaluate('document.querySelector("#commentsBackdrop").classList.contains("open")'), 'comment sheet opens');
  ok(await evaluate('document.querySelector("#commentInput").disabled === false'), 'logged-in user can type comment');
  await evaluate('document.querySelector("#commentInput").value = "Bình luận từ UI smoke"; document.querySelector("#commentForm button[type=submit]").click()'); await sleep(700);
  ok(await evaluate('document.querySelector("#commentList").innerText.includes("Bình luận từ UI smoke")'), 'comment posts and reloads list');
  await evaluate('document.querySelector("#closeComments").click()');
  await evaluate('document.querySelector("#dealSearch").value = "tai nghe"; document.querySelector("#dealSearch").dispatchEvent(new Event("input", {bubbles:true}))'); await sleep(900);
  ok(await evaluate('document.querySelector("#dealFeed").innerText.toLowerCase().includes("tai nghe")'), 'deal search filters server feed');
  await evaluate('document.querySelector("#clearSearch").click()'); await sleep(600);

  await goto('/tich-diem', 700);
  await evaluate('document.querySelector("#pointsUrl").value = "https://s.shopee.vn/demo-points-ui"; document.querySelector("#pointsSubmit").click()'); await sleep(650);
  const pointsText = await evaluate('document.querySelector("#pointsResult").innerText');
  ok(pointsText.includes('Link đã sẵn sàng') && (await evaluate('!!document.querySelector("#pointsBuy")')), 'points page generates tracked link for logged-in user', pointsText.slice(0, 120));
  await goto('/lich-su-gia', 700);
  await evaluate('document.querySelector("#priceUrl").value = "https://shopee.vn/product/1496883239/42072771309"; document.querySelector("#priceUrl").dispatchEvent(new Event("input", {bubbles:true}))'); await sleep(1800);
  ok(await evaluate('!!document.querySelector("#priceResult:not([hidden]) svg#priceChart polyline") && document.querySelector("#currentVal").textContent !== "--" && !document.querySelector("#priceHistory").hidden'), 'price history auto-submits Shopee URL, draws SVG chart, deal cards and saves history');
  await goto('/dong-ho', 1500);
  ok(await evaluate('document.querySelector("#clockSec").textContent.length === 2 && document.querySelector("#clockSyncText").textContent.includes("đồng bộ")'), 'clock updates and syncs server time', await evaluate('document.querySelector("#clockSyncText").textContent'));
  await goto('/doi-qua', 800);
  ok(await evaluate('document.querySelectorAll(".reward-btn").length === 4'), 'rewards page renders catalog for logged-in user');
  await goto('/dua-top', 800);
  ok(await evaluate('document.querySelector("#lbCountdown").textContent !== "--:--:--" && document.body.innerText.includes("Thành tích của bạn")'), 'leaderboard renders countdown and personal standing');
  ok(errors.length === 0, 'no uncaught browser exceptions', errors.join(' | '));
  console.log(`\nALL ${checks} UI CHECKS PASSED`);
} finally {
  try { ws && ws.close(); } catch (e) {}
  chrome.kill();
  await sleep(200);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
}
