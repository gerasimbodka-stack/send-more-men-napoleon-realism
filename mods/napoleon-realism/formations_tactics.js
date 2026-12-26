// Napoleonic Realism Overhaul v3.1 — Smart 1812 Battlefield AI: Cohesive Echelon Bounds, Synchronized Volleys, Skirmisher Screen, Flanking Cavalry & Zero Retreats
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
  _detVolleyWait: new Map(),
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
    if (kind === 'diamond') return ['РОМБОМ НА БАТАРЕЮ!', 'МАРШ-МАРШ!'];
    if (kind === 'flank') return ['В ОБХОД! НА ПУШКИ!', 'ЗАХОДИ С ФЛАНГА!'];
    if (kind === 'advance') return ['СОМКНУТЬ РЯДЫ! ВПЕРЁД!', 'ШАГОМ МАРШ!'];
  }
  if (key === 'grandearmee') {
    if (kind === 'square') return ['FORMEZ LE CARRÉ!', 'GARE À LA CAVALERIE!'];
    if (kind === 'charge') return ['À LA BAÏONNETTE!', 'PAS DE CHARGE! EN AVANT!'];
    if (kind === 'line') return ['DÉPLOYEZ EN LIGNE!', 'SERREZ LES RANGS!'];
    if (kind === 'volley') return ['EN JOUE! FEU!', 'FEU DE PELOTON!'];
    if (kind === 'diamond') return ['EN COIN! CHARGEZ!'];
    if (kind === 'flank') return ['SUR LE FLANC! CHARGEZ!'];
    if (kind === 'advance') return ['EN AVANT! PAS DE CHARGE!'];
  }
  if (key === 'prussians') {
    if (kind === 'square') return ['KARREE BILDEN!', 'KAVALLERIE!'];
    if (kind === 'charge') return ['MIT DEM BAJONETT!', 'VORWÄRTS! HURRA!'];
    if (kind === 'line') return ['IN LINIE AUFSTELLEN!', 'STEHT FEST!'];
    if (kind === 'volley') return ['LEGT AN! FEUER!'];
    if (kind === 'diamond') return ['KEIL FORMIREN! ATTACKIEREN!'];
    if (kind === 'flank') return ['IN DIE FLANKE! MARSCH!'];
    if (kind === 'advance') return ['VORWÄRTS MARSCH!'];
  }
  if (kind === 'diamond') return ['FORM WEDGE! CHARGE THE GUNS!'];
  if (kind === 'flank') return ['SWEEP THE FLANK!'];
  if (kind === 'square') return ['FORM SQUARE! PREPARE FOR CAVALRY!'];
  if (kind === 'charge') return ['FIX BAYONETS! CHARGE!'];
  if (kind === 'line') return ['FORM LINE! STEADY!', 'TWO RANKS! STAND FAST!'];
  if (kind === 'volley') return ['MAKE READY! PRESENT! FIRE!'];
  if (kind === 'advance') return ['FORWARD MARCH! STEADY!'];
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
    const platSize = arr.length > 180 ? 22 : 14;
    const numPlats = Math.max(1, Math.round(arr.length / platSize));
    const perPlat = Math.ceil(arr.length / numPlats);
    for (let i = 0; i < arr.length; i++) {
      const pIdx = Math.floor(i / perPlat);
      arr[i]._napDetKey = `${bKey}_p${pIdx}`;
    }
  }

  for (const u of Sb) {
    if (!u || !u.active() || !isNapoleonicUnit(u)) continue;
    const role = getUnitRole(u);
    if (role !== 'officer' && role !== 'standard') continue;
    let bestDet = null;
    let bestD = 1e9;
    for (const a of M.ML(u.x, u.z, 45)) {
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
  if (u._napDetKey) return u._napDetKey;
  if (u.genG) return `gen_${u.team}_${u.genG.id}`;
  if (u.slot && u.slot.g) return `slot_${u.team}_${u.slot.g}`;
  const tKey = (u.T && u.T.key) || 'line';
  return `team_${u.team}_${tKey}_${(u.id || 0) & 1}`;
}

function clampToMap(M, x, z, margin = 8) {
  const maxX = Math.max(30, (M.Ed || 112) - margin);
  const maxZ = Math.max(25, (M.cd || 70) - margin);
  const sx = Number.isFinite(x) ? x : 0;
  const sz = Number.isFinite(z) ? z : 0;
  return [
    Math.max(-maxX, Math.min(maxX, sx)),
    Math.max(-maxZ, Math.min(maxZ, sz)),
  ];
}

function hasClearFireLane(M, u, tx, tz) {
  const dx = tx - u.x;
  const dz = tz - u.z;
  const dist = Math.hypot(dx, dz) || 1;
  const fx = dx / dist;
  const fz = dz / dist;
  let blockers = 0;
  for (const a of M.ML(u.x + fx * 2.2, u.z + fz * 2.2, 4.2)) {
    if (a === u || a.team !== u.team || !a.active()) continue;
    const ax = a.x - u.x;
    const az = a.z - u.z;
    const fwd = ax * fx + az * fz;
    if (fwd < 0.35 || fwd > Math.min(5.0, dist - 0.5)) continue;
    const lat = Math.abs(-ax * fz + az * fx);
    // Kneeling rank 0 in front is clear to shoot over cleanly!
    if (a.kneel && fwd < 2.6) continue;
    if (lat < 0.52) {
      blockers++;
      if (blockers >= 1) return false;
    }
  }
  return true;
}

function pickPlatoonTarget(M, bx, bz, oppUnits) {
  if (!oppUnits.length) return null;
  // Target enemy infantry/artillery clusters so passing enemy cavalry never stalls an infantry battalion!
  let best = null;
  let bestScore = -1e9;
  for (let i = 0; i < oppUnits.length; i++) {
    const e = oppUnits[i];
    if (!e.active()) continue;
    if (isCavalry(e)) continue;
    const d = dist2D(bx, bz, e.x, e.z);
    const isGun = !!(e.gun || (e.T && e.T.gun) || getUnitRole(e) === 'crew');
    let clusterBonus = 0;
    for (const n of M.ML(e.x, e.z, 12)) {
      if (n.team === e.team && n.active() && !isCavalry(n)) clusterBonus += 4.5;
    }
    const weight = isGun ? 12 : 14;
    const score = weight + Math.min(48, clusterBonus) - d * 1.15;
    if (score > bestScore) {
      bestScore = score;
      best = e;
    }
  }
  if (best) return best;
  // Only fall back to enemy cavalry when zero infantry/artillery remain
  let bestCav = null, bestCavD = 1e9;
  for (const e of oppUnits) {
    if (!e.active()) continue;
    const d = dist2D(bx, bz, e.x, e.z);
    if (d < bestCavD) { bestCavD = d; bestCav = e; }
  }
  return bestCav;
}

function routeWithBridges(M, ax, az, tx, tz, teamF) {
  const fx = window.__smmMapEnv && window.__smmMapEnv.xS && window.__smmMapEnv.xS.fx;
  if (fx && fx.streamX != null && fx.roadZ != null) {
    const sx = fx.streamX;
    // Only route platoons already near the highway across the bridge; outer wings ford cleanly without clogging!
    if ((ax - sx) * (tx - sx) < 0 && Math.abs(ax - sx) < 28) {
      if (Math.abs(az - fx.roadZ) < 18 && Math.abs(az - fx.roadZ) > 3.2) {
        return { x: sx + teamF * 4.5, z: fx.roadZ, viaBridge: true };
      }
    }
  }
  return { x: tx, z: tz, viaBridge: false };
}

function assignSquareSlots(M, bKey, bs, units, cx, cz, teamF) {
  const n = units.length;
  if (!n) return;
  const sorted = units.slice().sort((a, b) => a.id - b.id);
  const outerCount = Math.min(n, Math.max(8, Math.ceil(n * 0.56)));
  const spacing = 1.32;
  const perSide = Math.max(2, Math.ceil(outerCount / 4));
  const half = Math.max(2.3, ((perSide - 1) * spacing) / 2 + 0.7);
  bs.anchorX = cx;
  bs.anchorZ = cz;
  bs.fx = teamF;
  bs.fz = 0;

  const placeOnWall = (idx, total, ringHalf, isOuter, rank) => {
    const sideIdx = Math.floor((idx * 4) / total);
    const sideStart = Math.floor((sideIdx * total) / 4);
    const sideEnd = Math.floor(((sideIdx + 1) * total) / 4);
    const countOnSide = Math.max(1, sideEnd - sideStart);
    const posOnSide = idx - sideStart;
    const frac = countOnSide === 1 ? 0 : posOnSide / (countOnSide - 1) - 0.5;
    const span = Math.max(0.8, (ringHalf - 0.6) * 2);
    let ox, oz, face;
    if (sideIdx === 0) {
      ox = teamF * ringHalf; oz = frac * span; face = teamF > 0 ? 0 : Math.PI;
    } else if (sideIdx === 1) {
      ox = -teamF * frac * span; oz = ringHalf; face = Math.PI / 2;
    } else if (sideIdx === 2) {
      ox = -teamF * ringHalf; oz = -frac * span; face = teamF > 0 ? Math.PI : 0;
    } else {
      ox = teamF * frac * span; oz = -ringHalf; face = -Math.PI / 2;
    }
    return { bodyKey: bKey, relFwd: ox * teamF, relLat: oz, face, absOffset: true, ox, oz, posture: POSTURE.SQUARE, isOuter, rank };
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

function assignColumnSlots(M, bKey, bs, units, targetX, targetZ, posture = POSTURE.COLUMN) {
  const n = units.length;
  if (!n) return;
  const dx = targetX - bs.anchorX;
  const dz = targetZ - bs.anchorZ;
  const dist = Math.hypot(dx, dz) || 1;
  bs.fx = dx / dist;
  bs.fz = dz / dist;
  const face = Math.atan2(bs.fz, bs.fx);

  const files = Math.min(6, Math.max(3, Math.ceil(n / 3)));
  const fileSp = 1.72;
  const rankSp = 1.88;
  const sorted = units.slice().sort((a, b) => {
    const ra = getUnitRole(a), rb = getUnitRole(b);
    const pa = (ra === 'officer' || ra === 'standard') ? 1 : 0;
    const pb = (rb === 'officer' || rb === 'standard') ? 1 : 0;
    return pa - pb || a.id - b.id;
  });

  for (let i = 0; i < sorted.length; i++) {
    const rank = Math.floor(i / files);
    const file = i % files;
    const countInRank = Math.min(files, n - rank * files);
    const lat = (file - (countInRank - 1) / 2) * fileSp;
    const fwd = -rank * rankSp;
    tacState.unitSlot.set(sorted[i], { bodyKey: bKey, relFwd: fwd, relLat: lat, face, posture, rank });
  }
}

function assignLineSlots(M, bKey, bs, units, targetX, targetZ, ranksCount, posture = POSTURE.LINE) {
  const n = units.length;
  if (!n) return;
  const dx = targetX - bs.anchorX;
  const dz = targetZ - bs.anchorZ;
  const dist = Math.hypot(dx, dz) || 1;
  let fx = dx / dist;
  let fz = dz / dist;
  // Keep firing lines broad & parallel to the battle front unless enemy is very close (<24m)
  if (dist > 24 && Math.abs(fz) > 0.42) {
    fz = Math.sign(fz) * 0.42;
    const fxSign = fx >= 0 ? 1 : -1;
    fx = fxSign * Math.sqrt(Math.max(0.1, 1 - fz * fz));
  }
  bs.fx = fx;
  bs.fz = fz;
  const rx = -bs.fz;
  const rz = bs.fx;
  const face = Math.atan2(bs.fz, bs.fx);

  const fighters = [];
  const command = [];
  for (const u of units) {
    const r = getUnitRole(u);
    if (r === 'officer' || r === 'standard') command.push(u);
    else fighters.push(u);
  }

  fighters.sort((a, b) => {
    const la = (a.x - bs.anchorX) * rx + (a.z - bs.anchorZ) * rz;
    const lb = (b.x - bs.anchorX) * rx + (b.z - bs.anchorZ) * rz;
    return la - lb || a.id - b.id;
  });

  const fn = fighters.length;
  const ranks = Math.max(2, Math.min(3, ranksCount || 2));
  const files = Math.max(1, Math.ceil(Math.max(1, fn) / ranks));
  const fileSp = 1.78;
  const rankSp = 1.95;

  for (let rank = 0; rank < ranks && fn > 0; rank++) {
    const start = rank * files;
    const end = Math.min(fn, start + files);
    const countInRank = end - start;
    if (countInRank <= 0) break;
    const rankSlice = fighters.slice(start, end);
    const fwd = -rank * rankSp;
    // Stagger rear ranks laterally so they fire between front-rank shoulders cleanly!
    const stag = rank === 1 ? 0.5 * fileSp : rank === 2 ? -0.35 * fileSp : 0;
    for (let file = 0; file < rankSlice.length; file++) {
      const u = rankSlice[file];
      if (!u) continue;
      const lat = (file - (countInRank - 1) / 2) * fileSp + stag;
      tacState.unitSlot.set(u, { bodyKey: bKey, relFwd: fwd, relLat: lat, face, posture, rank });
    }
  }

  // Officers & standard bearers march right behind Rank 1 center, never charging ahead solo!
  for (let c = 0; c < command.length; c++) {
    const lat = (c - (command.length - 1) / 2) * 1.65;
    tacState.unitSlot.set(command[c], {
      bodyKey: bKey,
      relFwd: -Math.min(ranks, 2) * rankSp - 1.1,
      relLat: lat,
      face,
      posture,
      rank: ranks,
    });
  }
}

function assignDiamondSlots(M, units, cx, cz, targetX, targetZ) {
  const n = units.length;
  if (n < 3) return;
  const dx = targetX - cx;
  const dz = targetZ - cz;
  const dist = Math.hypot(dx, dz) || 1;
  const fx = dx / dist;
  const fz = dz / dist;
  const rx = -fz;
  const rz = fx;
  const face = Math.atan2(fz, fx);
  const sorted = units.slice().sort((a, b) => ((a.x - cx) * rx + (a.z - cz) * rz) - ((b.x - cx) * rx + (b.z - cz) * rz) || a.id - b.id);
  const lead = Math.min(14, Math.max(5, dist * 0.35));
  const halfRows = Math.max(1, Math.ceil(Math.sqrt(n)));

  let idx = 0;
  let row = 0;
  while (idx < n) {
    const rowWidth = row <= halfRows ? Math.min(n - idx, row + 1) : Math.min(n - idx, Math.max(1, 2 * halfRows - row + 1));
    const fwd = lead - row * 2.95;
    for (let j = 0; j < rowWidth; j++) {
      const lat = (j - (rowWidth - 1) / 2) * 2.55;
      const [sx, sz] = clampToMap(M, cx + fx * fwd + rx * lat, cz + fz * fwd + rz * lat, 9);
      tacState.unitSlot.set(sorted[idx], { x: sx, z: sz, face, posture: 'diamond', rank: row });
      idx++;
    }
    row++;
  }
}

function resolveSlotWorld(M, slot) {
  if (!slot) return null;
  if (slot.bodyKey) {
    const bs = tacState.bodies.get(slot.bodyKey);
    if (!bs) return null;
    if (slot.absOffset) {
      const [x, z] = clampToMap(M, bs.anchorX + slot.ox, bs.anchorZ + slot.oz, 6);
      return { x, z, face: slot.face, rank: slot.rank, isOuter: slot.isOuter, posture: slot.posture };
    }
    const fx = bs.fx || 1;
    const fz = bs.fz || 0;
    const rx = -fz;
    const rz = fx;
    const [x, z] = clampToMap(M, bs.anchorX + fx * slot.relFwd + rx * slot.relLat, bs.anchorZ + fz * slot.relFwd + rz * slot.relLat, 6);
    return { x, z, face: slot.face, rank: slot.rank, isOuter: slot.isOuter, posture: slot.posture };
  }
  return slot;
}

function moveToWorld(u, tx, tz, face, maxSpd) {
  if (!u || !Number.isFinite(u.x) || !Number.isFinite(u.z) || !Number.isFinite(tx) || !Number.isFinite(tz)) return null;
  const dx = tx - u.x;
  const dz = tz - u.z;
  const d = Math.hypot(dx, dz);
  if (!Number.isFinite(d) || d <= 0.25) return null;
  const baseSpd = Number.isFinite(u.spd) ? u.spd : 1;
  const spdMul = maxSpd * baseSpd * (u.sev && (u.sev.lf || u.sev.ln) ? 0.35 : 1);
  const safeFace = Number.isFinite(face) ? face : (Number.isFinite(u.face) ? u.face : 0);
  if (d < 2.2) {
    const s = Math.min(spdMul, (0.9 + d * 1.6) * baseSpd);
    return u.ret((dx / d) * s, (dz / d) * s, safeFace);
  }
  return u.seek(tx, tz, spdMul, d < 3.5 ? safeFace : void 0);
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

function findShootTarget(M, u, maxR, preferWeak = false) {
  let best = null;
  let bestScore = 1e9;
  for (const e of M.ML(u.x, u.z, maxR)) {
    if (e.team === u.team || !e.active()) continue;
    const d = dist2D(u.x, u.z, e.x, e.z);
    if (d < 2.8 || d > maxR) continue;
    if (!M.Hb(u.x, u.y + 1.45, u.z, e.x, M.md(e.x, e.z) + 1.15, e.z)) continue;
    const r = getUnitRole(e);
    const weight = preferWeak && (r === 'crew' || r === 'officer' || r === 'skirmish' || e.gun) ? 0.65 : 1.0;
    const score = d * weight + (e.down ? 22 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = { e, d };
    }
  }
  return best;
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
    if (fwd > 0.3 && d >= 0.45 && d <= 2.2 && lat < 1.4 && d < frontAllyD) {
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
    const safeDt = Number.isFinite(dt) && dt > 0 && dt < 0.5 ? dt : 0.016;
    const Sb = M.Sb || [];
    const ub = M.ub || [];

    // 0. Smoothly advance active marching/charging platoon anchors EVERY frame so movement has zero pulsing!
    for (const bs of tacState.bodies.values()) {
      if (!bs || !bs.moveTarget || bs.distToMoveTarget <= 1.2) continue;
      if (bs.posture === POSTURE.SQUARE) continue;
      if (!Number.isFinite(bs.anchorX) || !Number.isFinite(bs.anchorZ)) continue;
      const dx = bs.moveTarget.x - bs.anchorX;
      const dz = bs.moveTarget.z - bs.anchorZ;
      const d = Math.hypot(dx, dz) || 1;
      const speed = (bs.moveSpeed || 2.1) * safeDt;
      const [nx, nz] = clampToMap(M, bs.anchorX + (dx / d) * speed, bs.anchorZ + (dz / d) * speed, 7);
      bs.anchorX = nx;
      bs.anchorZ = nz;
      bs.distToMoveTarget = dist2D(nx, nz, bs.moveTarget.x, bs.moveTarget.z);
    }

    // 1. Canister friendly-fire guard: pause artillery canister briefly if >=2 friendly soldiers stand in the muzzle cone
    for (const g of Sb) {
      if (!g || !g.active() || !(g.gun || (g.T && g.T.gun))) continue;
      if (g.cool > 0.25 || g.reload > 0) continue;
      if ((g.ndc || 999) > 58) continue;
      const cf = Math.cos(g.face || 0), sf = Math.sin(g.face || 0);
      let alliesAhead = 0;
      for (const a of M.ML(g.x + cf * 8, g.z + sf * 8, 10)) {
        if (a.team !== g.team || !a.active() || a.gun) continue;
        const ax = a.x - g.x, az = a.z - g.z;
        const fwd = ax * cf + az * sf;
        if (fwd > 1.5 && fwd < 18 && Math.abs(-ax * sf + az * cf) < Math.max(1.4, fwd * 0.24)) {
          alliesAhead++;
          if (alliesAhead >= 2) {
            g.cool = Math.max(g.cool || 0, 0.35);
            break;
          }
        }
      }
    }

    // 2. Synchronized Platoon Volley Director (fires clean staggered rolling volleys without forcing head-level aim!)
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
          Math.hypot(u.vx3 || 0, u.vz3 || 0) <= 1.7
        ) {
          if (!detReady.has(bk)) detReady.set(bk, []);
          detReady.get(bk).push(u);
        }
      }

      for (const [bk, readyUnits] of detReady) {
        const bs = tacState.bodies.get(bk);
        const total = detTotal.get(bk) || readyUnits.length;
        const frac = readyUnits.length / Math.max(1, total);
        const firstWait = tacState._detVolleyWait.get(bk);
        if (frac < 0.55 && total >= 5) {
          if (firstWait == null) tacState._detVolleyWait.set(bk, now);
          if (now - (firstWait ?? now) < 1.85) {
            for (const ru of readyUnits) ru._napHoldVolleyUntil = now + 0.24;
            continue;
          }
        }
        tacState._detVolleyWait.delete(bk);

        const rep = readyUnits[0];
        const maxR = (rep.rng && rep.rng.range ? rep.rng.range[1] : 78) * 0.85;
        const tgtInfo = findShootTarget(M, rep, maxR, false);
        if (!tgtInfo) continue;

        if (readyUnits.length >= 4) {
          const teamA = ub[rep.team];
          if (teamA) shoutOnce(M, rep, teamA.D, 'volley', 4.8);
          spawnBattleSmoke(M, rep.x + Math.cos(rep.face || 0) * 2.5, rep.z + Math.sin(rep.face || 0) * 2.5, 11, 7.5);
        }
        if (bs) bs.lastVolleyT = now;

        const skill = rep.T && rep.T._napSkill != null ? rep.T._napSkill : 0.85;
        const spreadT = Math.max(0.06, 0.17 - skill * 0.09);
        for (let i = 0; i < readyUnits.length; i++) {
          const u = readyUnits[i];
          const slot = tacState.unitSlot.get(u);
          if (getEffectivePosture(u) === POSTURE.SQUARE && slot && !slot.isOuter) continue;
          if (!hasClearFireLane(M, u, tgtInfo.e.x, tgtInfo.e.z)) continue;
          u._napHoldVolleyUntil = 0;
          u.supTgt = tgtInfo.e;
          u.target = tgtInfo.e;
          u.aimFace = Math.atan2(tgtInfo.e.z - u.z, tgtInfo.e.x - u.x);
          u.volleyDelay = 0.02 + (i % 6) * (spreadT / 6);
        }
      }
    }

    // 3. Per-Platoon Doctrinal Director, Skirmisher Screen & Smart Cavalry Commander
    const tickInterval = cfg.largeScaleCompat && Sb.length > 1500 ? 0.65 : (cfg.largeScaleCompat && Sb.length > 600 ? 0.35 : 0.15);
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

      // Prevent vanilla vB[team].holding/defend from dragging AI platoons backwards to spawn anchor ax!
      if (!A.pOrd && !A.tutHold) {
        A.holding = false;
        A.defend = false;
      }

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
          if (role !== 'officer' && role !== 'standard') {
            sumX += u.x;
            sumZ += u.z;
          }
        }
        if (u.mor != null && Number.isFinite(u.mor)) {
          morSum += u.mor;
          morN++;
        }
      }

      const teamCx = lineInf.length ? sumX / Math.max(1, lineInf.filter(u => { const r = getUnitRole(u); return r !== 'officer' && r !== 'standard'; }).length) : A.ax;
      const teamCz = lineInf.length ? sumZ / Math.max(1, lineInf.filter(u => { const r = getUnitRole(u); return r !== 'officer' && r !== 'standard'; }).length) : A.cz;

      // Compute enemy main infantry/battery center for macro orientation
      let oppCx = 0, oppCz = 0, oppInfN = 0;
      for (const e of oppUnits) {
        if (!isCavalry(e)) {
          oppCx += e.x; oppCz += e.z; oppInfN++;
        }
      }
      if (!oppInfN && oppUnits.length) {
        for (const e of oppUnits) { oppCx += e.x; oppCz += e.z; oppInfN++; }
      }
      if (oppInfN) { oppCx /= oppInfN; oppCz /= oppInfN; }

      const bodyMap = new Map();
      for (const u of lineInf) {
        const k = getBodyKey(u);
        if (!bodyMap.has(k)) bodyMap.set(k, []);
        bodyMap.get(k).push(u);
      }

      const counts = { line: 0, column: 0, square: 0, charge: 0, skirmish: skirmUnits.length };
      const ranksCount = (A.D && A.D.lineFire && A.D.lineFire.ranks) || 2;
      const teamOverride = tacState.teamOverride[teamId];
      const armyKey = A.D && A.D.key;

      let teamDominantPosture = POSTURE.LINE;
      let minTeamEnemyDist = 1e9;
      let minTeamCavDist = 1e9;
      const platoonCenters = [];

      for (const [bKey, bUnits] of bodyMap) {
        const combatUnits = bUnits.filter(u => { const r = getUnitRole(u); return r !== 'officer' && r !== 'standard'; });
        const ref = combatUnits.length ? combatUnits : bUnits;
        // Anchor centroid biased toward leading 50% of platoon so front rank NEVER turns around to dress with stragglers!
        const leadSorted = ref.slice().sort((a, b) => (b.x - a.x) * A.f);
        const leadN = Math.max(1, Math.ceil(leadSorted.length * 0.5));
        let bx = 0, bz = 0;
        for (let i = 0; i < leadN; i++) bx += leadSorted[i].x;
        bx /= leadN;
        for (const u of ref) bz += u.z;
        bz /= ref.length;
        platoonCenters.push({ x: bx, z: bz, count: ref.length });

        const clusterTgt = pickPlatoonTarget(M, bx, bz, oppUnits);
        let nearInf = null;
        let minInfDist = 1e9;
        let nearCav = null;
        let minCavDist = 1e9;
        let cavWithin23 = 0;

        for (const e of oppUnits) {
          const d = dist2D(bx, bz, e.x, e.z);
          if (isCavalry(e)) {
            let minU = d;
            for (let i = 0; i < ref.length; i += 2) {
              const du = dist2D(ref[i].x, ref[i].z, e.x, e.z);
              if (du < minU) minU = du;
            }
            if (minU < minCavDist) { minCavDist = minU; nearCav = e; }
            if (minU < 23) cavWithin23++;
          } else {
            if (d < minInfDist) { minInfDist = d; nearInf = e; }
          }
        }
        const nearMain = clusterTgt || nearInf || nearCav;
        const mainDist = nearMain ? dist2D(bx, bz, nearMain.x, nearMain.z) : 1e9;
        if (mainDist < minTeamEnemyDist) minTeamEnemyDist = mainDist;
        if (minCavDist < minTeamCavDist) minTeamCavDist = minCavDist;

        const prev = tacState.bodies.get(bKey) || {
          posture: POSTURE.AUTO,
          anchorX: bx,
          anchorZ: bz,
          wingOffsetZ: bz - teamCz,
          fx: A.f,
          fz: 0,
          squareCenter: null,
          cavNear: false,
          cavClearT: now,
          lastVolleyT: -99,
          moveTarget: null,
          distToMoveTarget: 0,
          moveSpeed: 2.1,
        };

        // Keep anchor coupled smoothly to platoon centroid so stragglers never snap whole unit backwards
        if (dist2D(prev.anchorX, prev.anchorZ, bx, bz) > 10) {
          prev.anchorX = prev.anchorX * 0.55 + bx * 0.45;
          prev.anchorZ = prev.anchorZ * 0.55 + bz * 0.45;
        }

        const inCoverCount = ref.filter(u => u.inCov || u.cv).length;
        const mostlyInCover = inCoverCount >= ref.length * 0.4;
        const cavThreat = (cavWithin23 >= 2 || minCavDist < 14) && ref.length >= 7 && !mostlyInCover && minInfDist > 11;
        if (cavThreat) {
          prev.cavNear = true;
          prev.cavClearT = now;
        } else if (minCavDist > 26 || minInfDist <= 10 || (now - prev.cavClearT > 4.5 && minCavDist > 18)) {
          prev.cavNear = false;
        }

        const rep = bUnits[0];
        const explicitOverride = (rep.cmdG && tacState.groupOverrides.get(rep.cmdG)) || (teamOverride && teamOverride !== POSTURE.AUTO ? teamOverride : null);
        const bodyMor = ref.reduce((s, u) => s + (u.mor ?? 100), 0) / ref.length;
        const targetMor = nearMain && nearMain.mor != null ? nearMain.mor : 80;
        const anyReloading = ref.filter(u => u.reload > 0.8).length >= ref.length * 0.45;

        let nextPosture = POSTURE.LINE;
        let moveTarget = null;
        let moveSpeed = 2.05;

        if (explicitOverride) {
          nextPosture = explicitOverride;
          if (nextPosture === POSTURE.COLUMN || nextPosture === POSTURE.CHARGE) {
            if (nearMain && mainDist > (nextPosture === POSTURE.CHARGE ? 2 : 34)) {
              moveTarget = routeWithBridges(M, prev.anchorX, prev.anchorZ, nearMain.x, nearMain.z, A.f);
              moveSpeed = nextPosture === POSTURE.CHARGE ? 3.2 : 2.3;
            }
          }
        } else if (prev.cavNear) {
          if (prev.posture !== POSTURE.SQUARE) {
            prev.squareCenter = { x: bx, z: bz };
            shoutOnce(M, bUnits.find(u => getUnitRole(u) === 'officer') || rep, A.D, 'square', 5.5);
          }
          nextPosture = POSTURE.SQUARE;
        } else if (cfg.regroupingAndDoctrines && ref.length >= 6 && (
          (armyKey === 'grandearmee' && (minInfDist < 22 || (mainDist < 34 && targetMor < 56)) && bodyMor > 52) ||
          (armyKey === 'prussians' && (minInfDist < 23 || (mainDist < 35 && targetMor < 56)) && bodyMor > 52) ||
          (armyKey === 'russia1812' && (minInfDist < 21 || (mainDist < 30 && targetMor < 62)) && bodyMor > 54) ||
          (armyKey === 'peninsula' && minInfDist < 15 && targetMor < 52 && bodyMor > 60)
        )) {
          if (prev.posture !== POSTURE.CHARGE) shoutOnce(M, rep, A.D, 'charge', 9);
          nextPosture = POSTURE.CHARGE;
          const chargeTgt = nearInf || nearMain;
          if (chargeTgt && dist2D(prev.anchorX, prev.anchorZ, chargeTgt.x, chargeTgt.z) > 1.8) {
            moveTarget = routeWithBridges(M, prev.anchorX, prev.anchorZ, chargeTgt.x, chargeTgt.z, A.f);
            moveSpeed = 3.15;
          }
        } else {
          // Cohesive Tactical Advance & Effective Decisive Volley Range (32m-46m, NEVER stalling 80m away!)
          const idealStopDist =
            armyKey === 'peninsula' ? (mostlyInCover ? 52 : 42) :
            armyKey === 'russia1812' ? (mostlyInCover ? 50 : 38) :
            35; // France / Prussia press closer in attack columns before deploying line!

          const useColumn = (armyKey === 'grandearmee' || armyKey === 'prussians') && mainDist > 46;
          nextPosture = useColumn ? POSTURE.COLUMN : POSTURE.LINE;

          if (nearMain) {
            const wingZ = mainDist > 26 ? Math.max(-(M.cd || 70) + 12, Math.min((M.cd || 70) - 12, (oppInfN ? oppCz : teamCz) + (prev.wingOffsetZ || 0) * 0.78)) : nearMain.z;
            const routedTgt = routeWithBridges(M, prev.anchorX, prev.anchorZ, nearMain.x, wingZ, A.f);
            if (routedTgt.viaBridge) {
              nextPosture = POSTURE.COLUMN;
              moveTarget = routedTgt;
              moveSpeed = 2.45;
            } else if (mainDist > idealStopDist) {
              moveTarget = routedTgt;
              moveSpeed = nextPosture === POSTURE.COLUMN ? 2.42 : 2.08;
              if (prev.posture !== nextPosture && now > 5) {
                shoutOnce(M, bUnits.find(u => getUnitRole(u) === 'officer') || rep, A.D, useColumn ? 'advance' : 'line', 11);
              }
            } else if (anyReloading && mainDist > 24 && armyKey !== 'peninsula' && !mostlyInCover) {
              // Advance smoothly while reloading after a volley so lines steadily close to decisive range!
              moveTarget = routedTgt;
              moveSpeed = 1.68;
            }
          }
        }

        const faceX = nearMain ? nearMain.x : bx + A.f * 45;
        const faceZ = nearMain ? (mainDist > 26 ? Math.max(-(M.cd || 70) + 12, Math.min((M.cd || 70) - 12, (oppInfN ? oppCz : teamCz) + (prev.wingOffsetZ || 0) * 0.78)) : nearMain.z) : bz;

        if (nextPosture === POSTURE.SQUARE && bUnits.length >= 4) {
          const sc = prev.squareCenter || { x: bx, z: bz };
          prev.squareCenter = sc;
          assignSquareSlots(M, bKey, prev, bUnits, sc.x, sc.z, A.f);
        } else if (nextPosture === POSTURE.COLUMN) {
          if (prev.posture !== POSTURE.COLUMN) { prev.anchorX = bx; prev.anchorZ = bz; }
          assignColumnSlots(M, bKey, prev, bUnits, moveTarget ? moveTarget.x : faceX, moveTarget ? moveTarget.z : faceZ, POSTURE.COLUMN);
          prev.squareCenter = null;
        } else if (nextPosture === POSTURE.CHARGE) {
          if (prev.posture !== POSTURE.CHARGE) { prev.anchorX = bx; prev.anchorZ = bz; for (const u of bUnits) delete u._napOrderLat; }
          assignLineSlots(M, bKey, prev, bUnits, moveTarget ? moveTarget.x : faceX, moveTarget ? moveTarget.z : faceZ, ranksCount, POSTURE.CHARGE);
          prev.squareCenter = null;
        } else {
          if (prev.posture !== POSTURE.LINE) { prev.anchorX = bx; prev.anchorZ = bz; for (const u of bUnits) delete u._napOrderLat; }
          assignLineSlots(M, bKey, prev, bUnits, faceX, faceZ, ranksCount, POSTURE.LINE);
          prev.squareCenter = null;
        }

        for (const u of bUnits) {
          const uPosture = (u.cmdG && tacState.groupOverrides.get(u.cmdG)) || nextPosture;
          tacState.unitPosture.set(u, uPosture);
          u.napSquareBrace = uPosture === POSTURE.SQUARE;
          u.napCharging = uPosture === POSTURE.CHARGE || !!u.chg;

          if (uPosture === POSTURE.SQUARE) counts.square++;
          else if (uPosture === POSTURE.COLUMN) counts.column++;
          else if (uPosture === POSTURE.CHARGE || u.chg) counts.charge++;
          else counts.line++;
        }

        prev.posture = nextPosture;
        prev.moveTarget = moveTarget;
        prev.moveSpeed = moveSpeed;
        prev.distToMoveTarget = moveTarget ? dist2D(prev.anchorX, prev.anchorZ, moveTarget.x, moveTarget.z) : 0;
        tacState.bodies.set(bKey, prev);

        if (nextPosture === POSTURE.SQUARE) teamDominantPosture = POSTURE.SQUARE;
        else if (nextPosture === POSTURE.CHARGE && teamDominantPosture !== POSTURE.SQUARE) teamDominantPosture = POSTURE.CHARGE;
      }

      // B) Wide Loose Skirmisher Screen (4.4m intervals, 19m ahead of main line, never huddles!)
      if (skirmUnits.length > 0 && oppUnits.length > 0) {
        const sortedSk = skirmUnits.slice().sort((a, b) => a.z - b.z || a.id - b.id);
        const dirToOppX = oppInfN ? oppCx - teamCx : A.f * 40;
        const dirToOppZ = oppInfN ? oppCz - teamCz : 0;
        const dirD = Math.hypot(dirToOppX, dirToOppZ) || 1;
        const fx = dirToOppX / dirD;
        const fz = dirToOppZ / dirD;
        const rx = -fz, rz = fx;
        const face = Math.atan2(fz, fx);
        const screenDist = 19;
        const baseX = teamCx + fx * screenDist;
        const baseZ = teamCz + fz * screenDist;

        for (let i = 0; i < sortedSk.length; i++) {
          const sk = sortedSk[i];
          const lat = (i - (sortedSk.length - 1) / 2) * 4.4;
          const [sx, sz] = clampToMap(M, baseX + rx * lat, baseZ + rz * lat, 8);
          tacState.unitSlot.set(sk, { x: sx, z: sz, face, posture: POSTURE.SKIRMISH, platoonCenters });
        }
      }

      // C) Smart Cavalry Commander (Heavy Wedge avoids braced squares & smashes flanks/guns; Light sweeps around wings onto batteries)
      if (cfg.cavalryDiamondFormation) {
        const heavyCav = [];
        const lightCav = [];
        for (const u of teamUnits) {
          if (!isCavalry(u) || !isNapoleonicUnit(u) || u.morS === 'broken') continue;
          const r = getUnitRole(u);
          if (r === 'cav_heavy') heavyCav.push(u);
          else lightCav.push(u);
        }

        if (heavyCav.length >= 3 && oppUnits.length > 0) {
          let cx = 0, cz = 0;
          for (const c of heavyCav) { cx += c.x; cz += c.z; }
          cx /= heavyCav.length; cz /= heavyCav.length;
          let tgt = null, bestScore = 1e9;
          for (const e of oppUnits) {
            const d = dist2D(cx, cz, e.x, e.z);
            const inSquare = !!e.napSquareBrace;
            const isGun = !!(e.gun || (e.T && e.T.gun) || getUnitRole(e) === 'crew');
            const score = d * (isGun ? 0.52 : inSquare ? 4.2 : e.morS === 'broken' ? 0.65 : 1.0);
            if (score < bestScore) { bestScore = score; tgt = e; }
          }
          if (tgt) {
            let tx = tgt.x, tz = tgt.z;
            // If nearest threat in path is a braced square, steer laterally around its flank!
            if (tgt.napSquareBrace) {
              const side = cz >= tgt.z ? 1 : -1;
              tz = tgt.z + side * 22;
            }
            const routed = routeWithBridges(M, cx, cz, tx, tz, A.f);
            const [clx, clz] = clampToMap(M, routed.x, routed.z, 10);
            const dTgt = dist2D(cx, cz, clx, clz);
            if (dTgt > 8 || tgt.napSquareBrace) {
              assignDiamondSlots(M, heavyCav, cx, cz, clx, clz);
              for (const c of heavyCav) c._napInDiamond = true;
              if (now - (tacState._lastDiamShout || -99) > 14) {
                tacState._lastDiamShout = now;
                shoutOnce(M, heavyCav[0], A.D, 'diamond', 14);
              }
            } else {
              for (const c of heavyCav) { c._napInDiamond = false; tacState.unitSlot.delete(c); }
            }
          }
        }

        if (lightCav.length >= 3 && oppUnits.length > 0) {
          let cx = 0, cz = 0;
          for (const c of lightCav) { cx += c.x; cz += c.z; }
          cx /= lightCav.length; cz /= lightCav.length;
          let gunTgt = null, gunD = 1e9;
          for (const e of oppUnits) {
            if (e.gun || (e.T && e.T.gun) || getUnitRole(e) === 'crew') {
              const d = dist2D(cx, cz, e.x, e.z);
              if (d < gunD && !e.napSquareBrace) { gunD = d; gunTgt = e; }
            }
          }
          const flankSide = cz >= (oppCz || 0) ? 1 : -1;
          const maxZ = (M.cd || 70) - 12;
          const flankZ = Math.max(-maxZ, Math.min(maxZ, (oppCz || 0) + flankSide * Math.min(46, Math.max(24, (M.cd || 70) * 0.56))));
          // Sweep past front line onto guns/flank when far, dive onto guns when clear!
          const pastFlank = (cx - (oppCx || 0)) * A.f > -8;
          const goalPt = (gunTgt && (gunD < 44 || pastFlank))
            ? { x: gunTgt.x, z: gunTgt.z }
            : { x: (oppCx || 0) + A.f * 14, z: flankZ };
          // Light cavalry sweeps outer flanks cleanly across shallow banks rather than clogging the center bridge
          const [tx, tz] = clampToMap(M, goalPt.x, goalPt.z, 10);
          if (dist2D(cx, cz, tx, tz) > 8) {
            assignDiamondSlots(M, lightCav, cx, cz, tx, tz);
            for (const c of lightCav) c._napInDiamond = true;
            if (now - (tacState._lastFlankShout || -99) > 15) {
              tacState._lastFlankShout = now;
              shoutOnce(M, lightCav[0], A.D, 'flank', 15);
            }
          } else {
            for (const c of lightCav) { c._napInDiamond = false; tacState.unitSlot.delete(c); }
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

  // 4. Smart Napoleonic Bb.prototype.ai (Zero idiotic retreats, clean platoon execution, aggressive melee!)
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
          this._napEvadingCav = false;
          return origAi.call(this, dt);
        }

        // Preserve player manual group RTS commands (cmdG.ord) or medical/loot duties cleanly
        if (this.aidP || this.lootQ || (this.cmdG && this.cmdG.ord) || getUnitRole(this) === 'artillery') {
          return origAi.call(this, dt);
        }

        const role = getUnitRole(this);
        this._napEvadingCav = false;

        // Mounted Cavalry AI
        if (role.startsWith('cav_')) {
          if (cfg.cavalryDiamondFormation && this._napInDiamond) {
            const dSlot = tacState.unitSlot.get(this);
            const dThreat = findNearestThreat(M, this, 11);
            if (dSlot && (!dThreat || (dThreat.e.napSquareBrace && dThreat.d > 3.5))) {
              const mv = moveToWorld(this, dSlot.x, dSlot.z, dSlot.face, 3.7);
              if (mv) return mv;
            }
          }
          const nearT = findNearestThreat(M, this, 6);
          const res = origAi.call(this, dt);
          if (res && nearT && nearT.d < 3.5) {
            const toX = nearT.e.x - this.x, toZ = nearT.e.z - this.z;
            const d = Math.hypot(toX, toZ) || 1;
            if ((res[0] * toX + res[1] * toZ) / d < -0.3) {
              return this.ret(0, 0, Math.atan2(toZ, toX));
            }
          }
          return res;
        }

        // Tick queued synchronized volley fire
        if (this.volleyDelay >= 0) {
          this.volleyDelay -= dt;
          if (this.volleyDelay < 0 && this.state === 'idle' && this.reload <= 0 && this.canShoot()) {
            this.startShoot();
            if (this.state === 'act') return this.ret(0, 0, null);
          }
        }

        const eff = getEffectivePosture(this);
        const nearThreat = findNearestThreat(M, this, 14);

        // Reload guard for free-fire skirmishers & smooth head-down aiming rule
        if (this.rng && this.rng.free && (this.mag || 0) <= 0 && this.reload <= 0) {
          this.reload = (this.rng.reload || 8) * (0.9 + M.jn() * 0.2);
          this.rlMax = this.reload;
          this.mag = this.rng.mag || 1;
          this.kneel = false;
        }
        if (this.reload > 0 || (this.cool || 0) > 0.35 || this.state === 'idle') {
          this.aiming = false;
          if (this.reload > 0) this.aimB = 0;
        }

        // Smart Skirmisher Behavior (Jaegers, Voltigeurs, Baker Rifles, Partisans)
        if (role === 'skirmish') {
          this.sideStep = 0;
          if (nearThreat && nearThreat.d < 3.2 && this.state === 'idle' && this.cool <= 0) {
            const ang = Math.atan2(nearThreat.e.z - this.z, nearThreat.e.x - this.x);
            this.target = nearThreat.e;
            this.engaged = true;
            this.kneel = false;
            this.face = ang;
            this.startAttack(this.pickAttack(nearThreat.e));
            return this.ret(0, 0, ang);
          }

          const skSlot = tacState.unitSlot.get(this);
          // Evade charging cavalry by running back behind nearest friendly infantry platoon/square (never off-map!)
          if (nearThreat && isCavalry(nearThreat.e) && nearThreat.d < 22 && skSlot && skSlot.platoonCenters && skSlot.platoonCenters.length) {
            let bestP = null, bestPD = 1e9;
            for (const p of skSlot.platoonCenters) {
              const pd = dist2D(this.x, this.z, p.x, p.z);
              if (pd < bestPD) { bestPD = pd; bestP = p; }
            }
            if (bestP && bestPD > 3.5) {
              this._napEvadingCav = true;
              this.kneel = false;
              this.aiming = false;
              return this.seek(bestP.x, bestP.z, 3.25 * this.spd);
            }
          }

          const maxR = (this.rng && this.rng.range ? this.rng.range[1] : 84) * 0.96;
          const fireTgt = this.canShoot() ? findShootTarget(M, this, maxR, true) : null;
          // Enforce wide 4.4m skirmisher intervals (step smoothly into screen slot whenever >2.2m off-position!)
          if (skSlot) {
            const toSlotDist = dist2D(this.x, this.z, skSlot.x, skSlot.z);
            const fwdNeed = (skSlot.x - this.x) * Math.cos(skSlot.face) + (skSlot.z - this.z) * Math.sin(skSlot.face);
            const readyToFireNow = fireTgt && this.reload <= 0 && this.cool <= 0 && this.state === 'idle';
            if ((fwdNeed > 2.2 || toSlotDist > 2.4) && !(readyToFireNow && toSlotDist < 5.0)) {
              this.kneel = false;
              const mv = moveToWorld(this, skSlot.x, skSlot.z, skSlot.face, 2.75);
              if (mv) return mv;
            }
          }
          if (fireTgt && (!nearThreat || nearThreat.d > 4.2)) {
            const ang = Math.atan2(fireTgt.e.z - this.z, fireTgt.e.x - this.x);
            if (this.reload <= 0 && this.cool <= 0 && this.state === 'idle' && hasClearFireLane(M, this, fireTgt.e.x, fireTgt.e.z)) {
              this.kneel = fireTgt.d > 14 && (this.id & 1) === 0;
              this.supTgt = fireTgt.e;
              this.target = fireTgt.e;
              this.aimFace = ang;
              this.startShoot();
              return this.ret(0, 0, ang);
            }
            return this.ret(0, 0, ang);
          }

          if (skSlot) {
            this.kneel = false;
            const mv = moveToWorld(this, skSlot.x, skSlot.z, skSlot.face, 2.7);
            if (mv) return mv;
            return this.ret(0, 0, skSlot.face);
          }
        }

        // Line / Elite / Guard / Militia / Officers / Standards Close Combat & Anti-Cavalry
        if (isBayonetInfantry(this)) {
          if (nearThreat && nearThreat.d < 3.4 && this.reload > 0) {
            this.reload = Math.min((this.rng && this.rng.reload) || 7, this.reload + dt);
          }

          // Reactive Anti-Cavalry Hedge (< 12m, unless in cover)
          if (nearThreat && isCavalry(nearThreat.e) && nearThreat.d < 12 && !this.inCov && !this.cv) {
            this.napHedgeBrace = true;
            const cavAng = Math.atan2(nearThreat.e.z - this.z, nearThreat.e.x - this.x);
            const ctx = analyzeRankContext(M, this, nearThreat.e);
            this._napSecondRank = !!ctx.frontAlly;
            this.kneel = !ctx.frontAlly && nearThreat.d < 10;

            if (nearThreat.d <= this.reach() + 0.85 && this.state === 'idle' && this.cool <= 0) {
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

          // 2-Rank Close Melee (press forward cleanly, NEVER walk backwards!)
          if (nearThreat && nearThreat.d < 4.5 && !isCavalry(nearThreat.e)) {
            const threat = nearThreat.e;
            const dThreat = nearThreat.d;
            const angToThreat = Math.atan2(threat.z - this.z, threat.x - this.x);
            const ctx = analyzeRankContext(M, this, threat);
            this._napSecondRank = !!ctx.frontAlly && ctx.frontEngaged;

            if (this._napSecondRank && dThreat > this.reach() + 0.45 && ctx.frontAlly && !this.inCov) {
              const sideSign = (this.id & 1) ? 1 : -1;
              const gapX = ctx.frontAlly.x - Math.cos(angToThreat) * 0.9 - Math.sin(angToThreat) * sideSign * 0.62;
              const gapZ = ctx.frontAlly.z - Math.sin(angToThreat) * 0.9 + Math.cos(angToThreat) * sideSign * 0.62;
              this.kneel = false;
              this.target = threat;
              this.engaged = true;
              return this.seek(gapX, gapZ, 2.7 * this.spd, angToThreat);
            }

            if (dThreat <= this.reach() + 0.5) {
              this.target = threat;
              this.engaged = true;
              this.kneel = false;
              if (this.state === 'idle' && this.cool <= 0) {
                this.face = angToThreat;
                this.startAttack(this.pickAttack(threat));
              }
              return this.ret(0, 0, angToThreat);
            }

            // Close the final 1..3m decisively!
            if (eff === POSTURE.CHARGE || this.napCharging || !this.canShoot() || this.reload > 0 || dThreat < 3.6) {
              this.kneel = false;
              this.target = threat;
              this.engaged = true;
              return this.seek(threat.x, threat.z, 3.05 * this.spd, angToThreat);
            }
          } else {
            this._napSecondRank = false;
          }
        }

        this.napBracedWall = isBayonetInfantry(this) && !!(nearThreat && nearThreat.d < 12 && this.reload <= 0);

        // Cohesive Formation Execution (Direct Platoon Control — completely prevents vanilla ax/holding retreats!)
        const rawSlot = tacState.unitSlot.get(this);
        const slot = resolveSlotWorld(M, rawSlot);
        if (slot) {
          const bs = rawSlot && rawSlot.bodyKey ? tacState.bodies.get(rawSlot.bodyKey) : null;
          const isMarching = !!(bs && bs.moveTarget && bs.distToMoveTarget > 1.5);

          if (eff === POSTURE.SQUARE) {
            this.napSquareBrace = true;
            const mv = moveToWorld(this, slot.x, slot.z, slot.face, 3.0);
            if (mv) {
              this.aiming = false;
              this.kneel = false;
              return mv;
            }
            this.kneel = !!slot.isOuter && this.reload <= 0;
            if (slot.isOuter && this.canShoot() && this.reload <= 0 && this.cool <= 0 && this.state === 'idle') {
              const tInfo = findShootTarget(M, this, 42, false);
              if (tInfo && hasClearFireLane(M, this, tInfo.e.x, tInfo.e.z)) {
                this.supTgt = tInfo.e;
                this.startShoot();
                return this.ret(0, 0, slot.face);
              }
            }
            return this.ret(0, 0, slot.face);
          }

          if (eff === POSTURE.CHARGE) {
            this.napCharging = true;
            this.kneel = false;
            this.aiming = false;
            if (nearThreat && nearThreat.d < 5.5) {
              return this.seek(nearThreat.e.x, nearThreat.e.z, 3.35 * this.spd, Math.atan2(nearThreat.e.z - this.z, nearThreat.e.x - this.x));
            }
            const mv = moveToWorld(this, slot.x, slot.z, slot.face, 3.15);
            if (mv) return mv;
            return this.ret(0, 0, slot.face);
          }

          // LINE / COLUMN Platoon Movement & Volley Firing (crisp alignment in rank & file, NEVER step backwards!)
          const dSlot = dist2D(this.x, this.z, slot.x, slot.z);
          const slotCos = Math.cos(slot.face), slotSin = Math.sin(slot.face);
          const slotDotFwd = (slot.x - this.x) * slotCos + (slot.z - this.z) * slotSin;
          const slotLatErr = Math.abs(-(slot.x - this.x) * slotSin + (slot.z - this.z) * slotCos);
          const needsAlign = slotDotFwd > -0.45 ? dSlot > 0.35 : slotLatErr > 0.55;
          if ((isMarching && slotDotFwd > -0.8) || needsAlign) {
            this.kneel = false;
            const mv = moveToWorld(this, slot.x, slot.z, slot.face, eff === POSTURE.COLUMN ? 2.55 : 2.22);
            if (mv) return mv;
          }

          // Standing steady in firing line / rank!
          this.kneel = !isMarching && eff === POSTURE.LINE && slot.rank === 0 && this.reload <= 0 && (!nearThreat || nearThreat.d > 4.5);

          // Opportunistic individual volley fallback if small platoon (<5) or volley director cleared
          const now = M.bX ? M.bX.t : 0;
          if (
            now >= (this._napHoldVolleyUntil || 0) &&
            this.volleyDelay < 0 &&
            this.canShoot() &&
            this.reload <= 0 &&
            this.cool <= 0 &&
            this.state === 'idle' &&
            eff === POSTURE.LINE
          ) {
            const maxR = (this.rng && this.rng.range ? this.rng.range[1] : 78) * 0.85;
            const tInfo = findShootTarget(M, this, maxR, false);
            if (tInfo && hasClearFireLane(M, this, tInfo.e.x, tInfo.e.z)) {
              const ang = Math.atan2(tInfo.e.z - this.z, tInfo.e.x - this.x);
              this.supTgt = tInfo.e;
              this.target = tInfo.e;
              this.aimFace = ang;
              this.startShoot();
              return this.ret(0, 0, ang);
            }
          }

          return this.ret(0, 0, slot.face);
        }

        const out = origAi.call(this, dt);
        if (this.reload > 0 || this.state === 'idle') this.aiming = false;
        return out;
      };
    });
  }
}
