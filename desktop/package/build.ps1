# Build from the Rust executable and the exact audited browser distribution.
# No files from desktop profiles, previous installs or Electron are included.
[CmdletBinding()]
param(
    [string]$MakeNsis = $env:MAKENSIS_EXE
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$version = '3.1.0'
$chromium = '159.0.8154.112'
$folder = "ungoogled-chromium_$chromium-1.1_windows_x64"
$archive = Join-Path $repo "target\$folder.zip"
$digest = '0605aabc71e05a580023bc660d07ba2bbc704c2605f641d955e35d01d27d311f'
$app = Join-Path $repo 'target\ship\jozmoz.exe'
$icon = Join-Path $repo 'jozmoz.ico'
$engine = Join-Path $repo 'target\engine'
$dist = Join-Path $repo "dist\$version"
$remove = Join-Path $repo 'target\remove-engine.nsh'

if (!$MakeNsis) {
    $MakeNsis = (Get-Command makensis.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
}
if (!$MakeNsis) {
    $MakeNsis = (Get-ChildItem "$env:LOCALAPPDATA\electron-builder\Cache" -Recurse -File -Filter makensis.exe |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.DirectoryName 'Include\MUI2.nsh') } |
        Select-Object -First 1).FullName
}
if (!$MakeNsis) { throw 'Install NSIS 3 or specify -MakeNsis with its absolute path.' }
if (!(Test-Path -LiteralPath $app -PathType Leaf)) { throw 'Run desktop/package/compile.ps1 first.' }
if (!(Test-Path -LiteralPath $archive)) {
    $url = "https://github.com/ungoogled-software/ungoogled-chromium-windows/releases/download/$chromium-1.1/$folder.zip"
    curl.exe --disable --proto '=https' --proto-redir '=https' -fLsS --retry 2 -o $archive $url
    if ($LASTEXITCODE) { throw 'Engine download failed.' }
}
if ((Get-FileHash -LiteralPath $archive).Hash -ne $digest) { throw 'Incorrect engine archive SHA-256.' }
$notices = Join-Path $repo 'migration\engine-notices'
if (!(Test-Path -LiteralPath $engine)) {
    New-Item -ItemType Directory -Path $engine | Out-Null
    tar.exe -xf $archive --strip-components 1 -C $engine
    if ($LASTEXITCODE) { throw 'Engine extraction failed.' }
    [IO.File]::WriteAllText((Join-Path $engine 'version.txt'), $chromium)
    Get-ChildItem $notices -Filter 'LICENSE.*.txt' -File | Copy-Item -Destination $engine
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$expected = @{}
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try {
    foreach ($entry in $zip.Entries) {
        if (!$entry.Name) { continue }
        if (!$entry.FullName.StartsWith("$folder/")) { throw 'Unexpected ZIP path.' }
        $rel = $entry.FullName.Substring($folder.Length + 1).Replace('/', '\')
        $stream = $entry.Open()
        try { $expected[$rel] = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
        finally { $stream.Dispose() }
    }
} finally { $zip.Dispose() }
foreach ($project in 'chromium', 'ungoogled-chromium', 'ungoogled-chromium-windows') {
    $file = "LICENSE.$project.txt"
    $expected[$file] = (Get-FileHash -LiteralPath (Join-Path $notices $file)).Hash
}
$stamp = Join-Path $engine 'version.txt'
if ([IO.File]::ReadAllText($stamp).Trim() -ne $chromium) { throw 'Engine version mismatch.' }
$expected['version.txt'] = (Get-FileHash -LiteralPath $stamp).Hash
if ((Get-Item -LiteralPath $engine).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Redirected engine folder.' }
$dirs = @()
$files = @()
foreach ($entry in Get-ChildItem -LiteralPath $engine -Recurse -Force) {
    if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Redirected file in engine.' }
    $rel = $entry.FullName.Substring($engine.Length + 1)
    if ($rel -notmatch '^[a-zA-Z0-9. _\\-]+$') { throw 'Unexpected path in engine.' }
    if ($entry.PSIsContainer) { $dirs += $rel; continue }
    if ($expected[$rel] -ne (Get-FileHash -LiteralPath $entry.FullName).Hash) { throw "Unexpected file or checksum: $rel" }
    $files += $rel
}
if ($files.Count -ne $expected.Count) { throw 'Engine is incomplete.' }
$commands = foreach ($file in $files) { 'Delete "$INSTDIR\chromium\' + $file + '"' }
$commands += foreach ($dir in $dirs | Sort-Object -Descending) { 'RMDir "$INSTDIR\chromium\' + $dir + '"' }
$commands += 'RMDir "$INSTDIR\chromium"'
$commands | Set-Content -LiteralPath $remove -Encoding Ascii

New-Item -ItemType Directory -Path $dist -Force | Out-Null
$common = @('/V2', "/DVERSION=$version", "/DAPP=$app", "/DICON=$icon", "/DENGINE=$engine", "/DREMOVE_ENGINE=$remove")
$script = Join-Path $PSScriptRoot 'windows.nsi'
foreach ($format in 'Setup', 'Portable') {
    $flags = $common
    $output = Join-Path $dist "Private.Browser.Pro.Setup.$version.exe"
    if ($format -eq 'Portable') {
        $flags += '/DPORTABLE'
        $output = Join-Path $dist "Private.Browser.Pro.$version.portable.exe"
    }
    & $MakeNsis @flags "/DOUTPUT=$output" $script
    if ($LASTEXITCODE) { throw "NSIS build failed for $format." }
    & (Join-Path $PSScriptRoot 'verify.ps1') -Package $output -Application $app -Icon $icon -Engine $engine
    Get-FileHash -LiteralPath $output
}
