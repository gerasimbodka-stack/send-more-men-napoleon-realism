// Napoleonic Realism Overhaul v3.0 — Weapons, Units, Artillery & Doctrines

export function applyNapoleonicData(M) {
  const { Pt, Gt, Jt, wt, Uc, Ly } = M;

  // 0. Keep muskets TWO-HANDED at chest / port-arms level (NEVER raised above/next to head while marching or waiting!)
  if (Ly) {
    if (Ly.shoulder) Object.assign(Ly.shoulder, { a: -0.30, gx: -1.8, gy: 10.2, two: 1 });
    if (Ly.ready) Object.assign(Ly.ready, { a: -0.18, gx: -2.2, gy: 9.4, two: 1 });
    if (Ly.charge) Object.assign(Ly.charge, { a: 0.08, gx: -2.8, gy: 7.6, two: 1 });
  }
  if (M.Kb) {
    if (M.Kb.shoulder) Object.assign(M.Kb.shoulder, { a: -0.30, gx: -1.8, gy: 10.2, two: 1 });
    if (M.Kb.ready) Object.assign(M.Kb.ready, { a: -0.18, gx: -2.2, gy: 9.4, two: 1 });
    if (M.Kb.charge) Object.assign(M.Kb.charge, { a: 0.08, gx: -2.8, gy: 7.6, two: 1 });
  }

  // 1. Custom Bayonet Fencing Attacks (crisp windup & strong lunge/push)
  if (Uc) {
    Uc.bayo_thrust = {
      wind: 0.19,
      act: 0.09,
      rec: 0.19,
      dmg: 16,
      lunge: 12,
      push: 1,
      wp: { lean: -0.24, crouch: 2, hipOff: -6, head: 0.05, aS: 2.55, aE: -2.4, wA: -0.08 },
      sp: { lean: 0.34, crouch: 3, hipOff: 8, aS: 0.12, aE: 0, wA: 0 },
      fp: { lean: 0.32, crouch: 3, hipOff: 7, aS: 0.22, aE: 0.05, wA: 0.04 },
    };

    Uc.bayo_riposte = {
      wind: 0.11,
      act: 0.08,
      rec: 0.15,
      dmg: 22,
      lunge: 15,
      push: 1,
      wp: { lean: -0.2, crouch: 2, hipOff: -5, head: 0.04, aS: 2.6, aE: -2.45, wA: -0.05 },
      sp: { lean: 0.38, crouch: 4, hipOff: 9, aS: 0.08, aE: 0, wA: 0 },
      fp: { lean: 0.34, crouch: 4, hipOff: 8, aS: 0.18, aE: 0.04, wA: 0.04 },
    };

    Uc.bayo_butt = {
      wind: 0.17,
      act: 0.09,
      rec: 0.21,
      dmg: 12,
      lunge: 8,
      push: 1,
      knock: 1,
      wp: { lean: -0.2, crouch: 3, hipOff: -3, head: -0.08, aS: -1.45, aE: -0.95, wA: 0.3 },
      sp: { lean: 0.38, crouch: 4, hipOff: 6, aS: 0.42, aE: -0.18, wA: -0.35 },
      fp: { lean: 0.3, crouch: 4, hipOff: 5, aS: 0.65, aE: -0.1, wA: -0.2 },
    };

    Uc.bayo_sweep = {
      wind: 0.15,
      act: 0.1,
      rec: 0.18,
      dmg: 14,
      lunge: 9,
      push: 1,
      wp: { lean: -0.16, crouch: 2, hipOff: -6, head: 0.06, aS: 1.95, aE: -1.85, wA: -0.32 },
      sp: { lean: 0.28, crouch: 3, hipOff: 7, aS: 0.32, aE: 0.12, wA: 0.28 },
      fp: { lean: 0.2, crouch: 3, hipOff: 5, aS: 0.52, aE: 0.15, wA: 0.22 },
    };

    Uc.bayo_brace_stab = {
      wind: 0.13,
      act: 0.09,
      rec: 0.18,
      dmg: 23,
      lunge: 11,
      push: 1,
      wp: { lean: -0.18, crouch: 5, hipOff: -6, head: -0.12, aS: 2.35, aE: -2.2, wA: -0.22 },
      sp: { lean: 0.3, crouch: 4, hipOff: 9, aS: -0.38, aE: 0.04, wA: -0.18 },
      fp: { lean: 0.24, crouch: 4, hipOff: 7, aS: -0.24, aE: 0.08, wA: -0.12 },
    };

    Uc.bayo_overhead = {
      wind: 0.2,
      act: 0.1,
      rec: 0.21,
      dmg: 20,
      lunge: 13,
      push: 1,
      wp: { lean: -0.28, crouch: 1, hipOff: -4, head: -0.1, aS: -1.75, aE: -1.15, wA: 0.24 },
      sp: { lean: 0.42, crouch: 5, hipOff: 8, aS: 0.34, aE: -0.1, wA: -0.14 },
      fp: { lean: 0.34, crouch: 5, hipOff: 6, aS: 0.56, aE: -0.04, wA: -0.08 },
    };

    Uc.bayo_high_parry = {
      wind: 0.1,
      act: 0.08,
      rec: 0.14,
      dmg: 11,
      lunge: 6,
      push: 1,
      wp: { lean: -0.14, crouch: 2, hipOff: -5, head: 0.02, aS: -1.6, aE: -1.4, wA: -0.35 },
      sp: { lean: 0.2, crouch: 2, hipOff: 5, aS: -0.75, aE: -0.15, wA: 0.22 },
      fp: { lean: 0.18, crouch: 2, hipOff: 4, aS: -0.45, aE: -0.1, wA: 0.14 },
    };

    Uc.bayo_low_parry = {
      wind: 0.1,
      act: 0.08,
      rec: 0.15,
      dmg: 12,
      lunge: 7,
      push: 1,
      wp: { lean: -0.12, crouch: 4, hipOff: -5, head: 0.06, aS: 1.9, aE: -1.7, wA: 0.28 },
      sp: { lean: 0.26, crouch: 4, hipOff: 6, aS: 0.65, aE: -0.1, wA: -0.26 },
      fp: { lean: 0.22, crouch: 3, hipOff: 5, aS: 0.45, aE: 0.0, wA: -0.16 },
    };

    Uc.bayo_impale = {
      wind: 0.21,
      act: 0.11,
      rec: 0.23,
      dmg: 26,
      lunge: 16,
      push: 1,
      wp: { lean: -0.3, crouch: 3, hipOff: -8, head: 0.04, aS: 2.68, aE: -2.52, wA: -0.06 },
      sp: { lean: 0.44, crouch: 4, hipOff: 12, aS: 0.06, aE: 0, wA: 0 },
      fp: { lean: 0.36, crouch: 4, hipOff: 10, aS: 0.16, aE: 0.04, wA: 0.02 },
    };

    Uc.bayo_flinch = {
      wind: 0.11,
      act: 0.08,
      rec: 0.17,
      dmg: 10,
      lunge: 4,
      push: 1,
      knock: 1,
      wp: { lean: -0.24, crouch: 4, hipOff: -4, head: -0.12, aS: -1.25, aE: -1.1, wA: 0.38 },
      sp: { lean: 0.28, crouch: 3, hipOff: 4, aS: 0.36, aE: -0.12, wA: -0.28 },
      fp: { lean: 0.22, crouch: 3, hipOff: 3, aS: 0.5, aE: -0.06, wA: -0.18 },
    };
  }

  // 2. Overhaul Bayonet & Napoleonic Melee Weapons
  if (Pt) {
    Pt.bayonet = {
      attacks: ['bayo_thrust', 'bayo_impale', 'lunge', 'poke', 'bayo_sweep', 'bayo_overhead', 'bayo_high_parry', 'bayo_low_parry'],
      w: [0.24, 0.16, 0.16, 0.12, 0.1, 0.1, 0.06, 0.06],
      reach: 2.6,
      cut: 0.1,
      parry: 0.38,
      shDmg: 0.9,
      twoHand: 1,
    };
    if (Pt.lance) {
      Pt.lance.reach = 3.0;
      Pt.lance.parry = 0.12;
      Pt.lance.shDmg = 1.65;
    }
    if (Pt.palasch) {
      Pt.palasch.reach = 1.98;
      Pt.palasch.parry = 0.34;
    }
    if (Pt.sabre) {
      Pt.sabre.reach = 1.8;
      Pt.sabre.parry = 0.34;
      Pt.sabre.cut = 0.45;
    }
    if (Pt.shashka) {
      Pt.shashka.reach = 1.85;
      Pt.shashka.parry = 0.3;
      Pt.shashka.cut = 0.48;
    }
  }

  // 3. Overhaul Black Powder Firearms (realistic wounding & endurance instead of constant 1-shot kills)
  if (Gt) {
    if (Gt.line) {
      Object.assign(Gt.line, {
        range: [4, 78],
        dmg: [24, 46],
        volley: [1.3, 2.0],
        reload: 5.5,
        speed: 112,
        acc: 0.78,
        bp: 1,
        ranks: 1,
      });
    }
    if (Gt.voltige) {
      Object.assign(Gt.voltige, {
        range: [0, 84],
        dmg: [22, 42],
        reload: 5.6,
        speed: 115,
        spread: 0.015,
        acc: 0.78,
        bp: 1,
      });
    }
    if (Gt.baker) {
      Object.assign(Gt.baker, {
        range: [0, 134],
        dmg: [36, 62],
        reload: 10.2,
        speed: 132,
        spread: 0.004,
        acc: 0.62,
        bp: 1,
        cut: 0.15,
      });
    }
    if (Gt.flintlock) {
      Object.assign(Gt.flintlock, {
        range: [2, 28],
        dmg: [22, 40],
        reload: 9.0,
        speed: 102,
      });
    }
  }

  // 4. Overhaul Napoleonic Artillery (Imperfect 1812 Smoothbores — terrifying canister & realistic scatter)
  if (Jt) {
    if (Jt.eightpdr) Object.assign(Jt.eightpdr, { range: 150, canR: 50, v: 76, rate: 1.08 });
    if (Jt.ninepdr) Object.assign(Jt.ninepdr, { range: 155, canR: 52, v: 78, rate: 1.02 });
    if (Jt.sixpdrpr) Object.assign(Jt.sixpdrpr, { range: 142, canR: 48, v: 74, rate: 1.12 });
    if (Jt.sixpouce) Object.assign(Jt.sixpouce, { range: 144, canR: 46, v: 44, rate: 1.0 });
    if (Jt.fivehalf) Object.assign(Jt.fivehalf, { range: 146, canR: 46, v: 46, rate: 1.0 });
    if (Jt.sevenpdr) Object.assign(Jt.sevenpdr, { range: 140, canR: 45, v: 44, rate: 1.05 });

    // Russian 1812 12-PDR Unicorn (Единорог), 6-PDR Canister Battery, & 1/2-PUD Howitzer
    if (Jt.eightpdr && !Jt.russia12pdr) {
      Jt.russia12pdr = {
        name: '12-PDR UNICORN',
        len: 33,
        bore: 7,
        metal: '#9a7840',
        carriage: '#2f4528',
        range: 158,
        canR: 54,
        v: 80,
        shell: 1,
        swell: 1,
        rate: 1.05,
        crew: 5,
      };
    }
    if (Jt.sixpdrpr && !Jt.canister6pdr) {
      Jt.canister6pdr = {
        name: '6-PDR CANISTER',
        len: 28,
        bore: 6,
        metal: '#a47e42',
        carriage: '#2f4528',
        range: 136,
        canR: 56,
        v: 74,
        shell: 0,
        rate: 1.25,
        crew: 4,
      };
    }
    if (Jt.sevenpdr && !Jt.unicorn12how) {
      Jt.unicorn12how = {
        name: '1/2-PUD HOWITZER',
        len: 22,
        bore: 9,
        metal: '#9a7840',
        carriage: '#2f4528',
        range: 146,
        canR: 46,
        v: 44,
        shell: 1,
        how: 1,
        rate: 1.02,
        crew: 5,
      };
    }
  }

  // 5. Enrich Napoleonic Armies & Unit Templates (Distinct Historical Training Tiers; NO solo elan!)
  const patchArmy = (key, spec) => {
    const army = wt && wt[key];
    if (!army) return;
    army._napDoctrineForm = spec.doctrineForm;
    army.form = 'line';
    army.lineFire = spec.lineFire;
    army.doctrine = spec.doctrine;
    army.cohesion = 'tight';

    for (const u of army.units || []) {
      const role = spec.roles[u.key];
      if (role) u._napRole = role;
      delete u.elan;

      if (!u._napHpScaled && u.build && typeof u.build.hp === 'number' && !u.gun && u.rank !== 'gun') {
        u._napHpScaled = 1;
        const mult = (u.key === 'garde' || u.key === 'guard' || u.key === 'pavlovsk' || u.key === 'highland' || u.key === 'grenadier')
          ? 1.28
          : (u.key === 'landwehr' || u.key === 'opolchenie')
            ? 1.12
            : 1.22;
        u.build.hp = Math.round(u.build.hp * mult);
      }

      if (!u.defence) u.defence = {};
      if (u.key === 'garde' || u.key === 'guard') {
        u._napSkill = 1.0;
        u.morale = 94;
        u.steady = 1.55;
        u.nerve = 0.55;
        u.defence.parry = 0.4;
      } else if (u.key === 'pavlovsk' || u.key === 'highland' || u.key === 'grenadier') {
        u._napSkill = 0.94;
        u.morale = 88;
        u.steady = 1.44;
        u.nerve = 0.44;
        u.defence.parry = 0.36;
      } else if (u.key === 'line' || u.key === 'ligne') {
        u._napSkill = key === 'peninsula' ? 0.89 : key === 'russia1812' ? 0.86 : 0.84;
        u.morale = key === 'peninsula' ? 78 : key === 'russia1812' ? 78 : 74;
        u.steady = key === 'peninsula' ? 1.35 : 1.26;
        u.nerve = key === 'peninsula' ? 0.3 : 0.24;
        u.defence.parry = 0.32;
      } else if (u.key === 'landwehr' || u.key === 'opolchenie') {
        u._napSkill = u.key === 'opolchenie' ? 0.52 : 0.48;
        u.morale = u.key === 'opolchenie' ? 58 : 54;
        u.steady = 0.9;
        u.nerve = 0.08;
        u.defence.parry = 0.18;
      } else if (u.key === 'voltigeur' || u.key === 'rifle' || u.key === 'jaeger' || u.key === 'partisan') {
        u._napSkill = u.key === 'rifle' ? 0.93 : u.key === 'jaeger' ? 0.88 : 0.83;
        u.morale = 74;
        u.steady = 1.15;
        u.defence.parry = u.key === 'rifle' ? 0.3 : 0.27;
      } else if (u.key === 'cuirassier' || u.key === 'heavyd') {
        u._napSkill = 0.91;
        u.morale = 85;
        u.steady = 1.35;
        u.nerve = 0.38;
        u.fear = 0.48;
      } else if (u.key === 'lancer' || u.key === 'cossack') {
        u._napSkill = 0.86;
        u.morale = 80;
        u.fear = 0.42;
      } else if (u.key === 'hussar' || u.key === 'dragoon') {
        u._napSkill = 0.83;
        u.morale = 75;
        u.fear = 0.34;
      } else if (u._napSkill == null) {
        u._napSkill = 0.78;
      }
    }
  };

  patchArmy('grandearmee', {
    doctrineForm: 'column',
    doctrine: 'attack',
    lineFire: { ranks: 3 },
    roles: {
      ligne: 'line',
      voltigeur: 'skirmish',
      garde: 'elite',
      officer: 'officer',
      eagle: 'standard',
      hussar: 'cav_light',
      cuirassier: 'cav_heavy',
      lancer: 'cav_lancer',
      gunner: 'crew',
    },
  });

  patchArmy('peninsula', {
    doctrineForm: 'line',
    doctrine: 'hold',
    lineFire: { ranks: 2 },
    roles: {
      line: 'line',
      rifle: 'skirmish',
      highland: 'elite',
      officer: 'officer',
      colours: 'standard',
      dragoon: 'cav_light',
      heavyd: 'cav_heavy',
      gunner: 'crew',
    },
  });

  patchArmy('prussians', {
    doctrineForm: 'column',
    doctrine: 'attack',
    lineFire: { ranks: 3 },
    roles: {
      line: 'line',
      grenadier: 'elite',
      jaeger: 'skirmish',
      landwehr: 'militia',
      officer: 'officer',
      colours: 'standard',
      cuirassier: 'cav_heavy',
      hussar: 'cav_light',
      gunner: 'crew',
    },
  });
}
