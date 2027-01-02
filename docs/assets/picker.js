// 10 秒 3 步选机向导（零外部依赖，支持中文默认与 data-lang="en" 英文）：
// 按宽带环境 / 核心诉求 / 月付预算给出唯一首选 + 实时库存 + 断货双兜底。
// 全部价格、延迟、丢包与官网 IP 口径均溯源站内已核实实测记录（2026-12-31），不虚构数字、不把非住宅线写成住宅 IP。
(function () {
  var mounts = [].slice.call(document.querySelectorAll('[data-vps-picker]'));
  if (!mounts.length) { return; }

  var API_NOVIX = 'https://stockping.meowvps.com/v1/products?merchant=novix';
  var API_666 = 'https://stockping.meowvps.com/v1/products?merchant=clouds666';
  var STALE_MS = 10 * 60000;

  var STEPS_ZH = [
    {
      key: 'isp',
      label: '① 你家宽带环境',
      opts: [
        ['ct', '电信'],
        ['cu', '联通'],
        ['cm', '移动'],
        ['os', '海外或中转']
      ]
    },
    {
      key: 'need',
      label: '② 核心诉求',
      opts: [
        ['res', '必须官方写明美国住宅 IP'],
        ['lowloss', '晚高峰尽量不丢包优先'],
        ['budget', '预算低够用即可']
      ]
    },
    {
      key: 'budget',
      label: '③ 月付预算',
      opts: [
        ['low', '¥25–¥45'],
        ['mid', '¥45–¥60'],
        ['high', '¥60+']
      ]
    }
  ];

  var STEPS_EN = [
    {
      key: 'isp',
      label: '1. Your network / location',
      opts: [
        ['os', 'Outside China / Relay'],
        ['ct', 'China Telecom'],
        ['cu', 'China Unicom'],
        ['cm', 'China Mobile']
      ]
    },
    {
      key: 'need',
      label: '2. Top priority',
      opts: [
        ['res', 'Officially labeled US Residential IP'],
        ['lowloss', 'Lowest evening packet loss'],
        ['budget', 'Lowest monthly cost']
      ]
    },
    {
      key: 'budget',
      label: '3. Monthly budget',
      opts: [
        ['low', '$4–$6.5 (~¥25–¥45)'],
        ['mid', '$6.5–$8.5 (~¥45–¥60)'],
        ['high', '$8.5+ (~¥60+)']
      ]
    }
  ];

  // 站内已核实套餐字典（中文，2026-12 官网与 47 轮 / 10 次实测口径）
  var PLANS_ZH = {
    novix_cg_lite: {
      merchant: 'novix',
      line: 'cg',
      pid: '20',
      liveId: 'novix:20',
      name: 'NovixLink · CG Lite（美国洛杉矶）',
      price: '$5.99 CAD/月（约 ¥30）',
      spec: '1 核 / 768MB / 10GB · 1Gbps · 1TB/月',
      ipClaim: '官网写明「美国住宅 IP（双 ISP）」，条款以 IPLense 快速模式首次交付为准；无中国大陆优化。',
      refund: '24 小时内且 ≤10GB 可自助退（退余额不扣，原路退扣 5%）',
      go: function (src) { return 'go.html?f=picker_' + src + '_cg_lite&pid=20'; },
      btn: '去官网看 CG Lite（约 ¥30/月）→',
      detail: 'novixlink-cg.html'
    },
    novix_cg_basic: {
      merchant: 'novix',
      line: 'cg',
      pid: '6',
      liveId: 'novix:6',
      name: 'NovixLink · CG Basic（美国洛杉矶）',
      price: '$9.99 CAD/月（约 ¥50）',
      spec: '1 核 / 1GB / 10GB · 1.25Gbps · 2TB/月',
      ipClaim: '官网写明「美国住宅 IP（双 ISP）」，条款以 IPLense 快速模式首次交付为准；无中国大陆优化。',
      refund: '24 小时内且 ≤10GB 可自助退（退余额不扣，原路退扣 5%）',
      go: function (src) { return 'go.html?f=picker_' + src + '_cg_basic&pid=6'; },
      btn: '去官网看 CG Basic（约 ¥50/月）→',
      detail: 'novixlink-cg.html'
    },
    novix_ntt_lite: {
      merchant: 'novix',
      line: 'ntt',
      pid: '34',
      liveId: 'novix:34',
      altLiveId: 'novix:19',
      name: 'NovixLink · NTT Lite（同价可抢 GTT Lite）',
      price: '$7.99 CAD/月（约 ¥40）',
      spec: '1 核 / 768MB / 10GB · 100Mbps · 500GB/月 · 回程 9929 / CMIN2',
      ipClaim: '官网写明「美国住宅 IP（双 ISP）」，条款以 IPLense 快速模式首次交付为准（不保证第三方平台判定或解锁）。',
      refund: '24 小时内且 ≤10GB 可自助退（退余额不扣，原路退扣 5%）',
      go: function (src) { return 'go.html?f=picker_' + src + '_ntt_lite&pid=34'; },
      btn: '去官网看 NTT Lite（约 ¥40/月）→',
      detail: 'novixlink-ntt.html'
    },
    novix_ntt_basic: {
      merchant: 'novix',
      line: 'ntt',
      pid: '35',
      liveId: 'novix:35',
      altLiveId: 'novix:25',
      name: 'NovixLink · NTT Basic（同价可抢 GTT Basic）',
      price: '$12.99 CAD/月（约 ¥65）',
      spec: '1 核 / 1GB / 10GB · 125Mbps · 1TB/月 · 回程 9929 / CMIN2',
      ipClaim: '官网写明「美国住宅 IP（双 ISP）」，条款以 IPLense 快速模式首次交付为准（不保证第三方平台判定或解锁）。',
      refund: '24 小时内且 ≤10GB 可自助退（退余额不扣，原路退扣 5%）',
      go: function (src) { return 'go.html?f=picker_' + src + '_ntt_basic&pid=35'; },
      btn: '去官网看 NTT Basic（约 ¥65/月）→',
      detail: 'novixlink-ntt.html'
    },
    novix_idc_lite: {
      merchant: 'novix',
      line: 'idc',
      pid: '59',
      liveId: 'novix:59',
      name: 'NovixLink · IDC 双程 Lite（LAX-CUII）',
      price: '$6.99 CAD/月（约 ¥35）',
      spec: '1 核 / 768MB / 10GB · 200Mbps · 500GB/月 · 去程回程双程优化',
      ipClaim: '官网写明是「机房 IP（非住宅 IP）」，只追求低价双程优化、不要求住宅 IP 时可选。',
      refund: '24 小时内且 ≤10GB 可自助退（退余额不扣，原路退扣 5%）',
      go: function (src) { return 'go.html?f=picker_' + src + '_idc_lite&pid=59'; },
      btn: '去官网看 IDC 双程 Lite（约 ¥35/月）→',
      detail: 'novixlink-idc.html'
    },
    c666_ntt: {
      merchant: 'clouds666',
      p: '191',
      liveId: 'clouds666:191-96',
      name: '六六云 · 美西 NTT（新 IP，1C1G）',
      price: '¥50/月（支付宝）',
      spec: '1 核 / 1GB / 15GB · 1Gbps · 1TB/月',
      ipClaim: '官网写「原生 IP 双 ISP」，未写住宅 IP（非住宅 IP 口径，作者未购买、未测交付 IP）。',
      refund: '普通月付商品页写 48 小时内不满意可退（年付特价不适用）',
      go: function (src) { return 'go-666.html?f=picker_' + src + '_666_ntt&p=191'; },
      btn: '去六六云看 NTT 新 IP（¥50/月）→',
      detail: '666clouds.html'
    },
    c666_9929: {
      merchant: 'clouds666',
      p: '187',
      liveId: 'clouds666:187-88',
      name: '六六云 · 美西 9929 优化（1C1G）',
      price: '¥55/月（支付宝）',
      spec: '1 核 / 1GB / 15GB · 200Mbps · 1TB/月 · 联通 9929 优化',
      ipClaim: '官网写「原生 IP 双 ISP」，未写住宅 IP（非住宅 IP 口径，作者未购买、未测交付 IP）。',
      refund: '普通月付商品页写 48 小时内不满意可退（年付特价不适用）',
      go: function (src) { return 'go-666.html?f=picker_' + src + '_666_9929&p=187'; },
      btn: '去六六云看 9929 优化（¥55/月）→',
      detail: '666clouds.html'
    },
    c666_gia: {
      merchant: 'clouds666',
      p: '193',
      liveId: 'clouds666:193-60',
      name: '六六云 · 三网 CN2 GIA（2C2G 现货稳 / 1C1G 多 0 点补）',
      price: '¥110/月（2C2G，1C1G ¥55 常售罄）',
      spec: '2 核 / 2GB / 30GB · 300Mbps · 1.6TB/月 · 三网 CN2 GIA',
      ipClaim: '官网明确写明「不保证 ISP 属性」（非住宅 IP，作者未购买）。',
      refund: '普通月付商品页写 48 小时内不满意可退（年付特价不适用）',
      go: function (src) { return 'go-666.html?f=picker_' + src + '_666_gia&p=193'; },
      btn: '去六六云看三网 CN2 GIA →',
      detail: '666clouds.html'
    }
  };

  // Verified English plan catalog (synced with Dec 2026 store pages & 47-round / 10-run tests)
  var PLANS_EN = {
    novix_cg_lite: {
      merchant: 'novix',
      line: 'cg',
      pid: '20',
      liveId: 'novix:20',
      name: 'NovixLink · CG Lite (Los Angeles)',
      price: '$5.99 CAD/mo (~$4.2 USD)',
      spec: '1 vCPU / 768 MB / 10 GB · 1 Gbps · 1 TB/mo',
      ipClaim: 'Explicitly labeled "US Residential IP (Dual-ISP)" on store page; delivery standard is first IPLense quick-mode check; no mainland China route optimization.',
      refund: 'Self-service refund within 24h & <=10 GB (0% fee to balance, 5% to original method)',
      go: function (src) { return 'go.html?f=picker_' + src + '_cg_lite&pid=20'; },
      btn: 'View CG Lite ($5.99 CAD/mo) →',
      detail: 'novixlink-prices-en.html'
    },
    novix_cg_basic: {
      merchant: 'novix',
      line: 'cg',
      pid: '6',
      liveId: 'novix:6',
      name: 'NovixLink · CG Basic (Los Angeles)',
      price: '$9.99 CAD/mo (~$7.0 USD)',
      spec: '1 vCPU / 1 GB / 10 GB · 1.25 Gbps · 2 TB/mo',
      ipClaim: 'Explicitly labeled "US Residential IP (Dual-ISP)" on store page; delivery standard is first IPLense quick-mode check; no mainland China route optimization.',
      refund: 'Self-service refund within 24h & <=10 GB (0% fee to balance, 5% to original method)',
      go: function (src) { return 'go.html?f=picker_' + src + '_cg_basic&pid=6'; },
      btn: 'View CG Basic ($9.99 CAD/mo) →',
      detail: 'novixlink-prices-en.html'
    },
    novix_ntt_lite: {
      merchant: 'novix',
      line: 'ntt',
      pid: '34',
      liveId: 'novix:34',
      altLiveId: 'novix:19',
      name: 'NovixLink · NTT Lite (or same-price GTT Lite)',
      price: '$7.99 CAD/mo (~$5.6 USD)',
      spec: '1 vCPU / 768 MB / 10 GB · 100 Mbps · 500 GB/mo · Return AS9929 / CMIN2',
      ipClaim: 'Explicitly labeled "US Residential IP (Dual-ISP)" on store page; delivery standard is first IPLense quick-mode check (no third-party platform unlock guarantee).',
      refund: 'Self-service refund within 24h & <=10 GB (0% fee to balance, 5% to original method)',
      go: function (src) { return 'go.html?f=picker_' + src + '_ntt_lite&pid=34'; },
      btn: 'View NTT Lite ($7.99 CAD/mo) →',
      detail: 'review-en.html'
    },
    novix_ntt_basic: {
      merchant: 'novix',
      line: 'ntt',
      pid: '35',
      liveId: 'novix:35',
      altLiveId: 'novix:25',
      name: 'NovixLink · NTT Basic (or same-price GTT Basic)',
      price: '$12.99 CAD/mo (~$9.1 USD)',
      spec: '1 vCPU / 1 GB / 10 GB · 125 Mbps · 1 TB/mo · Return AS9929 / CMIN2',
      ipClaim: 'Explicitly labeled "US Residential IP (Dual-ISP)" on store page; delivery standard is first IPLense quick-mode check (no third-party platform unlock guarantee).',
      refund: 'Self-service refund within 24h & <=10 GB (0% fee to balance, 5% to original method)',
      go: function (src) { return 'go.html?f=picker_' + src + '_ntt_basic&pid=35'; },
      btn: 'View NTT Basic ($12.99 CAD/mo) →',
      detail: 'review-en.html'
    },
    novix_idc_lite: {
      merchant: 'novix',
      line: 'idc',
      pid: '59',
      liveId: 'novix:59',
      name: 'NovixLink · IDC Two-Way Lite (LAX-CUII)',
      price: '$6.99 CAD/mo (~$4.9 USD)',
      spec: '1 vCPU / 768 MB / 10 GB · 200 Mbps · 500 GB/mo · Two-way China optimization',
      ipClaim: 'Officially labeled Datacenter IP (NOT residential). Pick only when you want budget two-way China routing without a residential IP.',
      refund: 'Self-service refund within 24h & <=10 GB (0% fee to balance, 5% to original method)',
      go: function (src) { return 'go.html?f=picker_' + src + '_idc_lite&pid=59'; },
      btn: 'View IDC Two-Way Lite ($6.99 CAD/mo) →',
      detail: 'novixlink-prices-en.html'
    },
    c666_ntt: {
      merchant: 'clouds666',
      p: '191',
      liveId: 'clouds666:191-96',
      name: '666Clouds · US NTT (New IP, 1C/1G)',
      price: '¥50 CNY/mo (~$6.9 USD, Alipay)',
      spec: '1 vCPU / 1 GB / 15 GB · 1 Gbps · 1 TB/mo',
      ipClaim: 'Store page says "Native Dual-ISP" — NOT labeled as a residential IP (author has not purchased or tested delivered IPs).',
      refund: 'Regular monthly product page states 48-hour refund window (promotional annual deals excluded)',
      go: function (src) { return 'go-666.html?f=picker_' + src + '_666_ntt&p=191'; },
      btn: 'View 666Clouds NTT New IP (¥50/mo) →',
      detail: 'novixlink-vs-666clouds-en.html'
    },
    c666_9929: {
      merchant: 'clouds666',
      p: '187',
      liveId: 'clouds666:187-88',
      name: '666Clouds · US 9929 (1C/1G)',
      price: '¥55 CNY/mo (~$7.6 USD, Alipay)',
      spec: '1 vCPU / 1 GB / 15 GB · 200 Mbps · 1 TB/mo · China Unicom AS9929',
      ipClaim: 'Store page says "Native Dual-ISP" — NOT labeled as a residential IP (author has not purchased or tested delivered IPs).',
      refund: 'Regular monthly product page states 48-hour refund window (promotional annual deals excluded)',
      go: function (src) { return 'go-666.html?f=picker_' + src + '_666_9929&p=187'; },
      btn: 'View 666Clouds 9929 (¥55/mo) →',
      detail: 'novixlink-vs-666clouds-en.html'
    },
    c666_gia: {
      merchant: 'clouds666',
      p: '193',
      liveId: 'clouds666:193-60',
      name: '666Clouds · 3-Carrier CN2 GIA (2C/2G steady / 1C/1G restocks ~16:00 UTC)',
      price: '¥110 CNY/mo (2C/2G; 1C/1G ¥55 often sold out)',
      spec: '2 vCPU / 2 GB / 30 GB · 300 Mbps · 1.6 TB/mo · 3-carrier CN2 GIA',
      ipClaim: 'Store page explicitly states "ISP attributes not guaranteed" (NOT residential IP; author has not purchased).',
      refund: 'Regular monthly product page states 48-hour refund window (promotional annual deals excluded)',
      go: function (src) { return 'go-666.html?f=picker_' + src + '_666_gia&p=193'; },
      btn: 'View 666Clouds CN2 GIA →',
      detail: 'novixlink-vs-666clouds-en.html'
    }
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function bjHm(ts) {
    var d = new Date(ts + 8 * 3600000);
    return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2);
  }

  function utcHm(ts) {
    var d = new Date(ts);
    return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2);
  }

  // 实时库存缓存（来自公开监测接口，断网或中断时降级到 stock.json 参考库存）
  var liveState = {
    novix: { ready: false, stale: false, map: {}, checkedAt: 0 },
    clouds666: { ready: false, stale: false, map: {}, checkedAt: 0 }
  };
  var staticStock = null;

  function findStaticNovix(plan) {
    var d = staticStock || window.stockData;
    if (!d || !d.lines || !plan.line) { return null; }
    var line = d.lines.filter(function (l) { return l.id === plan.line; })[0];
    if (!line || !line.plans) { return null; }
    var tier = /Basic/.test(plan.name) ? 'Basic' : 'Lite';
    var item = line.plans.filter(function (p) { return p.name.indexOf(tier) > -1; })[0];
    return item ? { stock: item.stock, updated: d.updated || '' } : null;
  }

  function parseProducts(merchant, j) {
    var s = liveState[merchant];
    s.ready = true;
    s.map = {};
    var newest = 0;
    (j && j.products || []).forEach(function (p) {
      s.map[p.id] = p;
      var ts = Date.parse(p.last_checked || '');
      if (ts > newest) { newest = ts; }
    });
    s.checkedAt = newest;
    s.stale = !newest || (Date.now() - newest > STALE_MS);
  }

  function getStockStatus(plan, isEn) {
    var s = liveState[plan.merchant];
    if (!s || !s.ready) {
      return {
        kind: 'wait',
        text: isEn ? 'Checking live stock (official store is final)...' : '正在读取实时库存（下单以官网为准）',
        isOut: plan.merchant === 'novix'
      };
    }
    if (s.stale || !Object.keys(s.map).length) {
      if (plan.merchant === 'novix') {
        var st = findStaticNovix(plan);
        if (st) {
          var lb = isEn
            ? (st.stock === 'ok' ? 'In stock' : st.stock === 'low' ? 'Low stock' : 'Sold out')
            : (st.stock === 'ok' ? '有货' : st.stock === 'low' ? '库存极少' : '售罄');
          return {
            kind: st.stock === 'out' ? 'out' : 'unk',
            text: isEn
              ? 'Public monitor unavailable (last checked ' + st.updated + ': ' + lb + '; official store is final)'
              : '公开监测暂不可用（' + st.updated + ' 核对参考：' + lb + '，下单以官网为准）',
            isOut: true
          };
        }
      }
      return {
        kind: 'unk',
        text: isEn
          ? 'Live monitor did not return a fresh status — click the button to verify on the store.'
          : '公开监测暂未返回实时状态，请点按钮直达官网核对',
        isOut: plan.merchant === 'novix'
      };
    }
    var p = s.map[plan.liveId];
    var alt = plan.altLiveId ? s.map[plan.altLiveId] : null;
    var hm = isEn ? utcHm(s.checkedAt) : bjHm(s.checkedAt);
    if (p && p.in_stock) {
      var qty = p.stock_qty > 0 && p.stock_qty <= 5
        ? (isEn ? ' (' + p.stock_qty + ' left)' : '（余 ' + p.stock_qty + ' 台）')
        : '';
      return {
        kind: 'ok',
        text: isEn
          ? '🟢 In stock now' + qty + ' (checked ' + hm + ' UTC)'
          : '🟢 现在有货' + qty + '（北京时间 ' + hm + ' 监测）',
        isOut: false
      };
    }
    if (alt && alt.in_stock) {
      return {
        kind: 'ok',
        text: isEn
          ? '🟢 Same-price GTT tier is in stock now (NTT sold out, checked ' + hm + ' UTC)'
          : '🟢 同价 GTT 档现在有货（NTT 暂售罄，北京时间 ' + hm + ' 监测）',
        isOut: false
      };
    }
    if (p && !p.in_stock) {
      var hint;
      if (isEn) {
        hint = plan.merchant === 'novix'
          ? '🔴 Currently sold out (checked ' + hm + ' UTC; most US restocks land 05:08–05:21 UTC — see fallback options below)'
          : '🔴 Tier currently sold out (checked ' + hm + ' UTC; check other tiers on the store page)';
      } else {
        hint = plan.merchant === 'novix'
          ? '🔴 现在售罄（北京时间 ' + hm + ' 监测；多数日子 13:08–13:21 补货，下文有断货双兜底）'
          : '🔴 该档位当前售罄（北京时间 ' + hm + ' 监测，可进商品页看同线其他档位）';
      }
      return { kind: 'out', text: hint, isOut: true };
    }
    return {
      kind: 'unk',
      text: isEn
        ? 'No live monitor record for this tier — check live availability on the store.'
        : '该档位暂无监测记录，请直接查看官网实时库存',
      isOut: plan.merchant === 'novix'
    };
  }

  // 核心 3 步推荐引擎（全部结论与实测数据 100% 溯源站内数据）
  function decideZh(isp, need, budget) {
    var P = PLANS_ZH;
    if (need === 'res') {
      if (isp === 'os') {
        if (budget === 'low') {
          return {
            plan: P.novix_cg_lite,
            reason: '海外或已有中转不需要大陆回程优化，CG Lite 是四家里官网写明美国住宅 IP 的最低月付档，给 1Gbps 端口和 1TB/月流量。',
            metric: '不经大陆直连不受晚高峰拥堵影响；电信 47 轮直连参考为中位 168ms / 晚高峰丢包 15.5%（直连不推荐 CG）。'
          };
        }
        return {
          plan: P.novix_cg_basic,
          reason: '海外或中转场景不需要多花钱买大陆回程，预算够的话直接上 CG Basic，1GB 内存 + 2TB/月流量更从容。',
          metric: '1.25Gbps 端口、2TB/月流量；同属 CG 国际带宽线（若需大陆直连，请改选 NTT / GTT）。'
        };
      }
      var ntMetric = isp === 'cu'
        ? '作者自用 NTT 真机 10 次实测：北京联通 149–150ms（丢包 0–1%）、上海联通 138–147ms（0–2%）；广州联通 6–32%，买前建议先自测。'
        : isp === 'cm'
          ? '作者自用 NTT 真机 10 次实测：北京/上海/广州三地移动延迟 155–187ms，丢包均在 0–4%，走移动国际回程表现平稳。'
          : '47 轮电信宽带实测：NTT 中位延迟 171ms、晚高峰（19–23 点）平均丢包 12.0%（作者电信自用跑日常网页与 AI 工具顺畅，但对低丢包敏感时请先自测或权衡下方现货备选）。';
      if (budget === 'high') {
        return {
          plan: P.novix_ntt_basic,
          reason: '国内直连且坚持官网写明美国住宅 IP，预算在 ¥60+ 直接看 NTT Basic（同价 GTT Basic 哪个有货买哪个），1GB 内存 + 1TB 流量一步到位。',
          metric: ntMetric
        };
      }
      return {
        plan: P.novix_ntt_lite,
        reason: '国内直连又要官网明确写着美国住宅 IP，唯一带大陆回程优化的 ¥40 档就是 NovixLink NTT / GTT Lite（两条同价同配，哪个先抢到买哪个）。',
        metric: ntMetric
      };
    }

    if (need === 'lowloss') {
      if (isp === 'os') {
        var cgPlan = budget === 'low' ? P.novix_cg_lite : P.novix_cg_basic;
        return {
          plan: cgPlan,
          reason: '你在海外或已走中转，不受大陆晚高峰跨境出口丢包影响，直接选高带宽、大流量的 NovixLink CG 更划算。',
          metric: cgPlan === P.novix_cg_lite ? '1Gbps 端口 / 1TB 月流量，且官网写明美国住宅 IP。' : '1.25Gbps 端口 / 2TB 月流量，且官网写明美国住宅 IP。'
        };
      }
      if (isp === 'ct') {
        if (budget === 'high') {
          return {
            plan: P.c666_gia,
            reason: '电信宽带晚高峰稳、预算充裕且不强求住宅 IP，首选六六云三网 CN2 GIA（2C2G 现货稳；1C1G ¥55 多在 0 点前后补货）。',
            metric: '47 轮电信宽带实测：中位延迟 157ms，白天丢包 0.7%、晚高峰（19–23 点）平均丢包仅 0.2%。'
          };
        }
        return {
          plan: P.c666_ntt,
          reason: budget === 'low'
            ? '电信晚高峰怕丢包优先看六六云 NTT 新 IP（¥50/月，比 ¥45 预算略高 ¥5，但 40 元档 NovixLink 电信晚高峰平均丢 12%–15.5%）。'
            : '电信宽带 ¥45–¥60 预算内晚高峰表现最稳的现货档：六六云 NTT 新 IP（¥50/月），1Gbps 端口 + 1TB 流量且 11-29 起无售罄记录。',
          metric: '47 轮电信宽带实测：中位延迟 196ms，晚高峰（19–23 点）平均丢包 0.0%（47 轮仅 12-29 17:05 单次丢 13%）。'
        };
      }
      if (isp === 'cu') {
        if (budget === 'low') {
          return {
            plan: P.novix_ntt_lite,
            reason: '联通宽带 ¥25–¥45 预算首选 NovixLink NTT Lite（约 ¥40/月），回程走联通 9929 且官网写明住宅 IP。',
            metric: '作者自用 NTT 真机 10 次实测：北京联通 149–150ms（0–1% 丢包）、上海联通 138–147ms（0–2%）；广州联通 6–32%，下单前务必先跑自测。'
          };
        }
        if (budget === 'mid') {
          return {
            plan: P.c666_9929,
            reason: '联通宽带 ¥45–¥60 预算且看重现货与联通精品回程，可先测六六云 9929 优化（¥55/月，200Mbps / 1TB，普通月付 48h 可退）。',
            metric: '9929 为联通优化线路；注意作者为电信宽带（电信测为 18.2% 丢包），未用联通实测，联通下单前请先用下方 40 秒命令自测。'
          };
        }
        return {
          plan: P.c666_gia,
          reason: '联通宽带 ¥60+ 预算追求全天候低丢包且不强求住宅 IP，优先看六六云三网 CN2 GIA（电信/联通/移动三网优化，2C2G 现货稳）。',
          metric: '47 轮电信实测中位 157ms、晚高峰丢包 0.2%；联通各地路由略有差异，建议下单前先跑 40 秒自测。'
        };
      }
      if (budget === 'high') {
        return {
          plan: P.novix_ntt_basic,
          reason: '移动宽带用 NovixLink NTT 回程走移动国际表现平稳，¥60+ 预算选 NTT Basic（约 ¥65/月），兼顾低丢包、1TB 流量与住宅 IP。',
          metric: '作者自用 NTT 真机 10 次实测：北京/上海/广州三地移动延迟 155–187ms，丢包均在 0–4%。'
        };
      }
      return {
        plan: P.novix_ntt_lite,
        reason: '移动宽带首选 NovixLink NTT Lite（约 ¥40/月），回程走移动 CMIN2/移动国际，实测丢包低且官网写明美国住宅 IP。',
        metric: '作者自用 NTT 真机 10 次实测：北京/上海/广州三地移动延迟 155–187ms，丢包均在 0–4%（若急用等不及补货，看下方现货备选）。'
      };
    }

    if (isp === 'os') {
      return {
        plan: budget === 'high' ? P.novix_cg_basic : P.novix_cg_lite,
        reason: budget === 'high'
          ? '海外/中转预算充裕且追求单价流量比，CG Basic（约 ¥50/月）给到 2TB 流量 + 住宅 IP。'
          : '海外/中转最省钱的住宅 IP 方案：NovixLink CG Lite（约 ¥30/月），1Gbps + 1TB 流量足够日常使用。',
        metric: '海外或中转不受大陆直连晚高峰影响；若后续改国内直连，需留意 CG 无大陆优化（电信晚高峰 15.5% 丢包）。'
      };
    }
    if (budget === 'low') {
      return {
        plan: P.novix_idc_lite,
        reason: '¥25–¥45 预算追求国内双程优化且不强求住宅 IP，NovixLink IDC 双程 Lite（约 ¥35/月）给到 200Mbps 端口（极低预算还有约 ¥25 的 IDC 高防广播 IP）。',
        metric: '47 轮电信实测：中位延迟 170ms、白天丢包 15.0%、晚高峰丢包 12.2%（加 ¥5 约 ¥40 可升级为住宅 IP 的 NTT Lite）。'
      };
    }
    if (budget === 'mid') {
      return {
        plan: P.c666_ntt,
        reason: '¥45–¥60 预算要省心现货、配置够用，六六云 NTT 新 IP（¥50/月）给到 1 核 1G / 1Gbps / 1TB，11-29 起无售罄记录、支付宝 48h 可退。',
        metric: '47 轮电信实测：中位延迟 196ms，晚高峰平均丢包 0.0%（仅 12-29 17:05 单次 13%）；下单前建议用 40 秒命令测你家宽带。'
      };
    }
    return {
      plan: P.novix_ntt_basic,
      reason: '¥60+ 预算一步到位兼顾配置、大陆回程优化与住宅 IP 口径，选 NovixLink NTT Basic（约 ¥65/月，1GB 内存 / 1TB 流量）。',
      metric: '北上联通 10 次实测 0–2% 丢包、三地移动 0–4% 丢包；电信 47 轮中位 171ms、晚高峰平均 12.0%（电信若更看重 0 丢包现货可直接看下方备选）。'
    };
  }

  function decideEn(isp, need, budget) {
    var P = PLANS_EN;
    if (need === 'res') {
      if (isp === 'os') {
        if (budget === 'low') {
          return {
            plan: P.novix_cg_lite,
            reason: 'Outside mainland China (or behind a relay), you do not need China return routing. CG Lite is the lowest-priced plan explicitly labeled US Residential IP among the 4 providers checked, with 1 Gbps and 1 TB/mo.',
            metric: 'Not affected by mainland China peak congestion. Reference direct China Telecom 47-round test: 168 ms median / 15.5% evening loss (skip CG for direct China links).'
          };
        }
        return {
          plan: P.novix_cg_basic,
          reason: 'Outside China or via relay, skip paying extra for China return routes and step up to CG Basic for 1 GB RAM and 2 TB/mo on an explicitly labeled US Residential IP.',
          metric: '1.25 Gbps port and 2 TB/mo international bandwidth (if you later connect directly from China, pick NTT or GTT instead).'
        };
      }
      var ntMetric = isp === 'cu'
        ? 'Author\'s 10-run tests on own NTT VPS: Beijing Unicom 149–150 ms (0–1% loss), Shanghai Unicom 138–147 ms (0–2%); Guangzhou Unicom 6–32% — run the 40s self-test first.'
        : isp === 'cm'
          ? 'Author\'s 10-run tests on own NTT VPS: Beijing / Shanghai / Guangzhou China Mobile 155–187 ms with 0–4% loss over mobile international return.'
          : '47-round China Telecom home test: NTT 171 ms median, 12.0% average evening loss (19:00–23:00 UTC+8). If low peak loss matters more than the residential label, compare the in-stock fallback below.';
      if (budget === 'high') {
        return {
          plan: P.novix_ntt_basic,
          reason: 'For direct China connections that require an official US Residential IP label with room to spare, pick NTT Basic (or same-price GTT Basic — whichever restocks first) for 1 GB RAM and 1 TB traffic.',
          metric: ntMetric
        };
      }
      return {
        plan: P.novix_ntt_lite,
        reason: 'The entry China-optimized plan explicitly labeled US Residential IP is NovixLink NTT / GTT Lite ($7.99 CAD/mo, identical specs — grab whichever is in stock).',
        metric: ntMetric
      };
    }

    if (need === 'lowloss') {
      if (isp === 'os') {
        var cgPlan = budget === 'low' ? P.novix_cg_lite : P.novix_cg_basic;
        return {
          plan: cgPlan,
          reason: 'Outside mainland China or behind a relay, China evening congestion does not apply — NovixLink CG gives higher port speed, more traffic, and an official US Residential IP label.',
          metric: cgPlan === P.novix_cg_lite ? '1 Gbps port / 1 TB monthly traffic, explicitly labeled US Residential IP.' : '1.25 Gbps port / 2 TB monthly traffic, explicitly labeled US Residential IP.'
        };
      }
      if (isp === 'ct') {
        if (budget === 'high') {
          return {
            plan: P.c666_gia,
            reason: 'For China Telecom users prioritizing steady evening routes without requiring a residential IP label, 666Clouds 3-Carrier CN2 GIA is the strongest match (2C/2G stays in stock; 1C/1G ¥55 restocks around 16:00 UTC).',
            metric: '47-round China Telecom test: 157 ms median, 0.7% daytime loss, and just 0.2% evening peak loss (19:00–23:00 UTC+8).'
          };
        }
        return {
          plan: P.c666_ntt,
          reason: budget === 'low'
            ? 'For low evening loss on China Telecom, 666Clouds NTT New IP (¥50/mo, ~$0.4 above the lowest bracket) beat $7.99 CAD NovixLink lines (12%–15.5% evening loss on Telecom) by a wide margin.'
            : 'Best in-stock pick under $8.5/mo for China Telecom evening stability: 666Clouds NTT New IP (¥50/mo), 1 Gbps / 1 TB with zero recorded sell-outs from Nov 29 through late Dec 2026.',
          metric: '47-round China Telecom test: 196 ms median and 0.0% evening peak loss (only one 13% spike at 17:05 UTC+8 on Dec 29 across 47 rounds).'
        };
      }
      if (isp === 'cu') {
        if (budget === 'low') {
          return {
            plan: P.novix_ntt_lite,
            reason: 'For China Unicom on a $4–$6.5 budget, NovixLink NTT Lite ($7.99 CAD/mo) returns over Unicom AS9929 and carries an official US Residential IP label.',
            metric: 'Author\'s 10-run NTT VPS tests: Beijing Unicom 149–150 ms (0–1% loss), Shanghai Unicom 138–147 ms (0–2%); Guangzhou Unicom 6–32% — test your own ISP first.'
          };
        }
        if (budget === 'mid') {
          return {
            plan: P.c666_9929,
            reason: 'For China Unicom on a $6.5–$8.5 budget wanting Unicom AS9929 and a 48-hour monthly refund window, test 666Clouds US 9929 (¥55/mo, 200 Mbps / 1 TB).',
            metric: 'AS9929 targets China Unicom. Note: author tested on China Telecom (18.2% evening loss on Telecom), not Unicom — run the 40-second self-test from your own line first.'
          };
        }
        return {
          plan: P.c666_gia,
          reason: 'For China Unicom with an $8.5+ budget focused on all-day low loss (no residential IP requirement), look at 666Clouds 3-Carrier CN2 GIA (2C/2G steadily in stock).',
          metric: '47-round Telecom test: 157 ms median, 0.2% evening loss. Unicom routing varies by city — run the 40-second self-test before buying.'
        };
      }
      if (budget === 'high') {
        return {
          plan: P.novix_ntt_basic,
          reason: 'China Mobile performed cleanly over NovixLink NTT return routes; with an $8.5+ budget, NTT Basic ($12.99 CAD/mo) gives 1 GB RAM, 1 TB traffic, and an official residential IP.',
          metric: 'Author\'s 10-run NTT VPS tests: Beijing / Shanghai / Guangzhou China Mobile 155–187 ms, 0–4% packet loss.'
        };
      }
      return {
        plan: P.novix_ntt_lite,
        reason: 'Top match for China Mobile: NovixLink NTT Lite ($7.99 CAD/mo) uses CMIN2 / Mobile international return with low measured loss plus an official US Residential IP label.',
        metric: 'Author\'s 10-run NTT VPS tests: Beijing / Shanghai / Guangzhou China Mobile 155–187 ms, 0–4% loss (check the in-stock fallback below if you cannot wait for a restock).'
      };
    }

    if (isp === 'os') {
      return {
        plan: budget === 'high' ? P.novix_cg_basic : P.novix_cg_lite,
        reason: budget === 'high'
          ? 'Outside China or via relay with room in your budget, CG Basic ($9.99 CAD/mo) delivers 2 TB/mo and an official US Residential IP.'
          : 'Lowest-cost explicitly labeled US Residential IP for overseas or relay setups: NovixLink CG Lite ($5.99 CAD/mo) with 1 Gbps and 1 TB/mo.',
        metric: 'No mainland China peak impact when accessed from outside China (if accessed directly from China Telecom, evening loss averaged 15.5%).'
      };
    }
    if (budget === 'low') {
      return {
        plan: P.novix_idc_lite,
        reason: 'On a $4–$6.5 budget wanting two-way China routing without needing a residential IP, NovixLink IDC Two-Way Lite ($6.99 CAD/mo) offers 200 Mbps (an entry $4.99 CAD DDoS-protected datacenter tier also exists).',
        metric: '47-round China Telecom test: 170 ms median, 15.0% daytime loss, 12.2% evening loss (add $1 CAD/mo for NTT Lite if you want a residential IP).'
      };
    }
    if (budget === 'mid') {
      return {
        plan: P.c666_ntt,
        reason: 'For an in-stock $6.5–$8.5/mo server with generous specs, 666Clouds NTT New IP (¥50/mo) gives 1 vCPU / 1 GB / 1 Gbps / 1 TB, zero sell-outs since Nov 29, and a 48h monthly refund window.',
        metric: '47-round China Telecom test: 196 ms median, 0.0% evening peak loss (one 13% spike at 17:05 UTC+8 on Dec 29). Run the 40s self-test before buying.'
      };
    }
    return {
      plan: P.novix_ntt_basic,
      reason: 'With an $8.5+ budget wanting both China return optimization and an official US Residential IP label, choose NovixLink NTT Basic ($12.99 CAD/mo, 1 GB RAM / 1 TB).',
      metric: '10-run tests: 0–2% loss on Beijing/Shanghai Unicom, 0–4% on China Mobile; 47-round Telecom test: 171 ms median, 12.0% evening loss.'
    };
  }

  function pickFallback666(isp, isEn) {
    var P = isEn ? PLANS_EN : PLANS_ZH;
    if (isp === 'cu') {
      var st9929 = getStockStatus(P.c666_9929, isEn);
      if (st9929.kind !== 'out') { return { plan: P.c666_9929, status: st9929 }; }
    }
    return { plan: P.c666_ntt, status: getStockStatus(P.c666_ntt, isEn) };
  }

  function initWidget(root) {
    var src = root.getAttribute('data-vps-picker') || 'site';
    var isEn = root.getAttribute('data-lang') === 'en';
    var steps = isEn ? STEPS_EN : STEPS_ZH;
    var state = isEn
      ? { isp: 'os', need: 'res', budget: 'low' }
      : { isp: 'ct', need: 'res', budget: 'low' };

    var headHtml = isEn
      ? '<div class="vp-head">' +
          '<div><span class="vp-kicker">10-Second VPS Picker</span><h2>Not sure which US VPS to pick? Answer 3 questions</h2></div>' +
          '<p class="muted vp-sub">Backed by our 47-round peak tests, 10-run carrier checks, and live public stock. Dual-ISP plans are never labeled as residential IPs.</p>' +
        '</div>'
      : '<div class="vp-head">' +
          '<div><span class="vp-kicker">10 秒 3 步选机向导</span><h2>不知道买哪款？点 3 下直接给结论</h2></div>' +
          '<p class="muted vp-sub">全部依据本站 47 轮电信实测、10 次三网实测与公开实时库存，绝不把双 ISP 写成住宅 IP。</p>' +
        '</div>';

    var footHtml = isEn
      ? '<p class="vp-foot">🛠️ <strong>Post-purchase toolkit:</strong> <a href="guide.html#help">Free 1-on-1 setup (NovixLink)</a> · <a href="vps-first-24h.html">24h inspection checklist (ZH)</a> · <a href="us-vps-line-test.html#self">40s route self-test (ZH)</a> · <a href="my-vps.html">Local renewal tracker (ZH)</a></p>' +
        '<p class="muted vp-disc">📢 #ad Affiliate disclosure: Buying via the buttons above does not change your price; the author earns a commission. No provider can guarantee platform unblocking or account outcomes. Official store pricing and stock are final.</p>'
      : '<p class="vp-foot">🛠️ <strong>买后省心 3 件套：</strong><a href="guide.html#help">免费 1 对 1 代装</a> · <a href="vps-first-24h.html">24 小时验货清单</a> · <a href="us-vps-line-test.html#self">40 秒自测命令</a> · <a href="my-vps.html">免注册到期提醒</a></p>' +
        '<p class="muted vp-disc">📢 #推广 含推广链接：通过下方购买按钮下单价格不变，作者会获得返佣；不承诺平台解锁或不封号，价格与库存以官网为准。</p>';

    var html = '<div class="vp-box">' +
      headHtml +
      '<div class="vp-steps">' +
      steps.map(function (st) {
        return '<div class="vp-step" role="radiogroup" aria-label="' + esc(st.label) + '">' +
          '<div class="vp-step-label">' + esc(st.label) + '</div>' +
          '<div class="vp-opts">' +
          st.opts.map(function (o) {
            var active = state[st.key] === o[0];
            return '<button type="button" class="vp-opt' + (active ? ' is-on' : '') + '" data-k="' + st.key + '" data-v="' + o[0] + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + esc(o[1]) + '</button>';
          }).join('') +
          '</div></div>';
      }).join('') +
      '</div>' +
      '<div class="vp-out" aria-live="polite"></div>' +
      footHtml +
      '</div>';
    root.innerHTML = html;

    var out = root.querySelector('.vp-out');

    function render() {
      var res = isEn ? decideEn(state.isp, state.need, state.budget) : decideZh(state.isp, state.need, state.budget);
      var plan = res.plan;
      var st = getStockStatus(plan, isEn);
      var stockCls = st.kind === 'ok' ? 'vp-st ok' : st.kind === 'out' ? 'vp-st out' : 'vp-st unk';

      var fallbackHtml = '';
      if (plan.merchant === 'novix' && (st.isOut || st.kind !== 'ok')) {
        var fb = pickFallback666(state.isp, isEn);
        if (isEn) {
          fallbackHtml = '<div class="vp-fallback">' +
            '<div class="vp-fb-title">🔔 Popular NovixLink lines sell out fast · 2 Fallback Options</div>' +
            '<div class="vp-fb-grid">' +
              '<div class="vp-fb-item"><strong>1. Wait for a Residential IP restock (free):</strong> Follow the unofficial Telegram alert channel <a href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="picker_fallback_en">@novixlink_restock</a> (Chinese; alerts within 30s of 05:08–05:21 UTC flash restocks and auto-edits when sold out), and <a href="go.html?f=picker_' + esc(src) + '_prereg" rel="sponsored noopener" target="_blank">pre-register your account</a> ahead of time.</div>' +
              '<div class="vp-fb-item"><strong>2. Need an in-stock US server today (NOT residential IP):</strong> <a href="' + esc(fb.plan.go(src + '_fb')) + '" rel="sponsored noopener" target="_blank">' + esc(fb.plan.name) + ' (' + esc(fb.plan.price) + ') →</a><br><span class="muted">Full disclosure: ' + esc(fb.plan.ipClaim) + ' ' + esc(fb.status.text) + '</span></div>' +
            '</div></div>';
        } else {
          fallbackHtml = '<div class="vp-fallback">' +
            '<div class="vp-fb-title">🔔 NovixLink 热门线常 1 分钟闪补秒空 · 断货双兜底</div>' +
            '<div class="vp-fb-grid">' +
              '<div class="vp-fb-item"><strong>① 愿意等住宅 IP 补货（免费）：</strong>订阅 Telegram 实时补货频道 <a href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="picker_fallback">@novixlink_restock</a>（多数日子 13:08–13:21 闪补后 30 秒内推送，售罄自动原地更新不刷屏），先 <a href="go.html?f=picker_' + esc(src) + '_prereg" rel="sponsored noopener" target="_blank">注册登录账号</a> 抢更快。</div>' +
              '<div class="vp-fb-item"><strong>② 当天急用现货备选（非住宅 IP）：</strong><a href="' + esc(fb.plan.go(src + '_fb')) + '" rel="sponsored noopener" target="_blank">' + esc(fb.plan.name) + '（' + esc(fb.plan.price) + '）→</a><br><span class="muted">实话先说：' + esc(fb.plan.ipClaim) + ' ' + esc(fb.status.text) + '</span></div>' +
            '</div></div>';
        }
      }

      var tgStripHtml = '';
      if (plan.merchant === 'novix' || st.isOut) {
        if (isEn) {
          tgStripHtml = '<div class="vp-tg-strip">' +
            '<div class="vp-tg-copy"><strong>🔔 Catch NovixLink flash restocks</strong> <span class="muted">(often sell out in 1 min · free 30s alerts, auto-edited on soldout)</span></div>' +
            '<div class="vp-tg-actions">' +
              '<a class="btn btn-ghost vp-tg-btn" href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="picker_' + esc(src) + '_en">Free @novixlink_restock →</a>' +
              '<button type="button" class="btn btn-ghost vp-tg-qr" data-tg-qr-open="picker_' + esc(src) + '_qr_en">📱 Scan QR</button>' +
            '</div></div>';
        } else {
          tgStripHtml = '<div class="vp-tg-strip">' +
            '<div class="vp-tg-copy"><strong>🔔 蹲 NovixLink 闪补（美西常 1 分钟秒空）</strong> <span class="muted">免费 30 秒内推送，售罄原地更新不刷屏</span></div>' +
            '<div class="vp-tg-actions">' +
              '<a class="btn btn-ghost vp-tg-btn" href="https://t.me/novixlink_restock" rel="noopener" target="_blank" data-tg-pos="picker_' + esc(src) + '">免费订阅 @novixlink_restock →</a>' +
              '<button type="button" class="btn btn-ghost vp-tg-qr" data-tg-qr-open="picker_' + esc(src) + '_qr">📱 桌面扫码</button>' +
            '</div></div>';
        }
      }

      if (isEn) {
        out.innerHTML =
          '<div class="vp-card">' +
            '<div class="vp-card-top">' +
              '<div><span class="vp-badge">Top Match</span><h3 class="vp-plan">' + esc(plan.name) + '</h3></div>' +
              '<div class="vp-price">' + esc(plan.price) + '</div>' +
            '</div>' +
            '<p class="vp-spec muted">' + esc(plan.spec) + '</p>' +
            '<p class="vp-reason"><strong>Why this plan:</strong> ' + esc(res.reason) + '</p>' +
            '<ul class="vp-facts">' +
              '<li><strong>Measured latency / packet loss:</strong> ' + esc(res.metric) + '</li>' +
              '<li><strong>Official IP label:</strong> ' + esc(plan.ipClaim) + '</li>' +
              '<li><strong>Refund policy:</strong> ' + esc(plan.refund) + '</li>' +
            '</ul>' +
            '<p class="' + stockCls + '" data-vp-stock>' + esc(st.text) + '</p>' +
            '<div class="btn-row vp-cta">' +
              '<a class="btn btn-primary" data-vp-buy href="' + esc(plan.go(src)) + '" rel="sponsored noopener" target="_blank">' + esc(plan.btn) + '</a>' +
              '<a class="btn btn-ghost" href="' + esc(plan.detail) + '">Read full details</a>' +
              '<a class="btn btn-ghost" href="us-vps-line-test.html#self">40s self-test (ZH)</a>' +
            '</div>' +
            tgStripHtml +
            fallbackHtml +
          '</div>';
      } else {
        out.innerHTML =
          '<div class="vp-card">' +
            '<div class="vp-card-top">' +
              '<div><span class="vp-badge">唯一首选</span><h3 class="vp-plan">' + esc(plan.name) + '</h3></div>' +
              '<div class="vp-price">' + esc(plan.price) + '</div>' +
            '</div>' +
            '<p class="vp-spec muted">' + esc(plan.spec) + '</p>' +
            '<p class="vp-reason"><strong>推荐理由：</strong>' + esc(res.reason) + '</p>' +
            '<ul class="vp-facts">' +
              '<li><strong>实测延迟/丢包摘要：</strong>' + esc(res.metric) + '</li>' +
              '<li><strong>官网 IP 口径：</strong>' + esc(plan.ipClaim) + '</li>' +
              '<li><strong>退款底线：</strong>' + esc(plan.refund) + '</li>' +
            '</ul>' +
            '<p class="' + stockCls + '" data-vp-stock>' + esc(st.text) + '</p>' +
            '<div class="btn-row vp-cta">' +
              '<a class="btn btn-primary" data-vp-buy href="' + esc(plan.go(src)) + '" rel="sponsored noopener" target="_blank">' + esc(plan.btn) + '</a>' +
              '<a class="btn btn-ghost" href="' + esc(plan.detail) + '">看该线路详情</a>' +
              '<a class="btn btn-ghost" href="us-vps-line-test.html#self">先跑 40 秒自测</a>' +
            '</div>' +
            tgStripHtml +
            fallbackHtml +
          '</div>';
      }
    }

    root.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.vp-opt') : null;
      if (!btn) { return; }
      var k = btn.getAttribute('data-k'), v = btn.getAttribute('data-v');
      if (!k || !v || state[k] === v) { return; }
      state[k] = v;
      [].slice.call(root.querySelectorAll('.vp-opt[data-k="' + k + '"]')).forEach(function (b) {
        var on = b.getAttribute('data-v') === v;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (window.gtag) {
        window.gtag('event', 'picker_select', {
          picker_src: src,
          lang: isEn ? 'en' : 'zh',
          isp: state.isp,
          need: state.need,
          budget: state.budget,
          page_path: location.pathname
        });
      }
      render();
    });

    render();
    return render;
  }

  var renderers = mounts.map(initWidget);
  function rerenderAll() { renderers.forEach(function (fn) { fn(); }); }

  // 并发拉取 NovixLink 与六六云实时库存；优先复用 site.js 的 getLive()，避免重复请求
  if (window.fetch) {
    var reqNovix = (typeof window.getLive === 'function')
      ? window.getLive()
      : fetch(API_NOVIX, { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); });
    reqNovix.then(function (j) {
      parseProducts('novix', j);
      if (j && j.staleAt) { liveState.novix.stale = true; }
      rerenderAll();
    }).catch(function () {
      liveState.novix.ready = true;
      liveState.novix.stale = true;
      rerenderAll();
    });

    fetch(API_666, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); })
      .then(function (j) { parseProducts('clouds666', j); rerenderAll(); })
      .catch(function () {
        liveState.clouds666.ready = true;
        liveState.clouds666.stale = true;
        rerenderAll();
      });

    fetch('stock.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); })
      .then(function (d) { staticStock = d; rerenderAll(); })
      .catch(function () {});
  }
})();
