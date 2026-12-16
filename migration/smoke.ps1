# Launch only the unpacked manager in fresh disposable directories.
$ErrorActionPreference = 'Stop'
$build = if ($env:JOZMOZ_BANDWIDTH_BUILD -eq 'network-fix') {'network-fix'} elseif ($env:JOZMOZ_BANDWIDTH_BUILD) {'bandwidth'} else {(Get-Content (Join-Path $PSScriptRoot '..\package.json') -Raw | ConvertFrom-Json).version}
$exe = (Resolve-Path (Join-Path $PSScriptRoot "..\dist\$build\win-unpacked\Private Browser Pro.exe")).Path
$base = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$name = 'jozmoz-smoke-' + [Guid]::NewGuid().ToString('N')
$dir = Join-Path $base $name
$previousPortable = $env:PORTABLE_EXECUTABLE_DIR
$previousRust = $env:JOZMOZ_RUST_STORAGE
$manager = $null
New-Item -ItemType Directory -Path $dir | Out-Null
try {
    $env:PORTABLE_EXECUTABLE_DIR = $dir
    $env:JOZMOZ_RUST_STORAGE = '1'
    $root = Join-Path $dir 'data'
    $cache = Join-Path $root 'profiles_storage\demo\Default\Cache'
    New-Item -ItemType Directory -Path $cache -Force | Out-Null
    [IO.File]::WriteAllText((Join-Path $root 'profiles.json'), '[{"name":"Fixture","id":"demo","saveData":true}]')
    [IO.File]::WriteAllText((Join-Path $cache 'sample'), 'temporary')
    $userData = Join-Path $dir 'electron'
    $manager = Start-Process -FilePath $exe -WindowStyle Hidden -ArgumentList ('--user-data-dir="' + $userData + '"') -PassThru
    $deadline = [DateTime]::UtcNow.AddSeconds(30)
    do {
        Start-Sleep -Milliseconds 500
        if ($manager.HasExited) { throw 'The manager exited before the worker appeared.' }
        $workers = @(Get-CimInstance Win32_Process -Filter "ParentProcessId=$($manager.Id) AND Name='jozmoz-worker.exe'")
    } until (($workers.Count -and $workers[0].ExecutablePath -and $workers[0].CommandLine) -or [DateTime]::UtcNow -ge $deadline)
    if ($workers.Count -ne 1) { throw 'Expected one storage worker.' }
    $worker = $workers[0]
    if ($worker.ExecutablePath -ne (Join-Path (Split-Path $exe) 'resources\jozmoz-worker.exe')) {throw "Unexpected binary $($worker.ExecutablePath) for $exe"}
    if (!$worker.CommandLine.Contains((Join-Path $root 'profiles_storage'))) {throw 'Wrong fixture root'}
    if (!(Test-Path -LiteralPath $userData)) { throw 'Missing isolated Electron data' }
    Write-Output 'Unpacked manager launched its packaged worker on the fixture root.'
    # CloseMainWindow can ignore a hidden window. Ask only the test manager's
    # Chromium window to close via the standard Windows WM_CLOSE message.
    if (!('JozmozSmokeWindow' -as [type])) {
        Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class JozmozSmokeWindow {
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    private static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string name, string title);
    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr handle, out uint process);
    [DllImport("user32.dll")]
    private static extern bool PostMessage(IntPtr handle, uint message, IntPtr w, IntPtr l);
    public static bool Close(uint process) {
        IntPtr handle = IntPtr.Zero;
        while ((handle=FindWindowEx(IntPtr.Zero,handle,"Chrome_WidgetWin_1",null))!=IntPtr.Zero) {
            uint owner;
            GetWindowThreadProcessId(handle,out owner);
            if (owner==process && PostMessage(handle,0x10,IntPtr.Zero,IntPtr.Zero)) return true;
        }
        return false;
    }
}
"@
    }
    if (![JozmozSmokeWindow]::Close($manager.Id) -or !$manager.WaitForExit(15000)) {throw 'Normal shutdown failed'}
    if ($manager.ExitCode -ne 0) {throw 'Nonzero exit code'}
    Start-Sleep -Milliseconds 600
    if (Get-Process -Id $worker.ProcessId -ErrorAction SilentlyContinue) {throw 'Worker survived shutdown'}
    Write-Output "Clean shutdown, manager exit code $($manager.ExitCode)."
} finally {
    $env:PORTABLE_EXECUTABLE_DIR = $previousPortable
    $env:JOZMOZ_RUST_STORAGE = $previousRust
    if ($manager -and !$manager.HasExited) {
        $manager.Kill()
        $manager.WaitForExit()
    }
    $actual = (Resolve-Path -LiteralPath $dir).Path
    if ((Split-Path $actual -Leaf) -eq $name -and (Split-Path $actual -Parent) -eq $base.TrimEnd('\') -and
        !((Get-Item -LiteralPath $actual).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        Remove-Item -LiteralPath $actual -Recurse -Force
    }
}
