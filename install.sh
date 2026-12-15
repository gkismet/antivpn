#!/usr/bin/env bash
# ==============================================================================
# 项目名称: AntiVPN - 一键自建高速抗封锁节点 (专为 AI 工具/外网全平台优化)
# 适用系统: Ubuntu / Debian / CentOS / AlmaLinux / Rocky
# 支持协议: Hysteria2 (Brutal 抗丢包 + UDP 端口跳跃) + VLESS + XTLS-Reality (双协议共存)
# ==============================================================================

# -------------- [在此处修改你的推广与频道信息] --------------
AUTHOR_NAME="我的科技频道"
AFF_VPS_NAME="NovixLink 原生双ISP住宅IP (中国优化高速云)"
AFF_VPS_URL="https://lab.gkismet.com/antivpn/go.html?f=gh_install"  # 👈 用户的专属 VPS 返佣推广链接
YOUTUBE_CHANNEL="https://youtu.be/1YFYq-buko0"  # 👈 你的 YouTube 视频教程链接
TG_GROUP="https://t.me/yourgroup"                  # 👈 你的 TG 交流群（可选）
SCRIPT_URL="https://raw.githubusercontent.com/gkismet/antivpn/main/install.sh"  # 👈 本脚本 raw 地址（用于安装 vpn 快捷命令）
# -------------------------------------------------------------

# 字体颜色
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
PLAIN='\033[0m'
BOLD='\033[1m'

CONFIG_DIR="/usr/local/etc/antivpn"
CONFIG_FILE="${CONFIG_DIR}/config.json"
INFO_FILE="${CONFIG_DIR}/node_info.env"
CERT_DIR="${CONFIG_DIR}/certs"
NFT_FILE="${CONFIG_DIR}/antivpn_hy2.nft"
SYSCTL_FILE="/etc/sysctl.d/99-zz-antivpn-tuning.conf"
HY2_HOP_RANGE="20000-50000"
HY2_BRUTAL_UP="100mbps"
HY2_BRUTAL_DOWN="100mbps"
FALLBACK_XRAY_VER="v26.11.9"

# 检查 root 权限
check_root() {
    if [[ $EUID -ne 0 ]]; then
        echo -e "${RED}[错误]${PLAIN} 此脚本必须以 root 权限运行！请使用 'sudo -i' 或以 root 用户登录。"
        exit 1
    fi
}

# 打印横幅与推广信息
print_banner() {
    clear
    echo -e "${CYAN}${BOLD}"
    cat << "EOF"
    ___          __  _ _    ______  _   __
   /   |  ____  / /_(_) |  / / __ \/ | / /
  / /| | / __ \/ __/ / / | / / /_/ /  |/ / 
 / ___ |/ / / / /_/ / /| |/ / ____/ /|  /  
/_/  |_/_/ /_/\__/_/_/ |___/_/   /_/ |_/   
EOF
    echo -e "${PLAIN}"
    echo -e "${BOLD}${PURPLE}==================================================================${PLAIN}"
    echo -e " 🚀 ${GREEN}${BOLD}AntiVPN 极速抗封锁节点一键部署工具${PLAIN} (Hysteria2 Brutal + Reality + BBR)"
    echo -e " 👨‍💻 制作维护: ${CYAN}${AUTHOR_NAME}${PLAIN}"
    echo -e " 📺 YouTube:  ${BLUE}${YOUTUBE_CHANNEL}${PLAIN}"
    echo -e " 🎁 特惠 VPS: ${YELLOW}${AFF_VPS_NAME}${PLAIN}"
    echo -e " 🔗 购买链接: ${YELLOW}${AFF_VPS_URL}${PLAIN}"
    echo -e "    (推广链接：通过此链接购买作者可获得返佣，你的价格不变)"
    echo -e "${BOLD}${PURPLE}==================================================================${PLAIN}"
    echo ""
}

# 检测系统架构与包管理器
check_os() {
    if [[ -f /etc/os-release ]]; then
        source /etc/os-release
        OS_ID=$ID
    else
        echo -e "${RED}[错误]${PLAIN} 无法识别当前操作系统！"
        exit 1
    fi

    ARCH=$(uname -m)
    case "$ARCH" in
        x86_64 | amd64) XRAY_ARCH="64" ;;
        aarch64 | arm64) XRAY_ARCH="arm64-v8a" ;;
        *)
            echo -e "${RED}[错误]${PLAIN} 暂不支持的架构: $ARCH"
            exit 1
            ;;
    esac
}

# 开启 BBR 与大缓冲内核调优 (64MB TCP/UDP + TFO + fq)
enable_bbr() {
    echo -e "${BLUE}[1/5] 正在开启 BBR 拥塞控制与大缓冲网络内核调优...${PLAIN}"
    mkdir -p /etc/sysctl.d
    cat << 'EOF' > "$SYSCTL_FILE"
# AntiVPN 高性能网络与 QUIC/Hysteria2 缓冲区调优
net.core.default_qdisc = fq
net.ipv4.tcp_congestion_control = bbr
net.core.rmem_max = 67108864
net.core.wmem_max = 67108864
net.core.rmem_default = 1048576
net.core.wmem_default = 1048576
net.core.optmem_max = 65536
net.core.netdev_max_backlog = 16384
net.ipv4.tcp_rmem = 4096 131072 67108864
net.ipv4.tcp_wmem = 4096 65536 67108864
net.ipv4.udp_rmem_min = 16384
net.ipv4.udp_wmem_min = 16384
net.ipv4.tcp_fastopen = 3
net.ipv4.tcp_slow_start_after_idle = 0
net.ipv4.tcp_mtu_probing = 1
net.ipv4.tcp_notsent_lowat = 16384
EOF
    sysctl --system > /dev/null 2>&1 || sysctl -p "$SYSCTL_FILE" > /dev/null 2>&1 || true

    if ! sysctl net.ipv4.tcp_congestion_control 2>/dev/null | grep -q bbr; then
        grep -q '^net.core.default_qdisc=fq' /etc/sysctl.conf 2>/dev/null || echo "net.core.default_qdisc=fq" >> /etc/sysctl.conf
        grep -q '^net.ipv4.tcp_congestion_control=bbr' /etc/sysctl.conf 2>/dev/null || echo "net.ipv4.tcp_congestion_control=bbr" >> /etc/sysctl.conf
        sysctl -p > /dev/null 2>&1 || true
    fi

    if sysctl net.ipv4.tcp_congestion_control 2>/dev/null | grep -q bbr; then
        local CUR_RMEM
        CUR_RMEM=$(sysctl -n net.core.rmem_max 2>/dev/null || echo "default")
        echo -e "${GREEN}✓ BBR + FQ + 64MB 内核网络调优已生效 (rmem_max=${CUR_RMEM})。${PLAIN}"
    else
        echo -e "${YELLOW}! 开启 BBR 失败，可能受限于当前 VPS 虚拟化类型 (如 OpenVZ/LXC)。${PLAIN}"
    fi
}

# 安装基础依赖（含 nftables 用于 UDP 端口跳跃）
install_dependencies() {
    echo -e "${BLUE}[2/5] 正在安装系统基础工具与 nftables...${PLAIN}"
    if [[ "$OS_ID" == "ubuntu" || "$OS_ID" == "debian" ]]; then
        export DEBIAN_FRONTEND=noninteractive
        apt-get update -y -q > /dev/null 2>&1
        apt-get install -y -q curl wget tar unzip jq qrencode openssl socat ca-certificates nftables > /dev/null 2>&1
    elif [[ "$OS_ID" == "centos" || "$OS_ID" == "almalinux" || "$OS_ID" == "rocky" ]]; then
        yum install -y -q epel-release > /dev/null 2>&1
        yum install -y -q curl wget tar unzip jq qrencode openssl socat ca-certificates nftables > /dev/null 2>&1
    else
        echo -e "${YELLOW}! 未识别的系统 ($OS_ID)，跳过自动安装依赖，请确保已安装 curl unzip jq openssl nft。${PLAIN}"
    fi

    local missing=()
    for cmd in curl unzip jq openssl shuf; do
        command -v "$cmd" > /dev/null 2>&1 || missing+=("$cmd")
    done
    if (( ${#missing[@]} > 0 )); then
        echo -e "${RED}[错误]${PLAIN} 以下必需工具安装失败: ${missing[*]}"
        echo -e "        请手动安装后重试，例如: ${CYAN}apt-get install -y ${missing[*]}${PLAIN}"
        exit 1
    fi
    command -v qrencode > /dev/null 2>&1 || echo -e "${YELLOW}! qrencode 未安装，将不显示二维码（不影响使用）。${PLAIN}"
    command -v nft > /dev/null 2>&1 || command -v iptables > /dev/null 2>&1 || echo -e "${YELLOW}! 未检测到 nft/iptables，UDP 端口跳跃将跳过，但主端口直连依然可用。${PLAIN}"
    echo -e "${GREEN}✓ 基础工具包就绪。${PLAIN}"
}

# 检测网卡与 IPv4/IPv6 网络能力
detect_net_env() {
    DEFAULT_IF=$(ip -o -4 route show to default 2>/dev/null | awk '{print $5; exit}')
    [[ -z "$DEFAULT_IF" ]] && DEFAULT_IF="eth0"

    if ip -6 route show default 2>/dev/null | grep -q .; then
        OUTBOUND_DOMAIN_STRATEGY="AsIs"
        DNS_QUERY_STRATEGY="UseIP"
    else
        # 纯 IPv4 服务器强制 UseIPv4，避免 Xray 解析 AAAA 记录空等卡顿
        OUTBOUND_DOMAIN_STRATEGY="UseIPv4"
        DNS_QUERY_STRATEGY="UseIPv4"
    fi

    SSH_PORT=$(ss -tlnp 2>/dev/null | awk '/sshd/{print $4}' | awk -F: '{print $NF}' | head -n1)
}

# 获取 VPS 公网 IP
get_public_ip() {
    SERVER_IP=$(curl -s4m 5 https://api.ipify.org || curl -s4m 5 https://ip.sb || curl -s4m 5 https://icanhazip.com)
    if [[ -z "$SERVER_IP" ]]; then
        echo -e "${YELLOW}未能自动探测到 IPv4，请输入你的 VPS 公网 IP:${PLAIN}"
        read -rp "IP: " SERVER_IP
    fi
}

# 安装或更新最新 Xray 核心 (需 >= 26.x 支持原生 Hysteria2 服务端)
ensure_xray_binary() {
    local skip_if_modern="${1:-false}"
    mkdir -p "$CONFIG_DIR" /usr/local/bin

    if [[ "$skip_if_modern" == "true" && -x /usr/local/bin/xray ]]; then
        local cur_major
        cur_major=$(/usr/local/bin/xray version 2>/dev/null | awk 'NR==1{split($2,a,"."); print a[1]}')
        if [[ "$cur_major" =~ ^[0-9]+$ ]] && (( cur_major >= 26 )); then
            echo -e "${GREEN}✓ 当前 Xray 核心版本 ($(/usr/local/bin/xray version 2>/dev/null | awk 'NR==1{print $2}')) 已支持 Hysteria2，无需重下。${PLAIN}"
            return 0
        fi
    fi

    echo -e "${BLUE}[3/5] 正在部署最新 Xray-core 原生网络引擎...${PLAIN}"
    LATEST_VER=$(curl -sm 10 https://api.github.com/repos/XTLS/Xray-core/releases/latest | jq -r '.tag_name // empty' 2>/dev/null)
    [[ -z "$LATEST_VER" || "$LATEST_VER" == "null" ]] && LATEST_VER="$FALLBACK_XRAY_VER"
    echo -e "    Xray 版本: ${CYAN}${LATEST_VER}${PLAIN}"

    TMP_ZIP=$(mktemp /tmp/xray.XXXXXX)
    DOWNLOAD_URL="https://github.com/XTLS/Xray-core/releases/download/${LATEST_VER}/Xray-linux-${XRAY_ARCH}.zip"

    if ! curl -fsSL "$DOWNLOAD_URL" -o "$TMP_ZIP" || [[ ! -s "$TMP_ZIP" ]]; then
        rm -f "$TMP_ZIP"
        echo -e "${RED}[错误]${PLAIN} 下载 Xray 核心失败，请检查 VPS 外网连通性！"
        exit 1
    fi

    if ! unzip -q -o "$TMP_ZIP" xray -d /usr/local/bin/; then
        rm -f "$TMP_ZIP"
        echo -e "${RED}[错误]${PLAIN} 解压 Xray 核心失败（下载文件可能不完整），请重试！"
        exit 1
    fi
    chmod +x /usr/local/bin/xray
    rm -f "$TMP_ZIP"
}

# 生成/读取 Hysteria2 专属 EC 证书并提取 pinSHA256 指纹 (兼容 Xray 26.2.6+)
ensure_hy2_cert() {
    mkdir -p "$CERT_DIR"
    if [[ ! -s "${CERT_DIR}/hy2.crt" || ! -s "${CERT_DIR}/hy2.key" ]]; then
        openssl ecparam -name prime256v1 -genkey -noout -out "${CERT_DIR}/hy2.key"
        openssl req -x509 -new -key "${CERT_DIR}/hy2.key" -out "${CERT_DIR}/hy2.crt" \
            -subj "/CN=${DEST_SNI}" -days 3650 2>/dev/null
        chmod 600 "${CERT_DIR}/hy2.key"
    fi
    HY2_PIN_SHA256=$(openssl x509 -in "${CERT_DIR}/hy2.crt" -noout -fingerprint -sha256 | awk -F= '{print toupper($2)}' | tr -d '[:space:]')
    if [[ -z "$HY2_PIN_SHA256" ]]; then
        echo -e "${RED}[错误]${PLAIN} 提取 Hysteria2 证书 SHA-256 指纹失败！"
        exit 1
    fi
}

# 写入 Xray 双协议服务端配置 (VLESS-Reality TCP + Hysteria2 Brutal UDP)
write_xray_config() {
    cat << EOF > "$CONFIG_FILE"
{
  "log": {
    "loglevel": "warning"
  },
  "dns": {
    "servers": [
      "1.1.1.1",
      "8.8.8.8"
    ],
    "queryStrategy": "${DNS_QUERY_STRATEGY}"
  },
  "inbounds": [
    {
      "tag": "vless-reality-in",
      "port": ${LISTEN_PORT},
      "protocol": "vless",
      "settings": {
        "clients": [
          {
            "id": "${UUID}",
            "flow": "xtls-rprx-vision"
          }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "tcp",
        "security": "reality",
        "realitySettings": {
          "show": false,
          "dest": "${DEST_TARGET}",
          "xver": 0,
          "serverNames": [
            "${DEST_SNI}"
          ],
          "privateKey": "${PRIVATE_KEY}",
          "shortIds": [
            "${SHORT_ID}"
          ]
        },
        "sockopt": {
          "tcpFastOpen": true,
          "tcpKeepAliveInterval": 30,
          "tcpcongestion": "bbr"
        }
      },
      "sniffing": {
        "enabled": true,
        "destOverride": ["http", "tls", "quic"]
      }
    },
    {
      "tag": "hysteria2-in",
      "port": ${LISTEN_PORT},
      "protocol": "hysteria",
      "settings": {
        "version": 2,
        "clients": [
          {
            "auth": "${UUID}"
          }
        ]
      },
      "streamSettings": {
        "network": "hysteria",
        "security": "tls",
        "tlsSettings": {
          "alpn": ["h3"],
          "certificates": [
            {
              "certificateFile": "${CERT_DIR}/hy2.crt",
              "keyFile": "${CERT_DIR}/hy2.key"
            }
          ]
        },
        "hysteriaSettings": {
          "version": 2
        },
        "finalmask": {
          "quicParams": {
            "congestion": "brutal",
            "brutalUp": "${HY2_BRUTAL_UP}",
            "brutalDown": "${HY2_BRUTAL_DOWN}"
          }
        }
      },
      "sniffing": {
        "enabled": true,
        "destOverride": ["http", "tls", "quic"]
      }
    }
  ],
  "outbounds": [
    {
      "protocol": "freedom",
      "tag": "direct",
      "streamSettings": {
        "sockopt": {
          "tcpFastOpen": true,
          "tcpKeepAliveInterval": 30,
          "tcpcongestion": "bbr",
          "domainStrategy": "${OUTBOUND_DOMAIN_STRATEGY}"
        }
      }
    },
    {
      "protocol": "blackhole",
      "tag": "blocked"
    }
  ]
}
EOF

    if ! /usr/local/bin/xray run -test -config "$CONFIG_FILE" > /dev/null 2>&1; then
        echo -e "${RED}[错误]${PLAIN} 生成的 Xray 配置校验失败，输出详情如下："
        /usr/local/bin/xray run -test -config "$CONFIG_FILE"
        exit 1
    fi
}

# 配置 UDP 端口跳跃 (nftables / iptables fallback) 与防火墙放行 + systemd
setup_service_and_firewall() {
    local HOP_START="${HY2_HOP_RANGE%-*}"
    local HOP_END="${HY2_HOP_RANGE#*-}"
    local PRE_HOP_CMD=""
    local STOP_HOP_CMD=""

    if command -v nft > /dev/null 2>&1; then
        cat << EOF > "$NFT_FILE"
#!/usr/sbin/nft -f
table inet antivpn_hy2
flush table inet antivpn_hy2

table inet antivpn_hy2 {
    chain prerouting {
        type nat hook prerouting priority dstnat; policy accept;
        iifname "${DEFAULT_IF}" udp dport ${HY2_HOP_RANGE} redirect to :${LISTEN_PORT}
    }
}
EOF
        PRE_HOP_CMD="ExecStartPre=-/bin/sh -c 'command -v nft >/dev/null 2>&1 && nft -f ${NFT_FILE}'"
        STOP_HOP_CMD="ExecStopPost=-/bin/sh -c 'command -v nft >/dev/null 2>&1 && nft delete table inet antivpn_hy2 2>/dev/null || true'"
    elif command -v iptables > /dev/null 2>&1; then
        PRE_HOP_CMD="ExecStartPre=-/bin/sh -c 'iptables -t nat -C PREROUTING -i ${DEFAULT_IF} -p udp --dport ${HOP_START}:${HOP_END} -j REDIRECT --to-ports ${LISTEN_PORT} 2>/dev/null || iptables -t nat -I PREROUTING -i ${DEFAULT_IF} -p udp --dport ${HOP_START}:${HOP_END} -j REDIRECT --to-ports ${LISTEN_PORT}'"
        STOP_HOP_CMD="ExecStopPost=-/bin/sh -c 'iptables -t nat -D PREROUTING -i ${DEFAULT_IF} -p udp --dport ${HOP_START}:${HOP_END} -j REDIRECT --to-ports ${LISTEN_PORT} 2>/dev/null || true'"
    fi

    cat << EOF > /etc/systemd/system/antivpn.service
[Unit]
Description=AntiVPN Xray-core Service (VLESS-Reality + Hysteria2 Brutal)
After=network-online.target
Wants=network-online.target

[Service]
ExecStartPre=-/bin/sh -c 'command -v iptables >/dev/null 2>&1 && { iptables -C INPUT -p tcp --dport ${LISTEN_PORT} -j ACCEPT 2>/dev/null || iptables -I INPUT -p tcp --dport ${LISTEN_PORT} -j ACCEPT; iptables -C INPUT -p udp --dport ${LISTEN_PORT} -j ACCEPT 2>/dev/null || iptables -I INPUT -p udp --dport ${LISTEN_PORT} -j ACCEPT; iptables -C INPUT -p udp --dport ${HOP_START}:${HOP_END} -j ACCEPT 2>/dev/null || iptables -I INPUT -p udp --dport ${HOP_START}:${HOP_END} -j ACCEPT; }'
${PRE_HOP_CMD}
ExecStart=/usr/local/bin/xray run -config ${CONFIG_FILE}
${STOP_HOP_CMD}
Restart=always
RestartSec=2
LimitNOFILE=1048576

[Install]
WantedBy=multi-user.target
EOF

    systemctl daemon-reload
    systemctl enable antivpn > /dev/null 2>&1

    # 放行系统防火墙端口 (TCP + UDP 主端口 + UDP 跳跃范围)
    if command -v ufw > /dev/null 2>&1; then
        ufw allow "${LISTEN_PORT}/tcp" > /dev/null 2>&1
        ufw allow "${LISTEN_PORT}/udp" > /dev/null 2>&1
        ufw allow "${HOP_START}:${HOP_END}/udp" > /dev/null 2>&1
    fi
    if command -v firewall-cmd > /dev/null 2>&1 && firewall-cmd --state > /dev/null 2>&1; then
        firewall-cmd --permanent --add-port="${LISTEN_PORT}/tcp" > /dev/null 2>&1
        firewall-cmd --permanent --add-port="${LISTEN_PORT}/udp" > /dev/null 2>&1
        firewall-cmd --permanent --add-port="${HOP_START}-${HOP_END}/udp" > /dev/null 2>&1
        firewall-cmd --reload > /dev/null 2>&1
    fi

    systemctl restart antivpn
    sleep 2
    if ! systemctl is-active --quiet antivpn; then
        echo -e "${RED}[错误]${PLAIN} AntiVPN 服务启动失败，最近日志如下："
        journalctl -u antivpn -n 20 --no-pager
        exit 1
    fi
}

# 生成链接、保存环境文件并安装 vpn 快捷命令
save_info_and_cli() {
    VLESS_URL="vless://${UUID}@${SERVER_IP}:${LISTEN_PORT}?type=tcp&security=reality&pbk=${PUBLIC_KEY}&fp=chrome&sni=${DEST_SNI}&sid=${SHORT_ID}&spx=%2F&flow=xtls-rprx-vision#AntiVPN-Reality-${SERVER_IP}"
    HY2_URL="hysteria2://${UUID}@${SERVER_IP}:${LISTEN_PORT}/?insecure=0&sni=${DEST_SNI}&alpn=h3&pinSHA256=${HY2_PIN_SHA256}#AntiVPN-Hy2-${SERVER_IP}"
    HY2_HOP_URL="hysteria2://${UUID}@${SERVER_IP}:${LISTEN_PORT}/?insecure=0&sni=${DEST_SNI}&alpn=h3&pinSHA256=${HY2_PIN_SHA256}&mport=${HY2_HOP_RANGE}#AntiVPN-Hy2-Hop-${SERVER_IP}"

    cat << EOF > "$INFO_FILE"
SERVER_IP="${SERVER_IP}"
LISTEN_PORT="${LISTEN_PORT}"
UUID="${UUID}"
PUBLIC_KEY="${PUBLIC_KEY}"
PRIVATE_KEY="${PRIVATE_KEY}"
SHORT_ID="${SHORT_ID}"
DEST_SNI="${DEST_SNI}"
DEST_TARGET="${DEST_TARGET}"
HY2_PIN_SHA256="${HY2_PIN_SHA256}"
HY2_HOP_RANGE="${HY2_HOP_RANGE}"
VLESS_URL="${VLESS_URL}"
HY2_URL="${HY2_URL}"
HY2_HOP_URL="${HY2_HOP_URL}"
EOF

    cat << 'EOF' > /usr/local/bin/vpn
#!/usr/bin/env bash
bash /usr/local/etc/antivpn/install.sh
EOF
    chmod +x /usr/local/bin/vpn

    if ! curl -fsSL "$SCRIPT_URL" -o "${CONFIG_DIR}/install.sh"; then
        if [[ -f "$0" ]]; then
            cp "$0" "${CONFIG_DIR}/install.sh"
        else
            echo -e "${YELLOW}! 下载管理脚本失败，'vpn' 快捷命令暂不可用，可重新运行一键安装命令。${PLAIN}"
        fi
    fi
}

# 全新部署双协议节点 (VLESS-Reality + Hysteria2 Brutal + UDP 端口跳跃)
install_xray_dual() {
    ensure_xray_binary "false"
    detect_net_env

    echo -e "${BLUE}[4/5] 正在生成 TLS-Reality + Hysteria2 Brutal 双协议密钥与证书...${PLAIN}"
    KEYS=$(/usr/local/bin/xray x25519)
    PRIVATE_KEY=$(echo "$KEYS" | grep -iE '^private ?key' | head -n1 | awk -F': *' '{print $NF}' | tr -d '[:space:]')
    PUBLIC_KEY=$(echo "$KEYS" | grep -iE '^(public ?key|password)' | head -n1 | awk -F': *' '{print $NF}' | tr -d '[:space:]')
    if [[ -z "$PRIVATE_KEY" || -z "$PUBLIC_KEY" ]]; then
        echo -e "${RED}[错误]${PLAIN} 生成 Reality 密钥失败，xray x25519 输出如下："
        echo "$KEYS"
        exit 1
    fi

    UUID=$(cat /proc/sys/kernel/random/uuid)
    SHORT_ID=$(openssl rand -hex 4)

    # 选在 50001-60000 区间避开 20000-50000 UDP 跳跃段与 SSH 端口
    LISTEN_PORT=$(shuf -i 50001-60000 -n 1)
    while [[ -n "$SSH_PORT" && "$LISTEN_PORT" == "$SSH_PORT" ]]; do
        LISTEN_PORT=$(shuf -i 50001-60000 -n 1)
    done

    DEST_SNI="gateway.icloud.com"
    DEST_TARGET="gateway.icloud.com:443"

    ensure_hy2_cert

    echo -e "${BLUE}[5/5] 正在写入双协议配置并启用 UDP 端口跳跃 (${HY2_HOP_RANGE})...${PLAIN}"
    write_xray_config
    setup_service_and_firewall
    save_info_and_cli

    echo -e "${GREEN}✓ AntiVPN 双协议极速引擎 (Hysteria2 Brutal + Reality) 启动成功！${PLAIN}"
}

# 换过 VPS IP 后，让已保存的链接跟着更新（端口、UUID、密钥都不变）
refresh_server_ip() {
    local OLD_IP="$SERVER_IP" NEW_IP="" LOCAL_IPS="" answer=""
    local IPV4_RE='^([0-9]{1,3}\.){3}[0-9]{1,3}$'
    [[ "$OLD_IP" =~ $IPV4_RE ]] || return 0

    # 保存的 IP 还在本机网卡上，说明没换过
    LOCAL_IPS=$(ip -o -4 addr show scope global 2>/dev/null | awk '{sub(/\/.*/, "", $4); print $4}')
    grep -qxF "$OLD_IP" <<< "$LOCAL_IPS" && return 0

    NEW_IP=$(curl -s4m 5 https://api.ipify.org || curl -s4m 5 https://ip.sb || curl -s4m 5 https://icanhazip.com)
    NEW_IP="${NEW_IP//[[:space:]]/}"
    [[ "$NEW_IP" =~ $IPV4_RE && "$NEW_IP" != "$OLD_IP" ]] || return 0

    # 新 IP 不在网卡上（NAT 机器，或装了 WARP 之类改变出口的软件）时无法确定，让用户决定
    if ! grep -qxF "$NEW_IP" <<< "$LOCAL_IPS"; then
        echo -e "${YELLOW}! 保存的 IP 是 ${OLD_IP}，现在检测到的出口 IP 是 ${NEW_IP}。${PLAIN}"
        read -rp "最近换过 VPS 的 IP 吗？换过输入 y 更新链接，没换过直接回车: " answer
        [[ "$answer" == "y" || "$answer" == "Y" ]] || return 0
    fi

    SERVER_IP="$NEW_IP"
    VLESS_URL="${VLESS_URL//"$OLD_IP"/$NEW_IP}"
    HY2_URL="${HY2_URL//"$OLD_IP"/$NEW_IP}"
    HY2_HOP_URL="${HY2_HOP_URL//"$OLD_IP"/$NEW_IP}"
    sed -i "s/${OLD_IP//./\\.}/${NEW_IP}/g" "$INFO_FILE"
    echo -e "${GREEN}✓ 检测到 VPS 的 IP 已从 ${OLD_IP} 换成 ${NEW_IP}，链接已更新，请重新导入客户端。${PLAIN}"
}

# 无损升级现有节点（保留原有端口 / UUID / Reality 密钥，补齐 Hysteria2 + 端口跳跃 + 64MB 调优）
upgrade_existing_node() {
    if [[ ! -f "$INFO_FILE" ]]; then
        echo -e "${RED}[错误]${PLAIN} 未检测到现有节点信息 ($INFO_FILE)，请先使用选项 1 全新部署！"
        return 1
    fi

    source "$INFO_FILE"
    [[ -z "$DEST_SNI" ]] && DEST_SNI="gateway.icloud.com"
    [[ -z "$DEST_TARGET" ]] && DEST_TARGET="${DEST_SNI}:443"
    [[ -z "$SERVER_IP" ]] && get_public_ip
    refresh_server_ip

    [[ -f "$CONFIG_FILE" && ! -f "${CONFIG_FILE}.bak" ]] && cp "$CONFIG_FILE" "${CONFIG_FILE}.bak"

    enable_bbr
    install_dependencies
    ensure_xray_binary "true"
    detect_net_env
    ensure_hy2_cert

    echo -e "${BLUE}[5/5] 正在无损保留原端口 (${LISTEN_PORT}) 与密钥，写入双协议优化配置...${PLAIN}"
    write_xray_config
    setup_service_and_firewall
    save_info_and_cli

    echo -e "${GREEN}✓ 现有节点已无损升级完成！原 VLESS-Reality 仍可正常连接，并已新增 Hysteria2 Brutal 加速通道。${PLAIN}"
    show_node_info
}

# 显示最终节点信息与客户端配置
show_node_info() {
    if [[ ! -f "$INFO_FILE" ]]; then
        echo -e "${RED}[错误]${PLAIN} 未检测到已安装的节点配置，请先运行安装！"
        return
    fi

    source "$INFO_FILE"
    refresh_server_ip

    echo ""
    echo -e "${GREEN}${BOLD}══════════════════════════════════════════════════════════════════${PLAIN}"
    echo -e " 🎉 ${GREEN}${BOLD}AntiVPN 节点配置详情${PLAIN}"
    echo -e "${GREEN}${BOLD}══════════════════════════════════════════════════════════════════${PLAIN}"
    echo -e " 🌐 ${BOLD}服务器 IP:${PLAIN} ${CYAN}${SERVER_IP}${PLAIN}"
    echo -e " 🚪 ${BOLD}主用端口:${PLAIN}  ${CYAN}${LISTEN_PORT}${PLAIN} (TCP + UDP 共用)"
    echo -e " 🎭 ${BOLD}伪装域名:${PLAIN}  ${DEST_SNI}"

    if [[ -n "$HY2_URL" ]]; then
        echo -e " 🚀 ${BOLD}主推协议:${PLAIN}  Hysteria2 + Brutal (${HY2_BRUTAL_UP}/${HY2_BRUTAL_DOWN}) + UDP 端口跳跃 (${HY2_HOP_RANGE})"
        echo -e " 🛡️  ${BOLD}备用协议:${PLAIN}  VLESS + XTLS-Reality (Chrome 浏览器指纹)"
        echo ""
        echo -e " 📋 ${YELLOW}${BOLD}【1. 主力极速推荐 (Hysteria2 Brutal - 网页/AI 握手降 4 倍)】${PLAIN}"
        echo -e "${CYAN}${HY2_URL}${PLAIN}"
        echo ""
        echo -e " 📋 ${YELLOW}${BOLD}【2. 晚高峰防限速版 (Hysteria2 + UDP 端口跳跃 ${HY2_HOP_RANGE})】${PLAIN}"
        echo -e "${CYAN}${HY2_HOP_URL}${PLAIN}"
        echo ""
        echo -e " 📋 ${YELLOW}${BOLD}【3. 通用兼容备用 (VLESS + Reality TCP)】${PLAIN}"
        echo -e "${CYAN}${VLESS_URL}${PLAIN}"
        echo ""
        echo -e " 📱 ${YELLOW}${BOLD}【手机扫码导入 (主力 Hysteria2)】${PLAIN}:"
        if command -v qrencode > /dev/null 2>&1; then
            qrencode -t UTF8 "$HY2_URL"
        else
            echo -e " ${YELLOW}(未安装 qrencode，无法显示二维码，请直接复制上方链接)${PLAIN}"
        fi
    else
        echo -e " 🛡️  ${BOLD}加密协议:${PLAIN}  VLESS + XTLS-Reality (Chrome 浏览器指纹)"
        echo -e " 💡 ${YELLOW}提示: 运行菜单【2. 无损升级现有节点】即可原地开启 Hysteria2 Brutal 极速协议！${PLAIN}"
        echo ""
        echo -e " 📋 ${YELLOW}${BOLD}【节点一键导入链接 (VLESS)】${PLAIN}"
        echo -e "${CYAN}${VLESS_URL}${PLAIN}"
        echo ""
        echo -e " 📱 ${YELLOW}${BOLD}【手机扫码一键导入 (iPhone小火箭 / 安卓)】${PLAIN}:"
        if command -v qrencode > /dev/null 2>&1; then
            qrencode -t UTF8 "$VLESS_URL"
        else
            echo -e " ${YELLOW}(未安装 qrencode，无法显示二维码，请直接复制上方链接)${PLAIN}"
        fi
    fi

    echo ""
    echo -e "${PURPLE}${BOLD}──────────────────────────────────────────────────────────────────${PLAIN}"
    echo -e " 💻 ${BOLD}【Windows / macOS 推荐客户端 - v2rayN (V7.20+)】${PLAIN}:"
    echo -e " 1. 下载打开 v2rayN: ${CYAN}https://github.com/2dust/v2rayN${PLAIN}"
    echo -e " 2. 复制上方链接，在 v2rayN 主界面按 ${YELLOW}Ctrl+V${PLAIN} 即可秒级导入！"
    echo -e " 3. ⚠️  若开启底部 ${GREEN}【启用Tun模式】${PLAIN}，务必进 ${YELLOW}参数设置 → Tun模式 → 路由排除地址${PLAIN} 添加："
    echo -e "    ${CYAN}${SERVER_IP}/32${PLAIN}  (防止流量进虚拟网卡二次回环拖慢网速！)"
    echo -e "${PURPLE}${BOLD}──────────────────────────────────────────────────────────────────${PLAIN}"
    echo -e " 💡 ${BOLD}提示:${PLAIN} 随时输入 ${GREEN}${BOLD}vpn${PLAIN} 命令即可重新调出此菜单与二维码。"
    echo -e " 🎁 ${BOLD}高性价比 VPS 购买推荐:${PLAIN} ${YELLOW}${AFF_VPS_URL}${PLAIN} (推广链接)"
    echo -e " 📺 ${BOLD}视频教程 & 常见问题:${PLAIN} ${BLUE}${YOUTUBE_CHANNEL}${PLAIN}"
    echo -e "${GREEN}${BOLD}══════════════════════════════════════════════════════════════════${PLAIN}"
    echo ""
}

# 卸载清理
uninstall_all() {
    echo -e "${YELLOW}确定要完全卸载 AntiVPN 及其节点服务吗？[y/N]:${PLAIN} "
    read -rp "" confirm
    if [[ "$confirm" == "y" || "$confirm" == "Y" ]]; then
        local OLD_PORT="" OLD_HOP=""
        if [[ -f "$INFO_FILE" ]]; then
            OLD_PORT=$(source "$INFO_FILE"; echo "$LISTEN_PORT")
            OLD_HOP=$(source "$INFO_FILE"; echo "${HY2_HOP_RANGE:-20000-50000}")
        fi
        local HOP_START="${OLD_HOP%-*}"
        local HOP_END="${OLD_HOP#*-}"

        systemctl stop antivpn > /dev/null 2>&1
        systemctl disable antivpn > /dev/null 2>&1
        rm -f /etc/systemd/system/antivpn.service
        systemctl daemon-reload

        command -v nft > /dev/null 2>&1 && nft delete table inet antivpn_hy2 > /dev/null 2>&1 || true
        rm -f "$SYSCTL_FILE"
        sysctl --system > /dev/null 2>&1 || true

        rm -rf "$CONFIG_DIR"
        rm -f /usr/local/bin/vpn
        rm -f /usr/local/bin/xray

        if [[ -n "$OLD_PORT" ]]; then
            local DEF_IF
            DEF_IF=$(ip -o -4 route show to default 2>/dev/null | awk '{print $5; exit}')
            [[ -z "$DEF_IF" ]] && DEF_IF="eth0"
            if command -v iptables > /dev/null 2>&1; then
                iptables -D INPUT -p tcp --dport "$OLD_PORT" -j ACCEPT > /dev/null 2>&1
                iptables -D INPUT -p udp --dport "$OLD_PORT" -j ACCEPT > /dev/null 2>&1
                iptables -D INPUT -p udp --dport "${HOP_START}:${HOP_END}" -j ACCEPT > /dev/null 2>&1
                iptables -t nat -D PREROUTING -i "$DEF_IF" -p udp --dport "${HOP_START}:${HOP_END}" -j REDIRECT --to-ports "$OLD_PORT" > /dev/null 2>&1
            fi
            if command -v ufw > /dev/null 2>&1; then
                ufw delete allow "${OLD_PORT}/tcp" > /dev/null 2>&1
                ufw delete allow "${OLD_PORT}/udp" > /dev/null 2>&1
                ufw delete allow "${HOP_START}:${HOP_END}/udp" > /dev/null 2>&1
            fi
            if command -v firewall-cmd > /dev/null 2>&1 && firewall-cmd --state > /dev/null 2>&1; then
                firewall-cmd --permanent --remove-port="${OLD_PORT}/tcp" > /dev/null 2>&1
                firewall-cmd --permanent --remove-port="${OLD_PORT}/udp" > /dev/null 2>&1
                firewall-cmd --permanent --remove-port="${HOP_START}-${HOP_END}/udp" > /dev/null 2>&1
                firewall-cmd --reload > /dev/null 2>&1
            fi
        fi
        echo -e "${GREEN}✓ AntiVPN 已彻底卸载清理干净！${PLAIN}"
    else
        echo -e "${BLUE}已取消卸载。${PLAIN}"
    fi
}

# 主菜单
main_menu() {
    print_banner
    echo -e " ${BOLD}请选择操作:${PLAIN}"
    echo -e "  ${GREEN}1.${PLAIN} 一键极速部署 ${CYAN}Hysteria2 Brutal + VLESS-Reality 双协议${PLAIN} ${GREEN}(新机推荐)${PLAIN}"
    echo -e "  ${GREEN}2.${PLAIN} 无损升级现有节点 ${YELLOW}(保留原端口与密钥，补配 Hysteria2 + 端口跳跃 + 64MB 调优)${PLAIN}"
    echo -e "  ${GREEN}3.${PLAIN} 查看当前节点链接、二维码与客户端配置"
    echo -e "  ${GREEN}4.${PLAIN} 单独检查并应用 BBR + 64MB 内核网络调优"
    echo -e "  ${GREEN}5.${PLAIN} 重启 AntiVPN 核心服务"
    echo -e "  ${RED}6.${PLAIN} 彻底卸载 AntiVPN"
    echo -e "  ${PLAIN}0.${PLAIN} 退出"
    echo ""
    read -rp "请输入数字 [0-6]: " choice
    case "$choice" in
        1)
            enable_bbr
            install_dependencies
            get_public_ip
            install_xray_dual
            show_node_info
            ;;
        2)
            upgrade_existing_node
            ;;
        3)
            show_node_info
            ;;
        4)
            enable_bbr
            ;;
        5)
            systemctl restart antivpn
            echo -e "${GREEN}✓ AntiVPN 核心服务已重启！${PLAIN}"
            ;;
        6)
            uninstall_all
            ;;
        0)
            exit 0
            ;;
        *)
            echo -e "${RED}[错误] 请输入有效选项！${PLAIN}"
            ;;
    esac
}

check_root
check_os
main_menu
