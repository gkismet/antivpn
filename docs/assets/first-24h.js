// 「24 小时验货清单」：填的内容只存在这台设备的浏览器里（localStorage），统计只发动作名，不发内容和结论。
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var line = $('c24-line'), paid = $('c24-paid'), over = $('c24-over'), out = $('c24-out'), left = $('c24-left'), tip = $('c24-left-tip'), msg = $('c24-msg');
  if (!line || !out) { return; }
  var KEY = 'antivpn_first24h', H = 3600000, KEYS = ['login', 'cn', 'type', 'google', 'apps', 'night'];
  var NAME = { login: '登录', cn: '国内连接', type: 'IP 类型', google: 'Google 判断的国家', apps: '常用网站', night: '晚高峰' };
  var st = { line: 'isp', paid: 0, over: false, a: {} }, started = false;
  function ev(n) { try { if (window.gtag) { window.gtag('event', n, {}); } } catch (e) {} }
  function start() { if (!started) { started = true; ev('c24_start'); } }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d || typeof d !== 'object') { return; }
      if (/^(isp|idc|fam|other)$/.test(d.line)) { st.line = d.line; }
      if (typeof d.paid === 'number' && isFinite(d.paid) && d.paid > 0 && d.paid < 8e15) { st.paid = d.paid; }
      st.over = d.over === true;
      KEYS.forEach(function (k) { var v = d.a && d.a[k]; if (v === 'ok' || v === 'bad') { st.a[k] = v; } });
    } catch (e) {}
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { say('这个浏览器不让保存（可能是无痕模式），关掉页面就要重填。'); } }
  function say(t) { msg.textContent = t; msg.hidden = !t; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function local(ms) { var d = new Date(ms); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + 'T' + two(d.getHours()) + ':' + two(d.getMinutes()); }
  function when(ms) { var d = new Date(ms); return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' + two(d.getHours()) + ':' + two(d.getMinutes()); }
  function end() { return st.paid + 24 * H; }
  // 付款之后的第一个北京时间 21:00
  function night() { var B = 8 * H, D = 24 * H, t = Math.floor((st.paid + B) / D) * D + 21 * H - B; return t > st.paid ? t : t + D; }

  function clock() {
    var now = Date.now(), ms = end() - now, cls = '', a = '', b = '';
    if (st.line === 'other') { a = ''; b = '每家的退款期限不一样，有的不退。先去商家的退款说明里看清楚，再照着下面查。'; }
    else if (!st.paid) { b = st.line === 'fam' ? '填了付款时间，这里会倒计时。' : '填了付款时间，这里会显示还剩多久能退。'; }
    else if (st.paid > now + 60000) { cls = 'warn'; a = '付款时间比现在还晚'; b = '检查一下日期是不是填错了。'; }
    else if (ms <= 0) { cls = 'bad'; a = '已经过了 24 小时'; b = '截止时间是 ' + when(end()) + '。一般退不了了，下面仍可以照着查，看该找谁处理。'; }
    else {
      var m = Math.ceil(ms / 60000), hh = Math.floor(m / 60);
      cls = ms < 3 * H ? 'warn' : 'ok';
      a = '还剩 ' + (hh ? hh + ' 小时 ' : '') + (m % 60) + ' 分钟';
      b = (st.line === 'fam' ? '家宽线路不合用不能退，但 IP 有问题要在 ' : '退款截止：') + when(end()) + (st.line === 'fam' ? ' 前发工单。' : '，以官网系统记录为准。');
    }
    if (left.textContent !== a) { left.textContent = a; }
    left.className = cls; if (tip.textContent !== b) { tip.textContent = b; }
    $('c24-cal').hidden = !(st.paid && st.paid <= now + 60000 && ms > 0 && st.line !== 'other');
    return st.line !== 'other' && st.paid ? ms <= 0 : null; // null：不知道过没过期
  }

  function result(late) {
    var need = KEYS.filter(function (k) { return !(k === 'type' && st.line === 'idc'); });
    var bad = need.filter(function (k) { return st.a[k] === 'bad'; }), todo = need.filter(function (k) { return !st.a[k]; });
    var has = function (k) { return bad.indexOf(k) > -1; };
    var cls = '', h = '', p = [], nx = st.line !== 'other';
    if (!bad.length && todo.length === need.length) { return { cls: '', html: '<p>上面 ' + need.length + ' 项选完，这里会给出建议。</p>' }; }
    if (has('login') || has('cn') || (has('type') && st.line !== 'idc')) {
      cls = 'warn'; h = '先找商家处理，别急着点退款';
      if (has('login')) { p.push('<strong>登不上：</strong>核对过 IP、端口和密码还是不行，就发工单，附上报错截图。'); }
      if (has('cn') && !has('login')) { p.push('<strong>国内连不上：</strong>' + (nx ? '开通时分到的 IP 就这样的话，可以在控制面板免费换一次，也可以发工单。' : '发工单问能不能免费换 IP。')); }
      if (has('type')) { p.push('<strong>IP 类型对不上：</strong>' + (nx ? '把 IPLense 的结果截图附在工单里。首次交付就不符合标准的，官网的处理是修复或全额退款，不扣费。' : '拿截图对照商品页写的类型，写的和给的不一样就发工单。')); }
      if (nx) { p.push(late ? '已经过了 24 小时，还是可以发工单说明情况，但官方不一定按交付问题处理。' : '<strong>要在付款后 24 小时内发。</strong>自助退款会立刻删机，先等工单结果' + (st.line === 'fam' ? '。' : has('cn') ? '。最近 24 小时内被检测为大陆不可达的 IP，本来就不能自助退款，所以工单要早点发。' : '；快到截止时间还没回复、又不想留，再决定要不要自助退款。')); }
    } else if (bad.length) {
      var can = nx && st.line !== 'fam' && !late && !st.over;
      cls = 'warn';
      h = !nx ? '不合用，看商家的退款规则' : can ? '受不了就退，还能忍就留' : '按规则一般退不了，先想办法用好';
      if (has('google')) { p.push('<strong>Google 国家不对：</strong>会影响 Google 自家的服务，比如 Gemini。' + (nx ? '整段 IP 判错的，客服说通常半个月到一个月恢复。等不了、又非用不可，' + (can ? '就退。' : '可以发工单问能不能处理。') : '先问商家处不处理。') + '<a href="google-ip-region.html#report">怎么反馈 →</a>'); }
      if (has('apps')) { p.push('<strong>有网站打不开：</strong>先确认出口 IP 是这台机器，再看报错写了什么。<a href="ai-access-denied.html#steps">按步骤排查 →</a>' + (can ? '排查完还是不行，而你买它就为了这个网站，就退。' : '')); }
      if (has('night')) { p.push('<strong>晚上卡：</strong>三条链接都试过还是慢，多半是线路问题，换 IP 帮助不大。<a href="faq.html#evening">变慢怎么办 →</a>'); }
      if (can) { p.push('退款在控制面板点「申请退款」：退到余额不扣费，退回支付宝等扣 5%。提交后机器立刻删除，先备份。' + (st.paid ? '' : '前提是付款不到 24 小时。')); }
      else if (nx) { p.push((st.line === 'fam' ? '家宽线路不合用不能退。' : st.over ? '流量超过 10GB，不符合退款条件。' : '已经过了 24 小时。') + '实在不合用，就在客户中心「取消管理」选「到期日终止」，用到期满，别选「立即取消」。'); }
    } else if (!todo.length) {
      cls = 'instock'; h = '都正常，可以留下';
      p.push('把到期日记下来，免得忘了续费被删机。<a href="my-vps.html#add">记到「我的 VPS」→</a>');
      if (nx) { p.push('第一个月建议先月付，用满一个月觉得合适，再考虑季付或年付。'); }
    } else { h = '目前没发现问题'; }
    if (todo.length) { p.push('还没查：' + todo.map(function (k) { return NAME[k]; }).join('、') + '。'); }
    return { cls: cls, html: '<p><strong>' + h + '</strong></p>' + p.map(function (x) { return '<p>' + x + '</p>'; }).join('') };
  }

  var last = '';
  function draw() {
    var late = clock(), r = result(late === true);
    document.querySelector('[data-step="type"]').hidden = st.line === 'idc';
    $('c24-type-tip').textContent = st.line === 'fam' ? '家宽要看到：ASN 名称和运营公司都是「ISP」，IP 属性是「家宽」。' : st.line === 'other' ? '和商品页写的对一下：写住宅的，就不该查出机房。' : '住宅 IP 要看到：ASN 名称和运营公司都是「ISP」，IP 属性是「住宅」或「家宽」。';
    if (last !== r.html) { last = r.html; out.innerHTML = r.html; out.className = 'note ' + r.cls; }
  }
  function fill() {
    line.value = st.line; paid.value = st.paid ? local(st.paid) : ''; over.checked = st.over;
    KEYS.forEach(function (k) { document.querySelectorAll('input[name="c24-' + k + '"]').forEach(function (i) { i.checked = st.a[k] === i.value; }); });
  }
  function changed() { start(); say(''); save(); draw(); }

  line.addEventListener('change', function () { st.line = line.value; changed(); });
  paid.addEventListener('change', function () { var t = paid.value ? new Date(paid.value).getTime() : 0; st.paid = t > 0 ? t : 0; changed(); });
  over.addEventListener('change', function () { st.over = over.checked; changed(); });
  $('c24-now').addEventListener('click', function () { st.paid = Math.floor(Date.now() / 60000) * 60000; paid.value = local(st.paid); changed(); });
  $('c24-steps').addEventListener('change', function (e) { var m = /^c24-(\w+)$/.exec(e.target.name || ''); if (m) { st.a[m[1]] = e.target.value; changed(); } });
  $('c24-reset').addEventListener('click', function () {
    var old = JSON.stringify(st); st = { line: st.line, paid: 0, over: false, a: {} }; fill(); save(); draw();
    say('已清空。'); var u = document.createElement('button'); u.type = 'button'; u.className = 'btn btn-ghost'; u.textContent = '撤销';
    u.addEventListener('click', function () { st = JSON.parse(old); fill(); say(''); save(); draw(); }); msg.appendChild(u); msg.scrollIntoView({ block: 'center' });
  });

  // 日历提醒：晚上 9 点测速、截止前 2 小时做决定
  function events() {
    var now = Date.now(), L = [], n = night(), e = end() - 2 * H;
    if (n > now && n < end()) { L.push([n, 'VPS 晚高峰测一下卡不卡', '照平时的用法用半小时，再到清单里勾选。']); }
    if (e > now) { L.push([e, 'VPS 还有 2 小时过退款期', '没查完的抓紧查，决定留还是退。截止 ' + when(end()) + '。']); }
    return L;
  }
  function esc(s) { return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,'); }
  function fold(s) { // 每行最多 75 字节
    var o = '', n = 0;
    Array.from(s).forEach(function (ch) { var c = ch.codePointAt(0), b = c < 128 ? 1 : c < 2048 ? 2 : c < 65536 ? 3 : 4; if (n + b > 73) { o += '\r\n '; n = 1; } o += ch; n += b; });
    return o;
  }
  function utc(ms) { return new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''); }
  function ics(list) {
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AntiVPN//First 24h//ZH', 'CALSCALE:GREGORIAN'];
    list.forEach(function (x) {
      L.push('BEGIN:VEVENT', 'UID:c24-' + x[0] + '-' + st.paid + '@lab.gkismet.com', 'DTSTAMP:' + utc(Date.now()), 'DTSTART:' + utc(x[0]), 'DTEND:' + utc(x[0] + H / 2), 'SUMMARY:' + esc(x[1]),
        'DESCRIPTION:' + esc(x[2] + ' https://lab.gkismet.com/antivpn/vps-first-24h.html'), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(x[1]), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }
  $('c24-cal').addEventListener('click', function () {
    var L = events();
    if (!L.length) { say('离截止不到 2 小时了，直接在这里查完吧。'); return; }
    var a = document.createElement('a'), u = URL.createObjectURL(new Blob([ics(L)], { type: 'text/calendar;charset=utf-8' }));
    a.href = u; a.download = 'vps-24h.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
    say('已生成日历文件，打开它就会加入提醒：' + L.map(function (x) { return when(x[0]) + ' ' + x[1]; }).join('；') + '。没反应的话，换系统自带浏览器再试。'); ev('c24_calendar');
  });

  load(); fill(); draw();
  setInterval(function () { if (!document.hidden) { draw(); } }, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { draw(); } });
})();
