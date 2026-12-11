// Napoleonic Realism Overhaul — Custom Tactical HUD & High-Res Cartographic Minimap
import { cfg, saveConfig, resetConfig, isNapoleonicBattle } from './config.js';
import { POSTURE, tacState, setPlayerGroupPosture } from './formations_tactics.js';
import { bpState } from './blackpowder_morale.js';

const POSTURE_RU = {
  [POSTURE.AUTO]: 'Авто',
  [POSTURE.COLUMN]: 'Колонна',
  [POSTURE.LINE]: 'Линия',
  [POSTURE.SQUARE]: 'КАРЕ',
  [POSTURE.CHARGE]: 'ШТЫКОВАЯ!',
  [POSTURE.SKIRMISH]: 'Стрелки',
};

const WEATHER_RU = {
  none: 'Ясно (сухой порох)',
  rain: 'Дождь (осечки + замедл.)',
  storm: 'Ливень (частые осечки!)',
  snow: 'Снег (сырой порох)',
  fog: 'Туман',
};

const WEATHER_BADGE = {
  none: '☀ Ясно',
  rain: '🌧 Дождь',
  storm: '⛈ Ливень',
  snow: '❄ Снег',
  fog: '🌫 Туман',
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function teamColor(M, teamIdx) {
  const ub = M.ub || [];
  const A = ub[teamIdx];
  const raw = A && A.D && A.D.hud && A.D.hud.length === 7 ? A.D.hud : null;
  if (raw) return raw;
  return teamIdx === 0 ? '#5b92ff' : teamIdx === 1 ? '#e85b4c' : '#e0b84c';
}

export function initHud(M) {
  const style = document.createElement('style');
  style.id = 'nap-hud-styles';
  style.textContent = `
    /* Hide blurry low-res vanilla minimap when custom HUD is active */
    body.nap-custom-hud.gamehud #minimap {
      display: none !important;
    }

    /* Keep vanilla bottom panels crisp (no backdrop blur artifacts) */
    body.nap-custom-hud #hudb .hpnl,
    body.nap-custom-hud #hudtop,
    body.nap-custom-hud #hudtr {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }

    /* Top-left Command Strip & Drawer (never overlaps minimap) */
    #nap-hud-root {
      position: fixed;
      left: 12px;
      top: 12px;
      z-index: 9500;
      font-family: Georgia, "Times New Roman", serif;
      color: #f3e8cf;
      pointer-events: none;
      user-select: none;
      font-size: 12px;
    }
    #nap-hud-root * { box-sizing: border-box; }

    .nap-topbar {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      pointer-events: auto;
    }
    .nap-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #12161f;
      border: 1px solid #b8944a;
      border-radius: 5px;
      padding: 5px 10px;
      cursor: pointer;
      color: #f3d78a;
      font-weight: bold;
      letter-spacing: 0.4px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.65);
    }
    .nap-pill:hover { background: #1d2332; border-color: #e2be6e; }

    .nap-status-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: #10141c;
      border: 1px solid rgba(184,148,74,0.55);
      border-radius: 5px;
      padding: 4px 9px;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 11px;
      color: #e6dcc2;
      box-shadow: 0 2px 8px rgba(0,0,0,0.55);
    }

    .nap-panel {
      pointer-events: auto;
      width: 344px;
      max-height: calc(100vh - 250px);
      overflow-y: auto;
      background: #10141d;
      border: 1px solid #b8944a;
      border-radius: 6px;
      padding: 10px 12px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.75);
      margin-top: 6px;
    }
    .nap-hdr {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid rgba(184,148,74,0.35);
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .nap-title { font-weight: bold; color: #f3d78a; font-size: 13px; letter-spacing: 0.5px; }
    .nap-btn-xs {
      background: #1c2230;
      border: 1px solid rgba(184,148,74,0.5);
      color: #e8dcc0;
      border-radius: 4px;
      padding: 2px 7px;
      cursor: pointer;
      font-size: 11px;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .nap-btn-xs:hover { background: #362e1e; border-color: #f3d78a; }
    .nap-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 4px 0;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 11px;
    }
    .nap-team-box {
      background: #161b26;
      border-left: 3px solid #6a8ad8;
      padding: 6px 8px;
      margin-bottom: 6px;
      border-radius: 0 4px 4px 0;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 11px;
    }
    .nap-mor-track {
      height: 4px;
      background: #090b10;
      border-radius: 2px;
      margin-top: 4px;
      overflow: hidden;
    }
    .nap-mor-fill {
      height: 100%;
      transition: width 0.25s ease;
    }
    .nap-orders {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 5px;
      margin-top: 8px;
    }
    .nap-ord-btn {
      background: #232a3a;
      border: 1px solid rgba(184,148,74,0.55);
      color: #f4ead2;
      border-radius: 4px;
      padding: 5px 4px;
      cursor: pointer;
      font-size: 11px;
      font-family: system-ui, -apple-system, sans-serif;
      font-weight: 600;
      text-align: center;
    }
    .nap-ord-btn:hover { border-color: #f3d78a; background: #3f3520; }
    .nap-ord-btn.danger { border-color: #c94a38; color: #ffd4cc; background: #351a18; }
    .nap-ord-btn.danger:hover { background: #5a221d; }
    .nap-settings {
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid rgba(184,148,74,0.3);
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 11px;
    }
    .nap-chk {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 4px 0;
      cursor: pointer;
    }

    /* Crisp High-DPI Custom Tactical Minimap (fits #hudmm, zero buttons on top of canvas) */
    #nap-minimap-wrap {
      position: fixed;
      left: 16px;
      bottom: 16px;
      width: 248px;
      height: 174px;
      z-index: 9400;
      display: none;
      flex-direction: column;
      background: #0c0f16;
      border: 1px solid #b8944a;
      border-radius: 4px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.75);
      overflow: hidden;
      user-select: none;
      pointer-events: auto;
    }
    #nap-minimap-wrap.expanded {
      width: 480px;
      height: 320px;
      z-index: 9600;
      box-shadow: 0 10px 34px rgba(0,0,0,0.88);
    }
    .nap-mm-hdr {
      flex: none;
      height: 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 6px;
      background: #151a24;
      border-bottom: 1px solid rgba(184,148,74,0.45);
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.6px;
      color: #e5c678;
    }
    .nap-mm-btn {
      background: transparent;
      border: 1px solid rgba(184,148,74,0.4);
      color: #e5c678;
      border-radius: 3px;
      padding: 0 5px;
      height: 15px;
      line-height: 13px;
      font-size: 10px;
      cursor: pointer;
    }
    .nap-mm-btn:hover { background: rgba(184,148,74,0.25); }
    #nap-mm-canvas {
      flex: 1 1 auto;
      width: 100%;
      height: 100%;
      display: block;
      cursor: crosshair;
      background: #141914;
    }
  `;
  document.head.appendChild(style);

  // ── Top-left Command HUD ───────────────────────────────────────────────────
  const root = document.createElement('div');
  root.id = 'nap-hud-root';
  document.body.appendChild(root);

  let expanded = false;
  let showSettings = false;
  let mapExpanded = false;

  const topbar = document.createElement('div');
  topbar.className = 'nap-topbar';

  const pill = document.createElement('button');
  pill.className = 'nap-pill';
  pill.type = 'button';
  pill.textContent = '⚔ НАПОЛЕОН [F9]';
  pill.onclick = e => {
    e.stopPropagation();
    expanded = !expanded;
    render();
  };

  const statusChip = document.createElement('div');
  statusChip.className = 'nap-status-chip';
  statusChip.style.display = 'none';

  topbar.appendChild(pill);
  topbar.appendChild(statusChip);

  const panel = document.createElement('div');
  panel.className = 'nap-panel';
  panel.style.display = 'none';
  panel.addEventListener('pointerdown', e => e.stopPropagation());

  root.appendChild(topbar);
  root.appendChild(panel);

  // ── Bottom-left Crisp Tactical Minimap ─────────────────────────────────────
  const mmWrap = document.createElement('div');
  mmWrap.id = 'nap-minimap-wrap';
  mmWrap.innerHTML = `
    <div class="nap-mm-hdr">
      <span>ТАКТИЧЕСКАЯ КАРТА</span>
      <button class="nap-mm-btn" type="button" title="Увеличить карту [M]">⛶</button>
    </div>
    <canvas id="nap-mm-canvas"></canvas>
  `;
  document.body.appendChild(mmWrap);

  const mmExpandBtn = mmWrap.querySelector('.nap-mm-btn');
  const mmCanvas = mmWrap.querySelector('#nap-mm-canvas');
  const mmCtx = mmCanvas.getContext('2d');

  mmExpandBtn.onclick = e => {
    e.stopPropagation();
    mapExpanded = !mapExpanded;
    mmWrap.classList.toggle('expanded', mapExpanded);
    mmExpandBtn.textContent = mapExpanded ? '🗕' : '⛶';
    terrainCacheKey = ''; // Force crisp re-render at new resolution
  };

  for (const ev of ['click', 'dblclick', 'contextmenu']) {
    mmWrap.addEventListener(ev, e => {
      e.stopPropagation();
      e.preventDefault();
    });
  }

  let mmDragging = false;
  function panCameraFromMap(e) {
    const dbg = window.__dbg;
    const cam = dbg && dbg.cam;
    const ter = dbg && dbg.ter;
    const Ed = M.Ed || 112;
    const cd = M.cd || 70;
    const cz = ter && Number.isFinite(ter.cz) ? ter.cz : 0;
    if (!cam) return;

    const rect = mmCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const nz = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    cam.follow = null;
    cam.mx = nx * Ed * 2 - Ed;
    cam.mz = cz - cd + nz * cd * 2;
  }

  mmCanvas.addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (e.button === 0) {
      mmDragging = true;
      try { mmCanvas.setPointerCapture(e.pointerId); } catch (_) {}
      panCameraFromMap(e);
    }
  });
  mmCanvas.addEventListener('pointermove', e => {
    if (mmDragging) {
      e.stopPropagation();
      panCameraFromMap(e);
    }
  });
  mmCanvas.addEventListener('pointerup', e => {
    e.stopPropagation();
    mmDragging = false;
  });

  // ── Cached Hillshaded Terrain Base ─────────────────────────────────────────
  let terrainCacheKey = '';
  let terrainCanvas = null;

  function buildTerrainBase(w, h) {
    const dbg = window.__dbg || {};
    const ter = dbg.ter || {};
    const Ed = M.Ed || 112;
    const cd = M.cd || 70;
    const cz = Number.isFinite(ter.cz) ? ter.cz : 0;
    const md = typeof M.md === 'function' ? M.md : () => 0;
    const walls = dbg.walls || [];
    const trees = dbg.trees || [];
    const covers = dbg.covers || [];

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;

    // Sample heightfield at (w+1) x (h+1) for smooth hillshade + contours
    const cols = w + 1;
    const rows = h + 1;
    const heights = new Float32Array(cols * rows);
    let minH = Infinity;
    let maxH = -Infinity;
    for (let y = 0; y < rows; y++) {
      const wz = cz - cd + (y / h) * (cd * 2);
      for (let x = 0; x < cols; x++) {
        const wx = -Ed + (x / w) * (Ed * 2);
        const hv = md(wx, wz) || 0;
        heights[y * cols + x] = hv;
        if (hv < minH) minH = hv;
        if (hv > maxH) maxH = hv;
      }
    }

    const hSpan = Math.max(1, maxH - minH);
    const dxStep = (Ed * 2) / w;
    const dzStep = (cd * 2) / h;

    // Biome-aware base color
    const biome = String(ter.biome || ter.name || '').toLowerCase();
    const isSnow = biome.includes('snow') || biome.includes('winter') || biome.includes('ice');
    const isDesert = biome.includes('sand') || biome.includes('desert') || biome.includes('arid');

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i00 = y * cols + x;
        const hC = heights[i00];
        const hR = heights[i00 + 1];
        const hD = heights[i00 + cols];

        const sx = (hR - hC) / dxStep;
        const sz = (hD - hC) / dzStep;
        // NW sun light vector (-0.65, 0.72, -0.55)
        const nx = -sx;
        const ny = 1.0;
        const nz = -sz;
        const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        const shade = clamp((nx * -0.58 + ny * 0.72 + nz * -0.52) * invLen, 0.38, 1.15);

        const normH = (hC - minH) / hSpan;
        let r, g, b;
        if (isSnow) {
          r = 165 + normH * 45;
          g = 176 + normH * 42;
          b = 188 + normH * 38;
        } else if (isDesert) {
          r = 148 + normH * 42;
          g = 128 + normH * 34;
          b = 88 + normH * 24;
        } else {
          // Rich Napoleonic cartographic olive-emerald terrain
          r = 58 + normH * 48;
          g = 78 + normH * 42;
          b = 48 + normH * 24;
        }

        // Subtle topographic contour lines every 2.2m
        const contourDist = Math.abs(((hC % 2.2) + 2.2) % 2.2);
        const isContour = contourDist < 0.12 && hSpan > 2.5;
        const cMul = isContour ? 0.84 : 1.0;

        const p = 4 * (y * w + x);
        data[p] = clamp((r * shade * cMul) | 0, 0, 255);
        data[p + 1] = clamp((g * shade * cMul) | 0, 0, 255);
        data[p + 2] = clamp((b * shade * cMul) | 0, 0, 255);
        data[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const sx = w / (2 * Ed);
    const sz = h / (2 * cd);

    // Subtle tactical grid
    ctx.strokeStyle = 'rgba(255, 245, 215, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = 1; gx < 4; gx++) {
      const px = Math.round((w * gx) / 4) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
    }
    for (let gz = 1; gz < 4; gz++) {
      const py = Math.round((h * gz) / 4) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
    }
    ctx.stroke();

    // Trees / forest canopy
    if (trees && trees.length) {
      for (const tr of trees) {
        if (!tr) continue;
        const tx = (tr.x + Ed) * sx;
        const tz = (tr.z - cz + cd) * sz;
        const rad = clamp((tr.r || 2.5) * sx * 0.9, 2.2, 8);
        ctx.fillStyle = 'rgba(24, 54, 26, 0.72)';
        ctx.beginPath();
        ctx.arc(tx, tz, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(84, 130, 68, 0.45)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // Cover rocks/obstacles
    if (covers && covers.length) {
      ctx.fillStyle = 'rgba(115, 112, 102, 0.75)';
      for (const cv of covers) {
        if (!cv || cv.x == null || cv.z == null) continue;
        const cx = (cv.x + Ed) * sx;
        const czp = (cv.z - cz + cd) * sz;
        ctx.fillRect(cx - 1.5, czp - 1.5, 3, 3);
      }
    }

    // Walls & fortifications
    if (walls && walls.length) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(12, 12, 10, 0.9)';
      ctx.lineWidth = Math.max(2.5, w / 160);
      ctx.beginPath();
      for (const wl of walls) {
        ctx.moveTo((wl.x1 + Ed) * sx, (wl.z1 - cz + cd) * sz);
        ctx.lineTo((wl.x2 + Ed) * sx, (wl.z2 - cz + cd) * sz);
      }
      ctx.stroke();

      ctx.strokeStyle = '#c8b896';
      ctx.lineWidth = Math.max(1.2, w / 280);
      ctx.beginPath();
      for (const wl of walls) {
        ctx.moveTo((wl.x1 + Ed) * sx, (wl.z1 - cz + cd) * sz);
        ctx.lineTo((wl.x2 + Ed) * sx, (wl.z2 - cz + cd) * sz);
      }
      ctx.stroke();
    }

    return off;
  }

  function renderMinimapFrame() {
    requestAnimationFrame(renderMinimapFrame);

    const isGameHud = document.body.classList.contains('gamehud');
    const hiddenMode =
      document.body.classList.contains('cinema') ||
      document.body.classList.contains('titling') ||
      document.body.classList.contains('menuover') ||
      document.body.classList.contains('mapmaking');
    const inPhase = M.bX && (M.bX.phase === 'fight' || M.bX.phase === 'deploy');
    const showCustomMap = cfg.hudEnabled && isGameHud && !hiddenMode && inPhase;

    document.body.classList.toggle('nap-custom-hud', !!cfg.hudEnabled);
    mmWrap.style.display = showCustomMap ? 'flex' : 'none';
    if (!showCustomMap) return;

    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    const cssW = mmCanvas.clientWidth || 246;
    const cssH = mmCanvas.clientHeight || 152;
    const bw = Math.round(cssW * dpr);
    const bh = Math.round(cssH * dpr);
    if (mmCanvas.width !== bw || mmCanvas.height !== bh) {
      mmCanvas.width = bw;
      mmCanvas.height = bh;
    }

    const dbg = window.__dbg || {};
    const ter = dbg.ter || {};
    const Ed = M.Ed || 112;
    const cd = M.cd || 70;
    const cz = Number.isFinite(ter.cz) ? ter.cz : 0;
    const walls = dbg.walls || [];
    const trees = dbg.trees || [];
    const key = `${M.bX ? M.bX.n : 0}|${Ed}|${cd}|${walls.length}|${trees.length}|${bw}x${bh}`;

    if (terrainCacheKey !== key || !terrainCanvas) {
      terrainCacheKey = key;
      terrainCanvas = buildTerrainBase(bw, bh);
    }

    mmCtx.setTransform(1, 0, 0, 1, 0, 0);
    mmCtx.drawImage(terrainCanvas, 0, 0);

    const sx = bw / (2 * Ed);
    const sz = bh / (2 * cd);
    const unitScale = clamp(bw / 340, 0.85, 1.7);

    // Selected units lookup
    const selSet = new Set();
    if (M.She && M.She.sel) {
      for (const g of M.She.sel) {
        if (g && g.units) {
          for (const u of g.units) selSet.add(u);
        }
      }
    }

    // Subtle powder smoke haze on map if active
    if (bpState.smokeLevel > 8 && M.Sb) {
      mmCtx.fillStyle = `rgba(225, 222, 210, ${clamp(bpState.smokeLevel * 0.0014, 0.04, 0.16)})`;
      for (let i = 0; i < M.Sb.length; i += 5) {
        const u = M.Sb[i];
        if (!u || !u.alive || u.gone || !u.gun) continue;
        if ((u.reload || 0) > 0.3) {
          const px = (u.x + Ed) * sx;
          const pz = (u.z - cz + cd) * sz;
          mmCtx.beginPath();
          mmCtx.arc(px, pz, 7 * unitScale, 0, Math.PI * 2);
          mmCtx.fill();
        }
      }
    }

    // Artillery markers
    const arty = dbg.arty || M.Sx || [];
    for (const ar of arty) {
      if (!ar || ar.hp <= 0) continue;
      const ax = (ar.x + Ed) * sx;
      const az = (ar.z - cz + cd) * sz;
      const col = teamColor(M, ar.team);
      mmCtx.fillStyle = '#090b0f';
      mmCtx.fillRect(ax - 3.5 * unitScale, az - 2.5 * unitScale, 7 * unitScale, 5 * unitScale);
      mmCtx.fillStyle = col;
      mmCtx.fillRect(ax - 2.5 * unitScale, az - 1.5 * unitScale, 5 * unitScale, 3 * unitScale);
    }

    // Live unit markers
    const units = M.Sb || [];
    for (const u of units) {
      if (!u || !u.alive || u.gone) continue;
      const px = (u.x + Ed) * sx;
      const pz = (u.z - cz + cd) * sz;
      const col = teamColor(M, u.team);
      const isRouting = u.morS === 'broken' || u.morS === 'fled';
      const isCav = !!(u.T && u.T.mount);
      const isLeader = !!(u.banner || (u.G && u.G.officer));
      const isSel = selSet.has(u);

      mmCtx.save();
      mmCtx.translate(px, pz);
      if (isRouting) mmCtx.globalAlpha = 0.42;

      if (isSel) {
        mmCtx.strokeStyle = '#ffd85e';
        mmCtx.lineWidth = 1.4 * unitScale;
        mmCtx.beginPath();
        mmCtx.arc(0, 0, 4.2 * unitScale, 0, Math.PI * 2);
        mmCtx.stroke();
      }

      if (isCav) {
        const r = 2.7 * unitScale;
        mmCtx.beginPath();
        mmCtx.moveTo(0, -r);
        mmCtx.lineTo(r, 0);
        mmCtx.lineTo(0, r);
        mmCtx.lineTo(-r, 0);
        mmCtx.closePath();
        mmCtx.fillStyle = col;
        mmCtx.fill();
        mmCtx.lineWidth = 0.9 * unitScale;
        mmCtx.strokeStyle = '#06080c';
        mmCtx.stroke();
      } else {
        const uw = (isLeader ? 4.4 : 3.4) * unitScale;
        const uh = (isLeader ? 4.4 : 2.6) * unitScale;
        mmCtx.rotate(-(u.face || 0));
        mmCtx.fillStyle = '#06080c';
        mmCtx.fillRect(-uw * 0.5 - 0.8, -uh * 0.5 - 0.8, uw + 1.6, uh + 1.6);
        mmCtx.fillStyle = isLeader ? '#f6d466' : col;
        mmCtx.fillRect(-uw * 0.5, -uh * 0.5, uw, uh);
      }
      mmCtx.restore();
    }

    // Camera viewport cone & target reticle
    const cam = dbg.cam;
    if (cam && Number.isFinite(cam.mx) && Number.isFinite(cam.mz)) {
      const cx = (cam.mx + Ed) * sx;
      const czp = (cam.mz - cz + cd) * sz;
      const dist = clamp(cam.dist || 40, 12, 160);
      const halfW = dist * 0.45 * sx;
      const halfH = dist * 0.32 * sz;
      const yaw = cam.yaw || 0;

      mmCtx.save();
      mmCtx.translate(cx, czp);
      mmCtx.rotate(-yaw);
      mmCtx.strokeStyle = 'rgba(248, 232, 176, 0.92)';
      mmCtx.lineWidth = 1.4 * unitScale;
      mmCtx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2);

      // Center crosshair pip
      mmCtx.fillStyle = 'rgba(248, 232, 176, 0.95)';
      mmCtx.fillRect(-1.5 * unitScale, -1.5 * unitScale, 3 * unitScale, 3 * unitScale);
      mmCtx.restore();
    }
  }

  requestAnimationFrame(renderMinimapFrame);

  // ── Settings & Panel Render ────────────────────────────────────────────────
  function renderSettingsHtml() {
    const items = [
      ['enabled', 'Мод включён (глобально)'],
      ['hudEnabled', 'Кастомный HUD и тактическая карта'],
      ['bayonetOverhaul', 'Штыковой бой, фехтование и шок'],
      ['formationsAndTactics', 'Тактики: Колонна / Линия / Каре / Застрельщики'],
      ['blackPowderAndWeather', 'Дым пороха, загрязнение и осечки в дождь'],
      ['moraleAndCommand', 'Аура офицеров, потеря знамён и мораль'],
      ['cavalryOverhaul', 'Кавалерия (пики/кирасы) и урон по каре'],
    ];
    return `
      <div class="nap-settings">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <b style="color:#f3d78a;">Модули реализма</b>
          <button class="nap-btn-xs" data-act="reset">Сброс</button>
        </div>
        ${items
          .map(
            ([k, label]) => `
          <label class="nap-chk">
            <input type="checkbox" data-cfg="${k}" ${cfg[k] ? 'checked' : ''} />
            <span>${label}</span>
          </label>`,
          )
          .join('')}
      </div>
    `;
  }

  function render() {
    const inBattle = M.bX && (M.bX.phase === 'fight' || M.bX.phase === 'deploy');
    const nap = inBattle && isNapoleonicBattle(M);
    const hiddenScreen =
      document.body.classList.contains('cinema') ||
      document.body.classList.contains('titling') ||
      document.body.classList.contains('menuover');

    if (hiddenScreen && !expanded) {
      root.style.display = 'none';
      return;
    }

    root.style.display = nap || expanded ? 'block' : 'none';
    if (!cfg.hudEnabled && !expanded) {
      root.style.display = 'none';
      return;
    }

    // Compact top-left live status chip
    if (nap && !expanded) {
      const ub = M.ub || [];
      const wBadge = WEATHER_BADGE[bpState.weatherKind] || bpState.weatherKind;
      const teamChips = ub
        .map(A => {
          if (!A) return '';
          const ts = tacState.teams[A.team];
          if (!ts) return '';
          const col = teamColor(M, A.team);
          const pName = POSTURE_RU[ts.posture] || ts.posture;
          return `<span style="color:${col};font-weight:700;">●</span> ${pName}`;
        })
        .filter(Boolean)
        .join(' <span style="opacity:0.4">|</span> ');

      statusChip.innerHTML = `${wBadge} · Дым ${bpState.smokeLevel}%${teamChips ? ` <span style="opacity:0.4">|</span> ${teamChips}` : ''}`;
      statusChip.style.display = 'inline-flex';
    } else {
      statusChip.style.display = 'none';
    }

    panel.style.display = expanded ? 'block' : 'none';
    if (!expanded) return;

    const ub = M.ub || [];
    const teamsHtml = ub
      .map(A => {
        if (!A) return '';
        const ts = tacState.teams[A.team];
        if (!ts) return '';
        const color = teamColor(M, A.team);
        const name = (A.D && (A.D.short || A.D.name)) || `Side ${A.team + 1}`;
        const pName = POSTURE_RU[ts.posture] || ts.posture;
        const c = ts.counts || {};
        const mor = clamp(Number(ts.avgMorale) || 0, 0, 100);
        const morColor = mor > 65 ? '#58c97a' : mor > 38 ? '#e5b94c' : '#e05848';
        return `
          <div class="nap-team-box" style="border-left-color:${color}">
            <div style="display:flex;justify-content:space-between;">
              <b>${name}</b>
              <span style="color:#f3d78a;font-weight:600;">${pName}</span>
            </div>
            <div style="color:#b8c0ce;margin-top:2px;">
              Линия: ${c.line || 0} · Кол: ${c.column || 0} · Каре: ${c.square || 0} · Стр: ${c.skirmish || 0}
            </div>
            <div style="color:#9ba6b8;margin-top:1px;">
              Мораль: ${ts.avgMorale ?? '-'}% · Офицеры: ${ts.officerCount || 0} · Знамёна: ${ts.standardCount || 0}
            </div>
            <div class="nap-mor-track"><div class="nap-mor-fill" style="width:${mor}%;background:${morColor};"></div></div>
          </div>
        `;
      })
      .join('');

    const weatherText = WEATHER_RU[bpState.weatherKind] || bpState.weatherKind;
    const canCommand = M.She && M.She.sides && M.She.sides.length > 0 && M.bX && M.bX.phase === 'fight';

    panel.innerHTML = `
      <div class="nap-hdr">
        <span class="nap-title">НАПОЛЕОНОВСКИЙ ШТАБ</span>
        <div style="display:flex;gap:4px;">
          <button class="nap-btn-xs" data-act="toggle-cfg">${showSettings ? 'Тактика' : 'Настройки'}</button>
          <button class="nap-btn-xs" data-act="close">✕</button>
        </div>
      </div>
      <div class="nap-row">
        <span>Погода: <b>${weatherText}</b></span>
        <span>Дым: <b>${bpState.smokeLevel}%</b></span>
      </div>
      ${teamsHtml || '<div style="color:#9ba6b8;font-size:11px;margin:6px 0;">Запустите битву с армиями наполеоновской эпохи (Франция, Британия 1815, Пруссия 1813).</div>'}
      ${
        canCommand
          ? `
        <div style="font-size:11px;color:#d6cba8;margin-top:6px;">Приказ отряду (или всей армии):</div>
        <div class="nap-orders">
          <button class="nap-ord-btn" data-ord="${POSTURE.LINE}">Линия</button>
          <button class="nap-ord-btn" data-ord="${POSTURE.COLUMN}">Колонна</button>
          <button class="nap-ord-btn" data-ord="${POSTURE.SQUARE}">Каре</button>
          <button class="nap-ord-btn danger" data-ord="${POSTURE.CHARGE}">В штыки!</button>
          <button class="nap-ord-btn" data-ord="${POSTURE.AUTO}" style="grid-column: span 2;">Авто-доктрина ИИ</button>
        </div>`
          : ''
      }
      ${showSettings ? renderSettingsHtml() : ''}
    `;

    panel.querySelectorAll('button[data-act]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === 'close') expanded = false;
        else if (act === 'toggle-cfg') showSettings = !showSettings;
        else if (act === 'reset') resetConfig();
        render();
      };
    });

    panel.querySelectorAll('button[data-ord]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        setPlayerGroupPosture(M, btn.dataset.ord);
        render();
      };
    });

    panel.querySelectorAll('input[data-cfg]').forEach(inp => {
      inp.onchange = e => {
        e.stopPropagation();
        cfg[inp.dataset.cfg] = inp.checked;
        saveConfig();
        render();
      };
    });
  }

  // Hotkey F9 / Alt+N toggles panel, M toggles expanded tactical map
  window.addEventListener('keydown', e => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'F9' || (e.altKey && e.code === 'KeyN')) {
      e.preventDefault();
      expanded = !expanded;
      render();
    } else if (e.code === 'KeyM' && document.body.classList.contains('gamehud') && cfg.hudEnabled) {
      mapExpanded = !mapExpanded;
      mmWrap.classList.toggle('expanded', mapExpanded);
      mmExpandBtn.textContent = mapExpanded ? '🗕' : '⛶';
      terrainCacheKey = '';
    }
  });

  setInterval(render, 350);
}
