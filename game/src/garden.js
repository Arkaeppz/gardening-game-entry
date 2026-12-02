// The garden's own rules: till, plant, water, grow, harvest. Growth advances once a day for
// every watered crop; a dry crop stalls; fertilizer buys a whole day of growth at once.

import { CROPS, CROP_IDS } from './config.js';
import { addFloater, plotAt } from './world.js';

/** Hoe a plot: untilled soil becomes a tilled bed. */
export function tillPlot(state, plot) {
  if (plot.tilled) return false;
  plot.tilled = true;
  addFloater(state, plotCenterX(plot), plotCenterY(plot), 'TILLED', '#d9a05b');
  return true;
}

/** Plant the selected seed in a tilled empty plot. */
export function plantSeed(state, plot, cropId) {
  if (!plot.tilled || plot.crop) return false;
  if ((state.seeds[cropId] ?? 0) <= 0) return false;
  state.seeds[cropId] -= 1;
  plot.crop = cropId;
  plot.stage = 0;
  plot.growth = 0;
  plot.water = 0.4;
  plot.aphids = 0;
  plot.damaged = 0;
  state.stats.planted += 1;
  addFloater(state, plotCenterX(plot), plotCenterY(plot), `PLANTED ${CROPS[cropId].name.toUpperCase()}`, '#b8e986');
  return true;
}

/** Water a plot: moisture to full; the can empties and refills at the pond. */
export function waterPlot(state, plot) {
  if (!plot.tilled || !plot.crop) return false;
  plot.water = 1;
  state.stats.watered += 1;
  addFloater(state, plotCenterX(plot), plotCenterY(plot), '+WATERED', '#7ec8f7');
  return true;
}

/** Harvest a mature plot: coins and harvest inventory, the plot goes back to tilled soil. */
export function harvestPlot(state, plot) {
  if (!plot.crop || plot.stage !== 3) return false;
  const crop = CROPS[plot.crop];
  const yieldN = Math.max(1, crop.yield - plot.damaged);
  const coins = yieldN * crop.price;
  state.coins += coins;
  state.coinsEarned += coins;
  state.harvest[plot.crop] += yieldN;
  state.harvestedTotal += yieldN;
  state.stats.harvested += 1;
  addFloater(state, plotCenterX(plot), plotCenterY(plot), `+${yieldN} ${crop.name.toUpperCase()}  +${coins}c`, '#ffcf3f');
  plot.crop = null;
  plot.stage = 0;
  plot.growth = 0;
  plot.water = 0;
  plot.aphids = 0;
  plot.damaged = 0;
  return true;
}

/** One day of growth: watered crops advance; dry ones stall and lose a little moisture. */
export function stepGrowth(state) {
  for (const p of state.plots) {
    if (!p.crop) continue;
    if (p.water > 0.5) {
      p.growth += 1 / CROPS[p.crop].growDays;
      if (p.fertilized) { p.growth += 1 / CROPS[p.crop].growDays; p.fertilized = false; }
      if (p.growth >= 1 && p.stage < 3) {
        p.growth = 0;
        p.stage += 1;
        const c = plotCenter(p);
        addFloater(state, c.x, c.y, p.stage === 3 ? 'READY!' : 'GREW!', '#b8e986');
      } else if (p.stage === 3) {
        p.growth = 1;
      }
    }
    p.water = Math.max(0, p.water - 0.55);
  }
}

function plotCenter(plot) {
  // Mirrors world.plotCenter without importing the bed layout twice.
  return { x: 150 + plot.bedCol * 430 + (plot.px + 0.5) * 62 + 8, y: 286 + plot.bedRow * 200 + (plot.py + 0.5) * 62 + 8 };
}
function plotCenterX(plot) { return plotCenter(plot).x; }
function plotCenterY(plot) { return plotCenter(plot).y; }

/** Use the player's current tool at a world point. Returns a short label for the HUD hint. */
export function useToolAt(state, x, y) {
  const p = state.player;
  const plot = plotAt(state, x, y);
  if (p.tool === 'hoe') {
    if (plot && tillPlot(state, plot)) return 'Hoed a bed';
    return 'Hoe the soil to till it';
  }
  if (p.tool === 'seed') {
    if (plot && plantSeed(state, plot, p.seedSel)) return `Planted ${CROPS[p.seedSel].name}`;
    if (plot && !plot.tilled) return 'Hoe the soil first';
    if (plot && plot.crop) return 'Already planted here';
    return 'No seeds left — buy more at the stall';
  }
  if (p.tool === 'water') {
    const targets = p.canLevel >= 2 ? plotsNear(state, plot, 1) : (plot ? [plot] : []);
    let n = 0;
    for (const t of targets) if (waterPlot(state, t)) n += 1;
    if (n > 0) {
      p.waterArc = { x, y, t: 0, life: 0.6 };
      return `Watered ${n} plot${n === 1 ? '' : 's'}`;
    }
    return 'Water a planted plot';
  }
  if (p.tool === 'harvest') {
    if (plot && harvestPlot(state, plot)) return 'Harvested!';
    if (plot && plot.crop) return 'Not ripe yet — wait a day';
    return 'Nothing ripe here';
  }
  if (p.tool === 'shoo') {
    return shooAt(state, x, y);
  }
  return '';
}

function plotsNear(state, center, radius) {
  if (!center) return [];
  return state.plots.filter((p) =>
    Math.abs(p.bedCol - center.bedCol) <= 0 && Math.abs(p.px - center.px) <= radius
    && p.bedRow === center.bedRow && Math.abs(p.py - center.py) <= 0);
}

/** Shoo: scare a crow away, squash aphids on a plot, or chase a mole back underground. */
export function shooAt(state, x, y) {
  let hit = false;
  for (const pest of state.pests) {
    if (Math.hypot(pest.x - x, pest.y - y) < 70) {
      pest.shooed = true;
      hit = true;
    }
  }
  const plot = plotAt(state, x, y);
  if (plot && plot.aphids > 0) {
    plot.aphids = 0;
    addFloater(state, plotCenterX(plot), plotCenterY(plot), 'APHIDS CLEARED!', '#ff9d5c');
    hit = true;
  }
  if (hit) {
    state.stats.pestsShooed += 1;
    return 'Shooed it away!';
  }
  return 'Nothing to shoo here';
}

/** The tool the player is holding, for the HUD hotbar. */
export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', hint: 'Till the soil' },
  { id: 'seed', name: 'Seeds', key: '2', hint: 'Plant a seed (Q cycles crop)' },
  { id: 'water', name: 'Watering Can', key: '3', hint: 'Water the crops' },
  { id: 'harvest', name: 'Harvest', key: '4', hint: 'Pick ripe crops' },
  { id: 'shoo', name: 'Shoo / Spray', key: '5', hint: 'Chase pests away' },
  { id: 'build', name: 'Craft', key: '6', hint: 'Open the crafting menu (C)' },
];
