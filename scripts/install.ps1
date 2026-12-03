#Requires -Version 5.1
<#
.SYNOPSIS
    把 dist\mla 装到用户级目录（默认 %LOCALAPPDATA%\Programs\mla）并建桌面快捷方式。

.DESCRIPTION
    onedir 产物是「mla.exe + _internal\」一个整体：exe 必须和 _internal 同级，
    单独把 exe 拷走起不来。所以这里整目录复制，不提供「只拷 exe」的选项。

    两种用法共用一个脚本：
      - 仓库内：`scripts\install.ps1`，源默认 `dist\mla`；
      - 分发包内：`install.ps1` 和 `mla.exe`、`_internal` 放在一起（build_exe.ps1 会随包复制），
        源默认就是脚本所在目录，用户解压后双击旁边的 `一键安装.bat` 即可。

    用户数据在 %LOCALAPPDATA%\mla\（`mla.config.mla_home()` 的默认值），与程序目录
    完全分离：删除或替换程序目录不会丢数据，这也是敢做整目录替换的前提。

    不写注册表、不改环境变量、不需要管理员权限。重复运行是幂等的：
      - 目标目录已存在且非空 → 默认先备份为 `<目标目录>.bak-<yyyyMMddHHmmss>` 再覆盖；
      - 加 -Force → 直接删掉旧目录，不留备份；
      - 桌面快捷方式已存在 → 直接覆盖（CreateShortcut + Save 本身就是覆盖语义）。

    覆盖前会检测 mla 进程：正在运行的程序会锁住 mla.exe 与 _internal 里的 dll，
    复制必失败；这里**不强杀进程**，只报错让用户自己关窗口。

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File scripts\install.ps1

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Force -SkipShortcut
#>
[CmdletBinding()]
param(
    # 源目录（含 mla.exe 与 _internal）；留空自动识别：脚本目录里有 _internal
    # 就用脚本所在目录（分发包内），否则用 <仓库根>\dist\mla（仓库内）
    [string]$Source = "",

    # 安装目录；留空用 %LOCALAPPDATA%\Programs\mla
    [string]$Destination = "",

    # 不建桌面快捷方式
    [switch]$SkipShortcut,

    # 直接删掉旧安装目录，不备份
    [switch]$Force
)

$ErrorActionPreference = "Stop"

function Fail {
    param([string]$Message, [string]$NextStep)
    Write-Host ""
    Write-Host "安装失败：$Message" -ForegroundColor Red
    if ($NextStep) {
        Write-Host "下一步：$NextStep" -ForegroundColor Yellow
    }
    exit 1
}

# 1. 解析路径（相对脚本位置，不看 cwd）
if (-not $Source) {
    # 两种用法共用同一个脚本：
    #   - 仓库内：scripts\install.ps1，源是 ..\dist\mla；
    #   - 分发包内：install.ps1 与 mla.exe、_internal 同级，源就是脚本所在目录。
    # 用 _internal 是否存在来判定——它是 onedir 产物的标志，仓库里的 scripts\ 下没有。
    $Source = if (Test-Path (Join-Path $PSScriptRoot '_internal')) {
        $PSScriptRoot
    }
    else {
        Join-Path $PSScriptRoot '..\dist\mla'
    }
}
if (-not $Destination) {
    if (-not $env:LOCALAPPDATA) {
        Fail "环境变量 LOCALAPPDATA 为空，无法确定默认安装目录" "用 -Destination 显式指定安装目录，例如 -Destination D:\mla"
    }
    $Destination = Join-Path $env:LOCALAPPDATA "Programs\mla"
}

$Source = $Source.TrimEnd('\', '/')
$Destination = $Destination.TrimEnd('\', '/')

if (-not (Test-Path -LiteralPath $Source)) {
    Fail "找不到构建产物目录：$Source" "先跑 scripts\build_exe.ps1 生成 dist\mla（需要先安装打包依赖：pip install -e .[package]）"
}
$Source = (Resolve-Path -LiteralPath $Source).Path

# 目标可能还不存在，只能先规范化成绝对路径再比较
$Destination = [System.IO.Path]::GetFullPath($Destination).TrimEnd('\', '/')
if ($Destination -eq $Source) {
    # 套娃场景：用户就在 %LOCALAPPDATA%\Programs\mla 里双击了分发包里的脚本，
    # 源和目标本来就是同一个目录，程序已经装好了。这不是错误，友好退出即可。
    Write-Host ""
    Write-Host "你已经在安装位置了，无需重复安装。" -ForegroundColor Green
    Write-Host "程序位置：$Destination"
    $sameHome = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { $env:USERPROFILE }
    Write-Host "数据位置：$(Join-Path $sameHome 'mla')（设置、历史、日志都在这里）"
    Write-Host "直接双击本目录下的 mla.exe 即可使用。"
    Write-Host "如果只是想重建桌面快捷方式：删掉这个目录后重新解压再运行，或手动右键 mla.exe 选择“发送到 → 桌面快捷方式”。"
    exit 0
}
if ($Destination.StartsWith($Source + '\', [StringComparison]::OrdinalIgnoreCase)) {
    Fail "安装目录不能放在构建产物目录里面：$Destination" "换一个 -Destination，例如 %LOCALAPPDATA%\Programs\mla"
}

# 2. 校验产物：两个关键文件都在，才值得往下复制
$sourceExe = Join-Path $Source "mla.exe"
if (-not (Test-Path -LiteralPath $sourceExe)) {
    Fail "构建产物里没有 mla.exe：$sourceExe" "先跑 scripts\build_exe.ps1（产物在 dist\mla\）"
}
$sourceIndex = Join-Path $Source "_internal\mla\api\static\index.html"
if (-not (Test-Path -LiteralPath $sourceIndex)) {
    Fail "构建产物缺少前端页面：$sourceIndex" "先跑 scripts\build_exe.ps1（它会把 web\dist 同步进包里）"
}

# 3. 占用检测：程序开着时文件被锁，覆盖必失败；不强杀——用户可能正在核对合同
$targetExe = Join-Path $Destination "mla.exe"
if (Test-Path -LiteralPath $targetExe) {
    $running = @(Get-Process -Name mla -ErrorAction SilentlyContinue)
    if ($running.Count -gt 0) {
        $procIds = ($running | ForEach-Object { $_.Id }) -join ", "
        Fail "程序正在运行（进程名 mla，PID $procIds），文件被占用无法替换" "先关闭正在运行的程序（那个黑色控制台窗口）再重试；本脚本不会强杀进程"
    }
}

# 4. 目标目录：不存在则创建；存在且非空则备份（或 -Force 直接删）
$backup = $null
if (Test-Path -LiteralPath $Destination) {
    if (-not (Test-Path -LiteralPath $Destination -PathType Container)) {
        Fail "安装位置已有同名文件（不是目录）：$Destination" "删掉这个文件，或换一个 -Destination"
    }
    $existing = @(Get-ChildItem -LiteralPath $Destination -Force)
    if ($existing.Count -gt 0) {
        if ($Force) {
            Write-Host "删除旧安装目录（-Force，不备份）：$Destination"
            Remove-Item -LiteralPath $Destination -Recurse -Force
        }
        else {
            $stamp = Get-Date -Format "yyyyMMddHHmmss"
            $backup = "$Destination.bak-$stamp"
            $suffix = 0
            while (Test-Path -LiteralPath $backup) {
                $suffix++
                $backup = "$Destination.bak-$stamp-$suffix"
            }
            Write-Host "备份旧安装：$Destination -> $backup"
            Move-Item -LiteralPath $Destination -Destination $backup
        }
    }
}
if (-not (Test-Path -LiteralPath $Destination)) {
    New-Item -ItemType Directory -Path $Destination -Force | Out-Null
}

# 5. 复制（整目录：exe 与 _internal 必须同级）
Write-Host "复制文件：$Source -> $Destination"
Copy-Item -Path (Join-Path $Source "*") -Destination $Destination -Recurse -Force

# 6. 校验落地的两个关键文件
$installedExe = Join-Path $Destination "mla.exe"
$installedIndex = Join-Path $Destination "_internal\mla\api\static\index.html"
if (-not (Test-Path -LiteralPath $installedExe)) {
    Fail "复制后找不到 mla.exe：$installedExe" "重跑本脚本；若仍失败，检查磁盘空间与杀毒软件是否拦截了文件复制"
}
if (-not (Test-Path -LiteralPath $installedIndex)) {
    Fail "复制后缺少前端页面：$installedIndex" "重跑本脚本；若仍失败，检查磁盘空间与杀毒软件是否拦截了文件复制"
}

# 7. 桌面快捷方式（幂等：已存在就覆盖）
$lnkPath = $null
if (-not $SkipShortcut) {
    $desktop = [Environment]::GetFolderPath('Desktop')
    if (-not $desktop -or -not (Test-Path -LiteralPath $desktop)) {
        Write-Warning "找不到桌面目录，跳过快捷方式"
        Write-Warning "你可以手动右键 $installedExe，选择“发送到 → 桌面快捷方式”"
    }
    else {
        $lnk = Join-Path $desktop '用工风险核对助手.lnk'
        try {
            $shell = New-Object -ComObject WScript.Shell
            $shortcut = $shell.CreateShortcut($lnk)
            $shortcut.TargetPath = $installedExe
            # 工作目录设成程序目录：快捷方式可以从任意位置启动（已实测 cwd 不影响服务）
            $shortcut.WorkingDirectory = $Destination
            $shortcut.IconLocation = $installedExe
            $shortcut.Description = '小微企业用工风险辅助系统'
            $shortcut.Save()
            $lnkPath = $lnk
        }
        catch {
            # 程序已经装好了，快捷方式失败不影响使用，只提醒手动建
            Write-Warning "创建桌面快捷方式失败：$($_.Exception.Message)"
            Write-Warning "程序已安装完成；你可以手动右键 $installedExe，选择“发送到 → 桌面快捷方式”"
        }
    }
}

# 8. 结果汇总
$totalBytes = (Get-ChildItem -LiteralPath $Destination -Recurse -File | Measure-Object Length -Sum).Sum
$homeDir = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { $env:USERPROFILE }
$dataDir = Join-Path $homeDir "mla"

Write-Host ""
Write-Host "安装完成。" -ForegroundColor Green
Write-Host ("程序位置：{0}（{1:N1} MB）" -f $Destination, ($totalBytes / 1MB))
if ($lnkPath) {
    Write-Host "快捷方式：$lnkPath"
}
else {
    Write-Host "快捷方式：未创建（-SkipShortcut 或创建失败，见上面的提示）"
}
Write-Host "数据位置：$dataDir（设置、历史、日志都在这里；首次运行时自动创建）"
Write-Host "删除程序目录不会丢数据——数据不在程序目录里。"
if ($backup) {
    Write-Host "旧版本备份：$backup（确认新版本可用后可以手动删掉）"
}
# 显式退出码：脚本里跑过会往 stderr 写字的外部命令时，powershell -File 可能误判失败
exit 0
