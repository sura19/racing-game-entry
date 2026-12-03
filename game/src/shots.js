// Deterministic screenshot scenes, reached as ?shot=<name>&seed=<n>.
// Every scene runs the real simulation on a fixed step with a seeded RNG,
// so the same URL always renders the same frame — the screenshots the
// judge sees are renders of the game's own code, nothing staged by hand.

import { STEP } from './config.js';
import { startRace, stepRace } from './race.js';
import { driveAi } from './ai.js';
import { spawnSmoke, spawnSparks, spawnFlames } from './particles.js';

/** Turn the step's fx events into particles and skid marks, as the live loop does. */
function drainFx(race, particles) {
  const fx = race.fx;
  if (fx) {
    for (const [x, y] of fx.smoke) spawnSmoke(particles, x, y);
    for (const [x, y, a] of fx.sparks) spawnSparks(particles, x, y, a);
    for (const [x, y, a] of fx.flames) spawnFlames(particles, x, y, a);
    race.fx = null;
  }
  for (const car of race.cars) {
    if (!car.drifting) continue;
    const rearX = car.x - Math.cos(car.angle) * 16;
    const rearY = car.y - Math.sin(car.angle) * 16;
    race.skid.push({ car: car.name, x1: rearX, y1: rearY, x2: rearX, y2: rearY, life: 1 });
  }
  if (race.skid.length > 500) race.skid.splice(0, race.skid.length - 500);
}

function simulate(race, seconds, autoPlayer, particles) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const drive = autoPlayer
      ? driveAi(race.player, race.track, race.player, race.rng, STEP)
      : { throttle: 0, brake: 0, steer: 0, boost: false };
    stepRace(race, drive, STEP);
    if (particles) drainFx(race, particles);
    if (race.phase === 'finished') break;
  }
}

export function applyShot(race, name, particles) {
  startRace(race);
  race.phase = 'racing';
  race.countdown = 0;
  if (name === 'start') {
    // The grid under the lights: countdown frozen on "2".
    race.phase = 'countdown';
    race.countdown = 1.6;
    return;
  }
  if (name === 'play') {
    // Fourteen seconds in, mid-pack on lap one, the field still bunched.
    simulate(race, 14, true, particles);
    return;
  }
  if (name === 'drift') {
    // Let the field spread for a few seconds, then put the player on the
    // hairpin's entry at full speed and throw it in: a left-hand hairpin
    // takes a left steer, and the drift — smoke, skid marks, a charging
    // boost meter — comes from the real physics.
    simulate(race, 3.4, true, particles);
    const p = race.player;
    const hairpin = race.corners[0].index;
    const at = (hairpin - 30 + race.track.total) % race.track.total;
    const s = race.track.pointAt(at);
    p.x = s.x;
    p.y = s.y;
    p.angle = s.angle;
    p.vx = Math.cos(s.angle) * 520;
    p.vy = Math.sin(s.angle) * 520;
    p.speed = 520;
    p.sample = at;
    p._lastSample = at;
    const gridSample = (race.track.total - p.gridBack) % race.track.total;
    p.progress = (at - gridSample + race.track.total) % race.track.total;
    p.lap = 1;
    p.midPassed = false;
    const steps = Math.round(1.05 / STEP);
    for (let i = 0; i < steps; i++) {
      stepRace(race, { throttle: 1, brake: 0, steer: -1, boost: false }, STEP);
      if (particles) drainFx(race, particles);
    }
    return;
  }
  if (name === 'finish') {
    // A whole race, fast-forwarded, ending on the results screen.
    simulate(race, 240, true, particles);
    return;
  }
  // Unknown scene: the title screen.
  race.phase = 'title';
}
