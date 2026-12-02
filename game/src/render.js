// Canvas rendering: sunset coast, track ribbon, cars, particles, HUD,
// minimap and the menu / countdown / finish overlays. All art is drawn in
// code; no images are loaded.
import { CONFIG, PALETTE, CAR_LENGTH, CAR_WIDTH } from './config.js';
import { PHASE, positionOf, formatMs, kmh } from './world.js';
import { mulberry32, range } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function buildDecor(track) {
  const rng = mulberry32(20261202);
  const palms = [];
  const rocks = [];
  const tires = [];
  // Scatter palms and rocks outside the track; tire stacks guard the two
  // tightest corners (samples near the hairpin and the S-curves).
  for (let i = 0; i < 90; i++) {
    const x = range(rng, 40, CONFIG.worldWidth - 40);
    const y = range(rng, 40, CONFIG.worldHeight - 40);
    let minD = Infinity;
    for (let s = 0; s < track.samples.length; s += 6) {
      const dx = track.samples[s][0] - x;
      const dy = track.samples[s][1] - y;
      const d = dx * dx + dy * dy;
      if (d < minD) minD = d;
    }
    const dist = Math.sqrt(minD);
    if (dist < CONFIG.trackHalfWidth + 46) continue;
    if (rng() < 0.62) palms.push({ x, y, s: range(rng, 0.8, 1.3), lean: range(rng, -0.4, 0.4) });
    else rocks.push({ x, y, r: range(rng, 6, 16) });
  }
  for (const idx of [300, 330, 360, 470, 500, 640, 660]) {
    const s = track.samples[idx % track.samples.length];
    const h = track.headings[idx % track.samples.length];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const side = idx % 2 === 0 ? 1 : -1;
    tires.push({
      x: s[0] + nx * (CONFIG.trackHalfWidth + 26) * side,
      y: s[1] + ny * (CONFIG.trackHalfWidth + 26) * side,
    });
  }
  return { palms, rocks, tires };
}

function drawPalm(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.lean);
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4 * p.s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -18 * p.s);
  ctx.stroke();
  ctx.strokeStyle = '#2f7d32';
  ctx.lineWidth = 3 * p.s;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, -18 * p.s);
    ctx.quadraticCurveTo(Math.cos(a) * 12 * p.s, -18 * p.s - Math.sin(a) * 4 * p.s, Math.cos(a) * 18 * p.s, -14 * p.s - Math.sin(a) * 10 * p.s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundRect(ctx, -CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 3, CAR_LENGTH, CAR_WIDTH, 6);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color.body;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 6);
  ctx.fill();
  ctx.fillStyle = car.color.dark;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, 10, CAR_WIDTH, 5);
  ctx.fill();
  // Cockpit + windshield.
  ctx.fillStyle = '#101826';
  roundRect(ctx, -6, -8, 16, 16, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  roundRect(ctx, 8, -7, 5, 14, 2);
  ctx.fill();
  // Racing stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-CAR_LENGTH / 2 + 12, -2, CAR_LENGTH - 22, 4);
  // Headlights.
  ctx.fillStyle = '#fff7c0';
  ctx.fillRect(CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2 + 2, 3, 4);
  ctx.fillRect(CAR_LENGTH / 2 - 3, CAR_WIDTH / 2 - 6, 3, 4);
  // Number on the side.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.color.name[0], -16, 0);
  ctx.restore();
}

function drawCheckeredLine(ctx, track) {
  const s = track.samples[0];
  const h = track.headings[0];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  const half = CONFIG.trackHalfWidth;
  const cells = 10;
  const cell = (half * 2) / cells;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? PALETTE.checkeredA : PALETTE.checkeredB;
      const cx = s[0] + nx * (-half + i * cell);
      const cy = s[1] + ny * (-half + i * cell);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h);
      ctx.fillRect(-4 + j * 8, -cell / 2, 8, cell);
      ctx.restore();
    }
  }
  // Start gantry: two posts and a banner across the straight.
  ctx.save();
  ctx.translate(s[0], s[1]);
  ctx.rotate(h);
  ctx.fillStyle = '#20242c';
  ctx.fillRect(-6, -half - 14, 12, 14);
  ctx.fillRect(-6, half, 12, 14);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(-10, -half - 14, 20, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBER COAST GP', 0, -half - 9);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let decor = null;
  let camX = 0;
  let camY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function drawWorld(world, view) {
    const { track } = world;
    if (!decor) decor = buildDecor(track);
    const p = world.player;
    // Camera follows the player, clamped to the world.
    const tx = Math.max(view.w / 2 - 80, Math.min(CONFIG.worldWidth - view.w / 2 + 80, p.x));
    const ty = Math.max(view.h / 2 - 80, Math.min(CONFIG.worldHeight - view.h / 2 + 80, p.y));
    camX += (tx - camX) * 0.12;
    camY += (ty - camY) * 0.12;
    const ox = view.w / 2 - camX;
    const oy = view.h / 2 - camY;

    // Ground: grass base, then sand on the south-east coast and sea beyond.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.save();
    ctx.translate(ox, oy);
    const seaGrad = ctx.createLinearGradient(0, 0, CONFIG.worldWidth, CONFIG.worldHeight);
    seaGrad.addColorStop(0, PALETTE.seaLight);
    seaGrad.addColorStop(0.5, PALETTE.sea);
    seaGrad.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(-200, CONFIG.worldHeight - 420, CONFIG.worldWidth + 400, 620);
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(-200, CONFIG.worldHeight - 470, CONFIG.worldWidth + 400, 60);
    // Cliff band on the north edge.
    ctx.fillStyle = PALETTE.cliff;
    ctx.fillRect(-200, -200, CONFIG.worldWidth + 400, 130);
    ctx.fillStyle = PALETTE.grassDark;
    ctx.fillRect(-200, -70, CONFIG.worldWidth + 400, 30);

    // Track ribbon: shoulder, asphalt, centre dashes.
    const path = new Path2D();
    track.samples.forEach((s, i) => {
      if (i === 0) path.moveTo(s[0], s[1]);
      else path.lineTo(s[0], s[1]);
    });
    path.closePath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.sandDark;
    ctx.lineWidth = (CONFIG.trackHalfWidth + CONFIG.shoulderWidth) * 2;
    ctx.stroke(path);
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = CONFIG.trackHalfWidth * 2;
    ctx.stroke(path);
    // Curbs: red/white dashes along both edges.
    ctx.setLineDash([26, 26]);
    ctx.strokeStyle = PALETTE.curbRed;
    ctx.lineWidth = 5;
    ctx.stroke(path);
    ctx.setLineDash([26, 26]);
    ctx.lineDashOffset = 26;
    ctx.strokeStyle = PALETTE.curbWhite;
    ctx.stroke(path);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    // Centre line.
    ctx.setLineDash([18, 30]);
    ctx.strokeStyle = PALETTE.lineWhite;
    ctx.lineWidth = 3;
    ctx.stroke(path);
    ctx.setLineDash([]);

    drawCheckeredLine(ctx, track);

    // Decorations.
    for (const r of decor.rocks) {
      ctx.fillStyle = '#7d7468';
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const t of decor.tires) {
      ctx.fillStyle = '#15181d';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2c313a';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const palm of decor.palms) drawPalm(ctx, palm);

    // Skid marks and dust.
    for (const m of world.skidMarks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, m.life * 0.5);
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = '#1c1e22';
      ctx.fillRect(-14, -9, 28, 3);
      ctx.fillRect(-14, 6, 28, 3);
      ctx.restore();
    }
    for (const d of world.dust) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.life * 0.45);
      ctx.fillStyle = '#d9c49a';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Cars, sorted so the player draws last (on top).
    const ordered = [...world.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
    for (const car of ordered) drawCar(ctx, car);

    // Off-screen arrow pointing to the next gate when it is far away.
    ctx.restore();
    return { ox, oy };
  }

  function drawHud(world, view) {
    const p = world.player;
    const pos = positionOf(world, p);
    ctx.textBaseline = 'alphabetic';
    // Top bar.
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, 10, 10, 400, 64, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.textAlign = 'left';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`LAP ${Math.min(p.lap, CONFIG.laps)}/${CONFIG.laps}`, 24, 38);
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = pos === 1 ? PALETTE.hudAccent : PALETTE.hudText;
    ctx.fillText(`P${pos}/4`, 150, 37);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '15px sans-serif';
    ctx.fillText(`TIME ${formatMs(world.raceMs)}`, 210, 36);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '13px sans-serif';
    ctx.fillText(`BEST ${formatMs(p.bestLapMs)}   LAST ${formatMs(p.lastLapMs)}`, 24, 60);

    // Speed readout, bottom right.
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, view.w - 190, view.h - 84, 180, 74, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(kmh(p.speed)), view.w - 40, view.h - 34);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '13px sans-serif';
    ctx.fillText('km/h', view.w - 20, view.h - 34);

    // Minimap, bottom left.
    const mw = 190;
    const mh = 110;
    const mx = 14;
    const my = view.h - mh - 14;
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, mx, my, mw, mh, 10);
    ctx.fill();
    const sx = mw / CONFIG.worldWidth;
    const sy = mh / CONFIG.worldHeight;
    ctx.save();
    ctx.translate(mx, my);
    ctx.beginPath();
    world.track.samples.forEach((s, i) => {
      if (i === 0) ctx.moveTo(s[0] * sx, s[1] * sy);
      else ctx.lineTo(s[0] * sx, s[1] * sy);
    });
    ctx.closePath();
    ctx.strokeStyle = '#e8e4d8';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const car of world.cars) {
      ctx.fillStyle = car.color.body;
      ctx.beginPath();
      ctx.arc(car.x * sx, car.y * sy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Wrong way warning.
    if (p.wrongWay && world.phase === PHASE.RACING) {
      ctx.fillStyle = '#ff3b30';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WRONG WAY', view.w / 2, 120);
    }
    // Flash message (GO!).
    if (world.flashMs > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, world.flashMs / 400);
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.flash, view.w / 2, view.h / 2 - 40);
      ctx.restore();
    }
  }

  function overlay(view, title, lines, buttons) {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.62)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb02e';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(title, view.w / 2, view.h / 2 - 90);
    ctx.fillStyle = '#ffffff';
    ctx.font = '19px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, view.w / 2, view.h / 2 - 44 + i * 28));
    const drawn = [];
    buttons.forEach((b, i) => {
      const bw = 240;
      const bh = 52;
      const bx = view.w / 2 - bw / 2;
      const by = view.h / 2 + 30 + i * 66;
      ctx.fillStyle = i === 0 ? '#ff5a1f' : 'rgba(255,255,255,0.16)';
      roundRect(ctx, bx, by, bw, bh, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(b.label, view.w / 2, by + 33);
      drawn.push({ ...b, x: bx, y: by, w: bw, h: bh });
    });
    return drawn;
  }

  return {
    resize,
    render(world, view) {
      ctx.clearRect(0, 0, view.w, view.h);
      // Sunset sky wash behind everything (visible at the world edges).
      const sky = ctx.createLinearGradient(0, 0, view.w, view.h);
      sky.addColorStop(0, '#2b1a4e');
      sky.addColorStop(0.55, '#7a2d5e');
      sky.addColorStop(1, '#ff7a2f');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, view.w, view.h);
      drawWorld(world, view);
      drawHud(world, view);
      let buttons = [];
      if (world.phase === PHASE.MENU) {
        buttons = overlay(
          view,
          'EMBER COAST GP',
          [
            'Three laps around a sunset coastal circuit. Beat the three rivals.',
            'Arrows / WASD to drive  ·  P pause  ·  M mute  ·  R restart',
            'First across the line after lap 3 wins the Grand Prix.',
          ],
          [{ id: 'start', label: 'START RACE' }],
        );
      } else if (world.phase === PHASE.COUNTDOWN) {
        const n = Math.ceil(world.countdownMs / 1000);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 110px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(Math.max(1, n)), view.w / 2, view.h / 2 + 20);
        ctx.font = '20px sans-serif';
        ctx.fillStyle = '#ffe9c9';
        ctx.fillText('Get ready…', view.w / 2, view.h / 2 + 60);
      } else if (world.phase === PHASE.FINISHED) {
        const pos = positionOf(world, world.player);
        const win = pos === 1;
        buttons = overlay(
          view,
          win ? 'YOU WIN THE GRAND PRIX!' : `FINISHED — P${pos}/4`,
          [
            `Total time ${formatMs(world.player.finishTime)}   Best lap ${formatMs(world.player.bestLapMs)}`,
            win ? 'The Ember Coast crown is yours.' : 'The rivals were quicker this time. Go again.',
            'Press R or click below to race again.',
          ],
          [{ id: 'again', label: 'RACE AGAIN' }],
        );
      }
      return buttons;
    },
  };
}
