// Car physics: one car, one job. A car is a point with a heading and a speed; steering
// turns the heading faster the slower you go, the tyres grip sideways except when you
// brake late into a corner (then the car drifts, lays skid marks and smokes), and
// grass drags you down. All four cars — player and rivals — run through this file.
import { TRACK_HALF_WIDTH } from './config.js';
import { nearestOnTrack } from './track.js';

export const CAR_LENGTH = 46;
export const CAR_WIDTH = 24;

/** Fresh car state at a grid slot behind the start line. */
export function makeCar(spec, track, slot, lapS) {
  const back = 55 + slot * 58;
  const side = slot % 2 === 0 ? -30 : 30;
  const p = pointAtStart(track, back, side);
  return {
    id: spec.id,
    name: spec.name,
    body: spec.body,
    trim: spec.trim,
    shape: spec.shape,
    topSpeed: spec.topSpeed,
    accel: spec.accel,
    grip: spec.grip,
    steerRate: spec.steer,
    skill: spec.skill ?? 1,
    x: p.x,
    y: p.y,
    angle: p.angle,
    speed: 0,
    drift: 0,
    offTrack: false,
    onBoost: false,
    lap: 1,
    lapStart: 0,
    lastLapMs: null,
    bestLapMs: null,
    totalMs: 0,
    progress: 0,
    finished: false,
    finishMs: null,
    nextCheckpoint: 0,
    lapS,
    boostUntil: 0,
    smoke: 0,
  };
}

function pointAtStart(track, back, side) {
  const s = track.length - back;
  const p = { x: 0, y: 0, angle: 0 };
  const a = track.points[0];
  const b = track.points[1];
  const baseAngle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  // Walk back along the centreline from the start line.
  let remaining = back;
  let i = 0;
  let cx = a[0];
  let cy = a[1];
  while (remaining > 0) {
    const prev = track.points[(i - 1 + track.count) % track.count];
    const seg = Math.hypot(cx - prev[0], cy - prev[1]);
    if (seg >= remaining) {
      const t = remaining / seg;
      cx = cx + (prev[0] - cx) * t;
      cy = cy + (prev[1] - cy) * t;
      remaining = 0;
    } else {
      remaining -= seg;
      cx = prev[0];
      cy = prev[1];
      i -= 1;
    }
  }
  const nx = Math.cos(baseAngle + Math.PI / 2);
  const ny = Math.sin(baseAngle + Math.PI / 2);
  p.x = cx + nx * side;
  p.y = cy + ny * side;
  p.angle = baseAngle;
  return p;
}

/**
 * Advance one car one step. `drive` is { throttle: 0..1, brake: 0..1, steer: -1..1 }
 * (steer positive = left). Returns events the world cares about: whether the car
 * is drifting, off the asphalt, or on a boost pad.
 */
export function stepCar(car, drive, dt, track, boostPads, nowMs) {
  const near = nearestOnTrack(track, car.x, car.y);
  car.offTrack = near.dist > TRACK_HALF_WIDTH + 4;
  const surfaceGrip = car.offTrack ? 0.45 : 1;
  const top = (car.offTrack ? Math.min(car.topSpeed, 250) : car.topSpeed)
    * (nowMs < car.boostUntil ? 1.18 : 1);
  const target = drive.throttle * top;
  if (drive.throttle > 0) {
    car.speed += car.accel * drive.throttle * dt * (car.speed < 0 ? 1.6 : 1);
  }
  if (drive.brake > 0) car.speed -= 620 * drive.brake * dt;
  // Drag + rolling resistance pull toward the throttle target.
  car.speed += (target - car.speed) * 0.55 * dt;
  if (drive.throttle <= 0 && drive.brake <= 0) car.speed -= car.speed * 0.9 * dt;
  if (car.speed < 0) car.speed = Math.max(car.speed, -120);
  if (car.speed > top) car.speed = Math.max(top, car.speed - 500 * dt);

  // Steering bites less at speed; grip decides how much of the turn becomes drift.
  const speedFactor = 1 / (1 + Math.abs(car.speed) / 320);
  const steerAngle = drive.steer * car.steerRate * speedFactor * dt;
  car.angle += steerAngle * Math.sign(car.speed || 1);
  const wantDrift = Math.abs(drive.steer) > 0.55 && Math.abs(car.speed) > 300 && drive.brake > 0.2;
  const driftTarget = wantDrift ? Math.min(1, (Math.abs(car.speed) - 300) / 260) : 0;
  car.drift += (driftTarget - car.drift) * Math.min(1, dt * (wantDrift ? 6 : 3));
  // Drift scrubs speed and slides the car sideways, away from the turn.
  const slide = car.drift * 0.35;
  const moveAngle = car.angle + (drive.steer >= 0 ? -slide : slide) * 0.5;
  car.x += Math.cos(moveAngle) * car.speed * dt;
  car.y += Math.sin(moveAngle) * car.speed * dt;
  if (car.drift > 0.45) car.speed -= car.drift * 60 * dt;

  // Boost pads on the start straight.
  car.onBoost = false;
  for (const pad of boostPads) {
    const d = Math.hypot(car.x - pad.x, car.y - pad.y);
    if (d < pad.r && car.speed > 60) {
      car.onBoost = true;
      car.boostUntil = nowMs + 1400;
      car.speed = Math.min(car.speed + 130 * dt * 60 * 0.016, car.topSpeed * 1.18);
      break;
    }
  }
  void surfaceGrip;
  return { drifting: car.drift > 0.4, offTrack: car.offTrack, boosted: car.onBoost };
}

/** Push two overlapping cars apart and trade a little speed, so the field can rub. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_LENGTH * 0.82;
  if (d >= min || d === 0) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.985;
  b.speed = avg * 0.985;
}
