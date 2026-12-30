# Compile the Rust desktop application with machine-independent diagnostics.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Push-Location -LiteralPath $repo
try {
    $env:RUSTUP_TOOLCHAIN = 'stable-x86_64-pc-windows-gnu'
    if (Test-Path 'target\ucrt64\bin\as.exe') {
        $env:Path = "$repo\target\ucrt64\bin;$env:Path"
        $env:LIBRARY_PATH = "$repo\target\ucrt64\lib"
    }
    $flags = @("--remap-path-prefix=$env:USERPROFILE=/build", "--remap-path-prefix=$($env:USERPROFILE.Replace('\','/'))=/build")
    $env:CARGO_ENCODED_RUSTFLAGS = $flags -join [char]31
    cargo build --release --locked -p jozmoz-desktop
    if ($LASTEXITCODE) { throw 'Rust compilation failed' }
    New-Item -ItemType Directory -Path target\ship -Force | Out-Null
    # GNU import libraries can encode local filenames in their symbol names.
    strip.exe -s -o target\ship\jozmoz.exe target\release\jozmoz.exe
    if ($LASTEXITCODE) { throw 'Failed to strip the PE symbol table' }
    $binary = [IO.File]::ReadAllBytes((Resolve-Path 'target\ship\jozmoz.exe'))
    foreach ($encoding in @([Text.Encoding]::ASCII,[Text.Encoding]::Unicode)) {
        $text = $encoding.GetString($binary)
        if ($text -match '(?i)([A-Z]:[/\\]Users[/\\]|[A-Z]__Users_|github_pat_|ghp_[A-Za-z0-9]{28})') { throw 'Private build path or token detected' }
    }
    if ((Get-Item 'target\ship\jozmoz.exe').VersionInfo.ProductVersion -ne '3.1.0') { throw 'Unexpected release version' }
} finally {
    Pop-Location
}
