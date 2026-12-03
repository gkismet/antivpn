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
    if (navigator.clipboard) { navigator.clipboard.writeText(text).then(done, function () {}); }
  });
  pre.appendChild(btn);
});

// Stock tables: <div data-stock="cg,ntt,gtt"></div>
var STOCK_LABEL = { ok: '有货', low: '库存极少', out: '售罄' };
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

var holders = document.querySelectorAll('[data-stock]');
if (holders.length) {
  fetch('stock.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      document.querySelectorAll('[data-stock-updated]').forEach(function (el) { el.textContent = data.updated; });
      holders.forEach(function (holder) {
        var ids = holder.getAttribute('data-stock').split(',');
        var html = '';
        ids.map(function (id) { return data.lines.filter(function (l) { return l.id === id.trim(); })[0]; }).filter(Boolean).forEach(function (line) {
          html += '<h3>' + esc(line.name) + (line.china ? '' : ' <span class="badge">无中国大陆优化</span>') + '</h3>';
          html += '<div class="table-wrap"><table><thead><tr><th>套餐</th><th>配置</th><th>月付（CAD）</th><th>库存</th><th></th></tr></thead><tbody>';
          line.plans.forEach(function (p) {
            html += '<tr><td><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.spec) + '</td>' +
              '<td class="price">' + esc(p.price) + ' <span class="muted">' + esc(p.cny) + '</span></td>' +
              '<td class="stock ' + esc(p.stock) + '">' + STOCK_LABEL[p.stock] + '</td>' +
              '<td><a href="' + esc(data.aff) + '" rel="sponsored noopener" target="_blank">' + (p.stock === 'out' ? '预订补货' : '去购买') + ' →</a></td></tr>';
          });
          html += '</tbody></table></div>';
          if (line.plans.some(function (p) { return p.stock === 'out'; })) {
            html += '<p class="muted">🔔 售罄的套餐补货时，会自动推送到 Telegram 频道 <a href="https://t.me/novixlink_restock" rel="noopener" target="_blank">@novixlink_restock</a>，频道每天还会发一条当日库存。</p>';
          }
        });
        holder.innerHTML = html;
      });
    })
    .catch(function () {
      holders.forEach(function (h) { h.innerHTML = '<p class="muted">库存数据加载失败，请直接查看 <a href="https://novixlink.com/aff.php?aff=580" rel="sponsored noopener">NovixLink 官网</a>。</p>'; });
    });
}

// Visitor statistics (Google Analytics 4). Empty GA_ID = disabled.
// Only runs on the live site, so local previews are not counted.
var GA_ID = 'G-6YG5RJMF2M';
if (GA_ID && location.hostname === 'lab.gkismet.com') {
  var gaScript = document.createElement('script');
  gaScript.async = true;
  gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(gaScript);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
  // Count clicks on the affiliate link, including links rendered later by the stock table.
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="novixlink.com/aff.php"]') : null;
    if (a) { window.gtag('event', 'aff_click', { link_text: (a.textContent || '').trim().slice(0, 60), page_path: location.pathname }); }
    var tg = e.target && e.target.closest ? e.target.closest('a[href*="t.me/novixlink_restock"]') : null;
    if (tg) { window.gtag('event', 'tg_click', { page_path: location.pathname }); }
  });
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
