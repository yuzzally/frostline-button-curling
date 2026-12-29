// FROSTLINE BUTTON - shared constants for the sheet, the stones and the match.
// The sheet runs left to right on a 1280x720 canvas: hack on the left, house on
// the right, so a whole end reads in one glance from above.

export const VIEW = { w: 1280, h: 720 };

export const SHEET = {
  left: 36,
  right: 1244,
  top: 104,
  bottom: 648,
  centreY: 376,
  hackX: 148,
  nearHogX: 322,
  farHogX: 884,
  backX: 1196,
  houseX: 1052,
  houseY: 376,
  rings: [112, 76, 42, 15], // outer to button
};

export const STONE_R = 17;

// Friction is a plain deceleration. Sweeping melts a lane in front of the
// stone, which drops the deceleration and also straightens the curl, the two
// things a real brush does to pebbled ice.
export const ICE = {
  friction: 58, // px/s^2 on untouched pebble
  sweptFriction: 43, // px/s^2 inside a freshly brushed lane
  curl: 26, // lateral px/s^2 at full spin as the stone dies
  sweptCurlShare: 0.45, // sweeping keeps only this share of the curl
  restitution: 0.93, // stone on stone
  boardRestitution: 0.42, // stone on the side boards
  stopSpeed: 4, // below this the stone is at rest
};

export const MATCH = {
  ends: 4,
  stonesPerTeam: 4,
  powerMin: 195,
  powerMax: 525,
  powerDraw: 326, // roughly button weight from the hack on plain ice
};

export const TEAMS = {
  you: {
    id: 'you',
    label: 'YOU',
    skip: 'Skip Mara Venn',
    stone: '#d7263d',
    stoneDark: '#8f1224',
    stoneLight: '#ff7a8a',
    cloth: '#ffd9de',
  },
  ai: {
    id: 'ai',
    label: 'AURORA AC',
    skip: 'Skip Ilya Sorin',
    stone: '#1d6fd1',
    stoneDark: '#0d3f7d',
    stoneLight: '#7db9f2',
    cloth: '#d8ebff',
  },
};

export const SHOT_CALLS = ['DRAW', 'GUARD', 'TAKEOUT', 'FREEZE', 'RAISE'];

export const DIFFICULTY = [
  { name: 'CLUB', aimError: 0.016, powerError: 17, sweep: 0.35 },
  { name: 'PROVINCIAL', aimError: 0.009, powerError: 10, sweep: 0.6 },
  { name: 'NATIONAL', aimError: 0.0045, powerError: 5.5, sweep: 0.85 },
];
