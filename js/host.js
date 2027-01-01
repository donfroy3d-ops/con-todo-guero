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

const vipHtml = v => v ? `<div class="line vip">⭐${v.parts.slice(1).map(k => `<span>${short(k)}</span>`).join('')}<small>${Math.ceil(v.t)}</small></div>` : '';
const short = k => ING[k].split(' ')[0];
const orderHtml = o => o.items.map(i => `<div class="line${i.done ? ' done' : ''}">${i.parts.length > 1 ? i.parts.slice(1).map(k => `<span>${short(k)}</span>`).join('') : `<i class="jar ${i.parts[0]}"></i>`}</div>`).join('');

export function startHost(app, { demo = false, players = 10, mode = 'pairs' } = {}) {
  const g = createGame();
  if (!demo) { g.max = players; g.mode = mode; }
  const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.random() * 23 | 0]).join('');
  let code = sessionStorage.getItem('sala') || newCode(), taken = 0;
  sessionStorage.setItem('sala', code);
  app.innerHTML = `<div id="host"><div id="top"></div><div id="stage"><div id="panel"><div>
    <div class="col"><div id="qr"></div><div>Escanea o entra con el código</div><div class="code">${code}</div></div>
    <div class="col" style="max-width:340px"><h1>¡Con todo, güero!</h1><div id="status">Conectando…</div><div id="roster"></div>
    <label>Duración <select id="mins">${Array.from({ length: 10 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select> min</label>
    <button id="back">⬅️ Inicio</button><button id="learn">📚 Aprender</button><button id="start" disabled>▶️ ¡Jugar!</button><div id="scores"></div></div></div></div></div></div>`;
  const $ = s => app.querySelector(s);
  $('#mins').value = localStorage.getItem('minutos') || RULES.minutes;
  $('#back').onclick = () => { location.href = location.pathname; };
  $('#mins').onchange = e => localStorage.setItem('minutos', e.target.value);
  function showCode() {
  const url = `${location.origin}${location.pathname}?sala=${code}${mode === 'solo' ? '&modo=solo' : ''}${new URLSearchParams(location.search).has('signal') ? '&signal=' + new URLSearchParams(location.search).get('signal') : ''}`;
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make(); $('#qr').innerHTML = qr.createSvgTag({ scalable: true });
  $('.code').textContent = code;
  }
  showCode();

  // ---------- red ----------
  const conns = new Map(); // playerId -> conexión
  function listen() {
    const peer = new Peer(peerId(code), peerOptions());
    peer.on('open', () => { $('#status').textContent = 'Sala lista. Jugadores en la misma red Wi-Fi.'; });
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 1000));
    peer.on('error', e => {
      $('#status').textContent = 'Problema de conexión (' + e.type + '). Reintentando…';
      if (peer.destroyed || e.type === 'unavailable-id') {
        peer.destroy();
        // si el código sigue ocupado (otra pestaña o una sala anterior), se cambia por uno nuevo
        if (e.type === 'unavailable-id' && ++taken >= 2) { taken = 0; code = newCode(); sessionStorage.setItem('sala', code); showCode(); }
        setTimeout(listen, 2000);
      }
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
      ? ranking().map((r, n) => `<span class="chip" style="--c:${TEAMS[r.i].color}">${n + 1}. ${esc(ps.filter(p => p.team === r.i).map(p => p.name).join(' + ') || TEAMS[r.i].name)} ⭐ ${r.score}</span><br>`).join('')
      : `<b>${mode === 'solo' ? '🧍' : '👫'} ${ps.length} / ${g.max}</b><br>` + (ps.map(p => `<span class="chip" style="--c:${TEAMS[p.team].color}">${esc(p.name)}${p.connected ? '' : ' 💤'}</span>`).join('') || 'Nadie todavía');
    $('#start').disabled = !ps.length;
    $('#start').textContent = g.phase === 'results' ? '🔁 Otra ronda' : '▶️ ¡Jugar!';
    renderScores($('#scores'));
    $('#panel').style.display = g.phase === 'lobby' || g.phase === 'results' ? 'flex' : 'none';
  }
  function top() {
    const t = Math.ceil(g.time);
    const clock = g.phase === 'countdown' ? Math.ceil(g.count) : g.phase === 'lobby' ? '🌮' : `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
    const many = Object.keys(g.teams).length > 5 ? ' class="many"' : '';
    const who = i => g.mode === 'solo' ? `<small>${esc([...g.players.values()].find(p => p.team === +i)?.name || '')}</small>` : '';
    const html = `<div id="clock">⏱️ ${clock}</div><div id="tickets"${many}>` + Object.entries(g.teams).filter(e => e[1]).map(([i, tm]) =>
      `<div class="card" style="--c:${TEAMS[i].color}"><h3>${who(i)}${g.practice ? '📚' : '⭐ ' + tm.score}</h3>${vipHtml(g.vips[i])}${orderHtml(tm.order)}</div>`).join('') + '</div>';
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
  // piso de azulejo continuo hasta las orillas de la pantalla; la cancha de juego no cambia
  const M = new THREE.Matrix4(), PAD = 24, cols = WORLD.w + PAD * 2, rows = WORLD.d + PAD * 2;
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.98, 0.1, 0.98), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.12 }), cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    const x = i % cols - PAD, z = (i / cols | 0) - PAD;
    tiles.setMatrixAt(i, M.makeTranslation(x - WORLD.w / 2 + 0.5, -0.05, z - WORLD.d / 2 + 0.5));
    tiles.setColorAt(i, new THREE.Color((x + z + PAD * 2) % 2 ? '#9fd8ff' : '#f6fbff'));
  }
  tiles.receiveShadow = true; scene.add(tiles);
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
    for (const [id, a] of avatars) if (!g.players.has(id)) { scene.remove(a); avatars.delete(id); }
    for (const p of g.players.values()) {
      let a = avatars.get(p.id);
      const hat = [...g.players.values()].some(q => q.team === p.team && q.num < p.num), key = [p.team, p.num, p.name, hat].join();
      if (a && a.userData.key !== key) { scene.remove(a); a = null; }
      if (!a) {
        a = makeWaiter(TEAMS[p.team].color, p.num, hat); a.userData.key = key;
        const n = label(p.name, TEAMS[p.team].color, 0.36); n.position.y = 2.4; a.add(n);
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
        if (h) { a.userData.hand.position.y = 2.85; a.add(a.userData.hand); }
      }
    }
  }
  // el piso llena toda la pantalla y la cancha se acomoda debajo de las comandas
  function resize() {
    const { clientWidth: w, clientHeight: h } = $('#stage');
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const needW = WORLD.w + 0.2, needH = 10.2, head = Math.max(0, $('#top').getBoundingClientRect().bottom - $('#stage').getBoundingClientRect().top), free = Math.max(h - head, h / 2);
    const u = Math.max(needW / w, needH / free) / zoom; // unidades de mundo por pixel
    cam.left = -w * u / 2; cam.right = w * u / 2; cam.top = 0.5 + (h - free / 2) * u; cam.bottom = cam.top - h * u; cam.updateProjectionMatrix();
  }
  // zoom a mano para la tele; el iPad lo recuerda
  let zoom = +localStorage.getItem('zoom') || 1;
  const bar = document.createElement('div'); bar.id = 'zoom';
  const full = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
  bar.innerHTML = '<button data-z="-0.1">➖</button><button data-z="0.1">➕</button>' + (full ? '<button data-full>⛶</button>' : '');
  bar.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.z) { zoom = Math.min(1.8, Math.max(0.7, Math.round((zoom + +b.dataset.z) * 10) / 10)); localStorage.setItem('zoom', zoom); resize(); }
    else if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else full.call(document.documentElement);
  };
  $('#host').append(bar);
  const watch = new ResizeObserver(resize); watch.observe($('#stage')); watch.observe($('#top'));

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
  renderer.setAnimationLoop(now => { if (g.phase !== 'playing') startTime = g.time; syncTables(); syncAvatars(now); fx.sync(now);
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
