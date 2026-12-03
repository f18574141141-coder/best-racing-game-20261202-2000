// Rival driving: each AI car chases a point ahead on the centreline, brakes for the
// corner it can see coming, and eases off when it is pulling away from the player
// (or digs in when it is falling behind), so the field stays close for a whole race.
// The same steering is used to autopilot the player's car in screenshot scenes.
import { curvatureAhead, nearestOnTrack, pointAt } from './track.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Drive input for `car` from the racing line. `rubberBand` is a signed progress gap
 * in world units (positive = this car is ahead of the player): the AI gives a little
 * back when ahead and pushes a little when behind.
 */
export function aiDrive(car, track, rubberBand) {
  const near = nearestOnTrack(track, car.x, car.y);
  const speed = Math.abs(car.speed);
  const look = 90 + speed * 0.55;
  // Aim at the line ahead, pulled back toward the centre when the car has run wide.
  const aim = pointAt(track, near.s + look);
  const lateralPull = Math.max(-1, Math.min(1, -near.lateral / 70));
  const targetAngle = Math.atan2(aim.y - car.y, aim.x - car.x);
  const steerToAim = angleDiff(targetAngle, car.angle);
  let steer = Math.max(-1, Math.min(1, steerToAim * 1.9 + lateralPull * 0.35));
  // Corner speed: the sharper the bend ahead, the earlier the brake.
  const bend = Math.abs(curvatureAhead(track, near.s, look));
  const cornerSpeed = 660 / (1 + bend * 2600);
  const want = Math.min(car.topSpeed * car.skill, cornerSpeed * (1 + car.skill * 0.12));
  const banded = want * (rubberBand > 600 ? 0.94 : rubberBand < -600 ? 1.05 : 1);
  const throttle = speed < banded ? 1 : 0.25;
  const brake = speed > banded * 1.08 ? 0.85 : 0;
  return { throttle, brake, steer };
}

/** Steer the player's car the same way, for deterministic screenshot scenes. */
export function autopilotDrive(car, track) {
  return aiDrive(car, track, 0);
}
