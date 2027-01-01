// Todo lo ajustable del juego vive aquí.
export const RULES = { minutes: 4, speed: 4, radius: 0.38, reach: 0.75, itemPoints: 100, orderBonus: 100, maxPlayers: 10 };
export const WORLD = { w: 18, d: 11 };
export const TEAMS = [
  { name: 'Rojo', color: '#d7263d' }, { name: 'Azul', color: '#1b6ec2' }, { name: 'Verde', color: '#2a9d4b' },
  { name: 'Morado', color: '#7b3fb5' }, { name: 'Rosa', color: '#e0559b' },
  // del sexto en adelante solo se usan en modo individual
  { name: 'Naranja', color: '#ef7d12' }, { name: 'Amarillo', color: '#c99a00' }, { name: 'Turquesa', color: '#0e9c9c' }, { name: 'Café', color: '#8a5a3b' }, { name: 'Negro', color: '#3b4250' },
];
export const PAIR_COLORS = 5;
export const ING = {
  tortilla: '🫓 Tortilla', pastor: '🐖 Pastor', bistec: '🥩 Bistec', pollo: '🍗 Pollo',
  verdura: '🌿 Cebolla y cilantro', salsa: '🌶️ Salsa', pina: '🍍 Piña', horchata: '🥛 Horchata', jamaica: '🌺 Jamaica',
};
export const MEATS = ['pastor', 'bistec', 'pollo'];
export const EXTRAS = ['verdura', 'salsa', 'pina'];
export const DRINKS = ['horchata', 'jamaica'];

// x, z = centro; w, d = tamaño del collider (independiente del modelo)
const st = (id, give, x, z, w, d, asset) => ({ id, give, x, z, w, d, asset, label: ING[give] || id });
export const STATIONS = [
  st('pastor', 'pastor', -5.2, -4.6, 1.8, 1.2, 'trompo_pastor'),
  st('bistec', 'bistec', 0, -4.6, 1.8, 1.2, 'trompo_bistec'),
  st('pollo', 'pollo', 5.2, -4.6, 1.8, 1.2, 'trompo_pollo'),
  st('tortillas', 'tortilla', -3.6, -1.3, 1.8, 1, 'tortillas'),
  st('verdura', 'verdura', 0, -1.3, 1.8, 1, 'verdura'),
  st('salsa', 'salsa', 3.6, -1.3, 1.8, 1, 'salsa'),
  st('pina', 'pina', -8.2, -1.5, 1.2, 1.4, 'pina'),
  st('horchata', 'horchata', 8.2, -2.3, 1.2, 1.2, 'refri_horchata'),
  st('jamaica', 'jamaica', 8.2, 0.5, 1.2, 1.2, 'refri_jamaica'),
  { id: 'basura', trash: true, x: -8.3, z: 1.4, w: 0.9, d: 0.9, asset: 'basura', label: '🗑️ Basura' },
];
// con más de 5 mesas se juntan para caber
const gap = n => Math.min(3.3, 17.4 / n);
export const tableFor = (i, n) => ({ id: 'mesa' + i, team: i, x: (i - (n - 1) / 2) * gap(n), z: 3.6, w: Math.min(1.6, gap(n) - 0.4), d: 1.1, asset: 'mesa', label: 'Mesa ' + TEAMS[i].name });

// ---------- power-ups y eventos ----------
export const POWERS = {
  patines: { icon: '🛼', text: '¡Patines!', secs: 8, boost: 1.6 },
  propina: { icon: '💰', text: '¡Propina doble!', secs: 15 },
  picosa: { icon: '🌶️', text: '¡Salsa extra picosa!', secs: 10 },
  comodin: { icon: '⭐', text: '¡Comodín del taquero!', secs: 0 },
};
export const EVENTS = {
  firstPower: 8, powerEvery: 12, maxPowers: 2, powerLife: 15,
  first: 25, every: 25, cycle: ['out', 'rush', 'out'],
  outWarn: 8, outSecs: 10, vipSecs: 40, vipPoints: 300, rushSecs: 30,
  practice: { minutes: 3, firstPower: 25, vipAt: 35, vipSecs: 90, outAt: 60 },
};
