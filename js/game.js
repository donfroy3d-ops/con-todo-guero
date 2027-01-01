// Lógica pura: sin three.js ni red. El iPad es la autoridad.
import { RULES, WORLD, TEAMS, PAIR_COLORS, STATIONS, tableFor, ING, MEATS, EXTRAS, DRINKS, POWERS, EVENTS } from './config.js';
import { createExtras } from './extras.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function createGame() {
  const g = { mode: 'pairs', max: RULES.maxPlayers, drinks: { horchata: 1, jamaica: 1 }, phase: 'lobby', time: 0, count: 0, players: new Map(), teams: [], tables: [], templates: [] };

  // en parejas nunca caben tres en un color; si está lleno, toca otro
  const pairColor = (want, self) => {
    const count = c => [...g.players.values()].filter(q => q !== self && q.team === c).length;
    if (count(want) < 2) return want;
    const free = [...Array(PAIR_COLORS).keys()].find(c => count(c) < 2);
    return free ?? want;
  };

  g.addPlayer = (id, name, team) => {
    let p = g.players.get(id);
    const clean = String(name || '').trim().slice(0, 12), color = clamp(team | 0, 0, PAIR_COLORS - 1);
    if (p) {
      // en la sala sí se puede cambiar de nombre o de color al volver a entrar
      p.connected = true;
      if (g.phase === 'lobby') { if (g.mode === 'pairs') p.team = pairColor(color, p); if (clean) p.name = clean; }
      return p;
    }
    if (g.players.size >= g.max) {
      // en la sala, quien se desconectó deja su lugar
      const ghost = g.phase === 'lobby' && [...g.players.values()].find(q => !q.connected);
      if (!ghost) return null;
      g.players.delete(ghost.id);
    }
    const used = new Set([...g.players.values()].map(q => q.num));
    let n = 0;
    while (used.has(n + 1)) n++;
    p = { id, num: n + 1, name: clean || 'Güero ' + (n + 1), team: g.mode === 'solo' ? n : pairColor(color), x: -6 + (n % 8) * 1.7, z: n < 8 ? 1.4 : 0.2,
      ix: 0, iz: 0, rot: 0, hand: [], connected: true, msg: '', msgT: 0, seen: 0 };
    g.players.set(id, p);
    if (g.phase !== 'lobby') ensureTeam(p.team);
    return p;
  };

  // Todos los equipos reciben la misma "forma" de pedido (mismo esfuerzo), con distintos ingredientes.
  function template(k) {
    while (g.templates.length <= k) {
      const n = g.templates.length;
      g.templates.push({ tacos: [n < 1 ? 1 : 1 + (n % 2), n % 3 === 2 ? 2 : 1], drink: n % 2 === 1 });
    }
    return g.templates[k];
  }
  function newOrder(team) {
    const t = g.teams[team], tp = template(t.k++);
    const meats = shuffle([...MEATS]);
    const items = tp.tacos.map((extras, i) => ({ parts: ['tortilla', meats[i], ...shuffle([...EXTRAS]).slice(0, extras)], done: false }));
    if (tp.drink) items.push({ parts: [DRINKS[(Math.random() * 2) | 0]], done: false });
    t.order = { n: t.k, items };
  }
  function ensureTeam(i) {
    if (g.teams[i]) return;
    g.teams[i] = { score: 0, served: 0, k: 0, order: null };
    newOrder(i); layoutTables();
  }
  function layoutTables() {
    const ids = Object.keys(g.teams).map(Number);
    g.tables = ids.map((team, pos) => ({ ...tableFor(pos, ids.length), team, id: 'mesa' + team, label: 'Mesa ' + TEAMS[team].name }));
  }

  // los teléfonos que ya se fueron no dejan equipos ni meeples fantasma
  const prune = () => { for (const p of g.players.values()) if (!p.connected) g.players.delete(p.id); };

  g.start = (minutes, { practice = false } = {}) => {
    prune();
    g.practice = practice; g.duration = (minutes || RULES.minutes) * 60;
    g.teams = []; g.templates = [];
    for (const p of g.players.values()) { p.hand = []; ensureTeam(p.team); }
    extras.reset(); g.drinks = { horchata: 1, jamaica: 1 };
    g.time = g.duration; g.count = 3; g.phase = 'countdown';
  };
  g.toLobby = () => { prune(); g.practice = false; g.phase = 'lobby'; g.teams = []; g.tables = []; for (const p of g.players.values()) p.hand = []; extras.reset(); };

  const solids = () => [...STATIONS, ...g.tables];

  g.target = p => {
    let best = null, bd = RULES.reach;
    for (const s of solids()) {
      const d = Math.hypot(p.x - clamp(p.x, s.x - s.w / 2, s.x + s.w / 2), p.z - clamp(p.z, s.z - s.d / 2, s.z + s.d / 2));
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  };

  // Devuelve { label, ok } para el botón contextual.
  g.action = p => {
    const s = g.target(p);
    const icon = !s ? '🚶' : s.trash ? '🗑️' : s.team !== undefined ? '🍽️' : ING[s.give].split(' ')[0];
    return { icon, ...act(p, s) };
  };
  const act = (p, s) => {
    if (!s) return { label: 'Acércate a una estación', ok: false };
    if (s.trash) return { label: p.hand.length ? 'Tirar lo que traes' : 'Basura', ok: !!p.hand.length, s };
    if (s.team !== undefined) {
      if (s.team !== p.team) return { label: 'Mesa de otro equipo', ok: false };
      return { label: p.hand.length ? 'Entregar' : 'Tu mesa', ok: !!p.hand.length, s };
    }
    const x = s.give, h = p.hand, drinkInHand = DRINKS.includes(h[0]);
    if (g.out?.id === x && !(g.out.warn > 0)) return { label: `¡Se acabó! ${Math.ceil(g.out.t)} s`, ok: false, s };
    let why = '';
    if (x === 'tortilla' || DRINKS.includes(x)) { if (h.length) why = 'Manos ocupadas'; }
    else if (drinkInHand || !h.length) why = 'Primero toma tortilla';
    else if (MEATS.includes(x)) { if (h.some(i => MEATS.includes(i))) why = 'Ya tiene carne'; }
    else if (!h.some(i => MEATS.includes(i))) why = 'Primero la carne';
    else if (h.includes(x)) why = 'Ya lo tiene';
    return why ? { label: why, ok: false, s } : { label: 'Agarrar ' + ING[x], ok: true, s };
  };

  const say = (p, m) => { p.msg = m; p.msgT = 2.5; };

  g.interact = p => {
    if (g.phase !== 'playing') return null;
    const a = g.action(p);
    if (!a.ok) return null;
    const s = a.s;
    if (s.trash) { p.hand = []; return 'trash'; }
    if (s.team === undefined) {
      p.hand.push(s.give);
      // solo visual: el vitrolero baja con cada vaso
      if (DRINKS.includes(s.give)) g.drinks[s.give] = Math.max(0.15, g.drinks[s.give] - 0.18);
      return 'grab';
    }
    const t = g.teams[p.team];
    const key = l => [...l].sort().join('+');
    const points = n => n * extras.multiplier(p);
    const vip = g.vips[p.team];
    if (vip && key(vip.parts) === key(p.hand)) {
      const won = points(EVENTS.vipPoints);
      delete g.vips[p.team]; p.hand = []; t.score += won; say(p, '⭐ ¡VIP! +' + won);
      extras.announce(`⭐ ¡${TEAMS[p.team].name} se llevó al VIP!`, 'vip');
      return 'good';
    }
    const item = t.order.items.find(i => !i.done && key(i.parts) === key(p.hand));
    if (!item) { say(p, 'Eso no lo pidieron. Revisa o tíralo.'); return 'bad'; }
    item.done = true; p.hand = []; t.score += points(RULES.itemPoints); say(p, '¡Bien! +' + points(RULES.itemPoints));
    closeOrder(p);
    return 'good';
  };

  function closeOrder(p) {
    const t = g.teams[p.team];
    if (!t.order.items.every(i => i.done)) return;
    t.score += RULES.orderBonus * extras.multiplier(p); t.served++; say(p, '¡Comanda completa! 🎉'); newOrder(p.team);
  }
  // completa un renglón pendiente de la comanda del jugador
  g.wildcard = p => {
    const t = g.teams[p.team], item = t?.order.items.find(i => !i.done);
    if (!item) return false;
    item.done = true; t.score += RULES.itemPoints * extras.multiplier(p); closeOrder(p);
    return true;
  };
  const extras = createExtras(g, solids, say);

  function collide() {
    const R = RULES.radius, list = [...g.players.values()], boxes = solids();
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        // con salsa picosa apartas al otro desde más lejos y tú no te mueves
        const hotA = a.hot > 0 && !(b.hot > 0), hotB = b.hot > 0 && !(a.hot > 0), min = R * (hotA || hotB ? 2.8 : 2);
        if (d >= min) continue;
        if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
        const push = min - d, ka = hotA ? 0 : hotB ? 1 : 0.5;
        a.x -= dx / d * push * ka; a.z -= dz / d * push * ka; b.x += dx / d * push * (1 - ka); b.z += dz / d * push * (1 - ka);
      }
      for (const p of list) {
        for (const s of boxes) {
          const x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, z0 = s.z - s.d / 2, z1 = s.z + s.d / 2;
          const dx = p.x - clamp(p.x, x0, x1), dz = p.z - clamp(p.z, z0, z1), d = Math.hypot(dx, dz);
          if (d >= R) continue;
          if (d > 1e-4) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); continue; }
          const out = [[p.x - x0, 'x', x0 - R], [x1 - p.x, 'x', x1 + R], [p.z - z0, 'z', z0 - R], [z1 - p.z, 'z', z1 + R]].sort((a, b) => a[0] - b[0])[0];
          p[out[1]] = out[2];
        }
        p.x = clamp(p.x, -WORLD.w / 2 + R, WORLD.w / 2 - R);
        p.z = clamp(p.z, -WORLD.d / 2 + R, WORLD.d / 2 - R);
      }
    }
  }

  g.tick = dt => {
    for (const k in g.drinks) g.drinks[k] = Math.min(1, g.drinks[k] + 0.04 * dt);
    for (const p of g.players.values()) if (p.msgT > 0 && (p.msgT -= dt) <= 0) p.msg = '';
    if (g.phase === 'countdown') { if ((g.count -= dt) <= 0) g.phase = 'playing'; return; }
    if (g.phase === 'playing' && (g.time -= dt) <= 0) { g.time = 0; g.phase = 'results'; }
    if (g.phase === 'results') return;
    for (const p of g.players.values()) {
      if (!p.connected) p.ix = p.iz = 0;
      const m = Math.hypot(p.ix, p.iz), k = m > 1 ? 1 / m : 1;
      const v = RULES.speed * (p.fast > 0 ? POWERS.patines.boost : 1);
      p.x += p.ix * k * v * dt; p.z += p.iz * k * v * dt;
      p.moving = m > 0.05;
      if (p.moving) p.rot = Math.atan2(p.ix, p.iz);
    }
    collide();
    if (g.phase === 'playing') extras.tick(dt);
  };
  return g;
}
