// Napoleonic Realism Overhaul — Weapons, Units, Artillery & Doctrines

export function applyNapoleonicData(M) {
  const { Pt, Gt, Jt, wt, Uc } = M;

  // 1. Custom Bayonet Fencing Attacks (crisp windup & strong lunge/push)
  if (Uc) {
    Uc.bayo_thrust = {
      wind: 0.2,
      act: 0.09,
      rec: 0.2,
      dmg: 16,
      lunge: 12,
      push: 1,
      wp: { lean: -0.24, crouch: 2, hipOff: -6, head: 0.05, aS: 2.55, aE: -2.4, wA: -0.08 },
      sp: { lean: 0.34, crouch: 3, hipOff: 8, aS: 0.12, aE: 0, wA: 0 },
      fp: { lean: 0.32, crouch: 3, hipOff: 7, aS: 0.22, aE: 0.05, wA: 0.04 },
    };

    Uc.bayo_riposte = {
      wind: 0.12,
      act: 0.08,
      rec: 0.16,
      dmg: 21,
      lunge: 14,
      push: 1,
      wp: { lean: -0.2, crouch: 2, hipOff: -5, head: 0.04, aS: 2.6, aE: -2.45, wA: -0.05 },
      sp: { lean: 0.38, crouch: 4, hipOff: 9, aS: 0.08, aE: 0, wA: 0 },
      fp: { lean: 0.34, crouch: 4, hipOff: 8, aS: 0.18, aE: 0.04, wA: 0.04 },
    };

    Uc.bayo_butt = {
      wind: 0.18,
      act: 0.09,
      rec: 0.22,
      dmg: 12,
      lunge: 8,
      push: 1,
      knock: 1,
      wp: { lean: -0.2, crouch: 3, hipOff: -3, head: -0.08, aS: -1.45, aE: -0.95, wA: 0.3 },
      sp: { lean: 0.38, crouch: 4, hipOff: 6, aS: 0.42, aE: -0.18, wA: -0.35 },
      fp: { lean: 0.3, crouch: 4, hipOff: 5, aS: 0.65, aE: -0.1, wA: -0.2 },
    };

    // High-guard bayonet sweep (knocks aside flanking foes / pushes crowd back)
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

    // Rising anti-cavalry brace stab (low kneeling guard snapping upward into riders)
    Uc.bayo_brace_stab = {
      wind: 0.14,
      act: 0.09,
      rec: 0.19,
      dmg: 22,
      lunge: 11,
      push: 1,
      wp: { lean: -0.18, crouch: 5, hipOff: -6, head: -0.12, aS: 2.35, aE: -2.2, wA: -0.22 },
      sp: { lean: 0.3, crouch: 4, hipOff: 9, aS: -0.38, aE: 0.04, wA: -0.18 },
      fp: { lean: 0.24, crouch: 4, hipOff: 7, aS: -0.24, aE: 0.08, wA: -0.12 },
    };

    // Overhead plunging bayonet strike (crushing downward lunge in melee & charges)
    Uc.bayo_overhead = {
      wind: 0.21,
      act: 0.1,
      rec: 0.22,
      dmg: 19,
      lunge: 13,
      push: 1,
      wp: { lean: -0.28, crouch: 1, hipOff: -4, head: -0.1, aS: -1.75, aE: -1.15, wA: 0.24 },
      sp: { lean: 0.42, crouch: 5, hipOff: 8, aS: 0.34, aE: -0.1, wA: -0.14 },
      fp: { lean: 0.34, crouch: 5, hipOff: 6, aS: 0.56, aE: -0.04, wA: -0.08 },
    };
  }

  // 2. Overhaul Bayonet & Napoleonic Melee Weapons
  if (Pt) {
    Pt.bayonet = {
      attacks: ['bayo_thrust', 'lunge', 'poke', 'bayo_sweep', 'bayo_overhead'],
      w: [0.34, 0.22, 0.16, 0.14, 0.14],
      reach: 2.35,
      cut: 0.08,
      parry: 0.32,
      shDmg: 0.85,
      twoHand: 1,
    };
    if (Pt.lance) {
      Pt.lance.reach = 2.95;
      Pt.lance.parry = 0.12;
      Pt.lance.shDmg = 1.6;
    }
    if (Pt.palasch) {
      Pt.palasch.reach = 1.95;
      Pt.palasch.parry = 0.32;
    }
    if (Pt.sabre) {
      Pt.sabre.reach = 1.75;
      Pt.sabre.parry = 0.33;
      Pt.sabre.cut = 0.45;
    }
  }

  // 3. Overhaul Black Powder Firearms
  if (Gt) {
    if (Gt.line) {
      Object.assign(Gt.line, {
        range: [4, 74],
        dmg: [52, 80],
        volley: [1.3, 2.0],
        reload: 5.6,
        speed: 112,
        acc: 0.8,
        bp: 1,
        ranks: 1,
      });
    }
    if (Gt.voltige) {
      Object.assign(Gt.voltige, {
        range: [0, 78],
        dmg: [50, 76],
        reload: 5.4,
        speed: 115,
        spread: 0.016,
        acc: 0.78,
        bp: 1,
      });
    }
    if (Gt.baker) {
      Object.assign(Gt.baker, {
        range: [0, 128],
        dmg: [65, 95],
        reload: 10.5,
        speed: 132,
        spread: 0.0045,
        acc: 0.55,
        bp: 1,
        cut: 0.15,
      });
    }
    if (Gt.flintlock) {
      Object.assign(Gt.flintlock, {
        range: [2, 26],
        dmg: [45, 68],
        reload: 9.0,
        speed: 102,
      });
    }
  }

  // 4. Overhaul Napoleonic Artillery
  if (Jt) {
    if (Jt.eightpdr) Object.assign(Jt.eightpdr, { range: 145, canR: 42, v: 86, rate: 1.05 });
    if (Jt.ninepdr) Object.assign(Jt.ninepdr, { range: 150, canR: 44, v: 88, rate: 1.0 });
    if (Jt.sixpdrpr) Object.assign(Jt.sixpdrpr, { range: 138, canR: 40, v: 84, rate: 1.1 });
    if (Jt.sixpouce) Object.assign(Jt.sixpouce, { range: 140, canR: 38 });
    if (Jt.fivehalf) Object.assign(Jt.fivehalf, { range: 142, canR: 38 });
    if (Jt.sevenpdr) Object.assign(Jt.sevenpdr, { range: 136, canR: 36 });
  }

  // 5. Enrich Napoleonic Armies & Unit Templates (Distinct Historical Training Tiers; NO solo elan!)
  const patchArmy = (key, spec) => {
    const army = wt && wt[key];
    if (!army) return;
    army._napDoctrineForm = spec.doctrineForm;
    // Prevent vanilla lineFire from blindly converting 'column' into instant suicide charge
    army.form = 'line';
    army.lineFire = spec.lineFire;
    army.doctrine = spec.doctrine;

    for (const u of army.units || []) {
      const role = spec.roles[u.key];
      if (role) u._napRole = role;
      // Ensure vanilla's solo QRe charge (via u.elan) stays OFF so soldiers never break formation randomly
      delete u.elan;

      if (!u.defence) u.defence = {};
      if (u.key === 'garde') {
        u._napSkill = 1.0;
        u.morale = 90;
        u.steady = 1.5;
        u.nerve = 0.5;
        u.defence.parry = 0.38;
      } else if (u.key === 'highland') {
        u._napSkill = 0.94;
        u.morale = 85;
        u.steady = 1.4;
        u.nerve = 0.4;
        u.defence.parry = 0.35;
      } else if (u.key === 'grenadier') {
        u._napSkill = 0.9;
        u.morale = 82;
        u.steady = 1.32;
        u.nerve = 0.35;
        u.defence.parry = 0.34;
      } else if (u.key === 'line' || u.key === 'ligne') {
        // Regular drilled line infantry (British 2-rank musketry slightly steadier, French 3-rank balanced)
        u._napSkill = key === 'peninsula' ? 0.88 : 0.84;
        u.morale = key === 'peninsula' ? 76 : 72;
        u.steady = key === 'peninsula' ? 1.32 : 1.2;
        u.nerve = key === 'peninsula' ? 0.28 : 0.2;
        u.defence.parry = 0.3;
      } else if (u.key === 'landwehr') {
        // Militia: noticeably less accurate, slower reload, weaker parry & lower morale
        u._napSkill = 0.45;
        u.morale = 52;
        u.steady = 0.85;
        u.nerve = 0.05;
        u.defence.parry = 0.18;
      } else if (u.key === 'voltigeur' || u.key === 'rifle' || u.key === 'jaeger') {
        u._napSkill = u.key === 'rifle' ? 0.92 : 0.82;
        u.morale = 70;
        u.steady = 1.12;
        u.defence.parry = u.key === 'rifle' ? 0.3 : 0.26;
      } else if (u.key === 'cuirassier' || u.key === 'heavyd') {
        u._napSkill = 0.9;
        u.morale = 82;
        u.steady = 1.3;
        u.nerve = 0.35;
        u.fear = 0.45;
      } else if (u.key === 'lancer') {
        u._napSkill = 0.85;
        u.morale = 76;
        u.fear = 0.4;
      } else if (u.key === 'hussar' || u.key === 'dragoon') {
        u._napSkill = 0.82;
        u.morale = 72;
        u.fear = 0.3;
      } else {
        u._napSkill = 0.75;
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
    },
  });
}
