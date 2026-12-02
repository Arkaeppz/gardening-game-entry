// The screenshot scenes behind ?shot=cover|pests|craft|festival. Each one stages a real game
// state through the game's own systems — tilling, planting and watering for real, crafting and
// placing for real, then setting the clock, the weather and the pests — and the renderer paints
// it, so the frame is what a short game really looks like and the same seed always gives the
// same frame.
//
// The four scenes are one garden on four days of the same season, Day 4 to the Day 7 festival,
// so the growth shows between screenshots: the cover's mixed beds ripen into the pest morning,
// the storm-eve workshop garden stands lush, and the festival backs onto a full garden. Every
// bed is planted to its own plan — a tomato bed, a tall corn and sunflower bed, a pumpkin
// patch, a sprinkler salad bed, seedlings under the greenhouse glass, and a freshly tilled
// front row still at seed and sprout — never one template repeated.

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

/** One bed's Day-4 planting plan: six cells in plot order (px across, py down), each a
 *  [crop, stage] pair; a null cell stays freshly tilled soil, a bed still being planted.
 *  The beds are planted as beds — one crop family each, at the spread of stages a real
 *  mid-season garden shows — so no two beds in the frame repeat a layout. */
const BED_PLANS = {
  // The tomato bed: mostly ripe, two plants still catching up.
  '0,0': [['tomato', 3], ['tomato', 1], ['tomato', 3], ['tomato', 3], ['tomato', 1], ['tomato', 3]],
  // The first mixed bed, the one the gardener is watering on the cover.
  '1,0': [['carrot', 1], ['tomato', 3], ['strawberry', 3], ['corn', 2], ['pumpkin', 1], ['tomato', 2]],
  // The tall bed: corn and sunflowers standing over everything.
  '2,0': [['sunflower', 3], ['corn', 3], ['sunflower', 2], ['corn', 1], ['sunflower', 3], ['corn', 1]],
  // The pumpkin patch, with a carrot row and one young strawberry.
  '0,1': [['pumpkin', 3], ['pumpkin', 2], ['carrot', 3], ['pumpkin', 1], ['pumpkin', 3], ['strawberry', 1]],
  // The sprinkler's salad bed: quick crops at every stage.
  '1,1': [['carrot', 3], ['strawberry', 2], ['tomato', 3], ['strawberry', 1], ['carrot', 1], ['tomato', 1]],
  // Under the greenhouse glass: protected seedlings, kept young and safe.
  '2,1': [['strawberry', 1], ['tomato', 1], ['carrot', 0], ['tomato', 0], ['strawberry', 1], ['carrot', 1]],
  // The front row, tilled this morning: seed mounds and first sprouts, two plots not yet sown.
  '0,2': [null, ['carrot', 0], ['tomato', 0], null, ['strawberry', 1], ['carrot', 0]],
  '1,2': [['carrot', 1], ['tomato', 0], ['carrot', 0], ['strawberry', 0], ['corn', 1], ['tomato', 1]],
  '2,2': [['pumpkin', 0], ['carrot', 1], ['strawberry', 0], ['tomato', 1], ['pumpkin', 0], ['carrot', 0]],
};

/** The same plans a few days older: every planted cell ripens by `bump` stages. */
function grownPlans(bump) {
  const out = {};
  for (const [key, plan] of Object.entries(BED_PLANS)) {
    out[key] = plan.map((cell) => (cell ? [cell[0], Math.min(3, cell[1] + bump)] : null));
  }
  return out;
}

/** Till one bed and plant it to its plan, with the watering pattern a morning leaves:
 *  most plots drank, a few still dry, the sprinkler's own bed soaked through. */
function plantBed(state, col, row, plans) {
  const plan = plans[`${col},${row}`];
  if (!plan) return;
  for (const p of state.plots) {
    if (p.bedCol !== col || p.bedRow !== row) continue;
    tillPlot(state, p);
    const cell = plan[p.py * 3 + p.px];
    if (!cell) continue;
    const [cropId, stage] = cell;
    state.seeds[cropId] = 99;
    plantSeed(state, p, cropId);
    p.stage = stage;
    p.growth = stage === 3 ? 1 : 0.45;
    p.water = (p.px + p.py + col) % 3 === 0 ? 0.3 : 1;
    if (col === 1 && row === 1) p.water = 1;
  }
}

/** Plant every bed the camera can see, to the plans for this point of the season. */
function plantGarden(state, plans) {
  for (const key of Object.keys(plans)) {
    const [col, row] = key.split(',').map(Number);
    plantBed(state, col, row, plans);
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
  // The fence stands in the grass lane left of the sprinkler bed, clear of the bed
  // summary plates that ride in the gaps below and above the front beds.
  placeBuilding(state, 'fence', 450, 666);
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
  plantGarden(state, BED_PLANS);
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
  // The cover's garden a day older: the same beds, visibly riper.
  plantGarden(state, grownPlans(1));
  state.harvest = { tomato: 6, carrot: 4, pumpkin: 1, strawberry: 3, corn: 2, sunflower: 0 };
  placeDefences(state);
  // Aphid clusters chewing the sprinkler bed, in the camera's view.
  const aphidPlots = state.plots.filter((p) => p.crop && p.bedCol === 1 && p.bedRow === 1);
  aphidPlots.slice(0, 3).forEach((p) => { p.aphids = 2; p.damaged = 1; });
  // A crow swooping on the sprinkler bed; a mole mound in the pumpkin patch. The crow's
  // target is still ripening — a stage off ripe — so no READY pill sits where the
  // sprinkler's spray arcs cross that plot and hides behind them.
  const crowTarget = state.plots.find((p) => p.bedCol === 1 && p.bedRow === 1 && p.px === 1 && p.py === 0);
  crowTarget.stage = 2;
  crowTarget.growth = 0.6;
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
  // Storm eve, Day 6: the garden stands lush, and the workshop is open to build the
  // defences the storm makes urgent — the greenhouse behind it is the proof one works.
  setClock(state, 6, 'storm');
  state.coins = 118;
  state.coinsEarned = 96;
  state.harvestedTotal = 8;
  // Enough stock to have built all three defences standing in the frame and still
  // hold the panel's materials row: the panel shows what is left after paying.
  state.materials = { wood: 16, stone: 9, straw: 5, compost: 4 };
  plantGarden(state, grownPlans(1));
  state.harvest = { tomato: 3, carrot: 2, pumpkin: 0, strawberry: 2, corn: 1, sunflower: 0 };
  placeBuilding(state, 'scarecrow', 880, 500);
  placeBuilding(state, 'sprinkler', bedOrigin(1, 1).x + 100, bedOrigin(1, 1).y + 70);
  placeBuilding(state, 'greenhouse', bedOrigin(2, 1).x + 100, bedOrigin(2, 1).y + 70);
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
  // Day 7: every bed the season grew stands ripe behind the results panel.
  plantGarden(state, grownPlans(99));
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
