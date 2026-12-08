[CmdletBinding()]
param([switch]$WebOnly)

$ErrorActionPreference = 'Stop'
$repo = 'TheshyOcean/to-writing-studio'
$tag = 'windows-latest'
$build = Join-Path $PSScriptRoot 'build'
$stage = (New-Item -ItemType Directory -Path (Join-Path $build ('publish-' + [guid]::NewGuid().ToString('N')))).FullName
$manifestName = 'windows-update.json'

function Get-Release {
    $response = & gh release view $tag -R $repo --json url,isDraft,assets
    if ($LASTEXITCODE -ne 0) { throw 'Could not read the Windows release.' }
    $response | ConvertFrom-Json
}

try {
    $release = Get-Release
    if ($release.isDraft) { throw 'The Windows update channel must already be public.' }
    $signing = @{ WebOnly = $WebOnly }
    if ($release.assets | Where-Object name -eq $manifestName) {
        & gh release download $tag -R $repo --pattern $manifestName --dir $stage
        if ($LASTEXITCODE -ne 0) { throw 'Could not verify the previously published Windows manifest.' }
        $signing.PreviousManifest = Join-Path $stage $manifestName
    }

    $manifest = & (Join-Path $PSScriptRoot 'sign-update.ps1') @signing
    $envelope = Get-Content -Raw -LiteralPath $manifest.FullName | ConvertFrom-Json
    $update = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($envelope.payload)) | ConvertFrom-Json
    $base = 'To-Writing-Studio-Beta-V' + $update.version + '-Windows-x64'
    $verifiedFiles = @($update.web, $update.installer, $update.portable)
    foreach ($asset in $verifiedFiles) {
        $remote = $release.assets | Where-Object name -eq $asset.name
        $digest = 'sha256:' + $asset.sha256
        if ($remote) {
            if ($remote.digest -ne $digest -or $remote.state -ne 'uploaded') { throw "The published asset $($asset.name) has different bytes." }
            continue
        }
        if ($asset.name -eq $update.web.name) { $localName = $asset.name }
        elseif ($WebOnly) { throw "The previous native package $($asset.name) is missing." }
        elseif ($asset.name -eq $update.installer.name) { $localName = "$base-Setup.exe" }
        else { $localName = "$base.exe" }

        $local = Join-Path $build $localName
        $destination = Join-Path $stage $asset.name
        Copy-Item -LiteralPath $local -Destination $destination
        if ((Get-FileHash -LiteralPath $destination).Hash -ne $asset.sha256) { throw "Local asset $($asset.name) changed before upload." }
        & gh release upload $tag $destination -R $repo
        if ($LASTEXITCODE -ne 0) { throw "Failed to upload $($asset.name)." }
    }

    $release = Get-Release
    foreach ($asset in $verifiedFiles) {
        $remote = $release.assets | Where-Object name -eq $asset.name
        if (!$remote -or $remote.state -ne 'uploaded' -or $remote.digest -ne ('sha256:' + $asset.sha256)) {
            throw "GitHub did not verify the uploaded asset $($asset.name)."
        }
    }

    & gh release upload $tag $manifest.FullName -R $repo --clobber
    if ($LASTEXITCODE -ne 0) { throw 'Failed to publish the signed Windows manifest.' }
    $release = Get-Release
    $remoteManifest = $release.assets | Where-Object name -eq $manifestName
    if ($remoteManifest.digest -ne ('sha256:' + (Get-FileHash -LiteralPath $manifest.FullName).Hash.ToLowerInvariant())) {
        throw 'GitHub did not verify the published Windows manifest.'
    }
    $release.url
} finally {
    $verifiedStage = (Resolve-Path -LiteralPath $stage).ProviderPath
    if ($verifiedStage -eq $stage -and (Split-Path -Parent $verifiedStage) -eq $build) {
        Remove-Item -LiteralPath $verifiedStage -Recurse -Force
    }
}
