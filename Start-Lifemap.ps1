param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Desktop-LifemapServer.ps1')

$client = New-LifemapHttpClient
try {
  Invoke-WithLifemapStartupLock {
    if (Test-LifemapHttp $client) { return }
    if (!(Test-Path -LiteralPath $lifemapNext -PathType Leaf)) { throw 'Die LifeMap-Programmdateien fehlen.' }
    $node = Get-LifemapNode
    $builds = @(Get-LifemapBuilds)
    if (!$builds.Count) {
      Write-LifemapStartupLog 'Kein fertiger Build vorhanden. Bereite LifeMap vor.'
      $builds = @(New-LifemapBuild $node 100)
    }

    foreach ($build in $builds) {
      try {
        Start-LifemapServer $node $build $client
        Set-LifemapBuild 'active' $build
        return
      } catch {
        $reason = $_
        Write-LifemapStartupLog ("Startfehler {0}: {1}" -f $build,$_.Exception.Message)
        if ($_.Exception.Message -like 'Port *') { throw }
      }
    }
    throw $reason
  }
  if ($CheckOnly) { Write-Output 'Lifemap ist erreichbar.'; return }
  $window = Get-ChildItem -LiteralPath (Join-Path $lifemapRoot 'desktop/bin') -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match '^(?:app(?:-[0-9]+)?|publish(?:-staged)?)$' } |
    ForEach-Object FullName |
    Where-Object { (Test-Path -LiteralPath (Join-Path $_ 'Lifemap.exe')) -and (Test-Path -LiteralPath (Join-Path $_ 'Lifemap.dll')) } |
    Sort-Object @{Expression={ (Split-Path -Leaf $_) -like 'app*' };Descending=$true},
      @{Expression={ (Get-Item -LiteralPath (Join-Path $_ 'Lifemap.dll')).LastWriteTimeUtc };Descending=$true} |
    Select-Object -First 1 |
    ForEach-Object { Join-Path $_ 'Lifemap.exe' }
  if (!$window) { throw 'Das Windows-Startprogramm fehlt.' }
  Start-Process -FilePath $window -WorkingDirectory $lifemapRoot -WindowStyle Normal
} catch {
  if ($CheckOnly) { throw }
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show($_.Exception.Message, 'Lifemap') | Out-Null
  exit 1
} finally {
  $client.Dispose()
}
