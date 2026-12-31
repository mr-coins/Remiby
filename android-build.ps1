# JDK 17, Android SDK Platform 36 and Build Tools 36.0.0. Run from the project root.
param([string]$Jdk=$env:JAVA_HOME,[string]$Tools="$env:ANDROID_HOME/build-tools/36.0.0",[string]$Platform="$env:ANDROID_HOME/platforms/android-36")
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$java=(Resolve-Path "$Jdk/bin/java.exe").Path
$lib=(Resolve-Path "$Platform/android.jar").Path
[xml]$manifest=Get-Content -LiteralPath AndroidManifest.xml -Raw
$version=$manifest.manifest.versionCode
if($version -notmatch "^\d+$"){throw "Missing Android version"}
$build="$PWD/.wrangler/apk$version"
$keys="$PWD/../RemibySigning"
$store="$keys/release.p12"
New-Item -ItemType Directory -Force "$build/res/drawable-nodpi","$build/assets","$build/classes","$build/dex" | Out-Null
node build-worker.mjs --android
Copy-Item 512.png "$build/res/drawable-nodpi/remiby.png"
Copy-Item dist/index.html,dist/languages.js,dist/192.png,dist/512.png,dist/app.webmanifest,"dist/app-$version.js","dist/style-$version.css" "$build/assets/"
& "$Tools/aapt2.exe" compile --dir "$build/res" -o "$build/res.zip"
& "$Tools/aapt2.exe" link -I $lib --manifest AndroidManifest.xml -A "$build/assets" -o "$build/unsigned.apk" "$build/res.zip"
& "$Jdk/bin/javac.exe" --release 8 -classpath $lib -d "$build/classes" MainActivity.java
& "$Jdk/bin/jar.exe" cf "$build/code.jar" -C "$build/classes" .
& $java -cp "$Tools/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $lib --output "$build/dex" "$build/code.jar"
& "$Jdk/bin/jar.exe" uf "$build/unsigned.apk" -C "$build/dex" classes.dex
& "$Tools/zipalign.exe" -f -p 4 "$build/unsigned.apk" "$build/aligned.apk"
if(!(Test-Path "$keys/pass.dpapi") -or !(Test-Path $store)){throw 'Original signing key required outside repository'}
try {
 $env:REMIBY_PASS=[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes("$keys/pass.dpapi"),$null,'CurrentUser'))
 & $java -jar "$Tools/lib/apksigner.jar" sign --ks $store --ks-key-alias remiby --ks-pass env:REMIBY_PASS --v4-signing-enabled false --out "$build/Remiby.apk" "$build/aligned.apk"
} finally {Remove-Item Env:REMIBY_PASS -ErrorAction SilentlyContinue}
& $java -jar "$Tools/lib/apksigner.jar" verify --verbose --print-certs "$build/Remiby.apk"
& "$Tools/zipalign.exe" -c 4 "$build/Remiby.apk"
Copy-Item "$build/Remiby.apk" ./Remiby.apk
node build-worker.mjs
