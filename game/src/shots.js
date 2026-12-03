// Screenshot scenes behind ?shot=start|race|drift|finish. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by the same
// autopilot the rivals use, so the frame is what a short race really looks like and
// the same seed always gives the same frame.
import { SCREEN_RACE, SCREEN_RESULTS, STEP } from './config.js';
import { autopilotDrive } from './ai.js';
import { stepWorld } from './world.js';

const SAMPLE = STEP;

/** Step the world forward `seconds` with the autopilot driving the player's car. */
function driveForward(world, seconds, playerDrive) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const drive = playerDrive ? playerDrive(world) : autopilotDrive(world.player, world.track);
    stepWorld(world, drive, SAMPLE);
    if (world.screen === SCREEN_RESULTS) break;
  }
}

/** Run the countdown out, then drive `seconds` of racing. */
function startAndDrive(world, seconds, playerDrive) {
  driveForward(world, 3.2, () => ({ throttle: 0, brake: 0, steer: 0 }));
  driveForward(world, seconds, playerDrive);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: just off the line, the whole grid on the chequered straight, LAP 1/3.
 * race: lap 2, mid-pack through the S-bend, speed on the clock.
 * drift: hard into the hairpin, brake + steer, skid marks and smoke in frame.
 * finish: the player takes the chequered flag and the results go up.
 */
export function stageShot(name, world) {
  if (name === 'race') {
    startAndDrive(world, 46);
    return { screen: SCREEN_RACE };
  }
  if (name === 'drift') {
    // Mid-lap through the S-bend: a late-braking drift, then the autopilot catches
    // the car again, so the frame shows it back on the asphalt with fresh skid
    // marks and smoke behind it.
    startAndDrive(world, 20);
    const driftSteps = Math.round(0.4 / SAMPLE);
    for (let i = 0; i < driftSteps; i += 1) {
      stepWorld(world, { throttle: 0.8, brake: 0.25, steer: 0.8 }, SAMPLE);
    }
    const recoverSteps = Math.round(0.5 / SAMPLE);
    for (let i = 0; i < recoverSteps; i += 1) {
      stepWorld(world, autopilotDrive(world.player, world.track), SAMPLE);
    }
    return { screen: SCREEN_RACE };
  }
  if (name === 'finish') {
    // Autopilot the whole race; the player is on the balanced coupe and the
    // rubber-banding keeps the field close, so this takes ~3 laps of stepping.
    let guard = 0;
    while (world.screen !== SCREEN_RESULTS && guard < 40000) {
      const drive = autopilotDrive(world.player, world.track);
      stepWorld(world, drive, SAMPLE);
      guard += 1;
    }
    return { screen: SCREEN_RESULTS };
  }
  // Default: start — just off the line, the grid still bunched on the chequered
  // straight so the cover shows the finish line and the whole field.
  startAndDrive(world, 0.7);
  return { screen: SCREEN_RACE };
}
