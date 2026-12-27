import * as THREE from 'three';
import { makeCup, makeGlass, makeSteam, makeGround } from './models.js';
import { drinks } from './drinks.js';
import { createProcess, camera as shot, STEPS } from './process.js';
import { glassTexture, menuPainter, surfaceTexture } from './textures.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const CUP_SPAN = 2.7; // сколько единиц сцены по высоте помещается в якорь со стаканчиком

// Студийный свет: серая комната с тремя софтбоксами, их видно в бликах стали и крышки.
function studio(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: '#7f8183', side: THREE.BackSide })));
  const box = (w, h, x, y, z, power, tint = '#fff') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(9, 7, -9, 8, 5, 6, '#fff4e4'); box(3, 10, 11, 4, 1, 4.5, '#eaf6ff'); box(8, 4, 1, 12, -7, 2.4);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .02, .1, 100, { size: 128 }).texture; p.dispose();
  return t;
}

export function createScene(canvas, anchors) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(); scene.environment = studio(renderer); scene.environmentIntensity = .8;
  const camera = new THREE.PerspectiveCamera(26, 1, .1, 120), TAN = Math.tan(13 * Math.PI / 180);
  const lamp = new THREE.DirectionalLight('#fff3e6', 1.35);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.radius = 4; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .035;
  const fill = new THREE.DirectionalLight('#fff3e6', .4);
  fill.position.set(-2.45, 7, 4);
  scene.add(lamp, lamp.target, fill);

  // Рамка теней узкая вокруг стаканчика и широкая, когда в кадре оборудование.
  let shadowHalf = 0;
  function aim(half, y) {
    lamp.position.set(-3.6, 7 + y, 3.4); lamp.target.position.set(0, y, 0);
    if (half !== shadowHalf) {
      Object.assign(lamp.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: .5, far: 18 });
      lamp.shadow.camera.updateProjectionMatrix();
    }
    shadowHalf = half;
  }

  const cup = makeCup(), glass = makeGlass(), steam = makeSteam(), ground = makeGround();
  const spin = new THREE.Group(); spin.add(cup.group, glass.group);
  scene.add(spin, steam.mesh, ground.group);

  const section = document.querySelector('[data-process]'), stage = section.querySelector('[data-stage]'), brewSpot = section.querySelector('[data-brew]');
  const brew = createProcess(scene, cup);
  let track = null, onStep = null, step = -1;

  let stableFrames = 0, quality = 1, W = 1, H = 1, spots = [];
  let bufferWidth, bufferHeight, bufferRatio;
  const state = { id: 'cappuccino', picked: 'cappuccino', next: null, cold: 0, coldTarget: 0, level: drinks.cappuccino.look.level, pour: 1, px: 0, py: 0, mx: 0, my: 0, turn: 0, kick: 0 };
  const cupSizes = { 250: [.93, .83], 350: [1, 1], 410: [1.035, 1.095] };
  let pickedVolume = 350, cupWidth = 1, cupHeight = 1;
  cup.setLook('cappuccino', drinks.cappuccino.look);

  function resizeBuffer() {
    const ratio = Math.min(devicePixelRatio, 1.75, Math.sqrt(1_250_000 / (W * H))) * quality;
    if (W === bufferWidth && H === bufferHeight && ratio === bufferRatio) return;
    bufferWidth = W; bufferHeight = H; bufferRatio = ratio;
    renderer.setDrawingBufferSize(W, H, ratio);
    renderer.transmissionResolutionScale = Math.max(.5, quality);
  }

  function measure() {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    resizeBuffer(); camera.aspect = W / H;
    spots = anchors.map(el => {
      const r = el.getBoundingClientRect(), d = el.dataset;
      return { x: r.left + r.width / 2, y: r.top + scrollY + r.height / 2, h: r.height, size: Math.min(r.width, r.height * (+d.fit || 1)), el: +d.el, az: +d.az, drink: d.drink, cut: 'cut' in d };
    });
    const s = section.getBoundingClientRect(), g = stage.getBoundingClientRect(), b = brewSpot.getBoundingClientRect(), top = s.top + scrollY;
    track = {
      top,
      end: top + s.height - g.height,
      x: b.left + b.width / 2,
      y: b.top - g.top + b.height / 2,
      size: Math.min(b.height, b.width * (W <= 860 ? 1.08 : 1.3)),
    };
    shadowKey = '';
    wake();
  }

  // Номер шага приготовления по прокрутке: от -1 (первый экран) до STEPS + 1 (меню).
  function brewAt() {
    const y = scrollY, { top, end } = track;
    if (y < top) return Math.max(-1, y / top - 1);
    return y <= end ? (y - top) / (end - top) * STEPS : STEPS + Math.min(1, (y - end) / Math.max(1, spots[1].y - H / 2 - end));
  }

  function pose() {
    const u = brewAt();
    if (u < 1 + STEPS) {
      const s = shot(clamp(u, 0, STEPS)), here = { x: track.x, y: track.y, unit: track.size / s.span, el: s.el, az: s.az, ty: s.ty };
      const spot = u > STEPS ? spots[1] : spots[0], t = u < 0 ? ease(clamp((u + 1) / .85)) : u > STEPS ? 1 - ease(clamp((u - STEPS) / .9)) : 1;
      const there = { x: spot.x, y: spot.y - scrollY, unit: spot.size / CUP_SPAN, el: spot.el, az: spot.az, ty: .95 };
      const q = {}; for (const n in here) q[n] = lerp(there[n], here[n], t);
      const menuVisible = u > STEPS && spot.y - scrollY - spot.h / 2 < H;
      return { ...q, u, drink: menuVisible ? undefined : 'cappuccino' };
    }
    const mid = scrollY + H / 2;
    let i = 1; while (i < spots.length - 2 && mid > spots[i + 1].y) i++;
    const a = spots[i], b = spots[i + 1];
    let t = clamp((mid - a.y) / (b.y - a.y));
    t = b.cut ? +(t > .5) : ease(clamp((t - .12) / .76));
    const mix = k => lerp(a[k], b[k], t);
    return { u, ty: .95, x: mix('x'), y: mix('y') - scrollY, unit: mix('size') / CUP_SPAN, el: mix('el'), az: mix('az'), drink: (t > .5 ? b : a).drink };
  }

  let cleared = false, last = performance.now(), time = 0, frames = 0, slow = 0, shadowKey = '', shadowAt = -Infinity;
  addEventListener('visibilitychange', () => { last = performance.now(); slow = 0; });
  function frame(now, preview) {
    const raw = (now - last) / 1000, dt = Math.min(.12, raw); last = now;
    const p = preview ?? pose(), half = p.unit * CUP_SPAN * .8, brewing = p.u >= 0 && p.u < 4.9, away = p.u > STEPS + .99 && ( p.y + half < 0 || p.y - half > H);
    const snap = reduce || away, k = snap ? 1 : 1 - Math.exp(-dt * 6);
    if (!reduce) time += dt;

    // Смена напитка: чашка выпивается, меняется содержимое, наливается заново.
    // В меню стоит выбранный напиток, в остальных местах страницы тот, что задан в разметке.
    const inMenu = p.drink === undefined;
    const processOwnsCup = !inMenu && p.u < STEPS + .75;
    const want = brewing ? 'brewEspresso' : p.drink || state.picked;
    state.next = want === state.id ? null : want;
    let target = drinks[state.id].look.level ?? .9;
    if (state.next && processOwnsCup) {
      state.id = state.next; state.coldTarget = state.cold = 0; cup.setLook(state.id, drinks[state.id].look);
    } else if (state.next) {
      const n = drinks[state.next].look, wasCold = state.coldTarget, isCold = n.glass ? 1 : 0;
      if (isCold) glass.setLook(n);
      else {
        cup.setLook(state.next, n);
        state.level = wasCold || snap ? n.level : Math.min(state.level, n.level * .6);
      }
      state.coldTarget = isCold; state.id = state.next; target = n.level ?? .9;
    }
    const lk = snap ? 1 : 1 - Math.exp(-dt * (state.next ? 13 : 6));
    state.level += (target - state.level) * lk;
    const b = brew.update(inMenu ? STEPS + 1 : p.u, time);
    if (processOwnsCup) state.level = p.u < 0 ? drinks.cappuccino.look.level : b.level;
    cup.setLevel(state.level);
    cup.setPour(brewing ? b.milkBlend : 0, brewing ? b.artGrowth : 0);
    const now6 = clamp(Math.floor(p.u), 0, STEPS - 1);
    if (!preview && now6 !== step) { step = now6; onStep?.(step); }
    const cold = state.coldTarget;
    state.cold += (cold - state.cold) * k;
    if (away) { if (!cleared) { renderer.clear(); cleared = true; } return; }
    cleared = false;
    const c = state.cold, s1 = ease(clamp(1 - c * 2.1)), s2 = ease(clamp(c * 2.1 - 1.1));
    cup.group.visible = s1 > .01; glass.group.visible = s2 > .01;
    const menuCup = inMenu && !drinks[state.picked].look.glass;
    const [width, height] = (menuCup && cupSizes[pickedVolume]) || cupSizes[350];
    cupWidth = menuCup ? lerp(cupWidth, width, k) : 1;
    cupHeight = menuCup ? lerp(cupHeight, height, k) : 1;
    const cupScale = Math.max(s1, .001);
    cup.group.scale.set(cupScale * cupWidth, cupScale * cupHeight, cupScale * cupWidth);
    glass.group.scale.setScalar(Math.max(s2, .001) * 1.05);
    glass.group.position.y = -.08; ground.soft.scale.setScalar(s1 > .01 ? (.35 + .65 * s1) * cupWidth : .22 + .24 * s2);

    state.mx += (state.px - state.mx) * k * .6; state.my += (state.py - state.my) * k * .6;
    state.kick += (0 - state.kick) * k * .55;
    const free = p.u < 0 ? -p.u : p.u > STEPS ? p.u - STEPS : 0; // во время приготовления стаканчик не крутится
    spin.position.x = ground.group.position.x = b.cx;
    spin.rotation.y = state.turn * free + state.kick + (reduce ? 0 : Math.sin(time * .35) * .05);

    const parallax = clamp(free);
    const el = clamp(p.el - state.my * 5 * parallax, 4, 88) * Math.PI / 180, az = (p.az + state.mx * 9 * parallax) * Math.PI / 180;
    const d = H / (p.unit * 2 * TAN), ty = lerp(p.ty, 1.08, clamp(c));
    camera.position.set(d * Math.sin(az) * Math.cos(el), ty + d * Math.sin(el), d * Math.cos(az) * Math.cos(el));
    camera.lookAt(0, ty, 0);
    camera.setViewOffset(W, H, W / 2 - p.x, H / 2 - p.y, W, H);
    aim(p.u > -.6 && p.u < STEPS + .3 ? 4.4 : 2.4, p.u > -.6 && p.u < STEPS ? p.ty * .6 : .5);
    steam.mesh.position.set(b.atPitcher ? -1.1 : b.cx, b.atPitcher ? 2.45 : 3 + 1.95 * (cupHeight - 1), 0); steam.mesh.rotation.y = az;
    steam.mat.uniforms.t.value = time;
    steam.mat.uniforms.a.value = b.steam * s1 * (b.atPitcher ? 1 : clamp((state.level - .1) * 3)) * clamp((66 - p.el) / 22);
    steam.mesh.visible = steam.mat.uniforms.a.value > .005;
    // Тени пересчитываем, только когда предмет заметно повернулся или изменился.
    const processFrame = p.u > -1 && p.u < STEPS + 1 ? p.u.toFixed(3) : '';
    const sk = [Math.round(spin.rotation.y * 60), Math.round(s1 * 60), Math.round(s2 * 60), Math.round(state.level * 40), Math.round(cupHeight * 100), state.id, processFrame].join();
    renderer.shadowMap.needsUpdate = sk !== shadowKey && (shadowKey === '' || now - shadowAt >= 1000 / 24);
    if (renderer.shadowMap.needsUpdate) { shadowKey = sk; shadowAt = now; }
    renderer.render(scene, camera);
    if (preview) return;
    if (frames === 0) document.documentElement.classList.add('scene-ready');
    // На слабых устройствах постепенно снижаем разрешение сцены.
    if (++frames > 8 && !document.hidden) slow += raw > .034 ? Math.min(3, raw / .034) : -.75;
    slow = Math.max(0, slow);
    // Recover after a transient pause (shader compilation, resize or a slow tab switch).
    stableFrames = quality < 1 && raw < .023 && slow === 0 ? stableFrames + 1 : 0;
    if (stableFrames >= 180) {
      quality = Math.min(1, quality / .82);
      stableFrames = 0;
      resizeBuffer();
      shadowKey = '';
    }
    if (slow > 18 && quality > .56) { quality = Math.max(.56, quality * .82); slow = 0; resizeBuffer(); }
  }

  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { state.px = e.clientX / W * 2 - 1; state.py = e.clientY / H * 2 - 1; } }, { passive: true });
  // Чашку можно покрутить: тянуть за область вокруг неё.
  anchors.forEach(a => {
    let pointer = null, x;
    a.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = e.pointerId; x = e.clientX;
      a.setPointerCapture(pointer);
    });
    a.addEventListener('pointermove', e => {
      if (e.pointerId !== pointer) return;
      state.turn += (e.clientX - x) * .008;
      x = e.clientX;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => a.addEventListener(n, e => {
      if (e.pointerId === pointer) pointer = null;
    }));
  });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  document.fonts?.ready.then(measure);
  let sleeping = false;
  measure();
  function tick(now) {
    frame(now);
    sleeping = cleared;
    if (!sleeping) requestAnimationFrame(tick);
  }
  function wake() {
    if (!sleeping) return;
    sleeping = false;
    last = performance.now();
    requestAnimationFrame(tick);
  }
  addEventListener('scroll', wake, { passive: true });
  const gl = renderer.getContext();
  async function waitForFirstFrame() {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    try {
      while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
    } finally {
      gl.deleteSync(fence);
    }
  }
  const ready = (async () => {
    const compilation = renderer.extensions.has('KHR_parallel_shader_compile')
      ? renderer.compileAsync(scene, camera) : null;
    surfaceTexture('brewEspresso', drinks.brewEspresso.look);
    await compilation;
    // Ключевые кадры покрывают модели, потоки, пар, рисунок и крышку.
    // Рисуем в маленьком viewport, сохраняя материалы и настройки основного рендера.
    for (const u of [-1, .6, 1.65, 2.64, 3.65, 4.68, 5.55]) {
      await new Promise(resolve => setTimeout(resolve, 0));
      const view = u === -1 ? { ...spots[0], ty: .95, span: CUP_SPAN } : shot(u);
      const preview = { ...view, x: W / 2, y: H / 2, unit: H / view.span, u, drink: 'cappuccino' };
      renderer.setViewport(0, 0, Math.ceil(W / 4), Math.ceil(H / 4));
      try {
        frame(performance.now(), preview);
      } finally {
        renderer.setViewport(0, 0, W, H);
      }
    }
    const now = performance.now();
    shadowKey = '';
    last = now;
    frame(now);
    await waitForFirstFrame();
    last = performance.now();
    requestAnimationFrame(tick);
  })();

  async function warmMenu() {
    const painter = menuPainter();
    try {
      const first = ['flat', 'latte', 'mocha', 'americano'];
      const ids = [...new Set([...first, ...Object.keys(drinks)])];
      for (const id of ids) {
        if (['cappuccino','brewEspresso','doppio'].includes(id)) continue;
        const { look } = drinks[id];
        if (document.hidden) await new Promise(resolve =>
          document.addEventListener('visibilitychange', resolve, { once: true }));
        await new Promise(resolve => {
          if (window.requestIdleCallback) requestIdleCallback(resolve, { timeout: 350 });
          else setTimeout(resolve, 50);
        });
        const texture = look.glass ? glassTexture(look) : await painter.prepare(id, look);
        await new Promise(requestAnimationFrame);
        renderer.initTexture(texture);
      }
    } finally { painter.stop(); }
  }

  return {
    ready,
    warmMenu,
    onStep(fn) { onStep = fn; if (step >= 0) fn(step); },
    // Проиграть всё приготовление без ручной прокрутки. Любое действие посетителя останавливает.
    play() {
      if (reduce) return scrollTo(0, track.top);
      const from = scrollY, t0 = performance.now(); let on = true;
      const stop = () => { on = false; ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(n => removeEventListener(n, stop)); };
      ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(n => addEventListener(n, stop, { passive: true }));
      const LEAD = 1600, FULL = 27000;
      (function go() {
        if (!on) return;
        const t = performance.now() - t0, y = t < LEAD ? lerp(from, track.top, ease(t / LEAD)) : lerp(track.top, track.end, Math.min(1, (t - LEAD) / FULL));
        scrollTo({ top: y, behavior: 'instant' });
        t < LEAD + FULL ? requestAnimationFrame(go) : stop();
      })();
    },
    pour(id, ml) {
      pickedVolume = ml;
      if (id === state.picked) return;
      state.picked = id; state.turn = Math.round(state.turn / (Math.PI * 2)) * Math.PI * 2; if (!reduce) state.kick = -1.1;
    },
  };
}
