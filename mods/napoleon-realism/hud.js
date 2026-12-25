// Napoleonic Realism Overhaul — Minimal Optional Settings Overlay (Auto-localized to Game Language)
// All formations and tactics (Line / Column / Auto-Square / Charge / Skirmish) run autonomously via AI.
// No floating button or manual order menu is shown on screen. Press F9 or Alt+N to toggle realism modules.
import { cfg, saveConfig, resetConfig } from './config.js';

function getGameLang() {
  try {
    const l = window.__i18n && typeof window.__i18n.lang === 'function' ? window.__i18n.lang() : null;
    if (l) return String(l).toLowerCase().startsWith('ru') ? 'ru' : 'en';
  } catch (_) {}
  try {
    const stored = localStorage.getItem('smm-lang');
    if (stored && stored !== 'auto') return String(stored).toLowerCase().startsWith('ru') ? 'ru' : 'en';
  } catch (_) {}
  return 'en';
}

const STRINGS = {
  en: {
    title: '✠ NAPOLEONIC REALISM • 1812 ✠',
    badge: 'v2.1',
    subtitle: 'Autonomous 1812 doctrines, cavalry diamonds, wounds, canister & XL maps.',
    reset: 'Reset',
    items: [
      ['enabled', 'Mod enabled (global)'],
      ['canisterAndBrutalArtillery', 'Brutal canister cannons & anti-war shock'],
      ['realisticMusketWounds', 'Realistic musket wounds (fewer 1-shots, limps)'],
      ['antiWarBrutality', 'Anti-war brutality (suffering, smoke & cries)'],
      ['cavalryDiamondFormation', 'Cavalry diamond / wedge formation vs redoubts'],
      ['regroupingAndDoctrines', '1812 AI doctrines & officer regrouping'],
      ['historicMapsAndRussia', 'Imperial Russia 1812 & 5 HUGE/XL historic maps'],
      ['bayonetOverhaul', 'Bayonet fencing, parries & standoff reach'],
      ['formationsAndTactics', 'Autonomous AI tactics (Line / Column / Square)'],
      ['soloAccuracyPenalty', 'Solo-fire accuracy penalty (encourages ranks)'],
      ['blackPowderAndWeather', 'Black powder smoke, fouling & rain misfires'],
      ['moraleAndCommand', 'Officer aura, standard loss & morale'],
      ['cavalryOverhaul', 'Cavalry charges (lances / cuirass) & vs-square'],
      ['extraHorses', '19 diverse Napoleonic horse coats'],
      ['largeScaleCompat', 'Mass-battle compat (10,000+ units throttling)'],
      ['russianLabels', 'Subtle Russian 1812 battle callouts'],
    ],
  },
  ru: {
    title: '✠ НАПОЛЕОНОВСКИЙ РЕАЛИЗМ • 1812 ✠',
    badge: 'v2.1',
    subtitle: 'Тактики 1812 года, кавалерия ромбом, ранения, картечь и огромные карты.',
    reset: 'Сброс',
    items: [
      ['enabled', 'Мод включён (глобально)'],
      ['canisterAndBrutalArtillery', 'Картечные пушки и антивоенный шок'],
      ['realisticMusketWounds', 'Реалистичные ранения (меньше ваншотов)'],
      ['antiWarBrutality', 'Антивоенная жестокость (крики, дым, страдания)'],
      ['cavalryDiamondFormation', 'Кавалерия ромбом / клином против редутов'],
      ['regroupingAndDoctrines', 'Тактики 1812 года и перегруппировка ИИ'],
      ['historicMapsAndRussia', 'Российская империя 1812 и 5 огромных карт'],
      ['bayonetOverhaul', 'Штыковой бой, парирование и дистанция'],
      ['formationsAndTactics', 'Авто-тактики ИИ (Линия / Колонна / Каре)'],
      ['soloAccuracyPenalty', 'Штраф точности при стрельбе в одиночку'],
      ['blackPowderAndWeather', 'Дым пороха, загрязнение и осечки в дождь'],
      ['moraleAndCommand', 'Аура офицеров, потеря знамён и мораль'],
      ['cavalryOverhaul', 'Кавалерия (пики/кирасы) и урон по каре'],
      ['extraHorses', '19 разнообразных мастей лошадей'],
      ['largeScaleCompat', 'Совместимость с огромными армиями (10 000+)'],
      ['russianLabels', 'Реплики на русском (1812 год)'],
    ],
  },
};

export function initHud() {
  const style = document.createElement('style');
  style.textContent = `
    #nap-hud-root {
      position: fixed;
      left: 12px;
      bottom: 12px;
      z-index: 9500;
      font-family: Georgia, "Times New Roman", serif;
      color: #f3e8cf;
      pointer-events: none;
      user-select: none;
      font-size: 12px;
    }
    #nap-hud-root * { box-sizing: border-box; }
    .nap-panel {
      pointer-events: auto;
      width: 404px;
      background: linear-gradient(180deg, rgba(28, 22, 18, 0.96) 0%, rgba(18, 15, 13, 0.97) 100%);
      border: 2px solid #b8944a;
      outline: 1px solid rgba(232, 200, 120, 0.35);
      outline-offset: -5px;
      border-radius: 4px;
      padding: 13px 15px;
      box-shadow: 0 10px 28px rgba(0,0,0,0.8), inset 0 0 24px rgba(184,148,74,0.08);
    }
    .nap-hdr {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px double rgba(212,171,72,0.55);
      padding-bottom: 7px;
      margin-bottom: 7px;
    }
    .nap-title { font-weight: bold; color: #f0d284; font-size: 11.5px; letter-spacing: 0.7px; text-transform: uppercase; white-space: nowrap; }
    .nap-badge {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 5px;
      border: 1px solid rgba(212,171,72,0.65);
      border-radius: 2px;
      font-size: 9px;
      color: #f3e4be;
      background: rgba(120, 36, 28, 0.55);
      letter-spacing: 0.5px;
      vertical-align: middle;
    }
    .nap-sub {
      font-family: Georgia, "Times New Roman", serif;
      font-style: italic;
      font-size: 10.5px;
      color: #c8bca4;
      margin-bottom: 8px;
    }
    .nap-btn-xs {
      background: rgba(184,148,74,0.14);
      border: 1px solid rgba(212,171,72,0.55);
      color: #f0e4c8;
      border-radius: 2px;
      padding: 2px 7px;
      cursor: pointer;
      font-size: 11px;
      font-family: Georgia, serif;
    }
    .nap-btn-xs:hover { background: rgba(184,148,74,0.34); }
    .nap-chk {
      display: flex;
      align-items: center;
      gap: 7px;
      margin: 4.5px 0;
      cursor: pointer;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 11.2px;
      color: #e6dac2;
    }
    .nap-chk input { accent-color: #c8a048; }
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'nap-hud-root';
  root.style.display = 'none';
  document.body.appendChild(root);

  const panel = document.createElement('div');
  panel.className = 'nap-panel';
  panel.addEventListener('pointerdown', e => e.stopPropagation());
  root.appendChild(panel);

  let expanded = false;

  function render() {
    root.style.display = expanded ? 'block' : 'none';
    if (!expanded) return;

    const t = STRINGS[getGameLang()] || STRINGS.en;
    panel.innerHTML = `
      <div class="nap-hdr">
        <span class="nap-title">${t.title}<span class="nap-badge">${t.badge}</span></span>
        <div style="display:flex;gap:4px;">
          <button class="nap-btn-xs" data-act="reset">${t.reset}</button>
          <button class="nap-btn-xs" data-act="close">x</button>
        </div>
      </div>
      <div class="nap-sub">${t.subtitle}</div>
      ${t.items
        .map(
          ([k, label]) => `
        <label class="nap-chk">
          <input type="checkbox" data-cfg="${k}" ${cfg[k] ? 'checked' : ''} />
          <span>${label}</span>
        </label>`,
        )
        .join('')}
    `;

    panel.querySelectorAll('button[data-act]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        if (btn.dataset.act === 'close') expanded = false;
        else if (btn.dataset.act === 'reset') resetConfig();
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

  // Hotkey F9 or Alt+N toggles optional module settings (no on-screen button or order menu)
  window.addEventListener('keydown', e => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'F9' || (e.altKey && e.code === 'KeyN')) {
      e.preventDefault();
      // the game saves a replay on F9: keep the key to the mod
      e.stopImmediatePropagation();
      expanded = !expanded;
      render();
    }
  }, true);
}
