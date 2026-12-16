[CmdletBinding()]
param(
    [switch]$InitializeKey,
    [switch]$WebOnly,
    [ValidateSet('stable', 'dev')][string]$Channel = 'stable',
    [string]$PreviousManifest,
    [string]$KeyPath = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'To Writing Studio Release\windows-update-key.dpapi')
)

$ErrorActionPreference = 'Stop'
$isDev = $Channel -eq 'dev'
$channelId = if ($isDev) { 'windows-x64-dev' } else { 'windows-x64' }
$filePrefix = if ($isDev) { 'To-Writing-Studio-Dev-Beta-V' } else { 'To-Writing-Studio-Beta-V' }
$webPrefix = if ($isDev) { 'windows-dev-web-r' } else { 'windows-web-r' }
$buildMetaName = if ($isDev) { 'windows-dev-update-build.json' } else { 'windows-update-build.json' }
$manifestName = if ($isDev) { 'windows-dev-update.json' } else { 'windows-update.json' }
try { Add-Type -AssemblyName System.Security.Cryptography.ProtectedData } catch { Add-Type -AssemblyName System.Security }
$encoding = [Text.UTF8Encoding]::new($false)
$protection = [Security.Cryptography.DataProtectionScope]::CurrentUser
$publicPath = Join-Path $PSScriptRoot 'update-public-key.xml'
if ($PSVersionTable.PSVersion.Major -ge 7) {
    $rsa = [Security.Cryptography.RSA]::Create(3072)
} else {
    $csp = New-Object System.Security.Cryptography.CspParameters(24)
    $rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider(3072, $csp)
    $rsa.PersistKeyInCsp = $false
}
$privateBytes = $null

try {
    if ($InitializeKey) {
        if ((Test-Path -LiteralPath $KeyPath) -or (Test-Path -LiteralPath $publicPath)) {
            throw 'An update key already exists. Preserve that key so existing Windows clients keep receiving updates.'
        }
        $parent = Split-Path -Parent $KeyPath
        New-Item -ItemType Directory -Path $parent -Force | Out-Null
        $privateBytes = $encoding.GetBytes($rsa.ToXmlString($true))
        [IO.File]::WriteAllBytes($KeyPath, [Security.Cryptography.ProtectedData]::Protect($privateBytes, $null, $protection))
        [IO.File]::WriteAllText($publicPath, $rsa.ToXmlString($false), $encoding)
        Write-Output 'Windows update signing key created in the current Windows user profile.'
        return
    }

    $privateBytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($KeyPath), $null, $protection)
    $rsa.FromXmlString($encoding.GetString($privateBytes))
    if ($rsa.ToXmlString($false) -ne [IO.File]::ReadAllText($publicPath).Trim()) {
        throw 'The signing key does not match the public key embedded in Windows builds.'
    }

    $build = Join-Path $PSScriptRoot 'build'
    $info = Get-Content -Raw -LiteralPath (Join-Path $build $buildMetaName) | ConvertFrom-Json
    if ($info.channel -and $info.channel -ne $channelId) {
        throw "Build metadata channel '$($info.channel)' does not match requested channel '$channelId'."
    }
    if ($info.version -notmatch '^\d+\.\d+\.\d+$' -or $info.nativeRevision -lt 1 -or $info.webRevision -lt 1 -or $info.assetBase -notmatch '^[a-f0-9]{64}$') {
        throw 'Invalid Windows build metadata.'
    }

    function Get-UpdateAsset([string]$Name, [string]$PublishedName = $Name) {
        $file = Get-Item -LiteralPath (Join-Path $build $Name)
        [ordered]@{
            name = $PublishedName
            length = $file.Length
            sha256 = (Get-FileHash -LiteralPath $file.FullName).Hash.ToLowerInvariant()
        }
    }

    $base = $filePrefix + $info.version + '-Windows-x64'
    $published = $base + '-r' + $info.nativeRevision
    $previous = $null
    if ($PreviousManifest) {
        $old = Get-Content -Raw -LiteralPath $PreviousManifest | ConvertFrom-Json
        $oldPayload = [Convert]::FromBase64String($old.payload)
        $oldSignature = [Convert]::FromBase64String($old.signature)
        if (!$rsa.VerifyData($oldPayload, $oldSignature, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)) {
            throw 'The previous Windows update manifest is not signed by this key.'
        }
        $previous = $encoding.GetString($oldPayload) | ConvertFrom-Json
        if ($previous.channel -ne $channelId -or $previous.schema -ne 1 -or $info.webRevision -le $previous.webRevision) {
            throw 'Increase the Windows web revision before publishing another update.'
        }
    }
    if ($WebOnly) {
        if (!$previous -or $previous.nativeRevision -ne $info.nativeRevision -or $previous.version -ne $info.version -or $previous.assetBase -ne $info.assetBase) {
            throw 'A web-only update must match the published Windows native revision, version and bundled assets.'
        }
        $installer = $previous.installer
        $portable = $previous.portable
    } else {
        if ($previous -and $info.nativeRevision -le $previous.nativeRevision) {
            throw 'Increase the Windows native revision before publishing a new installer.'
        }
        $expectedFileVersion = $info.version + '.' + $info.nativeRevision
        foreach ($name in @("$base-Setup.exe", "$base.exe")) {
            $file = Get-Item -LiteralPath (Join-Path $build $name)
            if ($file.VersionInfo.FileVersion.Trim() -ne $expectedFileVersion) { throw "Unexpected version in $name. Rebuild the Windows installers." }
        }
        $installer = Get-UpdateAsset "$base-Setup.exe" "$published-Setup.exe"
        $portable = Get-UpdateAsset "$base.exe" "$published.exe"
    }
    $descriptor = [ordered]@{
        schema = 1
        channel = $channelId
        version = $info.version
        nativeRevision = $info.nativeRevision
        webRevision = $info.webRevision
        assetBase = $info.assetBase
        web = Get-UpdateAsset ($webPrefix + $info.webRevision + '.zip')
        installer = $installer
        portable = $portable
    }
    $payload = $encoding.GetBytes(($descriptor | ConvertTo-Json -Depth 4 -Compress))
    $signature = $rsa.SignData($payload, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $envelope = [ordered]@{ payload = [Convert]::ToBase64String($payload); signature = [Convert]::ToBase64String($signature) }
    $manifest = Join-Path $build $manifestName
    [IO.File]::WriteAllText($manifest, ($envelope | ConvertTo-Json -Compress), $encoding)
    Get-Item -LiteralPath $manifest
} finally {
    if ($privateBytes) { [Array]::Clear($privateBytes, 0, $privateBytes.Length) }
    $rsa.Dispose()
}
