// Napoleonic Realism Overhaul v3.0 — Config & Unit Classification Helpers

const STORAGE_KEY = 'smm-napoleon-realism-v2';

export const DEFAULT_CONFIG = {
  enabled: true,
  bayonetOverhaul: true,
  formationsAndTactics: true,
  blackPowderAndWeather: true,
  moraleAndCommand: true,
  cavalryOverhaul: true,
  canisterAndBrutalArtillery: true,
  historicMapsAndRussia: true,
  soloAccuracyPenalty: true,
  russianLabels: true,
  extraHorses: true,
  realisticMusketWounds: true,
  cavalryDiamondFormation: true,
  regroupingAndDoctrines: true,
  antiWarBrutality: true,
  largeScaleCompat: true,
  volumetricSmoke: true,
  customUniforms: true,
  skirmishScreen: true,
  hudEnabled: true,
  showHudPill: false,
  bayonetLethality: 1.25,
  moraleShockScale: 1.2,
};

export const cfg = Object.assign({}, DEFAULT_CONFIG, loadConfig());

function loadConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

export function saveConfig() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch (_) {}
}

export function resetConfig() {
  Object.assign(cfg, DEFAULT_CONFIG);
  saveConfig();
}

export const NAPOLEONIC_ARMY_KEYS = new Set(['grandearmee', 'peninsula', 'prussians', 'russia1812']);

export function isNapoleonicArmyDef(D) {
  if (!D) return false;
  return D.era === 'napoleonic' || NAPOLEONIC_ARMY_KEYS.has(D.key);
}

export function isNapoleonicUnit(u) {
  if (!u || !u.D) return false;
  if (isNapoleonicArmyDef(u.D)) return true;
  return !!(u.T && u.T._napRole);
}

export function isNapoleonicBattle(M) {
  const ub = M.ub || [];
  for (let i = 0; i < ub.length; i++) {
    if (ub[i] && isNapoleonicArmyDef(ub[i].D)) return true;
  }
  const Sb = M.Sb || [];
  for (let i = 0; i < Sb.length; i++) {
    if (isNapoleonicUnit(Sb[i])) return true;
  }
  return false;
}

export function getUnitRole(u) {
  if (!u || !u.T) return 'other';
  if (u.T._napRole) return u.T._napRole;
  const k = u.T.key || u.type || '';
  if (u.gun || u.T.gun || u.T.rank === 'gun') return 'artillery';
  if (u.T.rank === 'crew' || k === 'gunner') return 'crew';
  if (u.T.mount) {
    if (k === 'lancer' || k === 'cossack') return k === 'cossack' ? 'cav_light' : 'cav_lancer';
    if (k === 'cuirassier' || k === 'heavyd') return 'cav_heavy';
    return 'cav_light';
  }
  if ((u.G && u.G.officer) || k === 'officer') return 'officer';
  if (u.banner || u.T.rank === 'standard' || k === 'eagle' || k === 'colours') return 'standard';
  if (u.T.rank === 'skirm' || k === 'voltigeur' || k === 'rifle' || k === 'jaeger' || k === 'partisan') return 'skirmish';
  if (k === 'garde' || k === 'guard' || k === 'highland' || k === 'grenadier' || k === 'pavlovsk') return 'elite';
  if (k === 'landwehr' || k === 'opolchenie') return 'militia';
  if (u.weapon === 'bayonet' || k === 'ligne' || k === 'line') return 'line';
  return 'line';
}

export function isBayonetInfantry(u) {
  if (!u || !u.active || !u.active()) return false;
  if (u.gun || u.T.mount || u.T.vehicle || u.fly) return false;
  return u.weapon === 'bayonet';
}

export function isCavalry(u) {
  return !!(u && u.active && u.active() && u.T && u.T.mount);
}

export function dist2D(ax, az, bx, bz) {
  return Math.hypot(bx - ax, bz - az);
}

export function isPlayerControlled(u) {
  if (!u) return false;
  try {
    const pc = window.__dbg && window.__dbg.pc && window.__dbg.pc();
    return !!(pc && pc.id === u.id);
  } catch (_) {
    return false;
  }
}
