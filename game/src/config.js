// Copperline Grand Prix — central tuning numbers, one place for every magic value.
// A top-down 2D circuit racer: 3 laps, 4 cars, keyboard + mouse, offline static files.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const RACE_LAPS = 3;
export const TRACK_HALF_WIDTH = 62;
export const CHECKPOINTS = 8;
// World units are pixels on the circuit map; display speed is cosmetic km/h.
export const KMH_PER_PX_S = 0.31;
export const COUNTDOWN_SECONDS = 3;
// Screen states.
export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';
export const SCREEN_PAUSED = 'paused';

// The three cars the player can pick (keys 1/2/3, or click). Each plays differently:
// the coupe is balanced, the hatch grips and turns but tops out lower, the open-wheeler
// is fastest on the straights but slides wide if you brake late.
export const CAR_CHOICES = [
  {
    id: 'ember-coupe',
    name: 'Ember Coupe',
    body: '#ff7a1a',
    trim: '#7a2d00',
    topSpeed: 660,
    accel: 430,
    grip: 1.0,
    steer: 2.6,
    shape: 'coupe',
    blurb: 'Balanced — quick everywhere, forgiving in the hairpin.',
  },
  {
    id: 'sprig-hatch',
    name: 'Sprig Hatch',
    body: '#17b6a4',
    trim: '#073f39',
    topSpeed: 610,
    accel: 500,
    grip: 1.18,
    steer: 3.0,
    shape: 'hatch',
    blurb: 'Grips hard and darts out of slow corners; lower top speed.',
  },
  {
    id: 'comet-single',
    name: 'Comet Single',
    body: '#8b5cf6',
    trim: '#2e1065',
    topSpeed: 720,
    accel: 380,
    grip: 0.88,
    steer: 2.35,
    shape: 'openwheel',
    blurb: 'Fastest on the straights, but brake early or it slides wide.',
  },
];

// The three rivals, each with its own silhouette, colour and skill.
export const RIVALS = [
  { id: 'rival-fox', name: 'Fox', body: '#e11d48', trim: '#4c0519', topSpeed: 645, accel: 420, grip: 1.0, steer: 2.6, shape: 'coupe', skill: 0.985 },
  { id: 'rival-heron', name: 'Heron', body: '#f5f0e6', trim: '#44403c', topSpeed: 625, accel: 450, grip: 1.08, steer: 2.8, shape: 'hatch', skill: 0.96 },
  { id: 'rival-moth', name: 'Moth', body: '#facc15', trim: '#713f12', topSpeed: 690, accel: 390, grip: 0.92, steer: 2.45, shape: 'openwheel', skill: 0.93 },
];
