'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const src = ['shared.js', 'arena.js']
  .map((f) => fs.readFileSync(__dirname + '/../' + f, 'utf8'))
  .join('\n');
const context = vm.createContext({});
const { Arena, Gear, spawn, weapons } = vm.runInContext(src + '\n({Arena,Gear,spawn,weapons})', context);
const setRandom = (n) => vm.runInContext('Math.random=()=>' + n, context);
setRandom(0.5);
const create = (n = 2, mode = 'solo', kit = {}) =>
  new Arena(
    Array.from({ length: n }, (_, i) => ({
      id: 'p' + i,
      name: 'player' + i,
      team: i % 2 ? 'B' : 'A',
      kit: { ...Gear.defaults, ...kit },
    })),
    mode,
  );
const step = (a, t = 1) => {
  for (let i = 0; i < t; i++) a.tick(1 / 60);
};
const aim = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
const shoot = (a, i = 0, j = 1, opts = {}) => {
  let p = a.players[i],
    q = a.players[j];
  a.input(p.id, { angle: aim(p, q), fire: true, ...opts });
};
const tests = [];
function test(name, fn) {
  tests.push([name, fn]);
}

test('six members, all spawn patterns and scores', () => {
  for (let n = 2; n <= 6; n++)
    for (let mode of ['solo', 'team']) {
      const a = create(n, mode);
      assert.equal(a.phase, 'countdown');
      for (let r = 0; r < 6; r++) {
        assert.equal(a.players.length, n);
        for (const p of a.players) {
          for (const q of a.players) if (q !== p) assert(Math.hypot(q.x - p.x, q.y - p.y) > 210);
          for (const o of a.objects) assert(Math.hypot(p.x - o.x, p.y - o.y) > o.r + 54);
        }
        step(a, 180);
        assert.equal(a.phase, 'play');
        a.time = 0.001;
        if (mode === 'team' && n % 2 === 1) a.players.at(-1).hp = 0;
        step(a);
        assert.equal(a.phase, 'between');
        assert.equal(a.winner, '');
        step(a, 180);
        assert.equal(a.phase, 'countdown');
      }
    }
});

test('round wins, equipment refresh, hit and cover deltas', () => {
  const a = create();
  for (let r = 1; r <= 2; r++) {
    assert.equal(a.round, r);
    a.input('p0', { fire: true });
    step(a, 180);
    assert.equal(a.snapshot().players[0].ammo, 30);
    assert.equal(a.players[1].hp, 100);
    assert.equal(a.objects[0].hp, a.objects[0].max);
    a.cover(0, 500);
    shoot(a, 0, 1, { held: true });
    step(a, 30);
    // Stop firing after the fifth shot, then let the last rounds arrive.
    a.input('p0', { held: false });
    assert.equal(a.players[0].stock[0].ammo, 25);
    assert(a.players[1].hp > 0);
    step(a, 12);
    const s = a.snapshot();
    assert.equal(s.events.filter((e) => e.type === 'hit').length, 5);
    assert.equal(s.changes[0][1], 0);
    assert.equal(s.players[0].ammo, 25);
    assert.equal(a.snapshot().changes.length, 0);
    assert.equal(a.snapshot().events.length, 0);
    assert.equal(a.scores.p0, r);
    assert.equal(a.phase, r === 1 ? 'between' : 'over');
    step(a, 180);
  }
  assert.equal(a.winner, 'p0');
});

test('team friendly fire off, no premature win, last side wins', () => {
  const a = create(6, 'team');
  step(a, 180);
  const [p, q, buddy] = a.players;
  buddy.x = (p.x + q.x) / 2;
  buddy.y = (p.y + q.y) / 2;
  shoot(a);
  step(a, 15);
  assert.equal(buddy.hp, 100);
  assert.equal(q.hp, 80);
  q.hp = 0;
  step(a);
  assert.equal(a.phase, 'play');
  for (const p of a.players) if (p.team === 'B') p.hp = 0;
  step(a);
  assert.equal(a.winner, 'A');
  assert.equal(a.scores.A, 1);
  step(a, 360);
  const another = a.players[3];
  another.hp = 94;
  a.time = 0.01;
  step(a);
  assert.equal(a.winner, 'A');
  assert.equal(a.scores.A, 2);
  assert.equal(a.phase, 'over');
});

test('simultaneous lethal shots draw', () => {
  const a = create(2, 'solo', { primary: 'awm', vest: 0 });
  step(a, 180);
  shoot(a);
  shoot(a, 1, 0);
  step(a, 10);
  assert.equal(a.phase, 'between');
  assert.equal(a.winner, '');
  assert.equal(a.scores.p0, 0);
  assert.equal(a.scores.p1, 0);
});

test('20% cutoff and critical-only helmet mitigation', () => {
  for (const roll of [0.19999, 0.2, 0.8])
    for (let helmet = 0; helmet <= 3; helmet++) {
      setRandom(roll);
      const a = create(2, 'solo', { helmet, vest: 0 });
      step(a, 180);
      shoot(a);
      step(a, 15);
      const event = a.snapshot().events.find((e) => e.type === 'hit');
      assert.equal(event.critical, roll < 0.2);
      assert.equal(event.damage, roll < 0.2 ? Math.round(66 * (1 - Gear.helmet[helmet])) : 22);
    }
  setRandom(0.5);
});

test('forfeit when a whole side leaves', () => {
  const a = create(6, 'team');
  a.remove('missing');
  a.remove('p1');
  a.remove('p3');
  assert.equal(a.phase, 'countdown');
  a.remove('p5');
  assert.equal(a.phase, 'over');
  assert.equal(a.scores.A, 2);
  const b = create(6);
  step(b, 180);
  for (let i = 1; i < 5; i++) b.remove('p' + i);
  assert.equal(b.phase, 'play');
  b.remove('p5');
  assert.equal(b.phase, 'over');
  assert.equal(b.winner, 'p0');
});

test('missing weapons, knife, empty ammo, invalid input and movement', () => {
  const a = create(2, 'solo', {
    primary: '',
    secondary: '',
    mainAmmo: 0,
    subAmmo: 0,
    frag: 0,
    smoke: 0,
  });
  step(a, 180);
  a.input('p0', { slot: 0, angle: Infinity, dx: NaN, dy: NaN });
  a.input('p0', { slot: 4 });
  step(a);
  assert.equal(a.snapshot().players[0].weapon, 'knife');
  assert(Number.isFinite(a.players[0].x));
  a.players[1].x = a.players[0].x + 92;
  a.players[1].y = a.players[0].y;
  shoot(a);
  step(a);
  assert(a.players[1].hp < 100);
  const speed = (vest) => {
    const m = create(1, 'training', { vest });
    m.input('p0', { dx: 1e5, dy: 0, run: true });
    step(m, 15);
    const p = m.players[0];
    assert(p.energy < 100);
    return p.x - spawn.x;
  };
  assert(speed(3) < speed(0));
});

test('ammo, reload, smoke and training death', () => {
  const a = create(1, 'training', { mainAmmo: 32 });
  const p = a.players[0];
  assert.equal(p.angle, -0.55);
  assert.equal(a.time, 0);
  a.input('p0', { held: true, angle: 0 });
  step(a, 15);
  a.input('p0', { held: false, reload: true });
  step(a);
  assert(p.reload > 0);
  step(a, 125);
  assert.equal(p.stock[0].ammo, 29);
  assert.equal(p.stock[0].res, 0);
  a.input('p0', { fire: true, slot: 4 });
  step(a, 36);
  assert(a.snapshot().events.some((e) => e.type === 'smoke'));
  step(a, 40);
  a.input('p0', { slot: 3, fire: true, distance: 0 });
  step(a, 36);
  assert(p.hp < 100);
  p.hp = 0;
  step(a);
  assert.equal(a.phase, 'play');
  assert.equal(a.round, 2);
  assert.equal(a.players[0].hp, 100);
  step(a, 7400);
  assert.equal(a.round, 2);
});

test('cover blocks fire, shrinks and disappears', () => {
  const a = create(2, 'solo', { primary: 'awm' });
  step(a, 180);
  const [p, q] = a.players;
  a.objects = [{ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, hp: 145, max: 145, r: 80, size: 1 }];
  shoot(a);
  step(a, 5);
  assert.equal(a.snapshot().changes[0][1], 25);
  assert(a.objects[0].size < 1 && a.objects[0].size > 0.5);
  step(a, 90);
  shoot(a);
  step(a, 5);
  assert.equal(a.snapshot().changes[0][1], 0);
  assert.equal(q.hp, 100);
  step(a, 90);
  shoot(a);
  step(a, 10);
  assert(q.hp < 100);
});

test('finite speed, all eight guns and shot travel per tick', () => {
  const speeds = ['awm', 'sks', 'm4', 'vector', 'pump'].map((id) => weapons[id].speed);
  for (let i = 1; i < speeds.length; i++) assert(speeds[i - 1] > speeds[i]);
  for (const id of [...Gear.choices.primary, ...Gear.choices.secondary].filter(Boolean)) {
    const w = weapons[id];
    const pistol = w.group === '권총';
    const a = create(
      1,
      'training',
      pistol ? { primary: '', mainAmmo: 0, secondary: id } : { primary: id },
    );
    a.objects = [];
    a.input('p0', { angle: 0, fire: true });
    step(a);
    assert.equal(a.bullets.length, w.pellets);
    const start = a.bullets[0].x;
    assert.equal(start, spawn.x + w.len);
    step(a, 3);
    assert(Math.abs(a.bullets[0].x - start - w.speed / 20) < 1e-6);
    const [x0, , x1] = a.snapshot().shots[0];
    assert(Math.abs(x1 - x0 - w.speed / 20) < 0.002);
    step(a, 100);
    assert.equal(a.bullets.length, 0);
    const last = a.snapshot().shots[0];
    assert(Math.abs(last[2] - spawn.x - w.range) < 0.001);
    assert.equal(a.snapshot().shots.length, 0);
  }
});
test('random spread stays bounded, including all nine independent pellets', () => {
  for (const id of ['awm', 'sks', 'm4', 'vector', 'pump', 'p92', 'eagle', 'revolver']) {
    const w = weapons[id];
    const a = create(
      1,
      'training',
      w.group === '권총' ? { primary: '', mainAmmo: 0, secondary: id } : { primary: id },
    );
    a.objects = [];
    vm.runInContext('Math.random=seeded(727)', context);
    const angles = new Set();
    for (let i = 0; i < 20; i++) {
      const p = a.players[0];
      p.stock[p.slot].ammo = w.cap;
      p.cooldown = 0;
      a.input(p.id, { angle: 0, fire: true });
      step(a);
      assert.equal(a.bullets.length, w.pellets);
      for (const b of a.bullets) {
        let angle = Math.atan2(b.dy, b.dx);
        assert(Math.abs(angle) <= w.spread);
        angles.add(angle);
      }
      a.bullets = [];
    }
    assert.equal(angles.size, 20 * w.pellets);
    assert(Math.min(...angles) < 0 && Math.max(...angles) > 0);
  }
  setRandom(0.5);
});
test('shots are not locked onto targets, can be dodged or intercepted', () => {
  for (const dodging of [true, false]) {
    const a = create();
    a.objects = [];
    step(a, 180);
    const [p, q] = a.players;
    Object.assign(p, { x: 0, y: 0 });
    Object.assign(q, { x: 695, y: dodging ? 0 : -65 });
    a.input(p.id, { angle: 0, fire: true });
    a.input(q.id, { dy: 1, run: true });
    step(a, 10);
    assert.equal(q.hp, 100);
    step(a, 12);
    assert.equal(q.hp, dodging ? 100 : 80);
  }
});
test('a bullet stops at first cover, even inside the barrel or between ticks', () => {
  for (const position of [64, 200, 450]) {
    const a = create(2, 'solo', { primary: 'awm' });
    step(a, 180);
    const [p, q] = a.players;
    Object.assign(p, { x: 0, y: 0 });
    Object.assign(q, { x: 350, y: 0 });
    const o = { x: position, y: 0, r: 2, hp: 145, max: 145, size: 1 };
    a.objects = [o];
    shoot(a);
    step(a, 10);
    assert.equal(o.hp, position < 350 ? 25 : 145);
    assert.equal(q.hp, position < 350 ? 100 : 0);
    assert.equal(a.bullets.length, 0);
  }
});
test('flight stops at max range and rounds never carry bullets forward', () => {
  const a = create();
  step(a, 180);
  const [p, q] = a.players;
  Object.assign(p, { x: 0, y: 0 });
  Object.assign(q, { x: 809, y: 0 });
  a.objects = [];
  shoot(a);
  step(a, 30);
  assert.equal(q.hp, 100);
  shoot(a);
  step(a, 2);
  assert.equal(a.bullets.length, 1);
  a.beginRound();
  assert.equal(a.bullets.length, 0);
  assert.equal(a.snapshot().shots.length, 0);
});
for (const [name, fn] of tests) {
  fn();
  console.log('ok', name);
}

const empty = {
  helmet: 0,
  vest: 0,
  primary: '',
  secondary: '',
  mainAmmo: 0,
  subAmmo: 0,
  smoke: 0,
  frag: 0,
};
assert(Gear.valid(empty));
assert.equal(Gear.speed(empty), 1);
assert(Gear.valid({ ...empty, frag: 40 }));
assert(!Gear.valid({ ...empty, frag: 41 }));
assert(!Gear.valid({ ...empty, frag: -1 }));
assert(!Gear.valid({ ...empty, smoke: 1.5 }));
assert(!Gear.valid({ ...empty, mainAmmo: 1 }));
assert(!Gear.valid({ ...empty, primary: 'p92' }));
assert.equal(Gear.speed({ ...empty, smoke: 50 }), 0.65);
assert(Gear.speed({ ...Gear.defaults, mainAmmo: 91 }) < Gear.speed(Gear.defaults));
console.log('ok loadout validation, exact weight limit and speed');
