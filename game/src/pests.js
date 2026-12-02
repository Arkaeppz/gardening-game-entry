// Pests: aphids cluster on leaves and spread to neighbours, crows swoop in and steal ripe
// crops, moles burrow up and uproot a plot. Scarecrows push crows back, fences stop moles,
// and the gardener's shoo (or a click) clears any of them.

import { CROPS } from './config.js';
import { addFloater, plotCenter } from './world.js';

/** Spawn pressure for the day: more pests later in the season. */
export function spawnPests(state, dt) {
  state.pestTimer = (state.pestTimer ?? 0) + dt;
  const interval = Math.max(14, 30 - state.day * 2.5);
  if (state.pestTimer < interval) return;
  state.pestTimer = 0;
  const roll = state.random();
  if (roll < 0.45) spawnAphids(state);
  else if (roll < 0.8) spawnCrow(state);
  else spawnMole(state);
}

function plantedPlots(state) {
  return state.plots.filter((p) => p.crop && p.stage >= 1);
}

function spawnAphids(state) {
  const plots = plantedPlots(state);
  if (plots.length === 0) return;
  const plot = plots[Math.floor(state.random() * plots.length)];
  plot.aphids = Math.min(3, plot.aphids + 1);
  const c = plotCenter(plot);
  addFloater(state, c.x, c.y, 'APHIDS!', '#ff9d5c');
}

function spawnCrow(state) {
  const plots = state.plots.filter((p) => p.crop && p.stage === 3);
  const target = plots.length > 0
    ? plots[Math.floor(state.random() * plots.length)]
    : plantedPlots(state)[0];
  if (!target) return;
  const c = plotCenter(target);
  const fromLeft = state.random() < 0.5;
  state.pests.push({
    kind: 'crow', x: fromLeft ? -40 : 1960, y: 120 + state.random() * 120,
    tx: c.x, ty: c.y, target: target, state: 'fly', t: 0, wing: 0, shooed: false,
  });
}

function spawnMole(state) {
  const plots = plantedPlots(state);
  if (plots.length === 0) return;
  const plot = plots[Math.floor(state.random() * plots.length)];
  const c = plotCenter(plot);
  state.pests.push({
    kind: 'mole', x: c.x, y: c.y, target: plot, state: 'burrow', t: 0, shooed: false,
  });
}

/** Aphids spread to the plot beside them and chew the crop's yield down. */
export function stepAphids(state, dt) {
  state.aphidTimer = (state.aphidTimer ?? 0) + dt;
  if (state.aphidTimer < 8) return;
  state.aphidTimer = 0;
  for (const p of state.plots) {
    if (p.aphids <= 0 || !p.crop) continue;
    p.damaged = Math.min(2, p.damaged + 0.2);
    const neighbours = state.plots.filter((q) =>
      q.bedCol === p.bedCol && q.bedRow === p.bedRow
      && Math.abs(q.px - p.px) + Math.abs(q.py - p.py) === 1 && q.crop);
    if (neighbours.length > 0 && state.random() < 0.4) {
      const n = neighbours[Math.floor(state.random() * neighbours.length)];
      n.aphids = Math.min(3, n.aphids + 1);
    }
  }
}

function scarecrowNear(state, x, y, radius = 260) {
  return state.buildings.some((b) => b.kind === 'scarecrow'
    && Math.hypot(b.x - x, b.y - y) < radius);
}

function fenceBetween(state, x, y) {
  // A fence panel blocks moles that would surface inside a fenced bed.
  return state.buildings.some((b) => b.kind === 'fence'
    && Math.hypot(b.x - x, b.y - y) < 90);
}

export function stepPests(state, dt) {
  for (const pest of state.pests) {
    pest.t += dt;
    if (pest.shooed) {
      pest.state = 'flee';
    }
    if (pest.kind === 'crow') stepCrow(state, pest, dt);
    if (pest.kind === 'mole') stepMole(state, pest, dt);
  }
  state.pests = state.pests.filter((p) => p.state !== 'gone' && p.t < 40);
}

function stepCrow(state, pest, dt) {
  pest.wing += dt * 14;
  if (pest.state === 'fly') {
    const dx = pest.tx - pest.x;
    const dy = pest.ty - pest.y;
    const d = Math.hypot(dx, dy);
    const speed = 190;
    if (d < 30) {
      pest.state = 'steal';
      pest.t = 0;
      return;
    }
    pest.x += (dx / d) * speed * dt;
    pest.y += (dy / d) * speed * dt;
    // A scarecrow in range turns the crow away mid-flight.
    if (scarecrowNear(state, pest.x, pest.y)) pest.state = 'flee';
  } else if (pest.state === 'steal') {
    if (pest.t > 1.2) {
      const plot = pest.target;
      if (plot && plot.crop && plot.stage === 3) {
        plot.crop = null;
        plot.stage = 0;
        plot.growth = 0;
        const c = plotCenter(plot);
        addFloater(state, c.x, c.y, 'STOLEN BY A CROW!', '#ff6b5e');
      }
      pest.state = 'flee';
      pest.t = 0;
    }
  } else if (pest.state === 'flee') {
    pest.y -= 260 * dt;
    pest.x += (pest.x < 960 ? -1 : 1) * 120 * dt;
    if (pest.y < -60) pest.state = 'gone';
  }
}

function stepMole(state, pest, dt) {
  if (pest.state === 'burrow') {
    if (pest.t > 1.5) {
      const plot = pest.target;
      if (plot && plot.crop && !fenceBetween(state, pest.x, pest.y)) {
        plot.crop = null;
        plot.stage = 0;
        plot.growth = 0;
        plot.damaged = 0;
        const c = plotCenter(plot);
        addFloater(state, c.x, c.y, 'UPROOTED BY A MOLE!', '#b08954');
      } else if (plot) {
        const c = plotCenter(plot);
        addFloater(state, c.x, c.y, 'FENCE HELD!', '#b8e986');
      }
      pest.state = 'gone';
    }
  }
}

/** How many pests are active, for the HUD warning. */
export function pestCount(state) {
  const aphidPlots = state.plots.filter((p) => p.aphids > 0).length;
  return state.pests.length + aphidPlots;
}
