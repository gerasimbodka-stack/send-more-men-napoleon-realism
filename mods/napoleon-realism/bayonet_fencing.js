// Napoleonic Realism Overhaul v3.0 — Bayonet Fencing, Natural Musket Carry, Aim Stabilization & Anti-Cavalry Impale
import {
  cfg,
  isNapoleonicUnit,
  isBayonetInfantry,
  isCavalry,
  getUnitRole,
  dist2D,
  isPlayerControlled,
} from './config.js';
import { POSTURE, getEffectivePosture, tacState } from './formations_tactics.js';

function lerpAngle(cur, target, alpha) {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * alpha;
}

export function initBayonetFencing(M, registry) {
  const Bb = M.Bb;
  if (!Bb || !Bb.prototype) return;

  // 1. Visual bayonet & musket posture in solveMusket
  //    - Never raise rifle to head level while idle/waiting/marching
  //    - Always lower aim and play full ramrod reload drill when reload > 0
  //    - Stabilize aimE / face / mc when actually aiming so distant shooters never tremble
  const origSolveMusket = Bb.prototype.solveMusket;
  if (typeof origSolveMusket === 'function') {
    Bb.prototype.solveMusket = function napSolveMusket() {
      // Force reload drill animation whenever reloading (never stay stuck aiming!)
      if (this.reload > 0) {
        this.aiming = false;
        this.aimB = Math.max(0, (this.aimB || 0) - 0.22);
        const minMax = (this.rng && this.rng.reload) || 5.5;
        if (!this.rlMax || this.rlMax <= 1.5 || this.reload > this.rlMax) {
          this.rlMax = Math.max(this.reload, minMax);
        }
      }

      // Only stabilize aim during an active shot windup/fire ('act') or final 0.35s before a free-aim shot
      const isFiringShot = this.state === 'act' && this.act && this.act.A && this.act.A.missile;
      const isActiveFreeAim = !!(this.rng && this.rng.free && this.aiming && this.reload <= 0 && (this.cool || 0) <= 0.35);
      if (cfg.enabled && cfg.bayonetOverhaul && !isPlayerControlled(this) && (isFiringShot || isActiveFreeAim)) {
        if (typeof this.aimE === 'number' && Number.isFinite(this.aimE)) {
          if (this._napSmoothAimE == null) this._napSmoothAimE = this.aimE;
          else this._napSmoothAimE += 0.24 * (this.aimE - this._napSmoothAimE);
          this.aimE = this._napSmoothAimE;
        }
        if (typeof this.face === 'number' && Number.isFinite(this.face)) {
          if (this._napSmoothFace == null) this._napSmoothFace = this.face;
          else this._napSmoothFace = lerpAngle(this._napSmoothFace, this.face, 0.26);
          this.face = this._napSmoothFace;
        }
      } else {
        this._napSmoothAimE = null;
        this._napSmoothFace = null;
        // Idle / moving / cooling-down infantry & skirmishers MUST drop aimB cleanly so rifles stay at chest, NEVER head height!
        if (cfg.enabled && this.state === 'idle' && !isPlayerControlled(this)) {
          this.aiming = false;
          this.aimB = Math.max(0, (this.aimB || 0) - 0.3);
        }
      }

      origSolveMusket.call(this);
      if (!cfg.enabled || !cfg.bayonetOverhaul || isPlayerControlled(this)) return;
      if (!this.mc) return;

      // Smooth-stabilize musket pose ONLY while actually firing or final free-aim fraction
      if ((isFiringShot || isActiveFreeAim) && this.aimB > 0.14 && this.reload <= 0) {
        if (this._napStableMc) {
          const damp = 0.24;
          this.mc.a = this._napStableMc.a + damp * (this.mc.a - this._napStableMc.a);
          this.mc.gx = this._napStableMc.gx + damp * (this.mc.gx - this._napStableMc.gx);
          this.mc.gy = this._napStableMc.gy + damp * (this.mc.gy - this._napStableMc.gy);
          this._napStableMc.a = this.mc.a;
          this._napStableMc.gx = this.mc.gx;
          this._napStableMc.gy = this.mc.gy;
        } else {
          this._napStableMc = { a: this.mc.a, gx: this.mc.gx, gy: this.mc.gy };
        }
        this.mc.two = 1;
        return;
      }
      this._napStableMc = null;

      if (this.weapon !== 'bayonet' || this.aimB > 0.22) return;
      if (this.state !== 'idle' || this.reload > 0) return;

      const chargePose = M.Kb && M.Kb.charge;
      const spd = Math.hypot(this.vx3 || 0, this.vz3 || 0);
      const t = M.bX ? M.bX.t : 0;

      if (this.napCharging || this.napSquareBrace || this.napHedgeBrace || this.napBracedWall) {
        if (chargePose) {
          const blend = this._napSecondRank ? 0.34 : 0.24;
          const ph = t * 11.2 + (this.id || 0) * 1.37;
          const bobX = (this.napCharging || this.chg) && spd > 2.0 ? Math.sin(ph) * 0.32 : 0;
          const bobY = (this.napCharging || this.chg) && spd > 2.0 ? Math.cos(ph * 0.5) * 0.16 : 0;
          const targetGy = (this._napSecondRank ? chargePose.gy - 0.18 : chargePose.gy) + bobY;
          const targetGx = chargePose.gx + bobX;
          this.mc.a += blend * (chargePose.a - this.mc.a);
          this.mc.gx += blend * (targetGx - this.mc.gx);
          this.mc.gy += blend * (targetGy - this.mc.gy);
          this.mc.two = 1;
        }
      } else {
        // Low-chest two-handed port-arms carry (a=-0.26, gy=10.1 keeps barrel comfortably across chest, NEVER by head!)
        const ph = t * 9.2 + (this.id || 0) * 1.91;
        const moveAmp = spd > 0.8 ? 1 : 0.2;
        const targetA = -0.26 + Math.sin(ph) * 0.03 * moveAmp;
        const targetGx = -1.8 + Math.cos(ph) * 0.12 * moveAmp;
        const targetGy = 10.1 + Math.sin(ph) * 0.1 * moveAmp;
        this.mc.a += 0.26 * (targetA - this.mc.a);
        this.mc.gx += 0.26 * (targetGx - this.mc.gx);
        this.mc.gy += 0.26 * (targetGy - this.mc.gy);
        this.mc.two = 1;
      }
    };
  }

  // 2. Trained Active Guard: Napoleonic bayonet soldiers can parry during recovery or reload
  const origCanParry = Bb.prototype.canParry;
  if (typeof origCanParry === 'function') {
    Bb.prototype.canParry = function napCanParry() {
      if (
        cfg.enabled &&
        cfg.bayonetOverhaul &&
        isBayonetInfantry(this) &&
        isNapoleonicUnit(this) &&
        !this.sev.wa &&
        this.morS !== 'broken' &&
        this.state !== 'kd'
      ) {
        if (this.state === 'idle') return true;
        if (this.state === 'act' && this.act && this.act.phase === 'rec') return true;
      }
      return origCanParry.call(this);
    };
  }

  // 3. Extended Second-Rank & Anti-Cavalry Reach (allows 2nd rank to stab over/between Rank 1)
  const origReach = Bb.prototype.reach;
  if (typeof origReach === 'function') {
    Bb.prototype.reach = function napReach() {
      const base = origReach.call(this);
      if (
        cfg.enabled &&
        cfg.bayonetOverhaul &&
        this.weapon === 'bayonet' &&
        !this.sev.wa &&
        (this._napSecondRank || this.napSquareBrace || this.napHedgeBrace)
      ) {
        return Math.max(base, 3.05);
      }
      return base;
    };
  }

  // 4. Tactical Bayonet Fencing Move Selection (Thrust / Lunge / Butt-Stroke / Parry / Riposte)
  const origPickAttack = Bb.prototype.pickAttack;
  if (typeof origPickAttack === 'function') {
    Bb.prototype.pickAttack = function napPickAttack(target) {
      if (
        !cfg.enabled ||
        !cfg.bayonetOverhaul ||
        this.weapon !== 'bayonet' ||
        this.sev.wa ||
        !isNapoleonicUnit(this) ||
        isPlayerControlled(this)
      ) {
        return origPickAttack.call(this, target);
      }

      const now = M.bX ? M.bX.t : 0;
      if (this._napRiposteUntil && now < this._napRiposteUntil && M.Uc.bayo_riposte) {
        this._napRiposteUntil = 0;
        return 'bayo_riposte';
      }

      if (target && target.active && target.active()) {
        const d = dist2D(this.x, this.z, target.x, target.z);
        if ((this.napSquareBrace || this.napHedgeBrace) && isCavalry(target) && M.Uc.bayo_brace_stab) {
          return M.jn() < 0.7 ? 'bayo_brace_stab' : (M.Uc.bayo_overhead ? 'bayo_overhead' : 'bayo_thrust');
        }
        if (d < 1.25 && !this._napSecondRank && M.jn() < 0.55) {
          return M.Uc.bayo_flinch && M.jn() < 0.35 ? 'bayo_flinch' : (M.Uc.bayo_butt ? 'bayo_butt' : 'poke');
        }
        if (target.state === 'act' && target.act && target.act.phase === 'wind' && M.jn() < 0.42) {
          if (M.Uc.bayo_high_parry && M.Uc.bayo_low_parry) {
            return M.jn() < 0.5 ? 'bayo_high_parry' : 'bayo_low_parry';
          }
        }
        if (d >= 1.9 && d <= 3.05 && M.Uc.bayo_impale && M.jn() < 0.5) {
          return 'bayo_impale';
        }
        if (!this._napSecondRank && M.Uc.bayo_sweep && M.ML) {
          let foes = 0;
          for (const e of M.ML(this.x, this.z, 2.5)) {
            if (e.team !== this.team && e.active && e.active()) {
              foes++;
              if (foes >= 2) break;
            }
          }
          if (foes >= 2 && M.jn() < 0.45) return 'bayo_sweep';
        }
        if (typeof this.stamK === 'function' && this.stamK() < 0.28) {
          return M.jn() < 0.65 ? 'poke' : 'bayo_thrust';
        }
        if ((this.napCharging || this.chg) && d > 1.35 && M.Uc.bayo_overhead && M.jn() < 0.32) {
          return 'bayo_overhead';
        }
        if ((this.napCharging || this.chg || this._napSecondRank) && d > 1.55 && M.jn() < 0.55) {
          return 'lunge';
        }
        if (d >= 1.35 && M.jn() < 0.68) {
          return 'bayo_thrust';
        }
      }
      return origPickAttack.call(this, target);
    };
  }

  // 5. Parry & Riposte Counter-Window for Bayonet & Sabre Duelists
  const origOnParried = Bb.prototype.onParried;
  if (typeof origOnParried === 'function') {
    Bb.prototype.onParried = function napOnParried(defender, dx, dz) {
      origOnParried.call(this, defender, dx, dz);
      if (!cfg.enabled || !cfg.bayonetOverhaul || isPlayerControlled(this)) return;
      if (defender && defender.alive && !defender.down && isNapoleonicUnit(defender)) {
        if (defender.weapon === 'bayonet' || defender.weapon === 'sword' || defender.weapon === 'sabre' || defender.weapon === 'shashka') {
          defender._napRiposteUntil = (M.bX ? M.bX.t : 0) + 1.05;
          defender.cool = Math.min(defender.cool || 0, 0.05);
        }
      }
    };
  }

  // 6. Bayonet Impact, Cold Steel Morale Shock, & Butt-Stroke Pushback
  const origResolveHit = Bb.prototype.resolveHit;
  if (typeof origResolveHit === 'function') {
    Bb.prototype.resolveHit = function napResolveHit(target) {
      if (!cfg.enabled || !cfg.bayonetOverhaul || !isNapoleonicUnit(this) || !target) {
        return origResolveHit.call(this, target);
      }

      const isBayo = this.weapon === 'bayonet' && this.act && !this.act.A.missile;
      const isButt = this.act && (this.act.n === 'bayo_butt' || this.act.n === 'bayo_flinch');
      const origPow = this.pow || 1;

      if (isBayo) {
        let mult = cfg.bayonetLethality || 1.2;
        const speed = Math.hypot(this.vx3 || 0, this.vz3 || 0);

        let comrades = 0;
        for (const ally of M.ML(this.x, this.z, 2.8)) {
          if (ally !== this && ally.team === this.team && ally.active() && ally.weapon === 'bayonet') {
            comrades++;
            if (comrades >= 4) break;
          }
        }
        const cohesion = 1 + comrades * 0.075;

        if (this.napCharging || this.chg) {
          mult *= 1.16 + Math.min(0.38, speed * 0.075);
        }
        if (getUnitRole(this) === 'elite') {
          mult *= 1.16;
        }
        mult *= cohesion;
        this.pow = origPow * mult;
      }

      try {
        origResolveHit.call(this, target);
      } finally {
        this.pow = origPow;
      }

      if (!isBayo) return;

      const dx = target.x - this.x;
      const dz = target.z - this.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d;
      const nz = dz / d;

      if (isButt && target.alive && !target.down && Number.isFinite(nx) && Number.isFinite(nz)) {
        target.kbx = (Number.isFinite(target.kbx) ? target.kbx : 0) + nx * 2.9;
        target.kbz = (Number.isFinite(target.kbz) ? target.kbz : 0) + nz * 2.9;
        if (typeof target.stagger === 'function' && M.jn() < 0.78) {
          target.stagger(0.45);
        }
      }

      if ((this.napCharging || this.chg) && M.wbe) {
        const shockScale = cfg.moraleShockScale || 1.15;
        const flank = M.sL && M.sL(this, target) !== 'front' ? 1.55 : 1.0;
        M.wbe(target, 13 * shockScale * flank, 'bayonet');
        for (const near of M.ML(target.x, target.z, 3.4)) {
          if (near !== target && near.team === target.team && near.active() && !near.T.mount) {
            M.wbe(near, 5.0 * shockScale, 'bayonet');
          }
        }
      }
    };
  }

  // 7. Formation Perks & Mutual Rank Wall Guard in takeHit
  const origTakeHit = Bb.prototype.takeHit;
  if (typeof origTakeHit === 'function') {
    Bb.prototype.takeHit = function napTakeHit(att, part, dmg, dx, dz, cut, heavy) {
      if (
        cfg.enabled &&
        cfg.bayonetOverhaul &&
        isBayonetInfantry(this) &&
        isNapoleonicUnit(this) &&
        att &&
        M.sL &&
        M.sL(att, this) === 'front'
      ) {
        const slot = tacState.unitSlot.get(this);
        const isSecondRank = (slot && slot.rank >= 1) || (this.rkR != null && this.rkR >= 1);
        if (this._via !== 'melee' && isSecondRank && dmg < 85) {
          dmg *= 0.45;
        } else if (!this._via || this._via === 'melee') {
          if ((this.napSquareBrace || this.napHedgeBrace) && isCavalry(att)) {
            dmg *= 0.34;
          } else if (this.morS !== 'broken') {
            let allies = 0;
            for (const a of M.ML(this.x, this.z, 2.0)) {
              if (a !== this && a.team === this.team && a.active() && a.weapon === 'bayonet') {
                allies++;
                if (allies >= 2) break;
              }
            }
            if (allies >= 2) {
              dmg *= 0.72;
            }
          }
        }
      }
      return origTakeHit.call(this, att, part, dmg, dx, dz, cut, heavy);
    };
  }

  // 8. Per-step Passive Bayonet Impalement (Cavalry & Reckless Chargers impale on braced bayonets)
  let lastImpaleCheck = -99;
  registry.stepHooks.push(() => {
    if (!cfg.enabled || !cfg.bayonetOverhaul) return;
    if (!M.bX || M.bX.phase !== 'fight') return;
    const now = M.bX.t;
    if (now - lastImpaleCheck < 0.08) return;
    lastImpaleCheck = now;

    const Sb = M.Sb || [];
    for (const runner of Sb) {
      if (!runner || !runner.active() || runner.gun || runner.T.vehicle || runner.fly) continue;
      const vx = runner.vx3 || 0;
      const vz = runner.vz3 || 0;
      const spd = Math.hypot(vx, vz);
      const cav = isCavalry(runner);
      if (spd < (cav ? 1.8 : 1.75) && !runner.chg) continue;
      if (!runner._napImpaleMap) runner._napImpaleMap = new WeakMap();

      let impaledThisTick = 0;
      for (const inf of M.ML(runner.x, runner.z, 2.8)) {
        if (inf.team === runner.team || !isBayonetInfantry(inf)) continue;
        const lastByThis = runner._napImpaleMap.get(inf) || -99;
        if (now - lastByThis < (cav ? 0.95 : 1.3)) continue;

        const braced =
          inf.napSquareBrace ||
          inf.napHedgeBrace ||
          inf.napBracedWall ||
          getEffectivePosture(inf) === POSTURE.SQUARE ||
          (Math.hypot(inf.vx3 || 0, inf.vz3 || 0) < 1.3 && inf.reload <= 0.25 && inf.state === 'idle');
        if (!braced) continue;

        const dx = runner.x - inf.x;
        const dz = runner.z - inf.z;
        const d = Math.hypot(dx, dz) || 1;
        const maxReach = inf.napSquareBrace || inf.napHedgeBrace ? 2.7 : 2.3;
        if (d > maxReach) continue;

        const nx = dx / d;
        const nz = dz / d;
        const facingDot = Math.cos(inf.face) * nx + Math.sin(inf.face) * nz;
        if (facingDot < (cav ? 0.15 : 0.45)) continue;

        const closingSpd = -(vx * nx + vz * nz);
        if (closingSpd < 1.35 && !runner.chg) continue;

        runner._napImpaleMap.set(inf, now);
        const effSpd = Math.max(spd, closingSpd);
        const impaleDmg = (cav ? 34 + Math.min(40, effSpd * 7.8) : 18 + Math.min(28, effSpd * 5.2)) * (cfg.bayonetLethality || 1.2);
        if (Number.isFinite(impaleDmg) && Number.isFinite(nx) && Number.isFinite(nz)) {
          runner._via = 'melee';
          runner.takeHit(inf, cav ? 'leg' : 'chest', impaleDmg, nx, nz, 0.12, true);
        }
        runner.vx3 = 0;
        runner.vz3 = 0;
        runner.kbx += nx * Math.min(6.8, (cav ? 3.2 : 2.3) + effSpd * 0.85);
        runner.kbz += nz * Math.min(6.8, (cav ? 3.2 : 2.3) + effSpd * 0.85);
        runner.chg = null;
        if (typeof runner.stagger === 'function') runner.stagger(cav ? 0.58 : 0.5);
        if (typeof runner.squash === 'function') runner.squash(0.32);
        if (!isPlayerControlled(inf)) {
          inf.face = Math.atan2(dz, dx);
          if (inf.state === 'idle' && typeof inf.startAttack === 'function') {
            inf.startAttack(M.Uc && M.Uc.bayo_riposte ? 'bayo_riposte' : 'poke');
          }
        }
        inf.hs = 0.06;
        runner.hs = 0.06;
        if (M.wbe) M.wbe(runner, (cav ? 24 : 13) * (cfg.moraleShockScale || 1.15), 'bayonet');
        if (impaledThisTick === 0 && M.lee) M.lee.at('thud', runner.x, runner.y + 1.1, runner.z, 0.78, 0.5);
        impaledThisTick++;
        if (impaledThisTick >= 2) break;
      }
    }
  });
}
