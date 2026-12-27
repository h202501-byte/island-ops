'use strict';
const artPaths = {
  reset: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2Z"/>',
  team: '<circle cx="8" cy="8" r="4"/><path d="M2 20v-2a6 5 0 0 1 12 0v2ZM16 4a4 4 0 0 1 0 8m1 2q5 1 5 6h-4"/>',
  dice: '<rect x="2" y="2" width="20" height="20" rx="4"/><path stroke-width="3.2" d="M7 7h.01M17 17h.01M7 17h.01M17 7h.01M12 12h.01"/>',
  plus: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v10M7 12h10"/>',
  enter: '<path d="M13 3h6q2 0 2 2v14q0 2-2 2h-6M3 12h12M9 6l6 6-6 6"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><path d="M12 1v5M1 12h5M12 18v5M18 12h5"/><circle cx="12" cy="12" r="1"/>',
  weight: '<path d="M6 9h12l3 12H3Z"/><circle cx="12" cy="5.5" r="3.5"/>',
  speed:
    '<circle cx="16" cy="4" r="2"/><path d="m5 10 4-3 5 2 3 4h4m-8-4-4 6 6 1-2 6M9 15l-3 4H2M2 13h3"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  exit: '<path d="M12 3H3v18h9m-2-9h12m-6-6 6 6-6 6"/>',
  empty: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
};
function icon(key) {
  return `<svg aria-hidden="true" class="ic" viewBox="0 0 24 24">${artPaths[key]}</svg>`;
}
function storage(key, value) {
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem('io-' + key));
    localStorage.setItem('io-' + key, JSON.stringify(value));
  } catch {}
}
const saved = storage('kit');
let kit = Gear.valid(saved) ? saved : { ...Gear.defaults };
const kg = (g) => +(g / 1000).toFixed(3);
const kitSlots = ['helmet', 'vest', 'primary', 'secondary', 'grenades', 'ammo'];
const fieldTitle = { ...Gear.names, grenades: '투척무기', ammo: '탄약' };
function ammoArt() {
  return `<svg viewBox="0 0 84 48" aria-hidden="true">${[0, 1, 2].map((i) => `<g transform="translate(${10 + 20 * i} 1) rotate(10 9 25)" stroke="#122235" stroke-width="2.7" stroke-linejoin="round"><path d="M4 21V11Q5 6 9 2Q13 6 14 11V21" fill="#e47c38"/><path d="M2 36V20L4 15H14L16 20V36L15 39H3Z" fill="#f3b32b"/><path d="M6 19V34" stroke="#fff199"/><path d="M1 39H17V44H1Z" fill="#ffda58"/></g>`).join('')}</svg>`;
}
function gearArt(field, value) {
  if (field === 'grenades') return weaponArt('frag') + weaponArt('smoke');
  if (field === 'ammo') return ammoArt();
  if (!value) return icon('empty');
  if (field === 'helmet' || field === 'vest') {
    const color = ['', '#d9dfe4', '#8ca4b7', '#596072'][value];
    return $(field)
      .querySelector('svg')
      .outerHTML.replace(/#c5d1da|#e2e8ef/g, color)
      .replace(/#8196a7|#889eac/g, ['', '#a9b7ca', '#59758d', '#283144'][value]);
  }
  return weaponArt(value);
}
function weightBox(k) {
  return `<div class="weight">${icon('weight')} 총 무게 <b><em>${kg(Gear.weight(k))}</em> / 20 kg</b></div><span class="meter"><i style="width:${(100 * Gear.weight(k)) / Gear.limit}%"></i></span>`;
}
function renderGear() {
  $('gearGrid').innerHTML = kitSlots
    .map((f) => {
      let v = kit[f],
        label =
          f === 'grenades'
            ? kit.frag + kit.smoke + '개'
            : f === 'ammo'
              ? kit.mainAmmo + kit.subAmmo + '발'
              : !v
                ? '미장착'
                : typeof v === 'number'
                  ? 'Lv. ' + v
                  : weapons[v].name;
      return `<button class="cell" data-field="${f}"><small>${fieldTitle[f]}</small>${icon('next')}<div class="art ${f === 'grenades' ? 'paired' : f}">${gearArt(f, v)}</div><strong class="${/[가-힣]/.test(label) ? 'ko' : ''}">${label}</strong></button>`;
    })
    .join('');
  $('stats').innerHTML =
    weightBox(kit) +
    `<div>${icon('speed')} 이동 속도<b>${(Gear.speed(kit) * 100).toFixed(1)}%</b></div>`;
}
function modal(id, title, content) {
  release();
  menu = id;
  panel.querySelector('h2').textContent = title;
  article.innerHTML = content;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function saveGear(next) {
  if (!Gear.valid(next)) return;
  kit = next;
  storage('kit', kit);
  renderGear();
  closePanel();
  if (room) sendAction({ type: 'kit', kit });
}
function pick(field) {
  if (!Gear.choices[field]) return quantities(field);
  const armor = field === 'helmet' || field === 'vest',
    ammoKey = field === 'primary' ? 'mainAmmo' : 'subAmmo';
  const options = Gear.choices[field].map((value) => {
    const next = { ...kit, [field]: value };
    const w = weapons[value];
    if (!armor && value !== kit[field]) {
      next[ammoKey] = 0;
      if (w)
        next[ammoKey] = Math.max(
          0,
          Math.min(w.cap, Math.floor((Gear.limit - Gear.weight(next)) / Gear.gun[value][1])),
        );
    }
    return { next, w, value };
  });
  modal(
    'gear',
    fieldTitle[field],
    `<footer>${field === 'helmet' ? '피격 시 20% 확률로 3배 피해가 발생해. 헬멧은 치명타 피해만 줄여 줘.' : field === 'vest' ? '조끼는 일반 피해와 치명타 피해를 모두 줄여 줘.' : '총기를 바꾸면 남은 무게 안에서 한 탄창까지 채워져. 탄약 슬롯에서 수량을 조절할 수 있어.'}</footer><div class="selection">${options
      .map(({ next, w, value }) => {
        const name = !value ? '미장착' : armor ? 'Lv. ' + value : w.name;
        const stat = !value
          ? '0 kg'
          : armor
            ? `${field === 'helmet' ? '치명타' : '전체'} 피해 −${(Gear[field][value] * 100) | 0}% · ${kg(Gear.grams[field][value])} kg`
            : `${w.group} · ${w.cap}발 · ${kg(Gear.gun[value][0])} kg<br>피해 ${w.damage}${w.pellets > 1 ? '×9' : ''} · 사거리 ${w.range}<br>탄속 ${w.speed} · 퍼짐 ±${((w.spread * 180) / Math.PI).toFixed(1)}°`;
        return `<button class="item ${kit[field] === value ? 'selected' : ''}" ${Gear.valid(next) ? '' : 'disabled'}><div>${gearArt(field, value)}</div>${name}<small>${Gear.valid(next) ? stat : '무게 초과'}</small></button>`;
      })
      .join('')}</div>${weightBox(kit)}`,
  );
  article.querySelectorAll('.item').forEach((b, i) => (b.onclick = () => saveGear(options[i].next)));
}
function quantities(field) {
  const next = { ...kit },
    ammo = field === 'ammo',
    fields = ammo ? ['mainAmmo', 'subAmmo'] : ['frag', 'smoke'],
    units = Gear.units(kit);
  modal(
    'quantity',
    fieldTitle[field],
    `<footer>${ammo ? '장전된 탄까지 포함한 전체 수량이야.' : '수류탄과 연막탄은 원하는 비율로 섞을 수 있어.'} 숫자를 눌러 직접 입력해도 돼.</footer>
 ${fields
   .map((key) => {
     const id = ammo ? kit[key === 'mainAmmo' ? 'primary' : 'secondary'] : key;
     if (!id) return `<p>${Gear.names[key]} · 무기 미장착</p>`;
     return `<section class="count" data-key="${key}"><div><div class="sample">${weaponArt(id)}</div>${ammo ? weapons[id].name : Gear.names[key]}<span>${units[key]} g / ${ammo ? '발' : '개'}</span></div>
   <div>${ammo ? '<button data-step="-10">−10</button>' : ''}<button data-step="-1">−</button><input inputmode="numeric" type="number" min="0" aria-label="${Gear.names[key]}" value="${kit[key]}"><button data-step="1">+</button>${ammo ? '<button data-step="10">+10</button>' : ''}</div></section>`;
   })
   .join('')}<div id="measure"></div><button class="action gold">적용</button>`,
  );
  const refresh = () => {
    $('measure').innerHTML = weightBox(next);
    for (const row of article.querySelectorAll('.count')) {
      let key = row.dataset.key,
        inp = row.querySelector('input'),
        max = next[key] + Math.floor((Gear.limit - Gear.weight(next)) / units[key]);
      inp.max = max;
      function adjust(n) {
        next[key] = clamp(Math.floor(n) || 0, 0, max);
        inp.value = next[key];
        refresh();
      }
      inp.onfocus = () => inp.select();
      inp.oninput = () => {
        if (inp.value !== '') adjust(+inp.value);
        else {
          next[key] = 0;
          refresh();
        }
      };
      inp.onblur = () => (inp.value = next[key]);
      for (let b of row.querySelectorAll('button')) {
        let n = +b.dataset.step;
        b.disabled = next[key] + n < 0 || next[key] + n > max;
        b.onclick = () => adjust(next[key] + n);
      }
    }
  };
  refresh();
  article.querySelector('.action').onclick = () => saveGear(next);
}
function randomName() {
  const roll = (a) => a[Math.floor(Math.random() * a.length)];
  return (
    roll(['날쌘', '용감한', '웃는', '신난', '작은', '푸른']) +
    ' ' +
    roll(['수달', '상어', '펭귄', '돌고래', '고래', '문어', '갈매기']) +
    Math.floor(10 + Math.random() * 90)
  );
}
function playerName() {
  let name = $('nickname').value.trim().slice(0, 12) || randomName();
  $('nickname').value = name;
  storage('nick', name);
  return name;
}
$('brand').innerHTML = $('logo').innerHTML;
$('gearHeading').insertAdjacentHTML('afterbegin', $('armory').querySelector('svg').outerHTML);
for (let id of ['help', 'full', 'settings']) {
  let btn = document.createElement('button');
  btn.title = $(id).title;
  btn.setAttribute('aria-label', $(id).getAttribute('aria-label'));
  btn.innerHTML = $(id).innerHTML;
  btn.onclick = () => $(id).click();
  $('shortcuts').append(btn);
}
$('nickname').value = storage('nick') || randomName();
$('nickname').onchange = playerName;
$('dice').onclick = () => {
  $('nickname').value = randomName();
  playerName();
};
$('profile').querySelector('label').insertAdjacentHTML('afterbegin', icon('user'));
for (let [id, k] of [
  ['create', 'plus'],
  ['join', 'enter'],
  ['practice', 'target'],
  ['dice', 'dice'],
  ['restore', 'reset'],
])
  $(id).insertAdjacentHTML('afterbegin', icon(k));
$('restore').onclick = () => {
  modal(
    'reset',
    '기본 장비로 초기화',
    '<footer>현재 장비와 탄약 수량을 처음 설정으로 되돌릴까?</footer><button class="action gold">초기화</button>',
  );
  article.querySelector('button').onclick = () => saveGear({ ...Gear.defaults });
};
$('gearGrid').onclick = (e) => {
  const cell = e.target.closest('.cell');
  if (cell) pick(cell.dataset.field);
};
renderGear();
