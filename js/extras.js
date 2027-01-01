// Power-ups, manchas de grasa y eventos. Lógica pura; game.js la llama.
import { WORLD, RULES, POWERS, EVENTS, ING, MEATS, EXTRAS, DRINKS } from './config.js';

const pick = a => a[Math.random() * a.length | 0];

export function createExtras(g, solids, say) {
  let nextPower, nextEvent, turn, uid = 0;

  function reset() {
    g.powers = []; g.puddles = []; g.out = null; g.vip = null; g.rush = 0; g.news = null;
    nextPower = EVENTS.firstPower; nextEvent = EVENTS.first; turn = 0;
    for (const p of g.players.values()) { p.fast = p.tip = p.hot = p.slip = 0; p.greased = null; }
  }
  const announce = (text, kind) => { g.news = { id: ++uid, text, kind, t: 3.5 }; };

  function freeSpot() {
    const R = RULES.radius + 0.2;
    for (let k = 0; k < 40; k++) {
      const x = (Math.random() - 0.5) * (WORLD.w - 2), z = (Math.random() - 0.5) * (WORLD.d - 2);
      const blocked = solids().some(s => Math.abs(x - s.x) < s.w / 2 + R && Math.abs(z - s.z) < s.d / 2 + R)
        || [...g.players.values()].some(p => Math.hypot(p.x - x, p.z - z) < 1.5);
      if (!blocked) return { x, z };
    }
    return null;
  }

  function collect(p, type) {
    const P = POWERS[type];
    if (type === 'patines') p.fast = P.secs;
    if (type === 'propina') p.tip = P.secs;
    if (type === 'picosa') p.hot = P.secs;
    if (type === 'grasa') g.puddles.push({ id: ++uid, team: p.team, x: p.x, z: p.z, t: P.secs });
    say(p, P.icon + ' ' + P.text);
  }

  function startEvent(kind) {
    if (kind === 'out') {
      const id = pick([...MEATS, ...MEATS, ...EXTRAS, ...DRINKS]);
      // la carne avisa: la luz del trompo se va apagando antes de acabarse
      const warn = MEATS.includes(id) ? EVENTS.outWarn : 0;
      g.out = { id, warn, t: EVENTS.outSecs };
      announce(warn ? `¡Se está acabando: ${ING[id]}!` : `¡Se acabó: ${ING[id]}!`, 'bad');
    } else if (kind === 'vip') {
      const extras = [...EXTRAS].sort(() => Math.random() - 0.5).slice(0, 2);
      g.vip = { parts: ['tortilla', pick(MEATS), ...extras], t: EVENTS.vipSecs };
      announce('⭐ ¡Cliente VIP! El primero que lo entregue gana', 'vip');
    } else {
      g.rush = EVENTS.rushSecs;
      announce('🚨 ¡Hora pico! Todo vale doble', 'rush');
    }
  }

  function tick(dt) {
    if (g.news && (g.news.t -= dt) <= 0) g.news = null;
    if (g.rush > 0) g.rush = Math.max(0, g.rush - dt);
    if (g.out?.warn > 0) {
      if ((g.out.warn -= dt) <= 0) { g.out.warn = 0; announce(`¡Se acabó: ${ING[g.out.id]}!`, 'bad'); }
    } else if (g.out && (g.out.t -= dt) <= 0) g.out = null;
    if (g.vip && (g.vip.t -= dt) <= 0) g.vip = null;
    if ((nextEvent -= dt) <= 0) { nextEvent = EVENTS.every; startEvent(EVENTS.cycle[turn++ % EVENTS.cycle.length]); }
    if ((nextPower -= dt) <= 0) {
      nextPower = EVENTS.powerEvery;
      const spot = g.powers.length < EVENTS.maxPowers && freeSpot();
      if (spot) g.powers.push({ id: ++uid, type: pick(Object.keys(POWERS)), ...spot, t: EVENTS.powerLife });
    }
    g.puddles = g.puddles.filter(m => (m.t -= dt) > 0);
    g.powers = g.powers.filter(w => {
      if ((w.t -= dt) <= 0) return false;
      for (const p of g.players.values()) {
        if (!p.connected || Math.hypot(p.x - w.x, p.z - w.z) > 0.6) continue;
        // el comodín se queda en el piso hasta que alguien con comanda lo tome
        if (w.type === 'comodin' && !g.wildcard(p)) continue;
        collect(p, w.type);
        return false;
      }
      return true;
    });
    for (const p of g.players.values()) {
      for (const k of ['fast', 'tip', 'hot', 'slip']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
      // resbalón: solo rivales, una vez por mancha
      const m = g.puddles.find(m => m.team !== p.team && Math.hypot(p.x - m.x, p.z - m.z) < 0.8);
      if (m && p.greased !== m.id && p.moving) { p.greased = m.id; p.slip = EVENTS.slipSecs; say(p, '🫠 ¡Te resbalaste!'); }
    }
  }

  const multiplier = p => (g.rush > 0 ? 2 : 1) * (p.tip > 0 ? 2 : 1);
  reset();
  return { reset, tick, multiplier, announce };
}
