@echo off
setlocal
set "ANTIVPN_SCRIPT_DIR=%~dp0"
set "ANTIVPN_BAT=%~f0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText($env:ANTIVPN_BAT,[Text.Encoding]::UTF8);$m='#===PS_'+'BEGIN===';$i=$s.IndexOf($m);if($i -lt 0){throw 'Marker missing'};$tmp=Join-Path $env:TEMP ('avpn_'+[guid]::NewGuid().ToString('N')+'.ps1');[IO.File]::WriteAllText($tmp,$s.Substring($i+$m.Length).TrimStart(),[Text.Encoding]::UTF8);& $tmp"
endlocal
goto :EOF
#===PS_BEGIN===
param([switch]$DryRun, [string]$TestConfigDir)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
if (-not $DryRun) {
    $Host.UI.RawUI.WindowTitle = 'AntiVPN - v2rayN 客户端一键极速调优工具'
}

function Cleanup-TempSelf {
    if ($PSCommandPath -and $PSCommandPath.StartsWith($env:TEMP, [System.StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item -Path $PSCommandPath -Force -ErrorAction SilentlyContinue
    }
}

try {
    # 1. Auto-elevate if not Admin (skip in DryRun)
    if (-not $DryRun) {
        $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
        if (-not $isAdmin) {
            Write-Host "[提示] 正在请求管理员权限，以便安全关闭 Tun 核心并写入系统网络调优..." -ForegroundColor Yellow
            Start-Process powershell -Verb RunAs -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
            exit 0
        }
    }

    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "  AntiVPN - v2rayN 一键极速调优工具 (防Tun回环 / Hysteria2 / FakeIP)" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host ""

    function Find-V2rayNDir {
        if ($TestConfigDir) { return $TestConfigDir }
        $proc = Get-Process -Name 'v2rayN' -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($proc -and $proc.Path) {
            $pDir = Split-Path -Parent $proc.Path
            if (Test-Path (Join-Path $pDir 'guiConfigs\guiNConfig.json')) { return $pDir }
        }
        $candidates = @(
            (Get-Location).Path,
            $env:ANTIVPN_SCRIPT_DIR,
            'E:\v2rayN-windows-64', 'D:\v2rayN-windows-64', 'C:\v2rayN-windows-64',
            'E:\v2rayN', 'D:\v2rayN', 'C:\v2rayN',
            (Join-Path $env:USERPROFILE 'Desktop\v2rayN-windows-64'),
            (Join-Path $env:USERPROFILE 'Downloads\v2rayN-windows-64'),
            (Join-Path $env:LOCALAPPDATA 'v2rayN'),
            (Join-Path $env:APPDATA 'v2rayN')
        ) | Where-Object { $_ -and (Test-Path $_) }
        foreach ($c in $candidates) {
            if (Test-Path (Join-Path $c 'guiConfigs\guiNConfig.json')) { return $c }
        }
        foreach ($drv in (Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Free -ne $null })) {
            $found = Get-ChildItem -Path $drv.Root -Directory -ErrorAction SilentlyContinue |
                Where-Object { $_.Name -match 'v2rayN' } |
                ForEach-Object {
                    if (Test-Path (Join-Path $_.FullName 'guiConfigs\guiNConfig.json')) { $_.FullName }
                } | Select-Object -First 1
            if ($found) { return $found }
        }
        return $null
    }

    $v2Dir = Find-V2rayNDir
    while (-not $v2Dir) {
        $manual = Read-Host "未自动找到 v2rayN 目录，请直接把 v2rayN 文件夹拖入窗口后回车"
        $manual = $manual.Trim('"').Trim("'").Trim()
        if ($manual -and (Test-Path (Join-Path $manual 'guiConfigs\guiNConfig.json'))) {
            $v2Dir = $manual
        } else {
            Write-Host "[错误] 该目录下未找到 guiConfigs\guiNConfig.json，请重试。" -ForegroundColor Red
        }
    }

    $cfgPath = Join-Path $v2Dir 'guiConfigs\guiNConfig.json'
    $binCfgPath = Join-Path $v2Dir 'binConfigs\config.json'
    $binPrePath = Join-Path $v2Dir 'binConfigs\configPre.json'
    $v2Exe = Join-Path $v2Dir 'v2rayN.exe'

    Write-Host "[1/5] 已定位 v2rayN 目录: $v2Dir" -ForegroundColor Green

    $detectedIps = New-Object System.Collections.Generic.List[string]
    function Add-ServerIp([string]$addr) {
        if (-not $addr) { return }
        if ($addr -match '^\d{1,3}(\.\d{1,3}){3}$') {
            if ($addr -notmatch '^(127\.|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|0\.|169\.254\.)') {
                $cidr = "$addr/32"
                if (-not $detectedIps.Contains($cidr)) { $detectedIps.Add($cidr) }
            }
        }
    }

    foreach ($f in @($binCfgPath, $binPrePath)) {
        if (Test-Path $f) {
            try {
                $bc = Get-Content -Path $f -Raw -Encoding UTF8 | ConvertFrom-Json
                foreach ($ob in $bc.outbounds) {
                    if ($ob.tag -in @('direct', 'block', 'blocked')) { continue }
                    if ($ob.server) { Add-ServerIp $ob.server }
                    if ($ob.settings -and $ob.settings.address) { Add-ServerIp $ob.settings.address }
                    if ($ob.settings -and $ob.settings.vnext) {
                        foreach ($vn in $ob.settings.vnext) { Add-ServerIp $vn.address }
                    }
                }
            } catch {}
        }
    }

    Write-Host "[2/5] 自动检测到当前节点服务器 IP: $(if ($detectedIps.Count -gt 0) { $detectedIps -join ', ' } else { '无(可能尚未启用节点)' })" -ForegroundColor Cyan
    if (-not $DryRun) {
        $extraIp = Read-Host "如有其他需要防止 Tun 回环的节点 IP (例如 192.220.114.93)，请输入(多个用逗号隔开，直接回车跳过)"
        if ($extraIp) {
            foreach ($token in ($extraIp -split '[,;\s]+')) {
                $t = $token.Trim()
                if ($t -match '^\d{1,3}(\.\d{1,3}){3}$') { Add-ServerIp $t }
                elseif ($t -match '^\d{1,3}(\.\d{1,3}){3}/\d{1,2}$') {
                    if (-not $detectedIps.Contains($t)) { $detectedIps.Add($t) }
                }
            }
        }
    }

    if (-not $DryRun) {
        $wasRunning = [bool](Get-Process -Name 'v2rayN' -ErrorAction SilentlyContinue)
        if ($wasRunning) {
            Write-Host "[3/5] 正在安全关闭运行中的 v2rayN 及内核..." -ForegroundColor Yellow
            Get-Process -Name 'v2rayN','sing-box','xray','mihomo' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
            Start-Sleep -Seconds 2
        } else {
            Write-Host "[3/5] v2rayN 当前未运行，直接修改配置。" -ForegroundColor Green
        }
    }

    $utf8NoBom = [System.Text.UTF8Encoding]::new($false)
    $rawJson = [System.IO.File]::ReadAllText($cfgPath, $utf8NoBom)
    if (-not $DryRun) {
        $bakPath = "$cfgPath.bak_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
        [System.IO.File]::WriteAllText($bakPath, $rawJson, $utf8NoBom)
    }
    $cfg = $rawJson | ConvertFrom-Json

    if (-not $cfg.TunModeItem) { $cfg | Add-Member -NotePropertyName 'TunModeItem' -NotePropertyValue ([pscustomobject]@{}) }
    $cfg.TunModeItem.Stack = 'system'
    $cfg.TunModeItem.Mtu = 1500
    $cfg.TunModeItem.StrictRoute = $true
    $cfg.TunModeItem.EnableLegacyProtect = $true

    $mergedExcludes = New-Object System.Collections.Generic.List[string]
    if ($cfg.TunModeItem.RouteExcludeAddress) {
        foreach ($x in $cfg.TunModeItem.RouteExcludeAddress) {
            if ($x -and -not $mergedExcludes.Contains($x)) { $mergedExcludes.Add($x) }
        }
    }
    foreach ($x in $detectedIps) {
        if (-not $mergedExcludes.Contains($x)) { $mergedExcludes.Add($x) }
    }
    if ($mergedExcludes.Count -gt 0) {
        $cfg.TunModeItem.RouteExcludeAddress = @($mergedExcludes)
    }

    if (-not $cfg.HysteriaItem) { $cfg | Add-Member -NotePropertyName 'HysteriaItem' -NotePropertyValue ([pscustomobject]@{}) }
    $cfg.HysteriaItem.UpMbps = 100
    $cfg.HysteriaItem.DownMbps = 100
    $cfg.HysteriaItem.HopInterval = 30

    if ($cfg.CoreTypeItem) {
        $foundHy2 = $false
        foreach ($item in $cfg.CoreTypeItem) {
            if ($item.ConfigType -eq 7) {
                $item.CoreType = 2
                $foundHy2 = $true
            }
        }
        if (-not $foundHy2) {
            $cfg.CoreTypeItem += [pscustomobject]@{ ConfigType = 7; CoreType = 2 }
        }
    }

    if (-not $cfg.SimpleDNSItem) { $cfg | Add-Member -NotePropertyName 'SimpleDNSItem' -NotePropertyValue ([pscustomobject]@{}) }
    $cfg.SimpleDNSItem.FakeIP = $true
    $cfg.SimpleDNSItem.GlobalFakeIp = $true
    $cfg.SimpleDNSItem.EnableHappyEyeballs = $false

    $newJson = $cfg | ConvertTo-Json -Depth 20
    [System.IO.File]::WriteAllText($cfgPath, $newJson, $utf8NoBom)
    Write-Host "[4/5] 已完成 v2rayN 核心加速参数写入" -ForegroundColor Green

    if (-not $DryRun) {
        Write-Host "[5/5] 检查本机网卡与系统瓶颈..." -ForegroundColor Cyan
        try {
            powercfg /SETACVALUEINDEX SCHEME_CURRENT 19cbb8fa-5279-450e-9fac-8a3d5fedd0c1 12bbebe6-58d6-4636-95bb-3217ef867c1a 0 | Out-Null
            powercfg /SETDCVALUEINDEX SCHEME_CURRENT 19cbb8fa-5279-450e-9fac-8a3d5fedd0c1 12bbebe6-58d6-4636-95bb-3217ef867c1a 0 | Out-Null
            powercfg /SETACTIVE SCHEME_CURRENT | Out-Null
            Write-Host "  ✓ 无线网卡电源模式已锁定 [最高性能]" -ForegroundColor Green
        } catch {}

        $usbHotspot = Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object {
            $_.NetAdapter.Status -eq 'Up' -and $_.InterfaceDescription -match 'Apple Mobile Device' -and $_.IPv4DefaultGateway
        }
        if ($usbHotspot) {
            Write-Host "  ! 警告: 检测到手机 USB 个人热点 ($($usbHotspot.InterfaceAlias)) 在线，Windows 默认会优先走手机流量导致极慢，不用时请关闭手机热点！" -ForegroundColor Yellow
        } else {
            Write-Host "  ✓ 未发现手机热点抢占默认路由" -ForegroundColor Green
        }

        $killer = Get-Service -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -match 'Killer Network|SmartByte|Rivet' -and $_.Status -eq 'Running' }
        if ($killer) {
            Write-Host "  ! 警告: 检测到系统正在运行限速软件服务 [$($killer.DisplayName -join ', ')]，建议在服务中将其停止并设为禁用。" -ForegroundColor Yellow
        } else {
            Write-Host "  ✓ 未发现 Killer / SmartByte 后台限速服务" -ForegroundColor Green
        }
    }

    Write-Host ""
    Write-Host "==================== 优化结果汇总 ====================" -ForegroundColor Green
    Write-Host "  • Tun 协议栈 / MTU:  system / 1500"
    Write-Host "  • Tun 路由排除 IP:   $($cfg.TunModeItem.RouteExcludeAddress -join ', ')"
    Write-Host "  • Hysteria2 Brutal:  上行 100Mbps / 下行 100Mbps (Xray 核心)"
    Write-Host "  • FakeIP 秒连优化:   已开启 (FakeIP=true, GlobalFakeIp=true)"
    Write-Host "======================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "⚠️ 重要提醒: 启动 v2rayN 后，如不需要 Windows 更新等国内流量走代理，" -ForegroundColor Yellow
    Write-Host "   请将主界面底部路由下拉框设为 【V4-绕过大陆(Whitelist)】！" -ForegroundColor Yellow
    Write-Host ""

    if (-not $DryRun) {
        if (Test-Path $v2Exe) {
            Start-Process -FilePath $v2Exe -WorkingDirectory $v2Dir
            Write-Host "✓ 已自动重新启动 v2rayN。" -ForegroundColor Green
        }
        Read-Host "按回车键关闭窗口"
    }
} finally {
    Cleanup-TempSelf
}