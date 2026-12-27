'use strict';
const $ = (id) => document.getElementById(id);
const world = $('world'),
  c = world.getContext('2d', { alpha: false });
let width, height, zoom, pixelRatio;
function resize() {
  width = innerWidth;
  height = innerHeight;
  zoom = clamp(Math.min(width / 1330, height / 800), 0.55, 1.65);
  if (document.body.classList.contains('battling'))
    zoom = clamp(Math.min(width / 1560, height / 900), 0.43, 1.55);
  zoom /= 1.5;
  pixelRatio = Math.min(devicePixelRatio, 2);
  world.width = width * pixelRatio;
  world.height = height * pixelRatio;
  document.documentElement.style.setProperty('--mobile-size', Math.min(0.8, (width - 20) / 452));
}
resize();
addEventListener('resize', resize);

let player,
  objects,
  loadout,
  slot,
  fx,
  aim,
  held,
  keys = new Set(),
  clock,
  kick,
  joystick,
  fireTouch;
let showCompass = true,
  showParticles = true;
let state,
  actors = [],
  activeKit,
  oldInfo = '',
  oldHUD = '',
  frameID,
  prev = 0;
function release() {
  held = false;
  keys.clear();
  joystick = fireTouch = null;
}
function select(i) {
  if (!player || !loadout[i]) return;
  if (i >= 3 && !player[loadout[i]]) return notify('투척 무기 없음');
  held = false;
  sendInput({ slot: i, held: false });
}
function controls(extra = {}) {
  if (!playing || !player || !state || !player.hp) return;
  let dx =
    Number(keys.has('KeyD') || keys.has('ArrowRight')) -
    Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  let dy =
    Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  let run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (joystick) {
    const len = hypot(joystick.dx, joystick.dy);
    dx = joystick.dx / Math.max(1, len);
    dy = joystick.dy / Math.max(1, len);
    run = len > 67;
  }
  sendInput({ dx, dy, run, angle: atan2(aim.y, aim.x), distance: hypot(aim.x, aim.y), held, ...extra });
}
function beginView(k) {
  release();
  activeKit = k;
  state = player = null;
  actors = [];
  oldHUD = oldInfo = '';
  $('matchInfo').replaceChildren();
  $('announcement').textContent = $('feed').textContent = '';
  loadout = [k.primary, k.secondary, 'knife', 'frag', 'smoke'];
  document.body.classList.remove('atHome');
  document.body.classList.toggle('battling', !training);
  resize();
  cancelAnimationFrame(frameID);
  prev = performance.now();
  frameID = requestAnimationFrame(frame);
}
function receiveState(next) {
  if (!playing) return;
  if (
    !next ||
    !Array.isArray(next.players) ||
    next.players.length > 6 ||
    !Number.isSafeInteger(next.round) ||
    !next.players.every(
      (p) =>
        p &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        Number.isInteger(p.slot) &&
        p.slot >= 0 &&
        p.slot < 5 &&
        Object.hasOwn(weapons, p.weapon),
    ) ||
    !next.scores ||
    !Object.values(next.scores).every((n) => Number.isSafeInteger(n))
  )
    return;
  if (next.phase === 'over') {
    finish(next);
    return;
  }
  const mine = next.players.find((p) => p.id === selfId);
  if (!mine) return;
  if (state?.round !== next.round) {
    release();
    objects = generateObjects();
    clock = 0;
    fx = [];
    actors = [];
    aim = { x: 246 * cos(mine.angle), y: 246 * sin(mine.angle) };
    if (training && state) notify('훈련을 다시 시작했어');
  }
  state = next;
  state.arrival = performance.now();
  actors = state.players.map((p) => {
    const prev = actors.find((q) => q.id === p.id);
    return { ...p, tx: p.x, ty: p.y, x: prev?.x ?? p.x, y: prev?.y ?? p.y };
  });
  player = actors.find((p) => p.id === selfId);
  slot = player.slot;
  kick = player.kick;
  for (const [i, hp] of next.changes) {
    const o = objects[i];
    if (!o || !Number.isFinite(hp) || hp < 0 || hp > o.max) continue;
    o.hp = hp;
    o.flash = 0.1;
    chips(o, o.x, o.y, 5);
  }
  for (const e of next.events) {
    if (e.type !== 'hit') fx.push(e);
    else if (e.source === selfId || e.target === selfId)
      effect('damage', e.x, e.y - 70, 0.6, { damage: e.damage, critical: e.critical });
  }
  const hud = [slot, mine.ammo, mine.res, mine.frag, mine.smoke, !!mine.reload].join('/');
  if (hud !== oldHUD) {
    updateHUD();
    oldHUD = hud;
  } else updateBars();
  if (!training) {
    matchUI();
    if (menu === 'map') drawMap(article.querySelector('canvas'));
  }
}
function matchUI() {
  const left = Math.ceil(state.time),
    alive = actors.filter((a) => a.hp > 0).length;
  const time =
    state.phase === 'play' ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : '';
  let scores =
    room.mode === 'team'
      ? '내 팀 ' + player.team + ' · A ' + state.scores.A + ' : ' + state.scores.B + ' B'
      : '내 승수 ' + state.scores[selfId] + ' / 2';
  let info = 'R' + state.round + ' <b>' + time + '</b> ' + esc(scores) + ' · 생존 ' + alive;
  if (info !== oldInfo) {
    $('matchInfo').innerHTML = info;
    oldInfo = info;
  }
  let text =
    state.phase === 'countdown'
      ? '준비  ' + left
      : state.phase === 'between'
        ? (state.winner ? sideName(state.winner) + ' 승리' : '무승부') + ' · ' + left
        : !player.hp
          ? '탈락 · 다음 라운드 대기'
          : '';
  if ($('announcement').textContent !== text) $('announcement').textContent = text;
}
function effect(type, x, y, life, extra = {}) {
  fx.push({ type, x, y, life, total: life, ...extra });
}
function chips(o, x, y, count) {
  if (!showParticles) return;
  for (let i = 0; i < count; i++) {
    let a = Math.random() * TAU,
      v = 45 + Math.random() * 140;
    effect('chip', x, y, 0.18 + Math.random() * 0.33, {
      vx: v * cos(a),
      vy: v * sin(a),
      r: 2 + Math.random() * 6,
      col: (o.type === 'tree' ? ['#5c962d', '#c0e25d', '#3d8745'] : ['#7d838e', '#ced0c9', '#98a4aa'])[
        i % 3
      ],
    });
  }
}
function animate(dt) {
  clock += dt;
  for (let a of actors) {
    a.x += (a.tx - a.x) * Math.min(1, dt * 24);
    a.y += (a.ty - a.y) * Math.min(1, dt * 24);
  }
  player.angle = atan2(aim.y, aim.x);
  for (let o of objects) {
    o.flash = Math.max(0, o.flash - dt);
    o.size = Math.max(0.5 + (0.5 * o.hp) / o.max, o.size - dt * 3.4);
    if (!o.hp && o.size === 0.5 && !o.gone) {
      o.gone = true;
      chips(o, o.x, o.y, 24);
      effect('dust', o.x, o.y, 0.34, { r: o.r * 0.65 });
    }
  }
  for (let e of fx) {
    e.life -= dt;

    if (e.type === 'chip') {
      e.x += dt * e.vx;
      e.y += dt * e.vy;
    }
  }
  fx = fx.filter((e) => e.life > 0);
}
const ink = '#202b35';
function playerArt(player) {
  const { slot, kick, reload } = player;
  c.save();
  c.translate(player.x, player.y);
  const w = weapons[player.weapon],
    k = kick / 0.13;
  circle(c, 4, 7, 40, '#33532664');
  c.rotate(player.angle);
  if (w.len) {
    c.save();
    c.translate(-5 * k, 0);
    const end = w.len;
    c.fillStyle = ink;
    c.fillRect(15, -6, end - 15, 12);
    c.fillStyle = '#6d7984';
    c.fillRect(17, -3, end - 20, 5);
    c.fillStyle = ink;
    c.fillRect(end - 11, -7, 12, 14);
    c.fillStyle = '#566374';
    c.fillRect(end - 9, -4, 7, 7);
    c.fillStyle = ink;
    c.fillRect(24, -10, end - 39, 20);
    c.fillStyle = w.tint;
    c.fillRect(27, -7, end - 45, 14);
    c.fillStyle = '#fff6';
    c.fillRect(27, -7, end - 45, 3);
    c.fillStyle = ink;
    for (let i = 52; i < end - 21; i += 6) c.fillRect(i, -5, 3, 10);
    if (w.len > 75) {
      circle(c, 49, -13, 10, '#ffdbb6', ink, 3.4);
      circle(c, 36, 14, 10, '#ffdbb6', ink, 3.4);
    } else circle(c, 37, 9, 10, '#ffdbb6', ink, 3.4);
    if (k > 0.36) {
      c.translate(end, 0);
      path(c, 'M0 0L18 -15L16 -6L40 0L15 6L21 14Z', '#fff6a3', '#ffbc37', 3);
    }
    c.restore();
  } else if (slot === 2) {
    c.save();
    c.rotate(k ? 1.15 - k * 2.3 : 0);
    path(c, 'M2 -48H39L68 -43L48 -36H2Z', '#e7f5ff', ink, 3);
    path(c, 'M1 -50H28V-34H1Z', ink);
    circle(c, 17, -41, 10, '#ffdbb6', ink, 3);
    c.restore();
  } else {
    circle(c, 38, -15, 11, '#ffdbb6', ink, 3);
    circle(c, 50, -17, 11, slot === 3 ? '#6f923d' : '#8cd8de', ink, 3);
  }
  c.restore();
  c.save();
  c.translate(player.x, player.y);
  const levels = ['#ffe5c8', '#d9dadd', '#64666b', '#101113'];
  circle(c, 0, 0, 38, levels[player.vest], ink, 4);
  circle(c, 0, 0, player.vest ? 32 : 36, '#ffe5c8');
  if (player.helmet) {
    circle(c, 0, 0, 16.9, levels[player.helmet], ink, 2.4);
    path(c, 'M-11 -2Q-10 -12 2 -12', null, '#ffffff54', 3);
  }
  if (reload) {
    c.beginPath();
    c.arc(0, 0, 47, -Math.PI / 2, TAU * (1 - reload / w.reload) - Math.PI / 2);
    c.strokeStyle = '#fff';
    c.lineWidth = 5;
    c.stroke();
  }
  c.restore();
}
function effects(front) {
  for (let e of fx) {
    if (front !== (e.type === 'smoke' || e.type === 'blast')) continue;
    c.save();
    c.translate(e.x, e.y);
    let t = e.life / e.total,
      b = 1 - t;
    c.globalAlpha = t;
    if (e.type === 'damage') {
      c.scale(1.5, 1.5);
      c.textAlign = 'center';
      c.font = (e.critical ? 'bold 26px' : 'bold 21px') + ' Barlow';
      c.strokeStyle = ink;
      c.lineWidth = 5;
      c.fillStyle = e.critical ? '#ffdb44' : '#fff';
      let label = (e.critical ? 'CRIT! ' : '') + e.damage;
      c.strokeText(label, 0, -b * 45);
      c.fillText(label, 0, -b * 45);
    } else if (e.type === 'chip') circle(c, 0, 0, e.r * t, e.col);
    else if (e.type === 'throw') {
      c.globalAlpha = 1;
      let h = 48 * sin(b * Math.PI);
      circle(c, e.dx * b, e.dy * b, 9, '#0004');
      circle(c, e.dx * b, e.dy * b - h, 9 + h / 12, e.id === 'frag' ? '#88a941' : '#a2ebf4', ink, 3);
    } else if (e.type === 'blast') {
      circle(c, 0, 0, 180 * b, '#ffb42699', '#ffec83', 10);
      circle(c, 0, 0, 90 * b, '#fffcbd');
    } else {
      let smoke = e.type === 'smoke',
        r = smoke ? Math.min(1, b * 9) * 140 : e.r * b;
      c.globalAlpha = smoke ? Math.min(1, t * 4) : t * 0.6;
      for (let j = 0; j < 18; j++) {
        let a = j * 2.4 + b;
        circle(
          c,
          (r * cos(a) * j) / 18,
          (r * sin(a) * j) / 18,
          r * (0.47 + 0.06 * sin(j + b * 9)),
          smoke ? ['#b1b9ba', '#dce0db', '#cbd2d0'][j % 3] : '#ffedb9',
        );
      }
    }
    c.restore();
  }
}
function drawShots() {
  // 20 snapshots per second. Interpolate only up to the confirmed endpoint.
  const progress = clamp((performance.now() - state.arrival) / 50, 0, 1);
  for (const [x0, y0, x1, y1, dx, dy, speed, flown] of state.shots ?? []) {
    const x = x0 + (x1 - x0) * progress,
      y = y0 + (y1 - y0) * progress;
    const tail = Math.min(speed * 0.028, 70, flown - hypot(x1 - x, y1 - y));
    if (tail < 1) continue;
    c.save();
    c.translate(x, y);
    c.rotate(atan2(dy, dx));
    const glow = c.createLinearGradient(-tail, 0, 0, 0);
    glow.addColorStop(0, '#ff9c1600');
    glow.addColorStop(0.68, '#ffac1b');
    glow.addColorStop(1, '#fff9c8');
    c.lineWidth = clamp(4 / zoom, 5, 9);
    c.strokeStyle = glow;
    c.beginPath();
    c.moveTo(-tail, 0);
    c.lineTo(0, 0);
    c.stroke();
    c.strokeStyle = '#fffde4';
    c.lineWidth = clamp(2 / zoom, 2.5, 5);
    c.beginPath();
    c.moveTo(-tail * 0.43, 0);
    c.lineTo(0, 0);
    c.stroke();
    c.restore();
  }
}
function render() {
  const w = width / zoom,
    h = height / zoom;
  c.setTransform(pixelRatio * zoom, 0, 0, pixelRatio * zoom, world.width / 2, world.height / 2);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.save();
  c.translate(-player.x, -player.y);
  ground(c, player.x - w / 2, player.y - h / 2, w, h, clock);
  for (let o of objects) {
    if (o.gone || Math.abs(o.x - player.x) > w / 2 + 145 || Math.abs(o.y - player.y) > h / 2 + 145)
      continue;
    let r = o.r * o.size * (o.type === 'tree' ? 1.37 : 1.74);
    c.drawImage(sprite(o), o.x - r, o.y - r, r * 2, r * 2);
    if (o.flash) circle(c, o.x, o.y, o.size * o.r, 'rgba(255,255,240,' + o.flash * 3 + ')');
  }
  for (const p of actors) {
    if (!p.hp) continue;
    playerArt(p);
    if (p.id !== selfId) {
      let friend = room.mode === 'team' && player.team === p.team;
      c.save();
      c.translate(p.x, p.y - 54);
      c.scale(1.5, 1.5);
      c.fillStyle = ink;
      c.fillRect(-32, -4, 64, 8);
      c.fillStyle = friend ? '#65deff' : '#ff7564';
      c.fillRect(-30, -2, 0.6 * p.hp, 4);
      c.textAlign = 'center';
      c.font = 'bold 16px sans-serif';
      c.strokeStyle = ink;
      c.lineWidth = 4;
      let label = (friend ? '◆ ' : '') + p.name;
      c.strokeText(label, 0, -10);
      c.fillText(label, 0, -10);
      c.restore();
    }
  }
  drawShots();
  effects(false);
  effects(true);
  c.restore();
  c.save();
  c.translate(aim.x, aim.y);
  c.scale(1.5, 1.5);
  let gap = 7 + kick * 38;
  let cross = new Path2D();
  for (let j = 0; j < 4; j++) {
    let a = (j * Math.PI) / 2;
    cross.moveTo(cos(a) * gap, sin(a) * gap);
    cross.lineTo(cos(a) * (gap + 10), sin(a) * (gap + 10));
  }
  c.strokeStyle = '#182933';
  c.lineWidth = 6;
  c.stroke(cross);
  c.strokeStyle = 'white';
  c.lineWidth = 3;
  c.stroke(cross);
  circle(c, 0, 0, 2.2, 'white', ink, 1.5);
  c.restore();
  if (joystick) {
    c.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    let { x, y, dx, dy } = joystick,
      l = Math.max(1, hypot(dx, dy) / 52);
    circle(c, x, y, 56, '#11243244', '#ffffffbb', 2);
    circle(c, x + dx / l, y + dy / l, 24, '#fff9');
  }
  drawMap($('mini'));
  if (showCompass) compass();
}
function frame(now) {
  if (!playing) return;
  if (state) {
    animate(Math.min(0.08, (now - prev) / 1000));
    render();
  }
  prev = now;
  frameID = requestAnimationFrame(frame);
}
