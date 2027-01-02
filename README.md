# AntiVPN：一条命令自建节点 (Hysteria2 Brutal + VLESS-Reality + BBR)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Ubuntu%20%7C%20Debian%20%7C%20CentOS%20%7C%20AlmaLinux-green.svg)]()
[![Protocol](https://img.shields.io/badge/Protocol-Hysteria2%20%2B%20VLESS--Reality-orange.svg)]()
[![Optimization](https://img.shields.io/badge/Acceleration-BBR%20%2B%20Brutal%20%2B%20UDP%20Hopping-purple.svg)]()
[![YouTube](https://img.shields.io/badge/YouTube-视频教程-red?logo=youtube)](https://youtu.be/QffpVL8yazw)
[![Telegram 补货雷达](https://img.shields.io/badge/Telegram-%40novixlink__restock%20实时补货雷达-26A5E4?logo=telegram&logoColor=white)](https://t.me/novixlink_restock)

**简体中文** | [English](README.en.md)

> 一条命令，把一台新 VPS 装成只有你自己用的节点。不用买域名，不用配证书，装完直接给出导入链接和二维码，Windows、macOS、iOS、安卓的常用客户端都能用。
>
> 适合外贸办公、科研检索、用 AI 工具做开发的人。
>
> 🔔 **美西住宅 IP 实时补货雷达**：NovixLink NTT / GTT / CG 常 **1 分钟闪补秒空**，人工刷网页很难抢到 → 免费订阅 [**`@novixlink_restock`**](https://t.me/novixlink_restock)（上架 30 秒内推送，售罄自动原地更新不刷屏；个人非官方频道，消息含推广链接）。

---

## ⚡ 快速开始

**1. 准备一台海外 VPS**，系统选 **Debian 12 或 Ubuntu 22.04 / 24.04**。还没有的话，看下面的[怎么选 VPS](#vps)。

**2. 用 SSH 登录**，复制这一行运行：

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/gkismet/antivpn/main/install.sh)
```

**3. 把屏幕上的链接导入客户端。** 三条链接用哪条，看[这篇说明](https://lab.gkismet.com/antivpn/hysteria2-vless.html)。

脚本只有一个文件，要用 root 运行，建议先看一遍 [`install.sh`](install.sh) 再装。

📺 跟着视频做：[新版脚本教程，12 分钟](https://youtu.be/QffpVL8yazw) · 📖 看图文：[部署教程](https://lab.gkismet.com/antivpn/guide.html)

### 脚本做了什么
1. **Linux 内核与缓冲区深度调优**：自动开启 `BBR + fq`、开启 `tcp_fastopen=3`、关闭空闲慢启动退化（`tcp_slow_start_after_idle=0`），并将 TCP/UDP 读写缓冲上限拉至 **64MB**，专为 QUIC/Hysteria2 高并发抗丢包优化。
2. **双协议同端口极速引擎（官方最新版 Xray-core 26.x+）**：
   - **主力通道 — Hysteria2 + Brutal (`100 Mbps`)**：基于 QUIC 多路复用保持热连接，省去每次请求的 TCP/TLS 跨洋握手等待（实测美西节点 TLS 握手从约 1.0 秒降到 **0.17 到 0.19 秒**），线路丢包时，掉速通常比普通 TCP 少；内置 EC 证书并自动计算 **`pinSHA256`** 指纹。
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

<a id="vps"></a>

## 🖥️ 怎么选 VPS

> 📢 **先说清楚：** 下面的 NovixLink 链接是推广链接，你通过它购买，我有返佣，你的价格不变。我自己买过、在用的只有它的 NTT 线路。

👉 **[去 NovixLink 官网（推广链接）](https://lab.gkismet.com/antivpn/go.html?f=gh_readme)** · [现在哪款有货（实时）](https://lab.gkismet.com/antivpn/novixlink-stock.html) · [🔔 免费 Telegram 补货提醒](https://t.me/novixlink_restock) · [我的测评](https://lab.gkismet.com/antivpn/review.html)

| 你的情况 | 线路 | 配置 | 月付 |
| :--- | :--- | :--- | :--- |
| 人在中国大陆，直接连 | NTT / GTT 线路 Lite（LAX-CUPN / LAX-CUPG） | 1 核 / 768MB / 10GB，100Mbps，每月 500GB | $7.99 CAD（约 ¥40） |
| 预算最低，人在海外或已有加速线路 | CG 线路 Lite（LAX-BGP） | 1 核 / 768MB / 10GB，1Gbps，每月 1000GB | $5.99 CAD（约 ¥30） |
| 流量用得多 | CG 线路 Basic（LAX-BGP） | 1 核 / 1GB / 10GB，1.25Gbps，每月 2000GB | $9.99 CAD（约 ¥50） |

- **这几款官网写明是美国住宅 IP。** 能不能用某个网站，还要看账号、所在地区和平台规则，IP 类型保证不了什么。
- **NTT、GTT 回程有大陆优化，CG 没有。**
- **它们常常售罄。** 按公开监测，2026-11-29 到 12-28 有完整记录的 28 天里，25 天第一批在北京时间 13:08 到 13:21 上架，NTT Lite 一半日子 7 分钟左右就卖完，卖完后一小时内多半还会再上。想抢就提前[注册账号（推广链接）](https://lab.gkismet.com/antivpn/go.html?f=gh_prereg)并保持登录。这是过去的记录，不是官方时间表。
- **热门线常断货，不想守着刷：** 订阅免费的 **[Telegram 补货提醒 @novixlink_restock](https://t.me/novixlink_restock)**（非官方，首批上架和稳住库存实时推送，消息里含推广链接）。
- **付款前先测线路。** 同一条线路，早上和晚上能差很多。[17 条美国线路每小时实测](https://lab.gkismet.com/antivpn/us-vps-line-test.html)里有一条命令，40 秒左右测完你家到每条线路的延迟和丢包。
- **买到后先验货、记到期日：** 付款 24 小时内趁退款期按 [24 小时验货清单](https://lab.gkismet.com/antivpn/vps-first-24h.html) 核对线路和 IP，再在 [我的 VPS](https://lab.gkismet.com/antivpn/my-vps.html)（免注册，只存本机）记下到期日防漏续停机。
- **买了不会装？** 通过上面的链接购买，可以在 Telegram 私信 [@tala_alicia](https://t.me/tala_alicia)（先发订单截图），[免费 1 对 1 帮你装](https://lab.gkismet.com/antivpn/guide.html#help)。

价格是 2026-12-28 核对的，以官网为准。

**常用的几篇：** [几点补货、怎么抢](https://lab.gkismet.com/antivpn/novixlink-restock.html) · [几家便宜住宅 IP 横评](https://lab.gkismet.com/antivpn/cheap-residential-ip-vps.html) · [住宅 IP、双 ISP、原生 IP 是什么意思](https://lab.gkismet.com/antivpn/ip-terms.html) · [检测你的 IP](https://lab.gkismet.com/antivpn/ip-check.html) · [v2rayN 开 TUN 模式](https://lab.gkismet.com/antivpn/tun-mode.html) · [全部文章](https://lab.gkismet.com/antivpn/)

---

## ⚖️ 免责声明 (Disclaimer)

本项目仅用于个人学习、开发测试及合法学术科研网络加速用途。请遵守当地法律法规，严禁利用本项目从事任何违法违规网络活动。
