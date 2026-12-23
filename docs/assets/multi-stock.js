// 多商家实时库存（vps-stock.html、cheap-residential-ip-vps.html）：读公开监测接口，前台每分钟一次。
// 监测中断时接口仍会返回旧数据，所以按 last_checked 判断：超过 30 分钟没检查，就显示「查不到」。
(function () {
  var els = [].slice.call(document.querySelectorAll('.cmp-stock[data-pid]'));
  if (!els.length || !window.fetch) { return; }
  var API = 'https://stockping.meowvps.com/v1/products?merchant=', EVERY = 60000, STALE = 30 * 60000;
  var NAME = { novix: 'NovixLink', clouds666: '六六云', zoro: 'ZoroCloud', zgovps: 'ZgoVPS', lisahost: '丽萨主机', vmiss: 'VMISS' };
  var root = document.getElementById('ms'), now = document.getElementById('ms-now'), live = document.getElementById('cmp-live');
  var state = {}, last = 0, ids = [];
  els.forEach(function (el) { var m = el.getAttribute('data-pid').split(':')[0]; if (ids.indexOf(m) < 0) { ids.push(m); } });
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function bj(ts, day) { var d = new Date(ts + 8 * 3600000), t = two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()); return day ? two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate()) + ' ' + t : t; }
  function set(el, cls, text) { el.className = 'cmp-stock' + cls; el.textContent = text; var tr = el.closest('tr'); if (tr) { tr.classList.toggle('is-off', cls !== ''); } }
  function apply(m) {
    var s = state[m];
    els.forEach(function (el) {
      var id = el.getAttribute('data-pid');
      if (id.split(':')[0] !== m) { return; }
      if (s.fail) { set(el, ' unk', '查不到（接口没响应）'); return; }
      var p = s.map[id], ts = p ? Date.parse(p.last_checked) : 0;
      if (!p) { set(el, ' unk', '监测里没有这款了，去官网看'); return; }
      if (!ts || Date.now() - ts > STALE) { set(el, ' unk', '查不到（监测 ' + (ts ? bj(ts, true) + ' 起' : '') + '中断）'); return; }
      set(el, p.in_stock ? '' : ' out', p.in_stock ? '现在有货' : '现在售罄');
      var cell = el.closest('tr').querySelector('[data-price]'), t = p.price && p.price.text;
      if (cell && t && t !== cell.getAttribute('data-price')) { cell.setAttribute('data-price', t); cell.textContent = t; }
    });
  }
  function summary() {
    var ok = els.filter(function (el) { return el.className === 'cmp-stock'; });
    var bad = ids.filter(function (m) { return els.some(function (el) { return el.getAttribute('data-pid').split(':')[0] === m && / unk/.test(el.className); }); });
    var badText = bad.length ? bad.map(function (m) { return NAME[m] || m; }).join('、') + ' 有套餐暂时查不到库存。' : '';
    if (live) { live.textContent = '库存是 ' + bj(Date.now()) + ' 刚查的（公开监测接口），下单时以官网为准。' + badText; }
    if (!now) { return; }
    now.textContent = '';
    var b = document.createElement('strong');
    b.textContent = ok.length ? '现在有货 ' + ok.length + ' 款（北京时间 ' + bj(Date.now()) + ' 查）' : '这 ' + els.length + ' 款现在都没查到有货（北京时间 ' + bj(Date.now()) + '）';
    now.appendChild(b);
    var us = ok.filter(function (el) { return el.closest('#us'); });
    if (us.length) {
      us.sort(function (a, c) { return a.closest('tr').getAttribute('data-cny') - c.closest('tr').getAttribute('data-cny'); });
      now.appendChild(document.createTextNode('。美国有货里最便宜的：'));
      us.slice(0, 3).forEach(function (el, i) {
        var tr = el.closest('tr'), a = document.createElement('a'), src = tr.querySelector('.stock-go');
        a.href = src.href; a.rel = src.rel; a.target = '_blank';
        a.textContent = tr.querySelector('strong').textContent + '（' + tr.querySelector('[data-price]').getAttribute('data-price') + (src.rel.indexOf('sponsored') > -1 ? '，推广链接' : '') + '）';
        if (i) { now.appendChild(document.createTextNode('、')); }
        now.appendChild(a);
      });
      now.appendChild(document.createTextNode('。'));
    }
    if (badText) { now.appendChild(document.createTextNode(' ' + badText)); }
    now.appendChild(document.createTextNode(' 每分钟自动更新，下单时以官网为准。'));
  }
  function poll() {
    last = Date.now();
    Promise.all(ids.map(function (m) {
      return fetch(API + m, { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); })
        .then(function (j) { var map = {}; (j.products || []).forEach(function (p) { map[p.id] = p; }); state[m] = { map: map }; })
        .catch(function () { state[m] = { fail: true }; })
        .then(function () { apply(m); });
    })).then(summary);
  }
  poll();
  setInterval(function () { if (document.visibilityState !== 'hidden' && Date.now() - last >= EVERY - 1000) { poll(); } }, 10000);
  var f = document.getElementById('ms-filter');
  if (f) { f.addEventListener('click', function () { var on = root.classList.toggle('ms-only'); f.setAttribute('aria-pressed', on ? 'true' : 'false'); f.textContent = on ? '显示全部' : '只看有货的'; }); }
})();
