// The HUD: the top bar (day dial, season calendar, objective chip, coins), the bottom bar
// (tool hotbar, seed inventory, harvest inventory), the crafting panel and the festival
// results screen. Everything is drawn in code so the screenshots carry the whole game.

import { CROP_IDS, CROPS, ITEM_COLOR, ITEM_NAME, PALETTE, RECIPES, SEASON_DAYS, SEASON_WEATHER, WEATHER } from './config.js';
import { objective } from './world.js';
import { canCraft } from './crafting.js';
import { TOOLS } from './garden.js';

/** Rounded panel. */
export function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 246, 221, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function text(ctx, value, x, y, size, color, align = 'center', font = null) {
  ctx.font = font ?? `700 ${size}px ${'"Trebuchet MS", "Segoe UI", Verdana, sans-serif'}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

/** The season calendar: 7 day cells with weather icons, today ringed, festival day flagged. */
export function drawCalendar(ctx, state, x, y) {
  panel(ctx, x, y, 300, 64);
  text(ctx, 'SEASON CALENDAR', x + 150, y + 17, 12, '#ffcf3f');
  for (let d = 1; d <= SEASON_DAYS; d += 1) {
    const cx = x + 22 + (d - 1) * 40;
    const cy = y + 40;
    const w = SEASON_WEATHER[d - 1];
    if (d === state.day) {
      ctx.fillStyle = '#ffcf3f';
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = d === state.day ? '#2c2417' : '#fff6dd';
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d === SEASON_DAYS ? '🎪' : WEATHER[w].icon, cx, cy + 5);
    ctx.fillStyle = d === state.day ? '#2c2417' : 'rgba(255,246,221,0.65)';
    ctx.font = '700 9px "Trebuchet MS", sans-serif';
    ctx.fillText(d === SEASON_DAYS ? 'FEST' : `D${d}`, cx, cy + 21);
  }
}

/** Top bar: day + weather, objective chip, coins. */
export function drawTopBar(ctx, state) {
  const obj = objective(state);
  panel(ctx, 12, 10, 250, 64);
  text(ctx, `DAY ${state.day} OF ${SEASON_DAYS} · SPRING`, 137, 32, 15, '#fff6dd');
  text(ctx, `${WEATHER[state.weather].icon} ${WEATHER[state.weather].name.toUpperCase()}`, 137, 56, 13, '#bfe8ff');

  drawCalendar(ctx, state, 274, 10);

  // Objective chip — the winners' grammar: the goal on screen, always.
  panel(ctx, 586, 10, 470, 64);
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  ctx.roundRect(598, 22, 10, 40, 4);
  ctx.fill();
  text(ctx, obj.text, 818, 40, 16, '#ffcf3f');
  text(ctx, state.day >= SEASON_DAYS ? 'Bring in the harvest!' : 'Water daily · plant for the festival', 818, 62, 12, 'rgba(255,246,221,0.8)');

  panel(ctx, 1068, 10, 200, 64);
  text(ctx, `🪙 ${state.coins} coins`, 1168, 40, 18, '#ffcf3f');
  text(ctx, `HARVESTED ${state.harvestedTotal} · EARNED ${state.coinsEarned}c`, 1168, 62, 11, 'rgba(255,246,221,0.8)');
}

/** Bottom bar: tool hotbar, seed inventory, harvest inventory. */
export function drawBottomBar(ctx, state) {
  const p = state.player;
  panel(ctx, 12, 636, 560, 72);
  text(ctx, 'TOOLS', 42, 658, 11, '#ffcf3f', 'left');
  TOOLS.forEach((tool, i) => {
    const x = 12 + i * 90 + 8;
    const y = 664;
    const active = (p.tool === tool.id) || (tool.id === 'build' && state.craftOpen);
    ctx.fillStyle = active ? '#ffcf3f' : 'rgba(255,246,221,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, 80, 36, 8);
    ctx.fill();
    text(ctx, tool.name, x + 40, y + 23, 12, active ? '#2c2417' : '#fff6dd');
    text(ctx, tool.key, x + 72, y + 12, 9, active ? '#2c2417' : 'rgba(255,246,221,0.6)');
  });

  // Seed inventory: six packets with counts.
  panel(ctx, 584, 636, 360, 72);
  text(ctx, 'SEEDS', 600, 658, 11, '#ffcf3f', 'left');
  CROP_IDS.forEach((id, i) => {
    const x = 596 + i * 58;
    const y = 664;
    ctx.fillStyle = 'rgba(255,246,221,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, 50, 36, 8);
    ctx.fill();
    drawSeedIcon(ctx, id, x + 25, y + 18, 9);
    text(ctx, `x${state.seeds[id]}`, x + 25, y + 33, 10, '#fff6dd');
  });

  // Harvest inventory: what the festival will judge.
  panel(ctx, 956, 636, 312, 72);
  text(ctx, 'HARVEST', 972, 658, 11, '#ffcf3f', 'left');
  CROP_IDS.forEach((id, i) => {
    const x = 968 + i * 48;
    const y = 664;
    ctx.fillStyle = 'rgba(255,246,221,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, 42, 36, 8);
    ctx.fill();
    drawCropIcon(ctx, id, x + 21, y + 16, 8);
    text(ctx, `${state.harvest[id]}`, x + 21, y + 33, 10, '#fff6dd');
  });
}

/** A seed packet icon. */
export function drawSeedIcon(ctx, cropId, x, y, s = 9) {
  const crop = CROPS[cropId];
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  ctx.roundRect(x - s, y - s * 0.7, s * 2, s * 1.4, 3);
  ctx.fill();
  ctx.fillStyle = crop.color;
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.55, s * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A tiny crop icon (the harvested fruit). */
export function drawCropIcon(ctx, cropId, x, y, s = 8) {
  const crop = CROPS[cropId];
  ctx.fillStyle = crop.color;
  ctx.beginPath();
  ctx.arc(x, y, s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = crop.leaf;
  ctx.beginPath();
  ctx.ellipse(x, y - s - 1, s * 0.5, s * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The crafting panel: six recipes with costs, materials on hand, and the seed shop. */
export function drawCraftPanel(ctx, state) {
  panel(ctx, 340, 110, 600, 500, 14);
  text(ctx, '🌻 GARDEN WORKSHOP — CRAFT & SEEDS', 640, 142, 20, '#ffcf3f');
  text(ctx, 'Build defences, buy seeds, upgrade the can', 640, 164, 13, 'rgba(255,246,221,0.8)');

  RECIPES.forEach((recipe, i) => {
    const y = 186 + i * 52;
    const afford = canCraft(state, recipe);
    ctx.fillStyle = afford ? 'rgba(255,207,63,0.16)' : 'rgba(255,246,221,0.07)';
    ctx.beginPath();
    ctx.roundRect(360, y, 560, 44, 8);
    ctx.fill();
    text(ctx, `${i + 1} · ${recipe.name}`, 376, y + 19, 15, '#fff6dd', 'left');
    text(ctx, recipe.desc, 376, y + 36, 11, 'rgba(255,246,221,0.7)', 'left');
    const cost = Object.entries(recipe.cost).map(([k, n]) => `${n} ${ITEM_NAME[k]}`).join(' + ');
    text(ctx, cost, 904, y + 27, 13, afford ? '#b8e986' : '#ff9d5c', 'right');
  });

  // Materials on hand.
  let mx = 360;
  text(ctx, 'MATERIALS:', mx, 516, 12, '#ffcf3f', 'left');
  mx += 90;
  for (const item of ['wood', 'stone', 'straw', 'compost']) {
    ctx.fillStyle = ITEM_COLOR[item];
    ctx.beginPath();
    ctx.arc(mx + 8, 512, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${ITEM_NAME[item]} ${state.materials[item]}`, mx + 20, 516, 12, '#fff6dd', 'left');
    mx += 118;
  }
  // Seed shop row: every packet prices its whole schedule — seed cost, days to grow,
  // and what a ripe crop sells for — so the plant-now-or-wait choice is on the panel.
  text(ctx, 'SEED STALL — click a packet to buy (coins):', 360, 556, 12, '#ffcf3f', 'left');
  CROP_IDS.forEach((id, i) => {
    const x = 360 + i * 94;
    ctx.fillStyle = 'rgba(255,246,221,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, 562, 86, 34, 7);
    ctx.fill();
    drawSeedIcon(ctx, id, x + 12, 579, 7);
    text(ctx, `${CROPS[id].name} ${CROPS[id].seed}c`, x + 23, 577, 10.5, '#fff6dd', 'left');
    text(ctx, `${CROPS[id].growDays} days → ${CROPS[id].price}c`, x + 23, 591, 9.5, '#b8e986', 'left');
  });
  text(ctx, 'Press C or click outside to close', 640, 606, 11, 'rgba(255,246,221,0.6)');
}

/** The title screen. */
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(20, 30, 12, 0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 150, 700, 380, 18);
  text(ctx, '🌻 BLOOMKEEPER 🌻', 640, 220, 44, '#ffcf3f');
  text(ctx, 'A gardening race to the Harvest Festival', 640, 258, 19, '#fff6dd');
  text(ctx, 'Till beds · plant six crops · water them daily', 640, 300, 16, '#b8e986');
  text(ctx, 'Keep aphids, crows and moles off the harvest', 640, 328, 16, '#b8e986');
  text(ctx, 'Craft a scarecrow, fences, a sprinkler — and bring', 640, 356, 16, '#b8e986');
  text(ctx, '20 crops to the festival on Day 7!', 640, 384, 16, '#b8e986');
  text(ctx, 'WASD move · mouse aims · click uses the tool', 640, 430, 14, 'rgba(255,246,221,0.8)');
  text(ctx, '1–6 tools · Q cycles seeds · E gather · C craft · F shoo', 640, 454, 14, 'rgba(255,246,221,0.8)');
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  ctx.roundRect(490, 478, 300, 40, 10);
  ctx.fill();
  text(ctx, 'PRESS SPACE TO PLAY', 640, 505, 18, '#2c2417');
}

/** The festival results screen — the end screen among the shots. */
export function drawFestival(ctx, state) {
  const f = state.festival;
  ctx.fillStyle = 'rgba(20, 30, 12, 0.5)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 280, 90, 720, 520, 18);
  text(ctx, '🎪 HARVEST FESTIVAL 🎪', 640, 150, 36, '#ffcf3f');
  text(ctx, f.title, 640, 196, 24, '#fff6dd');
  // Grade badge.
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  ctx.arc(640, 268, 52, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, f.grade, 640, 286, 44, '#2c2417');
  text(ctx, 'FESTIVAL GRADE', 640, 340, 13, 'rgba(255,246,221,0.7)');

  const rows = [
    ['Crops harvested', `${f.crops}`],
    ['Coins earned', `${f.coins}c`],
    ['Crops planted', `${state.stats.planted}`],
    ['Plots watered', `${state.stats.watered}`],
    ['Pests shooed', `${state.stats.pestsShooed}`],
    ['Things crafted', `${state.stats.crafted}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 384 + i * 32;
    text(ctx, label, 480, y, 16, 'rgba(255,246,221,0.85)', 'left');
    text(ctx, value, 800, y, 16, '#ffcf3f', 'right');
  });
  text(ctx, 'SPACE — play another season', 640, 590, 14, 'rgba(255,246,221,0.7)');
}

/** The paused overlay. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20, 30, 12, 0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'PAUSED', 640, 340, 44, '#fff6dd');
  text(ctx, 'Press P to keep gardening', 640, 384, 16, 'rgba(255,246,221,0.8)');
}
