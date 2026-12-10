$lifemapRoot = $PSScriptRoot
$lifemapPort = 3000
$lifemapNext = Join-Path $lifemapRoot 'node_modules\next\dist\bin\next'
$lifemapState = Join-Path $lifemapRoot '.next-desktop-state'
$lifemapLogs = Join-Path $lifemapRoot 'data\desktop'

function Write-LifemapStartupLog([string]$Message) {
  try {
    [IO.Directory]::CreateDirectory($lifemapLogs) | Out-Null
    Add-Content -LiteralPath (Join-Path $lifemapLogs 'startup.log') -Value ("{0:o} {1}" -f [DateTime]::UtcNow,$Message)
  } catch {}
}

function Get-LifemapNode {
  $candidates = @(
    (Join-Path $lifemapRoot 'desktop\runtime\node.exe'),
    (Get-Command node.exe -ErrorAction SilentlyContinue).Source,
    (Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe')
  )
  foreach ($candidate in $candidates) {
    if (!$candidate -or !(Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
    $version = & $candidate --version
    if ($LASTEXITCODE -eq 0 -and $version -match '^v(\d+)\.' -and [int]$Matches[1] -ge 24) { return $candidate }
  }
  throw 'LifeMap braucht Node.js 24 oder neuer. Die lokale Laufzeit fehlt.'
}

function Invoke-WithLifemapStartupLock([scriptblock]$Action,[string]$Suffix='') {
  $mutex = New-Object System.Threading.Mutex($false, ('Local\LifemapDesktopStartup' + $Suffix))
  $held = $false
  try {
    try { $held = $mutex.WaitOne([TimeSpan]::FromSeconds(70)) }
    catch [System.Threading.AbandonedMutexException] { $held = $true }
    if (!$held) { throw 'Ein anderer LifeMap-Start ist noch in Arbeit.' }
    & $Action
  } finally {
    if ($held) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
  }
}

function Test-LifemapBuild([string]$Build) {
  if ($Build -notmatch '^(?:\.next|\.next-desktop-[0-9a-f]{32})$') { return $false }
  $folder = Join-Path $lifemapRoot $Build
  return (Test-Path -LiteralPath (Join-Path $folder 'BUILD_ID') -PathType Leaf) -and
    (Test-Path -LiteralPath (Join-Path $folder 'server\app\lifemap\page.js') -PathType Leaf)
}

function Get-LifemapBuilds {
  $choices = foreach ($name in @('active','previous')) {
    $value = Get-Content -LiteralPath (Join-Path $lifemapState "$name.txt") -TotalCount 1 -ErrorAction SilentlyContinue
    if (Test-LifemapBuild $value) { $value }
  }
  if (Test-LifemapBuild '.next') { $choices = @($choices) + '.next' }
  return $choices | Where-Object { $_ } | Select-Object -Unique
}

function Set-LifemapBuild([string]$Name,[string]$Build) {
  if ($Name -notin @('active','previous') -or !(Test-LifemapBuild $Build)) { throw 'Ungueltige LifeMap-Version.' }
  [IO.Directory]::CreateDirectory($lifemapState) | Out-Null
  $path = Join-Path $lifemapState "$Name.txt"
  $temp = Join-Path $lifemapState ([guid]::NewGuid().ToString('N') + '.tmp')
  [IO.File]::WriteAllText($temp,$Build)
  if (Test-Path -LiteralPath $path) { [IO.File]::Replace($temp,$path,"$path.bak") }
  else { [IO.File]::Move($temp,$path) }
}

function Start-LifemapNode([string]$Node,[string]$Build,[string]$Mode) {
  [IO.Directory]::CreateDirectory($lifemapLogs) | Out-Null
  $arguments = @(('"{0}"' -f $lifemapNext),$Mode)
  if ($Mode -eq 'start') {
    $arguments += @('--hostname','127.0.0.1','--port',"$lifemapPort")
    $log = 'server'
  } else { $log = 'build' }
  $previous = $env:LIFEMAP_BUILD_DIR
  try {
    $env:LIFEMAP_BUILD_DIR = $Build
    Start-Process -FilePath $Node -ArgumentList $arguments -WorkingDirectory $lifemapRoot -WindowStyle Hidden -PassThru `
      -RedirectStandardOutput (Join-Path $lifemapLogs "$log.log") -RedirectStandardError (Join-Path $lifemapLogs "$log-error.log")
  } finally { $env:LIFEMAP_BUILD_DIR = $previous }
}

function New-LifemapBuild([string]$Node,[int]$TimeoutSeconds=360) {
  Invoke-WithLifemapStartupLock {
    $build = '.next-desktop-' + [guid]::NewGuid().ToString('N')
    $types = @{}
    foreach ($name in @('next-env.d.ts','tsconfig.json')) {
      $path = Join-Path $lifemapRoot $name
      if (Test-Path -LiteralPath $path) { $types[$name] = [IO.File]::ReadAllBytes($path) }
    }
    try {
      $process = Start-LifemapNode $Node $build 'build'
      # On Windows PowerShell, acquire the exit handle before waiting on a fast child.
      [void]$process.Handle
      if (!$process.WaitForExit($TimeoutSeconds*1000)) {
        if (!$process.HasExited) { Stop-Process -Id $process.Id -ErrorAction SilentlyContinue }
        throw 'Die Vorbereitung der LifeMap hat zu lange gedauert.'
      }
      if ($process.ExitCode -ne 0 -or !(Test-LifemapBuild $build)) {
        Write-LifemapStartupLog "Build $build beendet (Exitcode $($process.ExitCode))"
        throw 'Der LifeMap-Build ist fehlgeschlagen. Details stehen unter data\desktop\build-error.log.'
      }
      return $build
    } finally {
      # Next expands these two generated type references to the unique build directory.
      foreach ($name in $types.Keys) {
        $path = Join-Path $lifemapRoot $name
        $after = Get-Content -LiteralPath $path -Raw -ErrorAction SilentlyContinue
        if (!$after -or !$after.Contains($build)) { continue }
        $before = [Text.Encoding]::UTF8.GetString($types[$name]).TrimStart([char]0xFEFF)
        if ($name -eq 'tsconfig.json') {
          $changed = $after | ConvertFrom-Json
          $changed.include = @($changed.include | Where-Object { $_ -ne "$build/types/**/*.ts" })
          $same = ($changed | ConvertTo-Json -Depth 40 -Compress) -eq ($before | ConvertFrom-Json | ConvertTo-Json -Depth 40 -Compress)
        } else {
          $oldTypePath = [regex]::Match($before,'(?m)^/// <reference path="([^"]+/types/routes.d.ts)"').Groups[1].Value
          $same = $oldTypePath -and $after.Replace("./$build/types/routes.d.ts",$oldTypePath).Trim() -eq $before.Trim()
        }
        if ($same) { [IO.File]::WriteAllBytes($path,$types[$name]) }
      }
    }
  } 'Build'
}

function New-LifemapHttpClient {
  Add-Type -AssemblyName System.Net.Http
  $handler = New-Object System.Net.Http.HttpClientHandler
  $handler.UseProxy = $false
  $handler.AllowAutoRedirect = $false
  $client = New-Object System.Net.Http.HttpClient($handler)
  $client.Timeout = [TimeSpan]::FromSeconds(2)
  return $client
}

function Test-LifemapHttp($Client) {
  try {
    $response = $Client.GetAsync("http://127.0.0.1:$lifemapPort/lifemap").GetAwaiter().GetResult()
    try {
      return $response.IsSuccessStatusCode -and $response.Content.ReadAsStringAsync().GetAwaiter().GetResult() -match '<title>Lifemap'
    } finally { $response.Dispose() }
  } catch { return $false }
}

function Wait-LifemapHttp($Client,[int]$Seconds,$Process=$null) {
  $timer = [Diagnostics.Stopwatch]::StartNew()
  do {
    if (Test-LifemapHttp $Client) { return $true }
    if ($Process -and $Process.HasExited) { return $false }
    Start-Sleep -Milliseconds 400
  } while ($timer.Elapsed.TotalSeconds -lt $Seconds)
  return $false
}

function Get-LifemapPortOwner {
  $listener = Get-NetTCPConnection -LocalAddress '127.0.0.1','0.0.0.0','::' -LocalPort $lifemapPort -State Listen -ErrorAction SilentlyContinue |
    Sort-Object { if ($_.LocalAddress -eq '127.0.0.1') { 0 } else { 1 } } | Select-Object -First 1
  if ($listener) { Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)" }
}

function Test-LifemapServerOwner($Owner,[bool]$AllowLegacy=$false) {
  if (!$Owner -or !$Owner.ExecutablePath -or [IO.Path]::GetFileName($Owner.ExecutablePath) -ine 'node.exe') { return $false }
  $flags = '\s+start\s+--hostname\s+127\.0\.0\.1\s+--port\s+' + $lifemapPort + '(?:\s|$)'
  if ($Owner.CommandLine -match ([regex]::Escape($lifemapNext) + '"?' + $flags)) { return $true }
  return $AllowLegacy -and $Owner.CommandLine -match ('(?:\s|")node_modules[/\\]next[/\\]dist[/\\]bin[/\\]next"?' + $flags)
}

function Stop-LifemapServer($Client) {
  $allowLegacy = Test-LifemapHttp $Client
  $owner = Get-LifemapPortOwner
  if (!$owner) { return }
  if (!(Test-LifemapServerOwner $owner $allowLegacy)) { throw "Port $lifemapPort wird von einem anderen Programm verwendet." }
  $process = Get-Process -Id $owner.ProcessId -ErrorAction SilentlyContinue
  if ($process) {
    Stop-Process -InputObject $process -ErrorAction Stop
    if (!$process.WaitForExit(5000)) { throw 'Der bisherige LifeMap-Dienst konnte nicht beendet werden.' }
  }
}

function Start-LifemapServer([string]$Node,[string]$Build,$Client) {
  if (Test-LifemapHttp $Client) { return }
  if (!(Test-LifemapBuild $Build)) { throw 'Es ist keine fertige LifeMap-Version vorhanden.' }
  $owner = Get-LifemapPortOwner
  if ($owner) {
    if (Wait-LifemapHttp $Client 8) { return }
    Stop-LifemapServer $Client
  }
  for ($attempt=1; $attempt -le 2; $attempt++) {
    Write-LifemapStartupLog "Serverstart $attempt ($Build)"
    $process = Start-LifemapNode $Node $Build 'start'
    if (Wait-LifemapHttp $Client 26 $process) {
      Write-LifemapStartupLog 'Server erreichbar'
      return
    }
    if (!$process.HasExited) {
      Stop-Process -InputObject $process -ErrorAction Stop
      [void]$process.WaitForExit(5000)
    }
    Write-LifemapStartupLog "Serverstart $attempt nicht erreichbar"
    $owner = Get-LifemapPortOwner
    if ($owner) {
      if (Wait-LifemapHttp $Client 8) { return }
      Stop-LifemapServer $Client
    }
  }
  throw 'Der lokale Dienst antwortet nicht. Details stehen unter data\desktop\server-error.log.'
}
