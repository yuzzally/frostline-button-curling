// Stone physics on pebbled ice: friction, the slow sideways curl that gives
// the sport its name, granite-on-granite collisions, and the house rules for
// stones that hog, flash through the back, or leave the sheet.

import { ICE, SHEET, STONE_R } from './config.js';

let nextId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -2..2, sign picks which way the stone curls
    angle: 0, // handle rotation, purely visual
    moving: false,
    removed: false,
    touched: false, // has this stone been struck or struck another?
    swept: 0, // 0..1 how hard the brush is working on it right now
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

export function inHouse(stone) {
  return distToButton(stone) <= SHEET.rings[0] + STONE_R;
}

// Advance every live stone by dt seconds. sweepLevel (0..1) is how hard the
// brush is working in front of the delivered stone; it melts the lane, which
// cuts friction and straightens the curl for that stone only.
// Returns a list of collision events {force, x, y} for sound and sparks.
export function stepStones(stones, dt, sweepLevel, iceSpeed) {
  const events = [];
  const live = stones.filter((s) => !s.removed);

  for (const s of live) {
    const speed = stoneSpeed(s);
    if (speed <= 0) { s.moving = false; continue; }
    s.moving = true;
    const brushed = s.delivered ? sweepLevel : 0;
    s.swept = brushed;

    // Curl: a rotating stone bends sideways, harder as it slows down.
    // Sweeping in front of it keeps only a share of that bend.
    if (s.spin !== 0 && speed > ICE.stopSpeed) {
      const slowShare = Math.max(0, 1 - speed / 420);
      const curlAccel = ICE.curl * (s.spin / 2) * (0.25 + 0.75 * slowShare)
        * (brushed > 0.15 ? ICE.sweptCurlShare : 1);
      const px = -s.vy / speed;
      const py = s.vx / speed;
      s.vx += px * curlAccel * dt;
      s.vy += py * curlAccel * dt;
    }

    // Friction along the direction of travel.
    const friction = (brushed > 0.15
      ? ICE.friction + (ICE.sweptFriction - ICE.friction) * Math.min(1, brushed)
      : ICE.friction) * iceSpeed;
    const newSpeed = Math.max(0, stoneSpeed(s) - friction * dt);
    if (newSpeed <= ICE.stopSpeed * 0.4) {
      s.vx = 0;
      s.vy = 0;
      s.moving = false;
    } else {
      const scale = newSpeed / stoneSpeed(s);
      s.vx *= scale;
      s.vy *= scale;
    }

    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.9;

    // Side boards: a stone that leaves the sheet sideways is out of play,
    // but a gentle kiss off the board keeps the game forgiving.
    if (s.y < SHEET.top + STONE_R) {
      s.y = SHEET.top + STONE_R;
      s.vy = Math.abs(s.vy) * ICE.boardRestitution;
      events.push({ force: 60, x: s.x, y: s.y, board: true });
    }
    if (s.y > SHEET.bottom - STONE_R) {
      s.y = SHEET.bottom - STONE_R;
      s.vy = -Math.abs(s.vy) * ICE.boardRestitution;
      events.push({ force: 60, x: s.x, y: s.y, board: true });
    }
  }

  // Granite on granite: equal masses, near-elastic, with separation so
  // stones never overlap after the hit.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_R * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const along = relVx * nx + relVy * ny;
      if (along < 0) {
        const impulse = -(1 + ICE.restitution) * along / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        a.touched = true;
        b.touched = true;
        // A struck stone keeps a whisper of the striker's rotation.
        if (Math.abs(b.spin) < 0.2) b.spin = a.spin * 0.35;
        if (Math.abs(a.spin) < 0.2) a.spin = b.spin * 0.35;
        events.push({
          force: Math.abs(along),
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
        });
      }
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && stoneSpeed(s) > ICE.stopSpeed);
}

// House rules applied once everything stops: a delivered stone that never
// crossed the far hog line (and touched nothing) is hogged and removed, and
// any stone fully past the back line leaves play.
export function applyRestRules(stones) {
  const removed = [];
  for (const s of stones) {
    if (s.removed) continue;
    if (s.x - STONE_R > SHEET.backX) {
      s.removed = true;
      removed.push({ stone: s, reason: 'through the back' });
    } else if (s.delivered && !s.touched && s.x + STONE_R < SHEET.farHogX) {
      s.removed = true;
      removed.push({ stone: s, reason: 'hogged' });
    }
  }
  return removed;
}

// Who scores the end, and by how much. Only the team holding the stone
// closest to the button scores, one point per stone closer than the best
// opposing stone, counting only stones touching the house.
export function scoreEnd(stones) {
  const counting = stones
    .filter((s) => !s.removed && inHouse(s))
    .map((s) => ({ stone: s, dist: distToButton(s) }))
    .sort((a, b) => a.dist - b.dist);
  if (counting.length === 0) return { team: null, points: 0, counting };
  const winner = counting[0].stone.team;
  const bestOther = counting.find((c) => c.stone.team !== winner);
  const limit = bestOther ? bestOther.dist : Infinity;
  const points = counting.filter((c) => c.stone.team === winner && c.dist < limit).length;
  return { team: winner, points, counting };
}

// Simulate a delivery on empty ice for the dotted aim preview. Sweeping is
// assumed off, so a well-swept stone always outruns its preview: that gap is
// the whole point of the brush.
export function predictPath(angle, power, spin, iceSpeed) {
  const ghost = makeStone('you', SHEET.hackX, SHEET.centreY);
  ghost.delivered = true;
  ghost.spin = spin;
  ghost.vx = Math.cos(angle) * power;
  ghost.vy = Math.sin(angle) * power;
  const points = [];
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 14; step++) {
    stepStones([ghost], dt, 0, iceSpeed);
    if (step % 9 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (stoneSpeed(ghost) <= ICE.stopSpeed) break;
    if (ghost.x > SHEET.backX + 40) break;
  }
  points.push({ x: ghost.x, y: ghost.y, rest: true });
  return points;
}

// Power needed for a stone to stop near targetX on plain ice, from v^2 = 2 a d.
export function powerForDistance(distance, iceSpeed) {
  return Math.sqrt(2 * ICE.friction * iceSpeed * Math.max(10, distance));
}
