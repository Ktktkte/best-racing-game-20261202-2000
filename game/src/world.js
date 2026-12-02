// The single state store: cars, physics, AI drivers, laps and race flow.
// The simulation steps at a fixed 60 Hz from this state, so a seed plus an
// input script replays a run exactly.
import { CONFIG, CAR_COLORS, CAR_LENGTH, CAR_WIDTH } from './config.js';
import { buildTrack, nearestSample, progressAt, pointAtDistance } from './track.js';
import { mulberry32, range } from './random.js';

export const PHASE = {
  MENU: 'menu',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  FINISHED: 'finished',
};

function makeCar(color, x, y, angle, isPlayer) {
  return {
    color,
    x,
    y,
    angle,
    speed: 0,
    lap: 1,
    nextGate: 1,
    progress: 0,
    sampleHint: 0,
    finished: false,
    finishTime: 0,
    isPlayer: !!isPlayer,
    lateral: 0,
    targetSpeed: 0,
    // Lap timing.
    lapStart: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    totalMs: 0,
    skid: 0,
    wrongWay: false,
  };
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const track = buildTrack();
  const start = pointAtDistance(track, 0);
  const cars = [];
  // Grid: player at the back of a 2x2 grid, AI ahead, so the first
  // screenshot can show a chase and the player has someone to pass.
  const grid = [
    { dx: -70, dy: -30, ai: true },
    { dx: -70, dy: 30, ai: true },
    { dx: -130, dy: -30, ai: true },
    { dx: -130, dy: 30, ai: false },
  ];
  const slots = [2, 0, 1, 3]; // grid slot per car index
  let aiColor = 1;
  for (let i = 0; i < 4; i++) {
    const slot = grid[slots[i]];
    const px = Math.cos(start.heading);
    const py = Math.sin(start.heading);
    const nx = -py;
    const ny = px;
    const isPlayer = !slot.ai;
    // The player is always the ember-orange car; rivals take the rest.
    const color = isPlayer ? CAR_COLORS[0] : CAR_COLORS[aiColor++];
    const car = makeCar(
      color,
      start.x + px * slot.dx + nx * slot.dy,
      start.y + py * slot.dx + ny * slot.dy,
      start.heading,
      isPlayer,
    );
    car.lateral = slot.dy;
    car.targetSpeed = range(rng, 360, 405);
    cars.push(car);
  }
  const player = cars.find((c) => c.isPlayer);
  return {
    track,
    cars,
    player,
    phase: PHASE.MENU,
    countdownMs: CONFIG.countdownMs,
    raceMs: 0,
    seed,
    rng,
    message: '',
    messageMs: 0,
    flash: '',
    flashMs: 0,
    skidMarks: [],
    dust: [],
    // Staged-scene hook: shots.js writes straight into this state.
    staged: null,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function stepCar(world, car, input, dt, isPlayer) {
  const { track } = world;
  let throttle = 0;
  let brake = 0;
  let steer = 0;
  if (isPlayer) {
    if (input.down('ArrowUp', 'KeyW')) throttle = 1;
    if (input.down('ArrowDown', 'KeyS')) brake = 1;
    if (input.down('ArrowLeft', 'KeyA')) steer -= 1;
    if (input.down('ArrowRight', 'KeyD')) steer += 1;
  } else {
    // AI: chase a point ahead on the centreline with its own lateral offset.
    const ahead = pointAtDistance(track, car.progress + 130);
    const nx = -Math.sin(ahead.heading);
    const ny = Math.cos(ahead.heading);
    const wobble = Math.sin(world.raceMs / 1400 + car.color.name.length) * 14;
    const tx = ahead.x + nx * (car.lateral + wobble);
    const ty = ahead.y + ny * (car.lateral + wobble);
    const want = Math.atan2(ty - car.y, tx - car.x);
    const diff = wrapAngle(want - car.angle);
    steer = Math.max(-1, Math.min(1, diff * 2.2));
    // Rubber band: a little faster when behind, a little slower ahead.
    const gap = world.player.progress - car.progress;
    const target = car.targetSpeed + Math.max(-18, Math.min(26, gap * 0.02));
    throttle = car.speed < target ? 1 : 0;
    brake = car.speed > target + 40 ? 1 : 0;
  }

  const near = nearestSample(track, car.x, car.y, car.sampleHint);
  car.sampleHint = near.index;
  const offTrack = near.dist > CONFIG.trackHalfWidth + CONFIG.shoulderWidth;
  const maxSpeed = offTrack ? CONFIG.offTrackMax : CONFIG.maxSpeed;

  if (throttle) car.speed += CONFIG.accel * dt * (car.speed < 0 ? 1.6 : 1);
  if (brake) {
    car.speed -= (car.speed > 5 ? CONFIG.brake : CONFIG.accel * 0.8) * dt;
  }
  // Drag and surface grip.
  car.speed -= car.speed * (offTrack ? CONFIG.offTrackDrag : CONFIG.drag) * dt;
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -CONFIG.reverseMax) car.speed = -CONFIG.reverseMax;
  if (!throttle && !brake && Math.abs(car.speed) < 4) car.speed = 0;

  const speedRatio = Math.min(1, Math.abs(car.speed) / CONFIG.maxSpeed);
  car.angle += steer * CONFIG.steerRate * speedRatio * dt * (car.speed < 0 ? -1 : 1);
  const nx = car.x + Math.cos(car.angle) * car.speed * dt;
  const ny = car.y + Math.sin(car.angle) * car.speed * dt;
  // Soft wall: far off the track the car is pushed firmly back toward the
  // centreline and its speed is bled, but it can still drive and recover.
  const nextNear = nearestSample(track, nx, ny, car.sampleHint);
  if (nextNear.dist > CONFIG.trackHalfWidth + CONFIG.shoulderWidth + 60) {
    const s = track.samples[nextNear.index];
    const dx = s[0] - car.x;
    const dy = s[1] - car.y;
    const d = Math.hypot(dx, dy) || 1;
    car.x += (dx / d) * 120 * dt * 60 * 0.016;
    car.y += (dy / d) * 120 * dt * 60 * 0.016;
    car.speed *= 1 - 1.2 * dt;
  } else {
    car.x = nx;
    car.y = ny;
  }

  // Skid marks when steering hard at speed.
  car.skid = Math.abs(steer) > 0.75 && Math.abs(car.speed) > 240 ? 1 : 0;
  if (car.skid) {
    world.skidMarks.push({ x: car.x, y: car.y, angle: car.angle, life: 1 });
    if (world.skidMarks.length > 240) world.skidMarks.shift();
  }
  if (offTrack && Math.abs(car.speed) > 120) {
    world.dust.push({ x: car.x, y: car.y, life: 1, r: 3 + Math.random() * 4 });
    if (world.dust.length > 120) world.dust.shift();
  }

  // Progress along the loop, kept monotonic: raw wraps at the start line,
  // so accumulate the wrapped delta instead of the raw value.
  const raw = progressAt(track, car.sampleHint, car.x, car.y);
  if (car.rawPrev === undefined) {
    car.rawPrev = raw;
    car.progress = raw;
  }
  let delta = raw - car.rawPrev;
  if (delta > track.totalLength / 2) delta -= track.totalLength;
  if (delta < -track.totalLength / 2) delta += track.totalLength;
  car.rawPrev = raw;
  const prevProgress = car.progress;
  car.progress += delta;
  // Lap gate: has the car passed the next gate's sample since last frame?
  // The nearest sample can jump several indices when the car cuts a
  // corner, so test the whole forward interval, not one transition.
  const gateIndex = track.gates[car.nextGate % track.gates.length];
  const n = track.samples.length;
  const aPrev = car.samplePrev ?? car.sampleHint;
  const aNew = car.sampleHint;
  const fwd = (aNew - aPrev + n) % n;
  const toGate = (gateIndex - aPrev + n) % n;
  const crossed = fwd > 0 && fwd < n / 2 && toGate > 0 && toGate <= fwd;
  car.samplePrev = aNew;
  if (crossed && car.nextGate < track.gates.length * car.lap + 1) {
    car.nextGate++;
  }
  // Start/finish crossing: sample wrapped past 0 while past the last gate.
  const wrapped = car.sampleHint < 40 && prevProgress > track.totalLength * car.lap - 200;
  if (wrapped && car.nextGate >= track.gates.length) {
    const lapMs = world.raceMs - car.lapStart;
    car.lastLapMs = lapMs;
    if (!car.bestLapMs || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lap++;
    car.nextGate = 1;
    car.lapStart = world.raceMs;
    if (car.isPlayer) {
      if (car.lap > CONFIG.laps) {
        car.finished = true;
        car.finishTime = world.raceMs;
      }
    } else if (car.lap > CONFIG.laps) {
      car.finished = true;
      car.finishTime = world.raceMs;
    }
  }
  // Wrong way: the car's heading opposes the track direction at speed.
  const headDiff = Math.abs(wrapAngle(car.angle - track.headings[car.sampleHint]));
  car.wrongWay = headDiff > 2.2 && Math.abs(car.speed) > 60;
}

export function startRace(world) {
  world.phase = PHASE.COUNTDOWN;
  world.countdownMs = CONFIG.countdownMs;
  world.raceMs = 0;
  for (const car of world.cars) {
    car.lapStart = 0;
    car.lap = 1;
    car.nextGate = 1;
    car.speed = 0;
    car.progress = 0;
    car.rawPrev = undefined;
    car.samplePrev = undefined;
  }
}

export function stepWorld(world, input, dt, audio) {
  const dtMs = dt * 1000;
  if (world.phase === PHASE.COUNTDOWN) {
    const before = Math.ceil(world.countdownMs / 1000);
    world.countdownMs -= dtMs;
    const after = Math.ceil(Math.max(0, world.countdownMs) / 1000);
    if (after !== before && world.countdownMs > 0 && audio) audio.countTick(false);
    if (world.countdownMs <= 0) {
      world.phase = PHASE.RACING;
      world.raceMs = 0;
      if (audio) audio.countTick(true);
      world.flash = 'GO!';
      world.flashMs = 900;
    }
    return;
  }
  if (world.phase !== PHASE.RACING) return;

  world.raceMs += dtMs;
  for (const car of world.cars) {
    if (!car.finished) stepCar(world, car, input, dt, car.isPlayer);
  }
  // Fade marks and dust.
  for (const m of world.skidMarks) m.life -= dt * 0.25;
  world.skidMarks = world.skidMarks.filter((m) => m.life > 0);
  for (const d of world.dust) d.life -= dt * 0.8;
  world.dust = world.dust.filter((d) => d.life > 0);
  if (world.flashMs > 0) world.flashMs -= dtMs;

  const p = world.player;
  if (p.finished && world.phase === PHASE.RACING) {
    world.phase = PHASE.FINISHED;
    world.player.totalMs = p.finishTime;
    if (audio) audio.finish(positionOf(world, p) === 1);
  }
  if (audio) audio.setEngine(Math.abs(p.speed) / CONFIG.maxSpeed, world.phase === PHASE.RACING);
}

export function positionOf(world, car) {
  const ordered = [...world.cars].sort((a, b) => b.progress - a.progress);
  return ordered.indexOf(car) + 1;
}

export function formatMs(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const mm = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

export function kmh(speedPx) {
  return Math.round(Math.abs(speedPx) * 0.55);
}

export { CAR_LENGTH, CAR_WIDTH };
