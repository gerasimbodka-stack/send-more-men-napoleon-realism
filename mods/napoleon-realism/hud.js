// Napoleonic Realism Overhaul — Tactical HUD & Settings Overlay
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

export function initHud(M) {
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
    .nap-pill {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(18, 22, 30, 0.88);
      border: 1px solid #b8944a;
      border-radius: 6px;
      padding: 5px 10px;
      cursor: pointer;
      color: #f3d78a;
      font-weight: bold;
      letter-spacing: 0.4px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.5);
    }
    .nap-pill:hover { background: rgba(32, 38, 52, 0.95); }
    .nap-panel {
      pointer-events: auto;
      width: 348px;
      background: rgba(16, 19, 27, 0.92);
      border: 1px solid #b8944a;
      border-radius: 8px;
      padding: 10px 12px;
      box-shadow: 0 6px 22px rgba(0,0,0,0.65);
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
      background: rgba(255,255,255,0.08);
      border: 1px solid rgba(184,148,74,0.45);
      color: #e8dcc0;
      border-radius: 4px;
      padding: 2px 7px;
      cursor: pointer;
      font-size: 11px;
    }
    .nap-btn-xs:hover { background: rgba(184,148,74,0.28); }
    .nap-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 4px 0;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 11px;
    }
    .nap-team-box {
      background: rgba(255,255,255,0.04);
      border-left: 3px solid #6a8ad8;
      padding: 5px 8px;
      margin-bottom: 6px;
      border-radius: 0 4px 4px 0;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 11px;
    }
    .nap-orders {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 5px;
      margin-top: 8px;
    }
    .nap-ord-btn {
      background: linear-gradient(180deg, rgba(56,64,84,0.9), rgba(32,36,48,0.95));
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
    .nap-ord-btn:hover { border-color: #f3d78a; background: rgba(92,76,42,0.85); }
    .nap-ord-btn.danger { border-color: #c94a38; color: #ffd4cc; }
    .nap-ord-btn.danger:hover { background: rgba(140,36,28,0.9); }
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
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'nap-hud-root';
  document.body.appendChild(root);

  let expanded = false;
  let showSettings = false;

  const pill = document.createElement('button');
  pill.className = 'nap-pill';
  pill.type = 'button';
  pill.textContent = '⚔ НАПОЛЕОН-МОД [F9]';
  pill.onclick = e => {
    e.stopPropagation();
    expanded = !expanded;
    render();
  };

  const panel = document.createElement('div');
  panel.className = 'nap-panel';
  panel.style.display = 'none';
  panel.addEventListener('pointerdown', e => e.stopPropagation());

  root.appendChild(pill);
  root.appendChild(panel);

  function renderSettingsHtml() {
    const items = [
      ['enabled', 'Мод включён (глобально)'],
      ['showHudPill', 'Показывать кнопку [F9] на экране'],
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
    const showPill = !!(cfg.hudEnabled && cfg.showHudPill && nap);
    root.style.display = showPill || expanded ? 'block' : 'none';
    pill.style.display = showPill || expanded ? 'inline-flex' : 'none';
    if (!cfg.hudEnabled && !expanded) {
      root.style.display = 'none';
      return;
    }

    panel.style.display = expanded ? 'block' : 'none';
    if (!expanded) return;

    const ub = M.ub || [];
    const teamsHtml = ub
      .map(A => {
        if (!A) return '';
        const ts = tacState.teams[A.team];
        if (!ts) return '';
        const color = (A.D && A.D.hud) || '#b8944a';
        const name = (A.D && (A.D.short || A.D.name)) || `Side ${A.team + 1}`;
        const pName = POSTURE_RU[ts.posture] || ts.posture;
        const c = ts.counts || {};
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
          </div>
        `;
      })
      .join('');

    const weatherText = WEATHER_RU[bpState.weatherKind] || bpState.weatherKind;
    const canCommand = M.She && M.She.sides && M.She.sides.length > 0 && M.bX && M.bX.phase === 'fight';

    panel.innerHTML = `
      <div class="nap-hdr">
        <span class="nap-title">НАПОЛЕОНОВСКИЙ РЕАЛИЗМ</span>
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

  // Hotkey F9 or Alt+N toggles panel
  window.addEventListener('keydown', e => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'F9' || (e.altKey && e.code === 'KeyN')) {
      e.preventDefault();
      expanded = !expanded;
      render();
    }
  });

  setInterval(render, 350);
}
