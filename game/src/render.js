// All drawing: neon arena, pebbled sheet, house, stones, brush trail, HUD.
import { VIEW, SHEET, HOUSE, STONE_R, TEAMS, SHOT_CALLS, COLORS, TOTAL_ENDS, STONES_PER_END } from './config.js';
import { distanceToButton } from './physics.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';
const HEAVY = '"Trebuchet MS", Verdana, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, title) {
  ctx.save();
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = COLORS.cyan;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 16, y + 26);
    ctx.fillStyle = 'rgba(55,226,255,0.35)';
    ctx.fillRect(x + 16, y + 34, w - 32, 2);
  }
  ctx.restore();
}

function label(ctx, text, x, y, size, color, align = 'left', heavy = false) {
  ctx.fillStyle = color;
  ctx.font = `${heavy ? '900 ' : 'bold '}${size}px ${heavy ? HEAVY : FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Deterministic pseudo-random from a seed, for ice pebble and crowd dots.
function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function drawGame(ctx, state, now) {
  drawArena(ctx, now);
  drawSheet(ctx, state);
  drawTrail(ctx, state);
  drawAim(ctx, state, now);
  for (const stone of state.stones) if (!stone.removed) drawStone(ctx, stone, state, now);
  if (state.phase === 'aim' || state.phase === 'charge') drawHackStone(ctx, state, now);
  drawBrooms(ctx, state, now);
  drawParticles(ctx, state);
  drawBanner(ctx, state);
  drawLeftPanel(ctx, state, now);
  drawRightPanel(ctx, state, now);
  if (state.callout && now < state.callout.until) drawCallout(ctx, state, now);
  if (state.phase === 'endScore' || state.phase === 'matchEnd') drawEndOverlay(ctx, state);
}

function drawArena(ctx, now) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#0a1c44');
  g.addColorStop(0.55, '#071231');
  g.addColorStop(1, '#12082e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Floodlight glows
  for (const [x, color] of [[180, 'rgba(55,226,255,0.20)'], [640, 'rgba(255,61,154,0.14)'], [1100, 'rgba(255,180,0,0.16)']]) {
    const glow = ctx.createRadialGradient(x, -40, 10, x, -40, 420);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 420, 0, 840, 420);
  }
  // Crowd sparkle behind the panels
  const rnd = seeded(12345);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * VIEW.w;
    const y = 56 + rnd() * 26;
    ctx.fillStyle = ['#ffd166', '#7dd7ff', '#ff9ec4', '#c9f7c0'][i % 4];
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(now / 700 + i));
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function drawSheet(ctx, state) {
  const { left, right, top, bottom, centerX } = SHEET;
  ctx.save();
  // Boards
  rr(ctx, left - 14, top - 8, right - left + 28, bottom - top + 16, 18);
  ctx.fillStyle = '#123a7d';
  ctx.fill();
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Ice
  const ice = ctx.createLinearGradient(0, top, 0, bottom);
  ice.addColorStop(0, COLORS.iceTop);
  ice.addColorStop(0.45, COLORS.iceMid);
  ice.addColorStop(1, COLORS.iceBot);
  rr(ctx, left, top, right - left, bottom - top, 12);
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.clip();
  // Pebble texture
  const rnd = seeded(777);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 900; i++) {
    ctx.fillRect(left + rnd() * (right - left), top + rnd() * (bottom - top), 2, 2);
  }
  ctx.fillStyle = 'rgba(30,90,160,0.18)';
  for (let i = 0; i < 500; i++) {
    ctx.fillRect(left + rnd() * (right - left), top + rnd() * (bottom - top), 2, 2);
  }
  // Lane sheen down the middle
  const sheen = ctx.createLinearGradient(left, 0, right, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, right - left, bottom - top);
  // Lines
  ctx.strokeStyle = 'rgba(20,70,150,0.65)';
  ctx.lineWidth = 3;
  line(ctx, centerX, top, centerX, bottom);
  ctx.strokeStyle = '#e63950';
  ctx.lineWidth = 5;
  line(ctx, left, SHEET.hogFarY, right, SHEET.hogFarY);
  line(ctx, left, SHEET.hogNearY, right, SHEET.hogNearY);
  ctx.strokeStyle = 'rgba(20,70,150,0.8)';
  ctx.lineWidth = 3;
  line(ctx, left, SHEET.teeY, right, SHEET.teeY);
  line(ctx, left, SHEET.backY, right, SHEET.backY);
  label(ctx, 'HOG LINE', right - 8, SHEET.hogFarY - 14, 13, '#b30f30', 'right');
  label(ctx, 'HOG LINE', right - 8, SHEET.hogNearY + 16, 13, '#b30f30', 'right');
  // House rings: blue, white, red, button
  const ringColors = ['#1c63c7', '#ffffff', '#e63950', '#ffffff'];
  HOUSE.rings.forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,40,90,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#123a7d';
  ctx.fill();
  label(ctx, 'THE HOUSE', centerX, HOUSE.y - HOUSE.rings[0] - 18, 15, '#123a7d', 'center', true);
  // Hack
  ctx.fillStyle = '#123a7d';
  rr(ctx, centerX - 34, SHEET.hackY + 16, 68, 12, 5);
  ctx.fill();
  label(ctx, 'HACK', centerX, SHEET.hackY + 46, 13, '#123a7d', 'center', true);
  // Distance ticks
  ctx.fillStyle = 'rgba(18,58,125,0.75)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  for (let i = 1; i <= 4; i++) {
    const y = SHEET.hackY - i * 105;
    ctx.fillRect(left + 6, y, 16, 3);
    ctx.fillText(`${i * 10}m`, left + 26, y + 4);
  }
  ctx.restore();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawTrail(ctx, state) {
  // The glossy brush trail: swept ice shines cyan and fades slowly.
  ctx.save();
  ctx.lineCap = 'round';
  for (const seg of state.trail) {
    ctx.strokeStyle = `rgba(55,226,255,${0.34 * seg.a})`;
    ctx.lineWidth = 30 * seg.a + 6;
    line(ctx, seg.x1, seg.y1, seg.x2, seg.y2);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * seg.a})`;
    ctx.lineWidth = 9 * seg.a + 2;
    line(ctx, seg.x1, seg.y1, seg.x2, seg.y2);
  }
  ctx.restore();
}

function drawAim(ctx, state, now) {
  if (!state.preview || (state.phase !== 'aim' && state.phase !== 'charge' && state.phase !== 'cpuAim')) return;
  const pts = state.preview.points;
  ctx.save();
  pts.forEach((p, i) => {
    const pulse = 0.65 + 0.35 * Math.sin(now / 160 - i * 0.7);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = state.turnTeam === 'you' ? `rgba(255,51,85,${pulse})` : `rgba(255,180,0,${pulse})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  });
  // Rest-point target ring
  const rx = state.preview.restX;
  const ry = state.preview.restY;
  ctx.beginPath();
  ctx.arc(rx, ry, STONE_R + 5 + 2 * Math.sin(now / 200), 0, Math.PI * 2);
  ctx.strokeStyle = COLORS.magenta;
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'REST', rx, ry - STONE_R - 16, 12, '#b30f6e', 'center', true);
  ctx.restore();
}

export function drawStone(ctx, stone, state, now) {
  const team = TEAMS[stone.team];
  ctx.save();
  // Shadow
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 7, STONE_R, STONE_R * 0.72, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,30,70,0.35)';
  ctx.fill();
  // Counting stones pulse with a lime halo
  if (state.countingIds && state.countingIds.includes(stone.id)) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 6 + 2.5 * Math.sin(now / 180), 0, Math.PI * 2);
    ctx.strokeStyle = COLORS.lime;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  if (state.liveStone === stone && stone.moving) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = team.glow;
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  // Granite body
  const g = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_R + 2);
  g.addColorStop(0, '#f4f7fb');
  g.addColorStop(0.55, '#b9c4d4');
  g.addColorStop(1, '#6d7c92');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#44536b';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Running band
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R - 4, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(68,83,107,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Speckles rotate with the stone so the curl reads visually
  const rnd = seeded(stone.id * 991 + 17);
  ctx.fillStyle = 'rgba(40,55,80,0.5)';
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2 + stone.angle;
    const r = 5 + rnd() * 9;
    ctx.fillRect(stone.x + Math.cos(a) * r, stone.y + Math.sin(a) * r, 2.4, 2.4);
  }
  // Coloured handle: the team colour, impossible to miss when shrunk
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = team.handle;
  ctx.fill();
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  rr(ctx, -9, -3.4, 18, 6.8, 3.4);
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-9, -3.4, 18, 2.2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(stone.x - 5, stone.y - 6, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();
  ctx.restore();
}

function drawHackStone(ctx, state, now) {
  const ghost = {
    id: 999, team: state.turnTeam, x: SHEET.centerX, y: SHEET.hackY,
    angle: state.spin * 1.2 + now / 900, moving: false, removed: false,
  };
  drawStone(ctx, ghost, state, now);
  // Curl arrow showing spin direction
  if (Math.abs(state.spin) > 0.08) {
    const dir = Math.sign(state.spin);
    ctx.save();
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(SHEET.centerX, SHEET.hackY, 30, dir > 0 ? -0.4 : Math.PI + 0.4, dir > 0 ? 1.5 : Math.PI - 1.5, dir < 0);
    ctx.stroke();
    label(ctx, dir > 0 ? 'CURL →' : '← CURL', SHEET.centerX + dir * 74, SHEET.hackY, 14, '#b30f6e', 'center', true);
    ctx.restore();
  }
}

function drawBrooms(ctx, state, now) {
  const stone = state.liveStone;
  if (!stone || !stone.moving || !state.sweeping) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  for (const side of [-1, 1]) {
    const wiggle = Math.sin(now / 42 + side * 2.1) * 9;
    const bx = stone.x + ux * 34 - uy * (side * 20 + wiggle);
    const by = stone.y + uy * 34 + ux * (side * 20 + wiggle);
    ctx.save();
    // Handle
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    line(ctx, bx, by, bx - ux * 16 - uy * side * 66, by - uy * 16 + ux * side * 66);
    // Brush head
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    rr(ctx, -17, -6, 34, 12, 4);
    ctx.fillStyle = side < 0 ? TEAMS.you.handle : COLORS.cyan;
    ctx.fill();
    ctx.strokeStyle = '#0a1c44';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = -14; i <= 14; i += 5) ctx.fillRect(i, 4, 3, 6);
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  ctx.save();
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBanner(ctx, state) {
  ctx.save();
  rr(ctx, 16, 10, VIEW.w - 32, 48, 12);
  const g = ctx.createLinearGradient(0, 0, VIEW.w, 0);
  g.addColorStop(0, '#132e66');
  g.addColorStop(0.5, '#3b1160');
  g.addColorStop(1, '#132e66');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, 'MIDNIGHT BUTTON', 34, 34, 27, '#ffffff', 'left', true);
  label(ctx, 'NEON ARENA CURLING', 36, 52, 11, COLORS.cyan);
  // End + hammer in the middle
  label(ctx, `END ${state.end} / ${TOTAL_ENDS}`, 520, 34, 24, '#ffd166', 'center', true);
  const hammerTeam = TEAMS[state.hammer];
  label(ctx, `🔨 HAMMER: ${hammerTeam.name}`, 712, 34, 17, hammerTeam.text, 'center', true);
  // Big score right
  label(ctx, 'YOU', 1010, 34, 20, TEAMS.you.text, 'right', true);
  label(ctx, `${state.scores.you} — ${state.scores.cpu}`, 1096, 34, 34, '#ffffff', 'center', true);
  label(ctx, 'CPU', 1182, 34, 20, TEAMS.cpu.text, 'left', true);
  ctx.restore();
}

function drawLeftPanel(ctx, state, now) {
  const x = 16;
  const w = 420;
  panel(ctx, x, 70, w, 202, 'SCOREBOARD · 4 ENDS · HAMMER LAST STONE');
  // Table header
  label(ctx, 'TEAM', x + 18, 122, 13, COLORS.dim);
  for (let e = 1; e <= TOTAL_ENDS; e++) {
    label(ctx, `${e}`, x + 196 + e * 38, 122, 15, e === state.end ? '#ffd166' : COLORS.dim, 'center', true);
  }
  label(ctx, 'TOT', x + 396, 122, 13, COLORS.dim, 'right');
  for (const [row, teamId] of [[0, 'you'], [1, 'cpu']]) {
    const team = TEAMS[teamId];
    const y = 152 + row * 44;
    ctx.beginPath();
    ctx.arc(x + 30, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = team.handle;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    label(ctx, team.name, x + 52, y - 8, 19, team.text, 'left', true);
    label(ctx, team.club, x + 52, y + 13, 12, COLORS.dim);
    if (state.hammer === teamId) label(ctx, '🔨', x + 168, y, 18, '#ffd166', 'center');
    for (let e = 1; e <= TOTAL_ENDS; e++) {
      const val = state.endScores[e - 1] ? state.endScores[e - 1][teamId] : null;
      label(ctx, val === null ? '·' : `${val}`, x + 196 + e * 38, y, 21, '#ffffff', 'center', true);
    }
    label(ctx, `${state.scores[teamId]}`, x + 396, y, 26, '#ffffff', 'right', true);
  }
  // Stones remaining as handle dots, one row per team
  label(ctx, 'STONES LEFT', x + 18, 222, 13, COLORS.dim);
  for (const [row, teamId] of [[0, 'you'], [1, 'cpu']]) {
    const left = STONES_PER_END - state.thrown[teamId];
    const y = 242 + row * 20;
    label(ctx, TEAMS[teamId].name, x + 18, y, 12, TEAMS[teamId].text, 'left', true);
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.beginPath();
      ctx.arc(x + 76 + i * 30, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? TEAMS[teamId].handle : 'rgba(120,150,200,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    label(ctx, `${left} to throw`, x + 268, y, 13, COLORS.dim);
  }

  panel(ctx, x, 284, w, 212, 'CALL THE SHOT · KEYS 1-4');
  SHOT_CALLS.forEach((call, i) => {
    const cx = x + 16 + (i % 2) * 198;
    const cy = 328 + Math.floor(i / 2) * 82;
    const active = state.call === call.id && state.turnTeam === 'you';
    rr(ctx, cx, cy, 188, 72, 12);
    ctx.fillStyle = active ? '#7a0f2e' : 'rgba(24,52,110,0.85)';
    ctx.fill();
    ctx.strokeStyle = active ? TEAMS.you.handle : COLORS.panelEdge;
    ctx.lineWidth = active ? 3.4 : 2;
    ctx.stroke();
    label(ctx, `${i + 1} ${call.label}`, cx + 14, cy + 22, 19, active ? '#ffffff' : COLORS.ink, 'left', true);
    label(ctx, call.blurb, cx + 14, cy + 48, 12.5, active ? '#ffc4d1' : COLORS.dim);
  });

  panel(ctx, x, 504, w, 146, 'SKIP’S CALL');
  wrapText(ctx, state.message, x + 18, 550, w - 36, 21, 19, '#ffffff', true);
  wrapText(ctx, state.subMessage, x + 18, 610, w - 36, 18, 14, COLORS.dim, false);

  panel(ctx, x, 658, w, 128, 'HOW TO PLAY');
  const lines = [
    'Mouse: aim the dotted line    A / D: curl',
    'Hold SPACE: charge power, release to throw',
    'Hold S while sliding: sweep, stone runs farther',
    'Closest stone scores. Hammer throws last.',
  ];
  lines.forEach((text, i) => label(ctx, text, x + 18, 712 + i * 20, 14.5, COLORS.ink));
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, size, color, heavy) {
  ctx.fillStyle = color;
  ctx.font = `${heavy ? '900 ' : 'bold '}${size}px ${heavy ? HEAVY : FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const words = String(text || '').split(' ');
  let lineText = '';
  let yy = y;
  for (const word of words) {
    const trial = lineText ? `${lineText} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && lineText) {
      ctx.fillText(lineText, x, yy);
      yy += lineHeight;
      lineText = word;
    } else lineText = trial;
  }
  if (lineText) ctx.fillText(lineText, x, yy);
}

function drawRightPanel(ctx, state, now) {
  const x = 844;
  const w = 420;
  panel(ctx, x, 70, w, 252, 'HOUSE ZOOM · WHO IS COUNTING?');
  drawHouseZoom(ctx, state, x + 128, 196, 0.78, now);
  // Counting list
  const live = state.stones.filter((s) => !s.removed)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))
    .slice(0, 5);
  label(ctx, 'CLOSEST STONES', x + 252, 116, 13, COLORS.dim);
  if (live.length === 0) label(ctx, 'house is empty', x + 252, 142, 14, COLORS.faint);
  live.forEach((stone, i) => {
    const y = 142 + i * 34;
    ctx.beginPath();
    ctx.arc(x + 264, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[stone.team].handle;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const counting = state.countingIds && state.countingIds.includes(stone.id);
    label(ctx, `${i + 1}. ${TEAMS[stone.team].name}`, x + 284, y, 15, TEAMS[stone.team].text, 'left', true);
    label(ctx, counting ? '★ SCORE' : `${Math.round(distanceToButton(stone))}cm`, x + 404, y, 13,
      counting ? COLORS.lime : COLORS.dim, 'right', counting);
  });

  panel(ctx, x, 334, w, 196, 'THROW CONTROLS');
  // Power meter
  label(ctx, 'POWER', x + 18, 384, 14, COLORS.dim, 'left', true);
  rr(ctx, x + 18, 398, w - 36, 28, 9);
  ctx.fillStyle = 'rgba(20,44,96,0.9)';
  ctx.fill();
  const pw = (w - 36) * Math.min(1, state.power);
  const pg = ctx.createLinearGradient(x + 18, 0, x + w - 18, 0);
  pg.addColorStop(0, '#37e2ff');
  pg.addColorStop(0.55, '#7dff6a');
  pg.addColorStop(0.8, '#ffd166');
  pg.addColorStop(1, '#ff3355');
  rr(ctx, x + 18, 398, Math.max(14, pw), 28, 9);
  ctx.fillStyle = pg;
  ctx.fill();
  // Sweet-spot marker for the called shot
  const call = SHOT_CALLS.find((c) => c.id === state.call);
  if (call) {
    const mx = x + 18 + (w - 36) * call.power;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx - 2, 392, 4, 40);
    label(ctx, `${call.label} ZONE`, mx, 444, 12, '#ffffff', 'center', true);
  }
  label(ctx, `${Math.round(state.power * 100)}%`, x + w - 18, 384, 17, '#ffffff', 'right', true);
  // Curl dial
  label(ctx, 'CURL', x + 18, 472, 14, COLORS.dim, 'left', true);
  rr(ctx, x + 92, 460, 220, 22, 11);
  ctx.fillStyle = 'rgba(20,44,96,0.9)';
  ctx.fill();
  ctx.fillStyle = COLORS.magenta;
  const curlX = x + 92 + 110 + state.spin * 104;
  ctx.beginPath();
  ctx.arc(curlX, 471, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, '◀ A', x + 92, 500, 13, COLORS.dim, 'center', true);
  label(ctx, 'STRAIGHT', x + 202, 500, 12, COLORS.faint, 'center', true);
  label(ctx, 'D ▶', x + 312, 500, 13, COLORS.dim, 'center', true);
  // Sweep meter
  const sweepOn = state.sweeping && state.liveStone && state.liveStone.moving;
  rr(ctx, x + 330, 452, 74, 58, 10);
  ctx.fillStyle = sweepOn ? '#0b5f7d' : 'rgba(24,52,110,0.85)';
  ctx.fill();
  ctx.strokeStyle = sweepOn ? COLORS.cyan : COLORS.panelEdge;
  ctx.lineWidth = sweepOn ? 3.4 : 2;
  ctx.stroke();
  label(ctx, '🧹', x + 367, 472, 24, '#ffffff', 'center');
  label(ctx, sweepOn ? 'SWEEP!' : 'HOLD S', x + 367, 498, 12, sweepOn ? COLORS.cyan : COLORS.dim, 'center', true);

  panel(ctx, x, 542, w, 244, 'MATCH CENTRE');
  const rows = [
    ['END', `${state.end} of ${TOTAL_ENDS}`],
    ['HAMMER (LAST STONE)', TEAMS[state.hammer].name],
    ['THROWING NOW', state.turnTeam === 'you' ? 'YOU 🔴' : 'CPU 🟡'],
    ['SHOT CALLED', (state.call || 'draw').toUpperCase()],
    ['STONES IN HOUSE', `${state.stones.filter((s) => !s.removed && distanceToButton(s) <= HOUSE.rings[0] + 7).length}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 592 + i * 38;
    label(ctx, k, x + 18, y, 13.5, COLORS.dim, 'left', true);
    label(ctx, v, x + w - 18, y, 18, '#ffffff', 'right', true);
    if (i < rows.length - 1) {
      ctx.fillStyle = 'rgba(36,80,156,0.6)';
      ctx.fillRect(x + 18, y + 18, w - 36, 1.6);
    }
  });
}

function drawHouseZoom(ctx, state, cx, cy, scale, now) {
  const ringColors = ['#1c63c7', '#ffffff', '#e63950', '#ffffff'];
  HOUSE.rings.forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,200,255,0.7)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#123a7d';
  ctx.fill();
  for (const stone of state.stones) {
    if (stone.removed) continue;
    const dx = (stone.x - HOUSE.x) * scale;
    const dy = (stone.y - HOUSE.y) * scale;
    if (Math.hypot(dx, dy) > HOUSE.rings[0] * scale + 16) continue;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 11, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[stone.team].handle;
    ctx.fill();
    ctx.strokeStyle = state.countingIds && state.countingIds.includes(stone.id) ? COLORS.lime : '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
}

function drawCallout(ctx, state, now) {
  const left = state.callout.until - now;
  const alpha = Math.min(1, left / 350);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `900 44px ${HEAVY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(5,16,44,0.9)';
  ctx.strokeText(state.callout.text, SHEET.centerX, 452);
  ctx.fillStyle = state.callout.color || '#ffd166';
  ctx.fillText(state.callout.text, SHEET.centerX, 452);
  ctx.restore();
}

function drawEndOverlay(ctx, state) {
  ctx.save();
  rr(ctx, SHEET.left + 26, 300, SHEET.right - SHEET.left - 52, 238, 18);
  ctx.fillStyle = 'rgba(6,18,48,0.93)';
  ctx.fill();
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 3;
  ctx.stroke();
  const cx = SHEET.centerX;
  if (state.phase === 'matchEnd') {
    const won = state.scores.you > state.scores.cpu;
    const tied = state.scores.you === state.scores.cpu;
    label(ctx, tied ? 'MATCH DRAWN' : won ? '🏆 YOU WIN THE MATCH' : 'CPU WINS THE MATCH',
      cx, 352, 27, won ? COLORS.lime : '#ffd166', 'center', true);
    label(ctx, `${state.scores.you} — ${state.scores.cpu}`, cx, 404, 52, '#ffffff', 'center', true);
    label(ctx, 'Press R or click for a rematch', cx, 462, 16, COLORS.dim, 'center');
  } else {
    label(ctx, `END ${state.end} COMPLETE`, cx, 344, 25, COLORS.cyan, 'center', true);
    label(ctx, state.endResultText, cx, 392, 26, '#ffffff', 'center', true);
    label(ctx, `MATCH  YOU ${state.scores.you} — ${state.scores.cpu} CPU`, cx, 438, 21, '#ffd166', 'center', true);
    label(ctx, state.end >= TOTAL_ENDS ? 'Final result…' : 'Next end starting… hammer swaps', cx, 478, 15, COLORS.dim, 'center');
  }
  ctx.restore();
}
