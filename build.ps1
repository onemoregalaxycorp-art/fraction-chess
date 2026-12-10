# Build dist\FractionChess.exe using the C# compiler that ships with Windows (.NET Framework 4).
# Run:  powershell -ExecutionPolicy Bypass -File build.ps1
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$csc = Get-ChildItem "$env:WINDIR\Microsoft.NET\Framework64\v4*\csc.exe" | Select-Object -Last 1
if (-not $csc) { throw 'csc.exe (.NET Framework 4) not found' }

$files = @('index.html', 'index3d.html', 'index-gl.html', 'ANALYSIS.md', 'css\style.css', 'css\style3d.css', 'css\gl.css', 'css\hud.css', 'css\mobile.css', 'css\talk.css', 'manifest.webmanifest') +
  (Get-ChildItem "$root\icons" -Filter *.png | ForEach-Object { $_.FullName.Substring($root.Length + 1) }) +
  (Get-ChildItem "$root\art\portraits" -Filter *.png -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring($root.Length + 1) }) +
  (Get-ChildItem "$root\art\coins" -Filter *.jpg -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring($root.Length + 1) }) +
  (Get-ChildItem "$root\music" -Filter *.mp3 -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring($root.Length + 1) }) +
  (Get-ChildItem "$root\voice" -Recurse -Include *.mp3,*.wav,*.webm -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring($root.Length + 1) }) +
  (Get-ChildItem "$root\sfx" -Filter *.wav -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring($root.Length + 1) }) +   # звуки пасхалок
  (Get-ChildItem "$root\js" -Recurse -Filter *.js | ForEach-Object { $_.FullName.Substring($root.Length + 1) }) +
  (Get-ChildItem "$root\models" -Recurse -Filter *.glb | ForEach-Object { $_.FullName.Substring($root.Length + 1) })
# dev-only parts (hidden dev faction, folder dev\) never go into the exe: strip <!--DEV-->...<!--/DEV--> from the page
$devFree = Join-Path $env:TEMP 'fc-index-gl.html'
$u8 = New-Object System.Text.UTF8Encoding $false
[IO.File]::WriteAllText($devFree, ([regex]::Replace([IO.File]::ReadAllText("$root\index-gl.html", $u8), '(?s)\s*<!--DEV-->.*?<!--/DEV-->', '')), $u8)
$res = foreach ($f in $files) { $src = if ($f -eq 'index-gl.html') { $devFree } else { "$root\$f" }; "/resource:$src,app/$($f -replace '\\','/')" }

New-Item -ItemType Directory -Force "$root\dist" | Out-Null
$cargs = @('/nologo', '/target:winexe', '/optimize+', '/codepage:65001', "/out:$root\dist\FractionChess.exe", '/reference:System.Windows.Forms.dll') + $res + "$root\launcher\Launcher.cs"
# arguments go through a response file: with all voice files the command line exceeds the Windows limit
$rsp = Join-Path $env:TEMP 'fc-build.rsp'
[IO.File]::WriteAllLines($rsp, ($cargs | ForEach-Object { '"' + $_ + '"' }), (New-Object System.Text.UTF8Encoding $false))
& $csc.FullName "@$rsp"
if ($LASTEXITCODE -ne 0) { throw "Build failed (exit $LASTEXITCODE)" }
Write-Host "OK: $root\dist\FractionChess.exe ($($files.Count) game files embedded)"
