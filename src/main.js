import { createScene } from './scene.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Для каждой позиции указаны пары [объём в мл, цена в ₽].
// Объёмы и цены основных разделов взяты с фотографии, холодные напитки — из 2ГИС.
const menu = {
  coffee: [
    ['cappuccino', 'Капучино', [[250, 219], [350, 279], [410, 329]]],
    ['flat', 'Флэт уайт', [[250, 269], [350, 319], [410, 389]]],
    ['latte', 'Латте', [[350, 259], [410, 299]]],
    ['mocha', 'Мокачино', [[350, 329], [410, 389]]],
    ['espresso', 'Эспрессо', [[30, 179]]],
    ['americano', 'Американо', [[250, 199], [350, 239]]],
    ['filter', 'Фильтр', [[350, 249]]],
    ['raf', 'Раф классический', [[350, 349], [410, 399]], 'raf'],
    ['cheeseRaf', 'Раф сырный', [[350, 349]]],
    ['halvaRaf', 'Раф халва', [[300, 349]]],
    ['peanutRaf', 'Раф арахисовый', [[350, 349]]],
  ],
  tea: [
    ['cocoa', 'Какао', [[350, 259], [410, 299]]],
    ['black', 'Чай чёрный', [[410, 199]]],
    ['green', 'Чай зелёный', [[410, 219]]],
    ['orange', 'Чай апельсиновый', [[410, 229]]],
    ['buckthorn', 'Чай облепиховый', [[410, 269]]],
    ['berry', 'Чай ягодный', [[410, 269]]],
    ['raspberry', 'Чай малиновый', [[410, 339]]],
  ],
  juice: [
    ['shake', 'Молочный коктейль', [[410, 399]]],
    ['orangeJuice', 'Сок апельсиновый', [[200, 349]]],
    ['grapefruitJuice', 'Сок грейпфрутовый', [[200, 359]]],
  ],
  cold: [
    ['bumble', 'Бамбл апельсиновый', [[400, 379]]],
    ['cherryBumble', 'Бамбл вишнёвый', [[400, 379]]],
    ['iceLatte', 'Айс латте', [[400, 319]]],
    ['iceCap', 'Айс капучино', [[400, 329]]],
    ['tonic', 'Эспрессо-тоник', [[400, 289]]],
    ['lemCitrus', 'Лимонад цитрусовый', [[400, 229]]],
    ['lemBerry', 'Лимонад ягодный', [[400, 269]]],
    ['lemMint', 'Лимонад мятный', [[400, 229]]],
  ],
};

let scene = null, picked = 'cappuccino', pickedVolume = 350;
// Миниатюры, прикреплённые к конкретным позициям в меню 2ГИС.
const photographed = new Set(['cappuccino', 'flat', 'mocha', 'cocoa', 'buckthorn', 'berry', 'orange', 'black']);
const volume = ml => `${ml} мл`;
const rubles = price => `${price} ₽`;
function pick(btn, look, name, ml, price) {
  $$('.drink').forEach(b => b.setAttribute('aria-pressed', b === btn));
  $('[data-now-name]').textContent = ml === null ? name : `${name}, ${volume(ml)}`;
  $('[data-now-price]').textContent = rubles(price);
  picked = look;
  pickedVolume = ml;
  scene?.pour(look, ml);
}
for (const [group, items] of Object.entries(menu)) items.forEach(([id, name, variants, photo = photographed.has(id) ? id : null]) => {
  const li = document.createElement('li');
  const thumb = document.createElement('span');
  thumb.className = 'ph drink__photo';
  thumb.setAttribute('aria-hidden', 'true');
  if (photo) {
    const img = document.createElement('img');
    img.alt = '';
    img.fetchPriority = 'low';
    img.decoding = 'async';
    img.addEventListener('error', () => img.remove(), { once: true });
    img.src = `assets/menu/${photo}.jpg`;
    thumb.append(img);
  }
  const multiple = variants.length > 1;
  const initialIndex = id === 'cappuccino' ? variants.findIndex(([ml]) => ml === 350) : 0;
  const [initialMl, initialPrice] = variants[initialIndex];
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'drink';
  button.setAttribute('aria-pressed', id === 'cappuccino');
  const size = !multiple && initialMl !== null ? ` <small>${volume(initialMl)}</small>` : '';
  button.innerHTML = `<span class="drink__label">${name}${size}</span><span>${rubles(initialPrice)}</span>`;
  if (multiple) {
    li.className = 'drink-card';
    const body = document.createElement('div');
    const sizes = document.createElement('div');
    sizes.className = 'drink-sizes';
    sizes.setAttribute('role', 'group');
    sizes.setAttribute('aria-label', `Объём: ${name}`);
    sizes.style.setProperty('--sizes', variants.length);
    let active = initialIndex;
    sizes.style.setProperty('--size-index', active);
    button.addEventListener('click', () => pick(button, id, name, ...variants[active]));
    const controls = variants.map(([ml, price], index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.textContent = volume(ml);
      option.setAttribute('aria-label', `${volume(ml)}, ${rubles(price)}`);
      option.setAttribute('aria-pressed', index === active);
      option.addEventListener('click', () => {
        controls[active].setAttribute('aria-pressed', 'false');
        active = index;
        option.setAttribute('aria-pressed', 'true');
        sizes.style.setProperty('--size-index', index);
        button.lastElementChild.textContent = rubles(price);
        pick(button, id, name, ml, price);
      });
      return option;
    });
    sizes.append(...controls);
    body.append(button, sizes);
    li.append(thumb, body);
  } else {
    button.prepend(thumb);
    button.addEventListener('click', () => pick(button, id, name, initialMl, initialPrice));
    li.append(button);
  }
  $(`[data-list=${group}]`).append(li);
});

const showTab = name => {
  $$('[data-tab]').forEach(t => t.setAttribute('aria-pressed', t.dataset.tab === name));
  const cold = name === 'cold';
  $('.menu__r').classList.toggle('show-cold', cold);
  $$('[data-desktop-tab]').forEach(t => t.setAttribute('aria-pressed', (t.dataset.desktopTab === 'cold') === cold));
  $$('[data-group]').forEach(g => g.classList.toggle('off', g.dataset.group !== name));
};
$$('[data-tab], [data-desktop-tab]').forEach(t => t.addEventListener('click', () => {
  const group = t.dataset.tab ?? t.dataset.desktopTab;
  showTab(group);
  $(`[data-list=${group}] .drink`).click();
}));
showTab('coffee');

const routes = $('#route-picker');
if (typeof routes.showModal === 'function') {
  for (const link of $$('[data-route]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', routes.id);
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      routes.showModal();
    });
  }
  routes.addEventListener('click', event => {
    if (event.target === routes || event.target.closest('.route-picker__links a')) routes.close();
  });
}

// Открыто ли сейчас, по времени Тюмени (UTC+5).
function status() {
  const now = new Date(Date.now() + 5 * 36e5), hours = d => (d % 6 === 0 ? [9, 17] : [8, 19]);
  const day = now.getUTCDay(), h = now.getUTCHours() + now.getUTCMinutes() / 60, [from, to] = hours(day);
  const open = h >= from && h < to;
  const text = open ? `Открыто до ${to}:00` : h < from ? `Откроемся в ${from}:00` : `Откроемся завтра в ${hours((day + 1) % 7)[0]}:00`;
  $$('[data-status]').forEach(e => { e.textContent = text; e.classList.toggle('open', open); });
}
status(); setInterval(status, 6e4);

const play = $('[data-play]');
play.addEventListener('click', e => {
  if (!scene) return;
  e.preventDefault();
  scene.play();
});

async function startScene() {
  // Показать экран загрузки до инициализации WebGL.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  let deadline;
  const pageReady = Promise.allSettled([
    document.fonts?.ready,
    $('.hero__preview').decode(),
  ]);
  try {
    scene = createScene($('#scene'), $$('[data-spot]'));
    scene.pour(picked, pickedVolume);
    const steps = $$('[data-steps] li'), ticks = $$('[data-ticks] i');
    scene.onStep(n => { steps.forEach((s, i) => s.classList.toggle('on', i === n)); ticks.forEach((t, i) => t.classList.toggle('on', i <= n)); });
    const sceneReady = scene.ready.catch(useStaticPage);
    const timeout = new Promise(resolve => { deadline = setTimeout(resolve, 20000); });
    await Promise.race([Promise.all([sceneReady, pageReady]), timeout]);
  } catch (e) {
    useStaticPage(e);
  } finally {
    clearTimeout(deadline);
    document.documentElement.classList.remove('scene-starting');
    // Пока контент был скрыт, браузер мог пропустить переход по якорю.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }
}
function useStaticPage(e) {
  console.warn('3D недоступно, страница работает без сцены', e);
  scene = null;
  $('#scene').remove();
  document.documentElement.classList.remove('scene-ready');
  document.documentElement.classList.add('flat');
}
startScene();
