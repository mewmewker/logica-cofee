import { createScene } from './scene.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

import {validateSnapshot} from '../menu/snapshot.mjs';
import {rubles} from '../menu/menu-schema.mjs';
import { renderItem } from '../menu/menu-view.mjs';
let snapshot;
try { snapshot=validateSnapshot(JSON.parse(document.getElementById('published-menu').textContent),document.body.dataset.branch); } catch {
  snapshot={menu:{groups:{coffee:[],tea:[],juice:[],cold:[],food:[],desserts:[]}},revision:0};
  const note=document.querySelector('[data-menu-status]');note.hidden=false;note.textContent='Меню временно недоступно. Уточните наличие и цены в кофейне.';
}
const menu=snapshot.menu;
if(snapshot.revision>1)document.querySelector('.branch-menu-note:not([data-menu-status])')?.setAttribute('hidden','');
let scene = null, picked = 'cappuccino', pickedVolume = 350;
function pick(btn,item,variant){
  $$('.drink').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
  $('[data-now-name]').textContent=`${item.name}, ${variant.size}`;
  $('[data-now-price]').textContent=rubles(variant.price);
  picked=item.look;pickedVolume=parseInt(variant.size);scene?.pour(picked,pickedVolume);
}
for(const [group,items] of Object.entries(menu.groups)){
 const list=$(`[data-list="${group}"]`);list.replaceChildren();
 for(const item of items.filter(i=>!i.hidden))list.append(renderItem(group,item,pick,''));
 if(!list.children.length){const li=document.createElement('li');li.textContent='Пока нет позиций';list.append(li);}
}
const cap=menu.groups.coffee.find(i=>i.id==='cappuccino'&&!i.hidden);
const capVariant=cap?.variants.find(v=>v.size==='350 мл')??cap?.variants[0];
if(capVariant) $('[data-process-offer]').textContent=`${cap.name} ${capVariant.size}, ${rubles(capVariant.price)}. Можно забирать.`;
else $('[data-process-offer]').textContent='Напиток готов. Можно забирать.';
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
  $(`[data-list=${group}] .drink`)?.click();
}));
showTab('coffee');
const initial=$('[data-list=coffee] .drink')??$('.drink');if(initial)initial.click();else{$('[data-now-name]').textContent='Напитков пока нет';$('[data-now-price]').textContent='';}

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
  try {
    const activeScene = createScene($('#scene'), $$('[data-spot]'));
    const steps = $$('[data-steps] li'), ticks = $$('[data-ticks] i');
    activeScene.onStep(n => {
      steps.forEach((s, i) => s.classList.toggle('on', i === n));
      ticks.forEach((t, i) => t.classList.toggle('on', i <= n));
    });
    const sceneReady = activeScene.ready.then(async () => {
      scene = activeScene;
      scene.pour(picked, pickedVolume);
      prepareMenu();
      await new Promise(resolve => setTimeout(resolve, 1000));
    }).catch(useStaticPage);
    const timeout = new Promise(resolve => { deadline = setTimeout(resolve, 20000); });
    await Promise.race([sceneReady, timeout]);
  } catch (e) {
    useStaticPage(e);
  } finally {
    clearTimeout(deadline);
    document.documentElement.classList.remove('scene-starting');
    // Пока контент был скрыт, браузер мог пропустить переход по якорю.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    $$('[data-process], #menu').forEach(section => prepareBelowHero.observe(section));
  }
}

// Пока посетитель крутит стаканчик на первом экране, загрузка меню не мешает жесту.
const prepareBelowHero = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.intersectionRatio >= .01)) return;
  prepareBelowHero.disconnect();
  for (const photo of $$('img.ph[loading="lazy"]')) {
    photo.fetchPriority = 'low';
    photo.loading = 'eager';
  }
}, { threshold: .01 });
function prepareMenu() {
  void scene?.warmMenu().catch(error => {
    console.warn('Фоновая подготовка текстур меню прервалась', error);
  });
}
function useStaticPage(e) {
  console.warn('3D недоступно, страница работает без сцены', e);
  scene = null;
  $('#scene').remove();
  document.documentElement.classList.remove('scene-ready');
  document.documentElement.classList.add('flat');
}
startScene();
