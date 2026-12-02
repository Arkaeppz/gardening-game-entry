// The screenshot scenes behind ?shot=cover|pests|craft|festival. Each one stages a real game
// state through the game's own systems — tilling, planting and watering for real, crafting and
// placing for real, then setting the clock, the weather and the pests — and the renderer paints
// it, so the frame is what a short game really looks like and the same seed always gives the
// same frame.

import { addFloater, bedOrigin, plotCenter } from './world.js';
import { plantSeed, tillPlot, waterPlot } from './garden.js';
import { craft, ghostValid, placeGhost } from './crafting.js';

function setCamera(state, x, y) {
  state.camera.x = Math.max(0, Math.min(1920 - 1280, x));
  state.camera.y = Math.max(0, Math.min(1200 - 720, y));
}

function setClock(state, day, weather) {
  state.day = day;
  state.weather = weather;
  state.dayT = 60;
}

function placeBuilding(state, kind, x, y) {
  craft(state, kind);
  if (!state.ghost) return false;
  state.ghost.x = x;
  state.ghost.y = y;
  state.ghost.valid = ghostValid(state, state.ghost);
  if (!state.ghost.valid) {
    // Nudge the ghost until it lands on a legal spot.
    for (let r = 0; r <= 120; r += 20) {
      state.ghost.x = x + r;
      state.ghost.valid = ghostValid(state, state.ghost);
      if (state.ghost.valid) break;
    }
  }
  return placeGhost(state);
}

/** Till every plot in the named beds and plant a mixed garden with stages 0-3. */
function plantMixedGarden(state, beds) {
  const plan = [
    ['tomato', 'tomato', 'carrot', 'pumpkin', 'strawberry', 'corn'],
    ['carrot', 'sunflower', 'tomato', 'corn', 'pumpkin', 'strawberry'],
    ['strawberry', 'corn', 'sunflower', 'tomato', 'carrot', 'pumpkin'],
  ];
  const stages = [3, 2, 3, 1, 2, 3];
  let i = 0;
  for (const [col, row] of beds) {
    for (const p of state.plots) {
      if (p.bedCol !== col || p.bedRow !== row) continue;
      tillPlot(state, p);
      const cropId = plan[i % plan.length][i % 6];
      state.seeds[cropId] = 99;
      plantSeed(state, p, cropId);
      p.stage = stages[i % stages.length];
      p.growth = p.stage === 3 ? 1 : 0.4;
      p.water = i % 3 === 0 ? 1 : 0.5;
      i += 1;
    }
  }
}

/** After staging, drop the per-plot staging chatter and restore believable inventories:
 *  the live game would never show 36 PLANTED floaters or 99 seeds at once. */
function tidyStaging(state) {
  state.floaters = [];
  state.seeds = { tomato: 4, carrot: 6, pumpkin: 2, strawberry: 3, corn: 2, sunflower: 2 };
}

/** Defences standing in the grass gaps between the beds, where the camera can see them. */
function placeDefences(state) {
  placeBuilding(state, 'scarecrow', 880, 500);
  placeBuilding(state, 'fence', 700, 666);
  placeBuilding(state, 'sprinkler', bedOrigin(1, 1).x + 100, bedOrigin(1, 1).y + 70);
  placeBuilding(state, 'greenhouse', bedOrigin(2, 1).x + 100, bedOrigin(2, 1).y + 70);
}

function stageCover(state) {
  state.screen = 'play';
  setClock(state, 4, 'sun');
  state.coins = 86;
  state.coinsEarned = 142;
  state.harvestedTotal = 12;
  state.materials = { wood: 20, stone: 12, straw: 10, compost: 8 };
  plantMixedGarden(state, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
  // A few ripe plots already harvested into the inventory.
  state.harvest = { tomato: 5, carrot: 3, pumpkin: 1, strawberry: 2, corn: 1, sunflower: 0 };
  placeDefences(state);
  // The gardener mid-watering: can in hand, arc landing on a ripe tomato bed.
  const target = state.plots.find((p) => p.bedCol === 1 && p.bedRow === 0 && p.px === 1 && p.py === 0);
  const c = plotCenter(target);
  state.player.x = c.x - 110;
  state.player.y = c.y + 46;
  state.player.facing = 0;
  state.player.tool = 'water';
  state.player.waterArc = { x: c.x, y: c.y, t: 0, life: 0.6 };
  waterPlot(state, target);
  tidyStaging(state);
  // Floater anchors are picked to clear the READY pills (which sit 52..37px above a plot
  // centre): +WATERED rides low over its own plot, READY! floats a full row higher.
  addFloater(state, c.x, c.y - 9, '+WATERED', '#7ec8f7');
  const ripe = state.plots.find((p) => p.bedCol === 0 && p.bedRow === 0 && p.px === 2 && p.py === 1);
  addFloater(state, plotCenter(ripe).x, plotCenter(ripe).y - 71, 'READY!', '#b8e986');
  setCamera(state, 60, 200);
  state.hint = 'Click a plot to water it — ripe crops glow READY';
}

function stagePests(state) {
  state.screen = 'play';
  setClock(state, 5, 'sun');
  state.coins = 64;
  state.coinsEarned = 210;
  state.harvestedTotal = 16;
  state.materials = { wood: 20, stone: 12, straw: 10, compost: 8 };
  plantMixedGarden(state, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
  state.harvest = { tomato: 6, carrot: 4, pumpkin: 1, strawberry: 3, corn: 2, sunflower: 0 };
  placeDefences(state);
  // Aphid clusters chewing the middle bed, in the camera's view.
  const aphidPlots = state.plots.filter((p) => p.crop && p.bedCol === 1 && p.bedRow === 1);
  aphidPlots.slice(0, 3).forEach((p) => { p.aphids = 2; p.damaged = 1; });
  // A crow swooping on a ripe pumpkin in the middle bed; a mole mound in the left bed.
  const crowTarget = state.plots.find((p) => p.bedCol === 1 && p.bedRow === 1 && p.px === 1 && p.py === 0);
  const cc = plotCenter(crowTarget);
  state.pests.push({
    kind: 'crow', x: cc.x - 170, y: cc.y - 130, tx: cc.x, ty: cc.y,
    target: crowTarget, state: 'fly', t: 0.4, wing: 1.2, shooed: false,
  });
  const moleTarget = state.plots.find((p) => p.bedCol === 0 && p.bedRow === 1 && p.px === 1 && p.py === 1);
  const mc = plotCenter(moleTarget);
  state.pests.push({
    kind: 'mole', x: mc.x, y: mc.y, target: moleTarget, state: 'burrow', t: 0.8, shooed: false,
  });
  // The gardener running to shoo, tool in hand.
  state.player.x = cc.x - 280;
  state.player.y = cc.y + 80;
  state.player.facing = 0;
  state.player.tool = 'shoo';
  state.player.moving = true;
  state.player.walkT = 0.6;
  tidyStaging(state);
  const hit = aphidPlots[1];
  // High anchor: the grass gap above the bed, clear of the READY pills and of the small
  // APHIDS tags the renderer hangs 28px above each infested plot.
  addFloater(state, plotCenter(hit).x, plotCenter(hit).y - 71, 'APHIDS!', '#ff9d5c');
  setCamera(state, 60, 200);
  state.hint = 'F — shoo pests · a scarecrow keeps crows off · fences stop moles';
}

function stageCraft(state) {
  state.screen = 'play';
  setClock(state, 3, 'rain');
  state.coins = 118;
  state.coinsEarned = 96;
  state.harvestedTotal = 8;
  state.materials = { wood: 9, stone: 4, straw: 5, compost: 4 };
  plantMixedGarden(state, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
  state.harvest = { tomato: 3, carrot: 2, pumpkin: 0, strawberry: 2, corn: 1, sunflower: 0 };
  placeBuilding(state, 'scarecrow', 880, 500);
  placeBuilding(state, 'sprinkler', bedOrigin(1, 1).x + 100, bedOrigin(1, 1).y + 70);
  state.player.x = 760;
  state.player.y = 640;
  state.player.facing = -0.6;
  state.player.tool = 'build';
  state.craftOpen = true;
  tidyStaging(state);
  setCamera(state, 60, 200);
  state.hint = null;
}

function stageFestival(state) {
  state.screen = 'festival';
  setClock(state, 7, 'sun');
  state.dayT = 149;
  state.coins = 214;
  state.coinsEarned = 486;
  state.harvestedTotal = 27;
  state.materials = { wood: 20, stone: 12, straw: 10, compost: 8 };
  plantMixedGarden(state, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
  state.harvest = { tomato: 9, carrot: 6, pumpkin: 3, strawberry: 4, corn: 3, sunflower: 2 };
  placeDefences(state);
  // Stats AFTER staging, so the staging itself is not counted as play.
  state.stats = { planted: 41, watered: 63, harvested: 27, pestsShooed: 9, crafted: 5 };
  // Grade from the harvest, the same way the live game does.
  const n = state.harvestedTotal;
  const grade = n >= 30 ? 'S' : n >= 20 ? 'A' : n >= 12 ? 'B' : 'C';
  const title = grade === 'S' ? 'LEGEND OF THE HARVEST!'
    : grade === 'A' ? 'PRIZE-WINNING GARDEN!'
    : grade === 'B' ? 'A FINE HARVEST!'
    : 'THE FESTIVAL GOES ON';
  state.festival = { grade, title, crops: n, coins: state.coinsEarned };
  state.player.x = 960;
  state.player.y = 640;
  tidyStaging(state);
  // Camera x=60 (not 110): with the beds shifted up, the top-right bed's back READY pill
  // would otherwise sit behind the sun disc in the top-right corner.
  setCamera(state, 60, 200);
}

export function stageShot(state, shot) {
  state.floaters = [];
  if (shot === 'cover') stageCover(state);
  else if (shot === 'pests') stagePests(state);
  else if (shot === 'craft') stageCraft(state);
  else if (shot === 'festival') stageFestival(state);
  else stageCover(state);
}
