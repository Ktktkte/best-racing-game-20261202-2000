// Track geometry: the centreline is a closed Catmull-Rom spline through
// TRACK_POINTS, sampled densely. Everything else (gates, progress,
// off-track tests, the minimap) reads these samples.
import { TRACK_POINTS, CONFIG } from './config.js';

const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  const per = SAMPLES / n;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      samples.push(catmullRom(p0, p1, p2, p3, j / per));
    }
  }
  // Cumulative length and heading per sample.
  const cum = [0];
  for (let i = 1; i <= samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalLength = cum[samples.length];
  const headings = samples.map((s, i) => {
    const b = samples[(i + 1) % samples.length];
    return Math.atan2(b[1] - s[1], b[0] - s[0]);
  });
  // Lap gates: 8 evenly spaced checkpoints; the start line is gate 0.
  const gateCount = 8;
  const gates = [];
  for (let g = 0; g < gateCount; g++) {
    gates.push(Math.floor((g * samples.length) / gateCount));
  }
  return { samples, cum, totalLength, headings, gates };
}

// Nearest centreline sample to (x, y), searching a window centred on a hint
// index so a full scan is only needed on the first call.
export function nearestSample(track, x, y, hint) {
  const { samples } = track;
  const n = samples.length;
  let best = hint ?? 0;
  let bestD = Infinity;
  const span = hint === undefined ? n : 60;
  const start = hint === undefined ? 0 : ((hint - span / 2 + n) % n);
  for (let k = 0; k < span; k++) {
    const i = (start + k) % n;
    const dx = samples[i][0] - x;
    const dy = samples[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed progress along the loop in pixels: sample distance plus the
// projection of (x, y) onto the local heading.
export function progressAt(track, index, x, y) {
  const s = track.samples[index];
  const h = track.headings[index];
  const along = (x - s[0]) * Math.cos(h) + (y - s[1]) * Math.sin(h);
  return track.cum[index] + along;
}

export function pointAtDistance(track, dist) {
  const d = ((dist % track.totalLength) + track.totalLength) % track.totalLength;
  // Binary search the cumulative table.
  let lo = 0;
  let hi = track.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  return { x: track.samples[i][0], y: track.samples[i][1], heading: track.headings[i], index: i };
}

export function isOnTrack(track, x, y, hint) {
  const near = nearestSample(track, x, y, hint);
  const limit = CONFIG.trackHalfWidth + CONFIG.shoulderWidth;
  return { on: near.dist <= limit, dist: near.dist, index: near.index };
}
