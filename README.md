# 🚀 AntiVPN - 一键自建高速节点 (Hysteria2 Brutal + VLESS-Reality + BBR)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Ubuntu%20%7C%20Debian%20%7C%20CentOS%20%7C%20AlmaLinux-green.svg)]()
[![Protocol](https://img.shields.io/badge/Protocol-Hysteria2%20%2B%20VLESS--Reality-orange.svg)]()
[![Optimization](https://img.shields.io/badge/Acceleration-BBR%20%2B%20Brutal%20%2B%20UDP%20Hopping-purple.svg)]()
[![YouTube Video](https://img.shields.io/badge/YouTube-完整实操视频教程-red?logo=youtube)](https://youtu.be/1YFYq-buko0)

**简体中文** | [English](README.en.md)

> 专为 **外贸办公、科研检索、海外 AI 大模型开发（Antigravity、ChatGPT、Claude、Cursor）** 设计的轻量级自建节点工具。  
> **真正小白化**：免自购域名、免配 SSL 证书、一键生成全平台可用配置！
> 
> 📺 **配套手把手视频教程**：[https://youtu.be/1YFYq-buko0](https://youtu.be/1YFYq-buko0)  
> 🆕 **新版脚本教程（Hysteria2 + VLESS，12 分钟）**：[https://youtu.be/QffpVL8yazw](https://youtu.be/QffpVL8yazw)  
> 🌐 **图文教程网站**：[https://lab.gkismet.com/antivpn/](https://lab.gkismet.com/antivpn/)  
> 🔀 **脚本给的三条链接用哪条**：[https://lab.gkismet.com/antivpn/hysteria2-vless.html](https://lab.gkismet.com/antivpn/hysteria2-vless.html)  
> 🖥️ **v2rayN TUN 模式设置（终端、Cursor 也走节点）**：[https://lab.gkismet.com/antivpn/tun-mode.html](https://lab.gkismet.com/antivpn/tun-mode.html)

---

## 🎁 第一步：准备一台 VPS（3 分钟选好）

自建独享节点最重要的一步是拥有一台干净、稳定的海外 VPS。我自己视频里用的是 **NovixLink 原生双 ISP 住宅 IP**：

### 👉 [点击前往 NovixLink 购买（支持支付宝 / 微信）](https://lab.gkismet.com/antivpn/go.html?f=gh_readme)

🛠 **买了不会装？** 通过上面链接买的 NovixLink VPS，可以在 Telegram 私信 [@tala_alicia](https://t.me/tala_alicia)（先发订单截图核对），免费帮你装好。说明见 <https://lab.gkismet.com/antivpn/guide.html#help>  

📊 **实时库存 + 三条线路详细对比**：<https://lab.gkismet.com/antivpn/plans.html>  
📦 **全部 8 条线路每日库存**：<https://lab.gkismet.com/antivpn/novixlink-stock.html>  
🔍 **NovixLink 怎么样？我的实测测评（IPQuality 检测结果）**：<https://lab.gkismet.com/antivpn/review.html>  
🧪 **IP 纯净度怎么检测、结果怎么读**：<https://lab.gkismet.com/antivpn/ip-check.html>  
⏰ **NovixLink 每天几点补货、怎么抢（每天更新的时间表）**：<https://lab.gkismet.com/antivpn/novixlink-restock.html>  
📈 **每天补货数据下载（CSV，7 条线路，可引用）**：<https://lab.gkismet.com/antivpn/novixlink-restock.html#data>  
📡 **NTT 线路怎么样：配置价格、IP 实测、上架和卖完时间**：<https://lab.gkismet.com/antivpn/novixlink-ntt.html>  
💰 **CG 线路怎么样：最便宜的住宅 IP 线路，配置价格、适合谁、库存记录**：<https://lab.gkismet.com/antivpn/novixlink-cg.html>  
📶 **GTT 线路怎么样：和 NTT 差在哪、最近 8 天几点上架几点卖完**：<https://lab.gkismet.com/antivpn/novixlink-gtt.html>  
🔀 **静态住宅代理（ISP 代理）和住宅 IP VPS 有什么区别**：<https://lab.gkismet.com/antivpn/isp-proxy-vs-vps.html>  
🧩 **ChatGPT 一直让验证你是真人怎么办**：<https://lab.gkismet.com/antivpn/chatgpt-verify-loop.html>  
🤖 **Claude 用住宅 IP VPS 行不行：一个月的记录和 3 步自测**：<https://lab.gkismet.com/antivpn/claude-residential-ip.html>  
📖 **双 ISP、住宅 IP、家宽 IP、原生 IP、广播 IP 是什么意思**：<https://lab.gkismet.com/antivpn/ip-terms.html>  
🛒 **跨境电商卖家（亚马逊 / TikTok Shop / Etsy）怎么选住宅 IP 线路，哪些用法条款不允许**：<https://lab.gkismet.com/antivpn/cross-border-ecommerce.html>  
🏠 **Cox / Beanfield 家宽 IP 线路和住宅 IP 线路差在哪**：<https://lab.gkismet.com/antivpn/novixlink-cox.html>  
🏷️ **NovixLink 有优惠码吗、怎么买更便宜**：<https://lab.gkismet.com/antivpn/novixlink-coupon.html>  
🚧 **Gemini / Antigravity 提示当前国家不支持、Access Denied 怎么排查**：<https://lab.gkismet.com/antivpn/ai-access-denied.html>  
🎬 **机房 IP 还是住宅 IP 怎么选：三类线路对比（6 分钟视频）**：<https://youtu.be/JHAcL7I3fZg>  
🔔 **补货提醒 Telegram 频道**（NTT / GTT / IDC / CG 每天首批上架时自动推送，非官方，含推广链接）：<https://t.me/novixlink_restock>

**不知道选哪个？直接照抄：**

| 你的情况 | 推荐套餐 | 配置 | 月付价格 |
| :--- | :--- | :--- | :--- |
| 预算最低、不看重大陆晚高峰速度 | **LAX-BGP Lite 轻量版**（CG 线路） | 1 核 / 768MB / 10GB SSD / 1Gbps / 每月 1000GB | **$5.99 CAD**（约 ¥30）· 12 月起也经常售罄 |
| 流量用得多 | LAX-BGP Basic 基础版（CG 线路） | 1 核 / 1GB / 10GB SSD / 1.25Gbps / 每月 2000GB | $9.99 CAD（约 ¥50）· 同上 |
| 人在中国大陆、看重晚高峰速度 | LAX-CUPN / CUPG Lite（NTT / GTT 线路） | 1 核 / 768MB / 10GB SSD / 100Mbps / 每月 500GB | $7.99 CAD（约 ¥40）· 平时多为售罄，最近每天下午补货（多数日子在北京时间 13:10 到 13:20） |

> 📦 **这三类套餐平时多为售罄**，下单前先看[每日库存](https://lab.gkismet.com/antivpn/novixlink-stock.html)，那里也列了当天有货的其他线路。

> ⚠️ **CG 线路没有中国大陆线路优化**，大陆直连在晚高峰可能偏慢；NTT / GTT 线路回程走联通 9929 + 移动 CMIN2，但经常售罄：按公开的库存监测数据，2026-11-29 到 12-23 这 25 天，美国线路有 21 天首批在北京时间 13:10 到 13:21 之间上架，快的时候 1 分钟就卖完，卖完后常有零星再上架（[时间表和数据来源](https://lab.gkismet.com/antivpn/novixlink-restock.html#pattern)，这是过去的记录，不是官方时间表）。**想抢到就提前 [注册账号](https://lab.gkismet.com/antivpn/go.html?f=gh_prereg) 并保持登录**（推广链接），官网的「预订补货」也要登录后才能点。价格为 2026-12-03 官网信息，以官网为准。

> 💡 系统选 **Debian 12 或 Ubuntu 22.04/24.04**，开机后用 SSH 登录，复制下方一行命令即可。

> 🌟 **为什么选【原生双 ISP 住宅 IP】而不是普通机房 VPS？**<br>
> 普通机房 VPS（数据中心 IP）在 OpenAI、Claude、Google 等平台的风控里更容易触发验证码、Access Denied 甚至封号。<br>
> 住宅 IP 在主流 IP 数据库中通常被识别为家庭宽带，风控友好度明显更高（实测截图见视频）。适合外贸、AI 开发与跨国办公。

> 📢 **推广说明**：上方 NovixLink 链接为推广链接，通过它购买我会获得一定返佣，你的价格不变。这是维护本项目和持续更新视频的主要动力，感谢支持 🙏

---

## ⚡ 极速一键安装

通过 SSH 连接到你的 VPS 之后，只需复制并粘贴以下整行命令运行：

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/gkismet/antivpn/main/install.sh)
```
*(注：如果使用自建仓库，请将上方链接中的用户名替换为你的 GitHub 用户名)*

### 脚本全自动为你完成：
1. **Linux 内核与缓冲区深度调优**：自动开启 `BBR + fq`、开启 `tcp_fastopen=3`、关闭空闲慢启动退化（`tcp_slow_start_after_idle=0`），并将 TCP/UDP 读写缓冲上限拉至 **64MB**，专为 QUIC/Hysteria2 高并发抗丢包优化。
2. **双协议同端口极速引擎（官方最新版 Xray-core 26.x+）**：
   - **主力通道 — Hysteria2 + Brutal (`100 Mbps`)**：基于 QUIC 多路复用保持热连接，省去每次请求的 TCP/TLS 跨洋握手等待（实测美西节点 TLS 握手从 ~1.0s 降至 **0.17~0.19s**），晚高峰电信国际出口丢包场景下仍可稳定跑出几倍吞吐；内置 EC 证书并自动计算 **`pinSHA256`** 指纹。
   - **晚高峰防 QoS — `nftables` UDP 端口跳跃 (`20000-50000`)**：自动配置 `nftables`（或 `iptables`）将 `20000-50000` UDP 流量重定向到主端口，降低单一 UDP 端口在高峰期被运营商限速的概率。
   - **备用通道 — VLESS + XTLS-Reality**：真实合法大厂 TLS 伪装，保留作全客户端兼容备用。
   - **纯 IPv4 自动识别**：自动探测公网 IPv6 状态，无 IPv6 时默认启用 `UseIPv4`，消除 Xray 尝试无效 AAAA 解析导致的延迟卡顿。
3. **全自动配置防火墙端口放行**（兼容 `ufw` / `firewall-cmd` / `iptables` / `nftables`）。
4. **支持老节点“无损原位升级”**：之前运行过旧版脚本的机器，再次运行选择 **`2. 无损升级现有节点`**，会完整保留原有端口与密钥，直接补齐 Hysteria2 + 端口跳跃 + 64MB 调优。
5. **在终端一键打印**：
   - 📋 `hysteria2://`（主力极速 + 端口跳跃双版本）与 `vless://`（备用）导入链接
   - 📱 手机即时扫码二维码 (ASCII QR Code)
   - 💻 Windows / macOS (`v2rayN`) 一键秒级导入及 Tun 防回环设置指引
6. **安装系统全局指令**：后续在 VPS 任何位置输入 `vpn` 即可随时重新调出菜单。

---

## 📱 全平台客户端连接推荐

为了让 **Antigravity IDE、终端命令、Git、浏览器、Python** 全局生效，建议在客户端中开启 **TUN 虚拟网卡模式**：

| 平台 | 推荐客户端 | 下载地址 | 使用说明 |
| :--- | :--- | :--- | :--- |
| **Windows** | **v2rayN (V7.20+)** | [GitHub Releases](https://github.com/2dust/v2rayN/releases) | 复制上方 `hysteria2://` 链接在主界面按 `Ctrl+V` 一键导入；若打开底部 **【启用 Tun】**，建议在 **设置 → 参数设置 → Tun 模式设置 → 路由排除地址** 填入 `你的服务器IP/32`，发往服务器的流量就不经过虚拟网卡 |
| **macOS** | **v2rayN (Mac版)** / **Sing-box** | [GitHub Releases](https://github.com/2dust/v2rayN/releases) | 复制链接导入节点，打开 **【启用 Tun】**（按提示输入系统密码），同样排除服务器 IP |
| **iOS** | **Shadowrocket (小火箭)** / **Sing-box** | App Store (海外区) | 手机打开软件，直接扫描脚本生成的二维码即可秒连（全面支持 Hysteria2 与 Reality） |
| **Android** | **v2rayNG** | [GitHub Releases](https://github.com/2dust/v2rayNG/releases) | 点击右上角 `+` 扫描终端二维码，右下角开启连接。[安卓图文步骤](https://lab.gkismet.com/antivpn/android-v2rayng.html) |

### ⚡ Windows `v2rayN` 客户端一键极速调优工具（免手动配参数）

如果你觉得在 Windows 版 `v2rayN` 里手动找 **Tun 协议栈 / 路由排除地址 / FakeIP / Hysteria2 Brutal 速率** 太麻烦，可以直接下载本仓库提供的纯绿色一键调优脚本（无需安装 Python，Windows 自带 PowerShell 即可运行）：

- 👉 **直接下载运行**：[**v2rayN-Optimize.bat（点击下载）**](https://github.com/gkismet/antivpn/raw/main/tools/v2rayN-Optimize.bat)

**双击运行后全自动为你完成：**
1. **自动定位 `v2rayN` 目录并备份配置**（自动安全关闭运行中的 `v2rayN`，避免修改被覆盖）。
2. **自动提取服务器 IP 写入 Tun 排除路由 (`RouteExcludeAddress`)**（也可按提示补充额外服务器 IP），彻底避免虚拟网卡流量回环降速。
3. **一次性开启全部提速参数**：`Tun Stack = system`、`MTU = 1500`、`Hysteria2` 绑定 `Xray` 核心并开启 `100Mbps` Brutal 抗丢包、开启 `FakeIP` / `GlobalFakeIp` 秒连优化。
4. **本地系统体检**：自动锁定无线网卡电源「最高性能」，并排查 iPhone USB 个人热点抢路由或 `Killer / SmartByte` 后台限速服务。
5. **自动重启 `v2rayN`**：重启后建议把主界面底部路由下拉框选为 **`V4-绕过大陆(Whitelist)`**，避免 Windows 更新抢占海外代理带宽。

---

## 🛠️ VPS 常用管理命令

安装完成后，在 VPS 终端直接执行：
```bash
vpn
```
即可调出交互式管理菜单：
- 一键全新部署双协议极速节点
- **无损升级现有节点**（老节点一键补齐 Hysteria2 + 端口跳跃 + 64MB 调优）
- 查看当前节点链接、二维码与客户端导入指引
- 单独检查并应用 BBR + 64MB 内核网络调优
- 重启 AntiVPN 核心服务 / 一键彻底卸载清理

---

## ⚖️ 免责声明 (Disclaimer)

本项目仅用于个人学习、开发测试及合法学术科研网络加速用途。请遵守当地法律法规，严禁利用本项目从事任何违法违规网络活动。
