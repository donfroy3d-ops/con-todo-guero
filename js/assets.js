// Para cambiar un placeholder por un GLB: pon el archivo en models/ y escribe su ruta en url.
// Origen en el suelo, Y arriba, frente hacia +Z. Las colisiones no cambian.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const MODELS = {
  waiter: { url: null, scale: 1, rotationY: 0 },
  trompo_pastor: { url: null }, trompo_bistec: { url: null }, trompo_pollo: { url: null },
  tortillas: { url: null }, verdura: { url: null }, salsa: { url: null }, pina: { url: null },
  refri_horchata: { url: null }, refri_jamaica: { url: null }, basura: { url: null }, mesa: { url: null },
};

const mats = new Map();
const mat = (color, roughness = 0.85, metalness = 0) => {
  const k = color + roughness + metalness;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true }));
  return mats.get(k);
};
const add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
const sph = r => new THREE.SphereGeometry(r, 14, 10);

function trompo(g, meat, s) {
  add(g, box(s.w, 0.8, s.d), mat('#c8ccd0', 0.35, 1), 0, 0.4);
  add(g, cyl(0.05, 0.05, 1.5), mat('#c8ccd0', 0.35, 1), 0, 1.5);
  add(g, cyl(0.55, 0.22, 1, 12), mat(meat, 0.45), 0, 1.45);
  add(g, sph(0.18), mat('#ffd23f'), 0, 2.15);
  // taquero detrás del mostrador
  add(g, cyl(0.25, 0.32, 0.7), mat('#f4f1e8', 0.95), 0.8, 1.15, -0.45);
  add(g, sph(0.24), mat('#c98a5b'), 0.8, 1.72, -0.45);
  add(g, cyl(0.2, 0.25, 0.18), mat('#ffffff', 0.95), 0.8, 1.98, -0.45);
}
function counter(g, s, top) {
  add(g, box(s.w, 0.75, s.d), mat('#9c5b32', 0.9), 0, 0.37);
  add(g, box(s.w + 0.08, 0.1, s.d + 0.08), mat(top, 0.5), 0, 0.8);
}
const bowls = (g, color) => [-0.5, 0, 0.5].forEach(x => { add(g, cyl(0.24, 0.16, 0.16), mat('#7a3b22', 0.3), x, 0.93); add(g, cyl(0.2, 0.2, 0.05), mat(color, 0.4), x, 1.02); });

const PH = {
  trompo_pastor: (g, s) => trompo(g, '#c8381a', s),
  trompo_bistec: (g, s) => trompo(g, '#6e3522', s),
  trompo_pollo: (g, s) => trompo(g, '#e0a94a', s),
  tortillas: (g, s) => { counter(g, s, '#e8d9b5'); [-0.45, 0.35].forEach(x => { for (let i = 0; i < 6; i++) add(g, cyl(0.32, 0.32, 0.05), mat('#f2d58a'), x, 0.88 + i * 0.06); }); },
  verdura: (g, s) => { counter(g, s, '#f4f1e8'); bowls(g, '#4caf50'); },
  salsa: (g, s) => { counter(g, s, '#3f3f46'); bowls(g, '#d62828'); },
  pina: (g, s) => { counter(g, s, '#e8d9b5'); [-0.3, 0.3].forEach(z => { add(g, cyl(0.24, 0.24, 0.5, 8), mat('#f6b21b'), 0, 1.1, z); add(g, new THREE.ConeGeometry(0.2, 0.4, 6), mat('#2e7d32'), 0, 1.55, z); }); },
  refri_horchata: (g, s) => { add(g, box(s.w, 0.6, s.d), mat('#c8ccd0', 0.35, 1), 0, 0.3); add(g, cyl(0.45, 0.45, 0.9), mat('#f1e6d0', 0.2), 0, 1.05); add(g, cyl(0.47, 0.47, 0.1), mat('#d7263d'), 0, 1.55); },
  refri_jamaica: (g, s) => { add(g, box(s.w, 0.6, s.d), mat('#c8ccd0', 0.35, 1), 0, 0.3); add(g, cyl(0.45, 0.45, 0.9), mat('#8e1045', 0.2), 0, 1.05); add(g, cyl(0.47, 0.47, 0.1), mat('#2a9d4b'), 0, 1.55); },
  basura: g => { add(g, cyl(0.45, 0.35, 0.8), mat('#555b60', 0.6, 0.4), 0, 0.4); },
  mesa: (g, s) => { add(g, box(s.w, 0.1, s.d), mat(s.color, 0.6), 0, 0.75); [-1, 1].forEach(a => [-1, 1].forEach(b => add(g, box(0.1, 0.75, 0.1), mat('#5a3825'), a * (s.w / 2 - 0.1), 0.37, b * (s.d / 2 - 0.1)))); add(g, cyl(0.3, 0.3, 0.05), mat('#ffffff', 0.3), 0, 0.83); },
};

const loader = new GLTFLoader(), cache = new Map();
function useModel(root, key) {
  const def = MODELS[key];
  if (!def?.url) return;
  if (!cache.has(def.url)) cache.set(def.url, loader.loadAsync(def.url));
  cache.get(def.url).then(gltf => {
    const m = clone(gltf.scene);
    m.scale.setScalar(def.scale || 1); m.rotation.y = def.rotationY || 0;
    m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    root.clear(); root.add(m);
    if (gltf.animations.length) root.userData.mixer = { gltf, m };
  }).catch(e => console.warn('No cargó', def.url, e));
}

export function makeStation(s) {
  const root = new THREE.Group(), visual = new THREE.Group();
  PH[s.asset](visual, s); useModel(visual, s.asset);
  root.add(visual); root.position.set(s.x, 0, s.z);
  return root;
}

const BODY = [[0.24, 0.34], [0.32, 0.36], [0.2, 0.3], [0.36, 0.32]];
export function makeWaiter(color, i) {
  const root = new THREE.Group(), v = new THREE.Group(), [a, b] = BODY[i % BODY.length];
  add(v, cyl(a, b, 0.65), mat(color, 0.95), 0, 0.55);
  add(v, sph(0.27), mat(['#c98a5b', '#e0ac7e', '#a96f45'][i % 3]), 0, 1.13);
  add(v, cyl(0.42, 0.42, 0.04), mat('#e7c46a', 0.9), 0, 1.33);
  add(v, cyl(0.16, 0.24, 0.24), mat('#e7c46a', 0.9), 0, 1.46);
  [-0.1, 0.1].forEach(x => { add(v, sph(0.04), mat('#22160f'), x, 1.16, 0.25); add(v, box(0.14, 0.24, 0.16), mat('#33291f'), x, 0.12); });
  useModel(v, 'waiter');
  const ring = add(root, new THREE.TorusGeometry(0.4, 0.05, 6, 24), mat(color), 0, 0.04);
  ring.rotation.x = Math.PI / 2;
  root.add(v); root.userData.visual = v;
  return root;
}

export function label(text, color = '#000000b0', height = 0.45) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = 'bold 48px system-ui';
  x.font = font; c.width = Math.ceil(x.measureText(text).width) + 32; c.height = 68;
  x.fillStyle = color; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 24); x.fill();
  x.font = font; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(text, c.width / 2, 37);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  s.scale.set(height * c.width / c.height, height, 1); s.renderOrder = 10;
  return s;
}
