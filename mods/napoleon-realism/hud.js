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
    title: 'NAPOLEONIC REALISM',
    subtitle: 'AI tactics run automatically (Line / Column / Square / Charge).',
    reset: 'Reset',
    items: [
      ['enabled', 'Mod enabled (global)'],
      ['bayonetOverhaul', 'Bayonet fencing, animations & shock'],
      ['formationsAndTactics', 'Autonomous AI tactics (Line / Column / Square)'],
      ['blackPowderAndWeather', 'Black powder smoke, fouling & rain misfires'],
      ['moraleAndCommand', 'Officer aura, standard loss & morale'],
      ['cavalryOverhaul', 'Cavalry charges (lances / cuirass) & vs-square damage'],
    ],
  },
  ru: {
    title: 'НАПОЛЕОНОВСКИЙ РЕАЛИЗМ',
    subtitle: 'Тактики ИИ работают автоматически (Линия / Колонна / Каре / Штыки).',
    reset: 'Сброс',
    items: [
      ['enabled', 'Мод включён (глобально)'],
      ['bayonetOverhaul', 'Штыковой бой, фехтование и шок'],
      ['formationsAndTactics', 'Авто-тактики ИИ (Линия / Колонна / Каре)'],
      ['blackPowderAndWeather', 'Дым пороха, загрязнение и осечки в дождь'],
      ['moraleAndCommand', 'Аура офицеров, потеря знамён и мораль'],
      ['cavalryOverhaul', 'Кавалерия (пики/кирасы) и урон по каре'],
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
      width: 328px;
      background: rgba(16, 19, 27, 0.93);
      border: 1px solid #b8944a;
      border-radius: 8px;
      padding: 10px 12px;
      box-shadow: 0 6px 22px rgba(0,0,0,0.65);
    }
    .nap-hdr {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid rgba(184,148,74,0.35);
      padding-bottom: 6px;
      margin-bottom: 6px;
    }
    .nap-title { font-weight: bold; color: #f3d78a; font-size: 12px; letter-spacing: 0.5px; }
    .nap-sub {
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 10.5px;
      color: #b8c0ce;
      margin-bottom: 8px;
    }
    .nap-btn-xs {
      background: rgba(255,255,255,0.08);
      border: 1px solid rgba(184,148,74,0.45);
      color: #e8dcc0;
      border-radius: 4px;
      padding: 2px 7px;
      cursor: pointer;
      font-size: 11px;
    }
    .nap-btn-xs:hover { background: rgba(184,148,74,0.28); }
    .nap-chk {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 4px 0;
      cursor: pointer;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 11px;
    }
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
        <span class="nap-title">${t.title}</span>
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
