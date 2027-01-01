// Match flow: aim, weight, spin, release, sweep, AI reply, scoring.
import { W, H, HACK, HOUSE, ENDS, STONES_PER_TEAM, clamp, seeded } from "./config.js";
import { makeStone, stepStone, collideStones, scoreEnd, previewPath } from "./physics.js";
import { chooseAiShot } from "./ai.js";
import { drawRink } from "./render.js";
import { RinkAudio } from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const audio = new RinkAudio();

const g = {
  seed: clamp(parseInt(params.get("seed") || "7", 10) || 7, 1, 9999),
  time: 0, end: 1, hammer: 0, score: [0, 0], perEnd: [],
  stones: [], trail: [], counting: [], active: null, preview: [],
  turn: 0, thrown: [0, 0], left: [4, 4], weight: 0.66, spin: 1,
  aim: { x: HOUSE.x, y: HOUSE.y }, state: "title", sweeping: false,
  call: "FROSTLINE BUTTON", hint: "Click or press SPACE to start the championship",
  banner: { title: "FROSTLINE BUTTON", sub: "4 ends · hammer last · sweep the aurora lane" },
  difficulty: 0.72, messageTimer: 0
};
const rand = seeded(g.seed * 31 + 5);

function resetEnd() {
  g.stones = []; g.trail = []; g.counting = []; g.active = null;
  g.thrown = [0, 0]; g.left = [STONES_PER_TEAM, STONES_PER_TEAM];
  g.turn = 1 - g.hammer; g.state = "aim";
  g.call = g.turn === 0 ? "YOUR STONE — DRAW TO THE BUTTON" : "AURORA AC TO THROW";
  g.hint = "Mouse aims · W/S or wheel sets weight · Q/E spin · SPACE releases";
  if (g.turn === 1) setTimeout(aiThrow, 900);
}
function resetMatch() {
  g.end = 1; g.hammer = 0; g.score = [0, 0]; g.perEnd = []; g.banner = null;
  resetEnd();
}
function currentAngle() { return Math.atan2(g.aim.y - HACK.y, g.aim.x - HACK.x); }
function updatePreview() {
  g.preview = g.state === "aim" && g.turn === 0
    ? previewPath(HACK.x, HACK.y, currentAngle(), g.weight, g.spin) : [];
}
function release(team, angle, weight, spin, call) {
  const s = makeStone(team, HACK.x, HACK.y);
  const speed = 180 + weight * 760;
  s.vx = Math.cos(angle) * speed; s.vy = Math.sin(angle) * speed;
  s.spin = spin; s.moving = true;
  g.stones.push(s); g.active = s; g.thrown[team]++; g.left[team]--;
  g.state = "sliding"; g.preview = []; g.call = call;
  g.hint = team === 0 ? "Hold SPACE / mouse and wiggle to SWEEP — sweeping bends the line" : "Aurora sweepers at work…";
  audio.ensure(); audio.release();
}
function aiThrow() {
  if (g.state !== "aim" || g.turn !== 1) return;
  const shot = chooseAiShot(g.stones, g.difficulty, rand);
  g.weight = shot.weight; g.spin = shot.spin;
  release(1, shot.angle, shot.weight, shot.spin, "AURORA CALLS: " + shot.call);
}
function finishStone() {
  // Hog-line rule: a stone stopping short of the hog line is removed.
  for (const s of g.stones) if (s.live && s.x < 430 && !s.moving) s.live = false;
  g.active = null; g.sweeping = false;
  const total = g.thrown[0] + g.thrown[1];
  if (total >= STONES_PER_TEAM * 2) return finishEnd();
  // Teams alternate; the hammer team throws the last stone of the end.
  g.turn = total % 2 === 0 ? 1 - g.hammer : g.hammer;
  g.state = "aim";
  g.call = g.turn === 0 ? "YOUR STONE" : "AURORA AC TO THROW";
  g.hint = "Mouse aims · W/S weight · Q/E spin · SPACE releases";
  if (g.turn === 1) setTimeout(aiThrow, 850);
}
function finishEnd() {
  const r = scoreEnd(g.stones);
  g.counting = r.counting;
  if (r.team >= 0) { g.score[r.team] += r.points; g.hammer = 1 - r.team; }
  g.perEnd.push(r.team >= 0 ? r.points : 0);
  g.state = "end";
  g.call = r.team === -1 ? "BLANK END — HAMMER STAYS" : (r.team === 0 ? "YOU SCORE " : "AURORA SCORES ") + r.points;
  g.hint = "Gold-ringed stones count · click for the next end";
  g.banner = { title: g.call, sub: "YOU " + g.score[0] + " — " + g.score[1] + " AURORA AC" };
  audio.score();
  if (g.end >= ENDS) {
    g.state = "over";
    g.banner = { title: g.score[0] >= g.score[1] ? "🏆 FROSTLINE WINS!" : "AURORA AC WINS",
      sub: "Final YOU " + g.score[0] + " — " + g.score[1] + " AURORA · click to play again" };
  }
}

function scene(name) {
  // Deterministic showcase scenes, also used for the entry screenshots.
  g.banner = null; g.end = 3; g.hammer = 0; g.score = [5, 3];
  g.left = [1, 2]; g.thrown = [3, 2]; g.state = "sliding"; g.turn = 0;
  const put = (team, x, y, spin = 1) => { const s = makeStone(team, x, y); s.spin = spin; g.stones.push(s); return s; };
  put(1, HOUSE.x - 52, HOUSE.y - 38, -1); put(0, HOUSE.x + 34, HOUSE.y + 58);
  put(1, HOUSE.x + 96, HOUSE.y - 72, -1); put(0, HOUSE.x - 238, HOUSE.y - 96);
  put(1, HOUSE.x - 300, HOUSE.y + 120, -1);
  g.counting = [g.stones[0]];
  const active = put(0, 690, 392); active.vx = 330; active.vy = -46; active.moving = true;
  g.active = active; g.sweeping = true;
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    g.trail.push({ x: 250 + t * 430, y: 352 + Math.sin(t * 5) * 26 + t * 38, ang: 0.1, age: (1 - t) * 2600 });
  }
  g.call = "SWEEP! DRAW TO THE BUTTON";
  g.hint = "Hold SPACE + wiggle: sweep bends the line";
  g.weight = 0.68; g.spin = 1;
  if (name === "aim") {
    g.state = "aim"; g.active = null; g.sweeping = false;
    g.stones = g.stones.slice(0, 5); g.call = "YOUR STONE — SET THE WEIGHT";
    g.hint = "Mouse aims · W/S weight · Q/E spin · SPACE releases";
    updatePreview();
  }
  if (name === "takeout") {
    g.call = "TAKEOUT! AURORA CALLS THE HIT"; g.weight = 0.9;
    active.team = 1; active.x = 760; active.y = 318; active.vx = 520; active.vy = 18;
  }
  if (name === "score") {
    g.state = "end"; g.active = null; g.sweeping = false; g.end = 4; g.score = [7, 5];
    g.counting = [g.stones[1], g.stones[3]];
    g.banner = { title: "🏆 FROSTLINE WINS!", sub: "Final YOU 7 — 5 AURORA AC · gold stones counted" };
    g.call = "END 4 — YOU SCORE 2"; g.hint = "Closest stones to the button count · click to play again";
  }
  g.frozen = true;
}

canvas.addEventListener("mousemove", e => {
  const r = canvas.getBoundingClientRect();
  g.aim.x = (e.clientX - r.left) * W / r.width;
  g.aim.y = (e.clientY - r.top) * H / r.height;
  if (g.state === "sliding" && g.mouseDown) g.sweeping = true;
  updatePreview();
});
canvas.addEventListener("mousedown", () => { g.mouseDown = true; press(); });
window.addEventListener("mouseup", () => { g.mouseDown = false; if (!g.keySweep) g.sweeping = false; });
canvas.addEventListener("wheel", e => { g.weight = clamp(g.weight - Math.sign(e.deltaY) * 0.03, 0.15, 1); updatePreview(); }, { passive: true });
function press() {
  audio.ensure();
  if (g.state === "title" || g.state === "over") return resetMatch();
  if (g.state === "end") { g.end++; g.banner = null; return resetEnd(); }
  if (g.state === "aim" && g.turn === 0) {
    release(0, currentAngle(), g.weight, g.spin, g.weight > 0.8 ? "TAKEOUT WEIGHT!" : "DRAW TO THE BUTTON");
  } else if (g.state === "sliding") g.sweeping = true;
}
window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (k === " ") { e.preventDefault(); if (g.state === "sliding") { g.keySweep = true; g.sweeping = true; } else press(); }
  if (k === "w") g.weight = clamp(g.weight + 0.03, 0.15, 1);
  if (k === "s") g.weight = clamp(g.weight - 0.03, 0.15, 1);
  if (k === "q") g.spin = -1;
  if (k === "e") g.spin = 1;
  if (k === "1") g.difficulty = 0.45;
  if (k === "2") g.difficulty = 0.72;
  if (k === "3") g.difficulty = 0.92;
  if (k === "m") audio.muted = !audio.muted;
  if (k === "r") resetMatch();
  updatePreview();
});
window.addEventListener("keyup", e => {
  if (e.key === " ") { g.keySweep = false; if (!g.mouseDown) g.sweeping = false; }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now; g.time = now;
  if (!g.frozen) {
    let anyMoving = false;
    for (const s of g.stones) {
      if (!s.live) continue;
      const sweeping = g.sweeping && s === g.active;
      if (stepStone(s, dt, sweeping) > 0) anyMoving = true;
    }
    if (collideStones(g.stones) > 0) audio.clack();
    if (g.active && g.active.moving) {
      g.trail.push({ x: g.active.x, y: g.active.y, ang: Math.atan2(g.active.vy, g.active.vx), age: 0 });
      if (g.sweeping && Math.random() < 0.3) audio.sweep();
    }
    for (const p of g.trail) p.age += dt * 1000;
    g.trail = g.trail.filter(p => p.age < 5200).slice(-260);
    if (g.state === "sliding" && !anyMoving) finishStone();
  }
  drawRink(ctx, g);
  requestAnimationFrame(frame);
}

const sceneName = params.get("scene");
if (sceneName) scene(sceneName); else updatePreview();
window.__game = { g, resetMatch, press, scene, scoreEnd };
requestAnimationFrame(frame);
