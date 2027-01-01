import { TEAMS, ING, PAIR_COLORS } from './config.js';
import { peerOptions, peerId, esc } from './net.js';

const short = k => (ING[k] || k).split(' ')[0];

export function startPlayer(app, code, { preview = false } = {}) {
  const id = localStorage.getItem('pid') || Math.random().toString(36).slice(2, 10);
  localStorage.setItem('pid', id);
  const saved = JSON.parse(localStorage.getItem('yo') || 'null');
  let me = null, peer, conn, last = 0, input = { x: 0, z: 0 };

  const solo = new URLSearchParams(location.search).get('modo') === 'solo';
  const choices = solo ? '<div class="paso">2️⃣ 👇 Toca para entrar</div><div class="colores"><button data-t="0">▶️ ¡Entrar!</button></div>'
    : `<div class="paso">2️⃣ 👇 Toca el color de tu pareja</div><div class="colores">${TEAMS.slice(0, PAIR_COLORS).map((t, i) => `<button data-t="${i}" style="background:${t.color};color:#fff">${t.name}</button>`).join('')}</div>`;
  if (!preview) app.innerHTML = `<div class="center"><h1>¡Con todo, güero!</h1><div class="paso">1️⃣ ✏️ Escribe tu nombre</div><input id="name" maxlength="12" placeholder="Tu nombre" autocomplete="off" enterkeyhint="done" value="${esc(saved?.name || '')}">
    ${choices}</div>`;
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    me = { name: app.querySelector('#name').value.trim(), team: +b.dataset.t };
    localStorage.setItem('yo', JSON.stringify(me));
    ui(); connect();
  });

  function connect() {
    peer?.destroy();
    last = performance.now();
    const p = peer = new Peer(peerOptions());
    p.on('open', () => {
      conn = p.connect(peerId(code), { reliable: true });
      conn.on('open', () => conn.send({ t: 'join', id, ...me }));
      conn.on('data', m => { last = performance.now(); if (m.t === 's') render(m); else if (m.t === 'full') set('#msg', 'La sala está llena'); });
    });
    p.on('error', e => set('#msg', e.type === 'peer-unavailable' ? 'No encuentro la sala ' + code : 'Reconectando…'));
  }
  const send = m => conn?.open && conn.send(m);
  const set = (s, v) => { const e = app.querySelector(s); if (e && e.innerHTML !== v) e.innerHTML = v; };

  function ui(live = true) {
    const t = TEAMS[me.team];
    app.innerHTML = `<div id="play" style="--c:${t.color}"><div id="bar"><div id="num">?</div><span id="who">${esc(me.name)}</span><span id="score">📡</span></div>
      <div id="orders">Entrando a la sala ${code}…</div><div id="hand">✋</div><div id="msg"></div>
      <div id="controls"><div id="joy"><div id="knob"></div></div><button id="act" disabled><b>🚶</b></button></div></div>`;
    const joy = app.querySelector('#joy'), knob = app.querySelector('#knob');
    let pid = null;
    const move = e => {
      const r = joy.getBoundingClientRect(), R = r.width / 2;
      let dx = (e.clientX - r.left - R) / (R * 0.75), dz = (e.clientY - r.top - R) / (R * 0.75);
      const m = Math.hypot(dx, dz);
      if (m > 1) { dx /= m; dz /= m; }
      knob.style.transform = `translate(${dx * R * 0.6}px,${dz * R * 0.6}px)`;
      input = m < 0.15 ? { x: 0, z: 0 } : { x: dx, z: dz };
    };
    const stop = () => { pid = null; input = { x: 0, z: 0 }; knob.style.transform = ''; send({ t: 'in', ...input }); };
    joy.onpointerdown = e => { pid = e.pointerId; joy.setPointerCapture(pid); move(e); };
    joy.onpointermove = e => e.pointerId === pid && move(e);
    joy.onpointerup = joy.onpointercancel = joy.onlostpointercapture = stop;
    app.querySelector('#act').onpointerdown = e => { e.preventDefault(); send({ t: 'act' }); navigator.vibrate?.(30); };
    const keys = new Set();
    const fromKeys = () => { input = { x: (keys.has('d') || keys.has('ArrowRight')) - (keys.has('a') || keys.has('ArrowLeft')), z: (keys.has('s') || keys.has('ArrowDown')) - (keys.has('w') || keys.has('ArrowUp')) }; };
    addEventListener('keydown', e => { if (e.key === ' ') return send({ t: 'act' }); keys.add(e.key); fromKeys(); });
    addEventListener('keyup', e => { keys.delete(e.key); fromKeys(); });
    addEventListener('blur', () => { keys.clear(); stop(); });
    if (!live) return;
    navigator.wakeLock?.request('screen').catch(() => {});
    setInterval(() => {
      send({ t: 'in', ...input });
      if (document.visibilityState === 'visible' && performance.now() - last > 5000) { set('#msg', 'Reconectando…'); connect(); }
    }, 50);
  }

  function render(s) {
    const btn = app.querySelector('#act');
    const face = `<b>${s.icon}</b><span>${s.label}</span>`;
    if (btn.dataset.face !== face) { btn.dataset.face = face; btn.innerHTML = face; }
    btn.disabled = !s.ok;
    set('#score', s.phase === 'playing' ? `⭐ ${s.score} · ⏱️ ${s.time / 60 | 0}:${String(s.time % 60).padStart(2, '0')}` : s.phase === 'countdown' ? '⏳ ' + s.count : s.phase === 'results' ? '🏁' : '⏳');
    if (s.num) set('#num', String(s.num));
    // el iPad manda: color y nombre tal como quedaron en la sala
    if (s.name) { set('#who', esc(s.name)); app.querySelector('#play').style.setProperty('--c', TEAMS[s.team].color); }
    set('#hand', s.hand.length ? s.hand.map(k => `<span>${short(k)}</span>`).join('') : '✋');
    set('#msg', esc([s.msg || s.news, s.buffs].filter(Boolean).join(' · ')));
    const ticket = (parts, cls) => `<div class="ticket ${cls}">${parts.map(k => `<span>${short(k)}</span>`).join('')}</div>`;
    if (s.phase === 'results') set('#orders', s.ranking.map((r, i) => `<div class="ticket" style="border-left:18px solid ${TEAMS[r.i].color}">${['🥇', '🥈', '🥉'][i] || i + 1} ${r.score}</div>`).join(''));
    else if (s.order) set('#orders', (s.vip ? ticket(['⭐', ...s.vip.parts], 'vip') : '') + s.order.items.map(i => ticket(i.parts, i.done ? 'done' : '')).join(''));
    else set('#orders', '<div class="note">👀 Mira la pantalla grande<br>🕹️ Muévete con el círculo</div>');
  }

  // vista de ejemplo del teléfono, sin sala
  if (preview) {
    me = { name: 'Ana', team: 0 }; ui(false);
    render({ phase: 'playing', score: 700, time: 148, num: 3, icon: '🐖', label: 'Agarrar Pastor', ok: true, hand: ['tortilla'], msg: '¡Bien! +100', buffs: '🛼 6',
      vip: { parts: ['tortilla', 'bistec', 'salsa', 'pina'] }, order: { items: [{ parts: ['tortilla', 'pastor', 'verdura'], done: false }, { parts: ['tortilla', 'pollo', 'salsa'], done: true }, { parts: ['horchata'], done: false }] } });
  }
}
