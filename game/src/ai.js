// Aurora Skip: the CPU opponent. Reads the house, calls a shot, throws it.
import { SHEET, HOUSE, PHYSICS } from './config.js';
import { distanceToButton, inHouse, previewPath } from './physics.js';

// Pick a target and search angle/power/spin combos whose simulated rest
// point lands nearest it (or that knock the target stone away).
export function planCpuShot(stones, stonesLeft, rng) {
  const yours = stones.filter((s) => !s.removed && s.team === 'you' && inHouse(s));
  const mine = stones.filter((s) => !s.removed && s.team === 'cpu' && inHouse(s));
  const yourBest = yours.sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const myBest = mine.sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];

  let call = 'draw';
  let target = { x: HOUSE.x + (rng() - 0.5) * 30, y: HOUSE.y + (rng() - 0.5) * 24 };
  if (yourBest && (!myBest || distanceToButton(yourBest) < distanceToButton(myBest))) {
    if (stonesLeft <= 2 || distanceToButton(yourBest) < 46) {
      call = 'takeout';
      target = { x: yourBest.x, y: yourBest.y };
    } else {
      call = 'freeze';
      target = { x: yourBest.x, y: yourBest.y + 38 };
    }
  } else if (myBest && stonesLeft > 3 && rng() < 0.45) {
    call = 'guard';
    target = { x: myBest.x + (rng() - 0.5) * 20, y: HOUSE.y + 168 };
  }

  const skill = 0.82; // search quality; the rest is human-style wobble
  let best = null;
  for (let ai = -14; ai <= 14; ai++) {
    for (let pi = 0; pi <= 20; pi++) {
      for (const spin of [-0.7, 0, 0.7]) {
        const angle = ai * 0.008;
        const power = 0.30 + pi * 0.035;
        const path = previewPath(angle, power, spin, stones);
        let cost = Math.hypot(path.restX - target.x, path.restY - target.y);
        if (call === 'takeout') cost = path.hit ? cost * 0.4 : cost + 260;
        if (!best || cost < best.cost) best = { angle, power, spin, cost };
      }
    }
  }
  const wobble = (1 - skill) * 0.05;
  return {
    call,
    angle: best.angle + (rng() - 0.5) * wobble,
    power: Math.min(1, Math.max(0.05, best.power + (rng() - 0.5) * wobble * 1.6)),
    spin: best.spin,
    sweepPlan: call === 'draw' || call === 'freeze',
  };
}

export function cpuCallText(call) {
  return {
    draw: 'Aurora Skip calls a DRAW to the button',
    guard: 'Aurora Skip throws a GUARD up front',
    freeze: 'Aurora Skip freezes onto your stone',
    takeout: 'Aurora Skip calls the TAKEOUT',
  }[call] || 'Aurora Skip throws';
}

export { PHYSICS, SHEET };
