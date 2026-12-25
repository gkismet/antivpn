# Codex 本地网络排查与修复工具（Windows 通用版 v1.0）

专治 Windows 上使用代理（v2rayN / Clash Verge / Mihomo / FlClash 等）运行 Codex 时，频繁出现 **「正在重连 / Reconnecting 1/5 → 5/5」**、回答卡死或中途断流的问题。

> **安全透明**：纯开源文本脚本、不安装软件、不上传任何数据、修改任何配置前自动备份、随时支持一键还原；且全脚本零 PowerShell 模块依赖（纯 `.NET` 写法），即使目标电脑 `PSModulePath` 损坏或杀软拦截模块也能正常跑通。

---

## 一、怎么用（2 步）

1. 解压整个 `codex-network-fix` 文件夹到任意目录（例如桌面）。
2. 双击 **`双击运行_Codex网络排查与修复.bat`**。
   - 默认先做 **100% 只读体检**，并输出一份**脱敏诊断摘要**（不含 IP 和本地用户名，可直接复制求助）。
   - 体检完成后再由你按菜单选择是否修复（直接回车即不做任何修改）。

---

## 二、它怎么定位「重连 5 次」的根因？

国内 Windows 用户遇到 Codex 重连 5 次，90% 集中在以下几类原因，脚本会逐项测清楚：

1. **只开系统代理、没开 TUN**：新版 Codex 默认 `respect_system_proxy = false`，浏览器正常但 Codex 的 WebSocket 绕过系统代理超时。
   - 脚本会自动用 `codex doctor --network-only` 对照 `--enable respect_system_proxy`；只要开开关就能拿到 `HTTP 101 Switching Protocols`，直接推荐 **[1] 启用官方开关**（无痛、保留 WebSocket）。
2. **已开 TUN / 已走代理，但线路丢包高（如电信 163 晚高峰）**：WebSocket 长连接抗丢包差，中途断流触发 5 次重连。
   - 推荐选 **[2] 禁用 WebSocket 改走 HTTP/SSE**（自动备份 `config.toml`）。
   - **自动防误伤**：脚本会自动区分你是「ChatGPT 账号登录」「OpenAI API Key」还是「第三方中转站」；如果检测到第三方中转站，**不会**强行覆盖你的 `config.toml`，只告诉你手动添加一行 `supports_websockets = false`。
3. **隐性本地环境雷区**：
   - TUN 与 Windows 系统代理同时开启冲突；
   - 本机公网 **IPv6 泄漏或半通超时**；
   - 系统时钟偏差超过 2 分钟导致 TLS/OAuth 异常；
   - 失效的 `HTTP_PROXY` / `OPENAI_BASE_URL` 环境变量；
   - 360 / 火绒等安全软件拦截 HTTPS 流量；
   - 节点出口地区落在了不支持地区（CN / HK / MO / RU）或返回 `403` 风控。

---

## 三、命令行参数（进阶）

- 仅只读诊断（不弹菜单）：`双击运行_Codex网络排查与修复.bat -DiagnoseOnly`
- 一键还原备份：`双击运行_Codex网络排查与修复.bat -Restore`（或在交互菜单里输入 `R`）

---

## 四、改完后记得做

1. **彻底退出 Codex 再重开**（任务管理器确认无 `codex.exe` 残留）。
2. 建议更新到较新版本的 Codex 客户端。
3. 未来 Codex 升级后如果想恢复官方默认 WebSocket，随时重新双击脚本输入 `R` 即可一键还原。
