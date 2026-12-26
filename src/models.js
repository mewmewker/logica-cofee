import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surfaceTexture, kraftTexture, glassTexture, plasticDetail, citrusTexture, shadowTexture } from './textures.js';
import { makeLid } from './props.js';

const V = (x, y) => new THREE.Vector2(x, y);
const spline = (pts, n) => new THREE.SplineCurve(pts.map(p => V(...p))).getPoints(n);

// Стаканчик: дно .58, верх .82, высота 1.95.
const innerRadius = y => .545 + (y - .1) / 1.85 * .245;
const levelY = l => .1 + l * 1.83;

export function makeCup() {
  const cup = new THREE.Group(), map = kraftTexture();
  const kraft = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .19, roughness: .88, envMapIntensity: .75 });
  const paper = new THREE.MeshStandardMaterial({ color: '#efece6', roughness: .6, side: THREE.DoubleSide });
  const foot = new THREE.Mesh(new THREE.LatheGeometry([V(0, .035), V(.544, .035), V(.557, .009), V(.572, .003), V(.582, .015), V(.588, .034), V(.59, .079), V(.603, .2)], 128), paper);
  const outer = new THREE.Mesh(new THREE.LatheGeometry([V(.603, .2), V(.7, 1), V(.812, 1.9), V(.815, 1.94), V(.808, 1.95), V(.767, 1.95)], 128, Math.PI), kraft);
  const inner = new THREE.Mesh(new THREE.LatheGeometry([V(.737, 1.954), V(.79, 1.938), V(.545, .1), V(.001, .1)], 128), paper);
  const lip = new THREE.Mesh(new THREE.LatheGeometry([
    V(.767, 1.947), V(.765, 1.952), V(.763, 1.964), V(.759, 1.972),
    V(.752, 1.975), V(.745, 1.972), V(.740, 1.966), V(.738, 1.959),
    V(.737, 1.954),
  ], 128), paper);
  cup.add(foot, outer, inner, lip);
  cup.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const disc = (extra, lift) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshPhysicalMaterial({ roughness: .42, clearcoat: .55, clearcoatRoughness: .22, ...extra }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.userData.lift = lift; cup.add(m); return m;
  };
  const liquid = disc({}, 0), mat = liquid.material;
  // Слои для сцены вливания: молочная основа и рисунок поверх эспрессо.
  const cap = { base: '#a05d32', edge: '#75401f' };
  const milk = disc({ transparent: true, map: surfaceTexture('capPlain', { ...cap, art: 'plain' }) }, .004);
  const art = disc({ transparent: true, map: surfaceTexture('capArt', { ...cap, art: 'heart', only: 'art' }) }, .008);
  milk.visible = art.visible = false;
  const toppings = makeToppings(); toppings.group.scale.setScalar(.78);
  cup.add(toppings.group);
  let radius = 1;
  return {
    group: cup,
    setLevel(l) {
      const y = levelY(l); radius = innerRadius(y) + .004;
      [liquid, milk, art].forEach(d => { d.position.y = y + d.userData.lift; d.scale.set(radius, radius, 1); });
      liquid.visible = l > .02; toppings.group.position.y = y;
    },
    setLook(id, look) {
      mat.map = surfaceTexture(id, look);
      const clear = look.art === 'clear';
      mat.roughness = clear ? .08 : .42; mat.clearcoat = clear ? 1 : .55; mat.needsUpdate = true;
      toppings.show(look.top);
    },
    setPour(m, a) {
      milk.visible = m > .01; milk.material.opacity = m;
      art.visible = a > .01; art.scale.set(radius * (.12 + .88 * a), radius * (.12 + .88 * a), 1); art.material.opacity = Math.min(1, a * 4);
    },
  };
}

function makeToppings() {
  const group = new THREE.Group(), sets = {};
  const phys = o => new THREE.MeshPhysicalMaterial({ roughness: .25, clearcoat: 1, clearcoatRoughness: .15, ...o });
  const berries = (color, size, list) => {
    const g = new THREE.Group(), geo = new THREE.SphereGeometry(size, 24, 18), m = phys({ color });
    list.forEach(([x, z, s = 1]) => { const b = new THREE.Mesh(geo, m); b.position.set(x, size * .25, z); b.scale.set(s, s * .92, s * 1.12); b.castShadow = true; g.add(b); });
    return g;
  };
  sets.buckthorn = berries('#f07a08', .085, [[.1, .2], [.26, .1, .9], [.22, .3, 1.1], [-.02, .36, .85], [-.35, -.2], [-.22, -.32, 1.1], [-.45, -.36, .9], [.42, -.3, .95], [.38, .26, .8]]);
  sets.berry = berries('#5a0a1c', .11, [[.12, .22], [.34, .1, .85], [-.32, -.18, 1.05], [-.12, -.36, .8], [.4, -.34, .9]]);
  const slice = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .06, 64),
    [phys({ color: '#ee8412' }), phys({ map: citrusTexture() }), phys({ map: citrusTexture() })]);
  slice.position.set(.12, .01, .08); slice.rotation.set(.05, .5, -.06); slice.castShadow = true;
  sets.orange = new THREE.Group().add(slice);
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(.17, .16, 0, .42); leafShape.quadraticCurveTo(-.17, .16, 0, 0);
  sets.mint = new THREE.Group();
  [0, 1.3, 2.7, 4.1].forEach((a, i) => {
    const l = new THREE.Mesh(new THREE.ShapeGeometry(leafShape, 12), phys({ color: i % 2 ? '#3f8a3c' : '#58a24a', side: THREE.DoubleSide, clearcoat: .3 }));
    const p = new THREE.Group(); l.rotation.x = -1.05; l.position.y = .05; p.rotation.y = a; p.add(l); sets.mint.add(p);
  });
  Object.values(sets).forEach(s => { s.visible = false; group.add(s); });
  return { group, show(k) { for (const n in sets) sets[n].visible = n === k; } };
}

export function makeGlass() {
  const group = new THREE.Group();
  const reflection = new THREE.MeshPhysicalMaterial({
    color: '#000', transparent: true, roughness: .17, clearcoat: .63, clearcoatRoughness: .12,
    envMapIntensity: .46, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const wallMaterial = reflection.clone();
  wallMaterial.bumpMap = plasticDetail(); wallMaterial.bumpScale = .09;
  const profile = new THREE.LatheGeometry([
    V(.001, .022), V(.505, .022), V(.529, .016), V(.549, .03), V(.556, .056),
    ...spline([[.557, .08], [.632, .76], [.724, 1.54], [.798, 2.17]], 22),
    V(.802, 2.193), V(.809, 2.211), V(.805, 2.226), V(.788, 2.228), V(.778, 2.217),
    ...spline([[.777, 2.197], [.702, 1.53], [.612, .76], [.535, .101]], 22),
    V(.521, .085), V(.001, .085),
  ], 96);
  const wallUV = profile.attributes.uv, wallPos = profile.attributes.position;
  for (let i = 0; i < wallUV.count; i++) wallUV.setY(i, wallPos.getY(i) / 2.228);
  const wall = new THREE.Mesh(profile, wallMaterial);
  wall.renderOrder = 3;
  const lid = makeLid(reflection);
  lid.scale.set(.944, 1, .944); lid.position.y = .352; lid.rotation.y = Math.PI * .72; lid.renderOrder = 4;
  const liqMat = new THREE.MeshPhysicalMaterial({ roughness: .22, clearcoat: .48 });
  const topMat = new THREE.MeshPhysicalMaterial({ roughness: .15, clearcoat: .72 });
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(.741, .545, 1.87, 96, 1), [liqMat, topMat, topMat]);
  liquid.position.y = 1.026; liquid.castShadow = true; liquid.renderOrder = 1;
  group.add(liquid, wall, lid);
  const ice = new THREE.MeshPhysicalMaterial({
    color: '#dce7e9', transparent: true, opacity: .48, roughness: .24, clearcoat: .8,
    envMapIntensity: .8, bumpMap: plasticDetail(true), bumpScale: .055,
  });
  const cube = new RoundedBoxGeometry(.39, .39, .39, 3, .075);
  const icePos = cube.attributes.position;
  for (let i = 0; i < icePos.count; i++) {
    const x = icePos.getX(i), y = icePos.getY(i), z = icePos.getZ(i);
    icePos.setXYZ(i, x + .023 * Math.sin(y * 13 + z * 8), y + .022 * Math.sin(x * 13 - z * 8), z + .024 * Math.sin(y * 16 - x * 10));
  }
  cube.computeVertexNormals();
  const cubes = new THREE.Group();
  [[-.26, 1.87, .2, .4, .3], [.27, 1.9, .16, -.3, .8], [.03, 1.88, -.33, .5, 1.6]].forEach(([x, y, z, a, b]) => {
    const m = new THREE.Mesh(cube, ice); m.position.set(x, y + .05, z); m.rotation.set(a, b, a * .6);
    m.scale.set(1 + x * .26, 1 + z * .42, .95 - x * .25); m.renderOrder = 2; cubes.add(m);
  });
  group.add(cubes);
  const toppings = makeToppings(); toppings.group.position.set(0, 1.969, 0); toppings.group.scale.setScalar(.85); group.add(toppings.group);
  return {
    group,
    setLook(look) {
      liqMat.map = glassTexture(look);
      for (const mat of [liqMat, topMat]) {
        mat.opacity = look.opacity ?? 1;
        const clear = mat.opacity < 1;
        if (mat.transparent !== clear) {
          mat.transparent = clear;
          mat.depthWrite = !clear;
          mat.needsUpdate = true;
        }
      }
      liqMat.needsUpdate = true;
      topMat.color.set(look.glass[2]); toppings.show(look.top);
      cubes.visible = look.ice !== false;
    },
  };
}

export function makeSteam() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { t: { value: 0 }, a: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,a;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float f(vec2 p){return n(p)*.55+n(p*2.1+4.)*.3+n(p*4.3+9.)*.15;}
      void main(){vec2 p=u;p.x+=(f(vec2(u.y*1.6-t*.16,t*.05))-.5)*.55*u.y;
      float s=f(vec2(p.x*4.5+f(vec2(p.x*2.,p.y*1.4-t*.2))*2.,p.y*1.5-t*.24));
      float m=smoothstep(.46,.85,s);
      float e=smoothstep(0.,.2,u.y)*smoothstep(1.,.35,u.y)*smoothstep(.0,.36,p.x)*smoothstep(1.,.64,p.x);
      gl_FragColor=vec4(vec3(.97),m*e*a*.62);}`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.5), mat);
  mesh.renderOrder = 5;
  return { mesh, mat };
}

export function makeGround() {
  const g = new THREE.Group();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .3 }));
  plane.receiveShadow = true;
  const soft = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: .6 }));
  soft.position.y = .002;
  g.add(plane, soft); g.rotation.x = -Math.PI / 2; g.position.y = -.004;
  soft.position.set(0, 0, .002);
  return { group: g, soft };
}
