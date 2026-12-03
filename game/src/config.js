// Ember Ridge — every tuning number, colour and name in one place.
// The world is a fixed 2200x1300 circuit; the renderer scales a 1280x720
// logical view onto the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2200, height: 1300 };
export const STEP = 1 / 60;
export const LAPS = 3;
export const ROAD_HALF = 62;
export const TRACK_SAMPLES = 720;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** The circuit's control points, clockwise from the start straight. */
export const TRACK_POINTS = [
  [320, 990], [900, 990], [1520, 990], // Flare Straight
  [1860, 930], [2010, 720], [1940, 470], // Cinder Hairpin
  [1640, 360], [1340, 300], // run to the chicane
  [1160, 440], [1010, 300], // Ash Chicane
  [700, 280], [430, 350], // top straight
  [270, 540], [280, 800], // Coal Carousel
];

/** Named corners, matched to the track by sample index at boot. */
export const CORNERS = [
  { name: 'Cinder Hairpin', at: 0.24 },
  { name: 'Ash Chicane', at: 0.47 },
  { name: 'Coal Carousel', at: 0.78 },
  { name: 'Flare Straight', at: 0.97 },
];

/**
 * The six cars. The player is COMET; the five rivals each drive a little
 * differently — top speed, acceleration and how early they brake — so the
 * field stays close for a whole race instead of spreading out.
 */
export const CARS = [
  { name: 'COMET', color: '#ff7a1a', dark: '#c2570a', top: 648, accel: 430, brake: 760, grip: 3.4, player: true },
  { name: 'VEX', color: '#2dd4bf', dark: '#0f766e', top: 640, accel: 420, brake: 740, grip: 3.3 },
  { name: 'JUNO', color: '#a78bfa', dark: '#6d28d9', top: 628, accel: 440, brake: 780, grip: 3.5 },
  { name: 'ROOK', color: '#a3e635', dark: '#4d7c0f', top: 618, accel: 460, brake: 800, grip: 3.6 },
  { name: 'MIRA', color: '#fb7185', dark: '#be123c', top: 652, accel: 410, brake: 720, grip: 3.2 },
  { name: 'DAX', color: '#38bdf8', dark: '#0369a1', top: 634, accel: 435, brake: 760, grip: 3.4 },
];

/** Arcade handling: one place for every number the physics reads. */
export const TUNING = {
  reverseTop: 170,
  steerRate: 2.9,
  driftGrip: 1.15,
  normalGrip: 3.4,
  grassDrag: 0.62,
  grassTopFactor: 0.58,
  barrierBounce: 0.86,
  boostAccel: 300,
  boostDrain: 42,
  boostGainDrift: 30,
  boostMinToUse: 25,
  driftSpeed: 380,
  driftSlip: 120,
  scrapeSpeed: 260,
  kmh: 0.32,
  rubberBehind: 1.05,
  rubberAhead: 0.96,
};

export const PALETTE = {
  grass: '#2c6b33',
  grassDark: '#265c2c',
  asphalt: '#3a3f47',
  asphaltEdge: '#2b2f36',
  kerbRed: '#d43d2f',
  kerbWhite: '#f2ede4',
  lineWhite: '#e8e6df',
  startWhite: '#f5f5f5',
  startBlack: '#151515',
  dirt: '#8a6d4b',
  tree: '#1d4d24',
  treeLight: '#2f7a37',
  panel: 'rgba(12, 16, 22, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f4f6f8',
  muted: '#aab3bd',
  gold: '#ffc93c',
  boost: '#ffb020',
  boostFull: '#ffe14d',
};

export const BEST_KEY = 'ember-ridge.best';
