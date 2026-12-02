// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between four screens: title,
// play, paused and the Harvest Festival results.
//
// ?seed=N fixes the garden. ?shot=cover|pests|craft|festival (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
// window.__bloom exposes the live state, for play-testing from the console.
import { CROP_IDS, DAY_SECONDS, PLAYER, SEASON_DAYS, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { buySeed, createGame, gradeFestival, objective, plotAt, stepFloaters, stepSeason } from './world.js';
import { stepGrowth, useToolAt, TOOLS, shooAt } from './garden.js';
import { stepAphids, stepPests, spawnPests, pestCount } from './pests.js';
import { stepWeather } from './weather.js';
import { craft, fertilizePlot, gatherAt, ghostValid, placeGhost, GATHER_SPOTS } from './crafting.js';
import { ACTION_CONFIRM, ACTION_CRAFT, ACTION_INTERACT, ACTION_PAUSE, ACTION_SHOO, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createGame(createRandom(seed), seed);
const renderer = createRenderer(canvas, seed);
const audio = createAudio();
const input = createInput(canvas, state.camera);

function readBest() {
  try {
    return Number(window.localStorage.getItem('bloomkeeper-best') ?? '0') || 0;
  } catch {
    return 0;
  }
}

let best = readBest();

/** The mouse in view coordinates, for aiming and for tool use. */
function mouseView() {
  const ratio = window.devicePixelRatio || 1;
  return {
    x: (input.mouse.x * ratio - renderer.view.x) / renderer.view.scale,
    y: (input.mouse.y * ratio - renderer.view.y) / renderer.view.scale,
  };
}

/** The mouse in world coordinates. */
function mouseWorld() {
  const mv = mouseView();
  return { x: state.camera.x + mv.x, y: state.camera.y + mv.y };
}

/** The nearest gather spot, within reach. */
function nearestGather(range = 90) {
  let found = null;
  let bestD = range;
  for (const spot of GATHER_SPOTS) {
    const d = Math.hypot(spot.x - state.player.x, spot.y - state.player.y);
    if (d < bestD) { bestD = d; found = spot; }
  }
  return found;
}

/** One line of context for the gardener, bottom-left. */
function computeHint() {
  if (state.ghost) return 'Click to place · right-click to cancel';
  if (state.craftOpen) return 'Click a recipe, or press its number';
  if (pestCount(state) > 0) return `Pests! ${pestCount(state)} active — press F to shoo, or click them`;
  const plot = plotAt(state, state.mouseX, state.mouseY);
  if (plot && plot.crop && plot.stage === 3) return 'E or click — harvest the ripe crop!';
  if (plot && plot.crop && plot.water < 0.5) return 'This crop is thirsty — water it (3)';
  if (plot && !plot.tilled) return 'Hoe (1) to till this soil';
  if (plot && plot.tilled && !plot.crop) return 'Plant a seed (2) — Q cycles the crop';
  if (nearestGather()) return `${nearestGather().label}`;
  if (state.day >= SEASON_DAYS) return 'Festival day — bring in the harvest!';
  return 'WASD move · 1–6 tools · C craft · E gather';
}

function collide() {
  const p = state.player;
  p.x = Math.max(40, Math.min(WORLD.width - 40, p.x));
  p.y = Math.max(240, Math.min(WORLD.height - 40, p.y));
}

function stepGame(dt) {
  const p = state.player;
  if (p.actionT > 0) p.actionT -= dt;
  if (p.waterArc) {
    p.waterArc.t += dt;
    if (p.waterArc.t > p.waterArc.life) p.waterArc = null;
  }

  // Move.
  const vec = input.vector();
  p.moving = vec.x !== 0 || vec.y !== 0;
  p.x += vec.x * PLAYER.speed * dt;
  p.y += vec.y * PLAYER.speed * dt;
  if (p.moving) p.walkT += dt;
  collide();

  // Aim where the mouse points; the tool follows it.
  const mw = mouseWorld();
  state.mouseX = mw.x;
  state.mouseY = mw.y;
  p.facing = Math.atan2(mw.y - p.y, mw.x - p.x);

  // The ghost follows the mouse until it is set down.
  if (state.ghost) {
    state.ghost.x = mw.x;
    state.ghost.y = mw.y;
    state.ghost.valid = ghostValid(state, state.ghost);
  }

  // The season clock: a new day grows the crops; day 7's end is the festival.
  const season = stepSeason(state, dt, DAY_SECONDS);
  if (season === 'dawn') {
    stepGrowth(state);
    state.events.push('dawn');
  }
  if (season === 'festival') {
    audio.festival();
    state.festival = gradeFestival(state);
    if (state.harvestedTotal > best) {
      best = state.harvestedTotal;
      try { window.localStorage.setItem('bloomkeeper-best', String(best)); } catch { /* no storage */ }
    }
    return;
  }

  stepWeather(state, dt);
  stepAphids(state, dt);
  stepPests(state, dt);
  spawnPests(state, dt);
  stepFloaters(state, dt);
  state.hint = computeHint();

  // Camera follows the gardener, clamped to the garden.
  state.camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
  state.camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
}

function useTool() {
  const p = state.player;
  if (p.tool === 'build') {
    state.craftOpen = !state.craftOpen;
    return;
  }
  if (p.tool === 'fertilizer') {
    const plot = plotAt(state, state.mouseX, state.mouseY);
    if (fertilizePlot(state, plot)) audio.plant();
    return;
  }
  const mw = mouseWorld();
  if (state.ghost) {
    if (placeGhost(state)) audio.craft();
    return;
  }
  const before = state.stats.watered + state.stats.harvested + state.stats.planted;
  const msg = useToolAt(state, mw.x, mw.y);
  if (msg) state.hint = msg;
  p.actionT = 0.4;
  if (state.stats.watered > before) audio.water();
  else if (state.stats.harvested > before) { audio.harvest(); audio.coin(); }
  else if (state.stats.planted > before) audio.plant();
}

function handleActions(actions) {
  const p = state.player;
  if (actions & ACTION_PAUSE) {
    if (state.screen === SCREEN_PLAY) state.screen = SCREEN_PAUSED;
    else if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_PLAY;
  }
  if (actions & ACTION_CRAFT) {
    if (state.screen === SCREEN_PLAY) state.craftOpen = !state.craftOpen;
  }
  if (actions & ACTION_CONFIRM) {
    audio.unlock();
    if (state.screen === SCREEN_TITLE) {
      state.screen = SCREEN_PLAY;
    } else if (state.screen === SCREEN_OVER || state.screen === 'festival') {
      resetRun();
    }
  }
  if (actions & ACTION_INTERACT) {
    if (state.screen === SCREEN_PLAY) {
      const got = gatherAt(state);
      if (got) { state.hint = got; audio.plant(); return; }
      const plot = plotAt(state, state.mouseX, state.mouseY);
      if (plot && plot.crop && plot.stage === 3) {
        const before = state.stats.harvested;
        useToolAt(state, state.mouseX, state.mouseY);
        if (state.stats.harvested > before) audio.harvest();
      }
    }
  }
  if (actions & ACTION_SHOO) {
    if (state.screen === SCREEN_PLAY) {
      const mw = mouseWorld();
      const msg = shooAt(state, mw.x, mw.y);
      state.hint = msg;
      audio.shoo();
    }
  }
}

function handleDigit(digit) {
  const p = state.player;
  if (digit === -1) {
    // Q cycles the seed selection.
    const i = CROP_IDS.indexOf(p.seedSel);
    p.seedSel = CROP_IDS[(i + 1) % CROP_IDS.length];
    p.tool = 'seed';
    state.hint = `Seeds: ${p.seedSel} — click a tilled plot`;
    return;
  }
  if (digit >= 1 && digit <= TOOLS.length) {
    const tool = TOOLS[digit - 1];
    if (tool.id === 'build') {
      state.craftOpen = !state.craftOpen;
    } else {
      p.tool = tool.id;
      state.craftOpen = false;
    }
  }
  if (digit >= 1 && digit <= 6 && state.craftOpen) {
    // Number keys pick a recipe while the workshop is open.
    const recipes = ['scarecrow', 'fence', 'sprinkler', 'fertilizer', 'greenhouse', 'goldcan'];
    const msg = craft(state, recipes[digit - 1]);
    state.hint = msg;
    audio.craft();
  }
}

function resetRun() {
  const fresh = createGame(createRandom(seed), seed);
  Object.assign(state, fresh);
  state.screen = SCREEN_PLAY;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(MAX_FRAME, (now - last) / 1000 || 0);
  last = now;
  const actions = input.takeActions();
  const digit = input.takeDigit();
  const clicked = input.takeClick();
  const rightClicked = input.takeRightClick();

  if (state.screen === SCREEN_PLAY) {
    if (clicked) {
      audio.unlock();
      // Clicks inside the workshop buy or craft; clicks in the world use the tool.
      if (state.craftOpen) {
        handleCraftClick();
      } else {
        useTool();
      }
    }
    if (rightClicked) state.ghost = null;
    handleDigit(digit);
    handleActions(actions);
    if (state.screen === SCREEN_PLAY) stepGame(dt);
  } else {
    handleDigit(digit);
    handleActions(actions);
  }
  renderer.draw(state);
  status.textContent = state.screen === SCREEN_PLAY
    ? `Day ${state.day} of ${SEASON_DAYS}. ${objective(state).text} Coins ${state.coins}.`
    : state.screen === 'festival'
      ? `Harvest Festival! Grade ${state.festival?.grade ?? ''}, ${state.harvestedTotal} crops, ${state.coinsEarned} coins earned.`
      : 'Bloomkeeper — a gardening game. Press Space to play.';
}

function handleCraftClick() {
  const mv = mouseView();
  const x = mv.x;
  const y = mv.y;
  // Recipe rows: 6 rows starting at y=186, 52px apart, x 360-920.
  if (x >= 360 && x <= 920 && y >= 186 && y < 186 + 6 * 52) {
    const i = Math.floor((y - 186) / 52);
    const recipes = ['scarecrow', 'fence', 'sprinkler', 'fertilizer', 'greenhouse', 'goldcan'];
    const msg = craft(state, recipes[i]);
    state.hint = msg;
    audio.craft();
    return;
  }
  // Seed stall row: y 566-596, 6 packets.
  if (x >= 360 && x <= 924 && y >= 566 && y <= 596) {
    const i = Math.floor((x - 360) / 94);
    if (i >= 0 && i < CROP_IDS.length) {
      const id = CROP_IDS[i];
      if (buySeed(state, id)) {
        state.hint = `Bought 1 ${id} seed`;
        audio.coin();
      } else {
        state.hint = 'Not enough coins for that seed';
      }
    }
    return;
  }
  // Click outside the panel closes it.
  if (x < 340 || x > 940 || y < 110 || y > 610) state.craftOpen = false;
}

let last = 0;

if (shot) {
  stageShot(state, shot);
  renderer.draw(state);
  renderer.draw(state);
  window.__shotReady = true;
  window.__bloom = state;
} else {
  window.__bloom = state;
  requestAnimationFrame((now) => {
    last = now;
    requestAnimationFrame(frame);
  });
}
