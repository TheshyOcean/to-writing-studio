[CmdletBinding()]
param([string]$Artifacts = (Join-Path (Split-Path -Parent $PSScriptRoot) 'build'), [switch]$Live)

$ErrorActionPreference = 'Stop'
$info = Get-Content -Raw -LiteralPath (Join-Path $Artifacts 'windows-update-build.json') | ConvertFrom-Json
$tempRoot = (Get-Item -LiteralPath $env:TEMP).FullName
$workspace = (New-Item -ItemType Directory -Path (Join-Path $tempRoot ('tws-hot-update-test-' + [guid]::NewGuid().ToString('N')))).FullName
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$metadata = Join-Path $workspace 'TestPackageInfo.cs'
$fixture = Join-Path $workspace 'fixture'
$runner = Join-Path $workspace 'verify.exe'
$platform = Split-Path -Parent $PSScriptRoot
$rsaKey = Join-Path $platform 'update-public-key.xml'
$webBundle = Join-Path $Artifacts ('windows-web-r' + $info.webRevision + '.zip')
$manifest = Join-Path $Artifacts 'windows-update.json'
try {
    @"
namespace ToWritingStudio
{
    internal static class PackageInfo
    {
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
