param(
    [switch]$DiagnoseOnly,
    [switch]$Restore,
    [switch]$DryRun
)

# ==============================================================================
# Codex 本地网络排查与修复工具 (Windows 通用公开版 v1.1)
# - 零 PowerShell 模块/cmdlet 依赖（纯 .NET 写法，PSModulePath 损坏时也能跑）
# - 默认先只读诊断，不上传任何数据，输出脱敏摘要（不含 IP 和本地用户名）
# - 兼容 ChatGPT 账号登录 / OpenAI API Key / 第三方中转站（不会误覆盖中转配置）
# - 修改前自动备份；原来没有这个文件也会记下来，还原时移走新建的文件（-Restore 或菜单输入 R）
# ==============================================================================
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
try { [Console]::InputEncoding  = [System.Text.Encoding]::UTF8 } catch {}
$ErrorActionPreference = "Continue"

function Out-Color([string]$text, [ConsoleColor]$color = [ConsoleColor]::Gray) {
    try {
        $old = [Console]::ForegroundColor
        [Console]::ForegroundColor = $color
        [Console]::WriteLine($text)
        [Console]::ForegroundColor = $old
    } catch {
        [Console]::WriteLine($text)
    }
}

function Write-Section([string]$title) {
    Out-Color "" ([ConsoleColor]::Cyan)
    Out-Color "============================================================" ([ConsoleColor]::Cyan)
    Out-Color "  $title" ([ConsoleColor]::Cyan)
    Out-Color "============================================================" ([ConsoleColor]::Cyan)
}

function Write-Ok([string]$msg)   { Out-Color "  [正常] $msg" ([ConsoleColor]::Green) }
function Write-Warn([string]$msg) { Out-Color "  [注意] $msg" ([ConsoleColor]::Yellow) }
function Write-Err([string]$msg)  { Out-Color "  [异常] $msg" ([ConsoleColor]::Red) }
function Write-Info([string]$msg) { Out-Color "  [信息] $msg" ([ConsoleColor]::Gray) }

function Ask-Line([string]$prompt) {
    try {
        $old = [Console]::ForegroundColor
        [Console]::ForegroundColor = [ConsoleColor]::White
        [Console]::Write($prompt)
        [Console]::ForegroundColor = $old
    } catch {
        [Console]::Write($prompt)
    }
    return [Console]::ReadLine()
}

function Run-Exe([string]$file, [string]$arguments, [int]$timeoutMs = 25000) {
    try {
        $psi = [System.Diagnostics.ProcessStartInfo]::new()
        $psi.FileName = $file
        $psi.Arguments = $arguments
        $psi.UseShellExecute = $false
        $psi.RedirectStandardOutput = $true
        $psi.RedirectStandardError = $true
        $psi.CreateNoWindow = $true
        $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
        $psi.StandardErrorEncoding  = [System.Text.Encoding]::UTF8
        $p = [System.Diagnostics.Process]::new()
        $p.StartInfo = $psi
        if (-not $p.Start()) {
            return @{ Code = -1; Out = ""; Err = "Failed to start: $file" }
        }
        $outTask = $p.StandardOutput.ReadToEndAsync()
        $errTask = $p.StandardError.ReadToEndAsync()
        $exited = $p.WaitForExit($timeoutMs)
        if (-not $exited) {
            try { $p.Kill() } catch {}
            return @{ Code = -1; Out = ""; Err = "TIMEOUT ($timeoutMs ms)" }
        }
        $stdout = ""
        $stderr = ""
        try { $stdout = $outTask.Result } catch {}
        try { $stderr = $errTask.Result } catch {}
        return @{ Code = $p.ExitCode; Out = $stdout; Err = $stderr }
    } catch {
        return @{ Code = -1; Out = ""; Err = $_.Exception.Message }
    }
}

function Find-InPath([string]$exeName) {
    $pathEnv = [Environment]::GetEnvironmentVariable("PATH")
    if (-not $pathEnv) { return $null }
    foreach ($dir in ($pathEnv -split ';')) {
        $d = $dir.Trim().Trim('"')
        if ([string]::IsNullOrWhiteSpace($d)) { continue }
        try {
            $cand = [System.IO.Path]::Combine($d, $exeName)
            if ([System.IO.File]::Exists($cand)) { return $cand }
        } catch {}
    }
    return $null
}

function Find-CodexExe() {
    $exe = Find-InPath "codex.exe"
    if ($exe) { return $exe }
    $localApp = [Environment]::GetEnvironmentVariable("LOCALAPPDATA")
    if ($localApp) {
        $binRoot = [System.IO.Path]::Combine($localApp, "OpenAI\Codex\bin")
        if ([System.IO.Directory]::Exists($binRoot)) {
            $bestTime = [DateTime]::MinValue
            foreach ($sub in [System.IO.Directory]::GetDirectories($binRoot)) {
                $cand = [System.IO.Path]::Combine($sub, "codex.exe")
                if ([System.IO.File]::Exists($cand)) {
                    $wt = [System.IO.File]::GetLastWriteTime($cand)
                    if ($wt -gt $bestTime) { $bestTime = $wt; $exe = $cand }
                }
            }
        }
    }
    return $exe
}

function Find-LatestBackup([string]$dir, [string]$prefix) {
    if (-not [System.IO.Directory]::Exists($dir)) { return $null }
    $best = $null
    $bestTime = [DateTime]::MinValue
    foreach ($f in [System.IO.Directory]::GetFiles($dir, "${prefix}.bak_*")) {
        $wt = [System.IO.File]::GetLastWriteTime($f)
        if ($wt -gt $bestTime) { $bestTime = $wt; $best = $f }
    }
    return $best
}

# 修改前备份。原来没有这个文件时，留一个以 .absent 结尾的标记，还原时就知道该把新建的文件移走。
function Backup-File([string]$path) {
    $ts = [DateTime]::Now.ToString("yyyyMMdd_HHmmss_fff")
    if ([System.IO.File]::Exists($path)) {
        $bak = "$path.bak_$ts"
        [System.IO.File]::Copy($path, $bak, $false)
        [System.IO.File]::SetLastWriteTime($bak, [DateTime]::Now)
    } else {
        $bak = "$path.bak_$ts.absent"
        [System.IO.File]::WriteAllText($bak, "")
    }
    return $bak
}

# 还原一个文件：先把当前内容另存一份，再还原。用过的备份改名留着，再还原一次会回到更早的一份。
function Restore-One([string]$path, [string]$label, [bool]$isDryRun) {
    $bak = Find-LatestBackup ([System.IO.Path]::GetDirectoryName($path)) ([System.IO.Path]::GetFileName($path))
    if (-not $bak) { return $false }
    $bakName = [System.IO.Path]::GetFileName($bak)
    if ($isDryRun) {
        Write-Info "[DryRun] 将用 $bakName 还原 $label"
        return $false
    }
    try {
        $ts = [DateTime]::Now.ToString("yyyyMMdd_HHmmss_fff")
        if ([System.IO.File]::Exists($path)) {
            [System.IO.File]::Copy($path, "$path.before_restore_$ts", $false)
        }
        if ($bak.EndsWith(".absent")) {
            if ([System.IO.File]::Exists($path)) { [System.IO.File]::Delete($path) }
            Write-Ok "$label 原来不存在，已移走本工具新建的文件（内容另存为 $label.before_restore_$ts）"
        } else {
            [System.IO.File]::Copy($bak, $path, $true)
            Write-Ok "已还原 $label（还原前的内容另存为 $label.before_restore_$ts）"
        }
        [System.IO.File]::Move($bak, "$path.used_$ts")
        return $true
    } catch {
        Write-Err "还原 $label 失败: $($_.Exception.Message)"
        return $false
    }
}

function Do-Restore([string]$codexDir, [string]$codexExe, [bool]$isDryRun) {
    Write-Section "一键还原备份配置"
    $cfg = [System.IO.Path]::Combine($codexDir, "config.toml")
    $envf = [System.IO.Path]::Combine($codexDir, ".env")
    # 每次修改只动一个文件，所以只还原最近改过的那个
    $cfgBak = Find-LatestBackup $codexDir "config.toml"
    $envBak = Find-LatestBackup $codexDir ".env"
    $restoredAny = $false
    if ($cfgBak -and ((-not $envBak) -or ([System.IO.File]::GetLastWriteTime($cfgBak) -ge [System.IO.File]::GetLastWriteTime($envBak)))) {
        $restoredAny = Restore-One $cfg "config.toml" $isDryRun
    } elseif ($envBak) {
        $restoredAny = Restore-One $envf ".env" $isDryRun
    } else {
        Write-Info "没有找到本工具留下的备份，没有修改任何文件。"
    }
    if ($restoredAny) {
        if ((Find-LatestBackup $codexDir "config.toml") -or (Find-LatestBackup $codexDir ".env")) {
            Write-Info "已撤销最近一次修改。之前还有别的修改，想继续撤销就再还原一次。"
        }
        Write-Ok "还原完成！请彻底退出并重新打开 Codex。"
    }
}

$userProfile = [Environment]::GetEnvironmentVariable("USERPROFILE")
$codexDir    = [System.IO.Path]::Combine($userProfile, ".codex")
$cfgPath     = [System.IO.Path]::Combine($codexDir, "config.toml")
$envPath     = [System.IO.Path]::Combine($codexDir, ".env")
$utf8NoBom   = [System.Text.UTF8Encoding]::new($false)
$codexExe    = Find-CodexExe

Out-Color "" ([ConsoleColor]::White)
Out-Color "  Codex 本地网络排查与修复工具 (Windows 通用版 v1.1)" ([ConsoleColor]::White)
Out-Color "  不安装软件 / 不上传数据 / 修改前自动备份 / 支持一键还原" ([ConsoleColor]::DarkGray)
if ($DryRun)       { Out-Color "  *** DryRun 只读演练模式：不会写入任何文件 ***" ([ConsoleColor]::Magenta) }
if ($DiagnoseOnly) { Out-Color "  *** DiagnoseOnly 纯诊断模式：仅体检，不修改配置 ***" ([ConsoleColor]::Magenta) }

if ($Restore) {
    Do-Restore $codexDir $codexExe ([bool]$DryRun)
    return
}

$warnings = [System.Collections.Generic.List[string]]::new()

# ============================================================
# 1. 检测本地代理客户端、TUN 网卡、系统代理、安全软件
# ============================================================
Write-Section "1. 检测本地代理与系统环境"

$allProcs   = [System.Diagnostics.Process]::GetProcesses()
$proxyNames = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
$avNames    = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
$codexPids  = [System.Collections.Generic.List[int]]::new()

foreach ($pr in $allProcs) {
    $pn = $pr.ProcessName
    if ($pn -match '^(v2rayN|clash|mihomo|sing-box|xray|hysteria|FlClash|Hiddify|nekoray|nekobox|verge|ss-local|shadowsocks|v2ray|trojan|naive)') {
        [void]$proxyNames.Add($pn)
    }
    if ($pn -match '^(360|ZhuDongFangYu|QHActiveDefense|QHWatchdog|QHSafeTray|HipsDaemon|HipsTray|QQPCRTP|QQPCTray|kxetray|kavstart)') {
        [void]$avNames.Add($pn)
    }
    if ($pn -match '^codex') {
        [void]$codexPids.Add($pr.Id)
    }
}

if ($proxyNames.Count -gt 0) {
    Write-Ok ("检测到代理相关进程: " + ([string]::Join(", ", $proxyNames)))
} else {
    Write-Err "未检测到常见代理客户端进程正在运行！"
    $warnings.Add("请先确认你的代理客户端（v2rayN / Clash / Mihomo / FlClash 等）已启动。")
}

$hasTun        = $false
$hasGlobalIpv6 = $false
$tunList       = [System.Collections.Generic.List[string]]::new()
foreach ($nic in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ($nic.OperationalStatus -eq [System.Net.NetworkInformation.OperationalStatus]::Up) {
        if (($nic.Name -match 'tun|singbox|wintun|clash|meta|utun|mihomo') -or
            ($nic.Description -match 'Wintun|TUN|Clash|sing-box|WireGuard')) {
            $hasTun = $true
            $tunList.Add("$($nic.Name) ($($nic.Description))")
        }
        try {
            foreach ($ua in $nic.GetIPProperties().UnicastAddresses) {
                if ($ua.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetworkV6) {
                    $ipStr = $ua.Address.ToString()
                    if (($ipStr -notmatch '^(fe80|fc|fd|::1)') -and ($ipStr -notmatch '^2001:0:')) {
                        $hasGlobalIpv6 = $true
                    }
                }
            }
        } catch {}
    }
}
if ($hasTun) {
    Write-Ok ("已开启 TUN 虚拟网卡: " + ([string]::Join("; ", $tunList)))
} else {
    Write-Info "未检测到活动中的 TUN 虚拟网卡（可能仅使用系统代理）"
}

$sysProxyEnabled = $false
$sysProxyServer  = ""
try {
    $rk = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey("Software\Microsoft\Windows\CurrentVersion\Internet Settings")
    if ($rk) {
        $pe = $rk.GetValue("ProxyEnable", 0)
        $ps = $rk.GetValue("ProxyServer", "")
        if ($pe -eq 1) { $sysProxyEnabled = $true }
        if ($ps) { $sysProxyServer = [string]$ps }
        $rk.Close()
    }
} catch {}

if ($sysProxyEnabled) {
    if ($hasTun) {
        Write-Warn "检测到「TUN 模式」与「Windows 系统代理 ($sysProxyServer)」同时开启，容易互相冲突。"
        $warnings.Add("已开 TUN 时建议关闭系统代理（清除系统代理），两者二选一更稳。")
    } else {
        Write-Ok "已开启 Windows 系统代理: $sysProxyServer"
    }
} else {
    if ($hasTun) {
        Write-Ok "Windows 系统代理已关闭（与 TUN 模式搭配正常）"
    } else {
        Write-Warn "TUN 网卡和 Windows 系统代理均未开启！"
        $warnings.Add("请开启代理客户端的 TUN 模式或系统代理。")
    }
}

$commonPorts = @(10808, 10809, 7890, 7897, 7898, 2080, 2081, 1080, 1081, 17890, 10800)
$portSet = [System.Collections.Generic.SortedSet[int]]::new()
try {
    $listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
    foreach ($ep in $listeners) {
        if ($commonPorts -contains $ep.Port) { [void]$portSet.Add($ep.Port) }
    }
} catch {}
if ($portSet.Count -gt 0) {
    Write-Ok ("本机监听的常见代理端口: " + ([string]::Join(", ", $portSet)))
} else {
    Write-Info "未检测到常见本地代理端口（10808 / 10809 / 7890 等）"
}

$envVars  = @("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "OPENAI_BASE_URL", "OPENAI_API_KEY")
$foundEnv = [System.Collections.Generic.List[string]]::new()
$hasApiKeyEnv = $false
foreach ($v in $envVars) {
    $pVal = [Environment]::GetEnvironmentVariable($v, "Process")
    $uVal = [Environment]::GetEnvironmentVariable($v, "User")
    $mVal = [Environment]::GetEnvironmentVariable($v, "Machine")
    $val = if ($pVal) { $pVal } elseif ($uVal) { $uVal } else { $mVal }
    if ($val) {
        if ($v -eq "OPENAI_API_KEY") {
            $hasApiKeyEnv = $true
            $foundEnv.Add("OPENAI_API_KEY=<已设置>")
        } else {
            $foundEnv.Add("$v=" + ($val -replace '//[^/@]*@', '//<账号已隐藏>@'))
        }
    }
}
if ($foundEnv.Count -gt 0) {
    Write-Info ("检测到相关环境变量: " + ([string]::Join(" ; ", $foundEnv)))
} else {
    Write-Ok "系统环境变量无多余代理或自定义接口冲突"
}

if ($avNames.Count -gt 0) {
    Write-Warn ("检测到安全软件进程: " + ([string]::Join(", ", $avNames)))
    $warnings.Add("如频繁断连，请将代理客户端目录和 Codex 目录加入安全软件信任白名单。")
} else {
    Write-Ok "未检测到常见第三方安全拦截进程"
}

if ($codexPids.Count -gt 0) {
    Write-Info ("当前有 $($codexPids.Count) 个 Codex 进程正在运行，如做配置修改后请彻底退出再重开。")
}

# ============================================================
# 2. Codex 配置检查、认证模式识别与 codex doctor 诊断
# ============================================================
Write-Section "2. 检查 Codex 认证模式与 WebSocket 握手"

$existingCfg = if ([System.IO.File]::Exists($cfgPath)) { [System.IO.File]::ReadAllText($cfgPath, [System.Text.Encoding]::UTF8) } else { "" }

$cfgModelProvider = ""
if ($existingCfg -match '(?im)^\s*model_provider\s*=\s*["'']([^"'']+)["'']') {
    $cfgModelProvider = $Matches[1]
}
$hasCustomBaseUrl = $false
$customBaseUrlVal = ""
if ($existingCfg -match '(?im)^\s*(?:openai_)?base_url\s*=\s*["'']([^"'']+)["'']') {
    $customBaseUrlVal = $Matches[1]
    if ($customBaseUrlVal -notmatch '^https://(chatgpt\.com/backend-api/codex|api\.openai\.com/v1)/?$') {
        $hasCustomBaseUrl = $true
    }
}
if ($existingCfg -match '(?im)^\s*openai_base_url\s*=\s*["'']http://(127\.0\.0\.1|localhost)') {
    Write-Warn "config.toml 中检测到指向本机 ($customBaseUrlVal) 的旧 openai_base_url，如已停用本地网关请删除！"
    $warnings.Add("config.toml 含有本机地址 openai_base_url ($customBaseUrlVal)，容易导致直接拒绝连接。")
}

$alreadyDisabledWs = ($existingCfg -match '(?im)^\s*supports_websockets\s*=\s*false\b') -and
                     ($cfgModelProvider -eq "openai_http")

$codexVer       = "未找到"
$authMode       = "unknown"
$hasRespectFeat = $false
$respectEnabled = $false
$ws1Status      = "未测"
$ws2Status      = "未测"
$ws1Ok          = $false
$ws2Ok          = $false

if ($codexExe) {
    Write-Ok "找到 Codex: $codexExe"
    $vRes = Run-Exe $codexExe "--version" 10000
    $codexVer = ($vRes.Out + " " + $vRes.Err).Trim()
    Write-Info "版本: $codexVer"

    $fRes = Run-Exe $codexExe "features list" 10000
    foreach ($ln in (($fRes.Out + "`n" + $fRes.Err) -split "`r?`n")) {
        if ($ln -match 'respect_system_proxy') {
            $hasRespectFeat = $true
            Write-Info ("系统代理开关: " + $ln.Trim())
            if ($ln -match '\btrue\s*$') { $respectEnabled = $true }
            break
        }
    }

    Write-Info "正在运行: codex doctor --network-only（原设置）..."
    $d1 = Run-Exe $codexExe "doctor --network-only" 30000
    $doc1 = ($d1.Out + "`n" + $d1.Err)
    $ws1Ok = ($doc1 -match '101 Switching Protocols') -or ($doc1 -match '(?i)websocket.*connected')
    $ws1Status = if ($ws1Ok) { "OK (HTTP 101)" } elseif ($d1.Err -match 'TIMEOUT') { "TIMEOUT" } else { "FAILED" }

    if ($doc1 -match '(?i)reachability mode\s+ChatGPT auth') {
        $authMode = "chatgpt"
    } elseif ($doc1 -match '(?i)reachability mode\s+API key') {
        $authMode = "api_key"
    }

    $shown = 0
    foreach ($ln in ($doc1 -split "`r?`n")) {
        if ($ln -match '(?i)websocket|reachab|handshake|error|fail|timeout|101|proxy|respect system') {
            Write-Info ("  [原设置] " + $ln.Trim())
            $shown++
            if ($shown -ge 10) { break }
        }
    }
    if ($ws1Ok) { Write-Ok "原设置下 WebSocket 握手成功 (HTTP 101)" }
    else        { Write-Warn "原设置下 WebSocket 握手失败或超时 ($ws1Status)" }

    if ($hasRespectFeat -and (-not $respectEnabled) -and $sysProxyEnabled) {
        Write-Info "正在对照测试: codex doctor --network-only --enable respect_system_proxy ..."
        $d2 = Run-Exe $codexExe "doctor --network-only --enable respect_system_proxy" 30000
        $doc2 = ($d2.Out + "`n" + $d2.Err)
        $ws2Ok = ($doc2 -match '101 Switching Protocols') -or ($doc2 -match '(?i)websocket.*connected')
        $ws2Status = if ($ws2Ok) { "OK (HTTP 101)" } elseif ($d2.Err -match 'TIMEOUT') { "TIMEOUT" } else { "FAILED" }
        $shown2 = 0
        foreach ($ln in ($doc2 -split "`r?`n")) {
            if ($ln -match '(?i)websocket|handshake|error|fail|timeout|101|respect system') {
                Write-Info ("  [开系统代理] " + $ln.Trim())
                $shown2++
                if ($shown2 -ge 8) { break }
            }
        }
        if ($ws2Ok -and (-not $ws1Ok)) {
            Write-Ok "关键发现：开启 respect_system_proxy 后 WebSocket 握手成功。建议优先采用方案 [1]。"
        }
    }
} else {
    Write-Warn "未自动找到 codex.exe（仍可检查接口并修改 config.toml）。"
}

if ($hasCustomBaseUrl -or ($cfgModelProvider -and ($cfgModelProvider -notin @("openai", "openai_http")))) {
    $authMode = "custom"
} elseif ($authMode -eq "unknown") {
    if ($hasApiKeyEnv) { $authMode = "api_key" }
    else { $authMode = "chatgpt" }
}

$authDesc = switch ($authMode) {
    "chatgpt" { "官方 ChatGPT 账号登录" }
    "api_key" { "官方 OpenAI API Key" }
    "custom"  { "第三方中转 / 自定义 provider ($cfgModelProvider $customBaseUrlVal)" }
    default   { "未知" }
}
Write-Info "识别到的 Codex 登录/接口模式: $authDesc"

# ============================================================
# 3. 出口地区、IPv6、系统时钟偏差与接口连通性实测
# ============================================================
Write-Section "3. 出口地区、IPv6、时钟与 Codex 接口实测"

$curlExe = Find-InPath "curl.exe"
if (-not $curlExe) {
    $sysCurl = [System.IO.Path]::Combine([Environment]::GetEnvironmentVariable("SystemRoot"), "System32\curl.exe")
    if ([System.IO.File]::Exists($sysCurl)) { $curlExe = $sysCurl }
}

$v4Loc = "未知"; $v4Colo = "未知"; $codexHttpSummary = "未测"; $apiHttpSummary = "未测"; $ipv6Summary = "未测"; $clockSummary = "未测"

if ($curlExe) {
    $proxyArg = ""
    if (-not $hasTun -and $sysProxyEnabled -and $sysProxyServer) {
        $proxyUrl = if ($sysProxyServer -match '^https?://') { $sysProxyServer } else { "http://$sysProxyServer" }
        $proxyArg = "-x `"$proxyUrl`" "
        Write-Info "未开 TUN，将通过系统代理 $proxyUrl 实测..."
    }

    $c1 = Run-Exe $curlExe "-4 -sS -m 12 ${proxyArg}https://chatgpt.com/cdn-cgi/trace" 15000
    $v4Ip = ""; $cfTs = 0.0
    foreach ($ln in ($c1.Out -split "`r?`n")) {
        if ($ln -match '^loc=(.+)')  { $v4Loc  = $Matches[1].Trim() }
        if ($ln -match '^colo=(.+)') { $v4Colo = $Matches[1].Trim() }
        if ($ln -match '^ip=(.+)')   { $v4Ip   = $Matches[1].Trim() }
        if ($ln -match '^ts=([\d.]+)') { [void][double]::TryParse($Matches[1], [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$cfTs) }
    }
    if ($v4Loc -ne "未知") {
        Write-Ok "IPv4 出口: $v4Ip | 地区 loc=$v4Loc | 节点 colo=$v4Colo"
        if ($v4Loc -in @("CN", "HK", "MO", "RU")) {
            Write-Warn "出口地区为 $v4Loc，不在 OpenAI 公布的支持地区内。这是服务条款问题，不是网络故障，本工具处理不了，以 OpenAI 官方支持地区列表为准。"
            $warnings.Add("出口地区 loc=$v4Loc 不在 OpenAI 公布的支持地区内，服务可能直接拒绝，改本机配置没有用。")
        }
    } else {
        Write-Err ("IPv4 访问 chatgpt.com/cdn-cgi/trace 失败: " + ($c1.Err + " " + $c1.Out).Trim())
        $warnings.Add("IPv4 无法连通 chatgpt.com，请检查代理节点是否可用。")
    }

    if ($cfTs -gt 1000000000) {
        $nowUnix = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
        $skew = [Math]::Abs($nowUnix - [long]$cfTs)
        $clockSummary = "${skew}s"
        if ($skew -gt 120) {
            Write-Err "本机系统 UTC 时间偏差 ${skew} 秒（超过 2 分钟），会导致 TLS/OAuth/WebSocket 频繁失败！"
            $warnings.Add("请打开 Windows「设置 -> 时间和语言 -> 立即同步」校准系统时间。")
        } else {
            Write-Ok "本机系统时钟准确（与服务器偏差 ${skew} 秒）"
        }
    }

    if ($hasGlobalIpv6) {
        $c6 = Run-Exe $curlExe "-6 -sS -m 4 ${proxyArg}https://chatgpt.com/cdn-cgi/trace" 6000
        $v6Loc = ""
        foreach ($ln in ($c6.Out -split "`r?`n")) {
            if ($ln -match '^loc=(.+)') { $v6Loc = $Matches[1].Trim() }
        }
        if ($v6Loc) {
            $ipv6Summary = "可达 (loc=$v6Loc)"
            if ($v4Loc -ne "未知" -and $v6Loc -ne $v4Loc) {
                Write-Warn "IPv4 和 IPv6 的出口不一致（IPv4=$v4Loc，IPv6=$v6Loc），说明代理没有接管 IPv6，连接可能时好时坏。"
                $warnings.Add("代理没有接管 IPv6，检查代理软件的 IPv6 设置。")
            } else {
                Write-Ok "IPv6 出口正常且与 IPv4 一致 (loc=$v6Loc)"
            }
        } else {
            $ipv6Summary = "本机有公网IPv6但直连超时"
            Write-Warn "本机分配了公网 IPv6 地址，但 IPv6 访问 chatgpt.com 失败/超时。"
            $warnings.Add("本机有公网 IPv6 但访问 chatgpt.com 超时，检查代理软件的 IPv6 设置。")
        }
    } else {
        $ipv6Summary = "无公网IPv6"
        Write-Ok "无公网 IPv6 地址"
    }

    $c2 = Run-Exe $curlExe "-4 -sS -o NUL -m 15 ${proxyArg}-w `"code=%{http_code} dns=%{time_namelookup}s conn=%{time_connect}s tls=%{time_appconnect}s total=%{time_total}s`" https://chatgpt.com/backend-api/codex/responses" 18000
    $codexHttpSummary = ($c2.Out + " " + $c2.Err).Trim()
    if ($codexHttpSummary -match 'code=405') {
        Write-Ok "Codex 后端接口畅通 (预期 405): $codexHttpSummary"
    } elseif ($codexHttpSummary -match 'code=403') {
        Write-Warn "Codex 后端接口返回 403，服务器拒绝了这次请求: $codexHttpSummary"
        $warnings.Add("Codex 后端返回 403，本工具判断不了原因。先看 OpenAI 状态页和账号里有没有提示。")
    } else {
        Write-Warn "Codex 后端接口返回异常: $codexHttpSummary"
    }

    $c3 = Run-Exe $curlExe "-4 -sS -o NUL -m 15 ${proxyArg}-w `"code=%{http_code} dns=%{time_namelookup}s conn=%{time_connect}s tls=%{time_appconnect}s total=%{time_total}s`" https://api.openai.com/v1/models" 18000
    $apiHttpSummary = ($c3.Out + " " + $c3.Err).Trim()
    if ($apiHttpSummary -match 'code=401') {
        Write-Ok "OpenAI API 接口畅通 (预期 401): $apiHttpSummary"
    } else {
        Write-Warn "OpenAI API 返回: $apiHttpSummary"
    }
} else {
    Write-Warn "系统未找到 curl.exe，跳过网络接口实测。"
}

# ============================================================
# 4. 脱敏诊断摘要（不含 IP 和用户名，可直接复制发帖求助）
# ============================================================
Write-Section "4. 脱敏诊断摘要（不含 IP 和用户名，可复制求助）"
$proxyModeStr = if ($hasTun -and $sysProxyEnabled) { "TUN+系统代理(冲突)" } elseif ($hasTun) { "TUN模式" } elseif ($sysProxyEnabled) { "仅系统代理" } else { "未开启" }
$avStr = if ($avNames.Count -gt 0) { "有(" + ([string]::Join(",", $avNames)) + ")" } else { "无" }
$ipPat = '\b(?!127\.0\.0\.1\b)\d{1,3}(\.\d{1,3}){3}\b'
$codexHttpSummary = $codexHttpSummary -replace $ipPat, '<IP已隐藏>'
$apiHttpSummary   = $apiHttpSummary -replace $ipPat, '<IP已隐藏>'
Out-Color "  代理模式  : $proxyModeStr | 代理进程: $(if($proxyNames.Count -gt 0){[string]::Join(',',$proxyNames)}else{'无'})" ([ConsoleColor]::White)
Out-Color "  Codex版本 : $codexVer | 认证模式: $authMode | respect_system_proxy=$respectEnabled" ([ConsoleColor]::White)
Out-Color "  WebSocket : 原设置=$ws1Status | 开系统代理对照=$ws2Status" ([ConsoleColor]::White)
Out-Color "  出口与时钟: IPv4地区=$v4Loc (节点=$v4Colo) | IPv6=$ipv6Summary | 时钟偏差=$clockSummary" ([ConsoleColor]::White)
Out-Color "  接口实测  : Codex=[$codexHttpSummary]" ([ConsoleColor]::White)
Out-Color "  接口实测  : OpenAI=[$apiHttpSummary]" ([ConsoleColor]::White)
Out-Color "  安全软件  : $avStr | 已配置HTTP回退: $alreadyDisabledWs" ([ConsoleColor]::White)

if ($warnings.Count -gt 0) {
    Out-Color "" ([ConsoleColor]::Yellow)
    Out-Color "  诊断发现的问题:" ([ConsoleColor]::Yellow)
    foreach ($w in $warnings) { Out-Color "   - $w" ([ConsoleColor]::Yellow) }
}

if ($DiagnoseOnly) {
    Write-Info "当前为只读诊断模式 (-DiagnoseOnly)，未修改任何文件。"
    return
}

# ============================================================
# 5. 交互式修复菜单（修改前自动备份，安全可控）
# ============================================================
Write-Section "5. 选择要执行的修复方案（不改可直接回车退出）"

$opt1Available = ($null -ne $codexExe) -and $hasRespectFeat -and (-not $respectEnabled)
$opt2Available = ($authMode -in @("chatgpt", "api_key")) -and (-not $alreadyDisabledWs)
$guessPort = $null
if ($sysProxyEnabled -and $sysProxyServer -match ':(\d+)') { $guessPort = $Matches[1] }
elseif ($portSet.Count -gt 0) { foreach ($pt in $portSet) { $guessPort = "$pt"; break } }
$opt3Available = (-not $hasTun) -and ($null -ne $guessPort)
$hasAnyBackup  = ($null -ne (Find-LatestBackup $codexDir "config.toml")) -or ($null -ne (Find-LatestBackup $codexDir ".env"))

if ($opt1Available -and $ws2Ok -and (-not $ws1Ok)) {
    Out-Color "  >>> 推荐选 [1]：已实测开启 respect_system_proxy 后 WebSocket 恢复正常。" ([ConsoleColor]::Green)
} elseif ($opt2Available -and ($authMode -in @("chatgpt", "api_key"))) {
    if (-not $ws1Ok) {
        Out-Color "  >>> 推荐选 [2]：WebSocket 握手失败，可以改走 HTTP/SSE。" ([ConsoleColor]::Yellow)
    } else {
        Out-Color "  >>> 提示：当前握手正常；如在高丢包线路下仍频繁「重连 5 次」，可选 [2] 禁用 WebSocket 改走 HTTP/SSE。" ([ConsoleColor]::Gray)
    }
} elseif ($authMode -eq "custom") {
    Out-Color "  >>> 注意：检测到你在用第三方中转/自定义 provider ($cfgModelProvider)，为防破坏现有配置，" ([ConsoleColor]::Yellow)
    Out-Color "      脚本不会覆盖你的 config.toml；如需关闭 WebSocket，请手动在你的 [model_providers.$cfgModelProvider] 段下加一行：" ([ConsoleColor]::Yellow)
    Out-Color "      supports_websockets = false" ([ConsoleColor]::White)
}

Out-Color "" ([ConsoleColor]::White)
if ($opt1Available) {
    Out-Color "  [1] 启用 Codex 官方开关 respect_system_proxy = true（让 Codex 走 Windows 系统代理）" ([ConsoleColor]::White)
}
if ($opt2Available) {
    Out-Color "  [2] 禁用 WebSocket，改走 HTTP/SSE（线路丢包高时可以试，自动备份 config.toml）" ([ConsoleColor]::White)
}
if ($opt3Available) {
    Out-Color "  [3] 写入 ~/.codex/.env 显式指定本机代理端口 127.0.0.1:$guessPort（适合没开 TUN 时用，只改代理两行）" ([ConsoleColor]::White)
}
if ($hasAnyBackup) {
    Out-Color "  [R] 撤销本工具最近一次修改" ([ConsoleColor]::Cyan)
}
Out-Color "  [0] 不做修改，直接退出" ([ConsoleColor]::Gray)
Out-Color "" ([ConsoleColor]::White)

$choice = if ($DryRun) { "0" } else { Ask-Line "  请输入选项编号并回车 (默认 0): " }
if ([string]::IsNullOrWhiteSpace($choice)) { $choice = "0" }
$choice = $choice.Trim().ToUpperInvariant()

if ($choice -eq "1" -and $opt1Available) {
    if (-not [System.IO.Directory]::Exists($codexDir)) { [void][System.IO.Directory]::CreateDirectory($codexDir) }
    $bakPath = Backup-File $cfgPath
    $en = Run-Exe $codexExe "features enable respect_system_proxy" 10000
    if ($en.Code -ne 0) {
        [System.IO.File]::Delete($bakPath)
        Write-Err ("开关没有打开: " + ($en.Err + " " + $en.Out).Trim())
    } else {
        Write-Ok "已启用 respect_system_proxy = true"
        Write-Info "正在复测 codex doctor --network-only ..."
        $verify = Run-Exe $codexExe "doctor --network-only" 30000
        if (($verify.Out + $verify.Err) -match '101 Switching Protocols') {
            Write-Ok "复测通过：WebSocket 已成功拿到 HTTP 101 Switching Protocols！"
        } else {
            Write-Warn "复测未看到 101，如后续仍重连可再次运行本工具选 [2] 改走 HTTP/SSE，或选 [R] 撤销。"
        }
    }
}
elseif ($choice -eq "2" -and $opt2Available) {
    if (-not [System.IO.Directory]::Exists($codexDir)) { [void][System.IO.Directory]::CreateDirectory($codexDir) }
    $bakPath = Backup-File $cfgPath
    Write-Ok "已备份: $([System.IO.Path]::GetFileName($bakPath))"

    if ($authMode -eq "api_key") {
        $providerBlock = @"
[model_providers.openai_http]
name = "OpenAI HTTP only"
wire_api = "responses"
env_key = "OPENAI_API_KEY"
supports_websockets = false
base_url = "https://api.openai.com/v1"
"@
    } else {
        $providerBlock = @"
[model_providers.openai_http]
name = "OpenAI HTTP only"
wire_api = "responses"
requires_openai_auth = true
supports_websockets = false
base_url = "https://chatgpt.com/backend-api/codex"
"@
    }

    $lines = if ($existingCfg.Length -gt 0) { $existingCfg -split "`r?`n" } else { @() }
    $newLines = [System.Collections.Generic.List[string]]::new()
    $inTopLevel = $true
    $replacedProvider = $false
    foreach ($ln in $lines) {
        if ($ln -match '^\s*\[') {
            if ($inTopLevel -and -not $replacedProvider) {
                $newLines.Add('model_provider = "openai_http"')
                $replacedProvider = $true
            }
            $inTopLevel = $false
        }
        if ($inTopLevel -and ($ln -match '^\s*model_provider\s*=')) {
            $newLines.Add("# [backup] $ln")
            $newLines.Add('model_provider = "openai_http"')
            $replacedProvider = $true
            continue
        }
        $newLines.Add($ln)
    }
    if (-not $replacedProvider) { $newLines.Insert(0, 'model_provider = "openai_http"') }

    $updated = ([string]::Join("`r`n", $newLines)).TrimEnd()
    if ($updated -notmatch '(?im)^\s*\[model_providers\.openai_http\]') {
        $updated = $updated + "`r`n`r`n" + $providerBlock.Replace("`r`n","`n").Replace("`n","`r`n") + "`r`n"
    } else {
        $updated = $updated + "`r`n"
    }

    [System.IO.File]::WriteAllText($cfgPath, $updated, $utf8NoBom)
    Write-Ok "已更新 $cfgPath（已禁用 WebSocket，改走 HTTP/SSE，模式: $authMode）"
    Write-Info "注意：自定义 openai_http 属于弱网稳连权宜方案，想恢复原样，再运行本脚本选 [R]。改完后以前的会话可能不在列表里显示，记录没有删，还原后再看。"
}
elseif ($choice -eq "3" -and $opt3Available) {
    if (-not [System.IO.Directory]::Exists($codexDir)) { [void][System.IO.Directory]::CreateDirectory($codexDir) }
    $oldEnv = if ([System.IO.File]::Exists($envPath)) { [System.IO.File]::ReadAllText($envPath, [System.Text.Encoding]::UTF8) } else { "" }
    $bakPath = Backup-File $envPath
    Write-Ok "已备份: $([System.IO.Path]::GetFileName($bakPath))"
    # 只替换 HTTP_PROXY 和 HTTPS_PROXY 两行，其他设置（比如密钥）原样保留
    $envLines = [System.Collections.Generic.List[string]]::new()
    if ($oldEnv.Length -gt 0) {
        foreach ($ln in ($oldEnv.TrimEnd() -split "`r?`n")) {
            if ($ln -notmatch '^\s*(export\s+)?HTTPS?_PROXY\s*=') { $envLines.Add($ln) }
        }
    }
    $envLines.Add("HTTP_PROXY=http://127.0.0.1:$guessPort")
    $envLines.Add("HTTPS_PROXY=http://127.0.0.1:$guessPort")
    [System.IO.File]::WriteAllText($envPath, ([string]::Join("`r`n", $envLines) + "`r`n"), $utf8NoBom)
    Write-Ok "已写入 $envPath（指向 127.0.0.1:$guessPort，其他设置没有动）"
    Write-Info "代理软件关掉后 Codex 会连不上，到时选 [R] 撤销。"
}
elseif ($choice -eq "R" -and $hasAnyBackup) {
    Do-Restore $codexDir $codexExe $false
}
else {
    Write-Info "未修改任何配置。"
}

# ============================================================
# 6. 通用代理优化建议
# ============================================================
Write-Section "6. 代理客户端检查建议"
Out-Color "  1) 任何修改完成后，请彻底退出 Codex（确认任务管理器没有 codex.exe 残留）再重新打开。" ([ConsoleColor]::White)
Out-Color "  2) 代理模式二选一：开「TUN 模式」时请关闭「系统代理」，避免双开冲突。" ([ConsoleColor]::White)
Out-Color "  3) 路由优先选「绕过大陆 (Whitelist)」，不要用全局把国内软件/微信/杀软绕去海外抢隧道。" ([ConsoleColor]::White)
Out-Color "  4) 路由规则保持「阻断 UDP 443」（防止 HTTP/3 QUIC 嵌套在代理隧道内引发丢包抖动）。" ([ConsoleColor]::White)
Out-Color "  5) 如使用 Hysteria2 协议，优先开端口跳跃，且客户端上下行限速不要超过 VPS 实际带宽。" ([ConsoleColor]::White)
Out-Color "" ([ConsoleColor]::White)
