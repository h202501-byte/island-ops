'use strict';
function surface(w, h = w) {
  let el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d');
}
function circle(ctx, x, y, r, color, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function shape(ctx, points, color, stroke, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function path(ctx, d, color, stroke, width = 1) {
  let p = new Path2D(d);
  if (color) {
    ctx.fillStyle = color;
    ctx.fill(p);
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke(p);
  }
}
function shoreLine(delta, rough = 0) {
  let p = new Path2D();
  for (let i = 0; i < 1600; i++) {
    let a = (TAU * i) / 1600;
    let r = coast(a) + delta + rough * (6 * sin(76 * a) + 4 * sin(119 * a) + 2 * cos(208 * a));
    p.lineTo(r * cos(a), r * sin(a));
  }
  p.closePath();
  return p;
}
const layers = [
  [shoreLine(146, 0.65), '#37bed1'],
  [shoreLine(75, 0.76), '#53d3da'],
  [shoreLine(30, 1), '#80e3e1'],
  [shoreLine(11, 1), '#ddfff2'],
  [shoreLine(0), '#f3d38b'],
  [shoreLine(-17, 0.35), '#ffe4a1'],
  [shoreLine(-112, 0.9), '#d6b969'],
  [shoreLine(-119, 0.9), '#b7d964'],
  [shoreLine(-132, 1), '#91cf60'],
];
const decor = seeded(978),
  details = [];
function decoration(x, y, type, s = 1) {
  details.push({ x, y, type, s, a: decor() * TAU, n: decor() });
}
for (let i = 0; i < 24000; i++) {
  let x = decor() * 6200 - 3100,
    y = decor() * 6200 - 3100,
    d = inland(x, y),
    n = decor();
  if (d > 150) {
    decoration(
      x,
      y,
      n < 0.045 ? 'flower' : n < 0.255 ? 'grass' : n < 0.29 ? 'leaf' : 'dot',
      0.5 + decor() * 0.78,
    );
  } else if (d > 8 && d < 100) decoration(x, y, 'sand', 0.4 + decor());
  else if (d < -32 && n < 0.23) decoration(x, y, 'wave', 0.55 + decor());
}
function bloom(c, x, y, s, col) {
  for (let i = 0; i < 5; i++)
    circle(c, x + cos((i * TAU) / 5) * s * 2.2, y + sin((i * TAU) / 5) * s * 2.2, s * 1.94, col);
  circle(c, x, y, s * 1.7, '#ffb52e');
}
function drawDetail(c, { x, y, type, s, a, n }) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  if (type === 'grass') {
    c.rotate(0.42 * sin(a));
    c.scale(n > 0.5 ? -1 : 1, 1);
    path(
      c,
      'M-7 3Q-8 -1 -12 -5Q-6 -5 -4 2L-4 -6Q-2 -11 1 -12L-1 3M2 3Q4 -4 10 -5L5 3',
      n < 0.72 ? '#6eb94f' : '#b3de69',
    );
  } else if (type === 'leaf') {
    c.rotate(a);
    path(
      c,
      'M0 0Q-15 -1 -15 -13Q-3 -11 0 0M1 1Q0 -11 9 -15Q10 -5 1 1M2 3Q10 -4 16 2Q11 7 2 3',
      '#65b653',
    );
    path(c, 'M0 0Q-13 -5 -15 -13Q-3 -11 0 0M1 1Q3 -10 9 -15Q10 -5 1 1', '#bade5a');
  } else if (type === 'flower') {
    for (let j = 0; j < 3; j++) {
      let X = cos(a + j * 2.9) * j * 8,
        Y = sin(a + j * 2.9) * j * 8;
      circle(c, X + 1, Y + 2, 4 - j * 0.6, '#76b94c');
      bloom(c, X, Y, 1.24 - 0.18 * j, n < 0.6 ? '#fffcec' : '#ffe455');
    }
  } else if (type === 'wave') {
    path(c, 'M-19 0Q-10 -4 -4 -1Q2 2 9 -1Q13 -3 18 -1Q12 -1 9 1Q2 5 -6 1Q-10 -1 -19 0', '#d3ffff88');
  } else {
    c.rotate(a);
    let color = type === 'sand' ? '#dfa95796' : n < 0.5 ? '#c8e86c9c' : '#62b25588';
    circle(c, 0, 0, 2.6, color);
    if (n < 0.65) circle(c, 5, 5, 1.7, color);
    if (n < 0.24) circle(c, 8, -3, 1.45, color);
  }
  c.restore();
}
const patches = [];
for (let i = 0; i < 1050; i++) {
  let x = decor() * 5000 - 2500,
    y = decor() * 5000 - 2500,
    r = 35 + decor() * 155;
  if (inland(x, y) < 120) continue;
  const p = new Path2D();
  for (let j = 0; j < 80; j++) {
    const a = (j * TAU) / 80,
      k = r * (1 + 0.2 * sin(3 * a + i) + 0.12 * cos(5 * a + i) + 0.09 * cos(9 * a - i));
    p.lineTo(x + k * cos(a), y + k * sin(a) * 0.87);
  }
  patches.push({ x, y, p, color: decor() > 0.5 ? '#d7ed551e' : '#439e5315' });
}
const terrainTiles = new Map(),
  tile = 640,
  density = 1.5;
function terrainTile(i, j, capacity) {
  const key = i + ',' + j;
  if (terrainTiles.has(key)) {
    const cached = terrainTiles.get(key);
    terrainTiles.delete(key);
    terrainTiles.set(key, cached);
    return cached;
  }
  const x = i * tile,
    y = j * tile,
    ctx = surface((tile + 4) * density);
  ctx.scale(density, density);
  ctx.translate(2 - x, 2 - y);
  ctx.fillStyle = '#28adc9';
  ctx.fillRect(x - 2, y - 2, tile + 4, tile + 4);
  for (let [p, color] of layers) {
    ctx.fillStyle = color;
    ctx.fill(p);
  }
  ctx.save();
  ctx.clip(layers.at(-1)[0]);
  for (let obj of patches)
    if (
      Math.abs(obj.x - x - tile / 2) < tile / 2 + 280 &&
      Math.abs(obj.y - y - tile / 2) < tile / 2 + 280
    ) {
      ctx.fillStyle = obj.color;
      ctx.fill(obj.p);
    }
  ctx.restore();
  for (let obj of details)
    if (obj.x > x - 55 && obj.y > y - 55 && obj.x < x + tile + 55 && obj.y < y + tile + 55)
      drawDetail(ctx, obj);
  while (terrainTiles.size >= capacity) terrainTiles.delete(terrainTiles.keys().next().value);
  terrainTiles.set(key, ctx.canvas);
  return ctx.canvas;
}
function ground(c, left, top, w, h, time) {
  // The wider camera can exceed 25 tiles on large displays. Keep the entire viewport resident.
  const capacity = Math.max(25, (Math.ceil(w / tile) + 1) * (Math.ceil(h / tile) + 1));
  for (let i = Math.floor(left / tile); i * tile < left + w; i++)
    for (let j = Math.floor(top / tile); j * tile < top + h; j++) {
      const t = terrainTile(i, j, capacity);
      c.drawImage(t, 3, 3, tile * density, tile * density, i * tile, j * tile, tile + 0.4, tile + 0.4);
    }
  c.save();
  c.strokeStyle = '#e4ffffae';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.setLineDash([19, 13, 5, 11, 62, 26, 13, 31]);
  c.lineDashOffset = 14 * sin(time);
  c.stroke(layers[2][0]);
  c.restore();
}
function rock(seed) {
  const c = surface(320),
    rng = seeded(seed);
  c.translate(160, 160);
  c.scale(2, 2);
  c.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const angle = seed + 0.48 * i,
      x = 54 * cos(angle),
      y = 54 * sin(angle),
      r = 6 - 2 * i;
    shape(
      c,
      [
        [x - r, y],
        [x - 0.5 * r, y - r],
        [x + 0.8 * r, y - 0.85 * r],
        [x + r, y + 0.4 * r],
        [x, y + r],
        [x - 0.8 * r, y + 0.8 * r],
      ],
      '#98a4ad',
      '#525e66',
      2,
    );
    shape(
      c,
      [
        [x - r, y],
        [x - 0.5 * r, y - r],
        [x + 0.8 * r, y - 0.85 * r],
        [x + 0.4 * r, y],
      ],
      '#cdd4d5',
    );
  }
  const poly = Array.from({ length: 9 }, (_, i) => {
    let a = ((i + 0.35 * rng()) * TAU) / 9,
      r = 41 + 10 * rng();
    return [cos(a) * r, sin(a) * r * 0.94];
  });
  shape(
    c,
    poly.map(([x, y]) => [x + 7, y + 10]),
    '#31542d55',
    '#31542d55',
    6,
  );
  shape(c, poly, '#717b89', '#374348', 5.5);
  const top = poly.map(([x, y]) => [x * 0.71 - 5, y * 0.68 - 9]);
  let palette = [
    '#84909a',
    '#74808c',
    '#87929e',
    '#9ba6ac',
    '#b7c1c5',
    '#e7eae3',
    '#d4dbd9',
    '#bfc6c4',
    '#a6b0b6',
  ];
  for (let i = 0; i < 9; i++) {
    let j = (i + 1) % 9;
    shape(c, [poly[i], poly[j], top[j], top[i]], palette[i], palette[i], 0.7);
  }
  shape(c, top, '#bbc4c8', '#bbc4c8', 1);
  shape(c, [top[4], top[5], top[6], top[7], [-11, -19]], '#d0d8d8');
  for (let j = 0; j < 3; j++) {
    let x = rng() * 29 - 19,
      y = rng() * 20 - 9;
    shape(
      c,
      [
        [x, y],
        [x + 5, y - 2],
        [x + 8, y + 1],
        [x + 3, y + 3],
      ],
      '#9da9b1',
    );
  }
  let [x, y] = poly[(seed % 3) + 1];
  shape(
    c,
    [
      [x - 3, y],
      [x * 0.65, y * 0.63],
      [x * 0.54, y * 0.67],
      [x * 0.31, y * 0.31],
      [x * 0.6, y * 0.53],
      [x * 0.7, y * 0.46],
      [x + 3, y],
    ],
    '#525e6b',
  );
  return c.canvas;
}
function tree(seed) {
  const c = surface(400),
    rng = seeded(seed);
  c.translate(200, 200);
  c.scale(3, 3);
  const colors = [
    ['#246839', '#308940', '#46a73e', '#61bd38', '#89d749', '#b9e957'],
    ['#20663e', '#298348', '#3ba348', '#54bd46', '#79d54a', '#a9e857'],
    ['#346d32', '#428830', '#5ba52d', '#7bc236', '#99d940', '#cbeb5d'],
  ][seed % 3];
  function crown(x, y, r, num, offset) {
    const p = new Path2D();
    p.arc(x, y, r * 0.82, 0, TAU);
    for (let j = 0; j < num; j++) {
      const a = (j * TAU) / num + offset,
        rr = r * (0.21 + 0.14 * rng()),
        X = x + r * 0.7 * cos(a),
        Y = y + r * 0.7 * sin(a);
      p.moveTo(X + rr, Y);
      p.arc(X, Y, rr, 0, TAU);
    }
    return p;
  }
  function layer(p, x, y, color) {
    c.save();
    c.translate(x, y);
    c.fillStyle = color;
    c.fill(p);
    c.restore();
  }
  const base = crown(0, 0, 50, 12, rng());
  layer(base, 6, 10, '#27502e55');
  c.lineWidth = 4.4;
  c.strokeStyle = '#214d32';
  c.stroke(base);
  layer(base, 0, 0, colors[0]);
  c.clip(base);
  layer(base, -1.8, -5, colors[1]);
  layer(base, -4.2, -10, colors[2]);
  for (let j = 0; j < 7; j++) {
    let a = (TAU * j) / 7 + seed,
      x = cos(a) * 24 - 3,
      y = sin(a) * 23 - 5;
    const p = crown(x, y, 20 + rng() * 4, 7, rng() * TAU);
    layer(p, 1, 3, colors[1]);
    layer(p, 0, 0, colors[2]);
    layer(p, -1.5, -4, colors[3]);
    layer(p, -3, -8, colors[4]);
  }
  const top = crown(-6, -9, 28, 9, seed);
  layer(top, 2, 6, colors[2]);
  layer(top, 0, 1, colors[3]);
  layer(top, -2, -3, colors[4]);
  for (let j = 0; j < 23; j++) {
    let a = rng() * TAU,
      d = 40 * Math.sqrt(rng()),
      x = d * cos(a) - 5,
      y = d * sin(a) - 9;
    c.save();
    c.translate(x, y);
    c.rotate(a * 0.5 + seed);
    let s = 0.5 + rng() * 0.7;
    c.scale(s, s);
    path(
      c,
      'M-1 0Q-7 0 -7 -4Q-2 -5 -1 0M0 0Q-1 -6 4 -7Q6 -2 0 0',
      j % 4 ? colors[5] + 'c0' : colors[2] + '88',
    );
    c.restore();
  }
  return c.canvas;
}
const sprites = { tree: [], rock: [] };
function sprite(o) {
  const set = sprites[o.type],
    k = o.seed % 15;
  return (set[k] ??= (o.type === 'rock' ? rock : tree)(127 * k + 13));
}
