// Napoleonic Realism Overhaul — Black Powder, Weather, Morale, Officers & Combined Arms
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
};

function resetBp(battleN) {
  bpState.battleN = battleN;
  bpState.smokeClouds = [];
  bpState.smokeLevel = 0;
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
    if (age > 11) {
      bpState.smokeClouds.splice(i, 1);
      continue;
    }
    const d = dist2D(x, z, c.x, c.z);
    if (d < c.r) {
      density += (1 - age / 11) * (1 - d / c.r);
    }
  }
  return Math.min(1, density);
}

export function initBlackPowderAndMorale(M, registry) {
  const Bb = M.Bb;
  if (!Bb || !Bb.prototype) return;

  // 1. Misfires (mild in wet weather) & Long-Range Smoke Haze on startShoot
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

      // Hard guard: never let black-powder weapons shoot mid-reload or with empty mag!
      if (this.reload > 0) {
        this.aiming = false;
        this.kneel = false;
        this.setState('idle');
        return;
      }
      if (this.rng.free && (this.mag || 0) <= 0) {
        if (this.reload <= 0) {
          this.reload = (this.rng.reload || 8) * (0.9 + M.jn() * 0.22);
          this.mag = this.rng.mag || 1;
        }
        this.aiming = false;
        this.kneel = false;
        this.setState('idle');
        return;
      }

      const now = M.bX ? M.bX.t : 0;
      const wk = getWeatherKind(M);
      if (isWetWeather(wk)) {
        const misfireChance = wk === 'storm' ? 0.1 : wk === 'rain' ? 0.05 : 0.03;
        if (M.jn() < misfireChance) {
          this.reload = 1.25;
          this.cool = 0.4;
          this.aiming = false;
          this.setState('idle');
          const mw = this.muzzleWorld ? this.muzzleWorld() : [this.x, this.y + 1.4, this.z];
          if (M.MO) M.MO(mw[0], mw[1], mw[2]);
          if (M.tS) M.tS(mw[0], mw[1], mw[2], Math.cos(this.face), Math.sin(this.face));
          if (M.M3 && M.jn() < 0.2) {
            const dk = this.D && this.D.key;
            const msg = dk === 'russia1812'
              ? ['ОСЕЧКА!']
              : dk === 'grandearmee'
                ? ['RATE!']
                : dk === 'prussians'
                  ? ['VERSAGER!']
                  : ['MISFIRE!'];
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

      // Ballistic lead on moving targets (fixes missing galloping cavalry) + skill-tiered accuracy
      if (this.act && this.act.shot) {
        const skill = this.T && this.T._napSkill != null ? this.T._napSkill : 0.8;
        if (this.target && this.target.active && this.target.active() && !this.rng.arc) {
          const tvx = this.target.vx3 || 0;
          const tvz = this.target.vz3 || 0;
          const tspd = Math.hypot(tvx, tvz);
          if (tspd > 1.4) {
            const leadT = (0.18 + targetDist / (this.rng.speed || 112)) * Math.min(1.0, 0.55 + skill * 0.45);
            const px = this.target.x + tvx * leadT - this.x;
            const pz = this.target.z + tvz * leadT - this.z;
            const pd = Math.hypot(px, pz) || 1;
            // Blend lead direction cleanly while preserving slight natural dispersion (NO harsh snap on distant skirmishers!)
            this.act.shot.dx = this.act.shot.dx * 0.2 + (px / pd) * 0.8;
            this.act.shot.dz = this.act.shot.dz * 0.2 + (pz / pd) * 0.8;
            const wantFace = Math.atan2(this.act.shot.dz, this.act.shot.dx);
            let diff = wantFace - (this.face || 0);
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.face = (this.face || 0) + diff * (getUnitRole(this) === 'skirmish' && targetDist > 30 ? 0.35 : 0.75);
          }
        }
        const skillSpread = Math.max(0, (0.82 - skill) * 0.055);
        // v2.0 Solo-fire accuracy penalty: lone/unformed soldiers fire far less accurately than tight rank volleys
        let soloSpread = 0;
        if (cfg.soloAccuracyPenalty && M.ML) {
          let nearAllies = 0;
          for (const a of M.ML(this.x, this.z, 3.2)) {
            if (a !== this && a.team === this.team && a.active && a.active()) {
              nearAllies++;
              if (nearAllies >= 2) break;
            }
          }
          if (nearAllies < 2) {
            soloSpread = 0.036;
            this._napSoloShot = true;
          } else {
            this._napSoloShot = false;
          }
        }
        const smoke = targetDist > 38 ? getSmokeAt(this.x, this.z, now) : 0;
        const hazeSpread = smoke * 0.015 + skillSpread + soloSpread;
        if (hazeSpread > 0) {
          this.act.shot.dx += (M.jn() - 0.5) * hazeSpread;
          this.act.shot.dz += (M.jn() - 0.5) * hazeSpread;
        }
      }
    };
  }

  // 2. Black Powder Smoke Clouds, First-Fire Salvo & Wet/Officer Reload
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
      // Fix Bug #2: Drop aim immediately after firing so reload drill animation plays right away
      this.aiming = false;
      this.aimB = Math.min(this.aimB || 0, 0.3);
      // Hard guard: never let black-powder weapons shoot mid-reload or with empty mag!
      if (this.reload > 0) {
        this.aiming = false;
        this.kneel = false;
        this.setState('idle');
        return;
      }
      if (this.rng.free && (this.mag || 0) <= 0) {
        if (this.reload <= 0) {
          this.reload = (this.rng.reload || 8) * (0.9 + M.jn() * 0.22);
          this.mag = this.rng.mag || 1;
        }
        this.aiming = false;
        this.kneel = false;
        this.setState('idle');
        return;
      }

      const now = M.bX ? M.bX.t : 0;

      const mw = this.muzzleWorld ? this.muzzleWorld() : [this.x, this.y + 1.4, this.z];
      if (M.MO) {
        M.MO(mw[0], mw[1], mw[2]);
        if (M.jn() < 0.45) {
          M.MO(mw[0] + M.Jn(-0.3, 0.3), mw[1] + 0.15, mw[2] + M.Jn(-0.3, 0.3));
        }
      }
      if (bpState.smokeClouds.length < 70 && M.jn() < 0.35) {
        bpState.smokeClouds.push({ x: mw[0], z: mw[2], t: now, r: 5.5 });
      }

      if (this._napFirstFireShot) {
        this._napFirstFireShot = false;
        this._napFirstFired = true;
        if (txArr && txArr.length > prevLen) {
          const ball = txArr[txArr.length - 1];
          if (ball && ball.sh === this) {
            ball.dmin *= 1.2;
            ball.dmax *= 1.2;
            ball.sup = 2.2;
            ball._napFirstFire = true;
          }
        }
      } else {
        this._napFirstFired = true;
      }

      if (this.rng.free && (this.mag || 0) <= 0 && this.reload <= 0) {
        this.reload = (this.rng.reload || 8) * (0.9 + M.jn() * 0.22);
        this.mag = this.rng.mag || 1;
      }

      if (this.reload > 0) {
        let rlMult = 1.0;
        const wk = getWeatherKind(M);
        if (wk === 'storm') rlMult += 0.25;
        else if (wk === 'rain') rlMult += 0.16;
        else if (wk === 'snow') rlMult += 0.08;

        if (this._napShots > 7) {
          rlMult += Math.min(0.15, (this._napShots - 7) * 0.02);
        }
        const skill = this.T && this.T._napSkill != null ? this.T._napSkill : 0.8;
        if (skill < 0.6) rlMult *= 1.18;
        else if (skill >= 0.92) rlMult *= 0.9;
        if (this._napOfficerNear) {
          rlMult *= 0.85;
        }
        if (this._napSoloShot && cfg.soloAccuracyPenalty) {
          rlMult *= 1.12;
        }
        // Formation Perk: Line infantry drills crisp 2/3-rank volley reload
        if (getEffectivePosture(this) === POSTURE.LINE) {
          rlMult *= 0.88;
        }
        this.reload *= rlMult;
      }
    };
  }

  // 3. Cavalry & Artillery Combined Arms Interactions in takeHit
  const origTakeHit = Bb.prototype.takeHit;
  if (typeof origTakeHit === 'function') {
    Bb.prototype.takeHit = function napCombinedArmsTakeHit(att, part, dmg, dx, dz, cut, heavy) {
      if (!cfg.enabled || !isNapoleonicUnit(this)) {
        // v2.1 Cavalry Diamond / Wedge frontal fire deflection (breaks through direct fire toward redoubts!)
      if (cfg.cavalryDiamondFormation && this._napInDiamond && isCavalry(this) && att && this._via !== 'melee' && dmg < 90) {
        if (M.sL && M.sL(att, this) === 'front') {
          dmg *= 0.65;
        }
      }

      // v2.1 Realistic Musket Wounds & Anti-War Brutality (non-lethal musket hits leave wounds, limps & cries)
      if (
        cfg.realisticMusketWounds &&
        att &&
        att.rng &&
        att.rng.bp &&
        this._via !== 'melee' &&
        part !== 'head' &&
        dmg < 72
      ) {
        const dAtt = dist2D(this.x, this.z, att.x, att.z);
        if (dAtt > 32) dmg *= 0.78;
        else if (dAtt > 18) dmg *= 0.9;
        if (this.hp - dmg > 0 && this.hp - dmg < this.maxHp * 0.72) {
          if (!this._napWounded) {
            this._napWounded = 1;
            if (typeof this.spd === 'number') this.spd *= 0.74;
          }
          if (typeof this.stagger === 'function' && M.jn && M.jn() < 0.38) {
            this.stagger(0.32);
          }
          if (cfg.antiWarBrutality && M.M3 && M.jn && M.jn() < 0.22) {
            const dk = this.D && this.D.key;
            const wLines = dk === 'russia1812'
              ? ['Я РАНЕН!', 'ПЕРЕВЯЖИТЕ!', 'О, БОЖЕ…', 'МАМА…', 'ЗА ЧТО?!']
              : dk === 'grandearmee'
                ? ['JE SUIS BLESSÉ!', 'MAMAN…', 'AIDEZ-MOI!']
                : dk === 'prussians'
                  ? ['VERWUNDET!', 'MEIN GOTT!']
                  : ['I AM HIT!', 'MEDIC!', 'GOD HELP ME…'];
            M.M3(this, wLines, 2);
          }
          if (cfg.antiWarBrutality && M.wbe) {
            M.wbe(this, 6 * (cfg.moraleShockScale || 1.2), 'wound');
          }
        }
      }

      return origTakeHit.call(this, att, part, dmg, dx, dz, cut, heavy);
      }

      const role = getUnitRole(this);
      const posture = getEffectivePosture(this);

      if (
        cfg.cavalryOverhaul &&
        role === 'cav_heavy' &&
        att &&
        att.rng &&
        att.rng.bp &&
        part === 'chest' &&
        dist2D(this.x, this.z, att.x, att.z) > 30 &&
        att.rng.speed < 115
      ) {
        dmg *= 0.65;
      }

      const isHeavyShot = !this._via || this._via !== 'melee';
      if (isHeavyShot && dmg >= 42 && (posture === POSTURE.SQUARE || posture === POSTURE.COLUMN)) {
        dmg *= posture === POSTURE.SQUARE ? 1.32 : 1.18;
        if (cfg.moraleAndCommand && M.wbe) {
          M.wbe(this, 8 * (cfg.moraleShockScale || 1.0), 'artillery');
        }
      }

      // v2.1 Cavalry Diamond / Wedge frontal fire deflection (breaks through direct fire toward redoubts!)
      if (cfg.cavalryDiamondFormation && this._napInDiamond && isCavalry(this) && att && this._via !== 'melee' && dmg < 90) {
        if (M.sL && M.sL(att, this) === 'front') {
          dmg *= 0.65;
        }
      }

      // v2.1 Realistic Musket Wounds & Anti-War Brutality (non-lethal musket hits leave wounds, limps & cries)
      if (
        cfg.realisticMusketWounds &&
        att &&
        att.rng &&
        att.rng.bp &&
        this._via !== 'melee' &&
        part !== 'head' &&
        dmg < 72
      ) {
        const dAtt = dist2D(this.x, this.z, att.x, att.z);
        if (dAtt > 32) dmg *= 0.78;
        else if (dAtt > 18) dmg *= 0.9;
        if (this.hp - dmg > 0 && this.hp - dmg < this.maxHp * 0.72) {
          if (!this._napWounded) {
            this._napWounded = 1;
            if (typeof this.spd === 'number') this.spd *= 0.74;
          }
          if (typeof this.stagger === 'function' && M.jn && M.jn() < 0.38) {
            this.stagger(0.32);
          }
          if (cfg.antiWarBrutality && M.M3 && M.jn && M.jn() < 0.22) {
            const dk = this.D && this.D.key;
            const wLines = dk === 'russia1812'
              ? ['Я РАНЕН!', 'ПЕРЕВЯЖИТЕ!', 'О, БОЖЕ…', 'МАМА…', 'ЗА ЧТО?!']
              : dk === 'grandearmee'
                ? ['JE SUIS BLESSÉ!', 'MAMAN…', 'AIDEZ-MOI!']
                : dk === 'prussians'
                  ? ['VERWUNDET!', 'MEIN GOTT!']
                  : ['I AM HIT!', 'MEDIC!', 'GOD HELP ME…'];
            M.M3(this, wLines, 2);
          }
          if (cfg.antiWarBrutality && M.wbe) {
            M.wbe(this, 6 * (cfg.moraleShockScale || 1.2), 'wound');
          }
        }
      }

      return origTakeHit.call(this, att, part, dmg, dx, dz, cut, heavy);
    };
  }

  // 4. Lancer & Hussar Cavalry Charge Enhancements in resolveHit
  const origResolveHit = Bb.prototype.resolveHit;
  if (typeof origResolveHit === 'function') {
    Bb.prototype.resolveHit = function napCavResolveHit(target) {
      if (!cfg.enabled || !cfg.cavalryOverhaul || !isNapoleonicUnit(this) || !isCavalry(this) || !target) {
        return origResolveHit.call(this, target);
      }
      const role = getUnitRole(this);
      const spd = Math.hypot(this.vx3 || 0, this.vz3 || 0);
      const origPow = this.pow || 1;
      if (role === 'cav_lancer' && spd > 2.8 && !target.napSquareBrace && !target.napHedgeBrace) {
        this.pow = origPow * 1.22;
      }
      try {
        origResolveHit.call(this, target);
      } finally {
        this.pow = origPow;
      }
      if (cfg.moraleAndCommand && M.wbe && target.alive) {
        const isFlank = M.sL && M.sL(this, target) !== 'front';
        const extra = (role === 'cav_light' && (isFlank || target.morS === 'broken') ? 12 : 6) * (cfg.moraleShockScale || 1.0);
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
        const shockScale = cfg.moraleShockScale || 1.0;
        let shouted = false;
        for (const ally of M.ML(this.x, this.z, 26)) {
          if (ally.team === this.team && ally.active()) {
            if (M.wbe) M.wbe(ally, 16 * shockScale, 'leader');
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
            ally.mor = Math.min(100, ally.mor + 10);
          }
        }
      }
    };
  }

  // 6. Per-step Officer / Standard Aura, Rallying & Smoke Telemetry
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
      if (age > 11) bpState.smokeClouds.splice(i, 1);
      else activeSmoke += 1 - age / 11;
    }
    bpState.smokeLevel = Math.min(100, Math.round((activeSmoke / 18) * 100));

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
      const canShoutDrill = now - (ldr._napDrillT || -99) > 9.5;
      let readyCount = 0;
      let enemyNear = null;
      for (const e of M.ML(ldr.x, ldr.z, 82)) {
        if (e.team !== ldr.team && e.active && e.active()) {
          enemyNear = e;
          break;
        }
      }
      for (const ally of M.ML(ldr.x, ldr.z, 22)) {
        if (ally === ldr || ally.team !== ldr.team || !ally.active()) continue;
        ally._napOfficerNear = true;
        if (ally.mor != null && ally.morB != null) {
          if (ally.morS === 'broken' && ally.mor > 16 && M.jn() < 0.16) {
            ally.morS = 'rally';
            ally.mor = Math.max(ally.mor, 38);
            ally.morT = 0;
            if (M.M3) {
              const rLines = (cfg.russianLabels && ldr.D && ldr.D.key === 'russia1812')
                ? ['К ЗНАМЕНИ!', 'НЕ ОТСТУПАТЬ!']
                : ['RALLY TO THE COLOURS!', 'STAND FIRM!'];
              M.M3(ldr, rLines, 2);
            }
          } else if (ally.mor < ally.morB) {
            ally.mor = Math.min(ally.morB, ally.mor + 1.5);
          }
        }
        // Active Officer Preparation & Drill: align facing, prep volleys, steady line
        if (!ally.gun && !isCavalry(ally) && ally.morS !== 'broken') {
          if (enemyNear && ally.state === 'idle' && Math.hypot(ally.vx3 || 0, ally.vz3 || 0) < 0.9) {
            const wantAng = Math.atan2(enemyNear.z - ally.z, enemyNear.x - ally.x);
            let dAng = wantAng - (ally.face || 0);
            while (dAng > Math.PI) dAng -= Math.PI * 2;
            while (dAng < -Math.PI) dAng += Math.PI * 2;
            ally.face = (ally.face || 0) + dAng * 0.35;
            if (ally.reload <= 0 && ally.canShoot && ally.canShoot()) {
              readyCount++;
              if (ally.volleyDelay < 0) {
                ally.volleyDelay = 0.25 + (readyCount % 5) * 0.06;
              }
            } else if (ally.reload > 0.6) {
              ally.reload = Math.max(0.2, ally.reload - 0.18);
            }
          }
        }
      }
      if (canShoutDrill && readyCount >= 3 && M.M3) {
        ldr._napDrillT = now;
        const dk = ldr.D && ldr.D.key;
        const drillLines = dk === 'russia1812'
          ? ['ГОТОВЬСЬ! ПРИЦЕЛ!', 'РОВНЯЙСЬ! ПЛИ!', 'ЗАРЯЖАЙ! ДЕРЖАТЬ СТРОЙ!']
          : dk === 'grandearmee'
            ? ['APPRÊTEZ VOS ARMES!', 'EN JOUE! FEU!']
            : dk === 'prussians'
              ? ['FERTIG! ANSCHLAG!', 'RICHTET EUCH! FEUER!']
              : ['MAKE READY! PRESENT!', 'DRESS RANKS! STEADY!'];
        M.M3(ldr, drillLines, 2);
      }
    }
  });
}
