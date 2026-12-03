// Race state: the world owns the track, the four cars, the lap logic, the clock and
// the skid marks. Laps only count when a car crosses the start line having passed
// every checkpoint in order, so cutting a corner can never steal a lap.
import { CHECKPOINTS, RACE_LAPS, RIVALS, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, STEP } from './config.js';
import { makeCar, separateCars, stepCar } from './cars.js';
import { aiDrive } from './ai.js';
import { buildBoostPads, buildScenery, buildTrack, nearestOnTrack } from './track.js';
import { makeRng } from './random.js';

export const EVENT_FINISH = 1;

export function createWorld(seed, playerChoice) {
  const track = buildTrack();
  const boostPads = buildBoostPads(track);
  const scenery = buildScenery(track, seed);
  const rng = makeRng(seed * 7919 + 13);
  const specs = [playerChoice, ...RIVALS];
  const cars = specs.map((spec, i) => makeCar(spec, track, i, 0));
  // Stagger the grid: player at the back, rivals ahead, so there is a race to win.
  cars[0].lapS = 0;
  const world = {
    seed,
    track,
    boostPads,
    scenery,
    rng,
    cars,
    player: cars[0],
    screen: SCREEN_TITLE,
    countdownMs: 3000,
    raceMs: 0,
    finishedCount: 0,
    results: [],
    skids: [],
    smoke: [],
    messages: [],
    muted: false,
    lapFlashMs: 0,
    lastLapFlash: '',
  };
  return world;
}

/** Reset the world for a fresh race with the same seed and car choice. */
export function resetWorld(world, playerChoice) {
  const fresh = createWorld(world.seed, playerChoice);
  Object.keys(world).forEach((k) => delete world[k]);
  Object.assign(world, fresh);
}

/** Progress along the race: lap distance + distance along the current lap. */
export function raceProgress(car, track) {
  const near = nearestOnTrack(track, car.x, car.y);
  const lapBase = (car.lap - 1) * track.length;
  let s = near.s;
  // Cars just behind the line at the start of lap 1 read near the end of the loop.
  if (car.lap === 1 && s > track.length * 0.8) s -= track.length;
  return lapBase + s;
}

/** Current running order, best first: finished cars by finish time, the rest by race progress. */
export function runningOrder(world) {
  return world.cars.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return raceProgress(b, world.track) - raceProgress(a, world.track);
  });
}

export function playerPosition(world) {
  return runningOrder(world).indexOf(world.player) + 1;
}

function formatMs(ms) {
  if (ms == null) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const rem = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
}

export { formatMs };

/**
 * Step the race one fixed step. `drive` is the player's input; rivals drive
 * themselves. Returns EVENT_FINISH when the player crosses the line for the last lap.
 */
export function stepWorld(world, drive, dt) {
  if (world.screen === SCREEN_COUNTDOWN) {
    world.countdownMs -= dt * 1000;
    if (world.countdownMs <= 0) {
      world.screen = SCREEN_RACE;
      world.raceMs = 0;
      for (const car of world.cars) car.lapStart = 0;
    }
    return 0;
  }
  if (world.screen !== SCREEN_RACE) return 0;
  world.raceMs += dt * 1000;
  const playerProg = raceProgress(world.player, world.track);

  for (const car of world.cars) {
    if (car.finished) continue;
    const input = car === world.player
      ? drive
      : aiDrive(car, world.track, raceProgress(car, world.track) - playerProg);
    const before = { x: car.x, y: car.y, angle: car.angle, speed: car.speed };
    const events = stepCar(car, input, dt, world.track, world.boostPads, world.raceMs);
    if (events.drifting) laySkid(world, before, car);
    if (events.drifting && world.rng() < 0.5) {
      world.smoke.push({ x: car.x, y: car.y, r: 6 + world.rng() * 8, life: 0.7, max: 0.7 });
    }
    if (events.offTrack && world.rng() < 0.25) {
      world.smoke.push({ x: car.x, y: car.y, r: 5 + world.rng() * 6, life: 0.5, max: 0.5, dust: true });
    }
    updateLap(car, world);
    car.totalMs = world.raceMs;
  }
  // The field can rub: resolve overlaps pairwise.
  for (let i = 0; i < world.cars.length; i += 1) {
    for (let j = i + 1; j < world.cars.length; j += 1) {
      separateCars(world.cars[i], world.cars[j]);
    }
  }
  // Age particles and skid marks.
  for (const p of world.smoke) p.life -= dt;
  world.smoke = world.smoke.filter((p) => p.life > 0);
  for (const s of world.skids) s.life -= dt * 0.12;
  world.skids = world.skids.filter((s) => s.life > 0);
  if (world.skids.length > 900) world.skids.splice(0, world.skids.length - 900);
  if (world.lapFlashMs > 0) world.lapFlashMs -= dt * 1000;

  // The results go up once every car has finished — or 45 s after the player
  // finished, when the stragglers are scored on the time they were given.
  if (world.player.finished && world.screen === SCREEN_RACE) {
    if (world.finishedCount >= world.cars.length) {
      world.screen = SCREEN_RESULTS;
      return EVENT_FINISH;
    }
    if (world.raceMs - world.player.finishMs > 45000) {
      for (const car of world.cars) {
        if (!car.finished) {
          car.finished = true;
          car.finishMs = world.raceMs;
          world.results.push({ name: car.name, ms: car.finishMs, bestLapMs: car.bestLapMs, isPlayer: car === world.player });
        }
      }
      world.screen = SCREEN_RESULTS;
      return EVENT_FINISH;
    }
  }
  return 0;
}

function laySkid(world, before, car) {
  const rear = 16;
  const bx = before.x - Math.cos(before.angle) * rear;
  const by = before.y - Math.sin(before.angle) * rear;
  const ax = car.x - Math.cos(car.angle) * rear;
  const ay = car.y - Math.sin(car.angle) * rear;
  world.skids.push({ x1: bx, y1: by, x2: ax, y2: ay, life: 1 });
}

/** Checkpoints, then the line: a lap counts only in order, never by cutting. */
function updateLap(car, world) {
  const near = nearestOnTrack(world.track, car.x, car.y);
  const seg = near.s / world.track.length;
  const checkpoint = Math.floor(seg * CHECKPOINTS) % CHECKPOINTS;
  const expected = car.nextCheckpoint % CHECKPOINTS;
  if (checkpoint === expected) car.nextCheckpoint += 1;
  const crossedLine = near.s < 240 && car._prevS != null && car._prevS > world.track.length - 240;
  car._prevS = near.s;
  if (!crossedLine || car.nextCheckpoint < CHECKPOINTS) return;
  const lapMs = world.raceMs - car.lapStart;
  car.lapStart = world.raceMs;
  car.lastLapMs = lapMs;
  if (car.bestLapMs == null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
  car.nextCheckpoint = 0;
  car.lap += 1;
  if (car === world.player) {
    world.lapFlashMs = 1600;
    world.lastLapFlash = car.lap > RACE_LAPS ? 'FINISH!' : `LAP ${Math.min(car.lap, RACE_LAPS)}/${RACE_LAPS}`;
  }
  if (car.lap > RACE_LAPS && !car.finished) {
    car.finished = true;
    car.finishMs = world.raceMs;
    world.finishedCount += 1;
    world.results.push({ name: car.name, ms: car.finishMs, bestLapMs: car.bestLapMs, isPlayer: car === world.player });
  }
}

/** Snapshot for the debug handle and the screenshot driver. */
export function snapshot(world) {
  return {
    screen: world.screen,
    lap: world.player.lap,
    position: playerPosition(world),
    speedKmh: Math.round(Math.abs(world.player.speed) * 0.31),
    raceMs: world.raceMs,
    finished: world.player.finished,
    results: world.results.map((r) => ({ name: r.name, ms: r.ms })),
  };
}
