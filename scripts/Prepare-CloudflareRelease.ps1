# Local release preparation only; never deploys or modifies remote data.
[CmdletBinding()]
param([switch]$Rehearsal)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $root
function GitText([string[]]$Arguments) {
    $result = & git @Arguments
    if ($LASTEXITCODE -ne 0) { throw 'Git check failed.' }
    return ($result -join "`n").Trim()
}
function RunChecked([string]$Executable, [string[]]$Arguments) {
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Release check failed: $Executable" }
}
$gitRoot = (Resolve-Path (GitText @('rev-parse','--show-toplevel'))).Path
if ($gitRoot -ne $root -or (Split-Path $root -Leaf) -ne 'Procrastination-Fix' -or (Split-Path (Split-Path $root -Parent) -Leaf) -ne 'Tawelba-Projects') { throw 'Use canonical development checkout.' }
$origin = GitText @('remote','get-url','origin')
if ($origin -notin @('https://github.com/Tawelba/procrastination-fix.git','git@github.com:Tawelba/procrastination-fix.git')) { throw 'Unexpected origin; verify configured remote.' }
$head = GitText @('rev-parse','HEAD')
$dirty = [bool](GitText @('status','--porcelain'))
if (!$Rehearsal) {
    if ($dirty -or (GitText @('branch','--show-current')) -ne 'main' -or (GitText @('rev-parse','origin/main')) -ne $head) { throw 'Candidate requires clean main matching origin/main. Use -Rehearsal for local review only.' }
}
if (!(Test-Path -LiteralPath 'node_modules/wrangler/bin/wrangler.js' -PathType Leaf)) { throw 'Install locked dependencies with npm ci before release preparation.' }
$stage = Join-Path (Split-Path $root -Parent) ('Release-Staging\Procrastination-Fix\' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Path $stage | Out-Null
RunChecked 'npm' @('run','verify')
RunChecked 'node' @('node_modules/wrangler/bin/wrangler.js','deploy','--config','wrangler.jsonc','--dry-run','--outdir',(Join-Path $stage 'bundle'))
if ((GitText @('rev-parse','HEAD')) -ne $head) { throw 'HEAD changed during preparation.' }
if (!$Rehearsal -and (GitText @('status','--porcelain'))) { throw 'Worktree changed during preparation.' }
$files = @(Get-ChildItem -LiteralPath (Join-Path $stage 'bundle') -Recurse -File | Sort-Object FullName | ForEach-Object {
    [ordered]@{ path = [IO.Path]::GetRelativePath($stage,$_.FullName); bytes = $_.Length; sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant() }
})
if ($files.Count -eq 0) { throw 'No dry-run bundle generated.' }
$assetRoot = (Resolve-Path -LiteralPath (Join-Path $root 'dist')).Path
$assets = @(Get-ChildItem -LiteralPath $assetRoot -Recurse -File | Sort-Object FullName | ForEach-Object {
    [ordered]@{ path = [IO.Path]::GetRelativePath($assetRoot,$_.FullName); bytes = $_.Length; sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant() }
})
if ($assets.Count -eq 0) { throw 'No public assets generated.' }
[ordered]@{ project='Procrastination-Fix'; assets=$assets; sourceCommit=$head; rehearsal=[bool]$Rehearsal; dirtyAtStart=$dirty; checksPassed=$true; deploymentPerformed=$false; deployable=$false; config='wrangler.jsonc'; preparedAtUtc=[DateTime]::UtcNow.ToString('o'); files=$files } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $stage 'receipt.json') -Encoding utf8
Write-Output "Release preparation passed (no deployment). Receipt: $stage\receipt.json"
