// Tideglass Maze: level table and tuning constants.
// Five drowned stone gardens under the tide. Each level is a fresh
// procedural maze, bigger and darker than the one before it.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 44;               // pixels per maze cell in the world
export const PLAYER_R = 13;
export const PLAYER_SPEED = 178;      // px per second
export const DASH_SPEED = 330;
export const WISP_R = 14;

export const LEVELS = [
  { name: 'The Shallow Steps', cols: 15, rows: 11, seconds: 150, pearls: 6,  keys: 1, wisps: 1, lantern: 4.6, seed: 1103 },
  { name: 'Kelp Vault',        cols: 19, rows: 13, seconds: 175, pearls: 9,  keys: 1, wisps: 2, lantern: 4.2, seed: 2207 },
  { name: 'The Sunken Choir',  cols: 23, rows: 15, seconds: 200, pearls: 12, keys: 2, wisps: 2, lantern: 3.9, seed: 3313 },
  { name: 'Glasswater Deep',   cols: 27, rows: 17, seconds: 230, pearls: 15, keys: 2, wisps: 3, lantern: 3.6, seed: 4421 },
  { name: 'The Tideglass Heart', cols: 31, rows: 19, seconds: 265, pearls: 18, keys: 3, wisps: 4, lantern: 3.3, seed: 5531 },
];

export const SCORE = {
  pearl: 100,
  key: 150,
  gate: 200,
  pulseStun: 75,
  levelClear: 500,
  secondLeft: 5,
  heartLeft: 250,
};

export const PALETTE = {
  deep: '#07131c',
  water: '#0a2436',
  floorA: '#12394f',
  floorB: '#0f3044',
  wallTop: '#2e6b7a',
  wallFace: '#1b4757',
  wallEdge: '#57a7a0',
  sand: '#d9c08a',
  pearl: '#ffe9b8',
  brass: '#e8b34b',
  gate: '#c96f2e',
  exit: '#7dffc4',
  wisp: '#b48cff',
  keeper: '#ffd166',
  ink: '#eaf6f2',
  dim: '#8fb8b2',
  panel: 'rgba(6,24,34,0.88)',
  danger: '#ff7a6b',
};
