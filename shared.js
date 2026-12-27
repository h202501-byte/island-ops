'use strict';
const TAU = Math.PI * 2,
  { cos, sin, hypot, atan2 } = Math;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function seeded(n) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
function coast(a) {
  return (
    2250 +
    156 * sin(3 * a + 0.55) +
    138 * cos(5 * a - 0.8) +
    95 * sin(7 * a + 1.2) +
    70 * cos(9 * a + 1.1) +
    45 * sin(14 * a + 0.4) +
    27 * cos(23 * a - 1)
  );
}
const inland = (x, y) => coast(atan2(y, x)) - hypot(x, y);
const spawn = { x: -coast(Math.PI) + 517, y: 0 };
function generateObjects() {
  const rng = seeded(107),
    objects = [];
  function put(x, y, r, type) {
    if (inland(x, y) < r + 135 || objects.some((o) => hypot(x - o.x, y - o.y) < r + o.r + 17)) return;
    let hp = type === 'tree' ? 145 : 210;
    objects.push({ x, y, r, type, seed: Math.floor(rng() * 500), hp, max: hp, size: 1, flash: 0 });
  }
  // Keep the initial aim lane clear and distribute nearby cover by hand.
  for (let [x, y, r, t] of [
    [-258, -225, 94],
    [-96, -136, 37, 1],
    [189, -470, 76],
    [327, -265, 84],
    [434, -102, 35, 1],
    [694, 3, 99],
    [-294, 48, 60],
    [-214, 174, 58, 1],
    [69, 340, 94],
    [273, 147, 73],
    [455, 57, 53, 1],
    [535, 435, 81],
    [-282, 358, 95],
    [-93, -473, 40, 1],
    [122, -235, 34, 1],
  ])
    put(spawn.x + x, y, r, t ? 'rock' : 'tree');
  for (let i = 0; i < 2600; i++) {
    let x = rng() * 5300 - 2650,
      y = rng() * 5300 - 2650;
    if (Math.abs(x - spawn.x) < 785 && Math.abs(y) < 510) continue;
    if (objects.length >= 380) break;
    const foliage = rng() < 0.55;
    put(x, y, foliage ? 55 + 45 * rng() : 30 + rng() * 33, foliage ? 'tree' : 'rock');
  }
  return objects;
}
// Damage, delay, distance, spread and mobility all use in-game units.
function gun(
  name,
  group,
  cap,
  res,
  damage,
  delay,
  range,
  speed,
  spread,
  reload,
  mobility,
  len,
  tint,
  auto = false,
  pellets = 1,
) {
  return {
    name,
    group,
    cap,
    res,
    damage,
    delay,
    range,
    speed,
    spread,
    reload,
    mobility,
    len,
    tint,
    auto,
    pellets,
  };
}
const weapons = {
  m4: gun('M4A1', 'AR', 30, 120, 22, 0.104, 770, 1900, 0.029, 1.95, 0.95, 97, '#798695', true),
  vector: gun('Vector', 'SMG', 25, 150, 14, 0.059, 445, 1450, 0.053, 1.55, 1.06, 74, '#d2aa57', true),
  awm: gun('AWM', 'SR', 5, 25, 120, 1.38, 1550, 3000, 0.002, 3, 0.76, 125, '#798e4a'),
  sks: gun('SKS', 'DMR', 10, 60, 52, 0.34, 1100, 2400, 0.011, 2.35, 0.87, 108, '#b47a4a'),
  pump: gun('S-12', 'Shotgun', 6, 42, 17, 0.78, 345, 1050, 0.235, 2.65, 0.93, 92, '#ce803e', false, 9),
  p92: gun('P92', '권총', 15, 90, 20, 0.155, 500, 1300, 0.032, 1.23, 1.12, 60, '#637585'),
  eagle: gun('Eagle', '권총', 7, 42, 46, 0.37, 590, 1550, 0.047, 1.68, 1, 66, '#ccd1d9'),
  revolver: gun('R-6', '권총', 6, 36, 59, 0.49, 690, 1400, 0.018, 2.4, 1.03, 72, '#96714a'),
  knife: { name: 'Knife', group: '근접', damage: 56, delay: 0.4, range: 96, mobility: 1.18 },
  frag: { name: 'Frag', group: '투척', cap: 3, damage: 180, delay: 1, range: 495, mobility: 1 },
  smoke: { name: 'Smoke', group: '투척', cap: 2, delay: 1, range: 495, mobility: 1 },
};

// Use whole grams and whole rounds so the host and the equipment screen agree at the limit.
const Gear = {
  limit: 20000,
  defaults: {
    helmet: 2,
    vest: 1,
    primary: 'm4',
    secondary: 'p92',
    frag: 2,
    smoke: 1,
    mainAmmo: 90,
    subAmmo: 30,
  },
  choices: {
    helmet: [0, 1, 2, 3],
    vest: [0, 1, 2, 3],
    primary: ['', 'm4', 'vector', 'awm', 'sks', 'pump'],
    secondary: ['', 'p92', 'eagle', 'revolver'],
  },
  names: {
    helmet: '헬멧',
    vest: '방탄조끼',
    primary: '주무기',
    secondary: '보조무기',
    frag: '수류탄',
    smoke: '연막탄',
    mainAmmo: '주무기 탄약',
    subAmmo: '보조 탄약',
  },
  grams: { helmet: [0, 850, 1600, 2450], vest: [0, 2200, 4250, 6600], frag: 500, smoke: 400 },
  gun: {
    '': [0, 0],
    m4: [3400, 14],
    vector: [2600, 10],
    awm: [5400, 40],
    sks: [4100, 24],
    pump: [3600, 42],
    p92: [900, 10],
    eagle: [1600, 22],
    revolver: [1200, 19],
  },
  vest: [0, 0.1, 0.2, 0.3],
  helmet: [0, 0.2, 0.4, 0.55],
  units(k) {
    return {
      frag: this.grams.frag,
      smoke: this.grams.smoke,
      mainAmmo: this.gun[k.primary][1],
      subAmmo: this.gun[k.secondary][1],
    };
  },
  weight(k) {
    let grams =
      this.grams.helmet[k.helmet] +
      this.grams.vest[k.vest] +
      this.gun[k.primary][0] +
      this.gun[k.secondary][0];
    for (let [key, g] of Object.entries(this.units(k))) grams += g * k[key];
    return grams;
  },
  valid(k) {
    if (!k || typeof k !== 'object' || Object.keys(k).length !== 8) return false;
    for (let [field, options] of Object.entries(this.choices))
      if (!options.includes(k[field])) return false;
    for (let [field, g] of Object.entries(this.units(k))) {
      if (!Number.isSafeInteger(k[field]) || k[field] < 0 || (!g && k[field])) return false;
    }
    return this.weight(k) <= this.limit;
  },
  speed(k) {
    return 1 - (this.weight(k) / this.limit) * 0.35;
  },
  damage(base, helmet, vest) {
    const critical = Math.random() < 0.2;
    const multiplier = critical ? 3 * (1 - this.helmet[helmet]) : 1;
    return { critical, damage: Math.max(1, Math.round(base * multiplier * (1 - this.vest[vest]))) };
  },
};
