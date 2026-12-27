'use strict';

// Only the authority owns the clock, ammunition, damage rolls, cover and scores.
// All positions and durations are world units and seconds, respectively.
class Arena {
  constructor(members, mode) {
    this.mode = mode;
    this.members = members.map(({ id, name, team, kit }) => ({ id, name, team, kit: { ...kit } }));
    this.scores = Object.create(null);
    for (const member of this.members) this.scores[this.side(member)] = 0;
    this.round = 0;
    this.beginRound();
  }

  side(p) {
    return this.mode === 'team' ? p.team : p.id;
  }

  beginRound() {
    this.round++;
    const training = this.mode === 'training';
    this.phase = training ? 'play' : 'countdown';
    this.time = training ? 0 : 3;
    this.winner = '';
    this.objects = generateObjects();
    this.changes = new Map();
    this.events = [];
    this.throws = [];
    this.impacts = [];
    // Clear paths into the western glade. Exchange ends each round.
    const west = [
      [-140, 40],
      [-300, -465],
      [-90, 385],
    ];
    const east = [
      [340, -80],
      [565, -320],
      [465, 280],
    ];
    const solo =
      this.members.length === 2
        ? [west[0], east[0]]
        : [west[0], east[1], east[2], west[1], west[2], east[0]];
    const counts = { A: 0, B: 0 };
    const westFirst = [...west, ...east.slice().reverse()];
    const eastFirst = [...westFirst].reverse();
    this.players = this.members.map(({ id, name, team, kit }, i) => {
      let pos;
      if (training) pos = [0, 0];
      else if (this.mode === 'team') {
        const left = (team === 'A') === (this.round % 2 === 1);
        pos = (left ? westFirst : eastFirst)[counts[team]++];
      } else {
        pos = solo[(i + this.round - 1) % this.members.length];
      }
      const [x, y] = pos;
      const loadout = [kit.primary, kit.secondary, 'knife', 'frag', 'smoke'];
      const stock = loadout.map((weapon, index) => {
        const count = [kit.mainAmmo, kit.subAmmo, 0, kit.frag, kit.smoke][index];
        const ammo = index < 2 ? Math.min(weapons[weapon]?.cap || 0, count) : count;
        return { ammo, res: count - ammo };
      });
      return {
        id,
        name,
        team,
        kit,
        loadout,
        stock,
        baseSpeed: 240 * Gear.speed(kit),
        x: spawn.x + x,
        y: spawn.y + y,
        angle: training ? -0.55 : Math.atan2(-y, 100 - x),
        hp: 100,
        energy: 100,
        tired: false,
        rest: 0,
        slot: loadout.findIndex(Boolean),
        reload: 0,
        cooldown: 0,
        kick: 0,
        control: { dx: 0, dy: 0, held: false, run: false, distance: 300, age: 0 },
      };
    });
  }

  input(id, msg) {
    if (this.phase !== 'play' && this.phase !== 'countdown') return;
    const p = this.players.find((q) => q.id === id);
    if (!p?.hp || !msg || typeof msg !== 'object') return;
    const u = p.control;
    u.age = 0;
    for (const key of ['dx', 'dy']) if (Number.isFinite(msg[key])) u[key] = clamp(msg[key], -1, 1);
    if (Number.isFinite(msg.angle)) p.angle = msg.angle % TAU;
    if (Number.isFinite(msg.distance)) u.distance = clamp(msg.distance, 62, 495);
    if (typeof msg.run === 'boolean') u.run = msg.run;
    if (typeof msg.held === 'boolean') u.held = msg.held;
    if (
      Number.isInteger(msg.slot) &&
      msg.slot >= 0 &&
      msg.slot < 5 &&
      p.loadout[msg.slot] &&
      (msg.slot < 3 || p.stock[msg.slot].ammo > 0)
    ) {
      u.slot = msg.slot;
    }
    // A quick press and release can both arrive before the next simulation step.
    if (this.phase === 'play') {
      if (msg.fire === true) u.fire = true;
      if (msg.reload === true) u.reload = true;
    }
  }

  remove(id) {
    if (this.phase === 'over' || !this.members.some((p) => p.id === id)) return;
    this.members = this.members.filter((p) => p.id !== id);
    this.players = this.players.filter((p) => p.id !== id);
    this.throws = this.throws.filter((g) => g.source.id !== id);
    const sides = new Set(this.players.map((p) => this.side(p)));
    if (sides.size <= 1) {
      this.phase = 'over';
      this.time = 0;
      this.winner = [...sides][0] || '';
      if (this.winner) this.scores[this.winner] = 2;
    } else if (this.phase === 'play') this.checkRound();
  }

  tick(dt) {
    if (this.phase === 'over' || !(dt > 0) || !Number.isFinite(dt)) return;
    this.time = Math.max(0, this.time - dt);
    if (this.time < 1e-8) this.time = 0;
    if (this.phase === 'between') {
      if (!this.time) this.beginRound();
      return;
    }

    for (const p of this.players) {
      const u = p.control;
      u.age += dt;
      if (u.age > 0.6) {
        u.dx = u.dy = 0;
        u.held = u.run = false;
      }
      if (u.slot != null && u.slot !== p.slot) {
        p.slot = u.slot;
        p.reload = p.kick = 0;
      }
    }
    if (this.phase === 'countdown') {
      if (!this.time) {
        this.phase = 'play';
        this.time = 120;
      }
      return;
    }

    for (const p of this.players) if (p.hp) this.move(p, dt);
    for (const g of this.throws) {
      g.time -= dt;
      if (g.time <= 0) this.detonate(g);
    }
    this.throws = this.throws.filter((g) => g.time > 0);
    for (const p of this.players) if (p.hp) this.act(p, dt);

    // Resolve together so that a simultaneous final shot can produce a draw.
    for (const { source, target, base } of this.impacts) {
      if (!target.hp) continue;
      const { damage, critical } = Gear.damage(base, target.kit.helmet, target.kit.vest);
      target.hp = Math.max(0, target.hp - damage);
      this.events.push({
        type: 'hit',
        x: target.x,
        y: target.y,
        damage,
        critical,
        source: source.id,
        target: target.id,
      });
    }
    this.impacts.length = 0;
    this.checkRound();
  }

  checkRound() {
    if (this.mode === 'training') {
      if (!this.players[0].hp) this.beginRound();
      return;
    }
    const sides = new Map();
    for (const p of this.players) {
      if (!p.hp) continue;
      const side = this.side(p);
      const rank = sides.get(side) || { side, alive: 0, hp: 0 };
      rank.alive++;
      rank.hp += p.hp;
      sides.set(side, rank);
    }
    if (sides.size > 1 && this.time > 0) return;
    const [a, b] = [...sides.values()].sort((a, b) => b.alive - a.alive || b.hp - a.hp);
    const drawn = !a || (b && b.alive === a.alive && b.hp === a.hp);
    this.winner = drawn ? '' : a.side;
    const finished = !drawn && ++this.scores[this.winner] >= 2;
    this.phase = finished ? 'over' : 'between';
    this.time = finished ? 0 : 3;
  }

  move(p, dt) {
    const u = p.control,
      len = hypot(u.dx, u.dy);
    const run = u.run && len > 0 && p.energy > 0 && !p.tired;
    if (run) {
      p.energy = Math.max(0, p.energy - 20 * dt);
      p.rest = 0.65;
      if (!p.energy) p.tired = true;
    } else if (p.rest > 0) p.rest -= dt;
    else {
      p.energy = Math.min(100, p.energy + 23 * dt);
      if (p.energy > 18) p.tired = false;
    }
    if (!len) return;
    const speed = p.baseSpeed * weapons[p.loadout[p.slot]].mobility;
    const step = (speed * dt * (run ? 1.58 : 1)) / len;
    let x = p.x + u.dx * step,
      y = p.y + u.dy * step;
    const push = (o, r) => {
      const dx = x - o.x,
        dy = y - o.y;
      if (Math.abs(dx) >= r || Math.abs(dy) >= r) return;
      const d = hypot(dx, dy);
      if (d >= r || !d) return;
      x = o.x + (r * dx) / d;
      y = o.y + (r * dy) / d;
    };
    for (const other of this.players) if (other !== p && other.hp) push(other, 72);
    for (const o of this.objects) if (o.hp) push(o, o.r * o.size + 34);
    const edge = coast(atan2(y, x)) - 29,
      k = Math.min(1, edge / hypot(x, y));
    p.x = x * k;
    p.y = y * k;
  }

  act(p, dt) {
    const u = p.control,
      id = p.loadout[p.slot],
      w = weapons[id],
      s = p.stock[p.slot];
    const trigger = u.fire || (u.held && (w.auto || id === 'knife'));
    const requestReload = u.reload;
    u.fire = u.reload = false;
    p.kick = Math.max(0, p.kick - dt);
    p.cooldown = p.cooldown > 0 ? p.cooldown - dt : 0;
    if (p.reload > 0) {
      p.reload = Math.max(0, p.reload - dt);
      if (p.reload) return;
      const n = Math.min(w.cap - s.ammo, s.res);
      s.ammo += n;
      s.res -= n;
    }
    if (w.reload && s.res && s.ammo < w.cap && (requestReload || !s.ammo)) {
      p.reload = w.reload;
      return;
    }
    if (!trigger || p.cooldown > 0 || (w.cap && !s.ammo)) return;
    if (w.cap) s.ammo--;
    p.cooldown += w.delay;
    p.kick = 0.13;
    if (w.reload) {
      for (let i = 0; i < w.pellets; i++) {
        const offset = w.pellets === 1 ? Math.random() * 2 - 1 : (i * 2) / (w.pellets - 1) - 1;
        this.shoot(p, w, p.angle + offset * w.spread);
      }
      if (!s.ammo && s.res) p.reload = w.reload;
    } else if (id === 'knife') this.slash(p, w);
    else {
      const d = Math.min(w.range, u.distance),
        dx = d * cos(p.angle),
        dy = d * sin(p.angle);
      this.throws.push({ id, x: p.x + dx, y: p.y + dy, time: 0.52, source: p });
      this.effect('throw', p.x, p.y, 0.52, { dx, dy, id });
    }
  }

  effect(type, x, y, life, extra = {}) {
    this.events.push({ type, x, y, life, total: life, ...extra });
  }

  cover(index, damage) {
    const o = this.objects[index];
    o.hp = Math.max(0, o.hp - damage);
    o.size = 0.5 + (0.5 * o.hp) / o.max;
    this.changes.set(index, o.hp);
  }

  enemy(p, q) {
    return q.hp > 0 && this.side(p) !== this.side(q);
  }

  shoot(p, w, a) {
    const dx = cos(a),
      dy = sin(a);
    let distance = w.range,
      cover = -1,
      victim = null;
    // Return the first forward intersection of the ray and a circle.
    const contact = (o, r) => {
      const x = o.x - p.x,
        y = o.y - p.y;
      const along = x * dx + y * dy,
        side = x * dy - y * dx;
      if (along < 0 || along - r > distance || Math.abs(side) > r) return Infinity;
      return Math.max(0, along - Math.sqrt(r * r - side * side));
    };
    for (let i = 0; i < this.objects.length; i++) {
      const o = this.objects[i];
      if (!o.hp) continue;
      const d = contact(o, o.r * o.size);
      if (d < distance) {
        distance = d;
        cover = i;
      }
    }
    for (const q of this.players)
      if (this.enemy(p, q)) {
        const d = contact(q, 38);
        if (d < distance) {
          distance = d;
          victim = q;
        }
      }
    if (victim) this.impacts.push({ source: p, target: victim, base: w.damage });
    else if (cover >= 0) this.cover(cover, w.damage);
    if (distance > w.len)
      this.effect('trail', p.x + w.len * dx, p.y + w.len * dy, 0.085, {
        ex: p.x + distance * dx,
        ey: p.y + distance * dy,
      });
  }

  slash(p, w) {
    const inArc = (o, r) => {
      const x = o.x - p.x,
        y = o.y - p.y,
        d = hypot(x, y);
      return d - r <= w.range && x * cos(p.angle) + y * sin(p.angle) > 0.55 * d;
    };
    this.objects.forEach((o, i) => {
      if (o.hp && inArc(o, o.r * o.size)) this.cover(i, w.damage);
    });
    for (const q of this.players)
      if (this.enemy(p, q) && inArc(q, 38)) {
        this.impacts.push({ source: p, target: q, base: w.damage });
      }
  }

  detonate({ source, id, x, y }) {
    if (id === 'smoke') {
      this.effect('smoke', x, y, 8);
      return;
    }
    this.effect('blast', x, y, 0.42);
    this.objects.forEach((o, i) => {
      const d = Math.max(0, hypot(o.x - x, o.y - y) - o.r * o.size);
      if (o.hp && d < 192) this.cover(i, weapons.frag.damage * (1 - d / 192));
    });
    for (const q of this.players) {
      if (q !== source && !this.enemy(source, q)) continue;
      const d = hypot(q.x - x, q.y - y);
      if (d < 192) this.impacts.push({ source, target: q, base: 82 * (1 - d / 192) });
    }
  }

  snapshot() {
    const players = this.players.map((p) => {
      const { id, name, team, x, y, angle, hp, energy, slot, reload, kick, stock, kit, loadout } = p;
      const { ammo, res } = stock[slot];
      return {
        id,
        name,
        team,
        x,
        y,
        angle,
        hp,
        energy,
        helmet: kit.helmet,
        vest: kit.vest,
        slot,
        weapon: loadout[slot],
        ammo,
        res,
        frag: stock[3].ammo,
        smoke: stock[4].ammo,
        reload,
        kick,
      };
    });
    const data = {
      phase: this.phase,
      time: this.time,
      round: this.round,
      winner: this.winner,
      scores: { ...this.scores },
      players,
      changes: [...this.changes],
      events: this.events,
    };
    this.events = [];
    this.changes.clear();
    return data;
  }
}
