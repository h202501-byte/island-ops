'use strict';
const panel = $('panel'),
  article = panel.querySelector('article');
let menu = '',
  toastTimer;
function notify(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1500);
}
function updateBars() {
  for (let name of ['hp', 'energy']) {
    let n = Math.ceil(player[name]);
    if ($(name + 'Text').textContent !== String(n)) {
      $(name).style.width = n + '%';
      $(name + 'Text').textContent = n;
    }
  }
}
function updateHUD() {
  updateBars();
  for (let part of ['helmet', 'vest']) $(part).querySelector('span').textContent = 'Lv. ' + player[part];
  const id = loadout[slot],
    w = weapons[id],
    s = player;
  $('current').textContent = w.name;
  $('mode').textContent = player.reload ? '장전 중' : w.reload ? (w.auto ? '연발' : '단발') : w.group;
  $('ammo').style.display = w.cap ? 'flex' : 'none';
  $('rounds').textContent = s.ammo;
  $('reserve').textContent = w.reload ? '/ ' + s.res : '';
  $('ammo').querySelector('svg').style.display = w.reload ? 'block' : 'none';
  loadout.forEach((id, i) => {
    let btn = $('slots').children[i];
    if (!btn) {
      btn = document.createElement('button');
      $('slots').append(btn);
      btn.onclick = () => select(i);
    }
    btn.className = 'slot' + (i === slot ? ' active' : '');
    btn.setAttribute('aria-pressed', String(i === slot));
    btn.disabled = !id || (i >= 3 && !player[id]);
    if (!id) {
      btn.innerHTML = '<small class="ko">없음</small><kbd>' + (i + 1) + '</kbd>';
      btn.dataset.id = '';
      btn.title = '미장착';
      btn.setAttribute('aria-label', btn.title);
      return;
    }
    if (btn.dataset.id !== id) {
      btn.dataset.id = id;
      btn.title = weapons[id].name + ' (' + (i + 1) + ')';
      btn.setAttribute('aria-label', btn.title);
      btn.innerHTML = weaponArt(id) + '<kbd>' + (i + 1) + '</kbd>' + (i >= 3 ? '<strong></strong>' : '');
    }
    if (i >= 3) btn.querySelector('strong').textContent = '×' + player[id];
  });
}
const mapBase = surface(960);
function initMap() {
  const m = mapBase;
  m.translate(480, 480);
  m.scale(0.16, 0.16);
  m.fillStyle = '#268eae';
  m.fillRect(-3000, -3000, 6000, 6000);
  for (let [i, color] of [
    [0, '#47c9d0'],
    [3, '#ffebae'],
    [6, '#95d663'],
  ]) {
    m.fillStyle = color;
    m.fill(layers[i][0]);
  }
  for (let obj of patches) {
    m.fillStyle = obj.color;
    m.fill(obj.p);
  }
  m.strokeStyle = '#19383533';
  m.lineWidth = 15;
  m.beginPath();
  for (let j = -3; j <= 3; j++) {
    let d = j * 750;
    m.moveTo(d, -3000);
    m.lineTo(d, 3000);
    m.moveTo(-3000, d);
    m.lineTo(3000, d);
  }
  m.stroke();
}
function drawMap(el) {
  let m = el.getContext('2d'),
    l = el.width;
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.drawImage(mapBase.canvas, 0, 0, l, l);
  m.translate(l / 2, l / 2);
  m.scale(l / 6000, l / 6000);
  for (let o of objects)
    if (!o.gone) {
      const r = o.r * o.size;
      if (el.id === 'mini') circle(m, o.x, o.y, r * 0.71, o.type === 'tree' ? '#419341' : '#75937d');
      else m.drawImage(sprite(o), o.x - r * 1.42, o.y - r * 1.42, r * 2.84, r * 2.84);
    }
  for (const other of actors) {
    if (other.id === player.id || !other.hp || room?.mode !== 'team' || other.team !== player.team)
      continue;
    circle(m, other.x, other.y, el.id === 'mini' ? 112 : 60, '#5cd9ff', ink, 20);
  }
  m.translate(player.x, player.y);
  m.rotate(player.angle);
  if (el.id === 'mini') m.scale(2.62, 2.62);
  const cone = m.createRadialGradient(0, 0, 0, 0, 0, 520);
  cone.addColorStop(0, '#fff9');
  cone.addColorStop(1, '#fff0');
  m.fillStyle = cone;
  m.beginPath();
  m.moveTo(0, 0);
  m.arc(0, 0, 520, -0.61, 0.61);
  m.fill();
  m.lineJoin = 'round';
  shape(
    m,
    [
      [114, 0],
      [-84, -78],
      [-53, 0],
      [-84, 78],
    ],
    '#fff',
    ink,
    24,
  );
}
function compass() {
  const ctx = $('compass').getContext('2d');
  const bearing = ((player.angle * 180) / Math.PI + 450) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  ctx.setTransform(2, 0, 0, 2, 480, 0);
  ctx.clearRect(-240, 0, 480, 61);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (let j = -17; j <= 17; j++) {
    let deg = (Math.round(bearing / 5) + j) * 5,
      x = (deg - bearing) * 2.95;
    let n = (deg + 360) % 360;
    ctx.globalAlpha = clamp((235 - Math.abs(x)) / 65, 0, 1);
    let big = n % 15 === 0,
      card = n % 45 === 0;
    ctx.fillStyle = '#fcffef';
    ctx.fillRect(x - 1, 33, big ? 2.5 : 1.7, big ? 10 : 5);
    if (big) {
      const label = card ? dirs[n / 45] : n;
      ctx.font = (card ? '22px' : '16px') + ' Barlow';
      ctx.strokeStyle = '#273532b0';
      ctx.lineWidth = 3;
      ctx.strokeText(label, x, 26);
      ctx.fillText(label, x, 26);
    }
  }
  ctx.globalAlpha = 1;
  shape(
    ctx,
    [
      [-8, 47],
      [8, 47],
      [0, 57],
    ],
    '#ffda4d',
    '#2e3526',
    2,
  );
}
function closePanel() {
  panel.close();
  menu = '';
  document.activeElement.blur();
}
function dismiss() {
  if (menu === 'joining') leave();
  else closePanel();
}
function openPanel(name) {
  if (menu === name) return closePanel();
  if (name === 'map' && player) {
    modal(name, training ? '훈련 섬' : '전술 지도', '<canvas width="960" height="960"></canvas>');
    drawMap(article.querySelector('canvas'));
  } else if (name === 'help') {
    const rows = [
      ['W A S D / 방향키', '이동'],
      ['Shift + 이동', '달리기'],
      ['마우스 / 좌클릭', '조준 / 공격'],
      ['R', '재장전'],
      ['1 – 5 / 휠', '장비 전환'],
      ['Tab', '내 장비'],
      ['M / F', '지도 / 전체 화면'],
      ['H / Esc', '조작법 / 설정'],
    ];
    modal(
      name,
      '조작법',
      rows.map(([key, desc]) => '<p><span>' + key + '</span>' + desc + '</p>').join('') +
        '<footer>터치 화면 왼쪽을 드래그해 이동하고 오른쪽을 눌러 공격해. 멀리 드래그하면 달릴 수 있어.</footer>',
    );
  } else if (name === 'settings') {
    modal(
      name,
      '설정',
      '<label>나침반 표시<input type="checkbox"></label><label>파편 효과<input type="checkbox"></label><p><button id="guide">조작법</button>' +
        (training ? '<button id="restart">훈련 초기화</button>' : '') +
        '</p>' +
        (playing
          ? '<button class="action" id="goHome">' +
            (training ? '홈으로' : owner() ? '방 닫고 나가기' : '경기 나가기') +
            '</button>'
          : ''),
    );
    const [bearing, pieces] = article.querySelectorAll('input');
    bearing.checked = showCompass;
    pieces.checked = showParticles;
    bearing.onchange = () => {
      showCompass = bearing.checked;
      $('compass').style.display = showCompass ? 'block' : 'none';
    };
    pieces.onchange = () => (showParticles = pieces.checked);
    $('guide').onclick = () => openPanel('help');
    if (training)
      $('restart').onclick = () => {
        stopMatch();
        $('practice').click();
      };
    if (playing) $('goHome').onclick = () => leave();
  } else if (name === 'armory' && player) {
    const rows = loadout
      .map(
        (id, i) =>
          '<p>' +
          ['주무기', '보조무기', '근접', '수류탄', '연막탄'][i] +
          '<span>' +
          (i >= 3 ? Number(player[id]) + '개' : weapons[id]?.name || '미장착') +
          '</span></p>',
      )
      .join('');
    modal(
      name,
      '내 장비',
      weightBox(activeKit) +
        rows +
        '<footer>로드아웃은 홈과 대기실에서 바꿀 수 있어.</footer>' +
        (training ? '<button class="action gold" id="back">홈으로</button>' : ''),
    );
    if (training) $('back').onclick = () => leave();
  }
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.fullscreenEnabled)
    document.documentElement.requestFullscreen().catch(() => notify('전체 화면을 사용할 수 없어'));
  else notify('이 브라우저에서는 전체 화면을 지원하지 않아');
}
for (let id of ['map', 'settings', 'help', 'armory']) $(id).onclick = () => openPanel(id);
$('helmet').onclick = () => openPanel('armory');
$('vest').onclick = () => openPanel('armory');
$('full').onclick = fullscreen;
$('close').onclick = dismiss;
panel.oncancel = (e) => {
  e.preventDefault();
  dismiss();
};
panel.onclick = (e) => {
  const b = panel.getBoundingClientRect();
  if (
    e.target === panel &&
    (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
  )
    dismiss();
};
window.addEventListener('blur', release);
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  let key = e.code;
  if (!playing || !player) {
    if (!menu && !['INPUT', 'TEXTAREA'].includes(e.target.tagName) && key === 'KeyH') openPanel('help');
    return;
  }
  if (key === 'Tab' && (!menu || menu === 'armory')) e.preventDefault();
  if (e.repeat) return;
  if (key === 'Escape') {
    e.preventDefault();
    if (menu) closePanel();
    else openPanel('settings');
    return;
  }
  if (key === 'KeyH') {
    openPanel('help');
    return;
  }
  if (key === 'KeyM') {
    openPanel('map');
    return;
  }
  if (key === 'Tab' && (!menu || menu === 'armory')) {
    openPanel('armory');
    return;
  }
  if (menu) return;
  keys.add(key);
  controls();
  if (/^Digit[1-5]$/.test(key)) select(Number(key[5]) - 1);

  if (key === 'KeyR') controls({ reload: true });
  if (key === 'KeyF') fullscreen();
});
window.addEventListener('keyup', (e) => {
  if (keys.delete(e.code)) controls();
});
window.addEventListener('wheel', (e) => {
  if (playing && player && !menu && e.deltaY) {
    for (let i = 1; i < 5; i++) {
      const j = (slot + 5 + i * Math.sign(e.deltaY)) % 5;
      if (loadout[j] && (j < 3 || player[loadout[j]])) {
        select(j);
        break;
      }
    }
  }
});
function point(e) {
  aim.x = (e.clientX - width / 2) / zoom;
  aim.y = (e.clientY - height / 2) / zoom;
  if (hypot(aim.x, aim.y) > 1) player.angle = atan2(aim.y, aim.x);
}
world.onpointerdown = (e) => {
  if (!playing || !player || e.button !== 0 || menu) return;
  world.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && !joystick && e.clientX < width * 0.45) {
    joystick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    return;
  }
  fireTouch = e.pointerId;
  point(e);
  held = true;
  controls({ fire: true });
};
world.onpointermove = (e) => {
  if (menu || !playing || !player) return;
  if (joystick?.id === e.pointerId) {
    joystick.dx = e.clientX - joystick.x;
    joystick.dy = e.clientY - joystick.y;
    if (hypot(joystick.dx, joystick.dy) < 6) joystick.dx = joystick.dy = 0;
  } else if (e.pointerType === 'mouse' || fireTouch === e.pointerId) point(e);
};
world.onlostpointercapture =
  world.onpointerup =
  world.onpointercancel =
    (e) => {
      if (joystick?.id === e.pointerId) joystick = null;
      if (fireTouch === e.pointerId) {
        fireTouch = null;
        held = false;
        controls();
      }
    };
world.oncontextmenu = (e) => e.preventDefault();
initMap();
