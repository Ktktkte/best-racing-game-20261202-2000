// EMBER COAST GP — tuning and palette.
// A top-down 2D circuit racer: three laps around a coastal loop at sunset.
// Everything here is original: own track shape, own names, own art in code.
export const CONFIG = {
  laps: 3,
  // World size in pixels. The track loop lives inside this rectangle.
  worldWidth: 2600,
  worldHeight: 1700,
  trackHalfWidth: 52,
  shoulderWidth: 16,
  // Car physics (pixels, seconds).
  accel: 300,
  brake: 520,
  reverseMax: 140,
  maxSpeed: 430,
  offTrackMax: 170,
  drag: 0.35,
  offTrackDrag: 1.6,
  steerRate: 2.6,
  grip: 8.0,
  // Race.
  countdownMs: 3000,
  aiCount: 3,
  // Screenshot viewport the staged scenes target.
  shotWidth: 1280,
  shotHeight: 480,
};

// Closed-loop centreline control points (clockwise). The start/finish
// straight is the run from point 0 towards point 1, heading east.
export const TRACK_POINTS = [
  [420, 320],
  [900, 230],
  [1480, 240],
  [1980, 300],
  [2280, 480],
  [2240, 820],
  [1940, 960],
  [2040, 1260],
  [1680, 1430],
  [1180, 1380],
  [780, 1460],
  [460, 1310],
  [310, 1000],
  [350, 640],
];

export const PALETTE = {
  seaDeep: '#0b3d66',
  sea: '#14608f',
  seaLight: '#1d7fb5',
  sand: '#e8c98f',
  sandDark: '#d9b478',
  grass: '#4f8f4a',
  grassDark: '#3f7a3e',
  cliff: '#8a6a52',
  asphalt: '#3a3f46',
  asphaltLight: '#454b54',
  curbRed: '#d8443c',
  curbWhite: '#f2ede2',
  lineWhite: '#f5f2e8',
  lineYellow: '#f2c14e',
  player: '#ff5a1f',
  playerDark: '#c93a0c',
  aiTeal: '#19b8a6',
  aiViolet: '#8b5cf6',
  aiLime: '#a3e635',
  hudBg: 'rgba(10, 16, 28, 0.72)',
  hudText: '#ffffff',
  hudAccent: '#ffb02e',
  checkeredA: '#111111',
  checkeredB: '#ffffff',
};

export const CAR_COLORS = [
  { body: '#ff5a1f', dark: '#c93a0c', name: 'EMBER' },
  { body: '#19b8a6', dark: '#0d7d71', name: 'TIDE' },
  { body: '#8b5cf6', dark: '#5b21b6', name: 'DUSK' },
  { body: '#a3e635', dark: '#65a30d', name: 'LIME' },
];

export const CAR_LENGTH = 46;
export const CAR_WIDTH = 22;
