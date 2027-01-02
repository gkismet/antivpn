/* 来过的人再打开要快（2026-12-27）。
   打开过的网页、样式、脚本和 stock.json 各存一份。网络好时照常用最新的；等 0.8 秒还没回应，就先用存的那份，同时在后台把新的存好，下次打开就是新的。
   实时库存是网页自己去监测接口查的，不经过这里。网址带 ?k= 的也不经过（推送后核对用）。
   跳转页 go.html、go-666.html、manual.json、下载的脚本和别的网站，一律不管。
   site.js、style.css 全站用同一个网址，不再带 ?v=，换页不用重新下。哪次改动必须马上生效，就全站一起加同一个 ?v=。
   要停用：把这个文件换成 tools/sw_off.js 的内容再推送，访客下次打开就会自动清掉。测试：node tools/sw_test.cjs */
var STORE = 'antivpn-1', ROOT = new URL('./', self.location).pathname, slowUntil = 0;
// 导航预载（一边启动这个程序，一边先去下网页）只在认得 addRoutes 的 Chrome 系浏览器里开。2026-12-28 实测苹果的内核（WebKit 26.4）：开了它，只要先用过存的那份，后台那份新的就不会再存，会一直看到旧网页；跳转页还会请求两次。
var PRE = /Chrome\//.test(self.navigator.userAgent) && 'InstallEvent' in self && 'addRoutes' in InstallEvent.prototype;

// 这个网址归不归我们管；归的话，存在哪个名字下（不看 utm 这些参数，只认版本号 v）。
function keyOf(u) {
  if (u.origin !== self.location.origin || u.pathname.indexOf(ROOT) !== 0 || /[?&]k=/.test(u.search)) { return ''; }
  var p = u.pathname.slice(ROOT.length), v = /[?&]v=([\w.-]+)/.exec(u.search);
  if (/^go(-666)?\.html$/.test(p)) { return ''; }
  if (/^([\w-]+\.html)?$/.test(p)) { return ROOT + (p || 'index.html'); }
  if (p === 'stock.json') { return ROOT + p; }
  return (/^assets\/[\w-]+\.(css|js)$/.test(p) || p === 'assets/tg-restock-qr.svg') ? ROOT + p + (v ? '?v=' + v[1] : '') : '';
}
function save(k, res) {
  if (!res || res.type !== 'basic' || res.redirected || (res.status !== 200 && res.status !== 404)) { return Promise.resolve(); }
  return caches.open(STORE).then(function (c) { return res.status === 404 ? c.delete(k) : c.put(k, res); });
}
// 整个文件都到了才算到。丢包时常常是开头很快、后面卡好几秒（2026-12-28 实测脚本卡过 4 秒），只看开头会跟着一起卡住。
function whole(res) { return res.clone().arrayBuffer().then(function () { return res; }); }
// 愿意等新的多久（毫秒）：存的越旧越愿意等；刚发现网络慢，这一分钟内就不等了。网页超过 7 天、stock.json（里面有价格）超过 2 天，先等 10 秒，实在连不上才用旧的。
function patience(k, old) {
  var days = (Date.now() - Date.parse(old.headers.get('date') || '2000-01-01')) / 864e5;
  if (days > (/stock\.json$/.test(k) ? 2 : 7)) { return 10000; }
  return Date.now() < slowUntil ? 0 : days > 3 ? 2500 : 800;
}

self.addEventListener('install', function (e) {
  self.skipWaiting();
  // 新浏览器：打开跳转页时根本不用启动这个程序，一点不耽误。老浏览器不认这句就算了，下面也不会管它。
  try { if (e.addRoutes) { e.waitUntil(e.addRoutes(['go.html', 'go-666.html'].map(function (f) { return { condition: { urlPattern: { pathname: ROOT + f } }, source: 'network' }; })).catch(function () {})); } } catch (x) {}
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return /^antivpn-/.test(k) && k !== STORE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { var n = self.registration.navigationPreload; return n && (PRE ? n.enable() : n.disable()); }).catch(function () {}));
});
// 第一次打开时网页还不归这里管，由网页把自己用到的文件报过来存好（多半直接取浏览器刚下好的，不再走网络）。
self.addEventListener('message', function (e) {
  var list = e.data && e.data.keep;
  if (!Array.isArray(list)) { return; }
  e.waitUntil(Promise.all(list.map(function (s) {
    var u, k = '';
    try { u = new URL(s, self.location); k = keyOf(u); } catch (x) {}
    return k ? fetch(u.href, { cache: 'force-cache' }).then(function (r) { return save(k, r); }).catch(function () {}) : 0;
  })));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, k = req.method === 'GET' ? keyOf(new URL(req.url)) : '', page = req.mode === 'navigate', saving;
  if (!k || (/\.html$/.test(k) && !page)) { return; }
  function again() { return fetch(req); }
  var net = (page && PRE && e.preloadResponse ? e.preloadResponse.then(function (r) { return r || again(); }, again) : again())
    .then(function (res) { saving = save(k, res.clone()); return res; });
  e.waitUntil(net.then(function () { return saving; }).catch(function () {}));
  e.respondWith(caches.open(STORE).then(function (c) { return c.match(k); }).catch(function () {}).then(function (old) {
    if (!old) { return net; }
    return new Promise(function (ok) {
      var t = setTimeout(function () { slowUntil = Date.now() + 60000; ok(old); }, patience(k, old));
      net.then(whole).then(function (res) { clearTimeout(t); ok(res.status >= 500 ? old : res); }, function () { clearTimeout(t); ok(old); });
    });
  }));
});
