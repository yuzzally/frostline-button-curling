// Overhead rink rendering: bright ice, huge house, readable scoreboard.
import { W, H, SHEET, HOUSE, HACK, STONE_R, TEAMS, WEIGHT_MARKS, seeded } from "./config.js";

function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, color, align = "center", weight = 900) {
  c.fillStyle = color; c.font = weight + " " + size + "px Arial, sans-serif";
  c.textAlign = align; c.textBaseline = "middle"; c.fillText(s, x, y);
}

export function drawRink(c, g) {
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#07182b"); bg.addColorStop(1, "#0d2c47");
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  // Aurora ribbons over the night rink.
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = ["rgba(64,255,190,.20)", "rgba(120,90,255,.18)", "rgba(40,200,255,.16)"][i];
    c.lineWidth = 22 - i * 5; c.beginPath();
    for (let x = 0; x <= W; x += 32) c.lineTo(x, 26 + i * 16 + Math.sin(x / 180 + i * 2 + g.time / 900) * 12);
    c.stroke();
  }
  drawScoreboard(c, g);
  // Ice sheet.
  const ice = c.createLinearGradient(SHEET.x, SHEET.y, SHEET.x, SHEET.y + SHEET.h);
  ice.addColorStop(0, "#f4fbff"); ice.addColorStop(0.5, "#dcefff"); ice.addColorStop(1, "#c7e4f7");
  rr(c, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 26); c.fillStyle = ice; c.fill();
  c.lineWidth = 5; c.strokeStyle = "#7fc4ea"; c.stroke();
  const rand = seeded(g.seed);
  c.fillStyle = "rgba(120,180,220,.35)";
  for (let i = 0; i < 420; i++) c.fillRect(SHEET.x + rand() * SHEET.w, SHEET.y + rand() * SHEET.h, 3, 2);
  // Centre line, hog lines, back line.
  c.strokeStyle = "rgba(30,110,180,.55)"; c.lineWidth = 4;
  c.beginPath(); c.moveTo(SHEET.x + 18, HOUSE.y); c.lineTo(SHEET.x + SHEET.w - 18, HOUSE.y); c.stroke();
  c.strokeStyle = "#e63946"; c.lineWidth = 9;
  [430, HOUSE.x + HOUSE.r + 34].forEach(x => { c.beginPath(); c.moveTo(x, SHEET.y + 8); c.lineTo(x, SHEET.y + SHEET.h - 8); c.stroke(); });
  text(c, "HOG LINE", 430, SHEET.y + 24, 17, "#c81e2e");
  drawHouse(c);
  // Hack.
  c.fillStyle = "#243447"; rr(c, HACK.x - 34, HACK.y - 30, 20, 60, 6); c.fill();
  text(c, "HACK", HACK.x - 24, HACK.y + 52, 15, "#33506e");
  // Brush trail: the swept lane melted into the ice.
  for (const p of g.trail) {
    const a = Math.max(0, 1 - p.age / 5200);
    c.fillStyle = "rgba(20,220,190," + (0.34 * a) + ")";
    c.beginPath(); c.ellipse(p.x, p.y, 30, 15, p.ang, 0, 7); c.fill();
    c.fillStyle = "rgba(255,255,255," + (0.5 * a) + ")";
    c.beginPath(); c.ellipse(p.x, p.y, 17, 7, p.ang, 0, 7); c.fill();
  }
  if (g.preview && g.preview.length) {
    c.fillStyle = "#ff8c1a";
    g.preview.forEach((p, i) => { if (i % 2 === 0) { c.beginPath(); c.arc(p.x, p.y, 5, 0, 7); c.fill(); } });
    const end = g.preview[g.preview.length - 1];
    c.strokeStyle = "#ff8c1a"; c.lineWidth = 4;
    c.beginPath(); c.arc(end.x, end.y, 24, 0, 7); c.stroke();
    text(c, "NO-SWEEP STOP", end.x, end.y - 42, 16, "#b35c00");
  }
  for (const s of g.stones) if (s.live && s !== g.active) drawStone(c, s, g.counting.includes(s));
  if (g.active && g.active.live) { drawSweepers(c, g); drawStone(c, g.active, false); }
  drawControls(c, g);
  if (g.banner) {
    c.fillStyle = "rgba(4,20,38,.82)"; rr(c, 290, 252, 700, 150, 24); c.fill();
    c.strokeStyle = "#ffd166"; c.lineWidth = 4; c.stroke();
    text(c, g.banner.title, 640, 300, 54, "#ffffff");
    text(c, g.banner.sub, 640, 356, 27, "#ffd166");
  }
}

function drawHouse(c) {
  const rings = [[HOUSE.r, "#1d7fe0"], [HOUSE.r * 0.72, "#ffffff"], [HOUSE.r * 0.45, "#e63946"], [HOUSE.r * 0.2, "#ffffff"]];
  for (const [r, col] of rings) { c.fillStyle = col; c.beginPath(); c.arc(HOUSE.x, HOUSE.y, r, 0, 7); c.fill(); }
  c.fillStyle = "#ffd166"; c.beginPath(); c.arc(HOUSE.x, HOUSE.y, 13, 0, 7); c.fill();
  c.strokeStyle = "#8a5a00"; c.lineWidth = 3; c.stroke();
  text(c, "BUTTON", HOUSE.x, HOUSE.y + HOUSE.r + 24, 19, "#0b3f78");
  c.strokeStyle = "rgba(11,63,120,.6)"; c.lineWidth = 3;
  c.beginPath(); c.moveTo(HOUSE.x, SHEET.y + 10); c.lineTo(HOUSE.x, SHEET.y + SHEET.h - 10); c.stroke();
}

function drawScoreboard(c, g) {
  c.fillStyle = "rgba(3,17,32,.92)"; rr(c, 36, 34, 1208, 72, 18); c.fill();
  c.strokeStyle = "#ffd166"; c.lineWidth = 3; c.stroke();
  text(c, "FROSTLINE BUTTON", 58, 70, 34, "#ffffff", "left");
  text(c, "END " + g.end + "/4", 520, 70, 36, "#ffd166");
  text(c, "HAMMER: " + TEAMS[g.hammer].name, 735, 70, 30, g.hammer === 0 ? "#ffb3ba" : "#a9d8ff");
  text(c, "YOU " + g.score[0] + " — " + g.score[1] + " AURORA", 1052, 70, 30, "#ffffff");
}

export function drawStone(c, s, counting) {
  c.fillStyle = "rgba(20,50,80,.28)";
  c.beginPath(); c.ellipse(s.x + 5, s.y + 8, STONE_R, STONE_R * 0.72, 0, 0, 7); c.fill();
  const grad = c.createRadialGradient(s.x - 7, s.y - 8, 4, s.x, s.y, STONE_R + 3);
  grad.addColorStop(0, "#ffffff"); grad.addColorStop(0.55, "#c9d6e2"); grad.addColorStop(1, "#7e93a8");
  c.fillStyle = grad; c.beginPath(); c.arc(s.x, s.y, STONE_R, 0, 7); c.fill();
  c.strokeStyle = "#52687d"; c.lineWidth = 2; c.stroke();
  c.fillStyle = TEAMS[s.team].main;
  c.beginPath(); c.arc(s.x, s.y, 13, 0, 7); c.fill();
  c.strokeStyle = TEAMS[s.team].dark; c.lineWidth = 4;
  c.beginPath(); c.arc(s.x, s.y, 10, s.spin > 0 ? 0.4 : 2.6, s.spin > 0 ? 3.4 : 5.6); c.stroke();
  if (counting) {
    c.strokeStyle = "#ffb703"; c.lineWidth = 5;
    c.beginPath(); c.arc(s.x, s.y, STONE_R + 7, 0, 7); c.stroke();
    text(c, "★", s.x, s.y - STONE_R - 16, 24, "#b35c00");
  }
}

function drawSweeper(c, x, y, team, phase, flip) {
  const bob = Math.sin(phase) * 4;
  c.strokeStyle = "#22384f"; c.lineWidth = 7; c.lineCap = "round";
  c.beginPath(); c.moveTo(x, y + bob); c.lineTo(x - 14 * flip, y + 30); c.stroke();
  c.beginPath(); c.moveTo(x, y + bob); c.lineTo(x + 16 * flip, y + 28); c.stroke();
  c.fillStyle = TEAMS[team].main; rr(c, x - 13, y - 34 + bob, 26, 38, 10); c.fill();
  c.fillStyle = "#f2c49b"; c.beginPath(); c.arc(x, y - 46 + bob, 12, 0, 7); c.fill();
  c.fillStyle = TEAMS[team].dark; c.beginPath(); c.arc(x, y - 52 + bob, 12, Math.PI, 7); c.fill();
  const bx = x + 34 * flip, by = y + 24 + Math.sin(phase * 2) * 7;
  c.strokeStyle = "#6b4a2b"; c.lineWidth = 5;
  c.beginPath(); c.moveTo(x + 8 * flip, y - 12 + bob); c.lineTo(bx, by); c.stroke();
  c.fillStyle = "#14dcbe"; rr(c, bx - 20, by - 7, 40, 14, 7); c.fill();
  c.fillStyle = "rgba(255,255,255,.85)";
  for (let i = 0; i < 5; i++) c.fillRect(bx - 18 + i * 8, by + 7, 4, 9);
}

function drawSweepers(c, g) {
  const s = g.active, a = Math.atan2(s.vy, s.vx) || 0;
  const fx = s.x + Math.cos(a) * 58, fy = s.y + Math.sin(a) * 58;
  const px = -Math.sin(a), py = Math.cos(a);
  drawSweeper(c, fx + px * 44, fy + py * 44, s.team, g.time / 90, 1);
  drawSweeper(c, fx - px * 44, fy - py * 44, s.team, g.time / 90 + 2.4, -1);
  if (g.sweeping) text(c, "SWEEP! SWEEP!", fx, fy - 92, 30, "#0a7a68");
}

function drawControls(c, g) {
  c.fillStyle = "rgba(3,17,32,.92)"; rr(c, 36, 586, 1208, 118, 18); c.fill();
  text(c, g.call, 58, 618, 25, "#ffd166", "left");
  text(c, g.hint, 58, 656, 18, "#d7ecff", "left", 700);
  text(c, "1/2/3 rival · M mute · R restart", 58, 686, 15, "#8fb8d8", "left", 700);
  // Weight gauge with named shot marks.
  const gx = 700, gw = 360, gy = 632;
  text(c, "WEIGHT", gx, 610, 19, "#ffffff", "left");
  c.fillStyle = "#274b6b"; rr(c, gx, gy, gw, 22, 11); c.fill();
  const wg = c.createLinearGradient(gx, 0, gx + gw, 0);
  wg.addColorStop(0, "#39d0ff"); wg.addColorStop(0.65, "#ffd166"); wg.addColorStop(1, "#e63946");
  c.fillStyle = wg; rr(c, gx, gy, gw * g.weight, 22, 11); c.fill();
  for (const m of WEIGHT_MARKS) {
    const x = gx + gw * m.v;
    c.fillStyle = "#ffffff"; c.fillRect(x - 2, gy - 5, 4, 32);
    text(c, m.label, x, gy + 42, 14, "#d7ecff");
  }
  text(c, "SPIN " + (g.spin > 0 ? "↻ IN" : "↺ OUT"), 1150, 618, 21, "#ffffff");
  text(c, "Q/E spin", 1150, 650, 16, "#d7ecff", "center", 700);
  text(c, "W/S weight", 1150, 678, 16, "#d7ecff", "center", 700);
  // Stones left pips.
  text(c, "STONES LEFT", 560, 606, 14, "#d7ecff");
  for (let t = 0; t < 2; t++) for (let i = 0; i < 4; i++) {
    c.fillStyle = i < g.left[t] ? TEAMS[t].main : "rgba(255,255,255,.18)";
    c.beginPath(); c.arc(512 + i * 30, 634 + t * 36, 11, 0, 7); c.fill();
  }
}
