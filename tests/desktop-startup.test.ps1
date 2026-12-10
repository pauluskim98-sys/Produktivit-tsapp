param([Parameter(Mandatory=$true)][string]$Scratch)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $root 'Desktop-LifemapServer.ps1')
$node = Get-LifemapNode
$portProbe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback,0)
$portProbe.Start()
$port = $portProbe.LocalEndpoint.Port
$portProbe.Stop()
$project = Join-Path $Scratch ([guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($project) | Out-Null
$helper = Get-Content -LiteralPath (Join-Path $root 'Desktop-LifemapServer.ps1') -Raw
$helper = $helper.Replace('$lifemapPort = 3000',('$lifemapPort = ' + $port)).Replace('LifemapDesktopStartup',('LifemapTest-' + $port))
Set-Content -LiteralPath (Join-Path $project 'Desktop-LifemapServer.ps1') -Value $helper
foreach($name in @('Start-Lifemap.ps1','Update-Lifemap.ps1')) {
  Copy-Item -LiteralPath (Join-Path $root $name) -Destination (Join-Path $project $name)
}
$next = Join-Path $project 'node_modules\next\dist\bin\next'
[IO.Directory]::CreateDirectory((Split-Path -Parent $next)) | Out-Null
@'
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const mode = process.argv[2];
const build = process.env.LIFEMAP_BUILD_DIR;
if (mode === "build") {
  fs.mkdirSync(path.join(build,"server","app","lifemap"),{recursive:true});
  fs.writeFileSync(path.join(build,"server","app","lifemap","page.js"),"");
  fs.writeFileSync(path.join(build,"BUILD_ID"),build);
  process.exit(0);
}
if (!fs.existsSync("first-attempt.txt")) {
  fs.writeFileSync("first-attempt.txt","simulated service crash");
  process.exit(13);
}
if (process.env.LIFEMAP_TEST_BAD_UPDATE === "1" && build !== ".next") process.exit(14);
const port = Number(process.argv[process.argv.indexOf("--port")+1]);
http.createServer((request,response)=>{
  response.setHeader("Content-Type","text/html");
  response.end("<title>Lifemap test</title>" + build);
}).listen(port,"127.0.0.1");
'@ | Set-Content -LiteralPath $next -Encoding Ascii
$old = Join-Path $project '.next'
$page = Join-Path $old 'server\app\lifemap'
[IO.Directory]::CreateDirectory($page) | Out-Null
Set-Content -LiteralPath (Join-Path $page 'page.js') -Value ''
Set-Content -LiteralPath (Join-Path $old 'BUILD_ID') -Value 'previous'
. (Join-Path $project 'Desktop-LifemapServer.ps1')
$client = New-LifemapHttpClient
try {
  & (Join-Path $project 'Start-Lifemap.ps1') -CheckOnly
  if (!(Test-LifemapHttp $client)) { throw 'Cold start did not recover from the initial crash.' }
  $log = Get-Content -LiteralPath (Join-Path $lifemapLogs 'startup.log') -Raw
  if ($log -notmatch 'Serverstart 2') { throw 'Expected an automatic retry.' }
  Write-Output 'Cold start recovered after the first server process exited.'

  $env:LIFEMAP_TEST_BAD_UPDATE = '1'
  try { & (Join-Path $project 'Update-Lifemap.ps1'); throw 'An unhealthy update should have failed.' }
  catch { if ($_.Exception.Message -notmatch 'lokale Dienst antwortet nicht') { throw } }
  finally { Remove-Item Env:LIFEMAP_TEST_BAD_UPDATE }
  if (!(Test-LifemapHttp $client) -or (Get-Content (Join-Path $lifemapState 'active.txt')) -ne '.next') {
    throw 'The previously working release did not recover after the failed update.'
  }
  Write-Output 'A bad update restored the previous working build.'

  & (Join-Path $project 'Update-Lifemap.ps1')
  $active = Get-Content -LiteralPath (Join-Path $lifemapState 'active.txt')
  if ($active -notmatch '^\.next-desktop-' -or (Get-Content (Join-Path $lifemapState 'previous.txt')) -ne '.next') {
    throw 'The new working build was not activated.'
  }
  Stop-LifemapServer $client
  & (Join-Path $project 'Start-Lifemap.ps1') -CheckOnly
  $body = $client.GetStringAsync("http://127.0.0.1:$lifemapPort/lifemap").GetAwaiter().GetResult()
  if (!$body.EndsWith($active)) { throw 'Cold restart did not select the updated release.' }
  Write-Output 'Cold restart used the activated update.'
} finally {
  Stop-LifemapServer $client
  $client.Dispose()
}
