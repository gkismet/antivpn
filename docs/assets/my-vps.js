// 「我的 VPS」：到期日只存在这台设备的浏览器里（localStorage），不上传。统计只发动作名，不发用户填的内容。
(function () {
  var box = document.getElementById('mv-list'), form = document.getElementById('mv-form');
  if (!box || !form) { return; }
  var KEY = 'antivpn_my_vps', items = [], editing = null, memOnly = false;
  var SITE = {
    'NovixLink': 'https://novixlink.com/clientarea.php', '六六云': 'https://www.666clouds.com/', 'ZoroCloud': 'https://my.zorocloud.com/clientarea.php',
    '丽萨主机': 'https://lisahost.com/clientarea.php', 'VMISS': 'https://app.vmiss.com/clientarea.php', 'ZgoVPS': 'https://clients.zgovps.com/'
  };
  var CYCLE = { 1: '月付', 3: '季付', 6: '半年付', 12: '年付' };
  var msg = document.getElementById('mv-msg');
  function ev(name, extra) { try { if (window.gtag) { window.gtag('event', name, extra || {}); } } catch (e) {} }
  function say(t) { msg.textContent = t; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function parse(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) { return null; } var d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3] ? d : null; }
  function fmt(d) { return d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate()); }
  function today() { var n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); }
  function left(it) { return Math.round((parse(it.due) - today()) / 86400000); }
  // 加月份：1-31 加一个月是 2 月最后一天；day 记住原来的日子，下次还能回到 31 号
  function addMonths(due, n, day) {
    var d = parse(due), y = d.getUTCFullYear(), m = d.getUTCMonth() + n, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return fmt(new Date(Date.UTC(y, m, Math.min(day || d.getUTCDate(), last))));
  }
  function clean(x) {
    if (!x || typeof x !== 'object' || !parse(x.due)) { return null; }
    var s = function (v, n) { return typeof v === 'string' ? v.trim().slice(0, n) : ''; }, c = CYCLE[x.cycle] ? +x.cycle : 1;
    var day = Math.floor(+x.day); if (!(day >= 1 && day <= 31)) { day = parse(x.due).getUTCDate(); }
    return { id: s(x.id, 30) || newId(), host: s(x.host, 30) || '其他', name: s(x.name, 40), due: x.due, cycle: c, day: day, price: s(x.price, 20), note: s(x.note, 80) };
  }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function load() {
    try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); items = (Array.isArray(a) ? a : []).map(clean).filter(Boolean); }
    catch (e) { items = []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(items)); memOnly = false; }
    catch (e) { memOnly = true; say('这个浏览器不让保存（可能是无痕模式），关掉页面就没了。请换普通窗口，或先点「导出」。'); }
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text != null) { e.textContent = text; } return e; }
  function btn(text, fn) { var b = el('button', 'btn btn-ghost', text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function title(it) { return it.host + (it.name ? ' · ' + it.name : ''); }

  // 日历：到期前 3 天、前 1 天上午 10 点各一条，已经过去的不加
  function reminders(it) {
    return [3, 1].map(function (n) { var d = parse(it.due); d.setUTCDate(d.getUTCDate() - n); return { n: n, day: fmt(d) }; })
      .filter(function (r) { var p = r.day.split('-'); return new Date(+p[0], p[1] - 1, +p[2], 10) > new Date(); });
  }
  function icsText(s) { return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function fold(line) { // 每行最多 75 字节，中文按 3 字节算
    var out = '', n = 0;
    Array.from(line).forEach(function (ch) { var c = ch.codePointAt(0), b = c < 128 ? 1 : c < 2048 ? 2 : c < 65536 ? 3 : 4; if (n + b > 73) { out += '\r\n '; n = 1; } out += ch; n += b; });
    return out;
  }
  function ics(it) {
    var stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AntiVPN//My VPS//ZH', 'CALSCALE:GREGORIAN'];
    reminders(it).forEach(function (r) {
      var d = r.day.replace(/-/g, '');
      L.push('BEGIN:VEVENT', 'UID:' + it.id + '-' + it.due + '-' + r.n + '@lab.gkismet.com', 'DTSTAMP:' + stamp, 'DTSTART:' + d + 'T100000', 'DTEND:' + d + 'T103000',
        'SUMMARY:' + icsText('VPS 还有 ' + r.n + ' 天到期：' + title(it)), 'DESCRIPTION:' + icsText('到期日 ' + it.due + '。记得去商家后台续费。续完在「我的 VPS」点「已续费」：https://lab.gkismet.com/antivpn/my-vps.html'),
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText('VPS 续费提醒'), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }
  function download(name, type, text) {
    var a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: type }));
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
  }
  // 快到期的 NovixLink 月付机器：算改季付、年付能省多少。只收核对过价格的套餐，[月付, 季付, 年付]，单位 CAD，和 plans.html#billing 一致
  var PLAN = [[/(NTT|CUPN).*Lite/i, 'NTT Lite', 7.99, 21.39, 74.59], [/(NTT|CUPN).*Basic/i, 'NTT Basic', 12.99, 34.69, 121.29], [/(CG|BGP).*Lite/i, 'CG Lite', 5.99, 15.99, 55.99], [/(CG|BGP).*Basic/i, 'CG Basic', 9.99, 26.69, 0]];
  function cycleTip(it, n) {
    if (it.host !== 'NovixLink' || it.cycle !== 1 || n < 0 || n > 10) { return null; }
    var p = PLAN.filter(function (x) { return x[0].test(it.name); })[0], box = el('p', 'mv-tip'), a = el('a', '', '怎么改、改之前要知道什么');
    var mine = /^\s*(?:CA?D?\s*)?\$?\s*(\d+(?:\.\d+)?)\s*(?:CAD|加元|加币)?\s*$/i.exec(it.price), pay = mine ? +mine[1] : it.price ? 0 : p && p[2], t = '用着满意的话，这次续费可以改成季付或年付，折合每月一般更便宜。';
    if (p && pay) {
      var one = function (label, months, sum) { var d = pay * months - sum; return !sum ? '' : label + '一次付 $' + sum + (d > 0.005 ? '，比按月付 ' + months + ' 个月少 $' + d.toFixed(2) : '，不比你现在的月付便宜') + '；'; };
      t = '用着满意的话，可以算一下要不要改周期（' + p[1] + '，按月付 $' + pay + ' 算，加元）：' + (one('季付', 3, p[3]) + one('年付', 12, p[4])).replace(/；$/, '。') + '付完一般不能退，金额以官网续费页为准。';
    }
    box.appendChild(document.createTextNode(t)); a.href = '#cycle'; a.addEventListener('click', function () { ev('myvps_cycle'); }); box.appendChild(a);
    return box;
  }
  function render() {
    box.textContent = '';
    items.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
    document.getElementById('mv-tools').hidden = false;
    document.getElementById('mv-export').hidden = !items.length;
    if (!items.length) { box.appendChild(el('p', 'muted', '还没有记录。先记一台，下次打开就能看到还剩几天。')); return; }
    items.forEach(function (it) {
      var n = left(it), c = el('div', 'card mv-card');
      c.appendChild(el('h3', '', title(it)));
      c.appendChild(el('p', 'mv-days ' + (n < 0 ? 'bad' : n <= 5 ? 'warn' : 'ok'), n < 0 ? '已过期 ' + -n + ' 天' : n === 0 ? '今天到期' : '还剩 ' + n + ' 天'));
      c.appendChild(el('p', 'muted', '到期 ' + it.due + ' · ' + CYCLE[it.cycle] + (it.price ? ' · ' + it.price : '') + (it.note ? ' · ' + it.note : '')));
      if (it.host === 'NovixLink' && n <= 5) { c.appendChild(el('p', 'mv-tip', '用支付宝或加密货币付的不会自动扣款，要自己去付账单。到期没付当天就暂停，官方说一般保留约 48 小时。')); }
      var tip = cycleTip(it, n); if (tip) { c.appendChild(tip); }
      var row = el('div', 'btn-row');
      if (SITE[it.host]) { var a = el('a', 'btn btn-ghost', '去官网后台续费'); a.href = SITE[it.host]; a.target = '_blank'; a.rel = 'nofollow noopener'; row.appendChild(a); }
      row.appendChild(btn('已续费', function () {
        var old = it.due; it.due = addMonths(it.due, it.cycle, it.day); save(); render(); say(title(it) + '：到期日从 ' + old + ' 改到 ' + it.due + '。日历提醒要重新加一次。'); ev('myvps_renewed');
      }));
      if (reminders(it).length) { row.appendChild(btn('加到手机日历', function () { download('vps-' + it.due + '.ics', 'text/calendar;charset=utf-8', ics(it)); say('已生成日历文件，打开它就能加入日历。没反应的话，换系统自带浏览器再试（微信、Telegram 里打开的网页常常不能下载）。'); ev('myvps_calendar'); })); }
      row.appendChild(btn('修改', function () { editing = it.id; hint.hidden = true; guess = false; fill(it); form.scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
      row.appendChild(btn('删除', function () { items = items.filter(function (x) { return x !== it; }); if (editing === it.id) { reset(); } save(); render(); say('已删除 ' + title(it) + '。');
        var u = btn('撤销', function () { items.push(it); save(); render(); say('已恢复。'); }); msg.appendChild(document.createTextNode(' ')); msg.appendChild(u); }));
      c.appendChild(row); box.appendChild(c);
    });
  }
  function fill(it) {
    var known = SITE[it.host]; form.host.value = known ? it.host : '其他'; form.other.value = known || it.host === '其他' ? '' : it.host;
    form.plan.value = it.name; form.due.value = it.due; form.cycle.value = it.cycle; form.price.value = it.price; form.note.value = it.note;
    document.getElementById('mv-submit').textContent = '保存修改'; document.getElementById('mv-cancel').hidden = false; toggleOther();
  }
  function reset() { editing = null; form.reset(); document.getElementById('mv-submit').textContent = '保存到这台设备'; document.getElementById('mv-cancel').hidden = true; toggleOther(); }
  function toggleOther() { document.getElementById('mv-other').hidden = form.host.value !== '其他'; }
  form.host.addEventListener('change', toggleOther);

  // 3 天内在本站点过购买按钮的（site.js 记在本机），先按那一款把表填好，核对一下就能存。没买就不用管。
  var BUYKEY = 'antivpn_last_buy', guess = false, hint = el('p', 'note'), TIER = ['Lite', 'Basic', 'Pro', 'Ultra'];
  var BUY = [['NTT', [34, 35, 36, 37], [7.99, 12.99, 22.99, 42.99]], ['GTT', [19, 25, 26, 27], [7.99, 12.99, 22.99, 42.99]], ['CG', [20, 6, 7, 21], [5.99, 9.99, 18.99, 33.99]],
    ['IDC 双程', [59, 60, 61, 62], [6.99, 11.99, 21.99, 41.99]], ['IDC 高防', [51, 52, 53, 54], [4.99, 7.99, 13.99, 26.99]], ['德国 IDC', [55, 56, 57, 58], [4.99, 7.99, 13.99, 26.99]],
    ['Cox', [41, 42, 43, 44], [24.99, 29.99, 45.99, 85.99]], ['Beanfield', [76, 77, 78, 79], [24.99, 29.99, 45.99, 85.99]]];
  var SIX = { 191: 'NTT 新 IP', 232: '双向 4837', 157: 'CU4837', 195: 'GTT', 187: '9929', 193: '三网 CN2 GIA' };
  hint.id = 'mv-guess'; hint.hidden = true; form.parentNode.insertBefore(hint, form);
  function forget() { guess = false; hint.hidden = true; try { localStorage.removeItem(BUYKEY); } catch (e) {} }
  function prefill() {
    var b = null; try { b = JSON.parse(localStorage.getItem(BUYKEY)); } catch (e) {}
    var host = b && { novix: 'NovixLink', '666': '六六云', zoro: 'ZoroCloud', lisa: '丽萨主机' }[b.m], age = b ? Date.now() - b.t : -1;
    if (!host || !(age >= 0 && age < 259200000)) { return; }
    var name = '', price = '', at = new Date(b.t);
    if (b.m === 'novix') { BUY.forEach(function (x) { var i = x[1].indexOf(+b.p); if (i >= 0) { name = x[0] + ' ' + TIER[i]; price = '$' + x[2][i] + ' CAD'; } }); }
    if (b.m === '666') { name = SIX[b.p] || ''; }
    // NovixLink 按美国东部时间算日子，用那边的日期，宁可早一天
    var day = b.m === 'novix' ? fmt(new Date(b.t - 18000000)) : at.getFullYear() + '-' + two(at.getMonth() + 1) + '-' + two(at.getDate());
    form.host.value = host; form.plan.value = name; form.price.value = price; form.cycle.value = 1; form.due.value = addMonths(day, 1); toggleOther(); guess = true;
    hint.textContent = '按你' + (at.toDateString() === new Date().toDateString() ? '今天' : '前两天') + '点过的 ' + host + (name ? ' ' + name : '') + '，先当月付填好了。到期日以商家后台写的为准，不对就改；没买就不用管。 ';
    hint.appendChild(btn('清空', function () { forget(); reset(); })); hint.hidden = false;
  }
  document.getElementById('mv-cancel').addEventListener('click', reset);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var old = items.filter(function (x) { return x.id === editing; })[0];
    var it = clean({ id: editing || newId(), host: form.host.value === '其他' ? form.other.value : form.host.value, name: form.plan.value, due: form.due.value, cycle: form.cycle.value, price: form.price.value, note: form.note.value, day: old && old.due === form.due.value ? old.day : 0 });
    if (!it) { say('到期日没填对。'); return; }
    items = items.filter(function (x) { return x.id !== it.id; }).concat(it);
    ev(old ? 'myvps_edit' : 'myvps_add', { count: items.length, from: guess ? 'buy_click' : 'manual' }); if (!old) { forget(); }
    say('已保存：' + title(it) + '。'); save(); reset(); render(); if (!memOnly) { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });
  document.getElementById('mv-export').addEventListener('click', function () { download('my-vps-' + fmt(today()) + '.json', 'application/json', JSON.stringify({ app: 'antivpn-my-vps', items: items }, null, 2)); say('已导出。换设备时，在那边点「导入」选这个文件。'); ev('myvps_export'); });
  document.getElementById('mv-import').addEventListener('change', function (e) {
    var f = e.target.files[0], input = e.target; if (!f) { return; }
    if (f.size > 200000) { say('文件太大，不像是从这里导出的。'); input.value = ''; return; }
    f.text().then(function (t) {
      var j = JSON.parse(t), a = (j && Array.isArray(j.items) ? j.items : []).map(clean).filter(Boolean).slice(0, 200);
      if (!a.length) { throw new Error('empty'); }
      var ids = a.map(function (x) { return x.id; });
      items = items.filter(function (x) { return ids.indexOf(x.id) < 0; }).concat(a); say('已导入 ' + a.length + ' 台。'); save(); render(); ev('myvps_import');
    }).catch(function () { say('读不出来，请选从这里导出的 .json 文件。'); }).then(function () { input.value = ''; });
  });
  // 每月查 IP：只记上次查的日期，同样只存在本机
  var IPKEY = 'antivpn_ip_checked', ipBox = document.getElementById('mv-ip');
  function ipRender() {
    var d = null; try { d = parse(localStorage.getItem(IPKEY)); } catch (e) {}
    var n = d ? Math.round((today() - d) / 86400000) : -1;
    ipBox.textContent = n < 0 ? '还没有记录。查完点一下「今天查过了」，下次就知道隔了多久。' : '上次查：' + fmt(d) + (n === 0 ? '（今天）。' : '（' + n + ' 天前）。') + (n >= 30 ? '满一个月了，可以再查一次。' : '');
  }
  document.getElementById('mv-ip-done').addEventListener('click', function () {
    var ok = true; try { localStorage.setItem(IPKEY, fmt(today())); } catch (e) { ok = false; }
    if (ok) { ipRender(); } else { ipBox.textContent = '这个浏览器不让保存（可能是无痕模式），请换普通窗口。'; } ev('myvps_ip_done');
  });
  document.getElementById('mv-ip-cal').addEventListener('click', function () {
    var d = today(); d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDate() > 28) { d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); } // 29 到 31 号不是每个月都有
    var s = fmt(d).replace(/-/g, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AntiVPN//My VPS//ZH', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:ip-monthly-' + newId() + '@lab.gkismet.com',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + s + 'T100000', 'DTEND:' + s + 'T101000', 'RRULE:FREQ=MONTHLY;COUNT=12', 'SUMMARY:' + icsText('查一次 VPS 的 IP 评分'),
      'DESCRIPTION:' + icsText('先连上自己的节点，再打开：https://lab.gkismet.com/antivpn/my-vps.html'), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText('查 IP'), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
    download('ip-check-monthly.ics', 'text/calendar;charset=utf-8', L.map(fold).join('\r\n') + '\r\n');
    ipBox.textContent = '已生成日历文件，打开它就能加入日历：从 ' + fmt(d) + ' 起每月提醒一次，共 12 次。没反应的话，换系统自带浏览器再试。'; ev('myvps_ip_calendar');
  });
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-mv-fix]'); if (a) { ev('myvps_fix', { topic: a.getAttribute('data-mv-fix') }); } });
  ipRender();
  window.addEventListener('storage', function (e) { if (e.key === KEY) { load(); render(); } });
  load(); render(); toggleOther(); prefill();
  if (items.length) { ev('myvps_return', { count: items.length }); }
})();
