@echo off
chcp 65001 >nul
title Codex 本地网络排查与修复工具 (通用版 v1.1)
echo 正在启动 Codex 本地网络排查与修复工具 (通用版 v1.1)...
echo （默认先只读诊断，任何修改都会先自动备份并经你确认）
echo.
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "%~dp0codex-network-fix.ps1" %*
echo.
pause
