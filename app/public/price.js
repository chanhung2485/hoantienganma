(function () {
  'use strict';
  var gm = window.gm;
  if (!gm) return;
  var el = function (id) { return document.getElementById(id); };
  var form = el('priceForm');
  if (!form) return;

  var input = el('priceUrl');
  var pasteBtn = el('pricePaste');
  var daysSelect = el('priceDays');
  var submitBtn = el('priceSubmit');
  var errorBox = el('priceError');
  var resultEl = el('priceResult');
  var historySection = el('priceHistory');
  var historyList = el('priceHistoryList');
  var historyToggle = el('togglePriceHistory');
  var historyClear = el('clearPriceHistory');

  var HISTORY_KEY = 'gm_price_history_v1';
  var LAST_RESULT_KEY = 'gm_price_last_result_v1';
  var RESULT_TTL = 24 * 60 * 60 * 1000;
  var REQUEST_TIMEOUT = 45000;
  var idleSubmitText = submitBtn.textContent;

  var historyExpanded = false;
  var lastProductUrl = '';
  var lastInput = '';
  var pendingKey = '';
  var autoTimer = null;
  var activeController = null;
  var productLinkController = null;
  var requestVersion = 0;

  var activeChartPoints = [];
  var chartXFn = null;
  var chartYFn = null;
  var chartViewHeight = 280;
  var interactivityBound = false;
  var resetChartSelection = null;

  function money(n) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(n) || 0);
  }
  function compactPrice(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(2).replace(/\.?0+$/, '') + 'tr';
    if (n >= 1000) return Math.round(n / 1000) + 'k';
    return money(n);
  }
  function day(d) {
    if (!d) return '';
    return String(d).split('T')[0].split('-').reverse().join('/');
  }
  function dayShort(d) {
    if (!d) return '';
    if (d instanceof Date) {
      return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
    }
    var parts = String(d).split('T')[0].split('-');
    return parts.length >= 3 ? parts[2] + '/' + parts[1] : String(d);
  }

  function extractValidShopeeUrl(text) {
    if (!text) return null;
    var clean = String(text).replace(/[\u200B-\u200D\uFEFF\u200E\u200F]/g, '').trim();
    var m =
      clean.match(/https?:\/\/[^\s"'<>]*?(?:shp\.ee|s\.shopee\.vn|shopee\.vn)[^\s"'<>]*/i) ||
      clean.match(/(?:s\.shopee\.vn|vn\.shp\.ee|shp\.ee|shopee\.vn)\/[^\s"'<>]*/i);
    if (!m) return null;
    var u = m[0].trim();
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u.replace(/[)\]]+$/, '');
  }

  function showError(msg) {
    errorBox.hidden = false;
    errorBox.textContent = msg;
  }
  function clearError() {
    errorBox.hidden = true;
    errorBox.textContent = '';
  }

  function updateInputBtn() {
    var hasVal = Boolean(input.value);
    pasteBtn.textContent = hasVal ? 'Xoá' : 'Dán';
    pasteBtn.title = hasVal ? 'Xoá link' : 'Dán từ bộ nhớ tạm';
  }
  function clearInput() {
    clearTimeout(autoTimer);
    input.value = '';
    lastInput = '';
    updateInputBtn();
  }

  function syncDaysTabs(daysVal) {
    var val = String(daysVal);
    daysSelect.value = val;
    document.querySelectorAll('.chart-pill-tab').forEach(function (tab) {
      tab.classList.toggle('active', tab.dataset.days === val);
    });
  }

  // ---------- Lookup history (localStorage, max 5, 2 preview + toggle) ----------
  function readHistory() {
    try {
      var rows = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      return Array.isArray(rows)
        ? rows.filter(function (r) { return r && typeof r.url === 'string' && typeof r.itemId === 'string'; }).slice(0, 5)
        : [];
    } catch (e) {
      return [];
    }
  }

  function renderHistory() {
    var rows = readHistory();
    historyList.replaceChildren();
    historySection.hidden = !rows.length;
    rows.forEach(function (row, index) {
      var card = document.createElement('div');
      card.className = 'hist-item';
      card.hidden = index >= 2 && !historyExpanded;

      var thumb = document.createElement('span');
      thumb.className = 'hist-thumb';
      thumb.textContent = '📈';
      if (row.image) {
        try {
          var imgUrl = new URL(row.image, window.location.origin);
          if (imgUrl.protocol === 'https:' || imgUrl.origin === window.location.origin) {
            var img = document.createElement('img');
            img.src = imgUrl.href;
            img.alt = '';
            img.referrerPolicy = 'no-referrer';
            img.onerror = function () { img.replaceWith(thumb); };
            card.append(img);
          } else {
            card.append(thumb);
          }
        } catch (e) {
          card.append(thumb);
        }
      } else {
        card.append(thumb);
      }

      var info = document.createElement('div');
      info.className = 'hist-info grow';
      var name = document.createElement('b');
      name.className = 'hist-name';
      name.textContent = row.name || 'Sản phẩm Shopee';
      name.title = name.textContent;
      var price = document.createElement('div');
      price.className = 'hist-price';
      price.textContent = Number.isFinite(row.price) ? money(row.price) : '';
      var time = document.createElement('small');
      time.className = 'hist-time';
      var dt = new Date(row.time);
      time.textContent = Number.isFinite(dt.getTime()) ? dt.toLocaleString('vi-VN') : '';
      info.append(name, price, time);

      var open = document.createElement('button');
      open.type = 'button';
      open.className = 'btn btn-soft btn-sm';
      open.textContent = 'Xem lại';
      open.addEventListener('click', function () {
        form.dispatchEvent(new CustomEvent('submit', { cancelable: true, detail: { historyUrl: row.url } }));
      });
      card.append(info, open);
      historyList.append(card);
    });
    historyToggle.hidden = rows.length <= 2;
    historyToggle.textContent = historyExpanded ? 'Ẩn bớt' : 'Xem thêm (' + (rows.length - 2) + ')';
    historyToggle.setAttribute('aria-expanded', String(historyExpanded));
  }

  function saveHistory(data, url, points) {
    var itemId = String(data.item_id || url);
    var rows = readHistory().filter(function (r) { return r.itemId !== itemId; });
    rows.unshift({
      itemId: itemId,
      url: url,
      name: data.name || 'Sản phẩm Shopee',
      image: data.image || '',
      price: points[points.length - 1].price,
      time: new Date().toISOString(),
    });
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(rows.slice(0, 5))); } catch (e) {}
    renderHistory();
  }

  historyToggle.addEventListener('click', function () {
    historyExpanded = !historyExpanded;
    renderHistory();
  });
  historyClear.addEventListener('click', function () {
    if (!window.confirm('Bạn có chắc chắn muốn xoá toàn bộ lịch sử tra cứu không?')) return;
    try { localStorage.removeItem(HISTORY_KEY); } catch (e) {}
    historyExpanded = false;
    renderHistory();
  });

  // ---------- 24h last-result cache (never caches affiliate link) ----------
  function readLastResult() {
    try {
      var saved = JSON.parse(localStorage.getItem(LAST_RESULT_KEY) || 'null');
      if (!saved) return null;
      var validPoints =
        saved.data &&
        Array.isArray(saved.data.points) &&
        saved.data.points.length > 0 &&
        saved.data.points.length <= 730 &&
        saved.data.points.every(function (p) {
          return p && typeof p.date === 'string' && Number.isFinite(Date.parse(p.date)) && Number.isFinite(p.price) && p.price > 0;
        });
      if (
        !Number.isFinite(saved.at) ||
        saved.at > Date.now() ||
        Date.now() - saved.at >= RESULT_TTL ||
        [30, 90, 180].indexOf(Number(saved.days)) < 0 ||
        typeof saved.url !== 'string' ||
        !validPoints
      ) {
        localStorage.removeItem(LAST_RESULT_KEY);
        return null;
      }
      return saved;
    } catch (e) {
      return null;
    }
  }
  function forgetLastResult() {
    try { localStorage.removeItem(LAST_RESULT_KEY); } catch (e) {}
  }

  // ---------- Async Shopee link preparation ----------
  async function prepareProductLink(url, version) {
    if (productLinkController) productLinkController.abort();
    var controller = new AbortController();
    productLinkController = controller;

    var link = el('openShopeeBtn');
    var label = el('openShopeeLabel');
    var retry = el('openShopeeRetry');
    var errEl = el('openShopeeError');

    link.removeAttribute('href');
    link.setAttribute('aria-disabled', 'true');
    label.textContent = 'Đang chuẩn bị link Shopee…';
    link.hidden = false;
    retry.hidden = true;
    errEl.hidden = true;

    var timer = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT);
    try {
      var res = await fetch('/api/price-history/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ url: url }),
        signal: controller.signal,
      });
      var data = await res.json();
      if (version !== requestVersion || productLinkController !== controller) return;
      if (!res.ok || !data.success || !data.link) throw new Error(data.error || 'Chưa tạo được link Shopee. Vui lòng thử lại.');
      var target = new URL(data.link, window.location.origin);
      if ((target.protocol !== 'https:' && target.protocol !== 'http:') || target.username || target.password) {
        throw new Error('Link Shopee không hợp lệ. Vui lòng thử lại.');
      }
      link.href = target.href;
      link.removeAttribute('aria-disabled');
      label.textContent = 'Xem trên Shopee';
    } catch (err) {
      if (version !== requestVersion || productLinkController !== controller) return;
      link.hidden = true;
      errEl.textContent = err.name === 'AbortError' ? 'Tạo link quá lâu. Vui lòng thử lại.' : err.message;
      errEl.hidden = false;
      retry.hidden = false;
      retry.onclick = function () {
        if (version === requestVersion) prepareProductLink(url, version);
      };
    } finally {
      clearTimeout(timer);
      if (productLinkController === controller) productLinkController = null;
    }
  }

  function cancelLookup() {
    requestVersion++;
    if (productLinkController) productLinkController.abort();
    productLinkController = null;
    if (activeController) activeController.abort();
    activeController = null;
    pendingKey = '';
    submitBtn.disabled = false;
    submitBtn.textContent = idleSubmitText;
  }

  // ---------- Interactive SVG Chart ----------
  var mobileChartMedia = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 600px)') : null;
  if (mobileChartMedia && typeof mobileChartMedia.addEventListener === 'function') {
    mobileChartMedia.addEventListener('change', function () {
      if (activeChartPoints.length) drawChart(activeChartPoints);
    });
  }

  function drawChart(points) {
    if (resetChartSelection) resetChartSelection();
    var svg = el('priceChart');
    if (!svg) return;
    svg.replaceChildren();
    if (!points || !points.length) return;

    activeChartPoints = points;
    var prices = points.map(function (p) { return p.price; });
    var low = Math.min.apply(null, prices);
    var high = Math.max.apply(null, prices);
    var span = high - low || high * 0.1 || 1;

    var firstTime = Date.parse(points[0].date);
    var lastTime = Date.parse(points[points.length - 1].date);
    var duration = lastTime - firstTime;

    var svgWidth = 720;
    var svgHeight = mobileChartMedia && mobileChartMedia.matches ? 330 : 280;
    chartViewHeight = svgHeight;
    svg.setAttribute('viewBox', '0 0 ' + svgWidth + ' ' + svgHeight);

    var axisLabelLength = Math.max.apply(null, [low, low + span * 0.5, high].map(function (v) { return compactPrice(Math.round(v)).length; }));
    var paddingLeft = Math.max(44, 5 + axisLabelLength * 7.5 + 8);
    var paddingRight = 35;
    var yHigh = 40;
    var yLow = svgHeight - 80;
    var yMid = (yHigh + yLow) / 2;
    var yBaseline = svgHeight - 50;
    var plotWidth = svgWidth - paddingLeft - paddingRight;
    var plotHeight = yLow - yHigh;

    var x = function (p) {
      return duration > 0
        ? paddingLeft + ((Date.parse(p.date) - firstTime) / duration) * plotWidth
        : paddingLeft + plotWidth / 2;
    };
    var y = function (p) {
      return high === low ? yMid : yLow - ((p.price - low) / span) * plotHeight;
    };
    chartXFn = x;
    chartYFn = y;

    var NS = 'http://www.w3.org/2000/svg';
    function node(tag, attrs, text) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, String(attrs[k])); });
      if (text !== undefined && text !== null) n.textContent = text;
      svg.append(n);
      return n;
    }
    function child(parent, tag, attrs, text) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, String(attrs[k])); });
      if (text !== undefined && text !== null) n.textContent = text;
      parent.append(n);
      return n;
    }

    var defs = node('defs', {});
    var areaGrad = child(defs, 'linearGradient', { id: 'ph-area', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    child(areaGrad, 'stop', { offset: '0%', 'stop-color': '#EE4D2D', 'stop-opacity': '0.32' });
    child(areaGrad, 'stop', { offset: '100%', 'stop-color': '#EE4D2D', 'stop-opacity': '0' });

    var lineGrad = child(defs, 'linearGradient', { id: 'ph-line', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
    child(lineGrad, 'stop', { offset: '0%', 'stop-color': '#FF512F' });
    child(lineGrad, 'stop', { offset: '100%', 'stop-color': '#EE4D2D' });

    var filter = child(defs, 'filter', { id: 'ph-flag-shadow', x: '-20%', y: '-20%', width: '140%', height: '140%' });
    child(filter, 'feDropShadow', { dx: '0', dy: '2', stdDeviation: '4', 'flood-color': '#000000', 'flood-opacity': '0.15' });

    // Gridlines + Y-axis labels
    if (high === low) {
      node('line', { x1: paddingLeft, y1: yMid, x2: svgWidth - paddingRight, y2: yMid, stroke: '#E2E8F0', 'stroke-width': 1, 'stroke-dasharray': '4 4' });
      node('text', { x: 5, y: yMid + 4, 'font-size': 12, 'font-weight': 700, fill: '#EE4D2D' }, compactPrice(Math.round(low)));
    } else {
      [
        { val: high, yPos: yHigh, color: '#E11D48', weight: 700 },
        { val: low + span * 0.5, yPos: yMid, color: '#64748B', weight: 600 },
        { val: low, yPos: yLow, color: '#16A34A', weight: 700 },
      ].forEach(function (lvl) {
        node('line', { x1: paddingLeft, y1: lvl.yPos, x2: svgWidth - paddingRight, y2: lvl.yPos, stroke: '#E2E8F0', 'stroke-width': 1, 'stroke-dasharray': '4 4' });
        node('text', { x: 5, y: lvl.yPos + 4, 'font-size': 12, 'font-weight': lvl.weight, fill: lvl.color }, compactPrice(Math.round(lvl.val)));
      });
    }

    // Area + polyline
    if (points.length > 1) {
      var firstX = x(points[0]).toFixed(1);
      var lastX = x(points[points.length - 1]).toFixed(1);
      var polyPoints = points.map(function (p) { return x(p).toFixed(1) + ',' + y(p).toFixed(1); }).join(' ');
      node('polygon', { points: polyPoints + ' ' + lastX + ',' + yBaseline + ' ' + firstX + ',' + yBaseline, fill: 'url(#ph-area)' });
      node('polyline', { points: polyPoints, fill: 'none', stroke: 'url(#ph-line)', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }

    // X-axis baseline + 4 evenly spaced date milestones
    node('line', { x1: paddingLeft, y1: yBaseline, x2: svgWidth - paddingRight, y2: yBaseline, stroke: '#CBD5E1', 'stroke-width': 1.2 });
    if (points.length === 1 || duration <= 0) {
      var midX = paddingLeft + plotWidth / 2;
      node('line', { x1: midX, y1: yBaseline, x2: midX, y2: yBaseline + 4, stroke: '#94A3B8', 'stroke-width': 1 });
      node('text', { x: midX, y: yBaseline + 22, 'font-size': 11, 'font-weight': 700, fill: '#EE4D2D', 'text-anchor': 'middle' }, dayShort(points[0].date));
    } else {
      [
        { xPos: paddingLeft, anchor: 'start', isLast: false, dateObj: new Date(firstTime) },
        { xPos: paddingLeft + plotWidth * 0.33, anchor: 'middle', isLast: false, dateObj: new Date(firstTime + duration * 0.33) },
        { xPos: paddingLeft + plotWidth * 0.67, anchor: 'middle', isLast: false, dateObj: new Date(firstTime + duration * 0.67) },
        { xPos: svgWidth - paddingRight, anchor: 'end', isLast: true, dateObj: new Date(lastTime) },
      ].forEach(function (m) {
        node('line', { x1: m.xPos, y1: yBaseline, x2: m.xPos, y2: yBaseline + 4, stroke: '#94A3B8', 'stroke-width': 1 });
        node('text', { x: m.xPos, y: yBaseline + 22, 'font-size': 11, 'font-weight': m.isLast ? 700 : 600, fill: m.isLast ? '#EE4D2D' : '#64748B', 'text-anchor': m.anchor }, dayShort(m.dateObj));
      });
    }

    // Key points (start, end, min, max, price-change vertices)
    var minPoint = points[0];
    points.forEach(function (p) { if (p.price <= minPoint.price) minPoint = p; });
    var minX = x(minPoint);
    var candidateMax = points.filter(function (p) { return p.price === high; });
    candidateMax.sort(function (a, b) { return Math.abs(x(b) - minX) - Math.abs(x(a) - minX); });
    var maxPoint = candidateMax[0] || points[0];
    var lastPt = points[points.length - 1];
    var lastPrice = lastPt.price;
    if (lastPrice === high) maxPoint = lastPt;

    var keyPoints = new Map();
    function registerPoint(pt, isKey) {
      var k = x(pt).toFixed(1) + ',' + y(pt).toFixed(1);
      if (!keyPoints.has(k)) keyPoints.set(k, { pt: pt, isKey: isKey });
    }
    registerPoint(points[0], false);
    registerPoint(lastPt, true);
    registerPoint(minPoint, true);
    if (high !== low) registerPoint(maxPoint, true);
    for (var i = 1; i < points.length; i++) {
      if (points[i].price !== points[i - 1].price) {
        registerPoint(points[i], false);
        if (i > 1) registerPoint(points[i - 1], false);
      }
    }
    keyPoints.forEach(function (entry) {
      var pt = entry.pt;
      var c = node('circle', { cx: x(pt).toFixed(1), cy: y(pt).toFixed(1), r: entry.isKey ? 4.5 : 4, fill: '#EE4D2D', stroke: '#FFFFFF', 'stroke-width': 2 });
      child(c, 'title', {}, day(pt.date) + ': ' + money(pt.price));
    });

    // Callout flags with auto-fit clamping
    function fitCallout(rect, txt, px) {
      function update() {
        if (typeof txt.getComputedTextLength !== 'function') return;
        var textWidth = txt.getComputedTextLength();
        if (!Number.isFinite(textWidth) || textWidth <= 0) return;
        var width = Math.ceil(textWidth + 12);
        var left = Math.max(4 - px, Math.min(-width / 2, svgWidth - 4 - px - width));
        rect.setAttribute('width', String(width));
        rect.setAttribute('x', String(left));
        txt.setAttribute('x', String(left + width / 2));
      }
      update();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { if (txt.isConnected) update(); });
      }
    }

    function addCallout(pt, label, color, withHalo, withShadow) {
      var px = x(pt);
      var py = y(pt);
      var boxW = Math.ceil(label.length * 5.8 + 14);
      var rectX = Math.max(4 - px, Math.min(-boxW / 2, svgWidth - 4 - px - boxW));
      var g = node('g', { transform: 'translate(' + px.toFixed(1) + ', ' + py.toFixed(1) + ')' });
      if (withHalo) child(g, 'circle', { cx: 0, cy: 0, r: 8, fill: color, 'fill-opacity': 0.25 });
      child(g, 'circle', { cx: 0, cy: 0, r: 6, fill: color, stroke: '#fff', 'stroke-width': 2.5 });
      var rectAttrs = { x: rectX, y: -32, width: boxW, height: 22, rx: 5, fill: color };
      if (withShadow) rectAttrs.filter = 'url(#ph-flag-shadow)';
      var rect = child(g, 'rect', rectAttrs);
      child(g, 'polygon', { points: '-4,-10 4,-10 0,-5', fill: color });
      var txt = child(g, 'text', { x: rectX + boxW / 2, y: -21, 'font-size': 10.5, 'font-weight': 800, fill: '#FFFFFF', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, label);
      fitCallout(rect, txt, px);
    }

    if (high === low) {
      addCallout(minPoint, 'Giá cố định: ' + compactPrice(low), '#EE4D2D', false, false);
    } else {
      addCallout(maxPoint, (lastPrice === high ? 'Đỉnh (Hiện tại): ' : 'Đỉnh: ') + compactPrice(high), '#E11D48', false, false);
      addCallout(minPoint, (lastPrice === low ? 'Đáy sale (Hiện tại): ' : 'Đáy sale: ') + compactPrice(low), '#9333EA', true, true);
      if (lastPrice !== low && lastPrice !== high) {
        addCallout(lastPt, 'Hiện tại: ' + compactPrice(lastPrice), '#16A34A', true, true);
      }
    }

    // Crosshair primitives
    node('line', { id: 'crosshair-line', x1: 0, y1: yHigh, x2: 0, y2: yBaseline, stroke: '#0F172A', 'stroke-width': 1.5, 'stroke-dasharray': '3 3', opacity: 0, 'pointer-events': 'none' });
    node('circle', { id: 'crosshair-halo', cx: 0, cy: 0, r: 10, fill: '#EE4D2D', 'fill-opacity': 0.25, opacity: 0, 'pointer-events': 'none' });
    node('circle', { id: 'crosshair-dot', cx: 0, cy: 0, r: 5.5, fill: '#EE4D2D', stroke: '#FFFFFF', 'stroke-width': 2.5, opacity: 0, 'pointer-events': 'none' });

    initChartInteractivity();
  }

  function initChartInteractivity() {
    var wrap = el('chartSvgWrap');
    var svg = el('priceChart');
    if (!wrap || !svg || interactivityBound) return;
    interactivityBound = true;
    var touchSelection = false;

    function handlePointer(e) {
      if (!activeChartPoints.length || !chartXFn || !chartYFn) return;
      var rect = svg.getBoundingClientRect();
      if (!rect.width || e.clientX === undefined) return;

      var svgX = ((e.clientX - rect.left) / rect.width) * 720;
      var nearestPt = activeChartPoints[0];
      var minDist = Math.abs(chartXFn(nearestPt) - svgX);
      for (var i = 1; i < activeChartPoints.length; i++) {
        var d = Math.abs(chartXFn(activeChartPoints[i]) - svgX);
        if (d < minDist) {
          minDist = d;
          nearestPt = activeChartPoints[i];
        }
      }

      var ptX = chartXFn(nearestPt);
      var ptY = chartYFn(nearestPt);
      var line = el('crosshair-line');
      var halo = el('crosshair-halo');
      var dot = el('crosshair-dot');
      if (line && halo && dot) {
        line.setAttribute('x1', ptX.toFixed(1));
        line.setAttribute('x2', ptX.toFixed(1));
        line.setAttribute('opacity', '0.75');
        halo.setAttribute('cx', ptX.toFixed(1));
        halo.setAttribute('cy', ptY.toFixed(1));
        halo.setAttribute('opacity', '1');
        dot.setAttribute('cx', ptX.toFixed(1));
        dot.setAttribute('cy', ptY.toFixed(1));
        dot.setAttribute('opacity', '1');
      }

      var tip = el('chartTooltip');
      var tipDate = el('tipDate');
      var tipPrice = el('tipPrice');
      if (tip && tipDate && tipPrice) {
        tipDate.textContent = 'Ngày ' + day(nearestPt.date);
        tipPrice.textContent = money(nearestPt.price);
        var pctX = (ptX / 720) * 100;
        var pctY = (ptY / chartViewHeight) * 100;
        tip.style.left = pctX.toFixed(1) + '%';
        if (pctY < 32) {
          tip.style.top = (pctY + 9).toFixed(1) + '%';
          tip.style.transform = 'translate(-50%, 0)';
        } else {
          tip.style.top = (pctY - 6).toFixed(1) + '%';
          tip.style.transform = 'translate(-50%, -100%)';
        }
        tip.hidden = false;
        tip.style.opacity = '1';
      }
    }

    function handleLeave() {
      ['crosshair-line', 'crosshair-halo', 'crosshair-dot'].forEach(function (id) {
        var n = el(id);
        if (n) n.setAttribute('opacity', '0');
      });
      var tip = el('chartTooltip');
      if (tip) {
        tip.style.opacity = '0';
        setTimeout(function () { if (tip.style.opacity === '0') tip.hidden = true; }, 150);
      }
    }

    resetChartSelection = function () {
      touchSelection = false;
      handleLeave();
    };

    wrap.addEventListener('pointerdown', function (e) {
      touchSelection = e.pointerType === 'touch' || e.pointerType === 'pen';
      handlePointer(e);
    }, { passive: true });
    wrap.addEventListener('pointermove', handlePointer, { passive: true });
    wrap.addEventListener('pointerleave', function () { if (!touchSelection) handleLeave(); }, { passive: true });
    wrap.addEventListener('pointercancel', function () { if (!touchSelection) handleLeave(); }, { passive: true });
    document.addEventListener('pointerdown', function (e) {
      if (!wrap.contains(e.target)) resetChartSelection();
    }, { passive: true });
  }

  // ---------- Form submit & lookup orchestration ----------
  function submitForm() {
    if (form.requestSubmit) form.requestSubmit();
    else form.dispatchEvent(new Event('submit', { cancelable: true }));
  }

  function handleUrlInput() {
    if (input.value) {
      var extracted = extractValidShopeeUrl(input.value);
      if (extracted && extracted !== input.value.trim()) input.value = extracted;
    }
    updateInputBtn();
    var value = input.value;
    if (value === lastInput) return;
    lastInput = value;
    clearTimeout(autoTimer);
    cancelLookup();
    if (extractValidShopeeUrl(value)) autoTimer = setTimeout(submitForm, 300);
  }

  input.addEventListener('input', handleUrlInput);
  input.addEventListener('change', handleUrlInput);
  input.addEventListener('paste', function () { setTimeout(handleUrlInput, 50); });
  input.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.isComposing || event.keyCode === 229) return;
      submitForm();
    }
  });

  pasteBtn.addEventListener('click', async function () {
    if (input.value) {
      clearInput();
      input.focus();
      return;
    }
    var text = '';
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        text = await navigator.clipboard.readText();
      }
    } catch (e) {}
    if (text && text.trim()) {
      var raw = text.trim();
      input.value = extractValidShopeeUrl(raw) || raw;
      updateInputBtn();
      lastInput = input.value;
      input.blur();
      clearTimeout(autoTimer);
      autoTimer = setTimeout(submitForm, 50);
    } else {
      input.focus();
      gm.toast('Bộ nhớ tạm trống hoặc chạm giữ ô để dán', 'error');
    }
  });

  document.querySelectorAll('.chart-pill-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var daysVal = tab.dataset.days;
      syncDaysTabs(daysVal);
      if (input.value.trim()) {
        submitForm();
      } else if (lastProductUrl) {
        form.dispatchEvent(new CustomEvent('submit', { cancelable: true, detail: { historyUrl: lastProductUrl } }));
      }
    });
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    clearTimeout(autoTimer);

    var restored = event.detail && event.detail.restored;
    if (!restored) forgetLastResult();
    var savedUrl = event.detail && event.detail.historyUrl;
    var rawUrl = savedUrl || input.value.trim();
    var valid = extractValidShopeeUrl(rawUrl);
    if (valid) {
      rawUrl = valid;
      if (!savedUrl) input.value = valid;
      updateInputBtn();
    }
    if (!rawUrl) {
      showError('Vui lòng dán link sản phẩm Shopee hợp lệ (https).');
      return;
    }

    var daysVal = daysSelect.value || '90';
    var lookupKey = rawUrl + '|' + daysVal;
    if (activeController && pendingKey === lookupKey) return;

    cancelLookup();
    var version = requestVersion;
    pendingKey = lookupKey;
    lastInput = input.value;
    input.blur();
    submitBtn.disabled = true;
    submitBtn.textContent = 'Đang tra cứu lịch sử giá…';
    resultEl.hidden = true;
    clearError();

    var controller = new AbortController();
    activeController = controller;
    var timer = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT);

    try {
      var data;
      if (restored) {
        data = restored.data;
      } else {
        var res = await fetch('/api/price-history?' + new URLSearchParams({ url: rawUrl, days: daysVal }), {
          credentials: 'same-origin',
          signal: controller.signal,
        });
        data = await res.json();
        if (version !== requestVersion) return;
        if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Chưa tải được lịch sử giá. Vui lòng thử lại.');
      }
      if (version !== requestVersion) return;

      lastProductUrl = rawUrl;
      clearInput();

      var points = data.points || [];
      if (!points.length) {
        showError('Chưa có dữ liệu lịch sử giá cho sản phẩm này trong khoảng thời gian đã chọn.');
        return;
      }

      if (!restored) {
        saveHistory(data, rawUrl, points);
        try {
          localStorage.setItem(LAST_RESULT_KEY, JSON.stringify({ at: Date.now(), url: rawUrl, days: Number(daysVal), data: data }));
        } catch (e) {}
      }

      var savedNotice = el('lookupSavedNotice');
      savedNotice.hidden = !restored;
      savedNotice.textContent = restored ? 'Kết quả đã lưu · Tra cứu lúc ' + new Date(restored.at).toLocaleString('vi-VN') : '';

      el('productName').textContent = data.name || 'Sản phẩm Shopee';
      var image = el('productImage');
      image.hidden = true;
      image.removeAttribute('src');
      image.alt = data.name || 'Ảnh sản phẩm Shopee';
      image.onload = function () { image.hidden = false; };
      image.onerror = function () { image.hidden = true; };
      if (data.image) {
        try {
          var imgUrl = new URL(data.image, window.location.origin);
          if (imgUrl.protocol === 'https:' || imgUrl.origin === window.location.origin) image.src = imgUrl.href;
        } catch (e) {}
      }

      var prices = points.map(function (p) { return p.price; });
      var minPrice = Math.min.apply(null, prices);
      var maxPrice = Math.max.apply(null, prices);
      var lastPrice = points[points.length - 1].price;

      el('productPrice').textContent = Number(lastPrice).toLocaleString('vi-VN') + 'đ';
      el('chartPeriodTitle').textContent = 'Biến động giá (' + points.length + ' ngày)';
      el('currentVal').textContent = money(lastPrice);
      el('peakVal').textContent = money(maxPrice);
      el('bottomVal').textContent = money(minPrice);

      drawChart(points);
      resultEl.hidden = false;
      prepareProductLink(data.product_url || rawUrl, version);
      clearError();

      setTimeout(function () {
        if (restored || version !== requestVersion) return;
        resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    } catch (err) {
      if (version !== requestVersion) return;
      clearInput();
      showError(err.name === 'AbortError' ? 'Tra cứu quá lâu. Vui lòng thử lại.' : err.message);
    } finally {
      clearTimeout(timer);
      if (version === requestVersion) {
        activeController = null;
        pendingKey = '';
        submitBtn.disabled = false;
        submitBtn.textContent = idleSubmitText;
      }
    }
  });

  // Init: render history + restore 24h cached result if input is empty
  renderHistory();
  var saved = readLastResult();
  if (saved && !input.value.trim()) {
    syncDaysTabs(saved.days);
    form.dispatchEvent(new CustomEvent('submit', { cancelable: true, detail: { historyUrl: saved.url, restored: saved } }));
  } else {
    handleUrlInput();
  }
})();
