# One-time setup for the Android app's signing key (see android/README.md).
#   1. Creates the key in $HOME\lumiere-android\ (outside the repo). BACK THIS FOLDER UP: without it you can
#      never ship an update that installs over the existing app; people would have to uninstall first.
#   2. Saves it as the GitHub secrets ANDROID_KEYSTORE_BASE64 and ANDROID_KEYSTORE_PASSWORD (via `gh`).
#   3. Writes the key's fingerprint into public/.well-known/assetlinks.json, which lets the app hide the
#      browser bar. Commit that file.
# Uses the OpenSSL that ships with Git for Windows, so no Java is needed.
$ErrorActionPreference = "Stop"

$openssl = (Get-Command openssl -ErrorAction SilentlyContinue).Source
if (-not $openssl) { $openssl = "C:\Program Files\Git\usr\bin\openssl.exe" }
if (-not (Test-Path $openssl)) { throw "OpenSSL not found. Install Git for Windows." }
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw "GitHub CLI (gh) not found." }

$dir = Join-Path $HOME "lumiere-android"
$keystore = Join-Path $dir "lumiere-release.p12"
$passFile = Join-Path $dir "password.txt"
if (Test-Path $keystore) { throw "$keystore already exists. Delete it only if no one has installed the app yet." }
New-Item -ItemType Directory -Force $dir | Out-Null

$bytes = New-Object byte[] 24
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$password = [Convert]::ToBase64String($bytes).Replace("+", "A").Replace("/", "B")
Set-Content -Path $passFile -Value $password -NoNewline

$tmp = New-Item -ItemType Directory -Force (Join-Path ([IO.Path]::GetTempPath()) "lumiere-key-$(Get-Random)")
try {
  $key = Join-Path $tmp "key.pem"; $cert = Join-Path $tmp "cert.pem"
  $env:LUMIERE_KS_PASS = $password
  & $openssl req -x509 -newkey rsa:2048 -nodes -keyout $key -out $cert -days 10950 -subj "/CN=Lumiere/O=Lumiere" 2>$null
  if ($LASTEXITCODE) { throw "openssl req failed" }
  & $openssl pkcs12 -export -inkey $key -in $cert -name lumiere -out $keystore -passout env:LUMIERE_KS_PASS
  if ($LASTEXITCODE) { throw "openssl pkcs12 failed" }
  $fp = (& $openssl x509 -in $cert -noout -fingerprint -sha256) -replace "^.*=", ""
} finally {
  Remove-Item -Recurse -Force $tmp
  Remove-Item Env:LUMIERE_KS_PASS -ErrorAction SilentlyContinue
}

[Convert]::ToBase64String([IO.File]::ReadAllBytes($keystore)) | gh secret set ANDROID_KEYSTORE_BASE64
$password | gh secret set ANDROID_KEYSTORE_PASSWORD
if ($LASTEXITCODE) { throw "gh secret set failed. Is gh signed in? (gh auth status)" }

$links = Join-Path $PSScriptRoot "..\public\.well-known\assetlinks.json"
$json = Get-Content $links -Raw | ConvertFrom-Json
$json[0].target.sha256_cert_fingerprints = @($fp)
ConvertTo-Json -InputObject @($json) -Depth 5 | Set-Content $links

Write-Host ""
Write-Host "Done. Signing key: $keystore (password in $passFile)."
Write-Host "BACK UP $dir somewhere safe (a password manager or private cloud drive)."
Write-Host "Fingerprint $fp written to public/.well-known/assetlinks.json; commit it."
