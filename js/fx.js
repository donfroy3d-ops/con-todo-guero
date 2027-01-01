// Lo visual de power-ups, grasa y eventos en la pantalla del iPad.
import * as THREE from 'three';
import { POWERS, STATIONS, ING, EVENTS } from './config.js';
import { label } from './assets.js';

export function createFx(scene, stage, g, alarm) {
  const banner = document.createElement('div');
  banner.style.cssText = 'position:absolute;left:50%;bottom:12px;transform:translateX(-50%);padding:10px 20px;border-radius:99px;font-weight:900;font-size:clamp(16px,2.4vw,30px);color:#fff;white-space:nowrap;pointer-events:none;display:none';
  stage.append(banner);
  const items = new Map(); // id -> objeto en escena
  const disc = (r, color, opacity) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02;
    return m;
  };
  let lastNews = 0, outId = null, outSign = null;

  // luz suave de cada trompo: se atenúa cuando se está acabando y se apaga cuando no hay
  const halo = document.createElement('canvas'); halo.width = halo.height = 128;
  const hx = halo.getContext('2d'), grad = hx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, '#ffd27aff'); grad.addColorStop(1, '#ff9a2e00');
  hx.fillStyle = grad; hx.fillRect(0, 0, 128, 128);
  const haloMap = new THREE.CanvasTexture(halo);
  const lamps = STATIONS.filter(s => s.asset.startsWith('trompo_')).map(s => {
    const glow = (mat, x, y, z) => { if (mat.isSpriteMaterial) mat.blending = THREE.AdditiveBlending; mat.depthWrite = false; const o = mat.isSpriteMaterial ? new THREE.Sprite(mat) : new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); o.position.set(x, y, z); scene.add(o); return o; };
    const air = glow(new THREE.SpriteMaterial({ map: haloMap, transparent: true }), s.x, 1.5, s.z + 0.5); air.scale.set(2.6, 2.8, 1);
    const floor = glow(new THREE.MeshBasicMaterial({ map: haloMap, transparent: true }), s.x, 0.04, s.z + 0.7); floor.rotation.x = -Math.PI / 2; floor.scale.set(3.4, 2.8, 1);
    const light = new THREE.PointLight('#ffb55c', 0, 4, 1.5); light.position.set(s.x, 2, s.z + 1.1); scene.add(light);
    return { id: s.give, air, floor, light, level: 1 };
  });

  function sync(now) {
    const alive = new Set();
    const keep = (key, make) => {
      alive.add(key);
      let o = items.get(key);
      if (!o) { o = make(); items.set(key, o); scene.add(o); }
      return o;
    };
    for (const w of g.powers) {
      const o = keep('w' + w.id, () => {
        const root = new THREE.Group(), icon = label(POWERS[w.type].icon, '#2b1a12', 0.8);
        root.add(disc(0.55, '#ffd23f', 0.85), icon); root.userData.icon = icon; root.position.set(w.x, 0, w.z);
        return root;
      });
      o.userData.icon.position.y = 0.7 + Math.sin(now / 180) * 0.15;
    }
    for (const m of g.puddles) keep('m' + m.id, () => {
      const o = disc(0.8, '#3a2a10', 0.75); o.position.set(m.x, 0.015, m.z);
      return o;
    });
    for (const p of g.players.values()) {
      if (p.hot > 0) keep('h' + p.id, () => disc(1.05, '#ff3b1f', 0.4)).position.set(p.x, 0.03, p.z);
    }
    for (const [k, o] of items) if (!alive.has(k)) { scene.remove(o); items.delete(k); }

    for (const l of lamps) {
      const o = g.out?.id === l.id ? g.out : null;
      const goal = o ? Math.max(0, o.warn / EVENTS.outWarn) : 1;
      l.level += (goal - l.level) * 0.08;
      // parpadea mientras se está acabando
      const k = l.level * (o?.warn > 0 ? 0.85 + 0.15 * Math.sin(now / 90) : 1);
      l.air.material.opacity = 0.35 * k; l.floor.material.opacity = 0.7 * k; l.light.intensity = 2.5 * k;
    }

    // en los trompos basta la luz apagada; en las demás estaciones, una equis
    const out = g.out && !(g.out.warn > 0) ? g.out.id : null;
    if (out !== outId) {
      outId = out;
      if (outSign) scene.remove(outSign);
      outSign = null;
      const s = out && STATIONS.find(s => s.give === out && !s.asset.startsWith('trompo_'));
      if (s) { outSign = label('❌', '#d7263d', 0.7); outSign.position.set(s.x, 1.4, s.z); scene.add(outSign); }
    }

    if (g.news && g.news.id !== lastNews) { lastNews = g.news.id; alarm(); }
    const playing = g.phase === 'playing';
    const vip = g.vip && `⭐ VIP: ${g.vip.parts.map(k => ING[k].split(' ')[0]).join(' ')} · ${Math.ceil(g.vip.t)} s`;
    const text = playing ? g.news?.text || vip || (g.rush > 0 ? `🚨 Hora pico x2 · ${Math.ceil(g.rush)} s` : '') : '';
    banner.style.display = text ? 'block' : 'none';
    banner.style.background = g.vip ? '#7b3fb5' : '#d7263d';
    if (banner.textContent !== text) banner.textContent = text;
  }
  return { sync };
}
