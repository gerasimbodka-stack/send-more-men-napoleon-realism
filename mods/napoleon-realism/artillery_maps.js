// Napoleonic Realism Overhaul v3.0 — Custom 1812 Russian Uniforms, Imperial Banner, Artillery & 19 Horse Coats
import { cfg, isNapoleonicUnit, isNapoleonicBattle } from './config.js';
import { bpState, spawnBattleSmoke } from './blackpowder_morale.js';
import { installBespokeHistoricMaps } from './historic_maps.js';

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
        } else {
          u.mount = ALL_NAPOLEONIC_COATS.slice();
        }
      }
    }
  }
}

function registerCustom1812Gfx(M) {
  if (!cfg.customUniforms) return;
  const { helmMap, lA, OA, gfxXs, gfxQs, gfxNZ, gfxAu, gfxSZ, gfxShade } = M;

  // 1. Custom 1812 Russian Imperial Banner (White/Gold silk field with St. George border & Double-Headed Eagle!)
  if (lA && !lA.russia1812) {
    lA.russia1812 = {
      field: '#f0ead8',
      fg: '#1a1816',
      edge: '#d4ab48',
      mask: ['1010101', '0111110', '1110111', '0111110', '1010101'],
      pal: { w: '#f0ead8', g: '#d8b24c', b: '#18181a', r: '#b82c24' },
      px: [
        'ggggggggggggg',
        'gwwwwbbbwwwwg',
        'gwwwbbbbbwwwg',
        'gwwbggbggbwwg',
        'gwwwbbbbbwwwg',
        'gwwbbbrbbbwwg',
        'gwwwbbbbbwwwg',
        'gwwwwbwbwwwwg',
        'ggggggggggggg',
      ],
    };
  }

  // 2. Custom 1812 Russian Headgear: Concave Flared Kiwer Shako (`kiwer1812`) & Peasant Militia Cap (`opolchenie1812`)
  if (helmMap && gfxXs && gfxNZ && gfxAu && gfxSZ) {
    const Xs = gfxXs;
    const qs = gfxQs;
    const nZ = gfxNZ;
    const Au = gfxAu;
    const sZ = gfxSZ;

    // 1812 Russian Kiwer Shako: flared black crown with concave dip, brass eagle grenade badge, white cords & tall plume
    helmMap.kiwer1812 = (e, t, A, n, a, o, s) => {
      const blk = a('#19191c');
      const hi = a('#323238');
      const visor = a('#111114');
      // Base band + taller flared upper crown
      Xs(e, t - 3, A - 7, 6, 4, blk);
      Xs(e, t - 4, A - 10, 8, 3, blk);
      // Slight rim highlight & visor
      Xs(e, t - 4, A - 10, 8, 1, hi, false);
      Xs(e, nZ(t, n, t + 1, 3), A - 4, 3, 1, visor);
      // Brass Imperial plate / grenade
      Xs(e, nZ(t, n, t, 2), A - 8, 2, 3, a(Au), false);
      // White regimental cords
      if (qs) qs(e, t - 3, A - 7, t + 2, A - 6, 1, a('#e8e2d2'), false);
      // Tall cylindrical 1812 plume (white for line, green for jaegers, red for artillery)
      const plumeCol = sZ(s, '#ece8dc');
      Xs(e, nZ(t, n, t - 1, 2), A - 14, 2, 4, a(plumeCol));
      Xs(e, nZ(t, n, t, 1), A - 15, 1, 2, a(gfxShade ? gfxShade(plumeCol, 1.15) : plumeCol), false);
      // Hair sideburns
      Xs(e, nZ(t, n, t - 4, 1), A - 3, 1, 3, a(o.hair));
    };

    // 1812 Narodnoe Opolchenie Cap: dark green peasant forage cap with brass Militia Cross ("За Веру и Царя")
    helmMap.opolchenie1812 = (e, t, A, n, a, o) => {
      const capCol = a('#2f442a');
      const bandCol = a('#1f2c1c');
      Xs(e, t - 3, A - 5, 6, 2, bandCol);
      Xs(e, t - 4, A - 7, 8, 2, capCol);
      Xs(e, nZ(t, n, t + 1, 3), A - 4, 3, 1, a('#18181a'));
      // Brass Orthodox Cross on front
      Xs(e, nZ(t, n, t + 1, 1), A - 6, 1, 3, a(Au), false);
      Xs(e, nZ(t, n, t, 3), A - 5, 3, 1, a(Au), false);
      Xs(e, nZ(t, n, t - 4, 1), A - 3, 1, 3, a(o.hair));
    };

    if (OA) {
      OA.kiwer1812 = {};
      OA.opolchenie1812 = {};
    }
  }
}

function cloneUnitTemplate(base, overrides) {
  const c = JSON.parse(JSON.stringify(base));
  Object.assign(c, overrides);
  if (overrides.pal && base.pal) c.pal = Object.assign({}, base.pal, overrides.pal);
  if (overrides.gear && base.gear) c.gear = Object.assign({}, base.gear, overrides.gear);
  if (overrides.build && base.build) c.build = Object.assign({}, base.build, overrides.build);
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
  const baseGun = findUnit(['gun']);
  const baseHow = findUnit(['how']);
  const baseCrew = findUnit(['gunner']);
  const baseHeavy = findUnit(['cuirassier', 'heavyd']);
  const baseLight = findUnit(['hussar', 'dragoon']);

  const useKiwer = !!(M.helmMap && M.helmMap.kiwer1812);
  const useOpol = !!(M.helmMap && M.helmMap.opolchenie1812);
  const lineHelm = useKiwer ? 'kiwer1812' : 'shakopr';
  const opolHelm = useOpol ? 'opolchenie1812' : 'lwcap';

  const greenPal = {
    cloth: ['#224129', '#27482f', '#1d3823'],
    trousers: ['#e6e0d2', '#dcd6c6', '#ece7da'],
    wrap: '#1d1d1b',
    leather: '#ebe5d8',
    helm: '#1b1d1c',
    trim: '#b32420',
  };

  const basePalette = src.palette ? JSON.parse(JSON.stringify(src.palette)) : {};
  const russiaPalette = Object.assign({}, basePalette, {
    cloth: ['#224129', '#27482f', '#1d3823'],
    trousers: ['#e6e0d2', '#dcd6c6', '#ece7da'],
    wrap: '#1a1a1a',
    leather: '#ebe5d8',
    skin: Array.isArray(basePalette.skin) ? basePalette.skin : ['#e0b494', '#d8a988', '#cf9c7c'],
    hair: Array.isArray(basePalette.hair) ? basePalette.hair : ['#6a4a2a', '#3a2a1a', '#a07040', '#c9a25a'],
    helm: '#1b1d1c',
    trim: '#b32420',
    shields: [{ f: '#224129', p: '#e0b84e', pat: 'plain' }],
  });

  const units = [
    // 1. Line Musketeer (1812 Kiwer shako + green coatee + white trousers)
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
      gear: { helm: lineHelm, body: 'prcoat', plume: '#ece8dc', weapon: 'bayonet', missile: 'musket', shield: null },
      pal: greenPal,
    }),
    // 2. Life Guard Preobrazhensky (Tall Imperial Bearskin + gold/red trim)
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
      build: { sc: 1.06, rad: 0.44, hp: 118, pow: 1.16 },
      gear: { helm: 'bearskin', body: 'habit', plume: '#f2ece0', weapon: 'bayonet', missile: 'musket', shield: null },
      pal: Object.assign({}, greenPal, { cloth: ['#1b3822', '#17301c'], trim: '#f0c850', leather: '#f4efe4' }),
    }),
    // 3. Pavlovsk Grenadier (Iconic Brass-Fronted Mitre Cap!)
    cloneUnitTemplate(baseElite, {
      key: 'pavlovsk',
      name: 'PAVLOVSK GRENADIER',
      share: 0.09,
      cost: baseElite.cost || 22,
      morale: 93,
      steady: 1.54,
      nerve: 0.54,
      _napRole: 'elite',
      _napSkill: 0.96,
      build: { sc: 1.04, rad: 0.43, hp: 112, pow: 1.12 },
      gear: { helm: 'mitre', body: 'prcoat', plume: '#b32420', weapon: 'bayonet', missile: 'musket', shield: null },
      pal: Object.assign({}, greenPal, { trim: '#d8ae48' }),
    }),
    // 4. Jaeger (Dark green uniform, green plume, rifle skirmisher)
    cloneUnitTemplate(baseSkirm, {
      key: 'jaeger',
      name: 'JAEGER',
      share: 0.09,
      cost: baseSkirm.cost || 15,
      morale: 76,
      steady: 1.18,
      _napRole: 'skirmish',
      _napSkill: 0.88,
      gear: { helm: lineHelm, body: 'prcoat', plume: '#28522e', weapon: 'sword', missile: 'musket', shield: null },
      pal: Object.assign({}, greenPal, { cloth: ['#1b3622', '#172e1c'], trousers: ['#2c3a2c'], trim: '#3b6c40', leather: '#2a221b' }),
    }),
    // 5. Narodnoe Opolchenie Militia (Brass Cross peasant cap + kaftan)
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
      gear: { helm: opolHelm, body: 'kaftan', weapon: 'bayonet', missile: 'musket', shield: null },
      pal: { cloth: ['#5a5448', '#4d483d'], trousers: ['#4e483c'], trim: '#b89448', leather: '#3a2d20', helm: '#2f442a' },
    }),
    // 6. 1812 Partisan (Papakha fur cap + kaftan/cherkesska + sabre/rifle)
    cloneUnitTemplate(baseSkirm, {
      key: 'partisan',
      name: '1812 PARTISAN',
      share: 0.06,
      cost: Math.max(9, (baseSkirm.cost || 15) - 2),
      morale: 74,
      steady: 1.1,
      _napRole: 'skirmish',
      _napSkill: 0.85,
      melee: M.Pt && M.Pt.shashka ? 'shashka' : 'sword',
      gear: { helm: 'papakha', body: 'kaftan', beard: 1, weapon: M.Pt && M.Pt.shashka ? 'shashka' : 'sword', missile: 'musket', shield: null },
      pal: { cloth: ['#4a4034', '#3d352a'], trousers: ['#3a3228'], trim: '#843024', leather: '#2e2218', hat: '#26201a', helm: '#26201a' },
    }),
    // 7. Don Cossack (Papakha + Cherkesska + Lance!)
    cloneUnitTemplate(baseLight, {
      key: 'cossack',
      name: 'DON COSSACK',
      share: 0.06,
      cost: Math.max(18, baseLight.cost || 24),
      morale: 82,
      steady: 1.22,
      fear: 0.44,
      _napRole: 'cav_light',
      _napSkill: 0.86,
      melee: 'lance',
      mount: ALL_NAPOLEONIC_COATS.slice(),
      build: { sc: 1.0, rad: 0.8, hp: 158, spd: 2.15, pow: 1.24 },
      gear: { helm: 'papakha', body: 'cherkesska', beard: 1, weapon: 'spear', shield: null },
      pal: { cloth: ['#1d3556', '#182b46'], trousers: ['#1d3556'], trim: '#c42c2c', leather: '#2a2018', hat: '#1e1a16', helm: '#1e1a16' },
    }),
    // 8. Russian Cuirassier (White coat + black steel cuirass + raupenhelm/cuirhelm + palasch)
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
      gear: { helm: 'cuirhelm', body: 'cuirasspr', weapon: 'sword', plume: '#1c1c1e', shield: null },
      pal: { cloth: ['#e2dbd0', '#d8d0c2'], trousers: ['#e2dbd0'], trim: '#b32420', leather: '#2b2016', helm: '#1b1b1c' },
    }),
    // 9. Russian Hussar (Sumsky / Akhtyrsky — braided dolman + hussar shako + sabre)
    cloneUnitTemplate(baseLight, {
      key: 'hussar',
      name: 'HUSSAR',
      share: 0.05,
      cost: baseLight.cost || 24,
      morale: 78,
      steady: 1.16,
      fear: 0.34,
      _napRole: 'cav_light',
      _napSkill: 0.84,
      gear: { helm: 'hussarshako', body: 'dolman', weapon: 'sword', plume: '#f0e8d6', shield: null },
      pal: { cloth: ['#6a2226', '#5a1b1f'], trousers: ['#d8d0bc'], trim: '#e0b84e', leather: '#2e2018', helm: '#1c1b1c' },
    }),
    // 10. Officer (Bicorne + green habit + gold sash/epaulets)
    cloneUnitTemplate(baseOfficer, {
      key: 'officer',
      name: 'OFFICER',
      share: 0.03,
      _napRole: 'officer',
      _napSkill: 0.92,
      gear: { helm: 'bicorne', body: 'prcoat', weapon: 'sword', missile: 'flintlock', cockade: '#e8e4da', shield: null },
      pal: Object.assign({}, greenPal, { trim: '#e6be50' }),
    }),
    // 11. Regimental Standard Bearer (Custom Imperial Eagle Banner!)
    cloneUnitTemplate(baseStd, {
      key: 'colours',
      name: 'REGIMENTAL STANDARD',
      share: 0.02,
      _napRole: 'standard',
      _napSkill: 0.85,
      gear: { helm: lineHelm, body: 'prcoat', weapon: 'sword', missile: null, banner: 1, plume: '#ece8dc', shield: null },
      pal: Object.assign({}, greenPal, { trim: '#e6be50' }),
    }),
  ];

  // 12–14. Properly Wired Artillery Batteries (rank: 'gun', crewType: 'gunner', build: {sc:1, rad:0.9, hp:1, spd:0}) + Crew Template!
  const makeGunEntry = (key, name, gunId, crewCount, count, trimCol) => {
    if (baseGun && baseGun.rank === 'gun') {
      return cloneUnitTemplate(baseGun, {
        key,
        name,
        count,
        rank: 'gun',
        gun: gunId,
        crew: crewCount,
        crewType: 'gunner',
        _napRole: 'artillery',
        _napSkill: 0.89,
      });
    }
    return {
      key,
      name,
      count,
      rank: 'gun',
      gun: gunId,
      crew: crewCount,
      crewType: 'gunner',
      build: { sc: 1, rad: 0.9, hp: 1, spd: 0 },
      gear: { helm: 'bare', body: 'tunic', weapon: null, shield: null },
      melee: 'fists',
      defence: {},
      _napRole: 'artillery',
      _napSkill: 0.89,
      pal: Object.assign({}, greenPal, { trim: trimCol || '#c84228' }),
    };
  };

  units.push(
    makeGunEntry('gun', '12-PDR UNICORN (5 CREW)', M.Jt && M.Jt.russia12pdr ? 'russia12pdr' : 'eightpdr', 5, 2, '#c84228'),
    makeGunEntry('canister6pdr', '6-PDR CANISTER (4 CREW)', M.Jt && M.Jt.canister6pdr ? 'canister6pdr' : 'sixpdrpr', 4, 1, '#c84228'),
    makeGunEntry('howitzer12', '1/2-PUD HOWITZER (5 CREW)', M.Jt && M.Jt.unicorn12how ? 'unicorn12how' : (baseHow ? baseHow.gun : 'sevenpdr'), 5, 1, '#d8b24c'),
  );

  // Required Crewman Template (key: 'gunner', rank: 'crew', count: 0)
  if (baseCrew) {
    units.push(
      cloneUnitTemplate(baseCrew, {
        key: 'gunner',
        name: 'RUSSIAN ARTILLERY CREW',
        count: 0,
        rank: 'crew',
        crew: 1,
        _napRole: 'crew',
        _napSkill: 0.84,
        gear: { helm: lineHelm, body: 'prcoat', weapon: 'sword', plume: '#b32420', shield: null },
        pal: Object.assign({}, greenPal, { cloth: ['#1d3622', '#223e27'], trim: '#c84228' }),
      }),
    );
  }

  for (const u of units) delete u.elan;

  wt.russia1812 = {
    name: 'IMPERIAL RUSSIA 1812',
    short: 'RUSSIA 1812',
    pool: true,
    banner: M.lA && M.lA.russia1812 ? 'russia1812' : (src.banner || 'prussia'),
    hud: '#5b8a4a',
    doctrine: 'hold',
    cry: 'out',
    era: 'napoleonic',
    cohesion: 'tight',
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
      hurt: ['Я РАНЕН!', 'ПЕРЕВЯЖИТЕ!'],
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

function polishGrandeArmee(M) {
  const ga = M.wt && M.wt.grandearmee;
  if (!ga || !Array.isArray(ga.units)) return;
  for (const u of ga.units) {
    if (u && u.key === 'garde' && u.pal) {
      u.pal.trim = '#e6c25a';
    }
  }
}

export function initArtilleryAndMaps(M, registry) {
  const syncArtilleryGlobals = () => {
    const on = cfg.enabled && cfg.canisterAndBrutalArtillery;
    window.__smmCanisterPellets = on ? 44 : 26;
    window.__smmCanisterSpread = on ? 0.19 : 0.1;
    window.__smmCanisterVSpread = on ? 0.055 : 0.035;
    window.__smmRoundSpread = on ? 0.036 : 0.008;
    window.__smmShellSpread = on ? 0.044 : 0.012;
    window.__smmCannonVelVar = on ? 0.1 : 0.02;
  };
  syncArtilleryGlobals();

  registerCustom1812Gfx(M);
  if (cfg.historicMapsAndRussia) {
    registerRussia1812(M);
    installBespokeHistoricMaps(M);
  }
  polishGrandeArmee(M);
  applyExtraHorseCoats(M);

  // Enhance artillery & canister impacts with volumetric smoke, shockwave knockback, cries, & morale shock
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
        const isCanister = dmg >= 35 && dmg <= 78 && att.x != null && Math.hypot(this.x - att.x, this.z - att.z) < 62;
        const mult = isCanister ? 1.28 : 1.2;
        dmg *= mult;
        const nx = dx || 0;
        const nz = dz || 0;
        if (this.kbx != null) {
          this.kbx += nx * (isCanister ? 2.6 : 3.4);
          this.kbz += nz * (isCanister ? 2.6 : 3.4);
        }
        if (M.wbe) {
          M.wbe(this, (isCanister ? 15 : 20) * (cfg.moraleShockScale || 1.2), 'artillery');
        }
        if (M.MO && M.jn && M.jn() < 0.42) {
          M.MO(this.x, (this.y || 0) + 1.0, this.z);
        }
        if (M.jn && M.jn() < 0.35) {
          spawnBattleSmoke(M, this.x, this.z, 12, 7.2);
        }
        if (cfg.russianLabels && M.M3 && M.jn && M.jn() < 0.16) {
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
      syncArtilleryGlobals();
      if (isNapoleonicBattle(M) && cfg.extraHorses) {
        applyExtraHorseCoats(M);
      }
    }
  });
}
