param([switch]$RestartOnly, [switch]$OpenIfClosed)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Desktop-LifemapServer.ps1')

$node = Get-LifemapNode
if (!(Test-Path -LiteralPath $lifemapNext -PathType Leaf)) { throw 'Die LifeMap-Abhaengigkeiten fehlen.' }
$old = @(Get-LifemapBuilds | Select-Object -First 1)[0]
if ($RestartOnly) {
  if (!$old) { throw 'Es gibt noch keinen fertigen LifeMap-Build.' }
  $build = $old
} else {
  $build = New-LifemapBuild $node
  if ($old) {
    # Keep hashed assets available to existing windows across the server switch.
    $oldStatic = Join-Path $lifemapRoot "$old\static"
    $newStatic = Join-Path $lifemapRoot "$build\static"
    if ((Test-Path -LiteralPath $oldStatic) -and (Test-Path -LiteralPath $newStatic)) {
      & robocopy.exe $oldStatic $newStatic /E /XC /XN /XO /NJH /NJS /NFL /NDL /NP | Out-Null
      if ($LASTEXITCODE -ge 8) { throw 'Die Dateien fuer offene LifeMap-Fenster konnten nicht uebernommen werden.' }
    }
  }
}

$client = New-LifemapHttpClient
try {
  Invoke-WithLifemapStartupLock {
    Stop-LifemapServer $client
    try {
      Start-LifemapServer $node $build $client
      if ($old -and $old -ne $build) { Set-LifemapBuild 'previous' $old }
      Set-LifemapBuild 'active' $build
      Write-Output 'Lifemap ist erreichbar.'
    } catch {
      $updateError = $_
      if ($old -and $old -ne $build) {
        Write-LifemapStartupLog ("Update fehlgeschlagen, stelle {0} wieder her." -f $old)
        Stop-LifemapServer $client
        Start-LifemapServer $node $old $client
        Set-LifemapBuild 'active' $old
      }
      throw $updateError
    }
  }
  if ($OpenIfClosed -and !(Get-Process Lifemap -ErrorAction SilentlyContinue)) {
    & (Join-Path $PSScriptRoot 'Start-Lifemap.ps1')
  }
} finally {
  $client.Dispose()
}
