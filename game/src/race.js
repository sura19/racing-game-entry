// The race itself: the grid, the countdown, the laps, the clock and the
// finishing order. A lap only counts after the car passes the middle of
// the circuit, so cutting across the infield cannot steal a lap. Positions
// come from (lap, progress), so a car a lap down never outranks one ahead.

import { CARS, CORNERS, LAPS } from './config.js';
import { createCar, stepCar } from './physics.js';
import { driveAi } from './ai.js';
import { mulberry32 } from './rng.js';

export function createRace(track, seed) {
  const rng = mulberry32(seed);
  const cars = [];
  const grid = [
    { back: 10, side: -30 }, { back: 10, side: 30 },
    { back: 26, side: -30 }, { back: 26, side: 30 },
    { back: 42, side: -30 }, { back: 42, side: 30 },
  ];
  // The player starts at the back of the grid: the race is a comeback,
  // and the opening lap has cars to pass in front of the camera.
  const order = [CARS[1], CARS[2], CARS[3], CARS[4], CARS[5], CARS[0]];
  order.forEach((def, i) => {
    const slot = grid[i];
    const idx = (track.total - slot.back) % track.total;
    const s = track.pointAt(idx);
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const car = createCar(def, s.x + nx * slot.side, s.y + ny * slot.side, s.angle);
    car.sample = idx;
    car.progress = -slot.back;
    car.gridBack = slot.back;
    car._lastSample = idx;
    car.lineOffset = [-26, 18, -10, 28, -34, 8][i];
    cars.push(car);
  });
  const player = cars.find((c) => c.isPlayer);
  const corners = CORNERS.map((c) => ({ name: c.name, index: Math.round(c.at * track.total) }));
  return {
    track,
    rng,
    seed,
    cars,
    player,
    corners,
    phase: 'title',
    countdown: 0,
    time: 0,
    raceTime: 0,
    finishedCount: 0,
    results: null,
    message: '',
    messageUntil: 0,
    skid: [],
  };
}

function sortPositions(race) {
  const ranked = [...race.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.progress - a.progress;
  });
  ranked.forEach((car, i) => {
    car.position = i + 1;
  });
}

function crossLap(car, race, dt) {
  const total = race.track.total;
  const lapStart = (car.lap - 1) * total;
  if (!car.midPassed && car.progress - lapStart > total * 0.45) car.midPassed = true;
  if (car.midPassed && car.progress - lapStart >= total) {
    const lapTime = race.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.lapStart = race.raceTime;
    car.midPassed = false;
    if (car.lap > LAPS) {
      car.finished = true;
      car.finishTime = race.raceTime;
      race.finishedCount += 1;
      if (car.isPlayer) {
        race.phase = 'finished';
        race.results = buildResults(race);
      }
    }
  }
}

function buildResults(race) {
  const ranked = [...race.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    return b.progress - a.progress;
  });
  return {
    playerPosition: race.player.position,
    totalTime: race.player.finishTime,
    bestLap: race.player.bestLap,
    lapTimes: [...race.player.lapTimes],
    rows: ranked.map((c) => ({
      name: c.name,
      color: c.color,
      time: c.finished ? c.finishTime : null,
      lap: c.lap,
      bestLap: c.bestLap,
    })),
  };
}

/** Move the race one fixed step. `drive` is the player's input for the step. */
export function stepRace(race, drive, dt) {
  race.time += dt;
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.message = 'GO!';
      race.messageUntil = race.time + 0.9;
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.raceTime += dt;
  const fx = { smoke: [], sparks: [], flames: [] };
  for (const car of race.cars) {
    if (car.finished) continue;
    const prev = car.progress;
    const input = car.isPlayer ? drive : driveAi(car, race.track, race.player, race.rng, dt);
    stepCar(car, input, race.track, dt, fx);
    const delta = car.sample - (car._lastSample ?? car.sample);
    let d = delta;
    if (d > race.track.total / 2) d -= race.track.total;
    if (d < -race.track.total / 2) d += race.track.total;
    car.progress += d;
    car._lastSample = car.sample;
    if (car.progress < prev - race.track.total / 2) car.progress = prev; // never teleport backwards
    crossLap(car, race, dt);
  }
  sortPositions(race);
  race.fx = fx;
}

export function startRace(race) {
  for (const car of race.cars) {
    car.progress = -car.gridBack;
    car._lastSample = car.sample;
    car.lap = 1;
    car.midPassed = false;
    car.finished = false;
    car.lapTimes = [];
    car.bestLap = 0;
    car.lapStart = 0;
    car.boost = 0;
    car.vx = 0;
    car.vy = 0;
    car.speed = 0;
  }
  race.phase = 'countdown';
  race.countdown = 3.0;
  race.raceTime = 0;
  race.finishedCount = 0;
  race.results = null;
  race.message = '';
  race.skid = [];
  sortPositions(race);
}

export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/**
 * The title screen's living background: every car drives itself around the
 * circuit with no laps and no clock, so the menu shows a real race behind it.
 */
export function stepAttract(race, dt) {
  for (const car of race.cars) {
    if (car.finished) continue;
    const input = driveAi(car, race.track, race.player, race.rng, dt);
    stepCar(car, input, race.track, dt, null);
    const delta = car.sample - (car._lastSample ?? car.sample);
    let d = delta;
    if (d > race.track.total / 2) d -= race.track.total;
    if (d < -race.track.total / 2) d += race.track.total;
    car.progress += d;
    car._lastSample = car.sample;
    if (car.progress >= race.track.total) car.progress -= race.track.total;
  }
  sortPositions(race);
}
