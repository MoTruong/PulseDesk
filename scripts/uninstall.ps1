[CmdletBinding()]
param(
    [switch]$KeepData = ($env:PULSEDESK_KEEP_DATA -eq "1"),
    [switch]$Yes = ($env:PULSEDESK_YES -eq "1"),
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$AppName = "PulseDesk"
$AppId = "vn.pulsedesk.activitytracker"
$PkgName = "pulsedesk-activity-tracker"

function Write-Log {
    param([string]$Message)
    Write-Host "[PulseDesk] $Message" -ForegroundColor Cyan
}

function Write-Success {
    param([string]$Message)
    Write-Host "[PulseDesk] $Message" -ForegroundColor Green
}

function Remove-TargetPath {
    param([string]$Path)
    if ([string]::IsNullOrWhiteSpace($Path) -or -not (Test-Path -LiteralPath $Path)) {
        return
    }
    if ($DryRun) {
        Write-Log "[dry-run] Would remove: $Path"
        return
    }
    Write-Log "Removing: $Path"
    Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction SilentlyContinue
}

if (-not $DryRun -and -not $Yes) {
    Write-Host ""
    if ($KeepData) {
        Write-Log "This will uninstall $AppName, remove startup entries and caches, and KEEP your activity data & .txt notes."
    } else {
        Write-Log "This will COMPLETELY uninstall $AppName, including startup entries, caches, settings, activity logs, and daily .txt notes."
        Write-Log "Tip: set `$env:PULSEDESK_KEEP_DATA='1' (or pass -KeepData) to preserve your notes and activity history."
    }

    $Confirm = Read-Host "Proceed with uninstall? [y/N]"
    if ($Confirm -notmatch '^(y|yes)$') {
        Write-Log "Uninstall cancelled."
        return
    }
}

# 1. Stop running PulseDesk processes
$Running = Get-Process -Name $AppName -ErrorAction SilentlyContinue
if ($Running) {
    if ($DryRun) {
        Write-Log "[dry-run] Would stop running $AppName processes"
    } else {
        Write-Log "Stopping running $AppName processes..."
        $Running | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 800
    }
}

# 2. Run registered NSIS uninstaller silently (HKCU & HKLM)
$UninstallRoots = @(
    "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
    "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
    "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*"
)

$FoundUninstaller = $false
foreach ($Root in $UninstallRoots) {
    $Entries = Get-ItemProperty -Path $Root -ErrorAction SilentlyContinue | Where-Object {
        $_.DisplayName -like "*$AppName*" -or
        $_.PSChildName -like "*$AppId*" -or
        $_.PSChildName -like "*$PkgName*"
    }

    foreach ($Entry in $Entries) {
        $RawCmd = if ($Entry.QuietUninstallString) { $Entry.QuietUninstallString } else { $Entry.UninstallString }
        if (-not $RawCmd) { continue }

        $ExePath = $null
        if ($RawCmd -match '^"([^"]+)"') {
            $ExePath = $Matches[1]
        } else {
            $ExePath = ($RawCmd -split '\s+')[0]
        }

        if ($ExePath -and (Test-Path -LiteralPath $ExePath)) {
            $FoundUninstaller = $true
            if ($DryRun) {
                Write-Log "[dry-run] Would run uninstaller: `"$ExePath`" /S"
            } else {
                Write-Log "Running NSIS uninstaller: $ExePath"
                $Proc = Start-Process -FilePath $ExePath -ArgumentList "/S" -Wait -PassThru
                if ($Proc.ExitCode -ne 0) {
                    Write-Warning "Uninstaller exited with code $($Proc.ExitCode); continuing cleanup..."
                }
            }
        }
    }
}

if (-not $FoundUninstaller) {
    Write-Log "No registered NSIS uninstaller found; cleaning leftover files and registry entries."
}

# 3. Remove Windows login / startup registry entries
$RunKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
if (Test-Path $RunKey) {
    $RunProps = (Get-ItemProperty -Path $RunKey -ErrorAction SilentlyContinue).PSObject.Properties |
        Where-Object {
            $_.Name -notmatch '^PS(Path|ParentPath|ChildName|Drive|Provider)$' -and (
                $_.Name -like "*$AppName*" -or
                $_.Name -like "*$PkgName*" -or
                ("$($_.Value)" -like "*$AppName*")
            )
        }

    foreach ($Prop in $RunProps) {
        if ($DryRun) {
            Write-Log "[dry-run] Would remove startup registry value: $RunKey\$($Prop.Name)"
        } else {
            Write-Log "Removing startup registry value: $($Prop.Name)"
            Remove-ItemProperty -Path $RunKey -Name $Prop.Name -ErrorAction SilentlyContinue
        }
    }
}

# 4. Remove leftover installation directories & shortcuts
$InstallDirs = @(
    (Join-Path $env:LOCALAPPDATA "Programs\$AppName"),
    (Join-Path $env:ProgramFiles $AppName),
    $(if (${env:ProgramFiles(x86)}) { Join-Path ${env:ProgramFiles(x86)} $AppName })
)
foreach ($Dir in $InstallDirs) {
    Remove-TargetPath $Dir
}

$Shortcuts = @(
    (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\$AppName.lnk"),
    (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\$AppName"),
    (Join-Path $env:USERPROFILE "Desktop\$AppName.lnk")
)
foreach ($Shortcut in $Shortcuts) {
    Remove-TargetPath $Shortcut
}

# 5. Remove caches and updater metadata
$CacheDirs = @(
    (Join-Path $env:LOCALAPPDATA "$PkgName-updater"),
    (Join-Path $env:LOCALAPPDATA $AppName)
)
foreach ($Cache in $CacheDirs) {
    Remove-TargetPath $Cache
}

# 6. Remove user data (activity-log.json, settings.json, notes/*.txt, wallpaper)
$DataDirs = @(
    (Join-Path $env:APPDATA $AppName),
    (Join-Path $env:APPDATA $PkgName)
)
if (-not $KeepData) {
    foreach ($DataDir in $DataDirs) {
        Remove-TargetPath $DataDir
    }
} else {
    Write-Log "Preserving user data in $env:APPDATA\$AppName (-KeepData)."
}

Write-Success "PulseDesk has been completely uninstalled from Windows."
