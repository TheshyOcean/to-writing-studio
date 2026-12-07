[CmdletBinding()]
param(
    [string]$SdkPath = (Join-Path ([Environment]::GetFolderPath('UserProfile')) '.tws-windows-toolchain\webview2-1.0.3800.47'),
    [string]$InstallerCompiler
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$repo = Split-Path $PSScriptRoot
$studio = [IO.File]::ReadAllText((Join-Path $repo 'studio.js'))
$versionMatch = [regex]::Match($studio, "(?m)^var VERSION='Beta V(?<version>\d+\.\d+\.\d+)';")
if (!$versionMatch.Success) { throw 'Cannot determine the shared desktop version from studio.js' }
$version = $versionMatch.Groups['version'].Value

$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$sources = Join-Path $PSScriptRoot 'src'
$sdkLibraries = Join-Path $SdkPath 'lib\net462'
$core = Join-Path $sdkLibraries 'Microsoft.Web.WebView2.Core.dll'
$winForms = Join-Path $sdkLibraries 'Microsoft.Web.WebView2.WinForms.dll'
$loader = Join-Path $SdkPath 'runtimes\win-x64\native\WebView2Loader.dll'
foreach ($path in @($compiler, $core, $winForms, $loader)) {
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
$icon = Join-Path $stage 'To.ico'
$manifest = Join-Path $stage 'app.manifest'
$candidate = Join-Path $stage 'To-Writing-Studio.exe'
$appName = "To-Writing-Studio-Beta-V$version-Windows-x64"
$output = Join-Path $build "$appName.exe"

try {
    New-Item -ItemType Directory -Path $www, $runtime -Force | Out-Null
    foreach ($directory in @('bg', 'fonts', 'js', 'logo', 'vendor')) {
        Copy-Item -LiteralPath (Join-Path $repo $directory) -Destination $www -Recurse
    }
    Get-ChildItem -LiteralPath $repo -File | Where-Object {
        $_.Extension -in '.html', '.css', '.js', '.png', '.svg', '.webmanifest' -or $_.Name -in 'ARPHICPL-strokes.txt', 'LICENSE'
    } | Copy-Item -Destination $www
    # The Mac shell also serves a no-op worker. A bundled copy must load from the app package on every launch.
    $worker = "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',()=>self.clients.claim());`n"
    [IO.File]::WriteAllText((Join-Path $www 'sw.js'), $worker)
    Copy-Item -LiteralPath $core, $winForms, $loader, (Join-Path $SdkPath 'LICENSE.txt'), (Join-Path $SdkPath 'NOTICE.txt') -Destination $runtime
    [IO.Compression.ZipFile]::CreateFromDirectory($payload, $archive, [IO.Compression.CompressionLevel]::Optimal, $false)
    $fingerprint = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant().Substring(0, 24)
    $packageInfo = Join-Path $stage 'PackageInfo.cs'
    $metadata = @"
using System.Reflection;

[assembly: AssemblyVersion("$version.0")]
[assembly: AssemblyFileVersion("$version.0")]
[assembly: AssemblyInformationalVersion("$version-beta-windows")]

namespace ToWritingStudio
{
    internal static class PackageInfo
    {
        internal const string Fingerprint = "$fingerprint";
    }
}
"@
    Set-Content -LiteralPath $packageInfo -Encoding ascii -Value $metadata
    $manifestXml = [xml]([IO.File]::ReadAllText((Join-Path $sources 'app.manifest')))
    $manifestXml.assembly.assemblyIdentity.SetAttribute('version', "$version.0")
    $manifestXml.Save($manifest)

    $sizes = @(32, 192)
    $images = foreach ($size in $sizes) {
        ,([IO.File]::ReadAllBytes((Join-Path $repo "logo\to-app-$size.png")))
    }
    $writer = [IO.BinaryWriter]::new([IO.File]::Create($icon))
    try {
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]$images.Count)
        $offset = 6 + (16 * $images.Count)
        for ($i = 0; $i -lt $images.Count; $i++) {
            $writer.Write([byte]$sizes[$i])
            $writer.Write([byte]$sizes[$i])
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
        "/resource:$sources\account-bridge.js,To.AccountBridge", "/reference:$core", "/reference:$winForms") + $references + $inputFiles + $packageInfo
    & $compiler @arguments
    if ($LASTEXITCODE -ne 0) { throw "Windows compilation failed ($LASTEXITCODE)" }
    Move-Item -LiteralPath $candidate -Destination $output -Force
    Get-Item -LiteralPath $output
    if ($InstallerCompiler) {
        & $InstallerCompiler '/Qp' "/DAppVersion=$version" "/DAppFile=$output" "/DAppIcon=$icon" (Join-Path $PSScriptRoot 'setup.iss')
        if ($LASTEXITCODE -ne 0) { throw "Windows installer compilation failed ($LASTEXITCODE)" }
        Get-Item -LiteralPath (Join-Path $build "$appName-Setup.exe")
    }
} finally {
    if (Test-Path -LiteralPath $stage) {
        $resolved = (Resolve-Path -LiteralPath $stage).ProviderPath
        if ((Split-Path $resolved) -eq $build -and $resolved -eq $stage) {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}
