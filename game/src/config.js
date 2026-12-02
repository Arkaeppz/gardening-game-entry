// Every tuning number and colour in one place. The camera shows a 1280x720 window onto a
// 1920x1200 garden; no rule below depends on the screen size, so the game plays the same at any
// window and the screenshots are always the same frame.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 1920, height: 1200 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One season: 7 days, the Harvest Festival at the end of day 7. A day lasts this long in play. */
export const SEASON_DAYS = 7;
export const DAY_SECONDS = 150;
export const FESTIVAL_GOAL = 20;

export const PLAYER = {
  speed: 250,
  radius: 17,
  reach: 96,
  /** Seconds a watering action takes before the arc lands. */
  waterSeconds: 0.55,
  /** Seconds a hoe swing takes. */
  hoeSeconds: 0.4,
  /** Seconds a harvest takes. */
  harvestSeconds: 0.35,
};

/** The six plantable crops. growDays is days from planting to mature when watered daily;
 *  price is coins per harvested crop; yield is crops per mature plot. */
export const CROPS = {
  tomato: {
    name: 'Tomato', seed: 6, growDays: 3, price: 9, yield: 3,
    color: '#e23b2e', leaf: '#2f7d32', desc: 'Fast and generous — the festival favourite.',
  },
  carrot: {
    name: 'Carrot', seed: 4, growDays: 2, price: 6, yield: 2,
    color: '#ef7d1a', leaf: '#3f9e3f', desc: 'Quick to the table, sweet in the soil.',
  },
  pumpkin: {
    name: 'Pumpkin', seed: 12, growDays: 5, price: 26, yield: 1,
    color: '#f08c1e', leaf: '#2e6b2e', desc: 'Slow, heavy, worth a fortune at the fair.',
  },
  strawberry: {
    name: 'Strawberry', seed: 8, growDays: 3, price: 12, yield: 2,
    color: '#e8355a', leaf: '#2f8f3a', desc: 'Sweet berries, two harvests a plot.',
  },
  corn: {
    name: 'Corn', seed: 10, growDays: 4, price: 16, yield: 2,
    color: '#f7c948', leaf: '#4d8f2f', desc: 'Tall golden stalks that shade the beds.',
  },
  sunflower: {
    name: 'Sunflower', seed: 9, growDays: 4, price: 18, yield: 1,
    color: '#ffbf2e', leaf: '#3d8b33', desc: 'Turns to the sun; the festival judges love it.',
  },
};
export const CROP_IDS = ['tomato', 'carrot', 'pumpkin', 'strawberry', 'corn', 'sunflower'];
/** Growth stages: 0 seed, 1 sprout, 2 growing, 3 mature. */
export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Ready'];

/** Pests: aphids cluster and spread, crows swoop and steal, moles uproot from below. */
export const PESTS = {
  aphid: { name: 'Aphids', damage: 1, speed: 0 },
  crow: { name: 'Crow', damage: 1, speed: 190 },
  mole: { name: 'Mole', damage: 1, speed: 60 },
};

/** Craftables: what they cost and what they do. */
export const RECIPES = [
  { id: 'scarecrow', name: 'Scarecrow', cost: { wood: 4, straw: 2 }, desc: 'Crows keep their distance within 260px.' },
  { id: 'fence', name: 'Fence', cost: { wood: 3 }, desc: 'A fence panel — moles cannot cross it.' },
  { id: 'sprinkler', name: 'Sprinkler', cost: { wood: 2, stone: 3 }, desc: 'Waters its bed every morning by itself.' },
  { id: 'fertilizer', name: 'Fertilizer', cost: { compost: 2 }, desc: 'A plot grows a whole day faster.' },
  { id: 'greenhouse', name: 'Greenhouse Plot', cost: { wood: 6, stone: 4 }, desc: 'Storm-proof bed: crops inside never take storm damage.' },
  { id: 'goldcan', name: 'Golden Can', cost: { stone: 5 }, desc: 'Waters 3 plots at once, twice the reach.' },
];
export const RECIPE_IDS = RECIPES.map((r) => r.id);

/** Weather states and what they do to the garden. */
export const WEATHER = {
  sun: { name: 'Sunny', icon: '☀' },
  rain: { name: 'Rain', icon: '☂' },
  storm: { name: 'Storm', icon: '⚡' },
};

/** The season calendar: one weather per day, fixed by the season so every playthrough
 *  faces the same week — rain mid-week, a storm before the festival. */
export const SEASON_WEATHER = ['sun', 'sun', 'rain', 'sun', 'rain', 'storm', 'sun'];

export const ITEMS = ['wood', 'stone', 'straw', 'compost'];
export const ITEM_NAME = { wood: 'Wood', stone: 'Stone', straw: 'Straw', compost: 'Compost' };
export const ITEM_COLOR = { wood: '#c98a4b', stone: '#9aa0ab', straw: '#e8c96a', compost: '#6b4a2f' };

export const PALETTE = {
  grass: '#69a84f',
  grassDark: '#558b3f',
  grassLight: '#7cbb5e',
  soil: '#7a5230',
  soilDark: '#5f3d22',
  soilLight: '#96683f',
  path: '#d9c49a',
  pathEdge: '#b89a68',
  water: '#5fb8d9',
  sky: '#aee2f5',
  hud: '#2c2417',
  hudPanel: 'rgba(32, 26, 14, 0.88)',
  gold: '#ffcf3f',
  cream: '#fff6dd',
  red: '#e23b2e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
