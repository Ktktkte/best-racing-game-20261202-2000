// Boot and the fixed-step 60 Hz loop. Canvas fills the window; the menu,
// pause and finish overlays are clickable with the mouse.
import { CONFIG } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, startRace, stepWorld, PHASE } from './world.js';
import { createRenderer } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const input = createInput();
input.attach(canvas);
const audio = createAudio();
const renderer = createRenderer(canvas);
let view = renderer.resize();
window.addEventListener('resize', () => {
  view = renderer.resize();
});

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '20261202', 10) || 20261202;
const world = createWorld(seedParam);
let paused = false;
let buttons = [];

const shot = params.get('shot');
if (shot) {
  applyShot(world, shot);
}

let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;

function frame(now) {
  const elapsed = Math.min(100, now - last);
  last = now;
  // Pause toggling and restart keys (consumed once per press).
  if (input.pressed('KeyP') && (world.phase === PHASE.RACING || paused)) {
    paused = !paused;
  }
  if (input.pressed('KeyM')) {
    audio.setMuted(!audio.isMuted());
  }
  if (input.pressed('KeyR') && world.phase !== PHASE.MENU) {
    location.reload();
  }
  // Mouse clicks on overlay buttons.
  const click = input.consumeClick();
  if (click) {
    audio.unlock();
    for (const b of buttons) {
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        if (b.id === 'start') {
          audio.unlock();
          startRace(world);
        } else if (b.id === 'again') {
          location.reload();
        }
      }
    }
    // Clicking anywhere on the menu also starts the race.
    if (world.phase === PHASE.MENU && buttons.length === 0) {
      audio.unlock();
      startRace(world);
    }
  }
  if (!paused && !world.staged) {
    acc += elapsed;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      stepWorld(world, input, STEP / 1000, audio);
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
  }
  buttons = renderer.render(world, view);
  if (paused && world.phase === PHASE.RACING) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(8, 12, 24, 0.55)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', view.w / 2, view.h / 2);
    ctx.font = '18px sans-serif';
    ctx.fillText('Press P to resume', view.w / 2, view.h / 2 + 36);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
