param(
  [string]$GameDir = "",
  [switch]$Uninstall
)

$ErrorActionPreference = "Stop"

function Find-GameDir {
  param([string]$Hint)
  if ($Hint -and (Test-Path (Join-Path $Hint "resources\app.asar"))) {
    return (Resolve-Path $Hint).Path
  }

  $steamRoots = New-Object System.Collections.Generic.List[string]
  try {
    $reg = Get-ItemProperty -Path "HKCU:\Software\Valve\Steam" -ErrorAction SilentlyContinue
    if ($reg -and $reg.SteamPath) { $steamRoots.Add(($reg.SteamPath -replace '/', '\')) }
  } catch {}
  foreach ($p in @("C:\Program Files (x86)\Steam", "C:\Program Files\Steam", "D:\Steam", "E:\Steam", "F:\Steam", "D:\SteamLibrary", "E:\SteamLibrary")) {
    if ((Test-Path $p) -and -not $steamRoots.Contains($p)) { $steamRoots.Add($p) }
  }

  $libs = New-Object System.Collections.Generic.List[string]
  foreach ($root in $steamRoots) {
    if (-not $libs.Contains($root)) { $libs.Add($root) }
    $vdf = Join-Path $root "steamapps\libraryfolders.vdf"
    if (Test-Path $vdf) {
      $lines = Get-Content $vdf -ErrorAction SilentlyContinue
      foreach ($line in $lines) {
        if ($line -match '"path"\s+"([^"]+)"') {
          $lp = $matches[1] -replace '\\\\', '\'
          if ((Test-Path $lp) -and -not $libs.Contains($lp)) { $libs.Add($lp) }
        }
      }
    }
  }

  foreach ($lib in $libs) {
    $cand = Join-Path $lib "steamapps\common\SEND MORE MEN"
    if (Test-Path (Join-Path $cand "resources\app.asar")) {
      return $cand
    }
  }
  return $null
}

$resolvedGame = Find-GameDir -Hint $GameDir
if (-not $resolvedGame) {
  $inputDir = Read-Host "Could not auto-detect SEND MORE MEN. Paste full game folder path"
  $resolvedGame = Find-GameDir -Hint $inputDir.Trim('"')
}
if (-not $resolvedGame) {
  Write-Host "[ERROR] Could not find resources\app.asar in the specified folder." -ForegroundColor Red
  exit 1
}

$targetExe = Join-Path $resolvedGame "SendMoreMen.exe"
$running = Get-Process -Name "SendMoreMen" -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $targetExe }
if ($running) {
  Write-Host "[ERROR] SendMoreMen.exe is currently running! Please close the game first." -ForegroundColor Red
  exit 1
}

Write-Host "Found game at: $resolvedGame" -ForegroundColor Cyan
$resDir = Join-Path $resolvedGame "resources"
$asarPath = Join-Path $resDir "app.asar"
$bakPath = Join-Path $resDir "app.asar.bak"
$modsDst = Join-Path $resolvedGame "mods"
$repoRoot = Split-Path -Parent $PSScriptRoot
$modsSrc = Join-Path $repoRoot "mods"

if ($Uninstall) {
  if (Test-Path $bakPath) {
    Copy-Item $bakPath $asarPath -Force
    Write-Host "[OK] Restored original vanilla app.asar from app.asar.bak." -ForegroundColor Green
  } else {
    Write-Host "[WARN] app.asar.bak not found. In Steam: Properties -> Installed Files -> Verify integrity of game files." -ForegroundColor Yellow
  }
  if (Test-Path $modsDst) {
    Remove-Item $modsDst -Recurse -Force
    Write-Host "[OK] Removed mods/ folder." -ForegroundColor Green
  }
  exit 0
}

$installed = [Text.Encoding]::UTF8.GetString([IO.File]::ReadAllBytes($asarPath))
if ($installed.Contains('cloneWars.registerArmies(')) {
  throw 'The Clone Wars mod is installed. Run its uninstall_mod.bat first, then install this mod.'
}

# Create untouched backup once
$isCurrentPatched = [System.Text.Encoding]::UTF8.GetString([System.IO.File]::ReadAllBytes($asarPath)).Contains('window.__smmMod={')
if (-not (Test-Path $bakPath)) {
  Write-Host "Creating original backup: app.asar.bak..."
  Copy-Item -Path $asarPath -Destination $bakPath -Force
} elseif (-not $isCurrentPatched) {
  Write-Host "Detected fresh/updated vanilla app.asar - refreshing app.asar.bak..." -ForegroundColor Yellow
  Copy-Item -Path $asarPath -Destination $bakPath -Force
} else {
  Write-Host "Using existing original backup: app.asar.bak"
}

function Get-Sha256Hex {
  param([byte[]]$Bytes, [int]$Offset, [int]$Count)
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    $hash = $sha.ComputeHash($Bytes, $Offset, $Count)
    return ([System.BitConverter]::ToString($hash)).Replace("-", "").ToLowerInvariant()
  } finally {
    $sha.Dispose()
  }
}

function Get-AsarIntegrity {
  param([byte[]]$Bytes)
  $blockSize = 4194304
  $fullHash = Get-Sha256Hex -Bytes $Bytes -Offset 0 -Count $Bytes.Length
  $blocks = New-Object System.Collections.Generic.List[string]
  if ($Bytes.Length -eq 0) {
    $blocks.Add($fullHash)
  } else {
    for ($i = 0; $i -lt $Bytes.Length; $i += $blockSize) {
      $len = [Math]::Min($blockSize, $Bytes.Length - $i)
      $blocks.Add((Get-Sha256Hex -Bytes $Bytes -Offset $i -Count $len))
    }
  }
  $blocksArr = [string[]]$blocks.ToArray()
  $d = New-Object 'System.Collections.Generic.Dictionary[string,object]'
  $d["algorithm"] = "SHA256"
  $d["hash"] = $fullHash
  $d["blockSize"] = $blockSize
  $d["blocks"] = $blocksArr
  return ,$d
}

function Patch-MainJs {
  param([string]$Text)
  $targetMime = "  '.jpg': 'image/jpeg',`n};"
  $replMime = "  '.jpg': 'image/jpeg',`n  '.css': 'text/css; charset=utf-8',`n  '.json': 'application/json; charset=utf-8',`n  '.png': 'image/png',`n};`nconst MODS_DIR = path.join(path.dirname(process.execPath), 'mods');"
  if (-not $Text.Contains($targetMime)) { throw "Could not locate MIME block in main.js" }
  $Text = $Text.Replace($targetMime, $replMime)

  $targetProto = "  protocol.handle('app', req => {`n    const u = new URL(req.url),"
  $replProto = "  protocol.handle('app', req => {`n    const u = new URL(req.url);`n    if (u.host === 'game' && u.pathname.startsWith('/mods/')) {`n      const rel = decodeURIComponent(u.pathname.slice('/mods/'.length));`n      const mf = path.normalize(path.join(MODS_DIR, rel));`n      if (!mf.startsWith(MODS_DIR + path.sep) || !fs.existsSync(mf) || !fs.statSync(mf).isFile())`n        return new Response('mod file not found', { status: 404 });`n      const body = fs.readFileSync(mf);`n      return new Response(body, { headers: { 'content-type': MIME[path.extname(mf).toLowerCase()] || 'application/octet-stream', 'content-length': String(body.length) } });`n    }`n    const"
  if (-not $Text.Contains($targetProto)) { throw "Could not locate protocol.handle('app') in main.js" }
  $Text = $Text.Replace($targetProto, $replProto)
  return $Text
}

function Find-NearSym {
  param([string]$Text, [string]$Anchor, [int]$Pre, [int]$Post, [string]$Pattern, [string]$Label)
  $pos = 0
  while ($true) {
    $idx = $Text.IndexOf($Anchor, $pos)
    if ($idx -lt 0) { break }
    $s = [Math]::Max(0, $idx - $Pre)
    $l = [Math]::Min($Pre + $Anchor.Length + $Post, $Text.Length - $s)
    $m = [regex]::Match($Text.Substring($s, $l), $Pattern)
    if ($m.Success) { return $m }
    $pos = $idx + $Anchor.Length
  }
  throw "The game was updated and this mod version does not fit it yet ($Label). Nothing was changed. Check GitHub for a mod update."
}

# The game renames its internals in every update, so each name is found by the shape of the code around it.
# Every pattern must match exactly once and captures the current name of the symbol.
$script:SymbolShapes = [ordered]@{
    'Pt' = '\[\.\.\.[A-Za-z0-9_$]+\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.mel\|\|(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\[(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.melee\]\|\|(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.fists\)'
    'Gt' = '(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\|\|(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.ranged\&\&(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\[(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.ranged\]\)\],(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=>\{'
    'Jt' = ',(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)\{(?<![A-Za-z0-9_$])const(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\[(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\];(?<![A-Za-z0-9_$])return(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])Object(?![A-Za-z0-9_$])\.as'
    'Uc' = ',(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)=>\{(?<![A-Za-z0-9_$])const(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\[(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\];(?<![A-Za-z0-9_$])if(?![A-Za-z0-9_$])\(!(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)(?<![A-Za-z0-9_$])return(?![A-Za-z0-9_$]);(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])'
    'jn' = '(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]);(?<![A-Za-z0-9_$])const(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])=\(\)=>(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\(\),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=\(\)=>(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\('
    'Jn_upper' = '\),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=\(\)=>(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\(\),(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])=\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)=>(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\+(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\(\)\*\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\-(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)'
    'wbe' = '\|\|0\)\+(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.supp\),(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.mor,"(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])"\),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])'
    'M3' = '\.spoken=([A-Za-z0-9_$]+)\(this,e\.lines,e\.priority\)'
    'ML' = '(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])const(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])of(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.x,(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.z,3,(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.team'
    'MO' = '5,0\)\}(?<![A-Za-z0-9_$])function(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)\{(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\('
    'sL' = '1\.5\};(?<![A-Za-z0-9_$])function(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)\{(?<![A-Za-z0-9_$])const(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.x\-(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.'
    'yhe' = '(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\&\&!(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.msl\&\&(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)\.length\);(?<![A-Za-z0-9_$])for(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])'
    'tS' = '(?<![A-Za-z0-9_$])plasma(?![A-Za-z0-9_$])>1,(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.D\):(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\[0\],(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\[1\],(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\[2\],(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)'
    'Ibe' = '(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.open\|\|!(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\[(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\.q\]\&\&"(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])"!==(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.q\)'
    'lee' = '\ (?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\(\)\{(?<![A-Za-z0-9_$])return(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\},(?<![A-Za-z0-9_$])get(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])music(?![A-Za-z0-9_$])\(\)\{(?<![A-Za-z0-9_$])return(?![A-Za-z0-9_$])'
    'Kb' = '(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.state,(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\?(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\.charge:(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\?(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.ready:(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])'
    'Hb' = '\?1:3\}(?<![A-Za-z0-9_$])function(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$]),(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\)\{(?<![A-Za-z0-9_$])const(?![A-Za-z0-9_$])\ '
    'tx' = ',40\]\);(?<![A-Za-z0-9_$])const(?![A-Za-z0-9_$])\ (?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])=(?<![A-Za-z0-9_$])([A-Za-z0-9_$]+)(?![A-Za-z0-9_$])\[(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.length\-1\];(?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\&\&\((?<![A-Za-z0-9_$])[A-Za-z0-9_$]{1,6}(?![A-Za-z0-9_$])\.'
    'FH' = '([A-Za-z0-9_$]+)\.bunkerhill=\{setup\(\)\{'
    'uRe' = '\},([A-Za-z0-9_$]+)=\{auto:\{thumb:"/9j/4AAQ'
    'JQe' = 'const ([A-Za-z0-9_$]+)=\{auto:\{d:[A-Za-z0-9_$]+\("THE GAME PICKS A FIELD'
    'aqe' = ',([A-Za-z0-9_$]+)=\{field:\["ancient medieval musket","open","m"\],hillfort:'
    'wI' = 'const ([A-Za-z0-9_$]+)=\[\];function [A-Za-z0-9_$]+\([A-Za-z0-9_$]+,[A-Za-z0-9_$]+,[A-Za-z0-9_$]+\)\{[A-Za-z0-9_$]+\.smokes\+\+'
    'PI' = 'const [A-Za-z0-9_$]+=\[\];function ([A-Za-z0-9_$]+)\([A-Za-z0-9_$]+,[A-Za-z0-9_$]+,[A-Za-z0-9_$]+\)\{[A-Za-z0-9_$]+\.smokes\+\+'
    'lA' = '([A-Za-z0-9_$]+)\.tricolore=\{field:"#2a3a8a"'
    'helmMap' = 'break;default:([A-Za-z0-9_$]+)\[[A-Za-z0-9_$]+\]&&\1\[[A-Za-z0-9_$]+\]\([^\)]+\)\}\}const \1=\{\},[A-Za-z0-9_$]+=\{\}'
    'bodyMap' = 'break;default:[A-Za-z0-9_$]+\[[A-Za-z0-9_$]+\]&&[A-Za-z0-9_$]+\[[A-Za-z0-9_$]+\]\([^\)]+\)\}\}const [A-Za-z0-9_$]+=\{\},([A-Za-z0-9_$]+)=\{\}'
}

function Find-Symbol {
  param([string]$Text, [string]$Key)
  $ms = [regex]::Matches($Text, $script:SymbolShapes[$Key])
  if ($ms.Count -ne 1) {
    throw "The game was updated and this mod version does not fit it yet (symbol $Key, found $($ms.Count) matches). Nothing was changed. Check GitHub for a mod update."
  }
  return $ms[0].Groups[1].Value
}

function Patch-IndexHtml {
  param([string]$Text)
  # 1. simulation step hook
  $mJit = Find-NearSym $Text '.on&&(' 35 10 '(\}finally\{)([A-Za-z0-9_$]+\(\),[A-Za-z0-9_$]+\.on&&\()' 'simulation step'
  $Text = $Text.Replace($mJit.Value, $mJit.Groups[1].Value + 'window.__smmOnStep&&window.__smmOnStep(e);' + $mJit.Groups[2].Value)

  # 2. window.__dbg.knobs anchor and the window.__smmMod bridge
  $mKnobs = Find-NearSym $Text 'window.__dbg.knobs={grade:' 0 80 '(window\.__dbg\.knobs=\{grade:[^}]+\};)' 'debug knobs'
  $endTarget = $mKnobs.Groups[1].Value

  $sym = New-Object System.Collections.Specialized.OrderedDictionary ([System.StringComparer]::Ordinal)
  $sym['Bb']  = (Find-NearSym $Text '=function(){const e=this.hFall' 60 30 'const [A-Za-z0-9_$]+=([A-Za-z0-9_$]+)\.prototype\.draw;\1\.prototype\.draw=function\(\)\{const e=this\.hFall' 'unit class').Groups[1].Value
  $sym['wt']  = (Find-NearSym $Text 'get armies(){return ' 0 25 'get armies\(\)\{return ([A-Za-z0-9_$]+)\}' 'armies').Groups[1].Value
  $sym['Sb']  = (Find-NearSym $Text 'get units(){return ' 0 25 'get units\(\)\{return ([A-Za-z0-9_$]+)\}' 'units').Groups[1].Value
  $sym['ub']  = (Find-NearSym $Text 'get army(){return ' 0 25 'get army\(\)\{return ([A-Za-z0-9_$]+)\}' 'sides').Groups[1].Value
  $sym['bX']  = (Find-NearSym $Text 'get battle(){return ' 0 25 'get battle\(\)\{return ([A-Za-z0-9_$]+)\}' 'battle state').Groups[1].Value
  $sym['She'] = (Find-NearSym $Text '={side:-1,' 25 60 'const ([A-Za-z0-9_$]+)=\{side:-1,(?:lessonPosture:!1,)?sides:\[\]' 'command state').Groups[1].Value
  $sym['md']  = (Find-NearSym $Text 'e.y=Math.max(e.y,' 0 30 'e\.y=Math\.max\(e\.y,([A-Za-z0-9_$]+)\(e\.x,e\.z\)\)' 'terrain height').Groups[1].Value
  $mEd = Find-NearSym $Text '=112,' 20 20 '([A-Za-z0-9_$]+)=112,([A-Za-z0-9_$]+)=70;' 'map bounds'
  $sym['Ed'] = $mEd.Groups[1].Value
  $sym['cd'] = $mEd.Groups[2].Value
  # Optional v2.0 auto-detected symbols (maps, musket carry poses, ball spawner, horse coats)
  try { $sym['maps'] = (Find-NearSym $Text '.field;' 20 10 'let [A-Za-z0-9_$]+=([A-Za-z0-9_$]+)\.field;' 'maps').Groups[1].Value } catch {}
  try { $sym['Ly'] = (Find-NearSym $Text '{shoulder:{a:-1.42' 20 10 'const ([A-Za-z0-9_$]+)=\{shoulder:\{a:-1\.42' 'musket poses').Groups[1].Value } catch {}
  try { $sym['spawnBall'] = (Find-NearSym $Text '"ball",o,r,s,' 20 5 '([A-Za-z0-9_$]+)\(t,"ball",o,r,s,' 'spawn ball').Groups[1].Value } catch {}
  try { $sym['horses'] = (Find-NearSym $Text '{palomino:[' 25 5 'Object\.assign\(([A-Za-z0-9_$]+),\{palomino:\[' 'horse palettes').Groups[1].Value } catch {}
  try { $sym['horseCoats'] = (Find-NearSym $Text '=["bay","chestnut","black"' 20 5 'const ([A-Za-z0-9_$]+)=\["bay","chestnut","black"' 'horse coats').Groups[1].Value } catch {}

  # v3.0 GFX pixel-art helpers (for authentic 1812 Russian kiwer, opolchenie cross cap, habit coat)
  try { $sym['gfxXs'] = (Find-NearSym $Text 'if(e.n>=Ys)return' 55 5 'function ([A-Za-z0-9_$]+)\(e,t,A,n,a,o,s\)\{if\(e\.n>=Ys\)return' 'gfxXs').Groups[1].Value } catch {}
  try { $sym['gfxQs'] = (Find-NearSym $Text '){if(e.n>=' 60 5 'function ([A-Za-z0-9_$]+)\(e,t,A,n,a,o,s,r\)\{if\(e\.n>=' 'gfxQs').Groups[1].Value } catch {}
  try {
    $mGfx = Find-NearSym $Text '$u.shakofr=' 0 260 '([A-Za-z0-9_$]+)\(t,n,t\+1,3\),A-4,3,1,r\),[A-Za-z0-9_$]+\(e,\1\(t,n,t,2\),A-7,2,2,a\(([A-Za-z0-9_$]+)\),!1\),[A-Za-z0-9_$]+\(e,t-3,A-9,6,1,a\("#3a3a3c"\),!1\),[A-Za-z0-9_$]+\(e,t-1,A-11,2,2,a\(([A-Za-z0-9_$]+)\(s,"#2a5a9a"\)\)\)' 'gfx helpers'
    $sym['gfxNZ'] = $mGfx.Groups[1].Value
    $sym['gfxAu'] = $mGfx.Groups[2].Value
    $sym['gfxSZ'] = $mGfx.Groups[3].Value
  } catch {}
  try { $sym['gfxShade'] = (Find-NearSym $Text 'function au(e,t)' 0 30 'function ([A-Za-z0-9_$]+)\(e,t\)' 'gfxShade').Groups[1].Value } catch {}

  # v3.0 Bespoke Historical Map Generator Environment (window.__smmMapEnv)
  $mapEnvSyms = New-Object System.Collections.Specialized.OrderedDictionary ([System.StringComparer]::Ordinal)
  try {
    $mM0 = Find-NearSym $Text '="m",' 20 70 'let [A-Za-z0-9_$]+="m",([A-Za-z0-9_$]+)=1,[A-Za-z0-9_$]+=320' 'mapDS'
    $mapEnvSyms['DS'] = $mM0.Groups[1].Value
    $mM1 = Find-NearSym $Text '1.3+.35*(n-1.6)' 10 120 'n=([A-Za-z0-9_$]+)\(n,1\.3\+\.35\*\(n-1\.6\),\.8\*a\),n=Math\.max\(n,\.45\+\.25\*([A-Za-z0-9_$]+)\(\.2\*e,\.2\*t\)\);const o=Math\.hypot\(\.78\*e,1\.25\*A\)\/DS;n\+=([A-Za-z0-9_$]+)\(52,150,o\)' 'mapNoise'
    $mapEnvSyms['so'] = $mM1.Groups[1].Value
    $mapEnvSyms['GS'] = $mM1.Groups[2].Value
    $mapEnvSyms['Mo'] = $mM1.Groups[3].Value
    $mM2 = Find-NearSym $Text 'FH.bunkerhill={setup(){' 0 280 'FH\.bunkerhill=\{setup\(\)\{([A-Za-z0-9_$]+)\(\);const e=([A-Za-z0-9_$]+)\(\),t=([A-Za-z0-9_$]+)\.cz,A=Math\.min\(e\+16,([A-Za-z0-9_$]+)-24\),n=t-8,a=\3\.fx=\{Hx:A,Hz:n,cz:t,rd:\{x:A,z:n,s:10\},river:t\+([A-Za-z0-9_$]+)-14' 'mapCore'
    $mapEnvSyms['JC'] = $mM2.Groups[1].Value
    $mapEnvSyms['zC'] = $mM2.Groups[2].Value
    $mapEnvSyms['xS'] = $mM2.Groups[3].Value
    $mapEnvSyms['kS'] = $mM2.Groups[4].Value
    $mapEnvSyms['US'] = $mM2.Groups[5].Value
    $mM3 = Find-NearSym $Text 'a.rf=[[A-8,n+46]' 0 240 '([A-Za-z0-9_$]+)\(A-30,t-US,A\+20,t\+US\);const o=a\.rd,s=o\.s;([A-Za-z0-9_$]+)\(\[\[o\.x-s,o\.z-s\].*?([A-Za-z0-9_$]+)\(e\[0\],e\[1\],t\[0\],t\[1\]' 'mapEarth'
    $mapEnvSyms['Wk'] = $mM3.Groups[1].Value
    $mapEnvSyms['qk'] = $mM3.Groups[2].Value
    $mapEnvSyms['Zk'] = $mM3.Groups[3].Value
    $mM4 = Find-NearSym $Text 't=xS.fx,A=t.rd' 0 500 'for\(let e=([A-Za-z0-9_$]+)\.length-1;e>=0;e--\)\{const n=\1\[e\];\(n\.z>t\.river-5.*?new ([A-Za-z0-9_$]+)\.PlaneGeometry\(n-A,40\)\.rotateX\(-Za\/2\),o=new \2\.Mesh\(a,([A-Za-z0-9_$]+)\.material\);o\.position\.set\(0,-\.02,t\.river\+19\),([A-Za-z0-9_$]+)\.add\(o\)\}const l=A\.s;([A-Za-z0-9_$]+)\(n,a\),([A-Za-z0-9_$]+)\(A\.x-l\+2\.5,A\.z-4,Za\).*?([A-Za-z0-9_$]+)\(e,t,Math\.abs\(e-A\.x\+l\)' 'mapProps'
    $mapEnvSyms['Sp'] = $mM4.Groups[1].Value
    $mapEnvSyms['THREE'] = $mM4.Groups[2].Value
    $mapEnvSyms['Tp'] = $mM4.Groups[3].Value
    $mapEnvSyms['hp'] = $mM4.Groups[4].Value
    $mapEnvSyms['Qk'] = $mM4.Groups[5].Value
    $mapEnvSyms['qC'] = $mM4.Groups[6].Value
    $mapEnvSyms['QC'] = $mM4.Groups[7].Value
    $mM5 = Find-NearSym $Text 'const i=e=>.7*Math.sin(.09*e)' 0 540 '([A-Za-z0-9_$]+)\(t\.Xw\+i\(A\),A,t\.Xw\+i\(a\),a,\.95,n\),([A-Za-z0-9_$]+)\(t\.Xw\+i\(A\),A,t\.Xw\+i\(a\),a,\.9,"stone"\).*?([A-Za-z0-9_$]+)\(t\.Xw\+i\(e\)\+\.8,e,Za,Math\.abs\(e-l\)\)' 'mapWalls'
    $mapEnvSyms['wk'] = $mM5.Groups[1].Value
    $mapEnvSyms['yk'] = $mM5.Groups[2].Value
    $mapEnvSyms['ZC'] = $mM5.Groups[3].Value
    $mM6 = Find-NearSym $Text 'FH.yorktown={' 120 120 'oD\(n,([A-Za-z0-9_$]+)\),oD\(a,([A-Za-z0-9_$]+)\),([A-Za-z0-9_$]+)\(o,([A-Za-z0-9_$]+)\),([A-Za-z0-9_$]+)\(s,([A-Za-z0-9_$]+)\),\3\(r,([A-Za-z0-9_$]+)\),\3\(i,([A-Za-z0-9_$]+)\)' 'mapMats1'
    $mapEnvSyms['Kk'] = $mM6.Groups[1].Value
    $mapEnvSyms['jk'] = $mM6.Groups[2].Value
    $mapEnvSyms['oD'] = $mM6.Groups[3].Value
    $mapEnvSyms['XH'] = $mM6.Groups[4].Value
    $mapEnvSyms['qH'] = $mM6.Groups[6].Value
    $mapEnvSyms['zk'] = $mM6.Groups[7].Value
    $mapEnvSyms['YD'] = $mM6.Groups[8].Value
    $mM7 = Find-NearSym $Text '3.2*e,n=h(A+7.8)+3.2*e;' 0 50 '([A-Za-z0-9_$]+)\(t,A,n,A\+7\.8,a,o\)' 'mapFence'
    $mapEnvSyms['Pk'] = $mM7.Groups[1].Value
    $mM8 = Find-NearSym $Text 'const d=6*l,h=6*c,T=1.18;' 40 40 '([A-Za-z0-9_$]+)\(o,s,r,i,l,c,n\);const d=6\*l,h=6\*c,T=1\.18;([A-Za-z0-9_$]+)\(e\+\(o-e\)\*T\+d' 'mapAbatis'
    $mapEnvSyms['fraise'] = $mM8.Groups[1].Value
    $mapEnvSyms['Xk'] = $mM8.Groups[2].Value
    $mapEnvSyms['AU'] = (Find-NearSym $Text 'Sp.splice(e,1)}AU(' 0 40 '([A-Za-z0-9_$]+)\(t,n,t\+6,n\+14,5,"white","tile"' 'mapBldg').Groups[1].Value
    $mM9 = Find-NearSym $Text 'wet:(e,t)=>t>xS.fx.river+1,ground' 0 240 'return ([A-Za-z0-9_$]+)\(e,t\)>\.2\?([A-Za-z0-9_$]+)\(([A-Za-z0-9_$]+),a,o\):t>s\.river-5\?\2\(t>s\.river\+1\?([A-Za-z0-9_$]+):([A-Za-z0-9_$]+),a,o\):Math\.abs\(e-s\.rd\.x\)<s\.rd\.s\+\.5&&Math\.abs\(t-s\.rd\.z\)<s\.rd\.s\+\.5\?\2\(([A-Za-z0-9_$]+),a,o\)' 'mapGnd1'
    $mapEnvSyms['Vk'] = $mM9.Groups[1].Value
    $mapEnvSyms['WH'] = $mM9.Groups[2].Value
    $mapEnvSyms['YH'] = $mM9.Groups[3].Value
    $mapEnvSyms['tL'] = $mM9.Groups[4].Value
    $mapEnvSyms['eL'] = $mM9.Groups[5].Value
    $mapEnvSyms['gk'] = $mM9.Groups[6].Value
    $mM10 = Find-NearSym $Text 'Math.abs(e-s.road-1.2*Math.sin(.04*t))' 0 120 'Math\.abs\(e-s\.road-1\.2\*Math\.sin\(\.04\*t\)\)<2\.2\+\.5\*a\?WH\(([A-Za-z0-9_$]+),a,o\):Math\.abs\(e-s\.wheat\.x\)<14&&Math\.abs\(t-s\.wheat\.z\)<11\?WH\(([A-Za-z0-9_$]+),a,o\)' 'mapGnd2'
    $mapEnvSyms['WD'] = $mM10.Groups[1].Value
    $mapEnvSyms['vk'] = $mM10.Groups[2].Value
    $mapEnvSyms['Fk'] = (Find-NearSym $Text 'Math.hypot(e-s.den.x,t-s.den.z)<10' 0 40 'WH\(([A-Za-z0-9_$]+),a,o\)' 'mapGnd3').Groups[1].Value
    $mapEnvSyms['ZH'] = (Find-NearSym $Text 't>s.wood.z0&&t<s.wood.z1' 0 40 'WH\(([A-Za-z0-9_$]+),a,o\)' 'mapGnd4').Groups[1].Value
  } catch {
    Write-Host "[WARN] Optional mapEnv symbol not matched: $_" -ForegroundColor Yellow
  }
  # PowerShell hashtables ignore case, but the game has both jn and Jn
  foreach ($k in $script:SymbolShapes.Keys) { $sym[($k -creplace '^Jn_upper$','Jn')] = Find-Symbol $Text $k }

  $getters = ($sym.Keys | ForEach-Object { "get $_(){return $($sym[$_])}" }) -join ','
  $mapEnvGetters = ($mapEnvSyms.Keys | ForEach-Object { "get $_(){return $($mapEnvSyms[$_])}" }) -join ','
  $bridge = $endTarget + "window.__smmMod={" + $getters + "};window.__smmMapEnv={" + $mapEnvGetters + "};" +
    "import('app://game/mods/loader.js').catch(err=>console.error('[SMM-ModLoader]',err));"
  $Text = $Text.Replace($endTarget, $bridge)
  Write-Host ("[OK] Auto-detected game symbols: " + (($sym.Keys | ForEach-Object { "$_=$($sym[$_])" }) -join ' ')) -ForegroundColor Green

  # 2b. Expose window.__smmRefreshArmies so custom factions (Russia 1812) appear in Custom Battle
  $mArmList = [regex]::Match($Text, '([A-Za-z0-9_$]+)=Object\.keys\(([A-Za-z0-9_$]+)\)\.filter\(([A-Za-z0-9_$]+)\),([A-Za-z0-9_$]+)=\["custom","ancient"')
  if ($mArmList.Success) {
    $lArr = $mArmList.Groups[1].Value
    $lDict = $mArmList.Groups[2].Value
    $lPred = $mArmList.Groups[3].Value
    $lEras = $mArmList.Groups[4].Value
    $armRepl = "${lArr}=Object.keys(${lDict}).filter(${lPred}),_smmRA=(window.__smmRefreshArmies=()=>{${lArr}.length=0;${lArr}.push(...Object.keys(${lDict}).filter(${lPred}))}),${lEras}=[`"custom`",`"ancient`""
    $Text = $Text.Replace($mArmList.Value, $armRepl)
    Write-Host "[OK] Hooked Custom Battle army list refresh ($lArr)" -ForegroundColor Green
  }

  # 2c. Direct canister shot & smoothbore round-shot/shell ballistics hooks
  $mCan = [regex]::Match($Text, 'for\(let ([A-Za-z0-9_$]+)=0;\1<26;\1\+\+\)\{const \1=([A-Za-z0-9_$]+)\+\.1\*([A-Za-z0-9_$]+)\(-1,1\),([A-Za-z0-9_$]+)=([A-Za-z0-9_$]+)\+\.035\*\3\(-1,1\)\+\.01')
  if ($mCan.Success) {
    $ci = $mCan.Groups[1].Value
    $ca = $mCan.Groups[2].Value
    $cr = $mCan.Groups[3].Value
    $cva = $mCan.Groups[4].Value
    $cvb = $mCan.Groups[5].Value
    $canRepl = "for(let ${ci}=0;${ci}<(window.__smmCanisterPellets||42);${ci}++){const ${ci}=${ca}+(window.__smmCanisterSpread||.14)*${cr}(-1,1),${cva}=${cvb}+(window.__smmCanisterVSpread||.035)*${cr}(-1,1)+.01"
    $Text = $Text.Replace($mCan.Value, $canRepl)
    Write-Host "[OK] Hooked brutal canister artillery loop" -ForegroundColor Green
  }
  $mVel = [regex]::Match($Text, 'let ([A-Za-z0-9_$]+)=([A-Za-z0-9_$]+)\.v\*\(([A-Za-z0-9_$]+)\?\.9:1\)\*([A-Za-z0-9_$]+)\(\.98,1\.02\)')
  if ($mVel.Success) {
    $vo = $mVel.Groups[1].Value; $va = $mVel.Groups[2].Value; $vs = $mVel.Groups[3].Value; $vr = $mVel.Groups[4].Value
    $velRepl = "let ${vo}=${va}.v*(${vs}?.9:1)*${vr}(1-(window.__smmCannonVelVar||.02),1+(window.__smmCannonVelVar||.02))"
    $Text = $Text.Replace($mVel.Value, $velRepl)
    Write-Host "[OK] Hooked smoothbore cannon velocity variance" -ForegroundColor Green
  }
  $mRnd = [regex]::Match($Text, 'const ([A-Za-z0-9_$]+)=([A-Za-z0-9_$]+)\+([A-Za-z0-9_$]+)\(-1,1\)\*\(([A-Za-z0-9_$]+)\?\.012:\.008\),([A-Za-z0-9_$]+)=Math\.cos\(([A-Za-z0-9_$]+)\)\*([A-Za-z0-9_$]+)')
  if ($mRnd.Success) {
    $rm = $mRnd.Groups[1].Value; $ru = $mRnd.Groups[2].Value; $rr = $mRnd.Groups[3].Value; $rs = $mRnd.Groups[4].Value; $rh = $mRnd.Groups[5].Value; $rg = $mRnd.Groups[6].Value; $ro = $mRnd.Groups[7].Value
    $rndRepl = "const ${rm}=${ru}+${rr}(-1,1)*(${rs}?(window.__smmShellSpread||.012):(window.__smmRoundSpread||.008)),${rh}=Math.cos(${rg})*${ro}"
    $Text = $Text.Replace($mRnd.Value, $rndRepl)
    Write-Host "[OK] Hooked smoothbore cannon & howitzer dispersion" -ForegroundColor Green
  }

  # 3. Fix vanilla Custom Battle bug where "off" (AI commands both sides) wasn't restored
  $cmdTarget = 'if(["A","B","both"].includes(e))return e'
  if ($Text.Contains($cmdTarget)) {
    $Text = $Text.Replace($cmdTarget, 'if(["A","B","both","off"].includes(e))return e')
  }
  return $Text
}

Write-Host "Patching app.asar from app.asar.bak..."
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$tmpAsar = "$asarPath.tmp"

$fsIn = [System.IO.File]::OpenRead($bakPath)
try {
  $br = New-Object System.IO.BinaryReader($fsIn)
  $p1Size = $br.ReadUInt32()
  $hdrSize = $br.ReadUInt32()
  $p2Size = $br.ReadUInt32()
  $jsonLen = $br.ReadUInt32()
  $hdrBytes = $br.ReadBytes([int]$jsonLen)
  $dataOffset = [int64](8 + $hdrSize)
  $hdrJson = $utf8NoBom.GetString($hdrBytes)

  Add-Type -AssemblyName System.Web.Extensions
  $jsSer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
  $jsSer.MaxJsonLength = 67108864
  $header = $jsSer.DeserializeObject($hdrJson)

  $chunks = New-Object System.Collections.Generic.List[byte[]]
  $script:curOffset = [int64]0

  function Rebuild-Node {
    param($Node, [string]$RelPath)
    $outFiles = New-Object 'System.Collections.Generic.Dictionary[string,object]'
    foreach ($key in $Node["files"].Keys) {
      $entry = $Node["files"][$key]
      $childRel = if ($RelPath) { "$RelPath/$key" } else { $key }
      if ($entry.ContainsKey("files")) {
        $outFiles[$key] = Rebuild-Node -Node $entry -RelPath $childRel
      } elseif ($entry.ContainsKey("unpacked") -and $entry["unpacked"]) {
        $outFiles[$key] = $entry
      } else {
        $origOff = [int64]$entry["offset"]
        $origSize = [int]$entry["size"]
        $fsIn.Position = $dataOffset + $origOff
        $raw = $br.ReadBytes($origSize)

        if ($childRel -eq "main.js") {
          $patched = Patch-MainJs -Text ($utf8NoBom.GetString($raw) -replace "`r`n", "`n")
          $raw = $utf8NoBom.GetBytes($patched)
          $integ = Get-AsarIntegrity -Bytes $raw
        } elseif ($childRel -eq "app/index.html") {
          $patched = Patch-IndexHtml -Text ($utf8NoBom.GetString($raw) -replace "`r`n", "`n")
          $raw = $utf8NoBom.GetBytes($patched)
          $integ = Get-AsarIntegrity -Bytes $raw
        } else {
          $integ = $entry["integrity"]
        }

        $chunks.Add($raw)
        $newEntry = New-Object 'System.Collections.Generic.Dictionary[string,object]'
        $newEntry["size"] = $raw.Length
        $newEntry["offset"] = [string]$script:curOffset
        $newEntry["integrity"] = $integ
        $outFiles[$key] = $newEntry
        $script:curOffset += $raw.Length
      }
    }
    $res = New-Object 'System.Collections.Generic.Dictionary[string,object]'
    $res["files"] = $outFiles
    return ,$res
  }

  $newHeader = Rebuild-Node -Node $header -RelPath ""
  $newJsonStr = ConvertTo-Json -InputObject $newHeader -Depth 100 -Compress
  $newJsonBytes = $utf8NoBom.GetBytes($newJsonStr)
  $jLen = $newJsonBytes.Length
  $paddedLen = ($jLen + 3) -band (-bnot 3)
  $padCount = $paddedLen - $jLen

  $fsOut = [System.IO.File]::Create($tmpAsar)
  try {
    $bw = New-Object System.IO.BinaryWriter($fsOut)
    $bw.Write([uint32]4)
    $bw.Write([uint32](4 + 4 + $paddedLen))
    $bw.Write([uint32](4 + $paddedLen))
    $bw.Write([uint32]$jLen)
    $bw.Write($newJsonBytes)
    if ($padCount -gt 0) {
      $bw.Write((New-Object byte[] $padCount))
    }
    foreach ($c in $chunks) {
      $bw.Write($c)
    }
    $bw.Flush()
  } finally {
    $fsOut.Dispose()
  }
} finally {
  $fsIn.Dispose()
}

Move-Item $tmpAsar $asarPath -Force
Write-Host "[OK] Patched app.asar successfully!" -ForegroundColor Green

if (Test-Path $modsDst) { Remove-Item $modsDst -Recurse -Force }
Copy-Item $modsSrc $modsDst -Recurse -Force
Write-Host "[OK] Installed mods/ to $modsDst" -ForegroundColor Green
Write-Host "Done! Launch SEND MORE MEN from Steam. Press F9 or Alt+N in Napoleonic battles for the v3.0 (1812) menu." -ForegroundColor Cyan
