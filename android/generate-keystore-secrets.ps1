# Tarah Soal - Android Release Keystore & GitHub Secrets Generator
# Package: com.blpsoftar.tarahsoal | Alias: tarahsoal | O=BLPSoft, C=IR
# WARNING: Never commit tarahsoal-release.jks or pdfpro-secrets.txt to Git!

$PASS = -join ((48..57)+(65..90)+(97..122) | Get-Random -Count 20 | ForEach-Object { [char]$_ })
$JKS = "$env:USERPROFILE\tarahsoal-release.jks"
if (Test-Path $JKS) { Remove-Item $JKS -Force }

$KEYTOOL = "C:\Program Files\Java\jre1.8.0_513\bin\keytool.exe"
if (-not (Test-Path $KEYTOOL)) {
    $cmd = Get-Command keytool -ErrorAction SilentlyContinue
    if ($cmd) {
        $KEYTOOL = $cmd.Source
    } else {
        $found = Get-ChildItem -Path "C:\Program Files\Java", "C:\Program Files\Eclipse Adoptium", "C:\Program Files\Android\Android Studio\jbr" -Filter "keytool.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($found) { $KEYTOOL = $found.FullName }
    }
}

if (-not (Test-Path $KEYTOOL)) {
    Write-Error "keytool.exe not found. Please install JDK 17 or Android Studio."
    exit 1
}

Write-Host "Using keytool: $KEYTOOL" -ForegroundColor Cyan

& $KEYTOOL -genkeypair -v -keystore $JKS -keyalg RSA -keysize 2048 -validity 10000 -alias tarahsoal -storepass $PASS -keypass $PASS -dname "CN=tarahsoal, O=BLPSoftar, C=IR"

if ($LASTEXITCODE -ne 0) {
    Write-Error "keytool failed to generate keystore."
    exit $LASTEXITCODE
}

$B64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($JKS))
$OUT = "$env:USERPROFILE\Desktop\jsk\tarahsoal-secrets.txt"
$DIR = Split-Path $OUT
if (-not (Test-Path $DIR)) { New-Item -ItemType Directory -Path $DIR -Force | Out-Null }
@"
ANDROID_KEYSTORE_BASE64:
$B64

ANDROID_KEYSTORE_PASSWORD:
$PASS

ANDROID_KEY_ALIAS:
tarahsoal

ANDROID_KEY_PASSWORD:
$PASS
"@ | Set-Content -Path $OUT -Encoding UTF8

Write-Host "Saved GitHub Secrets to: $OUT" -ForegroundColor Green
Write-Host "Add these 4 secrets in GitHub -> Settings -> Secrets and variables -> Actions." -ForegroundColor Yellow
notepad $OUT
