import * as THREE from 'three';
import { createGame } from './game.js';
import { RULES, WORLD, TEAMS, STATIONS, ING, POWERS } from './config.js';
import { createFx } from './fx.js';
import { createDemo } from './demo.js';
import { showTutorial } from './tutorial.js';
import { saveRound, renderScores } from './scores.js';
import { EVENTS } from './config.js';
import { makeStation, makeWaiter, makeSkates, label } from './assets.js';
import { peerOptions, peerId, esc } from './net.js';

// azulejos, papel picado y letreros en la pared del fondo: adorno, no estorba
function decorate(scene) {
  const tex = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tile = tex(128, 128, x => {
    x.fillStyle = '#1f7f8f'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#f4ead2'; x.lineWidth = 5; x.strokeRect(0, 0, 128, 128);
    x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(64, 64, 14, 0, 7); x.fill();
    x.fillStyle = '#f4ead2'; [[64, 30], [98, 64], [64, 98], [30, 64]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 10, 0, 7); x.fill(); });
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(WORLD.w, 2);
  const back = -WORLD.d / 2 - 0.15;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(WORLD.w, 2, 0.3), new THREE.MeshStandardMaterial({ map: tile }));
  wall.position.set(0, 1, back); scene.add(wall);
  const colors = ['#ff4f8b', '#ffd23f', '#2fbf71', '#3aa0ff', '#ff7a2f', '#a45ee5'];
  for (let i = 0; i < 30; i++) {
    const flag = tex(64, 64, x => {
      x.fillStyle = colors[i % colors.length]; x.fillRect(0, 0, 64, 52);
      for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(k * 16, 52); x.lineTo(k * 16 + 8, 64); x.lineTo(k * 16 + 16, 52); x.fill(); }
      x.globalCompositeOperation = 'destination-out';
      [[32, 24, 9], [14, 14, 4], [50, 14, 4], [14, 38, 4], [50, 38, 4]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
    });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), new THREE.MeshBasicMaterial({ map: flag, transparent: true, side: THREE.DoubleSide }));
    const x = -WORLD.w / 2 + 0.3 + i * 0.6;
    f.position.set(x, 2.5 - Math.abs(Math.sin(i / 5 * Math.PI)) * 0.22, back + 0.2); scene.add(f);
  }
  [[-2.6, '🌮🌮🌮', '#d7263d'], [2.6, '🌵🌶️🌵', '#7b3fb5']].forEach(([x, text, color]) => {
    const sign = tex(384, 128, c => { c.fillStyle = color; c.beginPath(); c.roundRect(4, 4, 376, 120, 30); c.fill(); c.lineWidth = 8; c.strokeStyle = '#ffd23f'; c.stroke(); c.font = '72px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 192, 70); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.8), new THREE.MeshBasicMaterial({ map: sign, transparent: true }));
    m.position.set(x, 1.2, back + 0.17); scene.add(m);
  });
}

const vipHtml = v => v ? `<div class="line vip">⭐${v.parts.slice(1).map(k => `<span>${short(k)}</span>`).join('')}<small>${Math.ceil(v.t)}</small></div>` : '';
const short = k => ING[k].split(' ')[0];
const orderHtml = o => o.items.map(i => `<div class="line${i.done ? ' done' : ''}">${i.parts.length > 1 ? i.parts.slice(1).map(k => `<span>${short(k)}</span>`).join('') : `<i class="jar ${i.parts[0]}"></i>`}</div>`).join('');

export function startHost(app, { demo = false } = {}) {
  const g = createGame();
  let code = sessionStorage.getItem('sala') || Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.random() * 23 | 0]).join('');
  sessionStorage.setItem('sala', code);
  app.innerHTML = `<div id="host"><div id="top"></div><div id="stage"><div id="panel"><div>
    <div class="col"><div id="qr"></div><div>Escanea o entra con el código</div><div class="code">${code}</div></div>
    <div class="col" style="max-width:340px"><h1>¡Con todo, güero!</h1><div id="status">Conectando…</div><div id="roster"></div>
    <label>Duración <select id="mins"><option>3</option><option selected>4</option><option>6</option></select> min</label>
    <button id="learn">📚 Aprender</button><button id="start" disabled>▶️ ¡Jugar!</button><div id="scores"></div></div></div></div></div></div>`;
  const $ = s => app.querySelector(s);
  const url = `${location.origin}${location.pathname}?sala=${code}${new URLSearchParams(location.search).has('signal') ? '&signal=' + new URLSearchParams(location.search).get('signal') : ''}`;
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make(); $('#qr').innerHTML = qr.createSvgTag({ scalable: true });

  // ---------- red ----------
  const conns = new Map(); // playerId -> conexión
  function listen() {
    const peer = new Peer(peerId(code), peerOptions());
    peer.on('open', () => { $('#status').textContent = 'Sala lista. Jugadores en la misma red Wi-Fi.'; });
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 1000));
    peer.on('error', e => {
      $('#status').textContent = 'Problema de conexión (' + e.type + '). Reintentando…';
      if (peer.destroyed || e.type === 'unavailable-id') { peer.destroy(); setTimeout(listen, 3000); }
    });
    peer.on('connection', c => {
      let id = null;
      c.on('data', m => {
        if (m?.t === 'join' && typeof m.id === 'string') {
          const p = g.addPlayer(m.id, m.name, m.team);
          if (!p) return c.send({ t: 'full' });
          id = p.id; conns.set(id, c); p.seen = performance.now(); refresh(); return;
        }
        const p = g.players.get(id);
        if (!p) return;
        p.seen = performance.now(); p.connected = true;
        if (m.t === 'in') { p.ix = Number.isFinite(m.x) ? Math.max(-1, Math.min(1, m.x)) : 0; p.iz = Number.isFinite(m.z) ? Math.max(-1, Math.min(1, m.z)) : 0; }
        if (m.t === 'act') { const r = g.interact(p); if (r) { beep(r); refresh(); } }
      });
      c.on('close', () => { if (conns.get(id) === c) { const p = g.players.get(id); if (p) p.connected = false; refresh(); } });
    });
  }
  if (!demo) listen();

  function broadcast() {
    for (const [id, c] of conns) {
      const p = g.players.get(id);
      if (!p || !c.open) continue;
      const a = g.action(p), t = g.teams[p.team];
      c.send({ t: 's', phase: g.phase, time: Math.ceil(g.time), count: Math.ceil(g.count), name: p.name, num: p.num, team: p.team, hand: p.hand, msg: p.msg,
        label: a.label, icon: a.icon, ok: a.ok && g.phase === 'playing', score: t?.score || 0, order: t?.order || null,
        buffs: [p.fast > 0 && POWERS.patines.icon + ' ' + Math.ceil(p.fast), p.tip > 0 && POWERS.propina.icon + ' ' + Math.ceil(p.tip), p.hot > 0 && POWERS.picosa.icon + ' ' + Math.ceil(p.hot), g.rush > 0 && '🚨 x2'].filter(Boolean).join('  '),
        news: g.phase === 'playing' ? g.news?.text || '' : '', vip: g.phase === 'playing' && g.vips[p.team] ? { parts: g.vips[p.team].parts, t: Math.ceil(g.vips[p.team].t) } : null,
        ranking: g.phase === 'results' ? ranking() : null });
    }
  }
  const ranking = () => Object.entries(g.teams).filter(e => e[1]).map(([i, t]) => ({ i: +i, score: t.score, served: t.served })).sort((a, b) => b.score - a.score);

  // ---------- UI ----------
  let ac;
  function beep(kind) {
    if (!ac) return;
    const o = ac.createOscillator(), v = ac.createGain();
    o.frequency.value = { good: 880, bad: 160, grab: 520, trash: 220, go: 660, alarm: 990 }[kind];
    v.gain.setValueAtTime(0.15, ac.currentTime); v.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.18);
    o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.2);
  }
  $('#start').onclick = async () => {
    ac ||= new AudioContext();
    navigator.wakeLock?.request('screen').catch(() => {});
    if (g.phase === 'results') g.toLobby(); else g.start(+$('#mins').value);
    refresh();
  };
  $('#learn').onclick = () => showTutorial($('#host'), () => {
    ac ||= new AudioContext();
    if (!g.players.size) return refresh();
    if (g.phase === 'results') g.toLobby();
    g.start(EVENTS.practice.minutes, { practice: true }); refresh();
  });
  let lastHtml = '';
  function refresh() {
    const ps = [...g.players.values()];
    $('#roster').innerHTML = g.phase === 'results'
      ? ranking().map((r, n) => `<span class="chip" style="--c:${TEAMS[r.i].color}">${n + 1}. ${TEAMS[r.i].name}: ${r.score}</span><br>`).join('')
      : ps.map(p => `<span class="chip" style="--c:${TEAMS[p.team].color}">${esc(p.name)}${p.connected ? '' : ' 💤'}</span>`).join('') || 'Nadie todavía';
    $('#start').disabled = !ps.length;
    $('#start').textContent = g.phase === 'results' ? '🔁 Otra ronda' : '▶️ ¡Jugar!';
    renderScores($('#scores'));
    $('#panel').style.display = g.phase === 'lobby' || g.phase === 'results' ? 'flex' : 'none';
  }
  function top() {
    const t = Math.ceil(g.time);
    const clock = g.phase === 'countdown' ? Math.ceil(g.count) : g.phase === 'lobby' ? '🌮' : `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
    const html = `<div id="clock">⏱️ ${clock}</div><div id="tickets">` + Object.entries(g.teams).filter(e => e[1]).map(([i, tm]) =>
      `<div class="card" style="--c:${TEAMS[i].color}"><h3>${g.practice ? '📚' : '⭐ ' + tm.score}</h3>${vipHtml(g.vips[i])}${orderHtml(tm.order)}</div>`).join('') + '</div>';
    if (html !== lastHtml) $('#top').innerHTML = lastHtml = html;
  }

  // ---------- escena ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  $('#stage').prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#160d09');
  const cam = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 100);
  cam.position.set(0, 15, 10); cam.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight('#aebfff', '#3a2418', 0.8));
  const sun = new THREE.DirectionalLight('#b9c8ff', 0.35); sun.position.set(6, 14, 7); sun.castShadow = true;
  // cada foco apunta a un objeto: estaciones y comedor (los trompos tienen su propio fuego)
  const spot = (x, z, intensity, angle) => {
    const l = new THREE.SpotLight('#ffe0ad', intensity, 12, angle, 0.65, 1.1);
    l.position.set(x, 4.2, z + 1.6); l.target.position.set(x, 0.6, z); scene.add(l, l.target);
  };
  STATIONS.filter(s => !s.asset.startsWith('trompo_')).forEach(s => spot(s.x, s.z, 15, 0.3));
  [-6.6, -3.3, 0, 3.3, 6.6].forEach(x => spot(x, 3.6, 13, 0.27));
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10 }); sun.shadow.mapSize.set(1024, 1024); scene.add(sun);
  // piso de azulejo
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.98, 0.1, 0.98), new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0 }), WORLD.w * WORLD.d);
  const M = new THREE.Matrix4();
  for (let i = 0; i < WORLD.w * WORLD.d; i++) {
    const x = i % WORLD.w, z = i / WORLD.w | 0;
    tiles.setMatrixAt(i, M.makeTranslation(x - WORLD.w / 2 + 0.5, -0.05, z - WORLD.d / 2 + 0.5));
    tiles.setColorAt(i, new THREE.Color((x + z) % 2 ? '#9fd8ff' : '#f6fbff'));
  }
  tiles.receiveShadow = true; scene.add(tiles);
  decorate(scene);
  const banner = label('¡CON TODO, GÜERO!', '#d7263d', 0.8); banner.position.set(0, 1.0, -5.3); scene.add(banner);
  const vitroleros = [], trompos = {};
  for (const s of STATIONS) {
    const o = makeStation(s); scene.add(o);
    if (s.asset.startsWith('trompo_')) trompos[s.give] = o.userData.visual;
    if (o.userData.liquid) vitroleros.push({ id: s.give, liquid: o.userData.liquid });
  }
  const fx = createFx(scene, $('#stage'), g, () => beep('alarm'), trompos);
  let tableKey = '', tableGroup = new THREE.Group(); scene.add(tableGroup);
  function syncTables() {
    const key = g.tables.map(t => t.team).join();
    if (key === tableKey) return;
    tableKey = key; tableGroup.clear();
    for (const t of g.tables) {
      tableGroup.add(makeStation({ ...t, color: TEAMS[t.team].color }));
    }
  }
  const avatars = new Map();
  let startTime = 0;
  function syncAvatars(now) {
    for (const p of g.players.values()) {
      let a = avatars.get(p.id);
      if (!a) {
        a = makeWaiter(TEAMS[p.team].color, p.num);
        const n = label(p.name, TEAMS[p.team].color, 0.36); n.position.y = 2.05; a.add(n);
        a.userData.name = n; a.userData.hand = null; scene.add(a);
        a.userData.skates = makeSkates(); a.userData.visual.add(a.userData.skates); avatars.set(p.id, a);
      }
      a.position.set(p.x, 0, p.z);
      a.userData.skates.visible = p.fast > 0;
      a.userData.visual.position.y = 0;
      // los nombres solo al arrancar, para que cada quien se ubique
      a.userData.name.visible = g.phase !== 'playing' || g.time > startTime - 6;
      const v = a.userData.visual;
      // gira hacia donde camina
      v.rotation.y += Math.atan2(Math.sin(p.rot - v.rotation.y), Math.cos(p.rot - v.rotation.y)) * 0.25;
      v.rotation.z = p.moving ? Math.sin(now / 80) * 0.08 : 0;
      v.position.y = p.moving ? Math.abs(Math.sin(now / 80)) * 0.08 : 0;
      const h = (p.hand.length > 1 ? p.hand.filter(k => k !== 'tortilla') : p.hand).map(short).join('');
      if (h !== a.userData.handKey) {
        a.userData.handKey = h;
        if (a.userData.hand) a.remove(a.userData.hand);
        a.userData.hand = h ? label(h, '#fff6e6e0', 0.52) : null;
        if (h) { a.userData.hand.position.y = 2.6; a.add(a.userData.hand); }
      }
    }
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = $('#stage');
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const needW = WORLD.w + 0.2, needH = 11.8, asp = w / h;
    const hw = Math.max(needW, needH * asp) / 2;
    cam.left = -hw; cam.right = hw; cam.top = hw / asp + 0.5; cam.bottom = -hw / asp + 0.5; cam.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe($('#stage'));

  let bots = null;
  // Simulación de paso fijo; setInterval para que siga aunque se pierda un cuadro.
  let last = performance.now(), acc = 0, net = 0, phase = g.phase;
  setInterval(() => {
    const now = performance.now();
    acc += Math.min((now - last) / 1000, 0.25); last = now;
    while (acc >= 1 / 30) { bots?.(1 / 30, now); g.tick(1 / 30); acc -= 1 / 30; net++; }
    for (const p of g.players.values()) if (now - p.seen > 1500) { p.ix = p.iz = 0; if (now - p.seen > 6000 && p.connected) { p.connected = false; refresh(); } }
    if (g.phase !== phase) { if (phase === 'playing' && g.phase === 'results' && !g.practice && !demo) saveRound(g); phase = g.phase; if (phase === 'playing' || phase === 'results') beep('go'); refresh(); }
    if (net >= 3) { net = 0; broadcast(); top(); }
  }, 1000 / 60);
  renderer.setAnimationLoop(now => { if (g.phase !== 'playing') startTime = g.time; banner.visible = g.phase !== 'playing'; syncTables(); syncAvatars(now); fx.sync(now);
    for (const v of vitroleros) v.liquid.scale.y += ((g.out?.id === v.id ? 0.02 : g.drinks[v.id] * 0.95) - v.liquid.scale.y) * 0.08; renderer.render(scene, cam); });
  addEventListener('beforeunload', e => { if (g.players.size && !demo) e.preventDefault(); });
  if (demo) {
    $('#qr').parentElement.style.display = 'none';
    $('#host').insertAdjacentHTML('beforeend', '<button style="position:fixed;right:12px;bottom:12px;z-index:9">Salir de la demo</button>');
    $('#host').insertAdjacentHTML('beforeend', '<a href="?telefono" target="_blank" style="position:fixed;left:12px;bottom:12px;z-index:9;font-size:34px;text-decoration:none">📱</a>');
    $('#host').insertAdjacentHTML('beforeend', '<button style="position:fixed;left:70px;bottom:12px;z-index:9">📚 Aprender</button>');
    $('#host').lastElementChild.onclick = () => showTutorial($('#host'), () => {}, '✅');
    $('#host').lastElementChild.previousElementSibling.previousElementSibling.onclick = () => { location.href = location.pathname; };
    bots = createDemo(g);
  }
  refresh(); resize();
  window.__game = g;
}
