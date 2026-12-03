// Ember Ridge — boot and the game loop. A fixed-step simulation (60 Hz)
// drives the race; the renderer draws the 1280x720 logical view through a
// camera that follows the player. The loop never depends on the display's
// refresh rate, so the race plays the same on any machine.

import { VIEW, WORLD, STEP, BEST_KEY } from './config.js';
import { buildTrack } from './track.js';
import { createRace, startRace, stepRace, stepAttract, formatTime } from './race.js';
import { createInput } from './input.js';
import { drawFrame, buildScenery } from './render.js';
import { createParticles, spawnSmoke, spawnSparks, spawnFlames, spawnConfetti, stepParticles } from './particles.js';
import { applyShot } from './shots.js';
import { mulberry32, hashSeed } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function readBest() {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private mode or a sandboxed frame: the best lap just does not persist.
  }
}

const params = new URLSearchParams(window.location.search);
const seed = hashSeed(params.get('seed') || 'ember-ridge-7');
const track = buildTrack();
const race = createRace(track, seed);
const scenery = buildScenery(track, mulberry32(seed ^ 0x9e3779b9));
const input = createInput();
const particles = createParticles();
let best = readBest();

const camera = { x: 0, y: 0 };
let shotMode = null;
if (params.get('shot')) {
  shotMode = params.get('shot');
  applyShot(race, shotMode, particles);
}

function updateCamera(dt) {
  const p = race.player;
  const lookX = p.x + p.vx * 0.22;
  const lookY = p.y + p.vy * 0.22;
  const tx = Math.max(0, Math.min(WORLD.width - VIEW.width, lookX - VIEW.width / 2));
  const ty = Math.max(0, Math.min(WORLD.height - VIEW.height, lookY - VIEW.height / 2));
  const k = 1 - Math.pow(0.0015, dt);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
}

function collectFx() {
  const fx = race.fx;
  if (!fx) return;
  for (const [x, y] of fx.smoke) spawnSmoke(particles, x, y);
  for (const [x, y, a] of fx.sparks) spawnSparks(particles, x, y, a);
  for (const [x, y, a] of fx.flames) spawnFlames(particles, x, y, a);
  race.fx = null;
}

function collectSkids() {
  for (const car of race.cars) {
    if (!car.drifting) continue;
    const rearX = car.x - Math.cos(car.angle) * 16;
    const rearY = car.y - Math.sin(car.angle) * 16;
    const last = race.skid[race.skid.length - 1];
    if (last && last.car === car.name && Math.hypot(rearX - last.x2, rearY - last.y2) < 4) continue;
    race.skid.push({ car: car.name, x1: rearX, y1: rearY, x2: rearX, y2: rearY, life: 1 });
    if (race.skid.length > 500) race.skid.shift();
  }
  for (const mark of race.skid) mark.life -= 0.008;
  race.skid = race.skid.filter((m) => m.life > 0);
}

function step(dt) {
  if (race.phase === 'title') {
    if (input.consume('enter')) {
      startRace(race);
      statusEl.textContent = 'Race started. Three laps, six cars.';
    } else {
      stepAttract(race, dt);
    }
  } else if (race.phase === 'countdown' || race.phase === 'racing') {
    if (input.consume('restart')) {
      startRace(race);
    } else {
      stepRace(race, input.drive(), dt);
      collectFx();
      collectSkids();
    }
  } else if (race.phase === 'finished') {
    if (input.consume('restart')) {
      startRace(race);
    } else if (input.consume('enter')) {
      race.phase = 'title';
      const fresh = createRace(track, seed + 1);
      Object.assign(race, fresh);
    }
    if (race.player.bestLap > 0 && (best === 0 || race.player.bestLap < best)) {
      best = race.player.bestLap;
      saveBest(best);
    }
    stepParticles(particles, dt);
  }
  if (race.phase === 'racing' || race.phase === 'countdown') stepParticles(particles, dt);
  updateCamera(dt);
  input.endFrame();
}

let last = performance.now();
let acc = 0;
function frame(now) {
  // A screenshot scene is frozen: the setup already ran the simulation to
  // the exact frame the shot names, so the loop only renders it.
  if (!shotMode) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      step(STEP);
      acc -= STEP;
      n++;
    }
    if (n === 5) acc = 0;
  }
  drawFrame(ctx, race, camera, particles, scenery, best);
  if (race.phase === 'racing' || race.phase === 'finished') {
    statusEl.textContent = `Lap ${race.player.lap} of 3, position ${race.player.position} of 6, ${Math.round(Math.abs(race.player.speed) * 0.32)} km/h.`;
  }
  requestAnimationFrame(frame);
}

// A handle for the automated test: the race state, the clock and the
// formatters it asserts on. Nothing in the game reads this back.
window.__ember = {
  race,
  track,
  formatTime,
  stepRace,
  startRace,
  get best() {
    return best;
  },
};

if (shotMode === 'finish' && race.player.finished) {
  spawnConfetti(particles, race.player.x, race.player.y);
}
updateCamera(1);
requestAnimationFrame(frame);
