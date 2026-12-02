<#
  Taskeen -> MSIX packaging (run on your Windows PC, after `npm run tauri build`)

  Usage (from the repo root):
    powershell -ExecutionPolicy Bypass -File store\Build-Msix.ps1            # Store-ready, UNSIGNED (Partner Center signs it)
    powershell -ExecutionPolicy Bypass -File store\Build-Msix.ps1 -SelfSign   # local test build (needs Admin once to trust the cert)

  Output: store\out\Taskeen_<version>_x64.msix
#>
param([switch]$SelfSign)

$ErrorActionPreference = 'Stop'
$root   = Split-Path -Parent $PSScriptRoot
$cfg    = Get-Content (Join-Path $PSScriptRoot 'store-config.json') -Raw | ConvertFrom-Json
$tauri  = Get-Content (Join-Path $root 'src-tauri\tauri.conf.json') -Raw | ConvertFrom-Json

# 3-part semver -> 4-part MSIX version (Store reserves the 4th part; it must be 0)
$parts = $tauri.version.Split('.')
if ($parts.Count -ne 3) { throw "tauri.conf.json version must be x.y.z, got $($tauri.version)" }
$version = "$($tauri.version).0"

$exe = Join-Path $root 'src-tauri\target\release\taskeen.exe'
if (-not (Test-Path $exe)) { throw "taskeen.exe not found. Run: npm run tauri build   (looked in $exe)" }
$db = Join-Path $root 'src-tauri\resources\taskeen.db'
if (-not (Test-Path $db)) { throw "resources\taskeen.db not found. Run: npm run build:db" }

# --- locate makeappx / signtool from the Windows SDK ---
function Find-SdkTool($name) {
  $base = "${env:ProgramFiles(x86)}\Windows Kits\10\bin"
  if (-not (Test-Path $base)) { throw "Windows 10/11 SDK not found. Install it: winget install Microsoft.WindowsSDK.10.0.26100" }
  $hit = Get-ChildItem $base -Recurse -Filter $name -ErrorAction SilentlyContinue |
         Where-Object { $_.FullName -match '\\x64\\' } |
         Sort-Object FullName -Descending | Select-Object -First 1
  if (-not $hit) { throw "$name not found under $base" }
  return $hit.FullName
}
$makeappx = Find-SdkTool 'makeappx.exe'

# --- stage the package layout ---
$stage = Join-Path $PSScriptRoot 'out\layout'
$out   = Join-Path $PSScriptRoot 'out'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force "$stage\Assets", "$stage\resources" | Out-Null

Copy-Item $exe $stage
Copy-Item $db "$stage\resources\taskeen.db"
foreach ($n in 'StoreLogo','Square44x44Logo','Square71x71Logo','Square150x150Logo','Square310x310Logo') {
  Copy-Item (Join-Path $root "src-tauri\icons\$n.png") "$stage\Assets\$n.png"
}

$manifest = Get-Content (Join-Path $PSScriptRoot 'AppxManifest.xml.template') -Raw -Encoding UTF8
$map = @{
  '{{IDENTITY_NAME}}'            = $cfg.identityName
  '{{PUBLISHER}}'                = $cfg.publisher
  '{{PUBLISHER_DISPLAY_NAME}}'   = $cfg.publisherDisplayName
  '{{DISPLAY_NAME}}'             = $cfg.displayName
  '{{VERSION}}'                  = $version
  '{{MIN_WINDOWS}}'              = $cfg.minWindows
}
foreach ($k in $map.Keys) { $manifest = $manifest.Replace($k, [System.Security.SecurityElement]::Escape($map[$k])) }
[System.IO.File]::WriteAllText("$stage\AppxManifest.xml", $manifest, (New-Object System.Text.UTF8Encoding($false)))

# --- pack ---
$msix = Join-Path $out "Taskeen_${version}_x64.msix"
if (Test-Path $msix) { Remove-Item $msix -Force }
& $makeappx pack /d $stage /p $msix /o
if ($LASTEXITCODE -ne 0) { throw "makeappx failed ($LASTEXITCODE)" }

if ($cfg.identityName -eq 'Taskeen.Local') {
  Write-Warning "store-config.json still has local defaults - this package cannot be submitted to the Store."
}

# --- optional local-test signing ---
if ($SelfSign) {
  $signtool = Find-SdkTool 'signtool.exe'
  # keep the unsigned Store package untouched; sign a separate *_test copy
  $testMsix = Join-Path $out "Taskeen_${version}_x64_test.msix"
  Copy-Item $msix $testMsix -Force
  $msix = $testMsix
  $cert = New-SelfSignedCertificate -Type Custom -Subject $cfg.publisher -KeyUsage DigitalSignature `
          -FriendlyName 'Taskeen local test' -CertStoreLocation 'Cert:\CurrentUser\My' `
          -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3','2.5.29.19={text}')
  $cer = Join-Path $out 'taskeen-test.cer'
  Export-Certificate -Cert $cert -FilePath $cer | Out-Null
  & $signtool sign /fd SHA256 /sha1 $cert.Thumbprint $msix
  if ($LASTEXITCODE -ne 0) { throw "signtool failed ($LASTEXITCODE)" }
  Write-Host ""
  Write-Host "Test install (run in an ADMIN PowerShell):"
  Write-Host "  Import-Certificate -FilePath '$cer' -CertStoreLocation Cert:\LocalMachine\TrustedPeople"
  Write-Host "  Add-AppxPackage '$msix'"
  Write-Host "(To uninstall after testing: Get-AppxPackage $($cfg.identityName) | Remove-AppxPackage)"
}

Write-Host ""
Write-Host "Created: $msix"
