// One car's body: position, heading, velocity and the drift/boost state.
// The model is arcade on purpose — velocity splits into a forward part the
// engine drives and a lateral part the tyres scrub away. Steering hard at
// speed leaves the lateral part alive: that is the drift, and the drift is
// what charges the boost meter (the game's one twist).

import { TUNING } from './config.js';

export function createCar(def, x, y, angle) {
  return {
    name: def.name,
    color: def.color,
    dark: def.dark,
    top: def.top,
    accel: def.accel,
    brake: def.brake,
    grip: def.grip,
    isPlayer: !!def.player,
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    speed: 0,
    drift: 0,
    drifting: false,
    boost: 0,
    boosting: false,
    offTrack: false,
    scraped: false,
    shake: 0,
    sample: 0,
    progress: 0,
    lap: 1,
    midPassed: false,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    position: 1,
    lineOffset: 0,
  };
}

/**
 * Advance one car one fixed step. `drive` is { throttle, brake, steer, boost }
 * with steer in [-1, 1]. `fx` collects what the step produced (smoke, sparks,
 * flames) for the particle system. Returns nothing; the car is mutated.
 */
export function stepCar(car, drive, track, dt, fx) {
  const fxOut = fx || null;
  const fwdX = Math.cos(car.angle);
  const fwdY = Math.sin(car.angle);
  const latX = -fwdY;
  const latY = fwdX;
  let forwardSpeed = car.vx * fwdX + car.vy * fwdY;
  let lateralSpeed = car.vx * latX + car.vy * latY;

  const near = track.nearest(car.x, car.y, car.sample);
  car.sample = near.index;
  const offRoad = near.dist > track.roadHalf;
  const overBarrier = near.dist > track.roadHalf + 30;
  car.offTrack = offRoad;

  const top = car.top * (offRoad ? TUNING.grassTopFactor : 1);
  if (drive.throttle > 0 && forwardSpeed < top) {
    forwardSpeed += car.accel * (offRoad ? TUNING.grassDrag : 1) * drive.throttle * dt;
  }
  if (drive.brake > 0) {
    if (forwardSpeed > 30) forwardSpeed -= car.brake * drive.brake * dt;
    else forwardSpeed -= car.accel * 0.45 * drive.brake * dt; // reverse
    if (forwardSpeed < -TUNING.reverseTop) forwardSpeed = -TUNING.reverseTop;
  }
  // Rolling drag, stronger on the grass.
  forwardSpeed -= forwardSpeed * (offRoad ? 0.9 : 0.22) * dt;

  // Boost: a burst the driver spends from the meter the drift filled.
  car.boosting = false;
  if (drive.boost && car.boost > 0 && forwardSpeed > 60) {
    car.boosting = true;
    car.boost = Math.max(0, car.boost - TUNING.boostDrain * dt);
    forwardSpeed += TUNING.boostAccel * dt;
    if (fxOut) fxOut.flames.push([car.x - fwdX * 20, car.y - fwdY * 20, car.angle]);
  }

  // Steering bites harder the faster the car goes, up to a point; reverse
  // flips it. A hard steer at speed starts a drift: the heading turns but
  // the velocity keeps some of its old direction.
  const steerAuthority = Math.min(1, Math.abs(forwardSpeed) / 260);
  const steer = drive.steer * TUNING.steerRate * steerAuthority * (forwardSpeed >= 0 ? 1 : -1);
  car.angle += steer * dt;
  const wantDrift = Math.abs(drive.steer) > 0.75 && Math.abs(forwardSpeed) > TUNING.driftSpeed;
  car.drifting = wantDrift && Math.abs(lateralSpeed) > 40;
  if (wantDrift) {
    lateralSpeed += steer * TUNING.driftSlip * dt;
    if (Math.abs(lateralSpeed) > TUNING.driftSlip) lateralSpeed = Math.sign(lateralSpeed) * TUNING.driftSlip;
  }
  const grip = (wantDrift ? TUNING.driftGrip : car.grip) * (offRoad ? 0.55 : 1);
  lateralSpeed -= lateralSpeed * Math.min(1, grip * dt);

  car.vx = fwdX * forwardSpeed + latX * lateralSpeed;
  car.vy = fwdY * forwardSpeed + latY * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // The barrier: clamp the car to the road's edge, kill the outward speed,
  // and make the scrape visible — sparks, a shake and a speed penalty.
  car.scraped = false;
  if (overBarrier) {
    const s = track.pointAt(car.sample);
    const dx = car.x - s.x;
    const dy = car.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    const limit = track.roadHalf + 30;
    car.x = s.x + (dx / d) * limit;
    car.y = s.y + (dy / d) * limit;
    const outX = dx / d;
    const outY = dy / d;
    const outward = car.vx * outX + car.vy * outY;
    if (outward > 0) {
      car.vx -= outX * outward * 1.4;
      car.vy -= outY * outward * 1.4;
      car.speed = Math.hypot(car.vx, car.vy);
    }
    car.speed *= TUNING.barrierBounce;
    car.scraped = true;
    car.shake = Math.min(9, 3 + car.speed * 0.012);
    if (fxOut && car.speed > TUNING.scrapeSpeed) {
      fxOut.sparks.push([car.x + outX * 12, car.y + outY * 12, Math.atan2(outY, outX)]);
    }
  }

  if (car.drifting) {
    car.drift += dt;
    car.boost = Math.min(100, car.boost + TUNING.boostGainDrift * dt);
    if (fxOut) {
      const rearX = car.x - Math.cos(car.angle) * 16;
      const rearY = car.y - Math.sin(car.angle) * 16;
      fxOut.smoke.push([rearX, rearY]);
    }
  } else {
    car.drift = 0;
  }
  if (car.shake > 0) car.shake = Math.max(0, car.shake - dt * 26);
}
