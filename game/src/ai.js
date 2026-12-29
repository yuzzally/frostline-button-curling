// The rival skip, Ilya Sorin of Aurora AC. Each turn the skip reads the house
// and calls one of five shots: draw, guard, freeze, raise or takeout. The
// call is shown on screen before the stone is thrown, so the player always
// knows what is coming and can plan the reply.

import { MATCH, SHEET } from './config.js';
import { distToButton, inHouse, powerForDistance } from './physics.js';

function gauss(rnd) {
  // Cheap bell curve from three uniforms, range about -1.5..1.5.
  return (rnd() + rnd() + rnd()) / 3 * 2 - 1;
}

// Decide the rival's delivery. context: {stones, end, thrownAi, thrownYou,
// hammer, scoreYou, scoreAi, difficulty, iceSpeed, rnd}
// Returns {call, angle, power, spin, target:{x,y}, sweepPlan}
export function planAiShot(ctx) {
  const { stones, difficulty, iceSpeed, rnd } = ctx;
  const live = stones.filter((s) => !s.removed);
  const mine = live.filter((s) => s.team === 'ai');
  const theirs = live.filter((s) => s.team === 'you');
  const inHouseStones = live.filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  const shot = inHouseStones[0] || null;
  const iAmShot = shot && shot.team === 'ai';
  const lastStone = ctx.thrownAi === MATCH.stonesPerTeam - 1;
  const guards = theirs.filter((s) => s.x > SHEET.farHogX && s.x < SHEET.houseX - 120
    && Math.abs(s.y - SHEET.centreY) < 90);

  let call = 'DRAW';
  let target = { x: SHEET.houseX, y: SHEET.centreY };
  let powerBoost = 0;

  if (shot && !iAmShot && distToButton(shot) < 74) {
    // The player is counting close: remove the shot stone.
    call = 'TAKEOUT';
    target = { x: shot.x, y: shot.y };
    powerBoost = 118;
  } else if (iAmShot && mine.length >= 1 && !lastStone && guards.length === 0
    && distToButton(shot) < 58) {
    // Counting well: protect it with a centre guard.
    call = 'GUARD';
    target = { x: SHEET.houseX - 196, y: SHEET.centreY + (rnd() * 36 - 18) };
  } else if (shot && !iAmShot && distToButton(shot) >= 74) {
    // Player counts but is beatable: freeze onto their stone or draw past it.
    call = rnd() < 0.5 ? 'FREEZE' : 'DRAW';
    target = call === 'FREEZE'
      ? { x: shot.x - 36, y: shot.y }
      : { x: SHEET.houseX - 12, y: SHEET.centreY + (rnd() * 44 - 22) };
  } else if (mine.length > 0 && guards.length > 0 && rnd() < 0.4) {
    // A player guard sits in the way: raise our own stone behind it.
    const own = mine.slice().sort((a, b) => a.x - b.x)[0];
    call = 'RAISE';
    target = { x: own.x, y: own.y };
    powerBoost = 84;
  } else {
    call = 'DRAW';
    // Draw to the button, or to the open side of the house late in the end.
    const side = lastStone ? 0 : (rnd() * 70 - 35);
    target = { x: SHEET.houseX - 6, y: SHEET.centreY + side };
  }

  // Aim from the hack at the target, then add the skip's honest error.
  const dx = target.x - SHEET.hackX;
  const dy = target.y - SHEET.centreY;
  const distance = Math.hypot(dx, dy);
  const spin = rnd() < 0.5 ? -1.4 : 1.4;
  // Curl bends the stone toward spin sign; aim off by the expected bend.
  const bend = spin * 0.021;
  const angle = Math.atan2(dy, dx) - bend + gauss(rnd) * difficulty.aimError;
  let power = powerForDistance(distance, iceSpeed) + powerBoost;
  power += gauss(rnd) * difficulty.powerError;
  power = Math.max(MATCH.powerMin, Math.min(MATCH.powerMax, power));

  return {
    call,
    angle,
    power,
    spin,
    target,
    // How hard the rival sweepers work, and whether they sweep for line.
    sweepPlan: difficulty.sweep,
  };
}

// A short line of skip talk for the banner, original to this rink.
export const SKIP_LINES = {
  DRAW: 'Sorin calls the draw. Quiet ice, heavy stone.',
  GUARD: 'Sorin calls the guard. The house gets a door.',
  TAKEOUT: 'Sorin calls the takeout. Granite is about to argue.',
  FREEZE: 'Sorin calls the freeze. Kiss it and sit.',
  RAISE: 'Sorin calls the raise. Tap their own stone home.',
};

export const PLAYER_LINES = {
  DRAW: 'Your call: draw it to the button.',
  GUARD: 'Your call: guard the house.',
  TAKEOUT: 'Your call: take theirs out.',
  FREEZE: 'Your call: freeze onto shot stone.',
  RAISE: 'Your call: raise your own stone in.',
};
