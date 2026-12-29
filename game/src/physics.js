// Stone motion: friction, curl bend, sweeping, granite collisions.
import { SHEET, HOUSE, STONE_R, PHYSICS } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, removed: false, swept: 0,
  };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return distanceToButton(stone) <= HOUSE.rings[0] + STONE_R * 0.4;
}

// Advance every moving stone one step. `sweeping` applies to the live stone.
// Returns collision events [{a, b, impact}] for sound and particles.
export function stepStones(stones, liveStone, sweeping, dt) {
  const events = [];
  const sub = 4;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const stone of stones) {
      if (!stone.moving || stone.removed) continue;
      integrate(stone, stone === liveStone && sweeping, h);
    }
    collide(stones, events);
  }
  for (const stone of stones) {
    if (stone.moving && speedOf(stone) < PHYSICS.minSpeed) {
      stone.vx = 0; stone.vy = 0; stone.moving = false;
    }
    if (!stone.removed && outOfPlay(stone)) stone.removed = true;
  }
  return events;
}

function integrate(stone, sweeping, h) {
  const speed = speedOf(stone);
  if (speed <= 0) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  // Curl: the bend grows as the stone slows, sweeping straightens the line.
  const bend = stone.spin * PHYSICS.curlAccel * (1 - Math.min(1, speed / 420));
  const straighten = sweeping ? 0.35 : 1;
  stone.vx += -uy * bend * straighten * h;
  stone.vy += ux * bend * straighten * h;
  const drag = sweeping ? PHYSICS.sweepFriction : PHYSICS.friction;
  const next = Math.max(0, speedOf(stone) - drag * h);
  const now = speedOf(stone) || 1;
  stone.vx = (stone.vx / now) * next;
  stone.vy = (stone.vy / now) * next;
  stone.x += stone.vx * h;
  stone.y += stone.vy * h;
  stone.angle += stone.spin * h * 1.6;
  if (sweeping) stone.swept += h;
  // Side boards bounce a stone back onto the sheet.
  if (stone.x < SHEET.left + STONE_R) {
    stone.x = SHEET.left + STONE_R;
    stone.vx = Math.abs(stone.vx) * PHYSICS.wallBounce;
  }
  if (stone.x > SHEET.right - STONE_R) {
    stone.x = SHEET.right - STONE_R;
    stone.vx = -Math.abs(stone.vx) * PHYSICS.wallBounce;
  }
}

function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.removed || b.removed) continue;
      if (!a.moving && !b.moving) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_R * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue;
      const impulse = -(1 + PHYSICS.stoneBounce) * along / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = speedOf(a) >= PHYSICS.minSpeed;
      b.moving = speedOf(b) >= PHYSICS.minSpeed;
      events.push({ a, b, impact: Math.abs(along), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

export function outOfPlay(stone) {
  return stone.y < SHEET.top - STONE_R || stone.y > SHEET.bottom + STONE_R * 2;
}

// Simulate a throw for the dotted aim preview. Returns sampled points.
export function previewPath(angle, power, spin, stones) {
  const ghost = makeStone('you', SHEET.centerX, SHEET.hackY);
  const speed = PHYSICS.throwMin + (PHYSICS.throwMax - PHYSICS.throwMin) * power;
  ghost.vx = Math.sin(angle) * speed;
  ghost.vy = -Math.cos(angle) * speed;
  ghost.spin = spin;
  ghost.moving = true;
  const blockers = stones.filter((s) => !s.removed).map((s) => ({ ...s, moving: false }));
  const world = [ghost, ...blockers];
  const points = [];
  for (let t = 0; t < 7 && ghost.moving && !ghost.removed; t += 1 / 30) {
    stepStones(world, ghost, false, 1 / 30);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 16) {
      points.push({ x: ghost.x, y: ghost.y });
    }
  }
  return { points, restX: ghost.x, restY: ghost.y, hit: blockers.some((b) => b.moving || b.removed) };
}

// Score an end: closest stone's team scores one per stone nearer than the
// opponent's best. Returns {you, cpu, counting: [stoneIds]}.
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.removed && inHouse(s));
  if (live.length === 0) return { you: 0, cpu: 0, counting: [] };
  const sorted = [...live].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const winner = sorted[0].team;
  const counting = [];
  for (const stone of sorted) {
    if (stone.team !== winner) break;
    counting.push(stone.id);
  }
  return {
    you: winner === 'you' ? counting.length : 0,
    cpu: winner === 'cpu' ? counting.length : 0,
    counting,
  };
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.removed);
}
