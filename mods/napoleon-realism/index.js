// Napoleonic Realism & Bayonet Overhaul v2.0 (1812) — Main Entry
import { applyNapoleonicData } from './data.js';
import { initArtilleryAndMaps } from './artillery_maps.js';
import { initFormationsAndTactics } from './formations_tactics.js';
import { initBayonetFencing } from './bayonet_fencing.js';
import { initBlackPowderAndMorale } from './blackpowder_morale.js';
import { initHud } from './hud.js';

export function init(M, registry) {
  applyNapoleonicData(M);
  initArtilleryAndMaps(M, registry);
  initFormationsAndTactics(M, registry);
  initBayonetFencing(M, registry);
  initBlackPowderAndMorale(M, registry);
  initHud(M);
}
