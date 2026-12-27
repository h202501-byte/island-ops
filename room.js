'use strict';
let room = null,
  link = null,
  engine = null,
  selfId = 'host',
  statusText = '',
  playing = false,
  training = false,
  joinTimeout;
const owner = () => selfId === 'host';
const members = () => room?.members || [];
const me = () => members().find((m) => m.id === selfId);
const esc = (text) =>
  String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function switcher(mode, disabled = false) {
  return `<div class="toggle">${['solo', 'team'].map((m) => `<button data-mode="${m}" ${disabled ? 'disabled' : ''} class="${m === mode ? 'selected' : ''}">${icon(m === 'team' ? 'team' : 'user')} ${m === 'team' ? '팀전' : '개인전'}</button>`).join('')}</div>`;
}
$('create').onclick = () => {
  let mode = 'solo';
  modal(
    'create',
    '방 만들기',
    switcher(mode) +
      '<p>최대 6명 · 2선승제<span>라운드당 2분</span></p><footer>방장이 경기를 진행해. 대전이 끝날 때까지 이 창을 열어 둬. 참가자끼리 직접 연결되며 IP 주소가 서로에게 보일 수 있어.</footer><button class="action gold">방 만들기</button>',
  );
  for (const btn of article.querySelectorAll('[data-mode]'))
    btn.onclick = () => {
      mode = btn.dataset.mode;
      for (const b of article.querySelectorAll('[data-mode]')) b.classList.toggle('selected', b === btn);
    };
  article.querySelector('.gold').onclick = () => {
    closePanel();
    connect(mode);
  };
};
function joinDialog(code = '') {
  modal(
    'join',
    '방 참가하기',
    `<div class="entry"><input type="text" id="inviteCode" placeholder="방 코드 6자리" maxlength="6" autocomplete="off" aria-label="방 코드"></div><p>닉네임<span>${esc(playerName())}</span></p><footer>초대받은 코드를 입력해. 참가자끼리 직접 연결되며 IP 주소가 서로에게 보일 수 있어.</footer><button class="action blue">참가하기</button>`,
  );
  let inp = $('inviteCode'),
    btn = article.querySelector('button');
  inp.value = code;
  inp.oninput = () => {
    btn.disabled = !/^[A-Z0-9]{6}$/i.test(inp.value);
  };
  inp.oninput();
  inp.focus();
  inp.onkeydown = (e) => {
    if (e.key === 'Enter') btn.click();
  };
  btn.onclick = () => {
    const id = inp.value.toUpperCase();
    closePanel();
    connect('', id);
  };
}
$('join').onclick = () => joinDialog();
$('practice').onclick = () => {
  training = true;
  selfId = 'host';
  const solo = [{ id: selfId, name: playerName(), team: 'A', kit }];
  startMatch(solo, 'training');
};
function connect(mode, code) {
  const hosting = !!mode;
  const nickname = playerName();
  if (!hosting)
    modal(
      'joining',
      '방 참가하기',
      '<p id="connection">방 찾는 중…</p><button class="action">취소</button>',
    );
  statusText = '온라인 연결 중';
  const session = new RoomLink({
    onOpen(key) {
      if (hosting) {
        selfId = 'host';
        room = {
          mode,
          code: key,
          members: [{ id: selfId, name: nickname, team: 'A', kit, ready: true }],
        };
        showRoom();
      } else {
        selfId = session.id;
        session.send('host', { type: 'hello', name: nickname, kit });
        joinTimeout = setTimeout(() => {
          if (!room) leave('방장이 응답하지 않아.');
        }, 8000);
      }
    },
    onJoin(id) {
      setTimeout(() => {
        if (link === session && !members().some((m) => m.id === id)) session.drop(id);
      }, 6000);
    },
    onLeave(id) {
      if (!room || !members().some((m) => m.id === id)) return;
      if (playing) engine?.postMessage({ type: 'remove', id });
      room.members = members().filter((m) => m.id !== id);
      syncRoom();
    },
    onError(msg) {
      if (link === session) leave(msg);
    },
    onStatus(text) {
      statusText = text;
      if ($('connection')) $('connection').textContent = text;
    },
    onData(id, m) {
      if (link !== session || !m || typeof m !== 'object') return;
      if (hosting) handle(id, m);
      else if (m.type === 'reject') leave(m.reason);
      else if (m.type === 'room') {
        const r = m.room;
        if (
          !r ||
          r.code !== session.code ||
          !['solo', 'team'].includes(r.mode) ||
          !Array.isArray(r.members) ||
          r.members.length > 6 ||
          !r.members.some((p) => p?.id === selfId) ||
          !r.members.every(
            (p) =>
              p &&
              typeof p.id === 'string' &&
              typeof p.name === 'string' &&
              p.name.length <= 12 &&
              ['A', 'B'].includes(p.team) &&
              Gear.valid(p.kit),
          )
        )
          return leave('대기실 정보를 확인할 수 없어.');
        if (!room) {
          clearTimeout(joinTimeout);
          if (menu === 'joining') closePanel();
        }
        room = m.room;
        showRoom();
      } else if (m.type === 'start' && room && !playing) startMatch(members(), room.mode);
      else if (m.type === 'state' && playing) receiveState(m.state);
    },
  });
  link = session;
  if (hosting) session.host();
  else {
    article.querySelector('button').onclick = () => leave();
    session.join(code);
  }
}
function ready() {
  return (
    members().length >= 2 &&
    members().every((m) => m.ready) &&
    (room.mode === 'solo' || new Set(members().map((m) => m.team)).size === 2)
  );
}
function sendAction(msg) {
  if (owner()) handle(selfId, msg);
  else link?.send('host', msg);
}
function broadcast(msg) {
  for (const m of members()) if (m.id !== 'host') link?.send(m.id, msg);
}
function syncRoom() {
  broadcast({ type: 'room', room });
  showRoom();
}
function smallerTeam() {
  return members().filter((m) => m.team === 'A').length * 2 <= members().length ? 'A' : 'B';
}
function handle(id, msg) {
  const member = members().find((m) => m.id === id);
  if (msg.type === 'hello' && !member) {
    let reason = playing
      ? '이미 경기 중인 방이야.'
      : members().length >= 6
        ? '방이 가득 찼어. 최대 6명까지 가능해.'
        : !Gear.valid(msg.kit) || typeof msg.name !== 'string'
          ? '장비 구성을 확인해 줘.'
          : '';
    if (reason) {
      link.send(id, { type: 'reject', reason });
      link.drop(id);
      return;
    }
    let name = msg.name.trim().slice(0, 12) || '플레이어';
    for (let n = 2; members().some((m) => m.name === name); n++) name = msg.name.slice(0, 9) + '·' + n;
    room.members.push({ id, name, kit: msg.kit, team: smallerTeam(), ready: false });
  } else if (!member) return;
  else if (playing) {
    if (msg.type === 'input') engine?.postMessage({ type: 'input', id, input: msg.input });
    return;
  } else if (msg.type === 'kit' && Gear.valid(msg.kit)) {
    member.kit = msg.kit;
    member.ready = id === 'host';
  } else if (msg.type === 'ready' && id !== 'host') member.ready = !member.ready;
  else if (msg.type === 'team' && room.mode === 'team') {
    const other = member.team === 'A' ? 'B' : 'A';
    if (members().filter((m) => m.team === other).length >= 3) return;
    member.team = other;
    member.ready = id === 'host';
  } else if (msg.type === 'mode' && id === 'host' && ['solo', 'team'].includes(msg.mode)) {
    room.mode = msg.mode;
    members().forEach((m, i) => {
      m.team = i % 2 ? 'B' : 'A';
      m.ready = i === 0;
    });
  } else if (msg.type === 'play' && id === 'host' && ready()) {
    broadcast({ type: 'start' });
    startMatch(members(), room.mode);
    return;
  } else return;
  syncRoom();
}
async function invite() {
  const url = new URL(location.href);
  url.hash = 'room=' + room.code;
  try {
    await navigator.clipboard.writeText(url.href);
    notify('초대 링크를 복사했어');
  } catch {
    modal(
      'copy',
      '초대 링크',
      '<div class="entry"><input type="text" id="share" readonly></div><p>링크를 복사해서 전달해 줘.</p>',
    );
    $('share').value = url.href;
    $('share').select();
  }
}
function showRoom() {
  $('lobby').hidden = !!room;
  $('room').hidden = !room;
  if (!room) {
    $('room').replaceChildren();
    return;
  }
  const team = room.mode === 'team',
    side = me().team;
  const rows = members().map(
    (m, i) =>
      `<div class="member"><i class="${team ? 'team' + m.team : ''}">${team ? m.team : i + 1}</i><b>${esc(m.name)}${m.id === selfId ? ' (나)' : ''}</b><small class="${m.ready ? 'yes' : ''}">${m.id === 'host' ? '방장' : m.ready ? '준비 완료' : '대기 중'}</small></div>`,
  );
  while (rows.length < 6) rows.push('<div class="member"><i>+</i><small>빈자리</small></div>');
  $('room').innerHTML =
    `<div class="heading"><h1>${icon('team')}대기실</h1><button class="square" title="방 나가기" aria-label="방 나가기" id="leaveRoom">${icon('exit')}</button></div>
 <div class="roomcode"><b>${room.code}</b><button id="invite">${icon('copy')}초대 링크</button></div>
 <div id="connection" class="muted">${esc(statusText)}</div>
 <div class="party"><span class="label">플레이어 ${members().length}/6 · 2선승</span>${team ? `<button id="teamChange" ${members().filter((m) => m.team !== side).length >= 3 ? 'disabled' : ''}>팀 변경</button>` : ''}</div>
 ${switcher(room.mode, !owner())}${rows.join('')}
 <button id="play" class="action gold" ${owner() && !ready() ? 'disabled' : ''}>${owner() ? '경기 시작' : me().ready ? '준비 취소' : '준비 완료'}</button>`;
  $('invite').onclick = invite;
  $('leaveRoom').onclick = () => leave();
  $('play').onclick = () => sendAction({ type: owner() ? 'play' : 'ready' });
  if (team) $('teamChange').onclick = () => sendAction({ type: 'team' });
  for (let b of $('room').querySelectorAll('[data-mode]'))
    b.onclick = () => {
      if (room.mode !== b.dataset.mode) sendAction({ type: 'mode', mode: b.dataset.mode });
    };
}
function startMatch(roster, mode) {
  if (menu) closePanel();
  playing = true;
  beginView(roster.find((m) => m.id === selfId).kit);
  if (!owner()) return;
  engine = new Worker('./engine.js');
  engine.onerror = () => leave('경기 실행에 실패했어. 새로고침 후 다시 시도해 줘.');
  engine.onmessage = ({ data: state }) => {
    if (!playing) return;
    if (!training) broadcast({ type: 'state', state });
    receiveState(state);
    if (state.phase === 'over' && room) {
      members().forEach((m) => (m.ready = m.id === 'host'));
      syncRoom();
    }
  };
  engine.postMessage({ type: 'start', members: roster, mode });
}
function sendInput(input) {
  if (!playing) return;
  if (owner()) engine?.postMessage({ type: 'input', id: selfId, input });
  else link?.send('host', { type: 'input', input });
}
function stopMatch() {
  playing = training = false;
  document.body.classList.remove('battling');
  resize();
  engine?.terminate();
  engine = null;
  document.body.classList.add('atHome');
  release();
  if (menu) closePanel();
}
function leave(message) {
  clearTimeout(joinTimeout);
  link?.close();
  link = null;
  room = null;
  stopMatch();
  selfId = 'host';
  showRoom();
  if (message) notify(message);
}
function finish(state) {
  const won = state.winner === (room.mode === 'team' ? me().team : selfId);
  const scores = Object.entries(state.scores)
    .map(([side, n]) => `<p>${esc(sideName(side))}<span>${Number(n)}승</span></p>`)
    .join('');
  stopMatch();
  modal(
    'result',
    won ? '최종 승리!' : '경기 종료',
    `<h3>${esc(sideName(state.winner))} 승리</h3>${scores}<button class="action gold">대기실로</button>`,
  );
  article.querySelector('button').onclick = closePanel;
}
function sideName(side) {
  if (!side) return '무승부';
  return room.mode === 'team'
    ? side + '팀'
    : members().find((m) => m.id === side)?.name || '퇴장한 플레이어';
}
const invited = location.hash.match(/^#room=([A-Z0-9]{6})$/i);
if (invited) {
  history.replaceState(null, '', location.pathname + location.search);
  joinDialog(invited[1]);
}
setInterval(controls, 40);
