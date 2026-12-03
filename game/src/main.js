// Copperline Grand Prix — entry point. Owns the canvas, the fixed-step loop, the
// screen flow (title → countdown → race → results) and the ?shot= scenes the
// screenshots are taken from. The race itself lives in world.js; the drawing in
// render.js; the driving in cars.js and ai.js.
import { CAR_CHOICES, SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, STEP, VIEW } from './config.js';
import { createWorld, resetWorld, snapshot, stepWorld } from './world.js';
import { createInput, takeClicks } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shotName = params.get('shot');
const input = createInput(canvas);
const audio = createAudio();

let choice = CAR_CHOICES[0];
let world = createWorld(seed, choice);
let lastBeep = -1;
let paused = false;
let finishPlayed = false;

let tickCount = 0;
window.__copperline = {
  get snapshot() { return snapshot(world); },
  get screen() { return world.screen; },
  get tickCount() { return tickCount; },
};
window.__shotReady = false;

if (shotName) {
  // Screenshot mode: stage the scene deterministically, draw once, signal ready.
  world.screen = SCREEN_COUNTDOWN;
  stageShot(shotName, world);
  render(ctx, world);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      tick();
      acc -= STEP;
    }
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** One fixed step of input + race, plus the screen-flow keys. */
function tick() {
  tickCount += 1;
  // Edge-triggered actions, drained once per step from the press queue.
  const presses = new Set(input.takePresses());
  // Global keys.
  if (presses.has('KeyM')) {
    world.muted = audio.toggleMute();
  }
  if (presses.has('KeyR')) {
    resetWorld(world, choice);
    world.screen = SCREEN_COUNTDOWN;
    paused = false;
    finishPlayed = false;
    lastBeep = -1;
    return;
  }
  if (presses.has('KeyP') && (world.screen === SCREEN_RACE || world.screen === SCREEN_PAUSED)) {
    paused = !paused;
    world.screen = paused ? SCREEN_PAUSED : SCREEN_RACE;
    return;
  }
  if (paused) return;

  if (world.screen === SCREEN_TITLE) {
    // Car choice: keys 1/2/3 or a click on a card; Enter starts with the pick.
    for (const code of ['Digit1', 'Digit2', 'Digit3']) {
      if (presses.has(code)) {
        choice = CAR_CHOICES[Number(code.slice(-1)) - 1];
        resetWorld(world, choice);
      }
    }
    for (const click of takeClicks(input)) {
      const cards = world.titleCards || [];
      for (const card of cards) {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          choice = CAR_CHOICES[card.index];
          resetWorld(world, choice);
          audio.unlock();
        }
      }
    }
    if (presses.has('Enter')) {
      audio.unlock();
      world.screen = SCREEN_COUNTDOWN;
      lastBeep = 3;
      audio.countdownTick(false);
    }
    return;
  }

  if (world.screen === SCREEN_COUNTDOWN) {
    const n = Math.ceil(world.countdownMs / 1000);
    if (n !== lastBeep && n > 0) {
      lastBeep = n;
      audio.countdownTick(false);
    }
  }

  const drive = input.drive();
  // Space is a handbrake: full brake + hard steer into a drift.
  if (input.pressed('Space')) {
    drive.brake = 1;
    drive.throttle = 0.2;
    if (drive.steer === 0) drive.steer = 1;
  }
  const wasRacing = world.screen === SCREEN_RACE;
  stepWorld(world, drive, STEP);
  if (world.screen === SCREEN_COUNTDOWN && world.countdownMs <= 400 && lastBeep !== 0) {
    lastBeep = 0;
    audio.countdownTick(true);
  }
  if (world.screen === SCREEN_RESULTS && !finishPlayed) {
    finishPlayed = true;
    audio.finishFanfare();
  }
  audio.update(world.player.speed, world.player.drift > 0.4, wasRacing || world.screen === SCREEN_RACE);
}
