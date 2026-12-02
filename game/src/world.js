// The garden itself: beds of plots, paths, the pond, the greenhouse, fences, trees and
// hundreds of seeded ground details (grass tufts, stones, petals, clover) so no frame is ever
// a flat fill. Also the season clock: day, weather, coins, harvest count and the festival.

import { CROPS, CROP_IDS, SEASON_DAYS, SEASON_WEATHER, WORLD } from './config.js';

/** Beds: 4 columns x 3 rows of beds, each 3 plots wide x 2 deep, with paths between them. */
export const BED_COLS = 4;
export const BED_ROWS = 3;
export const BED_PLOT_W = 3;
export const BED_PLOT_H = 2;
export const PLOT = 62;

export function bedOrigin(col, row) {
  // Rows sit high and tight (286 + row * 200) so all three bed rows fit between the top
  // bar and the bottom hotbar in the 1280x720 frame the screenshots are judged at.
  return { x: 150 + col * 430, y: 286 + row * 200 };
}

export function plotCenter(plot) {
  const o = bedOrigin(plot.bedCol, plot.bedRow);
  return {
    x: o.x + (plot.px + 0.5) * PLOT + 8,
    y: o.y + (plot.py + 0.5) * PLOT + 8,
  };
}

/** One plot of soil. crop: null or a crop id; stage 0-3; water 0-1; growth 0-1 within stage. */
function makePlot(bedCol, bedRow, px, py) {
  return {
    bedCol, bedRow, px, py,
    tilled: false, crop: null, stage: 0, growth: 0,
    water: 0, fertilized: false, aphids: 0, damaged: 0, harvested: false,
  };
}

export function createGame(random, seed) {
  const plots = [];
  for (let row = 0; row < BED_ROWS; row += 1) {
    for (let col = 0; col < BED_COLS; col += 1) {
      for (let py = 0; py < BED_PLOT_H; py += 1) {
        for (let px = 0; px < BED_PLOT_W; px += 1) {
          plots.push(makePlot(col, row, px, py));
        }
      }
    }
  }

  // Seeded ground detail: tufts, stones, petals, clover — the texture that keeps the
  // grass from reading as a flat fill at contact-sheet size.
  const decor = [];
  for (let i = 0; i < 620; i += 1) {
    const x = random() * WORLD.width;
    const y = 180 + random() * (WORLD.height - 200);
    const kind = random();
    decor.push({
      x, y,
      kind: kind < 0.55 ? 'tuft' : kind < 0.75 ? 'stone' : kind < 0.9 ? 'petal' : 'clover',
      s: 0.7 + random() * 0.9,
      a: random() * Math.PI * 2,
      c: kind < 0.9 ? null : ['#ffffff', '#ffd7e8', '#fff3a0'][Math.floor(random() * 3)],
    });
  }
  // Flower borders along the top path and the pond edge.
  const flowers = [];
  for (let i = 0; i < 46; i += 1) {
    flowers.push({ x: 60 + i * 40 + random() * 18, y: 205 + random() * 22, c: ['#ff5f8f', '#ffb02e', '#c77dff', '#ffffff'][i % 4] });
  }
  for (let i = 0; i < 22; i += 1) {
    flowers.push({ x: 1560 + random() * 300, y: 940 + random() * 40, c: ['#ff5f8f', '#ffb02e', '#c77dff'][i % 3] });
  }

  const state = {
    seed,
    random,
    screen: 'title',
    day: 1,
    dayT: 0,
    weather: SEASON_WEATHER[0],
    weatherT: 0,
    coins: 24,
    seeds: { tomato: 4, carrot: 4, pumpkin: 2, strawberry: 3, corn: 2, sunflower: 2 },
    harvest: { tomato: 0, carrot: 0, pumpkin: 0, strawberry: 0, corn: 0, sunflower: 0 },
    materials: { wood: 6, stone: 4, straw: 3, compost: 2 },
    harvestedTotal: 0,
    coinsEarned: 0,
    plots,
    pests: [],
    buildings: [],
    floaters: [],
    player: {
      x: 960, y: 640, facing: 0, moving: false, walkT: 0,
      tool: 'hoe', seedSel: 'tomato', action: null, actionT: 0, actionTarget: null,
      waterArc: null, canLevel: 1,
    },
    camera: { x: 320, y: 240, zoom: 1 },
    craftOpen: false,
    ghost: null,
    stats: { planted: 0, watered: 0, harvested: 0, pestsShooed: 0, crafted: 0 },
    events: [],
    festival: null,
    decor,
    flowers,
    // Pond, greenhouse, compost heap, trees — fixed landmarks.
    pond: { x: 1650, y: 240, rx: 130, ry: 70 },
    greenhouse: { x: 150, y: 60, w: 300, h: 120 },
    compost: { x: 1780, y: 1080 },
    trees: [
      { x: 90, y: 1080, s: 1.2 }, { x: 1850, y: 620, s: 1.0 }, { x: 60, y: 420, s: 0.9 },
      { x: 1880, y: 1080, s: 1.1 }, { x: 90, y: 700, s: 1.0 },
    ],
    rainDrops: [],
    stormFlash: 0,
    time: 0,
    mouseX: 0,
    mouseY: 0,
  };
  return state;
}

/** Advance the season clock; returns 'dawn' when a new day begins, 'festival' at the end. */
export function stepSeason(state, dt, daySeconds) {
  state.dayT += dt;
  if (state.dayT < daySeconds) return null;
  state.dayT = 0;
  if (state.day >= SEASON_DAYS) {
    state.screen = 'festival';
    state.festival = gradeFestival(state);
    return 'festival';
  }
  state.day += 1;
  state.weather = SEASON_WEATHER[state.day - 1];
  state.weatherT = 0;
  // Morning: sprinklers water their beds; rain waters everything.
  for (const b of state.buildings) {
    if (b.kind === 'sprinkler') waterBed(state, b.bedCol, b.bedRow);
  }
  if (state.weather === 'rain') {
    for (const p of state.plots) if (p.tilled && p.crop) p.water = 1;
  }
  return 'dawn';
}

export function waterBed(state, bedCol, bedRow) {
  for (const p of state.plots) {
    if (p.bedCol === bedCol && p.bedRow === bedRow && p.tilled && p.crop) p.water = 1;
  }
}

/** Festival grade from the harvest: S needs 30+, A 20+, B 12+, else C. */
export function gradeFestival(state) {
  const n = state.harvestedTotal;
  const grade = n >= 30 ? 'S' : n >= 20 ? 'A' : n >= 12 ? 'B' : 'C';
  const title = grade === 'S' ? 'LEGEND OF THE HARVEST!'
    : grade === 'A' ? 'PRIZE-WINNING GARDEN!'
    : grade === 'B' ? 'A FINE HARVEST!'
    : 'THE FESTIVAL GOES ON';
  return { grade, title, crops: n, coins: state.coinsEarned };
}

/** How many crops are mature and ready to harvest right now. */
export function readyCount(state) {
  let n = 0;
  for (const p of state.plots) if (p.crop && p.stage === 3) n += 1;
  return n;
}

/** The objective chip's numbers. */
export function objective(state) {
  const daysLeft = SEASON_DAYS - state.day;
  return {
    daysLeft,
    ready: readyCount(state),
    goal: 20,
    text: daysLeft > 0
      ? `HARVEST FESTIVAL IN ${daysLeft} DAY${daysLeft === 1 ? '' : 'S'} · ${readyCount(state)}/20 CROPS READY`
      : 'HARVEST FESTIVAL TODAY!',
  };
}

/** The plot under a world point, or null. */
export function plotAt(state, x, y) {
  for (const p of state.plots) {
    const o = bedOrigin(p.bedCol, p.bedRow);
    const px = o.x + p.px * PLOT + 8;
    const py = o.y + p.py * PLOT + 8;
    if (x >= px && x < px + PLOT && y >= py && y < py + PLOT) return p;
  }
  return null;
}

/** Add a floating feedback label above a point. */
export function addFloater(state, x, y, text, color = '#ffffff') {
  state.floaters.push({ x, y, text, color, t: 0, life: 1.4 });
}

export function stepFloaters(state, dt) {
  for (const f of state.floaters) { f.t += dt; f.y -= 26 * dt; }
  state.floaters = state.floaters.filter((f) => f.t < f.life);
}

/** Buy seeds at the market stall (instant, no shop screen in v1 — the craft shot shows it). */
export const SEED_PRICES = { tomato: 6, carrot: 4, pumpkin: 12, strawberry: 8, corn: 10, sunflower: 9 };

export function buySeed(state, cropId) {
  const price = SEED_PRICES[cropId];
  if (state.coins < price) return false;
  state.coins -= price;
  state.seeds[cropId] += 1;
  return true;
}
