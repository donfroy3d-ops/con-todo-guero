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

  // placa blanca con el icono de cada estación; los trompos llevan además un foquito
  const draw = (w, h, paint) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const sprite = (map, size, x, y, z, order = 8) => {
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
    o.scale.set(size, size, 1); o.position.set(x, y, z); o.renderOrder = order; scene.add(o);
    return o;
  };
  const halo = draw(128, 128, x => {
    const r = x.createRadialGradient(64, 64, 10, 64, 64, 64);
    r.addColorStop(0, '#ffe27aff'); r.addColorStop(1, '#ffb62700');
    x.fillStyle = r; x.fillRect(0, 0, 128, 128);
  });
  const bulb = draw(96, 96, x => { x.fillStyle = '#fff'; x.strokeStyle = '#4a2f22'; x.lineWidth = 8; x.beginPath(); x.arc(48, 48, 30, 0, 7); x.fill(); x.stroke(); });
  const lamps = [];
  for (const s of STATIONS) {
    const icon = s.label.split(' ')[0];
    const plate = draw(160, 160, x => {
      x.fillStyle = '#fff'; x.strokeStyle = '#4a2f22'; x.lineWidth = 7; x.beginPath(); x.arc(80, 80, 74, 0, 7); x.fill(); x.stroke();
      x.font = '92px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon, 80, 88);
    });
    // en las orillas no cabe a un lado: va al frente
    const edge = Math.abs(s.x) > 7;
    const px = edge ? s.x : s.x - s.w / 2 - 0.5, pz = edge ? s.z + s.d / 2 + 0.45 : s.z + 0.35;
    const p = sprite(plate, 0.95, px, 0.55, pz);
    if (!s.asset.startsWith('trompo_')) continue;
    const glow = sprite(halo, 1.5, px, 1.65, pz, 9), light = sprite(bulb, 0.58, px, 1.65, pz, 10);
    lamps.push({ id: s.give, plate: p, glow, light, level: 1 });
  }
  const on = new THREE.Color('#ffd23f'), off = new THREE.Color('#5c534e');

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
      const k = l.level * (o?.warn > 0 ? 0.65 + 0.35 * Math.sin(now / 90) : 1);
      l.light.material.color.lerpColors(off, on, k);
      l.glow.material.opacity = k;
      l.plate.material.color.setScalar(o && !(o.warn > 0) ? 0.4 : 1);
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
