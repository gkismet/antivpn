// 2026-12-25：点选题「你现在最头疼的是什么？」。选完马上给对应的页面。
// 统计：ask_seen（题目露出来）、ask_<选项>（每个浏览器 30 天只记第一次选的）。不收文字、不收联系方式。
(function () {
  var box = document.querySelector('[data-ask]');
  if (!box) { return; }
  var KEY = 'antivpn_ask', src = box.getAttribute('data-ask');
  var OPTS = [
    ['grab', '抢不到货', '<a href="novixlink-stock.html#stock">打开实时库存页</a>，可以选线路开响铃，页面开着、屏幕亮着就会响。用 Telegram 的话，<a href="https://t.me/novixlink_restock" rel="noopener" target="_blank">@novixlink_restock</a> 会推送补货。想知道大概几点来看，见<a href="novixlink-restock.html#pattern">每天的补货时间</a>。'],
    ['choose', '不知道选哪款', '先看<a href="plans.html">套餐怎么选</a>。分不清 IP 类型，看<a href="idc-vs-residential.html">机房 IP 还是住宅 IP</a>。'],
    ['setup', '买了不会装', '跟着<a href="guide.html">搭建教程</a>一步步来。从本站链接买的 NovixLink，装不上可以<a href="guide.html#help">找我免费帮装</a>。'],
    ['region', 'IP 被识别错', '先<a href="ip-check.html">查一下自己的 IP</a>。被 Google 认成别的国家，看<a href="google-ip-region.html">怎么查、怎么处理</a>。'],
    ['slow', '晚上太慢', '先<a href="vps-speed-test.html">测一下延迟、丢包和回程</a>，晚上 9 点左右测最准。刚买不到 24 小时的，先看<a href="vps-first-24h.html">验货清单</a>，可能还来得及退款。'],
    ['price', '太贵', '看<a href="cheap-residential-ip-vps.html">便宜的住宅 IP VPS 对比</a>，还有<a href="novixlink-coupon.html">3 个能少花钱的办法</a>。'],
    ['other', '其他', '想说什么，可以在 Telegram 告诉我：<a href="https://t.me/tala_alicia" rel="noopener" target="_blank">@tala_alicia</a>。一句话就行。']
  ];
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function send(name) { if (window.gtag) { window.gtag('event', name, { ask_from: src, page_path: location.pathname }); } }
  var h = document.createElement('h2'), row = document.createElement('div'), out = document.createElement('div'), tip = document.createElement('p');
  h.textContent = '你现在最头疼的是什么？';
  row.className = 'btn-row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', h.textContent);
  out.setAttribute('aria-live', 'polite');
  tip.className = 'muted'; tip.textContent = '点一个，马上给你对应的办法。我只统计各选项被点了多少次，用来决定接下来先做什么。';
  function show(o) {
    [].forEach.call(row.children, function (b) {
      var on = b.getAttribute('data-k') === o[0];
      b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.className = 'btn ' + (on ? 'btn-primary' : 'btn-ghost');
    });
    out.innerHTML = '<p class="note">' + o[2] + '</p>';
  }
  OPTS.forEach(function (o) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn btn-ghost'; b.textContent = o[1];
    b.style.cssText = 'font:inherit;font-weight:600;padding:9px 16px;min-height:44px;cursor:pointer';
    b.setAttribute('data-k', o[0]); b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () {
      show(o);
      if (Date.now() - (load().at || 0) < 2592000000) { return; }
      try { localStorage.setItem(KEY, JSON.stringify({ k: o[0], at: Date.now() })); } catch (e) {}
      send('ask_' + o[0]);
    });
    row.appendChild(b);
  });
  [h, tip, row, out].forEach(function (x) { box.appendChild(x); });
  out.style.marginTop = '12px';
  box.hidden = false;
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); send('ask_seen'); }
    }, { threshold: 0.5 });
    io.observe(row);
  }
})();
