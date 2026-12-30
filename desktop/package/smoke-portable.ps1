# Start the real portable launcher with disposable, self-contained Windows data.
# Never use an existing installation or any of the user's profile directories.
[CmdletBinding()]
param([string]$Package = (Join-Path $PSScriptRoot '..\..\dist\3.1.0\Private.Browser.Pro.3.1.0.portable.exe'))
$ErrorActionPreference = 'Stop'
$packageFile = (Resolve-Path -LiteralPath $Package).Path
$base = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\')
$name = 'jozmoz-session-' + [Guid]::NewGuid().ToString('N')
$root = Join-Path $base $name
$portable = Join-Path $root 'jozmoz fixture.exe'
$data = Join-Path $root 'data'
$profile = Join-Path $data 'profiles_storage\fixture'
$previous = @{}
$outer = $null
$manager = $null
$browser = $null
$managerWindow = $null
$http = $null
try {
    New-Item -ItemType Directory -Path $data | Out-Null
    Copy-Item -LiteralPath $packageFile -Destination $portable
    [IO.File]::WriteAllText((Join-Path $data 'profiles.json'), '[{"id":"fixture","name":"Portable fixture","saveData":true,"proxy":null,"startupUrls":[]}]')
    [IO.File]::WriteAllText((Join-Path $data 'preferences-310.json'), '{"auto":false}')
    foreach ($key in @('ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA','APPDATA','TEMP','TMP')) {
        $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
        [Environment]::SetEnvironmentVariable($key, $root, 'Process')
    }
    $outer = Start-Process -FilePath $portable -WorkingDirectory $root -WindowStyle Hidden -ArgumentList '--profile','fixture' -PassThru
    $deadline = [DateTime]::UtcNow.AddSeconds(100)
    while (!$manager -and [DateTime]::UtcNow -lt $deadline) {
        Start-Sleep -Milliseconds 400
        if ($outer.HasExited) { throw 'Portable exited without starting the Rust manager.' }
        $child = Get-CimInstance Win32_Process -Filter "ParentProcessId=$($outer.Id) AND Name='jozmoz.exe'" | Select-Object -First 1
        if ($child) { $manager=Get-Process -Id $child.ProcessId }
    }
    if (!$manager) { throw 'Portable startup timed out.' }
    $engine = Join-Path (Split-Path -Parent $manager.Path) 'chromium\chrome.exe'
    while (!$browser -or !$managerWindow) {
        Start-Sleep -Milliseconds 350
        if ($manager.HasExited -or [DateTime]::UtcNow -gt $deadline) { throw 'Timed out waiting for isolated Chrome processes.' }
        foreach ($proc in Get-CimInstance Win32_Process -Filter "ParentProcessId=$($manager.Id) AND Name='chrome.exe'") {
            if (!$proc.CommandLine -or !$proc.ExecutablePath) { continue }
            if ($proc.ExecutablePath -ne $engine) { throw 'Unexpected engine binary.' }
            if ($proc.CommandLine -match '--app=(http://127\.0\.0\.1:[0-9]+/[a-f0-9]{64}/)') {
                $url = $Matches[1]
                if (!$proc.CommandLine.Contains((Join-Path $data 'manager-'))) { throw 'Manager did not use an isolated temporary directory.' }
                $managerWindow=Get-Process -Id $proc.ProcessId
            } elseif ($proc.CommandLine.Contains($profile)) {
                if ($proc.CommandLine -notmatch '--proxy-server=http://127\.0\.0\.1:[0-9]+') { throw 'The profile is missing its local traffic relay.' }
                $browser=Get-Process -Id $proc.ProcessId
            }
        }
    }
    if (!(Test-Path -LiteralPath (Join-Path $profile 'Default\Preferences'))) { throw 'Missing portable profile preferences.' }
    Add-Type -AssemblyName System.Net.Http
    $handler = New-Object System.Net.Http.HttpClientHandler
    $handler.UseProxy=$false
    $handler.AllowAutoRedirect=$false
    $http = New-Object System.Net.Http.HttpClient($handler)
    $http.Timeout = [TimeSpan]::FromSeconds(12)
    try {
        $reply=$http.GetAsync($url).GetAwaiter().GetResult()
        $page=$reply.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    } catch { throw 'Portable UI request failed.' }
    if ([int]$reply.StatusCode -ne 200 -or $page -notmatch 'jozmoz') { throw 'The portable manager UI did not respond.' }
    Write-Output 'Portable manager, --profile, data root, bundled Chromium, loopback relay and UI verified.'
    while ($managerWindow.MainWindowHandle -eq 0 -and [DateTime]::UtcNow -lt $deadline) {
        Start-Sleep -Milliseconds 250
        $managerWindow.Refresh()
    }
    if (!$managerWindow.CloseMainWindow()) { throw 'Manager window did not accept close.' }
    if (!$outer.WaitForExit(30000)) { throw 'Portable clean shutdown timed out.' }
    if ($outer.ExitCode -ne 0 -or !$manager.HasExited -or !$browser.HasExited) { throw 'One or more launched processes failed to exit.' }
    if (!(Test-Path -LiteralPath (Join-Path $data 'profiles.json'))) { throw 'Missing persistent data after shutdown.' }
    Write-Output 'Portable exited cleanly with profile data intact.'
} finally {
    foreach ($key in $previous.Keys) { [Environment]::SetEnvironmentVariable($key,$previous[$key],'Process') }
    if ($http) { $http.Dispose() }
    # Failure handling may close only processes created by this disposable launcher.
    foreach ($child in @($managerWindow,$browser,$manager,$outer)) {
        if ($child -and !$child.HasExited) {
            if (!$child.CloseMainWindow() -or !$child.WaitForExit(3000)) {
                if (!$child.HasExited) { $child.Kill(); [void]$child.WaitForExit(3000) }
            }
        }
    }
    $item = Get-Item -LiteralPath $root
    if ($item.FullName -eq (Join-Path $base $name) -and $item.Parent.FullName -eq $base -and
        $item.Name -match '^jozmoz-session-[a-f0-9]{32}$' -and !($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        # Chromium cleanup can briefly hold chrome.dll past the parent returning.
        for ($attempt=1; $attempt -le 20; $attempt++) {
            if (!(Test-Path -LiteralPath $item.FullName)) { break }
            try {
                Remove-Item -LiteralPath $item.FullName -Recurse -Force -ErrorAction Stop
                break
            } catch {
                if ($attempt -eq 20) { throw }
                Start-Sleep -Seconds 1
            }
        }
    }
}
