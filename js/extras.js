// Power-ups, eventos y clientes VIP. Lógica pura; game.js la llama.
import { WORLD, RULES, TEAMS, POWERS, EVENTS, ING, MEATS, EXTRAS, DRINKS } from './config.js';

const pick = a => a[Math.random() * a.length | 0];

export function createExtras(g, solids, say) {
  let nextPower, nextEvent, turn, elapsed, vipDone, practiceOut, uid = 0;

  function reset() {
    g.powers = []; g.out = null; g.vips = {}; g.rush = 0; g.news = null;
    nextPower = g.practice ? EVENTS.practice.firstPower : EVENTS.firstPower;
    nextEvent = EVENTS.first; turn = 0; elapsed = 0; vipDone = new Set(); practiceOut = false;
    for (const p of g.players.values()) p.fast = p.tip = p.hot = 0;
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
    say(p, P.icon + ' ' + P.text);
  }

  function runOut(id) {
    // la carne avisa: la luz del trompo se va apagando antes de acabarse
    const warn = MEATS.includes(id) ? EVENTS.outWarn : 0;
    g.out = { id, warn, t: EVENTS.outSecs };
    announce(warn ? `¡Se está acabando: ${ING[id]}!` : `¡Se acabó: ${ING[id]}!`, 'bad');
  }
  function startEvent(kind) {
    if (kind === 'out') runOut(pick([...MEATS, ...MEATS, ...EXTRAS, ...DRINKS]));
    else { g.rush = EVENTS.rushSecs; announce('🚨 ¡Hora pico! Todo vale doble', 'rush'); }
  }

  // a cada equipo le toca su propio cliente VIP una vez por ronda
  function vips(dt) {
    for (const [team, v] of Object.entries(g.vips)) if ((v.t -= dt) <= 0) delete g.vips[team];
    g.teams.forEach((t, i) => {
      if (!t || vipDone.has(i)) return;
      const order = g.teams.slice(0, i).filter(Boolean).length;
      const teams = g.teams.filter(Boolean).length;
      const when = g.practice ? EVENTS.practice.vipAt : g.duration * (0.1 + order * Math.min(0.14, 0.6 / Math.max(1, teams - 1)));
      if (elapsed < when) return;
      vipDone.add(i);
      const extras = [...EXTRAS].sort(() => Math.random() - 0.5).slice(0, 2);
      g.vips[i] = { parts: ['tortilla', pick(MEATS), ...extras], t: g.practice ? EVENTS.practice.vipSecs : EVENTS.vipSecs };
      announce(`⭐ ¡Cliente VIP para el equipo ${TEAMS[i].name}!`, 'vip');
    });
  }

  function tick(dt) {
    elapsed += dt;
    if (g.news && (g.news.t -= dt) <= 0) g.news = null;
    if (g.rush > 0) g.rush = Math.max(0, g.rush - dt);
    if (g.out?.warn > 0) {
      if ((g.out.warn -= dt) <= 0) { g.out.warn = 0; announce(`¡Se acabó: ${ING[g.out.id]}!`, 'bad'); }
    } else if (g.out && (g.out.t -= dt) <= 0) g.out = null;
    vips(dt);
    if (g.practice) {
      // practicando: una sola vez se acaba una carne, para aprender la luz
      if (!practiceOut && elapsed >= EVENTS.practice.outAt) { practiceOut = true; runOut('pastor'); }
    } else if ((nextEvent -= dt) <= 0) { nextEvent = EVENTS.every; startEvent(EVENTS.cycle[turn++ % EVENTS.cycle.length]); }
    if ((nextPower -= dt) <= 0) {
      nextPower = EVENTS.powerEvery;
      const spot = g.powers.length < EVENTS.maxPowers && freeSpot();
      if (spot) g.powers.push({ id: ++uid, type: pick(Object.keys(POWERS)), ...spot, t: EVENTS.powerLife });
    }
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
    for (const p of g.players.values()) for (const k of ['fast', 'tip', 'hot']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
  }

  const multiplier = p => (g.rush > 0 ? 2 : 1) * (p.tip > 0 ? 2 : 1);
  reset();
  return { reset, tick, multiplier, announce };
}
