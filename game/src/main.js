// FROSTLINE BUTTON - match flow, input and the fixed-step loop.
// A full curling match against the Aurora AC skip: 4 ends, 4 stones a side,
// hammer to the team that did not score, aurora brush trails on every sweep.

import { DIFFICULTY, MATCH, SHEET, TEAMS, VIEW } from './config.js';
import { makeSheetProfile, mulberry32, seedFromQuery } from './random.js';
import {
  anyMoving, applyRestRules, distToButton, inHouse, makeStone,
  predictPath, scoreEnd, stepStones, stoneSpeed,
} from './physics.js';
import { planAiShot, PLAYER_LINES, SKIP_LINES } from './ai.js';
import { drawScene, shotReadout } from './render.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const seed = seedFromQuery(location.search);
const profile = makeSheetProfile(seed);
const rng = mulberry32(seed * 104729 + 7);

const state = {
  profile,
  time: 0,
  phase: 'title', // title | aim | aiThink | slide | endScore | matchEnd
  paused: false,
  help: false,
  stones: [],
  end: 1,
  hammer: 'you',
  score: { you: 0, ai: 0 },
  endScores: [],
  thrown: { you: 0, ai: 0 },
  turn: 'you',
  aim: { angle: 0, power: MATCH.powerDraw, spin: 1 },
  preview: [],
  activeStone: null,
  sweepLevel: 0,
  sweepHold: false,
  mouseWiggle: 0,
  mouse: { x: SHEET.houseX, y: SHEET.centreY },
  trail: [],
  banner: null,
  hint: 'Mouse aim · wheel weight · Q/E handle · SPACE throw',
  call: null,
  aiPlan: null,
  aiTimer: 0,
  settleTimer: 0,
  countingIds: null,
  shotId: null,
  lastEnd: null,
  difficultyIndex: 1,
  difficultyName: DIFFICULTY[1].name,
  stats: { thrown: 0, takeouts: 0, sweptMetres: 0, collisions: 0 },
};

function setBanner(title, sub) {
  state.banner = title ? { title, sub: sub || '' } : null;
}

function refreshPreview() {
  state.preview = predictPath(state.aim.angle, state.aim.power,
    state.aim.spin, profile.iceSpeed);
}

function refreshShotMarker() {
  const inH = state.stones.filter((s) => !s.removed && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  state.shotId = inH.length ? inH[0].id : null;
}

function startMatch() {
  state.end = 1;
  state.hammer = 'you';
  state.score = { you: 0, ai: 0 };
  state.endScores = [];
  state.lastEnd = null;
  state.stats = { thrown: 0, takeouts: 0, sweptMetres: 0, collisions: 0 };
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = { you: 0, ai: 0 };
  state.trail = [];
  state.activeStone = null;
  state.countingIds = null;
  state.shotId = null;
  // The team without the hammer throws first; hammer throws last.
  state.turn = state.hammer === 'you' ? 'ai' : 'you';
  setBanner(`END ${state.end} — ${TEAMS[state.hammer].label} HOLD THE HAMMER`,
    state.hammer === 'you'
      ? 'You throw last. Aurora AC open the end.'
      : 'Aurora AC throw last. You open the end.');
  sfx.hammerBell();
  beginTurn();
}

function beginTurn() {
  refreshShotMarker();
  const total = state.thrown.you + state.thrown.ai;
  if (total >= MATCH.stonesPerTeam * 2) {
    finishEnd();
    return;
  }
  if (state.turn === 'you') {
    state.phase = 'aim';
    state.aim.angle = 0;
    state.aim.power = MATCH.powerDraw;
    refreshPreview();
    const call = suggestPlayerCall();
    state.call = call;
    setBanner(`YOUR STONE ${state.thrown.you + 1} OF ${MATCH.stonesPerTeam} — ${call}`,
      `${PLAYER_LINES[call]} ${shotReadout(state.stones)}`);
    state.hint = 'Mouse aim · wheel weight · Q/E handle · SPACE / click throw';
  } else {
    state.phase = 'aiThink';
    state.aiTimer = 1.15;
    state.aiPlan = planAiShot({
      stones: state.stones,
      end: state.end,
      thrownAi: state.thrown.ai,
      thrownYou: state.thrown.you,
      hammer: state.hammer,
      scoreYou: state.score.you,
      scoreAi: state.score.ai,
      difficulty: DIFFICULTY[state.difficultyIndex],
      iceSpeed: profile.iceSpeed,
      rnd: rng,
    });
    state.call = state.aiPlan.call;
    setBanner(`AURORA AC — ${state.aiPlan.call}`, SKIP_LINES[state.aiPlan.call]);
    state.hint = 'Watch the call. Plan your reply.';
  }
}

function suggestPlayerCall() {
  const inH = state.stones.filter((s) => !s.removed && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const shot = inH[0];
  if (shot && shot.team === 'ai' && distToButton(shot) < 74) return 'TAKEOUT';
  if (shot && shot.team === 'you' && distToButton(shot) < 58) return 'GUARD';
  if (shot && shot.team === 'ai') return 'FREEZE';
  return 'DRAW';
}

function throwStone(team, angle, power, spin) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.delivered = true;
  stone.spin = spin;
  stone.vx = Math.cos(angle) * power;
  stone.vy = Math.sin(angle) * power;
  stone.moving = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.thrown[team]++;
  state.stats.thrown++;
  state.phase = 'slide';
  state.sweepLevel = 0;
  state.settleTimer = 0;
  setBanner(team === 'you' ? 'STONE AWAY — SWEEP IT HOME' : `AURORA AC ${state.call || 'DRAW'} AWAY`,
    team === 'you'
      ? 'Hold SPACE or mouse and wiggle: the brush trail melts friction.'
      : 'Their sweepers are on it. Watch the lane they melt.');
  state.hint = team === 'you'
    ? 'Hold SPACE / mouse + wiggle to sweep'
    : 'Sweeping cuts friction and straightens curl';
  sfx.ensureAudio();
  sfx.releaseWhoosh();
  sfx.startRumble();
  return stone;
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const rec = {
    end: state.end,
    team: result.team,
    points: result.points,
    note: '',
  };
  state.countingIds = new Set(result.counting
    .filter((c) => c.stone.team === result.team)
    .slice(0, result.points)
    .map((c) => c.stone.id));
  if (result.team) {
    state.score[result.team] += result.points;
    rec.note = result.points >= 3
      ? 'A crooked number. The rink feels it.'
      : result.team === state.hammer
        ? 'Scored with the hammer, as drawn up.'
        : 'A steal against the hammer.';
    // Scoring team hands the hammer over.
    state.hammer = result.team === 'you' ? 'ai' : 'you';
    sfx.scoreChime(result.points);
  } else {
    rec.note = 'Nobody counts. The hammer stays where it is.';
  }
  state.endScores[state.end - 1] = rec;
  state.lastEnd = rec;
  state.phase = state.end >= MATCH.ends ? 'matchEnd' : 'endScore';
  setBanner(null);
  state.hint = state.phase === 'matchEnd' ? 'R for a new match' : 'Click or SPACE for the next end';
  refreshShotMarker();
}

function advanceAfterEnd() {
  if (state.phase === 'matchEnd') {
    startMatch();
  } else if (state.phase === 'endScore') {
    state.end++;
    startEnd();
  }
}

// ---- simulation step ----

function step(dt) {
  state.time += dt;

  // Trail particles cool and fade.
  for (const p of state.trail) p.life -= dt * 0.16;
  state.trail = state.trail.filter((p) => p.life > 0);

  if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiPlan) {
      const plan = state.aiPlan;
      throwStone('ai', plan.angle, plan.power, plan.spin);
    }
    return;
  }

  if (state.phase !== 'slide') return;

  // Sweep input: the player wiggles; the rival sweeps to plan, harder when
  // the stone looks light, easing off when it looks heavy.
  let target = 0;
  if (state.turn === 'you') {
    state.mouseWiggle = Math.max(0, state.mouseWiggle - dt * 900);
    if (state.sweepHold) {
      // Holding alone sweeps at club pace; wiggling the mouse pushes to full.
      target = Math.min(1, 0.62 + state.mouseWiggle / 300);
    }
  } else if (state.aiPlan) {
    const stone = state.activeStone;
    const speed = stone ? stoneSpeed(stone) : 0;
    const want = state.aiPlan.sweepPlan;
    target = speed > 60 ? want : want * 0.55;
    if (stone && stone.x > SHEET.houseX - 160 && speed > 190) target = 0.08;
  }
  state.sweepLevel += (target - state.sweepLevel) * Math.min(1, dt * 7);
  if (state.sweepLevel > 0.3 && Math.random() < dt * 7) {
    sfx.brushSwish(state.sweepLevel);
  }

  const sub = 3;
  for (let i = 0; i < sub; i++) {
    const events = stepStones(state.stones, dt / sub, state.sweepLevel, profile.iceSpeed);
    for (const ev of events) {
      if (ev.force > 26) {
        state.stats.collisions++;
        if (ev.force > 120) state.stats.takeouts++;
        sfx.graniteClack(ev.force);
      }
    }
  }

  const stone = state.activeStone;
  if (stone && !stone.removed) {
    const speed = stoneSpeed(stone);
    sfx.updateRumble(speed, state.sweepLevel > 0.15);
    // The brush trail: melted lane painted where the brooms work.
    if (state.sweepLevel > 0.14 && speed > 24) {
      const dirX = stone.vx / speed;
      const dirY = stone.vy / speed;
      state.trail.push({
        x: stone.x + dirX * 30 + (Math.random() * 10 - 5),
        y: stone.y + dirY * 30 + (Math.random() * 16 - 8),
        w: 15 + state.sweepLevel * 17,
        hue: profile.auroraHue + Math.random() * 50 - 25,
        life: 1,
      });
      if (state.trail.length > 420) state.trail.splice(0, state.trail.length - 420);
      state.stats.sweptMetres += speed * dt / 46;
    }
  }

  if (!anyMoving(state.stones)) {
    state.settleTimer += dt;
    if (state.settleTimer > 0.45) {
      sfx.stopRumble();
      const removed = applyRestRules(state.stones);
      if (removed.length) {
        setBanner(removed[0].reason === 'hogged' ? 'HOGGED — STONE REMOVED' : 'THROUGH THE BACK',
          removed[0].reason === 'hogged'
            ? 'It never crossed the far hog line. Sweep harder next time.'
            : 'Too much weight. It flashed through the house.');
      }
      if (state.activeStone) state.activeStone.delivered = false;
      state.activeStone = null;
      state.sweepLevel = 0;
      state.turn = state.turn === 'you' ? 'ai' : 'you';
      // Skip a team that has thrown all its stones (hammer order safety).
      if (state.thrown[state.turn] >= MATCH.stonesPerTeam
        && state.thrown[state.turn === 'you' ? 'ai' : 'you'] < MATCH.stonesPerTeam) {
        state.turn = state.turn === 'you' ? 'ai' : 'you';
      }
      beginTurn();
    }
  } else {
    state.settleTimer = 0;
  }
}

// ---- input ----

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.w / rect.width,
    y: (event.clientY - rect.top) * VIEW.h / rect.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  state.mouseWiggle = Math.min(520,
    state.mouseWiggle + Math.abs(pos.y - state.mouse.y) * 2.2
    + Math.abs(pos.x - state.mouse.x) * 0.4);
  state.mouse = pos;
  if (state.phase === 'aim' && state.turn === 'you') {
    const dx = Math.max(60, pos.x - SHEET.hackX);
    const dy = pos.y - SHEET.centreY;
    state.aim.angle = Math.max(-0.16, Math.min(0.16, Math.atan2(dy, dx)));
    refreshPreview();
  }
});

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  if (state.phase === 'aim') {
    state.aim.power = Math.max(MATCH.powerMin,
      Math.min(MATCH.powerMax, state.aim.power - Math.sign(event.deltaY) * 9));
    refreshPreview();
  }
}, { passive: false });

canvas.addEventListener('mousedown', () => {
  sfx.ensureAudio();
  if (state.phase === 'title') { startMatch(); return; }
  if (state.phase === 'endScore' || state.phase === 'matchEnd') { advanceAfterEnd(); return; }
  if (state.phase === 'aim' && state.turn === 'you') {
    throwStone('you', state.aim.angle, state.aim.power, state.aim.spin);
    state.sweepHold = true;
    return;
  }
  if (state.phase === 'slide') state.sweepHold = true;
});
window.addEventListener('mouseup', () => { state.sweepHold = false; });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ') event.preventDefault();
  sfx.ensureAudio();
  if (key === 'm') { sfx.setMuted(!sfx.isMuted()); return; }
  if (key === 'h') { state.help = !state.help; return; }
  if (key === 'p') { state.paused = !state.paused; return; }
  if (key === 'r') { startMatch(); return; }
  if (key === '1' || key === '2' || key === '3') {
    state.difficultyIndex = Number(key) - 1;
    state.difficultyName = DIFFICULTY[state.difficultyIndex].name;
    setBanner(`RIVAL STRENGTH: ${state.difficultyName}`, 'Sorin adjusts the skip talk accordingly.');
    return;
  }
  if (state.phase === 'title' && (key === ' ' || key === 'enter')) { startMatch(); return; }
  if ((state.phase === 'endScore' || state.phase === 'matchEnd')
    && (key === ' ' || key === 'enter')) { advanceAfterEnd(); return; }
  if (state.phase === 'aim' && state.turn === 'you') {
    if (key === 'q') { state.aim.spin = Math.max(-2, state.aim.spin - 1); refreshPreview(); }
    if (key === 'e') { state.aim.spin = Math.min(2, state.aim.spin + 1); refreshPreview(); }
    if (key === 'w' || key === 'arrowup') {
      state.aim.power = Math.min(MATCH.powerMax, state.aim.power + 8);
      refreshPreview();
    }
    if (key === 's' || key === 'arrowdown') {
      state.aim.power = Math.max(MATCH.powerMin, state.aim.power - 8);
      refreshPreview();
    }
    if (key === 'a' || key === 'arrowleft') {
      state.aim.angle = Math.max(-0.16, state.aim.angle - 0.004);
      refreshPreview();
    }
    if (key === 'd' || key === 'arrowright') {
      state.aim.angle = Math.min(0.16, state.aim.angle + 0.004);
      refreshPreview();
    }
    if (key === ' ' || key === 'enter') {
      throwStone('you', state.aim.angle, state.aim.power, state.aim.spin);
      state.sweepHold = true;
    }
  } else if (state.phase === 'slide' && key === ' ') {
    state.sweepHold = true;
    state.mouseWiggle = Math.min(520, state.mouseWiggle + 190);
  }
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') state.sweepHold = false;
});

// ---- staged screenshot scenes (?shot=cover|aim|sweep|score) ----
// Real game state, arranged so each frame shows the whole story at once:
// sheet from above, house, both teams' stones, brush trail, end/hammer/score.

function placeStone(team, x, y, spin) {
  const stone = makeStone(team, x, y);
  stone.spin = spin || 0;
  stone.angle = (x + y) % 3;
  state.stones.push(stone);
  return stone;
}

function paintTrail(fromX, fromY, toX, toY, bend) {
  const steps = 46;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    state.trail.push({
      x: fromX + (toX - fromX) * t,
      y: fromY + (toY - fromY) * t + Math.sin(t * Math.PI) * bend
        + (i % 3 - 1) * 5,
      w: 17 + Math.sin(t * Math.PI) * 15,
      hue: profile.auroraHue + t * 55,
      life: 0.55 + t * 0.45,
    });
  }
}

function stageShot(name) {
  state.end = 3;
  state.hammer = 'you';
  state.score = { you: 4, ai: 3 };
  state.endScores = [
    { end: 1, team: 'you', points: 2 },
    { end: 2, team: 'ai', points: 3 },
  ];
  state.thrown = { you: 3, ai: 3 };
  state.turn = 'you';

  if (name === 'sweep') {
    // The rival's takeout under full brush: blue stone, violet lane.
    state.turn = 'ai';
    placeStone('you', SHEET.houseX - 14, SHEET.centreY - 12, 1);
    placeStone('you', SHEET.houseX + 40, SHEET.centreY + 38, -1);
    placeStone('ai', SHEET.houseX + 72, SHEET.centreY - 58, 1);
    placeStone('ai', SHEET.houseX - 66, SHEET.centreY + 64, -1);
    placeStone('you', SHEET.houseX - 182, SHEET.centreY + 4, 0);
    const hero = placeStone('ai', 806, SHEET.centreY - 34, -1);
    hero.delivered = true;
    hero.vx = 268;
    hero.vy = 10;
    hero.moving = true;
    state.activeStone = hero;
    state.phase = 'slide';
    state.sweepLevel = 0.85;
    state.call = 'TAKEOUT';
    paintTrail(468, SHEET.centreY - 78, 790, SHEET.centreY - 38, 30);
    setBanner('AURORA AC TAKEOUT — THEIR BRUSH IS MELTING THE LANE',
      'Sweeping straightens curl too: watch the line hold.');
    state.hint = 'Sweeping cuts friction and straightens curl';
  } else if (name === 'cover') {
    // Mid-end fight in the house, your last stone sliding in under the brush.
    placeStone('ai', SHEET.houseX - 18, SHEET.centreY - 26, 1);
    placeStone('you', SHEET.houseX + 30, SHEET.centreY + 34, -1);
    placeStone('ai', SHEET.houseX + 64, SHEET.centreY - 52, 1);
    placeStone('you', SHEET.houseX - 58, SHEET.centreY + 58, 1);
    placeStone('ai', SHEET.houseX - 196, SHEET.centreY - 8, 0); // guard
    placeStone('you', SHEET.houseX - 128, SHEET.centreY + 88, -1);
    const hero = placeStone('you', 742, SHEET.centreY + 26, 1);
    hero.delivered = true;
    hero.vx = 205;
    hero.vy = -14;
    hero.moving = true;
    state.activeStone = hero;
    state.phase = 'slide';
    state.sweepLevel = 0.92;
    state.call = 'DRAW';
    paintTrail(430, SHEET.centreY + 66, 728, SHEET.centreY + 30, -26);
    setBanner('END 3 — HAMMER STONE AWAY, SWEEP IT HOME',
      'The aurora brush trail melts friction: this stone outruns its preview.');
    state.hint = 'Hold SPACE / mouse + wiggle to sweep';
  } else if (name === 'aim') {
    placeStone('ai', SHEET.houseX - 10, SHEET.centreY - 18, 1);
    placeStone('you', SHEET.houseX + 44, SHEET.centreY + 40, -1);
    placeStone('ai', SHEET.houseX - 188, SHEET.centreY + 6, 0);
    placeStone('you', SHEET.houseX - 84, SHEET.centreY - 66, 1);
    paintTrail(520, SHEET.centreY - 58, 856, SHEET.centreY - 14, 18);
    state.phase = 'aim';
    state.aim = { angle: -0.012, power: 348, spin: 1 };
    refreshPreview();
    setBanner('YOUR STONE 4 OF 4 — TAKEOUT',
      'Preview assumes no sweep. Weight, handle and brush decide the rest.');
    state.hint = 'Mouse aim · wheel weight · Q/E handle · SPACE / click throw';
  } else if (name === 'score') {
    state.end = 4;
    state.hammer = 'ai';
    state.score = { you: 6, ai: 5 };
    state.endScores = [
      { end: 1, team: 'you', points: 2 },
      { end: 2, team: 'ai', points: 3 },
      { end: 3, team: 'you', points: 2 },
      { end: 4, team: 'you', points: 2 },
    ];
    state.thrown = { you: 4, ai: 4 };
    placeStone('you', SHEET.houseX - 8, SHEET.centreY - 10, 1);
    placeStone('you', SHEET.houseX + 36, SHEET.centreY + 28, -1);
    placeStone('ai', SHEET.houseX + 70, SHEET.centreY - 44, 1);
    placeStone('ai', SHEET.houseX - 62, SHEET.centreY + 52, -1);
    placeStone('you', SHEET.houseX - 170, SHEET.centreY - 30, 0);
    paintTrail(560, SHEET.centreY + 44, 1006, SHEET.centreY + 6, -20);
    const result = scoreEnd(state.stones);
    state.countingIds = new Set(result.counting
      .filter((c) => c.stone.team === result.team)
      .slice(0, result.points)
      .map((c) => c.stone.id));
    state.lastEnd = {
      end: 4, team: result.team, points: result.points,
      note: 'Counting stones wear gold. Closest to the button takes the end.',
    };
    state.phase = 'matchEnd';
    setBanner(null);
    state.hint = 'R for a new match';
  }
  refreshShotMarker();
}

const shot = params.get('shot');
if (shot) stageShot(shot);

// ---- loop ----

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused && !state.help) {
    if (shot) {
      // Screenshot scenes hold still except for gentle life: aurora, trail
      // shimmer and the counting-stone pulse.
      state.time += dt;
    } else {
      step(dt);
    }
  }
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for the headless playtest: drive the real state machine, no mocks.
window.__game = {
  state,
  startMatch,
  throwNow(power, angle, spin) {
    if (state.phase === 'aim') throwStone('you', angle || 0, power || MATCH.powerDraw, spin ?? 1);
  },
  sweep(level) {
    state.sweepHold = level > 0;
    state.mouseWiggle = level * 520;
  },
  fastForward(seconds) {
    const steps = Math.floor(seconds * 60);
    for (let i = 0; i < steps; i++) step(1 / 60);
  },
  snapshot() {
    return {
      phase: state.phase,
      end: state.end,
      hammer: state.hammer,
      score: { ...state.score },
      thrown: { ...state.thrown },
      turn: state.turn,
      stones: state.stones.filter((s) => !s.removed)
        .map((s) => ({ team: s.team, x: Math.round(s.x), y: Math.round(s.y) })),
      trail: state.trail.length,
      sweepLevel: Math.round(state.sweepLevel * 100) / 100,
      stats: { ...state.stats },
    };
  },
};
