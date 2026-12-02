// Staged screenshot scenes. `?shot=start|hairpin|finish` puts the world in
// a fixed, deterministic pose and freezes it, so a screenshot is a real
// render of the game's own code at a chosen moment. Live play never sets
// these: the parameter is only read on boot.
import { CONFIG } from './config.js';
import { PHASE } from './world.js';
import { pointAtDistance } from './track.js';

function placeCar(world, car, dist, lateral, speed, lap) {
  const at = pointAtDistance(world.track, dist);
  const nx = -Math.sin(at.heading);
  const ny = Math.cos(at.heading);
  car.x = at.x + nx * lateral;
  car.y = at.y + ny * lateral;
  car.angle = at.heading;
  car.speed = speed;
  car.lap = lap || 1;
  car.progress = dist + (car.lap - 1) * world.track.totalLength;
  car.rawPrev = ((dist % world.track.totalLength) + world.track.totalLength) % world.track.totalLength;
  car.sampleHint = at.index;
  car.samplePrev = at.index;
  car.nextGate = Math.floor((dist / world.track.totalLength) * 8) + 1;
  car.lapStart = 0;
}

export function applyShot(world, name) {
  const total = world.track.totalLength;
  const p = world.player;
  const [a1, a2, a3] = world.cars.filter((c) => !c.isPlayer);
  if (name === 'start') {
    // Grid on the start straight, lights just gone: the player (orange)
    // launches from the back of the grid.
    world.phase = PHASE.RACING;
    world.raceMs = 2400;
    placeCar(world, a1, 60, -26, 180, 1);
    placeCar(world, a2, 30, 26, 170, 1);
    placeCar(world, a3, 10, -26, 165, 1);
    placeCar(world, p, -60, 26, 200, 1);
  } else if (name === 'hairpin') {
    // Lap 2, the hairpin: the player dives inside two rivals.
    world.phase = PHASE.RACING;
    world.raceMs = 74200;
    p.bestLapMs = 61234;
    p.lastLapMs = 62480;
    const hairpin = total * 0.46;
    placeCar(world, a1, hairpin + 150, -20, 210, 2);
    placeCar(world, a2, hairpin + 60, 24, 195, 2);
    placeCar(world, p, hairpin - 30, -8, 320, 2);
    placeCar(world, a3, hairpin - 190, 20, 240, 2);
    // A few skid marks through the corner for life.
    for (let i = 0; i < 14; i++) {
      const at = pointAtDistance(world.track, hairpin - 120 + i * 14);
      world.skidMarks.push({ x: at.x, y: at.y, angle: at.heading, life: 0.9 });
    }
  } else if (name === 'finish') {
    // Final straight, lap 3: the player crosses the line to win.
    world.phase = PHASE.RACING;
    world.raceMs = 184500;
    p.bestLapMs = 59880;
    p.lastLapMs = 60120;
    placeCar(world, a1, total - 190, -24, 380, 3);
    placeCar(world, a2, total - 260, 24, 375, 3);
    placeCar(world, p, total - 40, 0, 430, 3);
    placeCar(world, a3, total - 420, -20, 360, 3);
  } else {
    return false;
  }
  // Freeze the staged pose: screenshots must be stable.
  world.staged = name;
  return true;
}
