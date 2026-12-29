# FROSTLINE BUTTON — sweep an aurora lane into the ice

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/yuzzally/frostline-button-curling/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/yuzzally/frostline-button-curling/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

Entry for the make.fun competition [Make the best curling game](https://make.fun/c/best-curling-game-20261228-2125) on [make.fun](https://make.fun/?ref=fsk7668w) (referral code `fsk7668w`).

**The hook:** your brush trail is a melted aurora lane. Sweeping cuts friction
and straightens the curl, so a well-swept stone outruns the dotted preview
that assumed no sweeping. Judging the gap between preview and lane is the game.

## The match

- 4 ends, 4 stones per team per end, alternating deliveries
- Hammer (last stone) to the team that did not score; blank ends keep it
- Only the team closest to the button scores, one point per counting stone
- Hogged stones and stones through the back are removed
- Rival skip Ilya Sorin of Aurora AC calls DRAW, GUARD, FREEZE, RAISE or
  TAKEOUT out loud before throwing, at 3 strengths (keys 1/2/3)
- 9,999 seeded sheets (`?seed=1` … `?seed=9999`): ice speed, pebble,
  aurora hue and crowd change per sheet, reproducibly

## Controls

| Input | Action |
|---|---|
| Mouse | Aim the delivery |
| Wheel / W / S | Weight (power), with draw and takeout marks |
| Q / E | Handle: five curl settings, in-turn to out-turn |
| SPACE / click | Throw the stone |
| Hold SPACE or mouse + wiggle | Sweep: melt the aurora lane |
| H / M / P / R | Help / mute / pause / restart |

## Run it

Open `game/index.html` in desktop Chrome, or serve the folder with any static
server. No build step, no network request, no external assets: art is canvas,
sound is synthesised WebAudio (rumble, brush swish, granite clack, chimes).

Hand in / rebuild the dossier (Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source map

- `game/src/config.js` — sheet geometry, ice constants, teams, difficulty
- `game/src/random.js` — seeded sheets
- `game/src/physics.js` — friction, curl, collisions, hog/back rules, scoring
- `game/src/ai.js` — the rival skip's five shot calls
- `game/src/render.js` — sheet, house, stones, sweepers, brush trail, HUD
- `game/src/audio.js` — synthesised sound
- `game/src/main.js` — match flow, input, loop, screenshot scenes
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes the dossier
- `vendor/makefun-game.ts` — the kit library, unchanged

MIT licensed. Original idea, art, names and sounds.
