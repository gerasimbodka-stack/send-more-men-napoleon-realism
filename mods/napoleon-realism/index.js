// Napoleonic Realism & Bayonet Overhaul — Main Entry
import { applyNapoleonicData } from './data.js';
import { initFormationsAndTactics } from './formations_tactics.js';
import { initBayonetFencing } from './bayonet_fencing.js';
import { initBlackPowderAndMorale } from './blackpowder_morale.js';
import { initHud } from './hud.js';

export function init(M, registry) {
  applyNapoleonicData(M);
  initFormationsAndTactics(M, registry);
  initBayonetFencing(M, registry);
  initBlackPowderAndMorale(M, registry);
  initHud(M);
}
