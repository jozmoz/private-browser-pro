# Validate /SOLID zlib NSIS payloads without installing, extracting to disk,
# opening profile data or running any code from the resulting binaries.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Package,
    [Parameter(Mandatory=$true)][string]$Application,
    [Parameter(Mandatory=$true)][string]$Icon,
    [Parameter(Mandatory=$true)][string]$Engine
)
$ErrorActionPreference = 'Stop'
$files = @(Get-Item -LiteralPath $Application,$Icon)
$files += @(Get-ChildItem -LiteralPath $Engine -File -Recurse -Force)
$remaining = @{}
foreach ($file in $files) {
    # NSIS may deduplicate identical files (including zero-length files).
    $digest = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
    $remaining[$digest] = $file.Name
}
$count = $remaining.Count
$source = [IO.File]::OpenRead((Resolve-Path -LiteralPath $Package).Path)
$inflate = $null
$sha = [Security.Cryptography.SHA256]::Create()
try {
    $block = New-Object byte[] (512*1024)
    $head = $source.Read($block,0,$block.Length)
    $magic = [Text.Encoding]::ASCII.GetString($block,0,$head).IndexOf('NullsoftInst',[StringComparison]::Ordinal)
    if ($magic -lt 8 -or ($magic+20) -gt $head -or [BitConverter]::ToUInt32($block,$magic-4) -ne 3735928559) {
        throw 'Missing NSIS solid payload header.'
    }
    $first = [BitConverter]::ToUInt32($block,$magic+12)
    $source.Position = $magic+20
    $inflate = [IO.Compression.DeflateStream]::new($source,[IO.Compression.CompressionMode]::Decompress)
    $index = 0
    $total = 0L
    while ($true) {
        $prefix = 0
        while ($prefix -lt 4) {
            $read = $inflate.Read($block,$prefix,4-$prefix)
            if (!$read) { break }
            $prefix += $read
        }
        if (!$prefix) { break }
        if ($prefix -ne 4) { throw 'Truncated NSIS member size.' }
        $length = [BitConverter]::ToUInt32($block,0)
        $total += [long]$length
        if (($index -eq 0 -and $length -ne $first) -or $index -gt 8192 -or $total -gt 2GB) {
            throw 'Unexpected NSIS stream size or compression.'
        }
        $sha.Initialize()
        while ($length -gt 0) {
            $read = $inflate.Read($block,0,[Math]::Min([int]$length,$block.Length))
            if (!$read) { throw 'Truncated NSIS file data.' }
            [void]$sha.TransformBlock($block,0,$read,$block,0)
            $length -= $read
        }
        [void]$sha.TransformFinalBlock($block,0,0)
        if ($index -gt 0) { $remaining.Remove([BitConverter]::ToString($sha.Hash).Replace('-','')) }
        $index++
    }
    if ($remaining.Count) { throw "Missing or modified NSIS resources: $($remaining.Values -join ', ')" }
    Write-Output "Verified $($files.Count) staged files ($count distinct SHA-256 digests) inside $(Split-Path -Leaf $Package)."
} finally {
    $sha.Dispose()
    if ($inflate) { $inflate.Dispose() }
    $source.Dispose()
}
