// The rivals: each one steers at a point up the road, brakes for the
// corner that point is in, and keeps its own line through the field.
// Two rubber bands keep the race close — a rival behind the player gains a
// little speed, one ahead loses a little — so a whole race stays a race
// instead of spreading into a procession.

import { TUNING } from './config.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function driveAi(car, track, player, rng, dt) {
  const look = Math.round(7 + Math.abs(car.speed) * 0.055);
  const targetIndex = car.sample + look;
  const target = track.pointAt(targetIndex);
  // Each car holds its own line across the road, so the field fans out
  // instead of queuing nose to tail on the centreline.
  const nx = -Math.sin(target.angle);
  const ny = Math.cos(target.angle);
  const tx = target.x + nx * car.lineOffset;
  const ty = target.y + ny * car.lineOffset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(want, car.angle);

  const cornerSpeed = track.safeAhead(car.sample, look + 14);
  let top = Math.min(car.top, cornerSpeed * 1.04);
  if (player && !car.finished) {
    const gap = player.progress - car.progress;
    if (gap > 140) top *= TUNING.rubberBehind;
    else if (gap < -140) top *= TUNING.rubberAhead;
  }
  const speed = Math.abs(car.speed);
  const throttle = speed < top ? 1 : 0;
  const brake = speed > top * 1.08 ? 1 : 0;
  // A little wobble in the steering keeps the rivals from looking glued
  // to a rail; the seed makes it replay the same way every time.
  const wobble = (rng() - 0.5) * 0.05;
  const steer = Math.max(-1, Math.min(1, diff * 2.4 + wobble));
  // A rival with a full meter spends it on the straight after a corner.
  const boost = car.boost > 55 && cornerSpeed > 500 && speed > 300;
  return { throttle, brake, steer, boost };
}
