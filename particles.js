// The visible feedback: tyre smoke when a car drifts, sparks when it
// scrapes the barrier, flames when it spends boost, confetti at the finish.
// One pool, four kinds, no allocation per frame beyond the events the
// physics already collected.

export function createParticles() {
  return { list: [] };
}

function add(pool, kind, x, y, vx, vy, life, size, color) {
  if (pool.list.length > 420) pool.list.shift();
  pool.list.push({ kind, x, y, vx, vy, life, maxLife: life, size, color });
}

export function spawnSmoke(pool, x, y) {
  add(pool, 'smoke', x, y, (Math.random() - 0.5) * 26, (Math.random() - 0.5) * 26 - 12, 0.85, 9, 'rgba(214, 216, 220, 0.55)');
}

export function spawnSparks(pool, x, y, angle) {
  for (let i = 0; i < 5; i++) {
    const a = angle + Math.PI + (Math.random() - 0.5) * 1.6;
    const sp = 140 + Math.random() * 220;
    add(pool, 'spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.35, 2.2, '#ffb020');
  }
}

export function spawnFlames(pool, x, y, angle) {
  const a = angle + Math.PI + (Math.random() - 0.5) * 0.5;
  const sp = 90 + Math.random() * 120;
  add(pool, 'flame', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.28, 5, Math.random() < 0.5 ? '#ff9d00' : '#ffd23c');
}

export function spawnConfetti(pool, x, y) {
  const colors = ['#ff7a1a', '#2dd4bf', '#ffc93c', '#fb7185', '#38bdf8'];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 260;
    // Spread at birth: a frozen frame still shows the burst, not one dot.
    const bx = x + (Math.random() - 0.5) * 340;
    const by = y + (Math.random() - 0.5) * 220 - 40;
    add(pool, 'confetti', bx, by, Math.cos(a) * sp, Math.sin(a) * sp - 120, 1.6 + Math.random(), 4, colors[i % colors.length]);
  }
}

export function stepParticles(pool, dt) {
  for (let i = pool.list.length - 1; i >= 0; i--) {
    const p = pool.list[i];
    p.life -= dt;
    if (p.life <= 0) {
      pool.list.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'smoke') {
      p.size += 26 * dt;
      p.vx *= 1 - 1.4 * dt;
      p.vy *= 1 - 1.4 * dt;
    } else if (p.kind === 'spark') {
      p.vx *= 1 - 2.2 * dt;
      p.vy *= 1 - 2.2 * dt;
    } else if (p.kind === 'confetti') {
      p.vy += 260 * dt;
      p.vx *= 1 - 0.8 * dt;
    }
  }
}

export function drawParticles(ctx, pool) {
  for (const p of pool.list) {
    const t = p.life / p.maxLife;
    if (p.kind === 'smoke') {
      ctx.globalAlpha = 0.5 * t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = t;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    } else if (p.kind === 'flame') {
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * t + 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.6);
    }
  }
  ctx.globalAlpha = 1;
}
