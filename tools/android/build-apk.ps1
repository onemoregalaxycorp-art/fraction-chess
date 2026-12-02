# Build the Android app (APK) from the web build: a full-screen WebView with the game inside.
# Needs JDK 17 and Android SDK (build-tools 34, platform android-34) in %LOCALAPPDATA%\FractionChessAndroid
# Run:  powershell -ExecutionPolicy Bypass -File tools\android\build-apk.ps1
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$root = Resolve-Path (Join-Path $here '..\..')
# Android .bat tools break on paths with spaces, so work in the 8.3 short path of the tools folder
$fso = New-Object -ComObject Scripting.FileSystemObject
$tools = $fso.GetFolder((Join-Path $env:LOCALAPPDATA 'FractionChessAndroid')).ShortPath
$jdk = (Get-ChildItem "$tools\jdk" -Directory | Select-Object -First 1).FullName
$bt = "$tools\sdk\build-tools\34.0.0"
$jar = "$tools\sdk\platforms\android-34\android.jar"
$env:JAVA_HOME = $jdk; $env:Path = "$jdk\bin;$env:Path"
function Run($exe) { & $exe @args; if ($LASTEXITCODE) { throw "$exe failed ($LASTEXITCODE)" } }

# 1. web build -> web\
& powershell -ExecutionPolicy Bypass -File (Join-Path $root 'build-web.ps1')
if ($LASTEXITCODE) { throw 'build-web failed' }

# 2. stage
$b = "$tools\build"
if (Test-Path $b) { Remove-Item -Recurse -Force $b }
New-Item -ItemType Directory -Force "$b\assets", "$b\res\mipmap", "$b\gen", "$b\classes", "$b\dex" | Out-Null
Copy-Item -Recurse (Join-Path $root 'web') "$b\assets\web"
Remove-Item -Force "$b\assets\web\sw.js", "$b\assets\web\.nojekyll" -ErrorAction SilentlyContinue   # no offline cache needed: files are inside the app
Copy-Item (Join-Path $root 'icons\icon-192.png') "$b\res\mipmap\ic_launcher.png"
Copy-Item (Join-Path $here 'AndroidManifest.xml') "$b\AndroidManifest.xml"
Copy-Item -Recurse (Join-Path $here 'src') "$b\src"

# 3. resources + manifest + assets -> base.apk
Run "$bt\aapt2.exe" compile --dir "$b\res" -o "$b\res.zip"
# (assets are added below: aapt2 -A on Windows writes paths with backslashes, which Android cannot find)
Run "$bt\aapt2.exe" link -o "$b\base.apk" -I $jar --manifest "$b\AndroidManifest.xml" `
  --min-sdk-version 24 --target-sdk-version 34 --java "$b\gen" "$b\res.zip"

# 4. java -> dex
$srcs = Get-ChildItem "$b\src", "$b\gen" -Recurse -Filter *.java | ForEach-Object { $_.FullName }
Run javac -source 11 -target 11 -encoding UTF-8 -nowarn -classpath $jar -d "$b\classes" @srcs
$cls = Get-ChildItem "$b\classes" -Recurse -Filter *.class | ForEach-Object { $_.FullName }
Run "$bt\d8.bat" --release --min-api 24 --lib $jar --output "$b\dex" @cls
# add classes.dex and assets/web/** with forward-slash entry names
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::Open("$b\base.apk", 'Update')
try {
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$b\dex\classes.dex", 'classes.dex')
  foreach ($f in Get-ChildItem "$b\assets" -Recurse -File) {
    $name = 'assets/' + ($f.FullName -replace '^.*?\\build\\assets\\', '').Replace('\', '/')
    $lvl = if ($f.Extension -in '.glb', '.png') { 'NoCompression' } else { 'Optimal' }
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $name, $lvl)
  }
} finally { $zip.Dispose() }

# 5. align + sign (the key stays in the tools folder: updates must be signed with the same key)
Run "$bt\zipalign.exe" -f -p 4 "$b\base.apk" "$b\aligned.apk"
$ks = "$tools\fractionchess.keystore"; $pwFile = "$tools\keystore-password.txt"
if (-not (Test-Path $ks)) {
  $pw = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
  [IO.File]::WriteAllText($pwFile, $pw)
  Run keytool -genkeypair -keystore $ks -alias fc -keyalg RSA -keysize 2048 -validity 10000 `
    -storepass $pw -keypass $pw -dname 'CN=Fraction Chess'
}
$pw = [IO.File]::ReadAllText($pwFile).Trim()
$out = Join-Path $root 'dist\FractionChess.apk'
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
Run "$bt\apksigner.bat" sign --ks $ks --ks-pass "pass:$pw" --out "$b\FractionChess.apk" "$b\aligned.apk"
Run "$bt\apksigner.bat" verify "$b\FractionChess.apk"
Copy-Item -Force "$b\FractionChess.apk" $out
Write-Host ("OK: $out  ({0:N1} MB)" -f ((Get-Item $out).Length / 1MB))
