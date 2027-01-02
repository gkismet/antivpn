// Copy buttons on code blocks
var EN = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
var COPY = EN ? 'Copy' : '复制', COPIED = EN ? 'Copied ✓' : '已复制 ✓';
document.querySelectorAll('pre').forEach(function (pre) {
  var btn = document.createElement('button');
  btn.className = 'copy-btn';
  btn.type = 'button';
  btn.textContent = COPY;
  btn.addEventListener('click', function () {
    var text = pre.querySelector('code') ? pre.querySelector('code').innerText : pre.innerText;
    var done = function () { btn.textContent = COPIED; setTimeout(function () { btn.textContent = COPY; }, 1500); };
    // 2026-12-28：有的 App 内置浏览器不让网页直接复制，点了没反应。换旧办法再试一次，还不行就把命令选中，长按就能复制。
    var old = function () {
      var r = document.createRange(), s = window.getSelection(), ok = false;
      r.selectNodeContents(pre.querySelector('code') || pre); s.removeAllRanges(); s.addRange(r);
      try { ok = document.execCommand('copy'); } catch (e) {}
      if (ok) { s.removeAllRanges(); done(); return; }
      btn.textContent = EN ? 'Selected' : '已选中，请长按复制'; setTimeout(function () { btn.textContent = COPY; }, 4000);
    };
    if (navigator.clipboard) { navigator.clipboard.writeText(text).then(done, old); } else { old(); }
  });
  pre.appendChild(btn);
});

// 从别的页跳到折叠的问答（faq.html#evening）时，自动展开那一条
function openHash() { var d = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (d && d.tagName === 'DETAILS') { d.open = true; d.scrollIntoView(); } }
openHash(); window.addEventListener('hashchange', openHash);

// 记过到期日的人（「我的 VPS」，只存在本机），7 天内到期时在每一页顶部提醒一行。只读本机数据，不上传。
(function () {
  if (EN || document.getElementById('mv-page')) { return; }
  var main = document.querySelector('main'), best = null, n = new Date(), now = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  try {
    JSON.parse(localStorage.getItem('antivpn_my_vps') || '[]').forEach(function (x) {
      var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(x && x.due || ''); if (!m) { return; }
      var d = Math.round((Date.UTC(+m[1], m[2] - 1, +m[3]) - now) / 86400000);
      if (d <= 7 && d >= -3 && (!best || d < best.d)) { best = { d: d, t: (x.host || 'VPS') + (x.name ? ' · ' + x.name : '') }; }
    });
  } catch (e) { return; }
  if (!best || !main) { return; }
  var p = document.createElement('p'), a = document.createElement('a');
  p.className = 'note warn'; p.style.marginTop = '16px';
  p.textContent = '⏰ 你的 ' + best.t + (best.d < 0 ? ' 已过期 ' + -best.d + ' 天。' : best.d === 0 ? ' 今天到期。' : ' 还剩 ' + best.d + ' 天到期。');
  a.href = 'my-vps.html'; a.textContent = '去看看 →'; p.appendChild(a);
  main.insertBefore(p, main.firstChild);
})();

// 手机导航是一行左右滑动的：把当前页那一项滑到看得见的位置。
(function () { var n = document.querySelector('.nav'), c = n && n.querySelector('[aria-current]'); if (c && n.scrollWidth > n.clientWidth) { n.scrollLeft = c.offsetLeft - n.offsetLeft - 40; } })();
// Stock tables: <div data-stock="cg,ntt,gtt"></div>
var STOCK_LABEL = { ok: '有货', low: '库存极少', out: '售罄' };
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

var holders = document.querySelectorAll('[data-stock]');
// Live stock: a public third-party restock monitor (checks the NovixLink store every few seconds).
// The daily-checked stock.json renders first; live data then overwrites the stock cells. If the monitor
// can't be reached, the daily data simply stays.
var LIVE_API = 'https://stockping.meowvps.com/v1/products?merchant=novix';
var LIVE_EVERY = 30000;
// 2026-12-24：监测中断时接口照样返回中断前的旧库存。最后检查超过 3 分钟就再问一次监测状态（避免访客电脑时间不准误判），
// 确实离线就标上 j.staleAt（最后一次查到的时间），页面不能再写「现在」。
var LIVE_STATUS = 'https://stockping.meowvps.com/v1/status', STALE_MS = 180000;
function checkStale(j) {
  var last = 0;
  (j.products || []).forEach(function (p) { var t = Date.parse(p.last_checked || ''); if (t > last) { last = t; } });
  if (!last || Date.now() - last < STALE_MS) { return j; }
  return fetch(LIVE_STATUS, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
    var m = (d.merchants || []).filter(function (x) { return x.id === 'novix'; })[0];
    if (!m || !m.online) { j.staleAt = new Date(last); }
    return j;
  }, function () { j.staleAt = new Date(last); return j; });
}
// 实时库存：3 秒内的重复请求共用同一次结果（打开页面时表格和顶部提示都要用）。
var liveReq = null, liveReqAt = 0;
// 2026-12-27：网页最前面的小脚本已经先把请求发出去了（liveEarly、sjEarly），这里直接用；没有或失败了就照常再请求一次。
// 国内直连时，等脚本下完才开始查库存，会白等 1 到 2 秒。
function early(k, url, opt) {
  var p = window[k], again = function () { return fetch(url, opt); };
  window[k] = null;
  return p ? p.then(function (r) { return r.ok ? r : again(); }, again) : again();
}
function getLive() {
  if (!liveReq || Date.now() - liveReqAt > 3000) {
    liveReqAt = Date.now();
    liveReq = early('liveEarly', LIVE_API, { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then(checkStale);
  }
  return liveReq;
}
// 2026-12-23：北京时间 13:05–14:30（最常补货的时段）前台改 10 秒一次，其他时间 30 秒。
var PEAK_EVERY = 10000, lastLivePoll = 0;
function inPeak() { var b = new Date(Date.now() + 8 * 3600000), m = b.getUTCHours() * 60 + b.getUTCMinutes(); return m >= 785 && m < 870; }
function liveTick() { if (document.visibilityState === 'hidden' || inPeak() || Date.now() - lastLivePoll >= LIVE_EVERY - 1000) { pollLive(); } }
var stockData = null, liveAt = null, liveFail = false, staleAt = null;
// 2026-12-12：六六云美西 9929 优化线路（同一个公开监测接口，line p187）是否有货；查不到就不显示六六云提示。
var c666 = false;
// 库存页的六六云提示用：9929（p666）和 NTT 新 IP（p666n）两条线路里有货的最低档 { name, price }，和查到的时间。
var p666 = null, p666n = null, p666At = null;
// 2026-12-17：官网圣诞活动（仅 Beanfield，季付 5 折、年付 4 折），北京时间 12-31 24 点后自动不再显示。
var XMAS = Date.now() < Date.parse('2026-12-31T16:00:00Z');
document.querySelectorAll('[data-until]').forEach(function (el) { if (Date.now() >= Date.parse(el.getAttribute('data-until'))) { el.hidden = true; } });
// 2026-12-27：六六云年付特价（美西 NTT，¥199/年，限量）。只在监测显示有货时出现，卖完自动消失（六六云页改成写「没货了」）；页面写 <div data-deal199="来源"></div>。
function renderDeal(p) {
  document.querySelectorAll('[data-deal199]').forEach(function (el) {
    var n = p && p.stock_qty > 0 ? '，还剩 ' + p.stock_qty + ' 台' : '';
    var on = p && p.in_stock && p.price && p.price.amount === 199;
    if (!on && el.getAttribute('data-deal199') === '666') {
      el.innerHTML = '<div class="note warn"><p><strong>¥199 年付特价现在没货了</strong>（' + hhmm(p666At) + ' 查到），下面是它当时的配置，留着对比。有人没付款时可能会放回来几台，这里每分钟左右查一次。</p>' +
        '<p>现在想买同类线路：普通款 NTT（新 IP）¥50/月，1 核 / 1GB，每月 1TB。它也没写回国优化；在国内用，先看<a href="#ping">我家的实测</a>再挑。</p>' +
        '<div class="btn-row"><a class="btn btn-primary" href="go-666.html?f=web_deal199_out&amp;p=191" rel="sponsored noopener" target="_blank">看普通款 NTT（推广链接）→</a><a class="btn btn-ghost" href="#lines">6 条线路怎么选</a></div></div>';
      return;
    }
    el.innerHTML = !on ? '' :
      '<div class="note instock"><p><strong>🟢 六六云年付特价有货：美西 NTT，¥199/年，折合 ¥16.6/月</strong>（' + hhmm(p666At) + ' 查到' + n + '）。1 核 / 1GB / 15GB，1Gbps，每月 800GB；官网写续费同价、限量 166 台。</p>' +
      '<p><strong>买前看清：不能用 48 小时退款；官网没写住宅 IP，也没写回国优化。</strong>我没买过；12-27 在我家电信宽带 ping 它的测试地址：傍晚 184ms、丢包 15%，晚上 9 点 204ms、没丢包。</p>' +
      '<div class="btn-row"><a class="btn btn-primary" href="go-666.html?f=web_deal199_' + esc(el.getAttribute('data-deal199')) + '&amp;p=225" rel="sponsored noopener" target="_blank">看 ¥199 年付（推广链接）→</a>' + (el.getAttribute('data-deal199') === '666' ? '' : '<a class="btn btn-ghost" href="666clouds.html#ping">六六云各线路实测延迟</a>') + '</div></div>';
  });
}
function poll666() {
  fetch('https://stockping.meowvps.com/v1/products?merchant=clouds666', { cache: 'no-store' })
    .then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); })
    .then(function (j) {
      if ((j.products || []).every(function (x) { return Date.now() - Date.parse(x.last_checked || 0) > 600000; })) { p666 = p666n = null; c666 = false; if (stockData) { renderStock(); } return; }
      var low = function (line) { // 这条线路有货的月付最低档
        var a = (j.products || []).filter(function (x) { return x.line === line && x.in_stock && x.price && x.price.cycle === 'month'; })
          .sort(function (a, b) { return a.price.amount - b.price.amount; })[0];
        return a ? { name: a.name.replace(/^.*?(?=\d+核)/, ''), price: a.price.text } : null;
      };
      p666 = low('p187'); p666n = low('p191');
      p666At = new Date();
      renderDeal((j.products || []).filter(function (x) { return x.id === 'clouds666:225-171'; })[0]);
      c666 = !!(p666 || p666n);
      if (stockData) { renderStock(); }
    })
    .catch(function () {});
}

function hhmm(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function staleText() { // 一律写北京时间，不跟访客电脑的时区走
  var b = new Date(staleAt.getTime() + 28800000), n = new Date(Date.now() + 28800000);
  return '北京时间 ' + (b.toISOString().slice(0, 10) === n.toISOString().slice(0, 10) ? '' : (b.getUTCMonth() + 1) + '-' + b.getUTCDate() + ' ') + ('0' + b.getUTCHours()).slice(-2) + ':' + ('0' + b.getUTCMinutes()).slice(-2);
}
// NTT、GTT 都在 15 分钟内看过官网，就不用再写「查不到」
function manualFresh() { return manualLines().filter(function (l) { return (l.id === 'ntt' || l.id === 'gtt') && Date.now() - l.at < 900000; }).length === 2; }
// 不是实时数据时，写清楚是什么时候的库存。
function asOf() { return staleAt ? staleText() + ' 最后查到时' : esc(stockData.updated) + ' 核对时'; }
// 2026-12-24：监测中断时，用站长在官网亲眼看到的结果（manual.json，站长点一次才更新一次）。只认中断以后、2 小时内的。
var manual = null, manualRang = {};
var MAN_LINES = [['ntt', 'NTT'], ['gtt', 'GTT'], ['idc', 'LAX-CUII'], ['ddos', 'LAX-IDC'], ['cg', 'CG']];
function manualLines() {
  var now = Date.now();
  return MAN_LINES.map(function (x) {
    var l = manual && manual.lines && manual.lines[x[0]], at = l ? Date.parse(l.at || '') : NaN;
    if (!(at > (staleAt ? staleAt.getTime() : now)) || at > now + 300000 || now - at > 7200000) { return null; }
    var b = new Date(at + 28800000);
    return { id: x[0], name: x[1], at: at, hm: ('0' + b.getUTCHours()).slice(-2) + ':' + ('0' + b.getUTCMinutes()).slice(-2), have: (l.in || []).filter(function (p) { return /^(Lite|Basic|Pro|Ultra)$/.test(p.t) && /^[0-9]{1,3}$/.test(p.pid); }) };
  }).filter(Boolean);
}
// 每条线路：主按钮是有货的最低档，其他档位也能直接点；价格取自价格表。
var MAN_DESC = { ntt: '住宅 IP，有大陆优化', gtt: '住宅 IP，有大陆优化', idc: '机房 IP，有大陆优化', ddos: '机房 IP，有大陆优化', cg: '住宅 IP，没有大陆优化' };
function manualHtml(src) {
  var all = manualLines(), got = all.filter(function (l) { return l.have.length; }), out = all.filter(function (l) { return !l.have.length && (l.id === 'ntt' || l.id === 'gtt'); });
  var price = function (id, t) {
    var l = stockData.lines.filter(function (x) { return x.id === id; })[0], p = l && l.plans.filter(function (x) { return x.name.split(' ')[1] === t; })[0];
    return p ? ' ' + esc(p.price) : '';
  };
  var url = function (l, p) { return 'href="go.html?f=web_' + src + '_man_' + l.id + '&amp;pid=' + p.pid + '" rel="sponsored noopener" target="_blank"'; };
  var last = got.reduce(function (a, l) { return l.at > a.at ? l : a; }, got[0]), m = last ? Math.max(0, Math.floor((Date.now() - last.at) / 60000)) : 0;
  return (got.length ? '<p><strong>👀 站长在官网看到有货：' + got.map(function (l) { return l.name; }).join('、') + '</strong>（北京时间 ' + last.hm + '，' + (m < 1 ? '刚刚' : m + ' 分钟前') + '）。不是实时，可能已经卖完，以官网为准。</p>' : '') + got.map(function (l) {
    var more = l.have.slice(1);
    return '<p><strong>' + l.name + '</strong> <span class="muted">' + MAN_DESC[l.id] + ' · ' + l.hm + ' 看到</span></p>' +
      '<div class="btn-row"><a class="btn btn-primary" ' + url(l, l.have[0]) + '>买 ' + l.name + ' ' + l.have[0].t + price(l.id, l.have[0].t) + '/月 →</a></div>' +
      (more.length ? '<p>也有货：' + more.map(function (p) { return '<a ' + url(l, p) + '>' + p.t + price(l.id, p.t) + '</a>'; }).join('、') + '</p>' : '');
  }).join('') + (got.length ? '<p class="muted">按钮和价格都是推广链接，价格是加元，你的价格不变。</p>' : '') +
    (out.length ? '<p>👀 站长在官网看过：' + out.map(function (l) { return l.name + '（北京时间 ' + l.hm + '）售罄'; }).join('，') + '。</p>' : '');
}
// 中断期间价格表也用站长看到的结果，免得顶上写有货、表里写售罄。只换看过的线路，其余原样。
function manualView(data) {
  var seen = {}; manualLines().forEach(function (l) { seen[l.id] = l; });
  return { updated: data.updated, lines: data.lines.map(function (line) {
    var l = seen[line.id]; if (!l) { return line; }
    var c = Object.assign({}, line, { seen: l.hm });
    c.plans = line.plans.map(function (p) {
      var h = l.have.filter(function (x) { return x.t === p.name.split(' ')[1]; })[0];
      return Object.assign({}, p, { stock: h ? 'low' : 'out', pid: h ? h.pid : '', change: '' });
    });
    return c;
  }) };
}
function pollManual() {
  fetch('manual.json?t=' + Math.floor(Date.now() / 10000), { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then(function (m) {
    manual = m; if (!staleAt) { return; }
    renderStock();
    var fresh = manualLines().filter(function (l) { return watched(l.id) && l.have.length && Date.now() - l.at < 600000; });
    if (!fresh.length) { return; }
    var ids = fresh.map(function (l) { return l.id; });
    document.title = '🟢 站长看到 ' + watchNames(ids) + ' 有货 · ' + baseTitle;
    if (soundOn && ids.some(function (id) { return !manualRang[id]; })) { alarm(ids); }
    ids.forEach(function (id) { manualRang[id] = 1; });
  }).catch(function () {});
}
function changeText(iso, stock) {
  if (!iso) { return ''; }
  var d = new Date(iso), now = new Date();
  var day = d.toDateString() === now.toDateString() ? '今天 ' : (d.getMonth() + 1) + '-' + d.getDate() + ' ';
  var h = Math.floor((now - d) / 3600000);
  var held = (stock !== 'out' && h >= 1) ? '，已连续有货 ' + h + ' 小时' : '';
  return (Math.abs(now - d) < 86400000 * 7) ? day + hhmm(d) + (stock === 'out' ? ' 卖完' : ' 上架') + held : '';
}
// 2026-12-23：英文价格页（Google 搜 novixlink 时出现的页面）顶部的英文「现在哪些有货」，只按实时数据。
var enNow = document.querySelectorAll('[data-stock-en]');
var EN_LINES = { ntt: 'NTT (LAX-CUPN), residential, China-optimized', gtt: 'GTT (LAX-CUPG), residential, China-optimized', cg: 'CG (LAX-BGP), residential',
  idc: 'IDC two-way (LAX-CUII), datacenter', ddos: 'LAX-IDC, datacenter', fra: 'Frankfurt (FRA-IDC), datacenter', cox: 'Cox Las Vegas, home broadband', bf: 'Beanfield Toronto, home broadband' };
function renderEn() {
  if (!enNow.length || !stockData) { return; }
  if (!liveAt) {
    var down = staleAt ? '<div class="note warn"><p><strong>Live stock is unavailable:</strong> the third-party monitor has not been able to check the store since ' + ('0' + staleAt.getUTCHours()).slice(-2) + ':' + ('0' + staleAt.getUTCMinutes()).slice(-2) + ' UTC. Please check the store directly. <a href="go.html?f=web_en_outage" rel="sponsored noopener" target="_blank">Open NovixLink (affiliate link) →</a></p></div>' : '';
    var enHm = function (l) { return new Date(l.at).toISOString().slice(11, 16) + ' UTC'; }, seenIn = staleAt ? manualLines().filter(function (l) { return l.have.length; }) : [];
    if (seenIn.length) {
      down = '<div class="note instock"><p><strong>Seen in stock on the NovixLink store</strong> by the site owner. This is a manual check, not live: the automatic monitor is down. It may have sold out since.</p><ul>' + seenIn.map(function (l) {
        return '<li><strong>' + EN_LINES[l.id] + '</strong> (' + enHm(l) + '): ' + l.have.map(function (p) { return '<a href="go.html?f=web_en_man_' + l.id + '&amp;pid=' + p.pid + '" rel="sponsored noopener" target="_blank">' + p.t + '</a>'; }).join(', ') + '</li>';
      }).join('') + '</ul><p class="muted">These are affiliate links; your price does not change.</p></div>';
    }
    enNow.forEach(function (el) { el.innerHTML = down; }); return;
  }
  var t = ('0' + liveAt.getUTCHours()).slice(-2) + ':' + ('0' + liveAt.getUTCMinutes()).slice(-2) + ' UTC';
  var inn = [], out = [];
  stockData.lines.forEach(function (l) {
    if (!EN_LINES[l.id]) { return; }
    var p = l.plans.filter(function (x) { return x.stock !== 'out'; })[0];
    if (p) { inn.push('<li><strong>' + EN_LINES[l.id] + '</strong>: in stock, from ' + esc(p.price) + ' CAD/month. <a href="go.html?f=web_en_' + esc(l.id) + (p.pid ? '&amp;pid=' + esc(p.pid) : '') + '" rel="sponsored noopener" target="_blank">Buy (affiliate link) →</a></li>'); }
    else { out.push(EN_LINES[l.id].split(',')[0]); }
  });
  var html = '<div class="note ' + (inn.length ? 'instock' : 'warn') + '"><p><strong>Live stock right now (' + t + ')</strong>, from a public third-party monitor of the NovixLink store; refreshes every ' + (inPeak() ? '10' : '30') + ' seconds. The store has the final word.</p>' +
    (inn.length ? '<ul>' + inn.join('') + '</ul>' : '<p>Every line is sold out right now.</p>') +
    (out.length ? '<p class="muted">Sold out: ' + out.join(', ') + '. On weekdays NTT and GTT usually restock around 05:10 UTC (13:10 Beijing); see <a href="' + (document.getElementById('stock') ? '#stock' : 'novixlink-prices-en.html#stock') + '">restock pattern</a>.</p>' : '') + '</div>';
  enNow.forEach(function (el) { el.innerHTML = html; });
}
// 2026-12-25：手机上线路多的库存表（库存页、选购页等），每条线路收成一行，点开看各档。
// 有大陆优化又有货的自动展开，抢货时不用多点一下；访客自己点过的，刷新库存后保持他选的状态。
var foldOpen = {}, narrow = window.matchMedia ? window.matchMedia('(max-width: 600px)') : { matches: false };
(function () { var m = /^#line-([a-z]+)$/.exec(location.hash); if (m) { foldOpen[m[1]] = true; } })();
document.addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target : null; if (!t) { return; }
  var s = t.closest('.line-fold > summary'), a = t.closest('a[href^="#line-"]');
  if (s) { foldOpen[s.parentNode.id.slice(5)] = !s.parentNode.open; }
  if (a) { var d = document.getElementById(a.getAttribute('href').slice(1)); if (d && d.tagName === 'DETAILS') { d.open = true; foldOpen[d.id.slice(5)] = true; } }
});
function foldHead(line, out) {
  var inn = line.plans.filter(function (p) { return p.stock !== 'out'; }), num = function (p) { return parseFloat(p.price.replace(/[^0-9.]/g, '')); };
  var low = (inn.length ? inn : line.plans).slice().sort(function (a, b) { return num(a) - num(b); })[0];
  var id = esc(line.id), open = foldOpen.hasOwnProperty(line.id) ? foldOpen[line.id] : !out && !!line.china;
  return '<details class="line-fold" id="line-' + id + '"' + (open ? ' open' : '') + '><summary><span class="fold-name">' + esc(line.name) + '</span>' +
    '<span class="stock ' + (out ? 'out">售罄' : 'ok">' + inn.length + ' 档有货') + '</span><span class="fold-info">' + esc(low.price) + '/月起 · ' + (line.china ? '有大陆优化' : '无大陆优化') + '</span></summary>';
}
// 2026-12-27：选购页「30 秒决定」每张卡片底部：<div data-pick="ntt:Lite,gtt:Lite">。有货给直达按钮（想要的那档卖完，就给更高的有货档），售罄给提醒。
// 只有实时数据、或中断期间站长亲眼看到的线路才写有货；其余写查不到。
var PICK_NAME = { ntt: 'NTT', gtt: 'GTT', cg: 'CG', idc: 'IDC 双程', ddos: 'IDC 高防' };
function renderPick(data) {
  document.querySelectorAll('[data-pick]').forEach(function (el) {
    if (!liveAt && !staleAt && !liveFail) { return; }
    var want = el.getAttribute('data-pick').split(',').map(function (x) {
      var a = x.split(':'), l = data.lines.filter(function (y) { return y.id === a[0]; })[0];
      if (!l) { return null; }
      var i = l.plans.map(function (p) { return p.name.split(' ')[1]; }).indexOf(a[1]);
      return { l: l, t: a[1], p: l.plans.filter(function (p, k) { return k >= i && p.stock !== 'out'; })[0], known: staleAt ? !!l.seen : !!liveAt };
    }).filter(Boolean);
    var known = want.filter(function (w) { return w.known; }), got = known.filter(function (w) { return w.p; });
    if (got.length) {
      el.innerHTML = '<p><strong>🟢 ' + (staleAt ? '站长 ' + got[0].l.seen + ' 看到有货，可能已卖完' : '现在有货') + '</strong></p><div class="btn-row">' + got.map(function (w) {
        return '<a class="btn btn-primary" href="go.html?f=web_pick_' + esc(w.l.id) + (w.p.pid ? '&amp;pid=' + esc(w.p.pid) : '') + '" rel="sponsored noopener" target="_blank">买 ' + PICK_NAME[w.l.id] + ' ' + esc(w.p.name.split(' ')[1]) + '，' + esc(w.p.price) + '/月 →</a>';
      }).join('') + '</div>' + got.filter(function (w) { return w.p.name.split(' ')[1] !== w.t; }).map(function (w) {
        return '<p class="muted">' + PICK_NAME[w.l.id] + ' ' + w.t + ' 已卖完，还有货的最低一档是 ' + esc(w.p.name.split(' ')[1]) + '。</p>';
      }).join('');
    } else if (known.length === want.length) {
      el.innerHTML = '<p><strong>🔴 ' + (staleAt ? '最近一次看到时售罄' : '现在售罄') + '</strong> · <a href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="pick_out">🔔 上架时提醒我</a></p>';
    } else {
      el.innerHTML = '<p><strong>现在查不到实时库存</strong> · <a href="go.html?f=web_pick_outage" rel="sponsored noopener" target="_blank">去官网看 →</a></p>';
    }
  });
}
function renderStock() {
  var data = stockData;
  renderEn();
  var byId = function (id) { return data.lines.filter(function (l) { return l.id === id; })[0]; };
  var lineOut = function (l) { return !l || l.plans.every(function (p) { return p.stock === 'out'; }); };
  var bfLine = byId('bf'), bfIn = bfLine && !lineOut(bfLine);
  // 2026-12-21：库存页开头直接回答「现在有没有货」（只按当前数据）。
  document.querySelectorAll('[data-stock-now]').forEach(function (el) {
    var at = liveAt ? '现在（' + hhmm(liveAt) + '）' : asOf();
    var here = [].map.call(holders, function (h) { return h.getAttribute('data-stock'); }).join(',').split(','), src = el.getAttribute('data-stock-now') || 'now';
    var short = function (l) { return esc(l.name.split(' · ')[0]); };
    var buy = function (l) {
      var p = l.plans.filter(function (x) { return x.stock !== 'out'; })[0];
      return '<a class="btn btn-primary" href="go.html?f=web_' + src + '_' + esc(l.id) + (p.pid ? '&amp;pid=' + esc(p.pid) : '') + '" rel="sponsored noopener" target="_blank">买 ' + esc(l.id.toUpperCase()) + ' ' + esc(p.name.split(' ')[1] || '') + '，' + esc(p.price) + '/月 →</a>';
    };
    // 2026-12-27：单条线路的专页（CG、IDC 双程）只回答这一条，不套用 NTT、GTT 的统计数字。
    var one = { cgpage: ['cg', 'CG', '住宅 IP，没有大陆优化。人在海外或已有加速线路的适合；在国内直连、在意晚高峰速度的，看 NTT、GTT'], idcpage: ['idc', 'IDC 双程', '机房 IP（不是住宅 IP），去程、回程都有大陆优化'] }[src];
    var names = one ? one[1] + ' ' : 'NTT、GTT ', allOut1 = one ? '售罄' : '都售罄';
    var home = one ? [byId(one[0])] : src === 'gttpage' ? [byId('gtt'), byId('ntt')] : [byId('ntt'), byId('gtt')], got = home.filter(function (l) { return !lineOut(l); });
    var others = data.lines.filter(function (l) { return home.indexOf(l) < 0 && !lineOut(l); });
    // 2026-12-25：NTT、GTT 都售罄、CG 有货时，直接给 CG 的购买按钮，并把「没有大陆优化」说在按钮前面。
    var cg = byId('cg'), cgHtml = '';
    if (!one && !got.length && !staleAt && liveAt && cg && !lineOut(cg)) {
      cgHtml = '<p><strong>不想等的话，CG 住宅 IP 现在有货。</strong>比 NTT 便宜，流量多一倍，但<strong>没有大陆优化</strong>：人在海外、或已有加速线路的适合；在国内直连、在意晚高峰速度的，还是等 NTT、GTT。<a href="novixlink-cg.html">CG 和 NTT 差在哪 →</a></p>' +
        '<div class="btn-row">' + buy(cg) + '</div><p class="muted">按钮直达该套餐购物车（推广链接，价格不变）；走这里下单算支持本站免费监控维护，买后不会装可<a href="guide.html#help">免费 1 对 1 帮装</a>。</p>';
      others = others.filter(function (l) { return l !== cg; });
    }
    var rest = others.length ? '<p>' + (got.length || cgHtml ? '另外有货：' : '现在就能买的：') + others.map(function (l) {
      return '<a href="' + (here.indexOf(l.id) > -1 ? '#line-' + esc(l.id) : l.id === 'bf' ? 'novixlink-beanfield.html' : 'novixlink-stock.html#stock') + '">' + short(l) + '</a>（' + (l.china ? '有大陆优化' : '没有大陆优化') + (l.id === 'bf' ? '，基本不能退款' + (XMAS ? '；<a href="novixlink-beanfield.html#xmas">季付 5 折到 12-31</a>' : '') : '') + '）';
    }).join('、') + '。</p>' : '';
    var bell = function (label) {
      return window.AudioContext || window.webkitAudioContext ? '<button type="button" class="btn btn-ghost" data-sound-toggle style="cursor:pointer;font:inherit;font-weight:700">' + (soundOn ? '🔊 有货响铃：已开启（点这里关闭）' : label) + '</button>' : '';
    };
    if (staleAt) {
      var pk = new Date(Date.now() + 8 * 3600000), pm = pk.getUTCHours() * 60 + pk.getUTCMinutes();
      var man = manualHtml(src), hot = man.indexOf('btn-primary') > -1;
      el.innerHTML = '<div class="note ' + (hot ? 'instock' : 'warn') + '">' + man + (manualFresh() ? '<p class="muted">自动监测暂停，这里改为人工查看官网，不是实时的。' + (pm >= 780 && pm < 870 ? '现在是常补货的时段，急着抢就直接去官网刷新。' : '') + '</p>' : hot ? '<p class="muted">自动监测暂停，上面是站长上次看官网的结果，已经过了一阵子，现在还有没有货以官网为准。</p>' : '<p><strong>⚠️ 库存监测从 ' + staleText() + ' 起中断，自动查不到现在有没有货。</strong>中断前 ' + names + (got.length ? '有货' + (one ? '' : '（' + got.map(short).join('、') + '）') + '，现在不一定还有' : allOut1 + '，之后有没有补货不知道') + '。' +
        (pm >= 780 && pm < 870 ? '<strong>现在正是常补货的时段，别等这页，直接去官网刷新。</strong>' : '急着买就直接去官网看。') + '</p>') +
        '<div class="btn-row"><a class="btn ' + (hot ? 'btn-ghost' : 'btn-primary') + '" href="go.html?f=web_' + src + '_outage" rel="sponsored noopener" target="_blank">去官网看有没有货（推广链接）→</a>' +
        '<a class="btn btn-ghost" href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="stock_now_outage">🔔 Telegram 补货提醒</a>' +
        '<button type="button" class="btn btn-ghost" data-tg-qr-open="stock_now_outage_qr" style="cursor:pointer;font:inherit;font-weight:700">📱 桌面扫码</button>' + (soundOn ? bell('') : '') + '</div>' + (soundOn ? phoneTip() + watchHtml() : '') + MAIL_TIP +
        '<p class="muted">' + (soundOn ? '中断期间，只有站长在官网看到你选的线路有货时才会响（德国线路站长不看）。' : '') + '中断期间 Telegram 频道靠站长手动看官网来推，可能晚推或漏推，别只等它。监测恢复后，这里会自动变回实时库存。</p></div>';
      return;
    }
    // 2026-12-24：有货时，说明 Lite 是不是已经卖完，并给出其他有货档位的直达链接。
    var tiers = function (l) {
      var inn = l.plans.filter(function (x) { return x.stock !== 'out'; }), tier = function (p) { return esc(p.name.split(' ')[1] || ''); };
      var gone = l.plans[0].stock === 'out', more = inn.slice(1);
      if (!gone && !more.length) { return ''; }
      return '<p><strong>' + esc(l.id.toUpperCase()) + (gone ? '：' : ' ') + '</strong>' + (gone ? tier(l.plans[0]) + ' 已卖完，' + tier(inn[0]) + ' 还在' + (more.length ? '。' : '。急着用就买这档，不急可以等 ' + tier(l.plans[0]) + ' 再上架。') : '') +
        (more.length ? '也有货：' + more.map(function (p) {
          return '<a href="go.html?f=web_' + src + '_' + esc(l.id) + '_more' + (p.pid ? '&amp;pid=' + esc(p.pid) : '') + '" rel="sponsored noopener" target="_blank">' + tier(p) + ' ' + esc(p.price) + '</a>';
        }).join('、') + '。' : '') + '</p>';
    };
    if (got.length) {
      el.innerHTML = '<div class="note instock"><p><strong>🟢 ' + at + '有货：' + (one ? one[1] : got.map(short).join('、')) + '</strong>，' + (one ? one[2] : '住宅 IP，有大陆优化') + '。快的时候几分钟就卖完，下单后马上付款。</p><div class="btn-row">' + got.map(buy).join('') + '</div>' + got.map(tiers).join('') + rest + '<p class="muted">按钮和档位直达对应套餐购物车，比自己去官网找更快（推广链接，价格不变）；走这里下单算支持本站免费监控维护，买后不会装可<a href="guide.html#help">免费 1 对 1 帮装</a>。</p><div class="btn-row">' + bell('🔈 下次补货时响铃（可选线路，点一下先试听）') + '</div>' +
        (soundOn ? phoneTip() + watchHtml() + '<p class="muted">已开启，刚才那一下就是试听，' + (phone ? '没听到就把音量调大，iPhone 再关掉静音。' : '没听到就检查电脑音量和标签页有没有静音。') + '现在已经有货的线路先不响，等它卖完、再上架时会连着响，最多 1 分钟，点一下页面就停。' + (phone ? '要走开的话，改用 Telegram 或邮件提醒。' : '别关这个页面，电脑别休眠。') + '</p>' : '') + '</div>';
      return;
    }
    var last = 0;
    home.forEach(function (l) { if (l) { l.plans.forEach(function (p) { var t = Date.parse(p.change || ''); if (t > last) { last = t; } }); } });
    var mins = last ? Math.floor((Date.now() - last) / 60000) : 9999, bj = new Date(Date.now() + 8 * 3600000), bm = bj.getUTCHours() * 60 + bj.getUTCMinutes();
    // 2026-12-24：NTT、GTT 都售罄时，一小时内又补货的天数（11-29 到 12-26，去掉 12-20、12-24，共 26 天；重算用 tools/wait_odds.py）。[北京时间分钟, 又补货天数, 当时都售罄的天数]
    var ch = [[780, 21, 22], [810, 6, 6], [840, 9, 12], [870, 4, 15], [900, 2, 17], [930, 4, 22], [960, 1, 20], [990, 2, 22], [1020, 1, 22], [1050, 1, 22]].filter(function (c) { return c[0] <= bm && bm < c[0] + 30; })[0];
    var odds = ch ? '11-29 到 12-26 有记录的 26 天里，' + Math.floor(ch[0] / 60) + ':' + (ch[0] % 60 ? '30' : '00') + ' 还都售罄的有 ' + ch[2] + ' 天，其中 ' + ch[1] + ' 天一小时内又补了货。' : '';
    // 2026-12-26：首批时间分工作日和周末（11-29 到 12-25，去掉监测中断的 12-20、12-24）：13:10 到 13:21 上架的，工作日 19 天里 18 天，周末 6 天里 4 天，另外两天是 13:41 和 14:26。
    var wd = bj.getUTCDay(), we = wd === 0 || wd === 6, weNext = wd === 5 || wd === 6;
    var WE = '有记录的 6 个周末日里，4 天在 13:10 到 13:21 上架，另外 2 天拖到 13:41 和 14:26';
    // 2026-12-26：12-16 到 12-25（8 天完整记录）NTT、GTT、CG、IDC 首批之后再上架 169 次，164 次在逢 0 逢 5 分起的一分钟内。13:20–14:20 每个点 NTT 或 GTT 有货上架的约四到五成（43/96）。
    var nm = Math.floor(bm / 5) * 5 + (bm % 5 ? 5 : 0), nt = Math.floor(nm / 60) + ':' + ('0' + nm % 60).slice(-2);
    var mark = '再上架几乎都在逢 0、逢 5 分后的一分钟内（12-16 以来 169 次里有 164 次），' + (bm % 5 ? '下一个点是 <strong>' + nt + '</strong>' : '<strong>现在 ' + nt + ' 就是一个点</strong>') + '，不是每个点都有货。';
    // 2026-12-26：刚卖完后一小时内又上架，按卖完时刻分 16 点前 39/60、16 点后 2/6（去掉 12-20、12-24；重算用 tools/after_soldout.py）
    var tip = (liveAt && mins >= 0 && mins <= 30) ? '<strong>' + (mins < 1 ? '刚刚' : mins + ' 分钟前') + '才卖完' + (bm - mins < 960
        ? '，先别走</strong>：11-29 到 12-26 的记录里，16 点前两条都卖完的有 60 次，其中 39 次一小时内又上架，每次往往只挂几分钟。' + (bm >= 780 ? mark : '') + '留在这页，它会自己刷新。'
        : '</strong>。这么晚还会不会再上说不准：11-29 到 12-26，16 点以后两条都卖完的只有 6 次，其中 2 次一小时内又上架。不用一直刷，开个提醒就行；明天 <strong>13:05</strong> 前再来守首批' + (weNext ? '（明天是周末，可能晚到 14 点多）' : '') + '。')
      : (bm >= 780 && bm < 870) ? '<strong>现在正是常补货的时段</strong>，留在这页，它会自己刷新。' + (we ? '今天是周末，上架没工作日准时：' + WE + '。' : '') + (bm >= 800 ? mark : '') + odds
      : ch ? odds + '不用一直刷，开个提醒就行；明天 <strong>13:05</strong> 前再来守首批' + (weNext ? '（明天是周末，可能晚到 14 点多）' : '') + '。'
      : we && bm < 780 ? '<strong>今天是周末，补货没工作日准时。</strong>' + WE + '。今天 <strong>13:05</strong> 前来看，没上架可以多等到 14:30。'
      : '多数日子的首批在北京时间 <strong>13:10 到 13:21</strong> 上架，' + (bm < 780 ? '今天到点再来看。' : '今天没买到，可以明天这个时间再来' + (weNext ? '（明天是周末，可能晚到 14 点多）' : '') + '。');
    if (one) {
      tip = (liveAt && mins >= 0 && mins <= 30 && bm - mins >= 780 && bm - mins < 960) ? '<strong>' + (mins < 1 ? '刚刚' : mins + ' 分钟前') + '才卖完，先别走</strong>：刚卖完后常会零星再上架。' + mark + '留在这页，它会自己刷新。'
        : (bm >= 780 && bm < 870) ? '<strong>现在正是常补货的时段</strong>，留在这页，它会自己刷新。' + (bm >= 800 ? mark : '')
        : '多数日子的首批在北京时间 <strong>13:10 到 13:21</strong> 上架，' + (bm < 780 ? '今天到点再来看。' : '不用一直刷，开个提醒，明天 <strong>13:05</strong> 前再来。');
    }
    el.innerHTML = '<div class="note warn"><p><strong>' + at + ' ' + names + allOut1 + '。</strong>' + tip + (one ? '' : '（<a href="novixlink-restock.html#chance">还要不要等？看记录</a>）') + '</p>' + cgHtml + rest +
      '<div class="btn-row"><a class="btn btn-primary" href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="stock_now_btn">🔔 免费订阅 @novixlink_restock（30 秒内推）</a>' +
      '<button type="button" class="btn btn-ghost" data-tg-qr-open="stock_now_qr" style="cursor:pointer;font:inherit;font-weight:700">📱 桌面扫码订阅</button>' +
      bell('🔈 开着本页，有货时响铃（可选线路）') +
      '<a class="btn btn-ghost" href="go.html?f=web_' + src + '_prereg" rel="sponsored noopener" target="_blank">先注册账号（推广链接）→</a></div>' + '<p class="muted">建议先点上面「先注册账号」登录好，上架时点本页直达按钮进购物车更快；价格不变，算支持本站免费监控维护，买后还送<a href="guide.html#help">免费 1 对 1 帮装</a>。</p>' + (soundOn ? phoneTip() + watchHtml() : '') + MAIL_TIP +
      (soundOn ? '<p class="muted">已开启，刚才那一下就是试听，' + (phone ? '没听到就把音量调大，iPhone 再关掉静音。' : '听不清就把音量调大。') + '选中的线路一上架会连着响，最多 1 分钟，点一下页面就停。' + (phone ? '要走开的话，改用 Telegram 或邮件提醒。' : '标签页标题也会变成「🟢 有货了」。别关这个页面，电脑别休眠；页面在后台时最多 2 分钟查一次。') + '</p>' : '') + '</div>';
  });
  // 从这里往下（提示和价格表）：中断期间换成站长看到的结果
  var viewed = staleAt && manualLines().length > 0;
  if (viewed) { data = manualView(data); }
  renderPick(data);
  var asT = viewed ? '最近一次看到' : asOf();
  // 2026-12-21：库存页：NovixLink 有大陆优化的住宅 IP 线路（NTT、GTT）都售罄、六六云有货时才显示。
  // 2026-12-28：六六云各月付款返佣一样，只按实测和库存排：电信先看 NTT 新 IP，9929 留给联通（我家电信丢包多）。
  document.querySelectorAll('[data-666-hint]').forEach(function (el) {
    el.innerHTML = ((p666 || p666n) && lineOut(byId('ntt')) && lineOut(byId('gtt'))) ?
      '<div class="note"><p><strong>NTT、GTT 都售罄了，等不到补货？</strong>另一家商家六六云的美西线路有货（' + hhmm(p666At) + ' 查到，数据来自同一个第三方监测）。支付宝付款，48 小时内不满意可退。按你家宽带挑：</p><ul>' +
      (p666n ? '<li><strong>电信，先看 NTT（新 IP）</strong>：' + esc(p666n.name) + '，' + esc(p666n.price) + '。12-27 我在家（电信）ping 它的测试 IP，傍晚丢包 5%，晚上 9 点 0%。官网没写回国优化。<a href="go-666.html?f=web_stock_666ntt&amp;p=191" rel="sponsored noopener" target="_blank">去看（推广链接）→</a></li>' : '') +
      (p666 ? '<li><strong>联通，先测 9929 优化</strong>：' + esc(p666.name) + '，' + esc(p666.price) + '。9929 是联通的线路。我家是电信，测着丢包 15% 和 23%；联通宽带我没测过。<a href="go-666.html?f=web_stock_666&amp;p=187" rel="sponsored noopener" target="_blank">去看（推广链接）→</a></li>' : '') +
      '</ul><p class="muted">官网没写它们是住宅 IP，我也没买过。下单前先自己 ping 一遍，建议先月付试用。</p>' +
      '<div class="btn-row"><a class="btn btn-ghost" href="666clouds.html#ping">6 条线路的测试 IP 和结果 →</a><a class="btn btn-ghost" href="vps-stock.html">6 家现在谁有货 →</a></div></div>' : '';
  });
  // 2026-12-15：页面主讲的线路售罄时，先列出 NovixLink 现在有货的美国住宅 IP 线路，按钮直达有货的最低档。只按当前数据。
  var altHtml = function (shown) {
    var rows = ['ntt', 'gtt', 'cg'].map(byId).filter(function (l) { return l && shown.indexOf(l) < 0 && !lineOut(l); }).map(function (l) {
      var p = l.plans.filter(function (x) { return x.stock !== 'out'; })[0];
      return '<li><strong>' + esc(l.id.toUpperCase()) + ' 线路有货</strong>：住宅 IP，' + (l.china ? '有中国大陆回程优化' : '没有中国大陆优化') + '，' + esc(p.price) + ' CAD/月起。' +
        '<a href="go.html?f=web_alt_' + esc(l.id) + (p.pid ? '&amp;pid=' + esc(p.pid) : '') + '" rel="sponsored noopener" target="_blank">去购买（推广链接）→</a></li>';
    });
    return rows.length ? '<p><strong>不想等的话，NovixLink ' + (liveAt ? '现在' : asT) + '有货的美国线路：</strong></p><ul>' + rows.join('') + '</ul>' : '';
  };
  holders.forEach(function (holder) {
    var ids = holder.getAttribute('data-stock').split(',');
    var html = '';
    if (liveAt) {
      html += '<p class="stock-live"><span class="dot"></span>实时库存 · ' + hhmm(liveAt) + ':' + ('0' + liveAt.getSeconds()).slice(-2) +
        ' 检查，' + (inPeak() ? '补货时段每 10 秒' : '每 30 秒') + '自动刷新。数据来自第三方补货监测（每几秒查一次官网），下单时以官网为准。</p>';
    } else if (staleAt) {
      html += '<p class="note warn"><strong>⚠️ 库存监测从 ' + staleText() + ' 起中断。</strong>' + (viewed ? '标了「站长看到」的线路是人工看的，其余是中断前的结果，都不是实时，' : '下面是中断前的结果，可能已经变了，现在有没有货') + '以官网为准。<a href="go.html?f=web_stock_outage" rel="sponsored noopener" target="_blank">去官网看（推广链接）→</a></p>';
    } else if (liveFail) {
      html += '<p class="muted">实时数据暂时读不到，下面是 ' + esc(data.updated) + ' 人工核对的库存。</p>';
    }
    // 2026-12-11：这一块显示的线路全部售罄时，在表格上面提示订阅补货提醒，并列出别的有货线路（只按当前数据，不猜）。
    var shown = ids.map(function (id) { return data.lines.filter(function (l) { return l.id === id.trim(); })[0]; }).filter(Boolean);
    var allOut = shown.length && shown.every(function (l) { return l.plans.every(function (p) { return p.stock === 'out'; }); });
    var keep = holder.hasAttribute('data-stock-keep');
    var alt = altHtml(keep ? shown.slice(0, 1) : shown);
    // 单条线路的专页：主讲的第一条售罄、同表的另一条有货时，也给出替代（比如 Cox 售罄、Beanfield 有货）。
    if (!allOut && alt && keep && lineOut(shown[0])) {
      html += '<div class="note warn"><p><strong>' + esc(shown[0].name.split(' · ')[0]) + (liveAt ? '现在' : ' ' + asT) + '全部售罄。</strong></p>' + alt +
        (shown[0].id === 'cox' ? '<p class="muted">注意：这几条是住宅 IP，不是家宽 IP。一定要家宽的，只能等 Cox，或者看下面的加拿大 Beanfield。</p>' : '') + '</div>';
    }
    if (allOut) {
      var others = data.lines.filter(function (l) { return shown.indexOf(l) < 0 && l.plans.some(function (p) { return p.stock !== 'out'; }); });
      html += '<div class="note warn"><p><strong>' + (liveAt ? '现在' : asT) + '这里的套餐全部售罄。</strong>美国线路最近多在北京时间 13:10 到 13:21 上架，快的几分钟就卖完，慢的能撑一两个小时（<a href="novixlink-restock.html#pattern">每天的时间表</a>）。<strong>刚卖完的话，过几分钟再刷一次</strong>，常会零星再上架（<a href="novixlink-restock.html#second-chance">记录</a>）。</p>' + alt +
        '<p>' + (alt ? '愿意等这条线路的：' : '') + '首批常常几分钟就卖完，补货时才注册来不及。<strong>先注册好 NovixLink 账号、保持登录</strong>，上架时直接下单。</p>' +
        '<div class="btn-row"><a class="btn btn-primary" href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="stock_allout_btn">🔔 订阅补货提醒（Telegram）</a>' +
        '<button type="button" class="btn btn-ghost" data-tg-qr-open="stock_allout_qr" style="cursor:pointer;font:inherit;font-weight:700">📱 桌面扫码</button>' +
        '<a class="btn btn-ghost" href="go.html?f=web_prereg" rel="sponsored noopener" target="_blank">先注册账号（推广链接）→</a>' +
        (c666 && !alt ? '<a class="btn btn-ghost" href="666clouds.html">同类有货：六六云 →</a>' : '') +
        (others.indexOf(bfLine) >= 0 ? '<a class="btn btn-ghost" href="novixlink-beanfield.html">加拿大 Beanfield 有货' + (XMAS ? '，季付 5 折' : '') + ' →</a>' : '') + '</div>' +
        (document.querySelector('[data-stock-now]') ? '' : MAIL_TIP) + '<p class="muted">Telegram 频道：首批上架和卖完后再次上架都会推送；非官方频道，点进去可能已经卖完。' +
        (others.length ? (liveAt ? ' 现在' : ' ' + asT) + '有货的其他线路：' + others.map(function (l) { return esc(l.name.split(' · ')[0]); }).join('、') + '（<a href="novixlink-stock.html#stock">全部库存</a>）。' : '') + '</p></div>';
    }
    // 2026-12-15：有货的线路排在前面（同组内保持页面写的顺序）；线路多时先给一行汇总，点线路名跳到对应表格。
    var inLines = shown.filter(function (l) { return !lineOut(l); }), outLines = shown.filter(lineOut);
    if (shown.length > 4 && inLines.length) {
      html += '<p class="note instock"><strong>' + (liveAt ? '现在' : asT) + '有货：</strong>' + inLines.map(function (l) {
        return '<a href="#line-' + esc(l.id) + '">' + esc(l.name.split(' · ')[0]) + '</a>（' + l.plans.filter(function (p) { return p.stock !== 'out'; }).length + ' 档' + (l.china ? '，有大陆优化' : '') + '）';
      }).join('、') + (outLines.length ? '。<span class="muted">其余 ' + outLines.length + ' 条线路售罄。</span>' : '。') + '</p>';
    }
    // 单条线路的专页加 data-stock-keep，按页面写的顺序，不重排。
    var fold = narrow.matches && shown.length > 4;
    if (fold) { html += '<p class="muted">点线路名，看每一档的配置、价格和库存。</p>'; }
    (holder.hasAttribute('data-stock-keep') ? shown : inLines.concat(outLines)).forEach(function (line) {
      html += fold ? foldHead(line, lineOut(line)) : '<h3 id="line-' + esc(line.id) + '">' + esc(line.name) + (line.china ? '' : ' <span class="badge">无中国大陆优化</span>') + '</h3>';
      html += '<div class="table-wrap"><table><thead><tr><th>套餐和配置</th><th>月付 CAD</th><th>库存</th></tr></thead><tbody>';
      line.plans.forEach(function (p) {
        var when = p.change ? '<br><span class="muted stock-when">' + esc(changeText(p.change, p.stock)).replace('，已连续', '<br>已连续') + '</span>' : line.seen ? '<br><span class="muted stock-when">站长 ' + line.seen + ' 看到</span>' : '';
        html += '<tr><td><strong>' + esc(p.name) + '</strong><br><span class="muted stock-spec">' + esc(p.spec) + '</span></td>' +
          '<td class="price">' + esc(p.price) + ' <span class="muted">' + esc(p.cny) + '</span></td>' +
          '<td class="stock ' + esc(p.stock) + '">' + STOCK_LABEL[p.stock] + when + '<br>' +
          // 有货时直接打开这个套餐的下单页（go.html 的 pid 参数），少找一次；售罄时还是去官网。
          (p.stock === 'out' ? '<a class="stock-go" href="go.html?f=web_stock_' + esc(line.id) + '" rel="sponsored noopener" target="_blank">预订补货 →</a>' :
            '<a class="stock-go buy" href="go.html?f=web_buy_' + esc(line.id) + (p.pid ? '&amp;pid=' + esc(p.pid) : '') + '" rel="sponsored noopener" target="_blank">去购买 →</a>') + '</td></tr>';
      });
      html += '</tbody></table></div>' + (fold ? '</details>' : '');
    });
    // 有售罄套餐时只在最后提示一次，不再每条线路重复。
    if (!allOut && shown.some(function (l) { return l.plans.some(function (p) { return p.stock === 'out'; }); })) {
      html += '<p class="muted">🔔 美西热门线常 1 分钟闪补秒空，人工刷新很难抢到：订阅 Telegram 频道 <a href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="stock_table_tip">@novixlink_restock</a>（30 秒内推送，售罄自动原地更新不刷屏，每天另发当日库存）。想抢到，先 <a href="go.html?f=web_prereg_line" rel="sponsored noopener" target="_blank">注册账号</a>（推广链接）并保持登录，「预订补货」也要登录后才能点。</p>';
    }
    holder.innerHTML = html;
  });
  if (window.__syncTgDock) { window.__syncTgDock(data, !!liveAt, !!staleAt); }
}
function applyLive(products) {
  var n = 0;
  stockData.lines.forEach(function (line) {
    var slug = (line.url || '').split('/').pop();
    line.plans.forEach(function (p) {
      var m = products.filter(function (x) { return x.line === slug && x.name.slice(-p.name.length) === p.name; })[0];
      if (!m) { return; }
      n++;
      p.stock = m.in_stock ? (m.stock_qty !== null && m.stock_qty <= 3 ? 'low' : 'ok') : 'out';
      p.change = m.last_change || '';
      p.pid = (/:([0-9]{1,3})$/.exec(m.id || '') || [])[1] || '';
      if (m.price && m.price.amount && ('$' + m.price.amount) !== p.price) { p.price = '$' + m.price.amount; p.cny = ''; }
    });
  });
  return n;
}
// 2026-12-23：很多人开着库存页等补货。选中的线路（默认 NTT、GTT）从全售罄变成有货时，把标签页标题改成「🟢 有货了」，放在后台也看得到。
// 后台时只在选中的线路有售罄、或开了响铃时查，最多 2 分钟一次（前台 30 秒，补货时段 10 秒）。
// 2026-12-23：没有 Telegram 的人也有办法：官网「预订补货」发邮件，关掉网页也能收到。
var MAIL_TIP = '<p>✉️ <strong>没有 Telegram？用官网的邮件提醒：</strong>登录 NovixLink，在售罄的套餐上点「预订补货」，通知方式选「每次补货都通知」。关掉网页也能收到，但不留货。<a href="novixlink-restock.html#email">怎么开 →</a></p>';
var baseTitle = document.title, wasOut = null, back = [], lastHiddenPoll = 0;
// 2026-12-25：响铃和标题提醒可以选线路，选择记在访客自己的浏览器里，默认 NTT、GTT。Cox 每档只挂 7 到 83 秒，提醒来不及，不放进来。
var WATCH = [['ntt', 'NTT'], ['gtt', 'GTT'], ['cg', 'CG'], ['idc', 'IDC 双程'], ['ddos', 'IDC 高防'], ['fra', '德国']], watch = ['ntt', 'gtt'];
try {
  var savedWatch = JSON.parse(localStorage.getItem('antivpn_watch') || '[]').filter(function (id) { return WATCH.some(function (w) { return w[0] === id; }); });
  if (savedWatch.length) { watch = savedWatch; }
} catch (e) {}
function watched(id) { return watch.indexOf(id) > -1; }
function watchNames(ids) { return WATCH.filter(function (w) { return ids.indexOf(w[0]) > -1; }).map(function (w) { return w[1]; }).join('、'); }
function watchHtml() {
  return '<p style="margin-bottom:8px"><strong>哪些线路上架时响？</strong>点一下选中或取消，至少留一条，下次打开还记得。</p><div class="btn-row" role="group" aria-label="选择响铃的线路">' + WATCH.map(function (w) {
    var on = watched(w[0]);
    return '<button type="button" class="btn ' + (on ? 'btn-primary' : 'btn-ghost') + '" data-watch="' + w[0] + '" aria-pressed="' + on + '" style="cursor:pointer;font:inherit;font-weight:600;padding:9px 16px;min-height:44px">' + (on ? '✓ ' : '') + w[1] + '</button>';
  }).join('') + '</div><p class="muted">CG 没有大陆优化；两条 IDC 和德国是机房 IP。Cox 一上架，每档几秒到一分多钟就卖完，提醒来不及，所以没有列。</p>';
}
// 有货响铃：浏览器要求先点一下才能出声，所以做成访客自己打开的开关（不记住，每次打开页面重新点）。
var soundOn = false, actx = null;
// 2026-12-28：手机一锁屏或切到别的 App，网页就停了，响铃不会响。开着响铃时让屏幕保持常亮（只管手机和平板；切走后会自动失效，回来再申请）。
// 浏览器没有这个功能，或者不让（比如电量太低），说明里就改成请人自己调自动锁屏。
var phone = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), awake = null, awakeOn = false, asking = false;
function keepAwake() {
  if (!phone || !soundOn || awake || asking || !navigator.wakeLock || document.visibilityState === 'hidden') { return; }
  asking = true;
  navigator.wakeLock.request('screen').then(function (s) {
    asking = false;
    if (!soundOn) { s.release(); return; }
    awake = s; s.addEventListener('release', function () { if (awake === s) { awake = null; } });
    if (!awakeOn) { awakeOn = true; renderStock(); }
  }, function () { asking = false; if (awakeOn) { awakeOn = false; renderStock(); } });
}
document.addEventListener('visibilitychange', keepAwake);
function phoneTip() {
  return !phone ? '' : '<p><strong>手机要亮着屏、停在这一页才会响。</strong>锁屏或切到别的 App，多半就不响了。' + (awakeOn ? '现在屏幕会保持常亮，比较费电，不等了就关掉响铃。' : '请先把自动锁屏关掉或调长。') + '</p>';
}
// 2026-12-28：iPhone 开静音时，网页默认出不了声；iOS 17 起可以改成照常出声。只在响的时候改，停了就改回去，免得一直占着别的 App 的音乐。别的浏览器没有这个开关，不受影响。
function loud(on) { try { if (navigator.audioSession) { navigator.audioSession.type = on ? 'playback' : 'auto'; } } catch (e) {} }
// 2026-12-23：用户反馈三声不够明显，改成闹钟式：高低音交替一组约 1 秒，每 2.5 秒一组，最多响 1 分钟，点页面任意处或按键就停。
var ringOut = null, ringTimer = null, ringBar = null;
function stopRing() {
  if (ringOut) { ringOut.disconnect(); ringOut = null; loud(false); }
  if (ringTimer) { clearTimeout(ringTimer); ringTimer = null; }
  if (ringBar) { ringBar.remove(); ringBar = null; }
  if (navigator.vibrate) { try { navigator.vibrate(0); } catch (e) {} }
}
function ring(groups) {
  if (!actx) { return; }
  stopRing(); loud(true);
  if (actx.resume) { actx.resume(); }
  var out = actx.createGain(), t = actx.currentTime + 0.05;
  out.gain.value = 0.6; out.connect(actx.destination); ringOut = out;
  for (var k = 0; k < groups; k++) {
    for (var i = 0; i < 6; i++) {
      var o = actx.createOscillator(), g = actx.createGain(), s = t + k * 2.5 + i * 0.17;
      o.type = 'square'; o.frequency.value = i % 2 ? 1319 : 988;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(1, s + 0.01); g.gain.setValueAtTime(1, s + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16);
      o.connect(g); g.connect(out); o.start(s); o.stop(s + 0.17);
    }
  }
  ringTimer = setTimeout(stopRing, groups * 2500);
}
function alarm(ids) {
  stopRing();
  ring(24);
  if (navigator.vibrate) { try { navigator.vibrate([400, 200, 400, 200, 400, 1000, 400, 200, 400, 200, 400]); } catch (e) {} }
  ringBar = document.createElement('button');
  ringBar.type = 'button';
  ringBar.textContent = '🔔 ' + watchNames(ids) + ' 有货了，点这里停止响铃';
  ringBar.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:50;margin:0 auto;max-width:480px;padding:16px;border:0;border-radius:12px;background:#15803d;color:#fff;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.3)';
  ringBar.addEventListener('click', stopRing);
  document.body.appendChild(ringBar);
}
document.addEventListener('pointerdown', function () { if (ringBar) { setTimeout(stopRing, 0); } });
document.addEventListener('keydown', function () { if (ringBar) { stopRing(); } });
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest ? e.target.closest('[data-watch]') : null;
  if (!b) { return; }
  var id = b.getAttribute('data-watch'), on = !watched(id);
  if (!on && watch.length < 2) { return; }
  watch = on ? watch.concat(id) : watch.filter(function (x) { return x !== id; });
  try { localStorage.setItem('antivpn_watch', JSON.stringify(watch)); } catch (err) {}
  if (on && window.gtag) { window.gtag('event', 'watch_' + id, { page_path: location.pathname }); }
  renderStock(); if (!staleAt && liveAt) { markTitle(); }
  var again = document.querySelector('[data-watch="' + id + '"]'); if (again) { again.focus({ preventScroll: true }); }
});
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest ? e.target.closest('[data-sound-toggle]') : null;
  if (!b) { return; }
  soundOn = !soundOn;
  if (soundOn) {
    loud(true);
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.resume) { actx.resume(); }
    ring(1); keepAwake();
  } else {
    stopRing(); awakeOn = false;
    if (awake) { awake.release(); awake = null; }
  }
  if (window.gtag) { window.gtag('event', soundOn ? 'sound_on' : 'sound_off', { page_path: location.pathname, src: phone ? 'phone' : 'pc' }); }
  renderStock();
});
function outMap() {
  var m = {}; stockData.lines.forEach(function (l) { m[l.id] = l.plans.every(function (p) { return p.stock === 'out'; }); }); return m;
}
function anyWatchedOut() { if (!stockData) { return false; } var m = outMap(); return watch.some(function (id) { return m[id]; }); }
// 每条线路各自比较：选中的线路从全部售罄变成有货，就改标题、响铃。
function markTitle() {
  var now = outMap(), fresh = wasOut ? watch.filter(function (id) { return wasOut[id] === true && now[id] === false; }) : [];
  back = back.filter(function (id) { return watched(id) && now[id] === false && fresh.indexOf(id) < 0; }).concat(fresh);
  wasOut = now;
  document.title = back.length ? '🟢 ' + watchNames(back) + ' 有货了 · ' + baseTitle : baseTitle;
  if (!back.length && ringBar) { stopRing(); }
  if (fresh.length) {
    if (soundOn) { alarm(back); }
    if (window.gtag) { window.gtag('event', 'restock_seen', { page_path: location.pathname, hidden: document.visibilityState === 'hidden' ? 1 : 0 }); }
  }
}
function pollLive() {
  if (document.visibilityState === 'hidden') {
    if (!(anyWatchedOut() || soundOn) || Date.now() - lastHiddenPoll < 120000) { return; }
    lastHiddenPoll = Date.now();
  }
  lastLivePoll = Date.now();
  getLive()
    .then(function (j) {
      if (!j.products || applyLive(j.products) < 8) { throw new Error('no match'); }
      if (j.staleAt) {
        liveAt = null; staleAt = j.staleAt;
        if (wasOut === null) { wasOut = outMap(); } back = []; // 恢复后发现有货，照样改标题、响铃
        document.title = baseTitle; renderStock(); pollManual(); return;
      }
      liveAt = new Date(); staleAt = null; liveFail = false; renderStock(); markTitle();
    })
    .catch(function () { if (!liveAt) { liveFail = true; renderStock(); } });
}
// 2026-12-27：国内不开代理连 GitHub 常丢包，stock.json 有时读不到。失败后隔 2 秒、4 秒再试；一直没回应就在第 5 秒、第 12 秒各多发一次，哪次先到用哪次。
// 三次都失败，或者 30 秒还没到，才显示「加载失败」。
function loadStock() {
  return new Promise(function (ok, bad) {
    var sent = 0, failed = 0, timers = [];
    function end(f, x) { timers.forEach(clearTimeout); f(x); }
    function go() {
      if (sent > 2) { return; }
      sent++;
      (sent > 1 ? fetch('stock.json?r=' + sent, { cache: 'no-cache' }) : early('sjEarly', 'stock.json', { cache: 'no-cache' }))
        .then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); })
        .then(function (d) { end(ok, d); }, function () { if (++failed > 2) { end(bad, new Error('stock.json')); } else { timers.push(setTimeout(go, failed * 2000)); } });
    }
    timers = [setTimeout(go, 5000), setTimeout(go, 12000), setTimeout(function () { end(bad, new Error('timeout')); }, 30000)];
    go();
  });
}
if (holders.length || enNow.length || document.querySelector('[data-stock-now]')) {
  getLive().catch(function () {}); // 先发出去，和 stock.json 同时加载，不用一个等一个
  loadStock()
    .then(function (data) {
      stockData = data;
      document.querySelectorAll('[data-stock-updated]').forEach(function (el) { el.textContent = data.updated; });
      renderStock();
      pollLive();
      poll666();
      setInterval(liveTick, PEAK_EVERY);
      setInterval(poll666, LIVE_EVERY * 4);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { pollLive(); } });
    })
    .catch(function () {
      holders.forEach(function (h) { h.innerHTML = '<p class="muted">库存数据加载失败，请直接查看 <a href="go.html?f=web_fallback" rel="sponsored noopener">NovixLink 官网</a>（推广链接）。</p>'; });
    });
} else if (document.querySelector('[data-deal199]')) { // 没有库存表的页面，只查六六云
  poll666();
  setInterval(poll666, LIVE_EVERY * 4);
}

// Visitor statistics (Google Analytics 4). Empty GA_ID = disabled.
// Only runs on the live site, so local previews are not counted.
var GA_ID = 'G-6YG5RJMF2M';
// 2026-12-21：Telegram 网页预览会把链接里的 & 多转义成 &amp;，统计前先还原，来源标记才认得全。
if (location.search.indexOf('&amp;') > -1 && history.replaceState) { history.replaceState(null, '', location.pathname + location.search.replace(/&amp;/g, '&') + location.hash); }
// 2026-12-24：自己人不计数。用 ?utm_source=selftest 或 ?notrack=1 打开过一次的浏览器，以后都不发统计（记在本机，?notrack=0 恢复）；页面和跳转照常。go.html、go-666.html 也认这个标记。
try {
  if (/[?&](?:utm_source=selftest|notrack=1)(?:&|$)/.test(location.search)) { localStorage.setItem('antivpn_notrack', '1'); }
  else if (/[?&]notrack=0(?:&|$)/.test(location.search)) { localStorage.removeItem('antivpn_notrack'); }
  if (localStorage.getItem('antivpn_notrack') === '1') { window['ga-disable-' + GA_ID] = true; }
} catch (e) {}
if (GA_ID && location.hostname === 'lab.gkismet.com') {
  var gaScript = document.createElement('script');
  gaScript.async = true;
  gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(gaScript);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  // 2026-12-24：库存页有人用程序全天每两三分钟刷新一次，占了大半浏览量。同一浏览器一天打开超过 40 页后不再记浏览，点击照记。
  var many = false;
  try {
    var day = new Date(Date.now() + 28800000).toISOString().slice(0, 10), pv = (localStorage.getItem('antivpn_pv') || '').split('|');
    var cnt = (pv[0] === day ? Number(pv[1]) || 0 : 0) + 1;
    localStorage.setItem('antivpn_pv', day + '|' + cnt); many = cnt > 40;
  } catch (e) {}
  window.gtag('config', GA_ID, many ? { send_page_view: false } : {});
  // 2026-12-27：量真实访客打开网页要几秒（从点开到脚本跑完），看国内是不是普遍慢。每个浏览器每天只记第一次；src 写成「cn_3-6s」：cn = 电脑时区是中国，x = 其他。
  window.addEventListener('load', function () {
    setTimeout(function () {
      try {
        var n = performance.getEntriesByType('navigation')[0], old = performance.timing || {}, today = new Date(Date.now() + 28800000).toISOString().slice(0, 10);
        var sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller); // 来过的人，网页经过 sw.js（可能用的是存的那份），src 末尾加 _sw，和第一次打开分开看
        var end = n && (n.domContentLoadedEventEnd || old.domContentLoadedEventEnd - old.navigationStart); // 苹果的内核里前一个是 0（12-28 实测），改用老接口的，不然一次都记不到
        if (!n || n.type !== 'navigate' || (!sw && n.transferSize === 0) || !(end > 0) || localStorage.getItem('antivpn_spd') === today) { return; }
        localStorage.setItem('antivpn_spd', today);
        var s = end / 1000, cn = /^Asia\/(Shanghai|Urumqi|Chongqing|Harbin)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
        window.gtag('event', 'open_speed', { src: (cn ? 'cn_' : 'x_') + (s < 1 ? '0-1s' : s < 3 ? '1-3s' : s < 6 ? '3-6s' : s < 10 ? '6-10s' : '10s+') + (sw ? '_sw' : ''), page_path: location.pathname });
      } catch (e) {}
    }, 0);
  });
  // 站内的购买按钮（都写明是推广链接、都在新窗口打开）：点的时候直接换成官网地址，少绕一次跳转页；aff_go 由本页发。右键、中键复制或打开的仍走 go.html。编号要和 go.html、go-666.html 保持一致。
  var AFF_TO = { novix: 'https://novixlink.com/aff.php?aff=580', zoro: 'https://my.zorocloud.com/aff.php?aff=3099', lisa: 'https://lisahost.com/aff.php?aff=17629' };
  function direct(a) {
    var m = /(?:^|\/)(go|go-666)\.html\?(.*)$/.exec(a.getAttribute('href') || ''); if (!m || a.target !== '_blank') { return; }
    var q = {}; m[2].split('&').forEach(function (x) { var i = x.indexOf('='); if (i > 0) { q[x.slice(0, i)] = x.slice(i + 1); } });
    var six = m[1] === 'go-666', to, old = a.getAttribute('href');
    if (six) { to = 'https://www.666clouds.com/shop' + (q.p === 'shop' ? '' : '/' + (/^[0-9]{2,3}$/.test(q.p || '') ? q.p : '187')) + '?aff=6059'; }
    else { to = q.m && !AFF_TO[q.m] ? '' : AFF_TO[q.m || 'novix'] + (/^[0-9]{1,3}$/.test(q.pid || '') ? '&pid=' + q.pid : ''); }
    if (!to) { return; }
    var p = { src: /^[A-Za-z0-9_-]{1,40}$/.test(q.f || '') ? q.f : 'none', transport_type: 'beacon' }; if (six) { p.merchant = '666clouds'; }
    window.gtag('event', 'aff_go', p);
    a.href = to; setTimeout(function () { a.setAttribute('href', old); }, 0);
  }
  // Count clicks on the affiliate link, including links rendered later by the stock table.
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="novixlink.com/aff.php"], a[href*="go.html"]') : null;
    if (a) { window.gtag('event', 'aff_click', { link_text: (a.textContent || '').trim().slice(0, 60), page_path: location.pathname }); }
    var go = e.target && e.target.closest ? e.target.closest('a[href*="go.html"], a[href*="go-666.html"]') : null;
    if (go && !e.defaultPrevented) { direct(go); }
  });
}

// 2026-12-27：来过的人再打开要快。sw.js 把打开过的网页、样式和脚本存一份，网络 0.8 秒没回应就先用存的，库存照样实时查。
// 等网页加载完、闲下来再注册，不和正文抢网络。第一次打开时网页还不归它管，把用到的文件报给它存好。
if ('serviceWorker' in navigator && location.hostname === 'lab.gkismet.com') {
  (function () {
    var done = false;
    function reg() {
      if (done) { return; } done = true;
      var sw = navigator.serviceWorker, first = !sw.controller;
      sw.register('/antivpn/sw.js').then(function () { return first ? sw.ready : null; }).then(function (r) {
        if (r && r.active) { r.active.postMessage({ keep: [location.href].concat(performance.getEntriesByType('resource').map(function (x) { return x.name; })) }); }
      }).catch(function () {});
    }
    window.addEventListener('load', function () { setTimeout(reg, 2000); });
    setTimeout(reg, 10000); // 有的网络下统计脚本一直加载不完，不能干等
  })();
}

// Video embeds: show a local poster first, load the YouTube player only after a click.
document.querySelectorAll('a.video-facade[data-yt]').forEach(function (a) {
  a.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) { return; }
    e.preventDefault();
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + a.getAttribute('data-yt') + '?autoplay=1';
    f.title = a.getAttribute('data-title') || '';
    f.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture';
    f.allowFullscreen = true;
    a.parentNode.replaceChild(f, a);
    if (window.gtag) { window.gtag('event', 'video_play', { video_id: f.src.split('/embed/')[1].split('?')[0], page_path: location.pathname }); }
  });
});

// 2026-12-14：NTT / GTT（有大陆优化、平时常几分钟卖完）有货时，在页面顶部显示一条提示；售罄或查不到就什么都不显示。
// Claude Code / AI 工具类页面和六六云页面不显示（这些页面不放 NovixLink 推广入口）。
(function () {
  if (/claude-code|codex|antigravity|grok|gpt-6|gemini-error|666|cheap-residential|vps-stock|my-vps|first-24h|deploy-website|404|go\.html|-en\.html/.test(location.pathname)) { return; }
  // NTT、GTT 有货的档位和价格，写成「NTT：Lite $7.99、Pro $22.99」，每档直达下单页。
  function barParts(products) {
    return [['NTT', 'nttispipvps'], ['GTT', 'us-lacup-isp']].map(function (l) {
      var on = (products || []).filter(function (p) { return p.in_stock && p.line === l[1]; }).sort(function (a, b) { return (a.price ? a.price.amount : 0) - (b.price ? b.price.amount : 0); });
      return on.length ? l[0] + '：' + on.map(function (p) {
        var pid = (/:([0-9]{1,3})$/.exec(p.id || '') || [])[1] || '', tier = (/\b(Lite|Basic|Pro|Ultra)\b/.exec(p.name || '') || [])[1] || '去看看';
        return '<a href="go.html?f=web_instock_bar' + (pid ? '&amp;pid=' + pid : '') + '" rel="sponsored noopener" target="_blank">' + tier + (p.price && p.price.amount ? ' $' + esc(p.price.amount) : '') + '</a>';
      }).join('、') : '';
    }).filter(Boolean);
  }
  function drawBar(bar, parts) {
    var hm = hhmm(new Date());
    bar.className = parts.length ? 'note instock' : 'note warn';
    bar.innerHTML = parts.length ? '🟢 <strong>' + hm + ' 有货</strong>（住宅 IP，有大陆优化，月付加元）。' + parts.join('；') + '。快的时候几分钟就卖完。<span class="muted">点档位直达购物车（推广链接，价格不变，支持本站免费监控维护，买后可<a href="guide.html#help">免费 1 对 1 帮装</a>）。</span>'
      : '<strong>NTT、GTT 已经卖完</strong>（' + hm + ' 查到），可能会零星再上架：<a href="novixlink-stock.html">看实时库存 →</a>';
  }
  var main = document.querySelector('main');
  if (!main || !window.fetch || document.querySelector('[data-stock-now]')) { return; }  // 页面开头已有实时答案块的不重复
  getLive()
    .then(function (j) {
      if (j.staleAt) {  // 监测中断：只用站长 15 分钟内在官网看到的结果，没有就不提示
        if (!staleAt) { staleAt = j.staleAt; }
        return fetch('manual.json?t=' + Math.floor(Date.now() / 10000), { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then(function (m) {
          manual = m;
          var got = manualLines().filter(function (l) { return (l.id === 'ntt' || l.id === 'gtt') && l.have.length && Date.now() - l.at < 900000; });
          if (!got.length) { return; }
          var mb = document.createElement('p');
          mb.className = 'note instock';
          mb.innerHTML = '👀 <strong>北京时间 ' + got[0].hm + '，站长在官网看到有大陆优化的 ' + got.map(function (l) { return l.name + ' ' + l.have.length + ' 档'; }).join('、') + ' 有货。</strong>不是实时，可能已经卖完，需要的可以现在去看：' +
            '<a href="go.html?f=web_instock_bar_man&amp;pid=' + got[0].have[0].pid + '" rel="sponsored noopener" target="_blank">打开下单页（推广链接）→</a>';
          main.insertBefore(mb, main.firstChild);
        });
      }
      var parts = barParts(j.products);
      if (!parts.length) {
        // 没有带大陆优化的货时，提示圣诞活动（Beanfield 自己的页面不重复提示）。
        if (XMAS && !/novixlink-beanfield|novixlink-coupon|vps-speed|hysteria|tun-mode|android/.test(location.pathname) && (j.products || []).some(function (p) { return p.line === 'beanfield-isp-vps' && p.in_stock; })) {
          var xb = document.createElement('p');
          xb.className = 'note';
          xb.innerHTML = '🎄 <strong>NovixLink 圣诞活动到 12-31：</strong>加拿大 Beanfield 家宽线路季付 5 折、年付 4 折，现在有货。没有大陆优化、基本不能退款，适合人在海外的。<a href="novixlink-beanfield.html#xmas">看活动价 →</a>';
          main.insertBefore(xb, main.firstChild);
        }
        return;
      }
      var bar = document.createElement('p');
      drawBar(bar, parts);
      main.insertBefore(bar, main.firstChild);
      // 2026-12-25：页面开着时每 30 秒再查一次。卖完就改成「卖完」，不再写着有货；查不到或监测中断就先收起来。
      setInterval(function () {
        if (document.visibilityState === 'hidden') { return; }
        getLive().then(function (n) { bar.hidden = !!n.staleAt; if (!n.staleAt) { drawBar(bar, barParts(n.products)); } }).catch(function () { bar.hidden = true; });
      }, LIVE_EVERY);
    })
    .catch(function () {});
})();

// 2026-12-25：点过购买按钮（在新窗口打开）、过一会儿又回到本站的人，在底部提示一次：NovixLink 先验货，各家都可以记到期日。12 小时内最多提示一次。
// 2026-12-29：点的是哪家、哪款记在本机（antivpn_last_buy，不上传），「我的 VPS」拿来先把表填好。
(function () {
  if (EN || /first-24h/.test(location.pathname)) { return; }
  var KEY = 'antivpn_c24_tip', left = 0, novix = true;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'), h = a ? a.getAttribute('href') : '';
    var g = /^(go|go-666)\.html\?|^https:\/\/novixlink\.com\/aff\.php/.exec(h); if (!g) { return; }
    var m = g[1] === 'go-666' ? '666' : (/[?&]m=([a-z]+)/.exec(h) || [])[1] || 'novix', p = (/[?&](?:pid|p)=(\d{1,3})(?:&|$)/.exec(h) || [])[1] || '';
    left = Date.now(); novix = m === 'novix';
    try { localStorage.setItem('antivpn_last_buy', JSON.stringify({ m: m, p: p, t: left })); } catch (err) {}
  }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !left || Date.now() - left < 60000) { return; }
    left = 0;
    try { if (Date.now() - (+localStorage.getItem(KEY) || 0) < 43200000) { return; } localStorage.setItem(KEY, Date.now()); } catch (e) { return; }
    var d = document.createElement('div'), a = document.createElement('a'), b = document.createElement('button');
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:50;max-width:560px;margin:0 auto;display:flex;align-items:center;gap:12px;padding:12px 16px;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:12px;box-shadow:0 8px 30px rgba(15,23,42,.25)';
    var s = document.createElement('span'); s.style.flex = '1';
    s.appendChild(document.createTextNode(novix ? '买到了？付款后 24 小时内先验货，不合适还来得及处理。' : '买到了？记下到期日，快到期时手机会提醒你续费。'));
    if (novix) { a.href = 'vps-first-24h.html'; a.textContent = '打开清单 →'; s.appendChild(a); s.appendChild(document.createTextNode('　')); }
    var c = document.createElement('a'); c.href = 'my-vps.html#add'; c.textContent = '记下到期日 →'; a.style.whiteSpace = c.style.whiteSpace = 'nowrap'; s.appendChild(c);
    b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', '关闭');
    b.style.cssText = 'min-width:44px;min-height:44px;font-size:22px;background:none;border:0;color:var(--muted);cursor:pointer';
    b.addEventListener('click', function () { d.remove(); });
    d.appendChild(s); d.appendChild(b); document.body.appendChild(d);
  });
})();

// 2027-01-02：TG 补货频道统一 GA4 埋点（tg_join / tg_qr_open）+ 桌面扫码弹窗 + 严格白名单轻量悬浮条。
// 严格安全红线：绝不在纯 AI 新闻 / Claude Code 教程页挂载悬浮补货条（采用显式白名单，仅限 VPS / 住宅 IP / 线路实测 / 对比页）。
(function () {
  var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  function inferTgPos(el) {
    var explicit = el.getAttribute('data-tg-pos');
    if (explicit) { return explicit; }
    if (el.closest('#vps-picker')) { return 'picker_inline'; }
    if (el.closest('[data-stock-now]')) { return 'stock_now'; }
    if (el.closest('[data-stock]')) { return 'stock_table'; }
    if (el.closest('.tg-modal')) { return 'modal_join'; }
    if (el.closest('.tg-dock')) { return 'dock_join'; }
    if (el.closest('.hero')) { return 'hero_link'; }
    return 'body_link';
  }
  function trackTg(evt, pos) {
    if (!window.gtag) { return; }
    var payload = { pos: pos || 'unknown', page: page, page_path: location.pathname };
    if (evt === 'tg_join') {
      payload.transport_type = 'beacon';
      window.gtag('event', 'tg_join', payload);
      window.gtag('event', 'tg_click', { pos: payload.pos, page: page, page_path: location.pathname });
    } else {
      window.gtag('event', evt, payload);
    }
  }

  // 全局扫码弹窗（按需懒创建，桌面端/移动端均可一键查看本地静态二维码）
  var modal = null;
  function closeModal() {
    if (modal) { modal.hidden = true; }
  }
  function openModal(pos) {
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'tg-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-label', EN ? 'Subscribe to @novixlink_restock on Telegram' : '扫码订阅 @novixlink_restock 补货频道');
      modal.innerHTML =
        '<div class="tg-modal-card">' +
          '<button type="button" class="tg-modal-close" aria-label="' + (EN ? 'Close' : '关闭') + '">×</button>' +
          '<h3 class="tg-modal-title">' + (EN ? 'Scan to Join @novixlink_restock' : '手机扫码订阅 @novixlink_restock') + '</h3>' +
          '<p class="tg-modal-sub">' + (EN
            ? 'US NTT / GTT / CG lines often sell out in 1 minute. Get free Telegram restock alerts within 30s; messages auto-edit when sold out.'
            : '美西 NTT / GTT / CG 常 1 分钟闪补秒空，人工刷不到。免费订阅 30 秒内推送，售罄自动原地更新不刷屏。') + '</p>' +
          '<div class="tg-modal-qr"><img src="assets/tg-restock-qr.svg" alt="' + (EN ? 'Telegram @novixlink_restock QR Code' : 'Telegram @novixlink_restock 补货频道二维码') + '" width="196" height="196"></div>' +
          '<div class="btn-row"><a class="btn btn-primary" href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="modal_join">' + (EN ? 'Open Telegram Directly →' : '直接打开 Telegram 频道 →') + '</a></div>' +
          '<p class="tg-modal-note">' + (EN ? 'Unofficial free channel · includes affiliate links · price unchanged.' : '免费非官方频道 · 消息含推广链接，价格不变，以官网为准。') + '</p>' +
        '</div>';
      modal.addEventListener('click', function (e) {
        if (e.target === modal || (e.target.closest && e.target.closest('.tg-modal-close'))) { closeModal(); }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modal && !modal.hidden) { closeModal(); }
      });
      document.body.appendChild(modal);
    }
    modal.hidden = false;
    trackTg('tg_qr_open', pos || 'qr_btn');
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) { return; }
    var qrBtn = t.closest('[data-tg-qr-open]');
    if (qrBtn) {
      e.preventDefault();
      openModal(qrBtn.getAttribute('data-tg-qr-open') || 'qr_btn');
      return;
    }
    var tgLink = t.closest('a[href*="t.me/novixlink_restock"]');
    if (tgLink) {
      trackTg('tg_join', inferTgPos(tgLink));
    }
  });

  // 严格显式白名单：仅在 VPS / 住宅 IP / 线路实测 / 选机对比 / 库存补货页挂载底栏悬浮提醒条
  var TG_DOCK_OK = /^(index|novixlink-stock|novixlink-restock|plans|cheap-residential-ip-vps|us-vps-line-test|novixlink-vs-666clouds|vps-speed-test|review|vps-restock-times|vps-stock|666clouds|novixlink-ntt|novixlink-gtt|novixlink-cg|novixlink-idc|novixlink-cox|novixlink-beanfield|novixlink-order|novixlink-refund|novixlink-coupon|idc-vs-residential|isp-proxy-vs-vps|cross-border-ecommerce|overseas-developer|novixlink-prices-en|review-en|us-residential-ip-vps-en|novixlink-vs-666clouds-en)\.html$/.test(page);
  if (!TG_DOCK_OK) { return; }

  var DISMISS_KEY = 'antivpn_tg_dock_dismiss', DISMISS_MS = 86400000;
  try {
    var dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_MS) { return; }
  } catch (e) {}

  var dock = document.createElement('aside');
  dock.className = 'tg-dock';
  dock.setAttribute('aria-label', EN ? 'Telegram restock alert channel' : 'Telegram 实时补货提醒');
  dock.innerHTML =
    '<div class="tg-dock-text">' +
      '<strong data-tg-dock-title>' + (EN ? '🔔 US restocks often sell out in 1 min' : '🔔 美西常 1 分钟闪补秒空，人工刷不到') + '</strong>' +
      '<span data-tg-dock-sub>' + (EN ? 'Free @novixlink_restock · 30s alerts, auto-edited on soldout' : '免费订阅 @novixlink_restock · 30 秒内推送，售罄原地更新不刷屏') + '</span>' +
    '</div>' +
    '<div class="tg-dock-acts">' +
      '<a class="tg-dock-btn tg-dock-go" href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="dock_join">' + (EN ? 'Join TG' : '订阅 TG') + '</a>' +
      '<button type="button" class="tg-dock-btn tg-dock-qr" data-tg-qr-open="dock_qr">' + (EN ? '📱 QR' : '📱 扫码') + '</button>' +
      '<button type="button" class="tg-dock-close" data-tg-dock-close aria-label="' + (EN ? 'Dismiss for 24 hours' : '24 小时内不再显示') + '">×</button>' +
    '</div>';
  dock.querySelector('[data-tg-dock-close]').addEventListener('click', function () {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
    dock.remove();
    document.body.classList.remove('has-tg-dock');
  });
  document.body.appendChild(dock);
  document.body.classList.add('has-tg-dock');

  // 实时库存联动：若有实时库存数据（renderStock 已拉取），有货时自动切换紧迫文案，售罄时保持初始闪补文案（避免无谓文字跳动）
  window.__syncTgDock = function (data, isLive, isStale) {
    if (!dock.parentNode || !isLive || isStale || !data || !data.lines) { return; }
    var usIds = ['ntt', 'gtt', 'cg'];
    var inUs = data.lines.filter(function (l) {
      return usIds.indexOf(l.id) > -1 && l.plans.some(function (p) { return p.stock !== 'out'; });
    });
    var titleEl = dock.querySelector('[data-tg-dock-title]');
    if (!titleEl) { return; }
    if (inUs.length) {
      var names = inUs.map(function (l) { return l.id.toUpperCase(); }).join('/');
      titleEl.textContent = EN
        ? ('🟢 ' + names + ' in stock now · Catch next 1-min flash restock')
        : ('🟢 ' + names + ' 刚有货！怕下次 1 分钟闪补错过？');
    } else {
      titleEl.textContent = EN
        ? '🔔 US restocks often sell out in 1 min'
        : '🔔 美西常 1 分钟闪补秒空，人工刷不到';
    }
  };
})();
