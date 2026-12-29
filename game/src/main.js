// Midnight Button — match flow, input, turns, ends, hammer and scoring.
import { SHEET, HOUSE, TEAMS, SHOT_CALLS, STONES_PER_END, TOTAL_ENDS, PHYSICS } from './config.js';
import { makeStone, stepStones, previewPath, scoreEnd, anyMoving, distanceToButton } from './physics.js';
import { planCpuShot, cpuCallText } from './ai.js';
import { drawGame } from './render.js';
import { unlockAudio, clack, releaseWhoosh, scoreChime, setSweeping } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const state = {
  stones: [], trail: [], particles: [],
  phase: 'aim', end: 1, hammer: 'you', turnTeam: 'cpu',
  scores: { you: 0, cpu: 0 }, endScores: [],
  thrown: { you: 0, cpu: 0 },
  aimAngle: 0, power: 0.52, spin: 0.55, call: 'draw',
  message: '', subMessage: '', preview: null,
  liveStone: null, sweeping: false, countingIds: [],
  callout: null, endResultText: '', cpuPlan: null,
  chargeDir: 1, phaseTimer: 0, frozen: false, lastTrailPos: null,
};

const keys = new Set();
let mouseDown = false;
let rngState = 20261229;
function rng() {
  rngState = (rngState * 16807) % 2147483647;
  return rngState / 2147483647;
}

function say(message, sub = '') {
  state.message = message;
  state.subMessage = sub;
}

function callout(text, color = '#ffd166', ms = 1600) {
  state.callout = { text, color, until: performance.now() + ms };
}

function newMatch() {
  state.scores = { you: 0, cpu: 0 };
  state.endScores = [];
  state.end = 1;
  startEnd('cpu'); // CPU holds hammer first, you throw first
}

function startEnd(hammer) {
  state.hammer = hammer;
  state.stones = [];
  state.trail = [];
  state.particles = [];
  state.thrown = { you: 0, cpu: 0 };
  state.liveStone = null;
  state.countingIds = [];
  state.call = 'draw';
  state.power = 0.52;
  state.spin = 0.55;
  state.aimAngle = 0;
  beginTurn();
  callout(`END ${state.end}`, '#37e2ff', 1400);
}

function beginTurn() {
  const total = state.thrown.you + state.thrown.cpu;
  if (total >= STONES_PER_END * 2) return finishEnd();
  const firstTeam = state.hammer === 'you' ? 'cpu' : 'you';
  state.turnTeam = total % 2 === 0 ? firstTeam : state.hammer;
  state.sweeping = false;
  setSweeping(false);
  if (state.turnTeam === 'you') {
    state.phase = 'aim';
    const left = STONES_PER_END - state.thrown.you;
    say(
      state.hammer === 'you' && left === 1 ? 'Last stone, hammer in hand. Win the end!' : 'Your throw. Call it, aim it, sweep it home.',
      `${left} stone${left === 1 ? '' : 's'} left · dotted line shows the curl · hold S to sweep`,
    );
  } else {
    state.phase = 'cpuAim';
    state.phaseTimer = 1.15;
    state.cpuPlan = planCpuShot(state.stones, STONES_PER_END - state.thrown.cpu, rng);
    state.call = state.cpuPlan.call;
    state.aimAngle = state.cpuPlan.angle;
    state.power = state.cpuPlan.power;
    state.spin = state.cpuPlan.spin;
    say(cpuCallText(state.cpuPlan.call), 'Watch the dotted line, then get ready to answer');
  }
  refreshPreview();
}

function refreshPreview() {
  state.preview = previewPath(state.aimAngle, state.power, state.spin, state.stones);
}

function throwStone(team, angle, power, spin) {
  const stone = makeStone(team, SHEET.centerX, SHEET.hackY);
  const speed = PHYSICS.throwMin + (PHYSICS.throwMax - PHYSICS.throwMin) * power;
  stone.vx = Math.sin(angle) * speed;
  stone.vy = -Math.cos(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  state.stones.push(stone);
  state.liveStone = stone;
  state.thrown[team]++;
  state.phase = 'slide';
  state.lastTrailPos = { x: stone.x, y: stone.y };
  releaseWhoosh();
  say(team === 'you' ? 'Stone away! Sweep to carry it farther.' : 'Aurora stone sliding…',
    team === 'you' ? 'Hold S: sweeping melts a slick lane and straightens the curl' : '');
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.countingIds = result.counting;
  state.endScores[state.end - 1] = { you: result.you, cpu: result.cpu };
  state.scores.you += result.you;
  state.scores.cpu += result.cpu;
  state.phase = 'endScore';
  state.phaseTimer = 3.4;
  state.preview = null;
  if (result.you > 0) {
    state.endResultText = `YOU SCORE ${result.you} ★`;
    state.nextHammer = 'cpu';
    scoreChime(true);
  } else if (result.cpu > 0) {
    state.endResultText = `CPU SCORES ${result.cpu}`;
    state.nextHammer = 'you';
    scoreChime(false);
  } else {
    state.endResultText = 'BLANK END — NO SCORE';
    state.nextHammer = state.hammer;
  }
  say(state.endResultText, 'Green rings mark the counting stones');
}

function afterEnd() {
  if (state.end >= TOTAL_ENDS) {
    state.phase = 'matchEnd';
    say(state.scores.you >= state.scores.cpu ? 'Match over. The button is yours!' : 'Match over. Aurora takes it this time.',
      'Press R for a rematch');
  } else {
    state.end++;
    startEnd(state.nextHammer || 'you');
  }
}

function burst(x, y, color, count = 16, power = 130) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const v = (0.3 + rng()) * power;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      r: 1.6 + rng() * 3.2, life: 0.9, color,
    });
  }
}

function update(dt) {
  // Trail and particles always breathe
  for (const seg of state.trail) seg.a -= dt * 0.16;
  state.trail = state.trail.filter((s) => s.a > 0.04);
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt * 1.4;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.frozen) return;

  if (state.phase === 'aim') {
    if (keys.has('a')) state.spin = Math.max(-1, state.spin - dt * 1.7);
    if (keys.has('d')) state.spin = Math.min(1, state.spin + dt * 1.7);
    if (keys.has('arrowleft')) state.aimAngle -= dt * 0.09;
    if (keys.has('arrowright')) state.aimAngle += dt * 0.09;
    state.aimAngle = Math.max(-0.16, Math.min(0.16, state.aimAngle));
    refreshPreview();
  } else if (state.phase === 'charge') {
    state.power += state.chargeDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.chargeDir = -1; }
    if (state.power <= 0.04) { state.power = 0.04; state.chargeDir = 1; }
    refreshPreview();
  } else if (state.phase === 'cpuAim') {
    state.phaseTimer -= dt;
    refreshPreview();
    if (state.phaseTimer <= 0) {
      const plan = state.cpuPlan;
      throwStone('cpu', plan.angle, plan.power, plan.spin);
    }
  } else if (state.phase === 'slide') {
    const stone = state.liveStone;
    const playerSweep = state.turnTeam === 'you' && (keys.has('s') || mouseDown);
    const cpuSweep = state.turnTeam === 'cpu' && state.cpuPlan && state.cpuPlan.sweepPlan
      && stone && stone.y < 520 && Math.hypot(stone.vx, stone.vy) < 300;
    state.sweeping = Boolean(stone && stone.moving && (playerSweep || cpuSweep));
    setSweeping(state.sweeping);
    const prev = stone ? { x: stone.x, y: stone.y } : null;
    const events = stepStones(state.stones, stone, state.sweeping, dt);
    if (state.sweeping && stone && prev) {
      state.trail.push({ x1: prev.x, y1: prev.y, x2: stone.x, y2: stone.y, a: 1 });
      if (state.trail.length > 220) state.trail.shift();
    }
    for (const ev of events) {
      clack(ev.impact);
      burst(ev.x, ev.y, '#dff4ff', Math.min(26, 8 + ev.impact / 12), 90 + ev.impact * 0.5);
      if (ev.impact > 190) callout('TAKEOUT!', '#ff3d9a');
      else if (ev.impact > 110) callout('CLACK!', '#ffd166', 900);
    }
    if (!anyMoving(state.stones)) settleThrow();
  } else if (state.phase === 'endScore') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) afterEnd();
  }
}

function settleThrow() {
  state.sweeping = false;
  setSweeping(false);
  const stone = state.liveStone;
  if (stone && !stone.removed && stone.y > 580) {
    stone.removed = true;
    callout('HOGGED!', '#ff3355');
    say('Too soft, it never crossed the hog line.', 'That stone is removed from play');
  }
  const result = scoreEnd(state.stones);
  state.countingIds = result.counting;
  const closest = state.stones.filter((s) => !s.removed)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  if (closest && distanceToButton(closest) < 26) {
    callout('ON THE BUTTON! ★', '#7dff6a', 1800);
    burst(HOUSE.x, HOUSE.y, '#7dff6a', 30, 170);
  }
  state.liveStone = null;
  beginTurn();
}

// ---------- input ----------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  if (state.phase !== 'aim') return;
  const pos = canvasPos(event);
  const dy = Math.max(120, SHEET.hackY - pos.y);
  state.aimAngle = Math.max(-0.16, Math.min(0.16, Math.atan2(pos.x - SHEET.centerX, dy)));
});

canvas.addEventListener('mousedown', (event) => {
  unlockAudio();
  mouseDown = true;
  if (state.phase === 'matchEnd') return newMatch();
  if (state.phase === 'aim') {
    // Clicking a shot-call card selects it instead of charging.
    const pos = canvasPos(event);
    const idx = SHOT_CALLS.findIndex((call, i) => {
      const cx = 32 + (i % 2) * 198;
      const cy = 328 + Math.floor(i / 2) * 82;
      return pos.x >= cx && pos.x <= cx + 188 && pos.y >= cy && pos.y <= cy + 72;
    });
    if (idx >= 0) return selectCall(idx);
    state.phase = 'charge';
    state.power = 0.04;
    state.chargeDir = 1;
  }
});

window.addEventListener('mouseup', () => {
  mouseDown = false;
  if (state.phase === 'charge') throwStone('you', state.aimAngle, state.power, state.spin);
});

function selectCall(idx) {
  state.call = SHOT_CALLS[idx].id;
  state.power = SHOT_CALLS[idx].power;
  say(`${SHOT_CALLS[idx].label} called. ${SHOT_CALLS[idx].blurb}.`,
    'White marker on the power bar is the sweet spot');
  refreshPreview();
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  unlockAudio();
  if (key >= '1' && key <= '4' && state.phase === 'aim') selectCall(Number(key) - 1);
  if (key === 'r') newMatch();
  if (key === ' ' && state.phase === 'aim') {
    event.preventDefault();
    state.phase = 'charge';
    state.power = 0.04;
    state.chargeDir = 1;
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ' && state.phase === 'charge') {
    throwStone('you', state.aimAngle, state.power, state.spin);
  }
});

// ---------- screenshot scenes: real game state, frozen mid-action ----------
function placeStone(team, x, y, vx = 0, vy = 0) {
  const stone = makeStone(team, x, y);
  stone.vx = vx; stone.vy = vy;
  stone.moving = Math.hypot(vx, vy) > 0;
  stone.angle = x * 0.01 + y * 0.02;
  state.stones.push(stone);
  return stone;
}

function paintTrail(points) {
  for (let i = 1; i < points.length; i++) {
    state.trail.push({
      x1: points[i - 1][0], y1: points[i - 1][1],
      x2: points[i][0], y2: points[i][1], a: 0.35 + 0.65 * (i / points.length),
    });
  }
}

function setupShot(name) {
  state.frozen = true;
  state.end = 2;
  state.scores = { you: 2, cpu: 0 };
  state.endScores = [{ you: 2, cpu: 0 }];
  state.hammer = 'you';
  if (name === 'cover' || name === '1') {
    state.turnTeam = 'you';
    state.thrown = { you: 4, cpu: 5 };
    state.phase = 'slide';
    state.call = 'draw';
    state.power = 0.54; state.spin = 0.6;
    placeStone('you', 626, 186);
    placeStone('cpu', 678, 216);
    placeStone('you', 586, 234);
    placeStone('cpu', 702, 148);
    placeStone('you', 562, 162);
    placeStone('cpu', 648, 356);
    const live = placeStone('you', 604, 308, 26, -196);
    live.spin = 0.6;
    state.liveStone = live;
    state.sweeping = true;
    paintTrail([[640, 726], [636, 640], [624, 552], [610, 466], [600, 392], [604, 330], [604, 310]]);
    say('SWEEP! Carry it onto the button!', 'Brush trail shining · you hold hammer this end');
    callout('SWEEP!', '#37e2ff', 60000);
  } else if (name === 'aim' || name === '2') {
    state.end = 1;
    state.scores = { you: 0, cpu: 0 };
    state.endScores = [];
    state.hammer = 'cpu';
    state.turnTeam = 'you';
    state.thrown = { you: 2, cpu: 2 };
    state.phase = 'aim';
    state.call = 'draw';
    state.aimAngle = -0.02; state.power = 0.52; state.spin = 0.5;
    placeStone('cpu', 652, 204);
    placeStone('you', 598, 238);
    placeStone('cpu', 596, 360);
    placeStone('you', 700, 160);
    refreshPreview();
    paintTrail([[640, 726], [642, 650], [648, 576], [652, 500]]);
    say('Your throw. Bend it around the guard.', 'Dotted line is the curl · REST ring is where it stops');
  } else if (name === 'takeout' || name === '3') {
    state.turnTeam = 'you';
    state.thrown = { you: 5, cpu: 5 };
    state.phase = 'slide';
    state.call = 'takeout';
    state.power = 0.86; state.spin = -0.3;
    placeStone('you', 600, 220);
    placeStone('cpu', 716, 238);
    placeStone('you', 566, 150);
    const victim = placeStone('cpu', 706, 138, 210, -150);
    const live = placeStone('you', 648, 196, 40, -120);
    state.liveStone = live;
    state.sweeping = true;
    paintTrail([[640, 726], [638, 620], [640, 510], [644, 400], [648, 300], [648, 214]]);
    burst(664, 178, '#dff4ff', 30, 190);
    burst(664, 178, '#ffd166', 14, 130);
    say('TAKEOUT! Their shot stone is gone.', 'Granite on granite · the house is yours to win');
    callout('TAKEOUT!', '#ff3d9a', 60000);
    void victim;
  } else if (name === 'score' || name === '4') {
    state.turnTeam = 'cpu';
    state.thrown = { you: 6, cpu: 6 };
    state.phase = 'endScore';
    state.call = 'draw';
    state.scores = { you: 4, cpu: 0 };
    state.endScores = [{ you: 2, cpu: 0 }, { you: 2, cpu: 0 }];
    state.endResultText = 'YOU SCORE 2 ★';
    placeStone('you', 630, 188);
    placeStone('you', 668, 222);
    placeStone('cpu', 584, 150);
    placeStone('cpu', 706, 262);
    placeStone('you', 640, 352);
    placeStone('cpu', 560, 250);
    paintTrail([[640, 726], [634, 610], [626, 492], [626, 380], [630, 280], [630, 206]]);
    const result = scoreEnd(state.stones);
    state.countingIds = result.counting;
    say('YOU SCORE 2 ★', 'Green rings mark the counting stones');
  }
  const result = scoreEnd(state.stones);
  if (state.phase !== 'endScore') state.countingIds = result.counting;
}

const shot = params.get('shot');
if (shot) setupShot(shot);
else newMatch();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
