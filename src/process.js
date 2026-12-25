// Раскадровка приготовления. u — номер шага с дробной частью: 0 помол, 1 темперовка, 2 эспрессо, 3 молоко, 4 вливание, 5 крышка.
import * as THREE from 'three';
import * as X from './props.js';
import { drinks } from './drinks.js';

export const STEPS = 6;
const OFF = 11, clamp = x => Math.min(1, Math.max(0, x));
export function key(u, ...k) {
  if (u <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (u < k[i][0]) { const [a, v] = k[i - 1], [b, w] = k[i], t = (u - a) / (b - a); return v + (w - v) * t * t * (3 - 2 * t); }
  return k[k.length - 1][1];
}
const during = (u, a, b, e = .05) => clamp((u - a) / e) * clamp((b - u) / e);

export function camera(u) {
  return {
    el:   key(u, [0, 13], [.35, 15], [.9, 30], [1.4, 24], [1.95, 22], [2.35, 13], [2.72, 17], [3, 50], [3.35, 36], [3.9, 33], [4.35, 34], [4.72, 50], [4.98, 66], [5.3, 30], [6, 24]),
    az:   key(u, [0, -30], [.9, -18], [1.5, 16], [2.3, -14], [3, 6], [3.8, 14], [4.4, 8], [5, 0], [6, -20]),
    span: key(u, [0, 6.1], [.65, 5.9], [.9, 3.6], [1.4, 3.5], [1.95, 3.9], [2.35, 5.3], [2.75, 4.6], [3, 3.6], [3.35, 4.8], [4.35, 4.7], [4.95, 3], [5.3, 3.4], [6, 3]),
    ty:   key(u, [0, 2.55], [.65, 2.45], [.9, .85], [1.4, 1.15], [2.35, 2.3], [2.75, 1.9], [3, 1.2], [3.35, 1.05], [4.35, 1.75], [4.95, 1.6], [5.3, 1.35], [6, 1.1]),
  };
}

export function createProcess(scene, cup) {
  const grinder = X.makeGrinder(), pf = X.makePortafilter(), tamper = X.makeTamper(), machine = X.makeMachine(), pitcher = X.makePitcher(), wand = X.makeWand(), lid = X.makeLid();
  const espressoColor = drinks.brewEspresso.look.base;
  const s1 = X.makeStream(espressoColor, .026), s2 = X.makeStream(espressoColor, .026), sm = X.makeStream('#f8f2e6', .055);
  scene.add(grinder.group, pf.group, tamper, machine, pitcher.group, wand, s1.mesh, s2.mesh, sm.mesh);
  cup.group.add(lid);
  const put = (o, x, y, z = 0) => { o.position.set(x, y, z); o.visible = Math.abs(x) < OFF - .3 && y < OFF - .3; };
  const spout = new THREE.Vector2(), O = new THREE.Vector2();

  return {
    // Возвращает, где стоит стаканчик, сколько в нём налито и где идёт пар.
    update(u, t) {
      put(grinder.group, 0, key(u, [-.55, OFF], [-.02, 0], [1, 0], [1.25, OFF]));
      const ground = key(u, [.28, 0], [.88, 1]);
      if (grinder.group.visible) grinder.update(1 - ground * .8, clamp(1 - Math.max(0, u - .05) / .25), during(u, .24, .9), t);
      const py = key(u, [-.5, OFF], [0, .8], [1.92, .8], [2.19, 3.3], [2.88, 3.3], [3.09, OFF]);
      put(pf.group, 0, py);
      pf.group.rotation.y = key(u, [1.92, 0], [2.18, -.65], [2.36, 0], [2.86, 0], [2.99, -.65]);
      const tamp = key(u, [1.5, 0], [1.66, 1]), top = pf.setCoffee(ground, tamp);
      put(tamper, 0, py + top + key(u, [1.08, OFF], [1.34, 1], [1.5, 0], [1.7, 0], [1.84, 1.3], [1.98, OFF]));
      tamper.rotation.y = key(u, [1.5, 0], [1.7, 1.6]);
      put(machine, 0, 3.3 + key(u, [2.02, 8], [2.3, 0], [2.84, 0], [3.04, 8]));

      const cx = key(u, [-.62, 0], [-.16, OFF], [2.08, OFF], [2.38, 0], [3.04, 0], [3.28, 1.3], [4, 1.3], [4.2, 0]);
      const level = key(u, [2.44, 0], [2.78, .42], [4.38, .42], [4.8, .93]), surf = .1 + level * 1.83;
      const c = Math.cos(X.YAW) * .15, s = -Math.sin(X.YAW) * .15;
      s1.set(during(u, 2.42, 2.80, .035), c, py - .76, s, surf, t, -.06);
      s2.set(during(u, 2.44, 2.79, .035), -c, py - .76, -s, surf, t + 2, .06);

      // Питчер: сначала стоит под паровиком, потом поднимается так, чтобы носик был над стаканом.
      const go = key(u, [4, 0], [4.32, 1]), tilt = key(u, [4.02, 0], [4.39, -.78], [4.76, -1.15], [4.96, 0]);
      spout.set(...X.SPOUT).rotateAround(O, tilt);
      const sx = key(u, [4.38, -.22], [4.57, -.10], [4.70, .12], [4.80, -.13]);
      const sy = key(u, [4.3, 2.8], [4.57, 2.05], [4.71, 2.03], [4.80, 2.44]);
      const px = -1.1 + (sx - spout.x + 1.1) * go + key(u, [3.04, -OFF], [3.28, 0], [4.86, 0], [5.08, -OFF]);
      put(pitcher.group, px, (sy - spout.y) * go, .05 * (1 - go)); pitcher.group.rotation.z = tilt;
      const milk = key(u, [3.48, .5], [3.88, .74], [4.39, .74], [4.8, .14]), steaming = during(u, 3.44, 3.9);
      const vortex = clamp((u - 3.44) / .46);
      pitcher.setMilk(milk, -Math.PI * 4 * (vortex - Math.sin(vortex * 2 * Math.PI) / (2 * Math.PI)), tilt);
      put(wand, -1.1, key(u, [3.22, OFF], [3.44, 0], [3.9, 0], [4.06, OFF]));
      sm.set(during(u, 4.36, 4.8, .028), sx - .02, sy - .03, 0, surf, t, key(u, [4.38, .18], [4.58, .015], [4.8, .07]));

      const ly = key(u, [5.05, 7], [5.35, .58], [5.53, .045], [5.57, 0], [6.08, 0], [6.5, 6]);
      lid.position.y = ly; lid.visible = u > 5.04 && u < 6.5; lid.rotation.y = key(u, [5.1, -1.4], [5.6, 0]);
      lid.rotation.z = key(u, [5.05, -.17], [5.35, -.11], [5.53, 0]);
      const cupSteam = key(u, [-.5, 1], [-.3, 0], [2.55, 0], [2.75, .7], [3.1, .5], [4.3, .4], [4.6, 1], [5.35, 1], [5.58, 0], [6.3, 0], [6.6, 1]);
      return {
        cx, level, atPitcher: steaming > .01, steam: steaming > .01 ? steaming * 1.3 : cupSteam,
        milkBlend: key(u, [4.38, 0], [4.57, 1]),
        artGrowth: key(u, [4.56, 0], [4.79, 1]),
      };
    },
  };
}
