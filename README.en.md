# AntiVPN: one-command self-hosted proxy node (Hysteria2 Brutal + VLESS-Reality + BBR)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Ubuntu%20%7C%20Debian%20%7C%20CentOS%20%7C%20AlmaLinux-green.svg)]()
[![Protocol](https://img.shields.io/badge/Protocol-Hysteria2%20%2B%20VLESS--Reality-orange.svg)]()
[![Telegram Restock Radar](https://img.shields.io/badge/Telegram-%40novixlink__restock%20Live%20Alerts-26A5E4?logo=telegram&logoColor=white)](https://t.me/novixlink_restock)

[简体中文](README.md) | **English**

A small shell script that turns a fresh VPS into a private, single-user proxy node in about a minute. It is meant for remote work, research, and development with tools such as ChatGPT, Claude, Cursor and Antigravity, where you want all your traffic to leave from one stable IP that only you use.

> 🔔 **US Residential IP Restock Radar:** NovixLink NTT / GTT / CG lines often sell out within 1 minute of restocking → follow [**`@novixlink_restock`**](https://t.me/novixlink_restock) for free Telegram alerts within 30s (auto-edited when sold out; unofficial Chinese channel, contains affiliate links).

- No domain name and no TLS certificate to set up.
- Prints import links and a QR code in the terminal when it finishes.
- Works with the common clients on Windows, macOS, iOS and Android.

Guides (Chinese): <https://lab.gkismet.com/antivpn/> · Which of the three links to use (Chinese): <https://lab.gkismet.com/antivpn/hysteria2-vless.html> · NovixLink review (English): <https://lab.gkismet.com/antivpn/review-en.html>

---

## Quick start

SSH into your VPS as root and run:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/gkismet/antivpn/main/install.sh)
```

Recommended systems: Debian 12, or Ubuntu 22.04 / 24.04.

The script is a single file. Read [`install.sh`](install.sh) before you run it, as you should with any script that runs as root.

After installation, type `vpn` anywhere on the server to open the menu again.

---

## What the script does

1. **Kernel network tuning.** Enables `BBR + fq` and `tcp_fastopen=3`, turns off slow start after idle, and raises the TCP/UDP buffer limits to 64 MB, which helps QUIC under packet loss.
2. **Installs the current Xray-core and configures two protocols on one port.**
   - **Hysteria2 with Brutal (main channel).** QUIC keeps a warm multiplexed connection, so requests skip the repeated TCP and TLS handshakes across the Pacific. In the author's test against a US West Coast node, TLS handshake time went from about 1.0 s to 0.17–0.19 s. A self-signed EC certificate is generated and its `pinSHA256` fingerprint is put into the link.
   - **UDP port hopping (`20000-50000`).** `nftables` (or `iptables`) redirects that UDP range to the main port, which makes it less likely that a carrier rate-limits a single UDP port at peak hours.
   - **VLESS + XTLS-Reality (fallback).** Kept for clients that do not support Hysteria2.
   - **IPv4-only detection.** If the server has no public IPv6, the script sets `UseIPv4` so Xray does not stall on AAAA lookups.
3. **Opens the firewall ports** on `ufw`, `firewalld`, `iptables` or `nftables`.
4. **Upgrades an existing node in place.** If you ran an older version, choose the in-place upgrade option in the menu. It keeps your port and keys and adds Hysteria2, port hopping and the buffer tuning.
5. **Prints everything you need to connect:** `hysteria2://` links (with and without port hopping), a `vless://` link, and an ASCII QR code for phones.

---

## Clients

To cover the terminal, Git, IDEs and browsers at once, turn on TUN mode in the client.

| Platform | Client | Notes |
| :--- | :--- | :--- |
| Windows | [v2rayN](https://github.com/2dust/v2rayN/releases) 7.20 or later | Copy the `hysteria2://` link and press `Ctrl+V` in the main window. If you enable TUN mode, add `your-server-ip/32` to the TUN route exclusion list to avoid a routing loop. |
| macOS | [v2rayN](https://github.com/2dust/v2rayN/releases) or sing-box | Import the link, enable TUN mode, and exclude the server IP in the same way. |
| iOS | Shadowrocket or sing-box | Scan the QR code printed by the script. |
| Android | [v2rayNG](https://github.com/2dust/v2rayNG/releases) | Tap `+`, scan the QR code, then connect. The QR code holds link 1 only; to add all three, copy them to the phone and use the clipboard import. Tested on a Pixel 6a on 2026-12-05 ([steps with screenshots, in Chinese](https://lab.gkismet.com/antivpn/android-v2rayng.html)). |

---

## Managing the node

Run `vpn` on the server to open the menu:

- Fresh install of the two-protocol node
- In-place upgrade of an existing node
- Show the current links, QR code and client instructions
- Check and apply the BBR and buffer tuning on its own
- Restart the service, or uninstall and clean up

---

## Which VPS to use

Any VPS with a public IPv4 address and one of the supported systems will work.

The author runs this on a NovixLink VPS with a residential ISP IP. Services such as OpenAI, Anthropic and Google tend to challenge or block datacenter IP ranges more often than IPs that are classified as residential, so the IP type matters for this use case.

**[NovixLink (affiliate link)](https://lab.gkismet.com/antivpn/go.html?f=gh_readme_en)** · **[Live stock & prices](https://lab.gkismet.com/antivpn/novixlink-prices-en.html)** · **[🔔 Free Telegram restock alerts (`@novixlink_restock`)](https://t.me/novixlink_restock)**

| Line | IP type | China route optimization | Monthly price from | Stock on 2026-12-25, 10:11 UTC+8 |
| :--- | :--- | :--- | :--- | :--- |
| CG (LAX-BGP) | US residential | No | $5.99 CAD | Sold out |
| NTT (LAX-CUPN) | US residential | Return route | $7.99 CAD | Sold out |
| GTT (LAX-CUPG) | US residential | Return route | $7.99 CAD | Sold out |

Things to know before buying:

- **The China-optimized lines are sold out most of the time.** According to a public stock monitor, over the 25 days from 2026-11-29 to 2026-12-23, the first batch on the US lines was listed between 13:10 and 13:21 Beijing time (UTC+8) on 21 days (the monitor was down for most of 12-20). It can sell out in as little as one minute, and small re-listings often follow ([timetable and data source, in Chinese](https://lab.gkismet.com/antivpn/novixlink-restock.html#pattern)). This is a record, not a schedule. If you want a plan, [create an account](https://lab.gkismet.com/antivpn/go.html?f=gh_en_prereg) (affiliate link) in advance and stay logged in; the "notify me on restock" button also requires login. The CG line has no China route optimization, so a direct connection from mainland China can be slow at peak hours.
- **What NovixLink guarantees about the IP is narrow.** Their delivery standard is the first-delivery result in IPLense quick mode: the ASN and the operating company are both typed "ISP", and the IP is marked residential. Results from other IP checkers, risk scores, whether a given platform works, and speed are not covered.
- **There are no coupon codes.** Support confirmed this on 2026-12-01.
- Prices and stock are what the official site showed on the date above. Check the site for the current state.

**After buying (checklist, renewal reminder & free install help):**
- Check your IP and route within the 24-hour refund window using the [24-hour inspection checklist (Chinese)](https://lab.gkismet.com/antivpn/vps-first-24h.html), and save your renewal date locally (no sign-up) in [My VPS](https://lab.gkismet.com/antivpn/my-vps.html).
- **Can't get it installed?** If you bought a NovixLink VPS through the affiliate link above, message [@tala_alicia](https://t.me/tala_alicia) on Telegram with your order screenshot and I'll install the script for you, free (1-on-1 personal help from the author, not NovixLink support; [details](https://lab.gkismet.com/antivpn/guide.html#help)).

More detail: [NovixLink review with test results](https://lab.gkismet.com/antivpn/review-en.html). Daily stock for all lines (Chinese): <https://lab.gkismet.com/antivpn/novixlink-stock.html>. Restock alerts (unofficial Telegram channel, Chinese): <https://t.me/novixlink_restock>.

> **Disclosure.** The NovixLink link above is an affiliate link. If you buy through it, the author earns a commission and your price stays the same. This is what pays for maintaining the project.

---

## Disclaimer

This project is for personal learning, development and testing, and lawful remote work or research. You are responsible for complying with the laws and regulations that apply where you live and where your server is located, and with the terms of service of your VPS provider and of the services you access.

## License

[MIT](LICENSE)
