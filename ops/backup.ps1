#Requires -Version 7
<#
一键备份（本机仓库根运行）：db + 快照文本。密码永不落地。
  .\ops\backup.ps1 [-Pi 16.local] [-Date yyyyMMdd]
前置：Pi 在线（家里网或同一热点），~/.ssh/aiot_pi 免密。
产物：backups/aiot-<Date>.db（git 自动忽略）+ ops/snapshot-<Date>/（可入库）。
#>
param(
	[string]$Pi = "16.local",
	[string]$Date = ""
)
$ErrorActionPreference = "Stop"
if ($Date -eq "") { $Date = Get-Date -Format "yyyyMMdd" }
$Key = "$HOME/.ssh/aiot_pi"

function Invoke-Pi([string]$Command) {
	ssh -i $Key -o BatchMode=yes -o ConnectTimeout=10 "pi@$Pi" $Command
}

# 验明正身：防抓错机器（课上多台 Pi 同名是真实发生过的坑）
$Got = (Invoke-Pi "hostname").Trim()
if ($Got -ne "16") { throw "连上的是 [$Got] 不是 [16]，中止" }

New-Item -ItemType Directory -Force "backups" | Out-Null
New-Item -ItemType Directory -Force "ops/snapshot-$Date" | Out-Null

scp -i $Key -o BatchMode=yes "pi@${Pi}:~/UnoPI-HomeAIOT-Ajou.Quan/backend/aiot.db" "backups/aiot-$Date.db"
$Remote = [long](Invoke-Pi "stat -c %s ~/UnoPI-HomeAIOT-Ajou.Quan/backend/aiot.db").Trim()
$Local = (Get-Item "backups/aiot-$Date.db").Length
if ($Remote -ne $Local) { throw "db 大小对不上 remote=$Remote local=$Local" }

scp -i $Key -o BatchMode=yes "ops/dbcheck.py" "pi@${Pi}:/tmp/dbcheck.py"
Invoke-Pi "python3 /tmp/dbcheck.py; rm /tmp/dbcheck.py" | Out-File -Encoding utf8 "ops/snapshot-$Date/db-info.txt"
Invoke-Pi "cat /etc/systemd/system/pi-aiot.service" | Out-File -Encoding utf8 "ops/snapshot-$Date/pi-aiot.service"
Invoke-Pi "nmcli -t -f NAME,TYPE,AUTOCONNECT,AUTOCONNECT-PRIORITY connection show" | Out-File -Encoding utf8 "ops/snapshot-$Date/wifi-profiles.txt"
Invoke-Pi "~/aiot-venv/bin/pip freeze" | Out-File -Encoding utf8 "ops/snapshot-$Date/pip-freeze.txt"

Write-Host "备份完成：backups/aiot-$Date.db（$Local 字节）+ ops/snapshot-$Date/"
Write-Host "下一步：把本次日期记进 Docs/PI_SETUP.md 第 8 节"
