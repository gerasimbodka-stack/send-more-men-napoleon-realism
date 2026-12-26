// Napoleonic Realism Overhaul v3.0 — Battalion Platoons, Synchronized Volleys, Skirmish Screen, 1812 Doctrines & Split Cavalry AI
import {
  cfg,
  isNapoleonicUnit,
  isNapoleonicBattle,
  getUnitRole,
  isBayonetInfantry,
  isCavalry,
  dist2D,
  isPlayerControlled,
} from './config.js';
import { spawnBattleSmoke } from './blackpowder_morale.js';

export const POSTURE = {
  AUTO: 'auto',
  COLUMN: 'column',
  LINE: 'line',
  SQUARE: 'square',
  CHARGE: 'charge',
  SKIRMISH: 'skirmish',
};

export const tacState = {
  battleN: -1,
  lastTick: -99,
  lastVolleyTick: -99,
  teams: {},
  bodies: new Map(),
  groupOverrides: new WeakMap(),
  teamOverride: {},
  unitSlot: new WeakMap(),
  unitPosture: new WeakMap(),
  platoonsAssigned: false,
};

function resetBattleState(battleN) {
  tacState.battleN = battleN;
  tacState.lastTick = -99;
  tacState.lastVolleyTick = -99;
  tacState.teams = {};
  tacState.bodies = new Map();
  tacState.teamOverride = {};
  tacState.groupOverrides = new WeakMap();
  tacState.unitSlot = new WeakMap();
  tacState.unitPosture = new WeakMap();
  tacState._detVolleyWait = new Map();
  tacState.platoonsAssigned = false;
}

function getShout(teamD, kind) {
  const key = teamD && teamD.key;
  if (key === 'russia1812') {
    if (kind === 'square') return ['В КАРЕ! БЕРЕГИСЬ КАВАЛЕРИИ!', 'ШТЫКИ К БОЮ!'];
    if (kind === 'charge') return ['В ШТЫКИ! УРА!', 'ЗА ОТЕЧЕСТВО! ВПЕРЁД!'];
    if (kind === 'line') return ['ДЕРЖАТЬ СТРОЙ!', 'НЕ ОТСТУПАТЬ!'];
    if (kind === 'volley') return ['ПЛИ!', 'БАТАЛЬОН, ОГОНЬ!'];
    if (kind === 'regroup') return ['ПЕРЕСТРОИТЬСЯ! К ЗНАМЕНИ!', 'СОБРАТЬСЯ В СТРОЙ!'];
    if (kind === 'diamond') return ['РОМБОМ НА БАТАРЕЮ!', 'МАРШ-МАРШ!'];
    if (kind === 'flank') return ['В ОБХОД! НА ПУШКИ!', 'ЗАХОДИ С ФЛАНГА!'];
  }
  if (key === 'grandearmee') {
    if (kind === 'square') return ['FORMEZ LE CARRÉ!', 'GARE À LA CAVALERIE!'];
    if (kind === 'charge') return ['À LA BAÏONNETTE!', 'PAS DE CHARGE! EN AVANT!'];
    if (kind === 'line') return ['DÉPLOYEZ EN LIGNE!', 'SERREZ LES RANGS!'];
    if (kind === 'volley') return ['EN JOUE! FEU!', 'FEU DE PELOTON!'];
    if (kind === 'regroup') return ['RALLIEZ-VOUS! REFORMER!'];
    if (kind === 'diamond') return ['EN COIN! CHARGEZ!'];
    if (kind === 'flank') return ['SUR LE FLANC! CHARGEZ!'];
  }
  if (key === 'prussians') {
    if (kind === 'square') return ['KARREE BILDEN!', 'KAVALLERIE!'];
    if (kind === 'charge') return ['MIT DEM BAJONETT!', 'VORWÄRTS! HURRA!'];
    if (kind === 'line') return ['IN LINIE AUFSTELLEN!', 'STEHT FEST!'];
    if (kind === 'volley') return ['LEGT AN! FEUER!'];
    if (kind === 'regroup') return ['SAMMELN! NEU ORDNEN!'];
    if (kind === 'diamond') return ['KEIL FORMIREN! ATTACKIEREN!'];
    if (kind === 'flank') return ['IN DIE FLANKE! MARSCH!'];
  }
  if (kind === 'regroup') return ['REGROUP TO THE COLOURS!', 'REFORM LINE!'];
  if (kind === 'diamond') return ['FORM WEDGE! CHARGE THE GUNS!'];
  if (kind === 'flank') return ['SWEEP THE FLANK!'];
  if (kind === 'square') return ['FORM SQUARE! PREPARE FOR CAVALRY!'];
  if (kind === 'charge') return ['FIX BAYONETS! CHARGE!'];
  if (kind === 'line') return ['FORM LINE! STEADY!', 'TWO RANKS! STAND FAST!'];
  if (kind === 'volley') return ['MAKE READY! PRESENT! FIRE!'];
  return ['STEADY!'];
}

function shoutOnce(M, unit, teamD, kind, minGap = 7) {
  if (!unit || !unit.active() || !M.M3) return;
  const now = M.bX.t;
  if (unit._napShoutT && now - unit._napShoutT < minGap) return;
  unit._napShoutT = now;
  try {
    M.M3(unit, getShout(teamD, kind), 2);
  } catch (_) {}
}

export function setPlayerGroupPosture(M, posture) {
  const She = M.She;
  if (!She) return false;
  const sel = [...(She.sel || [])].filter(g => g && M.yhe(g).length > 0);
  if (sel.length > 0) {
    for (const g of sel) {
      if (posture === POSTURE.AUTO) tacState.groupOverrides.delete(g);
      else tacState.groupOverrides.set(g, posture);
      const u = M.yhe(g)[0];
      if (u && posture !== POSTURE.AUTO) shoutOnce(M, u, u.D, posture, 1.5);
    }
    return true;
  }
  const side = She.side >= 0 ? She.side : 0;
  if (posture === POSTURE.AUTO) delete tacState.teamOverride[side];
  else tacState.teamOverride[side] = posture;
  const rep = (M.Sb || []).find(u => u.team === side && u.active() && isNapoleonicUnit(u) && !u.gun && !u.T.mount);
  if (rep && posture !== POSTURE.AUTO) shoutOnce(M, rep, rep.D, posture, 1.5);
  return true;
}

export function getEffectivePosture(u) {
  if (!u || !u.active() || !isNapoleonicUnit(u)) return POSTURE.AUTO;
  const role = getUnitRole(u);
  if (role === 'artillery' || role.startsWith('cav_')) return POSTURE.AUTO;
  if (role === 'skirmish') return POSTURE.SKIRMISH;
  if (u.cmdG && tacState.groupOverrides.has(u.cmdG)) return tacState.groupOverrides.get(u.cmdG);
  if (tacState.teamOverride[u.team]) return tacState.teamOverride[u.team];
  if (tacState.unitPosture.has(u)) return tacState.unitPosture.get(u);
  return POSTURE.AUTO;
}

function assignHistoricalPlatoons(M) {
  const Sb = M.Sb || [];
  const buckets = new Map();
  for (const u of Sb) {
    if (!u || !u.active() || !isNapoleonicUnit(u)) continue;
    const role = getUnitRole(u);
    if (u.gun || u.T.mount || u.T.vehicle || role === 'skirmish' || role === 'crew') continue;
    if (role === 'officer' || role === 'standard') continue;
    const tKey = (u.T && u.T.key) || 'line';
    const bKey = `${u.team}_${tKey}`;
    if (!buckets.has(bKey)) buckets.set(bKey, []);
    buckets.get(bKey).push(u);
  }

  for (const [bKey, arr] of buckets) {
    arr.sort((a, b) => a.z - b.z || a.x - b.x || a.id - b.id);
    // Target ~14 men per historical platoon/detachment (min 1, scales smoothly for 10,000-unit battles)
    const platSize = arr.length > 180 ? 22 : 14;
    const numPlats = Math.max(1, Math.round(arr.length / platSize));
    const perPlat = Math.ceil(arr.length / numPlats);
    for (let i = 0; i < arr.length; i++) {
      const pIdx = Math.floor(i / perPlat);
      arr[i]._napDetKey = `${bKey}_p${pIdx}`;
    }
  }

  // Attach Officers & Standards to nearest friendly platoon so they march & reform with them
  for (const u of Sb) {
    if (!u || !u.active() || !isNapoleonicUnit(u)) continue;
    const role = getUnitRole(u);
    if (role !== 'officer' && role !== 'standard') continue;
    let bestDet = null;
    let bestD = 1e9;
    for (const a of M.ML(u.x, u.z, 40)) {
      if (a.team === u.team && a._napDetKey && a.active()) {
        const d = dist2D(u.x, u.z, a.x, a.z);
        if (d < bestD) { bestD = d; bestDet = a._napDetKey; }
      }
    }
    if (bestDet) u._napDetKey = bestDet;
  }
  tacState.platoonsAssigned = true;
}

function getBodyKey(u) {
  if (u.cmdG) return `cmd_${u.team}_${u.cmdG.id}`;
  if (u.genG) return `gen_${u.team}_${u.genG.id}`;
  if (u.slot && u.slot.g) return `slot_${u.team}_${u.slot.g}`;
  if (u._napDetKey) return u._napDetKey;
  const tKey = (u.T && u.T.key) || 'line';
  return `team_${u.team}_${tKey}_${(u.id || 0) & 1}`;
}

function clampToMap(M, x, z, margin = 8) {
  const maxX = Math.max(30, (M.Ed || 112) - margin);
  const maxZ = Math.max(25, (M.cd || 70) - margin);
  return [
    Math.max(-maxX, Math.min(maxX, x)),
    Math.max(-maxZ, Math.min(maxZ, z)),
  ];
}

function assignSquareSlots(M, units, cx, cz, teamF) {
  const n = units.length;
  if (!n) return;
  const sorted = units.slice().sort((a, b) => a.id - b.id);
  const outerCount = Math.min(n, Math.max(8, Math.ceil(n * 0.56)));
  const perSide = Math.max(2, Math.ceil(outerCount / 4));
  const spacing = 1.32;
  const half = Math.max(2.4, ((perSide - 1) * spacing) / 2 + 0.75);

  const placeOnWall = (idx, total, ringHalf, isOuter, rank) => {
    const sideIdx = Math.floor((idx * 4) / total);
    const sideStart = Math.floor((sideIdx * total) / 4);
    const sideEnd = Math.floor(((sideIdx + 1) * total) / 4);
    const countOnSide = Math.max(1, sideEnd - sideStart);
    const posOnSide = idx - sideStart;
    const frac = countOnSide === 1 ? 0 : posOnSide / (countOnSide - 1) - 0.5;
    const span = Math.max(0.8, (ringHalf - 0.65) * 2);
    let sx, sz, face;
    if (sideIdx === 0) {
      sx = cx + teamF * ringHalf;
      sz = cz + frac * span;
      face = teamF > 0 ? 0 : Math.PI;
    } else if (sideIdx === 1) {
      sx = cx - teamF * frac * span;
      sz = cz + ringHalf;
      face = Math.PI / 2;
    } else if (sideIdx === 2) {
      sx = cx - teamF * ringHalf;
      sz = cz - frac * span;
      face = teamF > 0 ? Math.PI : 0;
    } else {
      sx = cx + teamF * frac * span;
      sz = cz - ringHalf;
      face = -Math.PI / 2;
    }
    const [cxp, czp] = clampToMap(M, sx, sz, 6);
    return { x: cxp, z: czp, face, posture: POSTURE.SQUARE, isOuter, rank };
  };

  for (let i = 0; i < outerCount; i++) {
    tacState.unitSlot.set(sorted[i], placeOnWall(i, outerCount, half, true, 0));
  }
  const innerCount = n - outerCount;
  if (innerCount > 0) {
    const innerHalf = Math.max(0.95, half - 1.35);
    for (let j = 0; j < innerCount; j++) {
      tacState.unitSlot.set(sorted[outerCount + j], placeOnWall(j, innerCount, innerHalf, false, 1));
    }
  }
}

function assignColumnSlots(M, units, ax, az, targetX, targetZ, posture = POSTURE.COLUMN) {
  const n = units.length;
  if (!n) return;
  const dx = targetX - ax;
  const dz = targetZ - az;
  const dist = Math.hypot(dx, dz) || 1;
  const fx = dx / dist;
  const fz = dz / dist;
  const rx = -fz;
  const rz = fx;
  const face = Math.atan2(fz, fx);

  const files = Math.min(8, Math.max(4, Math.ceil(n / 3)));
  const fileSp = 1.46;
  const rankSp = 1.54;
  const sorted = units.slice().sort((a, b) => a.id - b.id);

  for (let i = 0; i < sorted.length; i++) {
    const rank = Math.floor(i / files);
    const file = i % files;
    const countInRank = Math.min(files, n - rank * files);
    const lat = (file - (countInRank - 1) / 2) * fileSp;
    const fwd = -rank * rankSp;
    const [cxp, czp] = clampToMap(M, ax + fx * fwd + rx * lat, az + fz * fwd + rz * lat, 6);
    tacState.unitSlot.set(sorted[i], { x: cxp, z: czp, face, posture, rank });
  }
}

function assignLineSlots(M, units, ax, az, targetX, targetZ, ranksCount, posture = POSTURE.LINE) {
  const n = units.length;
  if (!n) return;
  const dx = targetX - ax;
  const dz = targetZ - az;
  const dist = Math.hypot(dx, dz) || 1;
  const fx = dx / dist;
  const fz = dz / dist;
  const rx = -fz;
  const rz = fx;
  const face = Math.atan2(fz, fx);

  const ranks = Math.max(2, Math.min(3, ranksCount || 2));
  const files = Math.max(1, Math.ceil(n / ranks));
  const fileSp = 1.46;
  const rankSp = 1.58;

  const sorted = units.slice().sort((a, b) => {
    if (a._napOrderLat == null) a._napOrderLat = (a.x - ax) * rx + (a.z - az) * rz;
    if (b._napOrderLat == null) b._napOrderLat = (b.x - ax) * rx + (b.z - az) * rz;
    return a._napOrderLat - b._napOrderLat || a.id - b.id;
  });

  for (let rank = 0; rank < ranks; rank++) {
    const start = rank * files;
    const end = Math.min(n, start + files);
    const countInRank = end - start;
    if (countInRank <= 0) break;
    const rankSlice = sorted.slice(start, end);
    const fwd = -rank * rankSp;
    for (let file = 0; file < countInRank; file++) {
      const lat = (file - (countInRank - 1) / 2) * fileSp;
      const [cxp, czp] = clampToMap(M, ax + fx * fwd + rx * lat, az + fz * fwd + rz * lat, 6);
      tacState.unitSlot.set(rankSlice[file], { x: cxp, z: czp, face, posture, rank });
    }
  }
}

function assignDiamondSlots(M, units, ax, az, targetX, targetZ) {
  const n = units.length;
  if (n < 3) return;
  const dx = targetX - ax;
  const dz = targetZ - az;
  const dist = Math.hypot(dx, dz) || 1;
  const fx = dx / dist;
  const fz = dz / dist;
  const rx = -fz;
  const rz = fx;
  const face = Math.atan2(fz, fx);
  const sorted = units.slice().sort((a, b) => a.id - b.id);
  const lead = Math.min(24, Math.max(7, dist * 0.44));
  const halfRows = Math.max(1, Math.ceil(Math.sqrt(n)));

  let idx = 0;
  let row = 0;
  while (idx < n) {
    const rowWidth = row <= halfRows ? Math.min(n - idx, row + 1) : Math.min(n - idx, Math.max(1, 2 * halfRows - row + 1));
    const fwd = lead - row * 2.15;
    for (let j = 0; j < rowWidth; j++) {
      const lat = (j - (rowWidth - 1) / 2) * 1.95;
      const [sx, sz] = clampToMap(M, ax + fx * fwd + rx * lat, az + fz * fwd + rz * lat, 8);
      tacState.unitSlot.set(sorted[idx], { x: sx, z: sz, face, posture: 'diamond', rank: row });
      idx++;
    }
    row++;
  }
}

function moveToSlot(u, slot, maxSpd) {
  const dx = slot.x - u.x;
  const dz = slot.z - u.z;
  const d = Math.hypot(dx, dz);
  if (d <= 0.32) return null;
  if (d < 2.2) {
    const spd = Math.min(maxSpd, 0.95 + d * 1.85) * u.spd;
    return u.ret((dx / d) * spd, (dz / d) * spd, slot.face);
  }
  return u.seek(slot.x, slot.z, maxSpd * u.spd, slot.face);
}

function findNearestThreat(M, u, maxR) {
  let best = null;
  let bestD = maxR;
  for (const e of M.ML(u.x, u.z, maxR)) {
    if (e.team === u.team || !e.active()) continue;
    const d = dist2D(u.x, u.z, e.x, e.z);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best ? { e: best, d: bestD } : null;
}

function analyzeRankContext(M, u, threat) {
  const cosF = Math.cos(u.face);
  const sinF = Math.sin(u.face);
  let frontAlly = null;
  let frontAllyD = 99;

  for (const a of M.ML(u.x, u.z, 3.2)) {
    if (a === u || a.team !== u.team || !a.active() || a.gun || a.T.mount) continue;
    const dx = a.x - u.x;
    const dz = a.z - u.z;
    const d = Math.hypot(dx, dz);
    const fwd = (dx * cosF + dz * sinF) / (d || 1);
    const lat = Math.abs(-dx * sinF + dz * cosF);

    if (fwd > 0.3 && d >= 0.45 && d <= 2.15 && lat < 1.4 && d < frontAllyD) {
      frontAlly = a;
      frontAllyD = d;
    }
  }

  const frontEngaged = !!(frontAlly && threat && dist2D(frontAlly.x, frontAlly.z, threat.x, threat.z) < 3.1);
  return { frontAlly, frontEngaged };
}

export function initFormationsAndTactics(M, registry) {
  registry.stepHooks.push(dt => {
    if (!cfg.enabled || !cfg.formationsAndTactics) return;
    if (!M.bX || M.bX.n !== tacState.battleN) {
      resetBattleState(M.bX ? M.bX.n : -1);
    }
    if (M.bX.phase !== 'fight') return;
    if (!isNapoleonicBattle(M)) return;

    if (!tacState.platoonsAssigned) {
      assignHistoricalPlatoons(M);
    }

    const now = M.bX.t;
    const Sb = M.Sb || [];
    const ub = M.ub || [];

    // Advance battalion anchors smoothly when marching in Column, Charge, OR closing into musket range in Line!
    for (const bs of tacState.bodies.values()) {
      if (!bs || bs.cohesion < 0.45 || !bs.moveTarget || bs.distToMoveTarget <= 2.5) continue;
      if (bs.posture === POSTURE.COLUMN || bs.posture === POSTURE.CHARGE || (bs.posture === POSTURE.LINE && bs.shouldAdvance)) {
        const dx = bs.moveTarget.x - bs.anchorX;
        const dz = bs.moveTarget.z - bs.anchorZ;
        const d = Math.hypot(dx, dz) || 1;
        const stepSpeed = (bs.posture === POSTURE.CHARGE ? 3.1 : bs.posture === POSTURE.COLUMN ? 2.15 : 1.7) * dt;
        const [nx, nz] = clampToMap(M, bs.anchorX + (dx / d) * stepSpeed, bs.anchorZ + (dz / d) * stepSpeed, 8);
        bs.anchorX = nx;
        bs.anchorZ = nz;
      }
    }

    // A) Synchronized Platoon / Battalion Volley Director (общие залпы отделений!)
    if (now - tacState.lastVolleyTick >= 0.22) {
      tacState.lastVolleyTick = now;
      const detReady = new Map();
      const detTotal = new Map();

      for (const u of Sb) {
        if (
          !u ||
          !u.active() ||
          !isNapoleonicUnit(u) ||
          isPlayerControlled(u) ||
          u.gun ||
          isCavalry(u) ||
          !u.rng ||
          u.rng.free ||
          getUnitRole(u) === 'skirmish' ||
          u.napCharging ||
          u.morS === 'broken'
        ) {
          continue;
        }
        const bk = getBodyKey(u);
        detTotal.set(bk, (detTotal.get(bk) || 0) + 1);
        if (
          u.state === 'idle' &&
          u.reload <= 0 &&
          u.cool <= 0 &&
          !u.pinned &&
          u.volleyDelay < 0 &&
          u.canShoot &&
          u.canShoot() &&
          Math.hypot(u.vx3 || 0, u.vz3 || 0) <= 1.35
        ) {
          if (!detReady.has(bk)) detReady.set(bk, []);
          detReady.get(bk).push(u);
        }
      }

      for (const [bk, readyUnits] of detReady) {
        const total = detTotal.get(bk) || readyUnits.length;
        const frac = readyUnits.length / Math.max(1, total);
        const firstWait = tacState._detVolleyWait.get(bk);
        if (frac < 0.6 && total >= 5) {
          if (firstWait == null) tacState._detVolleyWait.set(bk, now);
          if (now - (firstWait ?? now) < 2.6) {
            for (const ru of readyUnits) {
              ru._napHoldVolleyUntil = now + 0.3;
            }
            continue;
          }
        }
        tacState._detVolleyWait.delete(bk);

        const rep = readyUnits[0];
        const maxR = (rep.rng && rep.rng.range ? rep.rng.range[1] : 78) * 0.96;
        let bestTgt = null;
        let bestD = 1e9;
        for (const e of M.ML(rep.x, rep.z, maxR)) {
          if (e.team === rep.team || !e.active()) continue;
          const d = dist2D(rep.x, rep.z, e.x, e.z);
          if (d >= 4 && d < bestD && M.Hb(rep.x, rep.y + 1.4, rep.z, e.x, M.md(e.x, e.z) + 1.1, e.z)) {
            bestD = d;
            bestTgt = e;
          }
        }
        if (!bestTgt) continue;

        if (readyUnits.length >= 4) {
          const teamA = ub[rep.team];
          if (teamA) shoutOnce(M, rep, teamA.D, 'volley', 5.0);
          spawnBattleSmoke(M, rep.x + Math.cos(rep.face || 0) * 2.5, rep.z + Math.sin(rep.face || 0) * 2.5, 11, 7.5);
        }

        const skill = rep.T && rep.T._napSkill != null ? rep.T._napSkill : 0.85;
        const spreadT = Math.max(0.06, 0.19 - skill * 0.11);
        for (let i = 0; i < readyUnits.length; i++) {
          const u = readyUnits[i];
          const eff = getEffectivePosture(u);
          const slot = tacState.unitSlot.get(u);
          if (eff === POSTURE.SQUARE && slot && !slot.isOuter) continue;
          u._napHoldVolleyUntil = 0;
          u.supTgt = bestTgt;
          u.target = bestTgt;
          u.aimFace = Math.atan2(bestTgt.z - u.z, bestTgt.x - u.x);
          u.volleyDelay = 0.02 + (i % 6) * (spreadT / 6);
        }
      }
    }

    // B) Per-Platoon Doctrines, Square vs Cavalry, Skirmish Screen & Split Cavalry AI
    const tickInterval = cfg.largeScaleCompat && Sb.length > 1500 ? 0.85 : (cfg.largeScaleCompat && Sb.length > 600 ? 0.5 : 0.25);
    if (now - tacState.lastTick < tickInterval) return;
    tacState.lastTick = now;

    const byTeam = new Map();
    const enemiesOf = new Map();
    for (const u of Sb) {
      if (!u.active()) continue;
      if (!byTeam.has(u.team)) byTeam.set(u.team, []);
      byTeam.get(u.team).push(u);
    }

    for (const [teamId] of byTeam) {
      const opp = [];
      for (const [otherTeam, otherUnits] of byTeam) {
        if (otherTeam !== teamId) opp.push(...otherUnits);
      }
      enemiesOf.set(teamId, opp);
    }

    for (const A of ub) {
      if (!A) continue;
      const teamId = A.team;
      const teamUnits = byTeam.get(teamId) || [];
      if (!teamUnits.length) continue;
      const napUnits = teamUnits.filter(isNapoleonicUnit);
      if (!napUnits.length) continue;

      const oppUnits = enemiesOf.get(teamId) || [];
      const lineInf = [];
      const skirmUnits = [];
      let officerCount = 0;
      let standardCount = 0;
      let sumX = 0, sumZ = 0;
      let morSum = 0, morN = 0;

      for (const u of napUnits) {
        const role = getUnitRole(u);
        if (role === 'officer') officerCount++;
        if (role === 'standard') standardCount++;
        if (role === 'skirmish') {
          skirmUnits.push(u);
        } else if (!u.gun && !u.T.mount && !u.T.vehicle && role !== 'crew') {
          lineInf.push(u);
          sumX += u.x;
          sumZ += u.z;
        }
        if (u.mor != null) {
          morSum += u.mor;
          morN++;
        }
      }

      const teamCx = lineInf.length ? sumX / lineInf.length : A.ax;
      const teamCz = lineInf.length ? sumZ / lineInf.length : A.cz;

      const bodyMap = new Map();
      for (const u of lineInf) {
        const k = getBodyKey(u);
        if (!bodyMap.has(k)) bodyMap.set(k, []);
        bodyMap.get(k).push(u);
      }

      const counts = { line: 0, column: 0, square: 0, charge: 0, skirmish: skirmUnits.length };
      const ranksCount = (A.D && A.D.lineFire && A.D.lineFire.ranks) || 2;
      const teamOverride = tacState.teamOverride[teamId];

      let teamDominantPosture = A.ln && A.ln.st === 'adv' ? POSTURE.COLUMN : A.charge ? POSTURE.CHARGE : POSTURE.LINE;
      let minTeamEnemyDist = 1e9;
      let minTeamCavDist = 1e9;

      for (const [bKey, bUnits] of bodyMap) {
        let bx = 0, bz = 0;
        for (const u of bUnits) { bx += u.x; bz += u.z; }
        bx /= bUnits.length;
        bz /= bUnits.length;

        let nearEnemy = null;
        let minEnemyDist = 1e9;
        let minCavDist = 1e9;
        for (const e of oppUnits) {
          const d = dist2D(bx, bz, e.x, e.z);
          if (!e.gun && !e.T.gun && d < minEnemyDist) {
            minEnemyDist = d;
            nearEnemy = e;
          }
          if (isCavalry(e)) {
            let cd = d;
            for (let i = 0; i < bUnits.length; i += 2) {
              const du = dist2D(bUnits[i].x, bUnits[i].z, e.x, e.z);
              if (du < cd) cd = du;
            }
            if (cd < minCavDist) minCavDist = cd;
          }
        }
        if (minEnemyDist < minTeamEnemyDist) minTeamEnemyDist = minEnemyDist;
        if (minCavDist < minTeamCavDist) minTeamCavDist = minCavDist;

        const prev = tacState.bodies.get(bKey) || {
          posture: POSTURE.AUTO,
          anchorX: bx,
          anchorZ: bz,
          squareCenter: null,
          cavNear: false,
          cavClearT: now,
          cohesion: 1,
          moveTarget: null,
          distToMoveTarget: 0,
          shouldAdvance: false,
        };

        const inCoverCount = bUnits.filter(u => u.inCov || u.cv).length;
        const mostlyInCover = inCoverCount >= bUnits.length * 0.4;
        const cavThreat = minCavDist < 30 && bUnits.length >= 6 && !mostlyInCover;
        if (cavThreat) {
          prev.cavNear = true;
          prev.cavClearT = now;
        } else if (minCavDist > 42 && now - prev.cavClearT > 3.5) {
          prev.cavNear = false;
        }

        const rep = bUnits[0];
        const explicitOverride = (rep.cmdG && tacState.groupOverrides.get(rep.cmdG)) || (teamOverride && teamOverride !== POSTURE.AUTO ? teamOverride : null);

        let nextPosture = POSTURE.AUTO;
        if (explicitOverride) {
          nextPosture = explicitOverride;
        } else if (prev.cavNear) {
          if (prev.posture !== POSTURE.SQUARE) {
            prev.squareCenter = { x: bx, z: bz };
            shoutOnce(M, bUnits.find(u => getUnitRole(u) === 'officer') || rep, A.D, 'square', 5);
          }
          nextPosture = POSTURE.SQUARE;
        } else if (cfg.regroupingAndDoctrines && bUnits.length >= 5) {
          const bodyMor = bUnits.reduce((s, u) => s + (u.mor ?? 100), 0) / bUnits.length;
          const armyKey = A.D && A.D.key;
          if ((bodyMor < 42 || prev.cohesion < 0.45) && minEnemyDist > 12) {
            const ldr = bUnits.find(u => getUnitRole(u) === 'standard' || getUnitRole(u) === 'officer') || rep;
            const [rx, rz] = clampToMap(M, ldr.x - A.f * 5, ldr.z, 8);
            prev.anchorX = rx;
            prev.anchorZ = rz;
            if (prev.posture !== POSTURE.LINE) shoutOnce(M, ldr, A.D, 'regroup', 12);
            nextPosture = POSTURE.LINE;
          } else if (armyKey === 'grandearmee') {
            if (minEnemyDist > 54) nextPosture = POSTURE.COLUMN;
            else if (minEnemyDist > 24) {
              if (prev.posture === POSTURE.COLUMN) shoutOnce(M, rep, A.D, 'line', 9);
              nextPosture = POSTURE.LINE;
            } else if (bodyMor > 52) {
              if (prev.posture !== POSTURE.CHARGE) shoutOnce(M, rep, A.D, 'charge', 9);
              nextPosture = POSTURE.CHARGE;
            } else {
              nextPosture = POSTURE.LINE;
            }
          } else if (armyKey === 'russia1812') {
            if (minEnemyDist < 22 && bodyMor > 54) {
              if (prev.posture !== POSTURE.CHARGE) shoutOnce(M, rep, A.D, 'charge', 10);
              nextPosture = POSTURE.CHARGE;
            } else if (minEnemyDist < 84) {
              nextPosture = POSTURE.LINE;
            }
          } else if (armyKey === 'peninsula') {
            if (minEnemyDist < 13 && nearEnemy && nearEnemy.morS === 'broken' && bodyMor > 65) {
              nextPosture = POSTURE.CHARGE;
            } else if (minEnemyDist < 84) {
              nextPosture = POSTURE.LINE;
            }
          } else if (armyKey === 'prussians') {
            if (minEnemyDist > 46) nextPosture = POSTURE.COLUMN;
            else if (minEnemyDist < 25 && bodyMor > 54) nextPosture = POSTURE.CHARGE;
            else nextPosture = POSTURE.LINE;
          }
        }

        const faceX = nearEnemy ? nearEnemy.x : bx + A.f * 40;
        const faceZ = nearEnemy ? nearEnemy.z : bz;
        let moveTarget = null;
        let shouldAdvance = false;

        if (nextPosture === POSTURE.SQUARE && bUnits.length >= 4) {
          const sc = prev.squareCenter || { x: bx, z: bz };
          prev.squareCenter = sc;
          assignSquareSlots(M, bUnits, sc.x, sc.z, A.f);
        } else if (nextPosture === POSTURE.COLUMN && bUnits.length >= 4) {
          if (prev.posture !== POSTURE.COLUMN) { prev.anchorX = bx; prev.anchorZ = bz; }
          if (nearEnemy && minEnemyDist > 38) moveTarget = { x: nearEnemy.x, z: nearEnemy.z };
          assignColumnSlots(M, bUnits, prev.anchorX, prev.anchorZ, faceX, faceZ);
        } else if (nextPosture === POSTURE.LINE && bUnits.length >= 4) {
          if (prev.posture !== POSTURE.LINE) { prev.anchorX = bx; prev.anchorZ = bz; for (const u of bUnits) delete u._napOrderLat; }
          if (nearEnemy && minEnemyDist > 64 && !mostlyInCover) {
            moveTarget = { x: nearEnemy.x, z: nearEnemy.z };
            shouldAdvance = true;
          }
          assignLineSlots(M, bUnits, prev.anchorX, prev.anchorZ, faceX, faceZ, ranksCount);
        } else if (nextPosture === POSTURE.CHARGE && bUnits.length >= 4) {
          if (prev.posture !== POSTURE.CHARGE) { prev.anchorX = bx; prev.anchorZ = bz; for (const u of bUnits) delete u._napOrderLat; }
          if (nearEnemy && minEnemyDist > 1.5) moveTarget = { x: nearEnemy.x, z: nearEnemy.z };
          assignLineSlots(M, bUnits, prev.anchorX, prev.anchorZ, faceX, faceZ, ranksCount, POSTURE.CHARGE);
        } else {
          for (const u of bUnits) tacState.unitSlot.delete(u);
          prev.squareCenter = null;
        }

        let inSlot = 0, slotted = 0;
        for (const u of bUnits) {
          const uPosture = (u.cmdG && tacState.groupOverrides.get(u.cmdG)) || nextPosture;
          tacState.unitPosture.set(u, uPosture);
          u.napSquareBrace = uPosture === POSTURE.SQUARE;
          u.napCharging = uPosture === POSTURE.CHARGE || !!u.chg;

          if (uPosture === POSTURE.SQUARE) counts.square++;
          else if (uPosture === POSTURE.COLUMN || (uPosture === POSTURE.AUTO && A.ln && A.ln.st === 'adv')) counts.column++;
          else if (uPosture === POSTURE.CHARGE || u.chg) counts.charge++;
          else counts.line++;

          const sl = tacState.unitSlot.get(u);
          if (sl) {
            slotted++;
            if (dist2D(u.x, u.z, sl.x, sl.z) < 4.5) inSlot++;
          }
        }

        prev.posture = nextPosture;
        prev.moveTarget = moveTarget;
        prev.shouldAdvance = shouldAdvance;
        prev.distToMoveTarget = moveTarget ? dist2D(prev.anchorX, prev.anchorZ, moveTarget.x, moveTarget.z) : 0;
        prev.cohesion = slotted > 0 ? inSlot / slotted : 1;
        tacState.bodies.set(bKey, prev);

        if (nextPosture === POSTURE.SQUARE) teamDominantPosture = POSTURE.SQUARE;
      }

      // C) Cohesive Open Skirmisher Screen (screen ahead of line, fall back if enemy infantry/cav closes in)
      if (cfg.skirmishScreen && skirmUnits.length >= 2 && oppUnits.length > 0 && lineInf.length > 0) {
        let ex = 0, ez = 0;
        for (const e of oppUnits) { ex += e.x; ez += e.z; }
        ex /= oppUnits.length; ez /= oppUnits.length;
        const dx = ex - teamCx, dz = ez - teamCz;
        const dLine = Math.hypot(dx, dz) || 1;
        const fx = dx / dLine, fz = dz / dLine;
        const rx = -fz, rz = fx;
        const face = Math.atan2(fz, fx);
        const sortedSk = skirmUnits.slice().sort((a, b) => a.id - b.id);
        const screenLead = minTeamCavDist < 28 || minTeamEnemyDist < 22 ? -10 : 14;
        for (let i = 0; i < sortedSk.length; i++) {
          const sk = sortedSk[i];
          if (sk.morS === 'broken' || sk.inCov || sk.cv) {
            tacState.unitSlot.delete(sk);
            continue;
          }
          const lat = (i - (sortedSk.length - 1) / 2) * 3.1;
          const [sx, sz] = clampToMap(M, teamCx + fx * screenLead + rx * lat, teamCz + fz * screenLead + rz * lat, 8);
          tacState.unitSlot.set(sk, { x: sx, z: sz, face, posture: POSTURE.SKIRMISH, rank: 0 });
        }
      }

      // D) Split Cavalry AI: Heavy Wedge (avoid squares, smash batteries) vs Light Flankers (Cossacks/Hussars sweep flanks)
      if (cfg.cavalryDiamondFormation) {
        const heavyCav = [];
        const lightCav = [];
        for (const u of teamUnits) {
          if (!isCavalry(u) || !isNapoleonicUnit(u) || u.morS === 'broken') continue;
          const r = getUnitRole(u);
          if (r === 'cav_heavy') heavyCav.push(u);
          else lightCav.push(u);
        }

        // 1. Heavy Cavalry Wedge/Diamond
        if (heavyCav.length >= 3 && oppUnits.length > 0) {
          let cx = 0, cz = 0;
          for (const c of heavyCav) { cx += c.x; cz += c.z; }
          cx /= heavyCav.length; cz /= heavyCav.length;
          let tgt = null, bestScore = 1e9;
          for (const e of oppUnits) {
            const d = dist2D(cx, cz, e.x, e.z);
            const inSquare = !!e.napSquareBrace;
            const isGun = !!(e.gun || (e.T && e.T.gun));
            const score = d * (isGun ? 0.58 : inSquare ? 2.4 : e.morS === 'broken' ? 0.72 : 1.0);
            if (score < bestScore) { bestScore = score; tgt = e; }
          }
          if (tgt && dist2D(cx, cz, tgt.x, tgt.z) > 10.5) {
            assignDiamondSlots(M, heavyCav, cx, cz, tgt.x, tgt.z);
            for (const c of heavyCav) c._napInDiamond = true;
            if (now - (tacState._lastDiamShout || -99) > 14) {
              tacState._lastDiamShout = now;
              shoutOnce(M, heavyCav[0], A.D, 'diamond', 14);
            }
          } else {
            for (const c of heavyCav) {
              c._napInDiamond = false;
              tacState.unitSlot.delete(c);
            }
          }
        }

        // 2. Light Cavalry / Don Cossacks / Lancers — Flank Sweep around enemy line to raid guns & routs
        if (lightCav.length >= 3 && oppUnits.length > 0) {
          let cx = 0, cz = 0;
          for (const c of lightCav) { cx += c.x; cz += c.z; }
          cx /= lightCav.length; cz /= lightCav.length;
          let ex = 0, ez = 0;
          let gunTgt = null, gunD = 1e9;
          for (const e of oppUnits) {
            ex += e.x; ez += e.z;
            if ((e.gun || (e.T && e.T.gun)) && dist2D(cx, cz, e.x, e.z) < gunD) {
              gunD = dist2D(cx, cz, e.x, e.z);
              gunTgt = e;
            }
          }
          ex /= oppUnits.length; ez /= oppUnits.length;
          const flankSide = cz >= ez ? 1 : -1;
          const flankZ = ez + flankSide * Math.min(48, Math.max(24, (M.cd || 70) * 0.55));
          const targetPt = gunTgt && gunD < 44 ? { x: gunTgt.x, z: gunTgt.z } : { x: ex + A.f * 10, z: flankZ };
          const [tx, tz] = clampToMap(M, targetPt.x, targetPt.z, 10);
          if (dist2D(cx, cz, tx, tz) > 11) {
            assignDiamondSlots(M, lightCav, cx, cz, tx, tz);
            for (const c of lightCav) c._napInDiamond = true;
            if (now - (tacState._lastFlankShout || -99) > 15) {
              tacState._lastFlankShout = now;
              shoutOnce(M, lightCav[0], A.D, 'flank', 15);
            }
          } else {
            for (const c of lightCav) {
              c._napInDiamond = false;
              tacState.unitSlot.delete(c);
            }
          }
        }
      }

      tacState.teams[teamId] = {
        posture: teamDominantPosture,
        anchorX: teamCx,
        anchorZ: teamCz,
        minEnemyDist: minTeamEnemyDist,
        minCavDist: minTeamCavDist,
        officerCount,
        standardCount,
        counts,
        totalInf: lineInf.length + skirmUnits.length,
        avgMorale: morN ? Math.round(morSum / morN) : 100,
      };
    }
  });

  // 2. Wrap Bb.prototype.ai cleanly (never freeze units out of origAi's aiming/friendly-fire loop!)
  if (window.__dbg && typeof window.__dbg.chainWrap === 'function') {
    window.__dbg.chainWrap('ai', origAi => {
      return function napoleonAi(dt) {
        if (
          !cfg.enabled ||
          !cfg.formationsAndTactics ||
          !isNapoleonicUnit(this) ||
          !this.active() ||
          isPlayerControlled(this)
        ) {
          return origAi.call(this, dt);
        }
        if (!M.bX || M.bX.phase !== 'fight' || this.morS === 'broken') {
          this.napSquareBrace = false;
          this.napHedgeBrace = false;
          this.napBracedWall = false;
          this.napCharging = false;
          this._napSecondRank = false;
          return origAi.call(this, dt);
        }

        const role = getUnitRole(this);
        if (role === 'artillery') {
          return origAi.call(this, dt);
        }

        if (role.startsWith('cav_')) {
          if (cfg.cavalryDiamondFormation && this._napInDiamond) {
            const dSlot = tacState.unitSlot.get(this);
            const dThreat = findNearestThreat(M, this, 9.5);
            if (dSlot && !dThreat) {
              const mv = moveToSlot(this, dSlot, 3.6);
              if (mv) return mv;
            }
          }
          return origAi.call(this, dt);
        }

        // Tick volleyDelay if queued
        if (this.volleyDelay >= 0) {
          this.volleyDelay -= dt;
          if (this.volleyDelay < 0 && this.state === 'idle' && this.reload <= 0 && this.canShoot()) {
            this.startShoot();
            if (this.state === 'act') return this.ret(0, 0, null);
          }
        }

        const eff = getEffectivePosture(this);
        const nearThreat = findNearestThreat(M, this, 14);

        // Hard reload guard for free-fire skirmishers (voltige/baker)
        if (this.rng && this.rng.free && (this.mag || 0) <= 0) {
          if (this.reload <= 0) {
            this.reload = (this.rng.reload || 8) * (0.9 + M.jn() * 0.2);
            this.rlMax = this.reload;
            this.mag = this.rng.mag || 1;
          }
          this.kneel = false;
        }

        // Suppress erratic skirmisher sidestepping when they have clean LOS at range
        if (role === 'skirmish' && this.sideStep > 0) {
          this.sideStep = 0;
        }

        if (isBayonetInfantry(this)) {
          if (nearThreat && nearThreat.d < 3.4 && this.reload > 0) {
            this.reload = Math.min((this.rng && this.rng.reload) || 7, this.reload + dt);
          }

          // Reactive Anti-Cavalry Hedge (< 12.5m, unless sheltered behind wall/cover)
          if (nearThreat && isCavalry(nearThreat.e) && nearThreat.d < 12.5 && !this.inCov && !this.cv) {
            this.napHedgeBrace = true;
            const cavAng = Math.atan2(nearThreat.e.z - this.z, nearThreat.e.x - this.x);
            const ctx = analyzeRankContext(M, this, nearThreat.e);
            this._napSecondRank = !!ctx.frontAlly;
            this.kneel = !ctx.frontAlly && nearThreat.d < 10;

            if (nearThreat.d <= this.reach() + 0.8 && this.state === 'idle' && this.cool <= 0) {
              this.target = nearThreat.e;
              this.engaged = true;
              this.face = cavAng;
              this.startAttack(this.pickAttack(nearThreat.e));
              return this.ret(0, 0, cavAng);
            }
            if (nearThreat.d > 6.5 && this.canShoot() && this.reload <= 0 && this.cool <= 0 && this.state === 'idle') {
              this.supTgt = nearThreat.e;
              this.startShoot();
              return this.ret(0, 0, cavAng);
            }
            return this.ret(0, 0, cavAng);
          } else {
            this.napHedgeBrace = false;
          }

          // 2-Rank Bayonet Wall Support & Fencing Distance (< 4.5m vs infantry)
          if (nearThreat && nearThreat.d < 4.5 && !isCavalry(nearThreat.e)) {
            const threat = nearThreat.e;
            const dThreat = nearThreat.d;
            const angToThreat = Math.atan2(threat.z - this.z, threat.x - this.x);
            const ctx = analyzeRankContext(M, this, threat);
            this._napSecondRank = !!ctx.frontAlly && ctx.frontEngaged;

            if (this._napSecondRank && dThreat > this.reach() + 0.4 && ctx.frontAlly && !this.inCov) {
              const sideSign = (this.id & 1) ? 1 : -1;
              const gapX = ctx.frontAlly.x - Math.cos(angToThreat) * 0.95 - Math.sin(angToThreat) * sideSign * 0.62;
              const gapZ = ctx.frontAlly.z - Math.sin(angToThreat) * 0.95 + Math.cos(angToThreat) * sideSign * 0.62;
              this.kneel = false;
              this.target = threat;
              this.engaged = true;
              return this.seek(gapX, gapZ, 2.5 * this.spd, angToThreat);
            }

            if (dThreat <= this.reach() + 0.45) {
              this.target = threat;
              this.engaged = true;
              this.kneel = false;
              if (this.state === 'idle' && this.cool <= 0) {
                this.face = angToThreat;
                this.startAttack(this.pickAttack(threat));
              }
              // Hold bayonet fencing distance instead of hugging at 0.3m
              if (dThreat < 1.15 && !this._napSecondRank) {
                const backSpd = 0.85 * this.spd;
                return this.ret(-Math.cos(angToThreat) * backSpd, -Math.sin(angToThreat) * backSpd, angToThreat);
              }
              return this.ret(0, 0, angToThreat);
            }
          } else {
            this._napSecondRank = false;
          }
        }

        this.napBracedWall = isBayonetInfantry(this) && !!(nearThreat && nearThreat.d < 12 && this.reload <= 0);

        // Skirmisher open-screen movement when far from slot
        const slot = tacState.unitSlot.get(this);
        if (slot && eff === POSTURE.SKIRMISH) {
          if (dist2D(this.x, this.z, slot.x, slot.z) > 6.5 && (!nearThreat || nearThreat.d > 14)) {
            const mv = moveToSlot(this, slot, 2.65);
            if (mv) {
              this.kneel = false;
              return mv;
            }
          }
          return origAi.call(this, dt);
        }

        // Explicit Formation Slot Control (Square / Column / Line / Charge)
        if (slot && eff !== POSTURE.AUTO && eff !== POSTURE.SKIRMISH) {
          if (eff === POSTURE.SQUARE) {
            this.napSquareBrace = true;
            const mv = moveToSlot(this, slot, 2.95);
            if (mv) {
              this.aiming = false;
              this.kneel = false;
              return mv;
            }
            this.kneel = !!slot.isOuter && this.reload <= 0;
            if (!slot.isOuter) return this.ret(0, 0, slot.face);
            return origAi.call(this, dt);
          }

          if (eff === POSTURE.CHARGE) {
            this.napCharging = true;
            this.kneel = false;
            if (!nearThreat || nearThreat.d > 3.8) {
              const mv = moveToSlot(this, slot, 3.25);
              if (mv) return mv;
              return this.ret(0, 0, slot.face);
            }
          } else {
            const mv = moveToSlot(this, slot, 2.45);
            if (mv) {
              this.kneel = false;
              return mv;
            }
            // In position in Line / Column: kneel Rank 0, hold for synchronized platoon volley, otherwise let origAi aim & fire safely!
            const now = M.bX ? M.bX.t : 0;
            this.kneel = eff === POSTURE.LINE && slot.rank === 0 && this.reload <= 0 && (!nearThreat || nearThreat.d > 5.0);
            if (now < (this._napHoldVolleyUntil || 0) && this.reload <= 0) {
              this.aiming = true;
              return this.ret(0, 0, slot.face);
            }
            return origAi.call(this, dt);
          }
        }

        // Prevent vanilla origAi's solo-breakaway timers (smallT / noFree / noShot) from pulling individual line soldiers out of formation!
        if (isBayonetInfantry(this) && role !== 'skirmish') {
          const teamA = M.ub && M.ub[this.team];
          if (teamA && !teamA.charge && !this.chg && (!nearThreat || nearThreat.d > 6)) {
            this.smallT = null;
            this.noFree = null;
            if (this.noShot > 0 && this.noShot < 90) this.noShot = 0;
          }
        }

        // Clear aiming state immediately while reloading so units never stay stuck aiming
        if (this.reload > 0) {
          this.aiming = false;
          this.aimB = 0;
        }

        const out = origAi.call(this, dt);
        if (this.reload > 0) {
          this.aiming = false;
        }
        return out;
      };
    });
  }
}
