// Para cambiar un placeholder por un GLB: pon el archivo en models/ y escribe su ruta en url.
// Origen en el suelo, Y arriba, frente hacia +Z. Las colisiones no cambian.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const MODELS = {
  waiter: { url: null, scale: 1, rotationY: 0 },
  // h = altura y w = ancho máximo en el juego: el modelo se escala solo y se apoya en el piso (más lift)
  trompo_pastor: { url: 'models/pastor.glb', h: 2.3, w: 1.6 }, trompo_bistec: { url: 'models/bistec.glb', h: 2.3, w: 1.6 }, trompo_pollo: { url: 'models/pollo.glb', h: 2.3, w: 1.6 },
  tortillas: { url: null }, verdura: { url: 'models/molcajete.glb', h: 0.8, w: 1.5, lift: 0.85, base: '#f4f1e8' },
  salsa: { url: 'models/carrito.glb', h: 1.3, w: 2 }, pina: { url: null },
  taquero: { url: 'models/taquero.glb', h: 1.5, w: 1.2 },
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
}
// textura dibujada en canvas, para telas y planos
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 1 });
}
const cloth = () => canvasTex(256, 160, (x, w, h) => {
  x.fillStyle = '#f3ead6'; x.fillRect(0, 0, w, h);
  [['#d7263d', 14, 12], ['#2a9d4b', 30, 6], ['#1f8a8a', 40, 4]].forEach(([color, at, size]) => {
    x.fillStyle = color;
    x.fillRect(at, 0, size, h); x.fillRect(w - at - size, 0, size, h); x.fillRect(0, at, w, size); x.fillRect(0, h - at - size, w, size);
  });
});
const dough = () => canvasTex(128, 128, (x, w) => {
  x.fillStyle = '#f0d491'; x.fillRect(0, 0, w, w);
  x.fillStyle = '#b9803f';
  for (let i = 0; i < 26; i++) { x.globalAlpha = 0.25 + (i % 4) * 0.12; x.beginPath(); x.arc(22 + (i * 47) % 86, 22 + (i * 31) % 86, 2 + (i % 5), 0, 7); x.fill(); }
});
function mantel(g, s) {
  counter(g, s, '#b7793f');
  const tela = cloth(), masa = dough(), canto = mat('#e9c77f');
  add(g, box(s.w * 0.94, 0.04, s.d * 0.96), tela, 0, 0.87);
  add(g, box(s.w * 0.7, 0.42, 0.04), tela, 0, 0.66, s.d / 2 + 0.07); // caída al frente
  [[-0.4, 0.05, 5], [0.38, -0.08, 7]].forEach(([x, z, n]) => {
    for (let i = 0; i < n; i++) add(g, cyl(0.33, 0.33, 0.035, 20), [canto, masa, canto], x + ((i % 3) - 1) * 0.02, 0.91 + i * 0.04, z + ((i % 2) - 0.5) * 0.03);
  });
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
  tortillas: mantel,
  verdura: (g, s) => { counter(g, s, '#f4f1e8'); bowls(g, '#4caf50'); },
  salsa: (g, s) => { counter(g, s, '#3f3f46'); bowls(g, '#d62828'); },
  pina: (g, s) => { counter(g, s, '#e8d9b5'); [-0.3, 0.3].forEach(z => { add(g, cyl(0.24, 0.24, 0.5, 8), mat('#f6b21b'), 0, 1.1, z); add(g, new THREE.ConeGeometry(0.2, 0.4, 6), mat('#2e7d32'), 0, 1.55, z); }); },
  refri_horchata: (g, s) => { add(g, box(s.w, 0.6, s.d), mat('#c8ccd0', 0.35, 1), 0, 0.3); add(g, cyl(0.45, 0.45, 0.9), mat('#f1e6d0', 0.2), 0, 1.05); add(g, cyl(0.47, 0.47, 0.1), mat('#d7263d'), 0, 1.55); },
  refri_jamaica: (g, s) => { add(g, box(s.w, 0.6, s.d), mat('#c8ccd0', 0.35, 1), 0, 0.3); add(g, cyl(0.45, 0.45, 0.9), mat('#8e1045', 0.2), 0, 1.05); add(g, cyl(0.47, 0.47, 0.1), mat('#2a9d4b'), 0, 1.55); },
  basura: g => { add(g, cyl(0.45, 0.35, 0.8), mat('#555b60', 0.6, 0.4), 0, 0.4); },
  mesa: (g, s) => { add(g, box(s.w, 0.1, s.d), mat(s.color, 0.6), 0, 0.75); [-1, 1].forEach(a => [-1, 1].forEach(b => add(g, box(0.1, 0.75, 0.1), mat('#5a3825'), a * (s.w / 2 - 0.1), 0.37, b * (s.d / 2 - 0.1)))); add(g, cyl(0.3, 0.3, 0.05), mat('#ffffff', 0.3), 0, 0.83); },
};

const loader = new GLTFLoader(), cache = new Map();
function useModel(root, key, size2) {
  const def = MODELS[key];
  if (!def?.url) return;
  if (!cache.has(def.url)) cache.set(def.url, loader.loadAsync(def.url));
  cache.get(def.url).then(gltf => {
    const m = clone(gltf.scene);
    m.rotation.y = def.rotationY || 0;
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = def.h ? Math.min(def.h / size.y, def.w / size.x) : def.scale || 1;
    m.scale.setScalar(k);
    if (def.h) m.position.set(-c.x * k, -box.min.y * k + (def.lift || 0), -c.z * k);
    m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    root.clear(); root.add(m);
    if (def.base) counter(root, size2, def.base);
    if (gltf.animations.length) root.userData.mixer = { gltf, m };
  }).catch(e => console.warn('No cargó', def.url, e));
}

export function makeStation(s) {
  const root = new THREE.Group(), visual = new THREE.Group();
  PH[s.asset](visual, s); useModel(visual, s.asset, s);
  // taqueros estáticos junto a cada trompo
  if (s.asset.startsWith('trompo_')) {
    const t = new THREE.Group(); t.position.set(1.35, 0, 0.1); useModel(t, 'taquero'); root.add(t);
  }
  root.add(visual); root.position.set(s.x, 0, s.z);
  return root;
}

// silueta de meeple (perfil plano extruido), del color del equipo
function meeple() {
  const p = new THREE.Shape();
  p.moveTo(-0.4, 0); p.lineTo(-0.1, 0); p.quadraticCurveTo(0, 0.22, 0.1, 0); p.lineTo(0.4, 0);
  p.quadraticCurveTo(0.4, 0.3, 0.22, 0.52); p.quadraticCurveTo(0.5, 0.56, 0.46, 0.72); p.quadraticCurveTo(0.4, 0.86, 0.15, 0.86);
  p.absarc(0, 1.04, 0.23, -0.86, Math.PI + 0.86, false);
  p.quadraticCurveTo(-0.4, 0.86, -0.46, 0.72); p.quadraticCurveTo(-0.5, 0.56, -0.22, 0.52); p.quadraticCurveTo(-0.4, 0.3, -0.4, 0);
  const geo = new THREE.ExtrudeGeometry(p, { depth: 0.26, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 2, curveSegments: 8 });
  geo.translate(0, 0.03, -0.13);
  return geo;
}
const MEEPLE = meeple();
export function makeWaiter(color) {
  const root = new THREE.Group(), v = new THREE.Group();
  add(v, MEEPLE, mat(color, 0.55));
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
