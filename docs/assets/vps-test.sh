#!/usr/bin/env bash
# VPS 网络小测试：不安装软件、不改设置、不上传结果，输出里不含你的 IP。
# 用法：curl -fsSL https://lab.gkismet.com/antivpn/assets/vps-test.sh | bash
# 测什么：配置、硬盘写入、到 Cloudflare 的下载/上传、到国内三网的延迟和丢包、回程经过哪些骨干网。
# 大约 2 分钟，消耗流量约 80MB。
export LC_ALL=C

NAMES=(北京电信 北京联通 北京移动 上海电信 上海联通 上海移动 广州电信 广州联通 广州移动)
# 电信的测试地址有的不回应 ping，所以每个城市给几个候选：按顺序取第一个 10 个包能回 9 个以上的，都达不到就取回得最多的。
CT_BJ="219.141.136.12 219.141.136.10 106.37.67.1 219.142.76.3 219.141.140.10"
CT_SH="116.228.111.118 180.168.255.18 202.96.209.5 202.96.209.133"
CT_GZ="14.215.116.1 202.96.128.86 202.96.128.166 202.96.134.33 202.96.134.133 58.60.188.222"
HOSTS=(219.141.140.10 202.106.50.1 221.179.155.161 202.96.209.133 210.22.97.1 211.136.112.200 58.60.188.222 210.21.196.6 120.196.165.24)

# 包在函数里：整份下载完才执行，避免网络中断只跑一半
main() {
for c in curl ping awk; do
  command -v "$c" >/dev/null 2>&1 || { echo "缺少 $c，先运行：apt update && apt install -y curl iputils-ping"; exit 1; }
done
TMP=$(mktemp -d) || exit 1
trap 'rm -rf "$TMP"' EXIT

echo "========== VPS 小测试 =========="
echo "北京时间：$(TZ=CST-8 date '+%Y-%m-%d %H:%M')"
echo
echo "【配置】"
echo "系统：$(. /etc/os-release 2>/dev/null; echo "${PRETTY_NAME:-未知}")"
echo "CPU：$(awk -F': *' '/model name/{print $2; exit}' /proc/cpuinfo)，$(nproc) 核"
echo "内存：$(awk '/MemTotal/{t=$2}/MemAvailable/{a=$2}END{printf "共 %d MB，可用 %d MB",t/1024,a/1024}' /proc/meminfo)"
echo "硬盘：$(df -h / | awk 'NR==2{print "共 "$2"，已用 "$3}')"
ORG=$(curl -4 -s -m 10 https://ipinfo.io/org); echo "网络所属：${ORG:-没读到}"
echo "拥塞控制：$(cat /proc/sys/net/ipv4/tcp_congestion_control 2>/dev/null)"
FREE=$(df -m / | awk 'NR==2{print $4}')
if [ "${FREE:-0}" -gt 1024 ]; then
  D=$(dd if=/dev/zero of="$TMP/t" bs=1M count=256 conv=fdatasync 2>&1 | awk -F', *' 'END{print $NF}')
  rm -f "$TMP/t"; echo "硬盘写入（256MB）：$D"
fi
echo
echo "【带宽】到 Cloudflare 最近节点"
mbps() { awk -v b="$1" 'BEGIN{ if (b+0<=0) print "失败"; else printf "%.1f Mbps", b*8/1000000 }'; }
echo "下载：$(mbps "$(curl -4 -s -o /dev/null -m 40 -w '%{speed_download}' 'https://speed.cloudflare.com/__down?bytes=50000000')")"
head -c 25000000 /dev/zero > "$TMP/u"
echo "上传：$(mbps "$(curl -4 -s -o /dev/null -m 40 -w '%{speed_upload}' -H 'Content-Type: application/octet-stream' --data-binary @"$TMP/u" 'https://speed.cloudflare.com/__up')")"
rm -f "$TMP/u"
echo
pick() {
  for h in $1; do ( ping -n -q -c 10 -i 0.3 -W 2 "$h" 2>/dev/null | awk -F', *' '/received/{split($2,a," "); print a[1]+0}' >"$TMP/c$h" ) & done
  wait
  best=""; bn=0
  for h in $1; do n=$(cat "$TMP/c$h"); n=${n:-0}
    [ "$n" -ge 9 ] && { echo "$h"; return; }
    [ "$n" -gt "$bn" ] && { best=$h; bn=$n; }
  done
  echo "${best:-${1%% *}}"
}
HOSTS[0]=$(pick "$CT_BJ"); HOSTS[3]=$(pick "$CT_SH"); HOSTS[6]=$(pick "$CT_GZ")
echo "【到国内三网】每个目标 100 个包"
for i in "${!HOSTS[@]}"; do ping -n -q -c 100 -i 0.3 -W 2 "${HOSTS[$i]}" >"$TMP/p$i" 2>&1 & done
wait
for i in "${!HOSTS[@]}"; do
  awk -v n="${NAMES[$i]}" '
    /packet loss/ { for (k=1;k<=NF;k++) if ($k ~ /%$/) loss=$k }
    /min\/avg\/max/ { split($0,a,"= "); split(a[2],v,"/"); avg=v[2]; max=v[3] }
    END { if (avg=="") printf "%s：不回应 ping（不代表不通）\n", n; else printf "%s：平均 %.0f ms，最高 %.0f ms，丢包 %s\n", n, avg, max, loss }' "$TMP/p$i"
done
echo "（电信用的测试地址：北京 ${HOSTS[0]}，上海 ${HOSTS[3]}，广州 ${HOSTS[6]}）"
echo
echo "【回程经过的骨干网】从服务器到国内"
hop() { ping -n -c 1 -t "$2" -W 1 "$1" 2>/dev/null | awk '/[Tt]ime to live exceeded|bytes from/{ if (match($0,/[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+/)) { print substr($0,RSTART,RLENGTH); exit } }'; }
tag() {
  case "$1" in
    59.43.*) echo "电信CN2(59.43)";;
    202.97.*) echo "电信163(202.97)";;
    218.105.*|210.51.*|210.78.*) echo "联通9929";;
    219.158.*) echo "联通4837(219.158)";;
    223.118.*|223.119.*|223.120.*|223.121.*) echo "移动CMI/CMIN2(${1%.*.*})";;
    221.183.*|221.176.*) echo "移动CMNET(${1%.*.*})";;
    129.250.*) echo "NTT(129.250)";;
  esac
}
for i in "${!HOSTS[@]}"; do
  for t in $(seq 1 25); do ( for _ in 1 2 3; do h=$(hop "${HOSTS[$i]}" "$t"); [ -n "$h" ] && break; done; echo "$h" >"$TMP/h$t" ) & done
  wait
  line=""; last=""
  for t in $(seq 1 25); do
    h=$(cat "$TMP/h$t"); [ "$h" = "${HOSTS[$i]}" ] && break
    g=$(tag "$h"); if [ -n "$g" ] && [ "$g" != "$last" ]; then line="${line:+$line → }$g"; last=$g; fi
  done
  echo "${NAMES[$i]}：${line:-没识别出来}"
done
echo
echo "【AI 服务】只看服务器能不能连上，不代表账号能用"
LOC=$(curl -4 -s -m 10 https://chatgpt.com/cdn-cgi/trace | awk -F= '$1=="loc"{print $2}'); echo "ChatGPT 识别的地区：${LOC:-没读到}"
echo "Claude 接口返回码：$(curl -4 -s -m 10 -o /dev/null -w '%{http_code}' https://api.anthropic.com/v1/messages)（405 表示能连上）"
echo "========== 测完，把上面全部复制 =========="
}
main </dev/null
