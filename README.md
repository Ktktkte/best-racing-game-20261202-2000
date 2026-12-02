# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Ktktkte/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Ktktkte/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

EMBER COAST GP — an original top-down 2D circuit racer on plain Canvas 2D
(no framework, no network, all art and sound made in code). Three laps
around a sunset coastal circuit — sea on one side, cliffs and palms on the
other — against three AI rivals. A recognisable loop with a hairpin,
S-curves and a long start straight; a lap counter, live position, race
clock, best/last lap times, a speed readout, a minimap and a checkered
start/finish gantry that means something: cross it after lap 3 to win.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in a desktop browser and click START RACE
```

Or hand it in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Play

- **Arrows / WASD** drive — up accelerates, down brakes/reverses, left/right steer
- **Mouse** clicks the START RACE / RACE AGAIN buttons
- **P** pause, **M** mute, **R** restart
- Grass and sand slow you down; walls bleed speed. Hit every checkpoint
  gate in order or the lap does not count. Wrong-way driving flashes a warning.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with `buildDossier`.
- `game/src/` — the game, one job per module: `config.js` (tuning, palette
  and the track control points), `random.js` (seeded RNG — a seed replays
  a run exactly), `input.js` (keyboard + mouse), `audio.js` (all sound
  synthesized with WebAudio), `track.js` (Catmull-Rom centreline, gates,
  progress), `world.js` (the single state store: physics, AI drivers,
  laps, positions), `render.js` (canvas drawing, HUD, minimap, overlays),
  `shots.js` (staged screenshot scenes), `main.js` (boot and the
  fixed-step 60 Hz loop).
- `screenshots/` — staged with the game's own `?shot=` scenes.
- `vendor/makefun-game.ts` — the kit's dossier library, unmodified.

The simulation steps at a fixed 60 Hz from one seeded state store, so a
seed plus an input script replays a run exactly. Sound is synthesized;
nothing is loaded over the network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=md2m7pb0&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
