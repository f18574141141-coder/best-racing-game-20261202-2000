# Copperline Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/f18574141141-coder/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/f18574141141-coder/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down circuit racer built for make.fun's
[“Make the best racing game”](https://make.fun/bounty/best-racing-game-20261202-2000)
bounty ($100 in USDC). No libraries, no network, no build step: open `game/index.html`
in a desktop browser (or `node serve.ts`, then http://localhost:8080) and race.

## The race

Three laps of the Copperline circuit — a long start straight with boost pads, a
tight hairpin, a fast S-bend, a sweeping bowl and a late chicane — against three
rivals (Fox, Heron and Moth), each driving a car with its own silhouette and
pace. Brake early for the hairpin, drift it on the handbrake, and the straight
pays you back.

- **Pick a car** (click a card, or press 1/2/3): the Ember Coupe is balanced, the
  Sprig Hatch grips hard out of slow corners, the Comet Single is fastest on the
  straights but slides wide if you brake late.
- **Drive**: W / ↑ accelerate, S / ↓ brake, A D steer, Space handbrake-drift.
  Grass slows you down; the cyan chevrons on the start straight are boost pads.
- **Win**: cross the chequered line after 3 laps. Laps only count if you pass
  every checkpoint in order, so cutting a corner never steals a lap.
- **HUD**: lap counter, race time and best lap, live position (P1/4), a big speed
  readout in km/h, and a minimap with every car on it. P pauses, M mutes, R restarts.
- **Sound** is synthesised in code (engine hum, skid hiss, countdown beeps,
  finish fanfare) — no audio files.

## Files

- `game/index.html` — the page; `game/src/` — the game, one job per file:
  `config.js` (tuning + cars), `track.js` (the circuit), `cars.js` (physics),
  `ai.js` (rival driving), `world.js` (race + lap logic), `render.js` (drawing +
  HUD), `input.js`, `audio.js`, `shots.js` (screenshot scenes), `main.js` (loop).
- `screenshots/` — four real renders of the game's own code: the start, a lap-2
  battle, a hairpin drift, and the finish.
- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` with the vendored make.fun library.
