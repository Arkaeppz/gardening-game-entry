// Crafting: six defences and upgrades, bought with wood, stone, straw and compost gathered
// around the garden. Placed buildings (scarecrow, fence, sprinkler, greenhouse) stand in the
// world and do their job every day; fertilizer and the golden can are used at once.

import { RECIPES } from './config.js';
import { addFloater, bedOrigin, plotCenter } from './world.js';

export function recipes() {
  return RECIPES;
}

/** Can the player afford this recipe right now? */
export function canCraft(state, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => (state.materials[item] ?? 0) >= n);
}

function pay(state, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) state.materials[item] -= n;
}

/** Craft by id. Placed kinds set a ghost the player drops with a click; instant kinds
 *  apply at once. Returns a message for the HUD. */
export function craft(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return 'No such recipe';
  if (!canCraft(state, recipe)) return 'Not enough materials';
  if (recipeId === 'fertilizer') {
    pay(state, recipe);
    state.player.tool = 'fertilizer';
    return 'Fertilizer ready — click a planted plot';
  }
  if (recipeId === 'goldcan') {
    pay(state, recipe);
    state.player.canLevel = 2;
    state.stats.crafted += 1;
    return 'Golden Can! It waters 3 plots at once';
  }
  // Placed buildings: arm the ghost.
  pay(state, recipe);
  state.ghost = { kind: recipeId, x: state.player.x + 80, y: state.player.y, valid: true };
  state.craftOpen = false;
  return `${recipe.name} — click a spot to place it`;
}

/** Is this ghost spot a legal place for the building? */
export function ghostValid(state, ghost) {
  if (ghost.x < 80 || ghost.x > 1840 || ghost.y < 240 || ghost.y > 1140) return false;
  if (ghost.kind === 'sprinkler' || ghost.kind === 'greenhouse') {
    // These sit on a bed: find the bed under the ghost.
    return bedAt(state, ghost.x, ghost.y) !== null;
  }
  // Scarecrow and fence stand on the grass between beds, never on a plot.
  for (const p of state.plots) {
    const c = plotCenter(p);
    if (Math.hypot(c.x - ghost.x, c.y - ghost.y) < 48) return false;
  }
  return true;
}

export function bedAt(state, x, y) {
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const o = bedOrigin(col, row);
      if (x >= o.x && x < o.x + 3 * 62 + 16 && y >= o.y && y < o.y + 2 * 62 + 16) {
        return { bedCol: col, bedRow: row };
      }
    }
  }
  return null;
}

/** Drop the ghost as a real building. */
export function placeGhost(state) {
  const ghost = state.ghost;
  if (!ghost || !ghost.valid) return false;
  const building = { kind: ghost.kind, x: ghost.x, y: ghost.y, t: 0 };
  if (ghost.kind === 'sprinkler' || ghost.kind === 'greenhouse') {
    const bed = bedAt(state, ghost.x, ghost.y);
    building.bedCol = bed.bedCol;
    building.bedRow = bed.bedRow;
    const o = bedOrigin(bed.bedCol, bed.bedRow);
    building.x = o.x + 100;
    building.y = o.y + 70;
  }
  state.buildings.push(building);
  state.stats.crafted += 1;
  state.ghost = null;
  addFloater(state, building.x, building.y - 30, 'BUILT!', '#b8e986');
  return true;
}

/** Apply fertilizer to a planted plot (the tool the craft hands the player). */
export function fertilizePlot(state, plot) {
  if (!plot || !plot.crop) return false;
  plot.fertilized = true;
  state.player.tool = 'water';
  addFloater(state, plotCenter(plot).x, plotCenter(plot).y, '+FERTILIZER', '#e8c96a');
  return true;
}

/** Gather materials from the world: wood from the trees, stone from the rock pile,
 *  straw from the hay bales, compost from the heap. */
export const GATHER_SPOTS = [
  { kind: 'wood', x: 90, y: 1080, r: 46, label: 'E — Chop wood' },
  { kind: 'stone', x: 1780, y: 240, r: 46, label: 'E — Gather stone' },
  { kind: 'straw', x: 90, y: 250, r: 46, label: 'E — Gather straw' },
  { kind: 'compost', x: 1780, y: 1080, r: 46, label: 'E — Take compost' },
];

export function gatherAt(state) {
  const p = state.player;
  for (const spot of GATHER_SPOTS) {
    if (Math.hypot(p.x - spot.x, p.y - spot.y) < spot.r + 30) {
      state.materials[spot.kind] = (state.materials[spot.kind] ?? 0) + 2;
      addFloater(state, spot.x, spot.y - 30, `+2 ${spot.kind.toUpperCase()}`, '#e8c96a');
      return `${spot.kind} gathered`;
    }
  }
  return null;
}
