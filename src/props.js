// Инвентарь бариста: кофемолка, холдер, темпер, группа кофемашины, питчер, паровик, крышка.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y) => new THREE.Vector2(x, y), P = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = i => { const s = Math.sin(i * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };
const steel = (o = {}) => new THREE.MeshStandardMaterial({ color: '#d5d7d9', metalness: 1, roughness: .2, ...o });
const black = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#1b1c1e', roughness: .42, clearcoat: .3, clearcoatRoughness: .3, ...o });
const lathe = (pts, mat, seg = 96, start = 0) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => V(...p)), seg, start), mat);
const tube = (pts, r, mat) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => P(...p))), 64, r, 20), mat);
const shade = g => { g.traverse(o => { if (o.isMesh && !o.userData.ghost) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

function beanGeometry() {
  const g = new THREE.SphereGeometry(1, 16, 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > 0) y = y * .62 - .3 * Math.exp(-((z + Math.sin(x * 2.4) * .07) ** 2) / .014) * (1 - x * x * .7);
    p.setXYZ(i, x * .115, y * .066, z * .078);
  }
  g.computeVertexNormals(); return g;
}
const beanGeo = beanGeometry();
const beanMat = new THREE.MeshPhysicalMaterial({ color: '#4a2511', roughness: .42, clearcoat: .5, clearcoatRoughness: .35 });
const dummy = new THREE.Object3D();

export function makeGrinder() {
  const g = new THREE.Group(), body = black({ color: '#2b2d30', roughness: .5 });
  const box = new THREE.Mesh(new RoundedBoxGeometry(1.7, 3.15, 1.5, 6, .16), body); box.position.set(0, 1.58, -1.55);
  const foot = new THREE.Mesh(new RoundedBoxGeometry(1.9, .16, 2.9, 4, .07), body); foot.position.set(0, .08, -.85);
  const nose = new THREE.Mesh(new RoundedBoxGeometry(.62, .72, 1.1, 5, .12), steel({ roughness: .3 })); nose.position.set(0, 2.35, -.42);
  const chute = lathe([[.001, .02], [.13, .02], [.13, 0], [.17, 0], [.25, .4], [.001, .4]], black()); chute.position.set(0, 1.72, 0);
  const dial = lathe([[.001, .1], [.3, .1], [.33, .07], [.33, 0]], steel()); dial.rotation.x = Math.PI / 2; dial.position.set(0, 1.05, -.81);
  const collar = lathe([[.5, 0], [.56, 0], [.56, .2], [.5, .2]], steel()); collar.position.set(0, 3.14, -1.55);
  g.add(box, foot, nose, chute, dial, collar); shade(g);
  const hopper = new THREE.Mesh(new THREE.LatheGeometry([[.46, 0], [.5, .15], [.98, .75], [1.02, 1.45], [.99, 1.45], [.95, .77], [.47, .17]].map(p => V(...p)), 96),
    new THREE.MeshPhysicalMaterial({ color: '#000', transparent: true, roughness: .05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  hopper.position.set(0, 3.3, -1.55); hopper.renderOrder = 3; g.add(hopper);

  const N = 420, beans = new THREE.InstancedMesh(beanGeo, beanMat, N); beans.position.copy(hopper.position); beans.frustumCulled = false; g.add(beans);
  const F = 26, rain = new THREE.InstancedMesh(beanGeo, beanMat, F); rain.position.copy(hopper.position); rain.frustumCulled = false; g.add(rain);
  const G = 170, dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.02, 0), new THREE.MeshStandardMaterial({ color: '#5a3017', roughness: 1 }), G); dust.frustumCulled = false; g.add(dust);
  let lastFill = -1;
  return {
    group: g,
    update(fill, raining, grinding, t) {
      if (Math.abs(fill - lastFill) > .002) {
        lastFill = fill;
        for (let i = 0; i < N; i++) {
          const y = .1 + 1.18 * (i / N) * fill + rnd(i) * .06, max = (y < .75 ? .47 + (y - .15) / .6 * .44 : .92) - .1;
          const a = rnd(i + 900) * 6.283, r = Math.max(.05, max) * Math.sqrt(rnd(i + 300) * .7 + .3 * (i % 2));
          dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r); dummy.rotation.set(rnd(i + 5) * 6, rnd(i + 7) * 6, rnd(i + 8) * 6);
          dummy.scale.setScalar(fill > .02 ? 1.12 : 0); dummy.updateMatrix(); beans.setMatrixAt(i, dummy.matrix);
        }
        beans.instanceMatrix.needsUpdate = true;
      }
      rain.visible = raining > .01;
      if (rain.visible) {
        for (let i = 0; i < F; i++) {
          const q = (t * .9 + rnd(i)) % 1, a = rnd(i + 40) * 6.283, r = rnd(i + 60) * .5;
          dummy.position.set(Math.cos(a) * r, 4.4 - q * q * 3.5, Math.sin(a) * r); dummy.rotation.set(t * 3 + i, t * 2.2 + i * 2, i);
          dummy.scale.setScalar(rnd(i + 80) < raining ? 1.15 : 0); dummy.updateMatrix(); rain.setMatrixAt(i, dummy.matrix);
        }
        rain.instanceMatrix.needsUpdate = true;
      }
      dust.visible = grinding > .01;
      if (dust.visible) {
        for (let i = 0; i < G; i++) {
          const q = (t * 2.1 + rnd(i)) % 1, a = rnd(i + 11) * 6.283, r = .03 + rnd(i + 12) * (.05 + q * .12);
          dummy.position.set(Math.cos(a) * r, 1.72 - q * q * 1, Math.sin(a) * r); dummy.rotation.set(i, i * 2, 0);
          dummy.scale.setScalar((.5 + rnd(i + 13)) * grinding); dummy.updateMatrix(); dust.setMatrixAt(i, dummy.matrix);
        }
        dust.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

export const YAW = -.62; // куда смотрит ручка холдера
export function makePortafilter() {
  const g = new THREE.Group(), turn = new THREE.Group(); turn.rotation.y = YAW; g.add(turn);
  const s = steel({ roughness: .16 });
  const basket = lathe([[.001, -.44], [.4, -.44], [.5, -.4], [.6, -.28], [.62, -.06], [.66, -.05], [.66, .02], [.57, .02], [.55, -.02], [.54, -.34], [.001, -.35]], s);
  const hub = lathe([[.001, -.6], [.1, -.6], [.13, -.56], [.14, -.42]], s, 40);
  const sp = x => tube([[x * .1, -.52, 0], [x * .62, -.56, 0], [x, -.63, 0], [x, -.76, 0]], .052, s);
  const neck = lathe([[.075, 0], [.085, .3], [.12, .42], [.12, .5]], s, 40);
  const grip = lathe([[.1, .5], [.135, .54], [.15, .8], [.125, 1.15], [.15, 1.6], [.155, 1.8], [.12, 1.9], [.001, 1.92]], black(), 48);
  const arm = new THREE.Group(); arm.add(neck, grip); arm.rotation.z = -Math.PI / 2 - .1; arm.position.set(.56, -.2, 0);
  turn.add(basket, hub, sp(.15), sp(-.15), arm);
  const coffee = new THREE.MeshStandardMaterial({ color: '#4b2712', roughness: 1 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2), coffee);
  const p = dome.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const n = 1 + (rnd(i) - .5) * .05; p.setXYZ(i, p.getX(i), p.getY(i) * n, p.getZ(i)); }
  dome.geometry.computeVertexNormals(); turn.add(dome); shade(g);
  return {
    group: g,
    // fill: сколько насыпано, tamp: насколько спрессовано. Возвращает высоту поверхности.
    setCoffee(fill, tamp) {
      const base = -.34 + .2 * fill - .05 * tamp, h = Math.max(.012, .26 * fill * (1 - tamp) + .012);
      dome.visible = fill > .01; dome.position.y = base; dome.scale.set(.2 + .34 * Math.min(1, fill * 1.6), h, .2 + .34 * Math.min(1, fill * 1.6));
      return base + h;
    },
  };
}

export function makeTamper() {
  const g = new THREE.Group();
  g.add(lathe([[.001, 0], [.51, 0], [.53, .02], [.53, .13], [.5, .16], [.16, .2], [.1, .26], [.1, .4], [.001, .4]], steel({ roughness: .14 })),
    lathe([[.1, .38], [.15, .42], [.17, .62], [.24, .86], [.27, 1.05], [.2, 1.2], [.001, 1.24]], new THREE.MeshPhysicalMaterial({ color: '#6b3f20', roughness: .45, clearcoat: .6, clearcoatRoughness: .25 }), 64));
  return shade(g);
}

export function makeMachine() {
  const g = new THREE.Group(), s = steel({ roughness: .2 });
  const head = lathe([[.001, .03], [.55, .03], [.57, 0], [.78, 0], [.82, .05], [.82, .36], [.72, .46], [.68, .8], [.001, .8]], s);
  const body = new THREE.Mesh(new RoundedBoxGeometry(4.2, 1.7, 2.6, 8, .22), steel({ roughness: .3, color: '#c3c6c9' })); body.position.set(0, 1.6, -.55);
  const strip = new THREE.Mesh(new RoundedBoxGeometry(3.3, .5, .1, 4, .04), black()); strip.position.set(0, 1.62, .76);
  g.add(head, body, strip);
  [-1.1, -.55, 0, .55, 1.1].forEach((x, i) => {
    const b = lathe([[.001, .05], [.1, .05], [.12, .02], [.12, 0]], i === 2 ? new THREE.MeshBasicMaterial({ color: '#ffd9a8' }) : steel(), 32); b.rotation.x = Math.PI / 2; b.position.set(x, 1.62, .81); g.add(b);
  });
  return shade(g);
}

export const SPOUT = [.79, 1.36];
export function makePitcher() {
  const g = new THREE.Group(), s = steel({ roughness: .19, side: THREE.DoubleSide });
  const pts = [[.001, 0], [.6, 0], [.64, .03], [.66, .1], [.665, .4], [.63, .7], [.56, .95], [.52, 1.15], [.53, 1.36], [.51, 1.36], [.5, 1.15], [.54, .95], [.61, .7], [.645, .4], [.64, .06], [.001, .05]];
  const body = lathe(pts, s, 160, -Math.PI / 2), p = body.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < .85) continue;
    const a = Math.atan2(z, x), k = ((y - .85) / .51) ** 2 * Math.exp(-(a * a) / .11) * .27, r = Math.hypot(x, z);
    p.setX(i, x * (r + k) / r); p.setZ(i, z * (r + k * .55) / r);
  }
  body.geometry.computeVertexNormals();
  const handle = tube([[-.5, 1.18, 0], [-.8, 1.24, 0], [-1.02, 1.05, 0], [-1, .62, 0], [-.84, .36, 0], [-.63, .32, 0]], .05, s); handle.scale.z = 1.7;
  const c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d');
  q.fillStyle = '#f7f2e8'; q.fillRect(0, 0, 512, 512); q.translate(256, 256); q.lineCap = 'round';
  for (let j = 0; j < 7; j++) { q.strokeStyle = j % 2 ? 'rgba(206,194,172,.5)' : 'rgba(255,255,255,.9)'; q.lineWidth = 9 + j; q.beginPath(); for (let a = 0; a < 7; a += .06) q.lineTo(Math.cos(a + j * .9) * a * 36, Math.sin(a + j * .9) * a * 36); q.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const milk = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshPhysicalMaterial({ map, roughness: .3, clearcoat: .6 })); milk.rotation.x = -Math.PI / 2; milk.receiveShadow = true;
  g.add(body, handle); shade(g); g.add(milk);
  return {
    group: g,
    setMilk(l, spin, tilt) { milk.visible = tilt > -.6; milk.position.y = .1 + l * 1.15; milk.scale.setScalar(l > .72 ? .53 : l > .45 ? .63 - (l - .45) * .34 : .64); milk.rotation.z = spin; },
  };
}

export function makeWand() {
  const g = new THREE.Group(), s = steel({ roughness: .12 });
  g.add(tube([[.5, 6.5, -1.1], [.45, 4.2, -.95], [.3, 2.4, -.5], [.16, 1.2, -.08], [.12, .72, .05]], .055, s), tube([[.37, 3.1, -.71], [.3, 2.4, -.5], [.25, 2, -.35]], .095, black()));
  return shade(g);
}

export function makeLid(material = new THREE.MeshPhysicalMaterial({
    color: '#fffdf8', roughness: .115, transmission: 1, ior: 1.46, thickness: .016,
    envMapIntensity: 1.04,
  })) {
  const lid = lathe([
    [.845, 1.85], [.872, 1.85], [.88, 1.858], [.88, 1.866], [.872, 1.875],
    [.875, 1.882], [.878, 1.887], [.878, 1.895], [.872, 1.9],
    [.876, 1.915], [.866, 1.927], [.872, 1.944], [.873, 1.973], [.87, 1.985],
    [.853, 2.002], [.785, 2.006], [.773, 2.017], [.751, 2.162],
    [.74, 2.179], [.716, 2.184], [.69, 2.181], [.16, 2.181],
    [.148, 2.193], [.131, 2.23], [.12, 2.248], [.102, 2.25],
    [.081, 2.245], [.075, 2.231], [.075, 2.219],
  ], material, 128);

  // Сдвигаем внутренние кольца к краю, формируя отверстие для питья.
  const positions = lid.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i), radius = Math.hypot(x, z);
    const offset = THREE.MathUtils.smoothstep(.69 - radius, 0, .53);
    const tab = .13 * THREE.MathUtils.smoothstep(z / radius, .962, .997)
      * (1 - THREE.MathUtils.smoothstep(y, 1.866, 1.895)) * THREE.MathUtils.smoothstep(radius, .845, .875);
    positions.setXYZ(i, x, y, z * (1 - .47 * offset) + .51 * offset + tab);
  }
  lid.geometry.computeVertexNormals();
  return lid;
}

export function makeStream(color, r) {
  const geo = new THREE.CylinderGeometry(r, r * .72, 1, 12, 14, true); geo.translate(0, -.5, 0);
  geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color, roughness: .15, clearcoat: 1 })), base = geo.attributes.position.array.slice();
  m.frustumCulled = false;
  return {
    mesh: m,
    set(on, x, yTop, z, yBottom, t, drift) {
      m.visible = on > .01; if (!m.visible) return;
      m.position.set(x, yTop, z); m.scale.y = (yTop - yBottom) * Math.min(1, on * 1.7);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const index = i * 3, fall = -base[index + 1];
        const width = (.2 + .8 * on) * (1 + Math.sin(fall * 13 - t * 17) * .11 * fall);
        const bend = drift * fall * (2 - fall);
        p.array[index] = base[index] * width + bend;
        p.array[index + 2] = base[index + 2] * width + Math.sin(fall * 9 - t * 12) * .009 * fall;
      }
      p.needsUpdate = true;
    },
  };
}
