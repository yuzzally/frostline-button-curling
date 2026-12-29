// All drawing for FROSTLINE BUTTON: the pebbled sheet from above, the house,
// granite stones with team handles, two sweepers and the aurora brush trail
// their brooms melt into the ice, plus a scoreboard a judge can read at a
// glance: END, HAMMER and SCORE are always on screen.

import { MATCH, SHEET, STONE_R, TEAMS, VIEW } from './config.js';
import { mulberry32 } from './random.js';
import { distToButton, inHouse } from './physics.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---- background: night rink, aurora ribbons, crowd silhouettes ----

function drawBackdrop(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#071426');
  g.addColorStop(0.55, '#0a2038');
  g.addColorStop(1, '#06101f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Aurora ribbons drifting over the rink roof.
  const hue = state.profile.auroraHue;
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    const baseY = 18 + band * 22;
    for (let x = 0; x <= VIEW.w; x += 32) {
      const y = baseY + Math.sin(x / 210 + state.time * 0.35 + band * 1.7) * 13
        + Math.sin(x / 67 + state.time * 0.8) * 4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `hsla(${hue + band * 26}, 92%, ${62 - band * 7}%, ${0.34 - band * 0.08})`;
    ctx.lineWidth = 13 - band * 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Crowd dots along the far boards.
  const rnd = mulberry32(state.profile.crowdSeed);
  for (let i = 0; i < 340; i++) {
    const x = 24 + rnd() * (VIEW.w - 48);
    const y = 66 + rnd() * 26;
    ctx.fillStyle = `hsla(${Math.floor(rnd() * 360)}, 55%, ${52 + rnd() * 26}%, 0.75)`;
    ctx.beginPath();
    ctx.arc(x, y, 2.6 + rnd() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- the sheet ----

function drawSheet(ctx, state) {
  const { left, right, top, bottom, centreY, houseX, houseY, rings } = SHEET;

  // Boards and apron.
  ctx.fillStyle = '#123a5e';
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 18);
  ctx.fill();
  ctx.fillStyle = '#1b5b8f';
  roundRect(ctx, left - 8, top - 8, right - left + 16, bottom - top + 16, 14);
  ctx.fill();

  // Ice with a soft lengthwise sheen.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceef8');
  ice.addColorStop(0.45, '#f2f9fd');
  ice.addColorStop(1, '#d7ecf7');
  ctx.fillStyle = ice;
  ctx.fillRect(left, top, right - left, bottom - top);

  // Pebble sparkle, fixed per seed so the sheet never shimmers.
  const rnd = mulberry32(state.profile.pebbleSeed);
  ctx.fillStyle = 'rgba(120,170,205,0.35)';
  for (let i = 0; i < 900; i++) {
    const x = left + rnd() * (right - left);
    const y = top + rnd() * (bottom - top);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 260; i++) {
    const x = left + rnd() * (right - left);
    const y = top + rnd() * (bottom - top);
    ctx.fillRect(x, y, 2.4, 1.4);
  }

  // Free-guard zone tint between far hog line and house.
  ctx.fillStyle = 'rgba(29,111,209,0.07)';
  ctx.fillRect(SHEET.farHogX, top, houseX - rings[0] - SHEET.farHogX, bottom - top);

  // Lines.
  const line = (x, color, width, dash) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.restore();
  };
  line(SHEET.nearHogX, '#d7263d', 5);
  line(SHEET.farHogX, '#d7263d', 5);
  line(SHEET.backX, '#31597c', 4);
  line(houseX, 'rgba(49,89,124,0.55)', 3);
  ctx.save();
  ctx.strokeStyle = 'rgba(49,89,124,0.4)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(left, centreY);
  ctx.lineTo(right, centreY);
  ctx.stroke();
  ctx.restore();

  // Line labels.
  text(ctx, 'HOG', SHEET.nearHogX, top + 16, 13, '#b51d31', 'center', 800);
  text(ctx, 'HOG', SHEET.farHogX, top + 16, 13, '#b51d31', 'center', 800);
  text(ctx, 'BACK', SHEET.backX, top + 16, 13, '#31597c', 'center', 800);
  text(ctx, 'FREE-GUARD ZONE', (SHEET.farHogX + houseX - rings[0]) / 2, bottom - 15, 12,
    'rgba(29,80,130,0.75)', 'center', 800);

  // The house: four rings and the button.
  const ringColors = ['#1d6fd1', '#ffffff', '#d7263d', '#ffffff'];
  for (let i = 0; i < rings.length; i++) {
    ctx.beginPath();
    ctx.arc(houseX, houseY, rings[i], 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(houseX, houseY, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#123a5e';
  ctx.fill();
  text(ctx, 'BUTTON', houseX, houseY + rings[0] + 17, 12, 'rgba(18,58,94,0.8)', 'center', 800);

  // Hack: the foothold the delivery starts from.
  ctx.fillStyle = '#31597c';
  roundRect(ctx, SHEET.hackX - 26, centreY - 30, 16, 60, 5);
  ctx.fill();
  ctx.fillStyle = '#f2f9fd';
  roundRect(ctx, SHEET.hackX - 22, centreY - 24, 4, 20, 2);
  ctx.fill();
  roundRect(ctx, SHEET.hackX - 22, centreY + 4, 4, 20, 2);
  ctx.fill();
  text(ctx, 'HACK', SHEET.hackX - 18, centreY + 52, 12, 'rgba(18,58,94,0.8)', 'center', 800);
}

// ---- brush trail: the melted aurora lane ----

function drawTrail(ctx, state) {
  for (const p of state.trail) {
    const a = Math.max(0, p.life) * 0.5;
    if (a <= 0.01) continue;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.w, p.w * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = `hsla(${p.hue}, 95%, 66%, ${a})`;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.w * 0.55, p.w * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = `hsla(${p.hue + 40}, 95%, 82%, ${a * 0.9})`;
    ctx.fill();
  }
}

// ---- stones ----

function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,58,94,0.28)';
  ctx.fill();
  // Granite body.
  const g = ctx.createRadialGradient(
    stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_R + 2);
  g.addColorStop(0, '#5b6b78');
  g.addColorStop(0.55, '#33414d');
  g.addColorStop(1, '#1c262f');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,40,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Running band.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R - 3.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(210,230,245,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Team handle, rotated by the stone's spin.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.stone;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = team.stoneLight;
  roundRect(ctx, -11, -4.5, 22, 3.4, 1.7);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
  ctx.fillStyle = team.stoneDark;
  ctx.fill();
  ctx.restore();

  // Counting stones wear a gold ring while the end is being read.
  if (state.countingIds && state.countingIds.has(stone.id)) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 5 + Math.sin(state.time * 5) * 1.2, 0, Math.PI * 2);
    ctx.strokeStyle = '#f5b301';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  // Shot stone marker.
  if (state.shotId === stone.id && inHouse(stone)) {
    text(ctx, 'SHOT', stone.x, stone.y - STONE_R - 13, 12, '#8a6100', 'center', 900);
  }
}

// ---- sweepers ----

function drawSweeper(ctx, x, y, team, phase, lean) {
  const colors = TEAMS[team];
  ctx.save();
  ctx.translate(x, y);
  // Shadow and skates.
  ctx.beginPath();
  ctx.ellipse(2, 16, 15, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,58,94,0.3)';
  ctx.fill();
  // Legs in stride.
  ctx.strokeStyle = '#22384f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(-9 + Math.sin(phase) * 5, 15);
  ctx.moveTo(0, 2);
  ctx.lineTo(9 - Math.sin(phase) * 5, 15);
  ctx.stroke();
  // Jacket in team colours.
  ctx.beginPath();
  ctx.ellipse(lean, -8, 11, 14, lean * 0.03, 0, Math.PI * 2);
  ctx.fillStyle = colors.stone;
  ctx.fill();
  ctx.fillStyle = colors.cloth;
  ctx.fillRect(lean - 11, -4, 22, 4);
  // Head with team cap.
  ctx.beginPath();
  ctx.arc(lean + 2, -26, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f0c8a8';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(lean + 2, -28.5, 7.5, Math.PI, Math.PI * 2);
  ctx.fillStyle = colors.stoneDark;
  ctx.fill();
  ctx.restore();
}

function drawBrush(ctx, state) {
  const stone = state.activeStone;
  if (!stone || stone.removed) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const sweeping = state.sweepLevel > 0.12 && speed > 12;
  const dirX = speed > 1 ? stone.vx / speed : 1;
  const dirY = speed > 1 ? stone.vy / speed : 0;
  const brushX = stone.x + dirX * (STONE_R + 16);
  const brushY = stone.y + dirY * (STONE_R + 16);
  const wag = sweeping ? Math.sin(state.time * 26) * 13 : Math.sin(state.time * 3) * 2;
  const perpX = -dirY;
  const perpY = dirX;

  // Two sweepers flank the stone, brooms working the lane in front of it.
  for (const side of [-1, 1]) {
    const sx = stone.x - dirX * 6 + perpX * side * 34;
    const sy = stone.y - dirY * 6 + perpY * side * 34;
    drawSweeper(ctx, sx, sy, stone.team, state.time * 9 + side, dirX * 3);
    // Broom shaft from hands to brush head.
    const headX = brushX + perpX * (wag + side * 5);
    const headY = brushY + perpY * (wag + side * 5);
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx + dirX * 8, sy - 6);
    ctx.lineTo(headX, headY);
    ctx.stroke();
    // Brush head: a bright pad that glows while it melts the lane.
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(Math.atan2(dirY, dirX));
    ctx.fillStyle = sweeping ? '#ffe066' : '#c8d6e2';
    roundRect(ctx, -5, -15, 10, 30, 4);
    ctx.fill();
    ctx.strokeStyle = sweeping ? '#f5b301' : '#7d97ad';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    if (sweeping) {
      ctx.beginPath();
      ctx.ellipse(headX, headY, 26, 12, Math.atan2(dirY, dirX), 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${state.profile.auroraHue}, 95%, 70%, 0.35)`;
      ctx.fill();
    }
  }
}

// ---- aim preview ----

function drawAim(ctx, state) {
  if (state.phase !== 'aim' || state.turn !== 'you') return;
  const pts = state.preview;
  if (!pts || pts.length < 2) return;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const share = i / pts.length;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.rest ? 9 : 4.5 - share * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = p.rest ? 'rgba(215,38,61,0.9)' : `rgba(215,38,61,${0.75 - share * 0.4})`;
    ctx.fill();
    if (p.rest) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, STONE_R, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(215,38,61,0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  text(ctx, 'preview: no sweep', pts[pts.length - 1].x, pts[pts.length - 1].y + 30,
    12, 'rgba(143,18,36,0.9)', 'center', 800);
}

// ---- HUD: end, hammer, score, stones left, per-end table ----

function hammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = color;
  roundRect(ctx, -3, -2, 6, 20, 3);
  ctx.fill();
  roundRect(ctx, -11, -11, 22, 10, 3);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state) {
  // Top bar.
  ctx.fillStyle = 'rgba(6,20,38,0.88)';
  ctx.fillRect(0, 0, VIEW.w, 62);
  ctx.fillStyle = `hsla(${state.profile.auroraHue}, 90%, 62%, 0.9)`;
  ctx.fillRect(0, 62, VIEW.w, 3);

  text(ctx, 'FROSTLINE BUTTON', 22, 24, 25, '#ffffff', 'left', 900);
  text(ctx, `sheet #${state.profile.seed} · ice ${state.profile.iceSpeed.toFixed(2)}x`,
    22, 47, 13, '#9fc6e8', 'left', 600);

  // END
  text(ctx, `END ${Math.min(state.end, MATCH.ends)}/${MATCH.ends}`, 430, 31, 30,
    '#ffffff', 'center', 900);

  // HAMMER
  const hammerTeam = TEAMS[state.hammer];
  text(ctx, 'HAMMER', 612, 19, 13, '#9fc6e8', 'center', 800);
  hammerIcon(ctx, 540, 40, '#f5b301');
  text(ctx, hammerTeam.label, 628, 42, 20,
    state.hammer === 'you' ? '#ff8fa0' : '#8fc3f5', 'center', 900);

  // SCORE
  text(ctx, 'SCORE', 838, 19, 13, '#9fc6e8', 'center', 800);
  text(ctx, `${TEAMS.you.label} ${state.score.you}`, 762, 42, 23, '#ff8fa0', 'center', 900);
  text(ctx, '—', 838, 42, 23, '#ffffff', 'center', 900);
  text(ctx, `${state.score.ai} ${TEAMS.ai.label}`, 928, 42, 23, '#8fc3f5', 'center', 900);

  // Stones remaining this end, as pips.
  for (const [team, baseX] of [['you', 1052], ['ai', 1152]]) {
    text(ctx, TEAMS[team].label, baseX + 34, 16, 11,
      team === 'you' ? '#ff8fa0' : '#8fc3f5', 'center', 800);
    for (let i = 0; i < MATCH.stonesPerTeam; i++) {
      const left = i >= state.thrown[team];
      ctx.beginPath();
      ctx.arc(baseX + i * 23, 40, 9, 0, Math.PI * 2);
      ctx.fillStyle = left ? TEAMS[team].stone : 'rgba(255,255,255,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Bottom bar: per-end score table + controls hint.
  ctx.fillStyle = 'rgba(6,20,38,0.88)';
  ctx.fillRect(0, VIEW.h - 52, VIEW.w, 52);
  text(ctx, 'ENDS', 22, VIEW.h - 26, 13, '#9fc6e8', 'left', 800);
  for (let e = 0; e < MATCH.ends; e++) {
    const x = 86 + e * 118;
    const rec = state.endScores[e];
    const current = e === state.end - 1 && !rec;
    ctx.fillStyle = current ? 'rgba(245,179,1,0.22)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, x, VIEW.h - 44, 108, 36, 7);
    ctx.fill();
    const label = rec
      ? (rec.team ? `${rec.team === 'you' ? 'YOU' : 'AC'} +${rec.points}` : 'BLANK')
      : (current ? 'PLAYING' : '·');
    text(ctx, `${e + 1}: ${label}`, x + 54, VIEW.h - 26, 14,
      rec && rec.team === 'you' ? '#ff8fa0'
        : rec && rec.team === 'ai' ? '#8fc3f5' : '#dbeaf7',
      'center', 800);
  }
  text(ctx, state.hint, VIEW.w - 22, VIEW.h - 26, 14.5, '#dbeaf7', 'right', 600);
}

// ---- banners and meters ----

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const w = Math.min(880, 240 + state.banner.title.length * 17);
  const x = (VIEW.w - w) / 2;
  ctx.fillStyle = 'rgba(6,20,38,0.82)';
  roundRect(ctx, x, 74, w, state.banner.sub ? 58 : 42, 12);
  ctx.fill();
  ctx.strokeStyle = `hsla(${state.profile.auroraHue}, 90%, 65%, 0.8)`;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, state.banner.title, VIEW.w / 2, state.banner.sub ? 94 : 95, 25,
    '#ffffff', 'center', 900);
  if (state.banner.sub) {
    text(ctx, state.banner.sub, VIEW.w / 2, 119, 15, '#bcd9f2', 'center', 600);
  }
}

function drawMeters(ctx, state) {
  if (state.phase !== 'aim' || state.turn !== 'you') return;
  const { power, spin } = state.aim;
  const x = 56;
  const y = 150;
  ctx.fillStyle = 'rgba(6,20,38,0.82)';
  roundRect(ctx, x - 16, y - 34, 252, 128, 12);
  ctx.fill();
  text(ctx, 'WEIGHT (wheel / W S)', x, y - 14, 13, '#9fc6e8', 'left', 800);
  // Power bar with draw / takeout zones.
  const share = (power - MATCH.powerMin) / (MATCH.powerMax - MATCH.powerMin);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, 220, 16, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + 220, 0);
  grad.addColorStop(0, '#39d98a');
  grad.addColorStop(0.55, '#f5b301');
  grad.addColorStop(1, '#d7263d');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(14, 220 * share), 16, 8);
  ctx.fill();
  const drawX = x + 220 * (MATCH.powerDraw - MATCH.powerMin) / (MATCH.powerMax - MATCH.powerMin);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(drawX - 1.5, y - 4, 3, 24);
  text(ctx, 'draw', drawX, y + 30, 11.5, '#dbeaf7', 'center', 700);
  text(ctx, 'takeout', x + 196, y + 30, 11.5, '#ffb3bd', 'center', 700);
  text(ctx, `${Math.round(power)}`, x + 220, y - 14, 15, '#ffffff', 'right', 900);
  // Spin selector.
  text(ctx, 'HANDLE (Q / E)', x, y + 52, 13, '#9fc6e8', 'left', 800);
  const labels = ['◀◀', '◀', '·', '▶', '▶▶'];
  for (let i = 0; i < 5; i++) {
    const cx = x + 24 + i * 44;
    const active = Math.round(spin) === i - 2;
    ctx.beginPath();
    ctx.arc(cx, y + 76, 15, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#d7263d' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    text(ctx, labels[i], cx, y + 76, 13, '#ffffff', 'center', 900);
  }
}

function drawSweepMeter(ctx, state) {
  if (state.phase !== 'slide') return;
  const x = VIEW.w / 2 - 170;
  const y = VIEW.h - 96;
  ctx.fillStyle = 'rgba(6,20,38,0.82)';
  roundRect(ctx, x - 14, y - 26, 368, 52, 12);
  ctx.fill();
  text(ctx, state.turn === 'you' ? 'SWEEP! hold SPACE / mouse + wiggle' : 'AURORA AC sweeping…',
    VIEW.w / 2, y - 8, 14, '#ffffff', 'center', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y + 4, 340, 13, 7);
  ctx.fill();
  ctx.fillStyle = `hsl(${state.profile.auroraHue}, 92%, 62%)`;
  if (state.sweepLevel > 0.02) {
    roundRect(ctx, x, y + 4, Math.max(12, 340 * state.sweepLevel), 13, 7);
    ctx.fill();
  }
}

// ---- overlays ----

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,14,28,0.72)';
  ctx.fillRect(0, 62, VIEW.w, VIEW.h - 114);
  text(ctx, 'FROSTLINE BUTTON', VIEW.w / 2, 196, 64, '#ffffff', 'center', 900);
  text(ctx, 'Sweep an aurora lane into the ice. Your brush trail melts friction',
    VIEW.w / 2, 248, 21, '#bcd9f2', 'center', 600);
  text(ctx, 'and straightens the curl, so the stone outruns its own preview.',
    VIEW.w / 2, 276, 21, '#bcd9f2', 'center', 600);
  const lines = [
    '4 ends · 4 stones each · hammer throws last · closest stone scores',
    'Mouse aims · wheel sets weight · Q/E sets handle · SPACE throws',
    'While it slides: hold SPACE or mouse and wiggle to sweep',
    '1 / 2 / 3 rival strength · H help · M mute · R restart',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW.w / 2, 336 + i * 34, 19, '#e8f3fc', 'center', 600);
  });
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.fillStyle = `rgba(215,38,61,${pulse})`;
  roundRect(ctx, VIEW.w / 2 - 190, 500, 380, 56, 14);
  ctx.fill();
  text(ctx, 'CLICK OR SPACE TO PLAY', VIEW.w / 2, 528, 23, '#ffffff', 'center', 900);
  text(ctx, `You hold the hammer in end 1 · rival: ${state.difficultyName}`,
    VIEW.w / 2, 592, 16, '#9fc6e8', 'center', 700);
}

function drawEndScore(ctx, state) {
  const rec = state.lastEnd;
  if (!rec) return;
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillRect(0, 62, VIEW.w, VIEW.h - 114);
  const w = 620;
  const x = (VIEW.w - w) / 2;
  ctx.fillStyle = 'rgba(6,20,38,0.92)';
  roundRect(ctx, x, 196, w, 300, 18);
  ctx.fill();
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 3;
  ctx.stroke();
  const title = rec.team
    ? `END ${rec.end}: ${TEAMS[rec.team].label} +${rec.points}`
    : `END ${rec.end}: BLANK`;
  text(ctx, title, VIEW.w / 2, 246, 40,
    rec.team === 'you' ? '#ff8fa0' : rec.team === 'ai' ? '#8fc3f5' : '#ffffff',
    'center', 900);
  text(ctx, rec.note, VIEW.w / 2, 292, 18, '#bcd9f2', 'center', 600);
  text(ctx, `SCORE  YOU ${state.score.you} — ${state.score.ai} AURORA AC`,
    VIEW.w / 2, 344, 27, '#ffffff', 'center', 900);
  if (state.phase === 'matchEnd') {
    const won = state.score.you > state.score.ai;
    const tied = state.score.you === state.score.ai;
    text(ctx, tied ? 'MATCH DRAWN' : won ? 'YOU WIN THE BUTTON 🏆' : 'AURORA AC WIN',
      VIEW.w / 2, 402, 34, '#f5b301', 'center', 900);
    text(ctx, 'Press R or click for a new match on this sheet',
      VIEW.w / 2, 448, 17, '#dbeaf7', 'center', 600);
  } else {
    text(ctx, `Hammer next end: ${TEAMS[state.hammer].label}`,
      VIEW.w / 2, 402, 20, '#f5b301', 'center', 800);
    text(ctx, 'Click or SPACE for the next end', VIEW.w / 2, 448, 17, '#dbeaf7', 'center', 600);
  }
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(4,14,28,0.78)';
  ctx.fillRect(0, 62, VIEW.w, VIEW.h - 114);
  const lines = [
    ['HOW AN END WORKS', 30, '#ffffff'],
    ['Teams alternate stones. The hammer team throws the last stone.', 19, '#e8f3fc'],
    ['Only the team with the stone closest to the button scores,', 19, '#e8f3fc'],
    ['one point per stone closer than the best opposing stone.', 19, '#e8f3fc'],
    ['Score and you lose the hammer. Blank the end and keep it.', 19, '#e8f3fc'],
    ['', 14, '#ffffff'],
    ['THROWING', 30, '#ffffff'],
    ['Mouse aims, wheel or W/S sets weight, Q/E sets the handle (curl).', 19, '#e8f3fc'],
    ['The dotted preview assumes no sweeping. Sweep to outrun it:', 19, '#e8f3fc'],
    ['hold SPACE or the mouse and wiggle side to side. The aurora', 19, '#e8f3fc'],
    ['brush trail is the melted lane: less friction, straighter line.', 19, '#e8f3fc'],
    ['A stone that stops short of the far hog line is hogged and', 19, '#e8f3fc'],
    ['removed. Through the back line is out. Guards protect shot stone.', 19, '#e8f3fc'],
    ['', 14, '#ffffff'],
    ['H close · M mute · P pause · R restart · 1/2/3 rival strength', 17, '#9fc6e8'],
  ];
  lines.forEach(([line, size, color], i) => {
    if (line) text(ctx, line, VIEW.w / 2, 140 + i * 33, size, color, 'center', size > 24 ? 900 : 600);
  });
}

export function drawScene(ctx, state) {
  drawBackdrop(ctx, state);
  drawSheet(ctx, state);
  drawTrail(ctx, state);
  drawAim(ctx, state);
  const sorted = state.stones.filter((s) => !s.removed)
    .slice().sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, state);
  if (state.phase === 'slide' || state.phase === 'aim') drawBrush(ctx, state);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  drawMeters(ctx, state);
  drawSweepMeter(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'endScore' || state.phase === 'matchEnd') drawEndScore(ctx, state);
  if (state.help) drawHelp(ctx, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(4,14,28,0.6)';
    ctx.fillRect(0, 62, VIEW.w, VIEW.h - 114);
    text(ctx, 'PAUSED — P to resume', VIEW.w / 2, VIEW.h / 2, 36, '#ffffff', 'center', 900);
  }
}

// Distance readout used by the banner while stones settle.
export function shotReadout(stones) {
  const inH = stones.filter((s) => !s.removed && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inH.length) return 'House is empty.';
  const best = inH[0];
  return `${TEAMS[best.team].label} hold shot, ${Math.round(distToButton(best))} from the button.`;
}
