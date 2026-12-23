(function () {
  'use strict';
  var gm = window.gm; if (!gm) return;
  var $ = gm.$, $$ = gm.$$;
  var hm = $('#clockHm'), sec = $('#clockSec'), ms = $('#clockMs'), dateEl = $('#clockDate');
  var bars = [$('#bar1'), $('#bar2'), $('#bar3')];
  var hint = $('#clockCountdownText'), syncDot = $('#clockSyncDot'), syncText = $('#clockSyncText');
  var precision = 2;
  var offset = 0;
  var useServer = true;
  var countdown = true;
  var syncing = false;

  function setPrecision(n) {
    precision = n;
    $$('[data-precision]').forEach(function (b) { b.classList.toggle('active', Number(b.dataset.precision) === n); });
  }
  $$('[data-precision]').forEach(function (b) { b.addEventListener('click', function () { setPrecision(Number(b.dataset.precision)); }); });
  $('#countdownToggle').addEventListener('change', function (e) { countdown = e.target.checked; });

  async function sync() {
    if (syncing) return; syncing = true; syncDot.className = 'dot'; syncText.textContent = 'Đang đồng bộ giờ server…';
    try {
      var bestRtt = Infinity, bestOffset = 0;
      for (var i = 0; i < 3; i++) {
        var t0 = performance.now(); var before = Date.now();
        var res = await fetch('/api/time?t=' + Date.now(), { cache: 'no-store' });
        var t1 = performance.now(); var data = await res.json();
        var rtt = t1 - t0; var serverMs = Number(data.server_time_ms || data.server_time * 1000);
        var off = serverMs - (before + rtt / 2);
        if (rtt < bestRtt) { bestRtt = rtt; bestOffset = off; }
      }
      offset = bestOffset; useServer = true;
      syncDot.className = 'dot ok';
      var sign = offset >= 0 ? '+' : '';
      syncText.textContent = 'Đã đồng bộ giờ server · RTT ' + Math.round(bestRtt) + 'ms · bù lệch ' + sign + (offset / 1000).toFixed(3) + 's';
    } catch (e) {
      useServer = false; syncDot.className = 'dot err'; syncText.textContent = 'Không kết nối được server, đang dùng giờ thiết bị';
    } finally { syncing = false; }
  }
  $('#clockResync').addEventListener('click', sync);
  sync(); setInterval(sync, 120000);

  function paintBars(state) {
    var colors = { idle: '#e8edf5', yellow: '#fbbf24', orange: '#f97316', red: '#ef4444', green: '#10b981' };
    var color = colors[state] || colors.idle;
    bars.forEach(function (b, i) { if (!b) return; b.style.background = state === 'orange' && i === 2 ? colors.idle : color; if (state === 'green' && i < 3) b.style.background = color; });
    var texts = { yellow: 'Chuẩn bị… còn 3 giây', orange: 'Sẵn sàng… còn 2 giây', red: 'NGAY BÂY GIỜ! Còn 1 giây', green: '🎉 Bùng nổ! Canh mã ngay!', idle: countdown ? 'Chuẩn bị countdown 3 giây cuối mỗi phút' : 'Countdown 3 giây đang tắt' };
    hint.textContent = texts[state] || texts.idle;
  }

  function tick() {
    var now = new Date(Date.now() + (useServer ? offset : 0));
    if (hm) hm.textContent = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ':';
    if (sec) sec.textContent = String(now.getSeconds()).padStart(2, '0');
    if (ms) {
      var milli = now.getMilliseconds();
      ms.textContent = precision === 0 ? '' : precision === 1 ? '.' + Math.floor(milli / 100) : '.' + String(Math.floor(milli / 10)).padStart(2, '0');
    }
    if (dateEl) dateEl.textContent = now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) + ' · GMT+7';
    var s = now.getSeconds(), m = now.getMilliseconds(), state = 'idle';
    if (countdown) {
      if (s === 57) state = 'yellow'; else if (s === 58) state = 'orange'; else if (s === 59) state = 'red'; else if (s === 0 && m < 650) state = 'green';
    }
    paintBars(state);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
