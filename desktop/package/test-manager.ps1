param([switch]$SleepCheck,[switch]$InstalledLayout)
$ErrorActionPreference='Stop'
$fixture=Join-Path $PWD 'target\ui-test'
$run=Join-Path $fixture ([guid]::NewGuid().ToString("N"))
$bin=Join-Path $fixture 'jozmoz.exe'
$data=if ($InstalledLayout){ Join-Path $run 'Private Browser Pro' }else{Join-Path $run 'data'}
New-Item -ItemType Directory -Path $data -Force|Out-Null
if(!(Test-Path "$fixture\chromium")){Copy-Item -LiteralPath 'target\engine' -Destination "$fixture\chromium" -Recurse}
Copy-Item -LiteralPath 'target\ship\jozmoz.exe' -Destination $bin -Force
if($InstalledLayout){$env:PORTABLE_EXECUTABLE_DIR=$null}else{$env:PORTABLE_EXECUTABLE_DIR=$run}
foreach($k in 'LOCALAPPDATA','APPDATA','ProgramFiles','ProgramFiles(x86)'){[Environment]::SetEnvironmentVariable($k,$run,'Process')}
$rows=@()
foreach($line in @('demo|Personal|Home','studio|Studio North|Design','project|دفتر کار|Business','lab|Research|Lab')){
 $id,$name,$group=$line.Split('|')
 $rows+=@{name=$name;id=$id;group=$group;saveData=$true;dailyMiB=300;monthlyMiB=1500;proxy=$null;startupUrls=@();lastLaunched=1786672237417}
}
$rows |ConvertTo-Json -Depth 5 | Set-Content "$data\profiles.json" -Encoding utf8
'{"auto":false}' |Set-Content "$data\preferences-310.json"
$main=Start-Process -FilePath $bin -WorkingDirectory $fixture -PassThru -WindowStyle Hidden
$win=$null
$browser=$null
try{
 foreach($i in 1..50){
 Start-Sleep -Milliseconds 350
 if($main.HasExited){throw "early exit"}
 $app=Get-CimInstance Win32_Process -Filter "Name='chrome.exe' and ParentProcessId=$($main.Id)"|Where-Object CommandLine -match '--app=http://127.0.0.1'
 if($app -and $app.CommandLine -match '--app=(http://127.0.0.1:\d+/[a-f0-9]{64}/)'){
 $url=$Matches[1];$win=Get-Process -Id $app.ProcessId;break
 }}
 if(!$win){throw "No window"}
 $handler=[Net.Http.HttpClientHandler]::new();$handler.UseProxy=$false;$handler.AllowAutoRedirect=$false
 $client=[Net.Http.HttpClient]::new($handler)
 $client.DefaultRequestHeaders.Add("Origin",([Uri]$url).GetLeftPart([UriPartial]::Authority))
 $client.Timeout=[TimeSpan]::FromSeconds(12)
 function Get-Page([string]$route){$page=$client.GetAsync($url+$route).Result;if([int]$page.StatusCode -ne 200){throw 'HTTP failure'};return $page.Content.ReadAsStringAsync().Result}
 function Submit-Form([string]$body){$response=$client.PostAsync($url+'do',[Net.Http.StringContent]::new($body,[Text.Encoding]::UTF8,'application/x-www-form-urlencoded')).Result;if([int]$response.StatusCode -ne 303){throw 'form response'}}
 function Test-Capture([string]$route,[string]$name,[string]$screen){
 $img=Join-Path $fixture "$name.png"
 $argsList=('--headless=new --no-first-run --disable-background-networking --no-proxy-server --disable-gpu --hide-scrollbars --disable-extensions --timeout=2400 --window-size='+$screen+' --user-data-dir="'+$run+'\capture-'+$name+'" --screenshot="'+$img+'" '+$url+$route)
 $shot=Start-Process -FilePath "$fixture\chromium\chrome.exe" -WindowStyle Hidden -ArgumentList $argsList -PassThru
 if(!$shot.WaitForExit(15000)){$shot.Kill();throw 'capture timeout'}
 if(!(Test-Path $img)){throw 'screenshot'}
 }
 if ((Get-Page '') -notmatch 'Studio North'){throw 'data'}
 foreach($route in @('edit?id=demo','proxies','security','dashboard','pulse','meter')){if((Get-Page $route).Length -lt 350){throw "route $route"}}
 "Navigation OK"
 $downloads=Join-Path $run 'my downloads'
 Submit-Form ('op=save&id=demo&name=Personal&group=Home&route=system&dailyMiB=۱۲۸&monthlyMiB=2048&download=512&upload=128&sleepMinutes=1&downloadDir='+[Uri]::EscapeDataString($downloads))
 $demo=(Get-Content "$data\profiles.json" -Raw|ConvertFrom-Json)[0]
 if($demo.dailyMiB -ne 128 -or $demo.sleepMinutes -ne 1 -or $demo.bandwidth.upload -ne 128){throw "save failed"}
 Submit-Form 'op=launch&id=demo'
 Start-Sleep -Seconds 4
 $proc=Get-CimInstance Win32_Process -Filter "Name='chrome.exe' and ParentProcessId=$($main.Id)"|Where-Object CommandLine -match 'profiles_storage\\demo'
 if(!$proc){throw 'no browser'}
 $browser=Get-Process -Id $proc.ProcessId
 if($proc.CommandLine -notmatch '--proxy-server=http://127\.0\.0\.1:'){throw "relay"}
 $prefs=Get-Content "$data\profiles_storage\demo\Default\Preferences" -Raw|ConvertFrom-Json
 if($prefs.download.default_directory -ne $downloads -or !(Test-Path $downloads)){throw "downloads"}
 if((Get-Page 'meter') -notmatch 'MiB'){throw 'metrics'}
 'Saved settings, isolated folder, running profile, local relay OK'
 if($browser.MainWindowTitle -notmatch 'jozmoz'){throw 'Expected the jozmoz profile page'}
 Test-Capture '' 'home' '1180,800'
 Test-Capture 'dashboard' 'dashboard' '1180,800'
 Submit-Form 'op=lang'
 if ((Get-Page '') -notmatch 'dir="rtl"'){throw 'RTL'}
 Test-Capture 'edit?id=demo' 'editor' '940,960'
 Test-Capture '' 'mobile' '510,840'
 'Persian UI and screenshots OK'
 if ($SleepCheck) {
 Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class JozmozTestWindow {
 [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int cmd);
}
"@
 $browser.Refresh()
 if(!$browser.MainWindowHandle){throw 'No window to minimize'}
 [void][JozmozTestWindow]::ShowWindowAsync($browser.MainWindowHandle,6)
 if(!$browser.WaitForExit(90000)){throw 'Sleep timed out'}
 Start-Sleep -Seconds 3
 if((Get-Page 'meter') -notmatch 'در خواب'){throw 'Sleep status missing'}
 Submit-Form 'op=launch&id=demo'
 Start-Sleep -Seconds 4
 $proc=Get-CimInstance Win32_Process -Filter "Name='chrome.exe' and ParentProcessId=$($main.Id)"|Where-Object CommandLine -match 'profiles_storage\\demo'
 if(!$proc){throw 'No browser after wake'}
 $browser=Get-Process -Id $proc.ProcessId
 if ($proc.CommandLine -notmatch '--restore-last-session'){throw 'Restore flag missing'}
 'Minimized profile slept after 1 minute, then resumed with tab restoration'
 }
 Submit-Form 'op=stop&id=demo'
 if(!$browser.WaitForExit(10000)){throw 'stop timeout'}
 Start-Sleep -Seconds 3
 if(!(Test-Path "$data\backups")){throw 'automatic backup'}
 'Browser stopped and backups present'
 if(!$win.CloseMainWindow()){throw 'close window'}
 if(!$main.WaitForExit(20000)){throw 'shutdown'}
 'Manager shutdown OK'
}finally{
 foreach($process in @($browser,$win,$main)){
 if($process -and !$process.HasExited){if(!$process.CloseMainWindow() -or !$process.WaitForExit(4000)){if(!$process.HasExited){$process.Kill()}}}
 }
}
