// IP 检查：两家免费接口都由访客的浏览器直接查，本站不经手也不保存 IP。
// ipquery.io：归属地、机房 / VPN / 代理 / Tor 标记、风险分。ipwho.is：归属地、IP 类型（免费版没有风险标记）。
// WebRTC：用 Cloudflare 的公开 STUN 看 UDP 出口是不是同一个 IP。
(function () {
  var btn = document.getElementById('ipt-run'), out = document.getElementById('ipt-out');
  if (!btn || !window.fetch) { return; }
  var TYPE = { isp: ['运营商（ISP）', 'ok'], hosting: ['机房（Hosting）', 'warn'], business: ['企业', ''], education: ['教育网', ''], government: ['政府', ''] };

  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) { e.textContent = text; } if (cls) { e.className = cls; } return e; }
  function link(text, href) { var a = el('a', text); a.href = href; return a; }
  function get(url) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 10000);
    return fetch(url, { signal: c.signal, cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); })
      .then(function (d) { clearTimeout(t); return d && d.ip ? d : null; }, function () { clearTimeout(t); return null; });
  }
  function country(code, name) {
    if (!/^[A-Z]{2}$/.test(code || '')) { return name || ''; }
    try { return new Intl.DisplayNames(['zh-CN'], { type: 'region' }).of(code); } catch (e) { return name || code; }
  }
  function isPrivate(ip) { return /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|0\.|f[cd]|fe80|::1$)/i.test(ip); }
  // 返回 UDP 出口 IP 列表；查不出来时是空列表
  function webrtc() {
    return new Promise(function (resolve) {
      var P = window.RTCPeerConnection, found = [], pc, done = false;
      function end() { if (done) { return; } done = true; try { pc.close(); } catch (e) {} resolve(found); }
      if (!P) { resolve(found); return; }
      try {
        pc = new P({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
        pc.createDataChannel('x');
        pc.onicecandidate = function (ev) {
          if (!ev.candidate) { end(); return; }
          var f = (ev.candidate.candidate || '').split(' ');
          if (f[7] === 'srflx' && f[4] && !isPrivate(f[4]) && found.indexOf(f[4]) < 0) { found.push(f[4]); }
        };
        pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).catch(end);
        setTimeout(end, 5000);
      } catch (e) { end(); }
    });
  }

  function row(box, name, value, tone, src) {
    var r = el('div', null, 'ipt-row'), l = el('span', name, 'ipt-k');
    if (src) { l.appendChild(el('small', src)); }
    r.appendChild(l);
    r.appendChild(el('span', value || '没查到', 'ipt-v' + (tone ? ' ipt-tag ' + tone : '')));
    box.appendChild(r);
  }
  function card(title) { var c = el('div', null, 'ipt-card'); c.appendChild(el('h3', title)); return c; }

  function show(q, w, udp) {
    out.textContent = '';
    if (!q && !w) {
      var bad = el('p', '两家都没查到，可能是网络连不上，或者今天的免费次数用完了。可以稍后再试，或直接打开 ', 'note warn');
      bad.appendChild(link('ping0.cc', 'https://ping0.cc/')); bad.appendChild(document.createTextNode(' 查看。'));
      out.appendChild(bad); return;
    }
    var ip = (q || w).ip, loc = q && q.location || {}, risk = q && q.risk, conn = w && w.connection || {};
    var place = [country(loc.country_code || w && w.country_code, loc.country || w && w.country), loc.city || w && w.city].filter(Boolean).join(' · ');
    var asn = q && q.isp && q.isp.asn || (conn.asn ? 'AS' + conn.asn : ''), org = q && q.isp && (q.isp.isp || q.isp.org) || conn.isp || conn.org || '';
    var same = !q || !w || q.ip === w.ip, type = same ? conn.type : '';
    var marks = risk ? [['VPN', risk.is_vpn], ['代理', risk.is_proxy], ['Tor', risk.is_tor]].filter(function (x) { return x[1]; }).map(function (x) { return x[0]; }) : [];
    var dcQ = risk ? risk.is_datacenter : null, dcW = type ? type === 'hosting' : null;

    // 一句结论
    var v;
    if (marks.length) { v = ['bad', '被标成 ' + marks.join('、'), '网站更容易要求验证或拦截。这是共享出口的话，换成只有自己用的 IP 会少一个原因。']; }
    else if (risk && risk.risk_score >= 50) { v = ['warn', '风险分偏高', '没有 VPN、代理标记，但 ipquery.io 给的风险分不低。再用下面的网站核对。']; }
    else if (dcQ && dcW || dcQ && dcW === null || dcW && dcQ === null) { v = ['warn', '机房 IP', '没有查到 VPN、代理标记，但类型是机房。AI 和电商平台对机房 IP 通常更严。']; }
    else if (dcQ !== null && dcW !== null && dcQ !== dcW) { v = ['warn', '两家说法不一', '一家标成机房，一家没有。各家数据库判断不同很常见，再用下面的网站核对类型。']; }
    else if (type === 'isp' && risk) { v = ['ok', '运营商 IP，没有风险标记', '两家都没标成机房。算不算住宅 IP，再看下面 Ping0 的「IP 类型」。']; }
    else { v = ['', '没有发现问题，但信息不全', '只查到一部分，再用下面的网站核对。']; }

    var top = el('div', null, 'ipt-card ipt-top ' + v[0]);
    top.appendChild(el('div', '你现在的出口 IP', 'ipt-label'));
    top.appendChild(el('div', ip, 'ipt-ip'));
    top.appendChild(el('div', [place, org].filter(Boolean).join(' · '), 'muted'));
    top.appendChild(el('div', v[1], 'ipt-verdict'));
    top.appendChild(el('div', v[2]));
    out.appendChild(top);

    var grid = el('div', null, 'ipt-grid'), c = card('IP 属性');
    var t = TYPE[type];
    row(c, 'IP 类型', t ? t[0] : type || '', t ? t[1] : '', 'ipwho.is');
    row(c, '机房标记', risk ? (dcQ ? '是机房' : '没有标成机房') : '', risk ? (dcQ ? 'warn' : 'ok') : '', 'ipquery.io');
    row(c, '国家 / 地区', country(loc.country_code || w && w.country_code, loc.country || w && w.country));
    row(c, '城市', loc.city || w && w.city);
    row(c, 'ASN', asn);
    row(c, '运营商', org);
    grid.appendChild(c);

    c = card('风险标记（ipquery.io）');
    [['VPN', 'is_vpn'], ['代理', 'is_proxy'], ['Tor', 'is_tor']].forEach(function (x) {
      row(c, x[0], risk ? (risk[x[1]] ? '有标记' : '没有标记') : '', risk ? (risk[x[1]] ? 'bad' : 'ok') : '');
    });
    var s = risk && typeof risk.risk_score === 'number' ? Math.max(0, Math.min(100, risk.risk_score)) : null;
    row(c, '风险分（越低越好）', s === null ? '' : s + ' / 100');
    if (s !== null) {
      var bar = el('div', null, 'ipt-bar'), dot = el('i'); dot.style.left = s + '%'; bar.setAttribute('aria-hidden', 'true'); bar.appendChild(dot); c.appendChild(bar);
      var sc = el('div', null, 'ipt-scale'); sc.appendChild(el('span', '0 低风险')); sc.appendChild(el('span', '100 高风险')); c.appendChild(sc);
    }
    c.appendChild(el('p', '「没有标记」只表示这一家的库里没有记录，不等于各平台都不会拦。', 'muted'));
    grid.appendChild(c);

    c = card('浏览器泄露（WebRTC）');
    var v6 = function (x) { return x.indexOf(':') > -1; }, seen = [q && q.ip, w && w.ip].filter(Boolean);
    var hit = udp.some(function (x) { return seen.indexOf(x) > -1; });
    var diff = udp.filter(function (x) { return seen.indexOf(x) < 0 && seen.some(function (y) { return v6(x) === v6(y); }); });
    var u = diff.length ? ['和网页出口不一致', 'bad', '有流量没走你设置的线路，网站可能看到两个地址。用 v2rayN 的，可以开 TUN 模式再测。']
      : hit ? ['和网页出口一致', 'ok', '网页和 UDP 走的是同一个 IP。']
      : udp.length ? ['一个 IPv4，一个 IPv6', '', '两种地址没法直接比，看看 UDP 出口是不是你的线路。']
      : ['没有测出 UDP 出口', '', '浏览器、插件或网络挡住了 UDP，所以没有看到别的地址。'];
    row(c, '状态', u[0], u[1]);
    if (udp.length) { row(c, 'UDP 出口', udp.join('、')); }
    var up = el('p', u[2], 'muted');
    if (diff.length) { up.appendChild(link('TUN 模式怎么开 →', 'tun-mode.html')); }
    c.appendChild(up); grid.appendChild(c);
    out.appendChild(grid);

    if (!same) { out.appendChild(el('p', '两家看到的 IP 不一样（另一个是 ' + w.ip + '）。常见原因是一个走 IPv4、一个走 IPv6，或者你的代理按网站分流。IP 类型这一项因此没有合并。', 'note')); }
    if (v[1] === '机房 IP' || v[0] === 'bad') {
      var nx = el('p', '想换成只有自己用的住宅 IP：', 'note');
      nx.appendChild(link('看现在哪些有货', 'novixlink-stock.html')); nx.appendChild(document.createTextNode(' · ')); nx.appendChild(link('机房 IP 和住宅 IP 差在哪', 'idc-vs-residential.html'));
      out.appendChild(nx);
    }

    out.appendChild(el('p', '再到这几家核对同一个 IP（会打开新页面）：'));
    var box = el('div', null, 'btn-row'), e = encodeURIComponent(ip);
    [['Ping0：看是不是住宅', 'https://ping0.cc/ip/' + e], ['Scamalytics：看风险分', 'https://scamalytics.com/ip/' + e], ['ipinfo：看运营商', 'https://ipinfo.io/' + e]].forEach(function (l) {
      var k = link(l[0], l[1]); k.className = 'btn btn-ghost'; k.target = '_blank'; k.rel = 'noopener noreferrer nofollow'; box.appendChild(k);
    });
    if (navigator.clipboard) {
      var cp = el('button', '复制结果（不含 IP）', 'btn btn-ghost ipt-btn'); cp.type = 'button';
      cp.addEventListener('click', function () {
        var d = new Date(), txt = ['IP 检查 ' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), '结论：' + v[1], '位置：' + place, '运营商：' + asn + ' ' + org,
          'IP 类型（ipwho.is）：' + (t ? t[0] : type || '没查到'), '机房标记（ipquery.io）：' + (risk ? (dcQ ? '是' : '没有') : '没查到'), 'VPN / 代理 / Tor：' + (risk ? (marks.join('、') || '没有标记') : '没查到'),
          '风险分：' + (s === null ? '没查到' : s + ' / 100（越低越好）'), 'WebRTC：' + u[0]].join('\n');
        navigator.clipboard.writeText(txt).then(function () { cp.textContent = '已复制 ✓'; setTimeout(function () { cp.textContent = '复制结果（不含 IP）'; }, 1500); }, function () {});
      });
      box.appendChild(cp);
    }
    out.appendChild(box);
  }

  btn.addEventListener('click', function () {
    btn.disabled = true; btn.textContent = '正在查，几秒钟…';
    if (window.gtag) { window.gtag('event', 'ip_check_run', { page_path: location.pathname }); }
    Promise.all([get('https://api.ipquery.io/?format=json'), get('https://ipwho.is/'), webrtc()]).then(function (d) {
      show(d[0], d[1] && d[1].success !== false ? d[1] : null, d[2]);
      // 手机上结果在按钮下面看不到，查完滚过去
      var first = out.firstChild; if (first && first.scrollIntoView && first.getBoundingClientRect().top > innerHeight * 0.5) { first.style.scrollMarginTop = ((document.querySelector('header') || {}).offsetHeight || 68) + 12 + 'px'; first.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    }).catch(function () { out.textContent = '显示结果时出错了，请刷新页面再试。'; })
      .then(function () { btn.disabled = false; btn.textContent = '再查一次'; });
  });
})();
