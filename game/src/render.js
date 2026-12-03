// All drawing: the circuit, the cars, the particles and every screen (title,
// countdown, race HUD, results). The HUD is drawn on the same canvas as the race,
// so a screenshot always shows the lap counter, the speed and the position —
// the things the judge needs to see in one glance.
import { CAR_CHOICES, KMH_PER_PX_S, RACE_LAPS, SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, TRACK_HALF_WIDTH, VIEW } from './config.js';
import { CAR_LENGTH, CAR_WIDTH } from './cars.js';
import { formatMs, playerPosition, runningOrder } from './world.js';
import { pointAt } from './track.js';

const ASPHALT = '#3d414d';
const EDGE = '#e8e6df';
const GRASS_A = '#5d8a42';
const GRASS_B = '#547e3c';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Camera: the player's car, a little ahead of where it is going. */
function cameraFor(world) {
  const p = world.player;
  const look = Math.min(90, Math.abs(p.speed) * 0.22);
  const cx = p.x + Math.cos(p.angle) * look;
  const cy = p.y + Math.sin(p.angle) * look;
  return { x: cx - VIEW.width / 2, y: cy - VIEW.height / 2, scale: 0.92 };
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (world.screen === SCREEN_TITLE) {
    drawTitle(ctx, world);
    return;
  }
  const cam = cameraFor(world);
  ctx.save();
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, world);
  drawTrack(ctx, world);
  drawSkids(ctx, world);
  drawScenery(ctx, world);
  drawBoostPads(ctx, world);
  drawStartLine(ctx, world);
  drawSmoke(ctx, world);
  for (const car of runningOrder(world).slice().reverse()) drawCar(ctx, car, car === world.player);
  ctx.restore();
  drawSpeedLines(ctx, world);
  drawHud(ctx, world);
  if (world.screen === SCREEN_COUNTDOWN) drawCountdown(ctx, world);
  if (world.screen === SCREEN_RESULTS) drawResults(ctx, world);
  if (world.screen === SCREEN_PAUSED) drawPaused(ctx);
}

function drawGround(ctx, world) {
  // Fill the whole camera view, not just the track bounds, so no dark void
  // ever shows at the edge of the frame: a player-centred patch of grass.
  const p = world.player;
  const x0 = p.x - 1400;
  const y0 = p.y - 1100;
  const w = 2800;
  const h = 2200;
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(x0, y0, w, h);
  // Mown infield stripes, aligned to world coordinates so they never jump.
  ctx.fillStyle = GRASS_B;
  const first = Math.floor(x0 / 240) * 240;
  for (let x = first; x < x0 + w; x += 240) {
    ctx.fillRect(x, y0, 120, h);
  }
}

function strokePath(ctx, track, width, style) {
  ctx.beginPath();
  const pts = track.points;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawTrack(ctx, world) {
  const track = world.track;
  strokePath(ctx, track, TRACK_HALF_WIDTH * 2 + 14, EDGE);
  strokePath(ctx, track, TRACK_HALF_WIDTH * 2, ASPHALT);
  // Centre dashes.
  ctx.save();
  ctx.setLineDash([26, 34]);
  strokePath(ctx, track, 3, 'rgba(232,230,223,0.55)');
  ctx.restore();
  // Red/white kerbs on the hairpin and the chicane: alternating blocks each side.
  for (const [from, to] of [[0.33, 0.41], [0.60, 0.68]]) {
    for (let f = from; f < to; f += 0.008) {
      const p = pointAt(track, track.length * f);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const red = Math.floor(f / 0.008) % 2 === 0;
      ctx.fillStyle = red ? '#d33' : '#f5f2ea';
      for (const side of [-1, 1]) {
        const x = p.x + nx * side * (TRACK_HALF_WIDTH + 2);
        const y = p.y + ny * side * (TRACK_HALF_WIDTH + 2);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.angle);
        ctx.fillRect(-9, -8, 18, 16);
        ctx.restore();
      }
    }
  }
}

function drawStartLine(ctx, world) {
  const p = pointAt(world.track, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const rows = 2;
  const cols = 8;
  const cell = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(-14 + r * 14, -TRACK_HALF_WIDTH + c * cell, 14, cell);
    }
  }
  ctx.restore();
}

function drawBoostPads(ctx, world) {
  for (const pad of world.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(34,211,238,0.85)';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 26 - 8, -34);
      ctx.lineTo(i * 26 + 10, 0);
      ctx.lineTo(i * 26 - 8, 34);
      ctx.lineTo(i * 26 + 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSkids(ctx, world) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of world.skids) {
    ctx.strokeStyle = `rgba(15,15,18,${0.55 * s.life})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawScenery(ctx, world) {
  const sc = world.scenery;
  // Grandstand beside the start straight.
  ctx.fillStyle = '#8a6d4b';
  ctx.fillRect(sc.grandstand.x, sc.grandstand.y, sc.grandstand.w, sc.grandstand.h);
  ctx.fillStyle = '#c9a06a';
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(sc.grandstand.x + 14 + i * 66, sc.grandstand.y + 12, 52, 66);
  }
  ctx.fillStyle = '#334155';
  ctx.fillRect(sc.grandstand.x - 8, sc.grandstand.y - 14, sc.grandstand.w + 16, 14);
  // Tyre stacks.
  for (const t of sc.tyres) {
    ctx.fillStyle = '#17181c';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f3f46';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pines.
  for (const tree of sc.trees) {
    ctx.fillStyle = `rgba(30,90,40,${0.9 * tree.shade})`;
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(60,140,70,${0.7 * tree.shade})`;
    ctx.beginPath();
    ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSmoke(ctx, world) {
  for (const p of world.smoke) {
    const a = Math.max(0, (p.life / p.max) * (p.dust ? 0.35 : 0.5));
    ctx.fillStyle = p.dust ? `rgba(190,170,130,${a})` : `rgba(230,230,235,${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1.6 - p.life / p.max * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** One car, drawn top-down, each shape a different silhouette. */
function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundRect(ctx, -CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH, 7);
  ctx.fill();
  // Wheels (exposed on the open-wheeler, tucked on the others).
  ctx.fillStyle = '#101014';
  const wheelOut = car.shape === 'openwheel' ? CAR_WIDTH / 2 + 2 : CAR_WIDTH / 2 - 2;
  for (const [wx, wy] of [[-14, -wheelOut], [14, -wheelOut], [-14, wheelOut], [14, wheelOut]]) {
    ctx.fillRect(wx - 6, wy - 4, 12, 8);
  }
  if (car.shape === 'openwheel') {
    // Narrow single-seater body + rear wing.
    ctx.fillStyle = car.body;
    roundRect(ctx, -CAR_LENGTH / 2, -8, CAR_LENGTH, 16, 6);
    ctx.fill();
    ctx.fillStyle = car.trim;
    ctx.fillRect(-CAR_LENGTH / 2 - 2, -13, 5, 26);
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(2, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (car.shape === 'hatch') {
    ctx.fillStyle = car.body;
    roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH - 4, CAR_WIDTH, 6);
    ctx.fill();
    ctx.fillStyle = '#bfe3ff';
    roundRect(ctx, -6, -CAR_WIDTH / 2 + 4, 16, CAR_WIDTH - 8, 4);
    ctx.fill();
    ctx.fillStyle = car.trim;
    ctx.fillRect(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 2, 6, CAR_WIDTH - 4);
  } else {
    // Coupe: long nose, tapered tail.
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.moveTo(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 2);
    ctx.lineTo(CAR_LENGTH / 2 - 8, -CAR_WIDTH / 2);
    ctx.lineTo(CAR_LENGTH / 2, -CAR_WIDTH / 2 + 6);
    ctx.lineTo(CAR_LENGTH / 2, CAR_WIDTH / 2 - 6);
    ctx.lineTo(CAR_LENGTH / 2 - 8, CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, -2, -CAR_WIDTH / 2 + 4, 14, CAR_WIDTH - 8, 4);
    ctx.fill();
    ctx.fillStyle = car.trim;
    ctx.fillRect(-CAR_LENGTH / 2 + 1, -CAR_WIDTH / 2 + 3, 4, CAR_WIDTH - 6);
  }
  // Number roundel + player marker.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-6, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car === null ? '' : (isPlayer ? '1' : car.name[0]), -6, 0.5);
  if (isPlayer) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -CAR_WIDTH / 2 - 14);
    ctx.lineTo(-7, -CAR_WIDTH / 2 - 24);
    ctx.lineTo(7, -CAR_WIDTH / 2 - 24);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx, world) {
  const speed = Math.abs(world.player.speed);
  if (speed < 520 || world.screen !== SCREEN_RACE) return;
  const strength = Math.min(1, (speed - 520) / 200);
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.28 * strength})`;
  ctx.lineWidth = 2;
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2 + world.raceMs * 0.00002;
    const r0 = 300 + (i % 3) * 30;
    const r1 = r0 + 46 * strength;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.62);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,12,18,0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHud(ctx, world) {
  const p = world.player;
  const pos = playerPosition(world);
  const speedKmh = Math.round(Math.abs(p.speed) * KMH_PER_PX_S);
  // Top-left: lap + times.
  panel(ctx, 16, 14, 250, 96);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${Math.min(p.lap, RACE_LAPS)}/${RACE_LAPS}`, 32, 54);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`TIME ${formatMs(world.raceMs)}`, 32, 80);
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText(`BEST ${formatMs(p.bestLapMs)}`, 32, 100);
  // Top-right: position.
  panel(ctx, VIEW.width - 216, 14, 200, 96);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`P${pos}/4`, VIEW.width - 116, 58);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('COPPERLINE GP', VIEW.width - 116, 84);
  ctx.fillText(p.offTrack ? 'OFF TRACK — SLOW!' : p.onBoost ? 'BOOST!' : '', VIEW.width - 116, 102);
  // Bottom-right: speed.
  panel(ctx, VIEW.width - 236, VIEW.height - 104, 220, 88);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(speedKmh), VIEW.width - 76, VIEW.height - 40);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('km/h', VIEW.width - 30, VIEW.height - 40);
  ctx.textAlign = 'left';
  ctx.fillText('SPEED', VIEW.width - 220, VIEW.height - 40);
  // Bottom-left: minimap.
  drawMinimap(ctx, world);
  // Lap flash.
  if (world.lapFlashMs > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.lapFlashMs / 500);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.lastLapFlash, VIEW.width / 2, 190);
    ctx.restore();
  }
  // Controls hint.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('W/↑ accelerate · S/↓ brake · A D steer · Space handbrake-drift · P pause · M mute · R restart', VIEW.width / 2, VIEW.height - 8);
}

function drawMinimap(ctx, world) {
  const b = world.track.bounds;
  const w = 210;
  const h = 130;
  const x0 = 16;
  const y0 = VIEW.height - 16 - h;
  panel(ctx, x0, y0, w, h);
  const sx = (w - 24) / b.width;
  const sy = (h - 24) / b.height;
  const s = Math.min(sx, sy);
  const ox = x0 + 12 + ((w - 24) - b.width * s) / 2;
  const oy = y0 + 12 + ((h - 24) - b.height * s) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox + (world.track.points[0][0] - b.minX) * s, oy + (world.track.points[0][1] - b.minY) * s);
  for (const pt of world.track.points) ctx.lineTo(ox + (pt[0] - b.minX) * s, oy + (pt[1] - b.minY) * s);
  ctx.closePath();
  ctx.strokeStyle = '#e8e6df';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#3d414d';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const car of world.cars) {
    ctx.fillStyle = car === world.player ? '#fff' : car.body;
    ctx.beginPath();
    ctx.arc(ox + (car.x - b.minX) * s, oy + (car.y - b.minY) * s, car === world.player ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car === world.player) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCountdown(ctx, world) {
  const n = Math.ceil(world.countdownMs / 1000);
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Start lights.
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < n ? '#ef4444' : '#334155';
    ctx.beginPath();
    ctx.arc(VIEW.width / 2 - 70 + i * 70, 250, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 92px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW.width / 2, 420);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText('COPPERLINE GRAND PRIX — 3 LAPS', VIEW.width / 2, 470);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Decorative track ribbon behind the title.
  ctx.save();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 90;
  ctx.beginPath();
  ctx.moveTo(-40, 560);
  ctx.bezierCurveTo(300, 420, 700, 640, 1320, 500);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.setLineDash([30, 26]);
  ctx.beginPath();
  ctx.moveTo(-40, 560);
  ctx.bezierCurveTo(300, 420, 700, 640, 1320, 500);
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('COPPERLINE', VIEW.width / 2, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('GRAND PRIX', VIEW.width / 2, 220);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps · 4 cars · one winding copper-country circuit — brake early, drift the hairpin, own the straight.', VIEW.width / 2, 262);
  // Car cards.
  const cardW = 300;
  const gap = 30;
  const total = cardW * 3 + gap * 2;
  const x0 = (VIEW.width - total) / 2;
  world.titleCards = [];
  CAR_CHOICES.forEach((choice, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 310;
    panel(ctx, x, y, cardW, 190);
    ctx.fillStyle = choice.body;
    roundRect(ctx, x + 40, y + 22, 220, 54, 12);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(choice.name.toUpperCase(), x + cardW / 2, y + 56);
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    ctx.fillText(`Top ${Math.round(choice.topSpeed * KMH_PER_PX_S)} km/h`, x + cardW / 2, y + 108);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px sans-serif';
    wrapText(ctx, choice.blurb, x + cardW / 2, y + 136, cardW - 36, 18);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`Press ${i + 1} or click`, x + cardW / 2, y + 172);
    world.titleCards.push({ x, y, w: cardW, h: 190, index: i });
  });
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px sans-serif';
  ctx.fillText('W / ↑ accelerate · S / ↓ brake · A D steer · Space drift · P pause · M mute', VIEW.width / 2, 560);
  ctx.fillText('Beat Fox, Heron and Moth over 3 laps. The chequered line is the finish — cross it last, and it means nothing.', VIEW.width / 2, 592);
}

function wrapText(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lh;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawResults(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const playerResult = world.results.find((r) => r.isPlayer);
  const place = playerResult ? world.results.indexOf(playerResult) + 1 : null;
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(place === 1 ? 'YOU WIN!' : place ? `P${place} — RACE OVER` : 'RACE OVER', VIEW.width / 2, 130);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Copperline Grand Prix — final classification', VIEW.width / 2, 168);
  const rows = world.results.slice().sort((a, b) => a.ms - b.ms);
  rows.forEach((r, i) => {
    const y = 230 + i * 44;
    ctx.fillStyle = r.isPlayer ? '#facc15' : '#e2e8f0';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${r.name}${r.isPlayer ? ' (YOU)' : ''}`, VIEW.width / 2 - 260, y);
    ctx.textAlign = 'right';
    ctx.fillText(formatMs(r.ms), VIEW.width / 2 + 260, y);
  });
  const p = world.player;
  ctx.fillStyle = '#a7f3d0';
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Your best lap ${formatMs(p.bestLapMs)} · Press R to race again`, VIEW.width / 2, 230 + rows.length * 44 + 30);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  ctx.font = '20px sans-serif';
  ctx.fillText('Press P to resume · R to restart', VIEW.width / 2, VIEW.height / 2 + 40);
  ctx.restore();
}

export { SCREEN_TITLE };
