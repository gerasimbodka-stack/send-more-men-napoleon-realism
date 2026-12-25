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
  # PowerShell hashtables ignore case, but the game has both jn and Jn
  foreach ($k in $script:SymbolShapes.Keys) { $sym[($k -creplace '^Jn_upper$','Jn')] = Find-Symbol $Text $k }

  $getters = ($sym.Keys | ForEach-Object { "get $_(){return $($sym[$_])}" }) -join ','
  $bridge = $endTarget + "window.__smmMod={" + $getters + "};" +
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

  # 2c. Direct canister shot power hook (more pellets & wider brutal spread)
  $mCan = [regex]::Match($Text, 'for\(let ([A-Za-z0-9_$]+)=0;\1<26;\1\+\+\)\{const \1=([A-Za-z0-9_$]+)\+\.1\*([A-Za-z0-9_$]+)\(-1,1\)')
  if ($mCan.Success) {
    $ci = $mCan.Groups[1].Value
    $ca = $mCan.Groups[2].Value
    $cr = $mCan.Groups[3].Value
    $canRepl = "for(let ${ci}=0;${ci}<(window.__smmCanisterPellets||42);${ci}++){const ${ci}=${ca}+(window.__smmCanisterSpread||.14)*${cr}(-1,1)"
    $Text = $Text.Replace($mCan.Value, $canRepl)
    Write-Host "[OK] Hooked brutal canister artillery loop" -ForegroundColor Green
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
Write-Host "Done! Launch SEND MORE MEN from Steam. Press F9 or Alt+N in Napoleonic battles for the v2.0 (1812) menu." -ForegroundColor Cyan
