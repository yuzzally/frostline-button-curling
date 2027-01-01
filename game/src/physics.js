// Stone motion: ice friction, late curl, sweeping and collisions.
import { SHEET, HOUSE, STONE_R, clamp } from "./config.js";

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, live: true, moving: false, counted: false, id: Math.random() };
}

export function stepStone(s, dt, sweeping) {
  const speed = Math.hypot(s.vx, s.vy);
  if (speed < 4) { s.vx = 0; s.vy = 0; s.moving = false; return 0; }
  s.moving = true;
  // Curl grows as the stone dies, the classic late break.
  const curl = s.spin * clamp(1.15 - speed / 620, 0.12, 1) * (sweeping ? 22 : 58);
  const px = -s.vy / speed, py = s.vx / speed;
  s.vx += px * curl * dt;
  s.vy += py * curl * dt;
  // Calibrated so DRAW weight stops in the house and TAKEOUT weight carries through.
  const friction = sweeping ? 185 : 285;
  const ns = Math.max(0, speed - friction * dt);
  s.vx *= ns / speed; s.vy *= ns / speed;
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.y < SHEET.y + STONE_R) { s.y = SHEET.y + STONE_R; s.vy = Math.abs(s.vy) * 0.55; }
  if (s.y > SHEET.y + SHEET.h - STONE_R) { s.y = SHEET.y + SHEET.h - STONE_R; s.vy = -Math.abs(s.vy) * 0.55; }
  if (s.x > SHEET.x + SHEET.w + 30) s.live = false;
  return speed;
}

export function collideStones(stones) {
  let hits = 0;
  for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
    const a = stones[i], b = stones[j];
    if (!a.live || !b.live) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = STONE_R * 2;
    if (d === 0 || d >= min) continue;
    const nx = dx / d, ny = dy / d, push = (min - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rel > 0) {
      const imp = rel * 0.96;
      a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
      a.moving = b.moving = true; hits++;
    }
  }
  return hits;
}

export function inHouse(s) { return Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) <= HOUSE.r + STONE_R; }

export function scoreEnd(stones) {
  const live = stones.filter(s => s.live && inHouse(s))
    .sort((a, b) => Math.hypot(a.x - HOUSE.x, a.y - HOUSE.y) - Math.hypot(b.x - HOUSE.x, b.y - HOUSE.y));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team, counting = [];
  for (const s of live) { if (s.team !== winner) break; counting.push(s); }
  return { team: winner, points: counting.length, counting };
}

export function previewPath(x, y, angle, weight, spin) {
  const ghost = makeStone(0, x, y);
  const speed = 180 + weight * 760;
  ghost.vx = Math.cos(angle) * speed; ghost.vy = Math.sin(angle) * speed; ghost.spin = spin;
  const pts = [];
  for (let i = 0; i < 260; i++) {
    stepStone(ghost, 1 / 60, false);
    if (i % 7 === 0) pts.push({ x: ghost.x, y: ghost.y });
    if (!ghost.moving || !ghost.live) break;
  }
  pts.push({ x: ghost.x, y: ghost.y });
  return pts;
}
