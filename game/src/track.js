// The Copperline circuit: a closed Catmull-Rom loop through control points, sampled
// into a dense centreline. The track has a shape you remember — a long start straight,
// a tight hairpin, a fast S-bend, a sweeping bowl and a late chicane — and every
// question the race asks (where am I, how sharp is the next corner, am I off the
// asphalt) is answered from this one sampled line.
import { TRACK_HALF_WIDTH } from './config.js';
import { makeRng, range } from './random.js';

// Control points of the loop, clockwise. The start/finish straight is the bottom edge
// (y ~ 1750), the hairpin bites at the top-right, the S-bend snakes through the middle.
export const CONTROL_POINTS = [
  [620, 1750], [620, 1150], [700, 700], [1050, 430], [1650, 360],
  [2250, 420], [2680, 640], [2920, 1000], [2830, 1400], [2440, 1620],
  [2050, 1420], [1750, 1620], [1350, 1820], [950, 1930],
];

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled circuit: points, cumulative distance, total length, bounds. */
export function buildTrack() {
  const n = CONTROL_POINTS.length;
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      points.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  const cum = [0];
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[points.length];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return {
    points,
    cum,
    length,
    count: points.length,
    bounds: { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
  };
}

/** Point + tangent at distance `s` along the loop (wraps). */
export function pointAt(track, s) {
  const len = track.length;
  let d = ((s % len) + len) % len;
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid + 1] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, track.count - 1);
  const segLen = track.cum[i + 1] - track.cum[i];
  const t = segLen > 0 ? (d - track.cum[i]) / segLen : 0;
  const a = track.points[i];
  const b = track.points[(i + 1) % track.count];
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const m = Math.hypot(dx, dy) || 1;
  return { x, y, angle: Math.atan2(dy, dx), index: i, t };
}

/**
 * Nearest centreline sample to (x, y): distance along the track, lateral offset
 * (positive = left of travel direction) and straight-line distance to the line.
 * A coarse pass over every 4th sample, then a fine pass around the winner.
 */
export function nearestOnTrack(track, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < track.count; i += 4) {
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -4; k <= 4; k += 1) {
    const i = (best + k + track.count) % track.count;
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const a = track.points[best];
  const b = track.points[(best + 1) % track.count];
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abLen2 = abx * abx + aby * aby || 1;
  let t = ((x - a[0]) * abx + (y - a[1]) * aby) / abLen2;
  t = Math.max(0, Math.min(1, t));
  const cx = a[0] + abx * t;
  const cy = a[1] + aby * t;
  const dist = Math.hypot(x - cx, y - cy);
  const m = Math.hypot(abx, aby) || 1;
  // Lateral sign: cross product of travel direction with (point - centre).
  const lateral = ((x - cx) * (-aby / m) + (y - cy) * (abx / m)) * -1;
  return { s: track.cum[best] + t * Math.sqrt(abLen2), lateral, dist, index: best };
}

/** Signed curvature ahead: average turn rate over the next `look` units of track. */
export function curvatureAhead(track, s, look) {
  const a0 = pointAt(track, s).angle;
  const a1 = pointAt(track, s + look * 0.5).angle;
  const a2 = pointAt(track, s + look).angle;
  let d = (a2 - a0);
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  void a1;
  return d / look;
}

/** Two boost pads on the start straight: crossing one adds a burst of speed. */
export function buildBoostPads(track) {
  return [0.06, 0.10].map((f) => {
    const p = pointAt(track, track.length * f);
    return { x: p.x, y: p.y, angle: p.angle, s: track.length * f, r: 46 };
  });
}

/**
 * Trackside scenery, seeded so it never moves between runs: pine trees kept clear
 * of the asphalt, tyre stacks guarding the hairpin and chicane, and a grandstand
 * beside the start straight. Only positions are stored; render.js draws them.
 */
export function buildScenery(track, seed) {
  const rng = makeRng(seed);
  const trees = [];
  const tyres = [];
  let guard = 0;
  while (trees.length < 90 && guard < 4000) {
    guard += 1;
    const x = track.bounds.minX - 120 + rng() * (track.bounds.width + 240);
    const y = track.bounds.minY - 120 + rng() * (track.bounds.height + 240);
    const near = nearestOnTrack(track, x, y);
    if (near.dist < TRACK_HALF_WIDTH + 55) continue;
    trees.push({ x, y, r: range(rng, 13, 22), shade: range(rng, 0.75, 1) });
  }
  // Tyre stacks: a ring outside the hairpin (top-right) and the chicane (middle).
  for (const f of [0.36, 0.375, 0.39, 0.62, 0.635, 0.65]) {
    const p = pointAt(track, track.length * f);
    const side = f < 0.5 ? 1 : -1;
    const nx = Math.cos(p.angle + Math.PI / 2) * side;
    const ny = Math.sin(p.angle + Math.PI / 2) * side;
    tyres.push({ x: p.x + nx * (TRACK_HALF_WIDTH + 26), y: p.y + ny * (TRACK_HALF_WIDTH + 26) });
  }
  return { trees, tyres, grandstand: { x: 620, y: 1560, w: 420, h: 90 } };
}
