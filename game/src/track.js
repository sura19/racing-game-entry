// The circuit: a closed Catmull-Rom loop through the control points,
// sampled densely so every car can ask "where am I on the track?" cheaply.
// Each sample knows its position, heading, curvature and the fastest speed
// the corner ahead allows — the AI brakes to that speed, the player learns it.

import { TRACK_POINTS, TRACK_SAMPLES, ROAD_HALF } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const per = TRACK_SAMPLES / n;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const count = Math.round(per);
    for (let k = 0; k < count; k++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, k / count);
      samples.push({ x, y, angle: 0, curv: 0, safe: 9999 });
    }
  }
  const total = samples.length;
  // Heading from the neighbours, then curvature from the heading change.
  for (let i = 0; i < total; i++) {
    const a = samples[(i - 1 + total) % total];
    const b = samples[(i + 1) % total];
    samples[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  const raw = new Array(total);
  for (let i = 0; i < total; i++) {
    const prev = samples[(i - 3 + total) % total].angle;
    const next = samples[(i + 3) % total].angle;
    const chord = Math.hypot(
      samples[(i + 3) % total].x - samples[(i - 3 + total) % total].x,
      samples[(i + 3) % total].y - samples[(i - 3 + total) % total].y,
    );
    raw[i] = Math.abs(angleDiff(next, prev)) / Math.max(chord, 1);
  }
  // Smooth the curvature over a short window so one noisy sample cannot
  // make the AI brake for a corner that is not there.
  for (let i = 0; i < total; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += raw[(i + k + total) % total];
    samples[i].curv = sum / 9;
    // A corner of curvature c taken at lateral grip g allows sqrt(g / c).
    samples[i].safe = Math.min(9999, Math.max(185, Math.sqrt(560 / Math.max(samples[i].curv, 0.00004))));
  }
  const track = {
    samples,
    total,
    roadHalf: ROAD_HALF,
    start: samples[0],
    /** The slowest safe speed in the next `ahead` samples — what a driver must brake to. */
    safeAhead(index, ahead) {
      let slowest = 9999;
      for (let k = 0; k < ahead; k++) {
        const s = samples[(index + k) % total].safe;
        if (s < slowest) slowest = s;
      }
      return slowest;
    },
    /** Index of the sample nearest (x, y), searched around `hint` first. */
    nearest(x, y, hint) {
      let best = hint | 0;
      let bestD = Infinity;
      const scan = (from, to) => {
        for (let i = from; i < to; i++) {
          const idx = ((i % total) + total) % total;
          const s = samples[idx];
          const dx = s.x - x;
          const dy = s.y - y;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = idx;
          }
        }
      };
      scan(hint - 60, hint + 60);
      if (bestD > 160000) scan(0, total);
      return { index: best, dist: Math.sqrt(bestD) };
    },
    pointAt(index) {
      return samples[((index % total) + total) % total];
    },
    /** Signed distance across the road: positive to the left of travel. */
    lateral(x, y, index) {
      const s = samples[((index % total) + total) % total];
      const dx = x - s.x;
      const dy = y - s.y;
      return -Math.sin(s.angle) * dx + Math.cos(s.angle) * dy;
    },
  };
  return track;
}
