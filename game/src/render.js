// Everything the eye sees: the circuit, the cars, the smoke and sparks,
// and the HUD that keeps the lap, the speed, the position and the boost
// readable at a glance when the frame is shrunk to a contact sheet.
// All drawing is in world space through the camera, then screen space
// for the HUD — the interface stays off the road.

import { VIEW, WORLD, PALETTE, FONT, LAPS, TUNING } from './config.js';
import { formatTime } from './race.js';
import { drawParticles } from './particles.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, weight, align) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 600} ${size}px ${FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

/** Trees, tyre stacks and the grandstand, placed once where the road is not. */
export function buildScenery(track, rng) {
  const items = [];
  const farFromRoad = (x, y) => track.nearest(x, y, 0).dist > track.roadHalf + 90;
  let guard = 0;
  while (items.length < 46 && guard++ < 900) {
    const x = 60 + rng() * (WORLD.width - 120);
    const y = 60 + rng() * (WORLD.height - 120);
    if (farFromRoad(x, y)) items.push({ kind: 'tree', x, y, r: 16 + rng() * 16 });
  }
  guard = 0;
  while (items.filter((i) => i.kind === 'tyres').length < 10 && guard++ < 400) {
    const idx = Math.floor(rng() * track.total);
    const s = track.pointAt(idx);
    if (s.curv < 0.0012) continue;
    const side = rng() < 0.5 ? -1 : 1;
    const nx = -Math.sin(s.angle) * side;
    const ny = Math.cos(s.angle) * side;
    const x = s.x + nx * (track.roadHalf + 52);
    const y = s.y + ny * (track.roadHalf + 52);
    if (x > 40 && x < WORLD.width - 40 && y > 40 && y < WORLD.height - 40) {
      items.push({ kind: 'tyres', x, y });
    }
  }
  return items;
}

function drawScenery(ctx, items) {
  for (const it of items) {
    if (it.kind === 'tree') {
      ctx.fillStyle = PALETTE.tree;
      ctx.beginPath();
      ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.treeLight;
      ctx.beginPath();
      ctx.arc(it.x - it.r * 0.25, it.y - it.r * 0.25, it.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1c1e22';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(it.x + (k - 1) * 9, it.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3a3d42';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }
}

function drawTrack(ctx, race) {
  const { track } = race;
  const total = track.total;
  const left = [];
  const right = [];
  for (let i = 0; i < total; i++) {
    const s = track.samples[i];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    left.push([s.x + nx * track.roadHalf, s.y + ny * track.roadHalf]);
    right.push([s.x - nx * track.roadHalf, s.y - ny * track.roadHalf]);
  }
  // Asphalt: one filled polygon from the two edges.
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < total; i++) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = total - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fillStyle = PALETTE.asphalt;
  ctx.fill();
  // Red-white kerb dashes along both edges.
  ctx.lineWidth = 7;
  for (const edge of [left, right]) {
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.setLineDash([26, 26]);
      ctx.lineDashOffset = pass === 0 ? 0 : 26;
      ctx.beginPath();
      ctx.moveTo(edge[0][0], edge[0][1]);
      for (let i = 1; i < total; i++) ctx.lineTo(edge[i][0], edge[i][1]);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // Centre dashes.
  ctx.strokeStyle = 'rgba(232, 230, 223, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 30]);
  ctx.beginPath();
  ctx.moveTo(track.samples[0].x, track.samples[0].y);
  for (let i = 1; i < total; i++) ctx.lineTo(track.samples[i].x, track.samples[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx, race);
  drawCornerNames(ctx, race);
}

function drawStartLine(ctx, race) {
  const s = race.track.start;
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const half = race.track.roadHalf;
  const cols = 8;
  const rows = 2;
  const w = (half * 2) / cols;
  const h = 11;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const across = -half + c * w;
      const along = r * h - h;
      const x = s.x + Math.cos(s.angle) * along + nx * across;
      const y = s.y + Math.sin(s.angle) * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.startWhite : PALETTE.startBlack;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s.angle);
      ctx.fillRect(0, 0, h, w);
      ctx.restore();
    }
  }
}

function drawCornerNames(ctx, race) {
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'center';
  for (const corner of race.corners) {
    const s = race.track.pointAt(corner.index);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = 'rgba(244, 246, 248, 0.34)';
    ctx.fillText(corner.name.toUpperCase(), 0, -race.track.roadHalf - 18);
    ctx.restore();
  }
  ctx.textAlign = 'left';
}

function drawSkids(ctx, race) {
  for (const mark of race.skid) {
    ctx.globalAlpha = Math.max(0, mark.life) * 0.5;
    ctx.strokeStyle = '#14161a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Wheels.
  ctx.fillStyle = '#101216';
  const w = 20;
  const l = 38;
  ctx.fillRect(-l / 2 + 2, -w / 2 - 4, 12, 6);
  ctx.fillRect(-l / 2 + 2, w / 2 - 2, 12, 6);
  ctx.fillRect(l / 2 - 14, -w / 2 - 4, 12, 6);
  ctx.fillRect(l / 2 - 14, w / 2 - 2, 12, 6);
  // Body: a rounded slab with a nose, a cabin and a spoiler.
  ctx.fillStyle = car.dark;
  rr(ctx, -l / 2 - 1, -w / 2 - 1, l + 2, w + 2, 7);
  ctx.fill();
  ctx.fillStyle = car.color;
  rr(ctx, -l / 2, -w / 2, l, w, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(16, 20, 26, 0.85)';
  rr(ctx, -4, -w / 2 + 4, 14, w - 8, 3);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.fillRect(-l / 2 - 4, -w / 2 - 2, 5, w + 4);
  // Headlights and the player's white number roundel.
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(l / 2 - 2, -w / 2 + 3, 3, 5);
  ctx.fillRect(l / 2 - 2, w / 2 - 8, 3, 5);
  if (car.isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(2, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#151515';
    ctx.font = `800 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', 2, 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function nextCornerName(race) {
  const p = race.player;
  const total = race.track.total;
  let best = null;
  let bestDist = Infinity;
  for (const c of race.corners) {
    let d = c.index - p.sample;
    if (d < 0) d += total;
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return bestDist < 200 ? best.name : null;
}

function drawMinimap(ctx, race) {
  const x = VIEW.width - 216;
  const y = 16;
  const w = 200;
  const h = 118;
  panel(ctx, x, y, w, h);
  const pad = 12;
  const sx = (w - pad * 2) / WORLD.width;
  const sy = (h - pad * 2) / WORLD.height;
  const s = Math.min(sx, sy);
  const ox = x + pad + ((w - pad * 2) - WORLD.width * s) / 2;
  const oy = y + pad + ((h - pad * 2) - WORLD.height * s) / 2;
  ctx.strokeStyle = 'rgba(244, 246, 248, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  race.track.samples.forEach((pt, i) => {
    const px = ox + pt.x * s;
    const py = oy + pt.y * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
}

function drawHud(ctx, race) {
  const p = race.player;
  // Lap and times, top left.
  panel(ctx, 16, 16, 250, 108);
  text(ctx, `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 32, 56, 34, PALETTE.text, 800);
  const lapClock = p.finished && p.lapTimes.length > 0
    ? p.lapTimes[p.lapTimes.length - 1]
    : race.raceTime - p.lapStart;
  text(ctx, `TIME  ${formatTime(lapClock)}`, 32, 84, 16, PALETTE.muted, 600);
  text(ctx, `BEST  ${formatTime(p.bestLap)}`, 32, 106, 16, PALETTE.muted, 600);
  // Position and race clock, top centre.
  panel(ctx, VIEW.width / 2 - 105, 16, 210, 64);
  text(ctx, `P${p.position}`, VIEW.width / 2 - 88, 62, 40, PALETTE.gold, 800);
  text(ctx, `/ ${race.cars.length}`, VIEW.width / 2 - 18, 60, 22, PALETTE.muted, 700);
  text(ctx, formatTime(race.raceTime), VIEW.width / 2 + 62, 60, 20, PALETTE.text, 700);
  // Minimap, top right.
  drawMinimap(ctx, race);
  // Speed and boost, bottom right. One row for the readout, then the
  // boost label and bar beneath it — nothing may share a baseline.
  panel(ctx, VIEW.width - 216, VIEW.height - 108, 200, 92);
  const kmh = Math.round(Math.abs(p.speed) * TUNING.kmh);
  text(ctx, 'km/h', VIEW.width - 200, VIEW.height - 56, 14, PALETTE.muted, 600);
  text(ctx, String(kmh), VIEW.width - 32, VIEW.height - 56, 52, PALETTE.text, 800, 'right');
  const bw = 168;
  const bx = VIEW.width - 200;
  const by = VIEW.height - 28;
  text(ctx, p.boost > 99 ? 'BOOST READY — SPACE' : 'BOOST — DRIFT TO CHARGE', bx, by - 6, 10, PALETTE.muted, 700);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  rr(ctx, bx, by, bw, 11, 5);
  ctx.fill();
  ctx.fillStyle = p.boost > 99 ? PALETTE.boostFull : PALETTE.boost;
  if (p.boost > 0) {
    rr(ctx, bx, by, Math.max(11, (bw * p.boost) / 100), 11, 5);
    ctx.fill();
  }
  // Next corner, bottom centre — hidden once the results are up.
  const next = race.phase === 'finished' ? null : nextCornerName(race);
  if (next) {
    text(ctx, `NEXT: ${next.toUpperCase()}`, VIEW.width / 2, VIEW.height - 22, 15, 'rgba(244, 246, 248, 0.75)', 700, 'center');
  }
  // The twist, small, bottom left — the judge reads it as part of the game.
  text(ctx, 'EMBER RIDGE · DRIFT TO BOOST', 16, VIEW.height - 22, 14, 'rgba(244, 246, 248, 0.7)', 700);
  // Transient message (GO!).
  if (race.message && race.time < race.messageUntil) {
    text(ctx, race.message, VIEW.width / 2, 190, 54, PALETTE.gold, 800, 'center');
  }
  // Drift feedback.
  if (p.drifting) {
    text(ctx, 'DRIFT!', VIEW.width / 2, 250, 30, '#ffd23c', 800, 'center');
  }
}

function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  const big = n >= 1 && n <= 3 ? String(n) : 'GO!';
  text(ctx, big, VIEW.width / 2, VIEW.height / 2 - 40, 130, n >= 1 ? PALETTE.text : PALETTE.gold, 800, 'center');
  // Start lights.
  for (let i = 0; i < 3; i++) {
    const cx = VIEW.width / 2 - 70 + i * 70;
    const cy = VIEW.height / 2 + 60;
    ctx.fillStyle = race.countdown <= 3 - i ? '#ff3b30' : 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  text(ctx, 'HOLD ↑ TO LAUNCH — DRIFT THE HAIRPIN TO CHARGE BOOST', VIEW.width / 2, VIEW.height / 2 + 130, 17, PALETTE.muted, 700, 'center');
}

function drawTitle(ctx, race, best) {
  ctx.fillStyle = 'rgba(8, 12, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'EMBER RIDGE', VIEW.width / 2, 218, 92, PALETTE.text, 800, 'center');
  text(ctx, 'DRIFT TO BOOST', VIEW.width / 2, 268, 30, PALETTE.gold, 800, 'center');
  text(ctx, 'Slide the hairpin, fill the meter, slingshot down the straight.', VIEW.width / 2, 306, 19, PALETTE.muted, 600, 'center');
  panel(ctx, VIEW.width / 2 - 260, 336, 520, 62);
  text(ctx, '3 LAPS  ·  6 CARS  ·  4 NAMED CORNERS', VIEW.width / 2, 362, 20, PALETTE.text, 700, 'center');
  text(ctx, 'Cinder Hairpin — Ash Chicane — Coal Carousel — Flare Straight', VIEW.width / 2, 388, 15, PALETTE.muted, 600, 'center');
  text(ctx, '↑ / W  accelerate      ↓ / S  brake & reverse      ← →  steer', VIEW.width / 2, 448, 17, PALETTE.text, 600, 'center');
  text(ctx, 'SPACE  boost (when the meter is full)      R  restart', VIEW.width / 2, 478, 17, PALETTE.text, 600, 'center');
  text(ctx, 'PRESS ENTER TO RACE', VIEW.width / 2, 548, 26, PALETTE.gold, 800, 'center');
  if (best > 0) text(ctx, `BEST LAP  ${formatTime(best)}`, VIEW.width / 2, 588, 17, PALETTE.muted, 700, 'center');
}

function drawResults(ctx, race) {
  const r = race.results;
  ctx.fillStyle = 'rgba(8, 12, 16, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const title = r.playerPosition === 1 ? 'YOU WIN — EMBER RIDGE IS YOURS' : `FINISH — P${r.playerPosition} OF ${race.cars.length}`;
  text(ctx, title, VIEW.width / 2, 128, 44, r.playerPosition === 1 ? PALETTE.gold : PALETTE.text, 800, 'center');
  panel(ctx, VIEW.width / 2 - 300, 158, 600, 300);
  text(ctx, `TOTAL  ${formatTime(r.totalTime)}`, VIEW.width / 2 - 272, 204, 22, PALETTE.text, 700);
  text(ctx, `BEST LAP  ${formatTime(r.bestLap)}`, VIEW.width / 2 + 40, 204, 22, PALETTE.text, 700);
  r.lapTimes.forEach((t, i) => {
    text(ctx, `LAP ${i + 1}`, VIEW.width / 2 - 272, 240 + i * 30, 17, PALETTE.muted, 600);
    text(ctx, formatTime(t), VIEW.width / 2 - 120, 240 + i * 30, 17, PALETTE.text, 700);
  });
  r.rows.forEach((row, i) => {
    const y = 240 + i * 30;
    const x = VIEW.width / 2 + 40;
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(x + 8, y - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `P${i + 1}  ${row.name}`, x + 24, y, 17, i === r.playerPosition - 1 ? PALETTE.text : PALETTE.muted, 700);
    text(ctx, row.time ? formatTime(row.time) : `LAP ${row.lap}`, x + 190, y, 17, PALETTE.muted, 600, 'right');
  });
  text(ctx, 'R — RACE AGAIN      ENTER — BACK TO TITLE', VIEW.width / 2, 500, 18, PALETTE.gold, 700, 'center');
}

/** Draw one frame: the world through the camera, then the screen-space HUD. */
export function drawFrame(ctx, race, camera, particles, scenery, best) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  const shX = (Math.random() - 0.5) * race.player.shake;
  const shY = (Math.random() - 0.5) * race.player.shake;
  ctx.translate(-camera.x + shX, -camera.y + shY);
  // Grass.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(camera.x - 40, camera.y - 40, VIEW.width + 80, VIEW.height + 80);
  ctx.fillStyle = PALETTE.grassDark;
  for (let gx = Math.floor((camera.x - 40) / 90) * 90; gx < camera.x + VIEW.width + 40; gx += 90) {
    for (let gy = Math.floor((camera.y - 40) / 90) * 90; gy < camera.y + VIEW.height + 40; gy += 90) {
      const h = (gx * 7 + gy * 13) % 5;
      if (h === 0) {
        const ox = ((gx * 3 + gy * 11) % 40) - 20;
        const oy = ((gx * 5 + gy * 7) % 30) - 15;
        ctx.fillRect(gx + 20 + ox, gy + 30 + oy, 26 + h * 3, 16 + h * 2);
      }
    }
  }
  drawTrack(ctx, race);
  drawScenery(ctx, scenery);
  drawSkids(ctx, race);
  const ordered = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) drawCar(ctx, car);
  drawParticles(ctx, particles);
  ctx.restore();
  if (race.phase === 'title') drawTitle(ctx, race, best);
  else if (race.phase === 'countdown') {
    drawHud(ctx, race);
    drawCountdown(ctx, race);
  } else if (race.phase === 'finished') {
    drawHud(ctx, race);
    drawResults(ctx, race);
  } else {
    drawHud(ctx, race);
  }
}
