[CmdletBinding()]
param(
    [string]$Version = $(if ($env:PULSEDESK_VERSION) { $env:PULSEDESK_VERSION } else { "latest" }),
    [switch]$Interactive,
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$Repo = "MoTruong/PulseDesk"
$AppName = "PulseDesk"
$ApiBase = "https://api.github.com/repos/$Repo/releases"

function Write-Log {
    param([string]$Message)
    Write-Host "[PulseDesk] $Message" -ForegroundColor Cyan
}

function Write-Success {
    param([string]$Message)
    Write-Host "[PulseDesk] $Message" -ForegroundColor Green
}

try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
} catch {
    # PowerShell 7+ manages TLS automatically
}

if ($Version -eq "latest" -or [string]::IsNullOrWhiteSpace($Version)) {
    $ReleaseApi = "$ApiBase/latest"
} else {
    $Tag = if ($Version.StartsWith("v")) { $Version } else { "v$Version" }
    $ReleaseApi = "$ApiBase/tags/$Tag"
}

Write-Log "Checking GitHub Releases ($Repo, target: $Version)..."
$Headers = @{
    "Accept"     = "application/vnd.github+json"
    "User-Agent" = "PulseDesk-Installer"
}
$Release = Invoke-RestMethod -Uri $ReleaseApi -Headers $Headers -Method Get

$ResolvedTag = $Release.tag_name
if (-not $ResolvedTag) {
    throw "Could not determine release tag from GitHub API response."
}

$Arch = $env:PROCESSOR_ARCHITECTURE
$ArchPattern = if ($Arch -match "ARM64") { "arm64|aarch64" } else { "x64|amd64|x86_64" }

$ExeAssets = @($Release.assets | Where-Object { $_.name -match "\.exe$" })
if ($ExeAssets.Count -eq 0) {
    throw "No Windows .exe installer found in release $ResolvedTag."
}

$Asset = $ExeAssets | Where-Object { $_.name -match $ArchPattern } | Select-Object -First 1
if (-not $Asset) {
    $Asset = $ExeAssets | Select-Object -First 1
}

$AssetName = $Asset.name
$DownloadUrl = $Asset.browser_download_url
Write-Log "Found release ${ResolvedTag}: $AssetName"

if ($DryRun) {
    Write-Log "[dry-run] Would download: $DownloadUrl"
    if ($Interactive) {
        Write-Log "[dry-run] Would run interactive NSIS installer"
    } else {
        Write-Log "[dry-run] Would run silent NSIS installer (/S)"
    }
    return
}

$TempFile = Join-Path $env:TEMP $AssetName

try {
    $Running = Get-Process -Name $AppName -ErrorAction SilentlyContinue
    if ($Running) {
        Write-Log "Closing running $AppName..."
        $Running | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 800
    }

    Write-Log "Downloading $AssetName..."
    Invoke-WebRequest -Uri $DownloadUrl -OutFile $TempFile -UseBasicParsing

    if ($Interactive) {
        Write-Log "Launching interactive installer..."
        $Proc = Start-Process -FilePath $TempFile -Wait -PassThru
    } else {
        Write-Log "Installing $AppName silently..."
        $Proc = Start-Process -FilePath $TempFile -ArgumentList "/S" -Wait -PassThru
    }

    if ($Proc.ExitCode -ne 0) {
        throw "Installer exited with code $($Proc.ExitCode)."
    }

    Write-Success "PulseDesk $ResolvedTag installed successfully!"
    Write-Host "You can now launch PulseDesk from the Start Menu or Desktop shortcut."
} finally {
    if (Test-Path $TempFile) {
        Remove-Item -Path $TempFile -Force -ErrorAction SilentlyContinue
    }
}
