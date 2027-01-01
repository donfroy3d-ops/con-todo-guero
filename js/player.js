import { TEAMS, ING } from './config.js';
import { peerOptions, peerId, esc } from './net.js';

const short = k => ING[k].split(' ')[0];

export function startPlayer(app, code) {
  const id = localStorage.getItem('pid') || Math.random().toString(36).slice(2, 10);
  localStorage.setItem('pid', id);
  const saved = JSON.parse(localStorage.getItem('yo') || 'null');
  let me = null, peer, conn, last = 0, input = { x: 0, z: 0 };

  app.innerHTML = `<div class="center"><h1>¡Con todo, güero!</h1><input id="name" maxlength="12" placeholder="Tu nombre" value="${esc(saved?.name || '')}">
    <div>Toca el color de tu pareja:</div><div>${TEAMS.map((t, i) => `<button data-t="${i}" style="background:${t.color};color:#fff;margin:4px">${t.name}</button>`).join('')}</div></div>`;
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    me = { name: app.querySelector('#name').value.trim() || 'Güero', team: +b.dataset.t };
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

  function ui() {
    const t = TEAMS[me.team];
    app.innerHTML = `<div id="play" style="--c:${t.color}"><div id="bar"><span id="who">${esc(me.name)} · ${t.name}</span><span id="score">Conectando…</span></div>
      <div id="orders">Entrando a la sala ${code}…</div><div id="hand">Manos vacías</div><div id="msg"></div>
      <div id="controls"><div id="joy"><div id="knob"></div></div><button id="act" disabled>…</button></div></div>`;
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
    navigator.wakeLock?.request('screen').catch(() => {});
    setInterval(() => {
      send({ t: 'in', ...input });
      if (document.visibilityState === 'visible' && performance.now() - last > 5000) { set('#msg', 'Reconectando…'); connect(); }
    }, 50);
  }

  function render(s) {
    const btn = app.querySelector('#act');
    if (btn.textContent !== s.label) btn.textContent = s.label;
    btn.disabled = !s.ok;
    set('#score', s.phase === 'playing' ? `${s.score} pts · ${s.time / 60 | 0}:${String(s.time % 60).padStart(2, '0')}` : s.phase === 'countdown' ? '¡' + s.count + '!' : s.phase === 'results' ? 'Fin' : 'En sala');
    if (s.num) set('#who', `#${s.num} ${esc(me.name)} · ${TEAMS[me.team].name}`);
    set('#hand', s.hand.length ? 'Traes: ' + s.hand.map(k => ING[k]).join(' + ') : 'Manos vacías');
    set('#msg', esc([s.msg || s.news, s.buffs].filter(Boolean).join(' · ')));
    if (s.phase === 'results') set('#orders', '<b>Resultados</b>' + s.ranking.map((r, i) => `<div>${i + 1}. ${TEAMS[r.i].name}: ${r.score} pts</div>`).join(''));
    else if (s.order) set('#orders', (s.vip ? `<div style="color:#ffb627"><b>⭐ VIP (${s.vip.t} s):</b> ${s.vip.parts.map(k => ING[k]).join(' + ')}</div>` : '') + `<b>Comanda ${s.order.n}</b> (cada renglón se arma y entrega aparte)` + s.order.items.map(i => `<div class="${i.done ? 'done' : ''}">• ${i.parts.map(k => ING[k]).join(' + ')}</div>`).join(''));
    else set('#orders', 'Ya estás dentro. Mira el iPad y muévete con el círculo. Esperando que empiece la ronda…');
  }
}
