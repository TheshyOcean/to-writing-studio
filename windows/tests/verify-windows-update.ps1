[CmdletBinding()]
param(
    [string]$Artifacts,
    [ValidateSet('stable', 'dev')][string]$Channel = 'stable',
    [switch]$Live
)

$ErrorActionPreference = 'Stop'
if (!$Artifacts) { $Artifacts = Join-Path (Split-Path -Parent $PSScriptRoot) 'build' }
$isDev = $Channel -eq 'dev'
$channelId = if ($isDev) { 'windows-x64-dev' } else { 'windows-x64' }
$releaseTag = if ($isDev) { 'windows-dev' } else { 'windows-latest' }
$manifestName = if ($isDev) { 'windows-dev-update.json' } else { 'windows-update.json' }
$mirrorBase = if ($isDev) { '' } else { 'https://to-update-mirror-production.up.railway.app/windows/' }
$filePrefix = if ($isDev) { 'To-Writing-Studio-Dev-Beta-V' } else { 'To-Writing-Studio-Beta-V' }
$webPrefix = if ($isDev) { 'windows-dev-web-r' } else { 'windows-web-r' }
$buildMetaName = if ($isDev) { 'windows-dev-update-build.json' } else { 'windows-update-build.json' }

$info = Get-Content -Raw -LiteralPath (Join-Path $Artifacts $buildMetaName) | ConvertFrom-Json
$tempRoot = (Get-Item -LiteralPath $env:TEMP).FullName
$workspace = (New-Item -ItemType Directory -Path (Join-Path $tempRoot ('tws-hot-update-test-' + [guid]::NewGuid().ToString('N')))).FullName
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$metadata = Join-Path $workspace 'TestPackageInfo.cs'
$fixture = Join-Path $workspace 'fixture'
$runner = Join-Path $workspace 'verify.exe'
$platform = Split-Path -Parent $PSScriptRoot
$rsaKey = Join-Path $platform 'update-public-key.xml'
$webBundle = Join-Path $Artifacts ($webPrefix + $info.webRevision + '.zip')
$manifest = Join-Path $Artifacts $manifestName
try {
    @"
namespace ToWritingStudio
{
    internal static class PackageInfo
    {
        internal const string Channel = "$channelId";
        internal const string ReleaseTag = "$releaseTag";
        internal const string ManifestName = "$manifestName";
        internal const string MirrorBase = "$mirrorBase";
        internal const string FilePrefix = "$filePrefix";
        internal const string WebPrefix = "$webPrefix";
        internal const string Version = "$($info.version)";
        internal const string AssetBase = "$($info.assetBase)";
        internal const int NativeRevision = $($info.nativeRevision);
        internal const int WebRevision = 0;
    }
}
"@ | Set-Content -LiteralPath $metadata -Encoding ascii
    $refs = @('System.IO.Compression.dll', 'System.IO.Compression.FileSystem.dll', 'System.Net.Http.dll', 'System.Web.Extensions.dll') |
        ForEach-Object { "/reference:$_" }
    & $compiler /nologo /platform:x64 /codepage:65001 @refs "/out:$runner" "/resource:$rsaKey,To.UpdatePublicKey" $metadata `
        (Join-Path $platform 'src\WindowsUpdates.cs') (Join-Path $PSScriptRoot 'VerifyWindowsUpdate.cs')
    if ($LASTEXITCODE -ne 0) { throw 'Windows update fixture failed to compile.' }
    if ($Live) { & $runner $fixture $manifest $webBundle live }
    else { & $runner $fixture $manifest $webBundle }
    if ($LASTEXITCODE -ne 0) { throw 'Windows update verification failed.' }
} finally {
    $resolved = (Resolve-Path -LiteralPath $workspace).ProviderPath
    if ($resolved -eq $workspace -and (Split-Path -Parent $resolved) -eq $tempRoot) {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
