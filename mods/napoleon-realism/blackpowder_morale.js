// Napoleonic Realism Overhaul v3.0 — Black Powder Volumetric Smoke, Wet Misfires, Tiered Musket Wounds & Officer Drill
import {
  cfg,
  isNapoleonicUnit,
  isNapoleonicBattle,
  getUnitRole,
  isCavalry,
  dist2D,
  isPlayerControlled,
} from './config.js';
import { POSTURE, getEffectivePosture } from './formations_tactics.js';

export const bpState = {
  battleN: -1,
  smokeClouds: [],
  weatherKind: 'none',
  smokeLevel: 0,
  lastVolSmokeT: -99,
};

function resetBp(battleN) {
  bpState.battleN = battleN;
  bpState.smokeClouds = [];
  bpState.smokeLevel = 0;
  bpState.lastVolSmokeT = -99;
}

function getWeatherKind(M) {
  return (M.Ibe && M.Ibe.k) || 'none';
}

function isWetWeather(k) {
  return k === 'rain' || k === 'storm' || k === 'snow';
}

function getSmokeAt(x, z, now) {
  let density = 0;
  for (let i = bpState.smokeClouds.length - 1; i >= 0; i--) {
    const c = bpState.smokeClouds[i];
    const age = now - c.t;
    if (age > 12) {
      bpState.smokeClouds.splice(i, 1);
      continue;
    }
    const d = dist2D(x, z, c.x, c.z);
    if (d < c.r) {
      density += (1 - age / 12) * (1 - d / c.r);
    }
  }
  return Math.min(1, density);
}

export function spawnBattleSmoke(M, x, z, seconds = 11, maxRadius = 6.2) {
  if (!cfg.enabled || !cfg.volumetricSmoke) return;
  const now = M.bX ? M.bX.t : 0;
  if (bpState.smokeClouds.length < 95) {
    bpState.smokeClouds.push({ x, z, t: now, r: maxRadius });
  }
  // Spawn native 3D volumetric smoke bank if not throttled
  if (typeof M.PI === 'function') {
    const wArr = M.wI || [];
    const cap = cfg.largeScaleCompat && (M.Sb ? M.Sb.length : 0) > 1200 ? 18 : 34;
    if (wArr.length < cap && now - bpState.lastVolSmokeT > 0.14) {
      bpState.lastVolSmokeT = now;
      try {
        M.PI(x, z, { seconds, maxRadius });
      } catch (_) {}
    }
  }
}

function applyMusketWoundAndBrutality(M, victim, att, part, dmg) {
  if (
    !cfg.realisticMusketWounds ||
    !att ||
    !att.rng ||
    !att.rng.bp ||
    victim._via === 'melee' ||
    part === 'head'
  ) {
    return dmg;
  }

  const dAtt = dist2D(victim.x, victim.z, att.x, att.z);
  if (dAtt > 36) dmg *= 0.74;
  else if (dAtt > 20) dmg *= 0.88;

  // Engine stores max HP as `hpMax`! (Earlier versions mistakenly read `maxHp` which was undefined)
  if (!Number.isFinite(dmg)) return 0;
  const maxHp = victim.hpMax || victim.hp || 100;
  const remHp = victim.hp - dmg;

  if (remHp > 0) {
    const hpFrac = remHp / maxHp;
    const shockScale = cfg.moraleShockScale || 1.2;

    if (hpFrac < 0.84) {
      // Tier 1: Graze / Flesh wound
      if (!victim._napWounded) {
        victim._napWounded = 1;
        if (typeof victim.spd === 'number') victim.spd *= 0.86;
      }

      // Tier 2: Serious wound (limping, bleeding, cries of agony, witness morale shock)
      if (hpFrac < 0.58 && victim._napWounded < 2) {
        victim._napWounded = 2;
        if (typeof victim.spd === 'number') victim.spd *= 0.72; // cumulative ~0.62x speed limp!
        if (victim.bleed != null && victim.bleed <= 0) {
          victim.bleed = 1.6;
        }
        if (typeof victim.stagger === 'function' && M.jn && M.jn() < 0.55) {
          victim.stagger(0.45);
        }
      }

      // Tier 3: Critical gut/chest wound -> severe stagger & panic ripple
      if (hpFrac < 0.25 && victim._napWounded < 3) {
        victim._napWounded = 3;
        if (typeof victim.stagger === 'function') victim.stagger(0.72);
        if (cfg.antiWarBrutality && M.wbe) {
          M.wbe(victim, 12 * shockScale, 'wound');
          for (const near of M.ML(victim.x, victim.z, 3.6)) {
            if (near !== victim && near.team === victim.team && near.active && near.active()) {
              M.wbe(near, 3.5 * shockScale, 'wound');
            }
          }
        }
      } else if (cfg.antiWarBrutality && M.wbe) {
        M.wbe(victim, 6.5 * shockScale, 'wound');
      }

      // Anti-war suffering callouts
      if (cfg.antiWarBrutality && M.M3 && M.jn && M.jn() < (hpFrac < 0.5 ? 0.3 : 0.14)) {
        const dk = victim.D && victim.D.key;
        const wLines = dk === 'russia1812'
          ? ['Я РАНЕН!', 'ПЕРЕВЯЖИТЕ…', 'О, БОЖЕ…', 'БРАТЦЫ, ПОМОГИТЕ!', 'МАМА…', 'ЗА ЧТО?!']
          : dk === 'grandearmee'
            ? ['JE SUIS BLESSÉ!', 'MON DIEU…', 'MAMAN…', 'AIDEZ-MOI!']
            : dk === 'prussians'
              ? ['VERWUNDET!', 'MEIN GOTT…', 'HILFE!']
              : ['I AM HIT!', 'GOD HELP ME…', 'MEDIC…', 'MY LEG!'];
        M.M3(victim, wLines, 2);
      }
    }
  }
  return dmg;
}

export function initBlackPowderAndMorale(M, registry) {
  const Bb = M.Bb;
  if (!Bb || !Bb.prototype) return;

  // 1. Wet Misfires, Ballistic Lead & Smoke Haze on startShoot
  const origStartShoot = Bb.prototype.startShoot;
  if (typeof origStartShoot === 'function') {
    Bb.prototype.startShoot = function napStartShoot() {
      if (
        !cfg.enabled ||
        !cfg.blackPowderAndWeather ||
        !isNapoleonicUnit(this) ||
        !this.rng ||
        !this.rng.bp ||
        isPlayerControlled(this)
      ) {
        return origStartShoot.call(this);
      }

      if (this.reload > 0) {
        this.aiming = false;
        this.kneel = false;
        this.setState('idle');
        return;
      }
      if (this.rng.free && (this.mag || 0) <= 0) {
        this.reload = (this.rng.reload || 8) * (0.9 + M.jn() * 0.22);
        this.rlMax = this.reload;
        this.mag = this.rng.mag || 1;
        this.aiming = false;
        this.kneel = false;
        this.setState('idle');
        return;
      }

      const now = M.bX ? M.bX.t : 0;
      const wk = getWeatherKind(M);
      if (isWetWeather(wk)) {
        const misfireChance = wk === 'storm' ? 0.11 : wk === 'rain' ? 0.055 : 0.032;
        if (M.jn() < misfireChance) {
          this.reload = 1.35;
          this.rlMax = 1.35;
          this.cool = 0.45;
          this.aiming = false;
          this.setState('idle');
          const mw = this.muzzleWorld ? this.muzzleWorld() : [this.x, this.y + 1.4, this.z];
          if (M.MO) M.MO(mw[0], mw[1], mw[2]);
          if (M.tS) M.tS(mw[0], mw[1], mw[2], Math.cos(this.face), Math.sin(this.face));
          if (M.M3 && M.jn() < 0.24) {
            const dk = this.D && this.D.key;
            const msg = dk === 'russia1812'
              ? ['ОСЕЧКА!', 'ПОРОХ ОТСЫРЕЛ!']
              : dk === 'grandearmee'
                ? ['RATÉ!', 'POUDRE MOUILLÉE!']
                : dk === 'prussians'
                  ? ['VERSAGER!']
                  : ['MISFIRE!', 'FLASH IN THE PAN!'];
            M.M3(this, msg, 1);
          }
          return;
        }
      }

      const targetDist = this.target ? dist2D(this.x, this.z, this.target.x, this.target.z) : 99;
      if (!this._napFirstFired && targetDist < 42) {
        this._napFirstFireShot = true;
      }

      origStartShoot.call(this);

      if (this.act && this.act.shot && Number.isFinite(this.act.shot.dx) && Number.isFinite(this.act.shot.dz)) {
        const skill = this.T && this.T._napSkill != null ? this.T._napSkill : 0.8;
        if (this.target && this.target.active && this.target.active() && !this.rng.arc && Number.isFinite(this.target.x) && Number.isFinite(this.target.z)) {
          const tvx = Number.isFinite(this.target.vx3) ? this.target.vx3 : 0;
          const tvz = Number.isFinite(this.target.vz3) ? this.target.vz3 : 0;
          const tspd = Math.hypot(tvx, tvz);
          if (tspd > 1.4) {
            const leadT = (0.16 + targetDist / (this.rng.speed || 112)) * Math.min(1.0, 0.55 + skill * 0.45);
            const px = this.target.x + tvx * leadT - this.x;
            const pz = this.target.z + tvz * leadT - this.z;
            const pd = Math.hypot(px, pz) || 1;
            const ndx = this.act.shot.dx * 0.22 + (px / pd) * 0.78;
            const ndz = this.act.shot.dz * 0.22 + (pz / pd) * 0.78;
            if (Number.isFinite(ndx) && Number.isFinite(ndz) && Math.hypot(ndx, ndz) > 0.01) {
              this.act.shot.dx = ndx;
              this.act.shot.dz = ndz;
              const wantFace = Math.atan2(ndz, ndx);
              let diff = wantFace - (Number.isFinite(this.face) ? this.face : 0);
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              const turnK = getUnitRole(this) === 'skirmish' && targetDist > 30 ? 0.3 : 0.72;
              if (Number.isFinite(diff)) this.face = (Number.isFinite(this.face) ? this.face : 0) + diff * turnK;
            }
          }
        }

        const skillSpread = Math.max(0, (0.85 - skill) * 0.055);
        const woundSpread = this._napWounded ? 0.018 * this._napWounded : 0;
        let soloSpread = 0;
        if (cfg.soloAccuracyPenalty && getUnitRole(this) !== 'skirmish' && M.ML) {
          let nearAllies = 0;
          for (const a of M.ML(this.x, this.z, 3.4)) {
            if (a !== this && a.team === this.team && a.active && a.active()) {
              nearAllies++;
              if (nearAllies >= 2) break;
            }
          }
          if (nearAllies < 2) {
            soloSpread = 0.04;
            this._napSoloShot = true;
          } else {
            this._napSoloShot = false;
          }
        }
        const smoke = targetDist > 34 ? getSmokeAt(this.x, this.z, now) : 0;
        const hazeSpread = smoke * 0.02 + skillSpread + soloSpread + woundSpread;
        if (hazeSpread > 0) {
          this.act.shot.dx += (M.jn() - 0.5) * hazeSpread;
          this.act.shot.dz += (M.jn() - 0.5) * hazeSpread;
        }
      }
    };
  }

  // 2. Black Powder Volumetric Smoke Clouds, First-Fire Salvo & Wet/Officer Reload
  const origOnStrike = Bb.prototype.onStrike;
  if (typeof origOnStrike === 'function') {
    Bb.prototype.onStrike = function napOnStrike() {
      const wasShot = !!(
        cfg.enabled &&
        cfg.blackPowderAndWeather &&
        this.act &&
        this.act.A &&
        this.act.A.missile &&
        this.act.shot &&
        isNapoleonicUnit(this) &&
        this.rng &&
        this.rng.bp &&
        !isPlayerControlled(this)
      );
      const txArr = M.tx;
      const prevLen = txArr ? txArr.length : 0;

      origOnStrike.call(this);

      if (!wasShot) return;

      this._napShots = (this._napShots || 0) + 1;
      // Fix Bug #2: Drop aim immediately after firing so ramrod drill plays cleanly
      this.aiming = false;
      this.aimB = Math.min(this.aimB || 0, 0.25);

      const mw = this.muzzleWorld ? this.muzzleWorld() : [this.x, this.y + 1.4, this.z];
      if (M.MO) {
        M.MO(mw[0], mw[1], mw[2]);
        if (M.jn() < 0.55) {
          M.MO(mw[0] + M.Jn(-0.35, 0.35), mw[1] + 0.16, mw[2] + M.Jn(-0.35, 0.35));
        }
      }
      if (M.jn() < 0.34) {
        spawnBattleSmoke(M, mw[0] + Math.cos(this.face || 0) * 1.6, mw[2] + Math.sin(this.face || 0) * 1.6, 11, 6.0);
      }

      if (this._napFirstFireShot) {
        this._napFirstFireShot = false;
        this._napFirstFired = true;
        if (txArr && txArr.length > prevLen) {
          const ball = txArr[txArr.length - 1];
          if (ball && ball.sh === this) {
            ball.dmin *= 1.18;
            ball.dmax *= 1.18;
            ball.sup = 2.3;
            ball._napFirstFire = true;
          }
        }
      } else {
        this._napFirstFired = true;
      }

      if (this.rng.free && (this.mag || 0) <= 0 && this.reload <= 0) {
        this.reload = (this.rng.reload || 8) * (0.9 + M.jn() * 0.22);
        this.rlMax = this.reload;
        this.mag = this.rng.mag || 1;
      }

      if (this.reload > 0) {
        let rlMult = 1.0;
        const wk = getWeatherKind(M);
        if (wk === 'storm') rlMult += 0.26;
        else if (wk === 'rain') rlMult += 0.16;
        else if (wk === 'snow') rlMult += 0.08;

        if (this._napShots > 7) {
          rlMult += Math.min(0.18, (this._napShots - 7) * 0.022);
        }
        const skill = this.T && this.T._napSkill != null ? this.T._napSkill : 0.8;
        if (skill < 0.6) rlMult *= 1.18;
        else if (skill >= 0.92) rlMult *= 0.88;
        if (this._napOfficerNear) rlMult *= 0.84;
        if (this._napSoloShot && cfg.soloAccuracyPenalty) rlMult *= 1.12;
        if (this._napWounded >= 2) rlMult *= 1.22;
        if (getEffectivePosture(this) === POSTURE.LINE) rlMult *= 0.88;
        this.reload *= rlMult;
        this.rlMax = Math.max(this.rlMax || 0, this.reload);
      }
    };
  }

  // 3. Combined Arms, Cavalry Diamond Deflection & Tiered Realistic Musket Wounds
  const origTakeHit = Bb.prototype.takeHit;
  if (typeof origTakeHit === 'function') {
    Bb.prototype.takeHit = function napCombinedArmsTakeHit(att, part, dmg, dx, dz, cut, heavy) {
      if (!cfg.enabled) {
        return origTakeHit.call(this, att, part, dmg, dx, dz, cut, heavy);
      }

      if (isNapoleonicUnit(this)) {
        const role = getUnitRole(this);
        const posture = getEffectivePosture(this);

        if (
          cfg.cavalryOverhaul &&
          role === 'cav_heavy' &&
          att &&
          att.rng &&
          att.rng.bp &&
          part === 'chest' &&
          dist2D(this.x, this.z, att.x, att.z) > 28 &&
          att.rng.speed < 118
        ) {
          dmg *= 0.64;
        }

        const isHeavyShot = !this._via || this._via !== 'melee';
        if (isHeavyShot && dmg >= 42 && (posture === POSTURE.SQUARE || posture === POSTURE.COLUMN)) {
          dmg *= posture === POSTURE.SQUARE ? 1.32 : 1.18;
          if (cfg.moraleAndCommand && M.wbe) {
            M.wbe(this, 8 * (cfg.moraleShockScale || 1.15), 'artillery');
          }
        }
      }

      if (cfg.cavalryDiamondFormation && this._napInDiamond && isCavalry(this) && att && this._via !== 'melee' && dmg < 90) {
        if (M.sL && M.sL(att, this) === 'front') {
          dmg *= 0.66;
        }
      }

      dmg = applyMusketWoundAndBrutality(M, this, att, part, dmg);
      return origTakeHit.call(this, att, part, dmg, dx, dz, cut, heavy);
    };
  }

  // 4. Lancer & Hussar Cavalry Charge Shock
  const origResolveHit = Bb.prototype.resolveHit;
  if (typeof origResolveHit === 'function') {
    Bb.prototype.resolveHit = function napCavResolveHit(target) {
      if (!cfg.enabled || !cfg.cavalryOverhaul || !isNapoleonicUnit(this) || !isCavalry(this) || !target) {
        return origResolveHit.call(this, target);
      }
      const role = getUnitRole(this);
      const spd = Math.hypot(this.vx3 || 0, this.vz3 || 0);
      const origPow = this.pow || 1;
      if (role === 'cav_lancer' && spd > 2.6 && !target.napSquareBrace && !target.napHedgeBrace) {
        this.pow = origPow * 1.24;
      }
      try {
        origResolveHit.call(this, target);
      } finally {
        this.pow = origPow;
      }
      if (cfg.moraleAndCommand && M.wbe && target.alive) {
        const isFlank = M.sL && M.sL(this, target) !== 'front';
        const extra = (role === 'cav_light' && (isFlank || target.morS === 'broken') ? 13 : 6.5) * (cfg.moraleShockScale || 1.15);
        if (!target.napSquareBrace && !target.napHedgeBrace) {
          M.wbe(target, extra, 'cavalry');
        }
      }
    };
  }

  // 5. Eagle / Colour Bearer Loss Crisis on die()
  const origDie = Bb.prototype.die;
  if (typeof origDie === 'function') {
    Bb.prototype.die = function napDie(killer) {
      const wasAlive = this.alive;
      origDie.apply(this, arguments);
      if (!wasAlive || this.alive || !cfg.enabled || !cfg.moraleAndCommand || !isNapoleonicUnit(this)) {
        return;
      }
      const role = getUnitRole(this);
      if (role === 'standard') {
        const shockScale = cfg.moraleShockScale || 1.15;
        let shouted = false;
        for (const ally of M.ML(this.x, this.z, 28)) {
          if (ally.team === this.team && ally.active()) {
            if (M.wbe) M.wbe(ally, 18 * shockScale, 'leader');
            if (!shouted && M.M3) {
              shouted = true;
              const dk = this.D && this.D.key;
              const cry = dk === 'russia1812'
                ? ['СПАСАЙ ЗНАМЯ!']
                : dk === 'grandearmee'
                  ? ['SAUVEZ L AIGLE!']
                  : dk === 'prussians'
                    ? ['RETTET DIE FAHNE!']
                    : ['PROTECT THE COLOURS!'];
              M.M3(ally, cry, 3);
            }
          } else if (ally.team !== this.team && ally.active() && ally.mor != null) {
            ally.mor = Math.min(100, ally.mor + 12);
          }
        }
      }
    };
  }

  // 6. Per-step Officer / Standard Aura, Active Drill & Smoke Telemetry
  let lastAuraTick = -99;
  registry.stepHooks.push(() => {
    if (!cfg.enabled) return;
    if (!M.bX || M.bX.n !== bpState.battleN) {
      resetBp(M.bX ? M.bX.n : -1);
    }
    if (M.bX.phase !== 'fight' || !isNapoleonicBattle(M)) return;

    const now = M.bX.t;
    if (now - lastAuraTick < 0.45) return;
    lastAuraTick = now;

    bpState.weatherKind = getWeatherKind(M);
    let activeSmoke = 0;
    for (let i = bpState.smokeClouds.length - 1; i >= 0; i--) {
      const age = now - bpState.smokeClouds[i].t;
      if (age > 12) bpState.smokeClouds.splice(i, 1);
      else activeSmoke += 1 - age / 12;
    }
    const volCount = (M.wI && M.wI.length) || 0;
    bpState.smokeLevel = Math.min(100, Math.round(((activeSmoke + volCount * 1.4) / 22) * 100));

    if (!cfg.moraleAndCommand) return;

    const Sb = M.Sb || [];
    const leaders = [];
    for (const u of Sb) {
      if (!u.active() || !isNapoleonicUnit(u)) continue;
      u._napOfficerNear = false;
      const r = getUnitRole(u);
      if ((r === 'officer' || r === 'standard') && u.morS !== 'broken') {
        leaders.push(u);
      }
    }

    for (const ldr of leaders) {
      const canShoutDrill = now - (ldr._napDrillT || -99) > 9.0;
      let readyCount = 0;
      let enemyNear = null;
      for (const e of M.ML(ldr.x, ldr.z, 86)) {
        if (e.team !== ldr.team && e.active && e.active()) {
          enemyNear = e;
          break;
        }
      }
      for (const ally of M.ML(ldr.x, ldr.z, 24)) {
        if (ally === ldr || ally.team !== ldr.team || !ally.active()) continue;
        ally._napOfficerNear = true;
        if (ally.mor != null && ally.morB != null) {
          if (ally.morS === 'broken' && ally.mor > 15 && M.jn() < 0.18) {
            ally.morS = 'rally';
            ally.mor = Math.max(ally.mor, 42);
            ally.morT = 0;
            if (M.M3) {
              const rLines = (cfg.russianLabels && ldr.D && ldr.D.key === 'russia1812')
                ? ['К ЗНАМЕНИ!', 'НЕ ОТСТУПАТЬ!']
                : ['RALLY TO THE COLOURS!', 'STAND FIRM!'];
              M.M3(ldr, rLines, 2);
            }
          } else if (ally.mor < ally.morB) {
            ally.mor = Math.min(ally.morB, ally.mor + 1.8);
          }
        }
        // Active Officer Drill: steady aim alignment & inspire faster ramrod loading
        if (!ally.gun && !isCavalry(ally) && ally.morS !== 'broken') {
          if (enemyNear && ally.state === 'idle' && Math.hypot(ally.vx3 || 0, ally.vz3 || 0) < 0.9) {
            const wantAng = Math.atan2(enemyNear.z - ally.z, enemyNear.x - ally.x);
            let dAng = wantAng - (Number.isFinite(ally.face) ? ally.face : 0);
            while (dAng > Math.PI) dAng -= Math.PI * 2;
            while (dAng < -Math.PI) dAng += Math.PI * 2;
            if (Number.isFinite(dAng)) ally.face = (Number.isFinite(ally.face) ? ally.face : 0) + dAng * 0.35;
            if (ally.reload <= 0 && ally.canShoot && ally.canShoot()) {
              readyCount++;
            } else if (ally.reload > 0.6) {
              ally.reload = Math.max(0.2, ally.reload - 0.16);
            }
          }
        }
      }
      if (canShoutDrill && readyCount >= 3 && M.M3) {
        ldr._napDrillT = now;
        const dk = ldr.D && ldr.D.key;
        const drillLines = dk === 'russia1812'
          ? ['ГОТОВЬСЬ! ПРИЦЕЛ!', 'РОВНЯЙСЬ! ДЕРЖАТЬ СТРОЙ!', 'ЗАРЯЖАЙ ЖИВЕЙ!']
          : dk === 'grandearmee'
            ? ['APPRÊTEZ VOS ARMES!', 'SERREZ LES RANGS!']
            : dk === 'prussians'
              ? ['FERTIG! ANSCHLAG!', 'RICHTET EUCH!']
              : ['MAKE READY! PRESENT!', 'DRESS RANKS! STEADY!'];
        M.M3(ldr, drillLines, 2);
      }
    }
  });
}
