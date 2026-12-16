[CmdletBinding()]
param(
    [switch]$Native,
    [switch]$SkipLiveVerify,
    [string]$SdkPath = (Join-Path ([Environment]::GetFolderPath('UserProfile')) '.tws-windows-toolchain\webview2-1.0.3800.47'),
    [string]$InstallerCompiler
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$branch = (& git -C $repoRoot rev-parse --abbrev-ref HEAD).Trim()
if ($branch -eq 'main') {
    throw 'Refusing to push a Windows Dev build from branch main. Switch to dev first.'
}

function Find-InnoSetup {
    param([string]$Explicit)
    if ($Explicit) { return $Explicit }
    $cmd = Get-Command ISCC.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        (Join-Path ([Environment]::GetFolderPath('UserProfile')) '.tws-windows-toolchain\InnoSetup-7.1.1\ISCC.exe'),
        (Join-Path ([Environment]::GetFolderPath('UserProfile')) '.tws-windows-toolchain\inno\ISCC.exe'),
        (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Programs\Inno Setup 7\ISCC.exe'),
        (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Programs\Inno Setup 6\ISCC.exe'),
        'C:\Program Files (x86)\Inno Setup 7\ISCC.exe',
        'C:\Program Files (x86)\Inno Setup 6\ISCC.exe',
        'C:\Program Files\Inno Setup 7\ISCC.exe',
        'C:\Program Files\Inno Setup 6\ISCC.exe'
    )
    foreach ($p in $candidates) {
        if (Test-Path -LiteralPath $p -PathType Leaf) { return $p }
    }
    return $null
}

$repo = 'TheshyOcean/to-writing-studio'
$tag = 'windows-dev'
$manifestName = 'windows-dev-update.json'
$prev = $null
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('tws-dev-check-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
try {
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $null = & gh release view $tag -R $repo --json assets 2>$null
        $hasRelease = ($LASTEXITCODE -eq 0)
        if ($hasRelease) {
            & gh release download $tag -R $repo --pattern $manifestName --dir $tmp 2>$null
            if ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $tmp $manifestName))) {
                $envObj = Get-Content -Raw -LiteralPath (Join-Path $tmp $manifestName) | ConvertFrom-Json
                $prev = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($envObj.payload)) | ConvertFrom-Json
            }
        }
    } finally {
        $ErrorActionPreference = $prevEap
    }
} finally {
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
}

$studio = [IO.File]::ReadAllText((Join-Path $repoRoot 'studio.js'))
$versionMatch = [regex]::Match($studio, "(?m)^var VERSION='Beta V(?<version>\d+\.\d+\.\d+)';")
if (!$versionMatch.Success) { throw 'Cannot read version from studio.js' }
$currentVersion = $versionMatch.Groups['version'].Value

$webOnly = $false
if (!$prev) {
    $nativeRev = 1
    $webRev = 1
    $webOnly = $false
} elseif ($Native -or $prev.version -ne $currentVersion) {
    $nativeRev = [int]$prev.nativeRevision + 1
    $webRev = [int]$prev.webRevision + 1
    $webOnly = $false
} else {
    $nativeRev = [int]$prev.nativeRevision
    $webRev = [int]$prev.webRevision + 1
    $webOnly = $true
}

$iscc = Find-InnoSetup -Explicit $InstallerCompiler
if (!$webOnly -and !$iscc) {
    throw 'Inno Setup (ISCC.exe) is required to build a native Windows Dev installer. Pass -InstallerCompiler <path>.'
}

$buildArgs = @{
    Channel        = 'dev'
    SdkPath        = $SdkPath
    NativeRevision = $nativeRev
    WebRevision    = $webRev
}
if (!$webOnly) { $buildArgs.InstallerCompiler = $iscc }

Write-Host "Building Windows Dev (v$currentVersion, native=r$nativeRev, web=w$webRev, webOnly=$webOnly)..." -ForegroundColor Cyan
& (Join-Path $PSScriptRoot 'build.ps1') @buildArgs

$buildInfo = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'build\windows-dev-update-build.json') | ConvertFrom-Json
if ($webOnly -and $prev -and $buildInfo.assetBase -ne $prev.assetBase) {
    Write-Host 'Bundled assets (bg/fonts/logo/vendor) changed since last native dev build; automatically upgrading to native dev build...' -ForegroundColor Yellow
    if (!$iscc) { throw 'Inno Setup (ISCC.exe) is required for a native dev build.' }
    $webOnly = $false
    $nativeRev = [int]$prev.nativeRevision + 1
    $buildArgs.NativeRevision = $nativeRev
    $buildArgs.InstallerCompiler = $iscc
    & (Join-Path $PSScriptRoot 'build.ps1') @buildArgs
}

Write-Host "Publishing signed update to GitHub Release '$tag'..." -ForegroundColor Cyan
$pubArgs = @{ Channel = 'dev' }
if ($webOnly) { $pubArgs.WebOnly = $true }
$url = & (Join-Path $PSScriptRoot 'publish-update.ps1') @pubArgs
Write-Host "Published Windows Dev release: $url" -ForegroundColor Green

if (!$SkipLiveVerify) {
    Write-Host 'Verifying live signed Windows Dev hot-update end-to-end...' -ForegroundColor Cyan
    & (Join-Path $PSScriptRoot 'tests\verify-windows-update.ps1') -Channel dev -Live
}
