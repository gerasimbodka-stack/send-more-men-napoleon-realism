// Napoleonic Realism Overhaul v2.0 — Russian Empire 1812, Historic Maps, 19 Horse Coats & Brutal Canister Artillery
import { cfg, isNapoleonicUnit, isNapoleonicBattle } from './config.js';
import { bpState } from './blackpowder_morale.js';

const EXTRA_HORSE_COATS = {
  fleabitten: ['#d2cec6', '#a8a298', '#e6e2da', '', '#d8d4cc'],
  blackblaze: ['#1f1e20', '#121214', '#181718', '', '#ece9e2'],
  sealbrown: ['#3d291e', '#261810', '#1d1510', '', '#8c5e3a'],
  buckskin: ['#c4a26a', '#967642', '#26201a', '', '#2a241e'],
  sorrel: ['#9e4c2a', '#73331a', '#b8764a', '', '#e8dfd2'],
  grullo: ['#78726c', '#544e4a', '#2c2926', '', '#383430'],
  piebald: ['#232224', '#141316', '#e8e4dc', '', '#edeae2'],
  skewbald: ['#7c4628', '#562e18', '#ebe6de', '', '#eeeae2'],
  mahogany: ['#54261a', '#36160e', '#201410', '', '#6e3a28'],
  strawberry: ['#9f6258', '#78443c', '#d0a8a0', '', '#e4d4d0'],
};

const ALL_NAPOLEONIC_COATS = [
  'bay', 'chestnut', 'black', 'grey', 'dun', 'palomino', 'roan', 'dapple', 'liver',
  ...Object.keys(EXTRA_HORSE_COATS),
];

function applyExtraHorseCoats(M) {
  if (!cfg.extraHorses || !M.horses || !M.horseCoats) return;
  for (const [name, palette] of Object.entries(EXTRA_HORSE_COATS)) {
    if (!M.horses[name]) M.horses[name] = palette;
    if (!M.horseCoats.includes(name)) M.horseCoats.push(name);
  }
  const wt = M.wt || {};
  for (const armyKey of ['grandearmee', 'peninsula', 'prussians', 'russia1812']) {
    const army = wt[armyKey];
    if (!army || !Array.isArray(army.units)) continue;
    for (const u of army.units) {
      if (u && u.mount) {
        if (u.key === 'cuirassier' || u.key === 'heavyd') {
          u.mount = ['black', 'blackblaze', 'sealbrown', 'bay', 'mahogany', 'chestnut', 'dapple', 'fleabitten', 'darkbay'].filter(c => M.horses[c]);
        } else if (u.key === 'cossack') {
          u.mount = ALL_NAPOLEONIC_COATS.slice();
        } else {
          u.mount = ALL_NAPOLEONIC_COATS.slice();
        }
      }
    }
  }
}

function cloneUnitTemplate(base, overrides) {
  const c = JSON.parse(JSON.stringify(base));
  Object.assign(c, overrides);
  if (overrides.pal && base.pal) c.pal = Object.assign({}, base.pal, overrides.pal);
  if (overrides.defence && base.defence) c.defence = Object.assign({}, base.defence, overrides.defence);
  return c;
}

function registerRussia1812(M) {
  const wt = M.wt;
  if (!wt || wt.russia1812) return;
  const src = wt.prussians || wt.grandearmee;
  if (!src || !Array.isArray(src.units)) return;

  const findUnit = keys => {
    for (const k of keys) {
      const u = src.units.find(x => x && x.key === k);
      if (u) return u;
    }
    return src.units[0];
  };

  const baseLine = findUnit(['line', 'ligne']);
  const baseElite = findUnit(['grenadier', 'garde', 'highland']);
  const baseSkirm = findUnit(['jaeger', 'voltigeur', 'rifle']);
  const baseMilitia = findUnit(['landwehr', 'line', 'ligne']);
  const baseOfficer = findUnit(['officer']);
  const baseStd = findUnit(['colours', 'eagle']);
  const baseGun = findUnit(['gunner']);
  const baseHeavy = findUnit(['cuirassier', 'heavyd']);
  const baseLight = findUnit(['hussar', 'dragoon']);

  const greenPal = {
    cloth: ['#23422a', '#284a30', '#1e3a24'],
    trousers: ['#e2ddd0', '#d8d2c4', '#ece8dc'],
    wrap: '#1e1e1c',
    leather: '#e6e0d2',
    helm: '#1c201e',
    trim: '#a82824',
  };
  const basePalette = src.palette ? JSON.parse(JSON.stringify(src.palette)) : {};
  const russiaPalette = Object.assign({}, basePalette, {
    cloth: ['#23422a', '#284a30', '#1e3a24'],
    trousers: ['#e2ddd0', '#d8d2c4', '#ece8dc'],
    wrap: '#1a1a1a',
    leather: '#e6e0d2',
    skin: Array.isArray(basePalette.skin) ? basePalette.skin : ['#e0b494', '#d8a988', '#cf9c7c'],
    hair: Array.isArray(basePalette.hair) ? basePalette.hair : ['#6a4a2a', '#3a2a1a', '#a07040', '#c9a25a'],
    helm: '#1c201e',
    trim: '#a82824',
    shields: [{ f: '#23422a', p: '#e0b84e', pat: 'plain' }],
  });
  const units = [
    cloneUnitTemplate(baseLine, {
      key: 'line',
      name: 'LINE MUSKETEER',
      share: 0.24,
      cost: baseLine.cost || 12,
      morale: 80,
      steady: 1.32,
      nerve: 0.28,
      _napRole: 'line',
      _napSkill: 0.86,
      pal: greenPal,
    }),
    cloneUnitTemplate(baseElite, {
      key: 'guard',
      name: 'LIFE GUARD PREOBRAZHENSKY',
      share: 0.1,
      cost: Math.round((baseElite.cost || 22) * 1.15),
      morale: 96,
      steady: 1.62,
      nerve: 0.6,
      _napRole: 'elite',
      _napSkill: 0.99,
      pal: Object.assign({}, greenPal, { cloth: ['#1d3a24', '#18301e'], trim: '#f0c850', leather: '#f2ece0' }),
    }),
    cloneUnitTemplate(baseElite, {
      key: 'pavlovsk',
      name: 'PAVLOVSK GRENADIER',
      share: 0.09,
      cost: (baseElite.cost || 22),
      morale: 92,
      steady: 1.52,
      nerve: 0.52,
      _napRole: 'elite',
      _napSkill: 0.96,
      pal: Object.assign({}, greenPal, { trim: '#d4ab48' }),
    }),
    cloneUnitTemplate(baseSkirm, {
      key: 'jaeger',
      name: 'JAEGER',
      share: 0.09,
      cost: baseSkirm.cost || 15,
      morale: 76,
      steady: 1.18,
      _napRole: 'skirmish',
      _napSkill: 0.88,
      pal: Object.assign({}, greenPal, { cloth: ['#1c3824', '#18301e'], trousers: ['#2c3a2c'], trim: '#3b6c40', leather: '#2a221b' }),
    }),
    cloneUnitTemplate(baseMilitia, {
      key: 'opolchenie',
      name: 'OPOLCHENIE MILITIA',
      share: 0.08,
      cost: Math.max(6, Math.round((baseMilitia.cost || 10) * 0.78)),
      morale: 58,
      steady: 0.92,
      nerve: 0.08,
      _napRole: 'militia',
      _napSkill: 0.52,
      pal: { cloth: ['#5c584e', '#4f4b42'], trousers: ['#4e483c'], trim: '#8a6d3b', leather: '#3a2d20', helm: '#3e3a32' },
    }),
    cloneUnitTemplate(baseSkirm, {
      key: 'partisan',
      name: '1812 PARTISAN',
      share: 0.06,
      cost: Math.max(9, (baseSkirm.cost || 15) - 2),
      morale: 72,
      steady: 1.08,
      _napRole: 'skirmish',
      _napSkill: 0.84,
      pal: { cloth: ['#4a4236', '#3d362c'], trousers: ['#3a3228'], trim: '#782e24', leather: '#2e2218', helm: '#342e26' },
    }),
    cloneUnitTemplate(baseLight, {
      key: 'cossack',
      name: 'DON COSSACK',
      share: 0.06,
      cost: Math.max(18, (baseLight.cost || 24)),
      morale: 82,
      steady: 1.2,
      fear: 0.42,
      _napRole: 'cav_light',
      _napSkill: 0.86,
      mount: ALL_NAPOLEONIC_COATS.slice(),
      pal: { cloth: ['#1f3654', '#1b2e48'], trousers: ['#1f3654'], trim: '#b82c2c', leather: '#2a2018', helm: '#1d1c1b' },
    }),
    cloneUnitTemplate(baseHeavy, {
      key: 'cuirassier',
      name: 'CUIRASSIER',
      share: 0.05,
      cost: baseHeavy.cost || 34,
      morale: 88,
      steady: 1.4,
      nerve: 0.42,
      fear: 0.48,
      _napRole: 'cav_heavy',
      _napSkill: 0.91,
      pal: { cloth: ['#dfd8c8', '#d5cebc'], trousers: ['#dfd8c8'], trim: '#a82824', leather: '#2b2016', helm: '#1b1b1c' },
    }),
    cloneUnitTemplate(baseLight, {
      key: 'hussar',
      name: 'HUSSAR',
      share: 0.05,
      cost: baseLight.cost || 24,
      morale: 78,
      steady: 1.15,
      fear: 0.34,
      _napRole: 'cav_light',
      _napSkill: 0.84,
      pal: { cloth: ['#6a1f24', '#5c1a1e'], trousers: ['#d8d0bc'], trim: '#d4ab48', leather: '#2e2018', helm: '#1c1b1c' },
    }),
    cloneUnitTemplate(baseOfficer, {
      key: 'officer',
      name: 'OFFICER',
      share: 0.03,
      _napRole: 'officer',
      _napSkill: 0.92,
      pal: Object.assign({}, greenPal, { trim: '#e0b84e' }),
    }),
    cloneUnitTemplate(baseStd, {
      key: 'colours',
      name: 'REGIMENTAL STANDARD',
      share: 0.02,
      _napRole: 'standard',
      _napSkill: 0.85,
      pal: Object.assign({}, greenPal, { trim: '#e0b84e' }),
    }),
  ];

  if (baseGun) {
    units.push(
      cloneUnitTemplate(baseGun, {
        key: 'gunner',
        name: '12-PDR UNICORN',
        share: 0.05,
        gun: (M.Jt && M.Jt.russia12pdr) ? 'russia12pdr' : (baseGun.gun || 'eightpdr'),
        _napRole: 'artillery',
        _napSkill: 0.88,
        pal: greenPal,
      }),
      cloneUnitTemplate(baseGun, {
        key: 'canister6pdr',
        name: '6-PDR CANISTER',
        share: 0.05,
        gun: (M.Jt && M.Jt.canister6pdr) ? 'canister6pdr' : (baseGun.gun || 'sixpdrpr'),
        cost: Math.max(24, (baseGun.cost || 34) - 4),
        _napRole: 'artillery',
        _napSkill: 0.9,
        pal: Object.assign({}, greenPal, { trim: '#c84228' }),
      }),
      cloneUnitTemplate(baseGun, {
        key: 'howitzer12',
        name: '1/2-PUD HOWITZER',
        share: 0.03,
        gun: (M.Jt && M.Jt.sevenpdr) ? 'sevenpdr' : (baseGun.gun || 'sixpdrpr'),
        cost: Math.max(28, (baseGun.cost || 34) + 2),
        _napRole: 'artillery',
        _napSkill: 0.86,
        pal: Object.assign({}, greenPal, { trim: '#c9a24b' }),
      }),
    );
  }

  for (const u of units) delete u.elan;

  wt.russia1812 = {
    name: 'IMPERIAL RUSSIA 1812',
    short: 'RUSSIA 1812',
    pool: true,
    banner: src.banner || 'prussia',
    hud: '#5b8a4a',
    doctrine: 'hold',
    cry: 'out',
    era: 'napoleonic',
    lineFire: { ranks: 3 },
    form: 'line',
    victory: 'ЗА ЦАРЯ И ОТЕЧЕСТВО! RUSSIA HOLDS THE FIELD',
    defeat: 'THE IMPERIAL REGIMENT FELL TO THE LAST MAN',
    lines: {
      win: ['УРА!', 'ПОБЕДА!', 'ЗА ОТЕЧЕСТВО!'],
      cry: ['В ШТЫКИ!', 'НЕ ОТСТУПАТЬ!', 'УРА!'],
      hold: ['СТОЯТЬ НАСМЕРТЬ!', 'ДЕРЖАТЬ СТРОЙ!'],
      cover: ['ЛОЖИСЬ!', 'УКРЫТИЕ!'],
      volley: ['ПЛИ!', 'ОГОНЬ!', 'ЗАЛП!'],
      kill: ['УРА!', 'ЕЩЁ ОДИН!'],
      hurt: ['Я РАНЕН!', 'ПОМОГИТЕ!'],
      die: ['АХ!', 'УХ!'],
      reload: ['ЗАРЯЖАЙ!'],
      move: ['ВПЕРЁД!', 'ШАГОМ МАРШ!'],
      snipe: ['ПО ОФИЦЕРАМ!'],
      rally: ['К ЗНАМЕНИ!', 'СОБРАТЬСЯ!'],
    },
    palette: russiaPalette,
    units,
  };

  if (typeof window.__smmRefreshArmies === 'function') {
    window.__smmRefreshArmies();
  }
}

function registerHistoricMaps(M) {
  const maps = M.maps;
  if (!maps) return;
  const napFit = e => Array.isArray(e) && e.some(a => a && (a.era === 'napoleonic' || a.era === 'gunpowder' || a.key === 'russia1812'));

  const defs = {
    austerlitz_1805: {
      key: 'austerlitz_1805',
      name: 'AUSTERLITZ 1805 / АУСТЕРЛИЦ',
      era: 'classic',
      gen: 'hillfort',
      size: 'h',
      def: 1,
      trees: 0.45,
      pond: 0.2,
      road: 1,
      ruin: 0,
      rocks: 8,
      tufts: 1.0,
      fog: '#c9c4b6',
      fit: napFit,
      blurb: 'PRATZEN HEIGHTS, 2 DECEMBER 1805. HUGE FROZEN APPROACHES; COLD MORNING MIST OVER THE RIDGE; ARTILLERY DOMINATES.',
    },
    borodino_1812: {
      key: 'borodino_1812',
      name: 'BORODINO 1812 / БОРОДИНО',
      era: 'classic',
      gen: 'gettysburg',
      size: 'xl',
      def: 1,
      trees: 0.55,
      pond: 0,
      road: 1,
      ruin: 0,
      rocks: 12,
      tufts: 1.15,
      fog: '#b2aa9c',
      fit: napFit,
      blurb: 'ENORMOUS XL BATTLEFIELD — THE GREAT REDOUBT & BAGRATION FLECHES, 7 SEPTEMBER 1812. BUILT FOR MASSIVE 1812 ARMIES.',
    },
    smolensk_1812: {
      key: 'smolensk_1812',
      name: 'SMOLENSK 1812 / СМОЛЕНСК',
      era: 'classic',
      gen: 'city',
      size: 'h',
      trees: 0.3,
      pond: 0,
      road: 1,
      ruin: 1,
      rocks: 6,
      tufts: 0.35,
      fog: '#8d8278',
      fit: napFit,
      blurb: 'BURNING RAMPARTS OF SMOLENSK, AUGUST 1812. ASH, SMOKE, AND CLOSE-RANGE CANISTER THROUGH RUINED STREETS.',
    },
    moscow_1812: {
      key: 'moscow_1812',
      name: 'MOSCOW APPROACHES / ПОДСТУПЫ К МОСКВЕ',
      era: 'classic',
      gen: 'farmland',
      size: 'h',
      trees: 0.6,
      pond: 0.15,
      road: 1,
      ruin: 0,
      rocks: 6,
      tufts: 1.25,
      fog: '#afa79a',
      fit: napFit,
      blurb: 'HUGE WHEATFIELDS, TIMBER FENCES, AND PARTISAN AMBUSH ROADS ON THE OLD SMOLENSK HIGHWAY TO MOSCOW, 1812.',
    },
    waterloo_1815: {
      key: 'waterloo_1815',
      name: 'WATERLOO 1815 / ВАТЕРЛОО',
      era: 'classic',
      gen: 'farmland',
      size: 'h',
      def: 1,
      trees: 0.4,
      pond: 0,
      road: 1,
      ruin: 0,
      rocks: 8,
      tufts: 1.0,
      mud: 1,
      fog: '#9ca09e',
      fit: napFit,
      blurb: 'MONT-SAINT-JEAN, 18 JUNE 1815. HUGE MUDDY SLOPES, HEDGE-LINED FARMS, CAVALRY DIAMONDS, AND DESPERATE SQUARES.',
    },
  };

  for (const [k, def] of Object.entries(defs)) {
    if (!maps[k]) maps[k] = def;
  }
}

function polishGrandeArmee(M) {
  const ga = M.wt && M.wt.grandearmee;
  if (!ga || !Array.isArray(ga.units)) return;
  for (const u of ga.units) {
    if (u && u.key === 'garde' && u.pal) {
      u.pal.trim = '#e6c25a';
    }
  }
}

function installHistoricMapThumbnails() {
  const MAP_THUMB_SOURCE = {
    'AUSTERLITZ 1805 / АУСТЕРЛИЦ': { src: 'HILL FORT', filter: 'saturate(0.75) brightness(1.04) contrast(1.06) sepia(0.18)' },
    'BORODINO 1812 / БОРОДИНО': { src: 'CEMETERY RIDGE', filter: 'saturate(0.88) brightness(0.98) contrast(1.08) sepia(0.2)' },
    'SMOLENSK 1812 / СМОЛЕНСК': { src: 'RUINED CITY', filter: 'saturate(0.7) brightness(0.9) contrast(1.12) sepia(0.26)' },
    'MOSCOW APPROACHES / ПОДСТУПЫ К МОСКВЕ': { src: 'FARMLAND', filter: 'saturate(0.82) brightness(0.96) contrast(1.06) sepia(0.22)' },
    'WATERLOO 1815 / ВАТЕРЛОО': { src: 'HOUGOUMONT', filter: 'saturate(0.85) brightness(0.95) contrast(1.08) sepia(0.14)' },
  };

  const applyThumbs = () => {
    const root = document.getElementById('mapsel');
    if (!root) return;
    const cards = root.querySelectorAll('.mcard');
    if (!cards.length) return;
    const byName = new Map();
    for (const c of cards) {
      const name = (c.querySelector('.mn')?.textContent || '').trim().toUpperCase();
      const th = c.querySelector('.mth');
      const bg = th && th.style && th.style.backgroundImage;
      if (name && bg) byName.set(name, bg);
    }
    for (const c of cards) {
      const name = (c.querySelector('.mn')?.textContent || '').trim().toUpperCase();
      const spec = MAP_THUMB_SOURCE[name];
      if (!spec) continue;
      const th = c.querySelector('.mth');
      const srcBg = byName.get(spec.src);
      if (th && srcBg && th.style.backgroundImage !== srcBg) {
        th.style.backgroundImage = srcBg;
        th.style.filter = spec.filter;
      }
    }
    // Also mirror the overhead preview inside the right-hand details pane when one of our 5 maps is selected
    const detH2 = root.querySelector('.mdet h2');
    const detName = (detH2?.textContent || '').trim().toUpperCase();
    const detSpec = MAP_THUMB_SOURCE[detName];
    if (detSpec) {
      const srcBg = byName.get(detSpec.src);
      const ov = root.querySelector('.mdet .mover, .mdet .mov, .mdet .mprev, .mdet .mshot');
      if (ov && srcBg) {
        if (ov.style.backgroundImage !== srcBg) {
          ov.style.backgroundImage = srcBg;
          ov.style.filter = detSpec.filter;
        }
        const emptyLbl = [...ov.querySelectorAll('span')].find(s => /NO OVERHEAD/i.test(s.textContent));
        if (emptyLbl) emptyLbl.style.display = 'none';
      }
    }
  };

  let timer = null;
  const schedule = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      applyThumbs();
    }, 60);
  };

  if (typeof MutationObserver === 'function' && document.body) {
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true });
  }
  applyThumbs();
}

export function initArtilleryAndMaps(M, registry) {
  // Configure native canister shot hook dynamically (wider realistic smoothbore spread!)
  const syncCanisterGlobals = () => {
    const on = cfg.enabled && cfg.canisterAndBrutalArtillery;
    window.__smmCanisterPellets = on ? 42 : 26;
    window.__smmCanisterSpread = on ? 0.19 : 0.1;
  };
  syncCanisterGlobals();

  if (cfg.historicMapsAndRussia) {
    registerRussia1812(M);
    registerHistoricMaps(M);
    installHistoricMapThumbnails();
  }
  polishGrandeArmee(M);
  applyExtraHorseCoats(M);

  // Enhance artillery/canister impacts with brutal anti-war shock, cries, and smoke clouds
  const Bb = M.Bb;
  if (Bb && Bb.prototype && typeof Bb.prototype.takeHit === 'function') {
    const origTakeHit = Bb.prototype.takeHit;
    Bb.prototype.takeHit = function napBrutalArtilleryTakeHit(att, part, dmg, dx, dz, cut, heavy) {
      if (
        cfg.enabled &&
        cfg.canisterAndBrutalArtillery &&
        isNapoleonicUnit(this) &&
        att &&
        (att.gun || (att.T && att.T.gun)) &&
        this._via !== 'melee'
      ) {
        const isCanister = dmg >= 35 && dmg <= 78 && att.x != null && Math.hypot(this.x - att.x, this.z - att.z) < 60;
        const mult = isCanister ? 1.28 : 1.18;
        dmg *= mult;
        const nx = dx || 0;
        const nz = dz || 0;
        if (this.kbx != null) {
          this.kbx += nx * (isCanister ? 2.4 : 3.2);
          this.kbz += nz * (isCanister ? 2.4 : 3.2);
        }
        if (M.wbe) {
          M.wbe(this, (isCanister ? 14 : 18) * (cfg.moraleShockScale || 1.15), 'artillery');
        }
        if (M.MO && M.jn && M.jn() < 0.35) {
          M.MO(this.x, (this.y || 0) + 1.0, this.z);
        }
        if (bpState.smokeClouds.length < 95 && M.jn && M.jn() < 0.3) {
          bpState.smokeClouds.push({ x: this.x, z: this.z, t: M.bX ? M.bX.t : 0, r: 7.0 });
        }
        if (cfg.russianLabels && M.M3 && M.jn && M.jn() < 0.14) {
          const cry = this.D && this.D.key === 'russia1812'
            ? (isCanister ? ['КАРТЕЧЬ!', 'ГОСПОДИ!'] : ['ЯДРО!', 'СОМКНУТЬ СТРОЙ!'])
            : this.D && this.D.key === 'grandearmee'
              ? ['MITRAILLE!', 'BOULET!']
              : ['KARTÄTSCHE!', 'CANISTER!'];
          M.M3(this, cry, 2);
        }
      }
      return origTakeHit.call(this, att, part, dmg, dx, dz, cut, heavy);
    };
  }

  let lastSync = -99;
  registry.stepHooks.push(() => {
    const now = M.bX ? M.bX.t : 0;
    if (now - lastSync > 1.0) {
      lastSync = now;
      syncCanisterGlobals();
      if (isNapoleonicBattle(M) && cfg.extraHorses) {
        applyExtraHorseCoats(M);
      }
    }
  });
}
