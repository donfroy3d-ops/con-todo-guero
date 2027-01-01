// Para cambiar un placeholder por un GLB: pon el archivo en models/ y escribe su ruta en url.
// Origen en el suelo, Y arriba, frente hacia +Z. Las colisiones no cambian.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const MODELS = {
  waiter: { url: null, scale: 1, rotationY: 0 },
  // h = altura y w = ancho máximo en el juego: el modelo se escala solo y se apoya en el piso (más lift)
  trompo_pastor: { url: 'models/pastor.glb', h: 2.3, w: 1.6 }, trompo_bistec: { url: 'models/bistec.glb', h: 2.3, w: 1.6 }, trompo_pollo: { url: 'models/pollo.glb', h: 2.3, w: 1.6 },
  tortillas: { url: null }, verdura: { url: 'models/carrito.glb', h: 1.3, w: 2 },
  salsa: { url: 'models/molcajete.glb', h: 0.8, w: 1.5, lift: 0.85, base: '#f4f1e8', salsaRoja: true }, pina: { url: 'models/pina.glb', h: 0.95, w: 1.3, lift: 0.85, base: '#e8d9b5' },
  taquero: { url: 'models/taquero.glb', h: 1.5, w: 1.2 },
  refri_horchata: { url: null }, refri_jamaica: { url: null },
  basura: { url: 'models/basura.glb', h: 1.15, w: 1 }, mesa: { url: 'models/mesa.glb', h: 0.85, w: 1.7, mantel: true },
  base: { url: 'models/base.glb', h: 0.6, w: 1.25 }, cucharon: { url: 'models/cucharon.glb', h: 0.5, w: 0.7 }, patines: { url: 'models/patines.glb', h: 0.32, w: 0.75 },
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
  pina: pineapples,
  refri_horchata: (g, s) => vitrolero(g, s, '#f3e7cc', '#d7263d'),
  refri_jamaica: (g, s) => vitrolero(g, s, '#a3123f', '#2a9d4b'),
  basura: trashCan,
  mesa: table,
};

function tableCloth(g, s, top) {
  const color = new THREE.Color(s.color).getStyle();
  const cloth = canvasTex(160, 112, (x, w, h) => {
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffffff55';
    for (let i = 8; i < w; i += 24) x.fillRect(i, 0, 10, h);
    for (let j = 8; j < h; j += 24) x.fillRect(0, j, w, 10);
  });
  const k = 1 / g.scale.x;
  add(g, box(s.w * 0.92 * k, 0.05, s.d * 0.9), cloth, 0, top + 0.02);
  add(g, cyl(0.28, 0.23, 0.06, 20), mat('#ffffff', 0.3), 0, top + 0.08);
}

// agua fresca: vidrio transparente y el líquido sube o baja (root.userData.liquid)
function vitrolero(g, s, color, lid) {
  const stand = new THREE.Group(); g.add(stand);
  add(stand, box(s.w, 0.58, s.d), mat('#9c5b32', 0.9), 0, 0.29); useModel(stand, 'base');
  const ladle = new THREE.Group(); ladle.position.set(-0.5, 0.55, 0.5); ladle.rotation.y = 0.7; g.add(ladle); useModel(ladle, 'cucharon');
  const glass = new THREE.MeshStandardMaterial({ color: '#d9f2ff', transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
  const juice = cyl(0.44, 0.38, 1, 20); juice.translate(0, 0.5, 0);
  const liquid = add(g, juice, new THREE.MeshStandardMaterial({ color, roughness: 0.25, emissive: color, emissiveIntensity: 0.15 }), 0, 0.6);
  liquid.scale.y = 0.95; g.userData.liquid = liquid;
  add(g, cyl(0.5, 0.43, 1.08, 20), glass, 0, 1.12).castShadow = false;
  [0.6, 1.66].forEach(y => { const r = add(g, new THREE.TorusGeometry(y < 1 ? 0.44 : 0.5, 0.035, 8, 24), mat(lid, 0.4), 0, y); r.rotation.x = Math.PI / 2; });
  add(g, box(0.14, 0.12, 0.24), mat(lid, 0.4), 0, 0.7, 0.52);
  const cup = add(g, cyl(0.13, 0.1, 0.26), mat(color, 0.3), 0.46, 0.72, 0.46); cup.castShadow = false;
}
function pineapples(g, s) {
  counter(g, s, '#e8d9b5');
  const skin = canvasTex(128, 128, (x, w) => {
    x.fillStyle = '#e8a317'; x.fillRect(0, 0, w, w);
    x.strokeStyle = '#8a5a0a'; x.lineWidth = 4;
    for (let i = -w; i < w * 2; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + w, w); x.moveTo(i, 0); x.lineTo(i - w, w); x.stroke(); }
  });
  [[-0.22, -0.32, 1], [0.24, 0.02, 0.85]].forEach(([x, z, k]) => {
    add(g, sph(0.27 * k), skin, x, 0.85 + 0.35 * k, z).scale.y = 1.35;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, leaf = add(g, new THREE.ConeGeometry(0.07 * k, 0.46 * k, 5), mat(i % 2 ? '#2e7d32' : '#4c9a2a'), x + Math.sin(a) * 0.09 * k, 0.85 + 0.88 * k, z + Math.cos(a) * 0.09 * k);
      leaf.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
    }
  });
  [[-0.2, 0.45], [0.05, 0.5], [0.3, 0.44]].forEach(([x, z]) => { add(g, cyl(0.17, 0.17, 0.07, 18), mat('#ffd23f', 0.5), x, 0.89, z); add(g, cyl(0.05, 0.05, 0.08), mat('#c9931a'), x, 0.9, z); });
}
function trashCan(g) {
  add(g, cyl(0.44, 0.34, 0.85, 18), mat('#2f8f5b', 0.6, 0.2), 0, 0.43);
  [0.25, 0.6].forEach(y => { const r = add(g, new THREE.TorusGeometry(0.36 + y * 0.1, 0.025, 6, 24), mat('#1f6b42'), 0, y); r.rotation.x = Math.PI / 2; });
  add(g, cyl(0.4, 0.4, 0.04, 18), mat('#14261c'), 0, 0.87);
  const tapa = add(g, cyl(0.47, 0.47, 0.08, 18), mat('#3fae72', 0.5), 0, 1.02, -0.3); tapa.rotation.x = -0.55;
  add(g, box(0.2, 0.08, 0.1), mat('#1f6b42'), 0, 1.1, -0.28);
}
function table(g, s) {
  const color = new THREE.Color(s.color).getStyle();
  const manta = canvasTex(160, 112, (x, w, h) => {
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffffff55';
    for (let i = 8; i < w; i += 24) x.fillRect(i, 0, 10, h);
    for (let j = 8; j < h; j += 24) x.fillRect(0, j, w, 10);
  });
  add(g, box(s.w, 0.08, s.d), manta, 0, 0.78);

  add(g, box(s.w, 0.22, 0.03), manta, 0, 0.66, s.d / 2);
  [-1, 1].forEach(a => [-1, 1].forEach(b => add(g, cyl(0.07, 0.05, 0.74, 8), mat('#5a3825'), a * (s.w / 2 - 0.12), 0.37, b * (s.d / 2 - 0.12))));
  add(g, cyl(0.34, 0.28, 0.06, 20), mat('#ffffff', 0.3), 0, 0.85);
  const ring = add(g, new THREE.TorusGeometry(0.25, 0.022, 6, 24), mat(color), 0, 0.89); ring.rotation.x = Math.PI / 2;
}

const loader = new GLTFLoader(), cache = new Map();
// el molcajete venía con guacamole: pinta de rojo los verdes de su textura
function enrojecer(scene) {
  scene.traverse(o => {
    const map = o.isMesh && o.material.map;
    if (!map) return;
    const c = document.createElement('canvas'); c.width = map.image.width; c.height = map.image.height;
    const x = c.getContext('2d'); x.drawImage(map.image, 0, 0);
    const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (g > 45 && g > r * 0.9 && g > b * 1.25) { d[i] = Math.min(255, g * 1.15); d[i + 1] = g * 0.2; d[i + 2] = g * 0.14; }
    }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT;
    o.material.map = t; o.material.needsUpdate = true;
  });
}

function useModel(root, key, size2) {
  const def = MODELS[key];
  if (!def?.url) return;
  if (!cache.has(def.url)) cache.set(def.url, loader.loadAsync(def.url).then(gltf => { if (def.salsaRoja) enrojecer(gltf.scene); return gltf; }));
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
    if (def.mantel) { const top = size.y * k; root.scale.x = size2.w / (size.x * k); tableCloth(root, size2, top); }
    if (gltf.animations.length) root.userData.mixer = { gltf, m };
  }).catch(e => console.warn('No cargó', def.url, e));
}

export function makeStation(s) {
  const root = new THREE.Group(), visual = new THREE.Group();
  PH[s.asset](visual, s); useModel(visual, s.asset, s);
  root.userData.liquid = visual.userData.liquid;
  root.userData.visual = visual;
  // taqueros estáticos junto a cada trompo
  if (s.asset.startsWith('trompo_')) {
    const t = new THREE.Group(); t.position.set(1.35, 0, 0.1); useModel(t, 'taquero'); root.add(t);
  }
  root.add(visual); root.position.set(s.x, 0, s.z);
  return root;
}

// meeple con volumen; el mandil, la nariz y la flecha marcan el frente (+Z)
const BODY = new THREE.LatheGeometry([[0, 0.1], [0.34, 0.12], [0.35, 0.22], [0.26, 0.5], [0.2, 0.74], [0.1, 0.86], [0, 0.86]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
const APRON = new THREE.CylinderGeometry(0.235, 0.37, 0.48, 12, 1, true, -0.75, 1.5);
// contorno blanco: copia de cada pieza, un poco inflada y vista por dentro
const OUTLINE = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide });
OUTLINE.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(normal) * 0.045;'); };
function outline(g) {
  const meshes = []; g.traverse(o => o.isMesh && meshes.push(o));
  meshes.forEach(m => m.add(new THREE.Mesh(m.geometry, OUTLINE)));
}
// sombrero para distinguir a los dos de la pareja
function sombrero(g) {
  const straw = new THREE.MeshStandardMaterial({ color: '#6b5420', roughness: 0.9, emissive: '#f6c945', emissiveIntensity: 0.75 });
  add(g, cyl(0.35, 0.37, 0.05, 24), straw, 0, 1.22);
  add(g, cyl(0.12, 0.2, 0.28, 16), straw, 0, 1.38);
  add(g, cyl(0.205, 0.215, 0.07, 16), mat('#2b1a12', 0.8), 0, 1.28);
}

export function makeWaiter(color, num, hat = false) {
  const root = new THREE.Group(), v = new THREE.Group(), body = new THREE.Group();
  // color casi plano: las luces cálidas no lo cambian, así se reconoce el equipo
  const team = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.3), roughness: 0.8, emissive: color, emissiveIntensity: 0.8 }), white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.35 });
  add(body, BODY, team);
  add(body, APRON, white, 0, 0.42);
  add(body, sph(0.24), team, 0, 1.04);
  add(body, sph(0.06), white, 0, 1.03, 0.25);
  [-1, 1].forEach(a => {
    add(body, new THREE.CapsuleGeometry(0.085, 0.24, 3, 8), team, a * 0.32, 0.62).rotation.z = a * 0.75;
    add(body, cyl(0.09, 0.11, 0.14, 8), team, a * 0.16, 0.07);
  });
  if (hat) sombrero(body);
  outline(body);
  v.add(body);
  useModel(body, 'waiter');
  const arrow = add(v, new THREE.ConeGeometry(0.17, 0.3, 3), white, 0, 0.06, 0.58);
  arrow.rotation.x = Math.PI / 2; arrow.scale.z = 0.25;
  const ring = add(root, new THREE.TorusGeometry(0.4, 0.05, 6, 24), team, 0, 0.04);
  ring.rotation.x = Math.PI / 2;
  // el dibujo va 15 % más grande; los choques no cambian
  v.scale.setScalar(1.15); ring.scale.setScalar(1.15);
  const n = badge(num, color); n.position.y = 1.98; root.add(n);
  root.add(v); root.userData.visual = v;
  return root;
}
function badge(num, color) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 96;
  x.fillStyle = '#fff'; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill();
  x.lineWidth = 9; x.strokeStyle = color; x.stroke();
  x.fillStyle = '#1c1410'; x.font = '900 56px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 48, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  s.scale.set(0.5, 0.5, 1); s.renderOrder = 11;
  return s;
}

// patines: se ven en los pies mientras dura el premio
export function makeSkates() {
  const root = new THREE.Group(), inner = new THREE.Group();
  [-1, 1].forEach(a => {
    add(inner, box(0.2, 0.14, 0.38), mat('#e02f3b', 0.4), a * 0.18, 0.15, 0.04);
    [-0.11, 0.15].forEach(z => { add(inner, cyl(0.08, 0.08, 0.24, 10), mat('#ffd23f', 0.4), a * 0.18, 0.07, z).rotation.z = Math.PI / 2; });
  });
  inner.scale.setScalar(1.25); root.add(inner); useModel(inner, 'patines');
  root.visible = false;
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
