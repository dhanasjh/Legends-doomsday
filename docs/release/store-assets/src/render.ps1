# Renders art.html into the app's image assets and the Play Store graphics.
# Usage (from the repo root):  powershell -File docs/release/store-assets/src/render.ps1
$ErrorActionPreference = "Stop"
$src = $PSScriptRoot
$repo = (Resolve-Path "$src\..\..\..\..").Path
$img = "$repo\frontend\assets\images"
$out = (Resolve-Path "$src\..").Path
$browser = @("C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
             "C:\Program Files\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$page = ([Uri]"$src\art.html").AbsoluteUri
$profile = Join-Path $env:TEMP "ld-art-render"

function Render([string]$mode, [int]$w, [int]$h, [string]$dest) {
  $tmp = Join-Path $env:TEMP "ld-art-$mode.png"
  if (Test-Path $tmp) { Remove-Item $tmp }
  $args = @("--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
            "--allow-file-access-from-files", "--user-data-dir=`"$profile`"", "--default-background-color=00000000",
            "--virtual-time-budget=3000", "--window-size=$w,$h", "--screenshot=`"$tmp`"", "`"$page`?mode=$mode`"")
  Start-Process -FilePath $browser -ArgumentList $args -Wait -WindowStyle Hidden
  $i = 0; while (-not (Test-Path $tmp) -and $i -lt 40) { Start-Sleep -Milliseconds 250; $i++ }
  Copy-Item $tmp $dest -Force
  Write-Host "rendered $mode -> $dest"
}

Render icon        1024 1024 "$img\icon.png"
Render adaptive    1024 1024 "$img\adaptive-icon.png"
Render adaptive-bg 1024 1024 "$img\adaptive-icon-bg.png"
Render splash      1024 1024 "$img\splash-image.png"
Render banner      1024 500  "$out\feature-graphic-1024x500.png"
# play-icon-512.png (Play Console icon) and frontend/assets/images/favicon.png (196px) are
# downscaled copies of icon.png.
