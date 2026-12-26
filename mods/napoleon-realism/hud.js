// Napoleonic Realism Overhaul v3.0 — 1812 Imperial Field Dispatch Menu (F9 / Alt+N)
import { cfg, saveConfig, resetConfig } from './config.js';
import { POSTURE, setPlayerGroupPosture, tacState } from './formations_tactics.js';
import { bpState } from './blackpowder_morale.js';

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
    badge: 'v3.1.1',
    subtitle: 'Imperial Field Dispatch — Press F9 or Alt+N to toggle',
    reset: 'Reset',
    telemetry: { smoke: 'SMOKE', morale: 'MORALE', weather: 'WEATHER', ranks: 'SQUARES' },
    ordersLabel: 'FIELD ORDERS (SELECTED / SIDE):',
    orders: [
      [POSTURE.AUTO, 'Auto Doctrine'],
      [POSTURE.LINE, 'Line'],
      [POSTURE.COLUMN, 'Column'],
      [POSTURE.SQUARE, 'Square'],
      [POSTURE.CHARGE, 'Charge'],
    ],
    sliders: [
      ['bayonetLethality', 'Bayonet Lethality'],
      ['moraleShockScale', 'Morale & Brutality Shock'],
    ],
    groups: [
      {
        head: 'BALLISTICS & BRUTALITY',
        items: [
          ['enabled', 'Mod enabled (global)'],
          ['canisterAndBrutalArtillery', 'Canister carnage & smoothbore scatter'],
          ['realisticMusketWounds', 'Tiered musket wounds & limping'],
          ['antiWarBrutality', 'Anti-war cries, shock & suffering'],
          ['bayonetOverhaul', 'Bayonet fencing, parries & 2-rank reach'],
          ['blackPowderAndWeather', 'Wet weather misfires & barrel fouling'],
          ['volumetricSmoke', '3D volumetric battle gunsmoke'],
          ['soloAccuracyPenalty', 'Solo-fire penalty (rewards tight ranks)'],
        ],
      },
      {
        head: '1812 TACTICS, ARMIES & MAPS',
        items: [
          ['formationsAndTactics', 'Platoons, volleys & auto-squares'],
          ['regroupingAndDoctrines', '1812 doctrines & officer regrouping'],
          ['skirmishScreen', 'Cohesive skirmisher screen ahead of line'],
          ['cavalryDiamondFormation', 'Heavy wedge & light flanker cavalry'],
          ['cavalryOverhaul', 'Cuirass deflection, lances & shock'],
          ['moraleAndCommand', 'Officer drill & regimental standards'],
          ['historicMapsAndRussia', 'Imperial Russia 1812 & 5 custom maps'],
          ['customUniforms', '1812 Kiwer, Mitre, Papakha & Imperial Flag'],
          ['extraHorses', '19 diverse Napoleonic horse coats'],
          ['largeScaleCompat', 'Mass-battle throttling (10,000+ units)'],
          ['russianLabels', '1812 Russian battle callouts'],
        ],
      },
    ],
  },
  ru: {
    title: '✠ НАПОЛЕОНОВСКИЙ РЕАЛИЗМ • 1812 ✠',
    badge: 'v3.1.1',
    subtitle: 'Полевой штаб 1812 года — F9 или Alt+N для скрытия',
    reset: 'Сброс',
    telemetry: { smoke: 'ДЫМ', morale: 'МОРАЛЬ', weather: 'ПОГОДА', ranks: 'КАРЕ' },
    ordersLabel: 'СТРОЕВЫЕ КОМАНДЫ (ОТРЯД / АРМИЯ):',
    orders: [
      [POSTURE.AUTO, 'Авто-доктрина'],
      [POSTURE.LINE, 'Линия'],
      [POSTURE.COLUMN, 'Колонна'],
      [POSTURE.SQUARE, 'Каре'],
      [POSTURE.CHARGE, 'В штыки!'],
    ],
    sliders: [
      ['bayonetLethality', 'Убойность штыка'],
      ['moraleShockScale', 'Моральный шок'],
    ],
    groups: [
      {
        head: 'БАЛЛИСТИКА, РАНЫ И ЖЕСТОКОСТЬ',
        items: [
          ['enabled', 'Мод включён (глобально)'],
          ['canisterAndBrutalArtillery', 'Картечь (44 дробины) и разброс пушек'],
          ['realisticMusketWounds', 'Система ранений, хромота и кровоток'],
          ['antiWarBrutality', 'Антивоенные крики, стоны и шок'],
          ['bayonetOverhaul', 'Штыковой бой, парирования и 2-я шеренга'],
          ['blackPowderAndWeather', 'Осечки в дождь/снег и нагар ствола'],
          ['volumetricSmoke', 'Объёмный пороховой дым на поле боя'],
          ['soloAccuracyPenalty', 'Штраф за стрельбу в одиночку'],
        ],
      },
      {
        head: 'ТАКТИКА 1812, АРМИИ И КАРТЫ',
        items: [
          ['formationsAndTactics', 'Отделения, общие залпы и авто-каре'],
          ['regroupingAndDoctrines', 'Доктрины 1812 года и перегруппировка'],
          ['skirmishScreen', 'Завеса егерей/вольтижёров перед строем'],
          ['cavalryDiamondFormation', 'Клин кирасир и фланговый обход казаков'],
          ['cavalryOverhaul', 'Кирасы, пики и кавалерийский натиск'],
          ['moraleAndCommand', 'Строевая работа офицеров и знамёна'],
          ['historicMapsAndRussia', 'Россия 1812 и 5 исторических карт'],
          ['customUniforms', 'Кивер 1812, митра Павловцев, папаха, знамя'],
          ['extraHorses', '19 исторических мастей лошадей'],
          ['largeScaleCompat', 'Оптимизация под 10 000+ юнитов'],
          ['russianLabels', 'Реплики на русском языке (1812)'],
        ],
      },
    ],
  },
};

export function initHud(M) {
  const style = document.createElement('style');
  style.textContent = `
    #nap-hud-root {
      position: fixed;
      left: 14px;
      bottom: 14px;
      z-index: 9500;
      font-family: Georgia, "Palatino Linotype", "Book Antiqua", serif;
      color: #f3e8cf;
      pointer-events: none;
      user-select: none;
      font-size: 12px;
    }
    #nap-hud-root * { box-sizing: border-box; }
    .nap-panel {
      pointer-events: auto;
      width: 650px;
      max-width: calc(100vw - 28px);
      background:
        radial-gradient(circle at top left, rgba(168, 126, 52, 0.12), transparent 55%),
        linear-gradient(180deg, rgba(25, 20, 17, 0.97) 0%, rgba(15, 13, 12, 0.98) 100%);
      border: 2px solid #b8944a;
      outline: 1px solid rgba(232, 200, 120, 0.4);
      outline-offset: -5px;
      border-radius: 3px;
      padding: 13px 16px;
      box-shadow: 0 14px 36px rgba(0,0,0,0.88), inset 0 0 30px rgba(184,148,74,0.08);
    }
    .nap-hdr {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px double rgba(212,171,72,0.55);
      padding-bottom: 7px;
      margin-bottom: 7px;
    }
    .nap-title {
      font-weight: bold;
      color: #f2d586;
      font-size: 13px;
      letter-spacing: 0.9px;
      text-transform: uppercase;
      text-shadow: 0 1px 2px #000;
    }
    .nap-badge {
      display: inline-block;
      margin-left: 7px;
      padding: 1px 6px;
      border: 1px solid rgba(226,192,108,0.75);
      border-radius: 2px;
      font-size: 9.5px;
      color: #fff2cf;
      background: linear-gradient(180deg, #8b201b, #5c1411);
      letter-spacing: 0.6px;
      vertical-align: middle;
    }
    .nap-sub {
      font-style: italic;
      font-size: 10.5px;
      color: #c2b69e;
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .nap-telem {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      margin-bottom: 9px;
      padding: 5px 8px;
      background: rgba(12, 10, 9, 0.72);
      border: 1px solid rgba(184, 148, 74, 0.35);
      border-radius: 2px;
    }
    .nap-tcell { text-align: center; }
    .nap-tcell small { display: block; font-size: 9px; color: #a7997f; letter-spacing: 0.7px; }
    .nap-tcell b { font-size: 11.5px; color: #f0d284; }
    .nap-orders {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      margin-bottom: 10px;
      padding: 6px 8px;
      background: rgba(44, 34, 24, 0.45);
      border: 1px solid rgba(184, 148, 74, 0.3);
      border-radius: 2px;
    }
    .nap-orders-lbl { font-size: 9.5px; color: #d4b97c; letter-spacing: 0.6px; margin-right: 4px; }
    .nap-btn-xs {
      background: rgba(184,148,74,0.14);
      border: 1px solid rgba(212,171,72,0.55);
      color: #f0e4c8;
      border-radius: 2px;
      padding: 3px 8px;
      cursor: pointer;
      font-size: 10.5px;
      font-family: Georgia, serif;
    }
    .nap-btn-xs:hover { background: rgba(184,148,74,0.34); color: #fff; }
    .nap-cols {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .nap-grp-head {
      font-size: 9.5px;
      font-weight: bold;
      color: #d6b25e;
      letter-spacing: 0.8px;
      border-bottom: 1px solid rgba(184,148,74,0.3);
      padding-bottom: 3px;
      margin-bottom: 5px;
    }
    .nap-chk {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 4px 0;
      cursor: pointer;
      font-size: 11px;
      color: #e6dac2;
    }
    .nap-chk input { accent-color: #c8a048; margin: 0; }
    .nap-sliders {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 9px;
      padding-top: 7px;
      border-top: 1px solid rgba(184,148,74,0.28);
    }
    .nap-srow { display: flex; flex-direction: column; gap: 3px; font-size: 10.5px; color: #dfd1b4; }
    .nap-srow input { accent-color: #c8a048; width: 100%; }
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
  let refreshTimer = null;

  function computeTelemetry() {
    const teams = Object.values(tacState.teams || {});
    let avgMor = 100;
    let sqCount = 0;
    if (teams.length) {
      avgMor = Math.round(teams.reduce((s, t) => s + (t.avgMorale ?? 100), 0) / teams.length);
      sqCount = teams.reduce((s, t) => s + (t.counts ? t.counts.square : 0), 0);
    }
    return {
      smoke: `${bpState.smokeLevel || 0}%`,
      morale: `${avgMor}%`,
      weather: String(bpState.weatherKind || 'clear').toUpperCase(),
      ranks: String(sqCount),
    };
  }

  function render() {
    root.style.display = expanded ? 'block' : 'none';
    if (!expanded) return;

    const t = STRINGS[getGameLang()] || STRINGS.en;
    const tel = computeTelemetry();

    panel.innerHTML = `
      <div class="nap-hdr">
        <span class="nap-title">${t.title}<span class="nap-badge">${t.badge}</span></span>
        <div style="display:flex;gap:5px;">
          <button class="nap-btn-xs" data-act="reset">${t.reset}</button>
          <button class="nap-btn-xs" data-act="close">✕</button>
        </div>
      </div>
      <div class="nap-sub"><span>${t.subtitle}</span></div>
      <div class="nap-telem">
        <div class="nap-tcell"><small>${t.telemetry.smoke}</small><b>${tel.smoke}</b></div>
        <div class="nap-tcell"><small>${t.telemetry.morale}</small><b>${tel.morale}</b></div>
        <div class="nap-tcell"><small>${t.telemetry.weather}</small><b>${tel.weather}</b></div>
        <div class="nap-tcell"><small>${t.telemetry.ranks}</small><b>${tel.ranks}</b></div>
      </div>
      <div class="nap-orders">
        <span class="nap-orders-lbl">${t.ordersLabel}</span>
        ${t.orders.map(([p, lbl]) => `<button class="nap-btn-xs" data-posture="${p}">${lbl}</button>`).join('')}
      </div>
      <div class="nap-cols">
        ${t.groups.map(grp => `
          <div>
            <div class="nap-grp-head">${grp.head}</div>
            ${grp.items.map(([k, label]) => `
              <label class="nap-chk">
                <input type="checkbox" data-cfg="${k}" ${cfg[k] ? 'checked' : ''} />
                <span>${label}</span>
              </label>
            `).join('')}
          </div>
        `).join('')}
      </div>
      <div class="nap-sliders">
        ${t.sliders.map(([k, label]) => `
          <label class="nap-srow">
            <span>${label}: <b>${Number(cfg[k] || 1).toFixed(2)}×</b></span>
            <input type="range" min="0.8" max="1.8" step="0.05" data-slider="${k}" value="${cfg[k] || 1.2}" />
          </label>
        `).join('')}
      </div>
    `;

    panel.querySelectorAll('button[data-act]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        if (btn.dataset.act === 'close') expanded = false;
        else if (btn.dataset.act === 'reset') resetConfig();
        render();
      };
    });

    panel.querySelectorAll('button[data-posture]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        if (M) setPlayerGroupPosture(M, btn.dataset.posture);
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

    panel.querySelectorAll('input[data-slider]').forEach(inp => {
      inp.oninput = e => {
        e.stopPropagation();
        cfg[inp.dataset.slider] = parseFloat(inp.value);
        saveConfig();
        const b = inp.parentElement && inp.parentElement.querySelector('b');
        if (b) b.textContent = `${Number(cfg[inp.dataset.slider]).toFixed(2)}×`;
      };
    });
  }

  let lastToggleMs = 0;
  const toggleHud = () => {
    const nowMs = Date.now();
    if (nowMs - lastToggleMs < 140) return;
    lastToggleMs = nowMs;
    expanded = !expanded;
    if (expanded && !refreshTimer) {
      refreshTimer = setInterval(() => {
        if (expanded) render();
        else { clearInterval(refreshTimer); refreshTimer = null; }
      }, 1200);
    }
    render();
  };
  window.__smmToggleHud = toggleHud;

  const onKeyDown = e => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const isF9 = e.code === 'F9' || e.key === 'F9' || e.keyCode === 120;
    const isAltN = e.altKey && (e.code === 'KeyN' || e.key === 'n' || e.key === 'N' || e.key === 'т' || e.key === 'Т');
    if (isF9 || isAltN) {
      e.preventDefault();
      e.stopImmediatePropagation();
      toggleHud();
    }
  };
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keydown', onKeyDown, true);
}
