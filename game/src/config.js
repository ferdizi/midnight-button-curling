// Midnight Button — arena geometry, teams and tuning constants.
export const VIEW = { w: 1280, h: 800 };

export const SHEET = {
  left: 452, right: 828, top: 64, bottom: 784,
  centerX: 640, hackY: 726, hogNearY: 612, hogFarY: 322,
  teeY: 196, backY: 76,
};

export const HOUSE = { x: 640, y: 196, rings: [122, 82, 42, 15] };
export const STONE_R = 17;
export const STONES_PER_END = 6;
export const TOTAL_ENDS = 4;

export const TEAMS = {
  you: {
    id: 'you', name: 'YOU', club: 'Midnight Button',
    handle: '#ff3355', handleDark: '#b30f30', glow: 'rgba(255,51,85,0.55)',
    text: '#ff7d97',
  },
  cpu: {
    id: 'cpu', name: 'CPU', club: 'Aurora Skip',
    handle: '#ffb400', handleDark: '#b97a00', glow: 'rgba(255,180,0,0.55)',
    text: '#ffd166',
  },
};

export const SHOT_CALLS = [
  { id: 'draw', label: 'DRAW', blurb: 'Glide to the button', power: 0.52 },
  { id: 'guard', label: 'GUARD', blurb: 'Park a shield up front', power: 0.40 },
  { id: 'freeze', label: 'FREEZE', blurb: 'Kiss their stone soft', power: 0.50 },
  { id: 'takeout', label: 'TAKEOUT', blurb: 'Blast it out of the house', power: 0.86 },
];

export const PHYSICS = {
  friction: 92,          // px/s^2 base deceleration on pebbled ice
  sweepFriction: 52,     // sweeping melts a slick lane: far less drag
  curlAccel: 26,         // lateral bend at full spin as the stone slows
  minSpeed: 7,           // below this a stone is at rest
  wallBounce: 0.55,
  stoneBounce: 0.92,     // granite on granite keeps most of the energy
  throwMin: 150,         // px/s at zero charge
  throwMax: 430,         // px/s at full charge
};

export const COLORS = {
  ink: '#eaf3ff', dim: '#9db9dd', faint: '#5f7fae',
  panel: 'rgba(10,24,54,0.92)', panelEdge: '#24509c',
  cyan: '#37e2ff', magenta: '#ff3d9a', lime: '#7dff6a',
  iceTop: '#dff4ff', iceMid: '#a8dcf7', iceBot: '#6fb6e8',
};
