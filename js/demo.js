// Demo sin sala: 10 jugadores automáticos que arman comandas, para ver el juego en movimiento.
import { STATIONS, DRINKS, TEAMS } from './config.js';

const NAMES = ['Ana', 'Beto', 'Caro', 'Dani', 'Elo', 'Fer', 'Gabo', 'Hugo', 'Isa', 'Juan'];

export function createDemo(g) {
  const bots = NAMES.map((name, i) => {
    const p = g.addPlayer('bot' + i, name, (i / 2 | 0) % TEAMS.length);
    return { p, i, wait: i * 0.15, check: 0, x: p.x, z: p.z, stray: 0, dx: 0, dz: 0 };
  });
  let over = 0;
  g.start(4);

  // a dónde ir según la comanda y lo que trae en la mano
  function goal({ p, i }) {
    const order = g.teams[p.team]?.order;
    if (!order) return null;
    const vip = g.vips[p.team];
    const items = vip && i % 2 ? [vip, ...order.items] : order.items;
    const pending = items.filter(it => !it.done && p.hand.every(h => it.parts.includes(h)));
    if (!pending.length) return STATIONS.find(s => s.trash);
    const item = pending[i % pending.length];
    const next = item.parts.find(x => !p.hand.includes(x));
    if (!next) return g.tables.find(t => t.team === p.team);
    // bebida o tortilla van primero; si se acabó, espera junto a la estación
    return STATIONS.find(s => s.give === (p.hand.length || DRINKS.includes(next) ? next : item.parts[0]));
  }

  function drive(b, dt, now) {
    const p = b.p;
    p.seen = now; p.connected = true;
    p.ix = p.iz = 0;
    if (g.phase !== 'playing' || (b.wait -= dt) > 0) return;
    const s = goal(b);
    if (!s) return;
    if (g.target(p) === s && g.action(p).ok) { g.interact(p); b.wait = 0.4 + Math.random() * 0.8; return; }
    // de vez en cuando se desvía por un power-up cercano
    const power = g.powers.find(w => Math.hypot(w.x - p.x, w.z - p.z) < 3.5);
    const to = power || s;
    let dx = to.x - p.x, dz = to.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    // si se atora contra un mueble u otro jugador, rodea un momento
    if ((b.check -= dt) <= 0) {
      if (Math.hypot(p.x - b.x, p.z - b.z) < 0.4 && d > 1.2) {
        const side = Math.random() < 0.5 ? 1 : -1;
        b.stray = 0.5; b.dx = -dz * side; b.dz = dx * side;
      }
      b.check = 0.6; b.x = p.x; b.z = p.z;
    }
    if (b.stray > 0) { b.stray -= dt; dx = b.dx; dz = b.dz; }
    p.ix = dx * 0.75; p.iz = dz * 0.75;
  }

  return (dt, now) => {
    // al terminar la ronda empieza otra sola
    if (g.phase === 'results' && (over += dt) > 6) { over = 0; g.toLobby(); g.start(4); }
    for (const b of bots) drive(b, dt, now);
  };
}
