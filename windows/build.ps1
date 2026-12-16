[CmdletBinding()]
param(
    [string]$SdkPath = (Join-Path ([Environment]::GetFolderPath('UserProfile')) '.tws-windows-toolchain\webview2-1.0.3800.47'),
    [string]$InstallerCompiler,
    [ValidateSet('stable', 'dev')][string]$Channel = 'stable',
    [ValidateRange(1, 65534)][int]$NativeRevision = 1,
    [ValidateRange(1, 2147483647)][int]$WebRevision = 1
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$repo = Split-Path $PSScriptRoot
$studio = [IO.File]::ReadAllText((Join-Path $repo 'studio.js'))
$versionMatch = [regex]::Match($studio, "(?m)^var VERSION='Beta V(?<version>\d+\.\d+\.\d+)';")
if (!$versionMatch.Success) { throw 'Cannot determine the shared desktop version from studio.js' }
$version = $versionMatch.Groups['version'].Value

$isDev = $Channel -eq 'dev'
$channelId = if ($isDev) { 'windows-x64-dev' } else { 'windows-x64' }
$appTitle = if ($isDev) { 'To Writing Studio Dev' } else { 'To Writing Studio' }
$appDescription = if ($isDev) { 'To 写作工作台 · Windows 开发者版' } else { 'To 写作工作台 · Windows端' }
$appId = if ($isDev) { '{8A6F4E2D-5C3B-4A91-9D7E-1B2C3D4E5F60}' } else { '{C6733117-927A-4BB8-A0C4-9487446B3DD1}' }
$dataFolder = $appTitle
$releaseTag = if ($isDev) { 'windows-dev' } else { 'windows-latest' }
$manifestFileName = if ($isDev) { 'windows-dev-update.json' } else { 'windows-update.json' }
$mirrorBase = if ($isDev) { '' } else { 'https://to-update-mirror-production.up.railway.app/windows/' }
$filePrefix = if ($isDev) { 'To-Writing-Studio-Dev-Beta-V' } else { 'To-Writing-Studio-Beta-V' }
$webPrefix = if ($isDev) { 'windows-dev-web-r' } else { 'windows-web-r' }
$exeFileName = if ($isDev) { 'To-Writing-Studio-Dev.exe' } else { 'To-Writing-Studio.exe' }
$buildMetaName = if ($isDev) { 'windows-dev-update-build.json' } else { 'windows-update-build.json' }
$infoSuffix = if ($isDev) { 'dev-windows' } else { 'beta-windows' }

$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$sources = Join-Path $PSScriptRoot 'src'
$publicKey = Join-Path $PSScriptRoot 'update-public-key.xml'
$sdkLibraries = Join-Path $SdkPath 'lib\net462'
$core = Join-Path $sdkLibraries 'Microsoft.Web.WebView2.Core.dll'
$winForms = Join-Path $sdkLibraries 'Microsoft.Web.WebView2.WinForms.dll'
$loader = Join-Path $SdkPath 'runtimes\win-x64\native\WebView2Loader.dll'
foreach ($path in @($compiler, $core, $winForms, $loader, $publicKey)) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing build dependency $path" }
}
if ($InstallerCompiler) {
    $InstallerCompiler = (Resolve-Path -LiteralPath $InstallerCompiler).ProviderPath
}

$build = (New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot 'build') -Force).FullName
$stage = Join-Path $build ([guid]::NewGuid().ToString('N'))
$payload = Join-Path $stage 'payload'
$www = Join-Path $payload 'www'
$runtime = Join-Path $payload 'runtime'
$archive = Join-Path $stage 'assets.zip'
$web = Join-Path $stage 'web'
$webArchive = Join-Path $stage "$webPrefix$WebRevision.zip"
$icon = Join-Path $stage 'To.ico'
$manifest = Join-Path $stage 'app.manifest'
$candidate = Join-Path $stage $exeFileName
$appName = "$filePrefix$version-Windows-x64"
$output = Join-Path $build "$appName.exe"

try {
    function New-PosixZip([string]$SourceDir, [string]$ZipPath) {
        if (Test-Path -LiteralPath $ZipPath) { Remove-Item -LiteralPath $ZipPath -Force }
        $zip = [IO.Compression.ZipFile]::Open($ZipPath, [IO.Compression.ZipArchiveMode]::Create)
        try {
            Get-ChildItem -LiteralPath $SourceDir -File -Recurse | Sort-Object FullName | ForEach-Object {
                $rel = $_.FullName.Substring($SourceDir.Length + 1).Replace('\', '/')
                [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, [IO.Compression.CompressionLevel]::Optimal)
            }
        } finally {
            $zip.Dispose()
        }
    }
    New-Item -ItemType Directory -Path $www, $runtime -Force | Out-Null
    foreach ($directory in @('bg', 'fonts', 'js', 'logo', 'vendor')) {
        Copy-Item -LiteralPath (Join-Path $repo $directory) -Destination $www -Recurse
    }
    $webOnlyWelcome = @('index.html', 'welcome.css', 'welcome.js')
    Get-ChildItem -LiteralPath $repo -File | Where-Object {
        ($webOnlyWelcome -notcontains $_.Name) -and (
            ($_.Extension -in @('.html', '.css', '.js', '.png', '.svg', '.webmanifest')) -or ($_.Name -in @('ARPHICPL-strokes.txt', 'LICENSE'))
        )
    } | Copy-Item -Destination $www
    # The Mac shell also serves a no-op worker. A bundled copy must load from the app package on every launch.
    $worker = "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',()=>self.clients.claim());`n"
    [IO.File]::WriteAllText((Join-Path $www 'sw.js'), $worker)
    New-Item -ItemType Directory -Path $web | Out-Null
    Copy-Item -LiteralPath (Join-Path $www 'js') -Destination $web -Recurse
    Get-ChildItem -LiteralPath $www -File | Where-Object { $_.Extension -in '.html', '.css', '.js', '.webmanifest' } |
        Copy-Item -Destination $web
    New-PosixZip $web $webArchive
    # A web update only uses bundled assets from the exact same native foundation.
    $baseLines = Get-ChildItem -LiteralPath $www -File -Recurse | Sort-Object FullName | ForEach-Object {
        $name = $_.FullName.Substring($www.Length + 1).Replace('\', '/')
        if (!(Test-Path -LiteralPath (Join-Path $web $name) -PathType Leaf)) {
            $name + ' ' + (Get-FileHash -LiteralPath $_.FullName).Hash.ToLowerInvariant()
        }
    }
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $baseBytes = [Text.Encoding]::UTF8.GetBytes(($baseLines -join "`n"))
        $assetBase = [BitConverter]::ToString($sha.ComputeHash($baseBytes)).Replace('-', '').ToLowerInvariant()
    } finally { $sha.Dispose() }
    Copy-Item -LiteralPath $core, $winForms, $loader, (Join-Path $SdkPath 'LICENSE.txt'), (Join-Path $SdkPath 'NOTICE.txt') -Destination $runtime
    New-PosixZip $payload $archive
    $fingerprint = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant().Substring(0, 24)
    $packageInfo = Join-Path $stage 'PackageInfo.cs'
    $metadata = @"
using System.Reflection;

[assembly: AssemblyTitle("$appTitle")]
[assembly: AssemblyProduct("$appTitle")]
[assembly: AssemblyDescription("$appDescription")]
[assembly: AssemblyVersion("$version.0")]
[assembly: AssemblyFileVersion("$version.$NativeRevision")]
[assembly: AssemblyInformationalVersion("$version-$infoSuffix.$NativeRevision")]

namespace ToWritingStudio
{
    internal static class PackageInfo
    {
        internal const string Fingerprint = "$fingerprint";
        internal const string Channel = "$channelId";
        internal const string AppName = "$appTitle";
        internal const string AppId = "$appId";
        internal const string DataFolder = "$dataFolder";
        internal const string ReleaseTag = "$releaseTag";
        internal const string ManifestName = "$manifestFileName";
        internal const string MirrorBase = "$mirrorBase";
        internal const string FilePrefix = "$filePrefix";
        internal const string WebPrefix = "$webPrefix";
        internal const string Version = "$version";
        internal const int NativeRevision = $NativeRevision;
        internal const int WebRevision = $WebRevision;
        internal const string AssetBase = "$assetBase";
    }
}
"@
    Set-Content -LiteralPath $packageInfo -Encoding utf8 -Value $metadata
    $manifestXml = [xml]([IO.File]::ReadAllText((Join-Path $sources 'app.manifest')))
    $manifestXml.assembly.assemblyIdentity.SetAttribute('version', "$version.0")
    $manifestXml.Save($manifest)

    Add-Type -AssemblyName System.Drawing
    $sizes = @(16, 32, 48, 64, 128, 256)
    $srcIconPath = Join-Path $repo 'logo\to-app-512.png'
    $srcImg = [System.Drawing.Image]::FromFile($srcIconPath)
    try {
        $images = foreach ($size in $sizes) {
            $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
            try {
                $g = [System.Drawing.Graphics]::FromImage($bmp)
                try {
                    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
                    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
                    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                    $g.Clear([System.Drawing.Color]::Transparent)
                    $g.DrawImage($srcImg, 0, 0, $size, $size)
                    if ($isDev) {
                        $badgeBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(245, 36, 41, 66))
                        $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(245, 245, 243, 250), [Math]::Max(1.0, $size / 32.0))
                        $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 248, 246, 255))
                        try {
                            if ($size -lt 32) {
                                $dot = [int][Math]::Round($size * 0.36)
                                $g.FillEllipse($badgeBrush, $size - $dot - 1, $size - $dot - 1, $dot, $dot)
                                $g.DrawEllipse($borderPen, $size - $dot - 1, $size - $dot - 1, $dot, $dot)
                            } else {
                                $bw = [int][Math]::Round($size * 0.62)
                                $bh = [int][Math]::Round($size * 0.30)
                                $bx = $size - $bw - [int][Math]::Max(1, [Math]::Round($size * 0.04))
                                $by = $size - $bh - [int][Math]::Max(1, [Math]::Round($size * 0.04))
                                $rad = [int][Math]::Max(4, [Math]::Round($bh * 0.45))
                                $path = New-Object System.Drawing.Drawing2D.GraphicsPath
                                try {
                                    $path.AddArc($bx, $by, $rad, $rad, 180, 90)
                                    $path.AddArc($bx + $bw - $rad, $by, $rad, $rad, 270, 90)
                                    $path.AddArc($bx + $bw - $rad, $by + $bh - $rad, $rad, $rad, 0, 90)
                                    $path.AddArc($bx, $by + $bh - $rad, $rad, $rad, 90, 90)
                                    $path.CloseFigure()
                                    $g.FillPath($badgeBrush, $path)
                                    $g.DrawPath($borderPen, $path)
                                } finally { $path.Dispose() }
                                $font = [System.Drawing.Font]::new('Segoe UI', [float]($bh * 0.56), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
                                $sf = [System.Drawing.StringFormat]::new()
                                try {
                                    $sf.Alignment = [System.Drawing.StringAlignment]::Center
                                    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
                                    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
                                    $rect = [System.Drawing.RectangleF]::new([float]$bx, [float]($by + ($bh * 0.04)), [float]$bw, [float]$bh)
                                    $g.DrawString('DEV', $font, $textBrush, $rect, $sf)
                                } finally {
                                    $sf.Dispose()
                                    $font.Dispose()
                                }
                            }
                        } finally {
                            $textBrush.Dispose()
                            $borderPen.Dispose()
                            $badgeBrush.Dispose()
                        }
                    }
                } finally { $g.Dispose() }
                $ms = New-Object System.IO.MemoryStream
                try {
                    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
                    ,($ms.ToArray())
                } finally { $ms.Dispose() }
            } finally { $bmp.Dispose() }
        }
    } finally { $srcImg.Dispose() }
    $writer = [IO.BinaryWriter]::new([IO.File]::Create($icon))
    try {
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]$images.Count)
        $offset = 6 + (16 * $images.Count)
        for ($i = 0; $i -lt $images.Count; $i++) {
            $dim = if ($sizes[$i] -ge 256) { [byte]0 } else { [byte]$sizes[$i] }
            $writer.Write($dim)
            $writer.Write($dim)
            $writer.Write([uint16]0)
            $writer.Write([uint16]1)
            $writer.Write([uint16]32)
            $writer.Write([uint32]$images[$i].Length)
            $writer.Write([uint32]$offset)
            $offset += $images[$i].Length
        }
        foreach ($image in $images) { $writer.Write([byte[]]$image) }
    } finally {
        $writer.Dispose()
    }

    $references = @('System.Windows.Forms.dll', 'System.Drawing.dll', 'System.IO.Compression.dll', 'System.IO.Compression.FileSystem.dll', 'System.Net.Http.dll', 'System.Web.Extensions.dll') |
        ForEach-Object { "/reference:$_" }
    $inputFiles = @(Get-ChildItem -LiteralPath $sources -Filter '*.cs' -File | Select-Object -ExpandProperty FullName)
    $arguments = @('/nologo', '/codepage:65001', '/target:winexe', '/platform:x64', '/optimize+',
        "/out:$candidate", "/win32manifest:$manifest", "/win32icon:$icon", "/resource:$archive,To.Payload",
        "/resource:$sources\account-bridge.js,To.AccountBridge", "/resource:$publicKey,To.UpdatePublicKey",
        "/reference:$core", "/reference:$winForms") + $references + $inputFiles + $packageInfo
    & $compiler @arguments
    if ($LASTEXITCODE -ne 0) { throw "Windows compilation failed ($LASTEXITCODE)" }
    Move-Item -LiteralPath $candidate -Destination $output -Force
    Get-Item -LiteralPath $output
    if ($InstallerCompiler) {
        $innoAppId = '{' + $appId
        & $InstallerCompiler '/Qp' "/DStudioAppId=$innoAppId" "/DStudioAppName=$appTitle" "/DStudioExeName=$exeFileName" "/DOutputBase=$appName-Setup" "/DAppVersion=$version" "/DAppBuild=$NativeRevision" "/DAppFile=$output" "/DAppIcon=$icon" (Join-Path $PSScriptRoot 'setup.iss')
        if ($LASTEXITCODE -ne 0) { throw "Windows installer compilation failed ($LASTEXITCODE)" }
        Get-Item -LiteralPath (Join-Path $build "$appName-Setup.exe")
    }
    Move-Item -LiteralPath $webArchive -Destination (Join-Path $build (Split-Path -Leaf $webArchive)) -Force
    [ordered]@{ channel = $channelId; version = $version; nativeRevision = $NativeRevision; webRevision = $WebRevision; assetBase = $assetBase } |
        ConvertTo-Json -Compress | Set-Content -LiteralPath (Join-Path $build $buildMetaName) -Encoding utf8
} finally {
    if (Test-Path -LiteralPath $stage) {
        $resolved = (Resolve-Path -LiteralPath $stage).ProviderPath
        if ((Split-Path $resolved) -eq $build -and $resolved -eq $stage) {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}
