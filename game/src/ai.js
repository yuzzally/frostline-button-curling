// Aurora AC skip: reads the house and calls a real curling shot.
import { HOUSE, HACK, clamp } from "./config.js";
import { inHouse } from "./physics.js";

export function chooseAiShot(stones, difficulty, rand) {
  const mine = stones.filter(s => s.live && s.team === 1 && inHouse(s));
  const theirs = stones.filter(s => s.live && s.team === 0 && inHouse(s))
    .sort((a, b) => Math.hypot(a.x - HOUSE.x, a.y - HOUSE.y) - Math.hypot(b.x - HOUSE.x, b.y - HOUSE.y));
  const err = (1 - difficulty) * 0.05;
  let call = "DRAW TO THE BUTTON", target = { x: HOUSE.x, y: HOUSE.y }, weight = 0.66;
  if (theirs.length && (!mine.length || Math.hypot(theirs[0].x - HOUSE.x, theirs[0].y - HOUSE.y) < 70)) {
    call = "TAKEOUT!"; target = theirs[0]; weight = 0.88;
  } else if (mine.length >= 2) {
    call = "GUARD THE HOUSE"; target = { x: HOUSE.x - 250, y: HOUSE.y + (rand() - 0.5) * 90 }; weight = 0.42;
  } else if (mine.length === 1) {
    call = "FREEZE ON IT"; target = { x: mine[0].x - 44, y: mine[0].y }; weight = 0.6;
  }
  const angle = Math.atan2(target.y - HACK.y, target.x - HACK.x) + (rand() - 0.5) * err;
  return { call, angle, weight: clamp(weight + (rand() - 0.5) * err * 2, 0.2, 1), spin: rand() > 0.5 ? 1 : -1 };
}
