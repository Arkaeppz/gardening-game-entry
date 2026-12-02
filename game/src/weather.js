// Weather: sun, rain and storm. Rain waters every planted plot for free; a storm batters
// crops that stand outside a greenhouse plot. The calendar fixes one weather per day, so the
// week is the same every playthrough — rain mid-week, a storm before the festival.

import { SEASON_WEATHER } from './config.js';
import { addFloater, plotCenter } from './world.js';

/** Rain drops for the renderer; storm flashes the sky. */
export function stepWeather(state, dt) {
  if (state.weather === 'rain' || state.weather === 'storm') {
    for (let i = 0; i < (state.weather === 'storm' ? 3 : 2); i += 1) {
      state.rainDrops.push({
        x: state.camera.x + state.random() * 1280,
        y: state.camera.y - 20,
        v: 520 + state.random() * 220,
        lean: state.weather === 'storm' ? 0.35 : 0.12,
      });
    }
  }
  for (const d of state.rainDrops) {
    d.y += d.v * dt;
    d.x += d.v * d.lean * dt;
  }
  state.rainDrops = state.rainDrops.filter((d) => d.y < state.camera.y + 760);
  if (state.stormFlash > 0) state.stormFlash -= dt;

  // A storm strikes about every 9 seconds: lightning, then one exposed crop takes a hit.
  if (state.weather === 'storm') {
    state.stormTimer = (state.stormTimer ?? 0) + dt;
    if (state.stormTimer > 9) {
      state.stormTimer = 0;
      state.stormFlash = 0.35;
      const exposed = state.plots.filter((p) => p.crop && !inGreenhouse(state, p));
      if (exposed.length > 0) {
        const plot = exposed[Math.floor(state.random() * exposed.length)];
        plot.damaged = Math.min(2, plot.damaged + 1);
        const c = plotCenter(plot);
        addFloater(state, c.x, c.y, 'STORM DAMAGE!', '#9db8ff');
      }
    }
  }
}

function inGreenhouse(state, plot) {
  return state.buildings.some((b) => b.kind === 'greenhouse'
    && b.bedCol === plot.bedCol && b.bedRow === plot.bedRow);
}

/** The week's weather strip, for the calendar. */
export function weekWeather(day) {
  return SEASON_WEATHER[day - 1];
}
